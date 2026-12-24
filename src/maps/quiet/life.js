// Who lives here. Not many: wide flat things that glide, long-legged things that carry their own shade, round things that would rather not be seen. And travellers.
import { lerp, rng, TAU } from '../../core/math.js'
import { Road } from '../../core/road.js'
import { mirrored } from './mirror.js'
import { beside } from './canyon.js'
import { FINE, needle, PEN, THIN } from './rock.js'
import { M, road } from './road.js'

const WHOLE = { shard: 999 }

// ---- the gliders
/** Eleven metres from tip to tip, as flat as a hand, with a tail as long again. Drawn with the nose toward +z; the wings (bone 1) are moved by the graphics card. */
function glider(g, back, belly) {
  const RIB = [
      [0, 3.6, -2.4],
      [0.9, 3.1, -2.2],
      [2.2, 1.7, -1.7],
      [3.8, 0.2, -1.4],
      [5.5, -1.5, -1.9]
    ],
    thick = [0.55, 0.5, 0.32, 0.16, 0]
  g.bone(1, () => {
    for (const q of [1, -1])
      for (let i = 0; i < 4; i++) {
        const [x0, a0, b0] = RIB[i],
          [x1, a1, b1] = RIB[i + 1]
        for (const o of [1, -1]) {
          const P = [
              [q * x0, 0, a0],
              [q * x1, 0, a1],
              [q * x1, o * thick[i + 1], (a1 + b1) / 2],
              [q * x0, o * thick[i], (a0 + b0) / 2]
            ],
            Q = [
              [q * x0, o * thick[i], (a0 + b0) / 2],
              [q * x1, o * thick[i + 1], (a1 + b1) / 2],
              [q * x1, 0, b1],
              [q * x0, 0, b0]
            ]
          for (const R of [P, Q]) g.quad(...(q * o < 0 ? R : R.reverse()), o > 0 ? back : belly, WHOLE)
        }
      }
    const edge = (k) => [...RIB.map((p) => [-p[0], 0, p[k]]).reverse(), ...RIB.slice(1).map((p) => [p[0], 0, p[k]])]
    g.path(edge(1), PEN)
    g.path(edge(2), PEN)
    for (const q of [1, -1]) {
      g.path(
        RIB.slice(0, 4).map(([x, a, b], i) => [q * x, thick[i] + 0.02, lerp(a, b, 0.36)]),
        FINE
      )
      g.path(
        [
          [q * 0.5, 0, 3.4],
          [q * 0.75, 0.05, 4.4],
          [q * 0.45, 0, 4.7]
        ],
        THIN
      )
    }
    g.path(
      [
        [0, 0, -2.4],
        [0.1, 0, -5],
        [-0.1, 0, -8.4],
        [0.2, 0, -11.5]
      ],
      PEN
    )
  })
}
/** Flights: closed ways in the air [x, z, y], how many go, how fast. */
export const FLIGHTS = [
  {
    n: 7,
    v: 11,
    way: [
      [150, -290, 40],
      [126, -404, 46],
      [0, -446, 38],
      [-128, -404, 34],
      [-142, -286, 44],
      [-46, -182, 58],
      [88, -196, 50]
    ]
  },
  {
    n: 5,
    v: 13,
    lake: true,
    way: [
      [64, -20, 11],
      [72, 60, 8],
      [44, 140, 10],
      [-30, 104, 9],
      [-58, 40, 12],
      [-30, -10, 30],
      [30, -70, 34]
    ]
  }
].map((f) => ({
  ...f,
  way: new Road(
    f.way.map(([x, z, y]) => [x, z, y, 10]),
    { step: 2 }
  )
}))
function gliders(w) {
  const g = w.s
  FLIGHTS.forEach(({ n, lake, way }, f) => {
    for (let i = 0; i < n; i++) {
      const row = Math.ceil(i / 2),
        off = { back: row * 8.5 + (i % 2) * 2, side: (i % 2 ? 1 : -1) * row * 7.5, up: ((i * 7) % 3) * 0.9 },
        at = way.at(0, 0, {}),
        draw = () =>
          g.at(at.x, at.y, at.z, 0, () =>
            g.object({ kind: 'paper', hp: Infinity, moving: true, solid: false, name: 'glider', detail: 0 }, () =>
              glider(g, i % 3 === 1 ? 'teal' : 'turq', 'bone')
            )
          )
      let id
      const twin = lake ? mirrored(w, () => (id = draw())) : ((id = draw()), null),
        o = { pivot: [at.x, at.y, at.z], always: true, p: { f, ...off, x: at.x, y: at.y, z: at.z, which: 1 + i + f * 7 } }
      w.mover(id, 'glide', o)
      if (twin) w.mover(twin(id), 'glide_', { ...o, pivot: [at.x, -at.y, at.z], p: { ...o.p, which: 99 } })
    }
  })
}

