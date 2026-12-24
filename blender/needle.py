"""The needle: a long-tailed racer drawn by somebody who loves the wind. One slim drop with a sharp waistline, a drop of glass on its back and a fin
at the end like the feather on an arrow. Four wings stand a hand's breadth off it: the front ones turn with their wheels, the rear ones cover
theirs and run out into the tail, and between them and the drop one sees the road.

Its skin. The drop is a height over the plan above the waistline (deck) and a flank below it (flank); the glass is a second height (canopy) that
meets the first in a hard line. The rear wings are B-splines across nine lines, each a smooth function of z. Everything that cuts across the car
leans back at one angle (slash). Dark paint above the waistline, light below and wherever a wing turns its inside to the body, like a lining.

The canopy opens in two halves, like the wing cases of a beetle. The front wings belong to the hubs; the arms are parts of their own, each turning
about its place on the body so that its other end follows the wheel (ARMS).
  python needle.py --export     and everything else that shop.py lists"""

import math
import numpy as np
import shop
from shop import *

# fmt: off
# ------------------------------------------------------------------ numbers
WF = dict(z=1.45, y=.335, x=.780, r=.335, w=.200); WR = dict(z=-1.45, y=.365, x=.700, r=.365, w=.280)
NOSE, TAIL, FRONT, REAR = 2.43, -3.00, -.42, -2.72                       # ends of the drop, ends of the rear wings
# the drop, from the side: deck, waistline, floor; from above: half width at the waistline
T = Fn((2.43, .325), (2.2, .362), (1.95, .402), (1.45, .490), (1.0, .570), (.60, .628), (.1, .668), (-.5, .688), (-1.0, .683), (-1.6, .650), (-2.2, .592), (-2.7, .535), (-3.0, .500))
C = Fn((2.43, .315), (1.95, .352), (1.45, .390), (.6, .440), (-.2, .470), (-1.0, .492), (-1.8, .500), (-2.5, .483), (-3.0, .463))
U = Fn((2.43, .285), (2.2, .250), (1.9, .208), (1.45, .168), (1.0, .148), (-1.0, .140), (-1.6, .165), (-2.2, .262), (-2.7, .368), (-3.0, .430))
W = Fn((2.43, .055), (2.2, .122), (1.95, .182), (1.45, .285), (.95, .370), (.3, .450), (-.25, .472), (-.8, .440), (-1.45, .335), (-2.0, .225), (-2.5, .118), (-2.85, .045), (-3.0, .014))
FULL = Fn((2.43, .5), (1.6, .45), (.9, .8), (.4, 1.), (-.8, 1.), (-1.6, .7), (-3.0, .5))      # deck: 1 = full like an egg, 0 = hollow with a spine
TUCK = Fn((2.43, .40), (1.45, .32), (.3, .22), (-.5, .20), (-1.45, .26), (-3.0, .3))          # how far the flank draws in below the waistline, share of the width
# the glass: height over the plan; R half width where its sides start to fall, M their slope
H = Fn((.74, .480), (.60, .610), (.44, .715), (.22, .826), (-.02, .900), (-.22, .931), (-.42, .933), (-.75, .892), (-1.1, .803), (-1.4, .712), (-1.62, .640), (-1.9, .545))
R = Fn((.70, .060), (.52, .150), (.30, .208), (-.05, .238), (-.40, .224), (-.80, .160), (-1.2, .082), (-1.55, .012))
M = Fn((.7, 1.6), (.2, 2.2), (-.5, 2.2), (-1.0, 1.9), (-1.8, 1.5)); CROWN, RHO = .25, .062
# rear wings: inner wall, peak, waistline, hem
XI = Fn((-.42, .585), (-.7, .565), (-1.0, .520), (-1.45, .445), (-2.0, .335), (-2.72, .175)); YI = Fn((-.42, .500), (-.7, .590), (-1.0, .672), (-1.45, .712), (-2.0, .605), (-2.72, .462))
XP = Fn((-.42, .605), (-.7, .655), (-1.0, .700), (-1.45, .722), (-2.0, .615), (-2.72, .330)); YP = Fn((-.42, .503), (-.7, .652), (-1.0, .785), (-1.45, .858), (-1.9, .752), (-2.3, .592), (-2.72, .474))
XO = Fn((-.42, .630), (-.6, .724), (-.8, .806), (-1.1, .888), (-1.45, .926), (-1.8, .914), (-2.1, .838), (-2.4, .692), (-2.72, .505)); YO = Fn((-.42, .496), (-.7, .503), (-1.0, .515), (-1.45, .540), (-2.0, .515), (-2.72, .448))
HEM = Fn((-.42, .150), (-.8, .158), (-1.1, .186), (-1.45, .232), (-1.9, .272), (-2.3, .335), (-2.72, .420))
SPAT = rounded([(-1.875, .10), (-1.845, .390), (-1.735, .492), (-1.165, .492), (-1.055, .390), (-1.025, .10)], .05)
HOLE = rounded([(-1.70, .05), (-1.665, .47), (-1.585, .565), (-1.315, .565), (-1.235, .47), (-1.20, .05)], .05)      # in the inner wall: here the arms go through
# the fin, from the side: its front edge from the deck up, its rear edge from the deck up
FIN0, FIN1 = curve([(-1.66, .600), (-1.98, .640), (-2.28, .704), (-2.56, .820), (-2.82, .965), (-2.94, 1.035)], 200), curve([(-2.985, .47), (-2.985, .60), (-3.005, .74), (-3.05, .90), (-3.11, 1.035)], 200)
# a front wing, from the side, measured from the hub; its half width from tip to tail
BLADE = curve([(.372, .070), (.365, .215), (.250, .352), (.04, .408), (-.18, .380), (-.38, .278), (-.60, .115)], 400)
LEAF = Fn((0, .012), (.10, .075), (.25, .122), (.42, .130), (.7, .090), (1, .012))
LAMP = rounded([(.070, 2.030), (.108, 1.985), (.158, 1.860), (.203, 1.720), (.214, 1.640), (.168, 1.625), (.112, 1.730), (.078, 1.880)], .012)      # opening of the lamps, from above (x, z)
DUCT = curve([(.86, .300), (.74, .308), (.60, .332), (.485, .368)], 40), curve([(.86, .296), (.74, .286), (.60, .258), (.485, .216)], 40)      # the inlet in the flank: upper and lower edge from its point back
# suspension of a left wheel: where each arm is fixed to the body, and where it ends at the hub. In front that is inside the rim, on the line about which the wheel steers
ARMS = dict(arm_F1=dict(at=(.297, .350, 1.450), to=(.768, .462, 1.450), hub='F'), arm_F2=dict(at=(.250, .212, 1.450), to=(.770, .208, 1.450), hub='F'),
            arm_F3=dict(at=(.165, .352, 1.450), to=(.640, .216, 1.450), hub='F', share=.75), arm_F4=dict(at=(.150, .300, 1.285), to=(.750, .300, 1.298), hub='F', turns=True),
            arm_R1=dict(at=(.330, .440, -1.450), to=(.560, .500, -1.450), hub='R'), arm_R2=dict(at=(.285, .213, -1.450), to=(.565, .215, -1.450), hub='R'), arm_R3=dict(at=(.255, .345, -1.450), to=(.546, .365, -1.450), hub='R'))
