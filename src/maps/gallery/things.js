// What stands about in the museum. Nearly all of it asks to be knocked over.
import { TAU } from '../../core/math.js'
import { EASEL, FRIDGE, LEVEL, PAGES, PLACES, PORTRAITS, RING } from './plan.js'
import { CHALK, FINE, GILT, PEN, rule, THIN } from './fabric.js'
import { pans, salon } from './salon.js'

const put = (w, x, z, yaw, fn) => w.stand(x, z, yaw, fn),
  /** A card with something written on it, on a little stand. */
  sign = (w, x, z, yaw, lines, { size = 0.26, width = 1.5 } = {}) =>
    put(w, x, z, yaw, (g) =>
      g.object({ kind: 'wood', hp: 2, toss: true, name: 'sign', score: 10 }, () => {
        g.tube(
          [
            [0, 0, 0],
            [0, 1.1, -0.05]
          ],
          0.05,
          'brass',
          { seg: 4, pen: THIN }
        )
        g.box(0, 0, 0, 0.5, 0.06, 0.4, 'brass', { shard: 2, pen: THIN })
        g.at({ x: 0, y: 1.1, z: 0, pitch: -0.45 }, () => {
          g.box(0, 0, -0.03, width, 0.3 + lines.length * size * 1.35, 0.05, 'white', { shard: 3, pen: THIN })
          lines.forEach((t, i) => g.text(t, 0, 0.16 + (lines.length - 1 - i) * size * 1.35, 0.01, size, { w: 1.4 }))
        })
      })
    )

// ---- ropes, benches, plants
/** A rope on brass posts through these points. */
function rope(w, pts) {
  const g = w.s
  pts.forEach(([x, z]) =>
    put(w, x, z, g.r() * 3, () =>
      g.object({ kind: 'metal', toss: true, hp: 2, name: 'rope post', score: 10 }, () => {
        g.lathe(
          [
            [0.24, 0],
            [0.22, 0.07],
            [0.05, 0.14],
            [0.045, 0.98],
            [0.1, 1.04],
            [0.02, 1.14]
          ],
          'brass',
          { seg: 6, rings: [1, 4], pen: THIN }
        )
      })
    )
  )
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i],
      [x1, z1] = pts[i + 1],
      L = Math.hypot(x1 - x0, z1 - z0)
    put(w, (x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, () =>
      g.object({ kind: 'cloth', hp: 1.5, drag: 0.01, name: 'rope', score: 10, solid: { w: L - 0.3, d: 0.2, h: 1 } }, () => {
        const P = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((u) => [u * L, 0.98 - 0.42 * (1 - (u * 2) ** 2), 0])
        g.tube(P, 0.055, 'red', { seg: 4, cap: false, lines: 1, pen: { ...PEN, w: 1.8 } })
      })
    )
  }
}
const bench = (w, x, z, yaw, L = 3.4) =>
  put(w, x, z, yaw, (g) =>
    g.object({ kind: 'wood', hp: 5, drag: 0.04, name: 'bench', score: 30, detail: 1 }, () => {
      g.box(0, 0.42, 0, L, 0.2, 0.95, 'oak', { shard: 3, top: 'dark', pen: PEN })
      for (const s of [-1, 1]) {
        g.box(s * (L / 2 - 0.35), 0, 0.32, 0.12, 0.42, 0.12, 'oak', { shard: 2, pen: THIN })
        g.box(s * (L / 2 - 0.35), 0, -0.32, 0.12, 0.42, 0.12, 'oak', { shard: 2, pen: THIN })
      }
      for (let i = 1; i < 4; i++) g.line([(i / 4 - 0.5) * L, 0.63, -0.45], [(i / 4 - 0.5) * L, 0.63, 0.45], FINE)
    })
  )
const palm = (w, x, z, k = 1) =>
  put(w, x, z, 0, (g) => {
    const pot = g.object({ kind: 'stone', hp: 8, drag: 0.04, name: 'flowerpot', score: 20, solid: 'round' }, () =>
      g.lathe(
        [
          [0.42 * k, 0],
          [0.62 * k, 0.75 * k],
          [0.7 * k, 0.8 * k],
          [0.66 * k, 0.95 * k]
        ],
        'rose',
        { seg: 8, rings: [2, 3], pen: PEN }
      )
    )
    g.object({ kind: 'foliage', on: pot, hp: 3, solid: false, name: 'palm', score: 30 }, () => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + g.r() * 0.3,
          L = (1.7 + g.r()) * k,
          up = (2.1 + g.r() * 1.2) * k,
          P = [0, 0.35, 0.7, 1].map((t) => [Math.sin(a) * L * t, 0.9 * k + up * Math.sin(t * 2.1), Math.cos(a) * L * t])
        g.material('foliage', () => {
          for (let j = 0; j < 3; j++) {
            const [p, q] = [P[j], P[j + 1]],
              s = 0.26 * k * (1 - j * 0.25),
              e = [Math.cos(a) * s, 0, -Math.sin(a) * s]
            g.quad(
              [p[0] - e[0], p[1], p[2] - e[2]],
              [p[0] + e[0], p[1], p[2] + e[2]],
              [q[0] + e[0] * 0.7, q[1], q[2] + e[2] * 0.7],
              [q[0] - e[0] * 0.7, q[1], q[2] - e[2] * 0.7],
              'leaf',
              {
                shard: 3,
                both: true
              }
            )
          }
        })
        g.path(P, { ...THIN, over: 0 })
      }
    })
  })

// ---- sculptures
/** A plinth with something on it. what(g): drawn standing on the plinth. */
const plinth = (w, x, z, yaw, name, what, { h = 1.15, r = 0.75, score = 60, light = false } = {}) =>
  put(w, x, z, yaw, (g) => {
    const below = g.object({ kind: 'stone', hp: 8, drag: 0.09, name: 'plinth', score: 20, detail: 1 }, () => {
      g.box(0, 0, 0, r * 2.2, 0.16, r * 2.2, 'marble', { shard: 3, pen: PEN })
      g.box(0, 0.16, 0, r * 1.8, h - 0.32, r * 1.8, 'stone', { shard: 3, pen: PEN })
      g.box(0, h - 0.16, 0, r * 2.1, 0.16, r * 2.1, 'marble', { shard: 3, pen: PEN })
      g.quad([-0.34, h * 0.42, r * 0.92], [0.34, h * 0.42, r * 0.92], [0.34, h * 0.66, r * 0.92], [-0.34, h * 0.66, r * 0.92], 'brass')
    })
    g.at(0, h, 0, 0, () =>
      g.object({ kind: light ? 'paper' : 'stone', hp: 6, on: below, drag: 0.05, name, score, toss: true, detail: 0 }, () => what(g))
    )
  })
