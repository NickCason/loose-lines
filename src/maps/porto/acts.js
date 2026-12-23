// The small theatre of the town: everything here moves, by the functions in life.js. A builder draws the thing where it starts and says what sets it off.
import { TAU } from '../../core/math.js'
import { frame, rect } from './parts.js'
import { dir } from './marks.js'
import { doll } from './shops.js'
import { SEA } from './land.js'
const ONE = { shard: 9 },
  both = { shard: 9, both: true },
  X = [1, 0, 0],
  Z = [0, 0, 1]
const mv = (g, kind, name, fn, o = {}) => g.object({ kind, name, moving: true, solid: false, detail: 0, ...o }, fn)
/** Points along the road, d metres to the left of its middle at each s: [[x, y, z, yaw], ...]. */
export const track = (w, s0, s1, step, d, lift = 0) => {
  const P = [],
    n = Math.round(Math.abs(s1 - s0) / step),
    q = {}
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n,
      k = typeof d === 'function' ? d(i / n, s) : d
    w.road.at(s, k, q)
    const on = Math.abs(k) < q.w / 2
    P.push([q.x, (on ? q.y : w.ground(q.x, q.z)) + lift, q.z, q.yaw])
  }
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(n, i + 1)]
    P[i][3] = Math.atan2(b[0] - a[0], b[2] - a[2])
  }
  return P
}
export const spotOn = (w, s, d = 0) => {
  const p = w.road.at(s, d, {})
  return { x: p.x, z: p.z }
}

