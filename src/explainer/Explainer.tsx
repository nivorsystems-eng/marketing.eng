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

export type Shown = {visual: Visual; from: number; dur: number; key: string; words: CueWord[]};

/** Which visual occupies the board and for how long ('keep' extends the previous one). */
export const boardSchedule = (tl: Timeline, fps: number, total: number): Shown[] => {
  const out: Shown[] = [];
  tl.beats.forEach((b, i) => {
    const from = Math.round(b.start * fps);
    if (b.visual && b.visual.type !== 'keep') {
      if (out.length) out[out.length - 1].dur = from - out[out.length - 1].from;
      out.push({visual: b.visual, from, dur: total - from, key: `v${i}`, words: []});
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
    {shown.flatMap((v) =>
      sfxFor(v.visual, v.dur, v.words).map(([at, name, vol], j) => (
        <Sequence key={`${v.key}-${j}`} from={v.from + at} durationInFrames={fps * 2} layout="none">
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} />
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
