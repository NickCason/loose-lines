import { clamp, lerp, wrapPi } from './math.js'

/**
 * The road: a closed smooth curve through control points { x, z, y, w (full width), bank (radians, + = left side up), kind }.
 * Sampled every metre. Lateral offset d is + to the LEFT of the driving direction. Left of a heading (sin a, cos a) is (cos a, -sin a).
 */
export class Road {
  constructor(points, { closed = true, step = 1 } = {}) {
    this.closed = closed
    const P = points.map((p) =>
        Array.isArray(p) ? { x: p[0], z: p[1], y: p[2] ?? 0, w: p[3] ?? 13, bank: p[4] ?? 0, kind: p[5] } : { y: 0, w: 13, bank: 0, ...p }
      ),
      n = P.length
    let kind = 'asphalt'
    for (const p of P) {
      if (p.kind) kind = p.kind
      p.kind = kind
    }
    this.points = P
    const at = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]),
      raw = []
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      // centripetal Catmull-Rom: no loops or overshoot at uneven spacing
      const a = at(i - 1),
        b = at(i),
        c = at(i + 1),
        d = at(i + 2),
        k = (p, q) => Math.max(1e-4, Math.sqrt(Math.hypot(q.x - p.x, q.z - p.z)))
      const t0 = 0,
        t1 = t0 + k(a, b),
        t2 = t1 + k(b, c),
        t3 = t2 + k(c, d),
        m = Math.max(4, Math.ceil(Math.hypot(c.x - b.x, c.z - b.z) * 2))
      for (let j = 0; j < m; j++) {
        const t = lerp(t1, t2, j / m),
          f = (key) => {
            const A1 = lerp(a[key], b[key], (t - t0) / (t1 - t0)),
              A2 = lerp(b[key], c[key], (t - t1) / (t2 - t1)),
              A3 = lerp(c[key], d[key], (t - t2) / (t3 - t2))
            return lerp(lerp(A1, A2, (t - t0) / (t2 - t0)), lerp(A2, A3, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1))
          }
        raw.push({ x: f('x'), z: f('z'), y: f('y'), w: f('w'), bank: f('bank'), kind: (j / m < 0.5 ? b : c).kind })
      }
    }
    if (!closed) raw.push({ ...P[n - 1] })
    // even spacing
    const cum = [0]
    for (let i = 1; i < raw.length + (closed ? 1 : 0); i++) {
      const p = raw[i - 1],
        q = raw[i % raw.length]
      cum.push(cum[i - 1] + Math.hypot(q.x - p.x, q.z - p.z))
    }
    const L = cum[cum.length - 1],
      N = Math.max(8, Math.round(L / step))
    this.length = L
    this.n = N
    this.ds = L / (closed ? N : N - 1)
    for (const k of ['x', 'y', 'z', 'w', 'bank', 'yaw', 'k', 'pitch']) this[k] = new Float32Array(N)
    this.kinds = [...new Set(P.map((p) => p.kind))]
    this.kind = new Uint8Array(N)
    let j = 0
    for (let i = 0; i < N; i++) {
      const s = i * this.ds
      while (j < cum.length - 2 && cum[j + 1] < s) j++
      const t = clamp((s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])),
        p = raw[j],
        q = raw[(j + 1) % raw.length]
      for (const k of ['x', 'y', 'z', 'w', 'bank']) this[k][i] = lerp(p[k], q[k], t)
      this.kind[i] = this.kinds.indexOf((t < 0.5 ? p : q).kind)
    }
    this._smooth('y', 6)
    this._smooth('w', 4)
    this._smooth('bank', 5)
    for (let i = 0; i < N; i++) {
      const a = this._i(i - 1),
        b = this._i(i + 1)
      this.yaw[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a])
      this.pitch[i] = Math.atan2(this.y[b] - this.y[a], Math.hypot(this.x[b] - this.x[a], this.z[b] - this.z[a]))
    }
    for (let i = 0; i < N; i++) this.k[i] = wrapPi(this.yaw[this._i(i + 2)] - this.yaw[this._i(i - 2)]) / (4 * this.ds) // curvature, + = turning left
    this._smooth('k', 3)
    this._index()
  }
  _i(i) {
    return this.closed ? ((i % this.n) + this.n) % this.n : clamp(i, 0, this.n - 1)
  }
  _smooth(key, r) {
    const a = this[key],
      b = a.slice()
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.n; i++) {
        let s = 0
        for (let j = -r; j <= r; j++) s += b[this._i(i + j)]
        a[i] = s / (2 * r + 1)
      }
      b.set(a)
    }
  }
  _index() {
    const C = (this.cell = 16)
    let x0 = 1e9,
      z0 = 1e9,
      x1 = -1e9,
      z1 = -1e9
    for (let i = 0; i < this.n; i++) {
      x0 = Math.min(x0, this.x[i])
      x1 = Math.max(x1, this.x[i])
      z0 = Math.min(z0, this.z[i])
      z1 = Math.max(z1, this.z[i])
    }
    this.box = [x0, z0, x1, z1]
    const pad = 64
    this.gx = x0 - pad
    this.gz = z0 - pad
    this.gw = Math.ceil((x1 - x0 + 2 * pad) / C) + 1
    this.gh = Math.ceil((z1 - z0 + 2 * pad) / C) + 1
    this.grid = Array.from({ length: this.gw * this.gh }, () => null)
    for (let i = 0; i < this.n; i += 2) {
      const cx = Math.floor((this.x[i] - this.gx) / C),
        cz = Math.floor((this.z[i] - this.gz) / C)
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const gx = cx + a,
            gz = cz + b
          if (gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh) continue
          ;(this.grid[gz * this.gw + gx] ||= []).push(i)
        }
    }
  }
  /** Position s metres along, d metres to the left. Writes into out: x y z yaw w k bank pitch s d i */
  at(s, d = 0, out = {}) {
    const f = this.closed ? (((s / this.ds) % this.n) + this.n) % this.n : clamp(s / this.ds, 0, this.n - 1),
      i = Math.floor(f),
      j = this._i(i + 1),
      t = f - i
    const yaw = this.yaw[i] + wrapPi(this.yaw[j] - this.yaw[i]) * t,
      bank = lerp(this.bank[i], this.bank[j], t)
    out.yaw = yaw
    out.w = lerp(this.w[i], this.w[j], t)
    out.k = lerp(this.k[i], this.k[j], t)
    out.bank = bank
    out.pitch = lerp(this.pitch[i], this.pitch[j], t)
    out.s = f * this.ds
    out.d = d
    out.i = i
    out.x = lerp(this.x[i], this.x[j], t) + Math.cos(yaw) * d
    out.z = lerp(this.z[i], this.z[j], t) - Math.sin(yaw) * d
    out.y = lerp(this.y[i], this.y[j], t) + Math.tan(bank) * d
    return out
  }
  /** The samples round the place x z, or null far from the road. */
  _near(x, z) {
    const cx = Math.floor((x - this.gx) / this.cell),
      cz = Math.floor((z - this.gz) / this.cell)
    return cx >= 0 && cz >= 0 && cx < this.gw && cz < this.gh ? this.grid[cz * this.gw + cx] : null
  }
  /** The sample nearest to x z. This is what everybody asks who draws: the land under a map alone does it eighty thousand times. best, bi: what is known already (its distance squared, its index). */
  _closest(x, z, best = 1e18, bi = -1) {
    const X = this.x,
      Z = this.z,
      list = this._near(x, z)
    if (list) {
      for (let k = 0; k < list.length; k++) {
        const i = list[k],
          dx = x - X[i],
          dz = z - Z[i],
          q = dx * dx + dz * dz
        if (q < best) {
          best = q
          bi = i
        }
      }
      const c = bi
      for (let k = -2; k <= 2; k++) {
        const i = this._i(c + k),
          dx = x - X[i],
          dz = z - Z[i],
          q = dx * dx + dz * dz
        if (q < best) {
          best = q
          bi = i
        }
      }
      return bi
    }
    const far = 1 / (4 * this.ds)
    for (let i = 0; i < this.n; ) {
      const dx = x - X[i],
        dz = z - Z[i],
        q = dx * dx + dz * dz
      if (q < best) {
        best = q
        bi = i
      }
      // a road cannot come nearer faster than it is long: of what lies far away most need not be looked at
      i += 4 * Math.max(1, Math.floor((Math.sqrt(q) - Math.sqrt(best)) * far))
    }
    return bi
  }
  /** The same with a hint, or between two levels. */
  _search(x, z, hint, y) {
    let best = 1e18,
      bi = -1
    const test = (i) => {
      const dx = x - this.x[i],
        dz = z - this.z[i]
      let q = dx * dx + dz * dz
      if (y !== null) {
        const dy = y - this.y[i]
        q += dy * dy * 9
      }
      if (q < best) {
        best = q
        bi = i
      }
    }
    if (hint >= 0) {
      for (let k = -14; k <= 14; k++) test(this._i(hint + k))
      if (best <= 900) return bi
    }
    if (y === null) return this._closest(x, z, best, bi)
    const list = this._near(x, z)
    if (list) {
      for (const i of list) test(i)
      const c = bi
      for (let k = -2; k <= 2; k++) test(this._i(c + k))
    } else for (let i = 0; i < this.n; i += 4) test(i)
    return bi
  }
  /** Nearest point of the road. hint = sample index from last time (fast, stays on the same piece of road); without it the whole neighbourhood is searched. y picks between two levels. */
  nearest(x, z, hint = -1, out = {}, y = null) {
    const i = hint < 0 && y === null ? this._closest(x, z) : this._search(x, z, hint, y),
      a = this._i(i - 1),
      b = this._i(i + 1)
    let tx = this.x[b] - this.x[a],
      tz = this.z[b] - this.z[a]
    const l = Math.hypot(tx, tz) || 1
    tx /= l
    tz /= l
    const dx = x - this.x[i],
      dz = z - this.z[i],
      along = dx * tx + dz * tz
    out.i = i
    out.s = i * this.ds + along
    out.d = dx * tz - dz * tx
    out.w = this.w[i]
    out.dist = Math.sqrt(dx * dx + dz * dz)
    const f = along / this.ds,
      j = this._i(i + Math.sign(f || 1)),
      t = Math.min(1, Math.abs(f))
    out.y = lerp(this.y[i], this.y[j], t) + Math.tan(this.bank[i]) * clamp(out.d, -this.w[i], this.w[i])
    out.yaw = this.yaw[i]
    out.k = this.k[i]
    out.kind = this.kinds[this.kind[i]]
    return out
  }
  pack() {
    const o = { points: this.points, closed: this.closed }
    return o
  } // small: rebuilt on the other side of the worker
  static from(o) {
    return new Road(o.points, { closed: o.closed })
  }
}
