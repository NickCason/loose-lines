// Where everything stands, in driving order. s = metres along the road, side +1 left, -1 right.
// What a driver sees ends 22 degrees above the horizon and 34 below it: every picture here is composed for that window.
import { clamp, lerp, TAU } from '../../core/math.js'
import { bamboo, cherry, mark, pine, rock, tuft } from './brush.js'
import { banner, beam, lantern, machiya, noren, pagodaFoot, pagodaHat, pagodaStorey, roof, stones, storey, torii } from './built.js'
import { ry } from './moves.js'
import { kana, kanji, seal } from './kanji.js'
import {
  bellTower,
  brushAndDrop,
  carp,
  crane,
  enso,
  falls,
  fog,
  fogBed,
  gallery,
  heap,
  kite,
  lanterns,
  mill,
  monk,
  off,
  part,
  shower,
  sun,
  taiko,
  tipper,
  toad
} from './life.js'
import { CAVE, CLEARING, GARDEN, LEAP, PEAKS, STAIR } from './land.js'
import { LIP, M } from './road.js'
const L = 1283,
  IN = Math.PI / 2 // IN: a pine leaning towards the road
export const START = 50,
  GATE = 80

// ---- helpers
/** Walk beside the road in straight pieces: fn(g, length, info) in a frame facing the road, standing at road height (or on the land). */
function run(w, s0, s1, side, gap, step, fn, { land = false, sink = 0.3 } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / step)),
    P = []
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, i / n),
      p = w.road.at(s, 0, {}),
      d = side * (p.w / 2 + gap),
      x = p.x + Math.cos(p.yaw) * d,
      z = p.z - Math.sin(p.yaw) * d
    P.push([x, land ? w.ground(x, z) : p.y + Math.tan(p.bank) * d * (gap < 1 ? 1 : 0), z, s])
  }
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[i + 1],
      x = (a[0] + b[0]) / 2,
      z = (a[2] + b[2]) / 2,
      len = Math.hypot(b[0] - a[0], b[2] - a[2]),
      ux = (b[0] - a[0]) / len,
      uz = (b[2] - a[2]) / len,
      y = (a[1] + b[1]) / 2
    w.s.at(x, y - sink, z, Math.atan2(-side * uz, side * ux), (g) =>
      fn(g, len, { x, z, y, s: (a[3] + b[3]) / 2, i, n, tilt: Math.atan2(b[1] - a[1], len) * -side })
    )
  }
}
const wallRun = (w, s0, s1, side, gap, H, o = {}) =>
  run(w, s0, s1, side, gap, 4.6, (g, len, p) => {
    const h = typeof H === 'function' ? H(p) : H
    g.object({ kind: 'stone', hp: Infinity, name: 'stone wall', solid: { w: len, d: 1.6, h, z: -0.7 } }, () =>
      stones(g, len + 0.3, h + 0.3, { size: 1.15, ...o })
    )
  })
const upTo =
  (w, side, extra = 0.5) =>
  (p) => {
    const q = w.road.at(p.s, side * (w.road.at(p.s, 0, {}).w / 2 + 11), {})
    return clamp(w.ground(q.x, q.z) - p.y + extra, 2.2, 11)
  }
const tree = (w, x, z, yaw, o, fn, sink = 0.4) =>
  w.stand(
    x,
    z,
    yaw,
    (g) => g.object({ kind: 'foliage', hp: 10, drag: 0.2, solid: { w: 0.9, d: 0.9, h: 4 }, name: 'pine', detail: 0, ...o }, () => fn(g)),
    { sink }
  )
const byRoad = (w, s, side, gap, o, fn, q = {}) =>
  w.beside(
    s,
    side,
    gap,
    (g, p) => {
      w.take(p.x, p.z, 1.6)
      g.object({ kind: 'foliage', hp: 10, drag: 0.2, solid: { w: 0.9, d: 0.9, h: 4 }, name: 'pine', detail: 0, ...o }, () => fn(g, p))
    },
    { sink: 0.4, ...q }
  )
const at2 = (w, s, side, gap) => {
  const p = w.road.at(s, 0, {}),
    d = side * (p.w / 2 + gap)
  return { x: p.x + Math.cos(p.yaw) * d, z: p.z - Math.sin(p.yaw) * d, yaw: p.yaw, y: p.y }
}
const pines = (w, list) => {
  for (const [q, side, gap, h, lean, pads, dir] of list)
    byRoad(w, q, side, gap, {}, (g) => {
      rock(g, h * 0.16, { tone: 0.3, x: 0.6 })
      pine(g, h, { dir: dir ?? IN + w.r.range(-0.5, 0.5), lean, pads, low: 0.52 })
    })
}
const barrel = (g) => {
  g.lathe(
    [
      [0.36, 0],
      [0.46, 0.2],
      [0.46, 0.62],
      [0.36, 0.82]
    ],
    'straw',
    { seg: 7, rings: [2], tone: -0.05, pen: { w: 2.6 } }
  )
  g.face(
    [...Array(7).keys()].map((i) => [Math.sin((i / 7) * TAU) * 0.36, 0.82, Math.cos((i / 7) * TAU) * 0.36]),
    'wood',
    { shard: 9 }
  )
  for (const x of [-0.42, 0.42]) g.line([x, 0.2, 0.18], [x, 0.62, 0.18], { w: 2.2, rank: 2, over: 0 })
  for (let i = 0; i < 3; i++) g.line([-0.16, 0.3 + i * 0.1, 0.47], [0.16, 0.31 + i * 0.1, 0.47], { color: 1, w: 4, rank: 1, over: 0.02 })
}
/** Barrels two high, n in the lower row: a car reaches both rows, so nothing is left hanging in the air. */
const barrels = (w, s, side, gap, n = 3) =>
  w.beside(s, side, gap, (g) => {
    let low = null
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n - j; i++)
        g.at((i - (n - j - 1) / 2) * 0.98, j * 0.8, 0, g.r() * 0.6 - 0.3, () => {
          const id = g.object({ kind: 'wood', hp: 1.5, toss: true, drag: 0.012, on: j ? low : 0, name: 'sake barrel' }, () => barrel(g))
          if (!j) low = id
        })
  })
const parasol = (w, s, side, gap, color, k = 1) =>
  w.beside(s, side, gap, (g) =>
    g.at({ y: 0.95 * k, pitch: g.r.range(-1.1, -0.5), yaw: g.r.range(-0.8, 0.8), scale: k }, () =>
      g.object({ kind: 'paper', hp: 1, toss: true, drag: 0.004, name: 'parasol' }, () => {
        g.lathe(
          [
            [1.15, -0.05],
            [0.8, 0.24],
            [0, 0.5]
          ],
          color,
          { seg: 10, rings: [0], sides: 8, tone: -0.1, pen: { w: 1.7, rank: 1, over: 0 } }
        )
        g.lathe(
          [
            [0, 0.46],
            [0.8, 0.2],
            [1.14, -0.07]
          ],
          color,
          { seg: 10, lines: false, tone: 0.2 }
        )
        g.line([0, 0.5, 0], [0, -0.9, 0], { w: 3, rank: 1 })
        g.lathe(
          [
            [0.86, 0.2],
            [0.62, 0.33]
          ],
          'paper',
          { seg: 10, lines: false, tone: -0.5 }
        )
      })
    )
  )
