#!/usr/bin/env python3
"""Build the 53.6 s soundtrack for the Starlit Gift gesture film.

The bed is the project's own 'Silent Night / fireside piano' arrangement.
All additional whooshes, impacts, chimes and shutter clicks are synthesized
with numpy/scipy; no music-generation model is used.
"""
import os
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
DUR = 53.6
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'src', 'audio', 'silent-night-piano.mp3')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
TMP = os.path.join(OUT, 'music48.wav')

subprocess.run([
    'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
    '-i', SRC, '-ar', str(SR), '-ac', '2', TMP,
], check=True)

sr, music = wavfile.read(TMP)
music = music.astype(np.float32)
if music.ndim == 1:
    music = np.stack([music, music], axis=1)
music /= max(1.0, np.max(np.abs(music)))
need = int(DUR * SR)
if len(music) < need:
    music = np.pad(music, ((0, need - len(music)), (0, 0)))
else:
    music = music[:need]
# Gentle fades; the song already resolves to silence.
fade_in = int(0.6 * SR)
music[:fade_in] *= np.linspace(0, 1, fade_in, dtype=np.float32)[:, None] ** 1.5
fade_out = int(1.2 * SR)
music[-fade_out:] *= np.linspace(1, 0, fade_out, dtype=np.float32)[:, None] ** 1.3

rng = np.random.default_rng(20261224)
N = need
t = np.arange(N, dtype=np.float64) / SR


def env_exp(n, decay, attack=0.004):
    tt = np.arange(n) / SR
    a = 1 - np.exp(-tt / max(attack, 1e-5))
    return a * np.exp(-tt / decay)


def add(buf, sig, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= N:
        return
    n = min(len(sig), N - i)
    if n <= 0:
        return
    s = sig[:n] * gain
    # Constant-power-ish pan.
    l = np.sqrt((1 - pan) / 2)
    r = np.sqrt((1 + pan) / 2)
    buf[i:i + n, 0] += s * l
    buf[i:i + n, 1] += s * r


def chime(freq, dur=2.4, amp=0.2):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    parts = [
        (1.0, 1.0, 1.7), (2.003, 0.42, 0.9), (2.997, 0.22, 0.55),
        (4.18, 0.1, 0.32), (5.43, 0.05, 0.2),
    ]
    sig = np.zeros(n)
    for ratio, a, decay in parts:
        sig += a * np.sin(2 * np.pi * freq * ratio * tt + rng.random() * 0.01) * np.exp(-tt / decay)
    sig *= 1 - np.exp(-tt / 0.003)
    return sig / 1.8 * amp


def impact(dur=1.4, amp=0.35):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = 110 * np.exp(-tt / 0.22) + 34
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(phase) * np.exp(-tt / 0.38)
    body += 0.3 * np.sin(phase * 0.5) * np.exp(-tt / 0.5)
    click = rng.standard_normal(n) * np.exp(-tt / 0.012) * 0.25
    sos = butter(2, 1800 / (SR / 2), btype='low', output='sos')
    click = sosfilt(sos, click)
    sig = np.tanh((body + click) * 1.8)
    return sig * amp


def whoosh(dur=0.9, amp=0.2, f0=260, f1=1800, pan_from=-0.5, pan_to=0.5):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    # A few band-passes, crossfaded to imply a sweep.
    bands = [260, 520, 900, 1500, 2600, 4200]
    sig = np.zeros(n)
    for k, fc in enumerate(bands):
        sos = butter(2, [max(80, fc * 0.7) / (SR / 2), min(SR / 2 - 100, fc * 1.4) / (SR / 2)], btype='band', output='sos')
        weight = np.exp(-((tt / dur) - (k + 0.5) / len(bands)) ** 2 / 0.03)
        sig += sosfilt(sos, noise) * weight
    shape = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 1.4
    sig *= shape
    # A little airy sweep.
    f = f0 * (f1 / f0) ** (tt / dur)
    sweep = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.06 * shape
    sig = (sig / (np.max(np.abs(sig)) + 1e-9)) * 0.9 + sweep
    sig *= amp
    # Static-ish pan is fine; the envelope carries the motion.
    pan = (pan_from + pan_to) / 2
    return sig, pan


def shutter(amp=0.2):
    n = int(0.07 * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sos = butter(3, 1400 / (SR / 2), btype='high', output='sos')
    noise = sosfilt(sos, noise)
    sig = noise * (np.exp(-tt / 0.006) + 0.6 * np.exp(-(tt - 0.028).clip(0) / 0.004) * (tt > 0.026))
    return sig * amp


def ribbon(dur=1.0, amp=0.15):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sos = butter(3, [1800 / (SR / 2), 6200 / (SR / 2)], btype='band', output='sos')
    sig = sosfilt(sos, noise)
    shape = (1 - np.exp(-tt / 0.03)) * np.exp(-tt / 0.55)
    f = 2600 * np.exp(-tt / 0.35) + 900
    sig += 0.2 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    sig *= shape
    return sig / 4.5 * amp


def sparkle(amp=0.16):
    n = int(2.8 * SR)
    sig = np.zeros(n)
    notes = [1567.98, 1760.0, 2093.0, 2349.3, 2637.0, 3136.0]
    for i, f in enumerate(notes):
        s = chime(f, 1.8, 0.1)
        at = int((i * 0.055) * SR)
        sig[at:at + len(s)] += s[:max(0, n - at)]
    return sig * amp


def soft_pad(dur=4.1, amp=0.05):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * 110 * tt) * 0.5 + np.sin(2 * np.pi * 164.81 * tt) * 0.25 + np.sin(2 * np.pi * 220 * tt) * 0.12)
    trem = 0.8 + 0.2 * np.sin(2 * np.pi * 0.25 * tt)
    env = (1 - np.exp(-tt / 1.2)) * np.exp(-np.maximum(tt - 1.5, 0) / 1.3)
    return sig * env * trem * amp


