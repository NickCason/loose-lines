"""How deeply, and how fast, a sound pulses.  pulse.py lo hi from to file ...  -> strongest modulation rates of the band lo..hi Hz between two times"""

import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

lo, hi, a, b = map(float, sys.argv[1:5])
for p in sys.argv[5:]:
    x, sr = sf.read(p)
    x = sosfilt(butter(4, [lo, hi], 'bp', fs=sr, output='sos'), x.mean(1))[int(a * sr) : int(b * sr)]
    k = sr // 200
    e = np.sqrt((x[: len(x) // k * k].reshape(-1, k) ** 2).mean(1))
    e /= e.mean()
    M = np.abs(np.fft.rfft((e - 1) * np.hanning(len(e)))) * 4 / len(e)
    f = np.fft.rfftfreq(len(e), 1 / 200)
    w = np.flatnonzero((f > 2.5) & (f < 40))
    top = w[np.argsort(M[w])[::-1][:3]]
    print(
        p.split('/')[-1],
        f'{lo:.0f}-{hi:.0f} Hz:',
        ', '.join(f'{f[i]:.1f}/s depth {M[i]:.2f}' for i in top),
        f'| envelope spread {e.std():.2f}',
    )
