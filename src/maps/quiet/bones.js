// What is left of one of them. The road goes in at its tail and comes out of its mouth.
import { clamp, lerp, TAU } from '../../core/math.js'
import { mirrored } from './mirror.js'
import { M, road } from './road.js'
import { casts, FINE, PEN } from './rock.js'

const norm = (v) => {
    const l = Math.hypot(...v) || 1
    return v.map((c) => c / l)
  },
  cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
/** Of a bar that goes from p to q: along it, across it (as near to the direction `side` as can be), and through it. */
export const frameOf = (p, q, side) => {
  const t = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]),
    v = norm(cross(t, side))
  return { t, u: cross(v, t), v }
}
/** A bone through points [x, y, z]: an oval bar, a wide and b thick at every point (numbers or lists), a measured along the direction `side`. seg: how many flat sides. */
export function bone(g, pts, a, b, side, color, seg = 8) {
  const n = pts.length,
    at = (r, i) => (Array.isArray(r) ? r[i] : r),
    P = [],
    N = []
  for (let i = 0; i < n; i++) {
    const { u, v } = frameOf(pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)], side)
    for (let j = 0; j <= seg; j++) {
      const f = (j / seg) * TAU,
        c = Math.cos(f),
        s = Math.sin(f),
        A = at(a, i),
        B = at(b, i),
        k = (m, l) => u.map((w, d) => pts[i][d] + w * c * m + v[d] * s * l),
        x = g.xf(k(A, B)),
        y = g.xf(k(A + B * 0.02, B + A * 0.02))
      P.push(x)
      N.push(norm([y[0] - x[0], y[1] - x[1], y[2] - x[2]]))
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < seg; j++) {
      const k = i * (seg + 1) + j,
        q = [k, k + seg + 1, k + seg + 2, k + 1]
      g.piece(
        q.map((m) => P[m]),
        [0, 1, 2, 0, 2, 3],
        q.map((m) => N[m]),
        color
      )
    }
  for (const i of [0, n - 1]) {
    const ring = P.slice(i * (seg + 1), i * (seg + 1) + seg),
      I = []
    if (!i) ring.reverse()
    for (let k = 1; k < seg - 1; k++) I.push(0, k + 1, k)
    const [p, q, r] = ring,
      nn = norm(cross([r[0] - p[0], r[1] - p[1], r[2] - p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]]))
    g.piece(ring, I, nn, color)
  }
}

/** Half a rib, seen from the front: out from the back, round, and down into the sand. */
const RIB = [
  [0.6, 26.2],
  [5.6, 26.6],
  [10.9, 24.7],
  [15.4, 20.6],
  [18.5, 14.9],
  [19.9, 8.6],
  [19.7, 2.6],
  [18.6, -2.6]
]
const COUNT = 11
/** The frame of rib i of COUNT: where it stands, how large it is. */
const ribAt = (i) => {
  const t = i / (COUNT - 1),
    p = road.at(lerp(M.bones - 8, M.leap - 27, t), 0, {})
  return { ...p, t, k: 0.7 + 0.32 * Math.sin(Math.PI * clamp(0.1 + t * 0.8)) }
}
export function bones(w) {
  const g = w.s
  for (let i = 0; i < COUNT; i++) {
    const { x, y, z, yaw, k } = ribAt(i)
    g.at(x, y, z, yaw, () => {
      for (const q of [1, -1]) {
        const wide = Math.max(0.93, k),
          pts = RIB.map(([a, b], j) => [q * a * wide, b * k, 4.4 * (j / 7) ** 1.7])
        w.s.at(0, 0, 0, 0, () =>
          bone(g, pts, [1.5, 1.75, 1.8, 1.7, 1.5, 1.25, 1, 0.8], [0.9, 1.05, 1.05, 1, 0.9, 0.75, 0.65, 0.55], [0, 0, 1], 'bone', 8)
        )
        casts(g, pts, 1)
        const foot = g.xf([q * 19.7 * wide, 0, 3.6])
        w.wall({ x: foot[0], z: foot[2], w: 2.6, d: 2.8, yaw, y0: foot[1] - 4, y1: foot[1] + 11 })
      }
    })
  }
  // the back, from the tail to the neck
  for (let i = 0; i < COUNT * 2 + 7; i++) {
    const a = i / 2 - 2.6,
      j = Math.min(COUNT - 2, Math.max(0, Math.floor(a))),
      p = ribAt(j),
      q = ribAt(j + 1),
      f = a - j,
      k = lerp(p.k, q.k, f),
      small = clamp(1 + Math.min(0, a) * 0.24)
    if (a > COUNT - 0.6) break
    const at = [lerp(p.x, q.x, f), lerp(p.y + 26.2 * p.k, q.y + 26.2 * q.k, f) - (a < 0 ? a * a * 1.1 : 0), lerp(p.z, q.z, f)]
    g.at({ x: at[0], y: at[1], z: at[2], yaw: p.yaw, pitch: a < 0 ? 0.16 * a : 0 }, () => vertebra(g, k * small))
  }
  skull(w)
}
/** A block with a waist, a tall fin leaning toward the tail, and a wing on either side. */
function vertebra(g, k) {
  bone(
    g,
    [-2.7, -2.3, -0.8, 0.8, 2.3, 2.7].map((z) => [0, 0.2, z * k]),
    [2, 2.4, 1.9, 1.9, 2.4, 2].map((v) => v * k),
    [2, 2.4, 1.9, 1.9, 2.4, 2].map((v) => v * k),
    [1, 0, 0],
    'bone',
    8
  )
  const fin = (P, d) => {
    for (const o of [1, -1]) {
      const Q = P.map((p) => p.map((v, i) => v + d[i] * o))
      g.face(o > 0 ? Q : [...Q].reverse(), 'bone', { shard: 99 })
    }
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length],
        m = (p, o) => p.map((v, j) => v + d[j] * o)
      g.quad(m(b, 1), m(b, -1), m(a, -1), m(a, 1), 'bone', { shard: 99 })
    })
    g.path(P, { ...PEN, closed: true })
  }
  fin(
    [
      [0, 1.8, -1.7],
      [0, 7.4, -3.4],
      [0, 7.8, -1.5],
      [0, 1.8, 1.6]
    ].map((p) => p.map((v) => v * k)),
    [0.42 * k, 0, 0]
  )
  for (const q of [1, -1])
    fin(
      [
        [q * 1.6, 0.5, 1.4],
        [q * 6.2, 1.5, 0.5],
        [q * 6.2, 1.5, -1],
        [q * 1.6, 0.5, -1.4]
      ].map((p) => p.map((v) => v * k)),
      [0, -0.3 * k * q, 0]
    )
}

