import * as THREE from 'three'
import { clamp, smooth, wrapPi } from '../core/math.js'
import { OBJ_TEX, SURFACES } from '../kit/world.js'
import { CAMERAS, Directing, findTripods } from './directing.js'
import { moments } from './moments.js'

/**
 * The flip-book: watch the run again.
 *
 * Tape takes notes while you drive: where the cars were, thirty times a second, and what was drawn or heard, and when. It writes into arrays made beforehand, so a race leaves next to no garbage behind (some 4 kB a second), and it costs next to nothing. Everything else in this world is a function of the clock and of lists of events that UNDO keeps anyway.
 * Flip plays it back. For any moment it works out the whole page from the notes, never from the frame before, so jumping to a moment and playing up to it give the same picture. When it shuts, the race is exactly where you left it.
 *
 * For the interface:
 *   game.flipbook(true)      open it (from the pause slip, or after the finish). Returns session.flip, or null when there is nothing to see yet. game.flipbook(false) shuts it: the game is paused, or finished, as it was before.
 *   session.flip             null while shut. Read it or write to it at any time:
 *     .t .from .to           seconds since GO. Set .t to jump, backwards as easily as forwards (while a finger is on the scrubber set .held = true, so that it waits)
 *     .playing .speed        true or false; 1 as it was, 0.25 slow, -1 backwards
 *     .camera .cameras       one of the names in .cameras: director chase trackside wheel helicopter orbit
 *     .shot                  the camera looking right now (the director changes it by itself)
 *     .marks                 [{ t, what, text, w }] the good moments, in order. what: smash slide gold jump plane figure pass person tool giant nib lap undo finish; w: how good, from 0 to 6
 *     .who                   with two people (duo.js): whose drive is watched, 0 or 1. Set it to change over; the cameras and the marks are then the other one's
 *     .turn(dx, dy) .zoom(k) the orbit camera: radians round and up; k > 1 is farther away
 *     .next(dir)             jump to just before the next (1) or the last (-1) good moment
 *     .show(aspect)          draw this moment now, without waiting for the next frame (for small pictures of it); .direct.pace(t): how slow the director plays second t
 *   game.clip({ shape, seconds, fps })   see clip.js
 *   events                   'flip' { on } when it opens and shuts; 'flip' { on: true, end: true } when it has played to the last page
 */
export const RATE = 30
const SUB = 4,
  CUT = 1 << 11,
  JUMP = 1.44 // physics steps per note; "this car was put down somewhere else"; square of a step no car can make by driving (1.2 m in 1/120 s)
const NQ = 9,
  NM = 17,
  NG = 2,
  ANG = 32767 / Math.PI,
  LEAN = 20000,
  UP = 100000,
  VEL = 256,
  ONE = 30000 // numbers noted per car, on top of that for everybody at a wheel, for the page (and after that one more for everybody at a wheel); how each is squeezed into 16 bits
const WHAT = { break: 1, toss: 2, knock: 3, bump: 4, trigger: 5, person: 6, flutter: 7, car: 8 }
const q16 = (v, k) => {
  v = Math.round(v * k)
  return v > 32767 ? 32767 : v < -32767 ? -32767 : v
}
const near16 = (d) => d - 65534 * Math.round(d / 65534) // the short way round, for angles squeezed into 16 bits
/** How far each wheel of the player's car is up in its arch, as hero.js draws it: from 10 cm down to 5 cm up, in a byte each, two to a number. The lean of the body says one part of it, and c.wFL to c.wRR the rest. */
const WHEEL = ['wFL', 'wFR', 'wRL', 'wRR'],
  arch = (c, i) => c.Z[i] * (Math.tan(c.pitch) - Math.tan(c.gp)) - c.X[i] * (Math.tan(c.roll) - Math.tan(c.gr)) - c.heave,
  up8 = (c, i) => Math.round(clamp((arch(c, i) + c[WHEEL[i]] + 0.1) / 0.15) * 255),
  two = (c, i) => ((up8(c, i) << 8) | up8(c, i + 1)) - 32768
/** A smooth curve through four evenly spaced values, from b (u = 0) to c (u = 1). */
const curve = (a, b, c, d, u) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))

/** Send a whole buffer, or the whole table of objects, to the graphics card. All of it is said outright: whatever is touched later in the same frame would otherwise turn "everything" into "only that". */
const whole = (a) => {
    a.clearUpdateRanges()
    a.addUpdateRange(0, a.array.length)
    a.needsUpdate = true
  },
  table = (page) => {
    const t = page.objTex,
      w = t.image.width * 4
    t.clearUpdateRanges()
    for (let r = 0; r < t.image.height; r++) t.addUpdateRange(r * w, w)
    t.needsUpdate = true
  }
/** Columns of numbers, written round and round: entry i sits in row i % cap. Column t is the time. */
class Log {
  constructor(cap, cols) {
    this.cap = cap
    this.n = 0
    this.bytes = 0
    for (const k in cols) {
      const [T, w = 1] = cols[k]
      this[k] = new T(cap * w)
      this.bytes += this[k].byteLength
    }
  }
  get first() {
    return Math.max(0, this.n - this.cap)
  }
  /** How many had happened by time t. */
  count(t) {
    let a = this.first,
      b = this.n
    const T = this.t,
      c = this.cap
    t += 2e-4
    while (a < b) {
      const m = (a + b) >> 1
      if (T[m % c] <= t) a = m + 1
      else b = m
    }
    return a
  }
}

export class Tape {
  /** minutes: how much of the end of a drive to keep. A race is about three minutes long. */
  constructor(S, minutes = S.mode === 'race' ? 4 : 8) {
    const race = S.mode === 'race',
      C = (this.C = S.cars.length),
      D = S.data,
      F = Float32Array,
      I = Int16Array,
      B = Uint8Array
    this.S = S
    this.rate = RATE
    this.on = false
    this.n = -1
    this.t0 = S.time
    this.cap = Math.round(RATE * 60 * minutes)
    const P = (this.people = S.people || 1) // the first so many cars have somebody at the wheel. About those everything is noted
    this.who = 0 // and this is the one who is watched when the notes are read
    this.nq = C * NQ + P * NM + NG + P
    this.P = new F(this.cap * C * 3)
    this.Q = new I(this.cap * this.nq)
    this.sub = new F(2 * 3 * C * 4)
    this.was = new F(C * 4)
    this.fine = new Log(1500, { i: [Int32Array], v: [F, 12] }) // a knock is over in less than a note: there, all four steps are kept
    this.marks = new Log(race ? 48000 : 40000, { t: [F], p: [I, 3], yaw: [B], k: [B], look: [B], link: [Uint16Array] })
    this.starts = new Log(4000, { i: [Int32Array], v: [F, 6] })
    this.kx = 65000 / (Math.max(D.nx, D.nz) * 64)
    this.x0 = D.x0
    this.z0 = D.z0
    this.puffs = new Log(4000, { t: [F], v: [F, 16] })
    this.bursts = new Log(2000, { t: [F], v: [F, 8], seed: [Int32Array], at: [Int32Array] })
    this.soaks = new Log(5000, { t: [F], v: [F, 5] })
    this.sounds = new Log(4000, { t: [F], v: [F, 6], kind: [B], what: [B], by: [Int8Array] })
    this.kinds = []
    this.notes = [] // kinds: the names of the sounds, as they turn up
    S.marks.tape = S.puffs.tape = S.splint.tape = this
    const page = S.page,
      soak = page.soak
    page.soak = (x, z, r, k = 1, T = 1.7) => {
      this.soak(x, z, r, k, T)
      soak.call(page, x, z, r, k, T)
    }
  }
  get first() {
    return Math.max(0, this.n - this.cap + 1)
  }
  get bytes() {
    let b = this.P.byteLength + this.Q.byteLength + this.sub.byteLength
    for (const k of ['fine', 'marks', 'starts', 'puffs', 'bursts', 'soaks', 'sounds']) b += this[k].bytes
    return b
  }
  /** A clean tape. Nothing is noted until GO. (ht: UNDO keeps its own pictures of the cars at the same rate; the two stay in step, so an UNDO always lands on a note.) */
  reset() {
    this.on = false
    this.n = -1
    for (const k of ['fine', 'marks', 'starts', 'puffs', 'bursts', 'soaks', 'sounds']) this[k].n = 0
    this.notes.length = 0
  }
  start() {
    const S = this.S
    this.reset()
    this.on = true
    S.ht = 0
    this.t0 = S.time
    this.end = 1e9
    this.n = 0
    this.j = 0
    this.cut = 0
    this.skip = 0
    this.puff0 = S.puffs.i
    this.burst0 = S.splint.i
    this.mark0 = S.marks.head
    this._last()
    this._write()
    table(S.page)
  } // table: on a sheet with moving things the first upload of the table is only the few rows those touched; the rest stayed empty on the card, and houses took their colour from the wrong place
  _last() {
    const L = this.was
    this.S.cars.forEach((c, i) => {
      L[i * 4] = c.x
      L[i * 4 + 1] = c.y
      L[i * 4 + 2] = c.z
      L[i * 4 + 3] = c.yaw
    })
  }

