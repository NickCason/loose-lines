// Inside the heart, and in the notch at the top of it: the rocket, the cat, and something written in flowers that can only be read from above.
import { layout } from '../../kit/letters.js'
import { M } from './road.js'
import { by } from './start.js'
import { cat, dir } from './friends.js'
import { BEND, BLUE, BROWN, curl, face, glad, GREEN, loop, ORANGE, pipe, PURPLE, RED, wax, write, zig } from './hand.js'

/** Flower beds in the shape of letters. u v: middle of the line of text on the wall, size: height of a letter. */
function beds(w, text, u, v, size, colors) {
  const g = w.s,
    r = w.r,
    { width } = layout(text, { slant: 0, track: 1.5 })
  let x = u - (width * size) / 2,
    k = 0
  for (const ch of text) {
    const q = layout(ch, { slant: 0 }),
      [c, wx] = colors[k++ % colors.length]
    for (const s of q.strokes) {
      const P = s.map(([a, b]) => {
          const X = -(x + a * size),
            Z = v + (b - 0.5) * size
          return [X, w.ground(X, Z) - 0.1, Z]
        }),
        cut = []
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1],
          b = P[i],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 7))
        for (let j = 0; j < n; j++) cut.push([a.map((e, z) => e + ((b[z] - e) * j) / n), a.map((e, z) => e + ((b[z] - e) * (j + 1)) / n)])
      }
      for (const [a, b] of cut) {
        const m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2],
          l = Math.hypot(b[0] - a[0], b[2] - a[2]),
          yaw = Math.atan2(b[0] - a[0], b[2] - a[2]),
          y = w.ground(m[0], m[2])
        g.at(m[0], y, m[2], yaw, () =>
          g.object({ kind: 'foliage', hp: 2, drag: 0.015, solid: { w: 5, d: l, h: 1.4 }, name: glad(r), shard: 3.4 }, () =>
            wax(g, wx, () => {
              const h = 1.4,
                W = 2.8,
                L = l / 2 + 1.6
              g.quad([-W, 0, L], [-W * 0.8, h, L], [-W * 0.8, h, -L], [-W, 0, -L], c, { tone: 0.1 })
              g.quad([W * 0.8, h, L], [W, 0, L], [W, 0, -L], [W * 0.8, h, -L], c, { tone: 0.05 })
              g.quad([-W * 0.8, h, L], [W * 0.8, h, L], [W * 0.8, h, -L], [-W * 0.8, h, -L], c)
              for (const q of [-1, 1])
                g.path(
                  [
                    [q * W, 0.1, L],
                    [q * W, 0.15, 0],
                    [q * W, 0.1, -L]
                  ],
                  { w: 2.8, rank: 0, over: 0 }
                )
              for (let i = 0; i < Math.round(l / 1.2); i++) {
                const z = (r() - 0.5) * l,
                  X = (r() - 0.5) * W * 1.4
                g.at({ x: X, y: h + 0.05, z, pitch: -Math.PI / 2 }, () => curl(g, 0, 0, 0, 0.7, 1.8, { w: 2, rank: 2 }))
              }
            })
          )
        )
      }
    }
    x += (q.width + 0.28) * size
  }
}
export function middle(w) {
  const g = w.s,
    r = w.r
  beds(w, 'FOR', 4, 4, 31, [
    ['red', RED],
    ['yellow', ORANGE],
    ['pink', PURPLE]
  ])
  beds(w, 'YOU', 5, -42, 31, [
    ['orange', RED],
    ['pink', PURPLE],
    ['red', RED]
  ])
  {
    const p = w.road.at(M.jump1 + 34, 0, {})
    w.stand(-7, 124, -Math.PI / 2, () => cat(w, g, 36, { x: p.x, z: p.z }))
  }
  rocket(w, -38, 47)
  // who comes to watch, where it is slowest
  for (let i = 0; i < 9; i++)
    by(w, M.cleft + 3 + i * 4.1, -1, 2.2, Math.PI / 2, () =>
      g.object({ kind: 'wood', hp: 3, drag: 0.02, name: glad(r), solid: { w: 3.8, d: 0.4, h: 1.5 } }, () =>
        wax(
          g,
          BROWN,
          () => {
            for (const x of [-1.5, -0.5, 0.5, 1.5]) g.box(x, 0, 0, 0.62, 1.7, 0.2, i % 2 ? 'white' : 'yellow', { shard: 9 })
            for (const y of [0.5, 1.2]) g.box(0, y, 0.12, 3.9, 0.26, 0.14, 'white', { shard: 9 })
          },
          { w: 2 }
        )
      )
    )
}
/** It goes to the moon and it is back in time for tea. */
function rocket(w, x, z) {
  const g = w.s,
    p = w.road.at(M.cleft + 14, 0, {}),
    t = { x: p.x, z: p.z, r: 24, speed: 3, again: 17, sound: 'rocket', pop: '3 2 1', score: 50 }
  w.stand(x, z, 0.75, () => {
    g.object({ kind: 'metal', hp: 9, drag: 0.1, name: 'countdown', solid: { w: 4, d: 4, x: -6.2, z: 0, h: 14 } }, () =>
      wax(g, BROWN, () => {
        for (const a of [-7.4, -5])
          pipe(
            g,
            [
              [a, 0, 0],
              [a, 17, 0]
            ],
            0.25,
            'tan',
            { seg: 5 }
          )
        for (let i = 0; i < 8; i++) {
          g.line([-7.4, 1 + i * 2, 0.3], [-5, 3 + i * 2, 0.3], { w: 2.6 })
          g.line([-7.4, 3 + i * 2, 0.3], [-5, 3 + i * 2, 0.3], { w: 2.2 })
        }
        g.box(-6.2, 17, 0, 4, 0.4, 3, 'tan')
        g.box(-6.2, 17.6, 0.2, 9, 2.6, 0.3, 'white')
        write(g, 'TO THE MOON', -6.2, 18.3, 0.5, 1.1, { crayons: [BLUE, RED], w: 2.6 })
      })
    )
    const b = g.object({ kind: 'metal', moving: true, solid: false, detail: 0, name: 'rocket' }, () => {
      wax(
        g,
        RED,
        () => {
          g.lathe(
            [
              [2.1, 1.6],
              [2.7, 5],
              [2.6, 10],
              [1.7, 14.4],
              [0, 18]
            ],
            'white',
            { seg: 12, rings: [1, 3] }
          )
          g.lathe(
            [
              [2.62, 10],
              [2.72, 11.2],
              [1.74, 14.5],
              [0, 18.3]
            ],
            'red',
            { seg: 12, rings: [0] }
          )
          for (let i = 0; i < 3; i++) {
            const a = i * 2.094 + 0.52,
              s = Math.sin(a),
              c = Math.cos(a)
            g.face(
              [
                [s * 2, 6, c * 2],
                [s * 5.2, 1.4, c * 5.2],
                [s * 4.8, -0.2, c * 4.8],
                [s * 1.9, 2, c * 1.9]
              ],
              'blue',
              { both: true }
            )
            g.path(
              [
                [s * 2, 6, c * 2],
                [s * 5.2, 1.4, c * 5.2],
                [s * 4.8, -0.2, c * 4.8],
                [s * 1.9, 2, c * 1.9]
              ],
              { w: 2.8, kind: BLUE }
            )
          }
        },
        { w: 2.8 }
      )
      wax(g, BLUE, () => {
        loop(g, 0, 8.2, 2.75, 1.55, 1.55, { w: 3.4 })
        const c = [0, 8.2, 2.2],
          R = [1.35, 1.35, 0.7]
        g.blob(...c, ...R, 'skin', { seg: 10, rough: 0.04 })
        face(g, c, R, 0.32, { gap: 0.48, up: 0.3, mouth: 0.6, grin: 0.45, down: -0.25 })
        write(g, 'ME', 0, 4.1, 2.8, 1.5, { crayons: [PURPLE], w: 3 })
      })
    })
    const f = g.object({ kind: 'cloth', moving: true, solid: false, detail: 0 }, () =>
      wax(g, ORANGE, () => {
        g.lathe(
          [
            [0, -8],
            [1.3, -4.4],
            [1.9, -0.4],
            [1.6, 1.6]
          ],
          'orange',
          { seg: 9, lines: false }
        )
        g.lathe(
          [
            [0, -5.4],
            [0.8, -2.8],
            [1.1, 0],
            [1, 1.5]
          ],
          'yellow',
          { seg: 8, lines: false, z: 0.7 }
        )
        zig(g, [-1.6, -5.4, 1.4], [1.6, -5.4, 1.4], 3, 2, { kind: RED, w: 3 })
      })
    )
    w.mover(b, 'rocket', { pivot: g.xf([0, 0, 0]), trigger: t, range: 420, p: { n: dir(g, [0, 0, 1]) } })
    w.mover(f, 'rocket', {
      pivot: g.xf([0, 0, 0]),
      trigger: { ...t, sound: null, pop: null, score: 0 },
      range: 420,
      p: { n: dir(g, [0, 0, 1]), f: 1 }
    })
  })
}
/** Ice cream grows on trees. It should. */
export function icecream(g, r, h, i) {
  g.object(
    {
      kind: 'cloth',
      hp: 4,
      drag: 0.03,
      name: r.pick(['yum', 'brain freeze', 'one more', 'sticky']),
      solid: { w: 2, d: 2, h: h * 0.6 },
      shard: 2.4
    },
    () => {
      wax(
        g,
        BROWN,
        () => {
          g.lathe(
            [
              [0, 0],
              [h * 0.15, h * 0.55],
              [h * 0.155, h * 0.56]
            ],
            'tan',
            { seg: 10, rings: [1] }
          )
          for (let k = 0; k < 4; k++)
            for (const q of [-1, 1])
              g.path(
                [
                  [q * h * 0.02 * (k + 1), h * 0.12 * (k + 1), h * 0.034 * (k + 1)],
                  [-q * h * 0.02 * (k + 1.6), h * 0.12 * (k + 1.6), h * 0.034 * (k + 1.7)]
                ],
                { w: 2 }
              )
        },
        { jig: BEND, w: 2.4 }
      )
      const C = ['pink', 'mint', 'yellow', 'lilac', 'white', 'sky'],
        K = [RED, GREEN, ORANGE, PURPLE, BLUE, BLUE]
      for (let k = 0; k < 3; k++) {
        const j = (i * 2 + k) % 6
        wax(
          g,
          K[j],
          () =>
            g.blob((k % 2 ? 1 : -1) * h * 0.02, h * (0.62 + k * 0.15), 0, h * (0.19 - k * 0.025), h * 0.13, h * (0.18 - k * 0.025), C[j], {
              rough: 0.1,
              seg: 11
            }),
          { jig: BEND, w: 2.4 }
        )
      }
      wax(
        g,
        RED,
        () => {
          g.blob(0, h * 1.06, 0, h * 0.05, h * 0.05, h * 0.05, 'red', { seg: 7 })
          g.path(
            [
              [0, h * 1.1, 0],
              [h * 0.03, h * 1.17, 0]
            ],
            { w: 2, kind: GREEN }
          )
        },
        { jig: BEND }
      )
    }
  )
}
export { beds }
