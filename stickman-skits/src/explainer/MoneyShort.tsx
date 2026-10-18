import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {MotionHost, type MotionClip} from './MotionHost';
import {findPhrase, norm, type CueWord} from './cues';
import {HEADER_FONT} from './fonts';
import {artSize} from './Art';
import {MusicBed, Soundtrack, type ExplainerProps} from './Explainer';
import {ThumbHeaderView} from './PaperFrame';
import {HOSTS, Presenter, type HostId, type Motion, type PresenterWindow} from './Presenter';
import {easeInOut, easeOut} from './style';
import type {Beat} from './types';

// "Stick man, Alex Hormozi style" money Shorts (owner, 2026-10-11). The Tinkerer is on screen the whole video as the
// talking head; the edit does the work: hard punch-in zoom cuts on every sentence, big centre captions with the
// key word highlighted, image / text pop-ups and number slams landing on their cue words, each with a sound.
// Script fields per beat: presenter [{expr, cue}] (his poses), stand (his x), pops [Pop].

export type Pop = {
  kind: 'img' | 'slam' | 'text' | 'ladder' | 'bg' | 'balance' | 'tag' | 'rain' | 'music';
  value?: number; // balance: the account balance from this cue on (rolls to it)
  stamp?: string; // tag: stamp text that slams on ~0.4 s after the tag (e.g. "PAID")
  gain?: number; // music: bed multiplier while the pop lasts (lift > 1, drop 0)
  burst?: boolean; // img: rotating gold shine rays behind it (the dopamine "you got it" moment)
  sparkle?: boolean; // bg: twinkling glints over the scene (luxury scenes)
  hero?: boolean; // bg: a full-frame shot that already contains the host (cut-away): the talking host hides while it shows
  bars?: {label: string; value: number; color?: string; cue?: string; at?: number}[]; // ladder: bars built one per cue, all stay up
  max?: number; // ladder scale top
  title?: string; // ladder title
  src?: string; // img: public/assets/<src>.png
  text?: string; // slam / text
  cue?: string; // phrase that triggers it (else the beat start)
  x?: number; // frame px centre (default 540)
  y: number;
  w?: number; // img width px
  size?: number; // font px
  color?: string;
  rot?: number;
  hold?: number; // seconds on screen (default: slams until the next slam / beat end; others until beat end)
  static?: boolean; // fully on screen from its first frame (frame 0 = thumbnail)
  sfx?: string;
  overlay?: {text: string; dx: number; dy: number; size: number; color: string; count?: [number, number]; prefix?: string}; // text on an image; count rolls a number
};
// Shot types (layout critic, 2026-10-11), as host placements on the 1080×1920 frame. The bank canvas is 768×1024 with the
// head 85–335 and feet at 967, so k = height/1024 and the head is 250k tall. Face and hands stay above the caption band (y 1380).
export type Shot = 'wide' | 'medium' | 'mcu' | 'close' | 'thirds' | 'ots';
// Per-host framing by HEAD size (px) and head-top y, so a realistic body (Vance) gets real wide/medium/close shots.
const SHOT_HEAD: Record<HostId, Record<Shot, {headH: number; headTop: number; cx: number}>> = {
  tinker: {wide: {headH: 200, headTop: 940, cx: 300}, medium: {headH: 300, headTop: 700, cx: 540}, mcu: {headH: 480, headTop: 620, cx: 540},
    close: {headH: 760, headTop: 600, cx: 540}, thirds: {headH: 300, headTop: 700, cx: 330}, ots: {headH: 420, headTop: 1090, cx: 190}},
  vance: {wide: {headH: 140, headTop: 760, cx: 330}, medium: {headH: 230, headTop: 560, cx: 540}, mcu: {headH: 360, headTop: 520, cx: 540},
    close: {headH: 600, headTop: 500, cx: 540}, thirds: {headH: 230, headTop: 560, cx: 330}, ots: {headH: 320, headTop: 1080, cx: 190}},
};
const placeFor = (host: HostId, shot: Shot) => {
  const h = HOSTS[host];
  const s = SHOT_HEAD[host][shot];
  const k = s.headH / (h.headBottom - h.headTop);
  return {height: 1024 * k, cx: s.cx, feetY: s.headTop + (h.feetY - h.headTop) * k, k};
};
const SHOTS: Record<Shot, {height: number; cx: number; feetY: number}> = {
  wide: {height: 819, cx: 300, feetY: 1660}, // full body, left third: hook/thumbnail, charts, comparisons
  medium: {height: 1229, cx: 540, feetY: 1780}, // knees up: setups, story lines (default)
  mcu: {height: 1966, cx: 540, feetY: 2348}, // chest up: punchlines, reactions
  close: {height: 3113, cx: 540, feetY: 3336}, // face only: the one biggest reaction (≤1 per 15 s)
  thirds: {height: 1229, cx: 330, feetY: 1780}, // medium on the left third; the pop owns x 560–940
  ots: {height: 1720, cx: 190, feetY: 2602}, // over the shoulder at a pop (use the 'lookup' pose)
};
const ALT: Record<Shot, Shot> = {medium: 'mcu', mcu: 'medium', thirds: 'mcu', wide: 'medium', close: 'mcu', ots: 'medium'};
// act = explicit moves on a cue word; most motion is automatic (rocks on stressed words, flinch on slams, turn toward pops)
export type Act = {move: 'lean' | 'hop' | 'flinch' | 'tilt' | 'walk'; cue?: string; to?: number; speed?: number};
type MBeat = Beat & {pops?: Pop[]; stand?: number; shot?: Shot | Shot[]; act?: Act[]};
type Placed = Pop & {from: number; until: number; key: string};

