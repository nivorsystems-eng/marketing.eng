import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {LiveNumber} from '../launch/kit';
import {alive, punch} from '../launch/motion';
import {DISPLAY, Grain, Halftone, INK, Overprint, pull, registerShock, SERIF, Sheet, Tape, TYPE} from './press';

// Style board for the PRESS art direction: 6 boards × 60 frames; stills at frame k*60+40 (after the hit at k*60+20).
// Board 0–2 Nivor (vermillion/ultramarine), 3–5 Nivora (pink/green). Not a video, just a look check.
const HIT = 20;
const num = (size: number, stretch = '62%'): React.CSSProperties => ({fontFamily: DISPLAY, fontWeight: 900, fontStretch: stretch, letterSpacing: '-0.04em'});

const B0: React.FC<{f: number}> = ({f}) => (
  // Nivor hook: 1,000,000 views, struck, the right 1,000
  <Sheet>
    <div style={{position: 'absolute', left: 90, top: 250, fontFamily: DISPLAY, fontWeight: 800, fontStretch: '115%', fontSize: TYPE.body, color: INK.black, letterSpacing: '-0.01em'}}>
      YOUR SAAS DOESN’T NEED
    </div>
    <Overprint frame={f} ink={INK.black} ghost={INK.vermillion} hits={[HIT]}>
      {(c) => <LiveNumber sweep={false} f={f} at={0} to={1000000} from={980000} dur={18} size={TYPE.head + 40} y={520} x={540} color={c} mono={false} font={num(200)} hits={[HIT]} />}
    </Overprint>
    <div style={{position: 'absolute', left: 80, top: 600, width: 920 * Math.min(1, Math.max(0, (f - HIT) / 6)), height: 22, background: INK.vermillion, transform: 'rotate(-4deg)', mixBlendMode: 'multiply'}} />
    <div style={{position: 'absolute', left: 90, top: 690, fontFamily: SERIF, fontStyle: 'italic', fontSize: 120, color: INK.black, transform: alive(f, 'b0')}}>it needs the right</div>
    <Halftone x={760} y={1120} r={300} color={INK.vermillion} frame={f} />
    <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[HIT + 12]}>
      {(c) => <LiveNumber sweep={false} f={f} at={HIT} to={1000} from={0} dur={20} size={TYPE.mega} y={1080} x={540} color={c} mono={false} font={num(420)} hits={[HIT + 12]} />}
    </Overprint>
  </Sheet>
);

const B1: React.FC<{f: number}> = ({f}) => (
  // Nivor cut: PRESS PULL to a full vermillion sheet; staccato list, the active word inked
  <>
    <Sheet color={INK.paper} />
    <div style={{position: 'absolute', inset: 0, ...pull(f - 4)}}>
      <Sheet color={INK.vermillion}>
        <div style={{position: 'absolute', left: 90, top: 300, fontFamily: SERIF, fontStyle: 'italic', fontSize: 96, color: INK.black}}>every second has a</div>
        <div style={{position: 'absolute', left: 84, top: 380, ...num(0, '75%'), fontSize: TYPE.mega, color: INK.paper, lineHeight: 0.9, transform: `scale(${punch(f, [HIT])})`, transformOrigin: '20% 50%'}}>JOB.</div>
        {['HOOK.', 'PROBLEM.', 'PRODUCT.', 'PROOF.', 'ASK.'].map((w, i) => {
          const on = f >= HIT + i * 5;
          return (
            <div key={w} style={{position: 'absolute', left: 90, top: 840 + i * 98, fontFamily: DISPLAY, fontWeight: 850, fontStretch: '125%', fontSize: 92, letterSpacing: '-0.02em',
              color: on ? INK.black : 'rgba(22,19,15,0.18)', transform: `translateX(${on ? 0 : -20}px)`}}>{w}</div>
          );
        })}
      </Sheet>
    </div>
  </>
);

const B2: React.FC<{f: number}> = ({f}) => (
  // Nivor brand + CTA: wordmark overprint, tape captions as the caption system
  <Sheet>
    <Overprint frame={f} ink={INK.black} ghost={INK.ultramarine} hits={[HIT]} rest={[8, 5]}>
      {(c) => <div style={{position: 'absolute', left: 0, width: 1080, top: 420, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 900, fontStretch: '112%', fontSize: 200, letterSpacing: '-0.05em', color: c}}>NIVOR</div>}
    </Overprint>
    <div style={{position: 'absolute', left: 0, width: 1080, top: 700, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 72, color: INK.black}}>we made this film. we’ll make yours.</div>
    <div style={{position: 'absolute', left: 90, width: 900, top: 1150, textAlign: 'center'}}>
      <Tape text="comment" f={f} at={HIT - 6} size={80} />
      <Tape text="FILM" f={f} at={HIT} color={INK.vermillion} ink={INK.black} size={110} />
      <br />
      <Tape text="free sample script" f={f} at={HIT + 6} color={INK.ultramarine} ink={INK.paper} size={70} />
    </div>
  </Sheet>
);

