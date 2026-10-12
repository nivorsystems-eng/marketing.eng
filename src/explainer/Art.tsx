import React from 'react';
import {Audio, Img, interpolate, Sequence, staticFile} from 'remotion';
import {findPhrase, norm, type CueWord} from './cues';
import {CX, CY} from './BoardVisual';
import {pathPoint, type PenRef} from './pen';
import {easeInOut, easeOut} from './style';
import type {ArtItem, Beat} from './types';
import MANIFEST from './art-manifest.json';

// Generated art (assets/gen → scripts/cutout.py → public/assets/<name>.png + <name>-ink.png).
// Every item keeps the whiteboard feel: the marker draws its INK layer along a zig-zag sweep, then the colour floods
// in under it (§8 "fills flood in as each shape closes"). Positions are board units from the board centre, like labels.

type Size = {w: number; h: number; tip?: number[]};
const SIZES = MANIFEST as Record<string, Size>;
export const artSize = (name: string): Size => SIZES[name] ?? {w: 1, h: 1};
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

/** The marker's path over an item, in item-local units: `rows` left/right passes, top to bottom. */
const sweepPath = (w: number, h: number, rows: number) => {
  const band = h / rows;
  let d = '';
  for (let r = 0; r < rows; r++) {
    const y = band * (r + 0.5);
    const [a, b] = r % 2 ? [w * 1.04, -w * 0.04] : [-w * 0.04, w * 1.04];
    d += r === 0 ? `M${a},${y} L${b},${y}` : ` L${a},${y} L${b},${y}`;
  }
  return {d, band};
};

/** CSS mask revealing the ink along the sweep (stroke dash), as a data-URI SVG. */
const sweepMask = (w: number, h: number, rows: number, p: number) => {
  const {d, band} = sweepPath(w, h, rows);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><path d='${d}' fill='none' stroke='white' stroke-width='${band * 1.35}' stroke-linecap='round' stroke-linejoin='round' pathLength='1' stroke-dasharray='1' stroke-dashoffset='${1 - p}'/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
};

export type ArtLook = {draw: number; color: number; scale: number; opacity: number; dx: number; dy: number; rot: number; pen?: {x: number; y: number}};

/** Animation state of one item at frame t (t0 = when it starts). */
export const artState = (item: Pick<ArtItem, 'reveal' | 'idle'>, w: number, h: number, t: number, t0: number, out = 1, len = 42): ArtLook => {
  const reveal = item.reveal ?? 'draw';
  const sec = t / 30;
  const idle = item.idle ?? 'float';
  const live = t >= t0 + len;
  const dy = idle === 'float' ? Math.sin(sec * 1.4) * 5 : 0;
  const rot = idle === 'sway' ? Math.sin(sec * 1.6) * 1.4 : 0;
  const pulse = idle === 'pulse' ? 1 + Math.sin(sec * 3) * 0.025 : 1;
  if (reveal === 'static') return {draw: 1, color: 1, scale: pulse, opacity: out, dx: 0, dy, rot};
  if (reveal === 'pop' || reveal === 'fade') {
    const p = easeOut(k01(t, t0, t0 + 14));
    const sc = reveal === 'pop' ? 0.75 + 0.25 * p : 1;
    return {draw: 1, color: 1, scale: sc * pulse, opacity: p * out, dx: 0, dy: live ? dy : 0, rot};
  }
  const pd = easeInOut(k01(t, t0, t0 + len * 0.72)); // ink drawn
  const pc = easeInOut(k01(t, t0 + len * 0.55, t0 + len)); // colour floods
  let pen: {x: number; y: number} | undefined;
  if (pd > 0 && pd < 1) {
    const rows = Math.max(3, Math.min(7, Math.round(h / (w * 0.22))));
    const {d} = sweepPath(w, h, rows);
    pen = pathPoint(d, pd);
  }
  return {draw: pd, color: pc, scale: pulse, opacity: out, dx: 0, dy: pc >= 1 ? dy : 0, rot, pen};
};

