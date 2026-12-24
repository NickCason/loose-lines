import { clamp, hash2, lerp } from '../core/math.js'
import { GOLD } from '../ink/ring.js'
import { Remarks } from './remarks.js'
import { Desk } from './tools/desk.js'
import { Wits } from './tools/wits.js'
import * as eraser from './tools/eraser.js'
import * as ink from './tools/ink.js'
import * as pencil from './tools/pencil.js'
import * as plane from './tools/plane.js'
import * as ruler from './tools/ruler.js'
import * as tape from './tools/tape.js'

/**
 * The pencil case. Hold a slide in the gold and a tool drops into your hand: something you do to the drawing, not to the car.
 *
 *   tools.held               what the player holds: a name from KIT, or null
 *   tools.offer              { name, k }: the tool that is being earned right now, and how much of it is there (0 to 1), or null
 *   tools.give(car, name)    put it in somebody's hand
 *   tools.use(car)           use whatever is in it. False if there is nothing in it, or nothing to use it on; then it stays there
 *
 * Everything that happens is a note in one list, `log`, in the order it happened: who, what, where, when. What a tool does to the cars and how it looks is worked out from its note and the clock. Whatever only turns out later is written into the note as well, always with its time,
 * and through set(), so that it can be taken back. So UNDO only has to tear off the end of the list, and slow motion and the flip-book need nothing at all.
 *
 * Each tool is a module in ./tools with the same few functions, all but use() optional:
 *   odds         [how often the leader gets it, how often the last one does]
 *   fits(T)                  false: this sheet is no place for it, and it is not in the case
 *   use(T, i, t)             look round and plan. Returns what to write down ({ end: until when it matters to anybody }), or null
 *   step(T, n, t, dt)        once per physics step while n matters: what its note n does by itself
 *   hands(T, n, i, o)        whatever holds the wheel of car i, bend its wishes o
 *   push(T, n, i, t, dt)     after car i has moved: shove it
 *   apart(T, n, i, j, t)     true while these two cars go through each other
 * How they look is another matter: ./tools/desk.js.
 */
export const KIT = { pencil, plane, eraser, ruler, ink, tape }
export const NAMES = Object.keys(KIT)

/** Seconds in the gold for a tool. */
export const EARN = 2
/** Seconds a pressed button waits for a place where the tool can be used: a straight for the ruler, something in the way for the eraser. */
const PATIENCE = 6
/** Is this a slide worth a tool? The same question the score asks (score.js), also for those who keep no score. */
const golden = (c, lo = GOLD[0]) => c.slide && c.grounded && c.speed > 7 && Math.abs(c.beta) > lo && Math.abs(c.beta) < GOLD[1]

export class Tools {
  constructor(S) {
    this.S = S
    this.people = S.people ?? 1 // so many of the cars, from the first on, have somebody at the wheel; the pencils come after them
    this.log = []
    this.live = []
    this.hand = S.cars.map(() => null)
    this.last = S.cars.map(() => null)
    this.gold = S.cars.map(() => 0)
    this.wish = S.cars.map(() => ({ steer: 0, throttle: 0, brake: 0, hand: false, boost: false }))
    this.next = Array(this.people).fill(null)
    this.lost = Array(this.people).fill(null)
    this.armed = Array(this.people).fill(0) // until when a tool waits for a place where it can be used
    this.off = /show|garage|hub/.test(S.mode)
    this.sight = new Sight(S)
    this.wits = new Wits(this)
    this.kinds = this.off ? [] : NAMES.filter((k) => KIT[k].fits?.(this) ?? true) // what is in the case on this sheet
    this.remarks = new Remarks(this)
    this.desk = this.off ? null : new Desk(this)
    this.reset()
  }
  reset() {
    this.log.length = this.live.length = 0
    this.hand.fill(null)
    this.last.fill(null)
    this.gold.fill(0)
    this.next.fill(null)
    this.lost.fill(null)
    this.armed.fill(0)
    this.turned = false
    this.tick = 0
    this.wits.reset()
    this.remarks.reset()
    this.desk?.reset()
  }

