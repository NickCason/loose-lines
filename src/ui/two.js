// Two people in front of one screen: a half for each of them, with everything that is written on the page while they drive, and between the halves the strip that says whose page it is becoming.
// Each half is an interface of its own, only smaller: it brings what Hud and Thumbs ask of the real one, and what they are shown is a seat (src/race/duo.js), which looks to them like any other session. The half of somebody sitting opposite is turned round, thumbs and all.
import './two.css'
import { Touch } from '../race/touch.js'
import { Hud, LOW } from './hud.js'
import { area, box, curve, dress, el, hex, line, rnd } from './ink.js'
import { Thumbs } from './thumbs.js'
import { Tool } from './tool.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  coarse = matchMedia('(pointer: coarse)'),
  /** What belongs to a sheet, from the big interface: UI.paint sets it there. */
  COLOURS = ['--pen', '--halo', '--hot', '--cool', '--gold', '--page', '--worn', '--wax', '--pigment'],
  K = (k) => `<u>${k}</u>`,
  /** How to join in, and with what to agree to an UNDO: for each kind of grip. */
  JOIN = [`${K('A')} ${K('D')} and ${K('SPACE')}`, `${K('←')} ${K('→')} and ${K('ENTER')}`],
  UNDO = { keys: 'Q', arrows: '⌫', pad: 'Y', touch: 'UNDO' },
  DRIFT = { keys: 'SPACE', arrows: 'ENTER', pad: 'A', touch: 'DRIFT' },
  TOOL = { keys: 'E', arrows: '\\', pad: 'LB' }

/** Fingers, as the owner of this half sees them: in their own half, the right way up. */
class HalfTouch extends Touch {
  constructor(surface, half) {
    super(surface)
    this.half = half
  }
  _at(e) {
    const { x, y, W, H, turned } = this.half,
      u = e.clientX - x,
      v = e.clientY - y
    return turned ? [W - u, H - v, W, H] : [u, v, W, H]
  }
}

class Half {
  constructor(ui, k) {
    this.ui = ui
    this.k = k
    this.el = this.root = el('div', 'll half')
    this.pad = el('div', 'pad live')
    this.touch = new HalfTouch(this.pad, this)
    this.thumbs = new Thumbs(this)
    this.touch.onpress = null // UNDO is held, not pressed: it takes both
    this.hud = new Hud(this)
    this.tool = new Tool(this)
    this.tip = el('div', 'tip on')
    this.el.append(this.pad, this.hud.el, this.thumbs.el, this.tool.el, this.tip)
    dress(
      this.el,
      (w, h, r) =>
        `<path class="rim" d="${area(1, 1, w - 2, h - 2, r, 1.6)}"/><path class="pen" d="${box(7, 7, w - 14, h - 14, r, { over: 3, wob: 1, twice: 0.2 })}"/>`,
      { over: true, cls: 'edge', seed: 50 + k }
    )
  }
  // what Hud and Thumbs ask of an interface
  get game() {
    return this.ui.game
  }
  get still() {
    return this.ui.still
  }
  get shake() {
    return this.ui.shake
  }
  sound(name) {
    this.ui.sound(name)
  }
  /** h: which part of the screen, in shares of it. */
  fit({ x, y, w, h, turned }) {
    const s = this.el.style,
      W = (this.W = Math.round(innerWidth * w)),
      H = (this.H = Math.round(innerHeight * h)),
      side = (n, on) => (on ? `env(safe-area-inset-${n}, 0px)` : '0px'),
      [l, r, t, b] = [side('left', x < 0.01), side('right', x + w > 0.99), side('top', y < 0.01), side('bottom', y + h > 0.99)]
    this.x = Math.round(innerWidth * x)
    this.y = Math.round(innerHeight * y)
    this.turned = turned
    Object.assign(s, { left: this.x + 'px', top: this.y + 'px', width: W + 'px', height: H + 'px' })
    for (const [name, v] of [
      ['--vw', W / 100 + 'px'],
      ['--vh', H / 100 + 'px'],
      ['--vmin', Math.min(W, H) / 100 + 'px'],
      ['--l', turned ? r : l],
      ['--r', turned ? l : r],
      ['--t', turned ? b : t],
      ['--b', turned ? t : b]
    ])
      s.setProperty(name, v)
    this.el.classList.toggle('turned', !!turned)
    this.tall = H > W && H > 560 // half an upright phone is a little higher than it is wide, but far too low for what is laid out below one another there
    this.slim = W < 620 && H >= LOW && !this.tall
    this.el.classList.toggle('tall', this.tall)
    this.el.classList.toggle('slim', this.slim)
    this.el.classList.toggle('low', H < LOW)
    this.hud.fit()
  }
  open(seat, map) {
    this.el.style.setProperty('--mine', hex(seat.crayon))
    this.hud.open(seat)
    this.tool.open(seat)
    if (seat.phase === 'intro') this.hud.title(map)
    else this.hud.el.classList.add('ready')
    this.grip = undefined
    this.tell('')
  }
  tell(html, cls = '') {
    this.tip.className = 'tip on ' + cls + (html ? ' live' : '')
    this.el.classList.toggle('hurry', cls === 'late')
    if (html) this.tip.innerHTML = html
  }
  frame(dt, seat, grip) {
    if (grip !== this.grip) {
      this.grip = grip
      const touch = grip ? grip.name === 'touch' : coarse.matches
      this.el.classList.toggle('thumbed', touch)
      this.thumbs.show(touch)
      const key = this.hud.el.querySelector('.rub u')
      key.textContent = UNDO[grip?.name] || ''
      key.parentNode.style.visibility = grip ? '' : 'hidden' // nobody there, nothing to press
      clearTimeout(this.later)
      if (!grip) this.tell(coarse.matches ? '<b>two thumbs here</b>' : `<b>come and draw</b>${JOIN[this.k]}, or a game pad`)
      else {
        this.tell(`hold ${K(DRIFT[grip.name])} in the bends`)
        this.later = setTimeout(() => this.tell(''), 4200)
      }
    }
    this.hud.frame(dt, seat)
    this.tool.frame(dt, seat)
    const key = TOOL[grip?.name] || 'E'
    if (this.tool.key.textContent !== key) this.tool.key.textContent = key
    this.thumbs.frame(dt)
  }
  /** The other one is holding UNDO. */
  ask(on) {
    this.el.classList.toggle('asked', on)
    clearTimeout(this.later)
    this.tell(on ? `<b>undo?</b>then hold ${K(UNDO[this.grip?.name] || 'UNDO')} too` : '', 'asks')
  }
}