const B3: React.FC<{f: number}> = ({f}) => (
  // Nivora: $333 a day on fluoro pink, green overprint, serif emotion
  <Sheet color={INK.pink}>
    <Halftone x={860} y={430} r={300} color={INK.yellow} dot={26} frame={f} />
    <div style={{position: 'absolute', left: 90, top: 280, fontFamily: DISPLAY, fontWeight: 850, fontStretch: '100%', fontSize: TYPE.body, color: INK.black}}>TAKE HOME $10K A MONTH =</div>
    <Overprint frame={f} ink={INK.black} ghost={INK.green} hits={[HIT]} rest={[7, 4]}>
      {(c) => <LiveNumber sweep={false} f={f} at={0} to={333} from={0} dur={22} prefix="$" size={TYPE.mega + 60} y={760} x={540} color={c} mono={false} font={num(480)} hits={[HIT]} />}
    </Overprint>
    <div style={{position: 'absolute', left: 0, width: 1080, top: 1010, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 130, color: INK.black, transform: alive(f, 'b3')}}>every. single. day.</div>
    <div style={{position: 'absolute', left: 0, width: 1080, top: 1230, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 600, fontSize: TYPE.label, color: INK.black, opacity: 0.75}}>÷ 30 days · after tax, before rent</div>
  </Sheet>
);

const B4: React.FC<{f: number}> = ({f}) => {
  // Nivora: the streak, a 1% better grid printed in riso dots, filling while it holds
  const filled = Math.floor(Math.min(1, f / 50) * 84);
  return (
    <Sheet color={INK.paper}>
      <div style={{position: 'absolute', left: 90, top: 260, fontFamily: SERIF, fontStyle: 'italic', fontSize: 100, color: INK.black}}>day one is the</div>
      <div style={{position: 'absolute', left: 84, top: 360, ...num(0, '70%'), fontSize: 200, color: INK.black, lineHeight: 0.9, whiteSpace: 'nowrap', fontStretch: '62%'}}>BORING ONE.</div>
      <div style={{position: 'absolute', left: 90, top: 640, width: 900, display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 14}}>
        {Array.from({length: 84}, (_, i) => (
          <div key={i} style={{aspectRatio: '1', borderRadius: '50%', background: i < filled ? INK.green : 'transparent', border: `4px solid ${i < filled ? INK.green : 'rgba(22,19,15,0.25)'}`,
            mixBlendMode: 'multiply', transform: i === filled - 1 ? 'scale(1.35)' : undefined}} />
        ))}
      </div>
      <Overprint frame={f} ink={INK.black} ghost={INK.pink} hits={[HIT + 10]}>
        {(c) => <LiveNumber sweep={false} f={f} at={0} to={37.8} from={1} dur={50} decimals={1} suffix="×" size={TYPE.hero} y={1210} x={540} color={c} mono={false} font={num(260)} hits={[HIT + 10]} />}
      </Overprint>
    </Sheet>
  );
};

const B5: React.FC<{f: number}> = ({f}) => (
  // Nivora pack CTA: yellow sheet, tape captions, price as hero
  <Sheet color={INK.yellow}>
    <div style={{position: 'absolute', left: 90, top: 270, fontFamily: DISPLAY, fontWeight: 900, fontStretch: '125%', fontSize: 120, letterSpacing: '-0.04em', color: INK.black, lineHeight: 0.92}}>MONEY<br />MOTION</div>
    <div style={{position: 'absolute', left: 92, top: 520, fontFamily: SERIF, fontStyle: 'italic', fontSize: 70, color: INK.black}}>the effects in this video</div>
    <Overprint frame={f} ink={INK.black} ghost={INK.pink} hits={[HIT]}>
      {(c) => <LiveNumber sweep={false} f={f} at={0} to={25} from={99} dur={20} prefix="$" suffix="/mo" size={TYPE.mega - 60} y={900} x={540} color={c} mono={false} font={num(360)} hits={[HIT]} />}
    </Overprint>
    <div style={{position: 'absolute', left: 90, width: 900, top: 1180, textAlign: 'center'}}>
      <Tape text="tools," f={f} at={HIT - 4} size={84} />
      <Tape text="not" f={f} at={HIT} size={84} />
      <Tape text="promises" f={f} at={HIT + 4} color={INK.green} ink={INK.paper} size={100} />
    </div>
  </Sheet>
);

const BOARDS = [B0, B1, B2, B3, B4, B5];

export const PressBoard: React.FC = () => {
  const frame = useCurrentFrame();
  const k = Math.min(BOARDS.length - 1, Math.floor(frame / 60));
  const f = frame - k * 60;
  const Board = BOARDS[k];
  const shockAny = registerShock(f, [HIT]);
  return (
    <AbsoluteFill style={{background: INK.paper}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + 0.01 * shockAny})`}}><Board f={f} /></div>
      <Grain frame={frame} />
    </AbsoluteFill>
  );
};
