// Street life: things to look at, and things to hit. Each function draws in the current frame, standing on y = 0, front = +Z.
import { TAU } from '../../core/math.js'
import { awning, dabs, frame, rect } from './parts.js'
const ONE = { shard: 9 },
  T = (o) => ({ toss: true, hp: 1, drag: 0.01, ...o })
const fruit = (g, x, y, z, R, c) =>
  g.lathe(
    [
      [0, y],
      [R, y + R],
      [0, y + 2 * R]
    ],
    c,
    { x, z, seg: 4, lines: false }
  )
export const crate = (g, r, c = 'plank', load) =>
  g.object(T({ kind: 'wood', name: 'CASSETTA' }), () => {
    const w = r.range(0.55, 0.8),
      h = r.range(0.32, 0.5),
      d = 0.5
    g.box(0, 0, 0, w, h, d, c, { shard: 9, pen: { w: 1.4 } })
    for (const y of [h * 0.34, h * 0.68]) g.line([-w / 2, y, d / 2 + 0.01], [w / 2, y + 0.01, d / 2 + 0.01], { rank: 2, w: 1 })
    if (load) for (let i = 0; i < 6; i++) fruit(g, ((i % 3) - 1) * w * 0.28, h - 0.06, i > 2 ? 0.12 : -0.12, 0.1, load)
  })
export const barrel = (g, r, c = 'wood') =>
  g.object(T({ kind: 'wood', hp: 2, name: 'BOTTE', solid: 'round', drag: 0.02 }), () => {
    g.lathe(
      [
        [0.3, 0],
        [0.4, 0.45],
        [0.3, 0.9],
        [0.26, 0.86],
        [0, 0.86]
      ],
      c,
      { seg: 9, rings: [2], sides: 6, pen: { w: 1.2, rank: 1 } }
    )
    for (const y of [0.2, 0.7]) g.circle([0, y, 0], 0.37, { seg: 9, w: 2, rank: 1 })
  })
export const pot = (g, r, k = 1, c = 'leaf', fl = 0) =>
  g.object(T({ kind: 'foliage', name: 'VASO', solid: 'round' }), () => {
    g.lathe(
      [
        [0.2 * k, 0],
        [0.35 * k, 0.52 * k],
        [0, 0.5 * k]
      ],
      'tile',
      { seg: 7, rings: [1], pen: { w: 1.2 } }
    )
    g.material('foliage', () => g.blob(0, 0.85 * k, 0, 0.42 * k, 0.45 * k, 0.42 * k, c, { seg: 5, leaves: 5, curl: 0.24 * k, rough: 0.5 }))
    if (fl) dabs(g, r, 6, (a, b) => [Math.sin(a * 6) * 0.4 * k, (0.65 + b * 0.5) * k, Math.cos(a * 6) * 0.4 * k], fl)
  })
/** Lemon (or orange) tree, in the ground or in a tub. */
export const citrus = (g, r, h = 3, tub, c = 'yellow', near = tub) =>
  g.object(
    { kind: 'foliage', hp: tub ? 3 : 7, drag: 0.04, solid: { w: 0.8, d: 0.8, h }, name: c === 'yellow' ? 'LIMONI' : 'ARANCE' },
    () => {
      const b = tub ? 0.7 : 0
      if (tub)
        g.lathe(
          [
            [0.42, 0],
            [0.55, 0.7],
            [0.6, 0.72],
            [0, 0.7]
          ],
          'tile',
          { seg: 8, rings: [1, 2] }
        )
      g.tube(
        [
          [0, b, 0],
          [r.range(-0.1, 0.1), h * 0.35, 0.04],
          [0, h * 0.6, 0]
        ],
        [0.13, 0.1, 0.07],
        'wood',
        { lines: 2, seg: 5 }
      )
      g.material('foliage', () => {
        g.blob(0, h * 0.73, 0, h * 0.33, h * 0.28, h * 0.33, 'leaf2', { seg: near ? 7 : 6, leaves: near ? 9 : 6, curl: 0.32, rough: 0.4 })
        if (tub) g.blob(h * 0.14, h * 0.6, h * 0.12, h * 0.2, h * 0.16, h * 0.2, 'leaf', { seg: 6, leaves: 5, curl: 0.25, rough: 0.4 })
      })
      dabs(
        g,
        r,
        near ? 5 : 9,
        (a, b) => {
          const t = a * TAU,
            e = b * 1.6 - 0.7,
            R = h * 0.31
          return [Math.sin(t) * R * Math.cos(e), h * 0.74 + Math.sin(e) * R * 0.9, Math.cos(t) * R * Math.cos(e)]
        },
        3,
        5.5
      )
      if (near)
        for (let i = 0; i < 4; i++) {
          const a = r() * TAU,
            e = r.range(-0.5, 0.8),
            R = h * 0.3
          fruit(g, Math.sin(a) * R * Math.cos(e), h * 0.72 + Math.sin(e) * R * 0.8, Math.cos(a) * R * Math.cos(e), 0.11, c)
        }
    }
  )
export const cypress = (g, r, h = 9) =>
  g.object({ kind: 'foliage', hp: 10, drag: 0.1, solid: { w: 1, d: 1, h }, name: 'CIPRESSO', detail: 0 }, () =>
    g.wonk({ h, lean: [r.range(-0.8, 0.8), r.range(-0.5, 0.5)] }, () => {
      g.tube(
        [
          [0, -0.5, 0],
          [0, 1.2, 0]
        ],
        0.17,
        'wood',
        { seg: 5, lines: 2 }
      )
      g.material('foliage', () => {
        g.blob(0, h * 0.52, 0, h * 0.105, h * 0.46, h * 0.105, 'cypress', { seg: 7, leaves: 9, curl: 0.4, rough: 0.3, freq: 1.8 })
      })
    })
  )
/** Umbrella pine: a bent trunk and a flat cloud. */
export const pine = (g, r, h = 10) =>
  g.object({ kind: 'foliage', hp: 12, drag: 0.14, solid: { w: 1, d: 1, h }, name: 'PINO', detail: 0 }, () => {
    const q = r.range(-1.8, 1.8),
      z = r.range(-1, 1)
    g.tube(
      [
        [0, -0.5, 0],
        [q * 0.3, h * 0.32, z * 0.2],
        [q * 0.5, h * 0.62, z * 0.7],
        [q, h * 0.84, z]
      ],
      [0.36, 0.27, 0.2, 0.14],
      'wood',
      { seg: 5, lines: 3 }
    )
    for (const [a, b] of [
      [-1.7, 0.5],
      [1.9, -0.4],
      [0.4, 1.6]
    ])
      g.tube(
        [
          [q * 0.5, h * 0.6, z * 0.7],
          [q + a * 0.6, h * 0.76, z + b * 0.6],
          [q + a, h * 0.86, z + b]
        ],
        [0.13, 0.1, 0.06],
        'wood',
        { seg: 4, lines: 1 }
      )
    g.material('foliage', () => {
      g.blob(q, h * 0.92, z, h * 0.34, h * 0.11, h * 0.3, 'pine', { seg: 8, leaves: 13, curl: 0.55, rough: 0.4 })
      g.blob(q - h * 0.2, h * 0.86, z + 0.6, h * 0.2, h * 0.075, h * 0.18, 'leaf2', { seg: 6, leaves: 5, curl: 0.45, rough: 0.4 })
      g.blob(q + h * 0.22, h * 0.88, z - 0.5, h * 0.19, h * 0.07, h * 0.17, 'pine', { seg: 6, leaves: 5, curl: 0.45, rough: 0.4 })
    })
  })