  // ---- who is who
  /** Is there somebody at the wheel of car i? */
  person(i) {
    return i >= 0 && i < this.people
  }
  /** The session as person i sees it: with two of them on one screen (duo.js) each has their own score, car, camera and interface. */
  seat(i) {
    return this.S.seats?.[i] ?? this.S
  }
  /** Tell person i something; pencils do not listen. */
  tell(i, event, data) {
    if (this.person(i)) this.seat(i).emit(event, data)
  }
  pop(i, ...what) {
    if (this.person(i)) this.seat(i)._pop(...what)
  }

  // ---- the list
  /** Write something down. what: 'give', 'use', or a word of the tool's own. */
  note(n) {
    n.t = this.S.time
    n.end ??= n.t
    this.log.push(n)
    if (n.end > n.t) this.live.push(n)
    if (n.what === 'give') this.hand[n.by] = this.last[n.by] = n.name
    if (n.what === 'use') this.hand[n.by] = null
    return n
  }
  /** Something about note n has turned out: write it into it, so that it can be taken back. */
  set(n, key, value) {
    this.log.push({ t: this.S.time, what: 'set', n, key, was: n[key] })
    n[key] = value
  }
  rewind(t) {
    const L = this.log
    while (L.length && L[L.length - 1].t > t) {
      const e = L.pop()
      if (e.what === 'set') e.n[e.key] = e.was
      else if (this.person(e.by) && (e.what === 'give' || e.what === 'use')) this.lost[e.by] ??= e.name
    }
    this.remarks.rewind(t)
    this._look(t) // also when nothing was torn off: something that was over may be going on again
    this.turned = true
    for (const n of this.live) while (n.trail?.length && n.trail[n.trail.length - 1][0] > t) n.trail.pop()
  }
  /** Read hands, and what still matters, back out of the list. */
  _look(t) {
    this.hand.fill(null)
    this.last.fill(null)
    this.live.length = 0
    for (const n of this.log) {
      if (n.what === 'give') this.hand[n.by] = this.last[n.by] = n.name
      else if (n.what === 'use') this.hand[n.by] = null
      if (n.end > t) this.live.push(n)
    }
    this.gold.fill(0)
    this.next.fill(null)
    this.armed.fill(0)
  }
  /** Sounds go where all the sounds of the world go, so that the flip-book hears them too. */
  sound(sound, x, y, z) {
    for (let i = 0, near = false; i < this.people && !near; i++) {
      const c = this.S.cars[i]
      near = Math.hypot(x - c.x, z - c.z) < 90
      if (near) this.S.movers.events.push({ type: 'trigger', x, y, z, sound, score: 0 })
    }
  }