  // ---- notes about the cars
  /** The session as person k sees it. */
  _seat(k) {
    return this.S.seats?.[k] ?? this.S
  }
  /** After every physics step. */
  step() {
    if (!this.on) return
    const S = this.S,
      C = S.cars,
      L = this.was
    if (S.time > this.end) {
      this.on = false
      return
    }
    for (let i = 0; i < C.length; i++) {
      const c = C[i],
        q = i * 4,
        dx = c.x - L[q],
        dz = c.z - L[q + 2]
      if (dx * dx + dz * dz > JUMP) this.cut |= 1 << i
      L[q] = c.x
      L[q + 1] = c.y
      L[q + 2] = c.z
      L[q + 3] = c.yaw
    }
    if (this.j < SUB - 1) {
      this.sub.set(L, (((this.n + 1) & 1) * 3 + this.j++) * this.C * 4)
      return
    }
    this.j = 0
    this.n++
    this._write()
    this.cut = 0
    if (this.n - 1 > this.skip) this._check(this.n - 1)
  }
  _write() {
    const S = this.S,
      P = this.P,
      Q = this.Q,
      r = this.n % this.cap
    let p = r * this.C * 3,
      q = r * this.nq
    for (let i = 0; i < this.C; i++) {
      const c = S.cars[i]
      P[p++] = c.x
      P[p++] = c.y
      P[p++] = c.z
      Q[q++] = q16(wrapPi(c.yaw), ANG)
      Q[q++] = q16(c.pitch, LEAN)
      Q[q++] = q16(c.roll, LEAN)
      Q[q++] = q16(c.heave, UP)
      Q[q++] = q16(c.wheelA, 40000)
      Q[q++] = q16(c.fwd, VEL)
      Q[q++] = q16(c.rpm, ONE)
      Q[q++] =
        (c.slide ? 1 : 0) |
        (c.grounded ? 2 : 0) |
        (c.hand ? 4 : 0) |
        (c.brakeLight ? 8 : 0) |
        ((c.gear & 7) << 4) |
        (Math.max(0, SURFACES.indexOf(c.surf)) << 7) |
        (this.cut & (1 << i) ? CUT : 0)
      Q[q++] = q16(c.fold, ONE) // how much of a paper plane it is
    }
    for (let k = 0; k < this.people; k++) {
      const c = S.cars[k],
        me = this._seat(k)
      Q[q++] = q16(c.vx, VEL)
      Q[q++] = q16(c.vz, VEL)
      Q[q++] = q16(c.vy, VEL)
      Q[q++] = q16(wrapPi(c.beta), ANG)
      Q[q++] = q16(c.spin, ONE)
      Q[q++] = q16(c.gp, LEAN)
      Q[q++] = q16(c.gr, LEAN)
      Q[q++] = q16(c.y - c.gy, 2000)
      Q[q++] = q16(c.ay, 500)
      Q[q++] = q16(c.steer, ONE)
      Q[q++] = q16(c.throttle, ONE)
      Q[q++] = q16(c.boosting, ONE)
      Q[q++] = q16(me.jolt, LEAN)
      Q[q++] = q16(me.as?.edge ?? 0, LEAN)
      Q[q++] = two(c, 0)
      Q[q++] = two(c, 2) // edge: what the session told the sound about the tyres; then the wheels in their arches
      Q[q++] = me.score.mult
    }
    Q[q++] = q16(S.page.u.uSkySoak.value, ONE)
    Q[q++] = q16(Math.min(1300, S.page.u.uReveal.value.z), 25)
    for (let k = 0; k < this.people; k++) {
      const me = this._seat(k)
      Q[q++] = (me.pos & 15) | ((me.lap & 255) << 4) | (clamp(Math.round(S.scale * 15), 1, 15) << 12) // place, lap, and how slow the slow motion was
    }
  }
  /** Was the curve through the notes good enough between note m - 1 and note m? If not, keep the steps in between. */
  _check(m) {
    const F = this.sub,
      o = _p
    this._rows(m - 1)
    for (let i = 0; i < this.C; i++) {
      let bad = this._car(i).jump
      for (let j = 0; j < SUB - 1 && !bad; j++) {
        const q = ((m & 1) * 3 + j) * this.C * 4 + i * 4
        this._cubic(i, (j + 1) / SUB, o)
        bad = (o.x - F[q]) ** 2 + (o.y - F[q + 1]) ** 2 + (o.z - F[q + 2]) ** 2 > 1e-4 || Math.abs(wrapPi(o.yaw - F[q + 3])) > 0.005
      }
      if (bad) {
        const L = this.fine,
          s = L.n++ % L.cap
        L.i[s] = m * 8 + i
        for (let j = 0; j < SUB - 1; j++)
          for (let k = 0; k < 4; k++) L.v[s * 12 + j * 4 + k] = F[((m & 1) * 3 + j) * this.C * 4 + i * 4 + k]
      }
    }
  }
  /** UNDO: what came after now never happened. The colour it left on the page did, so that stays, and soaks in now. */
  undo() {
    if (!this.on) return
    const S = this.S,
      t = S.time,
      n = clamp(Math.round((t - this.t0) * RATE), 0, this.n),
      L = this.fine,
      o = _p
    while (L.n && L.i[(L.n - 1) % L.cap] >> 3 > n) L.n--
    if (n > this.first) {
      this._rows(n - 1)
      for (let i = 0; i < this.C; i++) {
        const c = S.cars[i]
        this._car(i)
        this._cubic(i, 1, o)
        if (
          (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 0.04 &&
          Math.abs(wrapPi(o.yaw - c.yaw)) < 0.05 &&
          Math.abs(this.Q[(n % this.cap) * this.nq + i * NQ + 5] / VEL - c.fwd) < 2
        )
          continue
        this.cut |= 1 << i
        let have = false
        for (let k = L.n - 1; k >= 0 && k > L.n - 12; k--) if (L.i[k % L.cap] === n * 8 + i) have = true
        if (have) continue
        const s = L.n++ % L.cap
        L.i[s] = n * 8 + i
        for (let j = 0; j < SUB - 1; j++) {
          this._cubic(i, (j + 1) / SUB, o)
          L.v[s * 12 + j * 4] = o.x
          L.v[s * 12 + j * 4 + 1] = o.y
          L.v[s * 12 + j * 4 + 2] = o.z
          L.v[s * 12 + j * 4 + 3] = o.yaw
        }
      }
    } // put down differently from how it was: the old picture holds right up to the cut
    this.n = n
    this.j = 0
    this.skip = n
    S.ht = 0
    this._last()
    this._write()
    this.cut = 0
    for (const k of ['marks', 'puffs', 'bursts', 'sounds']) this[k].n = this[k].count(t)
    while (this.starts.n && this.starts.i[(this.starts.n - 1) % this.starts.cap] >= this.marks.n) this.starts.n--
    const W = this.soaks
    for (let i = W.n - 1; i >= W.first && W.t[i % W.cap] > t; i--) W.t[i % W.cap] = t
    while (this.notes.length && this.notes[this.notes.length - 1].t > t) this.notes.pop()
    this.notes.push({ t, e: 'undo' })
    this.showPuffs(t)
    this.showBursts(t)
  }

  // ---- notes about everything else
  /** who: with two people, whom it is about. */
  note(e, d, who) {
    if (e === 'go') return this.start()
    if (e === 'undone') return this.undo()
    if (!this.on) return
    if (e === 'finish') this.end = this.S.time + 4
    else if (e === 'nib') {
      const c = this.S.cars[who ?? 0]
      this._sound(WHAT.trigger, 'nib', 0, 0.75, 0, c.x, c.y, c.z)
    }
    if (/^(pop|lap|finish|nib|figure|gold|held|mult|finale|tool|hurt)$/.test(e) && this.notes.length < 4000)
      this.notes.push({ t: this.S.time, e, d, who })
  }
  /** Had any colour come to x z by then? t: by the clock of the session. */
  coloured(x, z, t) {
    const L = this.soaks
    for (let i = L.count(t) - 1; i >= L.first; i--) {
      const j = (i % L.cap) * 5
      if (Math.hypot(L.v[j] - x, L.v[j + 1] - z) < L.v[j + 2]) return true
    }
    return false
  }
  soak(x, z, r, k, T) {
    if (!this.on) return
    const L = this.soaks,
      s = L.n++ % L.cap,
      v = L.v
    L.t[s] = this.S.time
    v[s * 5] = x
    v[s * 5 + 1] = z
    v[s * 5 + 2] = r
    v[s * 5 + 3] = k
    v[s * 5 + 4] = T
  }
  puff(a, i, t) {
    if (!this.on) return
    const L = this.puffs,
      s = L.n++ % L.cap
    L.t[s] = t
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) L.v[s * 16 + k * 4 + j] = a[k].array[i + j]
  }
  burst(x, y, z, n, size, vx, vy, vz, t, seed) {
    if (!this.on) return
    const L = this.bursts,
      p = L.n ? (L.n - 1) % L.cap : -1,
      s = L.n++ % L.cap,
      v = L.v
    L.t[s] = t
    L.seed[s] = seed
    L.at[s] = p < 0 ? 0 : L.at[p] + L.v[p * 8 + 3]
    v[s * 8] = x
    v[s * 8 + 1] = y
    v[s * 8 + 2] = z
    v[s * 8 + 3] = n
    v[s * 8 + 4] = size
    v[s * 8 + 5] = vx
    v[s * 8 + 6] = vy
    v[s * 8 + 7] = vz
  }
  /** One piece of tyre mark, from a (where the last one ended) to b. */
  mark(a, b, yaw, width, t, color) {
    if (!this.on) return
    const M = this.marks,
      i = M.n++,
      s = i % M.cap
    let link = a.seg >= 0 ? i - a.seg : 0
    if (link > 65535) link = 0
    if (!link) {
      const Z = this.starts,
        j = Z.n++ % Z.cap,
        v = Z.v
      Z.i[j] = i
      v[j * 6] = a.x
      v[j * 6 + 1] = a.y
      v[j * 6 + 2] = a.z
      v[j * 6 + 3] = Math.atan2(a.z - a.lz, a.lx - a.x)
      v[j * 6 + 4] = a.k
      v[j * 6 + 5] = a.u
    }
    M.t[s] = t
    M.p[s * 3] = Math.round((b.x - this.x0) * this.kx) - 32500
    M.p[s * 3 + 1] = Math.round(b.y * 100)
    M.p[s * 3 + 2] = Math.round((b.z - this.z0) * this.kx) - 32500
    M.yaw[s] = Math.round((yaw * 128) / Math.PI) & 255
    M.k[s] = Math.round(clamp(b.k) * 255)
    M.look[s] = (color << 5) | Math.min(31, Math.round(width * 50))
    M.link[s] = link
    a.seg = i
  }
  _sound(what, kind, by, strength, delay, x, y, z, size = 0) {
    const L = this.sounds,
      s = L.n++ % L.cap,
      v = L.v
    let k = this.kinds.indexOf(kind)
    if (k < 0) k = this.kinds.push(kind) - 1
    L.t[s] = this.S.time
    L.what[s] = what
    L.kind[s] = k
    L.by[s] = by
    v[s * 6] = delay
    v[s * 6 + 1] = strength
    v[s * 6 + 2] = x
    v[s * 6 + 3] = y
    v[s * 6 + 4] = z
    v[s * 6 + 5] = size
  }
  /** Before the session empties its lists of what happened in this step. */
  hear() {
    if (!this.on) return
    const S = this.S,
      W = WHAT,
      mine = (e) => e.by >= 0 && e.by < this.people
    for (const e of S.solids.events) {
      const b = e.type
      if (b === 'break') this._sound(W.break, e.kind, e.by, clamp(0.25 + e.size * 0.16), e.fall || 0, e.x, e.y, e.z, e.size)
      else if (b === 'toss') this._sound(W.toss, e.kind, e.by, 0.5, 0, e.x, e.y, e.z, e.size)
      else if (b === 'knock') this._sound(W.knock, e.kind, -1, e.strength * 0.5, 0, e.x, e.y, e.z)
      else if (b === 'bump' && mine(e)) this._sound(W.bump, e.kind, e.by, clamp(0.3 + e.strength), 0, e.x, e.y, e.z)
    }
    for (const e of S.movers.events)
      if (e.type === 'trigger') {
        if (e.sound) this._sound(W.trigger, e.sound, 0, 0.75 * (e.vol ?? 1), 0, e.x, e.y, e.z)
      } else if (mine(e)) this._sound(W.bump, e.kind, e.by, clamp(0.3 + e.strength), 0, e.x, e.y, e.z)
    for (const e of S.flocks.events) this._sound(W.flutter, 'flutter', -1, 0.5, 0, e.x, e.y, e.z)
    for (const e of S.crowd.events)
      if (e.type === 'person') this._sound(W.person, 'person', e.by, clamp(0.5 + e.speed / 60), 0, e.x, e.y, e.z)
  }
  /** While the game is paused or over: start looking for places to put a camera, a few milliseconds at a time, in case the book is opened. */
  idle(ms) {
    const t = performance.now()
    this.scout ||= findTripods(this.S)
    while (this.scout !== 1 && performance.now() - t < ms) if (this.scout.next().done) this.scout = 1
  }
  /** The player's car has gone into the water. (Noted a moment early: in this very step it is lifted out, and from the road nobody would hear it.) */
  splash(c) {
    if (this.on) this._sound(WHAT.car, 'water', 0, 1, -0.02, c.x, c.y, c.z)
  }
  /** The player hoots. */
  horn(c) {
    if (this.on) this._sound(WHAT.car, 'horn', 0, 0.8, 0, c.x, c.y, c.z)
  }
  /** A chain has been cashed in: its colour runs out over the page. f: how (Session._flood). */
  flood(c, k, f) {
    if (!this.on) return
    this._sound(WHAT.car, 'flood', 0, k, 0, c.x, c.y, c.z)
    if (f) this.notes.push({ t: this.S.time, e: 'flood', d: { ...f }, who: Math.max(0, this.S.cars.indexOf(c)) })
  }
  /** Every fifth step of a chain something goes off (Session._rise). */
  boom(c, k) {
    if (this.on) this._sound(WHAT.car, 'fireworks', 0, k, 0, c.x, c.y, c.z)
  }
  /** The giant of the sheet wakes. */
  wakes(c) {
    if (this.on) this._sound(WHAT.car, 'waking', 0, 0.8, 0, c.x, c.y, c.z)
  }
  /** The player and another car touch. */
  bang(c, h) {
    if (this.on) this._sound(WHAT.car, 'car', 0, clamp(h / 12), 0, c.x, c.y, c.z)
  }

