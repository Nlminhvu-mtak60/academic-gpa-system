import React, { useId } from 'react';
import type { OwlPose } from './owlEngine';
import type { PetSpecies } from './petCatalog';

const BROWN = '#8B5E3C';
const BROWN_DARK = '#6E4527';
const CREAM = '#F5E6C8';
const DISC = '#FBF1DE';
const ORANGE = '#F2A33A';
const INK = '#2B1B0E';

const STAR = 'M0,-6 L1.6,-1.6 L6,0 L1.6,1.6 L0,6 L-1.6,1.6 L-6,0 L-1.6,-1.6 Z';
const HEART = 'M0,3 C-6,-2 -3,-7 0,-3 C3,-7 6,-2 0,3 Z';
const SPIRAL = 'M0,0 m-1,0 a1,1 0 1,1 2,0 a2,2 0 1,1 -4,0 a3,3 0 1,1 6,0 a4,4 0 1,1 -8,0';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * clamp(k, 0, 1);
const smooth = (k: number) => {
  const x = clamp(k, 0, 1);
  return x * x * (3 - 2 * x);
};
const bell = (p: number) => Math.sin(Math.PI * clamp(p, 0, 1));

interface EyeProps {
  cx: number;
  cy?: number;
  pose: OwlPose;
  clipId: string;
  lidColor?: string;
  lidStroke?: string;
  irisColor?: string;
  baseLid?: number;
  rBase?: number;
  happyStroke?: string;
}

