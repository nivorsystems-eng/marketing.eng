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

/** Owner rule (2026-10-12): a number on screen is never still.
 *  LiveNumber rolls in per digit like an odometer (from → to over at..at+dur, thin-peak ease) and then stays alive until
 *  it exits: a visible breath (±2.5%), a kick on every frame in `hits` (cue words; else a soft kick every `beat` frames,
 *  ≤1.5 s), a light sweep, velocity blur on fast-spinning digits (no 30 fps strobe), and an exit (scale-down + blur).
 *  mode 'fact' (default): the value never changes after it lands (fixed facts: $30–$150, 37.8×, $25/mo).
 *  mode 'accrue': keeps ticking up by `drift` per second (balances, counters). Honest-numbers rule: only for live totals.
 *  format: 'int' 1,234,567 · 'short' 10M / 2.5K · 'range' needs `to2` ($30–$150). Width is padded to the final value,
 *  so the number never slides sideways while it counts. */
export const LiveNumber: React.FC<{f: number; at: number; to: number; from?: number; dur?: number; size: number; color?: string;
  prefix?: string; suffix?: string; decimals?: number; mode?: 'fact' | 'accrue'; drift?: number; hits?: number[]; beat?: number; out?: number;
  format?: 'int' | 'short' | 'range'; to2?: number; glow?: string; x?: number; y: number; mono?: boolean; font?: React.CSSProperties; sweep?: boolean}> = ({
  f, at, to, from = 0, dur = 24, size, color = C.hi, prefix = '', suffix = '', decimals = 0, mode = 'fact', drift = 0, hits, beat = 40, out,
  format = 'int', to2, glow, x = W / 2, y, mono = true, font, sweep: showSweep = true,
}) => {
  if (f < at - 1) return null;
  const k = tw(f, at, at + dur, Easing.bezier(0.83, 0, 0.17, 1));
  const kPrev = tw(f - 1, at, at + dur, Easing.bezier(0.83, 0, 0.17, 1));
  const settled = Math.max(0, f - at - dur);
  const live = mode === 'accrue' ? drift * (settled / FPS) : 0;
  const lineH = size * 1.05;
  // a number string → odometer cells; non-digits render as plain glyphs
  const roll = (value: number, final: number, dec: number, short: boolean, key: string, speed: number) => {
    let div = 1;
    let suf = '';
    if (short) {
      const ref = Math.abs(final);
      [div, suf] = ref >= 1e9 ? [1e9, 'B'] : ref >= 1e6 ? [1e6, 'M'] : ref >= 1e3 ? [1e3, 'K'] : [1, ''];
      dec = Number.isInteger(final / div) ? 0 : 1;
    }
    const sc = 10 ** dec;
    const n = Math.max(0, (value / div) * sc);
    const finalDigits = Math.max(dec + 1, Math.floor(Math.abs(final / div) * sc).toString().length);
    const str = Math.floor(n).toString().padStart(finalDigits, '0');
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < str.length; i++) {
      const p = str.length - 1 - i;
      const leading = p >= dec + 1 && Math.floor(n / 10 ** p) === 0; // leading zero: reserve width, stay invisible
      const unit = 10 ** p;
      const low = (n % unit) / unit;
      const pos = (Math.floor(n / unit) % 10) + (p === 0 ? n % 1 : Math.max(0, (low - 0.9) / 0.1));
      const spin = Math.min(1, (speed * sc) / div / unit / 3); // digits per frame at this place
      cells.push(
        <span key={`${key}${i}`} style={{display: 'inline-block', height: lineH, overflow: 'hidden', verticalAlign: 'top', opacity: leading ? 0 : 1}}>
          <span style={{display: 'block', transform: `translateY(${-pos * lineH}px)`, filter: spin > 0.5 ? `blur(${Math.min(3, (spin * size) / 120)}px)` : undefined}}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, j) => <span key={j} style={{display: 'block', height: lineH, lineHeight: `${lineH}px`}}>{d}</span>)}
          </span>
        </span>,
      );
      if (dec && p === dec) cells.push(<span key={`${key}d${i}`}>.</span>);
      if (!short && p > dec && (p - dec) % 3 === 0 && !leading) cells.push(<span key={`${key}c${i}`}>,</span>);
    }
    return <>{cells}{suf}</>;
  };
  const speed = Math.abs((to - from) * (k - kPrev));
  const v = from + (to - from) * k + live;
  const body = format === 'range' && to2 !== undefined
    ? <>{prefix}{roll(v, to, decimals, false, 'a', speed)}–{prefix}{roll(from + (to2 - from) * k, to2, decimals, false, 'b', speed)}{suffix}</>
    : <>{prefix}{roll(v, to, decimals, format === 'short', 'a', speed)}{suffix}</>;
  // kicks: on cue-word hits if given, else a metronome under the 1.5 s limit; soft 3-frame attack, 10-frame release
  const kickAt = (d: number) => (d < 0 ? 0 : d < 3 ? d / 3 : Math.max(0, 1 - (d - 3) / 10));
  const kick = settled <= 0 ? 0 : hits && hits.length
    ? Math.max(0, ...hits.map((h) => kickAt(f - h)))
    : kickAt(settled % beat);
  const t = f / FPS;
  const exit = out !== undefined ? tw(f, out, out + 8, E.in) : 0;
  const breathe = 1 + 0.025 * Math.sin(t * 2.2) * Math.min(1, settled / 10) + 0.07 * kick + (1 - k) * 0.06 * Math.sin(k * Math.PI) - 0.15 * exit;
  const sweep = ((f - at) % 54) / 54;
  return (
    <div style={{position: 'absolute', left: x - 540, width: W, top: y - lineH / 2, textAlign: 'center', fontFamily: mono ? MONO : SANS, fontWeight: mono ? 700 : 800,
      fontSize: size, color, lineHeight: `${lineH}px`, letterSpacing: '-0.03em', transform: `scale(${breathe}) rotate(${0.6 * Math.sin(t * 1.3)}deg)`,
      opacity: Math.min(1, (f - at + 2) / 3) * (1 - exit), filter: exit > 0 ? `blur(${exit * 12}px)` : undefined,
      textShadow: glow ? `0 0 ${40 + 40 * kick}px ${glow}88` : undefined, fontVariantNumeric: 'tabular-nums', ...font}}>
      <span style={{position: 'relative', display: 'inline-block'}}>
        {body}
        {showSweep && <span style={{position: 'absolute', inset: 0, background: `linear-gradient(105deg, transparent ${sweep * 140 - 30}%, rgba(255,255,255,0.4) ${sweep * 140 - 20}%, transparent ${sweep * 140 - 10}%)`,
          mixBlendMode: 'overlay', pointerEvents: 'none'}} />}
      </span>
    </div>
  );
};
