// Things a mood may draw into any map, after the map has drawn itself (mood.build): lanterns over the road, lanterns on the water. Whatever is material('lamp') shines at night by itself.
import { rng, TAU } from '../core/math.js'

const COLOURS = [0xff5a36, 0xffa32e, 0xffd04a, 0xff7a3c, 0xffc23a, 0xf2453a],
  THIN = { w: 1.1, rank: 1, over: 0 },
  FINE = { ...THIN, rank: 2 } // not drawn any more from some way off

/** A body of paper round the y axis, all in one piece: whoever drives through it takes it along whole. rows: [radius, height] from the bottom up. */
function skin(g, rows, seg, c) {
  const P = [],
    N = [],
    I = []
  rows.forEach(([r, y], i) => {
    const [r1, y1] = rows[Math.min(rows.length - 1, i + 1)],
      [r0, y0] = rows[Math.max(0, i - 1)]
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * TAU,
        k = r + (y1 - y0) * 0.01,
        p = g.xf([r * Math.sin(a), y, r * Math.cos(a)]),
        n = g.xf([k * Math.sin(a), y + (r0 - r1) * 0.01, k * Math.cos(a)]).map((v, e) => v - p[e]),
        l = Math.hypot(...n),
        b = i * (seg + 1) + j
      P.push(p)
      N.push(n.map((v) => v / l))
      if (i && j) I.push(b - seg - 2, b - seg - 1, b, b - seg - 2, b, b - 1)
    }
  })
  g.piece(P, I, N, c)
}
/** One paper lantern, hanging from the point x y z, k times as big as usual. kind: 0 a pleated ball, 1 a long one, 2 a star. */
export function lantern(g, r, x, y, z, k, kind, c) {
  g.line([x, y, z], [x, y - 0.16 * k, z], THIN)
  if (kind === 2) {
    const P = []
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU,
        q = (i % 2 ? 0.25 : 0.62) * k
      P.push([x + Math.sin(a) * q, y - 0.72 * k + Math.cos(a) * q, z])
    }
    for (const s of [0.09, -0.09])
      g.material('lamp', () => {
        for (let i = 0; i < 10; i++) {
          const a = P[i],
            b = P[(i + 1) % 10],
            t = [
              [a[0], a[1], z],
              [x, y - 0.72 * k, z + s * k * 2],
              [b[0], b[1], z]
            ]
          g.face(s > 0 ? t : t.reverse(), c, { shard: 99 })
        }
      })
    g.path(P, { closed: true, ...THIN })
    return
  }
  const h = (kind ? 1.15 : 0.86) * k,
    R = (kind ? 0.27 : 0.45) * k,
    side = kind
      ? [
          [0.5, 0],
          [1, 0.12],
          [1.06, 0.5],
          [1, 0.88],
          [0.5, 1]
        ]
      : [
          [0.36, 0],
          [0.88, 0.22],
          [1, 0.5],
          [0.88, 0.78],
          [0.36, 1]
        ]
  g.at(x, y - 0.16 * k - h, z, r() * TAU, () => {
    const rows = side.map(([a, b]) => [a * R, b * h])
    g.material('lamp', () => skin(g, rows, 7, c))
    for (const i of [1, 2, 3]) g.circle([0, rows[i][1], 0], rows[i][0], { seg: 7, ...(i === 2 ? THIN : FINE) })
    for (const q of [0, h]) g.circle([0, q, 0], R * 0.42, { seg: 6, w: 1.6, rank: 2 })
    g.line([0, 0, 0], [r.range(-0.04, 0.04), -0.32 * k, 0], { w: 1.5, rank: 2, over: 0 })
  })
}
/** A string of n lanterns from A to B (metres in the frame that is open), sagging. It hangs on the object `on`, and sways by itself in the wind: paper that hangs high does (common.js). */
export function string(w, r, A, B, n, on = 0) {
  const g = w.s,
    L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
    sag = 0.05 * L + 0.2,
    at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]
  return g.object({ kind: 'paper', hp: 1, on, solid: false, shade: false, name: 'lanterns', detail: 0 }, () => {
    const P = []
    for (let i = 0; i <= 12; i++) P.push(at(i / 12))
    g.path(P, { w: 1.3, rank: 0, over: 0, wob: 0.3 })
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.6 + r.range(-0.12, 0.12)) / (n + 0.2))
      lantern(g, r, p[0], p[1], p[2], r.range(0.95, 1.35), r.chance(0.16) ? 2 : r.chance(0.34) ? 1 : 0, r.pick(COLOURS))
    }
  })
}
/** Something to tie it to. Whoever drives it over puts the lights out. */
export const pole = (g, x, h) =>
  g.object({ kind: 'wood', hp: 4, drag: 0.02, name: 'pole', solid: { w: 0.3, d: 0.3, x, z: 0, h } }, () => {
    g.tube(
      [
        [x, -0.4, 0],
        [x * 1.01, h * 0.5, 0.06],
        [x * 1.006, h, 0]
      ],
      0.08,
      0xc99a68,
      { seg: 5, lines: 2 }
    )
    g.line([x, h, 0], [x * 1.006, h + 0.3, 0], { w: 1.8, rank: 1 })
  })
