"""The cafe on the quay, after lunch. Nowadays it is on the radio in the staff kitchen of the gallery: see gallery.py."""

from band import *
from song import notes, Song


def play():
    s = Song('cafe', room=hall(21, 0.9, 5500, 1.0, 0.6))
    st, tn = 'band', 'tune'
    s.track('bass', st, -4, 0, -20, bands=[('pk', 800, 1, 3), ('hp', 38)], human=0.008)
    s.track('comp', st, -8, -0.38, -13, bands=[('hp', 130), ('pk', 1900, 0.9, 4)], human=0.006)
    s.track('brush', st, -12.5, 0.25, -16, human=0.01)
    s.track('tap', st, -11, 0.2, -13, human=0.008, lag=0.008)
    s.track('kick', st, -17)
    s.track('pencil', st, -14, -0.55, -20, human=0.007)
    s.track('odd', st, -20, 0.5, -8)
    s.track('lead', tn, 0, -0.08, -11, bands=[('hs', 2200, 0.7, 4)], human=0.012, lag=0.012)
    s.track('box', tn, -2.5, 0.22, -10, human=0.012)
    s.track('horn', tn, -3, 0.32, -8, human=0.012, lag=0.01)
    s.track('vibes', st, -7.5, -0.25, -8, human=0.01)
    V = {
        k: notes(v)
        for k, v in {
            'Dm9': 'F3 C4 E4 A4',
            'G13': 'F3 B3 E4 A4',
            'Em': 'G3 Bb3 D4 A4',
            'A7': 'G3 Bb3 C#4 E4',
            'Dm6': 'F3 A3 B3 E4',
            'Gm9': 'F3 Bb3 D4 A4',
            'C13': 'E3 Bb3 D4 A4',
            'F': 'E3 A3 C4 G4',
            'Bb': 'D3 A3 C4 F4',
            'A13': 'G3 C#4 F4 Bb4',
            'Bb13': 'Ab3 D4 G4 C5',
        }.items()
    }
    changes = (
        'Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 A7/A13 Dm6 Gm9 C13 F Bb Em A13 Dm9 Bb13/A7 Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 Bb13/A13 Dm6/A7'.split()
    )
    s.chords = changes
    lines = """D2:4 A2:3 D2:1|G2:4 D2:3 F2:1|E2:4 A2:3 C#2:1|D2:4 A1:2 C2:2|D2:4 A2:3 D2:1|G2:4 C2:3 D2:1|E2:4 A2:2 G2:2|D2:3 A2:1 D3:2 F#2:2|G2:2 A2:2 Bb2:2 D3:2|C3:2 Bb2:2 G2:2 E2:2|F2:2 A2:2 C3:2 E3:2|D3:2 C3:2 Bb2:2 F2:2
E2:2 G2:2 Bb2:2 D3:2|C#3:2 A2:2 G2:2 E2:2|D2:2 F2:2 A2:2 C3:2|Bb2:4 A2:2 C#2:2|D2:4 A2:3 D2:1|G2:4 D2:3 F2:1|E2:4 A2:3 C#2:1|D2:4 A1:2 C2:2|D2:4 A2:3 D2:1|G2:4 C2:3 D2:1|Bb2:4 A2:2 G2:2|D2:4 A2:2 C#2:2""".replace(
        '\n', '|'
    ).split(
        '|'
    )
    s.line('lead', archtop, -1, 'r:4 r:1 A3:1 [C4 C#4 F4]:2', 0.6)
    s.beat('brush', -1, {'brush': '....o.o.'}, 0.6)
    for i in range(24):
        two = changes[i].split('/')
        c = lambda b: V[two[min(len(two) - 1, b // 2)]]
        full = 0.78 if i < 4 else 0.88 if i < 8 else 1.0 if i < 16 else 1.1
        s.line('bass', upright, i, lines[i], 0.8 * full, arch=0)
        for b in (1, 3):
            s.chord('comp', nylon, i, b, c(b), 0.2 if b == 1 else 0.14, 0.75 * full, 0.011)
        if i % 2:
            s.chord('comp', nylon, i, 3.5, c(3), 0.3, 0.5, 0.009)
        else:
            s.chord('comp', nylon, i, 0, c(0)[:3], 0.5, 0.5, 0.016)
        if i % 4 == 2:
            s.chord('comp', nylon, i, 1.5, c(1)[1:], 0.1, 0.35, 0.006, up=True)
        for b in range(4):
            s.put('brush', s.at(i, b) - 0.03, sweep(60 / s.bpm * 1.02, 0.8 if b % 2 else 0.55, s.rng, 2900 + 500 * (b % 2)))
        s.beat('tap', i, {'brush': '..x...x.' if i % 4 != 3 else '..x..-xo', 'rim': '......-.' if 8 <= i < 16 else '........'}, 0.9 * full)
        s.beat('kick', i, {'kick': 'o...-...'}, 0.8)
        for k, v in ((0, 0.5), (1, 0.95), (1.5, 0.45), (2, 0.5), (3, 0.95), (3.5, 0.55)):
            s.put('pencil', s.at(i, k) - 0.02, pencil(0.13 if v > 0.6 else 0.085, v, s.rng, 0.2 if v > 0.6 else 0.15))
    for b, t in (
        (1, "r:4 B4:1 D5:1 F5:2"),
        (3, "r:3 F4:1 B4:1 E5:3"),
        (5, "r:6 G4:1 D5:1"),
        (7, "r:4 F5:1 E5:1 B4:2"),
        (17, "r:5 F5:1 B5:2"),
        (21, "r:4 Bb4:1 E5:1 A5:2"),
    ):
        s.line('vibes', vibes, b, t, 0.5, tie=1.6)
    # A: the guitar tells it
    s.line('lead', archtop, 0, "D4:3 A4:3 /F5:2 | ~E5:5 r:1 D5:1 C5:1 | E4:3 Bb4:3 /G5:2 | F5:2 E5:1 ~D5:4 r:1", 0.68, mark=True)
    s.line(
        'lead',
        archtop,
        4,
        "D4:3 A4:3 /F5:2 | ~A5:3 G5:1 F5:1 D5:2 Bb4:1 | /C#5:2 E5:1 G5:1 [F5 E5 C#5]:2 Bb4:2 | A4:3 B4:1 ~D5:3 r:1",
        0.8,
        mark=True,
    )
    s.line('horn', mute, 1, "r:5 [A4 C5 D5]:2 r:1", 0.45)
    s.line('horn', mute, 3, "r:4 /F4:1' A4:1 ~B4:2", 0.55, wah=((0, 0), (0.09, 1), (0.25, 0.3), (9, 0.2)))
    s.line('horn', mute, 7, "r:5 [A4 B4 D5]:2 /F5:1'", 0.5)
    # B: the accordion walks it round the harbour, same steps, new street every two bars
    s.line(
        'box',
        reed,
        8,
        "D5:3 F5:3 A5:2 | G5:6 E5:1 F5:1 | C5:3 E5:3 G5:2 | F5:6 D5:1 E5:1 | D5:3 Bb4:3 G4:2 | F5:2 E5:1 C#5:5 | A4:3 D5:3 F5:2 | E5:5 r:3",
        0.7,
        tie=0.97,
        mark=True,
        bright=0.5,
        wide=7,
    )
    s.line(
        'box',
        reed,
        8,
        "Bb4:6 r:2 | Bb4:6 r:2 | A4:6 r:2 | A4:6 r:2 | Bb4:6 r:2 | G4:7 r:1 | F4:6 r:2 | G#4:4 G4:2 r:2",
        0.38,
        tie=0.97,
        bright=0.3,
        wide=7,
    )
    s.line('lead', archtop, 9, "r:3 [Bb4 D5 E5]:2 A4:1 G4:2", 0.5)
    s.line('lead', archtop, 11, "r:3 [A4 C5 E5]:2 D5:1 C5:2", 0.5)
    s.line('lead', archtop, 13, "r:3 [G4 Bb4 C#5]:2 E5:1 F5:2", 0.55)
    s.line('lead', archtop, 15, "r:3 [D4 F4 G#4]:2 [C#5 Bb4 A4]:2 G4:1", 0.6)
    for b, ns in ((8, 'D5 F5 A5'), (10, 'E5 G5 C6'), (12, 'D5 G5 Bb5'), (14, 'E5 A5 C6')):
        s.chord('vibes', vibes, b, 0.5, notes(ns), 1, 0.5, 0.05)
    # A': the muted trumpet has had a coffee
    s.line('horn', mute, 16, "D4:3 A4:3 /F5:2 | ~E5:5 r:1 D5:1 C5:1 | E4:3 Bb4:3 /G5:2 | F5:2 E5:1 ~D5:4 r:1", 0.92, mark=True)
    s.line(
        'horn',
        mute,
        20,
        "D4:3 A4:3 /F5:2 | ~A5:3 G5:1 F5:1 D5:2 Bb4:1 | /C5:2 D5:1 F5:1 [E5 C#5 Bb4]:2 G4:2 | A4:3 F4:1 D4:2 r:2",
        0.8,
        mark=True,
    )
    s.line('lead', archtop, 17, "r:3 [B4 D5 F5]:2 A5:1 G5:1 E5:1", 0.5)
    s.line('lead', archtop, 19, "r:4 [A4 B4 D5]:2 [E5 F5 A5]:2", 0.5)
    s.line('lead', archtop, 21, "r:2 D4:1 F4:1 [Bb4 D5 E5]:2 G5:2", 0.5)
    s.line('lead', archtop, 23, "r:3 A3:1 [C4 C#4 E4]:2 [G4 Bb4 C#5]:2", 0.6)
    for b, ns in ((16, 'F5 A5 C6'), (18, 'G5 Bb5 D6'), (20, 'F5 A5 E6'), (23, 'F5 B5 E6')):
        s.chord('vibes', vibes, b, 0.5, notes(ns), 1, 0.45, 0.06)
    for b, k in ((3.75, 'cup'), (11.75, 'cup'), (15.9, 'page'), (7.9, 'page')):
        s.beat('odd', int(b), {k: '......x.' if k == 'cup' else '.......x'}, 0.8)
    return s