export const olive = (g, r, h = 4) =>
  g.object({ kind: 'foliage', hp: 8, drag: 0.08, solid: { w: 1, d: 1, h }, name: 'ULIVO' }, () => {
    g.tube(
      [
        [0, -0.4, 0],
        [0.25, h * 0.2, 0.1],
        [-0.1, h * 0.38, 0],
        [0.2, h * 0.55, 0.1]
      ],
      [0.32, 0.24, 0.17, 0.1],
      'wood',
      { seg: 5, lines: 3 }
    )
    g.material('foliage', () => {
      for (let i = 0; i < 2; i++)
        g.blob((i - 0.5) * h * 0.3 + r.range(-0.2, 0.2), h * r.range(0.6, 0.78), r.range(-0.5, 0.5), h * 0.27, h * 0.2, h * 0.25, 'olive', {
          seg: 6,
          leaves: 7,
          curl: 0.3,
          rough: 0.5
        })
    })
  })
export const palm = (g, r, h = 7) =>
  g.object({ kind: 'foliage', hp: 9, drag: 0.08, solid: { w: 0.9, d: 0.9, h }, name: 'PALMA', detail: 0 }, () => {
    const q = r.range(-1.6, 1.6),
      top = [q, h, r.range(-0.6, 0.6)]
    g.tube([[0, -0.4, 0], [q * 0.1, h * 0.3, 0], [q * 0.45, h * 0.66, top[2] * 0.5], top], [0.34, 0.24, 0.2, 0.24], 'plank', {
      seg: 6,
      lines: 2
    })
    for (let k = 1; k < 9; k++) {
      const t = k / 9
      g.circle([q * t * t, h * t, top[2] * t * t], 0.26, { seg: 6, w: 1, rank: 2, a1: 3.4 })
    }
    g.material('foliage', () => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + r() * 0.3,
          l = r.range(2.3, 3.2),
          up = r.range(0.3, 1.1),
          s = Math.sin(a),
          c = Math.cos(a),
          F = (u, v) => {
            const d = u * l,
              y = up * Math.sin(u * 2.2) - u * u * 2.3,
              w = (v - 0.5) * 0.95 * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI * 0.93)
            return [top[0] + s * d + c * w, top[1] + y - Math.abs(v - 0.5) * 0.5 * u, top[2] + c * d - s * w]
          }
        g.sheet(F, 4, 2, i % 3 ? 'leaf2' : 'leaf', { lu: [], lv: [0.5], pen: { w: 1.5, rank: 1 } })
        for (let k = 2; k < 8; k++) for (const v of [0, 1]) g.line(F(k / 8 - 0.07, 0.5), F(k / 8, v), { rank: 2, w: 0.9, over: 0.08 })
      }
    })
    for (let i = 0; i < 5; i++) fruit(g, top[0] + Math.sin(i * 1.3) * 0.3, top[1] - 0.5, top[2] + Math.cos(i * 1.3) * 0.3, 0.13, 'orange')
  })
export const bush = (g, r, k = 1, c = 'leaf', fl = 0) =>
  g.object({ kind: 'foliage', hp: 3, drag: 0.02, name: 'SIEPE' }, () => {
    g.material('foliage', () => {
      g.blob(0, 0.45 * k, 0, 0.85 * k, 0.7 * k, 0.7 * k, c, { seg: 7, leaves: 9, curl: 0.3, rough: 0.45, flat: false })
    })
    if (fl) dabs(g, r, 10, (a, b) => [(a - 0.4) * 1.6 * k, (0.35 + b * 0.7) * k, 0.62 * k], fl)
  })
export const agave = (g, r, k = 1) =>
  g.object({ kind: 'foliage', hp: 3, drag: 0.02, solid: 'round', name: 'AGAVE' }, () => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.4,
        l = k * r.range(0.8, 1.3),
        s = Math.sin(a),
        c = Math.cos(a),
        A = [s * 0.12 - c * 0.13, 0.05, c * 0.12 + s * 0.13],
        B = [s * 0.12 + c * 0.13, 0.05, c * 0.12 - s * 0.13],
        M = [s * l * 0.55, l * 0.62, c * l * 0.55],
        E = [s * l, l * r.range(0.55, 0.95), c * l]
      g.face([A, B, [M[0] + c * 0.1, M[1], M[2] - s * 0.1], [M[0] - c * 0.1, M[1], M[2] + s * 0.1]], 'sage', { shard: 9, both: true })
      g.face([[M[0] - c * 0.1, M[1], M[2] + s * 0.1], [M[0] + c * 0.1, M[1], M[2] - s * 0.1], E], 'sage', { shard: 9, both: true })
      g.path([A, M, E, [M[0] + c * 0.1, M[1] - 0.03, M[2] - s * 0.1], B], { w: 1.3, rank: 1, over: 0 })
    }
  })
/** Café umbrella. */
export const parasol = (g, r, c1 = 'red', c2 = 'white', k = 1, on = 0) =>
  g.object({ kind: 'cloth', hp: 1.5, drag: 0.01, on, solid: { w: 1.4 * k, d: 1.4 * k, h: 2.5 * k }, name: 'OMBRELLONE', detail: 0 }, () =>
    g.at({ roll: r.range(-0.07, 0.07), pitch: r.range(-0.06, 0.06) }, () => {
      g.tube(
        [
          [0, 0, 0],
          [0, 2.75 * k, 0]
        ],
        0.035,
        'white',
        { seg: 4, lines: 1 }
      )
      const n = 8,
        R = 1.55 * k,
        y = 2.15 * k
      g.material('cloth', () => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU,
            b = ((i + 1) / n) * TAU,
            A = [Math.sin(a) * R, y, Math.cos(a) * R],
            B = [Math.sin(b) * R, y, Math.cos(b) * R],
            c = i % 2 ? c1 : c2
          g.face([A, B, [0, 2.68 * k, 0]], c, { shard: 9, both: true })
          g.quad([A[0], y - 0.2, A[2]], [B[0], y - 0.2, B[2]], B, A, c, ONE)
          g.line(A, [0, 2.68 * k, 0], { w: 1.2, rank: 1 })
        }
      })
      const p = []
      for (let i = 0; i <= n * 2; i++) {
        const a = (i / (n * 2)) * TAU,
          R1 = i % 2 ? R * 0.95 : R
        p.push([Math.sin(a) * R1, y - (i % 2 ? 0.27 : 0.2), Math.cos(a) * R1])
      }
      g.path(p, { w: 1.6, rank: 1, over: 0 })
      g.circle([0, y, 0], R, { seg: 12, w: 1.3, rank: 1 })
    })
  )
