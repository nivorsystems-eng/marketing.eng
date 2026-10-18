import React, {useMemo} from 'react';
import {interpolate, random, spring} from 'remotion';
import {Environment, Lightformer} from '@react-three/drei';
import * as THREE from 'three';
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {SKY_FNS} from './Clarity';

// ============================================================================================================
// NIVOR GLASS FORMULA v1 (2026-10-13). The repeatable hyperglass + water look. Every Nivor film imports this.
// Proven on this machine (render with --gl=swangle). Rules learned the hard way:
//  1. Glass needs a bright, high-contrast WORLD behind it (sky + clouds + sun). Plain white makes glass invisible.
//  2. Use meshPhysicalMaterial transmission (one shared pass, real dispersion), not drei MeshTransmissionMaterial.
//  3. A ShaderMaterial renders WRONG in the transmission pass (glass goes white) → custom backgrounds run inside a
//     built-in material via onBeforeCompile (SkyPlane below).
//  4. Dispersion only shows on THICK, CURVED, light-catching edges → rounded smoothed bevels + tilt toward the sun.
//  5. Crisp edge highlights come from thin bright strip lights in the environment (studio softboxes), not from
//     raising envMapIntensity (that just goes milky).
//  6. AgX tone mapping: highlights roll off instead of clipping to flat white.
//  7. Water = springs, wobble, ripples, bubbles with a sun glint. Nothing stops dead except the CLICK.
// ============================================================================================================

export const SUN = new THREE.Vector3(-3.2, 5.5, 3); // key light / sun direction, top-left (matches the sky's warm sun)

/** Material presets. Spread extra props to override. */
export const GLASS = {
  /** the N / hero crystal: thick, clear, strong dispersion, crisp clearcoat edges */
  crystal: {transmission: 1, thickness: 0.8, roughness: 0, ior: 1.6, dispersion: 14, clearcoat: 0.6, clearcoatRoughness: 0,
    specularIntensity: 1, envMapIntensity: 0.65, attenuationColor: '#7FE3F5', attenuationDistance: 1.6}, // a whisper of Nivor cyan by depth: separates the mark from the sky
  /** water drops: ior of water, softer dispersion */
  water: {transmission: 1, thickness: 1.3, roughness: 0, ior: 1.33, dispersion: 5, clearcoat: 1, clearcoatRoughness: 0,
    specularIntensity: 1, envMapIntensity: 1.0, attenuationColor: '#F4FDFF', attenuationDistance: 16},
  /** small bubbles */
  bubble: {transmission: 1, thickness: 0.35, roughness: 0, ior: 1.33, dispersion: 4, clearcoat: 1, clearcoatRoughness: 0,
    specularIntensity: 1, envMapIntensity: 1.5},
} as const;
export type GlassPreset = keyof typeof GLASS;

export const Glass: React.FC<{preset?: GlassPreset} & Record<string, unknown>> = ({preset = 'crystal', ...o}) => (
  <meshPhysicalMaterial {...(GLASS[preset] as object)} {...(o as object)} />
);

/**
 * Thick glass slab from a 2D outline, with ROUNDED, smoothed bevels. Creased normals (≤35°): the bevel's many small
 * steps shade as one soft curve that catches light + disperses, while the flat faces stay flat and clear (a plain
 * mergeVertices smooth bends the whole face into a milky pillow — tested, rejected).
 * pts in any unit; scale converts to world units; y is flipped (screen → world).
 */
export const roundedSlab = (pts: [number, number][], center: [number, number], scale: number, depth = 0.42, bevel = 0.075) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2((x - center[0]) * scale, -(y - center[1]) * scale)));
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: bevel * 1.25, bevelSize: bevel,
    bevelSegments: 10, curveSegments: 1});
  g.translate(0, 0, -depth / 2);
  g = toCreasedNormals(g, (35 * Math.PI) / 180);
  return g;
};

