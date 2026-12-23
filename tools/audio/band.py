"""The band: every instrument and room used by the music, from arithmetic. No samples.
An instrument is f(midi, seconds, velocity 0..1, rng, ...) -> mono array at 48 kHz, roughly peak 1 at full velocity."""
import numpy as np
from scipy.signal import lfilter, fftconvolve, butter, sosfilt

SR = 48000
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda s: np.arange(int(s * SR)) / SR
_cache = {}

def cached(key, make):
    if key not in _cache: _cache[key] = make()
    return _cache[key]

# ---- small tools
def biquad(x, kind, f, q=.707, db=0):
    w = 2 * np.pi * min(f, SR * .45) / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q); A = 10 ** (db / 40)
    if kind == 'lp': b, a = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]
    elif kind == 'hp': b, a = [(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + al, -2 * c, 1 - al]
    elif kind == 'bp': b, a = [al, 0, -al], [1 + al, -2 * c, 1 - al]
    elif kind == 'pk': b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:
        r = 2 * np.sqrt(A) * al; k = 1 if kind == 'ls' else -1
        b = [A * ((A + 1) - k * (A - 1) * c + r), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r)]
        a = [(A + 1) + k * (A - 1) * c + r, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)

def eq(x, *bands):
    for b in bands: x = biquad(x, *b)
    return x

def env(n, a=.005, r=.03):
    e = np.ones(n); i, j = min(n, int(a * SR)), min(n, int(r * SR))
    if i: e[:i] *= np.linspace(0, 1, i) ** .7
    if j: e[-j:] *= np.linspace(1, 0, j)
    return e

def modes(sec, parts):
    """Struck body: (frequency, level, decay time constant)."""
    t = T(sec); y = np.zeros(len(t))
    for f, g, d in parts:
        if f < SR * .45: k = min(len(t), int(7 * d * SR)); y[:k] += g * np.sin(2 * np.pi * f * t[:k]) * np.exp(-t[:k] / d)
    return y

def bend(x, semis):
    """Replay a note along a pitch curve (semitones, one value per sample)."""
    p = np.concatenate([[0], np.cumsum(2 ** (np.asarray(semis)[:-1] / 12))]); return np.interp(p, np.arange(len(x)), x, right=0)

def glide(n, start, sec=.07): return start * np.clip(1 - np.arange(n) / (sec * SR), 0, 1) ** 1.5
def vibrato(n, depth=.22, rate=5.6, wait=.18): t = np.arange(n) / SR; return depth * np.clip((t - wait) / .25, 0, 1) * np.sin(2 * np.pi * rate * (t - wait))

def morph(x, fc, res=.7, grid=(90, 170, 320, 600, 1100, 2000, 3700, 6800, 12500)):
    """Low-pass with a moving corner: cross-fade between fixed ones."""
    p = np.interp(np.log(np.clip(fc, grid[0], grid[-1])), np.log(grid), np.arange(len(grid))); y = np.zeros(len(x))
    for i, f in enumerate(grid):
        w = np.clip(1 - np.abs(p - i), 0, 1)
        if w.any(): y += w * biquad(x, 'lp', f, res)
    return y

# ---- strings
def string(f, sec, rng, t60=2., damp=.25, pick=.13, soft=.5, snap=0.):
    """Plucked string, period by period. damp: how fast the top goes. soft 0..1: thumb rather than plectrum."""
    n = int(sec * SR); D = SR / f; M = int(D) - 3; fr = D - M - 1
    lag = [np.prod([(fr - j) / (i - j) for j in range(4) if j != i]) for i in range(4)]
    H = np.convolve([damp / 2, 1 - damp, damp / 2], lag) * 10 ** (-3 / (f * t60))
    m = int(D) + 1; e = rng.standard_normal(m); tri = np.minimum(np.arange(m) / (pick * m), (m - np.arange(m)) / ((1 - pick) * m)) - .5
    a = np.exp(-2 * np.pi * (900 + 9000 * (1 - soft) ** 2) / SR); e = lfilter([1 - a], [1, -a], e); e = (1 - soft) * e / (np.abs(e).max() + 1e-9) + (.35 + soft) * tri
    y = np.zeros(n + M + 8); o = M + 8; y[o:o + min(m, n)] += e[:n]; q = max(1, int(pick * D)); y[o + q:o + q + min(m, n - q)] -= .85 * e[:max(0, n - q)]
    for s in range(o + 1, len(y), M):
        k = min(M, len(y) - s)
        for i, h in enumerate(H): y[s:s + k] += h * y[s - M - i:s - M - i + k]
    y = y[o:]; y = y - lfilter([.004], [1, -.996], y)
    return y / (np.abs(y).max() + 1e-9)

