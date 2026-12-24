// The Page Turner, a machine by Baron Gutter: himself, forty metres tall. For two laps he keeps his head down, and all there is to see is a hat with a sign on it.
// On the last lap he gets up. He leans on the page and it buckles across the road; he holds it up from below in outer space; and on the last roofs he starts to turn it over, with everybody still on it.
// Every part is drawn where it is when he is up, and goes there by the clock (getup, crease, curl in life.js).
import { STUFF } from '../../ink/dots.js'
import { black, BOTH, card, disc, flat, mv, ONE, rect } from './brush.js'
import { mix, NAVY, RED, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
const LILAC = mix(1, 1, 0),
  BRASS = mix(0, 1, 3)
/** How high the head stands when he is up: that much the hat has to rise. */
export const TALLNESS = 12.8
const last = (w, s, r, o) => {
    const p = w.road.at(s, 0, {})
    return { x: p.x, z: p.z, r, lap: 'last', ...o }
  },
  /** the same moment, for the other parts: one of them makes the noise */
  quiet = (g) => ({ x: g.x, z: g.z, r: g.r, lap: g.lap }),
  /** the unit vector a turn about the frame's own axis goes round */
  axis = (g, v) => {
    const a = g.xf([0, 0, 0]),
      b = g.xf(v),
      l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]
  }

