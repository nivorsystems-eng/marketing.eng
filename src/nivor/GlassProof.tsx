import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import {C, SANS} from '../launch/kit';

// PROOF (2026-10-12): can our renderer do real SVG glass refraction + water-like motion?
// - lens refraction: feDisplacementMap driven by an edge-heavy gradient height field (convex slab magnifies, edges bend most)
// - living water: animated feTurbulence mixed into the displacement; a "drop" at frame 45 pulses it like a ripple
// - motion: springs only (critically damped travel, light-bounce settle), no keyframed curves
// - specular rim fixed light top-left
export const GLASS_PROOF_FRAMES = 90;
const FPS = 30;
const SW = 620;
const SH = 360;
const R = 120;

const mapImg = (axis: 'x' | 'y') => {
  // edge-heavy lens gradient on 128 grey; R channel for x, G for y (the other channel 0 so the two maps add cleanly)
  const ch = (v: number) => (axis === 'x' ? `rgb(${v},0,0)` : `rgb(0,${v},0)`);
  const bg = axis === 'x' ? 'rgb(128,0,0)' : 'rgb(0,128,0)';
  const [x2, y2] = axis === 'x' ? ['1', '0'] : ['0', '1'];
  const stops = [[0, 225], [0.12, 168], [0.5, 128], [0.88, 88], [1, 31]].map(([o, v]) => `<stop offset='${o}' stop-color='${ch(v)}'/>`).join('');
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${SW}' height='${SH}'><defs><linearGradient id='g' x1='0' y1='0' x2='${x2}' y2='${y2}'>${stops}</linearGradient></defs><rect width='100%' height='100%' fill='${bg}'/><rect width='${SW}' height='${SH}' rx='${R}' fill='url(#g)'/></svg>`)}`;
};
const MAP_X = mapImg('x');
const MAP_Y = mapImg('y');

const Backdrop: React.FC<{f: number}> = ({f}) => (
  <>
    <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 90% 70% at 50% 45%, #FFFFFF 0%, #F3F6F9 60%, #E6ECF2 100%)'}} />
    <div style={{position: 'absolute', left: 120 + Math.sin(f / 22) * 40, top: 640, width: 520, height: 520, borderRadius: '50%', background: C.cyan, filter: 'blur(60px)', opacity: 0.55}} />
    <div style={{position: 'absolute', left: 520 + Math.cos(f / 25) * 40, top: 860, width: 460, height: 460, borderRadius: '50%', background: '#8AA8FF', filter: 'blur(60px)', opacity: 0.5}} />
    <div style={{position: 'absolute', left: 0, width: 1080, top: 820, textAlign: 'center', fontFamily: SANS, fontWeight: 800, fontSize: 210, letterSpacing: '0.04em', color: '#0E1621'}}>NIVOR</div>
    {Array.from({length: 9}, (_, k) => (
      <div key={k} style={{position: 'absolute', left: 0, right: 0, top: 1150 + k * 26, height: 6, background: k % 2 ? C.cyan : '#0E1621', opacity: 0.6}} />
    ))}
  </>
);

export const GlassProof: React.FC = () => {
  const f = useCurrentFrame();
  // water-like travel: a critically damped spring carries the slab in, a softer one tilts it, follow-through 3 f later
  const travel = spring({frame: f - 6, fps: FPS, config: {damping: 20, stiffness: 60, mass: 1.2}});
  const tilt = spring({frame: f - 9, fps: FPS, config: {damping: 9, stiffness: 70}});
  const x = interpolate(travel, [0, 1], [-560, 230]);
  const y = 760 + Math.sin(f / 18) * 10;
  const rot = interpolate(tilt, [0, 1], [-14, 0]);
  // "drop" at 45: turbulence amplitude pulses and decays like a ripple ring
  const drop = f < 45 ? 0 : Math.exp(-(f - 45) / 10) * Math.abs(Math.cos((f - 45) * 0.6));
  const live = 18 + 70 * drop;
  const bf = 0.009 + 0.004 * Math.sin(f / 30);
  return (
    <AbsoluteFill>
      <Backdrop f={f} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <filter id="glass" x={x} y={y} width={SW} height={SH} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={MAP_X} x={x} y={y} width={SW} height={SH} result="mx" />
            <feImage href={MAP_Y} x={x} y={y} width={SW} height={SH} result="my" />
            <feComposite in="mx" in2="my" operator="arithmetic" k2={1} k3={1} result="lens" />
            <feTurbulence type="fractalNoise" baseFrequency={bf} numOctaves={2} seed={Math.floor(f / 2)} result="water" />
            <feComposite in="lens" in2="water" operator="arithmetic" k2={1} k3={live / 255} k4={-(live / 255) / 2} result="dmap" />
            <feDisplacementMap in="SourceGraphic" in2="dmap" scale={150} xChannelSelector="R" yChannelSelector="G" result="bent" />
            <feGaussianBlur in="bent" stdDeviation={1.2} />
          </filter>
          <clipPath id="slab">
            <rect x={x} y={y} width={SW} height={SH} rx={R} />
          </clipPath>
        </defs>
        {/* shadow under the slab */}
        <rect x={x + 10} y={y + 40} width={SW} height={SH} rx={R} fill="#16324A" opacity={0.14} style={{filter: 'blur(24px)'}} transform={`rotate(${rot} ${x + SW / 2} ${y + SH / 2})`} />
        <g transform={`rotate(${rot} ${x + SW / 2} ${y + SH / 2})`}>
          <g clipPath="url(#slab)">
            {/* what's behind, re-drawn through the lens filter */}
            <foreignObject x={0} y={0} width={1080} height={1920} filter="url(#glass)">
              <div style={{width: 1080, height: 1920, position: 'relative'}}><Backdrop f={f} /></div>
            </foreignObject>
            <rect x={x} y={y} width={SW} height={SH} rx={R} fill="#FFFFFF" opacity={0.16} />
            <rect x={x} y={y} width={SW} height={SH * 0.5} rx={R} fill="url(#sheen)" opacity={0.5} />
          </g>
          <defs>
            <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity={0.7} /><stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></linearGradient>
            <linearGradient id="rimg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.25} /><stop offset="1" stopColor="#0A8FB0" stopOpacity={0.6} /></linearGradient>
          </defs>
          <rect x={x + 1.5} y={y + 1.5} width={SW - 3} height={SH - 3} rx={R - 1.5} fill="none" stroke="url(#rimg)" strokeWidth={3} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
