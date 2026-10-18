# Free-sample autopilot

**Flow:** site form → Airtable → (cron, 1 min) `pipeline.py tick`
1. **Review:** `claude -p` + web reads the lead's site and returns a verdict: real product, can pay, would buy. Prompt: `REVIEW_PROMPT.md`.
2. **Not a fit:** Telegram card (lead bot) with **✉️ Send polite reply** or **Ignore**.
3. **Hook + brand (before any code):** `HOOK_PROMPT.md` writes 5 hooks across different tactics × mechanics (libraries vendored
   in `creative/vendor/`: Motion creative-strategy-skills + marketingskills hook-system, MIT), scores them and picks one. It
   avoids the last 6 samples' tactics, cites `creative/patterns.md`, and posts the pick to Telegram. `brand_extract.py` pulls their
   real fonts, colours and logo → `out/<slug>/brand/brand.json`. Both fail open.
4. **Worth a sample:** the coding agent (`claude -p` in ~/stickman-skits, brief `AGENT_BRIEF.md`) researches the product and codes a custom
   10-s hook comp (`src/samples/<Pascal>Sample.tsx`, registered in `src/samples/registry.ts`), tailored sound
   (`scripts/sfx_samples/<slug>.py`) and a full outline (`out/<slug>/outline.md`).
5. **Render:** the pipeline bundles and renders (muted) → muxes the wav → motion audit (one agent fix pass on FAIL) → master.
6. **Your OK:** Telegram card with the video + outline: **✅ Send**, **🔁 Redo** (reply with a note, or "go"), or **🗑 Drop**.
7. **✅ Send:** email from nivor.systems@gmail.com with the hook attached + the outline; Airtable Status → Sample sent.

Nothing reaches a prospect without your tap.

**Commands:** `python3 pipeline.py status` · `retry <recId>` (after a failure) · `review <recId>` (test the reviewer, prints only)
· `baseline` (mark all current leads as handled).
**Logs:** `state/tick.log`, `state/worker.log`. **State:** `state/jobs.json`.
**Locks:** one worker at a time (`state/worker.lock`); every Chrome job (agent stills, renders) waits on
`~/stickman-skits/.render-tmp/render.lock`, so manual renders should take the same lock (`flock <lock> <render cmd>`).
**Model:** default Claude Code model; override with `settings.json` → `"samples": {"model": "..."}`.
**Cost:** each sample uses one review run (~1 min) plus one agent build (~20–40 min of Claude Code usage) plus ~10 min of render.

**Launch Pattern Library** (`creative/patterns/`, compiled to `creative/patterns.md`): real launch films taken apart into
reusable moves (method: marketingskills edit-anatomy). Add one with
`python3 teardown.py add <x.com/youtube/mp4 url> --id <slug> --credit "<who, where, date>"` (~5 min; ffmpeg cuts/silences +
headless Claude reads the frames; keeps frames + anatomy.json only). `teardown.py list` · `teardown.py build`.
The hook stage picks patterns from it, and the agent applies the `signature_moves`. Grow it every week (each Launch Teardown → `add`).
**Motion kit:** `~/stickman-skits/src/launch/shotcraft/` (PageCam, DigitRoll, FlashCut, VerticalTicker; Apache-2.0).
