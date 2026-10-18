"""Sound for "Clarity" (src/nivor/Clarity.tsx), one frame-exact stereo track. Gentle, natural, synced to motion
(OpenAI brand-film rule: subtle audio feedback for every motion), then the Tesla-door THUNK as the one hard hit.
Timings MUST mirror K in the TSX. Writes public/sfx/clarity.wav
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
FPS = 30
TOTAL = 300
K = {'touch': 40, 'split': 104, 'converge': 196, 'click': 238, 'word': 250}
rng = np.random.default_rng(5)
N = int(TOTAL / FPS * SR)
S = lambda f: int(round(f / FPS * SR))  # noqa: E731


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


t_all = tt(N)
c = S(K['click'])

# 1. airy bed: soft open chord (D + A + E, slow detuned sines) + filtered air, swells gently, ducks out before the click
bed = 0
for fq, a in [(146.83, 1.0), (220.0, 0.7), (329.63, 0.45), (440.0, 0.25), (659.26, 0.12)]:
    bed = bed + a * (np.sin(2 * np.pi * fq * t_all) + np.sin(2 * np.pi * fq * 1.003 * t_all + 1.3)) * 0.5
lfo = 0.75 + 0.25 * np.sin(2 * np.pi * 0.17 * t_all)
bed_env = np.minimum(1, t_all / 1.2) * (t_all < (K['click'] - 3) / FPS) * lfo
air = filt(rng.standard_normal(N), 'bandpass', [400, 5000]) * 0.03
add(filt(bed, 'lowpass', 2200) * 0.055 * bed_env + air * bed_env, 0)

# 2. droplet: gentle fall air, then the "plip" (fast upward pitch glide) + low blub + underwater swell
fall_n = S(K['touch'])
x = np.linspace(0, 1, fall_n)
add(filt(rng.standard_normal(fall_n), 'bandpass', [1500, 7000]) * x ** 3 * 0.04, 0)
n = int(0.6 * SR)
t = tt(n)
plip = np.sin(2 * np.pi * np.cumsum(700 + 1100 * (1 - np.exp(-t / 0.012))) / SR) * env(n, 0.001, 0.05) * 0.4
blub = np.sin(2 * np.pi * np.cumsum(180 - 80 * np.exp(-t / 0.03)) / SR) * env(n, 0.003, 0.09) * 0.35
swell = filt(rng.standard_normal(n), 'lowpass', 600) * env(n, 0.08, 0.35) * 0.25
add(plip + blub + swell, S(K['touch']))

# 3. split: glass shimmer (soft high partials, scattered, short) + a water swish
for k in range(26):
    st = S(K['split']) + int(rng.uniform(0, 0.7) * SR)
    g = int(0.18 * SR)
    fq = rng.choice([1760, 2217, 2637, 3520, 4434])
    tone = np.sin(2 * np.pi * fq * tt(g)) * env(g, 0.003, 0.05) * 0.035
    add(tone, st, pan=rng.uniform(-0.8, 0.8))
n = int(0.9 * SR)
swish = filt(rng.standard_normal(n), 'bandpass', [300, 3000]) * np.sin(np.pi * tt(n) / tt(n)[-1]) ** 2 * 0.12
add(swish, S(K['split']) - int(0.1 * SR))

# 4. underwater drift: slow panned filtered swells while the slabs swim
a, b = S(K['split'] + 15), S(K['converge'])
n = b - a
x = np.linspace(0, 1, n)
drift = filt(rng.standard_normal(n), 'lowpass', 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.6 * x * n / SR)) * 0.10
L[a:b] += drift * (0.6 + 0.4 * np.sin(x * 9))
R[a:b] += drift * (0.6 - 0.4 * np.sin(x * 9))

# 5. converge: low inhale (sub + dark air), cut 3 frames before the click
a, b = S(K['converge']), S(K['click'] - 3)
n = b - a
x = np.linspace(0, 1, n)
sub = np.sin(2 * np.pi * np.cumsum(30 + 12 * x) / SR) * 0.32
air2 = filt(rng.standard_normal(n), 'bandpass', [150, 1800]) * 0.08
add((sub + air2) * x ** 2.2, a)

# 6. THUNK (Tesla door) + soft-close cinch + trailer sub + dark tail + water ripple after
n = int(2.4 * SR)
t = tt(n)
body = np.sin(2 * np.pi * np.cumsum(72 + 95 * np.exp(-t / 0.014)) / SR) * env(n, 0.0015, 0.09)
panel = sum(a_ * np.sin(2 * np.pi * fq * t) * np.exp(-t / d_) for fq, a_, d_ in [(148, 0.45, 0.06), (231, 0.25, 0.04), (412, 0.12, 0.025)])
slap = filt(rng.standard_normal(n), 'bandpass', [180, 1600], 4) * env(n, 0.0004, 0.012) * 0.9
latch = filt(rng.standard_normal(n), 'bandpass', [1800, 5000]) * env(n, 0.0002, 0.0015) * 0.18
add(filt(body * 0.9 + panel * 0.6 + slap + latch, 'lowpass', 4500), c)
add(np.sin(2 * np.pi * np.cumsum(30 + 26 * np.exp(-t / 0.05)) / SR) * env(n, 0.003, 0.55) * 0.75, c)
k = c + int(0.13 * SR)
m = int(0.09 * SR)
tz = tt(m)
add(np.sin(2 * np.pi * np.cumsum(260 + 260 * tz / tz[-1]) / SR) * np.sin(np.pi * tz / tz[-1]) * 0.08, k)
q = int(0.05 * SR)
add(filt(rng.standard_normal(q), 'bandpass', [1200, 4200]) * env(q, 0.0003, 0.002) * 0.22 + np.sin(2 * np.pi * 180 * tt(q)) * env(q, 0.0008, 0.012) * 0.25, k + m)
pad = 0
for fq, amp in [(73.42, 1.0), (110.0, 0.6), (146.83, 0.45), (220.0, 0.18)]:  # D: same key as the bed, now low and certain
    ph = 2 * np.pi * fq * t
    pad = pad + amp * (np.sin(ph) + 0.25 * np.sin(2 * ph))
add(filt(pad, 'lowpass', 900) * np.minimum(1, t / 0.25) * np.exp(-t / 1.6) * 0.12, c + int(0.05 * SR))
rip = filt(rng.standard_normal(n), 'bandpass', [250, 2500]) * env(n, 0.12, 0.5) * 0.06  # the ripple wave, heard
add(rip, c + int(0.08 * SR))

# 7. wordmark: a single soft air breath
n = int(0.6 * SR)
add(filt(rng.standard_normal(n), 'highpass', 4000) * env(n, 0.05, 0.18) * 0.03, S(K['word']))

# 8. hall + 3 frames of true silence before the THUNK; master
ir_n = int(2.6 * SR)
for ch in (L, R):
    ir = filt(rng.standard_normal(ir_n), 'lowpass', 4000) * np.exp(-tt(ir_n) / 0.6)
    ir[: int(0.02 * SR)] = 0
    wet = fftconvolve(ch, ir)[:N]
    ch += wet / np.abs(wet).max() * np.abs(ch).max() * 0.2
g0 = S(K['click'] - 3)
ramp = int(0.006 * SR)
gate = np.ones(N)
gate[g0:c] = 0.0
gate[g0 - ramp:g0] = np.linspace(1, 0, ramp)
L *= gate
R *= gate
mix = np.stack([L, R], 1)
mix -= mix.mean(0)
mix = np.tanh(mix / np.abs(mix).max() * 1.1) / np.tanh(1.1) * 0.89
wavfile.write('public/sfx/clarity.wav', SR, mix.astype(np.float32))
print('wrote public/sfx/clarity.wav', round(mix.shape[0] / SR, 2), 's')
