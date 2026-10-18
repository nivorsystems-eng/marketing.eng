#!/usr/bin/env python3
"""
Generate one placeholder asset with Pollinations (default model: black-forest-labs/flux.2-klein-4b).

Assets are single objects or characters on a plain cream background, in the style of the owner's reference
pictures (assets/refs/clean/). Remotion places, reveals and moves them; all words are added in code (style guide
hard rule 2), so prompts always ask for NO text.

  .venv/bin/python scripts/genimg.py <name> "<subject>" [--ref FILE ...] [--size 1024x1024] [--seed N] [--model ID]

Writes assets/gen/<name>.png and assets/gen/<name>.json (prompt, model, refs, seed, size) for the photobank.
The key comes from .env (POLLINATIONS_KEY) and is never printed.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "gen"
API = "https://gen.pollinations.ai/v1/images"
DEFAULT_MODEL = "black-forest-labs/flux.2-klein-4b"
BG = "#f6f1e3"

# Style from lab/references/style-guide.md (sections 0, 5 and 6), written for an image model.
STYLE = (
    "Informal hand-drawn whiteboard explainer illustration, same art style as the reference images: clean smooth "
    "medium-heavy charcoal outlines (#2b2b2b) with rounded line ends, flat muted colour fills with one soft shadow "
    "tone, simple friendly shapes, soft flat material texture (no scribbles, no sketchy or doubled lines). "
    "Muted palette: blue-greys, warm greys, with at most one accent colour. "
)
# Bold look (owner, 2026-10-11): modeled on the reference Shorts channel @Prctical.Psychology: thick outlines and flat
# saturated colour so the art stays crisp and readable at phone size (layout critic: thin, muted art read as "soft").
STYLE_BOLD = (
    "Bold cartoon illustration for a vertical phone video: very thick, uniform, smooth black outlines (#1f1f1f) on every "
    "shape, flat bright saturated colour fills with one simple shadow tone, chunky simple shapes, minimal interior detail, "
    "high contrast, crisp clean edges (no sketchy or doubled lines, no texture, no gradients). "
)
ISOLATE = (
    f" Single subject only, centred, fully visible with a margin around it, on a perfectly plain flat solid cream "
    f"background ({BG}); no scenery, no ground shadow beyond a faint contact shadow, no frame, no border, no paper "
    "texture, no UI. Absolutely no text, letters, numbers, labels or symbols that look like writing anywhere."
)


def key() -> str:
    env = ROOT / ".env"
    for line in env.read_text().splitlines() if env.exists() else []:
        if line.startswith("POLLINATIONS_KEY="):
            return line.split("=", 1)[1].strip()
    sys.exit("POLLINATIONS_KEY missing from .env")


def multipart(fields: dict[str, str], files: list[Path]) -> tuple[bytes, str]:
    b = uuid.uuid4().hex
    parts: list[bytes] = []
    for k, v in fields.items():
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for f in files:
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="image"; filename="{f.name}"\r\n'
                     f"Content-Type: image/png\r\n\r\n".encode() + f.read_bytes() + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={b}"


def generate(name: str, subject: str, refs: list[Path], size: str, seed: int | None, model: str, raw: bool, bold: bool = False) -> Path:
    prompt = subject if raw else (STYLE_BOLD if bold else STYLE) + subject + ISOLATE
    fields = {"prompt": prompt, "model": model, "size": size, "response_format": "b64_json"}
    if seed is not None:
        fields["seed"] = str(seed)
    if refs:
        body, ctype = multipart(fields, refs)
        url = API + "/edits"
    else:
        body, ctype = json.dumps({**fields, **({"seed": seed} if seed is not None else {})}).encode(), "application/json"
        url = API + "/generations"
    req = urllib.request.Request(url, data=body, method="POST",
                                 headers={"Authorization": f"Bearer {key()}", "Content-Type": ctype})
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=240) as r:
            data = json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read()[:600].decode(errors='replace')}")
    item = (data.get("data") or [{}])[0]
    if "b64_json" in item:
        img = base64.b64decode(item["b64_json"])
    elif "url" in item:
        img = urllib.request.urlopen(item["url"], timeout=120).read()
    else:
        sys.exit(f"no image in response: {json.dumps(data)[:600]}")
    OUT.mkdir(parents=True, exist_ok=True)
    png = OUT / f"{name}.png"
    png.write_bytes(img)
    (OUT / f"{name}.json").write_text(json.dumps({
        "name": name, "model": model, "size": size, "seed": seed, "subject": subject, "prompt": prompt,
        "refs": [str(p.relative_to(ROOT)) for p in refs], "seconds": round(time.time() - t0, 1),
        "created": time.strftime("%Y-%m-%d %H:%M:%S"),
    }, indent=1))
    print(f"{png.relative_to(ROOT)}  ({len(img) // 1024} KB, {time.time() - t0:.1f}s, {model})")
    return png


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("subject")
    ap.add_argument("--ref", action="append", default=[], help="reference image (repeatable)")
    ap.add_argument("--size", default="1024x1024")
    ap.add_argument("--seed", type=int)
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--raw", action="store_true", help="send the subject as the whole prompt (no style wrapper)")
    ap.add_argument("--bold", action="store_true", help="thick outlines + flat bright colour (reference-channel look)")
    a = ap.parse_args()
    generate(a.name, a.subject, [Path(r).resolve() for r in a.ref], a.size, a.seed, a.model, a.raw, a.bold)