const INK = '#1f1f1f';
const OUTLINE = ['3px 0', '-3px 0', '0 3px', '0 -3px'].map((o) => `drop-shadow(${o} 0 ${INK})`).join(' ') + ' drop-shadow(0 18px 14px rgba(0,0,0,0.2))';
const k01 = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

const wordsOf = (b: Beat, fps: number): CueWord[] =>
  b.words.map((w) => ({t: norm(w.w), f0: w.start * fps - b.start * fps, f1: w.end * fps - b.start * fps}));

/** Every pop with its on-screen window (absolute frames). */
const schedulePops = (beats: MBeat[], fps: number, total: number): Placed[] => {
  const out: Placed[] = [];
  beats.forEach((b, i) => {
    const b0 = Math.round(b.start * fps);
    const bEnd = i + 1 < beats.length ? Math.round(beats[i + 1].start * fps) : total;
    const words = wordsOf(b, fps);
    (b.pops ?? []).forEach((p, j) => {
      const c = p.cue ? findPhrase(words, p.cue) : null;
      const from = p.static ? b0 : b0 + (c ? Math.max(0, Math.round(c.f0) - 2) : 0);
      const bars = p.bars?.map((bar, n) => {
        const bc = bar.cue ? findPhrase(words, bar.cue) : null;
        return {...bar, at: bc ? b0 + Math.max(0, Math.round(bc.f0) - 8) : from + n * 6};
      });
      out.push({...p, bars, from, until: p.hold ? from + Math.round(p.hold * fps) : bEnd, key: `p${i}-${j}`});
    });
  });
  // a background stays until the next background
  const bgs = out.filter((p) => p.kind === 'bg').sort((a, b) => a.from - b.from);
  bgs.forEach((a, i) => (a.until = bgs[i + 1] ? bgs[i + 1].from + 10 : total));
  out.filter((p) => p.kind === 'balance').forEach((p) => (p.until = total));
  // an image pop is replaced by the next image pop that lands in the same spot (same beat)
  const imgs = out.filter((p) => p.kind === 'img').sort((a, b) => a.from - b.from);
  imgs.forEach((a, i) => {
    const next = imgs.slice(i + 1).find((b) => b.key.split('-')[0] === a.key.split('-')[0] && Math.abs((b.x ?? 540) - (a.x ?? 540)) < 160 && Math.abs(b.y - a.y) < 200);
    if (next && next.from < a.until) a.until = next.from;
  });
  // a slam stays until the next slam replaces it
  const slams = out.filter((p) => p.kind === 'slam').sort((a, b) => a.from - b.from);
  slams.forEach((s, i) => {
    const next = slams[i + 1];
    if (next && next.from < s.until) s.until = next.from;
  });
  return out;
};

/** Hard cuts: every beat start and every sentence/clause end. Each cut jumps to the next zoom level. */
const scheduleCuts = (beats: Beat[], fps: number) => {
  const cuts = new Set<number>([0]);
  beats.forEach((b) => {
    cuts.add(Math.round(b.start * fps));
    b.words.forEach((w, k) => {
      if (/[.?!]$/.test(w.w) && b.words[k + 1]) cuts.add(Math.round(b.words[k + 1].start * fps) - 1);
    });
  });
  return [...cuts].sort((a, b) => a - b);
};
/** A shot for every cut: beat.shot (one, or one per sentence), else auto (pop beats → thirds, others medium/mcu); never the same twice in a row. */
const scheduleShots = (beats: MBeat[], cuts: number[], fps: number) => {
  const out: Shot[] = [];
  let bi = -1;
  let k = 0;
  cuts.forEach((c) => {
    let j = beats.findIndex((b, n) => c >= Math.round(b.start * fps) - 1 && (n + 1 >= beats.length || c < Math.round(beats[n + 1].start * fps) - 1));
    if (j < 0) j = 0;
    if (j !== bi) {
      bi = j;
      k = 0;
    } else k++;
    const b = beats[j];
    const list: Shot[] = b.shot ? (Array.isArray(b.shot) ? b.shot : [b.shot]) : (b.pops ?? []).some((p) => p.kind === 'img') ? ['thirds', 'mcu'] : ['medium', 'mcu'];
    let sh = list[Math.min(k, list.length - 1)];
    // auto shots alternate inside a beat; an explicit shot holds (e.g. a wide chart beat), but never repeats across beats
    if (!b.shot && k >= list.length && list.length === 1) sh = k % 2 ? ALT[list[0]] : list[0];
    if (out.length && out[out.length - 1] === sh && !(b.shot && k > 0)) sh = ALT[sh];
    out.push(sh);
  });
  return out;
};

const bump = (t: number, rise = 4, decay = 8) => (t < 0 ? 0 : t < rise ? t / rise : Math.exp(-(t - rise) / decay));
const hopK = (t: number) => (t < 0 || t > 10 ? 0 : Math.sin((Math.PI * t) / 10));
const HOP_POSES = new Set(['excited', 'mindblown', 'armswide', 'coinflip', 'thumbsup']);
const CONTENT = (w: string) => w.replace(/[^a-z0-9$]/gi, '').length >= 4;
const YOU = new Set(['you', 'your', "you're", 'youre', "you've"]);

