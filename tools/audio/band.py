"""The band: every instrument and room used by the music, from arithmetic. No samples.
An instrument is f(midi, seconds, velocity 0..1, rng, ...) -> mono array at 48 kHz, roughly peak 1 at full velocity."""

import numpy as np
from scipy.signal import lfilter, fftconvolve, butter, sosfilt

SR = 48000
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda s: np.arange(int(s * SR)) / SR
_cache = {}


def cached(key, make):
    if key not in _cache:
        _cache[key] = make()
    return _cache[key]


# ---- small tools
def biquad(x, kind, f, q=0.707, db=0):
    w = 2 * np.pi * min(f, SR * 0.45) / SR
    c, s = np.cos(w), np.sin(w)
    al = s / (2 * q)
    A = 10 ** (db / 40)
    if kind == 'lp':
        b, a = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]
    elif kind == 'hp':
        b, a = [(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + al, -2 * c, 1 - al]
    elif kind == 'bp':
        b, a = [al, 0, -al], [1 + al, -2 * c, 1 - al]
    elif kind == 'pk':
        b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:
        r = 2 * np.sqrt(A) * al
        k = 1 if kind == 'ls' else -1
        b = [A * ((A + 1) - k * (A - 1) * c + r), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r)]
        a = [(A + 1) + k * (A - 1) * c + r, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def eq(x, *bands):
    for b in bands:
        x = biquad(x, *b)
    return x


def env(n, a=0.005, r=0.03):
    e = np.ones(n)
    i, j = min(n, int(a * SR)), min(n, int(r * SR))
    if i:
        e[:i] *= np.linspace(0, 1, i) ** 0.7
    if j:
        e[-j:] *= np.linspace(1, 0, j)
    return e


def modes(sec, parts):
    """Struck body: (frequency, level, decay time constant)."""
    t = T(sec)
    y = np.zeros(len(t))
    for f, g, d in parts:
        if f < SR * 0.45:
            k = min(len(t), int(7 * d * SR))
            y[:k] += g * np.sin(2 * np.pi * f * t[:k]) * np.exp(-t[:k] / d)
    return y


def bend(x, semis):
    """Replay a note along a pitch curve (semitones, one value per sample)."""
    p = np.concatenate([[0], np.cumsum(2 ** (np.asarray(semis)[:-1] / 12))])
    return np.interp(p, np.arange(len(x)), x, right=0)


def glide(n, start, sec=0.07):
    return start * np.clip(1 - np.arange(n) / (sec * SR), 0, 1) ** 1.5


def vibrato(n, depth=0.22, rate=5.6, wait=0.18):
    t = np.arange(n) / SR
    return depth * np.clip((t - wait) / 0.25, 0, 1) * np.sin(2 * np.pi * rate * (t - wait))


def morph(x, fc, res=0.7, grid=(90, 170, 320, 600, 1100, 2000, 3700, 6800, 12500)):
    """Low-pass with a moving corner: cross-fade between fixed ones."""
    p = np.interp(np.log(np.clip(fc, grid[0], grid[-1])), np.log(grid), np.arange(len(grid)))
    y = np.zeros(len(x))
    for i, f in enumerate(grid):
        w = np.clip(1 - np.abs(p - i), 0, 1)
        if w.any():
            y += w * biquad(x, 'lp', f, res)
    return y


# ---- strings
def string(f, sec, rng, t60=2.0, damp=0.25, pick=0.13, soft=0.5, snap=0.0):
    """Plucked string, period by period. damp: how fast the top goes. soft 0..1: thumb rather than plectrum."""
    n = int(sec * SR)
    D = SR / f
    M = int(D) - 3
    fr = D - M - 1
    lag = [np.prod([(fr - j) / (i - j) for j in range(4) if j != i]) for i in range(4)]
    H = np.convolve([damp / 2, 1 - damp, damp / 2], lag) * 10 ** (-3 / (f * t60))
    m = int(D) + 1
    e = rng.standard_normal(m)
    tri = np.minimum(np.arange(m) / (pick * m), (m - np.arange(m)) / ((1 - pick) * m)) - 0.5
    a = np.exp(-2 * np.pi * (900 + 9000 * (1 - soft) ** 2) / SR)
    e = lfilter([1 - a], [1, -a], e)
    e = (1 - soft) * e / (np.abs(e).max() + 1e-9) + (0.35 + soft) * tri
    y = np.zeros(n + M + 8)
    o = M + 8
    y[o : o + min(m, n)] += e[:n]
    q = max(1, int(pick * D))
    y[o + q : o + q + min(m, n - q)] -= 0.85 * e[: max(0, n - q)]
    for s in range(o + 1, len(y), M):
        k = min(M, len(y) - s)
        for i, h in enumerate(H):
            y[s : s + k] += h * y[s - M - i : s - M - i + k]
    y = y[o:]
    y = y - lfilter([0.004], [1, -0.996], y)
    return y / (np.abs(y).max() + 1e-9)


def note_off(x, sec, rel=0.04):
    n = int(sec * SR)
    if n < len(x):
        x = x.copy()
        k = np.arange(len(x) - n) / SR
        x[n:] *= np.exp(-k / rel)
    return x


def box(seed, lo, hi, n, dry=0.5, d=(0.006, 0.03)):
    """A wooden body, as an impulse response: a crowd of quick resonances."""
    r = np.random.default_rng(seed)
    f = np.exp(r.uniform(np.log(lo), np.log(hi), n))
    y = modes(0.18, [(k, r.uniform(0.3, 1) * r.choice([-1, 1]), r.uniform(*d) * (lo / k) ** 0.35 * 1.6) for k in f])
    y *= (1 - dry) / np.sqrt((y**2).sum())
    y[0] += dry
    return y


def steel(m, sec, v, rng, damp=0.16, t60=1.5, pick=0.12, soft=0.25, slide=0, vib=0, hold=None):  # gypsy guitar
    x = string(hz(m), min(sec + 0.25, 3), rng, t60 * (60 / max(m, 40)) ** 0.7, damp + 0.12 * (1 - v), pick, soft + 0.3 * (1 - v))
    n = len(x)
    x[:240] += 0.25 * v * rng.standard_normal(240) * np.linspace(1, 0, 240) ** 2
    if slide or vib:
        x = bend(x, glide(n, slide) + (vibrato(n, vib) if vib else 0))
    return v * note_off(x, sec if hold is None else hold, 0.035)


def upright(m, sec, v, rng):
    def make():
        x = string(hz(m), 1.9, np.random.default_rng(int(m) * 7), 1.7, 0.55, 0.22, 0.9)
        t = T(1.9)
        x = biquad(x, 'lp', 1500)
        x += 0.55 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t / 0.55) * np.minimum(1, t * 90)
        k = int(0.03 * SR)
        x[:k] += 0.5 * biquad(np.random.default_rng(3).standard_normal(k), 'lp', 420) * np.linspace(1, 0, k) ** 2 * 3
        return x / np.abs(x).max()

    x = cached(('ub', m), make)[: int((sec + 0.2) * SR)]
    return v * note_off(x, sec, 0.05)


def twang(m, sec, v, rng, damp=0.05, soft=0.1, slide=0, vib=0):  # surf guitar: bridge pick-up, no body, valve edge
    x = string(hz(m), min(sec + 0.3, 3), rng, 2.6, damp, 0.07, soft)
    n = len(x)
    if slide or vib:
        x = bend(x, glide(n, slide, 0.09) + (vibrato(n, vib, 5.2) if vib else 0))
    c = max(1, int(0.11 * SR / hz(m)))
    x = x - 0.7 * np.concatenate([np.zeros(c), x[:-c]])
    return v * note_off(np.tanh(1.7 * eq(x, ('hp', 130), ('pk', 2200, 0.9, 4), ('lp', 5200))), sec, 0.03)


