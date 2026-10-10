# Stickman Skits (Remotion)

Comedy stick-figure shorts, written as code.

```
npm run studio                                  # live preview + scrubbing in the browser
npx remotion render BananaSkit out/banana.mp4   # final 1080p30 MP4 (~1 min)
npx remotion still BananaSkit out/f.png --frame=120   # one frame, for checking a beat
npx remotion still PoseSheet out/poses.png      # every library pose on one sheet
```

## How a skit is built
- `src/rig/pose.ts`: a **Pose** is joint angles; `POSES` is the library (stand, wave, laugh, slip, lying…).
  The angle conventions are documented at the top of the file.
- `src/rig/skeleton.ts`: proportions (`RIG`) plus forward kinematics. Characters auto-ground, so the lowest point
  always touches the floor, minus `lift` for jumps and falls.
- `src/rig/StickMan.tsx`: draws a character: `pose`, `x`, `facing`, `expression`, `squash`, `hat`.
- `src/rig/animate.ts`: `poseAt` (pose keyframes), `valueAt` (number tracks), `walkPose`/`walkSpeed`
  (walk cycle without foot-sliding), `blend`, `shake`, easing presets (`EASE.pop` is the cartoony overshoot).
- `src/components/`: `Stage` (backdrop, floor, camera pan/zoom/shake), `SpeechBubble` (typewriter text),
  `ImpactText` ("WHUMP!"), props (`BananaPeel`, `DizzyStars`).
- `src/skits/BananaSkit.tsx`: the example. It opens with a **beat sheet** of named frame constants, so
  re-timing a joke means changing one number.

New skit: copy `BananaSkit.tsx`, write the beat sheet, register it in `src/Root.tsx`.

Expressions: neutral, smile, smug, shock, laugh, dizzy, flat, sad.
Sound is not wired yet. Add `<Audio src={staticFile('sfx/whump.mp3')} />` inside a `<Sequence from={...}>`
with files in `public/`.

---

# Psychology explainers (the main format)

**Main format = `Whiteboard`** (chosen 2026-10-09): a full-screen whiteboard where a marker pen visibly
writes every word and draws every doodle, synced to the narration, with word-highlighted captions and sound.
(`Explainer` = the earlier stickman-in-a-study variant, kept for reference.)

## Pipeline
```
.venv/bin/python scripts/find_posts.py          # 1. Reddit → content/CANDIDATES.md (ranked, ~1-min posts)
#                                                 2. write content/<slug>/script.json (adapt the post, add visuals)
.venv/bin/python scripts/tts.py <slug>           # 3. narration + timeline → public/content/<slug>/
npx remotion render Whiteboard out/<slug>.mp4 --props='{"slug":"<slug>"}'          # 4. final 1080p
npx remotion render Whiteboard out/draft.mp4 --props='{"slug":"<slug>"}' --scale=0.5   # quick draft
```
This box has 2 cores: a 1-minute video takes ~15 min at 1080p; use `--scale=0.5` for drafts.

## script.json
```json
{"title": "...", "voice": "ryan", "speed": 1.0,
 "source": {"url": "https://reddit.com/...", "author": "u/..."},
 "beats": [{"text": "1–2 sentences", "visual": {...}, "sfx": "riser", "gesture": "think"}]}
```
~170–180 words ≈ 1 minute. One beat = one idea = one board visual.

Visuals: `title{text,sub}` · `icon{icon,label}` · `stat{value,label}` (counts up) ·
`compare{left{icon,label},right{icon,label}}` · `list{title,items[]}` · `myth{text}` (crossed out + stamp) ·
`icons{icons[],caption}` · `keep` (leave the previous visual up).

Icons: brain lightbulb heart phone clock chartUp chartDown money eye people person check cross question
exclaim thought dopamine moon target spotlight battery flame star arrowRight (`src/explainer/doodles.tsx`).

Gestures (stickman `Explainer` only): explain palmsOut count think shrug openArms handsOnHips.

The pen: visuals report the tip position while they draw (`src/explainer/pen.tsx`); each visual draws
then writes, one thing at a time, so the pen never splits.

## Voice library (`scripts/tts.py --voices`)
ryan (US male, default) · amy (US female) · alan (UK male). Add more from huggingface.co/rhasspy/piper-voices.

## Sound library (`scripts/sfx.py` → public/sfx/)
pop click whoosh swoosh_up ding sparkle whump boing scratch tick riser wrong correct pencil —
synthesized, so no licensing. Visuals get default sounds automatically; `"sfx"` on a beat adds one.

## Reddit sources
Posts belong to their authors: adapt into our own words, fact-check, credit u/author + link in the description.
