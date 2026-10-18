import React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {findPhrase, norm, type CueWord} from '../explainer/cues';
import {MusicBed, type ExplainerProps} from '../explainer/Explainer';
import type {Beat} from '../explainer/types';
import {C, Card, Caveat, E, FPS, fmt, Kinetic, MONO, SANS, SNAPPY, SOFT, sp, Stage, Stamp, Strike, tw, W} from '../launch/kit';

// Nivor ad (B2B): "We made this film. We'll make yours." Motion-only launch film for SaaS founders, built from
// kit/BLUEPRINT-MAX.md + the critics' v2 fixes: counter crush in the first 2 s, no scene opens on an empty stage, stronger
// camera, hero numbers ≥180 px, the reveal shows THIS film. Every claim maps to nivor-ops/knowledge.md.

type Cue = (phrase: string, fallback?: number) => number;
type P = {f: number; dur: number; cue: Cue; abs: number};
const CX = 500;

const Phone: React.FC<{x: number; y: number; w: number; children: React.ReactNode; glow?: string}> = ({x, y, w, children, glow = C.violet}) => (
  <div style={{position: 'absolute', left: x - w / 2, top: y - w, width: w, height: w * 2, borderRadius: w * 0.14, padding: w * 0.035,
    background: 'linear-gradient(145deg, #2a3040 0%, #07080c 45%, #1b2030 100%)',
    boxShadow: `0 50px 100px rgba(0,0,0,.65), 0 0 90px ${glow}44, inset 0 0 0 2px rgba(255,255,255,.12), inset 0 2px 0 rgba(255,255,255,.25)`}}>
    <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.11, overflow: 'hidden', background: C.bg0}}>
      {children}
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 32%)'}} />
    </div>
  </div>
);

// ---------- 1: the hook (also frame 0 = thumbnail, and the loop target) ----------
const Hook: React.FC<{f: number; crush: number}> = ({f, crush}) => {
  const p = crush < 0 ? 0 : tw(f, crush, crush + 12, E.io);
  const pop = crush < 0 ? 0 : Math.min(1, sp(f - crush - 6));
  return (
    <>
      <div style={{position: 'absolute', left: 60, width: 880, top: 250, textAlign: 'center', fontFamily: SANS, fontWeight: 800}}>
        <div style={{fontSize: 78, color: C.hi, letterSpacing: '-0.02em', lineHeight: 1}}>YOUR SAAS DOESN'T NEED</div>
        <div style={{fontSize: 158, lineHeight: 1.02, letterSpacing: '-0.04em', color: p > 0.5 ? C.mut : C.hi, textDecoration: p > 0.5 ? 'line-through' : 'none',
          textDecorationColor: C.red, textDecorationThickness: 10}}>1M VIEWS</div>
      </div>
      <Card x={CX} y={900} w={820 - 120 * p} h={400} glow={p > 0.5 ? C.green : C.violet}>
        <div style={{position: 'absolute', left: 46, top: 36, fontFamily: MONO, fontSize: 38, color: C.mut, letterSpacing: '0.1em'}}>{p < 0.5 ? 'VIEWS' : 'THE RIGHT ONES'}</div>
        <div style={{position: 'absolute', inset: 0, paddingTop: 40, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 168, color: C.hi, opacity: 1 - p, transform: `scale(${1 - 0.5 * p}, ${1 - 0.7 * p})`}}>1,000,000</div>
          <div style={{position: 'absolute', fontFamily: MONO, fontWeight: 700, fontSize: 210, color: C.green, opacity: pop, transform: `scale(${0.6 + 0.4 * pop})`, textShadow: `0 0 50px ${C.green}88`}}>1,000</div>
        </div>
      </Card>
    </>
  );
};
const S1: React.FC<P> = ({f, cue}) => <Hook f={f} crush={cue('right thousand')} />;

