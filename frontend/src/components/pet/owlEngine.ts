/**
 * Behaviour + motion engine for the owl companion (no React, no DOM).
 *
 * Each frame a behaviour (walk, preen, sleep, react…) writes *target* values for the rig; every numeric
 * value then follows its target through a spring, so motion has inertia and overshoot instead of snapping.
 * Always-on layers run on top: breathing, blinking and gaze (eyes and head follow the pointer).
 */

export type Mood = 'happy' | 'proud' | 'concerned' | 'encouraging' | 'thinking' | 'neutral';
export type Reaction = Mood | 'celebrate' | 'dizzy' | 'ruffle' | 'special';
export type EyeStyle = 'normal' | 'wide' | 'happy' | 'sad' | 'dizzy';
export type Effect = 'none' | 'zzz' | 'dots' | 'sparkles' | 'sweat' | 'question' | 'hearts';
export type Prop = 'none' | 'book' | 'magnifier' | 'flag' | 'nightcap' | 'partyhat';
export type PetSound = 'hoot' | 'chirp' | 'thud' | 'yawn' | 'flap';

/** Numeric rig values (all animated through springs). Angles in degrees, offsets in SVG units. */
export interface OwlMotion {
  bodyY: number;      // vertical offset of the whole body (negative = up)
  squashX: number;    // squash & stretch around the feet
  squashY: number;
  lean: number;       // body rotation around the feet (positive = forward)
  headX: number;
  headY: number;
  headTilt: number;
  lookX: number;      // gaze, -1..1 in the owl's own space
  lookY: number;
  lid: number;        // 0 open .. 1 closed
  wingL: number;      // 0 folded, positive = raised outward
  wingR: number;
  footL: number;      // lift of each foot
  footR: number;
  beak: number;       // 0 closed .. 1 open
  tuft: number;       // ear tuft wiggle
}

export interface OwlPose extends OwlMotion {
  eyes: EyeStyle;
  effect: Effect;
  effectTime: number; // seconds since the effect started (drives its own animation)
  prop: Prop;
  facing: 1 | -1;     // 1 = looking right
  spin: number;       // 0..1 of a full turn (celebration)
  swirl: number;      // degrees, dizzy eyes
  /** 0..1 progress while performing the species' signature action (0 when not in special). */
  specialPhase?: number;
  /** Engine elapsed time in seconds (drives smooth continuous tail/wing waves). */
  time?: number;
}

export interface PetInput {
  dt: number;                         // seconds since last frame
  pointer: { x: number; y: number } | null;
  pointerIdle: number;                // seconds since the pointer last moved
  userIdle: number;                   // seconds since any user activity
  hovering: boolean;
  drag: { x: number; y: number } | null; // pointer position while the owl is held
  panelOpen: boolean;
  panelSide: -1 | 1;                  // where the chat panel is, relative to the owl
  typing: boolean;
  waiting: boolean;                   // waiting for an AI reply
  viewportW: number;
  viewportH: number;
  minX: number;                       // left edge of the area the owl may use (right of the sidebar)
  reducedMotion: boolean;
  pageProp: Prop;
  night: boolean;
}

export interface PetFrame {
  pose: OwlPose;
  x: number;          // left edge, px
  y: number;          // height above the ground line, px
  asleep: boolean;
  sounds: PetSound[];
}

export const PET_W = 96;
export const PET_H = 115;
export const GROUND = 12;
const EDGE = 12;
const GRAVITY = 1500;
const WALK_SPEED = 52;

const REST: OwlMotion = {
  bodyY: 0, squashX: 1, squashY: 1, lean: 0, headX: 0, headY: 0, headTilt: 0, lookX: 0, lookY: 0,
  lid: 0, wingL: 0, wingR: 0, footL: 0, footR: 0, beak: 0, tuft: 0,
};

