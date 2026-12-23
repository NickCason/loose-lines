// Not to scale: things pushed hard. The great brush, the sleeping toad, the crane, carp as long as a bus. Those that move are drawn in pieces, each in its own frame: forward is +Z, up is +Y.
import { clamp, lerp, TAU } from '../../core/math.js'
import { drip, mark } from './brush.js'
import { CARP, K, WING } from './moves.js'

/** Along the axis of a brush from a (hanging end) to b: where its middle is at t, and how thick the hair. */
const spine = (a, b, R) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    at = (t, dy = 0) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + dy - Math.sin(t * Math.PI) * L * 0.012, lerp(a[2], b[2], t)],
    bend = (t) => -R * 2.6 * Math.max(0, (t - 0.72) / 0.28) ** 2.2
  return {
    at,
    B: (t) => at(t, bend(t)),
    prof: (t) => {
      const u = (t - 0.665) / 0.335
      return R * (u < 0.26 ? 1.18 + 1.5 * u - 2.2 * u * u : 1.421 * (1 - ((u - 0.26) / 0.74) ** 1.75) + 0.02)
    }
  }
}
export const brushTip = (a, b, R) => spine(a, b, R).B(0.998)
/** A writing brush from a (hanging end) to b (tip), R thick. Draw it inside g.far. */
export function greatBrush(g, a, b, R) {
  const { at, B, prof } = spine(a, b, R),
    N = 6,
    HB = 0.62
  for (let k = 0; k < N; k++) {
    const t0 = 0.02 + (k / N) * (HB - 0.02),
      t1 = 0.02 + ((k + 1) / N) * (HB - 0.02)
    g.tube(
      [at(t0), at(t0 + 0.008), at((t0 + t1) / 2), at(t1 - 0.008), at(t1)],
      [R * 1.05, R * 0.95, R * 0.91, R * 0.95, R * 1.05],
      'bamboo',
      { seg: 11, lines: 0, tone: k % 2 ? -0.22 : -0.42, cap: k === 0 }
    )
    for (const d of [1.5, -1.62])
      g.path(
        [0, 0.25, 0.5, 0.75, 1].map((u) => {
          const p = at(lerp(t0 + 0.004, t1 - 0.006, u)),
            k = R * (0.93 + 0.12 * Math.abs(u * 2 - 1) ** 3)
          return [p[0], p[1] + Math.sin(d) * k, p[2] + Math.cos(d) * k]
        }),
        { w: 6, rank: 0, over: 0, wob: 1.2 }
      )
    for (const d of [-0.9, -2.2]) {
      const q0 = t0 + 0.02 + 0.03 * g.r(),
        q1 = t1 - 0.02 - 0.05 * g.r()
      g.path(
        [0, 0.5, 1].map((u) => {
          const p = at(lerp(q0, q1, u))
          return [p[0], p[1] + Math.sin(d) * R * 0.96, p[2] + Math.cos(d) * R * 0.96]
        }),
        { w: 5, rank: 0, over: 0, wob: 1.5 }
      )
    }
  }
  const bris = (t0, t1, n, color, tone, k) => {
    const T = [...Array(n + 1).keys()].map((i) => lerp(t0, t1, i / n))
    g.tube(
      T.map(B),
      T.map((t) => prof(t) * k),
      color,
      { seg: 12, lines: 0, tone, cap: false }
    )
  }
  g.tube([at(HB), at(HB + 0.01), at(HB + 0.045), at(HB + 0.055)], [R * 1.14, R * 1.24, R * 1.24, R * 1.16], 'ink', {
    seg: 11,
    lines: 0,
    tone: 0.95
  })
  bris(0.668, 0.8, 4, 'bristle', -0.5, 1)
  bris(0.785, 0.999, 9, 'ink', 1, 1.02)
  for (let q = 0; q < 14; q++) {
    const d = (q / 14) * TAU,
      f = (t) => {
        const p = B(t),
          r = prof(t) * 1.02
        return [p[0], p[1] + Math.sin(d) * r, p[2] + Math.cos(d) * r]
      }
    g.path([f(0.68), f(0.73), f(0.79 + 0.02 * g.r())], { w: 4, rank: 0, over: 0 })
  }
  // the comb of the hair: dry white lines down the black, broken where the ink ran thick
  for (let q = 0; q < 20; q++) {
    const d = (q / 20) * TAU + 0.15 * g.r(),
      f = (t) => {
        const p = B(t),
          r = prof(t) * 1.045
        return [p[0], p[1] + Math.sin(d) * r, p[2] + Math.cos(d) * r]
      }
    let t = 0.795 + 0.05 * g.r()
    while (t < 0.96) {
      const e = Math.min(0.985, t + 0.04 + 0.09 * g.r())
      g.path(
        [0, 0.33, 0.67, 1].map((u) => f(lerp(t, e, u))),
        { color: 5, w: 0.7 + 1.1 * g.r(), rank: 0, over: 0, wob: 0.8 }
      )
      t = e + 0.02 + 0.05 * g.r()
    }
  }
  const c = B(0.93)
  drip(g, [c[0], c[1] - prof(0.93), c[2]], R * 0.55, R * 0.16)
  g.tube([at(0.004), at(0.022)], [R * 0.6, R * 1.02], 'ink', { seg: 11, lines: 0, tone: 1 })
}

