// The plate: what stands beside a painting. The only place in the game where anything is chosen, and the same one in both houses.
// In the museum it says what the lane means that the car is on, and there are two things to turn: the sky, and whether somebody comes along. In front of a picture of the list all four lanes are there to be pressed.
import './plate.css'
import { carOf, paintOf } from '../car/fleet.js'
import { CATALOGUE } from '../maps/catalogue.js'
import { SECRET } from '../maps/index.js'
import { choose, skiesOf, skyOf } from '../maps/visit.js'
import { partner } from '../race/crayons.js'
import { kept } from '../race/ghost.js'
import { STAMPS } from '../race/score.js'
import { crayon } from './crayon.js'
import { SKY } from './draw/pencil.js'
import { button, clock, curve, dress, DRAW, el, hatch, hex, line, loop, num, rnd } from './ink.js'
import { got, row as nibrow } from './nibs.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"'

// ---- the four ways to drive
/** In the order of the lanes on the museum's floor, and in their colours. */
export const WAYS = {
  race: { word: 'race', tint: 'var(--t1)', line: 'three laps, five pencils', both: 'three laps, three pencils' },
  drift: { word: 'drift', tint: 'var(--t2)', line: 'two minutes, no straight lines' },
  free: { word: 'sketch', tint: 'var(--t3)', line: 'no clock. colour the lot' },
  trace: { word: 'trace', tint: 'var(--t4)', line: 'you, against your best lap' }
}
/** The same four pictures as on the floor, small: a flag, two tyres going round, a brush, and a car that is only an outline. */
const SIGNS = {
  race(r) {
    const flag = 'M8 6Q15 2 21 6T35 6L35 21Q28 25 21 21T8 21Z'
    let squares = ''
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) if ((i + j) % 2) squares += `M${8.5 + i * 6.7} ${5.5 + j * 7.6}h6.700v7.600h-6.700Z`
    return `<path class="on" d="${squares}"/><path d="${flag}${line(8, 4, 8, 37, r)}"/>`
  },
  drift(r) {
    const ring = (R, w) => `<path style="stroke-width:${w}" d="${loop(20, 20, R, R * 0.94, r, { turns: 0.86, wob: 0.03, from: -0.5 })}"/>`
    return ring(9, 3.4) + ring(15.5, 4) + `<path style="stroke-width:2" d="M27 6L34 9.500L30.500 16"/>`
  },
  free(r) {
    return `<path class="blot" d="M5 30Q3 23 10 23Q13 17 19 22Q27 20 26 28Q31 34 23 35Q15 40 11 35Q5 36 5 30Z"/><path d="M36 4L22 20M34 2L20 18M20 18Q14 20 14 29Q21 28 22 20"/><path d="${hatch(27, 28, 9, 8, r, { gap: 3.4 })}" style="stroke-width:1.2"/>`
  },
  trace() {
    const shape = 'M11 35Q9 25 11 13Q12 4 20 4Q28 4 29 13Q31 25 29 35Q20 38 11 35Z'
    return `<path d="${shape}" style="stroke-dasharray:4 4.200"/><path d="M14 16Q20 12 26 16L25 21Q20 18 15 21Z"/>`
  }
}
export const sign = (way) => `<svg ${NS} class="sign" viewBox="0 0 40 40" aria-hidden="true">${SIGNS[way](rnd(way.length * 3))}</svg>`

// ---- the skies
/** What it is called when it is nothing special. */
const PLAIN = 'as it is',
  /** One car on the page, or two. */
  WHO = ['alone', 'together']
const sky = (kind) => `<svg ${NS} class="sky ${kind}" viewBox="0 0 60 40" aria-hidden="true"><path d="${SKY[kind] || SKY['']}"/></svg>`
/** [name, line] of a sheet in one of its skies. */
export const spoken = (id, mood) => CATALOGUE[id].skies[mood] || [PLAIN, CATALOGUE[id].line]

// ---- one car or two
/** A car from above, the way everybody draws one. */
const car = (x, body) =>
  `<g transform="translate(${x} 21) scale(.3)"><path style="fill:${body}" d="M-26 52Q-32 20-27-20Q-24-58 0-60Q24-58 27-20Q32 20 26 52Q0 60-26 52Z"/><path class="on" d="M-18-14Q0-26 18-14L15 4Q0-2-15 4ZM-14 24Q0 30 14 24L16 38Q0 44-16 38Z"/></g>`
/** One of them alone. */
export const carFromAbove = (paint) => `<svg ${NS} class="cars" viewBox="0 0 24 42" aria-hidden="true">${car(12, hex(paint.c))}</svg>`
/** The paint of the second car: chosen in the garage, or one that goes with the first. */
export const second = (game) => {
  const o = game.set.second
  return o ? paintOf(carOf(o.car ?? game.set.car), o) : partner(game.paint)
}
const people = (game, two) =>
  `<svg ${NS} class="cars" viewBox="0 0 ${two ? 44 : 24} 42" aria-hidden="true">${car(12, hex(game.paint.c))}${two ? car(32, hex(second(game).c)) : ''}</svg>`

