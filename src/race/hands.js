import { padded } from './input.js'

/**
 * Who of two people holds what. One keyboard has room for both: A D W S with SPACE and the left SHIFT, and the arrows with ENTER and the right SHIFT (or /). Then there are game pads, and a touch screen in two halves.
 * Whoever presses something first gets the first seat, whoever comes next the second one. Only the two sides of a keyboard, and the two halves of a screen, belong to a side: that is where the hands are.
 *
 *   hands.read()     once a frame, before Input.read(): what each of the two wants, null where nobody has sat down yet
 *   hands.at[k]      what person k plays with, or null: .name is 'keys', 'arrows', 'pad' or 'touch'
 *   hands.touch(k, t)    the interface hands in one Touch (touch.js) for each half
 *   hands.pause      somebody has pressed START
 *
 * No key is ever Ctrl or Alt: together with whatever the other one is holding they would close the window.
 * The car goes by itself until its driver takes the throttle. Two people on one keyboard have few fingers left for it, and many keyboards cannot hear more than a few keys at once.
 */
export const KEYS = {
  keys: {
    side: 0,
    left: ['KeyA'],
    right: ['KeyD'],
    go: ['KeyW'],
    stop: ['KeyS'],
    hand: ['Space'],
    boost: ['ShiftLeft', 'KeyX'],
    undo: ['KeyQ', 'KeyZ'],
    horn: ['KeyF', 'KeyH'],
    reset: ['KeyR'],
    cam: ['KeyC'],
    tool: ['KeyE']
  },
  arrows: {
    side: 1,
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    go: ['ArrowUp'],
    stop: ['ArrowDown'],
    hand: ['Enter', 'NumpadEnter'],
    boost: ['ShiftRight', 'Slash'],
    undo: ['Backspace', 'Delete'],
    horn: ['Period'],
    reset: ['Quote'],
    cam: ['Comma'],
    tool: ['Backslash', 'Numpad0']
  }
}
const wishes = () => ({
  steer: 0,
  throttle: 0,
  brake: 0,
  hand: false,
  boost: false,
  auto: true,
  undo: false, // held, not pressed: it takes both (duo.js)
  reset: false,
  cam: false,
  horn: false,
  tool: false
})

/** Each kind of grip: read() looks at the device, writes .wish, and says whether it is being used right now (null: it is not there any more). */
class Keys {
  constructor(input, name) {
    this.input = input
    this.name = name
    this.side = KEYS[name].side
    this.wish = wishes()
    this.foot = false // on the throttle, at least once
  }
  read() {
    const { keys, edge } = this.input,
      M = KEYS[this.name],
      o = this.wish,
      held = (what) => M[what].some((k) => keys.has(k)),
      hit = (what) => M[what].some((k) => edge.has(k))
    this.foot ||= held('go')
    o.steer = (held('left') ? 1 : 0) - (held('right') ? 1 : 0)
    o.brake = held('stop') ? 1 : 0
    o.auto = !this.foot
    o.throttle = held('go') || (o.auto && !o.brake) ? 1 : 0
    for (const k of ['hand', 'boost', 'undo']) o[k] = held(k)
    for (const k of ['reset', 'cam', 'horn', 'tool']) o[k] = hit(k)
    return !!o.steer || !!o.brake || held('go') || o.hand || o.boost || o.horn
  }
}
const PRESS = { reset: 8, cam: 2, horn: 10, tool: 4 },
  START = 9,
  UNDO = 3
class Pad {
  constructor(i) {
    this.name = 'pad'
    this.i = i
    this.was = {}
    this.wish = wishes()
    this.foot = false
    this.start = false
  }
  read() {
    const g = navigator.getGamepads?.()[this.i],
      o = this.wish
    this.start = false
    if (!g?.connected || g.mapping !== 'standard') return null
    const p = padded(g),
      hit = (b) => {
        const on = !!g.buttons[b]?.pressed,
          was = this.was[b]
        this.was[b] = on
        return on && was === false // not while it is still down from the menu
      }
    this.foot ||= p.throttle > 0.1
    o.steer = p.steer ?? 0
    o.brake = p.brake
    o.auto = !this.foot
    o.throttle = o.auto && p.brake < 0.1 ? 1 : p.throttle
    o.hand = p.hand
    o.boost = p.boost
    o.undo = !!g.buttons[UNDO]?.pressed
    for (const k in PRESS) o[k] = hit(PRESS[k])
    this.start = hit(START)
    return p.used
  }
}
class Half {
  constructor(side) {
    this.name = 'touch'
    this.side = side
    this.only = true // nobody can reach across the table
    this.wish = wishes()
    this.t = null
  }
  read() {
    const t = this.t,
      o = this.wish
    if (!t) return null
    o.steer = t.steer
    o.brake = t.brake ? 1 : 0
    o.throttle = t.brake ? 0 : 1
    o.hand = t.drift
    o.boost = t.boost
    o.undo = [...t.held.values()].includes('undo')
    o.horn = t.tap
    t.tap = false
    return t.stick.on || t.held.size > 0
  }
}

export class Hands {
  constructor(input) {
    this.at = [null, null]
    this.halves = [new Half(0), new Half(1)]
    this.grips = [new Keys(input, 'keys'), new Keys(input, 'arrows'), ...[0, 1, 2, 3].map((i) => new Pad(i)), ...this.halves]
    this.pause = false
  }
  touch(k, t) {
    this.halves[k].t = t
  }
  read() {
    this.pause = false
    for (const g of this.grips) {
      const used = g.read(),
        k = this.at.indexOf(g)
      if (g.start) this.pause = true
      if (k >= 0) {
        if (used === null) this.at[k] = null // pulled out
      } else if (used) this._sit(g)
    }
    return this.at.map((g) => g && g.wish)
  }
  _sit(g) {
    const free = [0, 1].filter((k) => !this.at[k]),
      k = free.includes(g.side) ? g.side : g.only ? undefined : free[0]
    if (k !== undefined) this.at[k] = g
  }
}
