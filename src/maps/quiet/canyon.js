// The canyon and the mesa: rock with a road in it.
import { clamp, hash2, lerp, noise2, TAU } from '../../core/math.js'
import { ABUTMENT, CUTS, GAP, GAPS, INNER, inCanyon, OUTER, TABLE, wallAt } from './land.js'
import { cliff, LAYERS, PEN, sides, THIN } from './rock.js'
import { BRIDGE, M, MESA, road } from './road.js'

const WHOLE = { shard: 999 }
/** A place beside the road: s along, gap metres from the edge on that side. */
export const beside = (s, side, gap) => {
  const p = road.at(s, 0, {}),
    d = side * (p.w / 2 + gap)
  return { x: p.x + Math.cos(p.yaw) * d, z: p.z - Math.sin(p.yaw) * d, y: p.y, yaw: p.yaw }
}

/** Two walls that grow out of the ground, lean over the road for three bends, and let it go again. The one toward the sun is in five pieces, and the light falls through between them. */
export function canyon(w) {
  const { r } = w,
    from = M.mouth + 48,
    to = M.needles + 18,
    c = CUTS.slot,
    /** A corner of rock at x z, as high as the ground is a few metres on: at fx fz. */
    corner = ({ x, z }, far, up = 0) => [x, z, w.ground(far.x, far.z) + 0.25 + up],
    // the walls along the road, from a to b; before and after: corners that turn away from it
    wall = (a, b, side, seed, before = [], after = []) => {
      const line = [],
        at = (s, up) => line.push(corner(beside(s, side, wallAt(s, side)), beside(s, side, wallAt(s, side) + 8), up))
      for (let s = a; s < b - 5; s += r.range(8, 13)) at(s, inCanyon(s) > 0.9 ? r.range(-0.5, 2.6) : 0)
      at(b, 0)
      const level = (P, y) => P.map(({ x, z }) => [x, z, y])
      cliff(w, [...level(before, line[0][2]), ...line, ...level(after, line.at(-1)[2])], { air: -side, cap: 9, rough: 1, seed })
    },
    /** A place in the slot: u metres along it, v to the left of its middle (there is the road). */
    slot = (u, v) => ({ x: c.a[0] + c.ux * u + c.uz * v, z: c.a[1] + c.uz * u - c.ux * v }),
    back = (s) => beside(s, -1, 34),
    edge = c.half + 0.5,
    IN = 19,
    OUT = c.l - 21
  wall(from, to, 1, 3)
  const [a, b, d, e] = GAPS
  wall(from, a - GAP, -1, 8, [], [back(a - GAP - 5)])
  wall(a + GAP, b - GAP, -1, 10, [slot(IN, edge)], [back(b - GAP - 5)])
  wall(b + GAP, d - GAP, -1, 12, [back(b + GAP + 5)], [slot(OUT, edge)])
  wall(d + GAP, e - GAP, -1, 14, [back(d + GAP + 5)], [back(e - GAP - 5)])
  wall(e + GAP, to, -1, 16, [back(e + GAP + 5)])
  // behind them the slot: a bank on either side, and on the side of the road an opening where the second gap is
  const bank = (u0, u1, q, seed, before = [], after = []) => {
    const line = []
    for (let i = 0, n = Math.round((u1 - u0) / 9); i <= n; i++) {
      const u = lerp(u0, u1, i / n),
        v = q * (edge + (i && i < n ? r.range(-0.3, 0.7) : 0))
      line.push(corner(slot(u, v), slot(u, v + q * 6), 0))
    }
    const level = (P, y) => P.map(({ x, z }) => [x, z, y])
    cliff(w, [...level(before, line[0][2]), ...line, ...level(after, line.at(-1)[2])], { air: -q, foot: 0, cap: 8, rough: 0.6, seed })
  }
  bank(IN, 62, 1, 21, [], [back(b - GAP - 5)])
  bank(82, OUT, 1, 23, [back(b + GAP + 5)])
  bank(IN - 1, OUT + 1, -1, 25, [slot(IN - 3, -30)], [slot(OUT + 3, -30)])
  bricks(w)
}
/** Somebody has walled up the other way. */
function bricks(w) {
  const g = w.s,
    c = CUTS.slot
  const u = 27,
    x = c.a[0] + c.ux * u,
    z = c.a[1] + c.uz * u
  w.stand(x, z, Math.atan2(c.ux, c.uz), () => {
    const W = c.half * 2 + 1,
      group = g.sink.objs.length
    let below = []
    for (let j = 0; j < 3; j++) {
      const n = j % 2 ? 4 : 3,
        row = []
      for (let i = 0; i < n; i++) {
        const b = W / n
        row.push(
          g.object(
            { kind: 'stone', hp: 9, drag: 0.035, name: 'wall', group, on: below[Math.min(i, below.length - 1)] ?? 0, detail: 0 },
            () =>
              g.box(
                -W / 2 + (i + 0.5) * b,
                j * 1.5 - (j ? 0 : 0.4),
                0,
                b - 0.06,
                1.46 + (j ? 0 : 0.4),
                1.1,
                ['ochre', 'cream', 'rose'][(i + j) % 3],
                { shard: 0.9, pen: PEN }
              )
          )
        )
      }
      below = row
    }
  })
}

