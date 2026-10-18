import React from 'react';
import {interpolate} from 'remotion';
import {easeInOut} from './style';

// The illustrated host (style guide §4): the worried guy with the red balloon by the UNDER MAINTENANCE sign.
// NOT a stick figure: clothes, face, flat muted fills, one clean charcoal outline (rounded joins), half-weight details.
// Local coordinates: feet centre at (0,0), +y down; about 470 px to the top of the head, 660 px to the balloon top.
// Motion (§8): draws on smoothly once, then a quiet idle (breathing, blink, balloon sway); poses cross-fade.

export type HostPose = 'worried' | 'thinking' | 'phone' | 'relieved';
const INK = '#2b2b2b';
const SKIN = '#f1d3b8';
const SHIRT = '#8fa2b5';
const JEANS = '#5d7591';
const HAIR = '#5a4232';
const SHOE = '#d9dadc';
const W = 6; // outline
const D = 3.5; // detail lines (about half weight)

type Part = {d: string; fill?: string; w?: number; tube?: string}; // tube = limb drawn as an outlined thick stroke
const tube = (d: string, color: string): Part => ({d, tube: color});

// draw order = back to front
const BODY: Part[] = [
  {d: 'M-44,-6 Q-46,-20 -30,-22 L-8,-22 Q-2,-20 -2,-6 Q-2,2 -10,2 L-38,2 Q-46,2 -44,-6 Z', fill: SHOE},
  {d: 'M2,-6 Q2,-20 8,-22 L30,-22 Q46,-20 44,-6 Q46,2 38,2 L10,2 Q2,2 2,-6 Z', fill: SHOE},
  {d: 'M-40,-214 L40,-214 Q46,-120 40,-20 L8,-20 L3,-150 L-3,-150 L-8,-20 L-40,-20 Q-46,-120 -40,-214 Z', fill: JEANS},
  {d: 'M-20,-150 Q-24,-90 -24,-24 M24,-150 Q24,-90 22,-24', w: D}, // jeans seams
  {d: 'M-48,-350 Q-56,-290 -44,-206 L44,-206 Q56,-290 48,-350 Q0,-374 -48,-350 Z', fill: SHIRT}, // shirt, a slight slump
  {d: 'M-12,-363 Q0,-352 12,-363 M0,-358 L0,-318 M-4,-344 h8 M-4,-330 h8', w: D}, // henley collar + placket
  {d: 'M-44,-212 Q0,-202 44,-212', w: D}, // hem
  {d: 'M-9,-384 L-9,-364 Q0,-358 9,-364 L9,-384 Z', fill: SKIN}, // neck
];
const HEAD: Part[] = [
  {d: 'M-44,-420 a8,11 0 1 0 6,18 M44,-420 a8,11 0 1 1 -6,18', fill: SKIN, w: D + 1}, // ears
  {d: 'M0,-466 C30,-466 42,-444 41,-416 C40,-388 24,-374 0,-374 C-24,-374 -40,-388 -41,-416 C-42,-444 -30,-466 0,-466 Z', fill: SKIN},
  // messy hair: a soft cap of tufts, no scribble
  {d: 'M-43,-420 C-50,-452 -30,-482 -6,-480 C-2,-492 18,-492 22,-480 C40,-478 52,-456 44,-424 C38,-436 30,-446 18,-446 C14,-438 2,-436 -6,-446 C-16,-440 -30,-436 -43,-420 Z', fill: HAIR},
];
const FACE_BROWS = 'M-25,-426 L-9,-434 M9,-434 L25,-426'; // worried: inner ends raised
const FACE_MOUTH = 'M-11,-392 Q0,-398 11,-392';

// balloon arm (his right, viewer's left) holds the string at waist height
const BALLOON_ARM: Part[] = [tube('M-42,-342 Q-66,-300 -60,-262', SHIRT), {d: 'M-60,-262 a11,11 0 1 1 0.1,0 Z', fill: SKIN}];
const HAND = {x: -60, y: -262};
const OTHER_ARM: Record<HostPose, Part[]> = {
  worried: [tube('M42,-342 Q60,-290 52,-226', SHIRT), {d: 'M52,-226 a11,11 0 1 1 0.1,0 Z', fill: SKIN}],
  thinking: [tube('M42,-342 Q58,-290 38,-270 Q20,-262 14,-386', SHIRT), {d: 'M13,-388 a12,12 0 1 1 0.1,0 Z', fill: SKIN}],
  relieved: [tube('M42,-342 Q60,-290 52,-226', SHIRT), {d: 'M52,-226 a11,11 0 1 1 0.1,0 Z', fill: SKIN}],
  phone: [
    tube('M42,-342 Q62,-296 34,-262', SHIRT),
    {d: 'M18,-298 L42,-302 L46,-252 L22,-248 Z', fill: '#3c4654'}, // phone
    {d: 'M24,-290 L38,-292 L40,-264 L26,-262 Z', fill: '#e05a4f', w: D}, // red low-battery screen
    {d: 'M34,-262 a11,11 0 1 1 0.1,0 Z', fill: SKIN},
    {d: 'M34,-250 C44,-170 70,-80 110,-2', w: D}, // charging cable to the ground
  ],
};
// the UNDER MAINTENANCE sign, by his feet: a yellow A-frame with hazard stripes and a wrench (no tiny text: §7 legibility)
const SIGN: Part[] = [
  {d: 'M76,0 L92,-104 M164,0 L148,-104', w: W},
  {d: 'M70,-118 L170,-118 L170,-50 L70,-50 Z', fill: '#f2c94c'},
  {d: 'M78,-60 L98,-110 M100,-60 L120,-110 M122,-60 L142,-110 M144,-60 L162,-102', w: 8},
  {d: 'M98,-70 L132,-100 M128,-108 a10,10 0 1 0 12,12 M94,-74 a7,7 0 1 0 10,10', w: D + 1},
];

