// A birthday cake the size of a stadium. The road goes up where a slice has been cut out, across the icing between the candles, and off the other side.
import { CAKE } from './land.js'
import { by } from './start.js'
import { dir } from './friends.js'
import { BLACK, BLUE, BROWN, DANCE, FLICKER, FLOAT, GREEN, loop, ORANGE, pipe, PURPLE, RED, wax } from './hand.js'
const TAU = Math.PI * 2,
  STRIPE = [
    ['pink', 'white', RED],
    ['sky', 'white', BLUE],
    ['yellow', 'white', ORANGE],
    ['lilac', 'white', PURPLE],
    ['green', 'white', GREEN]
  ]

/** One candle, its foot at the origin. Returns what must go up and down with it. o: how it is made (object options); flame: the same for the flame */
export function candle(g, r, h, k, o, flame) {
  const [a, , c] = STRIPE[k % STRIPE.length],
    body = g.object({ kind: 'cloth', name: 'phew', ...o }, () =>
      wax(
        g,
        c,
        () => {
          g.lathe(
            [
              [r, 0],
              [r * 1.02, h * 0.5],
              [r * 0.96, h * 0.97],
              [r * 0.5, h],
              [0, h]
            ],
            a,
            { seg: 9, rings: [2], sides: 0 }
          )
          const n = 4,
            P = []
          for (let i = 0; i <= n * 10; i++) {
            const t = i / (n * 10),
              q = t * n * TAU
            P.push([Math.sin(q) * r * 1.05, h * (0.04 + 0.9 * t), Math.cos(q) * r * 1.05])
          }
          g.path(P, { w: 3.4, rank: 0 })
          g.line([0, h, 0], [0.05, h + r * 0.9, 0], { w: 2.4, kind: BLACK })
        },
        { w: 2.2 }
      )
    )
  const f = g.object({ kind: 'cloth', hp: 1, solid: false, name: 'phew', ...flame }, () => {
    wax(
      g,
      ORANGE,
      () => {
        const F = (k, y, c, z) =>
          g.lathe(
            [
              [0, 0],
              [0.62, 0.42],
              [0.88, 1.05],
              [0.7, 1.75],
              [0.3, 2.7],
              [0, 3.6]
            ].map(([a, b]) => [a * r * k, y + b * r * k]),
            c,
            { seg: 9, z, lines: false }
          )
        F(1.12, h + r * 0.3, 'orange', 0)
        F(0.62, h + r * 0.55, 'yellow', r * 0.5)
      },
      { jig: FLICKER, w: 2 }
    )
  })
  return [body, f]
}

