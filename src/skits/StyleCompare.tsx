import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {BoardVisual, CX, CY, PortraitCtx} from '../explainer/BoardVisual';
import {BoilFilter} from '../explainer/fx';
import {PenCursor, type PenRef} from '../explainer/pen';
import {StyleCtx, type BoardStyle} from '../explainer/style';
import {MARKER_FONT} from '../explainer/fonts';
import type {Visual} from '../explainer/types';

// Side-by-side look test (owner, 2026-10-10): left = current marker style, right = 'smooth'. Same visuals, same timing.
const SEQ: Visual[] = [
  {type: 'compare', left: {icon: 'statCard', label: '2009 stats: saved'}, right: {icon: 'thought', label: 'your words: deleted'}},
  {type: 'title', text: 'SCHEMA', sub: 'hooks for new facts'},
  {type: 'icons', icons: ['phone', 'hookBrain', 'check'], caption: 'say it back'},
  {type: 'icon', icon: 'tv', label: 'same schema'},
];
export const SEG = 105;
export const STYLE_COMPARE_FRAMES = SEG * SEQ.length;

const Pane: React.FC<{look: BoardStyle; label: string}> = ({look, label}) => {
  const frame = useCurrentFrame();
  const i = Math.min(SEQ.length - 1, Math.floor(frame / SEG));
  const t = frame - i * SEG;
  const pen: PenRef = {pt: null};
  const S = 0.85;
  return (
    <StyleCtx.Provider value={look}>
      <PortraitCtx.Provider value>
        <div style={{position: 'relative', width: 1080, height: 1920, background: '#f7f6f1', overflow: 'hidden', borderRight: '6px solid #c9ccd1'}}>
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            <defs>
              <BoilFilter frame={frame} />
            </defs>
            <g transform={`translate(${510 - CX * S},${880 - CY * S}) scale(${S})`}>
              <g filter={look === 'classic' ? 'url(#boil)' : undefined}>
                <BoardVisual id={`${look}${i}`} visual={SEQ[i]} t={t} dur={SEG} pen={pen} words={[]} eraseAt={i === SEQ.length - 1 ? 1e9 : SEG} />
              </g>
              <PenCursor pen={pen} frame={frame} />
            </g>
          </svg>
          <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', fontFamily: MARKER_FONT, fontSize: 84,
            color: look === 'classic' ? '#8a8f98' : '#1d7ed6'}}>{label}</div>
        </div>
      </PortraitCtx.Provider>
    </StyleCtx.Provider>
  );
};

export const StyleCompare: React.FC = () => (
  <AbsoluteFill style={{flexDirection: 'row', background: '#c9ccd1'}}>
    <Pane look="classic" label="NOW" />
    <Pane look="smooth" label="SMOOTH" />
  </AbsoluteFill>
);
