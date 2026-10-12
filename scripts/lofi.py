#!/usr/bin/env python3
"""
Synthesize a very soft lofi bed into public/music/lofi-01.wav (44.1 kHz stereo, 16-bit).

Owner request (2026-10-10): a soft, peaceful lofi under the narration that holds attention without competing
with the voice. Everything is generated from math, so there's nothing to license (the ElevenLabs Music API
needs a paid plan). The track is exactly 20 bars at 72 BPM and loops seamlessly. Mixing levels and ducking
under speech live in the video (Soundtrack), not here.
Usage:  .venv/bin/python scripts/lofi.py
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
BPM = 72
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 20
N = int(round(BARS * BAR * SR))
OUT = Path(__file__).resolve().parents[1] / "public" / "music" / "lofi-01.wav"
rng = np.random.default_rng(11)
T = np.arange(N) / SR

# Fmaj9 → Em7 → Dm9 → Cmaj7: warm, unresolved, never dramatic (MIDI notes)
CHORDS = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]]
ROOTS = [41, 40, 38, 36]
SWING = 0.09 * BEAT  # late off-beats = the lazy lofi feel


def hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def onepole_lp(x: np.ndarray, cutoff: float) -> np.ndarray:
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):  # small and simple; ~3M samples is fine for a one-off render
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def add(buf: np.ndarray, at: float, sig: np.ndarray) -> None:
    i = int(at * SR) % N
    end = i + len(sig)
    if end <= N:
        buf[i:end] += sig
    else:  # wrap around so the loop point is seamless
        k = N - i
        buf[i:] += sig[:k]
        buf[: end - N] += sig[k:]


def rhodes(m: float, dur: float, vel: float) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    wow = 1 + 0.0025 * np.sin(2 * np.pi * 0.33 * t)  # tape wow
    ph = 2 * np.pi * hz(m) * np.cumsum(wow) / SR
    tone = np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph) + 0.02 * np.sin(7 * ph) * np.exp(-t * 18)
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.9)
    trem = 1 - 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.2 * t))
    return vel * tone * env * trem


def kick() -> np.ndarray:
    t = np.arange(int(0.32 * SR)) / SR
    f = 46 + 70 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11)


def noise_hit(dur: float, decay: float, cutoff: float) -> np.ndarray:
    n = rng.standard_normal(int(dur * SR))
    t = np.arange(len(n)) / SR
    return onepole_lp(n, cutoff) * (1 - np.exp(-t / 0.008)) * np.exp(-t / decay)


keys = np.zeros(N)
bass = np.zeros(N)
drums = np.zeros(N)
k_sig, brush, hat = kick(), noise_hit(0.35, 0.09, 2600), noise_hit(0.08, 0.018, 7000)

for bar in range(BARS):
    t0 = bar * BAR
    c = CHORDS[bar % 4]
    for j, m in enumerate(c):  # soft roll: notes a few ms apart, like fingers
        add(keys, t0 + j * 0.018, rhodes(m, 3.2, 0.16 - j * 0.012))
    for j, m in enumerate(c[1:4]):  # a quieter re-touch on the "and" of 3
        add(keys, t0 + 2.5 * BEAT + SWING + j * 0.015, rhodes(m + 12 * (j == 2), 1.6, 0.07))
    root = hz(ROOTS[bar % 4])
    for b, vel in ((0, 0.5), (2.5, 0.32)):
        tt = np.arange(int(1.4 * SR)) / SR
        add(bass, t0 + b * BEAT + (SWING if b % 1 else 0), vel * np.sin(2 * np.pi * root * tt) * (1 - np.exp(-tt / 0.02)) * np.exp(-tt / 0.6))
    add(drums, t0, 0.55 * k_sig)
    add(drums, t0 + 2.5 * BEAT + SWING, 0.35 * k_sig)
    for b in (1, 3):
        add(drums, t0 + b * BEAT, 0.22 * brush)
    for e in range(8):
        add(drums, t0 + e * BEAT / 2 + (SWING if e % 2 else 0), (0.05 if e % 2 else 0.035) * hat)

keys = onepole_lp(keys, 2400)  # muted, warm keys
vinyl = 0.006 * onepole_lp(rng.standard_normal(N), 900)
clicks = np.zeros(N)
for i in rng.integers(0, N, size=BARS * 9):
    clicks[i] = rng.uniform(0.05, 0.18) * rng.choice([-1, 1])
vinyl += onepole_lp(clicks, 3000)

mid = keys + bass + drums + vinyl
# gentle stereo: keys slightly wide via a tiny delay, everything else centred
d = int(0.011 * SR)
left = mid + 0.15 * np.roll(keys, d)
right = mid + 0.15 * np.roll(keys, -d)
st = np.stack([left, right], axis=1)
st /= np.max(np.abs(st)) / 0.89  # peak -1 dBFS; the video mixes it far under the voice

OUT.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(OUT), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((st * 32767).astype("<i2").tobytes())
print(f"wrote {OUT} ({N / SR:.1f}s, {BARS} bars @ {BPM} BPM)")
