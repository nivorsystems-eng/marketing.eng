import React from 'react';
import {AbsoluteFill, Audio, random, interpolate, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {MONO, SANS} from '../launch/kit';
import {alive, EASE, EASE_IN, EASE_OUT, punch, rampStyle, shake} from '../launch/motion';
import {SERIF} from '../press/press';
import {Bubbles, CrystalN, Glass, glassRenderer, SkyPlane, skyY, StudioSky, SUN} from './glass';

// NIVOR "RANGE" ad v3, 22.5 s (owner pick A, 2026-10-13). The ad IS the proof: three concept SaaS launch films that
// feel completely different, held together by our glass/water signature, ending on the crystal N.
//   0–2.5 s  HOOK: a sea of identical grey ad cards. "A sea of clones." → "Then, something refreshing." → a droplet
//            falls into the feed and the ripple opens into ORBIT
//   ORBIT     (bright punchy feature drop)                 → refraction wipe (glass pane slides in)
//   NIGHTJAR  (dark cinematic: 3 a.m., the alert, resolved) → ripple wipe
//   FIELDNOTE (warm human founder story)                   → pull back: 3 glass panes in the sky
//   "Three launches. / Three feelings. / One team."      → panes melt together like droplets
//   3D droplet splits into the crystal N (Glass Formula, glass.tsx) → silence → THUNK → ripple → end card
// Signature rule (playbook 5b): glass + water are ONLY ours. Samples use other looks; glass = transitions + finale.
// Playbook: lab/references/nivor-ad-playbook.md. All three brands are fictional and tagged CONCEPT FILM.
// Render with --gl=swangle. Sound: scripts/sfx_range.py (timings = R below).

const O = 74; // the hook: everything after it starts here
export const RANGE_FRAMES = 600 + O;
const FPS = 30;
const B = {wipe1: 102, s2: 120, wipe2: 228, s3: 240, pull: 352, line1: 380, line2: 404, line3: 428, merge: 452, drop: 495,
  split: 508, home: 516, click: 540, word: 552, tag: 562, cta: 574};
export const R = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v + O])) as typeof B;
export const HOOK = {line2: 40, fall: 58, hit: O};
const CTA = 'nivor.technology';
const INK = '#0E1621';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, from: number, to: number, easing?: (x: number) => number) => interpolate(f, [a, b], [from, to], {...clamp, easing});
const sp = (f: number, at: number, cfg: {damping: number; stiffness: number; mass?: number}) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: cfg}));

const Concept: React.FC<{dark?: boolean}> = ({dark}) => (
  <div style={{position: 'absolute', right: 70, top: 120, fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: '0.3em',
    color: dark ? 'rgba(255,255,255,0.7)' : 'rgba(14,22,33,0.45)'}}>CONCEPT FILM BY NIVOR</div>
);

