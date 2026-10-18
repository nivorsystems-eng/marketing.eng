import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {MONO, SANS} from '../launch/kit';
import {EASE, EASE_IN, EASE_OUT} from '../launch/motion';
import {SERIF} from '../press/press';

// NIVOR LAUNCH FILM v1, 30 s (owner pick "product as hero", 2026-10-14; script + critic pass:
// ~/nivor-ops/social/films/launch-film-v1-script.md). Pattern = Reve 2.0: show the idea, then only proof.
//   0–2 s     a competent, forgettable grey dashboard. Frame 0: "A screen recording isn't a launch."
//   2–3.5 s   a crystal wave sweeps it; behind it the same product is reborn on sky; the category forms in the wave
//   3.5–6 s   "Launch films for SaaS." + "Your product, understood in seconds."
//   6–22 s    Nivor Studies 01–03 (imagined products, own looks; glass stays ours = transitions + finale)
//   22–25 s   three panes click into one: "Built from your product. Every release gets a film."
//   25–30 s   NivorOutroV3 master (crystal N, Tesla-door THUNK)
// Vertical 1080x1920 master, composed inside the 4:5 band y 240–1590 so one render also crops to 1080x1350 for feeds.
// Sound: scripts/sfx_launchfilm.py (timings = T below) + the outro master's own audio.

export const LAUNCH_FILM_FRAMES = 900;
const FPS = 30;
export const T = {wave: 58, waveEnd: 105, promise: 120, s1: 180, s2: 330, s3: 480, panes: 620, outro: 750};
const WIPE = 18; // study-to-study glass wipe
const BAND = {top: 240, bottom: 1590};
const INK = '#0E1621';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) =>
  interpolate(f, [a, b], [from, to], {...clamp, easing});
const sp = (f: number, at: number, damping = 20, stiffness = 120) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: {damping, stiffness}}));
const rise = (f: number, at: number) => {
  const k = sp(f, at, 22, 110);
  return {opacity: k, transform: `translateY(${(1 - k) * 28}px)`, filter: `blur(${(1 - k) * 6}px)`};
};

// ------------------------------------------------------------------ sky + glass helpers
const Sky: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{overflow: 'hidden', background: '#3F67B5'}}>
    <Img src={staticFile('banners/BannerX.png')}
      style={{position: 'absolute', height: 1920, width: 5760, left: -2100 - f * 0.6, top: 0, objectFit: 'cover', filter: 'saturate(1.1)'}} />
  </AbsoluteFill>
);

const Pane: React.FC<{x: number; y: number; w: number; h: number; r?: number; children?: React.ReactNode; style?: React.CSSProperties}> = ({x, y, w, h, r = 44, children, style}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, overflow: 'hidden',
    background: 'rgba(255,255,255,0.16)', backdropFilter: 'blur(18px) saturate(1.3)',
    boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.75), inset 0 0 0 2px rgba(255,255,255,0.55), 0 30px 70px rgba(10,30,80,0.28)', ...style}}>
    {children}
  </div>
);

const Refract: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}}>
    <filter id="nv-refract" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.0025 0.008" numOctaves={1} seed={7} />
      <feDisplacementMap in="SourceGraphic" scale={22} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>
);

/** The crystal wave: a thick, CLEAR glass front moves left→right. Behind it (left) `to` is revealed; the band itself
 *  shows `from` gently magnified and bent, like looking through a lens. Thin bright rims, a narrow dispersion fringe on
 *  the leading edge, and a soft shadow thrown ahead onto the old frame. No white fill: the glass is clear. p: 0→1. */
