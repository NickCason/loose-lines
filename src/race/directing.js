import * as THREE from 'three'
import { clamp, hash2, lerp, smooth, wrapPi } from '../core/math.js'
import { Chase } from './camera.js'

/**
 * Where to stand while the run is shown again. Every camera is worked out from the tape for the moment asked for, never from the frame before, so a frame looks the same whether you played up to it or jumped to it.
 *   chase       the one you drove with
 *   trackside   tripods put where someone would sit down and sketch the road: low, outside a bend, with the car coming at you, past you and away
 *   wheel       a hand's breadth above the road beside a rear wheel, on the side the car slides to
 *   helicopter  from above, slowly round, out of the way of towers
 *   orbit       yours: drag, pinch, wheel (flip.look)
 *   director    cuts between them by itself, and is in the right place, in slow motion, when something happens
 */
export const CAMERAS = ['director', 'chase', 'trackside', 'wheel', 'helicopter', 'orbit']
const LEN = 3,
  WARM = 2,
  FPS = 60,
  NOTE = 30,
  DEG = 57.2958,
  HELI = 1,
  SLOW = 0.3
const curve = (a, b, c, d, u) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
const spot = () => ({ x: 0, y: 0, z: 0, yaw: 0 })

export class Directing {
  constructor(flip) {
    const S = (this.S = flip.S),
      T = (this.T = flip.T)
    this.flip = flip
    this.from = flip.from
    this.to = flip.to
    this.paths = new Map()
    this.me = [{}]
    this.tall = 0
    this.eye = new THREE.PerspectiveCamera(58, 1, 0.2, 1400)
    this.runner = new Chase(this.eye, S.ground, S.solids)
    this.runner.mode = S.chase.mode
    this.runner.rough = S.chase.rough
    this.see = new Sight(S)
    this.cuts = [this.from]
    for (let n = T.first + 1; n <= T.n; n++) if (T.cutAt(n)) this.cuts.push(n / NOTE)
    this.cuts.push(this.to + 1e-3)
    this.job = this._prepare()
  }
  /** Choosing places takes a while (a tenth of a second here, more on a phone), so it is done in small bites, a few milliseconds a frame. Until it is done the driving camera stands in. */
  *_prepare() {
    yield* this._flight()
    yield* this._sides()
    yield* findTripods(this.S, this.see)
    yield* this._walk(kept.get(this.S.map.id))
    yield* this._script()
  }
  /** Go on choosing for about this many milliseconds. True when everything is chosen. */
  work(ms = 1e9) {
    const t = performance.now()
    while (this.job) {
      if (this.job.next().done) this.job = null
      if (performance.now() - t > ms) break
    }
    return !this.job
  }
  /** Put camera C where `name` stands at second t (the page is already at t). Returns the name of the camera that is really looking. */
  aim(name, t, aspect, C) {
    this.tall = clamp(1.15 - aspect, 0, 0.75)
    C.clearViewOffset?.()
    C.up.set(0, 1, 0)
    if (this.job && name !== 'orbit') name = 'chase'
    const s = name === 'director' ? this.shot(t) : null
    let cam = s ? s.cam : name,
      at = s?.at
    if (cam === 'trackside' && !at) {
      at = this._post(t)
      if (!at) cam = 'helicopter'
    }
    if (cam === 'trackside') this._stand(at, t, aspect, C, s?.share)
    else if (cam === 'wheel') this._wheel(t, C, s?.front)
    else if (cam === 'helicopter') this._heli(t, C)
    else if (cam === 'orbit') this._orbit(C, t)
    else this._chase(t, aspect, C)
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this.take = at || s || cam
    return cam // take: which tripod, or which shot. When it changes, that was a cut
  }

