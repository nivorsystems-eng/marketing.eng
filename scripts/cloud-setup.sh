#!/usr/bin/env bash
# Setup script for Claude Code cloud sessions (paste into the cloud environment's "Setup script", or run once by hand).
# Installs: ffmpeg + headless-Chrome libs, npm deps, the Python venv, the local Kokoro voice (rejoined from the
# repo's split parts), and Rhubarb Lip Sync. Safe to re-run.
set -euo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
SUDO=""; command -v sudo >/dev/null && SUDO="sudo"
if command -v apt-get >/dev/null; then
  $SUDO apt-get update -qq && $SUDO apt-get install -y -qq ffmpeg libnss3 libatk-bridge2.0-0 libgbm1 libxkbcommon0 libasound2t64 unzip >/dev/null 2>&1 \
    || $SUDO apt-get install -y -qq ffmpeg libnss3 libatk-bridge2.0-0 libgbm1 libxkbcommon0 unzip >/dev/null
fi
npm ci --no-fund --no-audit
python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q kokoro-onnx==0.6.1 onnxruntime numpy scipy pillow pypdf anthropic
mkdir -p voices/kokoro
[ -f voices/kokoro/kokoro-v1.0.timed.int8.onnx ] || cat voices/kokoro-parts/kokoro-v1.0.timed.int8.onnx.part* > voices/kokoro/kokoro-v1.0.timed.int8.onnx
cp -n voices/kokoro-parts/voices-v1.0.bin voices/kokoro/ 2>/dev/null || true
(cd voices/kokoro && sha256sum -c ../kokoro-parts/SHA256SUMS)
if [ ! -x tools/Rhubarb-Lip-Sync-1.13.0-Linux/rhubarb ]; then
  mkdir -p tools && curl -sL -o /tmp/rhubarb.zip https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.13.0/Rhubarb-Lip-Sync-1.13.0-Linux.zip \
    && unzip -q -o /tmp/rhubarb.zip -d tools && chmod +x tools/Rhubarb-Lip-Sync-1.13.0-Linux/rhubarb || echo "(rhubarb download blocked: lip sync falls back to open/closed)"
fi
npx remotion browser ensure >/dev/null 2>&1 || echo "(remotion browser download failed: check network access level)"
echo "cloud setup done"