// =============================================================== 0. HOOK: a sea of clones
const CW = 300, CH = 400, GAP = 34;
const Clone: React.FC = () => (
  <div style={{width: CW, height: CH, borderRadius: 28, background: '#E4E6EA', padding: 22, boxSizing: 'border-box', boxShadow: '0 10px 30px rgba(14,22,33,0.06)'}}>
    <div style={{height: 150, borderRadius: 16, background: 'linear-gradient(135deg, #CFD3D9 0%, #BDC2CA 100%)'}} />
    <div style={{marginTop: 22, fontFamily: SANS, fontWeight: 700, fontSize: 25, lineHeight: 1.15, color: '#9AA1AB'}}>The all-in-one platform for modern teams.</div>
    <div style={{marginTop: 14, height: 12, width: '80%', borderRadius: 6, background: '#D3D7DD'}} />
    <div style={{marginTop: 10, height: 12, width: '55%', borderRadius: 6, background: '#D3D7DD'}} />
    <div style={{marginTop: 22, width: 140, height: 40, borderRadius: 20, background: '#BEC3CB', color: '#F4F5F7', fontFamily: SANS, fontWeight: 700, fontSize: 18,
      display: 'flex', alignItems: 'center', justifyContent: 'center'}}>Get started</div>
  </div>
);
const HP = [540, 1250]; // where the droplet lands
const Hook: React.FC<{f: number}> = ({f}) => {
  const scroll = f * 3.4 + 120;
  const step = CH + GAP;
  const sync = 1 + 0.012 * Math.sin((f / 20) * Math.PI * 2); // every clone breathes on the same beat
  const l1 = lin(f, HOOK.line2 - 8, HOOK.line2 - 2, 1, 0);
  const l2 = sp(f, HOOK.line2, {damping: 22, stiffness: 90});
  const fall = lin(f, HOOK.fall, HOOK.hit, 0, 1, EASE_IN);
  return (
    <AbsoluteFill style={{background: '#F4F5F7', overflow: 'hidden'}}>
      {Array.from({length: 6}, (_, r) => Array.from({length: 3}, (_, c) => {
        const y = r * step - (scroll % step) - 40;
        return <div key={`${r}${c}`} style={{position: 'absolute', left: 56 + c * (CW + GAP), top: y, transform: `scale(${sync})`}}><Clone /></div>;
      }))}
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 80% 17% at 50% 40%, rgba(244,245,247,0.97) 45%, rgba(244,245,247,0) 100%)'}} />
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 300, background: 'linear-gradient(180deg, #F4F5F7 45%, rgba(244,245,247,0) 100%)'}} />
      <div style={{position: 'absolute', left: 70, top: 116, fontFamily: SANS, fontWeight: 700, fontSize: 30, letterSpacing: '0.42em', color: INK}}>NIVOR</div>
      {f < HOOK.line2 && (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 700, textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 104, letterSpacing: '-0.03em',
          color: INK, opacity: l1, filter: `blur(${(1 - l1) * 6}px)`}}>A sea of clones.</div>
      )}
      {f >= HOOK.line2 && (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 650, textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 96, letterSpacing: '-0.03em',
          lineHeight: 1.05, color: INK, opacity: l2, transform: `translateY(${(1 - l2) * 24}px)`, filter: `blur(${(1 - l2) * 6}px)`}}>
          Then, something<br /><span style={{color: '#1C9BD8'}}>refreshing.</span>
        </div>
      )}
      {f >= HOOK.fall && f < HOOK.hit && (
        <div style={{position: 'absolute', left: HP[0] - 34, top: lin(fall, 0, 1, -120, HP[1] - 44), width: 68, height: 88, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
          background: 'radial-gradient(circle at 36% 30%, #FFFFFF 0%, rgba(225,246,255,0.95) 18%, rgba(140,205,245,0.6) 58%, rgba(40,140,215,0.85) 100%)',
          boxShadow: 'inset -6px -8px 14px rgba(20,90,170,0.35), 0 12px 24px rgba(14,60,120,0.25)'}} />
      )}
    </AbsoluteFill>
  );
};

