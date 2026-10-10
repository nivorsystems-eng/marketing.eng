#!/usr/bin/env python3
"""
Synthesize royalty-free lo-fi background tracks into public/music/<name>.wav.

  .venv/bin/python scripts/lofi.py            # all presets
  .venv/bin/python scripts/lofi.py study      # one preset

Each track: Rhodes-style FM electric piano playing jazzy 7th/9th chords (strummed, syncopated),
sine sub-bass, swung boom-bap drums, vinyl crackle + hiss, tape wow, and a warm low-pass master.
~96 s (32 bars), so a 1-minute video never loops. Everything is generated — nothing to license.
"""
from __future__ import annotations

import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parents[1] / "public" / "music"

NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
NOTE.update({"Db": 1, "Eb": 3, "Gb": 6, "Ab": 8, "Bb": 10})
QUALITY = {  # semitones above the root
    "maj7": [0, 4, 7, 11], "maj9": [0, 4, 7, 11, 14], "m7": [0, 3, 7, 10], "m9": [0, 3, 7, 10, 14],
    "7": [0, 4, 7, 10], "13": [0, 4, 10, 14, 21], "m11": [0, 3, 7, 10, 17], "6/9": [0, 4, 9, 14],
}

PRESETS = {
    "study": {"bpm": 82, "chords": ["Dm9", "G13", "Cmaj9", "Am9"], "seed": 1},
    "night": {"bpm": 74, "chords": ["Fmaj7", "Em7", "Dm9", "Cmaj7"], "seed": 2},
    "sunny": {"bpm": 88, "chords": ["Ebmaj7", "Cm9", "Fm9", "Bb13"], "seed": 3},
}


