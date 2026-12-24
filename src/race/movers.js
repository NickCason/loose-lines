import { clamp, lerp, nearest } from '../core/math.js'
import { OBJ_TEX } from '../kit/world.js'

/**
 * Things in the drawing that move by themselves: a crane that swings, a bell, a cat that stretches when you pass.
 * Each is a pure function of the clock (and of when something set it off), written in the map: movers: { swing: (t, since, p, o) => { o.yaw = ... } }.
 * So slow motion, replays and UNDO need nothing extra: a trigger is one entry in a list, and rewinding forgets it.
 * Something big with many parts and many moods asks more: the fifth thing its function gets is this object. cues[name].at is when a named trigger went off (w.cue), me is where the player's car is drawn.
 */
export class Movers {
  constructor(data, page, solids, own = {}) {
    const fns = {
      ...own,
      _nib: (t, since, p, o) => {
        o.yaw = t * 2.1 + p.a
        o.y = Math.sin(t * 2.3 + p.a) * 0.14
      },
      _cue: () => {}
    }
    this.own = own
    this.tex = data.tex
    this.page = page
    this.solids = solids
    this.people = 1 // how many of the cars, from the first on, set off what waits for the player
    this.log = []
    this.events = []
    this.list = (data.movers || [])
      .filter((m) => fns[m.key])
      .map((m) => ({
        ...m,
        fn: fns[m.key],
        at: -1,
        then: NONE, // what the trigger set going, from the moment it goes off
        pv: m.ids.map((i) => {
          const k = i * OBJ_TEX * 4,
            t = data.tex
          return [t[k], t[k + 2] + t[k + 5] * 0.5, t[k + 1]]
        }),
        o: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 },
        q: [0, 0, 0, 1],
        cd: 0
      }))
    this.cues = {}
    for (const m of this.list) if (m.cue) this.cues[m.cue] = m
    this.busy = this.list.filter((m) => !m.wait)
    this.waiting = Object.values(this.cues)
      .map((cue) => ({ cue, now: '', list: this.list.filter((m) => m.wait && this.cues[m.wait[0]] === cue) }))
      .filter((g) => g.list.length)
    for (const g of this.waiting) {
      g.from = Math.min(...g.list.map((m) => m.wait[1]))
      g.to = Math.max(...g.list.map((m) => m.wait[2]))
    }
    this.todo = []
    this.missing = [...new Set((data.movers || []).filter((m) => !fns[m.key]).map((m) => m.key))]
    if (this.missing.length) console.warn('no mover function for', this.missing.join(', '))
  }
  _eval(m, t) {
    const o = m.o
    o.x = o.y = o.z = o.yaw = o.pitch = o.roll = 0
    m.fn(t, m.at < 0 ? -1 : t - m.at, m.p || 0, o, this)
    if (!o.yaw && !o.pitch && !o.roll) {
      // most of them only stand there, or only shift
      m.q[0] = m.q[1] = m.q[2] = 0
      m.q[3] = 1
      return o
    }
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
  /** Is this the moment for a trigger with lap: 'last', 'bell' (one lap before, for what needs a run-up) or lap: 2? unless: the name of a cue; once that has gone off, never. Session keeps .lap, .bell, .finale and .over up to date. */
  _due(g) {
    if (this.cues[g.unless]?.at >= 0) return false
    return g.lap === undefined || (!this.over && (g.lap === 'last' ? !!this.finale : g.lap === 'bell' ? !!this.bell : this.lap === g.lap))
  }
  /** Between physics steps: has a car set something off, or run into something moving? A trigger's sound may come late (after: seconds); beat: { every, at, sound, r } is a sound on the clock, for whoever is within r metres of where the thing was drawn, or, with here: true, of where it is now; reach: metres over which it grows softer; by instead of every and at: the name of a function in the map's movers, (t, since, p) => how often it has happened by then. */
  step(t, cars) {
    const was = this.was ?? t,
      far = ([x, , z]) => {
        const me = nearest(cars, this.people, x, z)
        return Math.hypot(me.x - x, me.z - z)
      },
      // how often it has sounded by the time t: by the clock, or by whatever a function of the map counts (by: its name)
      count = (b, m, t) => (b.by ? this.own[b.by](t, -1, m.p) : Math.floor((t - b.at) / b.every))
    this.was = t
    const on = t > was && t - was < 0.2
    for (const m of this.busy) {
      const b = m.beat,
        g = m.trigger
      if (on && m.at >= 0) {
        for (const d of m.then) if (was - m.at < d.after && t - m.at >= d.after) this._do(d, t, m, cars)
        if (g.toy) this._carry(g.toy, m, was - m.at, t - m.at, cars)
      }
      if (on && b && count(b, m, t) !== count(b, m, was)) {
        const p = b.here ? this._at(m, m.pivot, _p) : m.pivot,
          d = far(p)
        if (d < b.r && !(b.here && this.solids.broken[m.ids[0]]))
          this.events.push({
            type: 'trigger',
            m,
            x: p[0],
            y: p[1],
            z: p[2],
            sound: b.sound,
            vol: b.reach ? clamp(1.3 - d / b.reach, 0.12) : 1,
            score: 0
          })
      }
      if (g && (m.at < 0 || (g.keep && t - m.at > g.again)) && this._due(g)) {
        for (let k = 0; k < (g.any ? cars.length : this.people); k++) {
          const c = cars[k]
          if (
            Math.hypot(c.x - g.x, c.z - g.z) < g.r &&
            Math.abs(c.y - (g.y ?? c.y)) < (g.h ?? 8) &&
            c.speed > (g.speed || 0) &&
            (!g.slide || c.slide)
          ) {
            this.log.push({ t, m, was: m.at })
            m.at = t
            m.then = steps(g)
            this.events.push({
              type: 'trigger',
              m,
              x: g.x,
              y: c.y + 2,
              z: g.z,
              sound: g.after ? null : g.sound,
              pop: g.pop,
              score: g.score || 0,
              by: k
            })
            break
          }
        }
      } else if (g?.again && !g.keep && m.at >= 0 && t - m.at > g.again) {
        this.log.push({ t, m, was: m.at })
        m.at = -1
      }
      if (!m.hit) continue
      const h = m.hit
      if (h.lap && !this._due(h)) continue
      this._eval(m, t)
      this._at(m, h.at || m.pivot, _p)
      if (h.to) this._at(m, h.to, _e)
      for (let k = 0; k < cars.length; k++) {
        const c = cars[k],
          u = h.to ? along(c, _p, _e) : 0,
          dx = c.x - lerp(_p[0], _e[0], u),
          dz = c.z - lerp(_p[2], _e[2], u),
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
        if (h.swat) {
          this._swat(t, m, k, c, nx, nz)
          continue
        }
        c.x += nx * (r - d)
        c.z += nz * (r - d)
        if (h.slip) creep(c, _p, _e, h.slip)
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
  /** Set off the cue `name` from outside, as lightning does with 'struck'. Maps without such a cue take no notice. */
  fire(name, t) {
    const m = this.cues[name]
    if (!m) return
    this.log.push({ t, m, was: m.at })
    m.at = t
    m.then = steps(m.trigger)
  }
  /** One entry of what a trigger sets going. stomp: something enormous puts its foot down there, and cars near it hop. */
  _do(d, t, m, cars) {
    const me = nearest(cars, this.people, d.x, d.z),
      x = d.x,
      y = d.y ?? me.y,
      z = d.z,
      far = Math.hypot(x - me.x, z - me.z)
    if (d.blast) this.solids.blast(t, d.blast)
    if (d.ramp) this.ramps?.add({ ...d.ramp, t0: t })
    if (d.soak) this.events.push({ type: 'soak', x, z, r: d.soak })
    if (d.stomp)
      for (const c of cars) {
        const k = 1 - Math.hypot(c.x - x, c.z - z) / 20
        if (k > 0 && c.grounded && Math.abs(c.y - y) < 4) c.vy = Math.max(c.vy, 9 * k * d.stomp)
      }
    if (d.sound || d.stomp || d.punch || d.shout)
      this.events.push({
        type: 'trigger',
        m,
        x,
        y,
        z,
        sound: d.sound ?? (d.stomp ? 'stomp' : null),
        vol: d.reach || d.stomp ? clamp(1.3 - far / (d.reach || 130), 0.12) : 1,
        stomp: d.stomp && d.stomp * clamp(1.15 - far / 70),
        punch: d.punch,
        shout: d.shout,
        score: 0
      })
  }
  /**
   * A giant plays with a rival. toy: { after, near, path: [[seconds, x, y, z, yaw, high], ...] }: whoever is within `near` metres of the first point `after` seconds after the trigger is taken there,
   * thrown from point to point (high: metres over the straight line), and let go along the last stretch. The softest pencil is the favourite.
   * Or toy: { after, near, x, z, as }: whoever is within `near` metres of x z is held by `as`, a mover function of the map that says where: (seconds since, { k, from, vx, vz }, this) => [x, y, z, yaw, nose down], and null once it has let go.
   */
  _carry({ after, near, path, x, z, as }, m, was, s, cars) {
    if (was < after && s >= after) {
      const at = path ? [path[0][1], path[0][3]] : [x, z]
      let k = 0
      for (let i = this.people; i < cars.length; i++) if (Math.hypot(cars[i].x - at[0], cars[i].z - at[1]) < near && !cars[i].wings) k = i
      const c = cars[k]
      m.toy = k ? { k, from: [after, c.x, c.y, c.z, c.yaw, 0], vx: c.vx, vz: c.vz } : null
    }
    if (!m.toy || s < after) return
    if (as) {
      const at = this.own[as](s - after, m.toy, this)
      if (at) held(cars[m.toy.k], at)
      return
    }
    const end = path[path.length - 1]
    if (s > end[0]) return
    const i = path.findIndex((p) => s <= p[0]),
      b = path[i],
      a = i ? path[i - 1] : m.toy.from,
      T = b[0] - a[0],
      u = (s - a[0]) / T,
      c = cars[m.toy.k],
      turn = Math.atan2(Math.sin(b[4] - a[4]), Math.cos(b[4] - a[4])) + (i > 0 && b[5] ? Math.PI * 2 : 0)
    c.x = a[1] + (b[1] - a[1]) * u
    c.y = a[2] + (b[2] - a[2]) * u + 4 * b[5] * u * (1 - u)
    c.z = a[3] + (b[3] - a[3]) * u
    c.yaw = a[4] + turn * u
    c.vx = (b[1] - a[1]) / T
    c.vy = (b[2] - a[2] + 4 * b[5] * (1 - 2 * u)) / T
    c.vz = (b[3] - a[3]) / T
    c.yr = b === end ? 0 : turn / T
  }
  /** Something alive hits car k: the pat of a paw. It throws the car the way the paw is going, once, and then lets it pass for a while, so that nobody is ever held under it. swat: { push, up, spin, keep: share of its own speed the car keeps, rest: seconds } */
  _swat(t, m, k, c, nx, nz) {
    const w = m.hit.swat,
      at = m.hit.at || m.pivot,
      last = (m.pats ||= [])[k] ?? -9
    if (t >= last && t - last < (w.rest ?? 1.2)) return
    m.pats[k] = t
    this._eval(m, t - 0.04)
    this._at(m, at, _q)
    this._eval(m, t)
    let dx = _p[0] - _q[0],
      dz = _p[2] - _q[2]
    const v = Math.hypot(dx, dz) / 0.04
    if (v > 3) {
      dx /= v * 0.04
      dz /= v * 0.04
    } else {
      dx = nx
      dz = nz
    }
    c.vx = c.vx * (w.keep ?? 0.85) + dx * w.push
    c.vz = c.vz * (w.keep ?? 0.85) + dz * w.push
    c.vy = Math.max(c.vy, w.up ?? 3)
    c.yr += (w.spin ?? 1.5) * (dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw) > 0 ? 1 : -1)
    this.events.push({ type: 'bump', x: _p[0], y: _p[1], z: _p[2], kind: m.hit.kind || 'cloth', strength: 0.5, by: k })
  }
  /**
   * Who has to be asked where it is at time t? Everybody within reach of x z. Of those that wait for a cue (wait: [cue, from, to]) nobody, as long as nothing happens; everybody once when it begins and once when it is over; and in between, again, whoever is within reach.
   * So a hundred things that wait for the last lap cost nothing before it.
   */
  _moving(t, x, z, all) {
    const todo = this.todo,
      near = (m) => all || m.always || Math.hypot(m.pivot[0] - x, m.pivot[2] - z) <= (m.range || 260)
    todo.length = 0
    for (const m of this.busy) if (near(m)) todo.push(m)
    for (const g of this.waiting) {
      const s = g.cue.at < 0 ? -1 : t - g.cue.at,
        now = s < g.from ? 'before' : s > g.to ? 'after' : 'during'
      if (now === g.now && now !== 'during') continue
      for (const m of g.list) if (now !== g.now || near(m)) todo.push(m)
      g.now = now
    }
    return todo
  }
  /** Once a frame: put everything where the clock says. all: also what is too far from x z to matter while driving (the flip-book looks from anywhere). */
  frame(t, x, z, all = false) {
    const T = this.tex
    for (const m of this._moving(t, x, z, all)) {
      this._eval(m, t)
      const q = m.q
      for (let j = 0; j < m.ids.length; j++) {
        const i = m.ids[j]
        if (this.solids.broken[i]) continue
        const k = i * OBJ_TEX * 4,
          pv = m.pv[j]
        this._at(m, pv, _p)
        const x = _p[0] - pv[0],
          y = _p[1] - pv[1],
          z = _p[2] - pv[2]
        // whoever keeps still costs nothing on the graphics card
        if (
          T[k + 3] === 2 &&
          T[k + 20] === near(x) &&
          T[k + 21] === near(y) &&
          T[k + 22] === near(z) &&
          T[k + 16] === near(q[0]) &&
          T[k + 17] === near(q[1]) &&
          T[k + 18] === near(q[2]) &&
          T[k + 19] === near(q[3])
        )
          continue
        T[k + 3] = 2
        T[k + 16] = q[0]
        T[k + 17] = q[1]
        T[k + 18] = q[2]
        T[k + 19] = q[3]
        T[k + 20] = x
        T[k + 21] = y
        T[k + 22] = z
        this.page.touch(i)
      }
    }
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) {
      const e = this.log.pop()
      e.m.at = e.was ?? -1
    }
    for (const m of this.list) if (m.pats) m.pats = m.pats.map((p) => (p > t ? -9 : p)) // that pat has not happened yet
    this.was = t
  }
  reset() {
    for (const m of this.list) {
      m.at = -1
      m.cd = 0
      m.pats = null
    }
    for (const g of this.waiting) g.now = ''
    this.log.length = 0
    this.events.length = 0
  }
}
const near = Math.fround, // as exactly as the texture can keep it
  _p = [0, 0, 0],
  _q = [0, 0, 0],
  _e = [0, 0, 0],
  NONE = []
/** Something long, hit: { at, to, r }, is a round bar from at to to, smooth all the way, so that a car slides along it. How far from a to b (0 to 1) is car c? */
const along = (c, a, b) => {
  const x = b[0] - a[0],
    z = b[2] - a[2]
  return clamp(((c.x - a[0]) * x + (c.z - a[2]) * z) / (x * x + z * z || 1))
}
/** Its skin may creep from a to b (slip: metres a second) and take along whoever leans on it, so that nobody has to stay there. */
const creep = (c, a, b, slip) => {
  const x = b[0] - a[0],
    z = b[2] - a[2],
    l = Math.hypot(x, z) || 1,
    more = Math.max(0, slip - (c.vx * x + c.vz * z) / l) * 0.4
  c.vx += (x / l) * more
  c.vz += (z / l) * more
}
/** Car c is in somebody's hand. */
const held = (c, [x, y, z, yaw, pitch = 0]) => Object.assign(c, { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0, yr: 0, pv: 0, rv: 0, roll: 0 })
/** Everything a trigger sets going, each with its own delay: the list then: [{ after, x, y, z, sound, blast, ramp, stomp, punch, shout }], and the short forms sound + after, blast, ramp. */
function steps(g) {
  const { after, sound, blast, ramp } = g,
    L = [...(g.then || [])]
  if (blast) L.push({ after: blast.after, blast, punch: blast.punch, x: blast.x, y: blast.y, z: blast.z })
  if (ramp) L.push({ after: ramp.after, ramp })
  const all = L.map((d) => ({ x: g.x, z: g.z, ...d, after: (d.after ?? 0) + 1e-4 })) // never in the same step as the trigger itself
  if (after) all.push({ x: g.x, z: g.z, sound, after })
  return all
}
