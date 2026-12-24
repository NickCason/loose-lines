// The first two hundred metres: the gate with the title, the house, the television, the garden.
import { START } from './road.js'
import { dinosaur, dir, dog } from './friends.js'
import {
  BEND,
  BLACK,
  BLUE,
  BROWN,
  card,
  DANCE,
  face,
  glad,
  GREEN,
  HOP,
  limb,
  loop,
  ORANGE,
  pipe,
  PURPLE,
  RED,
  SHIVER,
  spring,
  wax,
  write,
  zig
} from './hand.js'

/** Frame beside the road. side +1 left, -1 right; gap from its edge; turn: 0 looks straight at whoever is coming, PI/2 looks across the road. */
export function by(w, s, side, gap, turn, fn) {
  const p = w.road.at(s, 0, {}),
    d = side * (p.w / 2 + gap),
    x = p.x + Math.cos(p.yaw) * d,
    z = p.z - Math.sin(p.yaw) * d,
    y = w.ground(x, z)
  return w.s.at(x, y, z, p.yaw + Math.PI + side * turn, () => fn(w.s, { x, y, z, w: p.w }))
}
const FIVE = [RED, BLUE, GREEN, ORANGE, PURPLE]

/** A wax crayon stood on its end, r wide and h high. */
export function stick(g, x, z, r, h, color, crayon, label = '') {
  g.at(x, 0, z, 0, () =>
    wax(
      g,
      crayon,
      () => {
        g.lathe(
          [
            [r, 0],
            [r, h * 0.78],
            [r * 0.93, h * 0.785],
            [r * 0.36, h * 0.97],
            [r * 0.3, h],
            [0, h * 1.004]
          ],
          color,
          { seg: 12, rings: [1, 2, 4], sides: 0 }
        )
        g.lathe(
          [
            [r * 1.05, h * 0.1],
            [r * 1.05, h * 0.7]
          ],
          'white',
          { seg: 12, rings: [0, 1], tone: -0.1 }
        )
        for (const y of [0.16, 0.64])
          g.path(
            Array.from({ length: 19 }, (_, i) => {
              const a = (i / 18) * 6.283
              return [Math.sin(a) * r * 1.09, h * y + (i % 2 ? 0.3 : -0.3), Math.cos(a) * r * 1.09]
            }),
            { w: 2 }
          )
        if (label)
          g.at({ x: 0, y: h * 0.4, z: r * 1.1, roll: Math.PI / 2 }, () => write(g, label, 0, -r * 0.45, 0, r * 0.9, { crayons: crayon }))
      },
      { w: 2.4 }
    )
  )
}

/** s: metres along the road, title: what it says, in one line or two. */
export function gate(w, g, s = START, title = ['DINOSOR RASE']) {
  w.onRoad(
    s,
    0,
    (h, p) => {
      const X = p.w / 2 + 3.4,
        [red] = [-1, 1].map((q) =>
          g.object({ kind: 'wood', hp: 9, drag: 0.1, name: 'snap', shard: 2.6, solid: { w: 3, d: 3, x: q * X, z: 0, h: 14 } }, () =>
            stick(g, q * X, 0, 1.45, 15.5, q < 0 ? 'red' : 'blue', q < 0 ? RED : BLUE, q < 0 ? 'RED' : 'BLUE')
          )
        )
      g.object({ kind: 'paper', on: red, solid: false, name: 'title', shard: 2.4 }, () =>
        wax(g, BLACK, () => {
          const L = X - 0.8,
            f = (u, v) => [(u - 0.5) * 2 * L, 8.2 + v * 5.4 - Math.sin(u * 3.14) * 0.7 + (u - 0.5) * 0.8, 0.5 + Math.sin(u * 9) * 0.16]
          g.sheet(f, 9, 3, 'white', { both: true, lu: [0, 1], lv: [0, 1], pen: { w: 2.4, rank: 0 } })
          g.at(0, 0, 0.75, 0, () => {
            const two = title.length > 1,
              size = Math.min(two ? 1.4 : 2.05, (1.6 * L) / Math.max(...title.map((t) => t.length)))
            title.forEach((t, i) => write(g, t, 0, two ? 11.4 - i * 1.65 : 10.2, 0, size, { crayons: FIVE, w: 1.86 * size }))
            write(g, 'START', -5.6, 8.5, 0, 1.15, { crayons: RED, w: 2.6 })
            write(g, 'BY ME', 5.8, 8.6, 0, 1, { crayons: PURPLE, w: 2.4 })
          })
          for (const q of [-1, 1]) for (const y of [9, 13]) g.box(q * (L - 0.3), y, 0.7, 2.2, 0.9, 0.1, 'tape', { lines: false, shard: 9 })
        })
      )
    },
    { yaw: Math.PI }
  )
}

