// Those who live in the picture and are bigger than you: the dinosaur, the cat, the dog that is a horse. (The monster is under the bed: bed.js.)
import { BLACK, BROWN, DANCE, face, front, GREEN, limb, loop, ORANGE, pipe, PURPLE, RED, STEP, wax, wrap } from './hand.js'
const big = { w: 2.6, rank: 0 }
/** World direction of a direction in the frame we are drawing in. */
export const dir = (g, v) => {
  const a = g.xf([0, 0, 0]),
    b = g.xf(v),
    l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]
}

/** Purple, friendly, stands across the road and lets you through between the legs. Frame: +Z toward whoever is coming, x 0 on the crown of the road. half: half the width of the road. near: where on the road you are when it plays peekaboo. */
export function dinosaur(w, g, half, near) {
  const skin = 'purple',
    lilac = 0xe6b8f4,
    X = half + 3.6,
    part = (o, fn, k = {}) =>
      g.object({ kind: 'cloth', name: 'that tickles', shard: 2.6, ...o }, () => wax(g, PURPLE, fn, { jig: DANCE, ...big, ...k }))
  for (const [x, z, k] of [
    [-X, 7.5, 1],
    [X, 7, 1.08],
    [-X + 0.4, -9.5, 1.1],
    [X - 0.6, -10, 1]
  ])
    part({ hp: 11, drag: 0.1, solid: { w: 4.2, d: 4.2, x, z, h: 7 } }, () => {
      limb(
        g,
        [
          [x * 1.04, 0, z + 0.5],
          [x * 1.02, 3, z + 0.2],
          [x * 0.9, 9.5, z * 0.9]
        ],
        null,
        [2.3 * k, 1.9 * k, 3.1 * k],
        skin,
        { seg: 9 }
      )
      for (const q of [-1.3, 0, 1.3]) g.blob(x * 1.04 + q, 0.55, z + 2.3 * k, 0.75, 0.7, 0.8, 'yellow', { rough: 0.1, seg: 6, flat: true })
    })
  part({ solid: false }, () => {
    g.blob(0, 12.8, -1.5, 13.4, 6, 14.5, skin, { rough: 0.06, seg: 16, freq: 0.8 })
    g.blob(0, 11.4, 1.5, 9.6, 5.2, 12.6, lilac, { rough: 0.05, seg: 14, tone: -0.1 })
    for (const [a, b, s] of [
      [-0.9, 0.5, 1.5],
      [-0.45, 0.75, 1.1],
      [0.4, 0.6, 1.7],
      [0.95, 0.35, 1.2],
      [0.1, 0.9, 0.9]
    ]) {
      const x = Math.sin(a) * 11.5,
        y = 12.8 + b * 5,
        z = -1.5 + Math.cos(a) * 9 * Math.sqrt(1 - b * b) + 1
      loop(g, x, y, z + 1.6, s, s * 0.9, { w: 2, rank: 1 })
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 5,
        z = 8 - t * 20,
        y = 12.8 + 5.9 * Math.sqrt(1 - ((z + 1.5) / 14.6) ** 2) - 0.4,
        h = 2.4 + Math.sin(t * 3) * 1.4
      g.face(
        [
          [0, y, z + 1.6],
          [0, y, z - 1.6],
          [0, y + h, z - 0.4]
        ],
        i % 2 ? 'green' : 'orange',
        { both: true, shard: 4 }
      )
      g.path(
        [
          [0, y, z + 1.6],
          [0, y + h, z - 0.4],
          [0, y, z - 1.6]
        ],
        { ...big, kind: GREEN }
      )
    }
  })
  // ---- neck and head: one piece that bows. The lids are a second piece that is only there when it blinks
  const at = g.xf([0, 14, 7.5]),
    ax = dir(g, [1, 0, 0]),
    up = dir(g, [0, 0, 1]),
    C = [0.8, 26.2, 15.2],
    R = [4.4, 3.5, 4.8],
    nod = { trigger: { x: near.x, z: near.z, r: 14, speed: 2, again: 9, sound: 'roar', pop: 'PEEKABOO', score: 50 }, p: { v: ax, u: up } }
  const head = part({ solid: false, moving: true, detail: 0 }, () => {
    limb(
      g,
      [
        [0, 12.5, 7],
        [0.2, 17, 10.6],
        [0.9, 21.6, 12.7],
        [0.9, 25.4, 13.8]
      ],
      null,
      [4.6, 3.4, 2.5, 2.3],
      skin,
      { seg: 10 }
    )
    g.blob(...C, ...R, skin, { rough: 0.05, seg: 14 })
    g.blob(C[0], C[1] - 0.9, C[2] + 2.2, 3.7, 2.3, 4, skin, { rough: 0.04, seg: 12 })
    const S = [C[0], C[1] - 0.9, C[2] + 2.2],
      Q = [3.7, 2.3, 4]
    for (const q of [-1, 1]) {
      const e = q < 0 ? 1.5 : 1.28,
        x = C[0] + q * 1.9,
        y = C[1] + 2.7,
        z = C[2] + 1.6
      g.blob(x, y, z, e, e * 1.1, e * 0.8, 0xffffff, { rough: 0.04, seg: 10 })
      g.blob(x - q * 0.18, y - 0.3, z + e * 0.62, e * 0.5, e * 0.56, e * 0.32, 0x2a2433, { seg: 8, rough: 0.02 })
      for (let i = 0; i < 4; i++) {
        const a = (i / 3 - 0.5) * 1.5
        g.line(
          [x + Math.sin(a) * e, y + Math.cos(a) * e * 1.1, z + 0.4],
          [x + Math.sin(a) * e * 1.6, y + Math.cos(a) * e * 1.75, z + 0.7],
          { w: 2.2 }
        )
      }
    }
    g.path(
      wrap(
        S,
        Q,
        Array.from({ length: 11 }, (_, i) => {
          const t = i / 10 - 0.5
          return [t * 5.8, -0.1 - 1.25 * Math.cos(t * Math.PI)]
        }),
        0.08
      ),
      { ...big, kind: RED, w: 3.2 }
    )
    for (const q of [-1, 1])
      g.path(
        wrap(
          S,
          Q,
          [
            [q * 0.7, 0.9],
            [q * 0.95, 1.15],
            [q * 1.1, 0.85]
          ],
          0.08
        ),
        big
      )
    for (const q of [-1, 1]) g.blob(S[0] + q * 2.7, S[1] - 0.1, S[2] + front(...Q, 2.7, 0) * 0.92, 0.8, 0.6, 0.4, 'pink', { seg: 7 })
    for (let i = 0; i < 5; i++) {
      const t = i / 4,
        y = 16 + t * 12.4,
        z = 8.6 + t * 5 - (t > 0.8 ? 1.5 : 0) - 1.9
      g.face(
        [
          [0.6, y - 1, z],
          [0.6, y + 1.1, z + 0.6],
          [0.6, y + 1, z - 2.4]
        ],
        i % 2 ? 'orange' : 'green',
        { both: true, shard: 4 }
      )
      g.path(
        [
          [0.6, y - 1, z],
          [0.6, y + 1, z - 2.4],
          [0.6, y + 1.1, z + 0.6]
        ],
        { ...big, kind: GREEN }
      )
    }
  })
  w.mover(head, 'dino', { pivot: at, ...nod, always: true })
  const lids = part({ solid: false, moving: true, detail: 0 }, () => {
    for (const q of [-1, 1]) {
      const e = q < 0 ? 1.5 : 1.28
      g.blob(C[0] + q * 1.9, C[1] + 2.75, C[2] + 1.72, e * 1.06, e * 1.14, e * 0.98, skin, { rough: 0.03, seg: 10, tone: 0.15 })
      g.path(
        [
          [C[0] + q * 1.9 - e, C[1] + 2.2, C[2] + 2.75],
          [C[0] + q * 1.9, C[1] + 1.8, C[2] + 3.05],
          [C[0] + q * 1.9 + e, C[1] + 2.2, C[2] + 2.75]
        ],
        big
      )
    }
  })
  w.mover(lids, 'dino', {
    pivot: at,
    ...nod,
    trigger: { ...nod.trigger, sound: null, pop: null, score: 0 },
    p: { ...nod.p, lid: 1 },
    always: true
  })
  const tail = part({ solid: false, moving: true }, () => {
    const P = [
      [0, 12.6, -12],
      [2, 11, -18],
      [6, 9.6, -23],
      [11, 10.2, -26],
      [15, 13, -27]
    ]
    limb(g, P, null, [4.6, 3.4, 2.2, 1.3, 0.5], skin, { seg: 9 })
    for (let i = 1; i < 5; i++) {
      const p = P[i],
        h = 2.4 - i * 0.3,
        y = p[1] + [0, 3.2, 2, 1.1, 0.4][i]
      g.face(
        [
          [p[0] - 1, y, p[2] + 1],
          [p[0] + 1, y, p[2] - 1],
          [p[0] + 0.4, y + h, p[2] - 0.4]
        ],
        i % 2 ? 'orange' : 'green',
        { both: true, shard: 4 }
      )
      g.path(
        [
          [p[0] - 1, y, p[2] + 1],
          [p[0] + 0.4, y + h, p[2] - 0.4],
          [p[0] + 1, y, p[2] - 1]
        ],
        { ...big, kind: GREEN }
      )
    }
  })
  w.mover(tail, 'wag', { pivot: g.xf([0, 12, -11]), p: { a: 0.13, w: 2.827, n: [0, 1, 0] } })
}

