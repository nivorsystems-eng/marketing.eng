import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {C, MONO, NOISE, SANS} from '../launch/kit';
import {alive, EASE, EASE_IN, EASE_OUT, punch, shake} from '../launch/motion';

// Nivor logo sting — PREMIUM CUT (owner, 2026-10-12): "dramatic, cinematic, trustworthy, not kid games; Tesla door".
// Same mechanism as NivorTumbler (neon rings drive the 4 cyan parts, click on completion) with the toy signals removed:
// no HUD text, no sparks/shockwave/light leak, ~40% less glow, slower deliberate cadence, ONE payoff effect (white-hot
// flash cooling to cyan) + a key light that breathes up through the build. Calm and certain > trying to impress.
// Used as the OUTRO / end card (full) and as a 1 s sting (trim around the click). Sound: scripts/sfx_tumbler_premium.py
// renders one frame-exact track (actuator motors, muted latches, low inhale, silence, Tesla-door THUNK + soft-close
// cinch + sub boom + dark tail). T below MUST match it.

export const PREMIUM_FRAMES = 135;
const FPS = 30;
const CY = 800;
const HS = 2.2;
export const PT = {start: [10, 28, 46, 64], lock: [24, 42, 60, 78], implode: 82, click: 88, word: 98} as const;
const T = PT;
const WRONG = [-150, 120, -205, 115];
const RINGS = [
  {r: 290, w: 12, dash: '1.5 9', drift: 14},
  {r: 330, w: 3.5, dash: '58 16', drift: -11},
  {r: 370, w: 8, dash: '2 20', drift: 9},
  {r: 410, w: 2.5, dash: '170 34 18 34', drift: -7},
];
const CYAN = C.cyan;
const ICE = '#BFEFFA';

type Pt = [number, number];
const MARK: {pts: Pt[]; out: Pt}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0]},
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0]},
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8]},
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8]},
];
const MC: Pt = [96, 89];
const px = ([x, y]: Pt): Pt => [540 + (x - MC[0]) * HS, CY + (y - MC[1]) * HS];
const PTS = MARK.map((m) => m.pts.map(px));
const CEN = PTS.map((p) => [p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[1], 0) / 4] as Pt);
const ptsStr = (p: Pt[]) => p.map((q) => q.join(',')).join(' ');
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) =>
  interpolate(f, [a, b], [from, to], {...clamp, easing});

const prog = (f: number, i: number) => lin(f, T.start[i], T.lock[i], 0, 1, EASE);
const partRot = (f: number, i: number) => WRONG[i] * (1 - prog(f, i));
const ringAng = (f: number, i: number) => RINGS[i].drift * (Math.min(f, T.lock[i]) / FPS) - WRONG[i] * 1.5 * prog(f, i);
const flash = (f: number, at: number, len = 10) => (f < at || f > at + len ? 0 : f - at < 1 ? 1 : 1 - EASE_OUT((f - at) / len));

const Ring: React.FC<{f: number; i: number}> = ({f, i}) => {
  if (f >= T.click) return null; // the lines are gone the instant it locks
  const g = RINGS[i];
  const active = f >= T.start[i] - 2 && f < T.lock[i];
  const locked = f >= T.lock[i];
  const fl = flash(f, T.lock[i], 14);
  const level = (locked ? 0.42 + 0.35 * fl : active ? 0.8 : 0.3) * lin(f, 0, 12, 0.2, 1, EASE_OUT);
  const imp = lin(f, T.implode, T.click, 0, 1, EASE_IN);
  const r = g.r * (1 - 0.28 * imp) - i * 20 * imp;
  const fade = lin(f, T.click - 3, T.click, 1, 0);
  const a = ringAng(f, i);
  const spd = Math.abs(ringAng(f, i) - ringAng(f - 1, i));
  const circle = (ang: number, op: number, key: string) => (
    <circle key={key} cx={540} cy={CY} r={r} fill="none" stroke={ICE} strokeWidth={g.w} strokeDasharray={g.dash} opacity={op}
      transform={`rotate(${ang} 540 ${CY})`} />
  );
  return (
    <g style={{filter: `drop-shadow(0 0 ${4 + 6 * fl}px ${CYAN}aa)`}} opacity={level * fade}>
      <circle cx={540} cy={CY} r={r} fill="none" stroke={CYAN} strokeWidth={1} opacity={0.22} />
      {spd > 4 && circle(ringAng(f - 0.5, i), 0.2, 't')}
      {circle(a, 1, 'm')}
      {active && (
        <circle cx={540} cy={CY} r={r} fill="none" stroke={ICE} strokeWidth={g.w + 2} pathLength={360} strokeDasharray="10 350"
          transform={`rotate(${a - 90} 540 ${CY})`} opacity={0.7} />
      )}
    </g>
  );
};

