// How the small figures are made: a flat outline, drawn once as a path, that swells a little toward the middle like a pastry. Seen from the road it is a painted figure; it still has a back, and light runs over it.
import { earcut, TAU } from '../../core/math.js'
import { V } from '../../kit/sketch.js'

/** A path as in SVG (M L H V C S Q Z, capital letters or small) to a list of points; y is up. n: points per curve. */
export function path(str, n = 5) {
  const T = str.match(/[a-zA-Z]|-?\d*\.?\d+/g),
    P = []
  let i = 0,
    c = '',
    x = 0,
    y = 0,
    lx = 0,
    ly = 0
  const num = () => +T[i++]
  while (i < T.length) {
    if (/[a-zA-Z]/.test(T[i])) c = T[i++]
    const C = c.toUpperCase(),
      rx = c === C ? 0 : x,
      ry = c === C ? 0 : y
    if (C === 'Z') continue
    if (C === 'H') P.push([(x = num() + rx), y])
    else if (C === 'V') P.push([x, (y = num() + ry)])
    else if (C === 'M' || C === 'L') {
      x = num() + rx
      y = num() + ry
      P.push([x, y])
    } else {
      const q = C === 'Q',
        a = C === 'S' ? [2 * x - lx, 2 * y - ly] : [num() + rx, num() + ry],
        b = q ? a : [num() + rx, num() + ry],
        e = [num() + rx, num() + ry]
      for (let k = 1; k <= n; k++) {
        const t = k / n,
          u = 1 - t
        P.push(
          q
            ? [u * u * x + 2 * u * t * a[0] + t * t * e[0], u * u * y + 2 * u * t * a[1] + t * t * e[1]]
            : [
                u * u * u * x + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * e[0],
                u * u * u * y + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * e[1]
              ]
        )
      }
      ;[lx, ly] = b
      ;[x, y] = e
    }
    if (C !== 'C' && C !== 'S') {
      lx = x
      ly = y
    }
  }
  return P
}
export const turned = (P, a, x = 0, y = 0, k = 1) => {
  const c = Math.cos(a) * k,
    s = Math.sin(a) * k
  return P.map(([p, q]) => [x + p * c - q * s, y + p * s + q * c])
}
export const flip = (P) => P.map(([x, y]) => [-x, y])
export const move = (P, x, y, k = 1, ky = k) => P.map(([a, b]) => [a * k + x, b * ky + y])
/** A band along a line of points: necks, tails, legs, sleeves. w: its width at each point, or one number. */
export function band(L, w, { round = 1 } = {}) {
  const n = L.length,
    A = [],
    B = [],
    W = (i) => (Array.isArray(w) ? w[Math.min(w.length - 1, Math.round((i / (n - 1)) * (w.length - 1)))] : w) / 2,
    at = (i) => {
      const p = L[Math.max(0, i - 1)],
        q = L[Math.min(n - 1, i + 1)],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
    }
  for (let i = 0; i < n; i++) {
    const [tx, ty] = at(i),
      k = W(i)
    A.push([L[i][0] - ty * k, L[i][1] + tx * k])
    B.push([L[i][0] + ty * k, L[i][1] - tx * k])
  }
  const cap = (i, s) => {
    const [tx, ty] = at(i),
      k = W(i) * round * s
    return [L[i][0] + tx * k, L[i][1] + ty * k]
  }
  return [...A, ...(round ? [cap(n - 1, 1)] : []), ...B.reverse(), ...(round ? [cap(0, -1)] : [])]
}
/** A smooth line through points. */
export function through(P, n = 4, closed = false) {
  const m = P.length,
    at = (i) => (closed ? P[(i + m) % m] : P[Math.max(0, Math.min(m - 1, i))]),
    o = []
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < n; k++) {
      const t = k / n
      o.push(
        b.map(
          (_, j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
        )
      )
    }
  }
  if (!closed) o.push(P[m - 1])
  return o
}
export const ring = (x, y, rx, ry = rx, n = 14, a0 = 0) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + (i / n) * TAU) * rx, y + Math.sin(a0 + (i / n) * TAU) * ry])
const area = (P) => {
  let a = 0
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      q = P[(i + 1) % P.length]
    a += p[0] * q[1] - q[0] * p[1]
  }
  return a / 2
}
/**
 * The pastry. P: outline in the XY plane, z: where its middle lies, t: how thick (default: a third of its width), r: how far in the rim runs, color, tone. back: false leaves the back out. pen: its outline (false for none).
 */
