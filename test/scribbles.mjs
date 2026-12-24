// A drawer full of scribbles, as people draw them: circles and figures of eight, stars, letters, joined-up names, scrawls, a straight line, a dot. All made from sums, so they are the same every time. For drawn.test.mjs.
import { layout } from '../src/kit/letters.js'
import { noise2, rng, TAU } from '../src/core/math.js'
const curve = (f, n = 200) => [Array.from({ length: n + 1 }, (_, i) => f(i / n))],
  S = Math.sin,
  C = Math.cos,
  poly = (P) => [P.map((p) => p.slice())]
const star = (n, k, r1 = 1, r2 = null) => {
  const P = []
  if (r2) for (let i = 0; i <= n * 2; i++) P.push([S((i / n) * Math.PI) * (i % 2 ? r2 : r1), -C((i / n) * Math.PI) * (i % 2 ? r2 : r1)])
  else for (let i = 0; i <= n; i++) P.push([S((i * k * TAU) / n), -C((i * k * TAU) / n)])
  return poly(P)
}
const text = (t) => layout(t, { slant: 0 }).strokes.map((s) => s.map(([x, y]) => [x, -y]))
const scrawl = (seed, loops = 5, n = 340) => {
  const r = rng(seed),
    a = Array.from({ length: 6 }, () => [r.range(0.4, loops), r() * TAU, r.range(0.2, 1), r() * TAU])
  return curve(
    (t) => [
      a.slice(0, 3).reduce((s, q) => s + S(t * q[0] * TAU + q[1]) * q[2], 0) + 0.02 * noise2(t * 60, seed),
      a.slice(3).reduce((s, q) => s + S(t * q[0] * TAU + q[1]) * q[2], 0) + 0.02 * noise2(t * 60, seed + 9)
    ],
    n
  )
}
const wander = (seed, n = 260, k = 0.35) => {
  const r = rng(seed)
  let x = 0,
    y = 0,
    a = r() * TAU,
    w = 0
  const P = [[0, 0]]
  for (let i = 0; i < n; i++) {
    w = w * 0.92 + (r() - 0.5) * k
    a += w * 0.5
    x += C(a) * 0.02
    y += S(a) * 0.02
    P.push([x, y])
  }
  return [P]
}
/** A smooth pen through points. */
const pen = (P) => {
  const out = []
  for (let i = 0; i < P.length - 1; i++)
    for (let k = 0; k < 14; k++) {
      const t = k / 14,
        a = P[Math.max(0, i - 1)],
        b = P[i],
        c = P[i + 1],
        d = P[Math.min(P.length - 1, i + 2)]
      out.push(
        [0, 1].map(
          (q) =>
            0.5 *
            (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)
        )
      )
    }
  out.push(P.at(-1))
  return out
}
/** Joined-up letters: points of a pen, x to the right, y up, x-height 1; each ends where the next begins. */
const JOINED = {
  l: [
    [0, 0],
    [0.5, 0.7],
    [0.75, 1.7],
    [0.5, 2.1],
    [0.3, 1.5],
    [0.35, 0.4],
    [0.7, 0],
    [1.1, 0.25]
  ],
  e: [
    [0, 0.25],
    [0.5, 0.45],
    [0.75, 0.8],
    [0.5, 1.05],
    [0.2, 0.6],
    [0.4, 0.05],
    [0.8, 0],
    [1.15, 0.25]
  ],
  o: [
    [0, 0.25],
    [0.3, 0.7],
    [0.65, 1],
    [0.25, 0.75],
    [0.25, 0.2],
    [0.65, 0],
    [1, 0.4],
    [0.85, 0.9],
    [0.7, 1],
    [1.1, 0.85],
    [1.4, 0.95]
  ],
  a: [
    [0, 0.25],
    [0.5, 0.95],
    [0.9, 0.9],
    [0.4, 0.95],
    [0.15, 0.4],
    [0.45, 0],
    [0.85, 0.45],
    [0.95, 0.95],
    [0.92, 0.2],
    [1.2, 0],
    [1.5, 0.25]
  ],
  n: [
    [0, 0.25],
    [0.2, 0.9],
    [0.3, 0.6],
    [0.3, 0],
    [0.45, 0.7],
    [0.8, 1],
    [1, 0.6],
    [1, 0.1],
    [1.25, 0],
    [1.5, 0.25]
  ],
  m: [
    [0, 0.25],
    [0.2, 0.9],
    [0.3, 0.5],
    [0.3, 0],
    [0.45, 0.7],
    [0.7, 1],
    [0.9, 0.6],
    [0.9, 0],
    [1.05, 0.7],
    [1.3, 1],
    [1.5, 0.6],
    [1.5, 0.1],
    [1.8, 0],
    [2, 0.25]
  ],
  S: [
    [0.9, 1.7],
    [0.6, 2.05],
    [0.2, 1.75],
    [0.35, 1.2],
    [0.85, 0.75],
    [0.8, 0.15],
    [0.35, 0],
    [0, 0.3]
  ],
  c: [
    [0, 0.25],
    [0.5, 0.8],
    [0.8, 0.85],
    [0.5, 1],
    [0.18, 0.6],
    [0.35, 0.08],
    [0.75, 0],
    [1.1, 0.25]
  ],
  i: [
    [0, 0.25],
    [0.35, 1],
    [0.35, 0.3],
    [0.6, 0],
    [0.9, 0.25]
  ],
  k: [
    [0, 0.25],
    [0.5, 1.5],
    [0.4, 2.1],
    [0.25, 1.6],
    [0.25, 0],
    [0.4, 0.7],
    [0.8, 1],
    [0.75, 0.6],
    [0.4, 0.5],
    [0.8, 0.05],
    [1.2, 0.25]
  ]
}
const joined = (t) => {
  let x = 0
  const P = []
  for (const ch of t) {
    const L = JOINED[ch]
    for (const [a, b] of P.length ? L.slice(1) : L) P.push([x + a - L[0][0], -b])
    x += L.at(-1)[0] - L[0][0]
  }
  return [pen(P)]
}
/** Name → strokes, each a list of [u, v] with v down the page. */
export const SCRIBBLES = {
  leo: joined('leo'),
  elle: joined('elle'),
  Sam: joined('Sam'),
  mick: joined('mick'),
  loo: joined('loo'),
  circle: curve((t) => [C(t * TAU), S(t * TAU)]),
  oval: curve((t) => [C(t * TAU) * 1.6, S(t * TAU) * 0.7]),
  eight: curve((t) => [S(t * TAU * 2) * 0.6, -C(t * TAU)]),
  lazy8: curve((t) => [S(t * TAU), S(t * TAU * 2) * 0.45]),
  heart: curve((t) => {
    const a = t * TAU
    return [16 * S(a) ** 3, -(13 * C(a) - 5 * C(2 * a) - 2 * C(3 * a) - C(4 * a))]
  }),
  star: star(5, 1, 1, 0.42),
  pentagram: star(5, 2),
  hexstar: star(7, 3),
  square: poly([
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0.03]
  ]),
  triangle: poly([
    [0, 0],
    [1, 0],
    [0.5, 0.9],
    [0.02, 0.02]
  ]),
  line: poly([
    [0, 0],
    [1, 0.02]
  ]),
  slash: poly([
    [0, 1],
    [0.6, 0]
  ]),
  dot: [[[0.5, 0.5]]],
  tick: poly([
    [0, 0.5],
    [0.3, 1],
    [1, 0]
  ]),
  spiral: curve((t) => [C(t * TAU * 3) * (0.1 + t), S(t * TAU * 3) * (0.1 + t)]),
  tightspiral: curve((t) => [C(t * TAU * 6) * (0.1 + t), S(t * TAU * 6) * (0.1 + t)], 400),
  zigzag: poly([
    [0, 0],
    [0.2, 1],
    [0.4, 0],
    [0.6, 1],
    [0.8, 0],
    [1, 1]
  ]),
  hatch: poly(Array.from({ length: 24 }, (_, i) => [i / 24, i % 2])),
  wave: curve((t) => [t * 3, S(t * TAU * 3) * 0.4]),
  loops: curve((t) => [t * 3 + S(t * TAU * 5) * 0.35, C(t * TAU * 5) * 0.35], 300),
  flower: curve((t) => [C(t * TAU) * (0.6 + 0.4 * C(t * TAU * 5)), S(t * TAU) * (0.6 + 0.4 * C(t * TAU * 5))]),
  rose: curve((t) => [C(t * TAU) * C(t * TAU * 3 * 0.5 * 2), S(t * TAU) * C(t * TAU * 3)]),
  trefoil: curve((t) => [S(t * TAU) + 2 * S(2 * t * TAU), C(t * TAU) - 2 * C(2 * t * TAU)]),
  scribbled: curve((t) => [S(t * 90) * 0.5 + t, C(t * 90) * 0.4], 500),
  S: text('S'),
  N: text('N'),
  W: text('W'),
  A: text('A'),
  B: text('B'),
  C: text('C'),
  M: text('M'),
  two: text('2'),
  SAM: text('SAM'),
  LEO: text('LEO'),
  MICK: text('MICK'),
  hand: curve(
    (t) => [t * 3.2 + S(t * TAU * 4) * 0.28, -0.5 * Math.abs(S(t * TAU * 4 + 0.9)) - 0.5 * S(t * TAU) ** 2 + 0.2 * S(t * TAU * 8)],
    360
  ),
  scrawl1: scrawl(1),
  scrawl2: scrawl(2, 3),
  scrawl3: scrawl(3, 7),
  scrawl4: scrawl(4, 4),
  scrawl5: scrawl(5, 9, 600),
  scrawl6: scrawl(6, 2.4),
  wander1: wander(1),
  wander2: wander(2),
  wander3: wander(3, 420, 0.5),
  wander4: wander(8, 200, 0.2),
  wander5: wander(12, 600, 0.6),
  fish: curve((t) => [C(t * TAU) * 1.2, S(t * TAU * 2) * 0.4 * (0.7 + 0.3 * C(t * TAU))]),
  house: poly([
    [0, 1],
    [0, 0.4],
    [0.5, 0],
    [1, 0.4],
    [1, 1],
    [0.02, 1]
  ]),
  boot: poly([
    [0.1, 0],
    [0.4, 0],
    [0.42, 0.6],
    [0.8, 0.75],
    [0.8, 1],
    [0.08, 1],
    [0.1, 0.03]
  ]),
  cross: poly([
    [0, 0],
    [1, 1],
    [1, 0],
    [0, 1]
  ]),
  moon: curve((t) => (t < 0.6 ? [C(t * 8.5 + 1), S(t * 8.5 + 1)] : [0.45 + 0.75 * C((1 - t) * 11 + 1.35), 0.75 * S((1 - t) * 11 + 1.35)]))
}