/** The house. The chimney sticks straight out of the roof, sideways, because that is how it goes on. */
export function house(w, g) {
  const r = w.r,
    W = 12,
    H = 8,
    D = 10,
    top = 15,
    part = (o, fn, k = {}) =>
      g.object({ kind: 'wood', name: glad(r), shard: 2.4, ...o }, () => wax(g, PURPLE, fn, { jig: DANCE, w: 2.6, rank: 0, ...k })),
    lean = (fn) => g.wonk({ h: top, lean: [1.1, 0.2], taper: -0.1, bulge: 0.03 }, fn)
  const pane = (x, y, a, b) => {
    g.quad([x - a, y, D / 2 + 0.06], [x + a, y, D / 2 + 0.06], [x + a, y + b, D / 2 + 0.06], [x - a, y + b, D / 2 + 0.06], 'sky', {
      shard: 9
    })
    g.path(
      [
        [x - a, y, D / 2 + 0.14],
        [x + a, y - 0.1, D / 2 + 0.14],
        [x + a + 0.1, y + b, D / 2 + 0.14],
        [x - a, y + b + 0.1, D / 2 + 0.14],
        [x - a, y + 0.15, D / 2 + 0.14]
      ],
      { w: 2.4, kind: BLUE }
    )
    g.line([x, y, D / 2 + 0.14], [x + 0.05, y + b, D / 2 + 0.14], { w: 2, kind: BLUE })
    g.line([x - a, y + b * 0.5, D / 2 + 0.14], [x + a, y + b * 0.52, D / 2 + 0.14], { w: 2, kind: BLUE })
  }
  const low = [-1, 1].map((q) =>
    part({ hp: 8, drag: 0.16, solid: { w: W / 2, d: D, x: (q * W) / 4, z: 0, h: H * 0.5 } }, () =>
      lean(() => g.box((q * W) / 4, 0, 0, W / 2, H * 0.5, D, 'yellow', { skip: 'y- y+' + (q < 0 ? 'x+' : 'x-'), lines: false }))
    )
  )
  const mid = [-1, 1].map((q, i) =>
    part({ hp: 8, drag: 0.14, on: low[i], solid: { w: W / 2, d: D, x: (q * W) / 4, z: 0, y: H * 0.5, h: H * 0.5 } }, () =>
      lean(() => {
        g.box((q * W) / 4, H * 0.5, 0, W / 2, H * 0.5, D, 'yellow', { skip: 'y- y+' + (q < 0 ? 'x+' : 'x-'), lines: false })
        pane(q * 3.6, 4.6, 1.25, 2.3)
        for (const z of [D / 2, -D / 2]) g.line([(q * W) / 2, 0, z + Math.sign(z) * 0.05], [(q * W) / 2, H + 0.2, z + Math.sign(z) * 0.05])
      })
    )
  )
  part({ solid: false, on: low[0] }, () =>
    lean(() => {
      g.quad([-1.3, 0, D / 2 + 0.08], [1.2, 0, D / 2 + 0.08], [1.2, 4.2, D / 2 + 0.08], [-1.3, 4.3, D / 2 + 0.08], 'purple', { shard: 9 })
      g.path([
        [-1.3, 0, D / 2 + 0.16],
        [-1.35, 3.6, D / 2 + 0.16],
        [-0.6, 4.5, D / 2 + 0.16],
        [0.7, 4.5, D / 2 + 0.16],
        [1.25, 3.5, D / 2 + 0.16],
        [1.2, 0, D / 2 + 0.16]
      ])
      g.blob(0.65, 2, D / 2 + 0.3, 0.38, 0.38, 0.3, 'yellow', { seg: 8, rough: 0.05 })
      g.line([-W / 2, 0.05, D / 2 + 0.1], [W / 2 + 0.3, 0.05, D / 2 + 0.1])
    })
  )
  const roof = part({ hp: 7, drag: 0.1, on: mid[0], solid: false, name: 'roof' }, () =>
    lean(() => {
      g.extrude(
        [
          [-W / 2 - 1.6, H - 0.2],
          [W / 2 + 1.6, H - 0.2],
          [0.3, top]
        ],
        -D / 2 - 0.7,
        D / 2 + 0.7,
        'red',
        { shard: 2.6, pen: { w: 2.8, rank: 0 } }
      )
      zig(g, [-5.4, H + 0.5, D / 2 + 0.85], [5.6, H + 0.5, D / 2 + 0.85], 7, 0.9, { kind: RED, w: 2 })
      loop(g, 0, H + 2.9, D / 2 + 0.85, 1.15, 1.15, { kind: BLUE, w: 2.4 })
      g.blob(0, H + 2.9, D / 2 + 0.74, 1.05, 1.05, 0.1, 'sky', { seg: 9, rough: 0.05 })
    })
  )
  const a = Math.atan2(top - H, W / 2 + 1.3),
    P = [4.3, 11.2, 1]
  part({ solid: false, on: roof }, () =>
    lean(() =>
      g.at({ x: P[0], y: P[1], z: P[2], roll: -a }, () => {
        g.box(0, -0.6, 0, 1.9, 3.6, 1.9, 'brick', { skip: 'y-', pen: { w: 2.6 }, shard: 2 })
        for (const y of [0.5, 1.4, 2.3]) g.line([-0.95, y, 1], [0.95, y + 0.05, 1], { w: 1.6 })
      })
    )
  )
  part(
    { solid: false, on: roof, kind: 'paper', name: 'puff' },
    () => {
      const n = [Math.sin(a), Math.cos(a)],
        q = [P[0] + 1.1 + n[0] * 3.4, P[1] + n[1] * 3.2]
      spring(g, [q[0], q[1], 1], [q[0] + 5.5, q[1] + 7.5, 1.4], 1.5, 7, { kind: 0, w: 3 })
    },
    { jig: SHIVER }
  )
}