// =============================================================== 1. ORBIT: bright punchy feature drop
const OR = '#FF5A1F';
const CUTS = [0, 22, 46, 72, 96];
const Orbit: React.FC<{f: number}> = ({f}) => {
  const beat = CUTS.filter((c) => f >= c).length - 1;
  const lf = f - CUTS[beat];
  const ramp = rampStyle(f < 0 ? 0 : lf + (beat === 0 ? 10 : 0), beat); // beat 0 already moving on frame 0
  const cam = punch(f, [4, 26, 50, 76, 80, 84, 100]);
  return (
    <AbsoluteFill style={{background: '#F4F5F7', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${cam})`, transformOrigin: '50% 45%'}}>
        <div style={{position: 'absolute', inset: 0, ...ramp}}>
          {beat === 0 && (
            <div style={{position: 'absolute', left: 90, top: 640, fontFamily: SANS, fontWeight: 900, fontSize: 330, letterSpacing: '-0.06em', color: INK, lineHeight: 1}}>
              Ship<span style={{color: OR}}>.</span>
              <div style={{height: 18, marginTop: 30, width: `${lin(lf, 0, 20, 30, 100, EASE_OUT)}%`, background: OR, borderRadius: 9}} />
            </div>
          )}
          {beat === 1 && (
            <div style={{position: 'absolute', left: 110, top: 560, width: 860, borderRadius: 40, background: '#FFFFFF', padding: 56,
              boxShadow: '0 40px 90px rgba(14,22,33,0.14), 0 0 0 1px rgba(14,22,33,0.06)'}}>
              <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 30, color: '#7C8592', letterSpacing: '0.12em'}}>ORBIT · DEPLOY #4182</div>
              {['build', 'test', 'deploy'].map((s, i) => {
                const done = lf >= 4 + i * 5;
                return (
                  <div key={s} style={{display: 'flex', justifyContent: 'space-between', marginTop: 34, fontFamily: SANS, fontWeight: 700, fontSize: 64, color: INK}}>
                    <span>{s}</span>
                    <span style={{color: done ? OR : '#C9CED6', transform: `scale(${done ? 0.92 + 0.08 * sp(lf, 4 + i * 5, {damping: 10, stiffness: 300}) : 1})`}}>{done ? '✓' : '·'}</span>
                  </div>
                );
              })}
              <div style={{marginTop: 44, height: 16, borderRadius: 8, background: '#ECEEF2', overflow: 'hidden'}}>
                <div style={{height: '100%', width: `${sp(lf, 2, {damping: 20, stiffness: 90}) * 100}%`, background: OR}} />
              </div>
            </div>
          )}
          {beat === 2 && (
            <div style={{position: 'absolute', left: 0, width: 1080, top: 600, textAlign: 'center', fontFamily: SANS, color: INK}}>
              <div style={{fontWeight: 900, fontSize: 300, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'}}>
                {lin(lf, 0, 20, 12, 0.8, EASE_OUT).toFixed(1)}<span style={{color: OR}}>s</span>
              </div>
              <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: '0.2em', color: '#7C8592'}}>FROM MERGE TO LIVE</div>
            </div>
          )}
          {beat === 3 && (
            <div style={{position: 'absolute', left: 150, top: 560, fontFamily: SANS, fontWeight: 900, fontSize: 128, letterSpacing: '-0.04em', lineHeight: 1.08, color: INK}}>
              {['Preview.', 'Ship.', 'Rollback.'].map((w, i) => (
                <div key={w} style={{opacity: lf >= 4 + i * 4 ? 1 : 0, transform: `translateX(${(1 - sp(lf, 4 + i * 4, {damping: 14, stiffness: 260})) * 80}px)`, color: i === 1 ? OR : INK}}>{w}</div>
              ))}
            </div>
          )}
          {beat === 4 && (
            <div style={{position: 'absolute', left: 0, width: 1080, top: 640, textAlign: 'center'}}>
              <svg width={180} height={180} viewBox="-50 -50 100 100" style={{transform: `rotate(${lf * 6}deg)`}}>
                <circle r={40} fill="none" stroke={INK} strokeWidth={8} />
                <circle cx={40} r={10} fill={OR} />
              </svg>
              <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 140, letterSpacing: '-0.04em', color: INK, marginTop: 20}}>Orbit 2.0</div>
              <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 52, color: OR, marginTop: 6}}>Out now.</div>
            </div>
          )}
        </div>
      </div>
      <Concept />
    </AbsoluteFill>
  );
};

// =============================================================== 2. NIGHTJAR: dark cinematic (no glass: glass is ours)
const NJ = '#FFB547';
const NJR = '#FF5A4E';
const NJ_SPIKE = 50, NJ_RES = 68, NJ_LINE = 76, NJ_BRAND = 96;
const NJ_XS = 80 + (920 * NJ_SPIKE) / 126;
const traceY = (x: number) => 1000 + 7 * Math.sin(x / 23) + 4 * Math.sin(x / 7.3 + 1) - 300 * Math.exp(-(((x - NJ_XS) / 13) ** 2)) + 140 * Math.exp(-(((x - NJ_XS - 24) / 12) ** 2));
const Nightjar: React.FC<{f: number}> = ({f}) => {
  const punchIn = sp(f, NJ_SPIKE, {damping: 16, stiffness: 120}) * (1 - sp(f, NJ_RES, {damping: 20, stiffness: 80}));
  const push = 1 + 0.12 * lin(f, 0, NJ_SPIKE, 0, 1, EASE_OUT) + 0.32 * punchIn;
  const headX = lin(f, 0, 126, 80, 1000);
  const pts: string[] = [];
  for (let x = 40; x <= headX; x += 4) pts.push(`${x},${traceY(x).toFixed(1)}`);
  pts.push(`${headX},${traceY(headX).toFixed(1)}`);
  const hot = f >= NJ_SPIKE && f < NJ_RES;
  const ring = (k: number) => (f < NJ_SPIKE + k * 12 ? -1 : ((f - NJ_SPIKE - k * 12) % 24) / 24);
  const chip = sp(f, NJ_SPIKE + 2, {damping: 16, stiffness: 160});
  const res = sp(f, NJ_RES, {damping: 14, stiffness: 200});
  const l1 = sp(f, 4, {damping: 26, stiffness: 70}) * lin(f, 40, 46, 1, 0);
  const l2 = sp(f, NJ_LINE, {damping: 26, stiffness: 70});
  const br = sp(f, NJ_BRAND, {damping: 26, stiffness: 70});
  const hy = traceY(headX);
  return (
    <AbsoluteFill style={{background: '#06080B', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: `${(NJ_XS / 1080) * 100}% 44%`}}>
        <div style={{position: 'absolute', left: headX - 520, top: hy - 520, width: 1040, height: 1040, borderRadius: '50%',
          background: `radial-gradient(circle, ${hot ? 'rgba(255,90,78,0.30)' : 'rgba(255,181,71,0.24)'} 0%, transparent 62%)`}} />
        {Array.from({length: 9}, (_, k) => <div key={k} style={{position: 'absolute', left: k * 135, top: 0, width: 1, height: 1920, background: 'rgba(255,255,255,0.045)'}} />)}
        <div style={{position: 'absolute', left: 0, top: 1000, width: 1080, height: 1, background: 'rgba(255,255,255,0.07)'}} />
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: `drop-shadow(0 0 10px ${NJ})`}}>
          <polyline points={pts.join(' ')} fill="none" stroke={NJ} strokeWidth={4} strokeLinejoin="round" />
          {f >= NJ_SPIKE && <polyline points={pts.filter((p) => Math.abs(parseFloat(p) - NJ_XS - 8) < 44).join(' ')} fill="none" stroke={NJR} strokeWidth={5} strokeLinejoin="round" />}
        </svg>
        {[0, 1].map((k) => ring(k) >= 0 && f < NJ_RES + 10 && (
          <div key={k} style={{position: 'absolute', left: NJ_XS - 180 * ring(k), top: traceY(NJ_XS) - 180 * ring(k), width: 360 * ring(k), height: 360 * ring(k), borderRadius: '50%',
            border: `3px solid ${NJR}`, opacity: (1 - ring(k)) * lin(f, NJ_RES, NJ_RES + 10, 1, 0)}} />
        ))}
        {/* the head: a hot dot + anamorphic flare */}
        <div style={{position: 'absolute', left: headX - 450, top: hy - 3, width: 900, height: 6, borderRadius: 3, filter: 'blur(3px)', opacity: 0.55,
          background: `linear-gradient(90deg, transparent 0%, ${hot ? NJR : NJ} 50%, transparent 100%)`}} />
        <div style={{position: 'absolute', left: headX - 60, top: hy - 60, width: 120, height: 120, borderRadius: '50%', background: `radial-gradient(circle, ${hot ? NJR : NJ}AA 0%, transparent 65%)`}} />
        <div style={{position: 'absolute', left: headX - 9, top: hy - 9, width: 18, height: 18, borderRadius: '50%', background: '#FFF6E5'}} />
        <div style={{position: 'absolute', left: 90, top: 560, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: '0.18em', color: NJ, opacity: sp(f, 0, {damping: 26, stiffness: 80})}}>
          03:12 AM · EU-WEST</div>
        {f >= NJ_SPIKE && (
          <div style={{position: 'absolute', left: NJ_XS + 70, top: 690, padding: '16px 26px', borderRadius: 14, fontFamily: MONO, fontWeight: 700, fontSize: 26,
            background: f >= NJ_RES ? 'rgba(255,181,71,0.14)' : 'rgba(255,90,78,0.16)', border: `2px solid ${f >= NJ_RES ? NJ : NJR}`, color: f >= NJ_RES ? NJ : NJR,
            opacity: chip, transform: `translateY(${(1 - chip) * 20}px) scale(${f >= NJ_RES ? 0.94 + 0.06 * res : 1})`}}>
            {f >= NJ_RES ? '✓ AUTO-RESOLVED · 41 S' : '▲ P99 LATENCY 2.4 S'}
          </div>
        )}
      </div>
      <div style={{position: 'absolute', left: 0, width: 1080, top: 1240, textAlign: 'center', fontFamily: SANS, fontWeight: 400, fontSize: 92, letterSpacing: '-0.02em', color: '#F4F1EA'}}>
        {f < 46 && <div style={{opacity: l1, filter: `blur(${(1 - l1) * 6}px)`}}>Everyone&apos;s asleep.</div>}
        {f >= NJ_LINE && <div style={{opacity: l2, transform: `translateY(${(1 - l2) * 20}px)`, filter: `blur(${(1 - l2) * 6}px)`}}>Nightjar isn&apos;t.</div>}
        <div style={{marginTop: 34, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.36em', color: 'rgba(244,241,234,0.6)', opacity: br}}>NIGHTJAR · ON-CALL THAT NEVER SLEEPS</div>
      </div>
      <div style={{position: 'absolute', inset: 0, background: NJR, mixBlendMode: 'screen', opacity: f >= NJ_SPIKE ? 0.32 * Math.exp(-(f - NJ_SPIKE) / 7) : 0}} />
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 90% 70% at 50% 45%, rgba(255,181,71,0.35) 0%, transparent 70%)',
        opacity: f >= NJ_RES ? Math.sin(Math.min(Math.PI, ((f - NJ_RES) / 30) * Math.PI)) : 0}} />
      {/* film: grain (one 2-frame clock), vignette, letterbox */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.13, mixBlendMode: 'screen'}}>
        <filter id={`nj-grain-${Math.floor(f / 2)}`}><feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={2} seed={Math.floor(f / 2)} /></filter>
        <rect width={1080} height={1920} filter={`url(#nj-grain-${Math.floor(f / 2)})`} />
      </svg>
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 80% 60% at 50% 50%, transparent 50%, rgba(0,0,0,0.65) 100%)'}} />
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 190, background: '#000'}} />
      <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: 190, background: '#000'}} />
      <Concept dark />
    </AbsoluteFill>
  );
};

