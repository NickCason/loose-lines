// The dragon: how it is painted. It is one long stroke of the brush, and nothing else: a round body whose back is black and whose belly is what the brush had left, and some two hundred flicks for everything that sticks out.
// Its own frame: +Z ahead, +X its left, +Y up, the end of its neck at 0. All of it is one mesh. Where every point of it is, the graphics card works out (VS below) from the way it flies (flight.js) and a few numbers (giant.js).
import { clamp, lerp, rng, smooth, TAU } from '../../core/math.js'
import { LONG, SEAL } from './flight.js'

const { sin, cos, min, max, PI } = Math
/** What a point of it hangs on. Each leg and each eye moves by itself. */
export const BONE = { skin: 0, back: 1, head: 2, jaw: 3, leg: 4, eye: 8, drop: 10, seal: 11 }
/** What it is painted with. */
const INK = 0,
  RED = 1,
  GOLD = 2,
  BLANK = 3

// ---- a pile of vertices: four numbers of place (x y z, metres behind the nose), four of direction, four of kind (bone, side, share of the length, seed), four of ink (how dark, how dry, which colour, how loose)
class Pile {
  constructor() {
    this.a = []
    this.b = []
    this.c = []
    this.d = []
    this.i = []
    this.n = 0
  }
  put(a, b, c, d) {
    this.a.push(a[0], a[1], a[2], a[3])
    this.b.push(b[0], b[1], b[2], b[3])
    this.c.push(c[0], c[1], c[2], c[3])
    this.d.push(d[0], d[1], d[2], d[3])
    return this.n++
  }
  strip(l, r, L, R) {
    this.i.push(l, r, L, L, r, R)
  }
}
const sub = (a, b) => a.map((v, k) => v - b[k]),
  norm = (a) => {
    const l = Math.hypot(...a) || 1
    return a.map((v) => v / l)
  }
/** A smooth line through a few points of any number of coordinates, u from 0 to 1. */
function curve(P, u) {
  const n = P.length - 1,
    x = clamp(u) * n,
    i = min(n - 1, Math.floor(x)),
    t = x - i,
    b = P[i],
    c = P[i + 1],
    o = new Array(b.length)
  for (let k = 0; k < b.length; k++) {
    // beyond both ends it goes on as it came
    const A = i ? P[i - 1][k] : 2 * b[k] - c[k],
      D = i + 1 < n ? P[i + 2][k] : 2 * c[k] - b[k]
    o[k] = b[k] + 0.5 * t * (c[k] - A + t * (2 * A - 5 * b[k] + 4 * c[k] - D + t * (3 * (b[k] - c[k]) + D - A)))
  }
  return o
}
/** How wide a flick is along its length: put down, pressed, lifted. */
const FLICK = (v) => sin(min(1, v * 0.92 + 0.16) * PI) ** 0.75 * (1 - 0.25 * v),
  EVEN = (v) => 0.85 + 0.15 * sin(v * 5),
  TIP = (v) => (1 - v) ** 0.75 * (0.8 + 0.35 * sin(v * 3)) + 0.03,
  HORN = (v) => 1 - 0.88 * v
/** One flick of the brush through the points P (x y z, or x y z and metres behind the nose), w metres wide. It always turns its broad side to the reader. */
function flick(g, P, w, { bone = BONE.head, u = 0, tone = 0.97, dry = 0.35, ink = INK, loose = 0, shape = FLICK, m = 6, seed = 0 } = {}) {
  const Q = P.map((p) => (p.length > 3 ? p : [...p, u]))
  let l = -1,
    r = -1
  for (let i = 0; i <= m; i++) {
    const v = i / m,
      p = curve(Q, v),
      t = norm(sub(curve(Q, min(1, v + 0.04)), curve(Q, max(0, v - 0.04))).slice(0, 3)),
      h = max(0.004, (w / 2) * shape(v)),
      L = g.put(p, [...t, h], [bone, -1, v, seed], [tone, dry, ink, loose]),
      R = g.put(p, [...t, h], [bone, 1, v, seed], [tone, dry, ink, loose])
    if (i) g.strip(l, r, L, R)
    l = L
    r = R
  }
}
/** Something round, out of slices from back to front: [z, half its width, top, bottom]. */
function solid(g, slices, { bone = BONE.head, n = 14, tone = 0.95, dry = 0.1, ink = INK, soft = 0.86, seed = 0 } = {}) {
  const ring = ([z, w, top, low], k) => {
    const a = (k / n) * TAU,
      s = sin(a),
      c = cos(a),
      q = (v) => Math.sign(v) * Math.abs(v) ** soft
    return [w * q(s), (top + low) / 2 + ((top - low) / 2) * q(c), z]
  }
  let was = null
  slices.forEach((S, i) => {
    const row = [],
      A = slices[max(0, i - 1)],
      B = slices[min(slices.length - 1, i + 1)]
    for (let k = 0; k <= n; k++) {
      const p = ring(S, k),
        t = sub(ring(S, k + 0.5), ring(S, k - 0.5)),
        z = sub(ring(B, k), ring(A, k)),
        N = norm([t[1] * z[2] - t[2] * z[1], t[2] * z[0] - t[0] * z[2], t[0] * z[1] - t[1] * z[0]])
      row.push(g.put([...p, 0], [...N.map((v) => -v), 0], [bone, (k / n) * 2 - 1, i / (slices.length - 1), seed], [tone, dry, ink, 0]))
    }
    if (was) for (let k = 0; k < n; k++) g.strip(was[k], was[k + 1], row[k], row[k + 1])
    was = row
  })
}
/** Half its thickness, u metres behind the nose. */
export const thick = (u) => {
  const K = [
    [0, 1.7],
    [4, 1.9],
    [10, 2.3],
    [22, 2.75],
    [44, 2.85],
    [68, 2.6],
    [96, 2],
    [124, 1.3],
    [148, 0.6],
    [LONG, 0.2]
  ]
  let i = 1
  while (i < K.length - 1 && K[i][0] < u) i++
  return lerp(K[i - 1][1], K[i][1], smooth(K[i - 1][0], K[i][0], u))
}

