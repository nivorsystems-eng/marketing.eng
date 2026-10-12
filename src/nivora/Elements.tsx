import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {artSize} from '../explainer/Art';
import {C, Card, E, MONO, NOISE, SANS, SNAPPY, SOFT, sp, tw, W} from '../launch/kit';

// Nivora template pack elements: one motion element per composition, rendered on chroma green (#00FF00, works in any
// editor's chroma key) or transparent (ProRes 4444). Same design system as the launch films. Props pick the text variant.

export type ElementProps = {variant: string; bg: 'green' | 'none'};
const GREEN = '#00FF00';

const Frame: React.FC<{bg: ElementProps['bg']; children: React.ReactNode}> = ({bg, children}) => (
  <AbsoluteFill style={{background: bg === 'green' ? GREEN : 'transparent'}}>{children}</AbsoluteFill>
);

/** Dark glass card used by several elements (keeps them readable on any footage). */
const Glass: React.FC<{w: number; h: number; y?: number; glow?: string; children: React.ReactNode; style?: React.CSSProperties}> = ({w, h, y = 960, glow = C.violet, children, style}) => (
  <Card x={540} y={y} w={w} h={h} glow={glow} style={style}>{children}</Card>
);

// 1. Counter: rolls 0 → value on a glass card
export const Counter: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const [label, raw] = variant.split('|');
  const m = raw.match(/^([^\d]*)([\d,]+)(.*)$/)!;
  const target = parseInt(m[2].replace(/,/g, ''), 10);
  const k = tw(f, 6, 36, E.out);
  const inK = Math.min(1, sp(f, SOFT));
  const shown = `${m[1]}${Math.round(target * k).toLocaleString('en-US')}${m[3]}`;
  return (
    <Frame bg={bg}>
      <Glass w={860} h={360} style={{opacity: inK, transform: `translateY(${(1 - inK) * 60}px)`}}>
        <div style={{position: 'absolute', left: 44, top: 34, fontFamily: MONO, fontSize: 38, color: C.mut, letterSpacing: '0.08em'}}>{label}</div>
        <div style={{position: 'absolute', inset: 0, paddingTop: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: 700,
          fontSize: shown.length > 9 ? 120 : 150, color: C.hi, fontVariantNumeric: 'tabular-nums', transform: `scale(${1 + 0.06 * (1 - tw(f, 36, 46))})`}}>{shown}</div>
      </Glass>
    </Frame>
  );
};

// 2. Stamp slam
export const StampSlam: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const [text, tone] = variant.split('|');
  const color = tone === 'green' ? C.green : tone === 'gold' ? C.gold : C.red;
  const s = interpolate(f, [4, 8, 12], [2.4, 0.93, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Frame bg={bg}>
      {f >= 4 && (
        <div style={{position: 'absolute', left: 540, top: 960, transform: `translate(-50%,-50%) rotate(-10deg) scale(${s})`, padding: '14px 44px', border: `10px solid ${color}`,
          borderRadius: 22, color, fontFamily: SANS, fontWeight: 800, fontSize: text.length > 10 ? 110 : 150, whiteSpace: 'nowrap', background: '#0A0C12dd', boxShadow: `0 0 60px ${color}66`}}>{text}</div>
      )}
    </Frame>
  );
};

