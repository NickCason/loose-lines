"""Strokes in, fonts out: public/fonts/LooseHand.woff2, LooseMarkerA/B/C.woff2.
   ~/.venvs/loose-font/bin/python tools/font/build.py            (uv venv ~/.venvs/loose-font; fonttools brotli shapely numpy)
Every stroke is walked by a pen nib whose size and place waver a little; the ink it leaves is the outline. The marker is drawn three times, so big words can boil."""
import math, pathlib, random, sys, zlib
import numpy as np
from shapely import affinity
from shapely.geometry import MultiPoint, MultiPolygon, Polygon, LineString
from shapely.ops import unary_union
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.agl import UV2AGL
from fontTools.misc.transform import Transform
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from strokes import ACCENTED, BIG, LOWER, MARKS, SIGNS, from_kit, parse
OUT = pathlib.Path(__file__).resolve().parents[2] / 'public/fonts'
CAP, UPM = 700, 1000

CUTS = {   # nib w x h at an angle; wob: hand tremor; pen: pressure; jit/shift: each stroke lands a little turned, a little off; dry: chance of bristle nicks where a stroke leaves the paper
    'hand':   dict(nib='round', w=.70, h=.70, ang=0, wob=.028, pen=.07, jit=.7, shift=.03, dry=0, over=.16, rise=.014, bear=.47, simp=4.2, soft=.05, space=1.85),
    'marker': dict(nib='flat', w=1.32, h=.66, ang=24, wob=.022, pen=.035, jit=1.5, shift=.055, dry=.62, over=.12, rise=.03, bear=.35, simp=4.4, soft=.08, space=1.75),
}

def noise(r, n):
    """slow, smooth noise at n places, about -1..1"""
    k = max(2, n // 12 + 2); v = [r.uniform(-1, 1) for _ in range(k + 1)]; ease = lambda t: t * t * (3 - 2 * t)
    return [(lambda f: v[int(f)] * (1 - ease(f % 1)) + v[min(k, int(f) + 1)] * ease(f % 1))(i / max(1, n - 1) * (k - 1)) for i in range(n)]

def walk(pts, step=.22):
    """even steps along a stroke, corners kept"""
    out = [pts[0][:2]]
    for (x0, y0, *_), (x1, y1, *_) in zip(pts, pts[1:]):
        d = math.hypot(x1 - x0, y1 - y0); n = max(1, round(d / step))
        out += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(1, n + 1)]
    return out

def split(pts, turn=38):
    """break a stroke where the pen turns hard: a draughtsman lifts it there and overshoots"""
    runs, cur = [], [pts[0]]
    for i in range(1, len(pts)):
        cur.append(pts[i])
        if i < len(pts) - 1:
            a = math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]); b = math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
            if abs((math.degrees(b - a) + 180) % 360 - 180) > turn: runs.append(cur); cur = [pts[i]]
    runs.append(cur); return runs

def stretch(p, a, b):
    """lengthen a run at both ends"""
    (x0, y0), (x1, y1) = p[0], p[1]; d = math.hypot(x1 - x0, y1 - y0) or 1; s = (x0 - (x1 - x0) / d * a, y0 - (y1 - y0) / d * a)
    (x0, y0), (x1, y1) = p[-1], p[-2]; d = math.hypot(x1 - x0, y1 - y0) or 1; e = (x0 - (x1 - x0) / d * b, y0 - (y1 - y0) / d * b)
    return [s] + p + [e]

def nib(c, k):
    if c['nib'] == 'round': return [(math.cos(a) * c['w'] / 2 * k, math.sin(a) * c['h'] / 2 * k) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)]
    a, w, h = math.radians(c['ang']), c['w'] / 2 * k, c['h'] / 2 * k; q = .16
    P = [(-w, -h + q), (-w + q, -h), (w - q, -h), (w, -h + q), (w, h - q), (w - q, h), (-w + q, h), (-w, h - q)]
    return [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in P]

