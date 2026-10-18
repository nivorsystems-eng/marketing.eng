import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Img, interpolate, spring, staticFile, useCurrentFrame} from 'remotion';
import {EASE, EASE_IN, EASE_OUT} from '../launch/motion';
import {NOISE} from '../launch/kit';

// CHRISTMAS UNLOCKED — launch film v2 (v1 failed motion audit: camera push + event punches, Found-it beat, live end card)
// was: launch film v1 (Nivor client sample, 2026-10-15). Lead: Josh, christmasunlocked.com,
// goals "Sales, Leads, follows, favorites". Brief + research: ~/badads/christmas-unlocked/BRIEF.md.
// Their brand, not ours: wine / cream / gold, Georgia-like serif, padlock "O". (Nivor glass stays exclusively Nivor's.)
// Product-as-hero pattern: category inside 3 s, before/after, the product doing its thing, founder line, one CTA + follow.
//   0–108     hook: "This year, Christmas is a puzzle." + category pill (f 36) + padlock opens (f 78)
//   108–180   before: "Most kids just wait." days roll 14→1, colour drained, clock ticks
//   180–234   after: colour blooms back, "Yours will be too busy chasing it."
//   234–558   the product on one phone: Christmas Key (234) → snow-globe clue (342) → Santa chat (450)
//   558–666   Christmas morning finale: QR scan + each child's wrapping paper
//   666–756   founder: Josh, dad of 5 (his own words from the site)
//   756–900   end card: wordmark unlocks, URL, "Price doubles after Nov 1", follow + save
// Sound: scripts/sfx_christmasunlocked.py (timings = T below). Carol of the Bells ostinato (public-domain melody).

export const CU_FRAMES = 900;
const FPS = 30;
export const T = {before: 108, after: 180, key: 234, clue: 342, santa: 450, finale: 558, founder: 666, end: 756};
const C = {wine: '#4A0B14', wine2: '#7A1424', red: '#A3182C', cream: '#F7F0E1', gold: '#E8C766', gold2: '#C9A24A', ink: '#2A0A10', green: '#2F6B3A'};
const SERIF = 'Libre Baskerville';
const SANS = 'Inter Tight';
const IMG = (n: string) => staticFile(`clients/christmas-unlocked/${n}`);

if (typeof document !== 'undefined') {
  for (const [file, desc] of [['fonts/LibreBaskerville-Bold.woff2', {weight: '700'}], ['fonts/LibreBaskerville-Italic.woff2', {style: 'italic', weight: '400'}]] as const) {
    const h = delayRender(`font ${file}`);
    const face = new FontFace(SERIF, `url(${staticFile(file)}) format('woff2')`, desc);
    face.load().then(() => {
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(face);
      continueRender(h);
    });
  }
}

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) =>
  interpolate(f, [a, b], [from, to], {...clamp, easing});
const sp = (f: number, at: number, damping = 18, stiffness = 140) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: {damping, stiffness}}));
/** lands 0.92→1 with a blur-in, never from scale(0) */
const land = (f: number, at: number, dy = 26): React.CSSProperties => {
  const k = sp(f, at, 20, 130);
  return {opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * dy}px) scale(${0.92 + 0.08 * k})`, filter: `blur(${(1 - k) * 6}px)`};
};
/** a parked thing keeps breathing */
const alive = (f: number, seed: number, amt = 1) =>
  `translate(${Math.sin(f / 37 + seed) * 3 * amt}px, ${Math.cos(f / 43 + seed * 2) * 4 * amt}px) rotate(${Math.sin(f / 61 + seed) * 0.5 * amt}deg)`;
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ------------------------------------------------------------------ stage: wine room, warm bokeh, falling snow
const Bokeh: React.FC<{f: number; n?: number; warm?: number}> = ({f, n = 22, warm = 1}) => (
  <AbsoluteFill style={{overflow: 'hidden'}}>
    {Array.from({length: n}, (_, i) => {
      const r = 40 + rnd(i) * 120;
      const x = rnd(i + 50) * 1180 - 50 + Math.sin(f / 90 + i) * 18;
      const y = rnd(i + 90) * 2000 - 40 - f * (0.15 + rnd(i + 7) * 0.25);
      const gold = rnd(i + 3) > 0.35;
      const tw = 0.5 + 0.5 * Math.sin(f / (14 + rnd(i) * 20) + i);
      return (
        <div key={i} style={{position: 'absolute', left: x - r, top: ((y % 2000) + 2000) % 2000 - r, width: r * 2, height: r * 2, borderRadius: '50%',
          background: gold ? `radial-gradient(circle, rgba(255,214,140,${0.55 * warm}), rgba(255,190,90,0) 68%)` : `radial-gradient(circle, rgba(255,120,110,${0.4 * warm}), rgba(255,90,90,0) 68%)`,
          opacity: 0.35 + 0.45 * tw, filter: 'blur(4px)'}} />
      );
    })}
  </AbsoluteFill>
);

const Snow: React.FC<{f: number; n?: number; o?: number}> = ({f, n = 70, o = 1}) => (
  <AbsoluteFill style={{pointerEvents: 'none', opacity: o}}>
    {Array.from({length: n}, (_, i) => {
      const z = 0.4 + rnd(i + 11) * 0.9;
      const s = 3 + z * 7;
      const sp_ = 1.2 + z * 2.6;
      const y = ((rnd(i + 31) * 2100 + f * sp_) % 2100) - 90;
      const x = rnd(i + 71) * 1080 + Math.sin(f / (26 + z * 20) + i) * 26 * z;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: '#FFF8EE', opacity: 0.35 + z * 0.45, filter: `blur(${z < 0.7 ? 1.6 : 0.4}px)`}} />;
    })}
  </AbsoluteFill>
);

const Stage: React.FC<{f: number; sat?: number; light?: number; children?: React.ReactNode}> = ({f, sat = 1, light = 1, children}) => (
  <AbsoluteFill style={{background: `radial-gradient(120% 80% at 50% 42%, ${C.wine2} 0%, ${C.wine} 55%, #24050A 100%)`, filter: `saturate(${sat}) brightness(${light})`}}>
    <Bokeh f={f} />
    <AbsoluteFill style={{transform: 'translateY(50px)'}}>{children}</AbsoluteFill>
    <Snow f={f} />
    <AbsoluteFill style={{backgroundImage: NOISE, opacity: 0.07, mixBlendMode: 'overlay'}} />
    <AbsoluteFill style={{background: 'radial-gradient(130% 90% at 50% 45%, rgba(0,0,0,0) 55%, rgba(10,0,2,0.55) 100%)'}} />
  </AbsoluteFill>
);

