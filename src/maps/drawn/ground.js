// The land under a drawn road: it carries the road where the road lies on it, leaves room under the bridges, and in between it slopes from one stretch to the next.
import { clamp, lerp, smooth } from '../../core/math.js'
import { CHUNK, HCELL } from '../../kit/world.js'

/**
 * T: from track.js. land: { height(x, z): the open country, where no road is near; surface(x, z, out, height): what grows there, out = metres to the nearest road; water(x, z): metres into the water, if there is any, sea: its level; margin: how much land round the road; verge: [from, to] metres over which the road's own level gives way to the country }.
 * Returns what a map wants: { bounds, height, surface, shoulder, blend }.
 */
export function ground(T, { height: country, surface: grows, water = null, sea = 0, margin = 96, verge = [4, 24] }) {
  const { R, half, bridges } = T,
    x0 = Math.floor((-half[0] - margin) / CHUNK) * CHUNK,
    z0 = Math.floor((-half[1] - margin) / CHUNK) * CHUNK,
    x1 = Math.ceil((half[0] + margin) / CHUNK) * CHUNK,
    z1 = Math.ceil((half[1] + margin) / CHUNK) * CHUNK,
    W = (x1 - x0) / HCELL + 1,
    H = (z1 - z0) / HCELL + 1,
    REACH = verge[1] + 4
  let sum = null,
    weight,
    near
  const floats = (s) => bridges.some(([a, b]) => (a <= b ? s >= a && s <= b : s >= a || s <= b))
  /** Every two metres of road that lies on the ground presses its height into the land beside it, less and less the farther away: so two stretches at different levels share the slope between them. */
  const press = () => {
    sum = new Float32Array(W * H)
    weight = new Float32Array(W * H)
    near = new Float32Array(W * H).fill(1e6)
    for (let i = 0; i < R.n; i += 2) {
      if (floats(i * R.ds)) continue
      const c = Math.cos(R.yaw[i]),
        s = Math.sin(R.yaw[i]),
        w = R.w[i] / 2,
        lean = Math.tan(R.bank[i]),
        r = w + REACH,
        a0 = Math.max(0, Math.ceil((R.x[i] - r - x0) / HCELL)),
        a1 = Math.min(W - 1, Math.floor((R.x[i] + r - x0) / HCELL)),
        b0 = Math.max(0, Math.ceil((R.z[i] - r - z0) / HCELL)),
        b1 = Math.min(H - 1, Math.floor((R.z[i] + r - z0) / HCELL))
      for (let b = b0; b <= b1; b++)
        for (let a = a0; a <= a1; a++) {
          const dx = x0 + a * HCELL - R.x[i],
            dz = z0 + b * HCELL - R.z[i],
            along = Math.max(0, Math.abs(dx * s + dz * c) - 1.1),
            d = dx * c - dz * s,
            side = Math.max(0, Math.abs(d) - w),
            out = Math.sqrt(along * along + side * side)
          if (out > REACH) continue
          const k = b * W + a,
            f = Math.max(out, 0.4),
            q = 1 / (f * f * f)
          sum[k] += q * (R.y[i] + lean * clamp(d, -w - 1, w + 1))
          weight[k] += q
          if (out < near[k]) near[k] = out
        }
    }
  }
  const at = (x, z) => Math.round((z - z0) / HCELL) * W + Math.round((x - x0) / HCELL)
  let last = 0
  return {
    bounds: [x0, z0, x1, z1],
    shoulder: 0.5,
    blend: 0.01,
    height(x, z) {
      if (!sum) press()
      const k = at(x, z),
        out = near[k]
      let y = country(x, z)
      if (water && out > 3) {
        const wet = water(x, z)
        if (wet > 0) return (last = sea)
        y = Math.max(y, sea + 0.05)
      }
      if (out < REACH) y = lerp(sum[k] / weight[k] - (out < 0.5 ? 0.12 : 0.06), y, smooth(verge[0], verge[1], out))
      return (last = y)
    },
    surface(x, z) {
      const out = near[at(x, z)]
      return water && out > 3 && water(x, z) > 0 ? 'water' : grows(x, z, out, last)
    }
  }
}