const Parts: React.FC<{f: number}> = ({f}) => {
  const hot = 0.75 * flash(f, T.click, 22); // the one payoff effect: white-hot, cooling back to cyan
  const piece = (i: number, rot: number, op: number, key: string) => {
    const m = MARK[i];
    const lift = f < T.lock[i] ? 6 : f < T.click - 3 ? 3 : lin(f, T.click - 3, T.click, 3, 0, EASE_IN);
    const over = f >= T.click ? -0.8 * Math.sin((f - T.click) * 1.1) * Math.exp(-(f - T.click) / 2.4) : 0;
    const d = (lift + over) * HS;
    return <polygon key={key} points={ptsStr(PTS[i])} fill="url(#pFill)" opacity={op}
      transform={`translate(${m.out[0] * d} ${m.out[1] * d}) rotate(${rot} ${CEN[i][0]} ${CEN[i][1]})`} />;
  };
  const power = (i: number) => (f >= T.click ? 1 : f >= T.lock[i] ? 0.72 + 0.25 * flash(f, T.lock[i], 14) : 0.32);
  return (
    <>
      <defs>
        <linearGradient id="pFill" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#8EE6F6" />
          <stop offset="0.55" stopColor={CYAN} />
          <stop offset="1" stopColor="#0B8FAD" />
        </linearGradient>
      </defs>
      {MARK.map((_, i) => {
        const g = power(i);
        const spd = Math.abs(partRot(f, i) - partRot(f - 1, i));
        return (
          <g key={i} style={{filter: `drop-shadow(0 0 ${5 + 8 * g + 18 * hot}px ${CYAN}${g > 0.9 ? '99' : '55'})`}}>
            {spd > 4 && piece(i, partRot(f - 0.5, i), 0.18, 'a')}
            {piece(i, partRot(f, i), 0.3 + 0.7 * Math.min(1, g), 'm')}
          </g>
        );
      })}
      {hot > 0 && <g opacity={hot} style={{mixBlendMode: 'screen'}}>{MARK.map((_, i) => <polygon key={i} points={ptsStr(PTS[i])} fill="#FFFFFF" />)}</g>}
    </>
  );
};

const Wordmark: React.FC<{f: number}> = ({f}) => {
  if (f < T.word) return null;
  const p = lin(f, T.word, T.word + 20, 0, 1, EASE_OUT);
  const tag = lin(f, T.word + 12, T.word + 30, 0, 1, EASE_OUT);
  const sweep = lin(f, T.word + 6, T.word + 40, -30, 130, EASE);
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: CY + 290, textAlign: 'center', transform: alive(f, 'wm', 0.25)}}>
      <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 84, letterSpacing: '0.46em', textIndent: '0.46em', opacity: p,
        transform: `translateY(${(1 - p) * 18}px)`,
        backgroundImage: `linear-gradient(100deg, #E6EBF2 0%, #E6EBF2 ${sweep - 12}%, #FFFFFF ${sweep}%, #E6EBF2 ${sweep + 12}%, #E6EBF2 100%)`,
        WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>
        NIVOR
      </div>
      <div style={{marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.42em', textIndent: '0.42em', color: C.mut,
        opacity: tag * 0.9, transform: `translateY(${(1 - tag) * 10}px)`}}>
        LAUNCH FILMS FOR SAAS
      </div>
    </div>
  );
};

export const NivorTumblerPremium: React.FC = () => {
  const f = useCurrentFrame();
  const build = lin(f, 0, T.click, 0, 1);
  // camera: one slow continuous push through the whole build, a restrained punch on the lock, a 3 px settle
  const dolly = 1 + 0.07 * EASE_IN(build) + 0.015 * lin(f, T.click, PREMIUM_FRAMES, 0, 1);
  const cam = dolly * (1 + (punch(f, [T.click]) - 1) * 0.45);
  // key light behind the mark: breathes up with the build, flares on the click, settles to a calm level
  const key = 0.25 + 0.45 * build ** 1.5 + 0.5 * flash(f, T.click, 26) - (f >= T.click ? 0.18 * lin(f, T.click, T.click + 30, 0, 1) : 0);
  return (
    <AbsoluteFill style={{background: '#04060A', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse 60% 34% at 50% ${(CY / 1920) * 100}%, ${CYAN}${Math.round(Math.min(1, key) * 70).toString(16).padStart(2, '0')} 0%, #0A1622 45%, transparent 75%)`}} />
      <div style={{position: 'absolute', inset: 0, transform: `scale(${cam}) ${shake(f, [T.click], 3)}`, transformOrigin: `540px ${CY}px`}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          {RINGS.map((_, i) => <Ring key={i} f={f} i={i} />)}
          <Parts f={f} />
        </svg>
        <Wordmark f={f} />
      </div>
      {/* lens: soft vignette + fine moving grain (film, not template) */}
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 80% 62% at 50% 44%, transparent 45%, rgba(0,0,0,0.75) 100%)'}} />
      <div style={{position: 'absolute', inset: 0, backgroundImage: NOISE, backgroundSize: '240px 240px', backgroundPosition: `${(f * 37) % 240}px ${(f * 53) % 240}px`,
        opacity: 0.05, mixBlendMode: 'overlay'}} />
      <Audio src={staticFile('sfx/nivor-tumbler-premium.wav')} />
    </AbsoluteFill>
  );
};