export const table = (g, r, c = 'white') => {
  g.object({ kind: 'metal', hp: 1.5, drag: 0.01, solid: 'round', name: 'TAVOLINO' }, () => {
    g.lathe(
      [
        [0.44, 0.76],
        [0, 0.78]
      ],
      c,
      { seg: 7, rings: [0], pen: { w: 1.5 } }
    )
    g.tube(
      [
        [0, 0, 0],
        [0, 0.74, 0]
      ],
      0.04,
      'iron',
      { seg: 4 }
    )
    g.line([-0.25, 0, 0.1], [0.25, 0.02, -0.1], { w: 1.8 })
    g.line([0.1, 0, -0.25], [-0.1, 0.02, 0.25], { w: 1.8 })
    g.lathe(
      [
        [0.04, 0.78],
        [0.045, 1],
        [0.02, 1.06],
        [0, 1.1]
      ],
      'green',
      { x: -0.16, z: 0.06, seg: 5, rings: [1] }
    )
  })
  for (let i = 0; i < 2 + (r() < 0.4); i++) {
    const a = i * 2.3 + r()
    g.at(Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8, a + Math.PI + r.range(-0.4, 0.4), () => chair(g, r))
  }
}
export const chair = (g, r, c = r.pick(['green', 'blue', 'white', 'red'])) =>
  g.object(T({ kind: 'wood', name: 'SEDIA' }), () => {
    g.quad([-0.2, 0.45, 0.2], [0.2, 0.45, 0.2], [0.2, 0.45, -0.2], [-0.2, 0.45, -0.2], c, { shard: 9, both: true })
    g.quad([-0.2, 0.6, -0.21], [0.2, 0.6, -0.21], [0.2, 0.92, -0.25], [-0.2, 0.92, -0.25], c, { shard: 9, both: true })
    for (const [x, z] of [
      [-0.19, 0.19],
      [0.19, 0.19]
    ])
      g.line([x, 0, z], [x, 0.46, z], { w: 1.5 })
    for (const x of [-0.19, 0.19]) g.line([x, 0, -0.24], [x, 0.95, -0.24], { w: 1.5 })
    g.path(
      [
        [-0.2, 0.45, 0.2],
        [0.2, 0.45, 0.2],
        [0.2, 0.45, -0.2],
        [-0.2, 0.45, -0.2]
      ],
      { closed: true, w: 1.1, rank: 2 }
    )
  })
/** Market stall. goods: list of colours. */
export function stall(g, r, goods = ['orange', 'yellow', 'red', 'melon'], c1 = 'green', sign, nm = 'BANCO FRUTTA') {
  const W = 3.4
  const tb = g.object({ kind: 'wood', hp: 3, drag: 0.04, name: nm, score: 80, solid: { w: W, d: 1.3, z: 0, h: 1 } }, () => {
    g.quad([-W / 2, 0.72, 0.65], [W / 2, 0.72, 0.65], [W / 2, 1.05, -0.6], [-W / 2, 1.05, -0.6], 'plank', { shard: 1 })
    rect(g, -W / 2, 0.12, W / 2, 0.72, 0.64, 'cream2', { shard: 1.1 })
    g.scribble([-W / 2, 0.2, 0.66], [W / 2, 0.2, 0.66], [W / 2, 0.7, 0.66], [-W / 2, 0.7, 0.66], { turns: 12, rank: 3 })
    g.path(frame(-W / 2, 0.12, W / 2, 0.72, 0.66), { closed: true, w: 1.5 })
    for (const x of [-W / 2, W / 2])
      g.quad(
        ...(x > 0
          ? [
              [x, 0, 0.6],
              [x, 0, -0.6],
              [x, 1, -0.6],
              [x, 0.72, 0.6]
            ]
          : [
              [x, 0, -0.6],
              [x, 0, 0.6],
              [x, 0.72, 0.6],
              [x, 1, -0.6]
            ]),
        'plank',
        ONE
      )
  })
  goods.forEach((c, i) => {
    const n = goods.length,
      x = -W / 2 + ((i + 0.5) * W) / n,
      w = W / n
    g.object({ kind: 'fruit', hp: 1, drag: 0, on: tb, solid: false, name: nm, detail: 1 }, () => {
      for (let k = 0; k < 7; k++) {
        const row = (k / 3) | 0,
          a = ((k % 3) - 1) * w * 0.28 + (row % 2) * 0.06
        fruit(g, x + a, 0.77 + row * 0.1 + r() * 0.04, 0.45 - row * 0.36 + r() * 0.1, 0.135, c)
      }
      g.path(frame(x - w * 0.46, 0.76, x + w * 0.46, 0.9, 0.6), { w: 1.2, rank: 2 })
      if (i % 2 === 0) {
        g.line([x, 0.95, 0.2], [x, 1.4, 0.15], { w: 1.2, rank: 2 })
        rect(g, x - 0.2, 1.3, x + 0.2, 1.56, 0.17, 'white', { shard: 9, both: true })
        g.text(r.pick(['€2', '€1', '€3', '€9']), x, 1.36, 0.19, 0.15, { w: 1.3, color: 1 })
      }
    })
  })
  g.object({ kind: 'cloth', hp: 1, on: tb, solid: false, name: 'TENDA', detail: 0 }, () => {
    for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) {
      g.line([x, 0, 0.7], [x, 2.15, 0.75], { w: 2, rank: 1 })
      g.line([x, 0, -0.7], [x, 2.65, -0.7], { w: 2, rank: 1 })
    }
    g.at(0, 0, -0.75, 0, () => awning(g, r, 0, 2.68, W + 0.3, 1.85, 0.55, c1))
    if (sign) {
      rect(g, -1.1, 2.7, 1.1, 3.2, -0.5, 'cream2', { shard: 9, both: true })
      g.path(frame(-1.1, 2.7, 1.1, 3.2, -0.48), { closed: true, w: 1.4 })
      g.text(sign, 0, 2.82, -0.47, Math.min(0.27, 2.6 / sign.length), { w: 1.7, rank: 1 })
    }
  })
}
export const FISH = ['fish', 'pink', 'sky', 'fish']
export const lamp = (g, r, h = 4.6) =>
  g.object({ kind: 'metal', hp: 6, drag: 0.04, solid: { w: 0.4, d: 0.4, h }, name: 'LAMPIONE', detail: 0 }, () =>
    g.wonk({ h, lean: [r.range(-0.5, 0.5), r.range(-0.2, 0.4)] }, () => {
      g.lathe(
        [
          [0.24, 0],
          [0.2, 0.35],
          [0.08, 0.6],
          [0.06, h - 0.9]
        ],
        'iron',
        { seg: 6, rings: [1, 2] }
      )
      g.path(
        [
          [0, h - 1, 0],
          [-0.28, h - 0.75, 0],
          [-0.18, h - 0.55, 0],
          [-0.05, h - 0.7, 0]
        ],
        { w: 1.5, rank: 1 }
      )
      g.path(
        [
          [0, h - 1, 0],
          [0.28, h - 0.75, 0],
          [0.18, h - 0.55, 0],
          [0.05, h - 0.7, 0]
        ],
        { w: 1.5, rank: 1 }
      )
      g.material('lamp', () =>
        g.lathe(
          [
            [0.1, h - 0.85],
            [0.27, h - 0.25],
            [0.1, h]
          ],
          'yellow',
          { seg: 6, rings: [1], sides: 6, pen: { w: 1.2, rank: 1 } }
        )
      )
      g.lathe(
        [
          [0.3, h - 0.25],
          [0.12, h + 0.08],
          [0, h + 0.25]
        ],
        'iron',
        { seg: 6, rings: [0] }
      )
    })
  )
