import React from 'react';
import {interpolate} from 'remotion';
import {EASE} from '../rig/animate';
import {Burst, Eraser, eraseState, Highlighter, landScale} from './fx';
import {findAny, findPhrase, writeWindow, type CueWord} from './cues';
import {Doodle} from './doodles';
import {MARKER_FONT} from './fonts';
import {pathPoint, type PenRef} from './pen';
import {BOARD} from './Room';
import type {Visual} from './types';
import {easeInOut, easeOut, useBoardStyle} from './style';

/** Vertical 9:16 renders set this: visuals then stack top-to-bottom with bigger doodles and text. */
export const PortraitCtx = React.createContext(false);
// portrait board: same width, ~1300 units tall around CY (the frame maps it into the Shorts safe zone)
const PORTRAIT_BOARD = {x: BOARD.x, y: BOARD.y + BOARD.h / 2 - 650, w: BOARD.w, h: 1300};

export const CX = BOARD.x + BOARD.w / 2;
export const CY = BOARD.y + BOARD.h / 2;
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
  const soft = useBoardStyle() === 'smooth';
  const lines = wrap(text, maxChars);
  const lh = size * 1.15;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  return (
    <g>
      {lines.map((line, i) => {
        // each line reveals in turn
        const raw = Math.min(1, Math.max(0, progress * lines.length - i));
        const lp = soft ? easeInOut(raw) : raw;
        const width = line.length * size * 0.62;
        const left = (anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2) - 20;
        if (pen && lp > 0 && lp < 1) {
          // pen rides the reveal edge with a little up/down handwriting motion
          pen.pt = {x: left + (width + 40) * lp, y: y0 + i * lh + Math.sin(lp * 46) * size * (soft ? 0.07 : 0.16), color};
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
      const count: W = [Math.max(0, land - 24), land];
      // If the number is said late, write the label first so the board is never blank while we wait.
      const label: W = count[0] > 20 ? [0, 16] : [land + 4, land + 24];
      return {count, label};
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
      // poll tick: the marker checks one box after every option is written (keeps the ending moving)
      const last = items.length ? items[items.length - 1].text[1] : lead;
      const tick0 = Math.max(lead, Math.min(last + 10, dur - 60)); // hold the ticked box ≥2 s before the end
      return {title: [0, 16] as W, items, tick: [tick0, tick0 + 10] as W};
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
    case 'bars': {
      const title: W = visual.title ? [0, 18] : [0, 0];
      const axis: W = [title[1], title[1] + 10];
      let prev = axis[1];
      const bars = visual.bars.map((b) => {
        const c = b.cue ? findPhrase(words, b.cue) : null;
        const start = c ? Math.max(prev, c.f0 - 4) : prev + 4;
        const grow: W = [start, start + 16];
        prev = grow[1];
        return {grow, label: [start, start + 14] as W};
      });
      return {title, axis, bars};
    }
    case 'curve': {
      // No title → the axes start drawing on frame 0 (an opening visual must never show an empty board).
      const title: W = visual.title ? [0, 18] : [0, 0];
      const axes: W = [title[1], title[1] + 12];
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
export const BoardVisual: React.FC<{visual: Visual; t: number; dur: number; id: string; pen?: PenRef; words?: CueWord[]; eraseAt?: number}> = ({
  visual,
  t,
  dur,
  eraseAt,
  id,
  pen,
  words = [],
}) => {
  const P = React.useMemo(() => plan(visual, dur, words), [visual, dur, words]) as Record<string, any>;
  const portrait = React.useContext(PortraitCtx);
  // erase: a felt eraser wipes the board left → right in the last 9 frames (instead of a fade)
  const er = eraseState(t, eraseAt ?? dur, portrait ? PORTRAIT_BOARD : BOARD); // eraseAt: a shelved visual erases only when its phase is wiped
  const isSmooth = useBoardStyle() === 'smooth';
  // smooth: settle gently into place (no overshoot), no bounce on landing
  const pop = isSmooth ? interpolate(t, [0, 16], [0.94, 1], {...clamp, easing: easeOut}) : interpolate(t, [0, 10], [0.6, 1], {...clamp, easing: EASE.pop});
  const POP = isSmooth ? easeOut : EASE.pop;
  const land = (tt: number, at: number) => (isSmooth ? 1 : landScale(tt, at));
  const body = (() => {
    switch (visual.type) {
      case 'title': {
        const p = prog(t, P.text);
        const u = prog(t, P.under);
        const len = Math.min(Math.min(visual.text.length, 18) * 82 * 0.62, BOARD.w - 160) / 2;
        const ud = `M${CX - len},${CY + 64} q${len},18 ${len * 2},-6`;
        if (pen && u > 0 && u < 1) pen.pt = {...pathPoint(ud, u), color: '#1d7ed6'};
        const ls = land(t, P.under[1]);
        const subW = Math.min((visual.sub ?? '').length * 44 * 0.62 + 40, BOARD.w - 80);
        return (
          <g>
            <g transform={`translate(${CX},${CY}) scale(${ls}) translate(${-CX},${-CY})`}>
              <MarkerText pen={pen} id={id} text={visual.text} x={CX} y={CY - 40} size={portrait ? 140 : 82} progress={p} color="#e63946" maxChars={portrait ? 10 : 18} />
              <path d={ud} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - u} stroke="#1d7ed6" strokeWidth={10} fill="none" strokeLinecap="round" />
            </g>
            <Burst x={CX + len} y={CY + 58} t={t} at={P.under[1]} r={60} seed={0.4} />
            {visual.sub && <Highlighter x={CX - subW / 2} y={CY + 108} w={subW} h={46} progress={prog(t, P.sub)} />}
            {visual.sub && <MarkerText pen={pen} id={`${id}s`} text={visual.sub} x={CX} y={CY + 130} size={portrait ? 66 : 44} progress={prog(t, P.sub)} maxChars={portrait ? 20 : 34} />}
          </g>
        );
      }
      case 'icon': {
        // portrait: a much bigger doodle with the label stacked under it
        const iy = portrait ? CY - 140 : CY - 50;
        const isz = portrait ? 2.7 : 1.7;
        return (
          <g>
            <g transform={`translate(${CX},${iy}) scale(${pop * land(t, P.draw[1])}) translate(${-CX},${-iy})`}>
              <Doodle pen={pen} name={visual.icon} progress={prog(t, P.draw)} x={CX} y={iy} size={isz} />
            </g>
            <Burst x={CX} y={iy} t={t} at={P.draw[1]} r={portrait ? 280 : 175} seed={1.1} />
            {visual.label && <MarkerText pen={pen} id={id} text={visual.label} x={CX} y={portrait ? CY + 260 : CY + 205} size={portrait ? 110 : 54} progress={prog(t, P.label)} maxChars={portrait ? 15 : 30} />}
          </g>
        );
      }
      case 'stat': {
        const m = visual.value.match(/^([^\d]*)([\d.,]+)(.*)$/);
        const target = m ? parseFloat(m[2].replace(/,/g, '')) : 0;
        const k = prog(t, P.count, EASE.out);
        const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
        const shown = m ? `${m[1]}${(target * k).toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals})}${m[3]}` : visual.value;
        const land = P.count[1];
        const bounce = interpolate(t, [land, land + 6, land + 12], [1, 1.15, 1], clamp);
        const appear = interpolate(t, [P.count[0], P.count[0] + 8], [0.6, 1], {...clamp, easing: POP});
        return (
          <g>
            <g opacity={t >= P.count[0] ? 1 : 0} transform={`translate(${CX},${CY - 60}) scale(${appear * bounce})`}>
              <text textAnchor="middle" y={portrait ? 100 : 60} fontFamily={MARKER_FONT} fontSize={portrait ? 360 : 220} fill="#1d7ed6">
                {shown}
              </text>
            </g>
            <Burst x={CX} y={CY - 70} t={t} at={land} r={Math.max(260, String(shown).length * 72)} seed={0.2} />
            <MarkerText pen={pen} id={id} text={visual.label} x={CX} y={portrait ? CY + 250 : CY + 170} size={portrait ? 84 : 52} progress={prog(t, P.label)} maxChars={portrait ? 18 : 32} />
          </g>
        );
      }
      case 'compare': {
        // portrait: left on top, right below, VS between
        const lx = portrait ? CX : CX - 270;
        const rx = portrait ? CX : CX + 270;
        const ly = portrait ? CY - 470 : CY - 60;
        const ry = portrait ? CY + 250 : CY - 60;
        const lab = portrait ? 295 : 245; // below the doodle's lowest hook/tail (hookBrain reaches ~1.2× its box) // label offset below its doodle
        const vy = portrait ? CY - 20 : CY;
        const vs = prog(t, P.vs, POP);
        return (
          <g>
            <Doodle pen={pen} name={visual.left.icon} progress={prog(t, P.ld)} x={lx} y={ly} size={portrait ? 2.2 : 1.6} />
            <MarkerText pen={pen} id={`${id}l`} text={visual.left.label} x={lx} y={ly + lab} size={portrait ? 92 : 54} progress={prog(t, P.ll)} maxChars={portrait ? 20 : 16} />
            <text x={CX} y={vy} textAnchor="middle" fontFamily={MARKER_FONT} fontSize={90} fill="#e63946" transform={`translate(${CX},${vy - 20}) scale(${vs}) translate(${-CX},${-(vy - 20)})`}>
              VS
            </text>
            <Burst x={CX} y={vy - 40} t={t} at={P.vs[1]} r={70} seed={2.2} />
            <Doodle pen={pen} name={visual.right.icon} progress={prog(t, P.rd)} x={rx} y={ry} size={portrait ? 2.2 : 1.6} />
            <MarkerText pen={pen} id={`${id}r`} text={visual.right.label} x={rx} y={ry + lab} size={portrait ? 92 : 54} progress={prog(t, P.rl)} maxChars={portrait ? 20 : 16} />
          </g>
        );
      }
      case 'list': {
        const top = portrait ? (visual.title ? CY - 330 : CY - 420) : visual.title ? BOARD.y + 150 : BOARD.y + 110;
        const gap = portrait ? Math.min(220, 850 / visual.items.length) : Math.min(120, (BOARD.h - (top - BOARD.y) - 60) / visual.items.length);
        const lsz = portrait ? 80 : 46;
        return (
          <g>
            {visual.title && (
              <MarkerText pen={pen} id={`${id}t`} text={visual.title} x={CX} y={portrait ? CY - 480 : BOARD.y + 75} size={portrait ? 84 : 58} progress={prog(t, P.title)} color="#e63946" maxChars={portrait ? 16 : 30} />
            )}
            {visual.items.map((it, i) => {
              const w = P.items[i];
              const p = prog(t, w.check);
              if (p <= 0) return null;
              const y = top + i * gap;
              return (
                <g key={i}>
                  {visual.boxes ? (
                    <g>
                      <rect x={BOARD.x + 110 - 34} y={y - 34} width={68} height={68} rx={8} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}
                        fill="none" stroke={INK} strokeWidth={7} />
                      {visual.tick === i && <Doodle pen={pen} name="check" progress={prog(t, P.tick)} x={BOARD.x + 116} y={y - 8} size={0.5} />}
                    </g>
                  ) : (
                    <Doodle pen={pen} name="check" progress={p} x={BOARD.x + 110} y={y} size={portrait ? 0.5 : 0.38} />
                  )}
                  <Burst x={BOARD.x + 110} y={y} t={t} at={w.check[1]} r={34} seed={i} />
                  <MarkerText pen={pen} id={`${id}${i}`} text={it} x={BOARD.x + 175} y={y} size={lsz} progress={prog(t, w.text)} maxChars={portrait ? 17 : 60} anchor="start" />
                </g>
              );
            })}
          </g>
        );
      }
      case 'myth': {
        const strike = prog(t, P.strike);
        const stamp = prog(t, P.stamp, POP);
        const lines = wrap(visual.text, 22);
        const w = Math.max(...lines.map((l) => l.length)) * 64 * 0.6;
        const sd = `M${CX - w / 2 - 20},${CY - 10} L${CX + w / 2 + 20},${CY - 40}`;
        if (pen && strike > 0 && strike < 1) pen.pt = {...pathPoint(sd, strike), color: '#e63946'};
        return (
          <g>
            <MarkerText pen={pen} id={id} text={visual.text} x={CX} y={CY - 20} size={64} progress={prog(t, P.text)} maxChars={22} />
            <path d={sd} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - strike} stroke="#e63946" strokeWidth={14} strokeLinecap="round" />
            <Burst x={CX + 300} y={BOARD.y + 120} t={t} at={P.stamp[0] + 6} r={150} seed={0.7} />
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
        // portrait: a 3-icon row becomes a zig-zag column (left, right, left) so each doodle can be big
        const col = portrait && n > 1;
        const vstep = col ? Math.min(360, 1000 / n) : 0;
        const ix = (i: number) => (col ? CX + (i % 2 ? 150 : -150) * (n > 2 ? 1 : 0.8) : x0 + i * step);
        const iy = (i: number) => (col ? CY - 140 - (vstep * (n - 1)) / 2 + i * vstep : CY - 40);
        const isz = col ? Math.min(1.9, vstep / 190) : Math.min(1.4, step / 200);
        return (
          <g>
            {visual.icons.map((ic, i) => (
              <g key={i}>
                <Doodle pen={pen} name={ic} progress={prog(t, P.icons[i])} x={ix(i)} y={iy(i)} size={isz} />
                <Burst x={ix(i)} y={iy(i)} t={t} at={P.icons[i][1]} r={110} seed={i * 0.9} />
              </g>
            ))}
            {visual.caption && <MarkerText pen={pen} id={id} text={visual.caption} x={CX} y={col ? iy(n - 1) + 230 : CY + 180} size={portrait ? 100 : 52} progress={prog(t, P.caption)} maxChars={portrait ? 16 : 32} />}
          </g>
        );
      }
      case 'bars': {
        const pv = portrait;
        const base = pv ? CY + 430 : BOARD.y + BOARD.h - 105;
        const top = pv ? CY - 440 : BOARD.y + (visual.title ? 125 : 70);
        const n = visual.bars.length;
        const bw = Math.min(200, (BOARD.w - 260) / n - 60);
        const gap = (BOARD.w - 200 - n * bw) / (n + 1);
        const COLORS = ['#e63946', '#1d7ed6', '#2a9d58', '#f4a300'];
        const a = prog(t, P.axis);
        return (
          <g>
            {visual.title && <MarkerText pen={pen} id={`${id}t`} text={visual.title} x={CX} y={pv ? CY - 580 : BOARD.y + 70} size={pv ? 92 : 56} progress={prog(t, P.title)} color="#e63946" maxChars={30} />}
            <path d={`M${BOARD.x + 80},${base} L${BOARD.x + BOARD.w - 80},${base}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - a} stroke={INK} strokeWidth={7} strokeLinecap="round" />
            {/* faint top-of-scale line so short bars read honestly against the full 0–max range */}
            <path d={`M${BOARD.x + 80},${top} L${BOARD.x + BOARD.w - 80},${top}`} stroke={INK} strokeOpacity={0.25 * a} strokeWidth={4} strokeDasharray="14 14" />
            <text x={BOARD.x + 66} y={top + 12} textAnchor="end" fontFamily={MARKER_FONT} fontSize={pv ? 54 : 36} fill={INK} opacity={0.55 * a}>{visual.max}</text>
            <text x={BOARD.x + 66} y={base + 12} textAnchor="end" fontFamily={MARKER_FONT} fontSize={pv ? 54 : 36} fill={INK} opacity={0.55 * a}>0</text>
            {visual.unit && <MarkerText id={`${id}u`} text={visual.unit} x={CX} y={base + (pv ? 150 : 92)} size={pv ? 50 : 40} progress={a} maxChars={44} />}
            {visual.bars.map((b, i) => {
              const g = prog(t, P.bars[i].grow, POP);
              const x = BOARD.x + 100 + gap + i * (bw + gap);
              const h = ((base - top) * Math.max(0, Math.min(1, b.value / visual.max))) * g;
              const color = b.color ?? COLORS[i % COLORS.length];
              const done = P.bars[i].grow[1];
              const shownV = (b.value * Math.min(1, prog(t, P.bars[i].grow))).toFixed(Number.isInteger(b.value) ? 0 : 1);
              return (
                <g key={i}>
                  <path d={`M${x},${base} L${x},${base - h} L${x + bw},${base - h} L${x + bw},${base}`} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={8} strokeLinejoin="round" />
                  {g > 0 && (
                    <g transform={`translate(${x + bw / 2},${base - h - (pv ? 44 : 34)}) scale(${land(t, done)})`}>
                      <text textAnchor="middle" fontFamily={MARKER_FONT} fontSize={pv ? 110 : 64} fill={color}>{shownV}</text>
                    </g>
                  )}
                  <Burst x={x + bw / 2} y={base - h} t={t} at={done} r={60} seed={i * 1.7} />
                  <MarkerText id={`${id}b${i}`} text={b.label} x={x + bw / 2} y={base + (pv ? 66 : 44)} size={pv ? 72 : 48} progress={prog(t, P.bars[i].label)} color={color} maxChars={16} halo />
                </g>
              );
            })}
          </g>
        );
      }
      case 'curve': {
        const L = BOARD.x + 140;
        const R = BOARD.x + BOARD.w - 90;
        const pv = portrait;
        const T = pv ? CY - 400 : BOARD.y + (visual.title ? 150 : 80);
        const B = pv ? CY + 440 : BOARD.y + BOARD.h - 95;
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
              <g transform={`translate(${L - (pv ? 62 : 45)},${(T + B) / 2}) rotate(-90)`}>
                <MarkerText id={`${id}y`} text={visual.yLabel} x={0} y={0} size={pv ? 62 : 40} progress={a} maxChars={20} />
              </g>
            )}
            {visual.xLabel && <MarkerText id={`${id}x`} text={visual.xLabel} x={R - 40} y={visual.xTicks?.length ? B + 92 : B + (pv ? 72 : 48)} size={pv ? 62 : 40} progress={a} maxChars={20} />}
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
              // Series that share the same data would hide each other: draw later series a few px lower
              // (a drawing offset only; the data is unchanged and the legend names each line).
              const pts = s.points.map((v, i) => ({...pt(i, v), y: pt(i, v).y + k * 18}));
              const d = smooth(pts);
              const sp = prog(t, P.series[k].draw);
              const color = s.color ?? COLORS[k % COLORS.length];
              if (pen && sp > 0 && sp < 1) pen.pt = {...pathPoint(d, sp), color};
              // Label at the series end, unless a mark circles that point: then slide it back along the line.
              const endMarked = (visual.marks ?? []).some((m) => (m.series ?? 0) === k && (m.at === -1 || m.at === s.points.length - 1));
              const end = pts[endMarked ? Math.max(0, pts.length - 4) : pts.length - 1];
              return (
                <g key={k}>
                  <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - sp} stroke={color} strokeWidth={pv ? 15 : 11} fill="none" strokeLinecap="round" />
                  {s.label && visual.series.length > 1 && (() => {
                    // Two+ series: a legend in the top-left corner instead of end labels (end labels collided with marks).
                    const ly = T - 6 + k * (pv ? 92 : 62);
                    const lp = prog(t, P.series[k].label);
                    return (
                      <g opacity={lp > 0 ? 1 : 0}>
                        <path d={`M${L + 30},${ly} L${L + 80},${ly}`} stroke={color} strokeWidth={10} strokeLinecap="round" />
                        <MarkerText id={`${id}lg${k}`} text={s.label} x={L + 96} y={ly} size={pv ? 76 : 50} progress={lp} color={color} maxChars={24} anchor="start" halo />
                      </g>
                    );
                  })()}
                  {s.label && visual.series.length === 1 && (() => {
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
                  <Burst x={c.x} y={c.y} t={t} at={P.marks[j].ring[1]} r={52} seed={j * 1.3} />
                  {(() => {
                    const lines = wrap(m.label, 18);
                    const hw = Math.max(...lines.map((l) => l.length)) * 46 * 0.62 + 30;
                    const hx0 = lx ?? (c.x > R - 170 ? Math.min(c.x + 50, R + 60) : Math.max(L + 170, c.x));
                    const left = lx !== null || c.x <= R - 170 ? hx0 - hw / 2 : hx0 - hw;
                    const hh = lines.length * 46 * 1.15 + 6;
                    return <Highlighter x={left} y={ly - hh / 2 - 6} w={hw} h={hh} progress={prog(t, P.marks[j].label)} />;
                  })()}
                  <MarkerText pen={pen} id={`${id}m${j}`} text={m.label}
                    // near the right edge: right-align so the label sits above ITS point, not over earlier bumps
                    x={lx ?? (c.x > R - 170 ? Math.min(c.x + 50, R + 60) : Math.max(L + 170, c.x))} anchor={lx !== null || c.x <= R - 170 ? 'middle' : 'end'}
                    y={ly} size={46} progress={prog(t, P.marks[j].label)} color={INK} maxChars={18} halo />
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
  return (
    <g>
      <defs>
        <clipPath id={`${id}-erase`}>
          <rect x={er.clipX} y={BOARD.y - 200} width={BOARD.w + 600} height={BOARD.h + 400} />
        </clipPath>
      </defs>
      {isSmooth ? (
        // smooth: the board softly fades and drifts up as the next idea arrives (no eraser)
        <g opacity={1 - easeInOut(er.e)} transform={`translate(0,${-14 * er.e})`}>{body}</g>
      ) : (
        <g clipPath={er.e > 0 ? `url(#${id}-erase)` : undefined}>{body}</g>
      )}
      {!isSmooth && er.active && <Eraser x={er.edge} y={CY - 60} />}
    </g>
  );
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
    case 'bars':
      return [
        ...(visual.title ? [[0, 'swoosh_up', 0.45] as [number, string, number]] : []),
        ...P.bars.map((b: {grow: W}) => [Math.round(b.grow[1]), 'pop', 0.5] as [number, string, number]),
        ...base,
      ];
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
