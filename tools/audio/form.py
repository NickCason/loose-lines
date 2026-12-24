"""The facts of every piece: tempo, form, and what the game has to know. Nothing here makes a sound.

THE MOTIF, four bars, 3+3+2 and then a long note. It steps out, hangs, steps out further, and slides home:
    D4:3 A4:3 F5:2 | E5:8 | E4:3 Bb4:3 G5:2 | F5:3 E5:3 D5:2
Porto Storto swings it over Dm6 Gm6 A7b9 Dm6. Sumi keeps to D E F A Bb, so its G becomes A. The Works drops the third bar to E flat. In Blackout a wall
of saws says it over a bass that walks down from D to G. The Margins has it in the old church mode, with B natural. In The Quiet Planet every step is a
slide, and Issue No. 1 shouts it in brass. In the gallery somebody practises it at half speed, over the chords of the cafe on the radio. The fridge door
has it in D major, one finger at a time.
All are in D, and each says which chord sounds when, so the game's own notes (gold, word, horn) are always at home.

STEMS. rhythm and melody are the ink. colour is the watercolour: it comes in with a long chain or a slide held in the gold, and drains again.
Blackout has pulse, band and colour instead, and the chain switches on both of the last. The gallery has room, tune and colour, and they come and go by
themselves, because it is left on for a long time."""

