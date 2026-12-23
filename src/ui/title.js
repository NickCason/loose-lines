// The name, drawn across the picture, and the desk it opens onto.
import { button, curve, el, hatch, rnd, stamp } from './ink.js'
import { pinup } from './install.js'
import { NAME } from './name.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"'
/**
 * Big lettering, drawn the way the world is drawn: white paper letters, a wash that strays from the line, ruled shadow, and the outline gone over three times.
 * The three passes are the three drawings of the marker font, so any name works and it can boil.
 */
export function wordmark(lines, { seed = 2, indent = 40, wash = ['#e2503a', '#e2503a', '#ea7a3c', '#efa63c', '#e2503a', '#d8465c'] } = {}) {
  const r = rnd(seed),
    id = 'wm' + seed,
    T = (cls, dx = 0, dy = 0, more = '') =>
      lines.map((t, i) => `<text class="${cls}" x="${i * indent + dx}" y="${i * 88 + dy}" ${more}>${t.toUpperCase()}</text>`).join('')
  let k = 0
  const W = Math.max(...lines.map((t) => t.length)) * 70 + indent,
    H = lines.length * 88,
    colour = lines
      .map(
        (t, i) =>
          `<text class="wash mB" x="${i * indent - 2.2}" y="${i * 88 + 2.6}">${[...t.toUpperCase()].map((c) => `<tspan fill="${wash[k++ % wash.length]}">${c === ' ' ? '&#160;' : c}</tspan>`).join('')}</text>`
      )
      .join('')
  return `<svg ${NS} class="wordmark" viewBox="-8 -84 ${W} ${H + 26}"><defs><clipPath id="${id}">${T('mA', 5.5, 6.5)}</clipPath></defs><g>${T('halo mA')}${T('halo mA', 5.5, 6.5)}</g><path class="hatch" clip-path="url(#${id})" d="${hatch(-10, -90, W + 20, H + 40, r, { gap: 3.1, slope: 1.1, wob: 0.5 })}"/>${T('body mA')}<g class="washes">${colour}</g><g class="lines">${T('ln mA l0')}${T('ln mB l1', 0.5, -0.4)}${T('ln mC l2', -0.4, 0.5)}</g></svg>`
}
/** two tyres sliding under the name: broad, dry, and off the page at the end */
const skid = () => {
  const r = rnd(8),
    at = (t, o) => [
      -20 + t * 1180,
      74 - 40 * Math.sin(t * 2.7) - 46 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2) + o * (1 - 0.3 * Math.sin(t * 3.1))
    ]
  let tyre = '',
    gap = ''
  for (const [o, w] of [
    [0, 15],
    [34, 19]
  ]) {
    const a = [],
      b = [],
      n = 46
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        k = w * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.5 + 0.1) * 1.57)) * (t > 0.93 ? 1 - (t - 0.93) * 6 : 1)
      a.push(at(t, o + (r() - 0.5) * 2.2))
      b.push(at(t, o + k + (r() - 0.5) * 2.6))
    }
    tyre += 'M' + [...a, ...b.reverse()].map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'
    for (let k = 0; k < 9; k++) {
      const u = 0.02 + r() * 0.8,
        v = u + 0.1 + r() * 0.35,
        y = o + w * (0.14 + 0.74 * r()),
        q = []
      for (let i = 0; i <= 12; i++) q.push(at(u + ((Math.min(1, v) - u) * i) / 12, y + (r() - 0.5) * 0.8))
      gap += curve(q)
    }
  }
  return `<svg ${NS} class="skid" viewBox="0 0 1100 130"><path class="tyre" d="${tyre}"/><path class="gap" d="${gap}"/></svg>`
}
export class Title {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen title')
    this.head = el('div', 'name')
    this.head.setAttribute('role', 'heading')
    this.head.setAttribute('aria-level', '1')
    this.head.setAttribute('aria-label', NAME.join(' '))
    this.head.innerHTML = `<div class="widename">${wordmark([NAME.join(' ')], { seed: 2 })}</div><div class="tallname">${wordmark(NAME, { seed: 3 })}</div>${skid()}`
    this.head.append(stamp('not to scale', 'var(--red)', { cls: 'scale' }))
    this.go = el('div', 'begin on', matchMedia('(pointer: coarse)').matches ? 'tap to begin' : 'press any key')
    this.el.append(this.head, this.go)
    const B = (html, on, o) => button(html, on, o),
      D = (t, s) => `<b>${t}</b><small>${s}</small>`,
      u = ui
    this.desk = el('nav', 'desk')
    this.desk.setAttribute('aria-label', 'Desk')
    this.first = B(D('race', 'three laps, five pencils'), () => u.pick('race'), { cls: 'tab big', tint: 'var(--t1)', sides: 'tbl' })
    this.desk.append(
      this.first,
      B(D('drift', 'two minutes, no straight lines'), () => u.pick('drift'), { cls: 'tab big', tint: 'var(--t2)', sides: 'tbl' }),
      B(D('free sketch', 'no clock. colour the lot'), () => u.pick('free'), { cls: 'tab big', tint: 'var(--t3)', sides: 'tbl' }),
      B(D('trace', 'you, against your best lap'), () => u.pick('trace'), { cls: 'tab big', tint: 'var(--t4)', sides: 'tbl' })
    )
    const small = el('div', 'two')
    small.append(
      B(D('garage', ''), () => u.garage(), { cls: 'tab', sides: 'trbl' }),
      B(D('settings', ''), () => u.settings(), { cls: 'tab', sides: 'tbl' })
    )
    this.desk.append(small)
    this.el.append(this.desk)
    this.pin = pinup(ui)
    this.desk.prepend(this.pin)
    this.el.addEventListener('click', () => this.wake())
  }
  /** crop each drawing of the name to its ink */
  fit() {
    for (const s of this.head.querySelectorAll('.wordmark')) {
      const g = s.querySelector('.lines')
      if (!s.getClientRects().length) continue
      const b = g.getBBox(),
        n = s.querySelectorAll('.body').length
      if (b.width > 10) s.setAttribute('viewBox', `${(b.x - 4).toFixed(0)} -82 ${(b.width + 12).toFixed(0)} ${n * 88 + 8}`)
    }
    this.pin.classList.remove('noroom')
    if (this.root_tall() && !this.pin.hidden) {
      const a = this.head.querySelector('.scale').getBoundingClientRect(),
        b = this.pin.getBoundingClientRect()
      this.pin.classList.toggle('noroom', b.height > 0 && b.top < a.bottom - 4)
    }
  }
  root_tall() {
    return this.ui.root.classList.contains('tall')
  }
  /** first the name alone, then the desk */
  open({ asleep = false } = {}) {
    this.pin.draw()
    this.fit()
    document.fonts?.ready.then(() => this.fit())
    this.asleep = asleep
    this.el.classList.toggle('asleep', asleep)
    this.el.classList.toggle('drawn', false)
    void this.el.offsetWidth
    this.el.classList.add('drawn')
    return asleep ? null : this.first
  }
  wake() {
    if (!this.asleep) return false
    this.asleep = false
    this.el.classList.remove('asleep')
    this.ui.sound('page')
    this.ui.nav.use(this.el, this.first)
    return true
  }
  back() {
    if (!this.asleep) {
      this.asleep = true
      this.el.classList.add('asleep')
    }
  }
}
