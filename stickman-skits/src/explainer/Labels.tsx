import React from 'react';
import {interpolate} from 'remotion';
import {findPhrase, norm, type CueWord} from './cues';
import {HEADER_FONT} from './fonts';
import {CX, CY} from './BoardVisual';
import {easeInOut, easeOut} from './style';
import type {Beat, BoxSpec, LabelSpec, Tone} from './types';

// Reference-style labels (style guide §5/§7):
//  · pointer label: coloured caps TITLE + plain "(explanation)" + a curved charcoal pointer arrow to its target
//  · stage / end-state box: bold condensed caps in a charcoal box
// Positions are in board units relative to the board centre (CX, CY), so labels move with the scene.
// Each one appears when its cue phrase is spoken (else staggered) and stays until the scene changes.

const INK = '#2b2b2b';
export const TONES: Record<Tone, string> = {
  red: '#d2443a', // negative, warning, cost
  blue: '#2f6db0', // calm context, regulation, growth
  green: '#2e9455', // ONLY positive or approved
  yellow: '#c98a00', // alert or reward (darker than the sign yellow so text stays legible on cream)
  ink: INK,
};
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const CHAR = 0.56; // Oswald Bold caps ≈ 0.56 × size per character (generous: a clip must never cut a glyph)

export type Overlay = {from: number; until: number; words: CueWord[]; labels: LabelSpec[]; boxes: BoxSpec[]; key: string};

/** Which beats' labels/boxes are on the board when: from their beat until the next new visual (or the end). */
export const overlaySchedule = (beats: Beat[], fps: number, total: number): Overlay[] => {
  const starts = beats.map((b) => Math.round(b.start * fps));
  const all = beats.flatMap((b) => b.words);
  const out: Overlay[] = [];
  beats.forEach((b, i) => {
    if (!b.labels?.length && !b.boxes?.length) return;
    let j = i + 1;
    while (j < beats.length && (!beats[j].visual || beats[j].visual!.type === 'keep')) j++;
    const from = starts[i];
    const until = j < beats.length ? starts[j] : total;
    const words = all
      .filter((w) => w.start * fps >= from - 2 && w.start * fps < until)
      .map((w) => ({t: norm(w.w), f0: w.start * fps - from, f1: w.end * fps - from}));
    out.push({from, until, words, labels: b.labels ?? [], boxes: b.boxes ?? [], key: `o${i}`});
  });
  return out;
};

export const startOf = (words: CueWord[], cue: string | undefined, i: number) => {
  const c = cue ? findPhrase(words, cue) : null;
  return c ? Math.max(0, c.f0 - 4) : 14 + i * 22;
};

const GAP = 18; // arrows never touch text (layout critic)
const Pointer: React.FC<{from: [number, number]; to: [number, number]; p: number; bend: number}> = ({from, to, p, bend}) => {
  const L0 = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [ex, ey] = [(to[0] - from[0]) / L0, (to[1] - from[1]) / L0];
  const [x0, y0] = [from[0] + ex * GAP, from[1] + ey * GAP];
  const [x1, y1] = [to[0] - ex * GAP, to[1] - ey * GAP];
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const cx = mx + nx * bend * len * 0.25;
  const cy = my + ny * bend * len * 0.25;
  // arrowhead follows the curve's end tangent
  const tx = x1 - cx;
  const ty = y1 - cy;
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl;
  const uy = ty / tl;
  const h = 22;
  const head = `M${x1 - ux * h - uy * h * 0.6},${y1 - uy * h + ux * h * 0.6} L${x1},${y1} L${x1 - ux * h + uy * h * 0.6},${y1 - uy * h - ux * h * 0.6}`;
  const hp = easeOut(k01(p, 0.82, 1));
  return (
    <g fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x0},${y0} Q${cx},${cy} ${x1},${y1}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      {hp > 0 && <path d={head} opacity={hp} />}
    </g>
  );
};

