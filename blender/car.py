"""The car. One script, a few hundred numbers, no model file: run it and the whole car appears.

How it works. A car body is a skin stretched over a handful of lines, so the design *is* the lines. Nine of them run from nose to tail
on each side (centre, bonnet, valley, the fender peak as a pair, shoulder, flank, belt). Each is a smooth function of z made from a few
keys, and a B-spline drawn across the nine gives a surface without lumps; how close the pair at the peak stands decides how crisp the
fender looks. The belt crease is one closed curve round the car: everything above it leans in, everything below tucks under. The cabin is
a height over the plan view, grown out of the body with a soft maximum, so that glass meets paint in a hard line while the boat tail melts
into the haunches. Only then is anything cut. An opening is a function that is zero on its outline: the mesh is split exactly there, the
edge is rounded, the hole is lined, and in the end every normal is taken again from a very fine copy of the uncut skin, so reflections run
on as if nothing had been cut. The driver is made the other way round: capsules and ellipsoids melted into one volume (a signed distance
field), folds added as ripples, then meshed and thinned. The curves that did the cutting are kept, and become the pen lines.

Because every number can be wrong, the script checks itself: --clear steers and bounces the wheels through their whole travel and measures
the gap to the body, --loose finds pieces that hang on nothing, --poke finds lamps or seats that come through the skin.

Axes: +Y up, +Z the nose, +X the car's left. Metres, origin on the ground midway between the axles. Needs Blender's Python (pip install bpy).
  python car.py --export [folder] [--rays 48]          both models (ray.glb, ray_lo.glb) and the pen lines (ray_ink.json)
  python car.py [--model ray|ray_lo] --clear --loose --poke
  python car.py --sheet colour,clay,gloss,zebra [--views chase,front34,...] [--w 800] [--spp 24] [--dev CPU|CUDA|OPTIX] [--name x] [--door 68]
Read it from "numbers" to "build": what the car looks like is in the first, the order of work in the second."""

import sys, os, math, time
import numpy as np

T0 = time.time()
A = np.array
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = dict(ray=(1.22, 1.75), ray_lo=(0.65, 0.74))
FINE = 1.0  # file: (density of the skins, detail of everything round)


def rnd(n):
    return n if n <= 6 else max(6, int(round(n * FINE)))


def arg(k, d):
    return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d


# ------------------------------------------------------------------ helpers: curves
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
def grid(P):
    """a net of points (rows, columns, 3) as triangles; normals from its true slopes, whatever the spacing of the rows"""
    at = lambda k: np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=k), axis=2).mean(1 - k), 1e-9))]
    du, dv = (np.gradient(P, at(k), axis=k, edge_order=1 + (P.shape[k] > 2)) for k in (0, 1))
    N = np.cross(dv, du)
    return P.reshape(-1, 3), (N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)).reshape(-1, 3), quads(*P.shape[:2])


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


def sdf(p, poly):
    """signed distance to a closed 2D outline, positive outside (only exact within 6 cm of it)"""
    a = A(poly, float)
    lo, hi = a.min(0), a.max(0)
    box = np.linalg.norm(np.maximum(np.maximum(lo - p, p - hi), 0), axis=1)
    near = np.flatnonzero(box < 0.06)
    res = box + 1e-3
    if len(near):
        q = p[near]
        b = np.roll(a, -1, 0)
        e = b - a
        d = np.full(len(q), 1e9)
        ins = np.zeros(len(q), bool)
        ee = (e * e).sum(1) + 1e-15
        for (ax, ay), (bx, by), (ex, ey), l in zip(a, b, e, ee):
            wx, wy = q[:, 0] - ax, q[:, 1] - ay
            t = np.minimum(np.maximum((wx * ex + wy * ey) / l, 0), 1)
            d = np.minimum(d, (wx - t * ex) ** 2 + (wy - t * ey) ** 2)
            ins ^= ((ay > q[:, 1]) != (by > q[:, 1])) & (q[:, 0] < ex * (q[:, 1] - ay) / (ey or 1e-12) + ax)
        d = np.sqrt(d)
        res[near] = np.where(ins, -d, d)
    return res


# ------------------------------------------------------------------ cutting: exact cuts, rounded edges, lined holes
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
neg = lambda f: lambda V: -f(V)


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


# what build() fills: pieces of the car (node, material, mesh), pen lines by node, crisp edges for the highlight
PARTS, INK, EDGE = [], {}, []


def add(node, mat, ms, both=True):
    for m in (ms if isinstance(ms, list) else [ms]):
        if len(m[2]):
            PARTS.append((node, mat, wind(m)))
            if both:
                PARTS.append((('_' + node) if node[:5] in ('wheel', 'brake') else node.replace('_L', '_R'), mat, wind(mirror(m))))


def ink(node, P, w=1, k='detail', both=True, edge=False):
    P = A(P, float)
    mir = A([-1, 1, 1.0])
    for n, p in ((node, P),) + (((node.replace('_L', '_R'), P * mir),) if both else ()):
        INK.setdefault(n, []).append((p, w, k))
        if edge:
            EDGE.append(p)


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


def hole(m, f, node='body', depth=0.02, wall='gap', back=None, r=0.003, w=2, step=0.025, along=None, paint='paint'):
    """cut a hole where f < 0, round its edge, line it, and floor it with the removed piece sunk to the bottom"""
    m = refine(m, f)
    seg = []
    keep, lost = split(m, f, seg)
    for P, N in chain(seg, step):
        b, l = rim(P, N, f, r, depth, along)
        add(node, paint, b)
        add(node, wall, l)
        ink(node, P, w, 'outline', edge=True)
    lost = crumbless(lost)
    if back:
        add(node, back, (lerp(lost[0], along(lost[0]), 0.97), lost[1], lost[2]) if along else sink(lost, depth * 0.97))
    return keep, lost


def ribbon(m, f, hw):
    return clip(clip(m, lambda V: hw - f(V)), lambda V: hw + f(V))  # the thin strip |f| < hw


def join(*ms):
    k = np.cumsum([0] + [len(m[0]) for m in ms[:-1]])
    return np.concatenate([m[0] for m in ms]), np.concatenate([m[1] for m in ms]), np.concatenate([m[2] + o for m, o in zip(ms, k)])


def groove(m, f, node='body', hw=0.0025, w=1):
    """a shut line drawn on the skin along f = 0"""
    a = join(clip(m, lambda V: f(V) - hw), clip(m, lambda V: -f(V) - hw))
    add(node, 'gap', sink(ribbon(m, f, hw), 0.0008))
    mid = []
    clip(m, f, mid)
    for P, N in chain(mid, 0.04):
        ink(node, P, w, 'gap')
    return a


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
    def S(u, t):
        P = bspl(lines(t), u, True)
        E = bspl(lines(A([0.0])), u, True)[:, 0]
        f = _front
        d = np.stack([0 * u, np.interp(E[:, 0], f[:, 0], f[:, 1]) - E[:, 1], np.interp(E[:, 0], f[:, 0], f[:, 2]) - E[:, 2]], 1)
        return P + d[:, None] * np.exp(-t / 0.03)[None, :, None]

    P = S(us, ts)
    N = np.cross(
        S(us, (ts + e).clip(0, 1)) - S(us, (ts - e).clip(0, 1)), S((us + 9 * e).clip(0, 8), ts) - S((us - 9 * e).clip(0, 8), ts)
    )
    return P, unit(N)


def band_skin(ss, vs):
    def S(s, v):
        p, d = on(s, _T), on(s, _D)
        yl = YBOT(p[:, 2])
        return bspl(A([np.c_[p[:, 0], lerp(p[:, 1], yl, h), p[:, 2]] - d * q(p[:, 2])[:, None] for h, q in UND]), v)

    P = S(ss, vs)
    e = 1e-3
    n = len(UND) - 1
    return P, unit(np.cross(S(ss, (vs + e).clip(0, n)) - S(ss, (vs - e).clip(0, n)), S(ss + 3 * e, vs) - S(ss - 3 * e, vs)))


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


