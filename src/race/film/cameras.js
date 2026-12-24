import * as THREE from 'three'
import { clamp, hash2, lerp, smooth, wrapPi } from '../../core/math.js'
import { CHUNK } from '../../kit/world.js'

/**
 * Cameras for a film that is cut, and somebody who looks through every one of them before it is used.
 *
 * Every camera is a function put(C, t, k): stand camera C where it belongs at second t of the run, a share k (0 to 1) of the way through the shot. It asks the tape where the car was, and nothing else, so any picture of the film can be drawn by itself.
 * Most of them drive along; the tripods are looked for beside the road, for each shot anew. rate() sits down behind a camera at nine moments of the shot: how much of the car can be seen, how large it is, is a wall or another car in the way, and does one see the thing that breaks? That goes by the boxes that a car can hit, and is quick.
 * proof() is for the few that are left then, and looks at every triangle in between: roofs, railings and branches hide a car as well.
 */
const DEG = 57.29578,
  /** A lens so many radians wide, as three.js wants it: the height, in degrees. On a very wide screen the sides are extra, or the car would not fit between top and bottom. */
  WIDE = 16 / 9,
  lens = (wide, aspect) => 2 * Math.atan(Math.tan(wide / 2) / Math.min(aspect, WIDE)) * DEG,
  LONG = 4.4 // metres, the car

