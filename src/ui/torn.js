// When there is no paper to draw on: it tore (the graphics card has given up), there was none from the beginning, or the page that was asked for has not come. Nobody did anything wrong, so this takes a picture, two lines and a button.
import './underway.css'
import { button, el, hatch, line, loop, rnd } from './ink.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  picture = (inner) => `<svg ${NS} class="two-pieces" viewBox="0 0 250 132" aria-hidden="true">${inner}</svg>`
/** A sheet in two pieces, with half a road on each. */
function pieces() {
  const r = rnd(23),
    tear = Array.from({ length: 13 }, (_, i) => [96 + (r() - 0.5) * 13 + i * 2.2, 8 + i * 9]),
    along = (dx) => tear.map(([x, y]) => `${(x + dx).toFixed(1)} ${y}`)
  return picture(
    `<g transform="rotate(-4 60 66)"><path class="sheet" d="M10 8L${along(0).join('L')}L10 116Z"/><path class="road" d="M24 88Q30 34 58 40T84 70T108 62"/></g><g transform="translate(18 4) rotate(5 190 66)"><path class="sheet" d="M226 8L${along(4).join('L')}L226 116Z"/><path class="road" d="M116 56Q134 38 150 62T186 84T206 40"/><path class="flagline" d="${line(206, 40, 206, 22, r)}${hatch(207, 22, 13, 8, r, { gap: 3 })}"/></g>`
  )
}
/** An envelope that has been opened, and all that was in it is a moth. */
function envelope() {
  const r = rnd(31)
  return picture(
    `<g transform="rotate(-3 110 80)"><path class="lining" d="M34 58L110 14L186 58L110 104Z"/><path class="shade" d="${hatch(62, 44, 96, 34, r, { gap: 6 })}"/><path class="sheet" d="M34 58L110 104L186 58V126H34Z"/><path class="pen" d="${line(34, 126, 96, 95, r)}${line(186, 126, 124, 95, r)}${line(34, 58, 110, 14, r, { over: 3 })}${line(186, 58, 110, 14, r, { over: 3 })}"/></g><path class="flight" d="M122 60C132 34 150 58 160 42S176 22 196 34"/><g transform="translate(210 32) rotate(24)"><path class="sheet" d="M0 0C-4-17-21-15-18-3C-17 3-7 4 0 1C7 4 17 3 18-3C21-15 4-17 0 0Z"/><path class="pen" d="M0-4V9M-1-4Q-3-10-7-11M1-4Q3-10 7-11${loop(-10, -5, 2, 2, r, { turns: 1 })}${loop(10, -5, 2, 2, r, { turns: 1 })}"/></g>`
  )
}
/** Has something not come, or is something wrong with it? Every browser says that in words of its own. */
export const away = (e) => !navigator.onLine || /fetch|import|load|network/i.test(e?.message)
/** What is said about it: [what, why]. */
export const sorry = (e) =>
  away(e)
    ? ['This page did not arrive', 'It has to come over the internet once. After that it stays.']
    : ['This page did not work out', 'That was us, not you. Another one will do.']
/** Does the place we come from answer? */
export const reachable = () =>
  Promise.race([
    fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then(
      (r) => r.ok,
      () => false
    ),
    new Promise((ok) => setTimeout(ok, 4000, false))
  ])

export class Torn {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen torn')
    const slip = el('div', 'inner')
    slip.setAttribute('role', 'alert')
    this.pic = el('div')
    this.what = el('h2')
    this.why = el('p')
    this.go = button(
      '<b></b>',
      () => {
        if (!this.again) return location.reload()
        ui.sound('tick')
        this.pic.animate(
          [0, -4, 3, -2, 0].map((a) => ({ transform: `rotate(${a}deg)` })),
          { duration: 420 }
        )
        this.again()
      },
      { cls: 'main', tint: 'var(--t2)' }
    )
    this.no = button('<b>Not now</b>', () => ui.back(), { kind: 'bare', cls: 'row' })
    slip.append(this.pic, this.what, this.why, this.go, this.no)
    this.el.append(slip)
  }
  /** never: it did not tear, there was no paper to begin with: the browser gives us nothing to draw on. lost, again: a page has not come, why, and how to ask for it once more. */
  open({ never = false, lost = null, again = null } = {}) {
    this.again = again
    const [what, why, go] = again
      ? [...sorry(lost), 'Try again']
      : never
        ? [
            'No paper here',
            'This browser gives us nothing to draw on. It may help to close other windows, or to try another browser.',
            'Try again'
          ]
        : ['The paper tore', 'That happens. Everything you have kept is still there.', 'Take a new sheet']
    this.pic.innerHTML = again ? envelope() : pieces()
    this.what.textContent = what
    this.why.textContent = why
    this.go.querySelector('b').textContent = go
    this.no.style.display = again ? '' : 'none'
    this.ui.sound('deny')
    return this.go
  }
  back() {
    return !this.again // from paper that is gone there is no way back
  }
}