/** a framed photo card (their own imagery is small, so it's shown framed, never blown up full-bleed) */
const Photo: React.FC<{src: string; x: number; y: number; w: number; h: number; pos?: string; zoom?: number; f: number; seed?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({
  src, x, y, w, h, pos = '50% 50%', zoom = 1, f, seed = 0, style, children,
}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 34, overflow: 'hidden', transform: alive(f, seed, 0.7),
    boxShadow: `0 0 0 3px ${C.gold}, 0 0 0 9px rgba(232,199,102,0.18), 0 40px 90px rgba(10,0,4,0.6)`, ...style}}>
    <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${zoom})`, transformOrigin: pos}} />
    {children}
  </div>
);

const Head: React.FC<{children: React.ReactNode; y: number; size?: number; style?: React.CSSProperties}> = ({children, y, size = 76, style}) => (
  <div style={{position: 'absolute', left: 70, right: 70, top: y, textAlign: 'center', fontFamily: SERIF, fontWeight: 700, fontSize: size, lineHeight: 1.18,
    color: C.cream, textShadow: '0 4px 24px rgba(20,0,5,0.6)', letterSpacing: -0.5, ...style}}>{children}</div>
);
const Gold: React.FC<{children: React.ReactNode; f: number; italic?: boolean}> = ({children, f, italic}) => (
  <span style={{color: C.gold, fontStyle: italic ? 'italic' : 'normal', fontWeight: italic ? 400 : 700,
    backgroundImage: `linear-gradient(100deg, #F4D987 0%, ${'#F4D987'} ${(f * 2.2) % 260 - 60}%, #FFF4C8 ${(f * 2.2) % 260 - 40}%, #F4D987 ${(f * 2.2) % 260 - 20}%, #F4D987 100%)`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent'}}>{children}</span>
);

/** the padlock from their wordmark; open: 0 closed → 1 shackle up and swung */
const Lock: React.FC<{size: number; open: number; color?: string; stroke?: number}> = ({size, open, color = C.gold, stroke = 3}) => (
  <svg width={size} height={size * 1.25} viewBox="-16 -22 32 44" style={{overflow: 'visible'}}>
    <g transform={`translate(${8 * open} ${-7 * open}) rotate(${-28 * open} 8 -4)`}>
      <path d="M-8 -4 Q-8 -14 0 -14 Q8 -14 8 -4" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
    </g>
    <rect x={-13} y={-4} width={26} height={24} rx={4} fill="none" stroke={color} strokeWidth={stroke} />
    <circle cx={0} cy={4} r={3.5} fill={color} />
    <path d="M0 7 L-3 15 L3 15 Z" fill={color} />
  </svg>
);

const Sparkle: React.FC<{f: number; at: number; x: number; y: number; n?: number; r?: number}> = ({f, at, x, y, n = 14, r = 220}) => {
  if (f < at || f > at + 34) return null;
  const k = (f - at) / 34;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rnd(i) * 0.4;
        const d = r * (0.3 + rnd(i + 5) * 0.7) * EASE_OUT(k);
        const s = (1 - k) * (6 + rnd(i + 9) * 10);
        return <div key={i} style={{position: 'absolute', left: x + Math.cos(a) * d - s, top: y + Math.sin(a) * d - s, width: s * 2, height: s * 2, borderRadius: '50%',
          background: '#FFF3C4', boxShadow: `0 0 ${s * 3}px ${C.gold}`}} />;
      })}
    </>
  );
};

const Pill: React.FC<{children: React.ReactNode; y: number; style?: React.CSSProperties}> = ({children, y, style}) => (
  <div style={{position: 'absolute', top: y, left: 0, right: 0, display: 'flex', justifyContent: 'center', ...style}}>
    <div style={{padding: '18px 34px', borderRadius: 999, border: `2px solid ${C.gold}`, background: 'rgba(40,4,10,0.55)', color: C.cream,
      fontFamily: SANS, fontWeight: 700, fontSize: 30, letterSpacing: 2.5, textTransform: 'uppercase'}}>{children}</div>
  </div>
);

