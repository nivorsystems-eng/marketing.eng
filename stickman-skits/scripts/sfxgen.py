#!/usr/bin/env python3
"""
Generate the real SFX pack with ElevenLabs text-to-sound-effects (owner: the synthesized sounds felt cheap).
Raw mp3s → assets/sfx-gen/; mastered (trimmed, faded, loudness-matched, 44.1 kHz mono WAV) → public/sfx/<name>.wav,
keeping the engine's existing names. The old math-made sounds are kept in public/sfx/synth-old/.
  .venv/bin/python scripts/sfxgen.py [--only name,...]
"""
import argparse, json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "assets" / "sfx-gen"
OUT = ROOT / "public" / "sfx"
DRY = "clean studio recording, close mic, dry, no reverb, no music, no voice"
PACK = {
    # name: (prompt, seconds, target loudness LUFS)
    "pencil":   (f"a whiteboard marker drawing one quick smooth stroke on a whiteboard, soft felt-tip squeak, {DRY}", 1.0, -30),
    "pencil2":  (f"a whiteboard marker drawing a short curved line on a whiteboard, gentle felt-tip squeak, {DRY}", 1.0, -30),
    "pencil3":  (f"a whiteboard marker making two quick light strokes on a whiteboard, soft squeaky felt tip, {DRY}", 1.2, -30),
    "pop":      (f"a single soft satisfying pop, like a small cork or a bubble, round and warm, {DRY}", 0.6, -24),
    "whoosh":   (f"a short smooth airy whoosh passing by, soft and quick, {DRY}", 0.8, -26),
    "swoosh_up":(f"a quick rising swoosh, light and airy, upward motion, {DRY}", 0.8, -26),
    "ding":     (f"a single bright gentle bell ding, pleasant notification, short tail, {DRY}", 1.2, -26),
    "riser":    (f"a short soft cinematic riser building anticipation, airy, two seconds, {DRY}", 2.0, -28),
    "whump":    (f"a soft deep thump, like a pillow landing, subtle low impact, {DRY}", 0.7, -26),
    "click":    (f"a crisp satisfying click of a pen cap snapping on, {DRY}", 0.5, -26),
    "sparkle":  (f"a delicate magical sparkle twinkle, light chimes, {DRY}", 1.0, -28),
    "scratch":  (f"a quick vinyl record scratch, playful comedic, {DRY}", 0.8, -26),
    "tick":     (f"a single soft clock tick, wooden and clean, {DRY}", 0.5, -28),
    "boing":    (f"a short playful cartoon boing spring, {DRY}", 0.8, -27),
    "correct":  (f"a short pleasant two-note success chime, {DRY}", 0.9, -26),
    # money-fantasy pack (motion critic, 2026-10-11)
    "chaching": (f"a classic cash register cha-ching with a bright bell, satisfying money sound, {DRY}", 1.0, -24),
    "stamp":    (f"a heavy rubber stamp thunk on paper on a desk, punchy, {DRY}", 0.6, -24),
    "riffle":   (f"a quick riffle of a stack of paper money bills being flicked by a thumb, {DRY}", 0.8, -26),
    "notify":   (f"a short modern smartphone notification chime, two soft bright tones, {DRY}", 0.8, -25),
    "coinroll": (f"a fast rolling counter of tiny coin clicks accelerating, like a slot payout, {DRY}", 1.2, -27),
    "tapestop": (f"a short tape stop effect, music slowing down and pitching down to a halt, {DRY}", 0.9, -26),
    "wrong":    (f"a short soft low buzz for a wrong answer, gentle not harsh, {DRY}", 0.8, -27),
}

def gen(name):
    prompt, dur, lufs = PACK[name]
    RAW.mkdir(parents=True, exist_ok=True)
    mp3 = RAW / f"{name}.mp3"
    body = json.dumps({"text": prompt, "duration_seconds": dur, "prompt_influence": 0.65})
    r = subprocess.run(["elevenlabs", "text-to-sound-effects", "convert", "--output-format", "mp3_44100_128", "--format", "raw", "--json", "-"],
                       input=body.encode(), capture_output=True, timeout=120)
    if r.returncode != 0 or r.stdout[:1] == b"{":
        raise SystemExit(f"{name}: {(r.stdout or r.stderr)[:300]!r}")
    mp3.write_bytes(r.stdout)
    # master: trim leading silence, short fades, loudness-normalize, 44.1 kHz mono 16-bit
    af = (f"silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.004,areverse,"
          f"silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.06,areverse,loudnorm=I={lufs}:TP=-3:LRA=7")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp3), "-af", af, "-ar", "44100", "-ac", "1", "-sample_fmt", "s16",
                    str(OUT / f"{name}.wav")], check=True)
    (RAW / f"{name}.json").write_text(json.dumps({"prompt": prompt, "seconds": dur, "lufs": lufs}, indent=1))
    print(f"{name}: ok", flush=True)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--only"); a = ap.parse_args()
    for n in (a.only.split(",") if a.only else PACK):
        gen(n)