// ---- the toad, in the frame it sits in. S = half its width
export function toadBody(g, S) {
  const b = (x, y, z, rx, ry, rz, tone = 0, o = {}) =>
    g.blob(x * S, y * S, z * S, rx * S, ry * S, rz * S, 'toad', { rough: 0.22, seg: 10, tone, ...o })
  b(0, 0.52, -0.75, 1.02, 0.66, 1.02, 0.2)
  b(0, 0.55, 0.1, 0.86, 0.5, 0.62, 0.02)
  b(0, 0.3, 0.34, 0.8, 0.3, 0.42, -0.35, { rough: 0.08 })
  for (const q of [-1, 1]) {
    b(q * 0.46, 0.97, q < 0 ? 0.14 : 0.0, 0.27, 0.2, 0.25, 0.04, { rough: 0.05 })
    if (q < 0) {
      b(q * 0.46, 1.02, 0.24, 0.23, 0.19, 0.22, 0, { rough: 0.03 })
      g.path(
        [-1, -0.5, 0, 0.5, 1].map((u) => [(q * 0.46 + u * 0.22) * S, (0.99 - 0.08 * (1 - u * u)) * S, (0.47 - 0.05 * u * u) * S]),
        { w: 6, rank: 0, over: 0.1 }
      )
    }
    g.path(
      [-1, 0, 1].map((u) => [(q * 0.46 + u * 0.2) * S, (1.2 - 0.05 * u * u) * S, (0.32 - 0.05 * u * u) * S]),
      { w: 4, rank: 0, over: 0 }
    )
    b(q * 1.0, 0.24, -0.8, 0.34, 0.36, 0.62, 0.22)
    g.tube(
      [
        [q * 0.74 * S, 0.45 * S, 0.1 * S],
        [q * 1.0 * S, 0.28 * S, 0.3 * S],
        [q * 0.86 * S, 0.06 * S, 0.62 * S]
      ],
      [0.18 * S, 0.15 * S, 0.11 * S],
      'toad',
      { seg: 6, lines: 0, tone: 0.05 }
    )
    for (let k = -1; k < 2; k++)
      g.tube(
        [
          [q * 0.86 * S, 0.06 * S, 0.6 * S],
          [(q * 0.86 + k * 0.13) * S, 0.03 * S, 0.88 * S]
        ],
        [0.07 * S, 0.05 * S],
        'toad',
        { seg: 4, lines: 1, tone: 0.12, pen: { w: 4, rank: 0 } }
      )
  }
  // the one gold eye, under its lid: a ball that stands well out of the brow, a black slot across it, a spark
  g.blob(0.46 * S, 1.02 * S, 0.21 * S, 0.2 * S, 0.18 * S, 0.2 * S, 'gold', { seg: 12, rough: 0, tone: -0.45 })
  g.blob(0.46 * S, 1.02 * S, 0.385 * S, 0.115 * S, 0.042 * S, 0.035 * S, 'ink', { seg: 9, rough: 0, tone: 1 })
  for (const [y, e] of [
    [0.085, 0.14],
    [0.055, 0.165],
    [-0.055, 0.165],
    [-0.085, 0.14],
    [-0.115, 0.1],
    [0.115, 0.1]
  ])
    g.path(
      [-1, 0, 1].map((u) => [(0.46 + u * e) * S, (1.02 + y) * S, (0.21 + Math.sqrt(Math.max(0, 0.041 - y * y - u * u * e * e)) * 1.0) * S]),
      { color: 3, w: 4.5, rank: 0, over: 0 }
    )
  g.line([0.5 * S, 1.09 * S, 0.4 * S], [0.525 * S, 1.085 * S, 0.395 * S], { w: 5, rank: 0, color: 5, over: 0 })
  mark(
    g,
    [
      [-0.74, 0.5, 0.45],
      [-0.4, 0.4, 0.74],
      [0, 0.45, 0.82],
      [0.4, 0.4, 0.74],
      [0.74, 0.52, 0.45]
    ].map((p) => p.map((v) => v * S)),
    (t) => 0.07 * S * (0.6 + Math.sin(t * 3.14)),
    { dry: 0.3, n: [0, 0.3, 1], m: 10, strips: 2 }
  )
  for (const q of [-0.07, 0.07]) g.line([q * S, 0.66 * S, 0.74 * S], [q * 1.5 * S, 0.63 * S, 0.75 * S], { w: 5, rank: 0 })
  for (let k = 0; k < 20; k++) {
    const a = g.r() * TAU,
      e = 0.25 + 0.6 * g.r(),
      x = Math.cos(a) * Math.sin(e) * 0.98,
      z = -0.72 + Math.sin(a) * Math.sin(e) * 0.96,
      y = 0.52 + 0.68 * Math.cos(e)
    g.blob(x * S, y * S, z * S, 0.09 * S * (0.5 + g.r()), 0.05 * S, 0.09 * S * (0.5 + g.r()), 'ink', { seg: 5, tone: 0.75, rough: 0.3 })
  }
  for (const q of [-0.3, 0, 0.3])
    mark(
      g,
      [
        [q * S, 1.12 * S, -0.1 * S],
        [q * 1.25 * S, 1.24 * S, -0.6 * S],
        [q * 1.2 * S, 1.02 * S, -1.3 * S]
      ],
      0.13 * S,
      { n: [0, 1, 0.1], dry: 1, m: 6 }
    )
}
export const toadThroat = (g, S) => {
  g.blob(0, 0, 0, 0.5 * S, 0.24 * S, 0.27 * S, 'paper', { rough: 0.05, seg: 10, tone: -0.35 })
  for (const y of [-0.06, 0.05])
    g.path(
      [-1, -0.5, 0, 0.5, 1].map((u) => [u * 0.4 * S, (y - 0.04 * (1 - u * u)) * S, (0.26 - 0.13 * u * u) * S]),
      { w: 3, rank: 0, over: 0 }
    )
}
/** Half a shell over the eyeball: turned back, it lets the eye look out. */
export const toadLid = (g, S) => {
  const n = 10,
    P = (u, v) => {
      const a = u * TAU,
        e = v * 1.75,
        r = 0.285 * S
      return [Math.cos(a) * Math.sin(e) * r, Math.sin(a) * Math.sin(e) * r * 0.86, Math.cos(e) * r]
    }
  g.sheet(P, n, 4, 'toad', { tone: 0, lu: [], lv: [], both: true })
  g.path(
    [-1, -0.5, 0, 0.5, 1].map((u) => [u * 0.22 * S, (-0.05 - 0.09 * (1 - u * u)) * S, (0.29 - 0.06 * u * u) * S]),
    { w: 6, rank: 0, over: 0.1 }
  )
  g.path(
    [-1, 0, 1].map((u) => [u * 0.17 * S, (0.12 + 0.03 * (1 - u * u)) * S, (0.25 - 0.05 * u * u) * S]),
    { w: 3, rank: 0, over: 0 }
  )
}
export const toadLegs = (g, S) => {
  for (const q of [-1, 1]) {
    g.tube(
      [
        [q * 0.5 * S, 0, 0],
        [q * 0.8 * S, -0.1 * S, -0.8 * S],
        [q * 0.55 * S, 0.05 * S, -1.7 * S],
        [q * 0.7 * S, 0, -2.2 * S]
      ],
      [0.3 * S, 0.24 * S, 0.12 * S, 0.1 * S],
      'toad',
      { seg: 7, lines: 1, tone: 0.15, pen: { w: 4 } }
    )
    for (let k = -1; k < 2; k++)
      g.tube(
        [
          [q * 0.7 * S, 0, -2.15 * S],
          [(q * 0.7 + k * 0.22) * S, 0, -2.75 * S]
        ],
        [0.08 * S, 0.04 * S],
        'toad',
        { seg: 4, lines: 1, tone: 0.2, pen: { w: 3 } }
      )
  }
}

