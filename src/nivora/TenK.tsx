import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {findPhrase, norm, type CueWord} from '../explainer/cues';
import {MusicBed, type ExplainerProps} from '../explainer/Explainer';
import type {Beat, Timeline} from '../explainer/types';
import {C, Card, Caveat, E, FPS, fmt, Kinetic, MONO, SANS, SNAPPY, SOFT, sp, Stage, Stamp, Strike, tw, W} from '../launch/kit';
import {CashRain} from './Elements';

// Nivora #1 — "What $10K a month actually looks like": entertainment first (the dream), then the turn to discipline and
// consistency, then a light, literal pitch for the motion pack. Motion-only (no character). Cued to the narration words.

type Cue = (phrase: string, fallback?: number) => number;
type P = {f: number; dur: number; cue: Cue; tl: Timeline};
const CX = 500;

const Phone: React.FC<{x: number; y: number; w: number; children: React.ReactNode}> = ({x, y, w, children}) => (
  <div style={{position: 'absolute', left: x - w / 2, top: y - w, width: w, height: w * 2, borderRadius: w * 0.14, padding: w * 0.035,
      background: 'linear-gradient(145deg, #2a3040 0%, #07080c 45%, #1b2030 100%)',
      boxShadow: `0 50px 100px rgba(0,0,0,.65), 0 0 90px ${C.green}44, inset 0 0 0 2px rgba(255,255,255,.12), inset 0 2px 0 rgba(255,255,255,.25)`}}>
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.11, overflow: 'hidden', background: C.bg0}}>
        {children}
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 32%)', pointerEvents: 'none'}} />
      </div>
  </div>
);

