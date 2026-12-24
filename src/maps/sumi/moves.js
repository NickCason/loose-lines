// How things move on Sumi Pass. Every pose is a pure function of the clock t and of s, the seconds since a car set it off (-1: nobody has).
// The same functions say how a thing is drawn at rest and where it is later, so drawing and motion cannot disagree.
import { clamp, lerp, smooth, TAU } from '../../core/math.js'

// ---- turning: quaternions [x, y, z, w]; the game turns by yaw, then pitch, then roll
const { sin, cos, max, min, abs, exp, PI } = Math,
  D = PI / 180
export const rx = (a) => [sin(a / 2), 0, 0, cos(a / 2)],
  ry = (a) => [0, sin(a / 2), 0, cos(a / 2)],
  rz = (a) => [0, 0, sin(a / 2), cos(a / 2)],
  inv = (a) => [-a[0], -a[1], -a[2], a[3]]
export const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
]
export const turn = (q, v) => {
  const x = 2 * (q[1] * v[2] - q[2] * v[1]),
    y = 2 * (q[2] * v[0] - q[0] * v[2]),
    z = 2 * (q[0] * v[1] - q[1] * v[0])
  return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x]
}
export const slerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    k = 1
  if (d < 0) {
    d = -d
    k = -1
  }
  let p = 1 - t,
    q = t
  if (d < 0.9995) {
    const w = Math.acos(d),
      n = sin(w)
    p = sin((1 - t) * w) / n
    q = sin(t * w) / n
  }
  const r = [0, 1, 2, 3].map((i) => a[i] * p + b[i] * q * k),
    l = Math.hypot(...r)
  return r.map((v) => v / l)
}
export const euler = ([x, y, z, w]) => ({
  yaw: Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)),
  pitch: Math.asin(clamp(2 * (w * x - y * z), -1, 1)),
  roll: Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
})
/** The turn that lays X along x and Y (as nearly as it can) along y. */
export const axes = (x, y) => {
  const n = (v) => {
      const l = Math.hypot(...v)
      return v.map((c) => c / l)
    },
    c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    X = n(x),
    Z = n(c(X, y)),
    Y = c(Z, X),
    t = X[0] + Y[1] + Z[2]
  if (t > 0) {
    const k = 0.5 / Math.sqrt(t + 1)
    return [(Y[2] - Z[1]) * k, (Z[0] - X[2]) * k, (X[1] - Y[0]) * k, 0.25 / k]
  }
  if (X[0] > Y[1] && X[0] > Z[2]) {
    const k = 2 * Math.sqrt(1 + X[0] - Y[1] - Z[2])
    return [0.25 * k, (Y[0] + X[1]) / k, (Z[0] + X[2]) / k, (Y[2] - Z[1]) / k]
  }
  if (Y[1] > Z[2]) {
    const k = 2 * Math.sqrt(1 + Y[1] - X[0] - Z[2])
    return [(Y[0] + X[1]) / k, 0.25 * k, (Z[1] + Y[2]) / k, (Z[0] - X[2]) / k]
  }
  const k = 2 * Math.sqrt(1 + Z[2] - X[0] - Y[1])
  return [(Z[0] + X[2]) / k, (Z[1] + Y[2]) / k, 0.25 * k, (X[1] - Y[0]) / k]
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
/** Fill o with the move that takes a part drawn at p.P, turned by p.q, to X turned by q. */
export const put = (o, p, { X, q }) => {
  const e = euler(mul(q, inv(p.q)))
  o.x = X[0] - p.P[0]
  o.y = X[1] - p.P[1]
  o.z = X[2] - p.P[2]
  o.yaw = e.yaw
  o.pitch = e.pitch
  o.roll = e.roll
}
/** o turns by a about the world axis n (one metre long). */
const about = (o, n, a) => {
  const k = sin(a / 2),
    e = euler([n[0] * k, n[1] * k, n[2] * k, cos(a / 2)])
  o.yaw = e.yaw
  o.pitch = e.pitch
  o.roll = e.roll
}
export const AWAY = -900 // where things wait that are not on stage
/** Integral of smooth(0, 1, x) */
const ismooth = (x) => (x <= 0 ? 0 : x >= 1 ? x - 0.5 : x * x * x - (x * x * x * x) / 2)

// ---- the great brush: a drop gathers, falls, and is a blot on the road
export const DROP = { every: 12, off: 3.2, hang: 8.4, let: 9.1, G: 13 }
const cycle = (t) => (((t + DROP.off) % DROP.every) + DROP.every) % DROP.every
export const landsAt = (H) => DROP.let + Math.sqrt((2 * (H - 1.5)) / DROP.G)
function drop(t, s, p, o) {
  const u = cycle(t),
    g = clamp(u / DROP.hang) ** 1.7
  if (u < DROP.hang) {
    o.y = 2.9 * (1 - g)
    o.x = 0.1 * sin(u * 2.3) * g
    o.roll = 0.05 * sin(u * 2.3 + 0.6) * g
  } else if (u < DROP.let) o.y = -1.5 * smooth(DROP.hang, DROP.let + 0.25, u) ** 1.4
  else {
    const f = u - DROP.let
    o.y = -1.5 * smooth(DROP.hang, DROP.let + 0.25, DROP.let) ** 1.4 - 0.5 * DROP.G * f * f
    if (o.y < -p.H) o.y = AWAY
  }
}
function blot(t, s, p, o) {
  const v = (cycle(t) - landsAt(p.H) + DROP.every) % DROP.every
  if (p.k === 'fly') {
    const a = p.a,
      k = p.v
    if (v > 1.25) {
      o.y = AWAY
      return
    }
    o.x = sin(a) * k * v
    o.z = cos(a) * k * v
    o.y = p.up * v - 6.5 * v * v
    o.yaw = v * 3
    if (o.y < -0.4) o.y = AWAY
    return
  }
  const w = v - p.late
  if (w < 0 || v > 7.6) {
    o.y = AWAY
    return
  }
  o.y = -0.42 * (1 - smooth(0, 0.07, w)) - 0.5 * smooth(5.2, 7.6, v) ** 1.5
  o.roll = 0.035 * smooth(5, 7.6, v)
  o.pitch = 0.02 * smooth(5, 7.6, v)
}

// ---- the crane. K metres to its unit; it is 24 units tall
export const K = 1.75,
  CRANE = ['body', 'n1', 'n2', 'n3', 'head', 'legs', 'iL', 'oL', 'iR', 'oR', 'plume'],
  WING = [8.8, 9.4],
  NECK = [4.3, 4, 3.6]
const FOLD = { L: axes([0.12, 0.5, -0.86], [-0.96, 0.24, 0.02]), R: axes([0.12, -0.5, 0.86], [0.96, 0.24, 0.02]) },
  STIR = 0.95,
  SLEEP = [82, 152, 226, 208],
  WAKE = [64, 86, 80, 6],
  FLY = [15, 5, 1, -4]
// (FOLD is half open already: before STIR the wings are drawn as part of the sleeping plumage)
/** Where part k of the crane is, standing at foot, looking along +Z: { X: its joint, q }. */
export function cranePose(k, t, s, foot) {
  const a = max(0, s),
    T = max(0, a - 2.1),
    d = 82 * (T - 1.05 * (1 - exp(-T / 1.05))),
    th = (TAU * (a - 1.9)) / 1.3,
    beat = smooth(1.6, 2, a) * (1 - smooth(5.6, 6.4, a)),
    glide = smooth(5.6, 6.5, a),
    slow = smooth(8.5, 9.5, a),
    nap = sin(t * 0.8)
  const q = mul(
      mul(ry(-0.335 * smooth(0.6, 4.4, T)), rx(-0.05 + 0.012 * nap - 0.32 * smooth(1.8, 2.9, a) * (1 - smooth(4, 6.6, a)))),
      rz(0.2 * smooth(0.6, 1.8, T) * (1 - smooth(3, 5.2, T)))
    ),
    C = [
      foot[0] - 0.335 * max(0, d - 14 * (1 - exp(-d / 14))),
      foot[1] + 15.6 * K + 0.1 * nap * (1 - beat) + 8 * smooth(0, 2.4, T) + max(0, d - 190) * 0.135 - 1.1 * beat * cos(th),
      foot[2] + 0.944 * d
    ]
  if (a > 15) C[1] = AWAY
  if (k === 'body') return { X: C, q }
  if (k === 'plume') return { X: C, q, away: a > STIR }
  if (k === 'legs') return { X: add(C, turn(q, [0, -2.6 * K, -0.6 * K])), q: mul(q, rx(82 * D * smooth(2.5, 4.3, a))) }
  const side = k[1] === 'L' ? 1 : -1
  if (k[1] === 'L' || k[1] === 'R') {
    const up = lerp(54 * cos(th) + 2, 9 + 2.5 * sin(t * 1.7) + 17 * slow * sin((TAU * a) / 2.7), glide),
      bend = lerp(sin(th) * (sin(th) > 0 ? 15 : 34), 6 - 12 * slow * cos((TAU * a) / 2.7), glide),
      e1 = smooth(STIR - 0.15, 1.85, a),
      e2 = smooth(STIR, 2.05, a),
      away = a <= STIR,
      qi = mul(q, slerp(FOLD[k[1]], rz(side * lerp(54, up, smooth(1.7, 2, a)) * D), e1)),
      J = add(C, turn(q, [side * 2.1 * K, 1.9 * K, 2.2 * K]))
    if (k[0] === 'i') return { X: J, q: qi, away }
    return {
      X: add(J, turn(qi, [side * WING[0] * K, 0.4 * K * (1 - e2), 0])),
      q: mul(qi, slerp(ry(side * 128 * D), rz(side * bend * D), e2)),
      away
    }
  }
  const w1 = smooth(0, 1.2, a),
    w2 = smooth(2.3, 4.2, a)
  let J = add(C, turn(q, [0, 1.7 * K, 4.5 * K]))
  for (let i = 0; i < 4; i++) {
    const al = lerp(lerp(SLEEP[i], WAKE[i], w1), FLY[i], w2) + (i > 1 ? 2.5 * sin(t * 0.8 + i) * (1 - w2) : 0),
      qi = mul(q, rx(-al * D))
    if (k === CRANE[i + 1]) return { X: J, q: qi }
    J = add(J, turn(qi, [0, 0, NECK[i] * K]))
  }
}
/** A white feather, seven metres long, comes down like a pendulum with nowhere to be. */
function feather(t, s, p, o) {
  const f = s - p.wait
  if (f < 0) {
    o.y = AWAY
    return
  }
  const T = p.fall,
    u = min(1, f / T),
    w = 2.1 * f,
    live = 1 - smooth(0.84, 1, u),
    e = euler(mul(rx(-1.3 * live), ry(0.95 * sin(w + 0.5) * live + 0.5 * (1 - live))))
  o.y = p.H * (1 - u) - 0.9 * abs(cos(w)) * live * (1 - u) + 1.8 * live
  o.x = 5 * sin(w) * live * (1 - 0.4 * u)
  o.z = 2 * sin(w * 0.5) * live
  o.yaw = e.yaw
  o.pitch = e.pitch
  o.roll = e.roll
}

// ---- the toad: asleep with one eye. The first time the field comes by, it leaps; after that it only looks
const LAP1 = 142
/** p: A and B = [x, y, z, yaw] before and after the leap, S = half its width, croak: how full its cheeks are, 0 to 1 */
export function toadPose(k, t, s, p) {
  const { A, B, S } = p,
    first = t - max(0, s) < LAP1,
    u = s < 0 ? (t < LAP1 ? 0 : 1) : first ? clamp((s - 0.35) / 1.25) : 1,
    air = u > 0 && u < 1 ? 1 : 0,
    br = 0.5 + 0.5 * sin(t * 1.5),
    turnBy = Math.atan2(sin(B[3] - A[3]), cos(B[3] - A[3])),
    land = s >= 0 && first ? smooth(1.55, 1.6, s) * exp(-max(0, s - 1.6) * 5) : 0,
    squat = s >= 0 && first ? smooth(0, 0.3, s) * (1 - smooth(0.33, 0.45, s)) : 0
  const q = mul(ry(A[3] + turnBy * smooth(0, 1, u)), rx(air ? -0.55 * (1 - 2 * u) : -0.12 * squat)),
    O = [lerp(A[0], B[0], u), lerp(A[1], B[1], u) + 38 * u * (1 - u) + (0.05 * br - 0.12 * squat - 0.1 * land) * S, lerp(A[2], B[2], u)]
  if (k === 'body') return { X: O, q }
  if (k === 'throat') {
    const f = br * br * (1 - air) + 0.9 * land + 1.5 * (p.croak || 0)
    return { X: add(O, turn(q, [0, (0.17 - 0.03 * f) * S, (0.52 + 0.17 * f) * S])), q }
  }
  if (k === 'lid') {
    const e = s < 0 ? 0 : smooth(0.04, 0.26, s) * (1 - smooth(3.6, 4.6, s))
    return { X: add(O, turn(q, [0.46 * S, 1.02 * S, 0.24 * S])), q: mul(q, rx(-1.75 * e)) }
  }
  return {
    X: add(O, turn(q, [0, 0.3 * S, -1.25 * S])),
    q: mul(q, rx(1.2 - 1.5 * smooth(0, 0.35, u) + 0.9 * smooth(0.7, 1, u))),
    away: !air
  } // the long legs, only seen in the leap
}
const toad = (t, s, p, o) => {
  const r = toadPose(p.k, t, s, p)
  put(o, p, r)
  if (r.away) o.y = AWAY
}

// ---- carp streamers: a chain of four pieces in a long lazy wave; when the wind drops they hang
/** p: M mouth, a = the way they fly, L length, f phase */
export const CARP = [0, 0.27, 0.54, 0.79, 1.02]
const carpAt = (u, t, p) => {
  const w = 1.3 * t + p.f,
    dr = 0.13 + 0.11 * sin(0.33 * t + p.f),
    side = 0.13 * p.L * u ** 1.15 * sin(w - 4.4 * u),
    up = -p.L * u * sin(dr) + 0.05 * p.L * u * sin(0.83 * w - 3.4 * u + 1),
    f = p.L * u * cos(dr)
  return [p.M[0] + sin(p.a) * f + cos(p.a) * side, p.M[1] + up, p.M[2] + cos(p.a) * f - sin(p.a) * side]
}
export function carpPose(i, t, p) {
  const X = carpAt(CARP[i], t, p),
    Y = carpAt(CARP[i + 1], t, p),
    dx = Y[0] - X[0],
    dy = Y[1] - X[1],
    dz = Y[2] - X[2]
  return { X, q: mul(ry(Math.atan2(dx, dz)), rx(-Math.atan2(dy, Math.hypot(dx, dz)))) }
}

// ---- small machines
const damped = (s, w, k) => (s < 0 ? 0 : sin(w * s) * exp(-k * s))
/** Two men on one drum: slow as a heart; set off, they race for five seconds. The run adds whole turns, so they end where they began. */
const drumPhase = (t, s) => {
  let e = 0
  if (s >= 0) {
    const n = 9,
      A = 0.15 + 4.2 + 0.75,
      c = min(s, 6)
    e = (TAU * n * (0.3 * ismooth(c / 0.3) - 1.5 * ismooth((c - 4.5) / 1.5))) / A
  }
  return 2.62 * t + e
}
const rowOut = (p, o, dist, y) => {
  o.x = p.dx * dist
  o.z = p.dz * dist
  o.y = y
}
/** A lying barrel rolls off the heap, drops to the road, bounces and rolls over to the other side. p: r radius, y0 height of the heap under it, d delay, D how far, dx dz the way it rolls, edge where the heap ends, g how much higher the ground is where it stops */
function barrel(t, s, p, o) {
  const f = s - p.d
  if (f <= 0) return
  const v = 7.2,
    dist = p.D * (1 - exp((-v * (f - 0.42 * (1 - exp(-f / 0.42)))) / p.D)),
    fall = max(0, dist - p.edge),
    tf = fall > 0 ? Math.sqrt((2 * fall) / 10) : 0
  let y = p.y0 - 0.5 * 24 * tf * tf
  if (y < 0) {
    const t0 = Math.sqrt((2 * p.y0) / 24),
      b = tf - t0
    y = b < 0.52 ? max(0, 3.1 * b - 6 * b * b) : 0
  }
  rowOut(p, o, dist, y - p.y0 + (p.g || 0) * smooth(0.78, 1, dist / p.D))
  const a = dist / p.r
  if (p.dz * p.dz > p.dx * p.dx) o.pitch = a * Math.sign(p.dz)
  else o.roll = -a * Math.sign(p.dx)
}

export const MOVES = {
  drop,
  blot,
  feather,
  toad,
  barrel,
  crane: (t, s, p, o) => {
    const r = cranePose(p.k, t, s, p.foot)
    put(o, p, r)
    if (r.away) o.y = AWAY
  },
  carp: (t, s, p, o) => put(o, p, carpPose(p.i, t, p)),
  // lanterns on a string: the wind of a passing car, then a slow way back to rest
  sway: (t, s, p, o) => {
    about(o, p.n, 0.05 * sin(1.1 * t + p.f) + (s >= 0 ? 0.95 * sin(4.1 * s) * exp(-0.75 * s) : 0))
  },
  bell: (t, s, p, o) => {
    about(o, p.n, 0.09 * damped(s - 0.09, 5.2, 0.5) * (s > 0.09 ? 1 : 0) + 0.006 * sin(t))
    if (s > 0.09) o.y = 0.04 * sin(s * 60) * exp(-s * 3)
  },
  // the log that strikes it: it is there almost at once (the sound does not wait), then swings itself out
  log: (t, s, p, o) => {
    const idle = 0.12 * sin(1.2 * t),
      f = s < 0 ? idle : s < 0.09 ? lerp(idle, 1, s / 0.09) : exp(-0.42 * (s - 0.09)) * cos(2.5 * (s - 0.09)),
      k = f * p.A
    o.x = p.dx * k
    o.z = p.dz * k
    o.y = 0.13 * f * f
  },
  drum: (t, s, p, o) => {
    const h = 0.5 + 0.5 * cos(drumPhase(t, s) + p.f)
    about(o, p.n, -0.35 + 1.62 * h ** 2.4)
  },
  mill: (t, s, p, o) => about(o, p.n, ((0.42 * t) % TAU) + 0.02 * sin(2.52 * t)),
  // bamboo that fills with water, tips, knocks on its stone and swings back. A car passing makes it knock at once
  tipper: (t, s, p, o) => {
    const f = (T) => {
      const u = ((T % 7) + 7) % 7
      return u < 5.2
        ? 0.05 * (u / 5.2) ** 2
        : u < 5.75
          ? lerp(0.05, 1, ((u - 5.2) / 0.55) ** 2)
          : u < 6
            ? 1
            : u < 6.35
              ? 1 - ((u - 6) / 0.35) ** 2
              : 0.16 * abs(cos((u - 6.35) * 9)) * exp(-(u - 6.35) * 7)
    }
    about(
      o,
      p.n,
      0.72 *
        (s < 0 ? f(t) : lerp(f(t - s), f(5.55 + min(s, 1.4)), smooth(0, 0.12, s)) * (1 - smooth(1.4, 1.7, s)) + f(t) * smooth(1.4, 1.7, s))
    )
  },
  kite: (t, s, p, o) => {
    o.pitch = 0.1 * sin(0.42 * t) + 0.03 * sin(1.3 * t)
    o.roll = 0.17 * sin(0.27 * t + 1) + 0.025 * sin(1.7 * t)
    if (p.tail) {
      o.roll += 0.02 * p.tail * sin(1.9 * t - p.tail * 1.3)
      o.pitch += 0.015 * p.tail * sin(1.5 * t - p.tail)
    }
  },
  bow: (t, s, p, o) => {
    const f = s - p.d
    about(o, p.n, f < 0 ? 0.02 * sin(t + p.d * 9) : 0.95 * smooth(0, 0.45, f) * (1 - smooth(1.5, 2.6, f)))
  },
  // a tree lets go of its blossom
  shower: (t, s, p, o) => {
    const f = s - p.d
    if (f < 0) {
      o.y = 0.05 * sin(t)
      return
    }
    const v = 1.05 + p.v
    if (f > 6.4) {
      o.y = AWAY
      return
    }
    o.y = -v * f - 0.5 * (1 - exp(-f * 2))
    const w = smooth(0, 0.8, f)
    o.x = p.dx * 3.4 * (1 - exp(-f * 1.4)) + 0.8 * sin(1.1 * f + p.f) * w
    o.z = p.dz * 3.4 * (1 - exp(-f * 1.4)) + 0.7 * cos(1.3 * f + p.f) * w
    o.y += 0.05 * sin(t) * (1 - w)
    o.yaw = p.spin * 0.5 * f
    o.roll = 0.12 * sin(1.7 * f + p.f) * w
  },
  // a hanging scroll falls open, strip by strip
  scroll: (t, s, p, o) => {
    const e = s < 0 ? 0 : 1 - (1 - clamp(s / p.T)) ** 2.4
    o.y = p.h * (p.i * (1 - e)) + (s > p.T ? 0.03 * damped(s - p.T, 14, 4) : 0)
    about(o, p.n, 0.012 * sin(1.3 * t))
  },
  // banks of mist drift over a valley and back; water slips down a fall for ever
  drift: (t, s, p, o) => {
    const a = (TAU * t) / p.T + p.f
    o.x = p.dx * sin(a)
    o.z = p.dz * sin(a)
    o.y = p.up * sin(a * 1.7 + 1)
  },
  water: (t, s, p, o) => {
    o.y = -((t * p.v + p.f) % p.D)
  },
  // piece i of a circle painted in one breath: gone when somebody comes, then the stroke runs round and leaves its pieces behind it
  stroke: (t, s, p, o) => {
    if (s < 0) return
    const f = p.n * p.a * (1 - (1 - clamp((s - p.wait) / p.T)) ** 1.7)
    if (f <= 0 || f < p.a * 0.02) {
      o.y = AWAY
      return
    }
    about(o, p.ax, -clamp((p.i + 1) * p.a - f, 0, p.i * p.a))
  }
}
