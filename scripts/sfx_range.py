"""Sound for the NIVOR "Range" ad v3 (src/nivor/NivorRange.tsx): three launches, three sonic worlds, one payoff.
  HOOK       "sea of clones": a muffled, same-note stock loop (every ad sounds alike) → droplet falls → plip + the
             sound OPENS (lowpass releases) straight into Orbit's kick
  ORBIT      punchy 128 bpm kick/hat pulse, a hit on every cut, ticks on the checkmarks, hard stop into the wipe
  wipe 1     glass swish + shimmer
  NIGHTJAR   dark cinematic: low drone, monitor blips, alert two-tone at the spike, warm resolve chime
  wipe 2     water drop + ripple swell
  FIELDNOTE  warm soft keys + tape room tone
  pull back  air rise; each "line" a soft breath; panes merge with liquid blubs; inhale
  finale     droplet plip, split shimmer, inhale, 3 f silence, Tesla-door THUNK + cinch + boom + dark tail
Timings MUST mirror R in the TSX. Writes public/sfx/range.wav
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
FPS = 30
O = 74  # hook length; everything after starts here (= O in the TSX)
TOTAL = 600 + O
R = {k: v + O for k, v in dict(wipe1=102, s2=120, wipe2=228, s3=240, pull=352, line1=380, line2=404, line3=428, merge=452,
                                drop=495, split=508, home=516, click=540, word=552, tag=562, cta=574).items()}
HOOK = dict(line2=40, fall=58, hit=O)
CUTS = [c + O for c in [0, 22, 46, 72, 96]]
NJ = dict(spike=50, res=68, line=76, brand=96)  # Nightjar beats, relative to R['wipe1']
rng = np.random.default_rng(9)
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
Rr = np.zeros(N)


def add(sig, i, pan=0.0, gain=1.0):
    n = min(len(sig), N - i)
    if n > 0 and i >= 0:
        L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan))
        Rr[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))


def noise(n):
    return rng.standard_normal(n)


def kick(g=1.0):
    n = int(0.35 * SR)
    t = tt(n)
    return np.sin(2 * np.pi * np.cumsum(48 + 120 * np.exp(-t / 0.03)) / SR) * env(n, 0.001, 0.12) * g


def hat(g=0.2):
    n = int(0.05 * SR)
    return filt(noise(n), 'highpass', 7000) * env(n, 0.0005, 0.012) * g


def tick(g=0.3, f0=2400):
    n = int(0.06 * SR)
    t = tt(n)
    return (filt(noise(n), 'bandpass', [f0, f0 * 3]) * env(n, 0.0003, 0.002) + np.sin(2 * np.pi * f0 * 0.5 * t) * env(n, 0.001, 0.01)) * g


def whoosh(dur, lo, hi, g=0.15):
    n = int(dur * SR)
    x = np.linspace(0, 1, n)
    return (filt(noise(n), 'bandpass', [lo, hi]) * np.sin(np.pi * x) ** 2) * g


def plip(g=0.4):
    n = int(0.5 * SR)
    t = tt(n)
    p = np.sin(2 * np.pi * np.cumsum(700 + 1100 * (1 - np.exp(-t / 0.012))) / SR) * env(n, 0.001, 0.05)
    b = np.sin(2 * np.pi * np.cumsum(180 - 80 * np.exp(-t / 0.03)) / SR) * env(n, 0.003, 0.09) * 0.8
    return (p + b) * g


def pad(dur, notes, g=0.05, att=0.8, rel=0.8):
    n = int(dur * SR)
    t = tt(n)
    out = sum(a * 0.5 * (np.sin(2 * np.pi * fq * t) + np.sin(2 * np.pi * fq * 1.003 * t + 1.1)) for fq, a in notes)
    e = np.minimum(1, t / att) * np.minimum(1, (t[-1] - t) / rel)
    return filt(out, 'lowpass', 2400) * e * g


def key(fq, g=0.12):
    """soft warm key (felt piano-ish): few harmonics, quick attack, long decay"""
    n = int(2.2 * SR)
    t = tt(n)
    tone = sum(np.sin(2 * np.pi * fq * k * t) * np.exp(-t / (1.2 / k)) / k ** 1.4 for k in range(1, 6))
    return filt(tone, 'lowpass', 3000) * np.minimum(1, t / 0.006) * g


# ---- HOOK: the clone loop. Same note, same pluck, 8ths, muffled (lowpass 700 Hz), slightly flat-sounding
hk = np.zeros(S(HOOK['hit']))
for i in range(int(HOOK['hit'] / FPS / (60 / 128 / 2)) + 1):
    n = int(0.22 * SR)
    t = tt(n)
    pl = sum(np.sin(2 * np.pi * 261.63 * k * t) * np.exp(-t / (0.09 / k)) / k for k in range(1, 5))
    a = int(i * 60 / 128 / 2 * SR)
    m = min(n, len(hk) - a)
    if m > 0:
        hk[a:a + m] += pl[:m] * 0.16
for i in range(int(HOOK['hit'] / FPS / (60 / 128)) + 1):
    a = int(i * 60 / 128 * SR)
    k_ = kick(0.3)
    m = min(len(k_), len(hk) - a)
    if m > 0:
        hk[a:a + m] += k_[:m]
add(filt(hk, 'lowpass', 700, 4) * np.minimum(1, np.linspace(0, 1, len(hk)) * 30), 0)
add(filt(noise(S(HOOK['hit'])), 'bandpass', [300, 2000]) * 0.006, 0)  # room
add(filt(noise(int(0.4 * SR)), 'highpass', 3500) * env(int(0.4 * SR), 0.03, 0.12) * 0.035, S(HOOK['line2']))
add(whoosh((HOOK['hit'] - HOOK['fall']) / FPS + 0.05, 1500, 7000, 0.07), S(HOOK['fall']))
add(plip(0.5), S(HOOK['hit']))
add(filt(noise(int(0.9 * SR)), 'lowpass', 900) * env(int(0.9 * SR), 0.04, 0.3) * 0.18, S(HOOK['hit']))
for k in range(10):
    g = int(0.2 * SR)
    fq = rng.choice([1760, 2217, 2637, 3520])
    add(np.sin(2 * np.pi * fq * tt(g)) * env(g, 0.004, 0.06) * 0.03, S(HOOK['hit']) + int(rng.uniform(0.02, 0.5) * SR), pan=rng.uniform(-0.7, 0.7))

# ---- ORBIT: 128 bpm pulse, a hit on each cut, ticks on checkmarks, hard stop at the wipe
beat = 60 / 128
t0 = O / FPS
while t0 < (R['wipe1'] + 2) / FPS:
    add(kick(0.55), int(t0 * SR))
    add(hat(0.12), int((t0 + beat / 2) * SR), pan=0.3)
    t0 += beat
bass = pad((R['wipe1'] + 2 - O) / FPS, [(73.42, 1.0), (110.0, 0.5)], g=0.10, att=0.02, rel=0.02)
add(bass, S(O))
for c in CUTS:
    add(whoosh(0.18, 2000, 9000, 0.10), S(c) - int(0.12 * SR))
    add(tick(0.35, 1800), S(c))
for i in range(3):
    add(tick(0.25, 3200 + i * 400), S(O + 22 + 4 + i * 5))
for i in range(3):
    add(kick(0.35), S(O + 72 + 4 + i * 4))
    add(tick(0.2, 2600), S(O + 72 + 4 + i * 4))

# ---- wipe 1: glass swish + shimmer
add(whoosh(0.7, 600, 6000, 0.16), S(R['wipe1']))
for k in range(14):
    g = int(0.2 * SR)
    fq = rng.choice([1760, 2217, 2637, 3520])
    add(np.sin(2 * np.pi * fq * tt(g)) * env(g, 0.004, 0.06) * 0.03, S(R['wipe1']) + int(rng.uniform(0.1, 0.6) * SR), pan=rng.uniform(-0.7, 0.7))

# ---- NIGHTJAR: dark drone, monitor blips, alert two-tone at the spike, warm resolve
w = R['wipe1']
add(pad((R['wipe2'] - w + 10) / FPS, [(55.0, 1.0), (82.41, 0.55), (110.0, 0.25)], g=0.09, att=0.4, rel=0.4), S(w + 4))
for k in range(8):  # monitor blips on the trace, every ~0.5 s, quiet
    if k * 15 < NJ['spike'] or k * 15 > NJ['res']:
        n = int(0.05 * SR)
        add(np.sin(2 * np.pi * 1320 * tt(n)) * env(n, 0.001, 0.012) * 0.05, S(w + 6 + k * 15), pan=-0.5 + k * 0.12)
for j, fq in enumerate([880, 659.25, 880, 659.25]):  # the alert
    n = int(0.16 * SR)
    add((np.sin(2 * np.pi * fq * tt(n)) + 0.3 * np.sin(4 * np.pi * fq * tt(n))) * env(n, 0.003, 0.08) * 0.09, S(w + NJ['spike']) + j * int(0.17 * SR))
add(filt(noise(int(0.5 * SR)), 'lowpass', 400) * env(int(0.5 * SR), 0.005, 0.15) * 0.25, S(w + NJ['spike']))
for k, fq in enumerate([293.66, 369.99, 440.0, 587.33]):  # resolved
    add(key(fq, 0.06), S(w + NJ['res']) + k * int(0.04 * SR), pan=-0.3 + 0.2 * k)
add(filt(noise(int(0.5 * SR)), 'highpass', 4000) * env(int(0.5 * SR), 0.05, 0.16) * 0.03, S(w + NJ['line']))

# ---- wipe 2: water drop + ripple swell
add(plip(0.42), S(R['wipe2']))
add(filt(noise(int(0.8 * SR)), 'lowpass', 700) * env(int(0.8 * SR), 0.05, 0.3) * 0.2, S(R['wipe2']))

# ---- FIELDNOTE: warm keys + room tone
for j, chord in enumerate([[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66]]):
    for k, fq in enumerate(chord):
        add(key(fq, 0.07), S(R['s3'] + j * 27) + k * int(0.03 * SR), pan=-0.2 + 0.2 * k)
room = filt(noise(S(R['pull'] - R['wipe2'])), 'bandpass', [200, 3000]) * 0.012
add(room, S(R['wipe2']))

# ---- pull back + lines + merge
add(whoosh(1.2, 300, 4000, 0.12), S(R['pull']))
add(pad((R['drop'] - R['pull']) / FPS, [(146.83, 1.0), (220.0, 0.6), (293.66, 0.35)], g=0.05), S(R['pull']))
for a in (R['line1'], R['line2'], R['line3']):
    add(filt(noise(int(0.4 * SR)), 'highpass', 3500) * env(int(0.4 * SR), 0.03, 0.12) * 0.03, S(a))
for k in range(3):
    n = int(0.4 * SR)
    t = tt(n)
    blub = np.sin(2 * np.pi * np.cumsum(220 + 260 * np.exp(-t / 0.02)) / SR) * env(n, 0.002, 0.07) * 0.18
    add(blub, S(R['merge'] + 14 + k * 5))

# ---- finale
add(plip(0.45), S(R['drop']))
for k in range(16):
    g = int(0.18 * SR)
    fq = rng.choice([1760, 2217, 2637, 3520, 4434])
    add(np.sin(2 * np.pi * fq * tt(g)) * env(g, 0.003, 0.05) * 0.03, S(R['split']) + int(rng.uniform(0, 0.4) * SR), pan=rng.uniform(-0.8, 0.8))
a, b = S(R['home']), S(R['click'] - 3)
x = np.linspace(0, 1, b - a)
add((np.sin(2 * np.pi * np.cumsum(30 + 12 * x) / SR) * 0.32 + filt(noise(b - a), 'bandpass', [150, 1800]) * 0.08) * x ** 2.2, a)
c = S(R['click'])
n = int(2.4 * SR)
t = tt(n)
body = np.sin(2 * np.pi * np.cumsum(72 + 95 * np.exp(-t / 0.014)) / SR) * env(n, 0.0015, 0.09)
panel = sum(a_ * np.sin(2 * np.pi * fq * t) * np.exp(-t / d_) for fq, a_, d_ in [(148, 0.45, 0.06), (231, 0.25, 0.04), (412, 0.12, 0.025)])
slap = filt(noise(n), 'bandpass', [180, 1600], 4) * env(n, 0.0004, 0.012) * 0.9
latch = filt(noise(n), 'bandpass', [1800, 5000]) * env(n, 0.0002, 0.0015) * 0.18
add(filt(body * 0.9 + panel * 0.6 + slap + latch, 'lowpass', 4500), c)
add(np.sin(2 * np.pi * np.cumsum(30 + 26 * np.exp(-t / 0.05)) / SR) * env(n, 0.003, 0.55) * 0.75, c)
k = c + int(0.13 * SR)
m = int(0.09 * SR)
tz = tt(m)
add(np.sin(2 * np.pi * np.cumsum(260 + 260 * tz / tz[-1]) / SR) * np.sin(np.pi * tz / tz[-1]) * 0.08, k)
q = int(0.05 * SR)
add(filt(noise(q), 'bandpass', [1200, 4200]) * env(q, 0.0003, 0.002) * 0.22 + np.sin(2 * np.pi * 180 * tt(q)) * env(q, 0.0008, 0.012) * 0.25, k + m)
tail = sum(a_ * (np.sin(2 * np.pi * fq * t) + 0.25 * np.sin(4 * np.pi * fq * t)) for fq, a_ in [(73.42, 1.0), (110.0, 0.6), (146.83, 0.45), (220.0, 0.18)])
add(filt(tail, 'lowpass', 900) * np.minimum(1, t / 0.25) * np.exp(-t / 1.6) * 0.12, c + int(0.05 * SR))
add(filt(noise(n), 'bandpass', [250, 2500]) * env(n, 0.12, 0.5) * 0.06, c + int(0.08 * SR))
for at in (R['word'], R['cta']):
    add(filt(noise(int(0.5 * SR)), 'highpass', 4000) * env(int(0.5 * SR), 0.05, 0.16) * 0.025, S(at))

# ---- hall, 3 f true silence before the THUNK, master
ir_n = int(2.4 * SR)
for ch in (L, Rr):
    ir = filt(noise(ir_n), 'lowpass', 4000) * np.exp(-tt(ir_n) / 0.55)
    ir[: int(0.02 * SR)] = 0
    wet = fftconvolve(ch, ir)[:N]
    ch += wet / np.abs(wet).max() * np.abs(ch).max() * 0.16
g0 = S(R['click'] - 3)
ramp = int(0.006 * SR)
gate = np.ones(N)
gate[g0:c] = 0
gate[g0 - ramp:g0] = np.linspace(1, 0, ramp)
L *= gate
Rr *= gate
mix = np.stack([L, Rr], 1)
mix -= mix.mean(0)
mix = np.tanh(mix / np.abs(mix).max() * 1.1) / np.tanh(1.1) * 0.89
wavfile.write('public/sfx/range.wav', SR, mix.astype(np.float32))
print('wrote public/sfx/range.wav', round(mix.shape[0] / SR, 2), 's')
