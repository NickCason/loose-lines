import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'
import { fold } from './wings.js'

/** The car folds itself into a paper plane and flies. How it flies is Car.glide in src/car/physics.js; how it folds is ./wings.js. */
export const odds = [0.5, 1.3]
const SECONDS = 4.6,
  WIND = 39,
  DOT = 0.07 // seconds between two points of the dashed line it leaves in the air

/** Not in a house. Where walls stand over the road again and again it would climb over them and not find a place to come down. */
export function fits({ S }) {
  let under = 0
  for (let s = 0; s < S.L; s += 4) {
    const p = S.road.at(s, 0, _p)
    if (S.ground.roof(p.x, p.z) > p.y + 0.8) under += 4
  }
  return under < S.L * 0.02
}
export function use(T, i, t) {
  const S = T.S,
    c = S.cars[i]
  if (c.wings) return null
  c.glide(SECONDS)
  T.sound('fold', c.x, c.y, c.z)
  if (T.person(i) && T.people === 1 && S.slowWait <= 0) {
    // the folding is worth a look
    S.slowT = 0.55
    S.slowWait = 5
  }
  return { trail: [], end: t + 30 }
}
export function step(T, n, t) {
  const c = T.S.cars[n.by]
  if (n.down) return
  const last = n.trail[n.trail.length - 1]
  if (!last || t - last[0] >= DOT) n.trail.push([t, c.x, c.y + c.heave + 0.35, c.z])
  if (!n.open && t - n.t > 0.6 && (c.fold < 0.97 || !c.wings)) {
    T.set(n, 'open', t)
    T.sound('unfold', c.x, c.y, c.z)
  }
  if (c.wings) return
  if (!n.open) T.set(n, 'open', t)
  T.set(n, 'down', t)
  T.set(n, 'end', t + 1)
}
/** There is a wind in the drawing, and it blows the way one wants to go. */
export function push(T, n, i, t, dt) {
  const c = T.S.cars[i]
  if (n.by !== i || c.wings < 0.9) return
  const v = Math.hypot(c.vx, c.vz),
    k = 1 + (clamp((WIND - v) * 0.9, 0, 11) * dt) / Math.max(v, 4)
  c.vx *= k
  c.vz *= k
}
/** 0 a car, 1 a plane. */
export const aloft = (n, t) => smooth(0, 0.8, fold(n, t) ?? 0)
/** A pencil that flies looks farther ahead than one that drives: straight over the houses. Nearer again when it is about to come down, or it would land beside the road. */
export function hands(T, n, i, o) {
  if (n.by !== i || T.person(i) || n.down) return
  const S = T.S,
    c = S.cars[i],
    p = S.road.at(c.s + lerp(32, 78, smooth(0.4, 2, c.wings)), 0, _p)
  o.steer = clamp(wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - T.way(i)) * 3, -1, 1)
  o.hand = false
  o.brake = 0
}
export const apart = (T, n, i, j) => !n.down && (n.by === i || n.by === j)
const _p = {}
