"""Render, master, encode and check the music. Same seed, same sound.

python make_music.py <work folder> render [piece ...]
    play the pieces and write their stems as wavs, with everything the game needs to know beside them
python make_music.py <work folder> encode [megabytes]
    measure every stem at every bit rate, spend the megabytes where the ear needs them, and put the finished set in public/audio in one go (default 8.9 for the
    whole folder). The game's folder is not touched before that, and pieces that are not in the work folder stay as they are
python make_music.py <work folder> table
    music.json for the wavs, for tools/audio/play_race.mjs
python make_music.py - facts
    write what form.py says (cuts, rests ...) into the game's music.json; no sound is touched
"""

import glob, importlib, json, os, shutil, sys, time, numpy as np, soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from band import SR
from codec import decode, encode, nmr
from form import facts, FORM, ORDER
from song import mask
import look

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/audio')
TARGET = -18.0
CEIL = 10 ** (-2.2 / 20)
STEMS = ['rhythm', 'pulse', 'room', 'band', 'melody', 'tune', 'colour']
RATES = [24, 30, 36, 44, 52, 60, 68, 76, 84, 96]


def lead_line(x, s):
    """How loud the tune is in every eighth of the loop, 0 to 9: the engine steps back under it."""
    from mixcheck import kpow

    p = kpow(x)
    d = 30 / s.bpm
    v = np.array([p[int((s.I / SR + k * d) * SR) : int((s.I / SR + (k + 1) * d) * SR)].mean() for k in range(s.bars * 8)])
    v = np.sqrt(v / np.percentile(v, 90))
    return ''.join(str(int(round(9 * min(1, q)))) for q in v)


def render(name, work):
    t = time.process_time()
    s = importlib.import_module('pieces.' + name).play()
    stems, start, L = s.mix()
    ink = sum(x for k, x in stems.items() if k != 'colour')
    full = sum(stems.values())
    w = f'{work}/{name}.wav'
    g = 0.1
    for _ in range(2):
        sf.write(w, ink[start : start + L] * g, SR, subtype='FLOAT')
        g *= 10 ** ((TARGET - s.soft - look.loud(w)[0]) / 20)
    # One gain curve for all stems. It looks only 12 ms either way, so it repeats with the music and the loop stays exact.
    need = np.minimum(1, CEIL / (np.abs(full * g).max(1) + 1e-9))
    hold = uniform_filter1d(minimum_filter1d(need, 1153), 577)
    full = full * g * hold[:, None]
    ink = ink * g * hold[:, None]
    sf.write(w, full, SR, subtype='FLOAT')
    for k, x in stems.items():
        x = x * g * hold[:, None]
        # one channel, 3 dB up: the game's panner spreads its power over two
        sf.write(f'{work}/{name}-{k}.wav', x.mean(1) * 2**0.5 if k in s.mono else x, SR, subtype='FLOAT')
    order = [k for k in STEMS if k in stems]
    tune = s.told if s.tellers else stems.get('melody', stems.get('tune'))
    info = {
        'bpm': round(s.bpm, 6),
        'bars': s.bars,
        'introBars': s.intro,
        'loopStart': start / SR,
        'loopLength': L / SR,
        'stems': [k if k in FORM[name].get('drawn', ()) else f'{name}-{k}.m4a' for k in order],
        **({'pan': [s.mono.get(k, 0) for k in order]} if s.mono else {}),
        'lead': lead_line(tune, s),
        'chords': [mask(h) for c in s.chords for h in (c.split('/') if '/' in c else (c, c))],
        **facts(name, s.bpm),
    }
    json.dump(info, open(f'{work}/{name}.json', 'w'))
    json.dump({k: sorted(float(round(q, 4)) for q in v) for k, v in s.onsets.items()}, open(f'{work}/{name}.onsets.json', 'w'))
    body = slice(s.I, s.I + L)
    e = [round(v) for v in look.curve(ink[body], SR, 960 / s.bpm)]
    col = (
        f"  colour adds {look.curve(full[body], SR, L / SR - .1)[0] - look.curve(ink[body], SR, L / SR - .1)[0]:.1f} dB"
        if 'colour' in stems
        else ''
    )
    print(
        f'{name:6} loop {L / SR:.2f}s  peak {20 * np.log10(np.abs(full).max()):.1f} dB  limiter {20 * np.log10(hold.min()):.1f} dB{col}  | bands '
        + ' '.join(f'{b:.0f}' for b in look.bands(ink[body].mean(1), SR))
        + f' | 4-bar levels {e} | {time.process_time() - t:.0f}s cpu',
        flush=True,
    )


def on_disk(m):
    """The stems of a piece that are files."""
    return [f for f in m['stems'] if f.endswith('.m4a')]


def join(m, folder):
    """Where to jump back. The music repeats exactly, the coding noise does not: take the 50 ms (browsers disagree by up to 44 about where a file
    starts) in which the two decoded copies agree best."""
    L = round(m['loopLength'] * SR)
    lo = round((m['introBars'] * 240 / m['bpm'] + 1.2) * SR)
    lo += -lo % 480
    score = 0
    for f in on_disk(m):
        y = decode(f'{folder}/{f}')
        n = len(y) - L - lo - round(0.2 * SR)  # and leave some file behind the loop, for browsers that cut the end short
        a, b = y[lo : lo + n], y[lo + L : lo + L + n]
        score = score + uniform_filter1d(((a - b) ** 2).sum(1), 2400)[1200:-1200] / len(m['stems']) / max((y[lo:] ** 2).mean(), 1e-9)
    k = int(np.argmin(score[::480]))
    m['loopStart'] = (lo + k * 480) / SR
    return 10 * np.log10(score[k * 480])