sfx = np.zeros((N, 2), dtype=np.float32)

# Opening: one star, then the title.
add(sfx, chime(1318.51, 2.8, 0.22), 0.35, 1.0, -0.15)
add(sfx, chime(987.77, 2.4, 0.1), 1.25, 1.0, 0.2)
add(sfx, *[whoosh(0.9, 0.13, 220, 1400, -0.4, 0.3)[0]], 3.3, 1.0, 0.0)
add(sfx, chime(659.25, 2.6, 0.14), 4.1, 1.0, 0.0)
w, p = whoosh(0.9, 0.12, 240, 1700, 0.2, -0.3)
add(sfx, w, 5.55, 1.0, p)
add(sfx, impact(1.2, 0.28), 6.95)
w, p = whoosh(0.7, 0.18, 300, 2400, -0.6, 0.0)
add(sfx, w, 7.0, 1.0, p)

# Tree bloom: ornaments arrive as small chimes.
for i, f in enumerate([1174.66, 1318.51, 1567.98, 1760.0, 2093.0]):
    add(sfx, chime(f, 2.1, 0.085), 9.15 + i * 0.48, 1.0, -0.35 + i * 0.18)
add(sfx, impact(1.4, 0.22), 15.0)
add(sfx, sparkle(0.11), 15.05, 1.0, 0.1)
w, p = whoosh(1.0, 0.13, 300, 2600, 0.5, -0.4)
add(sfx, w, 15.95, 1.0, p)

# Gather.
add(sfx, impact(1.3, 0.2), 18.9, 1.0, 0.15)
add(sfx, chime(1046.5, 2.6, 0.12), 21.35, 1.0, 0.2)
w, p = whoosh(0.9, 0.15, 220, 1800, 0.4, -0.4)
add(sfx, w, 22.55, 1.0, p)

