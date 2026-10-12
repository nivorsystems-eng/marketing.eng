#!/usr/bin/env python3
"""
Build a Nivora template pack: every element × variant from src/nivora/Elements.tsx rendered as
  green/<element>-<variant>.mp4   chroma-green H.264 (works in CapCut, Canva, any editor: overlay + chroma key)
  alpha/<element>-<variant>.mov   transparent ProRes 4444 (Premiere, Final Cut, DaVinci, After Effects)   [--alpha]
plus the hooks & script templates and the how-to guide, zipped to dist/nivora-packs/<pack>.zip.

  .venv/bin/python scripts/nivora_pack.py money-motion-v1 [--alpha] [--only counter,stamp] [--preview]
--preview renders one still per element into the pack folder (fast check) instead of videos.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# the element list mirrors src/nivora/Elements.tsx ELEMENTS (ids, frames, variants) — read it from the source
SRC = (ROOT / "src" / "nivora" / "Elements.tsx").read_text()
ENTRY = re.compile(r"'([a-z-]+)':\s*\{component:\s*\w+,\s*frames:\s*(\d+),\s*variants:\s*\[([^\]]*)\]\}")


def elements() -> list[tuple[str, int, list[str]]]:
    out = []
    for m in ENTRY.finditer(SRC):
        variants = [v.strip().strip("'\"") for v in re.findall(r"'[^']*'|\"[^\"]*\"", m.group(3))]
        out.append((m.group(1), int(m.group(2)), variants))
    return out


def slug(v: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", v.split("|")[0].lower().replace("$", "usd")).strip("-") or "v"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("pack")
    ap.add_argument("--alpha", action="store_true", help="also render transparent ProRes 4444 .mov files")
    ap.add_argument("--only", help="comma-separated element ids")
    ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    out = ROOT / "dist" / "nivora-packs" / a.pack
    (out / "green").mkdir(parents=True, exist_ok=True)
    tmp = ROOT / ".render-tmp"
    tmp.mkdir(exist_ok=True)
    env = {**os.environ, "TMPDIR": str(tmp)}
    bundle = tmp / "nivora-bundle"
    subprocess.run(["npx", "remotion", "bundle", "src/index.ts", f"--out-dir={bundle}", "--log=error"], cwd=ROOT, env=env, check=True)
    only = set(a.only.split(",")) if a.only else None
    n = 0
    for eid, frames, variants in elements():
        if only and eid not in only:
            continue
        for v in variants:
            name = f"{eid}-{slug(v)}"
            props = json.dumps({"variant": v, "bg": "green"})
            if a.preview:
                subprocess.run(["npx", "remotion", "still", str(bundle), f"NV-{eid}", str(out / f"{name}.png"), f"--props={props}",
                                f"--frame={frames - 1}", "--scale=0.25", "--timeout=120000", "--log=error"], cwd=ROOT, env=env, check=True)
            else:
                subprocess.run(["npx", "remotion", "render", str(bundle), f"NV-{eid}", str(out / "green" / f"{name}.mp4"), f"--props={props}",
                                "--codec=h264", "--crf=18", "--concurrency=1", "--timeout=120000", "--log=error"], cwd=ROOT, env=env, check=True)
                if a.alpha:
                    (out / "alpha").mkdir(exist_ok=True)
                    subprocess.run(["npx", "remotion", "render", str(bundle), f"NV-{eid}", str(out / "alpha" / f"{name}.mov"),
                                    f"--props={json.dumps({'variant': v, 'bg': 'none'})}", "--codec=prores", "--prores-profile=4444",
                                    "--image-format=png", "--pixel-format=yuva444p10le", "--concurrency=1", "--timeout=120000", "--log=error"],
                                   cwd=ROOT, env=env, check=True)
            n += 1
            print(f"  {name}")
    if not a.preview:
        for f in (ROOT / "nivora" / "pack-docs").glob("*"):
            shutil.copy(f, out / f.name)
        shutil.make_archive(str(out), "zip", out.parent, out.name)
        print(f"{n} elements → {out}.zip")
    else:
        print(f"{n} preview stills → {out}")


if __name__ == "__main__":
    main()
