// Panel 2. The harbour, at sundown: ships, a crane with a delivery, henchmen on strike, and a lair in the shape of a hat. It is secret; there is a sign.
import { black, BOTH, caption, card, cloud, disc, letters, mv, ONE, rect, shape, star } from './brush.js'
import { crate, door, lamp, pane } from './city.js'
import { paint } from './frames.js'
import { quay, SEA } from './land.js'
import { mix, CYAN, NAVY, ORANGE, RED, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
import { getsUp } from './giant.js'
const PINK = mix(0, 2, 1),
  BRICK = mix(0, 3, 2)

/** The lair of Baron Gutter: his own hat, a size or two up. */
function lair(w, u, v) {
  const g = w.s,
    [x, z] = at(u, v)
  let hat
  w.stand(x, z, 2.2, () => {
    const group = 9100,
      brim = g.object(
        {
          kind: 'cloth',
          hp: 12,
          drag: 0.12,
          group,
          moving: true,
          detail: 0,
          name: 'THE LAIR',
          solid: { w: 13, d: 13, x: 0, z: 0, y: 0, h: 1.4 },
          shard: 1.6
        },
        () => {
          g.lathe(
            [
              [6, 0],
              [7.7, 0.5],
              [8.1, 1.15],
              [7.6, 1.3],
              [5.4, 0.9]
            ],
            NAVY,
            { seg: 26, rings: [2], pen: { w: 3.4, rank: 0 } }
          )
        }
      ),
      lower = g.object(
        {
          kind: 'cloth',
          hp: 12,
          drag: 0.14,
          group,
          moving: true,
          detail: 0,
          on: brim,
          name: 'THE LAIR',
          solid: { w: 9.4, d: 9.4, x: 0, z: 0, y: 0.9, h: 5 }
        },
        () => {
          g.lathe(
            [
              [5.1, 0.8],
              [4.95, 2.2]
            ],
            NAVY,
            { seg: 22, rings: [], pen: { w: 2 } }
          )
          g.lathe(
            [
              [5.1, 2.2],
              [5.05, 4.6]
            ],
            RED,
            { seg: 22, rings: [0, 1], pen: { w: 3, rank: 0 } }
          )
          g.lathe(
            [
              [4.9, 4.6],
              [4.8, 6]
            ],
            NAVY,
            { seg: 22, rings: [], pen: { w: 2 } }
          )
          g.at(0, 0.9, 4.75, 0, () => door(g, g.r, 0, 0, { w: 1.9, h: 3, color: YEL, step: false }))
        }
      ),
      crown = g.object(
        { kind: 'cloth', hp: 12, drag: 0.1, group, moving: true, on: lower, solid: false, name: 'THE LAIR', detail: 0 },
        () => {
          g.lathe(
            [
              [4.8, 6],
              [4.9, 11],
              [5.5, 14.4],
              [5.2, 14.7],
              [0, 14.3]
            ],
            NAVY,
            { seg: 22, rings: [2], pen: { w: 3.4, rank: 0 } }
          )
          for (const [a, y] of [
            [-0.55, 7.6],
            [0.1, 9.4],
            [0.75, 7.6],
            [2.6, 8.4],
            [-2.2, 9],
            [3.7, 10.5]
          ])
            g.at({ x: Math.sin(a) * 4.98, y, z: Math.cos(a) * 4.98, yaw: a }, () => {
              g.material('lamp', () =>
                g.face(
                  disc(0, 0, 0.72, 14).map(([p, q]) => [p, q, 0.06]),
                  YEL,
                  ONE
                )
              )
              g.circle([0, 0, 0.1], 0.74, { axis: 'z', seg: 14, w: 3, rank: 0, over: 0 })
              g.line([0, -0.7, 0.1], [0, 0.7, 0.1], { w: 2, rank: 1 })
            })
        }
      )
    // the sign is as big as the secret
    const sign = g.object({ kind: 'metal', hp: 6, moving: true, on: crown, solid: false, name: 'SECRET', detail: 0 }, () =>
      g.at({ x: 0, y: 14.6, z: 0, yaw: -0.5 }, () => {
        for (const q of [-2.6, 2.6]) g.line([q, 0, 0], [q, 2.4, 0], { w: 4, rank: 0 })
        caption(g, ['SECRET', 'LAIR'], 1.7, { color: YEL, pad: 1 })
        card(g, () =>
          shape(
            g,
            [
              [-1.2, 6.2],
              [1.2, 6.2],
              [1.2, 8.6],
              [2.6, 8.6],
              [0, 11.2],
              [-2.6, 8.6],
              [-1.2, 8.6]
            ]
              .map(([x, y]) => [x, 17.4 - y])
              .map(([x, y]) => [x + 6.4, y - 1.4]),
            0,
            RED,
            { w: 3 }
          )
        )
      })
    )
    hat = [brim, lower, crown, sign]
  })
  getsUp(w, hat, u, v)
}
/** A ship seen from the quay. It is not a thing that can break, and throws no shadow: that would black out half the road. Local: bow to the right, x along it. */
function ship(g, r, { L = 38, name, hull = NAVY, k = 1 }) {
  {
    const B = 4.2 * k,
      H = 5.4 * k,
      deck = [
        [-L / 2, -B],
        [L * 0.3, -B],
        [L / 2, 0],
        [L * 0.3, B],
        [-L / 2, B]
      ],
      foot = deck.map(([x, z]) => [x * 0.94 - 0.6, z * 0.8])
    for (let i = 0; i < 5; i++) {
      const a = deck[(i + 1) % 5],
        b = deck[i],
        c = foot[i],
        d = foot[(i + 1) % 5]
      g.quad(
        [c[0], -1, c[1]],
        [d[0], -1, d[1]],
        [a[0], H + (i === 1 || i === 2 ? 1.4 : 0), a[1]],
        [b[0], H + (i === 2 || i === 3 ? 1.4 : 0), b[1]],
        hull,
        { shard: 3.4, both: true }
      )
      g.line([a[0], H + (i === 1 || i === 2 ? 1.4 : 0), a[1]], [b[0], H + (i === 2 || i === 3 ? 1.4 : 0), b[1]], { w: 3, rank: 0 })
    }
    g.face(deck.map(([x, z]) => [x, H - 0.8, z]).reverse(), WHITE, { shard: 6 })
    for (const q of [1, -1])
      g.quad([-L / 2, 0.4, q * B * 0.86], [L * 0.3, 0.4, q * B * 0.86], [L * 0.3, 1.5, q * B * 0.9], [-L / 2, 1.5, q * B * 0.9], RED, {
        shard: 5,
        both: true
      })
    g.at(L * 0.12, H - 2.2, B * 0.98, 0, () => card(g, () => letters(g, name, 0, 0, 0.25, 1.2 * k, { w: 3, rank: 0, kind: 3, color: 0 })))
    g.box(-L * 0.3, H - 0.8, 0, L * 0.26, 4.4 * k, B * 1.4, WHITE, { shard: 4, pen: { w: 2.6, rank: 0 } })
    g.box(-L * 0.28, H - 0.8 + 4.4 * k, 0, L * 0.18, 2.2 * k, B * 1.2, WHITE, { shard: 4, pen: { w: 2.6, rank: 0 } })
    black(g, () => {
      for (const q of [1, -1])
        for (let i = 0; i < 5; i++)
          rect(g, -L * 0.39 + i * L * 0.042, H + 1.4, -L * 0.39 + i * L * 0.042 + 0.9, H + 2.4, q * B * 0.71, 0, BOTH)
    })
    g.at({ x: -L * 0.3, y: H - 0.8 + 6.6 * k, z: 0, roll: 0.12 }, () => {
      g.lathe(
        [
          [1.3, 0],
          [1.3, 4.2 * k],
          [1.5, 4.6 * k],
          [0, 4.5 * k]
        ],
        RED,
        { seg: 12, rings: [0, 1, 2], pen: { w: 2.6, rank: 0 } }
      )
      g.lathe(
        [
          [1.34, 2.4 * k],
          [1.34, 3.4 * k]
        ],
        WHITE,
        { seg: 12, rings: [0, 1], pen: { w: 2 } }
      )
    })
    g.line([L * 0.16, H - 0.8, 0], [L * 0.16, H + 11 * k, 0], { w: 4, rank: 0 })
    g.line([L * 0.16, H + 8 * k, 0], [L * 0.36, H + 4 * k, 0], { w: 2.6, rank: 0 })
    g.path(
      [
        [-L * 0.3, H + 10 * k, 0],
        [L * 0.16, H + 10.6 * k, 0],
        [L * 0.48, H + 1.4, 0]
      ],
      { w: 1.6, rank: 1 }
    )
  }
}
/** A shed with a roof like an open book. */
function shed(w, x, z, yaw, { W = 20, d = 14, h = 7, color, name }) {
  const g = w.s,
    r = w.r,
    group = (w.sheds = (w.sheds || 9200) + 1)
  w.stand(x, z, yaw, () => {
    const a = g.object({ kind: 'wood', hp: 9, drag: 0.12, group, name: 'WAREHOUSE', solid: { w: W, d, x: 0, z: -d / 2, y: 0, h } }, () => {
      g.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, h, 0], [-W / 2, h, 0], color, { shard: 2.2 })
      for (const q of [-1, 1])
        g.at({ x: (q * W) / 2, y: 0, z: -d / 2, yaw: (q * Math.PI) / 2 }, () =>
          g.quad([-d / 2, 0, 0], [d / 2, 0, 0], [d / 2, h, 0], [-d / 2, h, 0], color, { shard: 3 })
        )
      black(g, () => rect(g, -W * 0.18, 0, W * 0.18, h * 0.66, 0.05, 0))
      g.quad([-W * 0.18, 0, 0.12], [-W * 0.02, 0, 0.5], [-W * 0.02, h * 0.64, 0.5], [-W * 0.18, h * 0.64, 0.12], WHITE, BOTH)
      g.path(
        [
          [-W * 0.18, 0, 0.14],
          [-W * 0.02, 0, 0.52],
          [-W * 0.02, h * 0.64, 0.52],
          [-W * 0.18, h * 0.64, 0.14]
        ],
        { closed: true, w: 2.6, rank: 0 }
      )
      for (const q of [-1, 1]) for (const k of [0.29, 0.41]) pane(g, r, q * W * k, 2.2, 1.6, 1.8, 0.05)
      for (let i = 0; i <= 8; i++) g.line([-W / 2 + (W * i) / 8, h * 0.72, 0.04], [-W / 2 + (W * i) / 8, h, 0.04], { w: 1.6, rank: 2 })
      for (const q of [-W / 2, W / 2]) g.line([q, 0, 0.05], [q, h, 0.05], { w: 3, rank: 0 })
    })
    g.object({ kind: 'metal', hp: 9, on: a, group, solid: false, name: 'ROOF', detail: 0 }, () => {
      g.extrude(
        [
          [-W / 2 - 0.6, h],
          [W / 2 + 0.6, h],
          [0, h + W * 0.2]
        ],
        -d - 0.4,
        0.5,
        WHITE,
        { shard: 3, sides: [WHITE, RED, RED], cap: color, pen: { w: 3, rank: 0 } }
      )
      g.at(0, h + 0.5, 0.56, 0, () => letters(g, name, 0, 0, 0, Math.min(1.5, (W * 0.72) / name.length), { w: 3.4, rank: 0, kind: 3 }))
    })
  })
}
/** A crane that stands over the quay with its delivery hanging over the road. */
function crane(w, u, v) {
  const g = w.s,
    [x, z] = at(u, v)
  w.stand(x, z, Math.PI, () => {
    {
      const pen = { w: 4.2, rank: 0, over: 0 }
      for (const q of [-1, 1])
        for (const k of [-1, 1])
          g.tube(
            [
              [q * 2.6, 0, k * 1.8],
              [q * 1.5, 9, k * 1.1]
            ],
            0.34,
            YEL,
            { seg: 6, lines: 1 }
          )
      for (const q of [-1, 1]) g.line([q * 2.4, 1.6, 1.8], [-q * 1.6, 8.4, 1.1], pen)
      g.box(0, 9, 0, 4.6, 3.4, 4, RED, { shard: 3, pen: { w: 3, rank: 0 }, skip: '' })
      black(g, () => rect(g, -1.3, 10.2, 1.6, 11.7, 2.03, 0))
      const J = [
        [0, 11.6, 1.4],
        [0, 25, 14]
      ]
      for (const q of [-0.7, 0.7])
        g.tube(
          [
            [q, J[0][1], J[0][2]],
            [q * 0.4, J[1][1], J[1][2]]
          ],
          0.24,
          YEL,
          { seg: 5, lines: 1 }
        )
      for (let i = 0; i < 9; i++) {
        const a = i / 9,
          b = (i + 1) / 9,
          P = (t, q) => [q * (0.7 - 0.42 * t), J[0][1] + (J[1][1] - J[0][1]) * t, J[0][2] + (J[1][2] - J[0][2]) * t]
        g.line(P(a, i % 2 ? 1 : -1), P(b, i % 2 ? -1 : 1), { w: 2.6, rank: 0, over: 0 })
      }
      g.path(
        [
          [0, 12.4, -1.9],
          [0, 17, 0.6],
          [0, 25, 14]
        ],
        { w: 2, rank: 0 }
      )
      for (const q of [-1, 1]) {
        const m = g.xf([q * 2.6, 0, 0])
        w.wall({ x: m[0], z: m[2], r: 0.7, y0: -2, y1: 8 })
      }
    }
    g.at(0, 25, 14, 0, () => {
      const id = mv(
        g,
        'wood',
        'DOOM',
        () => {
          g.line([0, 0, 0], [0, -11, 0], { w: 2.6, rank: 0, over: 0 })
          for (const [a, b] of [
            [-1.7, -1.7],
            [1.7, -1.7],
            [1.7, 1.7],
            [-1.7, 1.7]
          ])
            g.line([0, -11, 0], [a, -13, b], { w: 2, rank: 0, over: 0 })
          g.box(0, -16.6, 0, 4.2, 3.6, 4.2, ORANGE, { shard: 2, pen: { w: 3.4, rank: 0 }, skip: '' })
          for (let i = 0; i < 4; i++)
            g.at(0, 0, 0, (i * Math.PI) / 2, () => {
              letters(g, 'DOOM', 0, -14.9, 2.16, 1.15, { w: 3.4, rank: 0, kind: 3 })
              letters(g, 'THIS WAY UP', 0, -16.1, 2.16, 0.46, { w: 1.8, rank: 1, kind: 3 })
            })
        },
        { hp: Infinity }
      )
      const p = g.xf([0, 0, 0])
      w.mover(id, 'swing', {
        pivot: p,
        p: { n: [1, 0, 0.15], a: 0.16, w: 0.8, k: 0.5 },
        trigger: { x: p[0], z: p[2], r: 16, speed: 8, again: 9, sound: 'creak' }
      })
    })
  })
}
/** The Baron's hand, out of the next panel, after whatever goes by. */
function hand(w) {
  const g = w.s,
    p = w.road.at(M.pier + 18, 0, {}),
    glove = WHITE,
    trigger = { x: p.x, z: p.z + 4, r: 17, speed: 6, again: 7, sound: 'whoosh', pop: 'MISSED', score: 60 }
  g.at({ x: -235.6, y: 15, z: p.z, yaw: Math.PI / 2, pitch: 0.2, scale: 1.45 }, () => {
    const dir = ((a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]])(g.xf([0, 0, 0]), g.xf([0, 0, 1])),
      part = (fn, k, knuckle) => {
        const id = mv(g, 'cloth', 'THE BARON’S HAND', fn, { hp: Infinity }),
          a = g.xf([0, 0, 0]),
          b = g.xf([1, 0, 0])
        w.mover(id, 'grab', {
          pivot: knuckle ? g.xf(knuckle) : g.xf([0, 0, 5]),
          range: 200,
          trigger: knuckle ? { ...trigger, sound: null, pop: null, score: 0 } : trigger,
          p: { d: dir, n: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], k }
        })
      }
    // the hole it came through
    card(g, () => shape(g, star(13, 5.6, 0.7, 0.2, g.r), 0.35, WHITE, { w: 4 }))
    part(() => {
      g.tube(
        [
          [0, 0, -3],
          [0, 0, 2.6]
        ],
        [2.4, 2.1],
        mix(2, 3, 0),
        { seg: 14, lines: 0 }
      )
      g.lathe([[0, 0]], glove, { lines: false })
      g.at({ x: 0, y: 0, z: 2.4, pitch: Math.PI / 2 }, () =>
        g.lathe(
          [
            [2.5, 0],
            [2.7, 0.5],
            [2.5, 1],
            [2, 1.05]
          ],
          glove,
          { seg: 16, rings: [0, 1, 2], pen: { w: 3, rank: 0 } }
        )
      )
      g.blob(0, 0.1, 6, 2.9, 1.9, 3.1, glove, { seg: 14, rough: 0.02 })
      for (const q of [-0.8, 0, 0.8]) g.line([q, 1.95, 4.6], [q * 1.1, 1.9, 7], { w: 3, rank: 0 })
    }, 0)
    for (let i = 0; i < 4; i++) {
      const x = -2 + i * 1.34,
        L = [2.7, 3.3, 3.2, 2.4][i]
      part(
        () =>
          g.tube(
            [
              [x, 0.3, 8],
              [x * 1.12, 0.5, 8 + L * 0.55],
              [x * 1.16, -0.4, 8 + L],
              [x * 1.16, -1.9, 8 + L * 1.2]
            ],
            [0.78, 0.76, 0.72, 0.6],
            glove,
            { seg: 9, lines: 0 }
          ),
        1 + i * 0.12,
        [x, 0.3, 8]
      )
    }
    part(
      () =>
        g.tube(
          [
            [2.2, -0.4, 5],
            [3.7, -0.6, 6.4],
            [3.9, -1.3, 8.1]
          ],
          [0.9, 0.84, 0.66],
          glove,
          { seg: 9, lines: 0 }
        ),
      -0.6,
      [2.2, -0.4, 5]
    )
  })
}
export function harbour(w) {
  const g = w.s,
    r = w.r.fork('harbour')
  // ---- painted: the sun going down behind the sea, and roofs on the other sides
  paint(w, 'harbour', 'top', (g, L) => {
    rect(g, -L, -20, L, 2, 0, CYAN, { shard: 16 })
    const sun = [-26, 2]
    g.face(
      Array.from({ length: 29 }, (_, i) => [sun[0] + Math.cos((i / 28) * Math.PI) * 25, sun[1] + Math.sin((i / 28) * Math.PI) * 25, 0.05]),
      YEL,
      { shard: 9 }
    )
    for (let i = 0; i < 5; i++) {
      const y = 3.6 + i * 3.1,
        half = Math.sqrt(Math.max(0, 25 * 25 - (y - 2) ** 2)) + 0.5
      rect(g, sun[0] - half, y, sun[0] + half, y + 1.7 - i * 0.28, 0.1, PINK, { shard: 14 })
    }
    for (let i = 0; i < 16; i++) {
      const y = 0.9 - (i % 6) * 0.6,
        x = sun[0] + (r() - 0.5) * 60,
        l = 2 + r() * 7
      rect(g, x - l, y, x + l, y + 0.22, 0.12, WHITE)
    }
    g.line([-L, 2, 0.15], [L, 2, 0.15], { w: 3, rank: 0 })
    for (const [x, k] of [
      [34, 1],
      [64, 0.7],
      [-74, 0.8]
    ])
      black(g, () => {
        g.face(
          [
            [x - 9 * k, 2, 0.2],
            [x + 9 * k, 2, 0.2],
            [x + 11 * k, 4.4 * k + 2, 0.2],
            [x - 10 * k, 4 * k + 2, 0.2]
          ],
          0,
          ONE
        )
        rect(g, x - 6 * k, 2 + 3 * k, x - 1 * k, 2 + 7 * k, 0.2, 0)
        rect(g, x - 4.6 * k, 2 + 7 * k, x - 2.8 * k, 2 + 11 * k, 0.2, 0)
      })
    for (const [x, y, a, b] of [
      [46, 30, 26, 6],
      [-70, 36, 30, 7]
    ])
      shape(g, cloud(x, y, a, b, r, 6), 0.2, mix(0, 1, 0), { w: 3 })
  })
  const bars = (g, L, n, y0) =>
    black(g, () => {
      // evening cloud, laid in with the side of the brush
      for (let i = 0; i < n; i++) {
        const y = y0 + (i / n) * (52 - y0) + r.range(-1.5, 1.5),
          x = r.range(-L, L),
          l = r.range(16, 44),
          h = r.range(0.5, 1.7),
          P = Array.from({ length: 9 }, (_, k) => [x - l + (k / 8) * 2 * l, y + h * Math.sin((k / 8) * Math.PI) * (0.7 + 0.5 * r())])
        g.face(
          [
            ...P.map(([a, b]) => [Math.max(-L, Math.min(L, a)), b, 0.16]).reverse(),
            ...P.slice(1, -1).map(([a, b]) => [Math.max(-L, Math.min(L, a)), 1.7 * y - 0.7 * b, 0.16])
          ].reverse(),
          0,
          { shard: 20 }
        )
      }
    })
  paint(w, 'harbour', 'top', (g, L) => bars(g, L, 11, 27))
  for (const side of ['right', 'bottom', 'left'])
    paint(w, 'harbour', side, (g, L, free) => {
      bars(g, L, 9, 21)
      for (let x = -L; x < L - 4; ) {
        const W = r.range(9, 17),
          h = r.range(6, 15),
          b = Math.min(L, x + W)
        if (!free(x, b)) {
          x += 3
          continue
        }
        g.face(
          [
            [x, -2, 0],
            [b, -2, 0],
            [b, h, 0],
            [(x + b) / 2, h + 3.4, 0],
            [x, h, 0]
          ],
          BRICK,
          ONE
        )
        black(g, () => {
          g.face(
            [
              [(x + b) / 2 + 1, -2, 0.05],
              [b, -2, 0.05],
              [b, h, 0.05],
              [(x + b) / 2 + 1, h + 2.8, 0.05]
            ],
            0,
            ONE
          )
          for (let i = 0; i < 2; i++) rect(g, x + 1 + i * 2.2, h - 3, x + 2.2 + i * 2.2, h - 1.2, 0.05, 0)
        })
        g.path(
          [
            [x, 0, 0.1],
            [x, h, 0.1],
            [(x + b) / 2, h + 3.4, 0.1],
            [b, h, 0.1],
            [b, 0, 0.1]
          ],
          { w: 3, rank: 0 }
        )
        x += W * r.range(0.95, 1.3)
      }
    })
  // ---- the edge of the quay
  for (let u = 8.6; u < 236; u += 25.3) {
    const [x, z] = at(u + 12.75, 128)
    g.at(x, 0, z, 0, () => {
      g.quad([12.75, SEA - 0.8, 0.5], [-12.75, SEA - 0.8, 0.5], [-12.75, 0.35, 0.5], [12.75, 0.35, 0.5], WHITE, { shard: 4, both: true })
      g.quad([12.75, 0.35, 0.5], [-12.75, 0.35, 0.5], [-12.75, 0.35, -0.6], [12.75, 0.35, -0.6], WHITE, { shard: 4, both: true })
      g.quad([-12.75, 0, -0.6], [12.75, 0, -0.6], [12.75, 0.35, -0.6], [-12.75, 0.35, -0.6], WHITE, { shard: 4 })
      for (const q of [-0.6, 0.5]) g.line([-12.75, 0.36, q], [12.75, 0.36, q], { w: 2.8, rank: 0 })
      for (let i = 0; i < 6; i++) g.line([-12 + i * 4.4, 0.36, -0.6], [-12 + i * 4.4, 0.36, 0.5], { w: 1.6, rank: 1 })
    })
  }
  const wall = at(122, 128.2)
  w.wall({ x: wall[0], z: wall[1], w: 228, d: 0.8, yaw: 0, y0: -3, y1: 1.2 })
  // ---- on the water
  const float = (u, v, yaw, fn) => ((p) => g.at(p[0], SEA, p[1], yaw, fn))(at(u, v))
  float(40, 137, Math.PI, () => ship(g, r, { L: 46, name: 'S.S. PLOT TWIST' }))
  float(168, 141, Math.PI, () => ship(g, r, { L: 30, name: 'THE UNSINKABLE II', hull: CYAN, k: 0.8 }))
  for (let i = 0; i < 3; i++)
    float(92 + i * 9, 135 + i * 3, 0, () => {
      const id = mv(g, 'cloth', 'FIN', () => {
        g.extrude(
          [
            [-1.1, -0.6],
            [0.9, -0.6],
            [0.55, 0.3],
            [0.35, 1.5],
            [-0.3, 0.9]
          ].map(([a, b]) => [a * 1.5, b * 1.5]),
          -0.12,
          0.12,
          NAVY,
          { smooth: true, shard: 9, pen: { w: 2.6, rank: 0 } }
        )
      })
      w.mover(id, 'shark', { p: { r: 5.5 + i * 1.3, v: 0.5 - i * 0.07, a: i * 2.1 }, range: 150 })
    })
  // ---- on the land
  crane(w, 96, 125.2)
  lair(w, 193.2, 94.8)
  for (const [u, v, yaw, o] of [
    [36, 78, 0, { W: 22, color: RED, name: 'WAREHOUSE' }],
    [66, 62, 0, { W: 20, color: ORANGE, name: 'WHEREHOUSE' }],
    [104, 78, 0.06, { W: 24, d: 16, h: 8, color: BRICK, name: 'NOT A LAIR' }],
    [160, 80, 0, { W: 17, d: 13, color: YEL, name: 'FISH, ETC.' }]
  ])
    shed(w, ...at(u, v), yaw, o)
  hand(w)
  // crates with things in them, in heaps and alone
  const goods = ['DOOM', 'CAPES', 'FOG', 'GLUE', 'BEARDS', 'EVIL', 'BUNS']
  for (const [s, side, n] of [
    [188, 1, 4],
    [218, 1, 6],
    [250, -1, 7],
    [284, 1, 5],
    [M.swing + 8, 1, 5],
    [M.lair + 36, 1, 4],
    [M.pier + 26, 1, 5]
  ])
    for (let i = 0; i < n; i++) {
      const p = w.road.at(s + r.range(-4, 4), 0, {}),
        d = side * (p.w / 2 + 2 + r() * 3.4),
        x = p.x + Math.cos(p.yaw) * d,
        z = p.z - Math.sin(p.yaw) * d
      if (quay(x, z) > 1.4 && w.claim(x, z, 0.9, 0.6))
        w.stand(x, z, r() * 6, () => crate(g, r, r.range(0.8, 1.35), r.chance(0.6) ? r.pick(goods) : ''))
    }
  for (const [s, q] of [
    [198, 1],
    [236, 1],
    [272, 1],
    [M.swing + 24, 1],
    [190, -1],
    [226, -1],
    [266, -1],
    [M.pier + 12, -1],
    [M.pier + 40, -1]
  ])
    w.beside(s, q, 2, () => lamp(g, true))
}
