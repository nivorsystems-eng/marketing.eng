import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {FloatVertexAttributeTexture, MeshBVH, MeshBVHUniformStruct, SAH, shaderIntersectFunction, shaderStructs} from 'three-mesh-bvh';

// ============================================================================================================
// NIVOR CRYSTAL v2 (2026-10-13). Hyperreal glass: replaces meshPhysicalMaterial transmission for hero glass.
// Why v1 looked fake: three's transmission refracts ONCE through a flat screen-space copy of the scene, with no
// light bouncing inside the glass, so thick crystal came out as milky grey plastic. This shader ray-traces the ray
// INSIDE the mesh (three-mesh-bvh, up to `bounces` internal reflections, total internal reflection included) and
// samples a REAL photographed HDRI. That gives the dark/bright edge bands, folded sky and sun sparkles of real crystal.
//  - per-channel IOR = true dispersion (rainbow on edges), not a fake RGB offset
//  - Schlick Fresnel reflects the real sky at grazing angles (drei's version just faded to flat white)
//  - `sweep`: a moving softbox highlight band for the lock moment
// Based on drei MeshRefractionMaterial (N8Programs). Env must be an equirect texture (RGBELoader), the same one used
// as the scene background, so reflections match the world exactly.
// ============================================================================================================

const vert = /* glsl */ `
  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying mat4 vModelMatrixInverse;
  void main() {
    vModelMatrixInverse = inverse(modelMatrix);
    vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`;

