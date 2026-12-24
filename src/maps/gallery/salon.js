// Small pictures by nobody in particular, hung close together, the way it used to be done. One finds a new one every time.
import { TAU } from '../../core/math.js'
import { FINE, PEN, THIN } from './fabric.js'

/** Each draws into a frame one unit high and u wide, around x = 0, y from 0 to 1. */
const PAINTED = [
  // hills, a sun, one tree
  (g, u, p) => {
    p(
      [
        [-u / 2, 0.42],
        [-u * 0.22, 0.6],
        [u * 0.04, 0.44],
        [u * 0.24, 0.55],
        [u / 2, 0.38]
      ],
      4
    )
    p(
      [
        [-u / 2, 0.2],
        [-u * 0.1, 0.32],
        [u / 2, 0.16]
      ],
      4
    )
    g.circle([u * 0.24, 0.76, 0.02], 0.09, { axis: 'z', seg: 9, ...PEN, color: 3 })
    p(
      [
        [-u * 0.24, 0.24],
        [-u * 0.23, 0.5]
      ],
      0,
      1.8
    )
    g.circle([-u * 0.23, 0.58, 0.02], 0.12, { axis: 'z', seg: 8, ...PEN, color: 4 })
  },
  // a ship in trouble
  (g, u, p) => {
    for (let k = 0; k < 4; k++)
      p(
        [
          [-u / 2, 0.12 + k * 0.08],
          [-u / 4, 0.18 + k * 0.08],
          [0, 0.1 + k * 0.08],
          [u / 4, 0.19 + k * 0.08],
          [u / 2, 0.12 + k * 0.08]
        ],
        2
      )
    p(
      [
        [-0.24, 0.42],
        [-0.14, 0.3],
        [0.2, 0.36],
        [0.26, 0.52],
        [-0.24, 0.42]
      ],
      0,
      1.8
    )
    p(
      [
        [0.02, 0.44],
        [-0.08, 0.86]
      ],
      0
    )
    p(
      [
        [-0.07, 0.82],
        [0.18, 0.62],
        [0.02, 0.5]
      ],
      5
    )
  },
  // apples, one of them missing
  (g, u, p) => {
    p(
      [
        [-u * 0.3, 0.42],
        [-u * 0.18, 0.22],
        [u * 0.18, 0.22],
        [u * 0.3, 0.42],
        [-u * 0.3, 0.42]
      ],
      2,
      1.6
    )
    for (const [a, b, c] of [
      [-0.13, 0.5, 1],
      [0.05, 0.52, 3],
      [-0.03, 0.66, 4]
    ])
      g.circle([a, b, 0.02], 0.09, { axis: 'z', seg: 8, ...PEN, color: c })
    p(
      [
        [-u / 2, 0.2],
        [u / 2, 0.21]
      ],
      0
    )
  },
  // somebody's great-aunt
  (g, u, p) => {
    g.circle([0, 0.64, 0.02], 0.14, { axis: 'z', ry: 0.18, seg: 10, ...PEN, color: 3 })
    for (let i = 0; i < 9; i++)
      p(
        [
          [Math.cos((i / 8) * Math.PI) * 0.16, 0.44 - Math.sin((i / 8) * Math.PI) * 0.04],
          [Math.cos((i / 8) * Math.PI) * 0.3, 0.4 - Math.sin((i / 8) * Math.PI) * 0.1]
        ],
        5
      )
    p(
      [
        [-0.32, 0.02],
        [-0.22, 0.36],
        [0.22, 0.36],
        [0.32, 0.02]
      ],
      0,
      2
    )
    p(
      [
        [-0.07, 0.68],
        [-0.03, 0.68]
      ],
      0
    )
    p(
      [
        [0.03, 0.68],
        [0.07, 0.68]
      ],
      0
    )
    p(
      [
        [-0.05, 0.55],
        [0, 0.53],
        [0.05, 0.55]
      ],
      1
    )
  },
  // a square
  (g, u, p) => {
    p(
      [
        [-0.24, 0.26],
        [0.22, 0.24],
        [0.25, 0.74],
        [-0.22, 0.76],
        [-0.24, 0.26]
      ],
      1,
      3.4
    )
  },
  // a cat asleep on whatever this was
  (g, u, p) => {
    g.circle([0, 0.36, 0.02], 0.22, { axis: 'z', ry: 0.15, seg: 10, ...PEN, color: 3 })
    p(
      [
        [0.12, 0.45],
        [0.13, 0.58],
        [0.19, 0.5],
        [0.25, 0.57],
        [0.25, 0.42]
      ],
      3
    )
    p(
      [
        [-0.2, 0.3],
        [-0.05, 0.22],
        [0.14, 0.26]
      ],
      3,
      2
    )
    p(
      [
        [-u / 2, 0.2],
        [u / 2, 0.19]
      ],
      0
    )
  },
  // a picture of a picture of a picture
  (g, u, p) => {
    for (const k of [0.8, 0.52, 0.28, 0.12])
      p(
        [
          [-u * 0.5 * k, 0.5 - 0.42 * k],
          [u * 0.5 * k, 0.5 - 0.42 * k],
          [u * 0.5 * k, 0.5 + 0.42 * k],
          [-u * 0.5 * k, 0.5 + 0.42 * k],
          [-u * 0.5 * k, 0.5 - 0.42 * k]
        ],
        3
      )
  },
  // a horse, seen from the side one sees it from
  (g, u, p) => {
    p(
      [
        [-0.26, 0.5],
        [-0.2, 0.62],
        [0.12, 0.6],
        [0.24, 0.84],
        [0.34, 0.78],
        [0.3, 0.7],
        [0.2, 0.56],
        [0.18, 0.44],
        [-0.18, 0.42],
        [-0.26, 0.5]
      ],
      0,
      1.8
    )
    for (const x of [-0.18, -0.1, 0.1, 0.17])
      p(
        [
          [x, 0.43],
          [x + 0.02, 0.16]
        ],
        0
      )
    p(
      [
        [-0.26, 0.5],
        [-0.34, 0.3]
      ],
      0
    )
  }
]
const CLOTH = [0x8a9bb0, 0x5d7a8c, 0xc9b48a, 0x6b4a3a, 0xe9e2d2, 0x9a6a58, 0x46584a, 0xb9a98c]

