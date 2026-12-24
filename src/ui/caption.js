// The narrator's yellow box (src/race/narrator.js): under the tape on the left, where neither thumb nor number ever is. It brings its own few lines of style, because only one sheet has a narrator.
import { el } from './ink.js'
const LOOK = `
.narration { position: absolute; z-index: 1; left: calc(var(--l) + 1em); top: calc(var(--t) + 5em); max-width: min(17.5em, calc(35 * var(--vw))); padding: .34em .62em .28em; background: #ffe034 radial-gradient(circle, #ffb51f 27%, transparent 31%) 0 0/.36em .36em; border: .17em solid #1a1720; box-shadow: .2em .22em 0 #1a1720; color: #1a1720; font-size: 1.16em; line-height: 1.13; text-align: left; text-transform: uppercase; text-wrap: balance; visibility: hidden; will-change: transform, opacity }
.narration span { background: #ffe034; box-decoration-break: clone; -webkit-box-decoration-break: clone; padding: .06em .12em }
.thumbed .narration { top: calc(var(--t) + 6.5em) }
.tall .narration { left: 0; right: 0; margin: 0 auto; width: max-content; max-width: calc(82 * var(--vw) - var(--l) - var(--r)); top: calc(var(--t) + 12.4em); text-align: center }
@media (max-height: 520px) and (orientation: landscape) { .narration { font-size: 1.08em } }
`
export class Caption {
  constructor(ui) {
    this.ui = ui
    document.head.append(el('style', '', LOOK))
    this.el = el('div', 'narration', '<span></span>')
    ui.hud.el.append(this.el)
  }
  /** Put a line up, for as long as it takes to read it with one eye on the road. */
  say({ text }) {
    const e = this.el,
      calm = this.ui.still,
      T = (x, r, k) => `translateX(${x}) rotate(${r}deg) scale(${k})`,
      ms = Math.min(4600, 1700 + text.length * 48),
      tilt = (text.length % 3) * 0.7 - 1.6
    this.ui.game?.audio?.hit('type')
    e.firstChild.textContent = text
    e.style.visibility = 'visible'
    e.getAnimations().forEach((a) => a.cancel())
    e.animate(
      [
        { transform: calm ? T('0', tilt, 1) : T('-1.4em', tilt - 7, 0.72), opacity: 0 },
        { transform: T('0', tilt + (calm ? 0 : 1), calm ? 1 : 1.05), opacity: 1, offset: 110 / ms },
        { transform: T('0', tilt, 1), opacity: 1, offset: 200 / ms },
        { transform: T('0', tilt, 1), opacity: 1, offset: 1 - 220 / ms, easing: 'ease-in' },
        { transform: T('-.8em', tilt - 2, 0.96), opacity: 0 }
      ],
      { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)' }
    ).onfinish = () => this.clear()
  }
  clear() {
    this.el.style.visibility = 'hidden'
  }
}