/** The mouth is open as wide as it goes: the upper jaw is a roof over the road, the two halves of the lower one lie to the left and to the right of it, and in front of them is the lake. */
function skull(w) {
  const p = road.at(M.leap - 24, 0, {}),
    y = road.at(M.leap - 24, 0, {}).y
  mirrored(w, (g) =>
    g.at(p.x, y, p.z, p.yaw, () => {
      const limb = (o, fn) => g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'skull', detail: 0, ...o }, fn)
      // the back of the head
      limb({}, () => {
        bone(
          g,
          [
            [0, 25.4, -6],
            [0, 26.4, -3.4],
            [0, 26.6, 1],
            [0, 25.6, 6],
            [0, 25.4, 9.6]
          ],
          [4.5, 9.4, 12.4, 11, 7.4],
          [3, 6.2, 7.6, 6.4, 3.6],
          [0, 1, 0],
          'bone',
          10
        )
        // the roof: long, narrow, bent a little upward at the end
        bone(
          g,
          [
            [0, 25.8, 6],
            [0, 26.6, 14],
            [0, 28.6, 24],
            [0, 31.6, 35],
            [0, 35, 45],
            [0, 37.6, 52]
          ],
          [8.6, 6.6, 4.9, 3.5, 2.3, 0.9],
          [2.8, 2.1, 1.7, 1.3, 0.9, 0.5],
          [0, 1, 0],
          'bone',
          8
        )
        for (const q of [1, -1])
          g.path(
            [
              [q * 3.6, 23.6, 8],
              [q * 3.1, 24.8, 14],
              [q * 2.2, 27.1, 24],
              [q * 1.5, 30.4, 35],
              [q * 0.6, 34.2, 45]
            ],
            FINE
          )
      })
      for (const q of [1, -1]) {
        limb({}, () => {
          // where the eye was
          bone(
            g,
            [
              [q * 9.6, 25.6, 5.4],
              [q * 14, 23.4, 6.4],
              [q * 16.6, 20, 4.4],
              [q * 16.4, 17.6, 0.6]
            ],
            [1.8, 1.7, 1.6, 1.9],
            [1.5, 1.3, 1.2, 1.4],
            [0, 0, 1],
            'bone',
            7
          )
          // half of the lower jaw: from the hinge down to the ground and out over the shore
          bone(
            g,
            [
              [q * 16.6, 19.4, 1.4],
              [q * 18.8, 12.4, 1.2],
              [q * 21.6, 6.2, 6],
              [q * 24.4, 3.4, 16],
              [q * 25.4, 2.2, 28],
              [q * 23.6, 2.6, 40],
              [q * 20.4, 4.4, 50]
            ],
            [2.1, 2.2, 2.3, 2.1, 1.8, 1.4, 0.7],
            [1.5, 1.5, 1.5, 1.4, 1.2, 1, 0.5],
            [1, 0, 0],
            'bone',
            8
          )
        })
      }
    })
  )
  const g = w.s
  g.at(p.x, y, p.z, p.yaw, () => {
    for (const q of [1, -1]) {
      casts(
        g,
        [
          [q * 18.8, 12, 1.2],
          [q * 21.6, 6, 6],
          [q * 24.4, 3.4, 16],
          [q * 25.4, 2.2, 28],
          [q * 23.6, 2.6, 40],
          [q * 20.4, 4.4, 50]
        ],
        1.6
      )
      for (const [x, z, l] of [
        [20.6, 4, 9],
        [24.2, 16, 14],
        [25.2, 28, 13],
        [23.4, 41, 14]
      ]) {
        const a = g.xf([q * x, 0, z])
        w.wall({ x: a[0], z: a[2], w: 2.6, d: l, yaw: p.yaw + (z > 34 ? -q * 0.24 : z < 10 ? q * 0.4 : 0), y0: -4, y1: a[1] + 4 })
      }
    }
    casts(
      g,
      [
        [0, 26, -5],
        [0, 26, 8]
      ],
      [11, 9]
    )
    casts(
      g,
      [
        [0, 26, 8],
        [0, 28.6, 24],
        [0, 31.6, 35],
        [0, 37, 51]
      ],
      [6.5, 4.4, 2.6]
    )
  })
}
