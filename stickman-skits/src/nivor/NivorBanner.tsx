import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {MONO, SANS} from '../launch/kit';
import {ThreeCanvas} from '@remotion/three';
import {useLoader, useThree} from '@react-three/fiber';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import * as THREE from 'three';
import {viewQ} from './CrystalHero';

// NIVOR SOCIAL BANNERS (2026-10-14): only the defocused sky the crystal N lives in (same HDRI, blur, grade and camera
// direction as NivorPFP / the outro), no words, no logo: the profile picture is what stands out on top of it.
// Sizes are 2x the platform spec: X 1500x500, LinkedIn company 1128x191, LinkedIn personal 1584x396.
export const BANNERS = {BannerX: [3000, 1000], BannerLinkedIn: [2256, 382], BannerLinkedInPersonal: [3168, 792]} as const;

const Sky: React.FC<{u: number; elev: number; blur: number}> = ({u, elev, blur}) => {
  const env = useLoader(RGBELoader, staticFile('hdri/sky_4k.hdr'));
  env.mapping = THREE.EquirectangularReflectionMapping;
  const {scene, camera} = useThree();
  scene.background = env;
  scene.backgroundBlurriness = blur * 0.025;
  camera.position.set(0, 0, 0);
  camera.quaternion.copy(viewQ(u, elev));
  camera.updateMatrixWorld();
  return null;
};

export const NivorBanner: React.FC<{w: number; h: number; u?: number; elev?: number; blur?: number; exp?: number}> = ({w, h, u = 0.25, elev = 30, blur = 3.5, exp = 0.95}) => (
  <AbsoluteFill style={{background: '#2A5BB0'}}>
    <ThreeCanvas style={{filter: 'contrast(1.08) saturate(1.25)'}} width={w} height={h} camera={{fov: 30, near: 0.1, far: 200}}
      gl={{antialias: true, preserveDrawingBuffer: true}}
      onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp; }}>
      <Sky u={u} elev={elev} blur={blur} />
    </ThreeCanvas>
    {/* the same soft edge falloff as the profile picture */}
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 120% at 50% 50%, rgba(0,0,0,0) 55%, rgba(4,16,48,0.22) 100%)'}} />
  </AbsoluteFill>
);

/** campaign banner: the rendered sky + ONE line on the right half (the profile picture owns the left), vertically centred
 *  so phone crops keep it. Rotate per campaign: social/assets in nivor-ops. */
export const BannerCampaign: React.FC<{bg: string; w: number; h: number; line: string; pill?: string}> = ({bg, w, h, line, pill}) => {
  const k = h / 1000; // type scales with banner height (X 2x = 1000)
  const narrow = w / h > 4; // LinkedIn company strip
  const size = narrow ? 300 * k : 92 * k * 1.0;
  return (
    <AbsoluteFill>
      <Img src={staticFile(bg)} style={{width: w, height: h}} />
      <div style={{position: 'absolute', right: w * 0.08, top: 0, height: h, display: 'flex', flexDirection: narrow ? 'row' : 'column',
        alignItems: narrow ? 'center' : 'flex-end', justifyContent: 'center', gap: narrow ? 40 * k * 3 : 34 * k}}>
        <div style={{fontFamily: SANS, fontWeight: 600, fontSize: size, color: '#FFFFFF', letterSpacing: '-0.01em', textShadow: `0 ${4 * k}px ${40 * k}px rgba(5,20,60,0.45)`}}>
          {line}
        </div>
        {pill && (
          <div style={{padding: narrow ? `${30 * k}px ${70 * k}px` : `${18 * k}px ${40 * k}px`, borderRadius: 999, fontFamily: MONO, fontWeight: 700,
            fontSize: narrow ? 110 * k : 30 * k, letterSpacing: '0.18em', color: '#FFFFFF', background: 'rgba(255,255,255,0.16)',
            border: `${2 * k}px solid rgba(255,255,255,0.75)`, boxShadow: `0 ${18 * k}px ${48 * k}px rgba(5,20,60,0.25), inset 0 1px 0 rgba(255,255,255,0.9)`,
            backdropFilter: 'blur(16px)', whiteSpace: 'nowrap'}}>
            {pill}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