def archtop(m, sec, v, rng, slide=0, vib=0.12):  # menu lead: neck pick-up, thumb and flat pick
    x = string(hz(m), min(sec + 0.5, 3.2), rng, 3.2, 0.3, 0.2, 0.55)
    n = len(x)
    x = bend(x, glide(n, slide, 0.09) + vibrato(n, vib, 5.1, 0.22))
    return v * note_off(np.tanh(1.25 * eq(x, ('lp', 2900, 0.8), ('pk', 700, 0.8, 3), ('hp', 90))), sec, 0.07)


def nylon(m, sec, v, rng):
    return v * note_off(string(hz(m), min(sec + 0.3, 2.5), rng, 2.2, 0.42, 0.22, 0.7), sec, 0.06)


def shamisen(m, sec, v, rng, slide=0, vib=0):
    x = string(hz(m), min(max(sec, 0.35) + 0.2, 1.6), rng, 0.85, 0.07, 0.06, 0.08)
    n = len(x)
    t = np.arange(n) / SR
    if slide or vib:
        x = bend(x, glide(n, slide, 0.1) + (vibrato(n, vib, 6.4, 0.1) if vib else 0))
    x = x + 0.5 * biquad(np.maximum(0, x - 0.12) ** 1.5, 'hp', 1500)  # sawari: the string buzzing on the neck
    skin = np.zeros(n)
    k = modes(0.12, [(285, 1, 0.02), (430, 0.7, 0.014), (760, 0.7, 0.010), (1240, 0.6, 0.007)])
    skin[: min(n, len(k))] += k[:n]
    skin[:900] += rng.standard_normal(900)[: len(skin[:900])] * np.linspace(1, 0, len(skin[:900])) ** 3 * 0.8  # the plectrum strikes the drum head too
    return v * note_off(eq(x, ('hp', 170), ('pk', 950, 1, 5), ('pk', 2700, 1.1, 5), ('lp', 8500)) * 0.8 + v * 0.42 * skin, max(sec, 0.12), 0.05)


def koto(m, sec, v, rng, slide=0):
    x = string(hz(m), 2.6, rng, 2.4, 0.14, 0.1, 0.3)
    return v * note_off(eq(bend(x, glide(len(x), slide, 0.12)) if slide else x, ('hp', 120), ('pk', 1900, 0.9, 4)), max(sec, 1.2), 0.3)


# ---- blown and squeezed
def partials(f0, amps, ph=0):
    """Additive tone along a frequency curve; partials above 15 kHz are left out."""
    p = 2 * np.pi * np.cumsum(f0) / SR + ph
    y = np.zeros(len(p))
    top = f0.max()
    for k, a in enumerate(amps, 1):
        if k * top < 15000 and a:
            y += a * np.sin(k * p + k * k * 0.7)
    return y


def reed(m, sec, v, rng, wide=9, bright=1.0):  # musette accordion: three reeds that disagree
    n = int((sec + 0.05) * SR)
    f = hz(m)
    ks = np.arange(1, 25)
    fr = ks * f
    A = (
        ks**-0.75
        * (1 + 1.6 * np.exp(-(((np.log2(fr / 1150)) / 0.7) ** 2)))
        * (1 + 1 * bright * np.exp(-(((np.log2(fr / 2900)) / 0.5) ** 2)))
        * np.exp(-fr / 5200)
    )
    bell = 1 + 0.05 * np.sin(2 * np.pi * 5.3 * np.arange(n) / SR + rng.uniform(0, 6))
    y = sum(partials(np.full(n, f * 2 ** (c / 1200)), A, rng.uniform(0, 6)) for c in (-wide, 1, wide + 1))
    t = np.arange(n) / SR
    y = v * y / 7 * env(n, 0.009, 0.05) * bell * (1 + 0.32 * np.exp(-t / 0.045))
    k = min(n, 700)
    y[:k] += v * 0.10 * (biquad(rng.standard_normal(k), 'bp', 1500, 1) + np.sin(2 * np.pi * 310 * t[:k])) * np.exp(-t[:k] / 0.003)
    return y


def mute(m, sec, v, rng, wah=((0, 0), (0.12, 1), (9, 0.8)), slide=0, vib=0.25):  # plunger trumpet, the same voice the scale figures have
    n = int((sec + 0.03) * SR)
    t = np.arange(n) / SR
    s = glide(n, slide, 0.08) + vibrato(n, vib, 5.4, 0.2)
    f0 = hz(m) * 2 ** (s / 12) * (1 + 0.0015 * lfilter([0.02], [1, -0.98], rng.standard_normal(n)) * 5)
    ks = np.arange(1, 30)
    fr = ks * hz(m)
    form = lambda c, w, g: g * np.exp(-(((np.log2(fr / c)) / w) ** 2))
    shut = (form(420, 0.5, 0.8) + form(1500, 0.28, 0.9) + form(2900, 0.3, 0.5) + 0.03) * ks**-0.25
    wide = (form(700, 0.7, 1.0) + form(1350, 0.5, 0.9) + form(2600, 0.5, 0.5) + 0.05) * ks**-0.2
    ph = rng.uniform(0, 6)
    w = np.interp(t, *zip(*wah))
    y = (1 - w) * 0.6 * partials(f0, shut, ph) + w * partials(f0, wide, ph)
    return (
        v
        * 0.34
        * (y + (0.05 + 0.5 * np.exp(-t / 0.012)) * biquad(rng.standard_normal(n), 'bp', 2100, 1.2))
        * env(n, 0.012, 0.05)
        * (1 + 0.28 * np.exp(-t / 0.05))
    )


def bamboo(m, sec, v, rng, scoop=-0.9, vib=0.35, chiff=0.5):  # shakuhachi
    n = int((sec + 0.12) * SR)
    t = np.arange(n) / SR
    s = glide(n, scoop, 0.16) + vibrato(n, vib, 4.6, 0.45)
    f = hz(m)
    f0 = f * 2 ** (s / 12) * (1 + 0.003 * lfilter([0.004], [1, -0.996], rng.standard_normal(n)) * 14)
    air = rng.standard_normal(n)
    blow = 0.16 * biquad(air, 'bp', f * 1.01, 14) * 3 + 0.10 * biquad(air, 'bp', f * 2.02, 10) * 2 + 0.05 * biquad(air, 'bp', 3800, 0.8)
    y = partials(f0, [1, 0.30, 0.16, 0.05, 0.03]) + blow * (1 + chiff * 6 * np.exp(-t / 0.05))
    return v * 0.6 * y * env(n, 0.055, 0.14) * (0.75 + 0.25 * np.minimum(1, t / 0.4))


def vibes(m, sec, v, rng):
    f = hz(m)
    t = T(2.4)
    y = modes(2.4, [(f, 1, 0.9), (f * 3.98, 0.28 * v, 0.22), (f * 9.9, 0.1 * v, 0.04)])
    return v * 0.7 * y * (1 + 0.22 * np.sin(2 * np.pi * 4.7 * t))


