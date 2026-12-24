// HB, "Number Two". It is a pencil. Somebody put an engine in it, and somebody else has been at the end with their teeth.
import { clamp, hull, lerp, shadow, Skin, wheel } from './loft.js'
const YELLOW = 0xf3cb5c,
  WOOD = 0xf3e2c2,
  LEAD = 0x5e5b66,
  TIN = 0xd3d8d6,
  PINK = 0xf29a94,
  DARK = 0x4f4c57,
  IRON = 0xb9bcc2,
  RED = 0xd8695c,
  BLAZER = 0x7d8cab,
  SKIN = 0xf0cdb0,
  GOLD = 0xfbeeb8,
  GLASS = 0xc6dbe4
const F = 1.3,
  B = -1.16,
  R0 = 0.37,
  TIP = 2.46,
  SHARP = 1.24,
  S3 = Math.sqrt(3) / 2,
  C = [
    [0, -R0],
    [R0 * S3, -R0 / 2],
    [R0 * S3, R0 / 2],
    [0, R0]
  ],
  cone = (z) => (R0 * (TIP - z)) / (TIP - SHARP)
export default {
  wheels: [
    [0.68, 0.3, F, 0.3],
    [-0.68, 0.3, F, 0.3],
    [0.82, 0.49, B, 0.49],
    [-0.82, 0.49, B, 0.49]
  ],
  steer: [2, 1],
  flat: 0.72,
  hatch: [1, 1, 0.75],
  piv: { 7: [0, 0.983, 1.074], 8: [0, 1.386, -0.553] },
  long: [2.46, -2.42],
  notes: [
    ['MISTAKES GO HERE', [0.3, 0.8, -2.3], [1.45, -2.9]],
    ['TEETH: NOT OURS', [0.2, 0.95, -1.35], [1.9, -1.9]],
    ['BLUNT BY FRIDAY', [0.03, 0.52, 2.4], [1.35, 2.6]]
  ],
  // a fan in front of the engine; a propeller on the driver's school cap
  // the fan behind the grille, and the propeller on top
  move(S, piv, t) {
    S.z(7, piv[7], t * 23)
    S.y(8, piv[8], t * 14)
  },
  draw(g, R) {
    const d = R.dark,
      pen = { wob: 0.6, over: 0.03, dbl: 0 },
      bold = { ...pen, w: 2.3 * d, rank: 0, dbl: 0.3 },
      mid = { ...pen, w: 1.55 * d, rank: 1 },
      fine = { ...pen, w: 1.05 * d, rank: 2 },
      hair = { ...pen, w: 0.9 * d, rank: 3 },
      mir = (f) => {
        f(1)
        f(-1)
      }
    g.at({ y: 0.6, pitch: 0.035 }, () => {
      const rows = (a, b) => [
          [a, ...C],
          [(a + b) / 2, ...C],
          [b, ...C]
        ],
        O = { creases: [0, 1, 2, 3], col: YELLOW },
        S = hull(g, rows(SHARP - 0.12, -0.98), { ...O, n: 1, nz: 4 })
      S.long(3, bold, SHARP - 0.1, 0.98)
      S.long(3, bold, 0.12, -0.24)
      S.long(3, bold, -0.8, -1.0)
      S.long(2, mid)
      S.long(1, mid)
      // chewed: teeth have been here
      const bites = []
      for (let i = 0; i < 7; i++) bites.push([2.16 + (i % 2) * 0.42 + g.r() * 0.1, -1.03 - i * 0.082, i % 3 ? 1 : -1])
      const T0 = hull(g, rows(-0.98, -1.62), { ...O, n: 4, nz: 9, bare: true }),
        pits = bites.map(([k, z, q]) => T0.at(k, z, q)),
        dent = (p) => {
          let s = 1
          for (const c of pits) {
            const e = Math.hypot(p[0] - c[0], p[1] - c[1], (p[2] - c[2]) * 1.5) / 0.115
            if (e < 1) s = Math.min(s, 1 - 0.17 * (1 - e * e))
          }
          return [p[0] * s, p[1] * s, p[2]]
        }
      g.wonk(dent, () => {
        const T = hull(g, rows(-0.98, -1.62), { ...O, n: 4, nz: 9 })
        T.long(3, bold)
        T.long(2, mid)
        T.long(1, mid)
        T.patch({
          z: [-1.02, -1.2],
          k: [
            [
              [-1.02, 2.62],
              [-1.08, 2.34, 1],
              [-1.14, 2.42, 1],
              [-1.2, 2.66]
            ],
            2.7
          ],
          col: WOOD,
          sides: [1],
          nz: 4,
          nk: 1,
          line: fine
        })
        T.patch({
          z: [-1.28, -1.5],
          k: [
            2.3,
            [
              [-1.28, 2.36],
              [-1.34, 2.72, 1],
              [-1.42, 2.5, 1],
              [-1.5, 2.4]
            ]
          ],
          col: WOOD,
          sides: [-1],
          nz: 4,
          nk: 1,
          line: fine
        })
      })
      for (const [k, z, q] of bites)
        for (const e of [-0.028, 0.03])
          T0.trace(
            [
              [k - 0.2, z + e],
              [k, z + e * 2.1],
              [k + 0.2, z + e]
            ],
            e < 0 ? mid : fine,
            { smooth: true, sides: [q], lift: 0.004 }
          )
      // the scallops: paint reaches further on the flats than on the corners
      const n = 6,
        I = 3 * n,
        hex = (i) => {
          const k = Math.min(2, Math.floor(i / n)),
            u = (i - k * n) / n
          return [lerp(C[k][0], C[k + 1][0], u), lerp(C[k][1], C[k + 1][1], u)]
        },
        edge = (i) => {
          const r = Math.hypot(...hex(i)) / R0
          return SHARP + (1 - r) * 2.1
        },
        ring = (f) => Array.from({ length: I + 1 }, (_, i) => f(i))
      const col = [],
        wood = []
      for (let j = 0; j <= 2; j++) col.push(ring((i) => [...hex(i), lerp(edge(i), SHARP - 0.12, j / 2)]))
      for (let j = 0; j <= 6; j++)
        wood.push(
          ring((i) => {
            const e = edge(i),
              z = lerp(TIP - 0.3, e, (j / 6) ** 1.2),
              p = hex(i),
              a = Math.hypot(...p),
              r = lerp(cone(z), a, clamp((z - TIP + 0.3) / (e - TIP + 0.3)) ** 2)
            return [(p[0] / a) * r, (p[1] / a) * r, z]
          })
        )
      const grid = (k) => k * n
      new Skin(g, col, { ...O, grid })
      const W = new Skin(g, wood, { grid, col: WOOD })
      mir((q) => {
        const L = col[0].map(([x, y, z]) => [q * x * 1.012, y * 1.012, z + 0.004])
        for (let k = 0; k < 3; k++) g.path(L.slice(k * n, k * n + n + 1), { ...bold, dbl: 0, rank: 1, over: 0.015 })
      })
      const lead = []
      for (let j = 0; j <= 4; j++) {
        const z = TIP - 0.32 * (j / 4) ** 1.5,
          r = j ? cone(z) * 1.03 : 0.012
        lead.push(
          Array.from({ length: 13 }, (_, i) => {
            const a = (i / 12) * Math.PI - Math.PI / 2
            return [Math.cos(a) * r, Math.sin(a) * r, z]
          })
        )
      }
      const G = new Skin(g, lead, { grid: (k) => k * 4, col: LEAD, tone: 0.3 })
      G.rib(TIP - 0.32, mid, 0, 3)
      for (const [k, a, b] of [
        [2.6, 2.1, 1.3],
        [2.2, 2.05, 1.42],
        [1.7, 2.0, 1.36],
        [1.2, 2.08, 1.5],
        [0.8, 1.9, 1.34],
        [2.9, 1.8, 1.3]
      ])
        W.long(k, hair, a, b)
      // stamped in the paint
      S.label(1.5, 0.52, () => g.text('DO NOT CHEW', 0, -0.05, 0, 0.115, { ...fine, w: 1.2 * d }))
      S.label(1.5, -0.4, () => g.text('HB', 0, -0.12, 0, 0.25, { ...mid, w: 2.2 * d }))
      for (const z of [-0.14, -0.66]) {
        S.patch({ z: [z, z - 0.035], k: [1, 2], col: GOLD, nz: 1, nk: 1, tone: -0.1 })
        S.rib(z, fine, 1, 2)
        S.rib(z - 0.035, fine, 1, 2)
      }
      S.shade({ k: [0.05, 0.95], z: [1.1, -0.9], gap: 0.06, slant: 0.1, bend: 1, pen: fine })
      S.shade({ k: [1.03, 1.34], z: [1.1, -0.9], gap: 0.06, slant: 0.07, bend: 1, ragged: 0.6, pen: hair })
      G.shade({ k: [0.1, 2.9], z: [2.42, 2.16], gap: 0.035, slant: 0, pen: fine, clump: 0 })
      // the engine has come up through the paint
      const rag = (m) =>
        [
          [1.0, 3],
          [0.97, 2.55 + m, 1],
          [0.86, 2.3 + m, 1],
          [0.78, 2.42 + m, 1],
          [0.62, 2.14 + m, 1],
          [0.5, 2.36 + m, 1],
          [0.36, 2.2 + m, 1],
          [0.22, 2.44 + m, 1],
          [0.12, 3]
        ].map(([z, k, c]) => [m ? lerp(0.56, z, 0.9) : z, Math.min(3, k), c])
      S.patch({ z: [1.0, 0.12], k: [rag(0), 3], col: WOOD, nz: 14, nk: 1, lift: 0.006, line: mid, end: false })
      S.patch({ z: [0.95, 0.165], k: [rag(0.13), 3], col: DARK, nz: 12, nk: 1, tone: 0.25 })
      g.box(0, 0.2, 0.56, 0.24, 0.25, 0.66, IRON, { shard: 9, tone: 0.1, pen: fine })
      mir((q) => {
        g.at({ x: q * 0.15, y: 0.4, z: 0.56, roll: -q * 0.62 }, () => {
          g.box(0, 0, 0, 0.15, 0.11, 0.68, RED, { shard: 9, pen: mid })
          for (let i = 0; i < 4; i++)
            g.at({ x: 0, y: 0.1, z: -0.255 + i * 0.17 }, () =>
              g.lathe(
                [
                  [0.036, 0],
                  [0.033, 0.12],
                  [0.062, 0.21]
                ],
                TIN,
                { seg: 7, rings: [2], sides: 1, pen: fine }
              )
            )
        })
        for (let i = 0; i < 4; i++) {
          const z = 0.8 - i * 0.17
          g.tube(
            [
              [q * 0.24, 0.33, z],
              [q * 0.42, 0.25, z - 0.05],
              [q * 0.57, 0.3, z - 0.17],
              [q * 0.68, 0.55, z - 0.32]
            ],
            [0.036, 0.036, 0.04, 0.052],
            TIN,
            { seg: 6, lines: 2, pen: fine }
          )
          g.at({ x: q * 0.685, y: 0.562, z: z - 0.327, pitch: -0.45, roll: -q * 0.35 }, () =>
            g.circle([0, 0, 0], 0.056, { seg: 7, ...mid, over: 0 })
          )
        }
      })
      g.bone(7, () => {
        g.circle([0, 0.42, 1.06], 0.03, { axis: 'z', seg: 5, ...mid, over: 0 })
        for (let i = 0; i < 4; i++) {
          const a = i * 1.571,
            u = [Math.cos(a), Math.sin(a)],
            v = [-u[1], u[0]],
            p = (r, w, z) => [u[0] * r + v[0] * w, 0.42 + u[1] * r + v[1] * w, 1.06 + z]
          g.quad(p(0.03, -0.02, -0.02), p(0.18, -0.045, -0.02), p(0.18, 0.045, 0.025), p(0.03, 0.02, 0.015), IRON, { shard: 9, both: true })
          g.path([p(0.03, -0.02, -0.02), p(0.18, -0.045, -0.02), p(0.18, 0.045, 0.025), p(0.03, 0.02, 0.015)], { ...fine, over: 0 })
        }
      })
      g.circle([0, 0.42, 1.075], 0.195, { axis: 'z', seg: 12, ...fine, over: 0 })
      for (let i = 0; i < 9; i++) {
        const q = i % 2 ? 1 : -1,
          z = 0.96 - i * 0.1,
          a = S.at(2.35 + g.r() * 0.15, z, q, 0.01),
          n1 = S.nor(2.4, z, q)
        g.line(a, [a[0] + n1[0] * 0.1 + q * 0.03, a[1] + n1[1] * 0.12, a[2] + (g.r() - 0.5) * 0.1], { ...mid, over: 0 })
      }
      // the driver, in cap and blazer
      S.patch({
        z: [-0.24, -0.8],
        k: [
          [
            [-0.24, 2.7],
            [-0.34, 2.3],
            [-0.7, 2.3],
            [-0.8, 2.7]
          ],
          3
        ],
        col: DARK,
        nz: 6,
        nk: 1,
        tone: 0.25,
        line: mid,
        end: false
      })
      g.sheet(
        (u, v) => [Math.sin((0.5 - u) * 2.3) * 0.235, 0.24 + 0.27 * v, -0.17 - 0.07 * v - (1 - Math.cos((u - 0.5) * 2.3)) * 0.2],
        6,
        1,
        GLASS,
        { both: true, lu: [0, 1], lv: [1], pen: mid }
      )
      g.blob(0, 0.36, -0.56, 0.185, 0.17, 0.13, BLAZER, { rough: 0.05, seg: 8 })
      g.blob(0, 0.6, -0.555, 0.1, 0.125, 0.105, SKIN, { rough: 0.03, seg: 8 })
      g.lathe(
        [
          [0.128, 0.625],
          [0.128, 0.67],
          [0.085, 0.735],
          [0, 0.76]
        ],
        RED,
        { z: -0.56, seg: 10, rings: [0], pen: mid, sides: 5 }
      )
      g.box(0, 0.625, -0.42, 0.17, 0.015, 0.1, RED, { shard: 9, pen: fine })
      g.line([0, 0.755, -0.56], [0, 0.785, -0.56], { ...mid, over: 0 })
      g.bone(8, () => {
        for (const q of [1, -1]) {
          const L = [
            [q * 0.01, 0.785, -0.578],
            [q * 0.17, 0.77, -0.6],
            [q * 0.17, 0.8, -0.53],
            [q * 0.01, 0.785, -0.545]
          ]
          g.quad(...L, GOLD, { shard: 9, both: true })
          g.path(L, { ...mid, over: 0 })
        }
      })
      const hoop = [
        [-0.2, 0.26],
        [-0.2, 0.62],
        [-0.12, 0.8],
        [0, 0.85],
        [0.12, 0.8],
        [0.2, 0.62],
        [0.2, 0.26]
      ].map(([x, y]) => [x, y, -0.86 - 0.05 * y])
      g.tube(hoop, 0.031, TIN, { seg: 5, lines: 2, pen: mid, cap: false })
      mir((q) => g.line([q * 0.16, 0.7, -0.89], [q * 0.12, 0.33, -1.2], { ...mid, over: 0 }))
      // tin and rubber. It has been used
      g.at({ z: -1.6, pitch: -Math.PI / 2 }, () => {
        g.lathe(
          [
            [0.362, 0],
            [0.388, 0.03],
            [0.376, 0.07],
            [0.388, 0.11],
            [0.374, 0.15],
            [0.374, 0.29],
            [0.388, 0.32],
            [0.376, 0.36],
            [0.388, 0.4],
            [0.36, 0.43]
          ],
          TIN,
          { seg: 18, rings: [1, 3, 6, 8], pen: mid }
        )
        for (let i = 0; i < 16; i++) {
          const a = i * 0.3927
          g.line([Math.sin(a) * 0.379, 0.17, Math.cos(a) * 0.379], [Math.sin(a) * 0.379, 0.27, Math.cos(a) * 0.379], { ...fine, over: 0 })
        }
        g.wonk(
          ([x, y, z]) => [x, y > 0.45 ? y - (y - 0.45) * 0.55 * clamp(0.45 + z / 0.6 + x * 0.4) ** 2 : y, z],
          () => {
            g.lathe(
              [
                [0.352, 0.42],
                [0.357, 0.62],
                [0.343, 0.735],
                [0.285, 0.8],
                [0, 0.82]
              ],
              PINK,
              { seg: 18, rings: [3], pen: fine, tone: -0.26 }
            )
            for (let i = 0; i < 12; i++) {
              const a = -1.2 + i * 0.22
              g.line([Math.sin(a) * 0.31, 0.79, Math.cos(a) * 0.31], [Math.sin(a) * 0.356, 0.66 - g.r() * 0.08, Math.cos(a) * 0.356], hair)
            }
          }
        )
      })
      g.wonk(
        ([x, y, z]) => [x, y, z + 0.4 * 0.5 * clamp(0.45 + y / 0.6 + x * 0.4) ** 2 * 0.95],
        () => g.at({ z: -2.428, yaw: Math.PI }, () => g.text('HB', 0, -0.13, 0, 0.24, { ...mid, w: 2.6 * d }))
      )
    })
    // axles and rods
    g.tube(
      [
        [-0.62, 0.49, B],
        [0.62, 0.49, B]
      ],
      0.055,
      IRON,
      { seg: 6, lines: 2, pen: mid }
    )
    g.tube(
      [
        [-0.62, 0.3, F],
        [0.62, 0.3, F]
      ],
      0.031,
      IRON,
      { seg: 5, lines: 2, pen: mid }
    )
    mir((q) => {
      g.line([q * 0.58, 0.32, F], [q * 0.3, 0.5, 0.72], mid)
      g.line([q * 0.58, 0.27, F], [q * 0.28, 0.36, 0.74], mid)
      g.line([q * 0.6, 0.3, F + 0.02], [q * 0.18, 0.44, F + 0.06], mid)
      g.line([q * 0.56, 0.54, B], [q * 0.3, 0.52, -0.55], mid)
    })
    for (let i = 0; i < 4; i++)
      wheel(
        g,
        i + 1,
        this.wheels[i],
        i < 2
          ? { w: 0.1, rim: 0.82, style: 'wire', spokes: 12, seg: 16, dish: 0.02, pen: { ...pen, w: 1.4 * d } }
          : { w: 0.42, rim: 0.46, dish: 0.12, spokes: 5, seg: 16, tyre: 0x55525c, tone: 0.2, pen: { ...pen, w: 1.7 * d } }
      )
    shadow(
      g,
      [
        [2.4, 0.05],
        [1.5, 0.28],
        [1.4, 0.72],
        [1.2, 0.72],
        [1.1, 0.36],
        [-0.6, 0.4],
        [-0.75, 0.98],
        [-1.6, 0.98],
        [-1.75, 0.4],
        [-2.4, 0.3]
      ],
      { z: [2.4, -2.45], gap: 0.1, pen: { ...fine, w: 1.2 * d }, tone: 0.28, n: 18 }
    )
  }
}
