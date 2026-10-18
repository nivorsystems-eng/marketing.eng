import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {findPhrase, norm, type CueWord} from '../explainer/cues';
import {MusicBed, type ExplainerProps} from '../explainer/Explainer';
import type {Beat, Timeline} from '../explainer/types';
import {C, Card, Caveat, E, FPS, fmt, H, Kinetic, MONO, SANS, SOFT, sp, Stage, Stamp, Strike, tw, W} from './kit';

// "Making money with AI content, honestly": the SaaS launch-film Short built from kit/BLUEPRINT-MAX.md.
// Every scene is cued to the narration's word timings (timeline.json), so re-voicing (ElevenLabs) re-times everything.

type Cue = (phrase: string, fallback?: number) => number;
type SceneProps = {f: number; dur: number; cue: Cue; tl: Timeline; abs: number};

const CX = 500; // content centre, left of the Shorts button rail

// ---------- small visuals ----------
const PhoneMock: React.FC<{x: number; y: number; w: number; children: React.ReactNode; glow?: string}> = ({x, y, w, children, glow = C.violet}) => {
  const h = w * 2;
  return (
    <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: w * 0.14, padding: w * 0.035,
      background: 'linear-gradient(145deg, #2a3040 0%, #07080c 45%, #1b2030 100%)',
      boxShadow: `0 50px 100px rgba(0,0,0,.65), 0 0 90px ${glow}44, inset 0 0 0 2px rgba(255,255,255,.12), inset 0 2px 0 rgba(255,255,255,.25)`}}>
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.11, overflow: 'hidden', background: C.bg0}}>
        {children}
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 32%)', pointerEvents: 'none'}} />
      </div>
    </div>
  );
};

