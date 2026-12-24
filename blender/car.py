"""The first car: a low wedge with a spine down its back, power domes, bolted wide arches, a boat tail and a wing. This file says what is special
about it; the tools, the driver, the checks and the export are in shop.py.

Its skin. Nine lines run from nose to tail on each side (centre, bonnet, valley, the fender peak as a pair, shoulder, flank, belt), each a smooth
function of z made from a few keys, and a B-spline is drawn across the nine. How close the pair at the peak stands decides how crisp the fender
looks. The belt crease is one closed curve round the car: everything above it leans in, everything below tucks under. The cabin is a height over
the plan view, grown out of the body with a soft maximum, so that glass meets paint in a hard line while the boat tail melts into the haunches.

Read it from "numbers" to "build": what the car looks like is in the first, the order of work in the second.
  python car.py --export     and everything else that shop.py lists"""

import math
import numpy as np
from shop import *

# fmt: off
# ------------------------------------------------------------------ numbers: the body
WF = dict(z=1.36, y=.340, x=.860, r=.340, w=.265); WR = dict(z=-1.28, y=.365, x=.870, r=.365, w=.360)
# belt crease, control points from the prow, round the left side, to the middle of the tail
CREASE = [(0, .556, 2.356), (.040, .5565, 2.340), (.25, .560, 2.298), (.50, .563, 2.228), (.73, .565, 2.110), (.890, .566, 1.92), (.965, .568, 1.66), (.985, .576, 1.36), (.965, .593, 1.02),
          (.905, .608, .65), (.858, .618, .28), (.848, .625, -.06), (.882, .637, -.42), (.965, .657, -.80), (1.030, .680, -1.16), (1.035, .700, -1.50),
          (.985, .718, -1.80), (.930, .730, -2.04), (.880, .736, -2.20), (.62, .738, -2.234), (.31, .738, -2.250), (0, .738, -2.255)]
START = [0, .05, .24, .47, .60, .665, .765, .855, .925]                    # x where each line leaves the front edge
LIP = [-2.190, -2.189, -2.184, -2.178, -2.174, -2.173, -2.174, -2.177, -2.180]    # z where each line reaches the ducktail lip
YC = Fn((2.34, .559), (1.90, .632), (1.50, .692), (1.10, .742), (.78, .780), (.2, .80), (-.6, .785), (-1.3, .785), (-1.88, .832), (-2.19, .890))     # centre of the bonnet / rear deck
XV = Fn((2.25, .30), (1.85, .42), (1.36, .50), (.4, .54), (-.4, .57), (-1.28, .58), (-2.13, .52))                                     # valley
YV = Fn((2.28, .560), (1.80, .608), (1.36, .655), (.90, .728), (.4, .785), (-.4, .780), (-1.28, .785), (-2.18, .884))
XP = Fn((2.10, .765), (1.36, .802), (.80, .790), (.10, .762), (-.45, .790), (-1.20, .874), (-2.15, .765))                # fender peak
YP = Fn((2.10, .805), (1.36, .880), (.40, .820), (-.30, .811), (-.76, .888), (-1.24, 1.002), (-1.78, .950), (-2.17, .894))
RP = Fn((2.1, .026), (1.36, .013), (.6, .026), (.1, .045), (-.4, .040), (-1.1, .011), (-1.7, .012), (-2.15, .030))       # half the distance between the peak pair: small = crisp
INX, INY = Fn((2.1, .085), (1.36, .100), (.3, .10), (-1.28, .115), (-2.15, .13)), Fn((2.1, .06), (1.36, .085), (.3, .015), (-.3, .015), (-1.28, .064), (-2.15, .006))
SH, FL = (.42, .20), (.83, .62)                                          # shoulder and flank: share of the way from peak to belt (x, y)
RISE = [None, None, None, .13, .095, .088, .085, .085, None]                # how fast each fender line climbs from the front edge (m)
# under the belt: (share of the way down, how far in, by z). First a sharp bite, then a hollow that comes back out to the sill
UND = [(.0, Fn((2.3, 0), (-2.3, 0))), (.045, Fn((2.34, .060), (2.02, .048), (1.79, .012), (1.5, .016), (1.1, .032), (.2, .044), (-.45, .050), (-.9, .040), (-1.6, .022), (-2.25, .024))),
       (.20, Fn((2.34, .100), (2.02, .072), (1.79, .024), (1.5, .028), (1.1, .046), (.2, .066), (-.45, .074), (-.9, .058), (-1.6, .034), (-2.25, .040))),
       (.48, Fn((2.34, .135), (2.02, .092), (1.79, .040), (1.2, .044), (.8, .060), (.2, .068), (-.45, .074), (-.9, .056), (-1.6, .042), (-2.25, .050))),
       (.76, Fn((2.34, .165), (1.95, .095), (1.70, .050), (1.2, .044), (.8, .060), (.2, .068), (-.45, .072), (-.9, .050), (-1.6, .050), (-2.25, .055))),
       (1., Fn((2.34, .200), (1.95, .105), (1.70, .044), (1.2, .044), (.8, .060), (.2, .068), (-.45, .070), (-.9, .045), (-1.6, .055), (-2.25, .060)))]
