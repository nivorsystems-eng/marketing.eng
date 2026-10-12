#!/usr/bin/env python3
"""Regenerate src/explainer/art-manifest.json (pixel sizes of public/assets/*.png; keeps the marker tip)."""
import json
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
out = ROOT / "src" / "explainer" / "art-manifest.json"
m = {}
for f in sorted((ROOT / "public" / "assets").glob("*.png")):
    if f.stem.endswith("-ink"):
        continue
    im = Image.open(f)
    m[f.stem] = {"w": im.width, "h": im.height}
if "marker" in m:
    a = np.asarray(Image.open(ROOT / "public" / "assets" / "marker.png"))[..., 3]
    ys, xs = np.nonzero(a > 200)
    i = int(np.argmax(ys - xs))  # lower-left extreme = felt tip
    m["marker"]["tip"] = [int(xs[i]), int(ys[i])]
out.write_text(json.dumps(m, indent=1))
print(f"{len(m)} assets → {out.relative_to(ROOT)}")
