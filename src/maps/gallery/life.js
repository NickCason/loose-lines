// How things move in the museum. All of it is worked out from the clock t and from `since`, the seconds since something set it off (-1: nothing has). What the hall knows about the player it writes into p.
import { clamp, smooth, TAU } from '../../core/math.js'
import { SKY } from './plan.js'

/** Lean by an angle toward a compass direction, however the thing was put down: writes yaw, pitch and roll. */
export function lean(o, toward, angle) {
  // a turn about the horizontal axis u, as a matrix, and from that the three angles the movers want (first roll, then pitch, then yaw)
  const ux = Math.cos(toward),
    uz = -Math.sin(toward),
    c = Math.cos(angle),
    s = Math.sin(angle),
    k = 1 - c
  o.pitch = Math.asin(clamp(ux * s, -1, 1))
  o.yaw = Math.atan2(ux * uz * k, uz * uz * k + c)
  o.roll = Math.atan2(uz * s, c)
}
const away = (o) => {
  o.y = -80
}

/** The guard: seconds after he was woken. p.woke is when that was, or -1. */
export const WAKE = { up: 0.35, speak: 1.1, sorry: 3.4, tidy: 4.6, tidied: 7.2, sit: 8.4 }
const up = (t, { woke }) => (woke >= 0 && t >= woke ? t - woke : -1)

export const MOVES = {
  /** A cloth hangs, or is gone. p.fall: when somebody pulled it off. */
  cloth(t, since, p, o) {
    const k = p.fall ? t - p.fall : -1
    if (p.off || k > 1.5) return away(o)
    if (k < 0) return
    o.y = -11 * smooth(0.12, 1.5, k) ** 1.6
    o.x = p.s * 1.6 * smooth(0, 1.1, k)
    o.z = p.c * 1.6 * smooth(0, 1.1, k)
    lean(o, p.yaw, 0.5 * smooth(0.1, 1.2, k))
  },
  fridgeDoor(t, since, p, o) {
    if (p.off) away(o)
  },
  caseNib(t, since, p, o) {
    if (!p.on) return away(o)
    o.y = 0.03 * Math.sin(t * 1.7 + p.i)
    o.yaw = 0.16 * Math.sin(t * 0.9 + p.i * 1.3)
  },
  /** One stone falls against the next. After a while they think better of it and get up again. */
  domino(t, since, p, o) {
    if (since < 0) return
    const k = Math.max(0, since - p.i * 0.115),
      down = p.last ? 1.5 : 1.02,
      fall = Math.min(1, (k / 0.62) ** 2.2),
      bounce = k > 0.62 ? Math.exp(-(k - 0.62) * 7) * Math.abs(Math.sin((k - 0.62) * 16)) * 0.07 : 0,
      up = smooth(19 - p.i * 0.18, 20.4 - p.i * 0.18, since)
    lean(o, p.a, (down * fall - bounce) * (1 - up))
  },
  pendulum(t, since, p, o) {
    lean(o, t * 0.021, 0.338 * Math.cos((t * TAU) / 6.4))
  },
  mobile(t, since, p, o) {
    o.yaw = p.a + t * p.v + 0.35 * Math.sin(t * 0.53 + p.a)
  },
  cards(t, since, p, o) {
    o.yaw = p.a + (since < 0 ? 0 : Math.PI * 3 * (1 - Math.exp(-since * 1.1)))
  },
  /** It turns to look at you, a little too slowly. */
  helmet(t, since, p, o) {
    if (since >= 0) o.yaw = p.s * 1.05 * smooth(0, 0.7, since) * (1 - smooth(2.8, 3.8, since)) + 0.03 * Math.sin(t * 9)
  },
  /** Paper on two pins, when something goes past. */
  flutter(t, since, p, o) {
    const wind =
      0.04 * Math.abs(Math.sin(t * 0.9 + p.a)) + (since < 0 ? 0 : 0.95 * Math.exp(-since * 1.5) * Math.abs(Math.sin(since * 6.5 + 0.35)))
    lean(o, p.s > 0 ? Math.PI / 2 : -Math.PI / 2, wind)
  },
  polisher(t, since, p, o) {
    const [x, z, a] = polishing(t)
    o.x = x
    o.z = z
    o.yaw = a + 0.12 * Math.sin(t * 7)
  },
  asleep(t, _, p, o) {
    const since = up(t, p)
    if (since >= WAKE.up && since < WAKE.sit) return away(o)
    const breath = Math.sin(t * 1.25),
      start = since >= 0 && since < WAKE.up ? Math.sin((since / WAKE.up) * Math.PI) * 0.25 : 0,
      stir = p.stir > 0 ? Math.exp(-(t - p.stir) * 2.4) * Math.sin((t - p.stir) * 17) * 0.12 : 0
    o.y = p.nod * 0.035 * breath + start
    if (p.nod) lean(o, p.yaw, 0.14 + 0.07 * breath - start + stir)
  },
  awake(t, _, p, o) {
    const since = up(t, p)
    if (since < WAKE.up || since >= WAKE.sit) return away(o)
    const k = since - WAKE.up
    o.y = 0.4 * Math.exp(-k * 9) * Math.cos(k * 22)
    // he shakes his head, slowly, for longer than is comfortable
    if (p.shake)
      o.yaw =
        0.55 *
        Math.sin((since - WAKE.speak) * 3.4) *
        smooth(WAKE.speak, WAKE.speak + 0.3, since) *
        (1 - smooth(WAKE.sorry + 0.6, WAKE.tidy, since))
  },
  snore(t, _, p, o) {
    const T = 3.9,
      k = ((t + p.i * 1.3) % T) / T
    if (up(t, p) >= 0 || (p.stir > 0 && t - p.stir < 2.6)) return away(o)
    o.y = k * 2.6
    o.x = Math.sin(k * 5 + p.i) * 0.35 + k * 0.5
    o.z = k * 0.4
    o.yaw = Math.sin(k * 7) * 0.4
    if (k < 0.04 || k > 0.96) away(o)
  },
  /** The arm swings from the hole in the roof, and slides in and out of it, so that the point of the pencil is at p.x p.z, p.lift above the floor. */
  hand(t, since, p, o) {
    const dx = p.x - SKY.x,
      dy = (p.lift || 0) - SKY.y,
      dz = p.z - SKY.z,
      L = Math.hypot(dx, dy, dz)
    o.roll = Math.asin(clamp(dx / L, -1, 1))
    o.pitch = Math.atan2(-dz / L, -dy / L)
    o.x = (dx / L) * (L - SKY.y)
    o.y = (dy / L) * (L - SKY.y)
    o.z = (dz / L) * (L - SKY.y)
  }
}
/** Where the machine that polishes the floor is at time t: x, z, and which way it goes. */
export function polishing(t) {
  const w = t * 0.16,
    at = (w) => [16.5 * Math.sin(w), 7 + 6.5 * Math.cos(w * 2 + 0.5)],
    [x, z] = at(w),
    [u, v] = at(w + 0.02)
  return [x, z, Math.atan2(u - x, v - z)]
}
/** The brass ball: x and z from the middle of its ring. */
export function ball(t) {
  const r = 16 * Math.sin(0.338 * Math.cos((t * TAU) / 6.4)),
    a = t * 0.021
  return [Math.sin(a) * r, Math.cos(a) * r]
}