/** Inset a convex polygon by d (each edge moved inward along its normal), so a big outward bevel keeps the outline. */
const insetPoly = (p: THREE.Vector2[], d: number) => {
  const n = p.length;
  const area = p.reduce((a, v, i) => a + v.x * p[(i + 1) % n].y - p[(i + 1) % n].x * v.y, 0);
  const sgn = area > 0 ? 1 : -1;
  const lines = p.map((a, i) => {
    const b = p[(i + 1) % n];
    const e = b.clone().sub(a).normalize();
    const nrm = new THREE.Vector2(-e.y, e.x).multiplyScalar(sgn * d);
    return [a.clone().add(nrm), e] as const;
  });
  return lines.map((_, i) => {
    const [p1, d1] = lines[(i + n - 1) % n];
    const [p2, d2] = lines[i];
    const den = d1.x * d2.y - d1.y * d2.x;
    const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / den;
    return p1.clone().add(d1.clone().multiplyScalar(t));
  });
};

/**
 * CRYSTAL v3 slab (Human Passport look): THICK, with a deep rounded bevel that the light folds around. The outline is
 * grown by the bevel (inset=0, like roundedSlab: closes the N's gaps so it reads as one mark);
 * inset=1 keeps the exact drawn outline instead.
 */
export const pillowSlab = (pts: [number, number][], center: [number, number], scale: number, depth = 0.34, bevel = 0.13, corner = 0.06, inset = 0) => {
  const raw = pts.map(([x, y]) => new THREE.Vector2((x - center[0]) * scale, -(y - center[1]) * scale));
  const q = insetPoly(raw, bevel * inset);
  const s = new THREE.Shape(); // plan corners rounded too: nothing on real crystal is knife-sharp
  q.forEach((v, i) => {
    const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length];
    const r = Math.min(corner, v.distanceTo(a) * 0.45, v.distanceTo(b) * 0.45);
    const p0 = v.clone().add(a.clone().sub(v).setLength(r)), p1 = v.clone().add(b.clone().sub(v).setLength(r));
    if (i === 0) s.moveTo(p0.x, p0.y); else s.lineTo(p0.x, p0.y);
    s.quadraticCurveTo(v.x, v.y, p1.x, p1.y);
  });
  s.closePath();
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: bevel * 1.5, bevelSize: bevel,
    bevelSegments: 16, curveSegments: 8});
  g.translate(0, 0, -depth / 2);
  g = toCreasedNormals(g, (40 * Math.PI) / 180);
  return g;
};

/** Studio sky environment: blue sky dome, warm sun, thin bright strips for crisp edge lines, optional sweep strip. */
export const StudioSky: React.FC<{sweep?: number; sweepIntensity?: number; res?: number}> = ({sweep, sweepIntensity = 9, res = 256}) => (
  <Environment resolution={res}>
    <color attach="background" args={['#5585D8']} />
    {/* the sun: warm, top-left */}
    <Lightformer form="circle" intensity={6} position={SUN.toArray()} scale={1.6} color="#FFD3A1" />
    {/* key softbox (broad, cool white) */}
    <Lightformer form="rect" intensity={2.4} position={[-4, 5, 4]} scale={[7, 2, 1]} />
    {/* thin strips = crisp highlight lines along every bevel */}
    <Lightformer form="rect" intensity={5} position={[5, 0, 3]} scale={[0.35, 9, 1]} />
    <Lightformer form="rect" intensity={4} position={[-5.5, -0.5, 2.5]} scale={[0.3, 9, 1]} color="#E6F8FF" />
    <Lightformer form="rect" intensity={3} position={[0, 6, -1]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 0.35, 1]} />
    {/* cloud bounce from below */}
    <Lightformer form="rect" intensity={1.2} position={[0, -6, 1]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} color="#EAF4FF" />
    {sweep !== undefined && <Lightformer form="rect" intensity={sweepIntensity} position={[sweep, 0.5, 4]} rotation={[0, 0, 0.5]} scale={[0.6, 10, 1]} />}
  </Environment>
);

