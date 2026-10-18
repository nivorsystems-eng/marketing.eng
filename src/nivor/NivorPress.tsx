import React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {findPhrase, norm, type CueWord} from '../explainer/cues';
import {MusicBed, type ExplainerProps} from '../explainer/Explainer';
import {LiveNumber} from '../launch/kit';
import {alive, EASE, EASE_IN, hit, POWER4_OUT, punch, rampStyle, shake, stillGaps} from '../launch/motion';
import {DISPLAY, Grain, INK, Overprint, registerShock, SERIF, Sheet, Tape, TapeCaptions, TYPE} from '../press/press';

// Nivor ad v2 in PRESS (owner: art direction B, 2026-10-12). Rules baked in:
//  - layout critic: text inside x 90–930, heroes centred on y 820 and ending by y 1100, caption band y 1190–1320 reserved for
//    tape captions, locked type scale, ghost offset 3 px below 260 px, black on colour fields, 2 inks per scene,
//    ink meaning (vermillion = the problem, ultramarine = the fix/positive, black = facts).
//  - video critic: transitions cause the next state (press pull, guillotine), real product = this film itself, no vignette,
//    several layout types (number hero / left stack / list / full-bleed word / object).
//  - motion: every number is live; misregister punch on stressed words; alive() idle on held type; ≥1 visible event per 1.5 s.

const FPS = 30;
type P = {f: number; dur: number; cue: (phrase: string, fb?: number) => number};
const X0 = 90;
const COLW = 840;
const cond = (stretch = '62%'): React.CSSProperties => ({fontFamily: DISPLAY, fontWeight: 900, fontStretch: stretch, letterSpacing: '-0.035em'});
const wide = (size: number, stretch = '118%'): React.CSSProperties => ({fontFamily: DISPLAY, fontWeight: 850, fontStretch: stretch, fontSize: size, letterSpacing: '-0.02em', lineHeight: 1.07});
const serif = (size = 110): React.CSSProperties => ({fontFamily: SERIF, fontStyle: 'italic', fontSize: size, lineHeight: 1.07});

/** Riso halftone as a FILL inside a shape (never a free-floating orb). */
const dots = (color: string, d = 16): React.CSSProperties => ({backgroundImage: `radial-gradient(circle, ${color} ${d * 0.34}px, transparent ${d * 0.34 + 1}px)`, backgroundSize: `${d}px ${d}px`});

/** A word that lands: no scale-0 entrance (0.92 → 1, snap spring) + idle life once parked. */
const Land: React.FC<{f: number; at: number; seed: string; style?: React.CSSProperties; children: React.ReactNode}> = ({f, at, seed, style, children}) => {
  if (f < at) return null;
  const p = hit(f, at, 'snap');
  return <div style={{position: 'absolute', ...style, opacity: Math.min(1, (f - at + 1) / 3), transform: `scale(${0.92 + 0.08 * p}) ${alive(f, seed, 0.8)}`, transformOrigin: '0% 50%'}}>{children}</div>;
};

/** Heavy black redaction bar that prints across a line (the print-native strike). */
const Redact: React.FC<{f: number; at: number; x: number; y: number; w: number; h?: number; color?: string}> = ({f, at, x, y, w, h = 30, color = INK.black}) => {
  const p = interpolate(f, [at, at + 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE});
  return <div style={{position: 'absolute', left: x, top: y, width: w * p, height: h, background: color, mixBlendMode: 'multiply', transform: 'rotate(-2deg)'}} />;
};

