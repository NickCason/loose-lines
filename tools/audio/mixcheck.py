"""Is it pleasant to sit inside?  mixcheck.py folder ...   Each folder holds all.wav car.wav hits.wav music.wav from play_race.mjs (any may be missing).
LUFS: whole / quiet moments (10th percentile of 3 s windows) / median / loud moments (95th) / loudest 0.4 s.   harsh: share of 2-5 kHz in the energy, dB.
phone: loudness left after a small speaker (300 Hz-8 kHz).   sharp: DIN 45692 sharpness in acum (1 is neutral, above 1.7 is shrill).   rough: asper (buzz; under 0.1 is smooth).
"""

import os, sys, warnings, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, lfilter

warnings.filterwarnings('ignore')
KW = [
    ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]),
    ([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]),
]
CAL = 2e-5 * 10 ** (90 / 20)  # full scale is 90 dB SPL: music at -18 LUFS is then a comfortable 72


def kpow(x):
    for b, a in KW:
        x = lfilter(b, a, x, axis=0)
    return (x**2).sum(1)


def windows(p, sr, win, hop):
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(0, len(p) - int(win * sr), int(hop * sr))
    return -0.691 + 10 * np.log10((c[i + int(win * sr)] - c[i]) / (win * sr) + 1e-12)


def whole(p, sr):
    m = windows(p, sr, 0.4, 0.1)
    m = m[m > -70]
    g = 10 * np.log10(np.mean(10 ** (m / 10))) - 10 if len(m) else -70
    m = m[m > g]
    return 10 * np.log10(np.mean(10 ** (m / 10))) if len(m) else -70


def band(x, sr, lo, hi):
    return sosfilt(butter(4, [lo, hi], 'bp', fs=sr, output='sos'), x, axis=0)


def psycho(x, sr, n=10):
    """Zwicker loudness, DIN sharpness (from the same specific loudness) and Daniel-Weber roughness, over moments spread through the file."""
    from mosqito.sq_metrics import loudness_zwst, roughness_dw

    m = x.mean(1) * CAL
    k = int(0.4 * sr)
    at = np.linspace(0, len(m) - k - 1, n).astype(int)
    S, R, N = [], [], []
    for j, i in enumerate(at):
        w = m[i : i + k]
        if w.std() < 1e-5:
            continue
        tot, spec, z = loudness_zwst(w, sr)
        g = np.where(z < 15.8, 1, 0.15 * np.exp(0.42 * (z - 15.8)) + 0.85)
        N.append(tot)
        S.append(0.11 * (spec * g * z).sum() * (z[1] - z[0]) / max(tot, 1e-6))
        if j % 3 == 1:
            R.append(float(np.mean(roughness_dw(w[: int(0.2 * sr)], sr, overlap=0)[0])))
    return (np.median(N), np.median(S), np.percentile(S, 90), np.median(R) if R else 0) if S else (0, 0, 0, 0)


if __name__ == '__main__':
    print(
        f"{'':22}{'whole':>7}{'quiet':>7}{'median':>7}{'loud':>7}{'0.4s':>7}{'peak':>7} | {'harsh':>6}{'phone':>7} | {'sone':>5}{'sharp':>6}{'(90%)':>6}{'rough':>6} | 63..8k octave bands"
    )
    for d in sys.argv[1:]:
        for bus in ('all', 'car', 'hits', 'music'):
            f = f'{d}/{bus}.wav'
            if not os.path.exists(f):
                continue
            x, sr = sf.read(f)
            p = kpow(x)
            s = windows(p, sr, 3, 0.5)
            E = (x**2).sum() + 1e-12
            o = [
                10 * np.log10((band(x, sr, c / 2**0.5, c * 2**0.5) ** 2).sum() / E + 1e-9)
                for c in (63, 125, 250, 500, 1000, 2000, 4000, 8000)
            ]
            N, S, S9, R = psycho(x, sr)
            print(
                f"{'/'.join(f[:-4].split('/')[-3:]):22}{whole(p, sr):7.1f}{np.percentile(s, 10):7.1f}{np.median(s):7.1f}{np.percentile(s, 95):7.1f}{windows(p, sr, .4, .1).max():7.1f}{20 * np.log10(np.abs(x).max() + 1e-9):7.1f} | {10 * np.log10((band(x, sr, 2000, 5000) ** 2).sum() / E):6.1f}{whole(kpow(band(x, sr, 300, 8000)), sr):7.1f} | {N:5.1f}{S:6.2f}{S9:6.2f}{R:6.2f} | "
                + ' '.join(f'{v:4.0f}' for v in o)
            )