/** Coffee by cable: cups go down from the pot to the fish market, over the quay. */
export function telecaffe(w, A, B) {
  const g = w.s,
    d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    L = Math.hypot(d[0], d[2]),
    n = [d[0] / L, 0, d[2] / L],
    sag = 1.6,
    at = (u) => [A[0] + d[0] * u, A[1] + d[1] * u - sag * 4 * u * (1 - u), A[2] + d[2] * u]
  g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'TELECAFFÈ' }, () => {
    for (const q of [0, 0.22])
      g.path(
        [...Array(15).keys()].map((i) => {
          const p = at(i / 14)
          return [p[0], p[1] + 0.3 + q, p[2]]
        }),
        { w: 1.7, rank: 0, over: 0 }
      )
  })
  for (let i = 0; i < 4; i++)
    g.at(A[0], A[1], A[2], Math.atan2(n[0], n[2]), () =>
      w.mover(
        mv(
          g,
          'glass',
          'ESPRESSO',
          () => {
            g.line([0, 0.4, 0], [0, -0.9, 0], { w: 2.2, rank: 0 })
            g.path(
              [
                [-0.95, -1.25, 0],
                [0, -0.75, 0],
                [0.95, -1.25, 0]
              ],
              { w: 2, rank: 0 }
            )
            g.lathe(
              [
                [0.45, -2.75],
                [0.95, -2.2],
                [1.12, -1.25],
                [1.0, -1.25]
              ],
              i % 2 ? 'white' : 'pink',
              { seg: 9, rings: [2], pen: { w: 2, rank: 0 } }
            )
            g.lathe(
              [
                [1, -1.4],
                [0, -1.38]
              ],
              'wood',
              { seg: 8, lines: false, tone: 0.1 }
            )
            g.lathe(
              [
                [1.5, -2.75],
                [1.3, -2.88],
                [0.4, -2.82]
              ],
              'white',
              { seg: 10, rings: [0], pen: { w: 1.8, rank: 0 } }
            )
            g.path(
              [
                [1.05, -1.5, 0],
                [1.7, -1.6, 0],
                [1.6, -2.15, 0],
                [0.95, -2.25, 0]
              ],
              { w: 4, rank: 0 }
            )
          },
          { hp: Infinity }
        ),
        'cup',
        { p: { d, n, sag, v: 0.05, a: i / 4 }, range: 170 }
      )
    )
}
/** A nun who has found out what a square with a fountain in it is for. */
export function sister(w, x, z, R) {
  const g = w.s,
    a = 1,
    yaw = a - Math.PI / 2,
    X0 = x + Math.sin(a) * R,
    Z0 = z + Math.cos(a) * R
  w.stand(X0, Z0, yaw, () => {
    const id = mv(g, 'metal', 'SUOR VELOCITÀ', () => {
      for (const q of [0.62, -0.55])
        g.at(0, 0, q, Math.PI / 2, () => {
          g.face(
            [...Array(8).keys()].map((i) => [Math.cos((i / 8) * TAU) * 0.27, 0.27 + Math.sin((i / 8) * TAU) * 0.27, 0]),
            'iron',
            both
          )
          g.circle([0, 0.27, 0.02], 0.27, { axis: 'z', seg: 9, w: 2.4, rank: 0 })
        })
      g.blob(0, 0.56, -0.45, 0.27, 0.32, 0.5, 'coral', { seg: 7, rough: 0.04 })
      g.quad([-0.26, 0.3, 0.36], [0.26, 0.3, 0.36], [0.21, 1, 0.54], [-0.21, 1, 0.54], 'coral', both)
      g.path(
        [
          [-0.4, 1.1, 0.42],
          [0, 1.02, 0.52],
          [0.4, 1.1, 0.42]
        ],
        { w: 3, rank: 0 }
      )
      g.path(
        [
          [-0.26, 0.3, 0.37],
          [-0.21, 1, 0.55],
          [0.21, 1, 0.55],
          [0.26, 0.3, 0.37]
        ],
        { closed: true, w: 1.8, rank: 0 }
      )
      g.at({ x: 0, y: 0.42, z: -0.3, scale: 0.92 }, () => {
        doll(g, { top: 'iron', skirt: 'iron', arms: 3, hat: 'hood', hatCol: 'iron', hair: null })
        g.quad([-0.13, 1.4, 0.1], [0.13, 1.4, 0.1], [0.1, 1.5, 0.12], [-0.1, 1.5, 0.12], 'white', ONE)
        g.material('cloth', () =>
          g.face(
            [
              [-0.14, 1.75, -0.12],
              [0.14, 1.75, -0.12],
              [0.3, 1.15, -0.85],
              [-0.3, 1.15, -0.85]
            ],
            'iron',
            both
          )
        )
      })
    })
    w.mover(id, 'nun', {
      p: { R, v: 5.2, a },
      hit: { r: 0.7, h: 1.8, hp: 5, kind: 'metal' },
      range: 105,
      trigger: { x, z, r: 15, speed: 8, again: 12, pop: 'BUONA FEDE', score: 30 }
    })
  })
}
/** Football: one shoots, one keeps, and now and then a car joins in. A, G: where they stand; far: where the ball goes when it gets away. */
export function football(w, A, G, far, trigger) {
  const g = w.s,
    dx = G[0] - A[0],
    dz = G[1] - A[1],
    L = Math.hypot(dx, dz),
    n = [dx / L, dz / L],
    side = [n[1], -n[0]],
    yaw = Math.atan2(-dx, -dz),
    y = w.ground(A[0], A[1])
  g.at(A[0] + n[0] * 0.6, y + 0.16, A[1] + n[1] * 0.6, 0, () =>
    w.mover(
      mv(g, 'cloth', 'PALLONE', () => {
        g.blob(0, 0, 0, 0.24, 0.24, 0.24, 'white', { seg: 7, rough: 0.02 })
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU
          g.line([Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.19], [Math.cos(a + 0.6) * 0.15, Math.sin(a + 0.6) * 0.15, 0.19], {
            w: 3,
            rank: 0,
            over: 0
          })
        }
      }),
      'ball',
      { p: { to: [dx * 0.93, dz * 0.93], side, far: [far[0] - A[0], far[1] - A[1]] }, trigger, range: 130 }
    )
  )
  w.stand(G[0], G[1], yaw, () => {
    w.mover(
      mv(g, 'paper', 'PORTIERE', () =>
        g.at({ scale: 0.8 }, () => doll(g, { top: 'yellow', legs: 'navy', arms: 2, hat: 'cap', hatCol: 'red' }))
      ),
      'keeper',
      { p: { side, n: [n[0], 0, n[1]] }, range: 130 }
    )
    g.at(0, 0, -0.9, 0, () =>
      g.object({ kind: 'wood', hp: 2, drag: 0.02, name: 'PORTA', solid: { w: 4.4, d: 0.4, h: 2.2 } }, () => {
        for (const q of [-2.1, 2.1])
          g.tube(
            [
              [q, 0, 0],
              [q, 2.1, 0]
            ],
            0.06,
            'white',
            { seg: 5, lines: 2 }
          )
        g.tube(
          [
            [-2.1, 2.1, 0],
            [2.1, 2.1, 0]
          ],
          0.06,
          'white',
          { seg: 5, lines: 2 }
        )
        for (let i = 1; i < 9; i++) g.line([-2.1 + i * 0.47, 2.1, 0], [-2.1 + i * 0.47, 0, -0.7], { w: 0.9, rank: 1 })
        for (let i = 1; i < 5; i++) g.line([-2.1, 2.1 - i * 0.42, -i * 0.14], [2.1, 2.1 - i * 0.42, -i * 0.14], { w: 0.9, rank: 1 })
      })
    )
  })
}
export function sail(w, x, z, k, wide, c) {
  const g = w.s
  g.at(x, SEA, z, 0, () =>
    w.mover(
      mv(
        g,
        'cloth',
        'VELA',
        () => {
          g.extrude(
            [
              [-3.2 * k, 0.5 * k],
              [-2.6 * k, -0.3],
              [2.6 * k, -0.3],
              [3.6 * k, 0.7 * k]
            ],
            -0.7 * k,
            0.7 * k,
            'white',
            { smooth: true, shard: 9, pen: { w: 2, rank: 0 } }
          )
          g.line([0, 0, 0], [0.1, 8.6 * k, 0], { w: 2.6, rank: 0 })
          g.face(
            [
              [0.3 * k, 1.2 * k, 0],
              [3.4 * k, 1.3 * k, 0.3],
              [0.3 * k, 8.3 * k, 0]
            ],
            c,
            { both: true, shard: 9 }
          )
          g.face(
            [
              [-0.3 * k, 1.3 * k, 0],
              [-0.3 * k, 7.4 * k, 0],
              [-2.8 * k, 1.4 * k, 0.2]
            ],
            'white',
            { both: true, shard: 9 }
          )
          g.path(
            [
              [0.3 * k, 1.2 * k, 0],
              [3.4 * k, 1.3 * k, 0.3],
              [0.3 * k, 8.3 * k, 0]
            ],
            { closed: true, w: 1.8, rank: 0 }
          )
          g.path(
            [
              [-0.3 * k, 1.3 * k, 0],
              [-0.3 * k, 7.4 * k, 0],
              [-2.8 * k, 1.4 * k, 0.2]
            ],
            { closed: true, w: 1.6, rank: 0 }
          )
        },
        { hp: Infinity }
      ),
      'sail',
      { p: { w: wide, a: x * 0.01 }, range: 230 }
    )
  )
}
/** It comes up to see who is making the noise. */
export function whale(w, x, z) {
  const g = w.s,
    c = 'navy',
    p = (part) => ({ p: { part, a: 3 }, range: 210 })
  g.at({ x, y: SEA, z, scale: 1.6 }, () => {
    w.mover(
      mv(
        g,
        'cloth',
        'BALENA',
        () => {
          g.blob(0, -0.6, 0, 7, 3, 3, c, { seg: 12, rough: 0.04, tone: -0.25 })
          g.blob(3.4, -1.3, 0, 4.4, 1.9, 2.7, 'white', { seg: 8, rough: 0.04 })
          for (const q of [-1, 1]) {
            g.circle([5.1, 0.7, q * 1.9], 0.25, { axis: 'z', seg: 8, w: 2.6, rank: 0 })
            g.path(
              [
                [6.9, -0.3, q * 0.9],
                [5.4, -0.5, q * 2.05],
                [4, -0.2, q * 2.6]
              ],
              { w: 2.4, rank: 0 }
            )
          }
          g.at({ x: 3.2, y: 2, z: 0, roll: -0.12, scale: 5.4 }, () =>
            g.lathe(
              [
                [0.27, 0],
                [0.13, 0.02],
                [0.1, 0.13],
                [0, 0.14]
              ],
              'cream',
              { seg: 8, rings: [0, 1], pen: { w: 2, rank: 0 } }
            )
          )
        },
        { hp: Infinity }
      ),
      'whale',
      p(0)
    )
    w.mover(
      mv(
        g,
        'water',
        'SOFFIO',
        () => {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU,
              q = []
            for (let k = 0; k <= 5; k++) {
              const t = k / 5
              q.push([Math.cos(a) * t * 1.7, 2.1 + 4.6 * t - 3.4 * t * t * t, Math.sin(a) * t * 1.7])
            }
            g.path(q, { w: 2, rank: 0, color: 2, over: 0 })
            g.path(
              q.map(([a1, b, d]) => [a1 * 1.12, b + 0.1, d * 1.12]),
              { w: 1.2, rank: 0, over: 0 }
            )
          }
        },
        { hp: Infinity }
      ),
      'whale',
      p(1)
    )
    w.mover(
      mv(
        g,
        'cloth',
        'CODA DI BALENA',
        () => {
          g.tube(
            [
              [-9, -4, 0],
              [-9.4, 0, 0],
              [-9.8, 2.8, 0]
            ],
            [1.7, 1.1, 0.4],
            c,
            { seg: 7, tone: -0.25 }
          )
          for (const q of [-1, 1]) {
            const F = [
              [-9.8, 2.7, q * 0.2],
              [-9.4, 4.6, q * 1.6],
              [-9.6, 5.1, q * 3.4],
              [-10.4, 4, q * 2],
              [-10.2, 3.2, q * 0.3]
            ]
            g.face(F, c, { both: true, shard: 9, tone: -0.25 })
            g.path(F, { closed: true, w: 2.4, rank: 0, dbl: 0.5 })
          }
        },
        { hp: Infinity }
      ),
      'whale',
      { ...p(2), pivot: g.xf([-9.4, -1, 0]) }
    )
  })
}
/** For houses: a first-floor window where something happens. what: 'rug' or 'water'. Returns { f, b, fn } for style({ special }). */
export const casement = (w, f, b, what, trigger) => ({
  f,
  b,
  fn: (g, r, x, y, h, id, o) => {
    const ww = 1.25,
      wh = 1.65,
      y0 = y + 0.7,
      n = dir(g, [x, y0, 0], Z),
      a = dir(g, [x, y0, 0], X)
    g.face(frame(x - ww / 2 - 0.16, y0 - 0.12, x + ww / 2 + 0.16, y0 + wh + 0.2, 0.012), o.trim, ONE)
    g.face(frame(x - ww / 2, y0, x + ww / 2, y0 + wh, 0.03), 'pit', { shard: 9, tone: 0.25 })
    g.path(frame(x - ww / 2, y0, x + ww / 2, y0 + wh, 0.04), { closed: true, w: 1.6, rank: 0 })
    rect(g, x - ww / 2 - 0.2, y0 - 0.16, x + ww / 2 + 0.2, y0, 0.16, 'stone')
    for (const q of [-1, 1]) {
      const hx = x + (q * ww) / 2,
        x0 = q < 0 ? hx : x,
        x1 = q < 0 ? x : hx
      w.mover(
        mv(
          g,
          'wood',
          'PERSIANA',
          () => {
            g.quad([x0, y0, 0.09], [x1, y0, 0.09], [x1, y0 + wh, 0.09], [x0, y0 + wh, 0.09], o.shut, both)
            g.path(frame(x0, y0, x1, y0 + wh, 0.1), { closed: true, w: 1.6, rank: 0 })
            for (let k = 1; k < 6; k++)
              g.line([x0 + 0.06, y0 + (wh * k) / 6, 0.11], [x1 - 0.06, y0 + (wh * k) / 6, 0.11], { w: 1, rank: 2, over: 0 })
          },
          { on: id }
        ),
        'shut',
        { pivot: g.xf([hx, y0, 0.09]), p: { q }, trigger: q > 0 ? { ...trigger, sound: 'creak' } : { ...trigger }, range: 85 }
      )
    }
    w.mover(
      mv(
        g,
        'paper',
        what === 'rug' ? 'NONNA' : 'SIGNOR BRUNO',
        () =>
          g.at({ x, y: y0 - 0.82, z: -0.75, scale: 0.98 }, () =>
            doll(
              g,
              what === 'rug'
                ? { bust: true, top: 'plum', arms: 3, hat: 'scarf', hatCol: 'red' }
                : { bust: true, top: 'white', arms: 3, hat: 'chef', hatCol: 'sky' }
            )
          ),
        { on: id }
      ),
      'lean',
      { p: { n, k: 1.02 }, trigger: { ...trigger }, range: 85 }
    )
    if (what === 'rug') {
      const R = [x, y0 + 0.28, -0.3]
      w.mover(
        mv(
          g,
          'cloth',
          'TAPPETO',
          () => {
            for (let k = 0; k < 4; k++)
              g.quad(
                [x - 0.55, y0 + 0.28 - (k + 1) * 0.34, -0.3],
                [x + 0.55, y0 + 0.28 - (k + 1) * 0.34, -0.3],
                [x + 0.55, y0 + 0.28 - k * 0.34, -0.3],
                [x - 0.55, y0 + 0.28 - k * 0.34, -0.3],
                ['red', 'cream', 'red', 'blue'][k],
                both
              )
            g.path(frame(x - 0.55, y0 - 1.08, x + 0.55, y0 + 0.28, -0.29), { closed: true, w: 2, rank: 0, dbl: 0.5 })
            for (let k = 0; k < 7; k++)
              g.line([x - 0.5 + k * 0.166, y0 - 1.08, -0.29], [x - 0.5 + k * 0.166, y0 - 1.25, -0.29], { w: 1.4, rank: 1 })
          },
          { on: id }
        ),
        'rug',
        { pivot: g.xf(R), p: { n, a, k: 1.0 }, trigger: { ...trigger, pop: 'OH!', score: 30 }, range: 85 }
      )
    } else
      w.mover(
        mv(g, 'water', 'SECCHIATA', () => {
          g.blob(x, y0 + 0.4, 0, 0.55, 0.3, 0.4, 'water', { seg: 6, rough: 0.6, tone: -0.2 })
          for (let k = 0; k < 9; k++) {
            const q = (k / 9) * TAU
            g.line(
              [x + Math.cos(q) * 0.4, y0 + 0.4 + Math.sin(q) * 0.25, 0.1],
              [x + Math.cos(q) * 0.95, y0 + 0.4 + Math.sin(q) * 0.6, 0.3],
              { w: 2.4, rank: 0, color: 2 }
            )
          }
        }),
        'bucket',
        { p: { n, a }, trigger: { ...trigger, sound: 'splash', after: 0.7, pop: 'ACQUA!', score: 30 }, range: 85 }
      )
  }
})
export function rack(w, g, r, trigger) {
  g.tube(
    [
      [0, 0, 0],
      [0, 2, 0]
    ],
    0.04,
    'iron',
    { seg: 4 }
  )
  w.mover(
    mv(g, 'paper', 'CARTOLINE', () => {
      for (let a = 0; a < 4; a++)
        g.at(0, 0, 0, (a * Math.PI) / 2, () => {
          for (let k = 0; k < 6; k++) {
            const x = (k % 2) * 0.34 - 0.32,
              y = 0.55 + ((k / 2) | 0) * 0.46
            rect(g, x, y, x + 0.3, y + 0.38, 0.36, ['sky', 'yellow', 'pink', 'white', 'coral', 'sage'][(k + a) % 6])
            g.path(frame(x, y, x + 0.3, y + 0.38, 0.37), { closed: true, w: 1.1, rank: 1 })
          }
          rect(g, -0.36, 1.92, 0.36, 2.16, 0.36, 'cream2', both)
        })
      g.at(0, 0, 0.36, 0, () => g.text('SALUTI', 0, 1.96, 0.02, 0.14, { w: 1.5, rank: 1 }))
    }),
    'spin',
    { p: { v: 30 }, trigger, range: 85 }
  )
}
/** A waiter and his cups. Faces the road. */
export function waiter(w, g, trigger) {
  const a = dir(g, [0, 0, 0], Z)
  w.mover(
    mv(g, 'paper', 'CAMERIERE', () => {
      doll(g, { top: 'white', legs: 'iron', arms: 1, hair: 0x2c2833 })
      g.quad([-0.17, 0.4, 0.22], [0.17, 0.4, 0.22], [0.15, 1.02, 0.2], [-0.15, 1.02, 0.2], 'iron', ONE)
    }),
    'tray',
    { p: { a }, trigger, range: 85 }
  )
  w.mover(
    mv(g, 'glass', 'TAZZINE', () => {
      const x = 0.4
      g.lathe(
        [
          [0.34, 1.9],
          [0.36, 1.94],
          [0, 1.94]
        ],
        'fish',
        { x, z: 0.1, seg: 9, rings: [1], pen: { w: 1.6, rank: 0 } }
      )
      for (let k = 0; k < 7; k++)
        g.lathe(
          [
            [0.1, 1.96 + k * 0.15],
            [0.15, 2.08 + k * 0.15],
            [0, 2.07 + k * 0.15]
          ],
          k % 3 === 1 ? 'sky' : 'white',
          { x: x + Math.sin(k * 2) * 0.03, z: 0.1, seg: 6, rings: [1], pen: { w: 1, rank: 1 } }
        )
    }),
    'tray',
    { pivot: g.xf([0.4, 1.7, 0.1]), p: { a, top: 1 }, trigger: { ...trigger, sound: 'glass', pop: 'OPLÀ', score: 30 }, range: 85 }
  )
}
/** House painter on a ladder that is no longer against the house. Local: foot of the ladder, the wall is behind (-Z). */
export function painter(w, g, H, D, trigger, col = 'coral') {
  const n = dir(g, [0, 0, 0], X),
    P = (t) => [H * t, -D * t]
  w.mover(
    mv(g, 'wood', 'IMBIANCHINO', () => {
      for (const q of [-0.26, 0.26])
        g.tube(
          [
            [q, 0, 0],
            [q, ...P(1)]
          ],
          0.045,
          'plank',
          { seg: 4, lines: 2, pen: { w: 1.6, rank: 0 } }
        )
      for (let k = 1; k < 15; k++) {
        const [y, z] = P(k / 15)
        g.line([-0.3, y, z], [0.3, y, z], { w: 2, rank: 1 })
      }
      const [y, z] = P(0.66)
      g.at({ x: 0, y: y - 0.25, z: z + 0.34, yaw: Math.PI }, () =>
        doll(g, { top: 'white', legs: 'sky', arms: 1, hat: 'cap', hatCol: 'white' })
      )
      g.lathe(
        [
          [0.15, y + 0.5],
          [0.18, y + 0.8],
          [0, y + 0.78]
        ],
        col,
        { x: 0.5, z: z + 0.1, seg: 6, rings: [1] }
      )
    }),
    'ladder',
    { p: { a: n, k: 0.62 }, trigger: { ...trigger, sound: 'creak', pop: 'MAMMA MIA', score: 50 }, range: 120 }
  )
  rect(g, 0.3, H * 0.55, 2, H * 0.95, -D + 0.06, col, { shard: 2, tone: -0.05 })
  g.scribble([0.3, H * 0.55, -D + 0.09], [2, H * 0.55, -D + 0.09], [2, H * 0.95, -D + 0.09], [0.3, H * 0.95, -D + 0.09], {
    turns: 13,
    rank: 1,
    w: 1.8
  })
}
export function flyaway(w, g, r, to, h, t0, trigger, c = 'red') {
  w.mover(
    mv(g, 'cloth', 'OMBRELLONE', () => {
      g.tube(
        [
          [0, 0, 0],
          [0, 3, 0]
        ],
        0.04,
        'white',
        { seg: 4 }
      )
      const n = 8,
        R = 1.75,
        y = 2.35
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          b = ((i + 1) / n) * TAU,
          A = [Math.sin(a) * R, y, Math.cos(a) * R],
          B = [Math.sin(b) * R, y, Math.cos(b) * R]
        g.face([A, B, [0, 2.95, 0]], i % 2 ? c : 'white', both)
        g.line(A, [0, 2.95, 0], { w: 1.5, rank: 0 })
      }
      g.circle([0, y, 0], R, { seg: 14, w: 2, rank: 0 })
    }),
    'fly',
    { pivot: g.xf([0, 1.6, 0]), p: { to, h, t0, T: 4.6 + t0 }, trigger, range: 125 }
  )
}
export function balloons(w, g, r, trigger) {
  const C = ['red', 'yellow', 'sky', 'bloom', 'orange', 'green', 'blue', 'pink', 'white', 'red', 'yellow', 'bloom']
  g.object({ kind: 'paper', hp: 1, name: 'PALLONCINI', solid: { w: 0.5, d: 0.5, h: 1.7 } }, () =>
    doll(g, { top: 'coral', legs: 'navy', arms: 1, hat: 'straw', hatCol: 'yellow' })
  )
  for (let m = 0; m < 3; m++)
    w.mover(
      mv(g, 'paper', 'PALLONCINI', () => {
        for (let i = m; i < C.length; i += 3) {
          const a = i * 2.4,
            R = 0.35 + (i % 4) * 0.33,
            y = 3.7 + ((i * 7) % 5) * 0.42,
            x = 0.4 + Math.sin(a) * R,
            z = Math.cos(a) * R
          g.blob(x, y, z, 0.33, 0.41, 0.33, C[i], { seg: 7, rough: 0.02 })
          g.path(
            [
              [x, y - 0.42, z],
              [0.45 + (x - 0.45) * 0.4, y - 1.2, z * 0.4],
              [0.4, 1.9, 0.1]
            ],
            { w: 1.1, rank: 1, over: 0 }
          )
        }
      }),
      'rise',
      { p: { a: m }, trigger: m ? { ...trigger } : { ...trigger, sound: 'chime', pop: 'I PALLONCINI!', score: 40 }, range: 200 }
    )
}
export function hats(w, g, trigger) {
  ;[
    [-1.6, 0.4, 'iron'],
    [0.4, -0.5, 'plum'],
    [2.2, 0.5, 'iron'],
    [-3.2, -0.4, 'navy']
  ].forEach(([x, z, c], i) =>
    w.mover(
      mv(g, 'cloth', 'CAPPELLO', () =>
        g.lathe(
          [
            [0.34, 1.95],
            [0.2, 1.96],
            [0.21, 2.36],
            [0, 2.38]
          ],
          c,
          { x, z, seg: 8, rings: [0, 1, 2], pen: { w: 1.6, rank: 0 } }
        )
      ),
      'hats',
      {
        pivot: g.xf([x, 2.1, z]),
        p: { t0: 0.15 + i * 0.13, q: i % 2 ? 1 : -1 },
        trigger: i ? { ...trigger } : { ...trigger, pop: 'EVVIVA!', score: 40 },
        range: 85
      }
    )
  )
}
export function dog(w, P, step, trigger) {
  const g = w.s,
    [x, y, z, yaw] = P[0]
  g.at(x, y, z, yaw, () =>
    w.mover(
      mv(g, 'cloth', 'BAU', () => {
        g.blob(0, 0.62, 0, 0.26, 0.27, 0.52, 'cream', { seg: 7, rough: 0.06 })
        g.blob(0, 0.96, 0.52, 0.2, 0.2, 0.22, 'cream', { seg: 7, rough: 0.04 })
        g.blob(0, 0.88, 0.74, 0.11, 0.1, 0.14, 'white', { seg: 5, rough: 0.02 })
        g.blob(0, 0.93, 0.87, 0.05, 0.04, 0.04, 'iron', { seg: 4 })
        g.blob(0.05, 0.72, -0.12, 0.24, 0.2, 0.24, 'wood', { seg: 5, rough: 0.3 })
        for (const q of [-1, 1]) {
          g.face(
            [
              [q * 0.12, 1.12, 0.46],
              [q * 0.24, 1.1, 0.46],
              [q * 0.27, 0.82, 0.5]
            ],
            'wood',
            both
          )
          g.path(
            [
              [q * 0.12, 1.12, 0.47],
              [q * 0.24, 1.1, 0.47],
              [q * 0.27, 0.82, 0.51]
            ],
            { closed: true, w: 1.4, rank: 0 }
          )
          g.line([q * 0.15, 0.5, 0.34], [q * 0.16, 0, 0.5], { w: 4, rank: 0 })
          g.line([q * 0.15, 0.5, -0.34], [q * 0.16, 0, -0.5], { w: 4, rank: 0 })
          g.line([q * 0.07, 1, 0.71], [q * 0.07, 0.98, 0.71], { w: 3, rank: 0 })
        }
        g.path(
          [
            [0, 0.8, -0.5],
            [0.05, 1.05, -0.68],
            [-0.05, 1.25, -0.62]
          ],
          { w: 3.4, rank: 0 }
        )
      }),
      'run',
      { p: { P, step, acc: 14, v: 12 }, trigger, range: 130 }
    )
  )
}
/** The ice cream cart that lets go at the top of the hill and does not stop until the beach. */
export function runaway(w, P, step, trigger, jump) {
  const g = w.s,
    [x, y, z, yaw] = P[0]
  g.at(x, y, z, yaw, () =>
    w.mover(
      mv(g, 'fruit', 'GELATI IN FUGA', () => {
        g.box(0, 0.35, 0, 1, 0.85, 1.8, 'pink', { shard: 1, top: 'white', pen: { w: 2, rank: 0 } })
        for (const q of [-1, 1])
          g.at(q * 0.52, 0, 0, (q * Math.PI) / 2, () => {
            rect(g, -0.8, 0.5, 0.8, 1.02, 0.02, 'cream2')
            g.text('GELATI', 0, 0.62, 0.04, 0.28, { w: 2.2, rank: 0, color: 1 })
            for (const k of [-0.55, 0.55]) {
              g.circle([k, 0.3, 0.06], 0.32, { axis: 'z', seg: 11, w: 2.8, rank: 0 })
              for (let i = 0; i < 3; i++) {
                const a = (i / 3) * Math.PI
                g.line([k + Math.cos(a) * 0.3, 0.3 + Math.sin(a) * 0.3, 0.06], [k - Math.cos(a) * 0.3, 0.3 - Math.sin(a) * 0.3, 0.06], {
                  w: 1.2,
                  rank: 1
                })
              }
            }
          })
        g.lathe(
          [
            [0.05, 1.2],
            [0.55, 2.6]
          ],
          'plank',
          { seg: 9, rings: [1], sides: 7, pen: { w: 1.6, rank: 0 } }
        )
        for (const [a, b, c] of [
          [-0.26, 2.85, 'pink'],
          [0.28, 2.87, 'cream2'],
          [0, 3.3, 'sage']
        ])
          g.blob(a, b, 0, 0.48, 0.45, 0.48, c, { seg: 8, rough: 0.12 })
        g.blob(0.02, 3.78, 0, 0.15, 0.15, 0.15, 'red', { seg: 6, rough: 0.02 })
      }),
      'cart',
      {
        p: { P, step, acc: 4.6, v: 19, jump },
        trigger: { ...trigger, sound: 'metal', pop: 'I MIEI GELATI!', score: 60 },
        hit: { r: 0.9, h: 2, hp: 4, kind: 'wood' },
        always: true
      }
    )
  )
}

