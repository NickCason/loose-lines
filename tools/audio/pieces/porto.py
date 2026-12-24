"""Porto Storto: gypsy swing with a surf engine under it."""

from band import *
from song import note, notes, Song

SHAPES = {
    k: notes(v)
    for k, v in {
        'Dm': 'D3 B3 F4 A4',
        'Gm': 'G2 E3 Bb3 D4',
        'A7': 'A2 E3 Bb3 C#4 G4',
        'E7': 'E2 D3 G#3 B3',
        'C': 'C3 A3 E4 G4',
        'Bb': 'Bb2 G3 D4 F4',
        'Db': 'E3 Bb3 C#4 G4',
    }.items()
}
UPPER = {
    k: notes(v)
    for k, v in {
        'Dm': 'F3 B3 D4 A4',
        'Gm': 'Bb2 G3 D4 E4',
        'A7': 'G3 C#4 E4 Bb4',
        'E7': 'G#3 D4 E4 B4',
        'C': 'E3 C4 G4 A4',
        'Bb': 'F3 D4 G4 Bb4',
        'Db': 'G3 C#4 E4 Bb4',
    }.items()
}
BASS = {'Dm': 'D2 A2', 'Gm': 'G2 D2', 'A7': 'A2 E2', 'E7': 'E2 B2', 'C': 'C2 G2', 'Bb': 'Bb1 F2', 'Db': 'E2 Bb2'}


