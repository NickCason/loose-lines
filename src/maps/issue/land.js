// How the page lies: flat paper, and in every panel a floor of its own. See page.js for the ground plan.
import { lerp, smooth } from '../../core/math.js'
import { panel, within } from './page.js'
const LOW = 6 // level of the way under the volcano's garden wall
export const SEA = -1.7,
  VOID = -16, // the sea; how far down it goes between the roofs, and in space
  CONE = { x: -104.2, z: -108, r: 25, h: 42 } // the volcano, inside its road
const HARBOUR = panel('harbour'),
  VOLCANO = panel('volcano'),
  SPACE = panel('space'),
  ROOFS = panel('roofs')
/** Metres inland from the edge of the quay, negative over the water */
export const quay = (x, z) => 128 - z
/** The street between the roofs, a long way down: metres in from its edge, negative on the roofs */
export const alley = (x, z) => Math.min(4.6 - Math.abs(x - 180), z + 104, 8 - z, Math.abs(z + 88) - 5) // at -88 a gutter goes across, on a wall
/** The page, but never above the road: at the lip of the volcano the road already dips before the paper ends. */
export function height(x, z, q) {
  const y = floor(x, z, q),
    out = Math.max(Math.abs(q.d), q.dist) - q.w / 2
  return out < 5 ? Math.min(y, lerp(q.y - 0.04, Math.max(y, q.y), smooth(1, 5, out))) : y
}
function floor(x, z, q) {
  const k = within(x, z)
  if (k === HARBOUR) return quay(x, z) < 0 ? SEA : 0
  if (k === SPACE) return VOID
  if (k === ROOFS) return alley(x, z) > 0 ? VOID : lerp(q.y - 0.04, LOW, smooth(-134, -146, z) * smooth(142, 112, x))
  if (k === panel('advert')) return LOW
  if (k === VOLCANO) return lerp(q.y - 0.04, LOW, smooth(-124, -140, z) * smooth(-66, -44, x)) // the garden in the corner lies level, or the way out through the wall would start with a cliff
  // the gutters: where the road goes through at a height, the paper goes with it
  if (z < -131) return Math.max(LOW * smooth(152, 112, x) * smooth(-52, -12, x), Math.abs(x) < 9 ? lerp(LOW, 10, smooth(-146, -92, z)) : 0)
  if (Math.abs(x) < 9 && z < 40) return z > -88 ? lerp(0, 10, smooth(30, -75, z)) : lerp(LOW, 10, smooth(-146, -92, z))
  if (x > 97 && x < 111 && z < -20) return lerp(LOW, 0, smooth(-60, -24, z))
  return 0
}
export function surface(x, z) {
  const k = within(x, z)
  if (k < 0) return 'sand'
  if (k === HARBOUR) return quay(x, z) < 0 ? 'water' : 'cobble'
  if (k === SPACE) return 'water'
  if (k === ROOFS) return alley(x, z) > 0 ? 'water' : 'concrete'
  return k === panel('museum') ? 'plaza' : k === VOLCANO ? 'gravel' : 'concrete'
}
