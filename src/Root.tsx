import React from 'react';
import {Composition} from 'remotion';
import {DoodleSheet} from './skits/DoodleSheet';
import {VisualPreview} from './skits/VisualPreview';
import {STYLE_COMPARE_FRAMES, StyleCompare} from './skits/StyleCompare';
import {PaperArt} from './explainer/PaperFrame';
import {TinkerSheet} from './skits/TinkerSheet';
import {TinkerTest} from './skits/TinkerTest';
import {MotionTest} from './skits/MotionTest';
import {calculateExplainerMetadata, FPS, type ExplainerProps} from './explainer/Explainer';
import {Whiteboard, WhiteboardVertical} from './explainer/Whiteboard';
import {MoneyShort} from './explainer/MoneyShort';
import {LaunchFilm} from './launch/LaunchFilm';
import {ELEMENTS} from './nivora/Elements';
import {NivoraTenK} from './nivora/TenK';

export const Root: React.FC = () => (
  <>
    {/* Nivora entertainment #1: What $10K a month actually looks like */}
    <Composition id="NivoraTenK" component={NivoraTenK} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'nivora-10k'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* Nivora template-pack elements (1080x1920, chroma green or transparent) */}
    {Object.entries(ELEMENTS).map(([id, e]) => (
      <Composition key={id} id={`NV-${id}`} component={e.component} durationInFrames={e.frames} fps={30} width={1080} height={1920}
        defaultProps={{variant: e.variants[0], bg: 'green' as const}} />
    ))}
    {/* SaaS launch-film Short (kit/BLUEPRINT-MAX.md, 2026-10-12) */}
    <Composition id="LaunchFilm" component={LaunchFilm} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'launch-ai'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* Stick man, Hormozi-style money Shorts (owner, 2026-10-11): the Tinkerer on screen the whole video */}
    <Composition
      id="MoneyShort"
      component={MoneyShort}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{slug: 'm100-hormozi'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* MAIN FORMAT (2026-10-10): vertical 9:16 Shorts whiteboard */}
    <Composition
      id="WhiteboardVertical"
      component={WhiteboardVertical}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{slug: 'arrival-fallacy'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* legacy landscape 16:9 whiteboard (same engine) */}
    <Composition
      id="Whiteboard"
      component={Whiteboard}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{slug: 'arrival-fallacy'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* Retired 2026-10-10 (owner: no stick figures): BananaSkit, Explainer (stickman narrator), PoseSheet.
        Their source stays in git history and src/skits, src/explainer/Narrator.tsx; they are no longer renderable. */}
    {/* every board doodle on one sheet: check new drawings before training uses them */}
    <Composition id="DoodleSheet" component={DoodleSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* source of public/frames/paper-9x16.png (static paper frame; rendered once, then used as an image) */}
    <Composition id="PaperStill" component={PaperArt} durationInFrames={1} fps={30} width={1080} height={1920} />
    {/* A/B test style B: annotated motion (one scene of The Memory Gap) */}
    <Composition id="MotionTest" component={MotionTest} durationInFrames={Math.round(30 * 9.55)} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: '_motion-test'} as ExplainerProps}
      calculateMetadata={async (o) => ({...(await calculateExplainerMetadata(o)), durationInFrames: Math.round(30 * 9.55)})} />
    {/* go/no-go test: the Tinkerer talks to camera, turns, and draws with his own hand */}
    <Composition id="TinkerTest" component={TinkerTest} durationInFrames={FPS * 15} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: '_tinker-test'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* model sheet of the code-drawn Tinkerer host next to the generated reference poses */}
    <Composition id="TinkerSheet" component={TinkerSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* look test: current marker style vs 'smooth', side by side (vertical panes) */}
    <Composition id="StyleCompare" component={StyleCompare} durationInFrames={STYLE_COMPARE_FRAMES} fps={30} width={2160} height={1920} />
    {/* one board visual over time, for testing new visual types without narration */}
    <Composition id="VisualPreview" component={VisualPreview} durationInFrames={600} fps={30} width={1920} height={1080}
      defaultProps={{visual: {type: 'title', text: 'PREVIEW'}} as any} />
  </>
);