// =============================================================== 3. FIELDNOTE: warm human founder story
const Fieldnote: React.FC<{f: number}> = ({f}) => {
  const t = f / FPS;
  const push = 1 + 0.14 * lin(f, 0, 200, 0, 1, EASE_OUT);
  const card = sp(f, 44, {damping: 22, stiffness: 55, mass: 1.1});
  const words = ['We', 'built', 'it', 'at', 'a', 'kitchen', 'table.'];
  return (
    <AbsoluteFill style={{background: 'linear-gradient(170deg, #FFF4E6 0%, #FBE3CC 45%, #F2C9A8 100%)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`}}>
        {Array.from({length: 9}, (_, k) => {
          const r1 = random(`fb${k}`), r2 = random(`fc${k}`);
          const size = 120 + r2 * 260;
          return <div key={k} style={{position: 'absolute', left: r1 * 1080 - size / 2 + Math.sin(t * 0.4 + k) * 30, top: 200 + r2 * 1400 + Math.cos(t * 0.3 + k) * 20,
            width: size, height: size, borderRadius: '50%', background: k % 3 ? '#FFD9A8' : '#FFF1D6', opacity: 0.45 + 0.15 * Math.sin(t * 1.3 + k), filter: 'blur(40px)', transform: `translateY(${-t * (18 + r2 * 30)}px)`}} />;
        })}
        {/* sun flare drifting across (the warm "35 mm" light) */}
        <div style={{position: 'absolute', left: -300 + t * 150, top: -200 + Math.sin(t) * 40, width: 900, height: 900, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,214,160,0.75) 0%, rgba(255,200,140,0.25) 40%, transparent 70%)', mixBlendMode: 'screen'}} />
        <div style={{position: 'absolute', left: 100, width: 880, top: 640, fontFamily: SERIF, fontStyle: 'italic', fontSize: 132, lineHeight: 1.08, color: '#3A2416'}}>
          {words.map((wd, i) => {
            const p = sp(f, 6 + i * 6, {damping: 26, stiffness: 60});
            return <span key={i} style={{display: 'inline-block', marginRight: 30, opacity: p, transform: `translateY(${(1 - p) * 26}px)`, filter: `blur(${(1 - p) * 6}px)`}}>{wd}</span>;
          })}
        </div>
        <div style={{position: 'absolute', left: 104, top: 1080, fontFamily: SANS, fontWeight: 600, fontSize: 40, letterSpacing: '0.02em', color: '#8A5A3A',
          opacity: sp(f, 40, {damping: 26, stiffness: 60})}}>Fieldnote · for every classroom</div>
        <div style={{position: 'absolute', left: 150, top: 1230 + (1 - card) * 220, width: 780, borderRadius: 36, background: 'rgba(255,252,247,0.92)', padding: '40px 46px',
          boxShadow: '0 30px 70px rgba(80,40,20,0.18)', opacity: card, transform: `rotate(${-2 + 2 * card}deg)`}}>
          <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 40, color: '#3A2416'}}>Tomorrow · Period 3</div>
          {['Fractions warm-up', 'Pizza-slice activity', 'Exit ticket'].map((s, i) => {
            const c = sp(f, 62 + i * 9, {damping: 14, stiffness: 200});
            return <div key={s} style={{marginTop: 18, fontFamily: SANS, fontWeight: 500, fontSize: 34, color: '#6B4A33', display: 'flex', gap: 18}}>
              <span style={{color: '#D9822B', transform: `scale(${0.6 + 0.4 * c})`, opacity: c}}>✓</span>{s}</div>;
          })}
        </div>
      </div>
      {[18, 96].map((at) => {
        const q = lin(f, at, at + 30, 0, 1);
        return q > 0 && q < 1 && <div key={at} style={{position: 'absolute', left: -900 + q * 2400, top: -300, width: 700, height: 2600, transform: 'rotate(18deg)', mixBlendMode: 'screen',
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,170,90,0.55) 35%, rgba(255,240,220,0.75) 50%, rgba(255,170,90,0.55) 65%, transparent 100%)', filter: 'blur(30px)',
          opacity: Math.sin(q * Math.PI)}} />;
      })}
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 70% at 50% 45%, transparent 55%, rgba(80,40,20,0.28) 100%)'}} />
      <Concept />
    </AbsoluteFill>
  );
};

