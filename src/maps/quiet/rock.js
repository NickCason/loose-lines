// Stone. All the rock on this planet was laid down in the same order, so a layer has the same colour at the same height wherever it comes to light:
// in the canyon, in the mesa, in the needles, in the stones that float. Everything is cut with a straight knife: flat sides, thin lines.
import { clamp, hash2, noise2, TAU } from '../../core/math.js'

/** [height of its underside, colour], from the bottom up */
export const LAYERS = [
  [-99, 'terra'],
  [2.6, 'ochre'],
  [6.2, 'cream'],
  [7.6, 'rose'],
  [11.6, 'mint'],
  [12.8, 'cream'],
  [15.6, 'ochre'],
  [18.6, 'coral'],
  [20.2, 'bone'],
  [26, 'lilac'],
  [30, 'bone'],
  [38, 'rose']
]
export const PEN = { w: 1.4, rank: 0, over: 0, wob: 0.15 },
  THIN = { w: 1, rank: 1, over: 0, wob: 0.15 },
  FINE = { w: 0.8, rank: 2, over: 0, wob: 0.15 }
const WHOLE = { shard: 999 }

/** n corners about R metres from the middle, never quite even: [[x, z], ...] */
export const corners = (r, n, R, { rough = 0.14, deep = 1, turn = 0 } = {}) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + r.range(-0.26, 0.26)) / n) * TAU + turn,
      k = R * (1 + r.range(-rough, rough))
    return [Math.sin(a) * k, Math.cos(a) * k * deep]
  })
/** A block that stands on one ring of corners and ends in another with as many. top, under: colours of the flat ends (null: open). */
export function block(g, low, y0, high, y1, color, { top = color, under = null, pen = PEN, edges = THIN } = {}) {
  const n = low.length
  for (let i = 0; i < n; i++) {
    const a = low[i],
      b = low[(i + 1) % n],
      c = high[(i + 1) % n],
      d = high[i]
    g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], color, WHOLE)
    if (edges) g.line([a[0], y0, a[1]], [d[0], y1, d[1]], edges)
  }
  if (top !== null)
    g.face(
      high.map((p) => [p[0], y1, p[1]]),
      top,
      WHOLE
    )
  if (under !== null)
    g.face(
      [...low].reverse().map((p) => [p[0], y0, p[1]]),
      under,
      WHOLE
    )
  if (pen)
    for (const [ring, y] of [
      [high, y1],
      [low, y0]
    ])
      g.path(
        ring.map((p) => [p[0], y, p[1]]),
        { ...pen, closed: true }
      )
}

/** Which way the open air is at every corner of a line, and how much wider an outer corner has to be so that all sides stay parallel. */
function airward(line, air) {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)],
      n = (u, v) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1
        return [((v[1] - u[1]) / l) * air, (-(v[0] - u[0]) / l) * air]
      },
      m = a === p ? n(p, b) : b === p ? n(a, p) : [n(a, p), n(p, b)].reduce((s, t) => [s[0] + t[0], s[1] + t[1]]),
      l = Math.hypot(...m) || 1
    return [m[0] / l, m[1] / l]
  })
}
/**
 * A rock face along a line of corners [[x, z, height of its top], ...], with every layer standing out a little more or less than the one below it.
 * air: on which side of the line one can stand, +1 or -1. foot: how far down it goes. cap: metres of flat rock behind its upper edge. rough: how far layers stand out. solid: cars bounce off.
 * It belongs to no object: rock does not break, and its shadow comes from the land behind it.
 */