  // ---- where the car is, and was, and will be
  /** The stretch around t in which nobody picked the car up and put it down somewhere else: from this.a to this.b. */
  _span(t) {
    const C = this.cuts
    let i = 0
    while (i < C.length - 2 && C[i + 1] <= t) i++
    this.a = C[i]
    this.b = Math.min(this.to, C[i + 1] - 1e-3)
    return this
  }
  _at(t, o) {
    return this.T.point(clamp(t, this.a, this.b), o)
  }
  /** The middle of where the car is between `before` and `after` seconds from t. */
  _mean(t, before, after, o, n = 6) {
    this._span(t)
    let x = 0,
      y = 0,
      z = 0
    for (let i = 0; i <= n; i++) {
      const p = this._at(t - before + ((before + after) * i) / Math.max(1, n), _p)
      x += p.x
      y += p.y
      z += p.z
    }
    o.x = x / (n + 1)
    o.y = y / (n + 1)
    o.z = z / (n + 1)
    return o
  }

  // ---- with the car
  /** The driving camera has a memory (it swings, it lags). So it is run over the notes three seconds at a time, always from two seconds earlier, and the run is kept. (It went on moving at its own pace while the game was in slow motion.) */
  _chase(t, aspect, C) {
    const c = Math.floor(t / LEN),
      key = c + '|' + aspect.toFixed(3)
    let P = this.paths.get(key)
    if (!P) {
      if (this.paths.size > 90) this.paths.clear()
      this.paths.set(key, (P = this._run(c * LEN, aspect)))
    }
    const f = clamp((t - c * LEN) * FPS, 0, LEN * FPS - 1e-6),
      i = Math.floor(f),
      u = f - i,
      q = (k, j) => P[clamp(i + j, 0, LEN * FPS) * 8 + k],
      w = (k) => curve(q(k, -1), q(k, 0), q(k, 1), q(k, 2), u)
    C.position.set(w(0), w(1), w(2))
    _q.set(q(3, 0), q(4, 0), q(5, 0), q(6, 0))
    _r.set(q(3, 1), q(4, 1), q(5, 1), q(6, 1))
    C.quaternion.slerpQuaternions(_q, _r, u)
    C.fov = lerp(q(7, 0), q(7, 1), u)
  }
  _run(t0, aspect) {
    const R = this.runner,
      o = this.me[0],
      E = this.eye,
      P = new Float32Array((LEN * FPS + 1) * 8),
      s0 = Math.max(this.from, t0 - WARM),
      warm = Math.round((t0 - s0) * FPS)
    this.T.view(s0, this.me, 1)
    R.snap(o)
    R.shake = 0
    R.k = 0
    R.fov = 58
    R.t = s0
    this._span(s0)
    for (let i = 0; i <= warm + LEN * FPS; i++) {
      const t = s0 + i / FPS
      this.T.view(Math.min(t, this.to), this.me, 1)
      if (t > this.b && t < this.to) {
        this._span(t)
        R.snap(o)
      }
      R.step(o, 1 / FPS / o.scale, aspect, { boost: o.boosting, jolt: o.jolt, high: this.S.tools.high(this.T.t0 + t) })
      const j = (i - warm) * 8
      if (j < 0) continue
      E.position.toArray(P, j)
      E.quaternion.toArray(P, j + 3)
      P[j + 7] = E.fov
    }
    return P
  }
  /** For every note: which side the wheel camera sits on (the side the car slides to; it changes only for a real slide, and swings round behind), and how far out there is room. */
  *_sides() {
    const T = this.T,
      k = T.mine + 3, // the slide angle
      n0 = T.first,
      N = T.n - n0 + 1,
      A = (this.side = new Float32Array(N)),
      B = (this.out = new Float32Array(N)),
      o = _p,
      G = this.S.ground
    let want = 1,
      x = 1,
      v = 0
    for (let i = 0; i < N; i++) {
      if (i % 60 === 0) yield
      const b = (T.raw(Math.min(T.n, n0 + i + 7), k) / 32767) * Math.PI
      if (Math.abs(b) > 0.28) want = b > 0 ? -1 : 1
      for (let j = 0; j < 2; j++) {
        v += ((want - x) * 60 - v * 15.5) / 60
        x += v / 60
      }
      A[i] = x
      T.point((n0 + i) / NOTE, o)
      const s = Math.sin(o.yaw),
        c = Math.cos(o.yaw)
      let w = 3.1
      for (; w > 1.9; w -= 0.4) {
        const px = o.x + c * x * w - s * 2.3,
          pz = o.z - s * x * w - c * 2.3
        if (this.see.room(px, o.y + 0.5, pz, 0.35) && G.at(px, pz, o.y + 0.6, -1, _g).y < o.y + 0.5) break
      }
      B[i] = w
    }
    const M = B.slice()
    for (let i = 0; i < N; i++) {
      let m = 9
      for (let j = -6; j <= 6; j++) m = Math.min(m, B[clamp(i + j, 0, N - 1)])
      M[i] = m
    }
    for (let i = 0; i < N; i++) {
      let m = 0
      for (let j = -5; j <= 5; j++) m += M[clamp(i + j, 0, N - 1)] / 11
      B[i] = m
    }
  }
  _wheel(t, C, front) {
    const v = this.flip.v,
      f = clamp(t * NOTE - this.T.first, 0, this.side.length - 1),
      n = Math.floor(f),
      m = Math.min(this.side.length - 1, n + 1),
      side = lerp(this.side[n], this.side[m], f - n),
      out = lerp(this.out[n], this.out[m], f - n),
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      at = (l, z) => [v.x + c * l + s * z, v.z - s * l + c * z]
    let [x, z] = at(side * (front ? Math.max(1.95, out * 0.86) : out), front ? 1.5 : -2.3 - 1.1 * (1 - side * side))
    const y = Math.max(v.y + 0.42, this.S.ground.at(x, z, v.y + 0.6, -1, _g).y + 0.24)
    C.position.set(x, y + 0.012 * Math.sin(t * 41) * Math.min(1, v.speed / 20), z)
    C.up.set(c * side * 0.05, 1, -s * side * 0.05)
    ;[x, z] = at(side * 0.4, front ? -1.5 : 0.6)
    C.lookAt(x, v.y + 0.6, z)
    C.fov = (front ? 58 : 50) + this.tall * 28
  }
  /** Every second: from which side and how high the car can be seen from the air, keeping to one side as long as possible. */
  *_flight() {
    const n = Math.ceil((this.to - this.from) / HELI) + 1,
      W = (this.sky = { w: new Float32Array(n), h: new Float32Array(n) }),
      m = spot(),
      a = spot(),
      b = spot(),
      TRY = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI]
    let was = null,
      off = 0
    for (let i = 0; i < n; i++) {
      const t = this.from + i * HELI
      this._mean(t, 1.3, 1.5, m, 8)
      this._mean(t, 3.2, 0, a)
      this._mean(t, 0, 3.2, b)
      const dir =
          Math.hypot(b.x - a.x, b.z - a.z) > 2 ? Math.atan2(b.x - a.x, b.z - a.z) : was === null ? this.T.point(t, _p).yaw : was - Math.PI,
        base = dir + Math.PI + 0.75 * Math.sin(t * 0.16 + 0.8)
      let best = [base + off, 19]
      look: for (const h of [19, 27, 38])
        for (const d of TRY) {
          const w = base + off + d,
            r = 17,
            x = m.x + Math.sin(w) * r,
            z = m.z + Math.cos(w) * r,
            y = m.y + h
          let ok = true
          for (const q of [-0.5, 0, 0.5]) {
            this._span(t)
            const p = this._at(t + q, _p)
            if (!this.see.clear(x, y, z, p.x, p.y + 0.8, p.z, 2.6)) {
              ok = false
              break
            }
          }
          if (ok) {
            best = [w, h]
            off = wrapPi(off + d) * 0.9
            break look
          }
        }
      const w = was === null ? best[0] : was + wrapPi(best[0] - was)
      W.w[i] = was = w
      W.h[i] = best[1]
      yield
    }
    for (const k of ['w', 'h']) {
      const s = W[k].slice()
      for (let i = 0; i < n; i++) {
        let x = 0
        for (let j = -1; j <= 1; j++) x += s[clamp(i + j, 0, n - 1)] / 3
        W[k][i] = x
      }
    }
  }
  _heli(t, C) {
    const W = this.sky,
      n = W.w.length,
      f = clamp((t - this.from) / HELI, 0, n - 1.001),
      i = Math.floor(f),
      u = f - i,
      g = (a) => curve(a[Math.max(0, i - 1)], a[i], a[Math.min(n - 1, i + 1)], a[Math.min(n - 1, i + 2)], u),
      w = g(W.w),
      h = g(W.h) + this.tall * 12,
      r = 17 + this.tall * 8,
      m = this._mean(t, 1.3, 1.5, _m, 8),
      c = this._mean(t, 0.35, 0.35, _n, 4),
      x = m.x + Math.sin(w) * r,
      z = m.z + Math.cos(w) * r
    C.position.set(x, Math.max(m.y + h, this.S.ground.land(x, z) + 8), z)
    C.lookAt(lerp(c.x, m.x, 0.35), c.y + 0.4, lerp(c.z, m.z, 0.35))
    C.fov = clamp(38 - (h - 19) * 0.55, 26, 38)
  }
  _orbit(C, t) {
    const v = this.flip.v,
      o = this.flip.look
    let r = 0
    for (let i = -3; i <= 3; i++) r += this._reach(t + i * 0.13, o.yaw, o.pitch, o.dist + this.tall * 3) / 7
    const x = v.x + Math.sin(o.yaw) * Math.cos(o.pitch) * r,
      z = v.z + Math.cos(o.yaw) * Math.cos(o.pitch) * r,
      y = v.y + 0.5 + Math.sin(o.pitch) * r
    C.position.set(x, Math.max(y, this.S.ground.at(x, z, y, -1, _g).y + 0.35), z)
    C.lookAt(v.x, v.y + 0.6, v.z)
    C.fov = o.fov + this.tall * 20
  }

  /** How far from the car one can go that way before standing in a wall. */
  _reach(t, yaw, pitch, far) {
    const p = this._span(t)._at(t, _p),
      sx = Math.sin(yaw) * Math.cos(pitch),
      sy = Math.sin(pitch),
      sz = Math.cos(yaw) * Math.cos(pitch)
    for (let d = 2.4; d < far; d += 0.8)
      if (!this.see.room(p.x + sx * d, p.y + 0.5 + sy * d, p.z + sz * d, 0.3, 1.5)) return Math.max(2.2, d - 0.6)
    return far
  }

  // ---- beside the road
  /** From tripod to tripod, for the whole run: this.posts = [{ a, b, at }]. The road says which one it should be (there are two sets, one for every other lap); but a car that has left the road may be out of its sight, and then a place is found for that moment alone (at is null where there is none: the helicopter goes). */
  *_walk(P) {
    const L = (this.posts = []),
      DT = 0.25,
      R = this.S.road
    let run = null
    for (let t = this.from; t < this.to + DT; t += DT) {
      const o = this._span(t)._at(t, _p),
        q = R.nearest(o.x, o.z, -1, _g, o.y),
        i = P.cover[this.T.lap(t) % 2][q.i],
        p = i < 0 ? null : P.list[i]
      if (!run || run.at !== p) {
        if (run) run.b = t
        L.push((run = { a: t, b: t, at: p, n: 0, seen: 0 }))
      }
      run.n++
      run.b = t + DT
      if (p && this._sees(p, t)) run.seen++
      if (run.n % 8 === 0) yield
    }
    for (let k = 0; k < L.length; k++) {
      const r = L[k]
      if (r.at && r.seen > r.n * 0.62) continue
      const n = Math.max(1, Math.round((r.b - r.a) / 3)),
        d = (r.b - r.a) / n,
        out = []
      for (let j = 0; j < n; j++) {
        const a = r.a + j * d
        out.push({ a, b: a + d, at: this._corner(a + d / 2, { before: d * 0.4, after: d * 0.4 }) })
        yield
      }
      L.splice(k, 1, ...out)
      k += n - 1
    }
  }
  /** Is the car in sight of p at t? And for how much of the time from a to b (at: a tripod, or null for whichever is the one to be at)? */
  _sees(p, t) {
    const c = this._span(t)._at(t, _p)
    return Math.hypot(c.x - p.x, c.z - p.z) < 95 && this.see.clear(p.x, p.y, p.z, c.x, c.y + 0.9, c.z)
  }
  _seen(at, a, b) {
    let n = 0
    for (let i = 0; i < 8; i++) {
      const t = a + ((b - a) * (i + 0.5)) / 8,
        p = at || this._post(t)
      if (p && this._sees(p, t)) n++
    }
    return n / 8
  }
  _post(t) {
    const L = this.posts
    let a = 0,
      b = L.length - 1
    while (a < b) {
      const m = (a + b + 1) >> 1
      if (L[m].a <= t) a = m
      else b = m - 1
    }
    return L[a]?.at || null
  }
  /** Look at the car from p: panning a little late, so that it runs through the picture; the lens as long as the distance asks for; a hand that is nearly steady. */
  _stand(p, t, aspect, C, share = aspect > 1 ? 0.27 : 0.5) {
    const c = this._mean(t, 0, 0, _m, 0),
      l = this._mean(t, 0.42, 0, _n, 5),
      dx = c.x - p.x,
      dz = c.z - p.z,
      az = Math.atan2(dx, dz),
      off = wrapPi(Math.atan2(l.x - p.x, l.z - p.z) - az)
    let D = 0
    for (let i = -2; i <= 2; i++) {
      const q = this._at(t + i * 0.2, _p)
      D += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 5
    }
    const want = 2.3 / share / Math.max(2, D),
      fv = clamp(2 * Math.atan(want / aspect), 0.21, 1.02),
      lim = Math.atan(Math.tan(fv / 2) * aspect) * 0.48,
      pan = az + lim * Math.tanh(off / lim) + 0.0016 * Math.sin(t * 2.3) + 0.0011 * Math.sin(t * 3.7 + 1),
      el = Math.atan2(c.y + 0.5 - p.y, Math.hypot(dx, dz)) + fv * 0.13 + 0.0012 * Math.sin(t * 2.9 + 2)
    C.position.set(p.x, p.y, p.z)
    C.lookAt(p.x + Math.sin(pan) * Math.cos(el) * 10, p.y + Math.sin(el) * 10, p.z + Math.cos(pan) * Math.cos(el) * 10)
    C.fov = fv * DEG
  }
  /** A tripod for one moment: somewhere round where the car is at t from which it can be seen coming, there, and going. low: near the ground. */
  _corner(t, { low = false, before = 1, after = 0.9 } = {}) {
    this._span(t)
    const path = [-before, -before * 0.55, -0.25, 0, 0.35, after].map((d) => ({ ...this._at(t + d, _p) })),
      c = path[3],
      a = path[2],
      b = path[4],
      dir = Math.atan2(b.x - a.x, b.z - a.z),
      G = this.S.ground,
      D = this.S.data
    let best = null,
      bs = 0
    for (let k = 0; k < 18; k++)
      for (const r of [8, 12])
        for (const h of low ? [0.45, 1.2] : [1.3, 3.4]) {
          const w = (k / 18) * 6.2832,
            x = c.x + Math.sin(w) * r,
            z = c.z + Math.cos(w) * r
          if (x < D.x0 + 4 || z < D.z0 + 4 || x > D.x0 + D.nx * 64 - 4 || z > D.z0 + D.nz * 64 - 4) continue
          const y = Math.max(G.at(x, z, c.y + 1.5, -1, _g).y, D.waterY ?? -1e9) + h
          if (y < c.y - 3 || y > c.y + 9 || !this.see.room(x, y, z)) continue
          let n = 0,
            near = 99
          for (let i = 0; i < 6; i++) {
            const q = path[i]
            near = Math.min(near, Math.hypot(q.x - x, q.z - z))
            if (this.see.clear(x, y, z, q.x, q.y + 0.7, q.z)) n += [0.7, 1, 1.4, 1.6, 1.1, 0.8][i]
          }
          if (near < 3.2 || n < 3.6) continue
          const f = Math.abs(wrapPi(w - dir)),
            s = n + 1.5 * smooth(0.25, 0.9, f) * smooth(2.7, 1.7, f) - Math.abs(r - 10) * 0.06 + hash2(k, Math.round(t * 10)) * 0.3
          if (s > bs) {
            bs = s
            best = { x, y, z }
          }
        }
    return best
  }

  // ---- the cutting
  /** The shot for second t. */
  shot(t) {
    const L = this.shots
    let a = 0,
      b = L.length - 1
    while (a < b) {
      const m = (a + b + 1) >> 1
      if (L[m].a <= t) a = m
      else b = m - 1
    }
    return L[a]
  }
  /** The director slows the picture down for the best moments. */
  pace(t) {
    if (this.flip.camera !== 'director' || this.job) return 1
    const s = this.shot(t)
    return s.slow ? lerp(1, SLOW, smooth(s.slow[0] - 0.14, s.slow[0] + 0.03, t) * smooth(s.slow[1] + 0.35, s.slow[1], t)) : 1
  }
  /** First the great moments get their shots, then the time in between is filled: mostly tripods, now and then along with the car. The same run always makes the same film. */
  *_script() {
    const from = this.from,
      to = this.to,
      keys = [],
      free = (a, b) => keys.every((k) => b <= k.a + 0.05 || a >= k.b - 0.05),
      M = this.flip.marks.filter((m) => m.w > 1).sort((a, b) => b.w - a.w)
    let turn = 0
    for (const m of M) {
      const t = m.t
      let s = null
      yield
      if (m.what === 'smash' || m.what === 'person') {
        const big = m.what === 'smash',
          at = this._corner(t + 0.1)
        s = at
          ? { a: t - 1, b: t + (big ? 1.7 : 1.2), cam: 'trackside', at, share: 0.36, slow: m.w >= 2 ? [t - 0.05, t + 0.6] : null }
          : big
            ? { a: t - 1.2, b: t + 1.6, cam: 'chase', slow: [t - 0.05, t + 0.5] }
            : null
      } else if (m.what === 'jump') {
        const at = this._corner(t + m.len * 0.55, { low: true, before: 0.5 + m.len * 0.55, after: 0.5 + m.len * 0.5 })
        s = at
          ? { a: t - 0.7, b: t + m.len + 0.9, cam: 'trackside', at, share: 0.3, slow: [t + 0.05, t + m.len * 0.7] }
          : { a: t - 0.8, b: t + m.len + 0.7, cam: 'wheel' }
      } else if (m.what === 'figure') s = { a: t - 3, b: t + 1.2, cam: 'helicopter' }
      else if (m.what === 'slide' && m.len > 1.8)
        s = [
          { a: t - 0.2, b: t + Math.min(m.len, 4), cam: 'wheel', front: turn % 2 === 0 },
          { a: t - 1, b: t + Math.min(m.len, 4.5) + 0.3, cam: 'trackside', at: this._post(t + 0.5) },
          { a: t - 0.5, b: t + Math.min(m.len, 5), cam: 'helicopter' }
        ][turn++ % 3]
      else if (m.what === 'pass') s = { a: t - 1.7, b: t + 1.5, cam: turn++ % 2 ? 'helicopter' : 'trackside' }
      else if (m.what === 'finish') s = { a: t - 2.2, b: t + 1.2, cam: 'trackside' }
      if (!s) continue
      s.a = clamp(s.a, from, to)
      s.b = clamp(s.b, from, to)
      if (s.cam === 'trackside' && this._seen(s.at, s.a, s.b) < 0.6) {
        s.cam = 'chase'
        s.at = null
      }
      if (s.b - s.a > 1.1 && free(s.a, s.b)) keys.push(s)
    }
    keys.sort((a, b) => a.a - b.a)
    const out = [],
      fill = ['trackside', 'chase', 'trackside', 'helicopter', 'trackside', 'wheel']
    let k = 0,
      t = from
    const run = (a, b) => {
      while (b - a > 0.02) {
        let cam = fill[k++ % fill.length],
          end = a + (cam === 'chase' ? 4.2 : cam === 'helicopter' ? 4.6 : 3.4),
          at = null
        if (cam === 'trackside') {
          at = this._post(a + 0.6)
          if (at) {
            end = a + 0.6
            while (end < b && end < a + 5.5 && this._post(end) === at) end += 0.2
            end = Math.max(end + 0.3, a + 1.8)
          } else cam = 'helicopter'
        } // for as long as that tripod is the one to be at
        this._span(a + 0.05)
        if (this.b > a + 0.2 && this.b < end - 0.05) end = this.b + 1e-3
        if (b - end < 1.3) end = b
        if (cam === 'trackside' && this._seen(at, a, Math.min(end, b)) < 0.7) {
          cam = 'chase'
          at = null
        }
        out.push({ a, b: end, cam, at, front: cam === 'wheel' && k % 4 === 0 })
        a = end // an UNDO is a cut
      }
    }
    for (const s of keys) {
      if (s.a - t > 1.2) run(t, s.a)
      else s.a = t
      out.push(s)
      t = s.b
    }
    if (to - t > 1.2 || !out.length) run(t, to)
    else out[out.length - 1].b = to
    if (!out.length) out.push({ a: from, b: to, cam: 'chase' })
    this.shots = out
  }
}
const _p = spot(),
  _m = spot(),
  _n = spot(),
  _g = {},
  _q = new THREE.Quaternion(),
  _r = new THREE.Quaternion()

