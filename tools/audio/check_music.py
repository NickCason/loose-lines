"""What can be checked about the finished music without ears.  python check_music.py <work folder of make_music.py>
Time: is there an onset where the score says?  Seam: is the join between loop end and loop start any rougher than an ordinary moment?
Rounds: is the second time round the same as the first, two seconds in? A note that began just before bar 0 is heard only once, and an echo longer than the
overlap is cut: both show here."""

import json, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import stft
import look

d = sys.argv[1]
P = '/'.join(__file__.split('/')[:-1] + ['../../public/audio'])
J = json.load(open(f'{P}/music.json'))


def decode(f):
    return np.frombuffer(
        subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], capture_output=True).stdout, 'f4'
    ).reshape(-1, 2)


for name, m in J.items():
    if m.get('song'):
        continue  # song_in.py has measured it
    files = m['stems']
    y = sum(x[: min(map(len, X))] for X in [[decode(f'{P}/{f}') for f in files]] for x in X)
    a, L = round(m['loopStart'] * 48000), round(m['loopLength'] * 48000)
    bar = 240 / m['bpm']
    intro = m['introBars'] * bar
    # seam: what the ear gets when playback jumps from a+L to a, against the unbroken continuation; for any decoder offset
    seam = []
    for off in (0, 1024, 2112):
        i, j = a + off, a + off + L
        w = 512
        diff = y[i : i + w] - y[j : j + w]
        seam.append(20 * np.log10(np.sqrt((diff**2).mean()) / np.sqrt((y[i : i + w] ** 2).mean())))
    # rounds: from the wavs, where nothing but the music itself can differ
    rounds = []
    for f in files:
        w = sf.read(f"{d}/{f.replace('.m4a', '.wav')}")[0]
        i = round((intro + 2) * 48000)
        one, two = w[i : i + 4800], w[i + L : i + L + 4800]
        rounds.append(20 * np.log10(np.sqrt(((one - two) ** 2).mean()) / (np.sqrt((two**2).mean()) + 1e-9) + 1e-9))
    step = np.abs(np.diff(y, axis=0)).max(1)
    jump = np.abs(y[a] - y[a + L - 1]).max()
    # onsets: rise in spectral energy near each written time, against random times
    mono = y.mean(1)
    f, t, Z = stft(mono, 48000, nperseg=1024, noverlap=1024 - 240)
    S = np.log1p(300 * np.abs(Z))
    flux = np.maximum(0, np.diff(S, axis=1)).sum(0)
    flux /= np.median(flux) + 1e-9
    hop = 240 / 48000
    rep = []
    for tr, on in json.load(open(f'{d}/{name}.onsets.json')).items():
        k = [(int((o + intro) / hop)) for o in on if o >= 0]
        best = [np.argmax(flux[i - 5 : i + 8]) - 5 for i in k]
        top = np.array([flux[i - 5 : i + 8].max() for i in k])
        rep.append(f'{tr} {np.mean(top > 1.8) * 100:.0f}% of {len(k)} ({np.median(best) * hop * 1000:+.0f} ms)')
    print(
        f"{name:8} rounds alike to {max(rounds):.0f} dB, seam {max(seam):.0f} dB under the music, jump {jump:.4f} vs 99th pct step {np.percentile(step, 99):.4f} | onsets: {'; '.join(rep)}"
    )