# ---- colour: what floods in
def mandolin(m, sec, v, rng, rate=12.6):
    """Two strings a hair apart, picked fast, swelling and fading like a hand that means it."""
    n = int((sec + 0.3) * SR)
    y = np.zeros(n)
    t = 0.0
    k = 0
    while t < sec - 0.03:
        a = v * (0.45 + 0.55 * np.sin(np.pi * min(1, (t + 0.12) / (sec + 0.1))) ** 0.8) * (1 if k % 2 == 0 else 0.8) * rng.uniform(0.88, 1.08)
        x = string(hz(m) * 2 ** (rng.choice([-4, 4]) / 1200), 0.42, rng, 0.75, 0.2, 0.11, 0.3)
        i = int(t * SR)
        e = min(n, i + len(x))
        y[i:e] += a * x[: e - i]
        t += rng.uniform(0.94, 1.06) / rate
        k += 1
    return 0.62 * eq(y, ('hp', 220), ('pk', 1000, 0.9, 3), ('lp', 3800))


def wash(m, sec, v, rng, lo=420, hi=1500, a=0.45, r=0.7):  # soft strings: many saws behind frosted glass, opening and closing once
    n = int((sec + r) * SR)
    t = np.arange(n) / SR
    x = (
        sum(
            2 * ((np.cumsum(hz(m) * 2 ** ((c + 5 * np.sin(2 * np.pi * q * t + p)) / 1200)) / SR + p) % 1) - 1
            for c, q, p in ((-9, 0.31, 0.1), (-2, 0.23, 0.5), (4, 0.37, 0.8), (11, 0.29, 0.3))
        )
        / 4
    )
    return v * 0.55 * morph(x, lo * (hi / lo) ** np.sin(np.pi * np.minimum(1, t / (sec + r * 0.5))), 0.6) * env(n, a, r)


def aah(m, sec, v, rng):  # a few far voices, no words
    n = int((sec + 0.5) * SR)
    t = np.arange(n) / SR
    ks = np.arange(1, 24)
    y = 0
    form = lambda f: sum(g * np.exp(-(((np.log2(f / c)) / w) ** 2)) for c, w, g in ((620, 0.45, 1.0), (1080, 0.35, 0.55), (2500, 0.3, 0.16))) + 0.01
    for c in (-8, 0, 7):
        f0 = hz(m) * 2 ** ((c + 14 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6)) * np.clip(t / 0.6, 0, 1)) / 1200)
        y = y + partials(f0, form(ks * hz(m)) * ks**-0.5, rng.uniform(0, 6))
    return v * 0.16 * y * env(n, 0.28, 0.5)


def spark(m, sec, v, rng):  # one lamp coming on
    f = hz(m)
    t = T(0.5)
    y = np.sin(2 * np.pi * f * t + 1.1 * v * np.exp(-t / 0.05) * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t / 0.13)
    return v * 0.6 * y * np.minimum(1, t * 700)


# ---- the toy box
def toy(m, sec, v, rng):  # toy piano: a wooden hammer on a steel rod, in a tin case
    f = hz(m)
    d = 0.42 * (64 / m) ** 1.2
    y = modes(
        1.5,
        [
            (f, 1, d),
            (f * 1.0025, 0.45, d * 0.9),
            (f * 2.01, 0.16, d * 0.5),
            (f * 3.02, 0.10, d * 0.3),
            (f * 6.27, 0.20 * v, 0.05),
            (f * 9.4, 0.06 * v, 0.02),
        ],
    )
    k = 900
    y[:k] += 0.22 * v * modes(k / SR + 0.001, [(410, 1, 0.008), (1250, 0.5, 0.003)])[:k]
    return v * 0.7 * biquad(note_off(y, max(sec, 0.1), 0.09), 'lp', 5200)


def xylo(m, sec, v, rng):
    f = hz(m)
    y = modes(0.6, [(f, 1, 0.13), (f * 3.0, 0.32 * v, 0.035), (f * 6.1, 0.10 * v, 0.012), (520, 0.22, 0.006)])
    return v * 0.8 * biquad(y, 'lp', 5600)


def kazoo(m, sec, v, rng, slide=0, end=0):  # a child humming into paper and comb; end: where the breath takes the pitch when it gives out
    n = int((sec + 0.04) * SR)
    t = np.arange(n) / SR
    s = (
        glide(n, slide - 0.5, 0.05)
        + 0.16 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - 0.15) / 0.2, 0, 1)
        + end * np.clip((t - sec * 0.45) / (sec * 0.55), 0, 1) ** 1.5
        + 0.12 * np.sin(2 * np.pi * 0.9 * t + rng.uniform(0, 6))
    )
    p = 2 * np.pi * np.cumsum(hz(m) * 2 ** (s / 12)) / SR
    x = np.tanh(2.2 * np.sin(p) + 0.5) + 0.5 * np.sign(np.sin(p)) * (np.abs(np.sin(p)) > 0.8) + 0.06 * rng.standard_normal(n)
    return v * 0.5 * (1.1 * biquad(x, 'bp', 760, 1.6) + 0.8 * biquad(x, 'bp', 1500, 2.2) + 0.22 * biquad(x, 'bp', 2600, 2.5)) * env(n, 0.02, 0.05)


def melodica(m, sec, v, rng, end=0, slide=0):  # one reed and a small pair of lungs
    n = int((sec + 0.05) * SR)
    t = np.arange(n) / SR
    ks = np.arange(1, 22)
    fr = ks * hz(m)
    A = ks**-0.9 * (1 + 1.2 * np.exp(-(((np.log2(fr / 1400)) / 0.6) ** 2))) * np.exp(-fr / 3600)
    s = end * np.clip((t - sec * 0.4) / (sec * 0.6), 0, 1) ** 1.6 + glide(n, slide, 0.06)
    y = partials(hz(m) * 2 ** (s / 12), A) + 0.5 * partials(hz(m) * 2 ** ((s + 0.05) / 12), A, 1.3)
    k = min(n, 500)
    y = (
        v
        * 0.26
        * y
        * env(n, 0.016, 0.05)
        * (1 + 0.10 * np.sin(2 * np.pi * 4.4 * t))
        * (1 - 0.5 * np.clip((t - sec * 0.4) / (sec * 0.6), 0, 1) * (1 if end else 0))
    )
    y[:k] += v * 0.05 * rng.standard_normal(k) * np.linspace(1, 0, k) ** 2
    return y


def uke(m, sec, v, rng):
    return v * note_off(eq(string(hz(m), min(sec + 0.3, 1.6), rng, 1.05, 0.42, 0.28, 0.72), ('hp', 170), ('pk', 430, 1, 4), ('pk', 1100, 1, 2)), sec, 0.05)


def band_(m, sec, v, rng):  # a rubber band round a shoe box: the bass
    x = string(hz(m), 0.9, rng, 0.6, 0.6, 0.3, 0.85)
    n = len(x)
    t = np.arange(n) / SR
    x = bend(x, 1.1 * np.exp(-t / 0.06) - 0.25 * np.exp(-t / 0.3))
    return v * note_off(biquad(x, 'lp', 1300) + 0.35 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t / 0.22), sec, 0.05)