// 3. Price tag + stamp
export const PriceTag: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const [price, stamp] = variant.split('|');
  const sc = interpolate(f, [2, 7, 11], [1.7, 0.95, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const st = f - 16;
  const ss = st < 0 ? 0 : interpolate(st, [0, 4, 7], [2.2, 0.92, 1], {extrapolateRight: 'clamp'});
  return (
    <Frame bg={bg}>
      {f >= 2 && (
        <div style={{position: 'absolute', left: 540 - 300, top: 960 - 140, width: 600, height: 280, transform: `rotate(-7deg) scale(${sc})`}}>
          <div style={{position: 'absolute', inset: 0, background: `${NOISE}, linear-gradient(160deg, #ffe993 0%, #f6cf55 100%)`, backgroundSize: '200px 200px, 100% 100%',
            border: `10px solid #1f1f1f`, borderRadius: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: SANS, fontWeight: 800, fontSize: 150, color: '#1f1f1f', boxShadow: 'inset 0 4px 0 rgba(255,255,255,.55), 0 30px 50px rgba(0,0,0,.45)'}}>
            <div style={{position: 'absolute', left: 36, top: 112, width: 44, height: 44, borderRadius: 22, border: '9px solid #1f1f1f'}} />
            <span style={{marginLeft: 60}}>{price}</span>
          </div>
          {stamp && st >= 0 && (
            <div style={{position: 'absolute', left: 300, top: 190, padding: '4px 24px', border: `10px solid ${C.red}`, borderRadius: 18, color: C.red, background: '#fff6dc',
              fontFamily: SANS, fontWeight: 800, fontSize: 90, transform: `rotate(-14deg) scale(${ss})`}}>{stamp}</div>
          )}
        </div>
      )}
    </Frame>
  );
};

// 4. Kinetic hook word(s): word-pop with stagger
export const HookWord: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const [text, tone] = variant.split('|');
  const color = tone === 'violet' ? C.violet : tone === 'red' ? C.red : tone === 'gold' ? C.gold : C.hi;
  const words = text.split(' ');
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', left: 60, width: 960, top: 760, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: words.join(' ').length > 10 ? 150 : 200,
        lineHeight: 1.0, letterSpacing: '-0.04em', color, textShadow: '0 10px 40px rgba(0,0,0,.55)', WebkitTextStroke: bg === 'green' ? '0' : undefined}}>
        {words.map((w, i) => {
          const p = sp(f - 3 - i * 3, SNAPPY);
          return <span key={i} style={{display: 'inline-block', marginRight: '0.22em', opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - Math.min(1, p)) * 40}px) scale(${0.8 + 0.2 * Math.min(1, p)})`}}>{w}</span>;
        })}
      </div>
    </Frame>
  );
};

// 5. Progress bar fill with label + value
export const ProgressBar: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const [label, value] = variant.split('|');
  const p = tw(f, 8, 38, E.out);
  const inK = Math.min(1, sp(f, SOFT));
  return (
    <Frame bg={bg}>
      <Glass w={880} h={220} glow={C.cyan} style={{opacity: inK}}>
        <div style={{position: 'absolute', left: 40, top: 36, fontFamily: MONO, fontSize: 36, color: C.mut, letterSpacing: '0.08em'}}>{label}</div>
        <div style={{position: 'absolute', right: 40, top: 22, fontFamily: MONO, fontWeight: 700, fontSize: 80, color: C.hi}}>{value}</div>
        <div style={{position: 'absolute', left: 40, right: 40, bottom: 40, height: 20, borderRadius: 10, background: C.line}}>
          <div style={{width: `${p * 100}%`, height: '100%', borderRadius: 10, background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, boxShadow: `0 0 24px ${C.cyan}`}} />
        </div>
      </Glass>
    </Frame>
  );
};

// 6. Strike-through (draws across the middle of the frame)
export const StrikeThrough: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const color = variant === 'green' ? C.green : C.red;
  const p = tw(f, 3, 12, E.out);
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', left: 90, top: 950, width: 900 * p, height: 22, borderRadius: 11, background: color, transform: 'rotate(-6deg)', transformOrigin: '0 50%', boxShadow: `0 0 40px ${color}`}} />
    </Frame>
  );
};

// 7. Glint sweep (light streak across the frame)
export const Glint: React.FC<ElementProps> = ({bg}) => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 18], [-500, 1400], {extrapolateRight: 'clamp', easing: E.io});
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', top: -200, bottom: -200, width: 260, left: x, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent)', transform: 'skewX(-18deg)', filter: 'blur(6px)'}} />
    </Frame>
  );
};

// 8. Flash transition (streak + white flash) and 9. Portal transition (radial burst)
export const FlashTransition: React.FC<ElementProps> = ({bg}) => {
  const f = useCurrentFrame();
  const flash = interpolate(f, [4, 7, 12], [0, 0.95, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const x = interpolate(f, [0, 10], [-1200, 1400], {extrapolateRight: 'clamp', easing: E.in});
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', top: 0, bottom: 0, left: x, width: 900, background: `linear-gradient(90deg, transparent, ${C.violet}cc, ${C.cyan}, transparent)`, filter: 'blur(24px)'}} />
      <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
    </Frame>
  );
};
export const PortalTransition: React.FC<ElementProps> = ({bg}) => {
  const f = useCurrentFrame();
  const k = tw(f, 0, 16, E.in);
  const flash = interpolate(f, [12, 15, 20], [0, 0.85, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', left: 540, top: 960, width: 2400, height: 2400, transform: `translate(-50%,-50%) scale(${0.05 + 1.2 * k}) rotate(${f * 6}deg)`, borderRadius: '50%',
        background: `repeating-conic-gradient(${C.violet}cc 0deg 8deg, transparent 8deg 20deg)`, opacity: 1 - tw(f, 14, 22),
        WebkitMaskImage: 'radial-gradient(circle, transparent 8%, black 22%, transparent 70%)', maskImage: 'radial-gradient(circle, transparent 8%, black 22%, transparent 70%)'}} />
      <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
    </Frame>
  );
};

// 10. Cash rain overlay
export const CashRain: React.FC<ElementProps> = ({bg}) => {
  const f = useCurrentFrame();
  const s = artSize('mp-bill');
  return (
    <Frame bg={bg}>
      {Array.from({length: 34}, (_, i) => {
        const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
        const t = f - i * 1.4;
        if (t < 0) return null;
        const w = 150 + r2 * 100;
        return <Img key={i} src={staticFile('assets/mp-bill.png')} style={{position: 'absolute', left: 30 + r1 * 960 - w / 2 + Math.sin(t / 6 + i) * 40, top: -260 + ((t * (24 + r1 * 14)) % 2300),
          width: w, height: (w * s.h) / s.w, transform: `rotate(${Math.sin(t / 5 + i) * 35}deg) scaleY(${0.6 + 0.4 * Math.abs(Math.cos(t / 7 + i))})`}} />;
      })}
    </Frame>
  );
};

// 11. Comment-bubble CTA
export const CommentCTA: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const k = Math.min(1, sp(f - 3, SNAPPY));
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', left: 540, top: 960, transform: `translate(-50%,-50%) scale(${k})`}}>
        <div style={{fontFamily: MONO, fontSize: 40, color: C.hi, textAlign: 'center', marginBottom: 18, textShadow: '0 4px 18px rgba(0,0,0,.7)'}}>COMMENT</div>
        <div style={{padding: '40px 70px', borderRadius: 54, background: C.hi, fontFamily: SANS, fontWeight: 800, fontSize: 140, color: C.bg0, letterSpacing: '-0.03em', boxShadow: `0 0 80px ${C.violet}aa`, whiteSpace: 'nowrap'}}>{variant}</div>
      </div>
    </Frame>
  );
};

// 12. Question pop ("?" with a swing)
export const QuestionPop: React.FC<ElementProps> = ({variant, bg}) => {
  const f = useCurrentFrame();
  const q = Math.min(1.05, sp(f - 2, SNAPPY));
  const color = variant === 'red' ? C.red : variant === 'gold' ? C.gold : C.violet;
  return (
    <Frame bg={bg}>
      <div style={{position: 'absolute', left: 0, width: W, top: 560, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 640, lineHeight: 1, color,
        transform: `scale(${q}) rotate(${(1 - Math.min(1, q)) * 30}deg)`, textShadow: `0 0 80px ${color}`}}>?</div>
    </Frame>
  );
};

export const ELEMENTS: Record<string, {component: React.FC<ElementProps>; frames: number; variants: string[]}> = {
  'counter': {component: Counter, frames: 60, variants: ['VIEWS|1,000,000', 'VIEWS|100,000', 'FOLLOWERS|10,000', 'SUBSCRIBERS|1,000', 'SAVED|$10,000', 'EARNED|$1,000']},
  'stamp': {component: StampSlam, frames: 45, variants: ['SOLD|red', 'PAID|green', 'VIRAL|gold', 'FAILED|red', 'APPROVED|green', 'NOT MONETIZED|red']},
  'price-tag': {component: PriceTag, frames: 50, variants: ['$9.99|PAID', '$25|PAID', '$99|SOLD', '$1,000|PAID']},
  'hook-word': {component: HookWord, frames: 45, variants: ['WAIT.|white', 'HERE’S WHY|violet', 'PLOT TWIST|gold', 'THE MATH|white', 'REAL TALK|violet', 'STOP.|red']},
  'progress-bar': {component: ProgressBar, frames: 55, variants: ['SUBSCRIBERS|1,000', 'VIEWS|10M', 'GOAL|100%']},
  'strike': {component: StrikeThrough, frames: 30, variants: ['red', 'green']},
  'glint': {component: Glint, frames: 24, variants: ['sweep']},
  'flash-transition': {component: FlashTransition, frames: 16, variants: ['flash']},
  'portal-transition': {component: PortalTransition, frames: 24, variants: ['portal']},
  'cash-rain': {component: CashRain, frames: 90, variants: ['rain']},
  'comment-cta': {component: CommentCTA, frames: 45, variants: ['LINK', 'YES', 'PART 2']},
  'question': {component: QuestionPop, frames: 36, variants: ['violet', 'red', 'gold']},
};