COVE = Fn((.75, .440), (.55, .372), (.25, .293), (-.10, .243), (-.55, .222))    # the second line: from the gills, down along the door, to the foot of the scoop, where the blade kicks it up over the haunch
YBOT = Fn((2.34, .125), (1.2, .130), (.2, .135), (-1.0, .135), (-1.35, .26), (-1.70, .462), (-2.0, .470), (-2.25, .474))
# canopy: a height over the plan view. H centreline, R half width where the sides start to fall, M side slope, K softness where it meets the body
H = Fn((.96, .705), (.78, .795), (.38, .967), (-.10, 1.130), (-.34, 1.161), (-1.0, 1.082), (-1.6, .974), (-2.13, .862))
R = Fn((.91, .17), (.47, .388), (.03, .472), (-.26, .492), (-.76, .448), (-1.3, .348), (-2.13, .175))
M = Fn((.86, 1.0), (.08, 1.22), (-.58, 1.36), (-1.3, 1.25), (-2.13, 1.0))
K = lambda z: np.interp(z, [-2.13, -1.08, -.66, -.48, -.36], [.090, .085, .058, .030, 0.]); CROWN, RHO = .15, .060
HEAD = lambda x: -.065-.30*x**2                                           # rear edge of the windscreen
GT = Fn((.10, 1.075), (-.10, 1.056), (-.45, 1.040), (-.80, .996), (-1.06, .950)); GB = Fn((.1, .70), (-.30, .775), (-.60, .834), (-.82, .868), (-.95, .902), (-1.06, .950))   # side glass top / bottom: ends in an upswept corner
# the spine: half width and height on the bonnet; then the scoop, the split window, the ducktail
SW = Fn((2.34, .022), (2.0, .038), (1.45, .068), (.78, .120), (.45, .14)); SHT = Fn((2.34, .006), (2.1, .014), (1.45, .028), (.78, .042), (.45, .048)); WD = lambda z: .007+.30*SHT(z)
_q5 = lambda a, b, x: (lambda t: t*t*t*(10-15*t+6*t*t))(np.clip((x-a)/(b-a), 0, 1)); DOME = lambda x, z: .034*_q5(.50, 1.06, z)*(1-_q5(1.55, 2.30, z))*np.clip(1-((np.abs(x)-(.365-.105*z))/(.158-.036*z))**2, 0, 1)**3     # power domes either side of the spine
# scoop: everything slashes at one angle. Flare outlines in the side view (z, y), from the front foot over the wheel to the rear foot
SLASH = lambda y, z0: z0-.525*(y-.14)                                    # z of a slash that stands at z0 on the sill
OF = [(1.745, .125), (1.785, .27), (1.800, .42), (1.775, .56), (1.685, .705), (1.52, .800), (1.32, .832), (1.10, .816), (.90, .745), (.765, .660), (.695, .606), (.712, .578), (.80, .395), (.87, .255), (.930, .125)]
OR = [(-.470, .125), (-.548, .285), (-.640, .46), (-.728, .628), (-.742, .665), (-.86, .772), (-1.02, .856), (-1.22, .893), (-1.45, .877), (-1.66, .797), (-1.80, .680), (-1.885, .555), (-1.90, .49), (-1.905, .455)]
AR = [(.350, -.240), (.425, -.125), (.476, -.01), (.393, .134), (.304, .281), (.212, .412), (.06, .432), (-.10, .430), (-.245, .405), (-.345, .285), (-.395, .16), (-.405, .095)]     # rear arch, relative to the wheel
FF = Fn((1.82, .945), (1.73, .990), (1.60, 1.011), (1.30, 1.015), (.95, 1.013), (.70, .988)); FR = Fn((-.45, .962), (-.70, 1.002), (-.95, 1.046), (-1.20, 1.062), (-1.60, 1.063), (-1.92, 1.038))      # x of the flares' outer faces
DOOR = rounded([(.640, .170), (.420, .588), (.345, .84), (.30, 1.25), (-.70, 1.25), (-.590, .84), (-.515, .650), (-.265, .170)], .03)
MOUTH = rounded([(-.1, .531), (.440, .531), (.612, .262), (.565, .190), (-.1, .182)], .018); CORNER = rounded([(.675, .262), (.705, .365), (.838, .372), (.852, .25), (.822, .186), (.70, .186)], .016); LAMP = rounded([(.484, .546), (.548, .445), (.826, .437), (.856, .546)], .010)
PANEL = rounded([(-.1, .716), (.790, .714), (.852, .615), (.790, .507), (-.1, .507)], .016); VENT = rounded([(.170, 1.29), (.214, .870), (.352, .955)], .012)
LENS, BARS, TAILBARS = (.738, .4925, .0425), (.545, .584, .623), ((.470, .128, 0), (.588, .146, .012), (.712, .164, .024))     # front: round lens (x, y, r), light bars at x; tail bars: x, height, step forward
ARCH_Y = .362                                                            # the front arch is struck a little above the hub: room for 4 cm of bump
BACK = A([0, 0, -.11])                                                   # cabin and seats were drawn 11 cm further forward
DRIVER = Driver(.30, (.30, .735, .275), (0, .36, -.93), wrist=(.180, .676, .218), grip=((1, 0, 0), (0, .93257, .36100), (0, .36100, -.93257)))
WING = dict(y=1.155, z=-2.315, chord=.230, tip=.150, span=.800, arch=.055, aoa=11)
# fmt: on
# ------------------------------------------------------------------ the skin
_c = bspl(CREASE, np.linspace(0, len(CREASE) - 1, 6000), True, True)
_side = _c[(_c[:, 2] < 2.0) & (_c[:, 2] > -2.205)][::-1]
_s = arclen(_c)
_front = _c[: np.argmax(np.where(_c[:, 2] > 1.0, _c[:, 0], 0))]
_T = np.r_[(_c[1:80] * A([-1, 1, 1]))[::-1], _c, (_c[-80:-1] * A([-1, 1, 1]))[::-1]]
_st = np.r_[-_s[1:80][::-1], _s, 2 * _s[-1] - _s[-80:-1][::-1]]
_D = np.gradient(_T, axis=0)
_D = unit(np.c_[-_D[:, 2], 0 * _st, _D[:, 0]])
_D[:, 0] *= sstep(0, 0.72, np.abs(_T[:, 0]))
_D = unit(_D)  # which way is outwards, seen from above
on = lambda s, T: np.stack([np.interp(s, _st, T[:, k]) for k in range(3)], -1)


def belt(z):
    return np.stack([np.interp(z, _side[:, 2], _side[:, k]) for k in (0, 1)], -1)


def lines(t):
    """the nine control lines, (9, nt, 3); t 0..1 from the front edge to the lip"""
    tau = (np.exp(1.3 * t) - 1) / (math.exp(1.3) - 1)
    out = []
    front = _front
    for i in range(9):
        E = A([np.interp(START[i], front[:, 0], front[:, k]) for k in range(3)])
        z = lerp(E[2], LIP[i], tau)
        d = E[2] - z
        B = belt(z)
        xp, yp, xv, yv, yc = XP(z), YP(z), XV(z), YV(z), YC(z)
        x, y = [
            (0 * z, yc),
            (0.5 * xv, lerp(yc, yv, 0.30)),
            (xv, yv),
            (xp - INX(z), yp - INY(z)),
            (xp - RP(z), yp),
            (xp + RP(z), yp - 0.25 * RP(z)),
            (lerp(xp, B[:, 0], SH[0]), lerp(yp, B[:, 1], SH[1])),
            (lerp(xp, B[:, 0], FL[0]), lerp(yp, B[:, 1], FL[1])),
            (B[:, 0], B[:, 1]),
        ][i]
        if RISE[i]:
            g = 1 - np.exp(-d / RISE[i])
            x = E[0] + (x - E[0]) * (1 - np.exp(-d / 0.22))
            y = E[1] + (y - E[1]) * g
        elif i < 8:
            f = np.exp(-d / 0.25)
            x = x + (E[0] - x[0]) * f
            y = y + (E[1] - y[0]) * f
        out.append(np.stack([x, y, z], -1))
    return A(out)


def top_skin(us, ts, e=4e-4):
    """everything above the belt: across the lines (0 to 8), and along them from the front edge (0) to the lip (1)"""

    def S(u, t):
        P = bspl(lines(t), u, True)
        E = bspl(lines(A([0.0])), u, True)[:, 0]
        f = _front
        d = np.stack([0 * u, np.interp(E[:, 0], f[:, 0], f[:, 1]) - E[:, 1], np.interp(E[:, 0], f[:, 0], f[:, 2]) - E[:, 2]], 1)
        return P + d[:, None] * np.exp(-t / 0.03)[None, :, None]

    return net(S, us, ts, (0, 8), (0, 1), 9 * e, e)


def band_skin(ss, vs, e=1e-3):
    """everything below the belt: along the crease (metres from the prow), and down from it (0 to 5)"""

    def S(s, v):
        p, d = on(s, _T), on(s, _D)
        yl = YBOT(p[:, 2])
        return bspl(A([np.c_[p[:, 0], lerp(p[:, 1], yl, h), p[:, 2]] - d * q(p[:, 2])[:, None] for h, q in UND]), v)

    return net(S, ss, vs, (-np.inf, np.inf), (0, len(UND) - 1), 3 * e, e)


def canopy(x, z):
    x = np.abs(x)
    r = R(z)
    return H(z) - CROWN * x * x - M(z) * RHO * np.logaddexp(0, (x - r) / RHO)


def fuse(m):
    """grow the canopy out of a piece of bare body: hard line at the glass, soft hollow along the boat tail"""
    V, N, F = m
    x, z = V[:, 0], V[:, 2]
    e = 1e-3
    b = canopy(x, z)
    d = V[:, 1] - b
    k = np.maximum(K(z), 1e-4)
    h = np.maximum(1 - np.abs(d) / k, 0)
    V = V.copy()
    V[:, 1] = np.maximum(V[:, 1], b) + h**3 * k / 6
    w = np.where(d > 0, 1 - h * h / 2, h * h / 2)[:, None]
    G = np.c_[-(canopy(x + e, z) - canopy(x - e, z)) / (2 * e), 0 * x + 1, -(canopy(x, z + e) - canopy(x, z - e)) / (2 * e)]
    return V, unit(w * N / np.maximum(np.abs(N[:, 1:2]), 0.02) + (1 - w) * G), F


