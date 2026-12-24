"""The second car: an upright family estate from the age of the ruler, with box flares bolted on by somebody who loved it too much
to sell it. This file says what is special about it; the tools, the driver, the checks and the export are in shop.py.

Its skin. The first car is a skin stretched over lines; this one is put together from panels, as a car drawn with a ruler should
be. A panel is a function of a place: below zero inside, above zero outside, and never quite flat. Where two panels meet, the
larger of their values counts, rounded off a little (smax), and that is an edge with a real radius. Three rules hold it
together. Every upright leans forward by the same nine degrees: flares, pillars, shut lines, tailgate; the nose, by twice as
much. One ribbon in the second colour runs right round the body under the shoulder, and folds out over every flare as its ledge.
And whatever is bolted on has a reason to be there.

Read it from "numbers" to "build". python brick.py --export, and everything else that shop.py lists."""

import math
import bpy  # before mathutils, which comes with it
import numpy as np
from shop import *

lin = np.linspace
xy, zy = (lambda V: V[:, :2]), (lambda V: V[:, [2, 1]])
on = lambda f: lambda V: f(V[:, 0], V[:, 1], V[:, 2])  # a function of x, y, z as one of a list of places


def bent(poly, radii, n=5):
    """a closed outline whose corners are rounded, each with its own radius"""
    p = A(poly, float)
    res = []
    for q, x, y, r in zip(p, np.roll(p, 1, 0), np.roll(p, -1, 0), np.broadcast_to(radii, len(p))):
        if not r:
            res.append(q[None])
            continue
        u, v = x - q, y - q
        k = min(r, 0.45 * np.linalg.norm(u), 0.45 * np.linalg.norm(v))
        s, e, t = q + unit(u) * k, q + unit(v) * k, lin(0, 1, n + 1)[:, None]
        res.append((1 - t) ** 2 * s + 2 * t * (1 - t) * q + t * t * e)
    return np.concatenate(res)


# fmt: off
# ------------------------------------------------------------------ numbers: metres, seen as the designer drew them, from the side and from above
WF = dict(z=1.29, y=.345, x=.808, r=.345, w=.250); WR = dict(z=-1.29, y=.364, x=.796, r=.364, w=.320)
LEAN = math.tan(math.radians(9)); upright = lambda y, z0, k=1: z0+k*LEAN*(y-.5)     # z of an upright that stands at z0 half a metre above the road
# lower body: height and half width of the shoulder line, how far the lid rises towards the middle, how far the flanks are crowned
YS = Fn((2.05, .796), (1.275, .817), (0, .842), (-1.275, .866), (-2.15, .881)); XS = Fn((2.05, .750), (1.3, .786), (.2, .806), (-1.0, .803), (-2.15, .775))
CT = Fn((2.05, .014), (1.5, .036), (.85, .056), (0, .050), (-1.4, .030), (-2.2, .014)); SIDE = lambda y, z: XS(z)+.026*(1-((YS(z)-y-.27)/.27)**2)
LID = lambda x, z: YS(z)+CT(z)*(1-(x/XS(z))**2)
NOSE = lambda x, y: 2.050+2*LEAN*(y-.80)-.07*(x/.75)**2; TAIL = lambda x, y: -2.142+.07*(y-.55)+.055*(x/.75)**2-.018*(1-((y-.69)/.19)**2)
BEVEL = .013                                                              # the shoulder is a narrow slope, not a corner: it catches the sky from nose to tail
BAND = .043                                                               # width of the ribbon, and how far the ledges lie below the shoulder
# glasshouse: height of the roof along the middle, windscreen, tailgate, side
RC = Fn((.45, 1.340), (-.3, 1.362), (-1.2, 1.366), (-2.05, 1.350)); ROOF = lambda x, z: RC(z)-.032*(x/.6)**2; eave = lambda z: RC(z)-.037
SCREEN = lambda x, y: .855-.87*(y-.86)-.16*x*x; GATE = lambda x, y: -2.095+LEAN*(y-.88)+.055*(x/.7)**2
PANE = lambda y, z: .742-.27*(y-.85)+.012*(1-((y-1.095)/.245)**2)-.022*((z+.6)/1.4)**2
# flares: outer face, ledge, and their slanted ends: (z where one starts on the body, metres across for one along, +1 looks forward, lean: 1 or, beside the nose, 2)
FACE = lambda y, z: .985-.010*((z-np.where(z > 0, 1.25, -1.33))/.5)**2-.022*((y-.62)/.45)**2; LEDGE = lambda x, z: YS(z)-BAND-.05*(x-.80)
ENDS = dict(F=((1.854, 1.25, 1, 2), (.600, .95, -1, 1)), R=((-.552, .95, 1, 1),)); OPEN, HEEL = -1.84, .730      # the rear ones are cut open behind the wheel; x where the front ones begin on the nose
FOOT = lambda y, e: (lambda z: z-e[2]*(SIDE(y, z)-.80)/e[1])(upright(y, e[0], e[3]))      # z where such an end meets the flank
STERN = .500                                                              # behind the rear wheels the body ends at this height: below it, tyres
# bent things in the side view: loops of webbing in front and behind (y, z), the end plates of the spoiler (z, y); the steel tube at the back (x, y, z)
LOOPS = [(-.36, .021, [(.250, 1.875), (.236, 2.00), (.180, 2.035), (.137, 2.050), (.128, 2.036), (.170, 2.018), (.222, 1.985), (.236, 1.875)]),
         (.41, .024, [(.470, -2.02), (.486, -2.16), (.476, -2.262), (.400, -2.292), (.310, -2.296), (.285, -2.282), (.320, -2.266), (.400, -2.262)])]
PLATES = [(-2.006, 1.384), (-1.974, 1.476), (-1.988, 1.498), (-2.250, 1.530), (-2.266, 1.517), (-2.226, 1.366)]; STAY = [(-2.055, 1.350), (-2.045, 1.470), (-2.135, 1.480), (-2.145, 1.350)]
STEEL = [(0, .446, -2.252), (.24, .446, -2.248), (.46, .447, -2.226), (.575, .449, -2.178), (.598, .451, -2.090), (.590, .452, -1.98)]; FIN = [(-1.68, .129), (-1.68, .104), (-2.00, .132), (-2.045, .200), (-2.030, .262), (-1.98, .236)]
CAGE = [([(.665, .22, -.60), (.668, .82, -.60), (.632, 1.10, -.60), (.560, 1.262, -.60), (.40, 1.312, -.60), (0, 1.316, -.60)], .018), ([(.560, 1.262, -.60), (.558, 1.285, -.35), (.550, 1.275, .05), (.556, 1.225, .28), (.628, .95, .60), (.655, .80, .72)], .016)]
FLOOR = [(-.46, 1.86), (.46, 1.86), (.46, .86), (.79, .86), (.79, -.87), (.585, -.87), (.585, -1.67), (-.585, -1.67), (-.585, -.87), (-.79, -.87), (-.79, .86), (-.46, .86)]      # (x, z)
# what a hand writes on a plate when it only means "letters"
SCRIBBLE = [(-.19, .640), (-.165, .672), (-.150, .632), (-.120, .670), (-.100, .640), (-.055, .652), (-.030, .668), (0, .634), (.028, .670), (.060, .640), (.105, .650), (.185, .646)]


def arch(W, top, half, knee):
    """a wheel opening in the side view, from its front foot over the wheel to its rear foot: flat on top, slanted corners, leaning uprights"""
    a, b = ([(W['z']+d+LEAN*(y-.42), y) for y in (.05, knee)] for d in (half, -half))
    return bent([*a, (W['z']+.195, top), (W['z']-.195, top), *b[::-1]], [0, .075, .075, .075, .075, 0])


ARCH = dict(F=arch(WF, .723, .373, .495), R=arch(WR, .750, .392, .520))
# what is cut from the face of a flare: in front the arch; behind, everything that would hide the tyre
CUT = dict(F=ARCH['F'], R=bent([(-.957, .05), (-.882, .520), (-1.095, .750), (-1.485, .750), (-1.650, .560), (upright(.560, OPEN), .560), (upright(1.0, OPEN), 1.0), (-2.6, 1.0), (-2.6, .05)], [0, .075, .075, .075, .06, .030, 0, 0, 0]))
SLOTS = [bent([(.853, y), (.950, y), (.950, y+.027), (.853, y+.027)], .007, 3) for y in (.420, .472, .524, .576, .628)]     # in the rear end of the front flares: seen from the front, like the next three
# windows and door in the side view: glass between the sill and the eave
sill, head, pillar = (lambda z: YS(z)+.031), (lambda z: eave(z)-.030), (lambda y: .772-.87*(y-.86))


def window(a, b):
    """from the upright a back to the upright b; a=None: from the windscreen pillar"""
    f = (lambda y: pillar(y)-.098) if a is None else (lambda y: upright(y, a))
    z0, z1, z2, z3 = f(.875), f(1.29), upright(1.29, b), upright(.885, b)
    return bent([(z0, sill(z0)), *[(z, head(z)) for z in lin(z1, z2, 6)], (z3, sill(z3))], .020, 4)


WINDOWS = [window(None, -.515), window(-.557, -1.240), window(-1.288, -2.010)]
DOOR = bent([*[(FOOT(y, ENDS['F'][1])-.011, y) for y in lin(.272, .790, 6)], (pillar(.862)-.076, .862), (pillar(1.30)-.076, eave(.31)-.014), *[(z, eave(z)-.014) for z in lin(.12, -.25, 4)], (upright(1.310, -.536), eave(-.4)-.014), (upright(.880, -.536), .880),
             *[(FOOT(y, ENDS['R'][0])+.011, y) for y in lin(.790, .272, 6)]], [.02, 0, 0, 0, 0, .02, .03, .02, 0, 0, 0, 0, .026, .03, .02, 0, 0, 0, 0, .02], 4)      # it goes from flare to flare
# in the front and rear view, the left half; -.1 stands for "goes on beyond the middle"
FRONT_GLASS = bent([(-.1, .858), (.692, .858), (.566, 1.288), (-.1, 1.288)], .020); REAR_GLASS = bent([(-.1, .918), (.652, .918), (.560, 1.282), (-.1, 1.282)], .020)
HATCH = bent([(-.1, .30), (.598, .30), (.598, .846), (.682, .905), (.583, 1.309), (-.1, 1.309)], [0, 0, .02, .03, .03, 0]); GRILLE = bent([(-.1, .748), (.690, .748), (.690, .558), (-.1, .558)], .016)
STACK = bent([(.640, .528), (.756, .528), (.756, .806), (.640, .806)], .014); PLATE = bent([(-.1, .592), (.268, .592), (.268, .706), (-.1, .706)], .014)
MOUTH = bent([(-.1, .415), (.475, .415), (.500, .190), (-.1, .190)], .03); DUCT = bent([(.585, .415), (.770, .415), (.770, .190), (.610, .190)], .03)
# fmt: on


# ------------------------------------------------------------------ panels: below zero inside, and about as steep as a distance
def soft(a, b, k):
    """two panels with a rounded edge between them"""
    return lambda V: smax(a(V), b(V), k)


def canted(a, b, d, k=0.006):
    """two panels with a narrow slope between them, d deep"""

    def f(V):
        p, q = a(V), b(V)
        return smax(smax(p, q, k), (p + q) * 0.7071 + d, k)

    return f