const Wave: React.FC<{p: number; f: number; from: React.ReactNode; to: React.ReactNode; band?: number}> = ({p, f, from, to, band = 130}) => {
  const W = 1080, H = 1920, steps = 48;
  const front = (y: number) => -200 + p * (W + 400) + 30 * Math.sin(y / 260 + f / 6) + 8 * Math.sin(y / 90 - f / 4);
  const pts = (dx: number) => Array.from({length: steps + 1}, (_, i) => {
    const y = (i / steps) * H;
    return `${Math.max(-10, front(y) + dx).toFixed(1)}px ${y.toFixed(1)}px`;
  });
  const strip = (a: number, b: number) => `polygon(${pts(a).join(', ')}, ${pts(b).reverse().join(', ')})`;
  const revealed = `polygon(-10px 0px, ${pts(0).join(', ')}, -10px ${H}px)`;
  return (
    <AbsoluteFill>
      <AbsoluteFill>{from}</AbsoluteFill>
      {/* soft shadow the glass throws ahead of itself */}
      <AbsoluteFill style={{clipPath: strip(band, band + 70), background: 'linear-gradient(90deg, rgba(10,30,70,0.10), rgba(10,30,70,0))', filter: 'blur(6px)'}} />
      <AbsoluteFill style={{clipPath: revealed}}>{to}</AbsoluteFill>
      {/* the glass body: the old frame through a lens */}
      <AbsoluteFill style={{clipPath: strip(0, band)}}>
        <AbsoluteFill style={{filter: 'url(#nv-refract) saturate(1.15)', transform: 'scale(1.035)', transformOrigin: `${front(960) + band / 2}px 50%`}}>{from}</AbsoluteFill>
        <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(190,225,255,0.10), rgba(255,255,255,0.0) 40%, rgba(190,225,255,0.12))'}} />
      </AbsoluteFill>
      {/* dispersion fringe on the leading edge, then the rims */}
      <AbsoluteFill style={{clipPath: strip(band - 16, band - 3), background: 'linear-gradient(90deg, rgba(120,170,255,0.35), rgba(120,255,190,0.3), rgba(255,190,90,0.3), rgba(255,110,150,0.25))', mixBlendMode: 'screen'}} />
      <AbsoluteFill style={{clipPath: strip(band - 3, band), background: 'rgba(255,255,255,0.95)'}} />
      <AbsoluteFill style={{clipPath: strip(0, 2.5), background: 'rgba(255,255,255,0.7)'}} />
    </AbsoluteFill>
  );
};

const Cam: React.FC<{f: number; len: number; from?: number; to?: number; dx?: number; children: React.ReactNode}> = ({f, len, from = 1, to = 1.09, dx = 0, children}) => {
  const k = lin(f, 0, len, 0, 1);
  return <AbsoluteFill style={{transform: `scale(${from + (to - from) * k}) translateX(${dx * k}px)`, transformOrigin: '50% 47.7%'}}>{children}</AbsoluteFill>;
};

// ------------------------------------------------------------------ 0. the clone + the reborn dashboard
const TREND = [0.36, 0.5, 0.44, 0.63, 0.58, 0.76, 0.72, 0.92];
const Trend: React.FC<{f: number}> = ({f}) => {
  const d = TREND.map((v, i) => `${i ? 'L' : 'M'} ${40 + i * 92} ${230 - v * 210}`).join(' ');
  const k = lin(f, 8, 42, 0, 1, EASE_OUT);
  return (
    <svg width={740} height={240} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
      <path d={d} fill="none" stroke="#7FE8FF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={1400} strokeDashoffset={1400 * (1 - k)} style={{filter: 'drop-shadow(0 0 12px rgba(120,230,255,0.9))'}} />
      {k > 0.98 && <circle cx={40 + 7 * 92} cy={230 - 0.92 * 210} r={12 * sp(f, 42, 10, 200)} fill="#FFFFFF" style={{filter: 'drop-shadow(0 0 14px #7FE8FF)'}} />}
    </svg>
  );
};
const Bars: React.FC<{alive: boolean; f: number}> = ({alive, f}) => (
  <div style={{display: 'flex', alignItems: 'flex-end', gap: 18, height: 230, padding: '0 6px', position: 'relative'}}>
    {alive && <Trend f={f} />}
    {[0.42, 0.58, 0.5, 0.71, 0.64, 0.83, 0.77, 0.94].map((h, i) => {
      const k = alive ? sp(f, 4 + i * 3, 14, 140) : 0.55 + 0.45 * sp(f, 26 + i * 2, 20, 120);
      return <div key={i} style={{flex: 1, height: `${h * 100 * k}%`, borderRadius: 10,
        background: alive ? (i === 7 ? 'linear-gradient(180deg,#6FE3FF,#2E8BFF)' : 'rgba(255,255,255,0.32)') : '#D3D7DD'}} />;
    })}
  </div>
);

