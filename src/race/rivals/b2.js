// 2B, "Big Softy". A very small car in a very large sweater: padded shoulders, sleepy eyes, a snow plough for a lower lip and an organ on its back. It leans on you, and it is sorry, and it leans on you.
import { hull, lerp, outline, plate, pod, shadow, stroke, TAU, wheel } from './loft.js'
const F = 1.2,
  B = -1.18,
  PAPER = 0xe6b9b4,
  HEAD = 0xf1dcd3,
  GLASS = 0x93a8bd,
  DARK = 0x4d4955,
  TIN = 0xd2cfcb,
  WHITE = 0xffffff,
  RED = 0xd8695c
const pill = (p) => (t) => (1 - Math.abs(2 * t - 1) ** p) ** (1 / p)
export default {
  wheels: [
    [0.86, 0.35, F, 0.35],
    [-0.86, 0.35, F, 0.35],
    [0.86, 0.36, B, 0.36],
    [-0.86, 0.36, B, 0.36]
  ],
  steer: [2, 0.8],
  flat: 0.6,
  hatch: [1, 1.3, 1.1],
  piv: {},
  long: [2.4, -2.21],
  notes: [
    ['KEY OF B', [0.2, 1.7, -1.6], [2.5, -0.9]],
    ['LIP', [1.0, 0.3, 2.2], [1.0, 3.0]],
    ["SOMEBODY'S THUMB", [0.8, 1.08, -1.3], [1.55, -2.9]]
  ],
  // the organ plays
  // the organ pipes hop, a third of them at a time
  move(S, piv, t) {
    for (const b of [7, 8, 9]) S.push(b, 0, 0.07 * Math.abs(Math.sin(t * 7.5 + b * 2.1)), 0)
  },
  draw(g, R) {
    const d = R.dark,
      pen = { wob: 1.1, over: 0.06, dbl: 0 },
      bold = { ...pen, w: 2 * d, rank: 0, dbl: 0.45 },
      mid = { ...pen, w: 1.4 * d, rank: 1, dbl: 0.1 },
      fine = { ...pen, w: 1 * d, rank: 2 },
      hair = { ...pen, w: 0.85 * d, rank: 3 },
      mir = (f) => {
        f(1)
        f(-1)
      }
    // the sweater
    const S = hull(
      g,
      [
        [1.95, [0.5, 0.24], [0.66, 0.36], [0.64, 0.5], [0.4, 0.58], [0, 0.6]],
        [1.8, [0.66, 0.19], [0.82, 0.36], [0.8, 0.57], [0.5, 0.66], [0, 0.68]],
        [1.5, [0.72, 0.17], [0.88, 0.38], [0.85, 0.6], [0.54, 0.69], [0, 0.71]],
        [0.5, [0.76, 0.17], [0.88, 0.4], [0.85, 0.62], [0.58, 0.7], [0, 0.72]],
        [-0.5, [0.76, 0.17], [0.88, 0.4], [0.85, 0.62], [0.58, 0.72], [0, 0.74]],
        [-1.5, [0.72, 0.19], [0.88, 0.42], [0.86, 0.64], [0.55, 0.75], [0, 0.77]],
        [-1.82, [0.66, 0.22], [0.84, 0.42], [0.82, 0.62], [0.52, 0.74], [0, 0.76]],
        [-1.96, [0.52, 0.27], [0.68, 0.42], [0.66, 0.57], [0.42, 0.66], [0, 0.68]]
      ],
      { n: 3, nz: 14, col: PAPER, cap: 'both' }
    )
    S.rim('rear', bold)
    S.long(0, bold, 0.76, -0.72)
    S.trace(
      [
        [0.1, 0.5],
        [1.5, 0.46],
        [2.5, 0.42]
      ],
      mid,
      { smooth: true }
    )
    S.trace(
      [
        [0.1, -0.5],
        [1.4, -0.42],
        [2.6, -0.46]
      ],
      mid,
      { smooth: true }
    )
    S.trace(
      [
        [2.0, 1.86],
        [2.75, 1.1],
        [2.9, 0.7]
      ],
      fine,
      { smooth: true }
    )
    S.trace(
      [
        [1.75, -0.3],
        [1.75, -0.4]
      ],
      { ...bold, dbl: 0, rank: 1 }
    )
    for (let i = 0; i < 11; i++) {
      const z = 0.44 - i * 0.075
      S.trace(
        [
          [0.02, z],
          [0.52, z - 0.01]
        ],
        { ...hair, over: 0 }
      )
    } // ribbed hem
    S.shade({ k: [0.6, 1.7], z: [0.5, -0.44], gap: 0.055, slant: 0.22, bend: 1, pen: fine })
    // shoulders
    const pads = [
      [1.94, 0.4, F, 0.41, 0.56, 0.4],
      [-0.32, -1.98, B, 0.43, 0.66, 0.415]
    ].map(([a, b, z, y, up, r]) => {
      const A = pod(g, {
        z: [a, b],
        x: 0.785,
        y,
        w: (t) => 0.262 * pill(3)(t),
        up: (t) => up * pill(2.3)(t),
        dn: (t) => 0.25 * pill(6)(t),
        e: 2.5,
        n: 13,
        nz: 12,
        ease: 1,
        arc: [0.2, 3.7],
        mirror: true,
        col: PAPER,
        arch: [{ z, y: 0.34, r, n: 9 }]
      })
      A.arch(0, bold, { deep: 0.16, dark: DARK, tone: 0.3 })
      A.long(1.82, bold, a - 0.12, b + 0.12)
      A.long(2.75, mid, a - 0.2, b + 0.2)
      for (const [k, e] of [
        [1.22, 0.09],
        [1.34, 0.18],
        [1.46, 0.27]
      ])
        A.trace(
          Array.from({ length: 7 }, (_, i) => {
            const t = lerp(0.32, 2.82, i / 6)
            return [k + 0.26 * Math.sin(t), z + (r + e) * Math.cos(t)]
          }),
          k > 1.3 ? fine : mid,
          { smooth: true }
        )
      A.shade({ k: [2.15, 3.4], z: [a - 0.15, b + 0.15], gap: 0.07, slant: 0.14, bend: 1, pen: fine })
      A.shade({ k: [0.5, 1.6], z: [b + 0.22, b + 0.03], gap: 0.04, slant: 0.02, bend: 1, pen: fine, clump: 0 })
      return A
    })
    // a thumb has been here, before it was dry
    pads[1].label(
      1.93,
      -1.3,
      () => {
        for (let i = 0; i < 6; i++) {
          const r = 0.03 + i * 0.03,
            P = []
          for (let j = 0; j <= 8; j++) {
            const a = lerp(-0.5, 3.64, j / 8)
            P.push([Math.cos(a) * r * 0.82, Math.sin(a) * r * 1.15 - (j === 0 || j === 8 ? 0.03 + i * 0.012 : 0), 0])
          }
          g.path(P, { ...hair, w: 1.25 * d, over: 0, rank: 2 })
        }
        for (let i = 0; i < 4; i++) g.line([-0.13, -0.13 - i * 0.027, 0], [0.12, -0.15 - i * 0.025, 0], { ...hair, rank: 2, over: 0 })
      },
      { sides: [1], up: [0, 0, 1] }
    )
    // the head: the actual car
    const C = hull(
      g,
      [
        [0.7, [0.26, 0.62], [0.26, 0.68], [0.2, 0.715], [0, 0.725]],
        [0.45, [0.34, 0.62], [0.345, 0.88], [0.28, 1.06], [0, 1.12]],
        [0.16, [0.37, 0.62], [0.38, 0.96], [0.315, 1.28], [0, 1.37]],
        [-0.42, [0.37, 0.62], [0.38, 0.96], [0.32, 1.32], [0, 1.42]],
        [-0.7, [0.355, 0.62], [0.36, 0.93], [0.29, 1.21], [0, 1.3]],
        [-0.86, [0.3, 0.62], [0.3, 0.79], [0.24, 0.87], [0, 0.9]]
      ],
      { n: 3, nz: 13, col: HEAD }
    )
    C.patch({
      z: [0.3, -0.12],
      k: [
        1.12,
        [
          [0.3, 1.62],
          [0.16, 1.8],
          [-0.12, 1.85]
        ]
      ],
      col: GLASS,
      line: mid,
      nz: 4,
      nk: 2,
      tone: 0.1
    })
    C.patch({
      z: [-0.17, -0.58],
      k: [
        1.12,
        [
          [-0.17, 1.85],
          [-0.42, 1.82],
          [-0.58, 1.5]
        ]
      ],
      col: GLASS,
      line: mid,
      nz: 4,
      nk: 2,
      tone: 0.1
    })
    C.patch({ z: [0.58, 0.21], k: [2.05, 3], col: GLASS, nz: 4, nk: 3, tone: 0.06, line: mid, end: false })
    C.patch({ z: [-0.55, -0.79], k: [2.1, 3], col: GLASS, nz: 3, nk: 3, tone: 0.2, line: mid, end: false })
    C.long(2, bold, 0.22, -0.64)
    C.long(1.0, mid, 0.6, -0.8)
    for (const [k, a, b] of [
      [2.75, 0.5, 0.33],
      [2.6, 0.48, 0.3]
    ]) {
      C.trace(
        [
          [k, a],
          [k - 0.25, b]
        ],
        hair,
        { sides: [1], lift: 0.02 }
      )
    }
    C.trace(
      [
        [1.75, 0.13],
        [1.25, 0.25]
      ],
      hair,
      { lift: 0.02 }
    )
    C.shade({ k: [2.05, 2.5], z: [0.2, -0.5], gap: 0.06, slant: 0.1, bend: 1, pen: hair })
    C.label(3, -0.13, () => g.text('2B', 0, -0.12, 0, 0.27, { ...bold, dbl: 0, rank: 1 }), { sides: [1], up: [0, 0, 1] })
    // sleepy eyes
    mir((q) =>
      g.at({ x: q * 0.4, y: 0.66, z: 1.86, yaw: q * 0.1, pitch: -0.1 }, () => {
        const disc = (r, a0, a1, z, c, n = 12, tone = 0) =>
          g.face(
            Array.from({ length: n + (a1 - a0 < 6 ? 1 : 0) }, (_, i) => {
              const a = lerp(a0, a1, i / n)
              return [Math.cos(a) * r, Math.sin(a) * r, z]
            }),
            c,
            { shard: 9, tone }
          )
        g.at({ pitch: Math.PI / 2 }, () =>
          g.lathe(
            [
              [0.2, -0.16],
              [0.225, 0.06],
              [0.205, 0.1]
            ],
            PAPER,
            { seg: 12, lines: false }
          )
        )
        disc(0.206, 0, TAU, 0.1, WHITE)
        g.at({ x: -q * 0.03, y: -0.045 }, () => disc(0.088, 0, TAU, 0.108, DARK, 9, 0.5))
        disc(0.208, q > 0 ? -0.14 : 0.2, q > 0 ? Math.PI - 0.2 : Math.PI + 0.14, 0.116, PAPER, 9)
        g.circle([0, 0, 0.118], 0.218, { axis: 'z', seg: 14, ...bold, dbl: 0.5, over: 0 })
        g.line([q * 0.21, -0.03, 0.124], [q * -0.21, 0.045, 0.124], { ...bold, dbl: 0, w: 2.6 * d })
        g.path(
          [
            [q * 0.17, 0.06, 0.124],
            [0, 0.115, 0.124],
            [q * -0.16, 0.11, 0.124]
          ],
          fine
        )
      })
    )
    // the lip: it only wants to help
    g.wonk(
      (p) => p,
      () =>
        g.sheet(
          (u, v) => {
            const a = 2 * u - 1,
              top = 0.31 + 0.19 * (1 - a * a),
              y = 0.05 + (top - 0.05) * v
            return [a * 1.04, y, 2.02 + 0.2 * (1 - a * a) + 0.13 * (2 * v - 1) ** 2 + 0.05 * v]
          },
          12,
          4,
          TIN,
          { both: true, lu: [0, 1], lv: [0, 1], pen: { ...bold, dbl: 0.9 } }
        )
    )
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * 2 - 1,
        top = 0.31 + 0.19 * (1 - a * a)
      g.path(
        [0, 0.33, 0.66, 1].map((v) => [a * 1.04, 0.05 + (top - 0.05) * v, 2.035 + 0.2 * (1 - a * a) + 0.13 * (2 * v - 1) ** 2 + 0.05 * v]),
        i === 4 ? mid : fine
      )
    }
    mir((q) => {
      g.line([q * 0.5, 0.3, 2.1], [q * 0.45, 0.36, 1.82], mid)
      for (let i = 0; i < 9; i++) {
        const x = q * (0.12 + i * 0.1),
          a = x / 1.04
        g.line([x, 0.07, 2.17 + 0.2 * (1 - a * a)], [x + 0.04, 0.17, 2.1 + 0.2 * (1 - a * a)], { ...fine, over: 0 })
      }
    })
    // organ pipes, shortest in front
    for (let i = -3; i <= 3; i++) {
      const a = Math.abs(i),
        h = [1.8, 1.64, 1.48, 1.33][a],
        x = i * 0.175,
        z = -1.66 + a * 0.15,
        r = 0.074
      g.bone(7 + ((i + 3) % 3), () => {
        g.lathe(
          [
            [r, 0.62],
            [r, 0.93],
            [r * 0.72, 0.965],
            [r, 1.0],
            [r, h],
            [r * 0.7, h],
            [r * 0.6, h - 0.1]
          ],
          TIN,
          { x, z, seg: 8, rings: [4], pen: { ...mid, w: 1.7 * d, dbl: 0 } }
        )
        for (const s of [1, -1]) g.line([x + s * r, 1.0, z], [x + s * r, h, z], { ...mid, dbl: 0 })
        g.path(
          [
            [x - 0.05, 1.0, z - 0.06],
            [x - 0.04, 1.06, z - 0.066],
            [x, 1.1, z - 0.076],
            [x + 0.04, 1.06, z - 0.066],
            [x + 0.05, 1.0, z - 0.06]
          ],
          { ...mid, dbl: 0, over: 0 }
        )
        g.line([x - 0.055, 0.985, z - 0.062], [x + 0.055, 0.985, z - 0.062], { ...bold, dbl: 0, rank: 2, over: 0 })
        for (let k = 0; k < 4; k++)
          g.line([x + (q3(k) - 0.2) * r, 1.16 + k * 0.03, z - 0.07], [x + (q3(k) + 0.55) * r, 1.13 + k * 0.03, z - 0.06], {
            ...hair,
            over: 0
          })
      })
    }
    // the wing, up where it can see
    mir((q) => {
      g.tube(
        [
          [q * 0.7, 1.0, -1.42],
          [q * 0.72, 1.5, -1.68],
          [q * 0.74, 2.0, -1.84]
        ],
        0.034,
        TIN,
        { seg: 5, lines: 2, pen: mid }
      )
      g.tube(
        [
          [q * 0.7, 0.9, -1.74],
          [q * 0.72, 1.4, -1.86],
          [q * 0.74, 2.0, -1.98]
        ],
        0.031,
        TIN,
        { seg: 5, lines: 2, pen: mid }
      )
      g.line([q * 0.7, 1.2, -1.56], [q * 0.73, 1.7, -1.93], mid)
      const E = outline(
        [
          [-1.66, 1.98],
          [-1.76, 2.11],
          [-2.04, 2.16],
          [-2.2, 2.08],
          [-2.17, 1.88],
          [-1.98, 1.8],
          [-1.74, 1.84]
        ],
        2,
        true
      )
      plate(g, E, PAPER, { x: q * 1.03, h: 0.014 })
      stroke(
        g,
        [...E, E[0]].map(([z, y]) => [q * 1.03, y, z]),
        { ...bold, over: 0.02 }
      )
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        g.circle([q * 1.05, 1.985 + a * 0.05, -1.93 + b * 0.06], 0.02, { axis: 'x', seg: 4, ...mid, dbl: 0, over: 0 })
    })
    const W = [
      [-1.7, 2.0],
      [-1.76, 2.045],
      [-1.95, 2.05],
      [-2.16, 2.09],
      [-1.98, 2.01],
      [-1.78, 1.975]
    ]
    g.at({ yaw: Math.PI / 2 }, () =>
      g.extrude(
        W.map(([z, y]) => [-z, y]),
        -1.02,
        1.02,
        PAPER,
        { shard: 9, lines: false }
      )
    )
    for (const [z, y, p] of [
      [-1.7, 2.0, bold],
      [-2.16, 2.09, bold],
      [-1.78, 1.97, fine]
    ])
      g.line([-1.03, y, z], [1.03, y, z], p)
    for (let i = 0; i < 8; i++) {
      const x = -0.84 + i * 0.235
      g.line([x, 2.06, -1.8], [x + 0.03, 2.085, -2.12], { ...fine, over: 0 })
    }
    // rolled hem behind, buttons, a label
    g.tube(
      [
        [-0.86, 0.36, -1.74],
        [-0.62, 0.35, -1.96],
        [-0.25, 0.345, -2.02],
        [0.25, 0.345, -2.02],
        [0.62, 0.35, -1.96],
        [0.86, 0.36, -1.74]
      ],
      0.088,
      PAPER,
      { seg: 7, lines: 1, pen: mid }
    )
    for (let i = 0; i < 16; i++) {
      const x = -0.8 + i * 0.1067,
        z = -2.025 - 0.082 + Math.max(0, Math.abs(x) - 0.28) ** 2 * 0.62
      g.line([x, 0.42, z + 0.03], [x, 0.29, z + 0.02], { ...fine, over: 0 })
    }
    mir((q) =>
      g.at({ x: q * 0.46, y: 0.565, z: -1.985, yaw: Math.PI }, () => {
        g.face(
          Array.from({ length: 11 }, (_, i) => [Math.cos((i / 11) * TAU) * 0.125, Math.sin((i / 11) * TAU) * 0.125, 0]),
          RED,
          { shard: 9, tone: -0.4 }
        )
        g.circle([0, 0, 0.01], 0.13, { axis: 'z', seg: 12, ...bold, dbl: 0.6, over: 0 })
        g.circle([0, 0, 0.012], 0.09, { axis: 'z', seg: 9, ...fine, over: 0 })
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ])
          g.circle([a * 0.026, b * 0.026, 0.014], 0.011, { axis: 'z', seg: 4, ...mid, dbl: 0, over: 0 })
      })
    )
    g.at({ x: 0, y: 0.5, z: -1.99, yaw: Math.PI }, () => {
      g.material('sign', () =>
        g.quad([-0.17, -0.04, 0], [0.17, -0.04, 0], [0.17, 0.15, 0], [-0.17, 0.15, 0], WHITE, { shard: 9, tone: -0.55 })
      )
      g.path(
        [
          [-0.17, -0.04, 0.006],
          [0.17, -0.04, 0.006],
          [0.17, 0.15, 0.006],
          [-0.17, 0.15, 0.006]
        ],
        { ...mid, closed: true }
      )
      g.text('2B', 0, -0.012, 0.008, 0.135, { ...mid, dbl: 0, w: 2 * d })
    })
    for (let i = 0; i < 4; i++)
      wheel(g, i + 1, this.wheels[i], { w: 0.32, rim: 0.6, dish: 0.11, spokes: 5, tyre: 0x55525c, tone: 0.18, pen: { ...pen, w: 1.5 * d } })
    shadow(
      g,
      [
        [2.2, 0.9],
        [1.6, 0.98],
        [-1.7, 0.98],
        [-2, 0.8]
      ],
      { z: [2.2, -2.08], gap: 0.085, pen: { ...fine, w: 1.25 * d }, tone: 0.32 }
    )
  }
}
const q3 = (k) => [0.1, 0.25, 0.05, 0.3][k]
