import * as THREE from 'three'
import { rng } from '../core/math.js'

/** One tiling 256x256 texture that all the drawing is made with. R: blotches (watercolour). G: fine grain (paper, graphite). B: long fibres (dry brush). A: large soft shapes. */
export function noiseTexture(size = 256) {
  const N = size,
    layer = (cx, cy, amp, seed) => {
      const g = new Float32Array(cx * cy),
        q = rng(seed)
      for (let i = 0; i < g.length; i++) g[i] = q()
      const o = new Float32Array(N * N)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const u = (x / N) * cx,
            v = (y / N) * cy,
            i = Math.floor(u),
            j = Math.floor(v)
          let a = u - i,
            b = v - j
          a = a * a * (3 - 2 * a)
          b = b * b * (3 - 2 * b)
          const p = (s, t) => g[(t % cy) * cx + (s % cx)]
          o[y * N + x] = amp * ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b)
        }
      return o
    }
  const sum = (l) => {
    const o = new Float32Array(N * N)
    for (const a of l) for (let i = 0; i < o.length; i++) o[i] += a[i]
    const h = Float32Array.from(o).sort()
    const out = new Float32Array(o.length),
      lo = h[0],
      hi = h[h.length - 1]
    const cdf = new Float32Array(1024)
    let j = 0
    for (let i = 0; i < 1024; i++) {
      const v = lo + ((hi - lo) * (i + 1)) / 1024
      while (j < h.length && h[j] <= v) j++
      cdf[i] = j / h.length
    }
    for (let i = 0; i < o.length; i++) out[i] = cdf[Math.min(1023, Math.max(0, Math.floor(((o[i] - lo) / (hi - lo)) * 1023)))]
    return out
  } // equalised: every value equally common, so thresholds mean percentages
  const R = sum([layer(6, 6, 1, 11), layer(12, 12, 0.55, 12), layer(24, 24, 0.3, 13), layer(48, 48, 0.16, 14), layer(96, 96, 0.08, 15)]),
    G = sum([layer(128, 128, 1, 21), layer(256, 256, 0.9, 22), layer(64, 64, 0.35, 23)]),
    B = sum([layer(4, 64, 1, 31), layer(8, 128, 0.8, 32), layer(3, 24, 0.7, 33), layer(16, 200, 0.4, 34)]),
    A = sum([layer(3, 3, 1, 41), layer(7, 7, 0.6, 42), layer(15, 15, 0.25, 43)])
  const d = new Uint8Array(N * N * 4)
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = R[i] * 255
    d[i * 4 + 1] = G[i] * 255
    d[i * 4 + 2] = B[i] * 255
    d[i * 4 + 3] = A[i] * 255
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
