import React, {useMemo} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {RoundedBox} from '@react-three/drei';
import {useLoader, useThree} from '@react-three/fiber';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import * as THREE from 'three';
import {MARK, MC, pillowSlab, Sparkle, U} from './glass';
import {Crystal} from './crystal';

// CRYSTAL v3 LOOK-DEV (2026-10-13): the Human Passport standard (owner reference, ~/nivor-ops/Screenshot …12.02.34 AM.png).
// What makes those images premium, and how each is reproduced here:
//  1. a REAL photographed sky, out of focus (camera depth of field) → scene.backgroundBlurriness + Crystal `blur`
//     (what the glass refracts is that same soft world; only the sun glints stay razor sharp = the "pop")
//  2. THICK crystal with deep rounded bevels, no sharp corner anywhere → pillowSlab
//  3. grounded: it rests on a sunlit travertine ledge, with a soft contact shadow and the rainbow caustic it throws
//  4. one warm sun, consistent everywhere (sky photo, glints, ledge light, caustic direction)
// Still: npx remotion still CrystalHero ~/badads/crystal-v3-lookdev/x.png --gl=swangle --frame=0 --scale=0.5

export const HERO_FRAMES = 90;
export const SUN = new THREE.Vector3(0.538, 0.712, 0.45).normalize(); // the sun in sky_4k.hdr (same as Crystal's sunDir)

export const viewQ = (u: number, elev: number) => {
  const th = (u - 0.5) * Math.PI * 2;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler((elev * Math.PI) / 180, Math.atan2(-Math.cos(th), -Math.sin(th)), 0, 'YXZ'));
};

/** camera sits up and back from the ledge and looks slightly down at the crystal; the whole set is rotated into the sky */
export const Rig: React.FC<{q: THREE.Quaternion; camH: number; camZ: number; children: React.ReactNode}> = ({q, camH, camZ, children}) => {
  const {camera} = useThree();
  camera.position.set(0, camH, camZ).applyQuaternion(q);
  camera.up.set(0, 1, 0).applyQuaternion(q);
  camera.lookAt(new THREE.Vector3(0, 0.3, 0).applyQuaternion(q));
  camera.updateMatrixWorld();
  return <group quaternion={q}>{children}</group>;
};

export const caustFrag = /* glsl */ `
  varying vec2 vUv;
  uniform float amt;
  vec3 spectrum(float x) { // smooth physical-ish rainbow, 0..1 = red..violet
    return clamp(vec3(1.5 - abs(4.0 * x - 1.0), 1.5 - abs(4.0 * x - 2.0), 1.5 - abs(4.0 * x - 3.0)) , 0.0, 1.0);
  }
  void main() {
    // u along the throw (0 at the crystal → 1 far end), v across it
    float u = vUv.x, v = vUv.y - 0.5;
    float len = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.25, 1.0, u));
    float w = 0.16 + 0.26 * u;                         // spreads out as it travels
    float across = v / w;                              // -1..1 inside the streak
    float body = exp(-pow(across * 1.1, 6.0));
    vec3 c = spectrum(clamp(across * 0.5 + 0.5, 0.0, 1.0)) * body * 1.4;
    float core = exp(-pow(across / 0.18, 2.0)) * (1.0 - smoothstep(0.0, 0.7, u)); // focused hot line near the glass
    c += vec3(1.0, 0.97, 0.9) * core * 1.6;
    gl_FragColor = vec4(c * len * amt, 1.0);
  }`;

export const shadowFrag = /* glsl */ `
  varying vec2 vUv;
  uniform float amt;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float a = exp(-dot(p * vec2(1.0, 1.6), p * vec2(1.0, 1.6)) * 2.2) * amt;
    gl_FragColor = vec4(vec3(0.0), a);
  }`;
