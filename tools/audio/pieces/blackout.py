"""Blackout: the power is out. One pulse, somewhere a heart, and the ghost of a tune. Then somebody drifts, and the lights come back."""

from band import *
from song import ladder, notes, Song


def play():
    s = Song('blackout', room=hall(31, 2.7, 4200, 2.4, 0.4))
    s.tint = -0.5
    s.air = 3
    s.tellers = ('ghost', 'wall', 'lead')
    dotted = echo(s.bpm, 0.75, 0.52, 8, 2100, 0.8)
    s.track('pulse', 'pulse', -8.5, 0, -13, human=0.001)
    s.track('heart', 'pulse', -10, 0, -16, human=0.002)
    s.track('hum', 'pulse', -20, 0.1, -12)
    s.track('tube', 'pulse', -21, 0.55, -7, human=0.006)
    s.track('ghost', 'pulse', -11, -0.2, -3, (dotted, -5), bands=[('hp', 260), ('lp', 2300)], human=0.012)
    s.track('kick', 'band', -2.5, human=0.001)
    s.track('snare', 'band', -3.5, 0.03, -13, human=0.002)
    s.track('toms', 'band', -5.5, -0.15, -11, human=0.003)
    s.track('hat', 'band', -15, 0.3, -20, human=0.004)
    s.track('bass', 'band', -3.5, bands=[('hp', 34), ('pk', 900, 0.8, 3)], human=0.002, pump=('kick', 0.35, 0.07))
    s.track('wall', 'band', -4.5, 0.12, -9, bands=[('hp', 170)], human=0.003, pump=('kick', 0.3, 0.09))
    s.track('lead', 'colour', 0, -0.06, -9, (dotted, -10), bands=[('hp', 200)], human=0.006)
    s.track('sky', 'colour', -5.5, 0, -7, bands=[('hp', 220)], human=0.006, pump=('kick', 0.42, 0.12))
    s.track('climb', 'colour', -14, 0, -10, human=0)
    s.track('signL', 'colour', -12, -0.65, -8, human=0.001)
    s.track('signR', 'colour', -12, 0.65, -8, human=0.001)

    s.chords = 'Dm9 Dm9 Em Gm9 Dm9 C Bb A7 Bb C Dm9 Dm9 Gm9 BbM Asus A7 Dm9 Dm9 Em Bb Gm9 C Asus A7'.split()

    # One pulse. It hardly leaves its note; the chord moves round it, and the filter breathes over eight bars
    LOW = {
        'Em': 'D3 G3 Bb3 E4',
        'Dm9': 'D3 A3 D4 F4',
        'BbM': 'D3 Bb3 D4 F4',
        'Bb': 'D3 Bb3 D4 F4',
        'C': 'D3 G3 C4 E4',
        'Gm9': 'D3 G3 Bb3 F4',
        'Asus': 'E3 A3 D4 E4',
        'A7': 'E3 A3 C#4 G4',
    }
    STEP = '0.00.00.0.00.020', '0.00.00.0.10.231'
    for i in range(-2, 24):
        tones = notes(LOW[s.chords[i] if i >= 0 else 'Dm9'])
        for k, c in enumerate(STEP[i % 2]):
            if c == '.':
                continue
            breath = 0.5 - 0.5 * np.cos(2 * np.pi * (i + k / 16) / 8)
            loud = 0.9 if k in (0, 6, 12) else 0.62
            s.put(
                'pulse',
                s.at(i, k / 4),
                glowbass(tones[int(c)], 0.105, loud * (0.4 + 0.3 * (i + 2) if i < 0 else 1), s.rng, 260 + 620 * breath, 1.3, 0.35),
            )
        s.beat('heart', i, {'boom': 'x..o............' if i % 4 != 3 else 'x..o......-.....'}, 0.7)
    for i in range(0, 24, 4):
        s.line('hum', hum, i, 'A1:31', 0.7, arch=0)
    for bar, flicker in (
        (-2, '......x.x.......'),
        (2, '...........o....'),
        (7, '....x.xo........'),
        (13, '..........o.....'),
        (19, '.......xx.......'),
    ):
        s.beat('tube', bar, {'tube': flicker})
    s.line('ghost', aah, 0, 'D4:3 A4:3 F5:2 | E5:8 | E4:3 Bb4:3 G5:2 | F5:3 E5:3 D5:2', 0.7, tie=1.1)
    s.line('ghost', vibes, 5, 'r:3 G5:3 E5:2 | D5:6 F5:2 | E5:3 C#5:3 A4:2', 0.6, tie=1.0)
    s.line('ghost', aah, 10, 'A4:3 F5:3 D5:2 | E5:8', 0.6, tie=1.1)
    s.line('ghost', vibes, 13, 'r:4 F5:2 D5:2 | E5:3 D5:3 A4:2 | C#5:4 A4:4', 0.6, tie=1.0)
    s.line('ghost', aah, 16, 'D4:3 A4:3 F5:2 | E5:8 | E4:3 Bb4:3 A5:2 | G5:3 F5:3 D5:2', 0.7, tie=1.1)
    s.line('ghost', vibes, 21, 'r:2 E5:3 G5:3 | A5:8', 0.6, tie=1.0)

    # The power comes back: big drums, a bass that walks, and a wall of saws that knows the tune
    s.beat('toms', -1, {'simhi': '........x.x.....', 'simlo': '............x.xx'}, 0.9)
    s.beat('kick', -2, {'bigkick': 'X...............'}, 0.9, 1, True)
    GROOVE = ['X.....x.X.......', 'X.....x.X..x....', 'X.....x.X.......', 'X..x..x.X.......']
    for i in list(range(0, 15)) + [20, 21, 22]:
        fill = i in (3, 7, 11)
        s.beat('kick', i, {'bigkick': GROOVE[i % 4]}, 0.95, 1, True)
        s.beat('snare', i, {'gated': '....X.......X...'}, 0.95, 1, True)
        s.beat('hat', i, {'hat': 'x.o.x.o.x.o.x.oo', 'open': '..........o.....' if 8 <= i < 15 else '................'}, 0.8)
        if fill:
            s.beat('toms', i, {'simhi': '..........xx....', 'simlo': '..............xx'}, 0.8)
    s.beat('kick', 15, {'bigkick': 'X.......X.......'}, 0.95, 1, True)
    s.beat('snare', 15, {'gated': '....X.......x.xX'}, 0.9, 1, True)
    s.beat('toms', 15, {'simhi': '........xx..x...', 'simlo': '..........xx..xx'}, 0.95)
    # stop-time: the whole street flickers
    for i in (16, 18):
        s.beat('kick', i, {'bigkick': 'X.........X.....'}, 1, 1, True)
        s.beat('snare', i, {'gated': '..........X.....'}, 0.7, 1, True)
        s.beat('kick', i + 1, {'bigkick': '......X.........'}, 1, 1, True)
        s.beat('snare', i + 1, {'gated': '......X.....X...'}, 0.85, 1, True)
        s.beat('hat', i, {'hat': 'x.o.x.o.x.o.x.o.'}, 0.7, 2)
    s.beat('toms', 19, {'simhi': '........x.xx....', 'simlo': '............x.xx'}, 0.9)
    s.beat('kick', 23, {'bigkick': 'X...X...X.X.X...'}, 0.95, 1, True)
    s.beat('snare', 23, {'gated': '....x...x.x.xxXX'}, 0.9, 1, True)
    s.beat('toms', 23, {'simhi': '..xx..xx........', 'simlo': '..........xx.xxx'}, 0.9)

    walk = """D2:1 D2:1 D3:1 D2:1 F2:1 F2:1 A2:1 C#2:1 | C2:1 C2:1 C3:1 C2:1 E2:1 E2:1 G2:1 B1:1 | Bb1:1 Bb1:1 Bb2:1 Bb1:1 D2:1 D2:1 F2:1 F#2:1 | G2:1 G2:1 G1:1 G2:1 Bb2:1 A2:1 G2:1 E2:1
        | D2:1 D2:1 D3:1 D2:1 F2:1 F2:1 A2:1 B1:1 | C2:1 C2:1 C3:1 C2:1 E2:1 G2:1 A2:1 B1:1 | Bb1:1 Bb1:1 Bb2:1 Bb1:1 D2:1 F2:1 G2:1 G#2:1 | A2:1 A2:1 A1:1 A2:1 G2:1 E2:1 C#2:1 A1:1
        | Bb1:1 Bb1:1 Bb2:1 Bb1:1 D2:1 D2:1 F2:1 B1:1 | C2:1 C2:1 C3:1 C2:1 E2:1 E2:1 G2:1 C#2:1 | D2:1 D2:1 D3:1 D2:1 A2:1 A2:1 C3:1 C#3:1 | D3:1 C3:1 A2:1 F2:1 D2:1 F2:1 A2:1 F#2:1
        | G2:1 G2:1 G1:1 G2:1 Bb2:1 A2:1 G2:1 B1:1 | Bb1:1 Bb1:1 Bb2:1 Bb1:1 D2:1 F2:1 G2:1 G#2:1 | A2:1 A2:1 A1:1 A2:1 D3:1 C3:1 A2:1 G2:1 | A1:1 A1:1 C#2:1 E2:1 G2:1 E2:1 C#2:1 A1:1"""
    s.line('bass', glowbass, 0, walk, 0.85, tie=0.8, arch=0, cut=330)
    s.line(
        'bass', glowbass, 16, 'D2:4 r:1 D2:3 | r:3 C2:4 D2:1 | Bb1:4 r:1 Bb1:3 | r:3 Bb1:2 A1:1 Ab1:1 F1:1', 0.9, tie=0.95, arch=0, cut=380
    )
    s.line(
        'bass',
        glowbass,
        20,
        'G1:1 G1:1 G2:1 G1:1 Bb1:1 Bb1:1 B1:1 B1:1 | C2:1 C2:1 C3:1 C2:1 E2:1 E2:1 G2:1 G#2:1 | A2:1 A2:1 A1:1 A2:1 D2:1 D2:1 E2:1 E2:1 | A1:2 A1:2 A1:1 A1:1 A1:1 C#2:1',
        0.9,
        tie=0.8,
        arch=0,
        cut=400,
    )
    s.line(
        'wall',
        shutter,
        0,
        "D4:3 A4:3 F5:2 | E5:7 r:1 | E4:3 Bb4:3 G5:2 | F5:3 E5:3 D5:2 | D4:3 A4:3 F5:2 | G5:6 F5:1 E5:1 | D5:3 F5:3 A5:2 | G5:3 E5:3 C#5:2",
        0.72,
    )
    BLOCK = {
        'Bb': 'F4 Bb4 D5',
        'C': 'G4 C5 E5',
        'Dm9': 'F4 A4 D5',
        'Em': 'E4 G4 Bb4',
        'Gm9': 'F4 Bb4 D5',
        'BbM': 'F4 A4 D5',
        'Asus': 'E4 A4 D5',
        'A7': 'E4 A4 C#5',
    }
    for i in range(8, 16):
        for k, long in ((0, 0.4), (1.5, 0.16), (3, 0.3)) if i % 2 == 0 else ((0.5, 0.16), (2, 0.4), (3.5, 0.2)):
            s.chord('wall', shutter, i, k, notes(BLOCK[s.chords[i]]), long, 0.62, 0)
    for i in (16, 18):
        for bar, k, long in ((i, 0, 1.1), (i, 2.5, 0.5), (i + 1, 1.5, 0.9)):
            s.chord('wall', shutter, bar, k, notes(BLOCK[s.chords[bar]]), long, 0.9, 0)
    s.line(
        'wall',
        shutter,
        20,
        'Bb4+D5:3 Bb4+D5:3 G4+D5:2 | C5+E5:3 C5+E5:3 G4+E5:2 | D5+A5:3 D5+A5:3 D5+A5:2 | C#5+A5:2 C#5+A5:2 E5+A5:1 E5+A5:1 G5+A5:2',
        0.72,
    )

    # And the signs: a voice of bent glass over everything, soft light, and small lamps running along the roofs
    s.line(
        'lead',
        neonlead,
        1,
        'r:4 A5:2 G5:1 F5:1 | E5:6 D5:1 E5:1 | /F5:3 G5:3 A5:2 | A5:8 | /G5:3 E5:3 C5:2 | D5:3 F5:3 A5:2 | G5:3 E5:3 C#5:2',
        0.72,
    )
    s.line(
        'lead',
        neonlead,
        8,
        'F5:3 Bb5:3 //D6:2 | ~C6:6 A5:1 G5:1 | A5:3 F5:3 D5:2 | ~E5:6 D5:1 E5:1 | F5:3 D5:3 Bb4:2 | /A5:6 G5:1 F5:1 | E5:3 A5:3 //D6:2 | ~C#6:5 A5:1 G5:1 E5:1',
        0.85,
        mark=True,
    )
    s.line(
        'lead',
        neonlead,
        16,
        'D5:3 A5:3 //F6:2 | ~E6:7 r:1 | E5:3 Bb5:3 //G6:2 | F6:3 E6:3 D6:2 | ~D6:6 C6:1 Bb5:1 | C6:3 G5:3 E5:2 | ~D5:8 | C#5:2 E5:2 G5:2 A5:2',
        0.8,
        mark=True,
    )
    # The soft light never holds a note right beside one of the tune's
    SKY = (
        'D4 F4 A4 C5|D4 F4 A4 C5|D4 G4 Bb4 D5|D4 F4 A4 D5|D4 F4 A4 C5|E4 G4 C5 D5|D4 F4 Bb4 C5|E4 G4 A4 C#5|'
        'D4 F4 Bb4 C5|E4 G4 C5 D5|D4 F4 A4 C5|C4 F4 A4 D5|D4 F4 Bb4 D5|D4 F4 A4 C5|D4 E4 A4 D5|E4 G4 A4 C#5|'
        'D4 F4 A4 C5|D4 F4 A4 C5|D4 G4 Bb4 D5|D4 F4 Bb4 C5|D4 F4 Bb4 D5|E4 G4 C5 D5|D4 E4 A4 D5|E4 G4 A4 C#5'
    ).split('|')
    for i in (7, 15, 23):
        s.put('climb', s.at(i, 0), surge(240 / s.bpm, 0.8, s.rng))
    for i, c in enumerate(s.chords):
        for m in notes(SKY[i]):
            s.put('sky', s.at(i, 0), wash(m, 240 / s.bpm * 1.02, 0.8, s.rng, 520, 2100 if 8 <= i < 16 else 1500, 0.12, 0.35))
        lamps = ladder(c, 74, 8)
        for k in range(16):
            j = [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 7, 4, 6, 5, 3][k] if i % 2 == 0 else [7, 5, 3, 6, 4, 2, 5, 3, 1, 4, 2, 0, 3, 1, 2, 4][k]
            s.put('signL' if k % 2 else 'signR', s.at(i, k / 4), spark(lamps[j], 0.1, 0.75 if k in (0, 3, 6, 9, 12) else 0.42, s.rng))
    return s
