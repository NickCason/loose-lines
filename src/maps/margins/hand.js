// Halfway down the right-hand page the book is not finished. Somebody is still writing it.
import { TAU } from '../../core/math.js'
import { ball, cloth, GOLD, INK, LAID, path, pipe, PLAIN, puff, ribbon, ring, SAMITE, turnery, write } from './parts.js'
import { at, gather } from './place.js'
import { textura } from './script.js'
import { letter } from './words.js'
import { HAND } from './moves.js'
import { through } from './shapes.js'
import { M } from './road.js'

const pen = { w: 2.6, rank: 0, over: 0 },
  crease = { w: 1.8, rank: 1, over: 0 }

/** The motto is written one letter at a time; each stands up as soon as it is dry. Then the scribe thinks better of it, and begins again. */
export function motto(w) {
  const g = w.s,
    { text, k, u0, v0 } = HAND,
    t = textura(text)
  t.letters.forEach((l, i) => {
    if (!l.strokes.length) return
    const u = u0 + (l.x + l.w / 2) * k
    at(w, u, v0, u, v0 - 10, () => {
      const id = gather(g, { moving: true, solid: false, hp: 5, toss: false }, () =>
        letter(g, l, k, { thick: 0.7, name: 'LITTERA RECENS', color: i === 0 ? 'red' : null })
      )
      const o = g.xf([0, 0, 0]),
        a = g.xf([1, 0, 0])
      w.mover(id, 'written', {
        pivot: o,
        p: { i, n: [a[0] - o[0], 0, a[2] - o[2]] },
        hit: { at: [o[0], o[1] + 1, o[2]], r: 0.8, h: 3, hp: 3, kind: 'wood' },
        range: 230
      })
    })
  })
}

