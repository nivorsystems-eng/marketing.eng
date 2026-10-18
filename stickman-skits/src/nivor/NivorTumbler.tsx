import React from 'react';
import {AbsoluteFill, Audio, interpolate, random, spring, staticFile, useCurrentFrame} from 'remotion';
import {C, MONO, SANS, Stage} from '../launch/kit';
import {alive, EASE, EASE_IN, EASE_OUT, punch, shake} from '../launch/motion';

// Nivor logo sting v3: NEON TUMBLER (owner pick, 2026-10-12). Sits in the dark launch-film look (Stage: near-black,
// cyan/violet light, perspective floor) so it cuts straight into the ads.
// Story: 4 cyan parts sit scrambled inside 4 counter-rotating neon rings. Each ring DRIVES one part: it spins, the part
// turns with it, aligns, and the ring locks (flash + confirm tone, rising E5 F#5 G#5 B5). Riser → rings implode into
// the mark → 2 frames of dead air → CLICK + DING (resolves on E6) → white-hot flash, shockwave, sparks, light sweep →
// wordmark lands. Sound: scripts/sfx_tumbler.py renders one frame-exact track; T below MUST match it.
// Motion sources (lab/references/motion-research): klik thin-peak easing + one energy arc + zero-static frames;
// Jack Roberts speed-ramp smear on fast moves + animation-driven SFX; Remotion lightLeak-style flash at the payoff.

export const TUMBLER_FRAMES = 110;
const FPS = 30;
const CY = 820;
const HS = 2.3;
const T = {start: [6, 20, 34, 48], lock: [17, 31, 45, 58], implode: 62, click: 68, word: 74} as const;
const WRONG = [-150, 120, -205, 115]; // each part's scramble; its ring travels the opposite way (CW / CCW alternating)
const RINGS = [
  {r: 300, w: 18, dash: '2 9', drift: 22}, // fine radial ticks
  {r: 344, w: 6, dash: '58 16', drift: -18}, // segmented arcs
  {r: 388, w: 12, dash: '3 20', drift: 14}, // dotted ticks
  {r: 432, w: 4, dash: '170 34 18 34', drift: -11}, // long runs
];
const CYAN = C.cyan; // #22D3EE
const ICE = '#C9F7FF';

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
// ring angle: slow "searching" drift until it locks, plus the drive travel during its phase (×1.6, it's bigger)
const ringAng = (f: number, i: number) => RINGS[i].drift * (Math.min(f, T.lock[i]) / FPS) - WRONG[i] * 1.6 * prog(f, i);
// lock flash envelope for ring/part i
const flash = (f: number, at: number, len = 10) => (f < at || f > at + len ? 0 : f - at < 1 ? 1 : 1 - EASE_OUT((f - at) / len));

const Ring: React.FC<{f: number; i: number}> = ({f, i}) => {
  const g = RINGS[i];
  const active = f >= T.start[i] - 2 && f < T.lock[i];
  const locked = f >= T.lock[i];
  const fl = flash(f, T.lock[i], 12);
  const level = locked ? 0.62 + 0.6 * fl : active ? 1 : 0.42;
  // implode: every ring is pulled into the mark, then gone on the click (the lines disappear)
  const imp = lin(f, T.implode, T.click, 0, 1, EASE_IN);
  if (f >= T.click) return null;
  const r = g.r * (1 - 0.3 * imp) - i * 22 * imp; // pulled in to hug the mark, never across it
  const fade = lin(f, T.click - 3, T.click, 1, 0);
  // neon strike-on: the tubes flicker hot over the first frames (frame 0 already reads), staggered per ring
  const strike = f < 8 ? [1, 0.3, 1, 0.6, 1, 0.85, 1, 1][Math.max(0, f - i)] ?? 1 : 1;
  const ignite = f < 8 + i ? 0.5 * (1 - (f - i) / 8) : 0;
  const a = ringAng(f, i);
  // speed smear (Jack Roberts): trailing copies at the previous sub-frame angles while the ring travels fast
  const spd = Math.abs(ringAng(f, i) - ringAng(f - 1, i));
  const trails = spd > 4 ? [0.33, 0.66] : [];
  const circle = (ang: number, op: number, key: string) => (
    <circle key={key} cx={540} cy={CY} r={r} fill="none" stroke={ICE} strokeWidth={g.w} strokeDasharray={g.dash} opacity={op}
      transform={`rotate(${ang} 540 ${CY})`} />
  );
  return (
    <g style={{filter: `drop-shadow(0 0 ${8 + 14 * (fl + ignite)}px ${CYAN})`}} opacity={Math.min(1, (level + ignite) * strike) * fade}>
      <circle cx={540} cy={CY} r={r} fill="none" stroke={CYAN} strokeWidth={1.2} opacity={0.35} />
      {trails.map((d, k) => circle(ringAng(f - d, i), 0.28 / (k + 1), `t${k}`))}
      {circle(a, 1, 'm')}
      {/* the drive head: a bright leading arc that shows which way the ring is pulling */}
      {(active || (!locked && f < T.start[i])) && (
        <circle cx={540} cy={CY} r={r} fill="none" stroke="#FFFFFF" strokeWidth={g.w + 4} pathLength={360} strokeDasharray="14 346"
          transform={`rotate(${a - 90} 540 ${CY})`} opacity={active ? 1 : 0.5} />
      )}
      {/* lock pulse: a thin ring that breathes out when this ring locks */}
      {fl > 0 && <circle cx={540} cy={CY} r={r * (1 + 0.08 * (1 - fl))} fill="none" stroke={ICE} strokeWidth={3 * fl} opacity={fl} />}
    </g>
  );
};

