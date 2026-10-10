import React from 'react';
import {interpolate} from 'remotion';
import {EASE} from '../rig/animate';
import {findAny, findPhrase, writeWindow, type CueWord} from './cues';
import {Doodle} from './doodles';
import {MARKER_FONT} from './fonts';
import {pathPoint, type PenRef} from './pen';
import {BOARD} from './Room';
import type {Visual} from './types';

const CX = BOARD.x + BOARD.w / 2;
const CY = BOARD.y + BOARD.h / 2;
const INK = '#2b2b2b';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;


/** Greedy word-wrap by character budget (SVG text has no auto-wrap). */
const wrap = (text: string, maxChars: number): string[] => {
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
};

/** Marker text that "writes" left→right (clip reveal), optionally multi-line. */
const MarkerText: React.FC<{
  text: string;
  x: number;
  y: number;
  size: number;
  progress: number;
  color?: string;
  maxChars?: number;
  id: string;
  anchor?: 'middle' | 'start' | 'end';
  pen?: PenRef;
  halo?: boolean;
}> = ({text, x, y, size, progress, color = INK, maxChars = 30, id, anchor = 'middle', pen, halo = false}) => {
  const lines = wrap(text, maxChars);
  const lh = size * 1.15;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  return (
    <g>
      {lines.map((line, i) => {
        // each line reveals in turn
        const lp = Math.min(1, Math.max(0, progress * lines.length - i));
        const width = line.length * size * 0.62;
        const left = (anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2) - 20;
        if (pen && lp > 0 && lp < 1) {
          // pen rides the reveal edge with a little up/down handwriting motion
          pen.pt = {x: left + (width + 40) * lp, y: y0 + i * lh + Math.sin(lp * 46) * size * 0.16, color};
        }
        return (
          <g key={i}>
            <defs>
              <clipPath id={`${id}-${i}`}>
                <rect x={left} y={y0 + i * lh - size} width={(width + 40) * lp} height={size * 1.5} />
              </clipPath>
            </defs>
            <text
              x={x}
              y={y0 + i * lh + size * 0.35}
              textAnchor={anchor}
              fontFamily={MARKER_FONT}
              fontSize={size}
              fill={color}
              clipPath={`url(#${id}-${i})`}
              {...(halo ? {stroke: '#f7f6f1', strokeWidth: size * 0.28, paintOrder: 'stroke', strokeLinejoin: 'round' as const} : {})}
            >
              {line}
            </text>
          </g>
        );
      })}
    </g>
  );
};

type W = [number, number]; // [startFrame, endFrame] relative to the visual's first frame

/**
 * Timing plan for a visual — the single source of truth for BOTH the drawing and its sound effects.
 * Elements that correspond to spoken words are cued to the narration (written as they're said);
 * everything else falls back to a fixed choreography. One thing is drawn at a time, so the pen never splits.
 */
