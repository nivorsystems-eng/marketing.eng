// Shapes shared by the script (content/<slug>/script.json), the TTS output (timeline.json) and the video.

export type Visual =
  | {type: 'title'; text: string; sub?: string}
  | {type: 'icon'; icon: string; label?: string; cue?: string}
  | {type: 'stat'; value: string; label: string; cue?: string} // cue = words that say the number, e.g. "about half"
  | {type: 'compare'; left: {icon: string; label: string}; right: {icon: string; label: string}}
  | {type: 'list'; title?: string; items: string[]}
  | {type: 'myth'; text: string; cue?: string} // cue = the word where it gets crossed out
  | {type: 'icons'; icons: string[]; caption?: string; cues?: string[]} // cues[i] = phrase that triggers icon i
  | {type: 'keep'}; // leave the previous visual on the board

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
