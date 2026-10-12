#!/usr/bin/env python3
"""
Shorts System: one command from a topic to a finished 9:16 Short.

  python make.py "what $10K a month actually looks like" --format dream --host vance
  python make.py --script content/my-video/script.json          # skip writing, use your own script
  python make.py "..." --stills                                   # quick check: 6 preview frames instead of a full render

Steps: 1) Claude writes the script (your ANTHROPIC_API_KEY) using a format template from templates/ and the asset
catalog of this kit → 2) narration (local Kokoro voice for free, or ElevenLabs if you set it up) → 3) Remotion render
to out/<slug>.mp4. Every step can be re-run on its own; edit content/<slug>/script.json and run with --script to tweak.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PY = sys.executable
MODEL = os.environ.get("SHORTS_MODEL", "claude-opus-5-5")


def load_env() -> None:
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "video"


def catalog(host: str) -> dict:
    """What the script may reference: poses of the chosen host, images, backgrounds, sounds."""
    bank = json.loads((ROOT / "src" / "explainer" / f"{'vance' if host == 'vance' else 'tinker'}-bank.json").read_text())
    art = json.loads((ROOT / "src" / "explainer" / "art-manifest.json").read_text())
    names = sorted(art)
    bgs = [n for n in names if n.startswith(("vb-", "vh-", "lx-bg", "lx2-", "mp-room"))]
    imgs = [n for n in names if n not in bgs and not n.startswith(("host-", "marker"))]
    sfx = sorted(p.stem for p in (ROOT / "public" / "sfx").glob("*.wav"))
    return {"poses": sorted(bank["poses"]), "backgrounds": bgs, "images": imgs, "sfx": sfx}


# The script shape the video engine reads (content/<slug>/script.json). Optional fields are left out of `required`.
POP = {
    "type": "object",
    "properties": {
        "kind": {"type": "string", "enum": ["img", "slam", "text", "bg", "tag", "rain", "music", "ladder"]},
        "src": {"type": "string"}, "text": {"type": "string"}, "cue": {"type": "string"},
        "x": {"type": "number"}, "y": {"type": "number"}, "w": {"type": "number"}, "size": {"type": "number"},
        "color": {"type": "string"}, "hold": {"type": "number"}, "gain": {"type": "number"},
        "stamp": {"type": "string"}, "hero": {"type": "boolean"}, "burst": {"type": "boolean"}, "sfx": {"type": "string"},
    },
    "required": ["kind", "y"],
    "additionalProperties": False,
}
SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "thumb_lines": {"type": "array", "items": {"type": "string"}},
        "beats": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "presenter": {"type": "array", "items": {
                        "type": "object", "properties": {"expr": {"type": "string"}, "cue": {"type": "string"}},
                        "required": ["expr"], "additionalProperties": False}},
                    "shot": {"type": "array", "items": {"type": "string", "enum": ["wide", "medium", "mcu", "close", "thirds", "ots"]}},
                    "pops": {"type": "array", "items": POP},
                    "sfx": {"type": "string"},
                },
                "required": ["text", "presenter", "shot", "pops"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["title", "thumb_lines", "beats"],
    "additionalProperties": False,
}


def write_script(topic: str, fmt: str, host: str) -> dict:
    import anthropic  # pip install anthropic

    guide = (ROOT / "templates" / f"{fmt}.md").read_text()
    rules = (ROOT / "templates" / "engine-rules.md").read_text()
    cat = catalog(host)
    system = (
        "You write scripts for vertical 45–60 second YouTube Shorts rendered by a fixed video engine.\n\n"
        f"# Format\n{guide}\n\n# Engine rules\n{rules}\n\n"
        "# Assets you may use (use ONLY these names)\n"
        f"Host poses: {', '.join(cat['poses'])}\n"
        f"Backgrounds (pop kind 'bg', src): {', '.join(cat['backgrounds'])}\n"
        f"Images (pop kind 'img', src): {', '.join(cat['images'])}\n"
        f"Sound effects (sfx): {', '.join(cat['sfx'])}\n"
    )
    client = anthropic.Anthropic()
    resp = client.beta.messages.create(
        model=MODEL,
        max_tokens=16000,
        system=system,
        messages=[{"role": "user", "content": f"Write the script for this topic: {topic}"}],
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if resp.stop_reason == "refusal":
        sys.exit("The model declined this topic. Try rephrasing it.")
    if resp.stop_reason == "max_tokens":
        sys.exit("The script came back cut off (max_tokens). Try a narrower topic.")
    text = next(b.text for b in resp.content if b.type == "text")
    return json.loads(text)


def to_engine(raw: dict, host: str, voice: str, speed: float) -> dict:
    """Validate against the asset catalog and convert to the engine's script.json."""
    cat = catalog(host)
    poses, ok_src = set(cat["poses"]), set(cat["backgrounds"]) | set(cat["images"])
    beats = []
    for i, b in enumerate(raw["beats"]):
        pres = [p for p in b.get("presenter", []) if p.get("expr") in poses] or [{"expr": "idle"}]
        pops = []
        for p in b.get("pops", []):
            if p["kind"] in ("img", "bg") and p.get("src") not in ok_src:
                print(f"  ! beat {i + 1}: unknown image '{p.get('src')}' dropped")
                continue
            if p["kind"] == "bg" and i == 0 and not p.get("cue"):
                p["static"] = True  # frame 0 = thumbnail
            if p.get("sfx") and p["sfx"] not in cat["sfx"]:
                p.pop("sfx")
            pops.append(p)
        beats.append({"text": b["text"], "presenter": pres, "shot": b.get("shot") or ["medium"], "pops": pops,
                      **({"sfx": b["sfx"]} if b.get("sfx") in cat["sfx"] else {}), "pause": 0.12})
    lines = raw.get("thumb_lines") or [raw["title"]]
    return {"title": raw["title"], "host": host, "voice": voice, "speed": speed, "music": "lofi-01",
            "headline": {"kicker": "", "title": raw["title"].upper(), "hookOnly": True,
                         "thumb": {"lines": lines[:2], "accent": "#d2443a", "outro": True}},
            "beats": beats}