# bpm, bars in the loop, bars of introduction (played once), swing (0.5 is straight), seed.
# cuts: where a film may be cut, [bar, beat, strength]. 3 is a door slamming, 2 a new part, 1 a good moment. Bar 0 is where the loop begins; the introduction has
#       negative bars. Beats are written straight and swung with the piece.
# rests: when a layer sits out, for pieces that stay on for a long time: [stem, n, k, bar it leaves, bar it is back] - in rounds k, k + n, k + 2n ...
#       still: it does not follow setIntensity.   major: the third is F sharp.
# drawn: layers that are no files. The game draws them itself (room in src/audio/scenes.js); here they are only rendered to be measured with the rest.
# enter: the chain at which each stem comes in (0: always there). Without it: the third at 5.
FORM = {
    # Only heard through the radio of the gallery, so it has the gallery's tempo, length and chords
    'cafe': dict(bpm=96, bars=24, intro=1, swing=0.64, seed=52, cuts=[]),
    'gallery': dict(
        bpm=96,
        bars=24,
        intro=1,
        seed=77,
        still=True,
        drawn=['room'],
        enter=[0, 0, 0],
        rests=[
            [0, 3, 1, 4, 14],
            [1, 6, 2, 0, 16],
            [1, 6, 3, 0, 24],
            [1, 6, 5, 8, 24],
            [2, 6, 0, 0, 24],
            [2, 6, 1, 0, 7],
            [2, 6, 4, 0, 7],
            [2, 6, 4, 16, 24],
            [2, 6, 5, 0, 7],
        ],
        cuts=[(0, 0, 2), (2, 0, 1), (4, 0, 1), (8, 0, 2), (12, 0, 1), (14, 0, 1), (16, 0, 2), (20, 0, 1), (22, 0, 1)],
    ),
    'porto': dict(
        bpm=208,
        bars=40,
        intro=4,
        swing=0.61,
        seed=11,
        cuts=[
            (-4, 0, 2),
            (-3, 0, 1),
            (-2, 0, 2),
            (0, 0, 3),
            (4, 0, 1),
            (8, 0, 2),
            (12, 0, 1),
            (16, 0, 3),
            (20, 0, 1),
            (23, 0, 1),
            (23, 1.5, 1),
            (23, 3, 1),
            (24, 0, 2),
            (28, 0, 1),
            (32, 0, 3),
            (36, 0, 1),
            (39, 0, 2),
            (39, 1.5, 2),
            (39, 3, 2),
        ],
    ),
    'sumi': dict(
        bpm=172,
        bars=32,
        intro=4,
        seed=23,
        cuts=[
            (-4, 0, 2),
            (-2, 0, 1),
            (-1, 0, 1),
            (0, 0, 3),
            (4, 0, 1),
            (8, 0, 2),
            (12, 0, 1),
            (16, 0, 3),
            (20, 0, 1),
            (23, 0, 1),
            (24, 0, 3),
            (28, 0, 1),
            (31, 0, 2),
            (31, 1.5, 2),
            (31, 3, 2),
        ],
    ),
    'works': dict(
        bpm=128,
        bars=24,
        intro=2,
        seed=37,
        cuts=[
            (-2, 0, 2),
            (-1, 0, 1),
            (0, 0, 3),
            (4, 0, 1),
            (8, 0, 3),
            (12, 0, 1),
            (14, 0, 1),
            (16, 0, 3),
            (20, 0, 1),
            (23, 0, 2),
            (23, 1.5, 2),
            (23, 3, 2),
        ],
    ),
    'blackout': dict(
        bpm=104,
        bars=24,
        intro=2,
        seed=61,
        enter=[0, 2, 5],
        cuts=[
            (-2, 0, 1),
            (-1, 3, 1),
            (0, 0, 3),
            (3, 2.5, 1),
            (4, 0, 2),
            (7, 2.5, 1),
            (8, 0, 3),
            (12, 0, 2),
            (15, 2, 2),
            (16, 0, 3),
            (16, 2.5, 1),
            (17, 1.5, 1),
            (18, 0, 2),
            (18, 2.5, 1),
            (19, 1.5, 1),
            (20, 0, 2),
            (22, 0, 1),
            (23, 0, 2),
            (23, 2, 2),
        ],
    ),
    'margins': dict(
        bpm=112,
        bars=28,
        intro=2,
        seed=1312,
        cuts=[
            (-2, 0, 1),
            (-1, 0, 1),
            (0, 0, 3),
            (4, 0, 1),
            (7, 3, 1),
            (8, 0, 3),
            (12, 0, 1),
            (15, 2, 2),
            (16, 0, 3),
            (18, 0, 1),
            (20, 0, 3),
            (24, 0, 2),
            (27, 0, 1),
            (27, 2, 2),
            (27, 3, 2),
        ],
    ),
    'quiet': dict(
        bpm=72,
        bars=16,
        intro=1,
        seed=2,
        cuts=[
            (0, 0, 3),
            (1, 0, 1),
            (2, 0, 1),
            (3, 0, 1),
            (4, 0, 2),
            (5, 0, 1),
            (7, 0, 1),
            (8, 0, 3),
            (10, 0, 1),
            (12, 0, 3),
            (13, 0, 1),
            (14, 0, 1),
            (15, 0, 2),
        ],
    ),
    'issue': dict(
        bpm=176,
        bars=40,
        intro=4,
        swing=0.62,
        seed=8,
        cuts=[
            (-4, 0, 3),
            (-3, 2.5, 2),
            (-2, 0, 1),
            (-1, 2, 1),
            (0, 0, 3),
            (4, 0, 1),
            (7, 1.5, 2),
            (8, 0, 2),
            (9, 3, 1),
            (11, 3, 1),
            (12, 0, 1),
            (15, 0, 1),
            (16, 0, 3),
            (20, 0, 1),
            (24, 0, 3),
            (25, 1.5, 2),
            (26, 0, 3),
            (27, 2.5, 2),
            (28, 0, 3),
            (29, 1.5, 2),
            (30, 0, 2),
            (31, 2, 1),
            (32, 0, 3),
            (36, 0, 1),
            (39, 0, 2),
            (39, 1.5, 2),
            (39, 3, 2),
        ],
    ),
    'fridge': dict(
        bpm=108,
        bars=20,
        intro=1,
        swing=0.57,
        seed=5,
        major=True,
        cuts=[(0, 0, 2), (3, 2.5, 3), (4, 2, 1), (8, 0, 2), (11, 0, 1), (12, 0, 2), (13, 2.5, 3), (14, 0, 1), (16, 0, 3), (19, 3, 1)],
    ),
}
ORDER = ['gallery', 'porto', 'sumi', 'works', 'blackout', 'margins', 'quiet', 'issue', 'fridge']


def seconds(form, bpm, bar, beat):
    """From the first moment of the file."""
    b, f, w = int(beat // 1), beat % 1, form.get('swing', 0.5)
    f = 2 * f * w if f < 0.5 else w + (2 * f - 1) * (1 - w)
    return ((bar + form['intro']) * 4 + b + f) * 60 / bpm


def facts(name, bpm):
    """What of this goes into music.json."""
    form = FORM[name]
    out = {'cuts': [[round(seconds(form, bpm, bar, beat), 3), w] for bar, beat, w in form['cuts']]}
    out.update({k: form[k] for k in ('rests', 'enter', 'still', 'major') if form.get(k)})
    return out
