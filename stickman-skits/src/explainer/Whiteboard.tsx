import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BoardVisual, CX, CY, PortraitCtx} from './BoardVisual';
import {Captions} from './Captions';
import {boardSchedule, Soundtrack, type ExplainerProps, type Shown} from './Explainer';
import {PenCursor, type PenRef} from './pen';
import {BOARD} from './Room';
import {BoilFilter} from './fx';
import {StyleCtx, easeInOut, easeOut} from './style';
import {GROUND_Y, HeadlineBox, PaperFrame, ThumbHeaderView} from './PaperFrame';
import {Host, type HostPose} from './Host';
import {OverlayView, overlaySchedule, startOf} from './Labels';
import {ArtHost, ArtSfx, ArtWindowView, MarkerPen, artSchedule} from './Art';
import {Presenter, TossMarker, compactness, presenterSchedule} from './Presenter';
import {Img, staticFile} from 'remotion';

// Visuals are laid out in BOARD space (1040×600); a Layout maps that space into the frame.
// Persistent canvas (board space): FULL = one visual alone; SIDE = the active visual while the shelf holds
// earlier visuals; SLOT(k) = where shelved visual k sits as a thumbnail.
type Place = {cx: number; cy: number; s: number};
type Layout = {
  w: number; h: number; S: number; OX: number; OY: number;
  portrait: boolean; shelf: boolean; // shelf=false: 'stay' is ignored (critics: tiny thumbnails hurt more than they help)
  full: Place; side: Place; slot: (k: number) => Place;
  captions: {bottom: number; maxWidth: number; centerX: number; fontSize?: number};
};

// Landscape 16:9 (1920×1080): shelf is a left column. Thumbnails must stay recognisable at phone size
// (0.28 was unreadable in the ex004 a3 frames).
const SHELF_W = 350;
const LANDSCAPE: Layout = (() => {
  const S = 1.37;
  return {
    w: 1920, h: 1080, S, OX: (1920 - BOARD.w * S) / 2 - BOARD.x * S, OY: 40 - BOARD.y * S, portrait: false, shelf: true,
    full: {cx: CX, cy: CY, s: 1},
    side: {cx: BOARD.x + SHELF_W + (BOARD.w - SHELF_W) / 2, cy: CY + 10, s: 0.66},
    slot: (k) => ({cx: BOARD.x + SHELF_W / 2, cy: BOARD.y + 125 + k * 190, s: 0.42}),
    captions: {bottom: 36, maxWidth: 1500, centerX: 960},
  };
})();

// Portrait 9:16 (1080×1920, YouTube Shorts / TikTok / Reels). Visuals use their portrait layouts (BoardVisual,
// ~1040×1300 board units, stacked top-to-bottom). Content stays inside the Shorts safe zone: clear of the right-hand
// button column (x > ~960) and the bottom title/caption UI. No thumbnail shelf: the a3 video critic said to drop the
// tiny pinned thumbnails and build up readable doodles at full size instead (use multi-icon visuals and 'keep').
const PORTRAIT: Layout = (() => {
  const S = 0.85;
  const midX = 510; // pixel x of the board centre (left of centre, away from the buttons)
  const full: Place = {cx: CX, cy: CY, s: 1};
  return {
    w: 1080, h: 1920, S, OX: midX - CX * S, OY: 880 - CY * S, portrait: true, shelf: false,
    full, side: full, slot: () => full,
    captions: {bottom: 400, maxWidth: 960, centerX: midX + 20, fontSize: 84},
  };
})();

/** Full-screen whiteboard: the board IS the frame. Ghost smudges + a thin metal edge keep it physical. */
const BoardBackground: React.FC<{w: number; h: number}> = ({w, h}) => (
  <svg width={w} height={h} style={{position: 'absolute', inset: 0}}>
    <defs>
      <radialGradient id="wbGlow" cx="50%" cy="42%" r="75%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="75%" stopColor="#f7f6f1" />
        <stop offset="100%" stopColor="#e9e7df" />
      </radialGradient>
    </defs>
    <rect width={w} height={h} fill="url(#wbGlow)" />
    {/* faint marker ghosts from past lessons */}
    <g stroke="#ecebe5" strokeWidth={22} fill="none" strokeLinecap="round">
      <path d={`M${w * 0.08},${h * 0.17} q90,-30 200,8 q60,20 120,-6`} />
      <path d={`M${w * 0.78},${h * 0.13} q70,24 160,-10`} />
      <path d={`M${w * 0.82},${h * 0.81} q-90,30 -200,0`} />
      <path d={`M${w * 0.06},${h * 0.76} q60,-24 130,4`} />
    </g>
    {/* aluminium frame edge */}
    <rect x={8} y={8} width={w - 16} height={h - 16} rx={18} fill="none" stroke="#c9ccd1" strokeWidth={16} />
    <rect x={16} y={16} width={w - 32} height={h - 32} rx={12} fill="none" stroke="#9fa4ab" strokeWidth={3} />
  </svg>
);