export const bollard = (g) =>
  g.object({ kind: 'metal', hp: 9, drag: 0.05, solid: { w: 0.5, d: 0.5, h: 0.7 }, name: 'BITTA' }, () => {
    g.lathe(
      [
        [0.2, 0],
        [0.17, 0.42],
        [0.32, 0.58],
        [0, 0.72]
      ],
      'iron',
      { seg: 6, rings: [2] }
    )
    for (const y of [0.2, 0.3]) g.circle([0, y, 0], 0.24, { seg: 8, w: 2, rank: 2 })
  })
export function scooter(g, r, c = r.pick(['sky', 'red', 'cream', 'sage', 'orange'])) {
  g.object(T({ kind: 'metal', hp: 2, drag: 0.02, name: 'VESPINO', score: 60, solid: { w: 0.6, d: 1.6, h: 1.1 } }), () =>
    g.at({ roll: 0.12 }, () => {
      const wh = (z) => {
        g.at(0, 0, z, Math.PI / 2, () => {
          g.lathe(
            [
              [0, -0.06],
              [0.24, -0.05],
              [0.24, 0.05],
              [0, 0.06]
            ].map(([a, b]) => [a, b]),
            'iron',
            { seg: 1, lines: false }
          )
          g.circle([0, 0.25, 0], 0.25, { axis: 'z', seg: 10, w: 3, rank: 1 })
          g.circle([0, 0.25, 0], 0.12, { axis: 'z', seg: 7, w: 1.4, rank: 2 })
        })
      }
      wh(0.62)
      wh(-0.55)
      g.blob(0, 0.52, -0.5, 0.25, 0.3, 0.46, c, { seg: 7, rough: 0.05 })
      g.quad([-0.24, 0.28, 0.34], [0.24, 0.28, 0.34], [0.2, 0.95, 0.5], [-0.2, 0.95, 0.5], c, { shard: 9, both: true })
      g.quad([-0.2, 0.26, 0.36], [0.2, 0.26, 0.36], [0.2, 0.26, -0.2], [-0.2, 0.26, -0.2], c, { shard: 9, both: true })
      g.blob(0, 0.82, -0.36, 0.17, 0.08, 0.34, 'wood', { seg: 6, rough: 0.05 })
      g.path(
        [
          [-0.24, 0.28, 0.35],
          [-0.2, 0.95, 0.51],
          [0.2, 0.95, 0.51],
          [0.24, 0.28, 0.35]
        ],
        { w: 1.7, closed: true }
      )
      g.path(
        [
          [-0.34, 1.02, 0.4],
          [0, 0.98, 0.5],
          [0.34, 1.02, 0.4]
        ],
        { w: 2.6 }
      )
      g.blob(0, 1, 0.56, 0.1, 0.1, 0.07, 'yellow', { seg: 5, rough: 0.02 })
      g.path(
        [
          [-0.25, 0.5, -0.1],
          [-0.26, 0.72, -0.5],
          [-0.24, 0.45, -0.9]
        ],
        { w: 1.4 }
      )
      g.line([0.3, 1.02, 0.4], [0.42, 1.28, 0.45], { w: 1.2 })
    })
  )
}
/** Three-wheeled van full of something round. */
export function ape(g, r, load = 'yellow', c = 'sage') {
  const on = g.object({ kind: 'metal', hp: 7, drag: 0.1, name: 'APINO', score: 150, solid: { w: 1.4, d: 2.9, h: 1.5 } }, () => {
    g.at(0, 0, 0.85, Math.PI / 2, () =>
      g.extrude(
        [
          [-0.62, 0.3],
          [0.55, 0.3],
          [0.55, 1.6],
          [0.4, 1.72],
          [-0.3, 1.7],
          [-0.5, 1.05],
          [-0.66, 0.9]
        ],
        -0.6,
        0.6,
        c,
        { smooth: true, shard: 1.2, pen: { w: 1.8, rank: 0, dbl: 0.5 } }
      )
    )
    g.material('window', () => {
      g.quad([-0.5, 1.08, 1.37], [0.5, 1.08, 1.37], [0.46, 1.62, 1.2], [-0.46, 1.62, 1.2], 'dark', ONE)
    })
    g.path(
      [
        [-0.5, 1.08, 1.39],
        [0.5, 1.08, 1.39],
        [0.46, 1.62, 1.22],
        [-0.46, 1.62, 1.22]
      ],
      { closed: true, w: 1.4 }
    )
    g.box(0, 0.45, -0.65, 1.45, 0.55, 1.7, c, { shard: 1.2, pen: { w: 1.7 } })
    for (const q of [-1, 1]) {
      g.at(q * 0.7, 0, -0.8, (q * Math.PI) / 2, () => {
        g.face(
          [...Array(9).keys()].map((i) => [Math.cos((i / 9) * TAU) * 0.28, 0.28 + Math.sin((i / 9) * TAU) * 0.28, 0.04]),
          'iron',
          ONE
        )
        g.circle([0, 0.28, 0.06], 0.13, { axis: 'z', w: 1.6, seg: 7, color: 5 })
      })
      g.circle([q * 0.36, 0.72, 1.52], 0.1, { axis: 'z', seg: 7, w: 1.6 })
    }
    g.at(0, 0, 1.3, 0, () =>
      g.face(
        [...Array(8).keys()].map((i) => [Math.cos((i / 8) * TAU) * 0.1, 0.26 + Math.sin((i / 8) * TAU) * 0.26, 0.18]),
        'iron',
        ONE
      )
    )
  })
  g.object({ kind: 'fruit', hp: 1, on, solid: false, name: 'CARICO', detail: 0 }, () => {
    const R = load === 'melon' ? 0.27 : 0.17,
      n = load === 'melon' ? 14 : 30
    for (let i = 0; i < n; i++) {
      const k = i / n,
        l = (k * 3) | 0
      fruit(g, r.range(-0.55, 0.55) * (1 - l * 0.22), 0.92 + l * R * 1.3, -0.65 + r.range(-0.72, 0.72) * (1 - l * 0.22), R, load)
    }
  })
}
const HULL = [
    ['blue', 'white', 'red'],
    ['red', 'white', 'green'],
    ['white', 'blue', 'yellow'],
    ['green', 'white', 'orange'],
    ['orange', 'navy', 'white'],
    ['sky', 'cream', 'red']
  ],
  NAMES = ['NONNA PIA', 'AFFONDO', 'SANTA FRETTA', 'GINA', 'TITANICO II', 'PIPPO', 'QUASI MIA', 'LUISA', 'SENZA REMI', 'BOH']