/** Strings across any road, all the way round: one every so many metres, on poles at both sides. skip(s): not here (under a bridge, say). */
export function festoon(w, { every = 16, n = 5, y = 7, from = 0, to = w.road.length, skip = () => false } = {}) {
  const r = rng('festoon'),
    g = w.s
  for (let s = from + 6; s < to - 6; s += every * r.range(0.85, 1.15)) {
    if (skip(s)) continue
    w.onRoad(s, 0, (_, p) => {
      const a = p.w / 2 + 1.4,
        h = y + r.range(-0.3, 0.3),
        on = pole(g, a, h + 0.1)
      pole(g, -a, h + 0.1)
      string(w, r, [a, h, 0], [-a, h + r.range(-0.3, 0.3), r.range(-1, 1)], n, on)
    })
  }
}
/** The same for a road that nobody has looked over beforehand, such as one drawn with a finger: a few bunches all the way round, wherever a pole finds room on both sides and nobody flies through. */
export function festa(w, { bunches = 6, strings = 5, step = 13, n = 4, y = 7.2, out = 2 } = {}) {
  const r = rng('festa'),
    g = w.s,
    R = w.road,
    L = R.length,
    start = w.map.start ?? 20,
    p = {},
    apart = (a, b) => Math.abs(((((a - b) % L) + L * 1.5) % L) - L / 2),
    steep = []
  for (let i = 0; i < R.n; i += 3) if (R.y[(i + 6) % R.n] - R.y[i] > 0.13 * 6 * R.ds) steep.push(i * R.ds)
  const room = (s) => {
    R.at(s, 0, p)
    if (
      apart(s, start) < 14 ||
      [-14, 0, 14].some((e) => w._bridge(R._i(Math.round((s + e) / R.ds)))) ||
      steep.some((q) => apart(q, s) < 60)
    )
      return false
    // another stretch of the road close by: a bridge overhead, or the way back from a hairpin
    for (let i = 0; i < R.n; i += 3) if (Math.hypot(R.x[i] - p.x, R.z[i] - p.z) < p.w + 9 && apart(i * R.ds, s) > 40) return false
    return [1, -1].every((side) => {
      const q = R.at(s, side * (p.w / 2 + out), {})
      return w.free(q.x, q.z, 0.6, 0.6)
    })
  }
  const hung = []
  for (let b = 0; b < bunches; b++) {
    const from = start + 16 + (b * L) / bunches,
      fits = (s) => Array.from({ length: strings }, (_, i) => s + i * step).filter(room)
    let best = []
    for (let s = from; s < from + (L / bunches) * 0.6 && best.length < strings; s += 9) {
      const now = fits(s)
      if (now.length > best.length) best = now
    }
    if (best.length < 3) continue
    hung.push(...best)
    for (const s of best)
      w.onRoad(s, 0, (_, at) => {
        const a = at.w / 2 + out,
          h = y + r.range(-0.3, 0.3),
          on = pole(g, a, h + 0.1)
        pole(g, -a, h + 0.1)
        string(w, r, [a, h, 0], [-a, h + r.range(-0.3, 0.3), r.range(-1, 1)], n, on)
      })
  }
  return hung // metres along the road
}
/** Paper lanterns set out on the water, wherever there is water within sight of the road: a square of thin wood, four sides of paper, a candle. */
export function afloat(w, { n = 44, near = 44, colours = [0xffc46a, 0xff9a4a, 0xffdf94] } = {}) {
  const r = rng('afloat'),
    g = w.s,
    water = 5, // its place in SURFACES (src/kit/world.js)
    spots = []
  for (let j = 1; j < w.hh - 1; j++)
    for (let i = 1; i < w.hw - 1; i++) {
      const k = j * w.hw + i
      // open water on all sides, or it would lie on the bank
      if ([k, k - 1, k + 1, k - w.hw, k + w.hw].some((q) => w.surf[q] !== water) || w.edge[k] < 3 || w.edge[k] > near) continue
      spots.push([w.x0 + i * 2 + r.range(-0.9, 0.9), w.z0 + j * 2 + r.range(-0.9, 0.9), w.edge[k]])
    }
  const laid = []
  for (let t = 0; t < 4000 && laid.length < n && spots.length; t++) {
    const p = spots[Math.floor(r() * spots.length)]
    // more of them close to the road, and none on top of another
    if (r() > 1.1 - p[2] / near || laid.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3.2)) continue
    laid.push(p)
    const k = r.range(0.8, 1.25),
      c = r.pick(colours),
      y = w.ground(p[0], p[1])
    g.at(p[0], y + 0.03, p[1], r() * TAU, () =>
      g.object({ kind: 'paper', hp: 1, solid: false, shade: false, name: 'floating lantern', detail: 1 }, () => {
        g.box(0, 0, 0, 0.62 * k, 0.07, 0.62 * k, 0xb98a5a, { shard: 9, pen: THIN })
        g.material('lamp', () => g.box(0, 0.07, 0, 0.44 * k, 0.56 * k, 0.44 * k, c, { shard: 9, pen: THIN }))
      })
    )
  }
}
