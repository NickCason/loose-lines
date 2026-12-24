"""The workshop: everything the cars have in common. A car is one file (car.py is the first) that says what is special about it: its lines, its
openings, and the order of work. The tools are here, and so are the driver, the checks, the pictures and the export.

How a car is made. A body is a skin stretched over a handful of lines, so the design *is* the lines: each is a smooth function of z made from
a few keys (Fn), and a B-spline drawn across them (bspl, net) gives a surface without lumps. Only then is anything cut. An opening is a
function that is zero on its outline: the mesh is split exactly there (clip, split), the edge is rounded and the hole is lined (hole, groove,
doorway, glaze), and in the end every normal is taken again from a very fine copy of the uncut skin (true_normals), so reflections run on as if
nothing had been cut. The driver is made the other way round: capsules and ellipsoids melted into one volume (a signed distance field), folds
added as ripples, then meshed and thinned. The curves that did the cutting are kept, and become the pen lines.

A new car, step by step:
  1. from shop import *; write its lines and a function build(q) that puts the pieces on the bench. q is the density of the skins.
  2. add(node, material, mesh) puts a left-hand piece there together with its mirror image (both=False: only this one). A mesh is (points,
     normals, triangles). ink(node, points, weight 1 to 3, 'crease|gap|outline|detail') adds a pen line, edge=True a highlight along it.
  3. SKIN.append(mesh) for every piece of outer skin before it is cut: the checks and Touch need to know where outside is.
  4. he = Driver(x, hub, column, ...), then he.sit() and add('cabin', 'fabric', he.seat(x)). wheel(W, 'F', dish) makes tyre, rim and brake.
  5. CAR = Car(name, build, front, rear, he, skins, door, hinge) tells the shop the rest; main(CAR) under `if __name__ == '__main__'`.
Nodes: body door_L door_R wing glass cabin driver driver_head steering engine wheel_F wheel_R brake_F brake_R (wheels and brakes: the left one;
the game mirrors them). Materials: paint paint2 carbon glass lamp_front lamp_rear metal rubber rim fabric helmet belt gap; 'lamp_front!' glows, and
'fabric:red' is cloth in a colour of its own that does not follow the paint (DYES).

Because every number can be wrong, the car is checked: --clear steers and bounces the wheels through their whole travel and measures the gap
to the body, --loose finds pieces that hang on nothing, --poke finds lamps, seats or people that come through the skin.

Axes: +Y up, +Z the nose, +X the car's left. Metres, origin on the ground midway between the axles. Needs Blender's Python (pip install bpy).
  python car.py --export [folder] [--rays 48]          both models (ray.glb, ray_lo.glb) and the pen lines (ray_ink.json)
  python car.py [--model ray|ray_lo] --clear --loose --poke
  python car.py --sheet colour,clay,gloss,zebra [--views chase,front34,...] [--w 800] [--spp 24] [--dev CPU|CUDA|OPTIX] [--name x] [--door 68]
Faster looks without Blender: quick.py. Portraits on drawing paper: studio.py."""

import importlib, math, os, sys, time
import bpy  # before mathutils, which comes with it
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

T0 = time.time()
A = np.array
HERE = os.path.dirname(os.path.abspath(__file__))
FINE = 1.0  # detail of everything round, set by start()


def rnd(n):
    """how many sides something round gets"""
    return n if n <= 6 else max(6, int(round(n * FINE)))


def arg(k, d):
    """the value behind an option on the command line, or d"""
    return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d


# ------------------------------------------------------------------ curves
class Fn:
    """C2 cubic through keys (z, v...), natural ends, straight beyond them."""

    def __init__(s, *k):
        k = sorted(k)
        s.x = A([a[0] for a in k], float)
        s.y = A([a[1:] for a in k], float)
        n = len(k)
        h = s.h = np.diff(s.x)
        M = np.eye(n)
        r = np.zeros_like(s.y)
        for i in range(1, n - 1):
            M[i, i - 1 : i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
            r[i] = 6 * ((s.y[i + 1] - s.y[i]) / h[i] - (s.y[i] - s.y[i - 1]) / h[i - 1])
        s.m = np.linalg.solve(M, r)

    def __call__(s, t):
        t = np.asarray(t, float)
        q = np.clip(t, s.x[0], s.x[-1])
        i = np.clip(np.searchsorted(s.x, q) - 1, 0, len(s.h) - 1)
        h = s.h[i][..., None]
        b = (q - s.x[i])[..., None] / h
        a = 1 - b
        y0, y1, m0, m1 = s.y[i], s.y[i + 1], s.m[i], s.m[i + 1]
        v = a * y0 + b * y1 + ((a**3 - a) * m0 + (b**3 - b) * m1) * h * h / 6
        d = (y1 - y0) / h + (-(3 * a * a - 1) * m0 + (3 * b * b - 1) * m1) * h / 6
        v = v + d * (t - q)[..., None]
        return v[..., 0] if v.shape[-1] == 1 else v


def bspl(P, u, sym0=False, sym1=False):
    """Uniform cubic B-spline over control points P (n, ..., 3). Ends touch the end points, or mirror across x=0."""
    P = A(P, float)
    mir = A([-1, 1, 1.0])
    a = P[1] * mir if sym0 else 2 * P[0] - P[1]
    b = P[-2] * mir if sym1 else 2 * P[-1] - P[-2]
    G = np.concatenate([a[None], P, b[None]])
    u = np.asarray(u, float)
    i = np.clip(np.floor(u).astype(int), 0, len(P) - 2)
    f = u - i
    w = A([(1 - f) ** 3, 3 * f**3 - 6 * f * f + 4, -3 * f**3 + 3 * f * f + 3 * f + 1, f**3]) / 6
    sh = (len(u),) + (1,) * (P.ndim - 1)
    return sum(w[k].reshape(sh) * G[i + k] for k in range(4))


def curve(p, n=600):
    """n points on a smooth curve near the 2D points p"""
    return bspl(np.c_[A(p, float), np.zeros(len(p))], np.linspace(0, len(p) - 1, n))[:, :2]


def arclen(P):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]


def resample(P, n):
    s = arclen(P)
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, P[:, k]) for k in range(P.shape[1])], 1)


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h**3 * k / 6


def lerp(a, b, t):
    return a + (b - a) * t


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ meshes: (V, N, F) triangles with true normals
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def grid(P):
    """a net of points (rows, columns, 3) as triangles; normals from its true slopes, whatever the spacing of the rows"""
    at = lambda k: np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=k), axis=2).mean(1 - k), 1e-9))]
    du, dv = (np.gradient(P, at(k), axis=k, edge_order=1 + (P.shape[k] > 2)) for k in (0, 1))
    N = np.cross(dv, du)
    return P.reshape(-1, 3), (N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)).reshape(-1, 3), quads(*P.shape[:2])


def net(S, us, vs, u, v, du, dv):
    """a surface given as a function S(us, vs), as points and true normals; u and v are the ends of its two ranges, du and dv small steps"""
    P = S(us, vs)
    N = np.cross(S(us, (vs + dv).clip(*v)) - S(us, (vs - dv).clip(*v)), S((us + du).clip(*u), vs) - S((us - du).clip(*u), vs))
    return P, unit(N)


def relief(Y, X, Z, e=1e-3):
    """the height Y(x, z) over a net of places X, Z (rows, columns), as points and true normals"""
    X, Z = np.broadcast_arrays(X, Z)
    N = np.stack([(Y(X - e, Z) - Y(X + e, Z)) / (2 * e), 1 + 0 * X, (Y(X, Z - e) - Y(X, Z + e)) / (2 * e)], -1)
    return np.stack([X, Y(X, Z), Z], -1), unit(N)


def mesh(P, N, d=None):
    """a net of points and normals as triangles, facing outwards, or towards d"""
    m = (P.reshape(-1, 3), N.reshape(-1, 3), quads_by(N))
    return out(m) if d is None else to(m, d)


def lining(m, d=0.0):
    """the other side of a piece of skin, d further in"""
    return m[0] - m[1] * d, -m[1], m[2][:, ::-1]


def out(m, c=(0, 0.42)):
    """turn an open skin so that its normals point away from the car's core line"""
    V, N, F = m
    s = np.sum(N * (V - np.c_[0 * V[:, 0] + c[0], 0 * V[:, 0] + c[1], V[:, 2].clip(-1.6, 1.6)]))
    return m if s > 0 else (V, -N, F[:, ::-1])


def flat(V, F):
    """hard-edged solid: every face gets its own corners"""
    V = A(V, float)
    T = []
    for f in F:
        T += [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
    P = V[A(T)]
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return P.reshape(-1, 3), np.repeat(n, 3, 0), np.arange(len(P) * 3).reshape(-1, 3)


def solid(ms):
    v = sum(
        np.einsum(
            'ij,ij->', m[0][m[2][:, 0]] - ms[0][0][0], np.cross(m[0][m[2][:, 1]] - ms[0][0][0], m[0][m[2][:, 2]] - ms[0][0][0])
        )
        for m in ms
    )
    return ms if v > 0 else [(m[0], -m[1], m[2][:, ::-1]) for m in ms]


def lathe(prof, n=44):
    """a profile (along x, radius) turned about the x axis; it stays crisp where the profile has a corner"""
    n = rnd(n)
    p = A(prof, float)
    e = unit(np.diff(p, axis=0))
    cut = [0] + [i for i in range(1, len(p) - 1) if e[i - 1] @ e[i] < 0.62] + [len(p) - 1]
    a = np.linspace(0, 2 * np.pi, n + 1)
    return join(
        *[
            grid(np.stack([np.stack([np.full(n + 1, x), r * np.cos(a), r * np.sin(a)], 1) for x, r in p[i : k + 1]]))
            for i, k in zip(cut, cut[1:])
        ]
    )


def to(m, d):
    s = np.sum(m[1] @ A(d, float))
    return m if s > 0 else (m[0], -m[1], m[2][:, ::-1])  # face an open shell towards d


def inward(m):
    return m if np.sum(m[1][:, 1:] * m[0][:, 1:]) < 0 else (m[0], -m[1], m[2][:, ::-1])  # towards its axis


def move(m, d):
    return m[0] + A(d, float), m[1], m[2]


def mirror(m):
    s = A([-1, 1, 1.0])
    return m[0] * s, m[1] * s, m[2][:, ::-1]


def rot(m, axis, a, c=(0, 0, 0)):
    x, y, z = A(axis, float) / np.linalg.norm(axis)
    C, S = math.cos(a), math.sin(a)
    k = 1 - C
    c = A(c, float)
    Q = A(
        [
            [C + x * x * k, x * y * k - z * S, x * z * k + y * S],
            [y * x * k + z * S, C + y * y * k, y * z * k - x * S],
            [z * x * k - y * S, z * y * k + x * S, C + z * z * k],
        ]
    )
    return (m[0] - c) @ Q.T + c, m[1] @ Q.T, m[2]


def prism(poly, axis, a, b):
    """extrude a convex or star-shaped outline (list of 2D points) from a to b along an axis ('x': outline is (z,y); 'y': (x,z); 'z': (x,y))"""
    p = A(poly, float)
    n = len(p)
    o = p.mean(0)
    f = dict(x=lambda q, h: [h, q[1], q[0]], y=lambda q, h: [q[0], h, q[1]], z=lambda q, h: [q[0], q[1], h])[axis]
    V = [f(q, a) for q in p] + [f(q, b) for q in p] + [f(o, a), f(o, b)]
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [(i, j, n + j, n + i), (2 * n, j, i), (2 * n + 1, n + i, n + j)]
    area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    s = (area > 0) == (b > a)
    s = s if axis == 'z' else not s
    return flat(V, F if s else [q[::-1] for q in F])


def sweep(path, sec, up=(0, 1, 0)):
    """a closed 2D section (list of (side, up), or one per path point) along a 3D path, smooth lengthwise, hard at the section's corners"""
    P = A(path, float)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    S = np.cross(T, A(up, float))
    S /= np.linalg.norm(S, axis=1, keepdims=True)
    U = np.cross(S, T)
    sec = A(sec, float)
    sec = np.broadcast_to(sec, (len(P),) + sec.shape) if sec.ndim == 2 else sec
    Q = P[:, None] + S[:, None] * sec[..., :1] + U[:, None] * sec[..., 1:]
    n = sec.shape[1]
    return solid(
        [grid(np.stack([Q[:, i], Q[:, (i + 1) % n]], 1)) for i in range(n)]
        + [flat(Q[0], [list(range(n))[::-1]]), flat(Q[-1], [list(range(n))])]
    )


def tube(path, r, n=8):
    """a round pipe along a path; its frame is carried along so that it never twists"""
    n = rnd(n)
    P = A(path, float)
    T = unit(np.gradient(P, axis=0))
    S = [np.cross(T[0], A([1.0, 0, 0]) if abs(T[0, 1]) > 0.9 else A([0, 1.0, 0]))]
    for t in T[1:]:
        S.append(S[-1] - t * (S[-1] @ t))
    S = unit(A(S))
    U = np.cross(S, T)
    a = np.linspace(0, 2 * np.pi, n + 1)
    D = S[:, None] * np.cos(a)[None, :, None] + U[:, None] * np.sin(a)[None, :, None]
    return strip(P[:, None] + D * np.broadcast_to(r, len(P))[:, None, None], D)


def hexa(R0, R1, z0, z1, c):
    """hexagonal pipe along z, open at z0 (rear), walls between R0 (outer) and R1 (inner)"""
    a = np.radians(np.arange(6) * 60)
    f = lambda R, z: [(c[0] + R * math.cos(t), c[1] + R * math.sin(t), z) for t in a]
    V = f(R0, z0) + f(R1, z0) + f(R0, z1) + f(R1, z1)
    F = []
    for i in range(6):
        j = (i + 1) % 6
        F += [(i, j, 6 + j, 6 + i), (12 + i, 12 + j, j, i), (6 + i, 6 + j, 18 + j, 18 + i)]
    return flat(V, F)


def box(a, b):
    x, y, z = zip(a, b)
    V = [(x[i], y[j], z[k]) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    return solid([flat(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])])[0]


def join(*ms):
    k = np.cumsum([0] + [len(m[0]) for m in ms[:-1]])
    return np.concatenate([m[0] for m in ms]), np.concatenate([m[1] for m in ms]), np.concatenate([m[2] + o for m, o in zip(ms, k)])


# ------------------------------------------------------------------ cutting: exact cuts, rounded edges, lined holes
neg = lambda f: lambda V: -f(V)


def sdf(p, poly):
    """signed distance to a closed 2D outline, positive outside (only exact within 6 cm of it)"""
    a = A(poly, float)
    lo, hi = a.min(0), a.max(0)
    box = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=1)
    near = np.flatnonzero(box < 0.06)
    res = box + 1e-3
    e = np.roll(a, -1, 0) - a
    ex, ey = e.T
    long_ = (e * e).sum(1) + 1e-15
    for k in np.array_split(near, len(near) // 4000 + 1):  # all edges at once, a few thousand points at a time
        x, y = p[k, 0][:, None] - a[:, 0], p[k, 1][:, None] - a[:, 1]
        t = np.minimum(np.maximum((x * ex + y * ey) / long_, 0), 1)
        d = np.sqrt(((x - t * ex) ** 2 + (y - t * ey) ** 2).min(1))
        under = y < 0
        crosses = (under != np.roll(under, -1, 1)) & (p[k, 0][:, None] < ex * y / np.where(ey == 0, 1e-12, ey) + a[:, 0])
        res[k] = np.where(crosses.sum(1) % 2, -d, d)
    return res


def quads(r, n):
    i = np.arange(r * n).reshape(r, n)
    a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


def quads_by(N):
    """a grid of quads, each split along the diagonal whose ends agree best: reflections then run straight across the faces"""
    r, n = N.shape[:2]
    N = N.reshape(-1, 3)
    i = np.arange(r * n).reshape(r, n)
    a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    k = ((N[a] * N[c]).sum(1) >= (N[b] * N[d]).sum(1))[:, None]
    return np.concatenate(
        [np.where(k, np.stack([a, b, c], 1), np.stack([a, b, d], 1)), np.where(k, np.stack([a, c, d], 1), np.stack([b, c, d], 1))]
    )


def wind(m):
    """wind every face so that it agrees with its normals"""
    V, N, F = m
    a = V[F]
    bad = (np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) * N[F].sum(1)).sum(1) < 0
    F = F.copy()
    F[bad] = F[bad][:, ::-1]
    return V, N, F


