// Porto Storto: the road, the hillside and the sea. x runs along the quay, z climbs from the sea into the town. See docs/KIT.md.
import { fbm, lerp, noise2, smooth } from '../../core/math.js'
export const SEA = -1.7,
  QUAY = -16 // level of the water; the edge of the quay
// [x, z, y, width, bank, kind]
export const ROAD = [
  [-166, 0.5, 0, 17, 0.02, 'cobble'],
  [-115, 0, 0, 17],
  [-60, 0, 0, 17],
  [-5, 0, 0, 17],
  [50, 2, 0, 17.5, 0.02], // the quay
  [83, 18, 0.5, 18.5, 0.05],
  [103, 48, 2, 17.5, 0.05], // harbour corner
  [101, 80, 4.4, 14, 0],
  [91, 106, 6.8, 14, -0.03],
  [93, 135, 9.4, 14, -0.03],
  [107, 160, 11.6, 14.5, 0], // the alleys, climbing
  [113.5, 187, 13.5, 17.5, 0.03],
  [108, 205, 14.2, 19, 0.05],
  [91, 213, 14.4, 19, 0.05],
  [74, 205, 14.2, 19, 0.05],
  [68.5, 187, 13.5, 17.5, 0.03], // round the fountain
  [62, 160, 11.7, 15, 0],
  [52, 138, 9.9, 15.5, -0.02],
  [49, 119, 8.9, 18, -0.05],
  [43.7, 106.3, 8.5, 19, -0.06],
  [31, 101, 8.4, 19, -0.06],
  [18.3, 106.3, 8.5, 19, -0.06],
  [13, 119, 8.9, 18, -0.05], // down, and the market hairpin
  [12, 142, 10.8, 15, 0],
  [6, 173, 13.4, 15, 0.03],
  [-14, 204, 16.4, 16, 0.05, 'asphalt'],
  [-52, 221, 18.2, 16, 0.03], // up again and over the top
  [-98, 216, 17.2, 15, -0.02],
  [-140, 218, 15, 15, 0],
  [-184, 205, 12.2, 16, 0.05],
  [-210, 176, 9.9, 16.5, 0.05], // the long hill
  [-218, 151, 7.8, 16, 0],
  [-218.5, 146, 7.5, 16],
  [-219, 139.5, 8, 16],
  [-219, 133, 11.6, 16],
  [-219, 129.5, 14.4, 16],
  [-219, 126.5, 6.2, 16],
  [-219, 113, 5.9, 16],
  [-219, 92, 4.6, 16],
  [-218, 72, 3.3, 16, 0], // the jump
  [-215, 42, 1.4, 18, 0.05],
  [-198, 13, 0.3, 18.5, 0.06]
]
export const START = 96
/** Metres inland from the shore (negative = water). */
let px = NaN,
  pz = NaN,
  pc = 0
export function shore(x, z) {
  if (x === px && z === pz) return pc
  px = x
  pz = z
  if (z > 90 && x > -226 && x < 98) return (pc = 60)
  if (x > -150 && x < 98) return (pc = z - QUAY)
  const zc =
    x > 98
      ? QUAY + (x - 98) * 0.42 + 3 * fbm(x * 0.04, 3.1, 2)
      : x > -152
        ? QUAY
        : QUAY - 24 * smooth(-152, -182, x) - 1.5 * fbm(x * 0.05, 9, 2)
  const xc = -246 - 14 * smooth(96, 20, z) + 4 * fbm(z * 0.05, 5.5, 2)
  return (pc = Math.min(z - zc, x - xc))
}
const beach = (x, z) => x < -150 && z < 74
/** Level floors cut into the hill for the buildings you can drive through: [x, z, direction along it, half length, half width, height at one end, at the other]. */
export const PADS = [
  [72, 132.25, -1.5096, 10.6, 5.2, 9.6, 9.6],
  [31.8, 134.45, -1.6208, 9, 6.4, 9.62, 9.62],
  [-187.4, 38, 2.3987, 9.5, 6, 1.75, 0.35]
]
const pad = (x, z, h) => {
  for (const [cx, cz, a, L, W, y0, y1] of PADS) {
    const dx = x - cx,
      dz = z - cz,
      u = dx * Math.sin(a) + dz * Math.cos(a),
      v = dx * Math.cos(a) - dz * Math.sin(a),
      e = Math.max(Math.abs(u) - L, Math.abs(v) - W)
    if (e < 4) h = lerp(h, lerp(y0, y1, Math.min(1, Math.max(0, (u + L) / (2 * L)))), smooth(4, 0.4, e))
  }
  return h
}
/** The hillside with nothing on it: terraces, the hill behind the town, the headland to the east. */
export function hill(x, z) {
  const u = Math.max(0, z - 15) * 0.086 + Math.max(0, x - 128) * 0.15 + 1.2 * fbm(x * 0.017, z * 0.017, 2) * smooth(15, 60, z),
    k = Math.floor(u / 2.6),
    f = u / 2.6 - k
  return (
    lerp(u, (k + smooth(0.88, 1, f)) * 2.6, 0.8 * smooth(20, 34, z)) +
    (z < 236
      ? 0
      : Math.max(0, z - 236 - 30 * smooth(52, 68, x) * smooth(136, 122, x)) * 0.42 +
        7 * smooth(250, 300, z) * fbm(x * 0.02, z * 0.02 + 4, 2))
  )
}
export function height(x, z, q) {
  const c = shore(x, z)
  if (c < 0) return SEA
  const out = Math.max(Math.abs(q.d), q.dist) - q.w / 2,
    land = out < 3 ? q.y - 0.04 : lerp(q.y - 0.04, hill(x, z), smooth(3, 17, out))
  if (x > -152 && x < 98 && z < 15) return Math.min(land, 0.02)
  return pad(x, z, lerp(SEA + 0.02, land, beach(x, z) ? smooth(0, 22, c) : 1))
}
const onPad = (x, z) =>
  PADS.some(([cx, cz, a, L, W]) => {
    const dx = x - cx,
      dz = z - cz
    return Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < L + 2 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < W + 2
  })
export function surface(x, z, q) {
  if (shore(x, z) < 0) return 'water'
  if (onPad(x, z)) return z < 60 ? 'concrete' : 'plaza'
  if (beach(x, z)) return q.d < 0 && q.dist < 60 ? 'concrete' : 'sand'
  const out = Math.max(Math.abs(q.d), q.dist) - q.w / 2
  if (z < 17 && x > -160 && x < 112) return 'plaza'
  if (q.kind !== 'asphalt' && (out < 7.5 || (x > 58 && x < 126 && z > 176 && z < 236))) return 'plaza'
  if (x < -225) return 'gravel'
  const n = noise2(x * 0.03, z * 0.03 + 7)
  return n > 0.22 ? 'gravel' : 'grass'
}
