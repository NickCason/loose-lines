// The garage: the car on clean paper, a few notes with leader lines that follow it round, and three slips on a clip: its colours, the pens to draw on it with, and the other cars.
import './garage.css'
import { carOf, FLEET, inksOf, isYours, paintOf } from '../car/fleet.js'
import { heroOf } from '../car/pencil.js'
import { partner } from '../race/crayons.js'
import { CARS, GRADES } from '../race/rivals/index.js'
import { BENDS, HIGH } from './bends.js'
import { button, el, hex, line, rnd } from './ink.js'
import { handle } from './keep.js'
import { Drawing, INKS, PENS, READY } from './livery.js'
import { carFromAbove, second } from './plate.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  TAU = Math.PI * 2
/** a drop of ink that has landed: a puddle, a run, a few flecks */
function drop(c, c2, r) {
  const P = [],
    n = 22,
    k = [r() * 6, r() * 6]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      R = 27 + 2.6 * Math.sin(a * 2 + k[0]) + 2.2 * Math.sin(a * 3 + k[1]) + r() * 1.6
    P.push([40 + Math.cos(a) * R * 1.12, 34 + Math.sin(a) * R * 0.86])
  }
  const d = P.map((p, i) => {
    const q = P[(i + 1) % n]
    return `${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`
  })
  let f = ''
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU,
      R = 36 + r() * 8,
      s = 0.8 + r() * 1.8
    f += `<circle cx="${(40 + Math.cos(a) * R * 1.1).toFixed(1)}" cy="${(34 + Math.sin(a) * R * 0.8).toFixed(1)}" r="${s.toFixed(1)}" fill="${c}"/>`
  }
  const s = P[n - 1],
    e = P[0]
  return `<svg ${NS} viewBox="0 0 80 68"><path d="M${((s[0] + e[0]) / 2).toFixed(1)} ${((s[1] + e[1]) / 2).toFixed(1)}Q${d.join('Q')}Z" style="fill:${c};stroke:#2c2833;stroke-width:1.4;stroke-opacity:.55"/><path d="M22 26 Q30 14 44 13" style="stroke:#fff;stroke-width:3;opacity:.4"/><path d="M52 50 Q60 46 63 38 Q66 47 60 52 Q55 55 52 50Z" style="fill:${c2};stroke:#2c2833;stroke-width:1;stroke-opacity:.5"/>${f}</svg>`
}
/** What there is to say about a car, with a line to the place. */
const NOTES = {
  ray: [
    // p: where on the car (metres, +x its left, +z its nose), n: which way that faces, k: how squarely you must be looking at it, two: there is one on each side, low: the note hangs below
    { p: [0.45, 1.22, -2.3], n: [0, 0.3, -1], t: 'wing, for keeping birds off', two: -1, k: 0.35 },
    { p: [0.2, 1.02, -0.75], n: [0.5, 0.6, -0.5], t: 'split window. we argued', two: 1, k: 0.58 },
    { p: [0.12, 0.6, -2.3], n: [0, 0, -1], t: 'two hexagons, one for volume', k: 0.86, low: 1 },
    { p: [0.8, 0.57, 2.04], n: [0.5, 0.1, 1], t: 'lamps, three strokes a side', two: 1, k: 0.5 },
    { p: [0, 0.42, 2.25], n: [0, 0, 1], t: 'mouth. swallows corners whole', k: 0.84, low: 1 },
    { p: [0.98, 0.56, 0.72], n: [1, 0, 0.5], t: 'gills. it breathes through them', two: 1, k: 0.76, low: 1 },
    { p: [1.06, 0.34, -1.28], n: [1, 0, -0.2], t: 'soft rubber, about 2B', two: 1, k: 0.72, low: 1 }
  ],
  needle: [
    { p: [0, 0.98, -2.95], n: [0.7, 0.4, -0.6], t: 'fin, so that the wind knows the way', two: 1, k: 0.35 },
    { p: [0.12, 0.86, -0.2], n: [0.3, 0.6, 0.7], t: 'opens like a beetle', two: 1, k: 0.4 },
    { p: [0, 0.82, -1.15], n: [0, 0.8, -0.8], t: 'eight trumpets and a drum', k: 0.62 },
    { p: [0, 0.42, 2.6], n: [0, 0, 1], t: 'nose. it is there before you are', k: 0.84, low: 1 },
    { p: [0.9, 0.36, -1.45], n: [1, 0, -0.1], t: 'this wheel is shy', two: 1, k: 0.76, low: 1 }
  ],
  brick: [
    { p: [0.5, 1.47, -2.15], n: [0, 0.3, -1], t: 'spoiler: it gets there sideways', two: -1, k: 0.35 },
    { p: [0.3, 1.56, 0.1], n: [0.5, 0.7, 0.3], t: 'the pencil it was drawn with', two: 1, k: 0.35 },
    { p: [0.99, 0.8, -1.05], n: [1, 0.2, 0], t: 'arches, done with a ruler', two: 1, k: 0.76, low: 1 },
    { p: [0.89, 0.93, -1.27], n: [1, 0.2, -0.2], t: 'whose cup is this', k: 0.5 },
    { p: [0.1, 0.95, -2.2], n: [0, 0.1, -1], t: 'room for a tuba and two aunts', k: 0.84, low: 1 },
    { p: [0.4, 0.92, 1.4], n: [0.2, 0.8, 0.8], t: 'flat enough for a picnic', two: 1, k: 0.55 }
  ]
}
/** The pencils have their own remarks (src/race/rivals/). */
const notesOf = (car) =>
  car.kind === 'pencil'
    ? CARS[car.model].notes.map(([t, p]) => ({
        p,
        n: [p[0] > 0.05 ? 0.8 : 0, 0.5, Math.sign(p[2]) * 0.6],
        t: t.toLowerCase(),
        k: 0.35,
        two: p[0] > 0.05 ? 1 : 0
      }))
    : NOTES[car.id] || []
