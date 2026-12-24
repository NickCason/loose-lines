// A hand of weathered stone, buried up to the knuckles at the edge of the lake. Between the thumb and the first finger there is room for a car.
import { TAU } from '../../core/math.js'
import { bone, frameOf } from './bones.js'
import { mirrored } from './mirror.js'
import { casts, FINE, stone, THIN } from './rock.js'

export const HAND = { x: -53, z: 154, yaw: 2.45 }
/** x of its foot, thickness, and the bends: [x, height, z] from the sand to the tip. The little finger is broken off. */
const FINGERS = [
  {
    at: -8.4,
    r: 2.35,
    pts: [
      [-7.8, -3, -0.6],
      [-8.4, 4, 0],
      [-9.4, 11.4, 0.7],
      [-10, 17.4, 2.6],
      [-10, 21.4, 5.6],
      [-9.8, 22.9, 8]
    ]
  },
  {
    at: -2.5,
    r: 2.55,
    pts: [
      [-2.3, -3, -1],
      [-2.5, 5, -0.6],
      [-2.9, 13.6, -0.4],
      [-3, 21, 1],
      [-2.8, 26, 3.8],
      [-2.6, 28, 6.4]
    ]
  },
  {
    at: 3.6,
    r: 2.4,
    pts: [
      [3.3, -3, -0.6],
      [3.6, 4.4, 0],
      [4.4, 12, 0.6],
      [5, 18.4, 2.4],
      [5.2, 22.6, 5.6],
      [5.2, 23.8, 8.2]
    ]
  },
  {
    at: 9.3,
    r: 2,
    pts: [
      [8.8, -3, 0.4],
      [9.3, 3, 1],
      [10.4, 8.6, 1.8],
      [11, 11.6, 2.4]
    ],
    broken: true
  }
]
const THUMB = {
  r: 2.6,
  pts: [
    [-18.6, -3, 5.2],
    [-20.4, 3, 6.2],
    [-22.6, 9, 7],
    [-23.6, 13.6, 8.6],
    [-23.4, 16.2, 10.8]
  ]
}
/** One finger, with a crease at every joint. */
function finger(g, { pts, r, broken }) {
  const n = pts.length,
    a = pts.map((_, i) => r * (1.08 - 0.2 * (i / (n - 1)))),
    b = a.map((v) => v * 0.92)
  if (broken) bone(g, pts, a, b, [1, 0, 0], 'cream', 9)
  else {
    // the tip is round: a few more cuts close together
    const [p, q] = pts.slice(-2),
      R = a[n - 1],
      tip = [0.35, 0.7, 0.9, 1].map((t) => p.map((v, i) => v + (q[i] - v) * t))
    bone(
      g,
      [...pts.slice(0, -1), ...tip],
      [...a.slice(0, -1), R, R * 0.86, R * 0.6, R * 0.2],
      [...b.slice(0, -1), R * 0.9, R * 0.76, R * 0.52, R * 0.16],
      [1, 0, 0],
      'cream',
      9
    )
  }
  // a crease at every joint and a shorter one below it, laid over the corners that bone() gives the finger, so that they bend with it
  for (let i = 2; i < n - 1; i++) {
    const { t, u, v } = frameOf(pts[i - 1], pts[i + 1], [1, 0, 0]),
      crease = (corners, down) =>
        corners.map((j) => {
          const c = Math.cos((j / 9) * TAU) * a[i] * 1.02,
            s = Math.sin((j / 9) * TAU) * b[i] * 1.02
          return pts[i].map((q, k) => q - t[k] * down + u[k] * c + v[k] * s)
        })
    g.path(crease([6, 7, 8], 0), THIN)
    g.path(crease([6.6, 7, 7.4], 0.75), FINE)
  }
  // cracks the wind has made
  const [x, y, z] = pts[1]
  g.path(
    [
      [x - r * 0.4, y - 3, z + r * 0.95],
      [x - r * 0.2, y - 1.2, z + r],
      [x - r * 0.45, y + 0.4, z + r * 0.95],
      [x - r * 0.1, y + 2.4, z + r]
    ],
    FINE
  )
}

export function hand(w) {
  const { x, z, yaw } = HAND
  mirrored(w, (g) =>
    w.stand(x, z, yaw, () => {
      for (const f of [...FINGERS, THUMB])
        g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'hand', detail: 0 }, () => finger(g, f))
      // the broken tip lies in front of it
      g.at({ x: 15.5, y: 0.6, z: 7, yaw: 0.9, pitch: 0 }, () =>
        g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'hand', detail: 0 }, () =>
          bone(
            g,
            [
              [-3.6, 0.6, 0],
              [0, 0.8, 0.2],
              [3, 0.5, 0],
              [4.6, 0.2, -0.4]
            ],
            [1.9, 1.8, 1.6, 0.6],
            [1.8, 1.7, 1.5, 0.6],
            [0, 1, 0],
            'cream',
            9
          )
        )
      )
    })
  )
  const g = w.s
  w.stand(x, z, yaw, () => {
    for (const { pts, r } of [...FINGERS, THUMB]) {
      casts(g, pts, r * 0.9)
      const p = g.xf([pts[1][0], 0, pts[1][2]])
      w.wall({ x: p[0], z: p[2], r: r * 0.95, y0: p[1] - 4, y1: p[1] + 7 })
    }
    const p = g.xf([15.5, 0, 7])
    w.wall({ x: p[0], z: p[2], w: 8, d: 3, yaw: yaw + 0.9, y0: p[1] - 3, y1: p[1] + 2.2 })
    for (const [a, b, R] of [
      [13, 13, 1.1],
      [2, 9, 0.6]
    ])
      g.at(a, 0, b, 0, () => g.object({ kind: 'stone', hp: 7, toss: true, name: 'stone' }, () => stone(g, w.r, R, 'cream', { n: 6 })))
  })
}
