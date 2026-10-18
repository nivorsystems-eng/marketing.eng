import React from 'react';
import {continueRender, delayRender, random, staticFile} from 'remotion';
import {EASE, POWER4_OUT} from '../launch/motion';

// PRESS: the house art direction (owner chose "B", 2026-10-12). Printed motion: every frame reads like a freshly
// pulled risograph poster that moves. Original mix of the strongest current styles:
//  - Neo-Swiss editorial kinetic type: the type IS the animation, strict grid, big type and generous air.
//  - Brutalist data: the number is the hero, oversized condensed numerals, hard contrast, asymmetric.
//  - Riso print finish (2026 "authenticity over polish"): warm paper, 2 inks per scene, multiply overprint, halftone,
//    grain on one clock. No glow, no glass, no cyan-purple gradients (public critic rubrics hard-fail those).
//  - Hormozi edit energy: hard cuts as full-bleed colour-field "pulls", ink-registration shock as the punch, tape captions.
// Signature devices (ours): MISREGISTER PUNCH (the ghost ink jumps out of register on stressed words, snaps back),
// PRESS PULL (each cut is a fresh sheet sliding up from the bottom edge, speed-ramped), TAPE CAPTIONS (words on
// label-tape strips: readable on any field, never needs a glow or stroke).

export const PRESS_W = 1080;
export const PRESS_H = 1920;

/** Riso-style inks. Each scene uses PAPER + at most 2 inks (the medium's rule; more reads as a template). */
export const INK = {
  paper: '#EFE8DA', paperShade: '#E2D9C6', black: '#16130F',
  // Nivor (B2B launch films): editorial, confident
  vermillion: '#FF4B1F', ultramarine: '#2340FF',
  // Nivora (Gen-Z money): loud, fluorescent
  pink: '#FF4FA8', green: '#00A862', yellow: '#FFE21A',
} as const;
export type Brand = 'nivor' | 'nivora';
export const BRAND_INKS: Record<Brand, {a: string; b: string}> = {
  nivor: {a: INK.vermillion, b: INK.ultramarine},
  nivora: {a: INK.pink, b: INK.green},
};

export const DISPLAY = 'Archivo'; // variable: wdth 62–125, wght 100–900; condensed for numbers, expanded for words
export const SERIF = 'Instrument Serif'; // italic accent: the human/emotional word in a line
if (typeof document !== 'undefined') {
  const faces: [string, string, FontFaceDescriptors][] = [
    [DISPLAY, 'fonts/Archivo-var.woff2', {weight: '100 900', stretch: '62% 125%'}],
    [SERIF, 'fonts/InstrumentSerif.woff2', {style: 'normal'}],
    [SERIF, 'fonts/InstrumentSerif-Italic.woff2', {style: 'italic'}],
  ];
  for (const [family, file, desc] of faces) {
    const h = delayRender(`font ${family}`);
    const face = new FontFace(family, `url(${staticFile(file)}) format('woff2')`, desc);
    face.load().then(() => {
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(face);
      continueRender(h);
    });
  }
}

/** Locked type scale (layout critic: 6 sizes, no improvising). */
export const TYPE = {label: 40, body: 56, word: 110, head: 160, hero: 260, mega: 420} as const;
/** Grid: 90 px margins, safe box y 230–1340 (Shorts/TikTok/Reels UI), focal line y 820. */
export const GRID = {margin: 90, top: 230, bottom: 1340, focal: 820, col: (PRESS_W - 180) / 12} as const;

const grainSvg = (seed: number) => `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='linear' slope='2.4' intercept='-0.7'/><feFuncG type='linear' slope='2.4' intercept='-0.7'/><feFuncB type='linear' slope='2.4' intercept='-0.7'/><feFuncA type='linear' slope='0' intercept='1'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>`,
)}")`;
const GRAINS = [0, 1, 2].map((i) => grainSvg(i * 17 + 3));
const FIBRES = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='0.012 0.05' numOctaves='4' seed='11'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='linear' slope='0.35' intercept='0.8'/><feFuncG type='linear' slope='0.35' intercept='0.8'/><feFuncB type='linear' slope='0.35' intercept='0.8'/><feFuncA type='linear' slope='0' intercept='1'/></feComponentTransfer></filter><rect width='100%' height='100%' fill='#fff' filter='url(%23p)'/></svg>",
)}")`;

/** The sheet: a colour field with paper fibres (multiply) and a darker press edge. `color` defaults to paper. */
export const Sheet: React.FC<{color?: string; children?: React.ReactNode; style?: React.CSSProperties}> = ({color = INK.paper, children, style}) => (
  <div style={{position: 'absolute', inset: 0, background: color, overflow: 'hidden', ...style}}>
    <div style={{position: 'absolute', inset: 0, backgroundImage: FIBRES, backgroundSize: '600px 600px', mixBlendMode: 'multiply', opacity: 0.55, pointerEvents: 'none'}} />
    {children}
  </div>
);

/** Grain over everything, re-seeded on a 2-frame clock (one clock for every textural layer). Mount last, once. */
export const Grain: React.FC<{frame: number; opacity?: number}> = ({frame, opacity = 0.09}) => (
  <div style={{position: 'absolute', inset: 0, backgroundImage: GRAINS[Math.floor(frame / 2) % 3], backgroundSize: '300px 300px',
    mixBlendMode: 'overlay', opacity, pointerEvents: 'none'}} />
);

