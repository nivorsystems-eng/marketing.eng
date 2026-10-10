import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {BoardVisual} from './BoardVisual';
import {Captions} from './Captions';
import {boardSchedule, Soundtrack, type ExplainerProps} from './Explainer';
import {PenCursor, type PenRef} from './pen';
import {BOARD} from './Room';

// Visuals are laid out in BOARD space (1040×600); here that space is scaled up to fill the frame.
const S = 1.37;
const OX = (1920 - BOARD.w * S) / 2 - BOARD.x * S;
const OY = 40 - BOARD.y * S;

/** Full-screen whiteboard: the board IS the frame. Ghost smudges + a thin metal edge keep it physical. */
const BoardBackground: React.FC = () => (
  <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
    <defs>
      <radialGradient id="wbGlow" cx="50%" cy="42%" r="75%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="75%" stopColor="#f7f6f1" />
        <stop offset="100%" stopColor="#e9e7df" />
      </radialGradient>
    </defs>
    <rect width={1920} height={1080} fill="url(#wbGlow)" />
    {/* faint marker ghosts from past lessons */}
    <g stroke="#ecebe5" strokeWidth={22} fill="none" strokeLinecap="round">
      <path d="M160,180 q90,-30 200,8 q60,20 120,-6" />
      <path d="M1500,140 q70,24 160,-10" />
      <path d="M1580,880 q-90,30 -200,0" />
      <path d="M120,820 q60,-24 130,4" />
    </g>
    {/* aluminium frame edge */}
    <rect x={8} y={8} width={1904} height={1064} rx={18} fill="none" stroke="#c9ccd1" strokeWidth={16} />
    <rect x={16} y={16} width={1888} height={1048} rx={12} fill="none" stroke="#9fa4ab" strokeWidth={3} />
  </svg>
);

export const Whiteboard: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const shown = React.useMemo(() => (timeline ? boardSchedule(timeline, fps, durationInFrames) : []), [timeline, fps, durationInFrames]);
  if (!timeline) return null;
  const current = shown.filter((v) => frame >= v.from && frame < v.from + v.dur);
  // slow push-in during each visual keeps the frame alive without distracting
  const v0 = current[0];
  const zoom = v0 ? interpolate(frame - v0.from, [0, v0.dur], [1, 1.035], {extrapolateRight: 'clamp'}) : 1;
  const pen: PenRef = {pt: null};

  return (
    <AbsoluteFill>
      <BoardBackground />
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: '50% 45%'}}>
        <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
          <g transform={`translate(${OX},${OY}) scale(${S})`}>
            {current.map((v) => (
              <BoardVisual key={v.key} id={v.key} visual={v.visual} t={frame - v.from} dur={v.dur} pen={pen} words={v.words} />
            ))}
            <PenCursor pen={pen} frame={frame} />
          </g>
        </svg>
      </AbsoluteFill>
      <Captions beats={timeline.beats} bottom={36} maxWidth={1500} centerX={960} />
      <Soundtrack timeline={timeline} shown={shown} fps={fps} />
    </AbsoluteFill>
  );
};