DRIVER = Driver(0, (0, .535, .215), (0, .44, -.90), hips=(0, .245, .07), lean=54, knees=None, feet=(.105, .275, .90), wheel=.130, elbows=(.30, -.95, 0), pan=.160)
# fmt: on


# ------------------------------------------------------------------ the drop
def tip(z, r=0.05):
    """0 at the point of the nose, growing like a circle there, soon 1"""
    d = np.clip(NOSE - z, 0, None)
    return np.sqrt(d / (d + r))


def deck(x, z):
    """height of the drop above its waistline, without the glass"""
    k = np.abs(x) / np.maximum(W(z) * tip(z), 1e-4)
    full, hollow = 1 - k**2.4, np.clip(1 - k, 0, None) ** 1.5 * (1 + 1.5 * k)
    return C(z) + (T(z) - C(z)) * tip(z) * lerp(hollow, full, FULL(z))


def canopy(x, z):
    """height of the glass; below the deck where there is none"""
    x, k = np.abs(x), np.clip(z, -1.9, 0.74)
    return H(k) - CROWN * x * x - M(k) * RHO * np.logaddexp(0, (x - R(k)) / RHO) - 3 * np.abs(z - k)


def flank(zs, vs):
    """the side below the waistline (0) down to the sill (1)"""

    def S(z, v):
        w, c = W(z) * tip(z), C(z)
        u = lerp(c, U(z), tip(z))
        x = w[:, None] * (1 - TUCK(z)[:, None] * (1 - (1 - v) ** 2))
        return np.stack([x, c[:, None] + (u - c)[:, None] * v, np.repeat(z[:, None], len(v), 1)], -1)

    return net(S, zs, vs, (TAIL, NOSE), (0, 1), 1e-3, 1e-3)


def side(z, y):
    """x of the flank at (z, y)"""
    v = np.clip((C(z) - y) / (C(z) - U(z)), 0, 1)
    return W(z) * tip(z) * (1 - TUCK(z) * (1 - (1 - v) ** 2))


slash = lambda V: V[:, 2] + 0.55 * (V[:, 1] - 0.47)  # z where the slash through this point meets the height of the waistline


def door(V):
    """below zero on the left half of the canopy, down to a finger above the waistline"""
    s, z = slash(V), V[:, 2]
    f = smax(smax(s - 0.42, -0.46 - s, 0.03), C(z) + 0.016 - V[:, 1], 0.05)
    return np.maximum.reduce([f, 0.013 - V[:, 0], V[:, 0] - W(z) - 0.02])


def foot(V, e=1e-3):
    """how far a place on the glass is from the deck, measured along the glass"""
    x, z = V[:, 0], V[:, 2]
    f = lambda x, z: canopy(x, z) - deck(x, z)
    slope = lambda g: ((g(x + e, z) - g(x - e, z)) / (2 * e), (g(x, z + e) - g(x, z - e)) / (2 * e))
    (a, b), (c, d) = slope(f), slope(canopy)
    g = np.maximum(np.hypot(a, b), 0.05)
    return f(x, z) / g * np.sqrt(1 + ((a * c + b * d) / g) ** 2)


def stations(q):
    """places along the drop, closer together at the point of the nose"""
    return np.r_[NOSE - 0.30 * np.linspace(0, 1, int(11 * q), endpoint=False) ** 2, np.linspace(NOSE - 0.30, TAIL, int(100 * q))][
        ::-1
    ]


def back(q):
    """everything above the waistline: lamps, louvres, a hatch over his feet, and the lower part of the doors"""
    lin = np.linspace
    zs = stations(q)
    X = (W(zs) * tip(zs))[:, None] * lin(0, 1, int(27 * q))
    m = mesh(*relief(deck, X, zs[:, None]))
    SKIN.append(clip(m, lambda V: V[:, 1] - canopy(V[:, 0], V[:, 2])))
    ink('body', np.c_[X[::3, -1], C(zs[::3]), zs[::3]], 3, 'crease', edge=True)
    seg = []
    m = clip(m, lambda V: V[:, 1] - canopy(V[:, 0], V[:, 2]), seg)
    for p, n in chain(seg, 0.04):
        ink('body', p, 2, 'outline', edge=True)
    xz = lambda V: V[:, [0, 2]]
    m = lamps(m)
    # louvres beside the tail of the glass, each a little longer than the last
    for z in np.arange(-0.90, -1.75, -0.105):
        a, b = np.interp(z, [-1.75, -1.35, -0.9], [0.045, 0.135, 0.272]), W(z) - 0.052
        slit = rounded([(a, z), (b, z - 0.30 * (b - a)), (b, z - 0.30 * (b - a) - 0.030), (a, z - 0.034)], 0.009)
        m, _ = hole(
            m,
            lambda V: np.where((V[:, 1] > 0.5) & (np.abs(V[:, 2] - z) < 0.2), sdf(xz(V), slit), 1.0),
            depth=0.024,
            w=1,
            r=0.002,
            step=0.04,
        )
        x = lin(a - 0.004, b + 0.004, 5)
        zz = z - 0.30 * (x - a)
        add(
            'body',
            'gap',
            strip([np.c_[x, deck(x, zz) - 0.022, zz + 0.006], np.c_[x, deck(x, zz) - 0.022, zz - 0.040]], [0, 1.0, 0]),
        )
        add(
            'body',
            'paint',
            strip([np.c_[x, deck(x, zz) - 0.001, zz - 0.002], np.c_[x, deck(x, zz) - 0.019, zz - 0.019]], [[0, 0.8, -0.6]]),
        )
    # a hatch over his feet
    hatch = lambda V: np.where(V[:, 2] > 0.6, smax(V[:, 0] - 0.62 * W(V[:, 2]), np.abs(slash(V) - 1.02) - 0.26, 0.05), 1.0)
    m = groove(m, hatch)
    zi = lin(-1.72, 0.62, 30)
    b = mesh(*relief(deck, W(zi)[:, None] * lin(0, 0.985, 9), zi[:, None]))
    b = clip(clip(b, lambda V: V[:, 1] - canopy(V[:, 0], V[:, 2])), door)
    add('body', 'fabric', lining(b, 0.012))  # what one sees of it from inside, through the glass
    for z in (0.86, 1.18):
        x = 0.62 * W(z) - 0.018
        add('body', 'metal', bolt((x, deck(x, z) + 0.001, z), (0.25, 1, 0), 1.3))
    doorway(m, door, thick=0.010)


