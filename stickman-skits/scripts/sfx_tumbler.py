"""Sound design for the Nivor neon tumbler sting (src/nivor/NivorTumbler.tsx), rendered as ONE frame-exact stereo track.

Tech, not toy: servo whir tracks each ring's real speed, every lock is a digital confirm blip (E5 → F#5 → G#5 → B5, a
rising major line), a riser builds, 2 frames of dead air, then the CLICK + DING resolves on E6 with a warm E-major bloom
and sparkle: the "you won" moment. Timings MUST mirror T in NivorTumbler.tsx.
Writes public/sfx/nivor-tumbler.wav
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
FPS = 30
TOTAL = 110  # frames
T = {'start': [6, 20, 34, 48], 'lock': [17, 31, 45, 58], 'riser': [50, 66], 'click': 68}
SPIN = [150, -120, 205, -115]  # ring travel (deg) during each phase (same as the pieces' correction)
rng = np.random.default_rng(11)
N = int(TOTAL / FPS * SR)
fr = lambda f: int(f / FPS * SR)  # noqa: E731


def bezier(x1, y1, x2, y2):
    def f(x):
        x = np.clip(x, 0, 1)
        t = x.copy()
        for _ in range(8):  # Newton on x(t)
            cx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3 - x
            dx = 3 * (1 - t) ** 2 * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t ** 2 * (1 - x2)
            t = np.clip(t - cx / np.where(np.abs(dx) < 1e-6, 1e-6, dx), 0, 1)
        return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3
    return f


EASE = bezier(0.83, 0, 0.17, 1)


def bp(x, lo, hi, order=4):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def lp(x, hi, order=2):
    return sosfilt(butter(order, hi, 'lowpass', fs=SR, output='sos'), x)


def tt(n):
    return np.arange(n) / SR


def adsr(n, a, d):
    t = tt(n)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


L = np.zeros(N)
R = np.zeros(N)


def add(sig, at, pan=0.0, gain=1.0):
    i = fr(at) if isinstance(at, (int, float)) and at < TOTAL + 1 else int(at)
    n = min(len(sig), N - i)
    if n <= 0:
        return
    L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan))
    R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))


# 1. sub drone + air bed: builds under the whole lock sequence, cut dead 2 frames before the click (suck-out)
t_all = tt(N)
bed_env = np.clip(t_all / (T['click'] / FPS), 0, 1) ** 1.6 * (t_all < (T['click'] - 2) / FPS)
drone = (np.sin(2 * np.pi * 48 * t_all) + 0.4 * np.sin(2 * np.pi * 96.3 * t_all)) * 0.22
air = lp(bp(rng.standard_normal(N), 200, 2400, 2), 1800) * 0.05
add((drone + air) * bed_env, 0)

# 1b. neon strike-on at frame 0 (the hook needs sound on frame 0): flickering mains buzz + power-on chirp + sub drop
n = int(0.5 * SR)
t = tt(n)
flick = np.repeat(np.array([1, 0.3, 1, 0.6, 1, 0.85, 1, 1, 1, 1, 1, 1, 1, 1, 1]), int(SR / FPS) + 1)[:n]
buzz = sum(np.sin(2 * np.pi * 100 * k * t) / k for k in range(1, 12)) * flick * np.exp(-t / 0.22) * 0.12
buzz = bp(buzz, 90, 5000)
chirp_f = 600 * (2400 / 600) ** np.clip(t / 0.09, 0, 1)
chirp = np.sin(2 * np.pi * np.cumsum(chirp_f) / SR) * adsr(n, 0.002, 0.05) * 0.16
sub = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t / 0.15) + 35) / SR) * adsr(n, 0.004, 0.2) * 0.45
add(buzz + chirp + sub, 0)

# 2. servo whir per ring: pitch + level follow the ring's eased angular speed
for i, (s, l) in enumerate(zip(T['start'], T['lock'])):
    n = fr(l) - fr(s)
    x = np.linspace(0, 1, n)
    speed = np.gradient(EASE(x)) * n  # normalised: peak ≈ 2–3 at mid-travel
    speed = speed / speed.max()
    f0 = 140 + 520 * speed
    ph = 2 * np.pi * np.cumsum(f0) / SR
    tone = sum(np.sin(k * ph) / k for k in range(1, 7))  # bright saw-ish servo
    whir = bp(tone, 180, 3200) * speed ** 1.3 * 0.16
    whir += bp(rng.standard_normal(n), 2500, 9000) * speed ** 2 * 0.03  # bearing hiss
    add(whir, s, pan=[-0.5, 0.5, -0.3, 0.3][i])
    # digital detents: tiny 5 kHz blips each 9° the ring travels
    ang = EASE(x) * abs(SPIN[i])
    for k in np.nonzero(np.diff(np.floor(ang / 9)))[0]:
        blip = np.sin(2 * np.pi * 5200 * tt(200)) * adsr(200, 0.0003, 0.0012) * 0.10
        add(blip, fr(s) + k, pan=[-0.5, 0.5, -0.3, 0.3][i])

# 3. lock confirms: transient + tight body + rising confirm note (E5 F#5 G#5 B5 → resolves to E6 on the ding)
NOTES = [659.26, 739.99, 830.61, 987.77]
for i, l in enumerate(T['lock']):
    n = int(0.25 * SR)
    t = tt(n)
    trans = bp(rng.standard_normal(n), 3000, 14000) * adsr(n, 0.0002, 0.0018) * 0.28
    fb = 160 * np.exp(-t / 0.01) + 70
    body = np.sin(2 * np.pi * np.cumsum(fb) / SR) * adsr(n, 0.0008, 0.025) * 0.3
    note = NOTES[i]
    mod = np.sin(2 * np.pi * note * 2 * t) * 1.2 * np.exp(-t / 0.03)
    conf = np.sin(2 * np.pi * note * t + mod) * adsr(n, 0.002, 0.09) * 0.28
    add(trans + body + conf, fr(l) - int(0.004 * SR), pan=[-0.35, 0.35, -0.2, 0.2][i])

# 4. riser: noise sweep + exponential sine sweep, swells, then cut dead 2 frames before the click
a, b = T['riser']
n = fr(b) - fr(a)
x = np.linspace(0, 1, n)
sweep_f = 180 * (1300 / 180) ** (x ** 1.5)
sweep = np.sin(2 * np.pi * np.cumsum(sweep_f) / SR) * 0.10
noise = rng.standard_normal(n)
nz = bp(noise, 600, 3000) * (1 - x) + bp(noise, 3000, 12000) * x
riser = (sweep + nz * 0.12) * x ** 2.4 * 0.6
add(riser, a)

# 5. CLICK + DING (the payoff)
c = fr(T['click'])
n = int(3.0 * SR)
t = tt(n)
# impact: deep tight mechanical-digital thump
thump = np.sin(2 * np.pi * np.cumsum(38 + 90 * np.exp(-t / 0.018)) / SR) * adsr(n, 0.001, 0.16) * 0.95
snap = bp(rng.standard_normal(n), 2000, 16000) * adsr(n, 0.0002, 0.003) * 0.9
knock = np.sin(2 * np.pi * np.cumsum(140 + 260 * np.exp(-t / 0.006)) / SR) * adsr(n, 0.0005, 0.03) * 0.5
add(thump + snap + knock, c)


# ding: bright FM bell on E6 with harmonic partials, stereo-detuned, long clean tail
def bell(f, detune):
    f = f * 2 ** (detune / 1200)
    idx = 2.2 * np.exp(-t / 0.06)
    out = 0
    for k, amp, dec in [(1, 1.0, 1.7), (2, 0.32, 0.9), (3, 0.12, 0.5), (4.2, 0.05, 0.25)]:
        out = out + amp * np.sin(2 * np.pi * f * k * t + idx * np.sin(2 * np.pi * f * k * 1.0 * t)) * np.exp(-t / dec)
    return out * np.minimum(1, t / 0.0015)


dl, dr = bell(1318.5, -4), bell(1318.5, 4)
L[c:c + n] += dl[: N - c] * 0.34
R[c:c + n] += dr[: N - c] * 0.34
# warm E-major bloom underneath (the "won" warmth), soft attack
pad = 0
for k, f in enumerate([329.63, 415.30, 493.88, 659.26]):
    ph = 2 * np.pi * f * t
    pad = pad + (np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)) * (0.9 - 0.12 * k)
pad = lp(pad, 2400) * np.minimum(1, t / 0.07) * np.exp(-t / 1.1) * 0.10
add(pad, c)
# sparkle: tiny high grains scattered over the first 0.7 s
for _ in range(34):
    st = rng.uniform(0.01, 0.7) ** 1.6
    g = int(0.03 * SR)
    fq = rng.uniform(4200, 9500)
    grain = np.sin(2 * np.pi * fq * tt(g)) * adsr(g, 0.001, 0.008) * 0.07 * (1 - st / 0.75)
    add(grain, c + int(st * SR), pan=rng.uniform(-0.9, 0.9))

# 6. space: stereo convolution reverb (short pre-delay), then master to -1 dBFS
ir_n = int(2.2 * SR)
for ch in (L, R):
    ir = rng.standard_normal(ir_n) * np.exp(-tt(ir_n) / 0.45)
    ir = lp(ir, 7000)
    ir[: int(0.012 * SR)] = 0
    wet = np.convolve(ch, ir)[:N]
    ch += wet / np.abs(wet).max() * np.abs(ch).max() * 0.22
g0, g1 = fr(T['click'] - 2), fr(T['click'])
ramp = int(0.004 * SR)
gate = np.ones(N)
gate[g0:g1] = 0.0
gate[g0 - ramp:g0] = np.linspace(1, 0, ramp)
L *= gate
R *= gate
mix = np.stack([L, R], 1)
mix -= mix.mean(0)
mix = np.tanh(mix / np.abs(mix).max() * 1.15) / np.tanh(1.15) * 0.89
wavfile.write('public/sfx/nivor-tumbler.wav', SR, mix.astype(np.float32))
print('wrote public/sfx/nivor-tumbler.wav', mix.shape[0] / SR, 's')
