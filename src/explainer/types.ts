// Shapes shared by the script (content/<slug>/script.json), the TTS output (timeline.json) and the video.

export type Visual =
  | {type: 'title'; text: string; sub?: string}
  | {type: 'icon'; icon: string; label?: string; cue?: string}
  | {type: 'stat'; value: string; label: string; cue?: string} // cue = words that say the number, e.g. "about half"
  | {type: 'compare'; left: {icon: string; label: string}; right: {icon: string; label: string}}
  | {type: 'list'; title?: string; items: string[]}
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
  | {type: 'keep'}; // leave the previous visual on the board (it keeps drawing cued elements)

export type Word = {w: string; start: number; end: number};

export type Beat = {
  text: string;
  visual?: Visual;
  sfx?: string; // an extra sound at the start of this beat (e.g. 'scratch', 'riser')
  gesture?: string; // override the narrator's gesture for this beat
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
};