// ---- the caravan
/** It carries its own shade: a round cloth on a pole. Walkers go in it. 3.4 m at the hip; legs are bones 6 to 9, the neck is 10. */
function beast(g, cloth, trim) {
  g.lathe(
    [
      [0.15, 2.6],
      [0.95, 2.9],
      [1.32, 3.7],
      [1.1, 4.5],
      [0.4, 4.95],
      [0, 5]
    ],
    'ochre',
    { seg: 10, rings: [] }
  )
  // bundles on both sides
  for (const q of [1, -1])
    for (let i = 0; i < 2; i++)
      g.at(q * 1.25, 3.2 + i * 0.1, -0.5 + i, 0, () =>
        g.box(0, 0, 0, 0.5, 0.95, 0.8, i ? 'coral' : 'cream', { shard: 9, pen: THIN, skip: '' })
      )
  g.line([0, 5, 0], [0, 8.6, 0], PEN)
  const n = 14,
    rim = (k, y) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * TAU) * k, y + (i % 2 ? 0 : 0.14), Math.cos((i / n) * TAU) * k])
  for (let i = 0; i < n; i++) {
    const a = rim(3.7, 7.2),
      b = rim(2.6, 8.1),
      j = (i + 1) % n,
      c = i % 2 ? cloth : trim
    g.quad(a[i], a[j], b[j], b[i], c, { ...WHOLE, both: true })
    g.face([b[i], b[j], [0, 8.7, 0]], c, { ...WHOLE, both: true })
  }
  g.path(rim(3.7, 7.2), { ...PEN, closed: true })
  for (const z of [1.15, -1.15])
    for (const q of [1, -1])
      g.bone(z > 0 ? (q > 0 ? 6 : 7) : q > 0 ? 8 : 9, () => {
        g.tube(
          [
            [q * 0.62, 3.6, z],
            [q * 0.72, 1.9, z + 0.14],
            [q * 0.68, 0.1, z]
          ],
          [0.3, 0.17, 0.13],
          'ochre',
          { seg: 6, lines: 0 }
        )
        g.box(q * 0.68, 0, z + 0.08, 0.42, 0.16, 0.5, 'terra', { shard: 9, lines: false })
      })
  g.bone(10, () => {
    g.tube(
      [
        [0, 3.9, 0.9],
        [0, 4.5, 1.9],
        [0, 5.6, 2.4],
        [0, 6.1, 3.1]
      ],
      [0.44, 0.27, 0.22, 0.2],
      'ochre',
      { seg: 7, lines: 0 }
    )
    g.blob(0, 6.15, 3.45, 0.34, 0.33, 0.62, 'ochre', { seg: 8, rough: 0 })
    for (const q of [1, -1]) {
      g.line([q * 0.2, 6.4, 3.05], [q * 0.5, 6.95, 2.75], THIN)
      g.line([q * 0.3, 6.25, 3.55], [q * 0.31, 6.12, 3.62], PEN)
    }
    g.line([0, 5.5, 2.5], [0, 4.7, 2.75], FINE)
    g.blob(0, 4.55, 2.76, 0.16, 0.2, 0.16, 'saffron', { seg: 6, rough: 0 })
  })
}
/** The way of the caravan: over the dunes beside the three crests, and back behind them. */
export const TRAIL = new Road(
  [
    [-92, 236],
    [-138, 226],
    [-186, 216],
    [-238, 206],
    [-292, 186],
    [-330, 206],
    [-322, 246],
    [-262, 262],
    [-180, 268],
    [-110, 262]
  ].map(([x, z]) => [x, z, 0, 8]),
  { step: 2 }
)
function caravan(w) {
  const g = w.s,
    at = TRAIL.at(0, 0, {}),
    y = w.ground(at.x, at.z)
  for (let i = 0; i < 7; i++) {
    const id = g.at(at.x, y, at.z, 0, () =>
      g.object({ kind: 'cloth', hp: Infinity, moving: true, solid: false, name: 'beast', detail: 0 }, () =>
        beast(g, ['coral', 'turq', 'saffron', 'lilac'][i % 4], 'bone')
      )
    )
    w.mover(id, 'beast', {
      pivot: [at.x, y, at.z],
      range: 1e4,
      p: { off: -i * 11.5, x: at.x, y, z: at.z },
      hit: { r: 1.2, h: 4, kind: 'person' }
    })
  }
}