  // ---- hands
  get held() {
    return this.hand[0]
  }
  get offer() {
    return this.offered(0)
  }
  offered(i) {
    return this.next[i] && !this.hand[i] ? { name: this.next[i], k: clamp(this.seat(i).score.gold / EARN) } : null
  }
  give(car, name) {
    const i = this.S.cars.indexOf(car)
    if (i < 0 || !KIT[name]) return false
    this.note({ what: 'give', by: i, name })
    if (this.person(i)) this.sound('rattle', car.x, car.y, car.z)
    this.tell(i, 'tool', { name })
    return true
  }
  use(car) {
    const S = this.S,
      i = S.cars.indexOf(car),
      name = this.hand[i]
    if (!name || S.phase !== 'race' || (this.person(i) && this.seat(i).done)) return false
    const plan = this.free(i, name) ? KIT[name].use(this, i, S.time) : null
    if (!plan) {
      // not here. If somebody pressed the button, it is used by itself as soon as there is a place for it
      if (this.person(i)) {
        if (!this.armed[i]) this.tell(i, 'tool', { name, waits: true })
        this.armed[i] ||= S.time + PATIENCE
      }
      return false
    }
    if (this.person(i)) this.armed[i] = 0
    const n = this.note({ what: 'use', name, by: i, ...plan })
    this.tell(i, 'tool', { name, used: true })
    this.remarks.used(n)
    return true
  }
  /** Nobody can use a tool while something is being done to them, and only what falls out of the window while they fly or ride. */
  free(i, name) {
    if (this.rubbed(i)) return false
    return name === 'ink' || name === 'eraser' || !(this.flying(i) || this.riding(i) || this.taped(i))
  }
  _on(i, name, key = 'by') {
    for (const n of this.live) if (n.name === name && n[key] === i && n.what === 'use') return n
    return null
  }
  /** What is being done to or by car i at this moment: the note, or null. */
  flying(i) {
    const n = this._on(i, 'plane')
    return n && !n.down ? n : null
  }
  riding(i) {
    const n = this._on(i, 'ruler')
    return n && !n.off ? n : null
  }
  taped(i) {
    const n = this._on(i, 'tape')
    return n && !n.off ? n : null
  }
  rubbed(i) {
    for (const n of this.live) if (n.name === 'eraser' && n.to === i && n.hit && this.S.time < n.hit + n.pale) return n
    return null
  }
  inked(i) {
    for (const n of this.live) if (n.what === 'slip' && n.to === i) return n
    return null
  }

  // ---- how one gets one
  /** Which tool comes out of the case for car i. The wilder ones come a little more often to those further back; nobody gets the same one twice running. The same slide always gives the same tool. */
  pick(i) {
    const S = this.S,
      others = S.cars.length > 1,
      place = 1 + S.cars.filter((c) => c.prog > S.cars[i].prog).length,
      back = others ? (place - 1) / (S.cars.length - 1) : 0.6,
      W = this.kinds.map((k) => {
        const [a, b] = KIT[k].odds
        if (k === 'tape' && others && place === 1) return 0
        return lerp(a, b, back) * this.wits.likes(i, k) * (this.last[i] === k ? 0.12 : 1)
      }),
      sum = W.reduce((a, b) => a + b, 0)
    let r = hash2(i * 7 + this.log.length, Math.round(S.raceT * 20)) * sum
    for (let k = 0; k < W.length; k++) if ((r -= W[k]) < 0) return this.kinds[k]
    return this.kinds[0]
  }
  _earn(dt) {
    const S = this.S
    for (let i = 0; i < S.cars.length; i++) {
      const c = S.cars[i]
      if (this.person(i)) {
        const { score, done } = this.seat(i)
        if (score.gold <= 0 || this.hand[i] || done) this.next[i] = null
        else if (!this.next[i] && score.gold > 0.12) this.next[i] = this.pick(i)
        if (!this.next[i] || score.gold < EARN) continue
        this.give(c, this.next[i])
        this.next[i] = null
        continue
      }
      const w = this.wits.way(i)
      if (this.hand[i] || c.fin) this.gold[i] = 0
      else if (golden(c, w.gold)) this.gold[i] += dt * w.eager
      else if (w.neat && c.on && c.speed > 30 && Math.abs(c.beta) < 0.06) this.gold[i] += dt * w.neat // the hard ones earn theirs by not sliding
      if (this.gold[i] < EARN) continue
      this.gold[i] = 0
      this.give(c, this.pick(i))
    }
  }

  /** The button has been pressed where the tool could not be used: is there a place for it now? */
  _wait(t) {
    if (++this.tick % 10) return
    for (let i = 0; i < this.people; i++) {
      const c = this.S.cars[i]
      if (!this.armed[i] || this.use(c)) continue
      if (this.tick % 60 === 0) this.sound('tap', c.x, c.y, c.z) // a finger on the desk, twice a second
      if (t < this.armed[i]) continue
      this.armed[i] = 0
      if (this.hand[i]) this.tell(i, 'tool', { name: this.hand[i], no: true })
    }
  }