# ---- the city, with the power out
def glowbass(m, sec, v, rng, cut=300, open_=1.0, sub=0.7):
    """A round synthesiser note: saw and square under one filter that opens a little as the note begins."""
    n = int((sec + 0.05) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    x = 0.6 * saws(f, sec + 0.05, (-4, 5), rng)[:n] + 0.35 * np.sign(np.sin(2 * np.pi * f * t))
    y = np.tanh(1.3 * morph(x, cut * (1 + open_ * np.exp(-t / 0.09)), 1.0))
    return v * (0.75 * y + sub * 0.5 * np.sin(2 * np.pi * f * t)) * env(n, 0.006, 0.04)


def neonlead(m, sec, v, rng, slide=0, vib=0.18):
    """A lead that glides like a sign being bent out of glass."""
    n = int((sec + 0.12) * SR)
    t = np.arange(n) / SR
    s = glide(n, slide, 0.11) + vibrato(n, vib, 5.2, 0.28)
    y = 0
    for c in (-7, 0, 8):
        p = np.cumsum(hz(m) * 2 ** ((s + c / 100) / 12)) / SR + rng.uniform()
        y = y + 2 * (p % 1) - 1
    square = np.sign(np.sin(2 * np.pi * np.cumsum(hz(m) * 2 ** (s / 12)) / SR))
    y = morph(y / 3 + 0.25 * square, 650 + 1900 * v * (0.45 + 0.55 * np.exp(-t / 0.35)), 0.9)
    return v * 0.75 * y * env(n, 0.012, 0.11)


def shutter(m, sec, v, rng, lo=320, hi=2300, opens=0.09, closes=0.5):
    """A block of saws behind a filter that opens like a shutter and sinks half way down again."""
    n = int((sec + 0.1) * SR)
    t = np.arange(n) / SR
    x = saws(hz(m), sec + 0.1, (-11, -4, 3, 12), rng)[:n]
    gate_ = np.minimum(1, t / opens) * (0.45 + 0.55 * np.exp(-np.maximum(0, t - opens) / closes))
    return v * 0.6 * morph(x, lo * (hi / lo) ** (gate_ * (0.55 + 0.45 * v)), 0.8) * env(n, 0.012, 0.09)


def hum(m, sec, v, rng):
    """A transformer behind a wall."""
    t = T(sec)
    f = hz(m)
    y = sum(g * np.sin(2 * np.pi * f * k * t + k) for k, g in ((1, 0.5), (2, 1.0), (3, 0.25), (4, 0.4), (6, 0.15)))
    return v * 0.4 * y * env(len(t), 0.4, 0.4) * (1 + 0.1 * np.sin(2 * np.pi * 0.7 * t))


def surge(sec, v, rng):
    """Current climbing back up the wires: noise and a rising note, gone the moment it arrives."""
    n = int(sec * SR)
    u = np.arange(n) / n
    air = morph(rng.standard_normal(n), 350 * 14**u, 2.2)
    note_ = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (2 * u**1.5)) / SR)
    return v * (0.5 * air + 0.3 * np.tanh(2 * note_)) * u**2.2 * np.clip((1 - u) * n / 400, 0, 1)


# ---- the book
def hurdy(m, sec, v, rng, slide=0, vib=0.0, turn=2.0):
    """A wheel turned against a string: it never quite stops, and it breathes with the hand on the crank. turn: how often a second."""
    n = int((sec + 0.05) * SR)
    t = np.arange(n) / SR
    hand = np.cos(2 * np.pi * turn * t)
    p = np.cumsum(hz(m) * 2 ** ((glide(n, slide, 0.05) + vibrato(n, vib, 5.5, 0.2) + 0.04 * hand) / 12)) / SR + rng.uniform()
    x = 2 * (p % 1) - 1 + 0.5 * (2 * ((2 * p + 0.3) % 1) - 1) + 0.12 * rng.standard_normal(n)
    y = eq(x, ('hp', 180), ('pk', 620, 1.4, 6), ('pk', 1500, 1.2, 5), ('lp', 3600))
    return v * 0.42 * y * (1 + 0.12 * hand) * env(n, 0.025, 0.04)


def dog(m, sec, v, rng):
    """The little bridge that buzzes when the crank is jerked. Players call it the dog."""
    n = int(sec * SR)
    t = np.arange(n) / SR
    f = hz(m)
    y = np.maximum(0, np.sin(2 * np.pi * f * t)) ** 6 * (1 + 0.6 * rng.standard_normal(n))
    return v * eq(y, ('hp', 500), ('pk', 1700, 1.2, 8), ('lp', 4200)) * env(n, 0.004, 0.05) * np.exp(-t / (0.6 * sec))


def shawm(m, sec, v, rng, slide=0, vib=0.14):
    """A loud ancestor of the oboe: hardly any fundamental, a great deal of nose."""
    n = int((sec + 0.04) * SR)
    t = np.arange(n) / SR
    ks = np.arange(1, 24)
    fr = ks * hz(m)
    A = (0.35 * np.exp(-(((ks - 1) / 1.2) ** 2)) + np.exp(-((np.log2(fr / 1250) / 0.55) ** 2)) + 0.55 * np.exp(-((np.log2(fr / 2700) / 0.35) ** 2))) * ks**-0.25
    s = glide(n, slide - 0.35, 0.045) + vibrato(n, vib, 5.9, 0.16)
    y = partials(hz(m) * 2 ** (s / 12), A * np.exp(-fr / 5200), rng.uniform(0, 6))
    k = min(n, 500)
    y = v * 0.2 * y * env(n, 0.012, 0.035) * (1 + 0.25 * np.exp(-t / 0.05))
    y[:k] += v * 0.05 * biquad(rng.standard_normal(k), 'bp', 1800, 1.0) * np.linspace(1, 0, k)
    return y


def psaltery(m, sec, v, rng):
    """Two wire strings on a wooden box, played with a quill."""
    a = string(hz(m), 2.2, rng, 2.6, 0.1, 0.09, 0.15)
    b = string(hz(m + 0.06), 2.2, rng, 2.4, 0.1, 0.11, 0.15)
    n = min(len(a), len(b))
    return v * 0.7 * eq(a[:n] + 0.8 * b[:n], ('hp', 240), ('pk', 1100, 0.9, 3), ('hs', 4500, 0.7, -5))


def bell(m, sec, v, rng):
    """A tower bell, small and a good way off. Its third is minor, like every church bell's."""
    f = hz(m)
    parts = ((0.5, 0.45, 2.6), (1, 0.8, 1.9), (1.19, 0.6, 1.3), (1.5, 0.3, 0.9), (2, 1.0, 1.1), (2.66, 0.25, 0.5), (3.01, 0.35, 0.45), (4.16, 0.2, 0.25))
    return v * 0.4 * modes(3.6, [(f * r, g, d) for r, g, d in parts])


MAN = {'a': (700, 1120, 2550), 'o': (470, 800, 2450), 'u': (320, 760, 2300), 'e': (480, 1750, 2500)}


def monks(m, sec, v, rng, vowel='o', to=None):
    """Five men in a stone room who begin almost together."""
    n = int((sec + 0.35) * SR)
    t = np.arange(n) / SR
    ks = np.arange(1, 26)
    mouth = lambda w, f: sum(g * np.exp(-((np.log2(f / c) / q) ** 2)) for c, q, g in zip(MAN[w], (0.42, 0.34, 0.25), (1.0, 0.5, 0.16))) + 0.008
    y = np.zeros(n)
    for k in range(5):
        late = int(rng.uniform(0, 0.05) * SR)
        drift = (
            rng.uniform(-0.09, 0.09)
            + 0.05 * np.sin(2 * np.pi * rng.uniform(0.3, 0.8) * t + k)
            + 0.10 * np.sin(2 * np.pi * rng.uniform(4.4, 5.4) * t + 2 * k) * np.clip((t - 0.4) / 0.6, 0, 1)
        )
        f0 = hz(m) * 2 ** ((drift - 0.8 * np.exp(-t / 0.05)) / 12)
        a = partials(f0, mouth(vowel, ks * hz(m)) * ks**-0.45, k)
        if to:
            w = np.clip(t / max(sec * 0.8, 0.1), 0, 1)
            a = a * (1 - w) + w * partials(f0, mouth(to, ks * hz(m)) * ks**-0.45, k)
        y[late:] += a[: n - late]
    return v * 0.13 * y * env(n, 0.09, 0.3)