def strip(P, N):
    P, N = A(P, float), A(N, float)
    N = np.broadcast_to(N, P.shape)
    return wind((P.reshape(-1, 3), unit(N).reshape(-1, 3), quads_by(unit(N))))


def clip(m, f, segs=None):
    """the part of the mesh where the field f(V) is positive, cut exactly on f = 0; segs (a list) receives the cut as (P0, N0, P1, N1)"""
    V, N, F = m
    g = f(V)
    s = g > 0
    c = s[F].sum(1)
    res = [F[c == 3]]
    NV, NN = [V], [N]
    k = len(V)
    key = V @ A([1.0, 3.1, 9.7])
    for case in (1, 2):
        T = F[c == case]
        if not len(T):
            continue
        o = np.argmax(s[T] == (case == 1), 1)
        r = np.arange(len(T))
        a, b, d = T[r, o], T[r, (o + 1) % 3], T[r, (o + 2) % 3]
        ids = []
        for q in (b, d):
            sw = key[a] > key[q]
            p0, p1 = np.where(sw, q, a), np.where(sw, a, q)
            w = g[p0] / (g[p0] - g[p1])
            lo, hi = 0 * w, 0 * w + 1
            for _ in range(18):
                same = (f(lerp(V[p0], V[p1], w[:, None])) > 0) == s[p0]
                lo, hi = np.where(same, w, lo), np.where(same, hi, w)
                w = (lo + hi) / 2
            NV.append(lerp(V[p0], V[p1], w[:, None]))
            NN.append(unit(lerp(N[p0], N[p1], w[:, None])))
            ids.append(np.arange(k, k + len(T)))
            k += len(T)
        if segs is not None:
            segs.append((NV[-2], NN[-2], NV[-1], NN[-1]))
        res += [np.stack([a, ids[0], ids[1]], 1)] if case == 1 else [np.stack([ids[0], b, d], 1), np.stack([ids[0], d, ids[1]], 1)]
    F = np.concatenate(res)
    u, i = np.unique(F, return_inverse=True)
    return np.concatenate(NV)[u], np.concatenate(NN)[u], i.reshape(-1, 3)


def refine(m, f, tol=0.0022, size=0.010):
    """split the triangles in which the outline f = 0 bends (the field is not flat across them), so that a cut can turn its corners"""
    for _ in range(5):
        V, N, F = m
        T = V[F]
        L = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1)
        g = f(V)[F]
        c = f(T.mean(1))
        s = (
            (np.abs(c - g.mean(1)) > tol)
            & (np.minimum(np.abs(c), np.abs(g).min(1)) < 0.6 * L)
            & (np.abs(g).max(1) < 0.5)
            & (L > size)
        )
        if not s.any():
            break
        a, b, c = F[s].T
        n = len(V)
        k = len(a)
        mid = [(a, b), (b, c), (c, a)]
        V = np.r_[V, *[(V[i] + V[j]) / 2 for i, j in mid]]
        N = np.r_[N, *[unit(N[i] + N[j]) for i, j in mid]]
        x, y, z = n + np.arange(k), n + k + np.arange(k), n + 2 * k + np.arange(k)
        m = (V, N, np.r_[F[~s], np.stack([a, x, z], 1), np.stack([x, b, y], 1), np.stack([z, y, c], 1), np.stack([x, y, z], 1)])
    return m


def split(m, f, segs=None):
    return clip(m, f, segs), clip(m, neg(f))


def ribbon(m, f, hw):
    return clip(clip(m, lambda V: hw - f(V)), lambda V: hw + f(V))  # the thin strip |f| < hw


def chain(segs, step=0.025):
    """cut segments joined into tidy polylines, corners kept: list of (points, normals)"""
    if not segs:
        return []
    step = step / max(FINE, 0.8) ** 0.8
    P0, N0, P1, N1 = (np.concatenate([s[k] for s in segs]) for k in range(4))
    Q, M_ = np.r_[P0, P1], np.r_[N0, N1]
    ids = np.unique(np.round(Q * 1e4 + 0.137).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    n = len(P0)
    rep = {}
    adj = {}
    L = []
    for k, q in enumerate(ids):
        rep.setdefault(q, k)
    for a, b in zip(ids[:n], ids[n:]):
        if a != b:
            adj.setdefault(a, []).append(b)
            adj.setdefault(b, []).append(a)
    for s in [k for k in adj if len(adj[k]) == 1] + list(adj):
        path = [s]
        while adj.get(path[-1]):
            x = adj[path[-1]].pop()
            adj[x].remove(path[-1])
            path.append(x)
            if x == s:
                break
        if len(path) > 2:
            i = [rep[k] for k in path]
            L.append((Q[i], M_[i]))
    res = []
    for P, N in L:
        s = arclen(P)
        t = np.arange(0.006, s[-1] - 0.006, 0.003)
        at = lambda x: np.stack([np.interp(x, s, P[:, k]) for k in range(3)], 1)
        d = 0.008
        keep = [0.0, s[-1]]
        if s[-1] < 0.03:
            continue
        if len(t) > 3:
            ang = (unit(at(t) - at(t - d)) * unit(at(t + d) - at(t))).sum(1)
            for i in np.argsort(ang):
                if ang[i] > 0.90:
                    break
                if min(abs(t[i] - k) for k in keep) > 0.02:
                    keep.append(t[i])
        keep = sorted(keep)
        x = np.concatenate(
            [np.linspace(a, b, max(2, int(np.ceil((b - a) / step)) + 1))[:-1] for a, b in zip(keep, keep[1:])] + [[s[-1]]]
        )
        res.append((at(x), unit(np.stack([np.interp(x, s, N[:, k]) for k in range(3)], 1))))
    return res


def rim(P, N, f, r=0.003, depth=0.012, along=None):
    """rounded edge and return wall along a cut (the hole is where f < 0): bevel mesh, wall mesh"""
    T = unit(np.gradient(P, axis=0))
    B = unit(np.cross(T, N))
    B = B if f(P + B * 0.004).mean() < f(P - B * 0.004).mean() else -B
    if len(P) > 4 and np.linalg.norm(P[0] - P[-1]) < 1e-6:
        b = unit((B[0] + B[-1])[None])[0]
        B[0] = B[-1] = b
    th = np.radians([0, 45, 90])[:, None, None]
    bev = strip(P - N * r * (1 - np.cos(th)) + B * r * np.sin(th), N * np.cos(th) + B * np.sin(th))
    e = P - N * r + B * r
    foot = along(e) if along else e - N * depth
    return bev, strip([e, foot], [-B, -B])


def rounded(poly, r=0.02, n=4):
    """a closed outline with its corners rounded"""
    p = A(poly, float)
    a, b = np.roll(p, 1, 0), np.roll(p, -1, 0)
    res = []
    for q, x, y in zip(p, a, b):
        u, v = x - q, y - q
        k = min(r, 0.45 * np.linalg.norm(u), 0.45 * np.linalg.norm(v))
        s, e = q + unit(u) * k, q + unit(v) * k
        t = np.linspace(0, 1, n + 1)[:, None]
        res.append((1 - t) ** 2 * s + 2 * t * (1 - t) * q + t * t * e)
    return np.concatenate(res)


def lift(m, D):
    """raise a piece of skin by D(x, z)"""
    V, N, F = m
    x, z = V[:, 0], V[:, 2]
    e = 1e-3
    V = V.copy()
    V[:, 1] += D(x, z)
    return V, unit(N - N[:, 1:2] * np.c_[(D(x + e, z) - D(x - e, z)) / (2 * e), 0 * x, (D(x, z + e) - D(x, z - e)) / (2 * e)]), F


def press(m, D):
    """push a piece of flank towards the middle by D(y, z)"""
    V, N, F = m
    y, z = V[:, 1], V[:, 2]
    e = 1e-3
    V = V.copy()
    V[:, 0] -= D(y, z)
    return V, unit(N + N[:, :1] * np.c_[0 * y, (D(y + e, z) - D(y - e, z)) / (2 * e), (D(y, z + e) - D(y, z - e)) / (2 * e)]), F


def sink(m, d):
    return m[0] - m[1] * d, m[1], m[2]


def pieces(F):
    """a label per face: which connected piece of the mesh it belongs to"""
    lab = np.arange(F.max() + 1)
    while True:
        new = lab.copy()
        lo = lab[F].min(1)
        [np.minimum.at(new, F[:, k], lo) for k in range(3)]
        new = new[new]
        if (new == lab).all():
            return lab[F[:, 0]]
        lab = new


def crumbless(m, least=8):
    """without the crumbs a cut can leave behind"""
    if not len(m[2]):
        return m
    l = pieces(m[2])
    return m[0], m[1], m[2][np.bincount(l)[l] >= least]


# ------------------------------------------------------------------ the bench: what a car's build() fills
PARTS, INK, EDGE = [], {}, []  # pieces (node, material, mesh); pen lines by node; crisp edges for the highlight
INSIDE, SKIN = [], []  # parts of the lamps (name, mesh); the outer skin before anything was cut from it


def start(fine):
    """clear the bench for a new car"""
    global FINE
    FINE = fine
    for pile in (PARTS, INK, EDGE, INSIDE, SKIN):
        pile.clear()


def paired(node):
    """wheels, brakes and arms: the file has only the left one, the game mirrors it"""
    return node.strip('_')[:4] in ('whee', 'brak', 'arm_')


def add(node, mat, ms, both=True):
    """put a piece (or a list of pieces) on the bench, together with its mirror image"""
    for m in ms if isinstance(ms, list) else [ms]:
        if len(m[2]):
            PARTS.append((node, mat, wind(m)))
            if both:
                PARTS.append(('_' + node if paired(node) else node.replace('_L', '_R'), mat, wind(mirror(m))))


def ink(node, P, w=1, k='detail', both=True, edge=False):
    """a pen line of weight w and kind k, and its mirror image; edge: also draw a highlight along it"""
    P = A(P, float)
    mir = A([-1, 1, 1.0])
    for n, p in ((node, P),) + (((node.replace('_L', '_R'), P * mir),) if both else ()):
        INK.setdefault(n, []).append((p, w, k))
        if edge:
            EDGE.append(p)


def hole(m, f, node='body', depth=0.02, wall='gap', back=None, r=0.003, w=2, step=0.025, along=None, paint='paint', both=True):
    """cut a hole where f < 0, round its edge, line it, and floor it with the removed piece sunk to the bottom"""
    m = refine(m, f)
    seg = []
    keep, lost = split(m, f, seg)
    for P, N in chain(seg, step):
        b, l = rim(P, N, f, r, depth, along)
        add(node, paint, b, both)
        add(node, wall, l, both)
        ink(node, P, w, 'outline', both, edge=True)
    lost = crumbless(lost)
    if back:
        add(node, back, (lerp(lost[0], along(lost[0]), 0.97), lost[1], lost[2]) if along else sink(lost, depth * 0.97), both)
    return keep, lost


def groove(m, f, node='body', hw=0.0025, w=1):
    """a shut line drawn on the skin along f = 0"""
    a = join(clip(m, lambda V: f(V) - hw), clip(m, lambda V: -f(V) - hw))
    add(node, 'gap', sink(ribbon(m, f, hw), 0.0008))
    mid = []
    clip(m, f, mid)
    for P, N in chain(mid, 0.04):
        ink(node, P, w, 'gap')
    return a


def doorway(m, door, paint='paint', lining='fabric', both=True, thick=0.024):
    """part the door (where door(V) < 0) from a piece of skin: a rounded shut line between the two, and a lining inside the door, which is so thick"""
    for f, node in ((lambda V: door(V) - 0.0025, 'body'), (lambda V: -door(V) - 0.0025, 'door_L')):
        seg = []
        k = clip(m, f, seg)
        add(node, paint, k, both)
        leaf = node == 'door_L'
        if leaf and len(k[2]) > 40:
            q = clip(k, lambda V: -door(V) - 0.0030)
            add(node, lining, (q[0] - q[1] * (thick - 0.0005), -q[1], q[2][:, ::-1]), both)
        for p, n in chain(seg, 0.035):
            b, l = rim(p, n, f, 0.0018, thick if leaf else 0.010)
            add(node, paint, b, both)
            add(node, 'gap', l, both)
            ink(node, p, 1, 'gap', both)
    add('body', 'gap', sink(ribbon(m, door, 0.0045), 0.009), both)


def shared(m, door, mat='gap'):
    """seals and the like: the door takes its own piece along"""
    add('body', mat, clip(m, door))
    add('door_L', mat, clip(m, neg(door)))


def glaze(m, f, door):
    """glass where f(V) > 0 with a dark seal round it, shared out between body and door"""
    m, seal = split(m, lambda V: f(V) - 0.007)
    shared(sink(seal, 0.001), door)
    add('glass', 'glass', clip(m, lambda V: door(V) - 0.002))
    add('door_L', 'glass', clip(m, lambda V: -door(V) - 0.002))
    add('body', 'gap', sink(ribbon(m, door, 0.0025), 0.001))


def tree(T):
    """triangles (n, 3, 3) sorted so that one can ask quickly what is near or what a ray hits"""

    T = np.asarray(T)
    return BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)


