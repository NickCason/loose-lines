"""The fridge door: a very small child has the tune, and will not be helped."""

from band import *
from song import notes, Song


def play():
    s = Song('fridge', room=hall(31, 0.42, 5000, 0.7, 0.6))
    s.chords = 'D A Em7 D D A Em7/A D G D Em7 A Bm G Em7 A D A Em7 A/D'.split()
    s.track('shoe', 'rhythm', -8, 0, -18, human=0.006)
    s.track('lid', 'rhythm', -13, 0.15, -16, human=0.008)
    s.track('palms', 'rhythm', -12, -0.25, -12, human=0.012)
    s.track('rice', 'rhythm', -19, 0.4, human=0.008)
    s.track('bass', 'rhythm', -6, 0, -22, human=0.008)
    s.track('uke', 'rhythm', -8, -0.3, -14, human=0.008)
    s.track('toy', 'melody', 0, 0.08, -12, human=0.012)
    s.track('xylo', 'melody', -4, -0.35, -11, human=0.010)
    s.track('reed', 'melody', -3, 0.25, -13, human=0.012)
    s.track('kazoo', 'melody', -8, -0.15, -12, human=0.015)
    s.track('gags', 'melody', -8, 0.3, -11, human=0.006)
    U = {'D': 'A4 D4 F#4 A4', 'A': 'A4 C#4 E4 A4', 'G': 'G4 D4 G4 B4', 'Em7': 'G4 D4 E4 B4', 'Bm': 'B3 D4 F#4 B4'}
    R = {'D': ('D3', 'A2'), 'A': ('A2', 'E3'), 'G': ('G2', 'D3'), 'Em7': ('E3', 'B2'), 'Bm': ('B2', 'F#3')}
    T = lambda b, t, v=0.75, **k: s.line('toy', toy, b, t, v, tie=1.5, mark=True, **k)
    X = lambda b, t, v=0.7, **k: s.line('xylo', xylo, b, t, v, tie=1.5, **k)
    K = lambda b, t, v=0.7, **k: s.line('kazoo', kazoo, b, t, v, **k)
    W = lambda b, t, v=0.75, **k: s.line('reed', melodica, b, t, v, **k)
    s.beat('lid', -1, {'lid': 'o.o.o.o.'}, 0.8)
    T(-1, "r:6 D4:1' D4:1'", 0.5)
    # One finger. It goes well until the stairs
    T(0, "D4:2 A4:2 F#5:2 r:2 | E5:3 r:5 | E4:2 B4:2 G5:2 r:2 | F#5:2 E5:1 [D#5 C#5 B4 A4]:1 [G#4 F4 D#4 C4]:1 r:3")
    X(1, "r:4 E5:1 C#5:1 A4:2", 0.55)
    s.put('gags', s.at(3, 2.5), hit('spill', 0.8, s.rng))
    s.put('gags', s.at(3, 2.45), hit('shoebox', 1.0, s.rng))
    K(3, "r:5.6 B4:.7 /G4:1.7", 0.75)
    # Up again. That was not the note. That was
    T(4, "r:2 D4:2 r:1 D4:1 A4:2 | F5:1' F#5:2 r:1 E5:3 r:1 | E4:1 B4:1 G5:2 F#5:1 E5:1 C#5:2 | D5:2 r:1 A4:1' !D5:2 r:2", 0.7)
    X(7, "r:5.5 [A4 B4 C#5 D5 E5 F#5 G5 A5]:2.5", 0.6, swung=False)
    s.beat('palms', 7, {'palms': '......xx'}, 0.9)
    # The melodica has a lovely idea and not quite enough breath for it
    W(8, "B4:3 D5:3 G5:2 | F#5:6 E5:1 F#5:1 | G5:3 E5:3 B4:2")
    W(11, "C#5:6.4 r:1.6", 0.8, end=-3.4)
    s.put('gags', s.at(11, 3.3), 0.35 * hit('page', 0.8, s.rng)[::-1])
    for b, c in enumerate(('B4 D5 G5 D5', 'A4 D5 F#5 D5', 'B4 E5 G5 E5', 'A4 C#5 E5 C#5')):
        q = c.split()
        X(8 + b, ' '.join(f'{q[k]}:1' if (k + b) % 3 else 'r:1' for k in (0, 1, 2, 3, 0, 1, 2, 3)), 0.38)
    # The xylophone tries the stairs. Up, up, careful, up. Oh. And up again, faster, everyone behind it
    X(
        12,
        "B4:1 r:1 C#5:1 r:1 D5:1 r:1 E5:1 r:1 | F#5:1 r:1 G5:1 [A5 G5 F#5 E5]:1 [D5 C#5 B4 A4]:1 G4:1 r:2 | [E4 F#4 G4]:2 [A4 B4 C#5]:2 [D5 E5 F#5]:2 G5:2 | A5:3 r:1 [A4 B4 C#5 D5 E5 F#5 G5 G#5]:4",
        0.72,
    )
    s.beat('lid', 12, {'lid': 'o.o.o.o.'}, 0.6)
    s.put('gags', s.at(13, 2.6), hit('boing', 0.9, s.rng))
    T(12, "r:1 F#4:1' r:1 G4:1' r:1 A4:1' r:1 B4:1' | r:8 | r:4 F#4:1 G4:1 A4:1 B4:1 | C#5:3 r:5", 0.5)
    K(15, "A4:1' A4:1' B4:1' C#5:1' D5:1 E5:1 F#5:1 G5:1", 0.6)
    # All of them, properly, in the rhythm it was meant to have. Nearly
    tune = "!D4:3 !A4:3 !F#5:2 | E5:6 [C#5 D5]:2 | !E4:3 !B4:3 !G5:2 | F#5:3 E5:3 D#5:.6 !D5:1.4"
    T(16, tune, 0.7)
    X(16, tune, 0.42, oct=1)
    W(16, "A4:3 F#4:3 D5:2 | C#5:7 r:1 | B4:3 G4:3 B4:2 | A4:3 C#5:3 r:.6 A4:1.4", 0.55)
    K(16, "r:8 | r:2 A4:1 B4:1 C#5:2 A4:2 | r:8 | r:8", 0.6)
    s.put('gags', s.at(19, 3.35), 0.5 * hit('cup', 0.9, s.rng))

    for i, ch in enumerate(s.chords):
        c, z = (ch.split('/') * 2)[:2]
        hush = i in (3, 4, 13)
        quiet = 0.65 if i < 8 else 0.75 if i < 16 else 0.85
        for k, (bt, up, v) in enumerate(
            ((0, 0, 0.8), (1, 0, 0.6), (1.5, 1, 0.45), (2, 0, 0.7), (2.5, 1, 0.4), (3, 0, 0.6), (3.5, 1, 0.45))
        ):
            if i == 3 and bt > 0.9 or i == 4 and bt < 2 or i == 13 and bt > 1.9 or i < 3 and bt % 1:
                continue
            s.chord('uke', uke, i, bt, notes(U[c if bt < 2 else z]), 0.32 if bt in (0, 2) else 0.16, v * quiet, 0.010, up=bool(up))
        a, b = R[c], R[z]
        if i == 3:
            s.line('bass', band_, i, f'{a[0]}:2 r:6', 0.8)
        elif i == 4:
            s.line('bass', band_, i, f'r:4 {a[0]}:2 {a[1]}:2', 0.7)
        elif i == 13:
            s.line('bass', band_, i, f'{a[0]}:3 r:5', 0.8)
        elif i < 16:
            s.line('bass', band_, i, f'{a[0]}:4 {b[1]}:4' if c == z else f'{a[0]}:4 {b[0]}:4', 0.8)
        else:
            s.line('bass', band_, i, f'{a[0]}:3 {a[1]}:3 {b[0]}:2', 0.85)
        if hush:
            s.beat('shoe', i, {'shoebox': 'o.......' if i != 4 else '....o...'}, 0.8)
            continue
        s.beat('shoe', i, {'shoebox': 'o...o...' if i < 8 else 'x..ox...' if i < 16 else 'x..ox..o'}, 0.85)
        s.beat('palms', i, {'palms': '......o.' if i < 4 else '..o...o.' if i < 16 else '..x...x.'}, 0.8)
        if i >= 5:
            s.beat('rice', i, {'rice': 'x-o-x-o-' if i < 16 else 'xoxoxoxo'}, 0.8)
        if i >= 14:
            s.beat('lid', i, {'lid': '..o...o.' if i < 15 else 'o.o.ooxx' if i == 15 else '..x...x.'}, 0.85)
    return s
