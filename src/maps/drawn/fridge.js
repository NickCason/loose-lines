// Wax crayon: what a small child does with any line. Your road, her house, her flowers, somebody's dinosaur, and the name of it in plastic letters on the door of the fridge. Everything that lives here is from The Fridge.
import { noise2, smooth, TAU } from '../../core/math.js'
import fridge from '../fridge.js'
import { bed } from '../fridge/bed.js'
import { candle, present } from '../fridge/cake.js'
import { knob, letter } from '../fridge/door.js'
import { cat, dinosaur, dog } from '../fridge/friends.js'
import { BLUE, curl, GREEN, HOP, ORANGE, pipe, PURPLE, RED, wax, write, zig } from '../fridge/hand.js'
import { cloud, hoop, rock, tree } from '../fridge/hot.js'
import { beds, icecream } from '../fridge/middle.js'
import { brolly, palm } from '../fridge/sea.js'
import { sky } from '../fridge/sky.js'
import { by, flower, gate, house, stick, telly } from '../fridge/start.js'

const SOME = ['big', 'long', 'me', 'gran', 'party', 'king', 'ice', 'fan', 'baby'],
  PETALS = [
    ['red', RED],
    ['pink', PURPLE],
    ['orange', ORANGE],
    ['sky', BLUE],
    ['lilac', PURPLE],
    ['yellow', ORANGE]
  ],
  EDGE = 48 // from the road to the edge of the paper

export const lie = { hill: () => 0, dig: 0, floor: 0, kind: (town) => (town > 0.5 ? 'asphalt' : 'plaza') }
export function land(T) {
  const { half } = T,
    [X, Z] = [half[0] + EDGE, half[1] + EDGE],
    hills = []
  T.leaf = [-X, -Z, X, Z]
  // round hills, the sort with a line round them
  for (let i = 0; i < 26 && hills.length < 9; i++) {
    const a = i * 2.4,
      m = [1.12, 0.96, 1.05][i % 3],
      x = Math.sin(a) * (half[0] + 14) * m,
      z = Math.cos(a) * (half[1] + 14) * m,
      r = 16 + 12 * (0.5 + 0.5 * noise2(i, 3))
    let d = 1e9
    for (let j = 0; j < T.R.n; j += 5) d = Math.min(d, Math.hypot(T.R.x[j] - x, T.R.z[j] - z))
    if (d < 22 || hills.some((h) => Math.hypot(h[0] - x, h[1] - z) < h[2] + r * 0.6)) continue
    hills.push([x, z, Math.min(r, d - 9), 4 + r * 0.24])
  }
  if (T.middle.r > 40) hills.push([T.middle.x, T.middle.z + T.middle.r * 0.2, T.middle.r * 0.5, Math.min(11, T.middle.r * 0.15)])
  T.hills = hills
  return {
    margin: EDGE + 62,
    verge: [2, 15],
    height(x, z) {
      const inset = Math.min(x + X, z + Z, X - x, Z - z)
      if (inset < -0.5) return -0.4
      let y = 0
      for (const [a, b, r, h] of hills) {
        const d = Math.hypot(x - a, z - b) / r
        if (d < 1) y = Math.max(y, h * (Math.cos(d * Math.PI) * 0.5 + 0.5))
      }
      y += 0.35 * noise2(x * 0.04, z * 0.04)
      return y * smooth(1, 9, inset)
    },
    surface(x, z, out, y) {
      if (x < -X || z < -Z || x > X || z > Z) return 'concrete'
      if (out < 5 && T.town(x, z) < 0.5) return 'sand'
      return y > 3 && noise2(x * 0.02, z * 0.02) > 0.1 ? 'gravel' : 'grass'
    }
  }
}
export const sheet = (T) => {
  const [x0, z0, x1, z1] = T.leaf
  return {
    pal: fridge.pal,
    theme: {
      ...fridge.theme,
      leaf: T.leaf,
      tape: [x0, z1 - 70, x0 + 100, z1 - 92, 13],
      ring: [x1 - 60, z0 + 58, 33],
      print: [x0 + 60, z0 + 70, 24, 0.9],
      hole: [x0 + 9, 0, 3.6, Math.min(74, (z1 - z0) * 0.24)]
    },
    movers: fridge.movers,
    figures: fridge.figures,
    puppet: fridge.puppet,
    person: fridge.person,
    reach: fridge.reach,
    stamps: fridge.stamps,
    music: fridge.music
  }
}