const frag = /* glsl */ `
  precision highp isampler2D;
  precision highp usampler2D;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying mat4 vModelMatrixInverse;
  uniform sampler2D envMap;
  uniform sampler2D studioMap;
  uniform float bounces;
  ${shaderStructs}
  ${shaderIntersectFunction}
  uniform BVH bvh;
  uniform sampler2D normalTex;
  uniform float ior;
  uniform float dispersion;
  uniform float envIntensity;
  uniform float reflectivity;
  uniform vec3 tint;
  uniform float sweep;
  uniform float sweepAmt;
  uniform float ghost;
  uniform vec3 sunDir;
  uniform float sunAmt;
  uniform float sunPow;
  uniform float rim;
  uniform float curveBlur;
  uniform float ssThreshold;
  uniform float blurLod;
  uniform mat4 modelMatrix;

  #include <common>

  vec3 P; // current sample's surface point (sub-pixel supersampling moves it)
  float lod = 0.0; // set per pixel from surface curvature
  vec3 toWorld(vec3 d) { return normalize((modelMatrix * vec4(d, 0.0)).xyz); }
  /** the world seen along d: the real sky + a hard sun lobe (law 3: one real sun, consistent with the photo) */
  vec3 shade(vec3 d) {
    vec3 c = textureLod(envMap, equirectUv(d), lod).rgb * envIntensity;
    return c + vec3(1.0, 0.96, 0.9) * sunAmt * pow(max(dot(d, sunDir), 0.0), sunPow);
  }
  float schlick(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - c, 5.0); }
  float hitFace(inout vec3 ro, vec3 dir, out vec3 fn) {
    uvec4 fi = uvec4(0u); vec3 bary = vec3(0.0); float side = 1.0; float dist = 0.0;
    fn = vec3(0.0, 0.0, 1.0);
    bvhIntersectFirstHit(bvh, ro, dir, fi, fn, bary, side, dist);
    // smooth (interpolated) normal: inside, the bevels must read as ONE curve, not 10 flat steps (they made streaks)
    vec3 sn = normalize(textureSampleBarycoord(normalTex, bary, fi.xyz).xyz);
    if (dot(sn, fn) < 0.0) sn = -sn;
    fn = sn;
    ro = ro + dir * max(dist - 0.001, 0.0);
    return dist;
  }

  /** first exit only (used for the dispersed R/B channels); .w = which bounce it left on */
  vec4 firstExit(vec3 rd, vec3 n, float eta) {
    vec3 dir = refract(rd, n, 1.0 / eta);
    vec3 ro = (vModelMatrixInverse * vec4(P + dir * 0.001, 1.0)).xyz;
    dir = normalize((vModelMatrixInverse * vec4(dir, 0.0)).xyz);
    for (float i = 0.0; i < 6.0; i++) {
      if (i >= bounces) break;
      vec3 fn; hitFace(ro, dir, fn);
      vec3 o = refract(dir, fn, eta);
      if (length(o) != 0.0) return vec4(toWorld(o), i);
      dir = reflect(dir, fn);
      ro += dir * 0.01;
    }
    return vec4(toWorld(dir), -1.0);
  }

  /** law 2, ghosts: at EVERY inner surface part of the light leaves (1-F) and part reflects back in (F) and travels on,
      so the back edges show up doubled and nested inside the glass. TIR keeps everything inside. */
  vec3 ghostTrace(vec3 rd, vec3 n, float eta, out vec3 firstDir, out float firstW, out float firstI) {
    float f0 = pow((eta - 1.0) / (eta + 1.0), 2.0);
    vec3 dir = refract(rd, n, 1.0 / eta);
    vec3 ro = (vModelMatrixInverse * vec4(P + dir * 0.001, 1.0)).xyz;
    dir = normalize((vModelMatrixInverse * vec4(dir, 0.0)).xyz);
    vec3 acc = vec3(0.0);
    float thr = 1.0;
    firstW = -1.0; firstDir = vec3(0.0); firstI = -2.0;
    for (float i = 0.0; i < 6.0; i++) {
      if (i >= bounces) break;
      vec3 fn; hitFace(ro, dir, fn);
      vec3 o = refract(dir, fn, eta);
      if (length(o) != 0.0) {
        float Fi = clamp(schlick(abs(dot(o, fn)), f0) * ghost, 0.0, 0.92);
        vec3 wd = toWorld(o);
        acc += thr * (1.0 - Fi) * shade(wd);
        if (firstW < 0.0) { firstW = thr * (1.0 - Fi); firstDir = wd; firstI = i; }
        thr *= Fi;
      }
      dir = reflect(dir, fn);
      ro += dir * 0.01;
    }
    return acc + thr * shade(toWorld(dir));
  }

  /** one camera ray hitting the surface at P with normal n → glass colour */
  vec3 sampleGlass(vec3 n) {
    vec3 rd = normalize(P - cameraPosition);
    if (dot(rd, n) > 0.0) n = -n;
    vec3 d0; float w0; float i0;
    vec3 refr = ghostTrace(rd, n, ior, d0, w0, i0);
    if (w0 > 0.0 && dispersion > 0.0) { // law 5: true dispersion on the dominant path
      vec4 eR = firstExit(rd, n, ior * (1.0 - dispersion));
      vec4 eB = firstExit(rd, n, ior * (1.0 + dispersion));
      // only where all three colours take the SAME path: otherwise neighbouring pixels flip magenta/green (speckle)
      if (eR.w == i0 && eB.w == i0) {
        vec3 s0 = shade(d0);
        refr.r += w0 * clamp(shade(eR.xyz).r - s0.r, -0.6, 0.6);
        refr.b += w0 * clamp(shade(eB.xyz).b - s0.b, -0.6, 0.6);
      }
    }
    refr = max(refr, 0.0) * tint;
    float cosT = clamp(dot(-rd, n), 0.0, 1.0);
    float F = clamp(schlick(cosT, pow((ior - 1.0) / (ior + 1.0), 2.0)) * reflectivity, 0.0, 1.0);
    vec3 rr = reflect(rd, n);
    // law 3: rim lines. Studio strip lights show up only at grazing angles (edges); faces keep the real sky
    vec3 studio = texture2D(studioMap, equirectUv(rr)).rgb;
    vec3 refl = mix(shade(rr), studio * 1.3, clamp(rim * pow(1.0 - cosT, 4.0), 0.0, 1.0));
    return (1.0 - F) * refr + F * refl;
  }

  void main() {
    vec3 n = normalize(vNormal);
    // derivatives first, in uniform control flow
    vec3 dpx = dFdx(vWorldPosition), dpy = dFdy(vWorldPosition);
    vec3 dnx = dFdx(n), dny = dFdy(n);
    float curv = length(dnx) + length(dny);
    lod = max(clamp(log2(1.0 + curv * curveBlur), 0.0, 6.0), blurLod); // blurLod: the world is out of focus, so is what the glass shows of it
    // like a camera sensor: where the surface bends fast (bevels), average 4 sub-pixel rays; flat faces need 1
    vec3 col = vec3(0.0);
    if (curv * ssThreshold > 1.0) {
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(k == 0 || k == 2 ? -0.25 : 0.25, k < 2 ? -0.25 : 0.25);
        P = vWorldPosition + o.x * dpx + o.y * dpy;
        col += sampleGlass(normalize(n + o.x * dnx + o.y * dny));
      }
      col *= 0.25;
    } else {
      P = vWorldPosition;
      col = sampleGlass(n);
    }
    vec3 rd = normalize(vWorldPosition - cameraPosition);
    float cosT = abs(dot(rd, n));
    float band = exp(-pow((vWorldPosition.x * 0.8 + vWorldPosition.y * 0.6 - sweep) / 0.22, 2.0));
    col += vec3(band * sweepAmt * (0.35 + 0.65 * (1.0 - cosT)));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export type CrystalProps = {
  envMap: THREE.Texture;
  ior?: number;
  dispersion?: number;
  bounces?: number;
  envIntensity?: number;
  reflectivity?: number;
  tint?: string;
  sweep?: number;
  sweepAmt?: number;
  /** studio HDRI for the rim lines (law 3) */
  studioMap?: THREE.Texture;
  rim?: number;
  /** ghost reflection strength (×Fresnel at each inner surface, law 2) */
  ghost?: number;
  sunAmt?: number;
  sunPow?: number;
  /** env mip level floor: match a defocused background (0 = sharp) */
  blur?: number;
};

/** Render-speed knobs (software GL is slow): set once per comp from its `rq` prop. Defaults = full quality. */
export const CRYSTAL_Q = {maxBounces: 6, ss: true, disp: true};

/** Put inside a <mesh> with a STATIC geometry (the BVH is built once from it). Transform the mesh freely. */
export const Crystal: React.FC<CrystalProps> = ({envMap, ior = 1.6, dispersion = 0.035, bounces = 4, envIntensity = 1,
  reflectivity = 1, tint = '#FFFFFF', sweep = -99, sweepAmt = 0, studioMap, rim = 0, ghost = 2.5, sunAmt = 0, sunPow = 220, blur = 0}) => {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {normalTex: {value: new FloatVertexAttributeTexture()}, envMap: {value: null}, studioMap: {value: null}, ghost: {value: 2.5}, sunDir: {value: new THREE.Vector3(0.538, 0.712, 0.45).normalize()},
      sunAmt: {value: 0}, sunPow: {value: 900}, rim: {value: 0}, curveBlur: {value: 150}, blurLod: {value: 0}, ssThreshold: {value: 25}, bounces: {value: 4}, bvh: {value: new MeshBVHUniformStruct()}, ior: {value: 1.6},
      dispersion: {value: 0}, envIntensity: {value: 1}, reflectivity: {value: 1}, tint: {value: new THREE.Color()},
      sweep: {value: -99}, sweepAmt: {value: 0}},
  }), []);
  useThree();
  useLayoutEffect(() => {
    const geo = (ref.current as unknown as {__r3f?: {parent?: {object?: THREE.Mesh}}})?.__r3f?.parent?.object?.geometry;
    if (!geo) return;
    const g = geo.clone().toNonIndexed();
    g.clearGroups(); // extrudes carry cap/side groups → multi-root BVH, which the uniform struct can't hold
    (mat.uniforms.bvh.value as MeshBVHUniformStruct).updateFrom(new MeshBVH(g, {strategy: SAH}));
    (mat.uniforms.normalTex.value as FloatVertexAttributeTexture).updateFrom(g.attributes.normal as THREE.BufferAttribute);
  }, [mat]);
  const u = mat.uniforms;
  u.envMap.value = envMap;
  u.ior.value = ior;
  u.dispersion.value = CRYSTAL_Q.disp ? dispersion : 0;
  u.bounces.value = Math.min(bounces, CRYSTAL_Q.maxBounces);
  u.ssThreshold.value = CRYSTAL_Q.ss ? 25 : 0;
  u.envIntensity.value = envIntensity;
  u.reflectivity.value = reflectivity;
  (u.tint.value as THREE.Color).set(tint);
  u.sweep.value = sweep;
  u.sweepAmt.value = sweepAmt;
  u.studioMap.value = studioMap ?? envMap;
  u.rim.value = studioMap ? rim : 0;
  u.ghost.value = ghost;
  u.sunAmt.value = sunAmt;
  u.sunPow.value = sunPow;
  u.blurLod.value = blur;
  return <primitive ref={ref} object={mat} attach="material" />;
};