/** One wine cart, and what follows from it: five barrels, a tower of crates, six scooters, a cheese, a coffee pot. */
export function domino(w, r, s) {
  const g = w.s,
    R = w.road,
    c = R.at(s, 0, {}),
    e = c.w / 2,
    t = { x: R.at(s, e + 1.6, {}).x, z: R.at(s, e + 1.6, {}).z, r: 3.9, speed: 9, again: 28 },
    y0 = 1
  // the cart itself can be hit; the barrels on it only wait for an excuse
  w.onRoad(
    s,
    e + 1.6,
    () =>
      g.object({ kind: 'wood', hp: 3, drag: 0.05, name: 'IL CARRO DEL VINO', score: 200, solid: { w: 1.6, d: 3.6, h: 1 } }, () => {
        g.box(0, 0.7, 0, 1.6, 0.16, 3.6, 'plank', { shard: 1, pen: { w: 1.9, rank: 0 } })
        for (const q of [-1, 1])
          for (const k of [-1.1, 1.1])
            g.at(q * 0.84, 0, k, (q * Math.PI) / 2, () => {
              g.circle([0, 0.5, 0], 0.5, { axis: 'z', seg: 13, w: 3, rank: 0, dbl: 0.5 })
              for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI
                g.line([Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48, 0], [-Math.cos(a) * 0.48, 0.5 - Math.sin(a) * 0.48, 0], {
                  w: 1.6,
                  rank: 1
                })
              }
            })
        g.line([0.3, 0.75, 1.8], [0.5, 0.2, 3.4], { w: 3, rank: 0 })
        g.line([-0.3, 0.75, 1.8], [-0.1, 0.2, 3.4], { w: 3, rank: 0 })
        g.at(0.9, 0, 0, Math.PI / 2, () => {
          rect(g, -1.3, 0.9, 1.3, 1.4, 0.05, 'cream2', both)
          g.text('NON TOCCARE', 0, 1.02, 0.08, 0.3, { w: 2.2, rank: 0, color: 1 })
        })
      }),
    { y: 0 }
  )
  const lanes = [4.6, 2, -1.4, -4.2, 6.2],
    len = [74, 70, 66, 72, 58]
  for (let i = 0; i < 5; i++) {
    const s0 = s - 1.2 + (i % 3) * 1.15,
      d0 = e + 1.6 + (i > 2 ? (i - 3.5) * 0.3 : 0),
      top = i > 2 ? 0.85 : 0,
      P = track(
        w,
        s0,
        s0 + len[i],
        2,
        (k) => {
          const a = Math.min(1, k * 5),
            b = a * a * (3 - 2 * a)
          return d0 + (lanes[i] - d0) * b + 0.5 * Math.sin(k * 9 + i) * b
        },
        0.48
      )
    P[0][1] += y0 + top - 0.1
    const [x, y, z, yaw] = P[0]
    g.at(x, y, z, yaw, () =>
      w.mover(
        mv(g, 'wood', 'BOTTE', () =>
          g.at({ roll: Math.PI / 2 }, () => {
            g.lathe(
              [
                [0.33, -0.55],
                [0.47, 0],
                [0.33, 0.55],
                [0, 0.52]
              ],
              'wood',
              { seg: 9, rings: [0, 2], sides: 5, pen: { w: 1.7, rank: 0 } }
            )
            g.lathe(
              [
                [0, -0.52],
                [0.33, -0.55]
              ],
              'plank',
              { seg: 9, lines: false }
            )
            for (const q of [-0.3, 0.3]) g.circle([0, q, 0], 0.43, { seg: 10, w: 2.8, rank: 0 })
          })
        ),
        'barrel',
        {
          p: { P, step: 2, r: 0.47, v: 25 + (i % 3) * 2.4, acc: 42, t0: 0.02 + i * 0.09, a: i },
          trigger: i ? { ...t } : { ...t, sound: 'wood', pop: 'EFFETTO DOMINO', score: 300 },
          hit: { r: 0.5, h: 1.2, hp: 3, kind: 'wood' },
          range: 140
        }
      )
    )
  }
  // crates by the wall, which one barrel finds
  {
    const q = R.at(s + 27, 0, {}),
      d = -(q.w / 2 + 1.2)
    w.onRoad(s + 27, d, () => {
      for (const k of [0, 1])
        w.mover(
          mv(g, 'wood', 'CASSETTE', () => {
            for (let i = 0; i < 5; i++) {
              const x = k * 0.1 + Math.sin(i * 2 + k) * 0.07,
                y = i * 0.52
              g.box(x, y, k * 1.05 - 0.5, 0.85, 0.5, 0.8, i % 2 ? 'plank' : 'sky', { shard: 9, pen: { w: 1.5, rank: 0 } })
              if (i === 4)
                for (let j = 0; j < 4; j++)
                  g.lathe(
                    [
                      [0, y + 0.5],
                      [0.13, y + 0.62],
                      [0, y + 0.75]
                    ],
                    'orange',
                    { x: x - 0.25 + j * 0.16, z: k * 1.05 - 0.5 + (j % 2) * 0.2, seg: 5, lines: false }
                  )
            }
          }),
          'topple',
          {
            pivot: g.xf([0.45, 0, k * 1.05 - 0.5]),
            p: { n: dir(g, [0, 0, 0], Z), k: -1.5, t0: 1.05 + k * 0.2, T: 0.6 },
            trigger: { ...t },
            range: 115
          }
        )
    })
  }
  // scooters, parked nose to tail as the law requires
  const s1 = s + 46,
    n = 6
  for (let i = 0; i < n; i++) {
    const q = R.at(s1 + i * 1.75, 0, {})
    w.onRoad(s1 + i * 1.75, -(q.w / 2 + 1.1), () => {
      const C = ['red', 'sky', 'cream', 'sage', 'orange', 'coral'][i]
      w.mover(
        mv(g, 'metal', 'VESPINO', () =>
          g.at(0, 0, 0, Math.PI / 2, () => {
            for (const z of [0.62, -0.55])
              g.at(0, 0, z, Math.PI / 2, () => {
                g.face(
                  [...Array(8).keys()].map((k) => [Math.cos((k / 8) * TAU) * 0.26, 0.26 + Math.sin((k / 8) * TAU) * 0.26, 0]),
                  'iron',
                  both
                )
                g.circle([0, 0.26, 0.02], 0.26, { axis: 'z', seg: 9, w: 2.2, rank: 0 })
              })
            g.blob(0, 0.54, -0.48, 0.25, 0.3, 0.46, C, { seg: 6, rough: 0.04 })
            g.quad([-0.25, 0.28, 0.35], [0.25, 0.28, 0.35], [0.2, 0.96, 0.52], [-0.2, 0.96, 0.52], C, both)
            g.path(
              [
                [-0.25, 0.28, 0.36],
                [-0.2, 0.96, 0.53],
                [0.2, 0.96, 0.53],
                [0.25, 0.28, 0.36]
              ],
              { closed: true, w: 1.7, rank: 0 }
            )
            g.blob(0, 0.84, -0.36, 0.17, 0.08, 0.34, 'wood', { seg: 5, rough: 0.03 })
            g.path(
              [
                [-0.36, 1.04, 0.4],
                [0, 0.98, 0.5],
                [0.36, 1.04, 0.4]
              ],
              { w: 2.8, rank: 0 }
            )
          })
        ),
        'topple',
        {
          pivot: g.xf([0, 0, 0.32]),
          p: { n: dir(g, [0, 0, 0], X), k: 1.32, t0: 1.75 + i * 0.15, T: 0.3 },
          trigger: { ...t },
          hit: { r: 0.7, h: 1.2, hp: 3, kind: 'metal' },
          range: 115
        }
      )
    })
  }
  // and a whole cheese
  const P = track(
      w,
      s1 + n * 1.75 + 1.4,
      s1 + n * 1.75 + 27,
      1.5,
      (k, q) => {
        const a = R.at(q, 0, {}).w / 2
        return -(a + 1.2) + (a + 2) * Math.sin(k * Math.PI) * 0.9 - 3.2 * k * k
      },
      1.02
    ),
    [x, y, z, yaw] = P[0]
  g.at(x, y, z, yaw, () =>
    w.mover(
      mv(g, 'fruit', 'PARMIGIANO', () =>
        g.at({ roll: Math.PI / 2 }, () => {
          g.lathe(
            [
              [0.95, -0.33],
              [1.02, 0],
              [0.95, 0.33],
              [0, 0.33]
            ],
            'ochre',
            { seg: 14, rings: [0, 2], pen: { w: 2.2, rank: 0 } }
          )
          g.lathe(
            [
              [0, -0.33],
              [0.95, -0.33]
            ],
            'lemon',
            { seg: 14, lines: false }
          )
          g.at({ y: 0.35, pitch: -Math.PI / 2 }, () => g.text('36 MESI', 0, -0.12, 0.02, 0.26, { w: 2.2, rank: 0 }))
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU
            g.line([Math.sin(a) * 1.03, -0.2, Math.cos(a) * 1.03], [Math.sin(a + 0.1) * 1.03, 0.2, Math.cos(a + 0.1) * 1.03], {
              w: 1.6,
              rank: 1
            })
          }
        })
      ),
      'barrel',
      {
        p: { P, step: 1.5, r: 1, v: 15, acc: 14, t0: 2.7, a: 2 },
        trigger: { ...t },
        hit: { r: 0.9, h: 1.8, hp: 4, kind: 'wood' },
        range: 170
      }
    )
  )
}
export function diver(w, x, z, yaw, L, trigger) {
  const g = w.s,
    y = 0.5
  g.at(x, 0, z, yaw, () => {
    g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'PONTILE' }, () => {
      for (let k = 0; k < L / 1.3; k++)
        g.box(0, y - 0.16, -k * 1.3 - 0.6, 2.3, 0.16, 1.15, k % 3 ? 'plank' : 'wood', { shard: 3, pen: { w: 1.4, rank: 1 } })
      for (let k = 0; k < 4; k++)
        for (const q of [-1, 1])
          g.tube(
            [
              [q, -3, -1 - (k * (L - 2)) / 3],
              [q, y + 0.7, -1 - (k * (L - 2)) / 3]
            ],
            0.12,
            'wood',
            { seg: 5, lines: 2 }
          )
      g.box(0, y, -L + 1.6, 1.5, 2.2, 1.5, 'white', { shard: 1.6, pen: { w: 1.9, rank: 0 } })
      g.at(0, 0, -L + 2.36, 0, () => g.text('TUFFI', 0, 1.5, 0.03, 0.4, { w: 2.4, rank: 0, color: 1 }))
    })
    const a = dir(g, [0, 0, 0], X),
      n = dir(g, [0, 0, 0], [0, 0, -1])
    w.mover(
      mv(g, 'wood', 'TRAMPOLINO', () => g.box(0, y + 2.22, -L - 0.3, 0.7, 0.1, 3.6, 'red', { shard: 2, pen: { w: 1.8, rank: 0 } })),
      'board',
      { pivot: g.xf([0, y + 2.2, -L + 1.2]), p: { a }, trigger: { ...trigger }, range: 170 }
    )
    w.mover(
      mv(g, 'paper', 'TUFFATORE', () =>
        g.at({ x: 0, y: y + 2.32, z: -L - 1.8, yaw: Math.PI, scale: 1.15 }, () =>
          doll(g, { top: 'red', legs: 'red', arms: 2, build: 1.3, hat: 'cap', hatCol: 'white' })
        )
      ),
      'dive',
      {
        pivot: g.xf([0, y + 3.3, -L - 1.8]),
        p: { n, a: a.map((v) => -v) },
        trigger: { ...trigger, sound: 'splash', after: 1.6, pop: 'TUFFO!', score: 40 },
        range: 170
      }
    )
    w.mover(
      mv(
        g,
        'water',
        'SPLASH',
        () => {
          for (let i = 0; i < 11; i++) {
            const q = (i / 11) * TAU,
              p = []
            for (let k = 0; k <= 4; k++) {
              const t = k / 4
              p.push([Math.cos(q) * (0.4 + t * 1.5), SEA + 3.2 * t - 2.2 * t * t, -L - 6.6 + Math.sin(q) * (0.4 + t * 1.5)])
            }
            g.path(p, { w: 2.6, rank: 0, color: i % 2 ? 2 : 5 })
            g.path(
              p.map(([a1, b, c]) => [a1 * 1.03, b + 0.06, c]),
              { w: 1.4, rank: 0 }
            )
          }
        },
        { hp: Infinity }
      ),
      'splash',
      { p: { t0: 1.62 }, trigger: { ...trigger }, range: 170 }
    )
  })
}
/** Someone is moving house. Local: on the road, +Z the way you drive. */
export function piano(w, g, x, y, h, trigger) {
  const n = dir(g, [0, 0, 0], Z)
  w.mover(
    mv(
      g,
      'wood',
      'PIANOFORTE',
      () => {
        const P = [
          [-1.5, 1.05],
          [1.5, 1.05],
          [1.45, -0.2],
          [0.7, -0.9],
          [-0.2, -1.1],
          [-0.5, -1.9],
          [-1.5, -1.9]
        ].map(([a, b]) => [x + a, b])
        g.prism(P, y, y + 0.55, 'iron', { shard: 1.2, top: 'plum', bottom: true, pen: { w: 2.2, rank: 0, dbl: 0.4 } })
        g.box(x, y + 0.1, 1.25, 2.9, 0.22, 0.45, 'white', { shard: 1, pen: { w: 1.5, rank: 0 } })
        for (let k = 0; k < 13; k++)
          g.line([x - 1.3 + k * 0.215, y + 0.33, 1.06], [x - 1.3 + k * 0.215, y + 0.33, 1.44], { w: k % 3 ? 2.6 : 1.2, rank: 1, over: 0 })
        for (const [a, b] of [
          [-1.3, 0.8],
          [1.3, 0.8],
          [-1.1, -1.6]
        ])
          g.tube(
            [
              [x + a, y, b],
              [x + a, y - 0.85, b]
            ],
            [0.09, 0.06],
            'iron',
            { seg: 5, lines: 1 }
          )
        for (const [a, b] of [
          [-1.4, 0.9],
          [1.4, 0.9],
          [-1.2, -1.7],
          [0.7, -0.8]
        ])
          g.line([x + a, y + 0.5, b], [x, y + 3, 0], { w: 1.8, rank: 0 })
        g.line([x, y + 3, 0], [x, y + 3 + h + 6, 0], { w: 2.2, rank: 0 })
      },
      { hp: 9 }
    ),
    'drop',
    { pivot: g.xf([x, y + 3, 0]), p: { h, n }, trigger: { ...trigger, sound: 'chime', pop: 'PIANO, PIANO!', score: 60 }, range: 150 }
  )
}
/** The biggest smalls in town leave the line when you pass. */
export function mutandoni(w, s, y, s1, trigger) {
  const g = w.s,
    P = track(w, s, s1, 3, 0, 0)
  P.forEach((p) => {
    p[1] += y
  })
  const p = P[0]
  g.at(p[0], p[1], p[2], w.road.at(s, 0, {}).yaw, () =>
    w.mover(
      mv(g, 'cloth', 'I MUTANDONI DI ZIA PINA', () => {
        const Q = [
          [-1.5, -1.7],
          [-0.45, -1.95],
          [0, -1.05],
          [0.45, -1.95],
          [1.5, -1.7],
          [1.35, 0],
          [-1.35, 0]
        ].map(([a, b]) => [a, b, 0])
        g.face(Q, 'white', { shard: 0.8, both: true })
        g.path(Q, { closed: true, w: 2.4, rank: 0, dbl: 0.8 })
        g.line([-1.35, -0.22, 0.03], [1.35, -0.22, 0.03], { w: 1.4, rank: 1 })
        for (const [a, b] of [
          [-0.9, -0.7],
          [-0.3, -0.45],
          [0.4, -0.6],
          [1, -0.5],
          [-1.1, -1.3],
          [0.9, -1.2],
          [-0.6, -1.3],
          [0.55, -1.15]
        ])
          g.blob(a, b, 0, 0.12, 0.11, 0.05, 'red', { seg: 5, rough: 0.1 })
      }),
      'pants',
      { p: { P, step: 3, n: dir(g, [0, 0, 0], X) }, trigger: { ...trigger, pop: 'I MUTANDONI!', score: 50 }, range: 190 }
    )
  )
}
/** The barber's customer, who only wanted a shave. Drawn in the shop's own frame at x z. */
export function shave(w, g, x, z, trigger) {
  g.object({ kind: 'metal', hp: 5, drag: 0.02, name: 'POLTRONA', solid: { w: 0.9, d: 0.9, x, z, h: 0.5 } }, () => {
    g.lathe(
      [
        [0.45, 0],
        [0.4, 0.1],
        [0.1, 0.16],
        [0.1, 0.5],
        [0, 0.5]
      ],
      'iron',
      { x, z, seg: 8, rings: [1] }
    )
  })
  w.mover(
    mv(g, 'cloth', 'IL CLIENTE', () =>
      g.at(x, 0, z, 0, () => {
        g.box(0, 0.5, 0, 0.8, 0.16, 0.8, 'red', { shard: 9, pen: { w: 1.8, rank: 0 } })
        g.box(0, 0.66, -0.4, 0.76, 0.95, 0.12, 'red', { shard: 9, pen: { w: 1.8, rank: 0 } })
        for (const q of [-1, 1]) g.box(q * 0.42, 0.85, 0.05, 0.1, 0.1, 0.7, 'iron', { shard: 9, pen: { w: 1.4 } })
        g.at({ y: -0.32, z: -0.05 }, () => doll(g, { top: 'white', skirt: 'white', arms: 2, foam: true, hair: null }))
        g.quad([-0.36, 0.66, 0.45], [0.36, 0.66, 0.45], [0.3, 1.2, 0.3], [-0.3, 1.2, 0.3], 'white', both)
      })
    ),
    'spin',
    { pivot: g.xf([x, 0.5, z]), p: { v: 34 }, trigger: { ...trigger, pop: 'BARBA E CAPELLI', score: 150 }, range: 90 }
  )
}
/** Water from the leak in the aqueduct, and the man who has been waiting for it. */
export function shower(w, g, x, y, h) {
  g.object({ kind: 'water', hp: 1, drag: 0.01, name: 'LA CASCATA', score: 60, solid: { w: 2.6, d: 0.3, x, z: 0, h: 3 }, detail: 0 }, () => {
    for (let i = 0; i < 5; i++) {
      const a = x - 1.25 + i * 0.5,
        w1 = 0.3 + (i % 2) * 0.16,
        n = 5,
        F = (u, v) => [a + (u - 0.5) * w1 * (1 + 0.5 * v) + 0.07 * Math.sin(v * 9 + i * 2), y * (1 - v), 0.05 * Math.sin(v * 7 + i)]
      g.sheet(F, 1, n, i % 2 ? 'white' : 'water', { smooth: false, tone: -0.2, pen: { w: 1.6, rank: 0 }, lv: [] })
    }
    for (let k = 0; k < 9; k++) {
      const q = (k / 9) * TAU
      g.path(
        [
          [x + Math.cos(q) * 0.8, 0.05, Math.sin(q) * 0.5],
          [x + Math.cos(q) * 1.5, 0.5, Math.sin(q) * 0.9],
          [x + Math.cos(q) * 1.9, 0.1, Math.sin(q) * 1.2]
        ],
        { w: 1.8, rank: 0, over: 0 }
      )
    }
  })
  for (let k = 0; k < 2; k++)
    w.mover(
      mv(
        g,
        'water',
        'CASCATA',
        () => {
          for (let i = 0; i < 16; i++) {
            const a = x + ((i * 7) % 16) * 0.16 - 1.2,
              q = y - ((i * 5) % 16) * (h / 16),
              l = 0.7 + (i % 3) * 0.5
            g.line([a, q, (i % 4) * 0.12], [a + 0.03, q - l, (i % 4) * 0.12 + 0.05], {
              w: 3 + (i % 3),
              rank: 0,
              color: i % 3 ? 2 : 5,
              over: 0
            })
            if (i % 2) g.line([a + 0.05, q - 0.2, 0.1], [a + 0.07, q - l - 0.2, 0.14], { w: 1.3, rank: 0, over: 0 })
          }
        },
        { hp: Infinity }
      ),
      'drip',
      { p: { v: 1.15, a: k / 2, h }, range: 150 }
    )
}
// ---- things that only stand there, until you come
/** Watermelons, stacked by somebody proud. Each layer rests on the one below. */
export function pyramid(g) {
  let on = 0
  for (let l = 0; l < 4; l++) {
    const n = 4 - l,
      R = 0.42
    on = g.object(
      {
        kind: 'fruit',
        hp: 1.5,
        drag: 0.015,
        on,
        name: 'PIRAMIDE DI ANGURIE',
        score: 120,
        solid: { w: n * R * 2, d: n * R * 2, y: l * 0.66, h: 0.84 }
      },
      () => {
        for (let i = 0; i < n; i++)
          for (let k = 0; k < n; k++) {
            const x = (i - (n - 1) / 2) * R * 2,
              z = (k - (n - 1) / 2) * R * 2,
              y = l * 0.66
            g.lathe(
              [
                [0, y],
                [R, y + R],
                [0, y + 2 * R]
              ],
              (i + k + l) % 3 ? 'melon' : 'leaf2',
              { x, z, seg: 6, lines: false }
            )
            if ((i + k) % 2)
              g.path(
                [
                  [x - 0.1, y + 0.1, z + R * 0.8],
                  [x - 0.14, y + R, z + R + 0.01],
                  [x - 0.08, y + 2 * R - 0.1, z + R * 0.7]
                ],
                { w: 1.8, rank: 2, over: 0 }
              )
          }
      }
    )
  }
  g.object({ kind: 'fruit', hp: 1, on, solid: false, name: 'FETTA', detail: 0 }, () => {
    g.face(
      [
        [-0.7, 3.3, 0],
        [0.7, 3.3, 0],
        [0.5, 2.86, 0],
        [0, 2.7, 0],
        [-0.5, 2.86, 0]
      ].reverse(),
      'red',
      both
    )
    g.path(
      [
        [-0.7, 3.3, 0.02],
        [-0.5, 2.86, 0.02],
        [0, 2.7, 0.02],
        [0.5, 2.86, 0.02],
        [0.7, 3.3, 0.02],
        [-0.7, 3.3, 0.02]
      ],
      { w: 2.6, rank: 0, dbl: 0.4 }
    )
    for (let k = 0; k < 5; k++)
      g.line([-0.4 + k * 0.2, 3.1 - (k % 2) * 0.12, 0.03], [-0.39 + k * 0.2, 3.03 - (k % 2) * 0.12, 0.03], { w: 2.4, rank: 1, over: 0 })
  })
}
/** Four summers of work, with a nib in the keep. */
export function sandcastle(g) {
  const c = 0xf0dba6
  for (const [i, [x, z]] of [
    [-2.2, 2.2],
    [2.2, 2.2],
    [2.2, -2.2],
    [-2.2, -2.2]
  ].entries()) {
    g.object({ kind: 'paper', hp: 3, drag: 0.02, name: 'CASTELLO DI SABBIA', score: 60, solid: { w: 1.5, d: 1.5, x, z, h: 2.8 } }, () => {
      g.lathe(
        [
          [0.95, -0.2],
          [0.72, 2.1],
          [0.85, 2.2],
          [0.85, 2.5],
          [0, 2.4]
        ],
        c,
        { x, z, seg: 8, rings: [1, 2, 3], pen: { w: 1.7, rank: 0 } }
      )
      g.lathe(
        [
          [0.62, 2.45],
          [0, 3.6]
        ],
        c,
        { x, z, seg: 7, rings: [0], sides: 3, pen: { w: 1.4, rank: 0 } }
      )
      g.line([x, 3.5, z], [x, 4.4, z], { w: 1.6, rank: 0 })
      g.face(
        [
          [x, 4.4, z],
          [x, 4, z],
          [x + 0.7, 4.2, z]
        ],
        ['red', 'blue', 'yellow', 'green'][i],
        both
      )
    })
    const a = [
        [0, 2.2],
        [2.2, 0],
        [0, -2.2],
        [-2.2, 0]
      ][i],
      w1 = i % 2 ? 0.5 : 3,
      d1 = i % 2 ? 3 : 0.5
    g.object(
      { kind: 'paper', hp: 2, drag: 0.015, name: 'CASTELLO DI SABBIA', score: 40, solid: { w: w1, d: d1, x: a[0], z: a[1], h: 1.5 } },
      () => {
        g.box(a[0], -0.2, a[1], w1, 1.7, d1, c, { shard: 1.2, pen: { w: 1.6, rank: 0 } })
        for (let k = -1; k < 2; k++)
          g.box(a[0] + (i % 2 ? 0 : k), 1.5, a[1] + (i % 2 ? k : 0), 0.5, 0.35, 0.5, c, { shard: 9, pen: { w: 1.2, rank: 1 } })
      }
    )
  }
  g.object({ kind: 'paper', hp: 3, drag: 0.03, name: 'IL MASTIO', score: 100, solid: { w: 2.2, d: 2.2, h: 3 }, detail: 0 }, () => {
    g.box(0, -0.2, 0, 2.3, 3.6, 2.3, c, { shard: 1.2, pen: { w: 2, rank: 0, dbl: 0.4 } })
    for (const [a, b] of [
      [-0.85, -0.85],
      [0.85, -0.85],
      [0.85, 0.85],
      [-0.85, 0.85]
    ])
      g.box(a, 3.4, b, 0.6, 0.55, 0.6, c, { shard: 9, pen: { w: 1.5, rank: 0 } })
    for (let k = 0; k < 4; k++)
      g.at(0, 0, 0, (k * Math.PI) / 2, () => {
        g.path(
          [
            [-0.35, 0, 1.17],
            [-0.35, 0.9, 1.17],
            [0, 1.3, 1.17],
            [0.35, 0.9, 1.17],
            [0.35, 0, 1.17]
          ],
          { w: 2.2, rank: 0 }
        )
        for (const x of [-0.6, 0.6]) g.line([x, 1.9, 1.17], [x, 2.5, 1.17], { w: 3, rank: 0 })
      })
  })
}
/** An elephant in a tutu of plates, hung over the street to be seen from far down it. */
export function elephantSign(g, y) {
  g.object({ kind: 'metal', hp: 5, solid: false, name: "L'INSEGNA DELL'ELEFANTE", detail: 0 }, () => {
    g.line([0, y + 1.9, -2.6], [0, y + 1.9, 1.9], { w: 3, rank: 0 })
    g.path(
      [
        [0, y + 1.9, -1.2],
        [0, y + 2.7, -2.5]
      ],
      { w: 2, rank: 0 }
    )
    for (const z of [-1, 1]) g.line([0, y + 1.9, z], [0, y + 1.2, z], { w: 1.8, rank: 0 })
    const E = [
      [-1.5, 0.2],
      [-1.35, -1],
      [-0.85, -1],
      [-0.8, -0.35],
      [0.1, -0.35],
      [0.2, -1],
      [0.7, -1],
      [0.75, -0.1],
      [1.25, 0.05],
      [1.4, -0.6],
      [1.7, -0.75],
      [1.85, -0.45],
      [1.65, 0.5],
      [1.2, 1.1],
      [0.5, 1.2],
      [-0.8, 1.15],
      [-1.35, 0.85]
    ]
    const F = E.map(([a, b]) => [0.06, y + b, a]),
      B = E.map(([a, b]) => [-0.06, y + b, a]).reverse()
    g.face(F.slice().reverse(), 'sky', { shard: 9, tone: -0.05 })
    g.face(B.slice().reverse(), 'sky', { shard: 9, tone: -0.05 })
    for (const P of [F, B]) g.path(P, { closed: true, w: 2.6, rank: 0, dbl: 0.6 })
    for (const x of [-0.09, 0.09]) {
      g.path(
        [
          [x, y + 1, 0.5],
          [x, y + 0.9, 1],
          [x, y + 0.1, 0.95],
          [x, y + 0.05, 0.5],
          [x, y + 0.6, 0.35]
        ],
        { closed: true, w: 2, rank: 0 }
      )
      g.line([x, y + 0.75, 1.25], [x, y + 0.7, 1.25], { w: 4, rank: 0, over: 0 })
      g.circle([x, y - 0.85, 2], 0.3, { axis: 'x', ry: 0.16, seg: 9, w: 2, rank: 0 })
    }
  })
}
/** A chalk arrow on the road, pointing along +X (left) or -X (right) of the driver. */
export const chalk = (g, dir2, k = 1) => {
  const y = 0.035,
    s = dir2 > 0 ? 1 : -1,
    o = { w: 6, rank: 0, color: 5, over: 0.1, wob: 1.6 }
  g.path(
    [
      [-s * 2.2 * k, y, -2.6 * k],
      [-s * 1.4 * k, y, 0.2 * k],
      [s * 2 * k, y, 1 * k]
    ],
    o
  )
  g.path(
    [
      [s * 0.9 * k, y, 2 * k],
      [s * 2.2 * k, y, 1.05 * k],
      [s * 1.1 * k, y, -0.2 * k]
    ],
    o
  )
  g.path(
    [
      [-s * 2.05 * k, y, -2.6 * k],
      [-s * 1.25 * k, y, 0.1 * k],
      [s * 1.9 * k, y, 0.85 * k]
    ],
    { ...o, w: 3 }
  )
}
/** Steps for people who came to watch. Returns heights for standing on. */
export function stand3(g, W) {
  g.object({ kind: 'wood', hp: 6, drag: 0.06, name: 'TRIBUNA', score: 120, solid: { w: W, d: 2.6, z: -1.3, h: 1.6 } }, () => {
    for (let k = 0; k < 3; k++) {
      g.box(0, 0.45 + k * 0.55, -0.45 - k * 0.85, W, 0.12, 0.8, 'plank', { shard: 2.4, pen: { w: 1.6, rank: 0 } })
      for (const x of [-W * 0.46, 0, W * 0.46]) g.line([x, 0, -0.45 - k * 0.85], [x, 0.5 + k * 0.55, -0.45 - k * 0.85], { w: 2.4, rank: 1 })
    }
  })
  g.object({ kind: 'cloth', hp: 1, solid: false, name: 'TENDONE', detail: 0 }, () => {
    for (const x of [-W / 2, W / 2]) for (const z of [0.1, -2.7]) g.line([x, 0, z], [x, z > 0 ? 3.7 : 4.3, z], { w: 2.4, rank: 0 })
    const n = 8
    g.material('cloth', () => {
      for (let i = 0; i < n; i++) {
        const a = -W / 2 + (i * W) / n,
          b = a + W / n
        g.quad([a, 3.7, 0.3], [b, 3.7, 0.3], [b, 4.35, -2.9], [a, 4.35, -2.9], i % 2 ? 'white' : 'red', both)
        g.face(
          [
            [a, 3.7, 0.31],
            [(a + b) / 2, 3.2, 0.31],
            [b, 3.7, 0.31]
          ],
          i % 2 ? 'white' : 'red',
          both
        )
      }
    })
    g.path(
      [
        [-W / 2, 3.7, 0.32],
        [W / 2, 3.7, 0.32]
      ],
      { w: 2, rank: 0, dbl: 0.5 }
    )
  })
}
export const goat = (g, c = 'white') =>
  g.object({ kind: 'cloth', hp: 2, drag: 0.015, name: 'CAPRA', solid: { w: 0.6, d: 1.3, h: 1.2 } }, () => {
    goatBody(g, c)
  })