export function grow(k) {
  home(k)
  rainbow(k)
  jump(k)
  middle(k)
  street(k)
  garden(k)
  bends(k)
  folk(k)
  above(k)
  door(k)
  views(k)
}
const who = (k, s, side, gap, kind, scale, pose = 'wave', turn = 0.55) => {
  const p = k.point(s, side, gap)
  if (k.w.offRoad(p.x, p.z) < gap - 0.6) return
  k.w.person({ kind, x: p.x, z: p.z, yaw: p.yaw + Math.PI + side * turn, pose, scale })
}
/** Something of hers beside the road. r: how much room it needs. turn: 0 looks at whoever is coming, PI/2 across the road. */
const hers = (k, s, side, gap, r, turn, fn) => {
  if (k.floats(s, r)) return false
  const p = k.point(s, side, gap + r)
  if (!k.w.claim(p.x, p.z, r, gap - 0.4)) return false
  by(k.w, s, side, gap + r, turn, fn)
  return true
}
const arrow = (g, dir) => {
  g.object({ kind: 'paper', hp: 2, drag: 0.02, name: 'this way', solid: { w: 5, d: 0.5, h: 4.4 } }, () =>
    wax(g, RED, () => {
      for (const x of [-1.6, 1.6])
        pipe(
          g,
          [
            [x, 0, -0.1],
            [x + 0.1, 1.8, -0.1]
          ],
          0.13,
          'tan',
          { seg: 5 }
        )
      g.box(0, 1.6, 0, 5.2, 2.7, 0.2, 'white', { pen: { w: 2.6 } })
      for (let i = 0; i < 2; i++) {
        const x = dir * (i * 1.9 - 0.9)
        g.path(
          [
            [x - dir * 0.7, 3.9, 0.22],
            [x + dir * 0.6, 2.95, 0.22],
            [x - dir * 0.7, 2, 0.22]
          ],
          { w: 5, rank: 0 }
        )
      }
    })
  )
}

// ---- the start: the gate made of crayons, the house, the biggest flowers, and everybody has come out to wave
function home(k) {
  const { w, g, start } = k,
    r = k.dice('home')
  gate(w, g, start, k.name)
  for (const q of [-1, 1]) w.take(k.point(start, q, 3.4).x, k.point(start, q, 3.4).z, 2.6)
  const side = k.room(start + 34, 1, 40) >= k.room(start + 34, -1, 40) ? 1 : -1
  hers(k, start + 32, side, 5, 8.6, 0.8, () => house(w, g))
  for (const [m, q, gap, h] of [
    [12, -side, 2.6, 14],
    [23, -side, 6, 18],
    [36, -side, 2.4, 12],
    [47, -side, 7, 16],
    [-38, side, 3, 13],
    [-22, side, 7, 17]
  ]) {
    const f = r.pick(PETALS)
    hers(k, start + m, q, gap, 1.6, 0.35, () => flower(w, g, h, f[0], f[1], { n: r.int(6, 9) }))
  }
  hers(k, start - 14, -side, 6, 5, 1.2, () => g.at({ yaw: -0.7 }, () => dog(w, g)))
  for (const [m, gap, kind, size] of [
    [8, 4.4, 'big', 2],
    [11, 4.2, 'me', 1.15],
    [14, 4.6, 'long', 1.85],
    [17, 4, 'baby', 0.8],
    [4, 6, 'gran', 1.6]
  ])
    who(k, start + m, side, gap, kind, size)
  {
    const p = k.point(start + 11, side, 4.2)
    w.stand(p.x, p.z, p.yaw + Math.PI + side * 0.3, () =>
      g.object({ kind: 'paper', solid: false, hp: 1e9 }, () =>
        wax(
          g,
          RED,
          () => {
            write(g, 'ME', 0, 4.8, 0, 1.5, { crayons: RED, w: 3.4, rank: 0 })
            g.line([0, 4.5, 0], [0.1, 3.4, 0], { w: 3 })
            g.path(
              [
                [-0.5, 3.9, 0],
                [0.1, 3.35, 0],
                [0.6, 3.95, 0]
              ],
              { w: 3 }
            )
          },
          { jig: HOP }
        )
      )
    )
  }
  for (const q of [1, -1])
    k.each(
      start - 40,
      start - 12,
      () => r.range(3, 5),
      (s) => who(k, s, q, r.range(3, 5), r.pick(SOME), r.range(1.1, 1.7), r.chance(0.5) ? 'wave' : 'stand', r.range(0.5, 1.2))
    )
}

