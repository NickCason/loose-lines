// The way over the roofs: out of the harbour bend up a ramp of planks, off the awning of the fish stall, along the terraces on the left of the climb, and from a second awning over a house that is too tall, back onto the road.
import { row, style } from './houses.js'
import { crate, deckchair, parasol, pot } from './props.js'
import { casement, spotOn } from './acts.js'

const MID = 12.2, // the middle of the way, metres to the left of the middle of the road
  WIDE = 5.8

/** Everything drawn by fn stands on object id: when that breaks, it comes down too. */
const standing = (w, id, fn) => {
  const n = w.objs.length
  fn()
  for (let i = n; i < w.objs.length; i++) if (!w.objs[i].on) w.objs[i].on = id
}

/** Draws all of it and returns the houses, like row(). */
export function roofway(w, r) {
  const g = w.s,
    road = (s, d) => w.road.at(s, d, {}),
    steps = [], // [s, height]: how high the way is where each house begins
    high = (s) => {
      let i = 0
      while (i < steps.length - 2 && steps[i + 1][0] < s) i++
      const [a, b] = [steps[i], steps[i + 1]]
      return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0])
    },
    /** Length of a house along the middle of the road. */
    along = (h) => (h.W + 0.1) / Math.max(0.4, 1 - road(h.s, 0).k * 11),
    /** One flat piece from s0 to s1, for cars; the drawing gets its four corners: near right, near left, far left, far right. */
    piece = (s0, s1, y0, y1, o = {}) => {
      const d0 = o.d0 ?? MID,
        d1 = o.d1 ?? d0,
        wide = o.wide ?? WIDE,
        a = road(s0, d0),
        b = road(s1, d1),
        yaw = Math.atan2(b.x - a.x, b.z - a.z),
        c = Math.cos(yaw) * (wide / 2),
        s = Math.sin(yaw) * (wide / 2)
      w.deck({ x: a.x, z: a.z, yaw, len: Math.hypot(b.x - a.x, b.z - a.z) + 0.3, w: wide, y0, y1, on: o.on, bounce: o.bounce })
      return [
        [a.x - c, y0, a.z + s],
        [a.x + c, y0, a.z - s],
        [b.x + c, y1, b.z - s],
        [b.x - c, y1, b.z + s]
      ]
    },
    down = (p, y) => [p[0], p[1] - y, p[2]]

  // ---- the houses first: how high the way is depends on them
  const low = (n, more = {}) =>
      row(w, r, n[0], n[1], 1, 2.3, (i) =>
        style(r, {
          floors: 2,
          gh: 3.2,
          fh: 2.75,
          D: 6.5,
          roof: 'none',
          bare: true,
          lean: [0, 0.3],
          twist: 0,
          taper: -0.02,
          bulge: 0,
          ...more[i]
        })
      ),
    first = low([320.2, 346.5], {
      // the first two are deeper than the rest: whoever comes flying in needs room
      0: { W: 6.4, D: 10.5, gh: 2.95, fh: 2.45, col: 'pink', ground: ['shop', 'store'], mural: 'CIRCO|UN SOLO|LEONE', wall: -1 },
      1: { W: 6.2, D: 10.5, col: 'sky', special: casement(w, 1, 0, 'rug', { ...spotOn(w, 308), r: 9, speed: 9, again: 12 }) },
      2: { W: 6.4, col: 'lemon', balc: [1] },
      3: { W: 5.6, col: 'coral' }
    })
  const tall = row(w, r, 355, 369.6, 1, 2.3, () =>
    style(r, {
      W: 11.6,
      floors: 3,
      bays: 4,
      gh: 3.3,
      fh: 2.8,
      D: 6.4,
      col: 'terra',
      roof: 'flat',
      balc: [2],
      ground: ['arch', 'shop', 'arch', 'door'],
      altana: true,
      chim: 2,
      lean: [0.3, 0.4],
      twist: 0.03,
      special: casement(w, 1, 1, 'water', { ...spotOn(w, 344), r: 9, speed: 9, again: 12 })
    })
  )
  const crown = (ids) => Math.max(...ids.map((i) => w.objs[i].y1)) + 0.1
  for (const h of first) steps.push([h.s - along(h) / 2, crown(h.top)])
  for (const h of tall) steps.push([h.s - along(h) / 2, crown(h.under)])
  const last = tall[tall.length - 1] || first[first.length - 1]
  steps.push([last.s + along(last) / 2, steps[steps.length - 1][1] + 0.5])

  /** Terraces on top of a row of houses, one slab for every bay, so that they fall as they stand. */
  const terraces = (L, dress) => {
    for (const h of L) {
      const n = h.top.length,
        ds = along(h),
        wide = h.D - 0.7,
        d0 = road(h.s, 0).w / 2 + 2.2 + h.D / 2
      for (let b = 0; b < n; b++) {
        const s0 = h.s - ds / 2 + (ds * b) / n,
          s1 = s0 + ds / n,
          y0 = high(s0),
          y1 = high(s1),
          [A, B, C, D] = piece(s0, s1, y0, y1, { on: h.top[b], d0, wide })
        g.object({ kind: 'stone', hp: 6, on: h.top[b], solid: false, name: 'TERRAZZA', detail: 0 }, () => {
          g.quad(A, D, C, B, b % 2 ? 'terra' : 'cream2', { shard: 1.7, tone: -0.08 })
          for (const [p, q] of [
            [A, D],
            [C, B]
          ]) {
            g.quad(down(p, 0.55), down(q, 0.55), q, p, h.col || 'cream', { shard: 3 })
            g.line(p, q, { w: 2.4, rank: 0, dbl: 0.4 })
            g.line(down(p, 0.55), down(q, 0.55), { w: 1.4, rank: 1 })
          }
          if (!b) g.quad(down(B, 0.9), down(A, 0.9), A, B, 'cream', { shard: 3 })
          // a low wall at the back
          const up = (p) => [p[0], p[1] + 0.75, p[2]]
          g.quad(C, B, up(B), up(C), h.col || 'cream', { shard: 3, both: true, tone: 0.1 })
          g.line(up(B), up(C), { w: 2.2, rank: 0, dbl: 0.4 })
          for (let i = 1; i < 4; i++) {
            const m = (p, q) => [0, 1, 2].map((k) => p[k] + ((q[k] - p[k]) * i) / 4 + (k === 1 ? 0.03 : 0))
            if (r.chance(0.7)) g.line(m(A, B), m(D, C), { w: 0.9, rank: 2 })
          }
          g.line([A[0], A[1] + 0.03, A[2]], [B[0], B[1] + 0.03, B[2]], { w: 1.2, rank: 1 })
        })
      }
      const q = road(h.s, d0 + wide / 2 + 0.5)
      w.wall({ x: q.x, z: q.z, w: 1, d: h.W + 0.4, yaw: q.yaw, y0: high(h.s) - 1.5, y1: high(h.s) + 2.2 })
      standing(w, h.top[n >> 1], () => dress(h))
    }
  }
  /** Something on a terrace at s, d metres from the middle of the road, turned so that +Z goes with the road. */
  const put = (s, d, fn) => {
    const p = road(s, d)
    w.s.at(p.x, high(s), p.z, p.yaw, fn)
  }
  /** Washing right across the way, on two poles. Drive through it. */
  const across = (s) =>
    put(s, MID, () => {
      const a = WIDE / 2 - 0.1
      g.object({ kind: 'wood', solid: false, name: '', detail: 1 }, () => {
        for (const q of [-1, 1]) g.line([q * a, 0, 0], [q * a, 2.7, 0], { w: 2.6, rank: 0 })
        g.line([-a, 2.6, 0], [a, 2.6, 0], { w: 1.4, rank: 0, over: 0.2 })
      })
      for (const [x, k, c] of [
        [-1.35, 2.3, r.pick(['white', 'sky', 'cream2'])],
        [1.35, 2.2, r.pick(['white', 'pink', 'lemon'])]
      ])
        g.object({ kind: 'cloth', hp: 1, drag: 0.004, name: 'LENZUOLO', score: 40, solid: { w: k, d: 0.3, x, z: 0, y: 0.4, h: 2.2 } }, () =>
          g.material('cloth', () => {
            const P = [
              [x - k / 2, 0.45 + r() * 0.2, 0.04],
              [x + k / 2, 0.5 + r() * 0.2, -0.04],
              [x + k / 2, 2.58, 0],
              [x - k / 2, 2.58, 0]
            ]
            g.face(P, c, { shard: 1, both: true })
            g.path(P, { closed: true, w: 1.7, rank: 0, dbl: 0.4 })
            for (let i = 1; i < 4; i++)
              g.line([x - k / 2 + (k * i) / 4, 2.5, 0.05], [x - k / 2 + (k * i) / 4 + 0.05, 0.9, 0.07], { w: 1, rank: 2 })
          })
        )
    })
  /** A striped canvas pulled tight between two frames; whoever lands on it goes up again. */
  const canvas = (s0, s1, y0, y1, bounce, col, o = {}) => {
    const [A, B, C, D] = piece(s0, s1, y0, y1, { bounce, wide: 6.4, ...o }),
      n = 8,
      m = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k),
      mid = m(m(A, B, 0.5), m(D, C, 0.5), 0.5),
      feet = [A, B, C, D]
    g.object({ kind: 'wood', hp: Infinity, solid: false, name: '', detail: 0 }, () => {
      for (const p of feet) g.line(p, [p[0], w.ground(p[0], p[2]) - 0.3, p[2]], { w: 3, rank: 0, dbl: 0.4 })
      g.line(A, [B[0], w.ground(B[0], B[2]), B[2]], { w: 1.5, rank: 1 })
      g.line(D, [C[0], w.ground(C[0], C[2]), C[2]], { w: 1.5, rank: 1 })
    })
    const id = g.object({ kind: 'cloth', hp: Infinity, solid: false, moving: true, name: 'TENDONE', detail: 0 }, () =>
      g.material('cloth', () => {
        for (let i = 0; i < n; i++) {
          const a = m(A, B, i / n),
            b = m(A, B, (i + 1) / n),
            c = m(D, C, (i + 1) / n),
            d = m(D, C, i / n),
            sag = (p, k) => [p[0], p[1] - 0.35 * k, p[2]],
            u = m(a, d, 0.5),
            v = m(b, c, 0.5)
          for (const F of [
            [a, sag(u, 1), sag(v, 1), b],
            [sag(u, 1), d, c, sag(v, 1)]
          ])
            g.quad(...F, i % 2 ? 'white' : col, { shard: 9, both: true })
        }
        g.path([A, B, C, D], { closed: true, w: 2.4, rank: 0, dbl: 0.6 })
      })
    )
    w.mover(id, 'canvas', {
      pivot: mid,
      range: 90,
      trigger: { x: mid[0], z: mid[2], y: mid[1] + 0.6, r: 5, h: 2.2, speed: 4, again: 1.2, sound: 'cloth', pop: 'BOING', score: 60 }
    })
  }

  // ---- up: planks on barrels, then the awning of the fish stall
  {
    const a = road(299, 12.9), // it points a little to the right, because that is where the road and the roofs are going
      b = road(307, 12),
      HALF = 3.7,
      yaw = Math.atan2(b.x - a.x, b.z - a.z),
      len = Math.hypot(b.x - a.x, b.z - a.z),
      BEND = 0.35, // the first third is flatter, for the springs
      rise = [0, 0.55, b.y - a.y + 2.3],
      y = (u) => (u < BEND ? (rise[1] * u) / BEND : rise[1] + ((rise[2] - rise[1]) * (u - BEND)) / (1 - BEND)) + 0.05
    w.s.at(a.x, a.y, a.z, yaw, () => {
      const id = g.object(
        {
          kind: 'wood',
          hp: 8,
          drag: 0.03,
          name: 'PONTILE',
          solid: { w: 2 * HALF - 0.4, d: 0.4, x: 0, z: len - 0.4, y: 0, h: 1.1 },
          detail: 0
        },
        () => {
          for (let i = 0; i < 8; i++) {
            const x = -HALF + i * 0.92,
              e = r.range(-0.25, 0.3),
              c = i % 3 ? 'plank' : 'wood'
            for (const [u, v] of [
              [0, BEND],
              [BEND, 1]
            ]) {
              const [p, q] = [u * len, v * len + (v === 1 ? e : 0)]
              g.quad([x + 0.86, y(u), p], [x, y(u), p], [x, y(v), q], [x + 0.86, y(v), q], c, { shard: 1.6, both: true })
              g.line([x, y(u), p], [x, y(v), q], { w: 1.7, rank: 0, dbl: 0.3, over: 0 })
            }
            const u = r.range(0.4, 0.8)
            g.line([x + 0.4, y(u) + 0.02, u * len], [x + 0.42, y(u + 0.12) + 0.02, (u + 0.12) * len], { w: 0.9, rank: 2 })
          }
          g.line([-HALF, y(0), 0], [HALF, y(0), 0], { w: 2.2, rank: 0 })
          g.line([-HALF, y(1), len], [HALF, y(1), len], { w: 2.4, rank: 0, dbl: 0.6 })
          for (const k of [0.5, 0.8]) g.box(0, y(k) - 0.24, k * len, 2 * HALF, 0.2, 0.22, 'wood', { shard: 9, pen: { w: 1.4, rank: 1 } })
          // a painted arrow, for people who need to be told
          for (const q of [-1, 1])
            g.line([q * 0.9, y(0.56) + 0.05, 0.56 * len], [0, y(0.84) + 0.05, 0.84 * len], { color: 1, w: 9, rank: 0 })
          g.line([0, y(0.4) + 0.05, 0.4 * len], [0, y(0.8) + 0.05, 0.8 * len], { color: 1, w: 9, rank: 0 })
          for (const x of [-2.9, 0, 2.9])
            for (let k = 0; k < 2; k++)
              g.at(x, k * 0.95, len - 0.6, 0, () =>
                g.lathe(
                  [
                    [0.34, 0],
                    [0.43, 0.46],
                    [0.34, 0.92],
                    [0, 0.92]
                  ],
                  x ? 'wood' : 'plank',
                  { seg: 7, rings: [0, 1, 2], pen: { w: 1.3 } }
                )
              )
        }
      )
      for (const [u, v] of [
        [0, BEND],
        [BEND, 1]
      ])
        w.deck({
          x: a.x + Math.sin(yaw) * u * len,
          z: a.z + Math.cos(yaw) * u * len,
          yaw,
          len: (v - u) * len + 0.05,
          w: 2 * HALF,
          y0: a.y + y(u),
          y1: a.y + y(v),
          on: id
        })
    })
  }
  canvas(311.4, 319.6, road(311.4, 0).y + 2.35, road(319.6, 0).y + 3.3, 22, 'red', { d0: 12.6, d1: 13, wide: 9.6 })

  // where the roofs get narrower, a slanting wall leads back to the way
  if (first[2]) {
    const s0 = first[2].s - along(first[2]) / 2,
      a = road(s0 - 5, 19.2),
      b = road(s0 + 0.4, 15.6),
      y = high(s0),
      yaw = Math.atan2(b.x - a.x, b.z - a.z)
    w.wall({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: 0.8, d: Math.hypot(b.x - a.x, b.z - a.z), yaw, y0: y - 1.5, y1: y + 2 })
    g.object({ kind: 'stone', hp: 6, on: first[1].on, solid: false, name: 'MURETTO', detail: 0 }, () => {
      const P = [
        [a.x, y - 0.1, a.z],
        [b.x, y - 0.1, b.z],
        [b.x, y + 0.8, b.z],
        [a.x, y + 0.8, a.z]
      ]
      g.quad(...P, 'coral', { shard: 1.6, both: true })
      g.line(P[3], P[2], { w: 2.4, rank: 0, dbl: 0.5 })
    })
  }
  // ---- along: terraces with everything people keep on roofs
  terraces(first, (h) => {
    if (h === first[0]) {
      put(h.s + 1, MID + 2.1, () => pot(g, r, 1.3, 'bloom', 7))
      put(h.s - 1.6, MID - 2.3, () => pot(g, r, 1.1, 'leaf', 1))
    } else if (h === first[2]) {
      put(h.s, MID + 1.9, () => {
        parasol(g, r, 'blue', 'white')
        g.at(-0.9, 0, 0.8, 2.4, () => deckchair(g, r))
      })
    } else if (h === first[3]) put(h.s + 1, MID - 2, () => crate(g, r, 'plank', 'orange'))
  })
  if (first[1]) across(first[1].s + 1)
  // a gap with a net over it, and a house that nobody asked to be so tall
  canvas(346.8, 353.4, high(346.8) - 0.4, high(353.4) - 0.4, 23, 'green')
  // too low for the roof? Then it is the third floor, in at one side and out at the other
  for (const h of tall) {
    const n = h.under.length,
      ds = along(h)
    for (let b = 0; b < n; b++) {
      const s0 = h.s - ds / 2 + (ds * b) / n
      piece(s0, s0 + ds / n, high(s0), high(s0 + ds / n), { on: h.under[b] })
    }
    put(h.s, MID, () =>
      g.object(
        { kind: 'glass', hp: 1, drag: 0.01, on: h.under[1], name: 'IL PRANZO DELLA NONNA', score: 120, solid: { w: 2.4, d: 1.6, h: 1.2 } },
        () => {
          g.box(0, 0, 0, 2.6, 0.8, 1.4, 'white', { shard: 0.9, top: 'coral' })
          for (let i = 0; i < 6; i++)
            g.lathe(
              [
                [0.12, 0.82],
                [0.26, 0.9],
                [0, 0.9]
              ],
              i % 2 ? 'white' : 'yellow',
              { x: -0.9 + (i % 3) * 0.9, z: i > 2 ? 0.35 : -0.35, seg: 6 }
            )
        }
      )
    )
  }
  // whoever makes it hears about it
  const over = road(361, 11)
  w.cue('spasso', {
    x: over.x,
    z: over.z,
    y: road(361, 0).y + 11,
    h: 3,
    r: 7,
    speed: 6,
    again: 12,
    sound: 'cheer',
    pop: 'A SPASSO SUI TETTI',
    score: 250
  })
  return [...first, ...tall]
}
