// The list: everything there is, as small pictures on one wall, all of them on one screen. For people in a hurry, for screen readers, and for machines on which the museum is too much.
// Whoever picks a picture stands in front of it (front.js), and there is the plate, as in the museum. The more of a sheet has been coloured, the more of its picture is painted.
import './wall.css'
import { arrivals } from '../car/fleet.js'
import { feel } from '../core/feel.js'
import { file } from '../core/file.js'
import { unpackTrack } from '../core/pack.js'
import { CATALOGUE } from '../maps/catalogue.js'
import { SECRET, SHEETS } from '../maps/index.js'
import { drives, known, skyOf } from '../maps/visit.js'
import { Colouring, coloured, crayon, lettermagnet, magnet, PLASTIC, star, stick, WAX } from './crayon.js'
import { drawer, ofToday, thumb } from './draw.js'
import { dayDriven, inWords } from './draw/day.js'
import { PAPERS } from './draw/pencil.js'
import { bloom, box, button, dress, DRAW, el, hatch, hex, line, rnd } from './ink.js'
import { pinup } from './install.js'
import { got, nib } from './nibs.js'
import { crop, wordmark } from './title.js'
import { NAME } from './name.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  SHAPE = 0.7, // a picture is so much higher than wide
  SHE = 0.5 // how much of her own drawing she coloured in; the rest is for whoever drives there

/** Where the picture of a sheet is: painted, in one of its skies, or ('ink') before anybody has painted it. */
export const picture = (id, kind = '') => file(`./sheets/${id}${kind ? '-' + kind : ''}.webp`)
/** A picture that nobody has made yet. */
const missing = () => {
  const r = rnd(7)
  return `<svg ${NS} class="missing" viewBox="0 0 300 210"><path d="${box(8, 8, 284, 194, r)}${line(8, 8, 292, 202, r)}${line(292, 8, 8, 202, r)}"/><path d="${hatch(96, 82, 108, 44, r, { gap: 6 })}"/></svg>`
}
/** All of a sheet's picture in colour, in the sky that is asked for, or in plain daylight if nobody has painted that one yet. */
export function painted(id, sky = '') {
  const i = el('img')
  i.alt = ''
  i.draggable = false
  i.decoding = 'async'
  i.onerror = () => {
    if (!i.src.endsWith(`${id}.webp`)) i.src = picture(id)
    else i.replaceWith(el('i', 'none', missing()))
  }
  i.src = picture(id, sky)
  return i
}