export const goatBody = (g, c) => {
  g.blob(0, 0.78, 0, 0.3, 0.32, 0.58, c, { seg: 7, rough: 0.12 })
  g.blob(0, 1.2, 0.62, 0.15, 0.18, 0.25, c, { seg: 6, rough: 0.05 })
  for (const q of [-1, 1]) {
    g.path(
      [
        [q * 0.07, 1.34, 0.52],
        [q * 0.12, 1.62, 0.38],
        [q * 0.14, 1.6, 0.2]
      ],
      { w: 3, rank: 0 }
    )
    g.line([q * 0.14, 1.27, 0.5], [q * 0.32, 1.22, 0.45], { w: 3, rank: 0 })
    for (const z of [-0.36, 0.34]) g.line([q * 0.17, 0.6, z], [q * 0.18, 0, z + 0.03], { w: 3.4, rank: 0 })
    g.line([q * 0.1, 1.24, 0.8], [q * 0.1, 1.21, 0.8], { w: 2.6, rank: 0, over: 0 })
  }
  g.path(
    [
      [-0.03, 1.06, 0.78],
      [0, 0.86, 0.76],
      [0.03, 1.05, 0.78]
    ],
    { w: 2, rank: 0 }
  )
  g.path(
    [
      [0, 0.95, -0.55],
      [0.04, 1.15, -0.66]
    ],
    { w: 3, rank: 0 }
  )
}
/** The goat that was here first: up the wall, along it, and gone. */
export function jumpingGoat(w, P, step, trigger) {
  const g = w.s,
    [x, y, z, yaw] = P[0]
  g.at(x, y, z, yaw, () =>
    w.mover(
      mv(g, 'cloth', 'CAPRA', () => goatBody(g, 'cream')),
      'run',
      { p: { P, step, acc: 16, v: 8.5 }, trigger, range: 120 }
    )
  )
}
/** Gino's windmill grinds nothing. It is there for the slices. */
export function mill(w, g, r, trigger) {
  const H = 9.5
  const on = g.object(
    { kind: 'stone', hp: 13, drag: 0.2, name: 'IL MULINO DI GINO', score: 300, solid: { w: 4.6, d: 4.6, h: H }, detail: 0 },
    () => {
      g.lathe(
        [
          [2.7, -1.5],
          [2.45, 1],
          [1.75, H]
        ],
        'white',
        { seg: 11, rings: [1, 2], sides: 4, pen: { w: 2, rank: 0 }, tone: -0.06 }
      )
      g.lathe(
        [
          [2.15, H],
          [1.5, H + 1.7],
          [0, H + 2.9]
        ],
        'tile',
        { seg: 11, rings: [0], sides: 6, pen: { w: 1.9, rank: 0 } }
      )
      g.at(0, 0, 0, 0, () => {
        g.face(
          [
            [-0.5, 0, 2.6],
            [0.5, 0, 2.6],
            [0.5, 1.5, 2.46],
            [0, 1.9, 2.42],
            [-0.5, 1.5, 2.46]
          ],
          'green',
          ONE
        )
        g.path(
          [
            [-0.5, 0, 2.62],
            [-0.5, 1.5, 2.48],
            [0, 1.9, 2.44],
            [0.5, 1.5, 2.48],
            [0.5, 0, 2.62]
          ],
          { w: 2.2, rank: 0 }
        )
        for (const y of [3.6, 6]) {
          g.material('window', () => g.face(frame(-0.35, y, 0.35, y + 0.9, 2.4 - y * 0.073), 'dark', ONE))
          g.path(frame(-0.35, y, 0.35, y + 0.9, 2.43 - y * 0.073), { closed: true, w: 1.6, rank: 0 })
        }
        g.text('PIZZA', 0, 2.5, 2.42, 0.62, { w: 2.8, rank: 0, color: 1 })
      })
    }
  )
  const c = [0, H - 0.3, 2.7]
  w.mover(
    mv(
      g,
      'wood',
      'PALE CON SALAME',
      () => {
        g.tube(
          [
            [0, c[1], 1.2],
            [0, c[1], 3]
          ],
          0.14,
          'wood',
          { seg: 5 }
        )
        for (let k = 0; k < 4; k++)
          g.at({ x: 0, y: c[1], z: c[2], roll: (k * Math.PI) / 2 + 0.3 }, () => {
            g.line([0, 0, 0], [0, 6.2, 0], { w: 3, rank: 0 })
            const P = [
              [0, 0.8, 0.05],
              [1.7, 5.6, 0.05],
              [0, 6, 0.05],
              [-1.7, 5.6, 0.05]
            ]
            g.face(P, 'lemon', { shard: 9, both: true, tone: -0.1 })
            g.path(P, { closed: true, w: 2.4, rank: 0, dbl: 0.5 })
            g.face(
              [
                [-1.7, 5.6, 0.09],
                [0, 6, 0.09],
                [1.7, 5.6, 0.09],
                [1.8, 6.1, 0.09],
                [0, 6.55, 0.09],
                [-1.8, 6.1, 0.09]
              ].reverse(),
              'plank',
              both
            )
            g.path(
              [
                [-1.8, 6.1, 0.1],
                [0, 6.55, 0.1],
                [1.8, 6.1, 0.1]
              ],
              { w: 2.6, rank: 0 }
            )
            for (const [a, b, R] of [
              [-0.5, 4.6, 0.42],
              [0.6, 5, 0.36],
              [0.1, 3.3, 0.36]
            ]) {
              g.face(
                [...Array(6).keys()].map((i) => [a + Math.cos((i / 6) * TAU) * R, b + Math.sin((i / 6) * TAU) * R, 0.12]),
                'red',
                both
              )
              g.circle([a, b, 0.13], R, { axis: 'z', seg: 7, w: 1.6, rank: 1 })
            }
          })
      },
      { on }
    ),
    'rock',
    { pivot: g.xf(c), p: { n: dir(g, c, Z), k: 40, w: 0.018, a: 0 }, trigger, range: 210 }
  )
}
/** A camera that only wants you to look your best. */
export function autovelox(w, g, trigger) {
  g.object({ kind: 'metal', hp: 5, drag: 0.03, name: 'AUTOVELOX', score: 100, solid: { w: 0.8, d: 0.7, h: 3 }, detail: 0 }, () => {
    g.tube(
      [
        [0, -0.3, 0],
        [0, 1.9, 0]
      ],
      0.09,
      'slate',
      { seg: 5, lines: 2 }
    )
    g.box(0, 1.9, 0, 1.1, 0.95, 0.8, 'orange', { shard: 9, pen: { w: 2, rank: 0, dbl: 0.4 } })
    for (const q of [-0.26, 0.26]) {
      g.circle([q, 2.45, 0.42], 0.2, { axis: 'z', seg: 9, w: 2.4, rank: 0 })
      g.circle([q + 0.03, 2.43, 0.43], 0.08, { axis: 'z', seg: 6, w: 3.4, rank: 0 })
    }
    g.path(
      [
        [-0.3, 2.12, 0.42],
        [0, 2.02, 0.43],
        [0.3, 2.12, 0.42]
      ],
      { w: 2.4, rank: 0 }
    )
    rect(g, -1, 3, 1, 3.75, 0.05, 'cream2', both)
    g.path(frame(-1, 3, 1, 3.75, 0.07), { closed: true, w: 1.8, rank: 0 })
    g.text('SORRIDA', 0, 3.2, 0.09, 0.36, { w: 2.4, rank: 0, color: 1 })
  })
  w.mover(
    mv(g, 'paper', 'LAMPO', () => {
      const P = []
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU,
          R = i % 2 ? 0.7 : 1.9
        P.push([Math.cos(a) * R, 2.4 + Math.sin(a) * R, 0.7])
      }
      g.face(P, 'white', { shard: 99, both: true, tone: -0.4 })
      g.path(P, { closed: true, w: 2.6, rank: 0 })
    }),
    'shout',
    { p: { t0: 0.12, T: 0.16 }, trigger: { ...trigger, sound: 'relay', pop: 'SORRIDA!', score: 25 }, range: 100 }
  )
}
/** Three judges, who have seen better. */
export function jury(w, g, trigger) {
  g.object({ kind: 'wood', hp: 3, drag: 0.03, name: 'LA GIURIA', score: 150, solid: { w: 4.4, d: 1.4, z: -0.4, h: 1 } }, () => {
    g.box(0, 0.74, 0, 4.4, 0.1, 0.8, 'plank', { shard: 1.2, pen: { w: 1.7, rank: 0 } })
    rect(g, -2.2, 0.02, 2.2, 0.76, 0.4, 'red', { shard: 1.1 })
    for (let i = 0; i < 9; i++)
      g.path(
        [
          [-2.2 + i * 0.49, 0.76, 0.42],
          [-1.95 + i * 0.49, 0.6, 0.42],
          [-1.71 + i * 0.49, 0.76, 0.42]
        ],
        { w: 1.4, rank: 1, over: 0 }
      )
    g.text('GIURIA', 0, 0.22, 0.43, 0.3, { w: 2.4, rank: 0, color: 5 })
    ;[
      { top: 'navy', hat: 'cap', hatCol: 'navy' },
      { top: 'bloom', hat: 'straw', hatCol: 'yellow' },
      { top: 'iron', hat: 'top', hatCol: 'iron', arms: 3 }
    ].forEach((o, i) => g.at(-1.45 + i * 1.45, -0.12, -0.75, 0, () => doll(g, { bust: true, arms: 3, ...o })))
  })
  ;[
    ['10', 0.05],
    ['9½', 0.3],
    ['3', 0.95]
  ].forEach(([n, t0], i) =>
    w.mover(
      mv(g, 'paper', 'VOTO', () => {
        const x = -1.45 + i * 1.45,
          z = -0.3
        g.quad([x - 0.42, 1.05, z], [x + 0.42, 1.05, z], [x + 0.42, 1.95, z], [x - 0.42, 1.95, z], 'white', both)
        g.path(frame(x - 0.42, 1.05, x + 0.42, 1.95, z + 0.02), { closed: true, w: 2.4, rank: 0, dbl: 0.5 })
        if (n === '9½') {
          g.text('9', x - 0.1, 1.24, z + 0.04, 0.5, { w: 4, rank: 0 })
          g.text('1/2', x + 0.22, 1.5, z + 0.04, 0.17, { w: 2.2, rank: 0 })
        } else g.text(n, x, 1.24, z + 0.04, 0.5, { w: 4.4, rank: 0 })
        g.line([x, 1.05, z], [x, 0.6, z], { w: 2.6, rank: 0 })
      }),
      'card',
      { p: { t0, h: 1.25 }, trigger: i ? { ...trigger } : { ...trigger, sound: 'cheer', pop: 'GIURIA: 10, 9½, 3', score: 50 }, range: 110 }
    )
  )
}