const BUST = {
  /** A bust of nobody in particular, with a very good opinion of himself. */
  head(g) {
    g.lathe(
      [
        [0.34, 0],
        [0.24, 0.2],
        [0.16, 0.42]
      ],
      'marble',
      { seg: 8, rings: [0, 1], pen: THIN }
    )
    g.blob(0, 0.36, 0.02, 0.56, 0.24, 0.34, 'marble', { rough: 0.05, seg: 9 })
    g.at({ x: 0, y: 0.92, z: 0.05, pitch: -0.14 }, () => {
      g.blob(0, 0, 0, 0.3, 0.38, 0.33, 'marble', { rough: 0.04, seg: 9 })
      g.face(
        [
          [-0.05, 0.04, 0.3],
          [0.05, 0.04, 0.3],
          [0, -0.1, 0.52]
        ],
        'marble',
        { both: true }
      )
      g.path(
        [
          [-0.2, 0.1, 0.29],
          [-0.12, 0.13, 0.32],
          [-0.05, 0.1, 0.33]
        ],
        THIN
      )
      g.path(
        [
          [0.05, 0.1, 0.33],
          [0.12, 0.13, 0.32],
          [0.2, 0.1, 0.29]
        ],
        THIN
      )
      g.path(
        [
          [-0.1, -0.2, 0.3],
          [0, -0.18, 0.33],
          [0.1, -0.2, 0.3]
        ],
        PEN
      )
      for (let i = 0; i < 7; i++)
        g.circle([-0.27 + i * 0.09, 0.28 + (i % 2) * 0.05, 0.2 - Math.abs(i - 3) * 0.05], 0.08, { axis: 'z', seg: 6, ...THIN })
    })
  },
  /** A nose. Only the nose. */
  nose(g) {
    g.wonk({ h: 2, lean: [0.1, 0.1] }, () => {
      const P = [
        [0.16, 1.95, 0],
        [0.42, 0.9, 0.42],
        [0.62, 0.42, 0.7],
        [0.3, 0.06, 0.62],
        [0, 0, 0.5]
      ]
      for (const s of [-1, 1])
        for (let i = 0; i < P.length - 1; i++) {
          const [a, b] = [P[i], P[i + 1]],
            q = [
              [s * a[0], a[1], 0],
              [s * b[0], b[1], 0],
              [s * b[0] * 0.35, b[1], b[2] + 0.35],
              [s * a[0] * 0.35, a[1], a[2] + 0.35]
            ]
          g.face(s > 0 ? q : q.reverse(), 'marble', { both: true, tone: 0.05 * i })
          g.line([s * a[0], a[1], 0], [s * b[0], b[1], 0], PEN)
        }
      g.quad([-0.2, 0.42, 1.05], [0.2, 0.42, 1.05], [0.06, 1.95, 0.35], [-0.06, 1.95, 0.35], 'marble', { both: true, tone: -0.15 })
      for (const s of [-1, 1]) g.blob(s * 0.26, 0.12, 0.62, 0.15, 0.09, 0.2, 'iron', { rough: 0.05, seg: 6 })
      g.path(
        [
          [-0.06, 1.95, 0.36],
          [-0.2, 0.42, 1.06],
          [0, 0.22, 1.12],
          [0.2, 0.42, 1.06],
          [0.06, 1.95, 0.36]
        ],
        PEN
      )
    })
  },
  /** A horse that has decided to stand on one leg. */
  horse(g) {
    g.at({ x: 0, y: 0, z: 0, roll: 0.1 }, () => {
      g.tube(
        [
          [0, 0, 0],
          [0.05, 0.6, 0.05],
          [0, 1.15, 0]
        ],
        [0.1, 0.09, 0.16],
        'marble',
        { seg: 6, pen: THIN }
      )
      g.blob(0, 1.45, 0, 0.75, 0.38, 0.34, 'marble', { rough: 0.06, seg: 9 })
      g.tube(
        [
          [0.55, 1.6, 0],
          [0.9, 2.1, 0],
          [1, 2.45, 0]
        ],
        [0.26, 0.2, 0.13],
        'marble',
        { seg: 6, pen: THIN }
      )
      g.blob(1.2, 2.5, 0, 0.34, 0.15, 0.14, 'marble', { rough: 0.05, seg: 7 })
      g.tube(
        [
          [0.5, 1.3, 0.1],
          [0.95, 1.2, 0.1],
          [0.9, 0.85, 0.1]
        ],
        [0.11, 0.08, 0.06],
        'marble',
        { seg: 5, pen: THIN }
      )
      g.tube(
        [
          [0.45, 1.3, -0.12],
          [0.8, 1.05, -0.2],
          [0.7, 0.7, -0.2]
        ],
        [0.11, 0.08, 0.06],
        'marble',
        { seg: 5, pen: THIN }
      )
      g.tube(
        [
          [-0.5, 1.3, 0.1],
          [-0.9, 1.1, 0.2],
          [-1.2, 1.3, 0.2]
        ],
        [0.13, 0.09, 0.06],
        'marble',
        { seg: 5, pen: THIN }
      )
      for (let i = 0; i < 4; i++)
        g.path(
          [
            [-0.7, 1.6, 0],
            [-1.1 - i * 0.1, 1.7 + i * 0.1, 0.1],
            [-1.2 - i * 0.12, 1.2 + i * 0.16, 0]
          ],
          THIN
        )
      for (let i = 0; i < 5; i++) g.line([0.62 + i * 0.08, 1.85 + i * 0.14, 0.02], [0.4 + i * 0.1, 1.95 + i * 0.14, 0.1], PEN)
    })
  },
  /** Five eggs, one on top of the other. */
  eggs(g) {
    let y = 0
    for (let i = 0; i < 5; i++) {
      const r = 0.42 - i * 0.055
      g.blob((i % 2 ? 0.1 : -0.08) * i * 0.4, y + r * 1.2, 0, r, r * 1.25, r, 'cream', { rough: 0.02, seg: 9 })
      y += r * 2.35
    }
  },
  /** A traffic cone, in marble. */
  cone(g) {
    g.box(0, 0, 0, 1, 0.12, 1, 'marble', { shard: 3, pen: PEN })
    g.lathe(
      [
        [0.36, 0.12],
        [0.08, 1.5],
        [0.02, 1.54]
      ],
      'marble',
      { seg: 9, rings: [0, 1], pen: THIN }
    )
    for (const y of [0.5, 0.75]) g.circle([0, y, 0], 0.36 - (y - 0.12) * 0.2, { ...PEN, seg: 10 })
  },
  /** A cat with laurels. */
  cat(g) {
    g.blob(0, 0.5, 0, 0.42, 0.55, 0.45, 'marble', { rough: 0.05, seg: 9 })
    g.blob(0, 1.2, 0.12, 0.3, 0.28, 0.28, 'marble', { rough: 0.04, seg: 8 })
    for (const s of [-1, 1]) {
      g.face(
        [
          [s * 0.06, 1.4, 0.1],
          [s * 0.26, 1.36, 0.1],
          [s * 0.2, 1.68, 0.06]
        ],
        'marble',
        { both: true }
      )
      g.path(
        [
          [s * 0.06, 1.4, 0.12],
          [s * 0.2, 1.68, 0.08],
          [s * 0.28, 1.34, 0.12]
        ],
        THIN
      )
      g.path(
        [
          [s * 0.17, 1.24, 0.37],
          [s * 0.11, 1.21, 0.4],
          [s * 0.05, 1.24, 0.4]
        ],
        THIN
      )
      for (let k = 0; k < 2; k++) g.line([s * 0.06, 1.12, 0.4], [s * 0.42, 1.1 + k * 0.08, 0.42], FINE)
      for (let k = 0; k < 4; k++)
        g.path(
          [
            [s * (0.1 + k * 0.05), 1.46 - k * 0.05, 0.2],
            [s * (0.2 + k * 0.05), 1.5 - k * 0.04, 0.26],
            [s * (0.16 + k * 0.06), 1.4 - k * 0.05, 0.26]
          ],
          { ...THIN, ...GILT }
        )
    }
    g.tube(
      [
        [0.3, 0.1, 0.3],
        [0.62, 0.1, 0.1],
        [0.6, 0.12, -0.3]
      ],
      0.08,
      'marble',
      { seg: 5, pen: THIN }
    )
  },
  /** A very thin person waiting for a bus. */
  thin(g) {
    g.wonk({ h: 3, lean: [0.12, 0.2] }, () => {
      g.box(0, 0, 0.1, 0.5, 0.1, 0.8, 'iron', { shard: 2, pen: THIN })
      for (const s of [-1, 1])
        g.tube(
          [
            [s * 0.12, 0.1, 0.1],
            [s * 0.1, 0.8, 0.02],
            [s * 0.05, 1.6, 0]
          ],
          0.05,
          'iron',
          { seg: 4, pen: THIN }
        )
      g.tube(
        [
          [0, 1.55, 0],
          [0, 2.1, 0.02],
          [0, 2.6, 0]
        ],
        [0.1, 0.13, 0.05],
        'iron',
        { seg: 5, pen: THIN }
      )
      g.blob(0, 2.78, 0.02, 0.1, 0.17, 0.12, 'iron', { rough: 0.2, seg: 6 })
      g.tube(
        [
          [-0.13, 2.4, 0],
          [-0.22, 1.9, 0.06],
          [-0.14, 1.45, 0.14]
        ],
        0.035,
        'iron',
        { seg: 4, pen: THIN }
      )
      g.tube(
        [
          [0.13, 2.4, 0],
          [0.34, 2.1, 0.16],
          [0.2, 2.35, 0.34]
        ],
        0.035,
        'iron',
        { seg: 4, pen: THIN }
      )
    })
  }
}

/** A row of tall stones, each a little too close to the next one. */
function dominoes(w) {
  const g = w.s,
    n = 15,
    ids = []
  const at = (i) => {
      const a = -1.25 + i * 0.178
      return [54 + Math.sin(a) * 11.5, 35.5 + Math.cos(a) * 9.5, a]
    },
    [x0, z0] = at(0)
  for (let i = 0; i < n; i++) {
    const [x, z, a] = at(i),
      h = 2.7 + 0.35 * Math.sin(i * 1.9)
    // each faces the next one along the row
    put(w, x, z, a + Math.PI / 2, () => {
      const id = g.object({ kind: 'stone', moving: true, solid: false, name: 'domino', score: 20, detail: 0 }, () => {
        g.wonk({ h, lean: [g.r.range(-0.1, 0.1), 0], taper: 0.12 }, () =>
          g.box(0, 0, 0, 1.5, h, 0.42, i % 3 === 1 ? 'iron' : 'marble', { shard: 4, pen: PEN })
        )
        for (let k = 0; k < 1 + (i % 6); k++)
          g.circle([(k % 2 ? 0.34 : -0.34) * (i % 6 ? 1 : 0), h * (0.3 + 0.2 * Math.floor(k / 2)), 0.24], 0.13, {
            axis: 'z',
            seg: 8,
            ...PEN
          })
      })
      ids.push(id)
      w.mover(id, 'domino', {
        pivot: [x, 0.02, z],
        trigger: { x: x0, z: z0, r: 2.6, speed: 2, again: 26, sound: i ? null : 'dominoes', pop: i ? null : 'OH DEAR' },
        hit: { r: 0.75, h: 2, hp: 5, kind: 'stone' },
        p: { i, a: a + Math.PI / 2, last: i === n - 1 }
      })
    })
  }
}

/** A brass ball on a long wire, and a ring of pencils for it to knock over, one after the other. */
function pendulum(w) {
  const g = w.s,
    { x, z } = RING,
    top = 17
  w.stand(x, z, 0, () => {
    const id = g.object({ kind: 'metal', moving: true, solid: false, name: 'pendulum', hp: Infinity, detail: 0 }, () => {
      g.line([0, 1.5, 0], [0, top, 0], { ...PEN, rank: 0, over: 0 })
      g.material('metal', () => g.blob(0, 1.05, 0, 0.62, 0.62, 0.62, 'gold', { rough: 0, seg: 10 }))
      g.lathe(
        [
          [0.02, 0.12],
          [0.14, 0.4]
        ],
        'iron',
        { seg: 6 }
      )
      g.circle([0, 1.05, 0], 0.63, { ...PEN, seg: 14 })
    })
    w.mover(id, 'pendulum', { pivot: [x, top, z], hit: { r: 0.7, h: 1.6, kind: 'bell', at: [x, 1, z] }, p: { L: top - 1 } })
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU
      g.at(Math.sin(a) * RING.r, 0, Math.cos(a) * RING.r, a, () =>
        g.object({ kind: 'wood', toss: true, hp: 1, name: 'pencil', score: 10 }, () => {
          g.prism(
            [0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * TAU) / 6) * 0.11, Math.sin((k * TAU) / 6) * 0.11]),
            0,
            1,
            ['red', 'gold', 'green', 'blue'][i % 4],
            { shard: 2, pen: FINE }
          )
          g.lathe(
            [
              [0.11, 1],
              [0.01, 1.26]
            ],
            'cream',
            { seg: 6, rings: [], pen: FINE }
          )
        })
      )
    }
    g.circle([0, 0.02, 0], 6, { ...PEN, seg: 40 })
    g.circle([0, 0.02, 0], 6.25, { ...THIN, seg: 40 })
  })
}

