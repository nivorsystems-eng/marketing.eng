import React from 'react';
import type {Expression, Pose} from './pose';
import {groundOffset, RIG, solve, type Pt} from './skeleton';

type Props = {
  pose: Pose;
  x: number;
  groundY: number;
  lift?: number;
  facing?: 1 | -1;
  expression?: Expression;
  color?: string;
  /** squash & stretch around the floor contact: <1 squashes (impact), >1 stretches (jump) */
  squash?: number;
  /** optional accessory drawn on the head, e.g. a hat */
  hat?: 'none' | 'cap' | 'tophat';
  /** 0..1 — when set, the mouth opens with speech (overrides the expression's mouth while > ~0.08) */
  mouthOpen?: number;
  blink?: boolean;
};

const line = (a: Pt, b: Pt) => `M${a.x},${a.y} L${b.x},${b.y}`;
const limb = (a: Pt, b: Pt, c: Pt) => `M${a.x},${a.y} L${b.x},${b.y} L${c.x},${c.y}`;

const Face: React.FC<{expression: Expression; color: string; mouthOpen?: number; blink?: boolean}> = ({
  expression,
  color,
  mouthOpen,
  blink,
}) => {
  const r = RIG.headR;
  // Face looks toward +x (the rig faces right); eyes sit forward of center.
  const eyeY = -4;
  const e1 = 3;
  const e2 = 13;
  const eyes = (() => {
    if (blink && expression !== 'dizzy') {
      return (
        <g stroke={color} strokeWidth={3} strokeLinecap="round">
          <path d={`M${e1 - 4},${eyeY} L${e1 + 4},${eyeY}`} />
          <path d={`M${e2 - 4},${eyeY} L${e2 + 4},${eyeY}`} />
        </g>
      );
    }
    switch (expression) {
      case 'dizzy':
        return (
          <g stroke={color} strokeWidth={3} strokeLinecap="round">
            {[e1, e2].map((ex) => (
              <g key={ex}>
                <path d={`M${ex - 4},${eyeY - 4} L${ex + 4},${eyeY + 4}`} />
                <path d={`M${ex - 4},${eyeY + 4} L${ex + 4},${eyeY - 4}`} />
              </g>
            ))}
          </g>
        );
      case 'laugh':
      case 'smug':
        // happy squints
        return (
          <g stroke={color} strokeWidth={3} fill="none" strokeLinecap="round">
            {[e1, e2].map((ex) => (
              <path key={ex} d={`M${ex - 4},${eyeY + 1} Q${ex},${eyeY - 5} ${ex + 4},${eyeY + 1}`} />
            ))}
          </g>
        );
      case 'shock':
        return (
          <g fill="white" stroke={color} strokeWidth={2.5}>
            <circle cx={e1} cy={eyeY - 1} r={5} />
            <circle cx={e2} cy={eyeY - 1} r={5} />
            <circle cx={e1 + 1} cy={eyeY - 1} r={1.8} fill={color} />
            <circle cx={e2 + 1} cy={eyeY - 1} r={1.8} fill={color} />
          </g>
        );
      default:
        return (
          <g fill={color}>
            <circle cx={e1} cy={eyeY} r={2.8} />
            <circle cx={e2} cy={eyeY} r={2.8} />
          </g>
        );
    }
  })();
  const talking = mouthOpen !== undefined && mouthOpen > 0.08;
  const mouth = (() => {
    if (talking) {
      const o = Math.min(1, mouthOpen!);
      return <ellipse cx={9} cy={10} rx={4 + 2.5 * o} ry={1.5 + 6.5 * o} fill={color} />;
    }
    switch (expression) {
      case 'smile':
        return <path d="M2,7 Q9,14 16,7" />;
      case 'smug':
        return <path d="M3,9 Q11,12 17,5" />;
      case 'laugh':
        return <path d="M1,6 Q9,20 17,6 Z" fill={color} />;
      case 'shock':
        return <ellipse cx={9} cy={11} rx={4} ry={6} fill={color} />;
      case 'sad':
        return <path d="M3,13 Q9,7 15,13" />;
      case 'dizzy':
        return <path d="M2,10 Q6,6 9,10 Q12,14 16,10" />;
      case 'flat':
        return <path d="M3,10 L15,10" />;
      default:
        return <path d="M4,9 Q9,12 14,9" />;
    }
  })();
  return (
    <g>
      {eyes}
      <g stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {mouth}
      </g>
      {/* clip guard: keep features inside the head */}
      <circle r={r} fill="none" />
    </g>
  );
};

const Hat: React.FC<{kind: 'cap' | 'tophat'; color: string}> = ({kind, color}) => {
  const r = RIG.headR;
  if (kind === 'tophat') {
    return (
      <g fill={color}>
        <rect x={-r - 6} y={-r - 2} width={2 * r + 12} height={6} rx={2} />
        <rect x={-r + 4} y={-r - 34} width={2 * r - 8} height={34} rx={3} />
      </g>
    );
  }
  return (
    <g fill={color}>
      {/* sits high on the head so squinting/laughing eyes stay visible */}
      <path d={`M${-r * 0.92},${-r * 0.55} A${r},${r} 0 0 1 ${r * 0.92},${-r * 0.55} Z`} />
      <rect x={r * 0.4} y={-r * 0.64} width={r * 1.05} height={7} rx={3} />
    </g>
  );
};

export const StickMan: React.FC<Props> = ({
  pose,
  x,
  groundY,
  lift = 0,
  facing = 1,
  expression = 'neutral',
  color = '#151515',
  squash = 1,
  hat = 'none',
  mouthOpen,
  blink,
}) => {
  const j = solve(pose);
  const dy = groundOffset(j, groundY, lift);
  const back = '#3a3a3a';
  const sw = RIG.stroke;
  // Squash/stretch pivots on the floor contact so feet stay planted.
  const sx = 1 / Math.sqrt(squash);
  return (
    <g transform={`translate(${x},${groundY}) scale(${facing * sx},${squash}) translate(0,${dy - groundY})`}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={sw}>
        {/* back limbs first, slightly lighter for depth */}
        <path d={limb(j.shoulder, j.backElbow, j.backHand)} stroke={back} />
        <path d={limb(j.hip, j.backKnee, j.backFoot)} stroke={back} />
        <path d={line(j.hip, j.neck)} stroke={color} />
        <path d={limb(j.hip, j.frontKnee, j.frontFoot)} stroke={color} />
        <path d={limb(j.shoulder, j.frontElbow, j.frontHand)} stroke={color} />
      </g>
      <g transform={`translate(${j.head.x},${j.head.y}) rotate(${j.headTilt})`}>
        <circle r={RIG.headR} fill="white" stroke={color} strokeWidth={sw} />
        <g transform={`scale(${RIG.headR / 22})`}>
          <Face expression={expression} color={color} mouthOpen={mouthOpen} blink={blink} />
        </g>
        {hat !== 'none' && <Hat kind={hat} color={color} />}
      </g>
    </g>
  );
};
