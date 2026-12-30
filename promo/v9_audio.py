#!/usr/bin/env python3
"""61 s / 120 BPM vertical phone-film soundtrack.

All music and UI sound effects are synthesized with numpy/scipy.
The arrangement follows the 60 s H5 storyboard:
    intro -> camera guide -> card -> photos -> review -> pay -> link
    -> unbox -> gestures/wish -> end card
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
DUR = 61.0
N = int(SR * DUR)
t = np.arange(N, dtype=np.float64) / SR
rng = np.random.default_rng(20261224)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

# --- helpers ---------------------------------------------------------------
def add(buf, sig, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= N or i < 0:
        return
    n = min(len(sig), N - i)
    if n <= 0:
        return
    s = sig[:n] * gain
    l = np.sqrt((1 - pan) / 2)
    r = np.sqrt((1 + pan) / 2)
    buf[i:i + n, 0] += s * l
    buf[i:i + n, 1] += s * r


def env_ad(n, attack=0.004, decay=0.2, sustain=0.0):
    tt = np.arange(n) / SR
    a = 1 - np.exp(-tt / max(attack, 1e-5))
    d = np.exp(-np.maximum(tt - attack, 0) / max(decay, 1e-5))
    return a * (sustain + (1 - sustain) * d)


def lowpass(x, fc, order=2):
    sos = butter(order, min(fc, SR / 2 - 100) / (SR / 2), btype='low', output='sos')
    return sosfilt(sos, x)


def highpass(x, fc, order=2):
    sos = butter(order, max(20, fc) / (SR / 2), btype='high', output='sos')
    return sosfilt(sos, x)


def bandpass(x, f0, f1, order=2):
    sos = butter(order, [max(20, f0) / (SR / 2), min(SR / 2 - 100, f1) / (SR / 2)], btype='band', output='sos')
    return sosfilt(sos, x)


def saw(phase):
    return 2 * (phase - np.floor(phase + 0.5))


# --- instruments -----------------------------------------------------------
def kick(dur=0.55, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = 44 + 95 * np.exp(-tt / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-tt / 0.24)
    click = highpass(rng.standard_normal(n), 2000) * np.exp(-tt / 0.004) * 0.18
    return np.tanh((body + click) * 1.6) * amp


def snare(dur=0.3, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = bandpass(rng.standard_normal(n), 900, 7500)
    noise *= np.exp(-tt / 0.11)
    tone = np.sin(2 * np.pi * 185 * tt) * np.exp(-tt / 0.075) * 0.55
    return np.tanh((noise + tone) * 1.2) * amp


def clap(dur=0.35, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for k, d in enumerate([0.0, 0.012, 0.026]):
        i = int(d * SR)
        m = n - i
        tt2 = np.arange(m) / SR
        burst = bandpass(rng.standard_normal(m), 900, 6500) * np.exp(-tt2 / 0.055)
        sig[i:] += burst * (1.0 - k * 0.22)
    return sig * amp


def hat(dur=0.09, amp=1.0, open_=False):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 6500)
    d = 0.12 if open_ else 0.025
    return noise * np.exp(-tt / d) * amp


def bass_note(freq, dur=0.42, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    ph = 2 * np.pi * freq * tt
    sig = 0.55 * saw(ph) + 0.45 * np.sin(ph * 0.5)
    sig = lowpass(sig, 520, 3)
    env = env_ad(n, 0.004, 0.24, 0.28)
    return np.tanh(sig * env * 2.0) * amp


def pluck(freq, dur=0.35, amp=1.0, bright=2600):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    ph = 2 * np.pi * freq * tt
    sig = 0.7 * saw(ph) + 0.3 * np.sin(2 * ph)
    sig = lowpass(sig, bright, 2)
    env = env_ad(n, 0.002, 0.16, 0.0)
    return sig * env * amp


def lead(freq, dur=0.5, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * tt)
    ph = 2 * np.pi * freq * np.cumsum(vib) / SR
    sig = 0.6 * saw(ph) + 0.4 * np.sin(ph)
    sig = lowpass(sig, 2600, 2)
    env = env_ad(n, 0.01, 0.22, 0.18)
    return sig * env * amp


def pad_chord(freqs, dur=2.0, amp=1.0, cutoff=1200):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for i, f in enumerate(freqs):
        for det in [-0.006, 0.0, 0.006]:
            ph = 2 * np.pi * f * (1 + det) * tt
            sig += saw(ph) * (0.5 if i == 0 else 0.35)
    sig = lowpass(sig, cutoff, 2)
    env = (1 - np.exp(-tt / 0.35)) * (1 - np.exp(-np.maximum(dur - tt, 0) / 0.35))
    return sig * env * amp / 3.0


def riser(dur=2.0, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sig = np.zeros(n)
    for k, fc in enumerate([400, 900, 1800, 3400, 6200]):
        w = np.exp(-((tt / dur) - (k + 0.5) / 5) ** 2 / 0.035)
        sig += bandpass(noise, fc * 0.7, fc * 1.4) * w
    shape = (tt / dur) ** 2.2
    return sig / (np.max(np.abs(sig)) + 1e-9) * shape * amp


def reverse_cymbal(dur=1.2, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 5000)
    env = (tt / dur) ** 3.0
    return noise * env * amp


def impact(dur=1.6, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = 90 * np.exp(-tt / 0.18) + 32
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-tt / 0.4)
    body += 0.35 * np.sin(ph * 0.5) * np.exp(-tt / 0.55)
    click = lowpass(rng.standard_normal(n), 1800) * np.exp(-tt / 0.02) * 0.22
    return np.tanh((body + click) * 1.5) * amp


def chime(freq, dur=2.4, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for ratio, a, d in [(1, 1, 1.7), (2.003, 0.4, 0.9), (2.997, 0.22, 0.55), (4.18, 0.1, 0.32)]:
        sig += a * np.sin(2 * np.pi * freq * ratio * tt) * np.exp(-tt / d)
    sig *= 1 - np.exp(-tt / 0.003)
    return sig / 1.8 * amp


def click(amp=1.0):
    n = int(0.035 * SR)
    tt = np.arange(n) / SR
    sig = highpass(rng.standard_normal(n), 2500) * np.exp(-tt / 0.004)
    return sig * amp


def ui_tick(amp=1.0):
    n = int(0.025 * SR)
    tt = np.arange(n) / SR
    sig = np.sin(2 * np.pi * 1900 * tt) * np.exp(-tt / 0.006)
    sig += highpass(rng.standard_normal(n), 3000) * np.exp(-tt / 0.003) * 0.3
    return sig * amp


def pop(amp=1.0):
    n = int(0.16 * SR)
    tt = np.arange(n) / SR
    f = 520 + 380 * (1 - np.exp(-tt / 0.02))
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.045)
    return sig * amp


def whoosh(dur=0.5, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sig = bandpass(noise, 300, 5500)
    sig *= np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 1.3
    return sig / (np.max(np.abs(sig)) + 1e-9) * amp


def shutter(amp=1.0):
    n = int(0.06 * SR)
    tt = np.arange(n) / SR
    sig = highpass(rng.standard_normal(n), 1600) * np.exp(-tt / 0.005)
    sig += highpass(rng.standard_normal(n), 1600) * np.exp(-np.maximum(tt - 0.026, 0) / 0.004) * (tt > 0.026)
    return sig * amp


def ribbon(dur=1.1, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = bandpass(rng.standard_normal(n), 1800, 6500)
    sig *= (1 - np.exp(-tt / 0.02)) * np.exp(-tt / 0.5)
    f = 2600 * np.exp(-tt / 0.35) + 900
    sig += 0.15 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    return sig / 4.0 * amp



def tom(dur=0.32, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = 150 * np.exp(-tt / 0.09) + 82
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR)
    sig += 0.25 * bandpass(rng.standard_normal(n), 300, 1200) * np.exp(-tt / 0.02)
    return sig * env_ad(n, 0.003, 0.16, 0.0) * amp


def crash(dur=1.2, amp=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = highpass(rng.standard_normal(n), 4200, 2)
    sig *= (1 - np.exp(-tt / 0.004)) * np.exp(-tt / 0.42)
    return sig * amp / 3.2


# ---------------------------------------------------------------------------
# 61 s / 9:16 phone film score — 120 BPM, A minor, 11 round + ending structure
# ---------------------------------------------------------------------------
DUR = 61.0
BAR = 2.0
BEAT = 0.5

# round timing mirrors promo/cutlist.json exactly
CARDS = [8 + 4 * k for k in range(11)]
SEGS = [c + 1 for c in CARDS]
SEG_END = [c + 4 for c in CARDS]
MORE = 52.0
FLASH = 53.0
END = 55.0

CHORDS = [
    [110.00, 130.81, 164.81],   # Am
    [87.31, 110.00, 130.81],    # F
    [130.81, 164.81, 196.00],   # C
    [98.00, 123.47, 146.83],    # G
    [110.00, 130.81, 164.81],   # Am
    [82.41, 110.00, 130.81],    # Em
    [146.83, 174.61, 220.00],   # Dm
    [98.00, 123.47, 146.83],    # G
]
ROOTS = [55.00, 43.65, 65.41, 49.00, 55.00, 41.20, 73.42, 49.00]

bus = dict(kick=np.zeros((N, 2)), drum=np.zeros((N, 2)), bass=np.zeros((N, 2)),
           arp=np.zeros((N, 2)), pad=np.zeros((N, 2)), lead=np.zeros((N, 2)),
           fx=np.zeros((N, 2)), ui=np.zeros((N, 2)))


def in_card(t):
    for c in CARDS:
        if c <= t < c + 1.0:
            return True
    return MORE <= t < MORE + 1.0


def in_music(t):
    """music plays only inside the 3 s screen segments and the intro/outro"""
    if t < 4.0 or t >= 58.6:
        return False
    if t >= MORE and t < END:
        return False
    return not in_card(t)


# --- intro ------------------------------------------------------------------
add(bus['pad'], pad_chord(CHORDS[0], 4.1, 0.2, 760), 0.0, 1.0, 0.0)
add(bus['pad'], pad_chord(CHORDS[1], 3.9, 0.16, 900), 4.0, 1.0, 0.0)
add(bus['fx'], chime(1760.0, 3.4, 0.16), 0.45, 1.0, 0.0)          # star ignites
add(bus['fx'], riser(1.6, 0.1), 2.0, 1.0, 0.0)
add(bus['fx'], reverse_cymbal(1.0, 0.16), 6.9, 1.0, 0.0)
add(bus['fx'], impact(1.6, 0.42), 4.55, 1.0, 0.0)                  # sub boom
add(bus['bass'], bass_note(ROOTS[0], 2.4, 0.34), 4.55, 1.0, 0.0)

# typed title (2.0 - 3.6 s)
for i in range(26):
    add(bus['ui'], ui_tick(0.05), 1.05 + i * 0.095, 1.0, -0.15 + (i % 3) * 0.1)

# build: kick from 5.5, hats from 6.0, snare roll 6.5 - 7.95
for i in range(5):
    add(bus['kick'], kick(0.5, 0.6 + i * 0.08), 5.5 + i * 0.5, 1.0, 0.0)
for i in range(8):
    add(bus['drum'], hat(0.07, 0.1, False), 6.0 + i * 0.25, 1.0, 0.2 if i % 2 else -0.2)
steps = 24
for i in range(steps):
    g = 0.03 + 0.2 * (i / (steps - 1)) ** 1.6
    add(bus['drum'], snare(0.1, g), 6.5 + i * 0.0625, 1.0, 0.15 if i % 2 else -0.15)
add(bus['fx'], riser(1.0, 0.24), 7.0, 1.0, 0.0)

# --- 11 rounds --------------------------------------------------------------
ACCENTS = ['open', 'ep', 'pop', 'ep', 'tom', 'sub', 'pluck', 'bell', 'shutter', 'air', 'bell']

for k, c in enumerate(CARDS):
    s, e = SEGS[k], SEG_END[k]
    # card hits: 2 beats only, music is out
    add(bus['kick'], kick(0.55, 1.0), c, 1.0, 0.0)
    add(bus['drum'], tom(0.32, 0.34), c + 0.02, 1.0, -0.2)
    add(bus['kick'], kick(0.55, 1.0), c + 0.5, 1.0, 0.0)
    add(bus['drum'], clap(0.3, 0.3), c + 0.5, 1.0, 0.1)
    add(bus['fx'], whoosh(0.3, 0.16), c + 0.44, 1.0, 0.25)
    add(bus['fx'], reverse_cymbal(0.42, 0.14), c + 0.58, 1.0, -0.2)

    # segment groove: 6 beats
    for b in range(6):
        t0 = s + b * BEAT
        add(bus['kick'], kick(0.5, 0.92), t0, 1.0, 0.0)
        if b % 2 == 1:
            add(bus['drum'], clap(0.26, 0.2), t0, 1.0, 0.06)
            add(bus['drum'], snare(0.24, 0.2), t0, 1.0, -0.08)
        for h in range(2):
            op = (b % 4 == 3 and h == 1)
            add(bus['drum'], hat(0.12 if op else 0.05, 0.11 if h == 0 else 0.08, op),
                t0 + h * 0.25, 1.0, 0.24 if b % 2 else -0.24)
    add(bus['fx'], crash(1.1, 0.16), s, 1.0, 0.0)

    # bass + arp for the segment
    ci = k % len(CHORDS)
    chord, root = CHORDS[ci], ROOTS[ci]
    for j in range(6):
        f = root * (2 if j in (3, 5) else 1)
        add(bus['bass'], bass_note(f, 0.24, 0.44 if j % 2 == 0 else 0.32), s + j * BEAT, 1.0, 0.0)
    for j in range(12):
        note = chord[j % 3] * (4 if (j // 3) % 2 == 0 else 2)
        add(bus['arp'], pluck(note, 0.22, 0.075, 1400), s + j * 0.25, 1.0, 0.2 if j % 2 else -0.2)

    # per-round instrument accent
    acc = ACCENTS[k]
    if acc == 'ep':
        add(bus['lead'], lead(chord[2], 0.5, 0.1), s + 1.0, 1.0, 0.1)
    elif acc == 'pop' or acc == 'pluck':
        for j, f in enumerate([chord[0] * 4, chord[1] * 4, chord[2] * 4]):
            add(bus['arp'], pluck(f, 0.3, 0.09, 2200), s + 0.5 + j * 0.5, 1.0, -0.1 + j * 0.1)
    elif acc == 'tom':
        for j in range(3):
            add(bus['drum'], tom(0.3, 0.16), s + 1.0 + j * 0.5, 1.0, -0.3 + j * 0.3)
    elif acc == 'sub':
        add(bus['bass'], bass_note(ROOTS[ci] / 2, 1.4, 0.3), s + 1.0, 1.0, 0.0)
    elif acc == 'bell':
        add(bus['fx'], chime(chord[2] * 4, 2.2, 0.05), s + 1.5, 1.0, 0.2)
    elif acc == 'air':
        add(bus['pad'], pad_chord(chord, 2.6, 0.14, 1600), s, 1.0, 0.0)

# --- UI sound effects, tied to the on-screen interactions --------------------
# 01 guide: tap, permission allow, camera on
add(bus['ui'], click(0.26), 9.5, 1.0, 0.2)
add(bus['ui'], click(0.2), 10.36, 1.0, 0.2)
add(bus['ui'], pop(0.16), 10.64, 1.0, -0.1)
# 02 letter: typing + next
for i in range(14):
    add(bus['ui'], ui_tick(0.05), 13.45 + i * 0.075, 1.0, -0.12 + (i % 2) * 0.1)
add(bus['ui'], click(0.24), 15.45, 1.0, 0.2)
# 03 photos: six pops on the beat
for i in range(6):
    add(bus['ui'], pop(0.15), 17.22 + i * 0.12, 1.0, -0.3 + i * 0.12)
add(bus['ui'], click(0.22), 19.5, 1.0, 0.2)
# 04 caption: typing + save
for i in range(12):
    add(bus['ui'], ui_tick(0.045), 21.4 + i * 0.08, 1.0, 0.1)
add(bus['ui'], click(0.2), 23.5, 1.0, 0.2)
# 05 review: open preview + continue
add(bus['ui'], click(0.2), 25.9, 1.0, 0.15)
add(bus['ui'], whoosh(0.32, 0.1), 26.6, 1.0, 0.2)
add(bus['ui'], click(0.22), 27.45, 1.0, 0.2)
# 06 pay: method select, pay, success
add(bus['ui'], click(0.18), 29.58, 1.0, 0.15)
add(bus['ui'], click(0.3), 29.98, 1.0, 0.2)
add(bus['fx'], chime(1318.51, 2.6, 0.2), 30.62, 1.0, 0.1)     # the one bright success
add(bus['fx'], chime(1760.0, 2.0, 0.07), 30.74, 1.0, -0.2)
add(bus['fx'], impact(1.0, 0.2), 30.62, 1.0, 0.0)
# 07 link: copy, toast, send
add(bus['ui'], click(0.2), 33.92, 1.0, 0.2)
add(bus['ui'], pop(0.16), 34.06, 1.0, 0.3)
add(bus['ui'], click(0.24), 35.45, 1.0, 0.2)
# 08 unbox: ribbon, whoosh, burst, ornaments
add(bus['ui'], ribbon(1.0, 0.2), 37.3, 1.0, 0.2)
add(bus['ui'], whoosh(0.5, 0.18), 37.86, 1.0, 0.0)
add(bus['fx'], impact(1.3, 0.2), 38.2, 1.0, 0.0)
for i in range(6):
    add(bus['ui'], pop(0.09), 39.1 + i * 0.1, 1.0, -0.3 + i * 0.12)
# 09 pinch: photo pluck + paper
add(bus['ui'], shutter(0.22), 41.86, 1.0, 0.25)
add(bus['ui'], whoosh(0.3, 0.1), 41.9, 1.0, -0.2)
add(bus['ui'], pop(0.1), 42.3, 1.0, 0.2)
# 10 wish: meteors + shimmer
for i, t0 in enumerate([45.4, 45.9, 46.4, 46.9]):
    add(bus['ui'], whoosh(0.42, 0.1), t0, 1.0, -0.3 + i * 0.2)
add(bus['fx'], chime(1567.98, 3.0, 0.07), 46.4, 1.0, 0.15)
# 11 keep: collapse, ribbon, seal
add(bus['ui'], whoosh(0.42, 0.12), 49.6, 1.0, 0.0)
add(bus['ui'], ribbon(1.0, 0.18), 50.4, 1.0, 0.2)
add(bus['ui'], pop(0.14), 50.9, 1.0, 0.1)

# --- more card + eight flashes ---------------------------------------------
add(bus['kick'], kick(0.55, 0.95), MORE, 1.0, 0.0)
add(bus['drum'], tom(0.3, 0.3), MORE + 0.02, 1.0, 0.2)
add(bus['fx'], reverse_cymbal(0.6, 0.18), MORE + 0.2, 1.0, 0.0)
add(bus['fx'], riser(1.4, 0.26), 51.6, 1.0, 0.0)
for i in range(8):
    t0 = FLASH + i * 0.25
    add(bus['kick'], kick(0.4, 0.82), t0, 1.0, 0.0)
    add(bus['ui'], click(0.22), t0, 1.0, 0.0)
    add(bus['drum'], clap(0.24, 0.24), t0, 1.0, 0.1 if i % 2 else -0.1)
    add(bus['drum'], hat(0.06, 0.14, False), t0, 1.0, 0.25)
add(bus['fx'], impact(1.0, 0.3), FLASH, 1.0, 0.0)

# --- ending -----------------------------------------------------------------
add(bus['fx'], impact(2.2, 0.62), END, 1.0, 0.0)
add(bus['kick'], kick(0.6, 1.0), END, 1.0, 0.0)
add(bus['drum'], crash(2.0, 0.2), END, 1.0, 0.0)
add(bus['fx'], chime(1046.5, 3.6, 0.14), END + 0.02, 1.0, 0.0)   # the one resolve
add(bus['pad'], pad_chord(CHORDS[0], 5.6, 0.36, 1900), END, 1.0, 0.0)
add(bus['pad'], pad_chord([220.0, 261.63, 329.63], 5.4, 0.16, 2400), END + 0.5, 1.0, 0.0)
add(bus['bass'], bass_note(55.0, 4.6, 0.3), END, 1.0, 0.0)
add(bus['fx'], whoosh(1.2, 0.14), END + 1.2, 1.0, 0.0)
add(bus['ui'], pop(0.18), END + 1.45, 1.0, 0.0)                  # CTA lands
add(bus['ui'], ui_tick(0.06), END + 1.5, 1.0, 0.0)

# --- card drop-out envelope -------------------------------------------------
music_gain = np.ones(N)
for c in CARDS + [MORE]:
    i0 = int((c - 0.03) * SR)
    i1 = int((c + 1.0) * SR)
    fade = int(0.03 * SR)
    i0 = max(0, i0)
    i1 = min(N, i1)
    music_gain[i0:i1] = 0.06
    music_gain[max(0, i0 - fade):i0] = np.linspace(1, 0.06, min(fade, i0 - max(0, i0 - fade)))
    music_gain[i1:min(N, i1 + fade)] = np.linspace(0.06, 1, min(fade, N - i1))
# hard stop for the eight flashes and the ending intro
for a, b in [(FLASH, END), (58.4, DUR)]:
    i0, i1 = int(a * SR), int(b * SR)
    music_gain[i0:i1] = 0.0

for name in ('bass', 'arp', 'pad', 'lead'):
    bus[name] *= music_gain[:, None]

# --- sidechain --------------------------------------------------------------
duck = np.ones(N)
for c in CARDS + [MORE]:
    for tt in (c, c + 0.5):
        i = int(tt * SR)
        m = min(int(0.4 * SR), N - i)
        tt2 = np.arange(m) / SR
        duck[i:i + m] = np.minimum(duck[i:i + m], 1 - 0.5 * np.exp(-tt2 / 0.1))
for s in SEGS:
    for b in range(6):
        i = int((s + b * BEAT) * SR)
        m = min(int(0.36 * SR), N - i)
        tt2 = np.arange(m) / SR
        duck[i:i + m] = np.minimum(duck[i:i + m], 1 - 0.55 * np.exp(-tt2 / 0.1))

for name in ('bass', 'arp', 'pad', 'lead'):
    bus[name] *= duck[:, None]

# --- reverb -----------------------------------------------------------------
def make_ir(seconds=2.2):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-tt / 0.55)[:, None]
    ir = lowpass(ir, 6000, 2)
    ir[:90] *= np.linspace(0, 1, 90)[:, None]
    return ir / (np.max(np.abs(ir)) + 1e-9)


ir = make_ir()
wet_in = bus['arp'] * 0.7 + bus['lead'] * 0.9 + bus['pad'] * 0.3 + bus['fx'] * 0.25
wet = np.stack([
    fftconvolve(wet_in[:, 0], ir[:, 0], mode='full')[:N],
    fftconvolve(wet_in[:, 1], ir[:, 1], mode='full')[:N],
], axis=1)
wet /= max(1e-9, np.max(np.abs(wet)))

mix = (
    bus['kick'] * 1.0 +
    bus['drum'] * 0.9 +
    bus['bass'] * 0.85 +
    bus['arp'] * 0.75 +
    bus['pad'] * 1.0 +
    bus['lead'] * 0.8 +
    bus['fx'] * 0.8 +
    bus['ui'] * 0.95 +
    wet * 0.2
)
mix = np.tanh(mix * 1.06)
hi = np.stack([highpass(mix[:, 0], 9000), highpass(mix[:, 1], 9000)], axis=1)
mix = mix - hi * 0.22
mix = mix / np.max(np.abs(mix)) * 0.89
fi = int(0.3 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None] ** 1.5
fo = int(1.5 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.3
mix = mix.astype(np.float32)
out_wav = os.path.join(OUT, 'v9-soundtrack.wav')
wavfile.write(out_wav, SR, mix)
print('wrote', out_wav, 'duration', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))

for a, b in [(0, 8), (8, 12), (28, 32), (52, 53), (53, 55), (55, 61)]:
    seg = mix[int(a * SR):int(b * SR)]
    print(f'{a:5.1f}-{b:5.1f}s  rms {float(np.sqrt(np.mean(seg ** 2))):.4f}')