const Parts: React.FC<{f: number}> = ({f}) => {
  const hot = flash(f, T.click, 16); // white-hot on the click, cools back to cyan
  const piece = (i: number, rot: number, op: number, key: string) => {
    const m = MARK[i];
    const lift = f < T.lock[i] ? 6 : f < T.click - 3 ? 3 : lin(f, T.click - 3, T.click, 3, 0, EASE_IN);
    // impact overshoot: the parts slam 1 unit past home and spring back
    const over = f >= T.click ? -1.2 * Math.sin((f - T.click) * 1.1) * Math.exp(-(f - T.click) / 2.4) : 0;
    const d = (lift + over) * HS;
    return <polygon key={key} points={ptsStr(PTS[i])} fill="url(#cyanFill)" opacity={op}
      transform={`translate(${m.out[0] * d} ${m.out[1] * d}) rotate(${rot} ${CEN[i][0]} ${CEN[i][1]})`} />;
  };
  const glow = (i: number) => (f >= T.click ? 1 : f >= T.lock[i] ? 0.75 + 0.6 * flash(f, T.lock[i]) : f >= T.start[i] ? 0.55 : 0.38);
  return (
    <>
      <defs>
        <linearGradient id="cyanFill" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#9EF0FF" />
          <stop offset="0.55" stopColor={CYAN} />
          <stop offset="1" stopColor="#0EA5C6" />
        </linearGradient>
      </defs>
      {MARK.map((_, i) => {
        const g = glow(i);
        const spd = Math.abs(partRot(f, i) - partRot(f - 1, i));
        return (
          <g key={i} style={{filter: `drop-shadow(0 0 ${8 + 14 * g}px ${CYAN}${g > 0.9 ? '' : '99'}) drop-shadow(0 0 ${30 * g + 40 * hot}px ${CYAN}66)`}}>
            {spd > 4 && piece(i, partRot(f - 0.5, i), 0.22, 'a')}
            {spd > 4 && piece(i, partRot(f - 0.25, i), 0.35, 'b')}
            {piece(i, partRot(f, i), 0.45 + 0.55 * Math.min(1, g), 'm')}
          </g>
        );
      })}
      {/* white-hot overlay on the click */}
      {hot > 0 && <g opacity={hot} style={{mixBlendMode: 'screen'}}>{MARK.map((_, i) => <polygon key={i} points={ptsStr(PTS[i])} fill="#FFFFFF" />)}</g>}
    </>
  );
};

const Burst: React.FC<{f: number}> = ({f}) => {
  const d = f - T.click;
  if (d < 0 || d > 30) return null;
  const sw = lin(f, T.click, T.click + 16, 0, 1, EASE_OUT);
  return (
    <g>
      {/* shockwave */}
      <circle cx={540} cy={CY} r={330 + 650 * sw} fill="none" stroke={ICE} strokeWidth={14 * (1 - sw)} opacity={1 - sw}
        style={{filter: `drop-shadow(0 0 18px ${CYAN})`}} />
      <circle cx={540} cy={CY} r={310 + 420 * sw} fill="none" stroke={CYAN} strokeWidth={4 * (1 - sw)} opacity={0.7 * (1 - sw)} />
      {/* sparks: streaks flung out from the seams, decelerating */}
      {Array.from({length: 18}, (_, k) => {
        const a = (k / 18) * Math.PI * 2 + random(`sa${k}`) * 0.3;
        const v = 260 + random(`sv${k}`) * 380;
        const p = EASE_OUT(Math.min(1, d / 22));
        const r0 = 150 + v * p;
        const len = 40 * (1 - p) + 6;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return <path key={k} d={`M${540 + c * r0} ${CY + s * r0}L${540 + c * (r0 + len)} ${CY + s * (r0 + len)}`} stroke={k % 3 ? ICE : '#FFFFFF'}
          strokeWidth={3} strokeLinecap="round" opacity={1 - p} style={{filter: `drop-shadow(0 0 6px ${CYAN})`}} />;
      })}
    </g>
  );
};