const Bulb: React.FC<{size: number; color: string}> = ({size, color}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 10 C28 10 16 27 16 43 C16 56 24 64 31 71 C35 75 36 79 36 84 L64 84 C64 79 65 75 69 71 C76 64 84 56 84 43 C84 27 72 10 50 10 Z" fill={color} />
    <rect x="36" y="88" width="28" height="6" rx="3" fill={color} opacity={0.7} />
  </svg>
);
const Megaphone: React.FC<{size: number; color: string}> = ({size, color}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M14 40 L40 40 L78 18 L78 82 L40 60 L14 60 Z" fill={color} />
    <path d="M26 60 L32 84 L44 84 L40 60 Z" fill={color} opacity={0.8} />
    <path d="M86 36 Q94 50 86 64" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" />
  </svg>
);
const Clapper: React.FC<{size: number; open: number}> = ({size, open}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <rect x="10" y="40" width="80" height="50" rx="6" fill={C.bg1} stroke={C.hi} strokeWidth={4} />
    <g transform={`rotate(${-28 * open} 12 38)`}>
      <rect x="10" y="26" width="80" height="14" rx="3" fill={C.hi} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${18 + i * 20} 26 L${28 + i * 20} 40`} stroke={C.bg0} strokeWidth={6} />)}
    </g>
    <text x="50" y="72" textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={16} fill={C.gold}>FINAL CUT</text>
  </svg>
);

// ---------- scene 1 (also frame 0 = thumbnail, and the loop target) ----------
const HookStatic: React.FC<{f: number; crush: number; showCaveat?: boolean}> = ({f, crush, showCaveat = true}) => {
  const p = crush < 0 ? 0 : tw(f, crush, crush + 14, E.io);
  const pop = crush < 0 ? 0 : sp(f - crush - 8);
  const glint = tw(f, 4, 22, E.std);
  const headerOut = crush < 0 ? 0 : tw(f, crush + 18, crush + 30);
  return (
    <>
      {/* header: the thumbnail text */}
      <div style={{position: 'absolute', left: 60, width: 880, top: 250, textAlign: 'center', fontFamily: SANS, fontWeight: 800, opacity: 1 - headerOut, transform: `translateY(${-40 * headerOut}px)`}}>
        <div style={{fontSize: 92, color: C.hi, letterSpacing: '-0.02em', lineHeight: 1}}>1M SHORTS VIEWS PAYS</div>
        <div style={{fontSize: 150, color: C.red, letterSpacing: '-0.03em', lineHeight: 1.05, textShadow: `0 0 60px ${C.red}66`}}>$30–$150</div>
      </div>
      <Card x={CX} y={860} w={800 - 200 * p} h={380} glow={p > 0.5 ? C.red : C.violet}>
        <div style={{position: 'absolute', left: 44, top: 34, fontFamily: MONO, fontSize: 36, color: C.mut, letterSpacing: '0.08em'}}>{p < 0.5 ? 'VIEWS' : 'PAYS'}</div>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 30}}>
          <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 128, color: C.hi, transform: `scale(${1 - p}, ${1 - 0.6 * p})`, opacity: 1 - p, fontVariantNumeric: 'tabular-nums'}}>1,000,000</div>
          <div style={{position: 'absolute', fontFamily: MONO, fontWeight: 700, fontSize: 118, color: C.red, transform: `scale(${0.6 + 0.4 * Math.min(1, pop)})`, opacity: Math.min(1, pop * 1.4), textShadow: `0 0 40px ${C.red}88`}}>$30–150</div>
        </div>
        {/* light sweep */}
        <div style={{position: 'absolute', top: 0, bottom: 0, width: 160, left: -200 + glint * 1100, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.12), transparent)', transform: 'skewX(-18deg)'}} />
      </Card>
      {showCaveat && crush >= 0 && <Caveat text="≈ $0.03–0.15 per 1,000 views · 2026 estimates · varies" f={f} at={crush + 6} y={1090} />}
    </>
  );
};

const S1: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const crush = cue('thirty');
  const cut = cue('bucks') + 10;
  if (f >= cut) {
    // hard cut: deadpan reaction + the open question
    const q = sp(f - cut - 4);
    return (
      <>
        <div style={{position: 'absolute', left: CX - 150, top: 520, fontFamily: SANS, fontWeight: 800, fontSize: 520, color: C.violet, transform: `scale(${q}) rotate(${(1 - q) * 30}deg)`, textShadow: `0 0 60px ${C.violet}`}}>?</div>
      </>
    );
  }
  return <HookStatic f={f} crush={crush} />;
};

// ---------- scene 2: the qualifying bar ----------
const S2: React.FC<SceneProps> = ({f, cue}) => {
  const whip = 1 - tw(f, 0, 8, E.out);
  const rows = [
    {label: 'SUBSCRIBERS', value: 1000, cue: cue('thousand'), fmtv: (v: number) => fmt(v)},
    {label: 'SHORTS VIEWS', value: 10_000_000, cue: cue('ten'), fmtv: (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(v >= 9.95e6 ? 0 : 1)}M` : fmt(v))},
    {label: 'IN DAYS', value: 90, cue: cue('ninety'), fmtv: (v: number) => fmt(v)},
  ];
  return (
    <div style={{position: 'absolute', inset: 0, transform: `translateX(${whip * 900}px)`, filter: whip > 0.05 ? `blur(${whip * 30}px)` : undefined}}>
      <Caveat text="YouTube Partner Program · to earn from ads" f={f} at={2} y={330} color={C.hi} />
      {rows.map((r, i) => {
        const p = tw(f, r.cue - 2, r.cue + 20);
        const inK = sp(f - r.cue + 6, SOFT);
        return (
          <Card key={i} x={CX} y={560 + i * 230} w={820} h={190} glow={C.red} style={{opacity: Math.min(1, inK * 1.5), transform: `translateY(${(1 - Math.min(1, inK)) * 40}px)`}}>
            <div style={{position: 'absolute', left: 40, top: 34, fontFamily: MONO, fontSize: 34, color: C.mut, letterSpacing: '0.08em'}}>{r.label}</div>
            <div style={{position: 'absolute', right: 40, top: 18, fontFamily: MONO, fontWeight: 700, fontSize: 84, color: C.hi}}>{r.fmtv(r.value * p)}</div>
            <div style={{position: 'absolute', left: 40, right: 40, bottom: 34, height: 16, borderRadius: 8, background: C.line}}>
              <div style={{width: `${p * 100}%`, height: '100%', borderRadius: 8, background: `linear-gradient(90deg, ${C.red}, #FF8A9B)`, boxShadow: `0 0 20px ${C.red}`}} />
            </div>
          </Card>
        );
      })}
      <Caveat text="or 4,000 watch hours in 12 months · YouTube Help" f={f} at={cue('ninety') + 14} y={1250} />
    </div>
  );
};