/** Can one see from A to B, over the land and past anything big (over: metres to add on top, for roofs)? And is there room for a head? */
export class Sight {
  constructor(S) {
    this.g = S.ground
    this.s = S.solids
    this.seen = new Int32Array(S.data.objects)
    this.k = 0
  }
  /** gone(i): true if thing i is no longer there. */
  clear(ax, ay, az, bx, by, bz, over = 0, gone = null) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 3.5)),
      D = this.s.d.solids
    this.k++
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        x = ax + dx * u,
        y = ay + dy * u,
        z = az + dz * u
      if (i && i < n && this.g.land(x, z) > y + 0.1) return false
      const l = this.s.grid.get(Math.floor(x / 8) * 8192 + Math.floor(z / 8))
      if (!l) continue
      for (const q of l) {
        if (q < 1 || this.seen[q] === this.k) continue
        this.seen[q] = this.k
        const o = q * 16,
          y0 = D[o + 5],
          y1 = D[o + 6]
        if (y1 - y0 < 0.6 || Math.max(D[o + 2], D[o + 3]) < 0.3 || gone?.(q)) continue
        if (this._hits(ax - D[o], ay, az - D[o + 1], dx, dy, dz, D[o + 2], D[o + 3], y0, y1 > 4 + y0 ? y1 + over : y1, D[o + 4]))
          return false
      }
    }
    return true
  }
  /** Does the line from p along d pass through the box? */
  _hits(px, py, pz, dx, dy, dz, hx, hz, y0, y1, yaw) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    let a = 0,
      b = 1
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? px * c - pz * s : k === 1 ? px * s + pz * c : py,
        d = k === 0 ? dx * c - dz * s : k === 1 ? dx * s + dz * c : dy,
        lo = k === 0 ? -hx : k === 1 ? -hz : y0,
        hi = k === 0 ? hx : k === 1 ? hz : y1
      if (Math.abs(d) < 1e-9) {
        if (p < lo || p > hi) return false
        continue
      }
      const t0 = (lo - p) / d,
        t1 = (hi - p) / d
      a = Math.max(a, Math.min(t0, t1))
      b = Math.min(b, Math.max(t0, t1))
      if (a > b) return false
    }
    return true
  }
  /** big: leave out what is smaller than this. */
  room(x, y, z, r = 0.7, big = 0) {
    const D = this.s.d.solids
    for (const [ox, oz] of AROUND) {
      const l = this.s.grid.get(Math.floor((x + ox * r) / 8) * 8192 + Math.floor((z + oz * r) / 8))
      if (l)
        for (const q of l) {
          if (q < 1) continue
          const o = q * 16
          if (y < D[o + 5] - 0.4 || y > D[o + 6] + 0.4 || Math.max(D[o + 2], D[o + 3]) < big) continue
          const c = Math.cos(D[o + 4]),
            s = Math.sin(D[o + 4]),
            dx = x - D[o],
            dz = z - D[o + 1]
          if (Math.abs(dx * c - dz * s) < D[o + 2] + r && Math.abs(dx * s + dz * c) < D[o + 3] + r) return false
        }
    }
    return big > 0 || y > this.g.land(x, z) + 0.2
  }
}
const AROUND = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
]

