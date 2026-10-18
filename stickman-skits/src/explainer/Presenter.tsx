import React from 'react';
import {Img, interpolate, spring, staticFile} from 'remotion';
import {findPhrase, norm} from './cues';
import {easeInOut, easeOut} from './style';
import type {Beat} from './types';
import BANK from './tinker-bank.json';
import VANCE from './vance-bank.json';

// The Tinkerer as the PRESENTER (scroll-stopper hook / outro): big, centred, talking straight to the viewer.
// Frames come from the aligned expression bank (scripts/tinkerbank.py): every pose is an edit of one base image, so
// swapping poses is a clean cross-fade in place. Talking = swap the pose's mouth-only "open" frame on loud audio frames;
// blinking = the eyes-only "blink" frame. Beat field: presenter: "happy" | [{expr, cue}] ; the board is hidden meanwhile.

type Pose = {tags: string[]; face?: number[]; frames: {closed: string; open?: string; blink?: string}};
// Hosts (all banks are aligned 768×1024 canvases). headTop/headBottom/feetY are canvas pixels, used for shot framing.
export type HostId = 'tinker' | 'vance';
export const HOSTS: Record<HostId, {poses: Record<string, Pose>; feetY: number; headTop: number; headBottom: number; headHalfW: number}> = {
  tinker: {poses: (BANK as {poses: Record<string, Pose>}).poses, feetY: 985, headTop: 85, headBottom: 335, headHalfW: 150},
  // Sterling Vance ("The great pivot", 2026-10-11): realistic proportions, small head
  vance: {poses: ((VANCE as unknown) as {poses: Record<string, Pose>}).poses, feetY: 1004, headTop: 28, headBottom: 195, headHalfW: 80},
};
const POSES = HOSTS.tinker.poses;
const CANVAS = {w: 768, h: 1024};
const FEET_Y = 985; // where his feet sit on the bank canvas
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export type PresenterMode = 'full' | 'side' | 'compact'; // side = full-size but shifted left so a hook scene can play beside him
export type PresenterWindow = {
  from: number; until: number; key: string; entersFromBoard: boolean; exitsToBoard: boolean;
  seq: {expr: string; at: number}[];
  modes: {mode: PresenterMode; at: number}[]; // full = presenter (hook/outro); compact = corner narrator reacting to the board
};

/** Presenter windows: consecutive beats with `presenter` (full) or `react` (compact). Expressions start at their cue words. */
export const presenterSchedule = (beats: Beat[], fps: number, total: number): PresenterWindow[] => {
  const out: PresenterWindow[] = [];
  let cur: PresenterWindow | null = null;
  beats.forEach((b, i) => {
    const full = b.presenter && b.presenter !== 'none' ? b.presenter : null;
    const p = full ?? b.react ?? null;
    const start = Math.round(b.start * fps);
    if (!p) {
      if (cur) {
        cur.until = start;
        cur.exitsToBoard = true;
        out.push(cur);
        cur = null;
      }
      return;
    }
    if (!cur) cur = {from: start, until: total, seq: [], modes: [], key: `p${i}`, entersFromBoard: i > 0, exitsToBoard: false};
    // side = full size but shifted left while a hook scene plays beside him (stays side while his art window continues)
    const last = cur.modes[cur.modes.length - 1]?.mode;
    const keepsArt = !b.art?.length && b.visual?.type === 'keep' && last === 'side';
    cur.modes.push({mode: full ? (b.art?.length || keepsArt ? 'side' : 'full') : 'compact', at: start});
    const words = b.words.map((w) => ({t: norm(w.w), f0: w.start * fps - start, f1: w.end * fps - start}));
    const list = typeof p === 'string' ? [{expr: p}] : p;
    list.forEach((e) => {
      const c = e.cue ? findPhrase(words, e.cue) : null;
      cur!.seq.push({expr: e.expr, at: start + (c ? Math.max(0, Math.round(c.f0) - 3) : 0)});
    });
  });
  if (cur) out.push(cur);
  for (const w of out) w.seq.sort((a, b) => a.at - b.at);
  return out;
};

// Where he stands in each mode (frame pixels, 1080×1920). Compact: lower-left corner on the ground line, clear of the captions.
export const PLACE: Record<PresenterMode, {height: number; cx: number; feetY: number}> = {
  // feet on the paper's ground line (y 1400) so the caption band below (1425–1515) never covers them (layout critic)
  full: {height: 1120, cx: 510, feetY: 1405},
  side: {height: 900, cx: 280, feetY: 1405},
  compact: {height: 600, cx: 190, feetY: 1405},
};

