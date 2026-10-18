import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Bubbles, CrystalN, glassRenderer, SkyPlane, skyY, StudioSky} from './glass';

// GLASS LAB: the finale N on the Glass Formula v1, used to judge the look before it goes into films.
// CrystalN + Bubbles live in glass.tsx (single source of truth).
export const GLASSLAB_FRAMES = 90;
const FPS = 30;
const CLICK = 40;
const NY = 0.3;
const CAMZ = 8.2;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const GlassLab: React.FC = () => {
  const f = useCurrentFrame();
  const sweep = f >= CLICK ? interpolate(f, [CLICK, CLICK + 26], [-7, 7], clamp) : undefined;
  return (
    <AbsoluteFill style={{background: '#9CC0F5'}}>
      <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0, CAMZ], fov: 30}} gl={{antialias: true, preserveDrawingBuffer: true}} onCreated={glassRenderer}>
        <SkyPlane t={f / FPS + 6} swirl={interpolate(f, [0, CLICK], [0.8, 2.4], clamp)} r2={f >= CLICK ? (f - CLICK) / FPS : -1} cy={skyY(NY, CAMZ)} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[-3.2, 5.5, 3]} intensity={1.8} />
        <CrystalN f={f} click={CLICK} from={8} y={NY} />
        <Bubbles f={f} kickAt={CLICK} cy={NY} />
        <StudioSky sweep={sweep} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