const jizo = (w, s, side, gap, k = 1) =>
  w.beside(s, side, gap, (g) =>
    g.object({ kind: 'stone', hp: 5, toss: true, drag: 0.03, name: 'jizo' }, () => {
      g.at({ scale: k * g.r.range(0.9, 1.15) }, () => {
        g.lathe(
          [
            [0.36, 0],
            [0.36, 0.14],
            [0.27, 0.16],
            [0.3, 0.4],
            [0.24, 0.74],
            [0.12, 0.84]
          ],
          'stone',
          { seg: 7, rings: [1], tone: 0.12, pen: { w: 2 } }
        )
        g.blob(0, 1.02, 0, 0.2, 0.22, 0.2, 'stone', { rough: 0.03, seg: 8, tone: -0.05 })
        for (let i = 0; i < 4; i++)
          g.line([-0.2 + i * 0.03, 0.78 - i * 0.08, 0.27], [0.2 - i * 0.03, 0.78 - i * 0.08, 0.27], {
            color: 1,
            w: 5.5,
            rank: 0,
            over: 0.02,
            wob: 0.4
          })
        for (let i = 0; i < 3; i++)
          g.path(
            [
              [-0.19 + i * 0.04, 1.12 + i * 0.05, 0.08],
              [0, 1.15 + i * 0.05, 0.19 - i * 0.05],
              [0.19 - i * 0.04, 1.12 + i * 0.05, 0.08]
            ],
            { color: 1, w: 4.5, rank: 0, over: 0 }
          )
        g.line([-0.09, 1.02, 0.2], [-0.03, 1.02, 0.21], { w: 1.8, rank: 2 })
        g.line([0.03, 1.02, 0.21], [0.09, 1.02, 0.2], { w: 1.8, rank: 2 })
      })
    })
  )
/** Low bamboo barrier, black and white: shows where a bend goes. */
const barrier = (w, s0, s1, side, gap) =>
  run(
    w,
    s0,
    s1,
    side,
    gap,
    3.1,
    (g, len) =>
      g.object({ kind: 'wood', hp: 2.5, drag: 0.012, name: 'bamboo barrier', solid: { w: len, d: 0.4, h: 1.2 } }, () => {
        for (const q of [-1, 1]) {
          g.line([q * len * 0.42, 0, 0.28], [q * len * 0.42, 1.25, -0.05], { w: 3.4, rank: 0, over: 0.05 })
          g.line([q * len * 0.42, 0, -0.35], [q * len * 0.42, 1.25, 0.05], { w: 2.6, rank: 1, over: 0.05 })
        }
        g.tube(
          [
            [-len / 2, 0.98, 0],
            [len / 2, 0.98, 0]
          ],
          0.1,
          'paper',
          { seg: 4, lines: 2, tone: -0.4, cap: false }
        )
        for (const k of [-0.42, -0.02, 0.38])
          g.line([(k - 0.1) * len, 0.98, 0.06], [(k + 0.1) * len, 0.98, 0.06], { w: 5.4, rank: 0, over: 0 })
        g.line([-len / 2, 0.5, 0], [len / 2, 0.5, 0], { w: 3, rank: 1 })
      }),
    { land: true, sink: 0 }
  )
const people = (w, s, side, gap, n, kinds, o = {}) => {
  const p = w.road.at(s, 0, {}),
    d = side * (p.w / 2 + (o.c ?? gap + 3)),
    x = p.x + Math.cos(p.yaw) * d,
    z = p.z - Math.sin(p.yaw) * d
  w.crowd({ x, z, r: 4, n, kinds, look: [p.x, p.z], gap: Math.min(gap, 2), ...o })
}
const lamp = (w, s, side, gap, h) =>
  w.beside(
    s,
    side,
    gap,
    (g, p) => {
      w.take(p.x, p.z, 1)
      g.object({ kind: 'stone', hp: 7, drag: 0.05, name: 'stone lantern' }, () => lantern(g, h))
    },
    { sink: 0.1 }
  )

