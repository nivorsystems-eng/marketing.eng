import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {EASE} from '../rig/animate';

/**
 * Comic speech bubble anchored at (x, y) = the speaker's head. Pops in at `from`, types out the
 * text at `cps` characters per frame, holds, and pops out at `to`.
 */
export const SpeechBubble: React.FC<{
  x: number;
  y: number;
  text: string;
  from: number;
  to: number;
  cps?: number;
  side?: 'left' | 'right';
  shout?: boolean;
  width?: number;
}> = ({x, y, text, from, to, cps = 1.2, side = 'right', shout = false, width = 420}) => {
  const frame = useCurrentFrame();
  if (frame < from || frame > to) return null;
  const pop = interpolate(frame, [from, from + 8], [0, 1], {extrapolateRight: 'clamp', easing: EASE.pop});
  const out = interpolate(frame, [to - 5, to], [1, 0], {extrapolateLeft: 'clamp'});
  const shown = text.slice(0, Math.max(1, Math.floor((frame - from) * cps)));
  const dx = side === 'right' ? 40 : -40 - width;
  const tail = side === 'right' ? 30 : width - 30;
  return (
    <div
      style={{
        position: 'absolute',
        left: x + dx,
        top: y - 190,
        width,
        transform: `scale(${pop * out})`,
        transformOrigin: `${side === 'right' ? 0 : width}px 170px`,
      }}
    >
      <div
        style={{
          position: 'relative',
          background: 'white',
          border: '5px solid #151515',
          borderRadius: shout ? 8 : 36,
          padding: '20px 28px',
          fontFamily: '"Comic Sans MS", "Comic Neue", "Chalkboard SE", sans-serif',
          fontSize: shout ? 50 : 40,
          fontWeight: shout ? 900 : 700,
          lineHeight: 1.15,
          color: '#151515',
          minHeight: 60,
          boxShadow: '6px 6px 0 #151515',
        }}
      >
        {shown}
        <svg
          width={60}
          height={50}
          style={{position: 'absolute', bottom: -45, left: tail - 30, overflow: 'visible'}}
        >
          <path
            d={side === 'right' ? 'M10,0 L0,45 L40,0' : 'M20,0 L60,45 L50,0'}
            fill="white"
            stroke="#151515"
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <path d={side === 'right' ? 'M7,-4 L43,-4' : 'M17,-4 L53,-4'} stroke="white" strokeWidth={8} />
        </svg>
      </div>
    </div>
  );
};

/** Big comic sound-effect word ("WHUMP!") that slams in and fades. */
export const ImpactText: React.FC<{x: number; y: number; text: string; at: number; color?: string; rotate?: number}> = ({
  x,
  y,
  text,
  at,
  color = '#e8452c',
  rotate = -8,
}) => {
  const frame = useCurrentFrame();
  const t = frame - at;
  if (t < 0 || t > 32) return null;
  const s = interpolate(t, [0, 6], [2.4, 1], {extrapolateRight: 'clamp', easing: EASE.pop});
  const o = interpolate(t, [22, 32], [1, 0], {extrapolateLeft: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 300,
        top: y - 80,
        width: 600,
        textAlign: 'center',
        transform: `rotate(${rotate}deg) scale(${s})`,
        opacity: o,
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: 130,
        color,
        WebkitTextStroke: '6px #151515',
        textShadow: '8px 8px 0 #151515',
        letterSpacing: 4,
      }}
    >
      {text}
    </div>
  );
};
