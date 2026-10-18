import React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {MONO} from '../launch/kit';
import {alive, EASE, EASE_IN, EASE_OUT, punch, shake} from '../launch/motion';
import {DISPLAY, Grain, INK, registerShock, Sheet} from '../press/press';

// Nivor logo sting v2 (2026-10-12): the N is BUILT, and on completion it CLICKS. Owner shortlisted two concepts:
//  blueprint — a technical drawing; the 4 parts slide in along their construction lines, each seats with a rising tick,
//              the last one hangs for a beat, then slams home: CLICK. Drawing retracts, inks print, wordmark lands.
//  tumbler   — a safe dial around a scrambled N; the dial spins left/right with detent ticks, each piece rotates into
//              alignment and drops into its gate (clack); when all 4 are aligned the bolt throws: CLICK.
// Sounds: scripts/sfx_click.py. Ink meaning: ultramarine = drawing/structure, vermillion = the diagonal (the move).

export const BUILD_FRAMES = 100;
const FPS = 30;
const CY = 800;
const HS = 2.4; // mark units → px

type Pt = [number, number];
const MARK: {pts: Pt[]; out: Pt; ink: 'a' | 'b'}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0], ink: 'b'},
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0], ink: 'b'},
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8], ink: 'a'},
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8], ink: 'a'},
];
const MC: Pt = [96, 89];
const px = ([x, y]: Pt): Pt => [540 + (x - MC[0]) * HS, CY + (y - MC[1]) * HS];
const PTS = MARK.map((m) => m.pts.map(px));
const CEN = PTS.map((p) => [p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[1], 0) / 4] as Pt);
const ptsStr = (p: Pt[]) => p.map((q) => q.join(',')).join(' ');
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) =>
  interpolate(f, [a, b], [from, to], {...clamp, easing});

type Piece = {dx: number; dy: number; rot: number; show: number};
type Sfx = {at: number; src: string; vol?: number};

/** The 4 parts in key black before the click; solid inks after it with the swapped-ink ghost behind (misregister). */
const Parts: React.FC<{f: number; click: number; pieces: Piece[]}> = ({f, click, pieces}) => {
  const locked = f >= click;
  const s = registerShock(f, [click]);
  const gx = 4 + Math.cos(2.1) * 24 * s;
  const gy = 3 + Math.sin(2.1) * 24 * s;
  const layer = (ghost: boolean) =>
    pieces.map((p, i) => {
      if (p.show <= 0) return null;
      const m = MARK[i];
      const fill = !locked ? INK.black : (m.ink === 'a') !== ghost ? INK.vermillion : INK.ultramarine;
      const [ox, oy] = ghost ? [gx, gy] : [0, 0];
      return <polygon key={i} points={ptsStr(PTS[i])} fill={fill} opacity={p.show}
        transform={`translate(${p.dx + ox} ${p.dy + oy}) rotate(${p.rot} ${CEN[i][0]} ${CEN[i][1]})`} />;
    });
  return <>{locked && layer(true)}{layer(false)}</>;
};

const Wordmark: React.FC<{f: number; at: number}> = ({f, at}) => {
  if (f < at) return null;
  const p = spring({frame: f - at, fps: FPS, config: {damping: 14, stiffness: 260}});
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: 1085, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 850,
      fontStretch: '125%', fontSize: 92, letterSpacing: '0.32em', textIndent: '0.32em', color: INK.black,
      opacity: Math.min(1, (f - at + 1) / 3), transform: `translateY(${(1 - p) * 26}px) scale(${0.92 + 0.08 * p}) ${alive(f, 'wm', 0.5)}`}}>
      NIVOR
    </div>
  );
};

// ---------------------------------------------------------------- 1. BLUEPRINT
const BP = {g: [12, 25, 38, 50], click: 66, travel: 150} as const; // g = guide line starts drawing for part i

