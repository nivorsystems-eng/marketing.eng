import React from 'react';
import {Composition} from 'remotion';
import {BANANA_FRAMES, BananaSkit} from './skits/BananaSkit';
import {PoseSheet} from './skits/PoseSheet';
import {DoodleSheet} from './skits/DoodleSheet';
import {calculateExplainerMetadata, Explainer, FPS, type ExplainerProps} from './explainer/Explainer';
import {Whiteboard} from './explainer/Whiteboard';

export const Root: React.FC = () => (
  <>
    <Composition id="BananaSkit" component={BananaSkit} durationInFrames={BANANA_FRAMES} fps={30} width={1920} height={1080} />
    {/* MAIN FORMAT: full-screen whiteboard, marker writes everything on (no narrator on screen) */}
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
    {/* earlier format: stickman narrator in a study room — data comes from public/content/<slug>/timeline.json */}
    <Composition
      id="Explainer"
      component={Explainer}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{slug: 'spotlight-effect'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* static reference sheet of every library pose — handy when tuning the rig */}
    <Composition id="PoseSheet" component={PoseSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* every board doodle on one sheet: check new drawings before training uses them */}
    <Composition id="DoodleSheet" component={DoodleSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
  </>
);