/** Things on wires that turn in the draught. */
function mobile(w, x, z, y) {
  const g = w.s
  for (let k = 0; k < 3; k++)
    g.at(x, y - k * 1.5, z, 0, () => {
      const L = 3.4 - k * 0.7,
        id = g.object({ kind: 'metal', moving: true, solid: false, hp: Infinity, detail: 0 }, () => {
          g.path(
            [
              [-L, -0.25, 0],
              [-L * 0.4, 0.1, 0],
              [0, 0.18, 0],
              [L * 0.5, 0.05, 0],
              [L, -0.3, 0]
            ],
            { ...PEN, w: 2 }
          )
          g.line([0, 0.18, 0], [0, 1.6, 0], THIN)
          for (const s of [-1, 1]) {
            g.line([s * L, -0.28, 0], [s * L, -0.9, 0], THIN)
            const r = 0.5 + 0.12 * k,
              c = ['red', 'gold', 'blue', 'white', 'iron', 'red'][k * 2 + (s > 0 ? 1 : 0)]
            const P = Array.from({ length: 9 }, (_, i) => {
              const a = (i / 9) * TAU
              return [s * L + Math.cos(a) * r * (1 + 0.3 * Math.sin(a * 2 + k)), -0.9 - r + Math.sin(a) * r, 0]
            })
            g.face(P, c, { both: true, shard: 3 })
            g.path(P, { ...PEN, closed: true })
          }
        })
      w.mover(id, 'mobile', { p: { v: (k % 2 ? -1 : 1) * (0.22 + k * 0.09), a: k * 1.3 } })
    })
}

/** Curtains across a doorway. They part for whoever comes through. */
function curtains(w, x, z, yaw, width, h, color) {
  const g = w.s
  put(w, x, z, yaw, () => {
    for (const s of [-1, 1])
      g.object({ kind: 'cloth', hp: Infinity, solid: false, moving: true, detail: 0 }, () =>
        g.material('cloth', () => {
          const n = 9,
            a = (s * width) / 2,
            b = s * width * 0.24
          for (let i = 0; i < n; i++) {
            const u = a + ((b - a) * i) / n,
              v = a + ((b - a) * (i + 1)) / n,
              d = (k) => (k % 2 ? 0.2 : -0.12),
              rows = 4
            for (let j = 0; j < rows; j++) {
              const y0 = (h * j) / rows,
                y1 = (h * (j + 1)) / rows
              g.quad([u, y0, d(i)], [v, y0, d(i + 1)], [v, y1, d(i + 1)], [u, y1, d(i)], color, {
                shard: 9,
                both: true,
                tone: i % 2 ? 0.16 : -0.08
              })
            }
            g.line([v, 0.05, d(i + 1)], [v, h - 0.1, d(i + 1)], { ...THIN, sway: 1, over: 0 })
          }
        })
      )
    g.object({ kind: 'metal', hp: Infinity, solid: false, moving: true, detail: 0 }, () => {
      g.tube(
        [
          [-width / 2 - 0.3, h + 0.05, 0],
          [width / 2 + 0.3, h + 0.05, 0]
        ],
        0.09,
        'brass',
        { seg: 5, pen: PEN }
      )
      for (let i = 0; i <= 8; i++) g.circle([(i / 8 - 0.5) * width, h, 0], 0.14, { axis: 'x', seg: 7, ...THIN })
    })
  })
}

/** The cloths. A place without a sheet, and a sheet nobody may see yet, hang under one of these; the hall takes the others down. */
function cloths(w) {
  const g = w.s
  PLACES.forEach((p, i) =>
    g.at(p.x, p.y, p.z, p.yaw, () => {
      const id = g.object({ kind: 'cloth', hp: Infinity, solid: false, moving: true, detail: 0 }, () =>
        g.material('cloth', () => {
          const X = p.w / 2 + 1.5,
            top = p.h + 1.5,
            n = 14,
            m = 5,
            at = (u, v) => {
              const fold = Math.sin(u * 21 + i) * 0.2 * (1 - v * 0.7) + Math.sin(u * 8 + v * 3) * 0.12,
                slack = 0.55 * Math.sin(Math.PI * Math.abs(u * 2 - 1)) * (v > 0.9 ? 1 : 0)
              return [(u * 2 - 1) * X * (1 + 0.03 * (1 - v)), 0.12 + (top - 0.12) * v - slack * 0.3, 0.86 + fold]
            }
          g.sheet(at, n, m, ['cream', 'white', 'stone'][i % 3], {
            both: false,
            lu: [0, 0.21, 0.36, 0.5, 0.67, 0.8, 1],
            lv: [0, 1],
            smooth: false,
            pen: { ...PEN, sway: 1, over: 0 }
          })
          // a cord round it, and a card
          g.path(
            Array.from({ length: 12 }, (_, k) => [(k / 11 - 0.5) * 2.1 * X, top * 0.56 + 0.25 * Math.sin(k), 1.2]),
            { ...PEN, w: 2.2, color: 1, sway: 1 }
          )
        })
      )
      w.mover(id, 'cloth', { p: { place: i } })
    })
  )
}

/** The hooks and pencilled outlines on your own wall, waiting for a drawing; and gilt frames for the five pencils. */
function hooks(w) {
  const g = w.s
  for (const p of PAGES)
    g.at(p.x, p.y, p.z, p.yaw, () => {
      g.path(
        [
          [-p.w / 2, 0, 0.03],
          [p.w / 2, 0, 0.03],
          [p.w / 2, p.h, 0.03],
          [-p.w / 2, p.h, 0.03]
        ],
        { ...THIN, ...CHALK, closed: true, w: 1.3 }
      )
      g.line([0, p.h + 0.3, 0.02], [0.02, p.h + 0.42, 0.12], { ...PEN, w: 2 })
      g.path(
        [
          [-p.w * 0.36, p.h, 0.03],
          [0, p.h + 0.34, 0.05],
          [p.w * 0.36, p.h, 0.03]
        ],
        THIN
      )
    })
  const T = PAGES[5]
  g.at(T.x + 1.4, T.y + T.h + 0.75, T.z, T.yaw, () => g.text('DRAWN BY YOU', 0, 0, 0.04, 0.8, { ...CHALK, w: 2.6, rank: 0 }))
  for (const p of PORTRAITS)
    g.at(p.x, p.y, p.z, p.yaw, () =>
      g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 1 }, () =>
        g.material('metal', () => {
          const X = p.w / 2,
            f = 0.42
          for (const [a, b, c, d] of [
            [
              [-X - f, -f],
              [X + f, -f],
              [X, 0],
              [-X, 0]
            ],
            [
              [X + f, -f],
              [X + f, p.h + f],
              [X, p.h],
              [X, 0]
            ],
            [
              [X + f, p.h + f],
              [-X - f, p.h + f],
              [-X, p.h],
              [X, p.h]
            ],
            [
              [-X - f, p.h + f],
              [-X - f, -f],
              [-X, 0],
              [-X, p.h]
            ]
          ]) {
            g.quad([...a, 0.05], [...b, 0.05], [...c, 0.24], [...d, 0.24], 'gold', { shard: 4 })
            g.line([...a, 0.07], [...b, 0.07], PEN)
            g.line([...d, 0.26], [...c, 0.26], THIN)
          }
        })
      )
    )
  const P = PORTRAITS[2]
  g.at(P.x, P.y + P.h + 1, P.z, P.yaw, () => g.text('THE FIVE PENCILS', 0, 0, 0.04, 0.8, { ...CHALK, w: 2.6, rank: 0 }))
}