const blueprint = (f: number) => {
  const click = BP.click;
  const seatAt = (i: number) => (i < 3 ? BP.g[i] + 11 : click);
  const pieces: Piece[] = MARK.map((m, i) => {
    const g = BP.g[i];
    // fast travel that decelerates to 4 units short, then a hard seat; part 4 hangs short (tension), then slams home
    const near = lin(f, g + 2, g + 9, BP.travel, 4, EASE_OUT);
    const off = f < g + 9 ? near : f < seatAt(i) - 2 ? 4 : lin(f, seatAt(i) - 2, seatAt(i), 4, 0, EASE_IN);
    return {dx: m.out[0] * off * HS, dy: m.out[1] * off * HS, rot: 0, show: lin(f, g + 2, g + 4, 0, 1)};
  });
  const seats = [0, 1, 2].map(seatAt);
  const sfx: Sfx[] = [
    ...BP.g.map((g) => ({at: g + 2, src: 'nivor-slide', vol: 0.6})),
    ...seats.map((s, i) => ({at: s - 1, src: `nivor-seat-${i + 1}`})),
    {at: click - 1, src: 'nivor-click-a'},
  ];

  // the drawing: grid, dashed part outlines, dimension lines, part bubbles, construction guides, title block
  const retract = lin(f, click, click + 7, 0, 1, EASE_IN);
  const B = INK.ultramarine;
  const draw = (a: number, b: number) => ({pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - lin(f, a, b, 0, 1, EASE)});
  const [l, r, t, btm] = [px([10, 0])[0], px([182, 0])[0], px([0, 10])[1], px([0, 168])[1]];
  const tiny = {fontFamily: MONO, fontWeight: 700, fontSize: 24, fill: B} as const;
  const drawing = (
    <g opacity={1 - retract} style={{transformBox: 'view-box', transformOrigin: `540px ${CY}px`, transform: `scale(${1 + 0.06 * retract})`}}>
      <defs>
        <pattern id="bpgrid" width={48} height={48} patternUnits="userSpaceOnUse" x={540 - 24} y={CY - 24}>
          <path d="M48 0H0V48" fill="none" stroke={B} strokeWidth={1} opacity={0.16} />
        </pattern>
      </defs>
      <rect x={0} y={0} width={1080} height={1920} fill="url(#bpgrid)" />
      {/* centre lines */}
      <path d={`M540 ${t - 90}V${btm + 90}M${l - 90} ${CY}H${r + 90}`} stroke={B} strokeWidth={1.5} strokeDasharray="24 6 4 6" opacity={0.6} fill="none" />
      {PTS.map((p, i) => <polygon key={i} points={ptsStr(p)} fill="none" stroke={B} strokeWidth={2.5} strokeDasharray="10 7" opacity={0.8} />)}
      {/* construction guide for each part: drawn on just before the part travels down it */}
      {MARK.map((m, i) => {
        const [cx, cy] = CEN[i];
        const L = BP.travel * HS + 60;
        return <path key={i} d={`M${cx} ${cy}L${cx + m.out[0] * L} ${cy + m.out[1] * L}`} stroke={B} strokeWidth={2} fill="none"
          {...draw(BP.g[i] - 4, BP.g[i] + 2)} opacity={0.7} />;
      })}
      {/* width + height dimensions */}
      <g stroke={B} strokeWidth={2} fill="none">
        <path d={`M${l} ${btm + 70}H${r}M${l} ${btm + 52}V${btm + 88}M${r} ${btm + 52}V${btm + 88}`} {...draw(0, 12)} />
        <path d={`M${l - 70} ${t}V${btm}M${l - 88} ${t}H${l - 52}M${l - 88} ${btm}H${l - 52}`} {...draw(2, 14)} />
        <path d={`M${CEN[2][0] - 60} ${CEN[2][1] + 90}A90 90 0 0 0 ${CEN[2][0] + 18} ${CEN[2][1] + 40}`} {...draw(5, 15)} />
      </g>
      <text x={540} y={btm + 60} textAnchor="middle" {...tiny} opacity={lin(f, 6, 10, 0, 1)}>412.8</text>
      <text x={l - 82} y={CY} textAnchor="middle" {...tiny} opacity={lin(f, 8, 12, 0, 1)} transform={`rotate(-90 ${l - 82} ${CY})`}>379.2</text>
      <text x={CEN[2][0] - 104} y={CEN[2][1] + 120} {...tiny} opacity={lin(f, 10, 14, 0, 1)}>31°</text>
      {/* part bubbles: fill in as each part seats (progress you can read) */}
      {MARK.map((m, i) => {
        const [cx, cy] = CEN[i];
        const bx = cx + m.out[0] * 150 + (i < 2 ? 0 : m.out[0] * 30);
        const by = cy + m.out[1] * 150 + (i < 2 ? -170 : 0);
        const done = f >= (i < 3 ? seats[i] : click);
        return (
          <g key={i}>
            <path d={`M${bx} ${by}L${cx} ${cy}`} stroke={B} strokeWidth={1.5} opacity={0.55} />
            <circle cx={bx} cy={by} r={30} fill={done ? B : INK.paper} stroke={B} strokeWidth={2.5} />
            <text x={bx} y={by + 9} textAnchor="middle" {...tiny} fill={done ? INK.paper : B}>{`0${i + 1}`}</text>
          </g>
        );
      })}
      {/* title block */}
      <g transform="translate(560 1190)" stroke={B} strokeWidth={2} fill="none">
        <rect width={430} height={140} />
        <path d="M0 70H430M150 70V140M290 70V140" />
        <text x={18} y={52} stroke="none" fill={B} style={{fontFamily: DISPLAY, fontWeight: 850, fontStretch: '125%', fontSize: 40, letterSpacing: '0.2em'}}>NIVOR</text>
        <text x={300} y={50} stroke="none" {...tiny}>N-001</text>
        <text x={18} y={114} stroke="none" {...tiny}>REV A</text>
        <text x={168} y={114} stroke="none" {...tiny}>{`${Math.min(4, seats.filter((s) => f >= s).length + (f >= click ? 1 : 0))}/4 PARTS`}</text>
        <text x={306} y={114} stroke="none" {...tiny}>1:1</text>
      </g>
    </g>
  );
  return {pieces, sfx, click, drawing, seats};
};