let boatNo = 0
export const boatsAgain = () => (boatNo = 0)
/** Fishing boat about L metres long, bow towards +X. dry = standing on the quay, can be hit. */
export function boat(g, r, L = 6.5, { dry, mast = r.chance(0.6), nets = r.chance(0.5), moving = false } = {}) {
  const i = boatNo++,
    [c1, c2, c3] = HULL[i % HULL.length],
    B = L * 0.34,
    H = L * 0.17,
    S = (u) => Math.pow(Math.sin(Math.PI * (0.04 + u * 0.92)), 0.62) * B * 0.5,
    sheer = (u) => H * (1 + 0.55 * (2 * u - 1) ** 2 + (u > 0.5 ? 0.25 * (2 * u - 1) ** 2 : 0)),
    F = (q) => (u, v) => {
      const k = q > 0 ? u : 1 - u
      return [(k - 0.5) * L * (1 + 0.06 * v), H * 0.02 + sheer(k) * v, q * S(k) * Math.pow(v, 0.55)]
    }
  return g.object(
    {
      moving,
      kind: 'wood',
      hp: dry ? 7 : Infinity,
      drag: 0.1,
      solid: dry ? { w: L * 0.8, d: B * 0.8, h: H * 1.4 } : false,
      name: 'GOZZO',
      score: 150,
      detail: 0
    },
    () =>
      g.at({ roll: 0, pitch: r.range(-0.06, 0.06), yaw: 0 }, () => {
        for (const q of [1, -1]) {
          const f = F(q)
          g.sheet((u, v) => f(u, v * 0.66), 6, 2, c1, { both: false, lu: [], lv: [1], pen: { w: 1.3, rank: 1 } })
          g.sheet((u, v) => f(u, 0.66 + v * 0.34), 6, 1, c2, { lu: [], lv: [1], pen: { w: 2.3, rank: 0, dbl: 0.5 } })
          g.path(
            [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => {
              const p = f(u, 0.84)
              return [p[0], p[1], p[2] + q * 0.03]
            }),
            { w: 3.4, rank: 1, color: q > 0 ? 1 : 2 }
          )
        }
        const D = (u, y) => [(u - 0.5) * L, y, 0]
        for (let k = 0; k < 3; k++) {
          const a = 0.1 + k * 0.27,
            b = a + 0.27
          g.quad(
            [(a - 0.5) * L, H * 0.42, S(a) * 0.72],
            [(b - 0.5) * L, H * 0.42, S(b) * 0.72],
            [(b - 0.5) * L, H * 0.42, -S(b) * 0.72],
            [(a - 0.5) * L, H * 0.42, -S(a) * 0.72],
            'plank',
            ONE
          )
        }
        for (const u of [0.28, 0.5, 0.72])
          g.box((u - 0.5) * L, sheer(u) * 0.72, 0, 0.28, 0.07, S(u) * 1.8, 'plank', { shard: 9, pen: { w: 1.3 } })
        g.line([L * 0.52, sheer(1) * 1.06, 0], [L * 0.53, -0.1, 0], { w: 2.4, rank: 0 })
        g.line([L * 0.5, sheer(1), 0], [L * 0.535, sheer(1) * 1.32, 0], { w: 3, rank: 0 })
        g.at((0.84 - 0.5) * L, sheer(0.84) * 0.72, S(0.84) * 0.93, 0.5, () => {
          g.circle([0, 0, 0.06], 0.16, { axis: 'z', ry: 0.1, w: 1.8, seg: 8 })
          g.circle([0.03, 0, 0.07], 0.05, { axis: 'z', w: 2.6, seg: 5 })
        })
        g.at((0.16 - 0.5) * L, sheer(0.2) * 0.7, S(0.2) * 0.95, -0.38, () =>
          g.text(NAMES[i % NAMES.length], 0.1, 0, 0.1, 0.2, { w: 1.5, align: 'l' })
        )
        if (mast) {
          g.tube(
            [
              [L * 0.08, H * 0.3, 0],
              [L * 0.1, H + L * 0.72, 0]
            ],
            [0.075, 0.05],
            'wood',
            { seg: 5, lines: 2, pen: { rank: 0, w: 1.5 } }
          )
          const a = [-L * 0.42, H + L * 0.16, 0.15],
            b = [L * 0.3, H + L * 0.66, 0.1]
          g.tube([a, [-0.04 * L, H + L * 0.4, 0.1], b], [0.14, 0.2, 0.1], c3 === 'white' ? 'cream2' : c3, { seg: 6, lines: 2 })
          for (let k = 1; k < 4; k++) {
            const t = k / 4
            g.circle([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.1], 0.2, { axis: 'x', seg: 6, w: 1.2, rank: 1 })
          }
          g.line([L * 0.1, H + L * 0.72, 0], D(1, sheer(1)), { w: 1, rank: 1 })
          g.line([L * 0.1, H + L * 0.72, 0], D(0.02, sheer(0)), { w: 1, rank: 1 })
        }
        if (nets) {
          g.blob(-L * 0.26, sheer(0.3) * 0.8, 0, L * 0.13, 0.3, B * 0.26, 'net', { seg: 6, rough: 0.4 })
          g.scribble(
            [-L * 0.38, sheer(0.3) * 0.95 + 0.1, 0.2],
            [-L * 0.14, sheer(0.3) * 0.95 + 0.12, 0.25],
            [-L * 0.14, sheer(0.3) + 0.3, -0.2],
            [-L * 0.38, sheer(0.3) + 0.3, -0.2],
            { turns: 14, rank: 2 }
          )
          for (let k = 0; k < 4; k++) fruit(g, -L * 0.26 + r.range(-0.5, 0.5), sheer(0.3) + 0.1, r.range(-0.3, 0.3), 0.13, 'orange')
        }
        if (dry)
          for (const x of [-L * 0.22, L * 0.22]) {
            g.line([x - 0.3, -H * 0.1, -B * 0.45], [x + 0.1, H * 0.5, B * 0.3], { w: 2.4 })
            g.line([x + 0.3, -H * 0.1, B * 0.45], [x - 0.1, H * 0.5, -B * 0.3], { w: 2.4 })
          }
      })
  )
}
export const netRack = (g, r, W = 4.5) =>
  g.object({ kind: 'cloth', hp: 1.5, drag: 0.02, solid: { w: W, d: 0.3, h: 1.8 }, name: 'RETI' }, () => {
    for (const x of [-W / 2, 0, W / 2]) g.line([x, 0, 0], [x + 0.06, 2.3, 0], { w: 2.3, rank: 1 })
    const Y = (u) => 2.1 - 0.4 * Math.sin(u * TAU) ** 2,
      F = (u, v) => [(u - 0.5) * W, Y(u) - v * (1.35 + 0.25 * Math.sin(u * 9)), 0.06 + 0.1 * Math.sin(u * 7 + v * 3)]
    g.sheet(F, 6, 2, 'net', { lu: [], pen: { w: 1.5 } })
    for (let i = 1; i < 14; i++) {
      g.path([F(i / 14, 0), F(Math.min(1, i / 14 + 0.07), 0.5), F(i / 14, 1)], { rank: 2, w: 0.8, over: 0 })
      g.path([F(i / 14, 0), F(Math.max(0, i / 14 - 0.07), 0.5), F(i / 14, 1)], { rank: 2, w: 0.8, over: 0 })
    }
    for (let i = 0; i < 7; i++) {
      const p = F((i + 0.5) / 7, 1)
      fruit(g, p[0], p[1] - 0.1, p[2], 0.09, 'orange')
    }
  })
