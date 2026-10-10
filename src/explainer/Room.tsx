import React from 'react';
import {useCurrentFrame} from 'remotion';

// Layout of the set (1920×1080). The whiteboard is where every visual is drawn.
export const BOARD = {x: 780, y: 96, w: 1040, h: 600};
export const FLOOR_Y = 900;
export const NARRATOR_X = 560;

const INK = '#2b2b2b';
const C = {
  wall: '#f1e6d4',
  wallStripe: '#ebdfca',
  floor: '#c99f74',
  floorLine: '#b58b61',
  rug: '#d97a5f',
  rugInner: '#e8957c',
  sky: '#bfe3f2',
  sun: '#ffd166',
  cloud: '#ffffff',
  frame: '#8a6446',
  shelf: '#9c6b49',
  books: ['#e07a5f', '#3d405b', '#81b29a', '#f2cc8f', '#6d597a', '#e9c46a', '#4a7c8c'],
  pot: '#d4704f',
  leaf: '#6a994e',
  leafDark: '#4f7a3a',
  cat: '#f4a261',
};

const sw = 4;

const Cloud: React.FC<{x: number; y: number; s: number}> = ({x, y, s}) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={C.cloud}>
    <ellipse cx={0} cy={0} rx={38} ry={18} />
    <ellipse cx={-22} cy={4} rx={24} ry={14} />
    <ellipse cx={24} cy={5} rx={26} ry={13} />
    <ellipse cx={4} cy={-12} rx={20} ry={16} />
  </g>
);

const Window: React.FC<{f: number}> = ({f}) => {
  const x = 110;
  const y = 120;
  const w = 400;
  const h = 330;
  // clouds drift and wrap around inside the window
  const drift = (speed: number, offset: number) => ((f * speed + offset) % (w + 160)) - 80;
  return (
    <g>
      <defs>
        <clipPath id="win">
          <rect x={x} y={y} width={w} height={h} />
        </clipPath>
      </defs>
      <g clipPath="url(#win)">
        <rect x={x} y={y} width={w} height={h} fill={C.sky} />
        <circle cx={x + 300} cy={y + 90} r={42} fill={C.sun} />
        <circle cx={x + 300} cy={y + 90} r={56 + Math.sin(f / 20) * 3} fill={C.sun} opacity={0.25} />
        <Cloud x={x + drift(0.35, 40)} y={y + 70} s={1.1} />
        <Cloud x={x + drift(0.22, 260)} y={y + 150} s={0.8} />
        <Cloud x={x + drift(0.5, 420)} y={y + 230} s={0.65} />
        {/* distant hills */}
        <path d={`M${x},${y + h - 40} Q${x + 110},${y + h - 110} ${x + 220},${y + h - 50} T${x + w},${y + h - 60} L${x + w},${y + h} L${x},${y + h} Z`} fill="#9ccf8f" />
        <path d={`M${x},${y + h - 10} Q${x + 160},${y + h - 70} ${x + 300},${y + h - 20} T${x + w + 60},${y + h - 30} L${x + w},${y + h} L${x},${y + h} Z`} fill="#7fb77e" />
      </g>
      {/* frame + mullions */}
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={C.frame} strokeWidth={14} />
      <path d={`M${x + w / 2},${y} L${x + w / 2},${y + h} M${x},${y + h / 2} L${x + w},${y + h / 2}`} stroke={C.frame} strokeWidth={8} />
      <rect x={x - 22} y={y + h + 4} width={w + 44} height={16} rx={4} fill={C.frame} />
      {/* curtain */}
      <path d={`M${x - 34},${y - 30} Q${x - 10},${y + 120} ${x - 30},${y + h + 20} L${x - 60},${y + h + 20} Q${x - 70},${y + 140} ${x - 62},${y - 30} Z`} fill="#e9c46a" stroke={INK} strokeWidth={3} />
      <rect x={x - 80} y={y - 40} width={w + 140} height={10} rx={5} fill={INK} />
      {/* little succulent on the sill */}
      <g transform={`translate(${x + w - 60},${y + h + 4})`}>
        <path d="M-18,0 L18,0 L13,-26 L-13,-26 Z" fill={C.pot} stroke={INK} strokeWidth={3} transform="scale(1,-1) translate(0,26)" />
        {[-14, 0, 14].map((dx, i) => (
          <ellipse key={i} cx={dx * 0.7} cy={-30 - (i === 1 ? 8 : 0)} rx={7} ry={14} fill={C.leaf} stroke={INK} strokeWidth={2}
            transform={`rotate(${dx * 2 + Math.sin(f / 25 + i) * 3},${dx * 0.7},-22)`} />
        ))}
      </g>
    </g>
  );
};

