# Stickman Skits (Remotion)

**Current product: ~1-minute psychology WHITEBOARD explainers** (composition `Whiteboard`: full-screen board,
marker draws everything, no characters). Owner rule since 2026-10-10: **no stick figures** in channel videos.
Training happens in the Creator Lab: see `lab/README.md`. It is the source of truth for the production playbook.

```
npm run studio                                    # live preview + scrubbing in the browser
npx remotion still DoodleSheet out/doodles.png    # every board doodle on one sheet: check new drawings
```

Retired (2026-10-10): the stick-figure comedy skits (`BananaSkit`), the stickman-narrator `Explainer` and
`PoseSheet` are no longer registered in `src/Root.tsx`. Their code (`src/rig`, `src/skits`, `Narrator.tsx`, `Room.tsx`)
stays only because the whiteboard still imports shared pieces (`BOARD`, `boardSchedule`, `Soundtrack`). Old outputs
are in `out/archive/`.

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
