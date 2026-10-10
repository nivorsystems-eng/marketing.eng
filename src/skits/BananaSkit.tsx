import React from 'react';
import {useCurrentFrame} from 'remotion';
import {BananaPeel, DizzyStars} from '../components/Props';
import {ImpactText, SpeechBubble} from '../components/SpeechBubble';
import {GROUND, Stage} from '../components/Stage';
import {blend, EASE, poseAt, shake, valueAt, walkPose, walkSpeed, type Track} from '../rig/animate';
import {POSES, type Expression, type Pose} from '../rig/pose';
import {place} from '../rig/skeleton';
import {StickMan} from '../rig/StickMan';

export const BANANA_FRAMES = 330; // 11s @ 30fps

// ── beat sheet (frames) ──────────────────────────────────────────────────────────
const SLIP = 95; //        Bob's foot hits the peel
const BOB_LAND = 112; //   WHUMP #1
const THUMB = 196; //      "...I'm fine."
const KEV_IN = 118; //     Kev starts walking in from the right
const KEV_STOP = 190;
const KEV_BACK = 246; //   Kev steps backward, still laughing
const KEV_SLIP = 259;
const KEV_LAND = 276; //   WHUMP #2
const HEAD_UP = 292; //    "...Are YOU fine?"

const BOB_PERIOD = 26;
const BOB_STRUT = 1.3;
const bobSpeed = walkSpeed(BOB_PERIOD, BOB_STRUT);
const BOB_X0 = -120;
const bobSlipX = BOB_X0 + bobSpeed * SLIP;

const KEV_PERIOD = 20;
const kevSpeed = walkSpeed(KEV_PERIOD);
const KEV_X0 = 1990;
const kevStopX = KEV_X0 - kevSpeed * (KEV_STOP - KEV_IN);
const KEV_BACK_PERIOD = 24;
const kevBackSpeed = walkSpeed(KEV_BACK_PERIOD);
const kevSlipX = kevStopX + kevBackSpeed * (KEV_SLIP - KEV_BACK);

const PEEL_X0 = bobSlipX + 55;
const PEEL_X1 = kevSlipX + 40; // lands right behind Kev while he's busy laughing

// ── Bob ──────────────────────────────────────────────────────────────────────────
const bob = (f: number) => {
  let pose: Pose;
  let x: number;
  let lift = 0;
  let squash = 1;
  let expression: Expression = 'smug';
  if (f < SLIP) {
    pose = walkPose(f, BOB_PERIOD, BOB_STRUT);
    x = BOB_X0 + bobSpeed * f;
  } else {
    const walkEnd = walkPose(SLIP, BOB_PERIOD, BOB_STRUT);
    pose = poseAt(f, [
      {f: SLIP, pose: walkEnd},
      {f: SLIP + 7, pose: POSES.slipAir, ease: EASE.snap},
      {f: BOB_LAND, pose: POSES.flatOnBack, ease: EASE.in},
      {f: THUMB, pose: POSES.flatOnBack},
      {f: THUMB + 7, pose: POSES.flatThumbsUp, ease: EASE.pop},
      {f: THUMB + 50, pose: POSES.flatThumbsUp},
      {f: THUMB + 58, pose: POSES.flatOnBack},
      {f: HEAD_UP, pose: POSES.flatOnBack},
      {f: HEAD_UP + 6, pose: POSES.flatHeadUp, ease: EASE.pop},
    ]);
    x = valueAt(f, [[SLIP, bobSlipX], [BOB_LAND, bobSlipX + 80, EASE.out]]);
    lift = valueAt(f, [[SLIP, 0], [SLIP + 7, 120, EASE.out], [BOB_LAND, 0, EASE.in]]);
    squash = valueAt(f, [[BOB_LAND, 1], [BOB_LAND + 2, 0.72, EASE.out], [BOB_LAND + 10, 1, EASE.pop]]);
    expression =
      f < BOB_LAND ? 'shock' : f < THUMB - 20 ? 'dizzy' : 'flat';
  }
  return {pose, x, lift, squash, expression};
};