export const plan = (visual: Visual, dur: number, words: CueWord[] = []) => {
  switch (visual.type) {
    case 'title':
      return {text: [0, 22] as W, under: [22, 32] as W, sub: [32, 50] as W};
    case 'icon': {
      const c = findPhrase(words, visual.cue ?? visual.label ?? '');
      const label = c && c.f0 > 20 ? writeWindow(c, 3, 14, 28) : ([26, 44] as W);
      return {draw: [0, Math.min(26, label[0])] as W, label};
    }
    case 'stat': {
      // the number lands exactly when it's said (cue = the value as written in the script, or an explicit cue)
      const c = findPhrase(words, visual.cue ?? visual.value);
      const land = c ? Math.max(12, c.f1) : 24;
      return {count: [Math.max(0, land - 24), land] as W, label: [land + 4, land + 24] as W};
    }
    case 'compare': {
      const lc = findPhrase(words, visual.left.label);
      const rc = findPhrase(words, visual.right.label, lc ? lc.i1 + 1 : 0);
      const ll: W = lc ? writeWindow(lc) : [18, 28];
      const ld: W = [0, Math.max(10, Math.min(18, ll[0]))];
      const rl: W = rc && rc.f0 > ll[1] + 14 ? writeWindow(rc) : [ll[1] + 24, ll[1] + 34];
      const vs: W = [ll[1] + 2, ll[1] + 8];
      const rd: W = [Math.max(vs[1], rl[0] - 18), Math.max(vs[1] + 10, rl[0])];
      return {ld, ll, vs, rd, rl};
    }
    case 'list': {
      const lead = visual.title ? 18 : 0;
      const span = Math.max(30, dur - 30 - lead);
      let from = 0;
      const items = visual.items.map((it, i) => {
        const c = findPhrase(words, it, from);
        let text: W;
        if (c && c.f0 >= lead - 6) {
          from = c.i1 + 1;
          text = writeWindow(c, 2);
        } else {
          const at = lead + (i * span) / visual.items.length + 6;
          text = [at, at + 16];
        }
        return {check: [Math.max(lead, text[0] - 7), Math.max(lead + 1, text[0] - 1)] as W, text};
      });
      return {title: [0, 16] as W, items};
    }
    case 'myth': {
      const c = (visual.cue ? findPhrase(words, visual.cue) : null) ??
        findAny(words, ["isn't", "it's not", 'not', "don't", "doesn't", 'never', 'wrong', 'myth', 'actually', 'but']);
      const s = c && c.f0 > 22 ? c.f0 : Math.round(Math.min(dur * 0.45, 40));
      return {text: [0, 20] as W, strike: [s, s + 8] as W, stamp: [s + 4, s + 12] as W};
    }
    case 'icons': {
      let from = 0;
      let prevEnd = 0;
      const icons = visual.icons.map((_, i) => {
        const cue = visual.cues?.[i];
        const c = cue ? findPhrase(words, cue, from) : null;
        let w: W;
        if (c && c.f0 >= prevEnd) {
          from = c.i1 + 1;
          w = [Math.max(prevEnd, c.f0 - 4), Math.max(prevEnd, c.f0 - 4) + 14];
        } else w = [prevEnd, prevEnd + 14];
        prevEnd = w[1];
        return w;
      });
      const cc = visual.captionCue ? findPhrase(words, visual.captionCue) : null;
      const capStart = cc ? Math.max(prevEnd, cc.f0 - 3) : prevEnd;
      return {icons, caption: [capStart, capStart + 18] as W};
    }
    case 'curve': {
      const title: W = visual.title ? [0, 18] : [0, 0];
      const axes: W = [title[1], title[1] + 14];
      let prev = axes[1];
      const series = visual.series.map((s) => {
        const c = s.cue ? findPhrase(words, s.cue) : null;
        const start = c ? Math.max(prev, c.f0 - 4) : prev;
        const w: W = [start, start + Math.min(60, Math.max(24, s.points.length * 6))];
        prev = w[1];
        return {draw: w, label: [w[1], w[1] + 14] as W};
      });
      const marks = (visual.marks ?? []).map((m) => {
        const sEnd = series[m.series ?? 0]?.draw[1] ?? prev;
        const c = m.cue ? findPhrase(words, m.cue) : null;
        const at = c ? Math.max(sEnd, c.f0 - 2) : sEnd + 6;
        return {ring: [at, at + 10] as W, label: [at + 6, at + 22] as W};
      });
      return {title, axes, series, marks};
    }
    default:
      return {};
  }
};

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
const smooth = (pts: {x: number; y: number}[]) => {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = {x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6};
    const c2 = {x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6};
    d += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }
  return d;
};

const prog = (t: number, w: W, easing?: (x: number) => number) => interpolate(t, w, [0, 1], easing ? {...clamp, easing} : clamp);