export class Cameras {
  /** F: the flip-book. aspect: of the film. */
  constructor(F, aspect) {
    this.F = F
    this.S = F.S
    this.D = F.direct
    this.T = F.T
    this.aspect = aspect
    this.tall = aspect < 0.8
    this.low = this.tall ? 0.7 : aspect < 1.3 ? 0.64 : 0.6 // how far down the picture the car stands: what is worth seeing is above it, not in front of it
    this.me = [{}]
    this.all = this.S.cars.map(() => ({}))
    this.C = new THREE.PerspectiveCamera(50, aspect, 0.2, 1400)
    // when each thing was broken: from then on one can look through it
    this.gone = new Map()
    for (const { i, t } of F.hits) if (!this.gone.has(i)) this.gone.set(i, t - F.T.t0)
    // and where its pieces fly: on with the car, a cloud that grows. What breaks at the same moment in the same place is one of them
    this.clouds = []
    for (const q of this.broken(F.from, F.to, 1e9).sort((a, b) => a.t - b.t)) {
      const last = this.clouds[this.clouds.length - 1]
      if (last && q.t - last.t < 0.12 && Math.hypot(q.x - last.x, q.z - last.z) < 5) continue
      const a = this.at(q.t - 0.06, _a),
        b = this.at(q.t + 0.06, _b),
        near = Math.hypot(a.x - q.x, a.z - q.z) < 14 // or something else has broken it
      this.clouds.push({ t: q.t, x: q.x, z: q.z, y: a.y, vx: near ? (b.x - a.x) / 0.12 : 0, vz: near ? (b.z - a.z) / 0.12 : 0 })
    }
  }
  /** Is somebody in the way? Trams, taxis and whatever else goes round by itself, and people who stand about. p: the camera, v: the car. 1: right before the lens. */
  _crowd(p, v, t) {
    const S = this.S,
      far = Math.hypot(v.x - p.x, v.z - p.z) || 1,
      /** Something round, r wide and h high, whose middle is at x y z. */
      near = (x, y, z, r, h) => {
        if (Math.abs(p.y - y) > h + 1) return 0
        const dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz)
        if (d < r + 1.6) return 1
        const along = (dx * (v.x - p.x) + dz * (v.z - p.z)) / far,
          beside = Math.abs(dx * (v.z - p.z) - dz * (v.x - p.x)) / far
        return along > 0 && along < far - 2 && beside < r + 0.5 ? 0.6 * smooth(far, far * 0.3, along) : 0
      }
    let much = 0
    for (const m of S.movers.list) {
      if (!m.hit || m.trigger || m.hit.lap) continue
      S.movers._eval(m, this.T.t0 + t)
      const q = S.movers._at(m, m.hit.at || m.pivot, _p)
      much = Math.max(much, near(q[0], q[1], q[2], m.hit.r, m.hit.h ?? 2.5))
    }
    for (const q of S.crowd.list)
      if (!q.path && Math.abs(q.x - p.x) < 40 && Math.abs(q.z - p.z) < 40) much = Math.max(much, near(q.x, q.y + 1, q.z, 0.3, 1))
    return much
  }
  /** Smoke hides a car as well as a wall does: whichever of these rays from p goes through a puff that is still thick at second t gets nowhere. (Where a puff is and how large, by the sums of Puffs in ../../ink/marks.js.) */
  _smoke(p, ends, t, free) {
    const L = this.T.puffs,
      now = this.T.t0 + t,
      n = L.count(now),
      v = L.v
    for (let i = n - 1; i >= Math.max(L.first, n - this.S.puffs.cap); i--) {
      const o = (i % L.cap) * 16,
        age = now - v[o + 8],
        a = age / v[o + 9]
      if (a < 0.04 || a > 0.72) continue
      const d = (1 - Math.exp(-age * 2.6)) / 2.6,
        x = v[o] + v[o + 4] * d - p.x,
        y = v[o + 1] + v[o + 5] * d + v[o + 7] * age - p.y,
        z = v[o + 2] + v[o + 6] * d - p.z,
        r = v[o + 3] * (0.16 + 1.08 * (1 - Math.exp(-a * 4.2))) * 0.72
      ends.forEach(([ex, ey, ez], k) => {
        if (!free[k]) return
        const dx = ex - p.x,
          dy = ey - p.y,
          dz = ez - p.z,
          far = Math.hypot(dx, dy, dz),
          along = (x * dx + y * dy + z * dz) / far
        if (along > -r && along < far && x * x + y * y + z * z - along * along < r * r) free[k] = 0
      })
    }
  }
  /** How much of what flies about at second t is in the way of somebody at p: 1 is all one can see. */
  _dust(p, v, t) {
    let much = 0
    for (const q of this.clouds) {
      const age = t - q.t
      if (age < 0.05 || age > 1.5) continue
      const x = q.x + q.vx * age * 0.5,
        z = q.z + q.vz * age * 0.5,
        r = Math.min(6, 2 + age * 5),
        d = Math.hypot(p.x - x, p.z - z)
      if (p.y > q.y + 9) continue
      if (d < r + 2.5) much = Math.max(much, clamp((r + 2.5 - d) / 3))
      else if (d < Math.hypot(v.x - p.x, v.z - p.z) * 0.5 && Math.abs((v.x - p.x) * (z - p.z) - (v.z - p.z) * (x - p.x)) / d < r * 4)
        much = Math.max(much, 0.25)
    }
    return much
  }

  // ---- where the car is and where it is going
  at(t, o = {}) {
    return this.D._span(t)._at(t, o)
  }
  /** The place of the car as somebody sees it who drives along: a little smoother than it is. a: the way it goes. */
  soft(t, w = 0.22) {
    const D = this.D,
      m = D._mean(t, w, w, _m, 6),
      a = D._mean(t - 0.3, 0.15, 0.15, _a, 2),
      b = D._mean(t + 0.3, 0.15, 0.15, _b, 2),
      dx = b.x - a.x,
      dz = b.z - a.z,
      still = Math.hypot(dx, dz) < 0.8
    return { x: m.x, y: m.y, z: m.z, a: still ? this.at(t, _c).yaw : Math.atan2(dx, dz) }
  }
  /** Never under the ground, never in the water. */
  over(x, y, z, h = 0.35) {
    const g = this.S.ground.at(x, z, y + 0.6, -1, _g)
    return Math.max(y, Math.max(g.flat ?? g.y, this.S.data.waterY ?? -1e9) + h)
  }

  // ---- the cameras
  /** Turn to x y z, and then up a little, until it stands `low` of the way down the picture. */
  _look(C, x, y, z, low = this.low) {
    C.lookAt(x, y, z)
    C.rotateX(Math.atan((low - 0.5) * 2 * Math.tan(C.fov / DEG / 2)))
  }
  /** One that drives along: `ahead` metres in front of the car (below zero: behind it), `side` metres to its left, `up` metres over the road. wide: how much it sees, in radians. push: metres it comes nearer during the shot. */
  along({ ahead, side, up, wide = 0.75, push = 0, low }) {
    const far = Math.hypot(ahead, side)
    return (C, t, k) => {
      const p = this.soft(t),
        s = Math.sin(p.a),
        c = Math.cos(p.a),
        q = 1 - (push * k) / far,
        x = p.x + (s * ahead + c * side) * q,
        z = p.z + (c * ahead - s * side) * q,
        v = this.at(t, _c)
      C.fov = lens(wide, this.aspect)
      C.position.set(x, this.over(x, p.y + up, z), z)
      this._look(C, lerp(p.x, v.x, 0.6), lerp(p.y, v.y, 0.6) + 0.55, lerp(p.z, v.z, 0.6), low)
    }
  }
  /** Round the car while time nearly stands still. from: where it begins, turn: how far it goes, both in radians. */
  round({ from, turn, far, up, wide = 0.7 }) {
    return (C, t, k) => {
      const v = this.at(t, _c),
        w = from + turn * k,
        x = v.x + Math.sin(w) * far,
        z = v.z + Math.cos(w) * far
      C.fov = lens(wide, this.aspect)
      C.position.set(x, this.over(x, v.y + up, z), z)
      this._look(C, v.x, v.y + 0.55, v.z)
    }
  }
  /** Straight down on it, the way it goes pointing up: the tyres draw. */
  top({ up, way, wide = 0.8, sink = 0 }) {
    return (C, t, k) => {
      const m = this.D._mean(t, 0.33, 0.39, _m, 6)
      C.up.set(Math.sin(way), 0, Math.cos(way))
      C.position.set(m.x, m.y + up * (1 - sink * k), m.z)
      C.lookAt(m.x, m.y, m.z)
      C.fov = lens(wide, this.aspect)
    }
  }
  /** Somebody beside the road who turns their head. share: how much of the width of the picture the car fills at second T; coming nearer it grows a little, for nobody turns a lens that fast. */
  tripod(p, share, T) {
    const c = this.at(T, {}),
      far0 = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z),
      ahead = this.tall ? 0 : 0.05 // seconds: room to drive into
    return (C, t) => {
      const m = this.D._mean(t, 0.2 - ahead, 0.2 + ahead, _m, 6),
        far = Math.max(2.5, lerp(Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z), far0, 0.4))
      C.fov = clamp(lens(2 * Math.atan(LONG / 2 / share / far), this.aspect), 9, this.tall ? 76 : 56)
      C.position.set(p.x + 0.012 * Math.sin(t * 2.3), p.y + 0.01 * Math.sin(t * 2.9 + 2), p.z)
      this._look(C, m.x, m.y + 0.55, m.z)
    }
  }
  /** Bolted to the car, right beside a wheel: the rear one, with the smoke rolling away behind it, or the front one, which steers. side: 1 is left. */
  wheel(rear, side) {
    return (C, t) => {
      const v = this.at(t, _c),
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        at = (l, z) => [v.x + c * l + s * z, v.z - s * l + c * z],
        [x, z] = at(side * 2.6, rear ? 0.9 : 3.1),
        [a, b] = at(side * 0.7, rear ? -1.15 : 1)
      C.fov = lens(this.tall ? 0.95 : 1.2, this.aspect)
      C.position.set(x, this.over(x, v.y + 0.4 + 0.012 * Math.sin(t * 41), z, 0.22), z)
      this._look(C, a, v.y + 0.5, b, this.tall ? 0.64 : 0.58)
    }
  }
  /** High up on the arm of a crane that stands still, over the street where the car is at second T: back metres behind it and up over it, looking the way w. The street runs up the picture, and whatever runs down the street runs up it too. */
  crane(T, w, { back, up, side = 0, wide = 0.95, low = 0.8 }) {
    const c = this.at(T, {}),
      x = c.x - Math.sin(w) * back + Math.cos(w) * side,
      z = c.z - Math.cos(w) * back - Math.sin(w) * side
    return (C, t, k) => {
      C.fov = lens(wide, this.aspect)
      C.position.set(x, this.over(x, c.y + up + 1.4 * k, z), z)
      this._look(C, c.x, c.y, c.z, low)
    }
  }
  /** Down the street, at p, looking back at whatever comes. */
  meet(p, { up, wide = 0.75, low = 0.66 }) {
    return (C, t) => {
      const m = this.D._mean(t, 0.3, 0.5, _m, 6)
      C.fov = lens(wide, this.aspect)
      C.position.set(p.x, this.over(p.x, p.y + up, p.z), p.z)
      this._look(C, m.x, m.y + 0.55, m.z, low)
    }
  }
  /** The town as a map: straight down from very high up. What runs away from the car at second T, the way w, runs along the longer side of the picture: up a tall one, and from left to right in a wide one. */
  map(T, w, { up, wide = 0.75 }) {
    const c = this.at(T, {}),
      flat = this.aspect > 1.2,
      u = flat ? w + Math.PI / 2 : w,
      half = flat ? Math.tan(wide / 2) : Math.tan(lens(wide, this.aspect) / DEG / 2),
      ahead = up * half * 0.62 // so the car begins near the edge
    return (C, t, k) => {
      C.up.set(Math.sin(u), 0, Math.cos(u))
      C.fov = lens(wide, this.aspect)
      C.position.set(c.x + Math.sin(w) * ahead, c.y + up * (1 - 0.06 * k), c.z + Math.cos(w) * ahead)
      C.lookAt(c.x + Math.sin(w) * ahead, c.y, c.z + Math.cos(w) * ahead)
    }
  }
  /** The ones of the flip-book. */
  chase() {
    return (C, t) => this.D._chase(t, this.aspect, C)
  }
  heli() {
    return (C, t) => this.D._heli(t, C)
  }
  /** Something big, p, and the car in front of it. */
  both(p, { far, up, side }) {
    return (C, t) => {
      const v = this.soft(t, 0.4),
        w = Math.atan2(v.x - p.x, v.z - p.z) + side,
        x = v.x + Math.sin(w) * far,
        z = v.z + Math.cos(w) * far,
        y = this.over(x, v.y + up, z)
      C.position.set(x, y, z)
      // look between the two, high enough for the top of the big one
      const d = Math.hypot(p.x - x, p.z - z),
        low = Math.atan2(v.y - y, far) - 0.12,
        high = Math.atan2(p.y + p.h - y, d) + 0.05,
        mid = (low + high) / 2,
        a = Math.atan2(lerp(v.x, p.x, 0.45) - x, lerp(v.z, p.z, 0.45) - z)
      C.lookAt(x + Math.sin(a) * 10, y + Math.tan(clamp(mid, -0.5, 0.9)) * 10, z + Math.cos(a) * 10)
      C.fov = clamp((high - low) * DEG, 40, 84)
    }
  }
  /** Directing asks where the car is drawn. For a moment that is where it was at t. */
  view(t) {
    this.T.view(t, this.me, 1)
    return this.me[0]
  }

  // ---- what there is to see
  /** What breaks between seconds a and b of the run: the big things, biggest first. [{ i, t, x, y, z, w }], w: square metres. */
  broken(a, b, most = 10) {
    const D = this.S.data.solids,
      L = []
    for (const [i, t] of this.gone) {
      const o = i * 16,
        w = Math.max(D[o + 2], D[o + 3]) * 2 * (D[o + 6] - D[o + 5])
      if (t >= a && t <= b && w > 3) L.push({ i, t, x: D[o], y: (D[o + 5] + D[o + 6]) / 2, z: D[o + 1], w })
    }
    return L.sort((p, q) => q.w - p.w).slice(0, most)
  }
  /** Can one see from A to B at second t? but: something that is meant to be there and does not count. */
  clear(ax, ay, az, bx, by, bz, t, but = null) {
    // the ground is looked at every metre: a small bank is enough to hide a car
    const n = Math.ceil(Math.hypot(bx - ax, bz - az))
    for (let i = 1; i < n; i++) if (this.S.ground.land(lerp(ax, bx, i / n), lerp(az, bz, i / n)) > lerp(ay, by, i / n)) return false
    const D = this.S.data.solids,
      // the floors of a house stand on top of each other
      same = (i) => but && Math.hypot(D[i * 16] - but.x, D[i * 16 + 1] - but.z) < 0.6
    return this.D.see.clear(ax, ay, az, bx, by, bz, 0, (i) => (this.gone.get(i) ?? 1e9) <= t + 0.03 || same(i))
  }
  /** Stand this.C where the camera is at a share k of the shot. */
  _set(put, t, k) {
    const C = this.C
    C.up.set(0, 1, 0)
    C.aspect = this.aspect
    put(C, t, k)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    return C.position
  }
  /** How well this.C sees the car at second t, 0 to 1. this.w: the share of the width of the picture that the car fills. far: it looks at a whole street, and the car may be small. */
  _sees(t, close, far) {
    const C = this.C,
      p = C.position,
      V = this.all
    this.w = 0
    this.T.view(t, V)
    const v = V[this.T.who], // the others are in the way
      others = V.filter((o) => o !== v)
    if (!this.D.see.room(p.x, p.y, p.z, 0.25)) return 0
    if (others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 3 && Math.abs(o.y - p.y) < 2.4)) return 0
    _v.set(v.x, v.y + 0.6, v.z)
    const d = _v.distanceTo(p)
    _v.project(C)
    if (_v.z > 1) return 0
    const w = LONG / (2 * Math.tan(C.fov / DEG / 2) * this.aspect * Math.max(d, 1))
    this.w = (w * this.aspect) / Math.min(this.aspect, WIDE)
    // all of it in the picture, and not as small as a fly? (Right beside a wheel nobody expects to see all of it.)
    let q = close
      ? clamp((1.5 - Math.abs(_v.x)) * 4)
      : clamp((1.1 - Math.abs(_v.x)) / Math.min(1, w * 0.85)) *
        clamp((1.05 - Math.abs(_v.y)) * 5) *
        (far ? smooth(0.012, 0.03, w) : smooth(0.05, this.tall ? 0.18 : 0.12, w))
    if (!q) return 0
    // the roof, and the wheels at the nose and at the tail
    const s = Math.sin(v.yaw) * 1.6,
      c = Math.cos(v.yaw) * 1.6
    let n = 0
    for (const e of [0, 1, -1]) if (this.clear(p.x, p.y, p.z, v.x + s * e, v.y + (e ? 0.4 : 0.95), v.z + c * e, t)) n++
    q *= n / 3
    // another car in front of it
    for (const o of others) {
      const k = ((o.x - p.x) * (v.x - p.x) + (o.z - p.z) * (v.z - p.z)) / Math.max(1, (v.x - p.x) ** 2 + (v.z - p.z) ** 2)
      if (k > 0.05 && k < 0.85 && Math.hypot(lerp(p.x, v.x, k) - o.x, lerp(p.z, v.z, k) - o.z) < 1.8 && lerp(p.y, v.y, k) < o.y + 1.4)
        q *= 0.25
    }
    return q
  }
  /**
   * How good is this camera for a shot? when(k): second of the run at a share k of it. 0 is useless.
   * size: how much of the width the car should fill. must: how much of the time it must be seen, at least. show: what breaks, from broken(); then most of it is how much of that can be seen. close: it looks at a wheel, not at the car. flood: the moment of that name (../moments.js); then most of it is how much of the street can be seen that changes colour.
   */
  rate(put, when, { size = this.tall ? 0.5 : 0.3, must = 0.75, show = null, close = false, flood = null } = {}) {
    const N = 9,
      Q = []
    let seen = 0,
      fit = 0
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1),
        t = when(k)
      this._set(put, t, k)
      Q[i] = this._sees(t, close, !!flood)
      seen += Q[i]
      fit += Q[i] * Math.exp(-(Math.log(Math.max(0.02, this.w) / size) ** 2) / 0.7)
    }
    if (seen / N < must) return 0
    // a shot that begins or ends without anybody in it is a hole in the film
    const ends = (Q[0] + Q[1] < 0.5 ? 0.7 : 1) * (Q[N - 1] < 0.25 ? 0.6 : 1),
      car = (seen / N) * (0.45 + (0.55 * fit) / Math.max(0.01, seen)) * ends
    if (flood) return car * (0.2 + 0.8 * this._runs(put, when, flood))
    return show?.length ? car * (0.3 + 0.7 * this._shows(put, when, show)) : car
  }
  /** How much of the car is really seen, 0 to 1, less whatever hangs or flies right in front of the lens. also: [[x, y, z], ...], something else that has to be seen. */
  proof(put, when, also = []) {
    let sum = 0
    for (const k of [0.06, 0.35, 0.65, 0.94]) {
      const t = when(k),
        p = this._set(put, t, k),
        v = this.at(t, _d),
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        ends = []
      for (const [l, h, z] of BODY) ends.push([v.x + c * l + s * z, v.y + h, v.z - s * l + c * z])
      ends.push(...also)
      for (const x of [-0.7, 0, 0.7])
        for (const y of [-0.5, 0.1, 0.7]) {
          _v.set(x, y, 0.5).unproject(this.C).sub(p).normalize()
          ends.push([p.x + _v.x * 2.4, p.y + _v.y * 2.4, p.z + _v.z * 2.4])
        }
      const free = this._free(p, ends, t)
      this._smoke(p, ends, t, free)
      const share = (a, n) => {
          let m = 0
          for (let i = a; i < a + n; i++) m += free[i]
          return m / n
        },
        n = BODY.length,
        lens = 1 - share(n + also.length, 9)
      sum += Math.max(
        0,
        share(0, n) * (also.length ? 0.2 + 0.8 * share(n, also.length) : 1) -
          lens * 0.8 -
          this._dust(p, v, t) * 0.8 -
          this._crowd(p, v, t) * 0.9
      )
    }
    return sum / 4
  }
  /** Which of these rays from p get where they are going at second t? ends: [[x, y, z], ...]. One 1 or 0 for each. */
  _free(p, ends, t) {
    const D = this.S.data,
      G = this.S.ground,
      out = ends.map(([x, y, z]) => {
        const n = Math.ceil(Math.hypot(x - p.x, z - p.z))
        for (let i = 1; i < n; i++) if (G.land(lerp(p.x, x, i / n), lerp(p.z, z, i / n)) > lerp(p.y, y, i / n)) return 0
        return 1
      })
    let x0 = p.x,
      x1 = p.x,
      z0 = p.z,
      z1 = p.z
    for (const [x, , z] of ends) {
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      z0 = Math.min(z0, z)
      z1 = Math.max(z1, z)
    }
    for (const c of D.chunks) {
      const cx = D.x0 + (c.i + 0.5) * CHUNK,
        cz = D.z0 + (c.j + 0.5) * CHUNK,
        r = Math.max(c.r, CHUNK)
      if (c.far || cx + r < x0 || cx - r > x1 || cz + r < z0 || cz - r > z1) continue
      const { pos, idx, id } = c
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3,
          b = idx[i + 1] * 3,
          d = idx[i + 2] * 3
        if (
          (pos[a] < x0 && pos[b] < x0 && pos[d] < x0) ||
          (pos[a] > x1 && pos[b] > x1 && pos[d] > x1) ||
          (pos[a + 2] < z0 && pos[b + 2] < z0 && pos[d + 2] < z0) ||
          (pos[a + 2] > z1 && pos[b + 2] > z1 && pos[d + 2] > z1) ||
          (this.gone.get(id[idx[i] * 2]) ?? 1e9) + 0.25 < t // its pieces are on their way
        )
          continue
        for (let k = 0; k < ends.length; k++) if (out[k] && crosses(p, ends[k], pos, a, b, d)) out[k] = 0
      }
    }
    return out
  }
  /** How much of the street that is painted in this shot is in the picture when it is, 0 to 1. Ninety metres of it are as good as all. */
  _runs(put, when, { t, path, r }) {
    let all = 0,
      got = 0
    for (const [late, x, y, z, white] of path) {
      const at = t + late + 0.3 // halfway through its spreading
      all += white
      if (at > when(1)) continue
      const p = this._set(put, at, shareAt(when, at))
      _v.set(x, y + 1, z).project(this.C)
      if (_v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05 && this.clear(p.x, p.y, p.z, x, y + 1, z, at)) got += white
    }
    return all ? Math.min(1, got / Math.min(all, 90 / (r * 0.75))) : 0
  }
  /** How much of what breaks is in the picture when it does, 0 to 1. */
  _shows(put, when, show) {
    let all = 0,
      got = 0
    for (const q of show) {
      if (q.t < when(0) || q.t > when(1)) continue
      all += q.w
      const p = this._set(put, q.t, shareAt(when, q.t))
      _v.set(q.x, q.y, q.z).project(this.C)
      if (_v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1 && this.clear(p.x, p.y, p.z, q.x, q.y, q.z, q.t - 0.05, q)) got += q.w
    }
    return all ? got / all : 1
  }
  /**
   * Places beside the car for the shot when(0) to when(1), T being the moment that matters. Best first: [{ x, y, z, s }].
   * front: how much it is worth that the car comes towards the reader. low: near the ground. show: what breaks: see it, but keep out of the way of it. The pieces fly on with the car, over twenty metres, and one in front of the lens is all that anybody sees.
   */
  spots(when, T, { front = 1, low = false, far = this.tall ? [6.5, 9, 13] : [6, 8.5, 12], after = false, show = null } = {}) {
    const path = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => ({ t: when(k), ...this.at(when(k), {}) })),
      c = this.at(T, {}),
      a = this.at(T - 0.15, {}),
      b = this.at(T + 0.3, {}),
      dir = Math.hypot(b.x - a.x, b.z - a.z) > 0.5 ? Math.atan2(b.x - a.x, b.z - a.z) : c.yaw,
      D = this.S.data,
      mid = { x: (c.x + b.x) / 2, z: (c.z + b.z) / 2 },
      out = []
    for (let q = 0; q < 24; q++)
      for (const r of far)
        for (const h of low ? [0.4, 1.1] : [0.7, 1.9, 4]) {
          const w = (q / 24) * 6.2832,
            x = mid.x + Math.sin(w) * r,
            z = mid.z + Math.cos(w) * r
          if (x < D.x0 + 4 || z < D.z0 + 4 || x > D.x0 + D.nx * 64 - 4 || z > D.z0 + D.nz * 64 - 4) continue
          const y = this.over(x, c.y + 0.4, z, h)
          if (y < c.y - 2.5 || y > c.y + 8 || !this.D.see.room(x, y, z, 0.6)) continue
          let near = 99,
            n = 0,
            of = 0
          for (const p of path) {
            near = Math.min(near, Math.hypot(p.x - x, p.z - z))
            if (after && p.t < T) continue
            of++
            if (this.clear(x, y, z, p.x, p.y + 0.7, p.z, p.t)) n++
          }
          if (near < 2.6 || n < of * (show ? 0.4 : 0.7)) continue
          const off = Math.abs(wrapPi(w - dir)) // 0: it drives straight at you
          let s =
            n / of +
            front * (smooth(1.9, 0.9, off) + 0.5 * smooth(0.12, 0.4, off)) * 0.6 -
            Math.abs(h - (low ? 0.4 : 0.8)) * 0.07 +
            hash2(q * 3 + r, Math.round(T * 10)) * 0.12
          if (show?.length) {
            let all = 0,
              got = 0
            for (const o of show) {
              all += o.w
              const along = (x - o.x) * Math.sin(dir) + (z - o.z) * Math.cos(dir),
                beside = Math.abs((x - o.x) * Math.cos(dir) - (z - o.z) * Math.sin(dir))
              if (along > -3 && along < 28 && beside < 5 + Math.max(0, along) * 0.42) s -= 0.4
              if (this.clear(x, y, z, o.x, o.y, o.z, o.t - 0.05, o)) got += o.w
            }
            s += (1.4 * got) / all
          }
          out.push({ x, y, z, s })
        }
    return out.sort((p, q) => q.s - p.s)
  }
}
/** The share of the shot at which second t of the run is shown. */
function shareAt(when, t) {
  let a = 0,
    b = 1
  for (let i = 0; i < 9; i++) when((a + b) / 2) < t ? (a = (a + b) / 2) : (b = (a + b) / 2)
  return a
}
/** Five places on the car: [to its left, up, ahead], in metres. */
const BODY = [
  [0, 1.05, -0.2],
  [0.8, 0.6, 1.8],
  [-0.8, 0.6, 1.8],
  [0.8, 0.6, -1.8],
  [-0.8, 0.6, -1.8]
]
/** Does the way from p to q go through the triangle a b c? They are places in pos. */
function crosses(p, q, pos, a, b, c) {
  const dx = q[0] - p.x,
    dy = q[1] - p.y,
    dz = q[2] - p.z,
    e1 = pos[b] - pos[a],
    e2 = pos[b + 1] - pos[a + 1],
    e3 = pos[b + 2] - pos[a + 2],
    f1 = pos[c] - pos[a],
    f2 = pos[c + 1] - pos[a + 1],
    f3 = pos[c + 2] - pos[a + 2],
    h1 = dy * f3 - dz * f2,
    h2 = dz * f1 - dx * f3,
    h3 = dx * f2 - dy * f1,
    det = e1 * h1 + e2 * h2 + e3 * h3
  if (Math.abs(det) < 1e-9) return false
  const s1 = p.x - pos[a],
    s2 = p.y - pos[a + 1],
    s3 = p.z - pos[a + 2],
    u = (s1 * h1 + s2 * h2 + s3 * h3) / det
  if (u < 0 || u > 1) return false
  const q1 = s2 * e3 - s3 * e2,
    q2 = s3 * e1 - s1 * e3,
    q3 = s1 * e2 - s2 * e1,
    v = (dx * q1 + dy * q2 + dz * q3) / det
  if (v < 0 || u + v > 1) return false
  const k = (f1 * q1 + f2 * q2 + f3 * q3) / det
  return k > 0.004 && k < 0.996
}
const _m = {},
  _a = {},
  _b = {},
  _c = {},
  _d = {},
  _g = {},
  _p = [0, 0, 0],
  _v = new THREE.Vector3()