# Photo plucks: shutter, then a warm note.
for t0, f in [(23.35, 1318.51), (26.15, 1174.66), (28.95, 987.77)]:
    add(sfx, shutter(0.18), t0, 1.0, 0.35)
    add(sfx, chime(f, 2.3, 0.12), t0 + 0.55, 1.0, 0.25)
w, p = whoosh(1.1, 0.14, 260, 2200, -0.4, 0.35)
add(sfx, w, 32.45, 1.0, p)

# Wave and meteor shower.
w, p = whoosh(1.0, 0.1, 400, 3000, -0.6, 0.2)
add(sfx, w, 33.2, 1.0, p)
for tt, g in [(35.0, 0.06), (36.6, 0.05), (38.1, 0.055), (39.7, 0.05), (41.2, 0.055), (42.6, 0.05)]:
    w, p = whoosh(0.8, g, 900, 5200, -0.5, 0.4)
    add(sfx, w, tt, 1.0, p)
add(sfx, chime(1567.98, 2.6, 0.07), 40.9, 1.0, 0.25)

# The big wish / meteor.
add(sfx, impact(1.8, 0.34), 44.0, 1.0, 0.0)
add(sfx, sparkle(0.13), 44.0, 1.0, -0.1)
w, p = whoosh(1.5, 0.2, 200, 4200, 0.5, -0.5)
add(sfx, w, 43.95, 1.0, p)

# Gift wrapping.
w, p = whoosh(1.2, 0.15, 240, 1800, -0.3, 0.3)
add(sfx, w, 46.2, 1.0, p)
add(sfx, impact(1.2, 0.16), 47.05, 1.0, 0.0)
add(sfx, ribbon(1.1, 0.16), 47.3, 1.0, 0.25)
add(sfx, chime(1046.5, 2.8, 0.1), 48.3, 1.0, 0.2)

# End card.
add(sfx, chime(1318.51, 3.2, 0.11), 49.6, 1.0, 0.0)
add(sfx, chime(1567.98, 2.8, 0.06), 50.7, 1.0, -0.2)
add(sfx, soft_pad(4.1, 0.075), 49.5, 1.0, 0.0)

# A short synthetic room for the sound effects.
def make_ir(seconds=1.8):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-tt / 0.55)[:, None]
    sos = butter(2, 5200 / (SR / 2), btype='low', output='sos')
    ir = sosfilt(sos, ir, axis=0)
    ir[:120] *= np.linspace(0, 1, 120)[:, None]
    return ir / (np.max(np.abs(ir)) + 1e-9)


ir = make_ir()
wet = np.stack([
    fftconvolve(sfx[:, 0], ir[:, 0], mode='full')[:N],
    fftconvolve(sfx[:, 1], ir[:, 1], mode='full')[:N],
], axis=1)
wet /= max(1e-9, np.max(np.abs(wet)))
sfx_mix = sfx * 0.78 + wet * 0.16

# Keep the piano forward; the SFX sit under it.
mix = music * 0.92 + sfx_mix * 0.9
# Gentle bus glue and peak control.
mix = np.tanh(mix * 1.05) * 0.98
peak = np.max(np.abs(mix))
if peak > 0:
    mix = mix / peak * 0.89
mix = mix.astype(np.float32)

out_wav = os.path.join(OUT, 'soundtrack.wav')
wavfile.write(out_wav, SR, mix)
print('wrote', out_wav, 'duration', len(mix) / SR, 'peak', float(np.max(np.abs(mix))))

# Also write a quick analysis JSON.
def rms_at(a, b):
    seg = mix[int(a * SR):int(b * SR)]
    return float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
print('music RMS', float(np.sqrt(np.mean(music ** 2))), 'sfx RMS', float(np.sqrt(np.mean(sfx_mix ** 2))))
for a, b in [(0, 7), (7, 16), (16, 23), (23, 33), (33, 43), (43, 49.5), (49.5, 53.6)]:
    print(f'{a:5.1f}-{b:5.1f}s  rms {rms_at(a, b):.4f}')