const NEVER = 1e9;
const mix = (a: Place, b: Place, k: number): Place => ({cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, s: a.s + (b.s - a.s) * k});
const tf = (p: Place) => `translate(${p.cx},${p.cy}) scale(${p.s}) translate(${-CX},${-CY})`;

const placeOf = (L: Layout, v: Shown, frame: number, fps: number): Place => {
  const home = v.side ? L.side : L.full;
  if (v.slot < 0 || frame < v.from + v.dur) return home;
  // shelving: spring from the active spot into its slot (a little overshoot = the "pop")
  const k = spring({frame: frame - (v.from + v.dur), fps, config: {damping: 13, stiffness: 140, mass: 0.7}});
  return mix(home, L.slot(v.slot), k);
};

/** Pen points come out in the visual's own board space; map them through its placement. */
const placedPen = (pen: PenRef, p: Place): PenRef => ({
  get pt() {
    return pen.pt;
  },
  set pt(v) {
    pen.pt = v ? {...v, x: p.cx + (v.x - CX) * p.s, y: p.cy + (v.y - CY) * p.s} : v;
  },
});

const Board: React.FC<ExplainerProps & {L: Layout}> = ({timeline, L}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const shown = React.useMemo(() => {
    if (!timeline) return [];
    const tl = L.shelf ? timeline : {...timeline, beats: timeline.beats.map((b) => ({...b, stay: false}))};
    return boardSchedule(tl, fps, durationInFrames);
  }, [timeline, fps, durationInFrames, L.shelf]);
  if (!timeline) return null;
  // a visual is on the board from its start until it is erased (end of its beat, or its phase if it 'stays')
  const current = shown.filter((v) => frame >= v.from && frame < (v.slot >= 0 ? v.end : v.from + v.dur));
  // slow push-in during each visual keeps the frame alive without distracting
  const v0 = current.find((v) => frame < v.from + v.dur) ?? current[0];
  const zoom = v0 ? interpolate(frame - v0.from, [0, v0.dur], [1, 1.035], {extrapolateRight: 'clamp'}) : 1;
  const pen: PenRef = {pt: null};
  const artWins = React.useMemo(() => artSchedule(timeline.beats, fps, durationInFrames), [timeline, fps, durationInFrames]);
  const art = timeline.art ?? {};
  const presWins = React.useMemo(() => presenterSchedule(timeline.beats, fps, durationInFrames), [timeline, fps, durationInFrames]);
  const pres = presWins.find((p) => frame >= p.from && frame < p.until);
  const overlays = React.useMemo(() => overlaySchedule(timeline.beats, fps, durationInFrames), [timeline, fps, durationInFrames]);
  // LIVE CAMERA (owner: "it feels dead"): every board scene slowly pushes in, punches in when a label/box lands, and whips in
  // from the side when the scene starts. Only in the paper look.
  const camera = (() => {
    if (!(L.portrait && timeline.look === 'smooth')) return null;
    const win = artWins.find((a) => frame >= a.from && frame < a.until);
    if (!win) return null;
    const t = frame - win.from;
    const push = 1 + 0.06 * Math.min(1, t / Math.max(1, win.until - win.from));
    let punch = 0;
    for (const o of overlays.filter((o) => o.from >= win.from && o.from < win.until)) {
      [...o.boxes, ...o.labels].forEach((sp, i) => {
        const at = o.from + startOf(o.words, sp.cue, i);
        if (frame >= at) punch += 0.045 * Math.exp(-(frame - at) / 7) * Math.min(1, (frame - at) / 2);
      });
    }
    const whip = 1 - easeOut(Math.min(1, t / 9));
    const dir = (win.from / 30) % 2 < 1 ? 1 : -1; // alternate whip direction per scene
    if (win.from === 0) return {scale: push + punch, x: Math.sin(frame / 37) * 5, y: Math.cos(frame / 43) * 4, blur: 0}; // frame 0 = thumbnail: no whip
    return {scale: push + punch, x: whip * 140 * dir + Math.sin(frame / 37) * 5, y: Math.cos(frame / 43) * 4, blur: whip * 6};
  })();
  const paper = L.portrait && timeline.look === 'smooth';
  // headline title changes and host pose changes, as frame-indexed schedules
  const sched = React.useMemo(() => {
    const titles: {at: number; title: string}[] = [];
    const host: {at: number; pose: HostPose | 'none'}[] = [];
    for (const b of timeline.beats) {
      const at = Math.round(b.start * fps);
      if (b.headline) titles.push({at, title: b.headline});
      if (b.host) host.push({at, pose: b.host});
    }
    return {titles, host};
  }, [timeline, fps]);
  const hl = timeline.headline;
  const tIdx = sched.titles.filter((x) => x.at <= frame).length - 1;
  const title = tIdx >= 0 ? sched.titles[tIdx].title : hl?.title ?? '';
  const prevTitle = tIdx > 0 ? sched.titles[tIdx - 1].title : tIdx === 0 ? hl?.title : undefined;
  const hIdx = sched.host.filter((x) => x.at <= frame).length - 1;
  const hostNow = hIdx >= 0 ? sched.host[hIdx] : null;
  const hostPrev = hIdx > 0 ? sched.host[hIdx - 1] : null;
  const firstShown = sched.host.find((x) => x.pose !== 'none');
  // host visibility 0→1, eased over 15 frames each way; the board makes room for him while he is on
  const visAt = (f: number) => {
    const i = sched.host.filter((x) => x.at <= f).length - 1;
    return i >= 0 && sched.host[i].pose !== 'none' ? 1 : 0;
  };
  const hostKHost = paper ? easeInOut([0, 3, 6, 9, 12, 15].reduce((a, d) => a + visAt(frame - d), 0) / 6) : 0;
  // the compact narrator also needs room: the board shifts right/shrinks while he stands in the corner
  const presEarly = presWins.find((p) => frame >= p.from && frame < p.until);
  const hostK = Math.max(hostKHost, paper ? compactness(presEarly, frame, fps) : 0);
  const pivot = {x: 510, y: 880};
  // paper look: the headline box takes the top, so the board sits a little lower and smaller
  // thumb layout (money v4, layout critic): no headline over the body scenes, so the board rises to fill the safe zone
  // between the top UI (y 240) and the caption band (y 1425–1515): board centre at y≈820, full scale.
  const thumb = hl?.thumb;
  const base = paper && thumb ? {dy: -60, s: 1} : paper && hl ? {dy: 55, s: 0.92} : {dy: 0, s: 1};
  const room = `translate(${pivot.x + 75 * hostK},${pivot.y + base.dy - 20 * hostK}) scale(${base.s * (1 - 0.18 * hostK)}) translate(${-pivot.x},${-pivot.y})`;
  // the final visual is never erased: a Short loops, and its last frame must not be a blank board
  const lastKey = shown[shown.length - 1]?.key;

  return (
    <StyleCtx.Provider value={timeline.look ?? 'classic'}>
    <PortraitCtx.Provider value={L.portrait}>
    <AbsoluteFill>
      {paper ? (art.paper === 'gen'
        ? <Img src={staticFile('frames/bg-paper-gen.png')} style={{position: 'absolute', inset: 0, width: L.w, height: L.h}} />
        : <PaperFrame />) : <BoardBackground w={L.w} h={L.h} />}
      <AbsoluteFill style={camera
        ? {transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`, transformOrigin: '50% 46%', filter: camera.blur > 0.4 ? `blur(${camera.blur}px)` : undefined}
        : {transform: `scale(${zoom})`, transformOrigin: '50% 45%'}}>
        <svg width={L.w} height={L.h} style={{position: 'absolute', inset: 0}}>
          <defs>
            <BoilFilter frame={frame} />
          </defs>
          <g transform={room}>
          <g transform={`translate(${L.OX},${L.OY}) scale(${L.S})`}>
            {/* living ink: drawings boil subtly like hand-animated whiteboard; the pen stays crisp */}
            <g filter={timeline.look === 'smooth' ? undefined : 'url(#boil)'}>
              {artWins.filter((a) => frame >= a.from && frame < a.until).map((a) => (
                <ArtWindowView key={a.key} win={a} frame={frame} pen={pen} last={a.until >= durationInFrames}
                  notBefore={art.host && firstShown ? firstShown.at + 50 : 0} />
              ))}
              {current.map((v) => {
                const p = placeOf(L, v, frame, fps);
                return (
                  <g key={v.key} transform={tf(p)}>
                    <BoardVisual id={v.key} visual={v.visual} t={frame - v.from} dur={v.dur} pen={placedPen(pen, p)} words={v.words}
                      eraseAt={v.key === lastKey ? NEVER : v.slot >= 0 ? v.end - v.from : undefined} />
                  </g>
                );
              })}
            </g>
            {/* labels and boxes sit on the scene, unfiltered (crisp text) */}
            {overlays.filter((o) => frame >= o.from && frame < o.until).map((o) => <OverlayView key={o.key} o={o} frame={frame} />)}
            {art.marker ? <MarkerPen pen={pen} frame={frame} /> : <PenCursor pen={pen} frame={frame} />}
          </g>
          </g>
        </svg>
      </AbsoluteFill>
      {paper && art.host && firstShown && hostK > 0 && hostNow && (
        <ArtHost t={frame - firstShown.at} frame={frame} x={185} ground={GROUND_Y} height={600}
          pose={hostNow.pose === 'none' ? (hostPrev && hostPrev.pose !== 'none' ? hostPrev.pose : 'worried') : hostNow.pose}
          prevPose={hostPrev && hostPrev.pose !== 'none' ? hostPrev.pose : undefined} poseT={frame - hostNow.at} opacity={hostK} />
      )}
      {paper && !art.host && firstShown && hostK > 0 && hostNow && (
        <svg width={L.w} height={L.h} style={{position: 'absolute', inset: 0}}>
          <Host t={frame - firstShown.at} frame={frame} x={180} y={GROUND_Y} scale={0.92}
            pose={hostNow.pose === 'none' ? (hostPrev?.pose === 'none' || !hostPrev ? 'worried' : hostPrev.pose) : hostNow.pose}
            prevPose={hostPrev && hostPrev.pose !== 'none' ? hostPrev.pose : undefined} poseT={frame - hostNow.at} opacity={hostK} />
        </svg>
      )}
      {pres && (
        <>
          <Presenter win={pres} frame={frame} fps={fps} mouth={timeline.mouth} />
          <TossMarker win={pres} frame={frame} />
        </>
      )}
      {paper && thumb && (() => {
        // the thumbnail header: complete on frame 0, through the hook; returns with the outro presenter so the
        // last frame matches the first (a Short loops)
        const hook = presWins[0]?.from === 0 ? presWins[0] : null;
        const outro = thumb.outro && presWins.length > 1 ? presWins[presWins.length - 1] : null;
        if (hook && frame < hook.until + 12) {
          const out = easeInOut(Math.max(0, Math.min(1, (frame - (hook.until - 10)) / 18)));
          return (
            <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-160 * out}px)`}}>
              <ThumbHeaderView spec={thumb} frame={frame} />
            </div>
          );
        }
        if (outro && frame >= outro.from) return <ThumbHeaderView spec={thumb} frame={frame} enterAt={outro.from + 6} />;
        return null;
      })()}
      {paper && hl && !thumb && (() => {
        // owner: no title sitting on top the whole video. hookOnly = it pops in the hook, then slides up and away
        const hookEnd = hl.hookOnly ? (presWins[0]?.from === 0 ? presWins[0].until : 0) : Infinity;
        if (frame >= hookEnd + 12) return null;
        const out = hookEnd === Infinity ? 0 : easeInOut(Math.max(0, Math.min(1, (frame - (hookEnd - 10)) / 18)));
        return (
          <div style={{position: 'absolute', inset: 0, opacity: 1 - out, transform: `translateY(${-160 * out}px)`}}>
            <HeadlineBox kicker={hl.kicker} title={title} frame={frame}
              changedAt={tIdx >= 0 ? sched.titles[tIdx].at : undefined} prevTitle={tIdx >= 0 ? prevTitle : undefined} />
          </div>
        );
      })()}
      <Captions beats={timeline.beats} {...L.captions}
        {...(paper && thumb ? {bottom: 405, fontSize: 64, maxWidth: 900, centerX: 510, maxWords: 4, maxChars: 20, keyWords: true}
          : paper ? {bottom: 360, fontSize: 66, maxWidth: 1040} : {})} />
      <Soundtrack timeline={timeline} shown={shown} fps={fps} />
      <ArtSfx wins={artWins} notBefore={art.host && firstShown ? firstShown.at + 50 : 0} />
    </AbsoluteFill>
    </PortraitCtx.Provider>
    </StyleCtx.Provider>
  );
};

/** Landscape 16:9 (legacy channel format). */
export const Whiteboard: React.FC<ExplainerProps> = (p) => <Board {...p} L={LANDSCAPE} />;
/** Vertical 9:16 Shorts: the channel format since 2026-10-10. */
export const WhiteboardVertical: React.FC<ExplainerProps> = (p) => <Board {...p} L={PORTRAIT} />;
