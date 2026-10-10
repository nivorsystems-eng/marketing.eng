import React from 'react';
import {blend} from '../rig/animate';
import {STAND, type Pose} from '../rig/pose';
import {StickMan} from '../rig/StickMan';
import {FLOOR_Y, NARRATOR_X} from './Room';
import type {Beat} from './types';

const p = (o: Partial<Pose>): Pose => ({...STAND, ...o});

// Talking gestures. Forearm direction = shoulder + elbow (0 = down, 90 = forward, 180 = up).
export const GESTURES: Record<string, Pose> = {
  explain: p({frontShoulder: 40, frontElbow: 75, backShoulder: -12, backElbow: 25}),
  palmsOut: p({frontShoulder: 50, frontElbow: 55, backShoulder: -45, backElbow: -50}),
  count: p({frontShoulder: 28, frontElbow: 135, backShoulder: -10, backElbow: 20, head: 4}),
  think: p({frontShoulder: 18, frontElbow: 150, backShoulder: 25, backElbow: 95, head: -12, lean: -2}),
  shrug: p({frontShoulder: 55, frontElbow: -105, backShoulder: -55, backElbow: 105, head: -8}),
  openArms: p({frontShoulder: 75, frontElbow: 25, backShoulder: -70, backElbow: -25, lean: -3, head: -6}),
  handsOnHips: p({backShoulder: -35, backElbow: 120, frontShoulder: 35, frontElbow: -120}),
};
export const POINT_BOARD = p({frontShoulder: 108, frontElbow: -8, lean: -3, head: -14, backShoulder: -10, backElbow: 30});

const CYCLE = ['explain', 'palmsOut', 'count', 'openArms', 'think', 'explain', 'shrug'];

const gestureFor = (beat: Beat, i: number): Pose => {
  if (beat.gesture && GESTURES[beat.gesture]) return GESTURES[beat.gesture];
  if (beat.visual?.type === 'myth') return GESTURES.shrug;
  if (beat.visual?.type === 'stat') return GESTURES.openArms;
  if (beat.visual?.type === 'list') return GESTURES.count;
  return GESTURES[CYCLE[i % CYCLE.length]];
};

/** Narrator: points at the board when a new visual lands, gestures while talking, mouth follows audio. */
export const Narrator: React.FC<{frame: number; fps: number; beats: Beat[]; mouth: number[]}> = ({frame, fps, beats, mouth}) => {
  const s = frame / fps;
  let i = beats.findIndex((b, k) => s >= b.start && s < (beats[k + 1]?.start ?? Infinity));
  if (i < 0) i = 0;
  const beat = beats[i];
  const tIn = (s - beat.start) * fps; // frames into this beat

  // ease from the previous beat's gesture into this one
  const prev = i > 0 ? gestureFor(beats[i - 1], i - 1) : STAND;
  const cur = gestureFor(beat, i);
  const settle = Math.min(1, tIn / 9);
  const k = settle * settle * (3 - 2 * settle);
  let pose = blend(prev, cur, k);

  // point at the board as a new visual appears
  const newVisual = beat.visual && beat.visual.type !== 'keep';
  if (newVisual) {
    const w = tIn < 6 ? tIn / 6 : tIn < 22 ? 1 : Math.max(0, 1 - (tIn - 22) / 8);
    pose = blend(pose, POINT_BOARD, w * 0.95);
  }

  // talking motion: small beat-gestures scaled by loudness
  const m = mouth[frame] ?? 0;
  pose = {
    ...pose,
    frontShoulder: pose.frontShoulder + Math.sin(frame / 4.5) * 7 * m,
    frontElbow: pose.frontElbow + Math.sin(frame / 6 + 1) * 9 * m,
    backShoulder: pose.backShoulder + Math.sin(frame / 7 + 2) * 4 * m,
    head: pose.head + Math.sin(frame / 9) * 3 * m,
    lean: pose.lean + Math.sin(frame / 22) * 1.5,
  };

  // blink every ~3s with a little jitter so it doesn't feel robotic
  const cycle = 92 + ((Math.floor(frame / 92) * 37) % 23);
  const blink = frame % cycle < 4;

  return (
    <StickMan
      pose={pose}
      x={NARRATOR_X}
      groundY={FLOOR_Y + 40}
      facing={1}
      expression="smile"
      mouthOpen={m}
      blink={blink}
    />
  );
};
