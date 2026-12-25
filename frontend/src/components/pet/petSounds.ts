import type { PetSound } from './owlEngine';
import type { PetSpecies } from './petCatalog';

/**
 * Tiny synthesized pet sounds (Web Audio, no audio files). The context is created lazily on the first
 * sound, which always follows a user gesture, so browsers allow playback.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** One gliding tone with a soft attack/release, optionally with vibrato. */
function tone(ac: AudioContext, from: number, to: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; vibrato?: number } = {}) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);

  if (opts.vibrato) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = 6;
    depth.gain.value = opts.vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + dur);
  }

  const peak = opts.gain ?? 0.07;
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.04, dur / 3));
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Short burst of filtered noise (wing flaps / fire puff). */
function flutter(ac: AudioContext, freq = 900) {
  const len = Math.floor(ac.sampleRate * 0.25);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    // Amplitude-modulated noise: ~5 flaps
    data[i] = (Math.random() * 2 - 1) * Math.max(0, Math.sin((i / len) * Math.PI * 10)) * (1 - i / len);
  }
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  amp.gain.value = 0.12;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

export function playPetSound(sound: PetSound, species: PetSpecies = 'owl') {
  const ac = audio();
  if (!ac) return;
  switch (sound) {
    case 'hoot':
      if (species === 'dragon') {
        tone(ac, 260, 520, 0, 0.16, { type: 'triangle', gain: 0.06, vibrato: 12 });
        flutter(ac, 1400);
      } else if (species === 'panda') {
        tone(ac, 360, 480, 0, 0.14, { type: 'sine', gain: 0.06 });
        tone(ac, 440, 390, 0.16, 0.16, { type: 'sine', gain: 0.05 });
      } else if (species === 'bunny') {
        tone(ac, 780, 1280, 0, 0.09, { type: 'sine', gain: 0.05 });
        tone(ac, 920, 1420, 0.11, 0.09, { type: 'sine', gain: 0.05 });
      } else if (species === 'capybara') {
        tone(ac, 240, 290, 0, 0.24, { type: 'sine', gain: 0.06, vibrato: 4 });
      } else if (species === 'fox') {
        tone(ac, 640, 1180, 0, 0.11, { type: 'triangle', gain: 0.055 });
        tone(ac, 720, 1320, 0.13, 0.12, { type: 'triangle', gain: 0.05 });
      } else {
        // Owl "hoo-hoo"
        tone(ac, 430, 380, 0, 0.22, { vibrato: 6 });
        tone(ac, 410, 330, 0.27, 0.36, { vibrato: 8 });
      }
      break;
    case 'chirp':
      tone(ac, 950, 1500, 0, 0.09, { type: 'triangle', gain: 0.05 });
      tone(ac, 1150, 1750, 0.11, 0.08, { type: 'triangle', gain: 0.045 });
      break;
    case 'thud':
      tone(ac, 170, 60, 0, 0.14, { gain: 0.12 });
      break;
    case 'yawn':
      tone(ac, 520, 210, 0, 0.75, { gain: 0.04, vibrato: 10 });
      break;
    case 'flap':
      flutter(ac);
      break;
  }
}