/** The way up through the wall of the mesa: a cut with straight sides. On one side the rock begins sooner than on the other, because the way meets it at an angle. */
function stairs(w) {
  const { a, ux, uz, half } = CUTS.table
  for (const q of [1, -1]) {
    const v = q * (half + 0.5),
      at = (u, d = v) => [a[0] + ux * u + uz * d, a[1] + uz * u - ux * d, TABLE + 0.05],
      far = ([x, z]) => Math.hypot(x - MESA.x, z - MESA.z)
    let u0 = 0
    while (far(at(u0)) > INNER - 0.4) u0 += 0.25
    cliff(w, [at(u0), at(lerp(u0, 32, 0.33)), at(lerp(u0, 32, 0.66)), at(32)], {
      air: -q,
      foot: 13,
      cap: 5,
      rough: 0.4,
      seed: 33,
      capColor: 'bone'
    })
  }
}
/** A table of rock with a shelf cut into its side. The shelf goes round once and is a storey higher when it comes back; there it jumps over itself on an arch. */
export function mesa(w) {
  const { r } = w
  // the wall goes all the way round, except where a way leads up through it
  const n = 30,
    open = 0.2,
    in1 = -2.52
  cliff(
    w,
    Array.from({ length: n + 1 }, (_, i) => {
      const a = in1 + open + ((i + (i && i < n ? r.range(-0.2, 0.2) : 0)) / n) * (TAU - 2 * open),
        k = INNER - 0.4 + r.range(-0.4, 0.4)
      return [MESA.x + Math.sin(a) * k, MESA.z + Math.cos(a) * k, TABLE + 0.05]
    }),
    { air: -1, foot: 0, cap: 6, rough: 0.7, capColor: 'bone', seed: 5 }
  )
  stairs(w)
  // the face below the shelf, and the lip of rock the road does not use
  const line = [],
    from = M.mesa + 26,
    to = BRIDGE[0] + 3.4,
    put = (p, y) => line.push([p.x, p.z, y - 0.08])
  for (let i = 0; i <= 34; i++) {
    const s = lerp(from, to, i / 34)
    put(beside(s, -1, OUTER - MESA.r - 12.5), road.at(s, 0, {}).y)
  }
  // where the shelf ends the rock turns in under the bridge
  const e = road.at(to, 0, {})
  for (const d of [-13, -4, 6, 15]) put(road.at(to + 0.6 * Math.sin(d), d, {}), e.y)
  cliff(w, line, { air: -1, foot: 0, cap: OUTER - MESA.r - 12.5 - 1.2, rough: 0.8, solid: false, seed: 9 })
  arch(w)
}

/** The bridge: rock that was left standing when everything under it was gone. Its layers go on through the air. */
function arch(w) {
  const g = w.s,
    [s0, s1] = BRIDGE,
    n = 24,
    mid = (s0 + s1) / 2,
    half = (s1 - s0) / 2 - 4,
    P = []
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0 - 1, s1 + 1, i / n),
      p = road.at(s, 0, {}),
      u = clamp((s - mid) / half, -1, 1),
      low = p.y - 2.9 - 16.5 * (1 - Math.sqrt(1 - u * u)) ** 1.1,
      W = p.w / 2 + 2.4 + 0.5 * noise2(i * 0.9, 3),
      at = (d, y) => [p.x + Math.cos(p.yaw) * d, y, p.z - Math.sin(p.yaw) * d]
    P.push({ y: p.y - 0.05, low, at, W, inner: p.w / 2 - 0.3 })
  }
  for (const q of [1, -1]) {
    const side = sides(g, q > 0 ? 1 : -1),
      on = (p, k, y) => p.at(q * (p.W + 0.5 * (hash2(k, 11) - 0.3)), y)
    for (let i = 0; i < n; i++) {
      const A = P[i],
        B = P[i + 1]
      // seen from outside, from the edge down: the lip of the road, then one layer after the other as far as the hollow
      side(on(A, 0, A.y), on(B, 0, B.y), B.at(q * B.inner, B.y + 0.02), A.at(q * A.inner, A.y + 0.02), 'bone')
      g.line(on(A, 0, A.y), on(B, 0, B.y), PEN)
      LAYERS.forEach(([y0, color], k) => {
        const y1 = LAYERS[k + 1]?.[0] ?? 99,
          [a0, b0] = [A, B].map((p) => clamp(y0, p.low, p.y)),
          [a1, b1] = [A, B].map((p) => clamp(y1, p.low, p.y))
        if (a1 - a0 < 0.03 && b1 - b0 < 0.03) return
        side(on(A, k, a0), on(B, k, b0), on(B, k, b1), on(A, k, a1), color)
        if (a0 === y0 || b0 === y0) g.line(on(A, k, a0), on(B, k, b0), THIN)
      })
      g.line(on(A, 1, A.low), on(B, 1, B.low), PEN)
      if (q > 0) g.quad(A.at(A.W, A.low), B.at(B.W, B.low), B.at(-B.W, B.low), A.at(-A.W, A.low), 'rose', { ...WHOLE, tone: 0.25 })
    }
  }
  // the end of the long ridge, where the arch comes down again
  const line = []
  for (let s = ABUTMENT.from - 34; s < ABUTMENT.to + 30; s += w.r.range(7, 11)) {
    const p = beside(s, -1, ABUTMENT.gap + w.r.range(-0.6, 0.6)),
      far = beside(s, -1, ABUTMENT.gap + 7)
    line.push([p.x, p.z, Math.min(w.ground(far.x, far.z) + 0.2, 21)])
  }
  cliff(w, line, { air: 1, foot: 0, cap: 8, seed: 12 })
}