side = lambda V: (V[:, 0] > np.where(np.abs(V[:, 2]) > 0.72, np.minimum(XP(V[:, 2]) + 0.03, 0.9), 0.55)) | (
    (V[:, 0] > 0.5) & (V[:, 1] < belt(V[:, 2])[:, 1] + 0.002)
)


def dent(y, z):
    a = np.clip((SLASH(y, -0.475) + 0.52 - z) / 0.52, 0, 1)
    yb = belt(z)[..., 1]
    return (
        0.072 * a**2.3 * (3 - 2 * a) * sstep(0.004, 0.045, yb - y) * sstep(0, 0.13, y - COVE(z)) * (z > -1.3)
    )  # the cove deepens into the scoop


def rocker(y, z):
    t = np.clip((COVE(z) - y) / (COVE(z) - YBOT(z)), 0, 1.2)
    return -(UND[4][1](z) - 0.012) * (
        1 - (1 - np.minimum(t, 1)) ** 1.9
    )  # below the second line the skin swells back out to the sill


def upper(us, ts):
    """everything above the belt, bare of its canopy: (points, normals, mesh)"""
    P, N = top_skin(us, ts)
    return P, N, lift(out((P.reshape(-1, 3), N.reshape(-1, 3), quads_by(N))), DOME)


def lower(ss, vs, segs=None):
    """everything below the belt, with the cove and its hard lower line: (points, mesh above that line, mesh below it)"""
    P, N = band_skin(ss, vs)
    N = N if (N * on(ss, _D)[None]).sum() > 0 else -N
    N[0] = unit(N[0] + unit(on(ss, _D) * 0.9 + A([0, 0.45, 0])))
    line = lambda V: np.where((V[:, 2] < 0.92) & (V[:, 2] > -0.95), V[:, 1] - COVE(V[:, 2]), 1.0)
    hi, lo = split(press((P.reshape(-1, 3), N.reshape(-1, 3), quads_by(N)), dent), line, segs)
    return P, hi, press(lo, rocker)


def door(V):
    """below zero on the left door"""
    return np.where((V[:, 0] > 0.45) & (np.abs(V[:, 2]) < 0.9), sdf(V[:, [2, 1]], DOOR), 1.0)


# ------------------------------------------------------------------ what is fitted to it
def scoop():
    """the spine again: roof scoop, split of the rear window, ducktail"""
    lin = np.linspace
    # ---- roof scoop melting into the spine
    zz = lin(-0.074, -2.185, 60)
    g = -0.074 - zz
    hw = 0.030 + 0.120 * np.exp(-((g / 0.46) ** 2))
    ht = 0.013 + 0.042 * np.exp(-((g / 0.42) ** 2))
    path = np.c_[0 * zz, smax(YC(zz), H(zz), np.maximum(K(zz), 1e-4)) - 0.012, zz]
    sc = sweep(
        path,
        np.stack(
            [
                np.stack([a * hw, b * ht + 0.012 * (b > 0)], 1)
                for a, b in ((-1.15, 0), (-1, 0.5), (-0.66, 1), (0.66, 1), (1, 0.5), (1.15, 0))
            ],
            1,
        ),
    )
    add('body', 'paint2', sc[:-2] + sc[-1:], False)
    add('body', 'gap', sc[-2], False)
    [ink('body', np.c_[k * hw, path[:, 1] + j * ht + 0.012, zz][::2], 2, 'crease', edge=True) for k, j in ((0.66, 1), (1, 0.5))]
    ink('body', [(-0.15, 1.125, -0.074), (-0.10, 1.18, -0.074), (0.10, 1.18, -0.074), (0.15, 1.125, -0.074)], 2, 'outline', False)


def tail(BP):
    """lamp bars and pipes in the recessed panel"""
    lin = np.linspace
    # ---- tail: three lamp bars a side, leaning in, each a step out from the last; two hexagon pipes high in the middle
    pz = lambda x, y: BP.reshape(-1, 3)[np.argmin(np.abs(BP[..., 0] - x) + np.abs(BP[..., 1] - y) + 9 * (BP[..., 2] > -1.9)), 2]
    for x, h, st in TAILBARS:
        w, y0, y1, lean = 0.072, 0.6105 - h / 2, 0.6105 + h / 2, 0.17 * h
        q = lambda i, d: rounded(
            [(x - w / 2 + i, y0 + i), (x + w / 2 - i, y0 + i), (x + w / 2 - lean - i, y1 - i), (x - w / 2 - lean + i, y1 - i)],
            0.010,
            2,
        )
        z = max(pz(x - w / 2, 0.61), pz(x, 0.61), pz(x + w / 2, 0.61)) + 0.044 - st
        c = q(0.007, 0)
        cap = lambda p, z: flat(np.c_[p, 0 * p[:, 0] + z], [tuple(range(len(p)))[::-1]])
        add('body', 'gap', prism(q(0, 0), 'z', z + 0.052 + st, z - 0.006))
        m = q(0.018, 0)
        add(
            'body',
            'lamp_rear',
            strip(
                [
                    np.c_[np.r_[c, c[:1]], 0 * np.r_[c, c[:1]][:, 0] + z - 0.006],
                    np.c_[np.r_[m, m[:1]], 0 * np.r_[m, m[:1]][:, 0] + z - 0.017],
                ],
                [0, 0, -1.0],
            ),
        )
        add('body', 'lamp_rear', cap(m, z - 0.017))
        e = np.r_[c, c[:1]]
        ink('body', np.c_[e, 0 * e[:, 0] + z - 0.007], 2, 'outline', edge=True)
    for R0, R1, z0, z1, mat in ((0.084, 0.073, -2.262, -2.12, 'metal'), (0.0725, 0.0715, -2.256, -2.05, 'gap')):
        add('body', mat, hexa(R0, R1, z0, z1, (0.112, 0.612)))
    add(
        'body',
        'gap',
        flat(
            [
                (0.112 + 0.075 * math.cos(math.radians(60 * i)), 0.612 + 0.075 * math.sin(math.radians(60 * i)), -2.10)
                for i in range(6)
            ],
            [tuple(range(6))],
        ),
    )
    t = lin(0, 2 * np.pi, 7)
    [ink('body', np.c_[0.112 + r * np.cos(t), 0.612 + r * np.sin(t), 0 * t - 2.263], 2, 'outline') for r in (0.084, 0.073)]