/** 0 = full, 1 = compact at this frame (spring between modes) — the board uses it to make room. */
/** Placement at this frame: springs between full / side / compact. */
export const placementAt = (win: PresenterWindow, frame: number, fps: number) => {
  let cur = PLACE[win.modes[0]?.mode ?? 'full'];
  for (let i = 1; i < win.modes.length; i++) {
    const m = win.modes[i];
    if (frame < m.at) break;
    const a = PLACE[win.modes[i - 1].mode];
    const b = PLACE[m.mode];
    const sp = spring({frame: frame - m.at, fps, config: {damping: 14, stiffness: 110, mass: 0.9}});
    cur = {height: a.height + (b.height - a.height) * sp, cx: a.cx + (b.cx - a.cx) * sp, feetY: a.feetY + (b.feetY - a.feetY) * sp};
  }
  return cur;
};

export const compactness = (win: PresenterWindow | undefined, frame: number, fps: number): number => {
  if (!win) return 0;
  let k = win.modes[0]?.mode === 'compact' ? 1 : 0;
  for (let i = 1; i < win.modes.length; i++) {
    const m = win.modes[i];
    if (frame < m.at) break;
    const target = m.mode === 'compact' ? 1 : 0;
    const prev = win.modes[i - 1].mode === 'compact' ? 1 : 0;
    const sp = spring({frame: frame - m.at, fps, config: {damping: 14, stiffness: 110, mass: 0.9}});
    k = prev + (target - prev) * sp;
  }
  return k;
};

const poseOf = (expr: string, host: HostId) => {
  const poses = HOSTS[host].poses;
  return poses[expr] ?? poses.idle ?? POSES.idle;
};
const frameFor = (expr: string, kind: string, host: HostId = 'tinker') => {
  const p = poseOf(expr, host) as Pose & {frames: Record<string, string | undefined>};
  return p.frames[kind] ?? p.frames.closed;
};

// Head layer (Vance): the head is cut from each pose image along a box above the chin and moved on its own (nods, tilts,
// drift) around a neck pivot, while the body layer has the same box cut out. Canvas px; face = pose's face centre.
// owner (2026-10-12): the separate head layer showed a visible cut at the neck — off for every host
const HEAD_LAYER: Partial<Record<HostId, {halfW: number; chin: number}>> = {};
const svgMask = (x0: number, y0: number, x1: number, y1: number, hole: boolean) => {
  const d = hole ? `M0,0H768V1024H0Z M${x0},${y0}H${x1}V${y1}H${x0}Z` : `M${x0},${y0}H${x1}V${y1}H${x0}Z`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 768 1024' preserveAspectRatio='none'><path fill='white' fill-rule='evenodd' d='${d}'/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
};