# ---- the quiet planet
def bottleneck(m, sec, v, rng, slide=0, vib=0.22, to=()):
    """Slide guitar: a glass tube on a steel string. Nothing is hit exactly, everything is arrived at.
    to: ((seconds, semitones above m), ...) - the tube moves on and the string rings on, without another pluck."""
    n0 = min(sec + 0.7, 9)
    x = string(hz(m), n0, rng, 11, 0.2, 0.18, 0.4)
    n = len(x)
    t = np.arange(n) / SR
    # a small amplifier, turned up: what fades is lifted, so that a long note stays a voice
    level = np.sqrt(biquad(x * x, 'lp', 6, 0.5).clip(1e-9))
    x = x / (level / level.max() + 0.03) ** 0.55
    s = glide(n, slide, 0.13)
    begun, was = 0.0, 0.0
    shake = np.zeros(n)
    for t1, high in (*to, (99, 0)):
        end = min(n, int(t1 * SR))
        k = np.arange(end - int(begun * SR))
        shake[int(begun * SR) : end] = np.sin(2 * np.pi * 4.6 * k / SR) * np.clip((k / SR - 0.35) / 0.5, 0, 1)
        if end >= n:
            break
        s = s + (high - was) / (1 + np.exp(-(t - t1 + 0.03) / (0.022 + 0.004 * abs(high - was))))
        begun, was = t1, high
    s = s + vib * shake
    x = bend(x, s)
    travel = np.abs(np.gradient(s)) * SR
    air = biquad(rng.standard_normal(n), 'bp', 1900, 1.2) * np.minimum(1, travel / 40) * 0.035
    x = np.tanh(1.6 * eq(x, ('hp', 110), ('pk', 800, 0.8, 4), ('lp', 3000))) + air
    return v * 0.75 * note_off(x, sec, 0.2)


def deep(m, sec, v, rng):
    """The lowest thing on the planet, and the softest."""
    n = int((sec + 0.2) * SR)
    t = np.arange(n) / SR
    f = hz(m) * 2 ** (-0.5 * np.exp(-t / 0.03) / 12)
    y = partials(f, [1, 0.34, 0.16, 0.07, 0.03])
    return v * 0.8 * np.tanh(1.2 * y) * env(n, 0.018, 0.2) * (0.55 + 0.45 * np.exp(-t / 0.8))


def bowl(m, sec, v, rng):
    """A bronze bowl, rubbed until it answers."""
    f = hz(m)
    t = T(sec + 1.5)
    y = sum(g * np.sin(2 * np.pi * f * k * (1 + e) * t + rng.uniform(0, 6)) for k, g in ((1, 1.0), (2.72, 0.3), (5.1, 0.08)) for e in (-0.0007, 0.0008))
    return v * 0.35 * y * env(len(t), min(1.2, sec * 0.5), 1.5)


# ---- the comic
def section(m, sec, v, rng, fall=0, slide=0, vib=0.0, men=3, bright=0.7):
    """Brass: men players a hair apart. The harder they blow the brighter it gets. fall: how many semitones they tumble at the end."""
    n = int((sec + 0.05) * SR)
    t = np.arange(n) / SR
    u = np.minimum(1, t / max(sec, 0.02))
    ks = np.arange(1, 22)
    f = hz(m)
    y = np.zeros(n)
    dull = ks**-2.3
    sharp = ks**-0.95 * (1 + 0.9 * np.exp(-(((ks * f - 1300) / 800) ** 2))) * np.exp(-ks * f / 5200)
    for k in range(men):
        late = int(rng.uniform(0, 0.012) * SR)
        blow = np.minimum(1, t * 70) * (0.7 + 0.3 * np.exp(-t / 0.06)) * (1 - 0.25 * u) * bright * (0.6 + 0.4 * v)
        s = glide(n, slide - 0.5, 0.045) - fall * np.clip((u - 0.4) / 0.6, 0, 1) ** 1.5 + vibrato(n, vib, 5.6, 0.2) + rng.uniform(-0.06, 0.06)
        f0 = f * 2 ** (s / 12)
        ph = rng.uniform(0, 6)
        a = (1 - blow) * 0.55 * partials(f0, dull, ph) + blow * partials(f0, sharp, ph)
        y[late:] += a[: n - late]
    k = min(n, 600)
    y[:k] += 0.25 * biquad(rng.standard_normal(k), 'bp', 1500, 1.0) * np.linspace(1, 0, k)
    return v * 0.36 * y / men**0.7 * env(n, 0.008, 0.04) * (1 - 0.5 * np.clip((u - 0.5) / 0.5, 0, 1) * (1 if fall else 0))


def organ(m, sec, v, rng, fast=True):
    """Drawbars through a spinning horn."""
    n = int((sec + 0.03) * SR)
    t = np.arange(n) / SR
    spin = 6.7 if fast else 0.9
    f0 = hz(m) * 2 ** (0.10 * np.sin(2 * np.pi * spin * t + rng.uniform(0, 0.6)) / 12)
    p = 2 * np.pi * np.cumsum(f0) / SR
    y = sum(g * np.sin(k * p + k) for k, g in ((0.5, 0.6), (1, 1.0), (1.5, 0.55), (2, 0.7), (3, 0.3), (4, 0.35), (6, 0.12), (8, 0.16)))
    k = min(n, 260)
    y[:k] += 1.2 * rng.standard_normal(k) * np.linspace(1, 0, k) ** 2
    return v * 0.2 * np.tanh(0.8 * y) * (1 + 0.18 * np.sin(2 * np.pi * spin * t)) * env(n, 0.003, 0.02) * 1.6


# ---- the gallery at night
def humming(m, sec, v, rng, slide=0):
    """The night guard, with his mouth closed. He does not know that he is doing it."""
    n = int((sec + 0.12) * SR)
    t = np.arange(n) / SR
    ks = np.arange(1, 16)
    f = ks * hz(m)
    shape = (np.exp(-((np.log2(f / 260) / 0.7) ** 2)) + 0.10 * np.exp(-((np.log2(f / 1050) / 0.4) ** 2)) + 0.004) * ks**-0.3
    s = glide(n, slide - 0.7, 0.09) + vibrato(n, 0.16, 5.0, 0.35) + 0.05 * np.sin(2 * np.pi * 0.9 * t + rng.uniform(0, 6))
    y = partials(hz(m) * 2 ** (s / 12), shape, rng.uniform(0, 6))
    nose = biquad(rng.standard_normal(n), 'bp', 500, 1.0) * 0.05
    return v * 0.5 * (y + nose) * env(n, 0.06, 0.11)


def piano(m, sec, v, rng):
    """An upright in another room: stiff strings in pairs, a felt hammer, two ways of dying away."""
    f = hz(m)
    n = int(min(sec + 0.5, 6) * SR)
    t = np.arange(n) / SR
    stiff = 0.00035 * (1 + (m - 50) / 40 if m > 50 else 1)
    y = np.zeros(n)
    for k in range(1, 19):
        fk = f * k * np.sqrt(1 + stiff * k * k)
        if fk > 7000:
            break
        g = abs(np.sin(np.pi * k * 0.125)) * k ** (-0.9 - 0.9 * (1 - v)) + 0.01 / k
        d = 2.6 * (60 / m) ** 1.5 / (1 + 0.28 * k)
        for e in (-0.00016, 0.00021):
            y += 0.5 * g * np.sin(2 * np.pi * fk * (1 + e) * t + 0.3 * k) * (0.65 * np.exp(-t / (0.35 * d)) + 0.35 * np.exp(-t / d))
    k = 1100
    y[:k] += 0.10 * v * modes(k / SR + 0.001, [(180, 1, 0.012), (410, 0.7, 0.007), (930, 0.3, 0.004)])[:k]
    return v * 0.55 * note_off(y, sec, 0.12) * np.minimum(1, t * 900)