def parse(ch: str) -> tuple[int, list[int]]:
    root = ch[:2] if len(ch) > 1 and ch[1] in "#b" else ch[:1]
    return NOTE[root], QUALITY[ch[len(root):]]


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def lowpass_fft(x: np.ndarray, cutoff: float, order: float = 2.0) -> np.ndarray:
    """Smooth Butterworth-shaped low-pass applied in the frequency domain (fast on long signals)."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / cutoff) ** (2 * order))
    return np.fft.irfft(X, len(x))


def highpass_fft(x: np.ndarray, cutoff: float) -> np.ndarray:
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (cutoff / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X, len(x))


def rhodes(freq: float, dur: float, vel: float) -> np.ndarray:
    """FM electric piano: 1:1 carrier/modulator with a decaying index gives the bell-y 'tine' attack."""
    t = np.arange(int(SR * dur)) / SR
    index = 1.6 * np.exp(-t * 7) + 0.25
    tone = np.sin(2 * np.pi * freq * t + index * np.sin(2 * np.pi * freq * t))
    tone += 0.18 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 3)
    env = np.minimum(1, t / 0.006) * np.exp(-t * 1.1)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.2 * t)
    return tone * env * trem * vel


def kick(vel: float) -> np.ndarray:
    t = np.arange(int(SR * 0.4)) / SR
    f = 45 + 80 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * vel


def snare(vel: float, rng) -> np.ndarray:
    t = np.arange(int(SR * 0.25)) / SR
    noise = highpass_fft(rng.uniform(-1, 1, len(t)), 1200) * np.exp(-t * 18)
    body = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 25) * 0.6
    return (noise * 0.8 + body) * vel


def hat(vel: float, rng) -> np.ndarray:
    t = np.arange(int(SR * 0.06)) / SR
    return highpass_fft(rng.uniform(-1, 1, len(t)), 7000) * np.exp(-t * 70) * vel


def place(bus: np.ndarray, sig: np.ndarray, at: float) -> None:
    i = int(at * SR)
    if i >= len(bus):
        return
    n = min(len(sig), len(bus) - i)
    bus[i:i + n] += sig[:n]


def render(name: str, bpm: int, chords: list[str], seed: int, bars: int = 32) -> np.ndarray:
    rng = np.random.default_rng(seed)
    beat = 60 / bpm
    bar = beat * 4
    total = bars * bar + 2.0
    keys = np.zeros(int(SR * total))
    bass = np.zeros_like(keys)
    drums = np.zeros_like(keys)
    swing = beat / 2 * 0.58  # swung 8th: the off-beat lands late

    for b in range(bars):
        root, ivs = parse(chords[b % len(chords)])
        t0 = b * bar
        base = 48 + root  # voicing around C3–C5
        voicing = [base + iv for iv in ivs]
        voicing = [v + 12 if v < 52 else v for v in voicing]
        # chord hits: beat 1, and the "and" of 2 on alternate bars (syncopation), slightly strummed
        hits = [(t0, 0.9, bar * 0.55)] + ([(t0 + beat + swing, 0.55, bar * 0.4)] if b % 2 else [(t0 + 2.5 * beat, 0.5, bar * 0.4)])
        for at, vel, dur in hits:
            for k, m in enumerate(voicing):
                v = vel * rng.uniform(0.75, 1.0) / len(voicing) * 2.2
                place(keys, rhodes(hz(m), dur + 0.6, v), at + k * 0.012 + rng.uniform(0, 0.006))
        # occasional melodic fill on the top of the chord
        if b % 4 == 3:
            for j, iv in enumerate([ivs[-1], ivs[-2], ivs[-1] + 2]):
                place(keys, rhodes(hz(base + 12 + iv), 0.5, 0.22), t0 + 2 * beat + j * beat / 2 + (swing if j % 2 else 0))
        # bass: root on 1, fifth/root on 3
        for at, m in [(t0, root + 36), (t0 + 2 * beat + swing * 0.5, root + 36 + (7 if b % 2 else 0))]:
            t = np.arange(int(SR * beat * 1.6)) / SR
            place(bass, np.sin(2 * np.pi * hz(m) * t) * np.minimum(1, t / 0.01) * np.exp(-t * 1.4) * 0.55, at)
        # drums come in after 2 bars (intro), drop out for the last bar
        if 2 <= b < bars - 1:
            place(drums, kick(0.9), t0)
            place(drums, kick(0.6), t0 + 2 * beat + swing)
            if b % 2:
                place(drums, kick(0.45), t0 + 3 * beat + swing)
            place(drums, snare(0.55, rng), t0 + beat)
            place(drums, snare(0.55, rng), t0 + 3 * beat)
            for e in range(8):
                at = t0 + (e // 2) * beat + (swing if e % 2 else 0)
                place(drums, hat(rng.uniform(0.12, 0.22) * (1.3 if e % 2 == 0 else 1), rng), at)

    drums = lowpass_fft(np.tanh(drums * 1.4), 6500)
    mix = keys * 0.85 + bass * 0.9 + drums * 0.75
    # vinyl: sparse crackle + soft hiss
    crackle = np.zeros_like(mix)
    pops = rng.integers(0, len(mix), size=int(total * 7))
    crackle[pops] = rng.uniform(-0.35, 0.35, len(pops))
    crackle = highpass_fft(crackle, 1500)
    hiss = lowpass_fft(rng.normal(0, 0.012, len(mix)), 5000)
    mix = mix + crackle * 0.5 + hiss
    # tape wow: slow pitch wobble via a time warp
    t = np.arange(len(mix)) / SR
    warp = t + 0.0022 * np.sin(2 * np.pi * 0.45 * t) + 0.0008 * np.sin(2 * np.pi * 1.3 * t)
    mix = np.interp(warp, t, mix)
    # warm master: low-pass, gentle saturation, fades
    mix = lowpass_fft(mix, 4200, order=1.5)
    mix = np.tanh(mix * 1.2)
    fade = int(SR * 1.5)
    mix[:fade] *= np.linspace(0, 1, fade)
    mix[-fade * 2:] *= np.linspace(1, 0, fade * 2)
    return mix / (np.max(np.abs(mix)) or 1) * 0.89


def save(name: str, x: np.ndarray) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print(f"  {name}: {len(x) / SR:.0f}s → {OUT / (name + '.wav')}", flush=True)


if __name__ == "__main__":
    names = sys.argv[1:] or list(PRESETS)
    for n in names:
        save(n, render(n, **PRESETS[n]))
