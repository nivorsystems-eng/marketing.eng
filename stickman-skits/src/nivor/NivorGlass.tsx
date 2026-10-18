import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {C, MONO, SANS} from '../launch/kit';
import {alive, EASE, EASE_IN, EASE_OUT, punch, shake} from '../launch/motion';
import {PT as T, PREMIUM_FRAMES} from './NivorTumblerPremium';

// Nivor logo sting — HYPERGLASS on white (owner, 2026-10-12: "premium, simplistic, trustworthy; hyperglass with white,
// not black + neon"). Same mechanism, timing and Tesla-door sound as the premium cut (T imported, audio reused):
// etched watch-dial rings on glass tracks drive 4 cyan-tinted glass slabs; each lock clears the glass + a glint; on the
// THUNK the dials dissolve and ONE glint sweeps the whole mark with a soft bloom and a caustic light pool beneath it.

export const GLASS_FRAMES = PREMIUM_FRAMES;
const FPS = 30;
const CY = 800;
const HS = 2.2;
const WRONG = [-150, 120, -205, 115];
const RINGS = [
  {r: 290, w: 12, dash: '1.2 8', drift: 14},
  {r: 330, w: 4, dash: '40 14', drift: -11},
  {r: 370, w: 9, dash: '1.2 18', drift: 9},
  {r: 410, w: 3, dash: '150 30 14 30', drift: -7},
];
const INK = '#0E1621';
const SLATE = '#5B6B7E';
const CYAN = C.cyan;
const DEEP = '#0A8FB0';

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
const inset = (p: Pt[], c: Pt, k: number) => p.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k] as Pt);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) =>
  interpolate(f, [a, b], [from, to], {...clamp, easing});

const prog = (f: number, i: number) => lin(f, T.start[i], T.lock[i], 0, 1, EASE);
const partRot = (f: number, i: number) => WRONG[i] * (1 - prog(f, i));
const ringAng = (f: number, i: number) => RINGS[i].drift * (Math.min(f, T.lock[i]) / FPS) - WRONG[i] * 1.5 * prog(f, i);
const pulse = (f: number, at: number, len = 10) => (f < at || f > at + len ? 0 : f - at < 1 ? 1 : 1 - EASE_OUT((f - at) / len));

/** Soft pastel light behind everything (what the glass refracts). Drifts slowly. */
const Blobs: React.FC<{f: number; blur: number; dx?: number; dy?: number; k?: number; amt?: number}> = ({f, blur, dx = 0, dy = 0, k = 1, amt = 1}) => {
  const t = f / FPS;
  return (
    <g opacity={amt} style={{filter: `blur(${blur}px)`}} transform={`translate(${dx} ${dy}) translate(540 ${CY}) scale(${k}) translate(-540 ${-CY})`}>
      <circle cx={420 + Math.sin(t * 0.6) * 60} cy={CY - 140 + Math.cos(t * 0.5) * 40} r={260} fill={CYAN} opacity={0.32} />
      <circle cx={690 + Math.cos(t * 0.45) * 70} cy={CY + 120 + Math.sin(t * 0.55) * 50} r={240} fill="#8AA8FF" opacity={0.26} />
      <circle cx={560 + Math.sin(t * 0.35) * 40} cy={CY + 260} r={180} fill="#B9F3FF" opacity={0.4} />
    </g>
  );
};

const Dial: React.FC<{f: number; i: number}> = ({f, i}) => {
  if (f >= T.click) return null;
  const g = RINGS[i];
  const active = f >= T.start[i] - 2 && f < T.lock[i];
  const locked = f >= T.lock[i];
  const fl = pulse(f, T.lock[i], 14);
  const imp = lin(f, T.implode, T.click, 0, 1, EASE_IN);
  const r = g.r * (1 - 0.28 * imp) - i * 20 * imp;
  const vis = lin(f, 0, 12, 0.3, 1, EASE_OUT) * lin(f, T.click - 4, T.click, 1, 0);
  const a = ringAng(f, i);
  const tick = active ? DEEP : locked ? SLATE : '#8D9AAB';
  return (
    <g opacity={vis}>
      {/* glass track: a white band with a soft shadow + a hairline edge */}
      <circle cx={540} cy={CY} r={r} fill="none" stroke="#FFFFFF" strokeWidth={g.w + 14} opacity={0.55} />
      <circle cx={540} cy={CY} r={r + (g.w + 14) / 2} fill="none" stroke={SLATE} strokeWidth={0.8} opacity={0.18} />
      {/* etched ticks rotate (the drive) */}
      <circle cx={540} cy={CY} r={r} fill="none" stroke={tick} strokeWidth={g.w} strokeDasharray={g.dash} opacity={active ? 0.85 : 0.45 + 0.3 * fl}
        transform={`rotate(${a} 540 ${CY})`} />
      {active && (
        <circle cx={540} cy={CY} r={r} fill="none" stroke={CYAN} strokeWidth={g.w + 3} pathLength={360} strokeDasharray="9 351" strokeLinecap="round"
          transform={`rotate(${a - 90} 540 ${CY})`} opacity={0.9} />
      )}
    </g>
  );
};