// ---- where the line crosses itself there is a rainbow, because how else would you get over
function rainbow(k) {
  const { g } = k,
    C = [
      ['red', RED],
      ['orange', ORANGE],
      ['yellow', ORANGE],
      ['green', GREEN],
      ['sky', BLUE],
      ['purple', PURPLE]
    ]
  for (const b of k.bridges) {
    const span = [b[0] - 2, b[1] + 2]
    k.sides(span, 3.6, 0.5, (_, { long, Y }) => {
      const a = -long / 2 - 0.04,
        c = long / 2 + 0.04
      g.object({ kind: 'wood', hp: 8, drag: 0.08, name: 'rainbow', solid: { w: long, d: 0.6, h: 1.1 } }, () =>
        C.forEach(([col, crayon], i) =>
          wax(
            g,
            crayon,
            () => {
              const y0 = 1.15 - i * 0.44,
                y1 = y0 - 0.44
              for (const z of [0.3, -0.3])
                g.quad(
                  ...(z > 0
                    ? [
                        [a, Y(a, y1), z],
                        [c, Y(c, y1), z],
                        [c, Y(c, y0), z],
                        [a, Y(a, y0), z]
                      ]
                    : [
                        [c, Y(c, y1), z],
                        [a, Y(a, y1), z],
                        [a, Y(a, y0), z],
                        [c, Y(c, y0), z]
                      ]),
                  col,
                  { shard: 9 }
                )
              g.line([a, Y(a, y0), 0.34], [c, Y(c, y0), 0.34], { w: 2.4, rank: 0, over: 0.02 })
              if (i < 3) g.line([a, Y(a, y0), -0.34], [c, Y(c, y0), -0.34], { w: 2.2, rank: 0, over: 0.02 })
              if (!i) g.quad([a, Y(a, y0), 0.32], [c, Y(c, y0), 0.32], [c, Y(c, y0), -0.32], [a, Y(a, y0), -0.32], col, { shard: 9 })
            },
            { w: 2.4 }
          )
        )
      )
    })
    k.soffit(span, 4, 1.5, (_, ...q) =>
      g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 0 }, () => wax(g, PURPLE, () => g.quad(...q, 'lilac', { shard: 9 })))
    )
    // it stands on crayons
    for (const s of k.legs(span, 10))
      k.w.onRoad(s, 0, (_, p) => {
        const h = p.y - k.w.ground(p.x, p.z) - 1.4,
          f = s % 3 | 0
        for (const q of [-1, 1])
          g.at(0, -1.4 - h, 0, 0, () =>
            g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'crayon', detail: 0 }, () =>
              stick(
                g,
                q * (p.w / 2 - 1.2),
                0,
                0.9,
                h + 0.6,
                ['red', 'green', 'blue'][(f + (q > 0 ? 1 : 0)) % 3],
                [RED, GREEN, BLUE][(f + (q > 0 ? 1 : 0)) % 3]
              )
            )
          )
      })
  }
}

