// In front of a picture of the list: the painting as large as the screen allows, and beside it, or under it on an upright phone, the plate. Two taps from the wall to the road.
import './front.css'
import { CATALOGUE } from '../maps/catalogue.js'
import { SECRET } from '../maps/index.js'
import { skyOf } from '../maps/visit.js'
import { magnet, PLASTIC } from './crayon.js'
import { area, box, button, dress, el, hatch, line } from './ink.js'
import { Plate } from './plate.js'
import { painted } from './wall.js'

/** A gilt frame, drawn: two boxes, a mitre in every corner, and ruled shadow on the two sides away from the light. */
const gilt = (w, h, r) => {
  const t = Math.min(w, h) * 0.045,
    mitre = [
      [0, 0, t, t],
      [w, 0, w - t, t],
      [w, h, w - t, h - t],
      [0, h, t, h - t]
    ]
  return `<path class="gold" d="${area(0, 0, w, h, r, 0.8)}"/><path class="lit" d="M0 0H${w}L${w - t} ${t}H${t}V${h - t}L0 ${h}Z"/><path class="ruled" d="${hatch(t, h - t, w - 2 * t, t, r, { gap: 7, slope: 1 })}${hatch(w - t, t, t, h - 2 * t, r, { gap: 7, slope: 1 })}"/><path class="pen" d="${box(0, 0, w, h, r, { over: 4, wob: 0.8, twice: 0.3 })}${box(t, t, w - 2 * t, h - 2 * t, r, { over: 0, wob: 0.6, twice: 0 })}${mitre.map(([a, b, c, d]) => line(a, b, c, d, r)).join('')}"/>`
}

export class Front {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen front')
    this.away = button('<b>←</b>', () => ui.back(), { cls: 'backbtn', kind: 'bare', label: 'Back to the wall' })
    this.painting = el('div', 'painting')
    this.layers = el('div', 'layers')
    this.painting.append(this.layers)
    dress(this.painting, gilt, { seed: 17, cls: 'frame' })
    this.painting.insertAdjacentHTML('beforeend', magnet(PLASTIC.red, 'm1') + magnet(PLASTIC.yellow, 'm2'))
    this.plate = new Plate(ui)
    this.plate.onsky = (id, sky) => this.turn(sky)
    this.el.append(this.away, this.painting, this.plate.el)
    this.keys = {
      KeyE: () => this.plate.turn(),
      Digit2: () => this.plate.along(!this.plate.two),
      PageDown: () => this.step(1),
      PageUp: () => this.step(-1)
    }
    this._walk()
  }
  open({ id }) {
    const same = this.id === id
    this.id = id
    this.painting.classList.toggle('waxen', id === SECRET)
    this.plate.id = null // what is said may have changed since: another best time, another nib
    this.plate.show(id)
    this.turn(skyOf(this.ui.game.set, id), !same)
    this.painting.setAttribute('role', 'img')
    this.painting.setAttribute('aria-label', CATALOGUE[id].name)
    return this.plate.first
  }
  /** Paint it over: the new sky comes through the old one. at once: without that. */
  async turn(sky, now = false) {
    const key = this.id + ':' + sky
    if (this.shown === key) return
    this.shown = key
    const pic = painted(this.id, sky)
    if (now) {
      this.layers.replaceChildren(pic)
      return
    }
    await pic.decode?.().catch(() => {})
    if (this.shown !== key) return
    this.layers.append(pic)
    if (!this.ui.still)
      await pic.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-in-out' }).finished.catch(() => {})
    while (this.layers.firstChild !== pic && this.shown === key) this.layers.firstChild.remove()
  }
  /** Along the wall: the next picture, or the one before. */
  step(d) {
    const L = this.ui.game.sheets
    this.ui.sound('page')
    this.ui.stand(L[(L.indexOf(this.id) + d + L.length) % L.length], true)
  }
  /** A finger drags the painting aside, and the next one comes. */
  _walk() {
    const P = this.painting
    let id = null,
      x = 0,
      y = 0
    P.addEventListener('pointerdown', (e) => {
      id = e.pointerId
      x = e.clientX
      y = e.clientY
    })
    P.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return
      id = null
      const dx = e.clientX - x
      if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - y)) this.step(dx < 0 ? 1 : -1)
    })
  }
  key(e) {
    const go = this.keys[e.code]
    if (!go) return false
    if (!e.repeat) go()
    return true
  }
}
