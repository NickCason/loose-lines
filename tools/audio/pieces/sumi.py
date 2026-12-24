"""Sumi Pass: taiko and shamisen over drum and bass."""

from band import *
from song import ladder, notes, Song


def play():
    s = Song('sumi', room=hall(9, 1.5, 5200, 1.5, 0.4))
    s.tint = 3
    s.air = -1.5
    s.track('kick', 'rhythm', -4.5, human=0.001)
    s.track('snare', 'rhythm', -4, 0, -17, human=0.001)
    s.track('ghost', 'rhythm', -12.5, 0.12, -18, human=0.003)
    s.track('hat', 'rhythm', -13.5, 0.25, human=0.003)
    s.track('taiko', 'rhythm', -4, -0.1, -9, human=0.006)
    s.track('shime', 'rhythm', -14, 0.4, -13, human=0.004)
    s.track('kane', 'rhythm', -22, -0.45, -14)
    s.track('bass', 'rhythm', -4.5, human=0.002, bands=[('hp', 32), ('pk', 700, 0.8, -3)], pump=('kick', 0.6, 0.06))
    s.track('sham', 'melody', 0, -0.08, -12, human=0.004)
    s.track('sham2', 'melody', -5, 0.42, -12, human=0.007)
    s.track('flute', 'melody', -2, 0.15, -5, human=0.012)
    s.track('koto', 'melody', -5.5, -0.4, -8)
    sh = lambda bar, t, tr='sham', v=0.85, **k: s.line(tr, shamisen, bar, t, v, tie=0.9, mark=tr == 'sham', **k)

    # Intro: one drum in the mist, the motif in free air
    s.beat('taiko', -4, {'odaiko': 'X...............'})
    s.beat('taiko', -3, {'odaiko': '..........o.x...'})
    s.beat('taiko', -2, {'odaiko': 'X.....x.....x...'})
    s.beat('kane', -4, {'kane': '........x.......'}, 0.8, 2)
    sh(-4, '!D4:3 !A4:3 /F5:2 | ~E5:3 E5:2 E5:1.2 E5:1 E5:.8')
    sh(-2, 'E4:3 Bb4:3 /A5:2 | F5:1 E5:1 D5:2 A4:1 Bb4:1 A4:1 F4:1')
    s.beat('taiko', -1, {'nagado': 'o.o.o.o.xxxxxXXX', 'odaiko': 'x...........x...'})
    s.beat('shime', -1, {'shime': '--------ooooxxxx'})
    s.line('flute', bamboo, -2, 'r:4 A5:10', 0.55)

    def breakbeat(bar, n, v=1.0, busy=False):
        for b in range(n):
            s.beat(
                'kick',
                bar + b,
                {'kick': ['X.........x.....', 'X.x.......x..x..', 'X.........x.....', 'X..x......xx....'][b % 4]},
                v,
                1,
                True,
            )
            s.beat(
                'snare',
                bar + b,
                {'crack': ['....X.......X...', '....X.......X...', '....X.......X...', '....X.......X..x'][b % 4]},
                v,
                1,
                True,
            )
            s.beat('ghost', bar + b, {'crack': ['.......o.-....-.', '.......o.o......', '..-....o.-....o.', '.......o.-.o.o..'][b % 4]}, v)
            s.beat(
                'hat',
                bar + b,
                {'hat': 'x-o-x-o-x-o-x-o-' if busy else 'x.o.x.o.x.o.x.o.', 'open': '..............o.' if b % 2 else '................'},
                v,
            )
            if busy:
                s.beat('hat', bar + b, {'ride': 'x...x...x...x...'}, 0.7)

    drums = lambda bar, n, v=0.8: [
        s.beat('taiko', bar + b, {'odaiko': 'X.....x.....x...', 'nagado': ['................', '..........o.o.xx'][b % 2]}, v)
        for b in range(n)
    ]

    def low(bar, m, text, lo=170, hi=850, v=0.85):  # rhythm in eighths on one root
        s.line(
            'bass',
            lambda k, sec, vel, r, **a: reese(k, sec, vel, r, lo, hi, 1.43),
            bar,
            ' '.join(f'{m}:{t}' if t[0] != 'r' else 'r:' + t[1:] for t in text.split()),
            v,
            tie=0.97,
        )

    # Colour: mist lifting. Soft strings that hardly move while the bass walks under them, koto rain, far voices on the ridge
    s.chords = (
        'Dm Dm Asus Dm Dm Dm BbM Asus Dm C BbM Asus Dm C BbM Asus BbM BbM Asus Asus Gm Gm Asus A7 Dm Dm Asus Dm Dm BbM Asus Dm'.split()
    )
    s.track('mist', 'colour', -6, 0, -8, bands=[('hp', 200)], human=0.02, pump=('kick', 0.3, 0.09))
    s.track('rainL', 'colour', -11, -0.65, -6, human=0.005)
    s.track('rainR', 'colour', -11, 0.65, -6, human=0.005)
    s.track('far', 'colour', -9, 0.1, -3, human=0.02)
    s.track('ride', 'colour', -20, -0.3, human=0.003)
    MIST = {
        'Dm': 'D4 A4 E5 F5',
        'Asus': 'E4 A4 D5 E5',
        'BbM': 'D4 A4 E5 F5',
        'C': 'E4 G4 D5 E5',
        'Gm': 'D4 A4 Bb4 F5',
        'A7': 'E4 G4 C#5 E5',
    }
    for i, c in enumerate(s.chords):
        if i % 2 == 0 or c != s.chords[i - 1]:
            long = 2 if i % 2 == 0 and i + 1 < 32 and s.chords[i + 1] == c else 1
            for m in notes(MIST[c]):
                s.put(
                    'mist', s.at(i, 0), wash(m, long * 240 / s.bpm, 0.8, s.rng, 480 if i < 16 else 420, 1700 if i >= 24 else 1300, 0.3, 0.5)
                )
        up = ladder(c, 62 if i % 2 == 0 else 67, 9)
        order = [0, 2, 4, 3, 5, 4, 6, 5, 7, 6, 8, 6, 5, 4, 3, 1] if i % 2 == 0 else [8, 6, 7, 5, 6, 4, 5, 3, 4, 2, 3, 1, 2, 4, 5, 7]
        for k, q in enumerate(order):
            s.put(
                'rainL' if k % 2 == 0 else 'rainR',
                s.at(i, k / 4),
                koto(up[q], 0.3, (0.62 if k in (0, 6, 12) else 0.42) * (1 + s.rng.normal(0, 0.08)), s.rng),
            )
    s.line('far', aah, 8, 'A4:16 | A4:8 A4:8 | D5:16 | D5:8 E5:8', 0.7, tie=1.02, arch=0)
    s.line('far', aah, 16, 'D5+A5:16 | E5+A5:16 | D5+Bb5:16 | E5+A5:8 E5+G5:8', 0.9, tie=1.02, arch=0)
    s.line('far', aah, 24, 'A5:8 A5:8 | E5:8 F5:8 | A5:8 D5:8 | E5:8 D5:6 r:2', 0.8, tie=1.02, arch=0)
    s.beat('ride', 0, {'ride': 'x.o.x.o.x.o.x.o.'}, 0.8, 16)
    s.beat('ride', 24, {'ride': 'x.o.x.o.x.o.x.o.'}, 0.9, 7)

    # A: the motif, then its answer, running
    roots = 'D2 D2 A1 D2 D2 D2 Bb1 A1'.split()
    for i, m in enumerate(roots):
        low(i, m, '3 r2 1 2' if i % 2 == 0 else '5 1 2')
    breakbeat(0, 8)
    drums(0, 8, 0.75)
    s.beat('shime', 0, {'shime': 'o--o--o-o--o--o-'}, 0.8, 8)
    s.beat('kane', 0, {'kane': 'x...x...', 'kanedead': '..xx..xx'}, 0.7, 8)
    sh(0, "!D4:3 !A4:3 !/F5:2 | E5:3 E5:2 E5:1 E5:1 E5:1 | !E4:3 !Bb4:3 !/A5:2 | F5:2 E5:1 ~D5:3 D4:1 D4:1")
    sh(4, "!D4:3 !A4:3 !/F5:2 | E5:2 F5:1 E5:1 D5:1 Bb4:1 A4:1 F4:1 | D4:1 F4:1 Bb4:1 D5:1 E5:1 F5:1 A5:1 Bb5:1 | !A5:3 F5:1 ~E5:4")
    # A': the flute sings over a shamisen that has stopped being polite
    roots = 'D2 C2 Bb1 A1 D2 C2 Bb1 A1'.split()
    for i, m in enumerate(roots):
        low(8 + i, m, '2 1 r1 2 2' if i % 2 == 0 else '3 1 1 1 2', 200, 1300)
    breakbeat(8, 8, 1, True)
    drums(8, 8, 0.8)
    s.beat('shime', 8, {'shime': 'x-oox-oox-oox-oo'}, 0.7, 8)
    s.beat('kane', 8, {'kane': 'x...x...', 'kanedead': '..xx..xx'}, 0.8, 8)
    for i in range(8):
        a, b = [('D4', 'A4'), ('E4', 'A4'), ('D4', 'Bb4'), ('E4', 'A4')][i % 4]
        top = ['F5', 'E5', 'D5', 'E5', 'A5', 'E5', 'F5', 'E5'][i]
        sh(8 + i, f"!{a}:1 {a}:.5 {a}:.5 {b}:1 !{a}:1 {a}:.5 {a}:.5 {b}:1 !{top}:1 {b}:1", v=0.72)
        sh(8 + i, f"r:3 {b}:.5 {b}:.5 r:2 {top}:2", 'sham2', 0.6)
    s.line(
        'flute',
        bamboo,
        8,
        "D5:3 A5:3 F5:2 | E5:8 | F5:3 A5:3 Bb5:2 | A5:8 | D5:3 A5:3 F5:2 | E5:6 F5:1 E5:1 | D5:3 F5:3 A5:2 | A5:5 r:3",
        0.85,
        tie=1.0,
        mark=True,
    )
    # B: the ridge. Half time, the motif twice as slow, koto falling like rain
    for i, (m, ns) in enumerate(
        zip(
            'Bb1 Bb1 A1 A1 G1 G1 A1 A1'.split(),
            [
                'Bb3 F4 A4 D5 E5 A5',
                'Bb3 F4 A4 D5 F5 A5',
                'A3 E4 A4 Bb4 E5 A5',
                'A3 E4 A4 D5 E5 F5',
                'G3 D4 A4 Bb4 E5 A5',
                'G3 D4 F4 Bb4 D5 A5',
                'A3 E4 Bb4 D5 E5 A5',
                'A3 E4 G4 C#5 E5 A5',
            ],
        )
    ):
        n = ns.split()
        s.line(
            'koto',
            koto,
            16 + i,
            ' '.join(f'{n[k]}:1' for k in ((0, 2, 3, 4, 5, 4, 3, 2) if i % 2 == 0 else (0, 1, 3, 4, 5, 3, 4, 2))),
            0.62,
        )
        low(16 + i, m, '8' if i < 6 else '4 4', 110, 380, 0.8)
    s.line('flute', bamboo, 16, "D5:6 A5:6 F5:4 | ~E5:14 r:2 | E5:6 Bb5:6 A5:4 | F5:6 E5:6 D5:3 r:1", 0.95, tie=1.0, mark=True)
    for b in range(7):
        s.beat(
            'taiko',
            16 + b,
            {'odaiko': 'X.......x.x.....' if b % 2 == 0 else 'X.......x.......', 'ka': '............x.x.' if b % 2 else '................'},
            0.95,
        )
    s.beat('snare', 16, {'crack': '........X.......'}, 0.8, 7, True)
    s.beat('kick', 16, {'kick': 'X...............'}, 0.9, 7, True)
    s.beat('hat', 16, {'hat': 'o...o...o...o...'}, 0.7, 7)
    s.beat('kane', 16, {'kane': 'x.......'}, 0.8, 7)
    s.beat('taiko', 22, {'nagado': '........o.o.o.o.'}, 0.8)
    s.beat('taiko', 23, {'nagado': 'ooooooooxxxxXXXX', 'odaiko': 'X.......X...X...'})
    s.beat('shime', 22, {'shime': '--------oooooooo'})
    s.beat('shime', 23, {'shime': 'ooooooooxxxxxxxx'})
    s.beat('snare', 23, {'crack': '........x.x.xxxx'}, 0.7)
    # C: down the other side, everybody
    roots = 'D2 D2 A1 D2 D2 Bb1 A1 D2'.split()
    for i, m in enumerate(roots[:7]):
        low(24 + i, m, '1 1 1 r1 2 1 1' if i % 2 == 0 else '2 1 2 1 2', 220, 1900, 0.95)
    breakbeat(24, 7, 1, True)
    drums(24, 7, 0.95)
    s.beat('shime', 24, {'shime': 'xooxooxoxooxooxo'}, 0.8, 7)
    s.beat('kane', 24, {'kane': 'x.x.x.x.', 'kanedead': '.x.x.x.x'}, 0.8, 7)
    run = "!D4:1 D4:.5 D4:.5 D4:1 !A4:1 A4:.5 A4:.5 A4:1 !/F5:1 F5:1 | !E5:1 E5:.5 E5:.5 E5:1 F5:1 E5:1 D5:1 A4:1 Bb4:1 | !E4:1 E4:.5 E4:.5 E4:1 !Bb4:1 Bb4:.5 Bb4:.5 Bb4:1 !/A5:1 A5:1 | !F5:1 F5:.5 F5:.5 E5:1 !D5:1 D5:.5 D5:.5 A4:1 F4:1 A4:1"
    sh(24, run, v=0.92)
    sh(24, run, 'sham2', 0.85, oct=-1)
    end = "!D5:1 A4:.5 Bb4:.5 D5:1 !E5:1 D5:.5 E5:.5 F5:1 !A5:1 F5:1 | !Bb5:1 A5:.5 F5:.5 E5:1 !F5:1 E5:.5 D5:.5 Bb4:1 A4:1 F4:1 | [E4 F4 A4]:2 [Bb4 D5 E5]:2 [F5 A5 Bb5]:2 [A5 F5 E5]:2 | !D5:3 !A4:3 !D4:2"
    sh(28, end, v=0.95)
    sh(28, end, 'sham2', 0.85, oct=-1)
    s.line(
        'flute', bamboo, 24, "D5:3 A5:3 F5:2 | E5:8 | E5:3 Bb5:3 A5:2 | F5:3 E5:3 D5:2 | A5:8 | Bb5:6 A5:2 | E5:8 | D5:6 r:2", 0.8, tie=1.0
    )
    low(31, 'D2', '3 3 2', 220, 1900, 0.95)
    s.beat('kick', 31, {'kick': 'X.....X.....X...'}, 1, 1, True)
    s.beat('snare', 31, {'crack': 'X.....X.....X...'}, 0.9, 1, True)
    s.beat('taiko', 31, {'odaiko': 'X.....X.....X...', 'nagado': '..............xx'})
    for b in (0, 8, 24):
        s.beat('hat', b, {'crash': 'X...............'}, 0.9)
    return s