  // ---- reading the notes back
  /** Look between note n and the next one. Then _car(i) turns to one car, and _cubic and _ch read it. */
  _rows(n) {
    const c = this.cap
    this.has0 = n - 1 >= this.first
    this.has3 = n + 2 <= this.n
    const a = Math.min(n + 1, this.n)
    this.r0 = (this.has0 ? n - 1 : n) % c
    this.r1 = n % c
    this.r2 = a % c
    this.r3 = (this.has3 ? n + 2 : a) % c
    this.row = a
    return this
  }
  _car(i) {
    const Q = this.Q,
      w = this.nq,
      o = i * NQ + 7
    this.jump = !!(Q[this.r2 * w + o] & CUT)
    this.k0 = this.has0 && !(Q[this.r1 * w + o] & CUT)
    this.k3 = this.has3 && !(Q[this.r3 * w + o] & CUT)
    return this
  }
  _ch(o, u) {
    const Q = this.Q,
      w = this.nq,
      b = Q[this.r1 * w + o]
    if (this.jump) return b
    const c = Q[this.r2 * w + o]
    return curve(this.k0 ? Q[this.r0 * w + o] : 2 * b - c, b, c, this.k3 ? Q[this.r3 * w + o] : 2 * c - b, u)
  }
  _an(o, u) {
    const Q = this.Q,
      w = this.nq,
      b = Q[this.r1 * w + o]
    if (this.jump) return b / ANG
    const c = b + near16(Q[this.r2 * w + o] - b)
    return wrapPi(
      curve(this.k0 ? b - near16(b - Q[this.r0 * w + o]) : 2 * b - c, b, c, this.k3 ? c + near16(Q[this.r3 * w + o] - c) : 2 * c - b, u) /
        ANG
    )
  }
  _cubic(i, u, o) {
    const P = this.P,
      w = this.C * 3
    for (let k = 0; k < 3; k++) {
      const b = P[this.r1 * w + i * 3 + k],
        c = P[this.r2 * w + i * 3 + k]
      o[XYZ[k]] = curve(this.k0 ? P[this.r0 * w + i * 3 + k] : 2 * b - c, b, c, this.k3 ? P[this.r3 * w + i * 3 + k] : 2 * c - b, u)
    }
    const j = this.jump
    this.jump = false
    o.yaw = this._an(i * NQ, u)
    this.jump = j
    return o
  }
  /** Position and heading of the car _car() turned to. */
  _place(i, u, o) {
    const s = this.map?.get(this.row * 8 + i)
    if (s === undefined) return this._cubic(i, u, o)
    const L = this.fine.v,
      P = this.P,
      w = this.C * 3,
      j = Math.min(SUB - 1, Math.floor(u * SUB + 1e-3)),
      v = Math.max(0, u * SUB - j),
      a = _a,
      b = _b
    if (j === 0) {
      const q = this.r1 * w + i * 3
      a[0] = P[q]
      a[1] = P[q + 1]
      a[2] = P[q + 2]
      a[3] = this.Q[this.r1 * this.nq + i * NQ] / ANG
    } else for (let k = 0; k < 4; k++) a[k] = L[s * 12 + (j - 1) * 4 + k]
    if (j === SUB - 1) {
      const q = this.r2 * w + i * 3
      b[0] = P[q]
      b[1] = P[q + 1]
      b[2] = P[q + 2]
      b[3] = this.Q[this.r2 * this.nq + i * NQ] / ANG
    } else for (let k = 0; k < 4; k++) b[k] = L[s * 12 + j * 4 + k]
    const m = (b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2 > JUMP ? (v < 1 ? 0 : 1) : v
    o.x = a[0] + (b[0] - a[0]) * m
    o.y = a[1] + (b[1] - a[1]) * m
    o.z = a[2] + (b[2] - a[2]) * m
    o.yaw = wrapPi(a[3] + wrapPi(b[3] - a[3]) * m)
    return o
  }
  /** Turn to second t since GO; returns the share of the way to the next note. */
  _turn(t) {
    const f = clamp(t * RATE, this.first, this.n),
      n = Math.max(this.first, Math.min(Math.floor(f), this.n - 1))
    this._rows(n)
    return Math.min(1, f - n)
  }
  /** Only where the car of the one who is watched was. For cameras, which ask often. */
  point(t, o) {
    const u = this._turn(t)
    this._car(this.who)
    return this._place(this.who, u, o)
  }
  /** All the cars, as the session draws them. V: one object per car. cars = 1: only that of the one who is watched, into V[0]. */
  view(t, V, cars = this.C) {
    const u = this._turn(t),
      Q = this.Q,
      w = this.nq,
      one = cars === 1
    for (let k = 0; k < cars; k++) {
      const o = V[k],
        i = one ? this.who : k,
        q = i * NQ
      this._car(i)
      this._place(i, u, o)
      const b = Q[(u < 1 ? this.r1 : this.r2) * w + q + 7]
      o.pitch = this._ch(q + 1, u) / LEAN
      o.roll = this._ch(q + 2, u) / LEAN
      o.heave = this._ch(q + 3, u) / UP
      o.wheelA = this._ch(q + 4, u) / 40000
      o.fwd = this._ch(q + 5, u) / VEL
      o.rpm = this._ch(q + 6, u) / ONE
      o.slide = b & 1
      o.grounded = !!(b & 2)
      o.hand = !!(b & 4)
      o.brakeLight = b & 8 ? 1 : 0
      o.gear = (b >> 4) & 7
      o.surf = SURFACES[(b >> 7) & 15]
      o.fold = clamp(this._ch(q + 8, u) / ONE)
      o.gr = 0
      o.speed = Math.abs(o.fwd)
      if (i < this.people) this._more(i, u, o)
    }
    return u
  }
  /** Everything else that is known about person k, whose car _car() has just turned to. */
  _more(k, u, o) {
    const Q = this.Q,
      w = this.nq
    let q = this.C * NQ + k * NM
    o.vx = this._ch(q++, u) / VEL
    o.vz = this._ch(q++, u) / VEL
    o.vy = this._ch(q++, u) / VEL
    o.beta = this._an(q++, u)
    o.spin = clamp(this._ch(q++, u) / ONE)
    o.gp = this._ch(q++, u) / LEAN
    o.gr = this._ch(q++, u) / LEAN
    o.ground = o.y - this._ch(q++, u) / 2000
    o.ay = this._ch(q++, u) / 500
    o.steer = this._ch(q++, u) / ONE
    o.throttle = clamp(this._ch(q++, u) / ONE)
    o.boosting = clamp(this._ch(q++, u) / ONE)
    o.jolt = Math.max(0, this._ch(q++, u) / LEAN)
    o.edge = Math.max(0, this._ch(q++, u) / LEAN)
    o.speed = Math.hypot(o.vx, o.vz)
    this._wheels(o, q, u, this.S.cars[k])
    o.mult = Q[this.r1 * w + q + 2]
    q = this.page
    o.sky = (Q[this.r1 * w + q] + (Q[this.r2 * w + q] - Q[this.r1 * w + q]) * u) / ONE
    q++
    const z = (Q[this.r1 * w + q] + (Q[this.r2 * w + q] - Q[this.r1 * w + q]) * u) / 25
    o.reveal = z > 1299 ? 1e6 : z
    q += 1 + k
    o.place = Q[this.r1 * w + q] & 15
    o.lap = (Q[this.r1 * w + q] >> 4) & 255
    o.scale = ((Q[this.r1 * w + q] >> 12) & 15) / 15 || 1
  }
  /** The wheels of car c in their arches, from two notes that hold two each. */
  _wheels(o, q, u, c) {
    const Q = this.Q,
      w = this.nq
    o.Z = c.Z
    o.X = c.X
    for (let i = 0; i < 4; i++) {
      const k = q + (i >> 1),
        s = i & 1 ? 0 : 8,
        a = ((Q[this.r1 * w + k] + 32768) >> s) & 255,
        b = this.jump ? a : ((Q[this.r2 * w + k] + 32768) >> s) & 255
      o[WHEEL[i]] = ((a + (b - a) * u) / 255) * 0.15 - 0.1 - arch(o, i)
    }
  }
  /** Where the numbers about the one who is watched begin in a note: vx vz vy beta spin gp gr ... */
  get mine() {
    return this.C * NQ + this.who * NM
  }
  /** Where those about the page begin: the sky, how far it is drawn, and then place and lap of everybody at a wheel. */
  get page() {
    return this.C * NQ + this.people * NM
  }
  /** Which lap they were on at second t. */
  lap(t) {
    return (this.raw(clamp(Math.round(t * RATE), this.first, this.n), this.page + NG + this.who) >> 4) & 255
  }
  /** Was their car picked up and put down somewhere else just before note n? */
  cutAt(n) {
    return !!(this.raw(n, this.who * NQ + 7) & CUT)
  }
  /** One number of note n as it was written. For looking through the whole run. */
  raw(n, k) {
    return this.Q[(n % this.cap) * this.nq + k]
  }
  /** What note n says about the one who is watched, in plain numbers. The same object every time. up: metres over the ground. */
  read(n, o = _r) {
    const Q = this.Q,
      at = (n % this.cap) * this.nq,
      q = at + this.who * NQ,
      b = Q[q + 7],
      m = at + this.mine,
      g = Q[at + this.page + NG + this.who]
    o.slide = !!(b & 1)
    o.grounded = !!(b & 2)
    o.cut = !!(b & CUT)
    o.mult = Q[m + 16]
    o.surf = SURFACES[(b >> 7) & 15]
    o.yaw = Q[q] / ANG
    o.speed = Math.hypot(Q[m], Q[m + 1]) / VEL
    o.fold = Q[q + 8] / ONE
    o.beta = Q[m + 3] / ANG
    o.up = Q[m + 7] / 2000
    o.boost = Q[m + 11] / ONE
    o.place = g & 15
    o.lap = (g >> 4) & 255
    return o
  }
  /** Where car i was at note n, into o. */
  spot(n, i, o) {
    const p = ((n % this.cap) * this.C + i) * 3
    o[0] = this.P[p]
    o[1] = this.P[p + 1]
    o[2] = this.P[p + 2]
    return o
  }

  // ---- things the graphics card only keeps the last few of
  /** The puffs in the air at time t, each in the slot it had. */
  showPuffs(t) {
    const L = this.puffs,
      G = this.S.puffs,
      n = L.count(t),
      c = G.cap
    for (let k = 0; k < c; k++) {
      const i = n - 1 - k,
        s = (this.puff0 + n - 1 - k + c * 64) % c
      if (i < L.first) {
        G.a[2].array[s * 4] = -99
        continue
      }
      const q = (i % L.cap) * 16
      for (let a = 0; a < 4; a++) for (let j = 0; j < 4; j++) G.a[a].array[s * 4 + j] = L.v[q + a * 4 + j]
    }
    G.a.forEach(whole)
    G.i = (this.puff0 + n) % c
  }
  showBursts(t) {
    const L = this.bursts,
      G = this.S.splint,
      n = L.count(t),
      P = G.a[0].array
    for (let k = 0; k < G.cap; k++) P[k * 4 + 3] = 1e9
    let a = n,
      sum = 0
    while (a > L.first && sum < G.cap) {
      a--
      sum += L.v[(a % L.cap) * 8 + 3]
    }
    for (let i = a; i < n; i++) {
      const s = i % L.cap,
        v = L.v,
        q = s * 8
      G.i = (this.burst0 + L.at[s]) % G.cap
      G.toss(v[q], v[q + 1], v[q + 2], v[q + 3], v[q + 4], v[q + 5], v[q + 6], v[q + 7], L.t[s], L.seed[s])
    }
    if (n === L.first) G.i = this.burst0
    G.a.forEach(whole)
  }
}
const XYZ = ['x', 'y', 'z'],
  _r = {},
  _p = { x: 0, y: 0, z: 0, yaw: 0 },
  _a = [0, 0, 0, 0],
  _b = [0, 0, 0, 0]

/** Some thing's changes were logged for UNDO: each entry says how it was before. Read from the end, the same list says how it was after. So at any moment we know how it stood. */
class History {
  constructor(list, log, { who, when, before, now }) {
    const next = new Map()
    this.rows = new Map(list.map((x) => [x, { x, t: [], s: [], first: null }]))
    for (let k = log.length - 1; k >= 0; k--) {
      const e = log[k],
        r = this.rows.get(who(e))
      if (!r) continue
      r.t.push(when(e))
      r.s.push(next.get(r) || now(r.x))
      next.set(r, before(e))
    }
    for (const r of this.rows.values()) {
      r.first = next.get(r) || now(r.x)
      r.t.reverse()
      r.s.reverse()
      r.k = 0
    }
  }
  /** put(x, state) for everything, as of time t. */
  at(t, put) {
    for (const r of this.rows.values()) {
      let k = r.k
      while (k < r.t.length && r.t[k] <= t) k++
      while (k > 0 && r.t[k - 1] > t) k--
      r.k = k
      put(r.x, k ? r.s[k - 1] : r.first)
    }
  }
}

/** Everything that was hit, in the order in which it shows. In the list for UNDO that is not always so: a blast reaches what is far away a little later than what is near, but whatever it throws sets off at once. */
const inOrder = (log) => log.map((e) => ({ ...e, t: Math.min(e.t, e.b?.first ?? 1e9) })).sort((a, b) => a.t - b.t)

const STAGES = 6
/** Colour soaking into the page. On the sheet it can only grow, so to go back it is laid on again from the list. Each stamp is pressed six times as it spreads (for good), and once more, softly, at the size it has right now. */
class Wash {
  /** What is still spreading at the time t, in the way the page keeps it while one drives (page.stamps): some styles make something of that. */
  spreading(t) {
    const { n, first, cap, t: at, v } = this.log,
      now = []
    for (let i = n - 1; i >= first; i--) {
      const s = i % cap,
        age = t - at[s],
        [x, z, r, k, T] = v.subarray(s * 5, s * 5 + 5)
      if (age > 3) break
      if (age >= 0 && age < T) now.unshift({ x, z, r, k, t: age, T })
    }
    return now
  }
  constructor(page, log) {
    const a = page.paintRT,
      rt = () =>
        new THREE.WebGLRenderTarget(a.width, a.height, {
          format: a.texture.format,
          type: a.texture.type,
          depthBuffer: false,
          generateMipmaps: false,
          minFilter: a.texture.minFilter,
          magFilter: a.texture.magFilter
        })
    this.page = page
    this.log = log
    this.gl = page.gl
    this.base = rt()
    this.shown = rt()
    this.m = -1
    this.key = -1
    const n = log.n - log.first,
      J = STAGES,
      key = new Float64Array(n * J),
      q = new Float32Array(Math.max(1, n * J) * 4)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < J; j++) {
        const s = (log.first + i) % log.cap
        key[i * J + j] = Math.round((log.t[s] + (log.v[s * 5 + 4] * (j + 1)) / J) * 1e4) * 65536 + i * J + j
      }
    key.sort()
    this.t = new Float32Array(n * J)
    for (let m = 0; m < n * J; m++) {
      const id = key[m] % 65536,
        i = (id / J) | 0,
        j = id % J,
        s = (log.first + i) % log.cap
      this.t[m] = log.t[s] + (log.v[s * 5 + 4] * (j + 1)) / J
      this._stamp(q, m, s, (j + 1) / J)
    }
    this.q = q
    const geo = (arr) => {
        const g = new THREE.InstancedBufferGeometry(),
          src = page.stampMesh.geometry
        g.setAttribute('position', src.attributes.position.clone())
        g.setIndex(src.index.clone())
        g.setAttribute('aD', new THREE.InstancedBufferAttribute(arr, 4))
        g.instanceCount = 0
        return g
      },
      mesh = (g, m) => {
        const o = new THREE.Mesh(g, m),
          s = new THREE.Scene()
        o.frustumCulled = false
        s.add(o)
        return s
      }
    this.all = geo(q)
    this.few = geo(new Float32Array(512 * 4))
    this.few.attributes.aD.setUsage(THREE.DynamicDrawUsage)
    this.allS = mesh(this.all, page.stampMesh.material)
    this.fewS = mesh(this.few, page.stampMesh.material)
    this.quad = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
    )
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uMap: { value: this.base.texture } },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:
        'precision highp float; uniform highp sampler2D uMap; out vec4 o; void main() { o = texelFetch(uMap, ivec2(gl_FragCoord.xy), 0); }'
    })
    this.copyS = mesh(this.quad, this.mat)
  }
  /** Stamp s of the list as it looks a share k of the way through its spreading (the same sums as Page._stampStep). */
  _stamp(q, m, s, k) {
    const v = this.log.v,
      e = 1 - (1 - k) ** 2.2
    q[m * 4] = v[s * 5]
    q[m * 4 + 1] = v[s * 5 + 1]
    q[m * 4 + 2] = v[s * 5 + 2] * (0.35 + 0.65 * e)
    q[m * 4 + 3] = v[s * 5 + 3] * Math.min(1, 0.25 + e)
  }
  _press(rt, scene) {
    const gl = this.gl
    gl.setRenderTarget(rt)
    gl.render(scene, this.page.ortho)
    gl.setRenderTarget(null)
  }
  at(t) {
    if (this.key === t) return
    this.key = t
    const T = this.t,
      gl = this.gl,
      L = this.log
    let a = 0,
      b = T.length
    while (a < b) {
      const m = (a + b) >> 1
      if (T[m] <= t) a = m + 1
      else b = m
    }
    const aD = this.few.attributes.aD,
      blank = _c.setScalar(this.page.washAll)
    if (this.m < 0 || a < this.m || a - this.m > 500) {
      gl.setRenderTarget(this.base)
      gl.setClearColor(blank, 1)
      gl.clear(true, false, false)
      gl.setRenderTarget(null)
      this.all.instanceCount = a
      if (a) this._press(this.base, this.allS)
    } else if (a > this.m) {
      aD.array.set(this.q.subarray(this.m * 4, a * 4))
      aD.needsUpdate = true
      this.few.instanceCount = a - this.m
      this._press(this.base, this.fewS)
    }
    this.m = a
    this._press(this.shown, this.copyS)
    let n = 0
    for (let i = L.count(t) - 1; i >= L.first && n < 512; i--) {
      const s = i % L.cap,
        age = t - L.t[s]
      if (age > 4) break
      const k = age / L.v[s * 5 + 4]
      if (k > 0 && k < 1) this._stamp(aD.array, n++, s, k)
    }
    if (n) {
      aD.needsUpdate = true
      this.few.instanceCount = n
      this._press(this.shown, this.fewS)
    }
  }
  dispose() {
    this.base.dispose()
    this.shown.dispose()
    this.all.dispose()
    this.few.dispose()
    this.quad.dispose()
    this.mat.dispose()
  }
}
const _c = new THREE.Color()