/** [stiffness, damping] per value; lower damping = bouncier. */
const SPRING: Partial<Record<keyof OwlMotion, [number, number]>> = {
  squashX: [320, 13], squashY: [320, 13],
  lid: [1200, 70], footL: [500, 32], footR: [500, 32],
  wingL: [260, 20], wingR: [260, 20],
  lookX: [260, 26], lookY: [260, 26],
  beak: [500, 34], tuft: [180, 9],
};
const DEFAULT_SPRING: [number, number] = [170, 19];

type BehaviourName =
  | 'idle' | 'walk' | 'preen' | 'special' | 'curious' | 'ruffle' | 'hop' | 'sit' | 'yawn' | 'sleep' | 'wake' | 'wave'
  | 'listen' | 'read' | 'think' | 'carried' | 'falling' | `react:${Reaction}`;

interface Behaviour {
  name: BehaviourName;
  t: number;
  dur: number;
  data: Record<string, number>;
}

/** What a behaviour contributes to the frame. */
interface Out {
  m: OwlMotion;
  eyes: EyeStyle;
  effect: Effect;
  prop: Prop | null; // null = keep the page prop
  spin: number;
  freeGaze: boolean; // let the gaze layer drive the eyes
  breathe: number;   // breathing amplitude multiplier
  specialPhase?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
/** 0 → 1 → 0 bell over the behaviour's progress. */
const bell = (p: number) => Math.sin(Math.PI * clamp(p, 0, 1));
const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

const COOLDOWN: Partial<Record<BehaviourName, number>> = {
  preen: 14, special: 15, ruffle: 9, hop: 7, yawn: 25, curious: 5, sit: 18, wave: 6,
};

const REACTION_DUR: Record<Reaction, number> = {
  happy: 2.2, proud: 2.4, celebrate: 3, concerned: 2.8, encouraging: 2.4, thinking: 2, neutral: 0.9, dizzy: 2.4, ruffle: 0.8, special: 3.6,
};

/** Static pose (panel header avatar). */
export const restPose = (): OwlPose => ({
  ...REST, eyes: 'normal', effect: 'none', effectTime: 0, prop: 'none', facing: 1, spin: 0, swirl: 0, specialPhase: 0, time: 0,
});

export class OwlEngine {
  x: number;
  y = 0;
  private vx = 0;
  private vy = 0;
  private time = 0;
  private behaviour: Behaviour = { name: 'idle', t: 0, dur: 2, data: {} };
  private cooldowns: Partial<Record<BehaviourName, number>> = {};
  private queue: Reaction[] = [];
  private facing: 1 | -1 = -1;
  private motion: OwlMotion = { ...REST };
  private velocity: OwlMotion = Object.fromEntries(Object.keys(REST).map(k => [k, 0])) as unknown as OwlMotion;
  private nextBlink = rand(1.5, 4);
  private blinkT = -1;
  private doubleBlink = false;
  private gaze = { x: 0, y: 0, until: 0 };
  private effect: Effect = 'none';
  private effectStart = 0;
  private wasHovering = false;
  private dragOffset: { x: number; y: number } | null = null;
  private lastDrag: { x: number; y: number; t: number } | null = null;
  private turnTimer = 0;
  private swing = 0;
  private swingV = 0;
  private sounds: PetSound[] = [];

  constructor(startX: number) {
    this.x = startX;
  }

  /** Play a reaction as soon as possible (interrupts idle behaviours). */
  react(reaction: Reaction) {
    if (this.queue.length < 3) this.queue.push(reaction);
  }