curve = lambda p, n=600: bspl(np.c_[A(p, float), np.zeros(len(p))], np.linspace(0, len(p) - 1, n))[:, :2]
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


def true_normals(parts):
    """after all the cutting, take every normal again from a very fine copy of the uncut skin: reflections run on as if nothing had been cut"""
    import bpy

    lin = np.linspace
    # three skins kept apart: a point on a hard line must not borrow from the other side of it
    fine = [fuse(upper(lin(0, 8, 330), lin(0, 1, 800))[2]), *lower(lin(0, _s[-1], 1300), lin(0, 5, 150))[1:]]
    trees = [(_bvh(m[0][m[2]]), m) for m in fine]
    res = []
    for node, mat, (V, N, F) in parts:
        if node in ('body', 'door_L', 'door_R', 'glass') and mat in ('paint', 'glass', 'gap'):
            f = A([-1, 1, 1.0]) if V[:, 0].mean() < 0 else A([1, 1, 1.0])
            best = np.full(len(V), 0.85)
            M = N.copy()
            for t, (v, n, k) in trees:
                h = [t.find_nearest(q) for q in (V * f).tolist()]
                ok = np.flatnonzero([x[3] is not None and x[3] < 0.0013 for x in h])
                T = k[[h[i][2] for i in ok]]
                L = A([tuple(h[i][0]) for i in ok]).reshape(-1, 3)
                a, b, c = v[T[:, 0]], v[T[:, 1]], v[T[:, 2]]
                w = (
                    np.stack(
                        [
                            np.linalg.norm(np.cross(b - L, c - L), axis=1),
                            np.linalg.norm(np.cross(c - L, a - L), axis=1),
                            np.linalg.norm(np.cross(a - L, b - L), axis=1),
                        ],
                        1,
                    )
                    + 1e-15
                )
                m = unit((n[T] * w[..., None]).sum(1)) * f
                d = (m * N[ok]).sum(1)
                g = d > best[ok]
                M[ok[g]] = m[g]
                best[ok[g]] = d[g]
            N = M
        res.append((node, mat, (V, N, F)))
    return res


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
    lin = np.linspace
    # ---- flares: a long box over each wheel; open where they start or end in a slash
    for O, L, Fx, kf, op, W, na in (
        (
            of,
            af,
            FF,
            ([0, 0.15, 0.35, 0.62, 0.72, 0.80, 1], [0.42, 0.46, 0.5, 0.40, 0.12, 0.07, 0.10]),
            ([0, 0.66, 0.74, 1], [0, 0, 1, 1]),
            WF,
            64,
        ),
        (
            og,
            ar,
            FR,
            ([0, 0.26, 0.36, 0.55, 0.85, 1], [0.07, 0.07, 0.22, 0.45, 0.40, 0.2]),
            ([0, 0.24, 0.36, 0.86, 0.95, 1], [1, 1, 0, 0, 1, 1]),
            WR,
            64,
        ),
    ):
        a = lin(0, 1, int(na * max(q, 0.8) * max(1.35 * FINE**0.7, 0.85)))
        o, l = resample(O, len(a)), resample(L, len(a))
        e = lerp(o, l, np.interp(a, *kf)[:, None])
        ow = sstep(0, 1, np.interp(a, *op))
        p3 = lambda x, p: np.c_[x, p[:, 1], p[:, 0]]
        of_ = resample(O, 600)
        xf = xs(of_)
        ker = np.exp(-0.5 * (np.arange(-36, 37) / 12) ** 2)
        ker /= ker.sum()
        xf = np.maximum(np.convolve(np.pad(xf, 36, 'edge'), ker, 'valid') + 0.014, xf + 0.004)
        sk = xs(o)
        Op, Ep, Lp = (
            p3(lerp(np.interp(a, lin(0, 1, 600), xf), Fx(o[:, 0]) - 0.004, ow), o),
            p3(Fx(e[:, 0]), e),
            p3(Fx(l[:, 0]) + 0.001, l),
        )
        t = np.r_[0, 0.10, lin(0.10, 0.90, max(3, int(4 * FINE)))[1:-1], 0.90, 1][:, None, None]
        Mp = lerp(Op, Ep, 0.60) + A([0.016, 0, 0]) * (1 - ow)[:, None]
        sh = out(grid((1 - t) ** 2 * Op + 2 * t * (1 - t) * Mp + t * t * Ep))
        add('body', 'paint', sh)
        h = np.minimum(0.010 / np.maximum(np.linalg.norm(Lp - Ep, axis=1), 0.02), 0.4)[:, None]
        add(
            'body',
            'paint',
            out(
                grid(
                    A(
                        [
                            Ep,
                            lerp(Ep, Lp, h) + A([0.0006, 0, 0]),
                            lerp(Ep, Lp, 0.5) + A([0.0015, 0, 0]),
                            lerp(Lp, Ep, h) + A([0.0006, 0, 0]),
                            Lp,
                        ]
                    )
                )
            ),
        )
        fl = lambda v: np.c_[0 * v[:, :1], v[:, 1:2], v[:, :1]]
        add('body', 'paint', strip([Op, Op - A([0.010, 0, 0])], fl(unit(o - e))))
        li = [Op - A([0.010, 0, 0]), Ep - A([0.035, 0, 0]) + fl(l - o) * 0.12]
        cutp = np.flatnonzero(np.diff(np.r_[0, (ow > 0.02).astype(int), 0]))
        [
            add('body', 'gap', strip([li[0][p:r], li[1][p:r]], fl(unit(o - e))[p:r] - A([1.0, 0, 0])))
            for p, r in zip(cutp[::2], cutp[1::2])
            if r - p > 1
        ]
        shut = np.flatnonzero(np.diff(np.r_[0, (ow < 0.5).astype(int), 0]))
        inw = fl(unit(l - o)) * 0.004
        [
            add(
                'body',
                'gap',
                strip(
                    [(Op - A([0.009, 0, 0]) + inw)[p:r], (np.c_[np.minimum(Op[:, 0] - 0.034, sk - 0.012), Op[:, 1:]] + inw)[p:r]],
                    fl(unit(o - e))[p:r],
                ),
            )
            for p, r in zip(shut[::2], shut[1::2])
            if r - p > 1
        ]
        nw = fl(unit(A([[W['z'], W['y']]]) - l))
        g = 0.012 if W is WF else 0.030
        j = a <= (1.01 if W is WF else 0.80)
        add('body', 'carbon', strip([Lp, Lp - A([g, 0, 0])], nw))
        xi = 0.535 if W is WF else W['x'] - W['w'] / 2 - 0.03
        c0 = A([W['z'], ARCH_Y if W is WF else W['y']])
        l2 = l + unit(l - c0) * (0.018 if W is WF else 0)
        rows = [Lp - A([g, 0, 0])]
        for x in ((Lp[:, 0] - g - 0.004, 0.93, 0.84, 0.76, 0.68, 0.60, xi) if W is WF else (xi,)):
            xx = 0 * a + x
            y = np.minimum(l2[:, 1], A([roof(u, v) for u, v in zip(xx, l2[:, 0])]) - 0.016) if W is WF and xx[0] < 0.8 else l2[:, 1]
            rows.append(np.c_[xx, y, l2[:, 0]])
        add('body', 'gap', strip(A(rows)[:, j], nw[j]))
        e = rows[-1]
        add('body', 'gap', strip([e, np.c_[e[:, 0], 0 * a + 0.112, e[:, 2]]], [1.0, 0, 0]))
        ink('body', Op, 2, 'outline', edge=True)
        ink('body', Ep, 2, 'crease', edge=True)
        ink('body', Lp, 3, 'outline', edge=True)
        V, Nn = sh[0].reshape(len(t), -1, 3), sh[1].reshape(len(t), -1, 3)
        s = arclen(V[1])
        ok = np.interp(s, s, ow) < 0.02
        for d in np.arange(0.05, s[-1] - 0.03, 0.098):
            i = np.argmin(np.abs(s - d))
            if ok[i]:
                n = Nn[0, i]
                c = lerp(V[0, i], V[-1, i], 0.16) + n * 0.002
                add('body', 'metal', bolt(c, n))