const Eye: React.FC<EyeProps> = ({
  cx,
  cy = 45,
  pose,
  clipId,
  lidColor = BROWN,
  lidStroke = BROWN_DARK,
  irisColor = INK,
  baseLid = 0,
  rBase = 10.5,
  happyStroke = INK,
}) => {
  if (pose.eyes === 'happy') {
    return <path d={`M${cx - 6.5},${cy + 2} Q${cx},${cy - 6} ${cx + 6.5},${cy + 2}`} stroke={happyStroke} strokeWidth={2.8} strokeLinecap="round" fill="none" />;
  }
  if (pose.eyes === 'dizzy') {
    return (
      <g transform={`translate(${cx} ${cy}) rotate(${pose.swirl}) scale(1.5)`}>
        <path d={SPIRAL} stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const wide = pose.eyes === 'wide';
  const r = wide ? rBase + 1 : rBase;
  const px = cx + pose.lookX * 3.4;
  const py = cy + pose.lookY * 3.0;
  const effLid = clamp(Math.max(baseLid, pose.lid), 0, 1);
  const lidH = 2 * r * effLid;
  return (
    <g>
      <clipPath id={clipId}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <circle cx={cx} cy={cy} r={r} fill="#fff" />
      <g clipPath={`url(#${clipId})`}>
        <circle cx={px} cy={py} r={wide ? 4 : 5.4} fill={irisColor} />
        <circle cx={px - 1.7} cy={py - 1.9} r={1.7} fill="#fff" />
        {lidH > 0.3 && (
          <>
            <rect x={cx - r - 1} y={cy - r - 1} width={2 * r + 2} height={lidH + 1} fill={lidColor} />
            <line x1={cx - r} x2={cx + r} y1={cy - r + lidH} y2={cy - r + lidH} stroke={lidStroke} strokeWidth={1.4} />
          </>
        )}
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={lidStroke} strokeWidth={1} opacity={0.35} />
    </g>
  );
};

/** Wing with optional held item; `side` -1 = left, 1 = right. */
const Wing: React.FC<{ side: -1 | 1; angle: number; children?: React.ReactNode }> = ({ side, angle, children }) => {
  const sx = side === -1 ? 33 : 87;
  const d = side === -1
    ? 'M33,63 C21,72 20,95 33,107 C39,96 41,78 33,63 Z'
    : 'M87,63 C99,72 100,95 87,107 C81,96 79,78 87,63 Z';
  return (
    <g transform={`rotate(${side === -1 ? angle : -angle} ${sx} 66)`}>
      {children}
      <path d={d} fill={BROWN_DARK} />
      <path
        d={side === -1 ? 'M29,80 q3,3 6,1 M28,89 q3,3 7,1 M29,98 q3,2 6,0' : 'M91,80 q-3,3 -6,1 M92,89 q-3,3 -7,1 M91,98 q-3,2 -6,0'}
        stroke={BROWN} strokeWidth={1.3} fill="none" strokeLinecap="round"
      />
    </g>
  );
};

const Foot: React.FC<{ x: number; lift: number }> = ({ x, lift }) => (
  <g transform={`translate(0 ${-lift})`}>
    <path d={`M${x - 7},115 q1.5,-6 7,-6 q5.5,0 7,6 q-2,-1.5 -3.5,0 q-1.7,-1.6 -3.5,0 q-1.8,-1.6 -3.5,0 q-1.6,-1.5 -3.5,0 z`} fill={ORANGE} />
  </g>
);

const SharedBookProp: React.FC = () => (
  <g>
    <rect x={46} y={84} width={28} height={18} rx={2} fill="#3B82F6" />
    <rect x={48} y={86} width={11} height={14} rx={1} fill="#EFF6FF" />
    <rect x={61} y={86} width={11} height={14} rx={1} fill="#EFF6FF" />
    <path d="M50,90 h7 M50,93 h7 M63,90 h7 M63,93 h7" stroke="#93C5FD" strokeWidth={1} />
  </g>
);

const SharedHeadProps: React.FC<{ prop: OwlPose['prop'] }> = ({ prop }) => (
  <>
    {prop === 'nightcap' && (
      <g>
        <path d="M33,29 Q55,-6 94,14 Q84,20 87,30 Z" fill="#6366F1" />
        <path d="M33,29 Q60,20 87,30" stroke="#E0E7FF" strokeWidth={5} fill="none" strokeLinecap="round" />
        <circle cx={95} cy={16} r={4.5} fill="#fff" />
      </g>
    )}
    {prop === 'partyhat' && (
      <g>
        <path d="M47,23 L60,-8 L73,23 Z" fill="#F59E0B" />
        <path d="M51,14 L68,9 M54,5 L65,2" stroke="#EF4444" strokeWidth={2.4} />
        <circle cx={60} cy={-9} r={3.8} fill="#EF4444" />
      </g>
    )}
  </>
);

const SharedPawHeldProp: React.FC<{ prop: OwlPose['prop']; px: number; py: number }> = ({ prop, px, py }) => {
  if (prop === 'magnifier') {
    return (
      <g transform={`translate(${px - 85} ${py - 90})`}>
        <line x1={86} y1={92} x2={82} y2={99} stroke="#64748B" strokeWidth={3} strokeLinecap="round" />
        <circle cx={90} cy={86} r={6.5} fill="#BFDBFE" fillOpacity={0.55} stroke="#64748B" strokeWidth={2.4} />
      </g>
    );
  }
  if (prop === 'flag') {
    return (
      <g transform={`translate(${px - 85} ${py - 90})`}>
        <line x1={88} y1={95} x2={88} y2={65} stroke="#92400E" strokeWidth={2} strokeLinecap="round" />
        <path d="M88,65 L104,70 L88,76 Z" fill="#EF4444" />
      </g>
    );
  }
  return null;
};

/** Computes default 2-joint arm target [sx, sy, ex, ey, px, py] from OwlPose when not overridden by `special`. */
function defaultArmsFromPose(
  pose: OwlPose,
  sxL: number,
  syL: number,
  sxR: number,
  syR: number,
): { armL: [number, number, number, number, number, number]; armR: [number, number, number, number, number, number] } {
  const wl = clamp(pose.wingL / 90, -0.2, 1.4);
  const wr = clamp(pose.wingR / 90, -0.2, 1.4);
  if (pose.prop === 'book') {
    return {
      armL: [sxL, syL, sxL - 2, syL + 14, 46, 92],
      armR: [sxR, syR, sxR + 2, syR + 14, 74, 92],
    };
  }
  const armL: [number, number, number, number, number, number] = [
    sxL,
    syL,
    sxL - 7 - wl * 8,
    syL + 10 - wl * 12,
    sxL - 1 - wl * 11,
    syL + 21 - wl * 28,
  ];
  const armR: [number, number, number, number, number, number] = [
    sxR,
    syR,
    sxR + 7 + wr * 10,
    syR + 10 - wr * 16,
    sxR + 1 + wr * 12,
    syR + 21 - wr * 36,
  ];
  return { armL, armR };
}

const ArticulatedArm: React.FC<{
  coords: [number, number, number, number, number, number];
  armColor: string;
  pawColor?: string;
  padColor?: string;
  strokeWidth?: number;
  pawR?: number;
  claws?: -1 | 1;
  children?: React.ReactNode;
}> = ({ coords, armColor, pawColor, padColor, strokeWidth = 9.5, pawR = 5, claws, children }) => {
  const [sx, sy, ex, ey, px, py] = coords;
  return (
    <g>
      {children}
      <path d={`M${sx},${sy} Q${ex},${ey} ${px},${py}`} stroke={armColor} strokeWidth={strokeWidth} strokeLinecap="round" fill="none" />
      <circle cx={px} cy={py} r={pawR} fill={pawColor ?? armColor} />
      {padColor && <circle cx={px} cy={py} r={pawR * 0.44} fill={padColor} />}
      {claws && (
        <>
          <circle cx={px + claws * 2} cy={py + 3.2} r={1.4} fill="#FEF3C7" />
          <circle cx={px - claws * 1.4} cy={py + 3.6} r={1.4} fill="#FEF3C7" />
        </>
      )}
    </g>
  );
};

const Effects: React.FC<{ pose: OwlPose; ax: number; ay: number }> = ({ pose, ax, ay }) => {
  const t = pose.effectTime;
  switch (pose.effect) {
    case 'zzz':
      return (
        <g transform={`translate(${ax} ${ay})`} fill="#6366F1" fontWeight={800} fontFamily="system-ui, sans-serif">
          {[0, 1, 2].map(i => {
            const ph = (t * 0.45 + i / 3) % 1;
            return (
              <text key={i} x={18 + ph * 22} y={14 - ph * 30} fontSize={8 + ph * 8} opacity={bell(ph)}>z</text>
            );
          })}
        </g>
      );
    case 'dots':
      return (
        <g transform={`translate(${ax} ${ay})`} fill="#6366F1">
          {[0, 1, 2].map(i => (
            <circle key={i} cx={24 + i * 7} cy={6 - i * 4} r={2.2 + i * 0.6} opacity={0.25 + 0.75 * Math.max(0, Math.sin(t * 5 - i * 0.9))} />
          ))}
        </g>
      );
    case 'sparkles':
      return (
        <g fill="#FBBF24">
          {[[14, 28], [106, 22], [8, 74], [110, 68], [60, -14]].map(([x, y], i) => {
            const s = 0.35 + 0.65 * Math.abs(Math.sin(t * 6 + i * 1.7));
            return <path key={i} d={STAR} transform={`translate(${x} ${y}) scale(${s}) rotate(${t * 90 + i * 30})`} />;
          })}
        </g>
      );
    case 'sweat': {
      const ph = (t * 0.9) % 1;
      return <path d="M0,-5 Q4.5,1 0,4.5 Q-4.5,1 0,-5 Z" fill="#60A5FA" opacity={bell(ph) * 0.9 + 0.1} transform={`translate(${ax + 26} ${ay + 26 + ph * 14})`} />;
    }
    case 'question':
      return (
        <text x={ax + 28} y={ay + 10 - Math.abs(Math.sin(t * 5)) * 5} fontSize={20} fontWeight={900} fill="#6366F1" fontFamily="system-ui, sans-serif">?</text>
      );
    case 'hearts':
      return (
        <g fill="#F43F5E">
          {[0, 1].map(i => {
            const ph = (t * 0.7 + i * 0.5) % 1;
            return <path key={i} d={HEART} opacity={bell(ph)} transform={`translate(${ax + 22 + i * 10} ${ay + 18 - ph * 30}) scale(${1 + ph * 0.6})`} />;
          })}
        </g>
      );
    default:
      return null;
  }
};

// ---------------- 2. DRAGON (Long Nhỏ) 2D ----------------
const DragonBody: React.FC<{ pose: OwlPose; uid: string }> = ({ pose, uid }) => {
  const sp = pose.specialPhase ?? 0;
  const t = pose.time ?? pose.effectTime ?? 0;
  const isSpecial = sp > 0;
  const SKIN = '#10B981';
  const SKIN_DARK = '#059669';
  const BELLY = '#FEF3C7';
  const HORN = '#F59E0B';

  let dY = 0;
  let dWing = 12 + pose.wingL * 0.45;
  let dJaw = pose.beak * 3.5;
  let dFire = 0;
  let { armL, armR } = defaultArmsFromPose(pose, 36, 70, 84, 70);

  if (isSpecial) {
    if (sp < 0.28) {
      const k = smooth(sp / 0.28);
      dY = 3.5 * k;
      dWing = 14 + 22 * k;
      armL = [36, 70, 34, 78, 45, 78];
      armR = [84, 70, 86, 78, 75, 78];
    } else if (sp < 0.74) {
      const env = Math.sin(((sp - 0.28) / 0.46) * Math.PI);
      dY = -14 * env + Math.sin(t * 18) * 1.8;
      dWing = 38 + Math.sin(t * 22) * 28;
      dJaw = 4.2 * env;
      dFire = env;
      armL = [36, 70, 26, 76, 31, 84];
      armR = [84, 70, 94, 76, 89, 84];
    } else {
      const bounce = bell((sp - 0.74) / 0.26);
      dY = 2.5 * bounce;
    }
  }

  const tw1 = Math.sin(t * (isSpecial ? 8 : 3)) * 5;
  const tw2 = Math.sin(t * (isSpecial ? 8 : 3) - 0.7) * 7;
  const tx = 105 + tw2 * 0.4;
  const ty = 82 + tw2;

  return (
    <g transform={`translate(0 ${dY})`}>
      {/* Back Wings */}
      <g transform={`rotate(${dWing} 38 68)`}>
        <path d="M38,68 C13,44 6,62 15,82 C23,77 31,79 38,83 Z" fill={SKIN_DARK} />
        <path d="M36,70 C18,54 14,66 20,79 C26,75 32,77 36,80 Z" fill="#FDE68A" />
      </g>
      <g transform={`rotate(${-dWing} 82 68)`}>
        <path d="M82,68 C107,44 114,62 105,82 C97,77 89,79 82,83 Z" fill={SKIN_DARK} />
        <path d="M84,70 C102,54 106,66 100,79 C94,75 88,77 84,80 Z" fill="#FDE68A" />
      </g>

      {/* S-Curve Tail */}
      <path d={`M78,96 C92,${102 + tw1} 100,${92 + tw1} ${tx},${ty}`} stroke={SKIN} strokeWidth={8.5} strokeLinecap="round" fill="none" />
      <g transform={`translate(${tx} ${ty}) rotate(${tw2 * 2}) scale(${1 + dFire * 0.3})`}>
        <path d="M0,4 C-5,-3 -2,-10 0,-13 C2,-10 5,-3 0,4 Z" fill="#F97316" />
        <path d="M0,2 C-2.5,-2 -1,-6 0,-9 C1,-6 2.5,-2 0,2 Z" fill="#FDE047" />
      </g>

      {/* Feet */}
      <g transform={`translate(0 ${-pose.footL})`}>
        <ellipse cx={46} cy={112} rx={8} ry={4.8} fill={SKIN_DARK} />
        <circle cx={42} cy={114} r={1.6} fill={BELLY} />
        <circle cx={46} cy={114.5} r={1.6} fill={BELLY} />
      </g>
      <g transform={`translate(0 ${-pose.footR})`}>
        <ellipse cx={74} cy={112} rx={8} ry={4.8} fill={SKIN_DARK} />
        <circle cx={74} cy={114.5} r={1.6} fill={BELLY} />
        <circle cx={78} cy={114} r={1.6} fill={BELLY} />
      </g>

      {/* Torso & Belly */}
      <ellipse cx={60} cy={83} rx={28} ry={29} fill={SKIN} />
      <ellipse cx={60} cy={87} rx={18.5} ry={21} fill={BELLY} />
      <path d="M46,79 Q60,83 74,79 M44,87 Q60,91 76,87 M47,95 Q60,99 73,95" stroke="#F59E0B" strokeWidth={1.3} opacity={0.5} fill="none" strokeLinecap="round" />

      {pose.prop === 'book' && <SharedBookProp />}

      {/* Head */}
      <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 60)`}>
        <g transform={`rotate(${-pose.tuft * 0.5} 43 24)`}>
          <path d="M41,25 C33,9 39,4 46,12 C45,17 45,21 47,23 Z" fill={HORN} />
        </g>
        <g transform={`rotate(${pose.tuft * 0.5} 77 24)`}>
          <path d="M79,25 C87,9 81,4 74,12 C75,17 75,21 73,23 Z" fill={HORN} />
        </g>
        <path d="M29,36 C17,30 17,43 29,46 Z M91,36 C103,30 103,43 91,46 Z" fill={SKIN_DARK} />
        <path d="M57,18 L60,11 L63,18 Z" fill={HORN} />
        <ellipse cx={60} cy={44} rx={29} ry={24.5} fill={SKIN} />

        <Eye cx={47} pose={pose} clipId={`${uid}dl`} lidColor={SKIN_DARK} lidStroke="#064E3B" irisColor="#064E3B" happyStroke="#064E3B" />
        <Eye cx={73} pose={pose} clipId={`${uid}dr`} lidColor={SKIN_DARK} lidStroke="#064E3B" irisColor="#064E3B" happyStroke="#064E3B" />

        {pose.eyes === 'sad' && (
          <path d="M37,32 L53,28 M67,28 L83,32" stroke="#064E3B" strokeWidth={2.3} strokeLinecap="round" />
        )}
        <ellipse cx={36} cy={53} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.55} />
        <ellipse cx={84} cy={53} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.55} />

        {/* Snout */}
        <ellipse cx={60} cy={53} rx={11.5} ry={6.5} fill="#6EE7B7" />
        <circle cx={55.5} cy={51} r={1.5} fill="#064E3B" />
        <circle cx={64.5} cy={51} r={1.5} fill="#064E3B" />
        {dJaw > 0.2 && <ellipse cx={60} cy={57} rx={5} ry={dJaw} fill="#7F1D1D" />}
        <path d="M54,55.5 Q60,58.5 66,55.5" stroke="#064E3B" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <path d="M55.5,56 L57,58.6 L58.5,56 Z M61.5,56 L63,58.6 L64.5,56 Z" fill="#fff" />

        {dFire > 0.05 && (
          <g opacity={dFire}>
            <circle cx={60} cy={63} r={5} fill="#FDE047" />
            <circle cx={60} cy={70} r={7.5} fill="#F97316" opacity={0.9} />
            <circle cx={60} cy={78} r={9.5} fill="#EF4444" opacity={0.85} />
            <circle cx={54} cy={83} r={5.5} fill="#FB923C" />
            <circle cx={66} cy={84} r={5} fill="#FDE047" />
          </g>
        )}

        <SharedHeadProps prop={pose.prop} />
      </g>

      {/* Foreground 2-Joint Arms */}
      <ArticulatedArm coords={armL} armColor={SKIN_DARK} pawColor={SKIN} strokeWidth={8.5} claws={1} />
      <ArticulatedArm coords={armR} armColor={SKIN_DARK} pawColor={SKIN} strokeWidth={8.5} claws={-1}>
        <SharedPawHeldProp prop={pose.prop} px={armR[4]} py={armR[5]} />
      </ArticulatedArm>
    </g>
  );
};

// ---------------- 3. PANDA (Panda Bơ) 2D ----------------
const PandaBody: React.FC<{ pose: OwlPose; uid: string }> = ({ pose, uid }) => {
  const sp = pose.specialPhase ?? 0;
  const t = pose.time ?? pose.effectTime ?? 0;
  const isSpecial = sp > 0;
  const DARK = '#1E293B';
  const BODY = '#F8FAFC';
  const STROKE = '#CBD5E1';

  let chew = pose.beak * 0.8;
  let cheekScale = 1;
  let bamboo: [number, number, number, number] = [58, 72, -18, 0];
  let { armL, armR } = defaultArmsFromPose(pose, 34, 69, 86, 69);

  if (isSpecial) {
    if (sp < 0.22) {
      const k = smooth(sp / 0.22);
      bamboo = [lerp(56, 58, k), lerp(82, 66, k), lerp(-35, -16, k), 1];
      armL = [34, 69, 32, 76, lerp(35, 51, k), lerp(90, 69, k)];
      armR = [86, 69, 88, 76, lerp(85, 65, k), lerp(90, 65, k)];
    } else if (sp < 0.74) {
      chew = Math.abs(Math.sin(t * 11.5));
      cheekScale = 1 + chew * 0.26;
      bamboo = [58, 67 + chew * 1.5, -18 + Math.sin(t * 5.5) * 3, 1];
      armL = [34, 69, 33, 76, 51, 70 + chew * 1.5];
      armR = [86, 69, 87, 76, 65, 66 + chew * 1.5];
    } else {
      const rub = Math.sin(((sp - 0.74) / 0.26) * Math.PI * 4) * 5;
      bamboo = [40, 84, -42, 1];
      armL = [34, 69, 28, 80, 40, 86];
      armR = [86, 69, 86, 82, 64, 89 + rub];
    }
  }

  return (
    <g>
      {/* Torso */}
      <ellipse cx={60} cy={84} rx={29.5} ry={28.5} fill={BODY} stroke={STROKE} strokeWidth={1.2} />
      <path d="M32,74 Q60,84 88,74 Q84,62 60,63 Q36,62 32,74 Z" fill={DARK} />

      {/* Feet with pink toe beans */}
      <g transform={`translate(0 ${-pose.footL})`}>
        <ellipse cx={45} cy={110} rx={9} ry={6} transform="rotate(-12 45 110)" fill={DARK} />
        <ellipse cx={45} cy={111} rx={4} ry={2.8} fill="#F472B6" />
        <circle cx={41} cy={107} r={1.3} fill="#F472B6" />
        <circle cx={45} cy={106} r={1.3} fill="#F472B6" />
        <circle cx={49} cy={107} r={1.3} fill="#F472B6" />
      </g>
      <g transform={`translate(0 ${-pose.footR})`}>
        <ellipse cx={75} cy={110} rx={9} ry={6} transform="rotate(12 75 110)" fill={DARK} />
        <ellipse cx={75} cy={111} rx={4} ry={2.8} fill="#F472B6" />
        <circle cx={71} cy={107} r={1.3} fill="#F472B6" />
        <circle cx={75} cy={106} r={1.3} fill="#F472B6" />
        <circle cx={79} cy={107} r={1.3} fill="#F472B6" />
      </g>

      {pose.prop === 'book' && <SharedBookProp />}

      {/* Head */}
      <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 60)`}>
        <g transform={`rotate(${-pose.tuft * 0.4} 35 23)`}>
          <circle cx={35} cy={23} r={10.5} fill={DARK} />
          <circle cx={35} cy={23} r={4.8} fill="#475569" />
        </g>
        <g transform={`rotate(${pose.tuft * 0.4} 85 23)`}>
          <circle cx={85} cy={23} r={10.5} fill={DARK} />
          <circle cx={85} cy={23} r={4.8} fill="#475569" />
        </g>

        <ellipse cx={60} cy={45} rx={30.5} ry={25.5} fill={BODY} stroke={STROKE} strokeWidth={1.2} />
        {/* Head Sprout */}
        <path d="M60,19 Q60,10 58,7" stroke="#15803D" strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M59,11 C51,6 49,13 59,14 Z" fill="#22C55E" />
        <path d="M59,9 C67,4 69,11 59,12 Z" fill="#4ADE80" />

        {/* Eye Patches */}
        <ellipse cx={46} cy={46} rx={11.5} ry={13} transform="rotate(14 46 46)" fill={DARK} />
        <ellipse cx={74} cy={46} rx={11.5} ry={13} transform="rotate(-14 74 46)" fill={DARK} />

        <Eye cx={47} pose={pose} clipId={`${uid}pl`} lidColor={DARK} lidStroke="#0F172A" irisColor="#0F172A" rBase={9} happyStroke="#FFFFFF" />
        <Eye cx={73} pose={pose} clipId={`${uid}pr`} lidColor={DARK} lidStroke="#0F172A" irisColor="#0F172A" rBase={9} happyStroke="#FFFFFF" />

        <ellipse cx={34} cy={55} rx={5.2 * cheekScale} ry={3 * cheekScale} fill="#F472B6" opacity={0.65} />
        <ellipse cx={86} cy={55} rx={5.2 * cheekScale} ry={3 * cheekScale} fill="#F472B6" opacity={0.65} />

        {/* Muzzle */}
        <ellipse cx={60} cy={55} rx={9.5} ry={6} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1} />
        <ellipse cx={60} cy={52} rx={4.2} ry={2.8} fill="#0F172A" />
        {chew > 0.08 && <ellipse cx={60} cy={58} rx={4} ry={chew * 3} fill="#9F1239" />}
        <path d="M54.5,56 Q57.2,59 60,56 Q62.8,59 65.5,56" stroke="#0F172A" strokeWidth={1.7} fill="none" strokeLinecap="round" />

        <SharedHeadProps prop={pose.prop} />
      </g>

      {/* Bamboo Prop */}
      {bamboo[3] > 0 && (
        <g transform={`translate(${bamboo[0]} ${bamboo[1]}) rotate(${bamboo[2]})`}>
          <rect x={-3.6} y={-18} width={7.2} height={35} rx={3} fill="#16A34A" stroke="#15803D" strokeWidth={1} />
          <line x1={-3.6} y1={-7} x2={3.6} y2={-7} stroke="#BBF7D0" strokeWidth={1.5} />
          <line x1={-3.6} y1={5} x2={3.6} y2={5} stroke="#BBF7D0" strokeWidth={1.5} />
          <path d="M3.6,-12 C14,-18 16,-8 3.6,-8 Z" fill="#22C55E" />
          <path d="M-3.6,-2 C-14,-7 -15,2 -3.6,2 Z" fill="#4ADE80" />
        </g>
      )}

      {/* Foreground 2-Joint Arms */}
      <ArticulatedArm coords={armL} armColor={DARK} padColor="#F472B6" strokeWidth={10.5} pawR={5.6} />
      <ArticulatedArm coords={armR} armColor={DARK} padColor="#F472B6" strokeWidth={10.5} pawR={5.6}>
        <SharedPawHeldProp prop={pose.prop} px={armR[4]} py={armR[5]} />
      </ArticulatedArm>
    </g>
  );
};