/** Taller than the house. It is a flower; that is how much it matters. */
export function flower(w, g, h, petal, crayon, { n = 8, happy = true } = {}) {
  const r = w.r,
    R = h * 0.17
  g.object({ kind: 'foliage', hp: 4, drag: 0.02, solid: { w: 1, d: 1, h: h * 0.6 }, name: glad(r), shard: 3 }, () => {
    wax(
      g,
      GREEN,
      () => {
        limb(
          g,
          [
            [0, 0, 0],
            [h * 0.015, h * 0.35, 0],
            [-h * 0.012, h * 0.7, 0],
            [0, h, -0.2]
          ],
          null,
          [0.42, 0.36, 0.32, 0.3],
          'leaf',
          { seg: 6 }
        )
        for (const q of [-1, 1]) {
          const y = h * (0.22 + 0.1 * q),
            l = h * 0.15
          g.sheet(
            (u, v) => [q * (0.2 + u * l), y + Math.sin(u * 2.6) * l * 0.42 + (v - 0.5) * Math.sin(u * 3.14) * l * 0.42, 0.1 + u * 0.3],
            5,
            2,
            'leaf',
            { lu: [], lv: [0, 1], pen: { w: 2.2 } }
          )
        }
      },
      { jig: BEND, w: 2.4 }
    )
    wax(
      g,
      crayon,
      () => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + r.range(-0.1, 0.1),
            k = R * r.range(0.98, 1.14)
          g.at({ x: Math.sin(a) * k, y: h + Math.cos(a) * k, z: 0, roll: -a }, () =>
            g.blob(0, 0, 0, R * 0.4, R * 0.56, R * 0.15, petal, { rough: 0.1, seg: 9, freq: 0.7 })
          )
        }
        g.blob(0, h, 0.35, R * 0.66, R * 0.66, R * 0.24, 'yellow', { rough: 0.05, seg: 12 })
        if (happy)
          face(g, [0, h, 0.35], [R * 0.66, R * 0.66, R * 0.24], R * 0.13, {
            gap: R * 0.24,
            up: R * 0.16,
            mouth: R * 0.3,
            grin: R * 0.2,
            down: -R * 0.14
          })
      },
      { jig: BEND, w: 2.4 }
    )
  })
}

