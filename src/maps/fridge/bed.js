// The bed. The road goes underneath, where it is dark and somebody lives.
import { dir } from './friends.js'
import {
  BLACK,
  BLINK,
  BLUE,
  BROWN,
  curl,
  DANCE,
  face,
  FLOAT,
  front,
  GREEN,
  hand,
  limb,
  ORANGE,
  pipe,
  PURPLE,
  RED,
  SHIVER,
  wax,
  wrap,
  write
} from './hand.js'

export function bed(w, s) {
  const g = w.s,
    r = w.r
  w.onRoad(
    s,
    0,
    () => {
      const X = 16.6,
        Z = 18,
        U = 7.4,
        T = U + 3.8,
        no = { kind: 'wood', hp: Infinity, solid: false, name: 'bed' }
      for (const x of [-X + 0.6, X - 0.6])
        for (const z of [-Z + 1.5, Z - 1.5])
          g.object({ kind: 'wood', hp: 7, drag: 0.08, name: 'wobble', solid: { w: 2.4, d: 2.4, x, z, h: 7 } }, () =>
            wax(
              g,
              BROWN,
              () => {
                pipe(
                  g,
                  [
                    [x, 0, z],
                    [x, U + 0.4, z]
                  ],
                  [1.15, 0.95],
                  'tan',
                  { seg: 8 }
                )
                g.blob(x, 0.7, z, 1.6, 0.9, 1.6, 'tan', { seg: 8, flat: true })
              },
              { w: 2.6 }
            )
          )
      g.object({ ...no, shard: 4 }, () => {
        g.quad([-X, U, -Z], [X, U, -Z], [X, U, Z], [-X, U, Z], 'night', { tone: 0.3 })
        wax(
          g,
          BLUE,
          () => {
            for (const z of [-Z, Z])
              g.quad(
                z > 0 ? [-X, U, z] : [X, U, z],
                z > 0 ? [X, U, z] : [-X, U, z],
                z > 0 ? [X, T, z] : [-X, T, z],
                z > 0 ? [-X, T, z] : [X, T, z],
                'white'
              )
            g.line([-X, U, Z + 0.1], [X, U + 0.1, Z + 0.1])
            for (let i = 0; i < 9; i++) g.line([-X + 2 + i * 3.7, U + 0.3, Z + 0.1], [-X + 2.4 + i * 3.7, T - 0.2, Z + 0.1], { w: 2.4 })
          },
          { w: 2.6 }
        )
      })
      // ---- the quilt: it goes up and down, because somebody is asleep
      const C = ['red', 'yellow', 'sky', 'pink', 'green', 'orange', 'lilac'],
        quilt = g.object({ ...no, kind: 'cloth', moving: true, detail: 0, shard: 9 }, () =>
          wax(
            g,
            RED,
            () => {
              const nx = 6,
                nz = 6,
                f = (u, v) => {
                  const x = (u - 0.5) * 2 * (X + 0.5),
                    z = 7 - v * (Z + 7.6),
                    m = Math.max(0, 1 - (x / 8.5) ** 2) * (z > -15 ? Math.sin(Math.min(1, (7.5 - z) / 21) * 2.9) : 0)
                  return [x, T + 0.4 + 3.3 * m, z]
                }
              for (let j = 0; j < nz; j++)
                for (let i = 0; i < nx; i++) {
                  const a = f(i / nx, j / nz),
                    b = f((i + 1) / nx, j / nz),
                    c = f((i + 1) / nx, (j + 1) / nz),
                    d = f(i / nx, (j + 1) / nz)
                  g.quad(a, b, c, d, C[(i * 3 + j * 5) % C.length])
                  g.path([a, b, c], { w: 2.2 })
                }
              for (const q of [-1, 1])
                for (let j = 0; j < 8; j++) {
                  const z0 = 7 - (j / 8) * (Z + 7.6),
                    z1 = 7 - ((j + 1) / 8) * (Z + 7.6),
                    x = q * (X + 0.5),
                    lo = (k) => 4.4 + Math.sin(k * 1.9) * 0.7,
                    A = [x, lo(j), z0],
                    B = [x, lo(j + 1), z1],
                    D = [x, T + 0.4, z1],
                    E = [x, T + 0.4, z0]
                  if (q > 0) g.quad(A, B, D, E, C[(j * 2 + 1) % C.length], { both: true })
                  else g.quad(B, A, E, D, C[(j * 3 + 2) % C.length], { both: true })
                  g.path([E, A, B], { w: 2.4 })
                }
            },
            { w: 2.4 }
          )
        )
      w.mover(quilt, 'snore', { pivot: g.xf([0, T, -4]), range: 200 })
      // ---- the sleeper
      g.object({ ...no, kind: 'cloth' }, () => {
        wax(g, BLUE, () => g.blob(0, T + 1.6, 12, 9.4, 2.2, 5, 'white', { rough: 0.08, seg: 14 }), { w: 2.6 })
        wax(
          g,
          ORANGE,
          () => {
            const c = [0, T + 4.6, 11.2],
              R = [5, 4.4, 4.2]
            g.at({ x: c[0], y: c[1], z: c[2], pitch: -0.42 }, () => {
              g.blob(0, 0, 0, ...R, 'skin', { rough: 0.05, seg: 14 })
              for (const q of [-1, 1]) {
                g.path(
                  wrap(
                    [0, 0, 0],
                    R,
                    [
                      [q * 1.1, 0.9],
                      [q * 1.8, 0.5],
                      [q * 2.5, 0.9]
                    ],
                    0.1
                  ),
                  { w: 3, kind: BLACK }
                )
                for (let i = 0; i < 3; i++)
                  g.path(
                    wrap(
                      [0, 0, 0],
                      R,
                      [
                        [q * (1.3 + i * 0.5), 0.6],
                        [q * (1.25 + i * 0.56), 0.1]
                      ],
                      0.12
                    ),
                    { w: 2, kind: BLACK }
                  )
                g.blob(q * 2.6, -0.5, front(...R, 2.6, -0.5) - 0.1, 0.8, 0.6, 0.25, 'pink', { seg: 7 })
              }
              g.path(
                wrap(
                  [0, 0, 0],
                  R,
                  [
                    [-0.9, -1.3],
                    [-0.3, -1.75],
                    [0.5, -1.7],
                    [1, -1.25]
                  ],
                  0.1
                ),
                { w: 3, kind: RED }
              )
              for (let i = 0; i < 9; i++) {
                const a = (i / 8 - 0.5) * 2.2
                g.path(
                  [
                    [Math.sin(a) * 3.6, 3 + Math.cos(a) * 1.2, 0],
                    [Math.sin(a) * 5, 4.4 + Math.cos(a) * 1.8, -0.4],
                    [Math.sin(a) * 5 + 0.7, 5.2 + Math.cos(a) * 1.8, 0.2]
                  ],
                  { w: 3, kind: BROWN }
                )
              }
            })
          },
          { w: 2.6 }
        )
      })
      ;['Z', 'Z', 'Z'].forEach((z, i) =>
        g.object({ ...no, kind: 'paper' }, () =>
          wax(g, BLUE, () => write(g, z, 5.4 + i * 2.8, T + 9 + i * 4, 11, 2 + i * 1.1, { crayons: [BLUE, PURPLE, BLUE][i], w: 3.4 }), {
            jig: FLOAT
          })
        )
      )
      // ---- head end, facing whoever is coming, with a notice on it
      g.object({ ...no, shard: 4 }, () =>
        wax(g, BROWN, () => {
          const P = [
            [-X - 0.4, U - 1.2],
            [X + 0.4, U - 1.2],
            [X + 0.4, T + 3.4]
          ]
          for (let i = 0; i <= 10; i++) {
            const a = (i / 10) * Math.PI
            P.push([Math.cos(a) * (X + 0.4), T + 3.4 + Math.sin(a) * 2.8])
          }
          g.extrude(P, Z + 0.2, Z + 1.3, 'tan', { shard: 5, pen: { w: 3, rank: 0 }, smooth: true })
          for (const q of [-1, 1]) g.blob(q * (X + 0.2), T + 5.2, Z + 0.7, 1.5, 1.5, 1.3, 'yellow', { seg: 9, rough: 0.04 })
          write(g, 'NO MONSTERS', 0, T + 1.7, Z + 1.5, 2.3, { crayons: RED, w: 4 })
          write(g, 'UNDER HERE', 0, T - 1.3, Z + 1.5, 1.5, { crayons: BLUE, w: 3 })
        })
      )
      // ---- under it
      const dark = { kind: 'cloth', name: 'fluff', toss: true }
      for (let i = 0; i < 7; i++) {
        const x = (i % 2 ? 1 : -1) * r.range(11.4, 13),
          z = -14 + i * 4.6
        g.at(x, 0, z, r() * 6, () =>
          i === 2
            ? g.object({ ...dark, name: 'my sock' }, () =>
                wax(g, RED, () => {
                  limb(
                    g,
                    [
                      [0, 1.9, 0],
                      [0, 0.6, 0],
                      [0.9, 0.4, 0]
                    ],
                    null,
                    [0.5, 0.5, 0.4],
                    'yellow'
                  )
                  for (const y of [0.9, 1.3, 1.7])
                    g.path(
                      [
                        [-0.5, y, 0.1],
                        [0, y, 0.52],
                        [0.5, y, 0.1]
                      ],
                      { w: 2 }
                    )
                })
              )
            : g.object(dark, () =>
                wax(
                  g,
                  BLACK,
                  () => {
                    g.blob(0, 0.9, 0, 0.95, 0.85, 0.9, 'grey', { rough: 0.3, seg: 8 })
                    curl(g, 0, 0.9, 0.95, 0.7, 2.6, { w: 2 })
                    for (const q of [-1, 1]) g.blob(q * 0.3, 1.2, 0.85, 0.17, 0.2, 0.1, 'white', { seg: 6 })
                  },
                  { jig: SHIVER }
                )
              )
        )
      }
      for (const [x, y, z, e] of [
        [15.6, 4.6, 9, 0.62],
        [15.8, 2.6, -11, 0.5],
        [-15.8, 4.2, 5, 0.66],
        [-15.5, 2.3, -3, 0.44],
        [-15.9, 5, -12, 0.56]
      ])
        for (const q of [-1, 1])
          g.at(x, y, z + q * e * 1.3, x > 0 ? -Math.PI / 2 : Math.PI / 2, () =>
            g.object({ ...no, kind: 'cloth' }, () =>
              g.bone(BLACK + BLINK * 16, () => {
                g.blob(0, e, 0, e, e * 1.1, e * 0.5, 'yellow', { seg: 9, rough: 0.04 })
                g.blob(0, e, e * 0.4, e * 0.3, e * 0.66, e * 0.3, 'black', { seg: 7 })
              })
            )
          )
      monster(w, g, 13.2, -1)
    },
    { yaw: Math.PI }
  )
}