  // ---- while the race runs. The session calls these from its physics step
  step(t, dt) {
    if (this.off) return
    if (this.turned) {
      // UNDO puts the car down on the road, standing still: nothing goes on pulling at it
      this.turned = false
      for (const n of this.live) if (this.person(n.by) && n.what === 'use' && 'off' in n && !n.off) this.set(n, 'off', t)
    }
    // UNDO never costs a tool: if it was used, or earned, in the stretch that has been taken back, it is in the hand again
    this.lost.forEach((name, by) => {
      if (name && !this.hand[by]) this.note({ what: 'give', by, name, kept: true })
      this.lost[by] = null
    })
    for (let k = this.live.length - 1; k >= 0; k--) {
      const n = this.live[k]
      if (n.end <= t) this.live.splice(k, 1)
    }
    for (let k = 0; k < this.live.length; k++) KIT[this.live[k].name]?.step?.(this, this.live[k], t, dt)
    if (this.S.phase !== 'race') return
    this._earn(dt)
    this._wait(t)
    this.wits.step(t, dt)
    this.remarks.step(t)
  }
  /** What car i's driver wants, after everybody else has had a word. */
  hands(i, inp) {
    if (this.off) return inp
    ink.tyres(this, i, this.S.time)
    let o = inp
    for (const n of this.live) {
      const f = KIT[n.name]?.hands
      if (!f || (n.by !== i && n.to !== i)) continue
      if (o === inp) o = Object.assign(this.wish[i], inp)
      f(this, n, i, o)
    }
    return o
  }
  push(i, t, dt) {
    for (let k = 0; k < this.live.length; k++) {
      const n = this.live[k]
      KIT[n.name]?.push?.(this, n, i, t, dt)
    }
  }
  apart(i, j, t) {
    for (const n of this.live) if (KIT[n.name]?.apart?.(this, n, i, j, t)) return true
    return false
  }

  // ---- looking round
  /** Which way car i is going, and which way it is curving (radians a second). */
  way(i) {
    const c = this.S.cars[i]
    return c.speed > 5 && c.fwd > 0 ? Math.atan2(c.vx, c.vz) : c.yaw
  }
  bend(i) {
    const c = this.S.cars[i]
    return c.speed > 8 ? clamp(c.ay / c.speed, -1.2, 1.2) : 0
  }
  /** Metres of road from car i to car j, the way everybody drives: 0 to one lap. */
  gap(i, j) {
    const L = this.S.L
    return (((this.S.cars[j].prog - this.S.cars[i].prog) % L) + L) % L
  }
  /** The fastest one should be going at s metres along the road, with what is coming in mind. */
  sensible(s) {
    let v = 70
    for (let d = 0; d <= 72; d += 6) v = Math.min(v, Math.sqrt(17 / Math.max(Math.abs(this.S.road.at(s + d, 0, _p).k), 0.003) + 28 * d))
    return v
  }
  /** The nearest car ahead of car i (dir 1) or behind it (-1) that is between min and max metres away. ok(j): is it one that will do? Its number, or -1. */
  next_(i, dir, min, max, ok = null) {
    const C = this.S.cars
    let best = max,
      who = -1
    for (let j = 0; j < C.length; j++) {
      if (j === i || (ok && !ok(j))) continue
      const d = dir > 0 ? this.gap(i, j) : this.gap(j, i)
      if (d < min || d > best || Math.hypot(C[j].x - C[i].x, C[j].z - C[i].z) > max * 1.1) continue
      best = d
      who = j
    }
    return who
  }
  ahead(i, min, max, ok) {
    return this.next_(i, 1, min, max, ok)
  }
  behind(i, min, max, ok) {
    return this.next_(i, -1, min, max, ok)
  }