// =============================================================== transitions + glass pane chrome
const GlassChrome: React.FC<{radius: number}> = ({radius}) => (
  <>
    <div style={{position: 'absolute', inset: 0, borderRadius: radius, boxShadow: 'inset 0 0 0 2.5px rgba(255,255,255,0.75), inset 0 2px 0 rgba(255,255,255,0.9)', pointerEvents: 'none'}} />
    <div style={{position: 'absolute', inset: 0, borderRadius: radius, background: 'linear-gradient(160deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0) 32%, rgba(255,255,255,0) 70%, rgba(180,230,255,0.18) 100%)', pointerEvents: 'none'}} />
  </>
);

// =============================================================== 4. finale: droplet → crystal N (Glass Formula) → THUNK
const NY = 0.3;
const Finale: React.FC<{f: number}> = ({f}) => {
  const t = f / FPS;
  const camZ = 8.4 - 0.25 * lin(f, R.drop, RANGE_FRAMES, 0, 1);
  const d = f - R.drop;
  const wob = Math.sin(d * 0.75) * Math.exp(-d / 8);
  const dropS = 0.42 * lin(f, R.split - 2, R.split + 10, 1, 0, EASE_IN);
  const sweep = f >= R.click ? lin(f, R.click, R.click + 26, -7, 7) : undefined;
  return (
    <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0, camZ], fov: 30}} gl={{antialias: true, preserveDrawingBuffer: true}} onCreated={glassRenderer}>
      <SkyPlane t={t} swirl={lin(f, R.drop, R.click, 0.6, 2.6, EASE)} calm={lin(f, R.click, RANGE_FRAMES, 0, 1)}
        r1={(f - R.drop) / FPS} r2={f >= R.click ? (f - R.click) / FPS : -1} cy={skyY(NY, camZ)} />
      <ambientLight intensity={0.5} />
      <directionalLight position={SUN.toArray()} intensity={1.8} />
      {dropS > 0.001 && (
        <mesh position={[0, NY, 0.2]} scale={[dropS * (1 + 0.14 * wob), dropS * (1 - 0.14 * wob), dropS]}>
          <sphereGeometry args={[1, 96, 96]} />
          <Glass preset="water" />
        </mesh>
      )}
      <CrystalN f={f} click={R.click} from={R.home} split={R.split} y={NY} />
      <Bubbles f={f} kickAt={R.click} cy={NY} seed="b" />
      <StudioSky sweep={sweep} />
    </ThreeCanvas>
  );
};