/** DOG, it says. Frame: +Z the way it is walking, on the ground. It is plainly a horse. */
export function dog(w, g) {
  const brown = 'tan',
    part = (o, fn) => g.object({ kind: 'cloth', name: 'woof', ...o }, () => wax(g, BROWN, fn, { jig: DANCE, w: 2.2 })),
    [x, , z] = g.xf([0, 0, 0]),
    t = { x, z, r: 26, speed: 3, again: 7, sound: 'woof', pop: 'WOOF', score: 30 }
  part({ hp: 6, drag: 0.05, solid: { w: 2.6, d: 6, h: 5 } }, () => {
    g.blob(0, 4.4, 0, 1.5, 1.6, 3.2, brown, { rough: 0.06, seg: 11 })
    for (const [a, b] of [
      [-0.8, 2],
      [0.8, 2.1],
      [-0.85, -2],
      [0.8, -2.1]
    ]) {
      limb(
        g,
        [
          [a, 4, b],
          [a * 1.05, 2, b + 0.2],
          [a * 1.1, 0.5, b + 0.1]
        ],
        null,
        [0.5, 0.32, 0.3],
        brown
      )
      g.box(a * 1.1, 0, b + 0.15, 0.8, 0.55, 0.9, 'dark', { shard: 9, lines: false })
    }
    g.path(
      [
        [-1.52, 5.3, -1.1],
        [-1.6, 4.1, -1],
        [-1.6, 4.1, 1],
        [-1.5, 5.3, 1.1]
      ],
      { kind: RED, w: 2 }
    )
  })
  const ax = dir(g, [1, 0, 0])
  w.mover(
    part({ solid: false, moving: true, detail: 0 }, () => {
      limb(
        g,
        [
          [0, 5, 2.4],
          [0, 6.8, 3.6],
          [0, 7.6, 4]
        ],
        null,
        [1.1, 0.8, 0.75],
        brown
      )
      g.blob(0, 8, 4.9, 0.85, 0.9, 1.7, brown, { rough: 0.05, seg: 10 })
      for (const q of [-1, 1]) {
        g.face(
          [
            [q * 0.5, 8.6, 4],
            [q * 0.9, 8.7, 4.1],
            [q * 0.85, 9.9, 3.9]
          ],
          brown,
          { both: true }
        )
        g.path([
          [q * 0.5, 8.6, 4],
          [q * 0.85, 9.9, 3.9],
          [q * 0.9, 8.7, 4.1]
        ])
        g.blob(q * 0.78, 8.35, 5.2, 0.24, 0.32, 0.3, 0xffffff, { seg: 7 })
        g.blob(q * 0.92, 8.3, 5.3, 0.14, 0.18, 0.16, 0x2a2433, { seg: 6 })
      }
      g.blob(0, 7.7, 6.5, 0.42, 0.36, 0.34, 'dark', { seg: 7 })
      g.path(
        [
          [-0.62, 7.5, 5.9],
          [0, 7.05, 6.4],
          [0.62, 7.5, 5.9]
        ],
        { kind: RED, w: 2 }
      )
      g.blob(0.25, 6.95, 6.2, 0.24, 0.55, 0.14, 'pink', { seg: 6 })
      for (let i = 0; i < 8; i++) {
        const v = i / 7
        g.line([0, 9.1 - v * 3, 3.9 - v * 1.5], [i % 2 ? 0.7 : -0.7, 8.9 - v * 3.2, 2.9 - v * 1.6], { w: 2.4, kind: ORANGE })
      }
      pipe(
        g,
        [
          [-0.75, 6.2, 3.1],
          [0, 5.7, 3.9],
          [0.75, 6.2, 3.1]
        ],
        0.16,
        'red',
        { seg: 5 }
      )
    }),
    'nod',
    { pivot: g.xf([0, 5.2, 2.4]), trigger: t, p: { v: ax, a: 0.16, w: 5.655 } }
  )
  w.mover(
    part({ solid: false, moving: true, detail: 0 }, () => {
      for (let i = 0; i < 6; i++)
        g.path(
          [
            [0, 5.2, -2.8],
            [(i - 2.5) * 0.12, 5, -3.8],
            [(i - 2.5) * 0.3, 3.2 + (i % 2) * 0.5, -4.6]
          ],
          { w: 2.6, kind: ORANGE }
        )
    }),
    'wag',
    { pivot: g.xf([0, 5.2, -2.8]), trigger: { ...t, sound: null, pop: null, score: 0 }, p: { a: 0.5, w: 14, n: [0, 1, 0] } }
  )
}