// ---------- 2–3: the feed (swipe away, then the stop) ----------
const Feed: React.FC<{f: number; speed: number; stopAt?: number}> = ({f, speed, stopAt}) => {
  const travel = stopAt !== undefined ? Math.min(f, stopAt) * speed + (f > stopAt ? 0 : 0) : f * speed;
  return (
    <Phone x={CX} y={980} w={460} glow={C.red}>
      <div style={{position: 'absolute', left: 0, right: 0, top: -((travel % 1000))}}>
        {Array.from({length: 8}, (_, i) => (
          <div key={i} style={{height: 250, margin: 18, borderRadius: 18, background: `linear-gradient(160deg, ${C.bg1}, #0b0e16)`, border: `1px solid ${C.line}`, position: 'relative'}}>
            <div style={{position: 'absolute', left: 20, top: 20, width: '60%', height: 18, borderRadius: 9, background: C.line}} />
            <div style={{position: 'absolute', left: 20, top: 52, width: '40%', height: 14, borderRadius: 7, background: C.line, opacity: 0.6}} />
          </div>
        ))}
      </div>
    </Phone>
  );
};
const S2: React.FC<P> = ({f, cue}) => {
  const lose = cue('first second');
  const out = tw(f, lose, lose + 10, E.in);
  return (
    <>
      <div style={{transform: `translateX(${-out * 900}px) rotate(${-out * 8}deg)`, opacity: 1 - out * 0.8}}><Feed f={f} speed={34} /></div>
      <div style={{position: 'absolute', left: 640, top: 560, padding: '14px 26px', borderRadius: 20, background: `${C.red}22`, border: `3px solid ${C.red}`,
        fontFamily: MONO, fontWeight: 700, fontSize: 64, color: C.red, transform: `scale(${Math.min(1, sp(f - lose + 2))})`}}>0:01</div>
      {f >= lose + 4 && <Kinetic text="SWIPED." f={f} at={lose + 4} size={150} y={1220} x={CX} color={C.red} />}
    </>
  );
};
const S3: React.FC<P> = ({f, cue}) => {
  const stop = cue('before they');
  const land = Math.min(1, sp(f - stop, SNAPPY));
  return (
    <>
      <Feed f={f} speed={34} stopAt={stop} />
      {f >= stop - 2 && (
        <Card x={CX} y={900} w={560} h={300} glow={C.green} style={{border: `3px solid ${C.green}`, transform: `scale(${0.7 + 0.3 * land})`, opacity: land}}>
          <div style={{position: 'absolute', left: 30, top: 28, fontFamily: MONO, fontSize: 26, color: C.mut, letterSpacing: '0.1em'}}>EXAMPLE HOOK</div>
          <div style={{position: 'absolute', left: 30, right: 30, top: 80, fontFamily: SANS, fontWeight: 800, fontSize: 52, color: C.hi, lineHeight: 1.05}}>Still building reports by hand?</div>
        </Card>
      )}
    </>
  );
};

// ---------- 4: every second gets a job ----------
const S4: React.FC<P> = ({f, cue}) => {
  const segs = [['HOOK', cue('hook'), C.red], ['TENSION', cue('tension'), C.gold], ['PRODUCT', cue('product'), C.violet], ['PROOF', cue('proof'), C.cyan], ['ASK', cue('one ask'), C.green]] as const;
  return (
    <>
      <div style={{position: 'absolute', left: CX - 420, top: 1000, width: 840, display: 'flex', gap: 10}}>
        {segs.map(([label, at, col], i) => {
          const on = tw(f, at - 2, at + 6);
          return (
            <div key={i} style={{flex: [1, 3, 4, 2, 1][i], height: 110, borderRadius: 18, background: on > 0.5 ? `${col}33` : C.bg1, border: `3px solid ${on > 0.5 ? col : C.line}`,
              boxShadow: on > 0.5 ? `0 0 30px ${col}66` : undefined, transform: `translateY(${-14 * on * (1 - tw(f, at + 6, at + 16))}px)`}} />
          );
        })}
      </div>
      {segs.map(([label, at, col], i) => f >= at - 2 && (
        <div key={i} style={{position: 'absolute', left: 0, width: W, top: 640, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 170, color: col,
          opacity: f < (segs[i + 1]?.[1] ?? 9999) - 2 ? 1 : 0, transform: `scale(${Math.min(1, sp(f - at + 2))})`, letterSpacing: '-0.04em', textShadow: `0 0 60px ${col}66`}}>{label}</div>
      ))}
      <div style={{position: 'absolute', left: CX - 420, width: 840, top: 1130, display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 30, color: C.mut}}>
        <span>0s</span><span>45s</span>
      </div>
    </>
  );
};

