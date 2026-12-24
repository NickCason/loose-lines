// 6B, "Soot". Six wheels, nothing much in the way of windows, and a blower the size of the cabin. Rubbing it out only makes it larger.
import { hull, lerp, shadow, TAU, wheel } from './loft.js'
const F = 1.5,
  B = -0.74,
  D = -1.7,
  COAL = 0x5d5a66,
  SHEEN = 0xa9a6b1,
  IRON = 0x716e7a,
  DARK = 0x33303b,
  CHALK = 0xffffff,
  LAMP = 0xf6dfa0,
  RED = 0xe0604f,
  W1 = 2.3
export default {
  wheels: [
    [0.85, 0.41, F, 0.41],
    [-0.85, 0.41, F, 0.41],
    [0.85, 0.41, B, 0.41],
    [-0.85, 0.41, B, 0.41],
    [0.85, 0.41, D, 0.41],
    [-0.85, 0.41, D, 0.41]
  ],
  steer: [2, 0.7],
  flat: 0.85,
  hatch: [0.85, 1.5, 1.3],
  piv: { 7: [0, 1.1, 1.15], 8: [0.84, 2.0, -1.2], 9: [-0.84, 2.0, -1.2] },
  long: [2.67, -2.51],
  notes: [
    ['NOT A TRAIN', [0.84, 1.75, -1.3], [2.25, -1.5]],
    ['THE CAR IS BEHIND THIS', [0.42, 1.7, 1.1], [2.3, 1.6]],
    ['SAYS EXCUSE ME', [0.7, 0.3, 2.45], [1.45, 3.3]]
  ],
  // the blower shakes the whole street; the chimney lids clap
  // the blower shakes, and the lids on the two chimneys clap
  move(S, piv, t) {
    S.z(7, piv[7], 0.03 * Math.sin(t * 47))
    S.push(7, 0.008 * Math.sin(t * 53), 0.012 * Math.sin(t * 61), 0)
    for (const b of [8, 9]) S.x(b, piv[b], 0.85 * Math.max(0, Math.sin(t * 8.5 + b * 1.9)))
  },
  draw(g, R) {
    const d = R.dark,
      pen = { wob: 1.3, over: 0.05, dbl: 0 },
      bold = { ...pen, w: 1.7 * d, rank: 0, dbl: 0.18 },
      mid = { ...pen, w: 1.15 * d, rank: 1 },
      fine = { ...pen, w: 0.78 * d, rank: 2 },
      hair = { ...pen, w: 0.66 * d, rank: 3 },
      mir = (f) => {
        f(1)
        f(-1)
      }
    // one slab, tallest at the front, like something with its head down
    const S = hull(
      g,
      [
        [W1, [0.78, 0.3], [0.86, 0.62], [0.84, 1.0], [0.7, 1.12], [0, 1.16], '!'],
        [2.1, [0.88, 0.24], [0.98, 0.6], [0.95, 1.04], [0.8, 1.15], [0, 1.19], '!'],
        [0.3, [0.92, 0.2], [1.02, 0.58], [0.97, 1.02], [0.84, 1.1], [0, 1.13], '!'],
        [-1.3, [0.92, 0.2], [1.04, 0.56], [0.98, 0.99], [0.86, 1.06], [0, 1.08], '!'],
        [-2.2, [0.9, 0.26], [1.02, 0.55], [0.96, 0.9], [0.84, 0.97], [0, 0.99], '!'],
        [-2.5, [0.8, 0.38], [0.93, 0.56], [0.87, 0.8], [0.76, 0.86], [0, 0.88], '!']
      ],
      {
        creases: [0, 1, 2, 3],
        n: [2, 2, 1, 1],
        nz: 14,
        col: (k) => (k > 0.66 ? SHEEN : COAL),
        tone: (k) => (k > 0.66 ? 0.12 : 0.24),
        cap: 'both',
        capCol: COAL,
        arch: [
          { z: F, y: 0.4, r: 0.475, h: 0.44, e: 3, n: 8 },
          { z: B, y: 0.4, r: 0.455, h: 0.44, e: 3, n: 8 },
          { z: D, y: 0.4, r: 0.455, h: 0.44, e: 3, n: 8 }
        ]
      }
    )
    for (const a of [0, 1, 2]) S.arch(a, bold, { deep: 0.22, dark: DARK, tone: 0.4 })
    S.long(1, mid)
    S.long(2, bold)
    S.long(3, bold)
    S.rim('front', bold)
    S.rim('rear', bold)
    S.long(0, mid, F - 0.5, B + 0.48)
    // a stick of graphite chips; it does not dent
    for (let i = 0; i < 7; i++) {
      const z = 2.02 - i * 0.62 - g.r() * 0.25,
        l = 0.12 + g.r() * 0.2
      S.patch({
        z: [z, z - l],
        k: [
          [
            [z, 2],
            [z - l * 0.4, 1.9 - g.r() * 0.08, 1],
            [z - l, 2]
          ],
          [
            [z, 2],
            [z - l * 0.6, 2.35 + g.r() * 0.3, 1],
            [z - l, 2]
          ]
        ],
        col: CHALK,
        nz: 4,
        nk: 1,
        tone: -0.12,
        sides: [i % 2 ? 1 : -1],
        line: fine
      })
    }
    // shading, three passes deep
    const clear = (z) => (Math.abs(z - F) < 0.5 || Math.abs(z - B) < 0.47 || Math.abs(z - D) < 0.47 ? [1.02, 1.9] : null)
    S.shade({ k: [0.05, 1.9], z: [2.25, -2.45], gap: 0.07, slant: 0.2, bend: 1, pen: hair, gate: clear, clump: 0.15 })
    S.shade({ k: [0.4, 1.5], z: [2.2, -2.4], gap: 0.14, slant: -0.24, bend: 1, pen: hair, gate: clear })
    S.shade({ k: [3.05, 3.9], z: [-1.75, -2.45], gap: 0.07, slant: 0.12, bend: 1, pen: fine })
    // louvres, rivets, roundel
    for (let i = 0; i < 8; i++) {
      const z = 0.94 - i * 0.075
      S.trace(
        [
          [1.2, z],
          [1.78, z - 0.05]
        ],
        { ...mid, over: 0 }
      )
    }
    for (let i = 0; i < 16; i++) {
      const z = 2.0 - i * 0.27
      S.trace(
        [
          [1.92, z],
          [1.92, z - 0.02]
        ],
        { ...mid, rank: 3, over: 0 }
      )
    }
    S.spot(1.52, -0.02, 0.2, { col: CHALK, pen: bold, seg: 13, tone: -0.4, mat: 'sign' })
    S.label(1.52, -0.02, () => g.text('6B', 0, -0.095, 0.012, 0.19, { ...bold, dbl: 0, rank: 1 }))
    // the face: one lamp and a set of teeth, sharpened
    g.at({ y: 0.76, z: W1 + 0.01 }, () => {
      const ring = (r, z, p, s = 14) => g.circle([0, 0, z], r, { axis: 'z', seg: s, over: 0, ...p }),
        disc = (r, z, c, t = 0) =>
          g.face(
            Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * r, Math.sin((i / 14) * TAU) * r, z]),
            c,
            { shard: 9, tone: t }
          )
      g.at({ pitch: Math.PI / 2 }, () => {
        g.lathe(
          [
            [0.33, 0],
            [0.33, 0.05],
            [0.3, 0.07]
          ],
          IRON,
          { seg: 14, lines: false, tone: 0.2 }
        )
        g.lathe(
          [
            [0.17, 0.05],
            [0.19, 0.14],
            [0.17, 0.15]
          ],
          IRON,
          { seg: 12, lines: false, tone: 0.1 }
        )
      })
      disc(0.3, 0.07, DARK, 0.3)
      disc(0.17, 0.15, LAMP, -0.15)
      ring(0.335, 0.05, bold)
      ring(0.19, 0.155, { ...bold, dbl: 0.8 })
      ring(0.1, 0.16, fine, 9)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU
        g.circle([Math.cos(a) * 0.265, Math.sin(a) * 0.265, 0.075], 0.014, { axis: 'z', seg: 4, ...fine, over: 0 })
      }
    })
    mir((q) => {
      for (let i = 0; i < 4; i++)
        g.line([q * 0.44, 0.98 - i * 0.075, W1 + 0.012], [q * 0.76, 0.96 - i * 0.075, W1 + 0.012], { ...bold, dbl: 0, rank: 1 })
    })
    mir((q) =>
      g.quad(
        ...(q > 0
          ? [
              [0, 0.44, 2.36],
              [0, 0.1, 2.52],
              [0.95, 0.1, 2.26],
              [0.86, 0.44, 2.28]
            ]
          : [
              [0, 0.44, 2.36],
              [-0.86, 0.44, 2.28],
              [-0.95, 0.1, 2.26],
              [0, 0.1, 2.52]
            ]),
        DARK,
        { shard: 9, tone: 0.35 }
      )
    )
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.205,
        a = Math.abs(i) / 4,
        top = [x * 0.94, 0.45, 2.37 - 0.1 * a],
        bot = [x * 1.1, 0.075, 2.64 - 0.33 * a],
        m = [lerp(top[0], bot[0], 0.62), lerp(top[1], bot[1], 0.62), lerp(top[2], bot[2], 0.62)]
      g.tube([top, m, bot], [0.046, 0.046, 0.031], IRON, { seg: 5, lines: 2, tone: 0.12, pen: mid, cap: false })
    }
    g.tube(
      [
        [-0.84, 0.46, 2.3],
        [0, 0.46, 2.4],
        [0.84, 0.46, 2.3]
      ],
      0.05,
      IRON,
      { seg: 5, lines: 2, tone: 0.1, pen: bold }
    )
    // the blower
    g.bone(7, () => {
      const c = [
        [-0.3, 1.1],
        [0.3, 1.1],
        [0.4, 1.22],
        [0.4, 1.44],
        [0.29, 1.58],
        [-0.29, 1.58],
        [-0.4, 1.44],
        [-0.4, 1.22]
      ]
      g.extrude(c, 0.66, 1.66, IRON, { shard: 9, tone: 0.18, pen: { ...mid, w: 1.7 * d } })
      for (let i = 0; i < 7; i++) {
        const z = 0.76 + i * 0.13
        g.path(
          [
            [-0.41, 1.22, z],
            [-0.41, 1.44, z],
            [-0.3, 1.59, z],
            [0.3, 1.59, z],
            [0.41, 1.44, z],
            [0.41, 1.22, z]
          ],
          { ...fine, w: 1.2 * d, over: 0 }
        )
      }
      const t = [
          [1.58, 0.36, 0.72, 1.5],
          [1.7, 0.5, 0.7, 1.62],
          [1.92, 0.5, 0.78, 1.72]
        ],
        v = (i, x, z) => [x * t[i][1], t[i][0], t[i][z ? 3 : 2]]
      for (let i = 0; i < 2; i++) {
        g.quad(v(i, -1, 1), v(i, 1, 1), v(i + 1, 1, 1), v(i + 1, -1, 1), i ? DARK : IRON, { shard: 9, tone: i ? 0.35 : 0.2 })
        g.quad(v(i, 1, 0), v(i, -1, 0), v(i + 1, -1, 0), v(i + 1, 1, 0), IRON, { shard: 9, tone: 0.28 })
        g.quad(v(i, 1, 1), v(i, 1, 0), v(i + 1, 1, 0), v(i + 1, 1, 1), IRON, { shard: 9, tone: 0.2 })
        g.quad(v(i, -1, 0), v(i, -1, 1), v(i + 1, -1, 1), v(i + 1, -1, 0), IRON, { shard: 9, tone: 0.2 })
      }
      g.quad(v(2, -1, 1), v(2, 1, 1), v(2, 1, 0), v(2, -1, 0), SHEEN, { shard: 9, tone: 0.06 })
      for (const i of [1, 2]) g.path([v(i, -1, 1), v(i, 1, 1), v(i, 1, 0), v(i, -1, 0)], { ...bold, closed: true })
      mir((x) => {
        for (const z of [0, 1]) {
          g.line(v(1, x, z), v(2, x, z), bold)
          g.line(v(0, x, z), v(1, x, z), mid)
        }
      })
      for (let i = -1; i <= 1; i++)
        g.at({ x: i * 0.31, y: 1.81, z: 1.675, pitch: 0.43 - 0.86 }, () => {
          g.face(
            Array.from({ length: 10 }, (_, k) => [Math.cos((k / 10) * TAU) * 0.125, Math.sin((k / 10) * TAU) * 0.09, 0.02]),
            CHALK,
            { shard: 9, tone: -0.05 }
          )
          g.circle([0, 0, 0.026], 0.13, { axis: 'z', ry: 0.095, seg: 11, ...bold, dbl: 0, over: 0 })
          g.line([-0.12, 0, 0.03], [0.12, 0.01, 0.03], mid)
        })
      for (let i = 0; i < 9; i++) g.line([-0.44 + i * 0.1, 1.6, 0.7], [-0.4 + i * 0.1, 1.88, 0.765], { ...fine, over: 0 })
      for (const [y, r] of [
        [1.2, 0.09],
        [1.46, 0.12]
      ]) {
        g.circle([0, y, 1.7], r, { axis: 'z', seg: 9, ...bold, dbl: 0, over: 0 })
        g.circle([0, y, 1.7], r * 0.4, { axis: 'z', seg: 5, ...fine, over: 0 })
      }
      mir((q) => g.line([q * 0.09, 1.2, 1.7], [q * 0.12, 1.46, 1.7], { ...bold, dbl: 0 }))
    })
    // the cabin, after the hacksaw
    const C = hull(
      g,
      [
        [0.22, [0.8, 1.0], [0.8, 1.09], [0, 1.13], '!'],
        [-0.06, [0.8, 1.0], [0.7, 1.43], [0, 1.48], '!'],
        [-0.98, [0.8, 1.0], [0.7, 1.44], [0, 1.49], '!'],
        [-1.8, [0.8, 0.94], [0.77, 1.03], [0, 1.06], '!']
      ],
      { creases: [0, 1], n: [3, 2], nz: 8, col: (k) => (k > 0.55 ? SHEEN : COAL), tone: (k) => (k > 0.55 ? 0.1 : 0.26) }
    )
    C.long(1, bold)
    C.rib(-0.06, bold, 0, 2)
    C.rib(-0.98, bold, 0, 2)
    C.rib(0.2, mid, 1, 2)
    C.patch({ z: [-0.12, -0.5], k: [0.56, 0.8], col: LAMP, nz: 2, nk: 1, line: { ...bold, dbl: 0 }, tone: -0.1 })
    C.patch({
      z: [-0.58, -0.92],
      k: [
        0.56,
        [
          [-0.58, 0.8],
          [-0.92, 0.72]
        ]
      ],
      col: LAMP,
      nz: 2,
      nk: 1,
      line: { ...bold, dbl: 0 },
      tone: -0.1
    })
    C.patch({ z: [0.06, -0.01], k: [1.1, 1.94], col: LAMP, nz: 1, nk: 2, line: { ...bold, dbl: 0 }, tone: -0.1 })
    C.shade({
      k: [0.02, 0.98],
      z: [0.1, -1.6],
      gap: 0.075,
      slant: 0.14,
      bend: 1,
      pen: fine,
      gate: (z) => (z > -0.95 && z < -0.08 ? [0.05, 0.5] : null)
    })
    for (let i = 0; i < 6; i++) {
      const z = -1.1 - i * 0.1
      C.trace(
        [
          [1.12, z],
          [2, z]
        ],
        { ...mid, over: 0.02 }
      )
    }
    C.shade({ k: [1.05, 1.95], z: [-0.12, -0.94], gap: 0.07, slant: 0.16, bend: 1, pen: hair })
    mir((q) => {
      for (const e of [-0.045, 0.045]) g.circle([q * 0.3 + e, 1.365, 0.075], 0.022, { axis: 'z', seg: 5, ...bold, dbl: 0, over: 0 })
    })
    // chimneys with lids
    mir((q) => {
      const x = q * 0.84,
        z = -1.3
      g.lathe(
        [
          [0.15, 0.9],
          [0.15, 1.12],
          [0.115, 1.16],
          [0.115, 1.78],
          [0.19, 1.92],
          [0.19, 1.98],
          [0.14, 1.98],
          [0.11, 1.84]
        ],
        IRON,
        { x, z, seg: 10, rings: [1, 3, 5, 6], tone: 0.22, pen: mid }
      )
      for (const s of [1, -1]) {
        g.line([x + s * 0.115, 1.17, z], [x + s * 0.115, 1.78, z], bold)
        g.line([x + s * 0.115, 1.78, z], [x + s * 0.19, 1.92, z], { ...bold, dbl: 0 })
      }
      for (let i = 0; i < 9; i++)
        g.line([x + 0.02 + 0.08 * g.r(), 1.2 + i * 0.065, z - 0.112], [x + 0.095, 1.24 + i * 0.065, z - 0.06], { ...fine, over: 0 })
      g.bone(q > 0 ? 8 : 9, () => {
        g.lathe(
          [
            [0, 1.99],
            [0.175, 1.995],
            [0.17, 2.02],
            [0, 2.03]
          ],
          IRON,
          { x, z: z - 0.02, seg: 10, rings: [1], tone: 0.1, pen: { ...mid, w: 1.8 * d } }
        )
        g.line([x, 2.03, z + 0.12], [x, 2.02, z + 0.22], bold)
      })
    })
    // the back, which is what most people see
    g.at({ y: 0.62, z: -2.512, yaw: Math.PI }, () => {
      g.material('sign', () =>
        g.face(
          Array.from({ length: 15 }, (_, i) => [Math.cos((i / 15) * TAU) * 0.225, Math.sin((i / 15) * TAU) * 0.225, 0.004]),
          CHALK,
          { shard: 9, tone: -0.55 }
        )
      )
      g.circle([0, 0, 0.01], 0.23, { axis: 'z', seg: 15, ...bold, dbl: 0.8, over: 0 })
      g.text('6B', 0, -0.125, 0.016, 0.25, { ...bold, dbl: 0, rank: 0, w: 1.75 * d })
      mir((q) => {
        g.quad(
          [q * 0.55 - 0.2, 0.05, 0.004],
          [q * 0.55 + 0.2, 0.05, 0.004],
          [q * 0.55 + 0.2, 0.125, 0.004],
          [q * 0.55 - 0.2, 0.125, 0.004],
          RED,
          { shard: 9, tone: -0.5 }
        )
        g.path(
          [
            [q * 0.55 - 0.2, 0.05, 0.01],
            [q * 0.55 + 0.2, 0.05, 0.01],
            [q * 0.55 + 0.2, 0.125, 0.01],
            [q * 0.55 - 0.2, 0.125, 0.01]
          ],
          { ...bold, dbl: 0, closed: true }
        )
        for (let i = 0; i < 7; i++)
          g.line([q * 0.36 + q * i * 0.055, -0.2, 0.008], [q * 0.36 + q * (i * 0.055 + 0.05), 0.02, 0.008], {
            ...fine,
            w: 1.1 * d,
            over: 0
          })
      })
    })
    for (let i = 0; i < 6; i++)
      wheel(g, i + 1, this.wheels[i], {
        w: 0.36,
        rim: 0.56,
        dish: 0.08,
        style: 'bolts',
        spokes: 6,
        disc: 0x8f8c97,
        tyre: 0x3f3c47,
        tone: 0.3,
        seg: 13,
        pen: { ...pen, w: 1.6 * d }
      })
    // and the dust it leaves on everything
    shadow(
      g,
      [
        [2.6, 0.4],
        [2.25, 0.98],
        [-2.3, 0.98],
        [-2.55, 0.85]
      ],
      { z: [2.6, -2.55], gap: 0.07, pen: { ...fine, w: 1.35 * d }, tone: 0.45, col: 0x55525e }
    )
    g.bone(10, () => {
      for (let i = 0; i < 26; i++) {
        const a = g.r() * TAU,
          x = Math.sin(a) * (1.05 + g.r() * 0.45),
          z = Math.cos(a) * (2.5 + g.r() * 0.5) - 0.2
        g.line([x, 0.03, z], [x + 0.03 * g.r(), 0.03, z + 0.05], { ...fine, w: (1 + g.r()) * d, over: 0 })
      }
    })
  }
}
