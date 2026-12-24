// Little hands: what is on the glass while somebody who is four is driving (src/race/little.js). Nothing to read. Where a finger comes down, a small picture is drawn in crayon, and behind the finger a line; both wear off by themselves.
// After every drive there is a page with their line on it, a sticker, and two pictures to choose from: once more, or somewhere else. Whoever does not choose drives on.
// In the upper right corner the paper has an ear. A parent who holds it for two seconds gets out.
import './little.css'
import { inksOf } from '../car/fleet.js'
import { feel } from '../core/feel.js'
import { grain, WAX } from './crayon.js'
import { dress, el, hatch, line, loop, rnd } from './ink.js'
import { ALBUM, sticker, today } from './stickers.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  HOLD = 2, // seconds on the corner
  LASTS = 1.5, // seconds that a crayon line stays
  IDLE = 6, // after so many seconds without a finger a hand comes and shows how it is done, but not more often than
  SHOWS = 3,
  WAIT = 12, // seconds for the page at the end, and then it goes on by itself
  /** The sheets one after the other. The first two are the friendliest. */
  ORDER = ['fridge', 'porto', 'sumi', 'quiet', 'margins', 'works', 'issue', 'blackout'],
  /** What some of the stickers have to say when they are touched. The others play a note. */
  SAYS = {
    cat: 'meow',
    gull: 'flutter',
    fish: 'splash',
    dragon: 'woosh',
    robot: 'motor',
    dino: 'roar',
    rocket: 'rocket',
    octopus: 'splash',
    snail: 'snail',
    whale: 'whale'
  },
  TAU = Math.PI * 2,
  ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)),
  round = (r, x = 0, y = 0) => ring(20, (k) => [x + Math.cos(k * TAU - 1.4) * r, y + Math.sin(k * TAU - 1.4) * r]),
  /** Small pictures in one go of the crayon, or a few: lines in a square from -1 to 1. */
  PICTURES = [
    () => [ring(46, (k) => [Math.cos(k * TAU * 2.3) * (0.55 + 0.45 * k), Math.sin(k * TAU * 2.3) * (0.55 + 0.45 * k)])],
    () => [ring(5, (k) => [Math.sin(k * TAU * 2) * 0.95, -Math.cos(k * TAU * 2) * 0.95])],
    () => [
      ring(30, (k) => [
        Math.sin(k * TAU) ** 3,
        -(0.81 * Math.cos(k * TAU) - 0.31 * Math.cos(2 * k * TAU) - 0.13 * Math.cos(3 * k * TAU) - 0.06 * Math.cos(4 * k * TAU))
      ])
    ],
    () => [
      ring(70, (k) => [Math.cos(k * TAU) * Math.abs(Math.cos(k * TAU * 2.5)), Math.sin(k * TAU) * Math.abs(Math.cos(k * TAU * 2.5))]),
      round(0.2)
    ],
    () => [round(0.5), ...ring(8, (k) => [0.68, 1].map((r) => [Math.cos(k * TAU) * r, Math.sin(k * TAU) * r])).slice(1)],
    () => [
      round(0.92),
      ring(3, (k) => [-0.32, -0.35 + k * 0.22]),
      ring(3, (k) => [0.32, -0.35 + k * 0.22]),
      ring(9, (k) => [Math.cos(0.5 + k * 2.14) * 0.52, Math.sin(0.5 + k * 2.14) * 0.52])
    ],
    () => [0.95, 0.68, 0.41].map((r) => ring(14, (k) => [-Math.cos(k * Math.PI) * r, 0.5 - Math.sin(k * Math.PI) * r]))
  ],
  /** Lines all round, for something that has just hopped, or arrived. */
  BANG = () => ring(11, (k) => [0.72, 1.02].map((r) => [Math.cos(k * TAU) * r, Math.sin(k * TAU) * r])).slice(1)