// ---------- scene 3: mass-produced clones aren't paid ----------
const S3: React.FC<SceneProps> = ({f, cue}) => {
  const pull = 1.35 - 0.35 * tw(f, 0, 22, E.io);
  const stamp = cue('monetize');
  const clones = cue('clones');
  return (
    <>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${pull})`, transformOrigin: `${CX}px 800px`}}>
        {Array.from({length: 16}, (_, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const dim = f >= clones ? 0.28 : 1;
          return (
            <Card key={i} x={CX - 330 + col * 220} y={420 + row * 290} w={190} h={260} glow={C.red} radius={22} style={{opacity: dim}}>
              <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <svg width={64} height={64} viewBox="0 0 10 10"><path d="M3 2 L8 5 L3 8 Z" fill={C.mut} /></svg>
              </div>
              <div style={{position: 'absolute', bottom: 18, width: '100%', textAlign: 'center', fontFamily: MONO, fontSize: 22, color: C.mut}}>AI CLIP</div>
            </Card>
          );
        })}
      </div>
      <Stamp text="NOT MONETIZED" f={f} at={stamp} x={CX} y={830} />
      <Caveat text="YouTube update · July 2025 · mass-produced & repetitive content" f={f} at={stamp + 6} y={1340} />
    </>
  );
};

// ---------- scene 4: views are the ad ----------
const S4: React.FC<SceneProps> = ({f, cue}) => {
  const so = tw(f, 0, 12, E.io);
  const pay = cue('paycheck');
  const ad = cue('ad');
  const offer = cue('offer');
  return (
    <>
      {so < 1 && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 620,
        color: C.violet, opacity: 1 - so, transform: `scale(${2.4 - 1.4 * so})`, letterSpacing: '-0.05em'}}>SO</div>}
      <Kinetic text="VIEWS" f={f} at={6} size={150} y={380} x={CX} />
      {f >= pay - 2 && <Kinetic text="≠ PAYCHECK" f={f} at={pay - 2} size={110} y={600} x={CX} color={C.mut} />}
      <Strike f={f} at={pay + 8} x={CX} y={660} w={700} />
      {f >= ad - 2 && (
        <div style={{position: 'absolute', left: 120, top: 830, display: 'flex', alignItems: 'center', gap: 30, transform: `scale(${Math.min(1, sp(f - ad + 2))})`, transformOrigin: '0 50%'}}>
          <Megaphone size={170} color={C.violet} />
          <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 110, color: C.hi}}>= THE AD</div>
        </div>
      )}
      {f >= offer - 3 && (
        <Card x={CX} y={1210} w={640} h={220} glow={C.violet} style={{border: `4px dashed ${C.violet}`, background: `${C.violet}14`, transform: `scale(${Math.min(1, sp(f - offer + 3))})`}}>
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 64, color: C.violet}}>YOUR OFFER ?</div>
        </Card>
      )}
    </>
  );
};

// ---------- scene 5: original idea + somewhere to go ----------
const S5: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const a = cue('original');
  const b = cue('somewhere');
  const card = (at: number, y: number, label: string, icon: React.ReactNode, glow: string) => {
    const k = Math.min(1, sp(f - at + 3));
    return (
      <Card x={CX} y={y} w={720} h={260} glow={glow} style={{opacity: k, transform: `translateX(${(1 - k) * 120}px)`}}>
        <div style={{position: 'absolute', left: 30, top: 50}}>{icon}</div>
        <div style={{position: 'absolute', left: 200, top: 82, width: 480, fontFamily: SANS, fontWeight: 800, fontSize: 64, color: C.hi, lineHeight: 1.05}}>{label}</div>
      </Card>
    );
  };
  return (
    <>
      {card(a, 640, 'ORIGINAL IDEA', <Bulb size={140} color={C.gold} />, C.gold)}
      {card(b, 960, 'NEXT STEP →', <svg width={140} height={140} viewBox="0 0 10 10"><path d="M1 5 H8 M5 2 L8 5 L5 8" stroke={C.cyan} strokeWidth={1.2} fill="none" strokeLinecap="round" /></svg>, C.cyan)}
    </>
  );
};

// ---------- scene 6: the pipeline (Z-dolly in) ----------
const S6: React.FC<SceneProps> = ({f, cue}) => {
  const dolly = tw(f, 0, 24, E.io);
  const nodes = [
    {label: 'SCRIPT DRAFT', at: cue('script')},
    {label: 'VOICE', at: cue('voice')},
    {label: 'SCENES', at: cue('scenes')},
    {label: 'EDIT', at: cue('edit')},
  ];
  return (
    <div style={{position: 'absolute', inset: 0, transform: `scale(${2.6 - 1.6 * dolly})`, transformOrigin: `${CX}px 820px`, filter: dolly < 0.95 ? `blur(${(1 - dolly) * 16}px)` : undefined, opacity: 0.3 + 0.7 * dolly}}>
      <div style={{position: 'absolute', left: CX - 4, top: 460, width: 8, height: 720, borderRadius: 4, background: `linear-gradient(${C.violet}, ${C.cyan})`, opacity: 0.6}} />
      <div style={{position: 'absolute', left: CX - 70, top: 300, width: 140, height: 70, borderRadius: 35, background: `${C.violet}33`, border: `2px solid ${C.violet}`,
        fontFamily: MONO, fontSize: 34, color: C.hi, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>AI</div>
      {nodes.map((n, i) => {
        const lit = tw(f, n.at - 2, n.at + 8);
        return (
          <Card key={i} x={CX} y={500 + i * 220} w={600} h={150} glow={lit > 0.5 ? C.cyan : C.violet}
            style={{border: `2px solid ${lit > 0.5 ? C.cyan : C.line}`, transform: `scale(${1 + 0.06 * lit * (1 - tw(f, n.at + 8, n.at + 20))})`}}>
            <div style={{position: 'absolute', left: 40, top: 46, width: 56, height: 56, borderRadius: 28, background: lit > 0.5 ? C.cyan : C.line, boxShadow: lit > 0.5 ? `0 0 30px ${C.cyan}` : undefined}} />
            <div style={{position: 'absolute', left: 130, top: 40, fontFamily: SANS, fontWeight: 800, fontSize: 62, color: lit > 0.5 ? C.hi : C.mut}}>{n.label}</div>
          </Card>
        );
      })}
    </div>
  );
};

// ---------- scene 7: you stay the director ----------
const S7: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const d = cue('director');
  const fc = cue('final');
  const open = f < d ? 1 : 1 - tw(f, d, d + 5, E.in);
  const badge = Math.min(1, sp(f - fc + 2));
  return (
    <>
      <div style={{position: 'absolute', left: CX - 260, top: 380, transform: `rotate(-6deg) scale(${Math.min(1, sp(f - 2))})`}}><Clapper size={520} open={open} /></div>
      <div style={{position: 'absolute', left: CX - 150, top: 1000, padding: '22px 40px', borderRadius: 26, background: `${C.gold}22`, border: `4px solid ${C.gold}`,
        fontFamily: SANS, fontWeight: 800, fontSize: 64, color: C.gold, opacity: badge, transform: `scale(${0.7 + 0.3 * badge})`, boxShadow: `0 0 50px ${C.gold}55`}}>YOU ✓</div>
    </>
  );
};

// ---------- scene 8: portal dive into this video ----------
const S8: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const dive = cue('made');
  const k = tw(f, dive, dive + 20, E.in);
  const flash = interpolate(f, [dive + 16, dive + 19, dive + 24], [0, 0.35, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const after = f >= dive + 20;
  const name = cue('shorts');
  return (
    <>
      {!after && (
        <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + 8 * k})`, transformOrigin: `${CX}px 820px`, filter: k > 0.05 ? `blur(${k * 10}px)` : undefined}}>
          <PhoneMock x={CX} y={820} w={420}>
            {/* this very video's opening frame, rendered live at small scale */}
            <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${(420 * 0.93) / W})`, transformOrigin: '0 0'}}>
              <Stage frame={abs} glow={C.red} />
              <HookStatic f={0} crush={-1} showCaveat={false} />
            </div>
          </PhoneMock>
          <Caveat text="↓ this video" f={f} at={2} y={1290} color={C.cyan} />
        </div>
      )}
      {after && (
        <>
          <Kinetic text="OUR PRODUCT" f={f} at={dive + 20} size={44} y={600} x={CX} color={C.mut} mono weight={700} />
          <div style={{position: 'absolute', left: 40, width: 920, top: 680, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 150, lineHeight: 0.95, letterSpacing: '-0.04em',
            background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, WebkitBackgroundClip: 'text', color: 'transparent', transform: `scale(${Math.min(1, sp(f - Math.max(name, dive + 20)))})`}}>
            SHORTS<br />SYSTEM
          </div>
        </>
      )}
      <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
    </>
  );
};

// ---------- scene 9: type a topic → first cut (faithful mock of make.py's real output) ----------
const S9: React.FC<SceneProps> = ({f, cue}) => {
  const typeAt = cue('type');
  const cmd = '$ python make.py "first $100K"';
  const chars = Math.max(0, Math.min(cmd.length, Math.floor((f - typeAt) * 1.6)));
  const build = cue('builds');
  const firstCut = cue('first cut');
  const steps = ['1/3 writing the script…', '2/3 narration…', '3/3 rendering…'];
  const prog = tw(f, build, firstCut, E.std);
  const phone = Math.min(1, sp(f - firstCut + 2));
  const tags = [{t: 'HOST', at: cue('host')}, {t: 'SCENES', at: cue('scenes')}, {t: 'VOICE', at: cue('voice')}];
  return (
    <>
      <Card x={CX} y={500} w={880} h={440} glow={C.violet} radius={26}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 56, background: '#0C0F17', borderBottom: `2px solid ${C.line}`}}>
          {[C.red, C.gold, C.green].map((c, i) => <div key={i} style={{position: 'absolute', left: 26 + i * 34, top: 18, width: 20, height: 20, borderRadius: 10, background: c}} />)}
          <div style={{position: 'absolute', right: 28, top: 12, fontFamily: MONO, fontSize: 26, color: C.mut}}>shorts-system</div>
        </div>
        <div style={{position: 'absolute', left: 36, top: 84, right: 36, fontFamily: MONO, fontSize: 36, lineHeight: 1.5, color: C.hi}}>
          <div>{cmd.slice(0, chars)}<span style={{opacity: Math.floor(f / 8) % 2 ? 1 : 0}}>▌</span></div>
          {steps.map((s, i) => f >= build + i * 10 && <div key={i} style={{color: i === 2 && prog >= 1 ? C.green : C.mut}}>{s}</div>)}
          {prog >= 1 && <div style={{color: C.green}}>done: out/first-100k.mp4</div>}
        </div>
        <div style={{position: 'absolute', left: 36, right: 36, bottom: 34, height: 14, borderRadius: 7, background: C.line}}>
          <div style={{width: `${prog * 100}%`, height: '100%', borderRadius: 7, background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`}} />
        </div>
      </Card>
      <div style={{opacity: phone, transform: `translateY(${(1 - phone) * 80}px)`}}>
        <PhoneMock x={330} y={1100} w={270}>
          <Img src={staticFile('launch/demo-frame2.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        </PhoneMock>
      </div>
      {tags.map((t, i) => {
        const k = Math.min(1, sp(f - t.at + 2));
        return (
          <div key={i} style={{position: 'absolute', left: 560, top: 930 + i * 130, padding: '16px 32px', borderRadius: 22, background: `${C.cyan}1f`, border: `3px solid ${C.cyan}`,
            fontFamily: SANS, fontWeight: 800, fontSize: 50, color: C.hi, opacity: k, transform: `translateX(${(1 - k) * 80}px)`}}>✓ {t.t}</div>
        );
      })}
      <Caveat text="sped up · mock of the real CLI output" f={f} at={typeAt + 4} y={760} />
    </>
  );
};