// ---------------- 4. BUNNY (Thỏ Bông) 2D ----------------
const BunnyBody: React.FC<{ pose: OwlPose; uid: string }> = ({ pose, uid }) => {
  const sp = pose.specialPhase ?? 0;
  const t = pose.time ?? pose.effectTime ?? 0;
  const isSpecial = sp > 0;
  const FUR = '#FFF1F2';
  const FUR_STROKE = '#FBCFE8';
  const EAR_INNER = '#F472B6';

  let bY = 0;
  let bRot = 0;
  let earL = pose.tuft * 0.6;
  let earR = -pose.tuft * 0.6;
  let carrot: [number, number, number, number] = [60, 74, 20, 0];
  let { armL, armR } = defaultArmsFromPose(pose, 36, 70, 84, 70);

  if (isSpecial) {
    if (sp < 0.45) {
      const nib = Math.sin(t * 24);
      earL = Math.sin(t * 6) * 4;
      earR = -earL;
      carrot = [60, 68 + Math.abs(nib) * 1.2, 22, 1];
      armL = [36, 70, 34, 77, 52, 69 + Math.abs(nib)];
      armR = [84, 70, 86, 77, 67, 66 + Math.abs(nib)];
    } else if (sp < 0.58) {
      const k = smooth((sp - 0.45) / 0.13);
      bY = 5 * k;
      earL = -13 * k;
      earR = 13 * k;
    } else if (sp < 0.88) {
      const local = (sp - 0.58) / 0.30;
      const air = Math.sin(local * Math.PI);
      bY = -22 * air;
      bRot = Math.sin(local * Math.PI * 2) * 10;
      const earLag = Math.cos(local * Math.PI) * 15;
      earL = earLag;
      earR = -earLag;
      armL = [36, 70, 22, 62, 24, 52];
      armR = [84, 70, 98, 62, 96, 52];
    }
  }

  const elTipX = 42 - earL * 0.7;
  const erTipX = 78 - earR * 0.7;

  return (
    <g transform={`translate(0 ${bY}) translate(60 114) rotate(${bRot}) translate(-60 -114)`}>
      {/* Fluffy Cotton Tail */}
      <circle cx={88} cy={98} r={8.5} fill="#FFFFFF" stroke={FUR_STROKE} strokeWidth={1.2} />

      {/* Feet */}
      <g transform={`translate(0 ${-pose.footL})`}>
        <ellipse cx={47} cy={112} rx={9} ry={4.6} fill={FUR} stroke={FUR_STROKE} strokeWidth={1.2} />
        <ellipse cx={47} cy={112} rx={4} ry={2.1} fill={EAR_INNER} opacity={0.75} />
      </g>
      <g transform={`translate(0 ${-pose.footR})`}>
        <ellipse cx={73} cy={112} rx={9} ry={4.6} fill={FUR} stroke={FUR_STROKE} strokeWidth={1.2} />
        <ellipse cx={73} cy={112} rx={4} ry={2.1} fill={EAR_INNER} opacity={0.75} />
      </g>

      {/* Torso */}
      <ellipse cx={60} cy={84} rx={27} ry={27.5} fill={FUR} stroke={FUR_STROKE} strokeWidth={1.2} />
      <ellipse cx={60} cy={89} rx={17.5} ry={18.5} fill="#FFFFFF" />

      {pose.prop === 'book' && <SharedBookProp />}

      {/* Head */}
      <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 60)`}>
        {/* Long Articulated Ears */}
        <path d={`M44,24 Q${39 - earL * 0.3},8 ${elTipX},-12`} stroke={FUR} strokeWidth={15} strokeLinecap="round" fill="none" />
        <path d={`M44,22 Q${39 - earL * 0.3},8 ${elTipX + 0.5},-8`} stroke={EAR_INNER} strokeWidth={7.5} strokeLinecap="round" fill="none" opacity={0.75} />
        <path d={`M76,24 Q${81 - earR * 0.3},8 ${erTipX},-12`} stroke={FUR} strokeWidth={15} strokeLinecap="round" fill="none" />
        <path d={`M76,22 Q${81 - earR * 0.3},8 ${erTipX - 0.5},-8`} stroke={EAR_INNER} strokeWidth={7.5} strokeLinecap="round" fill="none" opacity={0.75} />

        <ellipse cx={60} cy={46} rx={29} ry={24} fill={FUR} stroke={FUR_STROKE} strokeWidth={1.2} />

        <Eye cx={47} cy={46} pose={pose} clipId={`${uid}bl`} lidColor="#FCE7F3" lidStroke="#9F1239" irisColor="#4C0519" rBase={9.5} happyStroke="#4C0519" />
        <Eye cx={73} cy={46} pose={pose} clipId={`${uid}br`} lidColor="#FCE7F3" lidStroke="#9F1239" irisColor="#4C0519" rBase={9.5} happyStroke="#4C0519" />

        {pose.eyes === 'sad' && (
          <path d="M37,33 L53,29 M67,29 L83,33" stroke="#4C0519" strokeWidth={2.2} strokeLinecap="round" />
        )}
        <ellipse cx={35} cy={55} rx={5} ry={2.8} fill={EAR_INNER} opacity={0.55} />
        <ellipse cx={85} cy={55} rx={5} ry={2.8} fill={EAR_INNER} opacity={0.55} />

        {/* Whisker Pads & Incisors */}
        <ellipse cx={56} cy={55} rx={5.8} ry={4.2} fill="#FFFFFF" />
        <ellipse cx={64} cy={55} rx={5.8} ry={4.2} fill="#FFFFFF" />
        <rect x={57.2} y={56} width={5.6} height={4} rx={1.2} fill="#FFFFFF" stroke="#9F1239" strokeWidth={0.9} />
        <line x1={60} y1={56} x2={60} y2={60} stroke="#9F1239" strokeWidth={0.8} />
        <path d="M57,51.2 L63,51.2 L60,54.6 Z" fill="#EC4899" />
        <path d="M54.5,56.2 Q57.2,58.6 60,55.2 Q62.8,58.6 65.5,56.2" stroke="#831843" strokeWidth={1.5} fill="none" strokeLinecap="round" />

        <SharedHeadProps prop={pose.prop} />
      </g>

      {/* Carrot Prop */}
      {carrot[3] > 0 && (
        <g transform={`translate(${carrot[0]} ${carrot[1]}) rotate(${carrot[2]})`}>
          <path d="M-5.2,-12 L5.2,-12 L0,15 Z" fill="#F97316" stroke="#EA580C" strokeWidth={1} />
          <path d="M-3.2,-5 h6.4 M-2.2,2 h4.4" stroke="#C2410C" strokeWidth={1.2} strokeLinecap="round" />
          <path d="M0,-12 C-6,-20 -8,-15 -2,-12 C0,-21 5,-21 2,-12 C8,-16 7,-19 0,-12 Z" fill="#16A34A" />
        </g>
      )}

      {/* Foreground 2-Joint Arms */}
      <ArticulatedArm coords={armL} armColor={FUR} pawColor="#FFFFFF" padColor={EAR_INNER} strokeWidth={9} pawR={5} />
      <ArticulatedArm coords={armR} armColor={FUR} pawColor="#FFFFFF" padColor={EAR_INNER} strokeWidth={9} pawR={5}>
        <SharedPawHeldProp prop={pose.prop} px={armR[4]} py={armR[5]} />
      </ArticulatedArm>
    </g>
  );
};

// ---------------- 5. CAPYBARA (Capy Phú Quý) 2D ----------------
const CapybaraBody: React.FC<{ pose: OwlPose; uid: string }> = ({ pose, uid }) => {
  const sp = pose.specialPhase ?? 0;
  const isSpecial = sp > 0;
  const FUR = '#9A5B25';
  const FUR_DARK = '#5C2D0C';
  const SNOUT = '#6E3812';
  const BELLY = '#CA8A53';

  let { armL, armR } = defaultArmsFromPose(pose, 34, 70, 86, 70);
  let birdOpacity = 0;
  let birdDx = 0;
  let birdDy = 0;
  let bubbleR = 0;

  if (isSpecial) {
    armL = [34, 72, 30, 86, 42, 97];
    armR = [86, 72, 90, 86, 78, 97];
    if (sp < 0.25) {
      const k = smooth(sp / 0.25);
      birdOpacity = k;
      birdDx = (1 - k) * -26;
      birdDy = (1 - k) * -20;
    } else if (sp < 0.82) {
      birdOpacity = 1;
      bubbleR = 1.5 + Math.sin(((sp - 0.25) / 0.57) * Math.PI) * 4.2;
    } else {
      const k = smooth((sp - 0.82) / 0.18);
      birdOpacity = 1 - k;
      birdDx = k * 26;
      birdDy = k * -20;
    }
  }

  return (
    <g>
      {/* Feet */}
      <g transform={`translate(0 ${-pose.footL})`}>
        <path d="M41,115 q1.5,-6 7.5,-6 q6,0 7.5,6 z" fill={FUR_DARK} />
      </g>
      <g transform={`translate(0 ${-pose.footR})`}>
        <path d="M64,115 q1.5,-6 7.5,-6 q6,0 7.5,6 z" fill={FUR_DARK} />
      </g>

      {/* Torso */}
      <ellipse cx={60} cy={84} rx={30.5} ry={27.5} fill={FUR} />
      <ellipse cx={60} cy={89} rx={19.5} ry={18.5} fill={BELLY} />

      {pose.prop === 'book' && <SharedBookProp />}

      {/* Head */}
      <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 60)`}>
        <ellipse cx={35} cy={25} rx={6.8} ry={5.8} transform="rotate(-20 35 25)" fill={FUR_DARK} />
        <ellipse cx={85} cy={25} rx={6.8} ry={5.8} transform="rotate(20 85 25)" fill={FUR_DARK} />
        <rect x={28} y={21} width={64} height={48} rx={23} fill={FUR} />

        {/* Yuzu Tangerine on Head + Yellow Bird */}
        <g>
          <ellipse cx={60} cy={14} rx={10} ry={7.8} fill="#F97316" stroke="#EA580C" strokeWidth={1} />
          <ellipse cx={57} cy={11.5} rx={2.8} ry={1.6} fill="#FEF08A" opacity={0.65} />
          <path d="M60,6 C65,1 70,5 62,8 Z" fill="#16A34A" />
          {birdOpacity > 0.02 && (
            <g opacity={birdOpacity} transform={`translate(${birdDx} ${birdDy})`}>
              <ellipse cx={60} cy={1} rx={6.5} ry={5.4} fill="#FACC15" />
              <circle cx={62.5} cy={-0.5} r={1.2} fill="#1E293B" />
              <path d="M66,-0.5 L69.5,0.8 L66,2 Z" fill="#F97316" />
              <path d="M58,1 C53,-4 51,1 58,3 Z" fill="#EAB308" />
            </g>
          )}
        </g>

        <Eye cx={44} cy={43} pose={pose} clipId={`${uid}cl`} lidColor="#854D22" lidStroke={FUR_DARK} irisColor="#271203" baseLid={0.32} rBase={8.5} happyStroke="#271203" />
        <Eye cx={76} cy={43} pose={pose} clipId={`${uid}cr`} lidColor="#854D22" lidStroke={FUR_DARK} irisColor="#271203" baseLid={0.32} rBase={8.5} happyStroke="#271203" />

        <ellipse cx={34} cy={54} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.5} />
        <ellipse cx={86} cy={54} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.5} />

        {/* Characteristic Blunt Capybara Snout */}
        <rect x={47} y={40} width={26} height={23.5} rx={10.5} fill={SNOUT} />
        <ellipse cx={54.5} cy={47} rx={2} ry={2.5} fill="#271203" />
        <ellipse cx={65.5} cy={47} rx={2} ry={2.5} fill="#271203" />
        <line x1={60} y1={49} x2={60} y2={56} stroke="#271203" strokeWidth={2} strokeLinecap="round" />
        <path d="M54,58 Q60,54 66,58" stroke="#271203" strokeWidth={2} fill="none" strokeLinecap="round" />
        {bubbleR > 0.2 && (
          <circle cx={70} cy={47} r={bubbleR} fill="#E0F2FE" fillOpacity={0.78} stroke="#7DD3FC" strokeWidth={1.2} />
        )}

        <SharedHeadProps prop={pose.prop} />
      </g>

      {/* Hinoki Wooden Onsen Tub during Special */}
      {isSpecial && (
        <g>
          <path d="M22,98 C22,116 98,116 98,98 Z" fill="#D97706" stroke="#92400E" strokeWidth={1.5} />
          <ellipse cx={60} cy={98} rx={38} ry={8} fill="#FEF3C7" stroke="#B45309" strokeWidth={1.5} />
          <ellipse cx={60} cy={98} rx={34} ry={6} fill="#38BDF8" opacity={0.78} />
          <circle cx={38} cy={99} r={3.8} fill="#F97316" />
          <path d="M30,88 Q26,80 31,72 Q35,64 30,56" stroke="#94A3B8" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.65} />
          <path d="M90,88 Q94,80 89,72 Q85,64 90,56" stroke="#94A3B8" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.65} />
        </g>
      )}

      {/* Foreground 2-Joint Arms */}
      <ArticulatedArm coords={armL} armColor={FUR} pawColor={FUR_DARK} strokeWidth={9.5} pawR={5} />
      <ArticulatedArm coords={armR} armColor={FUR} pawColor={FUR_DARK} strokeWidth={9.5} pawR={5}>
        <SharedPawHeldProp prop={pose.prop} px={armR[4]} py={armR[5]} />
      </ArticulatedArm>
    </g>
  );
};

