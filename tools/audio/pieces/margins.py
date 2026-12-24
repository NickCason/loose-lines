"""The Margins: a dance from the edge of an old book, for a wheel fiddle, a shawm, a frame drum and a few monks. Nobody knows who let the drummer in."""

from band import *
from song import ladder, note, notes, Song


def play():
    s = Song('margins', room=hall(1312, 2.1, 5200, 2.0, 0.5))
    s.tint = -1.5
    s.track('frame', 'rhythm', -3, -0.25, -11, human=0.006)
    s.track('edge', 'rhythm', -13, -0.3, -13, human=0.006)
    s.track('jing', 'rhythm', -16, 0.35, -13, human=0.006)
    s.track('kick', 'rhythm', -2, bands=[('lp', 5000)], human=0.003)
    s.track('snare', 'rhythm', -4, 0.05, -20, bands=[('hp', 130), ('pk', 210, 1, 3), ('lp', 6500)], human=0.004)
    s.track('hat', 'rhythm', -12.5, 0.25, bands=[('lp', 9000)], human=0.005)
    s.track('sub', 'rhythm', -3.5, bands=[('hp', 32)], human=0.003, pump=('kick', 0.3, 0.05))
    s.track('drone', 'rhythm', -11, 0, -14, human=0)
    s.track('dog', 'rhythm', -14, 0.12, -16, human=0.003)
    s.track('wheel', 'melody', 0, -0.12, -12, human=0.007)
    s.track('shawm', 'melody', -0.5, 0.15, -11, bands=[('hs', 3500, 0.7, -3)], human=0.007)
    s.track('crumhorn', 'melody', -5, 0.35, -11, human=0.008)
    s.track('choir', 'melody', 1, 0, -3, bands=[('hp', 90)], human=0.012)
    s.track('tower', 'melody', -8, -0.4, -5)
    s.track('monksL', 'colour', -3, -0.4, -3, bands=[('hp', 100)], human=0.02)
    s.track('monksR', 'colour', -3, 0.4, -3, bands=[('hp', 100)], human=0.02)
    s.track('wire', 'colour', -4, 0.3, -7, human=0.006)
    s.track('wire2', 'colour', -6, -0.45, -7, human=0.008)
    s.track('bells', 'colour', -6, -0.1, -5, human=0.004)

    s.chords = 'Dm Dm Em7 Dm Dm C G Am/Dm Dm C F Dm Dm C G Am/Dm Dm Am Em7 Dm Dm Dm Em7 Dm F C G Am'.split()
    crank = s.bpm / 60
    wheel = lambda m, sec, v, rng, slide=0: hurdy(m, sec, v, rng, slide, 0.0, crank)

    # The wheel starts to turn: two strings that never stop, and a buzzing bridge that beats time
    opening = 480 / s.bpm + 0.05
    s.put('drone', s.at(-2, 0), hurdy(38, opening, 0.5, s.rng, -2, 0, crank) + hurdy(45, opening, 0.5, s.rng, -2, 0, crank))
    for i in range(0, 28, 4):
        for m, v in ((38, 0.6), (50, 0.5), (57, 0.5)):
            s.put('drone', s.at(i, 0), hurdy(m, 960 / s.bpm + 0.03, v, s.rng, 0, 0, crank))
    for i in range(-2, 28):
        jerks = 'x..x..x.' if i % 2 == 0 else 'x..x..xx'
        if 16 <= i < 19:
            jerks = 'x.......'
        for k, c in enumerate(jerks):
            if c == 'x':
                s.put('dog', s.at(i, k / 2), dog(62, 0.2, 0.9 if k == 0 else 0.7, s.rng))
    skin = lambda bar, n, v=1.0: (
        s.beat('frame', bar, {'frame': 'X.....x.....x...'}, v, n),
        s.beat('edge', bar, {'edge': '..o.o...x.o...oo'}, v, n),
        s.beat('jing', bar, {'jing': 'x...o...x...o.o.'}, v, n),
    )
    skin(-2, 2, 0.9)
    skin(0, 16)
    s.beat('frame', 16, {'frame': 'X.......o.......'}, 0.9, 3)
    s.beat('jing', 17, {'jing': '........o.......'}, 0.8, 2)
    skin(19, 8)

    # And this is the drummer. He is from another century and does not care
    KICK = 'X..x......X..x..', 'X.....x...X.....', 'X..x......X..x..', 'X.....x..xX.....'
    SNARE = '....X..-.-..X..-', '....X..-.-..X-.-', '....X..-.-..X..-', '....X..-....X.xx'
    HAT = 'x.o.x.oox.o.x.o.', 'x.o.x.o.x.oox.o.'
    for i in [*range(0, 15), *range(20, 27)]:
        s.beat('kick', i, {'kick': KICK[i % 4]}, 0.95, 1, True)
        s.beat('snare', i, {'crack': SNARE[i % 4]}, 0.95, 1, True)
        s.beat('hat', i, {'hat': HAT[i % 2], 'open': '..............x.' if i % 4 == 1 else '................'}, 0.8)
    s.beat('kick', 15, {'kick': 'X..x....X...X...'}, 0.95, 1, True)
    s.beat('snare', 15, {'crack': '....X...x...x...'}, 0.9, 1, True)
    s.beat('kick', 19, {'kick': '..........X..x..'}, 0.9, 1, True)
    s.beat('snare', 19, {'crack': '........x..xx.xX'}, 0.85, 1, True)
    s.beat('kick', 27, {'kick': 'X.......X...X...'}, 1, 1, True)
    s.beat('snare', 27, {'crack': 'X.......X...X.xx'}, 0.9, 1, True)
    s.line(
        'sub',
        glowbass,
        0,
        """D2:3 r:2 D2:1 A1:1 C2:1 | D2:3 r:2 D2:1 F2:1 D2:1 | E2:3 r:2 E2:1 B1:1 D2:1 | D2:3 r:2 A1:1 C2:1 C2:1
        | D2:3 r:2 D2:1 A1:1 B1:1 | C2:3 r:2 C2:1 G1:1 A1:1 | G1:3 r:2 G1:1 B1:1 D2:1 | A1:3 r:1 D2:4
        | D2:2 r:1 D2:1 r:1 F2:1 A2:1 D2:1 | C2:2 r:1 C2:1 r:1 E2:1 G2:1 E2:1 | F1:2 r:1 F2:1 r:1 C2:1 A1:1 C2:1 | D2:2 r:1 D2:1 r:1 A1:1 C2:1 D2:1
        | D2:2 r:1 D2:1 r:1 F2:1 A2:1 D2:1 | C2:2 r:1 C2:1 r:1 E2:1 G2:1 E2:1 | G1:2 r:1 G2:1 r:1 D2:1 B1:1 G1:1 | A1:2 r:2 D2:2 D2:2""",
        0.9,
        tie=0.9,
        arch=0,
        cut=240,
    )
    s.line(
        'sub',
        glowbass,
        20,
        """D2:3 D2:1 r:1 F2:1 D2:1 A1:1 | D2:3 D2:1 r:1 C2:1 A1:1 D2:1 | E2:3 E2:1 r:1 D2:1 B1:1 E2:1 | D2:3 D2:1 r:1 A1:1 C2:1 E2:1
        | F2:3 F2:1 r:1 C2:1 A1:1 C2:1 | C2:3 C2:1 r:1 G1:1 E2:1 C2:1 | G1:3 G1:1 r:1 D2:1 B1:1 G1:1 | A1:2 r:2 A1:2 A1:1 C2:1""",
        0.95,
        tie=0.9,
        arch=0,
        cut=280,
    )

    # First strain: the wheel fiddle tells it, and a bent little horn makes remarks
    s.line(
        'wheel',
        wheel,
        0,
        """D4:3 A4:3 /F5:2 | E5:6 D5:1 E5:1 | E4:3 B4:3 /G5:2 | F5:3 E5:3 D5:2
        | D4:3 A4:3 /F5:2 | E5:3 D5:1 C5:1 D5:1 E5:2 | D5:2 B4:2 G4:2 A4:1 B4:1 | C5:3 B4:1 C5:1 D5:3""",
        0.8,
        tie=1.0,
        mark=True,
    )
    s.line('crumhorn', shawm, 1, "r:5 A3:1' C4:1' D4:1'", 0.7)
    s.line('crumhorn', shawm, 3, "r:4 /D4:1' D4:1' A3:2'", 0.75)
    s.line('crumhorn', shawm, 5, "r:5 G3:1' A3:1' C4:1'", 0.7)
    s.line('crumhorn', shawm, 7, "r:5 F3:1' A3:1' D4:1'", 0.8)
    # Second strain: the shawm, twice, with an open and a closed ending as the dances have
    s.line(
        'shawm',
        shawm,
        8,
        """A5:3 G5:1 F5:2 E5:2 | G5:3 F5:1 E5:2 D5:2 | F5:2 E5:1 F5:1 G5:2 F5:1 E5:1 | D5:2 F5:2 ~E5:4
        | A5:3 G5:1 F5:2 E5:2 | G5:3 F5:1 E5:2 D5:2 | B4:2 D5:1 E5:1 F5:2 E5:1 D5:1 | C5:2 E5:1 C5:1 ~D5:4""",
        0.8,
        tie=0.92,
        mark=True,
    )
    s.line('wheel', wheel, 8, 'D4:8 | C4:8 | C4:8 | D4:4 C4:4 | D4:8 | C4:8 | G4:8 | E4:4 D4:4', 0.42, tie=1.0, arch=0)
    # The page turns: monks, a bell, and for once nobody in a hurry
    s.line('choir', monks, 16, 'D3:3 A3:3 F4:2 | E4:8 | E3:3 B3:3 G4:2 | F4:3 E4:3 D4:2', 0.95, tie=1.0, vowel='o', to='a')
    s.line('choir', monks, 16, 'D3:6 C4:2 | A3:8 | A2:3 E3:3 D4:2 | C4:3 B3:3 A3:2', 0.8, tie=1.0, vowel='o', to='a')
    for bar, m in ((16, 'D4'), (17, 'A4'), (18, 'E4'), (19, 'D4')):
        s.put('tower', s.at(bar, 0), bell(note(m), 1, 0.8, s.rng))
    s.line('wheel', wheel, 19, "r:5 A4:1 B4:1 C5:1", 0.6)
    # Everybody at once
    last = """D5:3 A5:3 /F5:2 | E5:4 F5:1 E5:1 D5:1 C5:1 | E5:3 B5:3 /G5:2 | A5:3 G5:1 F5:1 E5:1 D5:2
        | C5:3 F5:3 /A5:2 | G5:4 A5:1 G5:1 F5:1 E5:1 | D5:3 G5:3 /B5:2 | !A5:4 !E5:2 !C5:2"""
    s.line('shawm', shawm, 20, last, 0.82, tie=0.94, mark=True)
    s.line('wheel', wheel, 20, last, 0.6, -1, tie=1.0)
    s.line('crumhorn', shawm, 21, "r:5 A3:1' C4:1' D4:1'", 0.7)
    s.line('crumhorn', shawm, 23, "r:4 /D4:1' D4:1' A3:2'", 0.75)
    s.line('crumhorn', shawm, 25, "r:5 G3:1' A3:1' C4:1'", 0.7)
    s.put('tower', s.at(20, 0), bell(note('D4'), 1, 0.8, s.rng))

    # Gold leaf: more monks to either side, wire strings, bells
    for tr, line in (
        ('monksL', 'A3:16 | B3:8 A3:8 | A3:8 G3:8 | D4:8 E4:4 D4:4 | A3:8 G3:8 | A3:8 A3:8 | A3:8 G3:8 | B3:8 C4:4 A3:4'),
        ('monksR', 'D3:16 | E3:8 D3:8 | D3:8 E3:8 | G3:8 A3:4 F3:4 | D3:8 E3:8 | C3:8 D3:8 | D3:8 E3:8 | G3:8 E3:4 D3:4'),
    ):
        s.line(tr, monks, 0, line, 0.8, tie=1.0, arch=0, vowel='o', to='a')
    s.line('monksL', monks, 20, 'A3:16 | B3:8 A3:8 | C4:8 C4:8 | D4:8 E4:8', 0.85, tie=1.0, arch=0, vowel='a', to='o')
    s.line('monksR', monks, 20, 'D3:16 | E3:8 D3:8 | F3:8 E3:8 | G3:8 A3:8', 0.85, tie=1.0, arch=0, vowel='a', to='o')
    for i, both in enumerate(s.chords):
        halves = both.split('/')
        for k in range(8):
            c = halves[min(len(halves) - 1, k // 4)]
            up = ladder(c, 62, 9)
            j = [0, 4, 2, 5, 3, 7, 4, 6][k] if i % 2 == 0 else [8, 4, 6, 3, 5, 2, 4, 1][k]
            s.put('wire', s.at(i, k / 2), psaltery(up[j], 0.4, 0.85 if k in (0, 3, 6) else 0.55, s.rng))
            if k in (1, 4, 7):
                s.put('wire2', s.at(i, k / 2 + 0.25), psaltery(up[min(8, j + 2)], 0.4, 0.4, s.rng))
    for bar, text in (
        (3, 'r:4 A5:2 D6:2'),
        (7, 'r:4 D6:2 A5:2'),
        (11, 'r:4 E5:2 A5:2'),
        (15, 'r:4 D6:4'),
        (16, 'D5:8 | A5:8 | E5:8 | D5:4 A5:4'),
        (23, 'r:4 A5:2 D6:2'),
        (27, 'A5:4 E5:2 A5:2'),
    ):
        s.line('bells', bell, bar, text, 0.7, arch=0)
    return s
