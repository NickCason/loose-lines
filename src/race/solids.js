import { clamp, hash2 } from '../core/math.js'
import { KIND, OBJ_TEX } from '../kit/world.js'

const KNAME = Object.keys(KIND),
  C = 8,
  CIRC = [1.36, 0, -1.36],
  CR = 0.98,
  MAXB = 40
const AX = new Float64Array(3),
  AY = new Float64Array(3),
  AZ = new Float64Array(3)
/** o = quaternion q applied to (x, y, z) */
function turn(q, x, y, z, o) {
  const tx = 2 * (q[1] * z - q[2] * y),
    ty = 2 * (q[2] * x - q[0] * z),
    tz = 2 * (q[0] * y - q[1] * x)
  o[0] = x + q[3] * tx + q[1] * tz - q[2] * ty
  o[1] = y + q[3] * ty + q[2] * tx - q[0] * tz
  o[2] = z + q[3] * tz + q[0] * ty - q[1] * tx
}
/** Turn quaternion q by angular velocity w (world axes) for dt. */
function spin(q, wx, wy, wz, dt) {
  const h = dt * 0.5,
    [x, y, z, w] = q,
    a = x + h * (wx * w + wy * z - wz * y),
    b = y + h * (wy * w + wz * x - wx * z),
    c = z + h * (wz * w + wx * y - wy * x),
    d = w - h * (wx * x + wy * y + wz * z),
    l = 1 / Math.hypot(a, b, c, d)
  q[0] = a * l
  q[1] = b * l
  q[2] = c * l
  q[3] = d * l
}
/**
 * Everything a car can touch. Breaking is an entry in a table (when, where, how hard): the drawing works out the rest from the clock.
 * That is why slow motion and UNDO cost nothing: to un-break a house, forget that it was hit.
 */