// ---- the great hall
/** All the gold nibs there are, on velvet, under glass. Those that have not been found are only drawn. */
function glassCase(w) {
  const g = w.s
  put(w, 20, -10, 0, () => {
    const foot = g.object({ kind: 'wood', hp: 9, drag: 0.08, name: 'show case', score: 60, detail: 1 }, () => {
      g.box(0, 0.1, 0, 5.6, 0.85, 2.1, 'dark', { shard: 3, pen: PEN })
      g.box(0, 0.95, 0, 5.9, 0.12, 2.4, 'gold', { shard: 3, top: 'red', pen: PEN })
    })
    g.object({ kind: 'glass', hp: 4, on: foot, name: 'glass case', score: 80, detail: 1, solid: { w: 5.6, d: 2.1, h: 1.35 } }, () => {
      g.box(0, 2.38, 0, 5.7, 0.07, 2.2, 'gold', { shard: 3, skip: 'y+y-', pen: PEN })
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        g.line([x * 2.8, 1.07, z * 1.05], [x * 2.8, 2.4, z * 1.05], { ...PEN, w: 1.8 })
      for (const [x, y] of [
        [-1.9, 1.3],
        [-1.2, 1.5],
        [0.8, 1.25],
        [1.7, 1.6]
      ])
        g.line([x, y, 1.07], [x + 0.35, y + 0.6, 1.07], { ...THIN, ...CHALK, w: 1.5 })
    })
    for (let i = 0; i < 15; i++) {
      const x = -2.25 + (i % 5) * 1.12,
        z = -0.6 + Math.floor(i / 5) * 0.62,
        nib = [
          [0, -0.27],
          [0.1, 0.02],
          [0.06, 0.25],
          [-0.06, 0.25],
          [-0.1, 0.02]
        ].map(([a, b]) => [x + a, 1.1, z - b])
      g.path(nib, { ...THIN, closed: true, ...CHALK })
      const id = g.object({ kind: 'metal', hp: Infinity, solid: false, moving: true, detail: 0 }, () =>
        g.at({ x, y: 1.36 + Math.floor((14 - i) / 5) * 0.2, z, pitch: -0.5 }, () =>
          g.material('metal', () => {
            const N = [
              [0, -0.3, 0.02],
              [0.13, 0.04, 0.05],
              [0.08, 0.32, 0.03],
              [-0.08, 0.32, 0.03],
              [-0.13, 0.04, 0.05]
            ]
            g.face(N, 'gold', { both: true, tone: -0.2 })
            g.path(N, { ...PEN, closed: true, over: 0 })
            g.line([0, -0.28, 0.05], [0, 0.08, 0.07], THIN)
          })
        )
      )
      w.mover(id, 'caseNib', { p: { i } })
    }
  })
  sign(w, 16, -8.4, -0.4, ['GOLD NIBS', 'PLEASE COUNT'], { size: 0.2 })
}

function hall(w) {
  const g = w.s
  for (const p of PLACES.slice(0, 3)) {
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      P = (x, z) => [p.x + c * x + s * z, p.z - s * x + c * z]
    for (const q of [-1, 1]) if (!(p === PLACES[0])) rope(w, [P(q * 8.6, 1.4), P(q * 8.4, 4), P(q * 8.2, 6.6)])
  }
  for (const s of [-1, 1]) {
    bench(w, s * 11, 21, Math.PI / 2 + s * 0.1)
    bench(w, s * 11, 27.5, Math.PI / 2 - s * 0.06)
    palm(w, s * 25.5, 35.5, 1.25)
    palm(w, s * 25.6, -13.5, 1.05)
  }
  plinth(w, 24.6, 14, -Math.PI / 2, 'nose', BUST.nose)
  plinth(w, -24.6, 14, Math.PI / 2, 'horse, on one leg', BUST.horse, { r: 0.9 })
  plinth(w, 24.6, 32, -Math.PI / 2 - 0.3, 'marble cat', BUST.cat)
  plinth(w, -24.6, 32, Math.PI / 2 + 0.3, 'five eggs', BUST.eggs)
  plinth(w, 24.4, -2.6, -Math.PI / 2, 'somebody important', BUST.head)
  plinth(w, -24.4, -2.6, Math.PI / 2, 'somebody important', BUST.head)
  sign(w, 21.2, 13.2, -1.2, ['PLEASE DO', 'NOT TOUCH'])
  sign(w, -21.2, 12.8, 1.2, ['WELL,', 'PERHAPS ONCE'])
  // somebody has been mopping
  put(w, -8.5, 13.5, 0.5, () =>
    g.object({ kind: 'paper', toss: true, hp: 1, name: 'wet floor', score: 20 }, () => {
      for (const s of [-1, 1]) {
        g.quad([-0.42, 0, s * 0.42], [0.42, 0, s * 0.42], [0.3, 1.3, s * 0.05], [-0.3, 1.3, s * 0.05], 'gold', { both: true, shard: 3 })
        g.path(
          [
            [-0.42, 0, s * 0.44],
            [0.42, 0, s * 0.44],
            [0.3, 1.3, s * 0.07],
            [-0.3, 1.3, s * 0.07]
          ],
          { ...PEN, closed: true }
        )
      }
      g.at({ x: 0, y: 0, z: 0.35, pitch: -0.28 }, () => {
        g.circle([0.03, 0.98, 0.02], 0.09, { axis: 'z', seg: 7, ...PEN })
        g.path(
          [
            [0, 0.86, 0.02],
            [-0.1, 0.6, 0.02],
            [0.12, 0.45, 0.02],
            [0.24, 0.62, 0.02]
          ],
          PEN
        )
        g.path(
          [
            [-0.1, 0.6, 0.02],
            [-0.24, 0.4, 0.02],
            [-0.3, 0.52, 0.02]
          ],
          PEN
        )
        g.path(
          [
            [-0.28, 0.24, 0.02],
            [-0.1, 0.2, 0.02],
            [0.06, 0.25, 0.02],
            [0.26, 0.2, 0.02]
          ],
          THIN
        )
      })
    })
  )
  polisher(w)
  glassCase(w)
}
/** A machine that polishes the floor by itself, round and round, all night. */
function polisher(w) {
  const g = w.s
  w.stand(0, 0, 0, () => {
    const id = g.object({ kind: 'metal', moving: true, solid: false, name: 'floor polisher', score: 80, detail: 0 }, () => {
      g.lathe(
        [
          [0.62, 0.05],
          [0.66, 0.2],
          [0.5, 0.42],
          [0.2, 0.5]
        ],
        'red',
        { seg: 10, rings: [0, 1, 2], pen: PEN }
      )
      g.blob(0, 0.62, 0, 0.28, 0.24, 0.28, 'iron', { rough: 0, seg: 8 })
      g.tube(
        [
          [0, 0.55, -0.2],
          [0, 1.15, -0.85],
          [0, 1.35, -1.1]
        ],
        0.05,
        'iron',
        { seg: 5, pen: THIN }
      )
      g.line([-0.32, 1.35, -1.1], [0.32, 1.35, -1.1], { ...PEN, w: 2.2 })
      for (const s of [-1, 1]) g.circle([s * 0.13, 0.7, 0.24], 0.06, { axis: 'z', seg: 6, ...PEN })
      g.path(
        [
          [-0.1, 0.57, 0.27],
          [0, 0.53, 0.29],
          [0.1, 0.57, 0.27]
        ],
        PEN
      )
    })
    w.mover(id, 'polisher', { pivot: [0, 0, 0], hit: { r: 0.9, h: 1.2, hp: 9, kind: 'metal', at: [0, 0.4, 0] } })
  })
}

// ---- the other rooms
function corridor(w) {
  // busts between the windows
  let k = 0
  for (let x = -70; x <= 70; x += 10) {
    if (Math.abs(x) < 15) continue
    plinth(
      w,
      x,
      -32.4,
      0,
      ['somebody important', 'marble cone', 'somebody else', 'marble cat'][k % 4],
      [BUST.head, BUST.cone, BUST.head, BUST.cat][k % 4],
      { r: 0.62, h: 1.3 }
    )
    k++
  }
  for (const x of [-45, -20, 20, 45]) bench(w, x, -20.2, 0, 3)
  for (const s of [-1, 1]) palm(w, s * 15.5, -32, 0.9)
}
function west(w) {
  dominoes(w)
  plinth(w, 36, 54, 2.6, 'thin person', BUST.thin, { h: 0.6 })
  plinth(w, 76, 28, -1.6, 'nose', BUST.nose)
  plinth(w, 40, 40, 0.6, 'marble cone', BUST.cone)
  plinth(w, 72, 54, -2.6, 'five eggs', BUST.eggs)
  bench(w, 53, 25, 0.1)
  bench(w, 60, 24.6, -0.12)
  mobile(w, 46, 48, 9.6)
}
function east(w) {
  const g = w.s
  pendulum(w)
  // modern art
  const X = -39,
    Z = 52
  let below = []
  for (let j = 0; j < 4; j++) {
    const row = []
    for (let i = 0; i < 4 - j; i++)
      row.push(
        put(w, X + (i - (3 - j) / 2) * 1.25, Z, 0.05 * (i - j), () =>
          g.at(0, j * 1.12, 0, g.r.range(-0.1, 0.1), () =>
            g.object({ kind: 'wood', toss: true, hp: 1, on: below[i] || below[i - 1] || 0, name: 'art', score: 15 }, () => {
              const c = ['red', 'white', 'blue', 'gold', 'iron'][(i * 2 + j) % 5]
              g.box(0, 0, 0, 1.1, 1.1, 1.1, c, { shard: 3, pen: PEN })
              if ((i + j) % 2) g.circle([0, 0.55, 0.56], 0.34, { axis: 'z', seg: 10, ...PEN })
            })
          )
        )
      )
    below = row
  }
  sign(w, -36.2, 53.4, 0.3, ['UNTITLED', '(TEN BOXES)'], { size: 0.22 })
  plinth(w, -34.5, 42, 1.3, 'thin person', BUST.thin, { h: 0.6 })
  plinth(w, -76, 28, 1.6, 'horse, on one leg', BUST.horse, { r: 0.9 })
  plinth(w, -72, 55, 2.4, 'somebody important', BUST.head)
  bench(w, -46, 45.5, 0.9)
  bench(w, -65, 45, -0.8)
}