/** One generated asset: colour layer + ink layer (masked sweep). Rendered as HTML so <Img> waits for loading. */
const OUTLINE = ['3px 0', '-3px 0', '0 3px', '0 -3px'].map((o) => `drop-shadow(${o} 0 #1f1f1f)`).join(' ') + ' drop-shadow(0 14px 12px rgba(0,0,0,0.16))';

export const ArtImage: React.FC<{name: string; w: number; h: number; look: ArtLook; outline?: boolean}> = ({name, w, h, look, outline = false}) => {
  const rows = Math.max(3, Math.min(7, Math.round(h / (w * 0.22))));
  const box: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain'};
  return (
    <div style={{position: 'relative', width: w, height: h, opacity: look.opacity,
      transform: `translate(${look.dx}px,${look.dy}px) rotate(${look.rot}deg) scale(${look.scale})`, transformOrigin: '50% 90%'}}>
      {/* bold charcoal outline + soft contact shadow (layout critic: art read "soft" against the cream board) */}
      <Img src={staticFile(`assets/${name}.png`)} style={{...box, opacity: look.color, filter: outline ? OUTLINE : undefined}} />
      {look.color < 1 && (
        <Img src={staticFile(`assets/${name}-ink.png`)}
          style={{...box, opacity: 1 - look.color * 0.6, WebkitMaskImage: sweepMask(w, h, rows, look.draw), maskImage: sweepMask(w, h, rows, look.draw),
            WebkitMaskSize: '100% 100%', maskSize: '100% 100%'}} />
      )}
    </div>
  );
};

export type ArtWindow = {from: number; until: number; words: CueWord[]; items: ArtItem[]; key: string};

/** Beat-level art (beat.art): on the board from its beat until the next new visual, like labels. */
export const artSchedule = (beats: Beat[], fps: number, total: number): ArtWindow[] => {
  const starts = beats.map((b) => Math.round(b.start * fps));
  const all = beats.flatMap((b) => b.words);
  const out: ArtWindow[] = [];
  beats.forEach((b, i) => {
    if (!b.art?.length) return;
    let j = i + 1;
    while (j < beats.length && (!beats[j].visual || beats[j].visual!.type === 'keep') && !beats[j].art) j++;
    const from = starts[i];
    const until = j < beats.length ? starts[j] : total;
    const words = all
      .filter((w) => w.start * fps >= from - 2 && w.start * fps < until)
      .map((w) => ({t: norm(w.w), f0: w.start * fps - from, f1: w.end * fps - from}));
    out.push({from, until, words, items: b.art, key: `a${i}`});
  });
  return out;
};

/** Frame (relative to the window) at which item i starts drawing: its cue word, else staggered; never before notBefore. */
export const artItemStart = (win: ArtWindow, it: ArtItem, i: number, notBefore = 0) => {
  if (it.reveal === 'static') return 0;
  const c = it.cue ? findPhrase(win.words, it.cue) : null;
  // one marker at a time: nothing on the board draws while the host is still being drawn (notBefore, absolute frame)
  return Math.max(c ? Math.max(0, c.f0 - 6) : 4 + i * 26, notBefore - win.from + i * 10);
};

const PENS = ['pencil', 'pencil2', 'pencil3'];

/** Marker-on-whiteboard sound for every item that the marker draws (owner blueprint: scratch SFX timed to strokes). */
export const ArtSfx: React.FC<{wins: ArtWindow[]; notBefore?: number}> = ({wins, notBefore = 0}) => (
  <>
    {wins.flatMap((w) =>
      w.items.map((it, i) =>
        it.reveal === 'static' ? null : (it.reveal ?? 'draw') === 'draw' ? (
          // two different marker strokes back to back cover the ~1 s draw; variants rotate so no two drawings sound alike
          [0, 14].map((d, j) => (
            <Sequence key={`${w.key}-${i}-${j}`} from={w.from + artItemStart(w, it, i, notBefore) + d} durationInFrames={40} layout="none">
              <Audio src={staticFile(`sfx/${PENS[(i * 2 + j + w.from) % PENS.length]}.wav`)} volume={0.55 - j * 0.12} />
            </Sequence>
          ))
        ) : (
          <Sequence key={`${w.key}-${i}`} from={w.from + artItemStart(w, it, i, notBefore)} durationInFrames={30} layout="none">
            <Audio src={staticFile('sfx/pop.wav')} volume={0.3} />
          </Sequence>
        ),
      ),
    )}
  </>
);

