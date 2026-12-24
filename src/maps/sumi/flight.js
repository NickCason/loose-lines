// The flight of the dragon: one line through the air, from the wall it sleeps on to the seal it is drawn back into, and one timetable.
// Everything about it follows from the clock and from when the player passed a few places on the last lap (CUES). Those only set its watch: who drives faster finds it further on, who is slow is waited for.
// Seconds here are seconds of a brisk last lap, 0 at the line. Metres along the flight are called its way.
import { clamp, lerp, smooth, TAU } from '../../core/math.js'

/** From the nose to where the last dry hairs of the stroke end, in metres. */
export const LONG = 160
const { sin, cos, max, min, abs, sqrt } = Math

// ---- places
/** The sun as somebody sees it who comes up to the first hairpin: the ring lies round it. Middle, radius, and which way is left and up on the page. */
export const RING = { c: [-68.2, 55.4, 392.8], r: 18.8, left: [0.879, 0, 0.476], up: [0.112, 0.972, -0.207] }
export const PAGODA = { x: -82, z: 173, y: 33.1 }
/** Where the seal comes down: the raked garden left of the finish. */
export const SEAL = { x: 21.5, y: 6.35, z: 103 }

/** Points of the flight: x, y, z, and what else is to be said about them: at: a name, up: which way its back looks, flat: how broad and low the stroke is pressed (0 round, 1 flat). */
function points() {
  const P = [],
    go = (...list) => P.push(...list)
  // asleep: the tail round the foot of the pagoda, the back along the edge of the high wall, the chin over its far corner
  go(
    [-84, 37.6, 185.5],
    [-94.5, 38.4, 180, { at: 'tail' }],
    [-95, 38.4, 168],
    [-86, 37.4, 159.5],
    [-73, 36.6, 160],
    [-64, 37.4, 171],
    [-61, 39, 189],
    [-62, 41, 209],
    [-67, 43, 229],
    [-67, 44, 243],
    [-57, 43.4, 252.5],
    [-46, 42.4, 259.5],
    [-38.5, 42, 269],
    [-36, 42.3, 279.5],
    [-30, 42.9, 286],
    [-23, 42.6, 284],
    [-20, 42, 276, { at: 'asleep' }]
  )
  // up, and down along the road, straight at whoever is coming; then over it to the left, so low that they drive under its belly a second later
  go(
    [-18.5, 40, 265],
    [-19.5, 34.5, 249],
    [-20, 28.5, 233],
    [-14, 24.3, 219],
    [0, 22.8, 211, { at: 'cross' }],
    [16, 23.6, 214],
    [31, 27, 226],
    [42, 32, 246],
    [45.5, 37.5, 269],
    [42, 42.5, 289],
    [27, 47, 309],
    [5, 53, 331],
    [-21, 61, 354]
  )
  // round the sun, in one breath
  {
    const { c, r, left, up } = RING,
      N = 14,
      turns = 1.385
    for (let i = 0; i <= N; i++) {
      const a = ((62 + (i / N) * turns * 360) / 360) * TAU,
        out = [0, 1, 2].map((k) => left[k] * cos(a) + up[k] * sin(a)),
        near = -7 * (i / N) // it winds towards the reader, so that it never runs into itself
      go([
        c[0] + out[0] * r - 0.4626 * near,
        c[1] + out[1] * r + 0.2353 * near,
        c[2] + out[2] * r + 0.8543 * near,
        { up: out, at: i === 0 ? 'ring' : i === N ? 'ringed' : null }
      ])
    }
  }
  // down onto the wall, next to somebody who was there first
  go(
    [-76, 45, 378],
    [-69, 46.5, 370.5],
    [-61.5, 45.5, 362],
    [-55.5, 44, 353, { at: 'toad' }],
    [-53.5, 48, 343],
    [-57, 54, 330],
    [-64, 58, 315],
    [-71, 57, 294],
    [-79, 57, 272],
    [-90, 58, 254, { at: 'bell' }],
    [-106, 58, 246],
    [-121, 58, 253],
    [-130, 58, 272],
    [-131, 59, 296],
    [-126, 61, 320],
    [-117, 62.5, 338, { at: 'brush' }],
    [-104, 63, 345],
    [-96, 62, 334],
    [-97, 62, 310],
    [-101, 61, 280],
    [-102, 56, 246],
    [-98, 48, 216],
    [-98, 40.5, 194]
  )
  // round the pagoda, belly inwards, wide enough to see what it has got hold of
  {
    const N = 16,
      turns = 1.72,
      { x, z, y } = PAGODA
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        a = -1.05 - u * turns * TAU,
        r = lerp(16.4, 12.6, u),
        out = [sin(a), 0, cos(a)]
      go([x + out[0] * r, y + 4.4 + 27.5 * u, z + out[2] * r, { up: out, at: i === 0 ? 'coil' : i === N ? 'coiled' : null }])
    }
  }
  // off it, in front of whoever comes along the ridge, and through the word
  go(
    [-113, 63.5, 201],
    [-128, 61.5, 200],
    [-138.5, 60, 188],
    [-141.5, 59.5, 170],
    [-140.5, 60, 146, { at: 'word' }],
    [-141, 56, 130],
    [-143, 49, 113],
    [-145.5, 43.5, 94],
    [-148.5, 41, 72],
    [-149.5, 41.5, 50],
    [-151, 43, 41],
    [-146, 43.5, 27],
    [-146.5, 43, 13],
    [-153.5, 41.5, 7.5],
    [-162, 40, 15],
    [-168.5, 38.5, 31, { at: 'sneeze' }],
    [-170, 38.5, 43],
    [-163, 39.5, 52],
    [-151.5, 39, 50.5],
    [-142.5, 36.5, 38],
    [-139.5, 32.5, 18],
    [-141.5, 28.5, -3]
  )
  return P
}
/** The same, relative to the road: s metres along, d to the left of its middle, h above it. */
function along(road, s, d, h, more) {
  const p = road.at(((s % road.length) + road.length) % road.length, d, {})
  return [p.x, p.y + h, p.z, more]
}
function rest(road) {
  const by = (s, d, h, more) => along(road, s, d, h, more)
  return [
    // beside you, on your side of the bamboo, with one gold eye on you; then out over the road, always a little ahead
    by(984, -13, 6.4, { at: 'bamboo' }),
    by(1001, -11.2, 5.6),
    by(1019, -10, 5.8),
    by(1036, -4.5, 8.4),
    by(1052, 1, 10.5, { at: 'out' }),
    by(1064, 1.5, 12),
    [-122, 20, -92],
    // down the street, over the lanterns
    [-107, 21, -91.6, { at: 'street' }],
    [-86, 20.2, -92.3],
    [-64, 20, -92.3],
    [-43, 21, -93, { at: 'corner' }],
    [-23, 23, -97],
    [0, 24.5, -99],
    [21, 24, -92],
    [36, 21.5, -79],
    [45, 17.5, -65],
    [48, 8, -53],
    [45, -5, -44],
    [35, -13.5, -37.5],
    [25, -13, -35.5],
    [20.5, -6, -39.5],
    [20.5, 3, -45],
    // out of the gorge beside the bridge, over the edge, and flat across: its back is the road
    [19.5, 10, -52, { flat: 0.4 }],
    [15.5, 10, -59, { flat: 0.85 }],
    [8.5, 7.3, -62.5, { flat: 1, up: [0, 1, -0.1] }],
    by(1228, 1.6, -0.5, { flat: 1, up: [0, 1, -0.1], at: 'plank' }),
    by(1234, 0, -0.53, { flat: 1 }),
    by(1240, 0, -0.53, { flat: 1 }),
    by(1249, 0, -0.53, { flat: 1 }),
    by(1258, 0, -0.5, { flat: 1 }),
    by(1267, -0.8, -0.55, { flat: 1, up: [0, 1, 0.13] }),
    by(1276, -4.5, -0.95, { flat: 1, up: [0, 1, 0.13], at: 'plankend' }),
    by(1285, -11.5, -0.7, { flat: 0.8 }),
    // up beside the road, and across it with its head turned back, waiting for you
    [-17, 9.4, 11, { flat: 0.15 }],
    [-17.5, 13, 21.5],
    [-12.5, 15, 30],
    [-4.5, 15.6, 33.5, { at: 'chin' }],
    [3, 16.4, 38],
    [6, 17.8, 48],
    [4, 19.6, 62],
    [0, 20.6, 80, { at: 'gate' }],
    [2.5, 23, 98],
    [11, 26.5, 113],
    [25, 29, 120],
    [38, 29.5, 113],
    [41, 29, 99.5],
    [34.5, 28.5, 87],
    [22, 28, 83.5],
    [11.5, 27, 90],
    [9, 25.5, 101.5],
    [15, 23.5, 111.5],
    [25.5, 21, 111.5],
    [29, 18, 103.5],
    [25, 14, 98],
    [SEAL.x + 0.4, 9, SEAL.z - 2],
    [SEAL.x, SEAL.y - 1, SEAL.z, { at: 'seal' }],
    [SEAL.x, SEAL.y - 60, SEAL.z],
    [SEAL.x, SEAL.y - 230, SEAL.z, { at: 'gone' }]
  ]
}

