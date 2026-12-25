"""Take in a song that somebody has played, or had made, and put it in the place of one of the game's own pieces.

python song_in.py <piece> <song.wav|m4a|mp3> [--whole] [--bpm 128] [--first 2] [--begin 2] [--skip 33:58] [--loop 17:49] [--layers 2] [--enter 0,2] [--slam 9,73] [--title "..."] [--rate 112] [--dry]
    piece     whose place it takes: gallery porto sumi works blackout margins quiet issue fridge
    --whole   all of it, from the first note to the last, and then again: for a place where one stays. Without it, for a sheet, it is heard from its beginning up
              to the end of a loop, and then the loop goes round; and it is taken apart into layers, drums with bass first and then the rest, so that the game can
              hold something back until somebody deserves it
    --bpm     about how fast it is, if that is not known to the game or if it is taken for half or twice that
    --first   which beat of the count (0 to 3.5) is the first of a bar, if the ear says something else than the numbers. Then all bars are counted from 1, the first
              one being that in which the song begins, and they keep their numbers whatever is cut out:
    --begin   with which bar
    --skip    from the first of these bars straight to the second, for a song that is longer than a phone should keep in its head. Several: 33:58,70:74
    --loop    from which bar to which, instead of the two that fit together best
    --slam    the bars with which the biggest moments of the song begin, for the films
    --enter   the chain at which every layer comes in (0: always there)
    --dry     only say what would be done

What happens to it:
    tempo     is made even, for the lamps of the game and the cuts of its films count on. If a band breathes by a few thousandths, it is simply read a little faster
              or slower. If it gets faster all the way, that would bend the pitch, and it is stretched instead (stretch.py)
    pitch     stays what it is, but for a few cents if the whole song lies beside the A of the game (440). Its key may be any: the game follows
    begins    on the first beat of a bar, and is as loud as the game's own pieces
    loop      goes back where the music is most like itself, and the joint is made in the file, not in the browser
    chords    are written down for every half bar, because the game's own notes (gold, words, horn, floods) are chosen from the chord of the moment
And then it is measured again, as the game will hear it: whether the beats are where the game counts them, and whether the notes that the game may choose are
really in the music. Read that line; the rest is only the way there.

Needs demucs, librosa, soundfile and pyloudnorm in a Python of its own. Nothing of that is needed to build the game or to play it.
"""

import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile, warnings, numpy as np

warnings.filterwarnings('ignore')
import librosa, pyloudnorm, soundfile as sf
from scipy.interpolate import CubicSpline
from scipy.ndimage import uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from codec import encode
from stretch import stretched