  update(input: PetInput): PetFrame {
    const dt = Math.min(input.dt, 0.05); // avoid jumps after a stalled tab
    this.time += dt;
    this.sounds = [];
    for (const k of Object.keys(this.cooldowns) as BehaviourName[]) {
      this.cooldowns[k] = Math.max(0, (this.cooldowns[k] ?? 0) - dt);
    }

    this.updateMode(input, dt);
    this.chooseBehaviour(input);
    this.behaviour.t += dt;

    const out = this.runBehaviour(input, dt);
    this.applyLayers(input, out, dt);
    this.stepSprings(out.m, dt, input.reducedMotion);

    if (out.effect !== this.effect) {
      this.effect = out.effect;
      this.effectStart = this.time;
    }

    const maxX = Math.max(input.minX + EDGE, input.viewportW - PET_W - EDGE);
    this.x = clamp(this.x, input.minX + EDGE, maxX);

    return {
      pose: {
        ...this.motion,
        eyes: out.eyes,
        effect: this.effect,
        effectTime: this.time - this.effectStart,
        prop: out.prop ?? (input.night ? 'nightcap' : input.pageProp),
        facing: this.facing,
        spin: out.spin,
        swirl: (this.time * 540) % 360,
        specialPhase: out.specialPhase ?? 0,
        time: this.time,
      },
      x: this.x,
      y: this.y,
      asleep: this.behaviour.name === 'sleep',
      sounds: this.sounds,
    };
  }

  // ---- physical mode: held, falling, standing ----

  private updateMode(input: PetInput, dt: number) {
    const name = this.behaviour.name;

    if (input.drag) {
      const groundTop = input.viewportH - GROUND - PET_H;
      if (!this.dragOffset) {
        this.dragOffset = { x: input.drag.x - this.x, y: input.drag.y - (groundTop - this.y) };
        this.start('carried', Infinity);
        this.sounds.push('flap');
      }
      const nx = input.drag.x - this.dragOffset.x;
      const ny = groundTop - (input.drag.y - this.dragOffset.y);
      if (this.lastDrag && this.time > this.lastDrag.t) {
        const vdt = this.time - this.lastDrag.t;
        this.vx = (input.drag.x - this.lastDrag.x) / vdt;
        this.vy = -(input.drag.y - this.lastDrag.y) / vdt;
      }
      this.lastDrag = { x: input.drag.x, y: input.drag.y, t: this.time };
      this.x = nx;
      this.y = clamp(ny, 0, input.viewportH - PET_H - GROUND);
      // Pendulum: the body swings opposite to the hand's horizontal motion
      const swingTarget = clamp(-this.vx * 0.04, -35, 35);
      this.swingV += ((swingTarget - this.swing) * 90 - this.swingV * 9) * dt;
      this.swing += this.swingV * dt;
      return;
    }

    if (name === 'carried') {
      // Released: fall with the throw's momentum
      this.dragOffset = null;
      this.lastDrag = null;
      this.vx = clamp(this.vx, -900, 900);
      this.vy = clamp(this.vy, -400, 700);
      this.start('falling', Infinity);
    }

    if (this.behaviour.name === 'falling') {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.4, dt);
      const minX = input.minX + EDGE;
      const maxX = Math.max(minX, input.viewportW - PET_W - EDGE);
      if ((this.x <= minX && this.vx < 0) || (this.x >= maxX && this.vx > 0)) this.vx = -this.vx * 0.4; // bounce off the edges
      if (this.vx !== 0) this.facing = this.vx > 0 ? 1 : -1;
      if (this.y <= 0) {
        const impact = Math.abs(this.vy);
        this.y = 0;
        this.vy = 0;
        this.vx = 0;
        this.swing = 0;
        this.swingV = 0;
        // Landing squash proportional to the impact
        this.velocity.squashY -= clamp(impact / 180, 1, 6);
        this.velocity.squashX += clamp(impact / 300, 0.5, 3);
        this.sounds.push('thud');
        this.start('react:ruffle', REACTION_DUR.ruffle);
      }
    }
  }

  // ---- brain ----

  private start(name: BehaviourName, dur: number, data: Record<string, number> = {}) {
    const prev = this.behaviour.name;
    if (COOLDOWN[prev]) this.cooldowns[prev] = COOLDOWN[prev];
    this.behaviour = { name, t: 0, dur, data };
  }