// ---- the line through them
/**
 * The whole flight, one place for every metre: P: x y z and how flat it is pressed; U: the direction its back looks, and how fast it turns there (0 straight, 1 as sharp as it can).
 * at: names of places, in metres of way. Plain arrays, because they travel from the worker that draws the map to the page that moves the dragon.
 */
export function way(road) {
  const Q = [...points(), ...rest(road)],
    n = Q.length,
    raw = [],
    // knots further apart where the points are: a loop between two close points would be a kink
    T = [0]
  for (let i = 1; i < n; i++) T.push(T[i - 1] + sqrt(Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1], Q[i][2] - Q[i - 1][2])))
  const STEPS = 20,
    names = []
  for (let i = 0; i < n - 1; i++) {
    const a = Q[max(0, i - 1)],
      b = Q[i],
      c = Q[i + 1],
      d = Q[min(n - 1, i + 2)],
      t0 = i ? T[i - 1] : T[0] - 1,
      t1 = T[i],
      t2 = T[i + 1],
      t3 = i + 2 < n ? T[i + 2] : T[n - 1] + 1
    if (b[3]?.at) names.push([b[3].at, raw.length])
    for (let k = 0; k < STEPS; k++) {
      const t = lerp(t1, t2, k / STEPS),
        p = [0, 1, 2].map((q) => {
          const A1 = lerp(a[q], b[q], (t - t0) / (t1 - t0)),
            A2 = lerp(b[q], c[q], (t - t1) / (t2 - t1)),
            A3 = lerp(c[q], d[q], (t - t2) / (t3 - t2)),
            B1 = lerp(A1, A2, (t - t0) / (t2 - t0)),
            B2 = lerp(A2, A3, (t - t1) / (t3 - t1))
          return lerp(B1, B2, (t - t1) / (t2 - t1))
        }),
        f = smooth(0, 1, k / STEPS),
        ub = b[3]?.up || [0, 1, 0],
        uc = c[3]?.up || [0, 1, 0]
      raw.push([...p, lerp(b[3]?.flat || 0, c[3]?.flat || 0, f), lerp(ub[0], uc[0], f), lerp(ub[1], uc[1], f), lerp(ub[2], uc[2], f)])
    }
  }
  names.push([Q[n - 1][3].at, raw.length])
  raw.push([...Q[n - 1].slice(0, 3), 0, 0, 1, 0])
  const W = measured(raw, names),
    from = Math.floor(W.at.bamboo) - 24
  // along the bamboo: which metre of the road each metre of it is level with
  W.level = { from, s: Float32Array.from({ length: Math.ceil(W.at.out) + 14 - from }, (_, k) => abreast(road, W.P[(from + k) * 4], W.P[(from + k) * 4 + 2])) }
  return W
}
/** How many metres along the road somebody is, without the small steps that the nearest of its points would make: between the two lines across the road that he stands between, in proportion. */
export function abreast(road, x, z) {
  const past = (i) => {
    const k = road._i(i)
    return (x - road.x[k]) * sin(road.yaw[k]) + (z - road.z[k]) * cos(road.yaw[k])
  }
  let { i } = road.nearest(x, z, -1, {})
  while (past(i) < 0) i--
  while (past(i + 1) > 0) i++
  const a = past(i)
  return (i + a / (a - past(i + 1) || 1)) * road.ds
}
/** And back: the metre of the way that is level with the metre s of the road there. */
export function levelWith({ level: { from, s: S } }, s) {
  let k = 0
  while (k < S.length - 2 && S[k + 1] < s) k++
  return from + k + clamp((s - S[k]) / (S[k + 1] - S[k]))
}
/** From points that are close together to one for every metre. */
function measured(raw, names) {
  const L = [0]
  for (let i = 1; i < raw.length; i++)
    L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]))
  const N = Math.floor(L[L.length - 1]) + 1,
    P = new Float32Array(N * 4),
    U = new Float32Array(N * 4),
    at = {}
  let i = 0
  for (let m = 0; m < N; m++) {
    while (i < L.length - 2 && L[i + 1] < m) i++
    const f = clamp((m - L[i]) / (L[i + 1] - L[i] || 1)),
      a = raw[i],
      b = raw[i + 1]
    for (let k = 0; k < 4; k++) P[m * 4 + k] = lerp(a[k], b[k], f)
    for (let k = 0; k < 3; k++) U[m * 4 + k] = lerp(a[4 + k], b[4 + k], f)
  }
  for (const [name, k] of names) at[name] = L[k]
  backs(P, U, N)
  return { n: N, P, U, at }
}
/** Which way its back looks: where it was told to, leaning into every bend like anything that flies, and never flipping over from one metre to the next. Where it is pressed flat it does not lean: a road that did would come up on one side, over whoever is driving on the other. */
function backs(P, U, N) {
  const p = (m, k) => P[clamp(m, 0, N - 1) * 4 + k],
    u = [0, 1, 0]
  for (let m = 0; m < N; m++) {
    const t = [0, 1, 2].map((k) => p(m + 2, k) - p(m - 2, k)),
      l = Math.hypot(...t) || 1,
      bend = [0, 1, 2].map((k) => (p(m + 5, k) + p(m - 5, k) - 2 * p(m, k)) / 25),
      sharp = Math.hypot(...bend),
      flat = P[m * 4 + 3]
    let d = 0
    for (let k = 0; k < 3; k++) {
      t[k] /= l
      u[k] += (U[m * 4 + k] + bend[k] * 9 * (1 - flat) - u[k]) * lerp(0.16, 0.6, flat)
      d += u[k] * t[k]
    }
    for (let k = 0; k < 3; k++) u[k] -= t[k] * d
    const w = Math.hypot(...u) || 1
    for (let k = 0; k < 3; k++) U[m * 4 + k] = u[k] /= w
    U[m * 4 + 3] = clamp(sharp * 11)
  }
}