def save(path, J):
    open(path, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(v, separators=(',', ':')) for k, v in J.items()) + '\n}\n')


def infos(work):
    return {n: json.load(open(f'{work}/{n}.json')) for n in ORDER if os.path.exists(f'{work}/{n}.json')}


def renew(J):
    """What form.py says now counts, not what it said when the piece was rendered."""
    for n, m in J.items():
        for k in ('cuts', 'rests', 'enter', 'still', 'major'):
            m.pop(k, None)
        m.update(facts(n, m['bpm']))
    return J


def top(rate):
    """The highest frequency worth its bits at this bit rate."""
    return 9000 if rate < 36 else 11000 if rate < 44 else 13000 if rate < 60 else 14500


def encode_all(work, mb):
    J = infos(work)
    kept = {}
    if os.path.exists(f'{OUT}/music.json'):
        kept = {n: m for n, m in json.load(open(f'{OUT}/music.json')).items() if n in ORDER and n not in J}
    stay = [f for m in kept.values() for f in on_disk(m)]
    mb -= sum(os.path.getsize(f'{OUT}/{f}') for f in stay) / 1e6
    tmp = f'{work}/m4a'
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    files = [f for m in J.values() for f in on_disk(m)]
    table = {}
    cache = f'{work}/rates.json'
    old = json.load(open(cache)) if os.path.exists(cache) else {}
    for f in files:
        w = f'{work}/{f[:-4]}.wav'
        key = f'{os.path.getmtime(w):.0f}'
        if old.get(f, {}).get('key') == key:
            table[f] = old[f]
            continue
        x, _ = sf.read(w)
        secs = len(x) / SR
        cut = x[SR * 6 : SR * 26]
        sf.write(f'{work}/_c.wav', cut, SR, subtype='FLOAT')
        cut = cut if cut.ndim > 1 else np.stack([cut, cut], 1)
        r = []
        for k in reversed(RATES):
            who = encode(f'{work}/_c.wav', f'{work}/_c.m4a', k, cutoff=top(k))
            r.insert(0, (k, round(float(nmr(cut, decode(f'{work}/_c.m4a'))[0]), 2)))
            if r[0][1] > 4:
                break  # nobody would choose less than this
        table[f] = {'key': key, 'secs': secs, 'nmr': r, 'who': who}
        json.dump({**old, **table}, open(cache, 'w'))
        print(f'{f:22} ' + ' '.join(f'{k}:{v:.1f}' for k, v in r), flush=True)
    # raise the worst-sounding stem until the money is gone; when it cannot have more, the next in line may
    pick = {f: 0 for f in files}
    size = lambda: sum(table[f]['secs'] * (table[f]['nmr'][i][0] + 2) * 125 for f, i in pick.items())
    up = set(files)
    while up:
        f = max(up, key=lambda f: table[f]['nmr'][pick[f]][1])
        if pick[f] + 1 < len(table[f]['nmr']):
            pick[f] += 1
            if size() <= mb * 1e6:
                continue
            pick[f] -= 1
        up.discard(f)
    for f in files:
        k, v = table[f]['nmr'][pick[f]]
        encode(f'{work}/{f[:-4]}.wav', f'{tmp}/{f}', k, cutoff=top(k))
        print(f'{f:22} {k} kbit/s, noise to mask {v:.1f} dB, {os.path.getsize(f"{tmp}/{f}") / 1000:.0f} kB', flush=True)
    for n, m in J.items():
        print(f'{n:6} join {join(m, tmp):.0f} dB under the music, jumps back to {m["loopStart"]:.2f} s')
    whole = {**kept, **J}
    save(f'{tmp}/music.json', renew({n: whole[n] for n in ORDER if n in whole}))
    for f in os.listdir(tmp):
        shutil.copy(f'{tmp}/{f}', f'{OUT}/{f}.new')
    for f in os.listdir(tmp):
        os.replace(f'{OUT}/{f}.new', f'{OUT}/{f}')
    for f in glob.glob(f'{OUT}/*.m4a'):
        if os.path.basename(f) not in files + stay:
            os.remove(f)
    print(f'{table[files[0]]["who"]}: public/audio {sum(os.path.getsize(f) for f in glob.glob(OUT + "/*")) / 1e6:.2f} MB')


if __name__ == '__main__':
    work, what, *rest = sys.argv[1:]
    if what == 'facts':
        J = renew(json.load(open(f'{OUT}/music.json')))
        save(f'{OUT}/music.json', J)
        print('music.json:', ', '.join(f'{n} {len(m["cuts"])} cuts' for n, m in J.items()))
        sys.exit()
    os.makedirs(work, exist_ok=True)
    if what == 'render':
        for n in rest or ORDER:
            render(n, work)
    elif what == 'encode':
        encode_all(work, float(rest[0]) if rest else 8.9)
    else:
        J = infos(work)
        for m in J.values():
            m['stems'] = [f.replace('.m4a', '.wav') for f in m['stems']]
        save(f'{work}/music.json', J)
