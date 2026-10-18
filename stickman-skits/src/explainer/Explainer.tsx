import React from 'react';
import {AbsoluteFill, Audio, type CalculateMetadataFunction, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {BoardVisual, sfxFor} from './BoardVisual';
import {Captions} from './Captions';
import {Narrator} from './Narrator';
import {BOARD, Room} from './Room';
import {norm, type CueWord} from './cues';
import type {Timeline, Visual} from './types';

export type ExplainerProps = {slug: string; timeline?: Timeline};

export const FPS = 30;

/** Reads public/content/<slug>/timeline.json (written by scripts/tts.py) and sizes the video to it. */
export const calculateExplainerMetadata: CalculateMetadataFunction<ExplainerProps> = async ({props}) => {
  const res = await fetch(staticFile(`content/${props.slug}/timeline.json`));
  const timeline = (await res.json()) as Timeline;
  return {durationInFrames: Math.ceil(timeline.duration * FPS), props: {...props, timeline}};
};

export type Shown = {
  visual: Visual; from: number; dur: number; key: string; words: CueWord[];
  // persistent canvas: a 'stay' visual leaves the active spot at from+dur, then sits on shelf `slot` until `end`
  stay: boolean; end: number; slot: number; side: boolean;
};

export const SHELF_SLOTS = 3;

/** Which visual occupies the board and for how long ('keep' extends the previous one; stay/wipe build up the board). */
export const boardSchedule = (tl: Timeline, fps: number, total: number): Shown[] => {
  const out: Shown[] = [];
  let shelf: Shown[] = [];
  tl.beats.forEach((b, i) => {
    const from = Math.round(b.start * fps);
    if (b.visual && b.visual.type !== 'keep') {
      const prev = out[out.length - 1];
      if (prev) {
        prev.dur = from - prev.from;
        prev.end = from;
        if (b.wipe) {
          shelf.forEach((v) => (v.end = from)); // the eraser clears the whole board for the new phase
          shelf = [];
        } else if (prev.stay) {
          if (shelf.length >= SHELF_SLOTS) {
            const old = shelf.shift()!; // oldest drops off; the rest keep their places
            old.end = from;
          }
          const used = new Set(shelf.map((v) => v.slot));
          prev.slot = [0, 1, 2].find((k) => !used.has(k)) ?? 0;
          prev.end = total;
          shelf.push(prev);
        }
      }
      out.push({visual: b.visual, from, dur: total - from, key: `v${i}`, words: [], stay: !!b.stay, end: total, slot: -1,
        side: !b.wipe && shelf.length > 0});
    }
  });
  // narration words that fall inside each visual's window, in frames relative to its first frame
  const all = tl.beats.flatMap((b) => b.words);
  for (const v of out) {
    v.words = all
      .filter((w) => w.start * fps >= v.from - 2 && w.start * fps < v.from + v.dur)
      .map((w) => ({t: norm(w.w), f0: w.start * fps - v.from, f1: w.end * fps - v.from}));
  }
  return out;
};

export const Explainer: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const shown = React.useMemo(() => (timeline ? boardSchedule(timeline, fps, durationInFrames) : []), [timeline, fps, durationInFrames]);
  if (!timeline) return null;
  const current = shown.filter((v) => frame >= v.from && frame < v.from + v.dur);

  return (
    <AbsoluteFill>
      <Room>
        {current.map((v) => (
          <BoardVisual key={v.key} id={v.key} visual={v.visual} t={frame - v.from} dur={v.dur} words={v.words} />
        ))}
        <Narrator frame={frame} fps={fps} beats={timeline.beats} mouth={timeline.mouth} />
      </Room>
      <Captions beats={timeline.beats} centerX={BOARD.x + BOARD.w / 2} bottom={150} maxWidth={BOARD.w + 40} />

      <Soundtrack timeline={timeline} shown={shown} fps={fps} />
    </AbsoluteFill>
  );
};