// ---------- 5: real interface moving on the word ----------
const S5: React.FC<P> = ({f, cue}) => {
  const click = cue('exact word');
  const cx = interpolate(f, [0, click], [760, 640], {extrapolateRight: 'clamp', easing: E.io});
  const cy = interpolate(f, [0, click], [1180, 1000], {extrapolateRight: 'clamp', easing: E.io});
  const hit = tw(f, click, click + 8);
  const grow = tw(f, click + 4, click + 30, E.out);
  return (
    <>
      <Card x={CX} y={900} w={860} h={620} glow={C.violet} radius={26}>
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 150, background: '#0c0f17', borderRight: `1px solid ${C.line}`}}>
          {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{margin: '30px 26px 0', height: 18, borderRadius: 9, background: i === 1 ? C.violet : C.line}} />)}
        </div>
        <div style={{position: 'absolute', left: 190, top: 40, fontFamily: SANS, fontWeight: 800, fontSize: 44, color: C.hi}}>Weekly report</div>
        <div style={{position: 'absolute', left: 190, right: 40, top: 120, bottom: 140, display: 'flex', alignItems: 'flex-end', gap: 22}}>
          {[0.35, 0.5, 0.42, 0.65, 0.8, 0.95].map((h, i) => <div key={i} style={{flex: 1, height: `${(0.2 + h * 0.8 * (0.25 + 0.75 * grow)) * 100}%`, borderRadius: 10, background: `linear-gradient(${C.cyan}, ${C.violet})`}} />)}
        </div>
        <div style={{position: 'absolute', right: 40, bottom: 40, padding: '20px 36px', borderRadius: 16, background: hit > 0.5 ? C.green : C.violet, fontFamily: SANS, fontWeight: 800, fontSize: 38,
          color: '#fff', boxShadow: hit > 0.5 ? `0 0 40px ${C.green}` : undefined, transform: `scale(${1 - 0.08 * Math.sin(hit * Math.PI)})`}}>Generate</div>
      </Card>
      <svg width={60} height={60} viewBox="0 0 24 24" style={{position: 'absolute', left: cx, top: cy, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.6))'}}>
        <path d="M4 2 L4 20 L9 15 L12 22 L15 21 L12 14 L19 14 Z" fill="#fff" stroke="#000" strokeWidth={1.2} />
      </svg>
      <Caveat text="your real product UI · animated to the narration" f={f} at={4} y={1250} />
    </>
  );
};

// ---------- 6: what we never do ----------
const S6: React.FC<P> = ({f, cue}) => {
  const items = [['STOCK CLIPS', cue('stock')], ['FAKE DASHBOARDS', cue('fake')], ['INVENTED RESULTS', cue('invented')]] as const;
  return (
    <>
      {items.map(([t, at], i) => (
        <React.Fragment key={i}>
          <div style={{position: 'absolute', left: 0, width: W, top: 560 + i * 220, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 96, color: f >= at + 6 ? C.mut : C.hi,
            opacity: Math.min(1, sp(f - at + 4)), letterSpacing: '-0.03em'}}>{t}</div>
          <Strike f={f} at={at + 4} x={CX + 40} y={610 + i * 220} w={760} />
        </React.Fragment>
      ))}
    </>
  );
};