export function puff(g, P, color, { z = 0, t, r, back = true, pen, tone = 0, flat = 0.25, line = true, thin = false } = {}) {
  let S = area(P)
  if (S < 0) {
    P = [...P].reverse()
    S = -S
  }
  const n = P.length
  let len = 0
  for (let i = 0; i < n; i++) len += Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1])
  r ??= (0.8 * S) / len
  t ??= r * 0.8
  const N = P.map((p, i) => {
      const a = P[(i + n - 1) % n],
        b = P[(i + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
    }),
    rings = thin
      ? [
          [0, 0, 0.45, 0.9],
          [1, 1, 0.05, 1]
        ]
      : [
          [0, 0, 1, 0.05],
          [0.42, 0.72, 0.72, 0.7],
          [1, 1, flat, 1]
        ],
    last = rings.length - 1,
    I = earcut(P.map((p, i) => [p[0] - N[i][0] * r, p[1] - N[i][1] * r]))
  for (const q of back ? [1, -1] : [1]) {
    const W = [],
      M = [],
      T = []
    for (const [k, h, side, up] of rings)
      P.forEach((p, i) => {
        const a = [p[0] - N[i][0] * r * k, p[1] - N[i][1] * r * k, z + q * t * h],
          w = g.xf(a),
          e = g.xf([a[0] + N[i][0] * side * 0.01, a[1] + N[i][1] * side * 0.01, a[2] + q * up * 0.01])
        W.push(w)
        M.push(V.norm(V.sub(e, w)))
      })
    for (let j = 0; j < last; j++)
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n)
        q > 0 ? T.push(a, b, b + n, a, b + n, a + n) : T.push(b, a, a + n, b, a + n, b + n)
      }
    for (let i = 0; i < I.length; i += 3)
      q > 0
        ? T.push(last * n + I[i], last * n + I[i + 1], last * n + I[i + 2])
        : T.push(last * n + I[i + 1], last * n + I[i], last * n + I[i + 2])
    g.piece(W, T, M, color, tone)
  }
  if (line)
    g.path(
      P.map((p) => [p[0], p[1], z]),
      { closed: true, over: 0, ...pen }
    )
  return { z: z + t, t }
}
/** Lines drawn on the front of something at height z, and on its back at -z. L: list of lists of points. */
export function lines(g, L, z, pen, back = true) {
  for (const l of L)
    for (const q of back ? [1, -1] : [1])
      g.path(
        l.map(([x, y]) => [x, y, q * z]),
        { over: 0, rank: 2, w: 1, ...pen }
      )
}
/** A flat board of thickness t (or [z0, z1]): letters, signs, shields. */
export function slab(g, P, z0, z1, color, { side = color, tone = 0, line = true, pen, back = true } = {}) {
  if (area(P) < 0) P = [...P].reverse()
  const n = P.length,
    I = earcut(P),
    put = (z, q) => {
      const W = P.map((p) => g.xf([p[0], p[1], z])),
        e = g.xf([P[0][0], P[0][1], z + q]),
        N = V.norm(V.sub(e, W[0])),
        T = []
      for (let i = 0; i < I.length; i += 3) q > 0 ? T.push(I[i], I[i + 1], I[i + 2]) : T.push(I[i + 1], I[i], I[i + 2])
      g.piece(W, T, N, color, tone)
    }
  put(z1, 1)
  if (back) put(z0, -1)
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      q = [g.xf([a[0], a[1], z1]), g.xf([a[0], a[1], z0]), g.xf([b[0], b[1], z0]), g.xf([b[0], b[1], z1])]
    g.piece(q, [0, 1, 2, 0, 2, 3], V.norm(V.cross(V.sub(q[1], q[0]), V.sub(q[2], q[0]))), side, tone + 0.12)
  }
  if (line)
    for (const z of back ? [z1, z0] : [z1])
      g.path(
        P.map((p) => [p[0], p[1], z]),
        { closed: true, over: 0, ...pen }
      )
}
/** Which of the sixteen directions does the frame we are drawing in face? */
export function facing(g) {
  const o = g.xf([0, 0, 0]),
    f = g.xf([0, 0, 1])
  return Math.round((Math.atan2(f[0] - o[0], f[2] - o[2]) / TAU) * 16 + 32) & 15
}
/** Everything inside belongs to one object that lives in this way (LIFE in src/ink/gold.js), about its own origin. */
export const alive = (g, life, fn) => g.bone(life * 16 + facing(g), fn)

