# Shorts System

The exact pipeline behind our channel: type a topic, get a finished vertical Short with a talking host, scene
backgrounds, pop-up props, money effects, captions, sound effects and music. You own every video you make.

## Quick start (about 10 minutes)
1. Install Node.js 20+, Python 3.10+ and ffmpeg.
2. `./install.sh`
3. Open `.env`, paste your `ANTHROPIC_API_KEY`.
4. Preview: `.venv/bin/python make.py "what $10K a month actually looks like" --format dream --stills`
5. Full video: drop `--stills`. Your Short lands in `out/`.

## Commands
| You want | Run |
|---|---|
| New video from a topic | `.venv/bin/python make.py "<topic>" --format blueprint --host vance` |
| Pick the format | `--format blueprint` (expert explains the real plan) · `--format dream` (feel-rich lifestyle) |
| Pick the host | `--host vance` (Sterling Vance) · `--host tinker` (the stick man) |
| Change voice | `--voice fenrir` / `michael` / `puck` / `heart` (free, local) · `josh` / `kurk` (ElevenLabs) |
| Edit and re-render | edit `content/<slug>/script.json`, then `make.py --script content/<slug>/script.json` |
| Live editor | `npx remotion studio` |

## What's inside
- Two hosts with full pose banks (talking mouth + blinks): Sterling Vance (24 poses) and the stick man (55 poses).
- 30+ scene backgrounds (luxury, AI office, studio, stage, study, server room) and 70+ props.
- The engine: 6 camera shots, hard cuts, pop-ups, number slams, price tags with stamps, cash rain, balance counter,
  music lifts, word-by-word captions, safe-zone layout for Shorts/TikTok/Reels.
- Format templates (`templates/`) that encode our retention rules. Add your own `templates/<name>.md`.
- Members get a new host or template pack every month.

## Good to know
- A 1-minute render takes 15–30 minutes on a small laptop; faster machines are much quicker.
- Scripts are written by Claude using your API key; you pay Anthropic directly for usage.
- Read `LICENSE.md` — especially the Remotion licence note and the honesty rules for money content.