# ---- machines
def saws(f, sec, cents=(0,), rng=None):
    t = T(sec)
    return sum(2 * ((t * f * 2 ** (c / 1200) + (rng.uniform() if rng is not None else 0)) % 1) - 1 for c in cents) / len(cents)


def reese(m, sec, v, rng, lo=180, hi=900, rate=0.7, sub=0.8):
    f = hz(m)
    t = T(sec + 0.02)
    x = saws(f, sec + 0.02, (-13, 0, 14), rng)
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * rate * t + rng.uniform(0, 0.6))
    y = np.tanh(2.2 * morph(x, lo * (hi / lo) ** lfo, 1.1))
    return v * env(len(t), 0.006, 0.02) * (0.62 * biquad(y, 'hp', 85) + sub * np.sin(2 * np.pi * f * t) * 0.75)


def ebm(m, sec, v, rng, hi=1500):  # sequenced bass: two operators and a snapping filter
    f = hz(m)
    t = T(sec + 0.03)
    x = 0.6 * saws(f, sec + 0.03, (-5, 5), rng) + 0.5 * np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t / 0.06) * np.sin(2 * np.pi * 2 * f * t))
    y = np.tanh(1.9 * morph(x, 140 + hi * v * np.exp(-t / 0.055), 1.6))
    return v * env(len(t), 0.002, 0.02) * (0.8 * y + 0.45 * np.sin(2 * np.pi * f * t))


def blade(m, sec, v, rng, slide=0, vib=0.12):  # torn saw lead
    t = T(sec + 0.06)
    n = len(t)
    s = glide(n, slide, 0.06) + vibrato(n, vib, 5.8, 0.2)
    f = hz(m)
    y = 0
    for c in (-9, -3, 4, 11):
        p = np.cumsum(f * 2 ** ((s + c / 100) / 12)) / SR + rng.uniform()
        y = y + 2 * (p % 1) - 1
    y = np.tanh(1.5 * morph(y / 3, 700 + 5200 * np.exp(-t / 0.3) * v + 900, 0.9))
    return v * 0.7 * eq(y, ('hp', 150), ('pk', 1700, 1, 4), ('lp', 7000)) * env(n, 0.006, 0.06)


def pipe(m, sec, v, rng, d=1.0):  # a steel tube hung on a chain
    f = hz(m)
    r = [1, 2.0, 2.76, 5.40, 8.93, 13.3]
    g = [0.9, 0.35, 0.55, 0.4 * v, 0.3 * v, 0.16 * v]
    y = modes(1.9, [(f * k * (1 + e), a, d * 0.75 / k**0.8) for k, a in zip(r, g) for e in (-0.0009, 0.0012)])
    y[:300] += rng.standard_normal(300) * np.linspace(1, 0, 300) ** 2 * 0.5 * v
    return v * y * 0.5


def horn(m, sec, v, rng):  # a crane sounding across the yard
    n = int((sec + 0.1) * SR)
    t = np.arange(n) / SR
    s = glide(n, -0.6, 0.2)
    ks = np.arange(1, 26)
    A = ks**-0.6 * np.exp(-ks * hz(m) / 2300)
    y = partials(hz(m) * 2 ** (s / 12), A) + 0.8 * partials(hz(m) * 2 ** ((s + 0.09) / 12), A, 1.0)
    return v * 0.28 * np.tanh(0.8 * y) * env(n, 0.12, 0.18)


# ---- drums. Each keeps a few variants so that no two hits are the same
def drum(name, make, v, rng, n=4):
    k = int(rng.integers(n))

    def one():
        y = make(np.random.default_rng(sum(map(ord, name)) * 100 + k))
        return y / np.abs(y).max()

    return v * cached((name, k), one)


def fall(sec, f0, f1, k, d):
    t = T(sec)
    return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / k)) / SR) * np.exp(-t / d)


def hiss(r, sec, d, kind='hp', f=5000, q=0.7):
    t = T(sec)
    return biquad(r.standard_normal(len(t)), kind, f, q) * np.exp(-t / d)


def pad(*xs):
    n = max(map(len, xs))
    return sum(np.pad(x, (0, n - len(x))) for x in xs)


def gate(r, sec, f):
    """A big room that is cut off before it has finished."""
    t = T(sec + 0.02)
    return biquad(r.standard_normal(len(t)), 'bp', f, 0.5) * (0.6 + 0.4 * np.exp(-t / 0.05)) * np.clip((sec - t) / 0.02, 0, 1)


METAL = [205, 304, 369, 522, 540, 800]


def tin(sec, d, r, f=1.0):
    t = T(sec)
    return biquad(biquad(sum(np.sign(np.sin(2 * np.pi * k * f * 1.62 * t + r.uniform(0, 6))) for k in METAL), 'hp', 6500), 'hp', 6500) * np.exp(-t / d)


def _bar(f, d, r):
    return modes(0.4, [(f * k * r.uniform(0.995, 1.005), g, d / k**0.6) for k, g in ((1, 1), (2.76, 0.6), (5.4, 0.35), (8.9, 0.15))])


