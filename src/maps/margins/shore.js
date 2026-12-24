// The outer margin of the left-hand page: the sea and what lives in it, a castle between two lines, a corner of the page that has rolled itself up, and a place where nothing happens.
import { hash2, TAU } from '../../core/math.js'
import {
  alive,
  ball,
  cloth,
  DIAPER,
  flag,
  GOLD,
  lancet,
  LIFE,
  path,
  pipe,
  puff,
  rampart,
  ribbon,
  sided,
  SKIN,
  tower,
  turnery
} from './parts.js'
import { posed, SIT } from './beasts.js'
import { at, axes, gather, troupe } from './place.js'
import { leafAt } from './vine.js'
import { card, slab, through, turned } from './shapes.js'
import { CURL, SEA } from './land.js'

const pen = { w: 2, rank: 0, over: 0 }
/** A ship: as long as its crew is tall, twice over. It goes a little way out and comes back. */
export function ship(w, u, v, k = 1) {
  const g = w.s
  g.at({ x: -u, y: SEA.y, z: v, yaw: 0, scale: k }, () => {
    const T = troupe(w, 'NAVIS')
    T.part(() => {
      const hull = path('M-9 5.4 C-8.6 1.4 -5.4 -1 0 -1.2 C5.4 -1 8.6 1.4 9.4 6 L7 5.2 C3 3.6 -3 3.4 -6.6 4.8Z', 6)
      puff(g, hull, 'fur', { t: 2.6, pen })
      for (const y of [0.4, 1.7, 3])
        for (const q of [1, -1])
          g.path(
            [-0.86, -0.4, 0, 0.4, 0.86].map((x) => [x * (6.4 + y), y + 1.2 * x * x, q * (2.75 - Math.abs(x) * 0.9)]),
            { w: 1.6, rank: 1, over: 0 }
          )
      for (const [x, a] of [
        [-7.4, 'red'],
        [7.6, 'blue']
      ])
        g.at(x, 4.6, 0, 0, () => {
          sided(
            g,
            [
              [1.5, 0],
              [2.0, 2.6]
            ],
            a,
            6,
            { rings: [0, 1] }
          )
          for (let i = 0; i < 6; i++)
            g.box(Math.sin(i * 1.05) * 1.8, 2.6, Math.cos(i * 1.05) * 1.8, 0.9, 0.8, 0.5, 'white', { shard: 99, pen: { w: 1.4, rank: 1 } })
        })
      pipe(
        g,
        [
          [0.4, 1, 0],
          [0.4, 17, 0]
        ],
        [0.36, 0.2],
        'fur',
        { seg: 6 }
      )
      pipe(
        g,
        [
          [-5.4, 14.2, 0.3],
          [6.2, 14.2, 0.3]
        ],
        0.2,
        'fur',
        { seg: 5 }
      )
      for (const q of [-1, 1]) g.line([0.4, 17, 0], [q * 7.8, 5.4, 0], { w: 1.5, rank: 1, over: 0 })
    })
    T.part(() =>
      g.material(DIAPER, () =>
        cloth(
          g,
          (a, b) => [-5 + a * 10.8, 5.6 + b * 8.5, 0.5 + 2.2 * Math.sin(b * Math.PI) * (0.6 + 0.4 * Math.sin(a * Math.PI))],
          6,
          5,
          'red',
          { both: true, pen, lu: [0, 1], lv: [0, 1] }
        )
      )
    )
    T.part(() => {
      for (const [x, kind, s] of [
        [-3.4, 'domina', 2.3],
        [0.2, 'stultus', 2.2],
        [3.6, 'dominus', 2.4]
      ])
        g.at({ x, y: 2.6, z: 0.6, scale: s, yaw: x * 0.1 }, () => posed(g, kind, { 2: [-2.4 + x * 0.2, 0.4], 4: [-0.6, -0.2] }))
    })
    T.ids.push(...gather(g, { moving: true, solid: false, hp: 1e9 }, () => flag(g, 0.4, 17, 0, 2.4, 'blue', { len: 4.6, sign: true })))
    T.move('sail', { p: { d: [0, 1], n: [0, 0, 1], far: 24 }, range: 230 })
  })
}
/** An island with a tree on it, and people having supper. It has an eye. */
export function island(w, u, v, tu, tv) {
  const g = w.s,
    f = [-tu, tv],
    fire = { x: f[0], z: f[1], r: 24, speed: 6, again: 13 }
  g.at({ x: -u, y: SEA.y, z: v, yaw: Math.atan2(-(tu - u), tv - v) }, () => {
    const T = troupe(w, 'INSULA')
    T.part(() => {
      cloth(
        g,
        (a, b) => {
          const t = a * TAU,
            r = 1 - b
          return [-Math.cos(t) * 12 * Math.sin(r * 1.57), -0.4 + 5.2 * Math.cos(r * 1.57) ** 0.7, Math.sin(t) * 6.4 * Math.sin(r * 1.57)]
        },
        22,
        5,
        'leaf',
        {}
      )
      // the tail, which could be a rock, and the sort of smile that goes all the way round
      puff(g, path('M12 0 C14.5 .6 15.6 3 15 5.4 C17 4.6 18.6 5 19.4 6.4 C19 3.4 17.4 .6 14.6 -1.2Z', 4), 'leaf', { t: 1, pen })
      g.path(
        [
          [-11.9, 0.7, 1.4],
          [-10, 0.5, 3.7],
          [-6.5, 0.5, 5.6],
          [-3.4, 1.3, 6.3]
        ],
        { w: 3, rank: 0, over: 0 }
      )
      for (let i = 0; i < 18; i++) {
        const a = hash2(i, 3) * 6.28,
          r = 0.25 + 0.6 * hash2(i, 5),
          x = Math.cos(a) * 11 * r,
          z = Math.sin(a) * 6 * r,
          y = -0.4 + 5.2 * Math.max(0, 1 - r * r) ** 0.35
        g.path(
          [
            [x - 0.3, y + 0.7, z],
            [x, y - 0.1, z],
            [x + 0.1, y + 0.9, z],
            [x + 0.2, y - 0.1, z],
            [x + 0.5, y + 0.6, z]
          ],
          { w: 1.3, rank: 1, over: 0 }
        )
      }
    })
    T.part(() => {
      pipe(
        g,
        [
          [3, 3.8, -1],
          [3.2, 7.6, -1]
        ],
        [0.5, 0.36],
        'fur',
        { seg: 6 }
      )
      ball(g, 3.2, 10, -1, 3, 3.3, 2.8, 'green', { seg: 12 })
      g.material(GOLD, () => {
        for (let i = 0; i < 9; i++)
          ball(g, 3.2 + Math.cos(i * 2.4) * 2.7, 10 + Math.sin(i * 2.4) * 2.6, 0.8 + (i % 3) * 0.3, 0.32, 0.32, 0.32, 'white', { seg: 6 })
      })
      for (const [x, z, kind, yaw] of [
        [-3.2, 1, 'rusticus', 1.2],
        [-0.4, 1.6, 'rusticus', -1.0]
      ])
        g.at({ x, y: 3.2, z, yaw, scale: 1.8 }, () => posed(g, kind, SIT))
      for (let i = 0; i < 3; i++)
        pipe(
          g,
          [
            [-2.5 + i * 0.5, 4.3, 1.2],
            [-1.7 - i * 0.3, 4.6, 1.8]
          ],
          0.12,
          'fur',
          { seg: 5 }
        )
      puff(
        g,
        path('M-1.0 0 C-1.4 1 -.6 1.4 -.4 2.4 C.2 1.8 .1 1.2 .5 1.3 C.9 .8 .8 .2 .6 0Z', 3).map(([x, y]) => [x - 1.8, y + 4.6]),
        'orange',
        { z: 1.5, t: 0.3, thin: true, pen: { w: 1.6, rank: 1 } }
      )
    })
    // the sign is as honest as the one on the hill
    T.ids.push(
      ...gather(g, { moving: true, solid: false, hp: 1e9 }, () => {
        g.object('wood', () =>
          pipe(
            g,
            [
              [-7, 2.4, 2],
              [-7, 7, 2]
            ],
            0.18,
            'fur',
            { seg: 5 }
          )
        )
        g.at(-7, 7.4, 2.2, 0, () => ribbon(g, 'insula', { size: 1.4 }))
      })
    )
    T.move('dive', { p: { deep: 11 }, trigger: { ...fire, sound: 'splash', after: 1.5, pop: 'NON INSULA' }, range: 220 })
    // the lid goes up before it goes down
    g.at(-8.2, 2.0, 5.0, 0.2, () => {
      const E = troupe(w, 'OCULUS')
      E.part(() => {
        ball(g, 0, 0, 0, 1.15, 1.05, 0.7, 'white', { seg: 11 })
        ball(g, 0.2, -0.05, 0.5, 0.5, 0.6, 0.35, 'dark', { seg: 8 })
      })
      E.move('dive', { p: { deep: 11 }, trigger: { ...fire }, range: 220 })
      const L = troupe(w, 'PALPEBRA')
      L.part(() => {
        turnery(
          g,
          [
            [1.3, -1.1],
            [1.36, 0],
            [1.0, 0.8],
            [0, 1.2]
          ],
          'leaf',
          { seg: 11, a0: -1.6, a1: 1.6 }
        )
        g.path(
          [
            [-1.2, -0.2, 0.6],
            [0, -0.45, 1.36],
            [1.2, -0.2, 0.6]
          ],
          { w: 3, rank: 0, over: 0 }
        )
      })
      L.move('dive', { p: { deep: 11, lid: 1 }, trigger: { ...fire }, range: 220 })
    })
  })
}
/** Fish, out for the air. They keep their hats on. */
export function fishes(w, list) {
  const g = w.s
  list.forEach(([u, v, du, dv, k], i) => {
    const d = Math.hypot(du, dv),
      dir = [-du / d, dv / d]
    g.at({ x: -u, y: SEA.y - 3, z: v, yaw: Math.atan2(dir[0], dir[1]) - Math.PI / 2, scale: k }, () => {
      const T = troupe(w, 'PISCIS PETASATUS'),
        A = axes(g)
      T.part(() => {
        puff(g, path('M-2.4 0 C-1.4 1.2 .4 1.5 2.0 .7 C2.5 .4 2.6 -.1 2.2 -.5 C.6 -1.4 -1.4 -1.2 -2.4 0Z', 5), i % 2 ? 'orange' : 'sky', {
          t: 0.62,
          pen
        })
        puff(g, path('M-2.2 0 C-2.9 .4 -3.3 1.2 -4.0 1.3 C-3.6 .5 -3.6 -.5 -4.0 -1.3 C-3.3 -1.1 -2.9 -.4 -2.2 0Z', 3), 'red', {
          t: 0.14,
          thin: true,
          pen: { w: 1.6, rank: 1 }
        })
        puff(g, path('M-.8 1.1 C-.4 2.0 .5 2.0 .9 1.2Z', 3), 'red', { t: 0.12, thin: true, pen: { w: 1.6, rank: 1 } })
        for (const q of [1, -1]) {
          ball(g, 1.55, 0.35, q * 0.5, 0.32, 0.32, 0.16, 'white', { seg: 7 })
          g.line([1.62, 0.46, q * 0.68], [1.62, 0.22, q * 0.68], { w: 4.5, rank: 0, over: 0 })
          g.path(
            [
              [2.3, -0.2, q * 0.3],
              [1.9, -0.3, q * 0.5],
              [1.6, -0.18, q * 0.56]
            ],
            { w: 1.8, rank: 1, over: 0 }
          )
          for (let j = 0; j < 4; j++)
            for (let m = 0; m < 2; m++)
              g.path(
                [
                  [-1.3 + j * 0.6, 0.55 - m * 0.7, q * 0.6],
                  [-1.05 + j * 0.6, 0.3 - m * 0.7, q * 0.64],
                  [-1.3 + j * 0.6, 0.05 - m * 0.7, q * 0.6]
                ],
                { w: 1.2, rank: 2, over: 0 }
              )
        }
        // the hat
        g.at({ x: 1.35, y: 0.98, z: 0, roll: -0.28 }, () => {
          turnery(
            g,
            [
              [1.15, 0],
              [1.05, 0.12],
              [0.5, 0.2],
              [0.5, 0.75],
              [0.2, 0.95],
              [0, 0.95]
            ],
            i % 2 ? 'blue' : 'red',
            { seg: 12, rings: [0, 2], pen: { w: 1.6 } }
          )
          pipe(
            g,
            [
              [-0.4, 0.4, 0.2],
              [-1.0, 1.3, 0.1],
              [-1.7, 1.2, 0]
            ],
            [0.06, 0.2, 0.02],
            'white',
            { seg: 6 }
          )
        })
      })
      T.move('spring', {
        p: { d: dir, n: [A.z[0], 0, A.z[1]], L: d, T: 4.6 + (i % 3) * 0.7, ph: i * 1.9, up: 6.5 + (i % 2) * 2.5 },
        beat: { every: 4.6 + (i % 3) * 0.7, at: 1.9 - i * 1.9, sound: 'splash', r: 46 },
        range: 190
      })
    })
  })
}
/** A small castle between two lines of the book: gates before and behind, and a yard one can drive through if one is not fond of gates. */
export function fort(w, u, v) {
  const g = w.s
  at(w, u, v, u, v + 20, () => {
    const D = 8.4,
      W = 10.5,
      gate = 5.4
    for (const q of [-1, 1]) {
      for (const [x, r, h, o] of [
        [q * (gate + 1.7), 1.75, 9.5, { roof: 'blue', flagCol: 'red' }],
        [q * W, 1.6, 7, { roof: 'red' }]
      ])
        for (const z of [D, -D])
          g.at(x, 0, z, 0, () => tower(g, r, h + (z < 0 ? 2.2 : 0), { wall: x * z > 0 ? 'rose' : 'stone', ...o, hp: 10, group: 71 }))
      g.at(q * W, 0, 0, Math.PI / 2, () => rampart(g, 2 * D - 3, 4.4, 1.2, { group: 71 }))
      for (const z of [D, -D]) {
        // doors: oak, bolted, no match for a car
        g.at(q * gate * 0.5, 0, z, 0, () =>
          g.object({ kind: 'wood', hp: 4, drag: 0.05, name: 'PORTA', solid: { w: gate, d: 0.6 }, group: 71, detail: 0 }, () => {
            const P = [
              [-gate / 2, 0],
              [gate / 2, 0],
              [gate / 2, q > 0 ? 3.6 : 5.6],
              [0, q > 0 ? 5 : 5],
              [-gate / 2, q > 0 ? 5.6 : 3.6]
            ]
            slab(g, P, -0.18, 0.18, 'fur', { pen })
            for (let i = 1; i < 5; i++)
              for (const s of [0.2, -0.2])
                g.line([-gate / 2 + (i * gate) / 5, 0.1, s], [-gate / 2 + (i * gate) / 5, 4.4, s], { w: 1.4, rank: 1, over: 0 })
            for (const y of [1, 3])
              for (const s of [0.22, -0.22])
                g.path(
                  [
                    [-gate / 2, y, s],
                    [gate * 0.3, y, s],
                    [gate * 0.38, y + 0.35, s],
                    [gate * 0.3, y + 0.5, s]
                  ],
                  { w: 3.4, rank: 0, over: 0 }
                )
          })
        )
      }
    }
    for (const z of [D, -D])
      g.at(0, 6.6 + (z < 0 ? 1.4 : 0), z, 0, () => {
        g.object({ kind: 'stone', hp: 1e9, solid: false, name: 'MURUS', detail: 0 }, () => {
          g.box(0, 0, 0, 2 * gate + 0.4, 2.2, 1.5, 'stone', { shard: 99, skip: 'none', pen })
          for (let i = 0; i < 5; i++) g.box(-4.6 + i * 2.3, 2.2, 0, 1.2, 1, 1.2, 'stone', { shard: 99, pen: { w: 1.4, rank: 1 } })
        })
        g.at({ x: z > 0 ? -2 : 2, y: 2.1, z: 0, yaw: z > 0 ? 0 : Math.PI, scale: 2.2 }, () =>
          g.object({ kind: 'paper', hp: 1e9, solid: false, name: 'REX', detail: 0 }, () =>
            posed(g, z > 0 ? 'domina' : 'rex', { 4: [-2.5, -0.3], 2: [-2.2, 0.3] })
          )
        )
        g.at(0, 1, z > 0 ? 1.3 : -1.3, z > 0 ? 0 : Math.PI, () =>
          ribbon(g, z > 0 ? 'nemo domi' : 'via brevis', { size: 0.86, wave: 0.12, hp: 1e9 })
        )
      })
  })
}
/** The letter O, to be driven through. */
export function hoop(w, u, v, tu, tv, { R = 9.4, r = 6.7, color = 'rose' } = {}) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    const cy = 5.2,
      m = 36,
      q = (a, k, z) => [Math.cos(a) * k * (k > R - 0.5 ? 1 + 0.12 * Math.cos(a) ** 2 : 1), cy + Math.sin(a) * k, z],
      T = 1.1
    g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'LITTERA O', detail: 0 }, () => {
      for (const s of [1, -1])
        for (let i = 0; i < m; i++) {
          const a = (i / m) * TAU,
            b = ((i + 1) / m) * TAU,
            Q = [q(a, r, s * T), q(a, R, s * T), q(b, R, s * T), q(b, r, s * T)]
          g.quad(...(s > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), color, { shard: 99 })
        }
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU,
          b = ((i + 1) / m) * TAU
        g.quad(q(a, R, T), q(a, R, -T), q(b, R, -T), q(b, R, T), color, { shard: 99, tone: 0.1 })
        g.quad(q(a, r, -T), q(a, r, T), q(b, r, T), q(b, r, -T), 'blue', { shard: 99, tone: 0.1 })
      }
      const C = (k, z) => Array.from({ length: m + 1 }, (_, i) => q((i / m) * TAU, k, z))
      g.material(GOLD, () => {
        for (const z of [T, -T]) {
          pipe(g, C(r, z), 0.24, 'white', { seg: 5, parts: 3 })
          pipe(g, C(R, z), 0.24, 'white', { seg: 5, parts: 3 })
        }
      })
      // white work round it, and leaves at the four corners
      for (const s of [1, -1])
        g.path(
          Array.from({ length: 73 }, (_, i) => q((i / 72) * TAU, (R + r) / 2 + 0.6 * Math.sin((i / 72) * TAU * 14), s * (T + 0.05))),
          { color: 5, w: 3, rank: 0, over: 0 }
        )
    })
    for (let i = 0; i < 7; i++) {
      const a = 0.05 + (i / 6) * 3.04
      leafAt(g, Math.cos(a) * R * 1.1, cy + Math.sin(a) * R * 1.02, a, 2.6, ['gold', 'green', 'blue'][i % 3], {
        kind: i % 2 ? 'ivy' : 'acanthus',
        flip: a > 1.57,
        grow: i % 2 === 0
      })
    }
    for (const s of [-1, 1]) {
      const p = g.xf([(s * (R + r)) / 2 + s * 0.4, 0, 0]),
        o = g.xf([0, 0, 0]),
        e = g.xf([0, 0, 1])
      w.wall({ x: p[0], z: p[2], w: R - r + 0.6, d: 2.4, yaw: Math.atan2(e[0] - o[0], e[2] - o[2]), y0: o[1] - 2, y1: o[1] + 12 })
    }
  })
}
/** The corner of the page has rolled itself up, as vellum does in dry weather. From inside one sees the text on the other side of the leaf. */
export function curl(w) {
  const g = w.s,
    r = 8.2,
    L = 33,
    // middle of the fold, as the reader sees it
    [fu, fv] = [CURL / 2 + 29.5, -CURL / 2 + 29.5]
  // local +Z: out toward the corner of the page; +X along the fold
  at(w, fu, fv, fu + 10, fv - 10, () => {
    const f = (a, b) => {
      const x = (a - 0.5) * 2 * L,
        c = b * (L + 5 - Math.abs(x) * 0.94),
        q = c / r
      return [x, r * (1 - Math.cos(q)) - 0.1 + 0.6 * Math.sin(a * 5) * b, r * Math.sin(q)]
    }
    g.object({ kind: 'cloth', hp: Infinity, solid: false, name: 'FOLIUM', detail: 0 }, () => {
      g.material(SKIN, () => cloth(g, f, 24, 14, 'vellum', { both: true, pen: { w: 2.2, rank: 0 }, lv: [1] }))
      for (let i = 1; i < 11; i++) {
        const b = 0.16 + i * 0.07
        for (let j = 0; j < 7; j++) {
          const a0 = 0.22 + j * 0.08 + 0.02 * hash2(i, j),
            a1 = a0 + 0.035 + 0.03 * hash2(i + 4, j)
          if (Math.abs((a0 + a1) / 2 - 0.5) > 0.5 - b * 0.42) continue
          g.path(
            [0, 0.5, 1].map((t) => {
              const p = f(a0 + (a1 - a0) * t, b)
              return [p[0], p[1] + 0.12 * (b < 0.35 ? 1 : -1), p[2] - 0.16]
            }),
            { w: 5, rank: 1, over: 0, color: i % 5 === 2 ? 1 : 0 }
          )
        }
      }
    })
    const p = g.xf([0, 0, r + 1.2]),
      o = g.xf([0, 0, 0]),
      e = g.xf([0, 0, 1])
    w.wall({ x: p[0], z: p[2], w: 46, d: 1.6, yaw: Math.atan2(e[0] - o[0], e[2] - o[2]), y0: -6, y1: 14 })
  })
}
/** A bookmark of red silk: out at the head of the book, over the road, and down into the gutter. */
export function bookmark(w) {
  const g = w.s,
    P = through(
      [
        [1, 127, 1],
        [2.5, 116, 6],
        [2, 104, 12.5],
        [0.5, 90, 13.6],
        [-1.5, 76, 10.5],
        [0, 63, 2],
        [0.5, 50, -5.4],
        [0, 24, -5.9]
      ],
      3
    )
  g.at(0, 0, 0, 0, () =>
    g.object({ kind: 'cloth', hp: Infinity, solid: false, name: 'SIGNACULUM', detail: 0 }, () => {
      const f = (e) => (a, b) => {
        const i = Math.min(P.length - 1, Math.round(b * (P.length - 1))),
          [u, v, y] = P[i]
        return [-(u + (a - 0.5) * 5.4) + 0.5 * Math.sin(i * 1.3), y + 0.35 * Math.sin(i * 0.9 + a * 2) + e, v]
      }
      cloth(g, f(0), 3, P.length - 1, 'red', { both: true, pen, lu: [0, 1], lv: [0, 1] })
      for (const a of [0.12, 0.88])
        g.path(
          P.map((_, i) => f(0.06)(a, i / (P.length - 1))),
          { color: 3, w: 4, rank: 0, over: 0 }
        )
      for (const a of [0.12, 0.88])
        g.path(
          P.map((_, i) => f(-0.1)(a, i / (P.length - 1))),
          { color: 3, w: 4, rank: 0, over: 0 }
        )
    })
  )
}
/** Along the outer margin, where nothing happens: dogs read, one sleeps, a sign says so. Until the last lap. */
export function calm(w) {
  const g = w.s
  for (const [i, u, v] of [
    [0, -174, -9],
    [1, -176, -23],
    [2, -174, -38],
    [3, -177, -53]
  ])
    at(w, u, v, -150, v + 6, () => {
      g.object({ kind: 'wood', hp: 4, drag: 0.04, name: 'PLUTEUS', solid: { w: 3.4, d: 2.2 }, detail: 0 }, () => {
        g.box(0, 0, 0, 3.2, 2.4, 1.8, i % 2 ? 'murrey' : 'green', { shard: 99, pen })
        g.at({ y: 2.4, z: 0.1, pitch: -0.55 }, () => {
          g.quad([-1.7, 0, 0], [1.7, 0, 0], [1.7, 0, -2], [-1.7, 0, -2], 'fur', { shard: 99, both: true })
          g.quad([-1.2, 0.08, -0.2], [1.2, 0.08, -0.2], [1.2, 0.08, -1.7], [-1.2, 0.08, -1.7], 'white', { shard: 99 })
          for (let j = 0; j < 5; j++)
            for (const q of [-1, 1])
              g.line([q * 0.15, 0.12, -0.45 - j * 0.24], [q * 1.05, 0.12, -0.45 - j * 0.24], { w: 1.7, rank: 1, over: 0 })
        })
        lancet(g, 0, 0.3, 0.93, 0.8, 1.6)
      })
      w.person({
        kind: 'canis',
        x: g.xf([0, 0, -2.2])[0],
        z: g.xf([0, 0, -2.2])[2],
        yaw: Math.atan2(g.xf([0, 0, 1])[0] - g.xf([0, 0, 0])[0], g.xf([0, 0, 1])[2] - g.xf([0, 0, 0])[2]),
        scale: 2.1,
        pose: i === 2 ? 'sit' : 'stand'
      })
    })
  at(w, -166, 6, -138, 14, () => {
    g.object({ kind: 'wood', hp: 3, name: 'PALUS', solid: { w: 9, d: 0.6, h: 4 } }, () => {
      for (const q of [-4, 4])
        pipe(
          g,
          [
            [q, 0, -0.3],
            [q, 4.6, -0.3]
          ],
          0.2,
          'fur',
          { seg: 5 }
        )
    })
    g.at(0, 4.2, 0, 0, () => ribbon(g, 'hic nihil fit', { size: 1.45 }))
  })
}
/** A windmill on one leg. */
export function mill(w, u, v, tu, tv, k = 1) {
  const g = w.s
  at(w, u, v, tu, tv, () =>
    g.at({ scale: k }, () => {
      const id = g.object({ kind: 'wood', hp: 10, drag: 0.12, name: 'MOLA', solid: { w: 3.4, d: 3.4 }, detail: 0 }, () => {
        for (const [x, z] of [
          [-2, -1.6],
          [2, -1.6],
          [0, 2.2]
        ])
          pipe(
            g,
            [
              [x, 0, z],
              [x * 0.25, 4.4, z * 0.25]
            ],
            [0.3, 0.24],
            'fur',
            { seg: 5 }
          )
        sided(
          g,
          [
            [2.0, 3.6],
            [2.4, 8.4]
          ],
          'rose',
          4,
          { a0: Math.PI / 4, rings: [0, 1] }
        )
        sided(
          g,
          [
            [2.9, 8.2],
            [0, 11.4]
          ],
          'blue',
          4,
          { a0: Math.PI / 4, rings: [0] }
        )
        lancet(g, 0, 4.4, 1.72, 0.9, 1.9)
      })
      // four sails of cloth on lattice, about their own middle
      g.at(0, 8.2, 2.3, 0, () =>
        alive(g, LIFE.turn, () =>
          g.object({ kind: 'cloth', hp: 1e9, solid: false, on: id, name: 'MOLA', detail: 0 }, () => {
            for (let i = 0; i < 4; i++) {
              const a = (i * TAU) / 4,
                P = turned(
                  [
                    [0.9, 0.1],
                    [6.2, 0.1],
                    [6.2, 1.5],
                    [0.9, 1.2]
                  ],
                  a
                )
              card(g, P, i % 2 ? 'white' : 'red', { z: 0.2, pen: { w: 1.7, rank: 0 } })
              g.line([0, 0, 0.25], [Math.cos(a) * 6.6, Math.sin(a) * 6.6, 0.25], { w: 2.6, rank: 0, over: 0 })
              for (let j = 1; j < 5; j++) {
                const Q = turned(
                  [
                    [0.9 + j * 1.06, 0.1],
                    [0.9 + j * 1.06, 1.36]
                  ],
                  a
                )
                g.line([...Q[0], 0.24], [...Q[1], 0.24], { w: 1.3, rank: 2, over: 0 })
              }
            }
            g.material(GOLD, () => ball(g, 0, 0, 0.3, 0.5, 0.5, 0.4, 'white', { seg: 8 }))
          })
        )
      )
    })
  )
}
