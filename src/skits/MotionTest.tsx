import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../explainer/Captions';
import {findPhrase, norm, type CueWord} from '../explainer/cues';
import type {ExplainerProps} from '../explainer/Explainer';
import {HEADER_FONT} from '../explainer/fonts';
import {TONES} from '../explainer/Labels';
import {easeInOut, easeOut} from '../explainer/style';
import MANIFEST from '../explainer/art-manifest.json';
import type {Beat, Tone} from '../explainer/types';

// A/B test, style B: "annotated motion". One main image springs in (no fake drawing); hand-drawn VECTOR notes
// (arrows, circle, underline, check) draw themselves around it; Oswald words pop on the exact spoken word; the camera
// never stops (slow push + punch-in); whip-in / zoom-through transitions; every element lands on a sound.
// Scene = beat 1 of "The Memory Gap" a1 narration.

const INK = '#2b2b2b';
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const SCENE_BEAT = 1;
const IMG = {name: 'brain-gap', cx: 540, cy: 900, w: 780};
const sizeOf = (n: string) => (MANIFEST as Record<string, {w: number; h: number}>)[n];

/** A marker stroke that draws itself (the satisfying part of whiteboard, on real vector lines). */
const Stroke: React.FC<{d: string; t: number; at: number; dur?: number; color?: string; w?: number; head?: boolean}> = ({d, t, at, dur = 14, color = INK, w = 9, head}) => {
  const p = easeInOut(k01(t, at, at + dur));
  if (p <= 0) return null;
  return (
    <g fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      {head && p > 0.85 && <ArrowHead d={d} color={color} o={k01(t, at + dur * 0.85, at + dur)} w={w} />}
    </g>
  );
};
const ArrowHead: React.FC<{d: string; color: string; o: number; w: number}> = ({d, color, o, w}) => {
  // last segment of a "M x0,y0 Q cx,cy x1,y1" path → head along the end tangent
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const [cx, cy, x1, y1] = n.slice(-4);
  const len = Math.hypot(x1 - cx, y1 - cy) || 1;
  const ux = (x1 - cx) / len;
  const uy = (y1 - cy) / len;
  const h = 30;
  return <path d={`M${x1 - ux * h - uy * h * 0.6},${y1 - uy * h + ux * h * 0.6} L${x1},${y1} L${x1 - ux * h + uy * h * 0.6},${y1 - uy * h - ux * h * 0.6}`}
    stroke={color} strokeWidth={w} fill="none" opacity={o} strokeLinecap="round" strokeLinejoin="round" />;
};

/** A word that pops in on its cue: spring scale with overshoot + a little tilt that settles, optional highlighter swipe. */
const PopWord: React.FC<{text: string; x: number; y: number; t: number; at: number; size: number; tone?: Tone; tilt?: number; swipe?: string; fps: number}> = ({
  text, x, y, t, at, size, tone = 'ink', tilt = -3, swipe, fps,
}) => {
  if (t < at) return null;
  const s = spring({frame: t - at, fps, config: {damping: 10, stiffness: 170, mass: 0.7}});
  const w = text.length * size * 0.56;
  const sw = easeOut(k01(t, at + 4, at + 14));
  return (
    <g transform={`translate(${x},${y}) rotate(${tilt * (1 - s) * 2 + tilt * 0.3}) scale(${0.4 + 0.6 * s})`} opacity={Math.min(1, s * 1.6)}>
      {swipe && <rect x={-w / 2 - 14} y={-size * 0.62} width={(w + 28) * sw} height={size * 0.72} rx={8} fill={swipe} opacity={0.55} />}
      <text x={0} y={size * 0.33} textAnchor="middle" fontFamily={HEADER_FONT} fontWeight={700} fontSize={size} fill={TONES[tone]} letterSpacing={1}>
        {text}
      </text>
    </g>
  );
};

