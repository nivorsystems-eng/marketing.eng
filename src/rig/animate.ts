import {Easing, interpolate} from 'remotion';
import {STAND, type Pose} from './pose';
import {RIG} from './skeleton';

export type Ease = (t: number) => number;
export const EASE = {
  linear: Easing.linear,
  inOut: Easing.inOut(Easing.cubic),
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.cubic),
  // overshoot then settle — cartoony "pop" into a pose
  pop: Easing.out(Easing.back(2.2)),
  snap: Easing.out(Easing.exp),
};

/** A pose keyframe: hold/arrive at `pose` on frame `f`. `ease` shapes the move INTO this key. */
export type PoseKey = {f: number; pose: Partial<Pose>; ease?: Ease};

const FIELDS = Object.keys(STAND) as (keyof Pose)[];

/** Pose at `frame` from a keyframe list (sorted by f). Fields missing from a key inherit from the previous key. */
export const poseAt = (frame: number, keys: PoseKey[], base: Pose = STAND): Pose => {
  // resolve each key to a full pose (carry fields forward)
  const full: {f: number; pose: Pose; ease?: Ease}[] = [];
  let prev = base;
  for (const k of keys) {
    prev = {...prev, ...k.pose};
    full.push({f: k.f, pose: prev, ease: k.ease});
  }
  if (frame <= full[0].f) return full[0].pose;
  for (let i = 1; i < full.length; i++) {
    const a = full[i - 1];
    const b = full[i];
    if (frame <= b.f) {
      const t = interpolate(frame, [a.f, b.f], [0, 1], {easing: b.ease ?? EASE.inOut});
      const out = {} as Pose;
      for (const k of FIELDS) out[k] = a.pose[k] + (b.pose[k] - a.pose[k]) * t;
      return out;
    }
  }
  return full[full.length - 1].pose;
};

/** Scalar track: [[frame, value, ease?], ...] — for x position, lift, rotation, opacity… */
export type Track = [number, number, Ease?][];
export const valueAt = (frame: number, track: Track): number => {
  if (frame <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [fa, va] = track[i - 1];
    const [fb, vb, ease] = track[i];
    if (frame <= fb) return interpolate(frame, [fa, fb], [va, vb], {easing: ease ?? EASE.inOut});
  }
  return track[track.length - 1][1];
};

/** Mix two poses (t=0 → a, t=1 → b). Handy for blending a walk into a reaction. */
export const blend = (a: Pose, b: Pose, t: number): Pose => {
  const out = {} as Pose;
  for (const k of FIELDS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
};

/**
 * Walk cycle. `frame` is time spent walking; `period` = frames per full stride (two steps).
 * Use `strut` > 1 for a cocky swagger, < 1 for a timid shuffle. Negative `period` walks backward.
 */
export const walkPose = (frame: number, period = 22, strut = 1): Pose => {
  const ph = (frame / period) * Math.PI * 2;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const swing = 26 * strut;
  return {
    ...STAND,
    lean: 6 * strut,
    head: -4 * strut,
    backHip: swing * s,
    frontHip: -swing * s,
    // bend the knee of whichever leg is swinging forward
    backKnee: -40 * Math.max(0, c),
    frontKnee: -40 * Math.max(0, -c),
    // arms swing opposite the legs, with a small forward bias so they never hide behind the torso
    backShoulder: -30 * strut * s - 6,
    frontShoulder: 30 * strut * s + 6,
    backElbow: 25 + 20 * Math.max(0, -s),
    frontElbow: 25 + 20 * Math.max(0, s),
  };
};

/** Horizontal distance covered per frame by walkPose at a given period (feet don't skate). */
export const walkSpeed = (period = 22, strut = 1) =>
  (0.9 * 4 * (RIG.thigh + RIG.shin) * Math.sin((26 * strut * Math.PI) / 180)) / period; // 2 steps per stride

/** Decaying shake for impacts: returns {x, y} offset in px. */
export const shake = (frame: number, start: number, strength = 18, duration = 14) => {
  const t = frame - start;
  if (t < 0 || t > duration) return {x: 0, y: 0};
  const k = 1 - t / duration;
  return {x: Math.sin(t * 2.7) * strength * k, y: Math.cos(t * 3.9) * strength * k * 0.8};
};
