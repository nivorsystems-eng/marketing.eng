#!/usr/bin/env python3
"""
Cut a generated asset off its plain cream background → transparent PNG for Remotion.

Only background CONNECTED to the image border is removed (a flood fill from the edges), so light areas inside the
subject (a phone screen, a white sign) stay solid. Edges get a 1 px soft alpha, and the result is cropped to the
subject plus a small margin.
  .venv/bin/python scripts/cutout.py assets/gen/<name>.png [--tol 34] [--out public/assets/<name>.png]
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
KEY = (255, 0, 255)


def cutout(src: Path, out: Path, tol: int = 34, margin: int = 12, crop: bool = True) -> Path:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    work = im.copy()
    # flood from many border points so a subject touching one edge can't block the fill
    for x in range(0, w, max(1, w // 16)):
        for y in (0, h - 1):
            if work.getpixel((x, y)) != KEY:
                ImageDraw.floodfill(work, (x, y), KEY, thresh=tol)
    for y in range(0, h, max(1, h // 16)):
        for x in (0, w - 1):
            if work.getpixel((x, y)) != KEY:
                ImageDraw.floodfill(work, (x, y), KEY, thresh=tol)
    a = np.asarray(work)
    bg = (a[..., 0] == 255) & (a[..., 1] == 0) & (a[..., 2] == 255)
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8))
    # shrink 1 px (kills the cream halo), then soften the edge
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = im.convert("RGBA")
    rgba.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if box and crop:
        x0, y0, x1, y1 = box
        rgba = rgba.crop((max(0, x0 - margin), max(0, y0 - margin), min(w, x1 + margin), min(h, y1 + margin)))
    out.parent.mkdir(parents=True, exist_ok=True)
    rgba.save(out)
    # ink layer for the marker draw-on: the dark outline pixels only (Remotion draws these first, then floods colour)
    px = np.asarray(rgba).astype(int)
    lum = 0.3 * px[..., 0] + 0.59 * px[..., 1] + 0.11 * px[..., 2]
    ink_a = np.clip((120 - lum) / 50, 0, 1) * (px[..., 3] / 255)
    ink = np.zeros_like(px)
    ink[..., 0], ink[..., 1], ink[..., 2] = 0x2b, 0x2b, 0x2b
    ink[..., 3] = (ink_a * 255).astype(int)
    Image.fromarray(ink.astype(np.uint8), "RGBA").save(out.with_name(out.stem + "-ink.png"))
    kept = float((np.asarray(alpha) > 128).mean())
    print(f"{out.relative_to(ROOT)}  {rgba.size[0]}x{rgba.size[1]}  subject {kept:.0%} of the frame")
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("--tol", type=int, default=34)
    ap.add_argument("--out")
    ap.add_argument("--nocrop", action="store_true", help="keep the full canvas (aligned frame banks)")
    a = ap.parse_args()
    s = Path(a.src).resolve()
    cutout(s, Path(a.out).resolve() if a.out else ROOT / "public" / "assets" / s.name, a.tol, crop=not a.nocrop)