// ---------------------------------------------------------------- 2. TUMBLER
const TB = {start: [6, 22, 38, 54], lock: [18, 34, 50, 64], click: 70, wrong: [-150, 120, 205, -115], spin: [130, -95, 80, -150]} as const;

const dialAngle = (f: number) => {
  let a = 0;
  TB.start.forEach((s, i) => (a += TB.spin[i] * lin(f, s, TB.lock[i], 0, 1, EASE)));
  return a;
};

const tumbler = (f: number) => {
  const click = TB.click;
  const pieces: Piece[] = MARK.map((m, i) => {
    const p = lin(f, TB.start[i], TB.lock[i], 0, 1, EASE);
    // still-scrambled wheels creep with the dial (coupled, like a real lock), aligned ones are fixed
    const creep = p < 1 ? dialAngle(f) * 0.08 * (i % 2 ? -1 : 1) * (1 - p) : 0;
    // out of gate (6 units) → drops into its gate at lock (3) → bolt throws all four home on the click (0)
    const lift = f < TB.lock[i] ? 6 : f < click - 2 ? 3 : lin(f, click - 2, click, 3, 0, EASE_IN);
    return {dx: m.out[0] * lift * HS, dy: m.out[1] * lift * HS, rot: TB.wrong[i] * (1 - p) + creep, show: 1};
  });
  // detent ticks: one per 7.2° of dial travel (max one per frame)
  const sfx: Sfx[] = [];
  for (let k = 1; k < click; k++) {
    if (Math.floor(dialAngle(k) / 7.2) !== Math.floor(dialAngle(k - 1) / 7.2)) sfx.push({at: k, src: 'nivor-detent', vol: 0.7});
  }
  TB.lock.forEach((l) => sfx.push({at: l - 1, src: 'nivor-clack'}));
  sfx.push({at: click - 1, src: 'nivor-click-a'});

  const open = lin(f, click, click + 8, 0, 1, EASE_IN);
  const ang = dialAngle(f);
  const R = 330;
  const drawing = (
    <g opacity={1 - open} style={{transformBox: 'view-box', transformOrigin: `540px ${CY}px`, transform: `scale(${1 + 0.22 * open})`}}>
      {PTS.map((p, i) => <polygon key={i} points={ptsStr(p)} fill="none" stroke={INK.ultramarine} strokeWidth={2.5} strokeDasharray="10 7" opacity={0.7} />)}
      <g transform={`rotate(${ang} 540 ${CY})`}>
        <circle cx={540} cy={CY} r={R} fill="none" stroke={INK.black} strokeWidth={3} />
        <circle cx={540} cy={CY} r={R + 70} fill="none" stroke={INK.black} strokeWidth={3} />
        {Array.from({length: 100}, (_, k) => {
          const a = (k / 100) * Math.PI * 2;
          const len = k % 10 === 0 ? 30 : k % 5 === 0 ? 20 : 11;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          return <path key={k} d={`M${540 + c * (R + 70)} ${CY + s * (R + 70)}L${540 + c * (R + 70 - len)} ${CY + s * (R + 70 - len)}`} stroke={INK.black} strokeWidth={k % 10 === 0 ? 3 : 1.6} />;
        })}
        {Array.from({length: 10}, (_, k) => {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const [x, y] = [540 + Math.cos(a) * (R + 22), CY + Math.sin(a) * (R + 22)];
          return <text key={k} x={x} y={y + 8} textAnchor="middle" transform={`rotate(${(k / 10) * 360} ${x} ${y})`}
            style={{fontFamily: MONO, fontWeight: 700, fontSize: 22}} fill={INK.black}>{k * 10}</text>;
        })}
      </g>
      {/* fixed index mark */}
      <polygon points={`522,${CY - R - 98} 558,${CY - R - 98} 540,${CY - R - 72}`} fill={INK.vermillion} />
    </g>
  );
  return {pieces, sfx, click, drawing, seats: [...TB.lock]};
};

