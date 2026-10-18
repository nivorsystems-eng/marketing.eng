"""Audio for the Christmas Unlocked HOOK cuts (CUHook-* comps). Splices the film score (public/sfx/christmasunlocked.wav)
at the same source frames as the picture (segments MUST mirror CU_HOOKS in src/clients/ChristmasUnlockedFilm.tsx), with
25 ms crossfades so no splice clicks. Adds: a frame-0 hook sting (its own per hook), and at every hard cut a short shimmer
pitched to a different G-minor tone each time (owner rule: never the same transition sound twice). Writes public/sfx/cu-hook-<v>.wav."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR, FPS = 48000, 30
S = lambda f: int(round(f / FPS * SR))  # noqa: E731
HOOKS = {
    'santa': {'segs': [(472, 558), (350, 450), (600, 666), (766, 900)], 'lines': [0]},
    'elf': {'segs': [(116, 180), (180, 226), (244, 330), (460, 550), (766, 900)], 'lines': [0, 64]},
    'reveal': {'segs': [(566, 664), (244, 330), (350, 450), (766, 900)], 'lines': [0]},
}
STING = {'santa': [587.33, 783.99, 932.33], 'elf': [392.0, 466.16, 587.33], 'reveal': [783.99, 987.77, 1174.66]}  # santa = bright D, elf = low Gm, reveal = G major
JOIN = [1174.66, 1396.91, 1567.98, 1864.66, 2093.0]  # D6 F6 G6 Bb6 C7: one per cut, never repeated
rng = np.random.default_rng(5)


def tt(n):
    return np.arange(n) / SR


def tone(fq, dur, decay, partials=((1, 1.0), (2.76, 0.25), (5.4, 0.06)), att=0.002):
    t = tt(int(dur * SR))
    return sum(a * np.sin(2 * np.pi * fq * m * t) * np.exp(-t / (decay / m ** 0.5)) for m, a in partials) * np.minimum(1, t / att)


def jingle(g, dur=0.4):
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(8):
        at = int(rng.uniform(0, 0.35) * n)
        m = n - at
        out[at:] += np.sin(2 * np.pi * rng.uniform(4300, 7600) * tt(m)) * np.exp(-tt(m) / 0.05)
    return sosfilt(butter(2, 2500, 'highpass', fs=SR, output='sos'), out) * g


sr, src = wavfile.read('public/sfx/christmasunlocked.wav')
src = src.astype(float) / 32767
X = S(0.025)
for v, h in HOOKS.items():
    parts = []
    for a, b in h['segs']:
        seg = src[S(a):S(b)].copy()
        ramp = np.linspace(0, 1, X)[:, None]
        seg[:X] *= ramp
        seg[-X:] *= ramp[::-1]
        parts.append(seg)
    # join the segments (each already has 25 ms fade in/out)
    total = sum(len(p) for p in parts)  # butt-joined micro-fades: audio length == picture length
    out = np.zeros((total, 2))
    pos = 0
    joins = []
    for p in parts:
        out[pos:pos + len(p)] += p
        joins.append(pos)
        pos += len(p)
    # frame-0 sting: a quick rising 3-note music-box figure + a sleigh shake (each hook its own notes)
    for k, fq in enumerate(STING[v]):
        s = tone(fq, 1.2, 0.5) * 0.10
        i = S(1 + k * 3)
        out[i:i + len(s)] += np.stack([s * (0.8 - 0.2 * k), s * (0.6 + 0.2 * k)], 1)[:total - i]
    j = jingle(0.08)
    out[:len(j)] += np.stack([j, j * 0.7], 1)
    # each hard cut: a short glassy shimmer, a different pitch every time, panned alternately
    for k, at in enumerate(joins[1:]):
        s = tone(JOIN[k % len(JOIN)], 0.6, 0.18, ((1, 1.0), (2.0, 0.3)), att=0.001) * 0.07
        pan = 0.35 if k % 2 else -0.35
        out[at:at + len(s)] += np.stack([s * np.sqrt(0.5 * (1 - pan)), s * np.sqrt(0.5 * (1 + pan))], 1)[:total - at]
    # second hook line landing (elf): a soft felt thump
    for at in h['lines'][1:]:
        s = sosfilt(butter(2, 1200, 'lowpass', fs=SR, output='sos'), tone(196.0, 0.5, 0.2, ((1, 1.0), (2, 0.3)), att=0.006)) * 0.25
        i = S(at)
        out[i:i + len(s)] += np.stack([s, s], 1)[:total - i]
    fade = S(0.25)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    out = out / max(1e-9, np.abs(out).max()) * 0.7
    wavfile.write(f'public/sfx/cu-hook-{v}.wav', SR, (out * 32767).astype(np.int16))
    print(f'wrote public/sfx/cu-hook-{v}.wav {total / SR:.2f}s ({total / SR * FPS:.0f} f)')