export class Solids {
  constructor(data, page, ground) {
    this.d = data
    this.page = page
    this.ground = ground
    const n = data.objects,
      S = data.solids
    this.broken = new Uint8Array(n)
    this.log = []
    this.kids = new Map()
    this.grid = new Map()
    this.events = []
    this.bodies = []
    this.count = 0
    for (let i = 1; i < n; i++) {
      const on = S[i * 16 + 10]
      if (on) (this.kids.get(on) || this.kids.set(on, []).get(on)).push(i)
      if (S[i * 16 + 11] & 1) this._put(i, S[i * 16], S[i * 16 + 1], S[i * 16 + 2], S[i * 16 + 3], S[i * 16 + 4])
    }
    this.walls = data.walls.map((w) => ({
      x: w.x,
      z: w.z,
      hx: (w.w ?? w.r * 2) / 2,
      hz: (w.d ?? w.r * 2) / 2,
      c: Math.cos(w.yaw || 0),
      s: Math.sin(w.yaw || 0),
      r: w.r || 0,
      y0: w.y0,
      y1: w.y1
    }))
    this.walls.forEach((w, i) => this._put(-1 - i, w.x, w.z, w.hx, w.hz, Math.atan2(w.s, w.c)))
    this.stamp = 0
  }
  _put(i, x, z, hx, hz, yaw) {
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw)),
      ex = hx * c + hz * s,
      ez = hx * s + hz * c
    for (let a = Math.floor((x - ex) / C); a <= Math.floor((x + ex) / C); a++)
      for (let b = Math.floor((z - ez) / C); b <= Math.floor((z + ez) / C); b++) {
        const k = a * 8192 + b,
          l = this.grid.get(k)
        l ? l.push(i) : this.grid.set(k, [i])
      }
  }
  name(i) {
    return this.d.names[this.d.nameId[i]] || ''
  }
  kind(i) {
    return KNAME[this.d.solids[i * 16 + 9]]
  }
  /** Break object i now: hit = [x,y,z] where, imp = [x,y,z] how hard. What stood on it comes down. */
  smash(i, time, hit, imp, by = 0) {
    if (this.broken[i]) return
    const D = this.d,
      t = D.tex,
      k = i * OBJ_TEX * 4,
      S = D.solids
    this.broken[i] = 1
    t[k + 3] = t[k + 3] >= 2 ? 3 : 1
    t[k + 8] = time
    t[k + 9] = hit[0]
    t[k + 10] = hit[1]
    t[k + 11] = hit[2]
    t[k + 12] = imp[0]
    t[k + 13] = imp[1]
    t[k + 14] = imp[2]
    t[k + 15] = 0
    this.page?.touch(i)
    this.log.push({ t: time, i, a: 0, by })
    this.count++
    this.events.push({
      type: 'break',
      i,
      kind: this.kind(i),
      name: this.name(i),
      score: S[i * 16 + 12],
      group: S[i * 16 + 13],
      x: S[i * 16],
      y: S[i * 16 + 14],
      z: S[i * 16 + 1],
      size: Math.max(S[i * 16 + 2], S[i * 16 + 3]) * 2,
      by,
      fall: 0
    })
    this._drop(i, time, imp, by, 1)
    if (this.page) this.page.shadowDirty = true
  }
  /** Whatever can be broken within r metres goes, the nearest first. power: how fast a car would have to be (m/s) to do the same. most: no more than so many. by: who gets the points for it; -1 is nobody. */
  blast(t, { x, y = null, z, r, power = 14, most = Infinity }, by = -1) {
    const S = this.d.solids,
      seen = new Set(),
      from = this.log.length,
      near = []
    for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++)
      for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++)
        for (const i of this.grid.get(a * 8192 + b) || []) {
          if (i <= 0 || this.broken[i] || seen.has(i)) continue
          seen.add(i)
          const o = i * 16,
            dx = S[o] - x,
            dz = S[o + 1] - z,
            far = Math.hypot(dx, dz) || 1,
            d = Math.max(0, far - Math.max(S[o + 2], S[o + 3]) * 0.7)
          if (d > r || S[o + 7] > power || (y !== null && (S[o + 6] < y - r || S[o + 5] > y + r))) continue
          near.push({ i, o, dx, dz, far, d })
        }
    near.sort((a, b) => a.d - b.d)
    for (const { i, o, dx, dz, far, d } of near.slice(0, most)) {
      if (this.broken[i]) continue // it stood on something that has gone just before it
      const k = 1 - d / r,
        v = 8 + 12 * k,
        at = t + d * 0.015
      if (S[o + 11] & 4)
        this.toss(
          i,
          at,
          (dx / far) * v,
          5 + 6 * k,
          (dz / far) * v,
          (hash2(i, 3) - 0.5) * 14,
          (hash2(i, 5) - 0.5) * 9,
          (hash2(i, 7) - 0.5) * 14,
          by
        )
      else this.smash(i, at, [x, y ?? S[o + 5], z], [(dx / far) * v, 6 + 8 * k, (dz / far) * v], by)
    }
    for (let k = from; k < this.log.length; k++) this.log[k].t = t // it happened now, however late it shows: an UNDO takes back all of it or nothing
  }
  _drop(i, time, imp, by, lev) {
    const kids = this.kids.get(i)
    if (!kids || lev > 14) return
    const D = this.d,
      t = D.tex,
      S = D.solids
    for (const j of kids) {
      if (this.broken[j]) {
        this._drop(j, time, imp, by, lev + 1)
        continue
      }
      this.broken[j] = 1
      const k = j * OBJ_TEX * 4,
        drop = Math.max(0.05, t[k + 2] - t[k + 6] - 0.4),
        at = time + 0.05 + lev * 0.045 + hash2(j, 3) * 0.05
      t[k + 3] = 1
      t[k + 8] = at
      t[k + 9] = t[k]
      t[k + 10] = t[k + 2] - 0.5
      t[k + 11] = t[k + 1]
      t[k + 12] = imp[0] * 0.18
      t[k + 13] = 1
      t[k + 14] = imp[2] * 0.18
      t[k + 15] = drop
      this.page?.touch(j)
      this.log.push({ t: time, i: j, a: 0, by })
      this.events.push({
        type: 'break',
        i: j,
        kind: this.kind(j),
        name: '',
        score: Math.round(S[j * 16 + 12] * 0.6),
        group: S[j * 16 + 13],
        x: S[j * 16],
        y: t[k + 6] + 0.5,
        z: S[j * 16 + 1],
        size: Math.max(S[j * 16 + 2], S[j * 16 + 3]) * 2,
        by,
        fall: at - time + Math.sqrt((2 * drop) / 15)
      })
      this._drop(j, time, imp, by, lev + 1)
    }
  }
  /** Send object i tumbling whole. What stood on it tumbles after it, or comes down if it is not the tumbling kind. */
  toss(i, time, vx, vy, vz, wx, wy, wz, by = 0) {
    if (this.broken[i]) return
    this.broken[i] = 2
    const S = this.d.solids,
      o = i * 16,
      k = i * OBJ_TEX * 4,
      t = this.d.tex
    if (this.bodies.length >= MAXB) this.bodies.shift().end ??= time
    const hy = (S[o + 6] - S[o + 5]) / 2
    const b = {
      i,
      t: time,
      x: S[o],
      y: S[o + 5] + hy,
      z: S[o + 1],
      ox: t[k],
      oy: t[k + 2] + t[k + 5] / 2,
      oz: t[k + 1],
      hx: S[o + 2],
      hy,
      hz: S[o + 3],
      yaw: S[o + 4],
      vx,
      vy,
      vz,
      wx,
      wy,
      wz,
      q: [0, 0, 0, 1],
      sleep: 0,
      rest: false
    }
    b.from = { ...b, q: [0, 0, 0, 1] }
    this.bodies.push(b)
    t[k + 3] = 2
    t[k + 16] = t[k + 17] = t[k + 18] = 0
    t[k + 19] = 1
    t[k + 20] = t[k + 21] = t[k + 22] = 0
    this.page?.touch(i)
    this.log.push({ t: time, i, a: 1, by, b })
    if (this.page) this.page.shadowDirty = true
    for (const j of this.kids.get(i) || [])
      if (!this.broken[j] && S[j * 16 + 11] & 4)
        this.toss(
          j,
          time,
          vx * (0.35 + 0.3 * hash2(j, 4)),
          vy * 0.3 + 0.6,
          vz * (0.35 + 0.3 * hash2(j, 6)),
          wx * 0.5,
          (hash2(j, 8) - 0.5) * 5,
          wz * 0.5,
          by
        )
    this._drop(i, time, [vx, vy, vz], by, 1)
    this.events.push({
      type: 'toss',
      i,
      kind: this.kind(i),
      name: this.name(i),
      score: S[o + 12],
      x: S[o],
      y: S[o + 14],
      z: S[o + 1],
      by,
      size: Math.max(S[o + 2], S[o + 3]) * 2
    })
  }
  /** t: the clock now. b.first: when it was first moved, b.end: when it came to rest. */
  bodiesStep(dt, t) {
    for (const b of this.bodies) {
      if (b.rest) continue
      b.first ??= t
      this.roll(b, dt, this.events)
      if (b.rest) b.end = t
      this.lay(b)
    }
  }
  /** Write where body b is into the drawing. */
  lay(b) {
    const k = b.i * OBJ_TEX * 4,
      t = this.d.tex
    t[k + 16] = b.q[0]
    t[k + 17] = b.q[1]
    t[k + 18] = b.q[2]
    t[k + 19] = b.q[3]
    t[k + 20] = b.x - b.ox
    t[k + 21] = b.y - b.oy
    t[k + 22] = b.z - b.oz
    this.page?.touch(b.i)
  }
  /** Put body b where it was at time t, by throwing it again. */
  rollTo(b, t, dt = 1 / 60) {
    Object.assign(b, b.from, { q: [0, 0, 0, 1] })
    b.end = undefined
    if (b.first === undefined) return
    const n = Math.min(1200, Math.floor((t - b.first) / dt + 1.01))
    for (let k = 0; k < n; k++) {
      this.roll(b, dt)
      if (b.rest) {
        b.end = b.first + k * dt
        return
      }
    }
  }
  /** One step of a tumble. Nothing but the ground touches it, so the same throw always ends the same way. */
  roll(b, dt, events) {
    b.vy -= 19 * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.z += b.vz * dt
    spin(b.q, b.wx, b.wy, b.wz, dt)
    // the box's three axes in the world; how far down it reaches decides when it touches the ground
    const cy = Math.cos(b.yaw),
      sy = Math.sin(b.yaw)
    turn(b.q, cy, 0, -sy, AX)
    turn(b.q, 0, 1, 0, AY)
    turn(b.q, sy, 0, cy, AZ)
    const x = Math.abs(AX[1]),
      y = Math.abs(AY[1]),
      z = Math.abs(AZ[1]),
      reach = x * b.hx + y * b.hy + z * b.hz,
      g = this.ground.land(b.x, b.z)
    if (b.y - reach < g) {
      const fall = -b.vy
      b.y = g + reach
      if (fall > 0.5) {
        b.vy = fall * 0.36
        b.vx *= 0.72
        b.vz *= 0.72
        b.wx = b.wx * 0.6 + (b.vz / Math.max(0.2, reach)) * 0.4
        b.wz = b.wz * 0.6 - (b.vx / Math.max(0.2, reach)) * 0.4
        b.wy *= 0.7
        if (fall > 2.5) events?.push({ type: 'knock', kind: this.kind(b.i), x: b.x, y: b.y, z: b.z, strength: clamp(fall / 12), by: -1 })
      } else {
        // lying down: friction, and a pull toward resting flat on the nearest side
        b.vy = 0
        const k = Math.exp(-5 * dt),
          up = x > y && x > z ? AX : y > z ? AY : AZ,
          sg = Math.sign(up[1]) || 1,
          m = Math.exp(-7 * dt)
        b.vx *= k
        b.vz *= k
        b.wx = (b.wx - up[2] * sg * 40 * dt) * m
        b.wz = (b.wz + up[0] * sg * 40 * dt) * m
        b.wy *= k
        b.sleep = Math.hypot(b.vx, b.vz) < 0.2 && Math.hypot(b.wx, b.wy, b.wz) < 0.3 ? b.sleep + dt : 0
        if (b.sleep > 0.4) b.rest = true
      }
    }
  }
  /** Car against everything near it. Writes into this.events. by: 0 the player, 1.. a rival. */
  car(c, time, by = 0) {
    if (c.carried) return // (a child being helped out, see Car._lead)
    const S = this.d.solids,
      s = Math.sin(c.yaw),
      co = Math.cos(c.yaw),
      y0 = c.y + 0.12,
      y1 = c.y + 1.12
    this.stamp++
    let lost = 0
    for (let q = 0; q < 3; q++) {
      let px = c.x + s * CIRC[q],
        pz = c.z + co * CIRC[q]
      const l = this.grid.get(Math.floor(px / C) * 8192 + Math.floor(pz / C)),
        extra = [
          this.grid.get(Math.floor((px + CR) / C) * 8192 + Math.floor(pz / C)),
          this.grid.get(Math.floor((px - CR) / C) * 8192 + Math.floor(pz / C)),
          this.grid.get(Math.floor(px / C) * 8192 + Math.floor((pz + CR) / C)),
          this.grid.get(Math.floor(px / C) * 8192 + Math.floor((pz - CR) / C))
        ]
      for (let e = -1; e < 4; e++) {
        const list = e < 0 ? l : extra[e]
        if (!list || (e >= 0 && list === l)) continue
        for (const i of list) {
          let x,
            z,
            hx,
            hz,
            cs,
            sn,
            a,
            b,
            hp,
            drag,
            fl = 0,
            round = 0
          if (i > 0) {
            if (this.broken[i]) continue
            const o = i * 16
            a = S[o + 5]
            b = S[o + 6]
            if (a > y1 || b < y0) continue
            x = S[o]
            z = S[o + 1]
            hx = S[o + 2]
            hz = S[o + 3]
            cs = Math.cos(S[o + 4])
            sn = Math.sin(S[o + 4])
            hp = S[o + 7]
            drag = S[o + 8]
            fl = S[o + 11]
            round = fl & 2
          } else {
            const w = this.walls[-1 - i]
            if (w.y0 > y1 || w.y1 < y0) continue
            x = w.x
            z = w.z
            hx = w.hx
            hz = w.hz
            cs = w.c
            sn = w.s
            hp = 1e6
            drag = 0
            round = w.r
          }
          const dx = px - x,
            dz = pz - z
          let nx, nz, pen
          if (round) {
            const r = Math.max(hx, hz),
              d = Math.hypot(dx, dz)
            if (d > r + CR) continue
            nx = d > 1e-4 ? dx / d : 1
            nz = d > 1e-4 ? dz / d : 0
            pen = r + CR - d
          } else {
            const u = dx * cs - dz * sn,
              v = dx * sn + dz * cs,
              qu = clamp(u, -hx, hx),
              qv = clamp(v, -hz, hz)
            let du = u - qu,
              dv = v - qv,
              d = Math.hypot(du, dv)
            if (d > CR) continue
            if (d < 1e-5) {
              const ex = hx - Math.abs(u),
                ez = hz - Math.abs(v)
              if (ex < ez) {
                du = Math.sign(u) || 1
                dv = 0
                pen = ex + CR
              } else {
                du = 0
                dv = Math.sign(v) || 1
                pen = ez + CR
              }
            } else {
              du /= d
              dv /= d
              pen = CR - d
            }
            nx = du * cs + dv * sn
            nz = -du * sn + dv * cs
          }
          const vn = -(c.vx * nx + c.vz * nz),
            sp = c.speed,
            eff = hp > 7 ? Math.max(vn, sp * 0.3) : Math.max(vn, sp * 0.8),
            hx1 = px - nx * CR,
            hz1 = pz - nz * CR
          if (fl & 4 && sp > 1.5) {
            const k = 0.75 + hash2(i, 1) * 0.5
            if (sp > 24 && hash2(i, 7) < 0.4) this.smash(i, time, [hx1, c.y + 0.5, hz1], [c.vx * 0.9, 3, c.vz * 0.9], by)
            else
              this.toss(
                i,
                time,
                c.vx * k - nx * 1.5,
                2.2 + sp * 0.16 * k,
                c.vz * k - nz * 1.5,
                -c.vz * 0.5 * k,
                (hash2(i, 2) - 0.5) * 12,
                c.vx * 0.5 * k,
                by
              )
            c.jolt = Math.max(c.jolt, 0.12)
            continue
          }
          if (eff >= hp && i > 0) {
            const heavy = c.T?.mass ?? 1,
              dr = Math.min(drag, Math.max(0, 0.42 - lost)) / heavy
            lost += dr
            c.vx *= 1 - dr
            c.vz *= 1 - dr
            c.yr += ((hash2(i, 5) - 0.5) * drag * 5) / heavy
            if (drag > 0.08) c.hv += (drag * 4) / heavy
            c.jolt = Math.min(1, c.jolt + 0.1 + (drag * 3) / heavy)
            this.smash(i, time, [hx1, c.y + 0.6, hz1], [c.vx * 1.15, 2.5 + sp * 0.1, c.vz * 1.15], by)
            continue
          }
          c.x += nx * pen
          c.z += nz * pen
          px += nx * pen
          pz += nz * pen
          if (vn > 0) {
            const e = 0.24,
              tx = -nz,
              tz = nx,
              vt = c.vx * tx + c.vz * tz,
              vt2 = vt * (1 - Math.min(0.3, 0.05 + (vn / (Math.abs(vt) + 6)) * 0.22))
            c.vx = tx * vt2 + nx * vn * e
            c.vz = tz * vt2 + nz * vn * e
            const arm = CIRC[q]
            c.yr = c.yr * 0.6 + clamp((co * nx - s * nz) * arm * vn * 0.16, -2.5, 2.5)
            this.events.push({
              type: vn > 2.5 ? 'bump' : 'scrape',
              i,
              x: hx1,
              y: c.y + 0.5,
              z: hz1,
              nx,
              nz,
              strength: clamp(vn / 18),
              kind: i > 0 ? this.kind(i) : 'stone',
              by,
              tail: q === 2
            })
            c.jolt = Math.max(c.jolt, clamp(vn / 14))
          }
        }
      }
    }
  }
  /** Is this point inside something big that can never break? (the camera asks; breakable walls are simply torn out of the picture) */
  inside(x, y, z) {
    const l = this.grid.get(Math.floor(x / C) * 8192 + Math.floor(z / C))
    if (!l) return false
    const S = this.d.solids
    for (const i of l) {
      if (i < 1 || this.broken[i]) continue
      const o = i * 16
      if (y < S[o + 5] - 0.2 || y > S[o + 6] + 0.2 || Math.max(S[o + 2], S[o + 3]) < 0.9 || S[o + 7] < 1e5) continue
      const c = Math.cos(S[o + 4]),
        s = Math.sin(S[o + 4]),
        dx = x - S[o],
        dz = z - S[o + 1]
      if (Math.abs(dx * c - dz * s) < S[o + 2] + 0.3 && Math.abs(dx * s + dz * c) < S[o + 3] + 0.3) return true
    }
    return false
  }
  /** Two cars touching: they share the push, and the heavier one gets the smaller share. */
  static pair(a, b) {
    const sa = Math.sin(a.yaw),
      ca = Math.cos(a.yaw),
      sb = Math.sin(b.yaw),
      cb = Math.cos(b.yaw),
      wa = a.T?.mass ?? 1,
      wb = b.T?.mass ?? 1,
      ka = (2 * wb) / (wa + wb),
      kb = (2 * wa) / (wa + wb)
    if (Math.abs(a.x - b.x) > 5.5 || Math.abs(a.z - b.z) > 5.5 || Math.abs(a.y - b.y) > 1.5) return 0
    let hit = 0
    for (const p of CIRC)
      for (const q of CIRC) {
        const dx = b.x + sb * q - a.x - sa * p,
          dz = b.z + cb * q - a.z - ca * p,
          d = Math.hypot(dx, dz)
        if (d > CR * 2 || d < 1e-4) continue
        const nx = dx / d,
          nz = dz / d,
          pen = (CR * 2 - d) / 2,
          vr = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
        a.x -= nx * pen * ka
        a.z -= nz * pen * ka
        b.x += nx * pen * kb
        b.z += nz * pen * kb
        if (vr > 0) {
          const j = vr * 0.62
          a.vx -= nx * j * ka
          a.vz -= nz * j * ka
          b.vx += nx * j * kb
          b.vz += nz * j * kb
          a.yr += clamp((sa * nz - ca * nx) * p * j * ka * 0.05, -1, 1)
          b.yr -= clamp((sb * nz - cb * nx) * q * j * kb * 0.05, -1, 1)
          hit = Math.max(hit, vr)
        }
      }
    return hit
  }
  /** UNDO: forget every hit after time t. */
  rewind(t) {
    let n = 0
    for (let k = this.log.length - 1; k >= 0 && this.log[k].t > t; k--) {
      const { i, a } = this.log.pop(),
        o = i * OBJ_TEX * 4
      if (a) {
        this.bodies = this.bodies.filter((b) => b.i !== i)
        this.broken[i] = 0
        this.d.tex[o + 3] = 0
      } else {
        const was = this.d.tex[o + 3] === 3
        this.broken[i] = 0
        this.d.tex[o + 3] = was ? 2 : 0
      }
      this.d.tex[o + 8] = -1
      this.page?.touch(i)
      n++
    }
    for (const b of this.bodies)
      if ((b.end ?? 1e9) > t) {
        this.rollTo(b, t)
        this.lay(b)
      }
    if (n && this.page) this.page.shadowDirty = true
    return n
  }
  /** A fresh sheet. */
  reset() {
    this.rewind(-1e9)
    this.log.length = 0
    this.bodies.length = 0
    this.count = 0
    this.events.length = 0
  }
}