// ---- the page: sun, brush, peaks, strokes that run down the cliffs, mist
export function summit(w) {
  const { r, s } = w
  w.sun = [-0.1, 5, 1]
  sun(w)
  brushAndDrop(w) // (short shadows: a painter leaves them out)
  const [px, pz] = PEAKS.pagoda
  {
    // in storeys, because one day somebody will squeeze it
    const H = 33,
      y = w.ground(px, pz) - 0.5,
      q = ry(0.35),
      o = { kind: 'wood', name: 'pagoda', range: 340 }
    s.at(px, y, pz, 0.35, (g) => g.object({ kind: 'stone', hp: Infinity, solid: false, shade: false, name: 'pagoda' }, () => pagodaFoot(g)))
    for (let k = 0; k < 5; k++) part(w, 'floor', { X: [px, y + storey(H, k).y, pz], q }, { k }, (g) => pagodaStorey(g, H, k), o)
    const top = storey(H, 4)
    part(w, 'hat', { X: [px, y + top.y + top.h * 0.6, pz], q }, { k: 5 }, (g) => pagodaHat(g, H), { ...o, always: true })
  }
  for (const [a, d, h] of [
    [4.1, 12, 12],
    [5.1, 14, 8]
  ])
    tree(w, px + Math.sin(a) * d, pz + Math.cos(a) * d, 0, { solid: false }, (g) =>
      pine(g, h, { dir: Math.PI / 2 - a, lean: 0.5, pads: 4 })
    )
  for (const [k, p] of Object.entries(PEAKS)) {
    if (k === 'pagoda' || k === 'shrine') continue
    const near = ['finger', 'twin', 'needle', 'needle2', 'falls'].includes(k),
      n = k.startsWith('brush') || near ? 2 : 3
    for (let i = 0; i < n; i++) {
      const a = k === 'falls' ? 0.4 + i * 2.2 : k === 'finger' || k === 'twin' ? 4.5 + i * 0.8 : r() * TAU,
        d = p[2] * (k.startsWith('brush') ? r.range(0.45, 0.6) : r.range(0.15, 0.5)),
        x = p[0] + Math.sin(a) * d,
        z = p[1] + Math.cos(a) * d
      if (w.offRoad(x, z) < 6) continue
      tree(
        w,
        x,
        z,
        0,
        { solid: false },
        (g) =>
          pine(g, near ? r.range(8, 12) : r.range(9, 15), {
            dir: Math.PI / 2 - a,
            lean: r.range(0.3, 0.75),
            pads: near ? 5 : 4,
            light: !near,
            dark: 0.6,
            thick: near ? 1 : 1.4
          }),
        0.8
      )
    }
  }
  // axe-cut strokes: three to five together, starting on the steep and running where water would
  const E = (x, z) => w.edge[Math.round((z - w.z0) / 2) * w.hw + Math.round((x - w.x0) / 2)]
  const rocks = Object.values(PEAKS),
    cuts = [
      [318, 350, -1],
      [404, 440, 1],
      [430, 500, -1],
      [578, 712, 1],
      [578, 712, -1],
      [730, 760, -1]
    ]
  for (let i = 0, n = 0; i < 1200 && n < 130; i++) {
    let X, Z
    if (i % 2) {
      const p = r.pick(rocks),
        a = r() * TAU,
        d = p[2] * r.range(0.45, 1.05)
      X = p[0] + Math.sin(a) * d
      Z = p[1] + Math.cos(a) * d
    } else {
      const c = r.pick(cuts),
        p = at2(w, r.range(c[0], c[1]), c[2], r.range(9, 24))
      X = p.x
      Z = p.z
    }
    if (X < w.x0 + 40 || X > w.x1 - 12 || Z < w.z0 + 20 || Z > w.z1 - 20) continue
    const e = E(X, Z) // (they are looked for where the cliffs are)
    if (e < 9 || e > 120 || w.slope(X, Z) < 2.1 || (Math.abs(Z - 84) < 30 && (X > 30 || X > -62) && r() < 0.85)) continue
    n++
    const c = r.int(3, 5),
      a0 = r() * 6,
      W = r.range(2.6, 5)
    for (let j = 0; j < c; j++) {
      let x = X + Math.cos(a0) * j * 0.9,
        z = Z + Math.sin(a0) * j * 0.9
      const P = [],
        m = r.int(4, 8)
      for (let k = 0; k < m; k++) {
        const gx = w.ground(x + 1.2, z) - w.ground(x - 1.2, z),
          gz = w.ground(x, z + 1.2) - w.ground(x, z - 1.2),
          l = Math.hypot(gx, gz) || 1
        if (l < 2.4) break
        P.push([x - (gx / l) * 0.3, w.ground(x, z) + 0.15, z - (gz / l) * 0.3])
        const st = 0.5 + r() * 0.5
        x -= (gx / l) * st + (r() - 0.5) * 0.25
        z -= (gz / l) * st + (r() - 0.5) * 0.25
      }
      if (P.length > 2) s.path(P, { w: W * (1 - 0.16 * j), rank: j ? 1 : 0, over: 0.2, wob: 1.6 })
    }
  }
  for (const [k, y, a, sz, nm] of [
    ['finger', 6, 2.6, 4.2, 'yama'],
    ['needle', 24, 2.2, 5, 'one']
  ]) {
    const p = PEAKS[k],
      x = p[0] + Math.sin(a) * p[2] * 0.95,
      z = p[1] + Math.cos(a) * p[2] * 0.95
    s.at(x, y, z, a, (g) => seal(g, sz, nm))
  }
  // mist. Standing banks look back at the start; beds lie in the valley; four of them are always on their way somewhere
  for (const [x, y, z, a, h, q, t] of [
    [-30, 17, 236, 120, 22, 3.14, 0.35],
    [10, 22, 330, 150, 34, 3.1, 0.75],
    [-60, 30, 352, 150, 26, 3.0, 0.35],
    [40, 14, 206, 90, 24, 3.5, 0.5],
    [-66, 3, 140, 80, 22, 2.7, 0.55],
    [-40, -4, 112, 60, 16, 2.6, 0.6],
    [70, 12, 150, 70, 22, 3.8, 0.4],
    [-116, 44, 372, 90, 24, 3.0, 0.5],
    [-176, 40, 250, 110, 26, 1.6, 0.45],
    [-196, 28, 190, 120, 30, 1.4, 0.55],
    [-232, 20, 110, 120, 30, 1.2, 0.5],
    [-236, 12, 20, 120, 26, 1.5, 0.5],
    [-110, 6, 60, 90, 24, -1.8, 0.5],
    [60, 4, -20, 110, 20, 3.1, 0.5],
    [70, 12, -104, 90, 18, 4.6, 0.45]
  ])
    fog(w, x, y, z, a, h, q, t)
  for (const [x, y, z, a, b, q, t] of [
    [-84, 2, 236, 90, 60, 0.1, 0.5],
    [-90, -4, 150, 110, 80, 1.3, 0.55],
    [-100, -6, 40, 100, 90, 1.4, 0.55],
    [-52, -9, 70, 90, 60, 0.6, 0.5],
    [-190, 34, 230, 100, 60, 1.5, 0.45],
    [-230, 20, 150, 110, 80, 1.3, 0.5],
    [40, 0, 260, 110, 80, 0.4, 0.45]
  ])
    fogBed(w, x, y, z, a, b, q, t)
  for (const [x, y, z, a, h, q, t, T, dx, dz, f] of [
    [-64, 10, 206, 110, 20, 3.0, 0.5, 74, 34, 6, 0],
    [-112, 26, 150, 100, 22, 1.7, 0.4, 90, 8, 40, 2],
    [-160, 47, 268, 80, 14, 1.6, 0.35, 66, 4, 34, 4],
    [4, 13, 178, 80, 12, 3.14, 0.35, 58, 26, 4, 1],
    [-128, 55.5, 266, 74, 11, 3.0, 0.5, 48, 46, 4, 0.6]
  ])
    fog(w, x, y, z, a, h, q, t, { T, dx, dz, up: 1.6, f })
}

// ---- 0..150: the grid, the stone garden, the great gate
export function start(w) {
  const { r, s } = w
  w.onRoad(START, 0, (g) => {
    mark(
      g,
      [
        [-7.6, 0.05, 0.3],
        [-2, 0.05, -0.12],
        [3, 0.05, 0.1],
        [7.8, 0.05, -0.25]
      ],
      (t) => 1.9 - 0.7 * t + 0.25 * Math.sin(t * 8),
      { n: [0, 1, 0], dry: 1, m: 14, strips: 6 }
    )
  })
  w.onRoad(GATE, 0, (g) => torii(g, 26, 20.5, { plaque: 'toge', strokes: 8, pieces: 7 }))
  {
    const H = 20.5,
      R = H * 0.058,
      p = w.road.at(GATE, 0, {}),
      top = (u) => p.y + H * 0.99 + H * 0.085 * Math.abs(u / (13 + R * 4)) ** 2.6 + 0.12
    w.flock({
      kind: 'crow',
      scare: 24,
      up: 12,
      wide: 20,
      roost: [-10.6, -8.2, -7.4, -3.1, 4.4, 5.2, 9.3, 13.4].map((u) => [p.x + u, top(u), p.z + r.range(-0.6, 0.6)])
    })
  }
  for (const side of [1, -1])
    for (const q of [8, 19, 30, 41, 63, 94, 106, 118, 130]) lamp(w, q + r.range(-0.6, 0.6), side, 3.3, r.range(2.2, 2.9))
  {
    const c = w.road.at(66, 0, {}),
      trig = { x: c.x, z: c.z, r: 22, speed: 14, again: 6.2 }
    for (const side of [1, -1]) {
      const p = at2(w, 58, side, 5.6)
      taiko(w, p.x, w.ground(p.x, p.z) - 0.1, p.z, 0, 1.5, trig, side > 0 ? 0 : 0.6)
    }
  }
  // raked gravel: long lines that part around the stones
  const G = GARDEN,
    isles = [
      [19.5, 34, 1.9],
      [23.5, 38, 1.3],
      [31, 58, 2.3],
      [17.5, 84, 1.6],
      [27.5, 104, 2]
    ]
  for (const [x, z, R] of isles) {
    w.stand(x, z, r() * 6, (g) =>
      g.object({ kind: 'stone', hp: 14, name: 'garden stone', solid: 'round' }, () => {
        rock(g, R * 0.62, { tone: 0.22, tall: 1.25 })
        g.blob(R * 0.7, 0, 0.3, R * 0.5, R * 0.3, R * 0.5, 'stone', { rough: 0.6, seg: 6, tone: 0.1 })
      })
    )
    for (let k = 0; k < 4; k++)
      s.circle([x, G.y + 0.07, z], R + 0.9 + k * 0.62, {
        ry: (R + 0.9 + k * 0.62) * 1.12,
        w: 1.1,
        rank: 1 + (k % 2),
        seg: 22,
        over: 0.1,
        wob: 0.8
      })
  }
  for (let i = 0; i < 12; i++) {
    const x = 13.5 + i * 2.1
    let P = []
    const flush = () => {
      if (P.length > 1) s.path(P, { w: 0.8, rank: 2, over: 0, wob: 0.7 })
      P = []
    }
    for (let z = G.z0 + 4; z < G.z1 - 4; z += 4) {
      if (isles.some(([a, b, R]) => Math.hypot(x - a, (z - b) / 1.12) < R + 2.9)) {
        flush()
        continue
      }
      const X = x + 0.35 * Math.sin(z * 0.09 + i * 0.12),
        y = w.ground(X, z)
      if (Math.abs(y - G.y) > 0.25) {
        flush()
        continue
      }
      P.push([X, y + 0.07, z])
    }
    flush()
  }
  tipper(w, 20.5, 50.5, -1.1)
  falls(w)
  for (const [x, z, h, a, l] of [
    [35, 40, 12, 3.6, 0.5],
    [36.5, 116, 13, 4.2, 0.55],
    [15.5, 112, 9, 3.4, 0.7]
  ])
    tree(w, x, z, 0, {}, (g) => {
      rock(g, 1.6, { tone: 0.35 })
      pine(g, h, { dir: a, lean: l, pads: 6, spread: 1.15 })
    })
  {
    const c = CAVE,
      p = off([c.x, 0, c.z], c.a, 0, 0, 13)
    w.nib(p[0], p[2])
  }
  w.stand(
    -24,
    32,
    1.2,
    (g) => {
      g.object({ kind: 'stone', hp: Infinity, name: 'ink stick', solid: { w: 5, d: 2.2, h: 14 } }, () =>
        g.wonk({ h: 15, lean: [-1.2, 0.6], twist: 0.12 }, () => {
          g.box(0, -1, 0, 4.8, 17, 1.9, 'ink', { tone: 0.95, shard: 3, pen: { w: 4, rank: 0 } })
          for (const z of [1.02, -1.02]) {
            g.path(
              [
                [-2, 0.8, z],
                [-2, 15.2, z],
                [2, 15.2, z],
                [2, 0.8, z]
              ],
              { closed: true, color: 5, w: 3, rank: 0 }
            )
            g.at(0, 0, z, z < 0 ? Math.PI : 0, () => kana(g, 'sumi', 3.7, 0, 9.4, 0.04, { color: 5, w: 6, rank: 0 }))
            g.at(0, 0, z, z < 0 ? Math.PI : 0, () => {
              for (let k = 0; k < 9; k++)
                g.line([-1.1, 4.4 + k * 0.28, 0.04], [1.1, 4.4 + k * 0.28, 0.04], { color: 1, w: 6, rank: 0, over: 0.05 })
              kana(g, 'yama', 1.7, 0, 4.75, 0.08, { color: 5, w: 4.5, rank: 0 })
            })
          }
        })
      )
    },
    { sink: 0.6 }
  )
  people(w, 72, 1, 4, 5, ['lady', 'photographer', 'child', 'hiker'], { pose: 'cheer', c: 6, r: 3 })
  people(w, 70, -1, 4, 5, ['aunt', 'boy', 'monk', 'photographer'], { pose: 'wave', c: 6, r: 3 })
  w.person({ kind: 'painter', x: 13.2, z: 26, yaw: -0.4, pose: 'work' })
  w.person({
    kind: 'sweeper',
    path: [
      [16, 66],
      [25, 72]
    ],
    speed: 0.4
  })
}

