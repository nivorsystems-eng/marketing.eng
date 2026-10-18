# Shorts channel + Shorts System — project brief for Claude

Vertical 9:16 YouTube Shorts / TikTok / Reels made with Remotion (React) + Python tooling. The owner judges videos;
independent critic sub-agents review them; you (the engineer) build. Never publish or post anything without the owner.

## Current direction (updated 2026-10-12, latest wins)
- **Motion graphics only, no characters.** Two brands, never mixed: **Nivor** (B2B, "we market your SaaS"; done-for-you
  launch films, nivor.systems@gmail.com) and **Nivora** (Gen-Z money/life motion Shorts; sells the motion system as
  template packs at $25/mo).
- **Art direction: PRESS** (owner chose "B"): printed riso motion on paper or ink fields, 2 inks per scene, the number as
  hero, editorial type. Bible: `lab/references/press-style-bible.md`. Research: `lab/references/motion-research-2026-10-12.md`.
  Glass cards, glow and cyan-purple gradients are retired (public critic rubrics hard-fail them).
- Old engines (MoneyShort/Vance/Tinkerer, the dark `launch/` look) are kept for reference only.

## Toolbox: use every tool where it fits, by default, in every film
| Moment in the film | Tool (file) |
|---|---|
| Every cut | press pull `pullIn()` (NivorPress) + speed-ramp settle `rampStyle(f, beatIndex)` (launch/motion) + a cut sound tailored to where it lands (pitch, pan, filter, room of the destination; owner 2026-10-15: never the same transition sound twice; see scripts/sfx_launchfilm.py) |
| Any number on screen | `LiveNumber` (launch/kit): fact mode for fixed facts, accrue only for live totals; `hits` = its spoken word |
| Stressed word (≈1 per 1.5 s, script critic marks) | misregister punch `Overprint hits` (press) + camera `punch()` at 60% |
| Slam / redaction / stamp-like landing | `shake()` + `Redact` + stamp/whump SFX |
| Anything that lands | `Land` / `enter()` (0.92→1 spring, never scale(0)), then `alive()` idle while parked |
| Contrast pair ("not X") | guillotine or `Redact`, then cut to the winning word |
| Captions | `TapeCaptions` (press) in band y 1190–1320; hide where the words are already printed |
| Shading / texture inside a shape | halftone fill `dots()` / `Halftone` (inside shapes only) + `Sheet` fibres + `Grain` (one 2-frame clock) |
| Pattern interrupt | `MusicBed level="motion" stops=[...]` (0.35 s music drop) |
| Planning | `stillGaps()` logs event gaps > 45 f |
| After every render | `scripts/motion_audit.py out/X.mp4` (must PASS: no ≥1.5 s still window) → `scripts/master.py out/X.mp4` (−14 LUFS, BT.709) |
| Testing changes | stills / `--frames=a-b` clips; full render only when a cut is ready for the critics |

## Owner rules (keep these)
- Every beat CAUSES the next ("So / Which means / Because / And since / Then / But").
- Frame 0 is the thumbnail (header + host + scene, nothing popping in). Last frame loops into frame 0.
- No on-screen text that repeats the narration unless it's a key number.
- Open-world: the host must feel INSIDE the scene (same art style as backgrounds, contact shadow, scale by floor).
- Honest money: real numbers, labelled assumptions ("~8%/yr average · not guaranteed"), no invented earnings, no
  get-rich promises. Verify every figure (e.g. $500/mo @8% → first $100K ≈ 10.7 y; $2,000/mo 10 y ≈ $365.9K).
- Character consistency: generate poses as EDITS of one base image; check contact sheets before using.

## Telegram delivery (owner rule 2026-10-15)
EVERY rendered video goes to the owner's Telegram. `scripts/master.py` sends the master automatically (leads bot, via
`scripts/tg_send.py`; >48 MB gets a preview copy). Any render that skips master (draft clips, tests in ~/badads) →
`python3 scripts/tg_send.py <file.mp4> "caption"` right after it renders.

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