OUT = os.path.join(HERE, '../../public/audio')
SR = 48000  # what the files are read at
LOW = 22050  # what they are looked at
HOP = 64
NAMES = 'C C# D Eb E F F# G Ab A Bb B'.split()
CHORDS = {'m': [0, 3, 7], 'm7': [0, 3, 7, 10], '': [0, 4, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm6': [0, 3, 7, 9], 'm7b5': [0, 3, 6, 10], 'dim': [0, 3, 6, 9]}
# notes that are rarer in tunes: they need more to be believed
RARE = {'m6': 0.03, 'm7b5': 0.05, 'dim': 0.07, 'maj7': 0.02}


def read(f):
    d = tempfile.mkdtemp()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-ar', str(SR), '-ac', '2', d + '/a.wav'], check=True)
    return sf.read(d + '/a.wav', always_2d=True)[0]


def split(x, keep):
    """Drums, bass, and everything else, by Demucs, a neural network that Meta has given away. Left to itself it moves the song by a random part of a second first;
    without that (--shifts 0) the same song gives the same layers, sample for sample. It takes half as long as the song, so what has been split once is kept."""
    f = f'{keep}/{hashlib.sha1(x.astype(np.float32).tobytes()).hexdigest()[:12]}'
    if not os.path.exists(f + '/bass.wav'):
        os.makedirs(f, exist_ok=True)
        sf.write(f + '/song.wav', x, SR, subtype='FLOAT')
        subprocess.run(
            [sys.executable, '-m', 'demucs', '-n', 'htdemucs', '-d', 'cpu', '-j', '3', '--shifts', '0', '--float32', '-o', f, '--filename', '{stem}.{ext}', f + '/song.wav'],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for k in ('drums', 'bass'):
            os.replace(f'{f}/htdemucs/{k}.wav', f'{f}/{k}.wav')
    S = []
    for k in ('drums', 'bass'):
        y, sr = sf.read(f'{f}/{k}.wav', always_2d=True)
        y = librosa.resample(y.T, orig_sr=sr, target_sr=SR).T if sr != SR else y
        S.append(np.vstack([y, np.zeros((max(0, len(x) - len(y)), 2))])[: len(x)])
    # what the splitting has lost belongs to the rest: together the layers are the song again, sample by sample
    return S[0], S[1], x - S[0] - S[1]


def attacks(x):
    """How much begins at every moment, HOP by HOP: in every band how much more there is just after it than just before. A drum is heard where it is struck, to
    three milliseconds or so; tested with clicks, drums and strings of which that is known."""
    y = librosa.resample(x.mean(1), orig_sr=SR, target_sr=LOW)
    n = 256  # twelve milliseconds
    M = np.abs(librosa.stft(np.append(y, np.zeros(n)), n_fft=n, hop_length=HOP, window='hann'))
    # low, middle and high, so that a cymbal does not drown a bass drum
    f = librosa.fft_frequencies(sr=LOW, n_fft=n)
    out = 0
    for lo, hi, much in ((0, 180, 1.6), (180, 700, 1), (700, 2500, 1), (2500, 11000, 0.7)):
        b = np.sqrt((M[(f >= lo) & (f < hi)] ** 2).sum(0))
        b = np.log1p(b / (np.percentile(b, 90) + 1e-9) * 20)
        rise = np.maximum(0, np.roll(b, -2) - np.roll(b, 2))
        rise[:3] = rise[-3:] = 0
        out = out + much * rise / (np.percentile(rise, 99) + 1e-9)
    return out / (np.percentile(out, 99.5) + 1e-9)


def pace(e, about):
    """How fast the song is, near what was asked for, and how that changes: beats a minute for every moment. Songs that somebody has had made keep to the tempo
    they were asked for only roughly, and some of them get faster all the way."""
    r = LOW / HOP
    y = uniform_filter1d(e, 5)
    y = y - uniform_filter1d(y, int(r))
    T = np.exp(np.arange(np.log(55), np.log(270), 0.0008))
    lags = 60 / T[:, None] * r * np.arange(1, 5)

    def fits(z):
        """How well the song looks like itself one, two, three and four beats later, for every tempo."""
        ac = np.fft.irfft(np.abs(np.fft.rfft(z, 2 * len(z))) ** 2)[: int(lags.max()) + 2]
        return np.interp(lags, np.arange(len(ac)), ac / (ac[0] + 1e-9)).mean(1)

    w, step = int(16 * r), int(3 * r)
    at = np.arange(0, max(1, len(y) - w), step)
    F = np.array([fits(y[a : a + w]) for a in at])
    # as asked for, or up to a sixth beside it: half of it and twice of it fit as well, and are not meant
    far = np.log(T / about)
    all_ = np.maximum(F, 0).mean(0) * np.exp(-0.5 * (far / 0.09) ** 2)
    main = T[int(np.argmax(uniform_filter1d(all_, 25)))]
    near = np.abs(np.log(T / main)) < 0.06
    # from window to window it changes by a hundredth at the most, and not for nothing
    G = F[:, near]
    G = G / (np.percentile(G.max(1), 75) + 1e-9)
    n, far = G.shape[1], 12
    best, came = G[0], []
    for row_ in G[1:]:
        o = np.array([np.pad(best, far, constant_values=-9)[far + m : far + m + n] - 0.01 * abs(m) for m in range(-far, far + 1)])
        j = o.argmax(0)
        came.append(j - far)
        best = o.max(0) + row_
    k = [int(np.argmax(best))]
    for j in reversed(came):
        k.append(int(np.clip(k[-1] + j[k[-1]], 0, n - 1)))
    k = k[::-1]
    t = T[near][k]
    mid = (at + w / 2) / r
    if len(mid) < 4:
        return lambda q: np.full_like(np.asarray(q, float), np.median(t))
    c = np.polyfit(mid / mid[-1], t, 4 if len(mid) > 12 else 2, w=np.clip(G[np.arange(len(k)), k], 0.05, 1))
    return lambda q: np.polyval(c, np.clip(np.asarray(q, float), mid[0], mid[-1]) / mid[-1])


def follow(e, about):
    """Where every beat is: the second of beat k as a smooth line. First how fast it is and how that changes, then, on a clock that runs with it, the exact place of
    the beats. Returns the line, the tempo in the middle, how much of the song agrees, and by how much the tempo changes from one end to the other."""
    r = LOW / HOP
    fast = pace(e, about)
    t = np.arange(len(e)) / r
    v = fast(t)
    main = float(np.median(v))
    own = np.concatenate([[0], np.cumsum(v[:-1] / main / r)])  # seconds on that clock
    even = np.interp(np.arange(0, own[-1], 1 / r), own, e)
    line, bpm, sure = steady(even, main)
    back = lambda q: np.where(q > own[-1], t[-1] + (q - own[-1]) * main / v[-1], np.where(q < 0, q * main / v[0], np.interp(q, own, t)))
    whole = lambda k: back(line(k))
    n = int(np.searchsorted(line(np.arange(9000)), own[-1]))
    k = np.array([8, n - 8])
    ends = 60 / (whole(k + 4) - whole(k - 4)) * 8
    return whole, bpm, sure, float(ends[1] / ends[0] - 1)


def steady(e, about):
    """Where every beat is: the second of beat k as a smooth line, for the tempo breathes but it does not jump. The song is looked at through windows of a quarter
    of a minute. In each of them, for every place that a beat could have, it is counted how many attacks it would catch; then the smoothest way is taken through
    all the windows at once. So a window with a silence in it, or with nothing but off-beats, cannot throw the count out. Returns the line, the tempo, and how much
    of the song agrees."""
    y = uniform_filter1d(e, 5)
    r = LOW / HOP
    long, step = 14 * r, 2 * r
    starts = np.arange(0, max(1, len(y) - long), step)
    BINS = 64  # places for a beat

    def places(a, p):
        """What a beat of period p would catch in the window that begins at a, for every place on the grid that begins with the song."""
        k0 = np.ceil(a / p)
        k = k0 + np.arange(int(long / p))
        g = ((k[:, None] + np.arange(BINS)[None, :] / BINS) * p + 0.5).astype(int)
        v = y[np.minimum(g, len(y) - 1)].mean(0)
        # the beat before it and after it count as well, half of what lies between them counts against it
        return v - 0.5 * np.roll(v, BINS // 2) - 0.25 * v.mean()

    def best(p):
        return np.mean([places(a, p).max() for a in starts[:: max(1, len(starts) // 24)]])

    mid = 60 / about * r
    tries = mid * np.arange(0.985, 1.01501, 0.001)
    p = tries[int(np.argmax([best(q) for q in tries]))]
    tries = p * np.arange(0.997, 1.00301, 0.00025)
    p = tries[int(np.argmax([best(q) for q in tries]))]
    M = np.array([places(a, p) for a in starts])
    M /= np.percentile(M.max(1), 75) + 1e-9
    # the way through: from one window to the next the place may move by one percent of the tempo, and not for nothing
    far = max(1, int(np.ceil(0.01 * step / p * BINS)))
    moves = np.arange(-far, far + 1)
    cost = 0.06 * np.abs(moves)
    best_, came = M[0], []
    for row in M[1:]:
        options = np.array([np.roll(best_, m) - c for m, c in zip(moves, cost)])
        j = options.argmax(0)
        came.append(j)
        best_ = options[j, np.arange(BINS)] + row
    at = [int(np.argmax(best_))]
    for j in reversed(came):
        at.append(int((at[-1] - moves[j[at[-1]]]) % BINS))
    at = np.array(at[::-1])
    height = M[np.arange(len(at)), at]
    # between the bins: a parabola through the three highest
    l, m, h = (M[np.arange(len(at)), (at + d) % BINS] for d in (-1, 0, 1))
    fine = np.clip(0.5 * (l - h) / (l - 2 * m + h - 1e-9), -0.5, 0.5)
    place = np.unwrap((at + fine) / BINS, period=1)
    k = np.round((starts + long / 2) / p)  # a beat in the middle of every window
    sec = (k + place) * p / r
    ok = height > 0.25
    mu, sd = k.mean(), k.std() + 1e-9
    deg = 1 if len(k) < 8 else 3 if len(k) < 30 else 5
    c = np.polyfit((k - mu) / sd, sec, deg, w=np.clip(height, 0.05, 1))
    f = lambda q: np.polyval(c, (q - mu) / sd)
    lo, hi = k.min(), k.max()

    def line(q):
        """Beyond the middle of the first and the last window it goes straight on."""
        q = np.asarray(q, float)
        a, b = (f(lo + 4) - f(lo)) / 4, (f(hi) - f(hi - 4)) / 4
        return np.where(q < lo, f(lo) + (q - lo) * a, np.where(q > hi, f(hi) + (q - hi) * b, f(np.clip(q, lo, hi))))

    return line, 60 * (hi - lo) / float(line(hi) - line(lo)), ok.mean()


def tuning(x):
    """How many cents it lies beside 440."""
    y = librosa.resample(x.mean(1), orig_sr=SR, target_sr=LOW)
    p, m = librosa.piptrack(y=y, sr=LOW, n_fft=8192, hop_length=2048, fmin=100, fmax=2000)
    sel = (p > 0) & (m > np.percentile(m[p > 0], 80))
    a = 2 * np.pi * (12 * np.log2(p[sel] / 440) % 1)
    v = np.average(np.exp(1j * a), weights=m[sel])
    return 100 * np.angle(v) / (2 * np.pi), abs(v)


def straighten(X, line, first, bpm, beats):
    """Every layer read so that beat k falls on k * 60 / bpm, for so many beats from the beat `first` on."""
    n = int(round(beats * 60 / bpm * SR))
    knots = np.arange(0, n + SR, SR // 10)
    at = CubicSpline(knots, line(first + knots / SR * bpm / 60))(np.arange(n)) * SR
    i = np.floor(at).astype(int)
    u = at - i
    # windowed sinc, thirty-two points: whoever reads between the samples with less takes the shine off
    W = 16
    out = [np.zeros((n, 2)) for _ in X]
    win = lambda t: np.sinc(t) * np.cos(np.pi * np.clip(t / W, -1, 1) / 2) ** 2
    pad = W + max(0, -int(i[0])) + 1
    P = [np.vstack([np.zeros((pad, 2)), x, np.zeros((max(0, int(i[-1]) - len(x)) + W + 2, 2))]) for x in X]
    for k in range(1 - W, W + 1):
        w = win(u - k)[:, None]
        for o, p in zip(out, P):
            o += w * p[i + k + pad]
    return out


def evened(X, line, first, bpm, beats):
    """Every layer with beat k of the song, from the beat `first` on, at k * 60 / bpm. If that bends the pitch by less than a sixth of a semitone, it is only read
    faster and slower, for that costs nothing of the sound; else it is stretched. Returns the layers, and how that was done."""
    pace_ = 60 / np.diff(line(np.arange(first, first + beats + 1)))
    bend = 1200 * np.log2(np.percentile(np.maximum(pace_ / bpm, bpm / pace_), 95))
    if bend < 16:
        return straighten(X, line, first, bpm, beats), f'read faster and slower, {bend:.0f} cents beside its pitch at the most'
    k = np.arange(0, beats + 1, 2)
    Y = stretched(X, SR, np.round(line(first + k) * SR), np.round(k * 60 / bpm * SR), int(round(beats * 60 / bpm * SR)))
    return Y, f'stretched from {pace_.min():.1f} to {pace_.max():.1f} beats a minute'


def arranged(X, line, first, bpm, parts):
    """The parts of a song, [(bar, bar), ...] counted from 0, one behind the other. A new one is led in just before its first beat, so that nothing of its attack is
    lost and nothing of what was to come in the old one is heard. There is a beat more in front and behind."""
    beat = 60 / bpm * SR
    N = lambda beats: int(round(beats * beat))
    total = sum(4 * (z - a) for a, z in parts)
    out = [np.zeros((N(total + 2), 2)) for _ in X]
    F, near = int(0.015 * SR), int(0.02 * SR)
    up = (0.5 - 0.5 * np.cos(np.pi * (np.arange(F) + 0.5) / F))[:, None]
    at = 0  # beats
    for i, (a, z) in enumerate(parts):
        Y, how = evened(X, line, first + 4 * a - 1, bpm, 4 * (z - a) + 2)
        print(f'  bars {a + 1} to {z}: {how}')
        begin = 0 if i == 0 else N(at + 1) - near - F  # sample of the result
        skip = begin - N(at)
        for o, y in zip(out, Y):
            y = y[skip : skip + len(o) - begin].copy()
            if i:
                y[:F] *= up
                o[begin : begin + F] *= 1 - up
                o[begin + F :] = 0
            o[begin : begin + len(y)] += y
        at += 4 * (z - a)
    return out


def chroma(x):
    """How much of each of the twelve notes there is, moment by moment. Only the peaks of the spectrum count, not their slopes: a strong low D would otherwise be
    heard as a bit of C sharp and E flat as well."""
    y = librosa.resample(x.mean(1), orig_sr=SR, target_sr=LOW)
    C = np.abs(librosa.cqt(y, sr=LOW, hop_length=512, fmin=librosa.note_to_hz('C1') * 2 ** (-1 / 36), n_bins=252, bins_per_octave=36))
    P = np.pad(C, ((2, 2), (0, 0)))
    top = (C >= P[1:-3]) & (C > P[3:-1]) & (C >= P[:-4]) & (C > P[4:]) & (C > 0.03 * C.max(0, keepdims=True))
    C = np.where(top, C, 0)
    note = ((np.arange(252) + 0) // 3) % 12  # three bins to a semitone, the note itself in the middle one
    H = np.zeros((12, C.shape[1]))
    np.add.at(H, note, C)
    return H, LOW / 512


def played(p):
    """Without the overtones: every note brings a bit of its major third along (its fifth partial), and a low D alone would pass for D major."""
    return np.maximum(0, p - 0.35 * np.roll(p, 4, 0))


def key_of(H):
    p = played(np.sqrt(H).mean(1))
    maj = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
    mi = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
    return max(((np.corrcoef(p, np.roll(m, i))[0, 1], i, minor) for i in range(12) for m, minor in ((maj, 0), (mi, 1))))[1:]


STATES = [(root, name) for root in range(12) for name in CHORDS]


def shapes():
    T = np.zeros((len(STATES), 12))
    for t, (root, name) in zip(T, STATES):
        t[[(root + q) % 12 for q in CHORDS[name]]] = 1
        t[root] += 0.2
    T -= T.mean(1, keepdims=True)
    return T / np.linalg.norm(T, axis=1, keepdims=True)


SHAPES = shapes()


def row(halves, home=None, quiet=None):
    """The most likely row of chords for these half bars, each given as (what is played, what the bass plays): they change on the first beat of a bar rather than
    in its middle, and not without need. Returns the states, how well they fit, and what was heard."""
    extra = np.array([0.05 * all((root + q) % 12 in home for q in CHORDS[name]) - RARE.get(name, 0) if home else 0 for root, name in STATES])
    V, score = np.zeros((len(halves), 12)), np.zeros((len(halves), len(STATES)))
    for k, (h, b) in enumerate(halves):
        h, b = played(h), played(b)
        v = h / (h.max() + 1e-6) + 0.45 * b / (b.max() + 1e-6)
        V[k] = v / (v.max() + 1e-6)
        q = v - v.mean()
        l = np.linalg.norm(q)
        if l > 0.05 and not (quiet is not None and quiet[k]):
            stands = b / (b.max() + 1e-6)
            score[k] = SHAPES @ q / l + extra + np.array([0.2 * stands[root] + 0.08 * stands[(root + 7) % 12] for root, _ in STATES])
    best, came = score[0], []
    for k in range(1, len(halves)):
        cost = 0.12 if k % 2 == 0 else 0.3
        j = int(np.argmax(best))
        stay = best >= best[j] - cost
        came.append(np.where(stay, np.arange(len(STATES)), j))
        best = np.where(stay, best, best[j] - cost) + score[k]
    way = [int(np.argmax(best))]
    for c in reversed(came):
        way.append(int(c[way[-1]]))
    return way[::-1], best.max() / len(halves), V


def harmony(bass, rest, bpm, beats, key):
    """The chord of every half bar: the bits (from C up, the root above them), their names, and which share of what the game may choose from is in the music."""
    (B, r), (H, _) = chroma(bass), chroma(rest)
    half, n = 120 / bpm * r, beats // 2
    minor = [0, 2, 3, 5, 7, 8, 10, 11]
    home = {(key[0] + s) % 12 for s in (minor if key[1] else [0, 2, 4, 5, 7, 9, 11])}
    part = lambda M, k: np.sqrt(M[:, int(k * half) : max(int(k * half) + 1, int((k + 1) * half))].mean(1)) if k * half < M.shape[1] else np.zeros(12)
    # in what is left of a last note there is no chord to be found, only the one that was there
    e = np.array([np.sqrt(((bass + rest)[int(k * 120 / bpm * SR) : int((k + 1) * 120 / bpm * SR)] ** 2).mean() + 1e-12) if k * 120 / bpm * SR < len(rest) else 0 for k in range(n)])
    quiet = e < np.percentile(e, 80) * 0.03
    way, _, V = row([(part(H, k), part(B, k)) for k in range(n)], home, quiet)
    bits, said, there = [], [], []
    for k, w in enumerate(way):
        root, name = STATES[w]
        notes = [(root + q) % 12 for q in CHORDS[name]]
        # only what can be heard may be sung to: a note of the chord that nobody plays is left out, and so is one from outside the key that the tune only
        # brushes on its way to the next. But never the root, and three remain
        next_door = lambda q: max(V[k][(q + 1) % 12], V[k][(q - 1) % 12])
        fair = lambda q: q in home or (V[k][q] > 0.5 and next_door(q) < 0.6 * V[k][q])
        order = sorted((q for q in notes[1:] if quiet[k] or fair(q)), key=lambda q: -V[k][q])
        notes = [notes[0], *(q for i, q in enumerate(order) if i < 2 or V[k][q] > 0.3 or quiet[k])]
        while len(notes) < 3:
            notes.append(max((q for q in home if all((q - n) % 12 not in (0, 1, 11) for n in notes)), key=lambda q: V[k][q]))
        bits.append(sum(1 << q for q in notes) | root << 12)
        said.append(NAMES[root] + name)
        if V[k].max() > 0 and not quiet[k]:
            there += [V[k][q] > np.median(V[k]) for q in notes]
    return bits, said, np.mean(there)


def downbeat(bass, rest, line, count):
    """Where a bar begins, out of eight places: on each of four beats, or on the eighth beside it, for a slow song can be counted on the wrong foot.
    There the harmony turns, there a chord fills the half bar and not the end of one and the beginning of the next, and there bass and tune come down hardest.
    The weights are the ones that count nine songs right of which the truth is known. Returns the place in half beats, and how sure it is (0.4 is good)."""
    T = line(np.arange(0, count, 0.5))
    n = len(T)
    (H, r), (B, _), (R, _) = chroma(bass + rest), chroma(bass), chroma(rest)
    at = np.clip((T * r).astype(int), 0, H.shape[1] - 1)

    def part(M, i, j):
        i, j = (max(0, min(q, n - 1)) for q in (i, j))
        return np.sqrt(M[:, at[i] : max(at[i] + 1, at[j])].mean(1))

    unlike = lambda a, b: 1 - a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
    V = []
    for w in (4, 8):  # two beats against two, a bar against a bar
        V.append([np.mean([unlike(part(H, i - w, i), part(H, i, i + w)) for i in range(8 + h, n - 8, 8)]) for h in range(8)])
    V.append([row([(part(R, i, i + 4), part(B, i, i + 4)) for i in range(8 + h, n - 8, 4)])[1] for h in range(8)])
    for x in (bass, rest):
        e = attacks(x)
        hit = np.array([e[max(0, int(t * LOW / HOP) - 3) : int(t * LOW / HOP) + 4].max(initial=0) for t in T])
        V.append([hit[8 + h : n - 8 : 8].mean() for h in range(8)])
    V = np.array(V)
    v = ((V - V.mean(1, keepdims=True)) / (V.std(1, keepdims=True) + 1e-9)).T @ [0.25, 0.25, 0.5, 0.125, 0.125]
    best = int(np.argmax(v))
    return best, v[best] - np.delete(v, best).max()


def other_foot(line, e, count):
    """The same count, half a beat later. An eighth that swings does not lie in the middle, so the beat is looked for around it."""
    y, r = uniform_filter1d(e, 5), LOW / HOP
    k = np.arange(2, count - 2)
    tries = np.arange(0.3, 0.7001, 0.004)
    by = tries[int(np.argmax([y[np.clip((line(k + d) * r + 0.5).astype(int), 0, len(y) - 1)].mean() for d in tries]))]
    return lambda q: line(np.asarray(q, float) + by)


def on_time(Y, P, early):
    """Sample P is the first beat, and the first note is so many seconds early: begin with it all the same. It is read from a little further in front, and while
    it rings on, that reading is led over into the right one where the two are most alike. Y: layers. Returns what comes from sample P on."""
    m = sum(Y).mean(1)
    fade, best = int(0.06 * SR), (-2, 0, 0)
    for go in range(int(0.1 * SR), int(0.36 * SR), 480):
        b = m[P + go : P + go + fade]
        for d in range(int((early - 0.008) * SR), int((early + 0.012) * SR), 12):
            a = m[P + go - d : P + go - d + fade]
            c = a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)
            if c > best[0]:
                best = (c, go, d)
    c, go, d = best
    w = 0.5 - 0.5 * np.cos(np.pi * np.arange(fade) / fade)[:, None]
    out = []
    for y in Y:
        o = y[P:].copy()
        o[:go] = y[P - d : P - d + go]
        o[go : go + fade] = y[P - d + go : P - d + go + fade] * (1 - w) + y[P + go : P + go + fade] * w
        out.append(o)
    print(f'the first note is {early * 1000:.0f} ms early: it begins on the beat, and is back in its place after {go / SR:.2f} s, where both are alike to {c:.2f}')
    return out


def looks(x):
    """A row of numbers for what is heard in every tenth of a second: notes and colours."""
    H, r = chroma(x)
    H = np.sqrt(H)
    M = librosa.feature.melspectrogram(y=librosa.resample(x.mean(1), orig_sr=SR, target_sr=LOW), sr=LOW, hop_length=512, n_mels=48)
    return np.vstack([H / (np.percentile(H, 99) + 1e-9), librosa.power_to_db(M, ref=np.max) / 80 + 1]), r


def loops(x, bpm, bars, least=44, most=92, end=106):
    """Between which two bars one can jump back without anybody noticing. least, most: seconds that it lasts. end: at which second it is over at the latest, for
    everything before it has to be kept in memory as well."""
    F, r = looks(x)
    bar = 240 / bpm
    f = lambda b, n: F[:, max(0, int(b * bar * r)) : int((b + n) * bar * r)]
    e = np.array([np.sqrt((x[int(b * bar * SR) : int((b + 1) * bar * SR)] ** 2).mean() + 1e-12) for b in range(bars)])
    loud_ = 20 * np.log10(e / np.percentile(e, 80))
    out = []
    for a in range(2, bars - 8):
        for n in range(8, bars - a - 1, 4):
            if not least <= n * bar <= most or (a + n + 1) * bar > end:
                continue
            s = 0
            for q, wt in ((-1, 1.0), (0, 1.0), (1, 0.6)):  # what came before, what comes, and what comes then
                p, o = f(a + q, 1), f(a + n + q, 1)
                w = min(p.shape[1], o.shape[1])
                if w < 4:
                    break
                s -= wt * np.abs(p[:, :w] - o[:, :w]).mean()
            else:
                # whole eights are how people count, a long one is better than a short one, and most of it should have the band in it
                s += 0.02 * (n % 8 == 0) + 0.02 * (n % 16 == 0) + 0.0012 * n * bar - 0.004 * np.maximum(0, -loud_[a : a + n] - 6).mean()
                out.append((s, a, a + n))
    return sorted(out, reverse=True)[:12]


FADE = 0.05  # seconds in which one is led over into the other


def joint(x, bpm, a, z):
    """Where near the ends of the loop the music is so like itself that one can be led over into the other: (how alike, seconds beside the bar)."""
    m = x.mean(1)
    bar, F = 240 / bpm, int(FADE * SR)
    e = attacks(x)
    i, j = int(round(a * bar * SR)), int(round(z * bar * SR))
    best = (-9, 0, 0)
    for t in range(-int(0.9 * bar * SR), int(0.9 * bar * SR), 192):
        p, q = m[i + t : i + t + F], m[j + t : j + t + F]
        if i + t < 0 or len(q) < F:
            continue
        c = p @ q / (np.linalg.norm(p) * np.linalg.norm(q) + 1e-3)
        h = max(e[int((k + t) / SR * LOW / HOP) : int((k + t + F) / SR * LOW / HOP) + 2].max(initial=0) for k in (i, j))
        s = c - 0.6 * min(1, h) - 0.02 * abs(t) / SR
        if s > best[0]:
            best = (s, t / SR, c)
    return best


def cutting(x, bpm, a, z, told=None):
    """Where a film may cut: [second, strength]. 3 where the band comes in with everything or the bass drops, 2 where a new part begins, 1 every four bars.
    told: the bars of the first kind, if somebody has listened."""
    F, r = looks(x)
    bar = 240 / bpm
    y = librosa.resample(x.mean(1), orig_sr=SR, target_sr=LOW)
    M = np.abs(librosa.stft(y, n_fft=2048, hop_length=512)) ** 2
    deep = M[librosa.fft_frequencies(sr=LOW, n_fft=2048) < 120].sum(0)
    level = lambda v: 10 * np.log10(np.array([v[int(b * bar * r) : max(int(b * bar * r) + 1, int((b + 1) * bar * r))].mean() for b in range(z)]) + 1e-9)
    e, low = level(M.sum(0)), level(deep)
    f = lambda b, n: F[:, max(0, int(b * bar * r)) : max(1, int((b + n) * bar * r))].mean(1)
    new = np.array([np.abs(f(max(0, b - 2), min(2, b) or 1) - f(b, 2)).mean() if 0 < b < z - 1 else 0 for b in range(z)])
    up = lambda v, b, most: np.clip(v[b] - v[max(0, b - 2) : b].mean(), -most, most)
    # how much of a door slamming every bar is: louder, deeper, different; and people count in fours and eights
    slam = np.full(z, -99.0)
    for b in range(1, z - 1):
        if b * bar > 3 and e[b] > np.median(e) - 4:
            slam[b] = up(e, b, 9) + 0.4 * up(low, b, 15) + 30 * new[b] + (3 if (b - a) % 8 == 0 else 1.5 if (b - a) % 4 == 0 else -4)
    on = [b for b in range(z) if (b - a) % 4 == 0 or new[b] > np.percentile(new, 93)]
    k = {b: 2 if new[b] >= np.percentile(new, 78) or (b - a) % 8 == 0 else 1 for b in on}
    doors = list(told or [])
    for b in np.argsort(-slam) if not doors else []:
        if len(doors) < max(3, round(z * bar / 45)) and slam[b] > 3 and all(abs(b - q) * bar > 7 for q in doors):
            doors.append(int(b))
    for b in doors:
        k[b] = 3
    for b in doors:  # a film runs up to it for some ten seconds, and begins on something as well
        near = [q for q in range(b) if 7.6 < (b - q) * bar < 14 and (q - a) % 4 == 0]
        if near and not any(k.get(q, 0) > 1 for q in near):
            k[min(near, key=lambda q: abs((b - q) * bar - 10))] = 2
    return [[round(b * bar, 3), k[b]] for b in sorted(k)]


def loud(x):
    return pyloudnorm.Meter(SR).integrated_loudness(x)


def beside(x, bpm, beats):
    """How far the attacks lie beside the count of the game, in windows of four bars: [(bar, milliseconds), ...]."""
    e = uniform_filter1d(attacks(x), 5)
    r = LOW / HOP
    p = 60 / bpm * r
    out, lag = [], np.arange(-int(p / 3), int(p / 3) + 1)
    for k in range(0, beats - 15, 8):
        g = (k + np.arange(16)) * p
        s = np.array([np.interp(g + l, np.arange(len(e)), e).mean() for l in lag]) * (1 - 0.5 * np.abs(lag) / lag.max())  # (a sixteenth beside it is no mistake of the count)
        if s.max() > 2 * s.mean():  # otherwise there is no beat to be heard here
            out.append((k // 4 + 1, lag[int(np.argmax(s))] / r * 1000))
    return out


def main():
    A = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    A.add_argument('piece')
    A.add_argument('song')
    A.add_argument('--whole', action='store_true')
    A.add_argument('--dry', action='store_true')
    A.add_argument('--bpm', type=float)
    A.add_argument('--begin', type=int, default=1)
    A.add_argument('--skip')
    A.add_argument('--loop')
    A.add_argument('--first', type=float)
    A.add_argument('--layers', type=int, choices=[1, 2, 3])
    A.add_argument('--enter')
    A.add_argument('--slam')
    A.add_argument('--title', default='')
    A.add_argument('--rate', type=int)
    A.add_argument('--keep', default=os.path.join(tempfile.gettempdir(), 'loose-lines-songs'), help='where split songs are kept')
    o = A.parse_args()
    o.layers = 1 if o.whole else o.layers or 2
    table = f'{OUT}/music.json'
    J = json.load(open(table))
    old = J.get(o.piece) or J['porto']
    x = read(o.song)
    drums, bass, rest = split(x, o.keep)
    cents, clear = tuning(bass + rest)
    if abs(cents) > 3 and clear > 0.3:  # read a little slower or faster, and it is in tune with the game
        drums, bass, rest = (librosa.resample(y.T, orig_sr=SR, target_sr=SR * 2 ** (cents / 1200)).T for y in (drums, bass, rest))
        x = drums + bass + rest
    else:
        cents = 0
    struck = attacks(drums + 0.7 * bass if loud(drums) > loud(x) - 24 else x)
    line, bpm, sure, change = follow(struck, o.bpm or old['bpm'])
    print(f'{len(x) / SR:.1f} s, {loud(x):.1f} LUFS, {cents:+.0f} cents beside 440; {bpm:.2f} beats a minute ({sure * 100:.0f}% of the windows agree), {change * 100:+.1f}% from one end to the other')
    # beat 0 of the line is somewhere: the count begins with the bar that the first note is in
    count = int(np.searchsorted(line(np.arange(5000)), len(x) / SR))
    place, clearly = downbeat(bass, rest, line, count)
    if o.first is not None:
        place, clearly = int(o.first * 2), 9
    one = place // 2
    if place % 2:
        line = other_foot(line, struck, count)
    heard = np.flatnonzero(uniform_filter1d(np.abs(x).max(1), 480) > 0.004) / SR
    k = np.arange(one - 400, count + 40, 4)
    # a note that is a little early for the first beat still belongs to it
    first = int(k[np.flatnonzero(line(k) <= heard[0] + 0.12)[-1]])
    e = attacks(x)
    a, z = (int(max(0, float(line(first)) + d) * LOW / HOP) for d in (-0.1, 0.02))
    early = float(line(first)) - (a + int(np.argmax(e[a : z + 1]))) * HOP / LOW if e[a : z + 1].max() > 0.3 else 0
    early = early if early > 0.015 else 0
    beats = int(np.ceil((np.interp(heard[-1], line(np.arange(count + 40)), np.arange(count + 40)) - first) / 4)) * 4
    bars = beats // 4
    # which bars are played, one behind the other
    parts, at = [], o.begin - 1
    for q in (o.skip or '').split(','):
        if q:
            u, v = (int(k) - 1 for k in q.split(':'))
            parts.append((at, u))
            at = v
    parts.append((at, bars))
    place_of = lambda b: next(sum(z - a for a, z in parts[:i]) + b - a for i, (a, z) in enumerate(parts) if a <= b <= z)  # bar b of the song, as it is played
    bars = sum(z - a for a, z in parts)
    if o.begin > 1:
        early = 0
    # the tempo of the last part, which is usually the biggest, unless somebody says otherwise; and one that makes whole hundredths of a second of the loop, so that
    # it is a whole number of samples at every rate
    if len(parts) > 1:
        bpm = float(np.median(60 / np.diff(line(np.arange(first + 4 * parts[-1][0], first + 4 * parts[-1][1])))))
    even = lambda bpm, n: n * 240 / round(n * 240 / bpm, 2)
    if o.whole:
        a, z = 0, bars
    elif o.loop:
        a, z = (place_of(int(q) - 1) for q in o.loop.split(':'))
    else:
        S = arranged([x], line, first, bpm, parts)[0][int(round(60 / bpm * SR)) :]
        L = [(s + 0.12 * q[0], a, z, q) for s, a, z in loops(S, bpm, bars) for q in [joint(S, bpm, a, z)]]
        L.sort(key=lambda q: -q[0])
        print('loops:', ', '.join(f'{p + 1}:{q + 1} ({(q - p) * 240 / bpm:.0f} s, {s:.3f}, alike {j[2]:.2f})' for s, p, q, j in L[:5]))
        a, z = L[0][1:3]
    bpm = even(bpm, z - a)
    bar = 240 / bpm
    P = int(round(60 / bpm * SR))
    X = arranged([drums, bass, rest], line, first, bpm, parts)  # with one beat more in front, for what is early
    if early:
        first_note = on_time(X, P, early)
    before = sum(y[:P] for y in X)
    drums, bass, rest = (y[P:] for y in X)
    H, _ = chroma(bass + rest)
    key = key_of(H)
    bits, said, there = harmony(bass, rest, bpm, 4 * bars, key)
    print(f'{bpm:.3f} beats a minute now, {NAMES[key[0]]} {"minor" if key[1] else "major"}, {bars} bars; the first beat of a bar is number {place / 2:g}, {"and that is clear" if clearly > 0.25 else "BUT LISTEN, that is a guess"} ({clearly:.2f})')
    db = lambda y, b: 20 * np.log10(np.sqrt((y[int(b * bar * SR) : int((b + 4) * bar * SR)] ** 2).mean() + 1e-9))
    top = max(db(drums + bass + rest, b) for b in range(0, bars, 4))
    for k in range(0, bars, 4):
        in_ = '   ' if o.whole else ' > ' if k <= a < k + 4 else ' < ' if k <= z < k + 4 else ' | ' if a < k < z else '   '
        print(f'  {in_}bar {k + 1:3} {k * bar:5.0f} s  ' + '  '.join(f'{n} {"#" * max(0, int((db(y, k) - top + 30) / 3)):10}' for n, y in (('drums', drums), ('bass', bass), ('rest', rest))) + '  ' + ' | '.join('/'.join(dict.fromkeys(said[2 * b : 2 * b + 2])) for b in range(k, min(bars, k + 4))))
    if early:
        drums, bass, rest = first_note
    layers = [('song', drums + bass + rest)] if o.layers == 1 else [('beat', drums + bass), ('tune', rest)] if o.layers == 2 else [('bass', bass), ('drums', drums), ('tune', rest)]
    N = lambda b: int(round(b * bar * SR))
    if o.whole:
        # once from the first bar, and then round and round: behind the last bar stands the first one again, but there an early note comes early
        over = N(1) + SR // 5  # and a little more, for every way in which a browser may read a file
        y = np.vstack([layers[0][1][: N(bars)], np.zeros((over, 2))])
        y[N(bars) : N(bars) + over] += sum(q[P : P + over] for q in X)
        y[N(bars) - P : N(bars)] += before
        layers = [('song', y)]
        bits = bits[2 : 2 * bars] + bits[:2]
        a, z = 1, bars + 1
        turn = a * bar
    else:
        # from the beginning of the song to the end of the loop; there it is led over into what comes at the beginning of the loop, and goes on with that for a while,
        # so that the browser jumps back from one place to another where both are the same
        alike, t, c = joint(sum(y for _, y in layers), bpm, a, z)
        fade = FADE
        if o.loop or c < 0.75:  # otherwise just before the first beat, as any other cut
            t, fade = -0.035, 0.015
        i, j, F, more = N(a) + int(t * SR), N(z) + int(t * SR), int(fade * SR), int(0.8 * SR)
        up = (0.5 - 0.5 * np.cos(np.pi * (np.arange(F) + 0.5) / F))[:, None]
        made = []
        for k, y in layers:
            q = y[i : i + F + more].copy()
            q[:F] = y[j : j + F] * (1 - up) + q[:F] * up
            made.append((k, np.vstack([y[:j], q])))
        layers = made
        turn = (i + F) / SR + 0.3
        print(f'it goes back {"just before the first beat" if fade < FADE else f"{t:+.2f} s beside the first beat"} of bar {z + 1}, to bar {a + 1}' + (f'; there the music is like itself to {c:.2f}' if fade == FADE else ''))
        opening, bits = bits[: 2 * a], bits[2 * a : 2 * z]
    whole = sum(y for _, y in layers)
    # as loud as the game's own pieces (TARGET in make_music.py), and a little softer where one stays for a long time
    g = 10 ** (((-19.5 if o.whole else -18) - loud(whole)) / 20)
    g = min(g, 10 ** (-1.5 / 20) / np.abs(whole).max())
    eighth = bar / 8
    tune = layers[-1][1] if len(layers) > 1 else None
    if tune is None:
        tune = np.vstack([rest[: N(bars)], rest[: N(1) + SR]])
    v = np.array([np.sqrt((tune[int((a * bar + k * eighth) * SR) : int((a * bar + (k + 1) * eighth) * SR)] ** 2).mean() + 1e-12) for k in range((z - a) * 8)])
    info = {
        'bpm': bpm,
        'bars': z - a,
        'introBars': a,
        'loopStart': round(turn, 4),
        'loopLength': round((z - a) * bar, 2),
        'stems': [f'{o.piece}-{k}.m4a' for k, _ in layers],
        'lead': ''.join(str(int(round(9 * min(1, q)))) for q in v / np.percentile(v, 90)),
        'chords': bits,
        **({} if o.whole or not a else {'opening': opening}),
        'cuts': cutting(whole, bpm, a, z, [place_of(int(q) - 1) for q in o.slam.split(',')] if o.slam else None),
        'key': key[0],
        'song': o.title or True,
        **({} if key[1] else {'major': True}),
        **({'still': True} if o.whole else {}),
        **({'enter': [int(q) for q in o.enter.split(',')]} if o.enter else {}),
    }
    d = tempfile.mkdtemp()
    names, size = [], 0
    for k, y in layers:
        y = (y * g).astype(np.float32)
        y[-480:] *= np.linspace(1, 0, 480, dtype=np.float32)[:, None]
        sf.write(f'{d}/{k}.wav', y, SR, subtype='FLOAT')
        f = f'{d}/{o.piece}-{k}.m4a'
        encode(f'{d}/{k}.wav', f, o.rate or (112 if o.whole else 96), sr=44100, cutoff=17500)
        names.append(f)
        size += os.path.getsize(f)
    # as the game will hear it
    B = [read(f) for f in names]
    y = sum(b[: min(map(len, B))] for b in B)
    late = beside(y, bpm, z * 4)
    ms, worst = np.array([v for _, v in late or [(0, 999)]]), max(late or [(0, 999)], key=lambda q: abs(q[1]))
    print(f'{20 * np.log10(g):+.1f} dB, now {loud(y):.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):.1f} dB; {len(y) / SR:.1f} s, {size / 1e6:.2f} MB')
    print(f'CHECK: beats beside the count of the game: {np.median(ms):+.0f} ms, the worst four bars {worst[1]:+.0f} ms (from bar {worst[0]} on); {there * 100:.0f}% of the notes the game may choose are in the music')
    print('cuts:', ' '.join(f'{t:.1f}:{k}' for t, k in info['cuts']))
    if o.dry:
        return
    for f in names:
        shutil.move(f, f'{OUT}/{os.path.basename(f)}')
    J[o.piece] = info
    open(table, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(v, separators=(',', ':')) for k, v in J.items()) + '\n}\n')
    used = {f for m in J.values() for f in m['stems']}
    for f in os.listdir(OUT):
        if f.endswith('.m4a') and f not in used:
            os.remove(f'{OUT}/{f}')
    print(f'{o.piece} is now {o.title or os.path.basename(o.song)}')


if __name__ == '__main__':
    main()