const partsLen = (ps: Part[]) => ps.length;

/** Draws a list of parts at drawing progress p (0→1): eased, overlapping strokes; fills flood in as each closes. */
const Parts: React.FC<{parts: Part[]; p: number}> = ({parts, p}) => {
  const n = partsLen(parts);
  const span = Math.min(1, 2.4 / n);
  return (
    <>
      {parts.map((pt, i) => {
        const local = easeInOut(Math.min(1, Math.max(0, (p - (i / n) * (1 - span)) / span)));
        if (local <= 0) return null;
        const fillK = easeInOut(Math.min(1, Math.max(0, (local - 0.5) / 0.5)));
        const dash = {pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - local};
        if (pt.tube)
          return (
            <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d={pt.d} stroke={INK} strokeWidth={30} {...dash} />
              <path d={pt.d} stroke={pt.tube} strokeWidth={30 - 2 * W} {...dash} />
            </g>
          );
        return (
          <g key={i}>
            {pt.fill && <path d={pt.d} fill={pt.fill} opacity={fillK} />}
            <path d={pt.d} fill="none" stroke={INK} strokeWidth={pt.w ?? W} strokeLinecap="round" strokeLinejoin="round" {...dash} />
          </g>
        );
      })}
    </>
  );
};

/**
 * t = frames since the host first appeared; poseAt = pose now; prevPose/poseT = the cross-fade from the previous pose.
 * x, y = feet position in frame pixels; scale ≈ 0.8 for a 1080-wide frame.
 */
export const Host: React.FC<{
  t: number; frame: number; x: number; y: number; scale?: number; pose: HostPose; prevPose?: HostPose; poseT?: number; opacity?: number;
}> = ({t, frame, x, y, scale = 0.8, pose, prevPose, poseT = 99, opacity = 1}) => {
  const k = (a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const pSign = k(0, 24);
  const pBody = k(8, 44);
  const pHead = k(26, 54);
  const pArms = k(34, 60);
  const pBalloon = easeInOut(k(48, 72));
  const sec = frame / 30;
  const breathe = Math.sin(sec * Math.PI * 0.5) * 1.6; // one slow breath every 4 s
  const sway = Math.sin(sec * Math.PI * 0.55) * 3.2 + Math.sin(sec * 1.9) * 0.8; // degrees
  const blinkPhase = frame % 115;
  const eyeY = blinkPhase < 3 ? 0.15 : 1;
  const faceIn = easeInOut(k(46, 60));
  const cross = easeInOut(Math.min(1, poseT / 10));
  const arm = (ps: HostPose, o: number) =>
    o > 0 ? (
      <g key={ps} opacity={o}>
        <Parts parts={OTHER_ARM[ps]} p={pArms} />
      </g>
    ) : null;
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} opacity={opacity}>
      <ellipse cx={0} cy={2} rx={62} ry={9} fill="#000" opacity={0.08 * pBody} />
      <Parts parts={SIGN} p={pSign} />
      <g transform={`translate(0,${breathe})`}>
        {/* balloon and string sway around the hand */}
        <g transform={`rotate(${sway} ${HAND.x} ${HAND.y})`} opacity={pBalloon > 0 ? 1 : 0}>
          <path d={`M${HAND.x},${HAND.y} C${HAND.x - 30},${HAND.y - 120} ${HAND.x + 10},${HAND.y - 200} ${HAND.x - 30},${HAND.y - 300}`}
            fill="none" stroke={INK} strokeWidth={D} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pBalloon} />
          <g opacity={easeInOut(Math.max(0, (pBalloon - 0.4) / 0.6))}
            transform={`translate(${HAND.x - 30},${HAND.y - 352}) scale(${0.85 + 0.15 * pBalloon})`}>
            <path d="M0,-58 C34,-58 48,-30 46,0 C44,30 22,50 0,52 C-22,50 -44,30 -46,0 C-48,-30 -34,-58 0,-58 Z" fill="#e0574b" stroke={INK} strokeWidth={W} />
            <path d="M-8,52 L0,62 L8,52 Z" fill="#e0574b" stroke={INK} strokeWidth={D} strokeLinejoin="round" />
            <path d="M-26,-30 Q-30,-10 -22,6" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={8} strokeLinecap="round" />
          </g>
        </g>
        <Parts parts={BODY} p={pBody} />
        <Parts parts={BALLOON_ARM} p={pArms} />
        <Parts parts={HEAD} p={pHead} />
        <g opacity={faceIn} fill="none" stroke={INK} strokeLinecap="round">
          <path d={FACE_BROWS} strokeWidth={D + 1} />
          <g transform={`translate(0,-417) scale(1,${eyeY}) translate(0,417)`}>
            <circle cx={-14} cy={-417} r={4.5} fill={INK} stroke="none" />
            <circle cx={14} cy={-417} r={4.5} fill={INK} stroke="none" />
          </g>
          <path d={FACE_MOUTH} strokeWidth={D} />
          <path d="M-30,-404 q4,3 8,0 M22,-404 q4,3 8,0" strokeWidth={2} stroke="#e7a99a" />
        </g>
        {prevPose && prevPose !== pose ? [arm(prevPose, 1 - cross), arm(pose, cross)] : arm(pose, 1)}
      </g>
    </g>
  );
};
