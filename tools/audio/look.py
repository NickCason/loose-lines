"""Numbers and one small picture for a set of wav files.  look.py out.png a.wav b.wav ...   (or no png: numbers only)"""

import sys, subprocess, re, numpy as np, soundfile as sf
from scipy.signal import stft

BANDS = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]


def loud(path):
    t = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True
    ).stderr
    t = t[t.rfind('Summary') :]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+|-inf|nan)', t).group(1))
    return g('I'), g('LRA'), g('Peak')


def bands(x, sr):
    X = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    f = np.fft.rfftfreq(len(x), 1 / sr)
    tot = X.sum() + 1e-30
    return [10 * np.log10(X[(f >= b / 2**0.5) & (f < b * 2**0.5)].sum() / tot + 1e-9) for b in BANDS]


def curve(x, sr, step=0.5):
    """K-weighted level every `step` seconds (sr 48000)."""
    from scipy.signal import lfilter

    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y, axis=0) ** 2
    y = y.sum(1) if y.ndim > 1 else y
    k = int(step * sr)
    return [-0.691 + 10 * np.log10(y[i : i + k].mean() + 1e-12) for i in range(0, len(y) - k + 1, k)]


def picture(paths, out, width=520, height=200, cols=3):
    from PIL import Image, ImageDraw

    rows = (len(paths) + cols - 1) // cols
    im = Image.new('RGB', (cols * width, rows * (height + 14)), 'white')
    d = ImageDraw.Draw(im)
    for n, p in enumerate(paths):
        x, sr = sf.read(p)
        x = x.mean(1) if x.ndim > 1 else x
        _, t, Z = stft(x, sr, nperseg=4096, noverlap=4096 - max(256, len(x) // width))
        S = 20 * np.log10(np.abs(Z) + 1e-7)
        fr = 40 * (16000 / 40) ** (np.arange(height)[::-1] / height)
        S = S[np.clip((fr / sr * 4096).round().astype(int), 0, 2048)]
        S = np.clip((S + 95) / 75, 0, 1)
        S = S[:, np.linspace(0, S.shape[1] - 1, width - 6).astype(int)]
        rgb = np.stack([255 * (1 - S**0.8), 255 * (1 - S**1.3), 255 * (1 - S**2.4)], -1).astype('uint8')
        ox, oy = (n % cols) * width, (n // cols) * (height + 14)
        im.paste(Image.fromarray(rgb), (ox, oy + 13))
        d.text((ox + 2, oy + 1), f"{p.split('/')[-1][:-4]}  {len(x)/sr:.1f}s  40Hz-16k", fill='black')
        for f in (100, 1000, 10000):
            y = oy + 13 + height * (1 - np.log(f / 40) / np.log(400))
            d.line((ox, y, ox + 6, y), fill='red')
    im.save(out)


if __name__ == '__main__':
    a = sys.argv[1:]
    png = a.pop(0) if a[0].endswith('.png') else None
    print(f"{'':14}{'LUFS':>7}{'LRA':>6}{'peak':>7}{'DC':>9}  " + ''.join(f'{b:>6}' for b in BANDS))
    for p in a:
        x, sr = sf.read(p)
        m = x.mean(1) if x.ndim > 1 else x
        i, lra, pk = loud(p)
        print(f"{p.split('/')[-1][:-4]:14}{i:7.1f}{lra:6.1f}{pk:7.1f}{m.mean():9.5f}  " + ''.join(f'{b:6.0f}' for b in bands(m, sr)))
    if png:
        picture(a, png)