def ink(strokes, c, r, inset=True):
    """strokes on the 6 grid -> a shape on the 6 grid"""
    runs, hw = [], (c['w'] * abs(math.sin(math.radians(c['ang']))) + c['h'] * abs(math.cos(math.radians(c['ang'])))) / 2
    for s in strokes:
        for run in split(parse(s)):
            closed = math.hypot(run[0][0] - run[-1][0], run[0][1] - run[-1][1]) < .3 and len(run) > 12
            p = walk(run); L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:])); dot = L < .6
            if not dot: o = c['over'] * (.4 if closed else 1); p = stretch(p, o * r.uniform(.2, 1), o * r.uniform(.2, 1.2))
            n = len(p); nx, ny, nk = noise(r, n), noise(r, n), noise(r, n); wob = c['wob'] * (.3 if dot else 1); sh = []; cx, cy = sum(q[0] for q in p) / n, sum(q[1] for q in p) / n; j = 0 if dot else math.radians(r.gauss(0, c['jit']) * min(1, 5 / max(1, L))); dx, dy = (r.gauss(0, c['shift']) for _ in 'xy'); cen = []
            for i, (x, y) in enumerate(p):
                x, y = cx + (x - cx) * math.cos(j) - (y - cy) * math.sin(j) + dx, cy + (x - cx) * math.sin(j) + (y - cy) * math.cos(j) + dy * .5
                if inset: y = hw + y * (6 - 2 * hw) / 6 if -.4 <= y <= 6.4 else y + (hw if y < 0 else -hw)
                e = i / max(1, n - 1); k = 1 + c['pen'] * nk[i] + (.09 * math.exp(-e * L / .5) + .03 * math.exp(-(1 - e) * L / .4) if not dot else .12)
                x += nx[i] * wob; y += ny[i] * wob + x * c['rise']; cen.append((x, y)); sh.append([(x + a, y + b) for a, b in nib(c, k)])
            parts = [MultiPoint(a + b).convex_hull for a, b in zip(sh, sh[1:])] or [MultiPoint(sh[0]).convex_hull]; runs.append((unary_union(parts), cen, L))
    g = unary_union([q[0] for q in runs]); s = c['soft']; g = g.buffer(s).buffer(-2 * s).buffer(s)      # ink pools in the crotches and rounds the points
    for i, (_, cen, L) in enumerate(runs):                                                        # bristles: thin wedges of bare paper where the stroke ends in the open
        if L < 1.6 or r.random() > c['dry']: continue
        (x0, y0), (x1, y1) = cen[-3], cen[-1]; d = math.hypot(x1 - x0, y1 - y0) or 1; ux, uy = (x1 - x0) / d, (y1 - y0) / d
        if any(k != i and q[0].buffer(.05).intersects(Polygon([(x1 - .4, y1 - .4), (x1 + .4, y1 - .4), (x1 + .4, y1 + .4), (x1 - .4, y1 + .4)])) for k, q in enumerate(runs)): continue
        for _ in range(r.choice([1, 1, 2])): o, w, l = r.uniform(-.34, .34), r.uniform(.06, .11), r.uniform(.5, 1.35); T = lambda a, b: (x1 + ux * a - uy * b, y1 + uy * a + ux * b); g = g.difference(Polygon([T(1.1, o - w), T(1.1, o + w), T(-l * .4, o + w * .7 + .02), T(-l, o + .02), T(-l * .4, o - w * .7 + .02)]))
    return g