// ---- 150..345: linked esses with a drop on either hand
export function climb(w) {
  const { r } = w
  pines(w, [
    [150, 1, 8, 12, 0.6, 6],
    [184, 1, 8.5, 11, 0.5, 5],
    [206, -1, 5.4, 9, 0.35, 4],
    [232, -1, 5.5, 11, 0.5, 5],
    [264, 1, 7.5, 13, 0.7, 6],
    [318, -1, 6, 8, 0.4, 4]
  ])
  for (let i = 0; i < 18; i++)
    byRoad(
      w,
      r.range(140, 330),
      r.sign(),
      r.range(3.6, 8),
      { kind: 'stone', hp: 14, name: 'rock', solid: 'round', detail: undefined },
      (g) => rock(g, r.range(0.6, 1.5), { tone: r.range(0.05, 0.45), tall: r.range(0.6, 1.3) })
    )
  barrier(w, 158, 190, 1, 2.3)
  barrier(w, 210, 246, -1, 2.3)
  barrier(w, 262, 292, 1, 2.3)
  barrier(w, 316, 342, -1, 2.2)
  w.beside(
    249,
    1,
    13,
    (g) => {
      kanji(g, 'toge', 16, { fat: 1.05 })
      g.at(-9.2, 0.8, 0.5, 0, () => seal(g, 2.8, 'yama'))
    },
    { yaw: -1.05, y: w.road.at(249).y + 3.5 }
  )
  for (const [q, side, gap] of [
    [200, 1, 3],
    [252, -1, 3]
  ])
    barrels(w, q, side, gap, 4)
  for (const [q, side, gap, c] of [
    [222, 1, 3, 'red'],
    [226, 1, 4.2, 'paper'],
    [270, -1, 3, 'red'],
    [274, -1, 4.4, 'indigo']
  ])
    parasol(w, q, side, gap, c, 1.3)
  heap(w, 298, -1, 3.1)
  toad(w)
  people(w, 200, -1, 4, 4, ['hiker', 'photographer'])
  people(w, 278, -1, 5, 3, ['hiker', 'lady'], { c: 6.5 })
}

