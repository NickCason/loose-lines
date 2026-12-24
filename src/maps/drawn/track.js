// From the plan to the road itself: where it starts, where it climbs and falls, which way over at a crossing, where it jumps, how wide it is and how it leans.
import { clamp, lerp, smooth } from '../../core/math.js'
import { Road } from '../../core/road.js'

/** Metres from road to road where one goes over the other; the steepest a road should be. */
export const CLEAR = 6.5,
  STEEP = 0.13
const ROUNDS = 560 // of give and take between the land, the bridges and what a car can climb
/** A jump, metres from its lip: how high the road stands above where it would otherwise be. (The road rounds every corner in its height a little; this is what is left to do after that.) */
const LEAP = [
  [-34, 0],
  [-22, 0.5],
  [-12, 1.9],
  [-5, 3.4],
  [0, 4.5],
  [3.5, 2.8],
  [7, 1.1],
  [12, 0.2],
  [18, 0]
]
const leap = (m) => {
  if (m <= LEAP[0][0]) return 0
  for (let i = 1; i < LEAP.length; i++)
    if (m <= LEAP[i][0]) return lerp(LEAP[i - 1][1], LEAP[i][1], (m - LEAP[i - 1][0]) / (LEAP[i][0] - LEAP[i - 1][0]))
  return 0
}
/**
 * plan: from line.js. style: how the ground lies: hill(x, z, half) = how high the open land is there (half: half the size of the track); dig = how far the lower road may go down at a crossing, metres, and floor = to what height at most; kind(town, x, z) = what the road is paved with, by how much of a town there is (0..1).
 * Returns { road: control points for a map, start, town(x, z): 0 in the country .. 1 in the middle of town, middle: { x, z, r } the largest circle inside the loops, bridges: [[s0, s1]], crossings: [{ s, under, x, z }], jumps: [{ s of the lip, size }], R: the finished Road }.
 */
