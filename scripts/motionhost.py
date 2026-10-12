#!/usr/bin/env python3
"""
Fluid AI host motion for a MoneyShort video (owner, 2026-10-12: "I want it EXTREMELY fluid").

For each chosen beat: cut that beat's narration audio → upload it and the host reference image to Pollinations →
Wan 3.0 animates the host on a green screen, lip-synced to the real narration (≤ 5 s per clip; longer beats are split)
→ key the green (scripts/greenkey.py) → public/motion/<slug>/<clip>/f00001.png… → append the clip to the slug's
timeline.json "motion" list, where src/explainer/MotionHost.tsx plays it instead of the pose-swap presenter.

  .venv/bin/python scripts/motionhost.py <slug> --beats 0,1,2 [--ref public/assets/vance/idle.png] [--jobs 2]
Cost: Wan 3.0 is ~0.068 pollen per generated second (~0.34 per 5 s clip).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.parse
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PY = str(ROOT / ".venv" / "bin" / "python")
FPS = 30
MAXLEN = 5.0
PROMPT = ("2D flat cartoon animation, NOT realistic, NOT a real person, NOT photorealistic: this exact comic-book illustrated "
          "character from the reference image, drawn with bold black ink outlines and flat cel-shaded colours, keeping his exact "
          "drawn face, thick black mustache, slicked black hair, black suit and burgundy turtleneck. He stands facing the camera and says the line in the reference audio with accurate "
          "lip sync, natural confident hand gestures, small head movements and weight shifts, smooth fluid motion. {extra} "
          "Full body visible from head to shoes. Static locked-off camera. The background is a perfectly flat, evenly lit, "
          "solid bright chroma-key green screen with no shadows, no floor line, no gradient.")


def key() -> str:
    for line in (ROOT / ".env").read_text().splitlines():
        if line.startswith("POLLINATIONS_KEY="):
            return line.split("=", 1)[1].strip()
    sys.exit("POLLINATIONS_KEY missing from .env")


def upload(path: Path) -> str:
    b = uuid.uuid4().hex
    mime = "audio/mpeg" if path.suffix == ".mp3" else "image/png"
    body = (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: {mime}\r\n\r\n'.encode()
            + path.read_bytes() + f"\r\n--{b}--\r\n".encode())
    req = urllib.request.Request("https://media.pollinations.ai/upload", data=body, method="POST",
                                 headers={"Authorization": f"Bearer {key()}", "Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())["url"]


def generate(ref_url: str, audio_url: str, extra: str, out: Path, dur: int) -> None:
    # start frame = the drawn host on green (locks the art style from frame 1), audio drives the lips
    q = urllib.parse.urlencode({"model": "alibaba/wan-3.0", "image": ref_url, "reference_audios": audio_url,
                                "duration": dur, "resolution": "720p", "aspectRatio": "9:16", "audio": "true"})
    url = "https://gen.pollinations.ai/video/" + urllib.parse.quote(PROMPT.format(extra=extra)) + "?" + q
    for attempt in range(3):
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key()}"})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                data = r.read()
            if data[4:8] == b"ftyp":
                out.write_bytes(data)
                return
            print(f"  {out.name}: not a video ({data[:200]!r}); retry", flush=True)
        except Exception as e:  # noqa: BLE001 - network/upstream; retry
            print(f"  {out.name}: {e}; retry", flush=True)
    raise RuntimeError(f"{out.name}: generation failed")


def body_bounds(frames_dir: Path) -> tuple[int, int, int, int]:
    """Head-top and feet y (and frame size) from the alpha of a mid-clip frame."""
    files = sorted(frames_dir.glob("f*.png"))
    a = np.asarray(Image.open(files[len(files) // 2]))[..., 3] > 128
    ys = np.nonzero(a.any(axis=1))[0]
    return int(ys.min()), int(ys.max()), a.shape[1], a.shape[0]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--beats", required=True, help="comma-separated beat indexes (0-based)")
    ap.add_argument("--ref", default="public/assets/vance/idle.png")
    ap.add_argument("--jobs", type=int, default=2)
    a = ap.parse_args()
    tl_path = ROOT / "public" / "content" / a.slug / "timeline.json"
    tl = json.loads(tl_path.read_text())
    voice = ROOT / "public" / "content" / a.slug / "voice.wav"
    work = ROOT / "assets" / "motion" / a.slug
    work.mkdir(parents=True, exist_ok=True)
    ref_url = upload(ROOT / a.ref)

    # clips: each chosen beat, split into ≤ 5 s pieces on word boundaries
    jobs = []
    for bi in [int(x) for x in a.beats.split(",")]:
        b = tl["beats"][bi]
        words, start = b["words"], b["start"]
        piece = []
        for w in words + [None]:
            if w is None or (piece and w["end"] - start > MAXLEN):
                if piece:
                    end = piece[-1]["end"] + 0.05
                    jobs.append({"name": f"b{bi:02d}-{len(jobs):02d}", "start": start, "end": end,
                                 "text": " ".join(x["w"] for x in piece)})
                    start = w["start"] if w else end
                    piece = []
            if w is not None:
                piece.append(w)

    def run(j: dict) -> dict:
        mp3 = work / f"{j['name']}.mp3"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{j['start']:.3f}", "-t", f"{j['end'] - j['start']:.3f}",
                        "-i", str(voice), "-ar", "44100", str(mp3)], check=True)
        mp4 = work / f"{j['name']}.mp4"
        if not mp4.exists():
            generate(ref_url, upload(mp3), f'He says: "{j["text"]}"', mp4, max(5, int(round(j["end"] - j["start"] + 0.49))))
        # retime to 30 fps over exactly the spoken length (the model may pad to 5 s)
        n = max(1, int(round((j["end"] - j["start"]) * FPS)))
        fixed = work / f"{j['name']}-30.mp4"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp4), "-t", f"{j['end'] - j['start']:.3f}", "-r", str(FPS),
                        "-an", str(fixed)], check=True)
        out = ROOT / "public" / "motion" / a.slug / j["name"]
        subprocess.run([PY, str(ROOT / "scripts" / "greenkey.py"), str(fixed), str(out)], check=True, capture_output=True)
        n = len(list(out.glob("f*.png")))
        top, feet, w, h = body_bounds(out)
        print(f"  {j['name']}: {n} frames, '{j['text'][:50]}'", flush=True)
        return {"from": int(round(j["start"] * FPS)), "frames": n, "dir": f"motion/{a.slug}/{j['name']}",
                "feetY": feet, "headTop": top, "w": w, "h": h}

    with ThreadPoolExecutor(a.jobs) as ex:
        clips = list(ex.map(run, jobs))
    old = [c for c in tl.get("motion") or [] if not any(c["from"] == n["from"] for n in clips)]
    tl["motion"] = sorted(old + clips, key=lambda c: c["from"])
    tl_path.write_text(json.dumps(tl, indent=1))
    print(f"{len(clips)} clips → {tl_path.relative_to(ROOT)} (motion: {len(tl['motion'])})")


if __name__ == "__main__":
    main()