// ---- 345..720: three stacked hairpins and the ridge
export function pass(w) {
  const { r } = w
  wallRun(w, 318, 344, -1, 4.6, upTo(w, -1))
  wallRun(w, 346, 402, 1, 5.2, 5.2)
  wallRun(w, 404, 440, 1, 4.4, upTo(w, 1))
  wallRun(w, 492, 526, -1, 4.4, upTo(w, -1))
  wallRun(w, 526, 582, 1, 5.2, 5.6)
  wallRun(w, 430, 494, -1, 4.6, 1.1, { size: 0.8, batter: 0.05 })
  for (let i = 0; i < 8; i++) jizo(w, 347 + i * 1.7, 1, 3.4, 1.15)
  for (let i = 0; i < 6; i++) jizo(w, 562 + i * 1.8, 1, 3.4, 1.2)
  for (const [q, side, gap, n] of [
    [368, -1, 2.4, 3],
    [378, -1, 3.4, 4],
    [458, 1, 2.4, 3],
    [468, 1, 3.2, 4],
    [560, -1, 3.2, 4]
  ])
    barrels(w, q, side, gap, n)
  for (const [q, side, c] of [
    [362, -1, 'red'],
    [388, -1, 'paper'],
    [392, -1, 'red'],
    [450, 1, 'paper'],
    [476, 1, 'red'],
    [480, 1, 'indigo'],
    [536, -1, 'red'],
    [568, -1, 'paper'],
    [572, -1, 'red']
  ])
    parasol(w, q, side, 2.8, c, 1.4)
  barrier(w, 350, 398, 1, 2.2)
  barrier(w, 436, 488, -1, 2.2)
  barrier(w, 528, 578, 1, 2.2)
  for (const [q, side, gap, h, lean] of [
    [373, -1, 5.2, 9, 0.3],
    [462, 1, 5.2, 10, 0.35],
    [552, -1, 5.6, 11, 0.4]
  ])
    byRoad(w, q, side, gap, { hp: 11 }, (g) => {
      rock(g, 1.5, { tone: 0.35 })
      pine(g, h, { dir: r() * 6, lean, pads: 5, low: 0.58, spread: 0.8 })
    })
  bellTower(w, 466, -1, 7.4)
  {
    const c = w.road.at(466, 0, {}),
      trig = { x: c.x, z: c.z, r: 18, speed: 8, again: 15 }
    ;[449.5, 452.4, 455.3].forEach((q, i) => {
      const p = at2(w, q, -1, 6.4)
      monk(w, p.x, w.ground(p.x, p.z), p.z, Math.atan2(c.x - p.x, c.z - p.z), 0.15 + i * 0.28, trig, i === 1 ? 'ink' : 'indigo')
    })
  }
  for (const q of [439, 443, 482, 488])
    w.beside(
      q,
      -1,
      6.4,
      (g) =>
        banner(g, r.range(6.5, 8.5), {
          sign: r.pick(['toge', 'kiri', 'haya', 'yama']),
          red: q === 443,
          color: q === 443 ? 'red' : 'paper',
          ink: q === 443 ? { color: 5 } : {}
        }),
      { yaw: Math.PI }
    )
  people(w, 484, -1, 5.4, 5, ['photographer', 'hiker', 'child', 'lady'], { r: 3, pose: 'wave' })
  people(w, 384, 1, 1, 3, ['monk', 'pilgrim'], { r: 1.4, c: 2.6 })
  people(w, 574, 1, 1, 3, ['photographer', 'hiker'], { r: 1.4, c: 2.6 })
  w.person({ kind: 'painter', x: -108, z: 326, yaw: 2.6, pose: 'work' })
  w.beside(566, 1, 14, (g) => kanji(g, 'toge', 16, { fat: 1.05 }), { y: w.road.at(566).y + 6.5 })
  // the ridge: ropes, wind, and one breath of a circle to drive through
  const rope = (g, len) =>
    g.object({ kind: 'wood', hp: 2.5, drag: 0.01, name: 'rope rail', solid: { w: len, d: 0.35, h: 1.1 } }, () => {
      g.tube(
        [
          [-len / 2, -0.4, 0],
          [-len / 2 + 0.04, 1.2, 0]
        ],
        [0.15, 0.12],
        'ink',
        { seg: 5, lines: 0, tone: 1 }
      )
      g.path(
        [-0.5, -0.25, 0, 0.25, 0.5].map((u) => [u * len, 1.02 - 0.4 * (1 - 4 * u * u), 0]),
        { w: 5, rank: 0, over: 0, wob: 1.5 }
      )
      for (const u of [-0.2, 0.18])
        g.path(
          [
            [u * len, 0.68, 0.02],
            [u * len + 0.14, 0.52, 0.02],
            [u * len - 0.02, 0.4, 0.02],
            [u * len + 0.13, 0.22, 0.02]
          ],
          { w: 3, rank: 1, over: 0 }
        )
    })
  run(w, 590, 712, 1, 1.5, 4.6, rope, { land: true, sink: 0 })
  run(w, 590, 704, -1, 1.5, 4.6, rope, { land: true, sink: 0 })
  // (none on the right before 700: that side belongs to the pagoda)
  for (const [q, side, gap, h] of [
    [604, 1, 4.5, 9],
    [636, 1, 4, 11],
    [664, 1, 4.4, 12],
    [703, -1, 4.6, 10]
  ])
    byRoad(w, q, side, gap, { hp: 11 }, (g, i) => {
      rock(g, 1.7, { tone: 0.4, tall: 0.9 })
      const sx = i.side > 0 ? 1 : -1
      pine(g, h, { dir: sx > 0 ? 0.35 : Math.PI - 0.35, lean: 0.85, wind: 0.9, pads: 6, thick: 1.15 })
    })
  enso(w, 676, 556)
  w.beside(676, -1, 7.4, (g) => g.at(0, 0.6, 0, 0, () => seal(g, 2.4, 'one')), { yaw: 0.9, y: w.road.at(676).y - 1.6 })
  for (const [k, a, b] of [
    ['monk', 640, 658],
    ['pilgrim', 612, 630]
  ])
    w.person({ kind: k, path: [at2(w, a, -1, 0.9), at2(w, b, -1, 0.9)].map((q) => [q.x, q.z]), speed: 0.8 })
  people(w, 652, 1, 0.8, 2, ['photographer', 'hiker'], { r: 0.8, c: 1.9 })
}

/** Straight on where the road bends: through the word for mist, down to the old stone road. */
export function leap(w) {
  const { s, r } = w,
    X = LEAP.x
  s.at(-139.5, 51.8, 145, 0.02, (g) => {
    // (only a dragon gets at it: the small solid sits far above every car)
    g.object(
      { kind: 'paper', hp: Infinity, solid: { w: 0.5, d: 0.5, x: 9, y: 16, h: 0.5 }, shade: false, name: 'the word for mist', detail: 0 },
      () => kanji(g, 'kiri', 21)
    )
    g.at(-13, 0.6, 0.4, 0, () => seal(g, 3.2, 'yama'))
  })
  for (const [x, y, z, a, h, t] of [
    [-136, 45, 147.5, 110, 30, 1],
    [-142, 42, 141, 120, 32, 1],
    [-138, 40, 132, 120, 30, 1],
    [-148, 34, 110, 110, 24, 0.6],
    [-136, 29, 84, 90, 20, 0.4]
  ])
    fog(w, x, y, z, a, h, 0, t)
  for (const [x, y, z, a, b, t] of [
    [-124, 34, 120, 60, 40, 0.6],
    [-170, 30, 112, 50, 60, 0.6],
    [-122, 22, 66, 60, 60, 0.6]
  ])
    fogBed(w, x, y, z, a, b, 0, t)
  w.nib(-143.2, 147.5, 51.2)
  for (const [z, side] of [
    [128, 1],
    [128, -1],
    [108, 1],
    [108, -1],
    [40, 1],
    [26, 1]
  ])
    w.stand(
      X(z) + side * (z > 90 ? 9.2 : 5.4),
      z,
      side > 0 ? -1.57 : 1.57,
      (g) => g.object({ kind: 'stone', hp: 7, drag: 0.05, name: 'stone lantern' }, () => lantern(g, 2.2)),
      { sink: 0.15 }
    )
  s.at(X(70), w.ground(X(70), 70), 70, Math.atan2(X(60) - X(80), -20) + Math.PI, (g) =>
    torii(g, 10.6, 8.4, { hp: 9, strokes: 5, name: 'old gate' })
  )
  for (const [z, side] of [
    [96, -1],
    [86, 1],
    [58, 1],
    [50, -1],
    [34, 1]
  ])
    w.stand(X(z) + side * r.range(5, 6), z, r() * 6, (g) =>
      g.object({ kind: 'stone', hp: 14, name: 'rock', solid: 'round' }, () => rock(g, r.range(0.7, 1.2), { tone: 0.3 }))
    )
}

