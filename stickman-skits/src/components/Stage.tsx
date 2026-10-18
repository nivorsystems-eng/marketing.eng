import React from 'react';
import {AbsoluteFill} from 'remotion';

export const W = 1920;
export const H = 1080;
export const GROUND = 860;

/** Paper-white backdrop with a floor line. Children are SVG in 1920×1080 scene space. */
export const Stage: React.FC<{
  children: React.ReactNode;
  overlay?: React.ReactNode; // HTML layer (speech bubbles, captions) in the same coordinate space
  camera?: {x?: number; y?: number; zoom?: number; originX?: number; originY?: number};
}> = ({children, overlay, camera = {}}) => {
  const {x = 0, y = 0, zoom = 1, originX = W / 2, originY = GROUND - 200} = camera;
  return (
    <AbsoluteFill style={{backgroundColor: '#f7f3ea', overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          transform: `translate(${x}px, ${y}px) scale(${zoom})`,
          transformOrigin: `${originX}px ${originY}px`,
        }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          {/* a few sketchy background props so the frame isn't empty */}
          <g stroke="#cfc6b4" strokeWidth={4} fill="none" strokeLinecap="round">
            <path d="M160,300 q40,-40 80,0 q40,-40 80,0" />
            <path d="M1500,220 q35,-35 70,0 q35,-35 70,0" />
            <circle cx={1700} cy={140} r={50} />
          </g>
          <rect x={-400} y={GROUND} width={W + 800} height={H + 400} fill="#ece4d3" />
          <path d={`M-400,${GROUND} L${W + 400},${GROUND}`} stroke="#151515" strokeWidth={6} />
          {children}
        </svg>
        {overlay}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
