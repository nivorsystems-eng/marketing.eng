#!/usr/bin/env bash
# Shorts System installer (Linux / macOS / WSL). Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")"
need() { command -v "$1" >/dev/null 2>&1 || { echo "✗ $1 is missing: $2"; exit 1; }; }
need node   "install Node.js 20+ from https://nodejs.org"
need npx    "comes with Node.js"
need python3 "install Python 3.10+ from https://python.org"
need ffmpeg "install ffmpeg (macOS: brew install ffmpeg · Ubuntu: sudo apt install ffmpeg)"
node -e 'process.exit(parseInt(process.versions.node)>=20?0:1)' || { echo "✗ Node.js 20+ required"; exit 1; }
echo "→ installing the video engine (npm)…";      npm install --no-fund --no-audit
echo "→ creating the Python environment…";        python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r requirements.txt
[ -f .env ] || { cp .env.example .env; echo "→ created .env: add your ANTHROPIC_API_KEY"; }
echo "→ checking the renderer (downloads a headless browser on first run)…"
npx remotion browser ensure >/dev/null 2>&1 || echo "  (Linux: if renders fail, run: sudo apt install libnss3 libatk-bridge2.0-0 libgbm1)"
echo
echo "✓ Installed. Next:"
echo "  1. Put your ANTHROPIC_API_KEY in .env"
echo "  2. .venv/bin/python make.py \"what \$10K a month actually looks like\" --format dream --stills"