/** The pens as they stand in the case, tip up. c: whatever has the colour of the ink */
const CASE = {
    marker:
      'd:M8 35 L10 22 L20 22 L22 35Z|c:M11 22 L11.5 11 Q15 4 18.6 9 L19 22Z|:M6 35 L24.4 34.6 L24 92 L6.2 92Z|c:M6 45 L24.2 44.6 L24.2 55 L6 55.4Z',
    liner:
      'm:M11.5 33 L13 19 L17 19 L18.6 33Z|c:M14 19 L14.5 5 L15.6 5 L16 19Z|:M8.6 33 L21.6 32.7 L21.4 92 L8.8 92Z|c:M8.6 42 L21.5 41.7 L21.5 46 L8.6 46.4Z',
    brush:
      'c:M15 2 Q22.5 15 19.6 27 L10.4 27 Q7.8 15 15 2Z|m:M10 27 L20 27 L19 42 L11 42Z|w:M11 42 L19 42 Q22.5 66 18.4 92 L11.6 92 Q7.5 66 11 42Z',
    crayon:
      'c:M12 12 L18.4 11 L23 27 L7 27Z|c:M7 27 L23 26.6 L23 92 L7 92Z|:M6 35 L24.2 34.5 L24 86 L6 86Z|d:M6 40 L24 39.6 L24 42 L6 42.4Z|d:M6 79 L24 78.6 L24 81 L6 81.4Z',
    rubber: 'k:M7 14 Q15 8 23.4 13 L25 36 L5 36Z|b:M5 36 L25 35.6 L25 92 L5.2 92Z'
  },
  SIZES = [1, 1.8, 0.55],
  OTHER = ['nothing', 'the same, mirrored', 'the same, readable']
