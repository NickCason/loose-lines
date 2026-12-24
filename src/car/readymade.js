import { clamp, lerp, rng, smooth } from '../core/math.js'
import { layout } from '../kit/letters.js'
import { INKS, stroke, thin } from './livery.js'

/**
 * Drawings to start from. They are drawn with the same pens that you have, by a hand that asks the bodywork where each point of the design comes to lie (./surface.js); afterwards they are strokes like any others.
 *
 * Each gets { S: the surface, F, R: z of the axles, tall: how much taller than the first car, n: which one of its kind, paint, paint2: the two colours of the car } and gives strokes. In the numbers below u runs from the front axle (0) to the rear one (1), y is metres above the road on the first car.
 */
const PEN = { marker: 0, liner: 1, brush: 2, crayon: 3 },
  INK = { black: 0, white: 1, red: 2, yellow: 3, green: 4, blue: 5, violet: 6, pink: 7 },
  STEP = 0.012

const apart = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255))
/** Of these inks, the one that shows best next to these colours. */
const against = (inks, ...colours) =>
  inks.map((i) => [i, Math.min(...colours.map((c) => apart(INKS[i], c)))]).sort((a, b) => b[1] - a[1])[0][0]

/** A smooth line through a few points [a, b, r], in small steps. */
function sweep(P, round = false) {
  const out = [],
    n = P.length,
    at = (i) => (round ? P[(i + n) % n] : P[clamp(i, 0, n - 1)])
  for (let i = 0; i < (round ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP))
    for (let j = 0; j < m; j++) {
      const t = j / m
      out.push(
        [0, 1, 2].map(
          (k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))
        )
      )
    }
  }
  out.push(at(round ? 0 : n - 1))
  return out
}
/**
 * Somebody who knows this car and puts lines on it: lay(at, points, pen, ink, both, share). at(a, b) says where a point comes to lie.
 * The pen is lifted where there is no paint, and where it would have to jump. ink may be a list: the first one is meant, the others are for where it would not show, because the car has nearly that colour there.
 * share: how much of the line has to find paint, or it is left out altogether.
 */
const hand =
  ({ paint, paint2 = paint }) =>
  (at, points, pen, ink, both = 0, share = 0) => {
    const shows = [paint2, paint].map((c) =>
        Array.isArray(ink) ? (ink.find((i) => apart(INKS[i], c) > 110) ?? against(Object.values(INK), c)) : ink
      ),
      out = []
    let s = null,
      was = null,
      found = 0
    for (const [a, b, r] of points) {
      const h = at(a, b),
        on = h?.paint,
        c = shows[on && h.main ? 1 : 0]
      if (!on || s?.ink !== c || (was && Math.hypot(h.p[0] - was[0], h.p[1] - was[1], h.p[2] - was[2]) > 0.12)) s = null
      if (on) {
        if (!s) out.push((s = stroke(pen, c, both)))
        s.q.push(...h.p, ...h.n, r)
        found++
      }
      was = on ? h.p : null
    }
    return found < share * points.length ? [] : out.filter((q) => q.q.length > 14).map((q) => thin(q)) // no crumbs
  }
/** What can be written on from the left of the car: its nose is on the left, so that letters run toward the tail. And from above, nose up. */
const facing = (h, axis, way = 1) => (h && h.n[axis] * way > 0.15 ? h : null),
  side =
    (S, way = 1) =>
    (z, y) =>
      facing(S.hit([5 * way, y, z], [-way, 0, 0]), 0, way),
  above = (S) => (x, z) => facing(S.hit([x, 5, z], [0, -1, 0]), 1),
  /** Where a disc of radius R finds room on one piece of paint in the car's first colour: the first of these places where it does, or null. */
  room = (at, R, places) =>
    places.find(([a, b]) => {
      const m = at(a, b)
      return (
        m?.main &&
        Array.from({ length: 16 }, (_, i) => at(a + Math.cos(i * 0.393) * R, b + Math.sin(i * 0.393) * R)).every(
          (h) =>
            h?.main &&
            Math.hypot(h.p[0] - m.p[0], h.p[1] - m.p[1], h.p[2] - m.p[2]) < R * 1.4 &&
            h.n[0] * m.n[0] + h.n[1] * m.n[1] + h.n[2] * m.n[2] > 0.5
        )
      )
    }) || null,
  /** A filled disc, as one goes over it with a broad pen. */
  disc = (a, b, R, r) => {
    const out = [],
      turns = (R - r) / (r * 1.5),
      n = Math.ceil(turns * 26) + 26
    for (let i = 0; i <= n; i++) {
      const t = (i / 26) * 6.2832,
        q = Math.min(R - r, (i / 26) * r * 1.5)
      out.push([a + Math.cos(t) * q, b + Math.sin(t) * q, r])
    }
    return out
  }