const kept = new Map()
/**
 * Tripods all round a road, chosen once per sheet from the shape of the road and what stands beside it. Every ten metres, on both sides, at five distances and heights, someone sits down and looks: how much of the road do I see, how far does my head turn, is it a bend, am I outside it, does the car come at me first?
 * Then the road is shared out among the best. cover[k][i]: which tripod watches metre i, on odd and even laps.
 */
export function* findTripods(S, see = new Sight(S)) {
  if (kept.has(S.map.id)) return
  const R = S.road,
    D = S.data,
    W = D.waterY ?? -1e9,
    all = [],
    near = {},
    STEP = 5,
    N = Math.ceil(R.length / STEP),
    at = Array.from({ length: N }, (_, i) => R.at(i * STEP, 0, {})),
    mod = (i) => ((i % N) + N) % N
  for (let i = 0; i < N; i += 2, yield)
    for (const side of [1, -1])
      for (const [gap, h] of [
        [1.3, 0.5],
        [2.6, 1.5],
        [6, 1.1],
        [9, 2.6],
        [15, 5]
      ]) {
        const c = at[i],
          d = side * (c.w / 2 + gap),
          x = c.x + Math.cos(c.yaw) * d,
          z = c.z - Math.sin(c.yaw) * d
        if (x < D.x0 + 5 || z < D.z0 + 5 || x > D.x0 + D.nx * 64 - 5 || z > D.z0 + D.nz * 64 - 5) continue
        const lie = R.nearest(x, z, -1, near)
        if (Math.max(Math.abs(lie.d), lie.dist) - lie.w / 2 < 0.8 && Math.abs(lie.y - c.y) < 4) continue
        const base = Math.max(S.ground.land(x, z), W),
          drop = c.y - base
        if (drop > 9 || drop < -7) continue
        const y = (drop > 2.5 ? c.y : base) + h
        if (!see.room(x, y, z)) continue // over a drop the tripod stands on long legs
        const sees = (j) => {
          const r = at[mod(j)]
          return see.clear(x, y, z, r.x, r.y + 0.7, r.z)
        }
        if (!sees(i)) continue
        let a = i,
          b = i
        while (i - a < 16 && sees(a - 1)) a--
        while (b - i < 9 && sees(b + 1)) b++
        if (b - a < 7) continue
        let swing = 0,
          turn = 0,
          bend = 0,
          old = null
        for (let j = a; j <= b; j++) {
          const r = at[mod(j)],
            w = Math.atan2(r.x - x, r.z - z)
          if (old !== null) swing += Math.abs(wrapPi(w - old))
          old = w
          turn += Math.abs(r.k) * STEP
          bend += r.k * STEP
        }
        all.push({
          x,
          y,
          z,
          i,
          a,
          b,
          side,
          h,
          score:
            Math.min(b - a, 18) / 18 +
            Math.min(swing, 2.4) * 0.29 +
            Math.min(turn, 1.7) * 0.55 +
            (bend * side < -0.25 ? 0.35 : 0) +
            (i - a > 5 ? 0.35 : 0) -
            Math.abs(gap - 3) / 40 +
            hash2(i * 7 + gap * 3, side * 5) * 0.2
        })
      }
  // walk round the road; at every cut take the tripod that sees best and longest from here on, and not the like of the last one
  const cover = [0, 1].map(() => new Int16Array(R.n).fill(-1)),
    used = new Set()
  for (const set of cover)
    for (let s = 0, last = null; s < N; ) {
      let best = null,
        bs = -1e9,
        left = 0
      for (const p of all) {
        const past = mod(s - p.a),
          l = p.b - p.a - past
        if (l < 6) continue
        const v =
          p.score +
          Math.min(l, 20) * 0.045 -
          (past > p.i - p.a - 3 ? 0.8 : 0) -
          (last?.side === p.side ? 0.15 : 0) -
          (last?.h === p.h ? 0.2 : 0) -
          (used.has(p) ? 0.7 : 0)
        if (v > bs) {
          bs = v
          best = p
          left = l
        }
      }
      if (!best) {
        s++
        continue
      }
      const e = Math.min(N, s + Math.min(left, 22)),
        k = all.indexOf(best)
      for (let m = Math.round((s * STEP) / R.ds); m < Math.min(R.n, Math.round((e * STEP) / R.ds)); m++) set[m] = k
      used.add(best)
      last = best
      s = e
    }
  kept.set(S.map.id, { list: all, cover })
}