// ---- the round ones
/** Half in the sand, two eyes, a tuft. */
function round(g, r, color) {
  g.blob(0, 0.2, 0, 0.62, 0.56, 0.62, color, { seg: 10, rough: 0 })
  for (const q of [1, -1]) {
    g.blob(q * 0.2, 0.44, 0.5, 0.115, 0.15, 0.07, 'white', { seg: 5, rough: 0 })
    g.line([q * 0.2, 0.47, 0.58], [q * 0.2, 0.4, 0.59], { w: 2, rank: 1, over: 0 })
  }
  for (const [x, z] of [
    [-0.12, 0],
    [0, 0.05],
    [0.13, -0.02]
  ])
    g.line([x * 0.5, 0.74, z], [x * 1.8, 1.02 + r() * 0.12, z - 0.05], THIN)
}
/** Where they sit: metres along, side, metres from the edge of the road, how many. */
const HOLES = [
  [M.hand + 92, 1, 6, 5],
  [M.crest1 + 34, -1, 5, 4],
  [M.crest2 + 30, 1, 6, 4],
  [M.door + 26, -1, 6, 4],
  [M.mouth + 14, -1, 6, 3],
  [M.high + 44, -1, 6, 4],
  [M.high + 58, 1, 7, 4]
]
function divers(w) {
  const g = w.s,
    { r } = w
  for (const [s, side, gap, n] of HOLES) {
    const c = beside(s, side, gap + 2)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r(),
        d = i ? r.range(1.7, 3.6) : 0,
        x = c.x + Math.sin(a) * d,
        z = c.z + Math.cos(a) * d,
        y = w.ground(x, z),
        k = r.range(0.8, 1.35),
        id = g.at({ x, y, z, yaw: Math.atan2(-Math.cos(c.yaw) * side, Math.sin(c.yaw) * side) + r.range(-0.7, 0.7), scale: k }, () =>
          g.object({ kind: 'foliage', hp: Infinity, moving: true, solid: false, name: 'round one', detail: 0 }, () =>
            round(g, r, r.pick(['bone', 'saffron', 'rose', 'mint', 'lilac']))
          )
        )
      w.mover(id, 'dive', {
        pivot: [x, y, z],
        range: 130,
        p: { d: r() * 0.22, f: r() * 9 },
        trigger: { x: c.x, z: c.z, r: 24, speed: 5, any: true, again: 7.5, ...(i ? {} : { sound: 'flutter' }) }
      })
      // the ring it leaves in the sand
      for (const q of [0.95, 1.35]) g.circle([x, y + 0.03, z], q * k, { ...FINE, seg: 12, a1: q > 1 ? 4.4 : TAU, closed: q < 1 })
    }
  }
}

