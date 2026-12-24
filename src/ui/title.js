// The name, drawn across the picture.
import { work } from '../ink/rehearsal.js'
import { curve, el, hatch, rnd, stamp } from './ink.js'
import { NAME } from './name.js'
import { lineSoFar, underway } from './underway.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"'
/**
 * Big lettering, drawn the way the world is drawn: white paper letters, a wash that strays from the line, ruled shadow, and the outline gone over three times.
 * The three passes are the three drawings of the marker font, so any name works and it can boil.
 * It is hidden from screen readers, which would say it once for every pass: whatever it stands in has to have a label.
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
  return `<svg ${NS} class="wordmark" aria-hidden="true" viewBox="-8 -84 ${W} ${H + 26}"><defs><clipPath id="${id}">${T('mA', 5.5, 6.5)}</clipPath></defs><g>${T('halo mA')}${T('halo mA', 5.5, 6.5)}</g><path class="hatch" clip-path="url(#${id})" d="${hatch(-10, -90, W + 20, H + 40, r, { gap: 3.1, slope: 1.1, wob: 0.5 })}"/>${T('body mA')}<g class="washes">${colour}</g><g class="lines">${T('ln mA l0')}${T('ln mB l1', 0.5, -0.4)}${T('ln mC l2', -0.4, 0.5)}</g></svg>`
}
/** Crop each drawing of the name in e to its ink. */
export function crop(e) {
  for (const s of e.querySelectorAll('.wordmark')) {
    if (!s.getClientRects().length) continue
    const b = s.querySelector('.lines').getBBox(),
      n = s.querySelectorAll('.body').length
    if (b.width > 10) s.setAttribute('viewBox', `${(b.x - 4).toFixed(0)} -82 ${(b.width + 12).toFixed(0)} ${n * 88 + 8}`)
  }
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
/** The name over the museum, until somebody touches something. */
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
    this.el.addEventListener('click', () => this.wake())
  }
  fit() {
    crop(this.head)
  }
  open() {
    work.begin() // from now on the driver is busy with the museum
    this.fit()
    document.fonts?.ready.then(() => this.fit())
    this.gone = false
    this.el.classList.remove('off', 'drawn')
    void this.el.offsetWidth
    this.el.classList.add('drawn')
    return null
  }
  /** Any key, any finger: the name goes, and the reader is led to the car. If the museum is not there yet, the name stays, and a line at the bottom says how far it is. */
  wake() {
    if (this.gone) return true
    this.gone = true
    const { coming } = this.ui,
      off = () => this.el.classList.add('off')
    if (coming) {
      this.go.innerHTML = lineSoFar(this.ui.game.paint)
      const end = underway(this.go, { usual: 12, fresh: false })
      coming.finally(() => {
        end()
        off()
      })
    } else off()
    this.ui.enter()
    return true
  }
}
