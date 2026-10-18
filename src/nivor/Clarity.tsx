import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Environment, Lightformer} from '@react-three/drei';
import * as THREE from 'three';
import {MONO, SANS} from '../launch/kit';

// "CLARITY" — 10 s hyperglass pressure test (owner, 2026-10-12: water-like motion, hyperglass, AI-launch-film feel).
// A GPU shader field of liquid light (domain-warped fbm: white/ice/cyan/periwinkle, ink-in-milk) + real 3D glass
// (drei MeshTransmissionMaterial): a water droplet (ior 1.33) falls, touches, wobbles and ripples the field; splits into
// the 4 N slabs that drift like they're underwater; the light swirls, the slabs glide home, silence, THUNK (Tesla door),
// a ripple wave runs through the light, a highlight sweeps the bevels; wordmark. All motion = springs from useCurrentFrame.
// Render: --gl=swangle (ANGLE has no context on this machine). Sound: scripts/sfx_clarity.py (timings = K below).

export const CLARITY_FRAMES = 300;
const FPS = 30;
export const K = {touch: 40, split: 104, converge: 196, click: 238, word: 250} as const;

type Pt = [number, number];
const MARK: {pts: Pt[]; out: Pt}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0]},
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0]},
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8]},
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8]},
];
const MC: Pt = [96, 89];
const U = 1 / 100;
const NY = 0.35; // the mark sits a little above centre (wordmark below)

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sp = (f: number, at: number, cfg: {damping: number; stiffness: number; mass?: number}) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: cfg}));

export const SKY_FNS = /* glsl */ `
varying vec2 vSkyUv;
uniform float uTime, uR1, uR2, uSwirl, uCalm;
uniform vec2 uC1, uC2;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= 0.5; } return v; }
vec2 ripple(vec2 p, vec2 c, float t, out float glow){
  glow = 0.0; if (t <= 0.0) return p;
  vec2 dv = p - c; float d = length(dv);
  float ring = exp(-pow((d - t * 0.95) * 5.0, 2.0)) * exp(-t * 0.9);
  glow = ring;
  return p + normalize(dv + 1e-4) * sin(d * 34.0 - t * 14.0) * 0.035 * ring;
}
vec3 skyColor(vec2 vUv){
  vec2 p = (vUv - 0.5) * vec2(4.0, 7.0) / 3.0;
  float g1, g2;
  p = ripple(p, uC1, uR1, g1);
  p = ripple(p, uC2, uR2, g2);
  float a = uSwirl * exp(-length(p) * 1.4);
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  float t = uTime * (1.0 - 0.5 * uCalm);
  vec2 q = vec2(fbm(p * 1.1 + vec2(0.0, t * 0.06)), fbm(p * 1.1 + vec2(5.2, 1.3) - t * 0.05));
  vec2 r = vec2(fbm(p * 1.4 + 3.2 * q + vec2(1.7, 9.2) + t * 0.09), fbm(p * 1.4 + 3.2 * q + vec2(8.3, 2.8) - t * 0.07));
  float n = fbm(p * 1.2 + 3.0 * r);
  vec3 col = mix(vec3(0.70, 0.84, 1.0), vec3(0.16, 0.40, 0.86), smoothstep(0.0, 1.0, vUv.y));   // sky: light → deep blue
  col = mix(col, vec3(0.45, 0.85, 0.98), smoothstep(0.55, 0.85, r.x) * 0.35);                     // cyan haze
  col = mix(col, vec3(1.0), smoothstep(0.48, 0.78, n) * 0.88);                                      // flowing cloud
  col = mix(col, vec3(0.93, 0.95, 1.0), smoothstep(0.62, 0.9, q.y) * 0.25);
  col += exp(-length((vUv - vec2(0.12, 0.96)) * vec2(1.0, 1.6)) * 3.2) * vec3(1.0, 0.68, 0.38) * 0.55; // warm sun, top-left
  col += (g1 * 0.10 + g2 * 0.16) * vec3(0.85, 0.97, 1.0);
  float v = length((vUv - 0.5) * vec2(1.0, 1.3));
  col *= 1.0 - 0.10 * smoothstep(0.35, 0.8, v);
  col += (hash(vUv * 1800.0 + uTime) - 0.5) * 0.018;                     // fine grain
  return clamp(col, 0.0, 1.0);
}
`;

