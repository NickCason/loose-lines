// Pen and watercolour: a harbour town that grows round any line. The sea is always at the foot of the page and the hills at its head; the town lies round the start, fields and cypresses round the rest. Houses, boats, trees and people are Porto Storto's own.
import { clamp, fbm, lerp, noise2, smooth, TAU } from '../../core/math.js'
import porto from '../porto.js'
import {
  autovelox,
  balloons,
  dog,
  football,
  goat,
  jumpingGoat,
  jury,
  mill,
  mutandoni,
  painter,
  pyramid,
  rack,
  sail,
  sister,
  spotOn,
  stand3,
  track,
  waiter,
  whale
} from '../porto/acts.js'
import { acrossWashing, bunting, buttress, house, overpass, row, shack, startAgain, style } from '../porto/houses.js'
import { SEA } from '../porto/land.js'
import { cat } from '../porto/cat.js'
import { NAP } from '../porto/hunt.js'
import { aqueduct, campanile, church, dir, festa, fountain, gate, moka } from '../porto/marks.js'
import {
  agave,
  amphora,
  ape,
  barrel,
  bench,
  board,
  boat,
  boatsAgain,
  bollard,
  bush,
  chair,
  citrus,
  crate,
  cypress,
  deckchair,
  FISH,
  gelato,
  gull,
  kiosk,
  kitty,
  lamp,
  netRack,
  olive,
  palm,
  parasol,
  pine,
  pot,
  potsPile,
  scooter,
  stall,
  table
} from '../porto/props.js'

const RISE = 0.045,
  COLS = ['cream', 'ochre', 'rose', 'pink', 'white', 'coral', 'lemon', 'terra', 'sky'],
  PEOPLE = ['stroller', 'signora', 'comare', 'dama', 'tourist', 'umarell', 'guest'],
  FANS = ['tifoso', 'tifosa', 'tourist', 'kid', 'kid2', 'signora', 'tifoso', 'guest'],
  BED = [9.2, 7.6] // widths of the two houses it takes to carry the cat

export const lie = {
  hill: (x, z, half) => 0.7 + RISE * Math.max(0, z + half[1]),
  dig: 2.2,
  floor: 0.4,
  kind: (town) => (town > 0.5 ? 'cobble' : 'asphalt')
}
/** Where the water begins: a line under the drawing that follows it like a coast follows its hills. */
function coast({ R, half }) {
  const step = 8,
    n = Math.ceil((half[0] + 180) / step),
    low = -half[1],
    most = [...Array(2 * n + 1).keys()].map((i) => {
      const x = (i - n) * step
      let m = low + 40
      for (let j = 0; j < R.n; j += 3) if (Math.abs(R.x[j] - x) < 30) m = Math.min(m, R.z[j] - R.w[j] / 2 - 12.5)
      return Math.abs(x) > half[0] - 10 ? Math.min(m, low - 4 + 9 * noise2(x * 0.02, 4)) : m
    })
  let c = most.slice()
  for (let q = 0; q < 60; q++) c = c.map((v, i) => Math.min(most[i], ((c[i - 1] ?? v) + 2 * v + (c[i + 1] ?? v)) / 4))
  return {
    step,
    n,
    at(x) {
      const f = clamp(x / step + n, 0, 2 * n - 0.01),
        i = Math.floor(f)
      return lerp(c[i], c[i + 1], f - i)
    }
  }
}
export function land(T) {
  const C = (T.coast = coast(T)),
    { half, middle } = T,
    quay = (x) => Math.abs(C.at(x + 10) - C.at(x - 10)) < 7 && Math.abs(x) < half[0] + 20
  T.quay = quay
  return {
    sea: SEA,
    margin: 84,
    verge: [3, 22],
    water: (x, z) => C.at(x) - z,
    height(x, z) {
      const shore = z - C.at(x),
        u = Math.max(0, z + half[1]) * RISE,
        // terraces, as in the town; then the hills round the edge of the page
        k = Math.floor(u / 2.4),
        f = u / 2.4 - k,
        behind =
          (Math.max(0, z - half[1] - 24) * 0.42 + Math.max(0, Math.abs(x) - half[0] - 26) * 0.17 * smooth(0, 60, shore)) *
          (0.72 + 0.62 * fbm(x * 0.013 + 9, z * 0.009, 3)),
        knoll =
          middle.r > 46
            ? Math.min(13, middle.r * 0.13) * smooth(middle.r * 0.72, middle.r * 0.2, Math.hypot(x - middle.x, z - middle.z))
            : 0,
        y =
          0.7 +
          lerp(u, (k + smooth(0.86, 1, f)) * 2.4, 0.5) +
          knoll +
          behind +
          (1.1 + behind * 0.12) * fbm(x * 0.017 + 3, z * 0.017, 2) * smooth(8, 50, shore)
      return quay(x) ? Math.max(y, 0.1) : lerp(SEA + 0.08, Math.max(y, 0.2), smooth(0, 20, shore))
    },
    surface(x, z, out) {
      const shore = z - C.at(x)
      if (shore < 22 && !quay(x)) return 'sand'
      if (shore < 11) return 'plaza'
      if (out < 8 && T.town(x, z) > 0.42) return 'plaza'
      if (T.squares?.some((q) => Math.hypot(q.x - x, q.z - z) < q.r)) return 'plaza'
      return noise2(x * 0.03, z * 0.03 + 7) > 0.24 ? 'gravel' : 'grass'
    }
  }
}
export const sheet = {
  pal: porto.pal,
  theme: porto.theme,
  figures: porto.figures,
  movers: porto.movers,
  music: porto.music,
  water: porto.water
}

export function grow(k) {
  startAgain()
  boatsAgain()
  k.houses = [] // every house in a row, to hang washing on and to roost on
  harbour(k)
  gateway(k)
  ponti(k)
  square(k)
  bends(k)
  salto(k)
  streets(k)
  country(k)
  backdrop(k)
  theatre(k)
  views(k)
}
const goods = (r) =>
  r.pick([
    ['orange', 'yellow', 'red', 'melon'],
    ['plum', 'red', 'yellow', 'leaf'],
    ['bloom', 'yellow', 'red', 'white']
  ])
