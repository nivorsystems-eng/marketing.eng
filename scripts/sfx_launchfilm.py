"""Sound for the NIVOR LAUNCH FILM (src/nivor/NivorLaunchFilm.tsx), 30 s. v2, 2026-10-15.
Owner rule: every sound is tone-shaped to what the viewer is watching; no transition sound repeats.
  - Every glass wave is the same picture but a different sound: its pan follows the front left→right, its resonance is
    tuned to the chord of the world it reveals, its filter sweeps toward that world (open / paper-dry / night-dark /
    dawn-warm / bright glass), and it lands in that world's own room (reverb bus).
  - Each study has its own instrument family: Ledgerwell = wood and paper, Quietpage = phone motor, felt and night air,
    Holdfast = a warm crowd and one detuning voice, Panes = callbacks to all three that converge into one chord.
The outro (750+) carries its own audio (NivorOutroV3 master, Tesla-door THUNK); the bed hands over to it.
Timings MUST mirror T in the TSX. Writes public/sfx/launchfilm.wav (v1 kept as scripts/sfx_launchfilm_v1.py)."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR, FPS, TOTAL = 48000, 30, 900
T = dict(wave=58, waveEnd=105, promise=120, s1=180, s2=330, s3=480, panes=620, outro=750)
WIPE = 18
rng = np.random.default_rng(23)
N = int(TOTAL / FPS * SR)
S = lambda f: int(round(f / FPS * SR))  # noqa: E731

# one stereo bus per room; each gets its own reverb at the end
BUSES = {k: np.zeros((2, N)) for k in ('dry', 'clone', 'sky', 'paper', 'night', 'warm', 'glass')}


def tt(n):
    return np.arange(n) / SR


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def env(n, a, d):
    t = tt(n)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def noise(n):
    return rng.standard_normal(n)


def add(sig, i, bus='dry', pan=0.0, gain=1.0):
    """pan may be a number or an array (automation, same length as sig)."""
    n = min(len(sig), N - i)
    if n <= 0 or i < 0:
        return
    p = np.broadcast_to(np.asarray(pan, float), (len(sig),))[:n]
    BUSES[bus][0, i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - p))
    BUSES[bus][1, i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + p))


def sweep(x, kind, f0, f1, curve=1.0, block=256):
    """time-varying 2nd-order filter: cutoff glides f0→f1 (log), state carried across blocks."""
    out = np.zeros_like(x)
    zi = np.zeros((2 if kind == 'bandpass' else 1, 2))  # a 2nd-order bandpass is two biquad sections
    nb = int(np.ceil(len(x) / block))
    for b in range(nb):
        u = (b / max(1, nb - 1)) ** curve
        fc = float(np.exp(np.log(f0) + (np.log(f1) - np.log(f0)) * u))
        fc = min(fc, SR / 2.6)
        wn = [fc / 1.6, fc * 1.6] if kind == 'bandpass' else fc  # bandpass = an octave-ish band around the moving centre
        sos = butter(2, wn, kind, fs=SR, output='sos')
        seg = x[b * block:(b + 1) * block]
        out[b * block:b * block + len(seg)], zi = sosfilt(sos, seg, zi=zi)
    return out


def ease(n, kind='out'):
    x = np.linspace(0, 1, n)
    return 1 - (1 - x) ** 3 if kind == 'out' else x * x * (3 - 2 * x)


def tone(fq, dur, decay, partials=((1, 1.0),), att=0.004, glide=None):
    n = int(dur * SR)
    t = tt(n)
    fcurve = fq if glide is None else fq * (glide[0] + (glide[1] - glide[0]) * np.minimum(1, t / glide[2]))
    ph = 2 * np.pi * np.cumsum(np.broadcast_to(fcurve, (n,))) / SR
    out = sum(a * np.sin(m * ph) * np.exp(-t / (decay / m ** 0.5)) for m, a in partials)
    return out * np.minimum(1, t / att)


# ---------------------------------------------------------------- instruments (each world has its own)
def wood(fq, g):          # Ledgerwell: a dry wooden counter tick, pitch drops as it lands
    n = int(0.09 * SR)
    t = tt(n)
    body = np.sin(2 * np.pi * np.cumsum(fq * (1 - 0.08 * np.minimum(1, t / 0.015))) / SR) * np.exp(-t / 0.028)
    knock = filt(noise(n), 'bandpass', [900, 3800]) * np.exp(-t / 0.004) * 0.35
    return (body + knock) * g


def marimba(fq, g, dur=1.4):
    return filt(tone(fq, dur, 0.45, ((1, 1.0), (3.93, 0.28), (9.2, 0.05)), att=0.002), 'lowpass', 5000) * g


def felt(fq, g, dur=2.6):  # Quietpage: a felt-muted piano note, soft attack, no bright edge
    return filt(tone(fq, dur, 1.1, ((1, 1.0), (2, 0.35), (3, 0.12)), att=0.03), 'lowpass', 1400) * g


def pluck(fq, g, dur=1.8):  # Holdfast: a warm nylon pluck
    n = int(dur * SR)
    t = tt(n)
    s = sum(np.sin(2 * np.pi * fq * k * t) * np.exp(-t / (0.9 / k)) / k ** 1.1 for k in range(1, 7))
    return filt(s, 'lowpass', 2600) * np.minimum(1, t / 0.003) * g


def glassbell(fq, g, dur=2.2):  # Panes / sky: struck glass, inharmonic and bright
    return tone(fq, dur, 0.8, ((1, 1.0), (2.32, 0.4), (4.25, 0.18), (6.63, 0.07)), att=0.001) * g


def pad(dur, notes, g, att=1.0, rel=1.0, lp=2200, lp_end=None):
    n = int(dur * SR)
    t = tt(n)
    out = sum(a * 0.5 * (np.sin(2 * np.pi * fq * t) + np.sin(2 * np.pi * fq * 1.004 * t + 1.3)) for fq, a in notes)
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, (t[-1] - t)) / rel)
    out = filt(out, 'lowpass', lp) if lp_end is None else sweep(out, 'lowpass', lp, lp_end)
    return out * e * g


# ---------------------------------------------------------------- the glass wave, tailored to where it goes
def wave_pass(start, frames, root, f0, f1, bus, gain=1.0, shimmer=None, body_lp=700):
    """start/frames in film frames. Pan rides the front (EASE_OUT like the picture); the noise body's filter sweeps
    f0→f1 toward the destination; a resonance tuned to the destination root swells as the band crosses centre;
    the shimmer arpeggiates destination chord tones left→right along the dispersion fringe."""
    pre = S(4)
    n = S(frames) + pre + S(10)
    i0 = S(start) - pre
    x = np.linspace(0, 1, n)
    front = np.clip((np.arange(n) - pre) / S(frames), 0, 1)
    front = 1 - (1 - front) ** 3
    pan = -0.85 + 1.7 * front
    amp = np.sin(np.pi * np.clip(x * 1.05, 0, 1)) ** 1.6
    air = sweep(noise(n), 'lowpass', f0, f1, curve=0.7) * amp * 0.16
    add(air, i0, bus, pan=pan, gain=gain)
    add(filt(noise(n), 'lowpass', body_lp) * amp ** 2 * 0.10, i0, bus, pan=pan * 0.6, gain=gain)  # the water's weight
    t = tt(n)
    res = sum(a * np.sin(2 * np.pi * root * m * t) for m, a in ((1, 1.0), (2.0, 0.35), (3.01, 0.12)))
    add(res * np.sin(np.pi * x) ** 3 * 0.045, i0, bus, pan=pan, gain=gain)
    for k, fq in enumerate(shimmer or []):
        at = i0 + pre + int(S(frames) * (0.15 + 0.7 * k / max(1, len(shimmer) - 1)) * 0.8)
        add(glassbell(fq, 0.018, 0.9), at, bus, pan=-0.7 + 1.4 * k / max(1, len(shimmer) - 1), gain=gain)


# ================================================================ 0–58 THE CLONE: the stock loop every launch video has
loop_len = S(T['wave'] + 10)
lp = np.zeros(loop_len)
step = 60 / 120 / 2
for i in range(int(loop_len / SR / step) + 1):
    a = int(i * step * SR)
    pl = tone(293.66, 0.2, 0.08, ((1, 1), (2, 0.5), (3, 0.33), (4, 0.25)), att=0.001) * 0.14
    m = min(len(pl), loop_len - a)
    if m > 0:
        lp[a:a + m] += pl[:m]
for i in range(int(loop_len / SR / (2 * step)) + 1):
    n = int(0.3 * SR)
    t = tt(n)
    k_ = np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t / 0.03)) / SR) * env(n, 0.001, 0.1) * 0.25
    a = int(i * 2 * step * SR)
    m = min(n, loop_len - a)
    if m > 0:
        lp[a:a + m] += k_[:m]
# the wave SWALLOWS the loop: its filter closes as the glass passes over it (not a fade)
w0 = S(T['wave'])
swallow = np.concatenate([filt(lp[:w0], 'lowpass', 900, 4), sweep(lp[w0:], 'lowpass', 900, 120, curve=0.5)])
swallow[w0:] *= np.linspace(1, 0, loop_len - w0) ** 0.7
add(swallow, 0, 'clone')
add(filt(noise(S(T['wave'])), 'bandpass', [300, 2000]) * 0.004, 0, 'clone')  # thin office room
# the generic tab swipe (Overview → Analytics, f 26–40): deliberately the flat stock swoosh, heard once
n = S(14)
add(filt(noise(n), 'bandpass', [600, 2400]) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.05, S(26), 'clone', pan=np.linspace(0.4, -0.4, n))

# ================================================================ 58–105 HERO WAVE: grey office → open sky (D)
wave_pass(T['wave'], T['waveEnd'] - T['wave'], 146.83, 350, 7000, 'sky', gain=1.15,
          shimmer=[587.33, 739.99, 880.0, 1174.66, 1479.98], body_lp=600)
# the reborn bars grow one by one (wave+4+i*3), left → right: rising glass taps up D major pentatonic
for i, fq in enumerate([587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98]):
    add(glassbell(fq, 0.022, 0.8), S(T['wave'] + 4 + i * 3), 'sky', pan=-0.6 + i * 0.17)
# the card swings up out of the glass (tilt settles over ~1 s): a soft rising air under it
n = S(30)
add(sweep(noise(n), 'bandpass', 300, 1200) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.03, S(T['wave'] + 4), 'sky')
# the promise (120): "Your product, understood in seconds." — the one moment of clarity: a rising fourth, A → D
add(glassbell(440.0, 0.05, 2.4), S(T['promise']), 'sky', pan=-0.1)
add(glassbell(587.33, 0.06, 2.8), S(T['promise'] + 5), 'sky', pan=0.1)
n = S(30)
add(filt(noise(n), 'lowpass', 900) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.025, S(T['promise']), 'sky')  # the card lifts

# ================================================================ 180 WAVE → LEDGERWELL: sky → paper (C), a dry room
wave_pass(T['s1'], WIPE, 130.81, 6000, 2200, 'paper', gain=0.9, shimmer=[523.25, 659.25, 783.99], body_lp=450)
for k in range(22):  # the paper world arrives behind the glass: a riffle of pages on the trailing edge
    n = int(0.012 * SR)
    g = filt(noise(n), 'bandpass', [1800, 6500]) * env(n, 0.0005, 0.004) * 0.06
    add(g, S(T['s1'] + 8) + int(k * 0.011 * SR + rng.uniform(0, 0.004) * SR), 'paper', pan=-0.2 + 0.03 * k)

# ================================================================ LEDGERWELL (finance close): wood and paper
s = T['s1']
n = S(16)  # the ledger card slides up from below (spring at 16): felt on a desk
add(sweep(noise(n), 'lowpass', 250, 900) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.05, S(s + 12), 'paper')
for i, fq in enumerate([1046.5, 880.0, 783.99, 698.46, 659.25]):  # digits pour in and bounce: revenue high, debits step down
    at = S(s + 10 + i * 9 + 2)
    add(wood(fq, 0.11), at, 'paper', pan=-0.15 + 0.07 * i)
    add(wood(fq * 1.01, 0.035), at + int(0.075 * SR), 'paper', pan=-0.15 + 0.07 * i)  # the settle bounce
n = S(12)  # the calendar card slides in from the right (36)
add(filt(noise(n), 'lowpass', 1100) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.035, S(s + 34), 'paper', pan=np.linspace(0.8, 0.35, n))
# "0.00" appears (58), ✓ at 64: the books balance — a rolled C major on wood
for k, fq in enumerate([523.25, 659.25, 783.99, 1046.5]):
    add(marimba(fq, 0.06), S(s + 64) + int(k * 0.028 * SR), 'paper', pan=-0.3 + 0.2 * k)
# the green bar fills 64–86: a pour, like water rising in a glass (resonance climbs as it fills)
n = S(22)
pour = sweep(noise(n), 'bandpass', 380, 1700, curve=0.8) * np.minimum(1, np.linspace(0, 6, n)) * np.linspace(1, 0.6, n) * 0.05
add(pour, S(s + 64), 'paper', pan=np.linspace(-0.4, 0.4, n))
# the calendar flips 9 → 3 (80–94): a paper flutter through the turn, then the page lands
n = int(0.32 * SR)
t = tt(n)
flutter = filt(noise(n), 'bandpass', [1500, 6000]) * (0.55 + 0.45 * np.sin(2 * np.pi * 38 * t)) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5 * 0.08
add(flutter, S(s + 82), 'paper', pan=0.45)
n = int(0.09 * SR)
add((np.sin(2 * np.pi * 140 * tt(n)) * env(n, 0.002, 0.03) + filt(noise(n), 'lowpass', 1500) * env(n, 0.001, 0.012) * 0.5) * 0.10, S(s + 94), 'paper', pan=0.45)
# the green panel rises (96–116) and "Books closed" lands (110–116): the ledger shuts — a low, satisfied thump
n = S(20)
add(sweep(noise(n), 'lowpass', 180, 700) * np.linspace(0, 1, n) ** 2 * 0.05, S(s + 96), 'paper')
n = int(0.35 * SR)
add((np.sin(2 * np.pi * np.cumsum(95 - 25 * np.minimum(1, tt(n) / 0.12)) / SR) * env(n, 0.002, 0.09)
     + filt(noise(n), 'lowpass', 400) * env(n, 0.001, 0.03) * 0.6) * 0.20, S(s + 116), 'paper')
add(marimba(261.63, 0.05, 2.0), S(s + 117), 'paper')

# ================================================================ 330 WAVE → QUIETPAGE: daylight paper → 3 AM (A), the room goes dark
wave_pass(T['s2'], WIPE, 110.0, 5000, 380, 'night', gain=0.95, shimmer=[440.0, 329.63], body_lp=300)

# ================================================================ QUIETPAGE (on-call): motor, felt, night air
s = T['s2']
add(filt(noise(S(150)), 'lowpass', 260) * 0.012, S(s + 4), 'night')  # night air in a dark bedroom
n = S(8)  # the screen wakes (8): a faint electric bloom
add(sweep(noise(n), 'bandpass', 2000, 5000) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.012 + np.sin(2 * np.pi * 1000 * tt(n)) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.006, S(s + 8), 'night')
# the phone buzzes 12–38, shaking at the picture's rate (6·sin(f·2.6) → 12.4 Hz): motor + rattle on the nightstand
n = S(26)
t = tt(n)
shake = 0.5 + 0.5 * np.sin(2 * np.pi * 12.4 * t)
gate = ((t % 0.62) < 0.42).astype(float)
gate = filt(gate, 'lowpass', 60)
motor = filt(np.sign(np.sin(2 * np.pi * 168 * t)) * 0.6 + np.sin(2 * np.pi * 168 * t), 'lowpass', 420) * shake * gate * 0.10
rattle = filt(noise(n), 'bandpass', [1800, 4200]) * shake ** 3 * gate * 0.025
add(motor + rattle, S(s + 12), 'night')
# RESOLVED (42): the buzz is gone; instead of an alarm, a calm falling fourth on felt — someone else handled it
add(felt(440.0, 0.07), S(s + 42), 'night', pan=-0.1)
add(felt(329.63, 0.06), S(s + 49), 'night', pan=0.1)
add(pad(1.6, [(220.0, 1), (329.63, 0.5), (493.88, 0.3)], 0.022, att=0.6, rel=0.8, lp=900), S(s + 44), 'night')  # the green glow spreads
# the screen dims (80–100) and the room breathes once: in, then a long out
n = int(2.8 * SR)
br = np.concatenate([np.linspace(0, 1, int(0.9 * SR)) ** 2, np.linspace(1, 0, n - int(0.9 * SR)) ** 1.5])
add(sweep(noise(n), 'lowpass', 700, 280) * br * 0.05, S(s + 72), 'night')
# dawn (100–138), the clock jumps to 7:04 (112): the room warms and one bird starts outside, far left
for k, (a, b) in enumerate([(3100, 4300), (3600, 2900), (3300, 4600)]):
    n = int(0.11 * SR)
    t = tt(n)
    ch = np.sin(2 * np.pi * np.cumsum(np.linspace(a, b, n)) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.014
    add(ch, S(s + 113) + int(k * 0.16 * SR), 'night', pan=-0.75)

# ================================================================ 480 WAVE → HOLDFAST: dawn → a warm room of people (B)
wave_pass(T['s3'], WIPE, 123.47, 900, 2600, 'warm', gain=0.95, shimmer=[493.88, 622.25, 739.99], body_lp=520)

# ================================================================ HOLDFAST (churn): a warm crowd and one voice that drifts
s = T['s3']
for k in range(160):  # the crowd of 54 dots: a soft murmur of tiny warm blips
    at = S(s + 4) + int(rng.uniform(0, (T['panes'] - s - 4) / FPS) * SR)
    fq = rng.uniform(260, 620)
    add(tone(fq, 0.05, 0.012, ((1, 1), (2, 0.2)), att=0.003) * 0.010, at, 'warm', pan=rng.uniform(-0.6, 0.6))
# one dot drifts away (8–44, EASE_OUT): a single voice leaves the chord — it sags flat and slides right
n = S(40)
t = tt(n)
dr = 1 - (1 - np.minimum(1, t / (36 / FPS))) ** 3
v = np.sin(2 * np.pi * np.cumsum(493.88 * (1 - 0.045 * dr)) / SR) * (0.5 + 0.5 * np.sin(np.pi * np.minimum(1, t / (n / SR)))) * 0.035
add(filt(v, 'lowpass', 1800), S(s + 8), 'warm', pan=0.05 + 0.7 * dr)
# the ring closes on it (42) — caught: a soft, magnetic snap
n = int(0.4 * SR)
t = tt(n)
add(sweep(noise(n), 'bandpass', 400, 2400) * env(n, 0.004, 0.06) * 0.06 + np.sin(2 * np.pi * 196 * t) * env(n, 0.002, 0.05) * 0.06, S(s + 42), 'warm', pan=0.7)
# it comes home (48+): the voice slides back up into tune and the crowd's chord resolves around it
n = S(26)
t = tt(n)
back = np.minimum(1, t / (22 / FPS))
v = np.sin(2 * np.pi * np.cumsum(493.88 * (1 - 0.045 * (1 - back))) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.03
add(filt(v, 'lowpass', 1800), S(s + 48), 'warm', pan=0.75 - 0.75 * back)
for k, fq in enumerate([246.94, 311.13, 369.99, 493.88]):
    add(pluck(fq, 0.07), S(s + 66) + int(k * 0.035 * SR), 'warm', pan=-0.3 + 0.2 * k)

# ================================================================ 620 WAVE → PANES: back into our glass (D), brightest
wave_pass(T['panes'], WIPE, 146.83, 2500, 9000, 'glass', gain=0.62, shimmer=[1174.66, 1479.98, 1760.0, 2349.32], body_lp=700)

# ================================================================ PANES: the three studies, as their own sounds, become one
s = T['panes']
add(wood(587.33, 0.10), S(s + 6), 'glass', pan=-0.6)          # pane 1 = Ledgerwell's wood
add(felt(739.99, 0.06, 1.6), S(s + 11), 'glass', pan=0.0)     # pane 2 = Quietpage's felt
add(pluck(880.0, 0.07, 1.6), S(s + 16), 'glass', pan=0.6)     # pane 3 = Holdfast's pluck
# merge (62): three voices glide to one D and bloom into glass
n = S(30)
t = tt(n)
g_ = np.minimum(1, t / 0.6)
for start, p in ((587.33, -0.6), (739.99, 0.0), (880.0, 0.6)):
    fcur = start * (587.33 / start) ** (1 - (1 - g_) ** 3)
    add(np.sin(2 * np.pi * np.cumsum(fcur) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.025, S(s + 58), 'glass', pan=p * (1 - g_))
add(glassbell(587.33, 0.06, 3.0), S(s + 66), 'glass')
add(glassbell(293.66, 0.04, 3.0), S(s + 66), 'glass')
# the pane scales up past the camera (88–128) into the outro: rising bright air that clears out before the THUNK
n = S(T['outro'] - (s + 88) - 2)
add(sweep(noise(n), 'highpass', 600, 5000) * np.linspace(0, 1, n) ** 2.5 * np.concatenate([np.ones(n - S(4)), np.linspace(1, 0, S(4))]) * 0.032, S(s + 88), 'glass')

# ================================================================ the bed: one chord per world, each with its own colour
for a, b, notes, g, lp, lp_end in [
        (T['wave'] + 6, T['s1'], [(146.83, 1), (220.0, 0.6), (293.66, 0.5), (369.99, 0.35)], 0.045, 1800, 3200),   # sky opens
        (T['s1'], T['s2'], [(130.81, 1), (196.0, 0.6), (261.63, 0.5), (329.63, 0.35)], 0.040, 2600, None),          # paper: dry, mid
        (T['s2'], T['s2'] + 100, [(110.0, 1), (164.81, 0.5), (220.0, 0.4)], 0.022, 700, 420),                      # 3 AM: dark, nearly gone
        (T['s2'] + 100, T['s3'], [(110.0, 1), (164.81, 0.5), (246.94, 0.4), (329.63, 0.3)], 0.030, 500, 2000),     # dawn: opens
        (T['s3'], T['panes'], [(123.47, 1), (185.0, 0.6), (246.94, 0.5), (293.66, 0.35)], 0.045, 1500, None),      # warm room
        (T['panes'], T['outro'] + 10, [(146.83, 1), (220.0, 0.6), (293.66, 0.5), (440.0, 0.3)], 0.045, 2600, 4200)]:  # our glass
    add(pad((b - a) / FPS + 0.6, notes, g, att=0.5, rel=0.7, lp=lp, lp_end=lp_end), S(a), 'dry')


# ---------------------------------------------------------------- rooms
def ir(sec, lp, bright=1.0, pre=0.0):
    n = int(sec * SR)
    t = tt(n)
    tail = [filt(noise(n), 'lowpass', lp) * np.exp(-t / (sec / 5)) for _ in range(2)]
    d = int(pre * SR)
    return [np.concatenate([np.zeros(d), x])[:n] * bright for x in tail]


ROOMS = {'dry': None, 'clone': (ir(0.25, 3000), 0.08), 'sky': (ir(1.6, 7000, pre=0.012), 0.22),
         'paper': (ir(0.45, 4500), 0.10), 'night': (ir(2.8, 1600, pre=0.03), 0.30),
         'warm': (ir(1.2, 3200, pre=0.01), 0.18), 'glass': (ir(2.0, 9000, pre=0.015), 0.15)}
BUSES['paper'] *= 1.5  # wood and paper are small sounds; lift the whole room, not each event
BUSES['night'] *= 0.72  # 3 AM should be the quietest room in the film
BUSES['glass'] *= 1.3
L, R = np.zeros(N), np.zeros(N)
for name, bus in BUSES.items():
    L += bus[0]
    R += bus[1]
    if ROOMS[name]:
        (il, irr), wet = ROOMS[name]
        L += fftconvolve(bus[0], il)[:N] * wet / np.sqrt(len(il) / SR)
        R += fftconvolve(bus[1], irr)[:N] * wet / np.sqrt(len(irr) / SR)

# hand the last 0.4 s over to the outro master's own audio
fade = np.ones(N)
k0 = S(T['outro'] + 4)
fade[k0:] = np.maximum(0, 1 - np.arange(N - k0) / S(12))
mix = np.stack([L * fade, R * fade], 1)
mix = filt(mix.T, 'highpass', 28).T
mix = mix / max(1e-9, np.abs(mix).max()) * 0.6
wavfile.write('public/sfx/launchfilm.wav', SR, (mix * 32767).astype(np.int16))
print('wrote public/sfx/launchfilm.wav', round(mix.shape[0] / SR, 2), 's')
