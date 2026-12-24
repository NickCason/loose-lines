// Those in the museum who take notice of the player: the guard, the hand, the pendulum and the machine that polishes the floor. Everything they do follows from the clock and from what the car has done.
import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'
import { OBJ_TEX } from '../../kit/world.js'
import { ball, polishing, WAKE } from './life.js'
import { GUARD, HOME, LANE, PLACES, RING, roomAt, SKY } from './plan.js'

const parts = (hall, ...keys) => hall.movers.list.filter((m) => keys.includes(m.key))

/** He sleeps through a good deal: LIGHT things broken make him stir, HEAVY ones wake him. Then he puts the lights on, shakes his head, and puts everything back. */
const LIGHT = 9,
  HEAVY = 24,
  FIRST = ['OH NO', 'NOT AGAIN', 'REALLY?', 'EVERY NIGHT'],
  THEN = ['I JUST MOPPED', 'I AM NOT ANGRY', 'IT WAS SO OLD', 'WHAT WOULD MUM SAY']
export class Watch {
  constructor(hall) {
    this.hall = hall
    this.parts = parts(hall, 'asleep', 'awake', 'snore')
    this.stirs = parts(hall, 'asleep', 'snore')
    const S = hall.solids
    this.glass = Array.from({ length: hall.data.objects }, (_, i) => i).filter((i) => S.name(i) === 'glass case')
    this.reset()
  }
  reset() {
    this.woken = -1
    this.times = 0
    this.heard = 0
    this.mess = null
    this.said = 0
    this._set(-1)
    for (const m of this.stirs) m.p.stir = 0
  }
  _set(at) {
    for (const m of this.parts) m.p.woke = at
  }
  /** Seconds since he woke, or -1. */
  since(t) {
    return this.woken < 0 || t < this.woken ? -1 : t - this.woken
  }
  step(t) {
    const H = this.hall,
      S = H.solids,
      n = S.log.length,
      k = this.since(t)
    if (this.woken < 0) {
      const breath = Math.floor(t / 3.9)
      if (breath !== this.breath && Math.hypot(H.car.x - GUARD.x, H.car.z - GUARD.z) < 19)
        H.audio?.hit('doze', 0.75, H._pan(GUARD.x, GUARD.z))
      this.breath = breath
      if (n >= HEAVY || this.glass.some((i) => S.broken[i])) {
        this.woken = t
        this.times++
        this.said = 0
        this.lit = false // the big lights go on one after the other, and can be heard doing it
        this._set(t)
        H.audio?.hit(n >= HEAVY ? 'creak' : 'bell', 0.9, H._pan(GUARD.x, GUARD.z))
      } else if (Math.floor(n / LIGHT) > this.heard) {
        this.heard = Math.floor(n / LIGHT)
        for (const m of this.stirs) m.p.stir = t
        H.audio?.hit('creak', 0.4, H._pan(GUARD.x, GUARD.z))
      }
      return
    }
    if (k > 0.9 && !this.lit) {
      this.lit = true
      H.audio?.hit('lamps', 0.75, 0)
    }
    if (k > WAKE.speak && this.said === 0) this._say(t, FIRST[(this.times - 1) % FIRST.length], 1)
    if (k > WAKE.sorry && this.said === 1) this._say(t, THEN[(this.times - 1) % THEN.length], 2)
    if (k > WAKE.tidy) this._tidy(t, clamp((k - WAKE.tidy) / (WAKE.tidied - WAKE.tidy)))
    if (k > WAKE.sit) {
      this.woken = -1
      this.heard = 0
      this._set(-1)
    }
  }
  _say(t, text, n) {
    this.said = n
    const s = Math.sin(GUARD.yaw),
      c = Math.cos(GUARD.yaw)
    this.hall.words.shout(text, {
      t,
      x: GUARD.x + s * 1.2,
      y: 4.15,
      z: GUARD.z + c * 1.2,
      yaw: GUARD.yaw,
      size: Math.min(0.85, 7 / text.length),
      color: n === 1 ? 5 : 1
    })
    this.hall.audio?.ui('stamp')
  }
  /** Everything goes back the way it came: each piece flies home along its own path. k: how much of that is done. */
  _tidy(t, k) {
    const H = this.hall,
      S = H.solids,
      T = S.d.tex
    if (!this.mess) {
      this.mess = S.log.map(({ i, a, b }) => ({
        i,
        b: a ? b : null,
        age: a ? Math.min((b.end ?? t) - b.t, 3.5) : clamp(t - T[i * OBJ_TEX * 4 + 8], 0, 2.4)
      }))
      H.audio?.ui('undo')
    }
    const left = 1 - k * k * (3 - 2 * k)
    for (const { i, b, age } of this.mess) {
      if (b) {
        S.rollTo(b, b.t + age * left)
        S.lay(b)
      } else T[i * OBJ_TEX * 4 + 8] = t - age * left
      S.page.touch(i)
    }
    if (k < 1) return
    this.mess = null
    S.reset()
    H.marks.rewind(0)
    H.hn = 0 // there is no UNDO for what a guard has put away
  }
  /** The big lights: on, one dip, and on for good (nobody should be flashed at), and out when he sits down again. */
  lights(t) {
    const k = this.since(t)
    if (k < 0.9) return 0
    if (k < 1.7) return k < 1.04 ? 0.7 : k < 1.24 ? 0.25 : 0.5 + 0.5 * smooth(1.24, 1.6, k)
    return 1 - smooth(WAKE.sit - 0.5, WAKE.sit - 0.1, k)
  }
  /** For a moment everybody looks at him: 0 to 1. */
  stage(t) {
    const k = this.since(t)
    return k < 0 ? 0 : smooth(0.35, 1, k) * (1 - smooth(WAKE.tidy - 0.5, WAKE.tidy + 0.3, k))
  }
  rewind(t) {
    if (this.woken > t) {
      this.woken = -1
      this._set(-1)
    }
    this.heard = Math.min(this.heard, Math.floor(this.hall.solids.log.length / LIGHT))
  }
}