export type Motion = {dx: number; dy: number; rot: number; sx: number; sy: number};
export const Presenter: React.FC<{win: PresenterWindow; frame: number; fps: number; mouth: number[]; place?: {height: number; cx: number; feetY: number};
  motion?: Motion; host?: HostId; visemes?: string | null; walk?: {expr: string; flip: boolean; bob: number} | null}> = ({
  win, frame, fps, mouth, place, motion, host = 'tinker', visemes, walk}) => {
  const FEET = HOSTS[host].feetY;
  const {height, cx, feetY} = place ?? placementAt(win, frame, fps);
  const k = height / CANVAS.h;
  const w = CANVAS.w * k;
  const t = frame - win.from;
  const len = win.until - win.from;
  let i = win.seq.findIndex((s, j) => frame >= s.at && (j === win.seq.length - 1 || frame < win.seq[j + 1].at));
  if (i < 0) i = 0;
  let cur = win.seq[i]?.expr ?? 'idle';
  const prev = i > 0 ? win.seq[i - 1].expr : null;
  const since = frame - (win.seq[i]?.at ?? win.from);
  const next = win.seq[i + 1];
  const toNext = next ? next.at - frame : 99;
  // IN-BETWEEN: on the way into a gesture that has a mid-motion frame, show it for the last 3 frames before the swap
  const midName = next ? `${next.expr}_mid` : '';
  const useMid = toNext > 0 && toNext <= 3 && !!HOSTS[host].poses[midName];
  if (useMid) cur = midName;
  // HARVESTED SWEEP (frames pulled from an animated clip, aligned to the bank canvas): when a gesture with a sweep is next,
  // play the sweep's frames over the last 10 frames before the swap, so the arm travels the whole path.
  const SWEEPS: Partial<Record<HostId, Record<string, number>>> = {vance: {point: 15}};
  const sweepN = next ? SWEEPS[host]?.[next.expr] : undefined;
  const sweepT = sweepN && toNext > 0 && toNext <= 10 ? 10 - toNext : -1;
  const sweepSrc = sweepN && sweepT >= 0 ? `assets/${host}/sweep-${next!.expr}/al${String(Math.min(sweepN, 1 + Math.round((sweepT / 9) * (sweepN - 1)))).padStart(2, '0')}.png` : null;
  // mirrored poses: '<name>left' uses '<name>right' flipped (e.g. turnleft); walking overrides the pose
  let flip = false;
  if (cur.endsWith('left') && !HOSTS[host].poses[cur] && HOSTS[host].poses[cur.replace(/left$/, 'right')]) {
    cur = cur.replace(/left$/, 'right');
    flip = true;
  }
  if (walk) {
    cur = walk.expr;
    flip = walk.flip;
  }
  // SNAP swap hidden under a squash (anticipation → overshoot → settle)
  const antic = !useMid && toNext > 0 && toNext <= 3 ? (4 - toNext) / 3 : 0;
  const settle = prev ? 1 - spring({frame: since, fps, config: {damping: 8, stiffness: 190, mass: 0.6}}) : 0;
  const pop = 1 + 0.06 * settle - 0.05 * antic;
  const flick = (i % 2 ? 3 : -3) * settle;
  // mouth: Rhubarb viseme (A–H, X) per frame when the host has mouth shapes; else loudness open/closed
  const m = (f: number) => mouth[Math.max(0, Math.min(mouth.length - 1, f))] ?? 0;
  const talking = (m(frame - 1) + m(frame) + m(frame + 1)) / 3 > 0.2;
  // G (F/V) and H (L) generated poorly (odd lip / tongue out): they borrow the nearest good shape
  const VMAP: Record<string, string> = {G: 'B', H: 'C'};
  const raw = visemes ? visemes[Math.min(visemes.length - 1, frame)] ?? 'X' : null;
  const vis = raw ? VMAP[raw] ?? raw : null;
  const quiet = vis ? vis === 'X' || vis === 'A' : !talking;
  const blink = quiet && frame > 12 && (frame % 100 < 3 || (frame + 41) % 229 < 3); // never on the thumbnail frame
  const kindFor = (expr: string) => {
    const fr = (poseOf(expr, host) as Pose & {frames: Record<string, string | undefined>}).frames;
    if (vis && vis !== 'X' && vis !== 'A' && fr[`v${vis}`]) return `v${vis}`;
    if (vis) return vis === 'X' || vis === 'A' ? (blink ? 'blink' : 'closed') : 'open';
    return talking ? 'open' : blink ? 'blink' : 'closed';
  };
  const enter = win.entersFromBoard ? spring({frame: t, fps, config: {damping: 12, stiffness: 120, mass: 0.8}}) : 1;
  const exit = win.exitsToBoard ? easeInOut(k01(t, len - 12, len)) : 0;
  const loud = (m(frame) + m(frame - 1) + m(frame - 2)) / 3;
  const bob = -Math.max(0, loud - 0.15) * 26;
  const m0 = motion ?? {dx: 0, dy: 0, rot: 0, sx: 1, sy: 1};
  const dy = (1 - enter) * 420 + exit * 520 + bob + m0.dy;
  const op = Math.min(1, enter * 1.4) * (1 - exit * 0.9);
  const sec = frame / fps;
  const breathe = 1 + Math.sin(sec * Math.PI * 0.5) * 0.006;
  const sway = Math.sin(sec * 1.2) * 0.5;
  // BODY (natural standing physics): slow weight shift hip-to-hip, visible breathing, and a lean into each gesture
  const shift = Math.sin(sec * 0.55);
  const hipX = 7 * shift;
  const shiftRot = 0.7 * shift;
  const chest = 1 + 0.011 * Math.sin(sec * Math.PI * 0.42);
  const GESTURE = /^(point|presentup|count|wave|thumbsup|money|explain|stop|phoneshow|watchcheck|adjust)/;
  const leanAt = (f: number) => {
    const sinceF = f - (win.seq[i]?.at ?? win.from);
    if (!prev || sinceF < 0 || !GESTURE.test(win.seq[i]?.expr ?? '')) return 0;
    return 1.6 * Math.exp(-sinceF / 18) * Math.min(1, sinceF / 4); // leans in, then relaxes
  };
  const lean = walk ? 0 : leanAt(frame);
  const bodyRot = sway + flick + shiftRot - lean;
  // the head follows the body with a short lag (secondary motion), so it settles AFTER the body moves
  const bodyRotLag = Math.sin((sec - 0.17) * 1.2) * 0.5 + 0.7 * Math.sin((sec - 0.17) * 0.55) - leanAt(frame - 5);
  // HEAD motion: a nod on every other word onset, slow drift, and a little lag against the body's flick
  let nod = 0;
  let onsets = 0;
  for (let f = frame; f > frame - 14 && f > 0; f--) {
    if (m(f) > 0.25 && m(f - 1) <= 0.25) {
      onsets++;
      if (onsets === 1 && Math.floor(f / 7) % 2 === 0) nod = Math.exp(-(frame - f) / 6) * Math.min(1, (frame - f + 1) / 3);
    }
  }
  const headRot = 1.1 * Math.sin(sec * 0.9) + 0.5 * Math.sin(sec * 2.3 + 1) - 0.6 * flick + 2.2 * nod + 0.8 * (bodyRotLag - bodyRot) - 0.5 * shiftRot;
  const headDy = 3.5 * nod;
  const HL = HEAD_LAYER[host];
  const layer = (expr: string, o: number, extra: React.CSSProperties = {}) => {
    const src = staticFile(`assets/${frameFor(expr, kindFor(expr), host)}`);
    const base: React.CSSProperties = {position: 'absolute', inset: 0, width: w, height: CANVAS.h * k, opacity: o, ...extra};
    if (!HL) return <Img key={`${expr}-${kindFor(expr)}`} src={src} style={base} />;
    const [fx, fy] = ((poseOf(expr, host) as Pose & {face?: number[]}).face ?? [402, 126]);
    const box = [fx - HL.halfW, 0, fx + HL.halfW, fy + HL.chin] as const;
    const maskB = svgMask(...box, true);
    const maskH = svgMask(...box, false);
    const mk = (mask: string): React.CSSProperties => ({WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: '100% 100%', maskSize: '100% 100%'});
    return (
      <React.Fragment key={`${expr}-${kindFor(expr)}`}>
        <Img src={src} style={{...base, ...mk(maskB)}} />
        <Img src={src} style={{...base, ...mk(maskH), transform: `translateY(${headDy * k}px) rotate(${headRot}deg)`,
          transformOrigin: `${(fx / CANVAS.w) * 100}% ${((fy + HL.chin - 6) / CANVAS.h) * 100}%`}} />
      </React.Fragment>
    );
  };
  // SMEAR: for 3 frames after a swap the old pose fades out blurred under the new one (reads as motion, not a ghost)
  const smear = prev && !useMid && since >= 0 && since < 3 ? 1 - since / 3 : 0;
  return (
    <div style={{position: 'absolute', left: cx - w / 2 + m0.dx + (walk ? 0 : hipX * k), top: feetY - FEET * k + dy - (walk?.bob ?? 0) * k, width: w, height: CANVAS.h * k, opacity: op,
      transform: `rotate(${bodyRot + m0.rot}deg) scale(${(flip ? -1 : 1) * breathe * pop * m0.sx}, ${(breathe / pop) * m0.sy * chest})`, transformOrigin: `50% ${(FEET / CANVAS.h) * 100}%`}}>
      {smear > 0 && prev && layer(prev, 0.5 * smear, {filter: `blur(${3 * smear}px)`})}
      {sweepSrc
        ? <Img src={staticFile(sweepSrc)} style={{position: 'absolute', inset: 0, width: w, height: CANVAS.h * k}} />
        : layer(cur, 1, smear > 0 ? {filter: `blur(${1.6 * smear}px)`} : {})}
    </div>
  );
};

/** For the toss hand-off: the marker flies up out of his hand as the presenter leaves. */
export const TossMarker: React.FC<{win: PresenterWindow; frame: number; fps?: number}> = ({win, frame, fps = 30}) => {
  const cx = placementAt(win, frame, fps).cx;
  const tossAt = win.seq.find((s) => s.expr === 'toss')?.at;
  if (tossAt === undefined || frame < tossAt) return null;
  const p = easeOut(k01(frame, tossAt, tossAt + 22));
  const y = 760 - p * 900;
  const rot = p * 540;
  return (
    <Img src={staticFile('assets/marker.png')}
      style={{position: 'absolute', left: cx + 120 - 60, top: y, width: 120, height: 115, transform: `rotate(${rot}deg)`, opacity: 1 - k01(frame, tossAt + 16, tossAt + 22)}} />
  );
};