// ------------------------------------------------------------------ the ribbon wipe (a satin gift ribbon pulls the next scene in)
const Ribbon: React.FC<{p: number; angle: number; from: React.ReactNode; to: React.ReactNode; color?: string}> = ({p, angle, from, to, color = C.red}) => {
  // a straight edge at `angle` deg travels across the frame; behind it `to`, on it a 170 px satin band
  const D = 2300;
  const pos = -D / 2 + p * (D + 400) - 200;
  const band = 170;
  const rad = (angle * Math.PI) / 180;
  const nx = Math.cos(rad), ny = Math.sin(rad);
  const poly = (a: number, b: number) => {
    // region between offsets a and b along the normal (through the frame centre), as a polygon
    const cx = 540, cy = 960, L = 3000, tx = -ny, ty = nx;
    const pt = (o: number, s: number) => `${(cx + nx * o + tx * s).toFixed(1)}px ${(cy + ny * o + ty * s).toFixed(1)}px`;
    return `polygon(${pt(a, -L)}, ${pt(a, L)}, ${pt(b, L)}, ${pt(b, -L)})`;
  };
  return (
    <AbsoluteFill>
      <AbsoluteFill>{from}</AbsoluteFill>
      <AbsoluteFill style={{clipPath: poly(-4000, pos)}}>{to}</AbsoluteFill>
      <AbsoluteFill style={{clipPath: poly(pos - 6, pos + band), filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))'}}>
        <AbsoluteFill style={{background: `linear-gradient(${angle}deg, ${color} 0%, #D8384A ${30 + 20 * Math.sin(p * 9)}%, ${color} 60%, #6A0E1A 100%)`}} />
      </AbsoluteFill>
      <AbsoluteFill style={{clipPath: poly(pos + 18, pos + 26), background: C.gold, opacity: 0.9}} />
      <AbsoluteFill style={{clipPath: poly(pos + band - 26, pos + band - 18), background: C.gold, opacity: 0.9}} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ scenes (each takes the absolute frame)
const Hook: React.FC<{f: number}> = ({f}) => {
  const open = sp(f, 78, 11, 180);
  return (
    <Stage f={f}>
      {/* frame 0 is the thumbnail: headline + photo already there */}
      <Head y={220} size={64} style={{opacity: 0.92}}>This year,</Head>
      <Head y={300} size={100}><Gold f={f}>Christmas is<br />a puzzle.</Gold></Head>
      <Photo f={f} src={IMG('img_1890.jpg')} x={230} y={590} w={620} h={660} pos="50% 47%" zoom={1.02 + f * 0.0012} seed={1}>
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 220, background: 'linear-gradient(transparent, rgba(30,2,8,0.75))'}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', transform: `scale(${1 + 0.12 * Math.max(0, Math.sin(Math.min(1, (f - 78) / 14) * Math.PI))})`}}>
          <Lock size={64} open={open} />
        </div>
      </Photo>
      <Sparkle f={f} at={80} x={540} y={1200} />
      <div style={{...land(f, 36)}}>
        <Pill y={1300}>A 14-day Christmas scavenger hunt for kids</Pill>
      </div>
    </Stage>
  );
};

const Before: React.FC<{f: number}> = ({f}) => {
  const l = f - T.before;
  const days = Math.max(1, 14 - Math.floor(l / 5));
  const tick = (l % 5) / 5;
  return (
    <Stage f={f} sat={0.22} light={0.78}>
      <Head y={240} size={74} style={land(f, T.before + 2)}>Most kids just <span style={{fontStyle: 'italic', fontWeight: 400}}>wait</span><br />for Christmas morning.</Head>
      <Photo f={f} src={IMG('img_1893.jpg')} x={190} y={520} w={700} h={620} pos="50% 70%" zoom={1.04 - l * 0.0006} seed={2} style={{filter: 'grayscale(0.7) brightness(0.8)'}} />
      <div style={{position: 'absolute', top: 1180, left: 0, right: 0, textAlign: 'center', color: C.cream, fontFamily: SANS}}>
        <div style={{fontSize: 140, fontWeight: 800, lineHeight: 1, transform: `translateY(${(1 - EASE_OUT(Math.min(1, tick * 2.5))) * -18}px)`, opacity: 0.5 + 0.5 * Math.min(1, tick * 3), fontVariantNumeric: 'tabular-nums'}}>{days}</div>
        <div style={{fontSize: 30, letterSpacing: 6, opacity: 0.7, marginTop: 6}}>DAYS OF WAITING</div>
      </div>
    </Stage>
  );
};

const After: React.FC<{f: number}> = ({f}) => {
  const l = f - T.after;
  const bloom = lin(l, 0, 14, 0.22, 1, EASE_OUT);
  const flash = lin(l, 0, 3, 0, 0.55) * lin(l, 3, 16, 1, 0);
  const pk = l >= 18 ? Math.exp(-(l - 18) / 5) * Math.sin((l - 18) / 2.2) * 0.06 : 0;
  return (
    <Stage f={f} sat={bloom} light={0.78 + 0.22 * bloom}>
      <Head y={236} size={74} style={{...land(f, T.after + 2)}}>Yours will be too busy</Head>
      <Head y={330} size={112} style={{...land(f, T.after + 14), transform: `${land(f, T.after + 14).transform} scale(${1 + pk})`}}><Gold f={f} italic>chasing it.</Gold></Head>
      <Photo f={f} src={IMG('img_1898.jpg')} x={140} y={560} w={800} h={700} pos="34% 50%" zoom={1.08 - l * 0.001} seed={3} />
      <Sparkle f={f} at={T.after + 16} x={540} y={420} r={300} n={18} />
      <AbsoluteFill style={{background: '#FFE9B8', opacity: flash, mixBlendMode: 'screen'}} />
    </Stage>
  );
};

// ---- the phone (234–558): one device, three screens slide through it
const PH = {x: 280, y: 360, w: 520, h: 1060};
const Phone: React.FC<{f: number; children: React.ReactNode}> = ({f, children}) => (
  <div style={{position: 'absolute', left: PH.x, top: PH.y, width: PH.w, height: PH.h, borderRadius: 70, background: '#141015', padding: 16,
    boxShadow: `0 0 0 3px #3a2b30, 0 0 0 5px ${C.gold2}55, 0 60px 120px rgba(5,0,2,0.7), 0 0 160px rgba(255,200,120,0.18)`, transform: `${alive(f, 4, 0.6)} scale(1.14)`, transformOrigin: '50% 0%'}}>
    <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 56, overflow: 'hidden', background: C.cream}}>
      {children}
      <div style={{position: 'absolute', top: 14, left: '50%', marginLeft: -60, width: 120, height: 34, borderRadius: 20, background: '#141015'}} />
    </div>
  </div>
);
const AppBar: React.FC<{title: string; sub?: React.ReactNode}> = ({title, sub}) => (
  <div style={{height: 190, background: `linear-gradient(180deg, ${C.wine2}, ${C.red})`, color: C.cream, paddingTop: 72, textAlign: 'center'}}>
    <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 34}}>{title}</div>
    {sub && <div style={{fontFamily: SANS, fontSize: 22, marginTop: 8, opacity: 0.9}}>{sub}</div>}
  </div>
);

