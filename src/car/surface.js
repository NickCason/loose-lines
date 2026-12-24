import * as THREE from 'three'

/**
 * Where does a ray meet the car? For the pen in the garage, which asks some hundred times a second.
 *
 * All triangles of the outside are sorted into boxes of a hand's breadth. A ray walks from box to box and only asks the few triangles in each, so an answer takes about as long as a hundredth of a frame. Everything is in the car's own frame.
 */
const BOX = 0.12

export class Surface {
  /** parts: [{ geometry, matrix, paint, second }]. paint: may be drawn on; the others only stand in the way. second: it has the second colour of the car. */
  constructor(parts) {
    let n = 0
    for (const { geometry: g } of parts) n += (g.index ? g.index.count : g.attributes.position.count) / 3
    this.p = new Float32Array(n * 9)
    this.n = new Float32Array(n * 9)
    this.paint = new Uint8Array(n)
    const v = new THREE.Vector3(),
      m3 = new THREE.Matrix3(),
      lo = (this.lo = [1e9, 1e9, 1e9]),
      hi = (this.hi = [-1e9, -1e9, -1e9])
    let t = 0
    for (const { geometry: g, matrix, paint, second } of parts) {
      const P = g.attributes.position,
        N = g.attributes.normal,
        ix = g.index,
        count = ix ? ix.count : P.count,
        mirrored = matrix.determinant() < 0
      m3.getNormalMatrix(matrix)
      for (let i = 0; i < count; i += 3, t++) {
        this.paint[t] = !paint ? 0 : second ? 1 : 2
        for (let c = 0; c < 3; c++) {
          const k = i + (mirrored ? 2 - c : c),
            j = ix ? ix.getX(k) : k
          v.fromBufferAttribute(P, j)
            .applyMatrix4(matrix)
            .toArray(this.p, t * 9 + c * 3)
          for (let a = 0; a < 3; a++) {
            const x = this.p[t * 9 + c * 3 + a]
            if (x < lo[a]) lo[a] = x
            if (x > hi[a]) hi[a] = x
          }
          v.fromBufferAttribute(N, j)
            .applyMatrix3(m3)
            .normalize()
            .toArray(this.n, t * 9 + c * 3)
        }
      }
    }
    this._sort(n)
    this.asked = new Uint32Array(n)
    this.turn = 0
  }
  _sort(n) {
    const { p, lo, hi } = this,
      dim = (this.dim = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - lo[a]) / BOX)))),
      start = (this.start = new Uint32Array(dim[0] * dim[1] * dim[2] + 1)),
      each = (t, f) => {
        const a = [0, 0, 0],
          b = [0, 0, 0]
        for (let k = 0; k < 3; k++) {
          const x = p[t * 9 + k],
            y = p[t * 9 + 3 + k],
            z = p[t * 9 + 6 + k]
          a[k] = Math.max(0, Math.floor((Math.min(x, y, z) - lo[k]) / BOX))
          b[k] = Math.min(dim[k] - 1, Math.floor((Math.max(x, y, z) - lo[k]) / BOX))
        }
        for (let z = a[2]; z <= b[2]; z++)
          for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) f((z * dim[1] + y) * dim[0] + x)
      }
    for (let t = 0; t < n; t++) each(t, (i) => start[i + 1]++)
    for (let i = 1; i < start.length; i++) start[i] += start[i - 1]
    const fill = start.slice(),
      list = (this.list = new Uint32Array(start[start.length - 1]))
    for (let t = 0; t < n; t++) each(t, (i) => (list[fill[i]++] = t))
  }
  /** From o in the direction d (both [x, y, z]). Gives { p, n, paint, main }, the first thing in the way that faces the eye, or null. main: painted in the first colour of the car. */
  hit(o, d) {
    const { lo, hi, dim, start, list, asked } = this,
      at = [0, 0, 0],
      step = [0, 0, 0],
      next = [0, 0, 0],
      each = [0, 0, 0]
    let t0 = 0,
      t1 = 1e9
    for (let k = 0; k < 3; k++) {
      const a = (lo[k] - o[k]) / d[k],
        b = (hi[k] - o[k]) / d[k]
      if (Math.abs(d[k]) < 1e-9) {
        if (o[k] < lo[k] || o[k] > hi[k]) return null
        continue
      }
      t0 = Math.max(t0, Math.min(a, b))
      t1 = Math.min(t1, Math.max(a, b))
    }
    if (t0 > t1) return null
    for (let k = 0; k < 3; k++) {
      const x = o[k] + d[k] * (t0 + 1e-6)
      at[k] = Math.max(0, Math.min(dim[k] - 1, Math.floor((x - lo[k]) / BOX)))
      step[k] = d[k] > 0 ? 1 : -1
      each[k] = Math.abs(d[k]) < 1e-9 ? 1e9 : BOX / Math.abs(d[k])
      next[k] = Math.abs(d[k]) < 1e-9 ? 1e9 : (lo[k] + (at[k] + (d[k] > 0 ? 1 : 0)) * BOX - o[k]) / d[k]
    }
    const turn = ++this.turn
    this.best = 1e9
    this.who = -1
    for (;;) {
      const i = (at[2] * dim[1] + at[1]) * dim[0] + at[0]
      for (let j = start[i]; j < start[i + 1]; j++)
        if (asked[list[j]] !== turn) {
          asked[list[j]] = turn
          this._ask(list[j], o, d)
        }
      const k = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2
      if (this.best <= next[k] || next[k] > t1) break
      at[k] += step[k]
      if (at[k] < 0 || at[k] >= dim[k]) break
      next[k] += each[k]
    }
    if (this.who < 0) return null
    const { who, best, u, v } = this,
      N = this.n,
      q = who * 9,
      n = [0, 1, 2].map((k) => N[q + k] * (1 - u - v) + N[q + 3 + k] * u + N[q + 6 + k] * v),
      l = Math.hypot(...n) || 1
    return { p: [0, 1, 2].map((k) => o[k] + d[k] * best), n: n.map((x) => x / l), paint: this.paint[who] > 0, main: this.paint[who] === 2 }
  }
  /** One triangle (Möller and Trumbore), only from its front. */
  _ask(t, o, d) {
    const P = this.p,
      q = t * 9,
      ax = P[q],
      ay = P[q + 1],
      az = P[q + 2],
      ux = P[q + 3] - ax,
      uy = P[q + 4] - ay,
      uz = P[q + 5] - az,
      vx = P[q + 6] - ax,
      vy = P[q + 7] - ay,
      vz = P[q + 8] - az,
      px = d[1] * vz - d[2] * vy,
      py = d[2] * vx - d[0] * vz,
      pz = d[0] * vy - d[1] * vx,
      det = ux * px + uy * py + uz * pz
    if (det < 1e-12) return
    const sx = o[0] - ax,
      sy = o[1] - ay,
      sz = o[2] - az,
      u = (sx * px + sy * py + sz * pz) / det
    if (u < -1e-4 || u > 1.0001) return
    const rx = sy * uz - sz * uy,
      ry = sz * ux - sx * uz,
      rz = sx * uy - sy * ux,
      v = (d[0] * rx + d[1] * ry + d[2] * rz) / det
    if (v < -1e-4 || u + v > 1.0001) return
    const far = (vx * rx + vy * ry + vz * rz) / det
    if (far > 1e-4 && far < this.best) {
      this.best = far
      this.who = t
      this.u = u
      this.v = v
    }
  }
}