def note_off(x, sec, rel=.04):
    n = int(sec * SR)
    if n < len(x): x = x.copy(); k = np.arange(len(x) - n) / SR; x[n:] *= np.exp(-k / rel)
    return x

def box(seed, lo, hi, n, dry=.5, d=(.006, .03)):
    """A wooden body, as an impulse response: a crowd of quick resonances."""
    r = np.random.default_rng(seed); f = np.exp(r.uniform(np.log(lo), np.log(hi), n)); y = modes(.18, [(k, r.uniform(.3, 1) * r.choice([-1, 1]), r.uniform(*d) * (lo / k) ** .35 * 1.6) for k in f])
    y *= (1 - dry) / np.sqrt((y ** 2).sum()); y[0] += dry; return y

def steel(m, sec, v, rng, damp=.16, t60=1.5, pick=.12, soft=.25, slide=0, vib=0, hold=None):  # gypsy guitar
    x = string(hz(m), min(sec + .25, 3), rng, t60 * (60 / max(m, 40)) ** .7, damp + .12 * (1 - v), pick, soft + .3 * (1 - v)) ; n = len(x)
    x[:240] += .25 * v * rng.standard_normal(240) * np.linspace(1, 0, 240) ** 2
    if slide or vib: x = bend(x, glide(n, slide) + (vibrato(n, vib) if vib else 0))
    return v * note_off(x, sec if hold is None else hold, .035)

def upright(m, sec, v, rng):
    def make():
        x = string(hz(m), 1.9, np.random.default_rng(int(m) * 7), 1.7, .55, .22, .9); t = T(1.9)
        x = biquad(x, 'lp', 1500); x += .55 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t / .55) * np.minimum(1, t * 90)
        k = int(.03 * SR); x[:k] += .5 * biquad(np.random.default_rng(3).standard_normal(k), 'lp', 420) * np.linspace(1, 0, k) ** 2 * 3
        return x / np.abs(x).max()
    x = cached(('ub', m), make)[:int((sec + .2) * SR)]; return v * note_off(x, sec, .05)

def twang(m, sec, v, rng, damp=.05, soft=.1, slide=0, vib=0):  # surf guitar: bridge pick-up, no body, valve edge
    x = string(hz(m), min(sec + .3, 3), rng, 2.6, damp, .07, soft); n = len(x)
    if slide or vib: x = bend(x, glide(n, slide, .09) + (vibrato(n, vib, 5.2) if vib else 0))
    c = max(1, int(.11 * SR / hz(m))); x = x - .7 * np.concatenate([np.zeros(c), x[:-c]])
    return v * note_off(np.tanh(1.7 * eq(x, ('hp', 130), ('pk', 2200, .9, 4), ('lp', 5200))), sec, .03)

def archtop(m, sec, v, rng, slide=0, vib=.12):  # menu lead: neck pick-up, thumb and flat pick
    x = string(hz(m), min(sec + .5, 3.2), rng, 3.2, .3, .2, .55); n = len(x); x = bend(x, glide(n, slide, .09) + vibrato(n, vib, 5.1, .22))
    return v * note_off(np.tanh(1.25 * eq(x, ('lp', 2900, .8), ('pk', 700, .8, 3), ('hp', 90))), sec, .07)

def nylon(m, sec, v, rng): return v * note_off(string(hz(m), min(sec + .3, 2.5), rng, 2.2, .42, .22, .7), sec, .06)

