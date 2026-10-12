import React from 'react';
import {Img, interpolate, staticFile} from 'remotion';
import {HEADER_FONT, MARKER_FONT} from './fonts';
import type {ThumbHeader} from './types';
import {easeInOut, easeOut} from './style';

// Reference-style frame (style guide §2): a cream paper sheet with a curled bottom-left corner over a very faint
// horizon (pale hills, soft clouds, ground line). Static: no boil, no grain animation, so it reads calm and smooth.
// Layout is for 9:16 (1080×1920); GROUND_Y is where characters stand.

export const PAPER = {w: 1080, h: 1920, inset: 16};
export const GROUND_Y = 1400;
const INK = '#2b2b2b';

/** Fast path for videos: the paper (static) is pre-rendered once to public/frames/paper-9x16.png.
 *  Regenerate after changing PaperArt:  npx remotion still PaperStill public/frames/paper-9x16.png */
export const PaperFrame: React.FC = () => (
  <Img src={staticFile('frames/paper-9x16.png')} style={{position: 'absolute', inset: 0, width: PAPER.w, height: PAPER.h}} />
);

/** The vector source of the paper (blur + grain filters: too slow to compute on every frame). */
export const PaperArt: React.FC = () => {
  const {w, h, inset: m} = PAPER;
  // the sheet, with its bottom-left corner folded up (the cut line runs from C1 to C2)
  const c1 = {x: m, y: h - m - 210};
  const c2 = {x: m + 190, y: h - m};
  const sheet = `M${m},${m} H${w - m} V${h - m} H${c2.x} C${c2.x - 60},${c2.y - 30} ${c1.x + 30},${c1.y + 60} ${c1.x},${c1.y} Z`;
  // the folded flap lies on the page: its outer edge bulges up-right into the sheet
  const flap = `M${c1.x},${c1.y} C${c1.x + 120},${c1.y + 10} ${c2.x - 10},${c2.y - 120} ${c2.x},${c2.y} C${c2.x - 60},${c2.y - 30} ${c1.x + 30},${c1.y + 60} ${c1.x},${c1.y} Z`;
  return (
    <svg width={w} height={h} style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="pfPaper" cx="50%" cy="40%" r="80%">
          <stop offset="0%" stopColor="#fbf8ef" />
          <stop offset="80%" stopColor="#f4efe1" />
          <stop offset="100%" stopColor="#ebe4d2" />
        </radialGradient>
        <linearGradient id="pfFlap" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e9e1cc" />
          <stop offset="60%" stopColor="#f6f1e3" />
          <stop offset="100%" stopColor="#ddd4bd" />
        </linearGradient>
        <filter id="pfShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        {/* static, very faint paper grain (seed fixed: it never moves) */}
        <filter id="pfGrain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 0.05 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      {/* desk behind the sheet */}
      <rect width={w} height={h} fill="#d8d1c1" />
      <path d={sheet} fill="#000" opacity={0.18} filter="url(#pfShadow)" transform="translate(4,8)" />
      <path d={sheet} fill="url(#pfPaper)" />
      <path d={sheet} fill="#fff" filter="url(#pfGrain)" />
      {/* faint horizon: clouds high and to the sides (clear of the headline), hills behind the ground line */}
      <g fill="#ebe7dc" stroke="#ddd8cb" strokeWidth={3}>
        <path d="M70,520 q20,-40 70,-30 q20,-40 75,-20 q45,-5 45,35 q30,10 10,35 h-185 q-35,-5 -15,-20 Z" />
        <path d="M800,600 q18,-34 60,-26 q20,-36 66,-16 q40,-4 38,30 q26,10 8,30 h-160 q-30,-4 -12,-18 Z" />
      </g>
      <path d={`M${m},${GROUND_Y - 70} C200,${GROUND_Y - 150} 360,${GROUND_Y - 60} 520,${GROUND_Y - 110} C680,${GROUND_Y - 160} 860,${GROUND_Y - 80} ${w - m},${GROUND_Y - 130} V${GROUND_Y} H${m} Z`}
        fill="#ece8dd" />
      <path d={`M${m},${GROUND_Y - 30} C260,${GROUND_Y - 80} 520,${GROUND_Y - 20} 760,${GROUND_Y - 60} C880,${GROUND_Y - 80} 980,${GROUND_Y - 50} ${w - m},${GROUND_Y - 60} V${GROUND_Y} H${m} Z`}
        fill="#e5e0d3" />
      <path d={`M${m + 40},${GROUND_Y} H${w - m - 40}`} stroke={INK} strokeOpacity={0.3} strokeWidth={4} strokeLinecap="round" />
      {/* curled corner */}
      <path d={flap} fill="#000" opacity={0.16} filter="url(#pfShadow)" transform="translate(10,-6)" />
      <path d={flap} fill="url(#pfFlap)" stroke="#cbc1a8" strokeWidth={2} />
    </svg>
  );
};

/** Series headline box (style guide §2/§7): bold condensed caps in a heavy charcoal box, top-centre.
 *  The box draws on, then the kicker and title write on (eased clip reveal). A title change cross-fades. */
