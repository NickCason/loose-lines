// Small tools for things that move: easing, bouncing, falling over, and turning about any axis (quaternions [x, y, z, w], handed on as the yaw, pitch and roll that src/race/movers.js wants).
const S = Math.sin,
  C = Math.cos
export const TAU = Math.PI * 2,
  /** Far below the paper: the place for things that are not wanted at the moment. */
  GONE = -400
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, k) => a + (b - a) * k
export const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const frac = (x) => x - Math.floor(x)
/** The turn of a radians about the axis x y z (one metre long). */
export const ax = (x, y, z, a) => {
  const s = S(a / 2)
  return [x * s, y * s, z * s, C(a / 2)]
}
/** First b, then a. */
export const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
]
/** Write turn q into o as yaw, pitch and roll. */
export const set = (o, q) => {
  const [x, y, z, w] = q
  o.pitch = Math.asin(clamp(2 * (w * x - y * z), -1, 1))
  o.yaw = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
  o.roll = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
  return o
}
export const about = (o, v, a) => set(o, ax(v[0], v[1], v[2], a))
/** Arrow v after turn q. */
export const spun = (q, v) => {
  const [x, y, z, w] = q,
    tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
}
/** Yaw, then pitch, then roll, the way everything in the kit is turned. */
export const turned = (yaw, pitch, roll) => {
  const a = S(yaw / 2),
    b = C(yaw / 2),
    c = S(pitch / 2),
    d = C(pitch / 2),
    e = S(roll / 2),
    f = C(roll / 2)
  return [b * c * f + a * d * e, a * d * f - b * c * e, b * d * e - a * c * f, b * d * f + a * c * e]
}
/** The turn whose own x, y and z axes come to lie along these three. */
export const framed = (x, y, z) => {
  const t = x[0] + y[1] + z[2]
  let q
  if (t > 0) q = [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
  else if (x[0] > y[1] && x[0] > z[2]) q = [1 + x[0] - y[1] - z[2], y[0] + x[1], z[0] + x[2], y[2] - z[1]]
  else if (y[1] > z[2]) q = [y[0] + x[1], 1 + y[1] - x[0] - z[2], z[1] + y[2], z[0] - x[2]]
  else q = [z[0] + x[2], z[1] + y[2], 1 + z[2] - x[0] - y[1], x[1] - y[0]]
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  return q.map((v) => v / l)
}
/** Up with speed v, down again, and up a little less, five times. */
export const bounce = (s, v, g = 13, k = 0.45) => {
  let y = 0
  for (let n = 0, t = s, u = v; n < 5 && t >= 0; n++) {
    const T = (2 * u) / g
    if (t < T) {
      y = u * t - (g * t * t) / 2
      break
    }
    t -= T
    u *= k
  }
  return y
}
/** Falling over: slow, then fast, and a little shiver on the ground. */
export const topple = (s, a, T = 0.55) =>
  s <= 0 ? 0 : s < T ? a * (s / T) ** 2 : a - 0.16 * Math.abs(S((s - T) * 9)) * Math.exp(-(s - T) * 5)