// ---- round things. The kit gives every facet its own four corners, so that a wall can fall to pieces; here a stem or a ball is one piece with shared corners, a third of the weight.
const skin = (g, rows, cols, at, color, tone, o = {}) => {
  // at(row, col) -> [point, point a little further out]; `parts` pieces along the rows
  const parts = o.parts || 1
  for (let q = 0; q < parts; q++) {
    const a = Math.floor((q * (rows - 1)) / parts),
      b = Math.floor(((q + 1) * (rows - 1)) / parts),
      W = [],
      N = [],
      T = []
    if (b <= a) continue
    for (let j = a; j <= b; j++)
      for (let i = 0; i < cols; i++) {
        const [p, e] = at(j, i),
          w = g.xf(p)
        W.push(w)
        N.push(V.norm(V.sub(g.xf(e), w)))
      }
    for (let j = 0; j < b - a; j++)
      for (let i = 0; i < cols - 1; i++) {
        const k = j * cols + i
        T.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols)
      }
    g.piece(W, T, N, color, tone)
  }
}
/** A round bar through points; r: a number, or one per point. */
export function pipe(g, pts, r, color, { seg = 6, parts = 1, tone = 0, flat = 1 } = {}) {
  const R = (i) => (Array.isArray(r) ? r[i] : r),
    n = pts.length,
    F = []
  let up = Math.abs(V.norm(V.sub(pts[1], pts[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
  for (let i = 0; i < n; i++) {
    const t = V.norm(V.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])),
      b = V.norm(V.cross(t, up))
    up = V.cross(b, t)
    F.push([b, up])
  }
  skin(
    g,
    n,
    seg + 1,
    (j, i) => {
      // (round it this way, not the other: the front of a facet is where its corners run counter-clockwise, and the back is not drawn)
      const a = (-i / seg) * TAU,
        [b, u] = F[j],
        d = V.add([b[0] * Math.cos(a), b[1] * Math.cos(a), b[2] * Math.cos(a)], u, Math.sin(a) * flat)
      return [V.add(pts[j], d, R(j)), V.add(pts[j], d, R(j) + 0.02)]
    },
    color,
    tone,
    { parts }
  )
}
/** An egg, or a ball. */
export function ball(g, x, y, z, rx, ry, rz, color, { seg = 9, tone = 0 } = {}) {
  const rows = Math.max(4, Math.round(seg * 0.6)) + 1
  skin(
    g,
    rows,
    seg + 1,
    (j, i) => {
      const b = Math.PI - (j / (rows - 1)) * Math.PI,
        a = (i / seg) * TAU,
        d = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]
      return [
        [x + d[0] * rx, y + d[1] * ry, z + d[2] * rz],
        [x + d[0] * (rx + 0.02), y + d[1] * (ry + 0.02), z + d[2] * (rz + 0.02)]
      ]
    },
    color,
    tone
  )
}
/** Turned on a lathe: [[radius, height], ...] from the bottom up. a0, a1: only part of the way round. rings: which of them get a pen line. */
export function turnery(
  g,
  prof,
  color,
  { x = 0, z = 0, seg = 10, parts = 1, tone = 0, a0 = 0, a1 = TAU, rings = [], pen, sharp = false } = {}
) {
  const m = prof.length,
    N = prof.map((_, i) => {
      const a = prof[Math.max(0, i - 1)],
        b = prof[Math.min(m - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]
    }),
    go = (list, own) =>
      skin(
        g,
        list.length,
        seg + 1,
        (j, i) => {
          const a = a0 + ((a1 - a0) * i) / seg,
            [r, y] = prof[list[j]],
            [nr, ny] = own || N[list[j]],
            s = Math.sin(a),
            c = Math.cos(a)
          return [
            [x + r * s, y, z + r * c],
            [x + (r + nr * 0.02) * s, y + ny * 0.02, z + (r + nr * 0.02) * c]
          ]
        },
        color,
        tone,
        { parts: own ? 1 : parts }
      )
  if (sharp)
    for (let i = 0; i < m - 1; i++) {
      const [a, b] = [prof[i], prof[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      go([i, i + 1], [(b[1] - a[1]) / l, (a[0] - b[0]) / l])
    }
  else go([...Array(m).keys()])
  for (const i of rings)
    g.circle([x, prof[i][1], z], prof[i][0] * 1.006, {
      a0,
      a1,
      closed: a1 - a0 > TAU - 1e-3,
      seg: Math.max(10, seg),
      over: 0,
      rank: 1,
      ...pen
    })
}
/** Any surface f(u, v) -> point, u and v from 0 to 1, as one piece with shared corners. The front is where u runs to the right and v up. */
export function cloth(g, f, nu, nv, color, { tone = 0, both = false, pen = null, lu = [], lv = [] } = {}) {
  const P = [],
    at = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))]
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(g.xf(f(i / nu, j / nv)))
  const N = [],
    T = []
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) N.push(V.norm(V.cross(V.sub(at(i + 1, j), at(i - 1, j)), V.sub(at(i, j + 1), at(i, j - 1)))))
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i
      T.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1)
    }
  g.piece(P, T, N, color, tone)
  if (both) {
    const B = []
    for (let i = 0; i < T.length; i += 3) B.push(T[i + 1], T[i], T[i + 2])
    g.piece(
      P,
      B,
      N.map((n) => [-n[0], -n[1], -n[2]]),
      color,
      tone + 0.15
    )
  }
  if (pen) {
    for (const u of lu)
      g.path(
        Array.from({ length: nv + 1 }, (_, j) => f(u, j / nv)),
        { over: 0, ...pen }
      )
    for (const v of lv)
      g.path(
        Array.from({ length: nu + 1 }, (_, i) => f(i / nu, v)),
        { over: 0, ...pen }
      )
  }
}
/** Cut out of card: a flat outline, painted on both sides, no thickness. For what is small and there are many of. */
export function card(g, P, color, { z = 0, tone = 0, pen = null } = {}) {
  if (area(P) < 0) P = [...P].reverse()
  const W = P.map((p) => g.xf([p[0], p[1], z])),
    e = g.xf([P[0][0], P[0][1], z + 0.01]),
    N = V.norm(V.sub(e, W[0])),
    I = earcut(P),
    B = []
  for (let i = 0; i < I.length; i += 3) B.push(I[i + 1], I[i], I[i + 2])
  g.piece(W, I, N, color, tone)
  g.piece(W, B, [-N[0], -N[1], -N[2]], color, tone + 0.08)
  if (pen)
    g.path(
      P.map((p) => [p[0], p[1], z]),
      { closed: true, over: 0, ...pen }
    )
}