const KeyScreen: React.FC<{f: number}> = ({f}) => {
  const l = f - T.key;
  const taps = [24, 36, 48, 60];
  const digits = ['2', '5', '1', '2'];
  const typed = taps.filter((t) => l >= t).length;
  const ok = l >= 72;
  const open = sp(f, T.key + 72, 11, 180);
  const pad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''];
  const pressed = typed > 0 && l - taps[typed - 1] < 6 ? digits[typed - 1] : null;
  return (
    <AbsoluteFill>
      <AppBar title="Santa's Workshop" />
      <div style={{textAlign: 'center', marginTop: 40, fontFamily: SERIF, fontWeight: 700, fontSize: 40, color: C.ink}}>Hi, Emma</div>
      <div style={{textAlign: 'center', marginTop: 10, fontFamily: SANS, fontSize: 24, color: '#6b4a50'}}>{ok ? 'Your adventure is unlocked' : 'Enter your Christmas Key'}</div>
      <div style={{display: 'flex', justifyContent: 'center', marginTop: 26}}><Lock size={56} open={open} color={ok ? C.red : '#8a6a70'} /></div>
      <div style={{display: 'flex', justifyContent: 'center', gap: 18, marginTop: 26}}>
        {digits.map((d, i) => {
          const k = sp(f, T.key + taps[i], 14, 260);
          return (
            <div key={i} style={{width: 74, height: 90, borderRadius: 18, border: `3px solid ${ok ? C.gold2 : i < typed ? C.red : '#d9c9b8'}`, background: ok ? '#FFF4D6' : '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 46, color: C.ink, transform: `scale(${i < typed ? 0.9 + 0.1 * k : 1})`}}>
              {i < typed ? d : ''}
            </div>
          );
        })}
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 110px)', gap: 16, justifyContent: 'center', marginTop: 40, opacity: lin(l, 74, 86, 1, 0.25)}}>
        {pad.map((p, i) => (
          <div key={i} style={{height: 84, borderRadius: 42, background: p ? (pressed === p ? C.red : '#efe4d4') : 'transparent', color: pressed === p ? C.cream : C.ink,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontSize: 36, fontWeight: 600}}>{p}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const ClueScreen: React.FC<{f: number}> = ({f}) => {
  const l = f - T.clue;
  const left = Math.max(0, 5 - Math.floor(l / 6)); // 00:00:05 → 0, one second per 6 frames (sped-up wait)
  const rev = 34;
  const flip = lin(l, rev, rev + 16, 0, 180, EASE);
  const shake = l > rev - 6 && l < rev + 4 ? Math.sin(l * 2.3) * 6 : 0;
  const riddle = 'I have four small wheels, but I do not drive, under green pine needles where holiday dreams come alive!';
  const chars = Math.floor(lin(l, rev + 18, rev + 62, 0, riddle.length));
  return (
    <AbsoluteFill>
      <AppBar title="Today's Clue" sub="Day 3 of 14 · morning" />
      <div style={{position: 'relative', height: 640, perspective: 1400}}>
        {/* front: the snow globe + countdown */}
        <div style={{position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: `rotateY(${flip}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <div style={{marginTop: 50, width: 320, height: 320, borderRadius: '50%', position: 'relative', overflow: 'hidden', transform: `translateX(${shake}px)`,
            background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #dfeaf5 30%, #9fb6cf 75%, #6d86a3 100%)', boxShadow: 'inset -20px -30px 60px rgba(30,50,90,0.35), 0 20px 40px rgba(60,20,30,0.25)'}}>
            <svg viewBox="0 0 100 100" style={{position: 'absolute', left: 80, top: 70, width: 160, height: 190}}>
              <polygon points="50,6 82,58 64,58 88,92 12,92 36,58 18,58" fill={C.green} />
              <rect x={44} y={92} width={12} height={8} fill="#6b3b22" />
              <circle cx={50} cy={6} r={5} fill={C.gold} />
            </svg>
            {Array.from({length: 26}, (_, i) => {
              const y = ((rnd(i) * 340 + l * (1.5 + rnd(i + 3) * 2) * (l > rev - 6 ? 3 : 1)) % 340) - 10;
              return <div key={i} style={{position: 'absolute', left: rnd(i + 8) * 300 + 10 + Math.sin(l / 8 + i) * 8, top: y, width: 7, height: 7, borderRadius: '50%', background: '#fff', opacity: 0.9}} />;
            })}
            <div style={{position: 'absolute', left: 50, top: 30, width: 110, height: 60, borderRadius: '50%', background: 'rgba(255,255,255,0.55)', filter: 'blur(8px)', transform: 'rotate(-30deg)'}} />
          </div>
          <div style={{width: 260, height: 40, marginTop: -6, borderRadius: '0 0 30px 30px', background: `linear-gradient(${C.wine2}, ${C.wine})`}} />
          <div style={{marginTop: 34, fontFamily: SANS, fontSize: 24, color: '#6b4a50', letterSpacing: 2}}>NEXT CLUE IN</div>
          <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 64, color: C.red, fontVariantNumeric: 'tabular-nums', marginTop: 4}}>00:00:0{left}</div>
        </div>
        {/* back: the clue card */}
        <div style={{position: 'absolute', left: 34, right: 34, top: 40, bottom: -40, borderRadius: 30, background: '#fffaf0', border: `3px solid ${C.gold2}`, backfaceVisibility: 'hidden',
          transform: `rotateY(${flip - 180}deg)`, padding: '40px 36px', boxShadow: '0 20px 50px rgba(80,20,30,0.2)'}}>
          <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 22, letterSpacing: 4, color: C.red}}>CLUE UNLOCKED</div>
          <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 34, lineHeight: 1.45, color: C.ink, marginTop: 24, minHeight: 300}}>
            “{riddle.slice(0, chars)}<span style={{opacity: chars < riddle.length && l % 10 < 5 ? 1 : 0}}>|</span>{chars >= riddle.length ? '”' : ''}
          </div>
          <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 28, color: C.red, textAlign: 'right', opacity: lin(l, rev + 64, rev + 72, 0, 1)}}>— Santa</div>
        </div>
      </div>
      <Sparkle f={l} at={rev + 8} x={244} y={500} n={12} r={200} />
    </AbsoluteFill>
  );
};

const SantaScreen: React.FC<{f: number}> = ({f}) => {
  const l = f - T.santa;
  const bubble = (at: number, mine: boolean, text: string) => (
    <div style={{display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', padding: '0 26px', marginTop: 22, ...land(f, T.santa + at, 20)}}>
      <div style={{maxWidth: 360, padding: '20px 26px', borderRadius: 30, borderBottomRightRadius: mine ? 8 : 30, borderBottomLeftRadius: mine ? 30 : 8,
        background: mine ? C.red : '#fff', color: mine ? C.cream : C.ink, border: mine ? 'none' : `2px solid ${C.gold2}`, fontFamily: SANS, fontSize: 30, lineHeight: 1.3, fontWeight: 500}}>{text}</div>
    </div>
  );
  const typing = l >= 26 && l < 46;
  return (
    <AbsoluteFill>
      <AppBar title="Santa Claus" sub={<span><span style={{display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: '#4CD964', marginRight: 8, boxShadow: `0 0 ${8 + 6 * Math.sin(l / 4)}px #4CD964`}} />online in the workshop</span>} />
      <div style={{paddingTop: 20}}>
        {bubble(10, true, 'Santa, is it under the tree??')}
        {typing && (
          <div style={{display: 'flex', padding: '0 26px', marginTop: 22}}>
            <div style={{padding: '22px 26px', borderRadius: 30, background: '#fff', border: `2px solid ${C.gold2}`, display: 'flex', gap: 10}}>
              {[0, 1, 2].map((i) => <div key={i} style={{width: 14, height: 14, borderRadius: 7, background: C.gold2, transform: `translateY(${-6 * Math.max(0, Math.sin((l - 26) / 3 - i))}px)`}} />)}
            </div>
          </div>
        )}
        {l >= 46 && bubble(46, false, 'Ho ho ho! Look lower than the lights, Emma.')}
        {l >= 76 && bubble(76, true, 'FOUND IT!!!')}
      </div>
      <Sparkle f={l} at={77} x={330} y={560} n={18} r={240} />
    </AbsoluteFill>
  );
};

const PhoneAct: React.FC<{f: number}> = ({f}) => {
  // screens slide up through the phone at clue/santa
  const slide = (at: number) => lin(f, at - 10, at + 6, 0, 1, EASE);
  const s1 = slide(T.clue), s2 = slide(T.santa);
  const cap = f < T.clue ? ['Every child gets a secret', 'Christmas Key.', T.key + 4] : f < T.santa ? ['Two clues a day,', 'written just for them.', T.clue] : ['Stuck? Santa', 'actually answers.', T.santa] as const;
  return (
    <Stage f={f}>
      <AbsoluteFill style={{opacity: 0.35}}>
        <Img src={IMG('img_1957.png')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '53% 50%', filter: 'blur(26px) brightness(0.7)', transform: 'scale(1.15)'}} />
      </AbsoluteFill>
      <div key={String(cap[2])} style={land(f, cap[2] as number)}>
        <Head y={170} size={58}>{cap[0]}</Head>
        <Head y={248} size={70}><Gold f={f}>{cap[1]}</Gold></Head>
      </div>
      <div style={land(f, T.key, 60)}>
        <Phone f={f}>
          <AbsoluteFill style={{transform: `translateY(${-s1 * 100}%)`}}><KeyScreen f={f} /></AbsoluteFill>
          <AbsoluteFill style={{transform: `translateY(${(1 - s1) * 100 - s2 * 100}%)`}}><ClueScreen f={f} /></AbsoluteFill>
          <AbsoluteFill style={{transform: `translateY(${(1 - s2) * 100}%)`}}><SantaScreen f={f} /></AbsoluteFill>
        </Phone>
      </div>
      <Sparkle f={f} at={T.key + 74} x={540} y={760} />
    </Stage>
  );
};

const Finale: React.FC<{f: number}> = ({f}) => {
  const l = f - T.finale;
  const zoom = lin(l, 0, 60, 1.0, 1.55, EASE);
  const lock = sp(f, T.finale + 20, 16, 200);
  const scan = lin(l, 26, 46, 0, 1, EASE);
  const beep = l >= 46 ? Math.exp(-(l - 46) / 8) : 0;
  const papers = [
    {n: 'Emma', bg: `repeating-linear-gradient(45deg, ${C.red} 0 22px, #f3e9d6 22px 30px, ${C.green} 30px 52px, #f3e9d6 52px 60px)`},
    {n: 'Jack', bg: `radial-gradient(circle, ${C.gold} 3px, transparent 4px) 0 0/30px 30px, ${C.wine2}`},
    {n: 'Lily', bg: `radial-gradient(circle, #2c4d33 4px, transparent 5px) 0 0/36px 36px, #c9a77b`},
  ];
  return (
    <Stage f={f}>
      <Head y={176} size={58} style={land(f, T.finale + 2)}>Christmas morning:</Head>
      <Head y={254} size={74} style={land(f, T.finale + 8)}><Gold f={f}>one final puzzle.</Gold></Head>
      <Photo f={f} src={IMG('img_1894.jpg')} x={90} y={410} w={900} h={760} pos="47% 42%" zoom={zoom} seed={5}>
        {/* scan frame locks onto the QR ornament */}
        <div style={{position: 'absolute', left: 450 - 150, top: 330 - 150, width: 300, height: 300, opacity: lock, transform: `scale(${1.4 - 0.4 * lock})`}}>
          {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b], i) => (
            <div key={i} style={{position: 'absolute', left: a ? undefined : 0, right: a ? 0 : undefined, top: b ? undefined : 0, bottom: b ? 0 : undefined, width: 60, height: 60,
              borderLeft: a ? 'none' : `8px solid ${C.cream}`, borderRight: a ? `8px solid ${C.cream}` : 'none', borderTop: b ? 'none' : `8px solid ${C.cream}`, borderBottom: b ? `8px solid ${C.cream}` : 'none', borderRadius: 10}} />
          ))}
          {scan > 0 && scan < 1 && <div style={{position: 'absolute', left: 10, right: 10, top: 10 + scan * 270, height: 6, background: C.gold, boxShadow: `0 0 24px 6px ${C.gold}`}} />}
        </div>
        <AbsoluteFill style={{background: '#FFF3C4', opacity: beep * 0.45, mixBlendMode: 'screen'}} />
      </Photo>
      <div style={{position: 'absolute', top: 1210, left: 0, right: 0, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 40, color: C.cream, ...land(f, T.finale + 52)}}>
        …and every clue leads to <span style={{color: C.gold}}>their</span> gifts.
      </div>
      <div style={{position: 'absolute', top: 1290, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 34}}>
        {papers.map((p, i) => (
          <div key={p.n} style={{textAlign: 'center', ...land(f, T.finale + 60 + i * 8, 40)}}>
            <div style={{width: 150, height: 110, borderRadius: 14, background: p.bg, boxShadow: `0 0 0 3px ${C.gold}, 0 14px 30px rgba(0,0,0,0.4)`, transform: alive(f, 10 + i, 0.8)}} />
            <div style={{marginTop: 12, fontFamily: SANS, fontWeight: 700, fontSize: 28, color: C.cream, letterSpacing: 1}}>{p.n}</div>
          </div>
        ))}
      </div>
      <Sparkle f={f} at={T.finale + 46} x={540} y={740} n={16} r={260} />
    </Stage>
  );
};

const Founder: React.FC<{f: number}> = ({f}) => {
  const l = f - T.founder;
  return (
    <Stage f={f} light={0.92}>
      <Photo f={f} src={IMG('img_1895.jpg')} x={90} y={230} w={900} h={780} pos="80% 55%" zoom={1.18 - l * 0.0016} seed={6} />
      <div style={{position: 'absolute', top: 1070, left: 90, right: 90, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 52, lineHeight: 1.35, color: C.cream, ...land(f, T.founder + 6)}}>
        “Even the simple version was <span style={{color: C.gold}}>pure Christmas magic.</span>”
      </div>
      <div style={{position: 'absolute', top: 1290, left: 0, right: 0, textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 28, letterSpacing: 3, color: C.gold, ...land(f, T.founder + 24)}}>
        JOSH · DAD OF 5 · CREATOR
      </div>
    </Stage>
  );
};

const Social: React.FC<{kind: 'tt' | 'fb' | 'yt'}> = ({kind}) => (
  <svg width={64} height={64} viewBox="0 0 64 64">
    <circle cx={32} cy={32} r={30} fill="none" stroke={C.gold} strokeWidth={3} />
    {kind === 'fb' && <path d="M35 50 V34 h6 l1-7 h-7 v-4 c0-2 1-3 3-3 h4 v-6 c-1 0-3-.3-5.5-.3 c-6 0-8.5 3.4-8.5 9 v4.3 h-6 v7 h6 v16 z" fill={C.cream} />}
    {kind === 'yt' && <><rect x={14} y={20} width={36} height={24} rx={7} fill={C.cream} /><path d="M28 26 L38 32 L28 38 Z" fill={C.wine} /></>}
    {kind === 'tt' && <path d="M35 14 h6 c.5 4.5 3.5 7.5 8 8 v6 c-3 0-5.8-1-8-2.6 V40 a10 10 0 1 1 -10-10 v6.2 a4 4 0 1 0 4 4 z" fill={C.cream} />}
  </svg>
);

const EndCard: React.FC<{f: number}> = ({f}) => {
  const l = f - T.end;
  const open = sp(f, T.end + 20, 10, 170);
  const ul = lin(l, 82, 104, 0, 1, EASE_OUT);
  return (
    <Stage f={f} light={1.05}>
      <AbsoluteFill style={{background: `radial-gradient(60% 30% at 50% 36%, rgba(255,210,130,${0.18 + 0.1 * open}), transparent 70%)`}} />
      {/* the wordmark, set like theirs: cream "Christmas", gold "Unl[lock]cked" */}
      <div style={{position: 'absolute', top: 470, left: 0, right: 0, textAlign: 'center', ...land(f, T.end + 2, 30)}}>
        <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 118, color: C.cream, lineHeight: 1}}>Christmas</div>
        <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 118, color: C.gold, lineHeight: 1.1, display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
          <span>Unl</span>
          <span style={{display: 'inline-block', margin: '0 4px 12px', transform: `scale(${1 + 0.15 * Math.max(0, Math.sin(Math.min(1, (l - 20) / 12) * Math.PI))})`}}><Lock size={78} open={open} stroke={3.4} /></span>
          <span>cked</span>
        </div>
      </div>
      <Sparkle f={f} at={T.end + 22} x={548} y={640} n={22} r={340} />
      <Sparkle f={f} at={T.end + 70} x={300} y={560} n={12} r={200} />
      <Sparkle f={f} at={T.end + 108} x={780} y={590} n={12} r={200} />
      <Sparkle f={f} at={T.end + 132} x={540} y={1180} n={14} r={260} />
      {/* a slow light sweep crosses the wordmark every 1.3 s so the end card never sits still */}
      <AbsoluteFill style={{background: `linear-gradient(105deg, transparent ${((l * 2.6) % 160) - 40}%, rgba(255,240,200,0.16) ${((l * 2.6) % 160) - 25}%, transparent ${((l * 2.6) % 160) - 10}%)`, mixBlendMode: 'screen'}} />
      <div style={{position: 'absolute', top: 800, left: 0, right: 0, display: 'flex', justifyContent: 'center', ...land(f, T.end + 40)}}>
        <div style={{padding: '26px 48px', borderRadius: 999, background: `linear-gradient(180deg, #F2D57E, ${C.gold2})`, color: C.ink, fontFamily: SANS, fontWeight: 800, fontSize: 44,
          boxShadow: `0 16px 40px rgba(0,0,0,0.45), 0 0 ${30 + 14 * Math.sin(l / 7)}px rgba(232,199,102,0.45)`, transform: `scale(${1 + 0.035 * Math.max(0, Math.sin(l / 7))})`}}>ChristmasUnlocked.com</div>
      </div>
      <div style={{position: 'absolute', top: 950, left: 0, right: 0, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 46, color: C.cream, ...land(f, T.end + 64)}}>
        Price doubles after <span style={{color: C.gold, position: 'relative'}}>Nov 1<span style={{position: 'absolute', left: 0, bottom: -8, height: 4, width: `${ul * 100}%`, background: C.gold, borderRadius: 2}} /></span>
      </div>
      <div style={{position: 'absolute', top: 1110, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22}}>
        {(['tt', 'fb', 'yt'] as const).map((k, i) => <div key={k} style={land(f, T.end + 96 + i * 6, 30)}><Social kind={k} /></div>)}
        <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 34, color: C.cream, marginLeft: 8, ...land(f, T.end + 112, 20)}}>@christmasunlocked</div>
      </div>
      <div style={{position: 'absolute', top: 1220, left: 0, right: 0, textAlign: 'center', fontFamily: SANS, fontSize: 30, letterSpacing: 2, color: C.cream, opacity: 0.85, ...land(f, T.end + 124, 20)}}>
        Follow the magic · save this for December
      </div>
    </Stage>
  );
};

