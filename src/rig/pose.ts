// A pose is a set of joint angles in degrees. The rig is drawn facing RIGHT; flip with `facing={-1}`.
//
// Angle conventions (limbs ignore `lean`, so leaning doesn't swing the arms, but they DO rotate with `spin`):
//   limb angles   0 = hanging straight down, +90 = pointing forward, -90 = pointing backward
//   elbow / knee  relative bend added to the parent limb (knees bend backward = negative)
//   lean          torso tilt, + = lean forward
//   head          head tilt relative to the torso, + = nod forward
//   spin          whole-body rotation around the hips, + = tip forward (face-plant), - = fall on back.
//                 Limb angles are measured in the spun body frame: lying on the back (spin -90), a leg at 0
//                 lies along the floor and an arm at +90 points straight up at the sky.
//
// "back" limbs are drawn behind the body, "front" limbs on top of it.
export type Pose = {
  lean: number;
  head: number;
  backShoulder: number;
  backElbow: number;
  frontShoulder: number;
  frontElbow: number;
  backHip: number;
  backKnee: number;
  frontHip: number;
  frontKnee: number;
  spin: number;
};

export const STAND: Pose = {
  lean: 0,
  head: 0,
  backShoulder: -8,
  backElbow: 10,
  frontShoulder: 8,
  frontElbow: 10,
  backHip: -4,
  backKnee: 0,
  frontHip: 4,
  frontKnee: 0,
  spin: 0,
};

const p = (over: Partial<Pose>): Pose => ({...STAND, ...over});

// Pose library — comedy needs big, readable silhouettes.
export const POSES = {
  stand: STAND,
  handsOnHips: p({backShoulder: -35, backElbow: 120, frontShoulder: 35, frontElbow: -120}),
  wave: p({frontShoulder: 125, frontElbow: 45, head: -8}),
  point: p({frontShoulder: 90, frontElbow: 0, lean: 5}),
  shrug: p({backShoulder: -60, backElbow: 110, frontShoulder: 60, frontElbow: -110, head: -10}),
  crouch: p({lean: 25, backHip: 60, backKnee: -110, frontHip: 70, frontKnee: -120, backShoulder: 30, frontShoulder: 50}),
  laughBack: p({lean: -18, head: -20, backShoulder: 20, backElbow: 100, frontShoulder: 40, frontElbow: 90}),
  laughFwd: p({lean: 22, head: 15, backShoulder: 30, backElbow: 90, frontShoulder: 50, frontElbow: 80, frontHip: 10}),
  slipAir: p({spin: -55, lean: -10, backHip: 85, backKnee: -10, frontHip: 110, frontKnee: -20,
    backShoulder: 150, backElbow: 20, frontShoulder: 120, frontElbow: 30, head: 20}),
  // lying flat on the back (spin -90): body-frame 0 = along the floor toward the feet, +90 = up at the sky
  flatOnBack: p({spin: -90, lean: 0, head: 0, backShoulder: 8, backElbow: 0, frontShoulder: 28, frontElbow: 10,
    backHip: -2, backKnee: 0, frontHip: 10, frontKnee: -12}),
  flatThumbsUp: p({spin: -90, backShoulder: 8, backElbow: 0, frontShoulder: 95, frontElbow: 0,
    backHip: -2, backKnee: 0, frontHip: 10, frontKnee: -12}),
  flatHeadUp: p({spin: -90, head: 62, backShoulder: 8, frontShoulder: 28, frontElbow: 10,
    backHip: -2, frontHip: 10, frontKnee: -12}),
} satisfies Record<string, Pose>;

export type Expression = 'neutral' | 'smile' | 'smug' | 'shock' | 'laugh' | 'dizzy' | 'flat' | 'sad';