export function cliff(w, L, { air = 1, foot = -2, cap = 7, rough = 0.9, solid = true, capColor = null, seed = 1 } = {}) {
  const g = w.s,
    N = airward(L, air),
    n = L.length,
    // how far layer k stands out at corner i
    out = (k, i) => rough * (1.5 * hash2(k * 31 + seed, 7) - 0.75 + 0.55 * noise2(i * 1.7 + k * 9.1 + seed, k * 3.3)),
    at = (k, i, y, back = 0) => {
      const o = out(k, i) - back
      return [L[i][0] + N[i][0] * o, y, L[i][1] + N[i][1] * o]
    },
    side = sides(g, air)
  for (let i = 0; i < n - 1; i++) {
    const j = i + 1,
      ti = L[i][2],
      tj = L[j][2]
    LAYERS.forEach(([y0, color], k) => {
      const K = k + 1,
        y1 = LAYERS[K]?.[0] ?? 99,
        lo = Math.max(y0, foot),
        a0 = Math.min(lo, ti),
        b0 = Math.min(lo, tj),
        a1 = Math.min(y1, ti),
        b1 = Math.min(y1, tj)
      if (y1 <= foot || (a1 - a0 < 0.05 && b1 - b0 < 0.05)) return
      side(at(k, i, a0), at(k, j, b0), at(k, j, b1), at(k, i, a1), color)
      if (y1 >= Math.max(ti, tj)) {
        g.line(at(k, i, a1), at(k, j, b1), PEN)
        // the flat rock behind the edge
        if (cap > 0) side(at(k, i, a1), at(k, j, b1), at(k, j, b1, cap), at(k, i, a1, cap), capColor ?? color)
      } else if (a1 === y1 && b1 === y1) {
        // the step from this layer to the next, seen from above or from below
        const d = (out(k, i) + out(k, j) - out(K, i) - out(K, j)) / 2
        if (d > 0) side(at(k, i, y1), at(k, j, y1), at(K, j, y1), at(K, i, y1), color)
        else side(at(K, j, y1), at(K, i, y1), at(k, i, y1), at(k, j, y1), LAYERS[K][1])
        g.line(at(d > 0 ? k : K, i, y1), at(d > 0 ? k : K, j, y1), k % 2 ? THIN : { ...THIN, rank: 0 })
        if (Math.abs(d) > 0.5) g.line(at(d > 0 ? K : k, i, y1), at(d > 0 ? K : k, j, y1), FINE)
      }
      // the upright edge between two sides, where they meet at an angle
      if (i > 0) {
        const p = L[i - 1],
          u = [L[i][0] - p[0], L[i][1] - p[1]],
          v = [L[j][0] - L[i][0], L[j][1] - L[i][1]],
          turn = Math.abs(u[0] * v[1] - u[1] * v[0]) / (Math.hypot(...u) * Math.hypot(...v) || 1)
        if (turn > 0.16) g.line(at(k, i, a0), at(k, i, a1), THIN)
      }
    })
    if (!solid) continue
    const a = L[i],
      b = L[j],
      nx = (N[i][0] + N[j][0]) / 2,
      nz = (N[i][1] + N[j][1]) / 2
    w.wall({
      x: (a[0] + b[0]) / 2 - nx * 0.6,
      z: (a[1] + b[1]) / 2 - nz * 0.6,
      w: Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.6,
      d: 1.6,
      yaw: Math.atan2(nx, nz),
      y0: foot - 4,
      y1: Math.min(ti, tj) - 0.1
    })
  }
}
/** Four-sided pieces of a wall, corners a b below and c d above, a and c nearer to the end of the line: seen from the open air they run to the right if air is -1. */
export const sides =
  (g, air) =>
  (a, b, c, d, color, tone = 0) =>
    air > 0 ? g.quad(b, a, d, c, color, { ...WHOLE, tone }) : g.quad(a, b, c, d, color, { ...WHOLE, tone })

/** A shadow without a thing, for whatever is drawn in one piece but is no box: along its middle line pts, r thick. */
export function casts(g, pts, r) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      R = Array.isArray(r) ? r[i] : r
    g.at(a[0], a[1], a[2], Math.atan2(b[0] - a[0], b[2] - a[2]), () =>
      g.object({ kind: 'none', solid: false, detail: 0 }, () => {
        const l = Math.hypot(b[0] - a[0], b[2] - a[2])
        for (const [x, y, z] of [
          [-R, 0, -R * 0.4],
          [R, 0, -R * 0.4],
          [-R, b[1] - a[1], l + R * 0.4],
          [R, b[1] - a[1], l + R * 0.4]
        ])
          g._track(g.xf([x, y, z]))
      })
    )
  }
}

/** The shadow of something round that hangs in the air. */
export const roundShadow = (g, x, y, z, R) =>
  g.at(x, y, z, 0, () =>
    g.object({ kind: 'foliage', solid: false, detail: 0 }, () => {
      for (const [a, b] of [
        [R, R],
        [-R, -R]
      ])
        g._track(g.xf([a, 0, b]))
    })
  )

/** A tall thin stone, pointed, banded like all the others. h: height, r0: half its width. fall: draw it so that its foot is at 0. */
export function needle(g, r, h, r0, base) {
  const ring = corners(r, 5, 1, { rough: 0.16 }),
    lean = [r.range(-0.4, 0.4), r.range(-0.4, 0.4)],
    at = (y) => {
      const t = clamp(y / h),
        k = r0 * (1 - 0.9 * t ** 1.25) * (1 + 0.08 * Math.sin(y * 1.1 + base))
      return ring.map(([x, z]) => [x * k + lean[0] * t, z * k + lean[1] * t])
    },
    cuts = [-1, ...LAYERS.map(([y]) => y - base).filter((y) => y > 0.7 && y < h - 1.2), h]
  for (let i = 0; i < cuts.length - 1; i++) {
    const y0 = cuts[i],
      y1 = cuts[i + 1],
      color = LAYERS.findLast(([y]) => y <= (y0 + y1) / 2 + base)[1]
    block(g, at(Math.max(0, y0)), y0, at(y1), y1, color, { pen: null, edges: i % 2 ? FINE : THIN })
    if (i)
      g.path(
        at(y0).map(([x, z]) => [x, y0, z]),
        { ...FINE, closed: true }
      )
  }
}

/** A stone lying about: flat sides, as if cut from a larger one. R: half its size. */
export function stone(g, r, R, color, { tall = 0.8, n = 6 } = {}) {
  const low = corners(r, n, R, { rough: 0.2 }),
    k = r.range(0.52, 0.76),
    d = [r.range(-0.16, 0.16) * R, r.range(-0.16, 0.16) * R],
    high = low.map(([x, z]) => [x * k + d[0], z * k + d[1]]),
    mid = low.map(([x, z]) => [x * 1.05, z * 1.05]),
    h = R * tall * 2
  block(g, low, -0.2 * h, mid, h * 0.42, color, { top: null, pen: null, edges: FINE })
  block(g, mid, h * 0.42, high, h * 0.8, color, { pen: null, edges: FINE })
  g.path(
    high.map(([x, z]) => [x, h * 0.8, z]),
    { ...THIN, closed: true }
  )
}
