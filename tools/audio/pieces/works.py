"""The Works: industrial electro, hammers and pipes."""

from band import *
from song import ladder, note, notes, Song


def play():
    s = Song('works', room=hall(15, 1.9, 5000, 2.2, 0.5))
    s.tint = 3
    s.air = 4
    s.track('kick', 'rhythm', -1.5, human=0)
    s.track('clap', 'rhythm', -6, 0.05, -14, bands=[('hs', 3500, 0.7, 5)], human=0.001)
    s.track('hat', 'rhythm', -7, 0.3, human=0.002)
    s.track('steam', 'rhythm', -7, -0.35, -18, human=0.001)
    s.track('anvil', 'rhythm', -8, 0.45, -9, human=0.002)
    s.track('plate', 'rhythm', -10, -0.45, -10, human=0.002)
    s.track('bass', 'rhythm', -3.5, human=0.0005, bands=[('hp', 34), ('pk', 1300, 0.8, 5), ('hs', 3000, 0.7, 4)], pump=('kick', 0.55, 0.07))
    s.track('pipes', 'melody', -2, 0.1, -8, bands=[('hp', 120), ('hs', 1800, 0.7, 6)], human=0.003, pump=('kick', 0.2, 0.08))
    s.track('lead', 'melody', 0, -0.1, -13, bands=[('hs', 2400, 0.7, 8)], human=0.002, pump=('kick', 0.25, 0.08))
    s.track('stab', 'melody', -7, 0.35, -12, bands=[('hs', 2400, 0.7, 5)], human=0.001)
    s.track('horn', 'melody', -6, -0.3, -5, human=0.01)
    s.track('hum', 'melody', -14, 0, -14, pump=('kick', 0.6, 0.1))
    s.track('dial', 'melody', -7, -0.35, -7, human=0.003)

    def seq(bar, m, pat='0.0+0.+00.0+0.b.', v=0.85, hi=1500):  # sixteenths: 0 root, + octave, b flat second, 5 fifth, 7 flat seventh
        for i, c in enumerate(pat):
            if c != '.':
                s.put(
                    'bass',
                    s.at(bar, i / 4),
                    ebm(
                        note(m) + {'0': 0, '+': 12, 'b': 1, '5': 7, '7': 10}[c],
                        60 / s.bpm / 4 * 0.85,
                        v * (1 if i % 4 else 0.92) * (1.1 if c == '+' else 1),
                        s.rng,
                        hi,
                    ),
                )

    four = lambda bar, n: s.beat('kick', bar, {'boom': 'X...X...X...X...'}, 1, n, True)
    metal = lambda bar, n, v=1.0: (
        s.beat('anvil', bar, {'anvil': 'x.....x.....x...'}, v, n, True),
        s.beat('plate', bar, {'plate': '..........x...o.'}, v, n),
    )
    tops = lambda bar, n, v=1.0: (
        s.beat('hat', bar, {'hat': 'o-x-o-x-o-x-o-xo'}, v, n),
        s.beat('steam', bar, {'steam': '..x...x...x...x.'}, v, n),
    )

    # Intro: the shift starts
    metal(-2, 2)
    s.beat('kick', -2, {'boom': 'X.......X.......'}, 1)
    s.beat('kick', -1, {'boom': 'X...X...X.X.XX..'}, 0.95)
    s.line('pipes', pipe, -2, '!D3:3 !A3:3 !F4:2 | !E4:8', 0.95, mark=True)
    s.beat('steam', -1, {'steam': '............xxXX'})
    s.line(
        'hum', lambda m, sec, v, r: v * 0.5 * morph(saws(hz(m), sec, (-7, 0, 6), r), np.linspace(120, 900, int(sec * SR))), -2, 'D2:16', 0.8
    )

    roots = ['D2', 'D2', 'Eb2', 'D2', 'D2', 'D2', 'Bb1', 'A1']
    s.chords = 'Dm Dm Eb Dm Dm Dm Bb A Dm Dm Bb Bb Gm Gm A7 A7 Dm Dm Eb Dm Dm Dm Bb A'.split()
    # Colour: the lamps come on. Wide soft chords that breathe with the kick, sparks running up the gantries, far voices
    s.track('glow', 'colour', -5, 0, -9, bands=[('hp', 180), ('hs', 2500, 0.7, 3)], human=0.004, pump=('kick', 0.5, 0.11))
    s.track('sparkL', 'colour', -11, -0.6, -7, human=0.001)
    s.track('sparkR', 'colour', -11, 0.6, -7, human=0.001)
    s.track('far', 'colour', -10, 0, -4, human=0.02)
    GLOW = {
        'Dm': 'D4 A4 E5 F5',
        'Eb': 'Eb4 Bb4 D5 G5',
        'Bb': 'D4 Bb4 C5 F5',
        'A': 'C#4 A4 B4 E5',
        'A7': 'E4 A4 C#5 G5',
        'Gm': 'D4 Bb4 D5 A5',
    }
    for i, c in enumerate(s.chords):
        for m in notes(GLOW[c]):
            s.put('glow', s.at(i, 0), wash(m, 240 / s.bpm * 0.98, 0.8, s.rng, 700, 2900 if i >= 16 else 2100, 0.06, 0.18))
        up = ladder(c, 69, 8)
        for k in range(16):
            if 8 <= i < 12 and k % 2:
                continue
            q = [0, 3, 2, 5, 4, 7, 5, 3, 1, 4, 3, 6, 5, 7, 6, 4][(k + (i % 2) * 8) % 16]
            s.put(
                'sparkL' if k % 2 else 'sparkR',
                s.at(i, k / 4),
                spark(up[q], 0.12, (0.8 if k in (0, 6, 12) else 0.5) * (1 + s.rng.normal(0, 0.06)), s.rng),
            )
    s.line('far', aah, 8, 'A5:16 | F5+Bb5:16 | G5+Bb5:16 | G5+C#6:8 E5+A5:8', 0.8, tie=1.02, arch=0)
    s.line('far', aah, 16, 'A5:16 | G5:8 A5:8 | A5:16 | F5:8 E5:8', 0.8, tie=1.02, arch=0)

    # A: pipes carry the motif, low, over the sequence
    four(0, 8)
    metal(0, 8)
    tops(0, 8)
    s.beat('clap', 0, {'clap': '....x.......x...'}, 0.9, 7, True)
    for i, m in enumerate(roots):
        seq(i, m, '0.0+0.+00.0+0.b.' if m == 'D2' else '0.0+0.+00.0+0.5.')
    s.line(
        'pipes',
        pipe,
        0,
        "!D3:3 !A3:3 !F4:2 | E4:6 D4:1 E4:1 | !Eb3:3 !Bb3:3 !G4:2 | F4:3 E4:3 D4:2 | !D3:3 !A3:3 !F4:2 | E4:4 r:2 D4:1 E4:1 | F4:3 D4:3 Bb3:2 | C#4:3 E4:3 A3:2",
        0.9,
        tie=2.0,
        mark=True,
    )
    s.line('lead', blade, 5, "r:4 D5:1' D5:1' E5:1 F5:1", 0.5)
    s.line('lead', blade, 7, "r:2 A4:1' A4:1' C#5:1 E5:1 /G5:2", 0.6)
    s.beat('clap', 7, {'clap': '....x.......x.xx'}, 0.9, 1, True)
    # B: the hall at night. Drums go; horns, dials and the hum; then the hammers come back one by one
    pads = ['D3 A3 F4', 'D3 A3 F4', 'Bb2 F3 D4', 'Bb2 F3 D4', 'G2 D3 Bb3', 'G2 D3 Bb3', 'A2 E3 C#4', 'A2 E3 C#4']
    for i in range(0, 8, 2):
        s.line('horn', horn, 8 + i, pads[i].replace(' ', '+') + ':15', 0.8)
        s.line(
            'hum',
            lambda m, sec, v, r: v
            * 0.5
            * morph(saws(hz(m), sec, (-7, 0, 6), r), 150 * 6 ** np.linspace(i / 8, i / 8 + 0.25, int(sec * SR))),
            8 + i,
            roots[0].replace('D2', pads[i].split()[0]) + ':16',
            0.8,
        )
    s.line(
        'dial',
        vibes,
        8,
        "D5:3 A5:3 F6:2 | E6:6 D6:1 C6:1 | D5:3 A5:3 F6:2 | E6:8 | Bb4:3 D5:3 G5:2 | F5:3 E5:3 D5:2 | C#5:3 E5:3 A5:2 | G5:2 E5:2 C#5:2 A4:2",
        0.8,
        tie=1.5,
        mark=True,
    )
    for i in range(8):
        seq(
            8 + i,
            pads[i].split()[0].replace('3', '2').replace('G2', 'G1').replace('Bb2', 'Bb1').replace('A2', 'A1'),
            '0..0..0...0.....' if i < 4 else '0..0..0.0.0.0.00',
            0.6 + 0.04 * i,
            250 + 170 * i,
        )
    s.beat('hat', 8, {'hat': '..o...o...o...o.'}, 0.7, 8)
    s.beat('plate', 8, {'plate': '............o...'}, 0.8, 4)
    s.beat('anvil', 10, {'anvil': '......o.........'}, 0.8, 2)
    s.beat('kick', 12, {'boom': 'X.......X.......'}, 0.85, 2, True)
    s.beat('kick', 14, {'boom': 'X...X...X...X...'}, 0.9, 1, True)
    metal(12, 3, 0.9)
    s.beat('clap', 14, {'clap': '....o...o.o.o.o.'}, 0.7)
    s.beat('clap', 15, {'clap': 'o.o.o.o.xxxxXXXX'}, 0.7)
    s.beat('steam', 15, {'steam': 'o.o.o.o.xxxxxxxx'})
    s.beat('kick', 15, {'boom': 'X...X...X.......'}, 0.95, 1, True)
    # A': the saw joins the pipes, chords on the off-beat, bass in fifths
    four(16, 7)
    metal(16, 7)
    tops(16, 7, 1.1)
    s.beat('clap', 16, {'clap': '....X.......X...'}, 1, 7, True)
    s.beat('hat', 16, {'open': '..x...x...x...x.'}, 0.6, 7)
    for i, m in enumerate(roots[:7]):
        seq(16 + i, m, '0+0+0.+00+0+5.7+', 0.95, 2600)
    top = "!D4:3 !A4:3 !/F5:2 | ~E5:6 D5:1 E5:1 | !Eb4:3 !Bb4:3 !/G5:2 | F5:3 E5:3 D5:2 | !D4:3 !A4:3 !/F5:2 | E5:3 F5:1 E5:1 D5:1 C5:1 A4:1 | !/Bb4:3 D5:3 F5:2 | !E5:3 !C#5:3 !A4:2"
    s.line('lead', blade, 16, top, 0.85, mark=True)
    s.line('pipes', pipe, 16, top, 0.85, -1, tie=2.0)
    for i, c in enumerate(['A3 D4 F4', 'A3 D4 F4', 'Bb3 Eb4 G4', 'A3 D4 F4', 'A3 D4 F4', 'A3 C4 F4', 'Bb3 D4 F4']):
        for bt in (0.5, 1.5, 2.5, 3.5):
            s.chord('stab', blade, 16 + i, bt, notes(c), 0.11, 0.7, 0)
    s.beat('kick', 23, {'boom': 'X.....X.....X...'}, 1, 1, True)
    s.beat('clap', 23, {'clap': 'X.....X.....X...'}, 1, 1, True)
    s.beat('anvil', 23, {'anvil': 'X.....X.....X...'}, 1, 1, True)
    s.beat('steam', 23, {'steam': '..............xX'})
    seq(23, 'A1', '0.....+.....0...', 1.0, 2600)
    s.line('horn', horn, 23, 'A2+E3+C#4:6', 0.7)
    return s