class Touch:
    """Feel for a skin from outside: where does a straight line first meet it? Arrays in, an array out, nan where it meets nothing."""

    def __init__(s, *meshes):
        s.tree = tree(np.concatenate([m[0][m[2]] for m in meshes]))

    def cast(s, P, d, axis):
        hits = [s.tree.ray_cast(p, d)[0] for p in np.stack(np.broadcast_arrays(*P), -1).reshape(-1, 3).astype(float).tolist()]
        return A([np.nan if h is None else h[axis] for h in hits]).reshape(np.broadcast(*P).shape)

    def side(s, z, y):
        """x of the left side, seen from the left at (z, y)"""
        return s.cast((3.0, y, z), (-1, 0, 0), 0)

    def top(s, x, z):
        """height, seen from above at (x, z)"""
        return s.cast((x, 3.0, z), (0, -1, 0), 1)

    def front(s, x, y):
        """z, seen from the front at (x, y)"""
        return s.cast((x, y, 6.0), (0, 0, -1), 2)

    def back(s, x, y):
        """z, seen from behind at (x, y)"""
        return s.cast((x, y, -6.0), (0, 0, 1), 2)


def true_normals(parts, car):
    """after all the cutting, take every normal again from a very fine copy of the uncut skin: reflections run on as if nothing had been cut"""
    fine = car.skins()  # kept apart: a point on a hard line must not borrow from the other side of it
    trees = [(tree(m[0][m[2]]), m) for m in fine]
    res = []
    for node, mat, (V, N, F) in parts:
        if node in ('body', 'door_L', 'door_R', 'glass') and mat in car.skin_materials:
            f = A([-1, 1, 1.0]) if V[:, 0].mean() < 0 else A([1, 1, 1.0])
            best = np.full(len(V), 0.85)
            M = N.copy()
            for t, (v, n, k) in trees:
                h = [t.find_nearest(q) for q in (V * f).tolist()]
                ok = np.flatnonzero([x[3] is not None and x[3] < 0.0013 for x in h])
                T = k[[h[i][2] for i in ok]]
                L = A([tuple(h[i][0]) for i in ok]).reshape(-1, 3)
                a, b, c = v[T[:, 0]], v[T[:, 1]], v[T[:, 2]]
                w = np.stack([np.linalg.norm(np.cross(p - L, q - L), axis=1) for p, q in ((b, c), (c, a), (a, b))], 1) + 1e-15
                m = unit((n[T] * w[..., None]).sum(1)) * f
                d = (m * N[ok]).sum(1)
                g = d > best[ok]
                M[ok[g]] = m[g]
                best[ok[g]] = d[g]
            N = M
        res.append((node, mat, (V, N, F)))
    return res


# ------------------------------------------------------------------ bolted on: bolts, wheel arches, aerofoils, wheels
def bolt(c, n, k=1.0):
    """a small six-sided bolt head standing on c, looking along n"""
    n = unit(A([n], float))[0]
    u = unit(np.cross(n, A([0.3, 0.2, 1.0]))[None])[0]
    w = np.cross(n, u)
    m = lathe([(0.0045 * k, 0), (0.0045 * k, 0.0045 * k), (0.001, 0.0075 * k), (-0.003, 0.0075 * k)], 6)
    f = lambda v: v[:, :1] * n + v[:, 1:2] * u + v[:, 2:] * w
    return f(m[0]) + A(c, float), f(m[1]), m[2]


def flare(outer, opening, face, crest, gape, hub, skin, q, lip=0.012):
    """A bolted-on wheel arch. `outer` and `opening` are its outlines in the side view, points (z, y) from the front foot over the wheel to the
    rear foot. face(z) is the x of its outer face, skin(points) the x of the body behind it, hub the (z, y) of the wheel. Along the arch (0 to 1)
    crest = (places, shares) says where the rounded shoulder ends between outline and opening, gape = (places, 0 or 1) where the arch stands
    off the body like a scoop. Returns the inner edge of its lip, normals there, places along the arch, and the opening: hang the well on them.
    """
    lin = np.linspace
    a = lin(0, 1, int(64 * max(q, 0.8) * max(1.35 * FINE**0.7, 0.85)))
    o, l = resample(outer, len(a)), resample(opening, len(a))
    e = lerp(o, l, np.interp(a, *crest)[:, None])
    ow = sstep(0, 1, np.interp(a, *gape))
    p3 = lambda x, p: np.c_[x, p[:, 1], p[:, 0]]
    # its foot follows the skin, smoothed, 14 mm proud
    foot = resample(outer, 600)
    xf = skin(foot)
    ker = np.exp(-0.5 * (np.arange(-36, 37) / 12) ** 2)
    ker /= ker.sum()
    xf = np.maximum(np.convolve(np.pad(xf, 36, 'edge'), ker, 'valid') + 0.014, xf + 0.004)
    sk = skin(o)
    Op, Ep, Lp = (
        p3(lerp(np.interp(a, lin(0, 1, 600), xf), face(o[:, 0]) - 0.004, ow), o),
        p3(face(e[:, 0]), e),
        p3(face(l[:, 0]) + 0.001, l),
    )
    t = np.r_[0, 0.10, lin(0.10, 0.90, max(3, int(4 * FINE)))[1:-1], 0.90, 1][:, None, None]
    Mp = lerp(Op, Ep, 0.60) + A([0.016, 0, 0]) * (1 - ow)[:, None]
    sh = out(grid((1 - t) ** 2 * Op + 2 * t * (1 - t) * Mp + t * t * Ep))
    add('body', 'paint', sh)
    h = np.minimum(0.010 / np.maximum(np.linalg.norm(Lp - Ep, axis=1), 0.02), 0.4)[:, None]
    rows = [Ep, lerp(Ep, Lp, h) + A([0.0006, 0, 0]), lerp(Ep, Lp, 0.5) + A([0.0015, 0, 0]), lerp(Lp, Ep, h) + A([0.0006, 0, 0]), Lp]
    add('body', 'paint', out(grid(A(rows))))
    fl = lambda v: np.c_[0 * v[:, :1], v[:, 1:2], v[:, :1]]
    away = fl(unit(o - e))
    add('body', 'paint', strip([Op, Op - A([0.010, 0, 0])], away))
    runs = lambda on: (lambda c: [(p, r) for p, r in zip(c[::2], c[1::2]) if r - p > 1])(
        np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
    )
    li = [Op - A([0.010, 0, 0]), Ep - A([0.035, 0, 0]) + fl(l - o) * 0.12]
    for p, r in runs(ow > 0.02):  # where it gapes: the wall behind the lip
        add('body', 'gap', strip([li[0][p:r], li[1][p:r]], away[p:r] - A([1.0, 0, 0])))
    inw = fl(unit(l - o)) * 0.004
    for p, r in runs(ow < 0.5):  # where it is shut: a dark joint down to the skin
        joint = [(Op - A([0.009, 0, 0]) + inw)[p:r], (np.c_[np.minimum(Op[:, 0] - 0.034, sk - 0.012), Op[:, 1:]] + inw)[p:r]]
        add('body', 'gap', strip(joint, away[p:r]))
    nw = fl(unit(A([hub]) - l))
    add('body', 'carbon', strip([Lp, Lp - A([lip, 0, 0])], nw))
    ink('body', Op, 2, 'outline', edge=True)
    ink('body', Ep, 2, 'crease', edge=True)
    ink('body', Lp, 3, 'outline', edge=True)
    V, Nn = sh[0].reshape(len(t), -1, 3), sh[1].reshape(len(t), -1, 3)
    s = arclen(V[1])
    for d in np.arange(0.05, s[-1] - 0.03, 0.098):
        i = np.argmin(np.abs(s - d))
        if ow[i] < 0.02:
            n = Nn[0, i]
            add('body', 'metal', bolt(lerp(V[0, i], V[-1, i], 0.16) + n * 0.002, n))
    return Lp - A([lip, 0, 0]), nw, a, l


def foil(c, n=28, th=0.12, camber=0.055):
    """closed inverted aerofoil outline, (z, y), nose at +z"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    t = 0.5 + 0.5 * np.cos(a)
    y = 5 * th * (0.2969 * np.sqrt(t) - 0.126 * t - 0.3516 * t**2 + 0.2843 * t**3 - 0.1036 * t**4)
    return np.c_[(0.5 - t) * c, (np.where(a < np.pi, y, -y) - camber * 4 * t * (1 - t)) * c]


def tyre(W):
    """section of a tyre: (across, as a share of half its width; radius)"""
    r, rr = W['r'], W['r'] - 0.084
    return (
        (0.90, rr),
        (1.02, rr + 0.02),
        (1.05, r - 0.055),
        (1.0, r - 0.018),
        (0.86, r + 0.002),
        (0.5, r + 0.0015),
        (0, r + 0.001),
        (-0.5, r + 0.0015),
        (-0.86, r + 0.002),
        (-1.0, r - 0.018),
        (-1.05, r - 0.055),
        (-1.02, rr + 0.02),
        (-0.90, rr),
    )


def spokes(hx, w, rr, n=10):
    """the inside of a rim: thin twisted spokes, a hub and one centre nut. hx: where the hub sits along the axle, w: half the width, rr: radius
    of the rim. Returns pieces (material, mesh) and pen lines (points, weight, kind), measured from the middle of the wheel"""
    parts, pens = [], []
    for k in range(n):
        t = np.linspace(0, 1, int(6 * FINE) + 1)
        rad = lerp(0.045, rr - 0.014, t)
        px = hx + (0.86 * w - hx) * t**2.2
        tw = 0.20 * t
        path = np.stack([px, rad * np.cos(tw), rad * np.sin(tw)], 1)
        hw = lerp(0.016, 0.011, t)
        th = lerp(0.018, 0.012, t)
        section = (
            ((-1, -0.7), (-1, 0.7), (1, 1), (1, -1))
            if FINE < 1.2
            else ((-1, -0.5), (-1, 0.5), (-0.55, 0.8), (0.6, 1), (1, 0.72), (1, -0.72), (0.6, -1), (-0.55, -0.8))
        )
        for m in sweep(path, np.stack([np.stack([a * th, b * hw], 1) for a, b in section], 1), (0, 0, 1)):
            parts.append(('rim', rot(m, (1, 0, 0), k * 2 * math.pi / n)))
    parts += centre(hx)[0]
    pens += centre(hx)[1]
    for k in range(n):
        t = np.linspace(0, 1, 7)
        rad = lerp(0.050, rr - 0.014, t)
        px = hx + (0.86 * w - hx) * t**2.2 + 0.014
        for g in (-1, 1):
            a = 0.20 * t + k * 2 * math.pi / n + g * lerp(0.016, 0.011, t) / rad
            pens.append((np.c_[px, rad * np.cos(a), rad * np.sin(a)], 1, 'detail'))
    return parts, pens


def centre(hx):
    """hub and centre nut of a rim"""
    hub = lathe([(hx + 0.012, 0), (hx + 0.012, 0.040), (hx, 0.056), (hx - 0.05, 0.058)])
    nut = lathe([(hx + 0.040, 0), (hx + 0.040, 0.020), (hx + 0.036, 0.024), (hx + 0.012, 0.026)], 6)
    return [('rim', hub), ('metal', nut)], [(ring(hx + 0.012, 0.040), 1, 'outline'), (ring(hx + 0.04, 0.024), 1, 'outline')]


def ring(x, r):
    """a circle round the axle"""
    a = np.linspace(0, 2 * np.pi, 41)
    return np.c_[0 * a + x, r * np.cos(a), r * np.sin(a)]


def wheel(W, name, dish, face=spokes, brake=(-0.085, -0.055)):
    """a left-hand wheel with its brake. W = dict(x, y, z of the hub, r radius, w width); name F or R; dish: how deep the hub sits; face: draws
    what is inside the rim, like spokes(); brake: where the disc sits, measured from the hub's face"""
    r, w = W['r'], W['w'] / 2
    rr = r - 0.084
    c = (W['x'], W['y'], W['z'])
    t = lathe(bspl([(x * w, q, 0) for x, q in tyre(W)], np.linspace(0, 12, int(26 * FINE) + 1))[:, :2])
    t = t if np.sum(t[1][:, 1:] * t[0][:, 1:]) > 0 else (t[0], -t[1], t[2][:, ::-1])
    lip = [
        (0.90 * w, rr - 0.004),
        (0.975 * w, rr - 0.002),
        (0.985 * w, rr + 0.006),
        (0.965 * w, rr + 0.010),
        (0.93 * w, rr + 0.010),
    ]
    parts = [
        ('rubber', t),
        ('rim', lathe(lip)),
        ('rim', inward(lathe([(0.90 * w, rr - 0.004), (0.72 * w, rr - 0.012), (0.55 * w, rr - 0.022)]))),
        ('rim', inward(lathe([(k * w, rr - 0.022) for k in (0.55, 0.2, -0.3, -0.9)]))),
    ]
    hx = 0.90 * w - dish
    inner, pens = face(hx, w, rr)
    for mat, m in parts + inner:
        add('wheel_' + name, mat, move(m, c))
    a, b = brake
    disc = lathe([(hx + b, 0.06), (hx + b, rr - 0.045), (hx + a, rr - 0.045), (hx + a, 0.06)], 40)
    arc = lambda r, a, b, n: [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.linspace(a, b, n))]
    caliper = prism(arc(rr - 0.030, 20, 85, 9) + arc(rr - 0.105, 85, 20, 6), 'x', hx + a - 0.02, hx + b + 0.02)
    add('brake_' + name, 'metal', move(disc, c))
    add('brake_' + name, 'paint2', move(caliper, c))
    pens = [(ring(w * 0.97, r - 0.012), 3, 'outline'), (ring(0.98 * w, rr + 0.008), 2, 'outline')] + pens
    for p, k, kind in pens:
        ink('wheel_' + name, p + A(c), k, kind, False, edge=kind == 'outline' and k < 3)