// ---- the crane, piece by piece. White is the paper
const ink = { w: 5, rank: 0, over: 0 },
  wingAt = (sd, u, v) => [
    sd * u * WING[0] * K,
    (0.55 * Math.sin(Math.min(1, v * 1.15) * Math.PI) * (1 - 0.3 * u) - 0.2 * u * u) * K,
    (1.5 - 0.3 * u - v * (5 - 0.5 * u)) * K
  ]
export const CRANE_DRAW = {
  body(g) {
    g.blob(0, 0, 0, 2.8 * K, 3.1 * K, 5.4 * K, 'paper', { rough: 0.07, seg: 12, tone: -0.5 })
    g.blob(0, 0.9 * K, 3.5 * K, 2.1 * K, 2.2 * K, 2.5 * K, 'paper', { rough: 0.05, seg: 10, tone: -0.5 })
    g.circle([0, 0, 0], 5.45 * K, { axis: 'x', ry: 3.13 * K, seg: 22, ...ink, w: 6 })
    for (let i = -2; i < 3; i++)
      mark(
        g,
        [
          [i * 0.6 * K, -0.4 * K, -4.4 * K],
          [i * 0.8 * K, -0.9 * K, -6.6 * K],
          [i * 1.0 * K, -1.5 * K, -8.3 * K]
        ],
        (t) => K * (1.1 - 0.5 * t),
        { n: [0, 1, 0.2], color: 'paper', tone: -0.3, dry: 0.2, m: 3, strips: 1 }
      )
  },
  // asleep: both wings folded, the black plumes falling over the tail
  plume(g) {
    for (const s of [-1, 1]) {
      g.blob(s * 1.2 * K, 0.5 * K, -0.5 * K, 1.9 * K, 2.5 * K, 4.6 * K, 'paper', { rough: 0.05, seg: 10, tone: -0.5 })
      for (let i = 0; i < 9; i++) {
        const u = i / 8
        mark(
          g,
          [
            [s * (3.05 - 0.9 * u) * K, (2.1 - 1.5 * u) * K, (-0.9 - 2.3 * u) * K],
            [s * (2.75 - 1.1 * u) * K, (-0.9 - 1.2 * u) * K, (-4.8 - 0.7 * u) * K],
            [s * (1.5 - 1 * u) * K, (-6 + 1.4 * u) * K, (-7.6 + 0.7 * u) * K]
          ],
          (t) => K * (0.78 + 0.5 * Math.sin(t * 2.6)),
          { n: [s, 0.15, -0.1], dry: 0.8, m: 5, strips: 3 }
        )
      }
      for (let i = 0; i < 6; i++)
        g.path(
          [
            [s * 2.3 * K, (2.6 - 0.14 * i) * K, (2.4 - i * 0.9) * K],
            [s * 3.12 * K, (0.7 - 0.05 * i) * K, (1.3 - i * 0.95) * K],
            [s * 2.7 * K, -1.5 * K, (0.1 - i * 0.9) * K]
          ],
          { ...ink, w: 3.2 }
        )
    }
  },
  n1(g) {
    g.blob(0, 0, 0, 1.3 * K, 1.3 * K, 1.3 * K, 'paper', { rough: 0, seg: 8, tone: -0.5 })
    g.tube(
      [
        [0, 0, 0],
        [0, 0.25 * K, 2.1 * K],
        [0, 0, 4.4 * K]
      ],
      [1.3 * K, 1.02 * K, 0.86 * K],
      'paper',
      { seg: 9, lines: 0, tone: -0.45, cap: false }
    )
    for (const y of [-1, 1])
      g.path(
        [
          [0, y * 1.28 * K, 0],
          [0, (0.25 + y * 1.03) * K, 2.1 * K],
          [0, y * 0.88 * K, 4.3 * K]
        ],
        ink
      )
    for (const x of [-1, 1])
      mark(
        g,
        [
          [x * 0.7 * K, -0.5 * K, 2.4 * K],
          [x * 0.86 * K, 0, 3.4 * K],
          [x * 0.8 * K, 0.1 * K, 4.4 * K]
        ],
        (t) => K * (0.2 + 1.1 * t),
        { n: [x, 0, 0], dry: 0.2, m: 3, strips: 2 }
      )
  },
  n2(g) {
    g.blob(0, 0, 0, 0.88 * K, 0.88 * K, 0.88 * K, 'ink', { rough: 0, seg: 8, tone: 0.95 })
    g.tube(
      [
        [0, 0, 0],
        [0, 0.12 * K, 2 * K],
        [0, 0, 4.1 * K]
      ],
      [0.88 * K, 0.76 * K, 0.68 * K],
      'ink',
      { seg: 8, lines: 0, tone: 0.95, cap: false }
    )
    for (let i = 0; i < 3; i++)
      g.path(
        [
          [(i - 1) * 0.3 * K, 0.84 * K, 0],
          [(i - 1) * 0.26 * K, 0.88 * K, 2 * K],
          [(i - 1) * 0.2 * K, 0.68 * K, 4 * K]
        ],
        { color: 5, w: 6, rank: 0, over: 0 }
      )
  },
  n3(g) {
    g.blob(0, 0, 0, 0.7 * K, 0.7 * K, 0.7 * K, 'ink', { rough: 0, seg: 8, tone: 0.95 })
    g.tube(
      [
        [0, 0, 0],
        [0, 0.06 * K, 1.8 * K],
        [0, 0, 3.7 * K]
      ],
      [0.7 * K, 0.6 * K, 0.56 * K],
      'ink',
      { seg: 8, lines: 0, tone: 0.95, cap: false }
    )
    for (let i = 0; i < 3; i++)
      g.path(
        [
          [(i - 1) * 0.22 * K, 0.68 * K, 0],
          [(i - 1) * 0.2 * K, 0.66 * K, 1.8 * K],
          [(i - 1) * 0.16 * K, 0.58 * K, 3.6 * K]
        ],
        { color: 5, w: 6, rank: 0, over: 0 }
      )
  },
  head(g) {
    g.blob(0, 0.05 * K, 0.4 * K, 0.72 * K, 0.7 * K, 1.05 * K, 'paper', { rough: 0.03, seg: 9, tone: -0.4 })
    g.circle([0, 0.05 * K, 0.4 * K], 1.07 * K, { axis: 'x', ry: 0.72 * K, seg: 14, ...ink, w: 4 })
    for (const x of [-1, 1]) {
      mark(
        g,
        [
          [x * 0.62 * K, -0.35 * K, -0.4 * K],
          [x * 0.72 * K, -0.2 * K, 0.4 * K],
          [x * 0.5 * K, -0.1 * K, 1.2 * K]
        ],
        0.55 * K,
        { n: [x, 0, 0], dry: 0.3, m: 3, strips: 2 }
      )
      g.line([x * 0.68 * K, 0.12 * K, 0.66 * K], [x * 0.66 * K, 0.14 * K, 0.84 * K], { w: 6, rank: 0, over: 0 })
    }
    g.tube(
      [
        [0, 0, 1.2 * K],
        [0, -0.05 * K, 2.4 * K],
        [0, -0.14 * K, 4 * K]
      ],
      [0.27 * K, 0.18 * K, 0.04 * K],
      'straw',
      { seg: 5, lines: 1, tone: 0.15, cap: false, pen: { w: 4, rank: 0 } }
    )
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.17 * K
      g.path(
        [
          [x, 0.62 * K, -0.35 * K],
          [x * 0.95, 0.78 * K, 0.35 * K],
          [x * 0.7, 0.6 * K, 1 * K]
        ],
        { color: 1, w: 6, rank: 0, over: 0.05 }
      )
    }
  },
  legs(g) {
    const o = { seg: 5, lines: 0, tone: 0.95, cap: false }
    g.tube(
      [
        [0.5 * K, 0.6 * K, 0],
        [0.5 * K, -2.2 * K, 0.1 * K],
        [0.45 * K, -6.2 * K, -0.15 * K],
        [0.4 * K, -6.6 * K, -0.12 * K],
        [0.35 * K, -13 * K, 0.15 * K]
      ],
      [0.7 * K, 0.36 * K, 0.27 * K, 0.38 * K, 0.24 * K],
      'ink',
      o
    )
    g.tube(
      [
        [-0.7 * K, 0.6 * K, 0],
        [-0.75 * K, -1.8 * K, 1.1 * K],
        [-0.75 * K, -3.3 * K, 3.1 * K],
        [-0.7 * K, -4.3 * K, 0.6 * K],
        [-0.7 * K, -5.2 * K, -1.9 * K]
      ],
      [0.62 * K, 0.33 * K, 0.36 * K, 0.24 * K, 0.18 * K],
      'ink',
      o
    )
    for (const a of [-0.7, 0, 0.7, 3.14])
      g.line([0.35 * K, -12.9 * K, 0.15 * K], [(0.35 + Math.sin(a) * 1.7) * K, -13.1 * K, (0.15 + Math.cos(a) * 1.9) * K], { ...ink, w: 6 })
    for (const a of [-0.5, 0, 0.5]) g.line([-0.7 * K, -5.2 * K, -1.9 * K], [(-0.7 + a * 1.4) * K, -6.4 * K, -3 * K], ink)
  },
  inner(g, sd) {
    g.sheet((u, v) => wingAt(sd, u, v), 4, 3, 'paper', { tone: -0.45, lu: [], lv: [0], pen: { ...ink, w: 6 } })
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.35) / 8,
        a = wingAt(sd, u, 0.66)
      mark(
        g,
        [a, [a[0] - sd * 0.3 * K, -0.15 * K, -5.4 * K], [a[0] - sd * 0.9 * K, -0.55 * K, (-8.6 + 1.7 * u) * K]],
        (t) => K * (1.3 - 0.45 * t),
        { n: [0, 1, 0], dry: 0.6, m: 4, strips: 2 }
      )
    }
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5 + j * 0.4) / 6.6,
          a = wingAt(sd, u - 0.06, 0.2 + j * 0.22),
          b = wingAt(sd, u, 0.31 + j * 0.22),
          c = wingAt(sd, u + 0.06, 0.2 + j * 0.22)
        g.path(
          [a, b, c].map((p) => [p[0], p[1] + 0.06, p[2]]),
          { ...ink, w: 2.6, rank: 1 }
        )
      }
  },
  outer(g, sd) {
    g.sheet((u, v) => [sd * u * 5.2 * K, (0.2 * Math.sin(v * 3) - 0.1 * u) * K, (1.2 - 0.9 * u - v * (4 - 2.4 * u)) * K], 3, 2, 'paper', {
      tone: -0.45,
      lu: [],
      lv: [0],
      pen: { ...ink, w: 6 }
    })
    for (let i = 0; i < 8; i++) {
      const u = i / 7,
        an = lerp(0.04, 1.3, u ** 0.85),
        L = lerp(9.2, 6, u) * K,
        r = [sd * lerp(3.6, 0.2, u) * K, -0.02 * i * K, -lerp(-0.1, 2.3, u) * K],
        at = (t) => [r[0] + sd * Math.cos(an) * L * t, r[1] - 0.5 * K * t * t, r[2] - Math.sin(an) * L * t]
      mark(g, [at(0), at(0.45), at(0.9)], (t) => K * (1.3 - 0.25 * t), {
        n: [0, 1, 0],
        color: 'paper',
        tone: -0.35,
        dry: 0.02,
        m: 3,
        strips: 1
      })
      mark(
        g,
        [at(0.55), at(0.8), at(1.06)].map((p) => [p[0], p[1] + 0.05, p[2]]),
        (t) => K * (1.05 - 0.5 * t),
        { n: [0, 1, 0], dry: 0.9, m: 3, strips: 2 }
      )
      g.path(
        [at(0.06), at(0.5), at(0.98)].map((p) => [p[0], p[1] + 0.09, p[2] + 0.5 * K * Math.cos(an)]),
        { ...ink, w: 3, rank: 1 }
      )
    }
  }
}