// ---------- 0: hook (also the thumbnail at frame 0 and the loop target) ----------
const Hook: React.FC<{f: number; crush: number}> = ({f, crush}) => {
  // one axis (centred), hero on the focal line: frame 0 reads as a thumbnail — the claim, the big number, the question
  const c = crush < 0 ? 9999 : crush;
  const after = f >= c;
  const lift = after ? interpolate(f, [c, c + 10], [0, 1], {extrapolateRight: 'clamp', easing: EASE}) : 0;
  return (
    <Sheet>
      <div style={{position: 'absolute', left: 0, width: 1020, top: 560 - 260 * lift, textAlign: 'center', ...wide(TYPE.body, '112%'), color: INK.black}}>YOUR SAAS DOESN’T NEED</div>
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${-60 - 140 * lift}px) scale(${1 - 0.25 * lift})`, transformOrigin: '50% 30%'}}>
        <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[6, c - 8]} rest={[3, 2]}>
          {(col) => <LiveNumber sweep={false} f={f} at={-40} to={1000000} from={0} size={TYPE.hero - 40} y={880} x={510} color={col} mono={false} font={cond()} hits={[6, c - 8]} />}
        </Overprint>
        <div style={{position: 'absolute', left: 0, width: 1020, top: 1000, textAlign: 'center', ...wide(TYPE.word, '118%'), color: INK.black}}>VIEWS.</div>
        <Redact f={f} at={c - 2} x={120} y={865} w={780} h={40} />
      </div>
      {after && (
        <>
          <Land f={f} at={c} seed="h1" style={{left: 0, width: 1020, top: 800, textAlign: 'center', transformOrigin: '50% 50%'}}><div style={{...serif(TYPE.word), color: INK.black}}>it needs the right</div></Land>
          <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[c + 4, c + 34]} rest={[5, 3]}>
            {(col) => <LiveNumber sweep={false} f={f} at={c + 2} to={1000} from={0} dur={16} size={TYPE.mega - 60} y={1060} x={510} color={col} mono={false} font={cond()} hits={[c + 34, c + 70]} />}
          </Overprint>
        </>
      )}
    </Sheet>
  );
};
const S0: React.FC<P> = ({f, cue}) => <Hook f={f} crush={cue('right thousand')} />;

// ---------- 1: the slow intro (vermillion = the problem) ----------
const S1: React.FC<P> = ({f, dur, cue}) => {
  const gone = cue('shows up');
  const load = interpolate(f, [0, gone], [0.04, 0.62], {extrapolateRight: 'clamp'});
  const spin = (f * 14) % 360;
  return (
    <Sheet color={INK.vermillion}>
      <Land f={f} at={0} seed="s1a" style={{left: X0, top: 280}}><div style={{...wide(TYPE.word, '125%'), color: INK.black}}>SLOW<br />INTRO.</div></Land>
      {/* a logo animation that never ends: spinner + loading bar, printed in black */}
      <div style={{position: 'absolute', left: X0, top: 620, width: COLW, height: 300, border: `8px solid ${INK.black}`}}>
        <div style={{position: 'absolute', left: COLW / 2 - 70, top: 50, width: 120, height: 120, borderRadius: '50%', border: `14px solid ${INK.black}`, borderTopColor: 'transparent', transform: `rotate(${spin}deg)`}} />
        <div style={{position: 'absolute', left: 40, right: 40, bottom: 50, height: 26, border: `5px solid ${INK.black}`}}>
          <div style={{width: `${load * 100}%`, height: '100%', background: INK.black}} />
        </div>
      </div>
      <div style={{position: 'absolute', left: X0, top: 950, ...wide(TYPE.label, '100%'), fontWeight: 700, color: INK.black}}>VIEWERS STILL WATCHING</div>
      <LiveNumber sweep={false} f={f} at={0} from={1000} to={0} dur={Math.max(20, gone)} size={TYPE.head} y={1080} x={300} color={INK.black} mono={false} font={cond()} hits={[gone]} />
      {f >= gone && <div style={{position: 'absolute', inset: 0, ...pullIn(f - gone)}}><Sheet color={INK.black}><div style={{position: 'absolute', left: X0, top: 700, ...cond('70%'), fontSize: TYPE.mega - 60, color: INK.vermillion, lineHeight: 1}}>SWIPED.</div></Sheet></div>}
      {dur < 0 ? null : null}
    </Sheet>
  );
};

/** PRESS PULL as a function: the incoming sheet slides up from the bottom edge (fast, long settle). */
const pullIn = (d: number, len = 12): React.CSSProperties => {
  const t = POWER4_OUT(Math.min(1, Math.max(0, d / len)));
  return {clipPath: `inset(${(1 - t) * 100}% 0 0 0)`, transform: `translateY(${(1 - t) * 80}px)`};
};

// ---------- 2: first three seconds (their problem ✓, your logo ✗ guillotined) ----------
const S2: React.FC<P> = ({f, cue}) => {
  const prob = cue('problem');
  const logo = cue('logo');
  const cut = interpolate(f, [logo + 2, logo + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_IN});
  return (
    <Sheet>
      <div style={{position: 'absolute', left: X0, top: 270, ...wide(TYPE.body, '112%'), color: INK.black}}>THE FIRST</div>
      <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[cue('three seconds')]} rest={[5, 3]}>
        {(col) => <LiveNumber sweep={false} f={f} at={0} from={0} to={3} dur={cue('seconds', 20)} size={TYPE.mega} y={540} x={300} color={col} mono={false} font={cond()} suffix="s" hits={[cue('show'), prob]} />}
      </Overprint>
      <Land f={f} at={prob - 2} seed="s2p" style={{left: X0, top: 760}}>
        <Tape text="their problem" f={f} at={prob - 2} color={INK.ultramarine} ink={INK.paper} size={TYPE.word} rot={-2} />
      </Land>
      {f >= logo - 2 && (
        <>
          {/* guillotine: the blade line drops, the bottom half of "YOUR LOGO" falls away */}
          <div style={{position: 'absolute', left: X0, top: 930, ...wide(TYPE.word), color: INK.black, clipPath: 'inset(0 0 50% 0)'}}>YOUR LOGO</div>
          <div style={{position: 'absolute', left: X0, top: 930, ...wide(TYPE.word), color: INK.black, clipPath: 'inset(50% 0 0 0)',
            transform: `translate(${cut * 40}px, ${cut * 420}px) rotate(${cut * 9}deg)`, opacity: 1 - cut * 0.6}}>YOUR LOGO</div>
          <div style={{position: 'absolute', left: 60, top: 988, width: 900 * Math.min(1, (f - logo) / 3), height: 6, background: INK.black}} />
        </>
      )}
    </Sheet>
  );
};

// ---------- 3: every second has a job (ultramarine field, staccato list) ----------
const S3: React.FC<P> = ({f, cue}) => {
  const items = ['HOOK.', 'PROBLEM.', 'PRODUCT.', 'PROOF.', 'ASK.'];
  const ats = [cue('hook'), cue('problem'), cue('product'), cue('proof'), cue('ask')];
  const job = cue('job');
  return (
    <Sheet color={INK.ultramarine}>
      <div style={{position: 'absolute', left: X0, top: 250, ...serif(), color: INK.paper}}>every second has a</div>
      <Overprint frame={f} ink={INK.paper} ghost={INK.black} hits={[job]} rest={[6, 4]}>
        {(col) => f >= job - 1 ? <div style={{position: 'absolute', left: X0 - 6, top: 360, ...cond('72%'), fontSize: TYPE.mega - 120, lineHeight: 1, color: col,
          transform: `scale(${0.92 + 0.08 * hit(f, job - 1, 'bounce')})`, transformOrigin: '0% 50%'}}>JOB.</div> : null}
      </Overprint>
      {items.map((w, i) => {
        const on = f >= ats[i] - 1;
        const now = on && (i === items.length - 1 || f < ats[i + 1] - 1);
        return (
          <div key={w} style={{position: 'absolute', left: X0, top: 680 + i * 98, ...wide(92 + 18 * (now ? 1 : 0), '125%'), color: on ? INK.paper : 'rgba(22,19,15,0.35)',
            transform: `translateX(${on ? 0 : -16}px)`}}>
            {w}
          </div>
        );
      })}
    </Sheet>
  );
};

// ---------- 4: real interface on the exact word (object layout, ink line drawing; honest label) ----------
const S4: React.FC<P> = ({f, cue}) => {
  const ex = cue('exact word');
  const bars = [0.3, 0.45, 0.4, 0.6, 0.75, 0.92];
  const grow = interpolate(f, [ex, ex + 26], [0.15, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE});
  const cx = interpolate(f, [0, ex], [820, 700], {extrapolateRight: 'clamp', easing: EASE});
  const cy = interpolate(f, [0, ex], [1100, 905], {extrapolateRight: 'clamp', easing: EASE});
  const press = registerShock(f, [ex]);
  return (
    <Sheet>
      <div style={{position: 'absolute', left: X0, top: 260, ...wide(TYPE.body, '112%'), color: INK.black}}>YOUR REAL INTERFACE</div>
      <div style={{position: 'absolute', left: X0, top: 340, ...serif(), color: INK.black}}>moves on the word.</div>
      <div style={{position: 'absolute', left: X0, top: 540, width: COLW, height: 460, border: `6px solid ${INK.black}`, background: INK.paper, transform: alive(f, 's4ui', 0.5)}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 56, borderBottom: `6px solid ${INK.black}`, display: 'flex', alignItems: 'center', gap: 14, paddingLeft: 20}}>
          {[0, 1, 2].map((i) => <div key={i} style={{width: 18, height: 18, borderRadius: 9, border: `4px solid ${INK.black}`}} />)}
          <div style={{marginLeft: 20, ...wide(30, '100%'), fontWeight: 700, color: INK.black}}>YOUR PRODUCT HERE</div>
        </div>
        <div style={{position: 'absolute', left: 40, right: 260, top: 100, bottom: 40, display: 'flex', alignItems: 'flex-end', gap: 18}}>
          {bars.map((h, i) => <div key={i} style={{flex: 1, height: `${h * grow * 100}%`, border: `5px solid ${INK.black}`, mixBlendMode: 'multiply', ...(i === bars.length - 1 ? {background: INK.ultramarine} : dots(INK.black, 14))}} />)}
        </div>
        <div style={{position: 'absolute', right: 40, top: 300, width: 190, height: 84, background: press > 0.1 ? INK.ultramarine : INK.black, display: 'flex', alignItems: 'center', justifyContent: 'center',
          ...wide(34, '100%'), color: INK.paper, transform: `scale(${1 - 0.08 * press})`}}>RUN</div>
      </div>
      <svg width={64} height={64} viewBox="0 0 24 24" style={{position: 'absolute', left: cx, top: cy}}>
        <path d="M4 2 L4 20 L9 15 L12 22 L15 21 L12 14 L19 14 Z" fill={INK.black} stroke={INK.paper} strokeWidth={1.4} />
      </svg>
      <div style={{position: 'absolute', left: X0, top: 1120, ...wide(TYPE.label, '100%'), fontWeight: 700, color: INK.black}}>● illustration · your film uses your real UI</div>
    </Sheet>
  );
};

// ---------- 5: here's the rule (vermillion field; each lie gets redacted on its word) ----------
const S5: React.FC<P> = ({f, cue}) => {
  const items = [['STOCK CLIPS', cue('stock')], ['FAKE DASHBOARDS', cue('fake')], ['INVENTED RESULTS', cue('invented')]] as const;
  return (
    <Sheet color={INK.vermillion}>
      <Land f={f} at={0} seed="s5" style={{left: X0, top: 280}}><div style={{...cond('70%'), fontSize: TYPE.hero, lineHeight: 1, color: INK.black, whiteSpace: 'nowrap'}}>THE RULE.</div></Land>
      {items.map(([t, at], i) => (
        <React.Fragment key={t}>
          <Land f={f} at={at - 4} seed={`s5${i}`} style={{left: X0, top: 640 + i * 150}}>
            <div style={{...cond('70%'), fontSize: TYPE.word, lineHeight: 1.07, color: INK.black, whiteSpace: 'nowrap'}}><span style={{...serif(TYPE.word), letterSpacing: 0}}>no </span>{t}</div>
          </Land>
          <Redact f={f} at={at + 6} x={X0 + 90} y={690 + i * 150} w={COLW - 120} h={26} color={INK.black} />
        </React.Fragment>
      ))}
    </Sheet>
  );
};

// ---------- 6: fact table you approve (table layout; ultramarine = approved) ----------
const S6: React.FC<P> = ({f, cue}) => {
  const rows = [['“Saves 6 hrs a week”', 'customer survey'], ['“Used by 400 teams”', 'your dashboard'], ['“SOC 2 compliant”', 'audit report']];
  const ats = [cue('every claim'), cue('fact table'), cue('you approve') - 8];
  const ok = cue('approve');
  return (
    <Sheet>
      <div style={{position: 'absolute', left: X0, top: 260, ...wide(TYPE.body, '112%'), color: INK.black}}>EVERY CLAIM HAS A SOURCE</div>
      <div style={{position: 'absolute', left: X0, top: 350, width: COLW, borderTop: `8px solid ${INK.black}`}}>
        {rows.map(([claim, src], i) => {
          const k = Math.min(1, Math.max(0, (f - ats[i]) / 6));
          return (
            <div key={i} style={{height: 170, borderBottom: `4px solid ${INK.black}`, display: 'flex', alignItems: 'center', gap: 26, opacity: 0.3 + 0.7 * k, transform: `translateX(${(1 - k) * -18}px)`}}>
              <div style={{width: 64, height: 64, border: `6px solid ${INK.black}`, background: k >= 1 ? INK.ultramarine : 'transparent', mixBlendMode: 'multiply'}} />
              <div style={{flex: 1}}>
                <div style={{...wide(56, '96%'), color: INK.black}}>{claim}</div>
                <div style={{...wide(TYPE.label, '100%'), fontWeight: 700, color: INK.black}}>source: {src}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: X0, top: 900, ...wide(TYPE.label, '100%'), fontWeight: 700, color: INK.black}}>● example claims</div>
      {f >= ok - 1 && (
        <div style={{position: 'absolute', left: X0, top: 980}}>
          <Tape text="you approve" f={f} at={ok - 1} color={INK.ultramarine} ink={INK.paper} size={TYPE.word} rot={-3} />
        </div>
      )}
    </Sheet>
  );
};

// ---------- 7: we're Nivor → this film → yours (the real product is this film: frame 0, printed) ----------
const S7: React.FC<P> = ({f, cue}) => {
  const film = cue('this film');
  const yours = cue('yours');
  return (
    <>
      <Sheet>
        <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[cue('nivor'), film]} rest={[7, 4]}>
          {(col) => <div style={{position: 'absolute', left: 0, width: 1080, top: 270, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, fontStretch: '112%', fontSize: TYPE.hero - 60,
            letterSpacing: '-0.05em', color: col, transform: `scale(${0.92 + 0.08 * hit(f, 0, 'heavy')})`}}>NIVOR</div>}
        </Overprint>
        {f >= film - 4 && (
          <div style={{position: 'absolute', left: 540 - 190, top: 560, width: 380, height: 560, border: `8px solid ${INK.black}`, overflow: 'hidden',
            transform: `rotate(${-3 + 3 * hit(f, film - 4, 'smooth')}deg) translateY(${(1 - hit(f, film - 4, 'smooth')) * 120}px)`, boxShadow: '10px 10px 0 rgba(22,19,15,0.9)'}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${380 / 1080})`, transformOrigin: '0 0'}}>
              <Hook f={0} crush={-1} />
            </div>
          </div>
        )}
        {f >= film - 4 && <div style={{position: 'absolute', left: 540 + 200, top: 600, ...serif(TYPE.word), color: INK.black, transform: alive(f, 's7')}}>this<br />film.</div>}
      </Sheet>
      {f >= yours && (
        <div style={{position: 'absolute', inset: 0, ...pullIn(f - yours)}}>
          <Sheet color={INK.ultramarine}>
            <div style={{position: 'absolute', left: X0, top: 420, ...serif(), color: INK.paper}}>we’ll make</div>
            <div style={{position: 'absolute', left: X0 - 6, top: 520, ...cond('66%'), fontSize: TYPE.mega - 40, lineHeight: 1, color: INK.paper,
              transform: `scale(${0.92 + 0.08 * hit(f, yours + 2, 'bounce')})`, transformOrigin: '0% 50%'}}>YOURS.</div>
          </Sheet>
        </div>
      )}
    </>
  );
};