top, roof = on(lambda x, y, z: y - LID(x, z)), on(lambda x, y, z: y - ROOF(x, z))
face, ledge = on(lambda x, y, z: x - FACE(y, z)), on(lambda x, y, z: y - LEDGE(x, z))
walls = soft(
    soft(on(lambda x, y, z: x - SIDE(y, z)), on(lambda x, y, z: (z - NOSE(x, y)) * 0.96), 0.08),
    on(lambda x, y, z: TAIL(x, y) - z),
    0.08,
)
house = soft(
    soft(on(lambda x, y, z: (x - PANE(y, z)) * 0.965), on(lambda x, y, z: (z - SCREEN(x, y)) * 0.755), 0.070),
    on(lambda x, y, z: (GATE(x, y) - z) * 0.988),
    0.070,
)
hull, cabinet = canted(walls, top, BEVEL), soft(house, roof, 0.034)


def cheek(z0, k, way, lean=1):
    """a slanted end of a flare"""
    n = 1 / math.hypot(1, k)
    return on(lambda x, y, z: (x - 0.80) * n + way * (z - upright(y, z0, lean)) * k * n)


SHELL = dict(R=soft(ledge, cheek(*ENDS['R'][0]), 0.050))  # the walls of a flare: its ledge and its slanted ends
SHELL['F'] = soft(soft(ledge, cheek(*ENDS['F'][0]), 0.050), cheek(*ENDS['F'][1]), 0.050)


def under(V):
    """below zero where a flare covers the body"""
    x, y, z = V.T
    f = np.where(x > np.where(z > 1.85, HEEL, 0.6), SHELL['F'](V), 1.0)
    r = np.where(x > 0.6, np.maximum(SHELL['R'](V), upright(y, OPEN) - z), 1.0)
    return np.where(z > 0, f, r) + 0.004


def door(V):
    """below zero on the left door"""
    return np.where((V[:, 0] > 0.45) & (np.abs(V[:, 2]) < 0.9), sdf(zy(V), DOOR), 1.0)


# ------------------------------------------------------------------ from panels to meshes
def shoot(F, O, D, lo, hi, n=26):
    """from the points O along D to the surface F = 0, which lies between lo and hi"""
    a, b = np.full(len(O), float(lo)), np.full(len(O), float(hi))
    for _ in range(n):
        m = (a + b) / 2
        s = F(O + D * m[:, None]) > 0
        a, b = np.where(s, a, m), np.where(s, m, b)
    return O + D * ((a + b) / 2)[:, None]


class Loaf:
    """A box with walls all round and a lid: the surface F = 0, on which `wall` counts below the edge and `lid` above it. `core` is
    a line inside, its corners functions of the height h along the axis `up`, in the plane of the other two axes; rays go out
    from it, square to each leg (away) and fanned at its corners. step: how far apart they are. near: the first rows below the
    edge, reach: where its rounding ends."""

    def __init__(s, wall, lid, F, core, away, step, low, high, near, reach, up=1, fan=7):
        s.wall, s.lid, s.F, s.core, s.up, s.near, s.reach = wall, lid, F, core, up, near, reach
        s.p, s.q = {1: (0, 2), 0: (2, 1)}[up]
        away = unit(A(away, float))
        mid = [A(np.broadcast_arrays(*f(A([(low + high) / 2])), np.zeros(1))[:2], float)[:, 0] for f in core]
        leg, t, d = [], [], []
        for i, (a, b) in enumerate(zip(mid, mid[1:])):
            if i:
                w = lin(0, 1, fan + 2)[1:-1, None]
                d.append(unit(away[i - 1] * (1 - w) + away[i] * w))
                leg.append(np.full(fan, i))
                t.append(np.zeros(fan))
            n = max(2, int(math.ceil(np.linalg.norm(b - a) / step)) + 1)
            leg.append(np.full(n, i))
            t.append(lin(0, 1, n))
            d.append(np.repeat(away[i : i + 1], n, 0))
        s.leg, s.t, d = np.concatenate(leg), np.concatenate(t), np.concatenate(d)
        s.D = np.zeros((len(d), 3))
        s.D[:, s.p], s.D[:, s.q] = d.T
        a, b = np.full(len(d), float(low)), np.full(len(d), float(high))
        for _ in range(24):  # the edge: where wall and lid count the same
            m = (a + b) / 2
            P = s.ray(m)
            below = wall(P) > lid(P)
            a, b = np.where(below, m, a), np.where(below, b, m)
        s.h = (a + b) / 2
        s.edge = s.ray(s.h)

    def ray(s, h):
        """points on the surface at the heights h, one for each ray"""
        c = [A(np.broadcast_arrays(*f(h), h)[:2], float).T for f in s.core]
        o = np.zeros((len(h), 3))
        for i in range(len(c) - 1):
            m = s.leg == i
            o[np.ix_(m, [s.p, s.q])] = lerp(c[i][m], c[i + 1][m], s.t[m, None])
        o[:, s.up] = h
        return shoot(s.F, o, s.D, 0, 0.6)

    def sides(s, rows, foot):
        """the walls: rows are shares of the way from the edge down to the height `foot`"""
        P = [s.edge] + [s.ray(s.h - d) for d in s.near]
        return s.mesh(A(P + [s.ray(lerp(s.h - s.near[-1], foot, f)) for f in rows]))

    def border(s, *more):
        """the rounded border of the lid; more: further rows, metres from the edge"""
        u = np.eye(3)[s.up]
        steep = (s.wall(s.edge) - s.wall(s.edge - s.D * 0.005)) / 0.005  # of the wall, looking along the lid
        P = [s.edge]
        for d in (*s.near[:-1], s.reach * 1.15, *more):
            P.append(
                shoot(s.F, s.edge - s.D * (d / steep)[:, None] - u * 0.9 * min(d, 0.05), np.repeat(u[None], len(s.h), 0), 0, 0.2)
            )
        return s.mesh(A(P))

    def cover(s, p, q, span):
        """the middle of the lid over the places p and q, up to its rounded border"""
        a, b = np.meshgrid(p, q, indexing='ij')
        o = np.zeros((a.size, 3))
        o[:, s.p], o[:, s.q], o[:, s.up] = a.ravel(), b.ravel(), span[0]
        P = shoot(s.lid, o, np.repeat(np.eye(3)[s.up][None], len(o), 0), 0, span[1] - span[0]).reshape(*a.shape, 3)
        return clip(s.mesh(P, s.lid), lambda V: -s.wall(V) - s.reach)

    def mesh(s, P, F=None):
        F, V = F or s.F, P.reshape(-1, 3)
        N = unit(np.stack([F(V + k) - F(V - k) for k in np.eye(3) * 4e-4], 1)).reshape(P.shape)
        return wind((V, N.reshape(-1, 3), quads_by(N)))


def spread(a, b, step):
    """places from a to b, about `step` apart"""
    return lin(a, b, max(2, int(math.ceil(abs(b - a) / step)) + 1))


slant = lambda d: (0.6 * d, 0.9 * d, 1.25 * d)  # rows over one half of a slope and into the panel beside it


def lower(q):
    """the body up to the shoulder: (loaf, walls, lid)"""
    r = 0.075
    a, b = (lambda h: NOSE(0.7, h) - r), (lambda h: TAIL(0.7, h) + r)
    core = [lambda h: (0, a(h)), lambda h: (0.755 - r, a(h)), lambda h: (0.775 - r, b(h)), lambda h: (0, b(h))]
    L = Loaf(walls, top, hull, core, [(0, 1), (1, 0), (0, -1)], 0.075 / q, 0.5, 1.0, slant(BEVEL), 0.026, fan=int(6 * q))
    lid = join(L.border(), L.cover(spread(0, 0.82, 0.08 / q), spread(2.05, -2.2, 0.08 / q), (0.6, 1.1)))
    return L, L.sides((0.05, 0.09, 0.16, 0.26, 0.38, 0.5, 0.62, 0.75, 0.88, 1), 0.16), lid


def upper(q, foot=0.835):
    """the glasshouse and its roof"""
    r = 0.075
    a, b, x = (lambda h: SCREEN(0.59, h) - r), (lambda h: GATE(0.6, h) + r), (lambda h: 0.72 - 0.27 * (h - 0.85) - r)
    core = [lambda h: (0, a(h)), lambda h: (x(h), a(h)), lambda h: (x(h), b(h)), lambda h: (0, b(h))]
    L = Loaf(
        house, roof, cabinet, core, [(0, 1), (1, 0), (0, -1)], 0.075 / q, 1.0, 1.45, (0.010, 0.022, 0.035), 0.034, fan=int(6 * q)
    )
    lid = join(L.border(), L.cover(spread(0, 0.66, 0.08 / q), spread(0.6, -2.1, 0.08 / q), (1.2, 1.5)))
    return L, L.sides(lin(0.12, 1, 8), foot), lid


def flare(name, q):
    """a flare before anything is cut from it: the ledge and the slanted ends are its walls, the outer face is its lid"""
    r, y0 = 0.05, 0.13
    z = [lambda h, y, e=e: upright(y, e[0], e[3]) - e[2] * ((h - 0.80) / e[1] + r) for e in ENDS[name]] + [
        lambda h, y: -2.0 + 0 * h
    ]
    knee = lambda i: lambda h: (z[i](h, 0.76), LEDGE(h, z[i](h, 0.76)) - r)
    core = [lambda h: (z[0](h, y0), y0), knee(0), knee(1)] + [lambda h: (z[1](h, y0), y0)] * (name == 'F')
    F = canted(SHELL[name], face, 0.007, 0.005)
    away = [(1, 0), (0, 1), (-1, 0)][: len(core) - 1]
    L = Loaf(SHELL[name], face, F, core, away, 0.06 / q, 0.80, 1.05, slant(0.007), 0.016, up=0, fan=int(5 * q))
    a, b = (2.0, 0.4) if name == 'F' else (-0.4, -2.0)
    skin = join(L.border(), L.cover(spread(a, b, 0.05 / q), spread(0.05, 0.86, 0.05 / q), (0.6, 1.1)))
    return L, L.sides((0.2, 0.45, 0.7, 1), 0.700 if name == 'F' else 0.768), skin


def jaw(q):
    """the front bumper, as wide as the flares"""
    r, end = 0.05, cheek(1.925, 1.25, 1)
    front = on(lambda x, y, z: z - 2.052 + 0.07 * (x / 0.75) ** 2 - LEAN * (y - 0.5))
    lid = on(lambda x, y, z: y - 0.523 + 0.05 * (z - 1.95))
    wall = soft(soft(front, end, 0.040), face, 0.030)
    a, b = 1.985 - r, 0.965 - r
    core = [lambda h: (0, a), lambda h: (0.80 - r, a), lambda h: (b, upright(h, 1.925) - 0.178), lambda h: (b, 1.55)]
    F = canted(wall, lid, 0.008)
    L = Loaf(wall, lid, F, core, [(0, 1), (0.617, 0.787), (1, 0)], 0.06 / q, 0.3, 0.7, slant(0.008), 0.019, fan=int(4 * q))
    return L, L.sides((0.2, 0.4, 0.6, 0.8, 1), 0.115), L.border(0.045, 0.085, 0.125)