// ---------- scene 10: ideas, not keyframes ----------
const S10: React.FC<SceneProps> = ({f, cue}) => {
  const ideas = cue('ideas');
  const keys = cue('keyframes');
  const bulb = Math.min(1, sp(f - ideas + 2));
  return (
    <>
      <div style={{position: 'absolute', left: CX - 150, top: 330, transform: `scale(${bulb})`, filter: `drop-shadow(0 0 50px ${C.gold})`}}><Bulb size={300} color={C.gold} /></div>
      <Card x={CX} y={1020} w={860} h={360} glow={C.violet} style={{opacity: f >= keys ? 0.35 : 1}}>
        {[0, 1, 2, 3].map((r) => (
          <div key={r} style={{position: 'absolute', left: 40, right: 40, top: 50 + r * 75, height: 4, background: C.line}}>
            {Array.from({length: 9}, (_, i) => (
              <div key={i} style={{position: 'absolute', left: `${((i * 13 + r * 7) % 100)}%`, top: -14, width: 28, height: 28, background: r % 2 ? C.cyan : C.violet, transform: 'rotate(45deg)', borderRadius: 4}} />
            ))}
          </div>
        ))}
      </Card>
      <Strike f={f} at={keys + 4} x={CX} y={1010} w={820} />
    </>
  );
};