// ── Kev ──────────────────────────────────────────────────────────────────────────
const kev = (f: number) => {
  let pose: Pose;
  let x: number;
  let lift = 0;
  let squash = 1;
  let expression: Expression = 'neutral';
  if (f < KEV_STOP) {
    pose = walkPose(Math.max(0, f - KEV_IN), KEV_PERIOD);
    x = KEV_X0 - kevSpeed * Math.max(0, f - KEV_IN);
  } else if (f < KEV_BACK) {
    // belly laugh: rock between leaning back and doubling over
    const t = (Math.sin((f - KEV_STOP) * 0.55) + 1) / 2;
    pose = blend(POSES.laughBack, POSES.laughFwd, t);
    x = kevStopX;
    expression = 'laugh';
  } else if (f < KEV_SLIP) {
    pose = blend(walkPose(-(f - KEV_BACK), KEV_BACK_PERIOD), POSES.laughBack, 0.45);
    x = kevStopX + kevBackSpeed * (f - KEV_BACK);
    expression = 'laugh';
  } else {
    pose = poseAt(f, [
      {f: KEV_SLIP, pose: blend(walkPose(-(KEV_SLIP - KEV_BACK), KEV_BACK_PERIOD), POSES.laughBack, 0.45)},
      {f: KEV_SLIP + 7, pose: POSES.slipAir, ease: EASE.snap},
      {f: KEV_LAND, pose: POSES.flatOnBack, ease: EASE.in},
    ]);
    // Kev faces left, so "falling on his back" carries him to the right
    x = valueAt(f, [[KEV_SLIP, kevSlipX], [KEV_LAND, kevSlipX + 80, EASE.out]]);
    lift = valueAt(f, [[KEV_SLIP, 0], [KEV_SLIP + 7, 120, EASE.out], [KEV_LAND, 0, EASE.in]]);
    squash = valueAt(f, [[KEV_LAND, 1], [KEV_LAND + 2, 0.72, EASE.out], [KEV_LAND + 10, 1, EASE.pop]]);
    expression = f < KEV_LAND ? 'shock' : 'dizzy';
  }
  return {pose, x, lift, squash, expression};
};

// ── the peel: shoots off-screen when Bob slips, comes back down behind Kev ──────────
const PEEL_LIFT: Track = [
  [SLIP, 0],
  [SLIP + 40, 1250, EASE.out],
  [KEV_BACK - 18, 1250],
  [KEV_BACK - 2, 0, EASE.in],
];

export const BananaSkit: React.FC = () => {
  const f = useCurrentFrame();
  const b = bob(f);
  const k = kev(f);
  const bj = place(b.pose, {x: b.x, groundY: GROUND, lift: b.lift, facing: 1});
  const kj = place(k.pose, {x: k.x, groundY: GROUND, lift: k.lift, facing: -1});

  const peelX = valueAt(f, [[SLIP, PEEL_X0], [KEV_BACK - 2, PEEL_X1, EASE.linear]]);
  const peelLift = valueAt(f, PEEL_LIFT);
  const peelRot = f < SLIP ? 0 : f >= KEV_BACK - 2 ? 1440 : valueAt(f, [[SLIP, 0], [KEV_BACK - 2, 1440, EASE.linear]]);

  const s1 = shake(f, BOB_LAND, 20);
  const s2 = shake(f, KEV_LAND, 20);
  // slow push-in on the second fall, for the punchline
  const zoom = valueAt(f, [[KEV_LAND, 1], [HEAD_UP, 1.18, EASE.inOut]]);
  const camX = valueAt(f, [[KEV_LAND, 0], [HEAD_UP, -60, EASE.inOut]]);

  return (
    <Stage
      camera={{x: s1.x + s2.x + camX, y: s1.y + s2.y, zoom, originX: 1150}}
      overlay={
        <>
          <SpeechBubble x={bj.head.x} y={bj.head.y} text="Today is going to be PERFECT." from={12} to={80} />
          <SpeechBubble x={kj.head.x} y={kj.head.y} text="HAHAHAHA!!" from={KEV_STOP + 2} to={KEV_SLIP} side="left" shout width={480} />
          <SpeechBubble x={bj.head.x} y={bj.head.y - 10} text="...I'm fine." from={THUMB + 4} to={THUMB + 52} cps={0.6} width={300} />
          <SpeechBubble x={bj.head.x} y={bj.head.y - 10} text="...are YOU fine?" from={HEAD_UP + 6} to={BANANA_FRAMES} cps={0.7} width={360} />
          <ImpactText x={bj.hip.x} y={GROUND - 260} text="WHUMP!" at={BOB_LAND} />
          <ImpactText x={kj.hip.x} y={GROUND - 260} text="WHUMP!" at={KEV_LAND} rotate={7} />
        </>
      }
    >
      <BananaPeel x={peelX} groundY={GROUND} lift={peelLift} rotate={peelRot} />
      <StickMan {...b} groundY={GROUND} facing={1} />
      <StickMan {...k} groundY={GROUND} facing={-1} hat="cap" />
      {f >= BOB_LAND + 4 && f < THUMB - 20 && <DizzyStars x={bj.head.x} y={bj.head.y - 30} frame={f} />}
      {f >= KEV_LAND + 4 && <DizzyStars x={kj.head.x} y={kj.head.y - 30} frame={f} />}
    </Stage>
  );
};
