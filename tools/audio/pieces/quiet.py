"""The Quiet Planet: one slide guitar, two moons, and a long way between the notes."""

from band import *
from song import ladder, note, notes, Song


def play():
    s = Song('quiet', room=hall(2, 5.5, 3600, 3.0, 0.25))
    s.soft = 1.5
    s.tail = 12
    s.tint = -2.5
    s.air = 3
    far = echo(s.bpm, 1.5, 0.62, 9, 1900, 0.75)
    near = echo(s.bpm, 0.75, 0.5, 8, 2400, 0.9)
    s.track('dune', 'rhythm', -1, 0, -24, human=0.004)
    s.track('deep', 'rhythm', -1, bands=[('pk', 240, 0.8, 5)], human=0.006, lag=0.008)
    s.track('knock', 'rhythm', -10, 0.15, -10, (near, -4), human=0.004)
    s.track('sand', 'rhythm', -15, -0.4, -12, bands=[('lp', 8000)], human=0.012)
    s.track('pluck', 'rhythm', -6, -0.35, -9, (near, -6), bands=[('hp', 110), ('hs', 2200, 0.7, 5)], human=0.008)
    s.track('slide', 'melody', 1, 0.05, -6, (far, -7), bands=[('hs', 1800, 0.7, 5)], human=0.01, lag=0.01)
    s.track('bowl', 'melody', -13, 0.4, -3)
    s.track('sky', 'colour', -6, -0.15, -4, bands=[('hp', 130)], human=0.01, pump=('slide', 0.55, 0.9))
    s.track('sky2', 'colour', -7, 0.5, -4, bands=[('hp', 200)], human=0.01, pump=('slide', 0.55, 0.9))
    s.track('voices', 'colour', -6, -0.45, -2, bands=[('hp', 250)], human=0.03, pump=('slide', 0.5, 0.9))
    s.track('stars', 'colour', -7, 0.3, -5, (near, -3), human=0.01)
    s.track('moon', 'colour', -5, -0.25, -5, (far, -6), bands=[('hs', 1800, 0.7, 4)], human=0.01)

    s.chords = 'Dm9 Dm9 Em BbM Dm9 F Gm9 Asus/A7 BbM C Am Dm9 Dm9 Dm9 Gm9 Asus/A7'.split()

    # The ground: one deep step to a bar, and a stone knocked on far enough away to answer itself
    s.beat('sand', -1, {'sand': '..o...x.'}, 0.8)
    s.beat('knock', -1, {'knock': '............o...'}, 0.8)
    for i in range(16):
        s.beat('dune', i, {'dune': 'X.........o.....' if i % 2 == 0 else 'X.......-.o...-.'}, 0.95)
        s.beat('knock', i, {'knock': '........x.......' if i % 4 != 3 else '........x....o..'}, 0.85)
        s.beat('sand', i, {'sand': '..o...x...o...x.'}, 0.8)
    s.line(
        'deep',
        deep,
        0,
        """D2:5 r:1 A1:1 C2:1 | D2:4 r:2 F2:1 E2:1 | G1:5 r:1 D2:1 G1:1 | Bb1:5 r:1 C2:2
        | D2:5 r:1 D2:1 E2:1 | F2:5 r:1 C2:1 A1:1 | G1:5 r:1 D2:1 G2:1 | A1:5 r:1 E2:1 A1:1
        | Bb1:6 F2:2 | C2:6 G1:2 | A1:6 E2:2 | D2:5 r:1 F2:1 A1:1
        | D2:5 r:1 A1:1 C2:1 | D2:4 r:2 F2:1 D2:1 | G1:5 r:1 Bb1:1 C2:1 | A1:4 r:2 A1:1 C#2:1""",
        0.85,
        tie=0.98,
        arch=0,
    )
    HAND = {
        'Dm9': 'D3 A3 C4',
        'Em': 'D3 G3 D4',
        'BbM': 'D3 Bb3 D4',
        'F': 'C3 A3 C4',
        'Gm9': 'D3 G3 D4',
        'Asus': 'E3 A3 D4',
        'A7': 'E3 A3 C#4',
        'C': 'E3 G3 D4',
        'Am': 'E3 A3 C4',
    }
    for i, both in enumerate(s.chords):
        halves = both.split('/')
        for k, (beat, which) in enumerate(((0, 0), (1.5, 1), (3, 2)) if i % 2 == 0 else ((0.5, 1), (2, 2), (3.5, 1))):
            c = halves[min(len(halves) - 1, int(beat // 2))]
            if beat == 3.5:
                # it rings on into the next bar, so it belongs there already
                c = s.chords[(i + 1) % s.bars].split('/')[0]
            s.put('pluck', s.at(i, beat), steel(notes(HAND[c])[which], 1.1, 0.62 - 0.06 * k, s.rng, 0.3, 2.6, 0.2, 0.7))

    # A line of notes that slide into each other: D4:3>A4:3 is one pluck and a journey
    def slides(tr, bar, text, v, vib=0.22):
        pos = 0.0
        for group in text.replace('|', ' ').split():
            steps = [k.rsplit(':', 1) for k in group.split('>')]
            total = sum(float(k[1]) for k in steps)
            if steps[0][0] != 'r':
                come = -1.5 if steps[0][0].startswith('/') else 0
                first = note(steps[0][0].lstrip('/'))
                t0, x, to = s.at(bar, pos / 2), 0.0, []
                for name, length in steps:
                    if x:
                        to.append((s.at(bar, (pos + x) / 2) - t0, note(name.lstrip('/')) - first))
                    x += float(length)
                s.put(
                    tr,
                    t0,
                    bottleneck(first, s.at(bar, (pos + total) / 2) - t0, v * (1 + s.rng.normal(0, 0.04)), s.rng, come, vib, tuple(to)),
                    True,
                )
            pos += total

    slides('slide', 0, 'D4:3>A4:3 F5:2>E5:6 r:2 | E4:3>Bb4:3 G5:2>F5:3>E5:3>D5:2', 0.85)
    slides('slide', 4, 'D4:3>A4:3 F5:2>A5:5>G5:1>F5:2 | /D5:3>Bb4:3 G5:2>E5:4>C#5:3 r:1', 0.9)
    slides('slide', 8, 'r:8 | r:3 E4:3>G4:2 | /A4:5 r:3 | r:3 F4:3>D4:2', 0.7)
    slides('slide', 12, '/A4:3>D5:3 A5:2>F5:2>E5:5 r:1 | /D5:3>Bb4:3 G4:2>A4:5 r:3', 0.85)
    for bar, m in ((-1, 'A4'), (3, 'D5'), (8, 'F4'), (10, 'E4'), (11, 'A4'), (15, 'A4')):
        s.put('bowl', s.at(bar, 0 if bar != 3 else 2), bowl(note(m), 2.2, 0.7, s.rng))

    # The sky fills: very slow light, voices without words, the second moon a third above the first
    WIDE = (
        'D3 A3 C4 F4|D3 A3 C4 F4|G3 D4 Bb4|Bb3 D4 A4|D3 A3 C4 F4|F3 C4 G4 A4|G3 D4 F4 Bb4|A3 D4 E4/A3 C#4 G4|'
        'D4 F4 A4 C5|C4 E4 G4 D5|C4 E4 G4 A4|D4 A4 C5|D3 A3 C4 F4|D3 A3 C4 F4|G3 D4 F4 Bb4|A3 D4 E4/A3 C#4 G4'
    ).split('|')
    # each chord rises before its bar; the first one before the end of the last bar, or it would be heard only once
    for i, both in enumerate(WIDE):
        halves = both.split('/')
        for h, voicing in enumerate(halves):
            for k, m in enumerate(notes(voicing)):
                long = 240 / s.bpm / len(halves)
                s.put(
                    'sky2' if k % 2 else 'sky',
                    s.at(i, h * 2) - 0.25 + (0 if i or h else s.L / SR),
                    wash(m, long + 0.3, 0.8, s.rng, 340, 1500, 1.1, 1.3),
                )
    s.line(
        'voices',
        aah,
        0,
        'A4:16 | G4:8 A4:8 | A4:8 A4:8 | Bb4:8 A4:4 G4:4 | F4:8 G4:8 | A4:8 A4:8 | A4:8 C5:8 | Bb4:8 A4:4 G4:4',
        0.7,
        tie=1.04,
        arch=0,
    )
    s.line('voices', aah, 8, 'D5:8 C5:8 | C5:8 A4:8', 0.6, tie=1.04, arch=0)
    for i, both in enumerate(s.chords):
        halves = both.split('/')
        for k in sorted(s.rng.choice(16, 4, replace=False)):
            up = ladder(halves[min(len(halves) - 1, k // 8)], 79, 9)
            s.put('stars', s.at(i, k / 4), spark(up[int(s.rng.integers(9))], 0.12, float(s.rng.uniform(0.3, 0.85)), s.rng))
    slides('moon', 1, 'r:3 /C5:3>A4:2 | r:16 | r:8 | r:3 /C5:3>A4:2 | r:8 | r:4 E5:2>G5:2', 0.6, 0.3)
    slides('moon', 8, '/F5:3>D5:5 | /E5:3>G5:5 | r:3 /C5:3>E5:2 | r:2 /A5:4>F5:2 | r:8 | r:3 /C5:3>A4:2', 0.6, 0.3)
    return s