// ---- the body
const SIDES = 16
function body(g) {
  let was = null
  for (let u = -0.6; u <= LONG + 0.01; u += u < 70 ? 0.9 : 1.2) {
    const row = []
    for (let k = 0; k <= SIDES; k++) {
      const a = (k / SIDES - 0.5) * TAU // the seam lies along the belly
      row.push(g.put([sin(a), cos(a), 0, u], [sin(a), cos(a), 0, thick(max(0, u))], [BONE.skin, a / PI, u / LONG, 0], [0.96, 0, INK, 0]))
    }
    if (was) for (let k = 0; k < SIDES; k++) g.strip(was[k], was[k + 1], row[k], row[k + 1])
    was = row
  }
}
/** The crest: flicks along the back, in gusts, some long and some that hardly touched the paper. */
function crest(g, r) {
  for (let u = 4, k = 0; u < 134; k++) {
    const gust = 0.55 + 0.45 * sin(u * 0.29 + 1) * sin(u * 0.113),
      h = lerp(3.1, 0.8, smooth(6, 126, u)) * gust * r.range(0.7, 1.25) + 0.4,
      y = thick(u) * 0.86,
      x = r.range(-0.35, 0.35),
      e = r.range(-0.5, 0.5)
    flick(
      g,
      [
        [x * 0.5, y, 0, u - 0.3],
        [x + e * 0.6, y + h * 0.62, 0, u + h * 0.45],
        [x + e * 1.8, y + h * 0.95, 0, u + h * 1.5]
      ],
      min(1.3, h * r.range(0.32, 0.5)),
      { bone: BONE.back, dry: 0.5, m: 5, loose: 0.3, shape: TIP, seed: r() * 9 }
    )
    u += r.range(0.9, 2.1) + h * 0.35
  }
}
/** The end of the stroke, where the brush was lifted: a few hairs went on. */
function tail(g, r) {
  for (let k = 0; k < 11; k++) {
    const a = r() * TAU,
      q = r.range(0.4, 2),
      u = 122 + k * 2.6
    flick(
      g,
      [
        [cos(a) * 0.4, sin(a) * 0.4, 0, u],
        [cos(a) * q * 0.7, sin(a) * q * 0.6, 0, u + 9],
        [cos(a) * q * 1.6, sin(a) * q, 0, u + r.range(16, 24)]
      ],
      r.range(0.5, 1),
      { bone: BONE.back, dry: 0.62, m: 7, loose: 0.6, seed: r() * 9 }
    )
  }
}
/** Four short legs, each one stroke, and where it ends the brush was slapped down: that makes the claws. */
function legs(g, r) {
  ;[
    [21, 1, 1.35],
    [21, -1, 1.35],
    [70, 1, 1.25],
    [70, -1, 1.25]
  ].forEach(([u, q, k], n) => {
    const bone = BONE.leg + n,
      p = (x, y, z) => [q * x * k, y * k, z * k],
      o = { bone, u, seed: n * 3.1 }
    flick(g, [p(1.3, 0.9, -0.6), p(2.7, -0.7, -1.5), p(3.4, -2.7, -1.2), p(3.1, -3.9, 0.9)], 2.2, {
      ...o,
      dry: 0.3,
      m: 9,
      shape: (v) => (1.1 - 0.62 * v) * smooth(-0.12, 0.12, v)
    })
    // two locks at the shoulder
    for (const e of [0, 1])
      flick(g, [p(2.5, 0.4 - e, -1.2), p(3.6, 0.6 - e, -3), p(3.4, 1.3 - e, -5.2 + e)], 1, { ...o, dry: 0.6, loose: 0.4, m: 5 })
    for (let c = 0; c < 4; c++) {
      const a = lerp(-0.85, 0.95, c / 3),
        x = 3.1 + sin(a) * 1.5
      flick(g, [p(3.1, -3.7, 0.7), p(x, -3.9, 1.6 + cos(a) * 0.8), p(x + sin(a) * 0.9, -5, 2.2 + cos(a) * 1.1)], 0.85, {
        ...o,
        dry: 0.15,
        m: 4,
        shape: (v) => 1 - v * 0.96
      })
    }
    flick(g, [p(3.05, -3.7, 0.5), p(2.9, -4.1, -0.7), p(2.7, -5, -1.3)], 0.75, { ...o, dry: 0.15, m: 4, shape: (v) => 1 - v * 0.96 })
    // and what flew off
    for (let c = 0; c < 6; c++) {
      const a = r() * TAU,
        d = r.range(1.2, 2.8),
        x = 3.1 + cos(a) * d,
        z = 1.4 + sin(a) * d,
        y = -4.3 + r.range(-0.9, 0.7)
      flick(g, [p(x, y, z), p(x + cos(a) * 0.35, y - 0.05, z + sin(a) * 0.35)], r.range(0.18, 0.42), {
        ...o,
        dry: 0,
        m: 3,
        shape: (v) => sin(clamp(v * 0.9 + 0.05) * PI) ** 0.5
      })
    }
  })
}

// ---- the head
/** The head is painted life-size and then made bigger by this. */
const SIZE = 1.5,
  EYE = [1.42, 1.66, 0.84],
  JAW = [0, -0.7, -0.6]