// ---- the timetable
/** Places on the road, in metres along, that set its watch when the player comes within fourteen metres of them; and what the watch says then. The last lap begins with the first. */
export const CUES = [
  ['wake', 65, 0],
  ['sun', 250, 5.2],
  ['toad', 326, 8],
  ['bell', 410, 11.4],
  ['pagoda', 526, 16.7],
  ['word', 620, 20.9],
  ['cherry', 779, 25.7],
  ['sneeze', 856, 28],
  ['bamboo', 936, 30.4],
  ['street', 1069, 34.6],
  ['bridge', 1181, 37.8],
  ['off', 1271, 41.4],
  ['seal', 1316, 42.9]
]
/**
 * Where on its way it is, when. [seconds, name of a place, metres further]. Between them it neither stops nor jerks; twice at the same place, and it stays there.
 */
const STATIONS = [
  [1.35, 'asleep', 0],
  [2.1, 'asleep', 9],
  [3.5, 'cross', 0],
  [4.6, 'cross', 78],
  [6.1, 'ring', 2],
  [8.4, 'ringed', -6],
  [9.15, 'toad', -2],
  [9.8, 'toad', 0],
  [10.15, 'toad', -17],
  [10.6, 'toad', -18],
  [11.7, 'toad', 42],
  [13.1, 'bell', 0],
  [15.4, 'brush', 0],
  [17.6, 'coil', 0],
  [20.1, 'coiled', 0],
  [21.2, 'coiled', 3],
  [22.6, 'word', -4],
  [24.2, 'word', 84],
  [26.8, 'sneeze', -9],
  [28.4, 'sneeze', 0],
  [28.7, 'sneeze', -14],
  [29.2, 'sneeze', -15],
  [31.2, 'bamboo', 4],
  [33.4, 'out', 0],
  [35.2, 'street', 48],
  [36.9, 'corner', 32],
  [38.55, 'plank', 0],
  [39.5, 'chin', -5],
  [41.45, 'chin', 1],
  [42.4, 'gate', 0],
  [43.15, 'seal', -30],
  [43.6, 'seal', 60],
  [44, 'gone', 0]
]
/** The timetable with the names looked up, and how fast it is at every entry (never overshooting: a steady hand). */
export function timetable(at) {
  const X = STATIONS.map((e) => e[0]),
    Y = STATIONS.map(([, name, more]) => at[name] + more),
    n = X.length,
    D = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])),
    V = X.map((_, i) => {
      if (i === 0 || i === n - 1 || D[i - 1] * D[i] <= 0) return 0
      const a = X[i] - X[i - 1],
        b = X[i + 1] - X[i]
      return (3 * (a + b)) / ((2 * b + a) / D[i - 1] + (b + 2 * a) / D[i])
    })
  return { X, Y, V }
}
/** Metres of way at time T of the timetable. */
export function reach({ X, Y, V }, T) {
  const n = X.length
  if (T <= X[0]) return Y[0]
  if (T >= X[n - 1]) return Y[n - 1]
  let i = 0
  while (X[i + 1] < T) i++
  const h = X[i + 1] - X[i],
    t = (T - X[i]) / h,
    a = t * t * (3 - 2 * t),
    b = t * (1 - t) * (1 - t),
    c = t * t * (t - 1)
  return Y[i] + (Y[i + 1] - Y[i]) * a + (V[i] * b + V[i + 1] * c) * h
}
const NEVER = -1e3,
  SLOW = 2.4 // seconds it takes at most to be set right