# ------------------------------------------------------------------ the driver: 1.80 m, sculpted as one smooth volume and meshed
def rc(p, a, b, r0, r1):
    a, b = A(a, float), A(b, float)
    e = b - a
    h = np.clip((p - a) @ e / (e @ e), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * e, axis=1) - (r0 + (r1 - r0) * h)


def el(p, c, r):
    q = p - A(c, float)
    r = A(r, float)
    a, b = np.linalg.norm(q / r, axis=1), np.linalg.norm(q / r**2, axis=1)
    return a * (a - 1) / np.maximum(b, 1e-6)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h**3 * k / 6


def nets(f, lo, hi, h, it=4):
    """surface nets: one vertex per crossed cell, pulled onto f = 0, normals from the field itself"""
    lo, hi = A(lo, float), A(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1)
    D = f(g.reshape(-1, 3)).reshape(n)
    s = D < 0
    m = n - 1
    S = np.zeros(m)
    C = np.zeros((*m, 3))
    for ax in range(3):
        for a in (0, 1):
            for b in (0, 1):
                o = [slice(0, -1)] * 3
                q = [i for i in range(3) if i != ax]
                o[q[0]] = slice(a, n[q[0]] - 1 + a)
                o[q[1]] = slice(b, n[q[1]] - 1 + b)
                o0, o1 = list(o), list(o)
                o1[ax] = slice(1, n[ax])
                d0, d1 = D[tuple(o0)], D[tuple(o1)]
                x = (d0 < 0) != (d1 < 0)
                t = np.where(x, d0 / np.where(x, d0 - d1, 1), 0)
                c = np.zeros((*m, 3))
                c[..., ax] = t
                c[..., q[0]] = a
                c[..., q[1]] = b
                C += c * x[..., None]
                S += x
    on_ = S > 0
    idx = -np.ones(m, int)
    idx[on_] = np.arange(on_.sum())
    V = lo + h * (np.argwhere(on_) + C[on_] / S[on_][:, None])
    F = []
    for ax in range(3):
        q = [(ax + 1) % 3, (ax + 2) % 3]
        o = [slice(1, m[i]) for i in range(3)]
        o[ax] = slice(0, m[ax])
        a = s[tuple(slice(o[i].start, o[i].stop) for i in range(3))]
        o1 = [slice(o[i].start + (i == ax), o[i].stop + (i == ax)) for i in range(3)]
        b = s[tuple(o1)]
        w = np.argwhere(a != b) + A([o[i].start for i in range(3)])
        u, v = np.eye(3, dtype=int)[q[0]], np.eye(3, dtype=int)[q[1]]
        k = [idx[tuple((w - i * u - j * v).T)] for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
        F += [np.stack([k[0], k[1], k[2]], 1), np.stack([k[0], k[2], k[3]], 1)]
    return settle(f, V, np.concatenate(F), it)


def settle(f, V, F, it=3):
    e = 5e-4
    gr = lambda V: np.stack([(f(V + e * np.eye(3)[i]) - f(V - e * np.eye(3)[i])) / (2 * e) for i in range(3)], 1)
    for _ in range(it):
        g = gr(V)
        V = V - np.clip(f(V) / np.maximum((g * g).sum(1), 0.2), -0.004, 0.004)[:, None] * g
    return wind((V, unit(gr(V)), F))


def thin(m, f, target):
    """collapse to about `target` triangles, then settle back onto the sculpture"""

    me = bpy.data.meshes.new('t')
    me.from_pydata(m[0].tolist(), [], m[2].tolist())
    ob = bpy.data.objects.new('t', me)
    bpy.context.scene.collection.objects.link(ob)
    d = ob.modifiers.new('d', 'DECIMATE')
    d.ratio = target / len(m[2])
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    ev.calc_loop_triangles()
    V = np.empty(len(ev.vertices) * 3)
    ev.vertices.foreach_get('co', V)
    F = np.empty(len(ev.loop_triangles) * 3, np.int32)
    ev.loop_triangles.foreach_get('vertices', F)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return settle(f, V.reshape(-1, 3), F.reshape(-1, 3).astype(int), 2)


def bend(S, W, a, b, hint):
    """where a limb with parts of length a and b bends on its way from S to W: towards `hint`"""
    d = np.linalg.norm(W - S)
    if d > a + b:
        raise ValueError('out of reach: %.0f cm to go, and his limb is %.0f cm long' % (d * 100, (a + b) * 100))
    n = (W - S) / d
    s = (a * a - b * b + d * d) / (2 * d)
    e = A(hint, float)
    e -= n * (e @ n)
    return S + n * s + e / np.linalg.norm(e) * math.sqrt(a * a - s * s)


HIPS, SPINE = (
    A([0, 0.335, 0.070]),
    unit(A([[0, 0.46, -0.308]]))[0],
)  # the pose he is sculpted in: middle of the hips, line of the back
CHEST, HEAD = A([0, -SPINE[2], SPINE[1]]), A([0, 0.966, -0.180])  # where his chest looks; middle of the helmet


class Driver:
    """A real person at the wheel, in overalls, gloves, belts, neck restraint and helmet. x: how far left of the middle he sits. hub, column:
    middle of the steering wheel and the direction from there to his chest. Left alone he sits as in a low sports car, 34 degrees back from
    upright; hips, lean, knees, feet and head put him into another one, and belts, collar and seat go along. knees=None works them out from his
    legs, 44 and 43 cm. pan: height of a thin seat pan on which he sits flat, for a car without room for a cushion. All points are measured from his own middle, x to his left; hub is a place in the car.
    """

    def __init__(
        s,
        x,
        hub,
        column,
        hips=None,
        lean=None,
        knees=(0.140, 0.505, 0.470),
        feet=(0.120, 0.290, 0.840),
        head=None,
        wheel=0.150,
        elbows=(0.50, -0.86, 0),
        wrist=None,
        grip=None,
        pan=None,
    ):
        s.x, s.wheel, s.hub, s.column = x, wheel, A(hub, float), unit(A([column], float))[0]
        s.pan = pan
        s.moved = hips is not None or lean is not None
        s.hips = HIPS if hips is None else A(hips, float)
        s.spine = SPINE if lean is None else A([0, math.cos(math.radians(lean)), -math.sin(math.radians(lean))])
        s.chest = A([0, -s.spine[2], s.spine[1]])
        s.turn = np.outer(SPINE, s.spine) + np.outer(CHEST, s.chest) + np.diag([1.0, 0, 0])
        s.head = s.torso(HEAD) if head is None else A(head, float)
        s.hip, s.ankle, s.shoulder = s.hips + A([0.092, 0, 0]), A(feet, float), s.torso((0.182, 0.732, -0.214))
        s.knee = bend(s.hip, s.ankle, 0.437, 0.428, (0.16, 1, 0)) if knees is None else A(knees, float)
        # his left hand holds the rim at three o'clock: directions outwards, along the rim, towards him
        s.grip = [A(v, float) for v in grip or ((1, 0, 0), (0, -s.column[2], s.column[1]), s.column)]
        s.hold = s.hub - A([s.x, 0, 0]) + A([s.wheel, 0, 0])
        s.wrist = s.hold + A([0.030, -0.0756, 0.0319]) @ A(s.grip) if wrist is None else A(wrist, float)
        s.elbow = bend(s.shoulder, s.wrist, 0.300, 0.270, elbows)

    def torso(s, p):
        """carry a point of the sculpting pose along with his back"""
        return (A(p, float) - HIPS) @ s.turn + s.hips if s.moved else A(p, float)

    def along(s, v):
        """the same for a direction"""
        return A(v, float) @ s.turn if s.moved else A(v, float)

    def skull(s, p):
        """the same for a point on his helmet, which stays level"""
        return s.head + (A(p, float) - HEAD) if s.moved else A(p, float)

    def neck(s):
        """where his head turns, in the car"""
        return tuple(A([s.x, 0, 0]) + s.torso((0, 0.815, -0.215)))

    def suit(s, P):
        """distance to his overalls"""
        p = P.copy()
        p[:, 0] = np.abs(p[:, 0])
        u, w = (p - s.hips) @ s.spine, (p - s.hips) @ s.chest
        T = np.c_[p[:, 0], u, w]
        g = lambda c, r: np.exp(-((p - A(c)) ** 2).sum(1) / r**2)
        # torso, in its own directions: hips, belly, ribs, chest, shoulders, waist
        d = el(T, (0, 0.010, 0.004), (0.172, 0.140, 0.122))
        d = smin(d, el(T, (0, 0.180, -0.002), (0.156, 0.175, 0.110)), 0.07)
        d = smin(d, el(T, (0, 0.350, 0), (0.172, 0.170, 0.124)), 0.06)
        d = smin(d, el(T, (0.072, 0.400, 0.064), (0.092, 0.080, 0.046)), 0.07)
        d = smin(d, rc(p, s.torso((0.01, 0.790, -0.250)), s.torso((0.152, 0.756, -0.226)), 0.056, 0.056), 0.05)
        d = smin(d, rc(T, (0.120, 0.390, -0.03), (0.092, 0.130, -0.01), 0.072, 0.060), 0.05)
        # arms
        arm = smin(el(p, s.shoulder, (0.070, 0.072, 0.070)), rc(p, s.shoulder, s.elbow, 0.058, 0.046), 0.04)
        e = unit((s.elbow - s.shoulder)[None])[0]
        k = unit((s.wrist - s.elbow)[None])[0]
        arm = smin(arm, el(p - lerp(s.shoulder, s.elbow, 0.45), (0, 0.006, 0.010), (0.054, 0.085, 0.060)), 0.04)
        belly = lerp(s.elbow, s.wrist, 0.30)
        fore = smin(rc(p, s.elbow, belly, 0.044, 0.049), rc(p, belly, s.wrist - k * 0.012, 0.049, 0.035), 0.02)
        arm = smin(arm, fore, 0.022)
        d = smin(d, arm, 0.034)
        # legs, neck
        leg = smin(rc(p, s.hip, s.knee, 0.092, 0.060), rc(p, s.knee, s.ankle, 0.060, 0.043), 0.03)
        leg = smin(leg, rc(p, s.ankle, s.ankle + A([0, -0.03, 0.15]), 0.046, 0.036), 0.02)
        d = smin(d, leg, 0.05)
        d = smin(d, rc(p, s.torso((0, 0.770, -0.238)), s.skull((0, 0.885, -0.206)), 0.060, 0.054), 0.035)
        # folds: at the elbow, the waist, the armpit, the knee and the hip
        wave = lambda t, length, phase=0: np.sin(t * 2 * np.pi / length + phase)
        pit = s.torso((0.140, 0.665, -0.165))
        fold = 0.0075 * g(s.elbow + A([-0.02, 0.02, 0.0]), 0.080) * wave((p - s.elbow) @ e, 0.036)
        fold = fold + 0.0060 * g(s.elbow + k * 0.07, 0.06) * wave((p - s.elbow) @ k, 0.040, 1)
        waist = 0.0085 * np.exp(-(((u - 0.085) / 0.075) ** 2)) * sstep(-0.02, 0.06, w) * wave(u + 0.22 * p[:, 0], 0.046)
        fold += waist + 0.0065 * g(pit, 0.095) * wave((p - pit) @ s.along([0.45, 0.40, 0.80]), 0.040)
        knee = 0.0050 * g(s.knee + A([0, -0.03, -0.05]), 0.09) * wave(p @ A([0, 0.3, 0.95]), 0.042)
        fold += knee + 0.0045 * g(s.hip + A([0, 0.05, 0.10]), 0.08) * wave(p @ A([0.5, 0.2, 0.84]), 0.044)
        return d - fold if s.pan is None else smax(d - fold, s.pan - p[:, 1], 0.030)

    def glove(s, P):
        """distance to his left glove, closed round the rim"""
        q = P - s.hold
        R, T, C = s.grip
        p = np.c_[q @ R, q @ T, q @ C]
        w = s.wrist - s.hold
        w = A([w @ R, w @ T, w @ C])
        b = s.elbow - s.wrist
        b = unit(A([[b @ R, b @ T, b @ C]]))[0]
        d = el(p, (0.031, -0.002, 0.014), (0.0175, 0.045, 0.035))
        d = smin(d, rc(p, (0.034, -0.030, 0.022), w, 0.029, 0.037), 0.025)
        d = smin(d, rc(p, w - b * 0.004, w + b * 0.060, 0.0440, 0.0500), 0.014)
        fingers = ((0.0315, 0.0105, 0.0262), (0.0105, 0.0108, 0.0270), (-0.0105, 0.0105, 0.0266), (-0.0300, 0.0092, 0.0250))
        for t, r, rho in fingers:
            c = [
                (rho * 1.12 * math.cos(math.radians(a)), t + 0.0002 * a * (t > 0) * 0.1, -rho * math.sin(math.radians(a)))
                for a in (-38, 18, 88, 150, 205)
            ]
            f = np.minimum.reduce([rc(p, c[i], c[i + 1], r * (1.06 - 0.04 * i), r * (1.02 - 0.04 * i)) for i in range(4)])
            d = smin(d, f, 0.007)
        th = [(0.028, -0.012, 0.034), (0.020, 0.022, 0.036), (0.000, 0.044, 0.029), (-0.014, 0.056, 0.018)]
        f = np.minimum.reduce([rc(p, th[i], th[i + 1], 0.0135 - 0.001 * i, 0.0125 - 0.001 * i) for i in range(3)])
        return smin(d, f, 0.010)

    def helmet(s, P):
        """distance to his helmet"""
        p = P - s.head
        d = el(p, (0, 0.017, -0.018), (0.1250, 0.1180, 0.1470))
        d = smin(d, el(p, (0, -0.062, 0.040), (0.098, 0.066, 0.122)), 0.070)
        d = smin(d, el(p, (0, -0.055, -0.045), (0.112, 0.078, 0.108)), 0.060)
        r = p - A([0, 0.052, -0.150])
        c, z = math.cos(0.30), math.sin(0.30)
        r = np.c_[r[:, 0], r[:, 1] * c - r[:, 2] * z, r[:, 1] * z + r[:, 2] * c]
        d = smin(d, el(r, (0, 0, 0), (0.078, 0.017, 0.042)), 0.034)  # small spoiler
        k = -0.127 - p[:, 1]
        h = np.maximum(0.012 - np.abs(d - k), 0) / 0.012
        return np.maximum(d, k) + h**3 * 0.012 / 6

    def sculpt(s):
        """the three volumes, meshed; kept in a cache because it takes a few seconds"""
        import inspect, hashlib, tempfile

        k = 2.1 if FINE > 1.2 else 0.62 if FINE < 0.9 else 1.0
        recipe = [s.suit, s.glove, s.helmet, s.sculpt, nets, settle, thin, rc, el, smin]
        pose = {n: np.round(v, 9).tolist() for n, v in vars(s).items() if isinstance(v, (float, list, np.ndarray))}
        key = hashlib.md5((str(k) + ''.join(inspect.getsource(f) for f in recipe) + str(pose)).encode()).hexdigest()[:12]
        c = os.path.join(tempfile.gettempdir(), 'driver_%s.npz' % key)
        if os.path.exists(c):
            z = np.load(c)
            return [tuple(z['%s%d' % (c, i)] for c in 'VNF') for i in range(3)]
        lo, hi = A([-0.40, 0.16, -0.42]), A([0.40, 0.93, 1.06])
        G = s.hold - A([0.150, 0, 0])
        a, b = G + A([0.09, -0.13, -0.13]), G + A([0.27, 0.10, 0.08])
        if s.moved:  # boxes that hold all of him: 12 cm of room round every joint, 6 round the hand
            j = A([s.hip, s.knee, s.ankle, s.ankle + A([0, 0, 0.12]), s.elbow, s.wrist, s.shoulder, s.torso((0, 0.79, -0.25))])
            lo, hi = j.min(0) - 0.12, j.max(0) + 0.12
            lo[0] = -hi[0]
            hi[1] = max(hi[1] - 0.10, s.head[1] - 0.036)
            j = A([s.hold, s.wrist, s.wrist + unit((s.elbow - s.wrist)[None])[0] * 0.05])
            a, b = j.min(0) - 0.062, j.max(0) + 0.062
        r = [
            thin(nets(s.suit, lo, hi, 0.0125), s.suit, int(4700 * k)),
            thin(nets(s.glove, a, b, 0.0042), s.glove, int(680 * k)),
            thin(nets(s.helmet, s.head - A([0.14, 0.15, 0.21]), s.head + A([0.14, 0.15, 0.19]), 0.0085), s.helmet, int(1350 * k)),
        ]
        np.savez(c, **{'%s%d' % (n, i): m[j] for i, m in enumerate(r) for j, n in enumerate('VNF')})
        return r

    def seat(s, x):
        """a bucket seat that fits him, with its middle at x in the car"""
        thigh = [(0, 0.330, 0.330), (0, 0.262, 0.200), (0, 0.226, 0.060), (0, 0.252, -0.070)]
        back = [(0, 0.400, -0.165), (0, 0.600, -0.290), (0, 0.800, -0.410), (0, 0.930, -0.475)]
        if s.moved:  # the cushion follows his thighs, the shell his back
            rise = lambda k, h: math.atan2(k[1] - h[1], k[2] - h[2])
            a = rise(s.knee, s.hip) - rise((0, 0.505, 0.470), HIPS)
            c, k = math.cos(a), math.sin(a)
            thigh = [
                s.hips + A([0, (y - HIPS[1]) * c + (z - HIPS[2]) * k, (z - HIPS[2]) * c - (y - HIPS[1]) * k]) for _, y, z in thigh
            ]
            back = [s.torso(p) for p in back]
        if s.pan is not None:
            thigh = [A([0, max(y, s.pan), z]) for _, y, z in thigh]
        p = bspl(A(thigh + back, float) + A([x, 0, 0]), np.linspace(0, 7, 15))
        t = np.linspace(0, 1, 15)
        w = np.interp(t, [0, 0.4, 0.75, 1], [0.21, 0.22, 0.23, 0.13])
        b = np.interp(t, [0, 0.3, 0.8, 1], [0.05, 0.09, 0.10, 0.02])
        k = -0.05 if s.pan is None else -0.010
        section = ((-1, 1, 0), (-0.80, 0, 0), (0.80, 0, 0), (1, 1, 0), (1, 0, k), (-1, 0, k))
        return sweep(p, np.stack([np.stack([k * w, j * b + i], 1) for k, j, i in section], 1), (0, 0.6, 0.8))

    def steer(s):
        """the steering wheel: rim, three spokes, boss and column"""
        one = lambda mat, m: add('steering', mat, m, False)
        across, up = A([1.0, 0, 0]), np.cross(s.column, A([1.0, 0, 0])) * -1
        t = np.linspace(0, 2 * np.pi, 25)
        rim = s.hub + s.wheel * (np.cos(t)[:, None] * across + np.sin(t)[:, None] * up)
        one('fabric', tube(rim, 0.013, 7))
        ink('steering', rim, 2, 'outline', False)
        for a in (0, 180, 270):
            d = math.cos(math.radians(a)) * across + math.sin(math.radians(a)) * up
            one('carbon', tube([s.hub, s.hub + d * s.wheel * 0.5, s.hub + d * (s.wheel - 0.005)], [0.016, 0.010, 0.010], 6))
        one('carbon', tube([s.hub + s.column * 0.016, s.hub, s.hub - s.column * 0.16], [0.034, 0.034, 0.018], 10))
        one('carbon', tube([s.hub + s.column * 0.0165, s.hub + s.column * 0.016], [0.0005, 0.034], 10))

    def sit(s):
        """put him on the bench, with his steering wheel"""
        s.steer()
        lin = np.linspace
        X = A([s.x, 0, 0])
        T, along = s.torso, s.along
        one = lambda n, mat, ms: [add(n, mat, move(m, X), False) for m in (ms if isinstance(ms, list) else [ms])]
        both = lambda n, mat, m: one(n, mat, [m, mirror(m)])
        body, hand, helm = s.sculpt()
        e = 1e-3
        gs = lambda p: unit(np.stack([s.suit(p + e * np.eye(3)[i]) - s.suit(p - e * np.eye(3)[i]) for i in range(3)], 1))

        def onto(p):
            """down (or up) to the suit"""
            for _ in range(6):
                p = p - gs(p) * s.suit(p)[:, None]
            return p

        def lay(pts, off=0.004):
            """a line laid on the suit"""
            p = onto(bspl(pts, lin(0, len(pts) - 1, 7 * len(pts))))
            n = gs(p)
            n = unit(n + 0.5 * np.roll(n, 1, 0) + 0.5 * np.roll(n, -1, 0))
            return p + n * off, n

        def ribbon_on(pts, w, off, edge=True):
            """a strap that hugs the suit across its whole width"""
            p, n = lay(pts, 0)
            side = unit(np.cross(unit(np.gradient(p, axis=0)), n))
            R = [onto(p + side * k) for k in lin(-w, w, 5)]
            M = [gs(r) for r in R]
            q = A([r + m * (off if abs(k) < 2 else off * 0.6) for k, r, m in zip(range(-2, 3), R, M)])
            N = A([unit(0.5 * m + 0.5 * n) for m in M])
            return [strip(q, N)] + (
                [strip([q[0] - N[0] * (off + 0.004), q[0]], -side), strip([q[-1], q[-1] - N[-1] * (off + 0.004)], side)]
                if edge
                else []
            )

        one('driver', 'fabric', body)
        both('driver', 'paint2', hand)
        # a stripe down the outside of each arm
        S, L, W = s.shoulder, s.elbow, s.wrist
        o = A([0.075, 0.035, 0])
        arm = [
            S + A([-0.045, 0.085, 0]),
            S + A([0.035, 0.075, 0]),
            lerp(S, L, 0.35) + o,
            lerp(S, L, 0.7) + o,
            L + A([0.060, 0.010, -0.010]),
            lerp(L, W, 0.3) + o,
            lerp(L, W, 0.62) + o,
            lerp(L, W, 0.80) + o,
        ]
        both('driver', 'paint2', ribbon_on(arm, 0.016, 0.0016, False)[0])
        # belts: over the shoulders, across the lap, between the legs, all to one buckle
        strap = lambda pts, w=0.022, off=0.004: ribbon_on(pts, w, off)
        bk = lay([T((0, 0.44, 0.10)), T((0, 0.43, 0.11)), T((0, 0.42, 0.12))])[0][7]
        nb = along(unit(A([[0, 0.55, 0.83]]))[0])
        shoulder = [
            T((0.088, 0.800, -0.300)),
            T((0.086, 0.822, -0.235)),
            T((0.082, 0.760, -0.130)),
            T((0.070, 0.645, -0.03)),
            T((0.045, 0.540, 0.05)),
            bk + along([0.018, 0.012, 0]),
        ]
        lap = [bk + A([0.02, 0, 0]), T((0.09, 0.42, 0.12)), T((0.150, 0.375, 0.10)), T((0.178, 0.320, 0.04))]
        legs = [bk + along([0.010, -0.012, 0.01]), T((0.022, 0.40, 0.17)), T((0.030, 0.345, 0.20))]
        for m in strap(shoulder) + strap(lap, 0.020, 0.0085) + strap(legs, 0.015, 0.0085):
            both('driver', 'belt', m)
        m = lathe([(0.014, 0), (0.014, 0.020), (0.010, 0.027), (-0.004, 0.027)], 18)
        a = unit(np.cross(nb, A([1.0, 0, 0]))[None])[0]
        f = lambda v: v[:, :1] * nb + v[:, 1:2] * A([1.0, 0, 0]) + v[:, 2:] * a
        one('driver', 'metal', (f(m[0]) + bk + nb * 0.004, f(m[1]), m[2]))
        # neck restraint: yoke over the shoulders, collar behind the neck, two tethers to the helmet
        yoke = [T((0.098, 0.838, -0.275)), T((0.100, 0.842, -0.225)), T((0.096, 0.800, -0.150)), T((0.088, 0.735, -0.092))]
        bar = [(-0.024, -0.006), (0.024, -0.006), (0.024, 0.006), (-0.024, 0.006)]
        both('driver', 'carbon', join(*sweep(bspl(yoke, lin(0, 3, 12)), bar, along([0, 0.7, 0.7]))))
        t = np.radians(lin(98, 262, 17))
        w = lambda r, h: T(np.c_[r * np.sin(t), 0 * t + h, -0.215 + r * np.cos(t)])
        q = [w(0.104, 0.815), w(0.112, 0.872), w(0.119, 0.870), w(0.113, 0.812)]
        o, up = along(np.c_[np.sin(t), 0 * t, np.cos(t)]), along([0, 1.0, 0])
        one(
            'driver', 'carbon', [strip([q[0], q[1]], -o), strip([q[1], q[2]], up), strip([q[2], q[3]], o), strip([q[3], q[0]], -up)]
        )
        both(
            'driver',
            'fabric',
            tube([T((0.100, 0.862, -0.262)), s.skull((0.112, 0.884, -0.232)), s.skull((0.1175, 0.905, -0.205))], 0.0042, 6),
        )
        both('driver', 'metal', move(lathe([(0.006, 0), (0.006, 0.008), (0, 0.010)], 8), s.skull((0.1165, 0.907, -0.203))))
        s.dress(helm, one)

    def dress(s, helm, one):
        """the helmet: visor opening cut out of the shell, dark glass set back 6 mm, chin vent, a stripe over the top"""
        H = s.head
        ang = lambda V: np.c_[0.125 * np.arctan2(V[:, 0], V[:, 2] - H[2]), V[:, 1] - H[1]]
        visor = [
            (-0.172, -0.006),
            (-0.128, -0.034),
            (0.128, -0.034),
            (0.172, -0.006),
            (0.166, 0.030),
            (0.112, 0.054),
            (-0.112, 0.054),
            (-0.166, 0.030),
        ]
        visor = rounded(visor, 0.014)
        g = lambda V: sdf(ang(V), visor)
        sg = []
        shell, eye = split(helm, g, sg)
        for p, n in chain(sg, 0.012):
            b, l = rim(p, n, g, 0.0022, 0.0125)
            one('driver_head', 'helmet', b)
            one('driver_head', 'gap', l)
            ink('driver_head', p + A([s.x, 0, 0]), 2, 'outline', False, edge=True)
        one('driver_head', 'glass', sink(eye, 0.0060))
        one('driver_head', 'gap', sink(eye, 0.012))
        sg = []
        vent = rounded([(-0.050, -0.094), (0.050, -0.094), (0.040, -0.072), (-0.040, -0.072)], 0.008)
        g = lambda V: np.where(V[:, 2] > H[2], sdf(ang(V), vent), 1.0)
        shell, w = split(shell, g, sg)
        for p, n in chain(sg, 0.012):
            b, l = rim(p, n, g, 0.0015, 0.006)
            one('driver_head', 'helmet', b)
            one('driver_head', 'gap', l)
        one('driver_head', 'gap', sink(w, 0.0055))
        band = lambda V: np.where(V[:, 1] > H[1] + 0.045, 0.017 - np.abs(V[:, 0]), -1.0)
        a, b = split(shell, band)
        one('driver_head', 'paint', a)
        one('driver_head', 'helmet', b)


# ------------------------------------------------------------------ a car, as far as the shop has to know it
class Car:
    """name: also the name of its files. build(q): puts it on the bench. front, rear: its left wheels, dict(x, y, z of the hub, r radius, w width).
    driver: a Driver. skins(): the uncut skin again, very fine, as a list of meshes that meet only along hard lines. door(V): below zero on the
    left door. hinge: where that door turns. More can be given by name: swing (how far the doors lift and how far they lean out, in radians; a
    door that stands above its hinge has to lean the other way, below zero), models (density, detail of everything round), skin_materials (what lies on the skin and takes its normals), sealed (parts that must stay inside the skin), page (for
    its portraits, see studio.py), and arms: rods and wishbones between body and hub that move with the wheel, each a node of its own. An arm is
    dict(at=its place on the body, to=its place on the hub, hub='F' or 'R', turns=True if that end also turns with the steering, share=how much
    of the wheel's way up and down it follows)."""

    def __init__(s, name, build, front, rear, driver, skins, door, hinge, **more):
        s.name, s.build, s.front, s.rear, s.driver, s.skins, s.door, s.hinge = name, build, front, rear, driver, skins, door, hinge
        s.models = {name: (1.22, 1.75), name + '_lo': (0.65, 0.74)}
        s.skin_materials = ('paint', 'glass', 'gap')
        s.sealed = ('engine', 'cabin', 'driver', 'driver_head', 'steering', 'brake_F', 'brake_R', 'glass')
        s.arms = {}
        s.swing = (1.18, 0.22)
        s.file = os.path.basename(build.__code__.co_filename)
        vars(s).update(more)

    def make(s, q, fine):
        """the whole car as a list of pieces (node, material, mesh)"""
        start(fine)
        s.build(q)
        return PARTS

    def pivots(s):
        """the point about which each part turns"""
        x, y, z = s.hinge
        still = (0, 0, 0)
        p = dict(body=still, door_L=(x, y, z), door_R=(-x, y, z), wing=still, glass=still, cabin=still, driver=still)
        p.update(driver_head=s.driver.neck(), steering=tuple(s.driver.hub), engine=still)
        for k, W in (('F', s.front), ('R', s.rear)):
            p['wheel_' + k] = p['brake_' + k] = (W['x'], W['y'], W['z'])
        p.update({k: a['at'] for k, a in s.arms.items()})
        return p

    def travel(s, node, m, steer=0.0, up=0.0):
        """a mesh of a left-hand wheel, brake or arm when that wheel is steered (degrees) and has risen (metres), as the game moves it"""
        a = s.arms.get(node)
        W = s.front if (a['hub'] if a else node[-1]) == 'F' else s.rear
        hub, rise, w = A([W['x'], W['y'], W['z']]), A([0, up, 0]), math.radians(steer) if W is s.front else 0.0
        if not a:
            return move(rot(m, (0, 1, 0), w, hub), rise)
        at, to = A(a['at'], float), A(a['to'], float)
        end = rot((to[None], to[None], 0), (0, 1, 0), w, hub)[0][0] if a.get('turns') else to
        shift = A([end[0] - to[0], 0, 0])  # a track rod slides in and out of the body
        p, q = to - at, end + rise * a.get('share', 1) - at - shift
        axis = np.cross(p, q)
        size = np.linalg.norm(q) / np.linalg.norm(p)
        angle = math.atan2(np.linalg.norm(axis), p @ q)
        v, n, f = rot(m, axis, angle, at) if angle > 1e-9 else m
        return (v - at) * size + at + shift, n, f

    def axes(s, node):
        """its own directions, as columns: the steering wheel turns about +z, which points along the column to the driver"""
        z, x = s.driver.column, A([-1.0, 0, 0])
        return np.stack([x, np.cross(z, x), z], 1) if node == 'steering' else np.eye(3)


def load(name):
    """a car by its name"""
    return importlib.import_module({'ray': 'car'}.get(name, name)).CAR


def swing(parts, car, angle):
    """open both doors as the game does it, a lean and a lift together; angle: how far the larger of the two has come, in degrees"""
    if not angle:
        return parts
    P = car.pivots()
    lift, lean = car.swing
    way = min(1, math.radians(angle) / max(lift, abs(lean)))
    turn = lambda n, m: rot(rot(m, (0, 0, 1), way * (lean if n == 'door_L' else -lean), P[n]), (1, 0, 0), way * lift, P[n])
    return [(n, k, turn(n, m) if n[:4] == 'door' else m) for n, k, m in parts]


def count(parts):
    """triangles by node"""
    n = {}
    for node, mat, m in parts:
        if node[0] != '_':
            n[node] = n.get(node, 0) + len(m[2])
    return n


# ------------------------------------------------------------------ pictures
# fmt: off
VIEWS = dict(chase=((2.2, 1.9, -5.5), (.05, .60, -.35), 50), front34=((2.75, .80, 4.75), (.10, .52, .15), 47), side=((11, .95, -.09), (0, .66, -.09), 28.3), top=((0, 12, -.08), (0, 0, -.08), 24.5), front=((0, .85, 9), (0, .68, 0), 20.5), rear=((0, 1.05, -9), (0, .72, 0), 20.5),
             chase0=((0, 1.9, -5.5), (0, .62, -.35), 46), rear34=((-3.4, .95, -4.6), (0, .60, -.35), 46), low=((3.6, .55, 3.0), (0, .50, .25), 50), garage=((2.55, 1.25, 1.75), (.35, .62, .0), 38), game=((.9, 2.0, -5.6), (0, .75, .6), 89.2), real=((2.2, 1.9, -5.5), (0, .75, 0), 85))      # eye, target, width of view; a car adds its own
COL = dict(paint=((.55, .035, .012), .16, 0, 1), paint2=((.78, .69, .54), .22, 0, 1), carbon=((.040, .041, .045), .36, 0, 0), glass=((.006, .007, .008), .03, 0, 1), lamp_front=((.30, .32, .34), .06, 0, 1), lamp_rear=((.35, .004, .004), .10, 0, 1),
           metal=((.45, .45, .46), .28, 1, 0), rubber=((.034, .034, .035), .55, 0, 0), rim=((.30, .24, .13), .28, 1, 0), fabric=((.075, .077, .082), .85, 0, 0), helmet=((.8, .8, .8), .2, 0, 1), belt=((.42, .022, .012), .95, 0, 0), gap=((.004, .004, .004), .8, 0, 0))      # colour, roughness, metal, lacquer: for pictures only, the game has its own
DYES = dict(red=1, cream=2, straw=3, wood=4, blue=5)                     # cloth that keeps its colour: in the file it is plain fabric, and the blue of its vertex colour says n/15
for k, c in dict(red=(.58, .032, .014), cream=(.88, .79, .62), straw=(.58, .34, .085), wood=(.79, .57, .30), blue=(.028, .11, .26)).items():
    COL['fabric:' + k] = (c, .85, 0, 0)
# fmt: on
plain = lambda mat: mat.split(':')[0]  # the material without its dye


def scene(parts):
    """the pieces as Blender objects, one per material"""

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    by = {}
    for node, mat, m in parts:
        by.setdefault(mat, []).append(m)
    for mat, ms in by.items():
        k = 0
        V, N, F = [], [], []
        for v, n, f in ms:
            V.append(v)
            N.append(n)
            F.append(f + k)
            k += len(v)
        V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F).astype(np.int32)
        b = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1).astype(np.float32)
        me = bpy.data.meshes.new(mat)
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', b(V).ravel())
        me.loops.add(F.size)
        me.loops.foreach_set('vertex_index', F.ravel())
        me.polygons.add(len(F))
        me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
        me.update(calc_edges=True)
        me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        me.normals_split_custom_set_from_vertices(b(N))
        mt = bpy.data.materials.new(mat)
        mt.use_nodes = True
        me.materials.append(mt)
        s.collection.objects.link(bpy.data.objects.new(mat, me))
    return s