/** Crayon on the glass. */
class Wax {
  constructor() {
    this.el = el('canvas', 'wax')
    this.c = this.el.getContext('2d')
    this.list = []
    this.t = 0
    this.kinds = WAX.slice(0, 6).map((colour) => {
      const q = el('canvas'),
        x = q.getContext('2d')
      q.width = q.height = 192
      x.fillStyle = colour
      x.fillRect(0, 0, 192, 192)
      x.globalCompositeOperation = 'destination-in'
      x.drawImage(grain(), 0, 0)
      return this.c.createPattern(q, 'repeat')
    })
  }
  fit(w, h) {
    const k = Math.min(devicePixelRatio || 1, 1.5)
    this.k = k
    this.el.width = Math.round(w * k)
    this.el.height = Math.round(h * k)
    this.pen = Math.max(9, Math.min(w, h) * 0.026)
  }
  /** A line that follows a finger. add(x, y) makes it longer. */
  line(x, y, n) {
    const s = { P: [[x, y, this.t]], n }
    this.list.push(s)
    return (u, v) => {
      const l = s.P[s.P.length - 1]
      if (!l || Math.hypot(u - l[0], v - l[1]) > 5) s.P.push([u, v, this.t])
    }
  }
  /** A picture, r in size. It is drawn in a third of a second. many: each of its lines in another colour. */
  draw(lines, x, y, r, n, many = false) {
    const all = lines.map((P, i) => ({ P: P.map(([u, v]) => [x + u * r, y + v * r]), n: many ? n + i : n }))
    this.list.push({ all, long: all.reduce((s, q) => s + q.P.length, 0), at: this.t, thin: r < 60 })
  }
  frame(dt) {
    this.t += dt
    if (!this.list.length) return
    const c = this.c
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.el.width, this.el.height)
    c.setTransform(this.k, 0, 0, this.k, 0, 0)
    c.lineCap = c.lineJoin = 'round'
    const go = (P, n, w) => {
      c.strokeStyle = this.kinds[n % this.kinds.length]
      c.lineWidth = w
      c.beginPath()
      P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])))
      if (P.length === 1) c.lineTo(P[0][0] + 0.1, P[0][1])
      c.stroke()
    }
    this.list = this.list.filter((s) => {
      if (s.P) {
        while (s.P.length && this.t - s.P[0][2] > LASTS) s.P.shift()
        if (s.P.length) go(s.P, s.n, this.pen)
        return s.P.length
      }
      const age = this.t - s.at
      let left = Math.ceil((age / 0.33) * s.long)
      c.globalAlpha = Math.min(1, Math.max(0, (LASTS + 0.5 - age) / 0.5))
      for (const q of s.all) {
        if (left > 0) go(q.P.slice(0, left), q.n, this.pen * (s.thin ? 0.7 : 0.9))
        left -= q.P.length
      }
      c.globalAlpha = 1
      return age < LASTS + 0.5
    })
  }
}

