// Moving things on the quay, the apron, in the canyon and round the last hairpin.
import { lerp, TAU } from '../../core/math.js'
import { add, beam, BIG, container, dash, F, flange, hoop, MID, OUT, polar, THIN, txt } from './parts.js'
import { balloon, bubble, ORANGE, PALE, RED, YELLOW } from './marks.js'
import { crate } from './props.js'
import { mv, pop } from './controls.js'
import { M } from './road.js'

/** The pump. Ten parts on one axis; each knows how far it has to travel. Axis along world z through (24, 13.2, -14), motor end toward +z... of nothing in particular. */
export function pump(w) {
  const g = w.s,
    L = 44,
    S = 12,
    trig = { x: 0, z: -66, r: 15, speed: 6, again: 7.5 }
  g.at(24, 13.2, -14, Math.PI / 2, () => {
    dash(g, [-L / 2 - 4, 0, 0], [L / 2 + 4, 0, 0], { ...ORANGE, w: 1.7, rank: 0 }, [3, 0.6, 0.6, 0.6])
    let i = 0
    const lath = (P, col, o) => g.lathe(P, col, { seg: S, pen: MID, ...o })
    const part = (t, home, n, r, spin, draw) => {
      const x = -L / 2 + t * L,
        k = i++
      g.at(x, 0, 0, 0, () =>
        mv(
          w,
          'pump',
          { name: 'pump part', p: { d: -(home - x), i: k, spin }, trigger: k ? trig : { ...trig, sound: 'motor' }, range: 130 },
          () => {
            g.at({ roll: -Math.PI / 2 }, () => draw())
            if (n)
              g.at(0, 0, 0, Math.PI, () => {
                const y = r + (n % 2 ? 1.5 : 2.9)
                g.line([0, r * 0.8, 0], [-0.7, y - 0.8, 0], { ...ORANGE, w: 1.3, rank: 1, over: 0 })
                balloon(g, -0.9, y, 0.85, n, { ...ORANGE, rank: 0 })
              })
          }
        )
      )
    }
    part(0.02, -9, 1, 2.6, 0, () => {
      lath(
        [
          [0.02, -3],
          [2, -3],
          [2.4, -2.6],
          [2.4, 2.6],
          [1.8, 3],
          [0.45, 3],
          [0.45, 4.6],
          [0.02, 4.6]
        ],
        'teal',
        { rings: [1, 2, 3, 4], pen: OUT }
      )
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU
        g.line(polar(2.7, a, -2.4), polar(2.7, a, 2.4), THIN)
      }
    })
    const hub = (s) => {
      lath(
        s > 0
          ? [
              [0.5, -0.8],
              [0.75, -0.8],
              [0.75, 0.15],
              [1.4, 0.25],
              [1.4, 0.8],
              [0.4, 0.8]
            ]
          : [
              [0.4, -0.8],
              [1.4, -0.8],
              [1.4, -0.25],
              [0.75, -0.15],
              [0.75, 0.8],
              [0.5, 0.8]
            ],
        'white',
        { rings: s > 0 ? [1, 3, 4] : [1, 2, 4] }
      )
      for (let k = 0; k < 4; k++) {
        const p = polar(1.08, (k / 4) * TAU, s * 0.22)
        g.line(p, [p[0], s * 0.02, p[2]], { ...OUT, w: 3.4, over: 0 })
      }
    }
    part(0.17, -4.6, 2, 1.5, 1, () => hub(1))
    part(0.225, -3, 0, 1.5, 1, () => hub(-1))
    part(0.33, 0.4, 3, 2, 0, () =>
      lath(
        [
          [0.5, -2.4],
          [1.5, -2.4],
          [1.5, -1.8],
          [1.1, -1.5],
          [1.1, 1.5],
          [1.7, 1.8],
          [1.7, 2.4],
          [0.5, 2.4]
        ],
        'steel',
        { rings: [1, 2, 3, 4, 5, 6] }
      )
    )
    part(0.45, 1.2, 4, 0.8, 1, () => {
      lath(
        [
          [0.02, -4.2],
          [0.36, -4.2],
          [0.36, -0.6],
          [0.52, -0.6],
          [0.52, 1.8],
          [0.3, 1.8],
          [0.3, 4.2],
          [0.02, 4.2]
        ],
        'white',
        { rings: [1, 3, 4, 6], seg: 9 }
      )
      g.path(
        [
          [0.37, -4, 0.1],
          [0.37, -2.6, 0.1],
          [0.37, -2.6, -0.1],
          [0.37, -4, -0.1],
          [0.37, -4, 0.1]
        ],
        { ...MID, over: 0 }
      )
    })
    part(0.557, 3.5, 5, 1.1, 0, () => {
      for (const y of [-0.5, 0, 0.5])
        lath(
          [
            [0.6, y - 0.14],
            [1, y - 0.14],
            [1, y + 0.14],
            [0.6, y + 0.14]
          ],
          y ? 'white' : 'rust',
          { rings: [1, 2], seg: 9 }
        )
    })
    part(0.63, 4.2, 6, 2.9, 0, () => {
      lath(
        [
          [0.6, -1],
          [0.9, -1],
          [1.4, -0.4],
          [2.8, -0.3],
          [2.8, 0.4],
          [0.6, 0.4]
        ],
        'steel',
        { rings: [1, 2, 3, 4], seg: 16, pen: OUT }
      )
      for (let k = 0; k < 10; k++) {
        const p = polar(2.45, (k / 10) * TAU, 0.42)
        g.line(p, [p[0] * 1.06, 0.42, p[2] * 1.06], { ...OUT, w: 3, over: 0 })
      }
    })
    part(0.725, 5.5, 7, 2.6, 1, () => {
      lath(
        [
          [0.35, -0.7],
          [2.4, -0.5],
          [2.4, -0.3],
          [0.8, -0.1],
          [0.6, 0.9],
          [0.35, 0.9]
        ],
        'amber',
        { rings: [1, 2, 4], seg: 16, pen: OUT }
      )
      for (let k = 0; k < 7; k++) {
        const P = [],
          Q = []
        for (let j = 0; j <= 4; j++) {
          const t = j / 4,
            a = (k / 7) * TAU + t * 1.5,
            r = lerp(0.75, 2.4, t)
          P.push(polar(r, a, -0.25))
          Q.push(polar(r, a, lerp(0.7, 0.25, t)))
        }
        g.path(Q, OUT)
        for (let j = 1; j < 4; j++) g.quad(P[j], P[j + 1], Q[j + 1], Q[j], 'amber', { ...F, both: true })
      }
    })
    part(0.86, 6, 8, 4, 0, () => {
      const P = [],
        R = []
      for (let k = 0; k <= 15; k++) {
        const t = k / 15,
          a = t * TAU + 0.4
        P.push(polar(2.5 + t * 0.7, a, 0))
        R.push(lerp(0.7, 1.5, t))
      }
      const e = P[15],
        d = [Math.cos(0.4), 0, -Math.sin(0.4)]
      P.push(add(e, d, 3.4))
      R.push(1.5)
      g.tube(P, R, 'steel', { seg: 8, lines: 1, pen: MID })
      flange(g, P[16], d, 1.35, 'white')
      lath(
        [
          [1.3, 1],
          [1.3, 2.8],
          [2.1, 2.8],
          [2.1, 3.2],
          [1.2, 3.2]
        ],
        'white',
        { rings: [1, 2, 3], pen: OUT }
      )
    })
    part(0.985, 9.1, 9, 2.4, 0, () => {
      for (let k = 0; k < 6; k++) {
        const p = polar(1.75, (k / 6) * TAU)
        g.line(add(p, [0, -1, 0]), add(p, [0, 0.9, 0]), { ...OUT, w: 3, over: 0 })
        g.tube([add(p, [0, 0.8, 0]), add(p, [0, 1.12, 0])], 0.3, 'white', { seg: 6, lines: 0 })
      }
    })
  })
}
/** Trolley and load of the quay crane: runs out over the ship and back over the road; the box hangs on a rope and knows it. */
export const RUN = { a: -31, b: -2, at: -27, T: 27, m: 9.5, r: 3, L: 12.2 }
export function trolley(w, z, no, low = 13.5) {
  const g = w.s,
    x = RUN.at
  g.at(x, 27, z, 0, () => {
    mv(w, 'trolley', { p: RUN, range: 190 }, () => {
      g.box(0, 0, 0, 4, 1.1, 5.6, 'amber', { ...F, pen: MID })
      g.box(4, -2.8, -2.4, 2, 2.4, 2, 'white', { ...F, pen: MID })
      g.material('window', () => g.quad([4.95, -2, -3.42], [3.05, -2, -3.42], [3.05, -0.8, -3.42], [4.95, -0.8, -3.42], 'glow', F))
      for (const s of [-1.5, 1.5]) hoop(g, [s, -0.1, -2.84], [0, 0, 1], 0.42, { ...MID }, 7)
    })
    mv(w, 'load', { p: RUN, range: 190, name: 'container' }, () => {
      for (const s of [-1, 1])
        for (const q of [-1, 1]) g.line([s * 1.4, 0, q * 2], [s * 1.1, low + 3.2 - 27, q * 3.2], { ...THIN, over: 0 })
      g.box(0, low + 2.8 - 27, 0, 2.6, 0.45, 7.2, 'amber', { ...F, pen: MID, base: true })
      g.at(0, low - 27, 0, Math.PI / 2, () => container(g, 12.2, ['rust', 'teal', 'amber'][no % 3], { big: 'SWINGS', seed: no }))
    })
  })
}
/** The line the compasses are drawing, and the one they drew before. Centre (27, 80), radius 44. */
export function arcs(w) {
  const g = w.s,
    A = (a0, a1, n, d) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = lerp(a0, a1, i / n),
          q = 44 + d
        return [Math.sin(a) * q, 0.05, Math.cos(a) * q]
      }),
    W = 1.93,
    O = { w: 4.2, rank: 0, wob: 0.6, over: 0 }
  g.at(27, 0, 80, 0, () => {
    for (const d of [-0.16, 0, 0.16]) g.path(A(-Math.PI / 2 - W, -Math.PI / 2, 26, d), O)
    mv(w, 'arc', { range: 260 }, () => {
      for (const d of [-0.12, 0.12]) g.path(A(-Math.PI / 2 - W, -Math.PI / 2, 20, d), O)
    })
  })
}
/** Goods-in belt: crates climb it for ever and walk off the end. */
export function belt(w) {
  const g = w.s,
    A = [32, 1.5, 129.4],
    B = [72, 6.7, 129.4],
    dx = 5,
    dy = 0.65,
    T = 2.1,
    box = (g, s = 1.25) => {
      const q = s / 2,
        h = s + 0.12,
        C = [
          [-q, -q],
          [q, -q],
          [q, q],
          [-q, q]
        ]
      g.box(0, 0.12, 0, s, s, s, 'wood', { ...F, lines: false })
      g.path(
        [...C, C[0]].map(([x, z]) => [x, h, z]),
        { ...MID, over: 0 }
      )
      for (const [x, z] of C) g.line([x, 0.12, z], [x, h, z], MID)
      g.line([-q, 0.12, -q], [q, 0.12, -q], MID)
      g.line([-s / 2, 0.12, -s / 2 - 0.02], [s / 2, s + 0.12, -s / 2 - 0.02], THIN)
    }
  for (const z of [-0.95, 0.95]) {
    beam(g, [A[0], A[1], A[2] + z], [B[0], B[1], B[2] + z], 0.16, 'white', { h: 0.42, edges: 2, pen: MID })
  }
  for (let i = 0; i <= 26; i++) {
    const t = i / 26,
      x = lerp(A[0], B[0], t),
      y = lerp(A[1], B[1], t) + 0.08
    g.line([x, y, A[2] - 0.85], [x, y, A[2] + 0.85], { ...MID, rank: i % 2 ? 2 : 1, over: 0 })
  }
  g.quad(
    [A[0], A[1] + 0.05, A[2] + 0.85],
    [B[0], B[1] + 0.05, B[2] + 0.85],
    [B[0], B[1] + 0.05, B[2] - 0.85],
    [A[0], A[1] + 0.05, A[2] - 0.85],
    'slate',
    { shard: 9, tone: 0.2 }
  )
  for (const t of [0.2, 0.42, 0.64, 0.86]) {
    const x = lerp(A[0], B[0], t),
      y = lerp(A[1], B[1], t)
    for (const s of [-1, 1]) g.line([x, 0, A[2] + s * 1.5], [x, y, A[2] + s * 0.9], { ...OUT, w: 2 })
    g.line([x, y * 0.5, A[2] - 1.2], [x, y * 0.5, A[2] + 1.2], THIN)
  }
  g.at(A[0] - 2.2, 0, A[2], 0, () => {
    g.box(0, 0, 0, 5, 5.4, 5, 'brick', { shard: 5, pen: OUT, base: true })
    g.at(0, 0, -2.52, Math.PI, () => {
      g.material('window', () => g.quad([-1.6, 2.8, 0], [-0.2, 2.8, 0], [-0.2, 4, 0], [-1.6, 4, 0], 'glow', F))
      g.path(
        [
          [-1.6, 2.8, 0.03],
          [-0.2, 2.8, 0.03],
          [-0.2, 4, 0.03],
          [-1.6, 4, 0.03],
          [-1.6, 2.8, 0.03]
        ],
        MID
      )
      txt(g, 'GOODS IN', 0, 4.4, 0.04, 0.5, { rank: 1, w: 1.8 })
    })
  })
  g.at(A[0], A[1], A[2], 0, () =>
    mv(w, 'belt', { kind: 'wood', name: 'crate', p: { dx, dy, T }, range: 130 }, () => {
      for (let k = 0; k < 8; k++) g.at(k * dx, k * dy, 0, 0, () => box(g))
    })
  )
  g.at(B[0], B[1], B[2], 0, () =>
    mv(w, 'drop', { kind: 'wood', name: 'crate', at: [0, 0.75, 0], p: { dx, dy, T, fall: 1.0 }, range: 130 }, () => box(g))
  )
  for (let i = 0; i < 11; i++) {
    const r = w.r
    g.at(75 + r.norm() * 1.6, 0.05 + (i > 6 ? 0.9 : 0), 129.4 + r.norm() * 1.6, r() * 6, () => crate(g, r.range(0.8, 1.2)))
  }
  g.at(80.4, 0, 129.4, -Math.PI * 0.9, () => {
    g.object({ kind: 'metal', hp: 5, name: 'skip', drag: 0.08 }, () => {
      g.extrude(
        [
          [-1.6, 0.2],
          [1.6, 0.2],
          [2.1, 1.7],
          [-2.1, 1.7]
        ],
        -1.2,
        1.2,
        'amber',
        { shard: 2, pen: OUT }
      )
      txt(g, 'SKIP', 0, 0.7, 1.22, 0.6, { rank: 1, w: 2 })
    })
  })
  pop(w, 74, 124.6, Math.PI / 2, [0.6, 6.4], [2.6, 9.6], ['GOODS OUT', '(MISSED THE SKIP)'], { size: 0.72, lead: 30, at: [44, 108] })
}
/** Three valves in front of tank 3. Two do nothing. The last one empties the tank across the road. */
export function flood(w) {
  const g = w.s,
    X = 113,
    Z = [91.5, 85.5, 79.5],
    T = { x: X - 0.4, z: Z[2], r: 2.7, speed: 4, again: 24 },
    say = [
      ['NOT THIS', 'ONE'],
      ['NOR', 'THIS'],
      ['FINE,', 'THIS ONE']
    ]
  Z.forEach((z, k) =>
    g.at(X, 0, z, -Math.PI / 2, () => {
      g.object(
        {
          kind: 'metal',
          hp: 4,
          name: k === 2 ? 'the right valve' : 'the wrong valve',
          drag: 0.04,
          score: k === 2 ? 200 : 40,
          solid: { w: 2.2, d: 1.2, h: 2.4 }
        },
        () => {
          g.tube(
            [
              [0, 0.9, -7],
              [0, 0.9, 0.4],
              [0, 0.05, 1.1]
            ],
            0.3,
            'white',
            { seg: 7, lines: 1, cap: false }
          )
          flange(g, [0, 0.9, -0.7], [0, 0, 1], 0.3, 'white')
          flange(g, [0, 0.9, 0.35], [0, 0, 1], 0.3, 'white')
          g.tube(
            [
              [0, 0.9, -0.15],
              [0, 2, -0.15]
            ],
            [0.42, 0.2],
            'white',
            { seg: 7, lines: 0 }
          )
        }
      )
      g.at(0, 2.15, -0.15, 0, () =>
        mv(w, 'hand', { p: { w: k === 2 ? -0.5 : 0.35 }, range: 90 }, () => {
          hoop(g, [0, 0, 0], [0, 1, 0], 0.95, { color: 3, w: 3.2, rank: 0 }, 12)
          for (const a of [0.3, 1.35, 2.4]) g.line(polar(0.92, a), polar(-0.92, a), { color: 3, w: 1.9, over: 0 })
        })
      )
      g.at(0, 0, 0.8, 0, () =>
        g.object({ kind: 'metal', hp: 2, name: 'label', solid: false }, () => {
          g.box(1.9, 1.5, -0.2, 2.2, 1.3, 0.1, 'white', { ...F, pen: MID, base: true })
          say[k].forEach((t, i) => txt(g, t, 1.9, 2.24 - i * 0.55, -0.12, 0.36, { rank: 1, w: 1.6, ...(k === 2 ? RED : ORANGE) }))
        })
      )
    })
  )
  // what comes out of it: a jet, then three fronts of water with a crest and a sheet behind them
  g.at(X, -10, Z[2], 0, () =>
    mv(w, 'jet', { kind: 'water', trigger: { ...T, sound: 'splash', pop: 'THAT WAS THE ONE', score: 150 }, range: 150 }, () => {
      for (let k = 0; k < 17; k++) {
        const a = (k / 17) * TAU * 3,
          q = 1.4 + (k % 4) * 1.1,
          h = 9 - (k % 4) * 1.7,
          P = []
        for (let i = 0; i <= 5; i++) {
          const u = i / 5
          P.push([Math.sin(a) * q * u * 1.5, h * 4 * u * (1.06 - u) * 0.94, Math.cos(a) * q * u * 1.5])
        }
        g.path(P, { w: 2.4, rank: 0, over: 0 })
      }
    })
  )
  for (let i = 0; i < 3; i++) {
    const wide = 42 - i * 4,
      B = (u, d) => [d + 40 * u * u + Math.sin(u * 23 + i * 2) * 0.5, 0, u * wide],
      n = 12
    g.at(X - 1, -4, 84, 0, () =>
      mv(w, 'wave', { kind: 'water', trigger: T, p: { i, run: 68 }, range: 150 }, () => {
        for (let k = 0; k < n; k++) {
          const a = k / n - 0.5,
            b = (k + 1) / n - 0.5,
            p = B(a, 0),
            q = B(b, 0),
            r = B(b, 5.2),
            s = B(a, 5.2)
          p[1] = q[1] = 0.55
          r[1] = s[1] = 0.08
          g.quad(p, q, r, s, 'slate', { ...F, tone: 0.3 })
          g.quad([q[0] - 0.7, 0, q[2]], q, p, [p[0] - 0.7, 0, p[2]], 'white', { ...F, tone: 0.1 })
        }
        for (const [d, y, o] of [
          [0, 0.6, { w: 4 }],
          [1, 0.52, { ...PALE, w: 3 }],
          [2.3, 0.38, { w: 1.5 }],
          [4, 0.24, { ...PALE, w: 2.4 }],
          [5.4, 0.12, { w: 1.3 }]
        ])
          g.path(
            Array.from({ length: 15 }, (_, k) => {
              const p = B(k / 14 - 0.5, d + Math.sin(k * 2.1 + d) * 0.25)
              return [p[0], y, p[2]]
            }),
            { rank: 0, over: 0, wob: 0.6, ...o }
          )
        for (let k = 0; k < 9; k++) {
          const u = (k + 0.5) / 9 - 0.5,
            p = B(u, 0),
            h = 0.85 + 0.5 * Math.sin(k * 2.7) ** 2
          g.path(
            Array.from({ length: 6 }, (_, j) => {
              const a = (j / 5) * 4.6
              return [p[0] + 0.9 - Math.cos(a) * h, 0.5 + Math.sin(a) * h * 0.9, p[2] + (k % 2) * 0.3]
            }),
            { rank: 0, w: 2, over: 0 }
          )
          g.line([p[0] - 0.8, 0.8, p[2] + 0.9], [p[0] - 1.5, 1.5 + h, p[2] + 1.1], { rank: 0, w: 1.5, over: 0 })
        }
      })
    )
  }
  // the gauge that shows it
  g.at(119.2, 0, 79, -Math.PI / 2, () => {
    g.box(0, 1, 0, 1.7, 14.6, 0.24, 'teal', { shard: 4, tone: 0.25, pen: OUT, base: true })
    for (let k = 0; k <= 20; k++)
      g.line([-0.7, 1.8 + k * 0.64, 0.14], [-0.7 + (k % 5 ? 0.35 : 0.7), 1.8 + k * 0.64, 0.14], {
        ...MID,
        rank: k % 5 ? 2 : 0,
        w: k % 5 ? 1.1 : 1.8,
        over: 0
      })
    for (const [y, t] of [
      [1.8, '0'],
      [8.2, '50'],
      [14.6, '100']
    ])
      txt(g, t, 1.05, y - 0.25, 0.14, 0.62, { align: 'l', rank: 1, w: 1.8 })
    for (const [y, t] of [
      [12.6, 'HI (IGNORED)'],
      [3.4, 'LO (MORE TEA)']
    ]) {
      g.line([-0.9, y, 0.15], [0.9, y, 0.15], { ...ORANGE, w: 2.2, rank: 0 })
      txt(g, t, -1.1, y - 0.2, 0.15, 0.5, { ...ORANGE, align: 'r', rank: 1, w: 1.6 })
    }
    bubble(g, 2.6, 5.4, 0.95, 'LT', 3, { z: 0.2 })
    g.line([0.9, 5.4, 0.2], [1.65, 5.4, 0.2], MID)
    txt(g, '4-20 MA, MOSTLY', 3.8, 5.2, 0.2, 0.42, { ...ORANGE, align: 'l', rank: 1, w: 1.5 })
    g.at(0, 1.8, 0.3, 0, () =>
      mv(w, 'level', { trigger: T, p: { h: 12.8 }, range: 150 }, () => {
        g.path(
          [
            [-0.85, 0, 0],
            [0.85, 0, 0]
          ],
          { color: 3, w: 6, rank: 0, over: 0 }
        )
        g.path(
          [
            [0.85, 0.42, 0],
            [0.2, 0, 0],
            [0.85, -0.42, 0],
            [0.85, 0.42, 0]
          ],
          { color: 3, w: 2.4, rank: 0, over: 0 }
        )
      })
    )
  })
}
/** Eight containers stood on end by somebody who had never heard of dominoes. */
export function dominoes(w) {
  const g = w.s,
    X = 117.4,
    N = 8,
    z = (i) => 18.6 - i * 3.75,
    C = ['rust', 'teal', 'amber', 'white', 'slate', 'red', 'steel', 'amber'],
    T = { x: X - 1.2, z: z(0) + 0.4, r: 4.2, speed: 4, any: true, again: 32 }
  for (let i = 0; i < N; i++)
    g.at(X, 0, z(i) - 1.2, 0, () =>
      mv(
        w,
        'domino',
        {
          name: 'container',
          trigger: i ? T : { ...T, sound: 'metal', pop: 'AS STACKED', score: 250 },
          p: { i, n: N },
          hit: { at: [X, 1.6, z(i)], r: 1.55, h: 2.6, kind: 'metal' },
          range: 140
        },
        () => {
          g.box(0, 0, 1.2, 2.5, 6.1, 2.4, C[i], { ...F, pen: { ...OUT, w: 1.8 }, base: true, tone: 0.05 * (i % 3) })
          for (const x of [-0.62, 0, 0.62]) g.line([x, 0.25, 0 - 0.02], [x, 5.85, 0 - 0.02], { ...THIN, over: 0 })
          for (const u of [0.5, 1.2, 1.9]) g.line([-1.27, 0.25, u], [-1.27, 5.85, u], { ...THIN, over: 0 })
          g.at({ x: -1.29, y: 3.05, z: 1.2, yaw: -Math.PI / 2, pitch: 0, roll: Math.PI / 2 }, () =>
            txt(g, ['TOO', 'UP', 'SIDE', 'THIS', 'OR', 'UP', 'SIDE', 'THIS'][i], 0, -0.5, 0, 1.15, { rank: 1, w: 2.6 })
          )
        }
      )
    )
  pop(w, 113.4, 14, Math.PI / 2, [2.5, 6.4], [1, 9.8], ['NOT A RECOMMENDED', 'METHOD OF STORAGE'], {
    size: 0.72,
    lead: 30,
    at: [88, 11],
    hold: 3.6
  })
}
/** Gear and pinion on the island. Sixteen teeth into eight, so two turns to one, and they do mesh. */
export function gears(w) {
  const g = w.s,
    cx = 18,
    cz = -151,
    n = [16, 8],
    pr = [3.6, 1.8],
    W = -0.42,
    d = 0.7,
    wheel = (N, R, ph, H, col) => {
      const P = [],
        u = (R * 0.5) / (R > 3 ? 4 : 2)
      for (let i = 0; i < N; i++)
        for (const [t, q] of [
          [-0.29, R - u * 0.95],
          [-0.15, R + u * 0.9],
          [0.15, R + u * 0.9],
          [0.29, R - u * 0.95]
        ]) {
          const a = ((i + t) / N) * TAU + ph
          P.push([Math.sin(a) * q, Math.cos(a) * q])
        }
      const top = P.map(([x, z]) => [x, H, z])
      for (let i = 0; i < P.length; i++) {
        const p = P[i],
          q = P[(i + 1) % P.length]
        g.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [p[0], H, p[1]], col, F)
      }
      g.face(top, col, { shard: 4 })
      g.path([...top, top[0]], { ...OUT, over: 0 })
      return u
    }
  const dir = [Math.sin(d), Math.cos(d)],
    far = pr[0] + pr[1] + 0.12
  g.at(cx, 0.05, cz, 0, () => {
    mv(
      w,
      'turn',
      { name: 'gear wheel', score: 200, p: { axis: 'yaw', w: W }, hit: { r: 4, h: 2.2, hp: 15, kind: 'metal' }, range: 120 },
      () => {
        wheel(n[0], pr[0], d, 1.3, 'amber')
        g.circle([0, 1.33, 0], 2.7, { seg: 16, ...MID, over: 0 })
        g.lathe(
          [
            [0.9, 1.3],
            [0.9, 1.9],
            [0.02, 1.9]
          ],
          'white',
          { seg: 10, rings: [0, 1], pen: MID }
        )
        for (let k = 0; k < 5; k++) {
          const p = polar(1.85, (k / 5) * TAU, 1.34)
          g.circle(p, 0.5, { seg: 8, ...MID, over: 0 })
        }
      }
    )
  })
  g.at(cx + dir[0] * far, 0.05, cz + dir[1] * far, 0, () =>
    mv(
      w,
      'turn',
      { name: 'pinion', p: { axis: 'yaw', w: -W * (n[0] / n[1]) }, hit: { r: 2, h: 2.2, hp: 15, kind: 'metal' }, range: 120 },
      () => {
        wheel(n[1], pr[1], d + Math.PI + Math.PI / n[1], 1.5, 'teal')
        g.lathe(
          [
            [0.4, 1.5],
            [0.4, 2.6],
            [0.02, 2.6]
          ],
          'white',
          { seg: 8, rings: [0, 1], pen: MID }
        )
      }
    )
  )
  pop(w, 27, -141, Math.PI, [4, 2], [6.4, 6], ['16 TEETH INTO 8.', 'YES, WE COUNTED'], {
    size: 0.72,
    lead: 0,
    at: [38, -128],
    r: 12,
    hold: 4.2
  })
}
/** The desk lamp. Its head turns above the last hairpin and keeps the light on whoever is in it. */
export function deskLamp(w) {
  const g = w.s,
    B = [-6, 0, -188],
    E = [0, 27, -177],
    J = [18, 22.5, -151],
    arm = (a, b) => {
      for (const k of [-0.7, 0.7])
        beam(g, [a[0] + k, a[1], a[2] + k * 0.5], [b[0] + k, b[1], b[2] + k * 0.5], 0.42, 'white', { edges: 2, pen: OUT, shard: 9 })
      const P = []
      for (let i = 0; i <= 26; i++) {
        const t = 0.12 + (i / 26) * 0.5
        P.push([lerp(a[0], b[0], t) + (i % 2 ? 0.55 : -0.55), lerp(a[1], b[1], t) + 1.5, lerp(a[2], b[2], t)])
      }
      g.path(P, { ...MID, over: 0 })
    }
  g.lathe(
    [
      [5.2, 0],
      [5.2, 0.7],
      [4.2, 1.3],
      [0.9, 1.7],
      [0.9, 2.4],
      [0.02, 2.4]
    ],
    'teal',
    { x: B[0], z: B[2], seg: 20, rings: [1, 2, 3], pen: OUT }
  )
  w.wall({ x: B[0], z: B[2], r: 5.2, y0: -1, y1: 1.6 })
  arm([B[0], 2, B[2]], E)
  arm(E, J)
  for (const p of [E, J])
    g.at({ x: p[0], y: p[1], z: p[2], roll: Math.PI / 2, yaw: 0.6 }, () =>
      g.lathe(
        [
          [1.2, -1],
          [1.2, 1],
          [0.02, 1]
        ],
        'amber',
        { seg: 10, rings: [0, 1], pen: MID }
      )
    )
  g.at(J[0], J[1], J[2], 0, () => {
    g.tube(
      [
        [0, 0, 0],
        [0, -1.6, 0]
      ],
      0.4,
      'white',
      { seg: 6 }
    )
    mv(
      w,
      'follow',
      { free: true, trigger: { x: 36, z: -141, y: 0, r: 11, speed: 3, again: 11 }, p: { a: Math.PI, T: 3.7 }, range: 200 },
      () => {
        const T = -0.72
        g.at({ y: -1.6, roll: T * -1 }, () => {
          g.lathe(
            [
              [4.3, -6.2],
              [3.6, -4.2],
              [1.5, -1.9],
              [1.3, -0.4],
              [0.02, 0]
            ],
            'teal',
            { seg: 18, rings: [0, 1, 2, 3], pen: OUT }
          )
          g.lathe(
            [
              [1.25, -2.0],
              [3.5, -4.3],
              [4.2, -6.15]
            ],
            'white',
            { seg: 18, lines: false, tone: -0.2 }
          )
          g.material('lamp', () => g.blob(0, -5.1, 0, 1.25, 1.35, 1.25, 'glow', { rough: 0, seg: 9 }))
          g.circle([0, -5.1, 0], 1.3, { axis: 'z', seg: 10, ...MID, over: 0 })
        })
        const y = -J[1] + 0.07,
          r = 18.2
        for (const [q, o] of [
          [5.6, 2.4],
          [4.4, 1.4]
        ])
          g.path(
            Array.from({ length: 27 }, (_, i) => {
              const a = (i / 26) * TAU
              return [r + Math.sin(a) * q * 1.15, y, Math.cos(a) * q]
            }),
            { ...YELLOW, w: o, rank: 0, over: 0 }
          )
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + 0.3
          dash(
            g,
            [5.6 + Math.sin(a) * 2.6, -5.4 - Math.sin(a) * 2.4, Math.cos(a) * 3.4],
            [r + Math.sin(a) * 6.3, y, Math.cos(a) * 5.6],
            { ...YELLOW, w: 1.1, rank: 0 },
            [2.4, 1.5]
          )
        }
      }
    )
  })
  pop(w, 41, -168, Math.PI, [-1, 1], [1.4, 5.4], ['DESK LAMP.', 'IT LIKES YOU'], { size: 0.85, lead: 24, at: [36, -138], r: 11, hold: 3.4 })
}
/** Limit switch, roller lever, for people who go wide. */
export function limitSwitch(w, x, z, yaw, tag) {
  const g = w.s
  g.at(x, 0, z, yaw, () => {
    g.object(
      { kind: 'metal', hp: 9, name: 'limit switch', drag: 0.08, score: 120, solid: { x: 0, z: -0.4, w: 1.8, d: 1.2, h: 3.4 } },
      () => {
        g.line([0, 0, -0.4], [0, 0.9, -0.4], { ...BIG, w: 6 })
        g.box(0, 0.8, -0.4, 1.8, 2.7, 1.1, 'amber', { shard: 1.2, pen: OUT, base: true })
        txt(g, tag, 0, 1.1, 0.18, 0.5, { rank: 1, w: 2 })
        g.circle([0, 2.7, 0.18], 0.42, { axis: 'z', seg: 10, ...MID })
      }
    )
    g.at(0, 2.7, 0.35, 0, () =>
      mv(
        w,
        'lever',
        {
          trigger: {
            x: x + Math.sin(yaw) * 1.2,
            z: z + Math.cos(yaw) * 1.2,
            r: 3.1,
            speed: 3,
            again: 1.6,
            sound: 'relay',
            pop: tag + ' MADE',
            score: 40
          },
          p: { a: 0.9, axis: Math.abs(Math.sin(yaw)) > 0.7 ? 'pitch' : 'roll' },
          range: 90
        },
        () => {
          g.box(0, -0.2, 0, 0.32, 2.3, 0.22, 'white', { ...F, pen: MID, base: true })
          hoop(g, [0, 2.1, 0.1], [0, 0, 1], 0.52, { ...OUT, w: 2.6 }, 12)
          hoop(g, [0, 2.1, 0.1], [0, 0, 1], 0.16, MID, 6)
        }
      )
    )
  })
}
/** Drawn puffs: n clouds in a row, each a little bigger than the last; the row moves up one place and starts again. */
export function puffs(
  w,
  x,
  y,
  z,
  { n = 4, r0 = 0.3, r1 = 1.2, d = [0.25, 1.5, 0], T = 0.7, yaw = 0, range = 120, o = {}, at = 0, key = 'puffs' } = {}
) {
  const g = w.s
  g.at(x, y, z, 0, () =>
    mv(w, key, { kind: 'cloth', p: { dx: d[0], dy: d[1], dz: d[2], T, at }, range }, () => {
      for (let i = 0; i < n; i++)
        g.at(d[0] * i, d[1] * i, d[2] * i, yaw, () => {
          const r = lerp(r0, r1, i / Math.max(1, n - 1)),
            P = [],
            b = 5 + (i % 2),
            ph = i * 1.3
          for (let k = 0; k <= b * 3; k++) {
            const a = (k / (b * 3)) * TAU,
              q = r * (0.8 + 0.28 * Math.abs(Math.sin((a * b) / 2 + ph)))
            P.push([Math.sin(a) * q * 1.15, Math.cos(a) * q, 0])
          }
          g.path(P, { rank: 0, w: 1.7, over: 0, wob: 0.5, ...o })
          g.path(
            [
              [-r * 0.3, r * 0.1, 0],
              [0, r * 0.32, 0],
              [r * 0.28, r * 0.05, 0],
              [r * 0.05, -r * 0.1, 0]
            ],
            { rank: 0, w: 1.2, over: 0, ...o }
          )
        })
    })
  )
}
/** Screw of the freighter, on the turning gear. Axis along world z. */
export function screw(w, x, y, z) {
  const g = w.s
  g.at(x, y, z, -Math.PI / 2, () =>
    mv(w, 'turn', { name: 'propeller', p: { axis: 'roll', w: 1.25 }, range: 120 }, () => {
      hoop(g, [0, 0, 0], [1, 0, 0], 0.5, OUT, 8)
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.5,
          P = []
        for (let i = 0; i <= 8; i++) {
          const u = (i / 8) * TAU,
            r = 1.6 + Math.cos(u) * 1.25,
            q = Math.sin(u) * 0.62
          P.push([q * 0.5, Math.cos(a) * r - Math.sin(a) * q, Math.sin(a) * r + Math.cos(a) * q])
        }
        g.path(P, { ...OUT, rank: 0, over: 0 })
      }
    })
  )
}
/** Three letters that keep leaving the inspector. */
export function snore(w, x, y, z, yaw) {
  const g = w.s,
    d = [0.55, 0.75, 0]
  g.at(x, y, z, 0, () =>
    mv(w, 'puffs', { kind: 'paper', p: { dx: Math.cos(yaw) * d[0], dy: d[1], dz: -Math.sin(yaw) * d[0], T: 1.6 }, range: 80 }, () =>
      g.at(0, 0, 0, yaw, () => {
        for (let i = 0; i < 4; i++) g.text('Z', d[0] * i, d[1] * i, 0, 0.35 + i * 0.2, { rank: 0, w: 1.8 + i * 0.3 })
      })
    )
  )
}
/** One bolt, two washers, two plates and a nut on a standing axis. They go together while you go round them; the nut turns once for every pitch it climbs. */
export function bolt(w) {
  const g = w.s,
    k = 1.06,
    X = 266,
    Y = 5.6,
    Z = -262,
    p = w.road.at(M.sweep2 - 6, 0, {}),
    T = { x: p.x, z: p.z, r: 14, speed: 4, again: 12 },
    hex = (r, y, c, th) => {
      const P = Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * r, Math.cos((i / 6) * TAU) * r])
      g.prism(P, y, y + th, c, { shard: 9, pen: OUT, bottom: true, base: true })
    },
    lath = (P, c, o) => g.lathe(P, c, { seg: 14, pen: MID, ...o }),
    part = (d, draw, pitch = 0) =>
      mv(w, 'bolt', { trigger: T, p: { d: d * k, pitch: pitch * k }, range: 170 }, () => g.at({ scale: k }, draw))
  g.at(X, Y, Z, -2.5, () => {
    dash(g, [0, -3, 0], [0, 35, 0], { ...ORANGE, w: 1.7, rank: 0 }, [2.6, 0.6, 0.6, 0.6])
    part(-17.45, () => {
      hex(3.4, 26.4, 'amber', 2.3)
      lath(
        [
          [3.2, 28.7],
          [2.4, 29.2],
          [0.02, 29.2]
        ],
        'amber',
        { rings: [1] }
      )
      lath(
        [
          [1.7, 13.6],
          [1.9, 14],
          [1.9, 26.4]
        ],
        'white',
        { rings: [] }
      )
      lath(
        [
          [0.02, 13.6],
          [1.7, 13.6]
        ],
        'white',
        { lines: false }
      )
      for (let i = 0; i < 13; i++)
        g.path(
          Array.from({ length: 6 }, (_, j) => polar(1.95, (j / 12) * TAU + Math.PI * 1.5 + 0.7, 14.1 + i * 0.46 + j * 0.038)),
          { ...MID, over: 0 }
        )
    })
    const ring = (y) =>
        lath(
          [
            [2, y],
            [3.7, y],
            [3.7, y + 0.45],
            [2, y + 0.45]
          ],
          'steel',
          { rings: [1, 2, 3], pen: OUT }
        ),
      plate = (y, s) => {
        g.at(s * 1.8, y, 0, 0, () => {
          g.box(0, 0, 0, 12, 0.9, 7, 'teal', { ...F, pen: OUT, base: true })
          for (let x = -5.8; x < 5.6; x += 1.15) g.line([x, 0, 3.52], [x + 0.7, 0.9, 3.52], { ...THIN, rank: 1, over: 0 })
        })
        g.circle([0, y + 0.92, 0], 2.1, { seg: 12, ...MID })
      }
    part(-2.7, () => ring(11.2))
    part(-1, () => plate(8.6, 1))
    g.at({ scale: k }, () => plate(6.7, -1))
    part(1.65, () => ring(4.6))
    part(
      3.2,
      () => {
        hex(3.4, 0.6, 'amber', 2.4)
        g.circle([0, 3.02, 0], 1.9, { seg: 12, ...MID })
      },
      0.46
    )
    for (const [x, y] of [
      [-6, -5.6],
      [6, -5.6]
    ])
      g.line([x * k, y, 0], [x * k, 6.7 * k, 0], { ...OUT, w: 2.6 })
  })
  w.wall({ x: X, z: Z, r: 6, y0: -1, y1: 4 })
  const q = w.road.at(M.sweep2 + 34, 15, {})
  pop(w, q.x, q.z, q.yaw, [-6, 15], [-3, 19], ['HOLDS IT ALL', 'TOGETHER. QTY 1'], { size: 1.15, lead: 40, r: 16, hold: 4.6 })
}
