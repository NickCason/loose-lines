"""A song is data on a bar grid. This file turns it into sound: notation, swing, hands that are not machines, a mixing desk, a perfect loop.

Notation for a line, durations in eighths:   D4:3  r:2 (rest)  [A4 C#5 E5]:2 (even tuplet)  D5+F5:2 (two notes)
before a note:  / slide up into it   \\ slide down into it   ! accent   ~ vibrato        after it:  D4:1' short
Drum patterns are one bar per string, any number of steps:  X loud  x normal  o soft  - ghost  . nothing"""

import re, numpy as np
from form import FORM
from band import SR, biquad, eq, wet, hit

KEYS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
VEL = {'X': 1.0, 'x': 0.8, 'o': 0.5, '-': 0.26}


def note(s):
    m = re.match(r'([A-G])([#b]?)(-?\d)$', s)
    return KEYS[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)


def notes(s):
    return [note(x) for x in s.replace('+', ' ').split()]


def loudness(x):
    """K-weighted level in dB of the parts where the track is playing."""
    y = biquad(biquad(x, 'hs', 1680, 0.7, 4), 'hp', 38, 0.5) ** 2
    y = y.sum(1) if y.ndim > 1 else y
    k = int(0.1 * SR)
    p = y[: len(y) // k * k].reshape(-1, k).mean(1)
    p = p[p > p.max() * 10**-2.5]
    return 10 * np.log10(p.mean() + 1e-20)


# Which notes are at home in a chord, root first: four or five to the octave, so that a tune can climb on them. For the game's own notes.
HOME = {
    k: v.split()
    for k, v in {
        'Dm': 'D E F A',
        'Dm6': 'D E F A',
        'Dm9': 'D E F A',
        'Gm': 'G A Bb D',
        'Gm9': 'G A Bb D',
        'A7': 'A C# E G',
        'A13': 'A C# E G',
        'A': 'A B C# E',
        'Asus': 'A D E',
        'E7': 'E G# B D',
        'C': 'C D E G',
        'C13': 'C D E G',
        'Bb': 'Bb C D F',
        'Bb13': 'Bb C D F',
        'BbM': 'Bb D F A',
        'Eb': 'Eb F G Bb',
        'G13': 'G A B E',
        'Em': 'E G Bb D',
        'F': 'F G A C',
        'D': 'D E F# A',
        'G': 'G A B D',
        'Em7': 'E G A B',
        'Am': 'A C D E',
        'Bm': 'B D E F#',
    }.items()
}


def mask(ch):
    n = [note(x + '4') % 12 for x in HOME[ch]]
    return sum(1 << k for k in n) | n[0] << 12


def ladder(ch, lo, n):
    """n notes going up from lo that belong to the chord."""
    pc = {note(x + '4') % 12 for x in HOME[ch]}
    out = []
    m = lo
    while len(out) < n:
        if m % 12 in pc:
            out.append(m)
        m += 1
    return out


class Song:
    def __init__(s, name, room=None):
        form = FORM[name]
        s.name, s.bars, s.intro, s.swing, s.room = name, form['bars'], form['intro'], form.get('swing', 0.5), room
        bars, bpm, intro, seed = s.bars, form['bpm'], s.intro, form['seed']
        s.L = round(bars * 240 / bpm * SR / 480) * 480  # a whole number of samples at 48, 44.1 and 32 kHz
        s.bpm = bars * 240 * SR / s.L
        s.I = round(intro * 240 / s.bpm * SR)
        s.rng = np.random.default_rng(seed)
        s.tracks = {}
        s.onsets = {}
        s.chords = None
        # three knobs for the whole piece, in dB: a shelf over everything above 3 kHz, a wider one from 1.5 kHz, and how much stronger the colour stem is
        s.air = 0
        s.tilt = 0
        s.tint = 0
        # how many dB softer than the others the whole piece is
        s.soft = 0
        # how many seconds the last bars ring on. If that is long, the first bars of the first round have it too: otherwise the loop would jump to a place
        # where the echo is missing
        s.tail = 4
        # {stem: where it stands, -1 to 1}: stems that are one loudspeaker and need only one channel. The game puts them in their place
        s.mono = {}
        # the tracks that carry the tune, for pieces that have no stem of their own for it. The game makes room under it
        s.tellers = ()
        s.told = 0

    def at(s, bar, beat, swung=True):
        b = int(np.floor(beat))
        f = beat - b
        if swung:
            f = 2 * f * s.swing if f < 0.5 else s.swing + (2 * f - 1) * (1 - s.swing)
        return (bar * 4 + b + f) * 60 / s.bpm

    def track(s, name, stem, level, pan=0, room=None, extra=None, bands=(), human=0.005, lag=0, pump=None):
        """level: loudness against the lead in dB. room: send in dB. extra: (impulse response, dB), a private reverb. pump: (track, depth, seconds), ducked by its hits."""
        n = s.I + s.L + s.tail * SR
        s.tracks[name] = dict(
            stem=stem,
            level=level,
            pan=pan,
            room=room,
            extra=extra,
            bands=bands,
            human=human,
            lag=lag,
            pump=pump,
            body=np.zeros(n),
            pre=np.zeros(n),
        )
        return name

    def put(s, tr, t, x, mark=False):
        k = s.tracks[tr]
        buf = k['pre'] if t < -1e-6 else k['body']
        if mark:
            s.onsets.setdefault(tr, []).append(t)
        i = max(0, int((t + k['lag'] + float(np.clip(s.rng.normal(0, k['human']), -2 * k['human'], 2 * k['human']))) * SR) + s.I)
        e = min(len(buf), i + len(x))
        buf[i:e] += x[: e - i]

    def line(s, tr, inst, bar, text, v=0.75, oct=0, tie=0.95, swung=True, mark=False, arch=0.16, **kw):
        pos = 0.0
        toks = re.findall(r'\[[^\]]*\]:[\d.]+|\S+', text.replace('|', ' '))
        phrase = max(sum(float(k.rsplit(':', 1)[1].rstrip("'")) for k in toks), 1)
        for tok in toks:
            body, dur = tok.rsplit(':', 1)
            short = dur.endswith("'")
            dur = float(dur.rstrip("'"))
            inner = body[1:-1].split() if body[0] == '[' else [body]
            d = dur / len(inner)
            for i, w in enumerate(inner):
                if w != 'r':
                    f = re.match(r"([/\\!~]*)(.+)$", w)
                    a = dict(kw)
                    sw = swung and len(inner) == 1
                    if '/' in f[1]:
                        a['slide'] = -float(f[1].count('/'))
                    if '\\' in f[1]:
                        a['slide'] = 1.0
                    if '~' in f[1]:
                        a['vib'] = 0.3
                    a = {
                        q: x for q, x in a.items() if q in kw or q in inst.__code__.co_varnames[: inst.__code__.co_argcount]
                    }  # a pipe cannot slide
                    t0, t1 = s.at(bar, (pos + i * d) / 2, sw), s.at(bar, (pos + (i + 1) * d) / 2, sw)
                    beat = (pos + i * d) % 8
                    vel = (
                        v
                        * (1.18 if '!' in f[1] else 1)
                        * (1.06 if beat in (0, 3, 6) else 0.95)
                        * (1 + s.rng.normal(0, 0.045))
                        * (0.9 + arch * np.sin(np.pi * min(1, (pos + 2) / phrase)))
                    )  # a phrase leans in and lets go
                    for m in notes(f[2]):
                        s.put(tr, t0, inst(m + 12 * oct, (t1 - t0) * (0.42 if short else tie), min(vel, 1.0), s.rng, **a), mark)
            pos += dur

    def chord(s, tr, inst, bar, beat, ns, sec, v, strum=0.005, up=False, swung=True, **kw):
        for i, m in enumerate(ns[::-1] if up else ns):
            s.put(tr, s.at(bar, beat, swung) + i * strum, inst(m, sec, v * (1 + s.rng.normal(0, 0.05)), s.rng, **kw))

    def beat(s, tr, bar, pat, v=1.0, bars=1, mark=False):
        """pat: {drum: 'x...o...'}"""
        for b in range(bars):
            for name, p in pat.items():
                p = p.replace(' ', '')
                n = len(p)
                for i, c in enumerate(p):
                    if c in VEL:
                        s.put(tr, s.at(bar + b, i * 4 / n, n != 12), hit(name, v * VEL[c] * (1 + s.rng.normal(0, 0.06)), s.rng), mark)

    def mix(s):
        """-> {stem: stereo array}, loop start and length in samples. y repeats exactly every L from the loop start to the end of the file."""
        keep = int((np.ceil(2.2 / (240 / s.bpm)) * 240 / s.bpm + 0.2) * SR)
        total = s.I + s.L + keep
        stems = {}
        s.levels = {}
        for name, k in s.tracks.items():
            sky = ([('hs', 3000, 0.7, s.air)] if s.air else []) + ([('hs', 1500, 0.6, s.tilt)] if s.tilt else [])
            whole = eq(k['body'], *k['bands'], *sky)
            first = eq(k['pre'], *k['bands'], *sky)
            g = 10 ** ((k['level'] + (s.tint if k['stem'] == 'colour' else 0) - loudness(whole + first)) / 20)
            a = (k['pan'] + 1) * np.pi / 4
            lr = np.array([np.cos(a), np.sin(a)]) * 2**0.5
            if k['pump']:
                who, depth, sec = k['pump']
                hole = np.exp(-np.arange(int(sec * 5 * SR)) / (sec * SR)) * depth
                dip = np.zeros(len(whole))
                for t in s.onsets[who]:
                    i = int(t * SR) + s.I
                    n = min(len(hole), len(dip) - i)
                    dip[i : i + n] = np.maximum(dip[i : i + n], hole[:n])
                first, whole = first * (1 - dip), whole * (1 - dip)
            parts = []
            for x in (first, whole):
                y = (x * g)[:, None] * lr
                if k['room'] is not None and s.room is not None:
                    y = y + wet(y, s.room) * 10 ** (k['room'] / 20)
                if k['extra']:
                    y = y + wet(y, k['extra'][0]) * 10 ** (k['extra'][1] / 20)
                parts.append(y)
            out = np.zeros((total, 2))
            n = min(total, len(parts[0]))
            out[:n] += parts[0][:n] + parts[1][:n]
            out[s.L :] += parts[1][: total - s.L]
            if s.tail > 4:
                rest = parts[1][s.I + s.L :]
                out[s.I : s.I + len(rest)] += rest * np.minimum(1, np.arange(len(rest)) / (0.8 * SR))[:, None] ** 2
            stems[k['stem']] = stems.get(k['stem'], 0) + out
            if name in s.tellers:
                s.told = s.told + out
            s.levels[name] = loudness(out)
        assert s.chords and len(s.chords) == s.bars, s.name
        bar = 240 / s.bpm
        return stems, s.I + int((np.ceil(2.2 / bar) * bar + 0.012) * SR), s.L  # join just after a downbeat, where the attack hides it
