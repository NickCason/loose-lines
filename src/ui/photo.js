// Look round: the clock is stopped, houses hang in the air, and you walk about with a frame between your hands.
import { button, el } from './ink.js'
import { handle, keep } from './keep.js'
import { NAME } from './name.js'
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export class Photo {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen photo')
    this.grab = el('div', 'grab')
    this.shut = el('div', 'shutter')
    this.bar = el('div', 'words')
    this.bar.append(
      (this.k = button('<b class="on">Keep</b>', () => this.keep(), { kind: 'bare' })),
      button('<b class="on">Back</b>', () => this.ui.back(), { kind: 'bare' })
    )
    this.tip = el(
      'p',
      'on tip',
      matchMedia('(pointer: coarse)').matches ? 'drag to walk round, pinch to step closer' : 'drag to walk round, wheel to step closer'
    )
    this.el.append(this.grab, this.shut, this.bar, this.tip)
    handle(this.grab, {
      turn: (dx, dy) => this.turn(dx * 0.0065, dy * 0.0045),
      zoom: (k) => {
        const o = this.look
        if (o) o.dist = clamp(o.dist * k, 1.9, 34)
      }
    })
  }
  get look() {
    return this.ui.game.session?.look
  }
  turn(a, b) {
    const o = this.look
    if (!o) return
    o.yaw -= a
    o.pitch = clamp(o.pitch + b, -0.06, 1.35)
    this.tip.classList.add('gone')
  }
  open() {
    this.ui.game.photo(true)
    this.tip.classList.remove('gone')
    clearTimeout(this.t)
    this.t = setTimeout(() => this.tip.classList.add('gone'), 3600)
    return this.k
  }
  arrows(x, y) {
    this.turn(-x * 0.09, -y * 0.05)
    return true
  }
  frame(dt) {
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard') : null
    if (!g) return
    const d = (v) => (Math.abs(v) > 0.18 ? v : 0)
    if (d(g.axes[2]) || d(g.axes[3])) this.turn(d(g.axes[2]) * dt * 2, d(g.axes[3]) * dt * 1.2)
    const z = (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0),
      o = this.look
    if (z && o) o.dist = clamp(o.dist * Math.exp(-z * dt * 1.4), 1.9, 34)
  }
  /** What is on screen, twice as fine, signed in the corner. */
  async keep() {
    const g = this.ui.game,
      S = g.session,
      c = g.snapshot(2),
      x = c.getContext('2d'),
      k = c.width / innerWidth,
      f = clamp(Math.min(innerWidth, innerHeight) * 0.034, 13, 22) * k,
      R = getComputedStyle(this.ui.root)
    this.ui.sound('cap')
    this.shut.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
    x.font = `${f}px Hand`
    x.textAlign = 'right'
    x.lineJoin = 'round'
    const t = `${NAME.join(' ')}, ${S.map.name}. Not to scale.`,
      X = c.width - f * 1.1,
      Y = c.height - f
    x.strokeStyle = R.getPropertyValue('--halo').trim() || '#fdf8ec'
    x.lineWidth = f * 0.32
    x.strokeText(t, X, Y)
    x.fillStyle = R.getPropertyValue('--pen').trim() || '#2c2833'
    x.fillText(t, X, Y)
    await keep(c, S.map.name + '-' + Math.round(S.time * 10), 'image/jpeg')
  }
  close() {
    clearTimeout(this.t)
    if (this.ui.game.looking) this.ui.game.photo(false)
  }
}