// ---------- scene 11: launching soon (no price until checkout is live) ----------
const S11: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const k = Math.min(1, sp(f - 2, SOFT));
  const pulse = 1 + 0.03 * Math.sin(f / 5);
  return (
    <>
      <Card x={CX} y={700} w={780} h={460} glow={C.violet} style={{transform: `translateY(${(1 - k) * 80}px) rotateX(${(1 - k) * 20}deg)`, opacity: k}}>
        <div style={{position: 'absolute', top: 70, width: '100%', textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 112, lineHeight: 0.95, letterSpacing: '-0.04em',
          background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, WebkitBackgroundClip: 'text', color: 'transparent'}}>SHORTS<br />SYSTEM</div>
        <div style={{position: 'absolute', bottom: 60, left: '50%', transform: `translateX(-50%) scale(${pulse})`, padding: '14px 36px', borderRadius: 40, background: `${C.violet}33`,
          border: `3px solid ${C.violet}`, fontFamily: MONO, fontSize: 40, color: C.hi, whiteSpace: 'nowrap'}}>LAUNCHING SOON</div>
      </Card>
      <Caveat text="no income claims · not financial advice" f={f} at={cue('promises')} y={980} color={C.hi} />
    </>
  );
};

// ---------- scene 12: the joke ----------
const S12: React.FC<SceneProps> = ({f, cue, tl, abs}) => {
  const rep = cue('reposting');
  const bold = cue('bold');
  return (
    <>
      {Array.from({length: 40}, (_, i) => {
        const at = rep + Math.floor(i * 0.7);
        if (f < at) return null;
        const col = i % 5;
        const row = Math.floor(i / 5);
        return (
          <Img key={i} src={staticFile('assets/vp-catphone.png')} style={{position: 'absolute', left: 80 + col * 170, top: 250 + row * 150, width: 120, height: 140, objectFit: 'contain',
            opacity: f >= bold ? 0.35 : 1, transform: `scale(${Math.min(1, sp(f - at))})`}} />
        );
      })}
      <Stamp text="BOLD." f={f} at={bold} x={CX} y={820} color={C.gold} size={200} rot={-8} />
    </>
  );
};