const trigger = (k, s, more) => ({ ...spotOn(k.w, s), r: 13, speed: 9, again: 9, ...more })
/** Somebody beside the road, looking at it. */
const fans = (k, s, side, gap, n, kinds = FANS, o = {}) => {
  const p = k.point(s, side, gap + 2),
    q = k.point(s - 4)
  k.w.crowd({ x: p.x, z: p.z, r: 2.6 + n * 0.22, n, kinds, look: [q.x, q.z], gap, pose: 'cheer', ...o })
}
/** Two posts, one on each side of the road, with something hanging between them. */
const strung = (k, s, h, fn) => {
  if (k.floats(s, 4)) return
  k.w.onRoad(s, 0, (g, p) => {
    const a = p.w / 2 + 2
    for (const e of [-1, 1])
      g.object({ kind: 'wood', hp: 4, drag: 0.02, name: 'PALO', solid: { w: 0.3, d: 0.3, x: e * a, z: 0, h } }, () =>
        g.tube(
          [
            [e * a, -0.8, 0],
            [e * a * 1.02, h + 0.3, 0]
          ],
          0.09,
          'white',
          { seg: 5, lines: 2 }
        )
      )
    fn(g, a, p)
  })
}
/** A low dry wall along the road, in lengths that come down one by one. */
const muretto = (k, s0, s1, side, gap, h, c = 'stone') => {
  const { g } = k,
    r = k.dice('wall' + s0 + side)
  k.each(s0, s1, 3.4, (s, i) => {
    if (i % 8 === 7) return
    k.put(s, side, gap, 0.5, () =>
      g.object({ kind: 'stone', hp: 9, drag: 0.08, name: 'MURETTO', solid: { w: 3.4, d: 0.6, h } }, () => {
        g.box(0, -0.9, 0, 3.5, h + 0.9 + r.range(-0.08, 0.1), 0.6, c, { shard: 1.9, top: 'cream2', pen: { w: 1.7, rank: 0, dbl: 0.3 } })
        for (let q = 0; q < 3; q++) {
          const x = r.range(-1.6, 1),
            y = r.range(0.1, h - 0.15)
          g.path(
            [
              [x, y, 0.32],
              [x + 0.45, y + 0.02, 0.32],
              [x + 0.42, y + 0.2, 0.32]
            ],
            { rank: 2, w: 1 }
          )
        }
      })
    )
  })
}
const bale = (g) =>
  g.object({ kind: 'paper', hp: 1.5, drag: 0.02, toss: true, name: 'BALLA DI FIENO', solid: { w: 1.5, d: 1.1, h: 1.1 } }, () => {
    g.at({ y: 0.58, roll: Math.PI / 2 }, () =>
      g.lathe(
        [
          [0, -0.7],
          [0.58, -0.7],
          [0.58, 0.7],
          [0, 0.7]
        ],
        'yellow',
        { seg: 9, rings: [1, 2], pen: { w: 1.5 } }
      )
    )
  })

// ---- the sea: a quay where the coast is straight, a beach where it is not, boats, a pencil of a lighthouse far out, sails
function harbour(k) {
  const { w, g, T } = k,
    r = k.dice('sea'),
    C = T.coast,
    masts = [],
    X0 = Math.max(w.x0 + 6, -C.n * C.step + 8),
    X1 = Math.min(w.x1 - 6, C.n * C.step - 8)
  for (let x = X0; x < X1; x += 9) {
    if (!T.quay(x) || !T.quay(x + 9)) continue
    const z0 = C.at(x),
      z1 = C.at(x + 9),
      long = Math.hypot(9, z1 - z0),
      yaw = Math.atan2(z0 - z1, 9),
      y = Math.max(0.1, w.ground(x + 4.5, (z0 + z1) / 2 + 1.6))
    w.stand(x + 4.5, (z0 + z1) / 2, yaw, () => {}, {})
    g.at(x + 4.5, 0, (z0 + z1) / 2 - 0.4, yaw, () => {
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'BANCHINA', detail: 0 }, () => {
        g.box(0, SEA - 0.8, 0, long + 0.3, y - SEA + 0.88, 3.4, 'stone', {
          shard: 3.4,
          top: 'cream2',
          skip: 'y- z+',
          pen: { w: 2, rank: 0, dbl: 0.5 }
        })
        for (let q = 0; q < 7; q++) {
          const a = r.range(-4.2, 3),
            h = SEA + 0.3 + (q % 3) * 0.5
          g.line([a, h, -1.72], [a + r.range(0.6, 1.4), h, -1.72], { rank: 1, w: 1, over: 0 })
        }
      })
      if (r.chance(0.6)) g.at(r.range(-3, 3), y + 0.08, 0.6, 0, () => bollard(g))
    })
    w.wall({ x: x + 4.5, z: (z0 + z1) / 2 + 0.6, w: long + 0.4, d: 0.8, yaw, y0: -4, y1: y + 6 })
  }
  // boats along the quay, some rocking; far fewer on the open water
  for (let x = X0 + 6, i = 0; x < X1 - 6; i++) {
    const L = r.range(5.4, 8.6),
      live = i % 2 === 1 && i < 15,
      z = C.at(x) - 3.2 - L * 0.16 - (T.quay(x) ? 0 : 9)
    if (r.chance(T.quay(x) ? 0.92 : 0.45))
      g.at(x, SEA - 0.12, z, Math.atan2(C.at(x) - C.at(x + 6), 6) + (r.chance(0.5) ? Math.PI : 0) + r.range(-0.1, 0.1), () => {
        const id = boat(g, r, L, { mast: i % 3 !== 1, moving: live })
        if (!live && i % 3 !== 1) masts.push(g.xf([L * 0.1, L * 0.89 + 0.02, 0]))
        if (live)
          w.mover(id, 'bob', { p: { u: dir(g, [0, 0, 0], [1, 0, 0]), a: i * 1.7, w: r.range(1, 1.5), k: r.range(0.8, 1.4) }, range: 115 })
      })
    x += L + r.range(3, 9)
  }
  // on the quay, and on the sand
  for (let x = X0; x < X1; x += r.range(6, 11)) {
    const quay = T.quay(x),
      z = C.at(x) + (quay ? r.range(3.4, 5.6) : r.range(8, 17))
    if (w.offRoad(x, z) < 3) continue
    if (quay)
      k.stand(x, z, r.range(-0.4, 0.4), 1.3, () =>
        r.pick([
          () => netRack(g, r),
          () => potsPile(g, r),
          () => barrel(g, r),
          () => crate(g, r, 'sky', 'fish'),
          () => gull(g, r, 1.2),
          () => bench(g)
        ])()
      )
    else
      k.stand(x, z, r.range(-0.3, 0.3), 1.6, () => {
        parasol(g, r, r.pick(['red', 'blue', 'yellow']), 'white', 1.05)
        g.at(0.9, 0, -0.4, Math.PI + 0.3, () => deckchair(g, r))
        if (r.chance(0.6)) g.at(-1, 0, -0.2, Math.PI - 0.2, () => deckchair(g, r))
      })
    if (!quay && r.chance(0.4))
      w.person({
        kind: r.pick(['bather', 'bather2', 'bagnino', 'kid']),
        x: x + 3,
        z: z - 3,
        yaw: Math.PI + r.range(-1, 1),
        pose: r.pick(['stand', 'sit', 'wave'])
      })
  }
  if (masts.length)
    w.flock({ kind: 'gull', roost: masts.slice(0, 9), x: 0, z: C.at(0), n: Math.min(9, masts.length), scare: 15, up: 9, wide: 24 })
  w.flock({ kind: 'gull', x: 20, z: C.at(20) - 16, y: 13, n: 6, flying: true, wide: 26 })
  whale(w, -40, C.at(-40) - 34)
  sail(w, 30, Math.max(w.z0 + 12, C.at(30) - 60), 1.4, 130, 'red')
  // far away
  g.far(() => {
    g.object({ kind: 'water', hp: Infinity, solid: false }, () => {
      const y = SEA - 0.12,
        F = (x0, z0, x1, z1) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 'blue', { shard: 200, tone: 0.1 })
      F(-1100, -1100, 1100, w.z0 + 0.5)
      F(-1100, w.z0, w.x0 + 0.5, C.at(w.x0) + 8)
      F(w.x1 - 0.5, w.z0, 1100, C.at(w.x1) + 8)
    })
    for (const [x, z, q, c] of [
      [-330, -420, 1, 'sage'],
      [420, -350, 1.3, 'slate']
    ])
      g.object({ kind: 'stone', hp: Infinity, solid: false }, () => {
        g.blob(x, SEA, w.z0 + z, 90 * q, 38 * q, 40 * q, c, { seg: 14, rough: 0.5, tone: -0.1 })
        g.box(x - 8 * q, SEA + 30 * q, w.z0 + z, 14 * q, 18 * q, 12 * q, 'pink', { shard: 30, pen: { w: 1.4, rank: 0 } })
        g.box(x + 6 * q, SEA + 28 * q, w.z0 + z, 9 * q, 11 * q, 12 * q, 'cream', { shard: 30, pen: { w: 1.4, rank: 0 } })
      })
    for (const [x, z, q] of [
      [-190, -150, 1],
      [-60, -210, 1.2],
      [90, -140, 0.8],
      [250, -120, 1.1]
    ])
      g.object({ kind: 'cloth', hp: Infinity, solid: false }, () =>
        g.at(x, SEA, w.z0 + z, r.range(-0.6, 0.6), () => {
          for (const [P, c] of [
            [
              [
                [0.6, 2.4, 0],
                [7, 2.6, 0],
                [0.6, 16, 0]
              ],
              'white'
            ],
            [
              [
                [-0.4, 3, 0],
                [-0.4, 14, 0],
                [-5, 3, 0]
              ],
              r.pick(['red', 'orange', 'cream'])
            ]
          ]) {
            const Q = P.map((p) => p.map((v) => v * q))
            g.face(Q, c, { both: true, shard: 40 })
            g.path([...Q, Q[0]], { w: 1.8, rank: 0 })
          }
          g.path(
            [
              [-6 * q, 1.8 * q, 0],
              [-5 * q, 0, 0],
              [6 * q, 0, 0],
              [7.5 * q, 2 * q, 0],
              [-6 * q, 1.8 * q, 0]
            ],
            { w: 2, rank: 0 }
          )
        })
      )
  })
}

