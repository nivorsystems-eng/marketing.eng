import React from 'react';
import {Img, staticFile} from 'remotion';
import {artSize} from './Art';

// "The Casual Tinkerer": the channel host (owner's Gemini sheet, redrawn in smooth charcoal). Drawn in code so he
// is identical in every frame: round head, swoopy dark hair, light-grey shirt with rolled cuffs, single-line stick
// limbs. Arms are 2-bone IK chains, so a hand can follow any point (the marker pen while drawing).
// Local units: feet centre at (0,0), +y down, about 600 tall (head top -580). view 'side' faces right.

export type Pt = {x: number; y: number};
export type Expression = 'smile' | 'grin' | 'focus' | 'surprised' | 'wink';
const INK = '#2b2b2b';
const SHIRT = '#c4c9cf';
const CUFF = '#b3b8be';
const HEAD = '#fbf8f1';
const HAIR = '#2f3136';
const W = 6.5;
const UPPER = 96;
const FORE = 100;

/** 2-bone IK: elbow position for a hand reaching `target` from `shoulder` (bend = +1 elbow down/out, -1 the other way). */
export const ik = (sh: Pt, target: Pt, a: number, b: number, bend = 1): {elbow: Pt; hand: Pt} => {
  let dx = target.x - sh.x;
  let dy = target.y - sh.y;
  let d = Math.hypot(dx, dy) || 1;
  const max = (a + b) * 0.999;
  const hand = d > max ? {x: sh.x + (dx / d) * max, y: sh.y + (dy / d) * max} : target;
  dx = hand.x - sh.x;
  dy = hand.y - sh.y;
  d = Math.min(Math.hypot(dx, dy) || 1, max);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const ang = Math.atan2(dy, dx) + bend * Math.acos(Math.max(-1, Math.min(1, cosA)));
  return {elbow: {x: sh.x + Math.cos(ang) * a, y: sh.y + Math.sin(ang) * a}, hand};
};

const tube = (p0: Pt, p1: Pt, w: number, fill: string) => (
  <g strokeLinecap="round">
    <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={INK} strokeWidth={w + 2 * W} />
    <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={fill} strokeWidth={w} />
  </g>
);

/** One arm: long sleeve over the upper arm and most of the forearm, rolled cuff near the wrist, small mitten hand. */
const Arm: React.FC<{sh: Pt; elbow: Pt; hand: Pt; marker?: number}> = ({sh, elbow, hand, marker}) => {
  const cuff = {x: elbow.x + (hand.x - elbow.x) * 0.72, y: elbow.y + (hand.y - elbow.y) * 0.72};
  const ang = (Math.atan2(hand.y - elbow.y, hand.x - elbow.x) * 180) / Math.PI;
  const sleeve = `M${sh.x},${sh.y} L${elbow.x},${elbow.y} L${cuff.x},${cuff.y}`;
  const mk = artSize('marker');
  const len = 120;
  const k = len / mk.w;
  const [tx, ty] = mk.tip ?? [0, mk.h];
  return (
    <g>
      <line x1={cuff.x} y1={cuff.y} x2={hand.x} y2={hand.y} stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <path d={sleeve} fill="none" stroke={INK} strokeWidth={22 + 2 * (W - 1)} strokeLinecap="round" strokeLinejoin="round" />
      <path d={sleeve} fill="none" stroke={SHIRT} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
      <g transform={`translate(${cuff.x},${cuff.y}) rotate(${ang})`}>
        <rect x={-9} y={-17} width={18} height={34} rx={8} fill={CUFF} stroke={INK} strokeWidth={W - 1.5} />
        <path d="M0,-15 L0,15" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      </g>
      {marker !== undefined && (
        // the marker sits in the hand, felt tip pointing along `marker` degrees (0 = right, -90 = up; the image's tip points 135°)
        <g transform={`translate(${hand.x},${hand.y}) rotate(${marker - 135})`}>
          {/* the fist grips the barrel 40% of the way from the tip to the cap, so the tip sticks out past the hand */}
          <foreignObject x={-(tx + 0.4 * (mk.w - 2 * tx)) * k} y={-(ty - 0.4 * (2 * ty - mk.h)) * k} width={mk.w * k} height={mk.h * k} style={{overflow: 'visible'}}>
            <Img src={staticFile('assets/marker.png')} style={{width: mk.w * k, height: mk.h * k}} />
          </foreignObject>
        </g>
      )}
      <ellipse cx={hand.x} cy={hand.y} rx={9.5} ry={11} fill={HEAD} stroke={INK} strokeWidth={W - 1.5} />
    </g>
  );
};