/** Misregistration envelope: 0 at rest, spikes on hits (2-frame attack, 9-frame snap back). */
export const registerShock = (frame: number, hits: number[]) =>
  Math.max(0, ...hits.map((h) => {
    const d = frame - h;
    return d < 0 || d > 11 ? 0 : d < 2 ? d / 2 : 1 - EASE((d - 2) / 9);
  }));

/**
 * Two-ink overprint. Renders `children(color)` twice: the ghost ink (multiply) sits `rest` px out of register and jumps
 * to `rest + shock * kick` on hits: the MISREGISTER PUNCH. The key ink stays put, so text stays readable.
 */
export const Overprint: React.FC<{frame: number; ink: string; ghost: string; hits?: number[]; rest?: [number, number]; kick?: number;
  children: (color: string) => React.ReactNode}> = ({frame, ink, ghost, hits = [], rest = [5, 3], kick = 22, children}) => {
  const s = registerShock(frame, hits);
  const a = random(`reg-${hits.find((h) => frame >= h && frame - h < 12) ?? 0}`) * Math.PI * 2;
  const dx = rest[0] + Math.cos(a) * kick * s;
  const dy = rest[1] + Math.sin(a) * kick * s;
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', inset: 0, transform: `translate(${dx}px, ${dy}px)`, mixBlendMode: 'multiply', opacity: 0.9}}>{children(ghost)}</div>
      <div style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply'}}>{children(ink)}</div>
    </div>
  );
};

/** PRESS PULL: the next sheet slides up from the bottom edge on a speed ramp (fast first 6 f, long settle). */
export const pull = (f: number, len = 14) => {
  const t = POWER4_OUT(Math.min(1, Math.max(0, f / len)));
  return {clipPath: `inset(${(1 - t) * 100}% 0 0 0)`, transform: `translateY(${(1 - t) * 60}px)`} as React.CSSProperties;
};

/** Halftone field (riso dots) inside a circle/rect; dot size grows toward the centre. */
export const Halftone: React.FC<{x: number; y: number; r: number; color: string; dot?: number; frame?: number; shape?: 'circle' | 'rect'}> = ({
  x, y, r, color, dot = 22, frame = 0, shape = 'circle',
}) => (
  <div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: shape === 'circle' ? '50%' : 0,
    backgroundImage: `radial-gradient(circle, ${color} ${dot * 0.36}px, transparent ${dot * 0.36 + 1}px)`, backgroundSize: `${dot}px ${dot}px`,
    backgroundPosition: `${(frame * 0.6) % dot}px 0px`, mixBlendMode: 'multiply',
    WebkitMaskImage: 'radial-gradient(circle, black 35%, rgba(0,0,0,0.25) 72%, transparent 100%)', maskImage: 'radial-gradient(circle, black 35%, rgba(0,0,0,0.25) 72%, transparent 100%)'}} />
);

/** TAPE CAPTION: one word on a label-tape strip, slightly rotated, slapped on with a 3-frame drop. */
export const Tape: React.FC<{text: string; f: number; at: number; color?: string; ink?: string; size?: number; rot?: number; style?: React.CSSProperties}> = ({
  text, f, at, color = INK.black, ink = INK.paper, size = 88, rot, style,
}) => {
  if (f < at) return null;
  const r = rot ?? (random(`tape-${text}-${at}`) - 0.5) * 5;
  const d = f - at;
  const drop = d < 3 ? 1.18 - 0.06 * d : 1;
  return (
    <span style={{display: 'inline-block', padding: `${size * 0.1}px ${size * 0.22}px ${size * 0.06}px`, background: color, color: ink, fontFamily: DISPLAY,
      fontWeight: 850, fontStretch: '88%', fontSize: size, lineHeight: 1, textTransform: 'uppercase', letterSpacing: '-0.01em',
      transform: `rotate(${r}deg) scale(${drop})`, boxShadow: '0 3px 0 rgba(0,0,0,0.18)', margin: '6px 8px', ...style}}>
      {text}
    </span>
  );
};

/** TAPE CAPTIONS (layout critic spec): one row centred in the caption band (y 1190–1320), ≤3 words and ≤16 chars per
 *  chunk, 96 px tape, key words 110 px on their meaning ink. Hidden in `hide` frame ranges (words already on screen). */
export const TapeCaptions: React.FC<{words: {w: string; s: number; e: number}[]; frame: number; fps: number; keys?: Record<string, string>;
  hide?: [number, number][]; base?: string; baseInk?: string}> = ({words, frame, fps, keys = {}, hide = [], base = INK.black, baseInk = INK.paper}) => {
  const chunks = React.useMemo(() => {
    const out: {w: string; s: number; e: number}[][] = [];
    let cur: {w: string; s: number; e: number}[] = [];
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
  if (hide.some(([a, b]) => frame >= a && frame < b)) return null;
  const s = frame / fps;
  const i = chunks.findIndex((c, k) => s >= c[0].s - 0.03 && s < (chunks[k + 1]?.[0].s ?? c[c.length - 1].e + 0.35));
  if (i < 0) return null;
  const c = chunks[i];
  return (
    <div style={{position: 'absolute', left: 90, width: 840, top: 1190, height: 130, display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'nowrap'}}>
      {c.map((w, k) => {
        const key = keys[w.w.toLowerCase().replace(/[^a-z0-9$%']/g, '')];
        return (
          <Tape key={`${i}-${k}`} text={w.w.replace(/[.,!?;:]+$/, '')} f={frame} at={Math.round(w.s * fps) - 1} size={key ? 110 : 96}
            color={key ?? base} ink={key ? (key === INK.ultramarine ? INK.paper : INK.black) : baseInk} />
        );
      })}
    </div>
  );
};