export class Flip {
  constructor(S) {
    const T = (this.T = S.tape),
      U = S.page.u
    this.S = S
    if (S.phase === 'rewind') {
      S.phaseT = 1e3
      S._rewind(0)
    } // an UNDO half done: finish it first
    T.map = new Map()
    for (let k = T.fine.first; k < T.fine.n; k++) T.map.set(T.fine.i[k % T.fine.cap], k % T.fine.cap)
    this.from = T.first / RATE
    this.to = T.n / RATE
    this._t = this.from
    this.playing = true
    this.held = false
    this.speed = 1
    this.cameras = CAMERAS
    this.camera = 'director'
    this.shot = 'chase'
    this.look = { yaw: 0.6, pitch: 0.24, dist: 7, fov: 42 }
    // how everything stands now, to be put back at the end
    const D = S.data,
      C = S.cam,
      sol = S.solids,
      copy = (a) => a.map((x) => x.array.slice())
    this.old = {
      tex: D.tex.slice(),
      broken: sol.broken.slice(),
      time: S.time,
      cam: [C.position.clone(), C.quaternion.clone(), C.up.clone(), C.fov],
      puffs: copy(S.puffs.a),
      pi: S.puffs.i,
      bursts: copy(S.splint.a),
      bi: S.splint.i,
      marks: copy([S.marks.pos, S.marks.at, S.marks.col]),
      mh: S.marks.head,
      mn: S.marks.n,
      sky: U.uSkySoak.value,
      reveal: U.uReveal.value.z,
      roll: S.v.map((v) => v.rollA),
      wheels: this.heroes.map((h) => [h.a, h.b]),
      speed: S.page.fu.uSpeed.value.clone(),
      erase: S.page.fu.uErase.value
    }
    const P = ['st', 't', 'x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz'],
      take = (p) => {
        const o = {}
        for (const k of P) o[k] = p[k]
        return o
      }
    this.people = new History(S.crowd.list, S.crowd.log, { who: (e) => e.p, when: (e) => e.at, before: take, now: take })
    this.putP = (p, s) => {
      p.st = s.st
      p.t = s.t
      p.x = s.x
      p.y = s.y
      p.z = s.z
      p.yaw = s.yaw
      p.vx = s.vx
      p.vy = s.vy
      p.vz = s.vz
    }
    this.old.people = S.crowd.list.map(take)
    this.birds = new History(S.flocks.birds || [], S.flocks.log, {
      who: (e) => e.b,
      when: (e) => e.t,
      before: (e) => ({ at: e.was, away: e.way }),
      now: (b) => ({ at: b.at, away: b.away })
    })
    this.machines = new History(S.movers.list, S.movers.log, {
      who: (e) => e.m,
      when: (e) => e.t,
      before: (e) => ({ at: e.was ?? -1 }),
      now: (m) => ({ at: m.at })
    })
    this.putAt = (b, s) => {
      b.at = s.at
      if ('away' in s) b.away = s.away
    }
    this.old.birds = (S.flocks.birds || []).map((b) => ({ at: b.at, away: b.away }))
    this.old.machines = S.movers.list.map((m) => m.at)
    this.hits = inOrder(sol.log)
    this.sc = this.hits.length
    this.tumbling = new Map()
    for (const { b } of sol.log) if (b) this._tumble(b)
    this.wash = new Wash(S.page, T.soaks)
    U.uPaint.value = this.wash.shown.texture
    this._wheels()
    this._strokes()
    this.mc = -1
    this.pc = this.bc = -1
    this._ears()
    this.marks = moments(S)
    this.direct = new Directing(this)
    this.seen = NaN
  }
  // ---- the interface
  /** The finished cars: one for everybody at a wheel. */
  get heroes() {
    return this.S.heroes ?? [this.S.hero]
  }
  /** The car of the one who is watched, as it is drawn now. */
  get v() {
    return this.S.v[this.T.who]
  }
  get who() {
    return this.T.who
  }
  set who(k) {
    if (k === this.T.who || !(k in this.heroes)) return
    this.T.who = k
    this._ears()
    this.marks = moments(this.S)
    this.direct = new Directing(this)
    this.seen = NaN
  }
  get t() {
    return this._t
  }
  set t(v) {
    if (Number.isFinite(+v)) this._t = clamp(+v, this.from, this.to)
  }
  turn(dx, dy) {
    this._mine()
    const o = this.look
    o.yaw = wrapPi(o.yaw - dx)
    o.pitch = clamp(o.pitch + dy, -0.06, 1.35)
  }
  zoom(k) {
    this._mine()
    this.look.dist = clamp(this.look.dist * k, 1.9, 60)
  }
  /** Turning the picture by hand takes over from whichever camera was looking, from where it stood. */
  _mine() {
    if (this.camera === 'orbit') return
    const C = this.S.cam.position,
      v = this.v,
      x = C.x - v.x,
      y = C.y - v.y - 0.5,
      z = C.z - v.z,
      d = Math.hypot(x, y, z) || 1
    Object.assign(this.look, { yaw: Math.atan2(x, z), pitch: clamp(Math.asin(y / d), -0.06, 1.35), dist: clamp(d, 3.5, 26) })
    this.camera = 'orbit'
  }
  next(dir = 1) {
    const a = this._t
    let best = null
    for (const m of this.marks) {
      const t = Math.max(this.from, m.t - 1.2)
      if (dir > 0 ? t > a + 0.25 && (best === null || t < best) : t < a - 1 && (best === null || t > best)) best = t
    }
    this.t = best ?? (dir > 0 ? this.to : this.from)
    return this._t
  }
  /** Once a frame while it is open. */
  frame(real, aspect) {
    const t0 = this._t
    if (this.playing && !this.held) {
      let t = t0 + real * this.speed * this.direct.pace(t0)
      if (t >= this.to || t <= this.from) {
        t = clamp(t, this.from, this.to)
        if (this.speed > 0 ? t >= this.to : t <= this.from) {
          this.playing = false
          this.S.emit('flip', { on: true, end: true })
        }
      }
      this._t = t
    }
    this.show(aspect, 8)
    this.listen(real, t0, this._t, this.playing && !this.held ? this.speed * this.direct.pace(this._t) : 0)
  }
  /** Draw the page as it was at .t, from the chosen camera. ms: time to spend on choosing camera places if that is not done yet. */
  show(aspect, ms) {
    const S = this.S
    this.direct.work(ms)
    this.seek(this._t)
    this.shot = this.direct.aim(this.camera, this._t, aspect, S.cam)
    this._speedlines()
    S.draw(0)
  }