  private chooseBehaviour(input: PetInput) {
    const b = this.behaviour;
    if (b.name === 'carried' || b.name === 'falling') return;

    // Any activity wakes a sleeping owl (with a startle)
    const dozing = b.name === 'sleep' || (b.name === 'sit' && b.data.drowsy) || (b.name === 'yawn' && b.data.toSleep);
    if (dozing && input.userIdle < 0.8) {
      this.start('wake', 1.1);
      this.sounds.push('chirp');
      return;
    }

    // Queued reactions take over anything calm
    if (this.queue.length > 0 && !b.name.startsWith('react:') && b.name !== 'wake') {
      const reaction = this.queue.shift()!;
      if (reaction === 'happy' || reaction === 'proud' || reaction === 'celebrate' || reaction === 'encouraging' || reaction === 'special') {
        this.sounds.push('chirp');
      }
      this.start(`react:${reaction}`, REACTION_DUR[reaction], { side: Math.random() < 0.5 ? -1 : 1 });
      return;
    }

    // Chat panel open: stay put and pay attention
    if (input.panelOpen) {
      const wanted: BehaviourName = input.waiting ? 'think' : input.typing ? 'read' : 'listen';
      const calm = ['idle', 'walk', 'preen', 'special', 'curious', 'sit', 'yawn', 'sleep', 'listen', 'read', 'think', 'wave', 'hop'];
      if (b.name !== wanted && (calm.includes(b.name) || b.t >= b.dur)) this.start(wanted, Infinity);
      return;
    }
    if (b.name === 'listen' || b.name === 'read' || b.name === 'think') {
      this.start('idle', rand(1, 2));
      return;
    }

    // Greet the pointer when it arrives
    if (input.hovering && !this.wasHovering && !this.cooldowns.wave && !b.name.startsWith('react:')) {
      this.wasHovering = true;
      this.start('wave', 1.5);
      return;
    }
    this.wasHovering = input.hovering;

    if (b.t < b.dur) return;

    // Finished: pick the next behaviour
    if (input.userIdle > 90 && !input.reducedMotion) {
      if (b.name === 'sit' && b.data.drowsy) return this.start('yawn', 1.9, { toSleep: 1 });
      if (b.name === 'yawn' && b.data.toSleep) return this.start('sleep', Infinity);
      if (b.name !== 'sleep') return this.start('sit', rand(3, 5), { drowsy: 1 });
    }
    if (b.name === 'wake') return this.start('react:ruffle', REACTION_DUR.ruffle);

    if (input.reducedMotion) return this.start('idle', rand(3, 6));

    const options: [BehaviourName, number][] = [
      ['idle', 28],
      ['walk', input.hovering ? 0 : 22],
      ['curious', 11],
      ['special', 10],
      ['preen', 7],
      ['sit', 7],
      ['ruffle', 5],
      ['hop', 5],
      ['yawn', input.night ? 7 : 1.5],
    ];
    const available = options.filter(([n, w]) => w > 0 && !this.cooldowns[n] && (n === 'idle' || n !== b.name));
    let pick = Math.random() * available.reduce((sum, [, w]) => sum + w, 0);
    let next: BehaviourName = 'idle';
    for (const [n, w] of available) {
      pick -= w;
      if (pick <= 0) { next = n; break; }
    }

    switch (next) {
      case 'walk': {
        const minX = input.minX + EDGE;
        const maxX = Math.max(minX, input.viewportW - PET_W - EDGE);
        let target = rand(minX, maxX);
        if (Math.abs(target - this.x) < 120) target = this.x < (minX + maxX) / 2 ? Math.min(maxX, this.x + 160) : Math.max(minX, this.x - 160);
        this.facing = target > this.x ? 1 : -1;
        this.start('walk', Math.abs(target - this.x) / WALK_SPEED + 0.4, { target, phase: 0 });
        break;
      }
      case 'curious': this.start('curious', 1.7, { side: Math.random() < 0.5 ? -1 : 1 }); break;
      case 'preen': this.start('preen', 2.4, { side: Math.random() < 0.5 ? -1 : 1 }); break;
      case 'special': this.start('special', 3.6); break;
      case 'sit': this.start('sit', rand(4, 9)); break;
      case 'ruffle': this.start('react:ruffle', REACTION_DUR.ruffle); break;
      case 'hop': this.start('hop', 0.75); break;
      case 'yawn': this.start('yawn', 1.9); this.sounds.push('yawn'); break;
      default: this.start('idle', rand(2.5, 6));
    }
  }