def shamisen(m, sec, v, rng, slide=0, vib=0):
    x = string(hz(m), min(max(sec, .35) + .2, 1.6), rng, .85, .07, .06, .08); n = len(x); t = np.arange(n) / SR
    if slide or vib: x = bend(x, glide(n, slide, .1) + (vibrato(n, vib, 6.4, .1) if vib else 0))
    x = x + .5 * biquad(np.maximum(0, x - .12) ** 1.5, 'hp', 1500)                                   # sawari: the string buzzing on the neck
    skin = np.zeros(n); k = modes(.12, [(285, 1, .02), (430, .7, .014), (760, .7, .010), (1240, .6, .007)]); skin[:min(n, len(k))] += k[:n]
    skin[:900] += rng.standard_normal(900)[:len(skin[:900])] * np.linspace(1, 0, len(skin[:900])) ** 3 * .8     # the plectrum strikes the drum head too
    return v * note_off(eq(x, ('hp', 170), ('pk', 950, 1, 5), ('pk', 2700, 1.1, 5), ('lp', 8500)) * .8 + v * .42 * skin, max(sec, .12), .05)

def koto(m, sec, v, rng, slide=0): 
    x = string(hz(m), 2.6, rng, 2.4, .14, .1, .3); return v * note_off(eq(bend(x, glide(len(x), slide, .12)) if slide else x, ('hp', 120), ('pk', 1900, .9, 4)), max(sec, 1.2), .3)

# ---- blown and squeezed
def partials(f0, amps, ph=0):
    """Additive tone along a frequency curve; partials above 15 kHz are left out."""
    p = 2 * np.pi * np.cumsum(f0) / SR + ph; y = np.zeros(len(p)); top = f0.max()
    for k, a in enumerate(amps, 1):
        if k * top < 15000 and a: y += a * np.sin(k * p + k * k * .7)
    return y

def reed(m, sec, v, rng, wide=9, bright=1.):  # musette accordion: three reeds that disagree
    n = int((sec + .05) * SR); f = hz(m); ks = np.arange(1, 25); fr = ks * f
    A = ks ** -.75 * (1 + 1.6 * np.exp(-((np.log2(fr / 1150)) / .7) ** 2)) * (1 + 1 * bright * np.exp(-((np.log2(fr / 2900)) / .5) ** 2)) * np.exp(-fr / 5200)
    bell = 1 + .05 * np.sin(2 * np.pi * 5.3 * np.arange(n) / SR + rng.uniform(0, 6))
    y = sum(partials(np.full(n, f * 2 ** (c / 1200)), A, rng.uniform(0, 6)) for c in (-wide, 1, wide + 1))
    t = np.arange(n) / SR; y = v * y / 7 * env(n, .009, .05) * bell * (1 + .32 * np.exp(-t / .045)); k = min(n, 700)
    y[:k] += v * .10 * (biquad(rng.standard_normal(k), 'bp', 1500, 1) + np.sin(2 * np.pi * 310 * t[:k])) * np.exp(-t[:k] / .003); return y

def mute(m, sec, v, rng, wah=((0, 0), (.12, 1), (9, .8)), slide=0, vib=.25):  # plunger trumpet, the same voice the scale figures have
    n = int((sec + .03) * SR); t = np.arange(n) / SR; s = glide(n, slide, .08) + vibrato(n, vib, 5.4, .2); f0 = hz(m) * 2 ** (s / 12) * (1 + .0015 * lfilter([.02], [1, -.98], rng.standard_normal(n)) * 5)
    ks = np.arange(1, 30); fr = ks * hz(m); form = lambda c, w, g: g * np.exp(-((np.log2(fr / c)) / w) ** 2)
    shut = (form(420, .5, .8) + form(1500, .28, .9) + form(2900, .3, .5) + .03) * ks ** -.25; wide = (form(700, .7, 1.) + form(1350, .5, .9) + form(2600, .5, .5) + .05) * ks ** -.2
    ph = rng.uniform(0, 6); w = np.interp(t, *zip(*wah)); y = (1 - w) * .6 * partials(f0, shut, ph) + w * partials(f0, wide, ph)
    return v * .34 * (y + (.05 + .5 * np.exp(-t / .012)) * biquad(rng.standard_normal(n), 'bp', 2100, 1.2)) * env(n, .012, .05) * (1 + .28 * np.exp(-t / .05))