/** The road goes in at the front of the television and out at the back. It is showing the test card. */
export function telly(w, g, s) {
  const r = w.r
  w.onRoad(
    s,
    0,
    (h, p) => {
      const X = p.w / 2 + 3.2,
        T = 11.4,
        wood = 'tan',
        part = (o, fn, k = {}) =>
          g.object({ kind: 'wood', name: 'click', shard: 2.6, ...o }, () => wax(g, BROWN, fn, { w: 3, rank: 0, ...k }))
      part({ hp: 12, drag: 0.16, solid: { w: 3.4, d: 8, x: -X - 1.7, z: 0, h: 11 } }, () => {
        g.box(-X - 1.7, 0, 0, 3.4, T + 3.4, 8, wood, { skip: 'y- x+', top: wood })
        g.quad([-X, 0, 4], [-X, 0, -4], [-X, T, -4], [-X, T, 4], 'dark')
        g.line([-X, 0, 4.1], [-X, T - 1.4, 4.1])
      })
      const R = part({ hp: 12, drag: 0.2, solid: { w: 7.4, d: 8, x: X + 3.7, z: 0, h: 11 } }, () => {
        g.box(X + 3.7, 0, 0, 7.4, T + 3.4, 8, wood, { skip: 'y- x-', top: wood })
        g.quad([X, 0, -4], [X, 0, 4], [X, T, 4], [X, T, -4], 'dark')
        g.line([X, 0, 4.1], [X, T - 1.4, 4.1])
        for (const [y, c, k] of [
          [11.6, 'red', RED],
          [7.6, 'white', BLACK]
        ]) {
          g.blob(X + 3.8, y, 4.1, 1.5, 1.5, 0.7, c, { rough: 0.05, seg: 11 })
          g.line([X + 3.8, y, 4.9], [X + 4.6, y + 1, 4.8], { w: 3, kind: k })
          for (let i = 0; i < 8; i++) {
            const a = i * 0.785
            g.line([X + 3.8 + Math.sin(a) * 1.9, y + Math.cos(a) * 1.9, 4.15], [X + 3.8 + Math.sin(a) * 2.3, y + Math.cos(a) * 2.3, 4.15], {
              w: 2,
              kind: k
            })
          }
        }
        for (let i = 0; i < 6; i++) g.line([X + 1.6, 1.6 + i * 0.7, 4.15], [X + 6, 1.7 + i * 0.7, 4.15], { w: 2.2 })
      })
      part({ on: R, solid: false }, () => {
        g.box(0, T, 0, 2 * X, 3.4, 8, wood, { skip: 'x- x+' })
        for (const q of [-1, 1])
          g.face(
            q > 0
              ? [
                  [X, T, 4.05],
                  [X - 2.6, T, 4.05],
                  [X - 0.6, T - 0.7, 4.05],
                  [X, T - 2.4, 4.05]
                ]
              : [
                  [-X + 2.6, T, 4.05],
                  [-X, T, 4.05],
                  [-X, T - 2.4, 4.05],
                  [-X + 0.6, T - 0.7, 4.05]
                ],
            wood
          )
        g.path([
          [-X, T - 2.4, 4.12],
          [-X + 0.6, T - 0.7, 4.12],
          [-X + 2.6, T, 4.12],
          [X - 2.6, T, 4.12],
          [X - 0.6, T - 0.7, 4.12],
          [X, T - 2.4, 4.12]
        ])
        write(g, 'TV', X - 3.6, T + 0.8, 4.2, 1.9, { crayons: [RED, BLUE], w: 4 })
        write(g, 'MY SHOW', -4.4, T + 0.8, 4.2, 1.7, { crayons: [PURPLE, GREEN, ORANGE], w: 3.4 })
      })
      const C = ['white', 'yellow', 'sky', 'green', 'pink', 'red', 'blue', 'grey'],
        K = [BLACK, ORANGE, BLUE, GREEN, PURPLE, RED, BLUE, BLACK],
        n = 8,
        b = (2 * X) / n,
        ax = dir(g, [1, 0, 0])
      for (let i = 0; i < n; i++) {
        const x = -X + (i + 0.5) * b,
          id = g.object({ kind: 'glass', moving: true, solid: false, name: i % 3 ? glad(r) : 'channel 4', shard: 1.7 }, () =>
            wax(g, K[i], () => {
              g.quad([x - b / 2, 0.1, 1.5], [x + b / 2, 0.1, 1.5], [x + b / 2, T - 0.4, 1.5], [x - b / 2, T - 0.4, 1.5], C[i], {
                both: true
              })
              g.path(
                [
                  [x - b / 2 + 0.1, 0.3, 1.6],
                  [x - b / 2 + 0.15, T - 0.6, 1.6],
                  [x + b / 2 - 0.1, T - 0.5, 1.6],
                  [x + b / 2 - 0.12, 0.3, 1.6]
                ],
                { w: 2.4 }
              )
              for (let k = 0; k < 3; k++)
                zig(g, [x - b * 0.36, 2 + k * 3.4 + r(), 1.62], [x + b * 0.36, 2 + k * 3.4 + r(), 1.62], 3, 0.7, { w: 2 })
            })
          )
        w.mover(id, 'bar', {
          pivot: g.xf([x, T / 2, 1.5]),
          p: { x: ax, a: i * 1.3 },
          hit: { r: b * 0.8, h: 9, hp: 0.5, kind: 'glass', at: g.xf([x, 1.2, 1.5]) }
        })
      }
      for (const q of [-1, 1])
        w.mover(
          g.object({ kind: 'metal', moving: true, solid: false, detail: 0, name: 'aerial' }, () =>
            wax(
              g,
              BLACK,
              () => {
                pipe(
                  g,
                  [
                    [q * 0.8, T + 3.4, 0],
                    [q * 5.4, T + 10, 0]
                  ],
                  0.2,
                  'grey',
                  { seg: 5 }
                )
                g.blob(q * 5.5, T + 10.3, 0, 0.7, 0.7, 0.7, q > 0 ? 'red' : 'yellow', { seg: 9, rough: 0.04 })
              },
              { w: 2.2 }
            )
          ),
          'shake',
          { pivot: g.xf([q * 0.8, T + 3.4, 0]), p: { n: dir(g, [0, 0, 1]), a: q } }
        )
    },
    { yaw: Math.PI }
  )
}

