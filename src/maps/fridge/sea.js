// A pirate ship in a puddle. It is far too big for it. There is also a shark.
import { PUDDLE } from './land.js'
import { M } from './road.js'
import { by } from './start.js'
import { dir } from './friends.js'
import { BLACK, BLUE, BROWN, DANCE, glad, GREEN, limb, ORANGE, pipe, RED, SHIVER, SWIM, wax, write } from './hand.js'

export function sea(w) {
  const g = w.s,
    r = w.r,
    Q = PUDDLE,
    yaw = 1.05,
    ids = [],
    part = (fn, k = {}, o = {}) =>
      ids.push(
        g.object({ kind: 'wood', moving: true, solid: false, detail: 0, name: 'arrr', shard: 3, ...o }, () =>
          wax(g, BROWN, fn, { w: 2.8, ...k })
        )
      )
  g.at(Q.x, Q.y - 0.6, Q.z, yaw, () => {
    const hull = (u, v) => {
      const z = (u - 0.5) * 23,
        k = Math.sin(Math.min(1, u * 1.5 + 0.22) * 1.57) * (u > 0.72 ? 1 - ((u - 0.72) / 0.28) ** 2 * 0.95 : 1),
        y = v * 5.6 + Math.abs(u - 0.45) ** 2 * 11 * v
      return [(1.6 + 2.7 * Math.sqrt(v)) * k, y, z + (u > 0.5 ? v * 2.6 * (u - 0.5) * 2 : 0)]
    }
    part(() => {
      for (const q of [1, -1])
        g.sheet(
          (u, v) => {
            const p = hull(q > 0 ? u : 1 - u, v)
            return [p[0] * q, p[1], p[2]]
          },
          14,
          4,
          'tan',
          { lu: [], lv: [0.34, 0.68, 1], both: true, pen: { w: 2.8, rank: 0 } }
        )
      g.sheet(
        (u, v) => {
          const p = hull(u, 0.86)
          return [p[0] * (v * 2 - 1), p[1], p[2]]
        },
        12,
        2,
        'sponge',
        { lu: [], lv: [], both: true }
      )
      const s = hull(0, 1),
        b = hull(0, 0)
      g.quad([-s[0], s[1], s[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]], [s[0], s[1], s[2]], 'tan', { both: true })
      for (const q of [1, -1])
        for (let i = 0; i < 4; i++) {
          const p = hull(0.22 + i * 0.15, 0.72),
            a = q * (p[0] + 0.12)
          g.path(
            Array.from({ length: 9 }, (_, j) => [a, p[1] + Math.cos(j * 0.8) * 0.65, p[2] + Math.sin(j * 0.8) * 0.65]),
            { w: 2.6, kind: BLACK }
          )
        }
    })
    part(() => {
      for (const [z, h, wd] of [
        [-3.5, 21, 9.5],
        [5, 17.5, 7.6]
      ]) {
        pipe(
          g,
          [
            [0, 4, z],
            [0.2, h, z]
          ],
          [0.42, 0.26],
          'tan',
          { seg: 6 }
        )
        for (const [y0, y1, k] of [
          [h * 0.36, h * 0.62, 1],
          [h * 0.66, h * 0.88, 0.72]
        ]) {
          g.sheet(
            (u, v) => {
              const x = (u - 0.5) * wd * k * (1 - v * 0.12)
              return [x, y0 + (y1 - y0) * v, z + 0.5 + Math.sin(u * 3.14) * Math.sin(v * 3.14) * 2 + 0.3]
            },
            7,
            4,
            'white',
            { lu: [0, 1], lv: [0, 1], both: true, pen: { w: 2.6, rank: 0 } }
          )
          pipe(
            g,
            [
              [-wd * k * 0.52, y1, z + 0.4],
              [wd * k * 0.52, y1, z + 0.4]
            ],
            0.18,
            'tan',
            { seg: 5 }
          )
        }
      }
      g.lathe(
        [
          [0.9, 13.2],
          [1.3, 14.8],
          [1.25, 14.9]
        ],
        'tan',
        { x: 0, z: -3.5, seg: 9, rings: [0, 1] }
      )
    })
    // skull and crossbones, but it is pleased to see you
    part(
      () => {
        const c = [0, 10.4, -0.4],
          z = 0.25
        g.blob(c[0], c[1] + 0.4, c[2] + z, 1.7, 1.5, 0.3, 'white', { seg: 11, rough: 0.05 })
        for (const q of [-1, 1]) {
          g.blob(q * 0.62, c[1] + 0.6, c[2] + z + 0.3, 0.36, 0.42, 0.14, 'black', { seg: 7 })
          g.line([-1.9 * q, c[1] - 1.7, c[2] + z + 0.2], [1.9 * q, c[1] - 0.4, c[2] + z + 0.2], { w: 4.6 })
        }
        g.path(
          [
            [-0.75, c[1] - 0.1, c[2] + z + 0.32],
            [0, c[1] - 0.5, c[2] + z + 0.36],
            [0.8, c[1] - 0.05, c[2] + z + 0.32]
          ],
          { w: 3, kind: RED }
        )
      },
      { kind: BLACK }
    )
    part(
      () => {
        g.sheet((u, v) => [0.2, 21 + v * 2.2 - u * 0.3, -3.5 - u * 4.6], 5, 1, 'black', {
          both: true,
          lu: [0, 1],
          lv: [0, 1],
          pen: { w: 2.4 }
        })
      },
      { jig: SHIVER, w: 2.4 }
    )
    part(() => {
      pipe(
        g,
        [
          [0, 8.4, 11],
          [0, 11.6, 17.5]
        ],
        [0.36, 0.2],
        'tan',
        { seg: 6 }
      )
      g.path(
        [
          [0, 11.6, 17.4],
          [0.1, 13, 8],
          [0, 17, 5]
        ],
        { w: 2 }
      )
      g.path(
        [
          [0, 17, 5],
          [0, 16.6, 0],
          [0, 20.5, -3.5]
        ],
        { w: 2 }
      )
    })
    g.at(-3.1, 6.6, 1, -Math.PI / 2, () =>
      part(
        () => {
          pipe(
            g,
            [
              [0, 0, -1.6],
              [0, 0.55, 2]
            ],
            [0.85, 0.62],
            'dark',
            { seg: 8 }
          )
          for (const q of [-1, 1]) g.blob(q * 0.85, -0.5, -0.4, 0.2, 0.75, 0.75, 'tan', { seg: 8 })
        },
        { kind: BLACK }
      )
    )
    const mouth = g.xf([-5.6, 7.3, 1]),
      out = dir(g, [-1, 0, 0]),
      t = { x: mouth[0] + out[0] * 17, z: mouth[2] + out[2] * 17, r: 15, speed: 4, again: 7, any: false }
    w.mover(ids, 'ship', { pivot: g.xf([0, 1.5, 0]), p: { a: dir(g, [0, 0, 1]), b: dir(g, [1, 0, 0]) }, range: 420 })
    g.at(-5.4, 7.2, 1, 0, () =>
      w.mover(
        g.object({ kind: 'fruit', moving: true, solid: false, detail: 0, name: 'orange' }, () =>
          wax(g, RED, () => {
            g.blob(0, 0, 0, 0.95, 0.95, 0.95, 'orange', { seg: 9, rough: 0.05 })
            g.path(
              [
                [-0.4, 0.1, 0.9],
                [0, -0.25, 0.97],
                [0.4, 0.1, 0.9]
              ],
              { w: 2.4, kind: BLACK }
            )
          })
        ),
        'shot',
        { pivot: mouth, trigger: { ...t, sound: 'thud', pop: 'BOOM', score: 40 }, p: { d: out }, range: 200 }
      )
    )
  })
  // ---- the shark goes round and round it, looking for the rest of the sea
  g.at(Q.x, Q.y, Q.z, 0, () => {
    for (const a of [0, 2.6])
      g.at(0, 0, 0, a, () =>
        g.object({ kind: 'cloth', solid: false, hp: 1e9 }, () =>
          wax(
            g,
            BLUE,
            () => {
              const R = 11.2
              g.face(
                [
                  [R, -0.2, 1.5],
                  [R, -0.2, -1.4],
                  [R + 0.2, 2.5, 1.2]
                ],
                'grey',
                { both: true }
              )
              g.path([
                [R, -0.2, -1.4],
                [R + 0.1, 1.4, -0.3],
                [R + 0.2, 2.5, 1.2],
                [R, 1, 1.05],
                [R, -0.2, 1.5]
              ])
              g.face(
                [
                  [R, -0.2, 4.6],
                  [R, -0.2, 3.7],
                  [R + 0.1, 1.3, 4.9]
                ],
                'grey',
                { both: true }
              )
            },
            { jig: SWIM, w: 2.4 }
          )
        )
      )
  })
  // ---- seaside
  const land = (a, k, fn, turn = 0) => {
    const x = Q.x + Math.sin(a) * k,
      z = Q.z + Math.cos(a) * k
    g.at(x, w.ground(x, z), z, a + turn, () => fn(g))
  }
  land(2.35, Q.r + 2.6, () => palm(g, r, 9))
  land(-2.2, Q.r + 2.4, () => palm(g, r, 7.5))
  land(-0.35, Q.r + 3.4, () => castle(g))
  land(0.4, Q.r + 3.6, () =>
    g.object({ kind: 'wood', hp: 3, drag: 0.02, name: 'splash' }, () =>
      wax(g, BROWN, () => {
        pipe(
          g,
          [
            [0, 0, 0],
            [0.1, 2.6, 0]
          ],
          0.15,
          'tan',
          { seg: 5 }
        )
        g.box(0, 2.2, 0.1, 5, 2, 0.2, 'white')
        write(g, 'THE SEA', 0, 2.65, 0.3, 1.05, { crayons: BLUE, w: 2.8 })
      })
    )
  )
  for (const [s, k, gap, c] of [
    [M.tip + 6, 1, 6, 'red'],
    [M.tip + 20, 1, 9, 'yellow'],
    [M.tip + 36, 1, 6.5, 'sky']
  ])
    by(w, s, k, gap, 0.8, () => brolly(g, r, c))
}
export function palm(g, r, h) {
  g.object({ kind: 'foliage', hp: 5, drag: 0.03, solid: { w: 1, d: 1, h: 5 }, name: glad(r) }, () => {
    wax(
      g,
      BROWN,
      () => {
        limb(
          g,
          [
            [0, 0, 0],
            [0.9, h * 0.4, 0],
            [0.6, h * 0.75, 0],
            [-0.6, h, 0]
          ],
          null,
          [0.55, 0.45, 0.4, 0.35],
          'tan'
        )
        for (let i = 1; i < 7; i++)
          g.path(
            [
              [-0.4 + 0.7 * Math.sin(i * 0.5), (h * i) / 8, 0.42],
              [0.2 + 0.7 * Math.sin(i * 0.5), (h * i) / 8 - 0.15, 0.5],
              [0.7 + 0.7 * Math.sin(i * 0.5), (h * i) / 8, 0.42]
            ],
            { w: 1.8 }
          )
      },
      { jig: 3 }
    )
    wax(
      g,
      GREEN,
      () => {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * 6.283
          g.sheet(
            (u, v) => [
              -0.6 + Math.sin(a) * u * 4 + Math.cos(a) * (v - 0.5) * Math.sin(u * 3.0 + 0.1) * 1.7,
              h + 0.3 + 1.5 * Math.sin(u * 2.7) - u * u * 1.6,
              Math.cos(a) * u * 4 - Math.sin(a) * (v - 0.5) * Math.sin(u * 3.0 + 0.1) * 1.7
            ],
            5,
            1,
            'leaf',
            { lu: [], lv: [0, 1], both: true, pen: { w: 2.2 } }
          )
        }
      },
      { jig: 3 }
    )
  })
}
function castle(g) {
  g.object({ kind: 'stone', hp: 1, drag: 0.01, name: 'my castle' }, () =>
    wax(
      g,
      ORANGE,
      () => {
        for (const [x, z, a, h] of [
          [-1.4, 0, 0.8, 1.7],
          [1.3, 0.1, 0.8, 1.5],
          [0, -0.2, 1, 2.3]
        ]) {
          g.lathe(
            [
              [a, 0],
              [a * 0.85, h],
              [a * 1.0, h + 0.02],
              [a * 1, h + 0.4],
              [0, h + 0.42]
            ],
            'sand',
            { x, z, seg: 8, rings: [1, 3] }
          )
        }
        g.path(
          [
            [0, 2.7, -0.2],
            [0, 4, -0.2]
          ],
          { w: 2.2, kind: BROWN }
        )
        g.face(
          [
            [0, 4, -0.2],
            [0, 3.3, -0.2],
            [1, 3.6, -0.2]
          ],
          'red',
          { both: true }
        )
      },
      { w: 2.2 }
    )
  )
}
function brolly(g, r, c) {
  g.object({ kind: 'cloth', hp: 2, drag: 0.01, name: glad(r), solid: { w: 2, d: 2, h: 3 } }, () =>
    wax(
      g,
      RED,
      () => {
        pipe(
          g,
          [
            [0, 0, 0],
            [0.3, 3.6, 0]
          ],
          0.1,
          'white',
          { seg: 5 }
        )
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.283,
            b = ((i + 1) / 8) * 6.283
          g.face(
            [
              [0.3 + Math.sin(a) * 2.5, 3, Math.cos(a) * 2.5],
              [0.3 + Math.sin(b) * 2.5, 3, Math.cos(b) * 2.5],
              [0.3, 4.3, 0]
            ],
            i % 2 ? c : 'white',
            { both: true, shard: 4 }
          )
          g.path(
            [
              [0.3, 4.3, 0],
              [0.3 + Math.sin(a) * 2.5, 3, Math.cos(a) * 2.5],
              [0.3 + Math.sin(b) * 2.5, 3, Math.cos(b) * 2.5]
            ],
            { w: 2 }
          )
        }
      },
      { jig: DANCE }
    )
  )
}
export { brolly }
