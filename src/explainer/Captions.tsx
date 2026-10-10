import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {EASE} from '../rig/animate';
import {CAPTION_FONT} from './fonts';
import type {Beat, Word} from './types';

type Chunk = {words: Word[]; start: number; end: number};

/** Group words into short punchy chunks (≤3 words, break after punctuation). */
export const chunkWords = (beats: Beat[], maxWords = 3): Chunk[] => {
  const chunks: Chunk[] = [];
  for (const b of beats) {
    let cur: Word[] = [];
    for (const w of b.words) {
      cur.push(w);
      if (cur.length >= maxWords || /[.,!?;:—]$/.test(w.w)) {
        chunks.push({words: cur, start: cur[0].start, end: w.end});
        cur = [];
      }
    }
    if (cur.length) chunks.push({words: cur, start: cur[0].start, end: cur[cur.length - 1].end});
  }
  return chunks;
};

export const Captions: React.FC<{beats: Beat[]; bottom?: number; centerX?: number; maxWidth?: number}> = ({
  beats,
  bottom = 70,
  centerX,
  maxWidth = 1100,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const chunks = React.useMemo(() => chunkWords(beats), [beats]);
  const i = chunks.findIndex((c, k) => s >= c.start - 0.05 && s < (chunks[k + 1]?.start ?? c.end + 0.6));
  if (i < 0) return null;
  const c = chunks[i];
  const inF = (s - c.start) * fps;
  const pop = interpolate(inF, [0, 5], [0.85, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.pop});
  return (
    <div
      style={{
        position: 'absolute',
        left: centerX === undefined ? 0 : centerX - maxWidth / 2,
        width: centerX === undefined ? '100%' : maxWidth,
        bottom,
        display: 'flex',
        justifyContent: 'center',
        transform: `scale(${pop})`,
      }}
    >
      <div
        style={{
          fontFamily: CAPTION_FONT,
          fontWeight: 700,
          fontSize: 68,
          textAlign: 'center',
          letterSpacing: 1,
          textTransform: 'uppercase',
          padding: '6px 26px',
          background: 'rgba(20,20,20,0.55)',
          borderRadius: 22,
        }}
      >
        {c.words.map((w, k) => {
          const active = s >= w.start - 0.03 && s < w.end + 0.05;
          return (
            <span
              key={k}
              style={{
                display: 'inline-block',
                margin: '0 14px',
                color: active ? '#ffd23f' : '#ffffff',
                transform: `translateY(${active ? -6 : 0}px)`,
                WebkitTextStroke: '3px #111',
                paintOrder: 'stroke fill',
                textShadow: '0 5px 0 #111',
              }}
            >
              {w.w.replace(/[—]/g, '')}
            </span>
          );
        })}
      </div>
    </div>
  );
};