  /** Only look: put the cars and the camera where they are at t, and nothing else. For sound, which has to know where it is heard from. put: see through(). */
  glance(t, aspect, put = null) {
    this.S.time = this.T.t0 + t
    this.T.view(t, this.S.v)
    this.seen = NaN
    this.shot = put ? put(this.S.cam) : this.direct.aim(this.camera, t, aspect, this.S.cam)
  }
  /** Draw the page as it was at t, through a camera of one's own: put(camera) stands it where it belongs, and returns what kind it is (the names of the flip-book, or any other). */
  through(t, put) {
    this.seek(t)
    this.shot = put(this.S.cam)
    this._speedlines()
    this.S.draw(0)
  }

  // ---- everything at time t
  seek(t) {
    if (this.seen === t) return
    this.seen = t
    const S = this.S,
      T = this.T,
      U = S.page.u,
      V = S.v,
      now = (S.time = T.t0 + t),
      u = T.view(t, V),
      v = V[0]
    U.uSkySoak.value = v.sky
    U.uReveal.value.z = v.reveal
    S.page.fu.uErase.value = 0
    {
      const n = T.row - 1,
        k = (a) => {
          const f0 = this._roll(n, a),
            f1 = this._roll(n + 1, a)
          return this.angle[(n % T.cap) * this.wn + a] + (f0 * u + (f1 - f0) * u * u * 0.5) / RATE
        }
      this.heroes.forEach((h, i) => {
        h.a = k(2 * i)
        h.b = k(2 * i + 1)
      })
      for (let i = T.people; i < T.C; i++) V[i].rollA = k(i + T.people)
    }
    this._solids(now)
    this.people.at(now, this.putP)
    for (const p of S.crowd.list) if (p.st === 1) S.crowd._walk(p, now)
    this.birds.at(now, this.putAt)
    this.machines.at(now, this.putAt)
    S.movers.frame(now, 0, 0, true)
    this._tyres(now)
    const a = T.puffs.count(now),
      b = T.bursts.count(now)
    if (a !== this.pc) {
      this.pc = a
      T.showPuffs(now)
    }
    if (b !== this.bc) {
      this.bc = b
      T.showBursts(now)
    }
    this.wash.at(now)
    this.S.page.spreading = this.wash.spreading(now)
  }
  /** Houses: walk along the list of hits, breaking or mending. How each break looks was worked out when it happened and is still in the old table. */
  _solids(now) {
    const S = this.S,
      sol = S.solids,
      L = this.hits,
      tex = S.data.tex,
      old = this.old
    let n = 0
    while (this.sc < L.length && L[this.sc].t <= now) {
      const { i, b } = L[this.sc++],
        k = i * OBJ_TEX * 4
      for (let j = 0; j < 24; j++) tex[k + j] = old.tex[k + j]
      sol.broken[i] = old.broken[i]
      if (b) this._tumble(b)
      S.page.touch(i)
      n++
    }
    while (this.sc > 0 && L[this.sc - 1].t > now) {
      const { i, a, b } = L[--this.sc],
        k = i * OBJ_TEX * 4
      tex[k + 3] = !a && old.tex[k + 3] === 3 ? 2 : 0
      tex[k + 8] = -1
      sol.broken[i] = 0
      if (b) this.tumbling.delete(b)
      S.page.touch(i)
      n++
    }
    if (n) S.page.shadowDirty = true
    if (n > 60) table(S.page)
    for (const [b, w] of this.tumbling) {
      // whole things that were knocked over: thrown again, up to now; once they lie still, exactly as they lay
      const k = b.i * OBJ_TEX * 4,
        end = b.end ?? 1e9
      if (b.first === undefined || now >= end) {
        if (!w.done) {
          for (let j = 16; j < 23; j++) tex[k + j] = old.tex[k + j]
          S.page.touch(b.i)
          w.done = true
        }
        continue
      }
      w.done = false
      const f = Math.max(0, (now - b.first) * 60 + 1.0001),
        n1 = Math.min(1200, Math.floor(f) + 1),
        c = w.b
      if (n1 < w.n) {
        Object.assign(c, b.from, { q: [0, 0, 0, 1] })
        w.n = 0
        w.p[0] = c.x
        w.p[1] = c.y
        w.p[2] = c.z
        w.q = [0, 0, 0, 1]
      }
      while (w.n < n1) {
        w.p[0] = c.x
        w.p[1] = c.y
        w.p[2] = c.z
        for (let j = 0; j < 4; j++) w.q[j] = c.q[j]
        if (!c.rest) sol.roll(c, 1 / 60)
        w.n++
      }
      const g = f - Math.floor(f),
        s = w.q[0] * c.q[0] + w.q[1] * c.q[1] + w.q[2] * c.q[2] + w.q[3] * c.q[3] < 0 ? -1 : 1
      let l = 0
      for (let j = 0; j < 4; j++) {
        const q = w.q[j] * (1 - g) + c.q[j] * s * g
        tex[k + 16 + j] = q
        l += q * q
      }
      l = 1 / Math.sqrt(l)
      for (let j = 0; j < 4; j++) tex[k + 16 + j] *= l
      tex[k + 20] = w.p[0] + (c.x - w.p[0]) * g - c.ox
      tex[k + 21] = w.p[1] + (c.y - w.p[1]) * g - c.oy
      tex[k + 22] = w.p[2] + (c.z - w.p[2]) * g - c.oz
      S.page.touch(b.i)
    }
  }
  _tumble(b) {
    this.tumbling.set(b, { b: { ...b.from, q: [0, 0, 0, 1] }, n: 0, p: [0, 0, 0], q: [0, 0, 0, 1], done: false })
  }
  /** How fast wheels turn at note n, radians a second. a: first two for everybody at a wheel, 0 the front ones, 1 the rear ones (which spin, or stand still on the handbrake); after them one per rival. */
  _roll(n, a) {
    const T = this.T,
      driven = a < T.people * 2,
      i = driven ? a >> 1 : a - T.people,
      f = T.raw(n, i * NQ + 5) / VEL
    if (!driven) return f / 0.34
    if (a % 2 === 0) return f / 0.35
    return ((f + (9 * T.raw(n, T.C * NQ + i * NM + 4)) / ONE) / 0.36) * (T.raw(n, i * NQ + 7) & 4 ? 0.05 : 1)
  }
  /** How far each had turned at every note, whole turns left out so that it stays exact. */
  _wheels() {
    const T = this.T,
      w = (this.wn = T.C + T.people),
      W = (this.angle = new Float32Array(T.cap * w))
    for (let n = T.first + 1; n <= T.n; n++)
      for (let a = 0; a < w; a++)
        W[(n % T.cap) * w + a] = (W[((n - 1) % T.cap) * w + a] + (this._roll(n - 1, a) + this._roll(n, a)) / 2 / RATE) % 6.283185
  }
  /** How far along its stroke each piece of tyre mark ends: the texture of the brush runs along with it. */
  _strokes() {
    const T = this.T,
      M = T.marks,
      Z = T.starts,
      c = M.cap,
      U = (this.along = new Float32Array(c)),
      at = (this.first = new Map())
    for (let j = Z.first; j < Z.n; j++) at.set(Z.i[j % Z.cap], j % Z.cap)
    for (let i = M.first; i < M.n; i++) {
      const s = i % c,
        l = M.link[s],
        p = M.p
      if (l && i - l >= M.first) {
        const r = (i - l) % c
        U[s] = U[r] + Math.hypot(p[s * 3] - p[r * 3], p[s * 3 + 2] - p[r * 3 + 2]) / T.kx
      } else {
        const j = at.get(i)
        U[s] =
          j === undefined
            ? 0
            : Z.v[j * 6 + 5] +
              Math.hypot((p[s * 3] + 32500) / T.kx + T.x0 - Z.v[j * 6], (p[s * 3 + 2] + 32500) / T.kx + T.z0 - Z.v[j * 6 + 2])
      }
    }
  }
  _end(s, e, w) {
    const T = this.T,
      M = T.marks,
      x = (M.p[s * 3] + 32500) / T.kx + T.x0,
      z = (M.p[s * 3 + 2] + 32500) / T.kx + T.z0,
      a = (M.yaw[s] * Math.PI) / 128,
      c = Math.cos(a) * w * 0.5,
      q = -Math.sin(a) * w * 0.5
    e.lx = x + c
    e.lz = z + q
    e.rx = x - c
    e.rz = z - q
    e.y = M.p[s * 3 + 1] / 100
    e.k = M.k[s] / 255
    e.u = this.along[s]
    return e
  }
  _piece(i, slot, bulk) {
    const T = this.T,
      M = T.marks,
      G = this.S.marks,
      c = M.cap,
      s = i % c,
      l = M.link[s],
      w = (M.look[s] & 31) / 50
    let a = _e0
    if (l && i - l >= M.first) this._end((i - l) % c, a, w)
    else {
      const j = this.first.get(i)
      if (j === undefined) return G.at.array.fill(1e9, slot * 16, slot * 16 + 16)
      const v = T.starts.v,
        q = j * 6,
        cs = Math.cos(v[q + 3]) * w * 0.5,
        sn = -Math.sin(v[q + 3]) * w * 0.5
      a.lx = v[q] + cs
      a.lz = v[q + 2] + sn
      a.rx = v[q] - cs
      a.rz = v[q + 2] - sn
      a.y = v[q + 1]
      a.k = v[q + 4]
      a.u = v[q + 5]
    }
    G.quad(slot, a, this._end(s, _e1, w), M.t[s], M.look[s] >> 5, bulk)
  }
  /** Tyre marks: the last few thousand pieces as of now. */
  _tyres(now) {
    const M = this.T.marks,
      G = this.S.marks,
      c = G.cap,
      n = M.count(now),
      o = this.mc,
      z = this.T.mark0
    if (n === o) return
    const first = M.first,
      bulk = o < 0 || Math.abs(n - o) > 200,
      lay = (i) => (i >= first ? this._piece(i, (z + i) % c, bulk) : this._wipe((z + i + c * 1e4) % c, bulk))
    if (o < 0) for (let i = n - 1; i >= n - c && i >= first; i--) lay(i)
    else if (n > o) for (let i = Math.max(o, n - c); i < n; i++) lay(i)
    else for (let i = Math.max(n, o - c); i < o; i++) lay(i - c)
    this.mc = n
    if (bulk) [G.pos, G.at, G.col].forEach(whole)
    G.geo.setDrawRange(0, Math.min(c, z + n) * 6)
  }
  _wipe(s, bulk) {
    const G = this.S.marks,
      a = G.at.array
    a[s * 16 + 3] = a[s * 16 + 7] = a[s * 16 + 11] = a[s * 16 + 15] = 1e9
    if (!bulk) G.at.addUpdateRange(s * 16, 16)
    G.at.needsUpdate = true
  }
  _speedlines() {
    const S = this.S,
      v = this.v,
      sp = S.page.fu.uSpeed.value,
      with_ = this.shot === 'chase' || this.shot === 'wheel'
    if (!with_) return sp.set(0.5, 0.5, 0, 0)
    const k = 90 / Math.max(1, v.speed),
      p = _v.set(v.x + v.vx * k, v.y + 6, v.z + v.vz * k).project(S.cam)
    sp.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, clamp((v.speed - 34) / 26) * 0.55 + v.boosting * 0.6, 0.9 * clamp((v.speed - 3) / 13))
  }

  // ---- what it sounded like
  _ears() {
    const L = this.T.sounds,
      n = L.n - L.first,
      k = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const s = (L.first + i) % L.cap
      k[i] = Math.round((L.t[s] - this.T.t0 + L.v[s * 6]) * 1e4) * 8192 + i
    }
    k.sort()
    this.heard = {
      t: Float64Array.from(k, (x) => Math.floor(x / 8192) / 1e4),
      i: Int32Array.from(k, (x) => (L.first + (x % 8192)) % L.cap)
    }
    this.gearWas = 0
    this.golds = this.T.notes.filter((n) => (n.e === 'gold' || n.e === 'held') && (n.who ?? this.T.who) === this.T.who)
    this.st = {
      rpm: 0,
      throttle: 0,
      load: 0,
      gear: 1,
      speed: 0,
      slip: 0,
      drift: 0,
      ground: true,
      surface: 'asphalt',
      boost: 0,
      scrape: 0,
      timeScale: 0,
      cam: 0.5
    }
    this.rr = Array.from({ length: 5 }, () => ({ dist: 99, rel: 0, rpm: 0, pan: 0 }))
  }
  /** What the ears remember from one moment to the next; the film borrows them and hands them back. */
  ears(o) {
    const was = [this.gearWas, this.slid, this.fell, this.multWas, this.glass]
    ;[this.gearWas, this.slid, this.fell, this.multWas, this.glass] = o || [0, 0, 0, 0, 0]
    return was
  }
  /** The engine, the tyres and the crashes between t0 and t1, heard from where the camera stands. run: how fast time is going by. A: the game's sound, or a second one that writes to a file. mix: { level, chain }, how much of the band is playing, if somebody else decides that. */
  listen(real, t0, t1, run, A = this.S.audio, mix = null) {
    if (!A) return
    const S = this.S,
      C = S.cam,
      v = this.v,
      q = this.st,
      e = C.matrixWorld.elements,
      dx = v.x - C.position.x,
      dy = v.y - C.position.y,
      dz = v.z - C.position.z,
      d = Math.hypot(dx, dy, dz) || 1,
      ride = this.shot === 'chase' || this.shot === 'wheel' || this.shot === 'orbit',
      a = Math.abs(v.beta)
    const near = ride ? 0 : -(v.vx * dx + v.vy * dy + v.vz * dz) / d,
      dop = clamp(340 / (340 - clamp(near, -120, 120)), 0.75, 1.5)
    q.rpm = clamp(((950 + 8050 * v.rpm) * dop - 950) / 8050, 0, 1.04)
    q.throttle = v.throttle
    q.load = v.throttle ? 1 - 0.3 * v.rpm : -v.rpm
    q.gear = v.gear
    q.speed = v.speed
    q.slip = v.grounded ? clamp(a * 1.3 * (v.slide || 0) + v.spin * 0.4) : 0
    q.drift = v.slide && v.grounded ? clamp((a - 0.12) / 0.75) : 0
    q.ground = v.grounded
    q.surface = v.surf
    q.boost = v.boosting
    q.edge = v.edge
    q.chain = mix ? mix.chain : v.mult || 1
    q.timeScale = run
    q.cam = ride ? 0.5 : 0.1
    A.update(real, q)
    if (run) S.weather?.hear(A, S.time)
    if (run) S.map.hear?.(A, S)
    // air under paper wings. The game's own sound is told by the plane itself (tools/wings.js), in the race and in the book
    if (run && (mix || A !== S.audio) && v.fold > 0.3) A.loop?.('glide', smooth(0.3, 0.9, v.fold) * clamp(v.speed / 42))
    if (A.sfx?.gain && A.vol)
      A.sfx.gain.setTargetAtTime(
        (clamp(A.vol.sfx) / 0.8) ** 2 * (ride ? 1 : clamp(1.3 / (1 + (d / 17) ** 1.4), mix?.near ?? 0.12, 1)),
        A.ctx.currentTime,
        0.04
      )
    A.setIntensity?.(mix ? mix.level : A === S.audio ? 0.35 : 0.7)
    const pan = (x, z) => {
      const px = x - C.position.x,
        pz = z - C.position.z,
        l = Math.hypot(px, pz) || 1
      return clamp((px * e[0] + pz * e[2]) / l)
    }
    const others = S.v.filter((k) => k !== v)
    for (let i = 0; i < others.length; i++) {
      const k = others[i],
        o = this.rr[i],
        l = Math.hypot(k.x - C.position.x, k.z - C.position.z)
      o.rel = clamp((o.dist - l) / Math.max(1e-3, real), -60, 60) * (run > 0 ? 1 : 0)
      o.dist = l
      o.rpm = k.rpm
      o.pan = pan(k.x, k.z)
    }
    if (others.length) A.rivals(this.rr)
    if (run > 0 && t1 > t0 && t1 - t0 < 0.6) {
      const H = this.heard,
        L = this.T.sounds
      let lo = 0,
        hi = H.t.length
      while (lo < hi) {
        const m = (lo + hi) >> 1
        if (H.t[m] <= t0) lo = m + 1
        else hi = m
      }
      for (; lo < H.t.length && H.t[lo] <= t1; lo++) {
        const s = H.i[lo],
          o = s * 6,
          x = L.v[o + 2],
          z = L.v[o + 4],
          far = Math.hypot(x - v.x, z - v.z),
          k = L.what[s] === WHAT.trigger ? 1 : clamp(1.15 - Math.min(far, Math.hypot(x - C.position.x, z - C.position.z)) / 60)
        if (k > 0) A.hit(this.T.kinds[L.kind[s]], L.v[o + 1] * k, pan(x, z))
      }
      if (v.gear !== this.gearWas && this.gearWas) A.shift(v.gear)
      if (v.slide && !this.slid) A.skid(v.surf)
      if (v.grounded && this.fell > 0.12) A.land(clamp(this.fell))
      if (v.mult > (this.multWas || 99)) A.word(v.mult)
    }
    // the glass that sings while a slide is held in the gold: 0 silent, 1 and up the seconds held
    const g = run > 0 ? this._glass(t1) : 0
    if (g !== (this.glass || 0)) A.gold?.(g > 0, g - 1)
    this.glass = g
    this.multWas = v.mult
    this.gearWas = v.gear
    this.slid = v.slide
    this.fell = v.grounded ? 0 : clamp(-v.vy / 14)
  }

  _glass(t) {
    const L = this.golds,
      at = this.T.t0 + t
    let a = 0,
      b = L.length
    while (a < b) {
      const m = (a + b) >> 1
      if (L[m].t <= at) a = m + 1
      else b = m
    }
    const n = L[a - 1]
    return !n || (n.e === 'gold' && !n.d.on) || at - n.t > 4 ? 0 : n.e === 'held' ? 1 + n.d : 1 + Math.floor(n.d.t)
  }

  /** Put everything back the way it was before the book was opened. */
  close() {
    const S = this.S,
      o = this.old,
      U = S.page.u,
      D = S.data,
      C = S.cam,
      all = (G, a) =>
        G.forEach((x, i) => {
          x.array.set(a[i])
          whole(x)
        })
    D.tex.set(o.tex)
    S.solids.broken.set(o.broken)
    table(S.page)
    S.page.shadowDirty = true
    S.time = o.time
    all(S.puffs.a, o.puffs)
    S.puffs.i = o.pi
    all(S.splint.a, o.bursts)
    S.splint.i = o.bi
    all([S.marks.pos, S.marks.at, S.marks.col], o.marks)
    S.marks.head = o.mh
    S.marks.n = o.mn
    S.marks.geo.setDrawRange(0, o.mn * 6)
    S.crowd.list.forEach((p, i) => this.putP(p, o.people[i]))
    ;(S.flocks.birds || []).forEach((b, i) => {
      b.at = o.birds[i].at
      b.away = o.birds[i].away
    })
    S.movers.list.forEach((m, i) => {
      m.at = o.machines[i]
    })
    U.uPaint.value = S.page.paintRT.texture
    U.uSkySoak.value = o.sky
    U.uReveal.value.z = o.reveal
    S.page.fu.uSpeed.value.copy(o.speed)
    S.page.fu.uErase.value = o.erase
    this.heroes.forEach((h, i) => ([h.a, h.b] = o.wheels[i]))
    this.T.who = 0
    S.v.forEach((v, i) => {
      v.rollA = o.roll[i]
    })
    S._view(S.acc * 120)
    C.position.copy(o.cam[0])
    C.quaternion.copy(o.cam[1])
    C.up.copy(o.cam[2])
    C.fov = o.cam[3]
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this.wash.dispose()
    S.page.spreading = null
    this.T.map = null
    const A = S.audio
    if (A) {
      A.update(0.016, { ...this.st, timeScale: 0, rpm: 0, throttle: 0, slip: 0, speed: 0, boost: 0 })
      A.gold?.(false)
      A.setVolumes({})
    }
  }
}
const _v = new THREE.Vector3(),
  _e0 = { x: 0, y: 0, z: 0, lx: 0, lz: 0, rx: 0, rz: 0, u: 0, k: 0 },
  _e1 = { ..._e0 }