/** Showing the way: [seconds, across, ahead (metres from the car), lift, drawing]. An arrow, again and again, from the car to the painting in front of it. */
const SHOW = [
  [0, -12, 1, 0, 0],
  [0.9, -12, 1, 1.6, 0],
  [2.1, 0, 6.4, 0, 0],
  [3.7, 0, 17, 0, 1],
  [3.85, 0, 17.4, 0.5, 0],
  [4.05, -1.9, 14.9, 0, 0],
  [4.5, 0, 17.4, 0, 1],
  [4.95, 1.9, 14.9, 0, 1],
  [6.4, -12, 1, 1.8, 0],
  [7, -12, 1, 0, 0],
  [7.3, -12, 1, 0.5, 0],
  [7.5, -12, 1, 0, 0],
  [7.8, -12, 1, 0.5, 0],
  [8, -12, 1, 0, 0],
  [11.5, -12, 1, 0, 0]
]
const LATE = 2.4
/** The hand that draws all this. While the car stands, it shows the way into a painting. When the car moves, it follows, some way behind, and draws the line that was driven. */
export class Drawing {
  constructor(hall) {
    this.hall = hall
    this.p = parts(hall, 'hand')[0].p
    this.o = [0, 0, 0, 0]
    this.reset()
  }
  reset() {
    this.stood = this.hall.time
    this.moved = -1
    this.from = { ...HOME }
  }
  /** Keeps the two moments that matter: when the car last set off, and when it last came to rest. */
  step(t, c) {
    if (this.moved < 0) {
      if (c.speed > 1.5) this.moved = t
    } else if (c.speed > 0.6) this.stood = t
    else if (t - this.stood > 5 && roomAt(c.x, c.z) === 'hall') {
      this.moved = -1
      this.stood = t
      this.from = { x: c.x, z: c.z, yaw: c.yaw }
    }
  }
  _show(k, o) {
    let i = 0
    while (i < SHOW.length - 2 && SHOW[i + 1][0] < k) i++
    const a = SHOW[i],
      b = SHOW[i + 1],
      u = smooth(0, 1, (k - a[0]) / (b[0] - a[0])),
      // towards the nearest painting that lies more or less ahead, or else straight on
      { x, z } = this.from,
      yaw = this.way,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      side = lerp(a[1], b[1], u),
      far = lerp(a[2], b[2], u)
    o[0] = x + s * far - c * side
    o[1] = z + c * far + s * side
    o[2] = lerp(a[3], b[3], u) + (a[3] && b[3] ? 0 : 0.4 * Math.sin(u * Math.PI) * (b[4] ? 0 : 1))
    o[3] = b[4]
  }
  /** The way from where the car stands to the painting it should be shown. */
  get way() {
    const { x, z, yaw } = this.from
    let best = yaw,
      bd = 0.9
    for (const p of PLACES.slice(0, 3)) {
      const a = Math.atan2(p.x + Math.sin(p.yaw) * LANE * 0.4 - x, p.z + Math.cos(p.yaw) * LANE * 0.4 - z),
        d = Math.abs(wrapPi(a - yaw))
      if (d < bd) {
        bd = d
        best = a
      }
    }
    return best
  }
  /** Where the car was some seconds ago, a little smoothed: read from the same list that UNDO uses. */
  _past(o, t) {
    const H = this.hall,
      n = H.hn
    let x = 0,
      z = 0,
      k = 0
    for (let j = 0; j < 7; j++) {
      const back = Math.round((LATE + (j - 3) * 0.14) * 30)
      if (back >= n) continue
      const [u, v] = H.was(back)
      x += u
      z += v
      k++
    }
    if (!k) return this._show(0, o)
    o[0] = x / k
    o[1] = z / k
    // it does not reach further than the great hall
    const dx = o[0] - SKY.x,
      dz = o[1] - SKY.z,
      far = Math.hypot(dx / 21, dz / 27)
    if (far > 1) {
      o[0] = SKY.x + dx / far
      o[1] = SKY.z + dz / far
    }
    // and never on top of the car, nor in front of it: it waits at your side
    const c = H.car,
      ax = o[0] - c.x,
      az = o[1] - c.z,
      side = ax * Math.cos(c.yaw) - az * Math.sin(c.yaw) < 0 ? -7.5 : 7.5,
      close = 1 - smooth(5, 9, Math.hypot(ax, az))
    o[0] = lerp(o[0], c.x + Math.cos(c.yaw) * side - Math.sin(c.yaw) * 2, close)
    o[1] = lerp(o[1], c.z - Math.sin(c.yaw) * side - Math.cos(c.yaw) * 2, close)
    o[2] = Math.max(close, far > 1 ? 1 : 0) * (0.8 + 0.3 * Math.sin(t * 2))
    o[3] = far > 1 || close > 0.05 ? 0 : 0.5
  }
  frame(t) {
    const o = this.o,
      w = this.moved < 0 ? 0 : smooth(0, 1.6, t - this.moved),
      T = SHOW[SHOW.length - 1][0]
    this._show(this.moved < 0 ? (t - this.stood) % T : 0, o)
    if (w > 0) {
      const [x, z, l] = o
      this._past(o, t)
      o[0] = lerp(x, o[0], w)
      o[1] = lerp(z, o[1], w)
      o[2] = lerp(l, o[2], w) + 1.2 * Math.sin(w * Math.PI)
      if (w < 1) o[3] = 0
    }
    const p = this.p,
      yaw = Math.atan2(o[0] - p.x, o[1] - p.z)
    p.x = o[0]
    p.z = o[1]
    p.lift = o[2]
    this.hall.marks.put(9, p.x, 0, p.z, yaw, 0.42, o[2] < 0.06 ? o[3] : 0, t, 1)
  }
}

