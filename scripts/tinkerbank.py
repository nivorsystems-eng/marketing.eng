#!/usr/bin/env python3
"""
Build the Tinkerer expression bank (the channel host's "endgame bank").

Every frame is an EDIT of one base image (assets/gen/tinker-idle.png), so the face, hair, outfit, size and position stay
identical. For each expression we make:
  <name>.png        the expression (mouth as drawn)
  <name>-open.png   the same frame with ONLY the mouth area replaced by an open "talking" mouth (no flicker elsewhere)
  <name>-blink.png  (main expressions) the same frame with ONLY the eye area replaced by closed eyes
All frames are cut out WITHOUT cropping, so every PNG is the same aligned 768×1024 canvas.
Output: assets/tinker/*.png (raw), public/assets/tinker/*.png (transparent), src/explainer/tinker-bank.json (manifest).
  .venv/bin/python scripts/tinkerbank.py [--only name,name] [--force]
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
RAW = ROOT / "assets" / "tinker"
PUB = ROOT / "public" / "assets" / "tinker"
MANIFEST = ROOT / "src" / "explainer" / "tinker-bank.json"
BASE = ROOT / "assets" / "gen" / "tinker-idle.png"
PY = str(ROOT / ".venv" / "bin" / "python")

KEEP = ("Edit this image. Keep the EXACT same character: same face shape, same white face, same dark swoopy hair, same "
        "light-grey shirt with rolled cuffs, same thin black stick legs, same smooth charcoal line style, same plain cream "
        "background, same size and same position in the frame. Only change: ")
OPEN = ("Edit this image. Keep EVERYTHING exactly the same, pixel for pixel: same character, same pose, same expression, "
        "same line style, same position. Only change the mouth: open mid-word as if talking, a medium open mouth.")
BLINK = ("Edit this image. Keep EVERYTHING exactly the same, pixel for pixel: same character, same pose, same mouth, same "
         "line style, same position. Only change the eyes: both eyes gently closed, drawn as two small curved lines.")

# name: (edit instruction, tags, blink?)
BANK: dict[str, tuple[str, list[str], bool]] = {
    "idle": ("", ["neutral", "listening"], True),  # the base itself
    "happy": ("a big warm open smile, eyes curved with joy, arms relaxed at his sides.", ["positive", "greeting"], True),
    "grin": ("a cheeky one-sided smirk, one eyebrow slightly raised, hands in his pockets.", ["playful", "hook"], True),
    "laugh": ("laughing: head tilted back slightly, mouth wide open laughing, one hand on his belly.", ["positive", "joke"], False),
    "surprised": ("surprised: eyebrows raised high, mouth a small round 'o', both hands raised beside his face.", ["reveal"], False),
    "shocked": ("shocked: jaw dropped wide open, eyes wide, both hands pressed to his cheeks.", ["reveal", "drama"], False),
    "point": ("pointing his index finger directly at the viewer: arm stretched straight toward the camera, the hand and finger "
              "foreshortened and big in the foreground, a cheeky confident grin, looking right at the viewer.", ["you", "hook"], True),
    "shrug": ("shrugging: both palms up and out to the sides, shoulders raised, a playful 'what can you do' smile.", ["playful"], True),
    "think": ("thinking: one hand on his chin, eyes looking up and to the side, a curious expression.", ["question"], False),
    "thumbsup": ("giving a big thumbs up with one hand toward the viewer, a confident happy smile.", ["outro", "positive"], True),
    "wave": ("waving hello to the viewer with one raised open hand, a friendly smile.", ["greeting", "outro"], True),
    "facepalm": ("facepalm: one hand covering his face, head slightly bowed, the other arm hanging.", ["oops", "joke"], False),
    "wink": ("winking at the viewer with one eye closed, a sly smile, a finger-gun hand pointing at the viewer.", ["joke", "you"], False),
    "skeptical": ("skeptical: one eyebrow raised high, eyes narrowed, mouth flat and sideways, arms crossed.", ["doubt"], True),
    "excited": ("excited: both fists raised up in celebration, a huge open smile.", ["positive", "reveal"], False),
    "whisper": ("whispering a secret: one hand raised beside his mouth, leaning slightly toward the viewer, eyebrows up.", ["secret", "hook"], False),
    "mindblown": ("mind blown: both hands on the sides of his head, eyes wide, mouth open in amazement.", ["reveal", "drama"], False),
    "explain": ("explaining: one open palm held out to his right side as if presenting something next to him, a friendly smile.", ["teach", "present"], True),
    "presentup": ("pointing up with one finger toward something above his head, looking at the viewer with a smile.", ["teach", "present"], True),
    "nervous": ("nervous: an awkward tight smile, a cartoon blue sweat drop beside his head, hands clasped in front.", ["oops"], False),
    "sad": ("sad: eyebrows tilted up in the middle, a small frown, shoulders drooped.", ["negative"], False),
    "annoyed": ("annoyed: arms crossed, a frown, eyebrows angled down, looking sideways.", ["negative", "doubt"], False),
    "markerup": ("holding a whiteboard marker up beside his face in one hand like he is about to make a point, grinning at the viewer.", ["teach", "hook"], True),
    "watch": ("watching something above him with interest: head turned and eyes looking up toward the upper right of the image, "
              "one hand on his chin, a curious little smile.", ["companion", "listening"], True),
    "watchpoint": ("pointing up toward the upper right of the image at something above him, eyes looking up at it, an excited smile.",
                   ["companion", "teach"], True),
    # money-Shorts acting set (motion critic, 2026-10-11): props in hand, reactions, gestures
    "phonelook": ("holding a black smartphone in one hand at chest height, looking down at its screen, a mildly unimpressed face.", ["phone", "you"], True),
    "phoneshow": ("holding a black smartphone up beside his face with its blank white screen turned toward the viewer, eyebrows raised.", ["phone", "reveal"], True),
    "cashfan": ("holding a fan of green paper dollar bills spread out in one hand beside his face, a smug confident smile.", ["money", "win"], True),
    "lookup": ("head tilted up and eyes looking up at something just above his head, one finger pointing up at it, mouth slightly open in interest.", ["present", "react"], True),
    "leanin": ("his whole upper body and head bent strongly forward toward the viewer so his face is bigger and closer, both hands resting on his knees, eyebrows raised, a knowing smile.", ["you", "secret"], True),
    "armswide": ("both arms stretched wide open to the sides as if showing something huge, a big excited open smile.", ["big", "reveal"], True),
    "count1": ("holding up one hand toward the viewer showing ONE raised index finger, counting, a focused friendly face.", ["list"], True),
    "count2": ("only his RIGHT hand raised beside his face making a V with exactly two fingers (index and middle finger up, the others folded), his other arm relaxed down at his side, a focused friendly face.", ["list"], True),
    "count3": ("only his RIGHT hand raised beside his face with exactly three fingers up (index, middle and ring finger up, thumb and pinky folded), his other arm relaxed down at his side, a focused friendly face.", ["list"], True),
    "flinch": ("flinching: ducking slightly with both arms raised to shield his head, eyes squeezed, a startled face.", ["react", "drama"], False),
    "richhabit": ("holding a simple plain thermos mug in one hand, a calm smug smirk, standing relaxed.", ["money", "habit"], True),
    "brokehabit": ("carrying several colourful shopping bags on one arm and holding up a credit card in the other hand, a sheepish grin.", ["money", "habit"], True),
    "chartride": ("drawing an upward green arrow line in the air with one finger, following it with his eyes, an excited face.", ["growth", "teach"], True),
    "piggyhug": ("hugging a pink piggy bank to his chest with both arms, a happy content smile.", ["money", "save"], True),
    "walletempty": ("holding open an empty brown wallet upside down, a small grey moth flying out of it, a defeated face.", ["money", "broke"], False),
    "coinflip": ("flicking a shiny gold coin up into the air with his thumb, the coin mid-air above his hand, a playful smile.", ["money", "transition"], False),
    "walk": ("walking toward the right of the image mid-stride, one leg forward, arms swinging, a cheerful face.", ["move"], True),
    # money-fantasy acting set: he LIVES the rich life while the voice says "you"
    "sip": ("sipping from a white coffee mug held in one hand, eyes closed, a blissful relaxed smile.", ["rich", "calm"], False),
    "tapbuy": ("tapping the screen of a black smartphone with one finger, a confident cheeky grin, looking at the phone.", ["buy", "phone"], True),
    "carkeys": ("spinning a car key on a key ring around one raised finger, a smug happy grin at the viewer.", ["rich", "car"], True),
    "lounge": ("leaning back very relaxed with both hands behind his head, eyes closed, a content smile.", ["rich", "calm"], False),
    "jawphone": ("staring at a black smartphone held in one hand with his jaw dropped wide open and eyes huge in disbelief.", ["reveal", "phone"], False),
    "stretch": ("a big happy morning stretch: both arms raised high above his head, eyes closed, a happy yawning smile.", ["morning"], False),
    # luxury set (owner, 2026-10-11: paint the dream): same character, upgraded outfits/props
    "suit": ("his outfit changes to a sharp dark navy suit with a white shirt and a tie (same face, hair and stick legs), a confident smile, hands adjusting his tie.", ["rich", "lux"], True),
    "shades": ("he wears cool black aviator sunglasses on his face, arms crossed, a smug cool smile.", ["rich", "lux"], False),
    "robe": ("his outfit changes to a fluffy white bathrobe over his body (same face, hair and stick legs), holding a coffee mug, relaxed happy smile.", ["rich", "lux", "morning"], True),
    "cheers": ("raising a champagne glass high in a toast with one hand, a big celebrating smile.", ["rich", "lux", "win"], True),
    "watchflex": ("holding up his wrist to show off a shiny gold wristwatch, a smug proud grin at the viewer.", ["rich", "lux"], True),
    "bagsrich": ("carrying glossy black and gold designer shopping bags on both arms, a big happy grin.", ["rich", "lux", "buy"], True),
    "toss": ("tossing a whiteboard marker up into the air with one hand, the marker in mid-air above his hand, a playful smile.", ["transition"], False),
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
EYES = (318, 221, 452, 262)
MOUTH = (335, 268, 437, 328)
BASE_FACE_C = (379, 264)  # measured on idle.png


def face_center(img: Path) -> tuple[int, int]:
    """Centre of the white face, found on a transparent cutout (the cream background is too close to white otherwise)."""
    tmp = RAW / f"_face-{img.stem}.png"  # per pose: builds run in parallel
    subprocess.run([PY, str(ROOT / "scripts" / "cutout.py"), str(img), "--nocrop", "--out", str(tmp)], capture_output=True, cwd=ROOT, check=True)
    a = np.asarray(Image.open(tmp).convert("RGBA")).astype(int)
    for f in (tmp, tmp.with_name(tmp.stem + "-ink.png")):
        f.unlink(missing_ok=True)
    face = (a[..., 3] > 250) & (a[..., 0] > 236) & (a[..., 1] > 233) & (a[..., 2] > 220)
    ys, xs = np.nonzero(face[:560])
    if len(xs) < 2000:
        return BASE_FACE_C
    return int(np.median(xs)), int(np.median(ys))


def shifted(region: tuple[int, int, int, int], d: tuple[int, int]) -> tuple[int, int, int, int]:
    return region[0] + d[0], region[1] + d[1], region[2] + d[0], region[3] + d[1]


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
    entry = {"tags": tags, "face": list(fc), "frames": {"closed": f"tinker/{name}.png"}}
    opened = RAW / f"{name}-open-raw.png"
    if force or not opened.exists():
        run(name, OPEN, main, f"{name}-open-raw")
    if patch(main, opened, mouth_region, RAW / f"{name}-open.png"):
        entry["frames"]["open"] = f"tinker/{name}-open.png"
    if blink:
        braw = RAW / f"{name}-blink-raw.png"
        if force or not braw.exists():
            run(name, BLINK, main, f"{name}-blink-raw")
        if patch(main, braw, eye_region, RAW / f"{name}-blink.png"):
            entry["frames"]["blink"] = f"tinker/{name}-blink.png"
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
    a = ap.parse_args()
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