// ---------- 8: what you get (ultramarine; chips + revision count + platforms) ----------
const S8: React.FC<P> = ({f, cue}) => {
  const chips = [['SCRIPT', cue('script')], ['VOICE', cue('voice')], ['MOTION', cue('motion')]] as const;
  const two = cue('two');
  const plats = [['SHORTS', cue('shorts')], ['TIKTOK', cue('tiktok')], ['REELS', cue('reels')]] as const;
  return (
    <Sheet color={INK.ultramarine}>
      {chips.map(([t, at], i) => (
        <Land key={t} f={f} at={at - 2} seed={`s8${i}`} style={{left: X0, top: 260 + i * 120}}><div style={{...wide(TYPE.word, '125%'), color: INK.paper}}>{t}.</div></Land>
      ))}
      <LiveNumber sweep={false} f={f} at={two - 2} from={0} to={2} dur={10} size={TYPE.hero + 40} y={790} x={200} color={INK.black} mono={false} font={cond()} hits={[cue('revision'), cue('shorts')]} />
      {f >= two && <Land f={f} at={two} seed="s8r" style={{left: 330, top: 700}}><div style={{...wide(TYPE.body, '110%'), color: INK.black}}>REVISION<br />ROUNDS</div></Land>}
      <div style={{position: 'absolute', left: X0, top: 960, width: COLW, display: 'flex', gap: 14}}>
        {plats.map(([t, at]) => (f >= at - 2 ? <Tape key={t} text={t} f={f} at={at - 2} color={INK.black} ink={INK.paper} size={70} /> : null))}
      </div>
    </Sheet>
  );
};