def bamboo(m, sec, v, rng, scoop=-.9, vib=.35, chiff=.5):  # shakuhachi
    n = int((sec + .12) * SR); t = np.arange(n) / SR; s = glide(n, scoop, .16) + vibrato(n, vib, 4.6, .45); f = hz(m)
    f0 = f * 2 ** (s / 12) * (1 + .003 * lfilter([.004], [1, -.996], rng.standard_normal(n)) * 14)
    air = rng.standard_normal(n); blow = .16 * biquad(air, 'bp', f * 1.01, 14) * 3 + .10 * biquad(air, 'bp', f * 2.02, 10) * 2 + .05 * biquad(air, 'bp', 3800, .8)
    y = partials(f0, [1, .30, .16, .05, .03]) + blow * (1 + chiff * 6 * np.exp(-t / .05))
    return v * .6 * y * env(n, .055, .14) * (.75 + .25 * np.minimum(1, t / .4))

def vibes(m, sec, v, rng):
    f = hz(m); t = T(2.4); y = modes(2.4, [(f, 1, .9), (f * 3.98, .28 * v, .22), (f * 9.9, .1 * v, .04)]); return v * .7 * y * (1 + .22 * np.sin(2 * np.pi * 4.7 * t))

# ---- colour: what floods in
def mandolin(m, sec, v, rng, rate=12.6):
    """Two strings a hair apart, picked fast, swelling and fading like a hand that means it."""
    n = int((sec + .3) * SR); y = np.zeros(n); t = 0.; k = 0
    while t < sec - .03:
        a = v * (.45 + .55 * np.sin(np.pi * min(1, (t + .12) / (sec + .1))) ** .8) * (1 if k % 2 == 0 else .8) * rng.uniform(.88, 1.08); x = string(hz(m) * 2 ** (rng.choice([-4, 4]) / 1200), .42, rng, .75, .2, .11, .3); i = int(t * SR); e = min(n, i + len(x)); y[i:e] += a * x[:e - i]; t += rng.uniform(.94, 1.06) / rate; k += 1
    return .62 * eq(y, ('hp', 220), ('pk', 1000, .9, 3), ('lp', 3800))

def wash(m, sec, v, rng, lo=420, hi=1500, a=.45, r=.7):  # soft strings: many saws behind frosted glass, opening and closing once
    n = int((sec + r) * SR); t = np.arange(n) / SR; x = sum(2 * ((np.cumsum(hz(m) * 2 ** ((c + 5 * np.sin(2 * np.pi * q * t + p)) / 1200)) / SR + p) % 1) - 1 for c, q, p in ((-9, .31, .1), (-2, .23, .5), (4, .37, .8), (11, .29, .3))) / 4
    return v * .55 * morph(x, lo * (hi / lo) ** np.sin(np.pi * np.minimum(1, t / (sec + r * .5))), .6) * env(n, a, r)

def aah(m, sec, v, rng):  # a few far voices, no words
    n = int((sec + .5) * SR); t = np.arange(n) / SR; ks = np.arange(1, 24); y = 0; form = lambda f: sum(g * np.exp(-((np.log2(f / c)) / w) ** 2) for c, w, g in ((620, .45, 1.), (1080, .35, .55), (2500, .3, .16))) + .01
    for c in (-8, 0, 7): f0 = hz(m) * 2 ** ((c + 14 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6)) * np.clip(t / .6, 0, 1)) / 1200); y = y + partials(f0, form(ks * hz(m)) * ks ** -.5, rng.uniform(0, 6))
    return v * .16 * y * env(n, .28, .5)

def spark(m, sec, v, rng):  # one lamp coming on
    f = hz(m); t = T(.5); y = np.sin(2 * np.pi * f * t + 1.1 * v * np.exp(-t / .05) * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t / .13); return v * .6 * y * np.minimum(1, t * 700)

# ---- the toy box
def toy(m, sec, v, rng):  # toy piano: a wooden hammer on a steel rod, in a tin case
    f = hz(m); d = .42 * (64 / m) ** 1.2; y = modes(1.5, [(f, 1, d), (f * 1.0025, .45, d * .9), (f * 2.01, .16, d * .5), (f * 3.02, .10, d * .3), (f * 6.27, .20 * v, .05), (f * 9.4, .06 * v, .02)])
    k = 900; y[:k] += .22 * v * modes(k / SR + .001, [(410, 1, .008), (1250, .5, .003)])[:k]; return v * .7 * biquad(note_off(y, max(sec, .1), .09), 'lp', 5200)