// ---- the jump goes through rings of fire
function jump(k) {
  const { w, g } = k,
    r = k.dice('jump')
  k.jumps.forEach(({ s, size }, i) => {
    hoop(w, s + 5, i * 2)
    if (size === 1) hoop(w, s + 17, i * 2 + 1)
    for (const q of [-1, 1]) {
      hers(k, s - 26, q, 1.6, 2.4, 0.5, () =>
        g.object({ kind: 'paper', hp: 2, drag: 0.02, name: 'jump', solid: { w: 6, d: 0.5, h: 4 } }, () =>
          wax(g, ORANGE, () => {
            pipe(
              g,
              [
                [0, 0, 0],
                [0.1, 2, 0]
              ],
              0.16,
              'tan',
              { seg: 5 }
            )
            g.box(0, 1.7, 0.1, 6, 2.4, 0.2, 'yellow', { pen: { w: 2.6 } })
            write(g, q > 0 ? 'JUMP' : 'NOW!!', 0, 2.1, 0.32, 1.6, { crayons: [RED, BLUE, GREEN, PURPLE], w: 4.4 })
          })
        )
      )
      for (let m = -14; m < 34; m += 4.4)
        if (Math.abs(m) > 4) who(k, s + m, q, r.range(3, 4.6), r.pick(SOME), r.range(1.1, 1.7), 'cheer', r.range(0.6, 1.2))
    }
  })
}

// ---- the middle: a hill with the biggest flower there ever was, a cat with eleven legs, and the name in flower beds, which only birds can read
function middle(k) {
  const { w, g, T } = k,
    r = k.dice('middle'),
    m = T.middle,
    title = k.recipe.sign.replace(/[^A-Z0-9 !?]/g, '')
  k.mark = null
  if (m.r > 40) {
    const top = m.z + m.r * 0.2
    w.stand(m.x, top, k.toRoad(m.x, top), () => flower(w, g, Math.min(30, 14 + m.r * 0.16), 'red', RED, { n: 11 }))
    w.take(m.x, top, 3)
    k.mark = { x: m.x, z: top, h: 22 }
    if (m.r > 58 && title.length) {
      const size = Math.min(24, (m.r * 1.3) / (title.length * 0.9))
      if (size > 7)
        beds(w, title, -m.x, m.z - m.r * 0.42, size, [
          ['pink', RED],
          ['yellow', ORANGE],
          ['lilac', PURPLE],
          ['sky', BLUE]
        ])
    }
    const x = m.x - m.r * 0.36,
      z = m.z + m.r * 0.05
    if (m.r > 48) {
      const n = k.R.nearest(x, z, -1, {})
      w.s.at(x, w.ground(x, z), z, Math.PI / 2, () => cat(w, g, 30, { x: k.R.x[n.i], z: k.R.z[n.i] }))
      w.take(x, z, 7)
    }
  }
  let n = 0
  for (const q of [...k.isles, ...k.vistas]) {
    if (n > 4 || q.r < 10 || !w.free(q.x, q.z, 7, 3)) continue
    const a = k.toRoad(q.x, q.z)
    if (n % 3 === 0 && q.r > 13) w.stand(q.x, q.z, a, () => house(w, g))
    else if (n % 3 === 1) {
      for (let i = 0; i < 5; i++) {
        const b = (i / 5) * TAU,
          c = q.r * 0.34
        w.stand(q.x + Math.sin(b) * c, q.z + Math.cos(b) * c, b, () =>
          candle(g, 1.3, r.range(7, 11), i, { hp: 5, solid: 'round', drag: 0.03 }, {})
        )
      }
      w.stand(q.x, q.z, a, () => candle(g, 1.9, 14, 5, { hp: 6, solid: 'round', drag: 0.04 }, {}))
    } else {
      const f = r.pick(PETALS)
      w.stand(q.x, q.z, a, () => flower(w, g, 22, f[0], f[1], { n: 9 }))
    }
    w.take(q.x, q.z, 7)
    k.mark ||= { x: q.x, z: q.z, h: 14 }
    n++
  }
  k.mark ||= { x: T.heart.x, z: T.heart.z, h: 10 }
}

