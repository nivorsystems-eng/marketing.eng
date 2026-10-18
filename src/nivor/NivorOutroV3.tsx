import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, random, spring, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {RoundedBox} from '@react-three/drei';
import {useLoader, useThree} from '@react-three/fiber';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import * as THREE from 'three';
import {MARK, MC, pillowSlab, Sparkle, U} from './glass';
import {Crystal, CRYSTAL_Q} from './crystal';
import {caustFrag, Rig, shadowFrag, SUN, useStone, uvVert, viewQ} from './CrystalHero';
import {alive} from '../launch/motion';
import {MONO, SANS} from '../launch/kit';

// NIVOR OUTRO v3: the NivorOutro motion (one drop falls → lands → the four pieces burst out of it → lock into the N)
// restaged in the CRYSTAL v3 look (CrystalHero): defocused real sky, thick pillowSlab glass, sunlit travertine ledge,
// contact shadow + rainbow caustic. The drop lands ON the ledge; the N touches down at the click.
// Sound: scripts/sfx_tumbler_premium.py outro-v3 (Tesla-door thunk on the touchdown). Long render → split halves, muted,
// then muxed with the wav: .render-tmp/outro-v3/run.sh

export const OUTRO_V3_FRAMES = 150;
const FPS = 30;
const T = {land: 10, split: 18, home: 24, click: 48, word: 58, tag: 68, cta: 80};
const TOP = -0.95; // ledge top
const NY = TOP + 0.87; // N centre when standing on the ledge
const DROP_R = 0.5;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, x: number, y: number, e?: (t: number) => number) => interpolate(f, [a, b], [x, y], {...clamp, easing: e});
const sp = (f: number, at: number, c: {damping: number; stiffness: number; mass?: number}) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: c}));
const easeIn = (t: number) => t * t * t;

/** render-speed settings (all optional; defaults = the full-quality look) */
export type RenderQ = {dpr?: number; aa?: boolean; maxBounces?: number; ss?: boolean; disp?: boolean; env?: '4k' | '2k'};

