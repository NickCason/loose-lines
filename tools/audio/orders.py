"""Engine orders of a steady wav: level of each multiple of crank speed, and how far the lines stand above the noise. orders.py rpm01 file..."""

import sys, numpy as np, soundfile as sf

hz = (900 + 6400 * float(sys.argv[1])) / 60
for p in sys.argv[2:]:
    x, sr = sf.read(p)
    x = x.mean(1)[sr // 2 :]
    X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    f = np.fft.rfftfreq(len(x), 1 / sr)
    top = None
    o = []
    for k in np.arange(0.5, 24.1, 0.5):
        w = np.abs(f - k * hz) < max(1.5, 0.004 * k * hz)
        o.append((k, 20 * np.log10(X[w].max())))
    P = X**2
    near = np.abs(f / hz * 2 - np.round(f / hz * 2)) * hz / 2 < 3
    band = (f > hz * 0.4) & (f < 5000)
    ns = P[band & ~near].mean() * band.sum()
    hn = 10 * np.log10(max(P[band].sum() / ns - 1, 1e-3))
    top = max(v for _, v in o)
    fl = 20 * np.log10(np.median(X[(f > 3 * hz) & (f < 9 * hz)]))
    print(
        p.split('/')[-1],
        f'harmonic/noise {hn:.1f} dB, floor {fl - top:.0f} |',
        ' '.join(f'{k:g}:{v - top:.0f}' for k, v in o if k % 1 == 0 or k < 7),
    )