// ---- what has been done there
/** Where the best of a sheet is kept: as record() in game.js. */
export const record = (id, way, mood) => [id, way, mood].filter(Boolean).join(':')
/** The best so far, in as few characters as possible; '' if there is nothing yet. */
export function best(set, id, way, mood) {
  const b = set.best[record(id, way, mood)] || {}
  if (way === 'race') return b.time ? clock(b.time, 1) : ''
  if (way === 'drift') return b.score ? num(b.score) : ''
  if (way === 'free') return set.coverage[id] ? Math.round(set.coverage[id] * 100) + ' %' : ''
  const { first, flying } = kept(id, mood || undefined),
    t = Math.min(first?.t ?? Infinity, flying?.t ?? Infinity)
  return t < Infinity ? clock(t, 2) : ''
}
/** The stamp it was given, as a small word in its colour. On the child's drawing it is a word of hers. */
const SAID = ['approved', 'as noted', 'revise', 'rejected']
function stamped(set, id, way, mood) {
  const n = set.stamps[record(id, way, mood)]
  if (n === undefined) return ''
  const her = CATALOGUE[id].stamps
  return her ? `<i class="was">${her[n]}</i>` : `<i class="was" style="color:${hex(STAMPS[n].c)}">${SAID[n]}</i>`
}
/** The road from above, as one line. */
const roadOf = (id) => {
  const n = CATALOGUE[id].way.split(' ').map(Number),
    P = []
  for (let i = 0; i < n.length; i += 2) P.push([n[i] * 0.1, n[i + 1] * 0.1])
  P.push(P[0])
  const w = Math.max(...P.map((p) => p[0])),
    h = Math.max(...P.map((p) => p[1]))
  return `<svg ${NS} class="road" viewBox="-6 -6 ${(w + 12).toFixed(0)} ${(h + 12).toFixed(0)}" aria-hidden="true"><path d="${curve(P)}"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="4.6"/></svg>`
}

/** What else one can stop at in the museum. */
const PLACES = {
  easel: ['An empty sheet', 'draw a line. it will be a road'],
  garage: ['The garage', 'other cars, other colours, and pens']
}

export class Plate {
  /** floor: the short form for the museum. */
  constructor(ui, { floor = false } = {}) {
    this.ui = ui
    this.floor = floor
    this.el = el('div', 'plate' + (floor ? ' floor' : ''))
    dress(this.el, DRAW.note({ shade: 6 }), { seed: 91 })
    this.name = el('h2')
    this.nibs = el('span', 'five')
    this.say = el('p', 'saying')
    this.skies = el('div', 'skies')
    this.who = el('div', 'who')
    if (floor) this._short()
    else this._long()
  }
  get game() {
    return this.ui.game
  }
  /** Two people? Remembered until the game is closed. */
  get two() {
    return !!this.ui.company
  }

  // ---- in the museum: one lane, one sky, one or two
  _short() {
    this.now = el('p', 'now')
    const words = el('div', 'words2')
    words.append(this.name, this.now)
    this.sky = button('', () => this.turn(), { kind: 'bare', cls: 'turn', label: 'Another sky' })
    this.pair = button('', () => this.along(!this.two), { kind: 'bare', cls: 'turn', label: 'One or two people' })
    for (const b of [this.sky, this.pair]) b.tabIndex = -1 // here one drives; E and 2 do the same
    this.el.append(words, this.sky, this.pair)
  }
  // ---- in front of a picture: everything there is
  _long() {
    const head = el('div', 'head')
    this.map = el('span', 'from-above')
    const text = el('div', 'text2')
    text.append(this.nibs, this.say)
    head.append(text, this.map)
    this.ways = el('div', 'ways')
    this.lanes = Object.keys(WAYS).map((way) => {
      const b = button(`${sign(way)}<span class="called"><b>${WAYS[way].word}</b><small></small></span>`, () => this.go(way), {
        cls: 'way',
        tint: WAYS[way].tint,
        shade: 5
      })
      b.way = way
      this.ways.append(b)
      return b
    })
    this.ones = [false, true].map((two) => {
      const b = button('', () => this.along(two), { kind: 'bare', cls: 'one', label: two ? 'Two people' : 'One person' })
      b.two = two
      this.who.append(b)
      return b
    })
    this.other = button('', () => this.ui.garage({ seat: 1 }), { kind: 'bare', cls: 'other', label: 'The other car' })
    this.who.append(this.other)
    const low = el('div', 'low')
    low.append(this.skies, this.who)
    this.el.append(this.name, head, this.ways, low)
  }