/** Hang n pictures on a wall. The frame is at the foot of the stretch of wall, +Z into the room; w across, from y0 to y1. Rows of different heights, never quite in line. */
export function salon(g, w, y0, y1, n) {
  const r = g.r
  let left = n,
    y = y0
  while (left > 0 && y < y1 - 1) {
    const high = Math.min(y1 - y, r.range(1.3, 2.3))
    let x = -w / 2 + r.range(0, 0.5)
    while (left > 0 && x < w / 2 - 1) {
      const h = high * r.range(0.72, 0.96),
        wide = h * r.pick([0.78, 1.3, 1.45, 0.8, 1]),
        k = Math.floor(r() * PAINTED.length)
      if (x + wide > w / 2) break
      g.at({ x: x + wide / 2, y: y + (high - h) * r(), z: 0.04, roll: r.range(-0.035, 0.035) }, () =>
        g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 1 }, () => {
          const f = 0.14,
            a = wide / 2,
            dark = r.chance(0.3)
          g.quad([-a, 0, 0.02], [a, 0, 0.02], [a, h, 0.02], [-a, h, 0.02], CLOTH[k], { shard: 4 })
          g.material(dark ? 'plain' : 'metal', () => {
            for (const [p, q] of [
              [
                [-a, 0],
                [a, 0]
              ],
              [
                [a, 0],
                [a, h]
              ],
              [
                [a, h],
                [-a, h]
              ],
              [
                [-a, h],
                [-a, 0]
              ]
            ]) {
              const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
                nx = ((q[1] - p[1]) / L) * f,
                ny = (-(q[0] - p[0]) / L) * f,
                ex = ((q[0] - p[0]) / L) * f,
                ey = ((q[1] - p[1]) / L) * f
              g.quad(
                [p[0] - ex + nx, p[1] - ey + ny, 0.03],
                [q[0] + ex + nx, q[1] + ey + ny, 0.03],
                [...q, 0.1],
                [...p, 0.1],
                dark ? 'dark' : 'gold',
                { shard: 4 }
              )
            }
          })
          g.path(
            [
              [-a - f, -f, 0.05],
              [a + f, -f, 0.05],
              [a + f, h + f, 0.05],
              [-a - f, h + f, 0.05]
            ],
            { ...PEN, closed: true }
          )
          g.path(
            [
              [-a, 0, 0.11],
              [a, 0, 0.11],
              [a, h, 0.11],
              [-a, h, 0.11]
            ],
            { ...THIN, closed: true }
          )
          g.at({ x: 0, y: 0, z: 0.05, sx: h, sy: h }, () =>
            PAINTED[k](g, wide / h, (pts, color, pw = 1.4) =>
              g.path(
                pts.map(([u, v]) => [u, v, 0.02]),
                { ...FINE, rank: 2, w: pw, color, over: 0 }
              )
            )
          )
        })
      )
      x += wide + r.range(0.45, 0.8)
      left--
    }
    y += high + 0.55
  }
}
/** Pots, pans and jars on a kitchen wall. */
export function pans(g) {
  g.object({ kind: 'metal', hp: Infinity, solid: false, detail: 1 }, () => {
    g.box(0, 3.4, 0.06, 7.4, 0.12, 0.1, 'iron', { shard: 4, pen: PEN })
    for (let i = 0; i < 6; i++) {
      const x = -3.1 + i * 1.22,
        r = 0.3 + 0.07 * ((i * 5) % 4)
      g.line([x, 3.42, 0.12], [x, 2.5, 0.12], { ...PEN, w: 2 })
      g.face(
        Array.from({ length: 10 }, (_, k) => [x + Math.cos((k / 10) * TAU) * r, 2.5 - r + Math.sin((k / 10) * TAU) * r, 0.1]),
        i % 3 ? 'iron' : 'brass',
        { shard: 4 }
      )
      g.circle([x, 2.5 - r, 0.12], r, { axis: 'z', seg: 11, ...PEN })
      g.circle([x, 2.5 - r, 0.12], r * 0.78, { axis: 'z', seg: 10, ...FINE })
    }
    g.box(0, 4.5, 0.3, 7.4, 0.1, 0.6, 'oak', { shard: 4, pen: PEN })
    for (let i = 0; i < 9; i++)
      g.lathe(
        [
          [0.17, 4.6],
          [0.2, 4.7],
          [0.2, 5.05],
          [0.12, 5.15],
          [0.14, 5.25]
        ],
        ['green', 'rose', 'blue', 'cream', 'gold'][i % 5],
        { x: -3.2 + i * 0.8, z: 0.3, seg: 6, rings: [2, 4], pen: FINE }
      )
  })
}
