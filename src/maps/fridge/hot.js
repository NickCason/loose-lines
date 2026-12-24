// The volcano with the road wound round it, and the rainbow that begins where the road runs out of hill.
import { CRATER } from './land.js'
import { M } from './road.js'
import { by } from './start.js'
import {
  BLACK,
  BLINK,
  BLUE,
  BROWN,
  curl,
  FLICKER,
  FLOAT,
  glad,
  GREEN,
  HOP,
  limb,
  ORANGE,
  pipe,
  PURPLE,
  RED,
  wax,
  write,
  zig
} from './hand.js'
const TAU = Math.PI * 2

export function volcano(w) {
  const g = w.s,
    r = w.r,
    C = CRATER,
    gy = (x, z) => w.ground(x, z),
    P = (a, k, up = 0.15) => {
      const x = C.x + Math.sin(a) * k,
        z = C.z + Math.cos(a) * k
      return [x, gy(x, z) + up, z]
    }
  // ---- fire running down it: tongues of three colours, laid on the slope
  const tongue = (a0, len, wide, color, crayon, seed, up) =>
    g.object({ kind: 'cloth', solid: false, hp: 3, name: 'hot hot hot', shard: 6 }, () =>
      wax(
        g,
        crayon,
        () => {
          const n = 9,
            L = [],
            Q = []
          for (let i = 0; i <= n; i++) {
            const t = i / n,
              k = C.r - 2.4 + t * len,
              a = a0 + Math.sin(t * 5 + seed) * 0.09,
              m = (wide * (1.15 - 0.5 * t + 0.35 * Math.sin(t * 9 + seed * 3)) * (i === n ? 0.25 : 1)) / k
            L.push(P(a - m, k, up))
            Q.push(P(a + m, k, up))
          }
          for (let i = 0; i < n; i++) g.quad(L[i], L[i + 1], Q[i + 1], Q[i], color, { shard: 5, tone: -0.1 })
          g.path(
            L.map((p) => [p[0], p[1] + 0.12, p[2]]),
            { w: 2.6 }
          )
          g.path(
            Q.map((p) => [p[0], p[1] + 0.12, p[2]]),
            { w: 2.6 }
          )
          g.path([L[n], P(a0 + Math.sin(5 + seed) * 0.09, C.r - 0.6 + len, up + 0.1), Q[n]], { w: 2.6 })
        },
        { over: 0 }
      )
    )
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + r.range(-0.15, 0.15),
      l = r.range(16, 33)
    tongue(a, l, 2.5, 'red', RED, i, 0.28)
    if (i % 2 === 0) tongue(a + 0.02, l * 0.62, 1.2, 'yellow', ORANGE, i, 0.5)
  }
  g.at(C.x, 0, C.z, 0, () =>
    g.object({ kind: 'cloth', solid: false, hp: 1e9 }, () =>
      wax(g, RED, () => {
        const y = gy(C.x, C.z) + 3.4
        g.face(
          Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * TAU
            return [Math.sin(a) * (C.r - 0.8), y, Math.cos(a) * (C.r - 0.8)]
          }),
          'orange',
          { shard: 5 }
        )
        zig(g, [-5, y + 0.3, 0], [5, y + 0.3, 0], 5, 1)
      })
    )
  )
  // a face on the side of it, looking at the start of the race: everything has one if you look
  {
    const a = Math.atan2(40 - C.x, -90 - C.z),
      k = 27,
      p = P(a, k)
    g.at({ x: p[0], y: p[1], z: p[2], yaw: a, pitch: -0.72 }, () =>
      g.object({ kind: 'cloth', solid: false, name: 'rumble' }, () => {
        for (const q of [-1, 1]) {
          wax(
            g,
            BLACK,
            () => {
              g.blob(q * 5.4, 3.2, 0.1, 2.5, 3, 0.7, 'white', { seg: 12, rough: 0.05 })
              g.blob(q * 5.2, 3, 0.8, 1.1, 1.4, 0.4, 'black', { seg: 9 })
              g.line([q * 5.4 - 2.6, 7.4 + q * 0.4, 0.4], [q * 5.4 + 2.4, 7.6 - q * 0.3, 0.4], { w: 4 })
            },
            { jig: BLINK, w: 2.6 }
          )
        }
        wax(g, RED, () => {
          g.path(
            Array.from({ length: 11 }, (_, i) => {
              const t = i / 10 - 0.5
              return [t * 13, -2.6 - 3.4 * Math.cos(t * Math.PI), 0.5]
            }),
            { w: 4.5 }
          )
        })
      })
    )
  }
  {
    const p = P(0.35, 40, 0)
    g.at(p[0], p[1], p[2], 1.1, () =>
      g.object({ kind: 'wood', name: 'ouch' }, () =>
        wax(g, BROWN, () => {
          pipe(
            g,
            [
              [0, 0, 0],
              [0, 3, 0]
            ],
            0.2,
            'tan',
            { seg: 5 }
          )
          g.box(0, 2.6, 0.1, 9, 2.4, 0.3, 'white')
          write(g, 'VOLCANO', 0, 3.1, 0.35, 1.4, { crayons: [RED, ORANGE], w: 3 })
        })
      )
    )
  }
  // ---- what it throws up comes down again, and again
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.4,
      q = i % 3
    w.mover(
      g.at(C.x, C.h - 2, C.z, 0, () =>
        g.object({ kind: 'cloth', moving: true, solid: false, detail: 0, name: 'plop' }, () =>
          wax(
            g,
            q ? RED : ORANGE,
            () => {
              g.blob(0, 0, 0, 1.7 + q * 0.4, 1.9, 1.7, ['yellow', 'red', 'orange'][q], { rough: 0.2, seg: 8 })
              g.path(
                [
                  [-0.6, 0.4, 1.6],
                  [0, -0.2, 1.9],
                  [0.7, 0.4, 1.6]
                ],
                { w: 2.4, kind: BLACK }
              )
            },
            { w: 2.4 }
          )
        )
      ),
      'spit',
      {
        pivot: [C.x, C.h - 2, C.z],
        p: { a, v: 13 + ((i * 37) % 11), k: (i * 0.37) % 1, s: 5 + (i % 3) * 2 },
        range: 420,
        beat: i ? null : { every: 19, at: 6, sound: 'lala', r: 90 }
      }
    )
  }
  for (let i = 0; i < 4; i++)
    g.at(C.x + (i - 1) * 7, C.h + 11 + i * 9, C.z + i * 5, 0.9, () =>
      g.object({ kind: 'paper', solid: false, hp: 1e9 }, () =>
        wax(
          g,
          0,
          () => {
            curl(g, 0, 5, 0, 5 + i * 1.6, 3.2, { w: 4 })
            g.at({ x: 0, y: 0, z: 0, yaw: 1.5 }, () => curl(g, 0, 5, 0, 4 + i * 1.4, 2.6, { w: 3.4 }))
          },
          { jig: FLOAT }
        )
      )
    )
  for (const [i, s] of [M.volcano + 48, M.volcano + 92, M.volcano + 134].entries()) hoop(w, s, i)
  // ---- beside the climbing road
  w.every(
    M.volcano + 14,
    M.bow0 - 14,
    () => r.range(11, 15),
    (s, i) => {
      if (i % 3 === 0) by(w, s, -1, 3.4, 0.2, () => tree(g, r, r.range(5, 8), i))
      else if (i % 3 === 1) by(w, s, -1, 3, 0.9, () => rock(g, r, r.range(1, 1.9)))
      by(w, s + 4, 1, 2.2, 0, () => post(g, r))
    }
  )
}
/** Rings of fire. It is a volcano, there have to be. */
function hoop(w, s, i) {
  const g = w.s,
    r = w.r
  w.onRoad(
    s,
    0,
    (h, p) => {
      const R = p.w / 2 + 4.2,
        Y = 5.2,
        at = (a, k = R) => [Math.sin(a) * k, Y + Math.cos(a) * k * 0.82, 0]
      g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'hoop' }, () =>
        wax(
          g,
          BLACK,
          () => {
            pipe(
              g,
              Array.from({ length: 19 }, (_, k) => at(-2.45 + (k / 18) * 4.9)),
              0.42,
              i % 2 ? 'red' : 'yellow',
              { seg: 6 }
            )
            for (let k = 0; k < 12; k++) {
              const a = -2.4 + (k / 11) * 4.8,
                q = at(a, R + 0.5),
                e = at(a, R - 0.5)
              g.line([q[0], q[1], 0.3], [e[0], e[1], 0.3], { w: 2.2 })
            }
          },
          { w: 2.4 }
        )
      )
      for (let k = 0; k < 11; k++) {
        const a = -2.1 + (k / 10) * 4.2,
          q = at(a, R + 0.3),
          z = 1.5 + r() * 0.9
        g.at(q[0], q[1], q[2], 0, () =>
          g.object({ kind: 'cloth', hp: 1e9, solid: false, name: 'hot' }, () =>
            wax(
              g,
              k % 2 ? RED : ORANGE,
              () => {
                g.lathe(
                  [
                    [0, 0],
                    [0.62, 0.42],
                    [0.88, 1.05],
                    [0.7, 1.75],
                    [0.3, 2.7],
                    [0, 3.6]
                  ].map(([x, y]) => [x * z * 0.8, y * z * 0.8 - 0.4]),
                  k % 2 ? 'orange' : 'yellow',
                  { seg: 6, lines: false }
                )
              },
              { jig: FLICKER, w: 2.2 }
            )
          )
        )
      }
    },
    { yaw: Math.PI }
  )
}
/** A tree is a stick with a ball on it, and the ball has apples. */
export function tree(g, r, h, i = 0) {
  g.object({ kind: 'foliage', hp: 5, drag: 0.04, solid: { w: 1.4, d: 1.4, h: h * 0.6 }, name: glad(r), shard: 2.2 }, () => {
    wax(
      g,
      BROWN,
      () =>
        limb(
          g,
          [
            [0, 0, 0],
            [0.1, h * 0.6, 0]
          ],
          null,
          [h * 0.07, h * 0.055],
          'tan'
        ),
      { jig: BEND2 }
    )
    wax(
      g,
      i % 2 ? GREEN : BLUE,
      () => {
        g.blob(0, h * 0.78, 0, h * 0.34, h * 0.32, h * 0.32, i % 2 ? 'leaf' : 'mint', { rough: 0.16, seg: 11 })
        for (let k = 0; k < 6; k++) {
          const a = r() * TAU,
            b = r.range(-0.5, 0.8)
          g.blob(
            Math.sin(a) * h * 0.33 * Math.cos(b),
            h * 0.78 + Math.sin(b) * h * 0.28,
            Math.cos(a) * h * 0.31 * Math.cos(b),
            h * 0.045,
            h * 0.045,
            h * 0.045,
            'red',
            { seg: 6, rough: 0.05 }
          )
        }
      },
      { jig: BEND2, w: 2.4 }
    )
  })
}
const BEND2 = 3
export function rock(g, r, s) {
  g.object({ kind: 'stone', hp: 7, drag: 0.06, name: r.pick(['i was a rock', 'bonk', 'boing']) }, () =>
    wax(g, BLACK, () => {
      g.blob(0, 0, 0, s * 1.2, s * 1.3, s, 'grey', { rough: 0.2, seg: 8, flat: true })
      for (const q of [-1, 1]) g.blob(q * s * 0.36, s * 0.72, s * 0.78, s * 0.17, s * 0.2, s * 0.1, 'white', { seg: 6 })
      g.path(
        [
          [-s * 0.3, s * 0.35, s * 0.97],
          [0, s * 0.22, s * 1.02],
          [s * 0.32, s * 0.36, s * 0.97]
        ],
        { w: 2 }
      )
    })
  )
}
const post = (g, r) =>
  g.object({ kind: 'wood', toss: true, name: glad(r) }, () =>
    wax(g, RED, () => {
      g.lathe(
        [
          [0.9, 0],
          [0.75, 0.2],
          [0.12, 1.9],
          [0, 1.95]
        ],
        'orange',
        { seg: 8, rings: [0] }
      )
      g.lathe(
        [
          [0.62, 0.62],
          [0.42, 1.15]
        ],
        'white',
        { seg: 8, rings: [0, 1] }
      )
    })
  )

