#!/usr/bin/env python3
"""Key a green-screen AI clip (e.g. Wan 3.0 talking host) to an RGBA image / frame sequence.
Distance-in-RGB key with a soft edge + green despill; keeps dark suits solid (ffmpeg chromakey ignores luma).
  python scripts/greenkey.py in.png out.png            # one frame
  python scripts/greenkey.py clip.mp4 outdir/          # every frame → outdir/f00001.png (+ audio stays in the mp4)
"""
from __future__ import annotations
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image


def key(rgb: np.ndarray, kc: np.ndarray) -> np.ndarray:
    f = rgb.astype(np.float32)
    d = np.linalg.norm(f - kc, axis=-1)
    # green dominance: how much greener than red/blue a pixel is (backgrounds high, suit/skin low)
    gd = f[..., 1] - np.maximum(f[..., 0], f[..., 2])
    a = np.clip((d - 45) / 70, 0, 1)
    a = np.where(gd > 40, np.minimum(a, np.clip((70 - gd) / 30, 0, 1)), a)
    # despill: clamp green to the max of red/blue on edge pixels
    g = f[..., 1]
    lim = np.maximum(f[..., 0], f[..., 2])
    f[..., 1] = np.where((g > lim) & (a < 1), lim + (g - lim) * a, g)
    out = np.dstack([np.clip(f, 0, 255), a * 255]).astype(np.uint8)
    return out


def bg_color(rgb: np.ndarray) -> np.ndarray:
    corners = np.concatenate([rgb[:20, :20].reshape(-1, 3), rgb[:20, -20:].reshape(-1, 3), rgb[-20:, :20].reshape(-1, 3)])
    return np.median(corners, axis=0).astype(np.float32)


def main() -> None:
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    if src.suffix.lower() in (".png", ".jpg", ".jpeg"):
        rgb = np.asarray(Image.open(src).convert("RGB"))
        Image.fromarray(key(rgb, bg_color(rgb)), "RGBA").save(dst)
        return
    dst.mkdir(parents=True, exist_ok=True)
    w, h = [int(x) for x in subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                                            "-of", "csv=p=0", str(src)], capture_output=True, text=True).stdout.strip().split(",")]
    p = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", str(src), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    kc, n = None, 0
    while True:
        buf = p.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        rgb = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        kc = bg_color(rgb) if kc is None else kc
        n += 1
        Image.fromarray(key(rgb, kc), "RGBA").save(dst / f"f{n:05d}.png")
    print(f"{n} frames → {dst}")


if __name__ == "__main__":
    main()