def pompe(s, bar, chords, v=1.0):
    """La pompe: a low thud, a dry chop, and a quick up-stroke that leans into the next beat."""
    two = chords.split('/')
    ch = lambda b: two[min(len(two) - 1, b // 2)]
    for tr, book, off in (('gtr1', SHAPES, 0), ('gtr2', UPPER, 0.006)):
        for b in range(4):
            c = book[ch(b)]
            if b % 2:
                s.chord(tr, steel, bar, b + off, c, 0.075, 0.85 * v, 0.0035, damp=0.3)
            else:
                s.chord(tr, steel, bar, b + off, c[:3], 0.15, 0.55 * v, 0.005, damp=0.25)
        for b in (1, 3):
            s.chord(tr, steel, bar, b + 0.5, book[ch(b)][1:], 0.045, 0.34 * v, 0.003, up=True, damp=0.3)


def play():
    s = Song('porto', room=hall(4, 0.75, 6500))
    s.tint = 3.5
    s.air = -2
    s.tilt = -2.5  # the brightest of the five by nature: leaned back a little
    tank = (spring(), -7.0)
    s.track('kick', 'rhythm', -9)
    s.track('snare', 'rhythm', -8, 0.08, -14, lag=0.004)
    s.track('cym', 'rhythm', -17, -0.2, -18)
    s.track('toms', 'rhythm', -7, 0.1, -10, human=0.004)
    s.track('bass', 'rhythm', -3.5, 0, -22, bands=[('pk', 900, 1, 3), ('hp', 38)], lag=-0.004)
    wood = [('hp', 110), ('pk', 320, 1, -1), ('pk', 900, 0.8, 3)]
    s.track('gtr1', 'melody', -8, -0.55, -16, bands=wood, human=0.003)
    s.track('gtr2', 'melody', -9.5, 0.55, -16, bands=wood, human=0.004)
    s.track('solo', 'melody', 0, -0.12, -11, bands=[('hp', 140), ('pk', 700, 0.9, 3), ('pk', 2700, 0.9, 1)], human=0.006)
    s.track('box', 'melody', -2.5, 0.3, -10, bands=[('hp', 180), ('lp', 7500)], human=0.008)
    s.track('surf', 'melody', -1.5, -0.3, -20, tank, human=0.003)
    s.track('low', 'melody', -5, 0.2, -20, tank)
    solo = lambda bar, t, **k: s.line('solo', steel, bar, t, k.pop('v', 0.82), mark=True, **k)

    # Intro: the motif's first step alone in the spring tank, then the band falls in
    s.line('surf', twang, -4, '!/D3:3 A3:3 /F4:2 | ~E4:8', 0.95, tie=1.0)
    s.line('low', twang, -4, 'D2:8 | A2:8', 0.7)
    s.beat('toms', -3, {'tomhi': '......xxo...', 'tomlo': '.........xxX', 'snare': '...o........'})
    s.beat('cym', -2, {'crash': 'x.......', 'hat': '..x...x.'}, 0.8)
    s.beat('cym', -1, {'hat': '..x...x.'})
    for b in (-2, -1):
        pompe(s, b, 'Dm' if b == -2 else 'A7', 1.0)
        s.line('bass', upright, b, 'D2:4 A2:4' if b == -2 else 'A2:2 G2:2 E2:2 C#2:2', 0.8)
    s.beat('kick', -2, {'kick': 'x...x...'}, 0.8, 2)
    s.beat('snare', -2, {'brush': '..x...x.'}, 0.8, 2)
    s.line('surf', twang, -1, 'r:4 [A4 G4 E4 C#4 A3 G3]:4', 0.7)

    A = 'Dm Gm A7 Dm Dm Gm E7/A7 Dm'.split()
    s.chords = A * 2 + 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split() + A

    # Colour: two mandolins trembling, three muted trumpets that have seen a western, a tambourine, hands
    s.track('mandL', 'colour', -9, -0.6, -9, human=0.006)
    s.track('mandR', 'colour', -10, 0.6, -9, human=0.008)
    s.track('brass', 'colour', -6, 0.12, -9, bands=[('hp', 220), ('lp', 6000)], human=0.006, lag=0.006)
    s.track('tamb', 'colour', -17, 0.35, -16, human=0.004)
    s.track('hands', 'colour', -13, -0.2, -13, human=0.005, lag=0.005)
    M = lambda bar, up, dn, v=0.75: (
        s.line('mandL', mandolin, bar, up, v, tie=1.0, swung=False, arch=0),
        s.line('mandR', mandolin, bar, dn, v, tie=1.0, swung=False, arch=0),
    )
    B = lambda bar, t, v=0.8, **k: s.line('brass', mute, bar, t, v, tie=0.92, **k)
    dab = ((0, 0.2), (0.05, 1), (0.2, 0.4), (9, 0.3))
    M(0, 'A5:8 | Bb5:8 | G5:8 | A5:8 | A5:8 | Bb5:8 | G#5:4 G5:4 | F5:8', 'F5:8 | D5:8 | C#5:8 | F5:8 | F5:8 | D5:8 | D5:4 C#5:4 | D5:8')
    B(1, "r:5 E5+Bb4+G4:1' r:2", wah=dab)
    B(3, "r:5 F5+D5+A4:1' D5+A4+F4:1' r:1", wah=dab)
    B(7, "r:3 A4+F4+D4:1' r:2 D5+A4+F4:1' r:1", wah=dab)
    M(
        8,
        'A5:4 D6:4 | Bb5:4 D6:4 | G5:4 C#6:4 | A5:8 | A5:4 D6:4 | Bb5:4 E6:4 | G#5:4 G5:4 | F5:8',
        'F5:4 F5:4 | D5:4 G5:4 | C#5:4 E5:4 | F5:8 | F5:4 F5:4 | D5:4 G5:4 | D5:4 C#5:4 | D5:8',
    )
    B(9, "r:4 G4+D4:4", 0.6)
    B(11, "A4+F4:6 r:2", 0.6)
    B(13, "r:4 Bb4+E4:4", 0.6)
    B(15, "r:2 A4+F4:1' r:2 D5+A4+F4:1' r:2", wah=dab)
    B(
        16,
        "F5+D5:4 A5+F5:2 G5+E5:2 | G5+E5:2 F5+D5:2 E5+C5:4 | F5+D5:2 E5+C5:2 D5+Bb4:4 | D5+Bb4:2 E5+C#5:2 G5+E5:4 | A5+F5:4 G5+E5:2 F5+D5:2 | G5+E5:2 E5+C5:2 C5+G4:4 | F5+D5:2 D5+Bb4:2 E5+C#5:2 C#5+A4:2 | !D5+A4:3 !F5+D5:3 !D5+A4:2",
        0.85,
    )
    M(
        24,
        'Bb5:6 r:2 | G5:6 r:2 | A5:6 r:2 | F5:6 r:2 | G#5:6 r:2 | G5:6 r:2 | F5:6 r:2 | D5:4 C#5:4',
        'D5:6 r:2 | D5:6 r:2 | D5:6 r:2 | D5:6 r:2 | B4:6 r:2 | C#5:6 r:2 | A4:6 r:2 | Bb4:4 A4:4',
        0.65,
    )
    M(
        32,
        'A5:8 | Bb5:4 D6:4 | C#6:4 G5:4 | A5:8 | A5:4 D6:4 | Bb5:4 E6:4 | G#5:4 G5:4 | F5:8',
        'F5:8 | D5:4 G5:4 | E5:4 C#5:4 | F5:8 | F5:4 F5:4 | D5:4 G5:4 | D5:4 C#5:4 | D5:8',
        0.85,
    )
    for b, c in ((32, 'A5+F5+D5'), (34, 'G5+E5+C#5'), (36, 'A5+F5+D5'), (38, 'G#5+D5+B4')):
        B(b, f"!{c}:1' r:2 !{c}:1' r:2 {c}:2", 0.9, wah=dab)
    B(39, "!A5+F5+D5:3 !F5+D5+A4:3 !D5+A4+F4:2", 0.95)
    s.beat('tamb', 0, {'tamb': '..o...o.'}, 0.8, 8)
    s.beat('tamb', 8, {'tamb': '.-x-.-x-'}, 0.8, 8)
    s.beat('tamb', 16, {'tamb': 'oxoxoxox'}, 0.9, 8)
    s.beat('tamb', 24, {'tamb': '..o...o.'}, 0.8, 8)
    s.beat('tamb', 32, {'tamb': 'oxoxoxox'}, 0.9, 7)
    s.beat('hands', 8, {'palms': '..x...x.'}, 0.8, 7)
    s.beat('hands', 16, {'palms': '..xx..x.'}, 0.9, 7)
    s.beat('hands', 24, {'palms': '..x...x.'}, 0.8, 7)
    s.beat('hands', 32, {'palms': '..x...x.'}, 0.95, 7)
    # A: the solo guitar has the tune
    solo(0, "D4:3 A4:3 /F5:2 | ~E5:6 [D5 C#5 A4]:2 | E4:3 Bb4:3 /G5:2 | F5:1 E5:1 ~D5:4 r:2")
    solo(4, "D4:3 A4:3 /F5:2 | E5:3 D5:1 Bb4:1 G4:1 E4:1 F4:1 | G#4:1 B4:1 D5:1 E5:1 G5:1 F5:1 E5:1 C#5:1 | !D5:3 A4:1 ~D5:2 r:2")
    # A': the accordion takes it in sixths, the guitar talks back
    s.line('box', reed, 8, "D4:3 A4:3 F5+A4:2 | E5+Bb4:7 r:1 | E4:3 Bb4:3 G5+Bb4:2 | F5+A4:3 E5+G4:3 D5+F4:2", 0.8, tie=0.9, mark=True)
    s.line(
        'box',
        reed,
        12,
        "D4:3 A4:3 F5+A4:2 | E5+Bb4:6 D5+G4:2 | B4+D4:2 D5+G#4:2 C#5+G4:2 G5+Bb4:2 | F5+A4:1 E5+G4:1 D5+F4:4 r:2",
        0.8,
        tie=0.9,
        mark=True,
    )
    solo(9, "r:2 [D5 F5 A5]:2 Bb5:1 A5:1 G5:1 E5:1")
    solo(11, "r:3 A4:1 [B4 C#5 D5]:2 [E5 F5 G#5]:2", v=0.7)
    solo(12, "!A5:2 r:6")
    solo(13, "r:3 G5:1 Bb5:1 A5:1 G5:1 E5:1", v=0.75)
    solo(15, "r:4 [D5 A4 F4]:2 [D4 C#4 E4]:2", v=0.75)

    # B: the surf guitar, three strokes to the beat, down the old Andalusian stairs
    def trem(bar, text, v=0.8):
        pos = 0.0
        for w in text.replace('|', ' ').split():
            n, d = w.split(':')
            d = float(d)
            k = int(round(d * 1.5))
            for i in range(k):
                s.put(
                    'surf',
                    s.at(bar, (pos + d * i / k) / 2, False),
                    twang(
                        note(n), 60 / s.bpm / 3 * 0.92, v * (1.12 if i == 0 else 0.82 if i % 3 else 0.95), s.rng, soft=0.05 + 0.06 * (i % 2)
                    ),
                    mark=i == 0,
                )
            pos += d

    trem(
        16,
        'D5:4 F5:2 E5:2 | E5:2 D5:2 C5:4 | D5:2 C5:2 Bb4:4 | Bb4:2 C#5:2 E5:4 | A5:4 G5:2 F5:2 | G5:2 E5:2 C5:4 | F5:2 D5:2 E5:2 C#5:2 | D5:4',
    )
    s.line('surf', twang, 23, 'r:4 !\\D3:3', 0.95)
    for b, c in enumerate('Dm C Bb A7 Dm C Bb/A7 Dm'.split()):
        if b < 7:
            s.chord('low', twang, 16 + b, 0, notes(BASS[c.split('/')[0]])[:1], 0.5, 0.8)
            s.line('low', twang, 16 + b, 'r:3 ' + BASS[c.split('/')[0]].split()[1] + ':3 ' + BASS[c.split('/')[-1]].split()[0] + ':2', 0.7)
        hits = UPPER[c.split('/')[0]], UPPER[c.split('/')[-1]]
        if b < 7:
            for k, bt in enumerate((0, 1.5, 3)):
                s.chord('box', reed, 16 + b, bt, hits[k > 1][1:], 0.16, 0.62, 0)
    # C: a chorus for the guitar over a walking bass
    solo(
        24,
        "[G4 Bb4 D5]:2 [E5 G5 Bb5]:2 A5:1 G5:1 E5:1 D5:1 | Bb4:1 D5:1 E5:1 G5:1 F#5:1 G5:1 !Bb5:1 r:1 | A5:1 G#5:1 A5:1 F5:1 D5:1 B4:1 A4:1 F4:1 | [D4 F4 A4]:2 [B4 D5 F5]:2 !~A5:3 r:1",
        v=0.86,
    )
    solo(
        28,
        "[G#4 B4 D5]:2 [F5 G#5 B5]:2 A5:1 G#5:1 F5:1 D5:1 | C#5:1 E5:1 G5:1 Bb5:1 A5:1 G5:1 E5:1 C#5:1 | D5:1 C#5:1 D5:1 E5:1 F5:1 G5:1 G#5:1 A5:1 | !/Bb5:2 G5:1 F5:1 [E5 C#5 Bb4]:2 [A4 G4 E4]:2",
        v=0.9,
    )
    # A'': everybody
    for tr, inst, o, v in (('solo', steel, 0, 0.9), ('box', reed, 0, 0.8)):
        s.line(
            tr,
            inst,
            32,
            "!D4:3 !A4:3 !F5:2 | E5:6 [D5 C#5 A4]:2 | E4:3 Bb4:3 G5:2 | F5:1 E5:1 D5:4 r:2 | !D4:3 !A4:3 !F5:2 | E5:3 D5:1 Bb4:1 G4:1 E4:1 F4:1 | G#4:1 B4:1 D5:1 E5:1 G5:1 F5:1 E5:1 C#5:1 | !D5:3 !A4:3 !D5:2",
            v,
            o,
            tie=0.9,
            mark=tr == 'solo',
        )
    trem(32, 'A5:8 | Bb5:8 | A5:4 G5:4 | A5:8 | A5:8 | Bb5:4 G5:4 | G#5:4 A5:4', 0.55)
    s.line('surf', twang, 39, '!D5:3 !A4:3 !\\D3:2', 0.9)

    for i in range(40):
        c = (A * 5)[i] if not 16 <= i < 32 else 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split()[i - 16]
        if i not in (23, 39):
            pompe(s, i, c, 0.8 if 16 <= i < 24 else 1.0)
        a, z = c.split('/')[0], c.split('/')[-1]
        (r, f), (r2, f2) = BASS[a].split(), BASS[z].split()
        nxt = BASS[
            ((A * 5)[(i + 1) % 40] if not 15 <= i < 31 else 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split()[i - 15]).split(
                '/'
            )[0]
        ].split()[0]
        lead = note(nxt) + (1 if i % 2 else -1)
        name = lambda m: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'][m % 12] + str(m // 12 - 1)
        if i in (23, 39):
            s.line('bass', upright, i, 'D2:3 A1:3 D2:2', 0.95)
        elif 16 <= i < 24:
            s.line('bass', upright, i, f"{r}:1 {r}:1 {f}:1 {r}:1 {r2}:1 {r2}:1 {f2}:1 {name(lead).replace('D#', 'Eb')}:1", 0.82, tie=0.8)
        elif i >= 24:
            s.line(
                'bass',
                upright,
                i,
                f"{r}:2 {name(note(r) + (3 if a in ('Dm', 'Gm') else 4)).replace('D#', 'Eb')}:2 {f2 if a == z else r2}:2 {name(lead).replace('D#', 'Eb')}:2",
                0.85,
            )
        elif i % 4 == 3:
            s.line('bass', upright, i, f"{r}:2 {f}:2 {r}:2 {name(lead).replace('D#', 'Eb')}:2", 0.82)
        else:
            s.line('bass', upright, i, f"{r}:4 {f if a == z else r2}:4", 0.85)
    ride = 'o.xo o.xo'
    s.beat('kick', 0, {'kick': 'o...o...'}, 0.8, 7)
    s.beat('cym', 0, {'ride': ride}, 0.7, 7)
    s.beat('snare', 0, {'brush': '..x...x.'}, 0.9, 7)
    s.beat('kick', 8, {'kick': 'x..xx...'}, 0.85, 7)
    s.beat('cym', 8, {'ride': ride}, 0.85, 7)
    s.beat('snare', 8, {'brush': '..xo..x.', 'rim': '......o.'}, 0.95, 7)
    s.beat('kick', 16, {'kick': 'X..xX...'}, 1, 7, True)
    s.beat('snare', 16, {'snare': '..Xx..X.'}, 0.95, 7, True)
    s.beat('cym', 16, {'ride': 'xoxoxoxo'}, 0.9, 7)
    s.beat('toms', 16, {'tomlo': 'o.o.o.o.'}, 0.5, 7)
    s.beat('kick', 24, {'kick': 'o...o..o'}, 0.8, 7)
    s.beat('cym', 24, {'ride': ride, 'hat': '..x...x.'}, 0.9, 7)
    s.beat('snare', 24, {'rim': '......x.', 'brush': '..o..-..'}, 0.9, 7)
    s.beat('kick', 32, {'kick': 'X..xX...'}, 1, 7, True)
    s.beat('snare', 32, {'snare': '..Xx..X.', 'clap': '..o...o.'}, 0.95, 7, True)
    s.beat('cym', 32, {'ride': 'xoxoxoxo'}, 0.9, 7)
    for b in (8, 16, 24, 32):
        s.beat('cym', b, {'crash': 'x.......'}, 0.8)
    s.beat('snare', 7, {'brush': '..x.....', 'snare': '....-ooo'}, 0.9)
    s.beat('kick', 7, {'kick': 'o...o...'})
    s.beat('cym', 7, {'ride': 'o.xo....'}, 0.7)
    s.beat('toms', 15, {'tomhi': '......xxx...', 'tomlo': '.........xxX'})
    s.beat('snare', 15, {'snare': 'x..o..o.....'}, 0.8)
    s.beat('kick', 15, {'kick': 'x...x...'})
    for b in (23, 39):
        s.beat('kick', b, {'kick': 'X..X..X.'}, 1, 1, True)
        s.beat('snare', b, {'snare': 'X..X..X.'}, 0.9, 1, True)
        s.beat('cym', b, {'crash': 'x.......'}, 0.7)
    s.beat('toms', 31, {'tomhi': '...xxo......', 'tomlo': '......xxoxxX'})
    s.beat('snare', 31, {'snare': 'x.....o..o..'}, 0.7)
    s.beat('kick', 31, {'kick': 'x...x...'})
    return s