/** All art of one window, in board units (inside the board group). Pushes the marker pen while drawing. */
export const ArtWindowView: React.FC<{win: ArtWindow; frame: number; pen: PenRef; last: boolean; notBefore?: number}> = ({win, frame, pen, last, notBefore = 0}) => {
  const t = frame - win.from;
  const len = win.until - win.from;
  const out = last ? 1 : 1 - easeInOut(k01(t, len - 9, len));
  return (
    <g>
      {win.items.map((it, i) => {
        const s = artSize(it.src);
        const w = it.w;
        const h = (w * s.h) / s.w;
        const t0 = artItemStart(win, it, i, notBefore);
        const look = artState(it, w, h, t, t0, out);
        if (t < t0) return null;
        const x = CX + it.x - w / 2;
        const y = CY + it.y - h / 2;
        if (look.pen) pen.pt = {x: x + look.pen.x, y: y + look.pen.y, color: '#2b2b2b'};
        return (
          <foreignObject key={i} x={x - 20} y={y - 20} width={w + 40} height={h + 40}>
            <div style={{padding: 20}}>
              <ArtImage name={it.src} w={w} h={h} look={look} outline />
            </div>
          </foreignObject>
        );
      })}
    </g>
  );
};

/** The generated marker pen (replaces the drawn cursor in art mode): felt tip at the pen point. */
export const MarkerPen: React.FC<{pen: PenRef; frame: number; length?: number}> = ({pen, frame, length = 330}) => {
  if (!pen.pt) return null;
  const s = artSize('marker');
  const k = length / s.w;
  const [tx, ty] = s.tip ?? [0, s.h];
  const bob = Math.sin(frame * 0.9) * 2; // the hand's small up-down while writing
  return (
    <foreignObject x={pen.pt.x - tx * k} y={pen.pt.y - ty * k + bob} width={s.w * k} height={s.h * k} style={{overflow: 'visible'}}>
      <Img src={staticFile('assets/marker.png')} style={{width: s.w * k, height: s.h * k, filter: 'drop-shadow(6px 10px 6px rgba(0,0,0,0.18))'}} />
    </foreignObject>
  );
};

/** Generated host: pose images that cross-fade; drawn on by the marker the first time he appears; gentle idle sway. */
export const ArtHost: React.FC<{pose: string; prevPose?: string; poseT: number; t: number; frame: number; x: number; ground: number; height: number; opacity: number}> = ({
  pose, prevPose, poseT, t, frame, x, ground, height, opacity,
}) => {
  const name = (p: string) => (SIZES[`host-${p}`] ? `host-${p}` : 'host-worried');
  const s = artSize(name(pose));
  const h = height;
  const w = (h * s.w) / s.h;
  const first = artState({reveal: 'draw', idle: 'none'}, w, h, t, 0, 1, 54);
  const sway = Math.sin((frame / 30) * 1.1) * 0.8;
  const cross = easeInOut(k01(poseT, 0, 10));
  const layer = (p: string, o: number) => (
    <div key={p} style={{position: 'absolute', inset: 0, opacity: o}}>
      <ArtImage name={name(p)} w={w} h={h} look={{...first, opacity: 1}} />
    </div>
  );
  return (
    <>
      <div style={{position: 'absolute', left: x - w / 2, top: ground - h, width: w, height: h, opacity,
        transform: `rotate(${sway}deg)`, transformOrigin: '50% 100%'}}>
        {prevPose && prevPose !== pose && cross < 1 ? [layer(prevPose, 1 - cross), layer(pose, cross)] : layer(pose, 1)}
      </div>
      {first.pen && (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <MarkerPen pen={{pt: {x: x - w / 2 + first.pen.x, y: ground - h + first.pen.y, color: '#2b2b2b'}}} frame={frame} length={260} />
        </svg>
      )}
    </>
  );
};
