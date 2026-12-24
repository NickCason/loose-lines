import * as THREE from 'three'
import { clamp, lerp, smooth } from '../core/math.js'
import { Session } from './session.js'

/**
 * Little hands: a drive for somebody who is four, on a parent's phone, who can not read and can not lose.
 *
 *   game.open(id, 'free', { little: true })
 *
 * One lap, about a minute, and wherever they go the page takes on colour, not only where they slide. The car drives by itself (car.nanny, src/car/physics.js), one finger anywhere says to which side of the road, and whatever is touched, something nice happens at once. Three of the pencils come along like big brothers and sisters: they go ahead, wait, drive beside you for a while, answer when you hoot, and nobody is ever over the line before you.
 * The giant of the sheet is up from the start. There is no clock, no UNDO, no pencil case, no slow motion, and nothing that flashes.
 *
 *   session.little             true
 *   session.touch(id, u, v)    a finger comes down. u v: where on the glass, 0 to 1, from the upper left corner. id: anything that tells fingers apart
 *                              Says what is there: { on: 'car' } it hops and hoots; { on: 'page', x, z } colour runs out there, birds go up and people cheer; { on: 'sky' }. n: how many touches in a row, for whoever wants to count
 *   session.move(id, u, v), session.lift(id), session.lift()     it moves, it is gone, they are all gone
 *   session.reset()            straight on again
 *   events: 'home' { met, coverage }     over the line. met: a Set of what they have met: 'giant', 'birds', 'people'
 */
const SPEED = 0.4, // how far the throttle is down: about 65 km/h
  SLIDE = 1.4, // seconds a second finger throws the tail out for. Then the car catches itself, however many fingers there still are
  REST = 1.1, // and seconds until it can be thrown out again
  STALE = 2.5, // seconds after which a finger that does not move (it may be the ball of a hand) counts for little
  AHEAD = [16, 9, 25], // metres each of the pencils likes to be ahead
  SIDE = 1.3, // and how far to the side it drives (as Bot.line)
  ROOM = 9 // metres between two cars that are not beside each other

export class Little extends Session {
  constructor(gl, map, data, o = {}) {
    super(gl, map, data, {
      ...o,
      mode: 'race',
      laps: 1,
      rivals: AHEAD.length,
      guest: null,
      // points, nibs, records and remarks are for grown-ups: none of that is told to anybody
      emit: (e, d) => e === 'finish' && o.emit?.('home', { met: this.met, coverage: d.coverage })
    })
    this.little = true
    this.tools.off = true
    // nothing shakes, and the picture never turns to ink for a moment
    Object.defineProperty(this.chase, 'rough', { get: () => 0, set() {} })
    this.bots.forEach((b, i) => {
      b.loose = 0
      b.line = i % 2 ? -SIDE : SIDE
    })
  }
  reset() {
    super.reset()
    this.fingers = new Map()
    this.met = new Set(['giant'])
    this.n = 0
    this.last = -9
    this.slideT = this.restT = 0
    this.side = 1
    this.reply = null
    this.flight = null
    this.hornT = 0
    this.wake = [1e9, 0] // where it was when the page last took on colour
    for (const c of this.cars) c.nanny = 0
    this.car.nanny = 1
  }

  // ---- fingers
  touch(id, u, v) {
    const t = this.time,
      what = this._under(u, v)
    this.n = t - this.last < 1.6 ? this.n + 1 : 0
    this.last = t
    this.fingers.set(id, { u, v, at: t })
    this.side = u < 0.5 ? 1 : -1
    if (what.on === 'car') this.honk()
    else {
      this.audio?.word(2 + (this.n % 9))
      if (what.on === 'page') this._bloom(what.x, what.z)
    }
    return { ...what, n: this.n }
  }
  move(id, u, v) {
    const f = this.fingers.get(id)
    if (!f) return
    if (Math.abs(u - f.u) + Math.abs(v - f.v) > 0.004) f.at = this.time
    f.u = u
    f.v = v
  }
  lift(id) {
    id === undefined ? this.fingers.clear() : this.fingers.delete(id)
  }
  /** What is under a finger? */
  _under(u, v) {
    const cam = this.cam,
      c = this.v[0],
      p = _p.set(c.x, c.y + 0.6, c.z).project(cam),
      x = p.x * 0.5 + 0.5,
      y = 0.5 - p.y * 0.5,
      far = Math.hypot(c.x - cam.position.x, c.y - cam.position.y, c.z - cam.position.z),
      size = clamp(1.15 / (far * Math.tan((cam.fov * Math.PI) / 360)), 0.06, 0.2) // in heights of the glass
    if (p.z < 1 && Math.hypot((u - x) * cam.aspect, v - y) < size) return { on: 'car' }
    const d = _d
        .set(u * 2 - 1, 1 - v * 2, 0.5)
        .unproject(cam)
        .sub(cam.position)
        .normalize(),
      D = this.data
    for (let s = 3; s < 140; s *= 1.05) {
      const X = cam.position.x + d.x * s,
        Y = cam.position.y + d.y * s,
        Z = cam.position.z + d.z * s
      if (X < D.x0 || Z < D.z0 || X > D.x0 + D.nx * 64 || Z > D.z0 + D.nz * 64) break
      if (Y < Math.max(this.ground.at(X, Z, Y + 0.5, -1, _g).y, this.ground.roof(X, Z))) return { on: 'page', x: X, z: Z }
    }
    return { on: 'sky' }
  }
  /** Colour runs out where the page has been touched. */
  _bloom(x, z) {
    this.page.soak(x, z, 10, 1, 0.9)
    this._colour(x, z, 10)
    this.bangs.push([x, z])
    this.crowd.cheer(this.time, x, z, 9)
  }
  /** The car hops and hoots. Whoever is near looks up and waves, and a moment later one of the pencils answers. */
  honk() {
    const c = this.car,
      t = this.time
    if (this.phase !== 'race' || this.done || t < this.hornT) return
    this.hornT = t + 0.22
    super.honk()
    this.met.add('people')
    if (c.grounded && !c.wings) c.hv += 4.2
    this.reply ??= t + 0.5
  }
  _answer() {
    if (this.reply === null || this.time < this.reply) return
    this.reply = null
    const c = this.car,
      k = this.cars.slice(1).reduce((a, b) => (Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? b : a))
    if (Math.hypot(k.x - c.x, k.z - c.z) > 60) return
    if (k.grounded && !k.wings) k.hv += 3.4
    this.audio?.hit('toot', 0.45, this._pan(k.x, k.z))
  }

