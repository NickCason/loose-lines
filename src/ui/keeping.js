// What can be taken along from a drive: the drawing, the film, and the line itself, as a link that somebody else can race against.
import { button, dress, DRAW, el, line, rnd } from './ink.js'
import { hand, keep } from './keep.js'
import { send, sendable } from './line.js'
import { roadline } from './roadline.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  phone = matchMedia('(pointer: coarse)'),
  FRAMES = 7

/** A strip of film: holes along both edges, and room for so many pictures. */
const strip = (n) => {
  const w = 100 * n
  let holes = ''
  for (let x = 8; x < w; x += 20) for (const y of [5, 121]) holes += `M${x} ${y}h9v8h-9Z`
  return `<svg ${NS} class="holes" viewBox="0 0 ${w} 134" preserveAspectRatio="none"><path class="celluloid" d="M0 0H${w}V134H0Z"/><path class="hole" d="${holes}"/></svg>`
}

export class Keeping {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen keeping veil')
    this.slip = el('div', 'slip-of')
    dress(this.slip, DRAW.note({ shade: 9 }), { seed: 52 })
    this.in = el('div', 'inner')
    this.slip.append(this.in)
    this.el.append(this.slip)
  }
  /** film: straight to the film. */
  open({ film = false } = {}) {
    this.poster = this.ui.screens.poster
    this.ready = null
    if (film) {
      this.film()
      return this.first
    }
    return this.offer()
  }
  /** Three pictures, and the name that goes under the drawing. */
  offer() {
    const P = this.poster,
      { S, r } = P,
      I = this.in,
      row = el('div', 'things')
    this.at = 'offer'
    I.textContent = ''
    I.append(el('h2', '', 'Take it along'), this._names(P), row)
    const thing = (pic, words, go) => {
      const b = button(`<span class="view"></span><span class="written">${words}</span>`, () => go(b), { kind: 'bare', cls: 'thing' })
      b.querySelector('.view').append(...[pic].flat())
      row.append(b)
      return b
    }
    const small = el('canvas')
    small.width = 320
    small.height = 400
    small.getContext('2d').drawImage(P.finished, 0, 0, 320, 400)
    this.first = thing(small, 'the drawing', (b) => this.drawing(b))
    if (this.ui.game.canFilm) {
      const f = el('span', 'reel1', strip(2))
      f.append(...this._stills(S))
      thing(f, 'the film', () => this.film())
    }
    const link = P.sent
      ? { words: P.sent.day ? 'the day, in squares' : 'the road, as a link', send: P.sent.send, pic: P.sent.squares }
      : r.mode === 'trace' && sendable(S) && { words: 'your line, as a link', send: () => send(this.ui, S) }
    if (link) {
      const e = el(link.pic ? 'pre' : 'span', link.pic ? 'squares' : 'mine')
      if (link.pic) e.textContent = link.pic
      else e.innerHTML = roadline(S.road, 220, 180)
      thing(e, link.words, async (b) => {
        this.ui.sound('tick')
        const said = await link.send()
        if (said) this._say(b, 'copied')
      })
    }
    I.append((this.out = button('<b>That will do</b>', () => this.ui.back(), { kind: 'bare', cls: 'row' })))
    return this.first
  }
  /** Two frames of what the game shows right now, one closer than the other. */
  _stills(S) {
    const from = this.ui.game.canvas
    S.draw(0) // the canvas forgets its picture as soon as the browser has shown it
    return [1, 1.7].map((close) => {
      const c = el('canvas'),
        k = Math.min(from.width / 9, from.height / 8) / close
      c.width = 180
      c.height = 160
      c.getContext('2d').drawImage(from, (from.width - k * 9) / 2, (from.height - k * 8) * 0.62, k * 9, k * 8, 0, 0, 180, 160)
      return c
    })
  }
  _say(b, text) {
    const w = b.querySelector('.written'),
      was = w.textContent
    w.textContent = text
    clearTimeout(this.hush)
    this.hush = setTimeout(() => (w.textContent = was), 1900)
  }
  /** Who drew it: one name, or two. They stay on this device. */
  _names(P) {
    const g = this.ui.game,
      two = !!P.r.two,
      lab = el('label', 'by', '<span>drawn by</span>'),
      keys = two ? ['name', 'other'] : ['name'],
      inputs = keys.map((key, k) => {
        const e = el('input')
        Object.assign(e, {
          type: 'text',
          maxLength: 22,
          value: g.set[key] || '',
          placeholder: k ? 'and you' : 'your name',
          autocapitalize: 'words',
          spellcheck: false
        })
        e.setAttribute('autocomplete', 'off')
        e.setAttribute('enterkeyhint', 'done')
        e.oninput = () => {
          clearTimeout(this.later)
          this.later = setTimeout(() => {
            const names = inputs.map((i) => i.value.trim())
            P.sign(names)
            g.save(Object.fromEntries(keys.map((q, i) => [q, names[i]])))
            this.in.querySelector('.thing canvas')?.getContext('2d').drawImage(P.finished, 0, 0, 320, 400)
          }, 250)
        }
        e.onkeydown = (v) => v.key === 'Enter' && e.blur()
        return e
      })
    lab.append(...inputs)
    return lab
  }
  async drawing(b) {
    const P = this.poster
    P.hang(true)
    this.ui.sound('draw')
    if (await keep(P.finished, `${P.map.name}-rev-${P.data.page}`)) this._say(b, 'kept')
  }

  // ---- the film
  /** It is drawn again, picture by picture, and one can watch the strip fill. */
  async film() {
    const g = this.ui.game,
      I = this.in,
      s = el('div', 'strip2', strip(FRAMES)),
      cells = Array.from({ length: FRAMES }, () => {
        const c = el('canvas')
        c.width = 180
        c.height = 200
        s.append(c)
        return c
      })
    this.at = 'film'
    this.cells = cells
    I.textContent = ''
    this.count = el('p', 'count', 'looking through it again')
    this.first = button('<b>Never mind</b>', () => this.ui.back(), { kind: 'bare', cls: 'row' })
    I.append(el('h2', '', 'Drawing the good bits'), s, this.count, this.first)
    this.ui.nav.use(this.el, this.first)
    this.ui.sound('sharpen')
    const job = (this.job = {}),
      file = await g.reel({ said: this.poster.review }).catch((e) => {
        console.error(e)
        return null
      })
    if (this.job !== job || this.ui.now !== this) return
    this.job = null
    if (!file) {
      I.querySelector('h2').textContent = 'No film today'
      this.count.textContent = 'this browser would not write one'
      return this.ui.sound('deny')
    }
    this.ui.sound('star')
    const ext = /quicktime/.test(file.type) ? 'mov' : /mp4/.test(file.type) ? 'mp4' : 'webm',
      give = async () => {
        if (!(await hand(file, this.poster.map.name + '-the-good-bits', ext))) return
        I.querySelector('h2').textContent = 'Kept'
      }
    I.querySelector('h2').textContent = 'There it is'
    this.count.textContent = `${(file.size / 1e6).toFixed(1)} MB`
    this.first.querySelector('b').textContent = 'Back'
    if (!phone.matches || !navigator.canShare) return give()
    // a phone opens its share sheet only for a fresh tap
    const b = button('<b>Share it</b>', give, { cls: 'main', tint: 'var(--t2)' })
    this.first.before(b)
    this.ui.nav.use(this.el, b)
  }
  /** What the film says about itself while it is made. */
  told(d) {
    if (this.at !== 'film' || !this.job) return
    if (d.what === 'sound') this.count.textContent = 'listening'
    if (!d.picture) return
    const i = Math.min(FRAMES - 1, Math.floor((d.second / d.seconds) * FRAMES)),
      c = this.cells[i],
      x = c.getContext('2d'),
      p = d.picture,
      k = Math.max(c.width / p.width, c.height / p.height)
    x.drawImage(p, (c.width - p.width * k) / 2, (c.height - p.height * k) / 2, p.width * k, p.height * k)
    this.count.textContent = `${Math.ceil(d.second)} of ${Math.round(d.seconds)} seconds`
  }
  back() {
    if (!this.job) return false
    this.job = null
    this.ui.game.reel(false)
    this.offer()
    this.ui.nav.use(this.el, this.first)
    return true
  }
  close() {
    clearTimeout(this.hush)
    if (this.job) this.ui.game.reel(false)
    this.job = null
  }
}