def belly(q):
    """everything below it: an inlet on each side, openings for the suspension, the floor, the end of the tail"""
    lin = np.linspace
    zs = stations(q)
    m = mesh(*flank(zs, lin(0, 1, int(13 * q))))
    SKIN.append(m)
    a, b = DUCT
    poly = np.r_[a, b[::-1]]
    deep = lambda z: 0.050 * sstep(0.86, 0.50, z)
    inlet = lambda V: np.where((V[:, 0] > 0.2) & (V[:, 2] > 0.3) & (V[:, 2] < 1), sdf(V[:, [2, 1]], poly), 1.0)
    m, _ = hole(m, inlet, back='paint2', along=lambda e: e - np.c_[deep(e[:, 2]) + 0.002, 0 * e[:, 1:]], paint='paint2', step=0.02)
    # openings for the track rod, the pushrod and the drive shaft
    for z, y, a, b in ((1.287, 0.295, 0.040, 0.029), (1.450, 0.322, 0.019, 0.044), (-1.450, 0.345, 0.050, 0.050)):
        slot = rounded([(z - a, y - b), (z + a, y - b), (z + a, y + b), (z - a, y + b)], 0.018)
        near = lambda V: np.where((V[:, 0] > 0.1) & (np.abs(V[:, 2] - z) < 0.2), sdf(V[:, [2, 1]], slot), 1.0)
        m, _ = hole(m, near, depth=0.030, back='gap', w=1, r=0.002, step=0.015, paint='paint2')
    add('body', 'paint2', m)
    s = flank(zs, A([1.0]))[0][:, 0]
    floor = strip([s - A([0.011, 0, 0]), s * A([0, 1, 1])], [0, -1.0, 0])
    SKIN.append(floor)
    add('body', 'gap', floor)
    add('body', 'carbon', strip([s, s - A([0.012, 0, 0]), s * A([0, 1, 1])], [0, -1.0, 0]))
    ink('body', s[::3], 2, 'outline', edge=True)
    # the end of the tail
    x = lin(0, W(TAIL), 6)
    e = np.r_[np.c_[x, deck(x, 0 * x + TAIL), 0 * x + TAIL], flank(zs[:1], lin(0, 1, 6))[0][0][1:]]
    add('body', 'carbon', strip([e, e * A([0, 1, 1])], [0, 0, -1.0]))


def lamps(m):
    """its eyes: on each side of the nose two round lamps in one recess, and a line of light along its inner edge"""
    f = lambda V: np.where(V[:, 2] > 1.5, sdf(V[:, [0, 2]], LAMP), 1.0)
    m, _ = hole(
        m, f, depth=0.06, back='gap', along=lambda e: np.c_[0.86 * e[:, 0] - 0.004, e[:, 1] - 0.052, e[:, 2]], w=2, step=0.02
    )
    for x, z, r in ((0.113, 1.880, 0.0265), (0.150, 1.752, 0.0345)):
        turn = lambda k: move(rot(rot(k, (0, 1, 0), -math.pi / 2), (1, 0, 0), -0.34), (x, 0, z))  # they look ahead and a little up
        rim_ = turn((np.concatenate([ring(d, r * 1.1) for d in (0.0, 0.016)]), np.zeros((82, 3)), 0))[0]
        y = (deck(rim_[:, 0], rim_[:, 2]) - rim_[:, 1]).min() - 0.005  # as high as they can be with 5 mm of room under the skin
        place = lambda k: move(turn(k), (0, y, 0))
        for mat, k in (
            (
                'metal',
                to(
                    lathe([(-0.034, r * 1.02), (0.004, r * 1.03), (0.008, r * 1.10), (0.013, r * 1.08), (0.010, r * 0.95)], 26),
                    (1, 0, 0),
                ),
            ),
            ('lamp_front', to(lathe([(-0.014, 0), (-0.014, r * 0.40), (-0.006, r * 0.80), (0.002, r * 1.02)], 22), (1, 0, 0))),
            ('lamp_front!', to(lathe([(-0.013, 0), (-0.013, r * 0.34)], 16), (1, 0, 0))),
            ('glass', to(lathe([(0.010 * (1 - (j / 3) ** 2) + 0.006, r * 1.06 * j / 3) for j in range(4)], 22), (1, 0, 0))),
        ):
            k = place(k)
            add('body', mat, k)
            INSIDE.append(('headlamp ' + mat, k))
    z = np.linspace(1.975, 1.665, 14)
    x = np.interp(z, [1.665, 1.75, 1.88, 1.975], [0.150, 0.112, 0.084, 0.078]) - 0.001
    bar = tube(np.c_[x, deck(x, z) - 0.013, z], 0.0050, 6)
    add('body', 'lamp_front!', bar)
    INSIDE.append(('light line', bar))
    return m


def glasshouse(q):
    """the drop of glass: a fixed screen, two halves that open, a tail over the engine, and the painted frame that is left between them"""
    lin = np.linspace
    zs = lin(-1.75, 0.70, int(74 * q))
    X = (R(zs).clip(0.01) + 0.24)[:, None] * lin(0, 1, int(26 * q))
    m = clip(mesh(*relief(canopy, X, zs[:, None])), lambda V: V[:, 1] - deck(V[:, 0], V[:, 2]))
    SKIN.append(m)
    k = 0.03
    screen = lambda V: smin(foot(V) - 0.015, slash(V) - 0.442, k)
    half = lambda V: smin(smin(smin(foot(V) - 0.015, 0.398 - slash(V), k), slash(V) + 0.438, k), V[:, 0] - 0.030, k)
    stern = lambda V: smin(smin(foot(V) - 0.015, -0.482 - slash(V), k), V[:, 0] - 0.013, k)
    for f in (screen, half, stern):
        seg = []
        g, m = split(m, f, seg)
        for p, n in chain(seg, 0.04):
            ink('body', p, 2, 'outline')
        glaze(g, f, door)
    doorway(m, door, thick=0.010)
    add('body', 'fabric', lining(clip(m, door), 0.012))