/** The middle of its open eye, as far from the end of the neck as it is in the world. */
export const GAZE = [EYE[0] + 0.3, EYE[1] + 0.08, EYE[2] + 0.36].map((v) => v * SIZE)
function skull(g) {
  solid(g, [
    [-3.4, 1.5, 1.6, -1.5],
    [-2.2, 1.9, 2.15, -1.5],
    [-0.9, 2.05, 2.5, -1.15],
    [0.2, 1.8, 2.35, -0.78],
    [1.1, 1.34, 1.35, -0.56],
    [2, 1.08, 0.74, -0.48],
    [3, 1.14, 0.7, -0.46],
    [3.9, 1.42, 1.02, -0.4],
    [4.7, 1.22, 1.08, -0.26],
    [5.2, 0.7, 0.8, -0.02],
    [5.35, 0.05, 0.42, 0.28]
  ])
  // the roof of the mouth, and the floor of it
  solid(
    g,
    [
      [-0.6, 0.3, -0.66, -0.95],
      [0.5, 1.02, -0.52, -0.76],
      [2, 0.86, -0.44, -0.6],
      [3.5, 0.96, -0.32, -0.5],
      [4.5, 0.2, -0.2, -0.32]
    ],
    { ink: RED, n: 8, tone: 0.5 }
  )
  solid(
    g,
    [
      [-1.4, 1.35, -0.8, -2],
      [0.3, 1.42, -0.76, -1.95],
      [1.8, 1.16, -0.64, -1.66],
      [3, 1.02, -0.56, -1.52],
      [3.8, 0.86, -0.5, -1.44],
      [4.25, 0.12, -0.7, -1.1]
    ],
    { bone: BONE.jaw, n: 12, tone: 0.93 }
  )
  solid(
    g,
    [
      [-0.8, 0.3, -0.62, -0.95],
      [0.5, 1.12, -0.6, -0.84],
      [2, 0.92, -0.5, -0.74],
      [3.4, 0.74, -0.42, -0.62],
      [3.9, 0.1, -0.5, -0.58]
    ],
    { bone: BONE.jaw, ink: RED, n: 8, tone: 0.35 }
  )
}
/** An open eye: a white almond, a ring of gold, a black slot, and the light in it. The other one was never finished: white, and a dot. */
function eye(g, q) {
  const bone = BONE.eye + (q > 0 ? 0 : 1),
    disc = (rx, ry, z, ink, tone, n = 16, x = 0, y = 0, lens = 0) => {
      const mid = g.put([x, y, z, 0], [0, 0, 1, 0], [bone, 0, 0, 0], [tone, 0, ink, 0]),
        P = []
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU,
          c = cos(a),
          s = sin(a)
        P.push(g.put([x + c * rx, y + s * ry * (1 - lens * c * c), z, 0], [0, 0, 1, 0], [bone, 1, 1, 0], [tone, 0, ink, 0]))
        if (i) q > 0 ? g.i.push(mid, P[i - 1], P[i]) : g.i.push(mid, P[i], P[i - 1])
      }
    }
  disc(1.16, 0.86, 0, INK, 1, 16, 0, 0, 0.35)
  disc(0.97, 0.68, 0.05, BLANK, 0, 16, 0, 0, 0.35)
  if (q > 0) {
    disc(0.6, 0.62, 0.1, GOLD, 0.1)
    disc(0.17, 0.54, 0.15, INK, 1, 10)
    disc(0.13, 0.13, 0.2, BLANK, 0, 8, -0.22, 0.25)
  } else disc(0.18, 0.18, 0.1, INK, 1, 9)
}
function head(g, r) {
  skull(g)
  for (const q of [1, -1]) {
    const p = (x, y, z) => [q * x, y, z],
      n = q > 0 ? 0 : 5
    eye(g, q)
    // horns: two strokes, and two twigs each
    flick(g, [p(0.75, 2.2, -0.7), p(1.35, 3.8, -1.7), p(2.15, 5, -3.6), p(1.95, 6.8, -6.1)], 0.92, {
      dry: 0.25,
      m: 10,
      shape: HORN,
      seed: 1 + n
    })
    flick(g, [p(1.6, 4.25, -2.3), p(2.6, 5.1, -2.2), p(3.1, 6.5, -2.9)], 0.58, { dry: 0.2, m: 6, shape: HORN, seed: 2 + n })
    flick(g, [p(2.1, 5.15, -3.9), p(3, 5.6, -4.9), p(3.2, 6.6, -6)], 0.44, { dry: 0.3, m: 5, shape: HORN, seed: 3 + n })
    // the brow, heavy, and lifted at its end like a flame
    flick(g, [p(0.42, 1.6, 1.75), p(1.15, 2.5, 1.2), p(1.95, 2.8, 0), p(2.8, 3.15, -1.5), p(2.9, 4.2, -2.8)], 1.1, {
      dry: 0.3,
      m: 10,
      seed: 4 + n
    })
    flick(g, [p(2, 2.05, -0.2), p(3, 2.05, -1.2), p(3.9, 2.6, -2.4)], 0.6, { dry: 0.4, m: 6, seed: 5.5 + n })
    // an ear
    flick(g, [p(1.9, 1.5, -1.5), p(3.3, 1.5, -2.2), p(4.6, 1, -3.2), p(5.2, 1.4, -4.4)], 1.05, {
      dry: 0.35,
      m: 7,
      loose: 0.15,
      seed: 5 + n
    })
    // the nose: a curl round each nostril, and the light on it
    flick(g, [p(1.36, -0.1, 3.5), p(1.68, 0.42, 3.9), p(1.42, 1.06, 4.05), p(0.76, 1.3, 4.3), p(0.32, 1.02, 4.85)], 0.46, {
      dry: 0.1,
      m: 9,
      seed: 6 + n
    })
    flick(g, [p(0.36, 0.56, 5.34), p(0.7, 0.78, 5.2), p(1.02, 0.6, 5), p(0.96, 0.28, 4.98), p(0.68, 0.2, 5.14)], 0.16, {
      ink: BLANK,
      dry: 0.05,
      m: 11,
      seed: 7 + n
    })
    // the lip, drawn back over the teeth and up into a smile
    flick(g, [p(1.42, -0.12, 4), p(1.24, -0.44, 2.8), p(1.36, -0.54, 1.3), p(1.95, -0.4, 0), p(2.35, 0.4, -1), p(2.3, 0.9, -1.4)], 0.46, {
      dry: 0.2,
      m: 11,
      shape: EVEN,
      seed: 8 + n
    })
    for (let k = 0; k < 6; k++) {
      const z = 0.85 + k * 0.52,
        long = k === 5 ? 1.35 : 0.45 + 0.1 * (k % 3)
      flick(
        g,
        [p(1.2 - 0.03 * Math.abs(k - 3), -0.36, z), p(1.18, -0.36 - long * 0.6, z + 0.03), p(1.06, -0.36 - long, z - 0.08)],
        k === 5 ? 0.46 : 0.36,
        {
          ink: BLANK,
          dry: 0,
          m: 3,
          shape: (v) => 1 - v * 0.98
        }
      )
    }
    for (let k = 0; k < 4; k++) {
      const z = 1.1 + k * 0.66,
        long = k === 3 ? 1.1 : 0.38
      flick(
        g,
        [p(1.02 - 0.03 * k, -0.64, z), p(1.02 - 0.03 * k, -0.64 + long * 0.6, z), p(0.95 - 0.03 * k, -0.64 + long, z - 0.06)],
        k === 3 ? 0.42 : 0.34,
        {
          bone: BONE.jaw,
          ink: BLANK,
          dry: 0,
          m: 3,
          shape: (v) => 1 - v * 0.98
        }
      )
    }
    // light left between the strokes: under the brow, along the muzzle, round the cheek
    flick(g, [p(0.8, 0.98, 1.85), p(1.02, 0.5, 2.5), p(1.08, 0.42, 3.2)], 0.17, { ink: BLANK, dry: 0.5, m: 5, seed: 9 + n })
    flick(g, [p(2.08, 1.15, -0.7), p(2.2, 0.2, -0.8), p(2.02, -0.5, -0.1), p(1.8, -0.36, 0.6)], 0.22, {
      ink: BLANK,
      dry: 0.45,
      m: 7,
      seed: 10 + n
    })
    flick(g, [p(1.4, 0.36, 1.1), p(1.28, 0.16, 1.9), p(1.28, 0.12, 2.8)], 0.14, { ink: BLANK, dry: 0.6, m: 5, seed: 11 + n })
    // whiskers, thrown from the wrist
    flick(g, [p(1.3, 0.2, 4.2), p(2.8, 1.1, 4.9), p(4.4, 1, 3), p(5, 0.2, 0), p(4.7, 0.8, -4), p(5.6, 2.4, -8), p(6.8, 2, -11.4)], 0.36, {
      dry: 0.2,
      m: 26,
      loose: 1,
      shape: (v) => 1 - 0.8 * v,
      seed: 12 + n
    })
    // the mane, in locks that leave paper between them: two long ones at the nape, a fan behind the cheek
    for (const [y, x, out, up, long, w] of [
      [2.1, 0.7, 0.1, 0.34, 8.6, 1.15],
      [1.7, 1.3, 0.34, 0.24, 7.4, 1.05],
      [0.7, 1.75, 0.5, 0.06, 6.2, 0.95],
      [-0.2, 1.8, 0.52, -0.16, 5.4, 0.9],
      [-1, 1.55, 0.44, -0.4, 4.8, 0.85],
      [-1.6, 1, 0.26, -0.62, 4.2, 0.8]
    ]) {
      const l = long * r.range(0.88, 1.12),
        e = r.range(-0.35, 0.35)
      flick(
        g,
        [
          p(x * 0.8, y * 0.85, -1.3),
          p(x + out * l * 0.42, y + up * l * 0.5 - 0.3, -2.1 - l * 0.3),
          p(x + out * l * 0.8, y + up * l * 0.72 + e, -2.4 - l * 0.68),
          p(x + out * l * 0.86, y + up * l + 1.1 + e, -2.6 - l)
        ],
        w * 1.15,
        { dry: 0.45, loose: 0.55, m: 8, shape: TIP, seed: r() * 9 }
      )
    }
    // the beard hangs from the jaw
    for (let k = 0; k < 4; k++) {
      const z = 2.1 - k * 0.85,
        long = lerp(1.9, 3.4, k / 3) * r.range(0.9, 1.1)
      flick(
        g,
        [
          p(0.86 + 0.12 * k, -1.4, z),
          p(1.1 + 0.2 * k, -1.9 - long * 0.45, z - long * 0.3),
          p(0.9 + 0.3 * k, -1.8 - long * 0.75, z - long * 0.95)
        ],
        0.7,
        {
          bone: BONE.jaw,
          dry: 0.4,
          loose: 0.4,
          m: 6,
          shape: TIP,
          seed: r() * 9
        }
      )
    }
  }
  // the tip of the nose in one broad touch, and the light on it
  flick(
    g,
    [
      [-1.05, 0.55, 4.86],
      [-0.6, 0.86, 5.1],
      [0, 0.94, 5.22],
      [0.6, 0.86, 5.1],
      [1.05, 0.55, 4.86]
    ],
    0.62,
    { dry: 0.05, m: 12, shape: EVEN, seed: 2.2 }
  )
  flick(
    g,
    [
      [-0.8, -0.06, 5.02],
      [0, 0.02, 5.36],
      [0.8, -0.06, 5.02]
    ],
    0.66,
    { dry: 0.05, m: 8, seed: 4.1 }
  )
  flick(
    g,
    [
      [-0.3, 1.2, 4.9],
      [0, 1.26, 4.96],
      [0.26, 1.19, 4.9]
    ],
    0.13,
    { ink: BLANK, dry: 0.3, m: 5, seed: 3.3 }
  )
  // a crest between the horns
  for (const [x, l] of [
    [0, 4.4],
    [0.4, 3.4],
    [-0.4, 3.6]
  ])
    flick(
      g,
      [
        [x * 0.6, 2.3, -0.2],
        [x, 3.5, -1.2],
        [x * 1.6, 4.2, -1.4 - l * 0.6],
        [x * 1.8, 4 + r.range(0, 1.2), -1.6 - l]
      ],
      0.85,
      { dry: 0.45, loose: 0.45, m: 7, shape: TIP, seed: r() * 9 }
    )
  for (const z of [2.2, 2.7, 3.2])
    flick(
      g,
      [
        [0.66, 0.46, z - 0.05],
        [0.3, 0.78, z + 0.08],
        [-0.3, 0.78, z + 0.08],
        [-0.66, 0.46, z - 0.05]
      ],
      0.13,
      { ink: BLANK, dry: 0.45, m: 6, seed: z }
    )
  for (const e of [-0.32, 0.02, 0.34])
    flick(
      g,
      [
        [e, -1.3, 3.75],
        [e * 1.6, -2.5, 3.5],
        [e * 2.6, -3.9 + 0.4 * r(), 2.4]
      ],
      0.62,
      { bone: BONE.jaw, dry: 0.4, loose: 0.5, m: 6, shape: TIP, seed: 3 + e }
    )
  // the tongue
  flick(
    g,
    [
      [0, -0.85, 0.4],
      [0, -0.45, 2],
      [0.1, -0.35, 3.4],
      [0.3, 0.15, 4.6],
      [0.2, 0.95, 5]
    ],
    0.86,
    {
      bone: BONE.jaw,
      ink: RED,
      tone: 0.2,
      dry: 0.05,
      loose: 0.25,
      m: 9,
      shape: (v) => 0.9 - 0.75 * v ** 2
    }
  )
}
/** Ink that flies off where the stroke turns fast, and rains out of it: where on the body each drop comes from, and how big it is. */
function drops(g, r) {
  for (let k = 0; k < 70; k++) {
    const u = 6 + 120 * r() ** 1.3,
      s = r() < 0.2 ? r.range(0.3, 0.55) : r.range(0.1, 0.26),
      at = [r.range(-1, 1), r.range(-1, 0.6), 0, u],
      seed = r()
    const v = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ].map(([x, y]) => g.put(at, [x, y, 0, s], [BONE.drop, x, y * 0.5 + 0.5, seed], [1, 0, INK, 0]))
    g.i.push(v[0], v[1], v[2], v[0], v[2], v[3])
  }
}
/** What is left of it in the end: a red print in the raked garden, with the dragon curled up in it, white. It lies still, in places of the world. */
function print(g) {
  const R = 9.4,
    { x: X, y: Y, z: Z } = SEAL,
    put = (x, z, up, side, v, ink, seed = 0) =>
      g.put([X + x, Y + up, Z + z, 0], [0, 1, 0, 0], [BONE.seal, side, v, seed], [0.2, 0.1, ink, 0]),
    /** A flat stroke through points [x, z, width]. */
    lay = (P, ink, up, m = 10) => {
      let l = -1,
        r = -1
      for (let i = 0; i <= m; i++) {
        const [x, z, w] = curve(P, i / m),
          a = curve(P, max(0, i / m - 0.03)),
          b = curve(P, min(1, i / m + 0.03)),
          k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = (-(b[1] - a[1]) / k) * (w / 2),
          nz = ((b[0] - a[0]) / k) * (w / 2),
          L = put(x + nx, z + nz, up, -1, i / m, ink),
          Q = put(x - nx, z - nz, up, 1, i / m, ink)
        if (i) g.strip(l, r, L, Q)
        l = L
        r = Q
      }
    }
  // the field
  const c = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([x, z]) => put(x * R, z * R, 0.1, x, z, RED, 9))
  g.i.push(c[0], c[2], c[1], c[0], c[3], c[2])
  for (const [x0, z0, x1, z1] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1]
  ])
    lay(
      [
        [x0 * 8.5, z0 * 8.5, 0.36],
        [((x0 + x1) / 2) * 8.5, ((z0 + z1) / 2) * 8.5, 0.3],
        [x1 * 8.5, z1 * 8.5, 0.36]
      ],
      BLANK,
      0.13,
      3
    )
  // the dragon, tail inmost
  const turn = (u) => {
    const a = 0.5 + u * 1.62 * TAU,
      r = 1.1 + 5.4 * u ** 0.85
    return [cos(a) * r, sin(a) * r, 0.25 + 2.1 * smooth(0, 0.7, u)]
  }
  lay(
    [...Array(23).keys()].map((i) => turn(i / 22)),
    BLANK,
    0.13,
    64
  )
  for (let k = 3; k < 34; k++) {
    const u = k / 36,
      [x, z, w] = turn(u),
      [x1, z1] = turn(u + 0.012),
      l = Math.hypot(x1 - x, z1 - z) || 1,
      nx = -(z1 - z) / l,
      nz = (x1 - x) / l
    lay(
      [
        [x + nx * w * 0.1, z + nz * w * 0.1, 0.2],
        [x - nx * w * 0.5, z - nz * w * 0.5, 0.26]
      ],
      RED,
      0.15,
      1
    )
    lay(
      [
        [x - nx * w * 0.45, z - nz * w * 0.45, 0.5],
        [x - nx * (w * 0.5 + 0.75) - (x1 - x) * 3, z - nz * (w * 0.5 + 0.75) - (z1 - z) * 3, 0.06]
      ],
      BLANK,
      0.13,
      2
    )
  }
  // its head, at the end of the neck and turned inwards
  {
    const [x, z] = turn(1),
      [x0, z0] = turn(0.97),
      l = Math.hypot(x - x0, z - z0),
      t = [(x - x0) / l, (z - z0) / l],
      h = (a, b, w) => [x + t[0] * a + t[1] * b, z + t[1] * a - t[0] * b, w]
    lay([h(-1, 0, 2.6), h(0.6, 0.1, 2.9), h(2.2, 0.3, 1.8), h(3.3, 0.1, 1.5)], BLANK, 0.14, 8)
    for (const P of [
      [h(0, -1, 0.7), h(-1.8, -2.2, 0.5), h(-3.6, -2.2, 0.08)],
      [h(-1, -1.6, 0.4), h(-1.6, -2.9, 0.06)],
      [h(-0.6, 1.1, 0.8), h(-2.2, 2, 0.6), h(-3.6, 1.7, 0.08)],
      [h(3.2, -0.5, 0.26), h(4.4, -1.7, 0.2), h(3.4, -2.8, 0.05)]
    ])
      lay(P, BLANK, 0.13, 6)
    lay([h(0.9, -0.55, 1.1), h(1.7, -0.45, 0.9)], RED, 0.16, 2)
    lay([h(1.05, -0.52, 0.62), h(1.5, -0.47, 0.5)], GOLD, 0.18, 2)
    lay([h(1.6, 0.9, 0.22), h(3.4, 0.5, 0.2)], RED, 0.16, 2)
  }
}
/** All of it, as plain arrays (the worker draws, the page only shows). */
export function mesh() {
  const g = new Pile(),
    r = rng('one breath')
  body(g)
  crest(g, r)
  tail(g, r)
  legs(g, r)
  head(g, r)
  drops(g, r)
  print(g)
  return { a: new Float32Array(g.a), b: new Float32Array(g.b), c: new Float32Array(g.c), d: new Float32Array(g.d), i: new Uint16Array(g.i) }
}