// ---- the start: the festival arch with the name of the track, a grandstand, flags, the policeman who has given up
function gateway(k) {
  const { w, g, start } = k,
    r = k.dice('start')
  festa(w, r, start, k.recipe.sign)
  for (const q of [-1, 1]) k.w.take(k.point(start, q, 3.7).x, k.point(start, q, 3.7).z, 1.6)
  for (const q of [-1, 1])
    for (let i = 0; i < 4; i++) k.put(start - 13 - i * 6.5, q, 0.8, 0.4, () => (i % 2 ? pot(g, r, 1.15, 'bloom', 7) : barrel(g, r)))
  const side = k.room(start - 26, 1) >= k.room(start - 26, -1) ? 1 : -1
  if (k.put(start - 27, side, 1.6, 2.6, () => stand3(g, 7.4))) {
    const p = k.point(start - 18)
    for (let i = 0; i < 9; i++) {
      const level = i % 3,
        q = k.point(start - 29.6 + i * 0.62 + (i % 2) * 0.3, side, 4.65 + level * 0.85)
      w.person({
        kind: FANS[(i * 5) % 8],
        x: q.x,
        z: q.z,
        y: w.ground(q.x, q.z) + 0.57 + level * 0.55,
        yaw: k.face(q.x, q.z, p.x, p.z),
        pose: i % 4 === 2 ? 'sit' : 'cheer',
        scale: r.range(0.94, 1.08) * (i === 3 ? 0.68 : 1)
      })
    }
  }
  fans(k, start - 12, -side, 2, 5)
  fans(k, start + 14, side, 2, 5)
  {
    const p = k.point(start + 5, -side, 1.4),
      q = k.point(start - 10)
    w.person({ kind: 'vigile', x: p.x, z: p.z, yaw: k.face(p.x, p.z, q.x, q.z), pose: 'wave' })
  }
  k.put(start + 9, side, 1, 1, () => balloons(w, g, r, trigger(k, start + 2, { again: 28, r: 15 })))
  k.put(start - 40, -side, 1.2, 1.6, () => ape(g, r, 'yellow'), { yaw: 1.35 })
  k.put(start + 20, -side, 1.2, 1.5, () => gelato(g), { yaw: 0.3 })
  for (const m of [-34, 26, 44]) strung(k, start + m, 7.2, (h, a) => bunting(h, r, [a, 7, 0], [-a, 7.2, 0], 0, 1.1))
}

// ---- where the line crosses itself: a stone bridge on round arches
function ponti(k) {
  const { g } = k,
    r = k.dice('bridge'),
    stones = (u0, u1, h0, h1, z, n, Y) => {
      for (let q = 0; q < n; q++) {
        const u = r.range(u0, u1 - 0.6),
          h = r.range(h0, h1)
        g.path(
          [
            [u, Y(u, h), z],
            [u + 0.55, Y(u, h + 0.02), z],
            [u + 0.55, Y(u, h + 0.24), z]
          ],
          { rank: 2, w: 1 }
        )
      }
    }
  for (const b of k.bridges) {
    const span = [b[0] - 1.5, b[1] + 1.5]
    k.sides(span, 4.2, 0.45, (_, { long, Y, land, below }) => {
      const a = -long / 2 - 0.05,
        c = long / 2 + 0.05
      g.object({ kind: 'stone', hp: 8, drag: 0.08, name: 'PARAPETTO', solid: { w: long, d: 0.6, h: 1 } }, () => {
        g.quad([a, Y(a, -0.1), 0.3], [c, Y(c, -0.1), 0.3], [c, Y(c, 0.95), 0.3], [a, Y(a, 0.95), 0.3], 'stone', { shard: 2.2 })
        g.quad([c, Y(c, -0.1), -0.3], [a, Y(a, -0.1), -0.3], [a, Y(a, 0.95), -0.3], [c, Y(c, 0.95), -0.3], 'stone', { shard: 2.2 })
        g.quad([a, Y(a, 0.96), 0.37], [c, Y(c, 0.96), 0.37], [c, Y(c, 0.96), -0.37], [a, Y(a, 0.96), -0.37], 'cream2', { shard: 9 })
        for (const e of [0.38, -0.38]) g.line([a, Y(a, 0.97), e], [c, Y(c, 0.97), e], { w: 2, rank: 0, dbl: 0.3 })
        stones(a, c, 0.1, 0.65, -0.32, 3, Y)
      })
      // the side of the bridge: an arch over whatever passes below, solid stone elsewhere
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'PONTE', detail: 0 }, () => {
        const n = 4,
          C = [...Array(n + 1).keys()].map((i) => {
            const u = a + ((c - a) * i) / n,
              deep = land(u),
              q = below(u)
            return [u, Math.min(Y(u, -1.1), q > 1 ? deep - 0.5 : deep + (Y(u, -1.15) - deep) * Math.sqrt(1 - q * q))]
          })
        for (let i = 0; i < n; i++) {
          const [p, h] = C[i],
            [q, e] = C[i + 1]
          g.quad([p, h, 0.28], [q, e, 0.28], [q, Y(q, 0), 0.28], [p, Y(p, 0), 0.28], 'stone', { shard: 2.6, tone: 0.05 })
          if (below(p) < 2 || below(q) < 2) {
            g.line([p, h, 0.3], [q, e, 0.3], { w: 2.2, rank: 0, over: 0, dbl: 0.4 })
            g.quad([q, e, 0.28], [p, h, 0.28], [p, h, -1.6], [q, e, -1.6], 'cream2', { shard: 3, tone: 0.3 })
          }
        }
        g.line([a, Y(a, -0.06), 0.33], [c, Y(c, -0.06), 0.33], { w: 1.7, rank: 0 })
        const top = Math.max(...C.map((p) => p[1]))
        if (top < -1.6) stones(a, c, Math.max(top, -3.6) + 0.2, -0.5, 0.31, 6, Y)
      })
    })
    k.soffit(span, 4, 1.02, (_, ...q) =>
      g.object({ kind: 'stone', hp: Infinity, solid: false, detail: 0 }, () => g.quad(...q, 'stone', { shard: 3.4, tone: 0.34 }))
    )
  }
  k.crossings.forEach((c, i) => {
    k.put(
      c.under - 24,
      i % 2 ? 1 : -1,
      1.2,
      1.2,
      () => board(g, r, i % 2 ? 'ATTENTI\nALLA TESTA' : 'QUI SOTTO\nPIOVE MENO', { w: 2.8, h: 1.1 }),
      { yaw: i % 2 ? 0.6 : -0.6 }
    )
    k.put(c.s - 38, i % 2 ? 1 : -1, 1, 1.2, () => board(g, r, 'PONTE\nQUASI NUOVO', { w: 2.8, h: 1.1 }), { yaw: i % 2 ? 0.6 : -0.6 })
  })
}

