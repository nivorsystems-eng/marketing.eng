import {loadFont as loadFredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as loadMarker} from '@remotion/google-fonts/PermanentMarker';

// Captions: round, friendly, very legible on phones. Board: marker handwriting.
export const CAPTION_FONT = loadFredoka('normal', {weights: ['600', '700'], subsets: ['latin']}).fontFamily;
export const MARKER_FONT = loadMarker('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
