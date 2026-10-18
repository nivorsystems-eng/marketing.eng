import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {BoardVisual} from '../explainer/BoardVisual';
import {BoilFilter} from '../explainer/fx';
import {PenCursor, type PenRef} from '../explainer/pen';
import type {Visual} from '../explainer/types';

/** Renders ONE board visual over time, for testing new visual types in isolation (no narration needed).
 *  npx remotion still VisualPreview out/v.png --frame=60 --props='{"visual": {...}}' */
export const VisualPreview: React.FC<{visual: Visual}> = ({visual}) => {
  const t = useCurrentFrame();
  const pen: PenRef = {pt: null};
  return (
    <AbsoluteFill style={{background: '#f7f6f1'}}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080}>
        <defs>
          <BoilFilter frame={t} />
        </defs>
        <g transform="translate(76, 30) scale(1.7) translate(-780, -96)">
          <g filter="url(#boil)">
            <BoardVisual visual={visual} t={t} dur={120} id="pv" pen={pen} />
          </g>
          <PenCursor pen={pen} frame={t} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