export function beginning(w) {
  const g = w.s,
    r = w.r
  gate(w, g)
  by(w, 107, 1, 17, 0.8, () => house(w, g))
  telly(w, g, 131)
  {
    const n = w.road.at(90, 0, {}),
      near = { x: n.x, z: n.z }
    w.onRoad(166, 0, (h, p) => dinosaur(w, g, p.w / 2, near), { yaw: Math.PI })
  }
  by(w, 57, -1, 13, 1.2, () => {
    g.at({ x: 0, y: 0, z: 0, yaw: -0.7 }, () => dog(w, g))
    g.object({ kind: 'paper', solid: false, hp: 1e9 }, () =>
      wax(
        g,
        BROWN,
        () => {
          write(g, 'DOG', 0, 12.4, 0, 2.2, { w: 3.6, crayons: BROWN, rank: 0 })
          g.path(
            [
              [-0.2, 12, 0],
              [0.1, 10.4, 0]
            ],
            { w: 3 }
          )
          g.path(
            [
              [-0.5, 11, 0],
              [0.1, 10.3, 0],
              [0.7, 11.1, 0]
            ],
            { w: 3 }
          )
        },
        { jig: HOP }
      )
    )
  })
  const F = [
    ['red', RED],
    ['pink', PURPLE],
    ['orange', ORANGE],
    ['sky', BLUE],
    ['lilac', PURPLE],
    ['yellow', ORANGE]
  ]
  let i = 0
  for (const [s, side, gap, h] of [
    [84, -1, 6, 14],
    [94, -1, 11, 18.5],
    [106, -1, 5, 12.5],
    [117, -1, 13, 16],
    [76, -1, 17, 11],
    [30, -1, 9, 14.5]
  ]) {
    const f = F[i++ % F.length]
    by(w, s, side, gap, 0.35, () => flower(w, g, h, f[0], f[1], { n: r.int(6, 9) }))
  }
  by(w, 97, 1, 5.5, 0.5, () =>
    g.object({ kind: 'wood', hp: 3, drag: 0.02, name: 'thank you' }, () =>
      wax(g, BROWN, () => {
        pipe(
          g,
          [
            [0, 0, 0],
            [0.1, 3.4, 0]
          ],
          0.16,
          'tan',
          { seg: 5 }
        )
        card(g, 7, 2.6, 3, 'white', () => {
          write(g, 'DINO LIVES', 0, 1.35, 0.1, 0.95, { crayons: PURPLE, w: 2.2 })
          write(g, 'HERE', 0, 0.25, 0.1, 0.9, { crayons: PURPLE, w: 2.2 })
        })
      })
    )
  )
}
