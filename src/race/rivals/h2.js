// 2H, "Grand Arc". Drawn in 1934 with a French curve, which is still on it, and never once with a ruler. The scarf is shut in the door.
import { drop, hull, outline, plate, pod, shadow, stroke, wheel } from './loft.js'
const F = 1.34,
  B = -1.22,
  PAPER = 0xdfe9ee,
  BAND = 0xffffff,
  GLASS = 0x9fb8c6,
  DARK = 0x66646f,
  PERSPEX = 0xf0d9a4,
  SILK = 0xd6503f
export default {
  wheels: [
    [0.77, 0.345, F, 0.345],
    [-0.77, 0.345, F, 0.345],
    [0.7, 0.33, B, 0.33],
    [-0.7, 0.33, B, 0.33]
  ],
  steer: [2, 0.7],
  flat: 0.46,
  hatch: [1.2, 0.85, 0.6],
  piv: { 7: [0.56, 0.95, -0.4] },
  long: [2.33, -2.5],
  notes: [
    ['NOT A FLAG', [0.62, 1.0, -0.6], [1.95, 0.9]],
    ['STILL ATTACHED', [0, 1.5, -2.2], [2.05, -2.0]],
    ['A FLICK OF THE WRIST', [0.5, 0.45, -2.5], [1.2, -3.3]]
  ],
  move: 'if (b == 7) { float s = max(0., uPiv[7].z - p.z); p.x += .15 * s * sin(s * 4.6 - t * 12.); p.y += .10 * s * sin(s * 3.9 - t * 9.5 + 1.) + .05 * s; }',
  draw(g, R) {
    const d = R.dark,
      pen = { wob: 0.3, over: 0.03, dbl: 0 },
      bold = { ...pen, w: 2.5 * d, rank: 0 },
      mid = { ...pen, w: 1.6 * d, rank: 1 },
      fine = { ...pen, w: 1.15 * d, rank: 2 },
      hair = { ...pen, w: 0.95 * d, rank: 3 },
      mir = (f) => {
        f(1)
        f(-1)
      }
    // one long drop: prow, bonnet, cabin, boat tail
    const S = hull(
      g,
      [
        [2.33, [0.01, 0.36], [0.012, 0.48], [0.012, 0.6], [0.01, 0.68], [0, 0.72]],
        [2.27, [0.05, 0.27], [0.07, 0.46], [0.068, 0.66], [0.045, 0.78], [0, 0.815]],
        [2.05, [0.13, 0.21], [0.17, 0.46], [0.17, 0.7], [0.105, 0.845], [0, 0.885]],
        [1.5, [0.24, 0.18], [0.3, 0.46], [0.29, 0.74], [0.17, 0.89], [0, 0.935]],
        [0.85, [0.37, 0.17], [0.42, 0.46], [0.4, 0.77], [0.24, 0.92], [0, 0.965]],
        [0.58, [0.43, 0.17], [0.47, 0.46], [0.455, 0.79], [0.3, 0.955], [0, 1.0]],
        [0.25, [0.48, 0.17], [0.53, 0.46], [0.51, 0.81], [0.38, 1.1], [0, 1.175]],
        [-0.1, [0.52, 0.17], [0.57, 0.46], [0.55, 0.82], [0.4, 1.19], [0, 1.285]],
        [-0.65, [0.53, 0.17], [0.58, 0.46], [0.56, 0.81], [0.385, 1.15], [0, 1.25]],
        [-1.25, [0.47, 0.18], [0.52, 0.44], [0.5, 0.74], [0.32, 0.97], [0, 1.055]],
        [-1.85, [0.31, 0.21], [0.35, 0.42], [0.33, 0.6], [0.2, 0.72], [0, 0.765]],
        [-2.3, [0.12, 0.25], [0.14, 0.37], [0.13, 0.46], [0.08, 0.51], [0, 0.53]],
        [-2.5, [0.01, 0.29], [0.012, 0.33], [0.012, 0.36], [0.01, 0.38], [0, 0.39]]
      ],
      { n: [1, 3, 3, 3], nz: 26, col: PAPER }
    )
    S.long(4, bold, 2.33, -0.3)
    S.long(4, mid, -0.3, -2.45)
    S.long(0.2, mid, 0.5, -0.9)
    // a bright band from prow to tail, dropping as it goes
    const lo = [
        [2.3, 1.9],
        [0.6, 2.02],
        [-0.8, 1.9],
        [-2.42, 1.75]
      ],
      hi = lo.map(([z, k]) => [z, k + 0.24])
    S.patch({ z: [2.28, -2.4], k: [lo, hi], col: BAND, nz: 18, nk: 1, tone: -0.1 })
    S.long(lo, mid, 2.28, -2.4, { lift: 0.018 })
    S.long(hi, mid, 2.28, -2.4, { lift: 0.018 })
    S.long(
      lo.map(([z, k]) => [z, k + 0.12]),
      hair,
      2.2,
      -2.2,
      { lift: 0.018 }
    )
    // the grille is only the prow, combed
    for (const z of [2.31, 2.27, 2.22, 2.16, 2.09, 2.01, 1.92]) S.rib(z, { ...fine, w: 1.3 * d }, 0.3, 3.5)
    // portholes: three for the engine, four for the passengers, two to look forward through, two to look back
    for (const [z, r] of [
      [1.42, 0.05],
      [1.18, 0.058],
      [0.92, 0.066]
    ])
      S.spot(3.05, z, r, { col: DARK, tone: 0.25, pen: fine, seg: 9 })
    for (const [z, r, k] of [
      [0.0, 0.135, 2.62],
      [-0.36, 0.115, 2.6],
      [-0.68, 0.095, 2.56],
      [-0.95, 0.075, 2.5]
    ]) {
      S.spot(k, z, r, { col: GLASS, pen: { ...mid, w: 1.9 * d }, seg: 12, tone: 0.12 })
      S.spot(k, z, r * 0.72, { pen: hair, seg: 9 })
      S.label(k, z, () => g.line([-r * 0.4, -r * 0.1, 0.01], [r * 0.1, r * 0.45, 0.01], hair))
    }
    S.spot(3.42, 0.32, 0.15, { col: GLASS, pen: { ...mid, w: 2 * d }, seg: 14, ry: 0.16, tone: 0.1 })
    S.spot(3.42, 0.32, 0.115, { pen: hair, seg: 10, ry: 0.122 })
    S.spot(3.4, -1.28, 0.105, { col: GLASS, pen: { ...mid, w: 1.9 * d }, seg: 12, tone: 0.16, ry: 0.125 })
    // door, bonnet, boot: arcs like everything else
    S.trace(
      [
        [1.95, 0.46],
        [1.2, 0.4],
        [0.5, 0.16]
      ],
      fine,
      { smooth: true }
    )
    S.trace(
      [
        [2.1, -0.42],
        [1.3, -0.62],
        [0.5, -0.5]
      ],
      fine,
      { smooth: true }
    )
    S.trace(
      [
        [2.1, 0.62],
        [3.2, 0.66],
        [4, 0.72]
      ],
      fine,
      { smooth: true }
    )
    S.long(
      [
        [2.2, 3.5],
        [0.7, 3.3]
      ],
      hair,
      2.1,
      0.74
    )
    S.trace(
      [
        [2.3, -1.62],
        [3.3, -1.5],
        [4, -1.52]
      ],
      fine,
      { smooth: true }
    )
    S.trace(
      [
        [1.55, -0.18],
        [1.55, -0.3]
      ],
      { ...mid, w: 2 * d },
      { sides: [1, -1] }
    )
    // front fenders: a drop each, the tail running down into the board
    const FF = pod(g, {
      z: [2.24, -0.42],
      x: [
        [2.24, 0.7],
        [1.3, 0.755],
        [-0.42, 0.74]
      ],
      y: [
        [2.24, 0.4],
        [1.3, 0.36],
        [0.3, 0.29],
        [-0.42, 0.25]
      ],
      w: (t) => 0.2 * drop(t, 0.36) ** 0.8,
      up: (t) => 0.515 * drop(t, 0.35),
      dn: (t) => 0.21 * drop(t, 0.4) ** 0.6,
      e: 2.1,
      n: 14,
      nz: 18,
      ease: 1.7,
      arc: [0.25, 3.5],
      mirror: true,
      col: PAPER,
      arch: [{ z: F, y: 0.335, r: 0.375, n: 9 }]
    })
    FF.arch(0, { ...mid, w: 2 * d }, { deep: 0.12 })
    FF.long(2, bold, 2.2, -0.4)
    FF.long(
      [
        [1.0, 1.0],
        [0.2, 1.25],
        [-0.4, 1.5]
      ],
      mid,
      0.95,
      -0.38
    )
    for (const k of [1.42, 1.55, 1.68])
      FF.long(
        [
          [1.6, k - 0.05],
          [0.6, k],
          [-0.3, k + 0.12]
        ],
        fine,
        k === 1.55 ? 1.75 : 1.5,
        k === 1.55 ? 0.1 : 0.3
      )
    FF.shade({ k: [2.15, 3.2], z: [1.95, -0.2], gap: 0.09, slant: 0.2, pen: hair })
    // rear fenders: wheels under a skirt, tails drawn together, each finished with a flick of the wrist
    const RF = pod(g, {
      z: [0.18, -2.5],
      x: [
        [0.18, 0.72],
        [-0.9, 0.765],
        [-1.7, 0.7],
        [-2.5, 0.5]
      ],
      y: [
        [0.18, 0.3],
        [-0.9, 0.36],
        [-2.5, 0.31]
      ],
      w: (t) => 0.2 * drop(t, 0.36) ** 0.8,
      up: (t) => 0.51 * drop(t, 0.4),
      dn: (t) => 0.24 * drop(t, 0.4) ** 0.5,
      e: 2.1,
      n: 14,
      nz: 18,
      ease: 1.5,
      arc: [0.2, 3.5],
      mirror: true,
      col: PAPER
    })
    RF.long(2, bold, 0.16, -2.48)
    RF.long(0.42, mid, -0.05, -2.4)
    RF.trace(
      [
        [0.42, B + 0.42],
        [1.0, B + 0.36],
        [1.42, B + 0.2],
        [1.55, B],
        [1.42, B - 0.2],
        [1.0, B - 0.38],
        [0.42, B - 0.46]
      ],
      mid,
      { smooth: true }
    )
    for (const k of [0.72, 0.86, 1.0])
      RF.long(
        [
          [0, k],
          [-1.2, k],
          [-2.3, k + 0.15]
        ],
        fine,
        k === 0.86 ? -0.02 : -0.12,
        k === 0.86 ? -2.3 : -2.1
      )
    RF.shade({ k: [2.2, 3.2], z: [-0.1, -2.1], gap: 0.09, slant: -0.2, pen: hair })
    RF.shade({ k: [0.35, 0.68], z: [-0.2, -2.1], gap: 0.07, slant: 0.08, bend: 1, pen: hair })
    mir((q) => {
      const P = []
      for (let i = 0; i <= 13; i++) {
        const a = i * 0.62,
          r = 0.115 * (1 - i / 15)
        P.push([q * (0.5 - i * 0.004), 0.31 + 0.115 - Math.cos(a) * r, -2.47 - Math.sin(a) * r * 0.9 + 0.01])
      }
      g.path(P, { ...mid, w: 2 * d, over: 0 })
      RF.label(
        1.9,
        -2.12,
        () => {
          g.face(
            Array.from({ length: 9 }, (_, i) => [Math.cos((i / 9) * 6.283) * 0.05, Math.sin((i / 9) * 6.283) * 0.05, 0.01]),
            0xdd6c5c,
            { shard: 9, tone: -0.35 }
          )
          g.circle([0, 0, 0.015], 0.055, { axis: 'z', seg: 9, ...fine, over: 0 })
        },
        { sides: [q], up: [0, 1, 0] }
      )
    })
    // running board, lamps
    mir((q) => {
      const b = [
        [0.5, 0.26, 0.75],
        [0.86, 0.26, 0.6],
        [0.88, 0.26, -0.35],
        [0.5, 0.26, -0.5]
      ].map(([x, y, z]) => [q * x, y, z])
      g.quad(...(q > 0 ? b : b.reverse()), PAPER, { shard: 9 })
      g.line([q * 0.88, 0.265, 0.62], [q * 0.89, 0.265, -0.2], mid)
    })
    const L = pod(g, {
      z: [2.14, 1.4],
      x: 0.385,
      y: 0.68,
      w: (t) => 0.115 * drop(t, 0.26),
      up: (t) => 0.115 * drop(t, 0.26),
      dn: (t) => 0.115 * drop(t, 0.26),
      n: 10,
      nz: 7,
      mirror: true,
      col: BAND,
      tone: -0.1
    })
    L.long(2, mid, 2.05, 1.45)
    L.long(1, fine, 2.05, 1.5)
    mir((q) => {
      g.circle([q * 0.385, 0.68, 2.09], 0.098, { axis: 'z', seg: 12, ...mid, w: 1.9 * d, over: 0 })
      g.circle([q * 0.385, 0.68, 2.12], 0.06, { axis: 'z', seg: 8, ...fine, over: 0 })
      g.line([q * 0.385 - 0.06, 0.64, 2.12], [q * 0.385 + 0.04, 0.735, 2.12], hair)
    })
    // the French curve
    const E = outline(
        [
          [-0.2, 1.22],
          [-0.75, 1.325],
          [-1.3, 1.36],
          [-1.8, 1.46],
          [-2.15, 1.555],
          [-2.42, 1.46],
          [-2.5, 1.24],
          [-2.36, 1.06],
          [-2.1, 0.98],
          [-1.85, 0.84],
          [-1.62, 0.72]
        ],
        3
      ),
      hole = (P, n = 3) => {
        const O = outline(P, n, true)
        for (const q of [1, -1]) {
          let a = 0
          O.forEach((p, i) => {
            const r = O[(i + 1) % O.length]
            a += -p[0] * r[1] + r[0] * p[1]
          })
          const W = (a * q > 0 ? O : [...O].reverse()).map(([z, y]) => [q * 0.02, y, z])
          g.face(W, BAND, { shard: 9, tone: -0.12 })
        }
        stroke(
          g,
          [...O, O[0]].map(([z, y]) => [0, y, z]),
          { ...mid, over: 0 }
        )
      }
    plate(g, [...E, [-1.3, 0.95], [-0.7, 1.15]], PERSPEX, {})
    stroke(
      g,
      E.map(([z, y]) => [0, y, z]),
      { ...bold, over: 0.02 }
    )
    hole([
      [-2.2, 1.42],
      [-2.37, 1.3],
      [-2.3, 1.16],
      [-2.13, 1.14],
      [-2.06, 1.28]
    ])
    hole(
      [
        [-1.9, 1.32],
        [-1.5, 1.26],
        [-1.12, 1.22],
        [-1.45, 1.17],
        [-1.85, 1.12],
        [-1.98, 1.2]
      ],
      2
    )
    // the scarf
    g.bone(7, () => {
      const N = 14,
        at = (i) => {
          const s = i / N
          return [0.57 + 0.2 * s, 0.92 + 0.06 * s, -0.4 - 1.6 * s]
        },
        h = 0.075
      for (let i = 0; i < N; i++) {
        const a = at(i),
          b = at(i + 1),
          Q = [
            [a[0], a[1] - h, a[2]],
            [b[0], b[1] - h, b[2]],
            [b[0], b[1] + h, b[2]],
            [a[0], a[1] + h, a[2]]
          ]
        g.quad(...Q, SILK, { shard: 9, both: true, tone: i % 3 === 2 ? 0.05 : -0.3 })
      }
      for (const y of [-h, h])
        g.path(
          Array.from({ length: N + 1 }, (_, i) => {
            const p = at(i)
            return [p[0], p[1] + y, p[2]]
          }),
          { ...mid, over: 0 }
        )
      const e = at(N)
      g.line([e[0], e[1] - h, e[2]], [e[0], e[1] + h, e[2]], { ...mid, over: 0 })
      for (let i = 0; i < 5; i++) {
        const y = e[1] - h + (i / 4) * 2 * h
        g.line([e[0], y, e[2]], [e[0], y - 0.01, e[2] - 0.11], { ...fine, over: 0 })
      }
    })
    S.label(1.1, -0.62, () => g.text('2H', 0, -0.09, 0, 0.19, { ...mid, w: 1.9 * d }))
    S.label(3.5, 1.5, (_, q) => q > 0 && g.text('2H', 0, -0.1, 0, 0.2, { ...mid, w: 1.9 * d }), { up: [0, 0, 1] })
    for (let i = 0; i < 4; i++)
      wheel(
        g,
        i + 1,
        this.wheels[i],
        i < 2
          ? { w: 0.2, rim: 0.6, style: 'disc', spokes: 8, white: 1, seg: 15, pen: { ...pen, w: 1.7 * d } }
          : { w: 0.15, style: 'none', seg: 10, pen: { ...pen, w: 1.2 * d, rank: 2 } }
      )
    shadow(
      g,
      [
        [2.3, 0.1],
        [1.9, 0.75],
        [1.2, 0.9],
        [-1.2, 0.9],
        [-2, 0.7],
        [-2.5, 0.4]
      ],
      { z: [2.3, -2.5], gap: 0.12, pen: { ...fine, w: 1.3 * d }, tone: 0.18, col: 0x9d9fa9 }
    )
  }
}