// ---------- 7: the fact table you approve ----------
const S7: React.FC<P> = ({f, cue}) => {
  const rows = [['"Saves 6 hrs a week"', 'customer survey', cue('every claim')], ['"Used by 400 teams"', 'your dashboard', cue('film')], ['"SOC 2 compliant"', 'audit report', cue('fact table')]];
  return (
    <>
      <Card x={CX} y={860} w={880} h={560} glow={C.cyan} radius={26}>
        <div style={{position: 'absolute', left: 36, top: 30, fontFamily: MONO, fontSize: 30, color: C.mut, letterSpacing: '0.12em'}}>FACT TABLE · EXAMPLE</div>
        {rows.map(([claim, src, at], i) => {
          const k = tw(f, (at as number) - 2, (at as number) + 8);
          return (
            <div key={i} style={{position: 'absolute', left: 36, right: 36, top: 110 + i * 140, height: 110, borderRadius: 16, background: '#0c0f17', border: `1px solid ${C.line}`,
              display: 'flex', alignItems: 'center', gap: 22, padding: '0 26px', opacity: 0.35 + 0.65 * k}}>
              <div style={{width: 56, height: 56, borderRadius: 14, background: k > 0.5 ? C.green : C.line, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 40, color: C.bg0}}>{k > 0.5 ? '✓' : ''}</div>
              <div style={{flex: 1, fontFamily: SANS, fontWeight: 800, fontSize: 40, color: C.hi}}>{claim}</div>
              <div style={{fontFamily: MONO, fontSize: 26, color: C.mut}}>{src}</div>
            </div>
          );
        })}
      </Card>
      <Stamp text="APPROVED" f={f} at={cue('approve')} x={CX + 150} y={1170} color={C.green} size={90} rot={-9} />
    </>
  );
};

// ---------- 8: Nivor ----------
const S8: React.FC<P> = ({f, cue}) => {
  const k = Math.min(1, sp(f - cue('nivor') + 2, SNAPPY));
  return (
    <>
      <Kinetic text="LAUNCH FILMS BY" f={f} at={2} size={56} y={640} x={CX} color={C.mut} weight={700} />
      <div style={{position: 'absolute', left: 0, width: W, top: 720, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 260, letterSpacing: '-0.06em', lineHeight: 1,
        background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, WebkitBackgroundClip: 'text', color: 'transparent', transform: `scale(${0.6 + 0.4 * k})`, opacity: k,
        filter: `drop-shadow(0 0 60px ${C.violet}66)`}}>NIVOR</div>
    </>
  );
};

