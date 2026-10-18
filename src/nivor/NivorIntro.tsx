import React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {alive, EASE, EASE_IN, EASE_OUT, punch, shake} from '../launch/motion';
import {Grain, INK, registerShock, SERIF, Sheet} from '../press/press';

// Nivor logo intro / sting (2026-10-12). The opener for every Nivor film, and a short test bed for motion + sound.
// Frame 0 = the full lockup (the N mark made of 4 shapes + "ivor"). Then: wind-up → "ivor" is swallowed by the N →
// the 4 shapes slam shut on one frame (CLICK) and print in ink → misregister punch → idle.
// Sound: scripts/sfx_click.py (whoosh swells into the click; click variant chosen by prop).

export const INTRO_FRAMES = 70;
const FPS = 30;
const T = {windUp: 14, collapse: 25, swallowed: 35, close: 32, click: 38} as const;

// The N mark: 4 shapes traced from money-machine/frontend/public/nivor-n-mark.png (mark units, centre 96,89).
type Pt = [number, number];
const MARK: {pts: Pt[]; out: Pt; ink: 'a' | 'b'}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0], ink: 'b'}, // left stem
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0], ink: 'b'}, // right stem
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8], ink: 'a'}, // diagonal, top half
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8], ink: 'a'}, // diagonal, bottom half
];
const MC: Pt = [96, 89];
const S = 1.5; // mark units → px in the lockup
const MW = 172 * S;
const LOOSE = 6; // mark units each shape sits out of place before it locks

const WORD = 'ivor';
const FONT_PX = 300;
const GAP = 18;
const CY = 820; // focal line
const BASE = CY + (168 - MC[1]) * S; // "ivor" baseline = bottom of the N

const advances = (() => {
  const fallback = [0.27, 0.43, 0.47, 0.37].map((k) => k * FONT_PX);
  if (typeof document === 'undefined') return fallback;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return fallback;
  ctx.font = `italic ${FONT_PX}px "${SERIF}"`;
  const w = WORD.split('').map((c) => ctx.measureText(c).width);
  return w.every((x) => x > 0) ? w.map((x) => x * 0.9) : fallback; // 0.9: tighter tracking for a display wordmark
})();

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const NivorIntro: React.FC<{click?: 'a' | 'b' | 'c'}> = ({click = 'a'}) => {
  const f = useCurrentFrame();
  const wordW = advances.reduce((a, b) => a + b, 0);
  const lockW = MW + GAP + wordW;
  const nStartX = 540 - lockW / 2 + MW / 2;

  // N travels to centre and grows into the hero while it eats the word
  const travel = interpolate(f, [T.collapse, T.click], [0, 1], {...clamp, easing: EASE});
  const nX = nStartX + (540 - nStartX) * travel;
  const nScale = 1 + 0.6 * travel;

  // gap: loose → opens wide to receive → accelerates shut INTO the click frame → tiny latch rebound
  let gap = interpolate(f, [T.windUp, T.collapse + 4], [1, 1.9], {...clamp, easing: EASE_OUT});
  if (f >= T.close) gap = 1.9 * (1 - interpolate(f, [T.close, T.click], [0, 1], {...clamp, easing: EASE_IN}));
  if (f >= T.click) {
    const d = f - T.click;
    gap = 0.22 * Math.sin(d * 0.9) * Math.exp(-d / 2.6); // stops dead, one small bounce, settles
  }

  const locked = f >= T.click;
  const shock = registerShock(f, [T.click]);
  const cam = punch(f, [T.click]);
  const idle = alive(f, 'nivor-intro', locked ? 0.7 : 0.5);
  // impact squash: 4% wide/short on the click frame, springs back through a small overshoot
  const sq = locked ? 1 - spring({frame: f - T.click, fps: FPS, config: {damping: 9, stiffness: 320}}) : 0;
  const impact = locked ? `scale(${1 + 0.04 * sq}, ${1 - 0.04 * sq})` : '';

  const shapes = (inkA: string, inkB: string, key: boolean) =>
    MARK.map((m, i) => {
      const off = LOOSE * gap;
      const pts = m.pts.map(([x, y]) => `${(x - MC[0] + m.out[0] * off) * S},${(y - MC[1] + m.out[1] * off) * S}`).join(' ');
      const fill = key && !locked ? INK.black : m.ink === 'a' ? inkA : inkB;
      return <polygon key={i} points={pts} fill={fill} />;
    });

  // the ghost ink sits a few px out of register and jumps on the click (MISREGISTER PUNCH)
  const ga = 2.1;
  const gx = 4 + Math.cos(ga) * 24 * shock;
  const gy = 3 + Math.sin(ga) * 24 * shock;

  // letters: wind-up lean right, then each is pulled into the N centre (accelerating), shrinking and vanishing inside it
  let cursor = 540 - lockW / 2 + MW + GAP;
  const letters = WORD.split('').map((ch, i) => {
    const x0 = cursor;
    cursor += advances[i];
    const lean = interpolate(f, [T.windUp, T.collapse], [0, 22 + i * 4], {...clamp, easing: EASE_OUT});
    const start = T.collapse + i * 1.2;
    const end = T.swallowed - 3 + i;
    const p = interpolate(f, [start, end], [0, 1], {...clamp, easing: EASE_IN});
    const cx = x0 + advances[i] / 2 + lean * (1 - p);
    const tx = cx + (nX - cx) * p;
    const ty = -60 * p; // aim at the N's middle, not its baseline
    const sc = 1 - 0.7 * p;
    const op = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    if (op <= 0) return null;
    return (
      <text key={i} x={tx} y={BASE + ty} fontFamily={SERIF} fontStyle="italic" fontSize={FONT_PX} textAnchor="middle" fill={INK.black} opacity={op}
        style={{transformBox: 'fill-box', transformOrigin: 'center', transform: `scale(${sc}) skewX(${-8 * p}deg)`}}>{ch}</text>
    );
  });

  const nGroup = (inkA: string, inkB: string, key: boolean, dx = 0, dy = 0) => (
    <g transform={`translate(${nX + dx}, ${CY + dy}) scale(${nScale})`}>{shapes(inkA, inkB, key)}</g>
  );

  return (
    <AbsoluteFill>
      <Sheet>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${cam}) ${shake(f, [T.click], 5)}`, transformOrigin: `540px ${CY}px`}}>
          <div style={{position: 'absolute', inset: 0, transform: `${idle} ${impact}`, transformOrigin: `540px ${CY}px`}}>
            <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
              <g style={{mixBlendMode: 'multiply'}}>{letters}</g>
              {/* ghost sits BEHIND the solid key so only its out-of-register fringe prints (no muddy overlap):
                  vermillion fringe behind the black key before the click, swapped inks after it */}
              {locked ? nGroup(INK.ultramarine, INK.vermillion, false, gx, gy) : nGroup(INK.vermillion, INK.vermillion, false, gx, gy)}
              {nGroup(INK.vermillion, INK.ultramarine, true)}
            </svg>
          </div>
        </div>
        <Grain frame={f} />
      </Sheet>
      <Sequence from={T.collapse}>
        <Audio src={staticFile('sfx/nivor-whoosh.wav')} volume={0.55} />
      </Sequence>
      <Sequence from={T.click - 1}>
        <Audio src={staticFile(`sfx/nivor-click-${click}.wav`)} volume={1} />
      </Sequence>
    </AbsoluteFill>
  );
};