export const potsPile = (g, r) => {
  for (let i = 0; i < 4; i++)
    g.at((i % 2) * 0.85 - 0.4, i > 1 ? 0.55 : 0, 0, r.range(-0.2, 0.2), () =>
      g.object(T({ kind: 'wood', name: 'NASSA' }), () => {
        g.box(0, 0, 0, 0.8, 0.5, 0.6, 'plank', { shard: 9, tone: 0.1, pen: { w: 1.5 } })
        g.hatch(...frame(-0.4, 0, 0.4, 0.5, 0.31), { angle: 0.78, gap: 0.13, rank: 2 })
        g.hatch(...frame(-0.4, 0, 0.4, 0.5, 0.31), { angle: -0.78, gap: 0.13, rank: 2 })
      })
    )
}
export const bench = (g) =>
  g.object({ kind: 'wood', hp: 3, drag: 0.03, name: 'PANCHINA', solid: { w: 2, d: 0.6, h: 0.9 } }, () => {
    for (const [y, z] of [
      [0.45, 0.15],
      [0.45, -0.05],
      [0.62, -0.25],
      [0.84, -0.29]
    ])
      g.box(0, y, z, 2, 0.06, 0.15, 'green', { shard: 1.1, pen: { w: 1.1, rank: 2 } })
    for (const x of [-0.8, 0.8])
      g.path(
        [
          [x, 0, 0.22],
          [x, 0.45, 0.2],
          [x, 0.45, -0.15],
          [x, 0.95, -0.3],
          [x, 0.45, -0.15],
          [x, 0, -0.25]
        ],
        { w: 2.4 }
      )
  })
/** Hand-painted board on two posts. arrow: '→' (to the reader's right) or '←'. */
export const board = (g, r, txt, { w = 2.4, h = 0.85, y = 1, c = 'cream2', col = 0, arrow, hp = 3 } = {}) =>
  g.object({ kind: 'wood', hp, drag: 0.02, solid: { w, d: 0.2, h: y + h }, name: 'CARTELLO', detail: 0 }, () =>
    g.at({ roll: r.range(-0.05, 0.05) }, () => {
      for (const x of [-w * 0.36, w * 0.36]) g.box(x, -0.3, -0.07, 0.1, y + h + 0.2, 0.1, 'wood', { shard: 9, pen: { w: 1.2 } })
      g.box(0, y, 0.02, w, h, 0.08, c, { shard: 1, pen: { w: 1.9, rank: 0, dbl: 0.5 } })
      if (arrow) {
        const q = arrow === '→' ? 1 : -1
        for (let i = 0; i < 3; i++) {
          const x = q * (i - 1) * w * 0.28,
            k = h * 0.36
          g.face(
            [
              [x - q * k * 0.7 - 0.12, y + h / 2 - k, 0.075],
              [x - q * k * 0.7 + 0.12, y + h / 2 - k, 0.075],
              [x + q * k * 0.4 + 0.12, y + h / 2, 0.075],
              [x + q * k * 0.4 - 0.12, y + h / 2, 0.075]
            ].sort(() => 0),
            'red',
            { shard: 9, both: true }
          )
          g.face(
            [
              [x + q * k * 0.4 - 0.12, y + h / 2, 0.075],
              [x + q * k * 0.4 + 0.12, y + h / 2, 0.075],
              [x - q * k * 0.7 + 0.12, y + h / 2 + k, 0.075],
              [x - q * k * 0.7 - 0.12, y + h / 2 + k, 0.075]
            ],
            'red',
            { shard: 9, both: true }
          )
          g.path(
            [
              [x - q * k * 0.7, y + h / 2 - k, 0.09],
              [x + q * k * 0.4, y + h / 2, 0.09],
              [x - q * k * 0.7, y + h / 2 + k, 0.09]
            ],
            { w: 1.6, rank: 1 }
          )
        }
      } else {
        const L = String(txt).split('\n'),
          s = Math.min(h / (L.length * 1.5), (w * 0.92) / (Math.max(...L.map((t) => t.length)) * 0.74))
        L.forEach((t, i) => g.text(t, 0, y + h - (i + 1) * (h / (L.length + 0.35)) + s * 0.12, 0.08, s, { w: 1.9, rank: 1, color: col }))
      }
    })
  )