export function lay(plan, { hill = () => 0, dig = 0, floor = 0, kind = () => 'asphalt', jumps: most = 2 } = {}) {
  const { P, d, X, over } = plan,
    n = P.length,
    I = (i) => ((i % n) + n) % n,
    box = [1e9, 1e9, -1e9, -1e9]
  for (const [u, v] of P) {
    box[0] = Math.min(box[0], u)
    box[1] = Math.min(box[1], v)
    box[2] = Math.max(box[2], u)
    box[3] = Math.max(box[3], v)
  }
  // the page has x to the right and y down; in the world, seen from above with the head to +z, x runs to the left
  const cu = (box[0] + box[2]) / 2,
    cv = (box[1] + box[3]) / 2,
    x = P.map((p) => cu - p[0]),
    z = P.map((p) => cv - p[1]),
    half = [(box[2] - box[0]) / 2, (box[3] - box[1]) / 2],
    k = P.map((_, i) => {
      const a = I(i - 2),
        b = I(i + 2),
        ax = x[i] - x[a],
        az = z[i] - z[a],
        bx = x[b] - x[i],
        bz = z[b] - z[i]
      return (bx * az - bz * ax) / ((Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) * 2 * d)
    }), // + bends to the left
    passes = X.flatMap((c) => [c.i, c.j]),
    /** Metres along the road from i to the nearest crossing. */
    toCross = (i) => Math.min(1e9, ...passes.map((p) => Math.min(Math.abs(i - p), n - Math.abs(i - p)) * d)),
    /** How bent the road is between a and b metres from point i: 0 is dead straight. */
    bent = (i, a, b) => {
      let s = 0,
        m = 0
      for (let q = a; q <= b; q += d, m++) s += Math.abs(k[I(Math.round(i + q / d))])
      return Math.round((s / m) * 1e7) / 1e7 // a line that mirrors itself has two best places: the first one wins, on every computer
    }
  // ---- the start: the straightest bit of road, clear of bridges; if there is a choice, the one nearest to where the pencil first touched the paper
  const first = plan.first ?? 0
  let start = 0,
    least = 1e9
  for (let i = 0; i < n; i++) {
    const near = toCross(i),
      f = Math.min(Math.abs(i - first), n - Math.abs(i - first)) / n,
      c = bent(i, -36, 72) + 0.5 * bent(i, -16, 40) + (near < 85 ? (85 - near) * 0.0006 : 0) + f * 0.006
    if (c < least) {
      least = c
      start = i
    }
  }
  // ---- the jumps. First a look for a long straight; a line that is all bends gets a hop where it bends least
  const lips = [],
    from = (i, j) => Math.min(Math.abs(i - j), n - Math.abs(i - j)) * d
  for (const [size, back, on, limit, clear] of [
    [1, -34, 66, 0.0125, 105],
    [1, -34, 66, 0.0065, 105],
    [0.72, -24, 46, 0.021, 84]
  ]) {
    if (lips.length >= most || (size < 1 && lips.length)) break
    let at = -1,
      best = limit
    for (let i = 0; i < n; i++) {
      const ahead = I(i - start) * d
      if (ahead < clear || n * d - ahead < 105 || lips.some((l) => from(i, l.i) < 330)) continue
      if (
        passes.some((p) => {
          const m = I(i - p),
            s = (m > n / 2 ? m - n : m) * d // metres past the crossing
          return s > -54 - on && s < 50 - back
        })
      )
        continue
      const c = bent(i, back, 14) + 0.8 * bent(i, 14, on)
      if (c < best) {
        best = c
        at = i
      }
    }
    if (at >= 0) lips.push({ i: at, size })
  }
  // ---- the town lies round the start, and leans toward the middle of the drawing. It takes up not quite half of the road
  const heart = { x: x[start] * 0.62, z: z[start] * 0.62 },
    apart = x.map((v, i) => Math.hypot(v - heart.x, z[i] - heart.z)).sort((a, b) => a - b),
    rim = apart[Math.floor(n * 0.45)],
    town = (X, Z) => smooth(rim + 16, rim - 16, Math.hypot(X - heart.x, Z - heart.z))
  // ---- the middle of the largest loop: { x, z, r } (r = 0 if the line encloses nothing)
  const middle = { x: 0, z: 0, r: 0 }
  for (let a = -half[0]; a <= half[0]; a += 12)
    for (let b = -half[1]; b <= half[1]; b += 12) {
      let round = 0,
        r = 1e9
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        if (z[i] > b !== z[j] > b && a < ((x[j] - x[i]) * (b - z[i])) / (z[j] - z[i]) + x[i]) round += z[j] > z[i] ? 1 : -1
        if (i % 2 === 0) r = Math.min(r, Math.hypot(a - x[i], b - z[i]))
      }
      if (round && r > middle.r) Object.assign(middle, { x: a, z: b, r })
    }
  // ---- heights: the road wants to lie on the land; at a crossing the two push each other apart; and it neither climbs nor bends more than it may
  const base = x.map((v, i) => hill(v, z[i], half)),
    h = Float64Array.from(base),
    round = (d * d) / 120,
    step = STEEP * d,
    meet = X.map((c, q) => ({ up: over[q] ? c.i : c.j, low: over[q] ? c.j : c.i })),
    pairs = []
  for (const m of meet)
    for (let a = Math.floor(m.up) - 7; a <= m.up + 7; a++)
      for (let b = Math.floor(m.low) - 7; b <= m.low + 7; b++) {
        const i = I(a),
          j = I(b),
          l = Math.hypot(x[i] - x[j], z[i] - z[j])
        if (l < 19) pairs.push([i, j, CLEAR * smooth(19, 12, l)])
      }
  for (let r = 0; r < ROUNDS; r++) {
    const pull = 0.05 * (1 - r / ROUNDS) + 0.002
    for (let i = 0; i < n; i++) h[i] += (base[i] - h[i]) * pull
    for (const [i, j, want] of pairs) {
      const e = want - (h[i] - h[j])
      if (e <= 0) continue
      const down = base[j] - h[j] < dig && h[j] > floor ? 0.4 : 0.02
      h[i] += e * 0.5 * (1 - down)
      h[j] -= e * 0.5 * down
    }
    for (let i = 0; i < n; i++) {
      const a = I(i - 1),
        b = (i + 1) % n,
        c = h[i] - (h[a] + h[b]) / 2,
        e = Math.abs(c) - round / 2
      if (e > 0) {
        const s = Math.sign(c) * e * 0.3
        h[i] -= s
        h[a] += s
        h[b] += s
      }
    }
    for (let i = 0; i < n; i++) {
      const b = (i + 1) % n,
        e = h[b] - h[i],
        o = Math.abs(e) - step
      if (o > 0) {
        const s = Math.sign(e) * o * 0.35
        h[i] += s
        h[b] -= s
      }
    }
  }
  const y = Array.from(h, (v, i) => {
      let q = v
      for (const l of lips) {
        const m = I(i - l.i)
        q += leap((m > n / 2 ? m - n : m) * d) * l.size
      }
      return q
    }),
    soft = (A, r) =>
      A.map((_, i) => {
        let s = 0
        for (let q = -r; q <= r; q++) s += A[I(i + q)]
        return s / (2 * r + 1)
      }),
    bend = soft(k, 2),
    w = soft(
      bend.map((v, i) =>
        toCross(i) < 24 ? 14 : 14.4 + 4 * smooth(0.012, 0.042, Math.abs(v)) + (lips.some((l) => from(i, l.i) < 30) ? 1.4 : 0)
      ),
      2
    ),
    road = P.map((_, i) => {
      return {
        x: +x[i].toFixed(2),
        z: +z[i].toFixed(2),
        y: +y[i].toFixed(2),
        w: +w[i].toFixed(1),
        bank: +(clamp(-bend[i] * 1.7, -0.065, 0.065) * smooth(8, 30, toCross(i))).toFixed(3),
        kind: kind(town(x[i], z[i]), x[i], z[i])
      }
    }),
    R = new Road(road)
  // ---- where the upper road floats: from where its deck clears the lower road, its verge and a bank beside it
  const spans = []
  const crossings = meet.map((m) => {
    // the samples of the finished road nearest to the crossing, one on each of the two
    const near = (i) => {
        const g = Math.round((I(Math.floor(i)) + (i % 1)) * (R.n / n))
        let bi = 0,
          bd = 1e9
        const px = lerp(x[I(Math.floor(i))], x[I(Math.floor(i) + 1)], i % 1),
          pz = lerp(z[I(Math.floor(i))], z[I(Math.floor(i) + 1)], i % 1)
        for (let q = -14; q <= 14; q++) {
          const j = R._i(g + q),
            l = Math.hypot(R.x[j] - px, R.z[j] - pz)
          if (l < bd) {
            bd = l
            bi = j
          }
        }
        return bi
      },
      up = near(m.up),
      low = near(m.low),
      free = (i) => {
        for (const e of [-1, 0, 1]) {
          const c = Math.cos(R.yaw[i]),
            q = Math.sin(R.yaw[i]),
            px = R.x[i] + c * e * (R.w[i] / 2 + 1),
            pz = R.z[i] - q * e * (R.w[i] / 2 + 1)
          for (let b = -55; b <= 55; b++) {
            const j = R._i(low + b)
            if (Math.hypot(R.x[j] - px, R.z[j] - pz) < R.w[j] / 2 + 4.4) return false
          }
        }
        return true
      }
    let a = 0,
      b = 0
    while (a < 60 && !free(R._i(up - a))) a++
    while (b < 60 && !free(R._i(up + b))) b++
    spans.push([(up - a - 2) * R.ds, (up + b + 2) * R.ds])
    return { s: up * R.ds, under: low * R.ds, x: R.x[up], z: R.z[up], rise: R.y[up] - R.y[low] }
  })
  // bridges that nearly touch are one bridge
  spans.sort((a, b) => a[0] - b[0])
  const bridges = []
  for (const s of spans) {
    const l = bridges[bridges.length - 1]
    if (l && s[0] - l[1] < 14) l[1] = Math.max(l[1], s[1])
    else bridges.push(s.slice())
  }
  if (bridges.length > 1) {
    const a = bridges[0],
      b = bridges[bridges.length - 1]
    if (a[0] + R.length - b[1] < 14) {
      a[0] = b[0] - R.length
      bridges.pop()
    }
  }
  const wrap = (s) => ((s % R.length) + R.length) % R.length
  return {
    R,
    road,
    half,
    heart,
    town,
    middle,
    start: (start / n) * R.length,
    bridges: bridges.map(([a, b]) => [wrap(a), wrap(b)]),
    crossings,
    jumps: lips.map((l) => ({ s: (l.i / n) * R.length, size: l.size }))
  }
}