  // ---- behaviours: write target values ----

  private runBehaviour(input: PetInput, dt: number): Out {
    const b = this.behaviour;
    const p = b.dur === Infinity ? 0 : b.t / b.dur;
    const t = b.t;
    const m: OwlMotion = { ...REST };
    const out: Out = { m, eyes: 'normal', effect: 'none', prop: null, spin: 0, freeGaze: true, breathe: 1, specialPhase: 0 };

    switch (b.name) {
      case 'walk': {
        const dir = Math.sign(b.data.target - this.x);
        const step = Math.min(Math.abs(b.data.target - this.x), WALK_SPEED * dt);
        this.x += dir * step;
        if (step > 0) b.data.phase += step / 7;
        const ph = b.data.phase;
        m.footL = Math.max(0, Math.sin(ph)) * 6;
        m.footR = Math.max(0, -Math.sin(ph)) * 6;
        m.bodyY = -Math.abs(Math.sin(ph)) * 2.6;
        m.lean = step > 0 ? 6 : 0;
        m.headTilt = Math.sin(ph) * 3;
        m.wingL = m.wingR = 5 + Math.sin(ph * 2) * 3;
        out.freeGaze = false;
        m.lookX = 0.5;
        if (step === 0) b.t = b.dur; // arrived
        break;
      }
      case 'preen': {
        const k = bell(p);
        m.headTilt = 24 * k;
        m.headX = 6 * k;
        m.headY = 4 * k;
        m.wingR = 32 * k;
        m.lid = 0.55 * k;
        m.headTilt += Math.sin(t * 15) * 5 * (p > 0.2 && p < 0.8 ? 1 : 0);
        out.freeGaze = false;
        m.lookX = 0.9; m.lookY = 0.7;
        break;
      }
      case 'special': {
        this.applySpecialPose(p, t, out);
        break;
      }
      case 'curious': {
        const k = bell(p);
        m.headTilt = 22 * b.data.side * k;
        m.tuft = 14 * k;
        m.headY = -1.5 * k;
        break;
      }
      case 'hop': {
        const crouch = p < 0.2 ? bell(p / 0.2) : 0;
        const air = p >= 0.2 && p < 0.75 ? bell((p - 0.2) / 0.55) : 0;
        const land = p >= 0.75 ? bell((p - 0.75) / 0.25) : 0;
        m.bodyY = -18 * air;
        m.squashY = 1 - 0.14 * crouch + 0.1 * air - 0.12 * land;
        m.squashX = 1 + 0.1 * crouch - 0.06 * air + 0.1 * land;
        m.wingL = m.wingR = 45 * air;
        m.footL = m.footR = 3 * air;
        break;
      }
      case 'sit': {
        m.bodyY = 5;
        m.squashY = 0.93;
        m.squashX = 1.05;
        m.footL = m.footR = 6;
        m.lid = b.data.drowsy ? clamp(t / 3, 0.3, 0.75) : 0.2;
        if (b.data.drowsy) m.headY = 2 * Math.min(1, t / 3);
        break;
      }
      case 'yawn': {
        const k = bell(p);
        m.beak = k;
        m.headY = -3 * k;
        m.headTilt = -8 * k;
        m.lid = 0.75 * k;
        m.wingL = m.wingR = 30 * k;
        m.squashY = 1 + 0.06 * k;
        if (b.data.toSleep) { m.bodyY = 5; m.footL = m.footR = 6; }
        out.freeGaze = false;
        break;
      }
      case 'sleep': {
        m.bodyY = 5;
        m.squashY = 0.93;
        m.squashX = 1.05;
        m.footL = m.footR = 6;
        m.lid = 1;
        m.headY = 4 + Math.sin(this.time * 1.1) * 0.8;
        m.headTilt = 12;
        out.effect = 'zzz';
        out.breathe = 2.2;
        out.freeGaze = false;
        break;
      }
      case 'wake': {
        const jump = p < 0.5 ? bell(p / 0.5) : 0;
        m.bodyY = -14 * jump;
        m.wingL = m.wingR = 70 * bell(p);
        m.tuft = 26 * bell(p);
        out.eyes = 'wide';
        out.effect = p < 0.9 ? 'question' : 'none';
        break;
      }
      case 'wave': {
        const k = clamp(Math.min(t / 0.25, (b.dur - t) / 0.3), 0, 1);
        m.wingR = (110 + Math.sin(t * 13) * 22) * k;
        m.headTilt = 8 * k;
        m.beak = 0.25 * k;
        out.eyes = t > 0.2 && t < b.dur - 0.2 ? 'happy' : 'normal';
        break;
      }
      case 'listen': {
        m.lookX = 0.55 * input.panelSide * this.facing;
        m.headTilt = 5 * input.panelSide * this.facing + Math.sin(this.time * 0.8) * 2;
        out.freeGaze = !input.pointer || input.pointerIdle > 3;
        break;
      }
      case 'read': {
        out.freeGaze = false;
        m.lookX = 0.45 * input.panelSide * this.facing + Math.sin(this.time * 3.2) * 0.35;
        m.lookY = 0.35;
        m.lean = 5;
        m.headTilt = 7 * input.panelSide * this.facing;
        break;
      }
      case 'think': {
        out.freeGaze = false;
        m.wingR = 122 + Math.sin(this.time * 16) * 7;
        m.headTilt = 11;
        m.lookX = 0.5; m.lookY = -0.6;
        m.footL = Math.max(0, Math.sin(this.time * 9)) * 3;
        out.effect = 'dots';
        break;
      }
      case 'carried': {
        m.wingL = m.wingR = 60 + Math.sin(this.time * 30) * 38;
        m.footL = -3 + Math.sin(this.time * 7) * 2;
        m.footR = -3 + Math.sin(this.time * 7 + 1.4) * 2;
        m.lean = this.swing * this.facing;
        m.tuft = 18;
        m.beak = 0.5;
        out.eyes = 'wide';
        out.effect = 'sweat';
        out.prop = 'none';
        break;
      }
      case 'falling': {
        m.wingL = m.wingR = 70 + Math.sin(this.time * 34) * 35;
        m.footL = m.footR = -2;
        out.eyes = 'wide';
        out.prop = 'none';
        break;
      }
      default:
        if (b.name.startsWith('react:')) this.runReaction(b.name.slice(6) as Reaction, p, t, b, out);
    }
    return out;
  }