/** Eleven legs. Nobody counted while she was drawing. near: where on the road she notices you. Frame: walks along +X, which must be the world's -z or z (see STEP). */
export function cat(w, g, L = 34, near = { x: 0, z: 0 }) {
  const orange = 'orange',
    part = (o, fn, k = {}) => g.object({ kind: 'cloth', name: 'meow', ...o }, () => wax(g, BLACK, fn, { jig: DANCE, w: 2.4, ...k })),
    f = (u) => [(0.5 - u) * L, 9 + Math.sin(u * 5.2) * 0.9, 0]
  for (let i = 0; i < 11; i++) {
    const x = L * (0.44 - i * 0.088),
      z = i % 2 ? 1.5 : -1.5
    g.at(x, 0, z, 0, () =>
      part(
        { hp: 7, drag: 0.04, solid: { w: 1.6, d: 1.6, h: 6 } },
        () => {
          limb(
            g,
            [
              [0, 7.6, 0],
              [0.1, 4, 0],
              [0, 0.6, 0]
            ],
            null,
            [1, 0.72, 0.7],
            orange
          )
          g.blob(0.5, 0.5, 0, 1.15, 0.6, 0.85, 'white', { seg: 8, flat: true })
          for (const y of [3, 5])
            g.path(
              [
                [-0.75, y, 0.3],
                [0, y + 0.1, 0.8],
                [0.75, y, 0.3]
              ],
              { w: 2 }
            )
        },
        { jig: STEP }
      )
    )
  }
  part({ solid: false }, () => {
    const P = Array.from({ length: 12 }, (_, i) => f(i / 11))
    pipe(
      g,
      P,
      P.map((_, i) => 2.4 + 0.5 * Math.sin((i / 11) * 3.14)),
      orange,
      { seg: 10 }
    )
    for (let i = 1; i < 14; i++) {
      const p = f(i / 14)
      g.path(
        Array.from({ length: 7 }, (_, j) => {
          const a = -1.5 + j * 0.5
          return [p[0] + Math.sin(j * 1.3) * 0.2, p[1] + Math.cos(a) * 2.95, Math.sin(a) * 2.95]
        }),
        { w: 2.6, kind: BROWN }
      )
    }
  })
  const H = [L * 0.5 + 2.6, 12, 0],
    R = [4, 3.6, 3.4]
  g.at({ x: H[0], y: 0, z: 0, yaw: 0.55 }, () => {
    const c = [0, H[1], 0]
    part({ solid: false }, () => {
      g.blob(...c, ...R, orange, { rough: 0.05, seg: 13 })
      face(g, c, R, 1, { gap: 1.5, up: 0.7, mouth: 1.3, grin: 0.8, down: -1.1, cheeks: 0xff9ac4, look: [0.1, 0] })
      for (const q of [-1, 1]) {
        g.face(
          [
            [q * 1.2, 14.8, 0.4],
            [q * 3.3, 13.7, 0.3],
            [q * 2.9, 17.6, 0]
          ],
          orange,
          { both: true }
        )
        g.path([
          [q * 1.2, 14.8, 0.4],
          [q * 2.9, 17.6, 0.05],
          [q * 3.3, 13.7, 0.3]
        ])
        for (let i = 0; i < 3; i++) g.line([q * 1.9, 11.4 - i * 0.35, 3.1], [q * 5.8, 12 - i * 0.9, 3.2], { w: 1.8 })
      }
      g.blob(0, 11.9, 3.5, 0.5, 0.36, 0.3, 'pink', { seg: 6 })
    })
  })
  w.mover(
    part({ solid: false, moving: true }, () => {
      const e = f(1)
      limb(
        g,
        [
          [e[0] + 0.5, e[1], 0],
          [e[0] - 3, e[1] + 1.5, 0],
          [e[0] - 5, e[1] + 5.5, 0],
          [e[0] - 3.4, e[1] + 9.5, 0],
          [e[0] - 4.6, e[1] + 12.5, 0]
        ],
        null,
        [1.5, 1.1, 1, 0.9, 0.5],
        orange
      )
    }),
    'wag',
    {
      pivot: g.xf([-L / 2, 9, 0]),
      trigger: { ...near, r: 30, speed: 3, again: 14, sound: 'meow', pop: 'MEOW', score: 20 },
      p: { a: 0.22, w: 2.827, n: dir(g, [1, 0, 0]) }
    }
  )
}
