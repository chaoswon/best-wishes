#!/usr/bin/env python3
"""60 s / 120 BPM dynamic H5 flow soundtrack.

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
DUR = 60.0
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


# --- harmony / arrangement -------------------------------------------------
CHORDS = [
    [110.00, 130.81, 164.81],   # Am
    [87.31, 110.00, 130.81],    # F
    [130.81, 164.81, 196.00],   # C
    [98.00, 123.47, 146.83],    # G
]
ROOTS = [55.00, 43.65, 65.41, 49.00]
BAR = 2.0
BEAT = 0.5

# Buses
kick_b = np.zeros((N, 2))
drum_b = np.zeros((N, 2))
bass_b = np.zeros((N, 2))
arp_b = np.zeros((N, 2))
pad_b = np.zeros((N, 2))
lead_b = np.zeros((N, 2))
fx_b = np.zeros((N, 2))
ui_b = np.zeros((N, 2))

# Kick pattern
for b in range(int(DUR / BEAT)):
    tt = b * BEAT
    if tt < 4.0:
        continue
    if 26.0 <= tt < 30.5:
        continue
    if 44.0 <= tt < 46.0:
        continue
    if 58.5 <= tt:
        continue
    add(kick_b, kick(0.55, 0.9), tt, 1.0, 0.0)
    if b % 2 == 1:
        add(drum_b, clap(0.28, 0.22), tt, 1.0, 0.05)

# Snare / clap on 2 & 4
for b in range(int(DUR / BEAT)):
    tt = b * BEAT
    if tt < 6.0 or 26.0 <= tt < 30.5 or 44.0 <= tt < 46.0 or tt >= 58.5:
        continue
    if b % 2 == 1:
        add(drum_b, snare(0.3, 0.27), tt, 1.0, -0.08)

# Hats: 16ths
for i in range(int(DUR / 0.125)):
    tt = i * 0.125
    if tt < 6.0 or 26.0 <= tt < 30.5 or 44.0 <= tt < 46.0 or tt >= 58.5:
        continue
    acc = 0.6 if i % 4 == 2 else 0.32
    op = (i % 8 == 7)
    add(drum_b, hat(0.16 if op else 0.06, acc * 0.18, op), tt, 1.0, 0.22 if i % 2 else -0.22)

# Snare rolls into drops
for start, length in [(5.0, 1.0), (29.0, 1.5), (36.8, 1.2), (44.0, 2.0), (52.5, 1.5), (58.0, 0.8)]:
    steps = int(length / 0.0625)
    for i in range(steps):
        tt = start + i * 0.0625
        if tt >= DUR: break
        g = 0.04 + 0.18 * (i / max(1, steps - 1))
        add(drum_b, snare(0.12, g), tt, 1.0, 0.15 if i % 2 else -0.15)

# Breakdown heartbeat: keep the check/pay section alive under the UI.
for tt in [26.0, 27.0, 28.0, 29.0, 30.0]:
    add(kick_b, kick(0.55, 0.52), tt, 1.0, 0.0)
    add(bass_b, bass_note(ROOTS[0], 0.8, 0.32), tt, 1.0, 0.0)
add(bass_b, np.sin(2 * np.pi * 55 * np.arange(int(4.5 * SR)) / SR) * env_ad(int(4.5 * SR), 0.2, 2.0, 0.7) * 0.12, 26.0, 1.0, 0.0)

# Bass + arp + pad
for bar_i in range(int(np.ceil(DUR / BAR))):
    start = bar_i * BAR
    if start >= DUR:
        break
    ci = bar_i % 4
    chord = CHORDS[ci]
    root = ROOTS[ci]
    # Pad: skip a little air in the breakdown.
    pad_amp = 0.24
    if 26.0 <= start < 30.5:
        pad_amp = 0.28
    if 44.0 <= start < 46.0:
        pad_amp = 0.18
    if start < 4.0:
        pad_amp = 0.18
    add(pad_b, pad_chord(chord, BAR, pad_amp, 900 if start < 6 else 1400), start, 1.0, 0.0)
    # Bass: 8th notes.
    if not (26.0 <= start < 30.5) and not (44.0 <= start < 46.0):
        for j in range(8):
            tt = start + j * 0.25
            if tt >= DUR: break
            f = root * (2 if j in (3, 7) else 1)
            add(bass_b, bass_note(f, 0.24, 0.55 if j % 2 == 0 else 0.38), tt, 1.0, 0.0)
    # Arp: 16th-note pluck pattern, thinner in intro/breakdown.
    arp_amp = 0.1 if start < 6 else 0.16
    if 26.0 <= start < 30.5:
        arp_amp = 0.14
    if 44.0 <= start < 46.0:
        arp_amp = 0.12
    for j in range(16):
        tt = start + j * 0.125
        if tt >= DUR: break
        note = chord[j % 3] * (4 if (j // 3) % 2 == 0 else 2)
        add(arp_b, pluck(note, 0.24, arp_amp, 1500 if start < 6 else 3200), tt, 1.0, 0.18 if j % 2 else -0.18)

# Lead motif in the main sections.
MOTIF = [659.25, 587.33, 523.25, 493.88, 440.00, 493.88, 523.25, 587.33]
for sec in [(12.0, 19.0), (30.5, 38.0), (46.0, 54.0), (54.0, 58.5)]:
    a, b = sec
    idx = 0
    tt = a
    while tt < b:
        f = MOTIF[idx % len(MOTIF)]
        add(lead_b, lead(f, 0.45, 0.22), tt, 1.0, 0.12 if idx % 2 else -0.12)
        idx += 1
        tt += 0.5

# --- FX / transitions ------------------------------------------------------
for tt, g in [(6.0, 0.55), (30.5, 0.45), (38.0, 0.6), (42.0, 0.35), (46.0, 0.5), (54.0, 0.55)]:
    add(fx_b, impact(1.6, g), tt, 1.0, 0.0)
for start, end in [(4.0, 6.0), (28.0, 30.5), (36.0, 38.0), (44.0, 46.0), (52.0, 54.0)]:
    add(fx_b, riser(end - start, 0.32), start, 1.0, 0.0)
    add(fx_b, reverse_cymbal(0.9, 0.22), end - 0.9, 1.0, 0.0)
# Big reveals.
for tt, g in [(38.0, 0.2), (42.0, 0.18), (54.0, 0.2)]:
    add(fx_b, chime(1046.5, 2.8, g), tt, 1.0, 0.0)
add(fx_b, chime(1567.98, 3.2, 0.16), 42.0, 1.0, 0.2)
add(fx_b, chime(1318.51, 3.4, 0.18), 54.1, 1.0, 0.0)
add(fx_b, impact(2.0, 0.32), 54.0, 1.0, 0.0)
add(pad_b, pad_chord(CHORDS[0], 4.0, 0.32, 1700), 54.0, 1.0, 0.0)

# --- UI sound effects ------------------------------------------------------
for tt in [9.75, 17.0, 25.0, 28.6, 32.1, 35.55, 34.7]:
    add(ui_b, click(0.22), tt, 1.0, 0.25)
# Typing ticks.
for i in range(32):
    add(ui_b, ui_tick(0.035), 13.0 + i * 0.08, 1.0, -0.1)
# Photo pops.
for i in range(6):
    add(ui_b, pop(0.16), 20.0 + i * 0.22, 1.0, -0.3 + i * 0.12)
add(ui_b, whoosh(0.35, 0.12), 23.35, 1.0, 0.3)
# Success.
add(ui_b, chime(1318.51, 2.6, 0.2), 31.0, 1.0, 0.1)
add(ui_b, chime(1760.0, 2.2, 0.08), 31.12, 1.0, -0.2)
# Copy toast.
add(ui_b, pop(0.14), 34.72, 1.0, 0.3)
# Ribbon / box / tree.
add(ui_b, ribbon(1.1, 0.18), 38.35, 1.0, 0.2)
add(ui_b, impact(1.2, 0.24), 39.8, 1.0, 0.0)
add(ui_b, chime(2093.0, 2.8, 0.08), 42.0, 1.0, 0.25)
# Photo plucks.
for tt in [46.4, 48.4]:
    add(ui_b, shutter(0.2), tt, 1.0, 0.3)
    add(ui_b, chime(1318.51, 2.1, 0.09), tt + 0.35, 1.0, 0.2)
# Meteors.
for i, tt in enumerate([49.5, 50.2, 50.9, 51.6, 52.3, 53.0]):
    add(ui_b, whoosh(0.45, 0.11), tt, 1.0, -0.3 + i * 0.12)
# Wish / end.
add(ui_b, chime(1567.98, 3.0, 0.12), 50.6, 1.0, 0.1)
add(ui_b, chime(1046.5, 3.2, 0.12), 54.2, 1.0, 0.0)

# --- sidechain -------------------------------------------------------------
duck = np.ones(N)
for b in range(int(DUR / BEAT)):
    tt = b * BEAT
    if tt < 4.0 or 26.0 <= tt < 30.5 or 44.0 <= tt < 46.0 or tt >= 58.5:
        continue
    i = int(tt * SR)
    m = min(int(0.42 * SR), N - i)
    if m <= 0: continue
    tt2 = np.arange(m) / SR
    duck[i:i + m] = np.minimum(duck[i:i + m], 1 - 0.58 * np.exp(-tt2 / 0.11) * (1 - np.exp(-tt2 / 0.002)))

bass_b *= duck[:, None]
arp_b *= duck[:, None]
pad_b *= duck[:, None]

# --- reverb for the music bus ---------------------------------------------
def make_ir(seconds=1.4):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-tt / 0.45)[:, None]
    ir = lowpass(ir, 6500, 2)
    ir[:80] *= np.linspace(0, 1, 80)[:, None]
    return ir / (np.max(np.abs(ir)) + 1e-9)

ir = make_ir()
wet_in = arp_b * 0.7 + lead_b * 0.9 + pad_b * 0.25
wet = np.stack([
    fftconvolve(wet_in[:, 0], ir[:, 0], mode='full')[:N],
    fftconvolve(wet_in[:, 1], ir[:, 1], mode='full')[:N],
], axis=1)
wet /= max(1e-9, np.max(np.abs(wet)))

# --- mix -------------------------------------------------------------------
mix = (
    kick_b * 0.95 +
    drum_b * 0.9 +
    bass_b * 0.8 +
    arp_b * 0.85 +
    pad_b * 1.0 +
    lead_b * 0.9 +
    fx_b * 0.8 +
    ui_b * 0.9 +
    wet * 0.22
)
# Sidechain-ish glue and high shelf cut.
mix = np.tanh(mix * 1.05)
hi = np.stack([highpass(mix[:, 0], 9000), highpass(mix[:, 1], 9000)], axis=1)
mix = mix - hi * 0.18
peak = np.max(np.abs(mix))
mix = mix / peak * 0.89
# Fade the very top and tail so the file never clicks.
fi = int(0.35 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None] ** 1.4
fo = int(1.4 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.3
mix = mix.astype(np.float32)
out_wav = os.path.join(OUT, 'h5-soundtrack.wav')
wavfile.write(out_wav, SR, mix)
print('wrote', out_wav, 'duration', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))

for a, b in [(0, 6), (6, 12), (12, 19), (19, 26), (26, 30.5), (30.5, 34), (34, 38), (38, 46), (46, 54), (54, 60)]:
    seg = mix[int(a * SR):int(b * SR)]
    print(f'{a:5.1f}-{b:5.1f}s  rms {float(np.sqrt(np.mean(seg ** 2))):.4f}')
