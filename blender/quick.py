"""Fast look at the car without Blender: numpy z-buffer, true normals, clay / horizon reflection / zebra / colour. Seconds on one thread.
  python quick.py gloss chase,front34,side,top,front,rear [--w 800] [--ss 2] [--cols 2] [--name q] [--q 1]
Reflections are of the world only (no self reflection), which is what a surfacing check needs."""

import os, sys, time

sys.dont_write_bytecode = True
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(k, '2')
import numpy as np, cv2, importlib

cv2.setNumThreads(2)
T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import car

A = np.array


def merge(parts):
    names = sorted({p[1] for p in parts})
    k = 0
    V, N, F, M = [], [], [], []
    for _, mat, (v, n, f) in parts:
        V.append(v)
        N.append(n)
        F.append(f + k)
        M.append(np.full(len(f), names.index(mat)))
        k += len(v)
    return np.concatenate(V).astype(np.float32), np.concatenate(N).astype(np.float32), np.concatenate(F), np.concatenate(M), names


def gbuf(G, view, W, Hh):
    V, N, F, M, names = G
    p, t, fov = car.VIEWS[view]
    p = A(p, float)
    t = A(t, float)
    fw = t - p
    fw /= np.linalg.norm(fw)
    up = A([0, 1.0, 0]) if view != 'top' else A([1.0, 0, 0])
    r = np.cross(fw, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, fw)
    f = 0.5 * W / np.tan(np.radians(fov) / 2)
    q = V - p
    z = q @ fw
    x = W / 2 + f * (q @ r) / z
    y = Hh / 2 - f * (q @ u) / z
    T = np.stack([x, y, 1 / z], -1).astype(np.float32)[F]
    L = np.maximum.reduce([np.hypot(T[:, i, 0] - T[:, j, 0], T[:, i, 1] - T[:, j, 1]) for i, j in ((0, 1), (1, 2), (2, 0))])
    n = np.ceil(L / 0.85).astype(int).clip(1, 400)
    bk = A([1, 2, 3, 4, 5, 6, 8, 10, 13, 17, 22, 28, 36, 46, 60, 80, 110, 150, 200, 280, 400])
    n = bk[np.searchsorted(bk, n)]
    away = ((N[F].mean(1) * (V[F[:, 0]] - p)).sum(1) > 0) & np.isin(
        M, [i for i, k in enumerate(names) if k in ('paint', 'glass', 'rubber', 'paint2')]
    )
    on = ~away & (T[..., 0].max(1) > 0) & (T[..., 0].min(1) < W) & (T[..., 1].max(1) > 0) & (T[..., 1].min(1) < Hh)
    zb = np.zeros(W * Hh, np.float32)
    ti = np.full(W * Hh, -1)
    ba = np.zeros((W * Hh, 2), np.float32)
    for k in np.unique(n):
        ids = np.flatnonzero((n == k) & on)
        i, j = np.meshgrid(np.arange(k), np.arange(k), indexing='ij')
        m = i + j < k
        b = np.stack([(i[m] + 1 / 3) / k, (j[m] + 1 / 3) / k], 1)
        m = i + j < k - 1
        b = np.r_[b, np.stack([(i[m] + 2 / 3) / k, (j[m] + 2 / 3) / k], 1)].astype(np.float32)
        step = max(1, 3000000 // len(b))
        for s in range(0, len(ids), step):
            d = ids[s : s + step]
            Q = T[d]
            P = Q[:, None, 0] + (Q[:, None, 1] - Q[:, None, 0]) * b[None, :, :1] + (Q[:, None, 2] - Q[:, None, 0]) * b[None, :, 1:]
            P = P.reshape(-1, 3)
            ix, iy = P[:, 0].astype(int), P[:, 1].astype(int)
            ok = np.flatnonzero((P[:, 0] >= 0) & (ix < W) & (P[:, 1] >= 0) & (iy < Hh))
            c = iy[ok] * W + ix[ok]
            iz = P[ok, 2]
            np.maximum.at(zb, c, iz)
            h = zb[c] == iz
            c, o = c[h], ok[h]
            ti[c] = d[o // len(b)]
            ba[c] = b[o % len(b)]
    hit = ti >= 0
    g = F[ti[hit]]
    w = np.c_[1 - ba[hit].sum(1), ba[hit]]
    w = w / z[g]
    w /= w.sum(1, keepdims=True)
    nn = np.einsum('ij,ijk->ik', w, N[g])
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    pp = np.einsum('ij,ijk->ik', w, V[g])
    vd = pp - p
    vd /= np.linalg.norm(vd, axis=1, keepdims=True)
    s = (nn * vd).sum(1)
    nn = np.where((s > 0)[:, None], -nn, nn)
    X, Y = np.meshgrid((np.arange(W) + 0.5 - W / 2) / f, (Hh / 2 - np.arange(Hh) - 0.5) / f)
    D = fw + X[..., None] * r + Y[..., None] * u
    D /= np.linalg.norm(D, axis=-1, keepdims=True)
    return hit, M[ti[hit]], nn, pp, vd, np.where(hit, 1 / np.maximum(zb, 1e-6), 0), D.reshape(-1, 3), p


def env(d, mode):
    e = d[:, 1]
    if mode == 'zebra':
        return np.where(np.sin(np.arcsin(e.clip(-1, 1)) * 22) > 0, 1.0, 0.03)
    k = np.interp(
        e, [-1, -0.03, 0, 0.015, 0.2, 0.48, 0.62, 0.74, 0.80, 1], [0.02, 0.07, 0.14, 1.15, 0.85, 0.34, 0.16, 0.16, 1.35, 1.5]
    )
    return k


SH = {}


def ground(parts_V, c):
    """soft contact shadow on the paper, 2 cm cells"""
    if 'g' not in SH:
        m = parts_V[:, 1] < 1.0
        w = np.exp(-parts_V[m, 1] / 0.35)
        h = np.zeros((400, 300), np.float32)
        i = ((parts_V[m, 2] + 4) * 50).astype(int).clip(0, 399)
        j = ((parts_V[m, 0] + 3) * 50).astype(int).clip(0, 299)
        np.maximum.at(h, (i, j), w)
        h = cv2.morphologyEx(h, cv2.MORPH_CLOSE, np.ones((9, 9)))
        SH['g'] = cv2.GaussianBlur(h, (0, 0), 5) * 0.6 + cv2.GaussianBlur(h, (0, 0), 16) * 0.4
    a, b = (c[:, 2] + 4) * 50, (c[:, 0] + 3) * 50
    ok = (a > 0) & (a < 399) & (b > 0) & (b < 299)
    return np.where(ok, SH['g'][a.astype(int).clip(0, 399), b.astype(int).clip(0, 299)], 0)


COL = {k: A(v[0]) for k, v in car.COL.items()}
COL['lamp_front!'] = A([3.0, 2.9, 2.6])
COL['lamp_rear'] = A([0.9, 0.03, 0.02])
COL['rubber'] = A([0.05, 0.05, 0.05])
COL['carbon'] = A([0.045, 0.045, 0.05])


def shade(G, view, mode, W, Hh):
    if view not in SH:
        SH[view] = gbuf(G, view, W, Hh)
    hit, mat, n, P, vd, z, D, eye = SH[view]
    names = G[4]
    img = np.zeros((W * Hh, 3), np.float32)
    dn = D[:, 1]
    t = np.where(dn < -1e-3, -eye[1] / np.minimum(dn, -1e-3), 1e3)
    gp = eye + D * t[:, None]
    sh = ground(G[0], gp)
    fade = np.clip(t / 40, 0, 1)
    dark = mode in ('gloss', 'zebra')
    gc = (0.10 if dark else 0.62) * (1 - 0.8 * sh)
    sky = 0.42 if dark else 0.80
    img[:] = (np.where(dn < 0, gc * (1 - fade) + sky * fade * (0.5 if dark else 1), sky))[:, None]
    Z = z.reshape(Hh, W).astype(np.float32)
    mk = (Z > 0).astype(np.float32)
    ao = np.ones(Hh * W, np.float32)
    for r, k in ((0.03, 0.55), (0.10, 0.75), (0.28, 0.6)):
        px = max(1.0, r * W / 6.0)
        bl = cv2.GaussianBlur(Z, (0, 0), px) / np.maximum(cv2.GaussianBlur(mk, (0, 0), px), 1e-3)
        ao *= np.exp(-k * np.clip((Z - bl) / r, 0, 2.5)).ravel()
    ao = ao[hit] * np.clip(0.45 + 0.55 * (P[:, 1] / 0.35), 0.35, 1) ** np.where(n[:, 1] < 0.3, 1, 0.3)
    L = A([0.45, 0.75, 0.48])
    L = L / np.linalg.norm(L)
    rf = vd - 2 * (vd * n).sum(1)[:, None] * n
    F = 0.05 + 0.95 * (1 - np.abs((vd * n).sum(1))) ** 5
    E = env(rf, mode if mode == 'zebra' else 'gloss')
    E = E * np.where(rf[:, 1] < 0, 1 - 0.75 * ground(G[0], P + rf * (P[:, 1] / np.maximum(-rf[:, 1], 0.02))[:, None]), 1)
    dif = (0.35 + 0.40 * (0.5 + 0.5 * n[:, 1]) + 0.55 * np.clip(n @ L, 0, 1)) * ao
    c = np.zeros((len(n), 3))
    for i, nm in enumerate(names):
        m = mat == i
        paint = nm in ('paint', 'paint2')
        gl = nm == 'glass'
        if mode == 'clay':
            b = 0.52 if paint else 0.16 if gl else 0.05 if nm == 'gap' else 0.20 if nm in ('carbon', 'rubber') else 0.34
            c[m] = (b * dif[m] + (F[m] * E[m] * 0.8 if gl else 0))[:, None]
        elif dark:
            c[m] = ((0.55 + 0.45 * F[m]) * E[m] if paint or gl else 0.10 * dif[m] if nm != 'gap' else 0.01 + 0 * dif[m])[:, None]
        else:
            g = 1.0 if paint or gl or 'lamp' in nm else 0.35
            c[m] = COL[nm] * dif[m][:, None] * 1.25 + (F[m] * E[m] * g * ao[m] ** 0.5)[:, None] if nm != 'gap' else 0.004
    img[hit] = c
    return img.reshape(Hh, W, 3)


def sheet(G, mode, views, w=800, ss=1.0, cols=2, name='q'):
    h = int(w * 0.5625)
    rows = -(-len(views) // cols)
    S = np.zeros((rows * h, cols * w, 3), np.float32)
    for i, v in enumerate(views):
        y, x = i // cols * h, i % cols * w
        S[y : y + h, x : x + w] = cv2.resize(shade(G, v, mode, int(w * ss), int(h * ss)), (w, h), interpolation=cv2.INTER_AREA)
    S = np.clip(S, 0, None)
    S = S / (1 + 0.18 * S) * 1.1
    f = os.path.join(HERE, '..', 'shots', 'car', '%s_%s.jpg' % (name, mode))
    cv2.imwrite(f, (np.clip(S, 0, 1)[..., ::-1] ** (1 / 2.2) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print('->', os.path.normpath(f), '%.1fs' % (time.time() - T0))


if __name__ == '__main__':
    parts, info = car.build(car.arg('--q', 1.0))
    parts = [p for p in parts if p[1] != 'glass' or '--glass' in sys.argv]
    print('built %.1fs' % (time.time() - T0))
    a = [x for x in sys.argv[1:3] if not x.startswith('--')]
    modes = (a[0] if a else 'clay').split(',')
    views = (a[1] if len(a) > 1 else 'chase,front34,side,top,front,rear').split(',')
    G = merge(parts)
    for m in modes:
        sheet(G, m, views, car.arg('--w', 800), car.arg('--ss', 1.0), car.arg('--cols', 2), car.arg('--name', 'q'))
