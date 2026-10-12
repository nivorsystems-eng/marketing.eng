- 11–14 beats, 140–165 spoken words total (≈50–58 s). Each beat ≤ 15 spoken words. Write numbers as spoken words
  ("ten K", "two thousand") in `text`; use digits only on screen (slams, overlays).
- CAUSE → EFFECT: every beat after the first opens with a link word that refers to the beat before it
  (So / Which means / Because / And since / Then / But). No list of disconnected scenes.
- The FIRST beat's first pop is a `bg` (no cue): frame 0 is the thumbnail. `thumb_lines` = 2 short lines for the
  header shown on frame 0 (wrap ONE key word in *asterisks* to colour it).
- `presenter`: 1–3 poses per beat from the host pose list; the first has no cue, the others cue on a word spoken in that
  beat (`cue` = an exact word or short phrase from `text`). Change pose on stressed words.
- `shot`: one per sentence in the beat (wide | medium | mcu | close | thirds | ots). Never the same shot twice in a row
  across beats. Use `thirds` when an image pops (host left, image right), `close`/`mcu` for punchlines and reactions,
  `wide` for big reveals and charts, at most one `close` per 15 s.
- Pops (all positions are pixels on a 1080×1920 frame; keep x ≤ 940, y between 260 and 1300):
  - `bg`: switch the scene background (`src` from Backgrounds). `hero: true` for backgrounds that already contain the host
    (names starting `vh-`): the talking host hides while it shows. Use a new bg every 2–3 beats.
  - `img`: an image pops in on `cue` (`src` from Images, `x` ~740, `y` ~620, `w` 280–420, `burst: true` for big moments).
  - `slam`: big text on `cue` (`text` ≤ 14 chars, `y` 470, `color` like #2e9455 green / #d2443a red / #c98a00 gold, `hold` seconds).
  - `text`: small honest caveat line (`text`, `y` 300–700, `size` 50), e.g. "~8%/yr average · not guaranteed".
  - `tag`: price tag with a stamp (`text` like "$900/MO", `stamp` like "PAID"/"YOURS", `y` 430).
  - `rain`: cash rain at the peak (`cue`, `hold` 2–3). `music`: lift the music (`gain` 1.6–2.0, `hold` 2–3) or drop it (`gain` 0.15).
- No on-screen text that repeats what the voice already says unless it is a key number.
- Honesty: never invent earnings, never promise income, label every assumption on screen, keep all maths correct.
- End: one joke beat, then a comment/share beat (a question or "Comment <word>…").