export class Wall {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen wall')
    for (const n of ['pointerdown', 'click'])
      this.el.addEventListener(
        n,
        (e) => {
          if (this.party && n === 'pointerdown') this.wake()
          if (!this.party && performance.now() - (this.over || 0) > 350) return
          e.stopPropagation()
          e.preventDefault()
        },
        true
      )
    const top = el('div', 'above'),
      word = (text, go, cls = '', label = '') => button(`<b>${text}</b>`, go, { kind: 'bare', cls: 'signpost ' + cls, label })
    this.museum = word('← museum', () => ui.enter(), 'door2', 'To the museum')
    this.mark = el('div', 'mark')
    this.mark.setAttribute('role', 'img')
    this.mark.setAttribute('aria-label', NAME.join(' '))
    this.mark.innerHTML = wordmark([NAME.join(' ')], { seed: 5 })
    this.garage = word('garage', () => ui.garage())
    const right = el('div', 'right')
    right.append(
      this.garage,
      word('settings', () => ui.settings())
    )
    top.append(this.museum, this.mark, right)
    this.hang = el('div', 'hang')
    this.hang.setAttribute('role', 'group')
    this.hang.setAttribute('aria-label', 'All the sheets')
    const low = el('div', 'below')
    this.little = button(crayon('little hands', { seed: 6 }), () => ui.show('hands', {}, true), {
      kind: 'bare',
      cls: 'hands',
      label: 'Little hands: for somebody who is four'
    })
    this.pin = pinup(ui)
    low.append(this.little, this.pin)
    this.el.append(top, this.hang, low)
    this.cells = []
  }
  // ---- what hangs there
  open() {
    const u = this.ui,
      L = u.game.sheets,
      key = L.join()
    this.pin.draw()
    if (this.hung !== key) {
      this.reset()
      this.hung = key
      for (const id of SHEETS) this.cells.push(this._sheet(id))
      this.day = this._day()
      this.own = this._own()
      if (L.includes(SECRET)) this.cells.push((this.kid = this._fridge()))
    }
    this._lure(L)
    this.fill()
    this.fit()
    if (this.kid && u.news) {
      this.debut()
      return null
    }
    return (this.cells.find((c) => c.id === u.game.set.last) || this.cells[0]).b
  }
  reset() {
    this._enough()
    this.cells = []
    this.hung = ''
    this.kid = null
    this.hang.textContent = ''
  }
  close() {
    this._enough()
  }
  back() {
    return this.ui.shut()
  }
  /** One picture with a name under it. */
  _cell(name, go, cls = '') {
    const b = button(`<span class="pic"></span><b class="nm"></b>`, go, { kind: 'bare', cls: 'cell ' + cls, label: name, ring: DRAW.frame })
    b.querySelector('.nm').textContent = name
    this.hang.append(b)
    return b
  }
  _sheet(id) {
    const c = CATALOGUE[id],
      b = this._cell(c.name, () => this.ui.stand(id)),
      pic = b.querySelector('.pic')
    pic.innerHTML = '<span class="layers"></span><span class="five"></span>'
    dress(pic, (w, h, r) => `<path class="pen" d="${box(0, 0, w, h, r, { over: 5, wob: 0.8, twice: 0.3 })}"/>`, { over: true, cls: 'edge' })
    b.style.setProperty('--tilt', (rnd(id.length * 7 + id.charCodeAt(0))() - 0.5) * 1.8 + 'deg')
    return { id, b, pic, layers: pic.querySelector('.layers') }
  }
  /** Today's line, the same for everybody. */
  _day() {
    const b = this._cell('today', () => this.ui.draw({ day: true }), 'paper day'),
      pic = b.querySelector('.pic')
    dress(pic, DRAW.note({ shade: 0, tint: 'var(--t2)' }))
    return { b, pic }
  }
  /** A sheet that is still empty, or the last thing drawn on it. */
  _own() {
    const b = this._cell('your own', () => this.ui.draw(), 'paper own'),
      pic = b.querySelector('.pic')
    dress(pic, DRAW.note({ shade: 0 }))
    return { b, pic }
  }
  fill() {
    const set = this.ui.game.set
    for (const c of this.cells) {
      const sky = skyOf(set, c.id),
        cover = Math.round((set.coverage[c.id] || 0) * 40) / 40,
        key = sky + cover
      if (c.key !== key) {
        c.key = key
        if (c.id === SECRET) c.b.style.setProperty('--wet', cover > 0.96 ? 'none' : `url(${coloured(SHE + (1 - SHE) * cover, 8)})`)
        else this._paint(c, sky, cover)
      }
      const n = got(set, c.id)
      if (c.n !== n) {
        c.n = n
        c.b.querySelector('.five').innerHTML = Array.from({ length: n }, () => nib(true)).join('')
      }
      c.b.classList.toggle('new', !!drives(set) && !known(set, c.id) && c.id !== SECRET)
      c.b.setAttribute('aria-label', `${CATALOGUE[c.id].name}. ${n} of 5 gold nibs found`)
    }
    if (this.kid) this._praise()
    ofToday()
      .then((q) => {
        if (this.day.id === q.id) return
        this.day.id = q.id
        this._line(this.day.pic, q.id)
        this.day.b.setAttribute('aria-label', `The sheet of the day, ${inWords(q.key)}: ${q.title}`)
      })
      .catch(() => {})
    const mine = drawer().find((id) => !dayDriven(id)) // today's sheet has a place of its own
    if (mine !== this.own.id) {
      this.own.id = mine
      this._line(this.own.pic, mine)
    }
    if (mine === undefined && !this.own.pic.querySelector('.blank')) {
      const r = rnd(31)
      this.own.pic.insertAdjacentHTML(
        'beforeend',
        `<svg ${NS} class="blank" viewBox="0 0 100 70"><path class="trail" d="M16 48C26 20 38 22 44 38S62 58 78 26"/><g transform="translate(78 26) rotate(28)"><path class="wood" d="M0 0L-4-9L-4-34L4-34L4-9Z"/><path d="M0 0L-4-9L-4-34L4-34L4-9ZM-4-9Q0-12 4-9${line(-4, -28, 4, -28, r)}"/></g></svg>`
      )
    }
    const news = arrivals(set) > 0
    this.garage.classList.toggle('new', news)
    this.garage.setAttribute('aria-label', news ? 'Garage. There is somebody new' : 'Garage')
  }
  /** Ink first, and as much of the colour as has been driven into it. In any other sky the picture is all there: that is what one is to see. */
  _paint(c, sky, cover) {
    const all = [painted(c.id, sky)]
    if (!sky && cover < 0.96) {
      const ink = painted(c.id, 'ink')
      ink.onerror = () => ink.remove()
      ink.onload = () => c.b.style.setProperty('--wet', `url(${bloom(cover, c.id.charCodeAt(1))})`)
      all.unshift(ink)
    }
    c.b.style.setProperty('--wet', 'none')
    all.at(-1).className = 'wet'
    c.layers.replaceChildren(...all)
  }
  /** Somebody's line, on the paper and in the ink it was drawn with. */
  _line(pic, id) {
    pic.querySelector('.blank')?.remove()
    pic.querySelector('.drawn')?.remove()
    const q = id && unpackTrack(id)
    if (!q) return
    const P = PAPERS[q.style] || PAPERS[0],
      e = el('span', 'drawn', thumb(q.steps, 100, 70))
    e.style.setProperty('--lead', hex(P.ink))
    pic.style.setProperty('--slip', hex(P.paper))
    pic.append(e)
  }
  /** From five nibs on there is a magnet at the end of the wall, and from ten another. They hold nothing. */
  _lure(L) {
    this.hang.querySelector('.lure')?.remove()
    const set = this.ui.game.set,
      n = SHEETS.reduce((s, id) => s + got(set, id), 0)
    if (L.includes(SECRET) || n < 5) return
    const e = el('div', 'lure', magnet(PLASTIC.red, 'one') + (n >= 10 ? magnet(PLASTIC.yellow, 'two') : ''))
    e.setAttribute('aria-hidden', 'true')
    this.hang.append(e)
  }

  /** As large as the wall allows, all of them. */
  fit() {
    crop(this.mark)
    const H = this.hang,
      n = H.children.length,
      W = H.clientWidth,
      T = H.clientHeight,
      em = parseFloat(getComputedStyle(H).fontSize) || 16,
      across = em * 1.5,
      down = em * 0.75,
      name = em * 1.95
    if (!n || !W) return
    let best = { w: 0, c: 1 }
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c),
        w = Math.min((W - across * (c - 1)) / c, ((T - down * (r - 1)) / r - name) / SHAPE)
      if (w > best.w) best = { w, c }
    }
    H.style.setProperty('--cols', best.c)
    H.style.setProperty('--wide', Math.floor(best.w) + 'px')
  }

  // ---- the fridge
  /** A real door, and her drawing on it under two magnets. */
  _door() {
    const D = el('span', 'fridge', '<i class="grip"></i><span class="leaf"><span class="layers"></span></span>')
    D.querySelector('.layers').append(painted(SECRET, 'ink'), painted(SECRET))
    D.querySelector('.layers').lastChild.className = 'wet'
    D.insertAdjacentHTML(
      'beforeend',
      magnet(PLASTIC.red, 'm1') +
        magnet(PLASTIC.yellow, 'm2') +
        lettermagnet('R', PLASTIC.blue, 'm3') +
        lettermagnet('4', PLASTIC.green, 'm4')
    )
    return D
  }
  _fridge() {
    const b = this._cell(CATALOGUE[SECRET].name, () => this.ui.stand(SECRET), 'kid')
    b.querySelector('.pic').append(this._door())
    b.querySelector('.pic').insertAdjacentHTML('beforeend', '<span class="five"></span>')
    b.querySelector('.nm').innerHTML = crayon(CATALOGUE[SECRET].name, { seed: 4 })
    return { id: SECRET, b }
  }
  /** Her sheet is marked with a star, in her own words. */
  _praise() {
    const { b } = this.kid,
      set = this.ui.game.set,
      best = Object.keys(set.stamps)
        .filter((k) => k.startsWith(SECRET + ':'))
        .map((k) => set.stamps[k]),
      word = best.length ? CATALOGUE[SECRET].stamps[Math.min(...best)] : 'new'
    if (this.kid.word === word) return
    this.kid.word = word
    b.querySelector('.fresh')?.remove()
    b.querySelector('.pic').append(
      el('span', 'fresh', star() + crayon(word, { seed: 5 + word.length, colours: word === 'new' ? [WAX[0]] : [WAX[1], WAX[0], WAX[3]] }))
    )
  }
  /** Any key or tap during the ceremony: let it be over. */
  wake() {
    const P = this.party
    if (!P) return false
    if (P.hurry) return true
    P.hurry = true
    for (const f of P.waits.splice(0)) f()
    for (const a of P.anims)
      try {
        a.finish()
      } catch {
        /* one that never ends */
      }
    return true
  }
  _enough() {
    if (!this.party) return
    this.wake()
    this.party = null
    this.over = performance.now()
    this.stage?.remove()
    this.stage = null
    this.el.classList.remove('feast')
    this.kid?.b.classList.remove('away')
    this.hang.querySelectorAll('.lent').forEach((e) => e.classList.remove('lent'))
  }
  /**
   * Fifteen nibs' worth. They leave the three pictures they were found on and gather, a fridge comes in with a blank sheet on it, they go into the paper, and somebody small draws the picture.
   * Then it takes its place at the end of the wall. Seven seconds; a tap ends it.
   */
  async debut() {
    const u = this.ui,
      set = u.game.set,
      cell = this.kid.b,
      P = (this.party = { hurry: u.still, waits: [], anims: [] }),
      on = () => this.party === P,
      wait = (ms) =>
        P.hurry
          ? null
          : new Promise((ok) => {
              const t = setTimeout(ok, ms)
              P.waits.push(() => {
                clearTimeout(t)
                ok()
              })
            }),
      play = (e, frames, o) => {
        const a = e.animate(frames, { fill: 'both', ...o })
        P.anims.push(a)
        if (P.hurry)
          try {
            a.finish()
          } catch {
            /* fine */
          }
        return a
      },
      W = innerWidth,
      H = innerHeight,
      r = rnd(15),
      stage = (this.stage = el('div', 'stage')),
      door = this._door(),
      name = el('b', 'nm', crayon(CATALOGUE[SECRET].name, { seed: 4 })),
      big = el('div', 'big')
    big.append(door, name)
    stage.style.setProperty('--hers', `url(${coloured(SHE, 8)})`)
    stage.append(big)
    this.el.append(stage)
    this.el.classList.add('feast')
    cell.classList.add('away')
    big.classList.add('blank')
    u.tell('All fifteen gold nibs. Another sheet has turned up.')
    const [ink, wet] = door.querySelectorAll('img')
    await Promise.all([ink, wet].map((i) => i.decode?.().catch(() => {})))
    await wait(450)
    if (!on()) return
    // the nibs leave their pictures and gather in the middle
    const R = Math.min(W, H),
      cloud = (j, a) => [
        W * 0.5 + Math.cos((j / 15) * 6.283 + a) * R * (0.2 + 0.05 * (j % 3)),
        H * 0.46 + Math.sin((j / 15) * 6.283 + a) * R * (0.17 + 0.04 * (j % 3))
      ],
      T = ([x, y], q, k) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${q}deg) scale(${k})`,
      N = [...this.hang.querySelectorAll('.cell:not(.kid) .nibby')].slice(0, 15).map((home, j) => {
        const q = home.getBoundingClientRect(),
          e = el('i', 'flyer', nib(true))
        stage.append(e)
        home.classList.add('lent')
        play(
          e,
          [
            { transform: T([q.left, q.top], 0, 1), opacity: 1 },
            { transform: T(cloud(j, 0), 200 + j * 20, 1.7), opacity: 1, offset: 0.55, easing: 'linear' },
            { transform: T(cloud(j, 1.1), 420 + j * 20, 1.8), opacity: 1 }
          ],
          { duration: 1500, delay: j * 32, easing: 'cubic-bezier(.3,.1,.3,1)' }
        )
        return e
      })
    u.sound('whoosh')
    await wait(620)
    if (!on()) return
    // the fridge
    big.classList.add('in')
    play(
      big,
      [{ transform: 'translateX(120vw)' }, { transform: 'translateX(0)', offset: 0.8, easing: 'ease-out' }, { transform: 'none' }],
      {
        duration: 860,
        easing: 'cubic-bezier(.3,.5,.3,1)'
      }
    )
    await wait(690)
    if (!on()) return
    u.game.save({ seen: { ...set.seen, fridge: 1 } })
    u.sound('stamp')
    if (!P.hurry)
      play(
        stage,
        [{ transform: 'none' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'none' }],
        { duration: 200, fill: 'none' }
      )
    await wait(420)
    if (!on()) return
    // one after another they go into the paper
    const leaf = door.querySelector('.leaf'),
      q = leaf.getBoundingClientRect()
    N.forEach((e, j) =>
      play(
        e,
        [
          { transform: T(cloud(j, 1.1), 420 + j * 20, 1.8), opacity: 1 },
          {
            transform: T([q.left + q.width * (0.15 + 0.7 * r()), q.top + q.height * (0.2 + 0.6 * r())], 760, 0.7),
            opacity: 1,
            offset: 0.92
          },
          { transform: T([q.left + q.width * 0.5, q.top + q.height * 0.5], 780, 0.2), opacity: 0 }
        ],
        { duration: 420, delay: j * 38, easing: 'cubic-bezier(.6,0,.8,.5)' }
      )
    )
    u.sound('nib')
    await wait(520)
    if (!on()) return
    // and somebody draws
    const cv = el('canvas', 'doing'),
      tip = el('i', 'tip-of-wax', stick(WAX[0]))
    cv.width = 720
    cv.height = 504
    leaf.append(cv, tip)
    await new Promise((ok) => {
      const C = new Colouring(cv, ink, wet),
        t0 = performance.now()
      let said = 0,
        was = -1
      const step = () => {
        if (!on()) return ok()
        const s = (performance.now() - t0) / 1000,
          end = 1 + SHE,
          t = P.hurry ? end : s < 1.3 ? s / 1.3 : 1 + (s - 1.3) / 2,
          [x, y] = C.to(Math.min(end, t)),
          k = Math.floor(t * 5) % WAX.length
        if (k !== was) {
          was = k
          tip.innerHTML = stick(WAX[k])
        }
        tip.style.left = x * 100 + '%'
        tip.style.top = y * 100 + '%'
        if (s > said && !P.hurry) {
          said = s + 0.27
          u.sound('draw')
        }
        if (t >= end) return ok()
        requestAnimationFrame(step)
      }
      step()
    })
    if (!on()) return
    tip.remove()
    big.classList.remove('blank')
    cv.remove()
    // her name for it, letter by letter
    const L = [...name.querySelectorAll('path')]
    if (!P.hurry) L.forEach((e, i) => play(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: i * 42 }))
    big.classList.add('named2')
    u.sound('draw')
    await wait(L.length * 42 + 700)
    if (!on()) return
    // to its place at the end of the wall
    const to = cell.querySelector('.fridge').getBoundingClientRect(),
      from = door.getBoundingClientRect()
    u.sound('whoosh')
    play(
      big,
      [
        { transform: 'none', transformOrigin: '0 0' },
        {
          transform: `translate(${(to.left - from.left).toFixed(1)}px,${(to.top - from.top).toFixed(1)}px) scale(${(to.width / from.width).toFixed(4)})`,
          transformOrigin: '0 0'
        }
      ],
      { duration: 520, easing: 'cubic-bezier(.5,.1,.3,1)' }
    )
    await wait(530)
    if (!on()) return
    u.sound('stamp')
    u.sound('cheer')
    feel('nib')
    P.hurry = true
    this._enough()
    u.nav.use(this.el, cell)
  }
}