/** Board visual. `t` = frames since it appeared, `dur` = frames it stays up, `words` = narration cues. */
export const BoardVisual: React.FC<{visual: Visual; t: number; dur: number; id: string; pen?: PenRef; words?: CueWord[]}> = ({
  visual,
  t,
  dur,
  id,
  pen,
  words = [],
}) => {
  const P = React.useMemo(() => plan(visual, dur, words), [visual, dur, words]) as Record<string, any>;
  // erase: quick fade in the last 6 frames before the next visual
  const out = interpolate(t, [dur - 6, dur], [1, 0], clamp);
  const pop = interpolate(t, [0, 10], [0.6, 1], {...clamp, easing: EASE.pop});
  const body = (() => {
    switch (visual.type) {
      case 'title': {
        const p = prog(t, P.text);
        const u = prog(t, P.under);
        const len = Math.min(Math.min(visual.text.length, 18) * 82 * 0.62, BOARD.w - 160) / 2;
        const ud = `M${CX - len},${CY + 64} q${len},18 ${len * 2},-6`;
        if (pen && u > 0 && u < 1) pen.pt = {...pathPoint(ud, u), color: '#1d7ed6'};
        return (
          <g>
            <MarkerText pen={pen} id={id} text={visual.text} x={CX} y={CY - 40} size={82} progress={p} color="#e63946" maxChars={18} />
            <path d={ud} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - u} stroke="#1d7ed6" strokeWidth={10} fill="none" strokeLinecap="round" />
            {visual.sub && <MarkerText pen={pen} id={`${id}s`} text={visual.sub} x={CX} y={CY + 130} size={44} progress={prog(t, P.sub)} maxChars={34} />}
          </g>
        );
      }
      case 'icon':
        return (
          <g>
            <g transform={`translate(${CX},${CY - 50}) scale(${pop}) translate(${-CX},${-(CY - 50)})`}>
              <Doodle pen={pen} name={visual.icon} progress={prog(t, P.draw)} x={CX} y={CY - 50} size={1.7} />
            </g>
            {visual.label && <MarkerText pen={pen} id={id} text={visual.label} x={CX} y={CY + 205} size={54} progress={prog(t, P.label)} maxChars={30} />}
          </g>
        );
      case 'stat': {
        const m = visual.value.match(/^([^\d]*)([\d.,]+)(.*)$/);
        const target = m ? parseFloat(m[2].replace(/,/g, '')) : 0;
        const k = prog(t, P.count, EASE.out);
        const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
        const shown = m ? `${m[1]}${(target * k).toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals})}${m[3]}` : visual.value;
        const land = P.count[1];
        const bounce = interpolate(t, [land, land + 6, land + 12], [1, 1.15, 1], clamp);
        const appear = interpolate(t, [P.count[0], P.count[0] + 8], [0.6, 1], {...clamp, easing: EASE.pop});
        return (
          <g opacity={t >= P.count[0] ? 1 : 0}>
            <g transform={`translate(${CX},${CY - 60}) scale(${appear * bounce})`}>
              <text textAnchor="middle" y={60} fontFamily={MARKER_FONT} fontSize={220} fill="#1d7ed6">
                {shown}
              </text>
            </g>
            <MarkerText pen={pen} id={id} text={visual.label} x={CX} y={CY + 170} size={52} progress={prog(t, P.label)} maxChars={32} />
          </g>
        );
      }
      case 'compare': {
        const lx = CX - 270;
        const rx = CX + 270;
        const vs = prog(t, P.vs, EASE.pop);
        return (
          <g>
            <Doodle pen={pen} name={visual.left.icon} progress={prog(t, P.ld)} x={lx} y={CY - 50} size={1.25} />
            <MarkerText pen={pen} id={`${id}l`} text={visual.left.label} x={lx} y={CY + 150} size={44} progress={prog(t, P.ll)} maxChars={16} />
            <text x={CX} y={CY} textAnchor="middle" fontFamily={MARKER_FONT} fontSize={90} fill="#e63946" transform={`translate(${CX},${CY - 20}) scale(${vs}) translate(${-CX},${-(CY - 20)})`}>
              VS
            </text>
            <Doodle pen={pen} name={visual.right.icon} progress={prog(t, P.rd)} x={rx} y={CY - 50} size={1.25} />
            <MarkerText pen={pen} id={`${id}r`} text={visual.right.label} x={rx} y={CY + 150} size={44} progress={prog(t, P.rl)} maxChars={16} />
          </g>
        );
      }
      case 'list': {
        const top = visual.title ? BOARD.y + 150 : BOARD.y + 110;
        const gap = Math.min(120, (BOARD.h - (top - BOARD.y) - 60) / visual.items.length);
        return (
          <g>
            {visual.title && (
              <MarkerText pen={pen} id={`${id}t`} text={visual.title} x={CX} y={BOARD.y + 75} size={58} progress={prog(t, P.title)} color="#e63946" maxChars={30} />
            )}
            {visual.items.map((it, i) => {
              const w = P.items[i];
              const p = prog(t, w.check);
              if (p <= 0) return null;
              const y = top + i * gap;
              return (
                <g key={i}>
                  <Doodle pen={pen} name="check" progress={p} x={BOARD.x + 110} y={y} size={0.38} />
                  <MarkerText pen={pen} id={`${id}${i}`} text={it} x={BOARD.x + 175} y={y} size={46} progress={prog(t, w.text)} maxChars={60} anchor="start" />
                </g>
              );
            })}
          </g>
        );
      }
      case 'myth': {
        const strike = prog(t, P.strike);
        const stamp = prog(t, P.stamp, EASE.pop);
        const lines = wrap(visual.text, 22);
        const w = Math.max(...lines.map((l) => l.length)) * 64 * 0.6;
        const sd = `M${CX - w / 2 - 20},${CY - 10} L${CX + w / 2 + 20},${CY - 40}`;
        if (pen && strike > 0 && strike < 1) pen.pt = {...pathPoint(sd, strike), color: '#e63946'};
        return (
          <g>
            <MarkerText pen={pen} id={id} text={visual.text} x={CX} y={CY - 20} size={64} progress={prog(t, P.text)} maxChars={22} />
            <path d={sd} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - strike} stroke="#e63946" strokeWidth={14} strokeLinecap="round" />
            {stamp > 0 && (
              <g transform={`translate(${CX + 300},${BOARD.y + 120}) rotate(-12) scale(${stamp})`}>
                <rect x={-120} y={-50} width={240} height={100} rx={12} fill="none" stroke="#e63946" strokeWidth={9} />
                <text textAnchor="middle" y={28} fontFamily={MARKER_FONT} fontSize={72} fill="#e63946">
                  MYTH
                </text>
              </g>
            )}
          </g>
        );
      }
      case 'icons': {
        const n = visual.icons.length;
        const step = Math.min(300, (BOARD.w - 160) / n);
        const x0 = CX - (step * (n - 1)) / 2;
        return (
          <g>
            {visual.icons.map((ic, i) => (
              <Doodle pen={pen} key={i} name={ic} progress={prog(t, P.icons[i])} x={x0 + i * step} y={CY - 40} size={Math.min(1.1, step / 220)} />
            ))}
            {visual.caption && <MarkerText pen={pen} id={id} text={visual.caption} x={CX} y={CY + 180} size={52} progress={prog(t, P.caption)} maxChars={32} />}
          </g>
        );
      }
      case 'curve': {
        const L = BOARD.x + 140;
        const R = BOARD.x + BOARD.w - 90;
        const T = BOARD.y + (visual.title ? 150 : 80);
        const B = BOARD.y + BOARD.h - 95;
        const maxLen = Math.max(...visual.series.map((s) => s.points.length)) - 1 || 1;
        const pt = (i: number, v: number) => ({x: L + ((R - L) * i) / maxLen, y: B - (B - T) * v});
        const COLORS = ['#e63946', '#1d7ed6'];
        const axesD = `M${L},${T - 20} L${L},${B} L${R + 30},${B}`;
        const a = prog(t, P.axes);
        if (pen && a > 0 && a < 1) pen.pt = {...pathPoint(axesD, a), color: INK};
        return (
          <g>
            {visual.title && (
              <MarkerText pen={pen} id={`${id}t`} text={visual.title} x={CX} y={BOARD.y + 70} size={56} progress={prog(t, P.title)} color="#e63946" maxChars={30} />
            )}
            <path d={axesD} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - a} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {visual.yLabel && (
              <g transform={`translate(${L - 45},${(T + B) / 2}) rotate(-90)`}>
                <MarkerText id={`${id}y`} text={visual.yLabel} x={0} y={0} size={40} progress={a} maxChars={20} />
              </g>
            )}
            {visual.xLabel && <MarkerText id={`${id}x`} text={visual.xLabel} x={R - 40} y={visual.xTicks?.length ? B + 92 : B + 48} size={40} progress={a} maxChars={20} />}
            {(visual.xTicks ?? []).map((tk, i) => {
              const tx = L + ((R - L) * tk.at) / maxLen;
              return (
                <g key={`tk${i}`} opacity={a}>
                  <path d={`M${tx},${B - 10} L${tx},${B + 10}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
                  <MarkerText id={`${id}tk${i}`} text={tk.label} x={tx} y={B + 46} size={36} progress={a} maxChars={10} halo />
                </g>
              );
            })}
            {visual.series.map((s, k) => {
              const pts = s.points.map((v, i) => pt(i, v));
              const d = smooth(pts);
              const sp = prog(t, P.series[k].draw);
              const color = s.color ?? COLORS[k % COLORS.length];
              if (pen && sp > 0 && sp < 1) pen.pt = {...pathPoint(d, sp), color};
              // Label at the series end, unless a mark circles that point: then slide it back along the line.
              const endMarked = (visual.marks ?? []).some((m) => (m.series ?? 0) === k && (m.at === -1 || m.at === s.points.length - 1));
              const end = pts[endMarked ? Math.max(0, pts.length - 4) : pts.length - 1];
              return (
                <g key={k}>
                  <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - sp} stroke={color} strokeWidth={11} fill="none" strokeLinecap="round" />
                  {s.label && (() => {
                    const nearEdge = end.x > R - 200;
                    return (
                      <MarkerText id={`${id}s${k}`} text={s.label} x={nearEdge ? end.x - 18 : end.x + 18} y={end.y + (k ? 50 : -44)}
                        size={36} progress={prog(t, P.series[k].label)} color={color} maxChars={18} anchor={nearEdge ? 'end' : 'start'} halo />
                    );
                  })()}
                </g>
              );
            })}
            {(visual.marks ?? []).map((m, j) => {
              const s = visual.series[m.series ?? 0];
              const idx = m.at < 0 ? s.points.length + m.at : m.at;
              const c = pt(idx, s.points[idx]);
              const ring = prog(t, P.marks[j].ring);
              const rd = `M${c.x + 38},${c.y} a38,38 0 1,1 -1,-6`;
              if (pen && ring > 0 && ring < 1) pen.pt = {...pathPoint(rd, ring), color: '#e63946'};
              const above = c.y - T > B - c.y; // more room above the point than below
              const ly = m.pos ? B - (B - T) * m.pos[1] : above ? Math.max(T - 10, c.y - 90) : Math.min(B - 40, c.y + 92);
              const lx = m.pos ? L + (R - L) * m.pos[0] : null;
              return (
                <g key={j}>
                  <path d={rd} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} stroke="#e63946" strokeWidth={7} fill="none" strokeLinecap="round" />
                  <MarkerText pen={pen} id={`${id}m${j}`} text={m.label}
                    // near the right edge: right-align so the label sits above ITS point, not over earlier bumps
                    x={lx ?? (c.x > R - 170 ? Math.min(c.x + 50, R + 60) : Math.max(L + 170, c.x))} anchor={lx !== null || c.x <= R - 170 ? 'middle' : 'end'}
                    y={ly} size={40} progress={prog(t, P.marks[j].label)} color={INK} maxChars={18} halo />
                </g>
              );
            })}
          </g>
        );
      }
      default:
        return null;
    }
  })();
  return <g opacity={out}>{body}</g>;
};

/** Sound design for a visual, read from the SAME plan as the drawing: [frame offset, sfx name, volume]. */
export const sfxFor = (visual: Visual | undefined, dur: number, words: CueWord[] = []): [number, string, number][] => {
  if (!visual || visual.type === 'keep') return [];
  const P = plan(visual, dur, words) as Record<string, any>;
  const at = (w: W) => Math.round(w[0]);
  const base: [number, string, number][] = [[Math.max(0, dur - 6), 'whoosh', 0.18]]; // erase swish
  switch (visual.type) {
    case 'title':
      return [[0, 'swoosh_up', 0.5], [at(P.under), 'pop', 0.45], ...base];
    case 'icon':
      return [[0, 'pencil', 0.25], [Math.round(P.draw[1]), 'pop', 0.5], [at(P.label), 'pencil', 0.2], ...base];
    case 'stat':
      return [[at(P.count), 'tick', 0.4], [Math.round(P.count[1]), 'ding', 0.35], ...base];
    case 'compare':
      return [[0, 'pencil', 0.25], [at(P.vs), 'boing', 0.35], [at(P.rd), 'pencil', 0.25], ...base];
    case 'list':
      return [...P.items.map((w: {check: W}) => [at(w.check), 'click', 0.6] as [number, string, number]), ...base];
    case 'myth':
      return [[0, 'pencil', 0.2], [at(P.strike), 'wrong', 0.35], ...base];
    case 'icons':
      return [...P.icons.map((w: W) => [Math.round(w[1]) - 2, 'pop', 0.4] as [number, string, number]), ...base];
    case 'curve':
      return [
        ...(visual.title ? [[0, 'swoosh_up', 0.45] as [number, string, number]] : []),
        [at(P.axes), 'pencil', 0.25],
        ...P.series.map((s: {draw: W}) => [at(s.draw), 'pencil', 0.3] as [number, string, number]),
        ...P.marks.map((m: {ring: W}) => [Math.round(m.ring[1]), 'pop', 0.45] as [number, string, number]),
        ...base,
      ];
    default:
      return base;
  }
};