/** Seven colours thick. It was going to come all the way down, but that was the end of the purple. */
export function rainbow(w) {
  const g = w.s,
    r = w.r,
    s0 = M.bow0 + 2,
    s1 = M.bow1 + 0.5,
    B = 7,
    T = 1.02,
    C = ['red', 'orange', 'yellow', 'green', 'sky', 'blue', 'purple'],
    at = (s, d, down) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y - down - 0.05, p.z]
    },
    n = Math.round((s1 - s0) / 6)
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n,
      b = s0 + ((s1 - s0) * (i + 1)) / n,
      pa = w.road.at(a, 0, {}),
      pb = w.road.at(b, 0, {}),
      m = w.road.at((a + b) / 2, 0, {})
    g.object({ kind: 'cloth', hp: Infinity, solid: false, moving: true, name: 'rainbow', shard: 6 }, () =>
      wax(g, PURPLE, () => {
        for (const q of [1, -1]) {
          const da = q * (pa.w / 2 + 0.3),
            db = q * (pb.w / 2 + 0.3)
          for (let k = 0; k < B; k++) {
            const A = at(a, da, k * T),
              D = at(b, db, k * T),
              E = at(b, db, (k + 1) * T),
              F = at(a, da, (k + 1) * T)
            q > 0 ? g.quad(A, D, E, F, C[k], { shard: 7, both: false }) : g.quad(D, A, F, E, C[k], { shard: 7 })
            g.path([A, D], { w: k ? 1.6 : 3, rank: k ? 2 : 0, over: 0, kind: [PURPLE, ORANGE, ORANGE, GREEN, BLUE, BLUE, PURPLE][k] })
          }
          const z = B * T
          g.path([at(a, da, z), at(b, db, z)], { w: 3, rank: 0, over: 0 })
          if (q > 0) g.quad(at(b, db, z), at(a, da, z), at(a, -da, z), at(b, -db, z), 'purple', { shard: 9, tone: 0.2 })
        }
      })
    )
    for (const q of [1, -1]) {
      const p = w.road.at((a + b) / 2, q * (m.w / 2 + 0.75), {})
      w.wall({ x: p.x, z: p.z, w: 0.8, d: 6.6, yaw: p.yaw, y0: p.y - 1, y1: p.y + 3 })
    }
  }
  named(w, M.bow0 - 6)
  // the end of it: seven colours that stop where the hand stopped
  {
    const e = w.road.at(s1, 0, {})
    g.at(e.x, e.y - 0.05, e.z, e.yaw, () =>
      g.object({ kind: 'cloth', hp: Infinity, solid: false, moving: true, shard: 8 }, () => {
        for (let k = 0; k < B; k++)
          wax(g, [RED, ORANGE, ORANGE, GREEN, BLUE, BLUE, PURPLE][k], () => {
            const X = e.w / 2 + 0.3
            g.quad([X, -(k + 1) * T, 0], [-X, -(k + 1) * T, 0], [-X, -k * T, 0], [X, -k * T, 0], C[k], { both: true, shard: 8 })
            for (let j = 0; j < 7; j++) {
              const x = (j / 6 - 0.5) * 2 * X,
                y = -(k + 0.5) * T,
                l = 1 + r() * 3.4
              g.path(
                [
                  [x - 0.5, y, 0.05],
                  [x - 0.2, y - 0.2, l],
                  [x + 0.3, y + 0.15, 0.1],
                  [x + 0.7, y, l * 0.7]
                ],
                { w: 3 }
              )
            }
          })
      })
    )
  }
  // clouds hold it up at the far end and wait for you at the near one
  for (const [s, q, gap, k] of [
    [M.bow0 + 1, 1, 1, 1.2],
    [M.bow0 + 1, -1, 1, 1],
    [M.bow1 + 34, 1, 3.5, 1],
    [M.bow1 + 38, -1, 4, 1.25],
    [M.bow1 + 24, 1, 9, 1.3],
    [M.bow1 + 26, -1, 10, 1]
  ])
    by(w, s, q, gap + 5.4 * k, 0.3, () => cloud(g, r, k, { solid: 'round', hp: 2, kind: 'foliage', drag: 0.01, name: 'puff' }, HOP))
  for (let i = 0; i < 9; i++)
    for (const q of [1, -1]) {
      const s = s0 + 8 + i * ((s1 - s0 - 16) / 8),
        p = w.road.at(s, q * (w.road.at(s).w / 2 + 0.4), {})
      g.at(p.x, p.y, p.z, p.yaw + Math.PI, () =>
        g.object({ kind: 'paper', solid: false, hp: 1e9 }, () =>
          wax(
            g,
            [ORANGE, BLUE, PURPLE][i % 3],
            () => g.blob(0, 0.5, 0, 0.8, 0.75, 0.8, ['yellow', 'white', 'pink'][i % 3], { rough: 0.1, seg: 8 }),
            { jig: HOP }
          )
        )
      )
    }
  for (const [s, t, k] of [
    [M.jump1 - 30, 'JUMP', 1],
    [M.bow1 - 36, 'OH NO', -1]
  ])
    by(w, s, k, 4.4, 0.15, (h, i) => {
      const y = w.road.at(s, 0, {}).y - i.y
      g.at(0, y, 0, 0, () =>
        g.object({ kind: 'wood', hp: 3, drag: 0.02, solid: { w: 5, d: 0.5, h: 4 }, name: 'boing' }, () =>
          wax(g, BROWN, () => {
            for (const x of [-1.8, 1.8])
              pipe(
                g,
                [
                  [x, -1, 0],
                  [x, 2.2, 0]
                ],
                0.17,
                'tan',
                { seg: 5 }
              )
            g.box(0, 2, 0, 6.4, 2.7, 0.25, 'white')
            write(g, t, 0, 2.5, 0.2, 1.7, { crayons: [RED, BLUE, GREEN, ORANGE], w: 3.6 })
          })
        )
      )
      if (k < 0) g.at(0, y - 4, 0, 0, () => cloud(g, r, 0.9, {}, HOP))
    })
}
/** The word itself, hung over the road where the thing begins, on two clouds. */
function named(w, s) {
  const g = w.s,
    r = w.r
  w.onRoad(
    s,
    0,
    (h, p) => {
      ;[...'RAINBO'].forEach((c, i) => {
        const x = (i - 2.5) * 3.9
        g.object({ kind: 'paper', solid: false, moving: true, hp: 1e9 }, () =>
          wax(
            g,
            [RED, ORANGE, ORANGE, GREEN, BLUE, PURPLE][i],
            () =>
              write(g, c, x, 9.4 + Math.sin((i / 5) * 3.14) * 2.2, 0, 3.6, {
                crayons: [RED, ORANGE, ORANGE, GREEN, BLUE, PURPLE][i],
                w: 5,
                rank: 0
              }),
            { jig: HOP }
          )
        )
      })
      for (const q of [-1, 1]) g.at(q * (p.w / 2 + 6.4), 5.6, -0.6, 0, () => cloud(g, r, 1.15, { moving: true }))
    },
    { yaw: Math.PI }
  )
}
/** What a cloud is: several circles and no straight lines. */
export function cloud(g, r, k, o = {}, jig = FLOAT, face = false) {
  return g.object({ kind: 'paper', solid: false, hp: 1e9, shard: 3, ...o }, () =>
    wax(
      g,
      BLUE,
      () => {
        for (const [x, y, z, s] of [
          [0, 2.6, 0, 2.7],
          [-2.8, 1.9, 0.2, 2],
          [2.9, 1.8, -0.1, 2.1],
          [1.3, 1.6, 1, 1.8],
          [-1.3, 1.5, 1, 1.7],
          [4.7, 1.2, 0, 1.2],
          [-4.5, 1.2, 0, 1.3]
        ])
          g.blob(x * k, y * k, z * k, s * k, s * k * 0.9, s * k * 0.75, 'cloud', { rough: 0.08, seg: 10 })
        if (face) {
          for (const q of [-1, 1])
            g.path(
              [
                [(q * 1.1 - 0.4) * k, 2.9 * k, 2.3 * k],
                [q * 1.1 * k, 2.6 * k, 2.4 * k],
                [(q * 1.1 + 0.4) * k, 2.9 * k, 2.3 * k]
              ],
              { w: 3 }
            )
          g.path(
            [
              [-0.5 * k, 1.9 * k, 2.6 * k],
              [0.1 * k, 1.6 * k, 2.7 * k],
              [0.6 * k, 2 * k, 2.6 * k]
            ],
            { w: 3 }
          )
        }
      },
      { jig, w: 2.4 }
    )
  )
}
export { hoop }
