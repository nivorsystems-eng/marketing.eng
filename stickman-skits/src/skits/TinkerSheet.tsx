import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {Tinkerer} from '../explainer/Tinkerer';

// Model sheet for the code-drawn host vs the generated reference (check the look before animating).
export const TinkerSheet: React.FC = () => (
  <AbsoluteFill style={{background: '#f6f1e3'}}>
    <Img src={staticFile('frames/tinker-ref.png')} style={{position: 'absolute', left: 20, top: 20, width: 760, height: 506}} />
    <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
      <Tinkerer x={950} y={980} scale={0.75} view="front" expr="smile" mouth={0} frame={10} />
      <Tinkerer x={1210} y={980} scale={0.75} view="front" expr="grin" mouth={0.7} frame={10} front={{x: 118, y: -480}} frontMarker={-80} frontBend={1} />
      <Tinkerer x={1460} y={980} scale={0.75} view="side" expr="focus" mouth={0} frame={10} front={{x: 196, y: -500}} frontMarker={-20} frontBend={1} />
      <Tinkerer x={1720} y={980} scale={0.75} view="front" expr="surprised" mouth={0} frame={10} front={{x: 130, y: -380}} back={{x: -130, y: -380}} />
    </svg>
  </AbsoluteFill>
);
