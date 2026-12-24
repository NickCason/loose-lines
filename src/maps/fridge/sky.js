// The sun lives in the corner of the page. The moon is out as well, because it is nicer with both. And there are fish.
import { START } from './road.js'
import { dir } from './friends.js'
import { cloud } from './hot.js'
import { BLACK, BLINK, BLUE, FLOAT, GREEN, loop, ORANGE, PURPLE, RED, SWIM, wax, wrap } from './hand.js'
const TAU = Math.PI * 2

export function sky(w, s = START) {
  const g = w.s,
    r = w.r,
    p = w.road.at(s, 0, {}),
    far = (az, el, d, fn) => {
      const x = p.x + Math.sin(az) * d * Math.cos(el),
        z = p.z + Math.cos(az) * d * Math.cos(el),
        y = Math.sin(el) * d
      g.far(() => g.at({ x, y, z, yaw: az + Math.PI }, fn))
    },
    still = { kind: 'paper', solid: false, moving: true, hp: 1e9, shard: 40 } // moving, so that it throws no shadow on the door
  // ---- the sun: a face, a hat, and arms, why not
  far(p.yaw + 0.6, 0.345, 460, () => {
    const R = 50,
      c = [0, 0, 0],
      Q = [R, R, 9]
    g.object({ ...still, moving: true }, () =>
      wax(g, ORANGE, () => {
        const n = 15
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU,
            k = R * 1.14,
            l = R * (i % 2 ? 1.72 : 1.5)
          g.face(
            [
              [Math.sin(a - 0.12) * k, Math.cos(a - 0.12) * k, -3],
              [Math.sin(a) * l, Math.cos(a) * l, -3],
              [Math.sin(a + 0.12) * k, Math.cos(a + 0.12) * k, -3]
            ].reverse(),
            'yellow',
            { both: true, shard: 60 }
          )
          g.path(
            [
              [Math.sin(a - 0.12) * k, Math.cos(a - 0.12) * k, -2.6],
              [Math.sin(a) * l, Math.cos(a) * l, -2.6],
              [Math.sin(a + 0.12) * k, Math.cos(a + 0.12) * k, -2.6]
            ],
            { w: 5, rank: 0 }
          )
        }
      })
    )
    w.mover(w.objs.length - 1, 'rays', { pivot: g.xf([0, 0, 0]), p: { n: dir(g, [0, 0, 1]) }, always: true })
    g.object(still, () =>
      wax(
        g,
        ORANGE,
        () => {
          g.blob(0, 0, 0, R, R, 9, 'yellow', { rough: 0.04, seg: 22, freq: 0.9 })
          for (const q of [-1, 1]) g.blob(q * 27, -9, 8, 8, 6.5, 2, 'orange', { seg: 9, rough: 0.08 })
          g.path(
            wrap(
              c,
              Q,
              Array.from({ length: 13 }, (_, i) => {
                const t = i / 12 - 0.5
                return [t * 48, -14 - 17 * Math.cos(t * Math.PI)]
              }),
              1.4
            ),
            { w: 7, kind: RED, rank: 0 }
          )
        },
        { w: 6 }
      )
    )
    for (const q of [-1, 1])
      g.at(q * 15.5, q > 0 ? 1 : 0, 8.6, 0, () => {
        g.object(still, () =>
          g.bone(BLACK + BLINK * 16, () => {
            const e = q > 0 ? 8.4 : 7.2
            g.blob(0, e, 0, e, e * 1.2, 2.4, 'white', { seg: 12, rough: 0.04 })
            g.blob(q * 0.5, e - 1, 2, e * 0.46, e * 0.6, 1.4, 'black', { seg: 9 })
          })
        )
        g.object(still, () =>
          wax(g, BLACK, () => {
            for (let i = 0; i < 4; i++) {
              const a = (i / 3 - 0.5) * 1.5
              g.line([Math.sin(a) * 9, 9 + Math.cos(a) * 10, 1], [Math.sin(a) * 14, 9 + Math.cos(a) * 16, 1.5], { w: 5, rank: 0 })
            }
          })
        )
      })
    const hat = g.object({ ...still, moving: true }, () =>
      wax(g, BLUE, () => {
        g.at({ x: 4, y: 0, z: 0, roll: -0.16 }, () => {
          g.quad([-36, 40, 9], [36, 40, 9], [35, 47, 9], [-35, 47, 9], 'blue', { both: true, shard: 60 })
          g.quad([-21, 47, 9], [22, 47, 9], [25, 82, 9], [-24, 82, 9], 'blue', { both: true, shard: 60 })
          g.quad([-21.5, 48, 9.6], [22.5, 48, 9.6], [23.2, 56, 9.6], [-22, 56, 9.6], 'red', { shard: 60 })
          g.path(
            [
              [-36, 40, 10],
              [36, 40, 10],
              [35, 47, 10],
              [22, 47, 10],
              [25, 82, 10],
              [-24, 82, 10],
              [-21, 47, 10],
              [-35, 47, 10],
              [-36, 41, 10]
            ],
            { w: 6, rank: 0 }
          )
        })
      })
    )
    w.mover(hat, 'hat', { pivot: g.xf([0, 44, 9]), p: { n: dir(g, [0, 0, 1]) }, always: true })
  })
  // ---- the moon, in a nightcap. It comes along wherever you go
  far(p.yaw - 0.66, 0.335, 470, () =>
    g.object(still, () => {
      const n = 22,
        P = [],
        R = 34
      for (let i = 0; i <= n; i++) {
        const a = 0.5 + (i / n) * 4.1
        P.push([Math.sin(a) * R, Math.cos(a) * R])
      }
      for (let i = 1; i < n; i++) {
        const a = 0.5 + ((n - i) / n) * 4.1,
          k = R * 0.74
        P.push([Math.sin(a) * k + 13, Math.cos(a) * k + 1.5])
      }
      wax(
        g,
        BLUE,
        () => {
          g.face(P.map(([x, y]) => [x, y, 0]).reverse(), 'moon', { both: true, shard: 60 })
          g.path(
            [...P, P[0]].map(([x, y]) => [x, y, 0.8]),
            { w: 5.5, rank: 0 }
          )
          g.path(
            [
              [-22, 6, 1],
              [-17, 3.6, 1],
              [-12.5, 6.4, 1]
            ],
            { w: 5 }
          )
          g.path(
            [
              [-19, -11, 1],
              [-14, -13.5, 1],
              [-10, -11, 1]
            ],
            { w: 5, kind: RED }
          )
        },
        { w: 5 }
      )
      wax(g, RED, () => {
        g.face(
          [
            [-30, 20, 2],
            [4, 34, 2],
            [-34, 52, 2]
          ],
          'red',
          { both: true, shard: 60 }
        )
        g.path(
          [
            [-30, 20, 3],
            [4, 34, 3],
            [-34, 52, 3],
            [-30, 20, 3]
          ],
          { w: 5.5, rank: 0 }
        )
        g.blob(-36, 53, 3, 6, 6, 3, 'white', { seg: 9 })
      })
    })
  )
  // stars, by daylight
  for (const [a, e, s] of [
    [-0.9, 0.42, 9],
    [-0.28, 0.47, 7],
    [-0.36, 0.3, 6],
    [-1.15, 0.27, 8]
  ])
    far(p.yaw + a, e, 460, () =>
      g.object(still, () =>
        wax(g, ORANGE, () => {
          const S = [0, 2, 4, 1, 3, 0].map((i) => {
            const q = (i / 5) * TAU + 0.1
            return [Math.sin(q) * s * 1.7, Math.cos(q) * s * 1.7, 0]
          })
          g.path(S, { w: 5.5, rank: 0 })
        })
      )
    )
  // ---- clouds, one of them asleep
  for (const [az, el, d, k, f] of [
    [0.05, 0.2, 330, 5.4, 0],
    [1.05, 0.17, 300, 4.6, 1],
    [1.9, 0.21, 280, 5, 0],
    [2.7, 0.16, 260, 4.2, 0],
    [3.6, 0.2, 270, 5.2, 1],
    [4.4, 0.15, 300, 4.4, 0],
    [5.3, 0.19, 340, 5.6, 0]
  ])
    far(az, el, d, () => cloud(g, r, k, { shard: 40, moving: true }, FLOAT, !!f))
  // birds: V
  for (let i = 0; i < 9; i++)
    far(r() * TAU, r.range(0.2, 0.33), r.range(200, 320), () =>
      g.object(still, () =>
        wax(
          g,
          BLACK,
          () => {
            const s = r.range(4, 7)
            g.path(
              [
                [-s, s * 0.5, 0],
                [-s * 0.45, s * 0.62, 0],
                [0, 0, 0],
                [s * 0.5, s * 0.7, 0],
                [s, s * 0.45, 0]
              ],
              { w: 4.5, rank: 0 }
            )
          },
          { jig: FLOAT }
        )
      )
    )
  // ---- fish. Up there it is mostly water anyway
  for (const [x, z, R, y, s, c, k] of [
    [20, 0, 62, 34, 1.5, 'orange', RED],
    [20, 0, 74, 42, 1.1, 'pink', PURPLE],
    [-10, 10, 50, 47, 1.9, 'sky', BLUE],
    [90, 60, 44, 42, 1.4, 'yellow', ORANGE],
    [-90, 60, 56, 56, 1.7, 'green', GREEN],
    [-30, -120, 40, 36, 1.5, 'lilac', PURPLE],
    [40, -100, 58, 40, 1.3, 'red', RED]
  ])
    for (let j = 0; j < 2; j++)
      g.at(x, 0, z, j * 3.3 + x * 0.1 + R, () =>
        g.object({ ...still, shard: 5 }, () => wax(g, k, () => fish(g, R, y + j * 5, s * (j ? 0.7 : 1), c), { jig: SWIM, w: 2.6 }))
      )
}
function fish(g, R, y, s, c) {
  g.at({ x: R, y, z: 0, scale: s }, () => {
    g.blob(0, 0, 0, 1.1, 2.3, 3.9, c, { rough: 0.05, seg: 12 })
    g.face(
      [
        [0, 0.2, 3.2],
        [0, 2.6, 6.2],
        [0, -2.4, 6]
      ],
      c,
      { both: true, shard: 9 }
    )
    g.path([
      [0, 0.2, 3.2],
      [0, 2.6, 6.2],
      [0, 0, 5.4],
      [0, -2.4, 6],
      [0, -0.2, 3.2]
    ])
    for (const q of [-1, 1]) {
      g.blob(q * 1, 0.6, -2.2, 0.34, 0.8, 0.8, 'white', { seg: 8 })
      g.blob(q * 1.3, 0.6, -2.35, 0.14, 0.42, 0.4, 'black', { seg: 6 })
      g.path(
        [
          [q * 0.7, -0.7, -3.1],
          [q * 0.95, -0.95, -2.4],
          [q * 1.05, -0.6, -1.8]
        ],
        { w: 2.4, kind: RED }
      )
      for (let i = 0; i < 3; i++)
        g.path(
          [
            [q * 1.15, 1.2 - i * 0.1, -0.6 + i * 1.1],
            [q * 1.25, 0.1, -0.2 + i * 1.1],
            [q * 1.1, -1.1, -0.7 + i * 1.1]
          ],
          { w: 2 }
        )
    }
    for (let i = 0; i < 3; i++) loop(g, 0, 1.6 + i * 1.5, -4.6 - i * 0.7, 0.35 + i * 0.16, 0.35 + i * 0.16, { w: 2, kind: BLUE, n: 7 })
  })
}