/** A dream photo card: floats in with a 3D orbit tilt and settles, glass border + glow. */
const Photo: React.FC<{src: string; f: number; at: number; x: number; y: number; w: number; tilt?: number; glow?: string}> = ({src, f, at, x, y, w, tilt = -8, glow = C.violet}) => {
  if (f < at) return null;
  const k = Math.min(1, sp(f - at, SOFT));
  const h = w * 1.25;
  const drift = Math.sin((f - at) / 40) * 2;
  return (
    <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, perspective: 1200}}>
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 30, overflow: 'hidden', opacity: k,
        boxShadow: `0 40px 90px rgba(0,0,0,.6), 0 0 70px ${glow}55`, transform: `translateY(${(1 - k) * 160}px) rotateY(${(1 - k) * 35 + tilt + drift}deg) rotateZ(${(1 - k) * -6}deg) scale(${0.85 + 0.15 * k})`}}>
        <Img src={staticFile(`assets/${src}.png`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.1 + 0.0015 * (f - at)})`, filter: 'saturate(1.08) contrast(1.06)'}} />
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 30%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.35) 100%)', pointerEvents: 'none'}} />
        <div style={{position: 'absolute', inset: 0, borderRadius: 30, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18), inset 0 2px 0 rgba(255,255,255,0.3)', pointerEvents: 'none'}} />
      </div>
    </div>
  );
};

const Balance: React.FC<{f: number; roll: number; static0?: boolean}> = ({f, roll, static0}) => {
  const v = static0 ? 10000 : 10000 * tw(f, roll, roll + 24, E.out);
  return (
    <Phone x={CX} y={1060} w={420}>
      <div style={{position: 'absolute', top: 70, width: '100%', textAlign: 'center', fontFamily: MONO, fontSize: 26, color: C.mut, letterSpacing: '0.1em'}}>DEPOSIT · THE 1ST</div>
      <div style={{position: 'absolute', top: 250, width: '100%', textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 82, color: C.green, textShadow: `0 0 40px ${C.green}88`}}>+${fmt(v)}</div>
      <div style={{position: 'absolute', top: 360, left: 40, right: 40, height: 4, borderRadius: 2, background: C.line}} />
      {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', top: 420 + i * 90, left: 40, right: 40, height: 56, borderRadius: 14, background: C.bg1, border: `1px solid ${C.line}`}} />)}
    </Phone>
  );
};

const Header: React.FC<{opacity?: number}> = ({opacity = 1}) => (
  <div style={{position: 'absolute', left: 60, width: 880, top: 250, textAlign: 'center', fontFamily: SANS, fontWeight: 800, opacity}}>
    <div style={{fontSize: 70, color: C.hi, letterSpacing: '-0.02em', lineHeight: 1}}>WHAT</div>
    <div style={{fontSize: 170, lineHeight: 1, letterSpacing: '-0.04em', background: `linear-gradient(90deg, ${C.green}, ${C.cyan})`, WebkitBackgroundClip: 'text', color: 'transparent'}}>$10K/MO</div>
    <div style={{fontSize: 60, color: C.mut, letterSpacing: '-0.01em', lineHeight: 1.1}}>ACTUALLY LOOKS LIKE</div>
  </div>
);

const S1: React.FC<P> = ({f, cue}) => {
  const looks = cue('looks');
  return (
    <>
      <Header opacity={1 - tw(f, looks + 10, looks + 22)} />
      <div style={{transform: `scale(${1 + 0.04 * (1 - tw(f, looks, looks + 10))})`, transformOrigin: `${CX}px 980px`}}><Balance f={f} roll={0} static0 /></div>
    </>
  );
};
const S2: React.FC<P> = ({f, cue}) => {
  const n = cue('three hundred');
  const v = 333 * tw(f, n, n + 22, E.out);
  return (
    <>
      <Card x={CX} y={820} w={820} h={420} glow={C.green}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 210, color: C.green, lineHeight: 1, textShadow: `0 0 50px ${C.green}77`}}>${Math.round(v)}</div>
          <div style={{fontFamily: MONO, fontSize: 52, color: C.hi, letterSpacing: '0.12em', opacity: tw(f, n + 18, n + 26)}}>/ DAY</div>
        </div>
      </Card>
      <Caveat text="after taxes ≈ a $160K salary (US, 2025 est.)" f={f} at={cue('after taxes')} y={1080} />
    </>
  );
};
const S3: React.FC<P> = ({f, cue}) => (
  <>
    <Photo src="lx2-penthouse-a" f={f} at={cue('penthouse') - 4} x={CX} y={860} w={660} />
    <Stamp text="YOURS" f={f} at={cue('city')} x={CX + 170} y={1170} color={C.green} size={96} rot={-10} />
  </>
);
const S4: React.FC<P> = ({f, cue}) => {
  const sat = cue('saturday');
  const whip = sat < 0 ? 0 : tw(f, sat - 2, sat + 6, E.in);
  return (
    <>
      <div style={{position: 'absolute', inset: 0, transform: `translateX(${-whip * 1100}px)`, filter: whip > 0.05 && whip < 0.95 ? `blur(${whip * 20}px)` : undefined}}>
        <Photo src="lx2-rooftop" f={f} at={cue('rooftop') - 4} x={CX} y={860} w={640} tilt={6} glow={C.gold} />
      </div>
      {f >= sat && <Photo src="lx2-driveway-a" f={f} at={sat} x={CX} y={860} w={640} tilt={-6} glow={C.red} />}
    </>
  );
};
const S5: React.FC<P> = ({f, cue}) => (
  <>
    <Photo src="lx2-beach" f={f} at={cue('beach') - 4} x={CX} y={860} w={640} tilt={-4} glow={C.cyan} />
  </>
);
const S6: React.FC<P> = ({f, cue}) => {
  const off = cue('nobody films');
  const on = f < off ? 1 : 1 - tw(f, off, off + 6);
  return (
    <>
      <div style={{position: 'absolute', left: CX - 330, top: 640, width: 660, height: 480, border: `4px solid ${C.hi}44`, borderRadius: 18}}>
        {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], i) => (
          <div key={i} style={{position: 'absolute', [x ? 'right' : 'left']: -4, [y ? 'bottom' : 'top']: -4, width: 70, height: 70,
            borderTop: y ? undefined : `10px solid ${C.hi}`, borderBottom: y ? `10px solid ${C.hi}` : undefined, borderLeft: x ? undefined : `10px solid ${C.hi}`, borderRight: x ? `10px solid ${C.hi}` : undefined}} />
        ))}
        <div style={{position: 'absolute', left: 40, top: 30, display: 'flex', alignItems: 'center', gap: 16, fontFamily: MONO, fontWeight: 700, fontSize: 44, color: C.red, opacity: on}}>
          <span style={{width: 30, height: 30, borderRadius: 15, background: C.red, boxShadow: `0 0 20px ${C.red}`}} />REC
        </div>
      </div>
      {f >= off && <Kinetic text="OFF CAMERA" f={f} at={off + 4} size={110} y={1180} x={CX} color={C.mut} />}
    </>
  );
};
const Streak: React.FC<{f: number; from: number; to: number; filled?: number; glow?: boolean}> = ({f, from, to, filled, glow}) => {
  const cols = 15, rows = 25;
  const n = filled ?? Math.floor(365 * tw(f, from, to, E.std));
  return (
    <div style={{position: 'absolute', left: CX - 405, top: 420, width: 810, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8, filter: glow ? `drop-shadow(0 0 18px ${C.green}88)` : undefined}}>
      {Array.from({length: cols * rows}, (_, i) => (
        <div key={i} style={{aspectRatio: '1', borderRadius: 7, background: i < n && i < 365 ? (i % 7 === 3 ? C.cyan : C.green) : C.line, opacity: i < 365 ? 1 : 0}} />
      ))}
    </div>
  );
};
const S7: React.FC<P> = ({f, dur, cue}) => <Streak f={f} from={cue('showing')} to={dur + 40} />;
const S8: React.FC<P> = ({f, cue}) => {
  const k = Math.min(1, sp(f - cue('thirty') + 2, SNAPPY));
  return (
    <>
      <Card x={CX} y={860} w={840} h={420} glow={C.green}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24, fontFamily: MONO, fontWeight: 700, color: C.hi}}>
          <span style={{fontSize: 110}}>1.01<sup style={{fontSize: 56}}>365</sup></span>
          <span style={{fontSize: 110, color: C.green, transform: `scale(${k})`, display: 'inline-block', textShadow: `0 0 40px ${C.green}`}}>≈37.8×</span>
        </div>
      </Card>
      <Caveat text="compounding math · not a promise" f={f} at={cue('better every') } y={1100} />
    </>
  );
};
const S9: React.FC<P> = ({f, cue}) => (
  <>
    <Streak f={f} from={0} to={1} filled={365} glow={f >= cue('compounds')} />
    <div style={{position: 'absolute', left: 0, width: W, top: 1240, textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 96, color: C.green, opacity: tw(f, cue('every day'), cue('every day') + 8)}}>365 / 365</div>
  </>
);
const S10: React.FC<P> = ({f, cue}) => {
  const p = tw(f, cue('trust'), cue('process') + 14, E.out);
  return (
    <>
      <div style={{position: 'absolute', left: 120, top: 700, fontFamily: MONO, fontSize: 36, color: C.mut, letterSpacing: '0.1em'}}>SIDELINE</div>
      <div style={{position: 'absolute', right: 160, top: 700, fontFamily: MONO, fontSize: 36, color: C.green, letterSpacing: '0.1em'}}>IN THE GAME</div>
      <div style={{position: 'absolute', left: 120, right: 160, top: 780, height: 26, borderRadius: 13, background: C.line}}>
        <div style={{width: `${p * 100}%`, height: '100%', borderRadius: 13, background: `linear-gradient(90deg, ${C.violet}, ${C.green})`, boxShadow: `0 0 30px ${C.green}`}} />
      </div>
      <div style={{position: 'absolute', left: 120 + p * 700 - 30, top: 760, width: 66, height: 66, borderRadius: 33, background: C.hi, boxShadow: `0 0 30px ${C.hi}`}} />
    </>
  );
};
const S11: React.FC<P> = ({f, cue}) => {
  const k = Math.min(1, sp(f - 2, SOFT));
  return (
    <>
      <Card x={CX} y={820} w={780} h={520} glow={C.violet} style={{opacity: k, transform: `translateY(${(1 - k) * 80}px)`}}>
        <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', fontFamily: MONO, fontSize: 34, color: C.mut, letterSpacing: '0.12em'}}>NIVORA</div>
        <div style={{position: 'absolute', top: 120, width: '100%', textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 100, lineHeight: 0.95, letterSpacing: '-0.04em',
          background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, WebkitBackgroundClip: 'text', color: 'transparent'}}>MONEY<br />MOTION</div>
        <div style={{position: 'absolute', bottom: 70, width: '100%', textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 90, color: C.hi,
          transform: `scale(${Math.min(1, sp(f - cue('twenty') + 2, SNAPPY))})`}}>$25<span style={{fontSize: 44, color: C.mut}}>/mo</span></div>
      </Card>
      <Caveat text="37 motion elements · CapCut-ready · cancel anytime" f={f} at={cue('pack')} y={1110} />
    </>
  );
};
const S12: React.FC<P> = ({f, cue}) => {
  const strike = cue('button');
  const yours = cue('consistency');
  return (
    <>
      <div style={{position: 'absolute', left: CX - 280, top: 560, width: 560, height: 150, borderRadius: 75, background: `${C.gold}22`, border: `4px solid ${C.gold}`, display: 'flex',
        alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 70, color: C.gold, opacity: f >= strike ? 0.45 : 1}}>GET RICH ▶</div>
      <Strike f={f} at={strike + 2} x={CX} y={630} w={600} />
      {f >= yours - 2 && (
        <Card x={CX} y={1000} w={760} h={220} glow={C.green} style={{border: `3px solid ${C.green}`, transform: `scale(${Math.min(1, sp(f - yours + 2, SNAPPY))})`}}>
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 72, color: C.green}}>YOUR CONSISTENCY</div>
        </Card>
      )}
    </>
  );
};
const S13: React.FC<P> = ({f, dur, cue}) => {
  const c = cue('comment');
  const back = Math.max(c + 30, dur - 26);
  const bubble = Math.min(1, sp(f - c + 2, SNAPPY));
  const out = tw(f, back, back + 10, E.in);
  const loop = tw(f, back, dur - 2, E.io);
  return (
    <>
      {out < 1 && (
        <div style={{position: 'absolute', left: 180, top: 620, transform: `scale(${bubble * (1 - out)})`, transformOrigin: '20% 100%'}}>
          <div style={{fontFamily: MONO, fontSize: 40, color: C.hi, marginBottom: 14}}>COMMENT</div>
          <div style={{padding: '40px 64px', borderRadius: 50, background: C.hi, fontFamily: SANS, fontWeight: 800, fontSize: 130, color: C.bg0, boxShadow: `0 0 80px ${C.green}88`}}>STREAK</div>
        </div>
      )}
      {f >= back && <div style={{position: 'absolute', inset: 0, opacity: loop}}><Header /><Balance f={0} roll={0} static0 /></div>}
    </>
  );
};

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13];
const GLOW = [C.green, C.green, C.violet, C.gold, C.cyan, C.red, C.violet, C.green, C.green, C.violet, C.violet, C.gold, C.green];

const Captions: React.FC<{beats: Beat[]; frame: number; hide: boolean}> = ({beats, frame, hide}) => {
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
  return (
    <div style={{position: 'absolute', left: 60, width: 880, top: 1400, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 66}}>
      {chunks[i].words.map((w, k) => {
        const on = s >= w.s - 0.02 && s < w.e + 0.04;
        return <span key={k} style={{display: 'inline-block', margin: '0 12px', color: on ? C.green : C.hi, transform: `scale(${on ? 1.06 : 1})`, textShadow: '0 4px 18px rgba(0,0,0,.85)'}}>{w.w}</span>;
      })}
    </div>
  );
};

export const NivoraTenK: React.FC<ExplainerProps> = ({timeline}) => {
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
  const f = frame - b0;
  const at = (b: number, phrase: string) => {
    const ws: CueWord[] = tl.beats[b].words.map((w) => ({t: norm(w.w), f0: w.start * FPS, f1: w.end * FPS}));
    const c = findPhrase(ws, phrase);
    return c ? Math.round(c.f0) : starts[b];
  };
  const sfx: [number, string, number][] = [[at(1, 'three hundred'), 'chaching', 0.45], [at(2, 'city'), 'stamp', 0.5], [at(3, 'saturday'), 'whoosh', 0.4],
    [at(4, 'first round'), 'riffle', 0.45], [starts[5], 'tapestop', 0.45], [at(7, 'thirty'), 'ding', 0.4], [at(8, 'compounds'), 'sparkle', 0.35],
    [at(10, 'twenty'), 'chaching', 0.4], [at(11, 'button'), 'scratch', 0.35], [at(12, 'comment'), 'pop', 0.45]];
  const lift = (fr: number) => {
    const turn = starts[5];
    return fr >= turn && fr < turn + 40 ? 0.15 : fr >= starts[8] && fr < starts[9] ? 1.7 : 1; // music drops at the turn, lifts as the streak completes
  };
  return (
    <AbsoluteFill style={{background: C.bg0}}>
      <Stage frame={frame} glow={GLOW[bi]} glow2={bi >= 5 ? C.violet : C.cyan}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + 0.009 * (f / FPS)})`, transformOrigin: `${CX}px 900px`}}>
          <Scene f={f} dur={dur} cue={cue} tl={tl} />
        </div>
      </Stage>
      <Sequence from={at(4, 'first round')} durationInFrames={Math.max(1, starts[5] - at(4, 'first round'))}><CashRain variant="rain" bg="none" /></Sequence>
      <Captions beats={tl.beats} frame={frame} hide={frame < 3 || frame >= durationInFrames - 26} />
      <Audio src={staticFile(`content/${tl.slug}/voice.wav`)} />
      {tl.music && <MusicBed timeline={tl} fps={FPS} lift={lift} />}
      {sfx.map(([t, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, t)} durationInFrames={FPS * 2} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