/** The Baron's features, seen from the front (+Z). Neck at y = 0. whole: how the parts that belong together become one thing that moves */
function face(g, part) {
  part('head', () => {
    // a collar like two sails, and a coat
    g.lathe(
      [
        [9.4, -7],
        [9, -2.4],
        [7.4, 0.4],
        [4.2, 2]
      ],
      NAVY,
      { seg: 22, rings: [2], pen: { w: 3.4, rank: 0 } }
    )
    for (const q of [-1, 1]) {
      g.face(
        [
          [q * 0.6, 0.6, 7.2],
          [q * 5.4, 0.8, 5.4],
          [q * 7.8, 6.4, 1.6],
          [q * 4, 4.6, 5]
        ],
        WHITE,
        BOTH
      )
      g.path(
        [
          [q * 0.6, 0.6, 7.25],
          [q * 5.4, 0.8, 5.45],
          [q * 7.8, 6.4, 1.65],
          [q * 4, 4.6, 5.05]
        ],
        { closed: true, w: 3.4, rank: 0 }
      )
    }
    flat(g, () => {
      for (let i = 0; i < 3; i++) g.blob(0, -1.4 - i * 1.7, 8.7 + i * 0.2, 0.55, 0.55, 0.3, BRASS, { seg: 9, rough: 0 })
    })
    // the face is riveted plate
    g.lathe(
      [
        [3.4, 1.4],
        [4.4, 3],
        [5, 6.4],
        [5.05, 10],
        [4.85, 13]
      ],
      LILAC,
      { seg: 24, rings: [3], pen: { w: 2.4 } }
    )
    for (const a of [-0.95, 0.95, -1.7, 1.7]) {
      g.path(
        [3, 5, 8, 11, 12.8].map((y) => [Math.sin(a) * 5.12 * (y < 4 ? 0.9 : 1), y, Math.cos(a) * 5.12 * (y < 4 ? 0.9 : 1)]),
        { w: 2.4, rank: 0, over: 0 }
      )
      black(g, () => {
        for (let i = 0; i < 6; i++)
          g.blob(Math.sin(a + 0.1) * 5.05, 4 + i * 1.6, Math.cos(a + 0.1) * 5.05, 0.17, 0.17, 0.17, 0, { seg: 5, rough: 0 })
      })
    }
    // one eye behind glass as big as a window, one that has seen enough
    g.at({ x: 2.1, y: 9, z: 4.7, yaw: 0.36 }, () => {
      g.at({ x: 0, y: 0, z: 0, pitch: Math.PI / 2 }, () =>
        g.lathe(
          [
            [1.75, -0.3],
            [2.1, 0.1],
            [2.1, 0.55],
            [1.7, 0.6]
          ],
          BRASS,
          { seg: 20, rings: [1, 2, 3], pen: { w: 2.6, rank: 0 } }
        )
      )
      g.material('lamp', () =>
        g.face(
          disc(0, 0, 1.72, 20).map(([x, y]) => [x, y, 0.5]),
          YEL,
          ONE
        )
      )
      black(g, () =>
        g.face(
          disc(-0.25, -0.2, 0.62, 12).map(([x, y]) => [x, y, 0.56]),
          0,
          ONE
        )
      )
      g.path(
        Array.from({ length: 9 }, (_, i) => [1.6 + i * 0.35, -1.4 - Math.sin((i / 8) * 2.4) * 2.6, 0.3 - i * 0.5]),
        { w: 3, rank: 0, over: 0 }
      )
    })
    g.at({ x: -2.1, y: 8.9, z: 4.75, yaw: -0.36 }, () => {
      card(g, () =>
        g.face(
          disc(0, 0, 1.15, 16).map(([x, y]) => [x, y * 0.8, 0.12]),
          WHITE,
          ONE
        )
      )
      black(g, () => {
        g.face(
          disc(0.3, -0.12, 0.5, 11).map(([x, y]) => [x, y, 0.18]),
          0,
          ONE
        )
        g.face(
          [
            [-1.5, 0.75, 0.2],
            [1.5, 0.1, 0.2],
            [1.6, 0.8, 0.2],
            [-1.4, 1.75, 0.2]
          ],
          0,
          BOTH
        )
      })
    })
    black(g, () =>
      g.at({ x: 2.1, y: 9, z: 4.9, yaw: 0.36 }, () =>
        g.face(
          [
            [-1.8, 1.7, 0.7],
            [1.9, 2.7, 0.7],
            [1.7, 3.7, 0.7],
            [-1.9, 2.4, 0.7]
          ],
          0,
          BOTH
        )
      )
    )
    // a nose with a drip on it
    g.tube(
      [
        [0, 9.6, 4.8],
        [0, 8, 6.9],
        [0, 6.6, 7.9],
        [0, 6, 7.4]
      ],
      [0.7, 1.05, 1.15, 0.7],
      RED,
      { seg: 11, lines: 0 }
    )
  })
  part('jaw', () => {
    black(g, () => g.box(0, 3.1, 4.5, 4.2, 1.9, 0.9, 0, { shard: 9, lines: false }))
    card(g, () => {
      for (let i = 0; i < 6; i++) rect(g, -1.9 + i * 0.64, 3.4 + (i % 2) * 0.1, -1.36 + i * 0.64, 4.8, 5, WHITE)
    })
  })
  for (const q of [-1, 1])
    part(q < 0 ? 'left' : 'right', () => {
      const P = Array.from({ length: 10 }, (_, i) => {
        const t = i / 9
        return [q * (0.3 + t * 8.2 - Math.max(0, t - 0.75) * 9), 5.6 - Math.sin(t * 2.2) * 1.5 + Math.max(0, t - 0.55) * 9, 6.4 - t * 2.4]
      })
      black(g, () =>
        g.tube(
          P,
          P.map((_, i) => 1.15 - i * 0.105),
          0,
          { seg: 8, lines: 0 }
        )
      )
    })
}
/** A glove, palm down, fingers along +Z. bend: how far each finger is curled */
function glove(g, bend = 0.4) {
  g.at({ x: 0, y: 0, z: 0, pitch: Math.PI / 2 }, () =>
    g.lathe(
      [
        [2.5, -3],
        [2.8, -2.4],
        [2.6, -1.4],
        [2, -1.2]
      ],
      WHITE,
      { seg: 16, rings: [0, 1, 2], pen: { w: 3, rank: 0 } }
    )
  )
  g.blob(0, 0.3, 1.8, 3, 1.8, 3.3, WHITE, { seg: 15, rough: 0.02 })
  for (const q of [-0.8, 0, 0.8]) g.line([q, 2.1, 0.6], [q * 1.15, 2, 3], { w: 3.4, rank: 0 })
  for (let i = 0; i < 4; i++) {
    const x = -2.1 + i * 1.4,
      L = [3, 3.7, 3.6, 2.7][i],
      c = Math.cos(bend),
      s = Math.sin(bend)
    g.tube(
      [
        [x, 0.4, 4],
        [x * 1.14, 0.55, 4 + L * 0.5],
        [x * 1.2, 0.5 - s * L * 0.35, 4 + L * (0.5 + 0.45 * c)],
        [x * 1.2, 0.2 - s * L * 0.8, 4 + L * (0.5 + 0.7 * c)]
      ],
      [0.86, 0.84, 0.78, 0.6],
      WHITE,
      { seg: 9, lines: 0 }
    )
  }
  g.tube(
    [
      [2.3, 0, 0.8],
      [4.1, -0.2, 2.2],
      [4.4, -0.7, 4.2]
    ],
    [0.98, 0.92, 0.7],
    WHITE,
    { seg: 9, lines: 0 }
  )
}
/** A sleeve from a to b by way of m, thick as a silo. */
const sleeve = (g, P, r = 2.5) =>
  g.tube(
    P,
    P.map((_, i) => r * (1 - (i / P.length) * 0.22)),
    NAVY,
    { seg: 13, lines: 0 }
  )