def build(q=1.0, fine=1.0):
    """the order of work: skins, look-ups, cuts from the top down, then everything that is bolted on. q: density of the skins, fine: of round things"""
    global FINE
    FINE = fine
    PARTS.clear()
    INK.clear()
    EDGE.clear()
    INSIDE.clear()
    SKIN.clear()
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
    door = lambda V: np.where((V[:, 0] > 0.45) & (np.abs(V[:, 2]) < 0.9), sdf(zy(V), DOOR), 1.0)

    def panels(m, paint='paint'):
        """arches out, dark under the flares, then the door is parted from the body"""
        m = refine(clip(m, arch), door)
        m, d = split(m, under_flare)
        add('body', 'gap', sink(d, 0.007))
        for f, node in ((lambda V: door(V) - 0.0025, 'body'), (lambda V: -door(V) - 0.0025, 'door_L')):
            seg = []
            k = clip(m, f, seg)
            add(node, paint, k)
            dl = node == 'door_L'
            if dl and len(k[2]) > 40:
                q2 = clip(k, lambda V: -door(V) - 0.0030)
                add(node, 'fabric', (q2[0] - q2[1] * 0.0235, -q2[1], q2[2][:, ::-1]))
            for p, n in chain(seg, 0.035):
                b, l = rim(p, n, f, 0.0018, 0.024 if dl else 0.010)
                add(node, paint, b)
                add(node, 'gap', l)
                ink(node, p, 1, 'gap')
        add('body', 'gap', sink(ribbon(m, door, 0.0045), 0.009))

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

    def shared(m):
        add('body', 'gap', clip(m, door))
        add('door_L', 'gap', clip(m, neg(door)))  # seals: the door takes its own piece along

    for c in can:
        c, seal = split(c, lambda V: np.where(V[:, 2] < -0.5, 1.0, canopy(V[:, 0], V[:, 2]) - V[:, 1] - 0.010))
        shared(fuse(seal))
        c = fuse(c)
        s1_, s2_ = [], []
        g, c = split(c, fg, s1_)
        b, c = split(c, fb, s2_)
        add('body', 'paint', c)
        for p, n in chain(s1_, 0.04) + chain(s2_, 0.04):
            ink('body', p, 2, 'outline')
        for m, h in ((g, fg), (b, fb)):
            m, fr = split(m, lambda V: h(V) - 0.007)
            shared(sink(fr, 0.001))
            add('glass', 'glass', clip(m, lambda V: door(V) - 0.002))
            add('door_L', 'glass', clip(m, lambda V: -door(V) - 0.002))
            add('body', 'gap', sink(ribbon(m, door, 0.0025), 0.001))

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
    face_parts.back = bk
    face_parts(add, fz)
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
    wheels(add)
    wing(add)
    insides(add)
    return PARTS, {}


def bolt(c, n, k=1.0):
    """a small six-sided bolt head standing on c, looking along n"""
    n = unit(A([n], float))[0]
    u = unit(np.cross(n, A([0.3, 0.2, 1.0]))[None])[0]
    w = np.cross(n, u)
    m = lathe([(0.0045 * k, 0), (0.0045 * k, 0.0045 * k), (0.001, 0.0075 * k), (-0.003, 0.0075 * k)], 6)
    f = lambda v: v[:, :1] * n + v[:, 1:2] * u + v[:, 2:] * w
    return f(m[0]) + A(c, float), f(m[1]), m[2]


def face_parts(add, fz):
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
        k = [(a, b, face_parts.back(a) - 0.004) for a, b in q]
        box5 = [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        m = flat(f + m1, box5)
        add('body', 'lamp_front!', m)
        INSIDE.append(('light bar', m))
        add('body', 'gap', flat(m1 + k, box5[1:]))
        e = np.r_[A(f), A(f[:1])]
        ink('body', e, 1, 'detail', edge=True)


def tyre(W):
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
    )  # tyre section: across (share of half width), radius


def wheels(add):
    for W, name, dish in ((WF, 'F', 0.050), (WR, 'R', 0.135)):
        r, w = W['r'], W['w'] / 2
        rr = r - 0.084
        pro = bspl([(x * w, q, 0) for x, q in tyre(W)], np.linspace(0, 12, int(26 * FINE) + 1))
        c = (W['x'], W['y'], W['z'])
        t = lathe(pro[:, :2])
        t = t if np.sum(t[1][:, 1:] * t[0][:, 1:]) > 0 else (t[0], -t[1], t[2][:, ::-1])
        parts = [('rubber', t)]
        parts.append(
            (
                'rim',
                lathe(
                    [
                        (0.90 * w, rr - 0.004),
                        (0.975 * w, rr - 0.002),
                        (0.985 * w, rr + 0.006),
                        (0.965 * w, rr + 0.010),
                        (0.93 * w, rr + 0.010),
                    ]
                ),
            )
        )
        parts += [
            ('rim', inward(lathe([(0.90 * w, rr - 0.004), (0.72 * w, rr - 0.012), (0.55 * w, rr - 0.022)]))),
            ('rim', inward(lathe([(0.55 * w, rr - 0.022), (0.2 * w, rr - 0.022), (-0.3 * w, rr - 0.022), (-0.9 * w, rr - 0.022)]))),
        ]
        hx = 0.90 * w - dish
        for k in range(10):
            t = np.linspace(0, 1, int(6 * FINE) + 1)
            rad = lerp(0.045, rr - 0.014, t)
            px = hx + (0.86 * w - hx) * t**2.2
            tw = 0.20 * t
            path = np.stack([px, rad * np.cos(tw), rad * np.sin(tw)], 1)
            hw = lerp(0.016, 0.011, t)
            th = lerp(0.018, 0.012, t)
            for m in sweep(
                path,
                np.stack(
                    [
                        np.stack([a * th, b * hw], 1)
                        for a, b in (
                            ((-1, -0.7), (-1, 0.7), (1, 1), (1, -1))
                            if FINE < 1.2
                            else ((-1, -0.5), (-1, 0.5), (-0.55, 0.8), (0.6, 1), (1, 0.72), (1, -0.72), (0.6, -1), (-0.55, -0.8))
                        )
                    ],
                    1,
                ),
                (0, 0, 1),
            ):
                parts.append(('rim', rot(m, (1, 0, 0), k * math.pi / 5)))
        parts += [
            ('rim', lathe([(hx + 0.012, 0), (hx + 0.012, 0.040), (hx, 0.056), (hx - 0.05, 0.058)])),
            ('metal', lathe([(hx + 0.040, 0), (hx + 0.040, 0.020), (hx + 0.036, 0.024), (hx + 0.012, 0.026)], 6)),
            ('!metal', lathe([(hx - 0.055, 0.06), (hx - 0.055, rr - 0.045), (hx - 0.085, rr - 0.045), (hx - 0.085, 0.06)], 40)),
            (
                '!paint2',
                prism(
                    [((rr - 0.030) * math.cos(t), (rr - 0.030) * math.sin(t)) for t in np.radians(np.linspace(20, 85, 9))]
                    + [((rr - 0.105) * math.cos(t), (rr - 0.105) * math.sin(t)) for t in np.radians(np.linspace(85, 20, 6))],
                    'x',
                    hx - 0.105,
                    hx - 0.035,
                ),
            ),
        ]
        cir = lambda x, R: np.c_[
            0 * np.linspace(0, 2 * np.pi, 41) + x,
            R * np.cos(np.linspace(0, 2 * np.pi, 41)),
            R * np.sin(np.linspace(0, 2 * np.pi, 41)),
        ] + A(c)
        for x, R, k in ((w * 0.97, r - 0.012, 3), (0.98 * w, rr + 0.008, 2), (hx + 0.012, 0.040, 1), (hx + 0.04, 0.024, 1)):
            ink('wheel_' + name, cir(x, R), k, 'outline', False, edge=k < 3)
        for k in range(10):
            t = np.linspace(0, 1, 7)
            rad = lerp(0.050, rr - 0.014, t)
            px = hx + (0.86 * w - hx) * t**2.2 + 0.014
            for g in (-1, 1):
                a = 0.20 * t + k * math.pi / 5 + g * lerp(0.016, 0.011, t) / rad
                ink('wheel_' + name, np.c_[px, rad * np.cos(a), rad * np.sin(a)] + A(c), 1, 'detail', False)
        for mat, m in parts:
            add(('brake_' if mat[0] == '!' else 'wheel_') + name, mat.strip('!'), move(m, c))


