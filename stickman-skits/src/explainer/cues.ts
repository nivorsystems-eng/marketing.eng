// Sync board writing to the narration: find WHEN a phrase is spoken inside a visual's time window.

/** A spoken word, timed in frames relative to the visual's first frame. */
export type CueWord = {t: string; f0: number; f1: number};

export const norm = (w: string) => w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9'%]/g, '');

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'your', 'my', 'is', 'it', 'for', 'you', 'i']);

const same = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

export type Cue = {i0: number; i1: number; f0: number; f1: number};

/**
 * Locate `phrase` in the spoken words (searching from word index `from`).
 * Anchors on the phrase's first content word, extends back over leading words that match the phrase
 * ("the" + "promotion") and forward over the rest, tolerating extra spoken words ("the PERFECT relationship").
 */
export const findPhrase = (words: CueWord[], phrase: string, from = 0): Cue | null => {
  const toks = phrase.split(/\s+/).map(norm).filter(Boolean);
  const content = toks.filter((t) => !STOP.has(t));
  const anchor = content[0] ?? toks[0];
  if (!anchor) return null;
  const ai = words.findIndex((w, i) => i >= from && same(w.t, anchor));
  if (ai < 0) return null;
  // extend back over leading phrase tokens ("the", "your"...)
  let i0 = ai;
  let k = toks.indexOf(anchor) - 1;
  while (k >= 0 && i0 - 1 >= from && same(words[i0 - 1].t, toks[k])) {
    i0--;
    k--;
  }
  // extend forward: last content token found within a small window
  let i1 = ai;
  const rest = content.slice(1);
  for (const t of rest) {
    const j = words.findIndex((w, i) => i > i1 && i <= i1 + 3 && same(w.t, t));
    if (j >= 0) i1 = j;
  }
  return {i0, i1, f0: words[i0].f0, f1: words[i1].f1};
};

/** First spoken occurrence of any of `options` (for "isn't"/"not" style triggers). */
export const findAny = (words: CueWord[], options: string[], from = 0): Cue | null => {
  const set = options.map(norm);
  const i = words.findIndex((w, k) => k >= from && set.includes(w.t));
  return i < 0 ? null : {i0: i, i1: i, f0: words[i].f0, f1: words[i].f1};
};

/** Writing window for a cued phrase: start a hair before it's said, finish as it's said (min/max length). */
export const writeWindow = (c: Cue, lead = 3, minLen = 10, maxLen = 26): [number, number] => {
  const a = Math.max(0, c.f0 - lead);
  const len = Math.min(maxLen, Math.max(minLen, c.f1 - c.f0 + 2));
  return [a, a + len];
};