export const gull = (g, r, k = 1, toss = false) =>
  g.object({ kind: 'paper', hp: 1, drag: 0, toss, name: 'GABBIANO', solid: { w: 0.4 * k, d: 0.4 * k, h: 0.5 * k } }, () => {
    g.blob(0, 0.32 * k, 0, 0.13 * k, 0.13 * k, 0.26 * k, 'white', { seg: 6, rough: 0.05 })
    g.blob(0, 0.53 * k, 0.2 * k, 0.09 * k, 0.09 * k, 0.1 * k, 'white', { seg: 5, rough: 0.02 })
    g.line([0, 0.52 * k, 0.29 * k], [0, 0.49 * k, 0.4 * k], { color: 3, w: 4 })
    for (const x of [-0.04, 0.04]) g.line([x * k, 0, 0], [x * k, 0.2 * k, 0], { w: 1.2 })
    for (const q of [-1, 1])
      g.path(
        [
          [q * 0.1 * k, 0.42 * k, 0.12 * k],
          [q * 0.13 * k, 0.34 * k, -0.1 * k],
          [q * 0.03 * k, 0.3 * k, -0.34 * k]
        ],
        { w: 1.3 }
      )
  })
export const kitty = (g, r, c = r.pick(['fur', 'iron', 'white', 'slate'])) =>
  g.object({ kind: 'paper', hp: 1, drag: 0, name: 'MICIO', solid: { w: 0.4, d: 0.4, h: 0.6 } }, () => {
    g.blob(0, 0.22, -0.05, 0.17, 0.22, 0.22, c, { seg: 6, rough: 0.05 })
    g.blob(0, 0.52, 0.08, 0.13, 0.12, 0.12, c, { seg: 6, rough: 0.03 })
    for (const q of [-1, 1])
      g.face(
        [
          [q * 0.12 - 0.04, 0.58, 0.08],
          [q * 0.12 + 0.04, 0.58, 0.08],
          [q * 0.1, 0.74, 0.06]
        ],
        c,
        { both: true, shard: 9 }
      )
    g.path(
      [
        [0, 0.08, -0.25],
        [0.25, 0.06, -0.3],
        [0.36, 0.2, -0.18],
        [0.3, 0.34, -0.16]
      ],
      { w: 3.6 }
    )
    g.path(
      [
        [-0.17, 0.02, 0.05],
        [-0.12, 0.3, 0.12],
        [0, 0.4, 0.14],
        [0.12, 0.3, 0.12],
        [0.17, 0.02, 0.05]
      ],
      { w: 1.4 }
    )
  })
/** Beach hut with stripes. */
export const cabin = (g, r, c) =>
  g.object({ kind: 'wood', hp: 4, drag: 0.07, name: 'CABINA', score: 70 }, () =>
    g.wonk({ h: 2.6, lean: [r.range(-0.2, 0.2), 0.15], taper: -0.06 }, () => {
      const n = 6,
        W = 1.7,
        D = 1.6
      for (let i = 0; i < n; i++) {
        const a = -W / 2 + (i * W) / n,
          b = a + W / n,
          k = i % 2 ? 'white' : c
        rect(g, a, -0.3, b, 2.1, D / 2, k)
        g.quad(
          [W / 2, -0.3, D / 2 - (i * D) / n],
          [W / 2, -0.3, D / 2 - ((i + 1) * D) / n],
          [W / 2, 2.1, D / 2 - ((i + 1) * D) / n],
          [W / 2, 2.1, D / 2 - (i * D) / n],
          k,
          ONE
        )
        g.quad(
          [-W / 2, -0.3, -D / 2 + (i * D) / n],
          [-W / 2, -0.3, -D / 2 + ((i + 1) * D) / n],
          [-W / 2, 2.1, -D / 2 + ((i + 1) * D) / n],
          [-W / 2, 2.1, -D / 2 + (i * D) / n],
          k,
          ONE
        )
        g.line([a, 0, D / 2 + 0.01], [a, 2.1, D / 2 + 0.01], { rank: i ? 2 : 0, w: i ? 0.9 : 1.8 })
      }
      g.line([W / 2, 0, D / 2], [W / 2, 2.1, D / 2], { w: 1.8, rank: 0 })
      g.face(
        [
          [-W / 2, 2.1, D / 2],
          [W / 2, 2.1, D / 2],
          [0, 2.85, D / 2]
        ],
        c,
        ONE
      )
      g.quad([W / 2, -0.3, -D / 2], [-W / 2, -0.3, -D / 2], [-W / 2, 2.1, -D / 2], [W / 2, 2.1, -D / 2], c, ONE)
      for (const q of [-1, 1]) {
        const e = W / 2 + 0.2,
          z = D / 2 + 0.2
        g.quad(
          ...(q > 0
            ? [
                [e, 1.95, z],
                [e, 1.95, -z],
                [0, 2.92, -z],
                [0, 2.92, z]
              ]
            : [
                [-e, 1.95, -z],
                [-e, 1.95, z],
                [0, 2.92, z],
                [0, 2.92, -z]
              ]),
          'cream2',
          { shard: 9 }
        )
        g.line([q * e, 1.95, z], [0, 2.92, z], { w: 2, rank: 0, dbl: 0.5 })
      }
      rect(g, -0.36, 0, 0.36, 1.45, D / 2 + 0.02, 'cream2')
      g.path(frame(-0.36, 0, 0.36, 1.45, D / 2 + 0.03), { closed: true, w: 1.5 })
      g.circle([0, 1.75, D / 2 + 0.03], 0.13, { axis: 'z', seg: 7, w: 1.3 })
    })
  )
export const deckchair = (g, r, c = r.pick(['blue', 'red', 'yellow', 'green'])) =>
  g.object(T({ kind: 'cloth', name: 'SDRAIO' }), () => {
    const F = (u, v) => [(u - 0.5) * 0.6, 0.35 + v * 0.6 - Math.sin(v * Math.PI) * 0.22, 0.5 - v * 1.05]
    for (let i = 0; i < 3; i++) g.sheet((u, v) => F((i + u) / 3, v), 1, 3, i === 1 ? 'white' : c, { lu: [0, 1], lv: [], pen: { w: 1.1 } })
    for (const x of [-0.32, 0.32]) {
      g.line([x, 0, -0.35], [x, 0.4, 0.55], { w: 1.8 })
      g.line([x, 0, 0.35], [x, 1, -0.58], { w: 1.8 })
    }
  })