/** The staff kitchen, and the fridge. */
function kitchen(w) {
  const g = w.s,
    F = FRIDGE
  g.at(F.x, 0, F.z - 1.3, 0, () => {
    const W = F.w + 1.6,
      hh = 10.4
    g.object({ kind: 'metal', hp: Infinity, detail: 0, solid: { x: -W / 2 + 0.35, z: 0, w: 0.7, d: 2.4, h: hh } }, () =>
      g.wonk({ h: hh, bulge: 0.03, lean: [0.12, 0.08] }, () => {
        // two sides, a top, the freezer door, and round the picture as much of the door as is left
        g.quad([W / 2, 0, 1.2], [W / 2, 0, -1.2], [W / 2, hh, -1.2], [W / 2, hh, 1.2], 'white', { shard: 5, tone: 0.1 })
        g.quad([-W / 2, 0, -1.2], [-W / 2, 0, 1.2], [-W / 2, hh, 1.2], [-W / 2, hh, -1.2], 'white', { shard: 5, tone: 0.2 })
        const y = F.h + 0.3
        for (const [a, b, c, d] of [
          [-W / 2, 0, -F.w / 2, hh],
          [F.w / 2, 0, W / 2, hh],
          [-F.w / 2, y, F.w / 2, hh]
        ])
          g.quad([a, b, 1.2], [c, b, 1.2], [c, d, 1.2], [a, d, 1.2], 'white', { shard: 5 })
        for (const s of [-1, 1]) rule(g, [(s * W) / 2, 0, 1.22], [(s * W) / 2, hh, 1.22], { ...PEN, rank: 0, w: 2.4 })
        rule(g, [-W / 2, hh, 1.22], [W / 2, hh, 1.22], { ...PEN, rank: 0, w: 2.4 })
        rule(g, [-W / 2, y + 0.35, 1.23], [W / 2, y + 0.35, 1.23], { ...PEN, rank: 0 })
        rule(g, [-W / 2, y + 0.47, 1.23], [W / 2, y + 0.47, 1.23], THIN)
        // handles
        for (const [y0, y1] of [
          [y - 3.4, y - 0.4],
          [y + 0.9, y + 2.3]
        ])
          g.tube(
            [
              [W / 2 - 0.4, y0, 1.25],
              [W / 2 - 0.4, y0 + 0.15, 1.6],
              [W / 2 - 0.4, y1 - 0.15, 1.6],
              [W / 2 - 0.4, y1, 1.25]
            ],
            0.11,
            'iron',
            { seg: 5, pen: PEN }
          )
        // letters that hold nothing up
        for (const [t, u, v, c] of [
          ['M', -3.6, y + 2.2, 1],
          ['I', -2.7, y + 2.5, 2],
          ['L', -2.1, y + 2.1, 3],
          ['K', -1.2, y + 2.4, 4],
          ['?', 0.1, y + 2.2, 1]
        ])
          g.text(t, u, v, 1.26, 0.9, { color: c, w: 5, rank: 0, wob: 0.2 })
      })
    )
    // what one sees of it as long as it is only a fridge
    const id = g.object({ kind: 'metal', hp: Infinity, solid: false, moving: true, detail: 0 }, () => {
      g.quad(
        [-F.w / 2 - 0.02, 0, 1.36],
        [F.w / 2 + 0.02, 0, 1.36],
        [F.w / 2 + 0.02, F.h + 0.32, 1.36],
        [-F.w / 2 - 0.02, F.h + 0.32, 1.36],
        'white',
        { shard: 5 }
      )
      g.line([-F.w / 2, 0.35, 1.38], [F.w / 2, 0.35, 1.38], THIN)
      g.at(-1.6, 2.4, 1.4, 0, () => {
        g.quad([-0.9, 0, 0], [0.9, 0.04, 0], [0.88, 1.3, 0], [-0.92, 1.26, 0], 'cream')
        g.path(
          [
            [-0.9, 0, 0.01],
            [0.9, 0.04, 0.01],
            [0.88, 1.3, 0.01],
            [-0.92, 1.26, 0.01]
          ],
          { ...THIN, closed: true }
        )
        ;['WHO ATE', 'MY LUNCH'].forEach((t, i) => g.text(t, 0, 0.75 - i * 0.42, 0.02, 0.26, { w: 1.6, color: 2 }))
        g.circle([0, 1.24, 0.03], 0.1, { axis: 'z', seg: 7, color: 1, w: 4 })
      })
      for (const [x, y, c] of [
        [1.4, 3.4, 4],
        [2.2, 2.9, 3],
        [2.9, 3.8, 1],
        [0.9, 4.6, 2]
      ])
        g.circle([x, y, 1.4], 0.12, { axis: 'z', seg: 7, color: c, w: 5 })
    })
    w.mover(id, 'fridgeDoor', { p: {} })
  })
  // the counter, with the washing-up
  const cup = (x, z, y, c, on) =>
    g.at(x, y, z, g.r() * 6, () =>
      g.object({ kind: 'glass', toss: true, hp: 1, on, name: 'cup', score: 10 }, () => {
        g.lathe(
          [
            [0.13, 0],
            [0.17, 0.3]
          ],
          c,
          { seg: 7, rings: [1], pen: FINE }
        )
        g.circle([0.22, 0.16, 0], 0.09, { axis: 'z', seg: 6, ...THIN })
      })
    )
  for (let i = 0; i < 4; i++)
    put(w, 61.8, -8 + i * 3.1, -Math.PI / 2, () => {
      const c = g.object({ kind: 'wood', hp: 8, drag: 0.08, name: 'cupboard', score: 30, detail: 1 }, () => {
        g.box(0, 0, 0, 3, 1.25, 1.4, 'green', { shard: 3, pen: PEN })
        g.box(0, 1.25, 0.02, 3.05, 0.12, 1.5, 'cream', { shard: 3, pen: PEN })
        for (const s of [-1, 1]) {
          g.path(
            [
              [s * 0.15, 0.15, 0.71],
              [s * 1.35, 0.15, 0.71],
              [s * 1.35, 1.1, 0.71],
              [s * 0.15, 1.1, 0.71]
            ],
            { ...THIN, closed: true }
          )
          g.circle([s * 0.28, 0.65, 0.73], 0.05, { axis: 'z', seg: 5, ...THIN })
        }
      })
      if (i === 1) {
        // a stack that has been growing since Tuesday
        for (let k = 0; k < 9; k++)
          g.at(-0.4 + g.r() * 0.08, 1.37 + k * 0.085, g.r() * 0.08, 0, () =>
            g.object(
              {
                kind: 'glass',
                toss: k % 3 === 0,
                hp: 1,
                on: c,
                solid: k === 0 ? { w: 0.8, d: 0.8, h: 0.8 } : false,
                name: 'plates',
                score: 15
              },
              () =>
                g.lathe(
                  [
                    [0.16, 0],
                    [0.4, 0.07],
                    [0.38, 0.08]
                  ],
                  'white',
                  { seg: 9, rings: [1], pen: FINE }
                )
            )
          )
        cup(0.7, 0.1, 1.37, 'blue', c)
      } else if (i === 2) {
        g.at(0, 1.37, 0, 0, () =>
          g.object({ kind: 'metal', hp: 4, on: c, name: 'coffee machine', score: 60 }, () => {
            g.box(0, 0, 0, 1.2, 1.2, 0.8, 'red', { shard: 2, pen: PEN })
            g.box(0, 0.1, 0.44, 0.9, 0.08, 0.3, 'iron', { shard: 2, pen: THIN })
            g.tube(
              [
                [0, 0.7, 0.4],
                [0, 0.62, 0.55],
                [0, 0.5, 0.55]
              ],
              0.05,
              'iron',
              { seg: 4 }
            )
            for (const s of [-1, 1]) g.circle([s * 0.3, 0.98, 0.42], 0.1, { axis: 'z', seg: 7, ...PEN })
          })
        )
      } else {
        cup(-0.7, 0.2, 1.37, 'rose', c)
        cup(0.3, -0.1, 1.37, 'cream', c)
      }
    })
  // breakfast
  put(w, 40, 1.5, 0.3, () => {
    const t = g.object({ kind: 'wood', hp: 5, drag: 0.06, name: 'table', score: 40, detail: 1 }, () => {
      g.box(0, 0.95, 0, 3.4, 0.12, 1.9, 'cream', { shard: 3, pen: PEN })
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        g.tube(
          [
            [x * 1.5, 0, z * 0.75],
            [x * 1.42, 0.95, z * 0.7]
          ],
          0.06,
          'iron',
          { seg: 4, pen: THIN }
        )
    })
    cup(-0.9, 0.3, 1.07, 'blue', t)
    cup(0.6, -0.4, 1.07, 'white', t)
    g.at(0.1, 1.07, 0.3, 0.4, () =>
      g.object({ kind: 'paper', hp: 1, on: t, solid: false, name: 'newspaper' }, () => {
        g.quad([-0.5, 0.02, 0.35], [0.5, 0.02, 0.35], [0.5, 0.05, -0.35], [-0.5, 0.05, -0.35], 'white', { shard: 3 })
        for (let i = 0; i < 4; i++) g.line([-0.4, 0.06, 0.2 - i * 0.14], [0.4, 0.06, 0.2 - i * 0.14], FINE)
      })
    )
    for (const [x, z, a] of [
      [-1, 1.6, 3.1],
      [1, 1.7, 3.3],
      [-0.9, -1.6, 0.1],
      [2.5, 0.2, -1.7]
    ])
      chair(g, x, z, a)
  })
  put(w, 33.5, -11, 0.4, () => {
    g.object({ kind: 'metal', toss: true, hp: 1, name: 'bucket', score: 15 }, () => {
      g.lathe(
        [
          [0.3, 0],
          [0.42, 0.7]
        ],
        'iron',
        { seg: 8, rings: [0, 1], pen: PEN }
      )
      g.path(
        [
          [-0.42, 0.7, 0],
          [0, 1.05, 0.05],
          [0.42, 0.7, 0]
        ],
        THIN
      )
    })
    g.at(0.9, 0, 0.1, 0, () =>
      g.object({ kind: 'wood', hp: 1, name: 'mop', score: 15 }, () => {
        g.tube(
          [
            [0, 0.3, 0],
            [-0.35, 2.3, -0.3]
          ],
          0.04,
          'oak',
          { seg: 4, pen: THIN }
        )
        for (let i = 0; i < 8; i++)
          g.path(
            [
              [0, 0.35, 0],
              [Math.sin(i) * 0.2, 0.15, Math.cos(i) * 0.2],
              [Math.sin(i) * 0.4, 0.02, Math.cos(i) * 0.4]
            ],
            THIN
          )
      })
    )
  })
  // a clock that has been five to nine since it was hung up
  g.at(47, 7.6, 17.9, Math.PI, () => {
    g.circle([0, 0, 0.1], 1.05, { axis: 'z', seg: 20, ...PEN, w: 2.6, rank: 0 })
    g.circle([0, 0, 0.1], 0.92, { axis: 'z', seg: 20, ...THIN })
    for (let i = 0; i < 12; i++)
      g.line(
        [Math.sin((i * TAU) / 12) * 0.74, Math.cos((i * TAU) / 12) * 0.74, 0.1],
        [Math.sin((i * TAU) / 12) * 0.86, Math.cos((i * TAU) / 12) * 0.86, 0.1],
        PEN
      )
    g.line([0, 0, 0.12], [-0.36, 0.62, 0.12], { ...PEN, w: 2 })
    g.line([0, 0, 0.12], [-0.42, -0.12, 0.12], { ...PEN, w: 2.6 })
  })
}
function chair(g, x, z, yaw, k = 1, c = 'oak') {
  g.at(x, 0, z, yaw, () =>
    g.object({ kind: 'wood', toss: true, hp: 1, name: 'chair', score: 10 }, () => {
      g.box(0, 0.52 * k, 0, 0.6 * k, 0.08, 0.58 * k, c, { shard: 2, pen: THIN })
      for (const [a, b] of [
        [-1, 1],
        [1, 1]
      ])
        g.line([a * 0.26 * k, 0, b * 0.25 * k], [a * 0.26 * k, 0.52 * k, b * 0.25 * k], { ...PEN, w: 2 })
      for (const a of [-1, 1]) g.line([a * 0.26 * k, 0, -0.27 * k], [a * 0.28 * k, 1.25 * k, -0.34 * k], { ...PEN, w: 2.2 })
      g.box(0, 0.92 * k, -0.31 * k, 0.6 * k, 0.32 * k, 0.05, c, { shard: 2, pen: THIN })
    })
  )
}