/** The brass ball and its pencils. */
export class Pendulum {
  constructor(hall) {
    const { data: D, solids: S } = hall
    this.hall = hall
    this.pencils = []
    for (let i = 1; i < D.objects; i++)
      if (S.name(i) === 'pencil') this.pencils.push([i, D.solids[i * 16] - RING.x, D.solids[i * 16 + 1] - RING.z])
  }
  step(t) {
    const [x, z] = ball(t),
      r = Math.hypot(x, z),
      c = this.hall.car
    if (r < 1 !== this.low && (this.low = r < 1) && Math.hypot(c.x - RING.x, c.z - RING.z) < 24)
      this.hall.audio?.hit('pendulum', 0.75, this.hall._pan(RING.x, RING.z))
    if (r < RING.r - 0.75) return
    const [u, v] = ball(t + 0.05)
    for (const [i, a, b] of this.pencils)
      if (!this.hall.solids.broken[i] && Math.hypot(a - x, b - z) < 0.72)
        this.hall.solids.toss(i, t, (u - x) * 30, 2.6, (v - z) * 30, (v - z) * 24, 0, (x - u) * 24, -1)
  }
}

/** What goes on all the time in there: the hall answers whatever makes a noise, and the machine that polishes the floor hums, for whoever is near it. */
export const hum = (hall, t) => {
  const [x, z] = polishing(t),
    { car, audio } = hall
  audio?.loop?.('hall', 1)
  audio?.loop?.('polisher', clamp(1.1 - Math.hypot(car.x - x, car.z - z) / 24))
}
/** Where the machine has been, the floor shines. */
export const polish = (hall, t) => {
  const [x, z] = polishing(t)
  hall.page.soak(x, z, 2.1, 1, 0.9)
}