// ------------------------------------------------------------------ cuts
const CUTS: {at: number; len: number; angle: number; color?: string}[] = [
  {at: T.before, len: 14, angle: 0},            // hook → before: ribbon pulls left→right
  {at: T.key, len: 16, angle: -90},             // after → phone: ribbon rises
  {at: T.finale, len: 16, angle: 35, color: C.green}, // phone → morning: green ribbon, diagonal
  {at: T.founder, len: 16, angle: 180},         // finale → founder: right→left
  {at: T.end, len: 18, angle: 90, color: C.wine2}, // founder → end: ribbon falls
];
const sceneRaw = (f: number): React.ReactNode => {
  if (f < T.before) return <Hook f={f} />;
  if (f < T.after) return <Before f={f} />;
  if (f < T.key) return <After f={f} />;
  if (f < T.finale) return <PhoneAct f={f} />;
  if (f < T.founder) return <Finale f={f} />;
  if (f < T.end) return <Founder f={f} />;
  return <EndCard f={f} />;
};


// ------------------------------------------------------------------ camera (v2, motion audit): every scene pushes in slowly,
// and every event punches the frame (1.5–2.5 %), so a visible move lands at least every 1.5 s.
const SCENES: {a: number; b: number; hits: number[]}[] = [
  {a: 0, b: T.before, hits: [20, 36, 56, 78, 96]},
  {a: T.before, b: T.after, hits: [T.before + 8, T.before + 30, T.before + 50, T.before + 66]},
  {a: T.after, b: T.key, hits: [T.after + 2, T.after + 16, T.after + 36]},
  {a: T.key, b: T.finale, hits: [T.key + 24, T.key + 36, T.key + 48, T.key + 60, T.key + 74, T.clue, T.clue + 30, T.clue + 36, T.clue + 60, T.clue + 84, T.clue + 100,
    T.santa, T.santa + 10, T.santa + 46, T.santa + 77]},
  {a: T.finale, b: T.founder, hits: [T.finale + 20, T.finale + 46, T.finale + 52, T.finale + 60, T.finale + 68, T.finale + 76, T.finale + 96]},
  {a: T.founder, b: T.end, hits: [T.founder + 6, T.founder + 24, T.founder + 50, T.founder + 74]},
  {a: T.end, b: CU_FRAMES, hits: [T.end + 20, T.end + 40, T.end + 64, T.end + 82, T.end + 96, T.end + 102, T.end + 108, T.end + 124, T.end + 140]},
];
const camera = (f: number): React.CSSProperties => {
  const sc = SCENES.find((x) => f >= x.a && f < x.b) ?? SCENES[0];
  const k = (f - sc.a) / (sc.b - sc.a);
  let kick = 0;
  for (const h of sc.hits) if (f >= h && f < h + 14) kick += Math.exp(-(f - h) / 4) * Math.sin(((f - h) / 14) * Math.PI) * 0.022;
  const push = 1 + 0.07 * EASE_OUT(k);
  return {transform: `scale(${push + kick}) translate(${Math.sin(f / 50) * 10}px, ${Math.cos(f / 63) * 8 - 12 * k}px) rotate(${Math.sin(f / 80) * 0.35}deg)`};
};
const scene = (f: number): React.ReactNode => <AbsoluteFill style={camera(f)}>{sceneRaw(f)}</AbsoluteFill>;

