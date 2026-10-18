import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useLoader, useThree} from '@react-three/fiber';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {staticFile} from 'remotion';
import * as THREE from 'three';
import {MARK, MC, pillowSlab, Sparkle, U} from './glass';
import {Crystal} from './crystal';
import {Rig, viewQ} from './CrystalHero';

// NIVOR PROFILE PICTURE (2026-10-14): one still of the crystal N (outro v3 glass) floating in the defocused sky,
// centred and sized for a circle crop (X, LinkedIn, YouTube, TikTok, Instagram). No text, no ledge: reads at 40 px.

export const PFP_SIZE = 1600;

const Mark: React.FC<{rx: number; ry: number; blur: number; sun: number}> = ({rx, ry, blur, sun}) => {
  const env = useLoader(RGBELoader, staticFile('hdri/sky_4k.hdr'));
  env.mapping = THREE.EquirectangularReflectionMapping;
  if (!env.generateMipmaps) {
    env.generateMipmaps = true;
    env.minFilter = THREE.LinearMipmapLinearFilter;
    env.needsUpdate = true;
  }
  const studio = useLoader(RGBELoader, staticFile('hdri/studio_1k.hdr'));
  const {scene} = useThree();
  scene.background = env;
  scene.backgroundBlurriness = blur * 0.025;
  scene.environment = env;
  const geos = useMemo(() => MARK.map((m) => pillowSlab(m.pts, MC, U, 0.2, 0.1, 0.01)), []);
  return (
    <group position={[0, 0.3, 0]} rotation={[rx, ry, 0]}>
      {MARK.map((m, i) => (
        <mesh key={i} geometry={geos[i]}>
          <Crystal envMap={env} studioMap={studio} ior={1.75} dispersion={0.09} bounces={5} ghost={1.8} rim={1.3} sunAmt={sun} sunPow={600} blur={blur * 0.5} />
        </mesh>
      ))}
      <Sparkle position={[(182 - MC[0]) * U, -(12 - MC[1]) * U, 0.3]} p={0.9} size={0.5} rot={0.3} />
    </group>
  );
};

export const NivorPFP: React.FC<{u?: number; elev?: number; blur?: number; sun?: number; exp?: number; dist?: number; rx?: number; ry?: number}> = ({
  u = 0.25, elev = 30, blur = 3.5, sun = 30, exp = 0.95, dist = 6.2, rx = 0.05, ry = -0.2}) => {
  const q = useMemo(() => viewQ(u, elev), [u, elev]);
  return (
    <AbsoluteFill style={{background: '#2A5BB0'}}>
      <ThreeCanvas style={{filter: 'contrast(1.08) saturate(1.25)'}} width={PFP_SIZE} height={PFP_SIZE} camera={{fov: 30, near: 0.1, far: 200}}
        gl={{antialias: true, preserveDrawingBuffer: true}}
        onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp; }}>
        <Rig q={q} camH={0} camZ={dist}>
          <Mark rx={rx} ry={ry} blur={blur} sun={sun} />
        </Rig>
      </ThreeCanvas>
      {/* soft vignette keeps the edge of the circle crop calm */}
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 52%, rgba(4,16,48,0.30) 100%)'}} />
    </AbsoluteFill>
  );
};