const Label: React.FC<{spec: LabelSpec; t: number; t0: number; out: number; id: string}> = ({spec, t, t0, out, id}) => {
  const size = spec.size ?? 100;
  const [lx, ly] = [CX + spec.pos[0], CY + spec.pos[1]];
  const title = spec.title.toUpperCase();
  const note = spec.note ? `(${spec.note})` : '';
  const nSize = size * 0.8; // layout critic: notes read faint; bigger + semibold + full ink
  const tw = title.length * size * CHAR;
  const nw = note.length * nSize * 0.45;
  const pT = easeInOut(k01(t, t0, t0 + 16));
  const pN = easeInOut(k01(t, t0 + 10, t0 + 24));
  const pA = easeInOut(k01(t, t0 + 14, t0 + 32));
  const color = TONES[spec.tone ?? 'ink'];
  // the arrow leaves from the label edge nearest the target
  const to = spec.at ? ([CX + spec.at[0], CY + spec.at[1]] as [number, number]) : null;
  let from: [number, number] = [lx, ly];
  if (to) {
    const halfW = Math.max(tw, nw) / 2 + 14;
    const top = ly - size * 0.85;
    const bottom = ly + (note ? nSize * 1.25 : size * 0.15) + 10;
    const dx = to[0] - lx;
    const dy = to[1] - ly;
    from = Math.abs(dx) / halfW > Math.abs(dy) / ((bottom - top) / 2)
      ? [lx + Math.sign(dx) * halfW, ly - size * 0.3]
      : [lx, dy < 0 ? top : bottom];
  }
  return (
    <g opacity={out}>
      <defs>
        <clipPath id={`${id}t`}>
          <rect x={lx - tw / 2 - 40} y={ly - size * 1.1} width={pT >= 1 ? tw + 200 : (tw + 80) * pT} height={size * 1.5} />
        </clipPath>
      </defs>
      <text x={lx} y={ly} textAnchor="middle" fontFamily={HEADER_FONT} fontWeight={700} fontSize={size} fill={color}
        letterSpacing={0.5} clipPath={`url(#${id}t)`}>
        {title}
      </text>
      {note && (
        <text x={lx} y={ly + nSize * 1.15} textAnchor="middle" fontFamily={HEADER_FONT} fontSize={nSize}
          fontWeight={600} fill={INK} opacity={pN} transform={`translate(0,${(1 - pN) * 8})`}>
          {note}
        </text>
      )}
      {to && pA > 0 && <Pointer from={from} to={to} p={pA} bend={spec.bend ?? 0.6} />}
    </g>
  );
};

const Box: React.FC<{spec: BoxSpec; t: number; t0: number; out: number}> = ({spec, t, t0, out}) => {
  const size = spec.size ?? 80;
  const [cx, cy] = [CX + spec.pos[0], CY + spec.pos[1]];
  const lines = spec.text.toUpperCase().split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * size * CHAR + 60;
  const h = lines.length * size * 1.08 + 36;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = 12;
  const d = `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
  const pB = easeInOut(k01(t, t0, t0 + 18));
  const pF = easeInOut(k01(t, t0 + 8, t0 + 20));
  const pT = easeInOut(k01(t, t0 + 12, t0 + 30));
  const color = TONES[spec.tone ?? 'ink'];
  return (
    <g opacity={out}>
      <path d={d} fill="#000" opacity={0.1 * pF} transform="translate(5,7)" />
      <path d={d} fill="#f7f1df" opacity={pF} />
      <path d={d} fill="none" stroke={INK} strokeWidth={7} strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pB} />
      {lines.map((l, i) => (
        <text key={i} x={cx} y={y + 18 + size * 0.86 + i * size * 1.08} textAnchor="middle" fontFamily={HEADER_FONT} fontWeight={700}
          fontSize={size} fill={color} opacity={pT} letterSpacing={0.5}>
          {l}
        </text>
      ))}
    </g>
  );
};

/** All labels and boxes of one overlay window; `t` = frames since the window opened. */
export const OverlayView: React.FC<{o: Overlay; frame: number}> = ({o, frame}) => {
  const t = frame - o.from;
  const len = o.until - o.from;
  const out = 1 - easeInOut(k01(t, len - 9, len)); // fade with the scene, like the smooth erase
  return (
    <g>
      {o.boxes.map((b, i) => (
        <Box key={`b${i}`} spec={b} t={t} t0={startOf(o.words, b.cue, i)} out={out} />
      ))}
      {o.labels.map((l, i) => (
        <Label key={`l${i}`} spec={l} t={t} t0={startOf(o.words, l.cue, i)} out={out} id={`${o.key}l${i}`} />
      ))}
    </g>
  );
};
