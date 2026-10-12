# Shorts channel + Shorts System — project brief for Claude

Vertical 9:16 YouTube Shorts / TikTok / Reels made with Remotion (React) + Python tooling. The owner judges videos;
independent critic sub-agents review them; you (the engineer) build. Never publish or post anything without the owner.

## Current direction (2026-10-12)
- **Lead host: Sterling Vance** (comic-style suave man, mustache, black suit, burgundy turtleneck) — pose bank
  `public/assets/vance/` + `src/explainer/vance-bank.json` (36 poses incl. walk1–4, turnright, *_mid in-betweens,
  9-shape lip sync visemes vB–vH). Built by `scripts/vancebank.py` from `assets/gen/vance-idle.png`.
- Second host: the Tinkerer stick man (`tinker-bank.json`, `scripts/tinkerbank.py`).
- **Composition: `MoneyShort`** (`src/explainer/MoneyShort.tsx`) = Hormozi-style edit: hard cuts per sentence across 6 shots
  (wide/medium/mcu/close/thirds/ots, per-host head-based framing), pops (img/slam/text/bg/tag/rain/music/ladder),
  captions, SFX, music lifts, contact shadow, head layer + body physics + walk (`Presenter.tsx`).
- Formats (never merge them): **blueprint** (Vance explains what it actually takes — AI/money), **dream** (sell hope:
  "if you made $10K a month this would be your life"; luxury, partner, spoiling family/friends; ~5 s of real investing
  advice right before the end, then a joke, then comment/share line), and talk-to-viewer teaching.
- Products: `kit/` = the sellable "Shorts System" ($19 Creator / $29 Pro subscription plan in `kit/GAMEPLAN.md`);
  `kit/build.sh <ver>` → `dist/`.

## Owner rules (keep these)
- Every beat CAUSES the next ("So / Which means / Because / And since / Then / But").
- Frame 0 is the thumbnail (header + host + scene, nothing popping in). Last frame loops into frame 0.
- No on-screen text that repeats the narration unless it's a key number.
- Open-world: the host must feel INSIDE the scene (same art style as backgrounds, contact shadow, scale by floor).
- Honest money: real numbers, labelled assumptions ("~8%/yr average · not guaranteed"), no invented earnings, no
  get-rich promises. Verify every figure (e.g. $500/mo @8% → first $100K ≈ 10.7 y; $2,000/mo 10 y ≈ $365.9K).
- Character consistency: generate poses as EDITS of one base image; check contact sheets before using.

## How to run
- Script: `content/<slug>/script.json` → narration `.venv/bin/python scripts/tts.py <slug>` (writes
  `public/content/<slug>/{voice.wav,timeline.json}`; visemes via Rhubarb for host "vance") → render:
  `TMPDIR=$PWD/.render-tmp npx remotion render src/index.ts MoneyShort out/<name>.mp4 --props='{"slug":"<slug>"}' --concurrency=1 --timeout=120000`
- Check work with stills first: `npx remotion still ... --frame=N --scale=0.3` and read the PNGs.
- Small machines: /tmp may be RAM — always set TMPDIR to disk; concurrency 1.

## Cloud / fresh machine
Run `scripts/cloud-setup.sh` once (it is also the cloud environment's setup script): installs ffmpeg + Chrome libs,
npm deps, `.venv`, rejoins the local Kokoro voice from `voices/kokoro-parts/` (split to fit GitHub's 100 MB limit)
into `voices/kokoro/`, and downloads Rhubarb Lip Sync into `tools/`.

## Not in git (download/regenerate)
- Secrets: `.env` (POLLINATIONS_KEY for scripts/genimg.py). ElevenLabs via `elevenlabs auth login` (voice "kurk" = Ryan Kurk).
- Raw image-model outputs (`assets/*/*-raw.*`), renders (`out/`), lab runs (`lab/runs/`).
