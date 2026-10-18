import React from 'react';
import {AbsoluteFill, Audio, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame} from 'remotion';
import {MONO, SANS} from '../launch/kit';
import {alive, punch} from '../launch/motion';

// NIVOR LAUNCH AD (2026-10-14): the final launch cut, composited from finished renders (no 3D re-render).
//   0–CUT   the RANGE ad (hook + three concept films + "Three launches. Three feelings. One team.")
//   CUT→    match-cut on the droplet into the CRYSTAL v3 outro (the drop lands, splits, the N touches down)
// Playbook fixes on top: the category line is on screen from frame 0 (3-second rule), and the end card adds the
// positioning line "From launch to full-scale marketing." Sources: public/launch-src/{range,outro}.mp4 (both mastered).

const FPS = 30;
const CUT = 556; // range frame where the panes have melted into one droplet in the sky
const XF = 10; // crossfade frames, droplet → droplet
const OUTRO = 150;
export const LAUNCH_FRAMES = CUT - XF + OUTRO;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sp = (f: number, at: number) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: {damping: 26, stiffness: 70}}));

/** frames 0–74 (the hook): who it's for + what it is, readable with the sound off */
const Category: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [64, 74], [1, 0], clamp);
  if (out <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: 1640, display: 'flex', justifyContent: 'center', opacity: out,
      transform: `${alive(f, 'cat', 0.2)} translateY(${(1 - out) * 14}px)`}}>
      <div style={{padding: '20px 40px', borderRadius: 999, fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: '0.32em',
        textIndent: '0.32em', color: '#0E1621', background: 'rgba(255,255,255,0.72)', border: '1.5px solid rgba(255,255,255,0.95)',
        boxShadow: '0 18px 44px rgba(14,22,33,0.16), inset 0 1px 0 rgba(255,255,255,1)', backdropFilter: 'blur(14px)'}}>
        LAUNCH FILMS FOR SAAS
      </div>
    </div>
  );
};

/** end card (outro-local frames). Motion audit v1 FAILED here (2.7 s still after the N lands), so the hold gets beats:
 *  66 a light sweep crosses the glass N · 92 the full-scale line lands as a crystal pill · 116 camera punch (60%) */
const SWEEP = 66, PILL = 92, PUNCH = 116;
export const endPunch = (f: number) => 1 + (punch(f, [PUNCH]) - 1) * 0.6;

const Sweep: React.FC<{f: number}> = ({f}) => {
  const t = interpolate(f, [SWEEP, SWEEP + 20], [0, 1], clamp);
  if (t <= 0 || t >= 1) return null;
  const x = interpolate(t, [0, 1], [-500, 1400]);
  return (
    <div style={{position: 'absolute', left: x, top: 640, width: 220, height: 1100, transform: 'rotate(18deg)', mixBlendMode: 'screen',
      opacity: Math.sin(t * Math.PI), background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,250,240,0.55) 50%, rgba(255,255,255,0) 100%)',
      filter: 'blur(18px)'}} />
  );
};

const FullScale: React.FC<{f: number}> = ({f}) => {
  const p = sp(f, PILL);
  if (p <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: 556, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.4),
      transform: `translateY(${(1 - p) * 18}px) scale(${0.92 + 0.08 * p})`}}>
      <div style={{padding: '18px 38px', borderRadius: 999, fontFamily: SANS, fontWeight: 600, fontSize: 40, color: '#FFFFFF', letterSpacing: '0.01em',
        background: 'rgba(255,255,255,0.16)', border: '1.5px solid rgba(255,255,255,0.7)', backdropFilter: 'blur(16px)',
        boxShadow: '0 18px 48px rgba(5,20,60,0.28), inset 0 1px 0 rgba(255,255,255,0.9)', textShadow: '0 2px 18px rgba(5,20,60,0.45)'}}>
        From launch to full-scale marketing.
      </div>
    </div>
  );
};

export const NivorLaunch: React.FC = () => {
  const f = useCurrentFrame();
  const xin = interpolate(f, [CUT - XF, CUT], [0, 1], clamp);
  return (
    <AbsoluteFill style={{background: '#2A5BB0'}}>
      <Sequence durationInFrames={CUT} name="range">
        <OffthreadVideo src={staticFile('launch-src/range.mp4')} muted />
      </Sequence>
      <Sequence from={CUT - XF} name="outro">
        <AbsoluteFill style={{transform: `scale(${endPunch(f - (CUT - XF))})`}}>
          <AbsoluteFill style={{opacity: xin}}>
            <OffthreadVideo src={staticFile('launch-src/outro.mp4')} muted />
          </AbsoluteFill>
          <Sweep f={f - (CUT - XF)} />
          <FullScale f={f - (CUT - XF)} />
        </AbsoluteFill>
      </Sequence>
      <Category f={f} />
      {/* sound: range bed up to the cut (its old finale is dropped), then the Tesla-door outro */}
      <Sequence durationInFrames={CUT} name="range-audio">
        <Audio src={staticFile('launch-src/range.mp4')} volume={(fr) => interpolate(fr, [CUT - XF, CUT], [1, 0], clamp)} />
      </Sequence>
      <Sequence from={CUT - XF} name="outro-audio">
        <Audio src={staticFile('launch-src/outro.mp4')} />
      </Sequence>
    </AbsoluteFill>
  );
};
