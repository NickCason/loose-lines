import { clamp } from '../core/math.js'
import { OBJ_TEX } from '../kit/world.js'

/**
 * Things in the drawing that move by themselves: a crane that swings, a bell, a cat that stretches when you pass.
 * Each is a pure function of the clock (and of when something set it off), written in the map: movers: { swing: (t, since, p, o) => { o.yaw = ... } }.
 * So slow motion, replays and UNDO need nothing extra: a trigger is one entry in a list, and rewinding forgets it.
 */
export class Movers {
  constructor(data, page, solids, own = {}) {
    const fns = {
      ...own,
      _nib: (t, since, p, o) => {
        o.yaw = t * 2.1 + p.a
        o.y = Math.sin(t * 2.3 + p.a) * 0.14
      }
    }
    this.tex = data.tex
    this.page = page
    this.solids = solids
    this.log = []
    this.events = []
    this.list = (data.movers || [])
      .filter((m) => fns[m.key])
      .map((m) => ({
        ...m,
        fn: fns[m.key],
        at: -1,
        pv: m.ids.map((i) => {
          const k = i * OBJ_TEX * 4,
            t = data.tex
          return [t[k], t[k + 2] + t[k + 5] * 0.5, t[k + 1]]
        }),
        o: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 },
        q: [0, 0, 0, 1],
        cd: 0
      }))
    this.missing = [...new Set((data.movers || []).filter((m) => !fns[m.key]).map((m) => m.key))]
    if (this.missing.length) console.warn('no mover function for', this.missing.join(', '))
  }
  _eval(m, t) {
    const o = m.o
    o.x = o.y = o.z = o.yaw = o.pitch = o.roll = 0
    m.fn(t, m.at < 0 ? -1 : t - m.at, m.p || 0, o)
    const a = Math.sin(o.yaw / 2),
      b = Math.cos(o.yaw / 2),
      c = Math.sin(o.pitch / 2),
      d = Math.cos(o.pitch / 2),
      e = Math.sin(o.roll / 2),
      f = Math.cos(o.roll / 2),
      q = m.q
    q[0] = b * c * f + a * d * e
    q[1] = a * d * f - b * c * e
    q[2] = b * d * e - a * c * f
    q[3] = b * d * f + a * c * e
    return o
  }
  /** Where point p of mover m is now. */
  _at(m, p, out) {
    const q = m.q,
      P = m.pivot,
      x = p[0] - P[0],
      y = p[1] - P[1],
      z = p[2] - P[2],
      tx = 2 * (q[1] * z - q[2] * y),
      ty = 2 * (q[2] * x - q[0] * z),
      tz = 2 * (q[0] * y - q[1] * x)
    out[0] = P[0] + x + q[3] * tx + q[1] * tz - q[2] * ty + m.o.x
    out[1] = P[1] + y + q[3] * ty + q[2] * tx - q[0] * tz + m.o.y
    out[2] = P[2] + z + q[3] * tz + q[0] * ty - q[1] * tx + m.o.z
    return out
  }
  /** Between physics steps: has a car set something off, or run into something moving? A trigger's sound may come late (after: seconds); beat: { every, at, sound, r } is a sound on the clock, for whoever is within r metres. */
  step(t, cars) {
    const was = this.was ?? t,
      me = cars[0]
    this.was = t
    const on = t > was && t - was < 0.2
    for (const m of this.list) {
      const late = m.trigger?.after,
        b = m.beat
      if (on && late && m.at >= 0 && was - m.at < late && t - m.at >= late)
        this.events.push({ type: 'trigger', m, x: m.trigger.x, y: me.y + 2, z: m.trigger.z, sound: m.trigger.sound, score: 0 })
      if (
        on &&
        b &&
        Math.floor((t - b.at) / b.every) !== Math.floor((was - b.at) / b.every) &&
        Math.hypot(me.x - m.pivot[0], me.z - m.pivot[2]) < b.r
      )
        this.events.push({ type: 'trigger', m, x: m.pivot[0], y: m.pivot[1], z: m.pivot[2], sound: b.sound, score: 0 })
      if (m.trigger && m.at < 0) {
        const g = m.trigger
        for (let k = 0; k < (g.any ? cars.length : 1); k++) {
          const c = cars[k]
          if (
            Math.hypot(c.x - g.x, c.z - g.z) < g.r &&
            Math.abs(c.y - (g.y ?? c.y)) < 8 &&
            c.speed > (g.speed || 0) &&
            (!g.slide || c.slide)
          ) {
            m.at = t
            this.log.push({ t, m })
            this.events.push({
              type: 'trigger',
              m,
              x: g.x,
              y: c.y + 2,
              z: g.z,
              sound: g.after ? null : g.sound,
              pop: g.pop,
              score: g.score || 0
            })
            break
          }
        }
      } else if (m.trigger?.again && m.at >= 0 && t - m.at > m.trigger.again) {
        this.log.push({ t, m, was: m.at })
        m.at = -1
      }
      if (!m.hit) continue
      const h = m.hit
      this._eval(m, t)
      this._at(m, h.at || m.pivot, _p)
      for (let k = 0; k < cars.length; k++) {
        const c = cars[k],
          dx = c.x - _p[0],
          dz = c.z - _p[2],
          d = Math.hypot(dx, dz),
          r = h.r + 1.1
        if (d > r || Math.abs(c.y + 0.6 - _p[1]) > (h.h ?? 2.5) || d < 1e-3) continue
        const nx = dx / d,
          nz = dz / d,
          vn = -(c.vx * nx + c.vz * nz)
        if (h.hp && c.speed > h.hp && !this.solids.broken[m.ids[0]]) {
          for (const i of m.ids) this.solids.smash(i, t, [_p[0], _p[1], _p[2]], [c.vx, 3, c.vz], k)
          continue
        }
        if (this.solids.broken[m.ids[0]]) continue
        c.x += nx * (r - d)
        c.z += nz * (r - d)
        if (vn > 0) {
          c.vx += nx * vn * 1.25
          c.vz += nz * vn * 1.25
          if (t - m.cd > 0.4) {
            m.cd = t
            this.events.push({ type: 'bump', x: _p[0], y: _p[1], z: _p[2], kind: h.kind || 'metal', strength: clamp(vn / 16), by: k })
          }
        }
      }
    }
  }
  /** Once a frame: put everything where the clock says. all: also what is too far from x z to matter while driving (the flip-book looks from anywhere). */
  frame(t, x, z, all = false) {
    const T = this.tex
    for (const m of this.list) {
      if (!all && !m.always && Math.hypot(m.pivot[0] - x, m.pivot[2] - z) > (m.range || 260)) continue
      this._eval(m, t)
      const q = m.q
      for (let j = 0; j < m.ids.length; j++) {
        const i = m.ids[j]
        if (this.solids.broken[i]) continue
        const k = i * OBJ_TEX * 4,
          pv = m.pv[j]
        this._at(m, pv, _p)
        T[k + 3] = 2
        T[k + 16] = q[0]
        T[k + 17] = q[1]
        T[k + 18] = q[2]
        T[k + 19] = q[3]
        T[k + 20] = _p[0] - pv[0]
        T[k + 21] = _p[1] - pv[1]
        T[k + 22] = _p[2] - pv[2]
        this.page.touch(i)
      }
    }
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) {
      const e = this.log.pop()
      e.m.at = e.was ?? -1
    }
  }
  reset() {
    for (const m of this.list) {
      m.at = -1
      m.cd = 0
    }
    this.log.length = 0
    this.events.length = 0
  }
}
const _p = [0, 0, 0]
