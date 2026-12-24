import { clamp, damp, lerp, smooth, wrapPi } from '../../core/math.js'

/**
 * A ruler comes down along the way you are going, and for three seconds you are the pen that is drawn along it: enormously fast, dead straight, through anything that can break.
 * Before it comes down it looks along every line that is near enough to your own and takes the longest that ends on the road again. It never ends in the water, in a cliff or in something that cannot break, and it never cuts a corner to another part of the sheet.
 */
export const odds = [0.6, 1.2]
export const SLAP = 0.2 // seconds until it lies there
/** Only where there are straights enough: whoever gets one should not have to wait half a lap. */
export const fits = (T) => T.wits.share(SHORT) > 0.3
const FAST = 72,
  SECS = 3,
  LONG = FAST * SECS,
  STEP = 2.5,
  SHORT = 56, // shorter than this is not worth it
  BRAKE = 42

/** How far one can draw from x z in direction yaw: the last place on the road, and more or less along it, before something is in the way. [metres, how far off the way of the road that is in radians] */
export function measure(S, sight, c, yaw, most = LONG) {
  const G = S.ground,
    s = Math.sin(yaw),
    k = Math.cos(yaw),
    L = S.L,
    D = S.data
  let y = c.y,
    h = -1,
    s0 = null,
    good = 0,
    slant = 0
  for (let d = STEP; d <= most; d += STEP) {
    const x = c.x + s * d,
      z = c.z + k * d
    if (x < D.x0 + 10 || z < D.z0 + 10 || x > D.x0 + D.nx * 64 - 10 || z > D.z0 + D.nz * 64 - 10) break
    const g = G.at(x, z, y + 1, h, _g)
    h = g.i
    if (g.surf === 'water' || g.edge > 30 || g.flat - y > 1.5 || g.flat - y < -1.6) break
    y = g.flat
    s0 ??= g.s
    let on = g.s - s0
    on -= L * Math.round(on / L)
    if (on < -8 || on > d * 1.35 + 14) break
    if (sight.around(x, z, 1.5, y + 0.15, y + 1.2, (i) => sight.hard(i))) break
    const off = Math.abs(wrapPi(g.yaw - yaw))
    if (g.on && Math.abs(g.d) < g.w / 2 - 1.2 && off < 0.42) {
      good = d
      slant = off
    }
  }
  return [good, slant]
}
export function use(T, i, t) {
  const S = T.S,
    c = S.cars[i],
    way = T.way(i)
  let len = 0,
    slant = 0,
    best = -1e9,
    yaw = way
  for (const from of [way, c.c.yaw])
    for (let k = -8; k <= 8; k++) {
      const a = from + k * 0.026,
        off = Math.abs(wrapPi(a - way))
      if (off > 0.6) continue
      const [l, q] = measure(S, T.sight, c, a),
        w = l - off * 170 - q * 60
      if (l >= SHORT && w > best) {
        best = w
        len = l
        slant = q
        yaw = a
      }
    }
  if (!len) return null
  // how fast it may let go: at an angle to the road, or just before a bend, slower
  const end = S.road.nearest(c.x + Math.sin(yaw) * len, c.z + Math.cos(yaw) * len, -1, {}).s
  T.sound('slap', c.x, c.y, c.z)
  return {
    x: c.x,
    y: c.y,
    z: c.z,
    yaw: wrapPi(yaw),
    len,
    lies: t + SLAP,
    out: Math.min(clamp(c.speed + 4, 34, 52), lerp(54, 20, smooth(0.06, 0.4, slant)), T.sensible(end)),
    off: 0,
    end: t + SLAP + SECS + 1.5
  }
}
/** Metres along the ruler, and metres to the left of its edge. */
export const along = (n, c) => (c.x - n.x) * Math.sin(n.yaw) + (c.z - n.z) * Math.cos(n.yaw)
export function hands(T, n, i, o) {
  if (n.by !== i || n.off) return
  o.steer = 0
  o.throttle = 1
  o.brake = 0
  o.hand = false
}
export function push(T, n, i, t, dt) {
  if (n.by !== i || n.off) return
  const S = T.S,
    c = S.cars[i],
    s = Math.sin(n.yaw),
    k = Math.cos(n.yaw),
    u = along(n, c),
    w = (c.x - n.x) * k - (c.z - n.z) * s,
    age = t - n.t - SLAP,
    v = c.vx * s + c.vz * k,
    left = n.len - u
  if (left < 0.6 || age > SECS || Math.abs(w) > 6 || (age > 0.5 && v < FAST * 0.4)) {
    T.set(n, 'off', t)
    T.set(n, 'far', Math.max(0, u))
    return
  }
  const pull = damp(16, dt) * smooth(-SLAP, 0.05, age),
    most = Math.sqrt(n.out * n.out + 2 * BRAKE * Math.max(0, Math.min(left, (SECS - age) * 60) - 1)),
    go = age < 0 ? v : Math.min(most, v + (FAST - v) * damp(7, dt))
  c.x -= k * w * pull
  c.z += s * w * pull
  c.vx = s * go
  c.vz = k * go
  c.yaw = wrapPi(c.yaw + wrapPi(n.yaw - c.yaw) * pull)
  c.yr *= 1 - pull
  c.beta = wrapPi(c.yaw - n.yaw)
  c.hv = Math.min(c.hv || 0, 1)
  // a pen along a ruler leaves a line
  if (age > 0) S.marks.put(90 + i, c.x, S._gy(c.x, c.z, c), c.z, n.yaw, 0.42, 1, t, T.person(i) ? 0 : 1)
}
/** Whoever is in the way of a ruler is pushed aside by its edge, not run over. */
export function apart(T, n, i, j, t) {
  if (n.off || t < n.t + SLAP || (n.by !== i && n.by !== j)) return false
  const S = T.S,
    k = n.by === i ? j : i,
    a = S.cars[n.by],
    b = S.cars[k]
  if (Math.abs(a.y - b.y) < 1.6 && Math.hypot(a.x - b.x, a.z - b.z) < 4.6 && !T.flying(k) && !T.rubbed(k)) {
    const w = (b.x - n.x) * Math.cos(n.yaw) - (b.z - n.z) * Math.sin(n.yaw),
      side = w < 0 ? -1 : 1,
      v = b.vx * Math.cos(n.yaw) - b.vz * Math.sin(n.yaw)
    if (v * side < 5) {
      const add = lerp(0, 5 - v * side, 0.3) * side
      b.vx += Math.cos(n.yaw) * add
      b.vz -= Math.sin(n.yaw) * add
      b.yr += side * 0.05
      b.jolt = Math.max(b.jolt, 0.4)
    }
  }
  return true
}
const _g = {}