# ------------------------------------------------------------------ small tools
def lighten(m, angle=0.6):
    """the same surface without the triangles it does not need: where it is flat (to `angle` degrees) they are melted into one"""
    V, N, F = m
    _, first, back = np.unique(np.round(V * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    back = back.ravel()
    if (np.linalg.norm(N - N[first][back], axis=1) > 0.3).any():  # it has hard edges: leave it alone
        return m
    F = back[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    me = bpy.data.meshes.new('t')
    me.from_pydata(V[first].tolist(), [], F.tolist())
    ob = bpy.data.objects.new('t', me)
    bpy.context.scene.collection.objects.link(ob)
    d = ob.modifiers.new('d', 'DECIMATE')
    d.decimate_type, d.angle_limit = 'DISSOLVE', math.radians(angle)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    ev.calc_loop_triangles()
    P, T = np.empty(len(ev.vertices) * 3, np.float32), np.empty(len(ev.loop_triangles) * 3, np.int32)
    ev.vertices.foreach_get('co', P)
    ev.loop_triangles.foreach_get('vertices', T)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    near = tree(V[first][F])  # each corner left over is one of the old ones: its normal comes with it
    P, T = P.reshape(-1, 3).astype(float), T.reshape(-1, 3).astype(int)
    k = [near.find_nearest(p)[2] for p in P.tolist()]
    k = A([F[i][np.argmin(np.linalg.norm(V[first][F[i]] - p, axis=1))] for i, p in zip(k, P)])
    a, b, c = P[T].transpose(1, 0, 2)  # slivers thinner than a tenth of a millimetre go as well
    size = np.linalg.norm(np.cross(b - a, c - a), axis=1) / np.max([np.linalg.norm(e, axis=1) for e in (b - a, c - b, a - c)], 0)
    return wind((P, N[first][k], T[size > 1e-4]))


def aim(m, d, at=(0, 0, 0)):
    """something turned about the x axis (a lathe) pointed along d and put down at a place"""
    d = unit(A([d], float))[0]
    a = np.cross([1.0, 0, 0], d)
    k = math.atan2(np.linalg.norm(a), d[0])
    return move(rot(m, a if np.linalg.norm(a) > 1e-9 else (0, 1, 0), k), at)


def spun(prof, n=24):
    """a lathe whose normals look away from its middle"""
    m = lathe(prof, n)
    return m if np.sum(m[1] * (m[0] - m[0].mean(0))) > 0 else (m[0], -m[1], m[2][:, ::-1])


def rod(P, r, n=8):
    """a bent bar"""
    return tube(bspl(P, lin(0, len(P) - 1, rnd(3 * len(P)))), r, n)


def sparse(P, far=0.06, bend=9):
    """a pen line with no more points than it needs: one every 6 cm, and one wherever it has turned by nine degrees"""
    t, keep = unit(np.diff(P, axis=0)), [0]
    for i in range(1, len(P) - 1):
        if np.linalg.norm(P[i + 1] - P[keep[-1]]) > far or t[keep[-1]] @ t[i] < math.cos(math.radians(bend)):
            keep.append(i)
    return P[[*keep, len(P) - 1]]


loop = lambda p: np.r_[p, p[:1]]  # a closed outline as a line that comes back to where it began
turned = lambda m: (m[0], -m[1], m[2][:, ::-1])  # the inside out
both_ways = lambda p: np.r_[(p * A([-1, 1, 1]))[:0:-1], p]  # a line that starts in the middle, and its mirror image, as one


# ------------------------------------------------------------------ flares, wells, bumper, skirts
def joint(P, N, clear):
    """where a flare is bolted to the body: a pen line (beside the door its shut line does that) and a row of bolts"""
    B = unit(np.cross(unit(np.gradient(P, axis=0)), N))
    B = B if (hull(P + B * 0.01) - hull(P)).mean() > 0 else -B
    if np.ptp(P[:, 1]) < 0.25 or P[:, 2].mean() > 1.5:
        ink('body', P + B * 0.003, 1, 'gap')
    s = arclen(P)
    if rnd(100) < 100 and np.ptp(P[:, 1]) > 0.25:
        return
    for d in np.arange(0.07, s[-1] - 0.05, 0.128):
        p, n, b = (A([np.interp(d, s, K[:, i]) for i in range(3)]) for K in (P, N, B))
        if clear(p[None])[0] > 0.02 and p[2] < 1.80:
            add('body', 'gap', aim(to(lathe([(0.0012, 0), (0.0012, 0.0150)], 9), (1, 0, 0)), n, p + b * 0.032))
            add('body', 'metal', bolt(p + b * 0.032 + n * 0.0025, n, 1.45))


def flares(q):
    """the box flares, cut and lined and bolted on"""
    slots = lambda V: np.where((V[:, 2] > 0.4) & (V[:, 2] < 1.0), np.min([sdf(xy(V), k) for k in SLOTS], 0), 1.0)
    body = lambda V: np.where(
        V[:, 2] > 1.85, np.maximum(V[:, 0] - HEEL, hull(V)), hull(V) + 0.003
    )  # above zero where the flare is on its own
    for name in 'FR':
        L, sides, skin = flare(name, q)
        SKIN.extend([skin, clip(sides, hull)])
        if name == 'F':  # its lower front belongs to the bumper
            low = on(lambda x, y, z: np.minimum(y - 0.130, np.where(z > WF['z'], y - 0.526, 1.0)))
        else:
            low = on(lambda x, y, z: np.minimum(y - 0.130, (z - upright(y, OPEN)) * 0.987))
        skin, _ = hole(skin, lambda V: np.minimum(sdf(zy(V), CUT[name]), low(V)), depth=0.010, w=3)
        add('body', 'paint', skin)
        inside = clip(flare(name, 0.4)[2], lambda V: np.minimum(sdf(zy(V), CUT[name]), low(V)) - 0.006)
        add('body', 'gap', turned(sink(inside, 0.014)))
        flat_, ends = split(sides, lambda V: ledge(V) + 0.018)
        if name == 'F':
            ends, _ = hole(ends, slots, depth=0.030, back='gap', w=2, step=0.009)
        for mat, m in (('paint2', flat_), ('paint', ends)):
            m, _ = hole(m, low, depth=0.022, paint=mat, w=2)
            seg = []
            clip(m, hull, seg)
            m, line = split(clip(m, body), lambda V: hull(V) - 0.004)  # the last 4 mm before the body are a dark joint
            add('body', mat, m)
            add('body', 'gap', sink(line, 0.0008))
            for P, N in chain(seg, 0.018):
                joint(P, N, low)
        if name == 'R':
            flange()
        else:  # it begins on the nose with an upright edge that stands off a little
            y = lin(0.526, 0.768, 6)
            z = upright(y, ENDS['F'][0][0], 2) - (HEEL - 0.80) / 1.25
            add('body', 'paint', strip([np.c_[0 * y + HEEL, y, z], np.c_[0 * y + HEEL, y, NOSE(HEEL, y) - 0.004]], [-1.0, 0, 0]))
        e = L.edge[(low(L.edge) > 0.002) & (sdf(zy(L.edge), CUT[name]) > 0)]
        ink('body', e[::2] if len(e) % 2 else np.r_[e[::2], e[-1:]], 3, 'crease', edge=True)


def flange():
    """the rolled edge round the open end of a rear flare"""
    at = lambda x, y: np.c_[x, y, upright(y, OPEN) - 0.0036]
    x, y = lin(0.800, 0.972, 6), lin(0.788, 0.578, 6)
    z = upright(0.8, OPEN)
    a = np.r_[at(x, LEDGE(x, z) - 0.002), at(FACE(y, z) - 0.002, y)]
    d = 0.044
    b = np.r_[at(np.minimum(x, FACE(0.79, z) - d), LEDGE(x, z) - d), at(FACE(y, z) - d, np.minimum(y, LEDGE(0.96, z) - d))]
    add('body', 'paint', strip([a, b], [0, LEAN, -1.0]))
    add('body', 'gap', strip([b, b + A([0, 0, 0.022])], np.r_[np.repeat([[0, -1.0, 0]], 6, 0), np.repeat([[-1.0, 0, 0]], 6, 0)]))
    c = [(0.80, 0.135), (0.80, 0.80), (0.955, 0.79), (0.922, 0.135)]  # and the inside of its front end, dark
    z = lambda x, y: upright(y, ENDS['R'][0][0]) - (x - 0.80) / 0.95 - 0.024
    add('body', 'gap', to(flat([(x, y, z(x, y)) for x, y in c], [(0, 1, 2, 3)]), (0, 0, -1)))
    ink('body', b[1:], 1, 'detail')


def wells():
    """the dark inside of the arches. Behind the rear wheels there is nothing: one sees the tyres from behind"""
    p3 = lambda x, p: np.c_[0 * p[:, 0] + x, p[:, 1], p[:, 0]]
    for name, W, inner, over in (('F', WF, 0.470, 0.757), ('R', WR, 0.600, 0.794)):
        c = A([W['z'], W['y']])
        o = resample(ARCH[name], rnd(34))
        big = o + unit(o - c) * 0.042
        big[:, 1] = np.minimum(big[:, 1], over)
        if name == 'R':
            k = np.argmax(o[:, 0] < -1.47)
            end = upright(over, OPEN) + 0.012
            o, big = np.r_[o[:k], [[end, 0.762]]], np.r_[big[:k], [[end, over]]]
        n = unit(np.c_[0 * o[:, 0], c[1] - o[:, 1], c[0] - o[:, 0]])
        lip = FACE(o[:, 1], o[:, 0])
        rows = [p3(x, p) for x, p in ((lip - 0.011, o), (lip - 0.034, big), (0.80, big), (inner, big))]
        above = lambda V: V[:, 1] - 0.132
        add('body', 'gap', clip(strip(A(rows), n), above))
        add('body', 'gap', clip(strip([rows[-1], p3(inner, np.c_[big[:, 0], 0 * big[:, 0] + 0.112])], [1.0, 0, 0]), above))
    a, b = -1.70, -2.045  # the hollow corner of the body behind the wheel, closed from below and in front
    add(
        'body',
        'gap',
        strip(
            [[(0.58, STERN + 0.004, a), (0.58, STERN + 0.004, b)], [(0.79, STERN + 0.004, a), (0.765, STERN + 0.004, b)]],
            [0, -1.0, 0],
        ),
    )
    add('body', 'gap', strip([[(0.58, STERN, a), (0.58, 0.80, a)], [(0.805, STERN, a), (0.805, 0.80, a)]], [0, 0, 1.0]))


def bumper(q):
    """a deep jaw with a big mouth, a tray under it, a strap to pull it out of a ditch"""
    L, sides, lid = jaw(q)
    lid = clip(lid, lambda V: np.minimum(hull(V) + 0.002, np.where(V[:, 0] > HEEL, SHELL['F'](V) + 0.003, 1.0)))
    SKIN.extend([clip(sides, on(lambda x, y, z: z - 1.60)), lid])
    ahead = lambda poly: lambda V: np.where(V[:, 2] > 1.75, sdf(xy(V), poly), 1.0)
    sides, _ = hole(sides, ahead(MOUTH), depth=0.19, back='gap', along=lambda e: e - A([0, 0, 0.19]), w=3)
    sides, _ = hole(sides, ahead(DUCT), depth=0.10, back='gap', along=lambda e: e - A([0, 0, 0.10]), w=2)
    sides, _ = hole(sides, lambda V: np.where(V[:, 0] > 0.8, sdf(zy(V), ARCH['F']), 1.0), depth=0.010, w=3)
    add('body', 'paint', sides)
    add('body', 'paint', lid)
    ink('body', L.edge[L.edge[:, 2] > 1.70][::2], 3, 'crease', edge=True)
    P = L.ray(0 * L.h + 0.116)
    on_ = P[:, 2] > 1.665
    P, D = P[on_], L.D[on_]
    a, b, t = P - D * 0.20, P + D * 0.045, A([0, 0.015, 0])
    a[:, 2] = np.maximum(a[:, 2], 1.665)
    add('body', 'carbon', [strip([a, b], [0, 1.0, 0]), strip([b, b - t], D), strip([b - t, a - t], [0, -1.0, 0])])
    ink('body', b[::2], 2, 'outline', edge=True)
    y = lin(0.40, 0.21, 15)  # cooler in the mouth, folded like a concertina
    z = 1.885 + 0.007 * (np.arange(15) % 2)
    for i in range(14):
        c = [[(x, y[k], z[k]) for x in (-0.47, 0.47)] for k in (i, i + 1)]
        add('engine', 'metal', strip(c, [0, z[i] - z[i + 1], 0.0136]), False)
    add('engine', 'gap', box((-0.47, 0.20, 1.80), (0.47, 0.41, 1.884)), False)
    add('engine', 'metal', rod([(0.44, 0.30, 1.85), (0.58, 0.32, 1.83), (0.66, 0.34, 1.76), (0.62, 0.36, 1.70)], 0.032, 9))
    strap(*LOOPS[0])


def strap(x, w, path):
    """a loop of webbing at x, on one side of the car only: a flat band, 2w wide, along a path in the side view"""
    P = bspl([(x, y, z) for y, z in path], lin(0, len(path) - 1, rnd(20)))
    add('body', 'fabric:red', sweep(P, [(-0.002, -w), (0.002, -w), (0.002, w), (-0.002, w)], (1.0, 0, 0)), False)
    for k in (-w, w):
        ink('body', P[::2] + A([k, 0, 0]), 1, 'outline', False)


def skirts():
    """a dark box between the wheels, as wide as a running board"""
    z = lin(0.80, -0.80, 9)
    sec = [(0.775, 0.125), (0.925, 0.125), (0.938, 0.145), (0.938, 0.205), (0.905, 0.240), (0.795, 0.262)]
    add('body', 'carbon', sweep(np.c_[0 * z, 0 * z, z], [(-x, y) for x, y in sec]))
    for y in (0.205, 0.140):
        ink('body', [(0.939, y, z) for z in (0.70, 0.35, 0, -0.35, -0.70)], 2, 'outline', edge=y > 0.2)


# ------------------------------------------------------------------ the face
def front(feel):
    """four lamps deep behind a slatted grille as wide as the car; on the bonnet two banks of louvres and two pins"""
    t = lin(0, 2 * np.pi, 25)
    for x in (0.408, 0.590):
        z = NOSE(x, 0.653) - 0.062
        for mat, prof in (
            ('metal', [(-0.048, 0.081), (0.004, 0.081), (0.008, 0.078), (0.004, 0.073), (-0.012, 0.071)]),
            ('lamp_front', [(-0.012, 0.071), (-0.022, 0.060), (-0.026, 0.051)]),
            ('lamp_front!', [(-0.026, 0.052), (-0.016, 0.047), (-0.008, 0.032), (-0.005, 0.015), (-0.004, 0)]),
        ):
            m = aim(to(lathe(prof, 32), (1, 0, 0)), (0, 0, 1), (x, 0.653, z))
            add('body', mat, m)
            INSIDE.append(('headlamp ' + mat, m))
        ink('body', np.c_[x + 0.078 * np.cos(t), 0.653 + 0.078 * np.sin(t), 0 * t + z + 0.009], 1, 'outline')
    x = lin(0, 0.70, rnd(8))
    for y in lin(0.558, 0.748, 7)[1:-1]:
        p = both_ways(np.c_[x, 0 * x + y, NOSE(x, y) - 0.022])
        add('body', 'carbon', sweep(p, [(-0.013, -0.003), (0.012, -0.0045), (0.014, 0), (0.012, 0.0045), (-0.013, 0.003)]), False)
        ink('body', p[1:-1] + A([0, 0, 0.014]), 1, 'detail', False)
    x, u = lin(0.165, 0.485, rnd(7)), lin(0, 1, 5)
    for z0 in lin(1.52, 1.18, 5):  # louvres: each rises to the back and stands open there
        rise = lambda x: 0.013 * np.minimum(1, np.minimum(x - 0.165, 0.485 - x) / 0.016) ** 0.5
        P = np.stack(
            [np.c_[x, LID(x, 0 * x + z0 - 0.058 * k) + rise(x) * k * k * (3 - 2 * k) + 0.0004, 0 * x + z0 - 0.058 * k] for k in u]
        )
        add('body', 'paint', out(grid(P)))
        add('body', 'gap', strip([P[-1], P[-1] - np.c_[0 * x, rise(x) + 0.003, 0 * x]], [0, 0, -1.0]))
        ink('body', P[-1], 1, 'detail', edge=True)
    y = float(LID(0.50, 1.80))
    add('body', 'metal', aim(spun([(-0.002, 0.021), (0.002, 0.021), (0.003, 0.018), (0.003, 0)], 18), (0, 1, 0), (0.50, y, 1.80)))
    add('body', 'metal', aim(spun([(0, 0.005), (0.016, 0.005), (0.018, 0.003), (0.018, 0)], 8), (0, 1, 0), (0.50, y, 1.80)))
    for x0, x1 in ((0.40, -0.04), (-0.10, -0.55)):  # wipers, parked
        wipe = lambda x, y, d: (x, y + 0.655 * d, SCREEN(x, y) + 0.755 * d)
        add('body', 'carbon', tube([wipe(x, 0.893 + 0.012 * k, 0.007) for k, x in enumerate(lin(x0, x1, 5))], 0.005, 6), False)
        add('body', 'carbon', tube([wipe(x0 - 0.02, 0.858, 0.004), wipe((x0 + x1) / 2, 0.915, 0.014)], 0.005, 6), False)


# ------------------------------------------------------------------ the back
def rear(feel):
    """lamp stacks, plate and handle on the tail panel"""
    cap = lambda p, z: to(flat(np.c_[p, 0 * p[:, 0] + z], [tuple(range(len(p)))]), (0, 0, -1))
    ring3 = lambda p, z: np.c_[loop(p), 0 * loop(p)[:, 0] + z]
    for y0 in lin(0.538, 0.7355, 4):
        box4 = lambda i: bent(
            [(0.650 + i, y0 + i), (0.746 - i, y0 + i), (0.746 - i, y0 + 0.0585 - i), (0.650 + i, y0 + 0.0585 - i)], 0.010, 3
        )
        a, b = box4(0), box4(0.012)
        z = np.nanmax(feel.back(a[:, 0], a[:, 1])) + 0.002
        m = join(
            strip([ring3(a, z + 0.034), ring3(a, z + 0.006)], np.c_[loop(a) - loop(a).mean(0), 0 * loop(a)[:, 0]]),
            strip([ring3(a, z + 0.006), ring3(b, z)], [0, 0, -1.0]),
            cap(b, z),
        )
        add('body', 'lamp_rear', m)
        ink('body', ring3(a, z + 0.004), 1, 'outline', edge=True)
    p = bent([(-0.248, 0.604), (0.248, 0.604), (0.248, 0.694), (-0.248, 0.694)], 0.010, 3)
    z = float(feel.back(0.248, 0.65)) + 0.006
    add('body', 'paint2', prism(p, 'z', z + 0.014, z), False)
    ink('body', ring3(p, z - 0.001), 1, 'outline', False)
    ink('body', np.c_[curve(SCRIBBLE, 40), np.zeros(40) + z - 0.001], 1, 'detail', False)
    x = lin(0, 0.268, 6)  # handle: a bar over the plate, on two feet
    P = both_ways(np.c_[x, 0 * x + 0.752, feel.back(x, 0 * x + 0.752) - 0.014])
    add('body', 'metal', sweep(P, [(-0.006, -0.010), (0.004, -0.010), (0.006, 0), (0.004, 0.010), (-0.006, 0.010)]), False)
    ink('body', P + A([0, 0.010, -0.002]), 1, 'outline', False)
    ink('body', P - A([0, 0.010, 0.002]), 1, 'outline', False)
    for x in (0.10, 0.245):
        z = float(feel.back(x, 0.752))
        add('body', 'metal', box((x - 0.010, 0.744, z - 0.012), (x + 0.010, 0.760, z + 0.004)))
    z = float(feel.back(0.455, 0.545))  # rubber latches at the foot of the tailgate
    add('body', 'carbon', box((0.444, 0.508, z - 0.012), (0.466, 0.590, z + 0.004)))
    add('body', 'metal', [bolt((0.455, y, z - 0.012), (0, 0, -1), 1.5) for y in (0.521, 0.578)])
    ink(
        'body',
        [(0.444, 0.508, z - 0.013), (0.444, 0.590, z - 0.013), (0.466, 0.590, z - 0.013), (0.466, 0.508, z - 0.013)],
        1,
        'detail',
    )


def stern():
    """where others have a bumper: a dark valance with two pipes, a rolled steel tube, a tow strap, and mud flaps on their rods"""
    x = lin(0, 0.585, rnd(6))
    z = lambda x: -2.040 + 0.05 * (x / 0.6) ** 2
    P = A([np.c_[x, 0 * x + y, z(x) + d] for y, d in ((0.512, 0.004), (0.400, -0.008), (0.285, 0), (0.238, 0.030))])
    add('body', 'carbon', to(grid(P), (0, 0, -1)))
    add('body', 'carbon', strip([P[-1], np.c_[x, 0 * x + 0.125, 0 * x - 1.66]], [0, -1.0, -0.3]))
    k = float(z(0.585))
    add(
        'body',
        'carbon',
        strip([[(0.585, 0.512, k), (0.585, 0.512, -1.66)], [(0.585, 0.238, k + 0.03), (0.585, 0.125, -1.66)]], [1.0, 0, 0]),
    )
    ink('body', P[-1], 2, 'outline')
    ink('body', [(0.585, 0.510, k), (0.585, 0.40, k), (0.585, 0.238, k + 0.03)], 2, 'outline')
    for x0 in (0, 0.29):
        add('body', 'carbon', prism(FIN, 'x', x0 - 0.004, x0 + 0.004), x0 > 0)
    t = lin(0, 2 * np.pi, 25)
    for x0 in (-0.300, -0.446):  # one fat pair, off centre
        at = (x0, 0.352, -2.02)
        add(
            'body',
            'metal',
            aim(
                spun([(-0.02, 0.058), (0.195, 0.058), (0.202, 0.061), (0.206, 0.057), (0.200, 0.051), (0.150, 0.051)], 28),
                (0, 0, -1),
                at,
            ),
            False,
        )
        add('body', 'gap', aim(to(lathe([(0.150, 0.0512), (0.03, 0.050), (0.03, 0)], 20), (1, 0, 0)), (0, 0, -1), at), False)
        for r in (0.061, 0.050):
            ink(
                'body',
                np.c_[x0 + r * np.cos(t), 0.352 + r * np.sin(t), 0 * t - 2.227],
                2 if r > 0.055 else 1,
                'outline',
                False,
                edge=True,
            )
    P = both_ways(bspl(STEEL, lin(0, 5, rnd(16))))
    add('body', 'metal', tube(P, 0.029, 12), False)
    for s in (-1, 1):
        ink('body', P[::2] + A([0, 0.029 * s, 0]), 2, 'outline', False, edge=s > 0)
    add('body', 'metal', tube([(0.30, 0.446, -2.24), (0.30, 0.446, -2.02)], 0.014, 8))
    strap(*LOOPS[1])
    add('body', 'metal', tube([(0.57, 0.322, -1.80), (0.957, 0.322, -1.80)], 0.009, 8))
    leaf = lambda y0, y1, d: [
        (-1.800 + LEAN * (y - 0.322) + e, y) for y, e in ((y0, d), (y0, -0.009 - d), (y1, -0.009 - d), (y1, d))
    ]
    add('body', 'fabric:red', prism(leaf(0.334, 0.092, 0), 'x', 0.662, 0.940))
    add('body', 'fabric:cream', prism(leaf(0.166, 0.132, 0.0012), 'x', 0.6608, 0.9412))
    a, b = leaf(0.334, 0.092, 0.001)[1:3]
    ink('body', loop(A([(0.662, a[1], a[0]), (0.940, a[1], a[0]), (0.940, b[1], b[0]), (0.662, b[1], b[0])])), 2, 'outline')


# ------------------------------------------------------------------ on the roof
def pencil(x, y, za, zb, R):
    """the pencil this car was drawn with: six sides, sharpened, and always in the colour of the car"""
    a = np.radians(np.arange(7) * 60)
    H = np.c_[np.cos(a), np.sin(a)] * R
    slope, tip = 0.36, zb + R / 0.36 * 1.02
    cone = lambda V: slope * (tip - V[:, 2]) - np.hypot(V[:, 0], V[:, 1])  # above zero inside the cone the sharpener left
    z = np.r_[spread(za, zb, 0.3), lin(zb, zb + 0.05, rnd(5))[1:]]
    t = lin(0, 1, rnd(5))[:, None]
    put = lambda mat, m: add('body', mat, move(m, (x, y, 0)), False)
    for i in range(6):
        n = np.r_[unit((H[i] + H[i + 1])[None])[0], 0]
        m, seg = strip([np.c_[np.repeat(p[None], len(z), 0), z] for p in lerp(H[i], H[i + 1], t)], n), []
        m = clip(m, cone, seg)
        dip, m = split(m, lambda V: za + 0.090 - V[:, 2])
        put('paint2', dip)
        put('paint', m)
        for P, _ in chain(seg, 0.015):
            ink('body', P + A([x, y, 0]), 1, 'detail', False)
        ink('body', [(x + H[i][0], y + H[i][1], k) for k in lin(za, zb, 9)], 1, 'crease', False, edge=True)
    side_ = lambda V: np.max(
        [V[:, 0] * math.cos(k) + V[:, 1] * math.sin(k) for k in np.radians(np.arange(6) * 60 + 30)], 0
    ) - R * math.cos(math.pi / 6)
    k = lin(0, 2 * np.pi, rnd(24) + 1)
    zz = np.r_[lin(zb - 0.01, zb + 0.05, rnd(5)), lin(zb + 0.07, tip - 0.002, 6)]
    m = grid(np.stack([np.c_[slope * (tip - h) * np.cos(k), slope * (tip - h) * np.sin(k), 0 * k + h] for h in zz]))
    m = clip(m if np.sum(m[0][:, :2] * m[1][:, :2]) > 0 else turned(m), lambda V: -side_(V))
    wood, lead = split(m, lambda V: tip - 0.052 - V[:, 2])
    put('paint2', wood)
    put('paint', lead)
    put('paint2', to(flat([(*p, za) for p in H[:6]], [tuple(range(6))]), (0, 0, -1)))
    put('paint', to(flat([(*p * 0.36, za - 0.0008) for p in bent(H[:6], 0.02, 3)], [tuple(range(24))]), (0, 0, -1)))
    ink('body', np.c_[H + A([x, y]), 0 * a + za - 0.001], 2, 'outline', False, edge=True)


def drawing(x, y, za, zb, R):
    """a rolled-up sheet; its loose edge stands off a little"""
    t = lin(0.9, 0.9 + 2 * np.pi * 2.25, rnd(40))
    r = lerp(R * 0.46, R, (t - t[0]) / (t[-1] - t[0])) + 0.006 * sstep(t[-1] - 0.5, t[-1], t)
    C, S = np.cos(t), np.sin(t)
    line = lambda d, z: np.c_[(r + d) * C + x, (r + d) * S + y, 0 * t + z]
    for d, s in ((0.0015, 1), (-0.0015, -1)):
        add('body', 'paint2', strip([line(d, z) for z in (za, zb)], np.c_[C, S, 0 * t] * s), False)
    for z, s in ((za, -1.0), (zb, 1.0)):
        add('body', 'paint2', strip([line(0.0015, z), line(-0.0015, z)], [0, 0, s]), False)
        ink('body', line(0.0015, z)[:: 2 if s < 0 else 1], 1, 'outline', False)
    ink('body', [tuple(line(0.0015, z)[-1]) for z in lin(za, zb, 6)], 1, 'crease', False)


def on_roof():
    """rails, two bars, a vent, and what is strapped down: the pencil and a sheet to use it on"""
    z = lin(0.14, -1.82, 9)
    P = np.c_[0 * z + 0.520, ROOF(0.52, z) + 0.040, z]
    P[[0, -1], 1] -= 0.038
    add('body', 'carbon', rod(P, 0.011, 8))
    ink('body', bspl(P, lin(0, 8, 17)), 2, 'outline')
    for z in (-0.30, -1.22):
        y = float(RC(z)) + 0.030
        add('body', 'carbon', box((-0.518, y - 0.010, z - 0.020), (0.518, y + 0.006, z + 0.020)), False)
        add('body', 'carbon', box((0.507, float(ROOF(0.52, z)) - 0.004, z - 0.028), (0.533, y + 0.008, z + 0.028)))
    base = float(RC(-0.30)) + 0.034
    x, R, r = 0.245, 0.052, 0.056
    yp, yr = base + R * math.cos(math.pi / 6), base + r + 0.002
    pencil(x, yp, -1.52, 0.30, R)
    drawing(-x, yr, -1.45, -0.42, r)
    k = np.radians(lin(-20, 200, 13))
    over = lambda x, y, r: np.c_[x + r * np.cos(k), y + r * np.sin(k)]
    hexa_ = [(x + R, yp), (x + R / 2, yp + R * 0.866), (x - R / 2, yp + R * 0.866), (x - R, yp)]
    path = np.r_[
        [(0.520, base + 0.006)],
        [(x + R + 0.02, base + 0.004)],
        hexa_,
        [(x - R - 0.02, base + 0.003)],
        [(-x + r + 0.03, base + 0.003)],
        over(-x, yr, r + 0.003),
        [(-0.520, base + 0.006)],
    ]
    for z in (-0.38, -1.12):  # two belts over both of them, from rail to rail
        add(
            'body',
            'fabric',
            sweep(np.c_[path, 0 * path[:, 0] + z], [(0, -0.018), (0.004, -0.018), (0.004, 0.018), (0, 0.018)], (0, 0, 1)),
            False,
        )
        add('body', 'metal', box((0.36, base + 0.006, z - 0.024), (0.40, base + 0.016, z + 0.024)), False)
        for e in (-0.018, 0.018):
            ink('body', np.c_[path[:, 0], path[:, 1] + 0.004, 0 * path[:, 0] + z + e][1:-1], 1, 'detail', False)
    g, k = lin(0.225, -0.15, rnd(6)), lin(0, 1, rnd(6))
    tall, wide = 0.056 * (1 - k**2.2) + 0.002, lerp(0.142, 0.120, k)
    sec = np.stack([np.stack([a * wide, b * tall], 1) for a, b in ((-1.12, -0.1), (-0.92, 1), (0.92, 1), (1.12, -0.1))], 1)
    add('body', 'paint', sweep(np.c_[0 * g, RC(g) - 0.003, g], sec)[:-2], False)
    y0, y1 = float(RC(0.22)) - 0.006, float(RC(0.22)) + 0.053
    m = A([(-0.158, y0, 0.224), (0.158, y0, 0.224), (0.130, y1, 0.224), (-0.130, y1, 0.224)])
    add('body', 'gap', to(flat(m, [(0, 1, 2, 3)]), (0, 0, 1)), False)
    ink('body', m[[0, 3, 2, 1]], 2, 'outline', False, edge=True)
    ink('body', [(0.128, y1 + 0.001 - 0.05 * u, 0.224 - 0.36 * u) for u in lin(0, 1, 5)], 1, 'crease')


def spoiler():
    """two storeys on stays. From close behind one looks over both and sees the roof; from afar they hide what lies on it"""
    for mat, y, z, c, X, tilt in (('paint', 1.357, -1.955, 0.205, 0.572, -2), ('paint2', 1.476, -2.030, 0.200, 0.650, -8)):
        a = math.radians(tilt)
        f = foil(c, rnd(14) * 2, 0.095, 0.02)
        f = f @ A([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
        f = np.r_[f, f[:1]] - A([f[:, 0].max(), 0])
        G = np.stack(
            [np.c_[0 * f[:, 0] + k, f[:, 1] + y - 0.018 * (k / X) ** 2, f[:, 0] + z + 0.02 * (k / X) ** 2] for k in lin(0, X, 7)]
        )
        add('wing', mat, solid([grid(G)]))
        i = int(np.argmin(f[:, 0]))
        for j in (0, i):
            ink('wing', both_ways(G[:, j]), 3 if j else 2, 'outline', False, edge=True)
    p = bent(PLATES, 0.012, 3)
    add('wing', 'carbon', prism(p, 'x', 0.646, 0.655))
    ink('wing', loop(np.c_[0 * p[:, 0] + 0.656, p[:, 1], p[:, 0]]), 2, 'outline', edge=True)
    add('wing', 'carbon', prism(STAY, 'x', 0.240, 0.247))


# ------------------------------------------------------------------ wheels
def turbine(hx, w, rr, n=20):
    """a turbine cover: a dished disc whose blades stand out on one side"""
    a, b, s = 0.120, rr - 0.030, 2 * math.pi / n
    dish = lambda r: hx + 0.018 - 0.018 * (r / b) ** 2
    disc = lambda prof, k: to(lathe(prof, k), (1, 0, 0))
    parts = [
        (
            'rim',
            disc([(dish(0) + 0.006, 0), (dish(0.04) + 0.006, 0.044), (dish(0.05), 0.050), (dish(0.09), 0.09), (dish(a), a)], 40),
        ),
        ('rim', disc([(dish(b), b), (dish(b) - 0.003, rr - 0.016), (dish(b) + 0.004, rr - 0.012)], 48)),
        ('gap', disc([(hx - 0.022, a - 0.01), (hx - 0.022, b + 0.01)], 40)),
        ('metal', spun([(hx + 0.052, 0), (hx + 0.052, 0.016), (hx + 0.047, 0.021), (hx + 0.018, 0.023)], 6)),
    ]
    pens = [(ring(dish(a) + 0.001, a), 1, 'outline'), (ring(dish(b) + 0.001, b), 1, 'outline')]
    r = lin(a - 0.002, b + 0.002, 3 + rnd(8) // 3)
    twist = 0.30 * (r - a) / (b - a)
    swell = np.sin(np.pi * np.clip((r - a) / (b - a), 0, 1)) ** 0.35
    for k in range(n):
        P = []
        for f, h in ((0.02, -0.006), (0.45, 0.004), (0.86, 0.014), (0.86, -0.018)):
            t = twist + (k + f) * s
            P.append(np.c_[dish(r) + h * swell, r * np.cos(t), r * np.sin(t)])
        t = twist + (k + 0.86) * s
        parts.append(('rim', to(grid(A(P[:3])), (1, 0, 0))))
        parts.append(('rim', strip(P[2:], np.c_[0 * r, -np.sin(t), np.cos(t)])))
        pens.append((P[2], 1, 'detail'))
    return parts, pens


def tread(W, name):
    """grooves in the tyre, because one follows this car for hours: three round it, and short slanted ones at both shoulders"""
    r, w, at = W['r'], W['w'] / 2, (W['x'], W['y'], W['z'])
    node = 'wheel_' + name
    for x in (-0.38, 0, 0.38):
        m = lathe([(x * w - 0.005, r + 0.0026), (x * w + 0.005, r + 0.0026)], 40)
        add(node, 'gap', move(m if np.sum(m[1][:, 1:] * m[0][:, 1:]) > 0 else turned(m), at))
    n = rnd(20)
    for k in range(n):
        for s in (-1, 1):
            a = (k + 0.25 * s) * 2 * math.pi / n
            q = [(s * 0.55 * w, a, r + 0.0030), (s * 0.80 * w, a + 0.05, r + 0.0036), (s * 0.985 * w, a + 0.07, r - 0.012)]
            P = [[(x, h * math.cos(b + e), h * math.sin(b + e)) for x, b, h in q] for e in (-0.011, 0.011)]
            add(node, 'gap', move(strip(P, [(0, math.cos(b), math.sin(b)) for _, b, _ in q]), at))


# ------------------------------------------------------------------ small things on the outside
def fittings(feel):
    """door handle and mirror; on one ledge a filler cap, and on the other the cup somebody put down there for a moment"""
    P = A(
        [
            (SIDE(0.742, z) + d, 0.742, z)
            for z, d in ((-0.313, -0.006), (-0.325, 0.017), (-0.40, 0.020), (-0.465, 0.017), (-0.477, -0.006))
        ]
    )
    add('door_L', 'metal', sweep(P, [(-0.004, -0.009), (0.004, -0.007), (0.004, 0.007), (-0.004, 0.009)]))
    ink('door_L', P + A([0.004, -0.008, 0]), 1, 'outline', edge=True)
    head_ = bent([(0.806, 0.898), (0.958, 0.905), (0.964, 0.992), (0.802, 1.000)], 0.018, 3)
    z = lambda y, d: upright(y, 0.500) + d
    front_, back_ = (
        np.c_[loop(head_ * k + (1 - k) * head_.mean(0)), z(loop(head_)[:, 1], d)] for k, d in ((0.86, 0.030), (1, -0.022))
    )
    n = unit(np.c_[loop(head_) - head_.mean(0), 0 * loop(head_)[:, 0] + 0.02])
    cap = lambda p, s: to(flat(p[:-1], [tuple(range(len(p) - 1))]), (0, 0, s))
    add('door_L', 'paint', [strip([front_, back_], n), cap(front_, 1)])
    add('door_L', 'metal', cap(back_ + A([0, 0, 0.0005]), -1))
    ink('door_L', back_, 2, 'outline', edge=True)
    add('door_L', 'carbon', rod([(0.722, 0.878, 0.560), (0.770, 0.905, 0.558), (0.820, 0.925, 0.560)], 0.012, 8))
    x, z = 0.888, -1.27
    at, u = (x, float(LEDGE(x, z)), z), (0.05, 1, 0)
    t = lin(0, 2 * np.pi, 21)
    circle = lambda r, h: np.c_[x + r * np.cos(t), at[1] + h + 0 * t, z + r * np.sin(t)]
    add(
        'body',
        'paint',
        aim(
            spun(
                [(-0.002, 0), (-0.002, 0.034), (0.004, 0.037), (0.080, 0.041), (0.082, 0.039), (0.080, 0.037), (0.062, 0.036)], 26
            ),
            u,
            at,
        ),
        False,
    )
    add('body', 'gap', aim(to(lathe([(0.063, 0), (0.063, 0.0365)], 20), (1, 0, 0)), u, at), False)
    add(
        'body',
        'paint',
        rod(
            [
                (x, at[1] + 0.066, z + 0.038),
                (x, at[1] + 0.070, z + 0.062),
                (x, at[1] + 0.045, z + 0.070),
                (x, at[1] + 0.022, z + 0.058),
                (x, at[1] + 0.022, z + 0.036),
            ],
            0.006,
            7,
        ),
        False,
    )
    ink('body', circle(0.041, 0.082), 1, 'outline', False, edge=True)
    ink('body', circle(0.037, 0.003), 1, 'outline', False)
    for mat, prof in (
        ('gap', [(0.0008, 0), (0.0008, 0.062)]),
        ('metal', [(0, 0.055), (0.008, 0.055), (0.012, 0.050), (0.013, 0.040), (0.010, 0.036), (0.010, 0)]),
    ):
        add('body', mat, mirror(aim(to(lathe(prof, 28), (1, 0, 0)), u, at)), False)
    add('body', 'metal', mirror(move(box((-0.006, 0.008, -0.044), (0.006, 0.019, 0.044)), at)), False)
    ink('body', circle(0.056, 0.002) * A([-1, 1, 1]), 1, 'outline', False)
    ink('body', circle(0.038, 0.014) * A([-1, 1, 1]), 1, 'detail', False, edge=True)


# ------------------------------------------------------------------ inside: he sits upright, behind him live the family's things
class Homely(Driver):
    """a driver with a woolly hat pulled over his helmet, by somebody who worries about draughts"""

    def dress(s, helm, one):
        H = s.head
        brim = lambda V: H[1] + 0.047 + 0.14 * (V[:, 2] - H[2]) - V[:, 1]
        super().dress(clip(helm, brim), lambda n, mat, m: one(n, 'helmet' if mat == 'paint' else mat, m))
        k, c, size = lin(0, 2 * np.pi, rnd(22) + 1), H + A([0, 0.010, -0.018]), A([0.132, 0.132, 0.154])
        ball = lambda e: np.stack([np.cos(e) * np.sin(k), np.sin(e) + 0 * k, np.cos(e) * np.cos(k)], 1)
        low = np.arctan2(0.037 + 0.14 * 0.154 * np.cos(k), 0.134)
        at = lambda u, r=0.0: (lambda n: c + n * (size + r))(ball(lerp(low, np.pi / 2, u)))
        P = np.stack([at(0, -0.012)] + [at(u) for u in (0.0, 0.2, 0.4, 0.6, 0.8, 0.93, 0.999)])
        wool = lambda P: (lambda m: m if np.sum(m[1] * (m[0] - c)) > 0 else turned(m))(grid(P))
        one('driver_head', 'fabric:red', wool(P))
        roll = [at(0.10 * math.sin(a), 0.003 + 0.009 * math.cos(a)) for a in lin(-2.2, 2.2, 5)]
        one('driver_head', 'fabric:cream', wool(np.stack(roll)))
        n = np.stack([ball(e) for e in lin(-1.5, 1.5, rnd(6))])
        one('driver_head', 'fabric:cream', move(strip(n * 0.030, n), c + A([0, 0.152, -0.010])))
        X = A([s.x, 0, 0])
        for e in (-0.10, 0.12):
            ink('driver_head', at(e, 0.012) + X, 1, 'outline', False)
        for i in range(0, 8):
            a = int(i * (len(k) - 1) / 8)
            ink('driver_head', A([at(u, 0.001)[a] for u in (0.14, 0.4, 0.7, 0.92)]) + X, 1, 'detail', False)


# fmt: off
DECK = .800                                                               # height of the boot floor: high, so that one sees what stands on it
DRIVER = Homely(.34, (.34, .858, .150), (0, .72, -.69), hips=(0, .450, -.290), lean=11, knees=None, feet=(.12, .300, .450), wheel=.185, elbows=(.75, -.66, 0))
# fmt: on


def lining():
    """the inside of the glasshouse, dark: paint has no back, and one would look through roof and pillars into the sky"""
    x, z = lin(0, 0.585, 4), lin(0.40, -2.01, 6)
    pane_ = lambda y, z: np.c_[PANE(y, z) - 0.020, y, z]
    res = [strip([np.c_[0 * z + k, ROOF(k, z) - 0.024, np.clip(z, -2.008 + 0.09 * k, 0.40 - 0.16 * k)] for k in x], [0, -1.0, 0])]
    z = np.r_[0.27, lin(0.1, -1.975, 6)]
    res.append(strip([np.c_[0 * z + 0.585, ROOF(0.585, z) - 0.024, z], pane_(head(z) - 0.004, z)], [-1.0, -0.3, 0]))
    for a, b in ((0.70, 0.625), (-0.555, -2.02)):  # not where the door is: it brings its own
        z = spread(a, b, 0.3)
        res.append(strip([pane_(sill(z) + 0.004, z), pane_(0 * z + DECK - 0.01, z)], [-1.0, 0, 0]))
    y = lin(0.82, 1.32, 5)
    for a, b in ((-0.507, -0.565), (-1.232, -1.296), (-2.002, -2.070)):
        res.append(strip([pane_(y, upright(y, k)) for k in (a, b)], [-1.0, 0, 0]))
    y = lin(0.82, 1.295, 4)
    res.append(strip([pane_(y, pillar(y) - k) for k in (0.106, 0.045)], [-1.0, 0, 0]))
    x = lin(0, 0.68, 4)
    back_ = lambda y: np.c_[x, 0 * x + y, GATE(x, y) + 0.020]
    res.append(strip([back_(DECK - 0.01), back_(0.922)], [0, 0, 1.0]))
    res.append(strip([back_(1.278) * A([0.86, 1, 1]), back_(ROOF(x * 0.86, -1.97) - 0.020) * A([0.86, 1, 1])], [0, 0, 1.0]))
    res.append(
        strip(
            [
                [(0.644, 0.915, GATE(0.65, 0.915) + 0.02), (0.700, 0.915, GATE(0.70, 0.915) + 0.03)],
                [(0.552, 1.285, GATE(0.56, 1.285) + 0.02), (0.600, 1.285, GATE(0.60, 1.285) + 0.03)],
            ],
            [0, 0, 1.0],
        )
    )
    return res


def cabin():
    """dash, two seats, a cage, a high floor for the boot, and frames where the doors are"""
    put = lambda mat, m, both=True: add('cabin', mat, m, both)
    plate = lambda a, b, n: strip([a, b], n)
    put('gap', plate([(0, 0.20, 0.95), (0, 0.20, -0.66)], [(0.72, 0.20, 0.84), (0.72, 0.20, -0.66)], [0, 1.0, 0]))
    put('fabric', plate([(0, 0.20, 0.94), (0, 0.86, 0.80)], [(0.72, 0.20, 0.84), (0.70, 0.86, 0.74)], [0, 0, -1.0]))
    put('fabric', plate([(0, 0.20, -0.66), (0, DECK, -0.66)], [(0.74, 0.20, -0.66), (0.74, DECK, -0.66)], [0, 0, 1.0]))
    put('fabric', plate([(0, DECK, -0.66), (0, DECK, -2.045)], [(0.715, DECK, -0.66), (0.700, DECK, -2.010)], [0, 1.0, 0]))
    put('fabric', plate([(0.745, 0.19, 0.84), (0.745, 0.19, -0.66)], [(0.745, 0.285, 0.84), (0.745, 0.285, -0.66)], [-1.0, 0, 0]))
    for a, b in ((0.84, 0.535), (-0.560, -0.66)):  # panels beside the feet and behind the seats; between them is the door
        put('fabric', plate([(0.74, 0.27, a), (0.74, 0.27, b)], [(0.715, 0.86, min(a, 0.64)), (0.715, 0.86, b)], [-1.0, 0, 0]))
    p = resample(loop(DOOR), rnd(34))  # its frame, a hand's breadth deep
    z, y = p.T
    x = np.where(y < YS(z) - 0.09, SIDE(y, z), PANE(y, z)) - 0.013  # under the shoulder it already goes in
    put('carbon', strip([np.c_[x, y, z], np.c_[x - 0.075, y, z]], np.c_[0 * x, 0.80 - y, 0.05 - z]))
    put('fabric', lining())
    dash = bent([(0.80, 0.835), (0.56, 0.868), (0.41, 0.862), (0.365, 0.825), (0.40, 0.755), (0.80, 0.66)], 0.025, 3)
    put('fabric', prism(dash, 'x', -0.705, 0.705), False)
    for x in (-0.34, 0.34):
        put('fabric', DRIVER.seat(x), False)
    for path, r in CAGE:
        put('metal', rod(path, r, 9))
    put('metal', tube([(0.565, 1.250, -0.60), (0.655, DECK - 0.01, -1.86)], 0.016, 8))
    put('metal', tube([(-0.645, 0.86, -0.60), (0.50, 1.290, -0.60)], 0.016, 8), False)
    DRIVER.sit()
    boot(put)


def wicker(put, at, l, w, h):
    """the picnic basket: ropes laid round a rounded box, a lid in two halves, two straps, a cloth that does not quite fit in"""
    x0, y0, z0 = at
    p = loop(bent([(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)], 0.055, rnd(3)))
    n = unit(p * A([1 / l, 1 / w]))
    k = np.arange(rnd(12) + 1) / rnd(12)
    row = lambda v: (p + n * 0.007 * abs(math.sin(v * 6 * math.pi))) * lerp(0.90, 1.0, v)
    P = np.stack([np.c_[row(v)[:, 0] + x0, 0 * p[:, 0] + y0 + v * h, row(v)[:, 1] + z0] for v in k])
    m = grid(P)
    put('fabric:straw', m if np.sum(m[1] * (m[0] - A([x0, y0 + h / 2, z0]))) > 0 else turned(m), False)
    for s in (-1, 1):  # the halves of the lid rise to their hinge in the middle
        q = [
            (x0 + s * 0.004, y0 + h + 0.034),
            (x0 + s * (l / 2 + 0.008), y0 + h + 0.016),
            (x0 + s * (l / 2 + 0.010), y0 + h - 0.006),
            (x0 + s * 0.004, y0 + h - 0.006),
        ]
        put('fabric:straw', prism(q, 'z', z0 - w / 2 - 0.010, z0 + w / 2 + 0.010), False)
        c = x0 + s * l * 0.30
        b = [
            (c, y0 + 0.02, z0 - w / 2 * 0.92 - 0.004),
            (c, y0 + h, z0 - w / 2 - 0.013),
            (c, y0 + h + 0.026, z0 - w / 2 - 0.012),
            (c, y0 + h + 0.026, z0 + w / 2 + 0.012),
            (c, y0 + 0.02, z0 + w / 2 * 0.92),
        ]
        put('fabric', sweep(b, [(-0.002, -0.013), (0.002, -0.013), (0.002, 0.013), (-0.002, 0.013)], (1.0, 0, 0)), False)
    e = z0 - w / 2 - 0.009
    c = [
        (x0 - 0.05, y0 + h + 0.004, e),
        (x0 + 0.055, y0 + h + 0.004, e),
        (x0 + 0.045, y0 + h - 0.055, e - 0.004),
        (x0 + 0.012, y0 + h - 0.100, e - 0.002),
        (x0 - 0.02, y0 + h - 0.060, e - 0.004),
    ]
    put('fabric:cream', to(flat(c, [tuple(range(5))]), (0, 0, -1)), False)
    ink('cabin', loop(A(c)) - A([0, 0, 0.002]), 1, 'outline', False)
    y = y0 + h
    ink(
        'cabin',
        [(x0 - l / 2 - 0.01, y + 0.016, e - 0.002), (x0, y + 0.034, e - 0.002), (x0 + l / 2 + 0.01, y + 0.016, e - 0.002)],
        2,
        'outline',
        False,
    )
    ink(
        'cabin',
        [(x0 - l / 2 - 0.01, y - 0.006, e - 0.002), (x0, y - 0.006, e - 0.002), (x0 + l / 2 + 0.01, y - 0.006, e - 0.002)],
        1,
        'outline',
        False,
    )
    for v in (0.33, 0.66):
        ink('cabin', [(x0 + s * l * 0.46, y0 + v * h, e + 0.012 * (1 - v)) for s in (-1, 0, 1)], 1, 'detail', False)


def blanket(put, at, l, w):
    """folded three times, striped"""
    x0, y0, z0 = at
    r, a = 0.0135, np.radians(lin(-90, 90, 6))
    back = [(z0 - w / 2 - r * math.cos(k), y0 + r + i * 2 * r + r * math.sin(k)) for i in range(3) for k in a]
    sec = A(back + [(2 * z0 - z, y) for z, y in back[::-1]])
    n = unit(
        sec
        - A(
            [[z0 - np.clip(z0 - z, -w / 2, w / 2), y0 + r + 2 * r * min(2, max(0, int((y - y0 - 1e-6) / (2 * r))))] for z, y in sec]
        )
    )
    n[np.linalg.norm(n, axis=1) < 0.5] = (0, 1)
    x = x0 - l / 2
    for wide, dye in (
        (3, 'red'),
        (1, 'cream'),
        (1, 'blue'),
        (1, 'cream'),
        (3, 'red'),
        (1, 'cream'),
        (1, 'blue'),
        (1, 'cream'),
        (3, 'red'),
    ):
        e = x + l * wide / 15
        put(
            'fabric:' + dye,
            strip(
                [np.c_[0 * loop(sec)[:, 0] + k, loop(sec)[:, 1], loop(sec)[:, 0]] for k in (x, e)],
                np.c_[0 * loop(n)[:, 0], loop(n)[:, 1], loop(n)[:, 0]],
            ),
            False,
        )
        x = e
    for s, k in ((-1, x0 - l / 2), (1, x0 + l / 2)):
        put('fabric:red', to(flat([(k, y, z) for z, y in sec], [tuple(range(len(sec)))]), (s, 0, 0)), False)
    for i in range(3):
        ink('cabin', [(x0 + s * l / 2, y0 + 2 * r * (i + 1), z0 - w / 2 - 0.002) for s in (-1, 0, 1)], 1, 'detail', False)


def boot(put):
    """what lives in the back of a family car: the spare wheel, a picnic basket, a blanket, a ball, a bucket and a spade"""
    x, z, r, w = 0.300, -1.215, 0.250, 0.065
    y = DECK + r - 0.002
    t = lathe(bspl([(k * w, q, 0) for k, q in tyre(dict(r=r))], lin(0, 12, rnd(18)))[:, :2], 36)
    t = t if np.sum(t[1][:, 1:] * t[0][:, 1:]) > 0 else turned(t)
    rr = r - 0.084
    parts, pens = turbine(0.040, w, rr, 14)
    lip = lathe([(0.55 * w, rr - 0.022), (0.90 * w, rr - 0.004), (0.985 * w, rr + 0.004), (0.93 * w, rr + 0.010)], 36)
    drum = inward(lathe([(0.55 * w, rr - 0.022), (-0.9 * w, rr - 0.022), (-0.9 * w, rr + 0.004)], 24))
    for mat, m in [
        ('rubber', t),
        ('rim', to(lip, (1, 0, 0))),
        ('rim', drum),
        ('gap', to(lathe([(-0.02, 0), (-0.02, rr - 0.021)], 24), (1, 0, 0))),
    ] + parts:
        put(mat, aim(m, (0, 0, -1), (x, y, z)), False)
    for r_ in (r - 0.012, rr + 0.006):
        k = lin(0, 2 * np.pi, 29)
        ink('cabin', np.c_[x + r_ * np.cos(k), y + r_ * np.sin(k), 0 * k + z - w - 0.003], 2, 'outline', False)
    wicker(put, (-0.285, DECK, -1.62), 0.42, 0.28, 0.215)
    blanket(put, (-0.285, DECK + 0.249, -1.61), 0.34, 0.21)
    b = (0.435, DECK, -1.800)
    put(
        'fabric:red',
        aim(
            spun(
                [
                    (0, 0),
                    (0, 0.062),
                    (0.004, 0.066),
                    (0.165, 0.092),
                    (0.166, 0.099),
                    (0.178, 0.099),
                    (0.179, 0.093),
                    (0.165, 0.088),
                    (0.02, 0.062),
                    (0.02, 0),
                ],
                26,
            ),
            (0, 1, 0),
            b,
        ),
        False,
    )
    k = lin(0, np.pi, 13)
    put(
        'metal',
        tube(np.c_[b[0] + 0.095 * np.cos(k), b[1] + 0.170 + 0.090 * np.sin(k) * 0.85, b[2] - 0.045 * np.sin(k)], 0.0035, 6),
        False,
    )
    k = lin(0, 2 * np.pi, 21)
    for h, r_ in ((0.179, 0.099), (0.164, 0.093)):
        ink('cabin', np.c_[b[0] + r_ * np.cos(k), 0 * k + b[1] + h, b[2] + r_ * np.sin(k)], 1, 'outline', False)
    s0, s1 = A([b[0] - 0.02, b[1] + 0.015, b[2] + 0.02]), A([b[0] + 0.055, b[1] + 0.345, b[2] + 0.075])
    u = unit((s1 - s0)[None])[0]
    side_ = unit(np.cross(u, [0, 0, 1.0])[None])[0]
    put('fabric:blue', tube([s0, s1 - u * 0.06], 0.010, 8), False)
    grip = [
        s1 - u * 0.065,
        s1 - u * 0.045 - side_ * 0.038,
        s1 - side_ * 0.040,
        s1 + u * 0.004,
        s1 + side_ * 0.040,
        s1 - u * 0.045 + side_ * 0.038,
        s1 - u * 0.065,
    ]
    put('fabric:blue', rod(grip, 0.0085, 8), False)
    c, r = A([0.105, DECK + 0.118, -1.790]), 0.118  # the ball
    a, k = lin(0, np.pi, rnd(9)), lin(0, 1, max(3, rnd(3)) + 1)
    for i in range(6):
        t = (i + k) * np.pi / 3
        n = np.stack([np.stack([np.sin(p) * np.cos(t), np.cos(p) + 0 * t, np.sin(p) * np.sin(t)], 1) for p in a])
        m = strip(n * r, n)
        m = move(rot(rot(m, (0, 0, 1), 0.55), (1, 0, 0), -0.6), c)
        put('fabric:' + ('red', 'cream', 'blue', 'cream', 'straw', 'cream')[i], m, False)


def build(q):
    """the order of work: skins, then cuts from the front to the back, then everything that is bolted on. q: density of the skins"""
    L, w, lid = lower(q)
    G, up, ro = upper(q)
    feel = Touch(w, lid)
    ahead = lambda poly: lambda V: np.where(V[:, 2] > 1.6, sdf(xy(V), poly), 1.0)
    behind = lambda poly: lambda V: np.where(V[:, 2] < -1.6, sdf(xy(V), poly), 1.0)
    aft = lambda V: np.where(V[:, 2] < WR['z'], V[:, 1] - STERN, 1.0)

    # ---- the walls: what a flare covers goes dark, the arches go; ribbon, grille, lamps, plate; the tail ends above the tyres
    w, d = split(w, under)
    lid, up = clip(lid, cabinet), clip(up, hull)
    SKIN.extend([clip(w, lambda V: np.minimum(aft(V), np.where(V[:, 2] > 1.5, V[:, 1] - 0.51, 1.0))), lid, up, ro])
    d = clip(d, lambda V: np.minimum(aft(V), np.minimum(sdf(zy(V), ARCH['F']), sdf(zy(V), ARCH['R'])) - 0.035))
    add('body', 'gap', sink(d, 0.006))
    ribbon, w = split(w, on(lambda x, y, z: np.where(y > 0.5, y - np.where(z > 1.8, 0.735, YS(z) - BAND), -1.0)))
    bonnet = on(lambda x, y, z: np.where(z > 0.5, np.maximum(x - XS(z) + 0.072, 0.80 - z), 1.0))
    ribbon = groove(groove(ribbon, behind(HATCH)), bonnet)
    doorway(refine(ribbon, door), door, 'paint2')
    w, _ = hole(w, ahead(GRILLE), depth=0.11, back='gap', along=lambda e: e - A([0, 0, 0.11]), w=3)
    w = clip(w, lambda V: np.where(V[:, 2] > 1.7, V[:, 1] - 0.500, 1.0))
    w, _ = hole(w, behind(STACK), depth=0.036, back='gap', along=lambda e: e + A([0, 0, 0.036]), w=2)
    w, _ = hole(w, behind(PLATE), depth=0.016, back='gap', along=lambda e: e + A([0, 0, 0.016]), w=2)
    w, _ = hole(w, aft, depth=0.020, w=3)
    w = groove(w, behind(HATCH))
    doorway(refine(w, door), door)
    EDGE.extend([L.edge, L.edge * A([-1, 1, 1])])  # the shoulder is drawn with light, not with ink

    # ---- the lid: a slot for the wipers under the screen, shut lines of the bonnet
    lid, _ = hole(
        lid,
        on(lambda x, y, z: np.where(z > 0.5, np.maximum(z - SCREEN(x, y) - 0.070, x - 0.650), 1.0)),
        depth=0.010,
        back='carbon',
        w=1,
    )
    lid = groove(lid, bonnet)
    doorway(refine(lid, door), door)

    # ---- the glasshouse
    seg = []
    up, seal = split(up, lambda V: hull(V) - 0.004, seg)
    shared(seal, door)
    for p, n in chain(seg, 0.06):
        ink('body', p, 1, 'gap')
    panes = lambda V: -np.minimum.reduce(
        [
            *[np.where(V[:, 0] > 0.45, sdf(zy(V), k), 1.0) for k in WINDOWS],
            np.where(V[:, 2] > 0.2, sdf(xy(V), FRONT_GLASS), 1.0),
            np.where(V[:, 2] < -1.9, sdf(xy(V), REAR_GLASS), 1.0),
        ]
    )
    seg = []
    g, up = split(refine(up, panes), panes, seg)
    for p, n in chain(seg, 0.05):
        ink('body', p, 2, 'outline', edge=True)
    glaze(g, panes, door)
    up = groove(up, behind(HATCH))
    doorway(refine(up, door), door)
    add('body', 'paint', ro)
    ink('body', G.edge[::2], 2, 'crease', edge=True)

    # ---- everything that is bolted on, and what is inside
    flares(q)
    wells()
    bumper(q)
    skirts()
    front(feel)
    rear(feel)
    stern()
    on_roof()
    spoiler()
    fittings(feel)
    floor = to(
        flat([(x, 0.155 if z > -1.6 else 0.125, z) for x, z in FLOOR], [(0, 1, 2, 11), (10, 3, 4, 9), (8, 5, 6, 7)]), (0, -1, 0)
    )
    add('body', 'gap', floor, False)
    SKIN.append(floor)
    wheel(WF, 'F', 0.045, turbine)
    wheel(WR, 'R', 0.080, turbine)
    tread(WF, 'F')
    tread(WR, 'R')
    cabin()
    for node, lines in INK.items():
        INK[node] = [(sparse(P), w, k) for P, w, k in lines]
    if rnd(100) < 100:  # the small model
        skin = ('paint', 'paint2', 'glass', 'gap', 'fabric')
        PARTS[:] = [(n, k, lighten(m) if k in skin and len(m[2]) > 30 else m) for n, k, m in PARTS]


# ------------------------------------------------------------------ for the pictures
# fmt: off
VIEWS.update(hip=((1.75, 1.25, -4.1), (.90, .62, -1.75), 20), turb=((3.2, .62, -1.9), (.98, .37, -1.29), 22), cam0=((0, 1.92, -5.7), (0, .80, -1.0), 37), cam1=((2.9, 1.92, -4.95), (0, .72, -.5), 40), game=((0, 1.92, -5.7), (0, .95, 3.4), 89.2), front34=((2.9, .95, 4.7), (.10, .62, .10), 47), side=((11, .95, -.05), (0, .70, -.05), 26), front=((0, .95, 9), (0, .70, 0), 20),
             rear=((0, 1.15, -9), (0, .74, 0), 20), low=((-3.4, .45, 3.9), (0, .55, .3), 46), top=((0, 12, -.08), (0, 0, -.08), 22), rear34=((-2.6, 1.15, -4.3), (0, .72, -.6), 46), stern=((.9, .95, -4.1), (0, .52, -2.0), 38), bootlook=((.35, 1.55, -4.0), (0, .98, -1.7), 28), loft=((1.6, 2.2, -3.0), (0, 1.38, -.6), 46),
             flank=((2.9, 1.0, .9), (.8, .55, .45), 34), snout=((1.5, .75, 3.7), (.35, .50, 1.9), 34), ledge=((2.0, 1.5, -2.6), (.85, .75, -1.4), 28), man=((2.3, 1.15, .9), (.3, .95, -.1), 30))
# its portraits: eye, target, width of view, aperture, focus, what is drawn on the ground, what in the plane through the middle, doors (degrees)
SHOTS = dict(hero=((3.15, 1.42, -5.30), (-.12, .66, -.42), 48, 1.6, (.85, .80, -2.0), ('axes', 'plan', 'width', 'base'), ('pillars',), 0),
             front=((2.95, .80, 5.10), (-.10, .58, .40), 47, 1.6, (.72, .60, 1.9), ('axes', 'plan', 'base', 'wheels', 'width'), ('hubs', 'heights'), 0),
             side=((11.5, 1.05, -.42), (0, .79, -.42), 32, 2.0, (1.0, .5, 0), ('plan',), ('heights', 'hubs', 'uprights', 'ribbon', 'numbers', 'overall'), 0),
             boot=((1.30, 1.42, -4.55), (.10, .86, -1.85), 34, 2.0, (.10, .95, -1.90), ('axes', 'plan', 'width'), (), 0),
             ledge=((2.70, 1.48, -3.55), (.72, .80, -1.35), 27, 2.0, (.90, .84, -1.30), ('axes', 'plan'), ('pillars',), 0),
             cabin=((2.95, 1.30, 1.95), (.40, .90, .00), 27, 2.2, (.45, 1.00, -.10), ('axes', 'plan', 'base'), ('heights',), 0))
SIX = dict(front34=((2.85, .88, 4.75), (.06, .62, .12), 47), chase=((2.5, 1.70, -5.2), (-.05, .66, -.45), 47), side=((11, 1.0, -.06), (0, .74, -.06), 28),
           front=((0, .95, 9), (0, .70, 0), 20), rear=((0, 1.15, -9), (0, .72, 0), 20), top=((0, 12, -.08), (0, 0, -.08), 23))
OUTLINE = curve([(0, 2.06), (.30, 2.05), (.62, 2.00), (.86, 1.90), (.985, 1.70), (.985, 1.2), (.985, .8), (.95, .55), (.93, .2), (.93, -.3), (.95, -.55), (.985, -.8), (.985, -1.3), (.985, -1.72), (.90, -1.98), (.66, -2.14), (.33, -2.20), (0, -2.21)], 160)


def plan():
    """its outline on the ground, and which way is out"""
    t = np.gradient(OUTLINE, axis=0)
    return np.c_[OUTLINE[:, 0], 0 * OUTLINE[:, 0], OUTLINE[:, 1]], unit(np.c_[-t[:, 1], 0 * t[:, 0], t[:, 0]])


PAGE = dict(shots=SHOTS, six=SIX, plan=plan, size=dict(nose=2.052, tail=-2.18, width=1.97, height=1.366), stamp=dict(hero=(-.52, -.87, .019), front=(.60, -.86, .019), side=(.66, -.86, .017)),      # stamp: across, up, size
            lines=dict(uprights=[[(upright(y, z), y) for y in (-.06, 1.62)] for z in (1.985, .665, -.536, -1.262, -2.150)], pillars=[[(upright(y, z), y) for y in (1.30, 1.95)] for z in (.10, -.536, -1.262)], ribbon=[((2.75, .775), (-2.95, .905))]),      # the one angle, and the shoulder line
            notes=[('9°', (.98, 1.52), .115)], glow=([(.698, .27)], 0, .667), colours=dict(paint=(.84, .50, .014), paint2=(.90, .84, .70), rim=(.86, .85, .81)), lacquer=('rim',), low=130, lamps=[((0, 1.29, -1.35), (0, .85, -1.62), .5, 55), ((.30, 1.27, .05), (.30, .9, -.05), .3, 16)])
# fmt: on
CAR = Car(
    'brick',
    build,
    WF,
    WR,
    DRIVER,
    skins=lambda: [m for f in (lower, upper) for m in f(3.2)[1:]]
    + [m for k in 'FR' for m in flare(k, 3.2)[1:]]
    + list(jaw(3.2)[1:]),
    door=door,
    hinge=(0.602, 1.318, 0.0),  # along the edge of the roof: gull wings, on a family estate
    swing=(0.0, 1.28),
    models=dict(brick=(1.22, 1.75), brick_lo=(1.30, 0.98)),
    skin_materials=('paint', 'paint2', 'glass', 'gap'),
    page=PAGE,
)

if __name__ == '__main__':
    main(CAR)