const Clock: React.FC<{f: number}> = ({f}) => {
  const cx = 640;
  const cy = 210;
  const sec = (f / 30) * 6; // one tick per second
  const tick = Math.floor(f / 30) * 6;
  return (
    <g>
      <circle cx={cx} cy={cy} r={58} fill="#fffaf0" stroke={INK} strokeWidth={sw + 2} />
      {Array.from({length: 12}).map((_, i) => {
        const a = (i * Math.PI) / 6;
        return <line key={i} x1={cx + Math.sin(a) * 46} y1={cy - Math.cos(a) * 46} x2={cx + Math.sin(a) * 52} y2={cy - Math.cos(a) * 52} stroke={INK} strokeWidth={3} />;
      })}
      <line x1={cx} y1={cy} x2={cx} y2={cy - 30} stroke={INK} strokeWidth={6} strokeLinecap="round" transform={`rotate(${300 + sec / 3600},${cx},${cy})`} />
      <line x1={cx} y1={cy} x2={cx} y2={cy - 42} stroke={INK} strokeWidth={4} strokeLinecap="round" transform={`rotate(${60 + sec / 60},${cx},${cy})`} />
      <line x1={cx} y1={cy + 8} x2={cx} y2={cy - 46} stroke="#e07a5f" strokeWidth={2.5} strokeLinecap="round" transform={`rotate(${tick},${cx},${cy})`} />
      <circle cx={cx} cy={cy} r={5} fill={INK} />
    </g>
  );
};

const Bookshelf: React.FC<{f: number}> = ({f}) => {
  const x = 70;
  const y = 560;
  const w = 300;
  const h = FLOOR_Y - y;
  const rows = [y + 20, y + 130, y + 240];
  // deterministic "random" book sizes
  const book = (r: number, i: number) => {
    const k = (r * 7 + i * 13) % 11;
    return {w: 24 + (k % 4) * 6, h: 70 + (k % 5) * 6, c: C.books[(r * 3 + i) % C.books.length], tilt: k === 3 ? -12 : 0};
  };
  // cat tail swish: slow, with an occasional flick
  const flick = Math.sin(f / 9) * 10 + (Math.floor(f / 90) % 3 === 0 ? Math.sin(f / 3) * 14 : 0);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={C.shelf} stroke={INK} strokeWidth={sw} />
      {rows.map((ry, r) => {
        let bx = x + 16;
        const items: React.ReactNode[] = [];
        for (let i = 0; bx < x + w - 40; i++) {
          const b = book(r, i);
          if (r === 1 && i === 3) {
            // a small plant breaks up the rhythm
            items.push(
              <g key={`p${i}`}>
                <rect x={bx + 4} y={ry + 70} width={34} height={30} fill={C.pot} stroke={INK} strokeWidth={3} />
                <path d={`M${bx + 21},${ry + 70} q-18,-30 -8,-50 M${bx + 21},${ry + 70} q16,-34 10,-56 M${bx + 21},${ry + 70} q2,-30 0,-60`} stroke={C.leafDark} strokeWidth={5} fill="none" strokeLinecap="round" />
              </g>,
            );
            bx += 48;
            continue;
          }
          items.push(
            <rect key={i} x={bx} y={ry + 100 - b.h} width={b.w} height={b.h} fill={b.c} stroke={INK} strokeWidth={3}
              transform={b.tilt ? `rotate(${b.tilt},${bx + b.w},${ry + 100})` : undefined} />,
          );
          bx += b.w + 2;
        }
        return (
          <g key={r}>
            {items}
            <rect x={x} y={ry + 100} width={w} height={10} fill="#7a5134" />
          </g>
        );
      })}
      {/* the cat, asleep on top */}
      <g transform={`translate(${x + 190},${y})`}>
        <path d={`M48,-8 q34,-4 ${40 + flick * 0.4},${-36 - flick}`} stroke={INK} strokeWidth={13} fill="none" strokeLinecap="round" />
        <path d={`M48,-8 q34,-4 ${40 + flick * 0.4},${-36 - flick}`} stroke={C.cat} strokeWidth={8} fill="none" strokeLinecap="round" />
        <ellipse cx={10} cy={-26} rx={52} ry={26} fill={C.cat} stroke={INK} strokeWidth={sw} />
        <circle cx={-34} cy={-34} r={22} fill={C.cat} stroke={INK} strokeWidth={sw} />
        <path d="M-50,-50 L-46,-70 L-34,-54 M-28,-55 L-18,-70 L-16,-50" fill={C.cat} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d="M-44,-34 q4,4 8,0 M-30,-34 q4,4 8,0" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        {/* zzz rising */}
        {[0, 1, 2].map((i) => {
          const t = ((f + i * 30) % 90) / 90;
          return (
            <text key={i} x={-60 - t * 30} y={-70 - t * 60} fontSize={18 + t * 10} fill={INK} opacity={1 - t} fontFamily="sans-serif" fontWeight={700}>
              z
            </text>
          );
        })}
      </g>
    </g>
  );
};