/** AgX tone mapping + exposure on the R3F renderer (pass as ThreeCanvas onCreated). */
export const glassRenderer = ({gl}: {gl: THREE.WebGLRenderer}) => {
  gl.toneMapping = THREE.AgXToneMapping;
  gl.toneMappingExposure = 1.0;
};

// ------------------------------------------------------------------ the liquid sky (built-in material, see rule 3)
export type SkyUniforms = {uTime: {value: number}; uR1: {value: number}; uR2: {value: number}; uSwirl: {value: number}; uCalm: {value: number};
  uC1: {value: THREE.Vector2}; uC2: {value: THREE.Vector2}};
export const SkyPlane: React.FC<{t: number; swirl?: number; calm?: number; r1?: number; r2?: number; cy?: number; speed?: number}> = ({
  t, swirl = 0, calm = 0, r1 = -1, r2 = -1, cy = 0, speed = 0.55}) => {
  const uniforms = useMemo<SkyUniforms>(() => ({uTime: {value: 0}, uR1: {value: -1}, uR2: {value: -1}, uSwirl: {value: 0}, uCalm: {value: 0},
    uC1: {value: new THREE.Vector2()}, uC2: {value: new THREE.Vector2()}}), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({toneMapped: false});
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = 'varying vec2 vSkyUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSkyUv = uv;');
      sh.fragmentShader = SKY_FNS + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( pow( skyColor( vSkyUv ), vec3( 2.2 ) ), 1.0 );');
    };
    m.customProgramCacheKey = () => 'nivor-glass-sky';
    return m;
  }, [uniforms]);
  uniforms.uTime.value = t * speed;
  uniforms.uSwirl.value = swirl;
  uniforms.uCalm.value = calm;
  uniforms.uR1.value = r1;
  uniforms.uR2.value = r2;
  uniforms.uC1.value.set(0, cy);
  uniforms.uC2.value.set(0, cy);
  return <mesh position={[0, 0, -2.5]} material={mat}><planeGeometry args={[4.2, 7.4]} /></mesh>;
};
/** world y of an object at z≈0 → sky shader p.y, so ripples start exactly under the object */
export const skyY = (y: number, camZ: number) => ((y * (camZ + 2.5)) / camZ / 7.4) * (7 / 3);

// ------------------------------------------------------------------ sparkle (four-point star glint)
const STAR = (() => {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!c) return null;
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.08, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.25, 'rgba(220,245,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  for (const [w, h] of [[128, 3], [3, 128]]) { // the cross rays
    const r = x.createLinearGradient(w > h ? 0 : 64, w > h ? 64 : 0, w > h ? 128 : 64, w > h ? 64 : 128);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r;
    x.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
/** A star glint. `p` 0→1→0 envelope (twinkle); size in world units. */
export const Sparkle: React.FC<{position: [number, number, number]; p: number; size?: number; rot?: number}> = ({position, p, size = 0.35, rot = 0.3}) => {
  if (p <= 0.001 || !STAR) return null;
  return (
    <sprite position={position} scale={[size * p, size * p, 1]}>
      <spriteMaterial map={STAR} transparent depthWrite={false} blending={THREE.AdditiveBlending} rotation={rot} toneMapped={false} opacity={Math.min(1, p * 1.2)} />
    </sprite>
  );
};

// ------------------------------------------------------------------ the crystal N (Nivor mark) + bubbles
type Pt = [number, number];
const FPS = 30;
export const MARK: {pts: Pt[]; out: Pt}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0]},
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0]},
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8]},
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8]},
];
export const MC: Pt = [96, 89];
export const U = 1 / 100;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sp = (f: number, at: number, c: {damping: number; stiffness: number; mass?: number}) => (f < at ? 0 : spring({frame: f - at, fps: FPS, config: c}));
// corners that catch the glints at the lock (mark units), with stagger
const GLINTS: [number, number, number][] = [[182, 12, 0], [58, 10, 3], [10, 166, 6], [180, 138, 9], [10, 52, 12]];