// ---------------- 6. FOX (Cáo Kem) 2D ----------------
const FoxBody: React.FC<{ pose: OwlPose; uid: string }> = ({ pose, uid }) => {
  const sp = pose.specialPhase ?? 0;
  const t = pose.time ?? pose.effectTime ?? 0;
  const isSpecial = sp > 0;
  const FUR = '#EA580C';
  const CREAM_FUR = '#FFFBEB';
  const SOCK = '#271712';

  let fY = 0;
  let fSx = 1;
  let fSy = 1;
  let tailSpeed = 3.5;
  let tailAmp = 1;
  let starOpacity = 0;
  let starY = 76;
  let { armL, armR } = defaultArmsFromPose(pose, 35, 70, 85, 70);

  if (isSpecial) {
    if (sp < 0.34) {
      const k = smooth(Math.min(1, sp / 0.15));
      const wiggle = Math.sin(t * 26) * 2.2;
      fY = 5.5 * k;
      fSx = 1 + 0.1 * k + wiggle * 0.015;
      fSy = 1 - 0.1 * k;
      tailSpeed = 20;
      tailAmp = 1.7;
      armL = [35, 72, 32, 86, 44, 98];
      armR = [85, 72, 88, 86, 76, 98];
    } else if (sp < 0.64) {
      const local = (sp - 0.34) / 0.30;
      const arc = Math.sin(local * Math.PI);
      fY = -23 * arc;
      fSx = 0.94;
      fSy = 1.08;
      tailSpeed = 14;
      tailAmp = 1.4;
      armL = [35, 70, 36, 76, 52, 74];
      armR = [85, 70, 84, 76, 68, 74];
      starOpacity = local > 0.35 ? 1 : 0;
      starY = 74;
    } else {
      armL = [35, 70, 36, 80, 51, 78];
      armR = [85, 70, 84, 80, 69, 78];
      starOpacity = 1;
      starY = 77;
    }
  }

  const fw1 = Math.sin(t * tailSpeed) * 7 * tailAmp;
  const fw2 = Math.sin(t * tailSpeed - 0.85) * 10 * tailAmp;
  const tipX = 103 + fw2 * 0.45;
  const tipY = 66 + fw2;

  return (
    <g transform={`translate(0 ${fY}) translate(60 114) scale(${fSx} ${fSy}) translate(-60 -114)`}>
      {/* Sweeping S-Curve Tail */}
      <path d={`M78,96 C96,${102 + fw1} 110,${82 + fw1} ${tipX},${tipY}`} stroke={FUR} strokeWidth={15} strokeLinecap="round" fill="none" />
      <path d={`M${tipX - 2},${tipY + 6} Q${tipX + 2},${tipY} ${tipX - 2},${tipY - 5}`} stroke={CREAM_FUR} strokeWidth={12} strokeLinecap="round" fill="none" />

      {/* Feet */}
      <g transform={`translate(0 ${-pose.footL})`}>
        <ellipse cx={47} cy={112} rx={7.5} ry={4.5} fill={SOCK} />
      </g>
      <g transform={`translate(0 ${-pose.footR})`}>
        <ellipse cx={73} cy={112} rx={7.5} ry={4.5} fill={SOCK} />
      </g>

      {/* Torso & Cream Chest Ruff */}
      <ellipse cx={60} cy={84} rx={27.5} ry={28.5} fill={FUR} />
      <path d="M44,72 Q60,66 76,72 Q80,96 60,108 Q40,96 44,72 Z" fill={CREAM_FUR} />

      {pose.prop === 'book' && <SharedBookProp />}

      {/* Head */}
      <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 60)`}>
        <g transform={`rotate(${-pose.tuft * 0.5} 37 22)`}>
          <path d="M31,32 L25,4 L49,21 Z" fill={FUR} />
          <path d="M28,17 L25,4 L38,13 Z" fill={SOCK} />
          <path d="M33,28 L30,13 L44,22 Z" fill="#FDE68A" />
        </g>
        <g transform={`rotate(${pose.tuft * 0.5} 83 22)`}>
          <path d="M89,32 L95,4 L71,21 Z" fill={FUR} />
          <path d="M92,17 L95,4 L82,13 Z" fill={SOCK} />
          <path d="M87,28 L90,13 L76,22 Z" fill="#FDE68A" />
        </g>

        <ellipse cx={60} cy={45} rx={30} ry={24} fill={FUR} />
        <path d="M29.5,46 C28.5,61 45,68 60,62 C52,50 40,42 29.5,46 Z" fill={CREAM_FUR} />
        <path d="M90.5,46 C91.5,61 75,68 60,62 C68,50 80,42 90.5,46 Z" fill={CREAM_FUR} />

        <Eye cx={47} pose={pose} clipId={`${uid}fl`} lidColor={FUR} lidStroke="#9A3412" irisColor={SOCK} rBase={9.5} happyStroke={SOCK} />
        <Eye cx={73} pose={pose} clipId={`${uid}fr`} lidColor={FUR} lidStroke="#9A3412" irisColor={SOCK} rBase={9.5} happyStroke={SOCK} />

        {pose.eyes === 'sad' && (
          <path d="M37,32 L53,28 M67,28 L83,32" stroke={SOCK} strokeWidth={2.3} strokeLinecap="round" />
        )}
        <ellipse cx={37} cy={56} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.55} />
        <ellipse cx={83} cy={56} rx={4.5} ry={2.5} fill="#FB7185" opacity={0.55} />

        {/* Snout */}
        <ellipse cx={60} cy={55} rx={8} ry={4.8} fill={CREAM_FUR} />
        <ellipse cx={60} cy={52.5} rx={3.8} ry={2.6} fill={SOCK} />
        <path d="M55,56.5 Q60,60.2 65,56.5" stroke={SOCK} strokeWidth={1.7} fill="none" strokeLinecap="round" />

        <SharedHeadProps prop={pose.prop} />
      </g>

      {/* Golden Star Trophy in Special */}
      {starOpacity > 0 && (
        <g transform={`translate(60 ${starY}) rotate(${(t * 75) % 360})`} opacity={starOpacity}>
          <path d="M0,-9.5 L2.6,-2.8 L9.5,-2 L4,2.4 L5.8,9 L0,5.2 L-5.8,9 L-4,2.4 L-9.5,-2 L-2.6,-2.8 Z" fill="#FACC15" stroke="#F59E0B" strokeWidth={1} />
        </g>
      )}

      {/* Foreground 2-Joint Arms */}
      <ArticulatedArm coords={armL} armColor={FUR} pawColor={SOCK} padColor="#F472B6" strokeWidth={9} pawR={4.8} />
      <ArticulatedArm coords={armR} armColor={FUR} pawColor={SOCK} padColor="#F472B6" strokeWidth={9} pawR={4.8}>
        <SharedPawHeldProp prop={pose.prop} px={armR[4]} py={armR[5]} />
      </ArticulatedArm>
    </g>
  );
};

interface Props {
  pose: OwlPose;
  width: number;
  title?: string;
  species?: PetSpecies;
}

/**
 * Unified 2D SVG rig for all 6 study companions (Owl, Dragon, Panda, Bunny, Capybara, Fox).
 */
export const OwlSvg: React.FC<Props> = ({ pose, width, title, species = 'owl' }) => {
  const uid = useId().replace(/:/g, '');
  const height = (width * 144) / 120;
  // Spin = rotation around the vertical axis, shown as horizontal scaling
  const spinScale = Math.cos(pose.spin * Math.PI * 2);
  const flip = pose.facing * (Math.abs(spinScale) < 0.08 ? 0.08 * Math.sign(spinScale || 1) : spinScale);
  const pivot = 'translate(60 114)';
  const unpivot = 'translate(-60 -114)';
  const happyCheeks = pose.eyes === 'happy' ? 0.55 : 0;
  const prop = pose.prop;

  return (
    <svg width={width} height={height} viewBox="0 -24 120 144" role="img" aria-label={title} style={{ overflow: 'visible', display: 'block' }}>
      {title && <title>{title}</title>}
      <g transform={`${pivot} scale(${flip} 1) ${unpivot}`}>
        <g transform={`translate(0 ${pose.bodyY}) ${pivot} rotate(${pose.lean}) scale(${pose.squashX} ${pose.squashY}) ${unpivot}`}>
          {species === 'dragon' ? (
            <DragonBody pose={pose} uid={uid} />
          ) : species === 'panda' ? (
            <PandaBody pose={pose} uid={uid} />
          ) : species === 'bunny' ? (
            <BunnyBody pose={pose} uid={uid} />
          ) : species === 'capybara' ? (
            <CapybaraBody pose={pose} uid={uid} />
          ) : species === 'fox' ? (
            <FoxBody pose={pose} uid={uid} />
          ) : (
            <>
              <Foot x={50} lift={pose.footL} />
              <Foot x={70} lift={pose.footR} />

              {/* body */}
              <ellipse cx={60} cy={82} rx={30} ry={31} fill={BROWN} />
              <ellipse cx={60} cy={88} rx={19} ry={21} fill={CREAM} />
              <path
                d="M51,80 q2.5,3 5,0 M59,80 q2.5,3 5,0 M55,87 q2.5,3 5,0 M63,87 q2.5,3 5,0 M47,87 q2.5,3 5,0 M51,94 q2.5,3 5,0 M59,94 q2.5,3 5,0"
                stroke="#D9BC8F" strokeWidth={1.3} fill="none" strokeLinecap="round"
              />

              {prop === 'book' && (
                <g>
                  <rect x={46} y={88} width={28} height={18} rx={2} fill="#3B82F6" />
                  <rect x={48} y={90} width={11} height={14} rx={1} fill="#EFF6FF" />
                  <rect x={61} y={90} width={11} height={14} rx={1} fill="#EFF6FF" />
                  <path d="M50,94 h7 M50,97 h7 M63,94 h7 M63,97 h7" stroke="#93C5FD" strokeWidth={1} />
                </g>
              )}

              <Wing side={-1} angle={pose.wingL} />
              <Wing side={1} angle={pose.wingR}>
                {prop === 'magnifier' && (
                  <g>
                    <line x1={88} y1={106} x2={83} y2={113} stroke="#64748B" strokeWidth={3} strokeLinecap="round" />
                    <circle cx={92} cy={101} r={6.5} fill="#BFDBFE" fillOpacity={0.55} stroke="#64748B" strokeWidth={2.4} />
                  </g>
                )}
                {prop === 'flag' && (
                  <g>
                    <line x1={91} y1={106} x2={91} y2={76} stroke="#92400E" strokeWidth={2} strokeLinecap="round" />
                    <path d="M91,76 L107,81 L91,87 Z" fill="#EF4444" />
                  </g>
                )}
              </Wing>

              {/* head */}
              <g transform={`translate(${pose.headX} ${pose.headY}) rotate(${pose.headTilt} 60 64)`}>
                <g transform={`rotate(${-pose.tuft} 42 30)`}>
                  <path d="M37,31 L31,9 L50,24 Z" fill={BROWN_DARK} />
                </g>
                <g transform={`rotate(${pose.tuft} 78 30)`}>
                  <path d="M83,31 L89,9 L70,24 Z" fill={BROWN_DARK} />
                </g>
                <ellipse cx={60} cy={44} rx={30} ry={26} fill={BROWN} />
                <ellipse cx={47} cy={45} rx={14} ry={13.5} fill={DISC} />
                <ellipse cx={73} cy={45} rx={14} ry={13.5} fill={DISC} />

                <Eye cx={47} pose={pose} clipId={`${uid}l`} />
                <Eye cx={73} pose={pose} clipId={`${uid}r`} />

                {pose.eyes === 'sad' && (
                  <path d="M37,32 L53,28 M67,28 L83,32" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
                )}
                <ellipse cx={38} cy={56} rx={4.5} ry={2.6} fill="#F9A8D4" opacity={happyCheeks} />
                <ellipse cx={82} cy={56} rx={4.5} ry={2.6} fill="#F9A8D4" opacity={happyCheeks} />

                {/* beak: the lower jaw drops as it opens */}
                {pose.beak > 0.05 && (
                  <>
                    <ellipse cx={60} cy={56.5} rx={3.6} ry={pose.beak * 3.2} fill="#7A2E1D" />
                    <path d={`M56.5,${56 + pose.beak * 3} L63.5,${56 + pose.beak * 3} L60,${60 + pose.beak * 4.5} Z`} fill="#D9822B" />
                  </>
                )}
                <path d="M54.5,51 Q60,48.5 65.5,51 L60,58.5 Z" fill={ORANGE} />

                <SharedHeadProps prop={prop} />
              </g>
            </>
          )}
        </g>
      </g>

      {/* effects are not mirrored so text stays readable */}
      <Effects pose={pose} ax={60 + pose.headX * pose.facing} ay={pose.bodyY + pose.headY} />
    </svg>
  );
};

export const PetSvg = OwlSvg;