function shop(w) {
  const g = w.s
  // postcards on stands that turn
  ;[
    [-40, 9, 0],
    [-46, 5.5, 1],
    [-52, 10, 2]
  ].forEach(([x, z, k]) =>
    put(w, x, z, 0, () => {
      const id = g.object({ kind: 'paper', moving: true, solid: false, name: 'postcards', score: 30, detail: 0 }, () => {
        g.tube(
          [
            [0, 0.05, 0],
            [0, 2.6, 0]
          ],
          0.06,
          'iron',
          { seg: 4 }
        )
        g.lathe(
          [
            [0.5, 0],
            [0.45, 0.1]
          ],
          'iron',
          { seg: 8, pen: THIN }
        )
        for (let f = 0; f < 4; f++)
          g.at(0, 0, 0, (f * Math.PI) / 2, () => {
            for (let j = 0; j < 4; j++)
              for (const s of [-1, 1]) {
                const y = 0.55 + j * 0.5,
                  X = s * 0.24
                g.quad(
                  [X - 0.2, y, 0.42],
                  [X + 0.2, y, 0.42],
                  [X + 0.2, y + 0.4, 0.34],
                  [X - 0.2, y + 0.4, 0.34],
                  ['blue', 'cream', 'rose', 'gold', 'green', 'white'][(f * 3 + j + (s > 0 ? 2 : 0)) % 6],
                  { shard: 2 }
                )
                g.path(
                  [
                    [X - 0.2, y, 0.43],
                    [X + 0.2, y, 0.43],
                    [X + 0.2, y + 0.4, 0.35],
                    [X - 0.2, y + 0.4, 0.35]
                  ],
                  { ...FINE, closed: true }
                )
              }
          })
      })
      w.mover(id, 'cards', {
        trigger: { x, z, r: 4.5, speed: 3, again: 6, sound: 'paper' },
        hit: { r: 0.6, h: 2, hp: 2, kind: 'paper' },
        p: { a: k }
      })
    })
  )
  // the till
  put(w, -36, -3, Math.PI / 2, () => {
    const c = g.object({ kind: 'wood', hp: 9, drag: 0.1, name: 'counter', score: 50, detail: 1 }, () => {
      g.box(0, 0, 0, 5.4, 1.25, 1.3, 'oak', { shard: 3, pen: PEN })
      g.box(0, 1.25, 0, 5.6, 0.12, 1.5, 'dark', { shard: 3, pen: PEN })
      g.text('GIFT SHOP', 0, 0.42, 0.68, 0.5, { ...GILT, w: 3, rank: 0 })
    })
    g.at(1.6, 1.37, 0, 0.1, () =>
      g.object({ kind: 'bell', hp: 3, on: c, name: 'till', score: 50 }, () => {
        g.box(0, 0, 0, 0.9, 0.5, 0.8, 'brass', { shard: 2, pen: PEN })
        g.box(0, 0.5, -0.15, 0.7, 0.4, 0.3, 'brass', { shard: 2, pen: PEN })
        for (let i = 0; i < 6; i++) g.circle([-0.25 + (i % 3) * 0.25, 0.52, 0.1 + Math.floor(i / 3) * 0.2], 0.07, { seg: 5, ...THIN })
        g.text('0.00', 0, 0.6, 0.02, 0.18, THIN)
      })
    )
    for (let i = 0; i < 5; i++)
      g.at(-1.9 + i * 0.5, 1.37, 0.1 * (i % 2), 0, () =>
        g.object({ kind: 'glass', toss: true, hp: 1, on: c, name: 'mug', score: 10 }, () => {
          g.lathe(
            [
              [0.15, 0],
              [0.16, 0.36]
            ],
            ['red', 'white', 'blue', 'gold', 'green'][i],
            { seg: 7, rings: [1], pen: FINE }
          )
          g.circle([0.23, 0.18, 0], 0.09, { axis: 'z', seg: 6, ...THIN })
        })
      )
  })
  // shelves of mugs with the paintings on them
  for (let q = 0; q < 3; q++)
    put(w, -44 - q * 6.4, -14.2, 0, () => {
      const c = g.object({ kind: 'wood', hp: 8, drag: 0.1, name: 'shelves', score: 40, detail: 1, solid: { w: 5.4, d: 0.8, h: 3 } }, () => {
        for (const s of [-1, 1]) g.box(s * 2.65, 0, 0, 0.12, 3.1, 0.8, 'oak', { shard: 4, pen: PEN })
        for (let j = 0; j < 4; j++) g.box(0, 0.35 + j * 0.85, 0, 5.3, 0.08, 0.8, 'oak', { shard: 4, pen: THIN })
      })
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 6; i++)
          if (g.r.chance(0.8))
            g.at(-2.2 + i * 0.88, 0.43 + j * 0.85, 0.05, g.r() * 6, () =>
              g.object({ kind: 'glass', toss: i % 2 === 0, solid: false, hp: 1, on: c, name: 'mug', score: 5 }, () => {
                if (q === 1) bear(g, 0.5, ['oak', 'rose', 'cream'][j])
                else {
                  g.lathe(
                    [
                      [0.17, 0],
                      [0.18, 0.42]
                    ],
                    ['red', 'white', 'blue', 'gold', 'green', 'rose'][(i + j) % 6],
                    { seg: 6, rings: [1], pen: FINE }
                  )
                  g.circle([0.26, 0.2, 0], 0.1, { axis: 'z', seg: 5, ...FINE })
                }
              })
            )
    })
  // a pile of bears
  let below = []
  for (let j = 0; j < 3; j++) {
    const row = []
    for (let i = 0; i < 3 - j; i++)
      row.push(
        put(w, -57 + (i - (2 - j) / 2) * 1.25, 2, 0.4 + g.r() * 0.3, () =>
          g.at(0, j * 1.05, 0, 0, () =>
            g.object({ kind: 'cloth', toss: true, hp: 1, on: below[i] || 0, name: 'bear', score: 20 }, () =>
              bear(g, 1.2, ['oak', 'rose', 'gold'][(i + j) % 3])
            )
          )
        )
      )
    below = row
  }
  sign(w, -34, 0.6, 1.4, ['EVERYTHING', 'IS BREAKABLE'], { size: 0.22, width: 1.9 })
  for (let i = 0; i < 6; i++)
    put(w, -61 + (i % 3) * 0.55, 13.5 + Math.floor(i / 3) * 0.5, 0, () =>
      g.object({ kind: 'paper', toss: true, hp: 1, name: 'poster', score: 10 }, () =>
        g.lathe(
          [
            [0.14, 0],
            [0.14, 1.7 + g.r() * 0.4]
          ],
          ['cream', 'blue', 'red'][i % 3],
          { seg: 6, rings: [1], pen: THIN }
        )
      )
    )
}
function bear(g, k, c) {
  g.blob(0, 0.34 * k, 0, 0.3 * k, 0.34 * k, 0.27 * k, c, { rough: 0.05, seg: 7 })
  g.blob(0, 0.82 * k, 0.03 * k, 0.24 * k, 0.22 * k, 0.22 * k, c, { rough: 0.05, seg: 7 })
  for (const s of [-1, 1]) {
    g.blob(s * 0.18 * k, 1.0 * k, 0, 0.08 * k, 0.09 * k, 0.05 * k, c, { rough: 0, seg: 5 })
    g.blob(s * 0.27 * k, 0.45 * k, 0.12 * k, 0.09 * k, 0.17 * k, 0.1 * k, c, { rough: 0, seg: 5 })
    g.blob(s * 0.17 * k, 0.07 * k, 0.24 * k, 0.1 * k, 0.1 * k, 0.15 * k, c, { rough: 0, seg: 5 })
    g.circle([s * 0.08 * k, 0.87 * k, 0.25 * k], 0.02 * k, { axis: 'z', seg: 5, ...PEN })
  }
  g.circle([0, 0.79 * k, 0.26 * k], 0.045 * k, { axis: 'z', seg: 5, ...PEN })
}