WING = dict(y=1.155, z=-2.315, chord=0.230, tip=0.150, span=0.800, arch=0.055, aoa=11)


def foil(c, n=28, th=0.12, camber=0.055):
    """closed inverted aerofoil outline, (z, y), nose at +z"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    t = 0.5 + 0.5 * np.cos(a)
    y = 5 * th * (0.2969 * np.sqrt(t) - 0.126 * t - 0.3516 * t**2 + 0.2843 * t**3 - 0.1036 * t**4)
    return np.c_[(0.5 - t) * c, (np.where(a < np.pi, y, -y) - camber * 4 * t * (1 - t)) * c]


def wing(add):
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


def box(a, b):
    x, y, z = zip(a, b)
    V = [(x[i], y[j], z[k]) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    return solid([flat(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])])[0]


BACK = A([0, 0, -0.11])
HUB, COL_AX, HEAD_C = A([0.30, 0.735, 0.275]), unit(A([[0, 0.36, -0.93]]))[0], A([0.30, 0.966, -0.180])
# ------------------------------------------------------------------ the driver: 1.80 m, reclined 34 degrees, sculpted as one smooth volume and meshed. x is measured from his own middle
JO = dict(
    hip=(0.092, 0.335, 0.070),
    knee=(0.140, 0.505, 0.470),
    ankle=(0.120, 0.290, 0.840),
    sh=(0.182, 0.732, -0.214),
    neck=(0, 0.785, -0.240),
    wrist=(0.180, 0.676, 0.218),
)
JO = {k: A(v, float) for k, v in JO.items()}


def _elbow(a=0.300, b=0.270):
    S, W = JO['sh'], JO['wrist']
    d = np.linalg.norm(W - S)
    n = (W - S) / d
    s = (a * a - b * b + d * d) / (2 * d)
    e = A([0.50, -0.86, 0])
    e -= n * (e @ n)
    return S + n * s + e / np.linalg.norm(e) * math.sqrt(a * a - s * s)


JO['elbow'] = _elbow()
HELM = A([0, 0.966, -0.180])  # middle of the helmet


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


def suit(P):
    p = P.copy()
    p[:, 0] = np.abs(p[:, 0])
    J = JO
    t = unit(A([[0, 0.46, -0.308]]))[0]
    f = A([0, -t[2], t[1]])
    o = A([0, 0.335, 0.070])
    u, w = (p - o) @ t, (p - o) @ f
    T = np.c_[p[:, 0], u, w]
    g = lambda c, s: np.exp(-((p - A(c)) ** 2).sum(1) / s**2)
    d = el(T, (0, 0.010, 0.004), (0.172, 0.140, 0.122))
    d = smin(d, el(T, (0, 0.180, -0.002), (0.156, 0.175, 0.110)), 0.07)
    d = smin(d, el(T, (0, 0.350, 0), (0.172, 0.170, 0.124)), 0.06)
    d = smin(d, el(T, (0.072, 0.400, 0.064), (0.092, 0.080, 0.046)), 0.07)
    d = smin(d, rc(p, (0.01, 0.790, -0.250), (0.152, 0.756, -0.226), 0.056, 0.056), 0.05)
    d = smin(d, rc(T, (0.120, 0.390, -0.03), (0.092, 0.130, -0.01), 0.072, 0.060), 0.05)
    arm = smin(el(p, J['sh'], (0.070, 0.072, 0.070)), rc(p, J['sh'], J['elbow'], 0.058, 0.046), 0.04)
    e = unit((J['elbow'] - J['sh'])[None])[0]
    k = unit((J['wrist'] - J['elbow'])[None])[0]
    arm = smin(arm, el(p - lerp(J['sh'], J['elbow'], 0.45), (0, 0.006, 0.010), (0.054, 0.085, 0.060)), 0.04)
    fore = smin(
        rc(p, J['elbow'], lerp(J['elbow'], J['wrist'], 0.30), 0.044, 0.049),
        rc(p, lerp(J['elbow'], J['wrist'], 0.30), J['wrist'] - k * 0.012, 0.049, 0.035),
        0.02,
    )
    arm = smin(arm, fore, 0.022)
    d = smin(d, arm, 0.034)
    leg = smin(rc(p, J['hip'], J['knee'], 0.092, 0.060), rc(p, J['knee'], J['ankle'], 0.060, 0.043), 0.03)
    leg = smin(leg, rc(p, J['ankle'], J['ankle'] + A([0, -0.03, 0.15]), 0.046, 0.036), 0.02)
    d = smin(d, leg, 0.05)
    d = smin(d, rc(p, (0, 0.770, -0.238), (0, 0.885, -0.206), 0.060, 0.054), 0.035)
    fold = 0.0075 * g(J['elbow'] + A([-0.02, 0.02, 0.0]), 0.080) * np.sin((p - J['elbow']) @ e * 2 * np.pi / 0.036) + 0.0060 * g(
        J['elbow'] + k * 0.07, 0.06
    ) * np.sin(
        (p - J['elbow']) @ k * 2 * np.pi / 0.040 + 1
    )  # elbow
    fold += 0.0085 * np.exp(-(((u - 0.085) / 0.075) ** 2)) * sstep(-0.02, 0.06, w) * np.sin(
        (u + 0.22 * p[:, 0]) * 2 * np.pi / 0.046
    ) + 0.0065 * g((0.140, 0.665, -0.165), 0.095) * np.sin(
        (p - A([0.14, 0.665, -0.165])) @ A([0.45, 0.40, 0.80]) * 2 * np.pi / 0.040
    )  # waist, armpit
    fold += 0.0050 * g(J['knee'] + A([0, -0.03, -0.05]), 0.09) * np.sin((p @ A([0, 0.3, 0.95])) * 2 * np.pi / 0.042) + 0.0045 * g(
        J['hip'] + A([0, 0.05, 0.10]), 0.08
    ) * np.sin((p @ A([0.5, 0.2, 0.84])) * 2 * np.pi / 0.044)
    return d - fold


RIM_R, RIM_T, RIM_A = (
    A([1.0, 0, 0]),
    A([0, 0.93257, 0.36100]),
    A([0, 0.36100, -0.93257]),
)  # at three o'clock: outwards, along the rim, towards the driver


def glove(P):
    G = HUB - A([0.30, 0, 0]) + A([0.150, 0, 0])
    q = P - G
    p = np.c_[q @ RIM_R, q @ RIM_T, q @ RIM_A]
    w = JO['wrist'] - G
    w = A([w @ RIM_R, w @ RIM_T, w @ RIM_A])
    b = JO['elbow'] - JO['wrist']
    b = unit(A([[b @ RIM_R, b @ RIM_T, b @ RIM_A]]))[0]
    d = el(p, (0.031, -0.002, 0.014), (0.0175, 0.045, 0.035))
    d = smin(d, rc(p, (0.034, -0.030, 0.022), w, 0.029, 0.037), 0.025)
    d = smin(d, rc(p, w - b * 0.004, w + b * 0.060, 0.0440, 0.0500), 0.014)
    for t, r, rho in (
        (0.0315, 0.0105, 0.0262),
        (0.0105, 0.0108, 0.0270),
        (-0.0105, 0.0105, 0.0266),
        (-0.0300, 0.0092, 0.0250),
    ):  # four fingers round the rim
        c = [
            (rho * 1.12 * math.cos(math.radians(a)), t + 0.0002 * a * (t > 0) * 0.1, -rho * math.sin(math.radians(a)))
            for a in (-38, 18, 88, 150, 205)
        ]
        f = np.minimum.reduce([rc(p, c[i], c[i + 1], r * (1.06 - 0.04 * i), r * (1.02 - 0.04 * i)) for i in range(4)])
        d = smin(d, f, 0.007)
    th = [(0.028, -0.012, 0.034), (0.020, 0.022, 0.036), (0.000, 0.044, 0.029), (-0.014, 0.056, 0.018)]
    f = np.minimum.reduce([rc(p, th[i], th[i + 1], 0.0135 - 0.001 * i, 0.0125 - 0.001 * i) for i in range(3)])
    return smin(d, f, 0.010)


def helmet(P):
    p = P - HELM
    d = el(p, (0, 0.017, -0.018), (0.1250, 0.1180, 0.1470))
    d = smin(d, el(p, (0, -0.062, 0.040), (0.098, 0.066, 0.122)), 0.070)
    d = smin(d, el(p, (0, -0.055, -0.045), (0.112, 0.078, 0.108)), 0.060)
    r = p - A([0, 0.052, -0.150])
    c, s = math.cos(0.30), math.sin(0.30)
    r = np.c_[r[:, 0], r[:, 1] * c - r[:, 2] * s, r[:, 1] * s + r[:, 2] * c]
    d = smin(d, el(r, (0, 0, 0), (0.078, 0.017, 0.042)), 0.034)  # small spoiler
    k = -0.127 - p[:, 1]
    h = np.maximum(0.012 - np.abs(d - k), 0) / 0.012
    return np.maximum(d, k) + h**3 * 0.012 / 6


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
    import bpy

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


def sculpt():
    """the three volumes, meshed; kept in a cache because it takes a few seconds"""
    import inspect, hashlib, tempfile

    k = 2.1 if FINE > 1.2 else 0.62 if FINE < 0.9 else 1.0
    key = hashlib.md5(
        (
            str(k)
            + ''.join(inspect.getsource(f) for f in (suit, glove, helmet, nets, settle, thin, sculpt, rc, el, smin))
            + str({j: v.tolist() for j, v in JO.items()})
            + str(HUB)
            + str(HELM)
        ).encode()
    ).hexdigest()[:12]
    c = os.path.join(tempfile.gettempdir(), 'ray_driver_%s.npz' % key)
    if os.path.exists(c):
        z = np.load(c)
        return [tuple(z['%s%d' % (c, i)] for c in 'VNF') for i in range(3)]
    G = HUB - A([0.30, 0, 0])
    r = [
        thin(nets(suit, (-0.40, 0.16, -0.42), (0.40, 0.93, 1.06), 0.0125), suit, int(4700 * k)),
        thin(nets(glove, G + A([0.09, -0.13, -0.13]), G + A([0.27, 0.10, 0.08]), 0.0042), glove, int(680 * k)),
        thin(nets(helmet, HELM - A([0.14, 0.15, 0.21]), HELM + A([0.14, 0.15, 0.19]), 0.0085), helmet, int(1350 * k)),
    ]
    np.savez(c, **{'%s%d' % (n, i): m[j] for i, m in enumerate(r) for j, n in enumerate('VNF')})
    return r


def human(add):
    lin = np.linspace
    X = A([0.30, 0, 0])
    one = lambda n, mat, ms: [add(n, mat, move(m, X), False) for m in (ms if isinstance(ms, list) else [ms])]
    both = lambda n, mat, m: one(n, mat, [m, mirror(m)])
    body, hand, helm = sculpt()
    # suit with a stripe down the outside of each arm
    e = 1e-3
    gs = lambda p: unit(np.stack([suit(p + e * np.eye(3)[i]) - suit(p - e * np.eye(3)[i]) for i in range(3)], 1))

    def onto(p):
        for _ in range(6):
            p = p - gs(p) * suit(p)[:, None]
        return p

    def lay(pts, off=0.004):
        p = onto(bspl(pts, lin(0, len(pts) - 1, 7 * len(pts))))
        n = gs(p)
        n = unit(n + 0.5 * np.roll(n, 1, 0) + 0.5 * np.roll(n, -1, 0))
        return p + n * off, n

    def ribbon_on(pts, w, off, edge=True):
        """a strap that hugs the suit across its whole width"""
        p, n = lay(pts, 0)
        s = unit(np.cross(unit(np.gradient(p, axis=0)), n))
        R = [onto(p + s * k) for k in lin(-w, w, 5)]
        M = [gs(r) for r in R]
        q = A([r + m * (off if abs(k) < 2 else off * 0.6) for k, r, m in zip(range(-2, 3), R, M)])
        N = A([unit(0.5 * m + 0.5 * n) for m in M])
        return [strip(q, N)] + (
            [strip([q[0] - N[0] * (off + 0.004), q[0]], -s), strip([q[-1], q[-1] - N[-1] * (off + 0.004)], s)] if edge else []
        )

    one('driver', 'fabric', body)
    both('driver', 'paint2', hand)
    S, L, W = JO['sh'], JO['elbow'], JO['wrist']
    o = A([0.075, 0.035, 0])
    both(
        'driver',
        'paint2',
        ribbon_on(
            [
                S + A([-0.045, 0.085, 0]),
                S + A([0.035, 0.075, 0]),
                lerp(S, L, 0.35) + o,
                lerp(S, L, 0.7) + o,
                L + A([0.060, 0.010, -0.010]),
                lerp(L, W, 0.3) + o,
                lerp(L, W, 0.62) + o,
                lerp(L, W, 0.80) + o,
            ],
            0.016,
            0.0016,
            False,
        )[0],
    )
    strap = lambda pts, w=0.022, off=0.004: ribbon_on(pts, w, off)
    bk = lay([(0, 0.44, 0.10), (0, 0.43, 0.11), (0, 0.42, 0.12)])[0][7]
    nb = unit(A([[0, 0.55, 0.83]]))[0]
    for m in (
        strap(
            [
                (0.088, 0.800, -0.300),
                (0.086, 0.822, -0.235),
                (0.082, 0.760, -0.130),
                (0.070, 0.645, -0.03),
                (0.045, 0.540, 0.05),
                bk + A([0.018, 0.012, 0]),
            ]
        )
        + strap([bk + A([0.02, 0, 0]), (0.09, 0.42, 0.12), (0.150, 0.375, 0.10), (0.178, 0.320, 0.04)], 0.020, 0.0085)
        + strap([bk + A([0.010, -0.012, 0.01]), (0.022, 0.40, 0.17), (0.030, 0.345, 0.20)], 0.015, 0.0085)
    ):
        both('driver', 'belt', m)
    m = lathe([(0.014, 0), (0.014, 0.020), (0.010, 0.027), (-0.004, 0.027)], 18)
    a = unit(np.cross(nb, A([1.0, 0, 0]))[None])[0]
    f = lambda v: v[:, :1] * nb + v[:, 1:2] * A([1.0, 0, 0]) + v[:, 2:] * a
    one('driver', 'metal', (f(m[0]) + bk + nb * 0.004, f(m[1]), m[2]))
    # neck restraint: yoke over the shoulders, collar behind the neck, two tethers to the helmet
    y = bspl([(0.098, 0.838, -0.275), (0.100, 0.842, -0.225), (0.096, 0.800, -0.150), (0.088, 0.735, -0.092)], lin(0, 3, 12))
    both(
        'driver',
        'carbon',
        join(*[k for k in sweep(y, [(-0.024, -0.006), (0.024, -0.006), (0.024, 0.006), (-0.024, 0.006)], (0, 0.7, 0.7))]),
    )
    t = np.radians(lin(98, 262, 17))
    w = lambda r, h: np.c_[r * np.sin(t), 0 * t + h, -0.215 + r * np.cos(t)]
    q = [w(0.104, 0.815), w(0.112, 0.872), w(0.119, 0.870), w(0.113, 0.812)]
    o = np.c_[np.sin(t), 0 * t, np.cos(t)]
    one(
        'driver',
        'carbon',
        [strip([q[0], q[1]], -o), strip([q[1], q[2]], [0, 1.0, 0]), strip([q[2], q[3]], o), strip([q[3], q[0]], [0, -1.0, 0])],
    )
    both('driver', 'fabric', tube([(0.100, 0.862, -0.262), (0.112, 0.884, -0.232), (0.1175, 0.905, -0.205)], 0.0042, 6))
    both(
        'driver',
        'metal',
        to(lathe([(0.006, 0), (0.006, 0.008), (0, 0.010)], 8), (1, 0, 0))
        and move(lathe([(0.006, 0), (0.006, 0.008), (0, 0.010)], 8), (0.1165, 0.907, -0.203)),
    )
    # helmet: visor opening cut out of the shell, the piece set back 6 mm in dark glass; chin vent; stripe
    ang = lambda V: np.c_[0.125 * np.arctan2(V[:, 0], V[:, 2] - HELM[2]), V[:, 1] - HELM[1]]
    vis = rounded(
        [
            (-0.172, -0.006),
            (-0.128, -0.034),
            (0.128, -0.034),
            (0.172, -0.006),
            (0.166, 0.030),
            (0.112, 0.054),
            (-0.112, 0.054),
            (-0.166, 0.030),
        ],
        0.014,
    )
    g = lambda V: sdf(ang(V), vis)
    sg = []
    shell, eye = split(helm, g, sg)
    for p, n in chain(sg, 0.012):
        b, l = rim(p, n, g, 0.0022, 0.0125)
        one('driver_head', 'helmet', b)
        one('driver_head', 'gap', l)
        ink('driver_head', p + X, 2, 'outline', False, edge=True)
    one('driver_head', 'glass', sink(eye, 0.0060))
    one('driver_head', 'gap', sink(eye, 0.012))
    sg = []
    c = rounded([(-0.050, -0.094), (0.050, -0.094), (0.040, -0.072), (-0.040, -0.072)], 0.008)
    g = lambda V: np.where(V[:, 2] > HELM[2], sdf(ang(V), c), 1.0)
    shell, w = split(shell, g, sg)
    for p, n in chain(sg, 0.012):
        b, l = rim(p, n, g, 0.0015, 0.006)
        one('driver_head', 'helmet', b)
        one('driver_head', 'gap', l)
    one('driver_head', 'gap', sink(w, 0.0055))
    band = lambda V: np.where(V[:, 1] > HELM[1] + 0.045, 0.017 - np.abs(V[:, 0]), -1.0)
    a, b = split(shell, band)
    one('driver_head', 'paint', a)
    one('driver_head', 'helmet', b)


def insides(add0):
    """seen through dark glass: big shapes. The helmet and the hands on the wheel matter in the garage"""
    lin = np.linspace
    HUB, HEAD_C = globals()['HUB'] - BACK, globals()['HEAD_C'] - BACK
    canopy = lambda x, z: globals()['canopy'](x, z + BACK[2])

    def add(n, mat, ms, both=True):
        add0(n, mat, [m if n == 'engine' else move(m, BACK) for m in (ms if isinstance(ms, list) else [ms])], both)

    ink = lambda n, P, *a, **k: globals()['ink'](n, A(P) + BACK, *a, **k)
    one = lambda n, mat, m: add(n, mat, m, False)
    one(
        'cabin', 'gap', strip([[(-0.68, 0.21, 0.98), (-0.68, 0.21, -0.54)], [(0.68, 0.21, 0.98), (0.68, 0.21, -0.54)]], [0, 1.0, 0])
    )
    [
        add('cabin', 'fabric', strip([[(0.66, 0.21, a), (0.65, 0.21, b)], [(0.67, 0.79, a), (0.66, 0.79, b)]], [-1.0, 0.1, 0]))
        for a, b in ((0.95, 0.58), (-0.42, -0.54))
    ]
    x = lin(0, 0.70, 12)
    add(
        'cabin',
        'fabric',
        strip([np.c_[x, canopy(x, 0 * x - 0.53) - 0.018, 0 * x - 0.53], np.c_[x, 0 * x + 0.2, 0 * x - 0.50]], [0, 0, 1.0]),
    )
    one(
        'cabin',
        'fabric',
        prism(
            [(0.98, 0.690), (0.60, 0.772), (0.475, 0.768), (0.43, 0.725), (0.50, 0.675), (0.62, 0.640), (0.98, 0.600)],
            'x',
            -0.69,
            0.69,
        ),
    )
    z = np.r_[0.93, lin(0.86, 0.06, 13), -0.02]
    yz = canopy(0 * z, z) - 0.026
    yz[0], yz[-1] = 0.69, yz[-1] + 0.0205
    one('cabin', 'paint2', sweep(np.c_[0 * z, yz, z], [(-0.024, -0.012), (0.024, -0.012), (0.024, 0.004), (-0.024, 0.004)]))
    for sx in (-0.30, 0.30):
        p = bspl(
            [
                (sx, 0.330, 0.440),
                (sx, 0.262, 0.310),
                (sx, 0.226, 0.170),
                (sx, 0.252, 0.040),
                (sx, 0.400, -0.055),
                (sx, 0.600, -0.180),
                (sx, 0.800, -0.300),
                (sx, 0.930, -0.365),
            ],
            lin(0, 7, 15),
        )
        w = np.interp(lin(0, 1, 15), [0, 0.4, 0.75, 1], [0.21, 0.22, 0.23, 0.13])
        b = np.interp(lin(0, 1, 15), [0, 0.3, 0.8, 1], [0.05, 0.09, 0.10, 0.02])
        one(
            'cabin',
            'fabric',
            sweep(
                p,
                np.stack(
                    [
                        np.stack([k * w, j * b + i], 1)
                        for k, j, i in ((-1, 1, 0), (-0.80, 0, 0), (0.80, 0, 0), (1, 1, 0), (1, 0, -0.05), (-1, 0, -0.05))
                    ],
                    1,
                ),
                (0, 0.6, 0.8),
            ),
        )
    bar = lambda p, n: tube(bspl(p, lin(0, len(p) - 1, n)), 0.017, 7)
    add(
        'cabin',
        'metal',
        [
            bar(
                [
                    (0.65, 0.25, -0.43),
                    (0.65, 0.60, -0.44),
                    (0.63, 0.83, -0.44),
                    (0.47, 1.045, -0.44),
                    (0.25, 1.105, -0.44),
                    (0, 1.108, -0.44),
                ],
                18,
            ),
            bar([(0.30, 1.098, -0.44), (0.20, 1.116, -0.36), (0.09, 1.117, -0.20), (0.020, 1.099, 0.0)], 12),
            bar([(0.45, 1.035, -0.44), (0.43, 0.955, -0.70), (0.415, 0.845, -1.02), (0.40, 0.765, -1.15)], 10),
            bar([(0.650, 0.43, -0.43), (0.652, 0.40, 0.0), (0.645, 0.37, 0.47)], 8),
        ],
    )
    one('cabin', 'metal', tube([(-0.63, 0.40, -0.45), (0.40, 1.06, -0.45)], 0.015, 7))
    # wheel, driver
    up = np.cross(COL_AX, A([1.0, 0, 0])) * -1
    t = lin(0, 2 * np.pi, 25)
    ring = lambda r: HUB + r * (np.cos(t)[:, None] * A([1.0, 0, 0]) + np.sin(t)[:, None] * up)
    one('steering', 'fabric', tube(ring(0.150), 0.013, 7))
    ink('steering', ring(0.150), 2, 'outline', False)
    for a in (0, 180, 270):
        d = math.cos(math.radians(a)) * A([1.0, 0, 0]) + math.sin(math.radians(a)) * up
        one('steering', 'carbon', tube([HUB, HUB + d * 0.075, HUB + d * 0.145], [0.016, 0.010, 0.010], 6))
    one('steering', 'carbon', tube([HUB + COL_AX * 0.016, HUB, HUB - COL_AX * 0.16], [0.034, 0.034, 0.018], 10))
    one('steering', 'carbon', tube([HUB + COL_AX * 0.0165, HUB + COL_AX * 0.016], [0.0005, 0.034], 10))
    human(add0)
    # engine under the split window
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


# ------------------------------------------------------------------ pictures
# fmt: off
VIEWS = dict(chase=((2.2, 1.9, -5.5), (.05, .60, -.35), 50), front34=((2.75, .80, 4.75), (.10, .52, .15), 47), side=((11, .95, -.09), (0, .66, -.09), 28.3), blade=((2.5, 1.75, -.15), (.90, .62, -.68), 24), rcorner=((2.0, 1.1, -4.3), (.86, .42, -2.0), 22), chase0=((0, 1.9, -5.5), (0, .62, -.35), 46), top=((0, 12, -.08), (0, 0, -.08), 24.5), front=((0, .85, 9), (0, .68, 0), 20.5), rear=((0, 1.05, -9), (0, .72, 0), 20.5),
             cabin=((2.7, 1.45, 1.3), (.10, .86, -.05), 34), wheel=((2.6, .55, -2.6), (.98, .42, -1.35), 34), tail=((1.35, 1.05, -4.5), (.15, .50, -2.0), 36), hood=((.95, 2.0, 2.9), (.08, .60, 1.25), 44), corner=((1.9, .55, 3.7), (.70, .42, 1.8), 30), deck=((.75, 1.75, -3.1), (.10, .86, -1.95), 34), garage=((2.55, 1.25, 1.75), (.35, .62, .0), 38), man=((1.75, 1.05, .75), (.30, .66, .03), 40), man2=((.75, 1.15, 1.75), (.30, .70, -.02), 34), manback=((1.35, 1.35, -1.35), (.30, .70, -.05), 34), window=((2.3, 1.25, .35), (.30, .86, -.12), 22), screen=((1.35, 1.45, 2.1), (.27, .88, -.05), 24), rearlow=((.45, .35, -4.7), (.08, .44, -2.0), 38), under=((1.5, .10, -3.9), (.30, .36, -1.95), 40), lampeye=((1.15, .52, 3.4), (.70, .46, 1.95), 26), close34=((1.45, .85, 2.75), (.62, .50, 1.85), 52), game=((.9, 2.0, -5.6), (0, .75, .6), 89.2), rear34=((-3.4, .95, -4.6), (0, .60, -.35), 46), real=((2.2, 1.9, -5.5), (0, .75, 0), 85), low=((3.6, .55, 3.0), (0, .50, .25), 50),
             nose=((2.2, 1.15, 3.6), (.30, .60, 1.35), 38), hip=((2.6, 1.35, -3.6), (.30, .70, -1.1), 42))
COL = dict(paint=((.55, .035, .012), .16, 0, 1), paint2=((.78, .69, .54), .22, 0, 1), carbon=((.040, .041, .045), .36, 0, 0), glass=((.006, .007, .008), .03, 0, 1), lamp_front=((.30, .32, .34), .06, 0, 1), lamp_rear=((.35, .004, .004), .10, 0, 1),
           metal=((.45, .45, .46), .28, 1, 0), rubber=((.034, .034, .035), .55, 0, 0), rim=((.30, .24, .13), .28, 1, 0), fabric=((.075, .077, .082), .85, 0, 0), helmet=((.8, .8, .8), .2, 0, 1), belt=((.42, .022, .012), .95, 0, 0), gap=((.004, .004, .004), .8, 0, 0))
# fmt: on
def scene(parts):
    import bpy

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
    return bpy, s


def look(bpy, s, mode):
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
            from mathutils import Vector

            ob.rotation_euler = (Vector((0, 0, 0.5)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
            ob.visible_glossy = False
    gc = 0.06 if mode in ('gloss', 'zebra') else 0.50 if mode == 'clay' else 0.42
    q = bpy.data.materials['ground'].node_tree.nodes['Principled BSDF'].inputs
    q['Base Color'].default_value = (gc, gc, gc, 1)
    q['Roughness'].default_value = 0.9


def sheet(parts, modes, views, w, spp, dev, name, cols=2):
    bpy, s = scene(parts)
    from mathutils import Vector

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
        look(bpy, s, mode)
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


def clearance(parts, report=True):
    """each wheel is a solid of revolution, so the distance from any point of the body to it is exact: sweep all poses, sample the body every 14 mm or closer"""
    res = []
    for W, name, steer in ((WF, 'front', LOCK), (WR, 'rear', (0,))):
        r, w = W['r'], W['w'] / 2
        pro = bspl([(x * w, q, 0) for x, q in tyre(W)], np.linspace(0, 12, 40))[::-1, :2]
        pro = pro[pro[:, 1] > r - 0.055]
        poly = np.r_[[[-1.05 * w, 0]], pro, [[1.05 * w, 0]]]
        o = A([W['x'], W['y'], W['z']])
        reach = math.hypot(r, 1.05 * w) + 0.05
        pts, tag, names = [], [], []
        for node, mat, m in parts:
            if node[0] == '_' or node[:5] in ('wheel', 'brake') or not len(m[2]):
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
    if report:
        for t in list(out.values())[:9]:
            print('  %-5s %-9s %-7s %6.1f mm  steer %+3d  height %+.2f  at %s' % (t[0], t[1], t[2], t[3] * 1000, t[4], t[5], t[6]))
        print(
            'clearance: smallest %.1f mm over %d poses (front), %d (rear), %s'
            % (res[0][3] * 1000, len(LOCK) * len(BUMP), len(BUMP), 'OK' if res[0][3] >= 0.008 else 'TOO CLOSE')
        )
    return res[0][3]


# ------------------------------------------------------------------ two more checks: nothing floats, nothing pokes through
def islands(m):
    """connected pieces of a mesh as lists of triangles; corners at the same place count as one"""
    V, N, F = m
    ids = np.unique(np.round(V * 1e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    f = pieces(ids[F])
    return [V[F[f == k]] for k in np.unique(f)]


def _bvh(T):
    from mathutils.bvhtree import BVHTree

    T = np.asarray(T)
    return BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)


def loose(parts, tol=0.001):
    """pieces that touch (cross, or come within 1 mm) belong together; every piece must hang on the car through such contacts"""
    import bpy
    from mathutils import Vector

    P = [(n, m, t) for n, m, k in parts if n[0] != '_' and n[:5] not in ('wheel', 'brake') and n[-2:] != '_R' for t in islands(k)]
    own = np.concatenate([np.full(len(t), i) for i, (_, _, t) in enumerate(P)])
    T = np.concatenate([t for _, _, t in P])
    B = _bvh(T)
    par = list(range(len(P)))

    def root(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i

    trees = [_bvh(t) for _, _, t in P]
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
    M = _bvh(T[np.isin(own, np.flatnonzero(r == main))])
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
    print('loose: %d pieces in all, %d floating %s' % (len(P), len(bad), 'OK' if not bad else ''))
    return bad


INSIDE, SKIN = [], []  # (name, mesh) of lamp parts; the outer skin before anything was cut from it


def poke(parts, tol=0.001):
    """lamps, engine, cabin, driver, brakes: does a corner lie outside the uncut skin?"""
    import bpy

    T = np.concatenate([m[0][m[2]] for m in SKIN])
    N = np.concatenate([m[1][m[2]].mean(1) for m in SKIN])
    B = _bvh(T)
    bad = {}
    test = [(a, m) for a, m in INSIDE] + [
        (n + ' ' + m, k)
        for n, m, k in parts
        if n in ('engine', 'cabin', 'driver', 'driver_head', 'steering', 'brake_F', 'brake_R', 'glass')
        or (n == 'body' and m[:4] == 'lamp')
    ]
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
    return bad


# ------------------------------------------------------------------ export: ray.glb (quantised) and ray_ink.json
def pivots():
    return dict(
        body=(0, 0, 0),
        door_L=(0.70, 0.815, 0.345),
        door_R=(-0.70, 0.815, 0.345),
        wing=(0, 0, 0),
        glass=(0, 0, 0),
        cabin=(0, 0, 0),
        driver=(0, 0, 0),
        driver_head=(0.30, 0.815, -0.215),
        steering=tuple(HUB),
        engine=(0, 0, 0),
        wheel_F=(WF['x'], WF['y'], WF['z']),
        brake_F=(WF['x'], WF['y'], WF['z']),
        wheel_R=(WR['x'], WR['y'], WR['z']),
        brake_R=(WR['x'], WR['y'], WR['z']),
    )


def steer_basis():
    z = COL_AX
    x = A([-1.0, 0, 0])
    y = np.cross(z, x)
    return np.stack([x, y, z], 1)  # columns: local axes in the car, +Z along the column towards the driver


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
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    def tree(sel):
        V, F, k = [], [], 0
        [(V.append(m[0]), F.append(m[2] + sum(len(v) for v in V[:-1]))) for _, _, m in sel]
        return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist(), all_triangles=True)

    wh = lambda p: p[0].strip('_')[:5] in ('wheel', 'brake')
    T = {True: tree([p for p in parts if wh(p)]), False: tree([p for p in parts if not wh(p)])}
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
    """vertex colours: R how open the place is, G how close to a crisp edge"""
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree
    from mathutils import Vector

    V, F, k = [], [], 0
    for (node, mat), (v, n, f) in nodes.items():
        if mat != 'glass':
            V.append(v)
            F.append(f + k)
            k += len(v)
        if node[:5] in ('wheel', 'brake') and mat != 'glass':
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
        hard = mat not in ('gap', 'glass', 'fabric', 'rubber')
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
        col[node, mat] = np.stack(
            [np.clip(ao * 1.04, 0, 1) ** 1.15, np.clip(g, 0, 1), 0 * g + (mat == 'lamp_front!'), 0 * g + 1], 1
        )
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


def export(parts, folder, name='ray', rays=40):
    """one glTF file: quantised positions and normals, COLOR_0 from shade(), every node on its own pivot"""
    import json, struct

    os.makedirs(folder, exist_ok=True)
    piv = pivots()
    nodes = {}
    parts = orient(true_normals(parts))
    for node, mat, m in parts:
        if node[0] != '_':
            nodes.setdefault((node, mat), []).append(m)
    nodes = {k: weld(v) for k, v in nodes.items()}
    col = shade(nodes, rays)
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
        Q = steer_basis() if node == 'steering' else np.eye(3)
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
        wheels={k: [W['x'], W['y'], W['z'], W['r'], W['w']] for k, W in (('F', WF), ('R', WR))},
        wheelbase=round(WF['z'] - WR['z'], 3),
        size=size,
    )
    gn.append(dict(name='ray', children=top, extras=ex))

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
        asset=dict(version='2.0', generator='loose-lines blender/car.py'),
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


def pen(nodes, folder):
    """the lines a designer would draw, from the same curves that cut the skin, lifted 2 mm off the surface"""
    import json

    piv = pivots()
    lines = {}
    for name, L in INK.items():
        for P, w, k in L:
            inside = (
                (sdf(P[:, [2, 1]], DOOR) < 0) & (np.abs(P[:, 0]) > 0.45) & (np.abs(P[:, 2]) < 0.9)
                if name == 'body'
                else np.zeros(len(P), bool)
            )
            cut = np.flatnonzero(np.diff(inside.astype(int))) + 1
            for run in np.split(np.arange(len(P)), cut):  # a line that crosses the door is cut in two and shared out
                if run[-1] + 1 < len(P) and len(run):
                    run = np.r_[run, run[-1] + 1] if not inside[run[0]] else run
                if len(run) > 1:
                    lines.setdefault(('door_L' if P[run].mean(0)[0] > 0 else 'door_R') if inside[run[0]] else name, []).append(
                        (P[run], w, k)
                    )
    from mathutils.kdtree import KDTree

    out = {}
    total = 0
    for name, L in lines.items():
        if name[0] == '_' or name not in piv:
            continue
        v, n = (np.concatenate([nodes[k][i] for k in nodes if k[0] == name and k[1] != 'gap']) for i in (0, 1))
        kd = KDTree(len(v))
        [kd.insert(p, i) for i, p in enumerate(v.tolist())]
        kd.balance()
        Q = steer_basis() if name == 'steering' else np.eye(3)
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
    f = os.path.join(folder, 'ray_ink.json')
    json.dump(dict(parts=out), open(f, 'w'), separators=(',', ':'))
    print('->', f, os.path.getsize(f) // 1024, 'kB', total, 'segments', {k: len(v) for k, v in out.items()})


def doors(parts, ang):
    """swing both doors up about their front hinges: a lean outwards, then the lift, as the game does it"""
    if not ang:
        return parts
    P = pivots()
    return [
        (
            (n, k, rot(rot(m, (0, 0, 1), 0.22 if n == 'door_L' else -0.22, P[n]), (1, 0, 0), math.radians(ang), P[n]))
            if n[:4] == 'door'
            else (n, k, m)
        )
        for n, k, m in parts
    ]


def count(parts):
    n = {}
    for node, mat, m in parts:
        if node[0] != '_':
            n[node] = n.get(node, 0) + len(m[2])
    return n


if __name__ == '__main__':
    if '--export' in sys.argv:  # both models and the pen lines
        k = sys.argv.index('--export') + 1
        folder = sys.argv[k] if k < len(sys.argv) and sys.argv[k][:2] != '--' else os.path.join(HERE, '..', 'public', 'car')
        for name, (q, fine) in MODELS.items():
            nodes = export(build(q, fine)[0], folder, name, arg('--rays', 40))
            if name == 'ray':
                pen(nodes, folder)
        sys.stdout.flush()
        os._exit(0)
    q, fine = MODELS[arg('--model', 'ray')]
    parts = doors(build(arg('--q', q), arg('--fine', fine))[0], arg('--door', 0.0))
    if '--noglass' in sys.argv:
        parts = [p for p in parts if p[1] != 'glass']
    if '--only' in sys.argv:
        parts = [p for p in parts if p[0] in arg('--only', '').split(',')]
    V = np.concatenate([m[0] for _, _, m in parts])
    n = count(parts)
    print('built %.1fs, %d triangles' % (time.time() - T0, sum(n.values())), n, 'bounds', V.min(0).round(3), V.max(0).round(3))
    if '--clear' in sys.argv:
        clearance(parts)
    if '--loose' in sys.argv:
        loose(parts)
    if '--poke' in sys.argv:
        poke(parts)
        print('against: %d faces with a corner normal turned the wrong way' % against(parts))
    if '--sheet' in sys.argv:
        import bpy

        sheet(
            true_normals(parts),
            arg('--sheet', 'clay').split(','),
            arg('--views', 'chase,front34,side,top,front,rear').split(','),
            arg('--w', 800),
            arg('--spp', 12),
            arg('--dev', 'CPU'),
            arg('--name', 'm2'),
            arg('--cols', 2),
        )
    sys.stdout.flush()
    os._exit(0)
