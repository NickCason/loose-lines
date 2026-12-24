import { hash2, smooth } from '../../core/math.js'
import { TUNE } from '../../car/physics.js'

/** An ink bomb falls out behind you. Where it lands there is a blot on the page, for good, and colour all round it; as long as it is wet, whoever drives through it has ink on the tyres and slides. */
export const odds = [1.3, 0.75]
const FLY = 0.6,
  R = 3.2,
  LONG = 1.35, // it splashes the way it was thrown
  WET = 14,
  STICKS = 0.86, // what is left of the speed: it is thick
  SLIP = 1.5

export function use(T, i, t) {
  const S = T.S,
    c = S.cars[i],
    way = T.way(i),
    s = Math.sin(way),
    k = Math.cos(way),
    far = -2.5 - 0.04 * c.speed, // thrown back as fast as the car goes forward: it comes down about where the car was
    x = c.x + s * far,
    z = c.z + k * far,
    y = S.ground.at(x, z, c.y + 1, -1, _g).flat
  T.sound('blot', c.x, c.y, c.z)
  const j = T.behind(i, 6, 70)
  T.tell(j, 'warn', { name: 'ink', by: i, secs: 1.2 })
  return {
    from: [c.x - s * 1.6, c.y + 1, c.z - k * 1.6],
    x,
    y,
    z,
    yaw: way,
    land: t + FLY,
    r: R,
    seed: (hash2(Math.round(x * 9), Math.round(z * 9)) * 997) | 0,
    end: t + FLY + WET
  }
}
/** Is x z in the blot? */
export function inside(n, x, z, more = 0) {
  const dx = x - n.x,
    dz = z - n.z,
    s = Math.sin(n.yaw),
    k = Math.cos(n.yaw),
    u = (dx * s + dz * k) / LONG,
    v = dx * k - dz * s
  return Math.hypot(u, v) < n.r + more
}
export function step(T, n, t, dt) {
  const S = T.S
  if (n.what === 'slip') return
  if (t >= n.land && t - dt < n.land) {
    T.sound('splat', n.x, n.y, n.z)
    S.splint.burst(n.x, n.y + 0.4, n.z, 26, 2.6, 0, 7, 0, t)
    S.page.soak(n.x, n.z, 15, 1, 1.4)
    if (T.person(n.by)) S._colour(n.x, n.z, 15)
  }
  if (t < n.land + 0.05) return
  for (let i = 0; i < S.cars.length; i++) {
    const c = S.cars[i]
    if (!c.grounded || c.speed < 7 || Math.abs(c.y - n.y) > 2.5 || !inside(n, c.x, c.z, 0.5)) continue
    if (T.inked(i) || T.riding(i) || T.flying(i) || T.rubbed(i)) continue
    if (i === n.by && t < n.land + 1.5) continue
    // the tail goes the way it is leaning already
    const side = Math.sign(c.beta || c.yr || hash2(n.seed, i) - 0.5) || 1
    T.note({ what: 'slip', name: 'ink', by: n.by, to: i, side, x: c.x, y: c.y, z: c.z, end: t + SLIP + 1.2 })
    c.yr += side * (1.5 + c.speed * 0.03)
    c.vx *= STICKS
    c.vz *= STICKS
    T.sound('splat', c.x, c.y, c.z)
    if (i !== n.by) {
      T.tell(i, 'hurt', { name: 'ink', by: n.by })
      T.pop(n.by, 'INKED', c.x, c.y + 2, c.z, 200, 0.5)
    }
    if (T.person(i)) T.seat(i).jolt = Math.max(T.seat(i).jolt || 0, 0.35)
    if (i !== n.by) T.remarks.hurt(n, i)
  }
}
/** How much ink car i has on its tyres now, 0 to 1. */
export function wet(T, i, t) {
  const n = T.inked(i)
  return n ? 1 - smooth(SLIP * 0.55, SLIP, t - n.t) : 0
}
/** Slippery: less grip, for as long as there is ink on the tyres. */
export function hands(T, n, i, o) {
  if (n.what !== 'slip' || n.to !== i) return
  if (!T.person(i)) o.throttle = Math.min(o.throttle, 0.55) // pencils know when to lift
}
/** Before anything else looks at the tyres: called for every car in every step. */
export function tyres(T, i, t) {
  const c = T.S.cars[i],
    own = (c.mu0 ??= c.T.mu ?? TUNE.mu)
  c.T.mu = own * (1 - 0.64 * wet(T, i, t))
}
const _g = {}