const LiquidLight: React.FC<{f: number}> = ({f}) => {
  const uniforms = useMemo(() => ({
    uTime: {value: 0}, uR1: {value: -1}, uR2: {value: -1}, uSwirl: {value: 0}, uCalm: {value: 0},
    uC1: {value: new THREE.Vector2(0, 0)}, uC2: {value: new THREE.Vector2(0, 0)},
  }), []);
  uniforms.uTime.value = f / FPS;
  uniforms.uR1.value = f >= K.touch ? (f - K.touch) / FPS : -1;
  uniforms.uR2.value = f >= K.click ? (f - K.click) / FPS : -1;
  uniforms.uC1.value.set(0, 0.32);
  uniforms.uC2.value.set(0, 0.32);
  uniforms.uSwirl.value = interpolate(f, [K.converge - 20, K.click, K.click + 40], [0, 2.4, 2.9], {...clamp, easing: (x) => x * x * (3 - 2 * x)});
  uniforms.uCalm.value = interpolate(f, [K.click, CLARITY_FRAMES], [0, 1], clamp);
  // The sky runs inside a BUILT-IN material (onBeforeCompile): a plain ShaderMaterial renders wrong in three's
  // transmission pass (the glass showed white there; built-in materials refract fine, proven with test bars).
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({toneMapped: false});
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = 'varying vec2 vSkyUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSkyUv = uv;');
      sh.fragmentShader = SKY_FNS + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( pow( skyColor( vSkyUv ), vec3( 2.2 ) ), 1.0 );');
    };
    m.customProgramCacheKey = () => 'nivor-sky';
    return m;
  }, [uniforms]);
  return (
    <mesh position={[0, 0, -2.5]} material={mat}>
      <planeGeometry args={[4.2, 7.4]} />
    </mesh>
  );
};

const Droplet: React.FC<{f: number}> = ({f}) => {
  if (f >= K.split + 14) return null;
  // falls with gravity, then water wobble on touch (squash/stretch spring), then breathes, then shrinks as it splits
  const fall = interpolate(f, [0, K.touch], [3.6, NY], {...clamp, easing: (x) => x * x});
  const d = f - K.touch;
  const wob = d < 0 ? 0 : Math.sin(d * 0.75) * Math.exp(-d / 9);
  const pre = d < 0 ? 0.1 * (f / K.touch) ** 3 : 0; // stretch as it accelerates
  const split = interpolate(f, [K.split - 4, K.split + 14], [1, 0], {...clamp, easing: (x) => x * x});
  const breathe = 1 + 0.02 * Math.sin(f / 9);
  const s = 0.5 * split * breathe;
  return (
    <mesh position={[0, fall, 0.2]} scale={[s * (1 + 0.16 * wob - pre * 0.5), s * (1 - 0.16 * wob + pre), s * (1 + 0.16 * wob - pre * 0.5)]}>
      <sphereGeometry args={[1, 96, 96]} />
      <meshPhysicalMaterial transmission={1} thickness={1.2} roughness={0} ior={1.33} dispersion={4} clearcoat={0.4} specularIntensity={0.8}
        envMapIntensity={0.55} attenuationColor="#EEFBFF" attenuationDistance={8} />
    </mesh>
  );
};


/** Rising glass bubbles (water vocabulary from the reference art); the THUNK ripple pushes them outward. */
const Bubbles: React.FC<{f: number}> = ({f}) => {
  const t = f / FPS;
  const kick = f < K.click ? 0 : (1 - Math.exp(-(f - K.click) / 6)) * 0.45;
  return (
    <>
      {Array.from({length: 16}, (_, k) => {
        const r1 = random(`bx${k}`), r2 = random(`bs${k}`), r3 = random(`br${k}`);
        const speed = 0.18 + r2 * 0.32;
        const y = -3.2 + ((t * speed + r1 * 6.4) % 6.4);
        const x = (r3 - 0.5) * 2.3 + Math.sin(t * (1.2 + r2) + k) * 0.06;
        const dx = x, dy = y - NY;
        const d = Math.hypot(dx, dy) || 1;
        const rad = 0.035 + r2 * 0.1;
        const wob = 1 + 0.06 * Math.sin(t * 6 + k);
        return (
          <mesh key={k} position={[x + (dx / d) * kick, y + (dy / d) * kick, -0.6 + r1 * 1.0]} scale={[rad * wob, rad / wob, rad]}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshPhysicalMaterial transmission={1} thickness={0.4} roughness={0} ior={1.33} dispersion={3} clearcoat={0.4} envMapIntensity={0.6} />
          </mesh>
        );
      })}
    </>
  );
};

