// "Here is my lap. Beat it.": what somebody sees who opens a link with a line in it, and the button that sends one back. How a lap gets into a link, and what is believed of one that comes out of it, is in src/race/post.js.
import './line.css'
import { Road } from '../core/road.js'
import { buildSheet, loadMap } from '../maps/index.js'
import { crayons } from '../race/crayons.js'
import { kept } from '../race/ghost.js'
import { card, lap, read, sixths, write } from '../race/post.js'
import { pass } from './draw.js'
import { button, clock, curve, dress, DRAW, el, hex } from './ink.js'
import { roadline } from './roadline.js'

/** The address of a lap. All of it is after the #, so no server ever hears of it. */
export const address = (text) => location.origin + location.pathname + '#line=' + text
/** Whose line it is. */
const whose = (who) => (who ? who + "'s line" : 'a line for you')

/** The slip with the line on it. open({ line }): what stood in the address. */
export class Line {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen line veil')
    this.pic = el('div', 'pic')
    dress(this.pic, DRAW.tracing, { seed: 21 })
    this.box = el('div', 'box')
    this.pic.append(this.box)
    this.side = el('div', 'side')
    this.title = el('h2')
    this.where = el('p', 'where')
    this.time = el('b', 'time')
    this.car = el('p', 'car')
    this.mine = el('p', 'mine')
    this.go = button('<b>Beat it</b>', () => this.race(), { cls: 'main', tint: 'var(--t1)' })
    this.no = button('<b>Not now</b>', () => this.leave(), { cls: 'small' })
    this.side.append(this.title, this.where, this.time, this.car, this.mine, this.go, this.no)
    this.el.append(this.pic, this.side)
  }
  open({ line }) {
    if (this.text === line && this.card) return this.go
    this.text = line
    this.card = null
    this.data = null
    this.el.classList.remove('ready', 'spoilt')
    this.box.textContent = ''
    this.no.querySelector('b').textContent = 'Not now'
    this.say('', '')
    this.show(line).catch((e) => {
      console.warn('this line can not be read:', e.message)
      if (this.text !== line) return
      if (!e.lost) return this.spoilt()
      // there is nothing wrong with the line: the sheet it was drawn on has not come
      this.text = null
      const u = this.ui,
        under = u.stack.length > 0
      if (u.now === this) u.missed(e, { at: '#line=' + line }, under ? async () => u.back() : undefined, under)
    })
    return this.no
  }
  /** All of it goes in as text, never as markup: it is somebody else's. */
  say(title, where, time = '', car = '', mine = '') {
    this.title.textContent = title
    this.where.textContent = where
    this.time.textContent = time
    this.car.textContent = car
    this.mine.textContent = mine
  }
  async show(line) {
    const c = read(line)
    if (!c) throw new Error('nothing that we have written')
    const map = await loadMap(c.id, c.mood || null).catch((e) => {
      throw Object.assign(e, { lost: true })
    })
    if (this.text !== line) return
    if (c.mood && map.mood?.id !== c.mood) throw new Error('no such weather there')
    const road = new Road(map.road),
      start = map.start ?? 20
    if (!sixths(c, road, start)) throw new Error('it does not go round this road')
    road.startI = start / road.ds
    this.card = c
    const best = kept(c.id, c.mood),
      own = Math.min(best.first?.t || Infinity, best.flying?.t || Infinity),
      paint = c.paint && (c.paint.id === 'graphite' ? 'in plain pencil' : 'in ' + c.paint.name)
    this.say(
      whose(c.who),
      map.name + (map.mood ? ', ' + map.mood.name : ''),
      clock(c.t, 2),
      [c.car.name || 'pencil ' + c.car.grade, paint].filter(Boolean).join(', '),
      own < Infinity ? 'yours: ' + clock(own, 2) : ''
    )
    this.draw(c, road, map)
    this.el.classList.add('ready')
    this.ui.sound('draw')
    if (this.ui.now === this) this.ui.nav.use(this.el, this.go)
    // while they read, the sheet is being built
    this.later = setTimeout(() => {
      if (this.text !== line || this.ui.now !== this) return
      this.data = buildSheet(c.id, c.mood || undefined)
      this.data.catch(() => (this.data = null))
    }, 700)
  }
  /** The road in pencil, and over it the line in the crayon of their car, from the start round to the start. */
  draw(c, road) {
    const wide = innerWidth > innerHeight,
      w = wide ? 560 : 360,
      h = wide ? 380 : 330,
      [x0, z0, x1, z1] = road.box,
      // as in roadline()
      turn = x1 - x0 > z1 - z0 !== w > h,
      W = turn ? z1 - z0 : x1 - x0,
      H = turn ? x1 - x0 : z1 - z0,
      k = Math.min((w - 24) / W, (h - 24) / H),
      ox = (w - W * k) / 2,
      oy = (h - H * k) / 2,
      P = c.x.map((x, i) => (turn ? [ox + (z1 - c.z[i]) * k, oy + (x1 - x) * k] : [ox + (x1 - x) * k, oy + (z1 - c.z[i]) * k])),
      colour = c.paint ? hex(crayons([c.paint], { paper: 0xfbf7ec })[0]) : 'var(--ink)'
    this.box.innerHTML = roadline(road, w, h)
    const s = this.box.firstChild,
      p = document.createElementNS(s.namespaceURI, 'path')
    p.setAttribute('class', 'theirs')
    p.setAttribute('pathLength', 1)
    p.setAttribute('d', curve(P))
    p.style.stroke = colour
    s.append(p)
  }
  spoilt() {
    this.el.classList.add('spoilt')
    this.say('smudged', 'This line did not survive the journey. Ask for it again.')
    this.no.querySelector('b').textContent = 'All right'
    this.ui.sound('deny')
    if (this.ui.now === this) this.ui.nav.use(this.el, this.no)
  }
  async race() {
    const c = this.card,
      u = this.ui
    if (!c) return
    await u.start(c.id, 'trace', {
      mood: c.mood || null,
      data: this.data || undefined,
      guest: (S) => lap(c, S),
      laps: c.flying ? undefined : 1 // a lap from standing is raced from standing
    })
    this.data = null // it belongs to the race now
  }
  leave() {
    this.ui.back()
  }
  back() {
    this.plain()
    if (this.ui.stack.length) return false // to where they were
    this.ui.sound('back')
    this.ui.desk()
    return true
  }
  /** Take the line out of the address again: whoever loads the page anew gets the front door. While it is being raced it stays there. */
  plain() {
    if (location.hash.startsWith('#line=')) history.replaceState(history.state, '', location.pathname + location.search)
  }
  close() {
    clearTimeout(this.later)
  }
}

