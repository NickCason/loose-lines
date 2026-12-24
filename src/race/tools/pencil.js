import { clamp } from '../../core/math.js'

/** The pencil draws a ramp on the road in front of you. The ramp itself, and everything that can happen to it, is in ../ramps.js. */
export const odds = [1.2, 0.9]
const LEN = 10,
  WIDE = 6.4,
  RISE = 2.1,
  LATE = 0.12, // seconds until the point of the pencil is down
  STANDS = 7

export function use(T, i, t) {
  const S = T.S,
    c = S.cars[i],
    v = Math.max(c.speed, 9),
    way = T.way(i)
  let far = clamp(7 + v * 0.55, 13, 32),
    len = LEN
  const turn = clamp((T.bend(i) * far * 0.3) / v, -0.2, 0.2), // where the car is going, and a little of the way it is turning. Nobody jumps a corner by following it
    go = way + turn / 2,
    room = T.sight.clear(c.x, c.y, c.z, go, far + LEN + 2)
  if (room < far + LEN + 2) {
    // something stands there. That is what one jumps over, so the lip comes before it
    far = Math.max(5, room - LEN - 1.5)
    len = clamp(room - far - 1.5, 5, LEN)
  }
  const x = c.x + Math.sin(go) * far,
    z = c.z + Math.cos(go) * far,
    yaw = way + turn,
    rise = (RISE * len) / LEN
  const { y } = S.ramps.add({ x, y: c.y, z, yaw, len, w: WIDE, rise, t0: t + LATE, life: STANDS, firm: 1.8, look: 'pencil', by: i })
  T.sound('scratch', x, y, z)
  return { x, y, z, yaw, len, wide: WIDE, rise, down: t + LATE, end: t + 1.4 }
}