// ---- the middle of the drawing: the church with its square, its crooked tower and its fountain, as much of it as fits
function square(k) {
  const { w, g, T, isles } = k,
    r = k.dice('square'),
    I = isles.filter((q) => q.r > 9)
  T.squares = T.squares || []
  const mark = { x: 0, z: 0 }
  let done = 0
  for (const q of I.slice(0, 4)) {
    // the front of a church looks at the nearest road
    const n = k.R.nearest(q.x, q.z, -1, {}),
      p = k.R.at(n.s, 0, {}),
      a = k.face(q.x, q.z, p.x, p.z),
      at = (f, l) => [q.x + Math.sin(a) * f + Math.cos(a) * l, q.z + Math.cos(a) * f - Math.sin(a) * l]
    if (!done && q.r > 27) {
      const wide = q.r > 46,
        f = wide ? 2 : 1,
        [cx, cz] = at(f, 0),
        [bx, bz] = at(f - 12, 0),
        [tx, tz] = at(f - 3, 15.2),
        [fx, fz] = at(f + 15, 0)
      church(w, r, cx, cz, a)
      w.take(bx, bz, 14)
      if (q.r > 33) {
        campanile(w, r, tx, tz, a - 0.1, [-3.6, 2.4])
        w.take(tx, tz, 5)
      }
      if (q.r > 29 || wide) {
        fountain(w, r, fx, fz)
        w.take(fx, fz, 5.6)
        sister(w, fx, fz, 7.4)
        for (let i = 0; i < 7; i++) {
          const b = a + (i / 7) * TAU + 0.45,
            X = fx + Math.sin(b) * 10.6,
            Z = fz + Math.cos(b) * 10.6
          k.stand(X, Z, b, 1.6, () =>
            i % 3 === 2 ? bench(g) : stall(g, r, goods(r), r.pick(['green', 'coral', 'red']), r.chance(0.4) ? 'FIORI' : null, 'FIORI')
          )
        }
        w.flock({ kind: 'pigeon', x: fx + 3, z: fz - 2, r: 5.5, n: 16, scare: 16, up: 8, wide: 13 })
      }
      const [px, pz] = at(f + 5, 0)
      w.person({ kind: 'priest', x: px, z: pz - 1, yaw: a, pose: 'wave' })
      w.person({ kind: 'bride', x: px + 1, z: pz, yaw: a, pose: 'cheer' })
      w.person({ kind: 'groom', x: px - 0.7, z: pz, yaw: a, pose: 'cheer' })
      w.crowd({ x: px, z: pz, r: 6, n: 8, kinds: ['guest', 'signora', 'dama', 'comare', 'kid2'], look: [px, pz], pose: 'cheer' })
      Object.assign(mark, { x: cx, z: cz })
      T.squares.push({ x: cx, z: cz, r: 26 })
      done = 1
    } else if (q.r > 15 && done < 3) {
      const tower = done !== 2 && !k.tower
      if (tower) {
        campanile(w, r, q.x, q.z, a, [r.sign() * 3.6, 2.6])
        k.tower = true
      } else {
        w.stand(q.x, q.z, a, () => moka(w, g, r))
        k.moka = true
      }
      w.take(q.x, q.z, tower ? 5 : 4)
      T.squares.push({ x: q.x, z: q.z, r: q.r * 0.8 })
      if (!done) Object.assign(mark, { x: q.x, z: q.z })
      for (let i = 0; i < 6; i++) {
        const b = a + (i / 6) * TAU + 0.5
        k.stand(q.x + Math.sin(b) * q.r * 0.62, q.z + Math.cos(b) * q.r * 0.62, b, 1.7, () =>
          i % 2 ? stall(g, r, goods(r), 'green', null) : (parasol(g, r, r.pick(['red', 'blue', 'yellow'])), table(g, r))
        )
      }
      done += done ? 1 : 2
    } else if (q.r > 9.5 && !k.pyr) {
      k.stand(q.x, q.z, a, 1.9, () => pyramid(g))
      k.pyr = true
    }
  }
  // no square at all: the tower stands where the longest straight ends
  if (!done) {
    const v = k.vistas[0]
    if (v) {
      campanile(w, r, v.x, v.z, v.yaw, [3.8, 2.2])
      w.take(v.x, v.z, 5)
      Object.assign(mark, { x: v.x, z: v.z })
      T.squares.push({ x: v.x, z: v.z, r: 15 })
    }
  }
  k.mark = mark
  for (const v of k.vistas.slice(done ? 0 : 1, 3)) {
    if (!w.free(v.x, v.z, 6, 4)) continue
    if (!k.tower && v.r > 14) {
      campanile(w, r, v.x, v.z, v.yaw, [-3.4, 3])
      k.tower = true
      w.take(v.x, v.z, 5)
    } else if (!k.mill && v.r > 12) {
      k.mill = true
      k.stand(v.x, v.z, v.yaw, 4, () => mill(w, g, r))
    } else
      k.stand(v.x, v.z, v.yaw, 4, () =>
        house(g, r, style(r, { W: 7.4, floors: 5, roof: 'hip', col: r.pick(COLS), mural: 'GAZZOSA|STORTA|FA BENE', altana: true }))
      )
  }
}

