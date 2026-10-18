import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';

// Fonts are vendored in public/fonts/ (licences alongside) so rendering never needs the network:
// deterministic output, and it works inside the Creator Lab sandbox (no network namespace).
// Captions: round, friendly, very legible on phones. Board: marker handwriting.
export const CAPTION_FONT = 'Fredoka';
export const MARKER_FONT = 'Permanent Marker';
// Boxed headers (headline, stage/end-state boxes, table headers): bold condensed sans (owner choice 2026-10-10).
export const HEADER_FONT = 'Oswald';

const FACES: {family: string; file: string; weight: string}[] = [
  {family: CAPTION_FONT, file: 'fonts/Fredoka-latin.woff2', weight: '300 700'}, // variable font
  {family: MARKER_FONT, file: 'fonts/PermanentMarker-latin.woff2', weight: '400'},
  {family: HEADER_FONT, file: 'fonts/Oswald-latin.woff2', weight: '200 700'}, // variable font (OFL)
];

if (typeof document !== 'undefined') {
  for (const {family, file, weight} of FACES) {
    const handle = delayRender(`Loading font ${family}`);
    const face = new FontFace(family, `url(${staticFile(file)}) format('woff2')`, {weight});
    face
      .load()
      .then(() => {
        (document.fonts as unknown as {add: (f: FontFace) => void}).add(face); // in Chrome; missing from this TS lib
        continueRender(handle);
      })
      .catch((err) => cancelRender(err)); // a missing font must fail the render, not silently fall back
  }
}