def underbody(BP, ss, arch):
    """floor, splitter, sills, diffuser, and the struts that tie the diffuser to the bumper"""
    lin = np.linspace
    # ---- carbon: floor, splitter, sills, diffuser, strakes
    bot = BP[-1]
    d = on(ss, _D)
    add('body', 'gap', clip(strip([bot, bot - d * 0.05], [0, -1.0, 0]), arch))
    f = ss < np.interp(-1.785, -_c[:, 2], _s)
    e = bot[f] + d[f] * 0.058
    e[:, 1] = 0.1275
    i2 = bot[f] - d[f] * 0.30
    i2[:, 1] = 0.1275
    lo = A([0, -0.016, 0])
    add('body', 'carbon', [strip([i2, e], [0, 1.0, 0]), strip([e, e + lo], d[f]), strip([e + lo, i2 + lo], [0, -1.0, 0])])
    ink('body', e[::3], 2, 'outline')
    for fl in (
        [(0, 2.05), (0.60, 1.95), (0.537, 1.80), (0.537, 0.90), (0, 0.90)],
        [(0, 0.90), (0.80, 0.885), (0.80, -0.75), (0, -0.75)],
        [(0, -0.75), (0.62, -0.90), (0.62, -1.55), (0, -1.55)],
    ):
        add('body', 'gap', flat([(x, 0.115 if z < 1.9 else 0.133, z) for x, z in fl], [tuple(range(len(fl)))]))
    add(
        'body',
        'gap',
        flat(
            [
                (0, 0.476, -1.60),
                (0.90, 0.476, -1.68),
                (0.845, 0.478, -2.02),
                (0.79, 0.480, -2.128),
                (0.50, 0.480, -2.166),
                (0, 0.480, -2.182),
            ],
            [(0, 1, 2, 3, 4, 5)],
        ),
    )
    zz = lin(0.905, -0.475, 30)
    b = belt(zz)
    add(
        'body',
        'carbon',
        sweep(
            np.c_[b[:, 0] + 0.004, 0 * zz + 0.112, zz],
            [(0.012, -0.016), (-0.13, -0.016), (-0.13, 0.05), (-0.018, 0.034), (0.012, 0.006)],
        ),
    )
    ink('body', np.c_[b[:, 0] + 0.016, 0 * zz + 0.118, zz][::2], 2, 'outline')
    dz = lin(-1.49, -2.164, 16)
    dy = 0.112 + 0.374 * ((-1.49 - dz) / 0.674) ** 1.45
    dw = lerp(0.52, 0.577, (-1.49 - dz) / 0.674)
    add('body', 'carbon', strip([np.c_[k * dw, dy, dz] for k in lin(0, 1, 4)], [0, -0.9, -0.4]))
    add(
        'body', 'carbon', prism(rounded([(-1.50, 0.100), (-2.02, 0.108), (-2.170, 0.484), (-1.50, 0.484)], 0.02), 'x', 0.572, 0.581)
    )
    fin = np.r_[
        np.c_[dz, dy + 0.003],
        bspl(
            [(-2.215, 0.44, 0), (-2.238, 0.31, 0), (-2.215, 0.205, 0), (-2.08, 0.135, 0), (-1.85, 0.100, 0), (-1.55, 0.092, 0)],
            lin(0, 5, 14),
        )[:, :2],
    ]
    for k in (0, 0.215, 0.43):
        add('body', 'carbon', prism(fin, 'x', k - 0.004, k + 0.004), k > 0)
        ink('body', np.c_[0 * fin[16:, 0] + k, fin[16:, 1], fin[16:, 0]], 1, 'detail', k > 0)
    # struts: a blade grows out of the bumper corner, lands on the side of the diffuser; bolted feet; a crash beam and dark walls behind
    st = bspl(
        [(0.834, 0.478, -2.080), (0.822, 0.38, -2.075), (0.790, 0.235, -2.055), (0.705, 0.152, -2.030), (0.574, 0.138, -2.010)],
        lin(0, 4, 20),
    )
    hw = lin(0.036, 0.029, 20)
    add(
        'body',
        'carbon',
        sweep(
            st,
            np.stack([np.stack([a * 0.0045 + 0 * hw, b * hw], 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1),
            (0, 0, 1),
        ),
    )
    ink('body', st, 2, 'outline')
    add(
        'body',
        'carbon',
        [
            box((0.786, 0.466, -2.128), (0.858, 0.4775, -2.032)),
            box((0.579, 0.112, -2.056), (0.589, 0.168, -1.962)),
            box((0.570, 0.412, -2.090), (0.846, 0.4785, -2.040)),
        ],
    )
    add(
        'body',
        'metal',
        [bolt((x, 0.466, z), (0, -1, 0), 1.2) for x, z in ((0.800, -2.114), (0.800, -2.046), (0.846, -2.114), (0.846, -2.046))]
        + [bolt((0.589, y, z), (1, 0, 0), 1.2) for y, z in ((0.156, -1.976), (0.124, -1.976), (0.156, -2.043), (0.124, -2.043))],
    )
    add(
        'body',
        'gap',
        strip([[(0.570, 0.110, -1.665), (0.664, 0.110, -1.665)], [(0.570, 0.482, -1.665), (0.664, 0.482, -1.665)]], [0, 0, -1.0]),
    )
    add(
        'body',
        'gap',
        strip([[(0.664, 0.110, -1.50), (0.664, 0.110, -1.70)], [(0.664, 0.60, -1.50), (0.664, 0.482, -1.70)]], [1.0, 0, 0]),
    )


def flares(q, xs, roof, of, af, og, ar):
    """the bolted wide arches with their wells"""
    crest = ([0, 0.15, 0.35, 0.62, 0.72, 0.80, 1], [0.42, 0.46, 0.5, 0.40, 0.12, 0.07, 0.10])
    edge, n, a, l = flare(of, af, FF, crest, ([0, 0.66, 0.74, 1], [0, 0, 1, 1]), (WF['z'], WF['y']), xs, q, 0.012)
    l2 = l + unit(l - A([WF['z'], ARCH_Y])) * 0.018
    rows = [edge]
    for x in (edge[:, 0] - 0.004, 0.93, 0.84, 0.76, 0.68, 0.60, 0.535):  # inwards, ducking under the fender where it comes down
        xx = 0 * a + x
        y = np.minimum(l2[:, 1], A([roof(u, v) for u, v in zip(xx, l2[:, 0])]) - 0.016) if xx[0] < 0.8 else l2[:, 1]
        rows.append(np.c_[xx, y, l2[:, 0]])
    well(rows, n)
    crest = ([0, 0.26, 0.36, 0.55, 0.85, 1], [0.07, 0.07, 0.22, 0.45, 0.40, 0.2])
    edge, n, a, l = flare(og, ar, FR, crest, ([0, 0.24, 0.36, 0.86, 0.95, 1], [1, 1, 0, 0, 1, 1]), (WR['z'], WR['y']), xs, q, 0.030)
    well([edge, np.c_[0 * a + WR['x'] - WR['w'] / 2 - 0.03, l[:, 1], l[:, 0]]], n, a <= 0.80)


def well(rows, n, on=slice(None)):
    """the inside of a wheel arch: rows of points from its lip inwards, then a wall down to the floor"""
    add('body', 'gap', strip(A(rows)[:, on], n[on]))
    e = rows[-1]
    add('body', 'gap', strip([e, np.c_[e[:, 0], 0 * e[:, 0] + 0.112, e[:, 2]]], [1.0, 0, 0]))


def face_parts(fz, back):
    """the lattice in the mouth, the round lamps and the light bars. fz(x, y): z of the outer skin; back(x): z of the floor of the lamp recess"""
    lin = np.linspace
    bars = []
    for sx in (-1, 1):
        for k in range(-9, 12):  # a lattice of thin blades across the mouth
            x = k * 0.105
            q = A([(x - sx * 0.36, 0.0), (x - sx * 0.36 + 0.012, 0.0), (x + sx * 0.36 + 0.012, 0.72), (x + sx * 0.36, 0.72)])
            t = lin(0, 1, 26)[:, None]
            l, r = lerp(q[0], q[3], t), lerp(q[1], q[2], t)
            z = A([fz(abs(u), 0.36) for u in l[:, 0]]) - 0.050 - 0.18 * (0.55 - l[:, 1]) - 0.004 * sx
            bars.append(strip([np.c_[l, z], np.c_[r, z]], [0, 0, 1.0]))
    for m in bars:
        m = clip(clip(m, lambda V: V[:, 0] + 1e-6), lambda V: -sdf(V[:, :2], MOUTH))
        add('body', 'carbon', m)
    # the lamp: its place is computed so that ring and glass stay 6 mm inside the outer skin all round; the barrel runs back into the wall of the recess
    x, y, r = LENS
    t = math.radians(24)
    th = lin(0, 2 * np.pi, 25)[:-1]
    z = min(
        [
            fz(x + 1.1 * r * math.cos(a) * math.cos(t) + 0.016 * math.sin(t), y + 1.1 * r * math.sin(a))
            - 0.006
            + 1.1 * r * math.cos(a) * math.sin(t)
            - 0.016 * math.cos(t)
            for a in th
        ]
        + [fz(x, y) - 0.026]
    )
    tilt = lambda m: move(rot(rot(m, (0, 1, 0), -math.pi / 2), (0, 1, 0), t), (x, y, z))
    for mat, m in (
        (
            'metal',
            to(
                lathe([(-0.085, r * 1.02), (0.004, r * 1.03), (0.009, r * 1.10), (0.016, r * 1.08), (0.013, r * 0.97)], 32),
                (1, 0, 0),
            ),
        ),
        ('lamp_front', to(lathe([(-0.022, 0), (-0.022, r * 0.40), (-0.010, r * 0.80), (0.003, r * 1.035)], 28), (1, 0, 0))),
        ('gap', to(lathe([(-0.010, 0), (-0.012, r * 0.30), (-0.026, r * 0.34)], 20), (1, 0, 0))),
        ('glass', to(lathe([(0.010 * (1 - (j / 4) ** 2) + 0.009, r * 1.09 * j / 4) for j in range(5)], 28), (1, 0, 0))),
    ):
        m = tilt(m)
        add('body', mat, m)
        INSIDE.append(('headlamp ' + mat, m))
    c = tilt((np.c_[0 * th + 0.017, r * np.cos(th), r * np.sin(th)], np.zeros((24, 3)), np.zeros((0, 3), int)))[0]
    ink('body', c[list(range(24)) + [0]], 2, 'outline')
    for x in BARS:  # three short slanted light bars, parallel to the grille's edge, standing on the wall of the recess
        q = [(x + 0.034, 0.456), (x + 0.056, 0.456), (x + 0.010, 0.536), (x - 0.012, 0.536)]
        z = min(fz(a, b) for a, b in q) - 0.012
        f = [(a, b, z) for a, b in q]
        m1 = [(a, b, z - 0.005) for a, b in q]
        k = [(a, b, back(a) - 0.004) for a, b in q]
        box5 = [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        m = flat(f + m1, box5)
        add('body', 'lamp_front!', m)
        INSIDE.append(('light bar', m))
        add('body', 'gap', flat(m1 + k, box5[1:]))
        e = np.r_[A(f), A(f[:1])]
        ink('body', e, 1, 'detail', edge=True)


def wing():
    """one thin blade on two swan necks, with small end plates"""
    W = WING
    a = -math.radians(W['aoa'])
    Q = A([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
    X = W['span']
    ch = lambda k: lerp(W['chord'], W['tip'], (k / X) ** 1.6)
    y0 = lambda k: W['y'] - W['arch'] * (k / X) ** 2
    z0 = lambda k: W['z'] - 0.018 * (k / X) ** 2
    xs = np.r_[np.linspace(0, 0.7, 8), 0.745, 0.78, X]

    def sec(k):
        f = foil(ch(k)) @ Q
        return np.r_[f, f[:1]]

    G = np.stack([np.c_[0 * sec(k)[:, 0] + k, y0(k) + sec(k)[:, 1], z0(k) + sec(k)[:, 0]] for k in xs])
    add('wing', 'carbon', solid([grid(G)]))
    e = rounded(
        [
            (z0(X) + u, y0(X) + v)
            for u, v in (
                (0.066, 0.034),
                (-0.090, 0.034),
                (-0.090, 0.010),
                (-0.108, 0.010),
                (-0.140, -0.080),
                (0.034, -0.080),
                (0.108, -0.016),
            )
        ],
        0.010,
        3,
    )  # end plate: rear edge at the ducktail's angle, with a notch
    add('wing', 'carbon', prism(e, 'x', X - 0.003, X + 0.004))
    ink('wing', np.c_[0 * e[:, 0] + X + 0.004, e[:, 1], e[:, 0]][list(range(len(e))) + [0]], 2, 'outline', edge=True)
    [ink('wing', G[:, i], 3, 'outline', edge=True) for i in (0, 14)]
    p = bspl(
        [
            (0.170, 0.840, -2.070),
            (0.170, 0.955, -2.102),
            (0.170, 1.085, -2.142),
            (0.170, 1.166, -2.182),
            (0.170, 1.192, -2.238),
            (0.170, 1.138, -2.292),
        ],
        np.linspace(0, 5, 34),
    )
    hw = np.interp(np.linspace(0, 1, 34), [0, 0.55, 1], [0.030, 0.016, 0.013])
    add(
        'wing',
        'carbon',
        sweep(
            p, np.stack([np.stack([a * 0.0045 + 0 * hw, b * hw], 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1), (0, 0, 1)
        ),
    )
    ink('wing', p[::2] + A([0.005, 0, 0]), 2, 'outline')


def cabin():
    """seen through dark glass: big shapes. The helmet and the hands on the wheel matter in the garage"""
    lin = np.linspace

    def put(mat, m, both=True):
        add('cabin', mat, move(m, BACK), both)

    roof = lambda x, z: canopy(x, z + BACK[2])
    put('gap', strip([[(-0.68, 0.21, 0.98), (-0.68, 0.21, -0.54)], [(0.68, 0.21, 0.98), (0.68, 0.21, -0.54)]], [0, 1.0, 0]), False)
    for a, b in ((0.95, 0.58), (-0.42, -0.54)):
        put('fabric', strip([[(0.66, 0.21, a), (0.65, 0.21, b)], [(0.67, 0.79, a), (0.66, 0.79, b)]], [-1.0, 0.1, 0]))
    x = lin(0, 0.70, 12)
    put('fabric', strip([np.c_[x, roof(x, 0 * x - 0.53) - 0.018, 0 * x - 0.53], np.c_[x, 0 * x + 0.2, 0 * x - 0.50]], [0, 0, 1.0]))
    dash = [(0.98, 0.690), (0.60, 0.772), (0.475, 0.768), (0.43, 0.725), (0.50, 0.675), (0.62, 0.640), (0.98, 0.600)]
    put('fabric', prism(dash, 'x', -0.69, 0.69), False)
    # the spine goes on inside the screen
    z = np.r_[0.93, lin(0.86, 0.06, 13), -0.02]
    yz = roof(0 * z, z) - 0.026
    yz[0], yz[-1] = 0.69, yz[-1] + 0.0205
    bar = [(-0.024, -0.012), (0.024, -0.012), (0.024, 0.004), (-0.024, 0.004)]
    [put('paint2', m, False) for m in sweep(np.c_[0 * z, yz, z], bar)]
    for x in (-0.30, 0.30):
        add('cabin', 'fabric', DRIVER.seat(x), False)
    # cage
    bar = lambda p, n: tube(bspl(p, lin(0, len(p) - 1, n)), 0.017, 7)
    hoop = [
        (0.65, 0.25, -0.43),
        (0.65, 0.60, -0.44),
        (0.63, 0.83, -0.44),
        (0.47, 1.045, -0.44),
        (0.25, 1.105, -0.44),
        (0, 1.108, -0.44),
    ]
    put('metal', bar(hoop, 18))
    put('metal', bar([(0.30, 1.098, -0.44), (0.20, 1.116, -0.36), (0.09, 1.117, -0.20), (0.020, 1.099, 0.0)], 12))
    put('metal', bar([(0.45, 1.035, -0.44), (0.43, 0.955, -0.70), (0.415, 0.845, -1.02), (0.40, 0.765, -1.15)], 10))
    put('metal', bar([(0.650, 0.43, -0.43), (0.652, 0.40, 0.0), (0.645, 0.37, 0.47)], 8))
    put('metal', tube([(-0.63, 0.40, -0.45), (0.40, 1.06, -0.45)], 0.015, 7), False)
    DRIVER.sit()


def engine():
    """under the split window: a block, eight intake trumpets, two turbos with their pipes, a brace"""
    lin = np.linspace
    one = lambda n, mat, m: add(n, mat, m, False)
    one(
        'engine',
        'gap',
        strip([[(-0.46, 0.47, -0.65), (-0.46, 0.47, -2.05)], [(0.46, 0.47, -0.65), (0.46, 0.47, -2.05)]], [0, 1.0, 0]),
    )
    add(
        'engine',
        'gap',
        strip([[(0.47, 0.47, -0.65), (0.44, 0.47, -2.05)], [(0.47, 0.80, -0.65), (0.42, 0.79, -2.05)]], [-1.0, 0, 0]),
    )
    one('engine', 'carbon', box((-0.20, 0.462, -1.30), (0.20, 0.66, -0.66)))
    add('engine', 'metal', move(rot(box((-0.075, -0.035, -0.31), (0.075, 0.035, 0.31)), (0, 0, 1), -0.45), (0.165, 0.70, -0.98)))
    add('engine', 'metal', tube(bspl([(0.16, 0.60, -1.22), (0.24, 0.62, -1.30), (0.27, 0.68, -1.40)], lin(0, 2, 7)), 0.026, 8))
    for z in (-0.76, -0.90, -1.04, -1.18):
        m = lathe(
            [
                (-0.035, 0.026),
                (0, 0.026),
                (0.075, 0.028),
                (0.105, 0.036),
                (0.118, 0.050),
                (0.114, 0.046),
                (0.095, 0.030),
                (0.02, 0.022),
                (0.02, 0),
            ],
            12,
        )
        add(
            'engine',
            'metal',
            move(
                (np.stack([m[0][:, 2], m[0][:, 0], m[0][:, 1]], 1), np.stack([m[1][:, 2], m[1][:, 0], m[1][:, 1]], 1), m[2]),
                (0.066, 0.715, z),
            ),
        )
    t = lin(0, 2 * np.pi, 15)
    add(
        'engine',
        'metal',
        [
            tube(np.c_[0 * t + 0.27, 0.70 + 0.062 * np.sin(t), -1.47 + 0.062 * np.cos(t)], 0.040, 8),
            tube([(0.27, 0.70, -1.47), (0.20, 0.70, -1.47), (0.185, 0.70, -1.47)], [0.030, 0.038, 0.046], 10),
            tube(
                bspl([(0.27, 0.70, -1.53), (0.27, 0.69, -1.68), (0.20, 0.64, -1.85), (0.115, 0.612, -2.0)], lin(0, 3, 10)), 0.034, 8
            ),
        ],
    )
    add('engine', 'metal', tube([(0.478, 0.79, -0.66), (0, 0.905, -1.33)], 0.012, 7))
    add('engine', 'metal', tube([(0.448, 0.785, -1.86), (0, 0.905, -1.33)], 0.012, 7))


def build(q):
    """the order of work: skins, look-ups, cuts from the top down, then everything that is bolted on. q: density of the skins"""
    lin = np.linspace
    us = np.unique(np.r_[lin(0, 3.7, int(24 * q) + 1), lin(3.7, 5.5, int(14 * q) + 1), lin(5.5, 8, int(13 * q) + 1), 7.9])
    ts = np.unique(np.r_[lin(0, 0.1, int(18 * q) + 1), lin(0.1, 1, int(92 * q) + 1)])
    P, N, top = upper(us, ts)
    f = _front
    s1 = np.interp(P[:, 0, 0], f[:, 0], _s[: len(f)])
    s2 = np.interp(-P[-1, 1:, 2], -_c[:, 2], _s)
    s3 = lin(s2[-1], _s[-1], int(16 * q) + 2)[1:]
    ss = np.r_[s1, s2, s3]
    vs = np.interp(lin(0, 11, int(11 * q) + 1), np.arange(12), [0, 0.02, 0.09, 0.25, 0.5, 0.85, 1.3, 1.9, 2.6, 3.4, 4.2, 5])
    seg = []
    BP, hi, lo = lower(ss, vs, seg)
    band = join(hi, lo)
    [
        ink('body', p[(p[:, 2] < 0.72) & (p[:, 2] > -0.48)][::2], 2, 'crease', edge=True)
        for p, n in chain(seg, 0.03)
        if ((p[:, 2] < 0.72) & (p[:, 2] > -0.48)).sum() > 4
    ]
    ink('body', on(np.arange(0, _s[-1], 0.045), _T), 3, 'crease', edge=True)
    ink('body', P[::2, -1], 3, 'crease', edge=True)
    # x of the skin at a point (z, y) of the side view
    dp, dn = top_skin(lin(4.6, 8, 60), lin(0, 1, 300))
    db, _ = band_skin(lin(np.interp(0.50, P[:, 0, 0], s1), s2[-1], 340), lin(0, 5, 50))
    zs = lin(-2.05, 1.92, 400)
    ys = lin(0.10, 1.0, 240)
    X = np.zeros((400, 240))
    cols = [(dp[k, ::-1, 2], dp[k, ::-1, 0], dp[k, ::-1, 1]) for k in range(60)] + [
        (db[k, ::-1, 2], db[k, ::-1, 0], db[k, ::-1, 1]) for k in range(1, 50)
    ]
    CX = A([np.interp(zs, a, b) for a, b, c in cols])
    CY = A([np.interp(zs, a, c) for a, b, c in cols])
    zm = A([c[0][-1] for c in cols])
    for i in range(400):
        j = np.flatnonzero(zm >= zs[i] - 1e-6)[::-1]
        X[i] = np.interp(ys, CY[j, i], CX[j, i])

    def xs(p):
        a = np.clip((p[:, 0] - zs[0]) / (zs[1] - zs[0]), 0, 398.999)
        b = np.clip((p[:, 1] - ys[0]) / (ys[1] - ys[0]), 0, 238.999)
        i, j = a.astype(int), b.astype(int)
        a, b = a - i, b - j
        return (1 - a) * ((1 - b) * X[i, j] + b * X[i, j + 1]) + a * ((1 - b) * X[i + 1, j] + b * X[i + 1, j + 1])

    d0, _ = top_skin(lin(0, 8, 90), lin(0, 1, 260))
    zr = -d0[45, :, 2]

    def roof(x, z):
        j = np.interp(-z, zr, np.arange(260))
        i = int(min(j, 258))
        return lerp(np.interp(x, d0[:, i, 0], d0[:, i, 1]), np.interp(x, d0[:, i + 1, 0], d0[:, i + 1, 1]), j - i) + float(
            DOME(A([x]), A([z]))[0]
        )  # height of the outer skin over (x, z)

    # fields in the side view
    of, og = curve(OF), curve(OR)
    t = np.radians(lin(0, 180, 60))
    leg = A([(0.335, 0.118), (0.356, 0.20), (0.371, 0.28)])
    af = np.r_[leg, np.stack([0.376 * np.cos(t), ARCH_Y + 0.376 * np.sin(t)], 1), leg[::-1] * A([-1, 1])] + A([WF['z'], 0])
    ar = curve(AR) + A([WR['z'], WR['y']])
    foot = lambda c: np.r_[c[::6], [[c[-1, 0], c[-1, 1]], [c[-1, 0], -0.3], [c[0, 0], -0.3]]]
    pof, pog, par = foot(of), foot(og), foot(ar)
    paf = np.r_[af[::3], [[af[-1, 0], -0.3], [af[0, 0], -0.3]]]
    zy = lambda V: V[:, [2, 1]]
    arch = lambda V: np.where(side(V), np.minimum(sdf(zy(V), paf) - 0.022, sdf(zy(V), par) - 0.018), 1.0)
    under_flare = lambda V: np.where(
        side(V), np.minimum(sdf(zy(V), pof) - np.interp(V[:, 2], [1.60, 1.74], [0.006, 0.001]), sdf(zy(V), pog) - 0.006), 1.0
    )

    def panels(m):
        """arches out, dark under the flares, then the door is parted from the body"""
        m, d = split(refine(clip(m, arch), door), under_flare)
        add('body', 'gap', sink(d, 0.007))
        doorway(m, door)

    SKIN.append(fuse(top))
    SKIN.append(band)

    # ---- the upper skin: spine, canopy, glass
    far = lambda V, g: np.where(V[:, 2] > 0.40, g, 1.0)
    f1 = lambda V: far(V, V[:, 0] - SW(V[:, 2]))
    f2 = lambda V: far(V, V[:, 0] - SW(V[:, 2]) - WD(V[:, 2]))
    body = lambda V: V[:, 1] - canopy(V[:, 0], V[:, 2])
    rest, inn = split(top, f2)
    wal, pla = split(inn, f1)
    pla = lift(pla, lambda x, z: SHT(z) + 0.005 * (1 - (x / SW(z)) ** 2))
    wal = lift(wal, lambda x, z: SHT(z) * (1 - (x - SW(z)) / WD(z)))
    zz = lin(2.335, 0.66, 40)
    yb = lambda x: np.interp(-zz, -P[np.argmin(np.abs(P[:, 60, 0] - 0.1)), :, 2], P[np.argmin(np.abs(P[:, 60, 0] - 0.1)), :, 1])
    for p in (pla, wal):
        add('body', 'paint2', clip(clip(p, body), lambda V: V[:, 2] - 0.50))
    seg = []
    can = [clip(p, neg(body)) for p in (rest, pla, wal)]
    clip(rest, body, seg)
    rest = fuse(clip(rest, body))
    for k in chain(seg, 0.04):
        ink('body', k[0][k[0][:, 2] > -0.95] if (k[0][:, 2] > -0.95).sum() > 3 else k[0], 2, 'outline')
    for w, k in ((SW(zz), SHT(zz)), (SW(zz) + WD(zz), 0 * zz)):
        ink('body', np.c_[w, yb(0) + k, zz], 2, 'crease', edge=True)
    fg = lambda V: np.maximum(
        V[:, 2] - HEAD(V[:, 0]), np.minimum(np.minimum(GT(V[:, 2]) - V[:, 1], V[:, 1] - GB(V[:, 2])), V[:, 0] - R(V[:, 2]) + 0.03)
    )
    fb = lambda V: np.minimum.reduce(
        [V[:, 0] - 0.040, R(V[:, 2]) - 0.040 - V[:, 0], V[:, 2] + 1.57 - 0.35 * V[:, 0], -0.71 - V[:, 2] - 0.35 * V[:, 0]]
    )

    for c in can:
        c, seal = split(c, lambda V: np.where(V[:, 2] < -0.5, 1.0, canopy(V[:, 0], V[:, 2]) - V[:, 1] - 0.010))
        shared(fuse(seal), door)
        c = fuse(c)
        s1_, s2_ = [], []
        g, c = split(c, fg, s1_)
        b, c = split(c, fb, s2_)
        add('body', 'paint', c)
        for p, n in chain(s1_, 0.04) + chain(s2_, 0.04):
            ink('body', p, 2, 'outline')
        glaze(g, fg, door)
        glaze(b, fb, door)

    # ---- the bonnet: two slashes, shut lines that run to the prow, the edge of the engine cover
    xz = lambda V: V[:, [0, 2]]
    rest, _ = hole(rest, lambda V: np.where(V[:, 1] > 0.5, sdf(xz(V), VENT), 1.0), depth=0.035, back='gap', w=2)
    for z in (0.965, 1.055):
        t = lin(0, 1, 6)
        x0, x1 = np.interp(z, [0.870, 1.29], [0.214, 0.170]) + 0.006, np.interp(z, [0.955, 1.29], [0.352, 0.170]) - 0.012
        x = lerp(x0, x1, t)
        zl = z + 0.25 * (x - x0)
        iv = np.argmin(np.abs(P[:, 60, 0] - 0.22))
        j = lambda x, z: np.interp(z, P[iv, ::-1, 2], P[iv, ::-1, 1]) + DOME(x, z)
        add('body', 'paint', strip([np.c_[x, j(x, zl) - 0.030, zl + 0.045], np.c_[x, j(x, zl) - 0.004, zl]], [[0, 0.9, 0.45]]))
    XB = Fn((0.50, 0.470), (1.1, 0.432), (1.6, 0.372), (2.25, 0.285))
    XR = Fn((-1.06, 0.60), (-1.35, 0.555), (-1.8, 0.47), (-2.18, 0.43))
    rest = groove(rest, lambda V: np.where((V[:, 2] > 0.46) & (V[:, 2] < 2.275) & (V[:, 0] < 0.6), V[:, 0] - XB(V[:, 2]), 1.0))
    rest = groove(rest, lambda V: np.where((V[:, 2] < -1.06) & (V[:, 0] < 0.7), V[:, 0] - XR(V[:, 2]), 1.0))
    panels(rest)

    # ---- under the belt: mouth, intakes, lamps, tail panel, gills, door
    front = lambda poly: lambda V: np.where(V[:, 2] > 1.6, sdf(V[:, :2], poly), 1.0)
    band, _ = hole(band, front(MOUTH), depth=0.12, back='gap', along=lambda e: e - A([0, 0, 0.12]), w=3)
    band, _ = hole(
        band,
        front(CORNER),
        depth=0.09,
        back='gap',
        along=lambda e: np.c_[e[:, :2], np.minimum(e[:, 2] - 0.004, np.maximum(e[:, 2] - 0.09, 1.768))],
    )
    bf, _ = band_skin(lin(0, np.interp(0.93, _front[:, 0], _s[: len(_front)]), 420), lin(0, 5, 90))
    bf = bf.reshape(-1, 3)
    fz = lambda x, y: bf[np.argmin(np.abs(bf[:, 0] - x) + np.abs(bf[:, 1] - y)), 2]  # z of the outer skin seen from the front
    za, zb = fz(0.484, 0.49) - 0.052, fz(0.856, 0.49) - 0.032
    bk = lambda x: lerp(za, zb, (x - 0.484) / 0.372)
    band, _ = hole(
        band,
        front(LAMP),
        depth=0.055,
        back='gap',
        along=lambda e: np.c_[e[:, :2], np.minimum(e[:, 2] - 0.004, bk(e[:, 0]))],
        step=0.02,
        w=3,
    )
    face_parts(fz, bk)
    band, _ = hole(
        band,
        lambda V: np.where(V[:, 2] < -1.9, sdf(V[:, :2], PANEL), 1.0),
        depth=0.05,
        wall='carbon',
        back='carbon',
        along=lambda e: e + A([0, 0, 0.05]),
        w=3,
    )
    tr = lambda y: 0.930 - 0.48 * (y - 0.125)
    gill = lambda V: np.where(
        V[:, 0] > 0.5,
        np.maximum.reduce(
            [tr(V[:, 1]) - 0.205 - V[:, 2], V[:, 2] - tr(V[:, 1]) - 0.05, COVE(V[:, 2]) + 0.012 - V[:, 1], V[:, 1] - 0.578]
        ),
        1.0,
    )
    band, g = split(band, gill)
    add('body', 'gap', sink(clip(g, arch), 0.008))
    panels(band)
    for i, h in enumerate((0.050, 0.042, 0.034)):
        y = lin([0.452, 0.428, 0.404][i], 0.572, 6)
        z = tr(y) - 0.064 * (i + 1)
        a = np.c_[xs(np.c_[z + 0.046, y]) - dent(y, z) - 0.004, y, z + 0.046]
        b = np.c_[xs(np.c_[z, y]) - dent(y, z) + h, y, z]
        m = lerp(a, b, 0.55) + A([0.006, 0, 0])
        g = out(grid(A([a, m, b])))
        add('body', 'paint', g)
        add('body', 'gap', strip([b, b - A([0.030, 0, -0.012])], [0, 0, -1.0]))
        ink('body', b, 2, 'detail', edge=True)

    # ---- the face of the ducktail, and the inside of the doorway
    lip = P[::-1, -1]
    w = arclen(lip)
    w /= w[-1]
    rear = on(lin(s2[-1], _s[-1], 200), _T)
    r = arclen(rear)
    rr = np.stack([np.interp(w * r[-1], r, rear[:, k]) for k in range(3)], 1)
    v = lin(0, 1, 7)[None, :, None]
    fa = out(grid(lerp(lip[:, None], rr[:, None], v) + A([0, 0, 0.018]) * (4 * v * (1 - v)) * np.minimum(1, 6 * w)[:, None, None]))
    SKIN.append(fa)
    a, b = split(fa, lambda V: np.abs(V[:, 0]) - 0.030)
    add('body', 'paint', a)
    add('body', 'paint2', sink(b, -0.005))
    y = lin(0.742, 0.888, 5)
    z = np.interp(y, [0.738, 0.813, 0.890], [-2.255, -2.206, -2.190]) - 0.006
    add('body', 'paint2', strip([np.c_[0 * y + 0.030, y, z], np.c_[0 * y + 0.030, y, z + 0.012]], [1.0, 0, 0]))
    ink('body', np.c_[0 * y + 0.030, y, z], 2, 'crease', edge=True)
    dj = np.r_[DOOR, DOOR[:1]]
    dj = resample(dj, 150)
    k = np.flatnonzero(dj[:, 1] < 0.80)
    k = np.roll(k, -(np.argmax(np.diff(k)) + 1)) if np.diff(k).max() > 1 else k
    dj = dj[k]
    mid = A([0.05, 0.45])
    nj = np.c_[0 * dj[:, 0], (mid - dj)[:, 1], (mid - dj)[:, 0]]
    add(
        'body',
        'carbon',
        strip(
            [np.c_[xs(dj) - 0.012 - dent(dj[:, 1], dj[:, 0]), dj[:, 1], dj[:, 0]], np.c_[0 * dj[:, 0] + 0.60, dj[:, 1], dj[:, 0]]],
            nj,
        ),
    )
    y = lin(-1, 1, 9)
    z = -0.10 - 0.115 * y
    p = np.c_[xs(np.c_[z, 0 * y + 0.70]) - 0.030 - 0.026 * (1 - y**4), 0.70 - 0.035 * (1 - y * y), z]
    add('door_L', 'belt', strip([p + A([0, 0.014, 0]), p - A([0, 0.014, 0])], [-1.0, 0, 0]))
    add('door_L', 'metal', [bolt((q[0], q[1], q[2]), (-1, 0, 0), 1.1) for q in (p[0], p[-1])])
    flares(q, xs, roof, of, af, og, ar)
    underbody(BP, ss, arch)
    tail(BP)
    scoop()
    wheel(WF, 'F', 0.050)
    wheel(WR, 'R', 0.135)
    wing()
    cabin()
    engine()


# ------------------------------------------------------------------ for the pictures
VIEWS.update(  # closer looks, for sheets
    blade=((2.5, 1.75, -0.15), (0.90, 0.62, -0.68), 24),
    rcorner=((2.0, 1.1, -4.3), (0.86, 0.42, -2.0), 22),
    cabin=((2.7, 1.45, 1.3), (0.10, 0.86, -0.05), 34),
    wheel=((2.6, 0.55, -2.6), (0.98, 0.42, -1.35), 34),
    tail=((1.35, 1.05, -4.5), (0.15, 0.50, -2.0), 36),
    hood=((0.95, 2.0, 2.9), (0.08, 0.60, 1.25), 44),
    corner=((1.9, 0.55, 3.7), (0.70, 0.42, 1.8), 30),
    deck=((0.75, 1.75, -3.1), (0.10, 0.86, -1.95), 34),
    man=((1.75, 1.05, 0.75), (0.30, 0.66, 0.03), 40),
    window=((2.3, 1.25, 0.35), (0.30, 0.86, -0.12), 22),
    under=((1.5, 0.10, -3.9), (0.30, 0.36, -1.95), 40),
    lampeye=((1.15, 0.52, 3.4), (0.70, 0.46, 1.95), 26),
    hip=((2.6, 1.35, -3.6), (0.30, 0.70, -1.1), 42),
)
# fmt: off
# its portraits. shots: eye, target, width of view, aperture, focus, what is drawn on the ground, what in the plane through the middle, doors (degrees)
SHOTS = dict(hero=((3.05, .56, -5.35), (-.28, .50, -.55), 45, 1.4, (.85, .62, -2.0), ('axes', 'plan', 'width', 'base', 'wheels'), ('slash', 'heights'), 0),
             front=((2.85, .92, 5.15), (-.12, .46, .42), 47, 1.6, (.72, .50, 2.0), ('axes', 'plan', 'base', 'wheels', 'width'), ('hubs', 'heights'), 0),
             side=((11.5, .98, -.46), (0, .67, -.46), 32, 2.0, (1.0, .5, 0), ('plan',), ('heights', 'hubs', 'slash', 'wedge', 'numbers', 'overall'), 0),
             haunch=((2.35, 1.22, -3.95), (.58, .66, -1.72), 32, 2.2, (.86, .70, -2.02), ('axes', 'plan', 'width'), ('slash',), 0),
             cabin=((2.95, 1.34, -2.50), (.47, .80, -.24), 25, 2.2, (.46, .86, -.12), ('axes', 'plan', 'base'), ('heights',), 68))
SIX = dict(front34=((2.75, .80, 4.75), (.06, .52, .15), 45), chase=((2.4, 1.40, -5.3), (-.12, .56, -.50), 49), side=((11, .95, -.06), (0, .62, -.06), 28),
           front=((0, .85, 9), (0, .60, 0), 19.5), rear=((0, 1.05, -9), (0, .62, 0), 19.5), top=((0, 12, -.06), (0, 0, -.06), 24.2))
PAGE = dict(shots=SHOTS, six=SIX, size=dict(nose=2.351, tail=-2.255, width=2.136, height=1.161), stamp=dict(hero=(-.52, -.87, .019), front=(.60, -.86, .019), side=(.66, -.86, .017)),      # stamp: across, up, size
            plan=lambda: [on(np.linspace(0, _s[-1], 160), T) for T in (_T, _D)],
            lines=dict(slash=[[(SLASH(y, z), y) for y in (-.06, 1.50)] for z in (.930, .640, -.265, -.475)], wedge=[((2.75, .47), (-.20, 1.33)), ((.35, 1.33), (-3.0, .70))]),      # the one angle of flare, gills, door and scoop
            notes=[('27.7°', (.86, 1.36), .105)], glow=([(x, h) for x, h, _ in TAILBARS], .17, .6105),
            colours=dict(paint=(.46, .008, .004), paint2=(.80, .74, .62), rim=(.42, .28, .10)))
# fmt: on
CAR = Car(
    'ray',
    build,
    WF,
    WR,
    DRIVER,
    skins=lambda: [
        fuse(upper(np.linspace(0, 8, 330), np.linspace(0, 1, 800))[2]),
        *lower(np.linspace(0, _s[-1], 1300), np.linspace(0, 5, 150))[1:],
    ],
    door=door,
    hinge=(0.70, 0.815, 0.345),
    page=PAGE,
)

if __name__ == '__main__':
    main(CAR)