export const ChristmasUnlockedFilm: React.FC<{muted?: boolean}> = ({muted}) => {
  const f = useCurrentFrame();
  const cut = CUTS.find((c) => f >= c.at - c.len / 2 && f < c.at + c.len / 2);
  const fadeOut = lin(f, CU_FRAMES - 10, CU_FRAMES, 1, 0.0, EASE_IN);
  return (
    <AbsoluteFill style={{background: C.wine}}>
      <AbsoluteFill style={{opacity: f > CU_FRAMES - 10 ? fadeOut * 0.6 + 0.4 : 1}}>
        {cut ? (
          <Ribbon p={(f - (cut.at - cut.len / 2)) / cut.len} angle={cut.angle} color={cut.color}
            from={scene(cut.at - 1 - Math.max(0, cut.at - 1 - f))} to={scene(Math.max(cut.at, f))} />
        ) : scene(f)}
      </AbsoluteFill>
      {!muted && <Audio src={staticFile('sfx/christmasunlocked.wav')} />}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ HOOK CUTS (13–14 s, week-1 social): the film's best
// moments re-ordered behind a new hook headline that is on screen from frame 0 (thumbnail rule). Each output frame maps
// to a source frame of the master (time remap), so the hooks are pixel-identical to the film. Hard cuts get a 4-frame gold
// flash. Audio = scripts/cu_hooks_audio.py (splices the film's score at the same frames, plus its own hook sting).
type Hook = {segs: [number, number][]; lines: {at: number; to: number; a: string; b: string}[]};
export const CU_HOOKS: Record<string, Hook> = {
  santa: {segs: [[472, 558], [350, 450], [600, 666], [766, 900]],
    lines: [{at: 0, to: 80, a: 'POV:', b: 'Santa texts your kid back.'}]},
  elf: {segs: [[116, 180], [180, 226], [244, 330], [460, 550], [766, 900]],
    lines: [{at: 0, to: 62, a: 'We retired', b: 'the Elf.'}, {at: 64, to: 150, a: 'Here’s what Santa', b: 'does instead.'}]},
  reveal: {segs: [[566, 664], [244, 330], [350, 450], [766, 900]],
    lines: [{at: 0, to: 84, a: 'Christmas morning,', b: 'but it’s a puzzle.'}]},
};
export const hookFrames = (v: string) => CU_HOOKS[v].segs.reduce((n, [a, b]) => n + (b - a), 0);
const srcFrame = (h: Hook, f: number) => {
  let o = f;
  for (const [a, b] of h.segs) {
    if (o < b - a) return {src: a + o, local: o};
    o -= b - a;
  }
  const [a, b] = h.segs[h.segs.length - 1];
  return {src: b - 1, local: b - a - 1};
};
const renderAt = (f: number) => {
  const cut = CUTS.find((c) => f >= c.at - c.len / 2 && f < c.at + c.len / 2);
  return cut ? (
    <Ribbon p={(f - (cut.at - cut.len / 2)) / cut.len} angle={cut.angle} color={cut.color}
      from={scene(cut.at - 1 - Math.max(0, cut.at - 1 - f))} to={scene(Math.max(cut.at, f))} />
  ) : scene(f);
};

export const ChristmasUnlockedHook: React.FC<{variant: string; muted?: boolean}> = ({variant, muted}) => {
  const f = useCurrentFrame();
  const h = CU_HOOKS[variant];
  const {src, local} = srcFrame(h, f);
  const flash = local < 4 && f > 4 ? (1 - local / 4) * 0.5 : 0;
  const total = hookFrames(variant);
  return (
    <AbsoluteFill style={{background: C.wine}}>
      <AbsoluteFill style={{opacity: lin(f, total - 8, total, 1, 0.5)}}>{renderAt(src)}</AbsoluteFill>
      <AbsoluteFill style={{background: '#FFF1C8', opacity: flash, mixBlendMode: 'screen'}} />
      {h.lines.map((l, i) => {
        if (f < l.at || f >= l.to) return null;
        // frame 0 is the thumbnail: the first line is already fully there; later lines land with a spring
        const k = l.at === 0 ? 1 : sp(f, l.at, 16, 160);
        const out = lin(f, l.to - 8, l.to, 1, 0, EASE_IN);
        const kick = l.at === 0 ? 0 : Math.max(0, Math.sin(Math.min(1, (f - l.at) / 10) * Math.PI)) * 0.04;
        return (
          <div key={i} style={{position: 'absolute', left: 40, right: 40, top: 110, height: 450, padding: '0 30px', borderRadius: 44, textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            background: 'linear-gradient(180deg, #4A0B14, #34060D)', boxShadow: `0 0 0 3px ${C.gold}, 0 30px 80px rgba(0,0,0,0.55)`,
            opacity: k * out, transform: `translateY(${(1 - k) * -30}px) scale(${0.94 + 0.06 * k + kick})`}}>
            <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 72, color: C.cream, lineHeight: 1.15}}>{l.a}</div>
            <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 104, lineHeight: 1.1, marginTop: 10}}><Gold f={f}>{l.b}</Gold></div>
          </div>
        );
      })}
      {!muted && <Audio src={staticFile(`sfx/cu-hook-${variant}.wav`)} />}
    </AbsoluteFill>
  );
};
