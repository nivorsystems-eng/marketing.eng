import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, random, spring, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useLoader, useThree} from '@react-three/fiber';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import * as THREE from 'three';
import {MARK, MC, roundedSlab, Sparkle, U} from './glass';
import {Crystal} from './crystal';
import {alive} from '../launch/motion';
import {MONO, SANS} from '../launch/kit';

// NIVOR OUTRO: the brand end-card alone, built on CRYSTAL v2 (ray-traced glass in a real photographed sky).
// One continuous object: a single water drop falls in, lands, and the four crystal pieces burst out of THAT drop and
// lock into the N. No 2D blob → 3D cut.
// Render: TMPDIR=$PWD/.render-tmp npx remotion render NivorOutro out/intro/NivorOutro.mp4 --gl=swangle --concurrency=1
// Sky: Poly Haven "kloofendal_48d_partly_cloudy_puresky" (CC0), public/hdri/sky_4k.hdr.

export const OUTRO_FRAMES = 150;
const FPS = 30;
const T = {land: 10, split: 18, home: 24, click: 48, word: 58, tag: 68, cta: 80};
const NY = 0.35; // where the N sits (camera-local)
const CAMZ = 8.6;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, x: number, y: number, e?: (t: number) => number) => interpolate(f, [a, b], [x, y], {...clamp, easing: e});
const sp = (f: number, at: number, c: {damping: number; stiffness: number; mass?: number}) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: c}));
const easeIn = (t: number) => t * t * t;

// view into the sky photo: yaw/pitch in degrees (equirect u of the view centre, elevation)
let VIEW = {u: 0.25, elev: 35}; // deep blue with big soft clouds; sun out of frame to the right
const viewEuler = (u: number, elev: number) => {
  const th = (u - 0.5) * Math.PI * 2; // three's equirect: u = atan(z, x) / 2π + 0.5
  return new THREE.Euler((elev * Math.PI) / 180, Math.atan2(-Math.cos(th), -Math.sin(th)), 0, 'YXZ');
};

/** Places the camera AND everything in camera-local space, so the subject sits in front of the chosen part of the sky. */
const Rig: React.FC<{f: number; children: React.ReactNode}> = ({f, children}) => {
  const {camera} = useThree();
  const e = viewEuler(VIEW.u + 0.004 * Math.sin(f / 50), VIEW.elev + lin(f, 0, OUTRO_FRAMES, 1.5, -0.5));
  const q = new THREE.Quaternion().setFromEuler(e);
  const z = CAMZ - 0.55 * lin(f, 0, OUTRO_FRAMES, 0, 1, (t) => 1 - (1 - t) ** 2);
  camera.position.set(0, 0, z).applyQuaternion(q);
  camera.quaternion.copy(q);
  camera.updateMatrixWorld();
  return <group quaternion={q}>{children}</group>;
};

const Sky: React.FC = () => {
  const tex = useLoader(RGBELoader, staticFile('hdri/sky_4k.hdr'));
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const {scene} = useThree();
  scene.background = tex;
  scene.backgroundIntensity = 1;
  return null;
};