export const MotionTest: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  if (!timeline) return null;
  const beat: Beat = timeline.beats[SCENE_BEAT];
  const off = beat.start;
  const t = frame; // scene-relative
  const words: CueWord[] = beat.words.map((w) => ({t: norm(w.w), f0: (w.start - off) * fps, f1: (w.end - off) * fps}));
  const cue = (p: string, fallback: number) => {
    const c = findPhrase(words, p);
    return c ? Math.round(c.f0) - 2 : fallback;
  };
  const cThree = cue('three years', 70);
  const cDetail = cue('every detail', 150);
  const cPerfect = cue('perfectly', 190);
  const cProve = cue('prove you were right', 220);
  const end = durationInFrames;

  // camera: whip in from the right (0–9), slow push the whole scene, punch-in on "perfectly", zoom THROUGH the gap at the end
  const whip = easeOut(k01(t, 0, 9));
  const push = 1 + 0.05 * k01(t, 0, end);
  const punch = 1 + 0.07 * spring({frame: t - cPerfect, fps, config: {damping: 12, stiffness: 160}}) * (t >= cPerfect ? 1 : 0);
  const zoomOut = easeInOut(k01(t, end - 14, end));
  const s = sizeOf(IMG.name);
  const h = (IMG.w * s.h) / s.w;
  const gap = {x: IMG.cx - IMG.w / 2 + IMG.w * 0.4, y: IMG.cy - h / 2 + h * 0.4}; // the hole in the brain
  const camScale = push * punch * (1 + zoomOut * 5);
  const drift = {x: Math.sin(t / 40) * 6, y: Math.cos(t / 47) * 5};
  const camera = `translate(${(1 - whip) * 1100 + drift.x},${drift.y}) translate(${gap.x},${gap.y}) scale(${camScale}) translate(${-gap.x},${-gap.y})`;
  const blur = (1 - whip) * 14 + zoomOut * 10;

  // main image: springs in with overshoot + tilt that settles; gentle float afterwards
  const imgIn = spring({frame: t - 3, fps, config: {damping: 9, stiffness: 120, mass: 0.8}});
  const float = Math.sin(t / 22) * 5;
  const tilt = (1 - imgIn) * -8;

  const sfx: [number, string, number][] = [
    [0, 'whoosh', 0.5], [5, 'pop', 0.45], [cThree, 'pop', 0.35], [cThree + 6, 'pencil', 0.3], [cDetail, 'pencil', 0.35],
    [cDetail + 6, 'pop', 0.35], [cPerfect, 'whump', 0.3], [cProve, 'pop', 0.4], [cProve + 14, 'pencil', 0.3], [cProve + 26, 'ding', 0.4],
    [end - 14, 'swoosh_up', 0.45],
  ];

  return (
    <AbsoluteFill>
      <Img src={staticFile('frames/bg-paper-gen.png')} style={{position: 'absolute', inset: 0, width: 1080, height: 1920}} />
      <AbsoluteFill style={{filter: blur > 0.5 ? `blur(${blur}px)` : undefined}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <g transform={camera}>
            {/* soft shadow + main image */}
            <g transform={`translate(${IMG.cx},${IMG.cy + float}) rotate(${tilt}) scale(${0.55 + 0.45 * imgIn}) translate(${-IMG.cx},${-IMG.cy})`} opacity={Math.min(1, imgIn * 1.5)}>
              <ellipse cx={IMG.cx} cy={IMG.cy + h / 2 - 10} rx={IMG.w * 0.36} ry={22} fill="#000" opacity={0.1} />
              <foreignObject x={IMG.cx - IMG.w / 2} y={IMG.cy - h / 2} width={IMG.w} height={h}>
                <Img src={staticFile(`assets/${IMG.name}.png`)} style={{width: IMG.w, height: h}} />
              </foreignObject>
            </g>
            {/* notes around it */}
            <PopWord text="3 YEARS AGO" x={330} y={430} t={t} at={cThree} size={92} tone="blue" fps={fps} />
            <Stroke d={`M330,480 Q300,640 ${gap.x - 40},${gap.y - 40}`} t={t} at={cThree + 6} head />
            <Stroke d={`M${gap.x - 150},${gap.y} a150,120 -8 1 1 0.1,6`} t={t} at={cDetail} dur={16} color={TONES.red} w={10} />
            <PopWord text="EVERY DETAIL" x={770} y={540} t={t} at={cDetail + 4} size={86} tone="red" tilt={3} fps={fps} />
            <Stroke d={`M760,590 Q720,700 ${gap.x + 120},${gap.y - 60}`} t={t} at={cDetail + 10} color={TONES.red} head />
            <PopWord text="PROVES YOU RIGHT" x={540} y={1275} t={t} at={cProve} size={88} tone="green" swipe="#ffe066" fps={fps} />
            <Stroke d="M175,1318 Q540,1340 905,1312" t={t} at={cProve + 12} dur={12} color={TONES.green} w={10} />
          </g>
        </svg>
      </AbsoluteFill>
      <Captions beats={[{...beat, start: 0, end: beat.end - off, words: beat.words.map((w) => ({...w, start: w.start - off, end: w.end - off}))}]}
        bottom={360} maxWidth={1000} centerX={540} fontSize={74} />
      <Audio src={staticFile(`content/${timeline.slug}/voice.wav`)} startFrom={Math.round(off * fps)} />
      <Audio src={staticFile('music/lofi-01.wav')} volume={0.06} startFrom={Math.round(off * fps)} />
      {sfx.map(([at, n, v], i) => (
        <Sequence key={i} from={Math.max(0, at)} durationInFrames={40} layout="none">
          <Audio src={staticFile(`sfx/${n}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