def outline(poly, pen, T, tol, sharp=46):
    """polygon -> quadratic outline: corners stay corners, everything else is a curve through its own polygon"""
    polys = list(poly.geoms) if isinstance(poly, MultiPolygon) else [poly]
    for P in polys:
        if P.is_empty or P.area < .02: continue
        for k, ring in enumerate([P.exterior, *P.interiors]):
            if k and Polygon(ring).area < .03: continue
            q = LineString(ring.coords).simplify(tol / (CAP / 6)); pts = [T.transformPoint(p) for p in list(q.coords)[:-1]]
            if len(pts) < 3: continue
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
            if (area > 0) != (k > 0): pts.reverse()                                         # TrueType: outside clockwise
            n, on = len(pts), []
            for i in range(n):
                a, b, d = pts[i - 1], pts[i], pts[(i + 1) % n]; t = abs((math.degrees(math.atan2(d[1] - b[1], d[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0])) + 180) % 360 - 180); on.append(t > sharp)
            seq = []                                                                         # on-curve corner, or off-curve with the middle implied
            for i in range(n):
                a, b = pts[i], pts[(i + 1) % n]; seq.append((a, on[i]))
                if not on[i] and not on[(i + 1) % n]: seq.append((((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), True))
                elif on[i] and on[(i + 1) % n]: pass
            j = next(i for i, s in enumerate(seq) if s[1]); seq = seq[j:] + seq[:j]; R = lambda p: (round(p[0]), round(p[1]))
            pen.moveTo(R(seq[0][0])); i = 1
            while i < len(seq):
                if seq[i][1]: pen.lineTo(R(seq[i][0])); i += 1
                else: e = seq[(i + 1) % len(seq)][0]; pen.qCurveTo(R(seq[i][0]), R(e)); i += 2
            pen.closePath()

def name(ch): return UV2AGL.get(ord(ch), 'uni%04X' % ord(ch))

def edges(g, lo, hi, n=26):
    """left and right profile of a shape in horizontal slices, for spacing"""
    from shapely.geometry import box
    out = []
    for i in range(n):
        y = lo + (hi - lo) * (i + .5) / n; q = g.intersection(box(-50, y - .06, 50, y + .06)); out.append(None if q.is_empty else (q.bounds[0], q.bounds[2]))
    return out

def build(family, cut, glyphs, seed, file, kern=True, caps_only=False):
    c, u = CUTS[cut], CAP / 6; shapes, adv, order, cmap, lsb = {}, {}, ['.notdef', 'space'], {32: 'space', 160: 'space'}, {}
    for ch, (w, strokes) in glyphs.items():
        r = random.Random(zlib.crc32(f'{seed}|{ch}'.encode())); g = ink(strokes, c, r); n = name(ch); order.append(n); cmap[ord(ch)] = n; shapes[n] = g
        x0, _, x1, _ = g.bounds
        if ch in '0123456789': W = (4.0 if cut == 'marker' else 3.75) + (c['w'] if cut == 'marker' else .3) + c['bear'] * 1.5; lsb[n] = (W - (x1 - x0)) / 2 - x0; adv[n] = W            # figures all as wide as each other
        else:
            E = [e for e in edges(g, 0, 6 if ch.isupper() or not ch.isalpha() else 4.2) if e]; f = c['bear']
            openL = np.mean([min(1.6, e[0] - x0) for e in E]) if E else 0; openR = np.mean([min(1.6, x1 - e[1]) for e in E]) if E else 0
            l = f * (1.12 - .55 * min(1, openL)); q = f * (1.12 - .55 * min(1, openR)); lsb[n] = l - x0; adv[n] = l + (x1 - x0) + q
    marks = {}
    if not caps_only:
        for m, s in MARKS.items(): n = 'mark_' + m; order.append(n); r = random.Random(zlib.crc32(f'{seed}|{m}'.encode())); shapes[n] = ink(s, c, r, False); lsb[n] = 0; adv[n] = 0; marks[m] = n
    fb = FontBuilder(UPM, isTTF=True); pens, metrics = {}, {}
    for n in ['.notdef', 'space']: p = TTGlyphPen(None); pens[n] = p.glyph(); metrics[n] = (round(c['space'] * u), 0)
    for n, g in shapes.items(): p = TTGlyphPen(None); outline(g, p, Transform(u, 0, 0, u, lsb[n] * u, 0), c['simp']); pens[n] = p.glyph(dropImpliedOnCurves=True); metrics[n] = (round(adv[n] * u), 0)
    if not caps_only:
        import unicodedata
        for m, chars in ACCENTED.items():
            for ch in chars:
                base = unicodedata.normalize('NFD', ch)[0]; b = 'dotlessi' if base == 'i' else name(base); b = b if b in shapes else 'uni0131' if base == 'i' else b
                if b not in shapes: continue
                n = name(ch); x0, _, x1, _ = shapes[b].bounds; dx = ((x0 + x1) / 2 + lsb[b] + (.12 if base.isupper() else 0)) * u; dy = (1.95 * u if base.isupper() and m != 'cedil' else 0)
                p = TTGlyphPen(pens); p.addComponent(b, (1, 0, 0, 1, 0, 0)); p.addComponent(marks[m], (1, 0, 0, 1, round(dx), round(dy))); pens[n] = p.glyph(); metrics[n] = metrics[b]; order.append(n); cmap[ord(ch)] = n
    if caps_only:
        for i in range(26): cmap[97 + i] = name(chr(65 + i))
        for a, b in {'’': "'", '‘': "'", '–': '-', '−': '-'}.items():
            if name(b) in shapes and ord(a) not in cmap: cmap[ord(a)] = name(b)
    if name('-') in shapes and 0x2212 not in cmap: cmap[0x2212] = name('-')
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(pens)
    fb.setupHorizontalMetrics({n: (metrics[n][0], fb.font['glyf'][n].xMin if hasattr(fb.font['glyf'][n], 'xMin') else 0) for n in order})
    fb.setupHorizontalHeader(ascent=900, descent=-240); fb.setupNameTable({'familyName': family, 'styleName': 'Regular', 'uniqueFontIdentifier': family, 'fullName': family, 'psName': family.replace(' ', ''), 'version': 'Version 1.0', 'licenseDescription': 'MIT. Drawn for Loose Lines.'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=1000, usWinDescent=300, sxHeight=round(4 * u), sCapHeight=CAP, usWeightClass=400 if cut == 'hand' else 800); fb.setupPost(keepGlyphNames=False)
    if kern:
        rules = kerning(shapes, lsb, adv, cmap, c, u, caps_only)
        if rules: addOpenTypeFeaturesFromString(fb.font, 'languagesystem DFLT dflt; languagesystem latn dflt; feature kern {\n' + '\n'.join(rules) + '\n} kern;')
    fb.font['head'].fontRevision = 1.0; fb.font.flavor = 'woff2'; OUT.mkdir(parents=True, exist_ok=True); fb.save(OUT / file); ttf = pathlib.Path('/tmp') / file.replace('.woff2', '.ttf'); fb.font.flavor = None; fb.save(ttf); return (OUT / file).stat().st_size, len(order)

def kerning(shapes, lsb, adv, cmap, c, u, caps):
    """measure the white between every two letters; where it is far from the usual, say so"""
    AZ = [chr(65 + i) for i in range(26)]; az = [] if caps else [chr(97 + i) for i in range(26)]; P = {}
    for ch in AZ + az + list(".,-!?'"):
        n = cmap.get(ord(ch)); g = shapes.get(n)
        if g is None: continue
        P[ch] = (n, [None if e is None else (e[0] + lsb[n], adv[n] - e[1] - lsb[n]) for e in edges(g, 0, 6, 20)], edges(g, 0, 6, 20))
    def white(a, b):
        gaps = [(x[1] if x else 1.7) + (y[0] if y else 1.7) for x, y in zip(P[a][1], P[b][1])]; near = min(gaps); return np.mean([min(g, near + 1.5) for g in gaps]) * .6 + near * .4
    ref = np.mean([white(a, b) for a in 'HNEI' for b in 'HNDI']) if caps or True else 0; rules = []
    for a in P:
        for b in P:
            if a.islower() and b.isupper(): continue
            want = ref if not (a.islower() or b.islower()) else ref * .98; k = (want - white(a, b)) * .75; k = max(-1.5, min(.35, k))
            if abs(k) * u > 14: rules.append(f'pos {P[a][0]} {P[b][0]} {round(k * u)};')
    return rules

if __name__ == '__main__':
    kit = from_kit(); hand = {k: v for k, v in kit.items() if k != ' '}; hand.update(LOWER); hand.update(SIGNS); big = {**{k: v for k, v in hand.items() if k in "0123456789.,!?'\"-+×/%&:()#→←°=*;…·№✓"}, **BIG}
    total = 0
    for fam, cut, gl, seed, file, caps in [('LooseHand', 'hand', hand, 1, 'LooseHand.woff2', False)] + [('LooseMarker' + s, 'marker', big, 10 + i, f'LooseMarker{s}.woff2', True) for i, s in enumerate('ABC')]:
        size, n = build(fam, cut, gl, seed, file, True, caps); total += size; print(f'{file:22} {n:4} glyphs {size / 1000:.1f} kB')
    print(f'total {total / 1000:.1f} kB')