export const uvVert = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** sunlit travertine (procedural pores + soft veining) */
export const useStone = (env: THREE.Texture) => useMemo(() => {
  const m = new THREE.MeshPhysicalMaterial({color: '#E9DCC8', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.75});
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSP;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float vein = n3(vSP * vec3(1.2, 9.0, 1.2)) * 0.6 + n3(vSP * vec3(3.0, 22.0, 3.0)) * 0.4;
      float pores = smoothstep(0.86, 0.97, n3(vSP * 30.0));
      diffuseColor.rgb *= mix(0.92, 1.04, vein) * (1.0 - 0.08 * pores);`);
  };
  return m;
}, [env]);

const Set: React.FC<{f: number; q: THREE.Quaternion; blur: number; sun: number}> = ({f, q, blur, sun}) => {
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
  const stone = useStone(env);
  const geos = useMemo(() => MARK.map((m) => pillowSlab(m.pts, MC, U, 0.2, 0.1, 0.01)), []);
  const caust = useMemo(() => new THREE.ShaderMaterial({vertexShader: uvVert, fragmentShader: caustFrag, uniforms: {amt: {value: 1}},
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), []);
  const shadow = useMemo(() => new THREE.ShaderMaterial({vertexShader: uvVert, fragmentShader: shadowFrag, uniforms: {amt: {value: 0.32}},
    transparent: true, depthWrite: false}), []);

  // sun in set space → the caustic is thrown AWAY from the sun, across the ledge top
  const sL = SUN.clone().applyQuaternion(q.clone().invert());
  const throwAng = Math.atan2(-sL.z, -sL.x); // angle on the ledge plane (x, z)
  const TOP = -0.95; // ledge top
  const t = f / 30;
  const ry = -0.16 + 0.06 * Math.sin(t * 0.5);

  return (
    <>
      <directionalLight position={sL.clone().multiplyScalar(10).toArray()} intensity={2.6} color="#FFE6C4" />
      <directionalLight position={[-2, 1.5, 8]} intensity={1.6} color="#FFF1DE" />
      <RoundedBox args={[9, 2, 3.2]} radius={0.06} smoothness={6} position={[0.6, TOP - 1, -0.3]} material={stone} />
      <mesh position={[0, TOP + 0.002, 0.05]} rotation={[-Math.PI / 2, 0, 0]} material={shadow}>
        <planeGeometry args={[2.6, 1.3]} />
      </mesh>
      <group position={[0, TOP + 0.004, 0.05]} rotation={[0, throwAng, 0]}>
        <mesh position={[1.3, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={caust}>
          <planeGeometry args={[3.2, 1.2]} />
        </mesh>
      </group>
      {/* the crystal N, standing on the ledge */}
      <group position={[0, TOP + 0.87, 0]} rotation={[0.0, ry, 0.0]} scale={1.0}>
        {MARK.map((m, i) => (
          <mesh key={i} geometry={geos[i]}>
            <Crystal envMap={env} studioMap={studio} ior={1.75} dispersion={0.09} bounces={5} ghost={1.8} rim={1.3} sunAmt={sun} sunPow={600} blur={blur * 0.5} />
          </mesh>
        ))}
        {[[182, 12, 0.9]].map(([x, gy, p], k) => (
          <Sparkle key={k} position={[(x - MC[0]) * U, -(gy - MC[1]) * U, 0.3]} p={p * (0.85 + 0.15 * Math.sin(t * 3 + k))} size={0.5} rot={0.3 + k} />
        ))}
      </group>
    </>
  );
};

export const CrystalHero: React.FC<{u?: number; elev?: number; blur?: number; sun?: number; exp?: number}> = ({u = 0.25, elev = 30, blur = 3.5, sun = 30, exp = 0.95}) => {
  const f = useCurrentFrame();
  const q = useMemo(() => viewQ(u, elev), [u, elev]);
  return (
    <AbsoluteFill style={{background: '#2A5BB0'}}>
      <ThreeCanvas style={{filter: 'contrast(1.08) saturate(1.25)'}} width={1080} height={1920} camera={{fov: 30, near: 0.1, far: 200}}
        gl={{antialias: true, preserveDrawingBuffer: true}}
        onCreated={({gl}) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exp; }}>
        <Rig q={q} camH={1.1} camZ={8.2}>
          <Set f={f} q={q} blur={blur} sun={sun} />
        </Rig>
      </ThreeCanvas>
      {/* lens: soft vignette like the reference photography */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 65% at 50% 45%, rgba(0,0,0,0) 55%, rgba(4,16,48,0.28) 100%)'}} />
    </AbsoluteFill>
  );
};