/**
 * The crystal N. Pieces fly home from `from` and CLICK at `click`. With `split`, they first burst out of a droplet
 * (small → full size) at that frame instead of starting outside. Place it with a parent group (y = NY).
 */
export const CrystalN: React.FC<{f: number; click: number; from: number; split?: number; y?: number}> = ({f, click, from, split, y = 0.3}) => {
  const geos = useMemo(() => MARK.map((m) => roundedSlab(m.pts, MC, U, 0.32, 0.07)), []);
  if (split !== undefined && f < split) return null;
  const settle = sp(f, click, {damping: 12, stiffness: 70});
  // angled toward the sun while it assembles, then settles to a readable 3/4 that still catches light
  const rx = interpolate(settle, [0, 1], [0.3, 0.1]) + 0.02 * Math.sin(f / 40);
  const ry = interpolate(settle, [0, 1], [-0.42, -0.12]) + 0.05 * Math.sin(f / 55);
  return (
    <group position={[0, y, 0]} rotation={[rx, ry, 0.03]} scale={0.86}>
      {MARK.map((m, i) => {
        const out = split === undefined ? 1 : sp(f, split + i * 2, {damping: 12, stiffness: 120});
        const home = sp(f, from + i * 3, {damping: 20, stiffness: 70, mass: 1.1});
        const seat = interpolate(f, [click - 3, click], [1, 0], clamp);
        const over = f >= click ? 0.02 * Math.sin((f - click) * 1.1) * Math.exp(-(f - click) / 2.6) : 0;
        const d = 0.6 * out * (1 - home) + 0.05 * home * seat;
        const spin = (1 - home) * out;
        return (
          <mesh key={i} geometry={geos[i]} position={[m.out[0] * d * (1 + over), -m.out[1] * d, 0.25 * spin]} scale={split === undefined ? 1 : 0.5 + 0.5 * out}
            rotation={[0.8 * spin * (i % 2 ? 1 : -1), 0.9 * spin, 0.6 * spin * (i < 2 ? 1 : -1)]}>
            <Glass preset="crystal" />
          </mesh>
        );
      })}
      {GLINTS.map(([x, gy, d], k) => {
        const t = f - click - d;
        const p = t < 0 ? 0 : Math.sin(Math.min(Math.PI, (t / 14) * Math.PI)) * (k === 0 ? 1.3 : 1);
        return <Sparkle key={k} position={[(x - MC[0]) * U, -(gy - MC[1]) * U, 0.32]} p={p} size={0.5} rot={0.2 + k * 0.4} />;
      })}
    </group>
  );
};

/** Rising glass bubbles with a sun glint; `kickAt` pushes them away from (0, cy) like a shockwave. */
export const Bubbles: React.FC<{f: number; kickAt?: number; cy?: number; n?: number; seed?: string}> = ({f, kickAt, cy = 0.3, n = 12, seed = 'q'}) => {
  const t = f / FPS;
  const kick = kickAt === undefined || f < kickAt ? 0 : (1 - Math.exp(-(f - kickAt) / 6)) * 0.45;
  return (
    <>
      {Array.from({length: n}, (_, k) => {
        const r1 = random(`${seed}1${k}`), r2 = random(`${seed}2${k}`), r3 = random(`${seed}3${k}`);
        const y = -3.2 + ((t * (0.16 + r2 * 0.26) + r1 * 6.4) % 6.4);
        const x = (r3 - 0.5) * 2.2 + Math.sin(t * (1.1 + r2) + k) * 0.05;
        const dd = Math.hypot(x, y - cy) || 1;
        const rad = 0.03 + r2 * 0.08;
        return (
          <group key={k} position={[x + (x / dd) * kick, y + ((y - cy) / dd) * kick, -0.6 + r1]} scale={rad}>
            <mesh><sphereGeometry args={[1, 32, 32]} /><Glass preset="bubble" /></mesh>
            <Sparkle position={[-0.4, 0.45, 1]} p={0.55 + 0.25 * Math.sin(t * 5 + k)} size={1.4} />
          </group>
        );
      })}
    </>
  );
};
