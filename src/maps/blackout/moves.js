// How everything in Blackout moves. Each is a pure function of the clock t and of since, the seconds since something set it off (-1: nothing has).
import { hash2 } from '../../core/math.js'
import { BOX } from './claw.js'
import { swims } from './fish.js'
import { GIANT, hat } from './giant.js'
import { drives, trams } from './traffic.js'

const hash = (n) => hash2(n, 77)
const S = Math.sin,
  PI = Math.PI
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x),
  ease = (a, b, x) => {
    const t = c01((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  mod = (x, m) => ((x % m) + m) % m

/** Turn by angle a about the level line (ux, uz), written as yaw, pitch and roll. */
function about(o, ux, uz, a) {
  const s = S(a / 2),
    q = S(a),
    p = q * ux
  o.pitch = Math.asin(p < -1 ? -1 : p > 1 ? 1 : p)
  o.yaw = Math.atan2(2 * ux * uz * s * s, 1 - 2 * ux * ux * s * s)
  o.roll = Math.atan2(q * uz, 1 - 2 * s * s)
}
/** The claw: every sixteen seconds it thinks, travels, drops, closes, lifts, travels, and lets go. Where it hangs (x z off the middle), how far down, how tight it holds, and is there something in it. */
const DIPS = [
  [-8, 9],
  [-7, -4],
  [-9, 14],
  [-8, -12],
  [-7, 4]
]
function claw(t) {
  const n = Math.floor(t / 16),
    u = mod(t, 16),
    a = DIPS[mod(n, 5)],
    go = ease(1.2, 4, u),
    back = ease(10, 12.6, u),
    k = go * (1 - back)
  return {
    x: a[0] * k + 2 * (1 - k),
    z: a[1] * k,
    y: -(BOX.glass - 24) * ease(4.2, 6.6, u) * (1 - ease(7.6, 10, u)) - 5 * ease(12.8, 13.6, u) * (1 - ease(14.4, 15.4, u)),
    grip: ease(6.7, 7.4, u) * (1 - ease(13.6, 13.9, u)),
    has: u > 7.2 && u < 13.7,
    fall: u >= 13.7 ? u - 13.7 : 0,
    sway: S(t * 2.1) * (0.02 + 0.05 * (ease(3, 4, u) * (1 - ease(4, 6, u)) + ease(12, 12.6, u) * (1 - ease(12.6, 14, u))))
  }
}

export const MOVES = {
  ...GIANT,
  trolley: (t, since, p, o) => {
    const c = claw(t)
    o.x = c.x
    o.z = c.z
  },
  claw: (t, since, p, o) => {
    const c = claw(t)
    o.x = c.x
    o.y = c.y
    o.z = c.z
    o.roll = c.sway
  },
  finger: (t, since, p, o) => {
    const c = claw(t),
      a = 0.34 * (1 - c.grip)
    o.x = c.x
    o.y = c.y
    o.z = c.z
    // opens outwards, about the line across its own direction
    o.pitch = -a * p.d[1]
    o.roll = a * p.d[0]
  },
  catch: (t, since, p, o) => {
    const c = claw(t)
    o.x = c.x
    o.y = c.y - 11 * c.fall * c.fall
    o.z = c.z
    o.roll = c.sway * 1.4 + c.fall * 1.5
    if (!c.has && !c.fall) o.y = -120
  },
  swim: swims,
  car: drives,
  tram: trams,
  /** noodles go up, wait, and go down again: too hot */
  lift: (t, since, p, o) => {
    const u = mod(t, 9)
    o.y = 9 * (ease(0.4, 3, u) - ease(5.5, 8.4, u)) - 3 + 0.4 * S(t * 2.3)
    o.yaw = 0.02 * S(t * 0.7)
  },
  /** a sign on two cables, then on one: falls round the other end, swings, and hangs there */
  snap: (t, since, p, o) => {
    if (since < 0.15) return
    const u = since - 0.15,
      a = 1.32,
      // free fall as far as it hangs, then a pendulum with friction
      k = u < 0.8 ? a * (u / 0.8) ** 2 : a + 0.62 * Math.exp(-(u - 0.8) * 0.45) * S((u - 0.8) * 2.5)
    o.roll = -k
    o.y = -0.4 * ease(0.8, 1, u)
  },
  /** the water tower leans, thinks about it, and goes; much later somebody has put it up again */
  topple: (t, since, p, o) => {
    if (since < 0) return
    const u = Math.max(0, since - 0.35),
      a =
        Math.min(1.43, 0.05 * ease(0, 0.35, since) + 0.95 * u * u) -
        (u > 1.2 ? 0.05 * Math.abs(S((u - 1.2) * 9)) * Math.exp(-(u - 1.2) * 4) : 0),
      k = a * (1 - ease(52, 60, since))
    about(o, p.u[0], p.u[1], k)
  },
  wave: (t, since, p, o) => {
    const u = since - 1.5 - p.i * 0.06
    if (since < 0 || u < 0 || u > 2.6) {
      o.y = -30
      return
    }
    const e = 1 - (1 - c01(u / 2.6)) ** 2
    o.x = p.q[0] * 21 * e
    o.z = p.q[1] * 21 * e
    o.y = 0.9 * S(c01(u / 0.5) * PI * 0.5) - 2.6 * ease(1.1, 2.6, u)
  },
  /** a bang: kept forty metres under the street until somebody hits the pole */
  spark: (t, since, p, o, M) => {
    const k = M?.calm ? 1 : Math.floor(t * 24) // it stands still for whoever has switched the shaking off
    if (since < 0 || since > 0.75 || hash(k) < 0.25) o.y = -p.up
    o.yaw = hash(k + 5) * 6
    o.pitch = hash(k + 9) * 2
  },
  /** lightning between two coils: there for an instant, every now and then */
  bolt: (t, since, p, o) => {
    const k = Math.floor(t * 9 + p.i * 0.37),
      on = hash(k * 7 + p.i * 131) < 0.24
    if (!on) o.y = -60
    o.x = (hash(k + p.i) - 0.5) * 0.5
    o.z = (hash(k + p.i + 40) - 0.5) * 0.5
  },
  /** boats go up the canal, turn somewhere out of sight, and come back */
  boat: (t, since, p, o) => {
    const u = mod(t * p.v * p.way + p.x + 70, 230) - 70
    o.x = u - p.x
    o.y = 0.07 * S(t * 1.3 + p.i)
    o.roll = 0.03 * S(t * 1.1 + p.i * 2)
  },
  spin: (t, since, p, o) => {
    o.yaw = t * p.w
  },
  /** the lamp over the soup: a pendulum 56 m long, in no hurry. On the last lap somebody wears it */
  lamp: (t, since, p, o, m) => {
    o.roll = 0.15 * S(t * 0.62)
    o.pitch = 0.075 * S(t * 0.62 + 1.1)
    hat(t, m, o)
  },
  hatlight: (t, since, p, o, m) => {
    o.roll = 0.15 * S(t * 0.62)
    o.pitch = 0.075 * S(t * 0.62 + 1.1)
    // three tries, and it is on
    const k = hat(t, m, o)
    if (k < 0.97 || hash(Math.floor(t * 9)) < 0.12) o.y -= 400
  }
}