const Slab: React.FC<{f: number; i: number}> = ({f, i}) => {
  const m = MARK[i];
  const geo = useMemo(() => {
    const s = new THREE.Shape(m.pts.map(([x, y]) => new THREE.Vector2((x - MC[0]) * U, -(y - MC[1]) * U)));
    const g = new THREE.ExtrudeGeometry(s, {depth: 0.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.045, bevelSegments: 6, curveSegments: 1});
    g.translate(0, 0, -0.17);
    return g;
  }, [m]);
  if (f < K.split - 2) return null;
  // emerge from the droplet (water: overlap 3 f per part), swim out on a soft spring, drift, then glide home
  const emerge = sp(f, K.split - 2 + i * 3, {damping: 14, stiffness: 70, mass: 1});
  const home = sp(f, K.converge + i * 3, {damping: 22, stiffness: 46, mass: 1.3});
  const seat = interpolate(f, [K.click - 3, K.click], [1, 0], clamp);
  const t = f / FPS;
  const swimR = 0.72 * emerge * (1 - home);
  const ang = Math.atan2(-m.out[1], m.out[0]) + t * 0.35 * (i % 2 ? 1 : -1) * (1 - home);
  const out = 0.06 * home * seat; // last few hundredths close on the click
  const x = Math.cos(ang) * swimR + m.out[0] * out;
  const y = Math.sin(ang) * swimR - m.out[1] * out + NY + Math.sin(t * 1.3 + i) * 0.06 * (1 - home);
  const tumble = (1 - home) * emerge;
  const over = f >= K.click ? 0.025 * Math.sin((f - K.click) * 1.1) * Math.exp(-(f - K.click) / 2.6) : 0;
  return (
    <mesh geometry={geo} position={[x * (1 + over), y, 0.25 * tumble]} scale={0.35 + 0.65 * emerge}
      rotation={[Math.sin(t * 0.9 + i) * 0.7 * tumble, Math.cos(t * 0.7 + i * 2) * 0.9 * tumble, (i % 2 ? 1 : -1) * 1.1 * tumble]}>
      <meshPhysicalMaterial transmission={1} thickness={0.6} roughness={0} ior={1.55} dispersion={7} clearcoat={0.4} specularIntensity={0.8}
        envMapIntensity={0.55} attenuationColor="#E6FAFF" attenuationDistance={6} />
    </mesh>
  );
};

export const Clarity: React.FC = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  // camera: slow continuous drift + push; the group settles its last turn on a spring after the click
  const push = interpolate(f, [0, K.click, CLARITY_FRAMES], [9.6, 8.7, 8.4], clamp);
  const settle = sp(f, K.click, {damping: 11, stiffness: 90});
  const turnY = f < K.click ? 0.18 * Math.sin(f / 40) * interpolate(f, [K.converge, K.click], [1, 0.25], clamp) : 0.045 * (1 - settle);
  const sweep = interpolate(f, [K.click, K.click + 26], [-7, 7], clamp); // highlight across the bevels on the click
  const word = sp(f, K.word, {damping: 26, stiffness: 70});
  const tag = sp(f, K.word + 12, {damping: 26, stiffness: 70});
  return (
    <AbsoluteFill style={{background: '#F7F9FB'}}>
      <ThreeCanvas width={width} height={height} camera={{position: [0, 0, push], fov: 30}} gl={{antialias: true, preserveDrawingBuffer: true}}>
        <LiquidLight f={f} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[-3, 4, 5]} intensity={1.6} />
        <group rotation={[0.05, turnY, 0]}>
          <Droplet f={f} />
          <Bubbles f={f} />
          {MARK.map((_, i) => <Slab key={i} f={f} i={i} />)}
        </group>
        <Environment resolution={256}>
          <color attach="background" args={['#5F8FE0']} />
          <Lightformer form="rect" intensity={2.6} position={[-4, 5, 4]} scale={[7, 2.2, 1]} />
          <Lightformer form="circle" intensity={4} position={[-3, 6, 2]} scale={2} color="#FFC48A" />
          <Lightformer form="rect" intensity={0.8} position={[0, -6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color="#EAF4FF" />
          <Lightformer form="rect" intensity={1.2} position={[4, -3, 3]} scale={[5, 5, 1]} color="#CFF6FF" />
          <Lightformer form="rect" intensity={f >= K.click ? 6 : 0} position={[sweep, 0.5, 4]} rotation={[0, 0, 0.5]} scale={[0.8, 9, 1]} />
        </Environment>
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 0, width: 1080, top: 1235, textAlign: 'center'}}>
        <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 80, letterSpacing: '0.46em', textIndent: '0.46em', color: '#0E1621',
          opacity: word, transform: `translateY(${(1 - word) * 22}px)`, filter: `blur(${(1 - word) * 6}px)`}}>NIVOR</div>
        <div style={{marginTop: 24, fontFamily: MONO, fontWeight: 700, fontSize: 23, letterSpacing: '0.42em', textIndent: '0.42em', color: '#6E7C8D',
          opacity: tag, transform: `translateY(${(1 - tag) * 12}px)`, filter: `blur(${(1 - tag) * 4}px)`}}>LAUNCH FILMS FOR SAAS</div>
      </div>
      <Audio src={staticFile('sfx/clarity.wav')} />
    </AbsoluteFill>
  );
};