// ---- every bend: boards on the outside that show it, a crowd behind them, and on the inside something nobody would miss
function bends(k) {
  const { g } = k,
    r = k.dice('bends')
  k.corners.forEach((c, i) => {
    if (c.turn < 0.7) return
    const out = -c.side,
      n = c.tight ? 4 : 3,
      reach = Math.min(34, k.wrap(c.s1 - c.s0) * 0.5 + 6)
    for (let q = 0; q < n; q++)
      k.put(c.s - reach * 0.55 + (q * reach * 1.1) / (n - 1), out, 1.3, 1.3, () =>
        board(g, r, '', { arrow: out > 0 ? '→' : '←', w: 2.8, h: 1, hp: 2 })
      )
    if (c.turn > 1.2 && i % 2 === 0) fans(k, c.s, out, 4.6, 6)
    // the inside
    const kind = i % 5
    if (kind === 0 && !k.pyr && c.turn > 1.2) {
      k.pyr = k.put(c.s, c.side, 1.1, 1.9, () => pyramid(g))
    } else if (kind === 1) {
      k.put(c.s - 4, c.side, 0.9, 1.8, () => stall(g, r, goods(r), r.pick(['green', 'red']), 'DUE EURO'))
      k.put(c.s + 3, c.side, 0.9, 1.7, () => (parasol(g, r, 'yellow'), table(g, r)))
    } else if (kind === 2) {
      for (let q = -2; q < 3; q++)
        k.put(c.s + q * 2.6, c.side, 0.8, 0.9, () => (q % 2 ? barrel(g, r) : crate(g, r, 'plank', r.pick(['orange', 'yellow', 'melon']))))
    } else if (kind === 3) {
      k.put(c.s, c.side, 1.1, 1.4, () => kiosk(g), { yaw: r.range(-0.5, 0.5) })
      k.put(c.s + 5, c.side, 1, 1.6, () => (parasol(g, r, 'red'), table(g, r)))
    } else for (let q = -2; q < 3; q++) k.put(c.s + q * 3, c.side, 0.9, 0.8, () => (q % 2 ? pot(g, r, 1.3, 'bloom', 7) : amphora(g)))
  })
}

// ---- the jump
function salto(k) {
  const { w, g } = k,
    r = k.dice('jump')
  k.jumps.forEach(({ s, size }, i) => {
    for (const q of [-1, 1]) {
      k.put(s - 24, q, 1, 1.2, () => board(g, r, 'SALTO!', { w: 3.4, h: 1.2, col: 1 }), { yaw: q * 0.9 * -1 })
      for (let m = -20; m < 34; m += 2.8)
        if (Math.abs(m) > 3 && r.chance(0.72)) k.put(s + m, q, 0.7, 0.75, () => bale(g), { yaw: r.range(-0.4, 0.4) })
      fans(k, s - 8, q, 3.2, size < 1 ? 4 : 6)
      fans(k, s + 12, q, 3.4, size < 1 ? 3 : 5)
    }
    strung(k, s + 1, 9.4, (h, a) => {
      bunting(h, r, [a, 9.2, 0], [-a, 9.4, 0], 0, 1)
      bunting(h, r, [a, 8.2, 0.4], [-a, 8, 0.4], 0, 1.3)
    })
    k.put(s + 44, 1, 1.4, 1.2, () => board(g, r, 'BENVENUTI\nA TERRA', { w: 3, h: 1.2 }), { yaw: -0.8 })
    if (!i) k.put(s + 30, -1, 1.2, 2, () => jury(w, g, trigger(k, s + 4, { r: 11, speed: 14 })), { yaw: 0.6 })
  })
}

