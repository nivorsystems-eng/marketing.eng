import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Doodle, ICONS} from '../explainer/doodles';

/** Every board doodle on one sheet (fully drawn). Render with: npx remotion still DoodleSheet out/doodles.png */
export const DoodleSheet: React.FC = () => {
  const names = Object.keys(ICONS);
  const cols = 8;
  return (
    <AbsoluteFill style={{background: '#f7f6f1'}}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080}>
        {names.map((n, i) => {
          const x = 120 + (i % cols) * 240;
          const y = 120 + Math.floor(i / cols) * 230;
          return (
            <g key={n}>
              <Doodle name={n} progress={1} x={x} y={y} size={0.8} />
              <text x={x} y={y + 100} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#333">{n}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
