import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ArtImage, artSize, artState} from '../explainer/Art';
import {Captions} from '../explainer/Captions';
import type {ExplainerProps} from '../explainer/Explainer';
import {HeadlineBox} from '../explainer/PaperFrame';
import {easeInOut} from '../explainer/style';
import {ARM_REACH, shoulderPx, Tinkerer, type Pt} from '../explainer/Tinkerer';

// Go/no-go test for the Tinkerer host: TALK (front, to camera, lip-sync) → turn → DRAW (side, his hand IS the pen).
const GROUND = 1400;
// sketched small at arm's reach beside him, then presented: springs to its display spot when he turns back
const SKETCH = {cx: 640, cy: 860, w: 300};
const SHOW = {cx: 770, cy: 720, w: 400}; // pinned beside him while he talks again
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export const TinkerTest: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (!timeline) return null;
  const drawStart = Math.round(timeline.beats[1].start * fps);
  const t0 = drawStart + 16;
  // 0 = talking to camera, 1 = drawing; he turns back to the viewer once the sketch is presented
  const turn = easeInOut(k01(frame, drawStart - 6, drawStart + 10)) * (1 - easeInOut(k01(frame, t0 + 118, t0 + 134)));
  const s = artSize('brain-gap');
  const hS = (SKETCH.w * s.h) / s.w;
  const penPx = (f: number): Pt | null => {
    const st = artState({reveal: 'draw', idle: 'none'}, SKETCH.w, hS, f, t0, 1, 110);
    return st.pen ? {x: SKETCH.cx - SKETCH.w / 2 + st.pen.x, y: SKETCH.cy - hS / 2 + st.pen.y} : null;
  };
  const look = artState({reveal: 'draw', idle: 'float'}, SKETCH.w, hS, frame, t0, 1, 110);
  const present = easeInOut(k01(frame, t0 + 122, t0 + 140)); // after drawing: sketch → display
  const A = {cx: SKETCH.cx + (SHOW.cx - SKETCH.cx) * present, cy: SKETCH.cy + (SHOW.cy - SKETCH.cy) * present, w: SKETCH.w + (SHOW.w - SKETCH.w) * present};
  const hA = (A.w * s.h) / s.w;
  // mouth: per-frame loudness, eased a little so it doesn't chatter
  const m = (f: number) => timeline.mouth[Math.max(0, Math.min(timeline.mouth.length - 1, f))] ?? 0;
  const mouth = Math.min(1, ((m(frame) + m(frame - 1) + m(frame + 1)) / 3) * 1.6);
  const scaleTalk = 1.45;
  const scaleDraw = 1.5;
  const sc = scaleTalk + (scaleDraw - scaleTalk) * turn;
  const reachPx = ARM_REACH * scaleDraw;
  // while drawing, he steps along the board: body x follows the pen (averaged over the last 18 frames → no jitter)
  // he stands still beside the sketch (no walking into it): shoulder about one arm-reach left of the sketch centre
  const follow = SKETCH.cx - reachPx * 0.95;
  const talkX = frame < drawStart ? 540 : 330; // after the first drawing he talks from the side, next to it
  const x = talkX + (follow - talkX) * turn;
  const view = turn < 0.5 ? 'front' : 'side';
  const sec = frame / fps;
  // talking gestures: marker up in one hand, the other hand "talks" with the voice
  const talkFront = {x: 116 + Math.sin(sec * 2.1) * 6, y: -480 + Math.sin(sec * 3.3) * 8};
  // open-palm "talking hand" at waist height; rises a little on louder words
  const talkBack = {x: -112 - mouth * 18, y: -300 - mouth * 40 + Math.sin(sec * 4.2) * 8};
  // drawing: the front hand goes exactly to the pen point (local units)
  const pen = penPx(frame);
  const sh = shoulderPx({x, y: GROUND, scale: sc, view: 'side'});
  const drawFront = pen
    ? {x: (pen.x - x) / sc, y: (pen.y - GROUND) / sc}
    : {x: (sh.x - x) / sc + ARM_REACH * 0.85, y: -470};
  return (
    <AbsoluteFill>
      <Img src={staticFile('frames/bg-paper-gen.png')} style={{position: 'absolute', inset: 0, width: 1080, height: 1920}} />
      <HeadlineBox kicker="DOMESTIC DYNAMICS:" title="THE MEMORY GAP" frame={frame} />
      {frame >= t0 && (
        <div style={{position: 'absolute', left: A.cx - A.w / 2, top: A.cy - hA / 2}}>
          <ArtImage name="brain-gap" w={A.w} h={hA} look={look} />
        </div>
      )}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Tinkerer x={x} y={GROUND} scale={sc} view={view} frame={frame} mouth={mouth}
          expr={view === 'front' ? 'grin' : 'focus'}
          front={view === 'front' ? talkFront : drawFront} frontMarker={view === 'front' ? -80 : -25} frontBend={1}
          back={view === 'front' ? talkBack : undefined} backBend={-1} />
      </svg>
      <Captions beats={timeline.beats} bottom={360} maxWidth={1000} centerX={540} fontSize={74} />
      <Audio src={staticFile(`content/${timeline.slug}/voice.wav`)} />
    </AbsoluteFill>
  );
};
