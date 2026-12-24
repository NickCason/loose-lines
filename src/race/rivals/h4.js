// 4H, "Hairline". A set square on a needle, between two rulers. Everything is ruled, hardly anything is shaded, and the construction lines were never rubbed out.
import { drop, hull, plate, pod, shadow, wheel } from './loft.js'
const F = 1.24,
  B = -1.34,
  PAPER = 0xf7f5ef,
  GLASS = 0xc6dde8,
  PERSPEX = 0xc4e2d6,
  DARK = 0x77757f,
  RED = 0xd8776a
export default {
  wheels: [
    [0.77, 0.3, F, 0.3],
    [-0.77, 0.3, F, 0.3],
    [0.77, 0.31, B, 0.31],
    [-0.77, 0.31, B, 0.31]
  ],
  steer: [2, 0.4],
  flat: 0.42,
  hatch: [1.5, 0.75, 0.32],
  piv: { 7: [0, 1.17, -1.98] },
  long: [2.48, -2.42],
  notes: [
    ['PLUMB', [0.02, 0.85, -1.98], [1.95, -1.1]],
    ['THESE STAY IN', [0, 1.72, -2.55], [2.15, -2.7]],
    ['SHARPENED DAILY', [0.02, 0.32, 2.4], [1.15, 2.5]]
  ],
  // the plumb line in the set square: it knows which way is down
  // the plumb bob swings on its string
  move: (S, piv, t) => S.x(7, piv[7], 0.24 * Math.sin(t * 3.7) + 0.07 * Math.sin(t * 9.1)),
  draw(g, R) {
    const d = R.dark,
      pen = { wob: 0.15, over: 0.06, dbl: 0 },
      bold = { ...pen, w: 2.5 * d, rank: 0 },
      mid = { ...pen, w: 1.7 * d, rank: 1 },
      fine = { ...pen, w: 1.25 * d, rank: 2 },
      hair = { ...pen, w: 1.05 * d, rank: 3 },
      mir = (f) => {
        f(1)
        f(-1)
      }
    // two rulers: the wheels live inside
    const P = hull(
      g,
      [
        [1.98, [0.79, 0.19], [0.8, 0.215], [0.785, 0.235], [0.755, 0.235], [0.74, 0.215], [0.73, 0.19]],
        [1.82, [0.86, 0.13], [0.88, 0.25], [0.83, 0.335], [0.715, 0.335], [0.665, 0.265], [0.65, 0.13]],
        [1.55, [0.93, 0.1], [0.945, 0.31], [0.88, 0.495], [0.685, 0.495], [0.605, 0.33], [0.58, 0.12]],
        [1.2, [0.945, 0.1], [0.96, 0.36], [0.895, 0.62], [0.67, 0.62], [0.585, 0.38], [0.56, 0.12]],
        [0.6, [0.935, 0.1], [0.95, 0.35], [0.88, 0.51], [0.685, 0.51], [0.605, 0.36], [0.58, 0.12]],
        [-0.1, [0.915, 0.1], [0.93, 0.33], [0.865, 0.42], [0.71, 0.42], [0.64, 0.34], [0.62, 0.12]],
        [-0.8, [0.935, 0.1], [0.95, 0.36], [0.88, 0.525], [0.685, 0.525], [0.605, 0.37], [0.58, 0.12]],
        [-1.32, [0.945, 0.1], [0.96, 0.38], [0.895, 0.645], [0.67, 0.645], [0.585, 0.4], [0.56, 0.12]],
        [-1.95, [0.92, 0.14], [0.94, 0.37], [0.86, 0.525], [0.7, 0.525], [0.62, 0.385], [0.6, 0.16]],
        [-2.42, [0.86, 0.3], [0.865, 0.36], [0.81, 0.39], [0.72, 0.39], [0.67, 0.36], [0.665, 0.3]]
      ],
      {
        creases: [1, 2, 3, 4],
        n: [2, 1, 1, 1, 1],
        nz: 22,
        pow: 1,
        col: PAPER,
        arch: [
          { z: F, y: 0.08, r: 0.345, n: 8 },
          { z: B, y: 0.08, r: 0.355, n: 8 }
        ]
      }
    )
    P.arch(0, mid, { deep: 0.22, tone: 0.1 })
    P.arch(1, mid, { deep: 0.22, tone: 0.1 })
    P.long(2, bold)
    P.long(1, mid)
    P.long(3, mid, 1.9, -2.42)
    P.long(4, hair, 1.7, -2.4)
    P.long(0, mid, F - 0.35, B + 0.36)
    P.long(0, mid, 1.98, F + 0.35)
    P.long(0, mid, B - 0.36, -2.42)
    P.rib(-2.41, mid, 0, 5)
    P.rib(0.72, hair, 0, 2)
    P.rib(-0.72, hair, 0, 2)
    // graduated, every ten centimetres, numbered every fifty
    for (let i = 0; i < 41; i++) {
      const z = 1.8 - i * 0.1
      P.trace(
        [
          [2.02, z],
          [i % 5 === 3 ? 2.72 : 2.36, z]
        ],
        { ...fine, over: 0, w: (i % 5 === 3 ? 1.5 : 1.15) * d }
      )
      if (i % 5 === 3)
        P.label(2.56, z - 0.075, () => g.text(String((i + 2) / 5), 0, -0.05, 0, 0.1, { ...fine, w: 1.3 * d }), { up: [0, 0, 1] })
    }
    P.label(0.52, -0.02, () => g.text('4H', 0, -0.1, 0, 0.21, { ...mid, w: 2 * d }))
    P.label(0.55, -0.62, () => g.text('TO SCALE', 0, -0.03, 0, 0.07, { ...fine, w: 1.1 * d }))
    P.shade({ k: [0.02, 0.8], z: [0.7, -0.3], gap: 0.11, slant: 0.1, ragged: 0.6, bend: 1, pen: hair })
    P.shade({ k: [3.1, 4.7], z: [-0.6, -2.3], gap: 0.12, slant: 0.1, bend: 1, pen: hair })
    // the needle
    const N = pod(g, {
      z: [2.48, -2.4],
      y: [
        [2.48, 0.3],
        [1.6, 0.32],
        [0.4, 0.35],
        [-1, 0.36],
        [-2.4, 0.38]
      ],
      w: [
        [2.48, 0.003],
        [2.2, 0.045],
        [1.6, 0.125],
        [0.9, 0.225],
        [0.2, 0.31],
        [-0.6, 0.3],
        [-1.4, 0.19],
        [-2.4, 0.05]
      ],
      up: [
        [2.48, 0.003],
        [2.2, 0.04],
        [1.6, 0.095],
        [0.9, 0.165],
        [0.2, 0.225],
        [-0.6, 0.23],
        [-1.4, 0.19],
        [-2.4, 0.1]
      ],
      dn: [
        [2.48, 0.003],
        [2.2, 0.04],
        [1.6, 0.1],
        [0.9, 0.15],
        [0.2, 0.19],
        [-1.4, 0.18],
        [-2.4, 0.08]
      ],
      n: 12,
      nz: 16,
      ease: 1,
      col: (k, z) => (z > 2.2 ? DARK : PAPER)
    })
    N.long(2, mid, 2.48, 0.86)
    N.long(1.05, fine, 2.4, -0.4)
    N.long(2.95, fine, 2.4, -0.4)
    N.rib(2.2, mid, 0, 4)
    N.rib(1.45, hair, 0.8, 3.2)
    // a drop of water to sit in
    const C = pod(g, {
      z: [0.92, -1.35],
      y: 0.52,
      w: (t) => 0.245 * drop(t, 0.35),
      up: (t) => 0.42 * drop(t, 0.34),
      dn: 0.05,
      n: 14,
      nz: 16,
      ease: 1.7,
      arc: [0.6, 3.4],
      col: (k, z) => (z > -0.43 ? GLASS : PAPER),
      tone: (k, z) => (z > -0.43 ? 0.06 : 0)
    })
    C.rib(-0.43, mid, 0.75, 3.25)
    C.rib(0.4, fine, 0.75, 3.25)
    C.long(2, fine, 0.85, -1.3)
    C.long(1, mid, 0.9, -1.25)
    C.long(3, mid, 0.9, -1.25)
    for (const [k, a, b] of [
      [1.45, 0.3, 0.02],
      [1.5, 0.16, -0.14],
      [2.5, 0.3, 0.02],
      [2.55, 0.16, -0.14]
    ])
      C.trace(
        [
          [k + 0.25, a],
          [k - 0.2, b]
        ],
        hair
      )
    C.label(2, -0.82, () => g.text('4H', 0, -0.08, 0, 0.17, { ...mid, w: 1.8 * d }), { up: [0, 0, 1] })
    // deck between needle and rulers, blades in front, and one hairline of a tail lamp
    mir((q) => {
      g.sheet(
        (u, v) => {
          const t = q > 0 ? v : 1 - v,
            z = -2.41 + 1.95 * t
          return [q > 0 ? 0.1 + 0.55 * u : -0.65 + 0.55 * u, 0.365 + 0.1 * Math.sin(t * 1.7), z]
        },
        1,
        5,
        PAPER,
        { both: false, lu: [], lv: [q > 0 ? 0 : 1, q > 0 ? 1 : 0], pen: mid }
      )
      const M = (L) => {
        const Q = L.map(([x, y, z]) => [q * x, y, z])
        return q > 0 ? Q : Q.reverse()
      }
      g.quad(
        ...M([
          [0.1, 0.2, 1.8],
          [0.68, 0.17, 1.66],
          [0.6, 0.19, 1.2],
          [0.14, 0.2, 1.2]
        ]),
        PAPER,
        { shard: 9, both: true }
      )
      g.line([q * 0.09, 0.2, 1.8], [q * 0.7, 0.17, 1.655], mid)
      g.line([q * 0.14, 0.2, 1.2], [q * 0.6, 0.19, 1.2], fine)
      g.quad(
        ...M([
          [0.3, 0.14, 1.0],
          [0.6, 0.14, 1.0],
          [0.6, 0.14, -0.45],
          [0.3, 0.14, -0.45]
        ]),
        DARK,
        { shard: 9, tone: 0.1 }
      )
      g.quad(
        ...M([
          [0.14, 0.15, -0.45],
          [0.62, 0.15, -0.45],
          [0.62, 0.46, -0.46],
          [0.14, 0.46, -0.46]
        ]),
        DARK,
        { shard: 9, tone: 0.25 }
      )
      g.quad(
        ...M([
          [0.66, 0.17, -2.36],
          [0.06, 0.17, -2.36],
          [0.06, 0.335, -2.4],
          [0.66, 0.335, -2.4]
        ]),
        DARK,
        { shard: 9, tone: 0.12 }
      )
      g.quad(
        ...M([
          [0.66, 0.335, -2.415],
          [0.06, 0.335, -2.415],
          [0.06, 0.368, -2.415],
          [0.66, 0.368, -2.415]
        ]),
        RED,
        { shard: 9, tone: -0.45 }
      )
      g.line([q * 0.06, 0.335, -2.42], [q * 0.67, 0.335, -2.42], fine)
      g.line([q * 0.08, 0.17, -2.38], [q * 0.67, 0.17, -2.38], mid)
      for (let i = 0; i < 4; i++) {
        const x = q * (0.17 + i * 0.14)
        g.line([x, 0.33, -2.41], [x * 1.02, 0.13, -2.33], fine)
      }
      for (let i = 0; i < 5; i++) g.line([q * 0.2, 0.42 - i * 0.055, -0.44], [q * 0.6, 0.42 - i * 0.055, -0.44], hair)
    })
    // the set square: 30, 60, 90
    const A = [-0.55, 0.53],
      K = [-2.4, 0.45],
      T = [-2.4, 1.56],
      a = [-1.13, 0.64],
      k = [-2.24, 0.64],
      t = [-2.24, 1.28],
      L = (p, r, o) => g.line([0, p[1], p[0]], [0, r[1], r[0]], o),
      to = (p, r, n) => [p[0] + (r[0] - p[0]) * n, p[1] + (r[1] - p[1]) * n]
    plate(g, [A, a, t, T], PERSPEX, { edge: false })
    plate(g, [K, k, a, A], PERSPEX, { edge: false })
    plate(g, [T, t, k, K], PERSPEX, { edge: false })
    g.quad([-0.016, K[1], K[0]], [-0.016, T[1], T[0]], [0.016, T[1], T[0]], [0.016, K[1], K[0]], PERSPEX, { shard: 9, tone: 0.1 })
    g.quad([-0.016, A[1], A[0]], [0.016, A[1], A[0]], [0.016, T[1], T[0]], [-0.016, T[1], T[0]], PERSPEX, { shard: 9 })
    L(A, T, bold)
    L(T, K, bold)
    L(a, t, mid)
    L(t, k, mid)
    L(k, a, mid)
    for (let i = 1; i < 19; i++)
      mir((q) => g.line([q * 0.02, 0.5 + i * 0.05, -2.4], [q * 0.02, 0.5 + i * 0.05, i % 5 ? -2.35 : -2.31], { ...hair, over: 0 }))
    g.bone(7, () => {
      g.line([0, 1.17, -1.98], [0, 0.82, -1.98], { ...fine, over: 0 })
      g.lathe(
        [
          [0.001, 0.7],
          [0.034, 0.79],
          [0.012, 0.825]
        ],
        DARK,
        { z: -1.98, seg: 6, rings: [1], pen: fine, tone: 0.2 }
      )
    })
    // construction lines: nobody had the heart
    L(to(A, T, 1.02), to(A, T, 1.17), fine)
    L([-2.4, 1.6], [-2.4, 1.82], fine)
    L([-2.62, 1.56], [-2.3, 1.56], hair)
    L(to(A, T, -0.02), to(A, T, -0.2), hair)
    for (const [z0, z1] of [
      [2.5, 2.74],
      [2.78, 2.81],
      [2.85, 3.02]
    ])
      g.line([0, 0.3, z0], [0, 0.3, z1], { ...fine, over: 0 })
    mir((q) => {
      for (const z of [F, B]) {
        g.line([q * 0.975, 0.3, z - 0.2], [q * 0.975, 0.3, z + 0.2], hair)
        g.line([q * 0.975, 0.06, z], [q * 0.975, 0.78, z], hair)
      }
    })
    for (let i = 0; i < 4; i++)
      wheel(g, i + 1, this.wheels[i], { w: 0.17, rim: 0.74, style: 'disc', spokes: 10, seg: 14, pen: { ...pen, w: 1.6 * d } })
    shadow(
      g,
      [
        [2.3, 0.1],
        [2, 0.8],
        [1.6, 0.86],
        [-2.2, 0.84],
        [-2.5, 0.7]
      ],
      { z: [2.2, -2.45], gap: 0.17, pen: { ...hair, rank: 2 }, tone: 0.05, col: 0xc9c6c8 }
    )
  }
}