/** A number on both doors and on the bonnet; or, if a car has no doors to speak of, wherever there is room for one. */
function number(car) {
  const { S, F, R, tall, n, paint } = car,
    text = String(n),
    ground = against([INK.white, INK.black], paint),
    figure = ground === INK.white ? INK.black : INK.white,
    lay = hand(car),
    lid = above(S),
    out = [],
    // along the flank, each place a little farther back or up
    along = [0.5, 0.6, 0.7, 0.4, 0.3, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5].flatMap((u) =>
      [0.46, 0.4, 0.52, 0.34, 0.58, 0.64, 0.7, 0.76, 0.82, 0.88].map((y) => [lerp(F, R, u), y * tall])
    ),
    /** on: where; k: how large, next to the largest; way: which way is right and up in there. */
    put = (at, on, k, way) => {
      const { strokes, width } = layout(text, { track: 0.9, slant: 0.06 }),
        size = Math.min(1, 1.35 / width) * 0.25 * k
      out.push(...lay(at, disc(...on, 0.21 * k, 0.045 * k), PEN.marker, ground))
      for (const s of strokes)
        out.push(
          ...lay(
            at,
            sweep(s.map(([a, b]) => [on[0] + way[0] * (a - width / 2) * size, on[1] + way[1] * (b - 0.5) * size, 0.02 * k])),
            PEN.marker,
            figure
          )
        )
    }
  for (const k of [1, 0.8, 0.62]) {
    const on = room(side(S), 0.2 * k, along)
    if (!on) continue
    put(side(S), on, k, [-1, 1])
    put(side(S, -1), on, k, [1, 1])
    break
  }
  const front = room(lid, 0.16, [[0.36, F + 0.1]])
  if (front) put(lid, front, 0.8, [1, -1]) // to be read by whoever is in front of it
  return out
}
/** Flames from the front wheels back, with a heart in a second colour. */
function flames(car) {
  const { S, F, R, tall, paint } = car,
    lay = hand(car),
    at = side(S),
    outside = against([INK.yellow, INK.red, INK.white], paint),
    inside = against(
      [INK.yellow, INK.red, INK.white].filter((i) => i !== outside),
      paint,
      INKS[outside]
    ),
    out = [],
    z = (u) => lerp(F, R, u),
    // [u, y] from the root to the tip of each tongue. Behind the wheel they are so close together that they start as one fire; three more lick back from the nose
    T = [
      [
        [0.15, 0.77],
        [0.24, 0.72],
        [0.36, 0.745],
        [0.5, 0.69],
        [0.63, 0.735]
      ],
      [
        [0.155, 0.7],
        [0.23, 0.655],
        [0.32, 0.625],
        [0.42, 0.65],
        [0.52, 0.6]
      ],
      [
        [0.155, 0.61],
        [0.23, 0.57],
        [0.33, 0.52],
        [0.47, 0.565],
        [0.62, 0.5]
      ],
      [
        [0.155, 0.52],
        [0.22, 0.48],
        [0.31, 0.445],
        [0.4, 0.48]
      ],
      [
        [0.155, 0.43],
        [0.23, 0.4],
        [0.34, 0.37],
        [0.46, 0.42],
        [0.58, 0.37]
      ],
      [
        [0.155, 0.34],
        [0.22, 0.32],
        [0.31, 0.29],
        [0.41, 0.325]
      ],
      [
        [0.155, 0.255],
        [0.24, 0.245],
        [0.36, 0.215],
        [0.5, 0.265],
        [0.63, 0.23]
      ],
      [
        [-0.33, 0.6],
        [-0.22, 0.75],
        [-0.05, 0.845],
        [0.1, 0.83],
        [0.24, 0.8]
      ],
      [
        [-0.345, 0.52],
        [-0.29, 0.62],
        [-0.2, 0.7],
        [-0.13, 0.71]
      ],
      [
        [-0.33, 0.67],
        [-0.2, 0.83],
        [-0.04, 0.9],
        [0.1, 0.92]
      ]
    ]
  for (const [ink, k, shorter] of [
    [outside, 1, 0],
    [inside, 0.4, 0.24]
  ])
    for (const P of T) {
      const line = sweep(P.map(([u, y]) => [z(u), y * tall, 0])),
        n = Math.round(line.length * (1 - shorter))
      out.push(
        ...lay(
          at,
          line.slice(0, n).map(([a, b], i) => [a, b, 0.0022 + 0.047 * k * smooth(-0.05, 0.1, i / n) * (1 - i / n) ** 0.85]),
          PEN.brush,
          [ink, INK.red, INK.yellow],
          1,
          0.6
        )
      )
    }
  return out
}
/** Somebody small has been here with the crayons: a sun, a house, a flower, the sea, a cat, and hearts. */
function doodles(car) {
  const { S, F, R, tall, n } = car,
    lay = hand(car),
    out = [],
    r = rng(n + 3),
    lid = above(S),
    put = (at, ink, both, P, w = 0.011, round = false) =>
      out.push(
        ...lay(
          at,
          sweep(
            P.map(([a, b]) => [a + r.range(-0.004, 0.004), b + r.range(-0.004, 0.004), w]),
            round
          ),
          PEN.crayon,
          ink,
          both
        )
      ),
    ring = (a, b, R0, k = 9) =>
      Array.from({ length: k }, (_, i) => [
        a + Math.cos((i / k) * 6.283) * R0 * r.range(0.9, 1.1),
        b + Math.sin((i / k) * 6.283) * R0 * r.range(0.9, 1.1)
      ])
  const at = side(S),
    z = (u) => lerp(F, R, u),
    y = (v) => v * tall,
    // the house on the door, with smoke
    h = z(0.43)
  put(
    at,
    [INK.white, INK.red],
    1,
    [
      [h + 0.13, y(0.26)],
      [h + 0.13, y(0.42)],
      [h - 0.13, y(0.42)],
      [h - 0.13, y(0.26)],
      [h + 0.13, y(0.26)]
    ].flatMap((p, i, l) => (i ? [l[i - 1], p] : [p]))
  )
  put(at, [INK.yellow, INK.red], 1, [
    [h + 0.16, y(0.42)],
    [h + 0.08, y(0.49)],
    [h, y(0.56)],
    [h - 0.08, y(0.49)],
    [h - 0.16, y(0.42)]
  ])
  put(at, [INK.blue, INK.white], 1, [
    [h + 0.03, y(0.27)],
    [h + 0.03, y(0.35)],
    [h - 0.035, y(0.35)],
    [h - 0.035, y(0.27)]
  ])
  // a sun behind it
  const s = z(0.64)
  put(at, [INK.yellow, INK.red], 1, ring(s, y(0.5), 0.06), 0.013, true)
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7,
      l = r.range(0.115, 0.15)
    put(
      at,
      [INK.yellow, INK.red],
      1,
      [
        [s + Math.cos(a) * 0.085, y(0.5) + Math.sin(a) * 0.085],
        [s + Math.cos(a) * l, y(0.5) + Math.sin(a) * l]
      ],
      0.01
    )
  }
  // a flower behind the front wheel, and the sea along the sill
  const f = z(0.215)
  put(at, [INK.green, INK.white], 1, [
    [f, y(0.2)],
    [f + 0.012, y(0.3)],
    [f, y(0.42)]
  ])
  for (let i = 0; i < 5; i++)
    put(at, [INK.pink, INK.violet], 1, ring(f + Math.cos(i * 1.257) * 0.042, y(0.46) + Math.sin(i * 1.257) * 0.042, 0.024, 6), 0.012, true)
  put(
    at,
    [INK.white, INK.blue],
    1,
    Array.from({ length: 23 }, (_, i) => [z(0.17 + i * 0.026), y(0.185 + (i % 2) * 0.03)]),
    0.009
  )
  // a heart on each rear flank, a cat on the bonnet
  const k = z(0.82)
  put(
    at,
    [INK.red, INK.pink],
    1,
    [
      [k, y(0.68)],
      [k + 0.05, y(0.75)],
      [k + 0.095, y(0.715)],
      [k + 0.07, y(0.655)],
      [k, y(0.58)],
      [k - 0.07, y(0.655)],
      [k - 0.095, y(0.715)],
      [k - 0.05, y(0.75)]
    ],
    0.014,
    true
  )
  const cx = -0.36,
    cz = F + 0.12
  put(lid, [INK.black, INK.white], 0, ring(cx, cz, 0.13, 11), 0.012, true)
  for (const q of [1, -1]) {
    put(
      lid,
      [INK.black, INK.white],
      0,
      [
        [cx + q * 0.12, cz + 0.06],
        [cx + q * 0.13, cz + 0.2],
        [cx + q * 0.04, cz + 0.13]
      ],
      0.012
    )
    put(lid, [INK.green, INK.yellow], 0, ring(cx + q * 0.05, cz + 0.03, 0.013, 5), 0.013, true)
    for (const d of [0.03, 0, -0.03])
      put(
        lid,
        [INK.black, INK.white],
        0,
        [
          [cx + q * 0.05, cz - 0.03 + d * 0.3],
          [cx + q * 0.2, cz - 0.03 + d]
        ],
        0.006
      )
  }
  put(
    lid,
    [INK.pink, INK.red],
    0,
    [
      [cx - 0.05, cz - 0.055],
      [cx - 0.025, cz - 0.08],
      [cx, cz - 0.05],
      [cx + 0.025, cz - 0.08],
      [cx + 0.05, cz - 0.055]
    ],
    0.009
  )
  return out
}
/** Two stripes over everything. */
function stripes(car) {
  const { S, F, R, paint } = car,
    lay = hand(car),
    at = above(S),
    ink = against([INK.black, INK.white], paint),
    out = []
  for (const x of [0.19, 0.31])
    out.push(
      ...lay(
        at,
        sweep([
          [x, F + 1.1, x > 0.25 ? 0.012 : 0.042],
          [x * 0.94, F, x > 0.25 ? 0.012 : 0.042],
          [x * 0.8, 0, x > 0.25 ? 0.012 : 0.042],
          [x * 0.9, R - 1.1, x > 0.25 ? 0.012 : 0.042]
        ]),
        PEN.marker,
        [ink],
        1
      )
    )
  return out
}
export const READY = [
  { id: 'number', name: 'A number', make: number },
  { id: 'flames', name: 'Flames', make: flames },
  { id: 'stripes', name: 'Stripes', make: stripes },
  { id: 'doodles', name: 'Doodles', make: doodles }
]