// ---- her street: the road goes through the television, between the legs of the dinosaur, and under the bed
function street(k) {
  const { w, g, R } = k,
    r = k.dice('street'),
    big = [
      [20, 14, (s) => telly(w, g, s)],
      [
        12,
        9,
        (s) => {
          const n = R.at(s - 76, 0, {})
          w.onRoad(s, 0, (_, p) => dinosaur(w, g, p.w / 2, { x: n.x, z: n.z }), { yaw: Math.PI })
        }
      ],
      [26, 19, (s) => bed(w, s)]
    ],
    used = []
  for (const [long, wide, fn] of big) {
    let best = null,
      least = 1e9
    k.each(k.start + 48, k.start + k.L - 70, 6, (s) => {
      if (k.busy(s, long) || k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 48 + long) || used.some((u) => Math.abs(k.to(u, s)) < 74)) return
      let bent = 0
      for (let m = -long; m <= long; m += 4) bent = Math.max(bent, Math.abs(R.at(s + m, 0, {}).k))
      if (bent > 0.35 / long) return
      for (const q of [1, -1])
        for (const m of [-long * 0.7, 0, long * 0.7]) {
          const p = k.point(s + m, q, wide * 0.5)
          if (k.room(s + m, q, wide + 6) < wide + 2 || !w.free(p.x, p.z, wide * 0.42, 1)) return
        }
      const c = bent * 400 + Math.abs(k.wrap(s - k.start) - 200) * 0.004 + r() * 0.3
      if (c < least) {
        least = c
        best = s
      }
    })
    if (best === null) continue
    fn(best)
    used.push(best)
    for (const q of [1, -1])
      for (let m = -long; m <= long; m += 5) {
        const p = k.point(best + m, q, wide * 0.55)
        w.take(p.x, p.z, wide * 0.5)
      }
  }
  k.used = used
  let n = 0,
    flowers = 0 // the most laborious thing there is: after twenty of them she lights candles
  for (const p of k.parts) {
    if (!p.town) continue
    for (const side of [1, -1])
      k.each(
        p.s0 + 6,
        p.s1 - 6,
        () => r.range(11, 17),
        (s, i) => {
          if (k.busy(s, 8)) return
          const q = (i + (side > 0 ? 0 : 2)) % 4
          if (q === 0 && n < 5) n += hers(k, s, side, 4, 8.4, 0.9, () => house(w, g)) ? 1 : 0
          else if (q === 1) {
            const f = r.pick(PETALS)
            hers(k, s, side, r.range(2.4, 5), 1.5, 0.35, () =>
              flowers++ < 20
                ? flower(w, g, r.range(10, 17), f[0], f[1], { n: r.int(6, 9) })
                : candle(g, 1.15, r.range(6, 10), i, { hp: 4, solid: 'round', drag: 0.03 }, {})
            )
          } else if (q === 2) hers(k, s, side, r.range(2.6, 6), 2.2, 0.4, () => tree(g, r, r.range(7, 11), i))
          else for (const m of [-2.4, 1.2]) hers(k, s + m, side, 1.7, 1, r() * 3, () => present(g, r, r.range(1.3, 2), i + (m > 0 ? 3 : 0)))
        }
      )
  }
}