const GlassPiece: React.FC<{f: number; i: number}> = ({f, i}) => {
  const m = MARK[i];
  const rot = partRot(f, i);
  const lift = f < T.lock[i] ? 6 : f < T.click - 3 ? 3 : lin(f, T.click - 3, T.click, 3, 0, EASE_IN);
  const over = f >= T.click ? -0.8 * Math.sin((f - T.click) * 1.1) * Math.exp(-(f - T.click) / 2.4) : 0;
  const d = (lift + over) * HS;
  const tf = `translate(${m.out[0] * d} ${m.out[1] * d}) rotate(${rot} ${CEN[i][0]} ${CEN[i][1]})`;
  const clear = f >= T.lock[i] ? 1 : 0.55; // frosted until it locks
  // glints: a small one on this piece's lock, the big one sweeps the whole mark on the click
  const g1 = lin(f, T.lock[i], T.lock[i] + 12, -260, 260, EASE);
  const g2 = lin(f, T.click, T.click + 16, -420, 420, EASE_OUT);
  const glint = f >= T.click ? g2 : f >= T.lock[i] && f < T.lock[i] + 12 ? g1 : null;
  const pts = ptsStr(PTS[i]);
  return (
    <>
      {/* contact shadow, cast down and soft (cooler + tighter once seated) */}
      <g transform={`translate(0 ${30 - 8 * (f >= T.click ? 1 : 0)}) ${tf}`} style={{filter: 'blur(16px)'}}>
        <polygon points={pts} fill="#16324A" opacity={0.16 * clear + 0.04} />
      </g>
      <g transform={tf} opacity={0.55 + 0.45 * clear}>
        <clipPath id={`gc${i}`}>
          <polygon points={pts} />
        </clipPath>
        <g clipPath={`url(#gc${i})`}>
          <rect x={0} y={0} width={1080} height={1920} fill="#FFFFFF" opacity={0.55} />
          {/* fake refraction: the background light, magnified + offset + blurred, seen through the slab */}
          <Blobs f={f} blur={26} dx={-28} dy={-34} k={1.18} />
          <polygon points={pts} fill="url(#glassTint)" opacity={0.55 + 0.35 * clear} />
          {glint !== null && (
            <rect x={CEN[i][0] - 60 + glint} y={CY - 600} width={70} height={1200} fill="url(#glint)" transform={`rotate(24 ${CEN[i][0] + glint} ${CY})`} opacity={0.9} />
          )}
        </g>
        {/* rim light (white top-left → cyan-dark bottom-right) + inner bevel = thickness */}
        <polygon points={pts} fill="none" stroke="url(#rim)" strokeWidth={2.6} strokeLinejoin="round" />
        <polygon points={ptsStr(inset(PTS[i], CEN[i], 0.9))} fill="none" stroke="#FFFFFF" strokeWidth={1.2} opacity={0.55} strokeLinejoin="round" />
      </g>
    </>
  );
};

const Wordmark: React.FC<{f: number}> = ({f}) => {
  if (f < T.word) return null;
  const p = lin(f, T.word, T.word + 20, 0, 1, EASE_OUT);
  const tag = lin(f, T.word + 12, T.word + 30, 0, 1, EASE_OUT);
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: CY + 300, textAlign: 'center', transform: alive(f, 'wm', 0.25)}}>
      <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 84, letterSpacing: '0.46em', textIndent: '0.46em', color: INK, opacity: p,
        transform: `translateY(${(1 - p) * 18}px)`}}>NIVOR</div>
      <div style={{marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.42em', textIndent: '0.42em', color: '#7C8A9B',
        opacity: tag, transform: `translateY(${(1 - tag) * 10}px)`}}>LAUNCH FILMS FOR SAAS</div>
    </div>
  );
};

export const NivorGlass: React.FC = () => {
  const f = useCurrentFrame();
  const build = lin(f, 0, T.click, 0, 1);
  const dolly = 1 + 0.07 * EASE_IN(build) + 0.015 * lin(f, T.click, GLASS_FRAMES, 0, 1);
  const cam = dolly * (1 + (punch(f, [T.click]) - 1) * 0.45);
  const bloom = pulse(f, T.click, 20);
  const caustic = lin(f, T.lock[0], T.click, 0.15, 0.4) + 0.5 * pulse(f, T.click, 30) - (f >= T.click ? 0.12 * lin(f, T.click, T.click + 30, 0, 1) : 0);
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 90% 70% at 50% 42%, #FFFFFF 0%, #F6F8FA 55%, #E9EEF3 100%)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${cam}) ${shake(f, [T.click], 2)}`, transformOrigin: `540px ${CY}px`}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <defs>
            <linearGradient id="glassTint" x1="0" y1="0" x2="0.5" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
              <stop offset="0.45" stopColor="#7FE3F5" stopOpacity={0.62} />
              <stop offset="1" stopColor={CYAN} stopOpacity={0.92} />
            </linearGradient>
            <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.4} />
              <stop offset="1" stopColor={DEEP} stopOpacity={0.95} />
            </linearGradient>
            <linearGradient id="glint" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.95} />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Blobs f={f} blur={70} amt={0.5} />
          {/* caustic: cyan light thrown through the glass onto the surface below it */}
          <ellipse cx={540} cy={CY + 230} rx={240} ry={44} fill={CYAN} opacity={Math.min(0.75, caustic)} style={{filter: 'blur(28px)'}} />
          {RINGS.map((_, i) => <Dial key={i} f={f} i={i} />)}
          {MARK.map((_, i) => <GlassPiece key={i} f={f} i={i} />)}
        </svg>
        {bloom > 0 && <div style={{position: 'absolute', inset: 0, background: `radial-gradient(circle at 540px ${CY}px, #FFFFFF 0%, #FFFFFFcc 22%, transparent 55%)`, opacity: 0.7 * bloom}} />}
        <Wordmark f={f} />
      </div>
      <Audio src={staticFile('sfx/nivor-tumbler-premium.wav')} />
    </AbsoluteFill>
  );
};