def look(s, mode):
    """materials, light and ground for one of the ways of looking: colour, clay, gloss (a horizon to reflect), zebra"""
    for m in bpy.data.materials:
        if m.name == 'ground':
            continue
        c, r, me, co = COL[m.name.strip('!')]
        b = m.node_tree.nodes['Principled BSDF'].inputs
        if mode == 'clay':
            c, r, me, co = (
                ((0.42, 0.41, 0.40), 0.75, 0, 0)
                if m.name in ('paint', 'paint2')
                else (
                    ((0.10, 0.10, 0.105), 0.22 if m.name == 'glass' else 0.6, 0, 0)
                    if m.name != 'rim'
                    else ((0.3, 0.3, 0.3), 0.6, 0, 0)
                )
            )
        if mode in ('gloss', 'zebra') and m.name in ('paint', 'paint2', 'glass'):
            c, r, me, co = (0.006, 0.006, 0.007), 0.02, 0, 0
        b['Base Color'].default_value = (*c, 1)
        b['Roughness'].default_value = r
        b['Metallic'].default_value = me
        b['Coat Weight'].default_value = co
        b['Coat Roughness'].default_value = 0.02
        b['IOR'].default_value = 1.9 if mode in ('gloss', 'zebra') else 1.5
        if m.name in ('lamp_front!', 'lamp_rear'):
            b['Emission Color'].default_value = (1, 0.95, 0.85, 1) if m.name == 'lamp_front!' else (1, 0.03, 0.02, 1)
            b['Emission Strength'].default_value = (4.0 if m.name == 'lamp_front!' else 0.7) if mode == 'colour' else 0
        if m.name == 'glass' and mode == 'colour':
            t = m.node_tree
            o = [n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'][0]
            mx, tr, gl, fr = (t.nodes.new('ShaderNode' + k) for k in ('MixShader', 'BsdfTransparent', 'BsdfGlossy', 'Fresnel'))
            tr.inputs[0].default_value = (0.66, 0.68, 0.70, 1)
            gl.inputs['Roughness'].default_value = 0.015
            fr.inputs[0].default_value = 1.6
            for a, b in (
                (fr.outputs[0], mx.inputs[0]),
                (tr.outputs[0], mx.inputs[1]),
                (gl.outputs[0], mx.inputs[2]),
                (mx.outputs[0], o.inputs[0]),
            ):
                t.links.new(a, b)
    w = bpy.data.worlds.get('w') or bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    N = t.nodes.new
    L = t.links.new
    g, x, o, bg = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeOutputWorld'), N('ShaderNodeBackground')
    L(g.outputs['Generated'], x.inputs[0])
    L(bg.outputs[0], o.inputs[0])
    r = N('ShaderNodeValToRGB')
    mp = N('ShaderNodeMath')
    mp.operation = 'MULTIPLY_ADD'
    L(x.outputs['Z'], mp.inputs[0])
    mp.inputs[1].default_value = mp.inputs[2].default_value = 0.5
    L(mp.outputs[0], r.inputs[0])
    L(r.outputs[0], bg.inputs[0])
    e = r.color_ramp.elements
    st = dict(
        clay=[(0, 0.30), (0.5, 0.45), (0.62, 0.80), (1, 1.05)],
        gloss=[
            (0, 0.02),
            (0.485, 0.05),
            (0.5, 0.10),
            (0.508, 1.25),
            (0.60, 0.80),
            (0.74, 0.28),
            (0.80, 0.10),
            (0.86, 0.10),
            (0.90, 1.5),
            (1, 1.5),
        ],
        colour=[
            (0, 0.05),
            (0.49, 0.10),
            (0.506, 0.46),
            (0.56, 0.26),
            (0.68, 0.08),
            (0.88, 0.07),
            (0.925, 0.10),
            (0.945, 1.8),
            (1, 2.0),
        ],
    )
    if mode == 'zebra':
        r.color_ramp.interpolation = 'CONSTANT'
        ks = [(i / 30, 0.02 if i % 2 else 1.0) for i in range(31)]
    else:
        ks = st[mode]
    while len(e) > 1:
        e.remove(e[0])
    e[0].position = ks[0][0]
    e[0].color = (*[ks[0][1]] * 3, 1)
    for p, v in ks[1:]:
        q = e.new(p)
        q.color = (v, v, v * 1.02, 1)
    if not s.collection.objects.get('ground'):
        me = bpy.data.meshes.new('ground')
        me.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
        gm = bpy.data.materials.new('ground')
        gm.use_nodes = True
        me.materials.append(gm)
        s.collection.objects.link(bpy.data.objects.new('ground', me))
        for n, p, e, z in (('key', (4.5, 3.5, 7), 420, 3.0), ('rim', (-5, 5, 5), 230, 3), ('back', (-1.8, 1.0, -7), 650, 3)):
            l = bpy.data.lights.new(n, 'AREA')
            l.energy = e
            l.size = z
            ob = bpy.data.objects.new(n, l)
            ob.location = p
            s.collection.objects.link(ob)

            ob.rotation_euler = (Vector((0, 0, 0.5)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
            ob.visible_glossy = False
    gc = 0.06 if mode in ('gloss', 'zebra') else 0.50 if mode == 'clay' else 0.42
    q = bpy.data.materials['ground'].node_tree.nodes['Principled BSDF'].inputs
    q['Base Color'].default_value = (gc, gc, gc, 1)
    q['Roughness'].default_value = 0.9


def sheet(parts, modes, views, w, spp, dev, name, cols=2):
    """a contact sheet of several views, rendered with Cycles, one file per mode"""
    s = scene(parts)

    s.render.engine = 'CYCLES'
    c = s.cycles
    out = os.environ.get('DRIFT_OUT', os.path.join(HERE, '..', 'shots'))
    os.makedirs(out, exist_ok=True)
    if dev != 'CPU':
        p = bpy.context.preferences.addons['cycles'].preferences
        p.compute_device_type = dev
        p.get_devices()
        for d in p.devices:
            d.use = d.type == dev
        c.device = 'GPU'
        print('device', dev, p.has_active_device())
        if not p.has_active_device():
            c.device = 'CPU'
    s.render.threads_mode = 'FIXED'
    s.render.threads = 3 if os.name != 'nt' else 8
    c.samples = spp
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 5
    c.diffuse_bounces = 2
    c.glossy_bounces = 4
    c.transparent_max_bounces = 8
    c.use_adaptive_sampling = False
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX' if modes != ['zebra'] else 'Standard'
    s.view_settings.look = 'AgX - Medium High Contrast' if modes != ['zebra'] else 'None'
    hgt = int(w * 0.5625)
    s.render.resolution_x, s.render.resolution_y = w, hgt
    s.render.image_settings.file_format = 'PNG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    print('scene %.1fs' % (time.time() - T0), flush=True)
    for mode in modes:
        look(s, mode)
        rows = -(-len(views) // cols)
        S = np.zeros((rows * hgt, cols * w, 3), np.float32)
        for i, v in enumerate(views):
            p, t, fov = VIEWS[v]
            b = lambda a: Vector((a[0], -a[2], a[1]))
            cam.location = b(p)
            cam.rotation_euler = (b(t) - b(p)).to_track_quat('-Z', 'Y').to_euler() if v != 'top' else (0, 0, math.pi / 2)
            cam.data.angle = math.radians(fov)
            f = os.path.join(out, '_%s_%s.png' % (name, v))
            s.render.filepath = f
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(f)
            a = np.empty(w * hgt * 4, np.float32)
            im.pixels.foreach_get(a)
            bpy.data.images.remove(im)
            os.remove(f)
            y, xx = rows - 1 - i // cols, i % cols
            S[y * hgt : (y + 1) * hgt, xx * w : (xx + 1) * w] = a.reshape(hgt, w, 4)[..., :3]
        im = bpy.data.images.new('sheet', cols * w, rows * hgt)
        im.pixels.foreach_set(np.concatenate([S, np.ones(S.shape[:2] + (1,), np.float32)], 2).ravel())
        im.filepath_raw = os.path.join(out, '%s_%s.jpg' % (name, mode))
        im.file_format = 'JPEG'
        im.save()
        print('->', im.filepath_raw, '%.1fs' % (time.time() - T0), flush=True)


# ------------------------------------------------------------------ clearance: do the wheels ever touch the car?
BUMP, LOCK = (0.04, 0.01, -0.02, -0.05, -0.08), range(-35, 36, 5)


def clearance(parts, car):
    """each wheel is a solid of revolution, so the distance from any point of the body to it is exact: sweep all poses, sample the body every 14 mm or closer"""
    res = []
    for W, name, steer in ((car.front, 'front', LOCK), (car.rear, 'rear', (0,))):
        r, w = W['r'], W['w'] / 2
        pro = bspl([(x * w, q, 0) for x, q in tyre(W)], np.linspace(0, 12, 40))[::-1, :2]
        pro = pro[pro[:, 1] > r - 0.055]
        poly = np.r_[[[-1.05 * w, 0]], pro, [[1.05 * w, 0]]]
        o = A([W['x'], W['y'], W['z']])
        reach = math.hypot(r, 1.05 * w) + 0.05
        pts, tag, names = [], [], []
        for node, mat, m in parts:
            if paired(node) or not len(m[2]):
                continue
            T = m[0][m[2]]
            done = []
            while len(T):
                L = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1)
                C = T.mean(1) - o
                near = (np.hypot(C[:, 0], C[:, 2]) < reach + L) & (np.abs(C[:, 1]) < r + 0.16 + L)
                T, L = T[near], L[near]
                small = L < 0.014
                done.append(T[small].reshape(-1, 3))
                B = T[~small]
                a, b, c = B[:, 0], B[:, 1], B[:, 2]
                T = np.concatenate(
                    [
                        np.stack(q, 1)
                        for q in (
                            (a, (a + b) / 2, (c + a) / 2),
                            ((a + b) / 2, b, (b + c) / 2),
                            ((c + a) / 2, (b + c) / 2, c),
                            ((a + b) / 2, (b + c) / 2, (c + a) / 2),
                        )
                    ]
                )
            P = np.unique(np.round(np.concatenate(done) * 2000), axis=0) / 2000 if done else np.zeros((0, 3))
            if len(P):
                pts.append(P)
                tag.append(np.full(len(P), len(names)))
                names.append((node, mat))
        if not pts:
            print('  %-5s stands free, nothing is near this wheel' % name)
            continue
        P, tag = np.concatenate(pts) - o, np.concatenate(tag)
        best = np.full(len(names), 9.0)
        info = [None] * len(names)
        for s in steer:
            c, k = math.cos(math.radians(s)), math.sin(math.radians(s))
            a = P[:, 0] * c - P[:, 2] * k
            f = P[:, 0] * k + P[:, 2] * c
            ok = np.flatnonzero((np.abs(a) < 1.05 * w + 0.05) & (np.abs(f) < r + 0.05))
            for h in BUMP:
                g = np.c_[a[ok], np.hypot(f[ok], P[ok, 1] - h)]
                n = g[:, 1] < r + 0.05
                i = ok[n]
                d = sdf(g[n], poly)
                for t in np.unique(tag[i]):
                    q = np.flatnonzero(tag[i] == t)
                    j = q[np.argmin(d[q])]
                    if d[j] < best[t]:
                        best[t] = d[j]
                        info[t] = (s, h, tuple((P[i[j]] + o).round(3).tolist()))
        res += [(name, *names[t], float(best[t]), *info[t]) for t in range(len(names)) if info[t]]
    res.sort(key=lambda t: t[3])
    out = {}
    for t in res:
        out.setdefault((t[0], t[1], t[2]), t)
    for t in list(out.values())[:9]:
        print('  %-5s %-9s %-7s %6.1f mm  steer %+3d  height %+.2f  at %s' % (t[0], t[1], t[2], t[3] * 1000, t[4], t[5], t[6]))
    print(
        'clearance: smallest %.1f mm over %d poses (front), %d (rear), %s'
        % (res[0][3] * 1000, len(LOCK) * len(BUMP), len(BUMP), 'OK' if res[0][3] >= 0.008 else 'TOO CLOSE')
    )
    return res[0][3]


# ------------------------------------------------------------------ more checks: nothing floats, nothing pokes through, nothing is inside out
def fine(T, size=0.030):
    """triangles cut into smaller ones until no side is longer than size"""
    done = []
    while len(T):
        long_ = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1) > size
        done.append(T[~long_])
        a, b, c = T[long_].transpose(1, 0, 2)
        x, y, z = (a + b) / 2, (b + c) / 2, (c + a) / 2
        T = np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))])
    return np.concatenate(done)


