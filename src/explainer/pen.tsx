import React from 'react';
import {useBoardStyle} from './style';

/**
 * The marker pen that follows whatever is being written. Visuals report the current tip position into a
 * per-frame PenRef while they render; <PenCursor> is rendered LAST in the same tree and reads it
 * (React renders siblings depth-first in order, so the last active writer wins).
 */
export type PenPoint = {x: number; y: number; color: string};
export type PenRef = {pt: PenPoint | null};

const cache = new Map<string, {x: number; y: number}[]>();
const SAMPLES = 120;

/** Point at fraction `f` (0..1) along an SVG path, using the browser's geometry (cached samples). */
export const pathPoint = (d: string, f: number): {x: number; y: number} => {
  let pts = cache.get(d);
  if (!pts) {
    pts = [];
    if (typeof document !== 'undefined') {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      el.setAttribute('d', d);
      const len = el.getTotalLength();
      for (let i = 0; i <= SAMPLES; i++) {
        const p = el.getPointAtLength((len * i) / SAMPLES);
        pts.push({x: p.x, y: p.y});
      }
    } else {
      pts.push({x: 0, y: 0});
    }
    cache.set(d, pts);
  }
  const k = Math.min(SAMPLES, Math.max(0, f * SAMPLES));
  const a = pts[Math.floor(k)] ?? pts[0];
  const b = pts[Math.ceil(k)] ?? a;
  const r = k - Math.floor(k);
  return {x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r};
};

/** A chunky whiteboard marker, tip at (0,0), body angled up-right like a right-handed writer. */
export const PenCursor: React.FC<{pen: PenRef; frame: number}> = ({pen, frame}) => {
  if (!pen.pt) return null;
  const {x, y, color} = pen.pt;
  // tiny hand jitter so it feels held, not mechanical
  const smooth = useBoardStyle() === 'smooth'; // smooth: a steady hand
  const jx = smooth ? 0 : Math.sin(frame * 1.7) * 1.5;
  const jy = smooth ? 0 : Math.cos(frame * 2.3) * 1.5;
  return (
    <g transform={`translate(${x + jx},${y + jy}) rotate(-38)`}>
      {/* soft shadow */}
      <rect x={10} y={-6} width={260} height={46} rx={14} fill="#000" opacity={0.12} transform="translate(14,18)" />
      {/* nib + cone */}
      <path d="M0,0 L22,-10 L22,10 Z" fill={color} />
      <path d="M22,-14 L52,-20 L52,20 L22,14 Z" fill="#e9e9e9" stroke="#2b2b2b" strokeWidth={3} strokeLinejoin="round" />
      {/* barrel */}
      <rect x={52} y={-22} width={170} height={44} rx={8} fill="#fafafa" stroke="#2b2b2b" strokeWidth={3} />
      <rect x={80} y={-22} width={60} height={44} fill={color} opacity={0.9} />
      <text x={110} y={7} textAnchor="middle" fontSize={16} fontWeight={800} fill="#fff" fontFamily="sans-serif">
        INK
      </text>
      {/* cap end */}
      <rect x={222} y={-24} width={46} height={48} rx={10} fill={color} stroke="#2b2b2b" strokeWidth={3} />
    </g>
  );
};