/** The page gives under him: a fold across the road, exactly as high as the ramp that comes with it (src/race/ramps.js: a round foot, then straight). Returns the steps to add to a trigger. */
function crease(w, s, { len = 9, rise = 1.5, wide = 17.5, trigger, after }) {
  const g = w.s,
    p = w.road.at(s, 0, {}),
    f = 0.5,
    up = (t) => (rise * (t < f ? (t * t) / (2 * f) : t - f / 2)) / (1 - f / 2)
  g.at(p.x, p.y, p.z, p.yaw, () => {
    const id = mv(
      g,
      'paper',
      'THE PAGE',
      () => {
        const n = 7,
          X = wide / 2
        card(g, () => {
          for (let i = 0; i < n; i++) {
            const a = i / n,
              b = (i + 1) / n
            g.quad(
              [X, up(a) + 0.02, a * len],
              [-X, up(a) + 0.02, a * len],
              [-X, up(b) + 0.02, b * len],
              [X, up(b) + 0.02, b * len],
              WHITE,
              { shard: 6 }
            )
            for (const x of [-X, X])
              g.quad([x, -0.4, a * len], [x, -0.4, b * len], [x, up(b), b * len], [x, up(a), a * len], WHITE, { shard: 6, both: true })
          }
        })
        g.quad([X, 0, len + 0.9], [-X, 0, len + 0.9], [-X, rise, len], [X, rise, len], mix(1, 0, 0), { shard: 4, both: true })
        for (const t of [0.02, 0.45, 0.72, 1])
          g.path(
            Array.from({ length: 9 }, (_, i) => [
              (i / 8 - 0.5) * wide,
              up(t) + 0.06,
              t * len + (t < 1 && t > 0.1 ? Math.sin(i * 2.1 + t * 9) * 0.35 : 0)
            ]),
            { w: t === 1 ? 5 : 2.6, rank: 0, over: 0 }
          )
        black(g, () => {
          for (let i = 0; i < 5; i++)
            g.face(
              [
                [-X + 1.6 + i * 3.6, up(0.86) + 0.05, len * 0.86],
                [-X + 3.6 + i * 3.6, up(0.86) + 0.05, len * 0.86],
                [-X + 2.6 + i * 3.6, up(0.99) + 0.06, len * 0.985]
              ].reverse(),
              0,
              BOTH
            )
        })
      },
      { hp: Infinity }
    )
    w.mover(id, 'crease', { p: { t0: after, h: rise + 0.6 }, range: 240, trigger })
  })
  return { after, ramp: { x: p.x, z: p.z, y: p.y, yaw: p.yaw, len, w: wide, rise, foot: f, life: 90, look: 'none' } }
}