  /** Carried home (physics.js): folded like the paper plane out of the pencil case, only that nobody has asked for it. The drawing needs no more than a note of it (tools/wings.js). */
  _plane() {
    const up = !!this.car.wings,
      t = this.time
    if (up === !!this.flight) return
    this.audio?.hit('fold', 0.5, 0)
    if (up) this.tools.log.push((this.flight = { name: 'plane', what: 'use', by: 0, t }))
    else {
      this.flight.open = t
      this.flight = null
    }
  }

  // ---- driving
  frame(real, inp, aspect) {
    if (this.phase === 'grid') this.go() // nobody counts to three first
    this.score.ink = 1
    this.slowWait = 1 // no slow motion on the way
    super.frame(real, this._want(real, inp || {}), aspect)
    this._answer()
    this._plane()
    const c = this.car,
      w = this.wake
    if (this.phase === 'race' && Math.hypot(c.x - w[0], c.z - w[1]) > 7) {
      this.wake = [c.x, c.z]
      this.page.soak(c.x, c.z, 13, 1, 1.6)
      this._colour(c.x, c.z, 13)
    }
  }
  /** What the fingers want, all of them together. Whoever has a keyboard or a game pad may use that. */
  _want(real, inp) {
    const F = [...this.fingers.values()]
    let to = 0,
      all = 0
    for (const f of F) {
      const k = this.time - f.at > STALE ? 0.15 : 1
      to += (0.5 - f.u) * k
      all += k
    }
    this.restT = Math.max(0, this.restT - real)
    const two = F.length > 1 || !!inp.hand
    if (two && !this.restT) this.slideT += real
    else if (!two) this.slideT = 0
    if (this.slideT > SLIDE) {
      this.slideT = 0
      this.restT = REST
    }
    let steer = all ? clamp((to / all) * 2.6, -1, 1) : clamp(inp.steer || 0, -1, 1)
    if (this.slideT > 0 && Math.abs(steer) < 0.5) steer = this.side * 0.5 // fingers on both sides: the last of them says which way it goes
    const narrow = this._narrow(Math.sign(steer) || 1) // then everybody keeps to the middle
    if (narrow) steer = clamp(steer, -0.45, 0.45)
    return {
      steer,
      throttle: SPEED,
      brake: 0,
      hand: this.slideT > 0 && !narrow,
      boost: F.length > 2 || !!inp.boost
    }
  }
  /** Is there nothing to drive on beside the road, here or in the next forty metres? On a bridge, or where there is water. side: 1 left, -1 right. */
  _narrow(side) {
    const R = this.road
    for (let j = -8; j <= 40; j += 4) {
      const i = R._i(this.car.hint + j),
        q = R.at(i * R.ds, side * (R.w[i] / 2 + 3.5), _g)
      if (this.ground.bridge[i] || this.ground.surface(q.x, q.z) === 'water') return true
    }
    return false
  }
  /** The pencils: ahead, but not far, and now and then beside you. Before the line they find that something is the matter with their shoelaces. */
  wish(i, I) {
    if (!i) return I
    const b = this.bots[i],
      c = this.cars[i],
      me = this.car,
      x = me.prog / this.L,
      gap = c.prog - me.prog,
      last = x > 0.86 && !this.done // from here on the child is first, whatever it takes
    if (Math.abs(gap) < 30) b.line += clamp((me.d > 0 ? -SIDE : SIDE) * (last ? 2 : 1) - b.line, -0.01, 0.01) // they make room: the side where the child is belongs to the child
    let like = lerp(
      AHEAD[i - 1] + 8 * Math.sin(x * 21 + i * 2.1) * smooth(0.05, 0.15, x),
      -6 - 7 * i,
      this.done ? 1 : smooth(0.84, 0.94, x)
    )
    if (Math.abs(like) < ROOM && Math.abs(c.d - me.d) < 3) like = gap > 0 && !last ? ROOM : -ROOM // side by side only where there is room for two
    const o = super.wish(i, I),
      v = Math.min(b.want, Math.max(gap > 0 && gap < ROOM && !last ? me.speed + 2 : 3, me.speed + (like - gap) * 0.8))
    o.throttle = clamp((v - c.speed) * 0.6)
    o.brake = clamp((c.speed - v - 1) / 5)
    o.hand = o.boost = false
    return o
  }
  _events(t) {
    const c = this.car
    if (this.flocks.events.some((e) => Math.hypot(e.x - c.x, e.z - c.z) < 60)) this.met.add('birds')
    super._events(t)
  }
  /** No points, and no words. */
  _pop() {}
  /** Whoever is four is first. */
  _finish() {
    if (this.done) return
    this.finished = [0]
    super._finish()
  }
}
const _p = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _g = {}
