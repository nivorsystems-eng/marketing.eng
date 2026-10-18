"""Sound for CHRISTMAS UNLOCKED launch film (src/clients/ChristmasUnlockedFilm.tsx), 30 s. v1, 2026-10-15.
Score: the Carol of the Bells / Shchedryk ostinato (Leontovych, 1916; public-domain melody) on a music box, G minor =
the mystery. It never resolves until the end card's padlock opens, where the harmony turns G MAJOR (Picardy third) =
"unlocked". One bar = 36 frames (3/4, quarter = 12 f), so every scene cut sits on a bar or half bar.
Owner rule (tailored-sfx): no transition sound repeats. Each ribbon wipe pans with its own direction and is
filtered toward the room it lands in; every UI event is pitched into the chord under it.
v2 (owner: "audio clarity is important"): music ducks under every UI sound, event chimes get their own short bright
room (not the music hall), shorter reverb with its lows cut, thinner pads, low-mid cleanup. v1 = sfx_christmasunlocked_v1.py.
Timings MUST mirror T in the TSX. Writes public/sfx/christmasunlocked.wav."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR, FPS, TOTAL = 48000, 30, 900
T = dict(before=108, after=180, key=234, clue=342, santa=450, finale=558, founder=666, end=756)
BAR, Q = 36, 12
rng = np.random.default_rng(11)
N = int(TOTAL / FPS * SR)
S = lambda f: int(round(f / FPS * SR))  # noqa: E731
BUSES = {k: np.zeros((2, N)) for k in ('dry', 'hall', 'room', 'cozy', 'shall')}
EV = {'on': False}  # once True, every add() is a sound EVENT: it ducks the music, and its 'hall' goes to the short bright 'shall'
EVENTS = []


def tt(n):
    return np.arange(n) / SR


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def noise(n):
    return rng.standard_normal(n)


def add(sig, i, bus='dry', pan=0.0, gain=1.0):
    n = min(len(sig), N - i)
    if n <= 0 or i < 0:
        return
    if EV['on']:
        EVENTS.append(i)
        if bus == 'hall':
            bus = 'shall'
    p = np.broadcast_to(np.asarray(pan, float), (len(sig),))[:n]
    BUSES[bus][0, i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - p))
    BUSES[bus][1, i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + p))


def sweep(x, kind, f0, f1, curve=1.0, block=256):
    out = np.zeros_like(x)
    zi = np.zeros((2 if kind == 'bandpass' else 1, 2))
    nb = int(np.ceil(len(x) / block))
    for b in range(nb):
        u = (b / max(1, nb - 1)) ** curve
        fc = min(float(np.exp(np.log(f0) + (np.log(f1) - np.log(f0)) * u)), SR / 2.6)
        wn = [fc / 1.6, fc * 1.6] if kind == 'bandpass' else fc
        sos = butter(2, wn, kind, fs=SR, output='sos')
        seg = x[b * block:(b + 1) * block]
        out[b * block:b * block + len(seg)], zi = sosfilt(sos, seg, zi=zi)
    return out


def tone(fq, dur, decay, partials=((1, 1.0),), att=0.004):
    n = int(dur * SR)
    t = tt(n)
    return sum(a * np.sin(2 * np.pi * fq * m * t) * np.exp(-t / (decay / m ** 0.5)) for m, a in partials) * np.minimum(1, t / att)


NOTE = {}
for i, nm in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']):
    for o in range(1, 8):
        NOTE[f'{nm}{o}'] = 440.0 * 2 ** ((i - 9) / 12 + (o - 4))


# ---------------------------------------------------------------- instruments
def musicbox(fq, g, dur=1.6):     # comb tine: bright, inharmonic overtones, quick metallic attack
    return tone(fq, dur, 0.55, ((1, 1.0), (3.0, 0.22), (5.4, 0.07), (8.9, 0.025)), att=0.0015) * g


def celesta(fq, g, dur=2.2):
    return filt(tone(fq, dur, 0.9, ((1, 1.0), (2, 0.18), (4, 0.05)), att=0.002), 'lowpass', 7000) * g


def bell(fq, g, dur=3.0):         # church-ish tubular bell, inharmonic
    return tone(fq, dur, 1.3, ((0.5, 0.35), (1, 1.0), (1.19, 0.4), (1.56, 0.3), (2.0, 0.25), (2.51, 0.12), (3.0, 0.08)), att=0.002) * g


def pizz(fq, g, dur=0.9):         # Karplus-Strong plucked string
    p = int(SR / fq)
    n = int(dur * SR)
    buf = noise(p) * 0.5
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return filt(out, 'lowpass', 1800) * g


def felt(fq, g, dur=0.5):
    return filt(tone(fq, dur, 0.22, ((1, 1.0), (2, 0.3), (3, 0.08)), att=0.006), 'lowpass', 2400) * g


def click(g, f0=2500, f1=6000, d=0.004):
    n = int(0.03 * SR)
    return filt(noise(n), 'bandpass', [f0, f1]) * np.exp(-tt(n) / d) * g


def jingle(g, dur=0.35, bright=1.0):  # a sleigh-bell shake: a cluster of tiny bright inharmonic pings
    n = int(dur * SR)
    out = np.zeros(n)
    for k in range(9):
        at = int(rng.uniform(0, 0.4) * n)
        fq = rng.uniform(4200, 7800) * bright
        m = n - at
        out[at:] += np.sin(2 * np.pi * fq * tt(m)) * np.exp(-tt(m) / 0.05) * rng.uniform(0.4, 1)
    return filt(out, 'highpass', 2500) * g


def pad(dur, notes, g, att=0.8, rel=0.8, lp=1800, lp_end=None):
    n = int(dur * SR)
    t = tt(n)
    out = sum(a * (np.sin(2 * np.pi * fq * t) + 0.6 * np.sin(2 * np.pi * fq * 1.005 * t + 1.1) + 0.3 * np.sin(2 * np.pi * fq * 2.002 * t)) for fq, a in notes)
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, t[-1] - t) / rel)
    out = filt(out, 'lowpass', lp) if lp_end is None else sweep(out, 'lowpass', lp, lp_end)
    return out * e * g


def satin(frames, pan0, pan1, f0, f1, g, pitch=None):
    """a ribbon pulled through the frame: band-limited noise (fabric) + a faint tone that glides like the ribbon moves."""
    n = S(frames) + S(6)
    x = np.linspace(0, 1, n)
    amp = np.sin(np.pi * np.clip(x * 1.1, 0, 1)) ** 1.4
    body = sweep(noise(n), 'bandpass', f0, f1, curve=0.8) * amp * 0.5
    out = body
    if pitch:
        fcur = pitch[0] * (pitch[1] / pitch[0]) ** x
        out = out + np.sin(2 * np.pi * np.cumsum(fcur) / SR) * amp ** 2 * 0.12
    pan = pan0 + (pan1 - pan0) * (1 - (1 - x) ** 2)
    return out * g, pan


# ================================================================ score
OST = [('Bb', 0), ('A', 12), ('Bb', 18), ('G', 24)]  # per bar: q, 8th, 8th, q (3/4)
BASS_CYCLE = ['G2', 'G2', 'F2', 'F2', 'Eb2', 'Eb2', 'D2', 'D2']


def ost_bar(start, octave, g, bus='hall', inst=musicbox, pan=0.0, lp=None):
    for nm, off in OST:
        s = inst(NOTE[f'{nm}{octave}'], g)
        if lp:
            s = filt(s, 'lowpass', lp)
        add(s, S(start + off), bus, pan=pan)


bars = range(0, TOTAL // BAR + 1)
for b in bars:
    s = b * BAR
    if s >= T['end'] + 20:
        break  # the end card's unlock takes over with the major resolution
    if s < T['before']:                         # hook: music box alone, a little hesitant, centre
        ost_bar(s, 5, 0.10, pan=0.1 * np.sin(b))
    elif s < T['after']:                        # waiting: same tune, muffled and grey, through a wall
        ost_bar(s, 5, 0.08, bus='room', lp=900)
    elif s < T['founder']:                      # the hunt is on: up an octave on celesta + music box doubling
        ost_bar(s, 5, 0.07, pan=-0.25)
        ost_bar(s, 6, 0.045, inst=celesta, pan=0.25)
        if s >= T['key']:
            bn = BASS_CYCLE[(b - T['key'] // BAR) % 8]
            for off in (0, 12, 24):
                add(pizz(NOTE[bn], 0.22 if off == 0 else 0.12), S(s + off), 'room', pan=-0.15)
        if s >= T['finale']:                    # morning: the bell answers on beat 1
            add(bell(NOTE['G4'] if (b % 2) else NOTE['D5'], 0.05, 2.4), S(s), 'hall', pan=0.3)
    else:                                       # founder: hushed, only the top line, slower feel
        if (b % 2) == 0:
            ost_bar(s, 5, 0.06, inst=celesta, pan=0.0)

# sleigh-bell eighths from the bloom to the founder (the chase), quieter under the phone so UI sounds read
for k in range((T['founder'] - T['after']) // 6):
    fr = T['after'] + k * 6
    g = 0.035 if fr < T['key'] else (0.02 if fr < T['finale'] else 0.03)
    add(jingle(g * (1.3 if k % 6 == 0 else 1), 0.18), S(fr), 'room', pan=0.45 if k % 2 else 0.25)

# pads: Gm colour all the way; a darker Eb under the waiting; the Picardy G major only at the unlock
for a, b, notes, g, lp, lp_end in [
        (0, T['before'] + 6, [(NOTE['G2'], 1), (NOTE['D3'], 0.6), (NOTE['Bb3'], 0.4)], 0.030, 900, 1500),
        (T['before'], T['after'], [(NOTE['Eb2'], 1), (NOTE['Bb2'], 0.5), (NOTE['G3'], 0.3)], 0.026, 500, 380),
        (T['after'], T['key'] + 6, [(NOTE['G2'], 1), (NOTE['D3'], 0.7), (NOTE['Bb3'], 0.5), (NOTE['D4'], 0.3)], 0.034, 900, 3200),
        (T['key'], T['finale'] + 6, [(NOTE['G2'], 1), (NOTE['D3'], 0.5), (NOTE['Bb3'], 0.35)], 0.020, 1300, None),
        (T['finale'], T['founder'] + 6, [(NOTE['Eb2'], 1), (NOTE['Bb2'], 0.6), (NOTE['G3'], 0.5), (NOTE['D4'], 0.3)], 0.034, 1400, 3000),
        (T['founder'], T['end'] + 22, [(NOTE['C3'], 1), (NOTE['G3'], 0.5), (NOTE['Eb4'], 0.35)], 0.030, 900, 1300)]:
    add(filt(pad((b - a) / FPS + 0.5, notes, g * 0.6, lp=lp, lp_end=lp_end), 'highpass', 140), S(a), 'cozy')

# ================================================================ events, tailored
EV['on'] = True
# hook
add(felt(NOTE['G3'], 0.20, 0.6), S(36), 'room')                                   # category pill lands: soft felt thump
add(click(0.35, 3000, 7000, 0.003), S(78), 'room')                                 # tiny padlock opens: small brass click
add(click(0.20, 1200, 3000, 0.006), S(81), 'room')
for k, nm in enumerate(['D6', 'G6', 'Bb6']):                                       # ...and a 3-note sparkle INTO the minor
    add(celesta(NOTE[nm], 0.05, 1.4), S(80 + k * 2), 'hall', pan=-0.3 + 0.3 * k)

# cut 1 hook→before (angle 0, L→R): ribbon drags toward a muffled room — lowpass closes
sig, pan = satin(14, -0.8, 0.8, 2400, 600, 0.10, pitch=(NOTE['D5'], NOTE['Bb4']))
add(sig, S(T['before'] - 7), 'room', pan=pan)
# waiting: a dull clock tick on every day that rolls away (every 5 f), each a little lower and drier
for k in range(14):
    add(click(0.16 * (1 - k / 22), 600 - k * 18, 1500 - k * 40, 0.010), S(T['before'] + k * 5), 'room', pan=-0.1)

# before→after (no ribbon, colour floods back): a reversed bell swell up into a bright bloom
n = S(14)
swell = bell(NOTE['G5'], 0.05, n / SR)[::-1] * np.linspace(0, 1, n) ** 2
add(swell, S(T['after'] - 14), 'hall')
add(jingle(0.10, 0.5, 1.1), S(T['after']), 'hall', pan=0.2)
add(bell(NOTE['D5'], 0.05, 2.6), S(T['after']), 'hall')
add(celesta(NOTE['Bb5'], 0.06, 1.6), S(T['after'] + 16), 'hall', pan=0.2)            # "chasing" lands

# cut 2 after→phone (angle −90, ribbon rises): pitch rises, centre, opening up into the bright UI room
sig, pan = satin(16, 0.0, 0.0, 700, 3600, 0.09, pitch=(NOTE['G4'], NOTE['D5']))
add(sig, S(T['key'] - 8), 'room', pan=pan)
add(felt(NOTE['G2'], 0.18, 0.7), S(T['key'] + 2), 'room')                          # the phone lands

# Christmas Key: 4 taps climbing the G minor triad, a hollow plastic tick + felt pitch
for k, (fr, nm) in enumerate(zip((24, 36, 48, 60), ('G4', 'Bb4', 'D5', 'G5'))):
    add(click(0.18, 1800, 4200, 0.003), S(T['key'] + fr), 'dry', pan=-0.15 + 0.1 * k)
    add(felt(NOTE[nm], 0.12, 0.35), S(T['key'] + fr), 'room', pan=-0.15 + 0.1 * k)
# unlock: heavier latch (2 clicks) + Bb major chime (relative major — a taste of the resolution, not yet G major)
add(click(0.40, 2200, 5200, 0.004), S(T['key'] + 72), 'room')
add(click(0.28, 800, 2200, 0.008), S(T['key'] + 75), 'room')
for k, nm in enumerate(['Bb5', 'D6', 'F6']):
    add(celesta(NOTE[nm], 0.06, 1.8), S(T['key'] + 74 + k * 3), 'hall', pan=-0.2 + 0.2 * k)

# screen slide → clue (upward swipe, glassy: it lands on a snow globe)
sig, pan = satin(16, -0.2, 0.2, 1500, 6000, 0.05)
add(sig, S(T['clue'] - 10), 'dry', pan=pan)
# countdown ticks: snow-globe glass taps, each lower (5,4,3,2,1)
for k in range(5):
    add(tone(NOTE['D7'] * 2 ** (-k / 12 * 2), 0.25, 0.08, ((1, 1), (2.7, 0.3)), att=0.001) * 0.05, S(T['clue'] + 6 * (k + 1)), 'hall', pan=0.1)
# globe shakes: a rattle of snow — a loose, soft shaker, L↔R with the shake
n = S(12)
add(filt(noise(n), 'bandpass', [3000, 9000]) * np.abs(np.sin(np.linspace(0, 9 * np.pi, n))) * 0.05, S(T['clue'] + 28), 'room', pan=np.sin(np.linspace(0, 9 * np.pi, n)) * 0.5)
# card flip: a paper card turning (L→R), then the clue's reveal arpeggio (G minor, rising)
sig, pan = satin(14, -0.6, 0.6, 1800, 4000, 0.07)
add(sig, S(T['clue'] + 34), 'room', pan=pan)
for k, nm in enumerate(['G5', 'Bb5', 'D6', 'G6']):
    add(musicbox(NOTE[nm], 0.06, 1.4), S(T['clue'] + 42 + k * 2), 'hall', pan=-0.3 + 0.2 * k)
# Santa's quill writing the riddle: soft nib scratches every 3 frames, very quiet
for k in range((96 - 52) // 3):
    n = S(2.2)
    add(filt(noise(n), 'bandpass', [2500, 6000]) * np.exp(-tt(n) / 0.02) * 0.035, S(T['clue'] + 52 + k * 3), 'dry', pan=-0.2 + 0.4 * k / 15)

# screen slide → santa (warmer, lower swipe: it lands in a chat)
sig, pan = satin(16, 0.2, -0.2, 900, 2600, 0.05)
add(sig, S(T['santa'] - 10), 'dry', pan=pan)
# kid's bubble: high bright pop (right side, it's "mine")
add(tone(NOTE['D6'], 0.14, 0.04, ((1, 1), (2, 0.2)), att=0.001) * 0.10, S(T['santa'] + 10), 'dry', pan=0.4)
# typing dots: 3 soft blips cycling (left, Santa's side)
for k in range(7):
    add(tone(NOTE['G4'] * (1, 1.12, 1.26)[k % 3], 0.08, 0.03, att=0.002) * 0.04, S(T['santa'] + 26 + k * 3), 'dry', pan=-0.4)
# Santa answers: a lower, rounder pop + his sleigh bell
add(tone(NOTE['G4'], 0.22, 0.07, ((1, 1), (2, 0.35)), att=0.001) * 0.12, S(T['santa'] + 46), 'dry', pan=-0.4)
add(jingle(0.12, 0.5, 0.85), S(T['santa'] + 47), 'room', pan=-0.5)

# Emma: "FOUND IT!!" (santa+76): the brightest pop yet + a little confetti jingle + rising G-minor run
add(tone(NOTE['G6'], 0.14, 0.04, ((1, 1), (2, 0.2)), att=0.001) * 0.11, S(T['santa'] + 76), 'dry', pan=0.4)
add(jingle(0.10, 0.45, 1.15), S(T['santa'] + 77), 'room', pan=0.3)
for k, nm in enumerate(['D5', 'G5', 'Bb5', 'D6']):
    add(musicbox(NOTE[nm], 0.05, 1.0), S(T['santa'] + 78 + k * 2), 'hall', pan=-0.2 + 0.15 * k)

# cut 3 phone→morning (angle 35, green ribbon, diagonal down-right): bright, rising + morning bell
sig, pan = satin(16, -0.7, 0.7, 1200, 5000, 0.09, pitch=(NOTE['Bb4'], NOTE['F5']))
add(sig, S(T['finale'] - 8), 'hall', pan=pan)
# scan frame locks: camera AF double-chirp; scan sweep: glassy rising sine; then a 2-tone confirm beep + bells
add(click(0.18, 3500, 8000, 0.002), S(T['finale'] + 20), 'dry')
add(click(0.14, 3500, 8000, 0.002), S(T['finale'] + 23), 'dry')
n = S(20)
fcur = NOTE['D5'] * 2 ** (np.linspace(0, 1, n))
add(np.sin(2 * np.pi * np.cumsum(fcur) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.03, S(T['finale'] + 26), 'hall')
add(tone(NOTE['D6'], 0.09, 0.05, att=0.002) * 0.08, S(T['finale'] + 46), 'dry')
add(tone(NOTE['G6'], 0.16, 0.08, att=0.002) * 0.08, S(T['finale'] + 49), 'dry')
add(jingle(0.10, 0.6, 1.0), S(T['finale'] + 47), 'hall')
# wrapping papers: three different papers — crisp striped (bright crinkle), satin (smooth swish), kraft (dull, low)
for k, (fr, band, d, pan_) in enumerate([(60, [3500, 9000], 0.03, -0.5), (68, [1500, 4000], 0.06, 0.0), (76, [500, 1800], 0.05, 0.5)]):
    n = S(8)
    crink = filt(noise(n), 'bandpass', band) * (np.abs(noise(n)) > (1.6 if k == 0 else 0.0)) * np.exp(-tt(n) / d)
    add(crink * (0.18 if k == 0 else 0.10), S(T['finale'] + fr), 'room', pan=pan_)
    add(felt(NOTE[('D5', 'G5', 'Bb5')[k]], 0.06, 0.5), S(T['finale'] + fr + 1), 'room', pan=pan_)

# cut 4 finale→founder (angle 180, R→L): slower, warm, lowpassed — into the living room
sig, pan = satin(16, 0.8, -0.8, 1600, 700, 0.08, pitch=(NOTE['D5'], NOTE['G4']))
add(sig, S(T['founder'] - 8), 'cozy', pan=pan)
# fireplace under Josh: soft crackle
n = S(T['end'] - T['founder'] + 10)
crk = (np.abs(noise(n)) > 3.3) * noise(n)
add(filt(crk, 'bandpass', [800, 5000]) * 0.08 + filt(noise(n), 'lowpass', 300) * 0.012, S(T['founder']), 'cozy', pan=-0.3)

# cut 5 founder→end (angle 90, ribbon falls): falling pitch, wide, full room
sig, pan = satin(18, 0.0, 0.0, 4000, 900, 0.10, pitch=(NOTE['G5'], NOTE['D5']))
add(sig, S(T['end'] - 9), 'hall', pan=pan)

# THE UNLOCK (end + 20): big brass latch + the G MAJOR resolution (Picardy third), bells, jingle
u = T['end'] + 20
add(click(0.55, 1800, 5000, 0.005), S(u), 'room')
add(click(0.40, 500, 1500, 0.012), S(u + 3), 'room')
add(bell(NOTE['G3'], 0.10, 4.5), S(u + 2), 'hall')
for k, nm in enumerate(['G4', 'B4', 'D5', 'G5', 'B5']):
    add(celesta(NOTE[nm], 0.05, 3.0), S(u + 3 + k * 2), 'hall', pan=-0.4 + 0.2 * k)
add(jingle(0.14, 0.8, 1.05), S(u + 2), 'hall', pan=0.2)
add(pad((TOTAL - u) / FPS + 0.2, [(NOTE['G2'], 1), (NOTE['D3'], 0.6), (NOTE['B3'], 0.5), (NOTE['G4'], 0.25)], 0.045, att=0.25, rel=0.4, lp=1400, lp_end=3600), S(u), 'cozy')
# the ostinato returns, now in G MAJOR (B natural): unlocked
for b in range(2):
    s = u + 16 + b * BAR
    for nm, off in [('B', 0), ('A', 12), ('B', 18), ('G', 24)]:
        add(musicbox(NOTE[f'{nm}5'], 0.08), S(s + off), 'hall', pan=0.1)
# URL lands: a warm felt D; "Nov 1" underline: a short rising pen shimmer; socials: three bells D G B
add(felt(NOTE['D4'], 0.16, 0.7), S(T['end'] + 40), 'room')
n = S(22)
add(filt(noise(n), 'bandpass', [4000, 9000]) * np.linspace(1, 0.2, n) * 0.03, S(T['end'] + 82), 'dry', pan=np.linspace(-0.3, 0.3, n))
for k, nm in enumerate(['D6', 'G6', 'B6']):
    add(celesta(NOTE[nm], 0.045, 1.6), S(T['end'] + 96 + k * 6), 'hall', pan=-0.4 + 0.4 * k)
add(bell(NOTE['G4'], 0.04, 2.0), S(T['end'] + 124), 'hall')                        # "save this for December": the last bell

# ---------------------------------------------------------------- rooms + master
def ir(sec, lp, pre=0.0):
    n = int(sec * SR)
    t = tt(n)
    d = int(pre * SR)
    return [np.concatenate([np.zeros(d), filt(noise(n), 'lowpass', lp) * np.exp(-t / (sec / 5))])[:n] for _ in range(2)]


ROOMS = {'dry': None, 'hall': (ir(1.6, 5500, 0.02), 0.17), 'room': (ir(0.4, 4000, 0.006), 0.08), 'cozy': (ir(1.0, 2500, 0.01), 0.10),
         'shall': (ir(0.9, 8000, 0.01), 0.12)}

# ducking: the music buses dip ~5 dB under each event (20 ms attack, 280 ms release) so every UI sound reads clearly
duck = np.zeros(N)
for i in sorted(set(EVENTS)):
    j = max(0, i - S(0.6))
    k = min(N, i + S(9))
    duck[j:k] = np.maximum(duck[j:k], 1.0)
duck = filt(duck, 'lowpass', 3.0, order=1)  # ~ smooth attack/release
duck = 1 - 0.45 * np.clip(duck, 0, 1)
for b in ('hall', 'cozy'):
    BUSES[b] *= duck
L, R = np.zeros(N), np.zeros(N)
for name, bus in BUSES.items():
    L += bus[0]
    R += bus[1]
    if ROOMS[name]:
        (il, irr), wet = ROOMS[name]
        L += filt(fftconvolve(bus[0], il)[:N], 'highpass', 300) * wet / np.sqrt(len(il) / SR)  # reverb without the mud
        R += filt(fftconvolve(bus[1], irr)[:N], 'highpass', 300) * wet / np.sqrt(len(irr) / SR)
fade = np.ones(N)
k0 = S(TOTAL - 14)
fade[k0:] = np.linspace(1, 0, N - k0) ** 1.5
mix = np.stack([L * fade, R * fade], 1)
mix = filt(mix.T, 'highpass', 40).T
mix = mix - 0.3 * filt(mix.T, 'bandpass', [220, 480]).T  # ~-3 dB low-mid dip: clears the boxiness
mix = mix + 0.18 * filt(mix.T, 'bandpass', [2500, 6000]).T  # a little presence so the tines and clicks speak
mix = mix / max(1e-9, np.abs(mix).max()) * 0.7
wavfile.write('public/sfx/christmasunlocked.wav', SR, (mix * 32767).astype(np.int16))
print('wrote public/sfx/christmasunlocked.wav', round(mix.shape[0] / SR, 2), 's')