  private applySpecialPose(p: number, t: number, out: Out) {
    const m = out.m;
    const k = bell(p);
    out.specialPhase = clamp(p, 0, 1);
    out.freeGaze = false;
    out.prop = 'none';
    m.headTilt = 18 * k + Math.sin(t * 14) * 4 * (p > 0.2 && p < 0.8 ? 1 : 0);
    m.headX = 4 * k;
    m.headY = 2 * k;
    m.wingR = 34 * k;
    m.wingL = 18 * k;
    m.beak = 0.35 * k;
    out.eyes = p > 0.25 && p < 0.85 ? 'happy' : 'normal';
  }

  private runReaction(r: Reaction, p: number, t: number, b: Behaviour, out: Out) {
    const m = out.m;
    const fade = clamp(Math.min(t / 0.2, (b.dur - t) / 0.3), 0, 1);
    switch (r) {
      case 'special': {
        this.applySpecialPose(p, t, out);
        break;
      }
      case 'happy': {
        const hop = Math.abs(Math.sin((t / 1.1) * Math.PI * 2));
        m.bodyY = -13 * hop * fade;
        m.squashY = 1 + 0.07 * hop * fade;
        m.wingL = m.wingR = (65 + Math.sin(t * 14) * 22) * fade;
        m.beak = 0.4 * fade;
        out.eyes = 'happy';
        out.effect = 'sparkles';
        break;
      }
      case 'proud': {
        m.squashY = 1 + 0.07 * fade;
        m.squashX = 1 + 0.03 * fade;
        m.lean = -7 * fade;
        m.headTilt = -9 * fade;
        m.wingL = m.wingR = 28 * fade;
        m.bodyY = -Math.abs(Math.sin(t * 5)) * 3 * fade;
        out.eyes = 'happy';
        out.effect = 'sparkles';
        break;
      }
      case 'celebrate': {
        const jump = p > 0.1 && p < 0.55 ? bell((p - 0.1) / 0.45) : 0;
        m.bodyY = -26 * jump;
        m.squashY = 1 + 0.12 * jump;
        m.wingL = m.wingR = (95 + Math.sin(t * 16) * 28) * fade;
        m.beak = 0.6 * fade;
        out.spin = p > 0.12 && p < 0.5 ? easeInOut((p - 0.12) / 0.38) : 0;
        out.eyes = 'happy';
        out.effect = 'sparkles';
        out.prop = 'partyhat';
        break;
      }
      case 'concerned': {
        m.headY = 3.5 * fade;
        m.headTilt = -11 * fade;
        m.wingL = m.wingR = -6 * fade;
        m.squashY = 1 - 0.05 * fade;
        out.freeGaze = false;
        m.lookY = 0.6;
        out.eyes = 'sad';
        out.effect = 'sweat';
        break;
      }
      case 'encouraging': {
        const nod = p < 0.4 ? Math.sin(t * 10) * 2.5 : 0;
        m.headY = nod;
        m.wingR = p > 0.35 ? (120 + Math.sin(t * 10) * 12) * fade : 0;
        m.bodyY = p > 0.35 ? -Math.abs(Math.sin(t * 10)) * 4 * fade : 0;
        out.eyes = p > 0.35 ? 'happy' : 'normal';
        out.effect = 'hearts';
        break;
      }
      case 'thinking': {
        m.wingR = (122 + Math.sin(t * 16) * 7) * fade;
        m.headTilt = 11 * fade;
        out.freeGaze = false;
        m.lookX = 0.5; m.lookY = -0.6;
        out.effect = 'question';
        break;
      }
      case 'neutral': {
        m.headY = Math.sin(t * 14) * 2.5 * fade;
        break;
      }
      case 'dizzy': {
        m.headTilt = Math.sin(t * 8) * 15 * fade;
        m.lean = Math.sin(t * 8 + 1) * 6 * fade;
        m.bodyY = Math.abs(Math.sin(t * 4)) * 2;
        out.eyes = 'dizzy';
        break;
      }
      case 'ruffle': {
        const decay = 1 - p;
        m.squashX = 1 + Math.sin(t * 42) * 0.06 * decay;
        m.squashY = 1 - Math.sin(t * 42) * 0.05 * decay;
        m.wingL = m.wingR = 16 * Math.abs(Math.sin(t * 42)) * decay;
        m.tuft = Math.sin(t * 42) * 22 * decay;
        m.lid = 0.6 * decay;
        break;
      }
    }
  }

