#!/usr/bin/env python3
"""
Build the Sterling Vance pose bank (the AI-money host, "The great pivot", 2026-10-11). Same machinery as tinkerbank.py.

Every frame is an EDIT of one base image (assets/gen/vance-idle.png), so the face, hair, outfit, size and position stay
identical. For each expression we make:
  <name>.png        the expression (mouth as drawn)
  <name>-open.png   the same frame with ONLY the mouth area replaced by an open "talking" mouth (no flicker elsewhere)
  <name>-blink.png  (main expressions) the same frame with ONLY the eye area replaced by closed eyes
All frames are cut out WITHOUT cropping, so every PNG is the same aligned 768×1024 canvas.
Output: assets/vance/*.png (raw), public/assets/vance/*.png (transparent), src/explainer/vance-bank.json (manifest).
  .venv/bin/python scripts/vancebank.py [--only name,name] [--force]
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets" / "vance"
PUB = ROOT / "public" / "assets" / "vance"
MANIFEST = ROOT / "src" / "explainer" / "vance-bank.json"
BASE = ROOT / "assets" / "gen" / "vance-idle.png"
PY = str(ROOT / ".venv" / "bin" / "python")

KEEP = ("Edit this image. Keep the EXACT same man and comic-book art style: same face, black slicked-back hair, thick black "
        "mustache, same black suit and burgundy turtleneck, silver watch, burgundy loafers, same bold outlines and cel shading, same plain "
        "cream background, same size and same position in the frame. Only change: ")
OPEN = ("Edit this image. Keep EVERYTHING exactly the same, pixel for pixel: same man, same pose, same expression, same mustache, "
        "same art style, same position. Only change the mouth under the mustache: open mid-word as if talking, a medium open mouth.")
BLINK = ("Edit this image. Keep EVERYTHING exactly the same, pixel for pixel: same man, same pose, same mouth, same art style, "
         "same position. Only change the eyes: both eyes closed, drawn as two short curved lines.")

# Mouth shapes for lip sync (Rhubarb Lip Sync / Preston Blair set). A and X reuse the pose's own closed mouth.
VISEMES = {
    "B": "lips slightly parted showing clenched teeth, as when saying the letter S or T",
    "C": "mouth open a medium amount, as when saying EH",
    "D": "mouth wide open with the jaw dropped, as when saying AH",
    "E": "mouth slightly open and slightly rounded, as when saying ER or AW",
    "F": "lips pushed forward into a small round pucker, as when saying OO or W",
    "G": "upper teeth resting on the lower lip, as when saying F or V",
    "H": "mouth open with the tongue tip touching behind the upper teeth, as when saying L",
}
VIS = ("Edit this image. Keep EVERYTHING exactly the same, pixel for pixel: same man, same pose, same expression, same eyes, "
       "same mustache, same art style, same position. Only change the mouth under the mustache: ")
MOUTH_BIG = (360, 140, 450, 206)  # visemes like D drop the jaw further than the talking frame

# name: (edit instruction, tags, blink?)
BANK: dict[str, tuple[str, list[str], bool]] = {
    "idle": ("", ["neutral"], True),
    "explain": ("one open palm held out to his side as if presenting something next to him, a confident knowing smile.", ["teach", "present"], True),
    "point": ("pointing his index finger straight at the viewer, the hand big in the foreground, a confident smirk.", ["you", "hook"], True),
    "smirk": ("arms crossed, one eyebrow raised, a sly confident smirk at the viewer.", ["hook", "cool"], True),
    "count1": ("his right hand raised beside his face showing exactly ONE finger, a focused confident face.", ["list"], True),
    "count2": ("his right hand raised beside his face showing exactly TWO fingers in a V, a focused confident face.", ["list"], True),
    "count3": ("his right hand raised beside his face showing exactly THREE fingers, a focused confident face.", ["list"], True),
    "count4": ("his right hand raised beside his face showing exactly FOUR fingers (thumb folded), a focused confident face.", ["list"], True),
    "think": ("one hand stroking his chin, eyes looking up thoughtfully, a calculating expression.", ["question"], True),
    "phone": ("holding a black smartphone in one hand, looking down at it with a pleased smile.", ["phone"], True),
    "phoneshow": ("holding a black smartphone up beside his face, its blank screen turned toward the viewer, eyebrows raised.", ["phone", "reveal"], True),
    "laptop": ("holding an open silver laptop on one forearm and typing with the other hand, focused confident face.", ["ai", "work"], True),
    "presentup": ("pointing up with one finger at something above his head, looking at the viewer with a smile.", ["present"], True),
    "lean": ("leaning forward toward the viewer with one hand cupped beside his mouth as if sharing a secret, eyebrows up.", ["secret", "you"], True),
    "shocked": ("eyes wide and eyebrows high, mouth open in surprise, both palms raised.", ["reveal"], False),
    "laugh": ("laughing with his head tilted back slightly, one hand on his chest.", ["joke"], False),
    "shrug": ("a relaxed shrug with both palms up, a playful knowing smile.", ["playful"], True),
    "thumbsup": ("giving a confident thumbs up toward the viewer, a winning smile.", ["outro"], True),
    "watchcheck": ("raising his wrist and glancing at his silver watch, a cool confident face.", ["time", "cool"], True),
    "adjust": ("adjusting the cuff of his suit jacket with one hand, chin up, a self-assured smirk.", ["cool"], True),
    "money": ("holding a fan of green dollar bills in one hand beside his face, a confident grin.", ["money"], True),
    "stop": ("one palm held out toward the viewer in a stop gesture, a serious warning face.", ["warning"], True),
    "wave": ("waving at the viewer with one raised open hand, a friendly confident smile.", ["outro"], True),
    # physical movement: walk cycle (walking toward the viewer's right; the engine mirrors it for left) and a 3/4 turn
    "walk1": ("walking toward the right side of the image in a three-quarter view, mid-stride with his LEFT leg forward and right leg back, "
              "right arm swinging forward and left arm back, relaxed confident face looking ahead.", ["walk"], False),
    "walk2": ("walking toward the right side of the image in a three-quarter view, the passing position: legs nearly together under him, "
              "one knee slightly bent, arms close to his sides, body slightly raised, looking ahead.", ["walk"], False),
    "walk3": ("walking toward the right side of the image in a three-quarter view, mid-stride with his RIGHT leg forward and left leg back, "
              "left arm swinging forward and right arm back, relaxed confident face looking ahead.", ["walk"], False),
    "walk4": ("walking toward the right side of the image in a three-quarter view, the passing position: legs nearly together, the other "
              "knee slightly bent, arms close to his sides, body slightly raised, looking ahead.", ["walk"], False),
    "turnright": ("body turned three-quarters toward the right side of the image, head turned to look at something on the right, "
                  "one hand gesturing toward it, an interested confident face.", ["look", "present"], True),
    # in-betweens: shown for 2–3 frames on the way into a gesture so the arm travels instead of teleporting
    "point_mid": ("his right arm halfway raised, moving up toward pointing at the viewer, mid-motion, hand half open.", ["mid"], False),
    "explain_mid": ("both forearms halfway raised from his pockets, palms starting to open outward, mid-motion.", ["mid"], False),
    "presentup_mid": ("his right arm halfway raised in front of his chest, on its way to pointing upward, mid-motion.", ["mid"], False),
    "count1_mid": ("his right hand halfway raised to chest height, fingers loosely curled, mid-motion.", ["mid"], False),
    "money_mid": ("his right hand at chest height holding a small fan of green dollar bills, mid-motion as he lifts it.", ["mid"], False),
    "wave_mid": ("his right arm halfway raised to shoulder height with the hand starting to open, mid-motion.", ["mid"], False),
    "thumbsup_mid": ("his right fist halfway raised at chest height, thumb starting to point up, mid-motion.", ["mid"], False),
    "facepalm": ("one hand over his face in exasperation, head slightly bowed.", ["oops"], False),
}


def run(name: str, prompt: str, ref: Path, out_name: str) -> Path:
    out = RAW / f"{out_name}.png"
    r = subprocess.run([PY, str(ROOT / "scripts" / "genimg.py"), out_name, prompt, "--raw", "--ref", str(ref),
                        "--size", "768x1024", "--seed", "3"], capture_output=True, text=True, cwd=ROOT)
    gen = ROOT / "assets" / "gen" / f"{out_name}.png"
    if r.returncode != 0 or not gen.exists():
        raise RuntimeError(f"{out_name}: {(r.stderr or r.stdout)[-300:]}")
    RAW.mkdir(parents=True, exist_ok=True)
    gen.replace(out)
    (ROOT / "assets" / "gen" / f"{out_name}.json").replace(RAW / f"{out_name}.json")
    return out


def patch(base: Path, edited: Path, region: tuple[int, int, int, int], out: Path) -> tuple[int, int, int, int] | None:
    """Paste ONLY the changed pixels inside `region` (x0,y0,x1,y1) from `edited` onto `base`, with a soft edge."""
    A = Image.open(base).convert("RGB")
    B = Image.open(edited).convert("RGB").resize(A.size)
    a = np.asarray(A.convert("L")).astype(int)
    b = np.asarray(B.convert("L")).astype(int)
    x0, y0, x1, y1 = region
    d = np.abs(a - b)[y0:y1, x0:x1] > 40
    ys, xs = np.nonzero(d)
    if len(xs) < 20:
        return None
    box = (max(x0, int(xs.min()) + x0 - 6), max(y0, int(ys.min()) + y0 - 6), min(x1, int(xs.max()) + x0 + 6), min(y1, int(ys.max()) + y0 + 6))
    m = Image.new("L", A.size, 0)
    m.paste(255, box)
    m = m.filter(ImageFilter.GaussianBlur(1.5))
    Image.composite(B, A, m).save(out)
    return box


# Face regions measured on the base (idle) frame, 768×1024 canvas: eyes (without the brows) and mouth (without the chin line).
EYES = (362, 103, 448, 130)
MOUTH = (372, 146, 438, 184)
BASE_FACE_C = (402, 126)  # skin median, measured on vance-idle.png


def face_center(img: Path) -> tuple[int, int]:
    """Centre of his face from skin colour in the upper part of the canvas (Vance has a tan comic skin tone)."""
    a = np.asarray(Image.open(img).convert("RGB")).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    skin = (r > 170) & (g > 110) & (b > 80) & (r - b > 45) & (r > g)
    win = np.zeros_like(skin)
    win[20:280, 300:510] = True  # head area only: raised hands are skin-coloured too
    ys, xs = np.nonzero(skin & win)
    if len(xs) < 800:
        return BASE_FACE_C
    return int(np.median(xs)), int(np.median(ys))

def shifted(region: tuple[int, int, int, int], d: tuple[int, int]) -> tuple[int, int, int, int]:
    return region[0] + d[0], region[1] + d[1], region[2] + d[0], region[3] + d[1]


VISEMES_ON = False


def build(name: str, force: bool) -> dict:
    prompt, tags, blink = BANK[name]
    RAW.mkdir(parents=True, exist_ok=True)
    main = RAW / f"{name}.png"
    if name == "idle":
        if force or not main.exists():
            Image.open(BASE).save(main)
    elif force or not main.exists():
        run(name, KEEP + prompt, BASE, name)
    fc = face_center(main)
    d = (fc[0] - BASE_FACE_C[0], fc[1] - BASE_FACE_C[1])  # this pose's face offset from the base
    mouth_region = shifted(MOUTH, d)
    eye_region = shifted(EYES, d)
    entry = {"tags": tags, "face": list(fc), "frames": {"closed": f"vance/{name}.png"}}
    opened = RAW / f"{name}-open-raw.png"
    if name.endswith("_mid"):  # in-betweens only flash for a few frames: no talking/blink frames
        PUB.mkdir(parents=True, exist_ok=True)
        subprocess.run([PY, str(ROOT / "scripts" / "cutout.py"), str(main), "--nocrop", "--out", str(PUB / f"{name}.png")],
                       capture_output=True, cwd=ROOT, check=True)
        print(f"{name}: closed (in-between)", flush=True)
        return entry
    if force or not opened.exists():
        run(name, OPEN, main, f"{name}-open-raw")
    if patch(main, opened, mouth_region, RAW / f"{name}-open.png"):
        entry["frames"]["open"] = f"vance/{name}-open.png"
    if blink:
        braw = RAW / f"{name}-blink-raw.png"
        if force or not braw.exists():
            run(name, BLINK, main, f"{name}-blink-raw")
        if patch(main, braw, eye_region, RAW / f"{name}-blink.png"):
            entry["frames"]["blink"] = f"vance/{name}-blink.png"
    if VISEMES_ON:
        vis_region = shifted(MOUTH_BIG, d)
        entry["visemes"] = {}
        for v, how in VISEMES.items():
            raw = RAW / f"{name}-v{v}-raw.png"
            if force or not raw.exists():
                try:
                    run(name, VIS + how + ".", main, f"{name}-v{v}-raw")
                except RuntimeError as e:  # a failed shape just falls back to the talking frame
                    print(f"  {name} {v}: {e}", flush=True)
                    continue
            if patch(main, raw, vis_region, RAW / f"{name}-v{v}.png"):
                entry["visemes"][v] = f"vance/{name}-v{v}.png"
                entry["frames"][f"v{v}"] = f"vance/{name}-v{v}.png"
    PUB.mkdir(parents=True, exist_ok=True)
    for kind, rel in entry["frames"].items():
        src = RAW / Path(rel).name
        subprocess.run([PY, str(ROOT / "scripts" / "cutout.py"), str(src), "--nocrop", "--out", str(PUB / Path(rel).name)],
                       capture_output=True, cwd=ROOT, check=True)
    print(f"{name}: {', '.join(entry['frames'])}", flush=True)
    return entry


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--jobs", type=int, default=3)
    ap.add_argument("--visemes", action="store_true", help="also build the 7 lip-sync mouth shapes (B–H) per talking pose")
    a = ap.parse_args()
    VISEMES_ON = a.visemes
    names = a.only.split(",") if a.only else list(BANK)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {"size": [768, 1024], "base": "idle", "poses": {}}
    with ThreadPoolExecutor(a.jobs) as ex:
        futs = {n: ex.submit(build, n, a.force) for n in names}
        for n, f in futs.items():
            try:
                manifest["poses"][n] = f.result()
            except Exception as e:  # keep going; report at the end
                print(f"FAILED {n}: {e}", file=sys.stderr)
    MANIFEST.write_text(json.dumps(manifest, indent=1))
    print(f"manifest: {len(manifest['poses'])} poses → {MANIFEST.relative_to(ROOT)}")