// ---------- 9: we made this film (phone shows THIS film's opening frame) → we'll make yours ----------
const S9: React.FC<P> = ({f, cue}) => {
  const yours = cue('yours');
  const k = tw(f, yours, yours + 14, E.in);
  const flash = interpolate(f, [yours + 10, yours + 13, yours + 18], [0, 0.4, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const after = f >= yours + 14;
  return (
    <>
      {!after && (
        <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + 7 * k})`, transformOrigin: `${CX}px 960px`, filter: k > 0.05 ? `blur(${k * 10}px)` : undefined}}>
          <Phone x={CX} y={980} w={420}>
            <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 1920, transform: `scale(${(420 * 0.93) / W})`, transformOrigin: '0 0'}}>
              <Stage frame={0} glow={C.violet} /><Hook f={0} crush={-1} />
            </div>
          </Phone>
          <Caveat text="↓ this film" f={f} at={2} y={1440} color={C.cyan} />
        </div>
      )}
      {after && (
        <Card x={CX} y={900} w={720} h={360} glow={C.violet} style={{border: `4px dashed ${C.violet}`, background: `${C.violet}14`, transform: `scale(${Math.min(1, sp(f - yours - 14))})`}}>
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 84, color: C.hi}}>YOUR PRODUCT</div>
        </Card>
      )}
      <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
    </>
  );
};

// ---------- 10: what you get ----------
const S10: React.FC<P> = ({f, cue}) => {
  const chips = [['SCRIPT', cue('script')], ['VOICE', cue('voice')], ['MOTION', cue('motion')], ['2 REVISIONS', cue('two revision')]] as const;
  const plats = [['SHORTS', cue('youtube')], ['TIKTOK', cue('tiktok')], ['REELS', cue('reels')]] as const;
  return (
    <>
      <div style={{position: 'absolute', left: 80, width: 840, top: 420, display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center'}}>
        {chips.map(([t, at], i) => (
          <div key={i} style={{padding: '18px 32px', borderRadius: 999, background: `${C.violet}22`, border: `3px solid ${C.violet}`, fontFamily: SANS, fontWeight: 800, fontSize: 52, color: C.hi,
            opacity: Math.min(1, sp(f - at + 3)), transform: `translateY(${(1 - Math.min(1, sp(f - at + 3))) * 30}px)`}}>✓ {t}</div>
        ))}
      </div>
      {plats.map(([t, at], i) => {
        const k = Math.min(1, sp(f - at + 3, SOFT));
        return (
          <div key={i} style={{position: 'absolute', left: CX - 330 + i * 230 - 90, top: 860, width: 200, height: 356, borderRadius: 24, background: `linear-gradient(160deg, ${C.bg1}, #0b0e16)`,
            border: `2px solid ${C.cyan}`, boxShadow: `0 0 40px ${C.cyan}44`, opacity: k, transform: `translateY(${(1 - k) * 80}px) rotate(${(i - 1) * 4}deg)`,
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 26, fontFamily: MONO, fontWeight: 700, fontSize: 30, color: C.hi}}>{t}</div>
        );
      })}
    </>
  );
};

// ---------- 11: the joke ----------
const S11: React.FC<P> = ({f, dur, cue}) => {
  const fin = cue('finish');
  const viewers = Math.max(0, Math.round(interpolate(f, [cue('somebody'), fin + 10], [3, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})));
  const prog = 0.04 * tw(f, 0, dur);
  return (
    <>
      <Card x={CX} y={880} w={860} h={480} glow={C.gold} radius={26}>
        <div style={{position: 'absolute', inset: '30px 30px 140px 30px', borderRadius: 16, background: '#05060a', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: SANS, fontWeight: 800, fontSize: 54, color: C.mut}}>PRODUCT DEMO</div>
        <div style={{position: 'absolute', left: 30, right: 30, bottom: 80, height: 12, borderRadius: 6, background: C.line}}>
          <div style={{width: `${prog * 100}%`, height: '100%', borderRadius: 6, background: C.red}} />
        </div>
        <div style={{position: 'absolute', left: 30, bottom: 26, fontFamily: MONO, fontSize: 32, color: C.hi}}>0:07 / 3:00</div>
        <div style={{position: 'absolute', right: 30, bottom: 26, fontFamily: MONO, fontSize: 32, color: viewers ? C.hi : C.red}}>👁 {viewers} watching</div>
      </Card>
    </>
  );
};