const Face: React.FC<{view: 'front' | 'side'; expr: Expression; mouth: number; blink: boolean}> = ({view, expr, mouth, blink}) => {
  const ox = view === 'side' ? 22 : 0;
  const eyeY = -516;
  const eyes = view === 'side' ? [ox + 8, ox + 34] : [-21, 21];
  const browLift = expr === 'surprised' ? -8 : 0;
  const brow = (x: number, i: number) => {
    const tilt = expr === 'focus' ? (i === 0 ? 4 : -4) : expr === 'grin' ? (i === 0 ? -2 : 3) : 0;
    return <path key={i} d={`M${x - 10},${eyeY - 18 + browLift + tilt} Q${x},${eyeY - 23 + browLift} ${x + 10},${eyeY - 18 + browLift - tilt}`} />;
  };
  const my = -490;
  const mx = view === 'side' ? ox + 26 : 0;
  // mouth: closed shape per expression; opens with the voice loudness
  const open = Math.min(1, mouth);
  return (
    <g fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round">
      {eyes.map((x, i) =>
        blink || (expr === 'wink' && i === 1) ? (
          <path key={`e${i}`} d={`M${x - 7},${eyeY} Q${x},${eyeY + 4} ${x + 7},${eyeY}`} />
        ) : (
          <ellipse key={`e${i}`} cx={x} cy={eyeY} rx={expr === 'surprised' ? 6.5 : 5.5} ry={expr === 'surprised' ? 8 : 6.5} fill={INK} stroke="none" />
        ),
      )}
      {eyes.map(brow)}
      {open > 0.08 ? (
        view === 'side' ? (
          // profile: a small open mouth near the front of the face
          <path d={`M${mx - 6},${my} Q${mx + 2},${my - 2} ${mx + 9},${my} Q${mx + 2},${my + 4 + 10 * open} ${mx - 6},${my} Z`} fill="#5a2f2f" strokeWidth={3} />
        ) : (
          <path d={`M${mx - 15},${my} Q${mx},${my - 3} ${mx + 15},${my} Q${mx},${my + 6 + 20 * open} ${mx - 15},${my} Z`} fill="#5a2f2f" strokeWidth={3.5} />
        )
      ) : expr === 'focus' ? (
        <path d={`M${mx - 9},${my} L${mx + 9},${my - 1}`} />
      ) : expr === 'surprised' ? (
        <ellipse cx={mx} cy={my} rx={6} ry={8} fill="#5a2f2f" strokeWidth={3.5} />
      ) : (
        <path d={`M${mx - 16},${my - 4} Q${mx},${my + (expr === 'grin' ? 14 : 9)} ${mx + 16},${my - 4}`} />
      )}
    </g>
  );
};

// hair: big swoopy tufts sweeping to the viewer's right (front) / backwards over the head (side)
const HAIR_FRONT =
  'M-50,-528 Q-72,-548 -58,-566 Q-78,-592 -46,-594 Q-42,-620 -10,-608 Q6,-630 32,-612 Q60,-622 68,-598 ' +
  'Q98,-602 98,-578 Q120,-568 104,-546 Q94,-552 82,-556 Q64,-562 54,-552 Q40,-540 28,-552 Q14,-542 0,-554 ' +
  'Q-14,-542 -26,-552 Q-38,-540 -50,-528 Z';
const HAIR_SIDE =
  'M-48,-506 Q-76,-524 -64,-548 Q-88,-572 -58,-584 Q-60,-614 -26,-606 Q-12,-630 16,-614 Q46,-620 52,-596 ' +
  'Q80,-594 76,-570 Q70,-566 58,-568 Q44,-570 36,-558 Q22,-546 8,-558 Q-6,-546 -20,-556 Q-34,-542 -40,-526 Z';

export type TinkerProps = {
  x: number; y: number; scale: number; view: 'front' | 'side'; expr: Expression; mouth: number; frame: number;
  /** hand targets in LOCAL units; omitted = relaxed at the side */
  front?: Pt; back?: Pt; frontMarker?: number; backMarker?: number; opacity?: number; lean?: number;
  frontBend?: number; backBend?: number; // elbow direction: -1 / +1 (default: relaxed, outward-down)
};