def xylo(m, sec, v, rng):
    f = hz(m); y = modes(.6, [(f, 1, .13), (f * 3.0, .32 * v, .035), (f * 6.1, .10 * v, .012), (520, .22, .006)]); return v * .8 * biquad(y, 'lp', 5600)
def kazoo(m, sec, v, rng, slide=0, end=0):  # a child humming into paper and comb; end: where the breath takes the pitch when it gives out
    n = int((sec + .04) * SR); t = np.arange(n) / SR; s = glide(n, slide - .5, .05) + .16 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - .15) / .2, 0, 1) + end * np.clip((t - sec * .45) / (sec * .55), 0, 1) ** 1.5 + .12 * np.sin(2 * np.pi * .9 * t + rng.uniform(0, 6))
    p = 2 * np.pi * np.cumsum(hz(m) * 2 ** (s / 12)) / SR; x = np.tanh(2.2 * np.sin(p) + .5) + .5 * np.sign(np.sin(p)) * (np.abs(np.sin(p)) > .8) + .06 * rng.standard_normal(n)
    return v * .5 * (1.1 * biquad(x, 'bp', 760, 1.6) + .8 * biquad(x, 'bp', 1500, 2.2) + .22 * biquad(x, 'bp', 2600, 2.5)) * env(n, .02, .05)
def melodica(m, sec, v, rng, end=0, slide=0):  # one reed and a small pair of lungs
    n = int((sec + .05) * SR); t = np.arange(n) / SR; ks = np.arange(1, 22); fr = ks * hz(m); A = ks ** -.9 * (1 + 1.2 * np.exp(-((np.log2(fr / 1400)) / .6) ** 2)) * np.exp(-fr / 3600); s = end * np.clip((t - sec * .4) / (sec * .6), 0, 1) ** 1.6 + glide(n, slide, .06)
    y = partials(hz(m) * 2 ** (s / 12), A) + .5 * partials(hz(m) * 2 ** ((s + .05) / 12), A, 1.3); k = min(n, 500); y = v * .26 * y * env(n, .016, .05) * (1 + .10 * np.sin(2 * np.pi * 4.4 * t)) * (1 - .5 * np.clip((t - sec * .4) / (sec * .6), 0, 1) * (1 if end else 0)); y[:k] += v * .05 * rng.standard_normal(k) * np.linspace(1, 0, k) ** 2; return y
def uke(m, sec, v, rng): return v * note_off(eq(string(hz(m), min(sec + .3, 1.6), rng, 1.05, .42, .28, .72), ('hp', 170), ('pk', 430, 1, 4), ('pk', 1100, 1, 2)), sec, .05)
def band_(m, sec, v, rng):  # a rubber band round a shoe box: the bass
    x = string(hz(m), .9, rng, .6, .6, .3, .85); n = len(x); t = np.arange(n) / SR; x = bend(x, 1.1 * np.exp(-t / .06) - .25 * np.exp(-t / .3)); return v * note_off(biquad(x, 'lp', 1300) + .35 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t / .22), sec, .05)

# ---- machines
def saws(f, sec, cents=(0,), rng=None):
    t = T(sec); return sum(2 * ((t * f * 2 ** (c / 1200) + (rng.uniform() if rng is not None else 0)) % 1) - 1 for c in cents) / len(cents)

def reese(m, sec, v, rng, lo=180, hi=900, rate=.7, sub=.8):
    f = hz(m); t = T(sec + .02); x = saws(f, sec + .02, (-13, 0, 14), rng); lfo = .5 - .5 * np.cos(2 * np.pi * rate * t + rng.uniform(0, .6))
    y = np.tanh(2.2 * morph(x, lo * (hi / lo) ** lfo, 1.1)); return v * env(len(t), .006, .02) * (.62 * biquad(y, 'hp', 85) + sub * np.sin(2 * np.pi * f * t) * .75)