// ---------- scene 13: CTA, then pull back into frame 0 (loop) ----------
const S13: React.FC<SceneProps> = ({f, dur, cue, tl, abs}) => {
  const c = cue('comment');
  const back = cue('tag');
  const bubble = Math.min(1, sp(f - c + 2));
  const out = tw(f, back, back + 12, E.in);
  const loop = tw(f, back, Math.min(dur - 2, back + 20), E.io);
  return (
    <>
      {out < 1 && (
        <div style={{position: 'absolute', left: 150, top: 560, transform: `scale(${bubble * (1 - out)})`, transformOrigin: '20% 100%'}}>
          <div style={{padding: '40px 64px', borderRadius: 50, background: C.hi, fontFamily: SANS, fontWeight: 800, fontSize: 130, color: C.bg0, letterSpacing: '-0.03em', boxShadow: `0 0 80px ${C.violet}88`}}>SYSTEM</div>
          <div style={{position: 'absolute', left: 80, bottom: -40, width: 0, height: 0, borderLeft: '30px solid transparent', borderRight: '30px solid transparent', borderTop: `48px solid ${C.hi}`}} />
        </div>
      )}
      {f >= back && (
        <div style={{position: 'absolute', inset: 0, opacity: loop, transform: `scale(${1.12 - 0.12 * loop})`, transformOrigin: `${CX}px 800px`}}>
          <HookStatic f={0} crush={-1} showCaveat={false} />
        </div>
      )}
    </>
  );
};