export const NivorBuild: React.FC<{concept?: 'blueprint' | 'tumbler'}> = ({concept = 'blueprint'}) => {
  const f = useCurrentFrame();
  const {pieces, sfx, click, drawing, seats} = concept === 'blueprint' ? blueprint(f) : tumbler(f);
  const cam = punch(f, [click]);
  const sq = f >= click ? 1 - spring({frame: f - click, fps: FPS, config: {damping: 9, stiffness: 320}}) : 0;
  return (
    <AbsoluteFill>
      <Sheet>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${cam}) ${shake(f, [click], 5)} ${shake(f, seats.slice(0, 3), 1.5)}`, transformOrigin: `540px ${CY}px`}}>
          <div style={{position: 'absolute', inset: 0, transform: `${alive(f, 'build', 0.5)} scale(${1 + 0.04 * sq}, ${1 - 0.04 * sq})`, transformOrigin: `540px ${CY}px`}}>
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              {drawing}
              <Parts f={f} click={click} pieces={pieces} />
            </svg>
          </div>
          <Wordmark f={f} at={click + 5} />
        </div>
        <Grain frame={f} />
      </Sheet>
      {sfx.map((s, i) => (
        <Sequence key={i} from={Math.max(0, s.at)} durationInFrames={20}>
          <Audio src={staticFile(`sfx/${s.src}.wav`)} volume={s.vol ?? 1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
