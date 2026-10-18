import React from 'react';
import {Easing} from 'remotion';

/** Board look. 'classic' = the original marker style (boil jitter, overshoot pops, eraser wipe).
 *  'smooth' (owner request 2026-10-10: "smooth, satisfying, everything flows"): eased overlapping strokes,
 *  per-shape fills, feathered handwriting, gentle settles instead of pops, soft fades instead of the eraser. */
export type BoardStyle = 'classic' | 'smooth';
export const StyleCtx = React.createContext<BoardStyle>('classic');
export const useBoardStyle = () => React.useContext(StyleCtx);

export const easeInOut = Easing.inOut(Easing.cubic);
export const easeOut = Easing.out(Easing.cubic);
