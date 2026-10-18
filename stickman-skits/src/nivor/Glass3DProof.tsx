import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Environment, Lightformer, MeshTransmissionMaterial} from '@react-three/drei';
import * as THREE from 'three';

// PROOF (2026-10-12): true 3D glass N in Remotion on this machine. The 4 mark shapes are extruded + bevelled into slabs
// with drei MeshTransmissionMaterial (physical refraction), lit by procedural Lightformers (no HDR download at render),
// over colour planes so the refraction reads. Motion: springs driven by useCurrentFrame (never useFrame).
// Render with --gl=angle (Remotion docs: three.js does not render with the default GL).
export const GLASS3D_FRAMES = 60;
const FPS = 30;

type Pt = [number, number];
const MARK: {pts: Pt[]; out: Pt}[] = [
  {pts: [[10, 52], [56, 80], [56, 136], [10, 166]], out: [-1, 0]},
  {pts: [[138, 48], [182, 12], [182, 126], [138, 100]], out: [1, 0]},
  {pts: [[14, 38], [58, 10], [124, 50], [91, 86]], out: [-0.6, -0.8]},
  {pts: [[97, 90], [180, 138], [132, 168], [64, 126]], out: [0.6, 0.8]},
];
const MC: Pt = [96, 89];
const U = 1 / 60; // mark units → world units

const Piece: React.FC<{i: number; f: number}> = ({i, f}) => {
  const m = MARK[i];
  const geo = useMemo(() => {
    const s = new THREE.Shape(m.pts.map(([x, y]) => new THREE.Vector2((x - MC[0]) * U, -(y - MC[1]) * U)));
    const g = new THREE.ExtrudeGeometry(s, {depth: 0.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 1});
    g.translate(0, 0, -0.175);
    return g;
  }, [m]);
  // water-like: each part glides home on its own spring, 3-frame follow-through between parts
  const p = spring({frame: f - 4 - i * 3, fps: FPS, config: {damping: 16, stiffness: 55, mass: 1.1}});
  const d = (1 - p) * 1.4;
  return (
    <mesh geometry={geo} position={[m.out[0] * d, -m.out[1] * d, 0]} rotation={[0, 0, (1 - p) * (i % 2 ? 0.6 : -0.6)]}>
      <MeshTransmissionMaterial samples={4} resolution={256} transmission={1} thickness={0.6} roughness={0.08} ior={1.45}
        chromaticAberration={0.02} anisotropicBlur={0.1} distortion={0.15} distortionScale={0.4} temporalDistortion={0}
        color="#DDF8FF" backside={false} />
    </mesh>
  );
};

export const Glass3DProof: React.FC = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const turn = interpolate(spring({frame: f, fps: FPS, config: {damping: 18, stiffness: 30}}), [0, 1], [-0.5, 0.12]);
  return (
    <AbsoluteFill style={{background: '#F4F7FA'}}>
      <ThreeCanvas width={width} height={height} camera={{position: [0, 0, 7.5], fov: 32}} gl={{antialias: true, preserveDrawingBuffer: true}}>
        <color attach="background" args={['#F4F7FA']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[-3, 4, 5]} intensity={2} />
        {/* colour behind the glass so refraction has something to bend */}
        <mesh position={[-0.9, 0.4, -2]}><circleGeometry args={[1.5, 48]} /><meshBasicMaterial color="#22D3EE" /></mesh>
        <mesh position={[1.1, -0.8, -2.2]}><circleGeometry args={[1.3, 48]} /><meshBasicMaterial color="#8AA8FF" /></mesh>
        {Array.from({length: 7}, (_, k) => (
          <mesh key={k} position={[0, -2.4 + k * 0.8, -1.5]}><planeGeometry args={[8, 0.12]} /><meshBasicMaterial color={k % 2 ? '#0E1621' : '#22D3EE'} /></mesh>
        ))}
        <group rotation={[0.15, turn, 0]}>
          {MARK.map((_, i) => <Piece key={i} i={i} f={f} />)}
        </group>
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={3} position={[-4, 4, 4]} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={1.5} position={[4, -2, 3]} scale={[4, 4, 1]} color="#BFF3FF" />
          <Lightformer form="ring" intensity={2} position={[0, 0, 6]} scale={3} />
        </Environment>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