// ---------- 9: the joke (paper; the demo player whose timer is driven by its own bar) ----------
const S9: React.FC<P> = ({f, dur, cue}) => {
  const fin = cue('finish');
  const elapsed = 4 + (f / FPS) * 1; // seconds of the 3:00 demo
  const viewers = Math.round(interpolate(f, [cue('somebody'), fin + 8], [3, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const sec = Math.floor(elapsed);
  return (
    <Sheet>
      <div style={{position: 'absolute', left: X0, top: 260, ...serif(), color: INK.black}}>or keep your</div>
      <div style={{position: 'absolute', left: X0, top: 380, width: COLW, height: 520, border: `8px solid ${INK.black}`}}>
        <div style={{position: 'absolute', inset: '0 0 120px 0', ...dots('rgba(22,19,15,0.22)', 18)}} />
        <div style={{position: 'absolute', inset: '0 0 120px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', ...wide(TYPE.body, '110%'), color: INK.black}}>
          3-MINUTE DEMO
          <div style={{position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, marginLeft: -20, marginTop: 40, borderLeft: `46px solid ${INK.black}`, borderTop: '28px solid transparent', borderBottom: '28px solid transparent', opacity: 0.25}} />
        </div>
        <div style={{position: 'absolute', left: 30, right: 30, bottom: 80, height: 18, border: `4px solid ${INK.black}`}}>
          <div style={{width: `${(elapsed / 180) * 100}%`, height: '100%', background: INK.vermillion}} />
        </div>
        <div style={{position: 'absolute', left: 30, bottom: 20, ...wide(TYPE.label, '100%'), fontWeight: 700, color: INK.black, fontVariantNumeric: 'tabular-nums'}}>0:{String(sec).padStart(2, '0')} / 3:00</div>
        <div style={{position: 'absolute', right: 30, bottom: 20, ...wide(TYPE.label, '100%'), fontWeight: 700, color: viewers ? INK.black : INK.vermillion}}>{viewers} WATCHING</div>
      </div>
      {f >= fin - 2 && <Land f={f} at={fin - 2} seed="s9" style={{left: X0, top: 960}}><div style={{...serif(TYPE.word), color: INK.vermillion}}>somebody might.</div></Land>}
      {dur < 0 ? null : null}
    </Sheet>
  );
};

// ---------- 10: the ask, then the press pulls back to frame 0 (loop) ----------
const S10: React.FC<P> = ({f, dur, cue}) => {
  const c = cue('comment');
  const mail = cue('email');
  const sample = cue('free sample');
  const back = Math.max(sample + 40, dur - 16);
  return (
    <>
      <Sheet color={INK.vermillion}>
        <div style={{position: 'absolute', left: X0, top: 280, ...wide(TYPE.body, '112%'), color: INK.black}}>COMMENT</div>
        <Overprint frame={f} ink={INK.black} ghost={INK.paper} hits={[c + 6, mail]} rest={[6, 4]}>
          {(col) => f >= c ? <div style={{position: 'absolute', left: X0 - 8, top: 340, ...cond('70%'), fontSize: TYPE.mega, lineHeight: 1, color: col,
            transform: `scale(${0.92 + 0.08 * hit(f, c, 'bounce')})`, transformOrigin: '0% 50%'}}>FILM</div> : null}
        </Overprint>
        {f >= mail - 2 && <Land f={f} at={mail - 2} seed="s10m" style={{left: X0, top: 800}}><div style={{...wide(TYPE.body, '96%'), color: INK.black}}>or email nivor.systems@gmail.com</div></Land>}
        {f >= sample - 2 && <div style={{position: 'absolute', left: X0, top: 900}}><Tape text="free sample hook" f={f} at={sample - 2} color={INK.black} ink={INK.paper} size={TYPE.word - 10} rot={-2} /></div>}
      </Sheet>
      {f >= back && <div style={{position: 'absolute', inset: 0, ...pullIn(f - back, 14)}}><Hook f={0} crush={-1} /></div>}
    </>
  );
};

const SCENES = [S0, S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];
// caption hide: beats whose words are already printed on screen (no-repeat rule)
const HIDE_BEATS = [0, 5, 7, 8, 10];
const ACCENT = [INK.ultramarine, INK.vermillion, INK.ultramarine, INK.black, INK.ultramarine, INK.black, INK.ultramarine, INK.ultramarine, INK.black, INK.vermillion, INK.black];
const KEYS = ['thousand', 'slow', 'intro', 'problem', 'logo', 'job', 'real', 'exact', 'claim', 'approve', 'demo', 'finish'];

export const NivorPress: React.FC<ExplainerProps> = ({timeline}) => {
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
  const cue = (phrase: string, fb = 6) => {
    const c = findPhrase(words, phrase);
    return c ? Math.max(0, Math.round(c.f0) - 1) : fb;
  };
  const at = (b: number, phrase: string) => {
    const ws: CueWord[] = tl.beats[b].words.map((w) => ({t: norm(w.w), f0: w.start * FPS, f1: w.end * FPS}));
    const c = findPhrase(ws, phrase);
    return c ? Math.round(c.f0) : starts[b];
  };
  const Scene = SCENES[bi] ?? S10;
  const f = frame - b0;
  // every cut is a press pull of the new sheet over the old one (8 frames of overlap: the outgoing scene stays underneath)
  const Prev = bi > 0 ? SCENES[bi - 1] : null;
  const prevDur = bi > 0 ? starts[bi] - starts[bi - 1] : 0;
  const prevCue = (phrase: string, fb = 6) => {
    if (bi === 0) return fb;
    const pw: CueWord[] = tl.beats[bi - 1].words.map((w) => ({t: norm(w.w), f0: w.start * FPS - starts[bi - 1], f1: w.end * FPS - starts[bi - 1]}));
    const c = findPhrase(pw, phrase);
    return c ? Math.max(0, Math.round(c.f0) - 1) : fb;
  };
  const accent = ACCENT[bi];
  const keys = Object.fromEntries(KEYS.map((k) => [k, accent === INK.black ? INK.vermillion : accent]));
  const hide: [number, number][] = HIDE_BEATS.map((b) => [starts[b], b + 1 < starts.length ? starts[b + 1] : durationInFrames]);
  hide.push([at(3, 'hook'), starts[4]], [at(2, 'problem') - 2, starts[3]], [at(6, 'approve') - 2, starts[7]], [at(9, 'somebody') - 2, starts[10]]);
  // SFX: a whoosh on every pull, dry clicks/pops on landings, stamp on redactions, riser into the reveal
  const sfx: [number, string, number][] = [
    ...starts.slice(1).map((s) => [s, 'whoosh', 0.32] as [number, string, number]),
    [at(0, 'right thousand'), 'whump', 0.5], [at(1, 'shows up'), 'whoosh', 0.45], [at(2, 'problem'), 'pop', 0.4], [at(2, 'logo'), 'scratch', 0.35],
    [at(3, 'job'), 'whump', 0.45], ...['hook', 'problem', 'product', 'proof', 'ask'].map((w) => [at(3, w), 'tick', 0.35] as [number, string, number]),
    [at(4, 'exact word'), 'click', 0.55], ...['stock', 'fake', 'invented'].map((w) => [at(5, w) + 6, 'stamp', 0.3] as [number, string, number]),
    [at(6, 'approve'), 'pop', 0.45], [at(7, 'nivor') - 10, 'riser', 0.3], [at(7, 'yours'), 'whump', 0.5],
    ...['script', 'voice', 'motion'].map((w) => [at(8, w), 'click', 0.35] as [number, string, number]), [at(8, 'two'), 'ding', 0.3],
    [at(9, 'finish'), 'boing', 0.4], [at(10, 'comment'), 'pop', 0.45], [at(10, 'free sample'), 'click', 0.4],
  ];
  const stops = [starts[5], starts[7]]; // music drops before "Here's the rule" and the Nivor reveal
  // camera punch on the script critic's stressed words (scaled to 60%: in PRESS the misregister carries most of the punch)
  const camHits = [at(0, 'million'), at(0, 'right thousand'), at(1, 'slow'), at(1, 'shows up'), at(2, 'three seconds'), at(2, 'logo'), at(3, 'job'),
    at(4, 'exact word'), at(5, 'rule'), at(6, 'approve'), at(7, 'nivor'), at(7, 'yours'), at(8, 'two'), at(9, 'finish'), at(10, 'film')];
  const cam = 1 + (punch(frame, camHits) - 1) * 0.6;
  const slams = [at(0, 'right thousand') - 2, at(1, 'shows up'), at(3, 'job'), ...['stock', 'fake', 'invented'].map((w) => at(5, w) + 6), at(7, 'yours'), at(10, 'comment')];
  // planner check (owner rule ≤1.5 s between visible events): logs the gaps the timed events leave; idle life + live numbers
  // must cover them, and scripts/motion_audit.py on the render is the final gate
  if (frame === 0) {
    const gaps = stillGaps([...starts, ...camHits, ...slams, ...sfx.map((x) => x[0])], durationInFrames);
    if (gaps.length) console.warn(`[NivorPress] event gaps > 45 f: ${gaps.map(([a, b]) => `${a}-${b}`).join(', ')}`);
  }
  return (
    <AbsoluteFill style={{background: INK.paper}}>
      {Prev && f < 12 && <AbsoluteFill><Prev f={f + prevDur} dur={prevDur} cue={prevCue} /></AbsoluteFill>}
      <AbsoluteFill style={bi > 0 ? pullIn(f) : undefined}>
        <AbsoluteFill style={{transform: `scale(${cam}) ${shake(frame, slams, 4)}`, transformOrigin: '50% 42%'}}>
          <AbsoluteFill style={bi > 0 ? rampStyle(f, bi, 30) : undefined}>
            <Scene f={f} dur={dur} cue={cue} />
          </AbsoluteFill>
        </AbsoluteFill>
      </AbsoluteFill>
      <TapeCaptions words={tl.beats.flatMap((b) => b.words.map((w) => ({w: w.w, s: w.start, e: w.end})))} frame={frame} fps={FPS} keys={keys} hide={hide} />
      <Grain frame={frame} opacity={0.08} />
      <Audio src={staticFile(`content/${tl.slug}/voice.wav`)} />
      {tl.music && <MusicBed timeline={tl} fps={FPS} level="motion" stops={stops} />}
      {sfx.map(([t, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, t)} durationInFrames={FPS * 2} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const _ease = EASE;
