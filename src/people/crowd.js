import { clamp, hash2, nearest, rng } from '../core/math.js'
import { Actors, capture } from '../ink/actors.js'
import { drawFigure, WARDROBE } from './figures.js'

const POSE = { stand: 0, walk: 1, wave: 2, sit: 3, work: 4, cheer: 8 },
  FLEE = 5,
  DIVE = 6,
  HIT = 7
/** Everyone who lives in the drawing. They stroll on the clock, notice cars, jump, and (if you must) go flying. Every change is logged, so UNDO puts them back on their feet. */
export class Crowd {
  constructor(page, data, map, ground) {
    this.ground = ground
    this.people = 1
    this.log = []
    this.events = []
    const looks = { ...WARDROBE, ...map.figures },
      kinds = [...new Set(data.people.map((p) => (looks[p.kind] ? p.kind : 'stroller')))],
      models = kinds.map((k) => ({
        model: capture((g) => (looks[k].draw || drawFigure)(g, looks[k]), map.pal || {}, 5),
        count: data.people.filter((p) => (looks[p.kind] ? p.kind : 'stroller') === k).length
      }))
    this.actors = new Actors(page, models, { pose: map.puppet }) // a map may bring its own kind of people: figures.x.draw, and puppet, which moves them as person() in figures.js moves these
    const n = kinds.map(() => 0),
      r = rng(77)
    this.list = data.people.map((p, id) => {
      const m = kinds.indexOf(looks[p.kind] ? p.kind : 'stroller'),
        path = p.path && p.path.length > 1 ? p.path : null
      let L = 0
      const cum = [0]
      if (path)
        for (let i = 1; i < path.length + (p.loop ? 1 : 0); i++) {
          const a = path[i - 1],
            b = path[i % path.length]
          L += Math.hypot(b[0] - a[0], b[1] - a[1])
          cum.push(L)
        }
      const x = path ? path[0][0] : p.x,
        z = path ? path[0][1] : p.z
      return {
        id,
        m,
        i: n[m]++,
        x,
        y: p.y ?? ground.land(x, z),
        z,
        yaw: p.yaw,
        base: path ? 1 : (POSE[p.pose] ?? 0),
        st: path ? 1 : (POSE[p.pose] ?? 0),
        t: -9,
        path,
        cum,
        L,
        loop: !!p.loop,
        sp: p.speed,
        off: r() * 60,
        ph: r(),
        sc: p.scale,
        vx: 0,
        vy: 0,
        vz: 0,
        seed: r() * 97,
        nerve: r(),
        till: 1e9,
        name: looks[p.kind]?.name || p.kind
      }
    })
    this.dirty = new Set()
    this.byKind = kinds.map((_, m) => this.list.filter((p) => p.m === m))
    this.cull(this.list[0]?.x ?? 0, this.list[0]?.z ?? 0, 0, 1)
  }
  /** Hand the GPU only those who are near enough to be seen and not behind the reader (x z: the eye, fx fz: where it looks). Once a frame. */
  cull(x, z, fx, fz, r = 125) {
    const A = this.actors
    this.byKind.forEach((list, m) => {
      let k = 0
      for (const p of list) {
        const dx = p.x - x,
          dz = p.z - z
        if (dx * dx + dz * dz > r * r || dx * fx + dz * fz < -7) continue
        A.set(m, k++, [p.x, p.y, p.z, p.yaw], [p.st, p.t, p.ph, p.sc], [p.vx, p.vy, p.vz, p.seed])
      }
      A.count(m, k)
    })
  }
  _put() {
    /* cull() reads everyone every frame */
  }
  _set(p, st, time, till = 1e9) {
    this.log.push({ at: time, p, st: p.st, t: p.t, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx: p.vx, vy: p.vy, vz: p.vz, till: p.till })
    p.st = st
    p.t = time
    p.till = till
    this.dirty.add(p.m)
    this._put(p)
  }
  _walk(p, time) {
    const L = p.L
    let s = (time * p.sp + p.off) % (p.loop ? L : L * 2),
      back = false
    if (!p.loop && s > L) {
      s = 2 * L - s
      back = true
    }
    let k = 1
    while (k < p.cum.length - 1 && p.cum[k] < s) k++
    const a = p.path[k - 1],
      b = p.path[k % p.path.length],
      t = clamp((s - p.cum[k - 1]) / Math.max(0.01, p.cum[k] - p.cum[k - 1]))
    p.x = a[0] + (b[0] - a[0]) * t
    p.z = a[1] + (b[1] - a[1]) * t
    p.y = this.ground.land(p.x, p.z)
    p.yaw = Math.atan2((b[0] - a[0]) * (back ? -1 : 1), (b[1] - a[1]) * (back ? -1 : 1))
  }
  /** The first car is the player's; with two people (this.people) the first two. */
  step(time, cars) {
    for (const p of this.list) {
      const c0 = nearest(cars, this.people, p.x, p.z),
        dx0 = p.x - c0.x,
        dz0 = p.z - c0.z,
        d2 = dx0 * dx0 + dz0 * dz0
      if (d2 > 14400) {
        if (p.st === HIT && time - p.t > 14) {
          this._set(p, p.base, time)
          if (p.home) {
            ;[p.x, p.y, p.z] = p.home
            this._put(p)
          }
        }
        continue
      }
      if (p.st === 1) {
        this._walk(p, time)
        this._put(p)
        this.dirty.add(p.m)
      }
      if (p.st === DIVE && time - p.t > 1.9) {
        const k = (1 - Math.exp(-1.9 * 3.2)) / 3.2
        p.home ||= [p.x, p.y, p.z]
        const nx = p.x + p.vx * k,
          nz = p.z + p.vz * k
        this._set(p, 2, time, time + 2.6)
        p.x = nx
        p.z = nz
        p.y = this.ground.land(nx, nz)
        p.yaw = Math.atan2(c0.x - nx, c0.z - nz)
        p.vx = p.vz = 0
        this._put(p)
      } else if (time > p.till) this._set(p, p.path ? 0 : p.base, time)
      if (p.st === HIT) continue
      for (let k = 0; k < cars.length; k++) {
        const c = cars[k]
        if (c.speed < 3) continue
        const dx = p.x - c.x,
          dz = p.z - c.z
        if (dx * dx + dz * dz > 900 || Math.abs(p.y - c.y) > 2.2) continue
        const s = Math.sin(c.yaw),
          co = Math.cos(c.yaw),
          f = dx * s + dz * co,
          l = dx * co - dz * s,
          diving = p.st === DIVE,
          kk = diving ? (1 - Math.exp(-(time - p.t) * 3.2)) / 3.2 : 0,
          fx = f + (p.vx * s + p.vz * co) * kk,
          lx = l + (p.vx * co - p.vz * s) * kk
        if (Math.abs(fx) < 2.45 && Math.abs(lx) < 1.25) {
          if (diving && time - p.t > 0.15 && time - p.t < 0.5 && hash2(p.id, 3) < 0.35) continue
          p.home ||= [p.x, p.y, p.z]
          const j = hash2(p.id, (time * 10) | 0)
          this._set(p, HIT, time) // first the note, then the move: UNDO and the flip-book put them back to where the dive began
          if (diving) {
            p.x += p.vx * kk
            p.z += p.vz * kk
          }
          p.vx = c.vx * (0.42 + 0.2 * j) + co * lx * 2
          p.vy = 5 + c.speed * 0.13 + j * 2
          p.vz = c.vz * (0.42 + 0.2 * j) - s * lx * 2
          this._put(p)
          this.events.push({ type: 'person', x: p.x, y: p.y + 1, z: p.z, by: k, speed: c.speed, name: p.name })
          break
        }
        if (p.st === DIVE || p.st === FLEE) continue
        const v2 = c.vx * c.vx + c.vz * c.vz,
          ta = (dx * c.vx + dz * c.vz) / v2,
          side = (dx * c.vz - dz * c.vx) / Math.sqrt(v2),
          quick = 0.42 + p.nerve * 0.55 // seconds until the car is here, and how far off its path they stand
        if (ta > 0 && ta < quick && Math.abs(side) < 2.3) {
          const sg = side >= 0 ? 1 : -1,
            n = Math.sqrt(v2)
          if (p.nerve < 0.13) {
            p.nerve = 0.2
            this.events.push({ type: 'freeze', x: p.x, y: p.y + 2, z: p.z, by: k })
            continue
          }
          this._set(p, DIVE, time)
          const pw = 5.5 + p.nerve * 3
          p.vx = (c.vz / n) * sg * pw
          p.vz = (-c.vx / n) * sg * pw
          p.yaw = Math.atan2(p.vx, p.vz)
          this._put(p)
          this.events.push({ type: 'dive', x: p.x, y: p.y + 1.9, z: p.z, by: k })
        } else if (c === c0 && p.st === 0 && d2 < 700 && (c.slide || c.speed > 30) && hash2(p.id, 9) < 0.6)
          this._set(p, 8, time, time + 2.2 + p.nerve * 2)
      }
    }
  }
  /** Somebody hoots. Whoever is in the way ahead makes room in good time; the others look up and wave. */
  honk(time, c) {
    const s = Math.sin(c.yaw),
      co = Math.cos(c.yaw),
      far = Math.max(16, c.speed * 1.5)
    for (const p of this.list) {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        f = dx * s + dz * co,
        l = dx * co - dz * s
      if (f < -8 || f > far || Math.abs(l) > 16 || Math.abs(p.y - c.y) > 3 || (p.st >= FLEE && p.st <= HIT)) continue
      if (f > 1 && Math.abs(l) < 3) {
        const side = (l >= 0 ? 1 : -1) * (4.5 + p.nerve * 3)
        this._set(p, DIVE, time)
        p.vx = co * side
        p.vz = -s * side
        p.yaw = Math.atan2(p.vx, p.vz)
      } else if (p.st === POSE.stand) this._set(p, POSE.wave, time, time + 1.4 + p.nerve * 1.6)
    }
  }
  /** Something nice has happened at x z: whoever stands there throws up their arms. */
  cheer(time, x, z, r) {
    for (const p of this.list)
      if ((p.st === POSE.stand || p.st === POSE.wave) && Math.hypot(p.x - x, p.z - z) < r)
        this._set(p, POSE.cheer, time, time + 1.6 + p.nerve * 2)
  }
  /** Something enormous puts a foot down at x z: whoever is near jumps away from it, and those behind them throw up their arms. */
  scatter(time, x, z, r = 20) {
    for (const p of this.list) {
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz) || 1
      if (d > r * 2 || (p.st >= FLEE && p.st <= HIT)) continue
      if (d > r) {
        if (p.st === POSE.stand) this._set(p, POSE.cheer, time, time + 1.6 + p.nerve * 2)
        continue
      }
      const v = 6 + p.nerve * 5
      this._set(p, DIVE, time)
      p.vx = (dx / d) * v
      p.vz = (dz / d) * v
      p.yaw = Math.atan2(p.vx, p.vz)
      this._put(p)
    }
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].at > t) {
      const e = this.log.pop(),
        p = e.p
      Object.assign(p, { st: e.st, t: e.t, x: e.x, y: e.y, z: e.z, yaw: e.yaw, vx: e.vx, vy: e.vy, vz: e.vz, till: e.till })
      this._put(p)
      this.dirty.add(p.m)
    }
    for (const p of this.list)
      if (p.st === 1) {
        this._walk(p, t)
        this._put(p)
        this.dirty.add(p.m)
      }
  }
  reset() {
    this.rewind(-1e9)
    this.log.length = 0
    this.events.length = 0
  }
  dispose() {
    this.actors.dispose()
  }
}
