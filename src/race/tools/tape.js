import { clamp, wrapPi } from '../../core/math.js'

/**
 * Tape: one end on your nose, the other on the car ahead. It stretches, and it slings you past. With nobody ahead it sticks to the page, further on, and pulls just as well.
 * It never pulls sideways off the road: it aims beside the other car, on the side with more room. A slide tears it: that is how one gets rid of it when somebody sticks it to you.
 */
export const odds = [0.8, 1.2]
const FAR = 60,
  FLY = 0.24,
  WARN = 0.9, // stuck to the player it takes so long before it pulls
  PULL = 1.7,
  STRONG = 36,
  MORE = 17, // faster than the one ahead, when it lets go
  TOP = 64,
  HOLDS = 26

export function use(T, i, t) {
  const S = T.S,
    c = S.cars[i],
    to = T.ahead(i, 7, FAR, (j) => !T.rubbed(j) && !T.flying(j) && !T.riding(j)),
    stick = t + FLY,
    from = T.person(to) ? stick + WARN : stick
  if (to < 0) {
    const far = clamp(34 + c.speed * 0.7, 40, 64),
      p = S.road.at(c.s + far, clamp(c.d * 0.4, -3, 3), {})
    T.sound('tape', c.x, c.y, c.z)
    return { to: -1, x: p.x, y: p.y, z: p.z, s: c.s + far, stick, from, off: 0, torn: 0, end: from + PULL + 1.6 }
  }
  T.tell(to, 'warn', { name: 'tape', by: i, secs: FLY + WARN })
  T.sound('tape', c.x, c.y, c.z)
  const o = S.cars[to],
    // the side with more road, unless we are on the other one already
    side = Math.abs(c.d - o.d) > 1.6 ? Math.sign(c.d - o.d) : o.d > 0 ? -1 : 1
  return { to, side, stick, from, off: 0, torn: 0, end: from + PULL + 1.6 }
}
const finish = (T, n, t, torn) => {
  const c = T.S.cars[n.by]
  if (torn) T.set(n, 'torn', t)
  T.set(n, 'off', t)
  T.sound('snap', c.x, c.y, c.z)
}
export function step(T, n, t, dt) {
  if (n.off) return
  const S = T.S,
    c = S.cars[n.by],
    o = n.to < 0 ? null : S.cars[n.to]
  if (t > n.from + PULL || T.rubbed(n.by) || T.flying(n.by)) return finish(T, n, t)
  if (!o) {
    const left = n.s - c.s - S.L * Math.round((n.s - c.s) / S.L)
    if (left < 3) finish(T, n, t)
    return
  }
  // a slide tears it off, but only once it has had a moment to stick
  if (t > n.stick + 0.1 && o.slide && o.grounded && Math.abs(o.beta) > (T.person(n.to) ? 0.33 : 0.7) && t < n.from + 0.35) {
    finish(T, n, t, true)
    T.pop(n.to, 'TORN', o.x, o.y + 2, o.z, 150, 0.5)
    return
  }
  const gap = T.gap(n.by, n.to)
  if (t > n.from && (gap > S.L / 2 || gap < 1.5)) {
    finish(T, n, t)
    T.pop(n.by, 'SLUNG PAST', o.x, o.y + 2, o.z, 200, 0.5)
    T.tell(n.to, 'hurt', { name: 'tape', by: n.by })
    T.remarks.hurt(n, n.to)
    return
  }
  if (gap > FAR * 1.6 && gap < S.L / 2) return finish(T, n, t, true)
  if (t > n.from) {
    // it drags at the one ahead
    o.vx *= 1 - 0.09 * dt
    o.vz *= 1 - 0.09 * dt
  }
}
export function push(T, n, i, t, dt) {
  if (n.by !== i || t < n.from) return
  const S = T.S,
    c = S.cars[i],
    v = Math.hypot(c.vx, c.vz)
  if (!c.grounded || v < 2) return
  if (n.off) {
    // it does not sling anybody into a wall: the last of it holds back whoever comes into a bend too fast
    if (t > n.off + 0.8 || n.torn || v < T.sensible(c.s) * 1.12) return
    c.vx *= 1 - (HOLDS * dt) / v
    c.vz *= 1 - (HOLDS * dt) / v
    return
  }
  const o = n.to < 0 ? null : S.cars[n.to],
    want = Math.min(TOP, Math.max((o ? o.speed : 38) + MORE, v))
  // toward a place on the road ahead, beside whoever is there
  const look = clamp(v * 0.55, 12, 26),
    d = o ? clamp(o.d + n.side * 2.9, -o.roadW / 2 + 1.6, o.roadW / 2 - 1.6) : clamp(c.d, -4, 4),
    p = S.road.at(c.s + look, d, _p),
    way = Math.atan2(c.vx, c.vz),
    turn = clamp(wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - way), -1.3 * dt, 1.3 * dt),
    go = Math.min(want, v + STRONG * dt)
  c.vx = Math.sin(way + turn) * go
  c.vz = Math.cos(way + turn) * go
  c.yaw = wrapPi(c.yaw + turn)
}
export const apart = (T, n, i, j, t) =>
  n.to >= 0 && !n.torn && t > n.from && t < (n.off || 1e9) + 0.5 && ((n.by === i && n.to === j) || (n.by === j && n.to === i))
const _p = {}