// ---- the needles: touch the first, and
const NEEDLES = { from: M.door - 4, n: 15, gap: 7.5 }
function needles(w) {
  const g = w.s,
    r = rng(9),
    list = []
  let s = NEEDLES.from
  for (let i = 0; i < NEEDLES.n; i++) {
    const h = 7.5 + i * 1.45,
      p = beside(s, 1, NEEDLES.gap + 1.5 * Math.sin(i * 1.3))
    list.push({ ...p, s, h })
    s += h * 0.62 + 1.2
  }
  // the first one goes while you are still forty metres away, so the fall runs ahead of you round the bend
  const e = beside(NEEDLES.from - 46, 0, 0),
    early = { x: e.x, z: e.z }
  let wait = 0
  list.forEach((p, i) => {
    const q = list[i + 1],
      // the last one falls over the road, and stays there as a gate
      over = beside(p.s + 15, -1, 3),
      to = q ?? over,
      yaw = Math.atan2(to.x - p.x, to.z - p.z),
      y = w.ground(p.x, p.z) - 0.4,
      R = 0.85 + p.h * 0.055,
      id = g.at(p.x, y, p.z, 0, () =>
        g.object({ kind: 'stone', hp: Infinity, moving: true, solid: false, name: 'needle', detail: 0 }, () => needle(g, r, p.h, R, y))
      ),
      T = 0.7 + p.h * 0.022
    w.mover(id, 'topple', {
      pivot: [p.x, y, p.z],
      range: 420,
      // how far it falls: until it lies on the foot of the next one; the last, until it leans on the other wall
      p: { wait, T, ux: Math.cos(yaw), uz: -Math.sin(yaw), a: q ? 1.33 : 1.02, R },
      trigger: {
        ...early,
        r: 20,
        speed: 12,
        again: 34,
        // one sound for the whole fall: it knows when each of them lands
        ...(i ? {} : { sound: 'topple', pop: 'ONE', score: 100 })
      },
      hit: { r: R * 0.8, h: 5, kind: 'stone' }
    })
    // it goes along the road as fast as somebody who slides well
    wait += (p.h * 0.62 + 1.2) / 33
  })
}

// ---- sand that runs from a stone that floats
export function trickle(w, x, y, z, n = 26) {
  const g = w.s,
    r = rng(x + z)
  g.at(x, y, z, 0, () =>
    g.object({ kind: 'none', moving: true, solid: false, detail: 0 }, () =>
      g.bone(2, () => {
        for (let i = 0; i < n; i++) {
          const a = r() * TAU,
            d = 0.8 * Math.sqrt(r())
          g.line([Math.sin(a) * d, 0, Math.cos(a) * d], [Math.sin(a) * d, -r.range(0.3, 1.5), Math.cos(a) * d], { ...FINE, rank: 1 })
        }
      })
    )
  )
}

/** Over the crests of the road the wind takes sand along, and whoever flies there flies with it. */
function wind(w) {
  const g = w.s,
    r = rng(23)
  for (const s of [M.crest1 + 21, M.crest2 + 41, M.crest3 + 35]) {
    const p = road.at(s, 0, {})
    g.at(p.x, p.y, p.z, p.yaw, () =>
      g.object({ kind: 'none', moving: true, solid: false, detail: 0 }, () =>
        g.bone(11, () => {
          for (let i = 0; i < 22; i++) {
            const x = r.range(-1, 1) * (p.w / 2 + 12),
              y = 0.2 + 0.6 * r() ** 2
            g.line([x, y, 0], [x, y, 1], { ...FINE, rank: 1, color: 5 })
          }
        })
      )
    )
  }
}

export function life(w) {
  gliders(w)
  wind(w)
  caravan(w)
  divers(w)
  needles(w)
}