# ------------------------------------------------------------------ the wings
def haunch(zs, us, part):
    """a rear wing: 'over' from the hem of its inner wall across the peak to the waistline, 'under' from there to the outer hem"""

    def S(z, u):
        xi, yi, xp, yp, xo, yo, hem = (f(z)[:, None] for f in (XI, YI, XP, YP, XO, YO, HEM))
        if part == 'over':
            L = [
                (xi + 0.010, hem),
                (xi, lerp(hem, yi, 0.5)),
                (xi, yi - 0.030),
                (xi + 0.012, yi),
                (lerp(xi, xp, 0.55), lerp(yi, yp, 0.75)),
                (xp, yp),
                (lerp(xp, xo, 0.70), lerp(yp, yo, 0.13)),
                (lerp(xp, xo, 0.99), lerp(yp, yo, 0.62)),
                (xo, yo),
            ]
            P = bspl(A([np.concatenate([x, y], 1) for x, y in L]), u).transpose(1, 0, 2)
            x, y = P[..., 0], P[..., 1]
        else:
            tuck = lerp(0.05, 0.16, sstep(0.42, 0.75, np.abs(z[:, None] - WR['z'])))  # upright beside the wheel
            x, y = xo - (xo - xi) * tuck * (1 - (1 - u) ** 2), lerp(yo, hem, u)
        x = 0.62 + (x - 0.62) * np.sqrt(np.clip((FRONT - z) / (FRONT - z + 0.035), 0, 1))[:, None]  # its front edge is a blade
        rake = -0.55 * (1 - sstep(0, 0.75, FRONT - z))[:, None]
        # its rear edge runs in towards the tail, and faces up a little
        end = np.clip((REAR + 1.1 - z) / 1.1, 0, 1)[:, None] ** 2.5
        return np.stack([x, y, z[:, None] + rake * (y - 0.35) + end * (0.30 * (x - 0.175) + 0.8 * (y - 0.45))], -1)

    return net(S, zs, us, (REAR, FRONT), (0, 8 if part == 'over' else 1), 1e-3, 1e-3)


def rear_wing(q):
    """the shell round the rear wheel, its cover, its light"""
    lin = np.linspace
    zs = FRONT - (FRONT - REAR) * np.r_[(lin(0, 1, int(12 * q)) ** 2) * 0.06, lin(0.06, 1, int(58 * q))[1:]]
    zy = lambda V: V[:, [2, 1]]
    # inside: light paint, with a hole for the arms
    inner = mesh(*haunch(zs, lin(0, 3.1, int(13 * q)), 'over'), (-1, 0, 0))
    outer = mesh(*haunch(zs, lin(3.1, 8, int(27 * q)), 'over'))
    under = mesh(*haunch(zs, lin(0, 1, int(9 * q)), 'under'))
    SKIN.extend([inner, outer, under])
    inner, _ = hole(inner, lambda V: sdf(zy(V), HOLE), depth=0.012, paint='paint2', wall='gap')
    add('body', 'paint2', inner)
    add('body', 'paint', outer)
    m = groove(under, lambda V: sdf(zy(V), SPAT))
    add('body', 'paint2', m)
    for z, y in ((-1.805, 0.390), (-1.45, 0.468), (-1.095, 0.390)):
        u = (YO(z) - y) / (YO(z) - HEM(z))
        P, N = haunch(A([z]), A([u]), 'under')
        add('body', 'metal', bolt(P[0, 0], N[0, 0] * np.sign(N[0, 0, 0]), 1.6))
    # a dark shell inside, and floors before and behind the wheel
    coarse = zs[zs < FRONT - 0.10][:: max(2, int(3 * q))]
    for part, us in (('over', lin(0, 8, 13)), ('under', lin(0, 1, 3))):
        add('body', 'gap', lining(mesh(*haunch(coarse, us, part)), 0.012))
    a, b = haunch(zs, A([0.0]), 'over')[0][:, 0], haunch(zs, A([1.0]), 'under')[0][:, 0]
    for k, mat in ((zs > -1.02, 'carbon'), (zs < -1.87, 'carbon')):
        add('body', mat, strip(lerp(a[k][None], b[k][None], lin(0, 1, 4)[:, None, None]), [0, -1.0, 0]))
    # its lines
    line = lambda u, part: haunch(zs[::3], A([u]), part)[0][:, 0]
    ink('body', line(8.0, 'over'), 3, 'crease', edge=True)
    ink('body', line(3.1, 'over'), 2, 'crease', edge=True)
    ink('body', line(1.0, 'under'), 2, 'outline', edge=True)
    front = np.r_[haunch(zs[:1], lin(3.1, 8, 12), 'over')[0][0], haunch(zs[:1], lin(0, 1, 6), 'under')[0][0]]
    ink('body', front, 3, 'outline', edge=True)
    # the light in its rear edge
    p = haunch(zs[-1:], lin(3.1, 8, 24), 'over')[0][0]
    a, b = a[-1], b[-1]
    k = arclen(p) / arclen(p)[-1]
    low = lerp(a, b, k[:, None])
    r = lambda t, d: lerp(p, low, t) + A([0, 0, d])
    back = [0, 0.6, -0.8]
    SKIN.append(strip([p, low], back))
    add('body', 'paint', strip([p, r(0.10, 0)], back))
    add('body', 'gap', strip([r(0.10, 0), r(0.16, 0.014)], back))
    add('body', 'lamp_rear', strip(A([r(0.16, 0.012), r(0.42, 0.006), r(0.70, 0.012)])[:, 1:-2], back))
    add('body', 'gap', strip([r(0.70, 0.014), r(0.78, 0)], [0, 1.0, -0.2]))
    add('body', 'carbon', strip([r(0.78, 0), low], back))
    ink('body', p, 2, 'outline', edge=True)
    ink('body', low, 2, 'outline', edge=True)


def feather(q):
    """the fin: a thin blade, a fillet that grows out of the deck, a rudder line and a light in its rear edge"""
    lin = np.linspace
    along = lambda e, u: np.stack([np.interp(u, lin(0, 1, 200), e[:, i]) for i in (0, 1)], -1)
    thick = lambda u, v: lerp(0.0135, 0.0075, u) * np.minimum(1, 1.75 * np.sqrt(v) * np.exp(-0.9 * v) + 0.18 * v)
    root = lambda v: lerp(FIN0[0], FIN1[0], v[:, None])
    front = lambda z: np.interp(-z, -FIN0[:, 0], FIN0[:, 1])  # height of its front edge

    def fillet(z):
        """radius of the fillet: none where the fin begins, never wider than the tail"""
        return np.minimum.reduce([0 * z + 0.048, 0.55 * W(z), 0.55 * np.maximum(front(z) - deck(0 * z, z), 0) + 0.0005])

    def S(u, v):
        a, b = along(FIN0, u)[:, None], along(FIN1, u)[:, None]
        zy = a + (b - a) * v[None, :, None]
        z, y, t = zy[..., 0], zy[..., 1], thick(u[:, None], v[None])
        z0, y0 = root(v).T
        foot = deck(thick(0, v), z0) + fillet(z0)
        return np.stack([t, y + (foot - y0) * (1 - u[:, None]) ** 3, z], -1)

    v = np.r_[0, 0.004, 0.015, lin(0.04, 1, int(26 * q))]
    P, N = net(S, lin(0, 1, int(26 * q)), v, (0, 1), (0, 1), 1e-3, 1e-3)
    m = mesh(P, N, (1, 0, 0))
    add('wing', 'paint', groove(m, lambda V: V[:, 2] + 0.16 * (V[:, 1] - 0.5) + 2.80, 'wing'))

    def F(v, t):
        z = root(v)[:, 0][:, None]
        x = thick(0, v)[:, None] + fillet(z) * (1 - np.sin(t))
        return np.stack([x, deck(x, z) + fillet(z) * (1 - np.cos(t)) + 0.0005, z + 0 * t], -1)

    K, N = net(F, v, lin(0, np.pi / 2, max(4, rnd(7))), (0, 1), (0, np.pi / 2), 1e-3, 1e-3)
    add('wing', 'paint', mesh(K, N, (0.5, 1, 0)))
    # its rear edge: a line of light, and below it the end of the tail
    e = np.r_[K[-1], P[1:, -1]]
    add('wing', 'lamp_rear', strip([P[:, -1] - A([0.001, 0, 0.002]), (P[:, -1] - A([0, 0, 0.006])) * A([0, 1, 1])], [0, 0, -1.0]))
    add('wing', 'paint', strip([K[-1], K[-1] * A([0, 1, 1])], [0, 0, -1.0]))
    add('wing', 'paint', strip([P[-1], P[-1] * A([0, 1, 1])], [0, 1.0, 0]))
    for line in (P[:, 0], P[-1], e):
        ink('wing', line * A([0, 1, 1]), 3, 'outline', False, edge=True)