DRUMS = {
    # a kit in a hall whose doors are slammed after every beat
    'bigkick': lambda r: pad(np.tanh(1.8 * fall(0.42, 150, 49, 0.024, 0.13)), 0.3 * hiss(r, 0.03, 0.005, 'bp', 2200), 0.10 * gate(r, 0.16, 400)),
    'gated': lambda r: pad(0.9 * modes(0.24, [(178, 1, 0.06), (296, 0.6, 0.035)]), 1.2 * hiss(r, 0.2, 0.05, 'bp', 2600, 0.5), 0.55 * gate(r, 0.24, 1500)),
    'simlo': lambda r: pad(fall(0.55, 210, 74, 0.10, 0.17), 0.18 * gate(r, 0.2, 700)),
    'simhi': lambda r: pad(fall(0.45, 330, 122, 0.08, 0.14), 0.18 * gate(r, 0.18, 900)),
    'tube': lambda r: pad(0.5 * hum(45, 0.09, 1.0, r), 0.35 * modes(0.2, [(1318.5, 1, 0.03), (2637, 0.4, 0.02)]), 0.25 * hiss(r, 0.03, 0.006, 'bp', 1800)),
    # a hoop with a skin on it, and little discs in the hoop
    'frame': lambda r: pad(
        fall(0.55, 128, 88, 0.03, 0.17),
        0.4 * modes(0.3, [(88 * k, g, 0.05) for k, g in ((1.59, 1), (2.3, 0.7), (3.4, 0.5))]),
        0.35 * hiss(r, 0.05, 0.010, 'bp', 900),
    ),
    'edge': lambda r: pad(modes(0.16, [(392, 1, 0.022), (640, 0.7, 0.014), (1010, 0.4, 0.008)]), 0.5 * hiss(r, 0.04, 0.007, 'bp', 2100)),
    'jing': lambda r: pad(0.5 * tin(0.22, 0.05, r, 1.1), 0.4 * modes(0.25, [(3380, 1, 0.05), (4120, 0.8, 0.04), (5260, 0.5, 0.03)])),
    'handbell': lambda r: modes(1.6, [(587.3, 0.5, 0.5), (1174.7, 1, 0.45), (1409, 0.5, 0.3), (1762, 0.35, 0.22), (2950, 0.25, 0.1)]),
    # sand, blown and stepped on
    'sand': lambda r: hiss(r, 0.5, 0.5, 'bp', 2600, 0.6) * np.sin(np.pi * np.linspace(0, 1, int(0.5 * SR))) ** 2,
    'dune': lambda r: pad(fall(0.9, 74, 48, 0.05, 0.26), 0.2 * hiss(r, 0.12, 0.03, 'bp', 300)),
    'knock': lambda r: pad(_bar(1180, 0.018, r), 0.7 * modes(0.12, [(370, 1, 0.016)])),
    'bongohi': lambda r: pad(
        fall(0.22, 455, 402, 0.012, 0.045), 0.35 * modes(0.12, [(402 * 1.6, 1, 0.02), (402 * 2.3, 0.6, 0.012)]), 0.4 * hiss(r, 0.03, 0.005, 'bp', 2400)
    ),
    'bongolo': lambda r: pad(
        fall(0.28, 300, 262, 0.014, 0.065), 0.35 * modes(0.14, [(262 * 1.6, 1, 0.03), (262 * 2.3, 0.6, 0.018)]), 0.3 * hiss(r, 0.03, 0.006, 'bp', 1700)
    ),
    'slap': lambda r: pad(0.6 * fall(0.1, 520, 430, 0.008, 0.02), 1.0 * hiss(r, 0.05, 0.010, 'bp', 2700, 0.8)),
    'choke': lambda r: pad(0.7 * tin(0.3, 0.3, r, 0.9), hiss(r, 0.3, 0.25, 'hp', 3500), 0.5 * hiss(r, 0.3, 0.12, 'bp', 2500))
    * np.clip((0.17 - T(0.3)) / 0.03, 0, 1),
    # leather on parquet: a heel, and then the rest of the shoe
    'heel': lambda r: pad(
        modes(0.2, [(148, 1, 0.022), (233, 0.7, 0.016), (512, 0.35, 0.008), (1240, 0.12, 0.003)]),
        0.14 * hiss(r, 0.03, 0.005, 'bp', 1300),
        np.pad(0.22 * hiss(r, 0.06, 0.016, 'bp', 700), (int(0.075 * SR), 0)),
    ),
    'board': lambda r: sum(
        np.pad(modes(0.1, [(310, 1, 0.018), (690, 0.5, 0.01)]) * g, (int(k * SR), int((0.5 - k) * SR)))[: int(0.6 * SR)]
        for k, g in zip(np.cumsum(r.uniform(0.012, 0.03, 16)), np.sin(np.linspace(0.3, 3, 16)))
    ),
    'tick': lambda r: pad(modes(0.12, [(1900, 1, 0.005), (3300, 0.5, 0.003), (620, 0.5, 0.010)])),
    'tock': lambda r: pad(modes(0.12, [(1500, 1, 0.006), (2700, 0.5, 0.003), (520, 0.6, 0.012)])),
    'keys': lambda r: sum(
        np.pad(modes(0.3, [(r.uniform(2300, 4200), 1, 0.06), (r.uniform(4300, 6000), 0.5, 0.03)]) * r.uniform(0.3, 1), (int(k * SR), int((0.6 - k) * SR)))[
            : int(0.8 * SR)
        ]
        for k in np.sort(r.uniform(0, 0.45, 9))
    ),
    'door': lambda r: pad(
        fall(0.6, 92, 58, 0.04, 0.14), 0.3 * hiss(r, 0.2, 0.05, 'bp', 330), np.pad(0.12 * modes(0.2, [(820, 1, 0.012)]), (int(0.03 * SR), 0))
    ),
    'kick': lambda r: pad(fall(0.35, 135, 52, 0.018, 0.10), 0.35 * hiss(r, 0.02, 0.004, 'bp', 2600)),
    'boom': lambda r: pad(np.tanh(2.2 * fall(0.42, 190, 47, 0.022, 0.15)), 0.5 * hiss(r, 0.02, 0.003, 'bp', 3200)),  # machine kick
    'snare': lambda r: pad(
        0.7 * modes(0.2, [(186, 1, 0.045), (331, 0.7, 0.03), (512, 0.4, 0.02)]),
        1.5 * hiss(r, 0.3, 0.062, 'bp', 3400, 0.5),
        0.5 * hiss(r, 0.1, 0.012),
    ),
    'crack': lambda r: pad(
        0.8 * fall(0.2, 290, 196, 0.012, 0.05), 1.6 * hiss(r, 0.3, 0.05, 'bp', 4200, 0.45), 0.8 * hiss(r, 0.1, 0.009)
    ),  # drum and bass snare
    'rim': lambda r: pad(_bar(1650, 0.012, r), 0.5 * modes(0.1, [(480, 1, 0.012)]), 0.3 * hiss(r, 0.02, 0.003)),
    'hat': lambda r: pad(tin(0.08, 0.017, r), 0.5 * hiss(r, 0.08, 0.013, 'hp', 8000)),
    'open': lambda r: pad(tin(0.45, 0.12, r), 0.6 * hiss(r, 0.45, 0.1, 'hp', 7500)),
    'ride': lambda r: pad(
        0.5 * modes(0.9, [(f * r.uniform(0.99, 1.01), g, 0.25) for f, g in ((3150, 1), (4270, 0.8), (5230, 0.7), (6870, 0.5), (8810, 0.4))]),
        0.5 * hiss(r, 0.9, 0.16, 'hp', 6000),
        0.3 * tin(0.9, 0.22, r, 1.2),
    ),
    'crash': lambda r: pad(0.7 * tin(1.8, 0.5, r, 0.9), hiss(r, 1.8, 0.42, 'hp', 3500), 0.5 * hiss(r, 1.8, 0.2, 'bp', 2500)),
    'tomlo': lambda r: pad(fall(0.5, 118, 82, 0.04, 0.15), 0.22 * hiss(r, 0.05, 0.01, 'bp', 1800)),
    'tomhi': lambda r: pad(fall(0.4, 178, 128, 0.035, 0.12), 0.22 * hiss(r, 0.05, 0.01, 'bp', 2100)),
    'clap': lambda r: pad(
        *[np.pad(hiss(r, 0.22, 0.008 if i < 3 else 0.055, 'bp', 1500, 0.8), (int(k * SR), 0)) for i, k in enumerate((0, 0.011, 0.021, 0.031))]
    ),
    'brush': lambda r: pad(hiss(r, 0.25, 0.045, 'bp', 3600, 0.5), 0.25 * modes(0.1, [(196, 1, 0.03), (340, 0.5, 0.02)])),
    'odaiko': lambda r: pad(
        1.1 * fall(1.4, 88, 63, 0.05, 0.34),
        0.5 * modes(0.8, [(63 * k, g, 0.16 / k**0.5) for k, g in ((1.59, 0.8), (2.14, 0.6), (2.3, 0.5), (2.92, 0.4), (3.6, 0.3))]),
        0.35 * hiss(r, 0.06, 0.012, 'bp', 700, 0.8),
    ),
    'nagado': lambda r: pad(
        fall(0.6, 168, 122, 0.03, 0.13),
        0.45 * modes(0.4, [(122 * k, g, 0.06) for k, g in ((1.59, 0.9), (2.14, 0.7), (2.65, 0.5), (3.5, 0.4))]),
        0.4 * hiss(r, 0.04, 0.008, 'bp', 1300),
    ),
    'shime': lambda r: pad(modes(0.25, [(412, 1, 0.034), (655, 0.8, 0.026), (881, 0.6, 0.02), (1210, 0.5, 0.014)]), 0.5 * hiss(r, 0.05, 0.008, 'bp', 2700)),
    'ka': lambda r: pad(_bar(980, 0.016, r), 0.4 * _bar(1430, 0.01, r)),
    'kane': lambda r: modes(0.6, [(2610, 1, 0.09), (2630, 0.6, 0.09), (4180, 0.7, 0.06), (6350, 0.5, 0.04), (9100, 0.3, 0.02)]),
    'kanedead': lambda r: modes(0.1, [(2610, 1, 0.012), (4180, 0.7, 0.01), (6350, 0.4, 0.008)]),
    'anvil': lambda r: pad(
        modes(
            1.0,
            [
                (f * r.uniform(0.995, 1.005), g, d)
                for f, g, d in (
                    (741, 0.5, 0.1),
                    (1493, 0.9, 0.22),
                    (2310, 0.8, 0.17),
                    (3172, 0.7, 0.13),
                    (4630, 0.5, 0.09),
                    (6890, 0.3, 0.05),
                )
            ],
        ),
        0.6 * hiss(r, 0.02, 0.003),
    ),
    'plate': lambda r: pad(
        modes(
            0.7,
            [(f * r.uniform(0.98, 1.02), g, 0.07) for f, g in ((163, 1), (297, 0.9), (433, 0.7), (611, 0.8), (866, 0.6), (1240, 0.5), (1790, 0.4))],
        ),
        0.9 * hiss(r, 0.25, 0.045, 'bp', 2300, 0.5),
    ),
    'steam': lambda r: hiss(r, 0.3, 0.06, 'bp', 6500, 0.6) * np.minimum(1, T(0.3) * 60),
    'page': lambda r: biquad(r.standard_normal(int(0.4 * SR)), 'bp', 2600, 0.6) * np.sin(np.pi * np.linspace(0, 1, int(0.4 * SR)) ** 0.7) ** 2,
    'tamb': lambda r: pad(0.6 * tin(0.16, 0.035, r, 1.35), 0.5 * hiss(r, 0.16, 0.03, 'bp', 7200, 0.9), 0.3 * hiss(r, 0.05, 0.006, 'bp', 3000)),
    'palms': lambda r: pad(*[np.pad(hiss(r, 0.12, 0.014, 'bp', q, 1.1), (int(k * SR), 0)) for k, q in ((0, 1150), (0.007, 1500), (0.016, 980))]),
    'shoebox': lambda r: pad(fall(0.25, 150, 96, 0.02, 0.05), 0.4 * hiss(r, 0.08, 0.016, 'bp', 520, 0.8)),
    'lid': lambda r: pad(0.5 * modes(0.12, [(230, 1, 0.018), (560, 0.7, 0.010)]), 0.6 * hiss(r, 0.08, 0.014, 'bp', 1900, 0.7)),
    'rice': lambda r: hiss(r, 0.09, 0.02, 'bp', 5200, 0.8) * np.minimum(1, T(0.09) * 120),
    'boing': lambda r: bend(
        modes(0.5, [(196, 1, 0.12), (392, 0.4, 0.08), (588, 0.2, 0.05)]),
        5 * np.exp(-T(0.5) / 0.05) + 1.5 * np.sin(2 * np.pi * 13 * T(0.5)) * np.exp(-T(0.5) / 0.12),
    ),
    'spill': lambda r: sum(
        np.pad(_bar(r.uniform(700, 1900), 0.012, r) * g, (int(k * SR), int((0.8 - k) * SR)))[: int(1.2 * SR)]
        for k, g in zip(np.sort(0.75 * r.random(22) ** 1.4), r.uniform(0.3, 1, 22) * np.linspace(1, 0.3, 22))
    ),
    'cup': lambda r: modes(1.2, [(2349.3, 1, 0.3), (2356, 0.6, 0.3), (6100, 0.5, 0.1), (9400, 0.25, 0.05)]),
}