const FloorPlant: React.FC<{f: number}> = ({f}) => {
  const x = 1850;
  const y = FLOOR_Y;
  return (
    <g>
      {[-40, -18, 0, 20, 42].map((a, i) => {
        const sway = Math.sin(f / 28 + i * 0.9) * 4;
        return (
          <g key={i} transform={`rotate(${a + sway},${x},${y - 80})`}>
            <path d={`M${x},${y - 80} q-10,-80 0,-170`} stroke={C.leafDark} strokeWidth={5} fill="none" />
            <ellipse cx={x} cy={y - 230} rx={22} ry={60} fill={i % 2 ? C.leaf : C.leafDark} stroke={INK} strokeWidth={3} />
          </g>
        );
      })}
      <path d={`M${x - 50},${y - 90} L${x + 50},${y - 90} L${x + 38},${y} L${x - 38},${y} Z`} fill={C.pot} stroke={INK} strokeWidth={sw} />
      <rect x={x - 56} y={y - 100} width={112} height={16} rx={4} fill="#c0603f" stroke={INK} strokeWidth={3} />
    </g>
  );
};

const Whiteboard: React.FC = () => {
  const {x, y, w, h} = BOARD;
  return (
    <g>
      <rect x={x - 18} y={y - 18} width={w + 36} height={h + 36} rx={10} fill="#9a7553" stroke={INK} strokeWidth={sw} />
      <rect x={x} y={y} width={w} height={h} fill="#fdfcf7" stroke={INK} strokeWidth={3} />
      {/* faint ghost marks — boards are never perfectly clean */}
      <path d={`M${x + 70},${y + 520} q60,-20 120,4 M${x + 850},${y + 80} q40,10 90,-6`} stroke="#ecebe4" strokeWidth={14} fill="none" strokeLinecap="round" />
      {/* marker tray with markers */}
      <rect x={x + 60} y={y + h + 18} width={w - 120} height={14} rx={4} fill="#7d5c40" stroke={INK} strokeWidth={3} />
      {['#e63946', '#1d7ed6', '#2a9d58'].map((c, i) => (
        <g key={c} transform={`translate(${x + 120 + i * 70},${y + h + 6})`}>
          <rect width={52} height={12} rx={5} fill={c} stroke={INK} strokeWidth={2.5} />
          <rect x={44} width={10} height={12} rx={3} fill="#f6f6f6" stroke={INK} strokeWidth={2} />
        </g>
      ))}
    </g>
  );
};

/** The full set. `children` are drawn on top (board visuals, narrator). */
export const Room: React.FC<{children?: React.ReactNode}> = ({children}) => {
  const f = useCurrentFrame();
  return (
    <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0}}>
      <rect width={1920} height={1080} fill={C.wall} />
      {Array.from({length: 24}).map((_, i) => (
        <rect key={i} x={i * 80} y={0} width={40} height={FLOOR_Y} fill={C.wallStripe} />
      ))}
      {/* skirting board + floor planks */}
      <rect x={0} y={FLOOR_Y - 26} width={1920} height={26} fill="#fff6e8" stroke={INK} strokeWidth={3} />
      <rect x={0} y={FLOOR_Y} width={1920} height={1080 - FLOOR_Y} fill={C.floor} />
      {[940, 985, 1035].map((ly) => (
        <line key={ly} x1={0} y1={ly} x2={1920} y2={ly} stroke={C.floorLine} strokeWidth={3} />
      ))}
      <ellipse cx={NARRATOR_X + 80} cy={FLOOR_Y + 70} rx={360} ry={46} fill={C.rug} stroke={INK} strokeWidth={sw} />
      <ellipse cx={NARRATOR_X + 80} cy={FLOOR_Y + 70} rx={300} ry={32} fill="none" stroke={C.rugInner} strokeWidth={6} strokeDasharray="18 12" />
      <Window f={f} />
      <Clock f={f} />
      <Bookshelf f={f} />
      <Whiteboard />
      <FloorPlant f={f} />
      {children}
    </svg>
  );
};