/** Narration + the automatic sound design for each visual + per-beat extra sounds. */
export const Soundtrack: React.FC<{timeline: Timeline; shown: Shown[]; fps: number}> = ({timeline, shown, fps}) => (
  <>
    <Audio src={staticFile(`content/${timeline.slug}/voice.wav`)} />
    {timeline.music && <MusicBed timeline={timeline} fps={fps} />}
    {shown.flatMap((v) =>
      sfxFor(v.visual, v.dur, v.words).map(([at, name, vol], j) => (
        <Sequence key={`${v.key}-${j}`} from={v.from + at} durationInFrames={fps * 2} layout="none">
          {/* the marker sound rotates through recorded variants (no machine-gun repeats) */}
          <Audio src={staticFile(`sfx/${name === 'pencil' ? ['pencil', 'pencil2', 'pencil3'][(v.from + j) % 3] : name}.wav`)} volume={vol} />
        </Sequence>
      )),
    )}
    {timeline.beats.map((b, i) =>
      b.sfx && b.sfx !== 'none' ? (
        <Sequence key={`b${i}`} from={Math.round(b.start * fps)} durationInFrames={fps * 2} layout="none">
          <Audio src={staticFile(`sfx/${b.sfx}.wav`)} volume={0.5} />
        </Sequence>
      ) : null,
    )}
  </>
);

// Music bed levels (owner: "very soft, not overtaking, just enough to grab attention"). Linear gain:
// ~0.10 ≈ -20 dB in gaps between lines, ~0.045 ≈ -27 dB while the voice speaks.
const BED_GAP = 0.1;
const BED_UNDER_VOICE = 0.045;

/** Soft looping music: fades in, dips under every spoken word (with a smooth release), fades out at the end. */
/** lift(f) multiplies the bed (money-fantasy lifts at payday / reveal / peak; 0 = the drop before the snap-back). */
/** level: 'soft' (whiteboard explainers, owner's very-soft bed) or 'motion' (launch films / Nivora: audible bed, 0.17 under
 *  voice / 0.35 in gaps, video critic 2026-10-12). stops: absolute frames where the music cuts to silence for ~0.35 s
 *  before a pattern interrupt (Hormozi music-drop), then snaps back. */
export const MusicBed: React.FC<{timeline: Timeline; fps: number; lift?: (f: number) => number; level?: 'soft' | 'motion'; stops?: number[]}> = ({timeline, fps, lift, level = 'soft', stops = []}) => {
  const [GAP, UNDER] = level === 'motion' ? [0.35, 0.17] : [BED_GAP, BED_UNDER_VOICE];
  const total = Math.ceil(timeline.duration * fps);
  const gain = React.useMemo(() => {
    const speaking = new Float32Array(total);
    for (const b of timeline.beats)
      for (const w of b.words) {
        const a = Math.max(0, Math.floor((w.start - 0.15) * fps));
        const z = Math.min(total, Math.ceil((w.end + 0.25) * fps));
        for (let f = a; f < z; f++) speaking[f] = 1;
      }
    // smooth the on/off speech mask so the music breathes instead of pumping (~0.4 s glide)
    const g = new Float32Array(total);
    let cur = 1;
    for (let f = 0; f < total; f++) {
      cur += (speaking[f] - cur) * 0.08;
      g[f] = GAP + (UNDER - GAP) * cur;
    }
    return g;
  }, [timeline, fps, total, GAP, UNDER]);
  return (
    <Audio
      src={staticFile(`music/${timeline.music}.wav`)}
      loop
      volume={(f) => {
        const fadeIn = Math.min(1, f / (fps * 1.2));
        const fadeOut = Math.min(1, (total - f) / (fps * 1.5));
        const stop = stops.some((t) => f >= t - Math.round(fps * 0.35) && f < t) ? 0 : 1;
        return (gain[Math.min(total - 1, Math.max(0, f))] ?? GAP) * Math.max(0, Math.min(fadeIn, fadeOut)) * (lift ? lift(f) : 1) * stop;
      }}
    />
  );
};