  /** Which sheet; way: the lane the car is on (only in the museum). */
  show(id, way) {
    const fresh = id !== this.id
    this.id = id
    this.way = way
    if (fresh) {
      const c = CATALOGUE[id]
      if (id === SECRET) this.name.innerHTML = crayon(c.name, { seed: 4 })
      else this.name.textContent = c.name
      this.name.setAttribute('aria-label', c.name)
      this.nibs.innerHTML = nibrow(got(this.game.set, id))
      if (this.map) this.map.innerHTML = roadOf(id)
      if (!this.floor) this._skies()
    }
    this.fill()
  }
  /** Something in the museum that is no painting. */
  place(what) {
    this.id = null
    const [name, line] = PLACES[what]
    this.name.textContent = name
    this.now.textContent = line
    this.sky.hidden = this.pair.hidden = true
  }
  _skies() {
    const L = skiesOf(this.id)
    this.skies.textContent = ''
    this.marks = L.map((mood) => {
      const [name] = spoken(this.id, mood),
        b = button(`${sky(mood)}<small>${name}</small>`, () => this.pick(mood), { kind: 'bare', cls: 'one', label: name })
      b.mood = mood
      this.skies.append(b)
      return b
    })
    this.skies.hidden = L.length < 2
  }
  fill() {
    const g = this.game,
      set = g.set,
      id = this.id,
      mood = skyOf(set, id),
      [name, text] = spoken(id, mood),
      press = (b, on) => {
        b.classList.toggle('chosen', on)
        b.setAttribute('aria-pressed', on)
      }
    if (this.floor) {
      const w = WAYS[this.way],
        pad = g.input.last === 'pad' // the other person's pad asks along by itself: any button
      this.now.innerHTML =
        this.two && this.way === 'trace'
          ? 'tracing paper is for one'
          : `<b style="--lane:${w.tint}">${w.word}</b> ${this._done(this.way, mood) || this._line(this.way)}`
      this.sky.querySelector('.in').innerHTML = `${sky(mood)}<small>${mood ? name : ''}</small><u>${pad ? 'LB' : 'E'}</u>`
      this.sky.hidden = skiesOf(id).length < 2
      this.pair.querySelector('.in').innerHTML = `${people(g, this.two)}<small>${WHO[+this.two]}</small>${pad ? '' : '<u>2</u>'}`
      this.pair.hidden = false
      return
    }
    this.say.textContent = mood ? `${name}. ${text}` : text
    for (const b of this.lanes) {
      const small = b.querySelector('small'),
        done = this._done(b.way, mood)
      small.innerHTML = done || this._line(b.way)
      small.classList.toggle('done', !!done)
      b.disabled = this.two && b.way === 'trace'
    }
    for (const b of this.marks) press(b, b.mood === mood)
    for (const b of this.ones) {
      b.querySelector('.in').innerHTML = `${people(g, b.two)}<small>${WHO[+b.two]}</small>`
      press(b, b.two === this.two)
    }
    const theirs = carOf(set.second?.car ?? set.car)
    this.other.style.display = this.two ? '' : 'none'
    this.other.querySelector('.in').innerHTML =
      `<small>${theirs.name || 'the ' + theirs.grade}</small><small class="go">another car?</small>`
  }

  /** The best that has been done there, and its stamp. What two people draw together is nobody's record, so it says nothing to them. */
  _done(way, mood) {
    const { set } = this.game,
      done = !this.two && best(set, this.id, way, mood)
    return done ? done + stamped(set, this.id, way, mood) : ''
  }
  _line(way) {
    return (this.two && WAYS[way].both) || WAYS[way].line
  }

  // ---- turning it
  /** The next sky, round and round. */
  turn(step = 1) {
    const L = skiesOf(this.id),
      n = L.length
    if (!this.id || n < 2) return this.ui.sound('deny')
    this.pick(L[(L.indexOf(skyOf(this.game.set, this.id)) + step + n) % n])
  }
  pick(mood) {
    choose(this.game.set, this.id, mood)
    this.game.save()
    this.ui.sound('page')
    this.fill()
    this.onsky?.(this.id, mood)
  }
  along(two) {
    if (two === this.two || !this.id) return
    this.ui.company = two
    this.ui.sound(two ? 'select' : 'tick')
    this.fill()
    this.onpair?.(two)
  }
  /** Off we go. */
  go(way) {
    this.ui.drive(this.id, way)
  }
  /** The lane to stand on: the one that was driven last. */
  get first() {
    const last = this.game.set.way
    return this.lanes.find((b) => b.way === last && !b.disabled) || this.lanes[0]
  }
}

/** What game.open() wants to know about the second one: { car, paint }, or true, if nothing has been chosen for them. */
export function other(game) {
  const o = game.set.second
  if (!o) return true
  const theirs = carOf(o.car ?? game.set.car)
  return { car: theirs, paint: paintOf(theirs, o) }
}