  // ---- always-on layers: gaze, breathing, blinking ----

  private applyLayers(input: PetInput, out: Out, dt: number) {
    const m = out.m;

    if (out.freeGaze) {
      const groundTop = input.viewportH - GROUND - PET_H;
      const cx = this.x + PET_W / 2;
      const cy = groundTop - this.y + PET_H * 0.38;
      if (input.pointer && input.pointerIdle < 4) {
        const dx = input.pointer.x - cx;
        const dy = input.pointer.y - cy;
        // Turn around when the pointer stays behind the owl for a moment
        const canTurn = ['idle', 'listen', 'curious', 'sit', 'wave'].includes(this.behaviour.name);
        if (canTurn && Math.abs(dx) > 140 && Math.sign(dx) !== this.facing) {
          this.turnTimer += dt;
          if (this.turnTimer > 1.1) {
            this.facing = this.facing === 1 ? -1 : 1;
            this.turnTimer = 0;
            this.velocity.squashY -= 0.8; // little hop-turn
          }
        } else {
          this.turnTimer = 0;
        }
        m.lookX = clamp(dx / 220, -1, 1) * this.facing;
        m.lookY = clamp(dy / 220, -1, 1);
      } else {
        // Wander: glance at random points every few seconds
        if (this.time > this.gaze.until) {
          this.gaze = { x: rand(-0.8, 0.8), y: rand(-0.4, 0.5), until: this.time + rand(1.2, 3.5) };
        }
        m.lookX = this.gaze.x;
        m.lookY = this.gaze.y;
      }
      // The head follows the eyes a little (eyes lead, head lags through its spring)
      m.headX += m.lookX * 2.6;
      m.headY += m.lookY * 1.2;
      m.headTilt += m.lookX * 4;
    }

    if (!input.reducedMotion) {
      const amp = 0.016 * out.breathe;
      const rate = out.breathe > 1 ? 1.3 : 2.3;
      const breath = Math.sin(this.time * rate);
      m.squashY += breath * amp;
      m.squashX -= breath * amp * 0.6;
    }

    // Blink: random interval, sometimes a double blink; skipped when the eyes are drawn as arcs
    if (out.eyes === 'normal' || out.eyes === 'wide' || out.eyes === 'sad') {
      if (this.blinkT < 0 && this.time >= this.nextBlink) {
        this.blinkT = 0;
        this.doubleBlink = Math.random() < 0.2;
      }
      if (this.blinkT >= 0) {
        this.blinkT += dt;
        const len = this.doubleBlink ? 0.42 : 0.16;
        const local = this.doubleBlink ? (this.blinkT % 0.21) / 0.21 : this.blinkT / 0.16;
        m.lid = Math.max(m.lid, bell(local));
        if (this.blinkT >= len) {
          this.blinkT = -1;
          this.nextBlink = this.time + rand(2, 6);
        }
      }
      if (out.eyes === 'sad') m.lid = Math.max(m.lid, 0.35);
    }

    if (input.reducedMotion) {
      // Keep only gaze, blinking and expressions: no bouncing or travelling
      m.bodyY = 0; m.lean = 0; m.squashX = 1; m.squashY = 1;
      m.footL = m.footR = 0; m.wingL = m.wingR = 0; m.tuft = 0;
      out.spin = 0;
    }
  }

  private stepSprings(target: OwlMotion, dt: number, instant: boolean) {
    for (const key of Object.keys(target) as (keyof OwlMotion)[]) {
      if (instant && key !== 'lid') {
        this.motion[key] = target[key];
        this.velocity[key] = 0;
        continue;
      }
      const [k, c] = SPRING[key] ?? DEFAULT_SPRING;
      // Semi-implicit Euler in small sub-steps keeps stiff springs stable
      const steps = Math.ceil(dt / 0.008);
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const accel = (target[key] - this.motion[key]) * k - this.velocity[key] * c;
        this.velocity[key] += accel * h;
        this.motion[key] += this.velocity[key] * h;
      }
    }
  }
}