// ---- the town: rows of houses, close to the road where it is narrow, with a pavement full of things where it is not
function streets(k) {
  const { w, g, T } = k,
    r = k.dice('streets'),
    slots = []
  for (const p of k.parts) {
    if (!p.town) continue
    for (let s = p.s0; s < p.s1 - 12; s += 20)
      for (const side of [1, -1]) {
        const e = Math.min(p.s1, s + 20),
          rm = Math.min(k.room(s + 3, side, 26), k.room((s + e) / 2, side, 26), k.room(e - 3, side, 26)),
          q = k.point((s + e) / 2, side, 6)
        if (
          rm < 11 ||
          k.busy(s, 8) ||
          k.busy(e, 8) ||
          Math.abs(k.to(k.start, (s + e) / 2)) < 17 ||
          k.jumps.some((j) => Math.abs(k.to(j.s, s + 10)) < 30)
        )
          continue
        if (q.z - T.coast.at(q.x) < 9) continue
        slots.push({ s0: s, s1: e, side, rm, far: Math.hypot(q.x - k.heart.x, q.z - k.heart.z) + r() * 18 })
      }
  }
  slots.sort((a, b) => a.far - b.far)
  let left = 350
  const take = slots.filter((q) => (left -= q.s1 - q.s0) > -20).sort((a, b) => a.side - b.side || a.s0 - b.s0),
    runs = []
  for (const q of take) {
    const l = runs[runs.length - 1]
    if (l && l.side === q.side && Math.abs(l.s1 - q.s0) < 1 && Math.abs(l.rm - q.rm) < 9) {
      l.s1 = q.s1
      l.rm = Math.min(l.rm, q.rm)
    } else runs.push({ ...q })
  }
  // two flat roofs next to each other, soon after the start: somebody large sleeps there
  const early = (q) => Math.abs(k.to(k.start + 80, (q.s0 + q.s1) / 2)),
    bed = runs.filter((q) => q.rm > 13 && q.s1 - q.s0 > 38).sort((a, b) => early(a) - early(b))[0]
  let n = 0
  for (const q of runs) {
    const deep = q.rm > 15,
      gap = deep ? r.pick([3.2, 4.6, 5.2]) : 2.3,
      H = row(w, r, q.s0, q.s1, q.side, gap, (i) => {
        n++
        if (q === bed && (i === 1 || i === 2))
          return style(r, {
            W: BED[i - 1],
            D: 7.4,
            floors: 3,
            bays: 3,
            gh: 3.3,
            fh: 2.95,
            roof: 'flat',
            bare: true,
            altana: false,
            col: i === 1 ? 'cream' : 'rose',
            lean: [i === 1 ? 0.5 : -0.5, 0.4],
            twist: 0,
            taper: -0.05,
            ...(i === 2 ? { sign: 'ATTENTI AL GATTO' } : {})
          })
        if (n % 7 === 6) return { skip: 2.4 }
        return style(r, {
          ...(deep ? {} : { D: Math.min(6.6, q.rm - 4.2) }),
          ...(r.chance(0.42) ? { balc: [1, 2].slice(0, r.int(1, 2)) } : {}),
          ...(r.chance(0.18) ? { loggia: true } : {}),
          floors: r.pick([2, 3, 3, 4, 4, 5]),
          ...(n % 9 === 3 ? { bays: 3, W: 8.4, ground: ['arch', 'arch', 'arch'], gh: 3.6 } : {}),
          ...(i === 0 ? { floors: 4, W: 6.4 } : {})
        })
      })
    k.houses.push(...H)
    if (q === bed) nap(k, H, gap)
    // the pavement
    k.each(
      q.s0 + 2,
      q.s1 - 1,
      () => r.range(4, 6.6),
      (s, i) => pavement(k, r, s, q.side, gap, i)
    )
  }
  // from house to house, over the road
  const near = (s, side) =>
      k.houses.reduce((a, h) => (h.side === side && Math.abs(k.to(h.s, s)) < Math.abs(k.to(a.s, s)) ? h : a), { s: s + k.L / 2, on: 0 }),
    lines = []
  let arch = 0
  for (const h of k.houses.filter((q) => q.side > 0)) {
    const o = near(h.s, -1)
    if (
      Math.abs(k.to(o.s, h.s)) > 9 ||
      k.R.at(h.s, 0, {}).w > 17.4 ||
      Math.abs(k.to(k.start, h.s)) < 40 ||
      lines.some((q) => Math.abs(k.to(q, h.s)) < 17)
    )
      continue
    lines.push(h.s)
    if (arch < 2 && lines.length % 3 === 2) {
      arch++
      if (arch === 1)
        overpass(w, r, h.s, { sign: r.pick(['SENSO UNICO, FORSE', 'BUON SENSO: NESSUNO']), on: h.on, col: r.pick(['ochre', 'rose']) })
      else buttress(w, r, h.s, 5.9, 'cream', h.on)
    } else acrossWashing(w, r, h.s, r.range(7.2, 8.8), h.on)
  }
  for (const s of lines.slice(0, 1))
    if (!k.busy(s + 26, 10)) mutandoni(w, s + 8, 7.6, s + 62, trigger(k, s - 12, { r: 10, speed: 12, again: 16 }))
  // where the houses end, the old gate
  for (const p of k.parts) {
    if (!p.town || k.gate) continue
    for (const s of [p.s1 + 4, p.s0 - 4, p.s1 + 14, p.s0 - 14]) {
      if (
        k.gate ||
        k.busy(s, 12) ||
        Math.abs(k.to(k.start, s)) < 46 ||
        k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 60) ||
        Math.abs(k.R.at(s, 0, {}).k) > 0.022
      )
        continue
      if ([1, -1].some((q) => k.room(s, q, 14) < 12) || ![1, -1].every((q) => w.free(k.point(s, q, 3.6).x, k.point(s, q, 3.6).z, 2.6, 0.6)))
        continue
      gate(w, r, s)
      for (const q of [1, -1]) w.take(k.point(s, q, 3.6).x, k.point(s, q, 3.6).z, 3)
      k.gate = s
    }
  }
}
/** The cat of Nonna Pia, on whatever roofs it likes. */
function nap(k, H, gap) {
  const i = H.findIndex((h, j) => h.W === BED[0] && H[j + 1]?.W === BED[1])
  if (i < 0) return
  const { w } = k,
    [a, b] = [H[i], H[i + 1]],
    s = a.s + k.to(a.s, b.s) / 2 - 0.4,
    p = k.point(s, a.side, gap + 3.4),
    q = k.point(s),
    home = { x: p.x, y: Math.max(a.y + a.H, b.y + b.H) + 0.3, z: p.z, yaw: k.face(p.x, p.z, q.x, q.z) + Math.PI / 2 }
  cat(w, { ...NAP, ...home }, 'cat', { home, scenes: {} })
  w.cue('gatto', trigger(k, s - 22, { r: 34, speed: 11, again: 13, sound: 'meow', pop: 'MIAO?', score: 40 }))
}
function pavement(k, r, s, side, gap, i) {
  const { w, g } = k,
    t = trigger(k, s - 13)
  if (gap < 3) {
    if (i % 3 === 0)
      k.put(s, side, 0.5, 0.45, () =>
        r.pick([() => pot(g, r, 1.2, 'bloom', 7), () => barrel(g, r), () => crate(g, r, 'plank', 'orange'), () => kitty(g, r)])()
      )
    return
  }
  const q = (i + Math.round(s)) % 12
  if (q === 0)
    k.put(s, side, 0.8, 1.7, () =>
      stall(g, r, r.chance(0.3) ? FISH : goods(r), r.pick(['green', 'red', 'blue']), r.pick(['LIMONI', 'FRUTTA', 'DUE EURO', 'POLPO?']))
    )
  else if (q === 1 || q === 7) k.put(s, side, 0.9, 1.6, () => (parasol(g, r, r.pick(['red', 'blue', 'green', 'yellow'])), table(g, r)))
  else if (q === 2) k.put(s, side, 0.9, 0.8, () => scooter(g, r), { yaw: 1.3 })
  else if (q === 3)
    k.put(s, side, 0.7, 0.9, () => {
      crate(g, r, 'plank', 'orange')
      g.at(0.8, 0, 0.1, 0.3, () => crate(g, r, 'plank', 'yellow'))
      g.at(0.4, 0.42, 0, 0.1, () => crate(g, r))
    })
  else if (q === 4) k.put(s, side, 0.8, 0.7, () => lamp(g, r))
  else if (q === 5) k.put(s, side, 1, 1, () => citrus(g, r, 3, true))
  else if (q === 6 && !k.waiter) k.waiter = k.put(s, side, 1.4, 0.6, () => waiter(w, g, t))
  else if (q === 8 && !k.rack) k.rack = k.put(s, side, 0.8, 0.8, () => rack(w, g, r, t))
  else if (q === 9)
    k.put(s, side, 0.9, 0.9, () => {
      barrel(g, r)
      g.at(0.9, 0, 0.1, 0, () => barrel(g, r, 'plank'))
    })
  else if (q === 10 && !k.painter && gap > 5) k.painter = k.put(s, side, 1.2, 0.7, () => painter(w, g, 5.4, 2.6, t))
  else k.put(s, side, 0.7, 0.5, () => pot(g, r, 1.3, r.pick(['leaf', 'bloom']), 1))
  if (i % 2 === 0) {
    const p = k.point(s + 2.4, side, gap - 1.1),
      e = k.point(s - 4)
    if (r.chance(0.75))
      w.person({
        kind: r.pick(PEOPLE),
        x: p.x,
        z: p.z,
        yaw: r.chance(0.6) ? k.face(p.x, p.z, e.x, e.z) : r() * 6,
        pose: r.chance(0.3) ? 'wave' : 'stand'
      })
  }
}