// ---- carp: piece i of four, its mouth end at the origin, the body along +Z
export function carpPiece(g, i, L, R, { color = 'ink', tone = 0.7, red = false } = {}) {
  const t0 = CARP[i],
    t1 = CARP[i + 1],
    len = (t1 - t0) * L * (i === 3 ? 1 : 1.12),
    sec = (t) => R * (t < 0.1 ? 0.86 + 1.4 * t : 1 - 0.62 * ((t - 0.1) / 0.92) ** 1.4),
    F = (u, v, k = 1) => {
      const t = t0 + (t1 - t0) * v * (i === 3 ? 1 : 1.12),
        a = u * TAU,
        s = sec(clamp(t)) * k * (i ? 0.97 : 1),
        tail = clamp((t - 0.86) / 0.15)
      return [
        Math.cos(a) * s * 0.72 * (1 - 0.8 * tail),
        Math.sin(a) * s * (1 + 1.1 * tail),
        v * len - tail * L * 0.08 * (1 - Math.abs(Math.sin(a)))
      ]
    },
    nv = i === 3 ? 4 : 3,
    pen = { w: 4, rank: 0, over: 0 }
  g.sheet((u, v) => F(0.03 + u * 0.44, v), 4, nv, color, { tone, lu: [0, 1], lv: i === 3 ? [1] : [], pen: { ...pen, w: 3.4 } })
  g.sheet((u, v) => F(0.47 + u * 0.56, v), 4, nv, red ? 'blush' : 'paper', { tone: -0.3, lu: [], lv: i === 3 ? [1] : [], pen })
  if (i === 0) {
    g.face(
      [...Array(8).keys()].map((k) => F(k / 8, 0.12, 0.97)),
      'red',
      { both: true, tone: 0.05, shard: 99 }
    )
    g.path(
      [...Array(13).keys()].map((k) => F(k / 12, 0, 1.03)),
      { ...pen, w: 6 }
    )
    for (const s of [1, -1]) {
      g.blob(s * R * 0.62, R * 0.46, R * 0.1, R * 0.24, R * 0.33, R * 0.3, 'paper', { seg: 8, rough: 0, tone: -0.8 })
      g.blob(s * R * 0.64, R * 0.46, -R * 0.14, R * 0.13, R * 0.17, R * 0.1, 'ink', { seg: 6, rough: 0, tone: 1 })
      mark(
        g,
        [
          [s * R * 0.76, R * 0.55, R * 1.0],
          [s * R * 0.86, 0, R * 1.35],
          [s * R * 0.72, -R * 0.55, R * 1.1]
        ],
        R * 0.22,
        { n: [s, 0, 0], dry: 0.4, m: 5, strips: 2 }
      )
    }
  }
  for (const c of [0, 0.5])
    for (let j = 0; j < (i === 3 ? 1 : 2); j++)
      for (let k = -1; k < 2; k++) {
        const v = (j + 0.5) / 2.2 + (i === 0 ? 0.3 : 0),
          a = c + k * 0.085 + (j % 2 ? 0.042 : 0),
          dv = (0.9 / (len / R)) * 0.42
        if (v > 0.96) continue
        g.path([F(a + 0.04, v - dv, 1.03), F(a + 0.02, v + dv * 0.7, 1.05), F(a - 0.02, v + dv * 0.7, 1.05), F(a - 0.04, v - dv, 1.03)], {
          color: k > 0 === (c === 0) || k === 0 ? 5 : 0,
          w: 3.6,
          rank: 1,
          over: 0,
          wob: 0.7
        })
      }
}
