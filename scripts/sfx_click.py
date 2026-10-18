"""Synthesize the Nivor logo-intro sounds (no samples, no paid tools).

Writes public/sfx/nivor-whoosh.wav and three click characters to A/B test:
  a  latch   — tiny pre-tick, then a tight "TOCK" body + short metallic ping (premium mechanical latch)
  b  pen     — dry, bright, very short (premium pen / trackpad)
  c  magnet  — deep woody thock with a sub thump (magnetic case closing)
Every click starts its main transient at t = PRE seconds so the video can place it on one frame.
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
PRE = 0.040  # main transient lands 40 ms into the file (room for the pre-tick)
rng = np.random.default_rng(7)


def t(dur):
    return np.arange(int(dur * SR)) / SR


def band(x, lo, hi, order=4):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def env(dur, attack, decay):
    tt = t(dur)
    return np.minimum(1, tt / max(attack, 1e-4)) * np.exp(-tt / decay)


def tick(dur, lo, hi, decay, gain):
    return band(rng.standard_normal(int(dur * SR)), lo, hi) * env(dur, 0.0004, decay) * gain


def body(dur, f0, f1, decay, gain):
    tt = t(dur)
    f = f1 + (f0 - f1) * np.exp(-tt / 0.012)  # fast pitch drop = "thock"
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(dur, 0.001, decay) * gain


def ping(dur, freqs, decay, gain):
    tt = t(dur)
    return sum(np.sin(2 * np.pi * fr * tt) / (i + 1) for i, fr in enumerate(freqs)) * env(dur, 0.0005, decay) * gain


def place(out, sig, at):
    i = int(at * SR)
    out[i:i + len(sig)] += sig[: len(out) - i]


def room(x, amt=0.12, tail=0.16):
    ir = rng.standard_normal(int(tail * SR)) * np.exp(-t(tail) / 0.035)
    ir = band(ir, 300, 6000, 2)
    wet = np.convolve(x, ir)[: len(x)]
    return x + amt * wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max()


def finish(x, peak=0.89):
    x = x - np.mean(x)
    fade = int(0.01 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    return (x / np.abs(x).max() * peak).astype(np.float32)


def click(kind):
    out = np.zeros(int(0.45 * SR))
    if kind == 'a':
        place(out, tick(0.012, 2500, 9000, 0.0015, 0.35), PRE - 0.028)  # latch pre-tick
        place(out, tick(0.02, 1800, 11000, 0.0022, 1.0), PRE)
        place(out, body(0.12, 420, 150, 0.022, 0.9), PRE)
        place(out, ping(0.12, [2650, 4120, 6300], 0.018, 0.22), PRE + 0.001)
        place(out, body(0.2, 90, 55, 0.05, 0.35), PRE)  # weight underneath
        return finish(room(out, 0.10))
    if kind == 'b':
        place(out, tick(0.01, 3500, 14000, 0.0010, 1.0), PRE)
        place(out, body(0.05, 900, 380, 0.008, 0.55), PRE)
        place(out, ping(0.06, [5200, 7800], 0.008, 0.18), PRE)
        place(out, tick(0.008, 3000, 10000, 0.0008, 0.3), PRE + 0.018)  # tiny bounce
        return finish(room(out, 0.06))
    place(out, tick(0.015, 1200, 6000, 0.0025, 0.7), PRE)
    place(out, body(0.18, 260, 95, 0.035, 1.0), PRE)
    place(out, body(0.3, 70, 42, 0.08, 0.6), PRE)
    place(out, ping(0.1, [1450, 2300], 0.02, 0.12), PRE)
    return finish(room(out, 0.14))


def whoosh(dur=0.42):
    """Rising air: band-passed noise whose centre sweeps up and swells into the click (anticipation)."""
    n = rng.standard_normal(int(dur * SR))
    tt = t(dur) / dur
    lo = band(n, 300, 1400)
    hi = band(n, 1400, 6000)
    mix = lo * (1 - tt) + hi * tt
    amp = tt ** 2.2 * (1 - np.clip((tt - 0.96) / 0.04, 0, 1))  # swell, then cut dead at the click
    return finish(mix * amp, 0.5)


def seat(step):
    """A part seating into place: small, tight tick whose pitch rises per step (ratchet build-up before the CLICK)."""
    out = np.zeros(int(0.2 * SR))
    k = 1 + 0.22 * step
    place(out, tick(0.01, 2200 * k, min(16000, 9000 * k), 0.0012, 0.8), PRE)
    place(out, body(0.06, 700 * k, 300 * k, 0.010, 0.6), PRE)
    place(out, ping(0.05, [3300 * k], 0.006, 0.12), PRE)
    return finish(room(out, 0.05), 0.55)


def detent():
    """Safe-dial detent: a very short, quiet, dry tick (played many times while the dial turns)."""
    out = np.zeros(int(0.08 * SR))
    place(out, tick(0.006, 3000, 12000, 0.0006, 1.0), 0.002)
    place(out, body(0.02, 1600, 900, 0.003, 0.3), 0.002)
    return finish(out, 0.3)


def clack():
    """A tumbler dropping into its gate: heavier than a seat tick, lighter than the final CLICK."""
    out = np.zeros(int(0.25 * SR))
    place(out, tick(0.014, 1500, 8000, 0.002, 0.8), PRE)
    place(out, body(0.1, 520, 180, 0.016, 0.8), PRE)
    place(out, ping(0.06, [2100, 3400], 0.01, 0.12), PRE)
    return finish(room(out, 0.08), 0.6)


def slide(dur=0.24):
    """Short air swish for a part travelling along its construction line."""
    n = rng.standard_normal(int(dur * SR))
    tt = t(dur) / dur
    x = band(n, 900, 7000) * np.sin(np.pi * tt) ** 1.5
    return finish(x, 0.25)


if __name__ == '__main__':
    for k in 'abc':
        wavfile.write(f'public/sfx/nivor-click-{k}.wav', SR, click(k))
    wavfile.write('public/sfx/nivor-whoosh.wav', SR, whoosh())
    for i in range(3):
        wavfile.write(f'public/sfx/nivor-seat-{i + 1}.wav', SR, seat(i))
    wavfile.write('public/sfx/nivor-detent.wav', SR, detent())
    wavfile.write('public/sfx/nivor-clack.wav', SR, clack())
    wavfile.write('public/sfx/nivor-slide.wav', SR, slide())
    print('wrote nivor click/whoosh/seat/detent/clack/slide sfx')
