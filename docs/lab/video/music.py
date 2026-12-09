# Soft tech bed (studio-tour-video-2k60 step 2): Am9 - Fmaj9 - Cadd9 - Gmaj7 pads, soft 16th plucks from
# 6 s, a sub pulse from 11 s, stereo delay, 2 s fade in and 3 s fade out. 44 s, 48 kHz, licence-free.
import numpy as np, soundfile as sf
SR, DUR, BPM = 48000, 44.0, 96
n = int(SR * DUR); t = np.arange(n) / SR
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 60, 62, 64], [55, 59, 62, 66, 69]]  # Am9 Fmaj9 Cadd9 Gmaj7
bar = 4 * 60 / BPM; L = np.zeros(n); R = np.zeros(n)
def env(x, a, r, length):
    e = np.clip(x / a, 0, 1) * np.clip((length - x) / r, 0, 1); return e
# Pads: two detuned saw-ish partials per note, slow attack, one chord every two bars.
seg = 2 * bar
for ci in range(int(DUR / seg) + 1):
    c = chords[ci % 4]; s0 = int(ci * seg * SR); s1 = min(n, int((ci + 1) * seg * SR + 0.8 * SR))
    if s0 >= n: break
    x = t[s0:s1] - t[s0]; e = env(x, 1.2, 1.4, x[-1] + 1e-3)
    for j, m in enumerate(c):
        f = midi(m)
        tone = sum(np.sin(2 * np.pi * f * h * x + h) / h ** 1.6 for h in (1, 2, 3)) * 0.06
        det = sum(np.sin(2 * np.pi * f * 1.004 * h * x) / h ** 1.6 for h in (1, 2, 3)) * 0.06
        L[s0:s1] += e * (tone * (0.6 + 0.08 * j)); R[s0:s1] += e * (det * (0.9 - 0.08 * j))
# Plucks: 16ths from 6 s, arpeggiating the chord an octave up, soft and decaying.
step = bar / 16
for k in range(int((DUR - 6) / step)):
    st = 6 + k * step; ci = int(st / seg) % 4; m = chords[ci][[0, 2, 4, 3, 1, 4, 2, 3][k % 8]] + 12
    s0 = int(st * SR); s1 = min(n, s0 + int(0.35 * SR)); x = t[s0:s1] - t[s0]
    p = np.sin(2 * np.pi * midi(m) * x) * np.exp(-x * 11) * (0.035 if k % 4 else 0.05)
    pan = 0.5 + 0.35 * np.sin(k * 0.7)
    L[s0:s1] += p * (1 - pan); R[s0:s1] += p * pan
# Sub pulse from 11 s on the beat.
for k in range(int((DUR - 11) / (bar / 4))):
    st = 11 + k * bar / 4; s0 = int(st * SR); s1 = min(n, s0 + int(0.4 * SR)); x = t[s0:s1] - t[s0]
    root = chords[int(st / seg) % 4][0] - 24
    b = np.sin(2 * np.pi * midi(root) * x) * np.exp(-x * 7) * 0.09
    L[s0:s1] += b; R[s0:s1] += b
# Stereo delay (dotted eighth), then fades and a gentle normalise.
d = int(0.75 * 60 / BPM * SR)
L2 = L.copy(); R2 = R.copy(); L2[d:] += 0.28 * R[:-d]; R2[d:] += 0.28 * L[:-d]
fade = np.minimum(1, t / 2.0) * np.minimum(1, (DUR - t) / 3.0)
mix = np.stack([L2 * fade, R2 * fade], 1); mix /= np.abs(mix).max() / 0.7
sf.write('music.wav', mix.astype(np.float32), SR)
print('music.wav', mix.shape, 'peak', round(float(np.abs(mix).max()), 2))
