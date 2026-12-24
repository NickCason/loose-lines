import { clamp } from '../core/math.js'
/** What the hands on a game pad want. steer is null while they leave the stick alone; used: they are doing something. */
export function padded(g) {
  const x = Math.abs(g.axes[0]) > 0.1 ? g.axes[0] : 0,
    d = (i) => g.buttons[i]?.value || 0
  let steer = x ? -Math.sign(x) * Math.pow((Math.abs(x) - 0.1) / 0.9, 1.25) : null
  if (g.buttons[14]?.pressed) steer = 1
  if (g.buttons[15]?.pressed) steer = -1
  return {
    steer,
    throttle: d(7),
    brake: d(6),
    hand: d(0) > 0.5 || d(5) > 0.5,
    boost: d(1) > 0.5,
    used: !!(x || d(7) || d(6) || d(0))
  }
}
/** Keys, game pads and (through ui.touch) thumbs, all turned into the same five wishes. */
export class Input {
  constructor() {
    this.keys = new Set()
    this.edge = new Set()
    this.touch = null
    this.tilt = 0
    this.useTilt = false
    this.auto = false
    this.last = 'keys'
    this.pb = []
    const K = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return
      const d = e.type === 'keydown'
      if (d && !this.keys.has(e.code)) this.edge.add(e.code)
      if (d) this.keys.add(e.code)
      else this.keys.delete(e.code)
      if (d) this.last = 'keys'
      if (/Arrow|Space|Slash|Quote/.test(e.code)) e.preventDefault() // the last two open a search in Firefox
    }
    addEventListener('keydown', K, { passive: false })
    addEventListener('keyup', K)
    addEventListener('blur', () => this.keys.clear())
    this.o = { steer: 0, throttle: 0, brake: 0, hand: false, boost: false }
    addEventListener('deviceorientation', (e) => {
      if (!this.useTilt || e.beta === null) return
      const a = (screen.orientation?.angle ?? window.orientation ?? 0) | 0
      const v = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : a === 180 ? -e.gamma : e.gamma
      this.tilt = clamp(v / 26, -1, 1)
    })
  }
  hit(...c) {
    for (const k of c) if (this.edge.has(k)) return true
    return false
  }
  /** Once a frame, before the physics. */
  read() {
    const k = (...c) => c.some((x) => this.keys.has(x)),
      o = this.o
    let st = (k('ArrowLeft', 'KeyA') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0),
      th = k('ArrowUp', 'KeyW') ? 1 : 0,
      br = k('ArrowDown', 'KeyS') ? 1 : 0,
      ha = k('Space'),
      bo = k('ShiftLeft', 'ShiftRight', 'KeyX')
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.mapping === 'standard') : null
    if (g) {
      const p = padded(g)
      if (p.used) this.last = 'pad'
      st = p.steer ?? st
      th = Math.max(th, p.throttle)
      br = Math.max(br, p.brake)
      ha ||= p.hand
      bo ||= p.boost
      const B = { 3: 'PadY', 9: 'PadStart', 8: 'PadBack', 2: 'PadX', 10: 'PadL3', 4: 'PadLB' }
      for (const i in B) {
        const on = g.buttons[i]?.pressed
        if (on && !this.pb[i]) this.edge.add(B[i])
        this.pb[i] = on
      }
    }
    const t = this.touch
    if (t && (t.stick.on || t.held.size)) this.last = 'touch'
    if (t && t.active && this.last === 'touch') {
      if (t.steer || !this.useTilt) st = t.steer
      ha ||= t.drift
      bo ||= t.boost
      br = Math.max(br, t.brake ? 1 : 0)
      th = Math.max(th, t.brake ? 0 : 1)
    }
    if (this.useTilt && !(t && t.steer) && !st) st = (-Math.sign(this.tilt) * Math.max(0, Math.abs(this.tilt) - 0.06)) / 0.94
    if (this.auto && !br) th = 1
    o.steer = clamp(st, -1, 1)
    o.throttle = th
    o.auto = this.last === 'touch' || this.auto
    o.brake = br
    o.hand = ha
    o.boost = bo
    o.undo = this.hit('KeyZ', 'KeyU', 'Backspace', 'PadY')
    o.reset = this.hit('KeyR', 'PadBack')
    o.pause = this.hit('Escape', 'KeyP', 'PadStart')
    o.cam = this.hit('KeyC', 'PadX')
    o.horn = this.hit('KeyH', 'PadL3') || !!t?.tap
    o.tool = this.hit('KeyE', 'Enter', 'NumpadEnter', 'PadLB')
    o.along = this.hit('Digit2') // in the museum: somebody comes along
    if (t) t.tap = false
    this.edge.clear()
    return o
  }
}
