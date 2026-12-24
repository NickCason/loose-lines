// How things move on the Quiet Planet. Every pose is a pure function of the clock t and of s, the seconds since something set it off (-1: nothing has).
import { OVERHEAD } from '../../ink/clear.js'
import { lerp, smooth } from '../../core/math.js'
import { cityAt, footfalls } from './city.js'
import { height, SUN } from './land.js'
import { FLIGHTS, TRAIL } from './life.js'
import { road } from './road.js'
import { act } from './whale.js'

const { asin, atan2, exp, hypot, max, min, sin } = Math,
  Q = {}
/** A round shadow for something r wide that hangs over x z, y metres up. Which: 0 to 7. */
const shade = (which, x, y, z, r) => {
  const k = y / SUN[1]
  OVERHEAD.value[which].set(x - SUN[0] * k, z - SUN[2] * k, r, 0)
}
/** o turns by a about the level axis (ux, uz). */
const about = (o, ux, uz, a) => {
  const h = sin(a / 2),
    S = sin(a)
  o.pitch = asin(max(-1, min(1, S * ux)))
  o.yaw = atan2(2 * ux * uz * h * h, 1 - 2 * ux * ux * h * h)
  o.roll = atan2(S * uz, 1 - 2 * h * h)
}
const land = (x, z) => height(x, z, road.nearest(x, z, -1, {}))
/** Lay a thing that was drawn along +Z from p.at so that it goes from a toward b. */
const along = (o, at, a, b) => {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2]
  o.x = a[0] - at[0]
  o.y = a[1] - at[1]
  o.z = a[2] - at[2]
  o.yaw = atan2(x, z)
  o.pitch = -atan2(y, hypot(x, z))
}
// the city is asked for by thirteen movers at the same moment: work it out once
let now = -1,
  town = null
const cityNow = (t) => (t === now ? town : ((now = t), (town = cityAt(t))))

const MOVES = {
  /** Not a movement but a count, for its beat: see src/race/movers.js. */
  footfalls: (t, s, p) => footfalls(t, p.k),
  city: (t, s, p, o) => {
    const c = cityNow(t)
    o.x = c.x - p.x
    o.y = c.y - p.y
    o.z = c.z - p.z
    o.yaw = c.yaw - p.yaw
    o.roll = 0.012 * sin(t * 0.9)
    shade(0, c.x, c.y, c.z, 16)
  },
  leg: (t, s, p, o) => {
    const l = cityNow(t).legs[p.k]
    p.low ? along(o, p.at, l.knee, l.foot) : along(o, p.at, l.hip, l.knee)
  },
  // one of a flight: they hold their places, and lean into the bend
  glide: (t, s, p, o) => {
    const { way, v } = FLIGHTS[p.f],
      a = way.at(t * v - p.back, p.side, Q),
      lift = 2.2 * sin(t * 0.31 + p.back * 0.2) + p.up
    o.x = a.x - p.x
    o.y = a.y + lift - p.y
    o.z = a.z - p.z
    o.yaw = a.yaw
    o.roll = -max(-0.5, min(0.5, a.k * 26))
    o.pitch = -0.7 * a.pitch
    if (p.which < 8) shade(p.which, a.x, a.y + lift - 4, a.z, 2.6)
  },
  // a beast of the caravan goes its way; the graphics card moves its legs
  beast: (t, s, p, o) => {
    const a = TRAIL.at(t * 1.35 + p.off + 200, 0, Q),
      y = land(a.x, a.z)
    o.x = a.x - p.x
    o.y = y - p.y + 0.06 * sin(t * 4.6 + p.off)
    o.z = a.z - p.z
    o.yaw = a.yaw
    o.roll = 0.025 * sin(t * 2.3 + p.off)
  },
  // a round one: looks about, hears a car, is gone, and after a while there are two eyes again
  dive: (t, s, p, o) => {
    const f = s - p.d
    o.y = 0.05 * sin(t * 1.7 + p.f)
    o.yaw = 0.5 * sin(t * 0.4 + p.f) * smooth(0.2, 0.9, sin(t * 0.23 + p.f * 2))
    if (s < 0 || f < 0) return
    o.yaw = 0
    // a hop, down, and much later up again
    if (f < 0.12) o.y = 0.35 * sin((f / 0.12) * 1.57)
    else if (f < 5.6) o.y = lerp(0.35, -1.75, smooth(0.12, 0.42, f))
    else o.y = lerp(-1.75, 0, smooth(5.6, 7.3, f))
  },
  // a needle leans, falls on the next one, and lies there; each only waits for the one before it
  topple: (t, s, p, o) => {
    const f = s - p.wait
    if (s < 0 || f < 0) return
    const u = min(1, f / p.T),
      a = u < 1 ? p.a * u ** 2.6 : p.a - 0.05 * exp(-(f - p.T) * 5) * Math.abs(sin((f - p.T) * 13))
    about(o, p.ux, p.uz, a)
    o.y = -0.5 * p.R * u
  },
  // the road rises over its back, and lies down again
  swell: (t, s, p, o) => {
    const f = s - p.after
    o.y = s < 0 || f < 0 ? -9 : -2.2 * (1 - smooth(0, 0.25, f)) - 9 * smooth(p.life, p.life + 0.9, f)
  },
  whale: (t, s, p) => act(p, t, s)
}
/** What the lake shows: key + '_' is the reflection of whatever key moves. */
for (const [key, move] of Object.entries({ ...MOVES }))
  MOVES[key + '_'] = (t, s, p, o) => {
    move(t, s, p, o)
    o.y = -o.y
    o.pitch = -o.pitch
    o.roll = -o.roll
  }
export { MOVES }