/** Something for the old men to look at: a hole, a barrier, a heap. */
export const roadworks = (g) => {
  g.object({ kind: 'stone', hp: 4, drag: 0.06, name: 'LAVORI IN CORSO (DAL 1987)', score: 90, solid: { w: 1.8, d: 1.4, h: 0.8 } }, () => {
    g.blob(0, 0.15, 0, 1.2, 0.8, 0.9, 'slate', { seg: 8, rough: 0.4, leaves: 3, flat: true })
    g.line([0.3, 0.5, 0.3], [0.7, 1.7, 0.1], { w: 2.6 })
    g.path(
      [
        [0.18, 0.32, 0.4],
        [0.42, 0.36, 0.36],
        [0.38, 0.62, 0.28]
      ],
      { w: 2.4, closed: true }
    )
  })
  for (const x of [-1.8, 1.8]) g.at(x, 0, 0.5, 0, () => cone(g))
  g.at(0, 0, 1.5, 0, () =>
    g.object({ kind: 'wood', hp: 2, drag: 0.02, name: 'TRANSENNA', solid: { w: 2.6, d: 0.3, h: 1.1 } }, () => {
      for (let i = 0; i < 6; i++)
        rect(g, -1.3 + (i * 2.6) / 6, 0.7, -1.3 + ((i + 1) * 2.6) / 6, 1, 0, i % 2 ? 'white' : 'red', { shard: 9, both: true })
      g.path(frame(-1.3, 0.7, 1.3, 1, 0.02), { closed: true, w: 1.7 })
      for (const x of [-1.1, 1.1]) {
        g.line([x, 0, 0.3], [x, 1.1, 0], { w: 2 })
        g.line([x, 0, -0.3], [x, 1.1, 0], { w: 2 })
      }
    })
  )
}
export const cone = (g) =>
  g.object(T({ kind: 'paper', name: 'BIRILLO', solid: 'round' }), () => {
    g.lathe(
      [
        [0.22, 0.04],
        [0.13, 0.32]
      ],
      'orange',
      { seg: 7, rings: [0] }
    )
    g.lathe(
      [
        [0.13, 0.32],
        [0.09, 0.46]
      ],
      'white',
      { seg: 7, rings: [0, 1] }
    )
    g.lathe(
      [
        [0.09, 0.46],
        [0.03, 0.7],
        [0, 0.7]
      ],
      'orange',
      { seg: 7, rings: [1] }
    )
    g.box(0, 0, 0, 0.46, 0.05, 0.46, 'iron', ONE)
  })
/** Ice cream cart under its own cone. */
export const gelato = (g) => {
  const on = g.object({ kind: 'wood', hp: 4, drag: 0.05, name: 'GELATI', score: 120, solid: { w: 1.8, d: 1, h: 1.2 } }, () => {
    g.box(0, 0.35, 0, 1.8, 0.8, 0.95, 'pink', { shard: 1, top: 'white', pen: { w: 1.8 } })
    rect(g, -0.8, 0.5, 0.8, 1, 0.49, 'cream2')
    g.text('GELATI', 0, 0.62, 0.51, 0.27, { w: 2, color: 1 })
    for (const q of [-1, 1])
      g.at(q * 0.93, 0, 0, (q * Math.PI) / 2, () => {
        g.circle([0, 0.36, 0], 0.36, { axis: 'z', seg: 12, w: 2.4 })
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI
          g.line([Math.cos(a) * 0.35, 0.36 + Math.sin(a) * 0.35, 0], [-Math.cos(a) * 0.35, 0.36 - Math.sin(a) * 0.35, 0], {
            w: 1.1,
            rank: 2
          })
        }
      })
  })
  g.object({ kind: 'fruit', hp: 1, on, solid: false, name: 'CONO', detail: 0 }, () => {
    g.lathe(
      [
        [0.05, 1.15],
        [0.5, 2.5]
      ],
      'plank',
      { seg: 9, rings: [1], sides: 7 }
    )
    for (const [x, y, c] of [
      [-0.24, 2.7, 'pink'],
      [0.26, 2.72, 'cream2'],
      [0, 3.12, 'sage']
    ])
      g.blob(x, y, 0, 0.43, 0.4, 0.43, c, { seg: 8, rough: 0.12 })
    g.blob(0.02, 3.56, 0, 0.13, 0.13, 0.13, 'red', { seg: 6, rough: 0.02 })
  })
}
export const kiosk = (g) => {
  const on = g.object({ kind: 'wood', hp: 5, drag: 0.08, name: 'EDICOLA', score: 120 }, () => {
    const n = 6,
      R = 1.35,
      V = [...Array(n).keys()].map((i) => [Math.sin(((i + 0.5) / n) * TAU) * R, Math.cos(((i + 0.5) / n) * TAU) * R])
    g.prism(V, 0, 2.3, 'deep', { shard: 1.6, cap: false, pen: { w: 1.7 } })
    const z = R * 0.87
    rect(g, -0.6, 1, 0.6, 1.95, z + 0.02, 'cream2')
    for (let i = 0; i < 6; i++) {
      const x = -0.5 + (i % 3) * 0.36,
        y = 1.05 + ((i / 3) | 0) * 0.44
      rect(g, x, y, x + 0.28, y + 0.38, z + 0.04, ['white', 'yellow', 'pink', 'sky', 'white', 'coral'][i])
      g.path(frame(x, y, x + 0.28, y + 0.38, z + 0.05), { closed: true, w: 0.9, rank: 2 })
    }
  })
  g.object({ kind: 'metal', hp: 3, on, solid: false, name: 'EDICOLA', detail: 0 }, () => {
    g.lathe(
      [
        [1.75, 2.25],
        [1.5, 2.5],
        [0.7, 3],
        [0.4, 3.5],
        [0, 3.7]
      ],
      'green',
      { seg: 6, rings: [0, 1, 2], sides: 6, pen: { w: 1.6, rank: 0 } }
    )
    g.at(0, 0, 1.5, 0, () => {
      rect(g, -1, 2.35, 1, 2.8, 0.1, 'cream2', { shard: 9, both: true })
      g.path(frame(-1, 2.35, 1, 2.8, 0.11), { closed: true, w: 1.4 })
      g.text('GIORNALI DI IERI', 0, 2.48, 0.12, 0.17, { w: 1.6, rank: 1 })
    })
  })
}
export const amphora = (g) =>
  g.object(T({ kind: 'stone', name: 'ANFORA', solid: 'round', hp: 1 }), () => {
    g.lathe(
      [
        [0.1, 0],
        [0.28, 0.4],
        [0.24, 0.7],
        [0.1, 0.9],
        [0.16, 1.02],
        [0, 1.02]
      ],
      'tile',
      { seg: 7, rings: [1, 4], pen: { w: 1.2 } }
    )
    for (const q of [-1, 1])
      g.path(
        [
          [q * 0.12, 0.92, 0],
          [q * 0.3, 0.85, 0],
          [q * 0.24, 0.66, 0]
        ],
        { w: 2 }
      )
  })
