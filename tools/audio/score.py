"""Read a piece the way a teacher does, without playing it.  python score.py <piece> [roll.png]

Rubs: two notes a semitone (or a minor ninth) apart that sound together for longer than a passing note. Some are meant, such as a bass walking by; a long one
between the tune and a held chord is a mistake.   Strangers: long notes that do not belong to the chord form.py gives the game for that half bar.
With a picture it draws the notes of every track over the bars."""

import importlib, inspect, sys, numpy as np
import band
from song import HOME, note, Song

NAMES = 'C Db D Eb E F Gb G Ab A Bb B'.split()
RINGS = dict(vibes=1.5, spark=0.25, koto=1.0, nylon=0.5, steel=0.5, toy=0.5, xylo=0.12, pipe=1.0, piano=0.4, bottleneck=0.3, bell=1.0, psaltery=0.8)
COLOURS = '#c0392b #2471a3 #1e8449 #b9770e #7d3c98 #148f77 #212f3d #d35400 #a93226 #5d6d7e #ca6f1e #2e86c1'.split()


def name(m):
    return NAMES[m % 12] + str(m // 12 - 1)


class Silent:
    """An instrument that writes down what it is asked to play."""

    asked = None

    def __init__(self, play):
        self.play = play
        self.__code__ = play.__code__

    def __call__(self, m, sec, v, rng, *rest, **more):
        Silent.asked = (m, sec, self.play.__name__)
        return np.zeros(4)


def read(piece):
    """-> the song, and its notes as (from, to, midi, track)."""
    found = []

    def put(self, track, t, x, mark=False):
        if mark:
            self.onsets.setdefault(track, []).append(t)
        if Silent.asked:
            m, sec, who = Silent.asked
            found.append((t, t + sec + RINGS.get(who, 0.03), int(m), track))
            Silent.asked = None

    Song.put = put
    module = importlib.import_module('pieces.' + piece)
    for key, play in list(vars(module).items()):
        if inspect.isfunction(play) and play.__module__ == 'band' and list(inspect.signature(play).parameters)[:4] == ['m', 'sec', 'v', 'rng']:
            setattr(module, key, Silent(play))
    return module.play(), sorted(found)


def chord_at(s, bar, half):
    halves = s.chords[bar].split('/')
    return halves[min(half, len(halves) - 1)]


def rubs(s, found, bar, least=0.16):
    out = {}
    for i, (_, end, m, track) in enumerate(found):
        for begin, other_end, n, other in found[i + 1 :]:
            if begin >= end:
                break
            long = min(end, other_end) - begin
            if abs(m - n) in (1, 13) and long > least:
                at = (int(np.floor(begin / bar + 1e-6)), round(begin / bar % 1 * 16) / 4, track, name(m), other, name(n))
                out[at] = max(out.get(at, 0), long)
    return sorted(out.items())


def strangers(s, found, bar):
    for begin, end, m, track in found:
        b = int(np.floor(begin / bar + 1e-6))
        if not 0 <= b < s.bars or end - begin < bar / 4:
            continue
        ch = chord_at(s, b, int((begin / bar % 1 + 1e-6) * 2))
        if m % 12 not in {note(x + '4') % 12 for x in HOME[ch]}:
            yield b, begin / bar % 1 * 4, ch, track, name(m), end - begin


def roll(s, found, bar, out, width=1900, height=900):
    from PIL import Image, ImageDraw

    im = Image.new('RGB', (width, height), 'white')
    d = ImageDraw.Draw(im)
    low = min(n[2] for n in found) - 1
    high = max(n[2] for n in found) + 2
    x = lambda t: 50 + (t / bar + s.intro) / (s.bars + s.intro) * (width - 60)
    y = lambda m: height - 20 - (m - low) / (high - low) * (height - 50)
    thick = max(2, (height - 50) / (high - low) * 0.8)
    tracks = [k for k in s.tracks if any(n[3] == k for n in found)]
    for b in range(-s.intro, s.bars + 1):
        d.line((x(b * bar), 24, x(b * bar), height - 20), fill='#999' if b % 4 == 0 else '#ddd')
        if 0 <= b < s.bars:
            d.text((x(b * bar) + 2, height - 16), s.chords[b], fill='black')
    for m in range(low, high):
        if m % 12 == 2:
            d.line((50, y(m), width - 10, y(m)), fill='#e8d8b0')
            d.text((4, y(m) - 6), name(m), fill='black')
    for begin, end, m, track in found:
        d.rectangle((x(begin), y(m) - thick / 2, max(x(begin) + 2, x(end) - 1), y(m) + thick / 2), fill=COLOURS[tracks.index(track) % len(COLOURS)])
    for k, track in enumerate(tracks):
        d.text((60 + 150 * k, 6), f"{track} ({s.tracks[track]['stem']})", fill=COLOURS[k % len(COLOURS)])
    im.save(out)


if __name__ == '__main__':
    s, found = read(sys.argv[1])
    bar = 240 / s.bpm
    print(f'{sys.argv[1]}: {len(found)} notes')
    for (b, beat, one, m, other, n), long in rubs(s, found, bar):
        print(f"  rub: bar {b} beat {beat} over {s.chords[b] if 0 <= b < s.bars else 'nothing'}: {one} {m} against {other} {n}, {long:.2f} s")
    for b, beat, ch, track, m, long in strangers(s, found, bar):
        print(f'  stranger: bar {b} beat {beat:.1f} over {ch}: {track} {m}, {long:.2f} s')
    if len(sys.argv) > 2:
        roll(s, found, bar, sys.argv[2])