def hit(name, v, rng):
    return drum(name, DRUMS[name], v, rng)


def pencil(sec, v, rng, fast=0.2):
    """One stroke of a pencil: random heights read at the speed of the hand."""
    n = int(sec * SR)
    hand = np.sin(np.pi * np.linspace(0, 1, n))
    step = hand * fast
    x = np.cumsum(step).astype(int)
    h = rng.uniform(-1, 1, x[-1] + 2)
    y = (h[x + 1] - h[x]) * step
    return v * eq(y, ('lp', 5200), ('pk', 2900, 0.8, 6), ('hp', 300)) * 6


def sweep(sec, v, rng, f=3300):  # a brush going round the snare
    n = int(sec * SR)
    u = np.linspace(0, 1, n)
    return v * biquad(rng.standard_normal(n), 'bp', f, 0.55) * (0.25 + 0.75 * np.sin(np.pi * u) ** 2) * 0.5


# ---- rooms
def hall(seed, t60, top=6000, size=1.0, early=0.5):
    """Stereo impulse response: a few walls, then noise that loses its treble first."""
    r = np.random.default_rng(seed)
    n = int(t60 * 1.3 * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for c in (0, 1):
        for lo, hi, k in ((90, 350, 1.1), (350, 1400, 1.0), (1400, 4200, 0.7), (4200, top * 1.6, 0.42)):
            out[:, c] += (
                sosfilt(butter(2, [lo, min(hi, 20000)], 'bp', fs=SR, output='sos'), r.standard_normal(n))
                * 10 ** (-3 * t / (t60 * k))
                * np.minimum(1, t / (0.012 * size))
            )
        out[:, c] *= 1 / np.sqrt((out[:, c] ** 2).sum())
        for i in range(9):
            out[int(r.uniform(0.004, 0.045) * size * SR), c] += early * r.choice([-1, 1]) * 0.5 / (1 + i * 0.4)
    return out


def spring(seed=0):
    """The tank in a surf amplifier: every echo is a chirp."""
    n = SR * 2
    f = np.fft.rfftfreq(n, 1 / SR)
    out = []
    for tau in (0.0353, 0.0413):
        S = np.zeros(len(f), complex)
        for k in range(1, 26):
            S += (-0.78) ** k * np.exp(-2j * np.pi * k * tau * (f + 1.1 * f**3 / (3 * 3900.0**2)))
        S *= 1 / (1 + (f / 4100) ** 10) * (f / 180) ** 2 / (1 + (f / 180) ** 2)
        x = np.fft.irfft(S, n)
        out.append(x / np.sqrt((x**2).sum()))
    return np.stack(out, 1)


def echo(bpm, beats, back, n=9, cut=2400, wide=0.7):
    """Tape echo in time with the music: each return is a little darker than the last, and comes from the other side."""
    step = int(beats * 60 / bpm * SR)
    out = np.zeros((n * step + SR // 4, 2))
    drop = np.zeros(SR // 4)
    drop[0] = 1.0
    for k in range(1, n + 1):
        drop = biquad(biquad(drop, 'lp', cut, 0.6), 'hp', 140, 0.6)
        side = wide * (1 if k % 2 else -1) / 2
        i = k * step
        m = min(len(drop), len(out) - i)
        out[i : i + m, 0] += back**k * (0.5 + side) * 1.4 * drop[:m]
        out[i : i + m, 1] += back**k * (0.5 - side) * 1.4 * drop[:m]
    return out


def wet(x, ir):
    x = x if x.ndim > 1 else np.stack([x, x], 1)
    return np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)