const Scene: React.FC<{f: number; ghost: number; rim: number; sun: number}> = ({f, ghost, rim, sun}) => {
  const env = useLoader(RGBELoader, staticFile('hdri/sky_4k.hdr'));
  env.mapping = THREE.EquirectangularReflectionMapping;
  if (!env.generateMipmaps) { // blurred levels for the curvature-aware lookups in Crystal
    env.generateMipmaps = true;
    env.minFilter = THREE.LinearMipmapLinearFilter;
    env.needsUpdate = true;
  }
  const studio = useLoader(RGBELoader, staticFile('hdri/studio_1k.hdr'));
  const geos = useMemo(() => MARK.map((m) => roundedSlab(m.pts, MC, U, 0.5, 0.1)), []);
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 64, 48), []);

  // ---- the drop: falls in (stretched), lands with a squash, then the pieces burst out of it
  const fall = lin(f, 0, T.land, 0.35, 1, easeIn); // frame 0 = the drop already in shot, falling
  const dy = NY + 2.2 * (1 - fall);
  const land = f - T.land;
  const wob = land < 0 ? 0 : Math.sin(land * 0.9) * Math.exp(-land / 5);
  const stretch = land < 0 ? 0.18 * fall : 0;
  const dropS = 0.5 * lin(f, T.split - 1, T.split + 6, 1, 0, easeIn);

  // ---- the N
  const settle = sp(f, T.click, {damping: 12, stiffness: 70});
  const rx = interpolate(settle, [0, 1], [0.32, 0.14]) + 0.05 * Math.sin(f / 26);
  const ry = interpolate(settle, [0, 1], [-0.55, -0.2]) + 0.12 * Math.sin(f / 33 + 0.6); // keeps turning: the refraction lives
  const sweep = lin(f, T.click - 2, T.click + 22, -3.2, 3.2);
  const sweepAmt = f >= T.click - 2 && f <= T.click + 24 ? 1.6 : 0;

  return (
    <Rig f={f}>
      {dropS > 0.001 && (
        <mesh geometry={sphere} position={[0, dy, 0.3]} scale={[dropS * (1 - stretch + 0.16 * wob), dropS * (1 + stretch * 1.6 - 0.16 * wob), dropS]}>
          <Crystal envMap={env} studioMap={studio} ior={1.33} dispersion={0.02} bounces={3} ghost={ghost} rim={rim * 0.6} sunAmt={sun} />
        </mesh>
      )}
      {f >= T.split && (
        <group position={[0, NY, 0]} rotation={[rx, ry, 0.04]} scale={0.95}>
          {MARK.map((m, i) => {
            const out = sp(f, T.split + i, {damping: 11, stiffness: 140});
            const home = sp(f, T.home + i * 3, {damping: 19, stiffness: 68, mass: 1.1});
            const seat = interpolate(f, [T.click - 3, T.click], [1, 0], clamp);
            const over = f >= T.click ? 0.02 * Math.sin((f - T.click) * 1.1) * Math.exp(-(f - T.click) / 2.6) : 0;
            const d = 0.5 * out * (1 - home) + 0.05 * home * seat;
            const spin = (1 - home) * out;
            return (
              <mesh key={i} geometry={geos[i]} position={[m.out[0] * d * (1 + over), -m.out[1] * d, 0.3 * spin]} scale={0.35 + 0.65 * out}
                rotation={[0.9 * spin * (i % 2 ? 1 : -1), 1.0 * spin, 0.6 * spin * (i < 2 ? 1 : -1)]}>
                <Crystal envMap={env} studioMap={studio} ior={1.85} dispersion={0.06} bounces={5} ghost={ghost} rim={rim} sunAmt={sun} sweep={sweep} sweepAmt={sweepAmt} />
              </mesh>
            );
          })}
          {[[182, 12, 0], [58, 10, 3], [10, 166, 6], [180, 138, 9]].map(([x, gy, dd], k) => {
            const t = f - T.click - dd;
            const p = t < 0 ? 0 : Math.sin(Math.min(Math.PI, (t / 14) * Math.PI)) * (k === 0 ? 1.3 : 1);
            return <Sparkle key={k} position={[(x - MC[0]) * U, -(gy - MC[1]) * U, 0.4]} p={p} size={0.55} rot={0.2 + k * 0.4} />;
          })}
        </group>
      )}
      {/* a few small water beads drifting up; the lock pushes them out */}
      {Array.from({length: 7}, (_, k) => {
        const r1 = random(`ob1${k}`), r2 = random(`ob2${k}`), r3 = random(`ob3${k}`);
        const t = f / FPS;
        const y = -3.4 + ((t * (0.12 + r2 * 0.2) + r1 * 6.8) % 6.8);
        const x = (r3 - 0.5) * 2.6 + Math.sin(t * (0.9 + r2) + k) * 0.05;
        const kick = f < T.click ? 0 : (1 - Math.exp(-(f - T.click) / 6)) * 0.4;
        const dd = Math.hypot(x, y - NY) || 1;
        return (
          <mesh key={k} geometry={sphere} position={[x + (x / dd) * kick, y + ((y - NY) / dd) * kick, -0.8 + r1 * 1.2]} scale={0.035 + r2 * 0.07}>
            <Crystal envMap={env} ior={1.33} dispersion={0.02} bounces={2} />
          </mesh>
        );
      })}
    </Rig>
  );
};

export const NivorOutro: React.FC<{u?: number; elev?: number; tm?: string; exp?: number; ghost?: number; rim?: number; sun?: number}> = ({u, elev, tm = 'aces', exp = 0.9, ghost = 1.5, rim = 0.6, sun = 14}) => {
  const f = useCurrentFrame();
  if (u !== undefined) VIEW = {u, elev: elev ?? VIEW.elev};
  return (
    <AbsoluteFill style={{background: '#1F4C9A'}}>
      <ThreeCanvas style={{filter: 'contrast(1.1) saturate(1.3)'}} width={1080} height={1920} camera={{fov: 34, near: 0.1, far: 100}} gl={{antialias: true, preserveDrawingBuffer: true}}
        onCreated={({gl}) => { gl.toneMapping = tm === 'agx' ? THREE.AgXToneMapping : tm === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp; }}>
        <Sky />
        <Scene f={f} ghost={ghost} rim={rim} sun={sun} />
      </ThreeCanvas>
      {/* photo grade + a soft deepening of the sky under the wordmark */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(8,28,80,0.18) 0%, rgba(8,28,80,0) 22%, rgba(8,28,80,0) 55%, rgba(8,28,80,0.42) 100%)'}} />
      <div style={{position: 'absolute', left: 0, width: 1080, top: 1300, textAlign: 'center', transform: alive(f, 'wm', 0.25),
        textShadow: '0 2px 24px rgba(5,20,60,0.45)'}}>
        {([[T.word, 'NIVOR', {fontFamily: SANS, fontWeight: 700, fontSize: 92, letterSpacing: '0.46em', textIndent: '0.46em', color: '#FFFFFF'}],
          [T.tag, 'LAUNCH FILMS FOR SAAS', {marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 25, letterSpacing: '0.42em', textIndent: '0.42em', color: 'rgba(255,255,255,0.86)'}],
          [T.cta, 'nivor.technology', {marginTop: 40, fontFamily: SANS, fontWeight: 500, fontSize: 36, color: '#FFFFFF'}]] as const).map(([at, s, st]) => {
          const p = sp(f, at, {damping: 26, stiffness: 70});
          return <div key={s} style={{...(st as React.CSSProperties), opacity: p, transform: `translateY(${(1 - p) * 18}px)`, filter: `blur(${(1 - p) * 5}px)`}}>{s}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};
