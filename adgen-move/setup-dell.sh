#!/usr/bin/env bash
# Run on the Dell inside Ubuntu (WSL2 or native), from the folder holding the nivor-adgen parts.
#   bash setup-dell.sh
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
OLD_HOME=/home/rj2985728

if [[ "${SKIP_UNPACK:-0}" != 1 ]]; then
  echo "== 1/6 verify + unpack into $HOME"
  ( cd "$SRC" && sha256sum -c nivor-adgen.sha256 )
  cat "$SRC"/nivor-adgen.tar.part-* | tar -xf - -C "$HOME"
fi

echo "== 2/6 system packages"
sudo apt-get update
sudo apt-get install -y ffmpeg sqlite3 python3 python3-venv python3-pip git curl util-linux cron \
  espeak-ng fonts-noto fonts-noto-color-emoji \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 \
  libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libcairo2 2>/dev/null \
|| sudo apt-get install -y ffmpeg sqlite3 python3 python3-venv python3-pip git curl util-linux cron \
  espeak-ng fonts-noto libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
  libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2

echo "== 3/6 Node 20 (Remotion 4.0.522 was built on v20.19)"
if ! node -v 2>/dev/null | grep -q '^v20'; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
( cd "$HOME/stickman-skits" && npm ci )

echo "== 4/6 Python venvs"
python3 -m venv "$HOME/stickman-skits/.venv"
"$HOME/stickman-skits/.venv/bin/pip" install -r "$HOME/adgen-move/requirements-stickman.txt"
python3 -m venv "$HOME/nivor-ops/.venv"
"$HOME/nivor-ops/.venv/bin/pip" install -r "$HOME/adgen-move/requirements-nivor-ops.txt"
chmod +x "$HOME"/stickman-skits/tools/Rhubarb-Lip-Sync-*/rhubarb 2>/dev/null || true

echo "== 5/6 fix hard-coded paths (only if your username differs)"
if [[ "$HOME" != "$OLD_HOME" ]]; then
  grep -rlF "$OLD_HOME" "$HOME/nivor-ops" "$HOME/stickman-skits/scripts" "$HOME/stickman-skits/src" \
       "$HOME/stickman-skits/CLAUDE.md" "$HOME/adgen-move/crontab-adgen.txt" 2>/dev/null \
    | grep -v '/.git/' | xargs -r sed -i "s#$OLD_HOME#$HOME#g"
  # Claude Code keys project memory by the folder path
  NEW_KEY="$(echo "$HOME" | sed 's#/#-#g')"
  mkdir -p "$HOME/.claude/projects/$NEW_KEY"
  cp -rn "$HOME/.claude/projects/-home-rj2985728/memory" "$HOME/.claude/projects/$NEW_KEY/" || true
fi

echo "== 6/6 Claude Code CLI (the sample autopilot calls 'claude -p')"
command -v claude >/dev/null || curl -fsSL https://claude.ai/install.sh | bash

cat <<EOF

Setup done. Still to do by hand (see SETUP-DELL.md):
  1. run 'claude' once and log in
  2. smoke test:  cd ~/stickman-skits && npx remotion still NivorOutroV3 ~/badads/dell-test.png --frame=60
  3. ONLY after the Chromebook crons are off:  crontab ~/adgen-move/crontab-adgen.txt
EOF