export class Little {
  constructor(ui) {
    this.ui = ui
    this.live = false
    this.el = el('div', 'little')
    this.glass = el('div', 'glass')
    this.wax = new Wax()
    this.guide = el('div', 'guide', sticker('hand'))
    const r = rnd(6)
    this.ear = el(
      'div',
      'ear',
      `<svg ${NS} viewBox="0 0 60 60" aria-hidden="true"><path class="fold" d="M14 0L60 0L60 46Z"/><path class="flap" d="M14 0Q18 34 24 38Q30 42 60 46Z"/><path class="crease" d="${line(14, 0, 60, 46, r, { wob: 0.6 })}"/><path class="count" pathLength="1" d="${loop(38, 22, 19, 19, r, { turns: 1.05 })}"/></svg><span>hold to leave</span>`
    )
    this.page = el('div', 'their-page')
    this.sheet = el('canvas')
    this.stuck = el('div', 'stuck')
    this.page.append(this.sheet, this.stuck)
    dress(
      this.page,
      (w, h, r) => `<path class="shade" d="${hatch(12, h, w, 12, r, { gap: 5 })}${hatch(w, 12, 12, h - 12, r, { gap: 5 })}"/>`,
      { seed: 46 }
    )
    this.ways = el('div', 'ways')
    this.el.append(this.glass, this.wax.el, this.guide, this.page, this.ways, this.ear)
    this.el.setAttribute('role', 'application')
    this.el.setAttribute('aria-label', 'Little hands')
    const on = (e, n, f) => e.addEventListener(n, f, { passive: false })
    for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart', 'dblclick'])
      on(this.el, n, (e) => e.cancelable && e.preventDefault())
    on(this.glass, 'pointerdown', (e) => this.down(e))
    on(this.ear, 'pointerdown', (e) => {
      e.stopPropagation()
      this.held = { id: e.pointerId, s: 0 }
    })
    on(this.page, 'pointerdown', (e) => {
      const k = e.target.closest('[data-k]')
      k ? this.greet(k) : this.nudge(this.page)
    })
    for (const n of ['pointermove', 'pointerup', 'pointercancel']) window.addEventListener(n, (e) => this.live && this[n](e))
    for (const n of ['keydown', 'keyup']) window.addEventListener(n, (e) => this.live && this[n](e))
    document.addEventListener('visibilitychange', () => {
      if (!this.live) return
      this.let()
      if (!document.hidden && ui.game.paused) ui.game.resume()
    })
    this.fingers = new Map()
    this.n = 0
  }
  open(S) {
    this.S = S
    this.live = true
    this.ink = null
    if (!this.el.parentNode) this.ui.root.append(this.el)
    this.fresh()
    this.fit()
    this.el.classList.add('live', 'told')
    this.telling = 7 // seconds for the word at the corner. It is for the parent
    this.ui.mark()
  }
  close() {
    this.live = false
    this.held = null
    this.let()
    this.S = null // the sheet is folded up, and whoever still held on to it would keep all of it
    this.el.classList.remove('live', 'over')
  }
  /** A new drive. */
  fresh() {
    this.let()
    this.idle = 0
    this.shown = 0
    this.show = null
    this.steps = null
    this.guide.classList.remove('live')
    this.el.classList.remove('over', 'choose')
  }
  fit() {
    const { innerWidth: w, innerHeight: h } = window
    this.W = w
    this.H = h
    this.wax.fit(w, h)
  }