// ---- after five laps, on the poster
/** r: the result of a run against a guest. How it went, in one line; or null if nobody was there. */
export function duel(S, r) {
  const g = S.ghost?.guest
  if (!g || !r.best) return null
  const d = r.best - g.t,
    who = g.who || 'the other line'
  return {
    won: d < 0,
    head: (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2),
    line: d < 0 ? `Quicker than ${who}. Send your line back.` : `${g.who || 'The other line'} is still ahead.`
  }
}
/** Is there a lap of this sheet to be sent? (In a race nobody traces, so there is none.) */
export const sendable = (S) => !!(S.ghost?.first || S.ghost?.flying)
/** Sends the best lap that is kept of this sheet: the share sheet of a phone, the clipboard everywhere else. Returns what to say about it: '' if the phone has asked where to send it, null if there is no lap. */
export async function send(ui, S) {
  const c = card(S, ui.game.set)
  return c && pass(`My line through ${S.map.name}: ${clock(c.t, 2)}. Beat it.`, address(write(c)))
}
/** A button for that. after: the button it comes after. */
export function sending(ui, S, after) {
  const what = S.ghost?.guest ? 'Send mine back' : 'Send my line',
    b = button(
      `<b>${what}</b>`,
      async () => {
        ui.sound('tick')
        if (!(await send(ui, S))) return
        b.querySelector('b').textContent = 'Copied'
        setTimeout(() => (b.querySelector('b').textContent = what), 1800)
      },
      { cls: 'small' }
    )
  after.after(b)
  return b
}
