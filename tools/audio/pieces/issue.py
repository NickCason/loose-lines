"""Issue No. 1: a chase in forty bars. Somebody is running, somebody is running after him, and the band is late for both."""

from band import *
from song import notes, Song


def play():
    s = Song('issue', room=hall(8, 0.75, 6500, 0.9, 0.7))
    s.tint = 2.5
    s.track('bass', 'rhythm', -2.5, 0, -22, bands=[('hp', 38), ('pk', 800, 1, 4)], human=0.006)
    s.track('kick', 'rhythm', -8, human=0.003)
    s.track('snare', 'rhythm', -8.5, 0.05, -15, human=0.004)
    s.track('ride', 'rhythm', -14, 0.4, human=0.005)
    s.track('bongo', 'rhythm', -4.5, -0.4, -14, human=0.005)
    s.track('choke', 'rhythm', -8, 0.25, -12, human=0.002)
    s.track('organ', 'rhythm', -7.5, 0.3, -14, bands=[('hp', 200)], human=0.004)
    s.track('trumpets', 'melody', 0, -0.12, -10, bands=[('hs', 3800, 0.7, -1)], human=0.006)
    s.track('second', 'melody', -4, 0.15, -10, human=0.008)
    s.track('trombones', 'melody', -2, 0.35, -11, human=0.008)
    s.track('solo', 'melody', -0.5, -0.05, -9, human=0.012, lag=0.008)
    s.track('strings', 'colour', -3.5, -0.3, -7, bands=[('hp', 240)], human=0.008)
    s.track('strings2', 'colour', -5, 0.45, -7, bands=[('hp', 240)], human=0.01)
    s.track('twang', 'colour', -4, 0.4, -14, (spring(8), -9), bands=[('hp', 120)], human=0.006)
    s.track('bones', 'colour', -8, -0.45, -12, human=0.004)

    s.chords = (
        'Dm6 Dm6 Em Dm6 Dm6 G13 Bb13 A7/Dm6 Gm9 Gm9 Dm6 Dm6 Em A7 Dm6 A7 Gm9 C13 F BbM Em A13 Dm9 Dm9/A7 '
        'Dm6 Dm6 Eb Eb E7 E7 A7 A7 Dm6 Dm6 Em Dm6 Dm6 G13 Bb13/A7 A7'
    ).split()
    # The bass never stops running. It gets four bars alone with the bongos before anybody else dares
    run = """D2 F2 A2 F2|D2 C2 B1 F2|E2 G2 Bb2 Eb2|D2 A1 B1 C#2|D2 F2 A2 Ab2|G2 F2 D2 B1|Bb1 D2 F2 Ab2|A2 E2 D2 F#2
        |G2 D2 Bb1 D2|G1 Bb1 D2 C#2|D2 F2 A2 F2|D2 C2 B1 F2|E2 G2 Bb2 G#2|A2 G2 E2 C#2|D2 F2 B1 Bb1|A1 C#2 E2 F#2
        |G2 F2 D2 Db2|C2 E2 G2 E2|F2 A2 C2 B1|Bb1 D2 F2 D#2|E2 G2 Bb2 G#2|A2 G2 E2 C#2|D2 F2 A2 C#2|D2 F2 A1 C#2
        |D2 D2 A1 C2|D2 D2 A1 D2|Eb2 Eb2 Bb1 Db2|Eb2 Eb2 Bb1 Eb2|E2 E2 B1 D2|E2 E2 B1 G#2|A2 G2 E2 C#2|A1 B1 C#2 C#2
        |D2 F2 A2 F2|D2 C2 B1 F2|E2 G2 Bb2 Eb2|D2 A1 B1 C#2|D2 F2 A2 Ab2|G2 F2 D2 B1|Bb1 F2 E2 Bb1""".split('|')
    for i, four in enumerate(run):
        s.line('bass', upright, i, ' '.join(m + ':2' for m in four.split()), 0.82, tie=0.93, arch=0)
        if i % 4 == 1:
            s.line('bass', upright, i, 'r:7 ' + four.split()[3] + ':1', 0.45, tie=0.5, arch=0)
    s.line('bass', upright, -2, 'D2:2 F2:2 A2:2 F2:2 | D2:2 C2:2 B1:2 C#2:2', 0.8, tie=0.93, arch=0)
    s.line('bass', upright, 39, 'A1:3 C#2:3 E2:2', 0.95, tie=0.8, arch=0)

    HANDS = ({'bongohi': 'Xox.xox.', 'bongolo': '......xx'}, {'bongohi': 'Xoxxxo..', 'bongolo': '...o..xx'})
    for i in range(-4, 40):
        if i == 39:
            continue
        s.beat('bongo', i, HANDS[i % 2], 0.9 if i >= 0 else 1)
    # and in the chase through the panels they have the floor
    for i, wild in (
        (24, {'bongohi': '...xxxxoxxox', 'bongolo': 'X..........x'}),
        (25, {'slap': 'x.....x.....', 'bongohi': '.xx.xx.xxoxo'}),
        (26, {'bongohi': '...x.xx.xxxx', 'bongolo': 'X...x..x....'}),
        (27, {'slap': '...x.....x..', 'bongohi': 'xxx.xx.x..xx'}),
        (28, {'bongohi': '...xxxxxxoxo', 'bongolo': 'X..........x'}),
        (29, {'slap': 'x.....x..x..', 'bongohi': '.xx.xx.xx.xx'}),
        (30, {'bongohi': 'xxxxxxxxxxxx', 'bongolo': 'x..x..x..x..'}),
        (31, {'bongohi': 'x.xx.xx.xx.x', 'bongolo': '.x..x..x..x.'}),
    ):
        s.beat('bongo', i, wild, 0.95)
    for i in [*range(0, 24), *range(32, 39)]:
        s.beat('ride', i, {'ride': 'x.xxx.xx'}, 0.85 if i < 16 else 1)
        s.beat('kick', i, {'kick': 'x...x..o' if i % 2 else 'x..ox...'}, 0.8)
        s.beat('snare', i, {'crack': '..x...x.' if i % 4 != 3 else '..x..xxo'}, 0.8)
    s.beat('snare', -1, {'crack': '....oxxX'}, 0.8)
    s.beat('snare', 31, {'crack': 'o-x-x-xx'}, 0.8)
    s.beat('kick', -4, {'kick': 'X.......'})
    # Everybody stops at once, and a hand closes on the cymbal
    HITS = ((-4, 0), (-3, 2.5), (7, 1.5), (24, 0), (25, 1.5), (26, 0), (27, 2.5), (28, 0), (29, 1.5), (30, 0), (39, 0), (39, 1.5), (39, 3))
    for bar, b in HITS:
        s.put('choke', s.at(bar, b), hit('choke', 1, s.rng), True)
        s.put('kick', s.at(bar, b), hit('kick', 1, s.rng))
        s.put('snare', s.at(bar, b), hit('crack', 0.9, s.rng))
    for bar in (0, 16, 32):
        s.put('choke', s.at(bar, 0), hit('crash', 0.55, s.rng))

    HOLD = {
        'Dm6': 'F4 A4 B4 D5',
        'Dm9': 'F4 A4 C5 E5',
        'Em': 'G4 Bb4 D5 E5',
        'G13': 'F4 A4 B4 E5',
        'Bb13': 'Ab4 C5 D5 G5',
        'A7': 'G4 Bb4 C#5 E5',
        'A13': 'G4 C#5 F#5',
        'Gm9': 'F4 Bb4 D5',
        'C13': 'Bb4 D5 E5',
        'F': 'A4 C5 E5',
        'BbM': 'A4 D5 F5',
        'Eb': 'G4 Bb4 D5 F5',
        'E7': 'G#4 B4 D5',
    }
    chord = lambda bar, b: s.chords[bar].split('/')[min(len(s.chords[bar].split('/')) - 1, int(b // 2))]
    for i in [*range(0, 24), *range(32, 38)]:
        for b, long, v in ((1.5, 0.11, 0.85), (3.5, 0.16, 0.7)) if i % 2 == 0 else ((0.5, 0.1, 0.7), (2.5, 0.22, 0.85)):
            s.chord('organ', organ, i, b, notes(HOLD[chord(i, b)]), long, v, 0)
    for bar, b in HITS[2:]:
        s.chord('organ', organ, bar, b, notes(HOLD[chord(bar, b)]), 0.16, 1, 0)

    # The trumpets shout the tune
    s.line('trumpets', section, -4, "D5:1'", 1.0, fall=5)
    s.line('trombones', section, -4, "D3+A3:1'", 1.0)
    s.line('trumpets', section, -3, "r:5 /D5+F5:2", 0.95, fall=7)
    s.line(
        'trumpets',
        section,
        0,
        """!D4:3 !A4:3 !/F5:2 | ~E5:5 r:1 D5:1' E5:1' | !E4:3 !Bb4:3 !/G5:2 | F5:2 E5:1 ~D5:3 r:2
        | !D4:3 !A4:3 !/F5:2 | A5:2 G5:1 F5:1 D5:1 B4:1' r:2 | /Bb4:3 D5:3 F5:2 | E5:1 C#5:1 A4:1' !D5:1' r:4""",
        0.88,
        mark=True,
    )
    # The trombones have a plan, the trumpets have an opinion about it
    s.line(
        'trombones',
        section,
        8,
        """G3:1' r:1 Bb3:1' D4:2 C4:1' Bb3:1' G3:1' | r:8 | D3:1' r:1 F3:1' A3:2 G3:1' F3:1' D3:1' | r:8
        | E3:1' r:1 G3:1' Bb3:2 D4:1' Bb3:1' G3:1' | A3:3 C#4:3 E4:2 | D4:1' r:1 A3:1' F3:2 r:3 | r:2 A3:1' C#4:1' E4:2 G4:2""",
        0.9,
    )
    for bar, text in ((9, "r:4 D5+Bb4:1' F5+D5:1' /A5+F5:2"), (11, "r:4 A4+F4:1' D5+B4:1' /F5+D5:2")):
        s.line('trumpets', section, bar, text, 0.85, fall=4)
    s.line('trumpets', section, 13, "r:2 G4+E4:1' A4+G4:1' C#5+A4:1' E5+C#5:1' /G5+E5:2 | A5+F5:3' F5+D5:3' D5+B4:2' | !C#5+A4:2 r:6", 0.88)
    # A narrow street: one of them with a plunger
    s.line(
        'solo',
        mute,
        16,
        """r:1 D5:1 F5:1 A5:2 G5:1 F5:1 D5:1 | [E5 F5 E5]:2 D5:1 Bb4:3 r:2 | r:1 A4:1 C5:1 E5:1 /G5:3 F5:1 | [D5 F5 A5]:2 [C6 A5 F5]:2 D5:2 r:2
        | r:2 G4:1 Bb4:1 D5:1 E5:1 G5:2 | F#5:1 E5:1 C#5:1 A4:1 /G5:3 r:1 | /F5:3 E5:1 C5:1 A4:1 F4:2 | r:2 A4:1 D5:1 [F5 E5 C#5]:2 A4:2""",
        0.92,
        mark=True,
    )
    s.line(
        'trombones',
        section,
        16,
        'F3+Bb3:7 r:1 | E3+Bb3:7 r:1 | E3+A3:7 r:1 | D3+A3:7 r:1 | D3+Bb3:7 r:1 | C#3+G3:7 r:1 | C3+F3:7 r:1 | F3+A3:4 E3+G3:3 r:1',
        0.55,
    )
    # Panel, panel, panel
    s.line(
        'trumpets',
        section,
        24,
        "!D5+F5:1' r:7 | r:3 !B4+D5:1' r:4 | !Eb5+G5:1' r:7 | r:5 !Bb4+D5:1' r:2 | !E5+G#5:1' r:7 | r:3 !B4+D5:1' r:4 | !E5+G5:2 r:6",
        0.98,
        fall=2,
    )
    s.line(
        'trombones',
        section,
        24,
        "!D3+B3:1' r:7 | r:3 !D3+F3:1' r:4 | !Eb3+Bb3:1' r:7 | r:5 !G3+Bb3:1' r:2 | !E3+B3:1' r:7 | r:3 !E3+G#3:1' r:4 | !A3+C#4:2 r:6",
        0.95,
    )
    s.line('trombones', section, 31, "r:1 A3:1' r:1 B3:1' r:1 C#4:1' E4:2", 0.9)
    # The whole band, three deep
    for tr, v, text in (
        (
            'trumpets',
            0.95,
            "!D4:3 !A4:3 !/F5:2 | ~E5:5 r:1 D5:1' E5:1' | !E4:3 !Bb4:3 !/G5:2 | F5:2 E5:1 ~D5:3 r:2 | !D4:3 !A4:3 !/F5:2 | A5:2 G5:1 F5:1 D5:1 B4:1' r:2 | /Bb4:3 D5:3 E5:2 | !A5:1' r:2 !G5:1' r:2 !E5:2",
        ),
        (
            'second',
            0.9,
            "F4:3 D5:3 /A5:2 | ~A5:5 r:1 F5:1' G5:1' | G4:3 E5:3 /Bb5:2 | A5:2 G5:1 ~F5:3 r:2 | F4:3 D5:3 /A5:2 | D6:2 B5:1 A5:1 F5:1 D5:1' r:2 | /D5:3 F5:3 G5:2 | C#6:1' r:2 Bb5:1' r:2 G5:2",
        ),
        (
            'second',
            0.8,
            "A3:3 F4:3 /D5:2 | ~B4:5 r:1 A4:1' B4:1' | Bb3:3 G4:3 /E5:2 | D5:2 Bb4:1 ~A4:3 r:2 | A3:3 F4:3 /D5:2 | F5:2 D5:1 B4:1 A4:1 F4:1' r:2 | /F4:3 Bb4:3 C#5:2 | E5:1' r:2 E5:1' r:2 C#5:2",
        ),
    ):
        s.line(tr, section, 32, text, v, mark=tr == 'trumpets')
    s.line(
        'trombones',
        section,
        32,
        """r:3 D3:1' F3:1' A3:1' r:2 | r:3 B3:1' A3:1' F3:1' D3:2' | r:3 E3:1' G3:1' Bb3:1' r:2 | r:5 A3:1' B3:1' C#4:1'
        | r:3 D3:1' F3:1' A3:1' r:2 | r:3 G3:1' B3:1' D4:1' F4:2' | Bb3:3 D4:3 C#4:2 | !A3:1' r:2 !C#4:1' r:2 !E4:2""",
        0.88,
    )

    # Ink runs into the picture: strings that hold their breath, a guitar round the corner, bones on a xylophone
    s.line(
        'twang',
        twang,
        0,
        "r:8 | r:2 A3:1' C4:1' D4:2 r:2 | r:8 | r:4 A3:1 F3:1 D3:2 | r:8 | r:4 G3:1' A3:1' B3:2 | r:8 | r:4 D3:1' F3:1' A3:1' D4:1'",
        0.85,
    )
    s.line(
        'twang',
        twang,
        32,
        "r:8 | r:2 A3:1' C4:1' D4:2 r:2 | r:8 | r:4 A3:1 F3:1 D3:2 | r:8 | r:4 G3:1' A3:1' B3:2 | r:8 | r:4 A3:1' C#4:1' E4:1' G4:1'",
        0.85,
    )
    fast = lambda m, sec, v, rng: wash(m, sec, v, rng, 700, 2600, 0.03, 0.16)
    slow = lambda m, sec, v, rng: wash(m, sec, v, rng, 500, 2300, 0.18, 0.3)
    for bar, ns in ((1, 'A4 D5'), (3, 'F4 B4'), (5, 'F4 B4'), (33, 'A4 D5'), (35, 'F4 B4'), (37, 'F4 B4')):
        for tr, m in zip(('strings', 'strings2'), notes(ns)):
            for k in range(6):
                s.put(tr, s.at(bar, 0.5 + k / 2), fast(m, 0.12, 0.35 + 0.1 * k, s.rng))
    s.line('strings', slow, 8, "D5:16 | A4:16 | Bb4:8 | C#5:8 | D5:8 | E5:8", 0.7, tie=0.98, arch=0)
    s.line('strings2', slow, 8, "Bb4:16 | F4:16 | G4:8 | G4:8 | A4:8 | G4:8", 0.7, tie=0.98, arch=0)
    s.line('strings', slow, 16, 'F5:8 | E5:8 | E5:8 | D5:8 | D5:8 | C#5:8 | C5:8 | B4:4 Bb4:4', 0.85, tie=1.0, arch=0)
    s.line('strings2', slow, 16, 'D5:8 | D5:8 | C5:8 | A4:8 | Bb4:8 | G4:8 | A4:8 | F4:4 G4:4', 0.75, tie=1.0, arch=0)
    for i, (top, low) in enumerate((('D5', 'B4'), ('Eb5', 'Bb4'), ('E5', 'B4'), ('G5', 'C#5'))):
        bar = 24 + 2 * i
        for k in range(1, 16):
            v = 0.25 + 0.045 * k
            s.put('strings', s.at(bar, k / 2), fast(notes(top)[0] + (k % 2), 0.13, v, s.rng))
            s.put('strings2', s.at(bar, k / 2), fast(notes(low)[0], 0.13, v, s.rng))
    tune = "D5:3 A5:3 F6:2 | E6:3 r:3 D6:1 E6:1 | E5:3 Bb5:3 G6:2 | F6:2 E6:1 D6:3 r:2 | D5:3 A5:3 F6:2 | A6:2 G6:1 F6:1 D6:1 B5:1 r:2 | Bb5:3 D6:3 F6:2 | E6:1 C#6:1 A5:1 D6:1 r:4"
    s.line('bones', xylo, 0, tune, 0.7)
    s.line('bones', xylo, 32, tune.replace('F6:2 | E6:1 C#6:1 A5:1 D6:1 r:4', 'E6:2 | A6:3 G6:3 E6:2'), 0.75)
    s.line('bones', xylo, 14, 'r:4 [A5 B5 D6]:2 [F6 D6 B5]:2 | [A5 C#6 E6]:2 [G6 E6 C#6]:2 A5:2 r:2', 0.7)
    s.line('bones', xylo, 23, 'r:4 [C#6 E6 G6]:2 [Bb6 G6 E6]:2', 0.7)
    return s
