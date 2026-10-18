import React from 'react';
import {Easing, interpolate, random, spring} from 'remotion';
import {C, FPS, SANS, W} from './kit';

// Motion layer (2026-10-12 research round). Sources, credited in lab/references/motion-research-2026-10-12.md:
//  - klik-anim craft laws: thin-peak easing, measured spring presets, zero-static frames, nothing enters from scale(0),
//    boundaries continue (incoming element on stage within 2 f of a cut), device ledger (no move reused unvaried).
//  - Jack Roberts motion skill (MIT): every beat = hard cut + speed ramp (already moving at f0, power4-out settle ~36 f).
//  - Hormozi caption convention (vendor breakdowns + critics' spec): uppercase 900, thick black stroke, 1–3 words, key word
//    coloured by meaning and scaled ×1.3.
// Owner rule: something visibly moves at least every 1.5 s (45 f); numbers never sit still.

// ---- curves: define once, never inline ----
export const EASE = Easing.bezier(0.83, 0, 0.17, 1); // thin-peak: wind-up, burst, long settle (default travel)
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1); // entrances
export const EASE_IN = Easing.bezier(0.7, 0, 0.84, 0); // exits only (exits run ~65% of the entry)
export const WHIP = Easing.bezier(0.9, 0, 0.1, 1); // slams, whip-pans, transitions
export const POWER4_OUT = (x: number) => 1 - (1 - x) ** 4; // speed-ramp settle
export const SPRING = {
  snap: {damping: 13, stiffness: 180, mass: 0.6}, // ~8% overshoot, settles 12 f: UI presses, chips
  bounce: {damping: 9, stiffness: 150, mass: 0.8}, // ~24%: hero/stat lands only
  smooth: {damping: 26, stiffness: 120, mass: 1}, // 0%: panels, cards near text
  heavy: {damping: 16, stiffness: 80, mass: 1.6}, // ~4%, 28 f: big cards, full-frame objects
} as const;
export const hit = (f: number, at: number, preset: keyof typeof SPRING = 'snap') => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: SPRING[preset]}));
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const lerp = (f: number, a: number, b: number, from: number, to: number, ease = EASE) => interpolate(f, [a, b], [from, to], {...clamp, easing: ease});

/** Entrance without a scale(0) portal: starts at 0.92 with opacity 0, arrives on a spring. */
export const enter = (f: number, at: number, preset: keyof typeof SPRING = 'snap') => {
  const p = hit(f, at, preset);
  return {opacity: Math.min(1, (f - at + 1) / 3), transform: `scale(${0.92 + 0.08 * p})`, p};
};

// ---- the beat: hard cut + speed ramp ----
/** Ramp variants rotate per beat so twelve cuts never feel the same (device ledger). */
const RAMPS = [
  {scale: [1.12, 1], x: [0, 0], y: [0, 0], rot: [0, 0]},
  {scale: [1.06, 1], x: [-140, 0], y: [0, 0], rot: [0, 0]},
  {scale: [0.9, 1], x: [0, 0], y: [80, 0], rot: [0, 0]},
  {scale: [1.08, 1], x: [120, 0], y: [0, 0], rot: [-2.5, 0]},
  {scale: [1.16, 1], x: [0, 0], y: [-60, 0], rot: [0, 0]},
  {scale: [1.04, 1], x: [0, 0], y: [0, 0], rot: [3, 0]},
] as const;
export const rampStyle = (f: number, variant: number, len = 36): React.CSSProperties => {
  const r = RAMPS[((variant % RAMPS.length) + RAMPS.length) % RAMPS.length];
  const t = POWER4_OUT(Math.min(1, Math.max(0, f / len)));
  const m = (a: readonly number[]) => a[0] + (a[1] - a[0]) * t;
  const fast = Math.max(0, 1 - f / 8); // the first ~8 frames are the fast part → directional smear
  return {transform: `translate(${m(r.x)}px, ${m(r.y)}px) scale(${m(r.scale)}) rotate(${m(r.rot)}deg)`, transformOrigin: '50% 45%',
    filter: fast > 0.05 ? `blur(${fast * 6}px)` : undefined};
};

// ---- camera punch: zoom hit on stressed words (Hormozi punch-in, ×1.1–1.2 in 2–4 f) ----
/** Returns a scale multiplier; hits = absolute frames of stressed words. Alternates punch strength per hit. */
export const punch = (frame: number, hits: number[]) => {
  let s = 1;
  hits.forEach((h, i) => {
    const d = frame - h;
    if (d < 0 || d > 40) return;
    const amp = i % 3 === 2 ? 0.16 : i % 2 ? 0.08 : 0.11;
    // 3-frame attack, hold-and-ease release so the punched framing reads, then settles back
    const env = d < 3 ? d / 3 : Math.max(0, 1 - EASE((d - 3) / 30));
    s += amp * env;
  });
  return s;
};
/** Tiny screen shake for slams/stamps (2–3 px, decays in 8 f). Deterministic. */
export const shake = (frame: number, hits: number[], px = 3) => {
  let x = 0;
  let y = 0;
  hits.forEach((h) => {
    const d = frame - h;
    if (d < 0 || d > 8) return;
    const a = px * (1 - d / 8);
    x += (random(`sx${h}-${d}`) - 0.5) * 2 * a;
    y += (random(`sy${h}-${d}`) - 0.5) * 2 * a;
  });
  return `translate(${x}px, ${y}px)`;
};