// ---- the country: walls, lemon gardens, cypresses in a line, vines, a farm here and there, an inn, a windmill
function country(k) {
  const { w, g, T } = k,
    r = k.dice('country'),
    dry = (s, side) => {
      const p = k.point(s, side, 5)
      return p.z - T.coast.at(p.x) > 24
    }
  for (const p of k.parts) {
    if (p.town) continue
    const long = p.s1 - p.s0
    for (const side of [1, -1]) {
      // one mood after another, sixty metres each: a drystone wall with cypresses; a lemon garden; nothing but grass and one pine; vines
      for (let s = p.s0 + 3, m = r.int(0, 3); s < p.s1 - 3; m++) {
        const e = Math.min(p.s1 - 3, s + r.range(42, 70)),
          mood = m % 4
        if (mood === 0) {
          if (dry((s + e) / 2, side)) muretto(k, s, e, side, 1.8, 1.1)
          k.each(
            s,
            e,
            () => r.range(4, 5.6),
            (q) => dry(q, side) && !k.busy(q, 4) && k.put(q, side, 3.4, 1.1, () => cypress(g, r, r.range(7, 12.5)))
          )
        } else if (mood === 1) {
          if (dry((s + e) / 2, side)) muretto(k, s, e, side, 1.6, 0.8, 'cream2')
          k.each(s, e, 5.8, (q, i) => {
            if (!dry(q, side)) return k.put(q, side, 3, 0.9, () => palm(g, r, r.range(6, 9)))
            for (const b of [2.9, 8.2])
              k.put(q + (b > 5 ? 2 : 0), side, b, 1.3, () =>
                citrus(g, r, r.range(2.7, 3.8), false, (i + (b > 5 ? 1 : 0)) % 2 ? 'orange' : 'yellow', b < 4)
              )
          })
        } else if (mood === 2) {
          k.each(
            s,
            e,
            () => r.range(8, 15),
            (q) =>
              k.put(q, side, r.range(2.6, 5), 1.2, () =>
                r.pick([
                  () => olive(g, r, r.range(3.4, 5)),
                  () => agave(g, r, 1.2),
                  () => bush(g, r, 1.3, r.chance(0.4) ? 'bloom' : 'leaf', 7),
                  () => amphora(g)
                ])()
              )
          )
          k.put((s + e) / 2, side, 3.8, 1.6, () => pine(g, r, r.range(9, 12.5)))
        } else {
          k.each(s, e, 9.4, (q) => {
            for (const b of [3, 6.8, 10.6]) k.put(q, side, b, 1.4, () => vines(g))
          })
          if (dry(s, side)) k.put(s + 6, side, 2, 1.2, () => ape(g, r, 'plum'), { yaw: 1.3 })
        }
        s = e
      }
      // a house by itself
      if (long > 60)
        for (let q = 0, tries = 0; q < 2 && tries < 14; tries++) {
          const s = r.range(p.s0 + 14, p.s1 - 14)
          if (k.busy(s, 12) || k.room(s, side, 24) < 17 || !dry(s, side)) continue
          if (
            k.put(s, side, 2.9, 3.4, () =>
              house(
                g,
                r,
                style(r, {
                  W: r.range(6, 8.4),
                  floors: r.pick([2, 2, 3]),
                  vine: r.chance(0.6),
                  ground: ['door', 'blank', 'store'],
                  sign: undefined
                })
              )
            )
          )
            q++
        }
    }
  }
  // the biggest field has a farm in the middle of it, with furrows
  for (const q of k.isles.filter((i) => i.r > 30)) {
    for (let i = 0; i < 40; i++) {
      const a = r() * TAU,
        d = r.range(0.35, 0.95) * q.r,
        x = q.x + Math.sin(a) * d,
        z = q.z + Math.cos(a) * d,
        t = T.town(x, z)
      if (t > 0.5)
        k.stand(
          x,
          z,
          k.toRoad(x, z) + r.range(-0.3, 0.3),
          4.4,
          () => shack(g, r, r.range(5.5, 8), r.pick([5.6, 6.2, 8.6]), r.range(5, 7), r.pick(COLS)),
          { gap: 6, sink: 0.4 }
        )
      else furrows(k, r, x, z, r() * 3, r.range(18, 30), r.range(16, 26))
      if (i > 5 + q.r / 7) break
    }
  }
  if (!k.mill)
    for (let i = 0; i < 40 && !k.mill; i++) {
      const s = r() * k.L,
        side = r.sign()
      if (T.town(k.point(s).x, k.point(s).z) < 0.3 && !k.busy(s, 10) && k.room(s, side, 24) > 20)
        k.mill = k.put(s, side, 5, 3.4, () => mill(w, g, r))
    }
  // the aqueduct strides across the road, once, where there is room for it
  for (const q of k.straights) {
    const s = q.s0 + q.long * 0.62,
      p = k.point(s)
    if (
      q.long < 50 ||
      T.town(p.x, p.z) > 0.4 ||
      k.busy(s, 30) ||
      k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 74) ||
      Math.abs(k.to(k.start, s)) < 70
    )
      continue
    const A = [p.x + Math.cos(p.yaw + 0.2) * 58, p.z - Math.sin(p.yaw + 0.2) * 58],
      B = [p.x - Math.cos(p.yaw + 0.2) * 58, p.z + Math.sin(p.yaw + 0.2) * 58],
      /** Does another stretch of the road pass under it? Its piers would stand on that one. */
      other = (t) => {
        const x = lerp(A[0], B[0], t),
          z = lerp(A[1], B[1], t)
        return w.offRoad(x, z) < 5 && Math.abs(k.to(k.R.nearest(x, z, -1, {}).s, s)) > 24
      }
    if ([...Array(60).keys()].some((i) => other(i / 59))) continue
    aqueduct(w, r, A, B, p.y + 14)
    break
  }
}
const vines = (g) =>
  g.object({ kind: 'foliage', hp: 4, drag: 0.05, name: 'VIGNA', solid: { w: 8, d: 1, h: 1.6 } }, () => {
    for (let q = 0; q < 4; q++) g.line([-3.6 + q * 2.4, -0.3, 0], [-3.6 + q * 2.4, 1.9, 0], { w: 2, rank: 1 })
    g.material('foliage', () => {
      for (const q of [-2, 2]) g.blob(q, 1, 0, 2.3, 0.8, 0.6, q > 0 ? 'leaf' : 'leaf2', { seg: 6, leaves: 5, curl: 0.35, rough: 0.5 })
    })
  })
/** A ploughed field: nothing but lines, for whoever looks from above. */
function furrows(k, r, x, z, a, W, D) {
  const { w, g } = k,
    c = Math.cos(a),
    q = Math.sin(a)
  for (let u = -W / 2; u <= W / 2; u += 2.7 * r.range(0.85, 1.15)) {
    const P = []
    for (let v = -D / 2; v <= D / 2 + 0.1; v += D / 4) {
      const X = x + u * c + v * q,
        Z = z - u * q + v * c
      if (w.offRoad(X, Z) < 5) continue
      P.push([X + r.range(-0.2, 0.2), w.ground(X, Z) + 0.1, Z])
    }
    if (P.length > 2) g.path(P, { w: 1.5, rank: 0, over: 0, wob: 1.4 })
  }
}