// ---- out of the street everything gets sweeter: ice cream trees, then candles, then a seaside with no sea, then a wood
function garden(k) {
  const { w, g, T } = k,
    r = k.dice('garden')
  let mood = r.int(0, 3),
    n = 0
  for (const p of k.parts) {
    if (p.town) continue
    for (let s = p.s0 + 4; s < p.s1 - 4; mood++) {
      const e = Math.min(p.s1 - 4, s + r.range(56, 88))
      for (const side of [1, -1])
        k.each(
          s,
          e,
          () => r.range(8, 13),
          (q, i) => {
            if (k.busy(q, 6)) return
            const gap = i % 3 === 2 ? r.range(9, 15) : r.range(2.6, 5)
            n++
            if (mood % 4 === 0) hers(k, q, side, gap, 1.8, 0.4, () => icecream(g, r, r.range(8, 13.5), n))
            else if (mood % 4 === 1)
              hers(k, q, side, gap, 1.1, 0.4, () => candle(g, 1.15, r.range(6, 10), n, { hp: 4, solid: 'round', drag: 0.03 }, {}))
            else if (mood % 4 === 2)
              hers(k, q, side, gap, 2, 0.5, () => (i % 2 ? palm(g, r, r.range(7, 10)) : brolly(g, r, r.pick(['red', 'yellow', 'sky']))))
            else hers(k, q, side, gap, 2.2, 0.4, () => (i % 4 === 3 ? rock(g, r, r.range(1.2, 2)) : tree(g, r, r.range(7, 12), n)))
          }
        )
      s = e
    }
  }
  // farther off
  const [x0, z0, x1, z1] = T.leaf
  for (let i = 0, m = 0; i < 300 && m < 34; i++) {
    const x = r.range(x0 + 12, x1 - 12),
      z = r.range(z0 + 12, z1 - 12),
      q = i % 3
    if (k.open(x, z) < 7) continue
    if (
      k.stand(
        x,
        z,
        k.toRoad(x, z),
        3,
        () =>
          q === 0
            ? tree(g, r, r.range(8, 13), i)
            : q === 1
              ? flower(w, g, r.range(8, 13), ...r.pick(PETALS), { n: 7, happy: r.chance(0.6) })
              : icecream(g, r, r.range(8, 12), i),
        { gap: 5 }
      )
    )
      m++
  }
  // grass: W W W W
  for (let i = 0; i < 90; i++) {
    const x = r.range(x0 + 6, x1 - 6),
      z = r.range(z0 + 6, z1 - 6),
      o = k.open(x, z)
    if (o < 2 || o > 40) continue
    g.at(x, w.ground(x, z), z, k.toRoad(x, z), () => wax(g, GREEN, () => zig(g, [-1.4, 0, 0], [1.4, 0, 0], 4, 1.1, { w: 2 })))
  }
}

// ---- every bend: arrows on the outside, presents on the inside, a cloud of dust that says so
function bends(k) {
  const { w, g } = k,
    r = k.dice('bends')
  k.corners.forEach((c, i) => {
    if (c.turn < 0.7) return
    const out = -c.side
    for (let q = 0; q < (c.tight ? 4 : 3); q++) hers(k, c.s - 11 + q * 9.5, out, 1.9, 2.4, Math.PI / 2, () => arrow(g, out > 0 ? 1 : -1))
    for (let q = -1; q < 3; q++) hers(k, c.s + q * 3.6, c.side, 1.2, 1.1, r() * 3, () => present(g, r, r.range(1.3, 2.1), i * 3 + q))
    if (c.turn > 1.2)
      for (let q = 0; q < 4; q++) who(k, c.s - 6 + q * 4.2, out, 7.5 + (q % 2) * 1.5, r.pick(SOME), r.range(1.2, 1.8), 'cheer', 1.1)
    if (i === 1) {
      const p = k.point(c.s, out, 11)
      if (w.free(p.x, p.z, 3, 2))
        w.stand(p.x, p.z, k.toRoad(p.x, p.z), () =>
          g.object({ kind: 'paper', hp: 2, name: 'wheee', solid: { w: 7, d: 0.5, h: 6 } }, () =>
            wax(g, PURPLE, () => {
              write(g, 'WEEEEE', 0, 3.4, 0, 2.6, { crayons: [RED, ORANGE, GREEN, BLUE, PURPLE], w: 5, rank: 0 })
              curl(g, 5.8, 3, 0, 1.6, 2.6, { w: 3 })
            })
          )
        )
    }
  })
}
function folk(k) {
  const r = k.dice('folk')
  for (let i = 0; i < 40; i++) {
    const s = r() * k.L
    if (k.busy(s, 3) || k.used.some((u) => Math.abs(k.to(u, s)) < 24)) continue
    who(k, s, r.sign(), r.range(3, 7), r.pick([...SOME, 'pirate']), r.range(1.1, 1.8), r.chance(0.5) ? 'wave' : 'stand', r.range(0.4, 1.2))
  }
}

