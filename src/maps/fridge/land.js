// The sheet of paper on the fridge door, and the lumps in it. Everything outside LEAF is enamel.
import { lerp, noise2, smooth } from '../../core/math.js'
import { M, POINT, VOLC } from './road.js'

export const LEAF = [-194, -199, 197, 153] // x0 z0 x1 z1
export const CAKE = { x: 124, z: 74, r: 60, h: 5.8, tier: { x: 112, z: 67, r: 27, h: 7 } },
  CRATER = { x: VOLC.x, z: VOLC.z, r: 8.5, h: 33 },
  PUDDLE = { x: POINT.x + 1, z: POINT.z + 9, r: 14.5, y: -0.95 }
export const HILLS = [
  [-150, -128, 38, 13],
  [-116, -168, 26, 8],
  [148, -150, 34, 11],
  [172, -92, 22, 7],
  [20, 146, 20, 5],
  [-24, 142, 16, 4]
] // x z radius height: the round green sort
const hyp = Math.hypot
export function height(x, z, q) {
  if (x < LEAF[0] - 0.5 || z < LEAF[1] - 0.5 || x > LEAF[2] + 0.5 || z > LEAF[3] + 0.5) return -0.4
  const out = Math.max(Math.abs(q.d), q.dist) - q.w / 2,
    inset = Math.min(x - LEAF[0], z - LEAF[1], LEAF[2] - x, LEAF[3] - z),
    c = hyp(x - CAKE.x, z - CAKE.z)
  let y = 0
  if (c < CAKE.r - 0.6) return out < 3 ? Math.max(q.y - 0.06, CAKE.h - 0.06) : CAKE.h
  for (const [a, b, r, h] of HILLS) {
    const d = hyp(x - a, z - b) / r
    if (d < 1) y = Math.max(y, h * (Math.cos(d * Math.PI) * 0.5 + 0.5))
  }
  const v = hyp(x - CRATER.x, z - CRATER.z)
  if (v < 100) {
    // the volcano, with the road wound round it once
    const cone = v < CRATER.r ? CRATER.h - 7 * (1 - v / CRATER.r) : CRATER.h * (1 - (v - CRATER.r) / 47),
      wound = q.s > M.volcano - 20 && q.s < M.bow0 + 24 ? q.y : 0
    if (v < VOLC.r) y = Math.max(y, cone, wound * smooth(20, 2, out))
    else y = Math.max(y, wound * smooth(24, 2, out))
  }
  const p = hyp(x - PUDDLE.x, z - PUDDLE.z)
  if (p < PUDDLE.r + 3) y = lerp(PUDDLE.y, y, smooth(PUDDLE.r - 0.5, PUDDLE.r + 3, p))
  y += 0.35 * noise2(x * 0.04, z * 0.04) * smooth(3, 14, out)
  return lerp(0, y, smooth(1, 9, inset))
}
export function surface(x, z) {
  if (x < LEAF[0] || z < LEAF[1] || x > LEAF[2] || z > LEAF[3]) return 'concrete'
  if (hyp(x - CAKE.x, z - CAKE.z) < CAKE.r + 1) return 'plaza'
  const p = hyp(x - PUDDLE.x, z - PUDDLE.z)
  if (p < PUDDLE.r) return 'water'
  if (p < PUDDLE.r + 5) return 'sand'
  if (hyp(x - CRATER.x, z - CRATER.z) < 55) return 'gravel'
  return 'grass'
}
