import { clamp, lerp, smooth } from '../core/math.js'
import { HCELL, SURFACES } from '../kit/world.js'

const GRIP = { asphalt: 1, cobble: 0.96, concrete: 1, plaza: 0.97, wood: 0.92, gravel: 0.74, grass: 0.66, sand: 0.58, water: 0.4 },
  DRAG = { asphalt: 0, cobble: 0.1, concrete: 0, plaza: 0, wood: 0.1, gravel: 1.4, grass: 2.0, sand: 3.2, water: 14 }
/** What only the wheels feel, in metres: how rough each surface is, and the low kerb along the edge of a paved road. */
const ROUGH = {
    asphalt: 0.00015,
    cobble: 0.0008,
    concrete: 0.00015,
    plaza: 0.0004,
    wood: 0.0006,
    gravel: 0.0011,
    grass: 0.0014,
    sand: 0.0012,
    water: 0
  },
  KERB = 0.022,
  PAVED = { asphalt: 1, cobble: 1, concrete: 1, plaza: 1 }

/** What is left of the grip in pouring rain, and in deep snow, where it hardly matters any more what lies underneath. */
const RAIN = 0.76,
  SNOW = 0.52,
  /** Snow holds the wheels back a little, and more beside the road, where nobody has driven yet. */
  DEEP = 0.5
/** Size of a cell in the map of roofs, in metres. */
const TILE = 3