// ---- idle life for anything that holds: nothing parked is ever frozen ----
/** Bob 4 px + ±0.5° micro-rotation + ±1% breathe, phase-offset by seed. Use as an extra transform on held elements. */
export const alive = (frame: number, seed: string, amt = 1) => {
  const ph = random(seed) * Math.PI * 2;
  const t = frame / FPS;
  return `translateY(${Math.sin(t * 1.7 + ph) * 4 * amt}px) rotate(${Math.sin(t * 1.1 + ph) * 0.5 * amt}deg) scale(${1 + Math.sin(t * 2.3 + ph) * 0.01 * amt})`;
};

/** Beat clock audit (dev aid): given every planned visible event (absolute frames), list gaps > 45 f (1.5 s). */
export const stillGaps = (events: number[], total: number, max = 45) => {
  const e = [...new Set(events)].sort((a, b) => a - b);
  const pts = [12, ...e.filter((x) => x > 12), total]; // frame 0–12 = thumbnail hold
  const out: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > max) out.push([pts[i - 1], pts[i]]);
  return out;
};

// ---- Hormozi captions (layout critic spec, 2026-10-12) ----
export type CapWord = {w: string; s: number; e: number};
/** Colour by meaning: money green, cost red, reward gold, product cyan, brand violet. */
export const MEANING: Record<string, string> = {money: C.green, cost: C.red, reward: C.gold, product: C.cyan, brand: C.violet};
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9$%]/g, '');
/**
 * 96 px / 900 / uppercase / 10 px black stroke, centred x 540, band y 1190–1320 (inside the Shorts+TikTok+Reels safe box).
 * 1–3 words and ≤16 chars per chunk; chunks break at punctuation. Only `keys` words get colour (+30% size).
 * A chunk pops in (0.9 → 1, 4 f); the spoken word lifts slightly. `hideWhen` frames ranges hide captions where the same
 * words are already on screen (no-repeat rule).
 */
export const HormoziCaptions: React.FC<{words: CapWord[]; frame: number; keys?: Record<string, keyof typeof MEANING>; hide?: [number, number][]; y?: number}> = ({
  words, frame, keys = {}, hide = [], y = 1255,
}) => {
  const chunks = React.useMemo(() => {
    const out: CapWord[][] = [];
    let cur: CapWord[] = [];
    words.forEach((w, i) => {
      cur.push(w);
      const next = words[i + 1];
      const len = cur.map((c) => c.w).join(' ').length;
      if (cur.length >= 3 || /[.,!?;:]$/.test(w.w) || (next && len + 1 + next.w.length > 16) || (next && next.s - w.e > 0.35)) {
        out.push(cur);
        cur = [];
      }
    });
    if (cur.length) out.push(cur);
    return out;
  }, [words]);
  const s = frame / FPS;
  if (hide.some(([a, b]) => frame >= a && frame < b)) return null;
  const i = chunks.findIndex((c, k) => s >= c[0].s - 0.03 && s < (chunks[k + 1]?.[0].s ?? c[c.length - 1].e + 0.35));
  if (i < 0) return null;
  const c = chunks[i];
  const age = frame - Math.round(c[0].s * FPS);
  const pop = 0.9 + 0.1 * Math.min(1, spring({frame: Math.max(0, age), fps: FPS, config: SPRING.snap}));
  return (
    <div style={{position: 'absolute', left: 90, width: W - 180, top: y - 70, height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexWrap: 'wrap', gap: '0 22px', transform: `scale(${pop})`}}>
      {c.map((w, k) => {
        const key = keys[norm(w.w)];
        const on = s >= w.s - 0.02 && s < w.e + 0.05;
        const col = key ? MEANING[key] : C.hi;
        return (
          <span key={k} style={{display: 'inline-block', fontFamily: SANS, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.02em', lineHeight: 1,
            fontSize: key ? 124 : 96, color: col, WebkitTextStroke: '10px #000', paintOrder: 'stroke fill',
            textShadow: '0 6px 0 rgba(0,0,0,.55), 0 12px 30px rgba(0,0,0,.6)',
            transform: `translateY(${on ? -6 : 0}px) scale(${on && key ? 1.06 : 1})`} as React.CSSProperties}>
            {w.w.replace(/[.,!?;:]+$/, '')}
          </span>
        );
      })}
    </div>
  );
};
