import React from 'react';
import {Img, staticFile} from 'remotion';
import type {Motion} from './Presenter';

// AI-generated host motion (owner: "EXTREMELY fluid"). A clip is a keyed RGBA frame sequence of the host
// (scripts/motionhost.py: Wan 3.0 talking clip driven by the real narration on green → scripts/greenkey.py).
// It is placed with the same shot framing as the pose presenter: feet on the floor, height from the shot, plus the
// engine's small motion (lean/flinch/turn) on top. Frames are 30 fps, aligned to the narration.
export type MotionClip = {from: number; frames: number; dir: string; feetY: number; headTop: number; w: number; h: number};

export const MotionHost: React.FC<{clip: MotionClip; frame: number; place: {height: number; feetY: number; cx: number}; motion: Motion}> = ({
  clip, frame, place, motion,
}) => {
  const n = Math.min(clip.frames - 1, Math.max(0, frame - clip.from));
  // the clip's own body height (head top → feet) maps to the shot's host height (the pose bank's 1024 canvas spans ~976 px body)
  const k = (place.height * (976 / 1024)) / (clip.feetY - clip.headTop);
  const w = clip.w * k;
  const h = clip.h * k;
  return (
    <div style={{position: 'absolute', left: place.cx - w / 2 + motion.dx, top: place.feetY - clip.feetY * k + motion.dy, width: w, height: h,
      transform: `rotate(${motion.rot}deg) scale(${motion.sx}, ${motion.sy})`, transformOrigin: `50% ${(clip.feetY / clip.h) * 100}%`}}>
      <Img src={staticFile(`${clip.dir}/f${String(n + 1).padStart(5, '0')}.png`)} style={{width: w, height: h}} />
    </div>
  );
};