def ebm(m, sec, v, rng, hi=1500):  # sequenced bass: two operators and a snapping filter
    f = hz(m); t = T(sec + .03); x = .6 * saws(f, sec + .03, (-5, 5), rng) + .5 * np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t / .06) * np.sin(2 * np.pi * 2 * f * t))
    y = np.tanh(1.9 * morph(x, 140 + hi * v * np.exp(-t / .055), 1.6)); return v * env(len(t), .002, .02) * (.8 * y + .45 * np.sin(2 * np.pi * f * t))

def blade(m, sec, v, rng, slide=0, vib=.12):  # torn saw lead
    t = T(sec + .06); n = len(t); s = glide(n, slide, .06) + vibrato(n, vib, 5.8, .2); f = hz(m); y = 0
    for c in (-9, -3, 4, 11): p = np.cumsum(f * 2 ** ((s + c / 100) / 12)) / SR + rng.uniform(); y = y + 2 * (p % 1) - 1
    y = np.tanh(1.5 * morph(y / 3, 700 + 5200 * np.exp(-t / .3) * v + 900, .9)); return v * .7 * eq(y, ('hp', 150), ('pk', 1700, 1, 4), ('lp', 7000)) * env(n, .006, .06)

def pipe(m, sec, v, rng, d=1.):  # a steel tube hung on a chain
    f = hz(m); r = [1, 2.0, 2.76, 5.40, 8.93, 13.3]; g = [.9, .35, .55, .4 * v, .3 * v, .16 * v]; y = modes(1.9, [(f * k * (1 + e), a, d * .75 / k ** .8) for k, a in zip(r, g) for e in (-.0009, .0012)])
    y[:300] += rng.standard_normal(300) * np.linspace(1, 0, 300) ** 2 * .5 * v; return v * y * .5

def horn(m, sec, v, rng):  # a crane sounding across the yard
    n = int((sec + .1) * SR); t = np.arange(n) / SR; s = glide(n, -.6, .2); ks = np.arange(1, 26); A = ks ** -.6 * np.exp(-ks * hz(m) / 2300)
    y = partials(hz(m) * 2 ** (s / 12), A) + .8 * partials(hz(m) * 2 ** ((s + .09) / 12), A, 1.); return v * .28 * np.tanh(.8 * y) * env(n, .12, .18)

# ---- drums. Each keeps a few variants so that no two hits are the same
def drum(name, make, v, rng, n=4):
    k = int(rng.integers(n))
    def one(): y = make(np.random.default_rng(sum(map(ord, name)) * 100 + k)); return y / np.abs(y).max()
    return v * cached((name, k), one)

def fall(sec, f0, f1, k, d): t = T(sec); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / k)) / SR) * np.exp(-t / d)
def hiss(r, sec, d, kind='hp', f=5000, q=.7): t = T(sec); return biquad(r.standard_normal(len(t)), kind, f, q) * np.exp(-t / d)
def pad(*xs): n = max(map(len, xs)); return sum(np.pad(x, (0, n - len(x))) for x in xs)
METAL = [205, 304, 369, 522, 540, 800]
def tin(sec, d, r, f=1.): t = T(sec); return biquad(biquad(sum(np.sign(np.sin(2 * np.pi * k * f * 1.62 * t + r.uniform(0, 6))) for k in METAL), 'hp', 6500), 'hp', 6500) * np.exp(-t / d)