export class Two {
  constructor(ui) {
    this.ui = ui
    this.halves = [new Half(ui, 0), new Half(ui, 1)]
    this.spine = el('div', 'll spine')
    ui.root.before(...this.halves.map((h) => h.el), this.spine)
  }
  /** A drive for two begins, or begins again. */
  open(S) {
    this.S = S
    clearInterval(this.beat)
    const from = this.ui.root.style
    this.halves.forEach((h, k) => {
      for (const c of COLOURS) h.el.style.setProperty(c, from.getPropertyValue(c))
      h.el.dataset.medium = this.ui.root.dataset.medium
      this.ui.game.hands.touch(k, h.touch)
    })
    for (const c of COLOURS) this.spine.style.setProperty(c, from.getPropertyValue(c))
    this.fit()
    this.halves.forEach((h, k) => h.open(S.seats[k], S.map))
    this.ui.root.classList.add('two')
    this.show(true)
    this.beat = setInterval(() => {
      if (!this.ui.still) for (const h of this.halves) h.el.dataset.b = ((+h.el.dataset.b || 0) + 1) % 3
    }, 125)
  }
  close() {
    clearInterval(this.beat)
    this.show(false)
    this.ui.root.classList.remove('two', 'piled')
    for (const h of this.halves) {
      h.hud.close()
      h.tool.close()
      h.thumbs.show(false)
    }
  }
  dispose() {
    this.close()
    for (const e of [...this.halves.map((h) => h.el), this.spine]) e.remove()
  }
  /** The flip-book and the finished page want the whole screen. */
  show(on) {
    for (const e of [...this.halves.map((h) => h.el), this.spine]) e.classList.toggle('away', !on)
  }
  fit() {
    const H = this.S.halves,
      piled = H[0].w > 0.75
    for (const e of [this.ui.root, ...this.halves.map((h) => h.el)]) e.classList.toggle('piled', piled)
    this.halves.forEach((h, k) => h.fit(H[k]))
    this._spine(piled)
  }
  /** Where the halves meet lies a strip of blank paper. With the page to be won, a crayon comes in from each end. In a race both run along it, one above the other, from the start to the line. */
  _spine(piled) {
    const s = this.spine.style,
      W = piled ? innerWidth : Math.min(innerWidth * 0.46, 620),
      high = piled ? 20 : 22,
      r = rnd(71),
      zig = []
    for (let x = -4, i = 0; x < W + 8; x += 4.6, i++) zig.push([x + r() * 1.5, i % 2 ? 4 + r() * 2.5 : high - 4 - r() * 2.5])
    Object.assign(s, {
      left: (innerWidth - W) / 2 + 'px',
      top: piled ? innerHeight / 2 - high / 2 + 'px' : 'calc(env(safe-area-inset-top, 0px) + 6px)',
      width: W + 'px',
      height: high + 'px'
    })
    const race = this.S.mode === 'race',
      wax = (k) =>
        `<path class="wax" style="stroke:${hex(this.S.seats[k].crayon)}" d="${curve(race ? zig.map(([x, y]) => [x, high * (k ? 0.66 : 0.34) + (y - high / 2) * 0.3]) : zig)}"/>`
    this.spine.dataset.count = race ? 'line' : 'page'
    this.spine.innerHTML = `<svg ${NS} viewBox="0 0 ${W} ${high}"><path class="paper" d="${area(0, 0, W, high, r, 1.2)}"/><g class="lane">${wax(0)}${wax(1)}</g><path class="pen" d="${line(0, 1, W, 1, r, { over: 4 })}${line(0, high - 1, W, high - 1, r, { over: 4 })}${piled ? '' : line(0, 0, 0, high, r, { over: 3 }) + line(W, 0, W, high, r, { over: 3 })}"/></svg>`
    this.wax = [...this.spine.querySelectorAll('.wax')]
    this.shown = []
    this.shares()
  }
  shares() {
    const S = this.S,
      race = S.mode === 'race'
    this.wax.forEach((p, k) => {
      const v = Math.round((race ? S.cars[k].prog / (S.laps * S.L) : S.shares.share(k)) * 400) / 4,
        rest = 100 - Math.min(100, Math.max(0, v))
      if (this.shown[k] === v) return
      this.shown[k] = v
      p.style.clipPath = k && !race ? `inset(-4px -4px -4px ${rest}%)` : `inset(-4px ${rest}% -4px -4px)`
    })
  }
  frame(dt) {
    const S = this.S,
      at = this.ui.game.hands.at
    this.halves.forEach((h, k) => h.frame(dt, S.seats[k], at[k]))
    // the second one home sees how long there is left
    const left = S.left === null || S.done ? null : Math.ceil(S.left)
    if (left !== this.left) {
      this.left = left
      if (left !== null && left < 26) this.halves.find((h, k) => !S.seats[k].done)?.tell(`<b>${left}</b>`, 'late')
    }
    if ((this.n = (this.n || 0) + 1) % 8 === 0) this.shares()
  }
  /** What the session has to say. S: the seat it concerns, or the whole session. False: that is for the big interface. */
  event(name, d, S) {
    const one = S && Object.hasOwn(S, 'me') && S !== this.S ? this.halves[S.me] : null,
      on = one ? [one] : this.halves
    switch (name) {
      case 'halves':
        this.fit()
        return true
      case 'count':
        for (const h of on) h.hud.count(d)
        this.ui.sound(d ? 'count' : 'go')
        return true
      case 'undo':
        for (const h of on) {
          h.ask(false)
          h.hud.say('undo', 'mid2 rub2', 900)
        }
        return true
      case 'ask':
        one.ask(d.on)
        return true
      case 'home':
        one.hud.say(PLACE[d.place], 'count go', 2600)
        this.ui.sound('star')
        this.halves[1 - one.k].tell(`<b>${PLACE[d.place]} is taken</b>half a minute more`, 'late')
        return true
      case 'pop':
        one?.hud.pop(d, S)
        return true
      case 'mult':
      case 'bank':
      case 'held':
      case 'smudge':
      case 'dent':
        one?.hud[name](d)
        return true
      case 'gold':
        one?.hud.gold(d.on)
        return true
      case 'lap':
        one?.hud.lap(d, S)
        return true
      case 'finale':
        one?.hud.wakes(d, S)
        return true
      case 'nib':
        one?.hud.nib(d, false)
        return true
      case 'tool':
      case 'warn':
      case 'hurt':
        one?.tool.event(name, d)
        return true
      case 'pause':
      case 'resume':
        for (const h of on) {
          h.el.classList.toggle('halted', name === 'pause')
          h.touch.release()
        }
        return false
      case 'flip':
        if (!d.end) this.show(!d.on)
        return false
    }
    return false
  }
  /** The last word, to each of them. */
  finish(r) {
    this.halves.forEach((h, k) => {
      const mine = r.two[k],
        share = Math.round(mine.share * 100) + ' %'
      h.tell('')
      h.hud.say(
        r.mode === 'race' ? PLACE[mine.place] : r.mode === 'free' ? 'pencils <br>down' : r.won < 0 ? "it's a <br>draw" : share,
        'count go',
        2400
      )
    })
  }
}
const PLACE = ['', 'first', 'second', 'third', 'fourth', 'fifth']