// ---- the sun lives in the corner; clouds go by themselves
function above(k) {
  const { w, g, T } = k,
    r = k.dice('sky')
  sky(w, k.start)
  for (let i = 0; i < 9; i++) {
    const x = r.range(-T.half[0], T.half[0]),
      z = r.range(-T.half[1], T.half[1])
    g.at(x, w.ground(x, z) + r.range(24, 38), z, k.toRoad(x, z), () => cloud(g, r, r.range(1, 1.7), {}, undefined, i % 2 === 0))
  }
}

// ---- the door it hangs on: magnets in the corners, and the name in plastic letters above the picture
function door(k) {
  const { w, T } = k,
    r = k.dice('door'),
    [x0, z0, x1, z1] = T.leaf,
    C = [0x36a852, 0xf2a516, 0xe0493a, 0x7b4fc4, 0x2f7ad6],
    word = [...k.recipe.sign].filter((c) => /[A-Z0-9 !?&]/.test(c)),
    size = Math.min(28, (x1 - x0 - 20) / (word.length * 0.86))
  word.forEach((ch, i) => {
    if (ch === ' ') return
    letter(w, ch, -((i - (word.length - 1) / 2) * size * 0.86), z1 + 30 + r.range(-3, 3), size, C[i % 5], r.range(-0.14, 0.14))
  })
  knob(w, x1 - 11, z1 - 10, 9, 6, 0xe8412f)
  knob(w, x0 + 12, z1 - 11, 9, 6, 0xffc52e)
  knob(w, x1 - 12, z0 + 12, 9, 6, 0x3b7fdc)
  for (const [ch, x, z, c, a] of [
    ['3', x1 + 26, z0 + (z1 - z0) * 0.62, 0xe0493a, 0.2],
    ['B', x1 + 28, z0 + (z1 - z0) * 0.3, 0xf2a516, -0.14],
    ['R', x0 - 26, z0 + (z1 - z0) * 0.7, 0x2f7ad6, -0.12],
    ['?', x0 - 28, z0 + (z1 - z0) * 0.36, 0x36a852, 0.2]
  ])
    letter(w, ch, x, z, 26, c, a)
}

function views(k) {
  const { w } = k,
    on = (s, d, h) => {
      const p = k.R.at(s, d, {})
      return [p.x, p.y + h, p.z]
    },
    m = k.mark,
    n = k.R.nearest(m.x, m.z, -1, {}),
    c = k.corners.find((q) => q.turn > 1) || k.corners[0] || { s: k.start + 200, side: 1 },
    j = k.jumps[0]?.s ?? k.start + k.L / 2,
    b = k.crossings[0]
  w.spot('menu', on(k.start - 26, 3, 2.8), on(k.start + 50, -1, 9), 62)
  w.spot('hero', on(k.start - 32, -2, 3.4), on(k.start + 50, 1, 11), 60)
  w.spot('corner', on(c.s - 30, 2, 2.6), on(c.s + 4, 0, 2), 60)
  w.spot('jump', on(j - 40, 3, 1.8), on(j + 6, 0, 6), 58)
  w.spot('mark', on(n.s - 30, 2, 3), [m.x, w.ground(m.x, m.z) + m.h * 0.6, m.z], 62)
  if (b) w.spot('bridge', on(b.under - 38, 2, 2.4), on(b.under + 4, 0, 5), 58)
  w.spot('hill', [0, 60, -k.T.half[1] - 40], [0, 6, 10], 58)
}
