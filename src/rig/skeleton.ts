import type {Pose} from './pose';

// Proportions (px at 1080p). Tweak here to restyle every character.
export const RIG = {
  torso: 110,
  headR: 31,
  upperArm: 56,
  forearm: 53,
  thigh: 64,
  shin: 64,
  stroke: 9,
};

export type Pt = {x: number; y: number};
export type Joints = {
  hip: Pt;
  neck: Pt;
  shoulder: Pt;
  head: Pt;
  headTilt: number; // clockwise screen rotation of the head (deg), used to orient the face
  backElbow: Pt;
  backHand: Pt;
  frontElbow: Pt;
  frontHand: Pt;
  backKnee: Pt;
  backFoot: Pt;
  frontKnee: Pt;
  frontFoot: Pt;
};

const rad = (d: number) => (d * Math.PI) / 180;
// 0° = straight down, +90° = forward (+x). y grows downward (SVG).
const dir = (deg: number): Pt => ({x: Math.sin(rad(deg)), y: Math.cos(rad(deg))});
const add = (a: Pt, d: Pt, len: number): Pt => ({x: a.x + d.x * len, y: a.y + d.y * len});
const rotate = (pt: Pt, deg: number): Pt => {
  // clockwise on screen for positive deg (y-down), i.e. + tips the body forward
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return {x: pt.x * c - pt.y * s, y: pt.x * s + pt.y * c};
};

/** Forward kinematics with the hip at the origin (before grounding/placement). */
export const solve = (pose: Pose): Joints => {
  const hip = {x: 0, y: 0};
  const up = dir(180 - pose.lean);
  const neck = add(hip, up, RIG.torso);
  const shoulder = add(hip, up, RIG.torso * 0.86);
  const head = add(neck, dir(180 - pose.lean - pose.head), RIG.headR + 3);
  const arm = (sh: number, el: number) => {
    const elbow = add(shoulder, dir(sh), RIG.upperArm);
    return [elbow, add(elbow, dir(sh + el), RIG.forearm)] as const;
  };
  const leg = (h: number, k: number) => {
    const knee = add(hip, dir(h), RIG.thigh);
    return [knee, add(knee, dir(h + k), RIG.shin)] as const;
  };
  const [backElbow, backHand] = arm(pose.backShoulder, pose.backElbow);
  const [frontElbow, frontHand] = arm(pose.frontShoulder, pose.frontElbow);
  const [backKnee, backFoot] = leg(pose.backHip, pose.backKnee);
  const [frontKnee, frontFoot] = leg(pose.frontHip, pose.frontKnee);

  const j: Joints = {
    hip, neck, shoulder, head, headTilt: pose.lean + pose.head + pose.spin,
    backElbow, backHand, frontElbow, frontHand, backKnee, backFoot, frontKnee, frontFoot,
  };
  if (pose.spin) {
    for (const k of Object.keys(j) as (keyof Joints)[]) {
      if (k !== 'headTilt') j[k] = rotate(j[k] as Pt, pose.spin) as never;
    }
  }
  return j;
};

/** Lowest drawn point below the hip — what should touch the floor. */
const lowest = (j: Joints): number =>
  Math.max(
    j.backFoot.y, j.frontFoot.y, j.backKnee.y, j.frontKnee.y,
    j.backHand.y, j.frontHand.y, j.backElbow.y, j.frontElbow.y,
    j.head.y + RIG.headR, j.hip.y,
  ) + RIG.stroke / 2;

export type Placement = {
  x: number; // hip x in scene space
  groundY: number; // floor line
  lift?: number; // height above the floor (jumps, falls)
  facing?: 1 | -1;
};

/** Vertical offset that puts the lowest drawn point on the floor, minus `lift`. */
export const groundOffset = (j: Joints, groundY: number, lift = 0) => groundY - lowest(j) - lift;

/** Joints in scene coordinates — use for anchoring speech bubbles, props, effects. */
export const place = (pose: Pose, {x, groundY, lift = 0, facing = 1}: Placement): Joints => {
  const j = solve(pose);
  const dy = groundOffset(j, groundY, lift);
  const out = {...j};
  for (const k of Object.keys(j) as (keyof Joints)[]) {
    if (k === 'headTilt') continue;
    const p = j[k] as Pt;
    (out[k] as Pt) = {x: x + p.x * facing, y: p.y + dy};
  }
  out.headTilt = j.headTilt * facing;
  return out;
};
