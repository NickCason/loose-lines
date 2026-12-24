"""What each part is doing in each situation of a race.  moments.py tape.json from label=file.wav ...
straight: foot flat for 1.5 s, no slip.  push: the first second after the foot goes down.  coast: foot off.  brink: grip nearly gone, not sliding yet.  slide / gold: as they say.
Median K-weighted loudness of 0.2 s windows, and under it the centre of gravity of the spectrum in Hz."""

import json, sys, numpy as np, soundfile as sf
from mixcheck import kpow

T = json.load(open(sys.argv[1]))
t0 = float(sys.argv[2])
S = T['state']
fps = 60
thr = np.array([s[1] for s in S])
slip = np.array([s[5] for s in S])
edge = np.array([s[14] for s in S])
v = np.array([s[4] for s in S])
gold = np.zeros(len(S))
on = 0
k = 0
E = [e for e in T['events'] if e[1] == 'gold']
for i in range(len(S)):
    while k < len(E) and E[k][0] <= i / fps:
        on = 1 if E[k][2] else 0
        k += 1
    gold[i] = on
flat = np.zeros(len(S))
for i in range(1, len(S)):
    flat[i] = flat[i - 1] + 1 / fps if thr[i] > 0.9 and slip[i] < 0.03 else 0
W = {
    'straight': flat > 1.5,
    'push': (flat > 0.05) & (flat < 1),
    'coast': (thr < 0.05) & (slip < 0.03) & (v > 8),
    'brink': (edge > 0.75) & (slip < 0.03) & (v > 8),
    'slide': (slip > 0.2) & (gold < 1),
    'gold': gold > 0,
}
print(f"{'':12}" + ''.join(f'{w:>10}' for w in W))
print(f"{'share':12}" + ''.join(f'{m.mean() * 100:9.0f}%' for m in W.values()))
for a in sys.argv[3:]:
    name, f = a.split('=')
    x, sr = sf.read(f)
    h = int(0.2 * sr)
    p = kpow(x)
    n = len(p) // h
    lv = -0.691 + 10 * np.log10(p[: n * h].reshape(n, h).mean(1) + 1e-12)
    m = x.mean(1)[: n * h].reshape(n, h) * np.hanning(h)
    X = np.abs(np.fft.rfft(m)) ** 2
    fr = np.fft.rfftfreq(h, 1 / sr)
    cg = (X * fr).sum(1) / (X.sum(1) + 1e-15)
    idx = np.minimum(len(S) - 1, ((t0 + (np.arange(n) + 0.5) * 0.2) * fps).astype(int))
    r = []
    c = []
    for w in W.values():
        q = w[idx]
        r.append(np.median(lv[q]) if q.sum() > 2 else np.nan)
        c.append(np.median(cg[q]) if q.sum() > 2 else np.nan)
    print(f'{name:12}' + ''.join(f'{x:10.1f}' for x in r))
    print(f"{'':12}" + ''.join(f'{x:10.0f}' for x in c))