// ---- behind the first row: roofs on the terraces, cypresses, pines, the hills
function backdrop(k) {
  const { w, g, T } = k,
    r = k.dice('back'),
    { half } = T
  for (let i = 0, n = 0; i < 400 && n < 44; i++) {
    const x = r.range(-half[0] - 50, half[0] + 50),
      z = r.range(-half[1], half[1] + 58),
      t = T.town(x, z),
      o = k.open(x, z)
    if (z - T.coast.at(x) < 16 || o < 9 || o > 70 || r() > 0.12 + t) continue
    if (
      k.stand(
        x,
        z,
        k.toRoad(x, z) + r.range(-0.3, 0.3),
        4.6,
        () => shack(g, r, r.range(5, 8), r.pick([5.4, 6, 8.4, 9, 11]), r.range(5, 7), r.pick(COLS), o > 58),
        { gap: 7, sink: 0.4 }
      )
    )
      n++
  }
  for (let i = 0, n = 0; i < 520 && n < 84; i++) {
    const x = r.range(w.x0 + 14, w.x1 - 14),
      z = r.range(-half[1] - 10, w.z1 - 12),
      q = r(),
      o = k.open(x, z)
    if (z - T.coast.at(x) < 9 || o < 5 || (o > 60 && r.chance(0.5))) continue
    if (
      k.stand(
        x,
        z,
        r() * 6,
        q < 0.5 ? 1.6 : 2.3,
        () =>
          q < 0.4
            ? cypress(g, r, r.range(6, 12))
            : q < 0.56
              ? olive(g, r, r.range(3.4, 5))
              : q < 0.84
                ? pine(g, r, r.range(8, 13))
                : bush(g, r, r.range(1, 1.8), r.chance(0.3) ? 'bloom' : 'leaf'),
        { gap: 3.6 }
      )
    )
      n++
  }
  for (let i = 0; i < 7; i++) {
    const x = r.range(-half[0] - 40, half[0] + 40),
      z = r.range(half[1] + 34, half[1] + 80)
    if (k.open(x, z) > 18) furrows(k, r, x, z, r() * 3, r.range(24, 42), r.range(18, 30))
  }
}

// ---- everything that moves because somebody comes by
function theatre(k) {
  const { w, g } = k,
    r = k.dice('acts'),
    /** A stretch of road for an act: in town or not, clear of bridges. */
    find = (town, need = 10) => {
      for (let i = 0; i < 60; i++) {
        const s = r() * k.L,
          p = k.point(s)
        if (k.T.town(p.x, p.z) > 0.5 === town && !k.busy(s, need) && !k.busy(s + need, need) && Math.abs(k.to(k.start, s)) > 30) return s
      }
      return null
    }
  let s = find(true, 24)
  if (s !== null)
    dog(
      w,
      track(w, s, s + 66, 3, (q) => -(w.road.at(s, 0, {}).w / 2 + 1.6) + 3 * Math.sin(q * 9) * q),
      3,
      trigger(k, s - 16, { again: 12, sound: 'woof', pop: 'BAU!', score: 15 })
    )
  s = find(false, 20)
  if (s !== null) {
    jumpingGoat(
      w,
      track(w, s, s + 32, 2, (q) => k.R.at(s, 0, {}).w / 2 + 2 + 6 * q * q + 1.2 * Math.sin(q * 14)),
      2,
      trigger(k, s - 18, { again: 12, pop: 'BEEE!', score: 15 })
    )
    k.put(s + 30, 1, 5, 0.8, () => goat(g))
  }
  s = find(false, 6)
  if (s !== null) k.put(s, 1, 0.9, 0.6, () => autovelox(w, g, trigger(k, s - 12, { speed: 14 })))
  // football on the biggest piece of grass that is near enough to the road to hear it
  for (let i = 0; i < 60; i++) {
    const q = r() * k.L,
      side = r.sign(),
      a = k.point(q, side, 4.6),
      b = k.point(q + 12, side, 6)
    if (k.busy(q, 8) || k.busy(q + 12, 8) || !w.free(a.x, a.z, 1.4, 2) || !w.free(b.x, b.z, 2.4, 2) || a.z - k.T.coast.at(a.x) < 12)
      continue
    const f = k.point(q + 34, side, 14)
    football(w, [a.x, a.z], [b.x, b.z], [f.x, f.z], trigger(k, q - 6, { r: 14, speed: 12, again: 11, pop: 'GOL!', score: 30 }))
    w.take(a.x, a.z, 2)
    w.take(b.x, b.z, 3)
    break
  }
  const ridges = k.houses.filter((_, i) => i % 5 === 2).flatMap((h) => h.ridge)
  if (ridges.length)
    w.flock({
      kind: 'gull',
      roost: ridges.slice(0, 16),
      x: k.heart.x,
      z: k.heart.z,
      n: Math.min(16, ridges.length),
      scare: 12,
      up: 8,
      wide: 20
    })
  w.flock({ kind: 'swallow', x: k.mark.x, z: k.mark.z, y: w.ground(k.mark.x, k.mark.z) + 24, n: 8, flying: true, wide: 18 })
  // loose things on the road itself, well off the racing line
  for (let i = 0; i < 14; i++) {
    const q = r() * k.L,
      p = k.R.at(q, 0, {})
    if (k.busy(q, 6) || k.jumps.some((j) => Math.abs(k.to(j.s, q)) < 50) || Math.abs(k.to(k.start, q)) < 40) continue
    w.onRoad(
      q,
      r.sign() * (p.w / 2 - 1.9),
      () => r.pick([() => crate(g, r, 'plank', 'orange'), () => barrel(g, r), () => pot(g, r, 1.2, 'bloom', 7), () => chair(g, r)])(),
      { yaw: r() * 6 }
    )
  }
}

// ---- places to look from
function views(k) {
  const { w } = k,
    on = (s, d, h) => {
      const p = k.R.at(s, d, {})
      return [p.x, p.y + h, p.z]
    },
    up = (x, z, h) => [x, Math.max(w.ground(x, z), k.R.nearest(x, z).y) + h, z],
    c = k.corners.find((q) => q.turn > 1) || k.corners[0] || { s: k.start + 200, side: 1 },
    out = k.point(c.s, -c.side, 5)
  w.spot('menu', on(k.start - 26, 3, 2.6), on(k.start + 40, -2, 7), 52)
  w.spot('hero', on(k.start - 38, -4, 4.4), on(k.start + 60, 2, 9), 50)
  w.spot('corner', up(out.x, out.z, 5.5), on(c.s - 30, 0, 1), 56)
  w.spot('mark', up(k.mark.x + 34, k.mark.z - 40, 12), [k.mark.x, w.ground(k.mark.x, k.mark.z) + 10, k.mark.z], 52)
  const j = k.jumps[0]?.s ?? k.start + k.L / 2
  w.spot('jump', on(j + 26, 5, 1.6), on(j - 6, 0, 5), 54)
  const b = k.crossings[0]
  if (b) w.spot('bridge', on(b.under - 38, 2, 2.4), on(b.under + 4, 0, 5.5), 56)
  w.spot('sea', [0, 26, w.z0 + 20], [0, 8, 0], 56)
  w.spot('hill', up(0, k.T.half[1] + 40, 14), [0, 2, -k.T.half[1]], 58)
}
