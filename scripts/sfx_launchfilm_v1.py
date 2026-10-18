"""Sound for the NIVOR LAUNCH FILM v1 (src/nivor/NivorLaunchFilm.tsx), 30 s. The outro (750+) carries its own audio
(NivorOutroV3 master, Tesla-door THUNK); this bed fades out under it.
  CLONE   0–58     the stock loop every launch video has: one muffled pluck, 8ths, same note, thin room
  WAVE    58       water swell + glass shimmer; the loop is swallowed (lowpass closes) and a warm bed opens
  REBORN           bars tick in; soft key on the promise line (120)
  wipes            glass swish + sparkle on every study change
  LEDGERWELL       a tick per row as the digits land, a resolve chime on "0.00 ✓", paper flip on the calendar
  QUIETPAGE        phone buzz, resolve chime, then near-silence and one long breath ("sleep")
  HOLDFAST         a slow detuned drift while the dot leaves, a warm pluck on the catch
  PANES            three glass clicks, a liquid blub on the merge
Timings MUST mirror T in the TSX. Writes public/sfx/launchfilm.wav"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR, FPS, TOTAL = 48000, 30, 900
T = dict(wave=58, waveEnd=105, promise=120, s1=180, s2=330, s3=480, panes=620, outro=750)
WIPE = 18
rng = np.random.default_rng(11)
N = int(TOTAL / FPS * SR)
S = lambda f: int(round(f / FPS * SR))  # noqa: E731
L, R = np.zeros(N), np.zeros(N)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def tt(n):
    return np.arange(n) / SR


def env(n, a, d):
    t = tt(n)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def add(sig, i, pan=0.0, gain=1.0):
    n = min(len(sig), N - i)
    if n > 0 and i >= 0:
        L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan))
        R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))


def noise(n):
    return rng.standard_normal(n)


def whoosh(dur, lo, hi, g=0.15):
    n = int(dur * SR)
    x = np.linspace(0, 1, n)
    return filt(noise(n), 'bandpass', [lo, hi]) * np.sin(np.pi * x) ** 2 * g


def key(fq, g=0.12, dur=2.4):
    n = int(dur * SR)
    t = tt(n)
    tone = sum(np.sin(2 * np.pi * fq * k * t) * np.exp(-t / (1.3 / k)) / k ** 1.4 for k in range(1, 6))
    return filt(tone, 'lowpass', 3200) * np.minimum(1, t / 0.006) * g


def chime(fq, g=0.08):
    n = int(1.6 * SR)
    t = tt(n)
    return sum(np.sin(2 * np.pi * fq * m * t) * np.exp(-t / (0.9 / m)) for m in (1, 2.76, 5.4)) * np.minimum(1, t / 0.002) * g


def sparkle(at, count=9, g=0.025, spread=0.45):
    for _ in range(count):
        n = int(0.22 * SR)
        fq = rng.choice([1760, 2217, 2637, 3136, 3520])
        add(np.sin(2 * np.pi * fq * tt(n)) * env(n, 0.003, 0.07) * g, at + int(rng.uniform(0, spread) * SR), pan=rng.uniform(-0.7, 0.7))


def glass_click(g=0.22):
    n = int(0.12 * SR)
    t = tt(n)
    return (filt(noise(n), 'bandpass', [2500, 9000]) * env(n, 0.0002, 0.004) + np.sin(2 * np.pi * 3400 * t) * env(n, 0.0005, 0.03) * 0.5) * g


def blub(g=0.3):
    n = int(0.4 * SR)
    t = tt(n)
    return np.sin(2 * np.pi * np.cumsum(220 + 500 * (1 - np.exp(-t / 0.02))) / SR) * env(n, 0.002, 0.07) * g


def pad(dur, notes, g=0.05, att=1.0, rel=1.0):
    n = int(dur * SR)
    t = tt(n)
    out = sum(a * 0.5 * (np.sin(2 * np.pi * fq * t) + np.sin(2 * np.pi * fq * 1.004 * t + 1.3)) for fq, a in notes)
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, (t[-1] - t)) / rel)
    return filt(out, 'lowpass', 2200) * e * g


# ---- CLONE: the stock loop (muffled same-note pluck in 8ths + a soft kick), swallowed by the wave
loop_len = S(T['wave'] + 8)
lp = np.zeros(loop_len)
step = 60 / 120 / 2
for i in range(int(loop_len / SR / step) + 1):
    n = int(0.2 * SR)
    t = tt(n)
    pl = sum(np.sin(2 * np.pi * 293.66 * k * t) * np.exp(-t / (0.08 / k)) / k for k in range(1, 5))
    a = int(i * step * SR)
    m = min(n, loop_len - a)
    if m > 0:
        lp[a:a + m] += pl[:m] * 0.14
for i in range(int(loop_len / SR / (2 * step)) + 1):
    n = int(0.3 * SR)
    t = tt(n)
    k_ = np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t / 0.03)) / SR) * env(n, 0.001, 0.1) * 0.25
    a = int(i * 2 * step * SR)
    m = min(n, loop_len - a)
    if m > 0:
        lp[a:a + m] += k_[:m]
lp = filt(lp, 'lowpass', 900, 4)
fade = np.ones(loop_len)
w0 = S(T['wave'])
fade[w0:] = np.linspace(1, 0, loop_len - w0)
add(lp * fade, 0)
add(filt(noise(S(T['wave'])), 'bandpass', [300, 2000]) * 0.005, 0)

# ---- WAVE: water swell into the glass, shimmer, the bed opens
add(whoosh(1.0, 300, 5000, 0.16), S(T['wave']) - S(6))
add(filt(noise(int(1.2 * SR)), 'lowpass', 700) * env(int(1.2 * SR), 0.15, 0.35) * 0.14, S(T['wave']))
sparkle(S(T['wave'] + 4), 12, 0.03, 0.6)
# warm bed: D major-ish, chord per section, fades out under the outro
sections = [(T['wave'] + 6, T['s1'], [(146.83, 1), (220.0, 0.6), (293.66, 0.5), (369.99, 0.35)]),
            (T['s1'], T['s2'], [(130.81, 1), (196.0, 0.6), (261.63, 0.5), (329.63, 0.35)]),
            (T['s2'], T['s3'], [(110.0, 1), (164.81, 0.5), (220.0, 0.4)]),
            (T['s3'], T['panes'], [(123.47, 1), (185.0, 0.6), (246.94, 0.5), (293.66, 0.35)]),
            (T['panes'], T['outro'] + 12, [(146.83, 1), (220.0, 0.6), (293.66, 0.5), (440.0, 0.3)])]
for a, b, notes in sections:
    g = 0.03 if a == T['s2'] else 0.05  # Quietpage: the bed almost disappears
    add(pad((b - a) / FPS + 0.6, notes, g=g, att=0.5, rel=0.6), S(a))
# reborn bars tick in, then the promise line
for i in range(8):
    add(glass_click(0.05), S(T['wave'] + 4 + i * 3), pan=-0.5 + i * 0.14)
add(key(587.33, 0.10), S(T['promise']))

# ---- study wipes
for w in (T['s1'], T['s2'], T['s3'], T['panes']):
    add(whoosh(0.7, 800, 7000, 0.10), S(w) - S(3))
    sparkle(S(w + 2), 6, 0.02, 0.35)

# ---- LEDGERWELL
s = T['s1']
for i in range(5):
    add(glass_click(0.09), S(s + 10 + i * 9 + 6), pan=0.2)
add(chime(880, 0.06), S(s + 64))
add(whoosh(0.35, 1200, 6000, 0.07), S(s + 80))
add(whoosh(0.6, 300, 2500, 0.08), S(s + 94))
add(chime(587.33, 0.05), S(s + 112))
add(filt(noise(int(0.08 * SR)), 'bandpass', [1500, 5000]) * env(int(0.08 * SR), 0.001, 0.02) * 0.12, S(s + 93))
add(key(440.0, 0.09), S(s + 30))

# ---- QUIETPAGE
s = T['s2']
n = S(26)
tb = tt(n)
buzz = np.sin(2 * np.pi * 150 * tb) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 6 * tb))) * 0.10
add(filt(buzz, 'lowpass', 600), S(s + 12))
add(chime(659.25, 0.06), S(s + 42))
n = int(2.6 * SR)
add(filt(noise(n), 'lowpass', 500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.07, S(s + 70))  # one long breath

# ---- HOLDFAST
s = T['s3']
n = S(36)
td = tt(n)
add(np.sin(2 * np.pi * (330 - 40 * td) * td) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.025, S(s + 8), pan=0.4)
add(key(493.88, 0.11), S(s + 48))
add(key(739.99, 0.05), S(s + 24))

# ---- PANES
s = T['panes']
for i, k in enumerate((6, 11, 16)):
    add(glass_click(0.16), S(s + k), pan=-0.5 + 0.5 * i)
add(key(587.33, 0.08), S(s + 40))
add(blub(0.25), S(s + 46))
add(blub(0.18), S(s + 50))
add(whoosh(0.6, 400, 4000, 0.06), S(T['outro']) - S(10))

mix = np.stack([L, R], 1)
mix = mix / max(1e-9, np.abs(mix).max()) * 0.6
wavfile.write('public/sfx/launchfilm.wav', SR, (mix * 32767).astype(np.int16))
print('wrote public/sfx/launchfilm.wav', mix.shape[0] / SR, 's')
