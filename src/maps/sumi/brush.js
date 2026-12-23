// Brush gestures: few polygons, great strokes. A mark is a ribbon of parallel bristle strips; each strip starts and ends by itself and may skip, which gives the dry tail.
import { clamp, lerp, TAU } from '../../core/math.js'
import { V } from '../../kit/sketch.js'
const { sub, add, cross, norm, mix } = V

export function spline(P, m) {
  const n = P.length - 1,
    at = (i) => P[clamp(i, 0, n)],
    out = []
  for (let k = 0; k <= m; k++) {
    const u = (k / m) * n,
      i = Math.min(n - 1, Math.floor(u)),
      t = u - i,
      a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2)
    out.push(
      [0, 1, 2].map(
        (q) =>
          0.5 *
          (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)
      )
    )
  }
  return out
}
/** One loaded brush stroke through pts. w: width in metres, number or (t) => m. n: the way it faces. dry 0..1: how early the bristles run out. only: [from, to) draws just those of its m pieces. */
export function mark(g, pts, w, { n = [0, 0, 1], color = 'ink', tone = 1, dry = 0.5, both = true, m = 7, strips = 4, only = null } = {}) {
  const P = pts.length > 2 ? spline(pts, m) : [0, 1, 2, 3].map((i) => mix(pts[0], pts[1], i / 3)),
    M = P.length - 1,
    W = typeof w === 'function' ? w : () => w,
    L = [],
    r = g.r
  for (let i = 0; i <= M; i++) {
    const t = norm(sub(P[Math.min(M, i + 1)], P[Math.max(0, i - 1)])),
      s = norm(cross(n, t)),
      h = W(i / M) * 0.5,
      a = [],
      j0 = (r() - 0.5) * 0.12,
      j1 = (r() - 0.5) * 0.12
    for (let k = 0; k <= strips; k++) {
      const q = (k / strips) * 2 - 1 + (k === 0 ? j0 : k === strips ? j1 : 0)
      a.push(g.xf(add(P[i], s, q * h)))
    }
    L.push(a)
  }
  const nn = norm(sub(g.xf(add(P[0], n)), g.xf(P[0]))),
    bk = [-nn[0], -nn[1], -nn[2]]
  for (let k = 0; k < strips; k++) {
    const a = r() * 0.05 * dry,
      b = 1 - (0.1 + r() * 0.5) * dry,
      hole = r() < dry * 0.6 ? 0.45 + r() * 0.3 : 2,
      he = hole + 0.06 + r() * 0.12
    for (let i = 0; i < M; i++) {
      if (only && (i < only[0] || i >= only[1])) continue
      let t0 = i / M,
        t1 = (i + 1) / M
      if (t1 <= a || t0 >= b || (t0 >= hole && t1 <= he)) continue
      const cut = (t) => clamp((t - t0) * M),
        u0 = t0 < a ? cut(a) : t0 > hole && t0 < he ? cut(he) : 0,
        u1 = t1 > b ? cut(b) : t1 > hole && t1 < he ? cut(hole) : 1
      if (u1 - u0 < 0.05) continue
      const A = mix(L[i][k], L[i + 1][k], u0),
        B = mix(L[i][k + 1], L[i + 1][k + 1], u0),
        C = mix(L[i][k + 1], L[i + 1][k + 1], u1),
        D = mix(L[i][k], L[i + 1][k], u1)
      g.piece([A, B, C, D], [0, 1, 2, 0, 2, 3], nn, color, tone)
      if (both) g.piece([D, C, B, A], [0, 1, 2, 0, 2, 3], bk, color, tone)
    }
  }
}
/** Ink that has run: a drop and its tail hanging from p. */
export function drip(g, p, L, w) {
  g.tube([p, [p[0], p[1] - L * 0.6, p[2]], [p[0], p[1] - L, p[2]]], [w * 0.5, w * 0.22, w * 0.3], 'ink', { seg: 4, lines: 0, tone: 1 })
  g.blob(p[0], p[1] - L - w * 0.35, p[2], w * 0.62, w * 0.9, w * 0.62, 'ink', { seg: 6, rough: 0.05, tone: 1 })
}

