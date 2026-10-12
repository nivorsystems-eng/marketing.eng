import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {EASE} from '../rig/animate';
import {CAPTION_FONT} from './fonts';
import {norm} from './cues';
import type {Beat, Word} from './types';

type Chunk = {words: Word[]; start: number; end: number};

/** Group words into short punchy chunks (≤maxWords words and ≤maxChars characters on one line, break after punctuation). */
export const chunkWords = (beats: Beat[], maxWords = 3, maxChars = 99): Chunk[] => {
  const chunks: Chunk[] = [];
  for (const b of beats) {
    let cur: Word[] = [];
    for (let k = 0; k < b.words.length; k++) {
      const w = b.words[k];
      cur.push(w);
      const next = b.words[k + 1];
      const len = cur.map((x) => x.w).join(' ').length;
      const nextLen = next ? len + 1 + next.w.length : 0;
      if (cur.length >= maxWords || /[.,!?;:—]$/.test(w.w) || (next && nextLen > maxChars)) {
        chunks.push({words: cur, start: cur[0].start, end: w.end});
        cur = [];
      }
    }
    if (cur.length) chunks.push({words: cur, start: cur[0].start, end: cur[cur.length - 1].end});
  }
  return chunks;
};

/** Key words = the beat's cue phrases (where the visuals land) plus any number: highlighted so the captions work muted. */
const keyWordsOf = (beats: Beat[]) => {
  const set = new Set<string>();
  for (const b of beats) {
    const cues = [...(b.art ?? []).map((a) => a.cue), ...(b.labels ?? []).map((l) => l.cue), ...(b.boxes ?? []).map((x) => x.cue)];
    for (const c of cues) if (c) c.split(/\s+/).forEach((w) => set.add(norm(w)));
  }
  return set;
};
const SMALL = new Set(['the', 'a', 'an', 'of', 'to', 'and', 'it', 'is', 'you', 'your', 'in', 'than', 'that', 'so']);

export const Captions: React.FC<{beats: Beat[]; bottom?: number; centerX?: number; maxWidth?: number; fontSize?: number;
  maxWords?: number; maxChars?: number; keyWords?: boolean}> = ({
  beats,
  bottom = 70,
  centerX,
  maxWidth = 1100,
  fontSize = 68,
  maxWords = 3,
  maxChars = 99,
  keyWords = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = frame / fps;
  const chunks = React.useMemo(() => chunkWords(beats, maxWords, maxChars), [beats, maxWords, maxChars]);
  const keys = React.useMemo(() => (keyWords ? keyWordsOf(beats) : new Set<string>()), [beats, keyWords]);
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
          fontSize,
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
          const nw = norm(w.w);
          const key = keyWords && !SMALL.has(nw) && (keys.has(nw) || /\d/.test(w.w));
          return (
            <span
              key={k}
              style={{
                display: 'inline-block',
                margin: '0 14px',
                color: keyWords ? (key ? '#ffd23f' : '#ffffff') : active ? '#ffd23f' : '#ffffff',
                transform: keyWords ? `translateY(${active ? -6 : 0}px) scale(${active ? 1.08 : 1})` : `translateY(${active ? -6 : 0}px)`,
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
