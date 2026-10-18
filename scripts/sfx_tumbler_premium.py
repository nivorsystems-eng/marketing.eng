"""Sound for the Nivor tumbler PREMIUM CUT (src/nivor/NivorTumblerPremium.tsx): Tesla-door, cinematic, no game sounds.

  - each ring: a smooth electric actuator (clean motor whine that rises and falls with the ring's real speed)
  - each lock: a muted, damped latch (felt, not heard as a note) — no musical blips
  - build: a low inhale (sub + air swell), no pitched riser
  - 3 frames of true silence
  - the payoff: Tesla-door THUNK (heavy damped low-mid body + panel resonance + muffled slap), then the soft-close CINCH
    (actuator zzt + tiny latch tick ~130 ms later: the signature), under it a trailer sub boom, then a dark warm tail
Timings MUST mirror PT in the TSX. Writes public/sfx/nivor-tumbler-premium.wav
`python scripts/sfx_tumbler_premium.py outro-v3` → same sound timed to NivorOutroV3 (public/sfx/nivor-outro-v3.wav):
  the drop's landing gets a soft latch, the four pieces get the actuators, the N's touchdown gets the thunk.
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
FPS = 30
TOTAL = 135
T = {'start': [10, 28, 46, 64], 'lock': [24, 42, 60, 78], 'click': 88}
OUT = 'public/sfx/nivor-tumbler-premium.wav'
if sys.argv[1:] == ['outro-v3']:  # mirrors T in src/nivor/NivorOutroV3.tsx (split 18, home 24+3i, click 48)
    TOTAL = 150
    T = {'land': 10, 'start': [18, 19, 20, 21], 'lock': [33, 36, 39, 42], 'click': 48}
    OUT = 'public/sfx/nivor-outro-v3.wav'
rng = np.random.default_rng(21)
N = int(TOTAL / FPS * SR)
S = lambda f: int(round(f / FPS * SR))  # noqa: E731  frame → sample


def bezier(x1, y1, x2, y2):
    def f(x):
        x = np.clip(x, 0, 1)
        t = x.copy()
        for _ in range(8):
            cx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3 - x
            dx = 3 * (1 - t) ** 2 * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t ** 2 * (1 - x2)
            t = np.clip(t - cx / np.where(np.abs(dx) < 1e-6, 1e-6, dx), 0, 1)
        return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3
    return f


EASE = bezier(0.83, 0, 0.17, 1)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def tt(n):
    return np.arange(n) / SR


def env(n, a, d):
    t = tt(n)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


L = np.zeros(N)
R = np.zeros(N)


def add(sig, i, pan=0.0, gain=1.0):
    n = min(len(sig), N - i)
    if n > 0:
        L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan))
        R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))


# 1. room tone: very low, dark air from the first frame (silence would feel like a dropout)
room = filt(rng.standard_normal(N), 'lowpass', 500) * 0.02
add(room * np.minimum(1, tt(N) / 0.3) * (tt(N) < (T['click'] - 3) / FPS), 0)

# 2. ring actuators: clean electric motor whine (fundamental + soft 2nd/3rd), pitch/level follow eased speed
for i, (s, l) in enumerate(zip(T['start'], T['lock'])):
    n = S(l) - S(s)
    x = np.linspace(0, 1, n)
    spd = np.gradient(EASE(x))
    spd = spd / spd.max()
    f0 = 210 + 380 * spd + 18 * i
    ph = 2 * np.pi * np.cumsum(f0) / SR
    motor = (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)) * spd ** 1.2 * 0.09
    gear = filt(rng.standard_normal(n), 'bandpass', [900, 3200]) * spd ** 2 * 0.012  # faint mechanism texture
    add(motor + gear, S(s), pan=[-0.4, 0.4, -0.25, 0.25][i])
    # 3. lock: muted damped latch (low-passed knock + soft body), felt more than heard
    m = int(0.18 * SR)
    t = tt(m)
    knock = filt(rng.standard_normal(m), 'bandpass', [400, 2500]) * env(m, 0.0005, 0.006) * 0.35
    body = np.sin(2 * np.pi * np.cumsum(95 + 140 * np.exp(-t / 0.008)) / SR) * env(m, 0.001, 0.03) * 0.4
    add(knock + body, S(l) - int(0.003 * SR), pan=[-0.3, 0.3, -0.2, 0.2][i])

# 3b. the drop touching the ledge: the same muted latch, lower and softer
if 'land' in T:
    m = int(0.25 * SR)
    t = tt(m)
    body = np.sin(2 * np.pi * np.cumsum(70 + 90 * np.exp(-t / 0.01)) / SR) * env(m, 0.001, 0.045) * 0.5
    add(body + filt(rng.standard_normal(m), 'bandpass', [300, 1500]) * env(m, 0.0005, 0.008) * 0.2, S(T['land']))

# 4. inhale: sub swell + rising dark air through the last lock into the click; cut 3 frames before
a, b = S(T['lock'][2]), S(T['click'] - 3)
n = b - a
x = np.linspace(0, 1, n)
sub = np.sin(2 * np.pi * np.cumsum(32 + 10 * x) / SR) * 0.32
air = filt(rng.standard_normal(n), 'bandpass', [150, 1800]) * 0.07
add((sub + air) * x ** 2.2, a)

# 5. THE THUNK (Tesla door) at the click
c = S(T['click'])
n = int(3.2 * SR)
t = tt(n)
body = np.sin(2 * np.pi * np.cumsum(72 + 95 * np.exp(-t / 0.014)) / SR) * env(n, 0.0015, 0.09)  # heavy damped low-mid
panel = sum(a_ * np.sin(2 * np.pi * fq * t) * np.exp(-t / d_) for fq, a_, d_ in [(148, 0.45, 0.06), (231, 0.25, 0.04), (412, 0.12, 0.025)])
slap = filt(rng.standard_normal(n), 'bandpass', [180, 1600], 4) * env(n, 0.0004, 0.012) * 0.9  # muffled, no fizz
latch = filt(rng.standard_normal(n), 'bandpass', [1800, 5000]) * env(n, 0.0002, 0.0015) * 0.18
thunk = filt(body * 0.9 + panel * 0.6 + slap + latch, 'lowpass', 4500)
add(thunk, c, gain=1.0)
# trailer sub boom underneath (drama), long and clean
boom = np.sin(2 * np.pi * np.cumsum(30 + 26 * np.exp(-t / 0.05)) / SR) * env(n, 0.003, 0.55) * 0.75
add(boom, c)
# soft-close cinch ~130 ms later: brief actuator zzt pulling the latch tight, then a tiny secondary tick
k = c + int(0.13 * SR)
m = int(0.09 * SR)
tz = tt(m)
zzt = np.sin(2 * np.pi * np.cumsum(260 + 260 * tz / tz[-1]) / SR) * np.sin(np.pi * tz / tz[-1]) * 0.08
add(zzt, k)
tick = filt(rng.standard_normal(int(0.05 * SR)), 'bandpass', [1200, 4200]) * env(int(0.05 * SR), 0.0003, 0.002) * 0.22
tb = np.sin(2 * np.pi * 180 * tt(int(0.05 * SR))) * env(int(0.05 * SR), 0.0008, 0.012) * 0.25
add(tick + tb, k + m)
# dark warm tail: a low open fifth (A1 + E2 + A2) blooms in under the boom and holds — certainty, not celebration
pad = 0
for fq, amp in [(55.0, 1.0), (82.41, 0.6), (110.0, 0.45), (164.8, 0.18)]:
    ph = 2 * np.pi * fq * t
    pad = pad + amp * (np.sin(ph) + 0.25 * np.sin(2 * ph))
pad = filt(pad, 'lowpass', 900) * np.minimum(1, t / 0.25) * np.exp(-t / 1.6) * 0.12
add(pad, c + int(0.05 * SR))
# a breath of high air on the flash (the light, heard), very quiet
sh = filt(rng.standard_normal(n), 'highpass', 5000) * env(n, 0.02, 0.35) * 0.02
add(sh, c, pan=0.0)

# 6. space: big dark hall on everything, then a hard gate for 3 frames of TRUE silence before the thunk
ir_n = int(2.6 * SR)
for ch in (L, R):
    ir = filt(rng.standard_normal(ir_n), 'lowpass', 3500) * np.exp(-tt(ir_n) / 0.6)
    ir[: int(0.02 * SR)] = 0
    wet = np.convolve(ch, ir)[:N]
    ch += wet / np.abs(wet).max() * np.abs(ch).max() * 0.18
g0, g1 = S(T['click'] - 3), c
ramp = int(0.006 * SR)
gate = np.ones(N)
gate[g0:g1] = 0.0
gate[g0 - ramp:g0] = np.linspace(1, 0, ramp)
L *= gate
R *= gate
mix = np.stack([L, R], 1)
mix -= mix.mean(0)
mix = np.tanh(mix / np.abs(mix).max() * 1.1) / np.tanh(1.1) * 0.89
wavfile.write(OUT, SR, mix.astype(np.float32))
print('wrote', OUT, round(mix.shape[0] / SR, 2), 's')