const Dash: React.FC<{alive: boolean; f: number; title?: string}> = ({alive, f, title = 'Overview'}) => {
  const txt = alive ? '#FFFFFF' : '#9AA1AB';
  const sub = alive ? 'rgba(255,255,255,0.8)' : '#B3B8C0';
  const box = alive ? 'rgba(255,255,255,0.18)' : '#E1E4E8';
  const kpi = alive ? Math.round(lin(f, 6, 40, 1840, 2412, EASE_OUT)) : 1840;
  return (
    <div style={{display: 'flex', height: '100%'}}>
      <div style={{width: 150, background: alive ? 'rgba(255,255,255,0.10)' : '#E6E8EC', padding: 26, boxSizing: 'border-box'}}>
        {Array.from({length: 6}, (_, i) => <div key={i} style={{height: 16, borderRadius: 8, marginBottom: 30, width: i === 1 ? '90%' : '70%', background: alive && i === 1 ? '#FFFFFF' : box}} />)}
      </div>
      <div style={{flex: 1, padding: 40, boxSizing: 'border-box'}}>
        <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 40, color: txt}}>{title}</div>
        <div style={{display: 'flex', gap: 20, marginTop: 30}}>
          {[['Active teams', kpi.toLocaleString('en-US')], ['Uptime', '99.98%']].map(([a, b]) => (
            <div key={a} style={{flex: 1, borderRadius: 22, background: box, padding: 22}}>
              <div style={{fontFamily: SANS, fontSize: 22, color: sub}}>{a}</div>
              <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 46, color: txt, marginTop: 6}}>{b}</div>
            </div>
          ))}
        </div>
        <div style={{marginTop: 34, borderRadius: 22, background: box, padding: 26}}><Bars alive={alive} f={f} /></div>
        <div style={{marginTop: 26, height: 16, width: '72%', borderRadius: 8, background: box}} />
        <div style={{marginTop: 14, height: 16, width: '48%', borderRadius: 8, background: box}} />
      </div>
    </div>
  );
};

const Clone: React.FC<{f: number}> = ({f}) => {
  const cx = lin(f, 0, 24, 820, 300, EASE) + lin(f, 30, 58, 0, 380, EASE), cy = lin(f, 0, 24, 1300, 905, EASE) + lin(f, 30, 58, 0, 160, EASE);
  return (
    <AbsoluteFill style={{background: '#EEF0F3'}}>
      <div style={{position: 'absolute', left: 70, top: 330, width: 940, fontFamily: SANS, fontWeight: 700, fontSize: 96, lineHeight: 1.04,
        letterSpacing: '-0.035em', color: INK}}>A screen recording isn&rsquo;t a launch.</div>
      <div style={{position: 'absolute', left: 70, top: 640, width: 940, height: 820, borderRadius: 30, overflow: 'hidden', background: '#F6F7F9',
        boxShadow: '0 20px 50px rgba(14,22,33,0.08), 0 0 0 1px rgba(14,22,33,0.06)'}}>
        <div style={{height: 54, background: '#E4E7EB', display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 24}}>
          {[0, 1, 2].map((i) => <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: '#C9CDD3'}} />)}
        </div>
        <div style={{height: 766, position: 'relative', overflow: 'hidden'}}>
          <div style={{position: 'absolute', inset: 0, transform: `translateX(${lin(f, 26, 40, 0, -940, EASE)}px)`}}><Dash alive={false} f={f} /></div>
          <div style={{position: 'absolute', inset: 0, transform: `translateX(${lin(f, 26, 40, 940, 0, EASE)}px)`}}><Dash alive={false} f={f} title="Analytics" /></div>
        </div>
      </div>
      {/* the cursor of every product demo ever recorded */}
      <svg width={40} height={52} viewBox="0 0 20 26" style={{position: 'absolute', left: cx, top: cy}}>
        <path d="M1 1 L1 21 L6 16 L10 25 L13 24 L9 15 L16 15 Z" fill="#FFFFFF" stroke="#30363F" strokeWidth={1.4} />
      </svg>
    </AbsoluteFill>
  );
};

