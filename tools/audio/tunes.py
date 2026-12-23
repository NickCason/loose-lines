"""Five pieces that share one tune.

THE MOTIF, four bars, 3+3+2 and then a long note. It steps out, hangs, steps out further, and slides home:
    D4:3 A4:3 F5:2 | E5:8 | E4:3 Bb4:3 G5:2 | F5:3 E5:3 D5:2
Porto swings it over Dm6 Gm6 A7b9 Dm6. Sumi keeps to D E F A Bb, so its G becomes A. The Works drops the third bar to E flat.
The cafe lays it back over Dm9 G13. The fridge door has it in D major, one finger at a time. All are in D, and each says which chord sounds when,
so the game's own notes (gold, word) are always at home.

STEMS. rhythm and melody are the ink. colour is the watercolour: it comes in with a long chain or a slide held in the gold, and drains again.
The menu is split into band and tune, so that the soloists can sit out some of the time round."""
from band import *
from song import Song, note, notes

def ladder(ch, lo, n):
    """n notes going up from lo that belong to the chord."""
    from song import HOME
    pc = {note(x + '4') % 12 for x in HOME[ch]}; out = []; m = lo
    while len(out) < n:
        if m % 12 in pc: out.append(m)
        m += 1
    return out

# ------------------------------------------------------------------ Porto Storto: gypsy swing, surf engine. 208
SHAPES = {k: notes(v) for k, v in {
    'Dm': 'D3 B3 F4 A4', 'Gm': 'G2 E3 Bb3 D4', 'A7': 'A2 E3 Bb3 C#4 G4', 'E7': 'E2 D3 G#3 B3', 'C': 'C3 A3 E4 G4', 'Bb': 'Bb2 G3 D4 F4', 'Db': 'E3 Bb3 C#4 G4'}.items()}
UPPER = {k: notes(v) for k, v in {'Dm': 'F3 B3 D4 A4', 'Gm': 'Bb2 G3 D4 E4', 'A7': 'G3 C#4 E4 Bb4', 'E7': 'G#3 D4 E4 B4', 'C': 'E3 C4 G4 A4', 'Bb': 'F3 D4 G4 Bb4', 'Db': 'G3 C#4 E4 Bb4'}.items()}
BASS = {'Dm': 'D2 A2', 'Gm': 'G2 D2', 'A7': 'A2 E2', 'E7': 'E2 B2', 'C': 'C2 G2', 'Bb': 'Bb1 F2', 'Db': 'E2 Bb2'}