# ------------------------------------------------------------------ what turns with the front wheels
def front_corner(q):
    """the wing over the wheel, measured from the hub; two stays that carry it"""
    c = A([WF['x'], WF['y'], WF['z']])
    s = np.linspace(0, 1, int(46 * q))
    b = A([np.interp(s, np.linspace(0, 1, 400), BLADE[:, k]) for k in (0, 1)]).T
    t = unit(np.gradient(b, axis=0))
    n = np.c_[t[:, 1], -t[:, 0]]
    n = n * np.sign(n[len(n) // 3, 1])
    w, h = LEAF(s), np.interp(s, [0, 0.4, 1], [0.014, 0.034, 0.010])
    x = np.linspace(-1, 1, int(18 * q) | 1)
    up = h[:, None] * (1 - np.abs(x) ** 1.7)
    P = np.stack([w[:, None] * x, b[:, 1:2] + n[:, 1:2] * up, b[:, :1] + n[:, :1] * up], -1)
    m = grid(P)
    m = to(m, (0, 1, 0))
    put = lambda mat, k: add('brake_F', mat, move(k, c))
    put('paint', m)
    inner = lining(m, 0.008)
    put('paint2', inner)
    I = inner[0].reshape(P.shape)
    for i, sx in ((0, -1.0), (-1, 1.0)):
        put('paint', strip([P[:, i], I[:, i]], [sx, 0, 0]))
        ink('brake_F', P[::2, i] + c, 2, 'outline', False, edge=True)
    ink('brake_F', P[::2, len(x) // 2] + c, 2, 'crease', False)
    upright('brake_F', c, ARMS['arm_F1']['to'], ARMS['arm_F2']['to'], (-0.030, 0.019, 0.034), ARMS['arm_F4']['to'])
    # each stay leaves the rim beside the upper joint, climbs past the inside of the tyre and bends over to the wing
    for a in (0.62, -0.60):
        i = np.argmin(np.abs(np.arctan2(b[:, 0], b[:, 1]) - a))
        r = [0.150, 0.178, 0.202, 0.243, 0.300, 0.352, np.hypot(*b[i]) - 0.004]
        g = A([0.12, 0.35, 0.62, 0.85, 1, 1, 1]) * a
        p = bspl(
            np.stack([[-0.014, -0.060, -0.105, -0.133, -0.138, -0.124, -0.080], np.cos(g) * r, np.sin(g) * r], 1),
            np.linspace(0, 6, 17),
        )
        put(
            'carbon',
            join(
                *sweep(
                    p,
                    [(k * 0.013, j * 0.0045) for k, j in ((-1, 0), (-0.5, 1), (0.5, 1), (1, 0), (0.5, -1), (-0.5, -1))],
                    (1, 0, 0.3),
                )
            ),
        )
        ink('brake_F', p[::3] + c, 1, 'outline', False)


def upright(node, hub, high, low, reach, rod=None):
    """what carries the wheel: a plate between the two ball joints, an axle (its end, the place of the brake disc, its other end,
    along x), and in front a lever for the track rod"""
    zy = lambda p: (p[2] - hub[2], p[1] - hub[1])
    (z0, y0), (z1, y1) = zy(high), zy(low)
    edge = [
        (z0, y0 + 0.026),
        (z0 + 0.024, y0 + 0.008),
        (0.044, 0.040),
        (0.048, -0.030),
        (z1 + 0.022, y1),
        (z1, y1 - 0.022),
        (z1 - 0.022, y1),
        (-0.040, -0.056),
    ]
    if rod is not None:
        z, y = zy(rod)
        edge += [(z, y - 0.016), (z - 0.014, y), (z, y + 0.016)]
    edge += [(-0.044, 0.030), (z0 - 0.024, y0 + 0.008)]
    p, d, e = reach
    x = high[0] - hub[0]
    add(node, 'carbon', move(prism(edge, 'x', x - 0.006, x + 0.014), hub))
    add(
        node,
        'metal',
        move(
            lathe(
                [
                    (p, 0),
                    (p, 0.034),
                    (max(p + 0.01, x + 0.012), 0.044),
                    (d - 0.019, 0.044),
                    (d - 0.019, 0.066),
                    (d + 0.011, 0.066),
                    (d + 0.011, 0.044),
                    (e, 0.044),
                    (e, 0),
                ],
                24,
            ),
            hub,
        ),
    )


def wishbone(node, spread, thick=1.0):
    """an arm with two legs: eyes on the body, a ball at the hub"""
    P, Q = A(ARMS[node]['at']), A(ARMS[node]['to'])
    k = [(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * np.pi, rnd(12) + 1)[:-1]]
    for sz in (-1, 1):
        root = P + A([0, 0, sz * spread])
        t = np.linspace(0, 1, 5)[:, None]
        w = lerp(0.0165, 0.0095, t) * thick
        leg = lerp(root, Q + A([0, 0, sz * 0.006]), t)
        add(node, 'metal', join(*sweep(leg, np.stack([np.c_[w * a, w * 0.42 * b] for a, b in k], 1))))
        add(
            node,
            'metal',
            move(rot(lathe([(-0.017, 0), (-0.017, 0.012), (0.017, 0.012), (0.017, 0)], 14), (0, 1, 0), math.pi / 2), root),
        )
        if P[2] > 0:  # behind, nobody sees the lines
            ink(node, leg, 1, 'detail', False)
        fork(root)
    ball = [(-0.019 * math.cos(t), 0.019 * math.sin(t)) for t in np.linspace(0, np.pi, 7)]
    add(node, 'metal', move(rot(lathe(ball, 14), (0, 0, 1), math.pi / 2), Q))


def fork(p):
    """the bracket on the body that holds the eye of an arm: two small plates"""
    x, y, z = p
    for dz in (-0.024, 0.020):
        a, b = side(z, y + 0.034) - 0.012, side(z, y - 0.030) - 0.012
        add(
            'body',
            'carbon',
            prism(
                [(a, y + 0.034), (b, y - 0.030), (x + 0.004, y - 0.013), (x + 0.013, y), (x + 0.004, y + 0.013)],
                'z',
                z + dz,
                z + dz + 0.004,
            ),
        )


def rod(node, r):
    """a plain rod from the body to the hub"""
    P, Q = A(ARMS[node]['at']), A(ARMS[node]['to'])
    add(node, 'metal', tube([P, lerp(P, Q, 0.12), lerp(P, Q, 0.88), Q], [r * 0.8, r, r, r * 0.8], 10))
    if P[2] > 0:
        ink(node, [P, lerp(P, Q, 0.5), Q], 1, 'detail', False)


def arms():
    """what moves with the wheels, polished"""
    wishbone('arm_F1', 0.140)
    wishbone('arm_F2', 0.115)
    x, y, z = ARMS['arm_F3']['to']  # the pushrod stands on a bar between the legs
    add('arm_F2', 'metal', tube([(x, y - 0.004, z - 0.030), (x, y - 0.004, z), (x, y - 0.004, z + 0.030)], 0.008, 8))
    rod('arm_F3', 0.0095)
    rod('arm_F4', 0.0085)
    wishbone('arm_R1', 0.150, 1.15)
    wishbone('arm_R2', 0.150, 1.15)
    rod('arm_R3', 0.0165)
    upright('brake_R', A([WR['x'], WR['y'], WR['z']]), ARMS['arm_R1']['to'], ARMS['arm_R2']['to'], (-0.150, -0.044, 0.0))


def wind_disc(hx, w, rr):
    """the inside of a rim: a smooth shallow dish with twelve slits like falling drops"""
    lin = np.linspace

    def place(r):
        """how far out the dish stands at the radius r"""
        t = (r - 0.044) / (rr - 0.055)
        return lerp(hx + 0.010, 0.90 * w - 0.003, t**1.3) + 0.006 * np.sin(np.pi * t)

    r, a = lin(0.044, rr - 0.011, max(7, rnd(12))), lin(0, 2 * np.pi, 12 * max(4, rnd(9)) + 1)
    S = lambda r, a: np.stack([0 * a + place(r)[:, None], r[:, None] * np.cos(a), r[:, None] * np.sin(a)], -1)
    m = mesh(*net(S, r, a, (0.044, rr - 0.011), (-9, 9), 1e-4, 1e-3), (1, 0, 0))
    t = lin(0, 1, 12)
    h = 0.029 * np.sqrt(t * (1 - t)) * (0.35 + 0.75 * t)
    y, z = 0.45 * rr + (0.86 - 0.45) * rr * t, 0.030 * (t - 0.5)
    slit = np.r_[np.c_[y, z + h], np.c_[y, z - h][-2:0:-1]]

    def f(V):
        """distance to the nearest slit: every sector is turned back to the first"""
        g = np.arctan2(V[:, 2], V[:, 1])
        g = g - np.round(g / (np.pi / 6)) * np.pi / 6
        q = np.hypot(V[:, 1], V[:, 2])
        return sdf(np.c_[q * np.cos(g), q * np.sin(g)], slit)

    seg = []
    m = clip(refine(m, f, size=0.008 if shop.FINE > 1 else 0.016), f, seg)
    parts, pens = [('rim', m)], []
    for p, n in chain(seg, 0.012 if shop.FINE > 1 else 0.024):
        b, l = rim(p, n, f, 0.0015, 0.007)
        parts += [('rim', b), ('rim', l)]
        pens.append((p, 1, 'detail'))
    hub, circles = centre(hx)
    return parts + hub, circles + pens


# ------------------------------------------------------------------ small things
def aerofoil(a, b, chord, thick):
    """a strut from a to b that is thin across the wind"""
    return join(*sweep(lerp(A(a, float), A(b, float), np.linspace(0, 1, 5)[:, None]), foil(chord, 14, thick / chord, 0.0)))


def fittings():
    """struts across the slots, the floor with its strakes, a probe on the nose, mirrors, a filler cap"""
    lin = np.linspace
    add('body', 'carbon', aerofoil((0.395, 0.520, -0.84), (0.575, 0.590, -0.84), 0.17, 0.016))
    add('body', 'carbon', aerofoil((0.165, 0.470, -2.12), (0.330, 0.490, -2.12), 0.20, 0.015))
    plate = [(0.300, 1.02), (0.425, 0.70), (0.590, -0.02), (0.634, -0.36), (0.634, -0.52), (0.330, -0.52)]
    add('body', 'carbon', prism(plate, 'y', 0.138, 0.153))
    ink('body', [(x, 0.146, z) for x, z in plate[:4]], 2, 'outline', edge=True)
    for x in (0.36, 0.46, 0.56):
        z = lin(-1.94, -2.50, 9)
        lower = HEM(z) - 0.085 * sstep(-1.94, -2.40, z)
        add('body', 'carbon', prism(np.r_[np.c_[z, HEM(z) + 0.012], np.c_[z, lower][::-1]], 'x', x - 0.003, x + 0.003))
    y = 0.320
    add(
        'body',
        'metal',
        tube([(0, y, 2.36), (0, y, 2.44), (0, y, 2.45), (0, y, 2.60), (0, y, 2.63)], [0.009, 0.009, 0.0048, 0.0036, 0.0020], 10),
        False,
    )
    ink('body', [(0, y, 2.44), (0, y, 2.63)], 2, 'outline', False)
    # mirrors: drops on thin stalks, in front of the doors
    c = A([0.425, 0.640, 0.485])
    t = lin(0, 1, 9)
    pod = [(-0.052, 0.033)] + [(-0.050 + 0.135 * k, 0.036 * math.sqrt(max(0, 1 - k**1.7))) for k in t]
    turn = lambda m: move(rot(m, (0, 1, 0), -math.pi / 2), c)
    add('body', 'paint', turn(lathe(pod, 22)))
    add('body', 'glass', turn(to(lathe([(-0.0525, 0), (-0.0525, 0.033)], 22), (-1, 0, 0))))
    foot = (0.345, deck(A([0.345]), A([0.50]))[0] - 0.006, 0.500)
    stalk = bspl([foot, (0.372, 0.570, 0.497), (0.398, 0.622, 0.490), (0.420, 0.636, 0.487)], lin(0, 3, 9))
    add('body', 'paint', join(*sweep(stalk, [(0.011, 0), (0.004, 0.004), (-0.011, 0), (0.004, -0.004)], (0, 0, 1))))
    ink('body', stalk[::2], 1, 'outline')
    x, z = 0.330, -0.72
    n = relief(deck, A([[x]]), A([[z]]))[1][0, 0]
    p = A([x, deck(A([x]), A([z]))[0], z])
    cap = lathe([(-0.010, 0.036), (0.004, 0.036), (0.006, 0.033), (0.006, 0.025), (0.003, 0.024), (0.003, 0)], 24)
    u = unit(np.cross(n, A([0, 0, 1.0]))[None])[0]
    w = np.cross(n, u)
    f = lambda v: v[:, :1] * n + v[:, 1:2] * u + v[:, 2:] * w
    add('body', 'metal', (f(cap[0]) + p, f(cap[1]), cap[2]), False)


# ------------------------------------------------------------------ inside
def cabin():
    """what one sees through the glass and in the open canopy: a floor, padded sides, a small dash, his seat, a hoop behind his head"""
    lin = np.linspace
    z = lin(1.15, -0.62, 20)
    low = np.maximum(0.150, U(z) + 0.014)
    at = lambda y, d: np.c_[side(z, y) - d, 0 * z + y, z]
    wall = [at(low, 0.05), at(low + 0.05, 0.03), at(0 * z + 0.36, 0.026), np.c_[W(z) - 0.030, C(z) + 0.004, z]]
    add('cabin', 'fabric', strip(wall, [-1.0, 0, 0]))
    add('cabin', 'gap', strip([wall[0] * A([0, 1, 1]), wall[0]], [0, 1.0, 0]))
    x = lin(0, W(-0.62) - 0.035, 12)  # wall between him and the engine
    roof = np.maximum(deck(x, 0 * x - 0.62), np.minimum(canopy(x, 0 * x - 0.62), 0.70)) - 0.022
    add(
        'cabin',
        'fabric',
        strip([np.c_[x, roof, 0 * x - 0.62], np.c_[np.minimum(x, 0.33), 0 * x + 0.15, 0 * x - 0.62]], [0, 0, 1.0]),
    )
    x = lin(-0.29, 0.29, 15)  # a small dash whose ends duck under the skin
    rows = []
    for z, y in ((0.60, 0.470), (0.42, 0.520), (0.375, 0.570), (0.395, 0.604), (0.47, 0.606), (0.60, 0.560)):
        rows.append(
            np.c_[
                x,
                np.minimum(y, np.maximum(deck(x, 0 * x + z), canopy(x, 0 * x + z)) - lerp(0.030, 0.008, (x / 0.29) ** 6)),
                0 * x + z,
            ]
        )
    for a, b, n in zip(rows, rows[1:], ((0, -1, -0.3), (0, -0.6, -1), (0, 0.4, -1), (0, 1, 0), (0, 1, 0.3))):
        add('cabin', 'carbon', strip([a, b], n), False)
    for x, r in ((0, 0.040), (0.085, 0.026), (-0.085, 0.026)):
        d = move(
            rot(lathe([(-0.02, r), (0.004, r), (0.004, r * 0.86), (0.001, r * 0.84), (0.001, 0)], 18), (0, 1, 0), math.pi / 2),
            (x, 0.590, 0.384),
        )
        add('cabin', 'metal', d, False)
    add('cabin', 'fabric', DRIVER.seat(0), False)
    hoop = [(0.30, 0.15, -0.606), (0.29, 0.45, -0.606), (0.235, 0.67, -0.606), (0.13, 0.805, -0.606), (0, 0.842, -0.606)]
    add('cabin', 'metal', tube(bspl(hoop, lin(0, 4, 16)), 0.015, 8))
    DRIVER.sit()


def engine():
    """under the tail of the glass: eight trumpets in two rows, each pair shorter than the last like organ pipes, and two exhausts that leave
    through the slots"""
    lin = np.linspace
    z = lin(-0.635, -1.70, 16)
    w = side(z, 0 * z + 0.42) - 0.014
    add(
        'engine',
        'gap',
        strip([np.c_[w, C(z) - 0.004, z], np.c_[w, 0 * z + 0.42, z], np.c_[0 * z, 0 * z + 0.42, z]], [-0.5, 1.0, 0]),
    )
    add('engine', 'carbon', box((-0.13, 0.41, -1.30), (0.13, 0.52, -0.67)), False)
    cover = prism([(0.055, 0.50), (0.160, 0.485), (0.178, 0.535), (0.150, 0.585), (0.075, 0.592)], 'z', -1.27, -0.68)
    add('engine', 'metal', cover)
    for z in (-0.76, -0.90, -1.04, -1.18):
        add('engine', 'gap', box((0.150, 0.500, z - 0.02), (0.183, 0.530, z + 0.02)))
        pipe = bspl([(0.170, 0.515, z), (0.215, 0.505, z - 0.02), (0.235, 0.465, z - 0.05), (0.225, 0.43, z - 0.12)], lin(0, 3, 9))
        add('engine', 'metal', tube(pipe, 0.017, 8))
        top = canopy(A([0.088]), A([z]))[0] - 0.024
        h = top - 0.56
        k = [
            (0, 0.024),
            (0.35 * h, 0.022),
            (0.75 * h, 0.026),
            (0.92 * h, 0.034),
            (h, 0.040),
            (0.98 * h, 0.036),
            (0.7 * h, 0.020),
            (0.2 * h, 0.017),
            (0.2 * h, 0),
        ]
        m = lathe(k, 15)
        up = lambda v: np.stack([v[:, 2], v[:, 0], v[:, 1]], 1)
        add('engine', 'metal', move((up(m[0]), up(m[1]), m[2]), (0.050, 0.56, z)))
    p = bspl(
        [
            (0.13, 0.405, -1.66),
            (0.215, 0.405, -1.78),
            (0.272, 0.408, -1.95),
            (0.240, 0.415, -2.15),
            (0.200, 0.424, -2.34),
            (0.170, 0.432, -2.50),
        ],
        lin(0, 5, 24),
    )
    d = unit(p[-1:] - p[-2:-1])[0]
    add('body', 'metal', tube(p, 0.026, 14))
    add('body', 'gap', lining(tube(p[-6:], 0.0225, 14)))
    add('body', 'metal', tube([p[-1], p[-1] + d * 0.001], [0.026, 0.0225], 14))
    ink('body', p[8::2] + A([0, 0.026, 0]), 1, 'outline')


def build(q):
    """the order of work: the drop, its glass, its wings, its fin, then everything that is fitted to them"""
    back(q)
    belly(q)
    glasshouse(q)
    rear_wing(q)
    feather(q)
    front_corner(q)
    arms()
    wheel(WF, 'F', 0.045, wind_disc, brake=(-0.034, -0.018))
    wheel(WR, 'R', 0.100, wind_disc)
    fittings()
    cabin()
    engine()


def skins():
    """for the normals: very fine, and apart wherever there is a hard line"""
    lin = np.linspace
    zs = np.r_[NOSE - 0.30 * lin(0, 1, 60)[:-1] ** 2, lin(NOSE - 0.30, TAIL, 900)][::-1]
    X = (W(zs) * tip(zs))[:, None] * lin(0, 1, 160)
    zc = lin(-1.75, 0.70, 500)
    Xc = (R(zc).clip(0.01) + 0.24)[:, None] * lin(0, 1, 150)
    zh = FRONT - (FRONT - REAR) * np.r_[(lin(0, 1, 90) ** 2) * 0.06, lin(0.06, 1, 420)[1:]]
    over = mesh(*haunch(zh, lin(0, 8, 260), 'over'))
    return [
        mesh(*relief(deck, X, zs[:, None])),
        mesh(*relief(canopy, Xc, zc[:, None])),
        mesh(*flank(zs, lin(0, 1, 60))),
        over,
        mesh(*haunch(zh, lin(0, 1, 50), 'under')),
    ]


# ------------------------------------------------------------------ its portraits: the wind that shaped it, drawn round it
def over_it():
    """streamlines in the plane through its middle: they lie close on its back, and calm down with the height"""
    z = np.linspace(5.0, -6.0, 180)
    body = np.where((z < NOSE) & (z > TAIL), np.maximum(deck(0 * z, z), canopy(0 * z, z)), 0.33)
    fin = np.interp(-z, -FIN0[:, 0], FIN0[:, 1], 0, 0)
    top = np.maximum.reduce([body, fin, np.where((z < FRONT) & (z > REAR), YP(z), 0)])
    lines = []
    for d, calm, start, end in (
        (0.09, 5, 4.1, -4.2),
        (0.21, 9, 3.6, -4.9),
        (0.37, 14, 4.4, -4.4),
        (0.58, 20, 3.8, -5.3),
        (0.84, 27, 4.6, -4.7),
    ):
        k = np.exp(-0.5 * (np.arange(-60, 61) / calm) ** 2)
        y = np.convolve(np.pad(top, 60, 'edge'), k / k.sum(), 'valid')
        lines.append(np.c_[z, lerp(0.33, y, math.exp(-0.45 * d)) + d + 0.02][(z < start) & (z > end)])
    return lines


def round_it():
    """streamlines on the ground: they part before the nose, and close again behind the tail"""
    z = np.linspace(5.2, -6.2, 140)
    half = 1.02 * np.exp(-(np.abs((z + 0.05) / 2.35) ** 3.2))
    lines = []
    for x, start, end in ((0.10, 4.9, -5.6), (0.34, 4.3, -4.9), (0.62, 5.1, -5.9), (0.95, 4.5, -5.2), (1.35, 4.0, -5.7)):
        for left in (1, -1):
            lines.append(np.c_[left * np.sqrt(x * x + (half * (1 + 0.10 * x)) ** 2), z][(z < start) & (z > end)])
    return lines


# fmt: off
SHOTS = dict(hero=((3.40, 1.02, -6.45), (-.02, .33, -.90), 45, 1.6, (.72, .62, -2.0), ('axes', 'flow', 'width', 'base'), ('wind',), 0),
             front=((3.15, .96, 6.30), (0, .30, .70), 46, 1.8, (.50, .50, 1.9), ('axes', 'flow', 'base', 'width'), ('wind',), 0),
             side=((13.5, .98, -.42), (0, .58, -.42), 35, 2.0, (.8, .5, 0), (), ('hubs', 'wind', 'numbers', 'overall'), 0),
             tail=((1.95, 1.32, -5.05), (.26, .56, -1.95), 34, 2.0, (.45, .55, -2.6), ('axes', 'flow'), ('wind',), 0),
             open=((3.45, 1.50, 4.45), (.10, .66, .35), 51, 2.2, (.2, .8, -.1), ('axes', 'flow'), (), 90))
SIX = dict(front34=((3.1, .95, 5.3), (.05, .42, .10), 45), chase=((2.5, 1.7, -6.0), (.0, .45, -.65), 48), side=((12, .95, -.28), (0, .52, -.28), 28), front=((0, .85, 9), (0, .48, 0), 17.5), rear=((0, 1.15, -9.5), (0, .48, 0), 17.5), top=((0, 12, -.28), (0, 0, -.28), 27.5))
PAGE = dict(shots=SHOTS, six=SIX, size=dict(nose=2.63, tail=-3.11, width=1.848, height=1.035), stamp=dict(hero=(-.55, -.87, .019), front=(.60, -.86, .019), side=(.66, -.86, .017), open=(.62, -.87, .019)),
            lines=dict(wind=over_it()), flow=round_it, notes=[], glow=(None, 0, 0),
            colours=dict(paint=(.010, .034, .120), paint2=(.82, .75, .60), rim=(.62, .42, .15)), low=130, gap=.40,
            lamps=[((0, .84, -.68), (0, .60, -1.10), .22, 9), ((0, .84, .22), (0, .60, -.25), .22, 5)])      # over the trumpets, and over his hands
# fmt: on
CAR = Car(
    'needle',
    build,
    WF,
    WR,
    DRIVER,
    skins,
    door,
    hinge=(0.46, 0.64, 0.50),
    swing=(0.85, -0.80),
    skin_materials=('paint', 'paint2', 'glass', 'gap'),
    arms=ARMS,
    page=PAGE,
    models=dict(needle=(1.1, 1.75), needle_lo=(0.56, 0.74)),
    sealed=('engine', 'cabin', 'driver', 'driver_head', 'steering', 'glass'),
)
VIEWS.update(
    chase=((2.4, 1.9, -6.0), (0.05, 0.50, -0.55), 50),
    front34=((3.1, 0.95, 5.3), (0.05, 0.45, 0.10), 47),
    side=((12, 0.95, -0.28), (0, 0.55, -0.28), 28.0),
    top=((0, 12, -0.28), (0, 0, -0.28), 27.5),
    front=((0, 0.85, 9), (0, 0.55, 0), 18),
    rear=((0, 1.15, -9.5), (0, 0.55, 0), 18),
    nose=((1.6, 1.05, 3.6), (0.08, 0.38, 1.85), 26),
    glass=((2.2, 1.45, 1.3), (0.10, 0.70, -0.25), 34),
    waist=((3.2, 0.95, 0.4), (0.45, 0.42, -0.30), 34),
    slot=((1.3, 1.9, -3.6), (0.45, 0.45, -1.6), 40),
    arms=((0.95, 0.95, 3.2), (0.45, 0.32, 1.45), 30),
    stern=((1.1, 1.75, -2.5), (0.02, 0.62, -0.95), 34),
    end=((1.2, 1.15, -4.6), (0.12, 0.55, -2.7), 30),
    spat=((3.0, 0.55, -1.5), (0.7, 0.42, -1.5), 34),
    plan=((0.55, 6, -1.75), (0.55, 0, -1.7501), 20),
    low=((3.4, 0.45, -4.6), (0.35, 0.42, -1.7), 34),
)

if __name__ == '__main__':
    main(CAR)