def _bar(f, d, r): return modes(.4, [(f * k * r.uniform(.995, 1.005), g, d / k ** .6) for k, g in ((1, 1), (2.76, .6), (5.4, .35), (8.9, .15))])
DRUMS = {
  'kick': lambda r: pad(fall(.35, 135, 52, .018, .10), .35 * hiss(r, .02, .004, 'bp', 2600)),
  'boom': lambda r: pad(np.tanh(2.2 * fall(.42, 190, 47, .022, .15)), .5 * hiss(r, .02, .003, 'bp', 3200)),                            # machine kick
  'snare': lambda r: pad(.7 * modes(.2, [(186, 1, .045), (331, .7, .03), (512, .4, .02)]), 1.5 * hiss(r, .3, .062, 'bp', 3400, .5), .5 * hiss(r, .1, .012)),
  'crack': lambda r: pad(.8 * fall(.2, 290, 196, .012, .05), 1.6 * hiss(r, .3, .05, 'bp', 4200, .45), .8 * hiss(r, .1, .009)),          # drum and bass snare
  'rim': lambda r: pad(_bar(1650, .012, r), .5 * modes(.1, [(480, 1, .012)]), .3 * hiss(r, .02, .003)),
  'hat': lambda r: pad(tin(.08, .017, r), .5 * hiss(r, .08, .013, 'hp', 8000)),
  'open': lambda r: pad(tin(.45, .12, r), .6 * hiss(r, .45, .1, 'hp', 7500)),
  'ride': lambda r: pad(.5 * modes(.9, [(f * r.uniform(.99, 1.01), g, .25) for f, g in ((3150, 1), (4270, .8), (5230, .7), (6870, .5), (8810, .4))]), .5 * hiss(r, .9, .16, 'hp', 6000), .3 * tin(.9, .22, r, 1.2)),
  'crash': lambda r: pad(.7 * tin(1.8, .5, r, .9), hiss(r, 1.8, .42, 'hp', 3500), .5 * hiss(r, 1.8, .2, 'bp', 2500)),
  'tomlo': lambda r: pad(fall(.5, 118, 82, .04, .15), .22 * hiss(r, .05, .01, 'bp', 1800)), 'tomhi': lambda r: pad(fall(.4, 178, 128, .035, .12), .22 * hiss(r, .05, .01, 'bp', 2100)),
  'clap': lambda r: pad(*[np.pad(hiss(r, .22, .008 if i < 3 else .055, 'bp', 1500, .8), (int(k * SR), 0)) for i, k in enumerate((0, .011, .021, .031))]),
  'brush': lambda r: pad(hiss(r, .25, .045, 'bp', 3600, .5), .25 * modes(.1, [(196, 1, .03), (340, .5, .02)])),
  'odaiko': lambda r: pad(1.1 * fall(1.4, 88, 63, .05, .34), .5 * modes(.8, [(63 * k, g, .16 / k ** .5) for k, g in ((1.59, .8), (2.14, .6), (2.3, .5), (2.92, .4), (3.6, .3))]), .35 * hiss(r, .06, .012, 'bp', 700, .8)),
  'nagado': lambda r: pad(fall(.6, 168, 122, .03, .13), .45 * modes(.4, [(122 * k, g, .06) for k, g in ((1.59, .9), (2.14, .7), (2.65, .5), (3.5, .4))]), .4 * hiss(r, .04, .008, 'bp', 1300)),
  'shime': lambda r: pad(modes(.25, [(412, 1, .034), (655, .8, .026), (881, .6, .02), (1210, .5, .014)]), .5 * hiss(r, .05, .008, 'bp', 2700)),
  'ka': lambda r: pad(_bar(980, .016, r), .4 * _bar(1430, .01, r)),
  'kane': lambda r: modes(.6, [(2610, 1, .09), (2630, .6, .09), (4180, .7, .06), (6350, .5, .04), (9100, .3, .02)]), 'kanedead': lambda r: modes(.1, [(2610, 1, .012), (4180, .7, .01), (6350, .4, .008)]),
  'anvil': lambda r: pad(modes(1., [(f * r.uniform(.995, 1.005), g, d) for f, g, d in ((741, .5, .1), (1493, .9, .22), (2310, .8, .17), (3172, .7, .13), (4630, .5, .09), (6890, .3, .05))]), .6 * hiss(r, .02, .003)),
  'plate': lambda r: pad(modes(.7, [(f * r.uniform(.98, 1.02), g, .07) for f, g in ((163, 1), (297, .9), (433, .7), (611, .8), (866, .6), (1240, .5), (1790, .4))]), .9 * hiss(r, .25, .045, 'bp', 2300, .5)),
  'steam': lambda r: hiss(r, .3, .06, 'bp', 6500, .6) * np.minimum(1, T(.3) * 60),
  'page': lambda r: biquad(r.standard_normal(int(.4 * SR)), 'bp', 2600, .6) * np.sin(np.pi * np.linspace(0, 1, int(.4 * SR)) ** .7) ** 2,
  'tamb': lambda r: pad(.6 * tin(.16, .035, r, 1.35), .5 * hiss(r, .16, .03, 'bp', 7200, .9), .3 * hiss(r, .05, .006, 'bp', 3000)),
  'palms': lambda r: pad(*[np.pad(hiss(r, .12, .014, 'bp', q, 1.1), (int(k * SR), 0)) for k, q in ((0, 1150), (.007, 1500), (.016, 980))]),
  'shoebox': lambda r: pad(fall(.25, 150, 96, .02, .05), .4 * hiss(r, .08, .016, 'bp', 520, .8)), 'lid': lambda r: pad(.5 * modes(.12, [(230, 1, .018), (560, .7, .010)]), .6 * hiss(r, .08, .014, 'bp', 1900, .7)),
  'rice': lambda r: hiss(r, .09, .02, 'bp', 5200, .8) * np.minimum(1, T(.09) * 120), 'boing': lambda r: bend(modes(.5, [(196, 1, .12), (392, .4, .08), (588, .2, .05)]), 5 * np.exp(-T(.5) / .05) + 1.5 * np.sin(2 * np.pi * 13 * T(.5)) * np.exp(-T(.5) / .12)),
  'spill': lambda r: sum(np.pad(_bar(r.uniform(700, 1900), .012, r) * g, (int(k * SR), int((.8 - k) * SR)))[:int(1.2 * SR)] for k, g in zip(np.sort(.75 * r.random(22) ** 1.4), r.uniform(.3, 1, 22) * np.linspace(1, .3, 22))),
  'cup': lambda r: modes(1.2, [(2349.3, 1, .3), (2356, .6, .3), (6100, .5, .1), (9400, .25, .05)]),
}
def hit(name, v, rng): return drum(name, DRUMS[name], v, rng)