export const HeadlineBox: React.FC<{kicker: string; title: string; frame: number; changedAt?: number; prevTitle?: string}> = ({
  kicker,
  title,
  frame,
  changedAt,
  prevTitle,
}) => {
  const cx = 540;
  const top = 150;
  const kSize = 60;
  // fit the title to the box: Oswald Bold caps run ≈ 0.5 × font size per character
  const maxW = 820;
  const tSize = Math.min(78, maxW / Math.max(1, title.length * 0.5));
  const pSize = prevTitle ? Math.min(78, maxW / Math.max(1, prevTitle.length * 0.5)) : tSize;
  const one = !kicker; // single-line headline (no kicker)
  const textW = Math.max(kicker.length * kSize * 0.5, title.length * tSize * 0.5, prevTitle ? prevTitle.length * pSize * 0.5 : 0);
  const bw = Math.min(900, textW + 110);
  const bh = one ? tSize + 56 : kSize + 78 + 46;
  const x0 = cx - bw / 2;
  const box = `M${x0 + 14},${top} H${x0 + bw - 14} Q${x0 + bw},${top} ${x0 + bw},${top + 14} V${top + bh - 14} Q${x0 + bw},${top + bh} ${x0 + bw - 14},${top + bh} H${x0 + 14} Q${x0},${top + bh} ${x0},${top + bh - 14} V${top + 14} Q${x0},${top} ${x0 + 14},${top} Z`;
  const k = (a: number, b: number, f = frame) => easeInOut(interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const border = k(0, 26);
  const fill = k(14, 30);
  const kick = k(18, 40);
  const ttl = changedAt === undefined ? k(28, 54) : k(changedAt + 6, changedAt + 30);
  const prevOut = changedAt === undefined ? 0 : 1 - k(changedAt, changedAt + 10);
  const settle = 1 + 0.015 * (1 - easeOut(interpolate(frame, [26, 44], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})));
  const line = (txt: string, size: number, y: number, p: number, id: string, opacity = 1) => {
    const tw = txt.length * size * 0.5 + 30;
    return (
      <g opacity={opacity}>
        <defs>
          <clipPath id={id}>
            <rect x={cx - tw / 2} y={y - size} width={tw * p} height={size * 1.4} />
          </clipPath>
        </defs>
        <text x={cx} y={y} textAnchor="middle" fontFamily={HEADER_FONT} fontWeight={700} fontSize={size} fill={INK}
          letterSpacing={1} clipPath={`url(#${id})`}>
          {txt.toUpperCase()}
        </text>
      </g>
    );
  };
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${cx},${top + bh / 2}) scale(${settle}) translate(${-cx},${-(top + bh / 2)})`}>
        <path d={box} fill="#000" opacity={0.12 * fill} transform="translate(6,8)" />
        <path d={box} fill="#f7f1df" opacity={fill} />
        <path d={box} fill="none" stroke={INK} strokeWidth={9} strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - border} />
        {!one && line(kicker, kSize, top + 26 + kSize * 0.85, kick, 'hbK')}
        {prevTitle && prevOut > 0 && line(prevTitle, pSize, (one ? top + 22 : top + 26 + kSize + 14) + pSize * 0.85, 1, 'hbP', prevOut)}
        {line(title, tSize, (one ? top + 22 : top + 26 + kSize + 14) + tSize * 0.85, one ? k(14, 40) : ttl, 'hbT')}
      </g>
    </svg>
  );
};

/** Thumbnail-style opening header (no box): big condensed caps, one accent word in red, a small handwritten red
 *  parenthetical promise. It is complete on frame 0 (the first frame is the Shorts thumbnail), then breathes a little.
 *  Sits in the Shorts safe zone: below the top UI (y ≥ 240), centred left of the right-hand button rail. */
export const ThumbHeaderView: React.FC<{spec: ThumbHeader; frame: number; enterAt?: number}> = ({spec, frame, enterAt}) => {
  const cx = 510;
  const maxW = 860;
  const accent = spec.accent ?? '#d2443a';
  // entering again (outro): a quick pop; on frame 0 it is already fully there
  const pop = enterAt === undefined ? 1 : easeOut(interpolate(frame - enterAt, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const breathe = 1 + Math.sin(frame / 22) * 0.008;
  let y = 248;
  const rows = spec.lines.map((ln, i) => {
    const plain = ln.replace(/\*/g, '');
    const size = Math.min(124, maxW / Math.max(1, plain.length * 0.52));
    y += size * 0.92;
    const parts = ln.split(/(\*[^*]+\*)/).filter(Boolean);
    const row = (
      <text key={i} x={cx} y={y} textAnchor="middle" fontFamily={HEADER_FONT} fontWeight={700} fontSize={size} letterSpacing={1}
        fill={INK} stroke="#fbf8ef" strokeWidth={10} paintOrder="stroke">
        {parts.map((p, j) => (
          <tspan key={j} fill={p.startsWith('*') ? accent : INK}>{p.replace(/\*/g, '').toUpperCase()}</tspan>
        ))}
      </text>
    );
    y += size * 0.16;
    return row;
  });
  const promiseY = y + 66;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <g opacity={pop} transform={`translate(${cx},${330}) scale(${(0.9 + 0.1 * pop) * breathe}) translate(${-cx},${-330})`}>
        {rows}
        {spec.promise && (
          <text x={cx} y={promiseY} textAnchor="middle" fontFamily={MARKER_FONT} fontSize={56} fill={accent}>
            {spec.promise}
          </text>
        )}
      </g>
    </svg>
  );
};