def pompe(s, bar, chords, v=1.):
    """La pompe: a low thud, a dry chop, and a quick up-stroke that leans into the next beat."""
    two = chords.split('/'); ch = lambda b: two[min(len(two) - 1, b // 2)]
    for tr, book, off in (('gtr1', SHAPES, 0), ('gtr2', UPPER, .006)):
        for b in range(4):
            c = book[ch(b)]
            if b % 2: s.chord(tr, steel, bar, b + off, c, .075, .85 * v, .0035, damp=.3)
            else: s.chord(tr, steel, bar, b + off, c[:3], .15, .55 * v, .005, damp=.25)
        for b in (1, 3): s.chord(tr, steel, bar, b + .5, book[ch(b)][1:], .045, .34 * v, .003, up=True, damp=.3)

def porto():
    s = Song('porto', 208, 40, 4, swing=.61, seed=11, room=hall(4, .75, 6500)); s.tint = 3.5; s.air = -2; s.tilt = -2.5   # the brightest of the five by nature: leaned back a little
    tank = (spring(), -7.)
    s.track('kick', 'rhythm', -9); s.track('snare', 'rhythm', -8, .08, -14, lag=.004); s.track('cym', 'rhythm', -17, -.2, -18); s.track('toms', 'rhythm', -7, .1, -10, human=.004)
    s.track('bass', 'rhythm', -3.5, 0, -22, bands=[('pk', 900, 1, 3), ('hp', 38)], lag=-.004)
    wood = [('hp', 110), ('pk', 320, 1, -1), ('pk', 900, .8, 3)]
    s.track('gtr1', 'melody', -8, -.55, -16, bands=wood, human=.003); s.track('gtr2', 'melody', -9.5, .55, -16, bands=wood, human=.004)
    s.track('solo', 'melody', 0, -.12, -11, bands=[('hp', 140), ('pk', 700, .9, 3), ('pk', 2700, .9, 1)], human=.006)
    s.track('box', 'melody', -2.5, .3, -10, bands=[('hp', 180), ('lp', 7500)], human=.008); s.track('surf', 'melody', -1.5, -.3, -20, tank, human=.003); s.track('low', 'melody', -5, .2, -20, tank)
    solo = lambda bar, t, **k: s.line('solo', steel, bar, t, k.pop('v', .82), mark=True, **k)

    # Intro: the motif's first step alone in the spring tank, then the band falls in
    s.line('surf', twang, -4, '!/D3:3 A3:3 /F4:2 | ~E4:8', .95, tie=1.); s.line('low', twang, -4, 'D2:8 | A2:8', .7)
    s.beat('toms', -3, {'tomhi': '......xxo...', 'tomlo': '.........xxX', 'snare': '...o........'}); s.beat('cym', -2, {'crash': 'x.......', 'hat': '..x...x.'}, .8); s.beat('cym', -1, {'hat': '..x...x.'})
    for b in (-2, -1): pompe(s, b, 'Dm' if b == -2 else 'A7', 1.); s.line('bass', upright, b, 'D2:4 A2:4' if b == -2 else 'A2:2 G2:2 E2:2 C#2:2', .8)
    s.beat('kick', -2, {'kick': 'x...x...'}, .8, 2); s.beat('snare', -2, {'brush': '..x...x.'}, .8, 2); s.line('surf', twang, -1, 'r:4 [A4 G4 E4 C#4 A3 G3]:4', .7)

    A = 'Dm Gm A7 Dm Dm Gm E7/A7 Dm'.split(); s.chords = A * 2 + 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split() + A

    # Colour: two mandolins trembling, three muted trumpets that have seen a western, a tambourine, hands
    s.track('mandL', 'colour', -9, -.6, -9, human=.006); s.track('mandR', 'colour', -10, .6, -9, human=.008); s.track('brass', 'colour', -6, .12, -9, bands=[('hp', 220), ('lp', 6000)], human=.006, lag=.006); s.track('tamb', 'colour', -17, .35, -16, human=.004); s.track('hands', 'colour', -13, -.2, -13, human=.005, lag=.005)
    M = lambda bar, up, dn, v=.75: (s.line('mandL', mandolin, bar, up, v, tie=1., swung=False, arch=0), s.line('mandR', mandolin, bar, dn, v, tie=1., swung=False, arch=0)); B = lambda bar, t, v=.8, **k: s.line('brass', mute, bar, t, v, tie=.92, **k); dab = ((0, .2), (.05, 1), (.2, .4), (9, .3))
    M(0, 'A5:8 | Bb5:8 | G5:8 | A5:8 | A5:8 | Bb5:8 | G#5:4 G5:4 | F5:8', 'F5:8 | D5:8 | C#5:8 | F5:8 | F5:8 | D5:8 | D5:4 C#5:4 | D5:8'); B(1, "r:5 E5+Bb4+G4:1' r:2", wah=dab); B(3, "r:5 F5+D5+A4:1' D5+A4+F4:1' r:1", wah=dab); B(7, "r:3 A4+F4+D4:1' r:2 D5+A4+F4:1' r:1", wah=dab)
    M(8, 'A5:4 D6:4 | Bb5:4 D6:4 | G5:4 C#6:4 | A5:8 | A5:4 D6:4 | Bb5:4 E6:4 | G#5:4 G5:4 | F5:8', 'F5:4 F5:4 | D5:4 G5:4 | C#5:4 E5:4 | F5:8 | F5:4 F5:4 | D5:4 G5:4 | D5:4 C#5:4 | D5:8'); B(9, "r:4 G4+D4:4", .6); B(11, "A4+F4:6 r:2", .6); B(13, "r:4 Bb4+E4:4", .6); B(15, "r:2 A4+F4:1' r:2 D5+A4+F4:1' r:2", wah=dab)
    B(16, "F5+D5:4 A5+F5:2 G5+E5:2 | G5+E5:2 F5+D5:2 E5+C5:4 | F5+D5:2 E5+C5:2 D5+Bb4:4 | D5+Bb4:2 E5+C#5:2 G5+E5:4 | A5+F5:4 G5+E5:2 F5+D5:2 | G5+E5:2 E5+C5:2 C5+G4:4 | F5+D5:2 D5+Bb4:2 E5+C#5:2 C#5+A4:2 | !D5+A4:3 !F5+D5:3 !D5+A4:2", .85)
    M(24, 'Bb5:6 r:2 | G5:6 r:2 | A5:6 r:2 | F5:6 r:2 | G#5:6 r:2 | G5:6 r:2 | F5:6 r:2 | D5:4 C#5:4', 'D5:6 r:2 | D5:6 r:2 | D5:6 r:2 | D5:6 r:2 | B4:6 r:2 | C#5:6 r:2 | A4:6 r:2 | Bb4:4 A4:4', .65)
    M(32, 'A5:8 | Bb5:4 D6:4 | C#6:4 G5:4 | A5:8 | A5:4 D6:4 | Bb5:4 E6:4 | G#5:4 G5:4 | F5:8', 'F5:8 | D5:4 G5:4 | E5:4 C#5:4 | F5:8 | F5:4 F5:4 | D5:4 G5:4 | D5:4 C#5:4 | D5:8', .85)
    for b, c in ((32, 'A5+F5+D5'), (34, 'G5+E5+C#5'), (36, 'A5+F5+D5'), (38, 'G#5+D5+B4')): B(b, f"!{c}:1' r:2 !{c}:1' r:2 {c}:2", .9, wah=dab)
    B(39, "!A5+F5+D5:3 !F5+D5+A4:3 !D5+A4+F4:2", .95)
    s.beat('tamb', 0, {'tamb': '..o...o.'}, .8, 8); s.beat('tamb', 8, {'tamb': '.-x-.-x-'}, .8, 8); s.beat('tamb', 16, {'tamb': 'oxoxoxox'}, .9, 8); s.beat('tamb', 24, {'tamb': '..o...o.'}, .8, 8); s.beat('tamb', 32, {'tamb': 'oxoxoxox'}, .9, 7)
    s.beat('hands', 8, {'palms': '..x...x.'}, .8, 7); s.beat('hands', 16, {'palms': '..xx..x.'}, .9, 7); s.beat('hands', 24, {'palms': '..x...x.'}, .8, 7); s.beat('hands', 32, {'palms': '..x...x.'}, .95, 7)
    # A: the solo guitar has the tune
    solo(0, "D4:3 A4:3 /F5:2 | ~E5:6 [D5 C#5 A4]:2 | E4:3 Bb4:3 /G5:2 | F5:1 E5:1 ~D5:4 r:2")
    solo(4, "D4:3 A4:3 /F5:2 | E5:3 D5:1 Bb4:1 G4:1 E4:1 F4:1 | G#4:1 B4:1 D5:1 E5:1 G5:1 F5:1 E5:1 C#5:1 | !D5:3 A4:1 ~D5:2 r:2")
    # A': the accordion takes it in sixths, the guitar talks back
    s.line('box', reed, 8, "D4:3 A4:3 F5+A4:2 | E5+Bb4:7 r:1 | E4:3 Bb4:3 G5+Bb4:2 | F5+A4:3 E5+G4:3 D5+F4:2", .8, tie=.9, mark=True)
    s.line('box', reed, 12, "D4:3 A4:3 F5+A4:2 | E5+Bb4:6 D5+G4:2 | B4+D4:2 D5+G#4:2 C#5+G4:2 G5+Bb4:2 | F5+A4:1 E5+G4:1 D5+F4:4 r:2", .8, tie=.9, mark=True)
    solo(9, "r:2 [D5 F5 A5]:2 Bb5:1 A5:1 G5:1 E5:1"); solo(11, "r:3 A4:1 [B4 C#5 D5]:2 [E5 F5 G#5]:2", v=.7); solo(12, "!A5:2 r:6"); solo(13, "r:3 G5:1 Bb5:1 A5:1 G5:1 E5:1", v=.75); solo(15, "r:4 [D5 A4 F4]:2 [D4 C#4 E4]:2", v=.75)
    # B: the surf guitar, three strokes to the beat, down the old Andalusian stairs
    def trem(bar, text, v=.8):
        pos = 0.
        for w in text.replace('|', ' ').split():
            n, d = w.split(':'); d = float(d); k = int(round(d * 1.5))
            for i in range(k): s.put('surf', s.at(bar, (pos + d * i / k) / 2, False), twang(note(n), 60 / s.bpm / 3 * .92, v * (1.12 if i == 0 else .82 if i % 3 else .95), s.rng, soft=.05 + .06 * (i % 2)), mark=i == 0)
            pos += d
    trem(16, 'D5:4 F5:2 E5:2 | E5:2 D5:2 C5:4 | D5:2 C5:2 Bb4:4 | Bb4:2 C#5:2 E5:4 | A5:4 G5:2 F5:2 | G5:2 E5:2 C5:4 | F5:2 D5:2 E5:2 C#5:2 | D5:4')
    s.line('surf', twang, 23, 'r:4 !\\D3:3', .95)
    for b, c in enumerate('Dm C Bb A7 Dm C Bb/A7 Dm'.split()):
        if b < 7: s.chord('low', twang, 16 + b, 0, notes(BASS[c.split('/')[0]])[:1], .5, .8); s.line('low', twang, 16 + b, 'r:3 ' + BASS[c.split('/')[0]].split()[1] + ':3 ' + BASS[c.split('/')[-1]].split()[0] + ':2', .7)
        hits = UPPER[c.split('/')[0]], UPPER[c.split('/')[-1]]
        if b < 7:
            for k, bt in enumerate((0, 1.5, 3)): s.chord('box', reed, 16 + b, bt, hits[k > 1][1:], .16, .62, 0)
    # C: a chorus for the guitar over a walking bass
    solo(24, "[G4 Bb4 D5]:2 [E5 G5 Bb5]:2 A5:1 G5:1 E5:1 D5:1 | Bb4:1 D5:1 E5:1 G5:1 F#5:1 G5:1 !Bb5:1 r:1 | A5:1 G#5:1 A5:1 F5:1 D5:1 B4:1 A4:1 F4:1 | [D4 F4 A4]:2 [B4 D5 F5]:2 !~A5:3 r:1", v=.86)
    solo(28, "[G#4 B4 D5]:2 [F5 G#5 B5]:2 A5:1 G#5:1 F5:1 D5:1 | C#5:1 E5:1 G5:1 Bb5:1 A5:1 G5:1 E5:1 C#5:1 | D5:1 C#5:1 D5:1 E5:1 F5:1 G5:1 G#5:1 A5:1 | !/Bb5:2 G5:1 F5:1 [E5 C#5 Bb4]:2 [A4 G4 E4]:2", v=.9)
    # A'': everybody
    for tr, inst, o, v in (('solo', steel, 0, .9), ('box', reed, 0, .8)):
        s.line(tr, inst, 32, "!D4:3 !A4:3 !F5:2 | E5:6 [D5 C#5 A4]:2 | E4:3 Bb4:3 G5:2 | F5:1 E5:1 D5:4 r:2 | !D4:3 !A4:3 !F5:2 | E5:3 D5:1 Bb4:1 G4:1 E4:1 F4:1 | G#4:1 B4:1 D5:1 E5:1 G5:1 F5:1 E5:1 C#5:1 | !D5:3 !A4:3 !D5:2", v, o, tie=.9, mark=tr == 'solo')
    trem(32, 'A5:8 | Bb5:8 | A5:4 G5:4 | A5:8 | A5:8 | Bb5:4 G5:4 | G#5:4 A5:4', .55); s.line('surf', twang, 39, '!D5:3 !A4:3 !\\D3:2', .9)

    for i in range(40):
        c = (A * 5)[i] if not 16 <= i < 32 else 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split()[i - 16]
        if i not in (23, 39): pompe(s, i, c, .8 if 16 <= i < 24 else 1.)
        a, z = c.split('/')[0], c.split('/')[-1]; (r, f), (r2, f2) = BASS[a].split(), BASS[z].split()
        nxt = BASS[((A * 5)[(i + 1) % 40] if not 15 <= i < 31 else 'Dm C Bb A7 Dm C Bb/A7 Dm Gm Gm Dm Dm E7 A7 Dm Bb/A7'.split()[i - 15]).split('/')[0]].split()[0]; lead = note(nxt) + (1 if i % 2 else -1)
        name = lambda m: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'][m % 12] + str(m // 12 - 1)
        if i in (23, 39): s.line('bass', upright, i, 'D2:3 A1:3 D2:2', .95)
        elif 16 <= i < 24: s.line('bass', upright, i, f"{r}:1 {r}:1 {f}:1 {r}:1 {r2}:1 {r2}:1 {f2}:1 {name(lead).replace('D#', 'Eb')}:1", .82, tie=.8)
        elif i >= 24: s.line('bass', upright, i, f"{r}:2 {name(note(r) + (3 if a in ('Dm', 'Gm') else 4)).replace('D#', 'Eb')}:2 {f2 if a == z else r2}:2 {name(lead).replace('D#', 'Eb')}:2", .85)
        elif i % 4 == 3: s.line('bass', upright, i, f"{r}:2 {f}:2 {r}:2 {name(lead).replace('D#', 'Eb')}:2", .82)
        else: s.line('bass', upright, i, f"{r}:4 {f if a == z else r2}:4", .85)
    ride = 'o.xo o.xo'
    s.beat('kick', 0, {'kick': 'o...o...'}, .8, 7); s.beat('cym', 0, {'ride': ride}, .7, 7); s.beat('snare', 0, {'brush': '..x...x.'}, .9, 7)
    s.beat('kick', 8, {'kick': 'x..xx...'}, .85, 7); s.beat('cym', 8, {'ride': ride}, .85, 7); s.beat('snare', 8, {'brush': '..xo..x.', 'rim': '......o.'}, .95, 7)
    s.beat('kick', 16, {'kick': 'X..xX...'}, 1, 7, True); s.beat('snare', 16, {'snare': '..Xx..X.'}, .95, 7, True); s.beat('cym', 16, {'ride': 'xoxoxoxo'}, .9, 7); s.beat('toms', 16, {'tomlo': 'o.o.o.o.'}, .5, 7)
    s.beat('kick', 24, {'kick': 'o...o..o'}, .8, 7); s.beat('cym', 24, {'ride': ride, 'hat': '..x...x.'}, .9, 7); s.beat('snare', 24, {'rim': '......x.', 'brush': '..o..-..'}, .9, 7)
    s.beat('kick', 32, {'kick': 'X..xX...'}, 1, 7, True); s.beat('snare', 32, {'snare': '..Xx..X.', 'clap': '..o...o.'}, .95, 7, True); s.beat('cym', 32, {'ride': 'xoxoxoxo'}, .9, 7)
    for b in (8, 16, 24, 32): s.beat('cym', b, {'crash': 'x.......'}, .8)
    s.beat('snare', 7, {'brush': '..x.....', 'snare': '....-ooo'}, .9); s.beat('kick', 7, {'kick': 'o...o...'}); s.beat('cym', 7, {'ride': 'o.xo....'}, .7)
    s.beat('toms', 15, {'tomhi': '......xxx...', 'tomlo': '.........xxX'}); s.beat('snare', 15, {'snare': 'x..o..o.....'}, .8); s.beat('kick', 15, {'kick': 'x...x...'})
    for b in (23, 39): s.beat('kick', b, {'kick': 'X..X..X.'}, 1, 1, True); s.beat('snare', b, {'snare': 'X..X..X.'}, .9, 1, True); s.beat('cym', b, {'crash': 'x.......'}, .7)
    s.beat('toms', 31, {'tomhi': '...xxo......', 'tomlo': '......xxoxxX'}); s.beat('snare', 31, {'snare': 'x.....o..o..'}, .7); s.beat('kick', 31, {'kick': 'x...x...'})
    return s

# ------------------------------------------------------------------ Sumi Pass: taiko and shamisen over drum and bass. 172
def sumi():
    s = Song('sumi', 172, 32, 4, seed=23, room=hall(9, 1.5, 5200, 1.5, .4)); s.tint = 3; s.air = -1.5
    s.track('kick', 'rhythm', -4.5, human=.001); s.track('snare', 'rhythm', -4, 0, -17, human=.001); s.track('ghost', 'rhythm', -12.5, .12, -18, human=.003); s.track('hat', 'rhythm', -13.5, .25, human=.003)
    s.track('taiko', 'rhythm', -4, -.1, -9, human=.006); s.track('shime', 'rhythm', -14, .4, -13, human=.004); s.track('kane', 'rhythm', -22, -.45, -14)
    s.track('bass', 'rhythm', -4.5, human=.002, bands=[('hp', 32), ('pk', 700, .8, -3)], pump=('kick', .6, .06))
    s.track('sham', 'melody', 0, -.08, -12, human=.004); s.track('sham2', 'melody', -5, .42, -12, human=.007); s.track('flute', 'melody', -2, .15, -5, human=.012); s.track('koto', 'melody', -5.5, -.4, -8)
    sh = lambda bar, t, tr='sham', v=.85, **k: s.line(tr, shamisen, bar, t, v, tie=.9, mark=tr == 'sham', **k)

    # Intro: one drum in the mist, the motif in free air
    s.beat('taiko', -4, {'odaiko': 'X...............'}); s.beat('taiko', -3, {'odaiko': '..........o.x...'}); s.beat('taiko', -2, {'odaiko': 'X.....x.....x...'}); s.beat('kane', -4, {'kane': '........x.......'}, .8, 2)
    sh(-4, '!D4:3 !A4:3 /F5:2 | ~E5:3 E5:2 E5:1.2 E5:1 E5:.8'); sh(-2, 'E4:3 Bb4:3 /A5:2 | F5:1 E5:1 D5:2 A4:1 Bb4:1 A4:1 F4:1')
    s.beat('taiko', -1, {'nagado': 'o.o.o.o.xxxxxXXX', 'odaiko': 'x...........x...'}); s.beat('shime', -1, {'shime': '--------ooooxxxx'}); s.line('flute', bamboo, -2, 'r:4 A5:10', .55)

    def breakbeat(bar, n, v=1., busy=False):
        for b in range(n):
            s.beat('kick', bar + b, {'kick': ['X.........x.....', 'X.x.......x..x..', 'X.........x.....', 'X..x......xx....'][b % 4]}, v, 1, True)
            s.beat('snare', bar + b, {'crack': ['....X.......X...', '....X.......X...', '....X.......X...', '....X.......X..x'][b % 4]}, v, 1, True)
            s.beat('ghost', bar + b, {'crack': ['.......o.-....-.', '.......o.o......', '..-....o.-....o.', '.......o.-.o.o..'][b % 4]}, v)
            s.beat('hat', bar + b, {'hat': 'x-o-x-o-x-o-x-o-' if busy else 'x.o.x.o.x.o.x.o.', 'open': '..............o.' if b % 2 else '................'}, v)
            if busy: s.beat('hat', bar + b, {'ride': 'x...x...x...x...'}, .7)
    drums = lambda bar, n, v=.8: [s.beat('taiko', bar + b, {'odaiko': 'X.....x.....x...', 'nagado': ['................', '..........o.o.xx'][b % 2]}, v) for b in range(n)]
    def low(bar, m, text, lo=170, hi=850, v=.85):  # rhythm in eighths on one root
        s.line('bass', lambda k, sec, vel, r, **a: reese(k, sec, vel, r, lo, hi, 1.43), bar, ' '.join(f'{m}:{t}' if t[0] != 'r' else 'r:' + t[1:] for t in text.split()), v, tie=.97)

    # Colour: mist lifting. Soft strings that hardly move while the bass walks under them, koto rain, far voices on the ridge
    s.chords = 'Dm Dm Asus Dm Dm Dm BbM Asus Dm C BbM Asus Dm C BbM Asus BbM BbM Asus Asus Gm Gm Asus A7 Dm Dm Asus Dm Dm BbM Asus Dm'.split()
    s.track('mist', 'colour', -6, 0, -8, bands=[('hp', 200)], human=.02, pump=('kick', .3, .09)); s.track('rainL', 'colour', -11, -.65, -6, human=.005); s.track('rainR', 'colour', -11, .65, -6, human=.005); s.track('far', 'colour', -9, .1, -3, human=.02); s.track('ride', 'colour', -20, -.3, human=.003)
    MIST = {'Dm': 'D4 A4 E5 F5', 'Asus': 'E4 A4 D5 E5', 'BbM': 'D4 A4 E5 F5', 'C': 'E4 G4 D5 E5', 'Gm': 'D4 A4 Bb4 F5', 'A7': 'E4 G4 C#5 E5'}
    for i, c in enumerate(s.chords):
        if i % 2 == 0 or c != s.chords[i - 1]:
            long = 2 if i % 2 == 0 and i + 1 < 32 and s.chords[i + 1] == c else 1
            for m in notes(MIST[c]): s.put('mist', s.at(i, 0), wash(m, long * 240 / s.bpm, .8, s.rng, 480 if i < 16 else 420, 1700 if i >= 24 else 1300, .3, .5))
        up = ladder(c, 62 if i % 2 == 0 else 67, 9); order = [0, 2, 4, 3, 5, 4, 6, 5, 7, 6, 8, 6, 5, 4, 3, 1] if i % 2 == 0 else [8, 6, 7, 5, 6, 4, 5, 3, 4, 2, 3, 1, 2, 4, 5, 7]
        for k, q in enumerate(order): s.put('rainL' if k % 2 == 0 else 'rainR', s.at(i, k / 4), koto(up[q], .3, (.62 if k in (0, 6, 12) else .42) * (1 + s.rng.normal(0, .08)), s.rng))
    s.line('far', aah, 8, 'A4:16 | A4:8 A4:8 | D5:16 | D5:8 E5:8', .7, tie=1.02, arch=0); s.line('far', aah, 16, 'D5+A5:16 | E5+A5:16 | D5+Bb5:16 | E5+A5:8 E5+G5:8', .9, tie=1.02, arch=0); s.line('far', aah, 24, 'A5:8 A5:8 | E5:8 F5:8 | A5:8 D5:8 | E5:8 D5:6 r:2', .8, tie=1.02, arch=0)
    s.beat('ride', 0, {'ride': 'x.o.x.o.x.o.x.o.'}, .8, 16); s.beat('ride', 24, {'ride': 'x.o.x.o.x.o.x.o.'}, .9, 7)

    # A: the motif, then its answer, running
    roots = 'D2 D2 A1 D2 D2 D2 Bb1 A1'.split()
    for i, m in enumerate(roots): low(i, m, '3 r2 1 2' if i % 2 == 0 else '5 1 2')
    breakbeat(0, 8); drums(0, 8, .75); s.beat('shime', 0, {'shime': 'o--o--o-o--o--o-'}, .8, 8); s.beat('kane', 0, {'kane': 'x...x...', 'kanedead': '..xx..xx'}, .7, 8)
    sh(0, "!D4:3 !A4:3 !/F5:2 | E5:3 E5:2 E5:1 E5:1 E5:1 | !E4:3 !Bb4:3 !/A5:2 | F5:2 E5:1 ~D5:3 D4:1 D4:1")
    sh(4, "!D4:3 !A4:3 !/F5:2 | E5:2 F5:1 E5:1 D5:1 Bb4:1 A4:1 F4:1 | D4:1 F4:1 Bb4:1 D5:1 E5:1 F5:1 A5:1 Bb5:1 | !A5:3 F5:1 ~E5:4")
    # A': the flute sings over a shamisen that has stopped being polite
    roots = 'D2 C2 Bb1 A1 D2 C2 Bb1 A1'.split()
    for i, m in enumerate(roots): low(8 + i, m, '2 1 r1 2 2' if i % 2 == 0 else '3 1 1 1 2', 200, 1300)
    breakbeat(8, 8, 1, True); drums(8, 8, .8); s.beat('shime', 8, {'shime': 'x-oox-oox-oox-oo'}, .7, 8); s.beat('kane', 8, {'kane': 'x...x...', 'kanedead': '..xx..xx'}, .8, 8)
    for i in range(8):
        a, b = [('D4', 'A4'), ('E4', 'A4'), ('D4', 'Bb4'), ('E4', 'A4')][i % 4]; top = ['F5', 'E5', 'D5', 'E5', 'A5', 'E5', 'F5', 'E5'][i]
        sh(8 + i, f"!{a}:1 {a}:.5 {a}:.5 {b}:1 !{a}:1 {a}:.5 {a}:.5 {b}:1 !{top}:1 {b}:1", v=.72); sh(8 + i, f"r:3 {b}:.5 {b}:.5 r:2 {top}:2", 'sham2', .6)
    s.line('flute', bamboo, 8, "D5:3 A5:3 F5:2 | E5:8 | F5:3 A5:3 Bb5:2 | A5:8 | D5:3 A5:3 F5:2 | E5:6 F5:1 E5:1 | D5:3 F5:3 A5:2 | A5:5 r:3", .85, tie=1., mark=True)
    # B: the ridge. Half time, the motif twice as slow, koto falling like rain
    for i, (m, ns) in enumerate(zip('Bb1 Bb1 A1 A1 G1 G1 A1 A1'.split(), ['Bb3 F4 A4 D5 E5 A5', 'Bb3 F4 A4 D5 F5 A5', 'A3 E4 A4 Bb4 E5 A5', 'A3 E4 A4 D5 E5 F5', 'G3 D4 A4 Bb4 E5 A5', 'G3 D4 F4 Bb4 D5 A5', 'A3 E4 Bb4 D5 E5 A5', 'A3 E4 G4 C#5 E5 A5'])):
        n = ns.split(); s.line('koto', koto, 16 + i, ' '.join(f'{n[k]}:1' for k in ((0, 2, 3, 4, 5, 4, 3, 2) if i % 2 == 0 else (0, 1, 3, 4, 5, 3, 4, 2))), .62); low(16 + i, m, '8' if i < 6 else '4 4', 110, 380, .8)
    s.line('flute', bamboo, 16, "D5:6 A5:6 F5:4 | ~E5:14 r:2 | E5:6 Bb5:6 A5:4 | F5:6 E5:6 D5:3 r:1", .95, tie=1., mark=True)
    for b in range(7): s.beat('taiko', 16 + b, {'odaiko': 'X.......x.x.....' if b % 2 == 0 else 'X.......x.......', 'ka': '............x.x.' if b % 2 else '................'}, .95)
    s.beat('snare', 16, {'crack': '........X.......'}, .8, 7, True); s.beat('kick', 16, {'kick': 'X...............'}, .9, 7, True); s.beat('hat', 16, {'hat': 'o...o...o...o...'}, .7, 7); s.beat('kane', 16, {'kane': 'x.......'}, .8, 7)
    s.beat('taiko', 22, {'nagado': '........o.o.o.o.'}, .8); s.beat('taiko', 23, {'nagado': 'ooooooooxxxxXXXX', 'odaiko': 'X.......X...X...'}); s.beat('shime', 22, {'shime': '--------oooooooo'}); s.beat('shime', 23, {'shime': 'ooooooooxxxxxxxx'}); s.beat('snare', 23, {'crack': '........x.x.xxxx'}, .7)
    # C: down the other side, everybody
    roots = 'D2 D2 A1 D2 D2 Bb1 A1 D2'.split()
    for i, m in enumerate(roots[:7]): low(24 + i, m, '1 1 1 r1 2 1 1' if i % 2 == 0 else '2 1 2 1 2', 220, 1900, .95)
    breakbeat(24, 7, 1, True); drums(24, 7, .95); s.beat('shime', 24, {'shime': 'xooxooxoxooxooxo'}, .8, 7); s.beat('kane', 24, {'kane': 'x.x.x.x.', 'kanedead': '.x.x.x.x'}, .8, 7)
    run = "!D4:1 D4:.5 D4:.5 D4:1 !A4:1 A4:.5 A4:.5 A4:1 !/F5:1 F5:1 | !E5:1 E5:.5 E5:.5 E5:1 F5:1 E5:1 D5:1 A4:1 Bb4:1 | !E4:1 E4:.5 E4:.5 E4:1 !Bb4:1 Bb4:.5 Bb4:.5 Bb4:1 !/A5:1 A5:1 | !F5:1 F5:.5 F5:.5 E5:1 !D5:1 D5:.5 D5:.5 A4:1 F4:1 A4:1"
    sh(24, run, v=.92); sh(24, run, 'sham2', .85, oct=-1)
    end = "!D5:1 A4:.5 Bb4:.5 D5:1 !E5:1 D5:.5 E5:.5 F5:1 !A5:1 F5:1 | !Bb5:1 A5:.5 F5:.5 E5:1 !F5:1 E5:.5 D5:.5 Bb4:1 A4:1 F4:1 | [E4 F4 A4]:2 [Bb4 D5 E5]:2 [F5 A5 Bb5]:2 [A5 F5 E5]:2 | !D5:3 !A4:3 !D4:2"
    sh(28, end, v=.95); sh(28, end, 'sham2', .85, oct=-1)
    s.line('flute', bamboo, 24, "D5:3 A5:3 F5:2 | E5:8 | E5:3 Bb5:3 A5:2 | F5:3 E5:3 D5:2 | A5:8 | Bb5:6 A5:2 | E5:8 | D5:6 r:2", .8, tie=1.)
    low(31, 'D2', '3 3 2', 220, 1900, .95); s.beat('kick', 31, {'kick': 'X.....X.....X...'}, 1, 1, True); s.beat('snare', 31, {'crack': 'X.....X.....X...'}, .9, 1, True); s.beat('taiko', 31, {'odaiko': 'X.....X.....X...', 'nagado': '..............xx'})
    for b in (0, 8, 24): s.beat('hat', b, {'crash': 'X...............'}, .9)
    return s

# ------------------------------------------------------------------ The Works: industrial electro, hammers and pipes. 128
def works():
    s = Song('works', 128, 24, 2, seed=37, room=hall(15, 1.9, 5000, 2.2, .5)); s.tint = 3; s.air = 4
    s.track('kick', 'rhythm', -1.5, human=0); s.track('clap', 'rhythm', -6, .05, -14, bands=[('hs', 3500, .7, 5)], human=.001); s.track('hat', 'rhythm', -7, .3, human=.002); s.track('steam', 'rhythm', -7, -.35, -18, human=.001)
    s.track('anvil', 'rhythm', -8, .45, -9, human=.002); s.track('plate', 'rhythm', -10, -.45, -10, human=.002); s.track('bass', 'rhythm', -3.5, human=.0005, bands=[('hp', 34), ('pk', 1300, .8, 5), ('hs', 3000, .7, 4)], pump=('kick', .55, .07))
    s.track('pipes', 'melody', -2, .1, -8, bands=[('hp', 120), ('hs', 1800, .7, 6)], human=.003, pump=('kick', .2, .08)); s.track('lead', 'melody', 0, -.1, -13, bands=[('hs', 2400, .7, 8)], human=.002, pump=('kick', .25, .08)); s.track('stab', 'melody', -7, .35, -12, bands=[('hs', 2400, .7, 5)], human=.001); s.track('horn', 'melody', -6, -.3, -5, human=.01); s.track('hum', 'melody', -14, 0, -14, pump=('kick', .6, .1)); s.track('dial', 'melody', -7, -.35, -7, human=.003)

    def seq(bar, m, pat='0.0+0.+00.0+0.b.', v=.85, hi=1500):  # sixteenths: 0 root, + octave, b flat second, 5 fifth, 7 flat seventh
        for i, c in enumerate(pat):
            if c != '.': s.put('bass', s.at(bar, i / 4), ebm(note(m) + {'0': 0, '+': 12, 'b': 1, '5': 7, '7': 10}[c], 60 / s.bpm / 4 * .85, v * (1 if i % 4 else .92) * (1.1 if c == '+' else 1), s.rng, hi))
    four = lambda bar, n: s.beat('kick', bar, {'boom': 'X...X...X...X...'}, 1, n, True)
    metal = lambda bar, n, v=1.: (s.beat('anvil', bar, {'anvil': 'x.....x.....x...'}, v, n, True), s.beat('plate', bar, {'plate': '..........x...o.'}, v, n))
    tops = lambda bar, n, v=1.: (s.beat('hat', bar, {'hat': 'o-x-o-x-o-x-o-xo'}, v, n), s.beat('steam', bar, {'steam': '..x...x...x...x.'}, v, n))

    # Intro: the shift starts
    metal(-2, 2); s.beat('kick', -2, {'boom': 'X.......X.......'}, 1); s.beat('kick', -1, {'boom': 'X...X...X.X.XX..'}, .95); s.line('pipes', pipe, -2, '!D3:3 !A3:3 !F4:2 | !E4:8', .95, mark=True); s.beat('steam', -1, {'steam': '............xxXX'})
    s.line('hum', lambda m, sec, v, r: v * .5 * morph(saws(hz(m), sec, (-7, 0, 6), r), np.linspace(120, 900, int(sec * SR))), -2, 'D2:16', .8)

    roots = ['D2', 'D2', 'Eb2', 'D2', 'D2', 'D2', 'Bb1', 'A1']; s.chords = 'Dm Dm Eb Dm Dm Dm Bb A Dm Dm Bb Bb Gm Gm A7 A7 Dm Dm Eb Dm Dm Dm Bb A'.split()
    # Colour: the lamps come on. Wide soft chords that breathe with the kick, sparks running up the gantries, far voices
    s.track('glow', 'colour', -5, 0, -9, bands=[('hp', 180), ('hs', 2500, .7, 3)], human=.004, pump=('kick', .5, .11)); s.track('sparkL', 'colour', -11, -.6, -7, human=.001); s.track('sparkR', 'colour', -11, .6, -7, human=.001); s.track('far', 'colour', -10, 0, -4, human=.02)
    GLOW = {'Dm': 'D4 A4 E5 F5', 'Eb': 'Eb4 Bb4 D5 G5', 'Bb': 'D4 Bb4 C5 F5', 'A': 'C#4 A4 B4 E5', 'A7': 'E4 A4 C#5 G5', 'Gm': 'D4 Bb4 D5 A5'}
    for i, c in enumerate(s.chords):
        for m in notes(GLOW[c]): s.put('glow', s.at(i, 0), wash(m, 240 / s.bpm * .98, .8, s.rng, 700, 2900 if i >= 16 else 2100, .06, .18))
        up = ladder(c, 69, 8)
        for k in range(16):
            if 8 <= i < 12 and k % 2: continue
            q = [0, 3, 2, 5, 4, 7, 5, 3, 1, 4, 3, 6, 5, 7, 6, 4][(k + (i % 2) * 8) % 16]; s.put('sparkL' if k % 2 else 'sparkR', s.at(i, k / 4), spark(up[q], .12, (.8 if k in (0, 6, 12) else .5) * (1 + s.rng.normal(0, .06)), s.rng))
    s.line('far', aah, 8, 'A5:16 | F5+Bb5:16 | G5+Bb5:16 | G5+C#6:8 E5+A5:8', .8, tie=1.02, arch=0); s.line('far', aah, 16, 'A5:16 | G5:8 A5:8 | A5:16 | F5:8 E5:8', .8, tie=1.02, arch=0)

    # A: pipes carry the motif, low, over the sequence
    four(0, 8); metal(0, 8); tops(0, 8); s.beat('clap', 0, {'clap': '....x.......x...'}, .9, 7, True)
    for i, m in enumerate(roots): seq(i, m, '0.0+0.+00.0+0.b.' if m == 'D2' else '0.0+0.+00.0+0.5.')
    s.line('pipes', pipe, 0, "!D3:3 !A3:3 !F4:2 | E4:6 D4:1 E4:1 | !Eb3:3 !Bb3:3 !G4:2 | F4:3 E4:3 D4:2 | !D3:3 !A3:3 !F4:2 | E4:4 r:2 D4:1 E4:1 | F4:3 D4:3 Bb3:2 | C#4:3 E4:3 A3:2", .9, tie=2., mark=True)
    s.line('lead', blade, 5, "r:4 D5:1' D5:1' E5:1 F5:1", .5); s.line('lead', blade, 7, "r:2 A4:1' A4:1' C#5:1 E5:1 /G5:2", .6)
    s.beat('clap', 7, {'clap': '....x.......x.xx'}, .9, 1, True)
    # B: the hall at night. Drums go; horns, dials and the hum; then the hammers come back one by one
    pads = ['D3 A3 F4', 'D3 A3 F4', 'Bb2 F3 D4', 'Bb2 F3 D4', 'G2 D3 Bb3', 'G2 D3 Bb3', 'A2 E3 C#4', 'A2 E3 C#4']
    for i in range(0, 8, 2): s.line('horn', horn, 8 + i, pads[i].replace(' ', '+') + ':15', .8); s.line('hum', lambda m, sec, v, r: v * .5 * morph(saws(hz(m), sec, (-7, 0, 6), r), 150 * 6 ** np.linspace(i / 8, i / 8 + .25, int(sec * SR))), 8 + i, roots[0].replace('D2', pads[i].split()[0]) + ':16', .8)
    s.line('dial', vibes, 8, "D5:3 A5:3 F6:2 | E6:6 D6:1 C6:1 | D5:3 A5:3 F6:2 | E6:8 | Bb4:3 D5:3 G5:2 | F5:3 E5:3 D5:2 | C#5:3 E5:3 A5:2 | G5:2 E5:2 C#5:2 A4:2", .8, tie=1.5, mark=True)
    for i in range(8): seq(8 + i, pads[i].split()[0].replace('3', '2').replace('G2', 'G1').replace('Bb2', 'Bb1').replace('A2', 'A1'), '0..0..0...0.....' if i < 4 else '0..0..0.0.0.0.00', .6 + .04 * i, 250 + 170 * i)
    s.beat('hat', 8, {'hat': '..o...o...o...o.'}, .7, 8); s.beat('plate', 8, {'plate': '............o...'}, .8, 4); s.beat('anvil', 10, {'anvil': '......o.........'}, .8, 2); s.beat('kick', 12, {'boom': 'X.......X.......'}, .85, 2, True); s.beat('kick', 14, {'boom': 'X...X...X...X...'}, .9, 1, True)
    metal(12, 3, .9); s.beat('clap', 14, {'clap': '....o...o.o.o.o.'}, .7); s.beat('clap', 15, {'clap': 'o.o.o.o.xxxxXXXX'}, .7); s.beat('steam', 15, {'steam': 'o.o.o.o.xxxxxxxx'}); s.beat('kick', 15, {'boom': 'X...X...X.......'}, .95, 1, True)
    # A': the saw joins the pipes, chords on the off-beat, bass in fifths
    four(16, 7); metal(16, 7); tops(16, 7, 1.1); s.beat('clap', 16, {'clap': '....X.......X...'}, 1, 7, True); s.beat('hat', 16, {'open': '..x...x...x...x.'}, .6, 7)
    for i, m in enumerate(roots[:7]): seq(16 + i, m, '0+0+0.+00+0+5.7+', .95, 2600)
    top = "!D4:3 !A4:3 !/F5:2 | ~E5:6 D5:1 E5:1 | !Eb4:3 !Bb4:3 !/G5:2 | F5:3 E5:3 D5:2 | !D4:3 !A4:3 !/F5:2 | E5:3 F5:1 E5:1 D5:1 C5:1 A4:1 | !/Bb4:3 D5:3 F5:2 | !E5:3 !C#5:3 !A4:2"
    s.line('lead', blade, 16, top, .85, mark=True); s.line('pipes', pipe, 16, top, .85, -1, tie=2.)
    for i, c in enumerate(['A3 D4 F4', 'A3 D4 F4', 'Bb3 Eb4 G4', 'A3 D4 F4', 'A3 D4 F4', 'A3 C4 F4', 'Bb3 D4 F4']):
        for bt in (.5, 1.5, 2.5, 3.5): s.chord('stab', blade, 16 + i, bt, notes(c), .11, .7, 0)
    s.beat('kick', 23, {'boom': 'X.....X.....X...'}, 1, 1, True); s.beat('clap', 23, {'clap': 'X.....X.....X...'}, 1, 1, True); s.beat('anvil', 23, {'anvil': 'X.....X.....X...'}, 1, 1, True); s.beat('steam', 23, {'steam': '..............xX'})
    seq(23, 'A1', '0.....+.....0...', 1., 2600); s.line('horn', horn, 23, 'A2+E3+C#4:6', .7)
    return s

# ------------------------------------------------------------------ Menu: the cafe on the quay, after lunch. 96
def menu():
    s = Song('menu', 96, 24, 1, swing=.64, seed=52, room=hall(21, .9, 5500, 1., .6))
    st, tn = 'band', 'tune'; s.rests = [[2, 0, 8], [3, 16, 24]]
    s.track('bass', st, -4, 0, -20, bands=[('pk', 800, 1, 3), ('hp', 38)], human=.008); s.track('comp', st, -8, -.38, -13, bands=[('hp', 130), ('pk', 1900, .9, 4)], human=.006)
    s.track('brush', st, -12.5, .25, -16, human=.01); s.track('tap', st, -11, .2, -13, human=.008, lag=.008); s.track('kick', st, -17); s.track('pencil', st, -14, -.55, -20, human=.007); s.track('odd', st, -20, .5, -8)
    s.track('lead', tn, 0, -.08, -11, bands=[('hs', 2200, .7, 4)], human=.012, lag=.012); s.track('box', tn, -2.5, .22, -10, human=.012); s.track('horn', tn, -3, .32, -8, human=.012, lag=.01); s.track('vibes', st, -7.5, -.25, -8, human=.01)
    V = {k: notes(v) for k, v in {'Dm9': 'F3 C4 E4 A4', 'G13': 'F3 B3 E4 A4', 'Em': 'G3 Bb3 D4 A4', 'A7': 'G3 Bb3 C#4 E4', 'Dm6': 'F3 A3 B3 E4', 'Gm9': 'F3 Bb3 D4 A4', 'C13': 'E3 Bb3 D4 A4', 'F': 'E3 A3 C4 G4', 'Bb': 'D3 A3 C4 F4', 'A13': 'G3 C#4 F4 Bb4', 'Bb13': 'Ab3 D4 G4 C5'}.items()}
    changes = 'Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 A7/A13 Dm6 Gm9 C13 F Bb Em A13 Dm9 Bb13/A7 Dm9 G13 Em/A7 Dm6 Dm9 Gm9/C13 Bb13/A13 Dm6/A7'.split(); s.chords = changes
    lines = """D2:4 A2:3 D2:1|G2:4 D2:3 F2:1|E2:4 A2:3 C#2:1|D2:4 A1:2 C2:2|D2:4 A2:3 D2:1|G2:4 C2:3 D2:1|E2:4 A2:2 G2:2|D2:3 A2:1 D3:2 F#2:2|G2:2 A2:2 Bb2:2 D3:2|C3:2 Bb2:2 G2:2 E2:2|F2:2 A2:2 C3:2 E3:2|D3:2 C3:2 Bb2:2 F2:2
E2:2 G2:2 Bb2:2 D3:2|C#3:2 A2:2 G2:2 E2:2|D2:2 F2:2 A2:2 C3:2|Bb2:4 A2:2 C#2:2|D2:4 A2:3 D2:1|G2:4 D2:3 F2:1|E2:4 A2:3 C#2:1|D2:4 A1:2 C2:2|D2:4 A2:3 D2:1|G2:4 C2:3 D2:1|Bb2:4 A2:2 G2:2|D2:4 A2:2 C#2:2""".replace('\n', '|').split('|')
    s.line('lead', archtop, -1, 'r:4 r:1 A3:1 [C4 C#4 F4]:2', .6); s.beat('brush', -1, {'brush': '....o.o.'}, .6)
    for i in range(24):
        two = changes[i].split('/'); c = lambda b: V[two[min(len(two) - 1, b // 2)]]; full = .78 if i < 4 else .88 if i < 8 else 1. if i < 16 else 1.1
        s.line('bass', upright, i, lines[i], .8 * full, arch=0)
        for b in (1, 3): s.chord('comp', nylon, i, b, c(b), .2 if b == 1 else .14, .75 * full, .011)
        if i % 2: s.chord('comp', nylon, i, 3.5, c(3), .3, .5, .009)
        else: s.chord('comp', nylon, i, 0, c(0)[:3], .5, .5, .016)
        if i % 4 == 2: s.chord('comp', nylon, i, 1.5, c(1)[1:], .1, .35, .006, up=True)
        for b in range(4): s.put('brush', s.at(i, b) - .03, sweep(60 / s.bpm * 1.02, .8 if b % 2 else .55, s.rng, 2900 + 500 * (b % 2)))
        s.beat('tap', i, {'brush': '..x...x.' if i % 4 != 3 else '..x..-xo', 'rim': '......-.' if 8 <= i < 16 else '........'}, .9 * full); s.beat('kick', i, {'kick': 'o...-...'}, .8)
        for k, v in ((0, .5), (1, .95), (1.5, .45), (2, .5), (3, .95), (3.5, .55)): s.put('pencil', s.at(i, k) - .02, pencil(.13 if v > .6 else .085, v, s.rng, .2 if v > .6 else .15))
    for b, t in ((1, "r:4 B4:1 D5:1 F5:2"), (3, "r:3 F4:1 B4:1 E5:3"), (5, "r:6 G4:1 D5:1"), (7, "r:4 F5:1 E5:1 B4:2"), (17, "r:5 F5:1 B5:2"), (21, "r:4 Bb4:1 E5:1 A5:2")): s.line('vibes', vibes, b, t, .5, tie=1.6)
    # A: the guitar tells it
    s.line('lead', archtop, 0, "D4:3 A4:3 /F5:2 | ~E5:5 r:1 D5:1 C5:1 | E4:3 Bb4:3 /G5:2 | F5:2 E5:1 ~D5:4 r:1", .68, mark=True)
    s.line('lead', archtop, 4, "D4:3 A4:3 /F5:2 | ~A5:3 G5:1 F5:1 D5:2 Bb4:1 | /C#5:2 E5:1 G5:1 [F5 E5 C#5]:2 Bb4:2 | A4:3 B4:1 ~D5:3 r:1", .8, mark=True)
    s.line('horn', mute, 1, "r:5 [A4 C5 D5]:2 r:1", .45); s.line('horn', mute, 3, "r:4 /F4:1' A4:1 ~B4:2", .55, wah=((0, 0), (.09, 1), (.25, .3), (9, .2))); s.line('horn', mute, 7, "r:5 [A4 B4 D5]:2 /F5:1'", .5)
    # B: the accordion walks it round the harbour, same steps, new street every two bars
    s.line('box', reed, 8, "D5:3 F5:3 A5:2 | G5:6 E5:1 F5:1 | C5:3 E5:3 G5:2 | F5:6 D5:1 E5:1 | D5:3 Bb4:3 G4:2 | F5:2 E5:1 C#5:5 | A4:3 D5:3 F5:2 | E5:5 r:3", .7, tie=.97, mark=True, bright=.5, wide=7)
    s.line('box', reed, 8, "Bb4:6 r:2 | Bb4:6 r:2 | A4:6 r:2 | A4:6 r:2 | Bb4:6 r:2 | G4:7 r:1 | F4:6 r:2 | G#4:4 G4:2 r:2", .38, tie=.97, bright=.3, wide=7)
    s.line('lead', archtop, 9, "r:3 [Bb4 D5 E5]:2 A4:1 G4:2", .5); s.line('lead', archtop, 11, "r:3 [A4 C5 E5]:2 D5:1 C5:2", .5); s.line('lead', archtop, 13, "r:3 [G4 Bb4 C#5]:2 E5:1 F5:2", .55); s.line('lead', archtop, 15, "r:3 [D4 F4 G#4]:2 [C#5 Bb4 A4]:2 G4:1", .6)
    for b, ns in ((8, 'D5 F5 A5'), (10, 'E5 G5 C6'), (12, 'D5 G5 Bb5'), (14, 'E5 A5 C6')): s.chord('vibes', vibes, b, .5, notes(ns), 1, .5, .05)
    # A': the muted trumpet has had a coffee
    s.line('horn', mute, 16, "D4:3 A4:3 /F5:2 | ~E5:5 r:1 D5:1 C5:1 | E4:3 Bb4:3 /G5:2 | F5:2 E5:1 ~D5:4 r:1", .92, mark=True)
    s.line('horn', mute, 20, "D4:3 A4:3 /F5:2 | ~A5:3 G5:1 F5:1 D5:2 Bb4:1 | /C5:2 D5:1 F5:1 [E5 C#5 Bb4]:2 G4:2 | A4:3 F4:1 D4:2 r:2", .8, mark=True)
    s.line('lead', archtop, 17, "r:3 [B4 D5 F5]:2 A5:1 G5:1 E5:1", .5); s.line('lead', archtop, 19, "r:4 [A4 B4 D5]:2 [E5 F5 A5]:2", .5); s.line('lead', archtop, 21, "r:2 D4:1 F4:1 [Bb4 D5 E5]:2 G5:2", .5); s.line('lead', archtop, 23, "r:3 A3:1 [C4 C#4 E4]:2 [G4 Bb4 C#5]:2", .6)
    for b, ns in ((16, 'F5 A5 C6'), (18, 'G5 Bb5 D6'), (20, 'F5 A5 E6'), (23, 'F5 B5 E6')): s.chord('vibes', vibes, b, .5, notes(ns), 1, .45, .06)
    for b, k in ((3.75, 'cup'), (11.75, 'cup'), (15.9, 'page'), (7.9, 'page')): s.beat('odd', int(b), {k: '......x.' if k == 'cup' else '.......x'}, .8)
    return s

# ------------------------------------------------------------------ The fridge door: a very small child has the tune, and will not be helped. 108
def fridge():
    s = Song('fridge', 108, 20, 1, swing=.57, seed=5, room=hall(31, .42, 5000, .7, .6)); s.major = True
    s.chords = 'D A Em7 D D A Em7/A D G D Em7 A Bm G Em7 A D A Em7 A/D'.split()
    s.track('shoe', 'rhythm', -8, 0, -18, human=.006); s.track('lid', 'rhythm', -13, .15, -16, human=.008); s.track('palms', 'rhythm', -12, -.25, -12, human=.012); s.track('rice', 'rhythm', -19, .4, human=.008); s.track('bass', 'rhythm', -6, 0, -22, human=.008); s.track('uke', 'rhythm', -8, -.3, -14, human=.008)
    s.track('toy', 'melody', 0, .08, -12, human=.012); s.track('xylo', 'melody', -4, -.35, -11, human=.010); s.track('reed', 'melody', -3, .25, -13, human=.012); s.track('kazoo', 'melody', -8, -.15, -12, human=.015); s.track('gags', 'melody', -8, .3, -11, human=.006)
    U = {'D': 'A4 D4 F#4 A4', 'A': 'A4 C#4 E4 A4', 'G': 'G4 D4 G4 B4', 'Em7': 'G4 D4 E4 B4', 'Bm': 'B3 D4 F#4 B4'}; R = {'D': ('D3', 'A2'), 'A': ('A2', 'E3'), 'G': ('G2', 'D3'), 'Em7': ('E3', 'B2'), 'Bm': ('B2', 'F#3')}
    T = lambda b, t, v=.75, **k: s.line('toy', toy, b, t, v, tie=1.5, mark=True, **k); X = lambda b, t, v=.7, **k: s.line('xylo', xylo, b, t, v, tie=1.5, **k); K = lambda b, t, v=.7, **k: s.line('kazoo', kazoo, b, t, v, **k); W = lambda b, t, v=.75, **k: s.line('reed', melodica, b, t, v, **k)
    s.beat('lid', -1, {'lid': 'o.o.o.o.'}, .8); T(-1, "r:6 D4:1' D4:1'", .5)
    # One finger. It goes well until the stairs
    T(0, "D4:2 A4:2 F#5:2 r:2 | E5:3 r:5 | E4:2 B4:2 G5:2 r:2 | F#5:2 E5:1 [D#5 C#5 B4 A4]:1 [G#4 F4 D#4 C4]:1 r:3"); X(1, "r:4 E5:1 C#5:1 A4:2", .55); s.put('gags', s.at(3, 2.5), hit('spill', .8, s.rng)); s.put('gags', s.at(3, 2.45), hit('shoebox', 1., s.rng)); K(3, "r:5.6 B4:.7 /G4:1.7", .75)
    # Up again. That was not the note. That was
    T(4, "r:2 D4:2 r:1 D4:1 A4:2 | F5:1' F#5:2 r:1 E5:3 r:1 | E4:1 B4:1 G5:2 F#5:1 E5:1 C#5:2 | D5:2 r:1 A4:1' !D5:2 r:2", .7); X(7, "r:5.5 [A4 B4 C#5 D5 E5 F#5 G5 A5]:2.5", .6, swung=False); s.beat('palms', 7, {'palms': '......xx'}, .9)
    # The melodica has a lovely idea and not quite enough breath for it
    W(8, "B4:3 D5:3 G5:2 | F#5:6 E5:1 F#5:1 | G5:3 E5:3 B4:2"); W(11, "C#5:6.4 r:1.6", .8, end=-3.4); s.put('gags', s.at(11, 3.3), .35 * hit('page', .8, s.rng)[::-1])
    for b, c in enumerate(('B4 D5 G5 D5', 'A4 D5 F#5 D5', 'B4 E5 G5 E5', 'A4 C#5 E5 C#5')): q = c.split(); X(8 + b, ' '.join(f'{q[k]}:1' if (k + b) % 3 else 'r:1' for k in (0, 1, 2, 3, 0, 1, 2, 3)), .38)
    # The xylophone tries the stairs. Up, up, careful, up. Oh. And up again, faster, everyone behind it
    X(12, "B4:1 r:1 C#5:1 r:1 D5:1 r:1 E5:1 r:1 | F#5:1 r:1 G5:1 [A5 G5 F#5 E5]:1 [D5 C#5 B4 A4]:1 G4:1 r:2 | [E4 F#4 G4]:2 [A4 B4 C#5]:2 [D5 E5 F#5]:2 G5:2 | A5:3 r:1 [A4 B4 C#5 D5 E5 F#5 G5 G#5]:4", .72); s.beat('lid', 12, {'lid': 'o.o.o.o.'}, .6); s.put('gags', s.at(13, 2.6), hit('boing', .9, s.rng))
    T(12, "r:1 F#4:1' r:1 G4:1' r:1 A4:1' r:1 B4:1' | r:8 | r:4 F#4:1 G4:1 A4:1 B4:1 | C#5:3 r:5", .5); K(15, "A4:1' A4:1' B4:1' C#5:1' D5:1 E5:1 F#5:1 G5:1", .6)
    # All of them, properly, in the rhythm it was meant to have. Nearly
    tune = "!D4:3 !A4:3 !F#5:2 | E5:6 [C#5 D5]:2 | !E4:3 !B4:3 !G5:2 | F#5:3 E5:3 D#5:.6 !D5:1.4"
    T(16, tune, .7); X(16, tune, .42, oct=1); W(16, "A4:3 F#4:3 D5:2 | C#5:7 r:1 | B4:3 G4:3 B4:2 | A4:3 C#5:3 r:.6 A4:1.4", .55); K(16, "r:8 | r:2 A4:1 B4:1 C#5:2 A4:2 | r:8 | r:8", .6); s.put('gags', s.at(19, 3.35), .5 * hit('cup', .9, s.rng))

    for i, ch in enumerate(s.chords):
        c, z = (ch.split('/') * 2)[:2]; hush = i in (3, 4, 13); quiet = .65 if i < 8 else .75 if i < 16 else .85
        for k, (bt, up, v) in enumerate(((0, 0, .8), (1, 0, .6), (1.5, 1, .45), (2, 0, .7), (2.5, 1, .4), (3, 0, .6), (3.5, 1, .45))):
            if i == 3 and bt > .9 or i == 4 and bt < 2 or i == 13 and bt > 1.9 or i < 3 and bt % 1: continue
            s.chord('uke', uke, i, bt, notes(U[c if bt < 2 else z]), .32 if bt in (0, 2) else .16, v * quiet, .010, up=bool(up))
        a, b = R[c], R[z]
        if i == 3: s.line('bass', band_, i, f'{a[0]}:2 r:6', .8)
        elif i == 4: s.line('bass', band_, i, f'r:4 {a[0]}:2 {a[1]}:2', .7)
        elif i == 13: s.line('bass', band_, i, f'{a[0]}:3 r:5', .8)
        elif i < 16: s.line('bass', band_, i, f'{a[0]}:4 {b[1]}:4' if c == z else f'{a[0]}:4 {b[0]}:4', .8)
        else: s.line('bass', band_, i, f'{a[0]}:3 {a[1]}:3 {b[0]}:2', .85)
        if hush: s.beat('shoe', i, {'shoebox': 'o.......' if i != 4 else '....o...'}, .8); continue
        s.beat('shoe', i, {'shoebox': 'o...o...' if i < 8 else 'x..ox...' if i < 16 else 'x..ox..o'}, .85); s.beat('palms', i, {'palms': '......o.' if i < 4 else '..o...o.' if i < 16 else '..x...x.'}, .8)
        if i >= 5: s.beat('rice', i, {'rice': 'x-o-x-o-' if i < 16 else 'xoxoxoxo'}, .8)
        if i >= 14: s.beat('lid', i, {'lid': '..o...o.' if i < 15 else 'o.o.ooxx' if i == 15 else '..x...x.'}, .85)
    return s

PIECES = {'menu': menu, 'porto': porto, 'sumi': sumi, 'works': works, 'fridge': fridge}