/** Suits of armour that turn their heads. */
function armoury(w) {
  const g = w.s
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1,
      x = 73 + s * 5.6,
      z = 13.5 - Math.floor(i / 2) * 9.5
    put(w, x, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
      const k = 1.25,
        body = g.object(
          { kind: 'metal', hp: 5, drag: 0.05, name: 'suit of armour', score: 60, detail: 1, solid: { w: 1.1, d: 0.8, h: 2.3 } },
          () => {
            g.box(0, 0, 0, 1.4, 0.2, 1.2, 'dark', { shard: 3, pen: PEN })
            for (const q of [-1, 1]) {
              g.tube(
                [
                  [q * 0.17 * k, 0.2, 0.05],
                  [q * 0.17 * k, 0.75, 0],
                  [q * 0.13 * k, 1.3, 0]
                ],
                [0.12, 0.13, 0.15],
                'iron',
                { seg: 6, pen: THIN }
              )
              g.circle([q * 0.17 * k, 0.76, 0.12], 0.1, { axis: 'z', seg: 6, ...THIN })
              g.blob(q * 0.4, 2.12, 0, 0.2, 0.18, 0.2, 'iron', { rough: 0, seg: 6 })
              g.tube(
                [
                  [q * 0.42, 2.05, 0],
                  [q * 0.5, 1.65, 0.08],
                  [q * 0.4, 1.35, 0.2]
                ],
                [0.11, 0.09, 0.08],
                'iron',
                { seg: 5, pen: THIN }
              )
            }
            g.lathe(
              [
                [0.26, 1.25],
                [0.34, 1.6],
                [0.36, 1.95],
                [0.14, 2.24]
              ],
              'iron',
              { seg: 8, rings: [0, 1, 2], pen: PEN }
            )
            g.tube(
              [
                [0.46, 0.2, 0.42],
                [0.42, 3.3, 0.24]
              ],
              0.04,
              'oak',
              { seg: 4, pen: THIN }
            )
            g.face(
              [
                [0.34, 2.8, 0.26],
                [0.82, 3, 0.24],
                [0.78, 3.2, 0.22],
                [0.36, 3.34, 0.24]
              ],
              'iron',
              { both: true }
            )
          }
        ),
        head = g.at(0, 2.42, 0, 0, () =>
          g.object({ kind: 'metal', moving: true, solid: false, on: body, name: 'helmet', detail: 0 }, () => {
            g.blob(0, 0.1, 0, 0.2, 0.28, 0.24, 'iron', { rough: 0, seg: 8 })
            g.face(
              [
                [-0.17, 0.06, 0.16],
                [0, -0.06, 0.4],
                [0, 0.18, 0.34]
              ],
              'iron',
              { both: true }
            )
            g.face(
              [
                [0.17, 0.06, 0.16],
                [0, 0.18, 0.34],
                [0, -0.06, 0.4]
              ],
              'iron',
              { both: true }
            )
            g.line([-0.16, 0.12, 0.2], [0.16, 0.12, 0.2], { ...PEN, w: 2.6 })
            g.path(
              [
                [0, 0.36, -0.05],
                [0, 0.62, -0.1],
                [0, 0.72, -0.4],
                [0, 0.5, -0.52]
              ],
              { ...PEN, color: 1, w: 3 }
            )
          })
        )
      w.mover(head, 'helmet', { trigger: { x, z, r: 9, speed: 0.5, again: 4 }, p: { s } })
    })
  }
}

/** What the children of the second class think they have seen here. */
function school(w) {
  const g = w.s,
    wax = (c, o) => ({ color: c, w: 3, rank: 1, over: 0.02, wob: 1.6, ...o }),
    ART = [
      // a sun and a house
      () => {
        g.path(
          [
            [-0.7, 0.3, 0],
            [-0.7, 0.9, 0],
            [-0.2, 0.9, 0],
            [-0.2, 0.3, 0],
            [-0.7, 0.3, 0]
          ],
          wax(1)
        )
        g.path(
          [
            [-0.8, 0.88, 0],
            [-0.45, 1.25, 0],
            [-0.1, 0.88, 0]
          ],
          wax(4)
        )
        g.circle([0.5, 1.2, 0], 0.17, { axis: 'z', ...wax(3) })
        for (let i = 0; i < 7; i++)
          g.line([0.5 + Math.cos(i) * 0.24, 1.2 + Math.sin(i) * 0.24, 0], [0.5 + Math.cos(i) * 0.36, 1.2 + Math.sin(i) * 0.36, 0], wax(3))
        g.path(
          [
            [-0.85, 0.28, 0],
            [-0.4, 0.22, 0],
            [0.2, 0.3, 0],
            [0.85, 0.24, 0]
          ],
          wax(4, { w: 4 })
        )
      },
      // the guard
      () => {
        g.circle([0, 1, 0], 0.22, { axis: 'z', ...wax(7) })
        g.path(
          [
            [-0.26, 1.14, 0],
            [0.26, 1.14, 0],
            [0.18, 1.34, 0],
            [-0.18, 1.34, 0],
            [-0.26, 1.14, 0]
          ],
          wax(2, { w: 4 })
        )
        g.circle([0, 0.5, 0], 0.3, { axis: 'z', ...wax(2, { w: 4 }) })
        for (const s of [-1, 1]) {
          g.line([s * 0.12, 0.2, 0], [s * 0.18, 0.02, 0], wax(2))
          g.line([s * 0.3, 0.55, 0], [s * 0.6, 0.75, 0], wax(2))
          g.line([s * 0.13, 1.02, 0], [s * 0.05, 1.02, 0], wax(2, { w: 2 }))
        }
        g.text('ZZZ', 0.55, 1.2, 0, 0.24, wax(1))
      },
      // a car, going very fast
      () => {
        g.path(
          [
            [-0.7, 0.4, 0],
            [-0.6, 0.65, 0],
            [-0.2, 0.68, 0],
            [0, 0.9, 0],
            [0.35, 0.88, 0],
            [0.5, 0.65, 0],
            [0.75, 0.6, 0],
            [0.72, 0.4, 0],
            [-0.7, 0.4, 0]
          ],
          wax(1, { w: 4 })
        )
        for (const s of [-0.4, 0.42]) g.circle([s, 0.36, 0], 0.15, { axis: 'z', ...wax(2, { w: 4 }) })
        for (let i = 0; i < 4; i++) g.line([-0.8 - i * 0.02, 0.5 + i * 0.12, 0], [-1 + i * 0.06, 0.5 + i * 0.12, 0], wax(3))
        g.text('BRUM', 0, 1.1, 0, 0.26, wax(4))
      },
      // a cat, or possibly a cow
      () => {
        g.circle([0, 0.6, 0], 0.34, { axis: 'z', ry: 0.24, ...wax(3) })
        g.circle([0.42, 0.92, 0], 0.18, { axis: 'z', ...wax(3) })
        g.path(
          [
            [0.28, 1.04, 0],
            [0.3, 1.26, 0],
            [0.42, 1.1, 0],
            [0.54, 1.26, 0],
            [0.56, 1.02, 0]
          ],
          wax(3)
        )
        for (const x of [-0.25, -0.1, 0.1, 0.25]) g.line([x, 0.4, 0], [x, 0.14, 0], wax(3))
        g.path(
          [
            [-0.33, 0.65, 0],
            [-0.6, 0.8, 0],
            [-0.55, 1.1, 0],
            [-0.75, 1.15, 0]
          ],
          wax(3)
        )
        g.text('CAT', -0.1, 1.24, 0, 0.2, wax(2))
      },
      // rain, and somebody under it
      () => {
        for (let i = 0; i < 9; i++) g.line([-0.7 + i * 0.17, 1.35 - (i % 3) * 0.2, 0], [-0.75 + i * 0.17, 1.15 - (i % 3) * 0.2, 0], wax(2))
        g.path(
          [
            [-0.4, 0.75, 0],
            [-0.3, 1, 0],
            [0, 1.08, 0],
            [0.3, 1, 0],
            [0.4, 0.75, 0],
            [-0.4, 0.75, 0]
          ],
          wax(1, { w: 4 })
        )
        g.line([0, 0.75, 0], [0, 0.25, 0], wax(7))
        g.circle([0.02, 0.6, 0], 0.09, { axis: 'z', ...wax(7) })
      },
      // love
      () => {
        g.path(
          [
            [0, 0.3, 0],
            [-0.5, 0.8, 0],
            [-0.38, 1.12, 0],
            [-0.1, 1.1, 0],
            [0, 0.92, 0],
            [0.1, 1.1, 0],
            [0.38, 1.12, 0],
            [0.5, 0.8, 0],
            [0, 0.3, 0]
          ],
          wax(7, { w: 5 })
        )
        g.text('MUM', 0, 0.65, 0, 0.22, wax(1))
      }
    ]
  let n = 0
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = 14.5 - i * 3.5
      if (s > 0 && Math.abs(z - 10) < 5) continue
      const x = -73 + s * 6.96,
        y = w.ground(x, z) + 1.7 + g.r() * 0.5
      g.at({ x, y, z, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, roll: g.r.range(-0.07, 0.07), scale: 1.25 }, () => {
        const id = g.object({ kind: 'paper', hp: Infinity, solid: false, moving: true, detail: 0 }, () => {
          g.quad([-1.05, 0, 0], [1.05, 0, 0], [1.05, 1.5, 0], [-1.05, 1.5, 0], 'white', { shard: 3 })
          g.path(
            [
              [-1.05, 0, 0.01],
              [1.05, 0, 0.01],
              [1.05, 1.5, 0.01],
              [-1.05, 1.5, 0.01]
            ],
            { ...THIN, closed: true }
          )
          g.at(0, 0, 0.03, 0, () => ART[n % ART.length]())
          for (const q of [-1, 1]) g.circle([q * 0.95, 1.42, 0.04], 0.05, { axis: 'z', seg: 5, color: 1, w: 3 })
        })
        w.mover(id, 'flutter', {
          pivot: g.xf([0, 1.5, 0]),
          trigger: { x: -73, z, r: 6.5, speed: 7, again: 3, sound: n % 3 ? null : 'paper' },
          p: { s, a: n }
        })
      })
      n++
    }
  g.at(-73, 9.2, 17.7, Math.PI, () => g.text('CLASS 2B', 0, 0, 0.1, 1, { ...CHALK, w: 3, rank: 0 }))
  for (let i = 0; i < 5; i++)
    put(w, -78.6, 15.5 - i * 2.2, Math.PI / 2, () => chair(g, 0, 0, 0, 0.8, ['red', 'blue', 'gold', 'green', 'rose'][i]))
  // a paper chain
  g.object({ kind: 'paper', hp: Infinity, solid: false, moving: true, detail: 0 }, () => {
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 16; i++) {
        const u = i / 15,
          z = 12 - k * 14
        g.circle([-79.6 + u * 13.2, 8 - 1.7 * Math.sin(u * Math.PI) + (k ? 1.4 : 0), z], 0.3, {
          axis: i % 2 ? 'z' : 'x',
          seg: 7,
          color: 1 + (i % 4),
          w: 3,
          rank: 1
        })
      }
  })
}

