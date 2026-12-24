// The good bits: a film of the drive that has cut itself (src/race/reel.js), and a few small words over it. They stand on the left: the film signs itself on the right.
import { button, el } from './ink.js'

export class Bits {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen bits')
    this.words = el('div', 'words')
    const word = (text, go) => {
      const b = button(`<b class="on">${text}</b>`, go, { kind: 'bare' })
      this.words.append(b)
      return b
    }
    this.once = word('Again', () => this.again())
    word('Keep', () => this.keep())
    word('Look for yourself', () => this.book())
    word('Back', () => ui.back())
    this.line = el('i', 'gone-by')
    this.el.append(this.line, this.words)
    // Words that have faded cannot be pressed: the first tap only brings them back, and that with the click. A click looks for its button when the finger is lifted, and would find one that has come back under it
    this.el.addEventListener('pointermove', (e) => e.pointerType !== 'touch' && this.stir())
    this.el.addEventListener('pointerdown', () => this.gone || this.stir())
    this.el.addEventListener('click', () => this.stir())
  }
  get gone() {
    return this.words.classList.contains('away')
  }
  open() {
    this.film = null
    this.line.style.transform = 'scaleX(0)'
    this.stir()
    this.show()
    return this.once
  }
  async show() {
    const g = this.ui.game,
      n = (this.asked = (this.asked || 0) + 1),
      mine = () => n === this.asked && this.ui.now === this // or somebody was quicker: gone, or gone and back again
    await g.cut()
    if (!mine()) return
    const film = g.canFilm ? await g.goodBits().catch(() => null) : null
    if (!mine()) return film?.stop()
    if (!film) return this.book() // too short to be cut; but one can still look at it
    this.film = film
  }
  again() {
    this.film?.again()
    this.stir()
  }
  /** From the first picture on: the flip-book, with all six cameras. */
  book() {
    this.ui.back()
    this.ui.watch()
  }
  keep() {
    this.ui.swap('keeping', { film: true })
  }
  /** Somebody is there: the words come back, and leave the picture alone after a while. */
  stir(s = 2600) {
    this.words.classList.remove('away')
    clearTimeout(this.rest)
    if (s) this.rest = setTimeout(() => this.words.classList.add('away'), s)
  }
  /** What the film says about itself. */
  told(d) {
    if (d.playing) this.line.style.transform = `scaleX(${Math.min(1, d.second / d.seconds).toFixed(3)})`
    if (d.over) this.stir(0)
    if (d.error) this.book()
  }
  /** The same for keys and pads: the first press only brings the words back. */
  wake() {
    const was = this.gone
    this.stir()
    return was
  }
  close() {
    clearTimeout(this.rest)
    this.film?.stop()
    this.film = null
  }
}