/** What the watch says s seconds after cue k, if nothing else happens: it runs on, and waits before the next cue, slower and slower. */
const run = (k, s) => {
  const next = CUES[k + 1]?.[2] ?? 1e3,
    T = CUES[k][2] + s
  return T < next ? T : next + 1.2 * (1 - Math.exp((next - T) / 1.2))
}
/**
 * What its watch says at time t, given when each cue went off (-1: not yet). A new cue sets it right within a second or two, never at once.
 * T: seconds of the timetable (below 0: asleep). born: the place on its way where the stroke began, if nobody has seen it wake (a drift that ends somewhere else, a short cut): there it is painted out of nothing.
 */
export function watch(t, ats, tt) {
  const woke = ats[0] >= 0 && ats[0] <= t ? ats[0] : -1,
    // in the order in which they went off; what is older than the last awakening belongs to another lap
    seen = ats
      .map((at, k) => [at, k])
      .filter(([at]) => at >= 0 && at <= t && at >= woke)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (!seen.length) return { T: NEVER, born: 0 }
  let born = 0
  const read = (n, now) => {
    const [at, k] = seen[n],
      mine = run(k, now - at)
    if (!n || now - at > SLOW) return mine
    const gap = CUES[k][2] - read(n - 1, at)
    if (gap > 5 || gap < -3) return mine
    return lerp(read(n - 1, now), mine, smooth(0, clamp(abs(gap) * 1.1, 0.3, SLOW), now - at))
  }
  // where was it painted anew?
  for (let n = seen.length - 1; n >= 0; n--) {
    const [at, k] = seen[n],
      gap = n ? CUES[k][2] - read(n - 1, at) : k ? 99 : 0
    if (gap > 5 || gap < -3) {
      born = max(0, reach(tt, CUES[k][2]) - 6)
      break
    }
  }
  return { T: read(seen.length - 1, t), born }
}
/** Where the way is after s metres: o the place, x y z its own left, up and ahead, q the same as one turn [x, y, z, w]. The shader does the same sums (dragon.js). */
export function frame({ P, U, n }, s) {
  s = clamp(s, 1, n - 3)
  const i = Math.floor(s),
    f = s - i,
    p = (j, k) => P[j * 4 + k],
    z = unit([0, 1, 2].map((k) => lerp(p(i + 1, k) - p(i - 1, k), p(i + 2, k) - p(i, k), f))),
    x = unit(
      cross(
        [0, 1, 2].map((k) => lerp(U[i * 4 + k], U[i * 4 + 4 + k], f)),
        z
      )
    ),
    y = cross(z, x)
  return { o: [0, 1, 2].map((k) => lerp(p(i, k), p(i + 1, k), f)), x, y, z, flat: lerp(p(i, 3), p(i + 1, 3), f), q: turned(x, y, z) }
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1
    return [a[0] / l, a[1] / l, a[2] / l]
  }
/** The turn that lays x y z along these three directions. */
export function turned(x, y, z) {
  const t = x[0] + y[1] + z[2]
  let q
  if (t > 0) q = [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
  else if (x[0] > y[1] && x[0] > z[2]) q = [1 + x[0] - y[1] - z[2], y[0] + x[1], z[0] + x[2], y[2] - z[1]]
  else if (y[1] > z[2]) q = [y[0] + x[1], 1 + y[1] - x[0] - z[2], z[1] + y[2], z[0] - x[2]]
  else q = [z[0] + x[2], z[1] + y[2], 1 + z[2] - x[0] - y[1], x[1] - y[0]]
  const l = Math.hypot(...q)
  return q.map((v) => v / l)
}
