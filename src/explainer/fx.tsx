import React from 'react';
import {interpolate} from 'remotion';
import {EASE} from '../rig/animate';
import {easeOut, useBoardStyle} from './style';

// Whiteboard "reward" effects: small, fast, purposeful. Keep the board simple:
// the pop is in HOW things appear, never more things on screen.

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const COLORS = ['#f4a300', '#e63946', '#1d7ed6', '#2a9d58'];

/**
 * Spark burst when something completes (a circle closes, a number lands, a doodle finishes).
 * 8 short marker dashes + 3 tiny stars fly out and fade in ~16 frames.
 */
export const Burst: React.FC<{x: number; y: number; t: number; at: number; r?: number; seed?: number}> = ({
  x,
  y,
  t,
  at,
  r = 70,
  seed = 0,
}) => {
  const k = t - at;
  if (useBoardStyle() === 'smooth') {
    // a single soft ring that breathes out and fades: acknowledges the moment without a jolt
    if (k < 0 || k > 26) return null;
    const p = interpolate(k, [0, 26], [0, 1], {...clamp, easing: easeOut});
    return <circle cx={x} cy={y} r={r * (0.75 + 0.45 * p)} fill="none" stroke="#9cc3ff" strokeWidth={6 * (1 - p) + 1} opacity={0.45 * (1 - p)} />;
  }
  if (k < 0 || k > 18) return null;
  const p = interpolate(k, [0, 16], [0, 1], {...clamp, easing: EASE.out});
  const fade = interpolate(k, [8, 18], [1, 0], clamp);
  const rays = 8;
  return (
    <g opacity={fade}>
      {Array.from({length: rays}, (_, i) => {
        const a = (i / rays) * Math.PI * 2 + seed;
        const r0 = r * (0.55 + 0.35 * p);
        const r1 = r0 + 22 * (1 - p * 0.6);
        return (
          <path
            key={i}
            d={`M${x + Math.cos(a) * r0},${y + Math.sin(a) * r0} L${x + Math.cos(a) * r1},${y + Math.sin(a) * r1}`}
            stroke={COLORS[(i + Math.round(seed * 3)) % COLORS.length]}
            strokeWidth={7}
            strokeLinecap="round"
          />
        );
      })}
      {[0.6, 2.4, 4.3].map((a, i) => {
        const rr = r * (0.7 + 0.8 * p);
        const sx = x + Math.cos(a + seed) * rr;
        const sy = y + Math.sin(a + seed) * rr;
        const s = 9 * (1 - p * 0.4);
        return (
          <path
            key={`s${i}`}
            d={`M${sx},${sy - s} L${sx + s * 0.3},${sy - s * 0.3} L${sx + s},${sy} L${sx + s * 0.3},${sy + s * 0.3} L${sx},${sy + s} L${sx - s * 0.3},${sy + s * 0.3} L${sx - s},${sy} L${sx - s * 0.3},${sy - s * 0.3} Z`}
            fill={COLORS[i % COLORS.length]}
          />
        );
      })}
    </g>
  );
};

/** Squash-and-stretch "land" scale for a completed element (1 → 1.08 → 0.98 → 1). */
export const landScale = (t: number, at: number) =>
  interpolate(t, [at, at + 4, at + 9, at + 14], [1, 1.08, 0.98, 1], clamp);

/** Yellow highlighter swipe drawn behind text, sweeping left → right. */
export const Highlighter: React.FC<{x: number; y: number; w: number; h: number; progress: number; color?: string}> = ({
  x,
  y,
  w,
  h,
  progress,
  color = '#ffe066',
}) => {
  if (progress <= 0) return null;
  // slightly tilted, rounded band like a real chisel-tip highlighter
  return (
    <path
      d={`M${x},${y + h * 0.12} L${x + w * progress},${y} L${x + w * progress},${y + h} L${x},${y + h * 0.95} Z`}
      fill={color}
      opacity={0.6}
      strokeLinejoin="round"
    />
  );
};

/**
 * Eraser wipe: the board is cleared by a felt eraser sweeping left → right instead of a fade.
 * Returns a clip rect for the content (what's left of the eraser stays visible) plus the eraser itself.
 */
export const eraseState = (t: number, dur: number, box: {x: number; y: number; w: number; h: number}) => {
  const e = interpolate(t, [dur - 9, dur], [0, 1], {...clamp, easing: EASE.in});
  const edge = box.x - 60 + (box.w + 160) * e;
  return {active: e > 0 && e < 1, e, edge, clipX: edge};
};

export const Eraser: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g transform={`translate(${x},${y}) rotate(-8)`}>
    <rect x={-46} y={-34} width={92} height={150} rx={14} fill="#000" opacity={0.12} transform="translate(10,12)" />
    <rect x={-46} y={-34} width={92} height={150} rx={14} fill="#3d5a80" stroke="#2b2b2b" strokeWidth={4} />
    <rect x={-46} y={78} width={92} height={38} rx={8} fill="#e8e3d6" stroke="#2b2b2b" strokeWidth={4} />
    <rect x={-30} y={-14} width={60} height={14} rx={4} fill="#98c1d9" />
  </g>
);

/**
 * Living ink: a subtle hand-drawn "boil". The displacement noise reseeds ~10× a second, so lines wobble
 * slightly like hand-animated whiteboard work, without ever looking messy.
 */
export const BoilFilter: React.FC<{frame: number; id?: string; strength?: number}> = ({frame, id = 'boil', strength = 2.2}) => (
  <filter id={id} x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves={2} seed={Math.floor(frame / 3) % 7} result="n" />
    <feDisplacementMap in="SourceGraphic" in2="n" scale={strength} xChannelSelector="R" yChannelSelector="G" />
  </filter>
);
