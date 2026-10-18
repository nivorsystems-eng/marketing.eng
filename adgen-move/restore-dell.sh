#!/usr/bin/env bash
# On the Dell (Ubuntu / WSL): put every file you received from PairDrop in one folder
# (unzip PairDrop's zip if it gave you one), cd into it, then:  bash restore-dell.sh
set -euo pipefail
SRC="$(pwd)"
OLD_HOME=/home/rj2985728

for n in 1 2 3; do
  f="$SRC/batch-$n-of-3.tar.gz"
  [[ -f $f ]] || { echo "MISSING batch-$n-of-3.tar.gz"; exit 1; }
  sha256sum -c "$SRC/batch-$n-of-3.sha256"
  tar -xzf "$f" -C "$HOME"
done

bad=0
while IFS=$'\t' read -r name sum path; do
  path="${path/#$OLD_HOME/$HOME}"
  [[ -f "$SRC/$name" ]] || { echo "MISSING $name"; bad=1; continue; }
  echo "$sum  $SRC/$name" | sha256sum -c --quiet - || { echo "CORRUPT $name"; bad=1; continue; }
  mkdir -p "$HOME/$(dirname "$path")"
  mv "$SRC/$name" "$HOME/$path"
done < "$SRC/big-files-manifest.txt"
[[ $bad == 0 ]] || { echo "Re-send the files above, then run again."; exit 1; }

echo "All files restored. Running setup..."
SKIP_UNPACK=1 bash "$SRC/setup-dell.sh"