def moving(parts, car):
    """everything that moves with a wheel, in every pose: does the hub's load (a wing, stays, the upright) or an arm come near the body, does an arm
    touch a wheel or another arm? Joints are left out: 3 cm round the place where an arm is fixed"""
    near = lambda T, p, r: np.linalg.norm(T.mean(1) - A(p, float), axis=1) < r
    faces = lambda sel: fine(np.concatenate([m[0][m[2]] for m in sel])) if sel else np.zeros((0, 3, 3))
    shell = [p for p in parts if p[0] in ('body', 'door_L', 'wing')]
    worst, hits = (9.0, ''), {}

    def touch(a, b, B, what, pose):
        """does a heap of triangles cross another one (b, sorted as B)? remember where"""
        pairs = tree(a).overlap(B) if len(a) else []
        if pairs:
            hits.setdefault(what, (*pose, len(pairs), a[pairs[0][0]].mean(0).round(3).tolist()))

    for k, W, steers in (('F', car.front, LOCK[::2]), ('R', car.rear, (0,))):
        c = A([W['x'], W['y'], W['z']])
        around, hard = (np.concatenate([m[0][m[2]] for _, k, m in shell if k not in no]) for no in ((), ('gap', 'glass')))
        around, hard = around[near(around, c, 1.6)], hard[near(hard, c, 1.6)]
        B, S = tree(around), tree(hard)
        load = faces([m for n, _, m in parts if n == 'brake_' + k])
        hub = np.concatenate([load, faces([m for n, _, m in parts if n == 'wheel_' + k])])
        arms = {n: faces([m for o, _, m in parts if o == n]) for n, a in car.arms.items() if a['hub'] == k}
        go = lambda n, T, pose: car.travel(n, (T.reshape(-1, 3), T.reshape(-1, 3), 0), *pose)[0].reshape(-1, 3, 3)
        for pose in [(a, b) for a in steers for b in BUMP[::2]]:
            L, H = go('brake_' + k, load, pose), go('brake_' + k, hub, pose)
            for q in np.unique(np.round(L.reshape(-1, 3), 2), axis=0).tolist():
                d = B.find_nearest(q)[3]
                if d is not None and d < worst[0]:
                    worst = (d, 'what the %s hub carries, steer %+d, height %+.2f, at %s' % (k, *pose, np.round(q, 2).tolist()))
            touch(L, around, B, 'hub %s, body' % k, pose)
            T = {n: go(n, t, pose) for n, t in arms.items()}
            end = {n: go(n, A([[car.arms[n]['to']] * 3], float), pose)[0, 0] for n in arms}
            Ht = tree(H[near(H, c, 0.6)])
            for n, t in T.items():
                free = t[~near(t, end[n], 0.036)]
                hung = car.arms[n]['at'][0] + (
                    0.03 if n in car.arms and len(arms[n]) > 400 else 0
                )  # wishbones hang on brackets, rods go in through openings
                touch(free[free.mean(1)[:, 0] > hung], hard, S, n + ', body', pose)
                touch(free, H, Ht, n + ', wheel', pose)
                for o in T:
                    if o > n:
                        rest = lambda t: t[~near(t, end[n], 0.036) & ~near(t, end[o], 0.036)]
                        touch(rest(t), T[o], tree(rest(T[o])), n + ', ' + o, pose)
    for k, v in hits.items():
        print('  moving: %s touch at steer %+d, height %+.2f, %d faces, at %s' % (k, *v))
    print(
        'moving: nearest to the body %.1f mm (%s), %d touching %s'
        % (worst[0] * 1000, worst[1], len(hits), 'OK' if not hits and worst[0] > 0.008 else 'TOO CLOSE')
    )


