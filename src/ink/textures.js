import * as THREE from 'three'
import { rng } from '../core/math.js'

let made = null // the same for every sheet, and it takes a moment to work out
/** One tiling 256x256 texture that all the drawing is made with. R: blotches (watercolour). G: fine grain (paper, graphite). B: long fibres (dry brush). A: large soft shapes. */
function noise(size) {
  const N = size,
    ease = (t) => t * t * (3 - 2 * t),
    /** Adds a net of cx by cy random numbers to o, with soft hills and valleys between them. */
    layer = (o, cx, cy, amp, seed) => {
      const g = new Float32Array(cx * cy),
        q = rng(seed),
        rows = [new Float64Array(N), new Float64Array(N)]
      for (let i = 0; i < g.length; i++) g[i] = q()
      // along x first, one row of the net at a time: there are far fewer of those than rows of the picture
      const row = (to, j) => {
        for (let x = 0; x < N; x++) {
          const u = (x / N) * cx,
            i = Math.floor(u),
            a = ease(u - i)
          to[x] = g[j * cx + i] * (1 - a) + g[j * cx + ((i + 1) % cx)] * a
        }
      }
      for (let y = 0, last = -1; y < N; y++) {
        const v = (y / N) * cy,
          j = Math.floor(v),
          b = ease(v - j)
        if (j !== last) {
          row(rows[0], j)
          row(rows[1], (j + 1) % cy)
          last = j
        }
        const [p, q] = rows
        for (let x = 0; x < N; x++) o[y * N + x] += Math.fround(amp * (p[x] * (1 - b) + q[x] * b))
      }
    },
    /** All these layers in one, and evened out: every value is equally common, so that thresholds mean percentages. */
    even = (layers) => {
      const o = new Float32Array(N * N),
        n = 1024,
        most = new Float64Array(n), // of each of n steps between the lowest and the highest: its upper end,
        share = new Float32Array(n) // and how much of the picture lies below that
      for (const l of layers) layer(o, ...l)
      let lo = Infinity,
        hi = -Infinity
      for (let k = 0; k < o.length; k++) {
        lo = Math.min(lo, o[k])
        hi = Math.max(hi, o[k])
      }
      for (let i = 0; i < n; i++) most[i] = lo + ((hi - lo) * (i + 1)) / n
      for (let k = 0; k < o.length; k++) {
        let i = Math.min(n - 1, Math.floor(((o[k] - lo) / (hi - lo)) * n))
        while (i > 0 && o[k] <= most[i - 1]) i--
        while (i < n - 1 && o[k] > most[i]) i++
        share[i]++
      }
      for (let i = 0, sum = 0; i < n; i++) share[i] = (sum += share[i]) / o.length
      for (let k = 0; k < o.length; k++) o[k] = share[Math.floor(((o[k] - lo) / (hi - lo)) * (n - 1))]
      return o
    }
  const all = [
    [
      [6, 6, 1, 11],
      [12, 12, 0.55, 12],
      [24, 24, 0.3, 13],
      [48, 48, 0.16, 14],
      [96, 96, 0.08, 15]
    ],
    [
      [128, 128, 1, 21],
      [256, 256, 0.9, 22],
      [64, 64, 0.35, 23]
    ],
    [
      [4, 64, 1, 31],
      [8, 128, 0.8, 32],
      [3, 24, 0.7, 33],
      [16, 200, 0.4, 34]
    ],
    [
      [3, 3, 1, 41],
      [7, 7, 0.6, 42],
      [15, 15, 0.25, 43]
    ]
  ].map(even)
  const d = new Uint8Array(N * N * 4)
  all.forEach((o, c) => {
    for (let k = 0; k < o.length; k++) d[k * 4 + c] = o[k] * 255
  })
  return d
}
const SIZE = 256
export const grain = () => (made ||= noise(SIZE))
/** draft: for a page on which nothing will ever be drawn. */
export function noiseTexture(draft = false) {
  const t = new THREE.DataTexture(draft ? null : grain(), SIZE, SIZE, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