const SCENES: React.FC<SceneProps>[] = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13];
// glow colour story: red (problem) → violet/cyan (system) → gold (joke) → back to the hook palette
const GLOW = [C.red, C.red, C.red, C.violet, C.violet, C.violet, C.violet, C.violet, C.violet, C.gold, C.violet, C.gold, C.red];

// ---------- captions (word-by-word, 1–3 words) ----------
const Captions: React.FC<{beats: Beat[]; frame: number; hide: boolean; accent: string}> = ({beats, frame, hide, accent}) => {
  const s = frame / FPS;
  const chunks = React.useMemo(() => {
    const out: {words: {w: string; s: number; e: number}[]; s: number; e: number}[] = [];
    for (const b of beats) {
      let cur: {w: string; s: number; e: number}[] = [];
      b.words.forEach((w, k) => {
        cur.push({w: w.w, s: w.start, e: w.end});
        const next = b.words[k + 1];
        if (cur.length >= 3 || /[.,!?;:]$/.test(w.w) || (next && cur.map((x) => x.w).join(' ').length + next.w.length > 18)) {
          out.push({words: cur, s: cur[0].s, e: w.end});
          cur = [];
        }
      });
      if (cur.length) out.push({words: cur, s: cur[0].s, e: cur[cur.length - 1].e});
    }
    return out;
  }, [beats]);
  if (hide) return null;
  const i = chunks.findIndex((c, k) => s >= c.s - 0.03 && s < (chunks[k + 1]?.s ?? c.e + 0.3));
  if (i < 0) return null;
  const c = chunks[i];
  return (
    <div style={{position: 'absolute', left: 60, width: 880, top: 1390, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 64, letterSpacing: '-0.01em'}}>
      {c.words.map((w, k) => {
        const on = s >= w.s - 0.02 && s < w.e + 0.04;
        return (
          <span key={k} style={{display: 'inline-block', margin: '0 12px', color: on ? accent : C.hi, transform: `scale(${on ? 1.06 : 1})`, textShadow: '0 4px 18px rgba(0,0,0,.8)'}}>
            {w.w.replace(/[—]/g, '')}
          </span>
        );
      })}
    </div>
  );
};

