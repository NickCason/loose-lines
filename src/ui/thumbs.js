// The skins of the touch controls. src/race/touch.js does the feeling; this draws it: brush rings under the right thumb, one stroke under the left.
import { BOTTLE } from './hud.js'
import { brush, el, line, loop, rnd } from './ink.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  TAU = Math.PI * 2
/** a ring pulled in one breath: thick where the brush lands, thin where it leaves */
function ring(R, r, { from = 2.1, thick = 9, thin = 2.4, turn = 1.03 } = {}) {
  const n = 44,
    a = [],
    b = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      g = from + t * TAU * turn,
      w = (thick + (thin - thick) * Math.pow(t, 0.8)) * (0.86 + r() * 0.28) * Math.min(1, t * 9 + 0.35) * Math.min(1, (1 - t) * 7 + 0.15),
      k = R - 5 + 1.6 * Math.sin(g * 2 + 1) - t * 2.5
    a.push([50 + Math.cos(g) * (k + w / 2), 50 + Math.sin(g) * (k + w / 2)])
    b.push([50 + Math.cos(g) * (k - w / 2), 50 + Math.sin(g) * (k - w / 2)])
  }
  return 'M' + [...a, ...b.reverse()].map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'
}
const blob = (R, r) => {
  const P = []
  for (let i = 0; i < 26; i++) {
    const g = (i / 26) * TAU,
      k = R + (r() - 0.5) * 2.2
    P.push((50 + Math.cos(g) * k).toFixed(1) + ' ' + (50 + Math.sin(g) * k).toFixed(1))
  }
  return 'M' + P.join('L') + 'Z'
}
export class Thumbs {
  constructor(ui) {
    this.ui = ui
    const t = ui.touch,
      e = (this.el = el('div', 'thumbs'))
    let s = 31
    const mk = (name, text, o, inner = '') => {
      const r = rnd(s++),
        b = el(
          'button',
          'knob ' + name,
          `<svg ${NS} viewBox="0 0 100 100"><path class="ground" d="${blob(44, r)}"/><path class="fill" d="${blob(42, r)}"/><path class="ring" d="${ring(50, r, o)}"/></svg>${inner}<b>${text}</b>`
        )
      b.type = 'button'
      b.dataset.touch = name
      b.setAttribute('aria-label', text)
      b.tabIndex = -1
      e.append(b)
      t.button(name, b)
      return b
    }
    this.drift = mk('drift', 'drift', { thick: 10, thin: 3, from: 2.2 })
    this.drift.insertAdjacentHTML(
      'beforeend',
      `<svg ${NS} class="call" viewBox="0 0 100 100"><path pathLength="1" d="${loop(50, 50, 55, 55, rnd(77), { turns: 2.2, wob: 0.03 })}"/></svg>`
    )
    this.boost = mk('boost', 'ink', { thick: 7, thin: 2.4, from: 1.2 }, BOTTLE('fb'))
    this.brake = mk('brake', 'brake', { thick: 8, thin: 3, from: 2.8 })
    this.undo = mk('undo', 'undo', { thick: 7, thin: 2.6, from: 0.6 }, '<i></i>')
    this.lv = this.boost.querySelector('.level')
    this.un = this.undo.querySelector('i')
    const r = rnd(9)
    this.stick = el(
      'div',
      'stick',
      `<svg ${NS} class="rail" viewBox="-120 -40 240 80"><path d="${line(-100, 0, 100, 0, r, { wob: 1.4, over: 6 })}${line(-100, 0, -86, -11, r)}${line(-100, 0, -86, 11, r)}${line(100, 0, 86, -11, r)}${line(100, 0, 86, 11, r)}${line(0, -9, 0, 9, r)}"/></svg><svg ${NS} class="bar" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="${brush(0, 1, 100, 17, r)}"/></svg><svg ${NS} class="nib" viewBox="-60 -60 120 120"><path class="ground" d="${loop(0, 0, 45, 45, r, { turns: 1 })}"/><path d="${loop(0, 0, 45, 45, r, { turns: 2.1, wob: 0.03 })}"/></svg>`
    )
    ;[this.rail, this.bar, this.nib] = this.stick.children
    this.hint = el(
      'div',
      'steerhint',
      `<svg ${NS} viewBox="-120 -40 240 80"><path d="${line(-104, 0, -42, 0, r, { wob: 1.4 })}${line(42, 0, 104, 0, r, { wob: 1.4 })}${line(-104, 0, -88, -12, r)}${line(-104, 0, -88, 12, r)}${line(104, 0, 88, -12, r)}${line(104, 0, 88, 12, r)}"/></svg><b>steer</b>`
    )
    e.prepend(this.hint, this.stick)
    t.onpress = (n) => {
      if (n === 'undo') this.ui.game.session?.undo()
    }
    this.on = null
    this.idle = 9
  }
  show(v) {
    this.el.classList.toggle('live', v)
    if (!v) this.ui.touch.release()
  }
  level(y) {
    this.lv.style.transform = `translateY(${y}px)`
  }
  undos(n) {
    this.un.textContent = n === '' ? '' : '×' + n
  }
  frame(dt) {
    const s = this.ui.touch.stick,
      on = s.on
    if (on !== this.on) {
      this.on = on
      this.stick.classList.toggle('on', on)
    }
    this.idle = on ? 0 : this.idle + dt
    const h = this.idle > 1.6
    if (h !== this.hinting) {
      this.hinting = h
      this.hint.classList.toggle('on', h)
    }
    if (!on) return
    const d = s.x - s.x0,
      k = s.r / 100
    this.rail.style.transform = `translate(${s.x0}px,${s.y0}px) scale(${k})`
    this.bar.style.transform = `translate(${s.x0}px,${s.y0}px) scale(${(d / 100).toFixed(3)},1)`
    this.nib.style.transform = `translate(${s.x}px,${s.y0}px)`
  }
}
