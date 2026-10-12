import React from 'react';
import {continueRender, delayRender, Easing, interpolate, spring, staticFile} from 'remotion';

// SaaS launch-film design system (kit/BLUEPRINT-MAX.md §motion, video-playbook §5): tokens, easing, type, and the small
// building blocks every scene uses (stage background, cards, counters, kinetic words, captions).

export const W = 1080;
export const H = 1920;
export const FPS = 30;

export const C = {
  bg0: '#0A0C12', bg1: '#121622', line: '#262C3B', hi: '#F5F7FB', mut: '#8B94A8',
  violet: '#7C5CFF', cyan: '#22D3EE', red: '#F43F5E', green: '#34D399', gold: '#F5B941', burgundy: '#7A1F2B',
};

export const E = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  io: Easing.bezier(0.65, 0, 0.35, 1),
  std: Easing.bezier(0.4, 0, 0.2, 1),
};
export const SNAPPY = {damping: 18, stiffness: 220, mass: 0.8};
export const SOFT = {damping: 26, stiffness: 120, mass: 1};

/** 0→1 between frames a and b with an easing (clamped). */
export const tw = (f: number, a: number, b: number, e: (x: number) => number = E.out) =>
  interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
export const sp = (f: number, cfg = SNAPPY) => (f < 0 ? 0 : spring({frame: f, fps: FPS, config: cfg}));

export const SANS = 'Inter Tight';
export const MONO = 'JetBrains Mono';
if (typeof document !== 'undefined') {
  for (const [family, file, weight] of [[SANS, 'fonts/InterTight.woff2', '100 900'], [MONO, 'fonts/JetBrainsMono.woff2', '700']] as const) {
    const h = delayRender(`font ${family}`);
    const face = new FontFace(family, `url(${staticFile(file)}) format('woff2')`, {weight});
    face.load().then(() => {
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(face);
      continueRender(h);
    });
  }
}

/** Fine film-noise texture (static SVG turbulence), used on the stage, cards and stamps for a printed, premium surface. */
export const NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='1.15' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>",
)}")`;

/** Dark stage: base gradient, a section-coloured glow, a faint perspective grid, slow particles and grain. */
export const Stage: React.FC<{frame: number; glow: string; glow2?: string; children?: React.ReactNode; drift?: number}> = ({frame, glow, glow2 = C.cyan, children}) => {
  const t = frame / FPS;
  return (
    <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse 120% 90% at 50% 35%, #111526 0%, ${C.bg0} 55%, #05060A 100%)`, overflow: 'hidden'}}>
      {/* key light + rim light, drifting slowly */}
      <div style={{position: 'absolute', inset: -240, background: `radial-gradient(ellipse 58% 42% at ${48 + Math.sin(t * 0.3) * 6}% ${40 + Math.cos(t * 0.2) * 3}%, ${glow}52 0%, ${glow}1c 38%, transparent 68%)`}} />
      <div style={{position: 'absolute', inset: -240, background: `radial-gradient(ellipse 38% 28% at ${72 + Math.cos(t * 0.25) * 7}% 80%, ${glow2}26 0%, transparent 70%)`}} />
      {/* soft volumetric beam */}
      <div style={{position: 'absolute', left: -300, top: -400, width: 900, height: 2600, transform: `rotate(${18 + Math.sin(t * 0.15) * 2}deg)`, transformOrigin: '50% 0%',
        background: `linear-gradient(90deg, transparent, ${glow}12 40%, rgba(255,255,255,0.05) 50%, ${glow}12 60%, transparent)`, filter: 'blur(30px)', mixBlendMode: 'screen'}} />
      {/* perspective floor: fine lines that fade to a lit horizon */}
      <div style={{position: 'absolute', left: -540, right: -540, top: 1180, height: 1400, transform: 'perspective(900px) rotateX(64deg)', transformOrigin: '50% 0%',
        backgroundImage: `linear-gradient(${C.line}aa 1px, transparent 1px), linear-gradient(90deg, ${C.line}aa 1px, transparent 1px)`,
        backgroundSize: '72px 72px', backgroundPosition: `0 ${(t * 36) % 72}px`, WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 75%)', maskImage: 'linear-gradient(to bottom, black 0%, transparent 75%)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 1170, height: 2, background: `linear-gradient(90deg, transparent, ${glow}88, transparent)`, filter: 'blur(1px)', opacity: 0.6}} />
      {/* depth-of-field bokeh: near = big + soft, far = small + sharp */}
      {Array.from({length: 22}, (_, i) => {
        const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
        const near = r2 > 0.72;
        const size = near ? 26 + r2 * 34 : 3 + r2 * 5;
        const y = (1 - ((t * (near ? 22 : 9) * (0.6 + r1) + r1 * 1900) % 1900) / 1900) * 1900;
        return <div key={i} style={{position: 'absolute', left: r1 * W, top: y, width: size, height: size, borderRadius: '50%',
          background: `radial-gradient(circle, ${i % 3 ? glow : glow2} 0%, transparent 70%)`, opacity: near ? 0.22 : 0.5, filter: near ? 'blur(6px)' : 'blur(0.6px)'}} />;
      })}
      {children}
      {/* vignette + fine grain over everything */}
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)', pointerEvents: 'none'}} />
      <div style={{position: 'absolute', inset: 0, backgroundImage: NOISE, backgroundSize: '240px 240px', backgroundPosition: `${(frame * 37) % 240}px ${(frame * 53) % 240}px`,
        opacity: 0.06, mixBlendMode: 'overlay', pointerEvents: 'none'}} />
    </div>
  );
};