/** He is more afraid of you. x z: where he sits, in the frame of the bed; looks across the road and a little toward the way in. */
function monster(w, g, x, z) {
  const fur = 'teal',
    part = (o, fn, k = {}) => g.object({ kind: 'cloth', name: 'hihihi', ...o }, () => wax(g, GREEN, fn, { w: 2.6, jig: DANCE, ...k })),
    here = g.xf([x, 0, z]),
    way = g.xf([0, 0, z + 21]),
    t = { x: way[0], z: way[2], r: 13, speed: 2, again: 8, sound: 'monster', pop: 'GRRRR', score: 60 },
    out = dir(g, [-1, 0, 0])
  g.at(x, 0, z, -Math.PI / 2 + 0.75, () => {
    const c = [0, 3.2, 0],
      R = [3, 3.4, 2.3],
      id = part({ solid: false, moving: true, detail: 0 }, () => {
        g.blob(...c, ...R, fur, { rough: 0.08, seg: 13 })
        for (let k = 0; k < 5; k++) {
          const y = -1.9 + k * 0.95,
            m = R[0] * Math.sqrt(1 - (y / R[1]) ** 2) * 0.82
          g.path(
            wrap(
              c,
              R,
              Array.from({ length: 9 }, (_, i) => [(i / 4 - 1) * m, y + (i % 2 ? 0.34 : -0.1)]),
              0.06
            ),
            { w: 2 }
          )
        }
        face(g, c, R, 0.82, { three: true, up: 1.4, gap: 1.05, mouth: 1.7, grin: 1.5, open: true, down: -0.1, look: [0, 0] })
        for (const q of [-1, 1]) {
          g.at({ x: q * 1.6, y: 6, z: 0, roll: -q * 0.4 }, () =>
            g.lathe(
              [
                [0.55, 0],
                [0.4, 0.9],
                [0, 1.9]
              ],
              'yellow',
              { seg: 7, rings: [1] }
            )
          )
          limb(
            g,
            [
              [q * 1.2, 0.8, 0.6],
              [q * 1.5, 0.4, 1.8]
            ],
            null,
            [0.8, 0.7],
            fur
          )
        }
        limb(
          g,
          [
            [-2.5, 3.6, 0.4],
            [-3.8, 2.6, 1.4],
            [-3.4, 2.2, 2.6]
          ],
          null,
          [0.7, 0.5, 0.45],
          fur
        )
        wax(g, BROWN, () => {
          g.blob(-3.2, 2, 3.4, 0.75, 0.85, 0.55, 'tan', { seg: 9 })
          g.blob(-3.2, 3.2, 3.4, 0.62, 0.58, 0.5, 'tan', { seg: 9 })
          for (const q of [-1, 1]) {
            g.blob(-3.2 + q * 0.5, 3.7, 3.3, 0.24, 0.24, 0.18, 'tan', { seg: 6 })
            g.blob(-3.2 + q * 0.2, 3.3, 3.86, 0.07, 0.08, 0.05, 'black', { seg: 5 })
          }
        })
      })
    w.mover(id, 'peek', { pivot: here, trigger: t, p: { d: out }, range: 130 })
    const arm = part({ solid: false, moving: true, detail: 0 }, () => {
      limb(
        g,
        [
          [2.5, 3.8, 0.4],
          [3.9, 5.2, 0.9],
          [4.2, 7, 1.1]
        ],
        null,
        [0.7, 0.5, 0.45],
        fur
      )
      hand(g, 4.2, 7.2, 1.1, 1.1, 5, 0, { w: 2.6 })
    })
    w.mover(arm, 'peek', {
      pivot: g.xf([2.5, 3.8, 0.4]),
      trigger: { ...t, sound: null, pop: null, score: 0 },
      p: { d: out, n: dir(g, [0, 0, 1]), wave: 1 },
      range: 130
    })
  })
}
