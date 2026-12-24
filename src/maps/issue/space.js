// Panel 5. Outer space, for ninety metres. Nobody had time to draw the floor, so there is a strip of paper to drive on.
import { TAU } from '../../core/math.js'
import { STUFF } from '../../ink/dots.js'
import { balloon, black, caption, disc, flat, mv, ONE, shape, star } from './brush.js'
import { cape } from './folk.js'
import { paint } from './frames.js'
import { mix, CYAN, NAVY, ORANGE, RED, STEEL, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
const PINK = mix(0, 2, 0)
/** The strip: its two edges are thick enough to see. */
function strip(w) {
  const g = w.s,
    q = {}
  for (let s = M.fold2 + 1; s < M.gap5 + 11; s += 9) {
    const P = (a, d, y) => {
        w.road.at(a, d, q)
        return [q.x, q.y + y, q.z]
      },
      e = Math.min(s + 9, M.gap5 + 11)
    for (const k of [-1, 1]) {
      const d = k * (w.road.at(s, 0, q).w / 2 + 0.15),
        A = P(s, d, -1.1),
        B = P(e, d, -1.1),
        C = P(e, d, 0.02),
        D = P(s, d, 0.02)
      g.quad(...(k > 0 ? [B, A, D, C] : [A, B, C, D]), WHITE, { shard: 9, both: true })
      g.line(D, C, { w: 3, rank: 0, over: 0 })
      g.line(A, B, { w: 3, rank: 0, over: 0 })
    }
    g.quad(P(s, -8, -1.1), P(s, 8, -1.1), P(e, 8, -1.1), P(e, -8, -1.1), WHITE, { shard: 9, both: true })
  }
}
export function space(w) {
  const g = w.s,
    r = w.r.fork('space'),
    here = (u, v, y, yaw, fn) => ((p) => g.at(p[0], y, p[1], yaw, fn))(at(u, v))
  strip(w)
  // the stars on its walls, for the neighbours
  for (const side of ['left', 'top', 'bottom'])
    paint(w, 'space', side, (_, L, free) => {
      for (let i = 0; i < 40; i++) {
        const x = r.range(-L, L),
          y = r.range(1, 48),
          k = r.range(0.2, 0.75)
        if (y > 28 || free(x - 1, x + 1))
          shape(
            g,
            star(4, k, 0.24).map(([a, b]) => [x + a, y + b]),
            0,
            WHITE,
            { lines: false }
          )
      }
    })
  // a planet with a ring, to let
  here(-74, -58, 17, 0.4, () => {
    const id = mv(
        g,
        'stone',
        'PLANET',
        () => {
          g.blob(0, 0, 0, 10, 10, 10, ORANGE, { seg: 30, rough: 0 })
          for (const [y, h, c] of [
            [3.6, 1.6, RED],
            [-1.4, 1.1, YEL],
            [-4.6, 1.5, RED]
          ]) {
            const f = (yy) => Math.sqrt(Math.max(0, 100.8 - yy * yy))
            g.lathe(
              [
                [f(y), y],
                [f(y + h / 2), y + h / 2],
                [f(y + h), y + h]
              ],
              c,
              { seg: 30, rings: [], lines: true }
            )
          }
        },
        { hp: Infinity }
      ),
      ring = mv(
        g,
        'stone',
        'RING',
        () =>
          g.at({ x: 0, y: 0, z: 0, roll: 0.34, pitch: 0.2 }, () => {
            g.sheet((u, v) => [Math.sin(u * TAU) * (12.6 + v * 5.2), 0, Math.cos(u * TAU) * (12.6 + v * 5.2)], 34, 1, CYAN, {
              both: true,
              lu: [],
              lv: [0, 1],
              pen: { w: 3, rank: 0 }
            })
            g.circle([0, 0.02, 0], 15.4, { seg: 30, w: 2.4, rank: 0, over: 0 })
          }),
        { hp: Infinity }
      ),
      c = g.xf([0, 0, 0])
    w.mover([id], 'turn', { pivot: c, p: { v: 0.09 }, range: 400 })
    w.mover([ring], 'tilt', { pivot: c, p: { v: 0.3, a: 0.07 }, range: 400 })
  })
  // a moon, with somebody's washing on it
  here(-62, -121, -1, 0, () => {
    {
      g.blob(0, 0, 0, 13, 13, 13, YEL, { seg: 26, rough: 0.01 })
      for (const [a, b, k] of [
        [0.2, 0.7, 2.6],
        [1.1, 1.0, 1.8],
        [-0.7, 1.1, 2.1],
        [0.5, 1.35, 1.5],
        [-0.2, 0.35, 1.7],
        [2.2, 0.8, 2.2],
        [-1.6, 0.8, 1.9]
      ])
        g.at(
          {
            x: Math.sin(b) * Math.sin(a) * 12.7,
            y: Math.cos(b) * 12.7,
            z: Math.sin(b) * Math.cos(a) * 12.7,
            yaw: a,
            pitch: b - Math.PI / 2
          },
          () => {
            black(g, () =>
              g.face(
                disc(0, 0, k, 16).map(([x, y]) => [x, y, 0.42]),
                0,
                ONE
              )
            )
            g.face(
              disc(k * 0.16, -k * 0.16, k * 0.82, 16).map(([x, y]) => [x, y, 0.5]),
              ORANGE,
              ONE
            )
          }
        )
    }
    {
      g.at({ x: 1.5, y: 12.6, z: 2.4, roll: -0.08 }, () => {
        for (const q of [-1.6, 1.6]) g.line([q, 0, 0], [q, 2.4, 0], { w: 4, rank: 0 })
        g.at(0, 1.8, 0.1, 0, () => caption(g, ['FOR SALE', 'NICE VIEWS'], 0.86, { color: WHITE }))
      })
      g.at({ x: -5, y: 11.6, z: 3 }, () => {
        g.line([0, 0, 0], [0, 4.6, 0], { w: 3.4, rank: 0 })
        g.line([4, 0.6, 0], [4, 5, 0], { w: 3.4, rank: 0 })
      })
    }
  })
  // a flying saucer that came for the cow, and the cow
  here(-34, -62, 21, 0, () => {
    const id = mv(
        g,
        'metal',
        'VISITORS',
        () => {
          g.material(STUFF.chrome, () =>
            g.lathe(
              [
                [0.4, -1],
                [3.4, -0.7],
                [5.6, 0],
                [3.6, 0.8],
                [2.2, 1.1]
              ],
              STEEL,
              { seg: 24, rings: [2, 4], pen: { w: 2.6, rank: 0 } }
            )
          )
          g.material('lamp', () =>
            g.lathe(
              [
                [2.2, 1.05],
                [2, 2.1],
                [1.2, 2.9],
                [0, 3.1]
              ],
              mix(1, 0, 1),
              { seg: 16, rings: [0], pen: { w: 2.4, rank: 0 } }
            )
          )
          black(g, () => {
            for (let i = 0; i < 9; i++)
              g.at(Math.sin((i / 9) * TAU) * 4.6, 0.36, Math.cos((i / 9) * TAU) * 4.6, 0, () =>
                g.blob(0, 0, 0, 0.36, 0.3, 0.36, 0, { seg: 7, rough: 0 })
              )
          })
          flat(g, () => {
            const n = 10
            for (let i = 0; i < n; i += 2) {
              const a = (i / n) * TAU,
                b = ((i + 1) / n) * TAU
              g.quad(
                [Math.sin(a) * 4.4, -13, Math.cos(a) * 4.4],
                [Math.sin(b) * 4.4, -13, Math.cos(b) * 4.4],
                [Math.sin(b) * 1.8, -0.9, Math.cos(b) * 1.8],
                [Math.sin(a) * 1.8, -0.9, Math.cos(a) * 1.8],
                YEL,
                { shard: 5, both: true }
              )
            }
          })
        },
        { hp: Infinity }
      ),
      cow = mv(
        g,
        'cloth',
        'COW',
        () => {
          g.blob(0, -9, 0, 2, 1.2, 1.1, WHITE, { seg: 12, rough: 0.04 })
          g.blob(2.3, -8.3, 0, 0.8, 0.7, 0.62, WHITE, { seg: 9, rough: 0.03 })
          g.blob(2.95, -8.5, 0, 0.4, 0.42, 0.5, PINK, { seg: 8, rough: 0.02 })
          for (const [x, z] of [
            [-1.2, 0.6],
            [1.1, 0.6],
            [-1.2, -0.6],
            [1.1, -0.6]
          ])
            g.tube(
              [
                [x, -9.6, z],
                [x * 1.25, -11, z * 1.2]
              ],
              [0.26, 0.2],
              WHITE,
              { seg: 6, lines: 0 }
            )
          black(g, () => {
            for (const [x, y, z, k] of [
              [-0.8, -8.6, 0.9, 0.62],
              [0.7, -9.2, 1, 0.5],
              [0.2, -8, 0.4, 0.5],
              [2.35, -8, 0.5, 0.24]
            ])
              g.blob(x, y, z, k, k * 0.8, 0.22, 0, { seg: 8, rough: 0.25 })
            for (const z of [-0.3, 0.3]) g.blob(2.75, -8.05, z * 1.4, 0.09, 0.13, 0.08, 0, { seg: 6 })
          })
          for (const q of [-1, 1]) g.line([2.1, -7.7, q * 0.3], [2.2, -7.1, q * 0.55], { w: 4, rank: 0 })
          g.path(
            [
              [-2, -8.8, 0],
              [-2.8, -9.2, 0.2],
              [-2.9, -10, 0.1]
            ],
            { w: 3, rank: 0 }
          )
        },
        { hp: Infinity }
      ),
      c = g.xf([0, 0, 0])
    w.mover(id, 'float', { pivot: c, p: { a: 1.1, k: 1.2, v: 0.7 }, range: 300 })
    w.mover(cow, 'beam', { pivot: g.xf([0, -9, 0]), p: { a: 1.1, k: 1.2, v: 0.7 }, range: 300 })
  })
  // a hero up here for the quiet. His cape flutters all the same: he pays extra for that
  here(-88, -112, 12, 0.9, () => {
    const id = mv(
        g,
        'cloth',
        'MR. TUESDAY',
        () =>
          g.at({ x: 0, y: 0, z: 0, scale: 3.4, pitch: 0.5 }, () => {
            for (const q of [-1, 1]) {
              g.tube(
                [
                  [q * 0.1, 0.92, 0],
                  [q * 0.14, 0.5, -0.06],
                  [q * 0.12, 0.06, -0.2]
                ],
                [0.09, 0.075, 0.06],
                CYAN,
                { seg: 7, lines: 0 }
              )
              g.blob(q * 0.12, 0.02, -0.16, 0.07, 0.06, 0.14, RED, { seg: 7 })
              g.tube(
                [
                  [q * 0.22, 1.38, 0],
                  [q * 0.42, 1.2, 0.06],
                  [q * 0.3, 1.02, 0.2]
                ],
                [0.07, 0.06, 0.05],
                CYAN,
                { seg: 7, lines: 0 }
              )
            }
            g.lathe(
              [
                [0.17, 0.9],
                [0.2, 1.15],
                [0.26, 1.38],
                [0.08, 1.47]
              ],
              CYAN,
              { seg: 11, rings: [], pen: { w: 2 } }
            )
            g.blob(0, 1.62, 0, 0.12, 0.15, 0.13, mix(0, 1, 1), { seg: 10 })
            g.blob(0, 1.72, -0.03, 0.12, 0.09, 0.12, NAVY, { seg: 9 })
            black(g, () => g.box(0, 1.59, 0.09, 0.22, 0.06, 0.08, 0, { shard: 9, lines: false }))
            g.lathe(
              [
                [0.27, 1.42],
                [0.3, 1.6],
                [0.24, 1.8],
                [0, 1.9]
              ],
              WHITE,
              { seg: 14, rings: [0], lines: true }
            )
            cape(g, RED, { out: 1.1 })
          }),
        { hp: Infinity }
      ),
      c = g.xf([0, 3, 0])
    w.mover(id, 'float', { pivot: c, p: { a: 0.3, k: 1.4, v: 0.5, r: 0.25 }, range: 300 })
    // sound does not travel out here, so what he says does not arrive
    g.at(0, 8.2, 0, 0, () => {
      const b = mv(g, 'paper', 'SILENCE', () => balloon(g, ['   ', ' '], 1.5, { tail: [-1, -2.2] }), { hp: Infinity })
      w.mover(b, 'float', { pivot: c, p: { a: 0.3, k: 1.4, v: 0.5, r: 0.05 }, range: 300 })
    })
  })
  // a rocket that gave way to the right
  here(-22, -109, 4, 0, () => {
    const id = mv(
      g,
      'metal',
      'ROCKET',
      () =>
        g.at({ x: 0, y: 0, z: 0, roll: -0.9, pitch: 0.2 }, () => {
          g.lathe(
            [
              [1, -4],
              [1.9, -3],
              [2.3, 0],
              [1.9, 3.4],
              [0.9, 5.8],
              [0, 7]
            ],
            WHITE,
            { seg: 16, rings: [1], pen: { w: 2.6, rank: 0 } }
          )
          g.lathe(
            [
              [1.92, 3.36],
              [0.92, 5.8],
              [0, 7.05]
            ],
            RED,
            { seg: 16, rings: [0], pen: { w: 2.6, rank: 0 } }
          )
          for (let i = 0; i < 3; i++)
            g.at(0, 0, 0, (i / 3) * TAU, () =>
              g.extrude(
                [
                  [1.6, -1],
                  [3.9, -4.4],
                  [3.6, -5.4],
                  [1.4, -3.4]
                ],
                -0.14,
                0.14,
                RED,
                { shard: 9, pen: { w: 2.6, rank: 0 } }
              )
            )
          g.at(0, 1.2, 2.2, 0, () => {
            g.face(
              disc(0, 0, 0.8, 14).map(([x, y]) => [x, y, 0.06]),
              CYAN,
              ONE
            )
            g.circle([0, 0, 0.1], 0.82, { axis: 'z', seg: 14, w: 3, rank: 0 })
          })
          flat(g, () =>
            g.lathe(
              [
                [0, -9.5],
                [0.8, -7],
                [1.1, -4.1]
              ],
              YEL,
              { seg: 9, lines: false }
            )
          )
          flat(g, () =>
            g.lathe(
              [
                [0, -7.4],
                [0.5, -5.6],
                [0.7, -4.05]
              ],
              RED,
              { seg: 9, lines: false }
            )
          )
        }),
      { hp: Infinity }
    )
    w.mover(id, 'float', { pivot: g.xf([0, 0, 0]), p: { a: 2.4, k: 1, v: 0.9, r: 0.12 }, range: 300 })
  })
  // big stars, close enough to bump your head on
  for (let i = 0; i < 9; i++)
    here(-16 - i * 9.5, -88 + (i % 2 ? 1 : -1) * r.range(13, 22), r.range(5, 20), r() * 6, () => {
      const id = mv(
          g,
          'glass',
          'STAR',
          () => g.extrude(star(5, r.range(0.8, 1.7), 0.45, 0.3), -0.25, 0.25, YEL, { shard: 9, pen: { w: 2.6, rank: 0 } }),
          { hp: 3 }
        ),
        c = g.xf([0, 0, 0])
      w.mover(id, 'twirl', {
        pivot: c,
        p: { v: r.range(0.5, 1.4) * r.sign(), a: r() * 6 },
        hit: { r: 1.2, h: 2.4, hp: 2, kind: 'glass' },
        range: 200
      })
    })
}
