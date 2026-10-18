#!/usr/bin/env bash
# Builds ~/nivor-adgen-share for sending over PairDrop, within the Chromebook's tiny free disk.
#   bash share.sh prep     -> big files hard-linked in (0 extra space) + kit + manifest
#   bash share.sh 1|2|3    -> builds batch N of the small files (deletes the previous batch first)
set -euo pipefail
cd "$HOME"
OUT="$HOME/nivor-adgen-share"
KIT="$HOME/adgen-move"
BIG=20000000   # files >= 20 MB are hard-linked, not archived

build_list() {   # same selection as pack.sh -> $1
  WITH_BADADS=1
  source <(sed -n '/^LIST=/,/^find .claude/p' "$KIT/pack.sh" | sed 's/^trap.*//')
  mv "$LIST" "$1"
}

case "${1:?prep | 1 | 2 | 3}" in
prep)
  rm -rf "$OUT"; mkdir -p "$OUT"
  build_list "$KIT/.all-files.txt"
  python3 - "$KIT/.all-files.txt" "$OUT" "$BIG" <<'EOF'
import os, sys, hashlib
lst, out, big = sys.argv[1], sys.argv[2], int(sys.argv[3])
small = open(os.path.join(os.path.dirname(lst), '.small-files.txt'), 'w')
man = open(os.path.join(out, 'big-files-manifest.txt'), 'w')
n = 0
for line in open(lst):
    p = line.rstrip('\n')
    if os.path.isfile(p) and not os.path.islink(p) and os.path.getsize(p) >= big:
        n += 1
        name = f"big{n:02d}__{os.path.basename(p)}"
        os.link(p, os.path.join(out, name))
        h = hashlib.sha256()
        with open(p, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
        man.write(f"{name}\t{h.hexdigest()}\t{p}\n")
    else:
        small.write(p + '\n')
print(f"linked {n} big files")
EOF
  cp "$KIT/SETUP-DELL.md" "$KIT/setup-dell.sh" "$KIT/restore-dell.sh" "$OUT/"
  ls -lh "$OUT" | head -50
  ;;
1|2|3)
  [[ -f "$KIT/.small-files.txt" ]] || { echo "run: bash share.sh prep"; exit 1; }
  rm -f "$OUT"/batch-*.tar.gz
  case "$1" in
    1) PAT='^stickman-skits/lab(/|$)' ;;
    2) PAT='^stickman-skits/(public|\.git)(/|$)' ;;
    3) PAT='INVERT' ;;
  esac
  if [[ $PAT == INVERT ]]; then
    grep -Ev '^stickman-skits/(lab|public|\.git)(/|$)' "$KIT/.small-files.txt" > "$KIT/.batch.txt"
  else
    grep -E "$PAT" "$KIT/.small-files.txt" > "$KIT/.batch.txt"
  fi
  tar --no-recursion -czf "$OUT/batch-$1-of-3.tar.gz" -T "$KIT/.batch.txt"
  ( cd "$OUT" && sha256sum "batch-$1-of-3.tar.gz" > "batch-$1-of-3.sha256" )
  ls -lh "$OUT/batch-$1-of-3.tar.gz"; df -h / | tail -1
  ;;
esac