def run(cmd: list[str], **kw) -> None:
    print("  $", " ".join(cmd[:4]), "…")
    r = subprocess.run(cmd, cwd=ROOT, **kw)
    if r.returncode != 0:
        sys.exit(f"step failed: {' '.join(cmd[:3])}")


def main() -> None:
    load_env()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("topic", nargs="?")
    ap.add_argument("--format", default="blueprint", help="templates/<format>.md (blueprint | dream)")
    ap.add_argument("--host", default="vance", choices=["vance", "tinker"])
    ap.add_argument("--voice", default=os.environ.get("SHORTS_VOICE", "fenrir"), help="local: fenrir, michael, puck, heart · ElevenLabs: josh, kurk")
    ap.add_argument("--speed", type=float, default=1.1)
    ap.add_argument("--script", help="use an existing script.json instead of writing one")
    ap.add_argument("--stills", action="store_true", help="render 6 preview frames instead of the full video")
    a = ap.parse_args()

    if a.script:
        src = Path(a.script)
        slug = src.parent.name
        script = json.loads(src.read_text())
    else:
        if not a.topic:
            ap.error("give a topic, or --script path/to/script.json")
        if not os.environ.get("ANTHROPIC_API_KEY"):
            sys.exit("Set ANTHROPIC_API_KEY in .env (see .env.example)")
        print(f"1/3 writing the script with {MODEL}…")
        script = to_engine(write_script(a.topic, a.format, a.host), a.host, a.voice, a.speed)
        slug = slugify(script["title"])
    out_dir = ROOT / "content" / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "script.json").write_text(json.dumps(script, indent=1))
    print(f"   script: content/{slug}/script.json ({len(script['beats'])} beats)")

    print("2/3 narration…")
    run([PY, "scripts/tts.py", slug], env={**os.environ, "OMP_NUM_THREADS": "2"})

    tmp = ROOT / ".render-tmp"
    tmp.mkdir(exist_ok=True)
    env = {**os.environ, "TMPDIR": str(tmp)}  # renders write temp frames to disk, not RAM
    props = json.dumps({"slug": slug})
    if a.stills:
        print("3/3 preview stills…")
        tl = json.loads((ROOT / "public" / "content" / slug / "timeline.json").read_text())
        n = int(tl["duration"] * 30)
        for k, f in enumerate([0, n // 5, 2 * n // 5, 3 * n // 5, 4 * n // 5, n - 2]):
            run(["npx", "remotion", "still", "src/index.ts", "MoneyShort", f"out/{slug}-{k}.png", f"--props={props}",
                 f"--frame={f}", "--scale=0.5", "--timeout=120000", "--log=error"], env=env)
        print(f"done: out/{slug}-0..5.png")
    else:
        print("3/3 rendering (a 1-minute Short takes 15–30 min on a small machine)…")
        run(["npx", "remotion", "render", "src/index.ts", "MoneyShort", f"out/{slug}.mp4", f"--props={props}",
             "--concurrency=1", "--timeout=120000", "--log=error"], env=env)
        print(f"done: out/{slug}.mp4")


if __name__ == "__main__":
    main()