// ---- trees, stones, mist
export function pine(
  g,
  h,
  { lean = 0.4, dir = 0, pads = 5, dark = 0.55, spread = 1, wind = 0, light = false, thick = 1, low = 0.36 } = {}
) {
  const r = g.r,
    R = h * 0.05 * thick,
    a = r() * TAU,
    cd = Math.cos(dir),
    sd = Math.sin(dir),
    T = (t) => {
      const o = lean * h * (0.25 * t + 0.6 * t * t),
        k = Math.sin(t * 5.6 + a) * h * 0.075 * (1 - 0.4 * t),
        b = Math.cos(t * 4.3 + a) * h * 0.05
      return [cd * o + k, h * 0.88 * t - 0.5 * (1 - t), sd * o + b]
    }
  const N = light ? 4 : 6,
    P = [...Array(N + 1).keys()].map((i) => T(i / N))
  g.tube(
    P,
    P.map((_, i) => R * (1.15 - 0.95 * (i / N))),
    'bark',
    { seg: light ? 4 : 5, lines: 0, tone: 0.8, cap: false }
  )
  if (!light)
    for (let k = 0; k < 2; k++)
      g.path(
        P.map((p) => [p[0] + (r() - 0.5) * R * 2.6, p[1], p[2] + (r() - 0.5) * R * 2.6]),
        { w: 2.6, rank: 1, over: 0.2, wob: 2 }
      )
  for (let k = 0; k < pads; k++) {
    const u = k / Math.max(1, pads - 1),
      t = low + (1 - low) * u,
      b = T(t),
      an = dir + (k % 2 ? 1 : -1) * (0.5 + r() * 0.9) + (k === pads - 1 ? r() * 6 : 0),
      L = h * (0.42 - 0.27 * u) * (0.75 + 0.5 * r()) * spread,
      e = [
        b[0] + Math.cos(an) * L + cd * wind * h * 0.16,
        b[1] + h * (0.02 + 0.05 * u) - L * 0.1,
        b[2] + Math.sin(an) * L + sd * wind * h * 0.16
      ]
    g.tube(
      [b, [lerp(b[0], e[0], 0.5) + (r() - 0.5) * L * 0.3, lerp(b[1], e[1], 0.5) - L * 0.12, lerp(b[2], e[2], 0.5)], e],
      [R * 0.5 * (1.2 - t), R * 0.34 * (1.2 - t), R * 0.14],
      'bark',
      { seg: 4, lines: 0, tone: 0.85, cap: false }
    )
    const pw = h * (0.21 - 0.07 * u) * (0.8 + 0.45 * r()) * (light ? 1.15 : 1)
    g.material('foliage', () => {
      g.blob(e[0], e[1], e[2], pw, h * 0.052, pw * 0.82, 'pine', { flat: true, rough: 0.5, seg: light ? 6 : 7, tone: dark, freq: 2 })
      if (!light && k % 2 === 0)
        g.blob(lerp(b[0], e[0], 0.45), lerp(b[1], e[1], 0.45) + h * 0.035, lerp(b[2], e[2], 0.45), pw * 0.66, h * 0.045, pw * 0.6, 'pine', {
          flat: true,
          rough: 0.5,
          seg: 5,
          tone: dark + 0.12,
          freq: 2
        })
    })
    for (let i = 0, n = light ? 4 : 15; i < n; i++) {
      const q = (i / n) * TAU + r(),
        c = Math.cos(q),
        s = Math.sin(q),
        k0 = 0.72 + 0.2 * r(),
        k1 = k0 + 0.25 + 0.2 * r()
      g.line(
        [e[0] + c * pw * k0, e[1] + h * 0.012, e[2] + s * pw * 0.82 * k0],
        [e[0] + c * pw * k1, e[1] + h * (0.022 + 0.03 * r()), e[2] + s * pw * 0.82 * k1],
        { w: light ? 2.4 : 2.1, rank: i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2, over: 0.05 }
      )
    }
  }
}
export function rock(g, s, { tone = 0.1, tall = 0.8, x = 0, z = 0 } = {}) {
  const r = g.r
  g.blob(x, s * tall * 0.2, z, s * (0.8 + 0.5 * r()), s * tall, s * (0.7 + 0.4 * r()), 'stone', { rough: 0.75, seg: 7, tone, freq: 1.7 })
  for (let k = 0; k < 3; k++) {
    const a = r() * TAU,
      c = Math.cos(a) * s * 0.86,
      d = Math.sin(a) * s * 0.8
    g.path(
      [
        [x + c * 0.5, s * tall * 1.05, z + d * 0.5],
        [x + c * 0.95, s * tall * 0.65, z + d * 0.95],
        [x + c * 1.06, s * tall * 0.1, z + d * 1.06]
      ],
      { w: 3 - k * 0.6, rank: k, over: 0.1, wob: 1.6 }
    )
  }
}
export function cherry(g, h, { lean = 0.3, dir = 0, near = true } = {}) {
  const r = g.r,
    R = h * 0.052,
    fx = Math.cos(dir) * lean * h,
    fz = Math.sin(dir) * lean * h,
    top = [fx * 0.45, h * 0.42, fz * 0.45]
  g.tube(
    [[0, -0.4, 0], [fx * 0.1 + R * 2, h * 0.17, R], [fx * 0.22 - R, h * 0.3, fz * 0.22], top],
    [R * 1.5, R, R * 0.8, R * 0.72],
    'bark',
    { seg: 6, lines: 1, tone: 0.8, cap: false, pen: { w: 2.4 } }
  )
  const n = 5
  for (let k = 0; k < n; k++) {
    const a = dir + (k / n) * TAU + r() * 0.7,
      L = h * (0.3 + 0.16 * r()),
      e = [top[0] + Math.cos(a) * L + fx * 0.3, h * (0.6 + 0.2 * r()), top[2] + Math.sin(a) * L + fz * 0.3],
      m = [lerp(top[0], e[0], 0.5), lerp(top[1], e[1], 0.35), lerp(top[2], e[2], 0.5)]
    g.tube([top, m, e], [R * 0.6, R * 0.38, R * 0.12], 'bark', { seg: 4, lines: 0, tone: 0.85, cap: false })
    g.path([m, [m[0] + (r() - 0.5) * h * 0.2, m[1] + h * 0.12, m[2] + (r() - 0.5) * h * 0.2]], { w: 2.6, rank: 1 })
    const s = h * (0.17 + 0.07 * r()),
      puff = (c, q, n) => {
        g.blob(c[0], c[1], c[2], q * 0.9, q * 0.55, q * 0.8, 'pink', { rough: 0.22, seg: near ? 7 : 6, tone: -0.16, freq: 1.3 })
        for (let i = 0; i < n; i++) dab(g, c, q, 0.66, near)
      }
    g.material('foliage', () => {
      puff([e[0], e[1] + s * 0.2, e[2]], s, near ? 20 : 10)
      puff([m[0] + fx * 0.1, m[1] + h * 0.17, m[2]], s * 0.72, near ? 10 : 5)
    })
    for (let i = 0; i < 5; i++) {
      const q = r() * TAU,
        y = e[1] + s * (r() - 0.55),
        d = s * (0.95 + 0.4 * r())
      g.path(
        [0, 1, 2].map((j) => [
          e[0] + Math.cos(q + j * 0.12) * d,
          y - Math.abs(j - 1) * s * 0.1 + j * 0.02,
          e[2] + Math.sin(q + j * 0.12) * d
        ]),
        { w: 1.7, rank: 1 + (i % 2), over: 0 }
      )
    }
  }
}
/** One touch of a round brush somewhere on a ball of blossom. */
function dab(g, c, R, flat, fine) {
  const r = g.r,
    a = r() * TAU,
    y = r() * 1.75 - 0.75,
    k = Math.sqrt(Math.max(0, 1 - y * y)),
    out = [Math.cos(a) * k, y, Math.sin(a) * k],
    p = [c[0] + out[0] * R * 0.92, c[1] + y * R * flat * 0.95, c[2] + out[2] * R * 0.84],
    n = norm([out[0] + (r() - 0.5) * 0.9, out[1] + 0.12 + (r() - 0.5) * 0.7, out[2] + (r() - 0.5) * 0.9]),
    u = norm(cross(n, [0.13, 1, 0.2])),
    v = cross(n, u),
    q = R * (0.24 + 0.26 * r()),
    m = fine ? 9 : 6,
    P = [],
    I = []
  for (let i = 0; i < m; i++) {
    const t = (i / m) * TAU,
      w = q * (0.9 + 0.2 * r())
    P.push(g.xf(add(add(p, u, Math.cos(t) * w), v, Math.sin(t) * w * 0.86)))
    if (i > 1) I.push(0, i - 1, i)
  }
  const N = norm(sub(g.xf(add(p, n)), g.xf(p))),
    col = r() < 0.32 ? 'blush' : r() < 0.18 ? 'rose' : 'pink'
  g.piece(P, I, N, col, -0.3 + 0.24 * r())
}
/** One stalk of bamboo: grey culm with white joints, then leaves put down in threes and fives. (dx, dz) = where its head leans. */
export function bamboo(g, x, z, h, dx, dz, { rad = 0.085, leaves = 6, tone = 0.12 } = {}) {
  const r = g.r,
    at = (t) => [x + dx * t * t, h * t * (1 - 0.06 * t), z + dz * t * t],
    P = [0, 0.34, 0.67, 1].map(at)
  g.tube(P, [rad, rad * 0.9, rad * 0.65, rad * 0.25], 'bamboo', { seg: 4, lines: 0, tone, cap: false })
  for (let k = 1; k < 5; k++) {
    const t = k / 5.6,
      p = at(t),
      q = rad * (1.25 - 0.5 * t)
    g.line([p[0] - q, p[1], p[2]], [p[0] + q, p[1], p[2] + 0.01], { w: 2.2, rank: 2, over: 0.03 })
  }
  g.line(P[0], P[1], { w: 1.5, rank: 1, over: 0 })
  for (let k = 0; k < leaves; k++) {
    const t = 0.42 + (0.58 * (k + r())) / leaves,
      p = at(t),
      a = r() * TAU,
      L = 0.5 + 0.9 * r(),
      e = [p[0] + Math.cos(a) * L, p[1] + 0.25 - 0.1 * L, p[2] + Math.sin(a) * L]
    g.line(p, e, { w: 1, rank: 2, over: 0 })
    for (let j = 0, n = r.pick([3, 3, 4]); j < n; j++) {
      const b = a + (j - (n - 1) / 2) * 0.55,
        l = 0.55 + 0.5 * r()
      g.line(e, [e[0] + Math.cos(b) * l, e[1] - l * (0.35 + 0.5 * r()), e[2] + Math.sin(b) * l], {
        w: 3.5,
        rank: j % 3 === 0 ? 0 : 1,
        over: 0.02,
        sway: 1
      })
    }
  }
}
export function tuft(g, x, y, z, s) {
  const r = g.r,
    n = 4 + ((r() * 3) | 0)
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.7 + (r() - 0.5) * 0.3,
      b = r() * 6,
      l = s * (0.6 + 0.6 * r())
    g.path(
      [
        [x, y, z],
        [x + Math.sin(a) * l * 0.4 * Math.cos(b), y + l * 0.6, z + Math.sin(a) * l * 0.4 * Math.sin(b)],
        [x + Math.sin(a) * l * Math.cos(b), y + l * 0.8 * Math.cos(a), z + Math.sin(a) * l * Math.sin(b)]
      ],
      { w: 1.3, rank: 2, over: 0, sway: 1 }
    )
  }
}
