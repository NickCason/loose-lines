// The end of a run: the page (drawing.js), reviewed and stamped, what the critic says about it, and four words: watch, keep, again, out. And one invitation (postcard.js).
import './finish.css'
import { feel } from '../core/feel.js'
import { hang } from '../maps/gallery/wall.js'
import { GRADES } from '../race/rivals.js'
import { STAMPS } from '../race/score.js'
import { cutting } from './cutting.js'
import { parting } from './draw.js'
import {
  dated,
  doorPicture,
  drawDoor,
  drawSheet,
  drawStamp,
  drawStar,
  flatten,
  H,
  lineColour,
  PIC,
  PLACE,
  STAMP_AT,
  STAR_AT,
  W
} from './drawing.js'
import { button, clock, dress, el, hatch, num, width } from './ink.js'
import { duel } from './line.js'
import * as pair from './pair.js'
import { invite } from './postcard.js'

export class Poster {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen poster veil')
    this.page = el('div', 'page')
    this.sheet = el('canvas', 'sheet-of')
    this.st = el('canvas', 'st')
    this.sheet.setAttribute('role', 'img')
    this.page.append(this.sheet, this.st)
    dress(
      this.page,
      (w, h, r) => `<path class="shade" d="${hatch(12, h, w, 12, r, { gap: 5 })}${hatch(w, 12, 12, h - 12, r, { gap: 5 })}"/>`
    )
    this.page.addEventListener('click', () => this.keep())
    this.side = el('div', 'side')
    this.el.append(this.page, this.side)
  }
  open({ result: r, S, again: back }) {
    const u = this.ui,
      g = u.game
    if (back && this.r === r) return this.stand
    this.r = r
    this.S = S
    this.map = S.map
    const kid = !!S.map.stamps,
      at = (this.at = kid ? STAR_AT : STAMP_AT),
      th = S.map.theme || {}
    this.st.style.left = (at.x / W) * 100 + '%'
    this.st.style.top = (at.y / H) * 100 + '%'
    const by = r.mode === 'race' && r.place === 1 ? 'everyone else' : GRADES[(r.page || 0) % 5].name
    this.data = {
      r,
      map: S.map,
      name: r.two ? pair.signed(r) : g.set.name,
      date: dated(),
      page: r.page || g.set.pages,
      path: (r.two ? S.seats[pair.longest(r)] : S).path.slice(),
      by,
      pic: kid ? doorPicture(S, lineColour(g.paint, th)) : S.picture(PIC.w, PIC.h, { line: lineColour(g.paint, th) })
    }
    this.draw = kid ? drawDoor : drawSheet
    this.draw(this.sheet, this.data)
    ;(kid ? drawStar : drawStamp)(this.st, this.data)
    this.review = null
    this.sent = S.map.drawn ? parting(S, r) : null // a track that somebody drew: what there is to send
    this._side(r, S)
    this.sheet.setAttribute(
      'aria-label',
      `Your drawing of ${S.map.name}. ${(S.map.stamps || STAMPS.map((q) => q.text))[r.stamp]}. ${this.verdict(r)}`
    )
    this._arrive(at)
    return this.stand
  }
  /** What stands beside the page. */
  _side(r, S) {
    const u = this.ui,
      s = this.side,
      race = duel(S, r), // against somebody whose lap came in a link
      [word, line] = r.two ? pair.verdict(r) : race ? [race.head, race.line] : [],
      say = word || (r.mode === 'race' ? PLACE[r.place] : r.mode === 'trace' ? r.best && clock(r.best, 2) : num(r.score)),
      four = el('div', 'four'),
      B = (t, f, o = {}, into = four) => {
        const b = button(`<b>${t}</b>`, f, o)
        into.append(b)
        return b
      }
    s.textContent = ''
    s.classList.toggle('told', !!line) // the big word is the beginning of a sentence: on a phone they stay together
    const head = el('h2')
    head.textContent = say || 'done' // as text: it may be a name
    head.style.setProperty('--em', Math.max(...head.textContent.split(' ').map((w) => width(w.toUpperCase()))).toFixed(2))
    s.append(head)
    if (line) s.append(el('p', 'verdict', line))
    else this._review(r, S)
    if (u.watchable) this.watch = B('The good bits', () => u.show('bits', {}, true), { cls: 'main', tint: 'var(--t2)' }, s)
    s.append(four)
    B('Keep', () => this.keep(), { cls: 'small' })
    this.stand = B(
      'Again',
      () => {
        u.sound('select')
        u.again()
      },
      { cls: 'small' }
    )
    B(
      'Out',
      () => {
        u.sound('back')
        this.map.drawn && !u.game.via ? u.table() : u.desk()
      },
      { cls: 'small', label: 'Out: back to where you came from' }
    )
    let card = null
    try {
      card = invite(u, S, r)
    } catch (e) {
      console.warn('no postcard today:', e.message) // the page comes first, whatever is wrong with it
    }
    s.classList.toggle('bare', !card)
    if (card) s.append(card)
  }
  /** The critic's cutting comes when it has been written; until then its place is kept. */
  _review(r, S) {
    const place = el('div', 'cutting')
    this.side.append(place)
    import('../race/critic.js')
      .then(({ critic }) => {
        this.review = critic(r, S)
        cutting(place, this.review, { page: r.page, hers: !!S.map.stamps })
      })
      .catch((e) => {
        console.warn('no review today:', e.message)
        place.replaceWith(el('p', 'verdict', this.verdict(r)))
      })
  }
  /** The page is laid on the desk, and stamped. */
  _arrive(at) {
    const u = this.ui,
      calm = u.still
    this.page.animate([{ transform: 'translateY(70vh) rotate(7deg)' }, { transform: 'translateY(0) rotate(-1.2deg)' }], {
      duration: calm ? 1 : 620,
      easing: 'cubic-bezier(.2,.85,.3,1)',
      fill: 'both'
    })
    u.sound('page')
    const T = `translate(-50%,-50%) rotate(${at.rot}deg)`
    this.st.animate(
      [
        { transform: `${T} scale(2.7)`, opacity: 0, offset: 0 },
        { transform: `${T} scale(2.5)`, opacity: 0.4, offset: 0.35, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: `${T} scale(.97)`, opacity: 1, offset: 0.72 },
        { transform: `${T}`, opacity: 1, offset: 1 }
      ],
      { duration: calm ? 1 : 380, delay: 1050, fill: 'both' }
    )
    clearTimeout(this.th)
    this.th = setTimeout(() => {
      if (u.now !== this) return
      u.sound('stamp')
      this.hang()
      feel('stamp')
      if (!calm)
        this.el.animate(
          [{ transform: 'none' }, { transform: 'translate(3px,7px)' }, { transform: 'translate(-2px,-3px)' }, { transform: 'none' }],
          { duration: 170 }
        )
    }, 1310)
  }
  /** One line about it, for whoever has no critic: two people, a track of one's own, and the screen reader. */
  verdict(r) {
    if (this.map?.stamps) return ['It is going on the fridge.', 'Mind the magnets.', 'She says you can have it.'][(r.page || 0) % 3]
    if (r.fresh) return 'That is your line. Now there is something to trace.'
    const L = {
      trace: [
        ['You have drawn a better line.'],
        ['A hair off your own line.'],
        ['The you of before was quicker.'],
        ['Not your line today.']
      ],
      race: [
        ['Under the line, and over it.', 'Nobody drew it faster.'],
        ['A strong hand. One or two corners to discuss.'],
        ['The reviewer has questions.'],
        ['The pencils send their regards.']
      ],
      drift: [
        ['Not one straight line in it.'],
        ['Confident curves.'],
        ['Too many straight lines.'],
        ['Very neat. That was not the brief.']
      ],
      free: [['There is no paper left.'], ['Nearly all of it is colour.'], ['Plenty of white left.'], ['Plenty of white left.']]
    }[r.mode]?.[r.stamp] || ['']
    return L[r.page % L.length] || L[0]
  }
  /** Three things can be taken along: see keeping.js. */
  keep() {
    this.ui.sound('page')
    this.ui.show('keeping', { poster: this }, true)
  }
  /** Whoever signs it later signs the page as well. names: one, or two of them. */
  sign(names) {
    if (this.r.two) {
      names.forEach((name, k) => (this.r.two[k].name = name || this.S.own[k].paint.name))
      this.data.name = pair.signed(this.r)
    } else this.data.name = names[0]
    this.draw(this.sheet, this.data)
  }
  /** The whole drawing with its stamp on it. */
  get finished() {
    return flatten(this.sheet, this.st, this.at)
  }
  /** A small copy for your own wall in the museum. */
  hang(kept) {
    const { map, data, r } = this
    hang(this.finished, { page: data.page, id: map.id, mode: r.mode, stamp: r.stamp, kept })
  }
  close() {
    clearTimeout(this.th)
  }
  back() {
    return true
  }
}