/** A right hand with a goose quill, about a hundred and fifty metres of it. In its own frame the nib is the origin, the arm goes off toward +Z, up is up, and the thumb is on the left (+X). */
export function scribe(w) {
  const g = w.s,
    { u0, v0, dir } = HAND,
    M0 = { moving: true, solid: false, hp: 1e9, detail: 0, kind: 'cloth', name: 'SCRIBA' },
    y0 = w.ground(-u0, v0) + 0.15,
    O = [-u0, y0, v0],
    yaw = Math.atan2(-dir[0], dir[1]),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    world = (x, y, z) => [O[0] + x * c + z * s, O[1] + y, O[2] + z * c - x * s]
  g.at({ x: O[0], y: O[1], z: O[2], yaw }, () => {
    // he is not in the book, so nobody has to paint him
    const part = (fn, o = {}) => g.object({ ...M0, ...o }, () => g.material(PLAIN, fn)),
      go = (ids, o = {}) =>
        w.mover(ids, 'writing', {
          pivot: O,
          always: true,
          p: { ...o.p },
          ...(o.hit ? { hit: o.hit } : {}),
          ...(o.beat ? { beat: o.beat } : {})
        }),
      F = (P, R, seg = 11) => {
        const L = through(P, 3),
          W = through(
            R.map((r) => [r]),
            3
          ).map((r) => r[0])
        pipe(g, L, W, 'skin', { seg })
        const e = L[L.length - 1],
          n = W.length - 1
        ball(g, e[0], e[1], e[2], W[n], W[n], W[n], 'skin', { seg })
      }
    // ---- the quill: cut nib, barrel, and a feather that was somebody's pride
    const Q = (t) => [3.5 * t - 7 * t * t, 90 * t, 52 * t + 26 * t * t],
      T = through(
        Array.from({ length: 9 }, (_, i) => Q(i / 8)),
        2
      )
    go(
      part(() => {
        const n = T.length - 1
        pipe(
          g,
          T,
          T.map((_, i) => (i < 1 ? 0.25 : 1.15 * (1 - 0.72 * (i / n)))),
          'white',
          { seg: 8, parts: 2 }
        )
        g.path(T, { w: 1.6, rank: 0, over: 0 })
        // ink in the tip
        g.material(INK, () => pipe(g, [Q(0), Q(0.03), Q(0.085)], [0.3, 0.8, 1.2], 'white', { seg: 7 }))
        // the vanes, grey goose with a barred edge
        for (const q of [-1, 1]) {
          const vane = (u, v) => {
            const t = 0.36 + 0.66 * v,
              p = Q(Math.min(1.02, t)),
              wd = (q > 0 ? 9.5 : 6.5) * Math.sin(Math.min(1, v * 1.5 + 0.12) * 1.57) * (1 - Math.max(0, v - 0.72) * 2.6) * u
            return [p[0] + q * wd * 0.82, p[1] - wd * 0.45 * (1 - u * 0.2), p[2] + wd * 0.34 - Math.sin(u * 2.4) * 1.1]
          }
          cloth(g, vane, 3, 14, 'white', { both: true, tone: 0.02, pen, lu: [1] })
          for (let i = 1; i < 26; i++) {
            const v = i / 26,
              a = vane(0.03, v),
              b = vane(1, Math.min(1, v + 0.05))
            g.path([a, vane(0.5, v + 0.02), b], { w: i % 5 ? 1.1 : 2.2, rank: i % 5 ? 2 : 1, over: 0 })
          }
          // cuts in the edge
          for (const v of [0.24, 0.47, 0.7]) g.path([vane(1, v), vane(0.55, v - 0.015), vane(1, v - 0.03)], { w: 2.4, rank: 0, over: 0 })
        }
      }),
      { p: { quill: 1 }, beat: { every: 1.55, at: 0.6, sound: 'quill', r: 120 } }
    )
    // ---- the fingers
    go(
      part(() => {
        // index, on top of the quill
        F(
          [
            [-2, 23, 34],
            [-1, 29, 24],
            [0, 24.5, 15.5],
            [0.6, 17.5, 10.6],
            [0.6, 12.6, 8.2]
          ],
          [4.7, 4.4, 4.0, 3.4, 2.5]
        )
        // thumb, from the left
        F(
          [
            [11, 13, 40],
            [11.5, 16, 28],
            [8.8, 17.4, 18.5],
            [4.6, 14.6, 10.5]
          ],
          [5.8, 5.2, 4.5, 3.0]
        )
        // the middle finger carries it
        F(
          [
            [-9, 20, 34],
            [-8.6, 23.5, 23.5],
            [-6, 17, 14.8],
            [-2.8, 9.4, 8.8]
          ],
          [4.7, 4.4, 3.9, 2.7]
        )
        for (const P of [
          // creases at the joints, and three nails
          [
            [3.4, 31.4, 26],
            [-0.6, 33.2, 24.6],
            [-4.6, 31.2, 25.4]
          ],
          [
            [3.6, 29.8, 22.2],
            [-0.4, 31.8, 21.4],
            [-4.0, 30, 22.4]
          ],
          [
            [3.6, 21.6, 12.8],
            [0.6, 22.4, 11.3],
            [-2.6, 21.4, 12.2]
          ],
          [
            [13.8, 20.2, 27],
            [10.8, 21.6, 25.8],
            [7.2, 20.4, 27.4]
          ]
        ])
          g.path(P, crease)
      })
    )
    go(
      part(() => {
        // the two that are tucked under, and the heel of the hand on the page
        F(
          [
            [-15, 16.5, 36],
            [-16.5, 18, 26],
            [-15.4, 9, 17.5],
            [-13, 4.2, 22]
          ],
          [4.5, 4.2, 3.9, 3.4]
        )
        F(
          [
            [-20, 12, 40],
            [-22, 12.6, 31.5],
            [-21.4, 6, 24],
            [-18, 3.4, 28]
          ],
          [4.1, 3.8, 3.5, 3.0]
        )
        // the back of the hand
        cloth(
          g,
          (u, v) => {
            const a = -0.35 + u * 3.95,
              rx = 18.5 - 5.5 * v,
              ry = 11.5 - 1.5 * v,
              cy = 12.5 + 1.5 * v
            return [-4.5 + 3 * v + Math.cos(a) * rx, Math.max(0.3, cy + Math.sin(a) * ry * (1 - 0.18 * Math.sin(v * 3.1))), 33 + 33 * v]
          },
          14,
          6,
          'skin'
        )
        ball(g, 9.5, 10.5, 41, 8.5, 9, 13, 'skin', { seg: 12 })
        ball(g, -13, 7.5, 50, 9.5, 7.4, 13, 'skin', { seg: 12 })
        ball(g, -4, 14.5, 35.5, 16, 9.5, 5.5, 'skin', { seg: 14 })
        for (const P of [
          [
            [-2, 26.5, 36],
            [-1.4, 25.6, 48],
            [-1.6, 23.6, 60]
          ],
          [
            [-9.5, 25, 37],
            [-8, 24.4, 50],
            [-6, 22.8, 60]
          ],
          [
            [-16, 21, 40],
            [-13, 21.4, 52],
            [-9, 20.6, 60]
          ],
          [
            [-15, 14, 58],
            [-14, 9, 62],
            [-13, 4, 63]
          ]
        ])
          g.path(P, crease)
      }),
      { hit: { at: world(-7, 3, 48), r: 15, h: 9, kind: 'cloth' } }
    )
    // two more places where the hand rests on the page
    for (const [x, z, r] of [
      [-17, 24, 6],
      [3, 60, 11]
    ])
      go(
        part(() => g.at(x, 0.1, z, 0, () => g.quad([-0.1, 0.2, 0], [0.1, 0.2, 0], [0.1, 0.4, 0], [-0.1, 0.4, 0], 'skin', { shard: 9 }))),
        { hit: { at: world(x, 3, z), r, h: 9, kind: 'cloth' } }
      )
    // ---- the sleeve: lapis, with a cuff he cannot have paid for himself
    go(
      part(() => {
        const S = (z) => 14 + Math.max(0, z - 62) * 0.62 + Math.max(0, z - 62) ** 2 * 0.0016,
          rad = (z) => 14.5 + (z - 62) * 0.11,
          tube = (z0, z1, k, n, color, o = {}) =>
            cloth(
              g,
              (u, v) => {
                const z = z0 + (z1 - z0) * v,
                  a = -u * TAU,
                  f = 1 + (o.folds || 0) * Math.sin(a * 7 + z * 0.12) * Math.min(1, (z - 58) / 20)
                return [-3 + Math.cos(a) * rad(z) * k * f, S(z) + Math.sin(a) * rad(z) * k * 0.92 * f, z]
              },
              20,
              n,
              color,
              o
            )
        tube(66, 172, 1.12, 9, 'blue', { folds: 0.07, both: true, pen, lv: [0] })
        g.material(SAMITE, () => tube(60, 73, 1.2, 2, 'red', { both: true, pen, lv: [0, 1] }))
        for (const z of [60, 73])
          g.material(LAID, () =>
            pipe(
              g,
              Array.from({ length: 23 }, (_, i) => {
                const a = (i / 22) * TAU
                return [-3 + Math.cos(a) * rad(z) * 1.21, S(z) + Math.sin(a) * rad(z) * 1.21 * 0.92, z]
              }),
              0.85,
              'white',
              { seg: 6 }
            )
          )
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU
          ball(g, -3 + Math.cos(a) * rad(66.5) * 1.24, S(66.5) + Math.sin(a) * rad(66.5) * 1.24 * 0.92, 66.5, 1.1, 1.1, 1.1, 'white', {
            seg: 7
          })
        }
        for (let i = 0; i < 9; i++) {
          const a = 0.4 + (i / 9) * TAU
          g.path(
            Array.from({ length: 6 }, (_, j) => {
              const z = 76 + j * (7 + (i % 3) * 5)
              return [-3 + Math.cos(a + j * 0.05) * rad(z) * 1.16, S(z) + Math.sin(a + j * 0.05) * rad(z) * 1.16 * 0.92, z]
            }),
            crease
          )
        }
      })
    )
  })
}
/** What lies about on a scribe's desk, on his page: shells of colour, a knife to scrape with, a horn of ink, and the cat has been here. */
export function desk(w) {
  const g = w.s
  // shells of colour beside the road, big enough to swim in
  for (const [u, v, r, col] of [
    [36, -118, 5.5, 'red'],
    [52, -120, 6.5, 'blue'],
    [70, -118.5, 5, 'green'],
    [86, -121, 6, 'gold']
  ])
    at(w, u, v, u - 10, -98, () => {
      g.object({ kind: 'stone', hp: 12, drag: 0.12, name: col === 'gold' ? 'AURUM' : 'PIGMENTUM', solid: 'round', detail: 0 }, () => {
        const N = 14,
          f = (u1, v1) => {
            const a = -0.5 - u1 * 5.3,
              q = 0.25 + 0.75 * v1,
              k = 1 + 0.07 * Math.sin(u1 * N * TAU) * v1
            return [Math.cos(a) * r * q * k, 0.1 + r * 0.34 * v1 ** 2.2, Math.sin(a) * r * q * k]
          }
        cloth(g, f, N * 2, 4, 'vellum', { both: true, pen: { w: 1.8, rank: 0 }, lv: [1] })
        for (let i = 1; i < N; i += 2)
          g.path(
            [0.3, 0.65, 1].map((v1) => f(i / N, v1)),
            { w: 1.2, rank: 1, over: 0 }
          )
        g.material(col === 'gold' ? GOLD : 0, () =>
          g.face(
            ring(0, 0, r * 0.68, r * 0.68, 14).map(([x, z]) => [x, r * 0.19, -z]),
            col === 'gold' ? 'white' : col,
            { shard: 99 }
          )
        )
      })
    })
  // the horn, stuck in its hole in the desk
  at(w, 104, -121, 90, -100, () => {
    g.object({ kind: 'wood', hp: Infinity, name: 'ATRAMENTUM', solid: 'round', detail: 0 }, () => {
      turnery(
        g,
        [
          [4.2, 0],
          [4.4, 5],
          [3.9, 13],
          [4.6, 16.5]
        ],
        'fur',
        { seg: 12, rings: [1, 2, 3], pen }
      )
      g.material(GOLD, () => {
        turnery(
          g,
          [
            [4.75, 15.9],
            [4.8, 17]
          ],
          'white',
          { seg: 12 }
        )
        turnery(
          g,
          [
            [4.55, 4.4],
            [4.5, 5.6]
          ],
          'white',
          { seg: 12 }
        )
      })
      g.material(INK, () => {
        g.face(
          ring(0, 0, 4.4, 4.4, 12).map(([x, z]) => [x, 16.3, -z]),
          'white',
          { shard: 99 }
        )
        pipe(
          g,
          [
            [3.4, 16.6, 3],
            [3.9, 12, 3.4],
            [3.8, 8.6, 3.3]
          ],
          [0.4, 0.55, 0.7],
          'white',
          { seg: 6 }
        )
      })
      g.at(0, 9.5, 4.3, 0, () => puff(g, ring(0, 0, 2.1, 1.5, 12), 'vellum', { t: 0.15, thin: true, pen }))
      g.at(0, 9.05, 4.5, 0, () => write(g, 'ater', 0, 0, 0, 1.0))
    })
  })
  // a knife, standing where he put it
  at(w, 150, -112, 120, -96, () =>
    g.at({ roll: 0.14 }, () =>
      g.object({ kind: 'metal', hp: Infinity, name: 'CULTER', solid: { w: 4, d: 2 }, detail: 0 }, () => {
        puff(g, path('M-1.6 0 C-2.4 6 -2.2 12 -1.6 16 L1.8 16 C1.8 10 1.4 4 .4 -.6Z', 5), 'grey', { t: 0.35, thin: true, pen })
        g.at(0.1, 16, 0, 0, () => {
          turnery(
            g,
            [
              [0, 0],
              [1.7, 0],
              [2.0, 1.2],
              [1.6, 2.6],
              [2.1, 9],
              [1.5, 13],
              [0, 14]
            ],
            'murrey',
            { seg: 10, rings: [2, 3], pen }
          )
          g.material(GOLD, () =>
            turnery(
              g,
              [
                [2.05, 0.6],
                [2.1, 1.8]
              ],
              'white',
              { seg: 10 }
            )
          )
        })
      })
    )
  )
  // ink on four paws, straight across the leaf, the road and somebody's good handwriting
  const paw = (u, v, a, k) => {
    const y = w.ground(-u, v),
      n = w.road.nearest(-u, v, -1, {}),
      h = Math.abs(n.d) < n.w / 2 + 1 && n.dist < n.w ? n.y : y
    g.at({ x: -u, y: h + 0.09, z: v, yaw: Math.PI + a, pitch: -Math.PI / 2 }, () =>
      g.object({ kind: 'paper', solid: false, hp: 1e9, detail: 0 }, () =>
        g.material(INK, () => {
          g.face(
            path('M-1.5 -1.4 C-1.7 0 -.8 .7 0 .7 C.8 .7 1.7 0 1.5 -1.4 C.9 -1.9 .5 -1.3 0 -1.3 C-.5 -1.3 -.9 -1.9 -1.5 -1.4Z', 3)
              .map(([x, q]) => [x * k, q * k, 0])
              .reverse(),
            'white',
            { shard: 99, both: true }
          )
          for (const [x, q] of [
            [-1.7, 1.2],
            [-0.62, 2.0],
            [0.62, 2.0],
            [1.7, 1.2]
          ])
            g.face(
              ring(x * k, q * k, 0.52 * k, 0.7 * k, 8).map(([a1, b1]) => [a1, b1, 0]),
              'white',
              { shard: 99, both: true }
            )
        })
      )
    )
  }
  const from = [30, -127],
    to = [70, -16]
  for (let i = 0; i < 13; i++) {
    const t = i / 12,
      q = i % 2 ? 1 : -1,
      dx = to[0] - from[0],
      dy = to[1] - from[1],
      l = Math.hypot(dx, dy)
    paw(from[0] + dx * t + (-dy / l) * q * 1.9 + 3 * Math.sin(t * 5), from[1] + dy * t + (dx / l) * q * 1.9, Math.atan2(dx, dy) * -1, 1.05)
  }
  // and what was left blank says so
  at(w, 30, -74, 4, -99, () => {
    g.object({ kind: 'wood', solid: false, hp: 1e9 }, () => {
      for (const q of [-5.6, 5.6])
        pipe(
          g,
          [
            [q, 0, -0.4],
            [q, 5.2, -0.4]
          ],
          0.2,
          'fur',
          { seg: 5 }
        )
    })
    g.at(0, 3.9, 0, 0, () => ribbon(g, 'nondum perfectum', { size: 1.2 }))
  })
}
