import { clamp } from '../core/math.js'
/**
 * Thumbs. One steers: put it down anywhere on the steering side and slide; the point you slide from follows your thumb, so a change of direction is felt at once. The other holds buttons.
 * The interface draws; this only listens. state is what Input reads. stick is for drawing the steering stroke. Register buttons with button(name, element).
 */
export class Touch {
  constructor(surface) {
    this.surface = surface
    this.active = false
    this.steer = 0
    this.drift = false
    this.boost = false
    this.brake = false
    this.stick = { on: false, x0: 0, y0: 0, x: 0, y: 0, r: 80 }
    this.id = null
    this.held = new Map()
    this.buttons = new Set()
    this.left = true
    this.onpress = null
    this.curve = 1.05
    const opt = { passive: false }
    surface.addEventListener('pointerdown', (e) => this._down(e), opt)
    surface.addEventListener('pointermove', (e) => this._move(e), opt)
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(n, (e) => this._up(e))
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick', 'selectstart'])
      surface.addEventListener(n, (e) => e.preventDefault(), opt)
    addEventListener('blur', () => this.release())
  }
  /** Hold-buttons: 'drift' 'boost' 'brake'. Tap-buttons: any other name, reported through onpress(name). */
  button(name, el) {
    this.buttons.add(el)
    const on = (e) => {
        if (e.pointerType === 'mouse' && e.button) return
        e.preventDefault()
        e.stopPropagation()
        this.active = true
        try {
          el.setPointerCapture(e.pointerId)
        } catch {
          /* already gone */
        }
        this.held.set(e.pointerId, name)
        el.classList.add('down')
        if (name in this) this[name] = true
        else this.onpress?.(name)
        navigator.vibrate?.(name === 'drift' ? 12 : 8)
      },
      off = (e) => {
        if (this.held.get(e.pointerId) !== name) return
        this.held.delete(e.pointerId)
        if (![...this.held.values()].includes(name)) {
          el.classList.remove('down')
          if (name in this) this[name] = false
        }
      }
    el.addEventListener('pointerdown', on, { passive: false })
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, off)
    for (const n of ['touchstart', 'contextmenu']) el.addEventListener(n, (e) => e.preventDefault(), { passive: false })
  }
  _side(x) {
    return x < innerWidth * 0.5 === this.left
  }
  _down(e) {
    if (e.pointerType === 'mouse') return
    e.preventDefault()
    this.active = true
    if (this.id !== null || !this._side(e.clientX)) return
    this.id = e.pointerId
    try {
      this.surface.setPointerCapture(e.pointerId)
    } catch {
      /* fine */
    }
    const s = this.stick
    s.on = true
    s.x0 = s.x = e.clientX
    s.y0 = s.y = e.clientY
    s.r = clamp(Math.min(innerWidth, innerHeight) * 0.15, 46, 84)
    this.steer = 0
  }
  _move(e) {
    if (e.pointerId !== this.id) return
    e.preventDefault()
    const s = this.stick
    s.x = e.clientX
    s.y = e.clientY
    let d = s.x - s.x0
    if (d > s.r) s.x0 = s.x - s.r
    else if (d < -s.r) s.x0 = s.x + s.r
    d = (s.x - s.x0) / s.r
    const m = Math.max(0, Math.abs(d) - 0.05) / 0.95
    this.steer = -Math.sign(d) * Math.pow(m, this.curve)
  }
  _up(e) {
    if (e.pointerId !== this.id) return
    this.id = null
    this.stick.on = false
    this.steer = 0
  }
  release() {
    this.id = null
    this.steer = 0
    this.stick.on = false
    this.drift = this.boost = this.brake = false
    this.held.clear()
    for (const b of this.buttons) b.classList.remove('down')
  }
}