const penIcon = (id) =>
    `<svg ${NS} class="pen1" viewBox="0 0 30 92">${CASE[id]
      .split('|')
      .map((q) => `<path class="${q.split(':')[0]}" d="${q.split(':')[1]}"/>`)
      .join('')}</svg>`,
  /** a drop of one ink, as it falls from a pen */
  dot = (c, r) => {
    const n = 11,
      P = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU,
          R = 13 + r() * 3.4
        return [20 + Math.cos(a) * R, 20 + Math.sin(a) * R]
      }),
      m = (p, q) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`
    return `<svg ${NS} viewBox="0 0 40 40"><path d="M${m(P[n - 1], P[0])}Q${P.map((p, i) => `${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m(p, P[(i + 1) % n])}`).join('Q')}Z" style="fill:${c};stroke:#2c2833;stroke-width:1.8"/></svg>`
  }

export class Garage {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen garage')
    this.grab = el('div', 'grab')
    this.el.append(this.grab)
    this.svg = el('div', 'leads')
    this.el.append(this.svg)
    const p = el('div', 'trim'),
      tabs = el('div', 'slips')
    this.leaves = { colour: this._colours(), pens: this._pens(), cars: this._cars() }
    this.tabs = Object.entries({ colour: 'Colour', pens: 'Pens', cars: 'Cars' }).map(([id, name]) => {
      const b = button(
        `<b>${name}</b><svg ${NS} class="tabmark" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 4 Q30 0 60 2 T100 3 L97 8 Q50 6 2 9Z"/></svg>`,
        () => {
          this.ui.sound('page')
          this.turn(id)
        },
        { kind: 'bare', label: name }
      )
      b.id_ = id
      tabs.append(b)
      return b
    })
    // with two people there are two cars to look after
    this.whose = el('div', 'whose')
    this.seats = [0, 1].map((seat) => {
      const b = button('', () => seat !== this.seat && ui.garage({ seat, leaf: this.leaf }), {
        kind: 'bare',
        cls: 'one',
        label: seat ? 'The car of the other one' : 'Your own car'
      })
      this.whose.append(b)
      return b
    })
    tabs.append(this.whose)
    p.append(tabs, ...Object.values(this.leaves))
    this.done = button('<b>Take it out</b>', () => this.ui.back(), { cls: 'main', tint: 'var(--t1)' })
    p.append(this.done)
    this.el.append(p)
    // before the hands that turn the car: a pen that is out keeps them away
    this.pens = new Drawing(this.grab, ui, (what) => this.drawn(what))
    handle(this.grab, {
      hold: (v) => {
        this.orb.idle = v ? -1e6 : 0
      },
      turn: (dx, dy) => {
        const o = this.orb
        o.yaw -= dx * 0.0085
        o.pitch = clamp(o.pitch + dy * 0.005, 0.015, 1.1)
      },
      zoom: (k) => {
        const o = this.orb
        this.sized = true
        o.dist = clamp(o.dist * k, 3.9, 15)
        o.idle = 0
      },
      tap: () => this.doors()
    })
  }
  // ---- the slips
  _colours() {
    const p = el('div', 'trimleaf')
    p.append((this.inks = el('div', 'inks')))
    const row = el('div', 'opts')
    this.str = button(
      '',
      () => {
        this.ui.sound('tick')
        this.put({ stripes: !this.mine.stripes })
        this.fill()
      },
      { kind: 'bare', cls: 'tick', label: 'Stripes' }
    )
    this.dr = button('', () => this.doors(), { kind: 'bare', cls: 'tick', label: 'Doors' })
    row.append(this.str, this.dr)
    p.append(row)
    return p
  }
  /** The notes round this car, and what it can be painted with: its own colours, then the eight. */
  _dress() {
    const g = this.ui.game,
      inks = inksOf(this.car)
    if (this.of === this.car) return
    this.of = this.car
    this.words = notesOf(this.car)
    this.vis = []
    this.svg.innerHTML = `<svg ${NS}>${this.words.map(() => '<g><path class="back"/><path/></g>').join('')}</svg>`
    this.lines = [...this.svg.querySelectorAll('g')]
    this.notes = this.words.map((n) => {
      const e = el('span', 'lead', n.t)
      this.svg.append(e)
      return e
    })
    this.inks.replaceChildren()
    this.inks.classList.toggle('many', inks.length > 8)
    this.sw = inks.map((q, i) => {
      const b = button(
        drop(hex(q.c), hex(q.c2), rnd(i + 4)) + `<span>${q.name}</span>`,
        () => {
          this.ui.sound('draw')
          this.put({ paints: { ...this.mine.paints, [this.car.id]: q.id }, ...(this.car.id === 'ray' ? { paint: q.id } : {}) })
          this.fill()
        },
        { kind: 'bare', cls: 'ink', label: q.name }
      )
      this.inks.append(b)
      b.id_ = q.id
      return b
    })
  }
  _pens() {
    const p = el('div', 'trimleaf'),
      cup = (this.cup = el('div', 'pencase')),
      dots = el('div', 'dots'),
      row = (...e) => {
        const r = el('div', 'row2')
        r.append(...e)
        p.append(r)
        return r
      },
      word = (t, f, label) => button(`<span>${t}</span>`, f, { kind: 'bare', label })
    this.cases = PENS.map((q, i) => {
      const b = button(
        penIcon(q.id),
        () => {
          const D = this.pens
          if (D.pen === i) D.size = SIZES[(SIZES.indexOf(D.size) + 1) % SIZES.length] // the same pen again: another nib
          D.pen = i
          this.ui.sound(D.pen === i ? 'tick' : 'cap')
          this.fill()
        },
        { kind: 'bare', label: q.name }
      )
      cup.append(b)
      return b
    })
    this.wide = button('', () => this.cases[this.pens.pen].click(), { kind: 'bare', cls: 'width', label: 'Width' })
    cup.append(this.wide)
    cup.insertAdjacentHTML(
      'beforeend',
      `<svg ${NS} class="edge" viewBox="0 0 300 6" preserveAspectRatio="none"><path d="M0 3.4 Q70 1.2 150 2.8 T300 2.2"/></svg>`
    )
    this.dots = INKS.map((c, i) => {
      const b = button(
        dot(hex(c), rnd(i + 20)),
        () => {
          this.pens.ink = i
          if (PENS[this.pens.pen].off) this.pens.pen = 0
          this.ui.sound('tick')
          this.fill()
        },
        { kind: 'bare', label: ['Black', 'White', 'Red', 'Yellow', 'Green', 'Blue', 'Violet', 'Pink'][i] }
      )
      dots.append(b)
      return b
    })
    p.append(cup, dots)
    this.other = word('', () => {
      this.pens.both = (this.pens.both + 1) % OTHER.length
      this.ui.sound('tick')
      this.fill()
    })
    row(el('span', 'aside', 'on the other side:'), this.other)
    row(el('span', 'aside', 'start from'), ...READY.map((r) => word(r.name.toLowerCase(), () => this.pens.ready(r.id), r.name)))
    this.un = word('undo', () => this.ui.sound(this.pens.undo() ? 'undo' : 'deny'), 'Undo')
    this.wash = word('wash it off', () => this.ui.sound(this.pens.wipe() ? 'whoosh' : 'deny'), 'Wash it off')
    row(this.un, this.wash)
    this.say = el('p', 'hint1')
    p.append(this.say)
    return p
  }
  /** Everybody who could stand here, and how each of them goes round the same bend with the same hands: that is all the difference there is. One line of words is for the one that is being looked at. */
  _cars() {
    const p = el('div', 'trimleaf'),
      f = el('div', 'fleet')
    this.rows = FLEET.map((car) => {
      const g = GRADES[car.model],
        name = car.name || g.name,
        [roll, slid, was] = BENDS[car.id] || ['', '', ''],
        b = button(
          `<b>${name}</b><svg ${NS} class="bend" viewBox="0 0 100 ${HIGH}" aria-hidden="true"><path class="roll" d="${roll}"/><path class="slid" d="${slid}"/><path class="was" d="${was}"/></svg>`,
          () => {
            this.tell(b)
            this.change(car)
          },
          { kind: 'bare', label: name }
        )
      b.car = car
      b.say = car.line || `${g.id}. ${g.line}`
      for (const n of ['focus', 'pointerenter']) b.addEventListener(n, () => this.tell(b))
      b.addEventListener('pointerleave', () => this.tell())
      f.append(b)
      return b
    })
    this.tale = el('p', 'tale')
    p.append(f, this.tale)
    return p
  }
  /** What there is to say about a car, or about the one that stands here. */
  tell(b = this.rows?.find((q) => q.classList.contains('chosen'))) {
    if (b && this.tale.textContent !== b.t) this.tale.textContent = b.t
  }
  /** Another car on the same paper. */
  async change(car) {
    const g = this.ui.game,
      S = g.session
    if (this.busy || car === S.hero.car) return
    if (!isYours(car, g.set)) return this.ui.sound('deny')
    this.busy = true
    this.ui.sound('whoosh')
    this.pens.take(false)
    this.put({ car: car.id })
    const H = heroOf(S.page, car),
      old = S.hero
    await H.load()
    this.busy = false
    if (g.session !== S) return H.dispose()
    S.hero = H
    this._sizes()
    H.paint(this.paint)
    old.dispose()
    this.orb.doors = 0
    this.orb.roll = 1 // it comes rolling in, see Session._garage
    this.sized = false
    this._dress()
    this.fit()
    this.fill()
  }
  /** Which slip is on top. */
  turn(id) {
    const was = this.leaf
    if (id === 'pens' && this.drawing) id = 'colour'
    this.leaf = id
    for (const k in this.leaves) this.leaves[k].classList.toggle('on1', k === id)
    for (const b of this.tabs) {
      b.classList.toggle('on1', b.id_ === id)
      b.setAttribute('aria-pressed', b.id_ === id)
    }
    if (id === 'pens') {
      // it shuts its doors and turns the nearer flank to you: that is where there is room
      const o = this.orb,
        side = Math.sin(o.yaw) < 0 ? -1.95 : 1.95
      o.doors = 0
      this.goal = { yaw: o.yaw + Math.atan2(Math.sin(side - o.yaw), Math.cos(side - o.yaw)), pitch: 0.13, dist: this.away }
    } else if (was === 'pens') this.goal = { yaw: this.orb.yaw, pitch: 0.15, dist: this.away }
    this.pens.take(id === 'pens')
    this._sizes()
    this.hint(
      this.ui.game.set.seen.pens
        ? ''
        : matchMedia('(pointer: coarse)').matches
          ? 'draw on the car. beside it, you turn it. two fingers: closer'
          : 'draw on the car. beside it, you turn it. the wheel: closer'
    )
    this.fill()
  }
  /** The dimensions of the car that stands here, on the paper; none while somebody is drawing. */
  _sizes() {
    const S = this.ui.game.session
    S?.map.show?.(this.leaf === 'pens' ? null : S.hero.car.id)
  }
  hint(t) {
    if (this.say.textContent !== t) this.say.textContent = t
  }
  /** Something has been drawn, or taken back. */
  drawn(what) {
    const g = this.ui.game
    this.hint(what === 'full' ? 'there is no room for more. undo something' : '')
    if (what === 'drawn' && !g.set.seen.pens) g.save({ seen: { ...g.set.seen, pens: 1 } })
    this.fill()
  }
  key(e) {
    if (this.leaf !== 'pens' || !(e.ctrlKey || e.metaKey) || e.code !== 'KeyZ') return false
    this.un.click()
    return true
  }
  // ---- whose car is this? seat 0: the player's. seat 1: that of whoever comes along; it is kept in set.second, and until something has been chosen it is the same car in a paint that goes with the first
  get mine() {
    const s = this.ui.game.set
    return this.seat ? s.second || {} : s
  }
  get car() {
    const s = this.ui.game.set
    return this.seat ? carOf(s.second?.car ?? s.car) : this.ui.game.car
  }
  get paint() {
    const g = this.ui.game,
      o = g.set.second
    return !this.seat ? g.paint : o ? paintOf(this.car, o) : partner(g.paint)
  }
  /** Keep a choice, and show it. */
  put(o) {
    const g = this.ui.game
    if (!this.seat) return g.save(o)
    g.save({ second: { paint: this.paint.id, ...g.set.second, ...o } })
    g.session.hero.paint(this.paint) // the game has just given it the colours of the first one
  }
  /** Is the car itself one? Then it has no doors, and nobody draws on it. */
  get drawing() {
    return this.car.kind === 'pencil'
  }
  get orb() {
    const S = this.ui.game.session
    return S ? (S.orbit ||= { yaw: 2.55, pitch: 0.15, dist: 6.1, idle: 9, doors: 0 }) : {}
  }
  open({ seat = 0, leaf } = {}) {
    if (seat !== (this.seat || 0)) this.of = null
    this.seat = seat
    if (leaf) this.leaf = leaf
    this.el.classList.toggle('theirs', !!seat)
    this.done.querySelector('b').textContent = seat ? 'That one' : 'Take it out'
    const g = this.ui.game,
      mine = FLEET.filter((c) => isYours(c, g.set)).length
    if (seat) g.session?.hero.paint(this.paint) // the game has given it the colours of the first one
    this._dress()
    if (g.set.seen.cars !== mine) g.save({ seen: { ...g.set.seen, cars: mine } })
    this.turn(this.leaf || 'colour')
    this.fit()
    return this.leaf === 'pens' ? this.cases[this.pens.pen] : this.sw.find((b) => b.id_ === this.paint.id) || this.sw[0]
  }
  /** put the car where the panel is not */
  fit() {
    const S = this.ui.game.session
    if (!S || S.mode !== 'garage') return
    const tall = innerHeight > innerWidth
    S.shift = tall ? [0, 0.17] : [0.18, 0.0]
    for (const e of this.notes) e._w = 0 // the lettering has another size now
    if (!this.sized) this.orb.dist = this.away
  }
  /** From how far the whole car is in the room the panel leaves. */
  get away() {
    const A = innerWidth / innerHeight,
      long = Math.max(1, (this.ui.game.session?.hero.size?.[0] || 0) / 4.82)
    return (2.55 * long) / (0.325 * A * (A < 1 ? 0.9 : 0.55)) - Math.min(0.8, Math.max(0, 1.2 - A)) * 5.2
  }
  doors() {
    const o = this.orb
    o.doors = o.doors ? 0 : 1
    this.ui.sound(o.doors ? 'whoosh' : 'cap')
    this.fill()
  }
  fill() {
    const g = this.ui.game,
      D = this.pens,
      choose = (list, on) =>
        list.forEach((b, i) => {
          b.classList.toggle('chosen', on(b, i))
          b.setAttribute('aria-pressed', on(b, i))
        }),
      T = (b, on, t) => {
        b.querySelector('.in').innerHTML = tick(on) + `<span>${t}</span>`
        b.setAttribute('aria-pressed', on)
      }
    choose(this.sw || [], (b) => b.id_ === this.paint.id)
    choose(this.rows || [], (b) => b.car === (g.session?.hero.car || this.car))
    for (const b of this.rows || []) {
      const mine = isYours(b.car, g.set)
      b.classList.toggle('shut', !mine)
      b.style.setProperty('--c', mine ? hex(b.car === this.car ? this.paint.c : paintOf(b.car, this.mine).c) : 'none')
      b.t = mine ? b.say : `Beat ${b.car.unlock.beat}, and it is yours.`
      b.setAttribute('aria-label', `${b.querySelector('b').textContent}. ${b.t}`)
    }
    this.tell()
    this.whose.hidden = !this.ui.company
    this.seats.forEach((b, seat) => (b.querySelector('.in').innerHTML = carFromAbove(seat ? second(g) : g.paint)))
    choose(this.seats, (_, seat) => seat === this.seat)
    for (const b of [this.str, this.dr, this.tabs[1]]) b.style.display = this.drawing ? 'none' : ''
    T(this.str, !!this.mine.stripes, 'stripes')
    T(this.dr, !!this.orb.doors, 'doors up')
    choose(this.cases, (_, i) => i === D.pen)
    choose(this.dots, (_, i) => i === D.ink && !PENS[D.pen].off)
    this.cup.style.setProperty('--c', PENS[D.pen].off ? '#fdf8ea' : hex(INKS[D.ink]))
    const w = PENS[D.pen].r * D.size * 420,
      way = 'M12 30 Q26 6 46 25 T80 20'
    this.wide.querySelector('.in').innerHTML =
      `<svg ${NS} viewBox="0 0 92 48"><path class="back" d="${way}" style="stroke-width:${(w + 3.4).toFixed(1)}"/><path d="${way}" style="stroke-width:${w.toFixed(1)}"/></svg>`
    this.other.querySelector('.in').innerHTML = `<span>${OTHER[D.both]}</span>`
    this.other.setAttribute('aria-label', 'On the other side: ' + OTHER[D.both])
    this.un.disabled = !D.canUndo
    this.wash.disabled = !D.livery?.strokes.length
  }
  frame(dt, S) {
    if (S.mode !== 'garage') return
    this.pens.frame(dt)
    if (this.goal && this.pens.down.size) this.goal = null // a hand has taken over
    if (this.goal) {
      const o = this.orb,
        k = 1 - Math.exp(-dt * 7)
      let far = 0
      for (const q in this.goal) {
        far = Math.max(far, Math.abs(this.goal[q] - o[q]))
        o[q] += (this.goal[q] - o[q]) * k
      }
      if (far < 0.03) {
        this.goal = null
        if (this.leaf !== 'pens') {
          this.sized = false
          o.at = null
          o.idle = 0
        }
      }
    }
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard') : null
    if (g && Math.hypot(g.axes[2], g.axes[3]) > 0.2) {
      const o = this.orb
      o.yaw -= g.axes[2] * dt * 2.4
      o.pitch = clamp(o.pitch + g.axes[3] * dt * 1.2, 0.015, 1.1)
      o.idle = 0
    }
    const W = innerWidth,
      H = innerHeight,
      c = S.cam,
      C = c.position,
      L = Math.hypot(C.x, C.y, C.z) || 1,
      v = C.clone(),
      mid = v.set(0, 0.6, 0).project(c),
      mx = (mid.x * 0.5 + 0.5) * W,
      my = (0.5 - mid.y * 0.5) * H,
      wide = W > H,
      used = []
    this.words.forEach((n, i) => {
      const sx = n.two && C.x < 0 ? -1 : 1,
        q = n.two < 0 ? -sx : sx,
        face = (n.n[0] * sx * C.x + n.n[1] * C.y + n.n[2] * C.z) / L / Math.hypot(...n.n),
        on = this.leaf === 'colour' && !this.goal && !S.orbit?.doors && face > n.k + (this.vis?.[i] ? -0.05 : 0.05)
      ;(this.vis ||= [])[i] = on
      const e = this.notes[i],
        l = this.lines[i]
      if (!on) {
        if (e.style.opacity !== '0') e.style.opacity = l.style.opacity = '0'
        return
      }
      v.set(n.p[0] * q, n.p[1], n.p[2]).project(c)
      const x = (v.x * 0.5 + 0.5) * W,
        y = (0.5 - v.y * 0.5) * H,
        w = (e._w ||= e.offsetWidth),
        s = x < mx ? -1 : 1
      const top = my - Math.min(W, H) * (wide ? 0.25 : 0.2),
        low = my + Math.min(W, H) * (wide ? 0.27 : 0.24)
      let X = x + s * Math.min(W, H) * 0.07,
        Y = n.low ? Math.max(low, y + 40) : Math.min(top, y - 40)
      for (const u of used) if (Math.abs(u[1] - Y) < 28) Y = u[1] + (n.low ? 30 : -30)
      const lim = wide ? W * 0.61 : W - 20,
        fx = clamp(s > 0 ? X : X - w, 26, lim - w - 8), // (26: the line has its elbow to the left of the words)
        left = x < fx + w / 2,
        ex = left ? fx - 5 : fx + w + 5,
        k = left ? -14 : 14
      used.push([X, Y])
      e.style.opacity = l.style.opacity = '1'
      e.style.transform = `translate(${fx.toFixed(1)}px,${(Y - 12).toFixed(1)}px)`
      {
        const d = `M${(x - 3).toFixed(1)} ${y.toFixed(1)}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M${x.toFixed(1)} ${y.toFixed(1)}L${(ex + k).toFixed(1)} ${Y.toFixed(1)}L${ex.toFixed(1)} ${Y.toFixed(1)}`
        l.firstChild.setAttribute('d', d)
        l.lastChild.setAttribute('d', d)
      }
    })
  }
  close() {
    const S = this.ui.game.session
    this.pens.take(false)
    if (S) S.shift = null
  }
  back() {
    this.ui.sound('back')
    this.ui.return()
    return true
  }
}
/** a box, ticked or not */
export function tick(on, seed = 7) {
  const r = rnd(seed)
  return `<svg ${NS} class="tickbox" viewBox="-3 -8 34 36"><path class="pen" d="${line(0, 0, 24, 0, r, { over: 3 })}${line(24, 0, 24, 24, r, { over: 3 })}${line(24, 24, 0, 24, r, { over: 3 })}${line(0, 24, 0, 0, r, { over: 3 })}"/>${on ? '<path class="yes" d="M3 11 Q8 17 10.5 22 Q17 6 30 -6"/>' : ''}</svg>`
}