  // ---- fingers
  down(e) {
    e.preventDefault()
    this.put(e.pointerId, e.clientX, e.clientY)
  }
  /** Something comes down on the glass at x y. */
  put(id, x, y) {
    this.idle = 0
    if (id !== 'hand') this.stopShow()
    const n = this.n++,
      { S, W, H } = this,
      { on } = S.touch(id, x / W, y / H),
      r = Math.min(W, H) * 0.13
    feel('press')
    this.fingers.set(id, this.wax.line(x, y, n))
    if (on === 'car') this.wax.draw(BANG(), x, y, r * 1.7, n, true)
    else {
      const k = n % PICTURES.length
      this.wax.draw(PICTURES[k](), x, y, r, n, k === PICTURES.length - 1)
    }
  }
  pointermove(e) {
    if (this.held?.id === e.pointerId && Math.hypot(this.W - e.clientX, e.clientY) > 130) this.held = null
    const add = this.fingers.get(e.pointerId)
    if (!add) return
    this.idle = 0
    this.S.move(e.pointerId, e.clientX / this.W, e.clientY / this.H)
    for (const q of e.getCoalescedEvents?.() || [e]) add(q.clientX, q.clientY)
  }
  pointerup(e) {
    if (this.held?.id === e.pointerId) this.held = null
    this.gone(e.pointerId)
    if (!this.staged) {
      this.staged = true
      this.ui.stage(true) // the browser allows this only when a finger is lifted
    }
  }
  pointercancel(e) {
    if (this.held?.id === e.pointerId) this.held = null
    this.gone(e.pointerId)
  }
  gone(id) {
    if (this.fingers.delete(id)) this.S.lift(id)
  }
  /** All of them are gone. */
  let() {
    this.fingers.clear()
    this.S?.lift()
  }
  /** On a keyboard every key is a place on the glass; the arrows steer as they always do. */
  keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') this.held ||= { id: 'Escape', s: 0 }
    else if (!/^(Arrow|Key[AD]$|Shift|F\d|Tab)/.test(e.code) && !e.repeat) {
      let h = 7
      for (const c of e.code) h = (h * 31 + c.charCodeAt(0)) % 9973
      this.put('key ' + e.code, this.W * (0.15 + 0.7 * ((h % 97) / 97)), this.H * (0.2 + 0.6 * ((h % 61) / 61)))
    }
  }
  keyup(e) {
    if (this.held?.id === e.code) this.held = null
    this.gone('key ' + e.code)
  }

  // ---- a hand that shows how it is done
  startShow() {
    this.shown++
    this.show = 0
    this.guide.classList.add('live')
    this.put('hand', this.W * 0.5, this.H * 0.7)
  }
  stopShow() {
    if (this.show === null) return
    this.show = null
    this.guide.classList.remove('live')
    this.gone('hand')
  }
  step(dt) {
    this.show += dt
    const k = this.show / 3.4,
      x = this.W * (0.5 - 0.3 * Math.sin(k * TAU)),
      y = this.H * (0.7 - 0.03 * Math.sin(k * TAU * 2))
    this.guide.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    this.S.move('hand', x / this.W, y / this.H)
    this.fingers.get('hand')?.(x, y)
    this.idle = 0
    if (k >= 1) this.stopShow()
  }

  // ---- once a frame
  frame(dt) {
    if (innerWidth !== this.W || innerHeight !== this.H) this.fit()
    if (this.held) {
      this.held.s += dt
      if (this.held.s > HOLD) return this.leave()
    }
    const h = this.held ? Math.min(1, this.held.s / HOLD) : 0
    if (h !== this.was) {
      this.was = h
      this.ear.style.setProperty('--held', h.toFixed(3))
      this.ear.classList.toggle('held', h > 0)
    }
    if (this.telling > 0 && (this.telling -= dt) <= 0) this.el.classList.remove('told')
    this.wax.frame(dt)
    if (this.steps) this.play(dt)
    else if (this.S.phase === 'race') {
      if (this.show !== null) this.step(dt)
      else if ((this.idle += dt) > IDLE && this.shown < SHOWS) this.startShow()
    }
  }
  leave() {
    this.close()
    this.ui.sound('back')
    this.ui.desk()
  }
  /** Nothing that is said to grown-ups gets through. */
  event(name, d) {
    if (name === 'home') this.home(d)
    return true
  }

  // ---- over the line
  /** One thing after the other: [seconds, what]. */
  home() {
    this.stopShow()
    const A = this.ui.game.audio
    this.at = 0
    this.steps = [
      [0, () => this.ui.sound('cheer')],
      ...[0.3, 0.48, 0.66, 0.84, 1.2, 1.38, 1.56].map((t) => [t, () => A?.horn()]),
      [1.5, () => this.lay()],
      [2.7, () => this.stick()],
      [3.13, () => this.pressed()],
      [4, () => this.el.classList.add('choose')],
      [WAIT, () => this.again()]
    ]
  }
  play(dt) {
    this.at += dt
    while (this.steps?.length && this.at >= this.steps[0][0]) this.steps.shift()[1]()
  }
  /** Their page: the sheet from above, coloured as far as they got, with their line on it. What they have collected is kept apart from everything of the grown-ups: game.set.small = { drives, stickers: { porto: ['cat', ...] } }. */
  lay() {
    const { S, ui } = this,
      id = S.map.id,
      wide = this.W > this.H,
      [w, h] = wide ? [1000, 700] : [760, 900],
      small = (ui.game.set.small ||= { drives: 0, stickers: {} }),
      have = (small.stickers[id] ||= []),
      name = today(S.map, have, small.drives++),
      next = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length]
    this.name = name
    const pic = S.picture(w, h, { line: null }),
      c = this.sheet.getContext('2d')
    this.sheet.width = w
    this.sheet.height = h
    c.drawImage(pic, 0, 0)
    // their line, as thick as somebody of four would draw it
    c.lineCap = c.lineJoin = 'round'
    c.lineWidth = Math.min(w, h) * 0.017
    c.strokeStyle = this.wax.kinds[this.n % 6]
    c.beginPath()
    let last = null
    for (const p of S.path) {
      const [x, y] = pic.project(p[0], p[1])
      last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 14 ? c.lineTo(x, y) : c.moveTo(x, y)
      last = p
    }
    c.stroke()
    // the ones they had before are on it already
    this.stuck.innerHTML = ''
    for (const k of have) if (k !== name) this.paste(k)
    if (!have.includes(name)) have.push(name)
    ui.game.save()
    if (this.ink) S.hero.paint(this.ink) // whatever is saved, the car is painted as the settings say
    this.ways.innerHTML = ''
    for (const [what, pics, go] of [
      ['once more', sticker('again', 'arrow') + sticker(ALBUM[id]?.[0] || 'star', 'small'), () => this.again()],
      ['somewhere else', sticker(ALBUM[next][0]), () => this.other(next)]
    ]) {
      const b = el('button', 'way', pics)
      b.type = 'button'
      b.tabIndex = -1
      b.setAttribute('aria-label', what)
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        if (this.el.classList.contains('choose')) go()
      })
      this.ways.append(b)
    }
    this.el.classList.add('over')
    this.ui.sound('page')
  }
  /** A sticker on the page, each at its own place. */
  paste(k, cls = '') {
    const at = Math.max(0, (ALBUM[this.S.map.id] || []).indexOf(k)),
      e = el('div', `at${at} ${cls}`, sticker(k))
    e.dataset.k = k
    this.stuck.append(e)
    return e
  }
  /** The new one comes flying. */
  stick() {
    this.newest = this.paste(this.name, 'new')
    this.newest.animate(
      [
        { transform: 'translate(-50%, -50%) rotate(-40deg) scale(4)', opacity: 0 },
        { transform: 'translate(-50%, -50%) rotate(10deg) scale(1.9)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%, -50%) rotate(0deg) scale(1)', opacity: 1 }
      ],
      { duration: this.ui.still ? 1 : 430, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'backwards' }
    )
  }
  /** It is on. */
  pressed() {
    const q = this.newest.getBoundingClientRect()
    this.ui.sound('stamp')
    feel('stamp', 0.6)
    this.greet(this.newest)
    this.wax.draw(BANG(), q.left + q.width / 2, q.top + q.height / 2, q.width * 0.72, this.n++, true)
  }
  /** Somebody touches a sticker: it wags, and says what it is. */
  greet(e) {
    const A = this.ui.game.audio,
      says = SAYS[e.dataset.k]
    this.nudge(e, 14)
    says ? A?.hit(says, 0.5, 0) : A?.word(5)
  }
  nudge(e, deg = 2.5) {
    if (this.ui.still) return
    e.animate(
      [0, -deg, deg * 0.8, -deg * 0.4, 0].map((r) => ({ rotate: r + 'deg' })),
      { duration: 520, easing: 'ease-in-out' }
    )
  }
  /** Straight on again, in another colour. */
  again() {
    const S = this.S,
      inks = inksOf(S.hero.car)
    this.turn = (this.turn || 0) + 1
    this.fresh()
    this.ink = inks[(this.turn * 3) % inks.length]
    if (this.ink) S.hero.paint(this.ink)
    this.ui.sound('whoosh')
    S.reset()
  }
  async other(id) {
    this.steps = null
    this.ui.sound('select')
    await this.ui.start(id, 'free', { little: true })
  }
}