/** What is under a point: the road exactly where there is road (also on bridges), the land everywhere else. */
export class Ground {
  constructor(data, road) {
    this.d = data
    this.road = road
    /** The weather underfoot, 0 to 1. Whoever makes it rain or snow says so here. */
    this.wet = 0
    this.snow = 0
    this.ramps = null // whatever stands on the road for a while: src/race/ramps.js puts itself here
    this.q = {}
    this.bridge = new Uint8Array(road.n)
    for (const [a, b] of data.bridges || [])
      for (let i = 0; i < road.n; i++) {
        const s = i * road.ds
        if (a <= b ? s >= a && s <= b : s >= a || s <= b) this.bridge[i] = 1
      }
    const n = road.n,
      end = (i) => (road.closed ? (i + n) % n : clamp(i, 0, n - 1))
    this.tx = new Float64Array(n)
    this.tz = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const a = end(i - 1),
        b = end(i + 1),
        x = road.x[b] - road.x[a],
        z = road.z[b] - road.z[a],
        l = Math.hypot(x, z) || 1
      this.tx[i] = x / l
      this.tz[i] = z / l
    } // the way the road goes at each sample
    const slope = (v) => Float64Array.from(v, (_, i) => (v[end(i + 1)] - v[end(i - 1)]) / 2)
    this.tan = Float64Array.from(road.bank, Math.tan)
    this.dy = slope(road.y)
    this.dtan = slope(this.tan)
    const T = [...road.kinds, ...SURFACES],
      pick = (t, z) => Float64Array.from(T, (k) => t[k] ?? z)
    this.names = T
    this.grips = pick(GRIP, 0.8)
    this.drags = pick(DRAG, 1)
    this.rough = pick(ROUGH, 0)
    this.kerbs = pick(PAVED, 0)
    if (data.solids) this._roofs()
  }
  /** A coarse map of the tops of everything big that stands on the ground, for whoever flies over it. Arches, bunting and bridges hang high above the road: one flies under those, so they are left out. */
  _roofs() {
    const D = this.d,
      S = D.solids,
      w = (this.rw = Math.ceil((D.nx * 64) / TILE) + 1),
      h = (this.rh = Math.ceil((D.nz * 64) / TILE) + 1),
      tops = (this.tops = new Float32Array(w * h).fill(-1e9)),
      stands = new Uint8Array(D.objects)
    for (let i = 1; i < D.objects; i++) {
      const o = i * 16,
        x = S[o],
        z = S[o + 1],
        hx = S[o + 2] + 1.2,
        hz = S[o + 3] + 1.2,
        land = this.land(x, z)
      // solid, not something you would brush aside, tall enough to matter, and standing on the ground or on something that does
      if (!(S[o + 11] & 1) || S[o + 7] < 7 || S[o + 6] < land + 0.8 || (S[o + 5] > land + 3.5 && !stands[S[o + 10]])) continue
      stands[i] = 1
      const c = Math.cos(S[o + 4]),
        s = Math.sin(S[o + 4]),
        r = Math.hypot(hx, hz)
      for (let b = Math.max(0, Math.floor((z - r - D.z0) / TILE)); b <= Math.min(h - 1, (z + r - D.z0) / TILE); b++)
        for (let a = Math.max(0, Math.floor((x - r - D.x0) / TILE)); a <= Math.min(w - 1, (x + r - D.x0) / TILE); a++) {
          const dx = D.x0 + (a + 0.5) * TILE - x,
            dz = D.z0 + (b + 0.5) * TILE - z
          if (Math.abs(dx * c - dz * s) < hx + TILE / 2 && Math.abs(dx * s + dz * c) < hz + TILE / 2)
            tops[b * w + a] = Math.max(tops[b * w + a], S[o + 6])
        }
    }
  }
  /** How much of a dry day's grip the weather leaves. Drivers who look ahead ask this. */
  get hold() {
    return lerp(lerp(1, RAIN, this.wet), SNOW, this.snow)
  }
  /** Height of the roof at x z, or -1e9 where there is none. */
  roof(x, z) {
    const a = Math.floor((x - this.d.x0) / TILE),
      b = Math.floor((z - this.d.z0) / TILE)
    return this.tops && a >= 0 && b >= 0 && a < this.rw && b < this.rh ? this.tops[b * this.rw + a] : -1e9
  }
  land(x, z) {
    const D = this.d,
      fx = clamp((x - D.x0) / HCELL, 0, D.hw - 1.001),
      fz = clamp((z - D.z0) / HCELL, 0, D.hh - 1.001),
      i = fx | 0,
      j = fz | 0,
      u = fx - i,
      v = fz - j,
      k = j * D.hw + i,
      h = D.h
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + D.hw] * (1 - u) + h[k + D.hw + 1] * u) * v
  }
  _surf(x, z) {
    const D = this.d,
      i = clamp(Math.round((x - D.x0) / HCELL), 0, D.hw - 1),
      j = clamp(Math.round((z - D.z0) / HCELL), 0, D.hh - 1)
    return D.surf[j * D.hw + i]
  }
  surface(x, z) {
    return SURFACES[this._surf(x, z)]
  }
  /**
   * The road sample nearest to a point, starting from a good guess i. First a look a few metres each way, where height counts too: that keeps a car on its own level where one road crosses over another.
   * Then it walks to the closest sample as seen from above, so that the height under a wheel is right on a steep hill as well. near = true: the guess is at most a car's length off (a wheel, when the middle of the car is known), so walking is enough. -1: more than 30 m off.
   */
  _find(x, z, y, i, near) {
    const R = this.road,
      X = R.x,
      Y = R.y,
      Z = R.z,
      n = R.n,
      closed = R.closed
    let dx, dy, dz, best
    if (!near) {
      dx = x - X[i]
      dy = y - Y[i]
      dz = z - Z[i]
      best = dx * dx + dz * dz + dy * dy * 9
      for (let k = -12, c = i; k <= 12; k += 4) {
        let j = c + k
        j = closed ? (j < 0 ? j + n : j >= n ? j - n : j) : j < 0 ? 0 : j >= n ? n - 1 : j
        dx = x - X[j]
        dy = y - Y[j]
        dz = z - Z[j]
        const q = dx * dx + dz * dz + dy * dy * 9
        if (q < best) {
          best = q
          i = j
        }
      }
    }
    dx = x - X[i]
    dz = z - Z[i]
    best = dx * dx + dz * dz
    for (let dir = 1; dir >= -1; dir -= 2)
      for (let g = 0; g < 40; g++) {
        let j = i + dir
        if (closed) j = j < 0 ? j + n : j >= n ? j - n : j
        else if (j < 0 || j >= n) break
        dx = x - X[j]
        dz = z - Z[j]
        const q = dx * dx + dz * dz
        if (q >= best) break
        best = q
        i = j
      }
    return best > 900 ? -1 : i
  }
  /** From sample p to the next one q, u of the way along: a curve, not a straight line, so that a crest is round. (With straight lines the springs feel a kink every metre.) */
  _curve(v, m, p, q, u) {
    const a = v[p],
      b = v[q] - a,
      m0 = m[p],
      m1 = m[q]
    return a + u * (m0 + u * (3 * b - 2 * m0 - m1 + u * (m0 + m1 - 2 * b)))
  }
  /** out: y, flat (the same without ramps), ramp (standing on one), surf, grip, drag, on (on the road), s d w (road coordinates), i (hint for next time), yaw k of the road. y: 40 cm above whoever asks. near: see _find */
  at(x, z, y, hint, out, near = false) {
    const R = this.road,
      n = R.n
    let i = hint >= 0 ? this._find(x, z, y, hint, near) : -1
    if (i < 0) {
      i = R.nearest(x, z, hint, this.q, y).i
      const j = this._find(x, z, y, i, true)
      if (j >= 0) i = j
    }
    // between which two samples, and how far along from one to the other (t)? Measured from both ends, because in a bend the outer lane is longer than the inner one. Then the height has no steps, whichever of the two is nearer.
    const { tx, tz } = this,
      dx = x - R.x[i],
      dz = z - R.z[i],
      along = dx * tx[i] + dz * tz[i],
      d = dx * tz[i] - dz * tx[i],
      j = along < 0 ? (i > 0 ? i - 1 : R.closed ? n - 1 : 0) : i < n - 1 ? i + 1 : R.closed ? 0 : n - 1,
      past = (x - R.x[j]) * tx[j] + (z - R.z[j]) * tz[j]
    const t = along * past < 0 ? along / (along - past) : Math.min(1, Math.abs(along) / R.ds),
      w = R.w[i] + (R.w[j] - R.w[i]) * t,
      p = along < 0 ? j : i,
      q = along < 0 ? i : j,
      u = along < 0 ? 1 - t : t,
      ry = this._curve(R.y, this.dy, p, q, u) + this._curve(this.tan, this.dtan, p, q, u) * clamp(d, -w, w)
    const e = Math.max(Math.abs(d), Math.sqrt(dx * dx + dz * dz) * 0.999) - w / 2,
      br = this.bridge[i]
    let gy,
      on = false
    if (br) {
      if (e < 0.4 && y > ry - 2.5) {
        gy = ry
        on = true
      } else gy = this.land(x, z)
    } else if (e < 0.05) {
      gy = ry
      on = true
    } else if (e < 2.4) gy = lerp(ry, this.land(x, z), smooth(0.05, 2.4, e))
    else gy = this.land(x, z)
    const k = on || (e < 0.6 && !br) ? R.kind[i] : R.kinds.length + this._surf(x, z)
    out.y = out.flat = gy
    out.ramp = false
    out.surf = this.names[k]
    out.kind = k
    out.grip = this.grips[k]
    out.drag = this.drags[k]
    if (this.wet || this.snow) {
      out.grip = lerp(out.grip * lerp(1, RAIN, this.wet), SNOW, this.snow)
      out.drag = lerp(out.drag, on ? DEEP * 0.4 : DEEP, this.snow)
    }
    out.on = on
    out.s = (along < 0 ? i - t : i + t) * R.ds
    out.d = d
    out.w = w
    out.i = i
    out.yaw = R.yaw[i]
    out.k = R.k[i]
    out.edge = e
    out.roadY = ry
    if (this.ramps) this.ramps.raise(x, z, y, out)
    return out
  }
  /** How much a wheel at this spot is lifted by stones, planks, tufts or the kerb: o.bump, in metres. o: what at() said about the spot. The pattern belongs to the place, so the same line over the same stones always feels the same. */
  bump(x, z, o) {
    if (o.ramp) {
      o.bump = 0
      return
    }
    const r = this.rough[o.kind] * (1 - 0.75 * this.snow)
    let h = r ? r * (Math.sin(x * 3.1 + Math.sin(z * 1.3) * 1.7) + Math.sin(z * 3.7 - x * 1.9) + Math.sin((x + z) * 2.3 + 1.1) * 0.7) : 0
    if (o.edge > -0.62 && o.edge < 0.2 && this.kerbs[o.kind] && !this.bridge[o.i])
      h += KERB * (1 - 0.75 * this.snow) * smooth(-0.62, -0.4, o.edge) * (1 - smooth(-0.05, 0.2, o.edge))
    o.bump = h
  }
}