/** A floating UI card (glass surface, border, glow). */
export const Card: React.FC<{x: number; y: number; w: number; h: number; glow?: string; children?: React.ReactNode; style?: React.CSSProperties; radius?: number}> = ({
  x, y, w, h, glow = C.violet, children, style, radius = 34,
}) => (
  <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: radius, overflow: 'hidden',
    background: 'linear-gradient(165deg, rgba(30,35,52,0.92) 0%, rgba(16,19,30,0.94) 55%, rgba(11,13,21,0.96) 100%)',
    boxShadow: [
      'inset 0 1px 0 rgba(255,255,255,0.14)', // top edge catches the light
      'inset 0 0 0 1px rgba(255,255,255,0.06)', // hairline inner border
      'inset 0 -20px 40px rgba(0,0,0,0.25)', // depth at the bottom
      '0 2px 6px rgba(0,0,0,0.35)', '0 28px 70px -12px rgba(0,0,0,0.7)', // contact + ambient shadow
      `0 0 90px ${glow}2e`, `0 0 0 1px ${glow}22`,
    ].join(', '), ...style}}>
    {/* surface sheen + fine texture */}
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0) 38%)', pointerEvents: 'none'}} />
    <div style={{position: 'absolute', inset: 0, backgroundImage: NOISE, backgroundSize: '240px 240px', opacity: 0.05, mixBlendMode: 'overlay', pointerEvents: 'none'}} />
    {children}
  </div>
);

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Kinetic text: word-pop (stagger per word) or mask-rise. */
export const Kinetic: React.FC<{text: string; f: number; at: number; size: number; color?: string; x?: number; y: number; weight?: number; style?: 'pop' | 'rise'; mono?: boolean; align?: 'center' | 'left'; width?: number; spacing?: number}> = ({
  text, f, at, size, color = C.hi, x = 540, y, weight = 800, style = 'pop', mono = false, align = 'center', width = 900, spacing = -0.02,
}) => {
  const words = text.split(' ');
  return (
    <div style={{position: 'absolute', left: align === 'center' ? x - width / 2 : x, top: y, width, textAlign: align, fontFamily: mono ? MONO : SANS, fontWeight: weight,
      fontSize: size, lineHeight: 1.04, letterSpacing: `${spacing}em`, color, overflow: style === 'rise' ? 'hidden' : 'visible', fontVariantNumeric: 'tabular-nums',
      textShadow: '0 2px 0 rgba(0,0,0,0.25), 0 18px 48px rgba(0,0,0,0.55)'}}>
      {words.map((w, i) => {
        const t0 = at + i * 2;
        const p = style === 'pop' ? sp(f - t0) : tw(f, t0, t0 + 8);
        const yy = style === 'pop' ? (1 - p) * 24 : (1 - p) * size;
        const sc = style === 'pop' ? 0.85 + 0.15 * Math.min(1, p) : 1;
        return (
          <span key={i} style={{display: 'inline-block', marginRight: '0.24em', opacity: style === 'pop' ? Math.min(1, p * 1.5) : 1, transform: `translateY(${yy}px) scale(${sc})`,
            filter: p < 0.85 ? `blur(${(1 - Math.min(1, p)) * 8}px)` : undefined}}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Small muted caveat line that mask-rises (honesty labels). */
export const Caveat: React.FC<{text: string; f: number; at: number; y: number; color?: string; x?: number; w?: number}> = ({text, f, at, y, color = C.mut, x = 540, w = 900}) => {
  const p = tw(f, at, at + 8);
  return (
    <div style={{position: 'absolute', left: x - w / 2, top: y, width: w, height: 110, overflow: 'hidden', textAlign: 'center'}}>
      <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 40, lineHeight: 1.3, color, transform: `translateY(${(1 - p) * 110}px)`, letterSpacing: '0.015em', textShadow: '0 2px 12px rgba(0,0,0,.6)', textWrap: 'balance'} as React.CSSProperties}>
        <span style={{display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: color, marginRight: 14, verticalAlign: 'middle', opacity: 0.8}} />{text}
      </div>
    </div>
  );
};

/** Stamp that slams on (scale 2.2 → 1) with a slight tilt. */
export const Stamp: React.FC<{text: string; f: number; at: number; x: number; y: number; color?: string; size?: number; rot?: number}> = ({text, f, at, x, y, color = C.red, size = 96, rot = -12}) => {
  if (f < at) return null;
  const s = interpolate(f - at, [0, 4, 8], [2.2, 0.94, 1], {extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${s})`, padding: '12px 38px', border: `8px solid ${color}`,
      borderRadius: 18, color, fontFamily: SANS, fontWeight: 800, fontSize: size, letterSpacing: '0.03em', background: `${C.bg0}d9`, whiteSpace: 'nowrap',
      boxShadow: `inset 0 0 0 5px ${C.bg0}, inset 0 0 0 7px ${color}88, 0 0 60px ${color}55, 0 20px 40px rgba(0,0,0,.5)`, opacity: Math.min(1, (f - at) / 2),
      textShadow: `0 0 30px ${color}66`, overflow: 'hidden'}}>
      {text}
      {/* worn-ink texture laid over the stamp (keeps it fully visible) */}
      <div style={{position: 'absolute', inset: 0, backgroundImage: NOISE, backgroundSize: '160px 160px', mixBlendMode: 'multiply', opacity: 0.32, pointerEvents: 'none'}} />
    </div>
  );
};

/** Diagonal strike-through that draws across a box. */
export const Strike: React.FC<{f: number; at: number; x: number; y: number; w: number; color?: string}> = ({f, at, x, y, w, color = C.red}) => {
  const p = tw(f, at, at + 8);
  return <div style={{position: 'absolute', left: x - w / 2, top: y, width: w * p, height: 12, borderRadius: 6, background: color, transform: 'rotate(-6deg)', transformOrigin: '0 50%', boxShadow: `0 0 24px ${color}`}} />;
};
