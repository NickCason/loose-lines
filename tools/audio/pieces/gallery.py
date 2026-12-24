"""The Gallery: a museum at night. A guard walks his round and hums, somebody practises the tune far away, and the staff kitchen has a radio."""

import numpy as np
from band import *
from pieces import cafe
from song import note, notes, Song


def play():
    s = Song('gallery', room=hall(77, 3.4, 4600, 2.8, 0.6))
    s.soft = 2.5
    s.tint = 0
    s.mono = {'colour': 0.45}
    # the guard crosses the picture from left to right, so his shoes need three places to be
    s.track('left', 'room', -3.5, -0.6, -5, human=0.012)
    s.track('middle', 'room', -3, 0, -7, human=0.012)
    s.track('right', 'room', -5, 0.65, -3, human=0.012)
    s.track('upstairs', 'room', -9, 0.3, 4, bands=[('lp', 900)], human=0.015)
    s.track('floor', 'room', -10, -0.25, -6)
    s.track('keys', 'room', -14, -0.2, -5)
    s.track('door', 'room', -9, 0.8, 3, bands=[('lp', 1400)])
    s.track('clock', 'room', -17, -0.75, -3, human=0.001)
    s.track('guard', 'room', -0.5, 0.1, -3, human=0.02)
    s.track('piano', 'tune', 0, -0.3, 1, bands=[('hp', 60), ('lp', 3400)], human=0.012)
    s.track('radio', 'colour', 1, 0, -3, bands=[('hp', 320), ('hp', 320), ('pk', 1300, 0.8, 5), ('lp', 3200)], human=0)
    s.chords = (
        'Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 A7/A13 Dm6 Gm9 C13 F Bb Em A13 Dm9 Bb13/A7 Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 Bb13/A13 Dm6/A7'.split()
    )

    # A slow walk over the parquet, one step to a beat. He comes, stops to listen, goes by, and is heard again upstairs
    def walk(place, bar, beats, loud, quiet):
        for k in range(beats):
            v = loud + (quiet - loud) * k / max(1, beats - 1)
            s.put(place, s.at(bar, k), hit('heel', v * (1 if k % 2 else 0.9), s.rng))

    walk('left', -1, 4, 0.12, 0.2)
    walk('left', 0, 16, 0.22, 0.75)
    s.beat('floor', 4, {'board': '..x.....'}, 0.8)
    s.beat('keys', 5, {'keys': 'x.......'}, 0.7)
    walk('middle', 8, 12, 0.8, 0.8)
    walk('right', 11, 14, 0.75, 0.15)
    s.beat('floor', 10, {'board': '......o.'}, 0.7)
    s.beat('door', 15, {'door': '...x....'}, 0.8)
    walk('upstairs', 17, 20, 0.4, 0.8)
    s.beat('door', 22, {'door': '.....o..'}, 0.6)
    for i in (*range(5, 8), *range(15, 24)):
        s.beat('clock', i, {'tick': 'x...x...', 'tock': '..x...x.'}, 0.8)
    s.line('guard', humming, 5, 'r:4 r:2 A3:1 C4:1 | D4:3 A3:5 | r:8', 0.6)
    s.line('guard', humming, 8, 'D4:3 F4:3 A4:2 | G4:6 E4:1 F4:1 | C4:3 E4:3 G4:2 | F4:5 r:3', 0.85, tie=0.98)

    # Somebody practises. First the tune at half speed; then nothing, a page; then the difficult place, twice; and then all of it
    LEFT = {
        'Dm9': 'D2 F3 C4',
        'G13': 'G2 F3 B3',
        'Em': 'E2 G3 D4',
        'A7': 'A2 G3 C#4',
        'Dm6': 'D2 F3 B3',
        'Gm9': 'G2 F3 Bb3',
        'C13': 'C2 E3 Bb3',
        'A13': 'A2 G3 C#4',
        'Bb13': 'Bb1 Ab3 D4',
    }

    def left(bar, v, roll=0.02):
        halves = s.chords[bar].split('/')
        for h, c in enumerate(halves):
            low, *rest = notes(LEFT[c])
            long = 240 / s.bpm / len(halves)
            s.put('piano', s.at(bar, 2 * h), piano(low, long * 1.05, v, s.rng))
            s.chord('piano', piano, bar, 2 * h + (1 if len(halves) == 1 else 0.5), rest, long * 0.8, v * 0.75, roll)

    for bar in range(0, 8):
        left(bar, 0.5)
    s.line('piano', piano, 0, 'D4:6 A4:6 F5:4 | E5:12 D5:2 B4:2', 0.68, tie=1.15, arch=0.2)
    s.line('piano', piano, 4, 'E4:6 Bb4:6 G5:4 | F5:6 E5:6 D5:4', 0.72, tie=1.15, arch=0.2)
    for bar in (12, 13, 14, 15):
        left(bar, 0.45)
    s.line('piano', piano, 12, 'E4:2 Bb4:2 G5:4 | E4:3 Bb4:3 G5:2 | F5:3 E5:3 D5:2 | r:4 A4:1 C#5:1 E5:2', 0.68, tie=1.1)
    for bar in range(16, 24):
        left(bar, 0.46, 0.03)
    s.line('piano', piano, 16, 'D4:3 A4:3 F5:2 | E5:5 D5:1 B4:1 A4:1 | E4:3 Bb4:3 G5:2 | F5:2 E5:1 D5:5', 0.66, tie=1.15)
    s.line('piano', piano, 20, 'D5:3 A5:3 F6:2 | D6:4 Bb5:2 G5:2 | F5:2 D5:2 E5:2 C#5:2 | D5:6 r:2', 0.6, tie=1.15)

    # The radio: the whole cafe, through a small loudspeaker and a door that is ajar
    band = cafe.play()
    stems, start, L = band.mix()
    assert L == s.L
    once = sum(stems.values()).mean(1)[start : start + L]
    s.put('radio', 0, np.roll(once, start - band.I))
    return s