const Set: React.FC<{f: number; q: THREE.Quaternion; blur: number; sun: number; envFile: string}> = ({f, q, blur, sun, envFile}) => {
  const env = useLoader(RGBELoader, staticFile(envFile));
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
  const stone = useStone(env);
  const geos = useMemo(() => MARK.map((m) => pillowSlab(m.pts, MC, U, 0.2, 0.1, 0.01)), []);
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 64, 48), []);
  const caust = useMemo(() => new THREE.ShaderMaterial({vertexShader: uvVert, fragmentShader: caustFrag, uniforms: {amt: {value: 0}},
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), []);
  const shadow = useMemo(() => new THREE.ShaderMaterial({vertexShader: uvVert, fragmentShader: shadowFrag, uniforms: {amt: {value: 0}},
    transparent: true, depthWrite: false}), []);
  const dropShadow = useMemo(() => shadow.clone(), [shadow]);

  const sL = SUN.clone().applyQuaternion(q.clone().invert());
  const throwAng = Math.atan2(-sL.z, -sL.x);
  const t = f / FPS;

  // ---- the drop: falls in stretched, lands on the ledge with a squash, then the pieces burst out of it
  const fall = lin(f, 0, T.land, 0.3, 1, easeIn);
  const land = f - T.land;
  const wob = land < 0 ? 0 : Math.sin(land * 0.9) * Math.exp(-land / 5);
  const stretch = land < 0 ? 0.18 * fall : 0;
  const dropS = DROP_R * lin(f, T.split - 1, T.split + 6, 1, 0, easeIn);
  const sy = dropS * (1 + stretch * 1.6 - 0.22 * wob);
  const dy = TOP + sy + 2.6 * (1 - fall); // bottom of the drop meets the ledge top at landing
  dropShadow.uniforms.amt.value = 0.3 * fall * fall * (dropS / DROP_R);

  // ---- the N: rises out of the drop, assembles in the air, touches down on the ledge at the click
  const rise = sp(f, T.split, {damping: 16, stiffness: 90});
  const hover = 0.22 * lin(f, T.home, T.click, 1, 0, easeIn);
  const bump = f >= T.click ? -0.025 * Math.sin((f - T.click) * 0.9) * Math.exp(-(f - T.click) / 3) : 0;
  const gy = interpolate(rise, [0, 1], [TOP + DROP_R, NY]) + hover + bump;
  const settle = sp(f, T.click - 6, {damping: 14, stiffness: 60});
  const rx = interpolate(settle, [0, 1], [0.28, 0]);
  const ry = interpolate(settle, [0, 1], [-0.6, -0.16]) + 0.06 * Math.sin(t * 0.5); // keeps turning: the refraction lives
  const sweep = lin(f, T.click - 2, T.click + 22, -3.2, 3.2);
  const sweepAmt = f >= T.click - 2 && f <= T.click + 24 ? 1.6 : 0;
  const lock = sp(f, T.click, {damping: 20, stiffness: 50});
  shadow.uniforms.amt.value = 0.32 * Math.max(lock, 0.35 * lin(f, T.home, T.click, 0, 1));
  caust.uniforms.amt.value = lock * (0.94 + 0.06 * Math.sin(t * 2.3));

  return (
    <>
      <directionalLight position={sL.clone().multiplyScalar(10).toArray()} intensity={2.6} color="#FFE6C4" />
      <directionalLight position={[-2, 1.5, 8]} intensity={1.6} color="#FFF1DE" />
      <RoundedBox args={[9, 2, 3.2]} radius={0.06} smoothness={6} position={[0.6, TOP - 1, -0.3]} material={stone} />
      <mesh position={[0, TOP + 0.002, 0.05]} rotation={[-Math.PI / 2, 0, 0]} material={shadow}>
        <planeGeometry args={[2.6, 1.3]} />
      </mesh>
      {dropS > 0.001 && (
        <mesh position={[0, TOP + 0.003, 0.3]} rotation={[-Math.PI / 2, 0, 0]} material={dropShadow} scale={0.55 + 0.25 * wob}>
          <planeGeometry args={[1.6, 1.0]} />
        </mesh>
      )}
      <group position={[0, TOP + 0.004, 0.05]} rotation={[0, throwAng, 0]}>
        <mesh position={[1.3, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={caust} scale={[0.4 + 0.6 * lock, 1, 1]}>
          <planeGeometry args={[3.2, 1.2]} />
        </mesh>
      </group>
      {dropS > 0.001 && (
        <mesh geometry={sphere} position={[0, dy, 0.3]} scale={[dropS * (1 - stretch + 0.22 * wob), sy, dropS * (1 + 0.1 * wob)]}>
          <Crystal envMap={env} studioMap={studio} ior={1.33} dispersion={0.03} bounces={3} ghost={1.8} rim={0.8} sunAmt={sun} sunPow={600} blur={blur * 0.5} />
        </mesh>
      )}
      {f >= T.split && (
        <group position={[0, gy, 0]} rotation={[rx, ry, 0]}>
          {MARK.map((m, i) => {
            const out = sp(f, T.split + i, {damping: 11, stiffness: 140});
            const home = sp(f, T.home + i * 3, {damping: 19, stiffness: 68, mass: 1.1});
            const seat = interpolate(f, [T.click - 3, T.click], [1, 0], clamp);
            const over = f >= T.click ? 0.02 * Math.sin((f - T.click) * 1.1) * Math.exp(-(f - T.click) / 2.6) : 0;
            const d = 0.38 * out * (1 - home) + 0.05 * home * seat;
            const spin = (1 - home) * out;
            return (
              <mesh key={i} geometry={geos[i]} position={[m.out[0] * d * (1 + over), -m.out[1] * d, 0.3 * spin]} scale={0.35 + 0.65 * out}
                rotation={[0.9 * spin * (i % 2 ? 1 : -1), 1.0 * spin, 0.6 * spin * (i < 2 ? 1 : -1)]}>
                <Crystal envMap={env} studioMap={studio} ior={1.75} dispersion={0.09} bounces={5} ghost={1.8} rim={1.3} sunAmt={sun} sunPow={600}
                  blur={blur * 0.5} sweep={sweep} sweepAmt={sweepAmt} />
              </mesh>
            );
          })}
          {[[182, 12, 0], [58, 10, 3], [10, 166, 6], [180, 138, 9]].map(([x, yy, dd], k) => {
            const tt = f - T.click - dd;
            const burst = tt < 0 ? 0 : Math.sin(Math.min(Math.PI, (tt / 14) * Math.PI)) * (k === 0 ? 1.3 : 1);
            const idle = k === 0 && tt > 7 ? 0.9 * (0.85 + 0.15 * Math.sin(t * 3)) : 0; // the hero glint stays, breathing
            return <Sparkle key={k} position={[(x - MC[0]) * U, -(yy - MC[1]) * U, 0.3]} p={Math.max(burst, idle)} size={0.5} rot={0.3 + k * 0.4} />;
          })}
        </group>
      )}
      {/* small water beads drifting up past the ledge; the lock pushes them out */}
      {Array.from({length: 7}, (_, k) => {
        const r1 = random(`ob1${k}`), r2 = random(`ob2${k}`), r3 = random(`ob3${k}`);
        const y = -0.6 + ((t * (0.12 + r2 * 0.2) + r1 * 5) % 5);
        const x = (r3 - 0.5) * 3.2 + Math.sin(t * (0.9 + r2) + k) * 0.05;
        const kick = f < T.click ? 0 : (1 - Math.exp(-(f - T.click) / 6)) * 0.4;
        const dd = Math.hypot(x, y - NY) || 1;
        return (
          <mesh key={k} geometry={sphere} position={[x + (x / dd) * kick, y + ((y - NY) / dd) * kick, -0.6 + r1 * 1.2]} scale={0.035 + r2 * 0.07}>
            <Crystal envMap={env} ior={1.33} dispersion={0.02} bounces={2} blur={blur * 0.5} />
          </mesh>
        );
      })}
    </>
  );
};

export const NivorOutroV3: React.FC<{u?: number; elev?: number; blur?: number; sun?: number; exp?: number; rq?: RenderQ}> = ({u = 0.25, elev = 30, blur = 3.5, sun = 30, exp = 0.95, rq = {}}) => {
  const f = useCurrentFrame();
  CRYSTAL_Q.maxBounces = rq.maxBounces ?? 6;
  CRYSTAL_Q.ss = rq.ss ?? true;
  CRYSTAL_Q.disp = rq.disp ?? true;
  const q = useMemo(() => viewQ(u + 0.004 * Math.sin(f / 50), elev + lin(f, 0, OUTRO_V3_FRAMES, 1.2, -0.4)), [u, elev, f]);
  const camZ = 8.6 - 0.6 * lin(f, 0, OUTRO_V3_FRAMES, 0, 1, (x) => 1 - (1 - x) ** 2); // slow push-in
  return (
    <AbsoluteFill style={{background: '#2A5BB0'}}>
      <ThreeCanvas style={{filter: 'contrast(1.08) saturate(1.25)'}} width={1080} height={1920} camera={{fov: 30, near: 0.1, far: 200}}
        gl={{antialias: rq.aa ?? true, preserveDrawingBuffer: true}} dpr={rq.dpr ?? 1}
        onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp; }}>
        <Rig q={q} camH={1.1} camZ={camZ}>
          <Set f={f} q={q} blur={blur} sun={sun} envFile={rq.env === '2k' ? 'hdri/sky_2k.hdr' : 'hdri/sky_4k.hdr'} />
        </Rig>
      </ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 65% at 50% 45%, rgba(0,0,0,0) 55%, rgba(4,16,48,0.28) 100%)'}} />
      <Audio src={staticFile('sfx/nivor-outro-v3.wav')} />
      {/* wordmark sits in the open sky above the N */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(8,28,80,0.30) 0%, rgba(8,28,80,0) 30%)'}} />
      <div style={{position: 'absolute', left: 0, width: 1080, top: 250, textAlign: 'center', transform: alive(f, 'wm', 0.25),
        textShadow: '0 2px 24px rgba(5,20,60,0.5)'}}>
        {([[T.word, 'NIVOR', {fontFamily: SANS, fontWeight: 700, fontSize: 92, letterSpacing: '0.46em', textIndent: '0.46em', color: '#FFFFFF'}],
          [T.tag, 'LAUNCH FILMS FOR SAAS', {marginTop: 26, fontFamily: MONO, fontWeight: 700, fontSize: 25, letterSpacing: '0.42em', textIndent: '0.42em', color: 'rgba(255,255,255,0.9)'}],
          [T.cta, 'nivor.technology', {marginTop: 40, fontFamily: SANS, fontWeight: 500, fontSize: 36, color: '#FFFFFF'}]] as const).map(([at, s, st]) => {
          const p = sp(f, at, {damping: 26, stiffness: 70});
          return <div key={s} style={{...(st as React.CSSProperties), opacity: p, transform: `translateY(${(1 - p) * 18}px)`, filter: `blur(${(1 - p) * 5}px)`}}>{s}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};
