import React from 'react';
import {AbsoluteFill} from 'remotion';
import {POSES} from '../rig/pose';
import {StickMan} from '../rig/StickMan';

/** Grid of every pose in the library, labelled — open in the Studio to eyeball the rig. */
export const PoseSheet: React.FC = () => {
  const names = Object.keys(POSES) as (keyof typeof POSES)[];
  const cols = 5;
  return (
    <AbsoluteFill style={{background: '#f7f3ea'}}>
      <svg width={1920} height={1080}>
        {names.map((n, i) => {
          const cx = 200 + (i % cols) * 380;
          const gy = 420 + Math.floor(i / cols) * 330;
          return (
            <g key={n}>
              <path d={`M${cx - 150},${gy} L${cx + 150},${gy}`} stroke="#bbb" strokeWidth={3} />
              <StickMan pose={POSES[n]} x={cx} groundY={gy} expression="smile" />
              <text x={cx} y={gy + 50} textAnchor="middle" fontSize={30} fontFamily="sans-serif" fill="#333">
                {n}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