const Reborn: React.FC<{f: number}> = ({f}) => {
  const settle = sp(f, T.waveEnd - 10, 16, 90);
  const cardY = 640 + 60 * (1 - settle) + lin(f, T.promise, T.promise + 30, 0, 90, EASE);
  const lift = f >= T.promise ? sp(f, T.promise, 22, 110) : 0;
  const tilt = 24 * (1 - sp(f, T.wave + 4, 18, 70)); // the card swings up out of the glass
  const sweep = lin(f, T.waveEnd, T.waveEnd + 34, -120, 160, EASE);
  return (
    <AbsoluteFill>
      <Sky f={f} />
      <div style={{position: 'absolute', left: 70, top: 380 - lift * 40, width: 940, fontFamily: SANS, fontWeight: 700, fontSize: 96 - lift * 28,
        lineHeight: 1.04, letterSpacing: '-0.035em', color: '#FFFFFF', textShadow: '0 6px 30px rgba(10,30,80,0.35)'}}>Launch films for SaaS.</div>
      {f >= T.promise && (
        <div style={{position: 'absolute', left: 70, top: 424, width: 940, fontFamily: SANS, fontWeight: 600, fontSize: 64, lineHeight: 1.08,
          letterSpacing: '-0.02em', color: '#FFFFFF', textShadow: '0 6px 30px rgba(10,30,80,0.35)', ...rise(f, T.promise)}}>
          Your product,<br />understood in seconds.
        </div>
      )}
      <AbsoluteFill style={{perspective: 1600, perspectiveOrigin: '50% 40%'}}>
        <AbsoluteFill style={{transform: `rotateX(${tilt}deg)`, transformOrigin: '50% 100%'}}>
          <Pane x={70} y={cardY} w={940} h={820} r={34}>
            <div style={{height: 54, display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 24, background: 'rgba(255,255,255,0.12)'}}>
              {[0, 1, 2].map((i) => <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: 'rgba(255,255,255,0.7)'}} />)}
            </div>
            <div style={{height: 766}}><Dash alive f={f - T.wave} /></div>
            {/* one pass of light across the glass */}
            <div style={{position: 'absolute', inset: 0, background: `linear-gradient(115deg, rgba(255,255,255,0) ${sweep - 18}%, rgba(255,255,255,0.32) ${sweep}%, rgba(255,255,255,0) ${sweep + 18}%)`}} />
          </Pane>
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ studies (each its own look; glass stays ours)
const StudyLabel: React.FC<{n: string; name: string; ink: string; font: string; imagined?: boolean; f: number}> = ({n, name, ink, font, imagined, f}) => (
  <>
    <div style={{position: 'absolute', left: 80, top: 340, fontFamily: MONO, fontWeight: 700, fontSize: 27, letterSpacing: '0.2em', color: ink, opacity: 0.7 * sp(f, 2)}}>
      STUDY {n}{imagined ? ' · AN IMAGINED PRODUCT' : ''}
    </div>
    <div style={{position: 'absolute', left: 80, top: 386, fontFamily: font, fontSize: 64, color: ink, ...rise(f, 4)}}>{name}</div>
    <div style={{position: 'absolute', left: 80, top: 1505, fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.3em', color: ink, opacity: 0.45}}>NIVOR STUDIES</div>
  </>
);
const Line: React.FC<{text: string; f: number; at: number; color: string; top?: number; font?: string}> = ({text, f, at, color, top = 1300, font = SANS}) =>
  f < at ? null : (
    <div style={{position: 'absolute', left: 80, top, width: 920, fontFamily: font, fontWeight: font === SANS ? 700 : 400, fontSize: font === SANS ? 82 : 96,
      lineHeight: 1.04, letterSpacing: font === SANS ? '-0.03em' : '-0.01em', color, whiteSpace: 'pre-line', ...rise(f, at)}}>{text}</div>
  );

const LEDGER: [string, string][] = [['Revenue', '482,910.40'], ['Payroll', '−211,400.00'], ['Vendors', '−96,318.22'], ['Refunds', '−4,102.18'], ['Fees', '−2,889.00']];
const Ledgerwell: React.FC<{f: number}> = ({f}) => {
  const G = '#1E3A2C', A = '#2F8A5B';
  const flip = lin(f, 80, 94, 0, 180, EASE);
  return (
    <AbsoluteFill style={{background: `color-mix(in srgb, #DCEBDD ${lin(f, 100, 150, 0, 100, EASE)}%, #F6F0E6)`}}>
      <StudyLabel n="01" name="Ledgerwell" ink={G} font={SERIF} imagined f={f} />
      <div style={{position: 'absolute', left: 80, top: 520, width: 640, borderRadius: 26, background: '#FFFDF8', padding: '30px 36px', boxSizing: 'border-box',
        boxShadow: '0 24px 60px rgba(60,45,20,0.12)', overflow: 'hidden', transform: `translateY(${(1 - sp(f, 16, 18, 90)) * 700}px)`}}>
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${lin(f, 64, 86, 0, 100, EASE_OUT)}%`,
          background: `rgba(47,138,91,${0.16 * (1 - lin(f, 96, 130, 0, 1))})`}} />
        {LEDGER.map(([k, v], i) => {
          const at = 10 + i * 9;
          const k2 = sp(f, at, 13, 160); // digits pour in from above and settle with a little bounce
          return (
            <div key={k} style={{display: 'flex', justifyContent: 'space-between', padding: '20px 0', borderBottom: '1px solid rgba(30,58,44,0.1)',
              fontFamily: SANS, fontSize: 34, color: G}}>
              <span style={{opacity: 0.7}}>{k}</span>
              <span style={{fontFamily: MONO, fontWeight: 600, opacity: k2, transform: `translateY(${(1 - k2) * -90}px)`}}>{v}</span>
            </div>
          );
        })}
        <div style={{display: 'flex', justifyContent: 'space-between', padding: '24px 0 6px', fontFamily: SANS, fontWeight: 700, fontSize: 38, color: G}}>
          <span>Unreconciled</span>
          <span style={{fontFamily: MONO, color: f >= 64 ? A : G, opacity: sp(f, 58)}}>0.00 {f >= 64 ? '✓' : ''}</span>
        </div>
        <div style={{height: 6, borderRadius: 3, background: A, width: `${lin(f, 64, 84, 0, 100, EASE_OUT)}%`}} />
        {/* the books close: a green panel rises over the ledger */}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: `${lin(f, 96, 116, 0, 100, EASE)}%`, background: A,
          display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', overflow: 'hidden'}}>
          <div style={{fontFamily: SERIF, fontSize: 84, color: '#F6F0E6', opacity: sp(f, 110)}}>Books closed</div>
          <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: '0.2em', color: '#F6F0E6', opacity: 0.85 * sp(f, 116), marginTop: 10}}>OCT 3 · 0.00 UNRECONCILED</div>
        </div>
      </div>
      {/* the calendar: day 9 flips to day 3 */}
      <div style={{position: 'absolute', left: 760, top: 560, width: 240, perspective: 900, transform: `translateX(${(1 - sp(f, 36, 18, 110)) * 420}px)`}}>
        <div style={{borderRadius: 24, background: G, color: '#F6F0E6', textAlign: 'center', padding: '16px 0', fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.2em'}}>MONTH-END</div>
        <div style={{position: 'relative', height: 220, marginTop: 10}}>
          {[['9', 0], ['3', 180]].map(([d, base]) => (
            <div key={d as string} style={{position: 'absolute', inset: 0, borderRadius: 24, background: '#FFFDF8', boxShadow: '0 18px 40px rgba(60,45,20,0.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontSize: 170, color: d === '3' ? A : G,
              backfaceVisibility: 'hidden', transform: `rotateX(${(base as number) + flip}deg)`}}>{d}</div>
          ))}
        </div>
        <div style={{marginTop: 18, textAlign: 'center', fontFamily: SANS, fontSize: 26, color: G, opacity: sp(f, 94)}}>day of the month</div>
      </div>
      <Line text={"Month-end,\nclosed by the third."} f={f} at={30} color={G} font={SERIF} top={1230} />
    </AbsoluteFill>
  );
};

const Quietpage: React.FC<{f: number}> = ({f}) => {
  const on = sp(f, 8, 26, 160);
  const buzz = f >= 12 && f < 38 ? 6 * Math.sin(f * 2.6) : 0;
  const ok = f >= 42;
  const dim = lin(f, 80, 100, 1, 0.2, EASE);
  const dawn = lin(f, 100, 138, 0, 1, EASE);
  return (
    <AbsoluteFill style={{backgroundColor: '#070B16', backgroundImage: ok
      ? `radial-gradient(ellipse ${lin(f, 42, 78, 30, 120, EASE_OUT)}% ${lin(f, 42, 78, 22, 90, EASE_OUT)}% at 50% 48%, rgba(40,190,120,${0.42 * dim}) 0%, rgba(7,11,22,0) 72%)`
      : `radial-gradient(ellipse 95% 70% at 50% 48%, rgba(255,70,70,${(0.1 + 0.5 * Math.max(0, Math.sin(f * 0.8)) ** 2) * on}) 0%, rgba(7,11,22,0) 72%)`}}>
      {/* they slept through it: morning light comes up from the window */}
      <AbsoluteFill style={{background: `linear-gradient(0deg, rgba(255,170,95,${0.42 * dawn}) 0%, rgba(255,200,150,${0.18 * dawn}) 45%, rgba(7,11,22,0) 80%)`}} />
      <StudyLabel n="02" name="Quietpage" ink="#E7ECF7" font={SANS} f={f} />
      <div style={{position: 'absolute', right: 80, top: 392, fontFamily: MONO, fontWeight: 600, fontSize: 40, color: '#E7ECF7', opacity: 0.75}}>{f < 112 ? '3:12 AM' : '7:04 AM'}</div>
      <div style={{position: 'absolute', left: 330, top: 520, width: 420, height: 760, borderRadius: 64, background: '#11172A',
        boxShadow: `0 0 0 6px #1B2238, 0 30px 80px rgba(0,0,0,0.6), 0 0 ${140 * on * dim}px rgba(110,140,255,${0.45 * dim})`, transform: `translateX(${buzz}px)`}}>
        <div style={{position: 'absolute', inset: 18, borderRadius: 50, background: `rgba(30,40,75,${on * dim})`, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 24, right: 24, top: 120, borderRadius: 28, padding: 26, opacity: on * dim,
            background: ok ? 'rgba(40,190,120,0.18)' : 'rgba(255,80,80,0.18)', border: `2px solid ${ok ? '#3FD08A' : '#FF6B6B'}`}}>
            <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.12em', color: ok ? '#3FD08A' : '#FF6B6B'}}>{ok ? 'RESOLVED' : 'P1 · PAGE'}</div>
            <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 30, color: '#FFFFFF', marginTop: 12, lineHeight: 1.2}}>
              {ok ? 'Rolled back deploy 4182. Latency normal.' : 'checkout-api latency 4.2 s'}
            </div>
            {ok && <div style={{fontFamily: SANS, fontSize: 24, color: 'rgba(255,255,255,0.7)', marginTop: 12}}>No one was woken.</div>}
          </div>
        </div>
      </div>
      <Line text="Sleep through the page." f={f} at={26} color="#E7ECF7" top={1360} />
    </AbsoluteFill>
  );
};