// ---------- 12: the ask, then back to frame 0 (loop) ----------
const S12: React.FC<P> = ({f, dur, cue}) => {
  const c = cue('comment');
  const mail = cue('email');
  const back = Math.max(mail + 34, dur - 24);
  const out = tw(f, back, back + 10, E.in);
  const loop = tw(f, back, dur - 2, E.io);
  return (
    <>
      {out < 1 && (
        <div style={{position: 'absolute', inset: 0, opacity: 1 - out}}>
          <div style={{position: 'absolute', left: 160, top: 470, transform: `scale(${Math.min(1, sp(f - c + 2))})`, transformOrigin: '20% 100%'}}>
            <div style={{fontFamily: MONO, fontSize: 40, color: C.hi, marginBottom: 14}}>COMMENT</div>
            <div style={{padding: '36px 64px', borderRadius: 50, background: C.hi, fontFamily: SANS, fontWeight: 800, fontSize: 130, color: C.bg0, boxShadow: `0 0 80px ${C.violet}88`}}>FILM</div>
          </div>
          <Card x={CX} y={1080} w={820} h={230} glow={C.green} style={{opacity: Math.min(1, sp(f - mail + 2)), border: `3px solid ${C.green}`}}>
            <div style={{position: 'absolute', top: 40, width: '100%', textAlign: 'center', fontFamily: MONO, fontSize: 30, color: C.mut, letterSpacing: '0.1em'}}>FREE SAMPLE SCRIPT</div>
            <div style={{position: 'absolute', top: 100, width: '100%', textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 56, color: C.hi}}>nivor.systems@gmail.com</div>
          </Card>
        </div>
      )}
      {f >= back && <div style={{position: 'absolute', inset: 0, opacity: loop}}><Hook f={0} crush={-1} /></div>}
    </>
  );
};

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12];
const GLOW = [C.violet, C.red, C.green, C.gold, C.violet, C.red, C.cyan, C.violet, C.violet, C.cyan, C.gold, C.violet];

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
    <div style={{position: 'absolute', left: 60, width: 880, top: 1410, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 64}}>
      {chunks[i].words.map((w, k) => {
        const on = s >= w.s - 0.02 && s < w.e + 0.04;
        return <span key={k} style={{display: 'inline-block', margin: '0 12px', color: on ? C.cyan : C.hi, transform: `scale(${on ? 1.06 : 1})`, textShadow: '0 4px 18px rgba(0,0,0,.85)'}}>{w.w}</span>;
      })}
    </div>
  );
};

export const NivorAd: React.FC<ExplainerProps> = ({timeline}) => {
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
  const Scene = SCENES[bi] ?? S12;
  const f = frame - b0;
  // always-on camera: push-in that alternates direction per scene, a slow lateral drift and a hint of roll; frame 0 is still
  const dir = bi % 2 ? 1 : -1;
  const push = frame < 2 ? 1 : 1 + 0.022 * (f / FPS);
  const at = (b: number, phrase: string) => {
    const ws: CueWord[] = tl.beats[b].words.map((w) => ({t: norm(w.w), f0: w.start * FPS, f1: w.end * FPS}));
    const c = findPhrase(ws, phrase);
    return c ? Math.round(c.f0) : starts[b];
  };
  const sfx: [number, string, number][] = [[at(0, 'right thousand'), 'whump', 0.5], [at(1, 'first second'), 'whoosh', 0.4], [at(2, 'before they'), 'pop', 0.4],
    [starts[3], 'tick', 0.3], [at(4, 'exact word'), 'click', 0.5], [at(5, 'stock'), 'scratch', 0.3], [at(6, 'approve'), 'stamp', 0.5],
    [at(7, 'nivor') - 6, 'riser', 0.35], [at(8, 'yours'), 'whoosh', 0.5], [at(9, 'two revision'), 'ding', 0.35], [at(10, 'finish'), 'boing', 0.4], [at(11, 'comment'), 'pop', 0.45]];
  return (
    <AbsoluteFill style={{background: C.bg0}}>
      <Stage frame={frame} glow={GLOW[bi]} glow2={C.cyan}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${push}) translateX(${dir * f * 0.35}px) rotate(${dir * 0.15 * Math.min(1, f / 60)}deg)`, transformOrigin: `${CX}px 900px`}}>
          <Scene f={f} dur={dur} cue={cue} abs={frame} />
        </div>
      </Stage>
      <Captions beats={tl.beats} frame={frame} hide={frame < 3 || frame >= durationInFrames - 22} />
      <Audio src={staticFile(`content/${tl.slug}/voice.wav`)} />
      {tl.music && <MusicBed timeline={tl} fps={FPS} />}
      {sfx.map(([t, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, t)} durationInFrames={FPS * 2} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const _unused = fmt;
