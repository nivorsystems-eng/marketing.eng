#!/usr/bin/env python3
"""
Synthesize the sound-effect library into public/sfx/*.wav (44.1 kHz mono, 16-bit).

Everything is generated from math, so there's nothing to license. Re-run any time; tweak a
recipe and the file is rebuilt.  Usage:  .venv/bin/python scripts/sfx.py
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parents[1] / "public" / "sfx"
rng = np.random.default_rng(7)


def t(sec: float) -> np.ndarray:
    return np.arange(int(SR * sec)) / SR


def env(n: int, attack: float = 0.005, decay: float = 0.2, curve: float = 4.0) -> np.ndarray:
    """Fast attack, exponential decay envelope of length n samples."""
    a = max(1, int(SR * attack))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    tail = np.arange(n - a) / SR
    e[a:] = np.exp(-curve * tail / max(decay, 1e-3))
    return e


def sweep(f0: float, f1: float, sec: float, kind: str = "sine") -> np.ndarray:
    x = t(sec)
    f = np.geomspace(f0, f1, len(x))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) if kind == "sine" else np.sign(np.sin(ph)) * 0.6


def noise(sec: float) -> np.ndarray:
    return rng.uniform(-1, 1, int(SR * sec))


def lowpass(x: np.ndarray, cutoff: np.ndarray | float) -> np.ndarray:
    """One-pole low-pass; cutoff may vary per sample (for filter sweeps)."""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = 1 - np.exp(-2 * np.pi * c / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def norm(x: np.ndarray, peak: float = 0.85) -> np.ndarray:
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def tone(freq: float, sec: float, decay: float, harmonics=(1.0, 0.5, 0.25)) -> np.ndarray:
    x = t(sec)
    s = sum(a * np.sin(2 * np.pi * freq * (i + 1) * x) for i, a in enumerate(harmonics))
    return s * env(len(x), 0.002, decay)


def save(name: str, x: np.ndarray, peak: float = 0.85) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    x = norm(x, peak)
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print(f"  {name:12s} {len(x) / SR:.2f}s")


# ── recipes ──────────────────────────────────────────────────────────────────────
def pop():  # bubble pop: a fast downward pitch blip
    s = sweep(900, 260, 0.09) * env(int(SR * 0.09), 0.001, 0.05)
    return s


def click():
    return lowpass(noise(0.03), 4000) * env(int(SR * 0.03), 0.0005, 0.01)


def whoosh():  # filtered noise swelling up then away — for things sliding in
    n = int(SR * 0.45)
    x = noise(0.45)
    cut = np.concatenate([np.geomspace(300, 3500, n // 2), np.geomspace(3500, 400, n - n // 2)])
    shape = np.sin(np.linspace(0, np.pi, n)) ** 2
    return lowpass(x, cut) * shape


def swoosh_up():  # short rising swish — titles appearing
    n = int(SR * 0.3)
    return lowpass(noise(0.3), np.geomspace(500, 6000, n)) * np.linspace(0, 1, n) ** 2 * env(n, 0.25, 0.08)


def ding():  # bright bell — "key insight"
    x = t(1.2)
    partials = [(1, 1.0), (2.76, 0.45), (5.4, 0.25), (8.93, 0.12)]
    s = sum(a * np.sin(2 * np.pi * 1320 * r * x) * np.exp(-x * (2.2 + r)) for r, a in partials)
    return s


def sparkle():  # glittery arpeggio — positive reveal
    out = np.zeros(int(SR * 0.7))
    for i, f in enumerate([1568, 2093, 2637, 3136]):
        b = tone(f, 0.35, 0.12, (1.0, 0.3))
        st = int(SR * 0.06 * i)
        out[st:st + len(b)] += b * (0.9 - 0.12 * i)
    return out


def whump():  # body hitting the floor — low thud + dust noise
    n = int(SR * 0.5)
    thud = sweep(120, 40, 0.5) * env(n, 0.002, 0.18)
    dust = lowpass(noise(0.5), 700) * env(n, 0.002, 0.08) * 0.6
    return thud + dust


def boing():  # cartoon spring
    x = t(0.6)
    f = 220 + 140 * np.sin(2 * np.pi * 9 * x) * np.exp(-x * 4)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(x), 0.003, 0.35)


def scratch():  # record scratch — "wait, what?"
    n = int(SR * 0.35)
    wob = 600 + 2500 * np.abs(np.sin(np.linspace(0, 3 * np.pi, n)))
    return lowpass(noise(0.35), wob) * env(n, 0.002, 0.25, 2.5)


def tick():  # clock tick / typewriter key
    return lowpass(noise(0.025), 6000) * env(int(SR * 0.025), 0.0003, 0.006) + tone(2400, 0.025, 0.01) * 0.3


def riser():  # tension build before a reveal
    n = int(SR * 1.4)
    s = sweep(180, 1400, 1.4) * 0.5 + lowpass(noise(1.4), np.geomspace(200, 8000, n)) * 0.5
    return s * np.linspace(0, 1, n) ** 1.5


def wrong():  # buzzer — myth / wrong answer
    x = t(0.5)
    s = np.sign(np.sin(2 * np.pi * 110 * x)) * 0.5 + np.sign(np.sin(2 * np.pi * 116 * x)) * 0.5
    return lowpass(s, 1800) * env(len(x), 0.005, 0.4, 2)


def correct():  # two-note chime — fact / right answer
    out = np.zeros(int(SR * 0.6))
    a = tone(880, 0.3, 0.15)
    b = tone(1318.5, 0.45, 0.25)
    out[: len(a)] += a
    out[int(SR * 0.11): int(SR * 0.11) + len(b)] += b
    return out


def pencil():  # scribble — doodles being drawn
    n = int(SR * 0.6)
    x = noise(0.6)
    am = 0.5 + 0.5 * np.abs(np.sin(np.linspace(0, 11 * np.pi, n)))
    return lowpass(x - lowpass(x, 1500), 7000) * am * env(n, 0.02, 0.6, 1.2)


RECIPES = {
    "pop": pop, "click": click, "whoosh": whoosh, "swoosh_up": swoosh_up, "ding": ding,
    "sparkle": sparkle, "whump": whump, "boing": boing, "scratch": scratch, "tick": tick,
    "riser": riser, "wrong": wrong, "correct": correct, "pencil": pencil,
}

if __name__ == "__main__":
    print(f"writing {len(RECIPES)} effects to {OUT}")
    for name, fn in RECIPES.items():
        save(name, fn())