/** First act: the lair stands up. hat: the ids of the lair (harbour.js). */
export function getsUp(w, hat, u, v) {
  const g = w.s,
    [x, z] = at(u, v),
    yaw = 1.42,
    wake = last(w, M.quay + 14, 15, {
      sound: 'waking',
      pop: 'OCCUPIED',
      score: 50,
      then: [
        { after: 0.5, x, z, sound: 'hat' },
        { after: 0.9, stomp: 0.5, x, z },
        { after: 1.5, x, z, sound: 'roarbig', punch: 0.7 },
        { after: 2.6, x, z, stomp: 0.8 }
      ]
    })
  w.mover(hat, 'getup', { pivot: [x, 0, z], p: { down: 0, up: TALLNESS, t0: 0.5, a: 0 }, range: 400, trigger: wake })
  g.at(x, w.ground(x, z), z, yaw, () => {
    const c = g.xf([0, 0, 0]),
      side = axis(g, [1, 0, 0])
    face(g, (name, fn) => {
      const id = mv(g, 'metal', 'THE PAGE TURNER', fn, { hp: Infinity }),
        q = { left: -1, right: 1 }[name]
      w.mover(id, 'getup', {
        pivot: q ? g.xf([0, 5.6, 6]) : name === 'jaw' ? g.xf([0, 4.6, 2]) : c,
        p: {
          down: -TALLNESS - 3,
          up: 0,
          t0: 0.5,
          a: 0,
          wag: q ? { n: axis(g, [0, 0, 1]), k: q * 0.16 } : null,
          jaw: name === 'jaw' ? 1 : 0,
          side
        },
        range: 400,
        trigger: quiet(wake),
        hit: name === 'head' ? { r: 6.4, h: 8, at: g.xf([0, 3, 0]), kind: 'metal' } : null
      })
    })
    // one arm over the road, its hand on the quay
    const over = mv(
      g,
      'metal',
      'THE PAGE TURNER',
      () => {
        sleeve(g, [
          [-5, -3, 0],
          [-9, 9, 0.5],
          [-16, 16.5, 1],
          [-24, 15, 1.6],
          [-30.5, 5, 2]
        ])
        g.at({ x: -31, y: 1.8, z: 2.2, yaw: -1.5, pitch: 0.12, scale: 1.15 }, () => glove(g, 0.35))
      },
      { hp: Infinity }
    )
    w.mover(over, 'getup', { pivot: c, p: { down: -27, up: 0, t0: 1.5, a: 1.4 }, range: 400, trigger: quiet(wake) })
    // the other one comes down beside the road, and the page buckles
    const slam = last(w, M.lair + 6, 13, { sound: null }),
      fold = crease(w, M.pier + 21, { trigger: { ...slam }, after: 0.55 })
    const lean = mv(
        g,
        'metal',
        'THE PAGE TURNER',
        () => {
          sleeve(g, [
            [5, -3, 0],
            [9, 9, -1],
            [16, 15, -2.4],
            [23, 11, -5]
          ])
          g.at({ x: 25.4, y: 5.6, z: -6.4, yaw: 1.85, pitch: 0.75, scale: 1.2 }, () => glove(g, 0.3))
        },
        { hp: Infinity }
      ),
      p = w.road.at(M.pier + 24, 9, {})
    w.mover(lean, 'getup', { pivot: g.xf([5, -2, 0]), p: { down: -24, up: 0, t0: 1.8, a: 2.2 }, range: 400, trigger: quiet(wake) })
    w.cue('slam', { ...slam, then: [fold, { after: 0.5, x: p.x, z: p.z, stomp: 1, punch: 0.8, shout: { text: 'WHAM', size: 3.4, y: 3 } }] })
  })
}
/** Second act: in outer space he looks over the top of the last frame, and lifts the paper from below. */
export function looksIn(w) {
  const g = w.s,
    p = w.road.at(M.gap5, 0, {}),
    see = last(w, M.jump - 4, 12, {}),
    fold = crease(w, M.space + 42, { trigger: { ...see }, after: 0.7, rise: 1.7, len: 10, wide: 18.6 })
  g.at({ x: p.x - Math.sin(p.yaw) * 2, y: p.y, z: p.z - Math.cos(p.yaw) * 2, yaw: p.yaw + Math.PI }, () => {
    const add = (fn, pivot, o) =>
      w.mover(mv(g, 'metal', 'THE PAGE TURNER', fn, { hp: Infinity }), 'getup', { pivot, range: 400, trigger: { ...see }, ...o })
    g.at({ x: 0, y: 11.6, z: -13, scale: 2.1 }, () => {
      const c = g.xf([0, 0, 0]),
        side = axis(g, [1, 0, 0])
      face(g, (name, fn) => {
        const q = { left: -1, right: 1 }[name]
        add(fn, q ? g.xf([0, 5.6, 6]) : name === 'jaw' ? g.xf([0, 4.6, 2]) : c, {
          p: {
            down: -62,
            up: 0,
            t0: 0.1,
            a: 0,
            soft: 1,
            wag: q ? { n: axis(g, [0, 0, 1]), k: q * 0.16 } : null,
            jaw: name === 'jaw' ? 1 : 0,
            side
          }
        })
      })
      add(
        () => {
          g.lathe(
            [
              [6, 12.8],
              [7.7, 13.3],
              [8.1, 13.9],
              [7.6, 14.1],
              [5.2, 13.7]
            ],
            NAVY,
            { seg: 24, rings: [2], pen: { w: 3.4, rank: 0 } }
          )
          g.lathe(
            [
              [5.1, 13.8],
              [5.05, 16.6]
            ],
            RED,
            { seg: 20, rings: [0, 1], pen: { w: 3, rank: 0 } }
          )
          g.lathe(
            [
              [4.9, 16.6],
              [5, 23],
              [5.4, 27],
              [0, 26.6]
            ],
            NAVY,
            { seg: 20, rings: [2], pen: { w: 3.4, rank: 0 } }
          )
        },
        c,
        { p: { down: -62, up: 0, t0: 0.1, a: 0, soft: 1 } }
      )
    })
    // eight fingers over the top of the frame
    for (const q of [-1, 1])
      add(
        () => {
          for (let i = 0; i < 4; i++) {
            const x = q * (5 + i * 1.55)
            g.tube(
              [
                [x, 11.6, -2],
                [x, 13.6, -0.8],
                [x, 13.5, 0.9],
                [x * 1.01, 11.4 - (i % 2) * 0.4, 1.4]
              ],
              [0.9, 0.95, 0.9, 0.7],
              WHITE,
              { seg: 9, lines: 0 }
            )
          }
        },
        g.xf([q * 7, 12, -2]),
        { p: { down: -30, up: 0, t0: 0.75, a: 1 } }
      )
  })
  w.cue('peek', {
    ...see,
    pop: 'PEEKABOO',
    score: 50,
    then: [
      { after: 0.1, x: p.x, z: p.z, sound: 'roarbig' },
      { ...fold, sound: 'fold' },
      { after: 0.8, x: p.x, z: p.z, punch: 0.6 }
    ]
  })
}
/** Third act: the page begins to turn. It comes up at the edge of the paper and goes over the road like a wave: strips of paper as long as the street, each hanging from the one before. */
export function turnsPage(w) {
  const g = w.s,
    go = last(w, M.tower + 26, 13, {
      sound: 'turnpage',
      pop: 'END OF PAGE',
      score: 50,
      then: [
        { after: 1.4, punch: 0.5 },
        { after: 3, sound: 'roarbig' }
      ]
    }),
    n = 9,
    long = 132,
    wide = 9.8,
    [x0] = at(-235, 0),
    mid = -39
  for (let i = 0; i < n; i++)
    g.at(x0, 1, mid, 0, () => {
      const id = mv(
        g,
        'paper',
        'THE PAGE',
        () => {
          const ink = i % 3
          // what is printed on it is the next page, upside down and from behind
          g.material(STUFF.flat, () => {
            g.quad([-wide / 2, 0, long / 2], [-wide / 2, 0, -long / 2], [wide / 2, 0, -long / 2], [wide / 2, 0, long / 2], WHITE, {
              shard: 12
            })
            g.quad(
              [wide / 2, 0.12, long / 2],
              [wide / 2, 0.12, -long / 2],
              [-wide / 2, 0.12, -long / 2],
              [-wide / 2, 0.12, long / 2],
              WHITE,
              { shard: 14 }
            )
          })
          for (let k = 0; k < 5; k++) {
            const a = -long / 2 + 4 + k * 24.6,
              c = [mix(0, 0, 3), mix(3, 0, 0), mix(0, 3, 3), mix(0, 1, 0), mix(2, 2, 0)][(k + i * 2) % 5]
            if (ink === 0) continue
            flat(g, () =>
              g.quad(
                [-wide / 2 + (ink === 2 ? 1.4 : 0), -0.08, a + 21],
                [-wide / 2 + (ink === 2 ? 1.4 : 0), -0.08, a],
                [wide / 2 - (ink === 1 ? 1.4 : 0), -0.08, a],
                [wide / 2 - (ink === 1 ? 1.4 : 0), -0.08, a + 21],
                c,
                { shard: 11 }
              )
            )
            for (const e of [a, a + 21])
              g.line([-wide / 2 + (ink === 2 ? 1.4 : 0), -0.14, e], [wide / 2 - (ink === 1 ? 1.4 : 0), -0.14, e], {
                w: 6,
                rank: 0,
                over: 0
              })
            black(g, () => {
              for (let m = 0; m < 3; m++)
                g.face(
                  disc(((m * 37 + i * 11 + k * 5) % 8) - 4, a + 5 + m * 5, 1.2 + ((m + k) % 3) * 0.5, 9).map(([e, f]) => [e, -0.16, f]),
                  0,
                  BOTH
                )
            })
          }
          for (const e of [-1, 1])
            if ((e < 0 && ink === 2) || (e > 0 && ink === 1))
              g.line([(e * wide) / 2 - e * 1.4, -0.14, -long / 2], [(e * wide) / 2 - e * 1.4, -0.14, long / 2], { w: 6, rank: 0, over: 0 })
          // and at the very edge, his fingers
          if (i === n - 1)
            for (const f of [-34, 22])
              for (let k = 0; k < 4; k++)
                g.tube(
                  [
                    [-wide / 2 - 1.5, 1.4, f + k * 3.4],
                    [-wide / 2 - 2.4, 0, f + k * 3.4],
                    [-wide / 2 + 3.4, -1.9, f + k * 3.4 + 0.3]
                  ],
                  [1.6, 1.7, 1.2],
                  WHITE,
                  { seg: 8, lines: 0 }
                )
        },
        { hp: Infinity }
      )
      w.mover(id, 'curl', { pivot: [x0, 1, mid], p: { i, n, wide }, range: 400, trigger: i ? quiet(go) : go })
    })
}