def pencil(sec, v, rng, fast=.2):
    """One stroke of a pencil: random heights read at the speed of the hand."""
    n = int(sec * SR); hand = np.sin(np.pi * np.linspace(0, 1, n)); step = hand * fast; x = np.cumsum(step).astype(int); h = rng.uniform(-1, 1, x[-1] + 2); y = (h[x + 1] - h[x]) * step
    return v * eq(y, ('lp', 5200), ('pk', 2900, .8, 6), ('hp', 300)) * 6

def sweep(sec, v, rng, f=3300):  # a brush going round the snare
    n = int(sec * SR); u = np.linspace(0, 1, n); return v * biquad(rng.standard_normal(n), 'bp', f, .55) * (.25 + .75 * np.sin(np.pi * u) ** 2) * .5

# ---- rooms
def hall(seed, t60, top=6000, size=1., early=.5):
    """Stereo impulse response: a few walls, then noise that loses its treble first."""
    r = np.random.default_rng(seed); n = int(t60 * 1.3 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for c in (0, 1):
        for lo, hi, k in ((90, 350, 1.1), (350, 1400, 1.), (1400, 4200, .7), (4200, top * 1.6, .42)):
            out[:, c] += sosfilt(butter(2, [lo, min(hi, 20000)], 'bp', fs=SR, output='sos'), r.standard_normal(n)) * 10 ** (-3 * t / (t60 * k)) * np.minimum(1, t / (.012 * size))
        out[:, c] *= 1 / np.sqrt((out[:, c] ** 2).sum())
        for i in range(9): out[int(r.uniform(.004, .045) * size * SR), c] += early * r.choice([-1, 1]) * .5 / (1 + i * .4)
    return out

def spring(seed=0):
    """The tank in a surf amplifier: every echo is a chirp."""
    n = SR * 2; f = np.fft.rfftfreq(n, 1 / SR); out = []
    for tau in (.0353, .0413):
        S = np.zeros(len(f), complex)
        for k in range(1, 26): S += (-.78) ** k * np.exp(-2j * np.pi * k * tau * (f + 1.1 * f ** 3 / (3 * 3900. ** 2)))
        S *= 1 / (1 + (f / 4100) ** 10) * (f / 180) ** 2 / (1 + (f / 180) ** 2); x = np.fft.irfft(S, n); out.append(x / np.sqrt((x ** 2).sum()))
    return np.stack(out, 1)

def wet(x, ir): x = x if x.ndim > 1 else np.stack([x, x], 1); return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