export const LaunchFilm: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  if (!timeline) return null;
  const tl = timeline;
  const starts = tl.beats.map((b) => Math.round(b.start * FPS));
  let bi = starts.findIndex((s, i) => frame >= s && (i + 1 >= starts.length || frame < starts[i + 1]));
  if (bi < 0) bi = 0;
  const b0 = starts[bi];
  const dur = (bi + 1 < starts.length ? starts[bi + 1] : durationInFrames) - b0;
  const words: CueWord[] = tl.beats[bi].words.map((w) => ({t: norm(w.w), f0: w.start * FPS - b0, f1: w.end * FPS - b0}));
  const cue: Cue = (phrase, fallback = 4) => {
    const c = findPhrase(words, phrase);
    return c ? Math.max(0, Math.round(c.f0) - 1) : fallback;
  };
  const Scene = SCENES[bi] ?? S13;
  // always-on camera drift (alternating direction per scene); slower when the host is talking big in frame
  const f = frame - b0;
  const dir = bi % 2 ? 1 : -1;
  const drift = 1 + 0.009 * (f / FPS);
  const lastHide = bi === tl.beats.length - 1 && frame >= durationInFrames - 14;
  // sound design: one prominent effect at a time
  const sfx: [number, string, number][] = [];
  const at = (b: number, phrase: string) => {
    const ws: CueWord[] = tl.beats[b].words.map((w) => ({t: norm(w.w), f0: w.start * FPS, f1: w.end * FPS}));
    const c = findPhrase(ws, phrase);
    return c ? Math.round(c.f0) : starts[b];
  };
  sfx.push([at(0, 'thirty'), 'whump', 0.5], [starts[1], 'whoosh', 0.35], [at(2, 'monetize'), 'stamp', 0.55], [at(3, 'ad'), 'swoosh_up', 0.35],
    [starts[5], 'whoosh', 0.35], [at(6, 'director'), 'click', 0.45], [at(6, 'final'), 'ding', 0.4], [at(7, 'made') - 24, 'riser', 0.4], [at(7, 'made'), 'whoosh', 0.5],
    [at(8, 'first cut'), 'ding', 0.4], [at(9, 'ideas'), 'pop', 0.4], [at(10, 'launching'), 'sparkle', 0.35], [at(11, 'reposting'), 'pop', 0.35], [at(11, 'bold'), 'boing', 0.5],
    [at(12, 'comment'), 'pop', 0.45], [at(12, 'tag'), 'whoosh', 0.3]);
  return (
    <AbsoluteFill style={{background: C.bg0}}>
      <Stage frame={frame} glow={GLOW[bi]} glow2={bi >= 3 ? C.cyan : C.violet}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${drift}) translateX(${dir * f * 0.12}px)`, transformOrigin: `${CX}px 860px`}}>
          <Scene f={f} dur={dur} cue={cue} tl={tl} abs={frame} />
        </div>
      </Stage>
      <Captions beats={tl.beats} frame={frame} hide={frame < 3 || lastHide} accent={bi >= 3 ? C.cyan : C.red} />
      <Audio src={staticFile(`content/${tl.slug}/voice.wav`)} />
      {tl.music && <MusicBed timeline={tl} fps={FPS} />}
      {sfx.map(([t, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, t)} durationInFrames={FPS * 2} layout="none">
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