export function cake(w) {
  const g = w.s,
    r = w.r,
    R = CAKE.r + 0.5,
    H = CAKE.h,
    on = (x, z) => w.road.nearest(x, z, -1, {}),
    clear = (x, z) => {
      const q = on(x, z)
      return Math.max(Math.abs(q.d), q.dist) - q.w / 2
    }
  // ---- the side of it: sponge, jam, sponge, and icing running down
  const n = 40
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU,
      a1 = ((i + 1) / n) * TAU,
      am = (a0 + a1) / 2,
      P = (a, k = 0) => [CAKE.x + Math.sin(a) * (R + k), CAKE.z + Math.cos(a) * (R + k)],
      c = P(am)
    if (clear(...c) < 5.4) continue
    g.at(c[0], 0, c[1], am, () =>
      g.object({ kind: 'cloth', hp: Infinity, solid: { w: 9.6, d: 1.4, x: 0, z: -0.7, h: H }, name: 'cake', shard: 3.4 }, () =>
        wax(
          g,
          RED,
          () => {
            const W = R * Math.tan((a1 - a0) / 2),
              band = (y0, y1, c, z = 0) => g.quad([-W, y0, z], [W, y0, z], [W, y1, z], [-W, y1, z], c)
            band(-0.4, 1.7, 'sponge')
            band(1.7, 2.4, 'red', 0.04)
            band(2.4, H, 'sponge')
            g.path(
              [
                [-W, 1.7, 0.1],
                [0, 1.75, 0.1],
                [W, 1.7, 0.1]
              ],
              { w: 1.6 }
            )
            g.path(
              [
                [-W, 2.4, 0.1],
                [0, 2.35, 0.1],
                [W, 2.4, 0.1]
              ],
              { w: 1.6 }
            )
            const D = [],
              m = 14
            for (let k = 0; k <= m; k++) {
              const u = k / m,
                x = (u - 0.5) * 2 * W
              D.push([x, H - 0.7 - 1.5 * Math.abs(Math.sin(u * Math.PI * 3 + i)) * (0.6 + 0.5 * Math.sin(i * 2.1 + k)), 0.22])
            }
            for (let k = 0; k < m; k++)
              g.quad(D[k], D[k + 1], [D[k + 1][0], H + 0.25, 0.22], [D[k][0], H + 0.25, 0.22], 'icing', { shard: 9 })
            g.path(
              D.map((p) => [p[0], p[1], 0.3]),
              { w: 2.6, rank: 0 }
            )
            g.path(
              [
                [-W, H + 0.25, 0.26],
                [0, H + 0.35, 0.26],
                [W, H + 0.25, 0.26]
              ],
              { w: 2.4, rank: 0 }
            )
            for (let k = 0; k < 4; k++)
              loop(g, (r() - 0.5) * 2 * W * 0.8, r.chance(0.5) ? 0.9 : 3.2, 0.1, 0.22, 0.16, { w: 1.4, kind: BROWN, n: 6 })
          },
          { w: 2 }
        )
      )
    )
  }
  // ---- upstairs: a second cake on top of the first, in slices, with the big candles
  const T = CAKE.tier,
    y0 = H - 0.1,
    y1 = H + T.h,
    slices = [],
    N = 10
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU,
      a1 = ((i + 1) / N) * TAU,
      am = (a0 + a1) / 2
    g.at(T.x, 0, T.z, 0, () =>
      slices.push(
        g.object(
          {
            kind: 'cloth',
            hp: 7,
            drag: 0.12,
            name: r.pick(['yum', 'more cake', 'yum yum', 'mine']),
            solid: { w: T.r * 0.62, d: T.r * 0.62, x: Math.sin(am) * T.r * 0.69, z: Math.cos(am) * T.r * 0.69, y: y0, h: T.h },
            shard: 3.4
          },
          () =>
            wax(
              g,
              PURPLE,
              () => {
                const m = 5,
                  p = (a, k, y) => [Math.sin(a) * k, y, Math.cos(a) * k]
                for (let j = 0; j < m; j++) {
                  const b0 = a0 + ((a1 - a0) * j) / m,
                    b1 = a0 + ((a1 - a0) * (j + 1)) / m
                  g.quad(p(b0, T.r, y0), p(b1, T.r, y0), p(b1, T.r, y1), p(b0, T.r, y1), 'lilac', { shard: 4 })
                  g.face([p(b0, T.r, y1), p(b1, T.r, y1), [0, y1, 0]], 'white', { shard: 7 })
                }
                for (const a of [a0, a1])
                  g.face(
                    a === a0
                      ? [p(a, T.r, y0), p(a, T.r, y1), [0, y1, 0], [0, y0, 0]]
                      : [p(a, T.r, y1), p(a, T.r, y0), [0, y0, 0], [0, y1, 0]],
                    'sponge',
                    { shard: 6 }
                  )
                const D = Array.from({ length: 13 }, (_, k) => {
                  const a = a0 + ((a1 - a0) * k) / 12
                  return p(a, T.r + 0.25, y1 - 0.6 - 1.7 * Math.abs(Math.sin(k * 0.52 * 2 + i)))
                })
                for (let k = 0; k < 12; k++) {
                  const a = a0 + ((a1 - a0) * k) / 12,
                    b = a0 + ((a1 - a0) * (k + 1)) / 12
                  g.quad(D[k], D[k + 1], p(b, T.r + 0.25, y1 + 0.2), p(a, T.r + 0.25, y1 + 0.2), 'icing', { shard: 9 })
                }
                g.path(D, { w: 2.6, rank: 0 })
                g.path(
                  Array.from({ length: 6 }, (_, k) => p(a0 + ((a1 - a0) * k) / 5, T.r + 0.3, y1 + 0.2)),
                  { w: 2.6, rank: 0 }
                )
                g.path(
                  Array.from({ length: 6 }, (_, k) => p(a0 + ((a1 - a0) * k) / 5, T.r + 0.12, y0 + 1.2)),
                  { w: 2.2, kind: RED }
                )
                g.blob(Math.sin(am) * (T.r - 1.9), y1 + 1.1, Math.cos(am) * (T.r - 1.9), 1.5, 1.4, 1.5, 'red', { rough: 0.04, seg: 9 })
                g.path(
                  [
                    [Math.sin(am) * (T.r - 1.9), y1 + 2.3, Math.cos(am) * (T.r - 1.9)],
                    [Math.sin(am) * (T.r - 2.2) + 0.4, y1 + 3.5, Math.cos(am) * (T.r - 2.2)]
                  ],
                  { w: 2.4, kind: GREEN }
                )
              },
              { w: 2.2 }
            )
        )
      )
    )
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3,
      k = i === 5 ? 0 : T.r * 0.56
    g.at(T.x + Math.sin(a) * k, y1, T.z + Math.cos(a) * k, 0, () =>
      candle(
        g,
        1.35,
        i === 5 ? 12.5 : 9.5 + (i % 3),
        i,
        { hp: 4, drag: 0.03, on: slices[Math.floor(((a % TAU) / TAU) * N)] },
        { on: slices[Math.floor(((a % TAU) / TAU) * N)] }
      )
    )
  }
  // ---- candles in the way. They fall over, think about it, and get up again, alight
  const run = [
      [246, -6.5],
      [257, 2],
      [268, 7.5],
      [279, -3],
      [291, 5],
      [303, -7.5],
      [315, 1],
      [327, -4.5],
      [338, 6.5]
    ],
    PF = { r: 2.6, speed: 2, again: 6.5, sound: 'flutter', pop: 'PFFF', score: 20 }
  run.forEach(([s, d], i) => {
    const p = w.road.at(s, d, {})
    g.at(p.x, p.y, p.z, p.yaw, () => {
      const [b, f] = candle(g, 1.05, 5.4 + (i % 3) * 0.7, i, { moving: true, solid: false }, { moving: true }),
        ax = dir(g, [i % 2 ? 1 : -1, 0, 0.45]),
        v = [ax[2], 0, -ax[0]],
        pv = g.xf([0, 0.2, 0]),
        t = { x: p.x, z: p.z, ...PF }
      w.mover(b, 'candle', { pivot: pv, trigger: t, p: { v }, range: 170 })
      w.mover(f, 'candle', { pivot: pv, trigger: { ...t, sound: null, pop: null, score: 0 }, p: { v, f: 1 }, range: 170 })
    })
  })
  // round the rim, for those who would rather hit something
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU,
      x = CAKE.x + Math.sin(a) * (CAKE.r - 2.6),
      z = CAKE.z + Math.cos(a) * (CAKE.r - 2.6)
    if (clear(x, z) < 1.4 || Math.hypot(x - T.x, z - T.z) < T.r + 2) continue
    g.at(x, H - 0.1, z, 0, () => candle(g, 0.85, 4.4 + (i % 4) * 0.5, i, { hp: 3, drag: 0.02 }, {}))
  }
  for (let i = 0; i < 16; i++) {
    const s = 240 + i * 8.2,
      q = i % 2 ? 1 : -1,
      p = w.road.at(s, q * (w.road.at(s).w / 2 + 1.7), {})
    if (Math.hypot(p.x - CAKE.x, p.z - CAKE.z) > CAKE.r - 2) continue
    g.at(p.x, H - 0.05, p.z, r() * 6, () =>
      g.object({ kind: 'fruit', toss: true, name: r.pick(['cherry', 'boing', 'yum']) }, () =>
        wax(g, RED, () => {
          g.blob(0, 1, 0, 1, 1, 1, 'red', { rough: 0.04, seg: 9 })
          g.path(
            [
              [0, 1.9, 0],
              [0.3, 2.8, 0.1],
              [1, 3.2, 0.1]
            ],
            { w: 2.2, kind: GREEN }
          )
        })
      )
    )
  }
  // ---- presents and balloons, at the foot of it
  for (const [s, side, gap] of [
    [196, 1, 4],
    [203, 1, 9.5],
    [211, 1, 5],
    [198, -1, 5],
    [207, -1, 10],
    [214, -1, 4.6]
  ])
    by(w, s, side, gap, 0.5, (h, i) => present(g, r, r.range(3, 5.2), i.x + i.z))
  for (const [s, side, gap, c, k, y] of [
    [189, 1, 6, 'red', RED, 14],
    [192, 1, 8, 'yellow', ORANGE, 17],
    [195, 1, 6.4, 'sky', BLUE, 12.5],
    [193, -1, 6, 'pink', PURPLE, 15],
    [197, -1, 8, 'green', GREEN, 12]
  ])
    by(w, s, side, gap, 0.3, () =>
      g.object({ kind: 'cloth', hp: 1, drag: 0, solid: { w: 0.6, d: 0.6, h: 6 }, name: 'pop' }, () =>
        wax(
          g,
          k,
          () => {
            g.blob(0, y, 0, 2.3, 2.8, 2.1, c, { rough: 0.03, seg: 11 })
            g.face(
              [
                [-0.5, y - 3.3, 0],
                [0.5, y - 3.3, 0],
                [0, y - 2.7, 0]
              ],
              c,
              { both: true }
            )
            g.path(
              [
                [0, y - 3.2, 0],
                [0.6, y * 0.55, 0],
                [-0.4, y * 0.3, 0],
                [0.1, 0, 0]
              ],
              { w: 1.8, kind: BLACK }
            )
            g.path(
              [
                [0.9, y + 1.5, 1.7],
                [1.35, y + 0.6, 1.6]
              ],
              { w: 2 }
            )
          },
          { jig: FLOAT, w: 2.4 }
        )
      )
    )
  // a fork, left standing in it
  g.at({ x: CAKE.x - 44, y: H - 0.5, z: CAKE.z - 26, yaw: -0.9, roll: 0.16 }, () =>
    g.object({ kind: 'metal', hp: 9, drag: 0.1, solid: { w: 1.6, d: 1.6, h: 12 }, name: 'fork' }, () =>
      wax(
        g,
        BLACK,
        () => {
          pipe(
            g,
            [
              [0, 7, 0],
              [0, 26, 0]
            ],
            [0.55, 0.95],
            'grey',
            { seg: 7 }
          )
          g.box(0, 5.4, 0, 5, 1.7, 0.9, 'grey', { lines: false })
          for (const x of [-2.1, -0.7, 0.7, 2.1])
            pipe(
              g,
              [
                [x, 5.6, 0],
                [x, -0.5, 0]
              ],
              [0.4, 0.25],
              'grey',
              { seg: 6 }
            )
          loop(g, 0, 24.4, 0.95, 0.5, 0.8, { w: 2 })
        },
        { w: 2.4 }
      )
    )
  )
}
/** Whatever is in it, it is delighted to be out. */
export function present(g, r, s, seed) {
  const K = [
    ['red', 'yellow', RED, ORANGE],
    ['sky', 'red', BLUE, RED],
    ['green', 'pink', GREEN, PURPLE],
    ['yellow', 'purple', ORANGE, PURPLE],
    ['lilac', 'green', PURPLE, GREEN]
  ][Math.abs(Math.round(seed)) % 5]
  return g.object({ kind: 'paper', hp: 2, drag: 0.02, name: r.pick(['surprise', 'for me?', 'thank you', 'just what i wanted']) }, () =>
    g.at({ x: 0, y: 0, z: 0, yaw: r.range(-0.3, 0.3), roll: r.range(-0.05, 0.05) }, () => {
      wax(g, K[2], () => g.box(0, 0, 0, s, s * 0.85, s * 0.9, K[0], { pen: { w: 2.4, rank: 0 }, shard: 2 }), { jig: DANCE })
      wax(
        g,
        K[3],
        () => {
          g.box(0, -0.02, 0, s * 0.2, s * 0.87, s * 0.94, K[1], { lines: false, shard: 9 })
          g.box(0, -0.01, 0, s * 1.04, s * 0.86, s * 0.2, K[1], { lines: false, shard: 9 })
          for (const q of [-1, 1])
            g.path(
              [
                [0, s * 0.86, 0],
                [q * s * 0.22, s * 1.22, 0.1],
                [q * s * 0.46, s * 1.12, 0],
                [q * s * 0.3, s * 0.92, 0],
                [0, s * 0.86, 0]
              ],
              { w: 3 }
            )
        },
        { jig: DANCE }
      )
    })
  )
}