  // ---- the picture
  /** How far up the chase camera of person i stands at time t, 0 to 1: high over their paper plane. */
  high(t, i = 0) {
    let k = 0
    for (const n of this.log) if (n.name === 'plane' && n.what === 'use' && n.by === i && n.t <= t) k = Math.max(k, plane.aloft(n, t))
    return k
  }
  /** How much of car i an eraser has left at time t: see pale() in ./tools/eraser.js. */
  pale(i, t) {
    for (let k = this.log.length - 1; k >= 0; k--) {
      const n = this.log[k]
      if (n.name === 'eraser' && n.to === i && n.hit && t >= n.hit && t < n.end) return eraser.pale(n, t)
    }
    return null
  }
  /** When the player was a paper plane between two moments, in seconds after the first: [[from, until it unfolds], ...]. A lap on tracing paper keeps this. */
  flights(a, b) {
    return this.log
      .filter((n) => n.name === 'plane' && n.what === 'use' && !n.by && n.t < b && !(n.open < a))
      .map((n) => [n.t - a, (n.open || b + 9) - a].map((t) => +t.toFixed(3)))
  }
  /** The lap on tracing paper is at p, t seconds along. If it flew there, it is drawn as a plane (and the answer is true). traced(null): it is nowhere. */
  traced(p, t, air, alpha) {
    return !!this.desk?.traced(p, t, air, alpha)
  }
  /** Before the page is drawn. */
  frame(t, real) {
    this.desk?.frame(t, real)
  }
  /** After the car: what lies on top of the finished picture. me: whose picture it is. */
  render(gl, cam, me = 0) {
    this.desk?.render(gl, cam, me)
  }
  dispose() {
    this.desk?.dispose()
  }
}

const _p = {}
/** What stands in the way. */
export class Sight {
  constructor(S) {
    this.S = S
    this.seen = new Uint32Array(S.data.objects)
    this.n = 0
  }
  /** Every solid thing whose outline comes within r metres of x z between the heights y0 and y1: f(id), or f(-1 - number) for an invisible wall. Stops when f returns true. */
  around(x, z, r, y0, y1, f) {
    const s = this.S.solids,
      D = s.d.solids,
      C = 8
    this.n++
    for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++)
      for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++) {
        const l = s.grid.get(a * 8192 + b)
        if (!l) continue
        for (const i of l) {
          let hx, hz, cs, sn, px, pz
          if (i > 0) {
            if (this.seen[i] === this.n || s.broken[i]) continue
            this.seen[i] = this.n
            const o = i * 16
            if (D[o + 5] > y1 || D[o + 6] < y0) continue
            px = D[o]
            pz = D[o + 1]
            hx = D[o + 2]
            hz = D[o + 3]
            cs = Math.cos(D[o + 4])
            sn = Math.sin(D[o + 4])
          } else {
            const w = s.walls[-1 - i]
            if (w.y0 > y1 || w.y1 < y0) continue
            px = w.x
            pz = w.z
            hx = w.hx
            hz = w.hz
            cs = w.c
            sn = w.s
          }
          const dx = x - px,
            dz = z - pz,
            u = Math.max(0, Math.abs(dx * cs - dz * sn) - hx),
            v = Math.max(0, Math.abs(dx * sn + dz * cs) - hz)
          if (u * u + v * v < r * r && f(i)) return true
        }
      }
    return false
  }
  hard(i) {
    return i < 0 || this.S.data.solids[i * 16 + 7] > 1e5
  }
  /** How many metres one can go from x z in direction yaw before something solid stands there. Never more than far. low: ignore what is not taller than this. */
  clear(x, y, z, yaw, far, r = 1.2, low = 0.4) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      g = {},
      G = this.S.ground
    let h = -1
    for (let d = 2.6; d < far; d += 1.2) {
      const px = x + s * d,
        pz = z + c * d
      G.at(px, pz, y + 0.6, h, g)
      h = g.i
      y = g.flat
      if (this.around(px, pz, r, y + low, y + 1.4, () => true)) return d
    }
    return far
  }
}
