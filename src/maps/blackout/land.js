// The ground of Blackout: flat, wet, with a canal at the bottom of the page and a road over the soup.
import { lerp, smooth } from '../../core/math.js'
import { BOWL, SPOON, wayUp } from './bowl.js'
import { FAR, QUAY, SIDE } from './canal.js'
import { road } from './look.js'
import { BRIDGES, WATER } from './road.js'
import { ROOF } from './socket.js'

const s = Math.sin(SPOON.yaw),
  c = Math.cos(SPOON.yaw)
/** Where a point is on the short way: metres along it, metres to its left. */
const along = (x, z) => [(x - SPOON.x) * s + (z - SPOON.z) * c, (x - SPOON.x) * c - (z - SPOON.z) * s]
const canal = (x, z) => (z < QUAY && z > FAR) || (x > SIDE[0] && x < SIDE[1] && z < SIDE[2] && z > FAR)
/**
 * Under a bridge the kit leaves the land as it is. The ramp of the spiral, though, goes over the last of the tunnel, which is still on its way up, and over its own foot: there the land has to fit the road below.
 * Returns undefined everywhere else.
 */
const lower = {}
function foot(x, z) {
  if (x < -78 || x > -28 || z < 40 || z > 128) return
  road.nearest(x, z, -1, lower, 0.4)
  if (lower.s > BRIDGES[1][0]) return
  return lerp(lower.y - 0.06, -0.1, smooth(1.2, 4.4, Math.max(Math.abs(lower.d), lower.dist) - lower.w / 2))
}
export function height(x, z) {
  const [t, d] = along(x, z)
  if (t > -1 && t < SPOON.far && Math.abs(d) < 3.7) return Math.max(-0.1, wayUp(Math.max(0, t)))
  if (Math.hypot(x - BOWL.x, z - BOWL.z) < 28.5) return BOWL.soup - 0.2
  if (canal(x, z)) return WATER
  if (x > ROOF.x0 - 1 && x < ROOF.x1 + 1 && z > ROOF.z0 && z < ROOF.z1 + 1) return ROOF.y
  return foot(x, z) ?? -0.1
}
export function surface(x, z) {
  const [t, d] = along(x, z)
  if (t > -1 && t < SPOON.far + 1 && Math.abs(d) < 4.4) return t < SPOON.near ? 'concrete' : 'wood'
  if (Math.hypot(x - BOWL.x, z - BOWL.z) < 30) return 'water'
  return canal(x, z) ? 'water' : 'concrete'
}