const DOTS = Array.from({length: 54}, (_, i) => ({a: (i / 54) * Math.PI * 2 * 3.1, r: 70 + ((i * 37) % 200)}));
const Holdfast: React.FC<{f: number}> = ({f}) => {
  const I = '#FFFFFF', LOST = '#14152B';
  const away = lin(f, 8, 44, 0, 1, EASE_OUT) - sp(f, 48, 15, 90); // drifts out, is caught, comes home
  const ring = sp(f, 42, 12, 180);
  const caught = f >= 48;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 65% at 50% 42%, #FF8A62 0%, #F2593B 100%)'}}>
      <StudyLabel n="03" name="Holdfast" ink={I} font={SANS} f={f} />
      {DOTS.map((d, i) => {
        const a = d.a + f / 90;
        const lost = i === 9;
        const r = d.r + (lost ? away * 200 : 0);
        const x = 540 + Math.cos(a) * r, y = 860 + Math.sin(a) * r * 0.8;
        return <div key={i} style={{position: 'absolute', left: x - 14, top: y - 14, width: 28, height: 28, borderRadius: 14,
          background: lost ? LOST : 'rgba(255,255,255,0.78)', boxShadow: lost ? `0 0 ${26 * ring}px rgba(20,21,43,0.5)` : 'none'}}>
          {lost && f >= 42 && <div style={{position: 'absolute', left: -26, top: -26, width: 80, height: 80, borderRadius: 40, border: `3px solid ${LOST}`,
            opacity: ring * (1 - lin(f, 80, 100, 0, 1)), transform: `scale(${0.6 + 0.4 * ring})`}} />}
        </div>;
      })}
      {f >= 16 && (
        <div style={{position: 'absolute', left: 80, top: 1170, padding: '14px 22px', borderRadius: 18, background: caught ? '#FFFFFF' : LOST,
          fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.08em', color: caught ? '#F2593B' : '#FFFFFF', ...rise(f, 16)}}>
          {caught ? 'ACCT 2291 · REACHED OUT · STAYING' : 'ACCT 2291 · LOGINS ↓ 62% · RISK HIGH'}
        </div>
      )}
      <Line text={"Know who's leaving\nbefore they do."} f={f} at={24} color={I} top={1270} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ panes → one
const Panes: React.FC<{f: number}> = ({f}) => {
  const merge = sp(f, 62, 18, 110);
  const studies = [<Ledgerwell f={170} />, <Quietpage f={130} />, <Holdfast f={110} />];
  const pw = 290, ph = 516;
  return (
    <AbsoluteFill>
      <Sky f={f + T.panes} />
      <div style={{position: 'absolute', left: 80, top: 340, width: 920, fontFamily: SANS, fontWeight: 700, fontSize: 80, lineHeight: 1.04, letterSpacing: '-0.03em',
        color: '#FFFFFF', textShadow: '0 6px 30px rgba(10,30,80,0.35)', ...rise(f, 4)}}>Built from your product.</div>
      {f >= 40 && <div style={{position: 'absolute', left: 80, top: 438, width: 920, fontFamily: SANS, fontWeight: 600, fontSize: 64, lineHeight: 1.06,
        color: '#FFFFFF', textShadow: '0 6px 30px rgba(10,30,80,0.35)', ...rise(f, 40)}}>Every release gets a film.</div>}
      {studies.map((s, i) => {
        const k = sp(f, 6 + i * 5, 16, 120);
        const x0 = 80 + i * (pw + 25), x = x0 + (395 - x0) * merge;
        return (
          <Pane key={i} x={x} y={640 + (1 - k) * 120} w={pw} h={ph} r={34} style={{opacity: k * (i === 1 ? 1 : 1 - merge * 0.9) * (1 - lin(f, 104, 128, 0, 1)),
            zIndex: i === 1 ? 2 : 1, transform: `scale(${lin(f, 88, 128, 1, 1.45, EASE_IN)})`, transformOrigin: '50% 50%'}}>
            <div style={{width: 1080, height: 1920, transform: `scale(${pw / 1080}) translateY(-240px)`, transformOrigin: '0 0'}}>{s}</div>
          </Pane>
        );
      })}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ the film
export const NivorLaunchFilm: React.FC = () => {
  const f = useCurrentFrame();
  const at = (start: number) => f - start;
  const wipe = (start: number, from: React.ReactNode, to: React.ReactNode) =>
    <Wave p={lin(f, start, start + WIPE, 0, 1, EASE)} f={f} from={from} to={to} band={110} />;
  // each shot is defined once (camera included) so a wipe's two sides match the frames around it exactly
  const clone = <Cam f={f} len={T.wave} to={1.06}><Clone f={f} /></Cam>;
  const reborn = <Cam f={f - T.waveEnd} len={T.s1 - T.waveEnd} to={1.06}><Reborn f={f} /></Cam>;
  const s1 = <Cam f={at(T.s1)} len={T.s2 - T.s1} to={1.07}><Ledgerwell f={at(T.s1)} /></Cam>;
  const s2 = <Cam f={at(T.s2)} len={T.s3 - T.s2} to={1.08}><Quietpage f={at(T.s2)} /></Cam>;
  const s3 = <Cam f={at(T.s3)} len={T.panes - T.s3} to={1.07}><Holdfast f={at(T.s3)} /></Cam>;
  const panes = <Cam f={at(T.panes)} len={T.outro - T.panes} to={1.07}><Panes f={at(T.panes)} /></Cam>;
  let shot: React.ReactNode;
  if (f < T.wave) shot = clone;
  else if (f < T.waveEnd) shot = <Wave p={lin(f, T.wave, T.waveEnd, 0, 1, EASE_OUT)} f={f} from={clone} to={reborn} />;
  else if (f < T.s1) shot = reborn;
  else if (f < T.s1 + WIPE) shot = wipe(T.s1, reborn, s1);
  else if (f < T.s2) shot = s1;
  else if (f < T.s2 + WIPE) shot = wipe(T.s2, s1, s2);
  else if (f < T.s3) shot = s2;
  else if (f < T.s3 + WIPE) shot = wipe(T.s3, s2, s3);
  else if (f < T.panes) shot = s3;
  else if (f < T.panes + WIPE) shot = wipe(T.panes, s3, panes);
  else shot = panes;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Refract />
      {f < T.outro + 14 && shot}
      <Sequence from={T.outro}>
        {/* full frame, no blurred surround (owner, 2026-10-15): the wordmark (y≈260) and the N (≤y≈1520) already sit
            inside the 4:5 band y 240–1590, so the feed crop keeps them without shrinking the outro */}
        <AbsoluteFill style={{opacity: lin(f, T.outro, T.outro + 14, 0, 1), background: '#4A6FBF'}}>
          <OffthreadVideo src={staticFile('nivor/outro-v3.mp4')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />
        </AbsoluteFill>
      </Sequence>
      <Audio src={staticFile('sfx/launchfilm.wav')} />
    </AbsoluteFill>
  );
};

export const _bandForCrop = BAND; // 1080x1350 feed crop = y 240..1590
export const _unusedEaseIn = EASE_IN;