/** Where things are made. Nobody has drawn on this sheet yet. */
function studio(w) {
  const g = w.s,
    E = EASEL
  g.at(E.x, E.y, E.z, E.yaw, () => {
    const X = E.w / 2,
      top = E.h + 2.6
    g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 0 }, () => {
      for (const s of [-1, 1])
        g.tube(
          [
            [s * (X + 0.9), 0, 0.5],
            [s * 1.1, top, -0.25]
          ],
          0.16,
          'oak',
          { seg: 5, pen: PEN, lines: 2 }
        )
      g.tube(
        [
          [0, top - 0.6, -0.3],
          [0, 0, -3.4]
        ],
        0.14,
        'oak',
        { seg: 5, pen: PEN }
      )
      g.box(0, E.h + 0.22, 0.1, E.w * 0.5, 0.3, 0.3, 'oak', { shard: 3, pen: PEN })
      g.box(0, top - 0.5, -0.15, 2.8, 0.26, 0.26, 'oak', { shard: 3, pen: PEN })
      // the sheet, with nothing on it but four pins
      g.material('lamp', () => g.quad([-X, 0.1, 0.12], [X, 0.1, 0.12], [X, E.h + 0.1, 0.06], [-X, E.h + 0.1, 0.06], 0xf4efe2, { shard: 6 }))
      g.path(
        [
          [-X, 0.1, 0.14],
          [X, 0.1, 0.14],
          [X, E.h + 0.1, 0.08],
          [-X, E.h + 0.1, 0.08]
        ],
        { ...PEN, closed: true, w: 2 }
      )
      for (const [a, b] of [
        [-1, 0.35],
        [1, 0.35],
        [-1, E.h - 0.15],
        [1, E.h - 0.15]
      ])
        g.circle([a * (X - 0.25), b, 0.16], 0.09, { axis: 'z', seg: 6, color: 1, w: 4 })
      g.at(X - 1.5, 0.3, 0.17, 0, () => g.text('?', 0, 0, 0, 0.5, { ...THIN, w: 1.4 }))
    })
    w.wall({ x: E.x, z: E.z - 4.2, w: 9, d: 0.6 })
  })
  const jar = (x, z, c) =>
    put(w, x, z, g.r() * 6, () =>
      g.object({ kind: 'glass', toss: true, hp: 1, name: 'brushes', score: 15 }, () => {
        g.lathe(
          [
            [0.22, 0],
            [0.26, 0.6]
          ],
          c,
          { seg: 8, rings: [0, 1], pen: PEN }
        )
        for (let i = 0; i < 6; i++)
          g.line([Math.sin(i) * 0.08, 0.3, Math.cos(i) * 0.08], [Math.sin(i * 2.1) * 0.35, 1.3 + g.r() * 0.5, Math.cos(i * 2.1) * 0.35], {
            ...PEN,
            w: 2,
            color: [0, 1, 2, 3][i % 4]
          })
      })
    )
  jar(-6.5, -47, 'blue')
  jar(-7.4, -46.2, 'rose')
  jar(6.6, -47.6, 'cream')
  for (let i = 0; i < 9; i++)
    put(w, (g.r() - 0.5) * 16, -50 + g.r() * 9, 0, () =>
      g.object({ kind: 'paper', toss: true, hp: 1, name: 'first idea', score: 10 }, () =>
        g.blob(0, 0.2, 0, 0.24, 0.22, 0.24, 'white', { rough: 0.4, seg: 6 })
      )
    )
  put(w, -8.6, -50.5, 0.6, () => {
    const t = g.object({ kind: 'wood', hp: 5, name: 'paint table', score: 40, detail: 1 }, () => {
      g.box(0, 0.85, 0, 2.4, 0.12, 1.4, 'oak', { shard: 3, pen: PEN })
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        g.line([x * 1.1, 0, z * 0.6], [x * 1.05, 0.85, z * 0.55], { ...PEN, w: 2.4 })
    })
    for (let i = 0; i < 6; i++)
      g.at(-0.9 + i * 0.35, 0.97, 0.2 * (i % 3) - 0.2, g.r() * 3, () =>
        g.object({ kind: 'metal', toss: true, hp: 1, on: t, name: 'paint', score: 10 }, () =>
          g.lathe(
            [
              [0.1, 0],
              [0.1, 0.32],
              [0.05, 0.36]
            ],
            ['red', 'blue', 'gold', 'green', 'rose', 'white'][i],
            { seg: 6, rings: [1], pen: FINE }
          )
        )
      )
  })
  put(w, 8.4, -45, -0.8, () =>
    g.object({ kind: 'wood', hp: 4, name: 'stool', score: 15, solid: 'round' }, () => {
      g.lathe(
        [
          [0.42, 1],
          [0.42, 1.12]
        ],
        'oak',
        { seg: 9, pen: PEN }
      )
      for (let i = 0; i < 3; i++)
        g.line([Math.sin(i * 2.1) * 0.5, 0, Math.cos(i * 2.1) * 0.5], [Math.sin(i * 2.1) * 0.2, 1, Math.cos(i * 2.1) * 0.2], {
          ...PEN,
          w: 2.4
        })
    })
  )
  sign(w, 10, -38.4, 0, ['STUDIO', 'YOUR TURN'], { size: 0.3, width: 2 })
}

/** Walls that would be bare: [x, z, the way they face, how wide, from what height, up to what height, how many]. */
const CROWDED = [
  [28, -8, -1, 13, 4.2, 9.6, 9],
  [-28, -8, 1, 13, 4.2, 9.6, 9],
  [28, 13.6, -1, 9, 2.2, 9.4, 9],
  [-28, 13.6, 1, 9, 2.2, 9.4, 9],
  [28, 33.8, -1, 7, 2.4, 9.2, 6],
  [-28, 33.8, 1, 7, 2.4, 9.2, 6],
  [30, 40, 1, 17, 2.2, 8.8, 12],
  [-30, 40, -1, 17, 2.2, 8.8, 12]
]
export function furnish(w) {
  // pigeons that got in through the hole in the roof and see no reason to leave
  w.flock({
    kind: 'pigeon',
    x: 0,
    z: -17.3,
    r: 26,
    n: 9,
    scare: 11,
    roost: Array.from({ length: 14 }, (_, i) => [-25 + i * 3.8 + w.s.r() * 1.4, LEVEL + 8.66, -17.2])
  })
  for (const [x, z, way, wide, y0, y1, n] of CROWDED) w.s.at(x, 0, z, (way * Math.PI) / 2, (g) => salon(g, wide, y0, y1, n))
  w.s.at(64, 0, -2.5, -Math.PI / 2, pans)
  cloths(w)
  hooks(w)
  hall(w)
  corridor(w)
  west(w)
  east(w)
  kitchen(w)
  shop(w)
  armoury(w)
  school(w)
  studio(w)
  curtains(w, 29, 24, Math.PI / 2, 10.2, 6.2, 'green')
  curtains(w, -29, 24, Math.PI / 2, 10.2, 6.2, 'blue')
}