// ---- where every point of it is, and what the brush left there
const float = (v) => v.toFixed(3)
/**
 * The numbers it is moved by, four to a row:
 *   0  metres of way at the nose; the place on its way where the stroke begins; how far it sways; how far its legs have run
 *   1  how many metres of it the ink has filled, from the tail on; asleep (1) or not (0); how dry it has become; breath, 0 to 1
 *   2  x y z: how far the head is drawn away from the way; and over how many metres of neck
 *   3  which way the head looks, as a quaternion
 *   4  how far its jaw is open; the gold eye; the other eye; fright
 *   5  what it winds round: x z, and how tight; how wet it is
 *   6  x y z: the end of the neck
 *   7  has the seal been put to the paper (1) or not (0)
 */
export const BEAST = /* glsl */ `
uniform sampler2D uWay;
uniform vec4 uBeast[8];
uniform float uWays; // how many metres of way there are
`
/** Half of how broad and how thick it is where it is pressed flat, in metres: a road, and a kerb nobody trips over. */
export const FLAT = [7.7, 1.15]
/** Rows of the picture of the way: 1024 metres to a row, the places in one half, the backs in the other. */
export const WIDE = 1024
export const VS = /* glsl */ `
in vec4 aA, aB, aC, aD;
out vec4 vA, vB;
out vec3 vW;
flat out ivec2 vK;
${BEAST} vec4 way(int i, int half_) {
  i = clamp(i, 0, int(uWays) - 1);
  return texelFetch(uWay, ivec2(i & ${WIDE - 1}, (i >> 10) * 2 + half_), 0);
}
/** The way, s metres along: the middle of the stroke, its own left, up and ahead, how flat it is pressed, how sharply it turns. */ void along(float s, out vec3 o, out mat3 m, out vec2 q) {
  s = clamp(s, 1., uWays - 3.);
  int i = int(s);
  float f = s - float(i);
  vec4 a = way(i - 1, 0), b = way(i, 0), c = way(i + 1, 0), d = way(i + 2, 0), u = mix(way(i, 1), way(i + 1, 1), f), p = mix(b, c, f);
  vec3 z = normalize(mix(c.xyz - a.xyz, d.xyz - b.xyz, f)), x = normalize(cross(u.xyz, z));
  o = p.xyz;
  m = mat3(x, cross(z, x), z);
  q = vec2(p.w, u.w);
}
/** The same for the place u metres behind the nose, with everything that is only life: it sways, the head is held where it wants to look from, and what it winds round it holds tight. */ float place(float u, out vec3 o, out mat3 m, out vec2 q) {
  float s = uBeast[0].x - u;
  along(max(s, uBeast[0].y), o, m, q);
  float loose = (1. - q.x) * smoothstep(-4., 30., u) * uBeast[0].z;
  o += m[0] * sin(s * .15 + uTime * 2.3) * loose + m[1] * cos(s * .12 + uTime * 1.9) * loose * .7;
  o += uBeast[2].xyz * pow(smoothstep(uBeast[2].w, 0., u), 1.4);
  if (uBeast[5].z > 0.) {
    vec2 e = o.xz - uBeast[5].xy;
    o.xz = uBeast[5].xy + e * (1. - uBeast[5].z * smoothstep(24., 17., length(e)));
  }
  return s;
}
vec3 bend(vec3 p, vec3 at, float a) { // about the axis from left to right through at
  p -= at;
  float c = cos(a), s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + at;
}
void main() {
  int bone = int(aC.x + .5);
  float u = aA.w, hw = aB.w, s, press = 1.;
  vec3 o, p, n = aB.xyz;
  mat3 m;
  vec2 q;
  vK = ivec2(bone, int(aD.z + .5));
  vA = vec4(aC.y, aC.z, aC.w, u); // across, along, its seed (of the skin: how flat it is), metres
  vB = vec4(aD.x, aD.y, 0., 1.);
  bool ribbon = hw > 0. && bone > 0 && bone < ${BONE.drop};
  if (bone < 2) {
    s = place(u, o, m, q);
    float gone = smoothstep(uBeast[0].y - 3., uBeast[0].y + 9., s); // where the stroke begins it is thin
    press = (1. + (.07 * sin(s * .21) + .05 * sin(s * .53 + 1.) + .16 * q.y) * (1. - q.x)) * (1. + uBeast[1].w * smoothstep(150., 20., u)) * gone;
    if (bone == 0) {
      vec2 r = mix(vec2(hw), vec2(${FLAT[0]}, ${FLAT[1]}), q.x) * press, e = aA.xy;
      if (q.x > 0.) e = mix(e, sign(e) * pow(abs(e), vec2(.55)), q.x); // pressed flat, it has a top one can drive on
      p = o + m * vec3(e * r, 0.);
      n = normalize(m * vec3(e / r, 0.));
      hw = 0.;
      vA.z = q.x;
#ifdef NIGHT
      vB.x = clamp(dot(n, normalize(uMoon.xyz + vec3(0., .5, 0.))), 0., 1.); // how much of the moon it sees
#endif
    } else {
      p = o + m * vec3(aA.xy * press * vec2(1. + 1.5 * q.x, 1. - .8 * q.x), 0.);
      n = normalize(m * (vec3(n.xy, 0.) - vec3(0., 0., .9)));
      hw *= gone * (1. - .7 * q.x);
    }
    vA.w = s;
    vB.y += .5 * q.y;
    vB.z = u;
  } else if (bone >= ${BONE.leg} && bone < ${BONE.eye}) {
    s = place(u, o, m, q);
    float k = float(bone - ${BONE.leg}), run = uBeast[0].w + k * 2.4 + (k > 1.5 ? 1. : 0.), far = clamp(-(aA.y - 1.) / 5., 0., 1.);
    vec3 hip = vec3(aA.x > 0. ? 1.6 : -1.6, .4, -.6);
    float a = sin(run) * .55 + .12;
    p = bend(aA.xyz, hip, a);
    p = bend(p, hip + vec3(0., -2.2, -.6), (cos(run) * .5 - .25) * smoothstep(.35, .6, far));
    n = bend(n, vec3(0.), a);
    float gone = smoothstep(uBeast[0].y, uBeast[0].y + 6., s) * (1. - q.x);
    p = o + m * (p * gone);
    n = m * n;
    hw *= gone;
    vA.w = s;
    vB.z = u;
  } else if (bone < ${BONE.drop}) { // the head
    p = aA.xyz;
    if (bone == ${BONE.jaw}) {
      p = bend(p, vec3(${JAW.map(float).join(', ')}), uBeast[4].x);
      n = bend(n, vec3(0.), uBeast[4].x);
    } else if (bone >= ${BONE.eye}) {
      float side = bone == ${BONE.eye} ? 1. : -1., open = bone == ${BONE.eye} ? uBeast[4].y : uBeast[4].z;
      vec3 out_ = normalize(vec3(side * .66, .16, .74)), l = normalize(cross(vec3(0., 1., 0.), out_)), t = cross(out_, l);
      vec3 e = aA.xyz;
      e.y = e.y * max(open, .07) - .22 * (1. - open) * (1. - e.x * e.x); // shut, it is a line that sags
      if (open < .25 && int(aD.z + .5) != ${INK}) e *= 0.;
      p = vec3(side * ${float(EYE[0])}, ${float(EYE[1])}, ${float(EYE[2])}) + l * e.x + t * e.y + out_ * (e.z + .3);
      n = out_;
    } else if (aD.w > .4 && uBeast[4].w > 0.) { // fright: every hair on end
      p = mix(p, p * vec3(1.45, 1.35, .55) + vec3(0., 1.4, 0.) * aC.z, uBeast[4].w * aC.z);
    }
    vec4 h = uBeast[3];
    p = uBeast[6].xyz + qrot(h, p) * ${float(SIZE)};
    hw *= ${float(SIZE)};
    n = qrot(h, n);
    vA.w = aA.z * 1.7 + aC.w * 5.;
  } else if (bone == ${BONE.seal}) {
    p = uBeast[7].x > .5 ? aA.xyz : vec3(0., -950., 0.);
    vA.w = aC.z;
  } else { // a drop: thrown off sideways when the head went by, and falling ever since
    float speed = 45., late = u / speed + aC.w * .6;
    s = place(u, o, m, q);
    vec3 v = (m[0] * aA.x + m[1] * (aA.y + .3)) * (2. + 9. * q.y) + m[2] * 6.;
    p = o + (m[0] * aA.x + m[1] * aA.y) * 2.4 + v * late - vec3(0., 7. * late * late, 0.);
    hw *= smoothstep(.05, .5, q.y + uBeast[5].w * .25) * step(uBeast[0].y + 2., s) * (1. - q.x) * (1. - uBeast[1].y);
    vB.x = 1.;
  }
  if (aD.w > 0. && bone < ${BONE.eye}) { // hair trails, and the end of it most
    float w = aD.w * aC.z * aC.z;
    p += vec3(sin(uTime * 4.1 + aC.z * 5. + aC.w * 3.), .7 * cos(uTime * 3.3 + aC.z * 4. + aC.w * 5.), cos(uTime * 3.7 + aC.z * 5. + aC.w)) * w * .55;
  }
  vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1), dot1 = far * 2. / (projectionMatrix[1][1] * uRes.y); // how big one dot of the page is there
  if (bone == ${BONE.drop}) v.xy += aB.xy * hw * vec2(1., 1.25);
  else if (ribbon) {
    vec3 t = mat3(viewMatrix) * n, w = normalize(cross(t, v.xyz) + 1e-5);
    float h = max(hw, .7 * uPx * dot1 * step(.002, hw)); // a flick is never thinner than the pen
    v.xyz += w * aC.y * h;
    v.xyz *= 1. - (.10 + hw * .5) / max(far, 1.); // it lies on whatever it was drawn on
    vB.w = h / dot1;
  } else vB.w = clamp(dot(normalize(mat3(viewMatrix) * n), normalize(-v.xyz)), 0., 1.);
  vW = p;
  gl_Position = projectionMatrix * v;
}
`
export const FS = /* glsl */ `
in vec4 vA, vB;
in vec3 vW;
flat in ivec2 vK;
out vec4 o;
uniform vec3 uAcc[8];
${BEAST} void main() {
  int bone = vK.x, ink = vK.y;
  float side = vA.x, len = vA.y, s = vA.w, tone = vB.x, dry = vB.y, u = vB.z;
  if (bone == ${BONE.skin} && !gl_FrontFacing) discard; // where the brush was too dry one sees through it, not into it
  if ((bone != ${BONE.skin} || vA.z < .5) && torn(vW)) discard; // (nobody tears a hole into the road under a car)
  float rl = drawnAt(vW.xz), fade = smoothstep(uFog.x, uFog.y * 1.5, distance(vW, cameraPosition));
  if (rl < .05) discard;
  // the ink climbs up the stroke from the tail
  float full = mix(1., smoothstep(uBeast[1].x + 7., uBeast[1].x - 7., ${float(LONG)} - u), uBeast[1].y), spent = smoothstep(${float(LONG * 0.36)}, ${float(LONG)}, u), wet = uBeast[5].w * smoothstep(70., 10., u) * full;
  dry += uBeast[1].z * (.35 + .65 * spent);
  float a = tone;
  if (bone == ${BONE.skin}) {
    float b = abs(side);
    vec4 hair = texture(uNoise, vec2(s * .0061, side * .42 + .11)), fine = texture(uNoise, vec2(s * .021, side * 1.3 + .37));
    float seam = smoothstep(.72, .96, b), line = mix(hair.b * .62 + fine.b * .38, .5, seam);
    hair.r = mix(hair.r, .5, seam);
    dry += pow(spent, 1.25) * .95 + .22 * (1. - full);
    if (line < dry * 1.04 - .10 - .25 * smoothstep(.9, .2, b) * (1. - spent)) discard; // hairs that had run out
    if (vA.z < .98) { // where it lies flat none of this shows, and there it fills the picture
      // One edge of the brush was loaded, the other nearly dry; and the wrist rocked, once every two metres. That is all there is to its skin.
      float blot = mix(texture(uNoise, vec2(s * .031, side * .35)).r, .5, seam), rock = fract(s / 3.1 + .10 * sin(s * .37) + .55 * b + .10 * (blot - .5)), ring = smoothstep(0., .14, rock) * pow(1. - rock, 1.6);
      a = mix(1., .09, smoothstep(.36, .80, b + (line - .5) * .50));
      a += (ring * (.7 + .6 * hair.r) - .20) * .78 * smoothstep(.34, .60, b);
      a += .30 * smoothstep(.55, .80, line) * smoothstep(.40, .60, b) * (1. - seam); // a few hairs of the brush reached down there
      a = max(a, (1. - smoothstep(.10, .30, vB.w)) * .80 * smoothstep(.2, .5, b)); // a wet edge
      a -= .34 * spent * (.4 + line);
      a *= .93 + .12 * hair.r;
      // light on wet ink
      float shine = smoothstep(.74, .88, texture(uNoise, vec2(s * .013 + .4, side * 1.9 + .2)).b) * smoothstep(.17, .07, abs(b - .16)) * wet;
      a *= 1. - .85 * shine;
      // asleep it is a mountain: thin old ink, and moss
      float hill = .20 + .34 * smoothstep(.8, .1, b) * (.5 + hair.r) + .22 * ring * smoothstep(.2, .6, b);
      a = mix(min(hill, .75), clamp(a, 0., 1.), full);
#ifdef SNOW
      a = mix(a, .04, smoothstep(.36, .20, b + (hair.r - .5) * .22) * uSnow.x * (1. - full)); // it has been lying there for a while: getting up is getting out from under the snow
#endif
    }
    if (vA.z > .02) { // pressed flat it is a road: scales that overlap like tiles, each a turn of the brush, and dry streaks the way it lies
      float x = sign(side) * pow(abs(sin(side * 3.14159)), .55) * 7.7, in1 = 9.;
      for (int k = 0; k < 3; k++) {
        float j = floor(s / 1.5) + float(k), half_ = .5 * mod(j, 2.);
        vec2 c = vec2((floor(x / 3. - half_) + .5 + half_) * 3., j * 1.5 - .2);
        in1 = 1.75 - distance(vec2(x, s), c);
        if (in1 > 0.) break;
      }
      float rim = smoothstep(.26, .04, in1), streak = smoothstep(.62, .80, texture(uNoise, vec2(s * .011, x * .21)).b);
      a = mix(a, .98 - .70 * rim * (.30 + .9 * hair.r) - .16 * smoothstep(.3, 1.6, in1) - .50 * streak * (.3 + .7 * fine.b), vA.z);
    }
#ifdef NIGHT
    a *= 1. - .72 * smoothstep(.45, .95, tone + (line - .5) * .4) * uDark.x * (1. - vA.z * .6);
#endif
  } else if (bone == ${BONE.drop}) {
    vec2 q = vec2(side, len * 2. - 1.);
    if (dot(q, q) > 1.) discard;
  } else if (bone == ${BONE.seal}) { // pressed on by hand: thin where there was little paste, and a frayed edge
    float worn = texture(uNoise, vW.xz * .13).g * .5 + texture(uNoise, vW.xz * .037).r * .5, rim = 1. - max(abs(side), ink == ${RED} && vA.z > 8. ? abs(len) : 0.);
    if (rim < (worn - .35) * (vA.z > 8. ? .035 : .3)) discard;
    if (ink == ${RED} && worn > .87) ink = ${BLANK};
    tone = .15 + .5 * smoothstep(.45, .2, worn);
  } else if (vB.w > 1. || bone < ${BONE.eye}) {
    vec4 hair = texture(uNoise, vec2(len * .16 + vA.z * .37, side * .16 * smoothstep(1., .8, len * step(vB.w, 1.)) + vA.z * .61)), fine = texture(uNoise, vec2(len * .6 + vA.z, side * .5 + .3));
    bool stroke = !(vB.w <= 1.);
    if (stroke) {
      float edge = abs(side) + (hair.b - .5) * (.30 + .5 * dry), soft = 1.2 / max(vB.w, 1.);
      a *= 1. - smoothstep(1. - soft, 1. + soft * .4, edge);
      float gap = hair.b * .6 + fine.b * .4 - dry * smoothstep(.15, 1., len) * 1.05 + .06;
      if (a < .3 || gap < 0.) discard;
      a = tone * (.92 + .1 * fine.g);
      if (ink == ${INK}) a *= (.86 + .2 * hair.b) * (1. - .8 * smoothstep(.60, .86, edge) * smoothstep(.25, .55, fine.b)); // the hairs at the side carry less: it keeps one stroke from running into the next
    } else {
      a = tone * (.80 + .26 * hair.b);
      a = mix(a, .55 * tone, smoothstep(.35, .95, vB.w) * smoothstep(.45, .8, hair.r) * .8);
      a = max(a, (1. - smoothstep(.15, .5, vB.w)) * .95 * step(.5, tone));
    }
    if (bone < 2) a *= mix(.45, 1., full);
  }
  if (bone >= 2 && bone < ${BONE.drop}) a *= mix(.5, 1., smoothstep(.75, 1., uBeast[1].x / ${float(LONG)} + (1. - uBeast[1].y)));
  vec3 c = vec3(1.);
  if (ink == ${RED}) {
    c = mix(uAcc[1], uAcc[1] * vec3(.72, .55, .6), tone);
    a = bone < ${BONE.eye} && vB.w <= 1. ? .85 * smoothstep(.75, .1, len) : .10 * tone; // far back in the throat it is dark
  } else if (ink == ${GOLD}) {
    c = mix(vec3(1., .78, .16), uAcc[3], length(vec2(side)) * .8);
    a = 0.;
  } else if (ink == ${BLANK}) a = 0.;
  a *= 1. - fade * mix(.18, .62, uBeast[1].y * (1. - full)); // awake it stays black, however far off
  o = vec4(mix(vec3(1.), c, rl), clamp(a, 0., 1.) * rl);
}
`