// =============================================================== the cut
export const NivorRange: React.FC = () => {
  const f = useCurrentFrame();

  // hook → 1: the droplet's ripple opens ORBIT
  const hr = lin(f, HOOK.hit, HOOK.hit + 30, 0, 1, EASE_OUT);
  // 1 → 2: refraction wipe. A glass pane carrying NIGHTJAR glides in from the right, its thick leading edge bends ORBIT
  const w1 = lin(f, R.wipe1, R.s2 + 10, 0, 1, EASE);
  const paneX = (1 - w1) * 1080;
  const paneS = 0.82 + 0.18 * w1;
  const paneR = 70 * (1 - w1);
  // 2 → 3: ripple wipe from a drop point
  const rip = lin(f, R.wipe2, R.s3 + 14, 0, 1, EASE_OUT);
  const ripR = 1500 * rip;
  // 3 → panes: pull back (camera scale) on a critically damped spring
  const pb = sp(f, R.pull, {damping: 26, stiffness: 46, mass: 1.2});
  const PW = 300, PH = 533;
  const PANES = [{x: 70, y: 560, rot: -5}, {x: 390, y: 470, rot: 0}, {x: 710, y: 560, rot: 5}];
  // panes → droplets
  const mg = (k: number) => sp(f, R.merge + k * 3, {damping: 18, stiffness: 60, mass: 1.1});

  return (
    <AbsoluteFill style={{background: '#F4F5F7'}}>
      {/* ---- 1 ORBIT ---- */}
      {f < HOOK.hit + 30 && <Hook f={f} />}
      {f >= HOOK.hit && f < R.s2 + 10 && (
        <div style={{position: 'absolute', inset: 0, clipPath: `circle(${1500 * hr}px at ${HP[0]}px ${HP[1]}px)`}}>
          <Orbit f={f - O} />
        </div>
      )}
      {f >= HOOK.hit && f < HOOK.hit + 30 && [1, 0.82, 0.66].map((k, i) => (
        <div key={i} style={{position: 'absolute', left: HP[0] - 1500 * hr * k, top: HP[1] - 1500 * hr * k, width: 3000 * hr * k, height: 3000 * hr * k, borderRadius: '50%',
          border: `${4 - i}px solid rgba(120,200,245,${0.9 - i * 0.2})`, boxShadow: '0 0 24px rgba(120,200,245,0.6)', opacity: 1 - hr}} />
      ))}
      {f >= R.wipe1 && f < R.s2 + 10 && (
        <div style={{position: 'absolute', left: paneX, top: 0, width: 1080, height: 1920, transform: `scale(${paneS})`, transformOrigin: '0% 50%',
          borderRadius: paneR, overflow: 'hidden', boxShadow: '-30px 0 80px rgba(14,22,33,0.25)'}}>
          <Nightjar f={f - R.wipe1} />
          <GlassChrome radius={paneR} />
        </div>
      )}
      {f >= R.wipe1 && f < R.s2 + 10 && (
        <div style={{position: 'absolute', left: paneX - 46, top: 0, width: 70, height: 1920, backdropFilter: 'blur(5px) saturate(1.5) brightness(1.08)',
          background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 60%, rgba(255,255,255,0.7) 100%)'}} />
      )}
      {/* ---- 2 NIGHTJAR (full frame) ---- */}
      {f >= R.s2 + 10 && f < R.s3 + 14 && <Nightjar f={f - R.wipe1} />}
      {/* ---- 2 → 3 ripple ---- */}
      {f >= R.wipe2 && f < R.pull && (
        <div style={{position: 'absolute', inset: 0, clipPath: `circle(${ripR}px at 540px 760px)`}}>
          <Fieldnote f={f - R.wipe2} />
        </div>
      )}
      {f >= R.wipe2 && f < R.s3 + 14 && [1, 0.82, 0.66].map((k, i) => (
        <div key={i} style={{position: 'absolute', left: 540 - ripR * k, top: 760 - ripR * k, width: ripR * k * 2, height: ripR * k * 2, borderRadius: '50%',
          border: `${4 - i}px solid rgba(255,255,255,${0.85 - i * 0.2})`, boxShadow: '0 0 24px rgba(160,220,255,0.6)', opacity: 1 - rip}} />
      ))}
      {/* ---- 3 → panes: pull back to three glass panes in the sky, then they melt into one droplet ---- */}
      {f >= R.pull && f < R.drop && (
        <AbsoluteFill>
          <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0, 8.6], fov: 30}} gl={{antialias: true, preserveDrawingBuffer: true}}>
            <SkyPlane t={f / FPS} swirl={lin(f, R.merge, R.drop, 0, 0.6)} />
          </ThreeCanvas>
          <div style={{position: 'absolute', inset: 0, filter: f >= R.merge ? 'url(#goo)' : undefined,
            transform: `translateX(${Math.sin((f - R.pull) / 38) * 26 * pb}px) translateY(${-18 * lin(f, R.pull, R.merge, 0, 1)}px) scale(${1 + 0.05 * lin(f, R.pull + 20, R.merge, 0, 1)})`}}>
            {PANES.map((p, k) => {
              const m = mg(k);
              const full = k === 2 ? 1 - pb : 0; // FIELDNOTE starts filling the frame
              const x = p.x + (0 - p.x) * full + (540 - PW / 2 - p.x) * m;
              const y = p.y + (0 - p.y) * full + (700 - PH / 2 - p.y) * m;
              const wv = PW + (1080 - PW) * full - (PW - 230) * m;
              const hv = PH + (1920 - PH) * full - (PH - 230) * m;
              const rad = 44 * (1 - full) + 115 * m;
              const bob = (Math.sin(f / (16 + k * 5) + k * 2) * 16 + Math.cos(f / 27 + k) * 8) * (1 - full) * (1 - m);
              const content = 1 - lin(f, R.merge, R.merge + 24, 0, 1);
              return (
                <div key={k} style={{position: 'absolute', left: x, top: y + bob, width: wv, height: hv, borderRadius: rad, overflow: 'hidden',
                  transform: `rotate(${(p.rot + Math.sin(f / 30 + k) * 1.5) * (1 - full) * (1 - m)}deg) translateX(${Math.sin(f / 24 + k * 3) * 10 * (1 - full) * (1 - m)}px)`, boxShadow: `0 30px 70px rgba(14,30,70,${0.28 * (1 - m)})`,
                  background: 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #DDF3FF 45%, #9FD0F5 100%)'}}>
                  <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${wv / 1080}, ${hv / 1920})`, transformOrigin: '0 0', opacity: content}}>
                    {k === 0 && <Orbit f={96 + ((f - R.pull) % 24)} />}
                    {k === 1 && <Nightjar f={100 + ((f - R.pull) % 26)} />}
                    {k === 2 && <Fieldnote f={f - R.wipe2} />}
                  </div>
                  <GlassChrome radius={rad} />
                </div>
              );
            })}
          </div>
          <svg width={0} height={0} style={{position: 'absolute'}}>
            <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation={lin(f, R.merge + 10, R.merge + 30, 0.01, 22)} result="b" />
              <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11" /></filter>
          </svg>
          {/* one line at a time */}
          {[[R.line1, R.line2, 'Three launches.'], [R.line2, R.line3, 'Three feelings.'], [R.line3, R.merge + 20, 'One team.']].map(([a, b, s]) => {
            const inn = sp(f, a as number, {damping: 24, stiffness: 90});
            const out = lin(f, (b as number) - 6, b as number, 1, 0);
            if (f < (a as number) || f > (b as number)) return null;
            return <div key={s as string} style={{position: 'absolute', left: 0, width: 1080, top: 1300, textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 76,
              letterSpacing: '-0.01em', color: '#FFFFFF', textShadow: '0 2px 18px rgba(10,30,80,0.55), 0 0 60px rgba(10,30,80,0.35)', opacity: inn * out, transform: `translateY(${(1 - inn) * 24}px)`,
              filter: `blur(${(1 - inn) * 6}px)`}}>{s}</div>;
          })}
        </AbsoluteFill>
      )}
      {/* ---- 4 finale ---- */}
      {f >= R.drop && (
        <AbsoluteFill style={{background: '#9CC0F5'}}>
          <div style={{position: 'absolute', inset: 0, transform: `scale(${punch(f, [R.click]) * 0.5 + 0.5}) ${shake(f, [R.click], 2)}`, transformOrigin: '50% 40%'}}>
            <Finale f={f} />
          </div>
          <div style={{position: 'absolute', left: 140, width: 800, top: 1150, height: 380, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 70%)',
            opacity: sp(f, R.word - 4, {damping: 30, stiffness: 50}), filter: 'blur(10px)'}} />
          <div style={{position: 'absolute', left: 0, width: 1080, top: 1235, textAlign: 'center', transform: alive(f, 'wm', 0.25)}}>
            {[[R.word, 'NIVOR', {fontFamily: SANS, fontWeight: 700, fontSize: 88, letterSpacing: '0.46em', textIndent: '0.46em', color: '#070C14'}],
              [R.tag, 'LAUNCH FILMS FOR SAAS', {marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.42em', textIndent: '0.42em', color: '#34465C'}],
              [R.cta, CTA, {marginTop: 40, fontFamily: SANS, fontWeight: 500, fontSize: 34, color: INK}]].map(([at, s, st]) => {
              const p = sp(f, at as number, {damping: 26, stiffness: 70});
              return <div key={s as string} style={{...(st as React.CSSProperties), opacity: p, transform: `translateY(${(1 - p) * 18}px)`, filter: `blur(${(1 - p) * 5}px)`}}>{s as string}</div>;
            })}
          </div>
        </AbsoluteFill>
      )}
      <Sequence from={0} layout="none"><Audio src={staticFile('sfx/range.wav')} /></Sequence>
    </AbsoluteFill>
  );
};
