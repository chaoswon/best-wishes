#!/usr/bin/env python3
"""61 s / 120 BPM score for the immersive vertical cut (v11).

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
# 61 s score for the immersive cut. Cue times mirror js/v10/film.js.
# ---------------------------------------------------------------------------
DUR = 61.0
BAR = 2.0
BEAT = 0.5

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

# musical sections: (start, end, chord index, density)
SECTIONS = [
    (0.0, 4.2, 0, 0.15),    # ignition + dust
    (4.2, 7.6, 1, 0.3),     # the tree stands, title
    (7.6, 13.0, 2, 0.55),   # polaroids appear, groove in
    (13.0, 18.9, 3, 0.9),   # open palm, fist, bloom, gather
    (18.9, 25.0, 4, 0.7),   # three pinches
    (25.0, 31.4, 5, 0.45),  # the making beat, music box
    (31.4, 33.6, 6, 0.3),   # the parcel waits
    (33.6, 37.6, 7, 0.95),  # the tree erupts
    (37.6, 41.7, 0, 1.0),   # bloom
    (41.7, 43.6, 1, 0.75),  # meteors begin
    (43.6, 50.6, 2, 0.6),   # the wish
    (50.6, 52.9, 3, 0.4),   # gathering
    (52.9, 55.4, 4, 0.3),   # the box closes
    (55.4, 61.0, 0, 0.5),   # resolve
]


def section_at(t):
    for s in SECTIONS:
        if s[0] <= t < s[1]:
            return s
    return SECTIONS[-1]


# --- pads, per section ------------------------------------------------------
for (a, b, ci, dens) in SECTIONS:
    add(bus['pad'], pad_chord(CHORDS[ci], min(b - a + 0.25, 4.4), 0.10 + 0.12 * dens, 780 + 480 * dens), a, 1.0, 0.0)
add(bus['pad'], pad_chord([220.0, 261.63, 329.63], 5.2, 0.2, 2200), 55.4, 1.0, 0.0)
add(bus['pad'], pad_chord([110.0, 164.81, 220.0], 4.6, 0.14, 1600), 57.4, 1.0, 0.0)

# --- opening: ignition, dust, the tree stands -------------------------------
add(bus['fx'], chime(1760.0, 3.2, 0.18), 0.52, 1.0, 0.0)          # the spark
add(bus['fx'], impact(1.4, 0.3), 0.55, 1.0, 0.0)
add(bus['fx'], riser(3.2, 0.2), 0.9, 1.0, 0.0)                    # dust drawn in
add(bus['ui'], whoosh(3.0, 0.12), 0.9, 1.0, 0.0)
add(bus['fx'], impact(1.8, 0.34), 4.1, 1.0, 0.0)                  # the tree locks
add(bus['bass'], bass_note(ROOTS[0], 2.2, 0.26), 4.1, 1.0, 0.0)
for i in range(30):
    add(bus['ui'], ui_tick(0.05), 2.6 + i * 0.052, 1.0, -0.2 + (i % 3) * 0.15)

# --- polaroids arrive -------------------------------------------------------
for i, tt in enumerate([7.6, 8.15, 8.7]):
    add(bus['ui'], pop(0.14), tt, 1.0, -0.3 + i * 0.3)
    add(bus['fx'], chime(1318.51 + i * 110, 2.0, 0.05), tt + 0.03, 1.0, 0.1)

# --- groove: per half-bar, density decides layers ---------------------------
for bar in range(int(np.ceil(DUR / BAR))):
    t0 = bar * BAR
    if t0 >= DUR:
        break
    _, _, ci, dens = section_at(t0 + 0.01)
    chord, root = CHORDS[ci], ROOTS[ci]
    if dens >= 0.45:
        for b in range(4):
            tt = t0 + b * BEAT
            add(bus['kick'], kick(0.5, 0.55 + 0.35 * dens), tt, 1.0, 0.0)
            if b % 2 == 1:
                add(bus['drum'], clap(0.26, 0.16 + 0.1 * dens), tt, 1.0, 0.06)
            for h in range(2):
                add(bus['drum'], hat(0.06, 0.06 + 0.05 * dens, b == 3 and h == 1), tt + h * 0.25, 1.0, 0.22 if b % 2 else -0.22)
    if dens >= 0.6:
        for j in range(8):
            tt = t0 + j * 0.25
            add(bus['bass'], bass_note(root * (2 if j in (3, 7) else 1), 0.22, 0.16 + 0.2 * dens), tt, 1.0, 0.0)
    if dens >= 0.4:
        for j in range(8):
            tt = t0 + j * 0.25
            note = chord[j % 3] * (4 if (j // 4) % 2 == 0 else 2)
            add(bus['arp'], pluck(note, 0.24, 0.03 + 0.06 * dens, 1500), tt, 1.0, 0.2 if j % 2 else -0.2)

# --- hand, bloom, gather ----------------------------------------------------
add(bus['fx'], whoosh(0.7, 0.14), 12.6, 1.0, 0.2)
add(bus['fx'], riser(1.6, 0.26), 13.0, 1.0, 0.0)
add(bus['fx'], impact(2.2, 0.55), 14.6, 1.0, 0.0)                 # 张开手掌 → 绽放
add(bus['fx'], chime(1046.5, 3.0, 0.12), 14.72, 1.0, 0.15)
add(bus['fx'], whoosh(1.1, 0.16), 14.6, 1.0, 0.0)
add(bus['fx'], reverse_cymbal(0.9, 0.22), 16.6, 1.0, -0.2)
add(bus['fx'], impact(2.0, 0.5), 17.55, 1.0, 0.0)                 # 握拳 → 聚拢
for i in range(12):
    add(bus['ui'], pop(0.06), 17.62 + i * 0.032, 1.0, 0.35 - i * 0.06)

# --- three pinch cycles: pinch, photo flies out, release, again -------------
for (t0, bend) in [(19.3, 0), (21.15, 0), (23.0, 0)]:
    add(bus['ui'], click(0.22), t0, 1.0, 0.15)
    add(bus['ui'], whoosh(0.55, 0.18), t0 + 0.28, 1.0, 0.25)
    add(bus['ui'], shutter(0.26), t0 + 0.72, 1.0, 0.2)
    add(bus['fx'], chime(1567.98, 2.2, 0.07), t0 + 0.44, 1.0, 0.1)
    add(bus['ui'], whoosh(0.4, 0.1), t0 + 1.42, 1.0, -0.25)
    add(bus['ui'], click(0.12), t0 + 1.45, 1.0, -0.1)

# --- the making beat (cut) --------------------------------------------------
add(bus['fx'], impact(1.4, 0.4), 25.0, 1.0, 0.0)
add(bus['ui'], whoosh(0.6, 0.1), 25.05, 1.0, 0.0)
for i in range(16):
    add(bus['ui'], ui_tick(0.06), 25.9 + i * 0.07, 1.0, -0.15 + (i % 2) * 0.1)
for i, tt in enumerate([27.5, 28.3, 29.1]):
    add(bus['ui'], pop(0.15), tt, 1.0, -0.3 + i * 0.3)
    add(bus['fx'], chime(1046.5 + i * 130, 1.8, 0.05), tt + 0.2, 1.0, 0.1)
add(bus['ui'], whoosh(0.8, 0.12), 27.6, 1.0, -0.2)                 # photos lift off
add(bus['ui'], whoosh(0.8, 0.12), 28.4, 1.0, 0.0)
add(bus['ui'], whoosh(0.8, 0.12), 29.2, 1.0, 0.2)

# --- the parcel (cut) -------------------------------------------------------
add(bus['fx'], impact(1.6, 0.45), 31.4, 1.0, 0.0)
add(bus['fx'], reverse_cymbal(1.2, 0.12), 32.6, 1.0, 0.0)
add(bus['ui'], ribbon(0.9, 0.16), 32.85, 1.0, 0.2)                # the lid loosens
add(bus['fx'], riser(1.0, 0.3), 32.8, 1.0, 0.0)
add(bus['fx'], impact(2.2, 0.6), 33.6, 1.0, 0.0)                   # the tree erupts
add(bus['fx'], chime(2093.0, 2.4, 0.08), 33.7, 1.0, 0.2)
for i in range(14):
    add(bus['ui'], pop(0.06), 33.8 + i * 0.06, 1.0, -0.4 + i * 0.06)

# --- bloom 2 ----------------------------------------------------------------
add(bus['fx'], impact(2.0, 0.5), 37.6, 1.0, 0.0)
add(bus['fx'], chime(1318.51, 3.0, 0.1), 37.7, 1.0, -0.15)
add(bus['fx'], reverse_cymbal(0.7, 0.18), 39.0, 1.0, 0.2)

# --- meteors ----------------------------------------------------------------
add(bus['fx'], whoosh(0.8, 0.12), 40.6, 1.0, 0.0)
add(bus['fx'], whoosh(1.4, 0.16), 41.0, 1.0, 0.0)   # 挥手
for i in range(10):
    add(bus['ui'], whoosh(0.5, 0.07), 41.7 + i * 0.55, 1.0, -0.35 + (i % 3) * 0.3)

# --- the wish ---------------------------------------------------------------
add(bus['fx'], chime(1567.98, 3.4, 0.1), 42.7, 1.0, 0.0)
add(bus['fx'], chime(1567.98, 3.4, 0.1), 43.6, 1.0, 0.0)
for i in range(9):
    add(bus['fx'], chime(1046.5 * (1 + i * 0.12), 2.2, 0.035), 43.7 + i * 0.22, 1.0, (0.2 if i % 2 else -0.2))
add(bus['fx'], chime(784.0, 3.2, 0.09), 46.8, 1.0, 0.0)            # dedication

# --- gather + box closes ----------------------------------------------------
add(bus['fx'], reverse_cymbal(1.3, 0.16), 50.6, 1.0, 0.0)
add(bus['fx'], riser(2.4, 0.24), 50.7, 1.0, 0.0)
add(bus['fx'], impact(1.6, 0.5), 51.9, 1.0, 0.0)
add(bus['ui'], whoosh(0.5, 0.1), 51.95, 1.0, 0.0)
add(bus['ui'], ribbon(0.7, 0.12), 52.7, 1.0, 0.2)
add(bus['ui'], pop(0.12), 53.3, 1.0, 0.1)                         # the tag swings

# --- ending -----------------------------------------------------------------
add(bus['fx'], impact(2.4, 0.55), 55.4, 1.0, 0.0)
add(bus['fx'], chime(1046.5, 3.6, 0.14), 55.5, 1.0, 0.0)
add(bus['fx'], chime(1567.98, 3.2, 0.07), 55.62, 1.0, 0.2)
add(bus['bass'], bass_note(55.0, 4.4, 0.24), 55.4, 1.0, 0.0)
add(bus['ui'], pop(0.16), 56.5, 1.0, 0.0)                          # CTA

# --- hard transients exactly on the picture beats ---------------------------
for tt in [14.6, 17.55, 25.0, 31.4, 33.6, 37.6, 41.7, 43.6, 51.9, 55.4]:
    add(bus['ui'], click(0.3), tt, 1.0, 0.0)
for tt in [14.6, 17.55, 33.6, 37.6, 55.4]:
    add(bus['kick'], kick(0.4, 0.7), tt, 1.0, 0.0)

# --- ducking: the bloom/gather and every cut --------------------------------
duck = np.ones(N)
for (tt, depth) in [(14.6, 0.6), (17.55, 0.55), (25.0, 0.6), (31.4, 0.6), (33.6, 0.65),
                    (37.6, 0.6), (51.9, 0.6), (55.4, 0.55)]:
    i = int(tt * SR)
    m = min(int(0.6 * SR), N - i)
    tt2 = np.arange(m) / SR
    duck[i:i + m] = np.minimum(duck[i:i + m], 1 - depth * np.exp(-tt2 / 0.16))
for name in ('bass', 'arp', 'pad', 'lead'):
    bus[name] *= duck[:, None]

# --- reverb -----------------------------------------------------------------
def make_ir(seconds=2.4):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-tt / 0.6)[:, None]
    ir = lowpass(ir, 5800, 2)
    ir[:90] *= np.linspace(0, 1, 90)[:, None]
    return ir / (np.max(np.abs(ir)) + 1e-9)


ir = make_ir()
wet_in = bus['arp'] * 0.7 + bus['lead'] * 0.85 + bus['pad'] * 0.35 + bus['fx'] * 0.3
wet = np.stack([
    fftconvolve(wet_in[:, 0], ir[:, 0], mode='full')[:N],
    fftconvolve(wet_in[:, 1], ir[:, 1], mode='full')[:N],
], axis=1)
wet /= max(1e-9, np.max(np.abs(wet)))

mix = (
    bus['kick'] * 1.0 + bus['drum'] * 0.85 + bus['bass'] * 0.85 +
    bus['arp'] * 0.7 + bus['pad'] * 1.05 + bus['lead'] * 0.8 +
    bus['fx'] * 0.85 + bus['ui'] * 0.9 + wet * 0.22
)
mix = np.tanh(mix * 1.05)
hi = np.stack([highpass(mix[:, 0], 9000), highpass(mix[:, 1], 9000)], axis=1)
mix = mix - hi * 0.22
mix = mix / np.max(np.abs(mix)) * 0.89
fi = int(0.25 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None] ** 1.5
fo = int(1.6 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.3
mix = mix.astype(np.float32)
out_wav = os.path.join(OUT, 'v11-soundtrack.wav')
wavfile.write(out_wav, SR, mix)
print('wrote', out_wav, 'duration', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))

for a, b in [(0, 5), (5, 13), (13, 19), (19, 25), (25, 31), (31, 34), (34, 38), (38, 44), (44, 51), (51, 55), (55, 61)]:
    seg = mix[int(a * SR):int(b * SR)]
    print(f'{a:5.1f}-{b:5.1f}s  rms {float(np.sqrt(np.mean(seg ** 2))):.4f}')