const Hud: React.FC<{f: number}> = ({f}) => {
  const n = T.lock.filter((l) => f >= l).length;
  const out = lin(f, T.implode, T.click, 1, 0);
  const label = n < 4 ? `ALIGNING  ${n}/4` : 'ALIGNED  4/4';
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: CY + 500, textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 30,
      letterSpacing: '0.3em', color: n === 4 ? ICE : C.mut, opacity: out, textShadow: n === 4 ? `0 0 14px ${CYAN}` : 'none'}}>
      {label}
      <div style={{margin: '18px auto 0', width: 360, height: 4, background: C.line, borderRadius: 2, overflow: 'hidden'}}>
        <div style={{width: `${(lin(f, 0, T.lock[3], 0, 1) * 100).toFixed(1)}%`, height: '100%', background: CYAN, boxShadow: `0 0 12px ${CYAN}`}} />
      </div>
    </div>
  );
};

const Wordmark: React.FC<{f: number}> = ({f}) => {
  if (f < T.word) return null;
  const p = spring({frame: f - T.word, fps: FPS, config: {damping: 15, stiffness: 240}});
  const sweep = lin(f, T.word + 4, T.word + 26, -30, 130, EASE); // light sweep across the letters
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: CY + 300, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 104,
      letterSpacing: '0.34em', textIndent: '0.34em', opacity: Math.min(1, (f - T.word + 1) / 3),
      transform: `translateY(${(1 - p) * 30}px) scale(${0.92 + 0.08 * p}) ${alive(f, 'wm', 0.4)}`,
      backgroundImage: `linear-gradient(100deg, ${C.hi} 0%, ${C.hi} ${sweep - 14}%, #FFFFFF ${sweep - 4}%, ${CYAN} ${sweep}%, #FFFFFF ${sweep + 4}%, ${C.hi} ${sweep + 14}%, ${C.hi} 100%)`,
      WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: `drop-shadow(0 0 18px ${CYAN}55)`}}>
      NIVOR
    </div>
  );
};

export const NivorTumbler: React.FC = () => {
  const f = useCurrentFrame();
  // camera: slow dolly-in through the build (tension), punch on the click, tiny kicks on each lock
  const dolly = 1 + 0.05 * lin(f, 0, T.click, 0, 1, EASE_IN);
  const cam = dolly * punch(f, [T.click]);
  const exposure = flash(f, T.click, 8); // full-frame exposure pop (light-leak style)
  const leak = lin(f, T.click, T.click + 14, 0, 1, EASE_OUT);
  return (
    <AbsoluteFill style={{background: C.bg0}}>
      <Stage frame={f} glow={CYAN} glow2={C.violet}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${cam}) ${shake(f, [T.click], 7)} ${shake(f, [...T.lock], 2)}`, transformOrigin: `540px ${CY}px`}}>
          <div style={{position: 'absolute', inset: 0, transform: alive(f, 'tumbler', 0.4), transformOrigin: `540px ${CY}px`}}>
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              {RINGS.map((_, i) => <Ring key={i} f={f} i={i} />)}
              <Parts f={f} />
              <Burst f={f} />
            </svg>
          </div>
          <Hud f={f} />
          <Wordmark f={f} />
        </div>
        {/* light leak: a cyan-white band sweeps the frame on the click */}
        {leak > 0 && leak < 1 && (
          <div style={{position: 'absolute', inset: -400, mixBlendMode: 'screen', opacity: 1 - leak, transform: `translateX(${-900 + 1800 * leak}px) rotate(18deg)`,
            background: `linear-gradient(90deg, transparent 35%, ${CYAN}55 45%, #ffffffaa 50%, ${CYAN}55 55%, transparent 65%)`, filter: 'blur(24px)'}} />
        )}
        {exposure > 0 && <div style={{position: 'absolute', inset: 0, background: `radial-gradient(circle at 540px ${CY}px, #ffffff 0%, ${CYAN}88 30%, transparent 70%)`, opacity: 0.32 * exposure, mixBlendMode: 'screen'}} />}
      </Stage>
      <Audio src={staticFile('sfx/nivor-tumbler.wav')} />
    </AbsoluteFill>
  );
};