/** The host's per-frame motion: overlapping small moves = "life" (motion critic: ~1.5–2 micro-moves a second). */
const motionAt = (frame: number, beats: MBeat[], pops: Placed[], cuts: number[], seq: {expr: string; at: number}[], cx: number, fps: number): Motion => {
  // a move never starts on a cut frame: push it 2 frames past the cut
  const settle = (e: number) => {
    const c = cuts.find((c) => e - c >= 0 && e - c < 2);
    return c === undefined ? e : c + 2;
  };
  let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1;
  let n = 0;
  for (const b of beats) {
    if (b.start * fps > frame + 2) break;
    for (const w of b.words) {
      const f0 = settle(Math.round(w.start * fps) - 2);
      const t = frame - f0;
      if (t < 0 || t > 40) {
        if (CONTENT(w.w)) n++;
        continue;
      }
      const lw = w.w.toLowerCase().replace(/[^a-z']/g, '');
      if (YOU.has(lw)) {
        sx += 0.05 * bump(t, 4, 10);
        sy += 0.05 * bump(t, 4, 10);
      } else if (CONTENT(w.w)) {
        if (n % 2 === 0) rot += (n % 4 === 0 ? 2.6 : -2.6) * bump(t, 4, 9); // rock on every other stressed word
        n++;
      }
    }
    const words = wordsOf(b, fps);
    for (const a of b.act ?? []) {
      const c = a.cue ? findPhrase(words, a.cue) : null;
      const t = frame - settle(Math.round(b.start * fps + (c ? c.f0 : 0)) - 3);
      if (a.move === 'lean') {
        sx += 0.12 * bump(t, 6, 16);
        sy += 0.12 * bump(t, 6, 16);
      } else if (a.move === 'hop') dy -= 70 * hopK(t);
      else if (a.move === 'flinch') {
        sx -= 0.06 * bump(t, 2, 5);
        rot -= 5 * bump(t, 2, 5);
      } else rot += 5 * bump(t, 5, 14);
    }
  }
  for (const p of pops) {
    const t = frame - settle(p.from);
    if (t < 0 || t > 40) continue;
    if (p.kind === 'slam') {
      // flinch as the slam lands, then recover
      sx -= 0.06 * bump(t, 1, 5);
      sy -= 0.06 * bump(t, 1, 5);
      rot -= 4 * bump(t, 1, 6);
    } else if (p.kind === 'img') {
      const dir = Math.sign((p.x ?? 540) - cx) || 1; // turn toward the pop
      dx += dir * 22 * bump(t, 5, 14);
      rot += dir * 2.5 * bump(t, 5, 14);
    }
    if (p.sfx === 'ding') dy -= 60 * hopK(t);
  }
  for (const s of seq) {
    const t = frame - s.at;
    if (HOP_POSES.has(s.expr) && t >= 0 && t < 16) {
      dy -= 55 * hopK(t);
      if (t >= 10) {
        sx += 0.05 * bump(t - 10, 1, 3);
        sy -= 0.05 * bump(t - 10, 1, 3);
      }
    }
  }
  return {dx, dy, rot, sx, sy};
};

type Box = {x0: number; y0: number; x1: number; y1: number};
const PopView: React.FC<{p: Placed; frame: number; fps: number; total: number; head?: Box}> = ({p, frame, fps, total, head}) => {
  const t = frame - p.from;
  const left = p.until - frame;
  const inK = p.static && p.from === 0 ? 1 : spring({frame: t, fps, config: {damping: 10, stiffness: 170, mass: 0.6}});
  const outK = p.until >= total ? 1 : k01(left, 0, 6); // shrink away in the last 6 frames (not at the video's end: the last frame loops)
  const x = p.x ?? 540;
  const sec = frame / fps;
  if (p.kind === 'img' && p.src) {
    const s = artSize(p.src);
    const w = p.w ?? 400;
    const h = (w * s.h) / s.w;
    // Shorts safe zone: pops never cross the right button rail (x > 940) or the top UI (y < 240)
    let xc = Math.min(Math.max(x, 60 + w / 2), 940 - w / 2);
    let yc = Math.max(p.y, 240 + h / 2);
    // never on his head (critics: pops sat on his face after shot changes): lift it above the head, else slide it beside
    if (head && xc - w / 2 < head.x1 && xc + w / 2 > head.x0 && yc - h / 2 < head.y1 && yc + h / 2 > head.y0) {
      if (head.y0 - 20 - h >= 240) yc = head.y0 - 20 - h / 2;
      else if (940 - head.x1 - 20 >= w) xc = head.x1 + 20 + w / 2;
      else if (head.x0 - 20 - 60 >= w) xc = head.x0 - 20 - w / 2;
      else yc = 240 + h / 2;
    }
    const rot = (p.rot ?? 0) + (1 - inK) * -14 + Math.sin(sec * 1.7 + p.from) * 1.2;
    const sc = Math.max(0, (0.25 + 0.75 * inK) * (0.6 + 0.4 * outK));
    const bob = Math.sin(sec * 1.4 + p.from) * 6;
    return (
      <>
      {p.burst && (
        <div style={{position: 'absolute', left: xc - w, top: yc - w, width: w * 2, height: w * 2, borderRadius: '50%', opacity: Math.min(1, inK) * outK * 0.85,
          transform: `rotate(${frame * 0.8}deg) scale(${0.4 + 0.6 * inK})`,
          background: 'repeating-conic-gradient(rgba(255,214,90,0.55) 0deg 10deg, rgba(255,214,90,0) 10deg 24deg)',
          WebkitMaskImage: 'radial-gradient(circle, black 18%, transparent 68%)', maskImage: 'radial-gradient(circle, black 18%, transparent 68%)'}} />
      )}
      <div style={{position: 'absolute', left: xc - w / 2, top: yc - h / 2 + bob, width: w, height: h, opacity: Math.min(1, inK * 2) * outK,
        transform: `rotate(${rot}deg) scale(${sc})`}}>
        <Img src={staticFile(`assets/${p.src}.png`)} style={{width: w, height: h, filter: OUTLINE}} />
        {p.overlay && (
          <div style={{position: 'absolute', left: w / 2 + p.overlay.dx - 400, top: h / 2 + p.overlay.dy - p.overlay.size * 0.62, width: 800,
            textAlign: 'center', fontFamily: HEADER_FONT, fontWeight: 700, fontSize: p.overlay.size, color: p.overlay.color,
            WebkitTextStroke: `10px ${p.overlay.color === INK || p.overlay.color === '#1f1f1f' ? '#fbf8ef' : INK}`, paintOrder: 'stroke fill'}}>
            {p.overlay.count
              ? `${p.overlay.prefix ?? ''}${Math.round(p.overlay.count[0] + (p.overlay.count[1] - p.overlay.count[0]) * easeOut(k01(t, 4, 26))).toLocaleString('en-US')}`
              : p.overlay.text}
          </div>
        )}
      </div>
      </>
    );
  }
  if (p.kind === 'ladder' && p.bars) {
    // year-ladder bars (layout critic): x 140–920, y 320–1000; each bar springs up on its cue word, value on top ≥ 90 px
    const n = p.bars.length;
    const X0 = 150, X1 = 920, TOP = p.title ? 380 : 300, BASE = 860;
    const gap = 36;
    const bw = (X1 - X0 - gap * (n - 1)) / n;
    const max = p.max ?? Math.max(...p.bars.map((b) => b.value));
    return (
      <div style={{position: 'absolute', inset: 0, opacity: outK}}>
        {p.title && (
          <div style={{position: 'absolute', left: X0, width: X1 - X0, top: 245, textAlign: 'center', fontFamily: HEADER_FONT, fontWeight: 700, fontSize: 68,
            color: INK, WebkitTextStroke: '8px #fbf8ef', paintOrder: 'stroke fill', opacity: k01(t, 0, 6)}}>{p.title}</div>
        )}
        <div style={{position: 'absolute', left: X0 - 20, width: X1 - X0 + 40, top: BASE, height: 10, borderRadius: 5, background: INK, opacity: k01(t, 0, 5)}} />
        {p.bars.map((b, i) => {
          const tb = frame - (b.at ?? p.from);
          if (tb < 0) return null;
          const g = spring({frame: tb, fps, config: {damping: 11, stiffness: 160, mass: 0.7}});
          const hgt = ((BASE - TOP - 120) * b.value) / max;
          const color = b.color ?? '#2e9455';
          const x = X0 + i * (bw + gap);
          return (
            <React.Fragment key={i}>
              <div style={{position: 'absolute', left: x, width: bw, top: BASE - hgt * g, height: hgt * g, background: color, border: `8px solid ${INK}`,
                borderBottom: 'none', borderRadius: '14px 14px 0 0', boxSizing: 'border-box', boxShadow: '0 12px 18px rgba(0,0,0,0.15)'}} />
              <div style={{position: 'absolute', left: x - 40, width: bw + 80, top: BASE - hgt * g - 118, textAlign: 'center', fontFamily: HEADER_FONT, fontWeight: 700,
                fontSize: 100, color, WebkitTextStroke: `10px ${INK}`, paintOrder: 'stroke fill', opacity: k01(tb, 2, 6), transform: `scale(${0.6 + 0.4 * g})`}}>
                {b.value}
              </div>
              <div style={{position: 'absolute', left: x - 40, width: bw + 80, top: BASE + 18, textAlign: 'center', fontFamily: HEADER_FONT, fontWeight: 700,
                fontSize: 52, color: INK, opacity: k01(tb, 0, 6)}}>{b.label}</div>
            </React.Fragment>
          );
        })}
      </div>
    );
  }
  if (p.kind === 'tag') {
    // price tag slams on, then a PAID stamp thunks onto it
    const sc = interpolate(t, [0, 5, 9], [1.7, 0.95, 1], {extrapolateRight: 'clamp'}) * (0.7 + 0.3 * outK);
    const st = t - 12;
    const ss = st < 0 ? 0 : interpolate(st, [0, 4, 7], [2.2, 0.92, 1], {extrapolateRight: 'clamp'});
    return (
      <div style={{position: 'absolute', left: x - 220, top: p.y - 100, width: 440, height: 200, opacity: k01(t, 0, 2) * outK,
        transform: `rotate(${p.rot ?? -7}deg) scale(${sc})`}}>
        <div style={{position: 'absolute', inset: 0, background: '#ffe27a', border: `9px solid ${INK}`, borderRadius: 26,
          boxShadow: '0 14px 18px rgba(0,0,0,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: HEADER_FONT, fontWeight: 700, fontSize: p.size ?? 120, color: INK, letterSpacing: 1}}>
          <div style={{position: 'absolute', left: 26, top: 80, width: 30, height: 30, borderRadius: 15, border: `7px solid ${INK}`, background: '#f6efdc'}} />
          <span style={{marginLeft: 40}}>{p.text}</span>
        </div>
        {p.stamp && st >= 0 && (
          <div style={{position: 'absolute', left: 250, top: 150, padding: '2px 16px', border: '8px solid #d2443a', borderRadius: 14, color: '#d2443a',
            fontFamily: HEADER_FONT, fontWeight: 700, fontSize: 64, transform: `rotate(-14deg) scale(${ss})`, opacity: 0.95, background: '#fff6dc'}}>
            {p.stamp}
          </div>
        )}
      </div>
    );
  }
  if (p.kind === 'rain') {
    // cash rain: bills flutter down from above the frame
    const s = artSize('mp-bill');
    return (
      <div style={{position: 'absolute', inset: 0, opacity: outK}}>
        {Array.from({length: 28}, (_, i) => {
          const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
          const r2 = Math.abs(Math.sin(i * 78.233) * 12543.1234) % 1;
          const ti = t - i * 1.6;
          if (ti < 0) return null;
          const w = 130 + r2 * 90;
          const y = -220 + ((ti * (26 + r1 * 14)) % 2300);
          const xx = 40 + r1 * 900 + Math.sin(ti / 6 + i) * 40;
          return (
            <Img key={i} src={staticFile('assets/mp-bill.png')} style={{position: 'absolute', left: xx - w / 2, top: y, width: w, height: (w * s.h) / s.w,
              transform: `rotate(${Math.sin(ti / 5 + i) * 35}deg) scaleY(${0.6 + 0.4 * Math.abs(Math.cos(ti / 7 + i))})`, filter: OUTLINE}} />
          );
        })}
      </div>
    );
  }
  if (p.kind === 'bg' || p.kind === 'balance' || p.kind === 'music') return null; // drawn by their own layers
  // slam: big word lands hard (oversized → 1 in 5 frames); text: smaller caveat line that slides up
  const slam = p.kind === 'slam';
  const size = p.size ?? (slam ? 190 : 64);
  const sc = slam ? interpolate(t, [0, 5, 9], [1.9, 0.94, 1], {extrapolateRight: 'clamp'}) * (0.7 + 0.3 * outK) : 1;
  const dy = slam ? 0 : (1 - easeOut(k01(t, 0, 8))) * 30;
  return (
    <div style={{position: 'absolute', left: 0, width: 1080, top: p.y - size * 0.6 + dy, textAlign: 'center', opacity: (slam ? k01(t, 0, 2) : easeOut(k01(t, 0, 8))) * outK,
      transform: `scale(${sc}) rotate(${slam ? (p.rot ?? -3) : 0}deg)`, transformOrigin: `540px ${size * 0.6}px`,
      fontFamily: HEADER_FONT, fontWeight: 700, fontSize: size, lineHeight: 1.1, color: p.color ?? INK, letterSpacing: slam ? 2 : 0.5,
      WebkitTextStroke: slam ? `14px ${INK}` : '10px #fbf8ef', paintOrder: 'stroke fill', textShadow: slam ? '0 10px 0 rgba(0,0,0,0.25)' : undefined}}>
      {slam ? p.text?.toUpperCase() : p.text}
    </div>
  );
};

/** Hormozi-style captions: 1–3 big words in the centre, the spoken word green and bigger, cue words/numbers yellow. */
const BigCaptions: React.FC<{beats: MBeat[]; frame: number; fps: number; hideCues?: string[]}> = ({beats, frame, fps, hideCues = []}) => {
  const chunks = React.useMemo(() => {
    const keys = new Set<string>();
    beats.forEach((b) => [...(b.pops ?? []).map((p) => p.cue), ...((Array.isArray(b.presenter) ? b.presenter : []) as {cue?: string}[]).map((p) => p.cue)]
      .forEach((c) => c?.split(/\s+/).forEach((w) => keys.add(norm(w)))));
    const out: {words: {w: string; s: number; e: number; key: boolean}[]; s: number; e: number}[] = [];
    for (const b of beats) {
      let cur: {w: string; s: number; e: number; key: boolean}[] = [];
      b.words.forEach((w, k) => {
        cur.push({w: w.w, s: w.start, e: w.end, key: keys.has(norm(w.w)) || /\d/.test(w.w)});
        const len = cur.map((x) => x.w).join(' ').length;
        const next = b.words[k + 1];
        if (cur.length >= 3 || /[.,!?;:]$/.test(w.w) || (next && len + next.w.length > 16)) {
          out.push({words: cur, s: cur[0].s, e: w.end});
          cur = [];
        }
      });
      if (cur.length) out.push({words: cur, s: cur[0].s, e: cur[cur.length - 1].e});
    }
    return out;
  }, [beats]);
  const s = frame / fps;
  const i = chunks.findIndex((c, k) => s >= c.s - 0.04 && s < (chunks[k + 1]?.s ?? c.e + 0.4));
  if (i < 0) return null;
  const c = chunks[i];
  // owner rule: no duplicate text — while a slam shows a phrase, the caption chunk saying it stays hidden
  if (hideCues.some((h) => h.split(/\s+/).some((hw) => c.words.some((w) => norm(w.w) === norm(hw))))) return null;
  const pop = interpolate((s - c.s) * fps, [0, 4], [0.8, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', left: 60, width: 900, top: 1380, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 46,
      transform: `scale(${pop})`, transformOrigin: '450px 60px'}}>
      {c.words.map((w, k) => {
        const active = s >= w.s - 0.03 && s < w.e + 0.05;
        return (
          <span key={k} style={{display: 'inline-block', fontFamily: HEADER_FONT, fontWeight: 700, fontSize: 96,
            textTransform: 'uppercase', color: w.key ? '#ffd23f' : '#ffffff', transform: `scale(${active ? 1.06 : 1})`,
            WebkitTextStroke: `10px ${INK}`, paintOrder: "stroke fill", textShadow: `0 7px 0 ${INK}`}}>
            {w.w.replace(/[—]/g, '')}
          </span>
        );
      })}
    </div>
  );
};

/** The account balance card: rolls to each new value; green flash up, red flash down. */
const BalanceHud: React.FC<{pops: Placed[]; frame: number; hideFrom?: number}> = ({pops, frame, hideFrom = 1e9}) => {
  const list = pops.filter((p) => p.kind === 'balance').sort((a, b) => a.from - b.from);
  const i = list.filter((p) => p.from <= frame).length - 1;
  if (i < 0 || frame >= hideFrom + 8) return null;
  const gone = k01(frame, hideFrom, hideFrom + 8);
  const cur = list[i].value ?? 0;
  const prev = i > 0 ? list[i - 1].value ?? 0 : 0;
  const t = frame - list[i].from;
  const v = prev + (cur - prev) * easeOut(k01(t, 0, 16));
  const up = cur >= prev;
  const flash = 1 - k01(t, 6, 20);
  const enter = i === 0 ? easeOut(k01(t, 0, 8)) : 1;
  const bump = 1 + 0.08 * (1 - k01(t, 0, 10));
  return (
    <div style={{position: 'absolute', left: 50, top: 250, padding: '10px 26px 14px', background: '#ffffff', border: `7px solid ${INK}`, borderRadius: 24,
      boxShadow: '0 12px 16px rgba(0,0,0,0.18)', transform: `translateY(${(1 - enter + gone) * -120}px) scale(${bump})`, transformOrigin: '0 0', opacity: enter * (1 - gone)}}>
      <div style={{fontFamily: HEADER_FONT, fontWeight: 700, fontSize: 34, color: '#777', letterSpacing: 3}}>BALANCE</div>
      <div style={{fontFamily: HEADER_FONT, fontWeight: 700, fontSize: 86, lineHeight: 1, fontVariantNumeric: 'tabular-nums',
        color: flash > 0.05 ? (up ? '#2e9455' : '#d2443a') : INK}}>
        ${Math.round(v).toLocaleString('en-US')}
      </div>
    </div>
  );
};

/** Twinkling 4-point glints scattered over a luxury scene. */
const Sparkles: React.FC<{frame: number; seed: number}> = ({frame, seed}) => (
  <>
    {Array.from({length: 18}, (_, i) => {
      const r1 = Math.abs(Math.sin((i + seed) * 12.9898) * 43758.5453) % 1;
      const r2 = Math.abs(Math.sin((i + seed) * 78.233) * 12543.123) % 1;
      const phase = (frame + i * 11) % 46;
      const a = phase < 23 ? phase / 23 : (46 - phase) / 23;
      const sz = 26 + r2 * 34;
      return (
        <svg key={i} width={sz} height={sz} viewBox="-10 -10 20 20" style={{position: 'absolute', left: 40 + r1 * 1000, top: 200 + r2 * 1200,
          opacity: a * 0.9, transform: `rotate(${frame * 2 + i * 20}deg) scale(${0.5 + a * 0.6})`}}>
          <path d="M0,-10 L2,-2 L10,0 L2,2 L0,10 L-2,2 L-10,0 L-2,-2 Z" fill="#fff6c8" style={{filter: 'drop-shadow(0 0 4px #ffd75a)'}} />
        </svg>
      );
    })}
  </>
);

/** Full-frame scene backgrounds; a new one whips in from the right with motion blur. */
const BgLayer: React.FC<{pops: Placed[]; frame: number}> = ({pops, frame}) => {
  const list = pops.filter((p) => p.kind === 'bg' && frame >= p.from && frame < p.until).sort((a, b) => a.from - b.from);
  return (
    <>
      {list.map((p) => {
        const t = frame - p.from;
        const k = p.static && p.from === 0 ? 1 : easeOut(k01(t, 0, 9));
        const s = artSize(p.src ?? '');
        const w = Math.max(1080, (1920 * s.w) / s.h);
        const h = (w * s.h) / s.w;
        const drift = 1.04 + 0.03 * k01(t, 0, 240); // slow push on every scene
        return (
          <React.Fragment key={p.key}>
            <Img src={staticFile(`assets/${p.src}.png`)} style={{position: 'absolute', left: (1080 - w) / 2 + (1 - k) * 1100, top: (1920 - h) / 2,
              width: w, height: h, transform: `scale(${drift})`, filter: `saturate(1.12) contrast(1.04)${k < 1 ? ` blur(${(1 - k) * 14}px)` : ''}`}} />
            {p.sparkle && k >= 1 && <Sparkles frame={frame} seed={p.from} />}
          </React.Fragment>
        );
      })}
    </>
  );
};

export const MoneyShort: React.FC<ExplainerProps> = ({timeline}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const beats = (timeline?.beats ?? []) as MBeat[];
  const pops = React.useMemo(() => schedulePops(beats, fps, durationInFrames), [beats, fps, durationInFrames]);
  const cuts = React.useMemo(() => scheduleCuts(beats, fps), [beats, fps]);
  const shots = React.useMemo(() => scheduleShots(beats, cuts, fps), [beats, cuts, fps]);
  // one presenter window for the whole video: his expressions from every beat's presenter list
  const win = React.useMemo<PresenterWindow>(() => {
    const seq: {expr: string; at: number}[] = [];
    beats.forEach((b) => {
      const start = Math.round(b.start * fps);
      const words = wordsOf(b, fps);
      const list = typeof b.presenter === 'string' ? [{expr: b.presenter}] : Array.isArray(b.presenter) ? b.presenter : [];
      list.forEach((e) => {
        const c = e.cue ? findPhrase(words, e.cue) : null;
        seq.push({expr: e.expr, at: start + (c ? Math.max(0, Math.round(c.f0) - 3) : 0)});
      });
    });
    seq.sort((a, b) => a.at - b.at);
    return {from: 0, until: durationInFrames, key: 'host', entersFromBoard: false, exitsToBoard: false, seq, modes: [{mode: 'full', at: 0}]};
  }, [beats, fps, durationInFrames]);
  if (!timeline) return null;

  // camera: a hard cut to the next SHOT at each cut point + a slow push; a slam shakes the frame for a few frames
  const ci = Math.max(0, cuts.filter((c) => c <= frame).length - 1);
  const since = frame - cuts[ci];
  const host: HostId = ((timeline as unknown as {host?: HostId}).host) ?? 'tinker';
  const shot = host === 'tinker' ? SHOTS[shots[ci] ?? 'medium'] : placeFor(host, shots[ci] ?? 'medium');
  const HH = HOSTS[host];
  const zoom = 1 + 0.0008 * since;
  const slamAt = pops.filter((p) => p.kind === 'slam' && frame >= p.from).map((p) => p.from).pop();
  const shakeT = slamAt === undefined ? 99 : frame - slamAt;
  const shake = shakeT < 7 ? (7 - shakeT) * 2.2 : 0;
  const sx = shake * Math.sin(frame * 2.7);
  const sy = shake * Math.cos(frame * 3.1);
  // where he stands (beat.stand, eased), default centre
  // beat.stand overrides the shot's x (eased)
  let cx = shot.cx;
  for (const b of beats) {
    const at = Math.round(b.start * fps);
    if (frame < at) break;
    if (b.stand !== undefined) cx = b.stand;
  }
  // AI motion clips (timeline.motion): keyed frame sequences of the host that replace the pose-swap presenter while they cover the frame
  const motionClips = ((timeline as unknown as {motion?: MotionClip[]}).motion) ?? [];
  const motionClip = motionClips.find((c) => frame >= c.from && frame < c.from + c.frames) ?? null;
  const curBg = pops.filter((p) => p.kind === 'bg' && frame >= p.from && frame < p.until).sort((a, b) => b.from - a.from)[0];
  const heroOn = !!curBg?.hero && frame - curBg.from >= 4;
  // WALK: act {move: 'walk', to: x, cue} → he travels to x with the walk cycle (mirrored when heading left), then stays
  // there for the rest of the beat. Speed ~300 px/s; the cycle advances every 5 frames with a bob on each step.
  let walk: {expr: string; flip: boolean; bob: number} | null = null;
  {
    const bi = beats.findIndex((b, n) => frame >= Math.round(b.start * fps) && (n + 1 >= beats.length || frame < Math.round(beats[n + 1].start * fps)));
    const b = beats[Math.max(0, bi)];
    let x = cx;
    for (const a of b?.act ?? []) {
      if (a.move !== 'walk' || a.to === undefined) continue;
      const c = a.cue ? findPhrase(wordsOf(b, fps), a.cue) : null;
      const t0 = Math.round(b.start * fps + (c ? c.f0 : 0));
      const dur = Math.max(12, Math.round((Math.abs(a.to - x) / (a.speed ?? 300)) * fps));
      if (frame >= t0 && frame < t0 + dur) {
        const u = (frame - t0) / dur;
        const step = Math.floor((frame - t0) / 5) % 4;
        walk = {expr: `walk${step + 1}`, flip: a.to < x, bob: step % 2 === 1 ? 10 : 0};
        x = x + (a.to - x) * u;
        break;
      }
      if (frame >= t0 + dur) x = a.to;
    }
    if (host === 'vance' && !HOSTS.vance.poses.walk1) walk = null; // walk frames not generated yet: glide instead
    cx = x;
  }
  const motion = motionAt(frame, beats, pops, cuts, win.seq, cx, fps);
  // the host's head in frame pixels (bank canvas: head 85–335, ~280 wide around x 394), incl. the camera push
  const kk = shot.height / 1024;
  const head: Box = {x0: cx - HH.headHalfW * kk, x1: cx + HH.headHalfW * kk, y0: shot.feetY - (HH.feetY - HH.headTop) * kk - 10,
    y1: shot.feetY - (HH.feetY - HH.headBottom) * kk + 40};
  const faceY = shot.feetY - (HH.feetY - (HH.headTop + HH.headBottom) / 2) * (shot.height / 1024);
  const thumb = timeline.headline?.thumb;
  const hookEnd = beats[1] ? Math.round(beats[1].start * fps) : durationInFrames;

  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 40%, #fffaf0 0%, #f6efdc 60%, #e9dfc6 100%)', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${sx}px,${sy}px) scale(${zoom})`, transformOrigin: `${cx}px ${faceY}px`}}>
        <BgLayer pops={pops} frame={frame} />
        {!heroOn && (
          // contact shadow: grounds him on the scene's floor (open-world rule)
          <div style={{position: 'absolute', left: cx - shot.height * 0.16, top: shot.feetY - shot.height * 0.018, width: shot.height * 0.32,
            height: shot.height * 0.036, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 70%)'}} />
        )}
        {!heroOn && motionClip && <MotionHost clip={motionClip} frame={frame} place={{height: shot.height, feetY: shot.feetY, cx}} motion={motion} />}
        {!heroOn && !motionClip && <Presenter win={win} frame={frame} fps={fps} mouth={timeline.mouth} place={{height: shot.height, feetY: shot.feetY, cx}} motion={motion} host={host} visemes={(timeline as unknown as {visemes?: string | null}).visemes ?? null} walk={walk} />}
      </AbsoluteFill>
      <AbsoluteFill style={{transform: `translate(${sx}px,${sy}px)`}}>
        {/* a cut to a close shot clears earlier image pops (they would sit on his face) */}
        {pops.filter((p) => frame >= p.from && frame < p.until).sort((a, b) => (a.kind === 'rain' ? -1 : 0) - (b.kind === 'rain' ? -1 : 0))
          .filter((p) => !(p.kind === 'img' && (shots[ci] === 'mcu' || shots[ci] === 'close') && p.from < cuts[ci] && !p.static))
          .map((p) => <PopView key={p.key} p={p} frame={frame} fps={fps} total={durationInFrames} head={head} />)}
      </AbsoluteFill>
      <BalanceHud pops={pops} frame={frame} hideFrom={thumb?.outro && beats.length > 1 ? Math.round(beats[beats.length - 1].start * fps) : undefined} />
      {thumb && frame < hookEnd + 12 && (
        <div style={{position: 'absolute', inset: 0, opacity: 1 - easeInOut(k01(frame, hookEnd - 8, hookEnd + 10)),
          transform: `translateY(${-160 * easeInOut(k01(frame, hookEnd - 8, hookEnd + 10))}px)`}}>
          <div style={{position: 'absolute', left: 50, top: 230, width: 920, height: 290, borderRadius: 36, background: 'rgba(251,248,239,0.9)',
            border: `7px solid ${INK}`, boxShadow: '0 14px 20px rgba(0,0,0,0.2)'}} />
          <ThumbHeaderView spec={thumb} frame={frame} />
        </div>
      )}
      {/* outro: the thumbnail header returns over the last beat, so the final frame loops into frame 0 */}
      {thumb?.outro && beats.length > 1 && frame >= Math.round(beats[beats.length - 1].start * fps) && (
        <>
          <div style={{position: 'absolute', left: 50, top: 230, width: 920, height: 290, borderRadius: 36, background: 'rgba(251,248,239,0.9)',
            border: `7px solid ${INK}`, boxShadow: '0 14px 20px rgba(0,0,0,0.2)', opacity: k01(frame, Math.round(beats[beats.length - 1].start * fps) + 4, Math.round(beats[beats.length - 1].start * fps) + 12)}} />
          <ThumbHeaderView spec={thumb} frame={frame} enterAt={Math.round(beats[beats.length - 1].start * fps) + 4} />
        </>
      )}
      {frame > 2 && <BigCaptions beats={beats} frame={frame} fps={fps}
        hideCues={pops.filter((p) => p.kind === 'slam' && p.cue && frame >= p.from && frame < p.until).map((p) => p.cue!)} />}
      <Soundtrack timeline={{...timeline, music: null}} shown={[]} fps={fps} />
      {timeline.music && (
        <MusicBed timeline={timeline} fps={fps} lift={(f) => pops.filter((p) => p.kind === 'music').reduce((g, p) => {
          const k = Math.min(k01(f, p.from, p.from + 8), 1 - k01(f, p.until - 8, p.until));
          return g * (1 + ((p.gain ?? 1) - 1) * k);
        }, 1)} />
      )}
      {pops.flatMap((p) => (p.bars ?? []).map((b, i) => (
        <Sequence key={`lb${p.key}-${i}`} from={b.at ?? p.from} durationInFrames={fps} layout="none">
          <Audio src={staticFile(`sfx/${i === (p.bars ?? []).length - 1 ? 'ding' : 'tick'}.wav`)} volume={0.45} />
        </Sequence>
      )))}
      {pops.filter((p) => !(p.static && p.from === 0) && p.kind !== 'ladder' && p.kind !== 'music' && p.sfx !== 'none').map((p) => {
        const dflt: Record<string, string> = {slam: 'whump', img: 'pop', text: 'click', bg: 'whoosh', balance: 'coinroll', tag: 'whump', rain: 'riffle'};
        return (
          <Sequence key={`s${p.key}`} from={p.from} durationInFrames={fps * 2} layout="none">
            <Audio src={staticFile(`sfx/${p.sfx ?? dflt[p.kind] ?? 'click'}.wav`)} volume={p.kind === 'slam' || p.kind === 'tag' ? 0.5 : 0.4} />
          </Sequence>
        );
      })}
      {pops.filter((p) => p.kind === 'tag' && p.stamp).map((p) => (
        <Sequence key={`st${p.key}`} from={p.from + 12} durationInFrames={fps} layout="none">
          <Audio src={staticFile('sfx/stamp.wav')} volume={0.55} />
        </Sequence>
      ))}
      {cuts.slice(1).filter((_, i) => i % 2 === 0).map((c) => (
        <Sequence key={`w${c}`} from={c} durationInFrames={20} layout="none">
          <Audio src={staticFile('sfx/whoosh.wav')} volume={0.12} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
