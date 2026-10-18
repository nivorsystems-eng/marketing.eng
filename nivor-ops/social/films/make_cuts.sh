#!/usr/bin/env bash
# One NivorLaunchFilm render → every launch-week film file.
#   9:16 master (YouTube Shorts) · 4:5 feed crop y 240..1590 (LinkedIn, X) · Studies cut (8.4 s → end: opens on the balanced ledger) in both shapes
# Usage: social/films/make_cuts.sh ~/stickman-skits/out/NivorLaunchFilm-v1.mp4
set -euo pipefail
SRC=$1
HERE=$(cd "$(dirname "$0")" && pwd)
SK=~/stickman-skits
(cd "$SK" && .venv/bin/python scripts/motion_audit.py "$SRC" || true)
(cd "$SK" && .venv/bin/python scripts/master.py "$SRC")
M="${SRC%.mp4}-master.mp4"
enc=(-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart)
cp "$M" "$HERE/nivor-launch-film-9x16.mp4"
ffmpeg -y -loglevel error -i "$M" -vf "crop=1080:1350:0:240" "${enc[@]}" "$HERE/nivor-launch-film-4x5.mp4"
ffmpeg -y -loglevel error -ss 8.4 -i "$M" "${enc[@]}" -af "afade=t=in:d=0.25" "$HERE/nivor-studies-9x16.mp4"
ffmpeg -y -loglevel error -ss 8.4 -i "$M" -vf "crop=1080:1350:0:240" "${enc[@]}" -af "afade=t=in:d=0.25" "$HERE/nivor-studies-4x5.mp4"
ls -la "$HERE"/*.mp4
