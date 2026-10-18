#!/usr/bin/env bash
# Packs the whole Nivor ad generator into DEST as nivor-adgen.tar.part-aa, -ab, ...
# (3.9 GB parts so it fits FAT32 USB sticks). Rebuildable stuff is left out:
# node_modules, .venv, __pycache__, render frame dumps, browser profiles.
#   usage: bash pack.sh /mnt/chromeos/removable/<USB>        (or a shared Drive folder)
#          bash pack.sh <dest> --no-badads                   (skip ~/badads test/final renders)
set -euo pipefail
DEST="${1:?give a destination folder (USB or shared Google Drive folder)}"
WITH_BADADS=1; [[ "${2:-}" == "--no-badads" ]] && WITH_BADADS=0
cd "$HOME"
mkdir -p "$DEST"

LIST="$(mktemp)"
trap 'rm -f "$LIST"' EXIT
EXCL=( -name node_modules -o -name .venv -o -name venv -o -name __pycache__ -o -name .pytest_cache
       -o -name 'puppeteer_dev_chrome_profile-*' -o -name 'remotion-*-assets*' -o -name claude-1000 )

# stickman-skits (Remotion films, voices, lab, dist, finals, git history) minus .render-tmp
find stickman-skits \( "${EXCL[@]}" -o -path stickman-skits/.render-tmp \) -prune -o -print >> "$LIST"
# .render-tmp: keep run scripts / backups / logs, drop the big frame dumps
find stickman-skits/.render-tmp \( "${EXCL[@]}" \) -prune -o -type f -size -5M \
  \( -name '*.sh' -o -name '*.py' -o -name '*.ts' -o -name '*.tsx' -o -name '*.bak' -o -name '*.txt' \
     -o -name '*.json' -o -name '*.md' -o -name '*.log' \) -print >> "$LIST"
# nivor-ops (sample autopilot, inbox, social, .env keys, state)
find nivor-ops \( "${EXCL[@]}" \) -prune -o -print >> "$LIST"
# finals + tests
if [[ $WITH_BADADS == 1 ]]; then find badads \( "${EXCL[@]}" \) -prune -o -print >> "$LIST"; fi
# Claude memory + settings, and this kit
find .claude/projects/-home-rj2985728/memory .claude/settings.json adgen-move -print >> "$LIST" 2>/dev/null || true

echo "Files: $(wc -l < "$LIST")"
echo "Writing to $DEST ..."
tar --no-recursion -cf - -T "$LIST" | split -b 3900M -d - "$DEST/nivor-adgen.tar.part-"
( cd "$DEST" && sha256sum nivor-adgen.tar.part-* > nivor-adgen.sha256 )
cp "$HOME/adgen-move/SETUP-DELL.md" "$HOME/adgen-move/setup-dell.sh" "$DEST/"
ls -lh "$DEST"
echo "Done. Copy everything in $DEST to the Dell."