// ---- 720..1075: cherry trees, then bamboo
export function descent(w) {
  const { r, s } = w,
    list = [
      [738, 1, 5, 9],
      [750, 1, 12, 11],
      [764, -1, 6, 8],
      [772, 1, 5.5, 10],
      [786, 1, 4.6, 12],
      [796, -1, 5, 9],
      [800, 1, 11, 12],
      [812, 1, 5, 11],
      [824, -1, 5.5, 10],
      [828, 1, 13, 13],
      [840, 1, 4.8, 12],
      [850, -1, 5, 8],
      [856, 1, 10, 12],
      [868, 1, 5, 11],
      [880, -1, 5.5, 11],
      [886, 1, 12, 12],
      [894, 1, 5, 10],
      [908, -1, 6, 9]
    ]
  for (const [q, side, gap, h] of list)
    byRoad(w, q, side, gap, { name: 'cherry tree', hp: 9, solid: { w: 1, d: 1, h: 4 } }, (g) =>
      cherry(g, h, { dir: IN + r.range(-0.7, 0.7), lean: gap < 8 ? 0.42 : 0.2, near: gap < 8 })
    )
  for (const [q, h] of [
    [786, 12],
    [812, 11],
    [840, 12],
    [868, 11]
  ])
    shower(w, q, 1, 4.8, h)
  shower(w, 824, -1, 5.5, 10)
  for (let i = 0; i < 190; i++)
    w.onRoad(r.range(735, 915), r.sign() * r.range(2, 13), (g) => {
      const a = r() * 3,
        k = r.range(0.12, 0.4),
        y = 0.05
      g.piece(
        [
          [-k, y, 0],
          [0, y, k * 0.7],
          [k * 1.2, y, 0],
          [0, y, -k * 0.6]
        ].map(([x, h, z]) => {
          const p = g.xf([x * Math.cos(a) - z * Math.sin(a), h, x * Math.sin(a) + z * Math.cos(a)])
          p[1] = Math.max(p[1], w.ground(p[0], p[2]) + 0.05)
          return p
        }),
        [0, 1, 2, 0, 2, 3],
        [0, 1, 0],
        'pink',
        0.02
      )
    })
  barrier(w, 757, 776, -1, 2.3)
  barrier(w, 800, 866, 1, 2.3)
  barrier(w, 906, 930, -1, 2.3)
  barrier(w, 1000, 1056, 1, 2.3)
  for (const [q, side, c] of [
    [770, 1, 'red'],
    [818, -1, 'paper'],
    [834, -1, 'red'],
    [846, -1, 'indigo'],
    [872, -1, 'red'],
    [902, 1, 'paper']
  ])
    parasol(w, q, side, 3, c, 1.5)
  {
    const p = at2(w, 838, 1, 18)
    kite(w, p.x, p.z, -2.75, 33)
  }
  for (const [q, side, gap] of [
    [779, -1, 2.6],
    [788, -1, 3.4],
    [803, 1, 2.8],
    [809, 1, 4],
    [821, -1, 2.6],
    [830, -1, 3.8],
    [843, -1, 2.8],
    [858, 1, 2.8],
    [866, -1, 3],
    [876, 1, 3.2]
  ])
    w.beside(
      q,
      side,
      gap,
      (g) =>
        g.object({ kind: 'wood', hp: 1.5, toss: true, drag: 0.012, name: 'tea bench' }, () => {
          g.box(0, 0.36, 0, 2, 0.1, 0.95, 'red', { shard: 1, tone: -0.05, pen: { w: 2 } })
          for (let i = 0; i < 4; i++)
            g.line([-1, 0.475, -0.4 + i * 0.27], [1, 0.475, -0.4 + i * 0.27], { color: 1, w: 6, rank: 0, over: 0.03 })
          for (const a of [-0.85, 0.85]) g.box(a, 0, 0, 0.1, 0.36, 0.8, 'bark', { shard: 9, tone: 0.8, pen: { w: 1.6 } })
          g.lathe(
            [
              [0.07, 0.46],
              [0.11, 0.6],
              [0, 0.6]
            ],
            'paper',
            { x: 0.4, z: 0.15, seg: 6, pen: { w: 1.4 } }
          )
        }),
      { yaw: r.range(-0.4, 0.4) }
    )
  s.at(-122, 19, 17, -1.05, (g) => {
    kanji(g, 'haya', 21, { fat: 1.1 })
    g.at(-13, 0.3, 0.4, 0, () => seal(g, 3.2, 'one'))
  })
  // bamboo: near rows whip past, the grove behind is only strokes
  const clump = (g, near, n) => {
      for (let i = 0; i < n; i++) {
        const a = r() * TAU
        bamboo(
          g,
          Math.cos(a) * 0.8 * r(),
          Math.sin(a) * 0.7 * r(),
          r.range(9, 14.5),
          r.range(-1.5, 1.5),
          near ? r.range(1, 6.5) : r.range(-1, 3),
          { leaves: near ? 5 : 4, rad: r.range(0.07, 0.12), tone: r.range(0, 0.4) }
        )
      }
    },
    C = CLEARING
  for (const side of [1, -1])
    w.every(
      922,
      1062,
      () => r.range(2.5, 3.5),
      (q) => {
        if (side < 0 && q < 972) return
        for (const gap of [r.range(3, 4.6), r.range(6, 9.5)]) {
          if (side > 0 && q > 1002 && q < 1036 && gap > 5) continue
          w.beside(
            q + r.range(-1, 1),
            side,
            gap,
            (g, p) => {
              if (w.offRoad(p.x, p.z) < 2.4) return
              g.object({ kind: 'foliage', hp: 4, drag: 0.035, name: 'bamboo', solid: { w: 1.5, d: 1.2, h: 5 }, detail: 0 }, () =>
                clump(g, gap < 5, gap < 5 ? 4 : 3)
              )
            },
            { sink: 0.2 }
          )
        }
      }
    )
  // the curtain: each clump stands on the one before it, from the middle outwards. Break one and the rest follow, like beads
  {
    const line = [...Array(13).keys()].map((i) => 1004 + i * 2.5),
      ids = [],
      put = (i, on) => {
        w.beside(
          line[i],
          1,
          6.8 + (i % 2) * 0.5,
          (g) => {
            ids[i] = g.object(
              { kind: 'foliage', hp: 3, drag: 0.02, on, name: 'bamboo curtain', solid: { w: 2.5, d: 1.1, h: 5 }, detail: 0 },
              () => {
                clump(g, true, 4)
                bamboo(g, 0, 0.3, 13, 0, 1, { leaves: 6 })
              }
            )
          },
          { sink: 0.2 }
        )
      }
    put(6, 0)
    for (let k = 1; k < 7; k++) {
      put(6 - k, ids[7 - k])
      put(6 + k, ids[5 + k])
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU,
      d = C.r + r.range(1, 5),
      x = C.x + Math.cos(a) * d,
      z = C.z + Math.sin(a) * d
    if (w.offRoad(x, z) < 9 || (x > C.x + 4 && Math.abs(z - C.z) < 6)) continue
    w.stand(
      x,
      z,
      r() * 6,
      (g) =>
        g.object({ kind: 'foliage', hp: 4, drag: 0.03, name: 'bamboo', solid: { w: 1.2, d: 1.2, h: 5 }, detail: 0 }, () => {
          for (let k = 0; k < 2; k++)
            bamboo(g, r.range(-0.6, 0.6), r.range(-0.6, 0.6), r.range(10, 14), r.range(-2, 2), r.range(-2, 2), { leaves: 4 })
        }),
      { sink: 0.2 }
    )
  }
  w.nib(C.x - 1.5, C.z)
  w.stand(C.x - 6, C.z + 1, 1.5, (g) =>
    g.object({ kind: 'stone', hp: 9, name: 'forgotten jizo' }, () => {
      g.at({ scale: 2.1 }, () => {
        g.lathe(
          [
            [0.36, 0],
            [0.36, 0.14],
            [0.27, 0.16],
            [0.3, 0.4],
            [0.24, 0.74],
            [0.12, 0.84]
          ],
          'stone',
          { seg: 8, rings: [1], tone: 0.2, pen: { w: 2.4 } }
        )
        g.blob(0, 1.02, 0, 0.2, 0.22, 0.2, 'stone', { rough: 0.03, seg: 8, tone: 0.05 })
        for (let i = 0; i < 6; i++)
          g.line([-0.2 + i * 0.02, 0.8 - i * 0.055, 0.27], [0.2 - i * 0.02, 0.8 - i * 0.055, 0.27], { color: 1, w: 6, rank: 0, over: 0.02 })
      })
    })
  )
  for (let i = 0; i < 400; i++) {
    const q = r.range(918, 1068),
      side = r.sign(),
      gap = r.range(10, 24)
    if (side < 0 && q < 976) continue
    const p = at2(w, q, side, gap)
    if (w.offRoad(p.x, p.z) < 8 || Math.hypot(p.x - C.x, p.z - C.z) < C.r + 1 || (side > 0 && q > 1004 && q < 1034 && gap < 20)) continue
    const y = w.ground(p.x, p.z),
      h = r.range(8, 13)
    s.path(
      [
        [p.x, y, p.z],
        [p.x + r.range(-0.3, 0.3), y + h * 0.5, p.z],
        [p.x + r.range(-1.6, 1.6), y + h, p.z + r.range(-1.6, 1.6)]
      ],
      { w: r.range(3, 6), rank: 0, over: 0, wob: 0.8 }
    )
  }
  people(w, 790, 1, 5, 5, ['aunt', 'lady', 'photographer', 'child'], { r: 5 })
  people(w, 860, 1, 5, 4, ['aunt', 'painter', 'lady'], { r: 4 })
  people(w, 880, -1, 4, 3, ['child', 'boy', 'aunt'], { r: 3, pose: 'wave' })
  w.person({ kind: 'sweeper', path: [at2(w, 908, 1, 1.4), at2(w, 920, 1, 1.4)].map((q) => [q.x, q.z]), speed: 0.6 })
  w.person({ kind: 'monk', x: C.x - 3.4, z: C.z + 2.6, yaw: -1.2 })
}

// ---- 1075..1283: the village, the tea house, the bridge
export function village(w) {
  const { r, s } = w,
    sign = ['sumi', 'yama', 'haya', null]
  let i = 0
  for (const [side, list] of [
    [
      1,
      [
        [1081, 8],
        [1090, 7.4],
        [1099, 8.4],
        [1126, 7.6],
        [1135, 8.4],
        [1144, 7.4],
        [1153, 8]
      ]
    ],
    [
      -1,
      [
        [1084, 8.4],
        [1093.5, 8],
        [1102.5, 7.6],
        [1111.5, 8.6],
        [1121, 7.8]
      ]
    ]
  ])
    for (const [q, W] of list)
      w.beside(
        q,
        side,
        3.6,
        (g, p) => {
          w.take(p.x, p.z, 5)
          machiya(g, W, 7, { two: r() < 0.75, mark: sign[i % 4], cloth: i % 5 === 2 ? 'red' : i % 3 ? 'indigo' : 'paper', lit: i % 2 })
          i++
        },
        { sink: 0.15 }
      )
  // shrine stair between two houses: wide enough for a car with no respect
  const X = STAIR.x,
    z0 = STAIR.z0,
    n = STAIR.n,
    last = z0 - n * 1.25
  for (let k = 0; k < n; k++) {
    const z = z0 - k * 1.25,
      y = STAIR.y + (k + 1) * 1.25 * STAIR.rise
    s.at(X, y - 1.2, z - 0.6, 0, (g) =>
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'stair', detail: 0 }, () =>
        g.box(0, 0, 0, 6.4 - k * 0.04, 1.14, 1.4, 'stone', { shard: 3, tone: -0.05 + (k % 3) * 0.07, pen: { w: 3, rank: k % 2 } })
      )
    )
    if (k % 5 === 2) s.at(X, y, z, 0, (g) => torii(g, 7, 5.8, { hp: 9, strokes: 3, name: 'little torii' }))
    if (k % 5 === 0)
      for (const q of [-1, 1])
        s.at(X + q * 4.5, w.ground(X + q * 4.5, z) - 0.1, z, 0, (g) =>
          g.object({ kind: 'stone', hp: 8, name: 'stone lantern' }, () => lantern(g, 2.2))
        )
  }
  s.at(X, w.ground(X, last - 11) - 0.2, last - 11, 0, (g) =>
    g.object({ kind: 'wood', hp: Infinity, solid: { w: 7, d: 5.4, h: 3.4 }, name: 'shrine' }, () => {
      g.box(0, 0, 0, 7, 3.4, 5.4, 'paper', { shard: 3, tone: -0.2, pen: { w: 3.4, rank: 0 } })
      g.at(0, 0, 2.75, 0, () => noren(g, 0, 2.9, 4, 1, 'red', 5))
      roof(g, 3.5, 2.7, 3.3, 4, { over: 2, up: 1.1, k: 0.4, tone: 0.7, edge: 5.5 })
    })
  )
  w.nib(X, last - 6)
  for (const [x, z, h] of [
    [-76, -124, 12],
    [-52, -126, 13],
    [-108, -120, 10],
    [-36, -120, 11],
    [-120, -112, 9],
    [-101, -140, 13]
  ])
    tree(w, x, z, 0, {}, (g) => {
      rock(g, 1.8, { tone: 0.3 })
      pine(g, h, { dir: r() * 6, lean: 0.4, pads: 6 })
    })
  // carp over the street, and the poles they fly from
  for (const [q, d, y, len, R, o] of [
    [1096, 1.4, 9.4, 14.5, 1.9, { color: 'ink', tone: 0.75 }],
    [1117, -2.2, 8.8, 11, 1.5, { color: 'red', tone: 0.02, red: true }],
    [1137, 2.6, 8.2, 7.6, 1.1, { color: 'indigo', tone: 0.3 }]
  ]) {
    carp(w, q, d, y, len, R, o)
    w.onRoad(q, 0, (g, pp) => {
      const U = pp.w / 2 + 2.9
      g.path(
        [-1, -0.5, 0, 0.5, 1].map((u) => [u * U, y + 0.5 + 1.3 * u * u, 0]),
        { w: 3.6, rank: 0, over: 0 }
      )
      for (const u of [-1, 1])
        g.object({ kind: 'wood', hp: 9, name: 'pole', solid: { w: 0.4, d: 0.4, x: u * U } }, () => {
          g.tube(
            [
              [u * U, -0.3, 0],
              [u * U, y + 2.4, 0]
            ],
            [0.15, 0.09],
            'bark',
            { seg: 5, lines: 1, tone: 0.8 }
          )
        })
    })
  }
  for (const [q, y, k] of [
    [1083, 6.4, 7],
    [1107, 6.2, 8],
    [1127, 6.5, 7],
    [1147, 6.1, 8]
  ])
    lanterns(w, q, y, k)
  for (const [q, side, gap, k] of [
    [1087, -1, 1.9, 2],
    [1107, 1, 2, 3],
    [1130, -1, 2.2, 4],
    [1139, 1, 1.9, 2],
    [1160, 1, 2.4, 3],
    [1136, -1, 3, 3]
  ])
    barrels(w, q, side, gap, k)
  for (const [q, side, c] of [
    [1078, 1, 'red'],
    [1097, -1, 'red'],
    [1116, -1, 'indigo'],
    [1126, -1, 'red'],
    [1148, 1, 'red'],
    [1156, 1, 'paper'],
    [1140, -1, 'paper']
  ])
    parasol(w, q, side, 2.1, c, 1.3)
  // the last bend: a paper house laid right across the short way; drums, banners and a crane on the long way round
  gallery(w, -24.2, -74.4, 0.942 - Math.PI)
  mill(w, -17.5, -46.5, 2.5)
  tree(w, -40, -57, 0, {}, (g) => pine(g, 11, { dir: 3, lean: 0.5, pads: 6 }))
  barrier(w, 1168, 1212, 1, 2.3)
  for (const [q, red] of [
    [1172, 0],
    [1181, 1],
    [1199, 0],
    [1208, 1]
  ])
    w.beside(q, 1, 5.2, (g) =>
      banner(g, r.range(7, 9.5), {
        sign: r.pick(['sumi', 'toge', 'haya']),
        red: !!red,
        color: red ? 'red' : 'paper',
        ink: red ? { color: 5 } : {}
      })
    )
  for (const [q, gap, h] of [
    [1174, 13, 14],
    [1210, 12, 12]
  ])
    byRoad(w, q, 1, gap, {}, (g) => {
      rock(g, 2.2, { tone: 0.35 })
      pine(g, h, { dir: r.range(1, 2.2), lean: 0.6, pads: 6 })
    })
  for (const q of [1170, 1204]) lamp(w, q, 1, 3.6, 2.6)
  {
    const c = w.road.at(1189, 0, {}),
      p = at2(w, 1189, 1, 6.4)
    taiko(
      w,
      p.x,
      w.ground(p.x, p.z) - 0.1,
      p.z,
      Math.atan2(p.x - c.x, p.z - c.z),
      1.35,
      { x: c.x, z: c.z, r: 26, speed: 7, slide: true, again: 6.2 },
      0.4
    )
  }
  crane(w, 44, -90)
  w.flock({ kind: 'crane', x: 33, z: -86, r: 6, n: 6, scare: 27, up: 10, wide: 24 })
  w.flock({ kind: 'swallow', x: 0, z: -33, y: -4, n: 7, flying: true, up: 7, wide: 17 })
  bridge(w)
  for (const o of w.objs) if (o && (o.y1 - o.y0 > 3.2 || o.kind === 7)) o.moving = true // big things cast no shadow: in ink there are none, only the small ones sit on a touch of grey
  for (const [q, sd, k, kinds, o] of [
    [1090, 1, 3, ['keeper', 'child', 'lady'], {}],
    [1113, 1, 5, ['aunt', 'boy', 'child', 'monk', 'pilgrim'], { r: 2.4, c: 3.2, pose: 'cheer' }],
    [1094, -1, 3, ['keeper', 'boy', 'lady'], {}],
    [1125, -1, 3, ['aunt', 'child', 'keeper'], { pose: 'wave' }],
    [1150, 1, 3, ['lady', 'hiker', 'monk'], {}],
    [1143, -1, 4, ['boy', 'child', 'photographer', 'aunt'], { c: 3 }]
  ])
    people(w, q, sd, 0.8, k, kinds, { r: 1.5, c: 2.1, ...o })
  people(w, 1200, 1, 4.5, 6, ['photographer', 'child', 'lady', 'hiker'], { r: 4, pose: 'wave' })
  w.person({ kind: 'sweeper', x: X + 5, z: z0 + 1.6, yaw: 0.4, pose: 'work' })
  for (let k = 0; k < 230; k++) {
    const q = r() * L,
      side = r.sign(),
      a = at2(w, q, side, r.range(0.7, 5.5))
    if ((q > 1075 && q < 1175) || q > LIP - 30 || q < 134 || w.offRoad(a.x, a.z) < 0.6) continue
    tuft(s, a.x, w.ground(a.x, a.z), a.z, r.range(0.4, 1))
  }
}
/** Black timber over a white gorge. */
function bridge(w) {
  const b0 = M.bridge + 5,
    b1 = M.bridge + 61
  for (const side of [1, -1]) {
    run(
      w,
      side < 0 ? b0 + 11 : b0,
      b1,
      side,
      0.32,
      3.1, // (the right-hand rail starts late: whoever comes through the tea house joins the deck there)
      (g, len, q) => {
        const sl = Math.tan(q.tilt),
          Y = (x, y) => y + x * sl
        g.object({ kind: 'wood', hp: 9, drag: 0.1, name: 'bridge rail', solid: { w: len, d: 0.4, h: 1.3 } }, () => {
          g.box(-len / 2, -0.7 + Y(-len / 2, 0), 0, 0.3, 2.15, 0.3, 'wood', { shard: 9, tone: 0.75, pen: { w: 3, rank: 0 } })
          g.lathe(
            [
              [0.16, 1.45],
              [0.24, 1.56],
              [0.2, 1.72],
              [0, 1.95]
            ].map(([a, y]) => [a, y + Y(-len / 2, 0)]),
            'ink',
            { x: -len / 2, seg: 6, tone: 1, lines: false }
          )
          for (const [y, wd] of [
            [1.22, 6],
            [0.75, 4]
          ])
            g.line([-len / 2, Y(-len / 2, y), 0], [len / 2, Y(len / 2, y), 0], { w: wd, rank: 0, over: 0.05 })
          g.quad(
            [-len / 2, Y(-len / 2, -0.75), 0.05],
            [len / 2, Y(len / 2, -0.75), 0.05],
            [len / 2, Y(len / 2, 0.12), 0.05],
            [-len / 2, Y(-len / 2, 0.12), 0.05],
            'wood',
            { both: true, shard: 9, tone: 0.65 }
          )
          for (let k = 1; k < 4; k++) {
            const x = -len / 2 + (k / 4) * len
            g.line([x, Y(x, 0.1), 0], [x, Y(x, 1.2), 0], { w: 2.4, rank: 1 })
          }
        })
      },
      { sink: 0 }
    )
  }
  for (const q of [0.16, 0.34, 0.5, 0.66, 0.84])
    w.onRoad(lerp(b0, b1, q), 0, (g, a) => {
      const X = a.w / 2,
        y = Math.min(-3, w.ground(a.x, a.z) - a.y - 1)
      for (const u of [-1, -0.33, 0.33, 1])
        g.tube(
          [
            [u * X, -0.2, 0],
            [u * X * 1.25, y, 0]
          ],
          [0.34, 0.46],
          'bark',
          { seg: 5, lines: 0, tone: 0.9, cap: false }
        )
      for (let k = 0; k < 4; k++) {
        const y0 = lerp(-0.6, y, k / 4),
          y1 = lerp(-0.6, y, (k + 1) / 4),
          f = (t) => X * (1 + 0.25 * t)
        g.line([-f(k / 4), y0, 0.2], [f((k + 1) / 4), y1, 0.2], { w: 5, rank: 0 })
        g.line([f(k / 4), y0, 0.2], [-f((k + 1) / 4), y1, 0.2], { w: 5, rank: 0 })
        beam(g, X * (1 + 0.25 * (k / 4)), () => y0 - 0.2, 0.4, 0.4, 'bark', 0.9, 1)
      }
    })
  for (const [q, side] of [
    [b0 - 1, 1],
    [b0 + 10, -1],
    [b1 + 1, 1],
    [b1 + 1, -1]
  ])
    w.beside(q, side, 0.9, (g) =>
      g.object({ kind: 'wood', hp: 11, drag: 0.12, name: 'bridge post' }, () => {
        g.lathe(
          [
            [0.42, -0.4],
            [0.42, 2.3],
            [0.5, 2.36],
            [0.5, 2.5]
          ],
          'wood',
          { seg: 8, tone: 0.75, rings: [2], pen: { w: 3 } }
        )
        g.lathe(
          [
            [0.3, 2.5],
            [0.48, 2.75],
            [0.36, 3.05],
            [0, 3.5]
          ],
          'ink',
          { seg: 8, tone: 1, lines: false }
        )
      })
    )
}
export { barrels, barrier, jizo, lamp, parasol, run, wallRun, upTo }