def islands(m):
    """connected pieces of a mesh as lists of triangles; corners at the same place count as one"""
    V, N, F = m
    ids = np.unique(np.round(V * 1e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    f = pieces(ids[F])
    return [V[F[f == k]] for k in np.unique(f)]


def loose(parts, tol=0.001, only=None):
    """pieces that touch (cross, or come within 1 mm) belong together; every piece must hang on the car through such contacts. only: one part by itself"""
    P = [
        (n, m, t) for n, m, k in parts if (only and n == only or not only and not paired(n) and n[-2:] != '_R') for t in islands(k)
    ]
    own = np.concatenate([np.full(len(t), i) for i, (_, _, t) in enumerate(P)])
    T = np.concatenate([t for _, _, t in P])
    B = tree(T)
    par = list(range(len(P)))

    def root(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i

    trees = [tree(t) for _, _, t in P]
    for i, (_, _, t) in enumerate(P):
        for a, b in trees[i].overlap(B):
            if own[b] != i:
                par[root(i)] = root(int(own[b]))
        c = np.unique(
            np.round(
                np.r_[t.reshape(-1, 3), t.mean(1), (t[:, 0] + t[:, 1]) / 2, (t[:, 1] + t[:, 2]) / 2, (t[:, 2] + t[:, 0]) / 2], 4
            ),
            axis=0,
        )
        for q in c[:: max(1, len(c) // 400)].tolist():
            for h in B.find_nearest_range(q, tol):
                if own[h[2]] != i:
                    par[root(i)] = root(int(own[h[2]]))
    r = np.array([root(i) for i in range(len(P))])
    main = np.bincount(r, weights=[len(t) for _, _, t in P], minlength=len(P)).argmax()
    bad = []
    M = tree(T[np.isin(own, np.flatnonzero(r == main))])
    for g in np.unique(r[r != main]):
        k = np.flatnonzero(r == g)
        t = np.concatenate([P[i][2] for i in k])
        d = min(M.find_nearest(q)[3] for q in t.reshape(-1, 3)[:: max(1, len(t) // 200)].tolist())
        bad.append((d, P[k[0]][0], P[k[0]][1], len(k), len(t), tuple(t.reshape(-1, 3).mean(0).round(2).tolist())))
    for b in sorted(bad, reverse=True)[:14]:
        print(
            '  loose: %-11s %-10s %3d piece(s) %5d faces  %5.1f mm from the car  at %s'
            % (b[1], b[2], b[3], b[4], b[0] * 1000, b[5])
        )
    print('loose%s: %d pieces in all, %d floating %s' % (' in ' + only if only else '', len(P), len(bad), 'OK' if not bad else ''))
    return bad


def poke(parts, sealed, tol=0.001):
    """lamps, engine, cabin, driver, brakes: does a corner lie outside the uncut skin?"""
    T = np.concatenate([m[0][m[2]] for m in SKIN])
    N = np.concatenate([m[1][m[2]].mean(1) for m in SKIN])
    B = tree(T)
    bad = {}
    test = [(a, m) for a, m in INSIDE] + [(n + ' ' + m, k) for n, m, k in parts if n in sealed or (n == 'body' and m[:4] == 'lamp')]
    for name, m in test:
        for v in np.unique(np.round(m[0], 4), axis=0):
            v = v * A([1 if v[0] >= 0 else -1, 1, 1])
            l, _, i, d = B.find_nearest(v.tolist())
            s = float((v - A(l)) @ N[i])
            if s > tol and s > bad.get(name, (0,))[0]:
                bad[name] = (s, tuple(v.round(3).tolist()))
    for k, (s, v) in sorted(bad.items(), key=lambda t: -t[1][0])[:12]:
        print('  poke: %-22s sticks out %5.1f mm at %s' % (k, s * 1000, v))
    print('poke: %d parts tested, %d outside %s' % (len(test), len(bad), 'OK' if not bad else ''))
    # nobody and nothing he holds may cross the shell
    faces = lambda nodes: np.concatenate([m[0][m[2]] for n, _, m in parts if n in nodes])
    shell = tree(faces(('body', 'door_L', 'door_R', 'wing', 'glass')))
    for name in ('driver', 'driver_head', 'steering'):
        T = faces((name,))
        hit = tree(T).overlap(shell)
        print(
            'crossing: %s and the shell, %d faces %s'
            % (name, len(hit), 'at %s' % T[hit[0][0]].mean(0).round(2).tolist() if hit else 'OK')
        )
    return bad


def against(parts):
    """how many faces have a corner whose normal points the other way"""
    n = 0
    for _, _, (V, N, F) in parts:
        if len(F):
            a = V[F]
            f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
            l = np.linalg.norm(f, axis=1)
            d = np.einsum('ij,ikj->ik', f, N[F])
            n += int(((d.min(1) < -0.2 * l) & (l > 1e-7)).sum())
    return n


# ------------------------------------------------------------------ export: quantised glTF, and the pen lines
def quat(Q):
    w = math.sqrt(max(0, 1 + Q[0, 0] + Q[1, 1] + Q[2, 2])) / 2
    if w > 1e-3:
        return [(Q[2, 1] - Q[1, 2]) / (4 * w), (Q[0, 2] - Q[2, 0]) / (4 * w), (Q[1, 0] - Q[0, 1]) / (4 * w), w]
    v = [math.sqrt(max(0, 1 + Q[i, i] - Q[(i + 1) % 3, (i + 1) % 3] - Q[(i + 2) % 3, (i + 2) % 3])) / 2 for i in range(3)]
    i = int(np.argmax(v))
    v = [v[i] if j == i else (Q[j, i] + Q[i, j]) / (4 * v[i]) for j in range(3)]
    return v + [0.0]


def weld(ms):
    V = np.concatenate([m[0] for m in ms])
    N = np.concatenate([m[1] for m in ms])
    k = np.cumsum([0] + [len(m[0]) for m in ms[:-1]])
    F = np.concatenate([m[2] + o for m, o in zip(ms, k)])
    key = np.c_[np.round(V * 2e4), np.round(N * 40)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    F = inv.ravel()[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    u, i = np.unique(F, return_inverse=True)
    return V[first][u], N[first][u], i.reshape(-1, 3)


def orient(parts):
    """every piece must face the side one can see: compare how far one sees from its front and from its back, turn it if the back wins"""

    def around(sel):
        V, F = [], []
        [(V.append(m[0]), F.append(m[2] + sum(len(v) for v in V[:-1]))) for _, _, m in sel]
        return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist(), all_triangles=True)

    wh = lambda p: paired(p[0])
    T = {True: around([p for p in parts if wh(p)]), False: around([p for p in parts if not wh(p)])}
    i = np.arange(14) + 0.5
    ph = i * 2.399963
    H_ = np.stack([np.sqrt(i / 14) * np.cos(ph), np.sqrt(i / 14) * np.sin(ph), np.sqrt(1 - i / 14)], 1)
    res, n = [], {}
    for p in parts:
        V, N, F = p[2]
        j = np.unique(np.linspace(0, len(F) - 1, min(40, len(F))).astype(int))
        a = V[F[j]]
        c = a.mean(1)
        f = unit(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]))
        u = unit(np.cross(f, np.where(np.abs(f[:, 1:2]) > 0.9, A([[1.0, 0, 0]]), A([[0, 1.0, 0]]))))
        w = np.cross(f, u)
        s = [0.0, 0.0]
        for side_ in (0, 1):
            g = f if side_ == 0 else -f
            for k in range(len(c)):
                o = Vector(c[k] + g[k] * 0.0015)
                for h in H_:
                    d = T[wh(p)].ray_cast(o, (u[k] * h[0] + w[k] * h[1] + g[k] * h[2]).tolist(), 1.5)[3]
                    s[side_] += 1.5 if d is None else d
        if s[1] > 1.12 * s[0]:
            res.append((p[0], p[1], (V, -N, F[:, ::-1])))
            n[p[0].strip('_'), p[1]] = n.get((p[0].strip('_'), p[1]), 0) + 1
        else:
            res.append(p)
    print('turned', n, flush=True)
    return res


def shade(nodes, rays=40):
    """vertex colours: R how open the place is, G how close to a crisp edge, B glowing lamps and dyes"""

    V, F, k = [], [], 0
    for (node, mat), (v, n, f) in nodes.items():
        if mat != 'glass':
            V.append(v)
            F.append(f + k)
            k += len(v)
        if paired(node) and mat != 'glass':
            V.append(v * A([-1, 1, 1]))
            F.append(f + k)
            k += len(v)
    V.append(A([(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)]))
    F.append(A([(0, 1, 2), (0, 2, 3)]) + k)
    bvh = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist(), all_triangles=True)
    ed = np.concatenate([resample(p, max(2, int(arclen(p)[-1] / 0.004))) for p in EDGE])
    kd = KDTree(len(ed))
    [kd.insert(p, i) for i, p in enumerate(ed.tolist())]
    kd.balance()
    i = np.arange(rays) + 0.5
    ph = i * 2.399963
    ct = np.sqrt(1 - i / rays)
    st = np.sqrt(i / rays)
    H_ = np.stack([st * np.cos(ph), st * np.sin(ph), ct], 1)
    col = {}
    for (node, mat), (v, n, f) in nodes.items():
        u = unit(np.cross(n, np.where(np.abs(n[:, 1:2]) > 0.9, A([[1.0, 0, 0]]), A([[0, 1.0, 0]]))))
        w = np.cross(n, u)
        D = u[:, None] * H_[None, :, :1] + w[:, None] * H_[None, :, 1:2] + n[:, None] * H_[None, :, 2:]
        O = v + n * 0.006
        ao = np.empty(len(v))
        hard = plain(mat) not in ('gap', 'glass', 'fabric', 'rubber')
        blue = DYES[mat.split(':')[1]] / 15 if ':' in mat else mat == 'lamp_front!'
        g = np.zeros(len(v))
        for a in range(len(v)):
            o = Vector(O[a])
            s = 0.0
            for d in D[a].tolist():
                h = bvh.ray_cast(o, d, 1.2)[3]
                if h is not None:
                    s += (1 - h / 1.2) ** 1.5
            ao[a] = 1 - s / rays
            if hard:
                g[a] = 1 - kd.find(v[a])[2] / 0.010
        col[node, mat] = np.stack([np.clip(ao * 1.04, 0, 1) ** 1.15, np.clip(g, 0, 1), 0 * g + blue, 0 * g + 1], 1)
    return col


def chunks(v, n, c, f, most=65000):
    """cut a mesh along the car until every piece can use 16-bit indices"""
    if len(v) <= most:
        return [(v, n, c, f)]
    z = v[f].mean(1)[:, 2]
    m = np.median(z)
    res = []
    for k in (z <= m, z > m):
        u, i = np.unique(f[k], return_inverse=True)
        res += chunks(v[u], n[u], c[u], i.reshape(-1, 3), most)
    return res


def export(parts, car, folder, name, rays=40):
    """one glTF file: quantised positions and normals, COLOR_0 from shade(), every node on its own pivot"""
    import json, struct

    os.makedirs(folder, exist_ok=True)
    piv = car.pivots()
    nodes = {}
    parts = orient(true_normals(parts, car))
    for node, mat, m in parts:
        if node[0] != '_':
            nodes.setdefault((node, mat), []).append(m)
    nodes = {k: weld(v) for k, v in nodes.items()}
    col = shade(nodes, rays)
    for (node, mat), (v, n, f) in list(nodes.items()):  # dyed cloth joins the plain cloth of its node
        if ':' in mat:
            k = (node, plain(mat))
            c = col.pop((node, mat))
            del nodes[node, mat]
            if k in nodes:
                a, b, d = nodes[k]
                v, n, f, c = (
                    np.concatenate([a, v]),
                    np.concatenate([b, n]),
                    np.concatenate([d, f + len(a)]),
                    np.concatenate([col[k], c]),
                )
            nodes[k], col[k] = (v, n, f), c
    print('shaded %.0fs' % (time.time() - T0), flush=True)
    mats = sorted({k[1].strip('!') for k in nodes})
    buf = bytearray()
    acc, bv, gn, meshes, tris = [], [], [], [], {}

    def put(a, target, stride=None):
        while len(buf) % 4:
            buf.append(0)
        bv.append(
            dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=target, **({'byteStride': stride} if stride else {}))
        )
        buf.extend(a.tobytes())
        return len(bv) - 1

    top = []
    for node, p in piv.items():
        ks = [k for k in nodes if k[0] == node]
        Q = car.axes(node)
        loc = {k: (nodes[k][0] - A(p)) @ Q for k in ks}
        s = float(max(np.abs(v).max() for v in loc.values())) * 1.0001
        prim = []
        for k in ks:
            tris[node] = tris.get(node, 0) + len(nodes[k][2])
            for v, n, c, f in chunks(loc[k], nodes[k][1] @ Q, col[k], nodes[k][2]):
                q = np.zeros((len(v), 4), np.int16)
                q[:, :3] = np.round(v / s * 32767)
                nn = np.zeros((len(v), 4), np.int8)
                nn[:, :3] = np.round(unit(n) * 127)
                base = len(acc)
                acc.append(
                    dict(
                        bufferView=put(q, 34962, 8),
                        componentType=5122,
                        normalized=True,
                        count=len(v),
                        type='VEC3',
                        min=q[:, :3].min(0).tolist(),
                        max=q[:, :3].max(0).tolist(),
                    )
                )
                acc.append(dict(bufferView=put(nn, 34962, 4), componentType=5120, normalized=True, count=len(v), type='VEC3'))
                acc.append(
                    dict(
                        bufferView=put(np.round(c * 255).astype(np.uint8), 34962, 4),
                        componentType=5121,
                        normalized=True,
                        count=len(v),
                        type='VEC4',
                    )
                )
                acc.append(
                    dict(bufferView=put(f.astype(np.uint16).ravel(), 34963), componentType=5123, count=f.size, type='SCALAR')
                )
                prim.append(
                    dict(
                        attributes=dict(POSITION=base, NORMAL=base + 1, COLOR_0=base + 2),
                        indices=base + 3,
                        material=mats.index(k[1].strip('!')),
                    )
                )
        meshes.append(dict(name=node, primitives=prim))
        gn.append(dict(name=node + '_mesh', mesh=len(meshes) - 1, scale=[s] * 3))
        gn.append(
            dict(
                name=node,
                translation=[round(float(x), 5) for x in p],
                children=[len(gn) - 1],
                **({'rotation': [round(float(x), 6) for x in quat(Q)]} if node == 'steering' else {}),
            )
        )
        top.append(len(gn) - 1)
    V = np.concatenate([m[0] for _, _, m in parts])
    size = [round(float(x), 3) for x in (V[:, 2].max() - V[:, 2].min(), V[:, 0].max() - V[:, 0].min(), V[:, 1].max())]
    ex = dict(
        wheels={k: [W['x'], W['y'], W['z'], W['r'], W['w']] for k, W in (('F', car.front), ('R', car.rear))},
        wheelbase=round(car.front['z'] - car.rear['z'], 3),
        size=size,
        **({'arms': [dict(node=k, **a) for k, a in car.arms.items()]} if car.arms else {}),
        **({'doors': list(car.swing)} if car.swing != (1.18, 0.22) else {}),
    )
    gn.append(dict(name=car.name, children=top, extras=ex))

    def pbr(k):
        c, r, me, co = COL[k]
        return dict(
            name=k,
            doubleSided=k in ('gap', 'fabric', 'carbon'),
            pbrMetallicRoughness=dict(baseColorFactor=[*c, 0.35 if k == 'glass' else 1], roughnessFactor=r, metallicFactor=me),
            **(dict(alphaMode='BLEND') if k == 'glass' else {}),
        )

    while len(buf) % 4:
        buf.append(0)
    g = dict(
        asset=dict(version='2.0', generator='loose-lines blender/' + car.file),
        extensionsUsed=['KHR_mesh_quantization'],
        extensionsRequired=['KHR_mesh_quantization'],
        scene=0,
        scenes=[dict(nodes=[len(gn) - 1])],
        nodes=gn,
        meshes=meshes,
        materials=[pbr(k) for k in mats],
        accessors=acc,
        bufferViews=bv,
        buffers=[dict(byteLength=len(buf))],
    )
    j = json.dumps(g, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    f = os.path.join(folder, name + '.glb')
    open(f, 'wb').write(
        struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf))
        + struct.pack('<I4s', len(j), b'JSON')
        + j
        + struct.pack('<I4s', len(buf), b'BIN\0')
        + bytes(buf)
    )
    print('->', f, os.path.getsize(f) // 1024, 'kB', sum(tris.values()), 'triangles', tris)
    return nodes


def pen(nodes, car, folder):
    """the lines a designer would draw, from the same curves that cut the skin, lifted 2 mm off the surface"""
    import json

    piv = car.pivots()
    lines = {}
    for name, L in INK.items():
        for P, w, k in L:
            inside = car.door(np.c_[np.abs(P[:, 0]), P[:, 1:]]) < 0 if name == 'body' else np.zeros(len(P), bool)
            cut = np.flatnonzero(np.diff(inside.astype(int))) + 1
            for run in np.split(np.arange(len(P)), cut):  # a line that crosses the door is cut in two and shared out
                if run[-1] + 1 < len(P) and len(run):
                    run = np.r_[run, run[-1] + 1] if not inside[run[0]] else run
                if len(run) > 1:
                    lines.setdefault(('door_L' if P[run].mean(0)[0] > 0 else 'door_R') if inside[run[0]] else name, []).append(
                        (P[run], w, k)
                    )

    out = {}
    total = 0
    for name, L in lines.items():
        if name[0] == '_' or name not in piv:
            continue
        v, n = (np.concatenate([nodes[k][i] for k in nodes if k[0] == name and k[1] != 'gap']) for i in (0, 1))
        kd = KDTree(len(v))
        [kd.insert(p, i) for i, p in enumerate(v.tolist())]
        kd.balance()
        Q = car.axes(name)
        out[name] = []
        for p, w, k in L:
            if len(p) < 2:
                continue
            nn = n[[kd.find(q)[1] for q in p.tolist()]]
            q = np.round(((p + nn * 0.002) - A(piv[name])) @ Q * 1000).astype(int)
            q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
            total += len(q) - 1
            if len(q) > 1:
                out[name].append(dict(p=q.ravel().tolist(), w=w, k=k))
    f = os.path.join(folder, car.name + '_ink.json')
    json.dump(dict(parts=out), open(f, 'w'), separators=(',', ':'))
    print('->', f, os.path.getsize(f) // 1024, 'kB', total, 'segments', {k: len(v) for k, v in out.items()})


def main(car):
    """the command line of every car"""
    if '--export' in sys.argv:  # both models and the pen lines
        k = sys.argv.index('--export') + 1
        folder = sys.argv[k] if k < len(sys.argv) and sys.argv[k][:2] != '--' else os.path.join(HERE, '..', 'public', 'car')
        for name, (q, fine) in car.models.items():
            nodes = export(car.make(q, fine), car, folder, name, arg('--rays', 40))
            if name == car.name:
                pen(nodes, car, folder)
        sys.stdout.flush()
        os._exit(0)
    q, fine = car.models[arg('--model', car.name)]
    parts = swing(car.make(arg('--q', q), arg('--fine', fine)), car, arg('--door', 0.0))
    if '--noglass' in sys.argv:
        parts = [p for p in parts if p[1] != 'glass']
    if '--only' in sys.argv:
        parts = [p for p in parts if p[0] in arg('--only', '').split(',')]
    V = np.concatenate([m[0] for _, _, m in parts])
    n = count(parts)
    print('built %.1fs, %d triangles' % (time.time() - T0, sum(n.values())), n, 'bounds', V.min(0).round(3), V.max(0).round(3))
    if '--clear' in sys.argv:
        clearance(parts, car)
        if car.arms:
            moving(parts, car)
    if '--loose' in sys.argv:
        for only in [None] + (['brake_F', 'brake_R', *car.arms] if car.arms else []):
            loose(parts, only=only)
    if '--poke' in sys.argv:
        poke(parts, car.sealed)
        print('against: %d faces with a corner normal turned the wrong way' % against(parts))
    if '--sheet' in sys.argv:
        views = arg('--views', 'chase,front34,side,top,front,rear').split(',')
        look_at = (arg('--sheet', 'clay').split(','), views, arg('--w', 800), arg('--spp', 12), arg('--dev', 'CPU'))
        sheet(true_normals(parts, car), *look_at, arg('--name', car.name), arg('--cols', 2))
    sys.stdout.flush()
    os._exit(0)
