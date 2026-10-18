// Shapes shared by the script (content/<slug>/script.json), the TTS output (timeline.json) and the video.

export type Visual =
  | {type: 'title'; text: string; sub?: string}
  | {type: 'icon'; icon: string; label?: string; cue?: string}
  | {type: 'stat'; value: string; label: string; cue?: string} // cue = words that say the number, e.g. "about half"
  | {type: 'compare'; left: {icon: string; label: string}; right: {icon: string; label: string}}
  | {type: 'list'; title?: string; items: string[]; boxes?: boolean; tick?: number} // boxes: empty checkboxes (a comment poll); tick: item the marker ticks at the end
  | {type: 'myth'; text: string; cue?: string} // cue = the word where it gets crossed out
  | {type: 'icons'; icons: string[]; caption?: string; cues?: string[]; captionCue?: string} // cues[i] = phrase that triggers icon i; captionCue holds the caption back until that phrase (don't spoil a payoff)
  | {
      // A value-over-time graph drawn in marker: the picture of an idea (e.g. pain over a procedure).
      // series draw one after another (each optionally cued to a phrase); marks circle a point when their cue is said.
      type: 'curve';
      title?: string;
      yLabel?: string;
      xLabel?: string;
      series: {points: number[]; label?: string; color?: string; cue?: string}[]; // points: 0..1, evenly spaced in time
      marks?: {series?: number; at: number; label: string; cue?: string; pos?: [number, number]}[]; // at = point index (negative = from the end); pos = label centre as chart fraction [x, y]
      xTicks?: {at: number; label: string}[]; // tick labels under the x axis at point indexes (e.g. 60 s / 90 s)
    }
  | {
      // Bar chart drawn in marker: bars grow in (bounce + burst), value written on top. Honest axis from 0.
      type: 'bars';
      title?: string;
      max: number; // top of the scale (e.g. 10 for a 0–10 rating)
      unit?: string; // caption under the axis, e.g. "remembered unpleasantness (0–10)"
      bars: {label: string; value: number; color?: string; cue?: string}[];
    }
  | {type: 'blank'} // clears the board: the scene is made of beat.art
  | {type: 'keep'}; // leave the previous visual on the board (it keeps drawing cued elements)

export type Word = {w: string; start: number; end: number};

// Thumbnail-style opening header (reference channel @Prctical.Psychology: the thumbnail IS the first frame).
// lines: big caps; *word* = accent colour. promise: small handwritten parenthetical. Shown complete on frame 0,
// during the hook, and again in the outro when `outro` is true (so the last frame loops into the first).
export type ThumbHeader = {lines: string[]; promise?: string; accent?: string; outro?: boolean};

// Reference-style overlays (style guide §5/§7). pos/at are board units from the board centre (+x right, +y down).
// Generated art placed on the board (board units from the centre); see src/explainer/Art.tsx
// reveal 'static' = fully on screen from the window's first frame (the opening frame doubles as the thumbnail)
export type ArtItem = {src: string; x: number; y: number; w: number; cue?: string; reveal?: 'draw' | 'pop' | 'fade' | 'static'; idle?: 'float' | 'sway' | 'pulse' | 'none'};
export type Tone = 'red' | 'blue' | 'green' | 'yellow' | 'ink';
export type LabelSpec = {title: string; note?: string; tone?: Tone; pos: [number, number]; at?: [number, number]; cue?: string; size?: number; bend?: number};
export type BoxSpec = {text: string; tone?: Tone; pos: [number, number]; cue?: string; size?: number}; // text may contain \n

export type Beat = {
  text: string;
  visual?: Visual;
  sfx?: string; // an extra sound at the start of this beat (e.g. 'scratch', 'riser')
  gesture?: string; // override the narrator's gesture for this beat
  // Persistent canvas (Whiteboard): stay = when the next visual arrives, shrink this one onto the side shelf
  // instead of erasing it; wipe = this beat starts a new board phase (the eraser clears the shelf first).
  stay?: boolean;
  wipe?: boolean;
  host?: 'worried' | 'thinking' | 'phone' | 'relieved' | 'none'; // illustrated host from this beat on (carries forward; 'none' hides him)
  headline?: string; // change the headline box title from this beat on
  presenter?: string | {expr: string; cue?: string}[] | 'none';
  react?: string | {expr: string; cue?: string}[]; // Tinkerer stays on screen small (corner narrator) and reacts with these expressions // Tinkerer presenter (hook/outro): expression(s) from the bank; hides the board
  art?: ArtItem[]; // generated assets for this scene (drawn on by the marker), until the next new visual
  labels?: LabelSpec[]; // pointer labels: coloured TITLE + (note) + arrow; shown until the next new visual
  boxes?: BoxSpec[]; // Oswald stage / end-state boxes; shown until the next new visual
  start: number; // seconds
  end: number;
  words: Word[];
};

export type Timeline = {
  slug: string;
  title: string;
  voice: string;
  duration: number;
  beats: Beat[];
  mouth: number[]; // per-frame loudness 0..1 at 30fps
  source?: {url?: string; author?: string} | null;
  look?: 'classic' | 'smooth' | null;
  art?: {host?: boolean; marker?: boolean; paper?: 'gen' | 'code'} | null; // use generated host / marker / paper
  headline?: {kicker: string; title: string; hookOnly?: boolean; thumb?: ThumbHeader} | null; // hookOnly: shown during the opening presenter hook, then leaves // series headline box, e.g. DOMESTIC DYNAMICS: / THE MEMORY GAP // board style (src/explainer/style.ts)
  music?: string | null; // background bed in public/music/<name>.wav (very soft, ducked under speech)
};