export const SHOULDERS = {front: {l: {x: -40, y: -436}, r: {x: 40, y: -436}}, side: {l: {x: -8, y: -436}, r: {x: 10, y: -434}}};

/** Shoulder position in FRAME pixels, for aiming an arm at an absolute point (e.g. the pen). */
export const shoulderPx = (p: Pick<TinkerProps, 'x' | 'y' | 'scale' | 'view'>, side: 'front' | 'back' = 'front'): Pt => {
  const s = p.view === 'side' ? SHOULDERS.side.r : side === 'front' ? SHOULDERS.front.r : SHOULDERS.front.l;
  return {x: p.x + s.x * p.scale, y: p.y + s.y * p.scale};
};
export const ARM_REACH = UPPER + FORE;

export const Tinkerer: React.FC<TinkerProps> = ({x, y, scale, view, expr, mouth, frame, front, back, frontMarker, backMarker, opacity = 1, lean = 0, frontBend = -1, backBend = 1}) => {
  const blink = frame % 104 < 3 || (frame + 47) % 233 < 3;
  const breathe = Math.sin((frame / 30) * Math.PI * 0.5) * 2.2;
  const side = view === 'side';
  const shL = side ? SHOULDERS.side.l : SHOULDERS.front.l;
  const shR = side ? SHOULDERS.side.r : SHOULDERS.front.r;
  const relaxedL = {x: shL.x - (side ? 2 : 12), y: shL.y + 186};
  const relaxedR = {x: shR.x + (side ? 4 : 12), y: shR.y + 186};
  // elbows bend outward-down like a relaxed person (mirror bend per side)
  const armR = ik(shR, front ?? relaxedR, UPPER, FORE, frontBend);
  const armL = ik(shL, back ?? relaxedL, UPPER, FORE, backBend);
  const legs = side
    ? [{h: {x: -6, y: -236}, f: {x: -26, y: -6}}, {h: {x: 8, y: -236}, f: {x: 30, y: -6}}]
    : [{h: {x: -20, y: -236}, f: {x: -28, y: -6}}, {h: {x: 20, y: -236}, f: {x: 28, y: -6}}];
  const torso = side
    ? 'M-26,-450 Q2,-460 30,-450 Q42,-436 40,-390 L42,-246 Q2,-236 -40,-246 L-36,-390 Q-36,-438 -26,-450 Z'
    : 'M-30,-458 Q0,-464 30,-458 Q50,-452 52,-432 L50,-246 Q0,-234 -50,-246 L-52,-432 Q-50,-452 -30,-458 Z';
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} opacity={opacity}>
      <ellipse cx={0} cy={2} rx={70} ry={10} fill="#000" opacity={0.09} />
      <g strokeLinecap="round" stroke={INK} strokeWidth={8} fill="none">
        {legs.map((l, i) => (
          <g key={i}>
            <line x1={l.h.x} y1={l.h.y} x2={l.f.x} y2={l.f.y} />
            <path d={`M${l.f.x - (side ? 4 : i ? -2 : 14)},${l.f.y} q${side ? 14 : i ? 14 : -14},-6 ${side ? 26 : i ? 18 : -18},2`} strokeWidth={10} />
          </g>
        ))}
      </g>
      <g transform={`translate(0,${breathe}) rotate(${lean} 0 -240)`}>
        {/* back arm behind the body */}
        <Arm sh={shL} elbow={armL.elbow} hand={armL.hand} marker={backMarker} />
        <path d={torso} fill={SHIRT} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
        {!side && <path d="M-16,-456 Q0,-444 16,-456" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />}
        <line x1={0} y1={-462} x2={0} y2={-474} stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <circle cx={side ? 6 : 0} cy={-522} r={52} fill={HEAD} stroke={INK} strokeWidth={W} />
        <path d={side ? HAIR_SIDE : HAIR_FRONT} fill={HAIR} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <Face view={view} expr={expr} mouth={mouth} blink={blink} />
        <Arm sh={shR} elbow={armR.elbow} hand={armR.hand} marker={frontMarker} />
      </g>
    </g>
  );
};
