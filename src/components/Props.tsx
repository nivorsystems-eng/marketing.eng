import React from 'react';

/** Cartoon banana peel, sitting on the floor at (x, groundY). `rotate` spins it around its center. */
export const BananaPeel: React.FC<{x: number; groundY: number; lift?: number; rotate?: number; scale?: number}> = ({
  x,
  groundY,
  lift = 0,
  rotate = 0,
  scale = 1.35,
}) => (
  <g transform={`translate(${x},${groundY - 14 * scale - lift}) rotate(${rotate}) scale(${scale})`}>
    <g stroke="#151515" strokeWidth={5} strokeLinejoin="round" fill="#ffd93b">
      <path d="M-6,0 C-30,-6 -52,6 -62,16 C-40,12 -20,12 -4,10 Z" />
      <path d="M6,0 C30,-6 52,6 62,16 C40,12 20,12 4,10 Z" />
      <path d="M-8,4 C-12,-18 -4,-34 0,-38 C4,-34 12,-18 8,4 Z" />
      <ellipse cx={0} cy={6} rx={16} ry={9} fill="#f5e7a8" />
    </g>
    <path d="M0,-38 L2,-46" stroke="#5b4313" strokeWidth={6} strokeLinecap="round" />
  </g>
);

/** Little cartoon stars circling a dizzy head. */
export const DizzyStars: React.FC<{x: number; y: number; frame: number}> = ({x, y, frame}) => (
  <g>
    {[0, 1, 2].map((i) => {
      const a = frame * 0.18 + (i * Math.PI * 2) / 3;
      return (
        <text
          key={i}
          x={x + Math.cos(a) * 60}
          y={y + Math.sin(a) * 14}
          fontSize={44}
          textAnchor="middle"
          fill="#ffcc00"
          stroke="#151515"
          strokeWidth={2}
        >
          ★
        </text>
      );
    })}
  </g>
);
