// The drawing table: a blank sheet, a pencil, and a small car that already drives along the line while you draw it. Lift the pencil, and the line eases itself into a road; press DRAW IT, and you are on it.
import './draw.css'
import { hashStr } from '../core/math.js'
import { LETTERS, packTrack, unpackTrack } from '../core/pack.js'
import { remember } from '../maps/drawn.js'
import { today } from '../maps/drawn/daily.js'
import { measure, plan as planHere, settle, trace, walk } from '../maps/drawn/line.js'
import { MOODS, STYLES, weathers } from '../maps/drawn/styles.js'
import { title as baptise } from '../maps/drawn/titles.js'
import { lay } from '../maps/drawn/track.js'
import { buildSheet } from '../maps/index.js'
import { carton } from './crayon.js'
import { lean } from './draw/arrive.js'
import { dayDriven, doneToday, inWords, keepDay, keepSheet, report, sheetKept, squares } from './draw/day.js'
import { DOODLES, PAPERS, SKY, Table } from './draw/pencil.js'
import { button, clock, curve, el, num, rnd, width } from './ink.js'

const KEPT = 'loose-lines-tracks',
  MOST = 48,
  CRAYONS = 3, // the number of the paper that does not lie about: it comes with a box of crayons, and the box belongs to somebody
  smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

// ---- somebody who works things out in the next room
let worker = null,
  asked = 0
const waiting = new Map()
/** what: { steps } or { day }. Comes back as a promise. Without workers it is worked out here, and the car stands still for a moment. */
function ask(what) {
  const here = async () => {
    if (what.day) return (await import('../maps/drawn/daily.js')).sheetOf(what.day)
    const p = planHere(what.steps),
      frames = []
    settle(p.Q, p.L, { show: frames })
    return { ...p, frames }
  }
  try {
    worker ||= new Worker(new URL('../maps/drawn/planner.js', import.meta.url), { type: 'module' })
  } catch {
    return here()
  }
  return new Promise((ok, no) => {
    const k = ++asked
    waiting.set(k, [ok, no])
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.k)
      waiting.delete(data.k)
      if (w) data.error ? w[1](new Error(data.error)) : w[0](data.v)
    }
    worker.onerror = () => {
      worker = null
      for (const w of waiting.values()) w[1](new Error('nobody there'))
      waiting.clear()
    }
    worker.postMessage({ k, ...what })
  }).catch(here)
}

/** The sheet of the day: { key, id, title, style }. It takes a moment to work out, and is kept until tomorrow. */
export async function ofToday() {
  const key = today()
  return sheetKept(key) || keepSheet(key, await ask({ day: key }))
}
// ---- the drawer: every track you have driven, on this device and nowhere else
export const drawer = () => {
  try {
    return JSON.parse(localStorage.getItem(KEPT) || '[]').filter((id) => typeof id === 'string')
  } catch {
    return []
  }
}
const put = (list) => {
  try {
    localStorage.setItem(KEPT, JSON.stringify(list.slice(0, MOST)))
  } catch {
    /* private mode: the drawer has no bottom */
  }
}
const sameLine = (a, b) => {
  const p = unpackTrack(a),
    q = unpackTrack(b)
  return !!p && !!q && p.steps.join() === q.steps.join()
}
/** On top of the pile. The same line under another name or on other paper takes the place of the old one. */
const keep = (id) => put([id, ...drawer().filter((o) => o !== id && !sameLine(o, id))])
/** The address of a track. All of it is after the #, so no server ever hears of it. */
export const address = (id) => location.origin + location.pathname + '#track=' + id
/** Did the address ask for the table? { track }, { day }, {} for a blank sheet, or null. Or did it bring somebody's lap? { line } */
export function invited() {
  let h = location.hash.slice(1)
  try {
    h = decodeURIComponent(h) // some programs for messages write a dash as %2D
  } catch {
    /* it is broken, or it is not ours: whatever it is, the game starts */
  }
  if (h.startsWith('track=')) return { track: h.slice(6) }
  if (h.startsWith('line=')) return { line: h.slice(5) } // a lap to be beaten (line.js)
  if (h === 'day') return { day: true }
  return h === 'draw' || new URLSearchParams(location.search).has('draw') ? {} : null
}
/** Hand some words over: the share sheet on phones, the clipboard everywhere else. Returns what to say about it: nothing if the phone has asked where to send it. */
export async function pass(text, url = '') {
  const all = url ? text + '\n' + url : text
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share(url ? { text, url } : { text })
      return ''
    }
  } catch (e) {
    if (e.name === 'AbortError') return ''
  }
  try {
    await navigator.clipboard.writeText(all)
  } catch {
    // an address without https has no clipboard, but it still knows the oldest way of copying
    const t = el('textarea')
    t.value = all
    t.style.cssText = 'position:fixed;opacity:0'
    document.body.append(t)
    t.select()
    const ok = document.execCommand('copy')
    t.remove()
    if (!ok) return url || text
  }
  return 'copied. paste it anywhere'
}
/** A line as a small picture. */
export const thumb = (steps, w = 64, h = 44) => {
  const P = walk(steps),
    x = P.map((p) => p[0]),
    y = P.map((p) => p[1]),
    a = Math.min(...x),
    b = Math.min(...y),
    k = Math.min((w - 8) / (Math.max(...x) - a || 1), (h - 8) / (Math.max(...y) - b || 1)),
    ox = (w - (Math.max(...x) - a) * k) / 2,
    oy = (h - (Math.max(...y) - b) * k) / 2
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${curve(P.map(([u, v]) => [ox + (u - a) * k, oy + (v - b) * k]))}"/></svg>`
}

const rgb = (c) => `rgb(${c >> 16} ${(c >> 8) & 255} ${c & 255})`,
  /** Give a scrap of paper its colours. */
  inks = (e, P) => {
    e.style.setProperty('--scrap', rgb(P.paper))
    e.style.setProperty('--line', rgb(P.ink))
  }
/** A blank sheet from edge to edge: its middle is in the middle of the window, and 1 is the shorter side. */
const whole = () => ({ x: innerWidth / 2, y: innerHeight / 2, k: Math.min(innerWidth, innerHeight) })

export class Draw {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen draw')
    this.table = new Table(this.el)
    this.style = 0
    this.mood = 0 // the weather, see MOODS
    this.mode = 'race'
    this.strokes = []
    this.recipe = null // of a track that was not drawn here: from a link, the drawer or the day
    this.past = [] // drawings that were on the table before this one, for Undo
    this.state = 'blank'
    this.name = ''
    this.t = 0
    const top = el('div', 'brow')
    top.append(button('<b>←</b>', () => ui.back(), { cls: 'backbtn', kind: 'bare', label: 'Back' }))
    this.head = el('label', 'named')
    this.input = el('input')
    Object.assign(this.input, { type: 'text', maxLength: LETTERS, spellcheck: false, autocomplete: 'off' })
    this.input.setAttribute('enterkeyhint', 'done')
    this.input.setAttribute('aria-label', 'Name of the track')
    this.input.oninput = () => {
      if (/[<>]/.test(this.input.value)) this.input.value = this.input.value.replace(/[<>]/g, '') // see tidy() in core/pack.js
      this.name = this.input.value
      this.sign()
      this.ahead(650)
    }
    this.facts = el('p', 'facts')
    this.head.append(this.input, this.facts)
    top.append(this.head)
    this.hint = el('div', 'hint', '<b class="boil">draw a line</b><span>any line at all. it will be a road</span>')
    // the pile of papers
    this.pile = el('div', 'papers')
    this.pile.setAttribute('role', 'group')
    this.pile.setAttribute('aria-label', 'Paper')
    this.sheets = PAPERS.map((p, i) => {
      const b = button(
        `<i class="scrap">${'<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M6 29C14 6 24 6 27 20S42 35 54 9"/></svg>'}</i><small>${p.name}</small>`,
        () => this.paper(i),
        {
          cls: 'scrapbtn',
          kind: 'bare',
          label: `${STYLES[i].name} paper`
        }
      )
      inks(b, p)
      b.style.setProperty('--wide', p.w > 8 ? 6 : 2.6)
      if (i === CRAYONS) b.querySelector('.scrap').insertAdjacentHTML('beforeend', carton('mine'))
      this.pile.append(b)
      return b
    })
    this.sky = button('<i class="scrap"></i><small></small>', () => this.weather(), { cls: 'scrapbtn sky', kind: 'bare' })
    this.pile.append(this.sky)
    // what one can do with a road
    this.deeds = el('div', 'deeds')
    this.doit = button('<b class="boil">Drive it</b>', () => this.drive(), { cls: 'doit', tint: 'var(--t1)' })
    this.sendit = button('<b>Send</b>', () => this.send(), { cls: 'small', label: 'Send this track' })
    this.blank = button('<b>Blank sheet</b>', () => this.fresh(true), { cls: 'small' })
    this.oops = button('<b>Undo</b>', () => this.undo(), { cls: 'small', label: 'Back to what was there before' })
    const row = el('div', 'row')
    row.append(this.sendit, this.oops, this.blank)
    this.deeds.append(this.doit, row)
    // what lies beside a blank sheet
    this.beside = el('div', 'beside')
    this.day = button('<b>Sheet of the day</b><small>…</small>', () => this.openDay(), { cls: 'daybtn', tint: 'var(--t2)' })
    this.shelf = button('<b>Your drawer</b><small></small>', () => this.browse(true), { cls: 'drawerbtn', tint: 'var(--t4)' })
    this.beside.append(this.day, this.shelf)
    this.box = el('div', 'box')
    this.box.setAttribute('role', 'list')
    this.note = el('div', 'note')
    this.note.setAttribute('role', 'status')
    this.el.append(top, this.hint, this.beside, this.pile, this.deeds, this.box, this.note)
    this.listen()
  }

  // ---- as a screen (see src/ui/index.js)
  open({ track = null, day = false, mode = 'race', again = false } = {}) {
    const g = this.ui.game
    this.mode = mode
    this.live = true
    if (g.session && !g.paused) this.held = g.paused = true // nobody sees what is behind the paper
    this.table.takeBack(this.el)
    this.el.classList.remove('going')
    this.table.use(this.style)
    this.fit()
    this.mark()
    this.browse(false)
    if (this.state === 'going') this.state = 'road'
    if (again && this.state !== 'blank') {
      if (this.state === 'road') this.stand() // what lay on the table lies there still
    } else if (track) this.load(track) || this.fresh() || this.say('that address has lost a piece on the way')
    else if (day) this.openDay()
    else if (this.state === 'road') this.stand()
    else this.fresh()
    this.last = performance.now()
    cancelAnimationFrame(this.raf)
    const loop = (t) => {
      if (!this.live) return
      this.raf = requestAnimationFrame(loop)
      this.step(Math.min(0.05, (t - this.last) / 1000), t)
      this.last = t
    }
    this.raf = requestAnimationFrame(loop)
    return this.state === 'road' ? this.doit : this.day
  }
  close() {
    const g = this.ui.game
    if (this.state === 'going') return
    this.live = false
    clearTimeout(this.soon)
    clearTimeout(this.later)
    this.built = null
    if (this.held) {
      this.held = g.paused = false
      g.last = performance.now()
    }
    this.plain()
  }
  /** Take the track out of the address again: whoever loads the page anew gets the title. */
  plain() {
    if (/^#(track=|day|draw)/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search)
  }
  /** On second thoughts: the sheet that is just being made is not wanted. */
  stay() {
    if (this.state !== 'going') return
    this.ui.game.cancel()
    this.el.classList.remove('going')
    this.become('road')
  }
  back() {
    this.stay()
    if (this.el.classList.contains('browsing')) {
      this.browse(false)
      return true
    }
    if (this.ui.stack.length) return false
    this.ui.sound('back')
    if (this.ui.game.session?.mode === 'hub') {
      this.ui.hide()
      this.ui.game.resume() // back into the museum
    } else this.ui.return()
    return true
  }
  fit() {
    const T = this.table
    if (!T.size()) return
    if (this.state === 'blank') T.view = whole()
    else if (this.state === 'tracing') T.view = this.framed(this.strokes.flat())
    else if (/easing|road|going/.test(this.state)) T.view = this.goal = this.framed(this.ring)
    T.ic.style.transform = ''
    T.again(this.strokes)
    if (/road|going/.test(this.state)) T.ic.style.opacity = PAPERS[this.style].soft
    if (this.state === 'easing') this.stand()
  }
  say(t) {
    this.note.textContent = t
    this.note.classList.toggle('live', !!t)
    clearTimeout(this.hush)
    if (t) this.hush = setTimeout(() => this.note.classList.remove('live'), 4200)
  }

  /** Long names are written smaller. */
  sign() {
    this.input.style.setProperty('--em', (width((this.input.value || this.input.placeholder).toUpperCase()) + 0.8).toFixed(2))
  }

  // ---- paper and pencil
  /** May the crayons be used? She lends them to whoever has found her sheet, or has been sent something that was drawn with them. */
  get lent() {
    const g = this.ui.game
    return !!g.set.seen.crayons || g.sheets.includes('fridge')
  }
  /** Something that needs to happen only once has happened. */
  once(what) {
    const g = this.ui.game
    g.save({ seen: { ...g.set.seen, [what]: 1 } })
  }
  /** Another paper. Weather that it does not know clears up. */
  paper(i) {
    if (i === this.style || !/blank|road/.test(this.state)) return
    if (i === CRAYONS && !this.lent) {
      this.ui.sound('deny')
      return this.say('it says mine. that is not you. not yet')
    }
    this.ui.sound('page')
    this.take(i, weathers(i).includes(this.mood) ? this.mood : 0)
    if (this.state === 'road') this.stand()
  }
  /** The next sort of weather that this paper knows. */
  weather() {
    if (!/blank|road/.test(this.state)) return
    const L = weathers(this.style)
    this.ui.sound('tick')
    this.take(this.style, L[(L.indexOf(this.mood) + 1) % L.length])
    if (this.state === 'road') this.tell()
    this.ahead(650)
  }
  take(style, mood) {
    if (style === CRAYONS && !this.lent) this.once('crayons') // somebody has sent a sheet drawn with them: then the box is open for good
    this.style = style
    this.mood = mood
    this.table.use(style)
    this.mark()
  }
  mark() {
    const P = PAPERS[this.style],
      kind = MOODS[this.mood],
      name = STYLES[this.style].moods[kind]?.name || 'Fine'
    this.sheets.forEach((b, i) => {
      b.classList.toggle('chosen', i === this.style)
      b.setAttribute('aria-pressed', i === this.style)
    })
    const box = this.sheets[CRAYONS],
      { lent } = this
    box.classList.toggle('shut', !lent)
    box.classList.toggle('opening', lent && !this.ui.game.set.seen.box) // the first time, one sees the box being put aside
    box.setAttribute('aria-label', lent ? `${STYLES[CRAYONS].name} paper` : 'A box of crayons. It says: mine')
    if (lent && !this.ui.game.set.seen.box) this.once('box')
    this.el.classList.toggle('dark', !!P.dark)
    this.el.style.setProperty('--table', rgb(P.paper))
    this.el.style.setProperty('--lead', rgb(P.ink))
    this.sky.querySelector('.scrap').innerHTML = `<svg viewBox="0 0 60 40" aria-hidden="true"><path d="${SKY[kind]}"/></svg>`
    this.sky.querySelector('small').textContent = name
    this.sky.setAttribute('aria-label', `Weather: ${name}`)
  }
  /** The stationery follows the state of the drawing: blank, drawing, waiting, easing, road, going. */
  become(state) {
    if (state !== this.state) this.say('')
    this.state = state
    this.el.dataset.state = state
    this.since = this.t
  }
  fresh(loud) {
    if (loud) this.ui.sound('page')
    clearTimeout(this.soon)
    clearTimeout(this.later)
    this.shelve()
    this.table.view = whole()
    this.become('blank')
    this.offer()
    this.ghost = 0
  }
  /** Take the drawing off the table, and remember it. */
  shelve() {
    if (this.strokes.length) {
      const { strokes, recipe, name, style, mood } = this
      this.past.push({ strokes, recipe, name, style, mood, view: { ...this.table.view } })
      if (this.past.length > 12) this.past.shift()
    }
    this.strokes = []
    this.recipe = this.plan = this.ring = this.track = null
    this.name = this.input.value = ''
    this.where = 0
    this.table.skid.length = 0
    this.plants = []
    this.table.wipe()
    this.table.ic.style.transform = ''
  }
  /** What the two cards say that lie beside a blank sheet. */
  offer() {
    const n = drawer().length,
      done = doneToday(),
      key = today(),
      small = this.day.querySelector('small'),
      tell = (q) => {
        this.today = q
        if (this.state === 'blank') this.ahead(900)
        small.textContent = `${inWords(key)}: ${q.title}` + (done ? `. ${done.time ? clock(done.time, 1) : 'done'}` : '')
      }
    this.shelf.classList.toggle('none', !n)
    this.shelf.querySelector('small').textContent = n === 1 ? 'one track' : `${n} tracks`
    small.textContent = inWords(key)
    ofToday().then(tell)
  }
  listen() {
    const e = this.table.el
    let id = null,
      was = null
    const at = (v) => {
        const p = this.table.page(v.clientX, v.clientY),
          t = v.timeStamp,
          dt = was ? Math.max(1, t - was.t) : 16,
          speed = was ? Math.hypot(v.clientX - was.x, v.clientY - was.y) / dt : 0,
          s = was ? was.s + (speed - was.s) * 0.35 : speed
        was = { x: v.clientX, y: v.clientY, t, s }
        return [p[0], p[1], s, v.pointerType === 'pen' ? v.pressure : 0]
      },
      up = (v) => {
        if (v.pointerId !== id) return
        id = null
        this.lifted()
      }
    e.addEventListener('pointerdown', (v) => {
      if (id !== null || v.button || /waiting|easing|going|tracing/.test(this.state)) return
      if (this.el.classList.contains('browsing')) return this.browse(false)
      v.preventDefault()
      this.input.blur()
      id = v.pointerId
      try {
        e.setPointerCapture(id)
      } catch {
        /* fine */
      }
      clearTimeout(this.soon)
      was = null
      this.now = [at(v)]
      this.pen = 0
    })
    e.addEventListener('pointermove', (v) => {
      if (v.pointerId !== id) return
      const L = v.getCoalescedEvents?.()
      for (const q of L?.length ? L : [v]) {
        const g = this.table.glass(this.now[this.now.length - 1]),
          far = Math.hypot(q.clientX - g[0], q.clientY - g[1]),
          begun = this.strokes.includes(this.now)
        if (far < (begun ? 1.6 : 7)) continue // a finger that only rests there draws nothing
        if (!begun) this.begin()
        this.now.push(at(q))
        this.table.part(this.now, this.now.length - 1, this.now.length - 1)
      }
      // a pencil can be heard
      if (v.timeStamp - (this.pen || 0) > 250) {
        this.pen = v.timeStamp
        this.ui.sound('draw')
      }
    })
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, up)
  }
  /** The pencil moves: this is a line. On an unfinished drawing it is one more line of it; on a finished road it is a new drawing, and the old one can be had back. */
  begin() {
    if (this.state === 'road') {
      const g = this.now.map((p) => this.table.glass(p))
      this.shelve()
      this.table.view = whole()
      this.now.forEach((p, i) => ([p[0], p[1]] = this.table.page(...g[i])))
    }
    this.strokes.push(this.now)
    this.become('drawing')
  }
  length() {
    return this.strokes.reduce((s, q) => s + measure(q), 0)
  }
  lifted() {
    if (this.state !== 'drawing') return
    const l = this.length()
    if (l < 0.3) return this.say('go on. it wants to be longer')
    // a line that has come back to where it began is finished; another one may want a second stroke
    const P = this.strokes.flat(),
      open = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) / l
    this.soon = setTimeout(() => this.settle(), open < 0.12 ? 340 : 720)
  }
  /** One line back; or, if this was the only one, the drawing that was here before. */
  undo() {
    this.ui.sound('undo')
    if (this.strokes.length > 1) this.strokes.pop()
    else {
      this.strokes = []
      const q = this.past.pop()
      if (!q) return this.fresh()
      this.shelve()
      this.take(q.style, q.mood)
      Object.assign(this, { strokes: q.strokes, recipe: q.recipe, name: q.name })
      this.input.value = q.name
      this.table.view = q.view
    }
    this.table.again(this.strokes)
    this.where = Math.max(0, this.length() - 0.2)
    this.settle()
  }

  // ---- the line becomes a road
  async settle() {
    const { steps, from: a, h } = this.recipe || trace(this.strokes),
      turn = (this.turn = (this.turn || 0) + 1)
    this.become('waiting')
    const p = await this.plans(steps).catch(() => null)
    if (turn !== this.turn || !this.live) return
    if (!p) return this.fresh() || this.say('nobody can drive that. try another')
    this.steps = steps
    this.plan = p
    this.track = lay(p)
    // metres of the plan to the page
    this.place = (q) => [a[0] + (q[0] / p.metres) * h, a[1] + (q[1] / p.metres) * h]
    this.scale = h / p.metres
    this.frames = p.frames.map((f) => f.map(this.place))
    this.ring = p.P.map(this.place)
    this.first = Math.round((this.track.start / this.track.R.length) * p.P.length)
    this.from = { ...this.table.view }
    this.goal = this.framed(this.ring)
    this.input.placeholder = this.given = baptise(p, hashStr(steps.join()))
    this.sign()
    this.tell()
    this.table.skid.length = 0 // they were left on the line, which is about to move
    this.become('easing')
    this.ui.sound('whoosh')
    this.ahead()
  }
  /** The plan of a line, from the next room. Asked for once. */
  plans(steps) {
    const key = steps.join()
    if (this.asked?.key !== key) {
      const q = (this.asked = { key, plan: ask({ steps }) })
      q.plan.then((p) => {
        q.done = p
        remember(steps, p)
      })
    }
    return this.asked.plan
  }
  /** One line about the road, under its name. */
  tell() {
    const n = this.track,
      some = (k, one) => (k ? `${k} ${one}${k > 1 ? 's' : ''}` : ''),
      sky = STYLES[this.style].moods[MOODS[this.mood]]?.name.toLowerCase()
    this.facts.textContent = [
      `${num(n.R.length)} m`,
      some(this.bends(), 'bend'),
      some(n.crossings.length, 'bridge'),
      some(n.jumps.length, 'jump'),
      sky
    ]
      .filter(Boolean)
      .join(', ')
  }
  bends() {
    const R = this.track.R
    let n = 0,
      way = 0
    for (let i = 0; i < R.n; i += 2) {
      const w = Math.abs(R.k[i]) > 1 / 75 ? Math.sign(R.k[i]) : 0
      if (w && w !== way) n++
      way = w
    }
    return n
  }
  /** Where the road will stand: on the page, with room for a hand beside it. */
  stand() {
    this.table.view = this.goal = this.framed(this.ring)
    this.table.ic.style.transform = ''
    this.table.again(this.strokes)
    this.table.ic.style.opacity = PAPERS[this.style].soft
    this.become('road')
    this.sprout()
    this.tell()
    this.ahead(650)
  }
  /** The view in which these points fill what the stationery leaves free of the window: under the name and above the papers on a phone that is held upright, else between the papers and the buttons. */
  framed(P) {
    const W = innerWidth,
      H = innerHeight,
      edge = (e, side) => e.getBoundingClientRect()[side],
      top = edge(this.facts, 'bottom') + 0.05 * H,
      [l, r, t, u] =
        H > W
          ? [0.1 * W, 0.9 * W, top, edge(this.pile, 'top') - 0.05 * H]
          : [edge(this.pile, 'right') + 0.05 * W, edge(this.deeds, 'left') - 0.05 * W, top, 0.93 * H],
      x = P.map((p) => p[0]),
      y = P.map((p) => p[1]),
      a = Math.min(...x),
      b = Math.max(...x),
      c = Math.min(...y),
      d = Math.max(...y),
      k = Math.min(Math.max(60, r - l) / Math.max(0.05, b - a), Math.max(60, u - t) / Math.max(0.05, d - c)) // a phone with its keyboard out leaves next to nothing
    return { k, x: (l + r) / 2 - ((a + b) / 2) * k, y: (t + u) / 2 - ((c + d) / 2) * k }
  }
  /** Small drawings that come up beside the road by themselves, while somebody still thinks about a name. */
  sprout() {
    const r = rnd(hashStr(this.steps.join()) % 9973),
      R = this.ring,
      n = R.length,
      V = this.table.view,
      out = (8 * this.scale * V.k + 22) / V.k,
      free = (p) =>
        R.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > out * 0.92) &&
        this.plants.every((q) => Math.hypot(q.at[0] - p[0], q.at[1] - p[1]) > 44 / V.k)
    this.plants = []
    for (let i = 0; i < 90 && this.plants.length < 15; i++) {
      const j = Math.floor(r() * n),
        a = R[j],
        b = R[(j + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        s = r() < 0.5 ? -1 : 1,
        m = out * (1 + r() * 0.8),
        at = [a[0] - ((b[1] - a[1]) / l) * m * s, a[1] + ((b[0] - a[0]) / l) * m * s],
        g = this.table.glass(at)
      if (!free(at) || g[0] < 20 || g[1] < 70 || g[0] > innerWidth - 20 || g[1] > innerHeight - 20) continue
      const L = DOODLES[this.style]
      this.plants.push({
        at,
        lines: L[Math.floor(r() * L.length)],
        size: 11 + r() * 7,
        born: this.t + 0.25 + this.plants.length * 0.34,
        k: 0
      })
    }
  }

  // ---- links, the drawer, the sheet of the day
  id() {
    return packTrack({ style: this.style, steps: this.steps, title: this.name.trim() || this.given, mood: this.mood })
  }
  /** Lay a track on the table: the pencil draws it once more, by itself. */
  load(id) {
    const q = unpackTrack(id)
    if (!q || !STYLES[q.style]) return false
    this.fresh()
    this.take(q.style, q.mood)
    const P = walk(q.steps),
      x = P.map((p) => p[0]),
      y = P.map((p) => p[1]),
      big = Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)) || 1,
      h = 0.62 / big,
      o = [-((Math.max(...x) + Math.min(...x)) / 2) * h, -((Math.max(...y) + Math.min(...y)) / 2) * h],
      r = rnd(q.steps.length)
    // between the steps of the recipe the hand was round
    const fine = []
    for (let i = 0; i < P.length - 1; i++)
      for (let k = 0; k < 5; k++) {
        const t = k / 5,
          [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]
        fine.push([
          ...[0, 1].map(
            (e) =>
              o[e] +
              (h *
                (2 * b[e] +
                  (c[e] - a[e]) * t +
                  (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t +
                  (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)) /
                2
          ),
          1.1 + 0.8 * Math.sin(i * 0.4) + r() * 0.2,
          0
        ])
      }
    this.strokes = [fine]
    this.table.view = this.framed(fine)
    this.name = this.input.value = q.title
    this.recipe = { steps: q.steps, from: o, h }
    this.steps = q.steps
    this.plans(q.steps).then(() => this.ahead())
    this.drawn = 1
    this.become('tracing')
    history.replaceState(history.state, '', '#track=' + id)
    return true
  }
  async openDay() {
    this.ui.sound('page')
    this.today = await ofToday()
    if (!this.live) return // whoever asked for it has left the table
    this.load(this.today.id)
    history.replaceState(history.state, '', '#day')
  }
  browse(on) {
    this.el.classList.toggle('browsing', on)
    if (!on) return
    this.ui.sound('page')
    this.box.textContent = ''
    for (const id of drawer()) {
      const q = unpackTrack(id)
      if (!q) continue
      const P = PAPERS[q.style] || PAPERS[0],
        b = button(
          `<i class="scrap">${thumb(q.steps)}</i><em></em>`,
          () => {
            this.browse(false)
            this.ui.sound('page')
            this.load(id)
          },
          { cls: 'kept', kind: 'bare' }
        ),
        x = button(
          '<b>×</b>',
          () => {
            put(drawer().filter((o) => o !== id))
            this.ui.sound('back')
            card.remove()
            if (!drawer().length) this.browse(false)
            this.offer()
          },
          { cls: 'bin', kind: 'bare', label: `Throw “${q.title}” away` }
        ),
        card = el('div', 'card')
      b.querySelector('em').textContent = q.title // as text: it may come from anybody
      inks(b, P)
      card.setAttribute('role', 'listitem')
      card.append(b, x)
      this.box.append(card)
    }
    this.ui.nav.use(this.el, this.box.querySelector('.kept'))
  }
  async send() {
    this.ui.sound('tick')
    const id = this.id()
    keep(id)
    this.say(await pass(`I drew you a road: “${this.name.trim() || this.given}”`, address(id)))
  }

  // ---- and now for real
  /** The world of a recipe, as a promise. What is under way or done is not begun again. */
  world(id) {
    if (this.built?.id !== id) {
      const p = this.asked?.done,
        mine = p && unpackTrack(id)?.steps.join() === this.asked.key
      this.built = { id, data: buildSheet(id, undefined, mine ? { ...p, steps: unpackTrack(id).steps, frames: null } : undefined) }
    }
    return this.built.data
  }
  /** What is on the table is drawn in the background already, one thing at a time, so that nobody has to wait for it afterwards. While the table is empty that is the sheet of the day: then it is there if somebody wants it, and whoever draws in the next room is warm. */
  ahead(wait = 0) {
    clearTimeout(this.later)
    this.later = setTimeout(async () => {
      await this.built?.data.catch(() => {})
      const id = this.state === 'blank' ? this.today?.id : /tracing|easing|road/.test(this.state) && this.id()
      if (this.live && id) this.world(id).catch(() => (this.built = null))
    }, wait)
  }
  async drive() {
    if (this.state !== 'road') return
    const u = this.ui,
      g = u.game,
      id = this.id()
    keep(id)
    u.sound('sharpen')
    u.stage(true)
    u.last = id
    this.become('going')
    this.el.classList.add('going')
    this.plain()
    u.waiting(id)
    try {
      const data = await this.world(id),
        arrive = lean(() => this.seen(), u.still ? 1 : 5),
        S = await g.open(id, this.mode, { quiet: true, data, arrive })
      if (!S) {
        u.waiting()
        if (this.state === 'going') this.become('road')
        return
      }
      if (id === this.today?.id) S.map.no = 'of the day'
      this.watch(S, arrive)
      const over = this.table.handOver(g.gl.domElement, u.still)
      u.opened(id, this.mode, S)
      u.hud.el.querySelector('.sheetname')?.remove() // it is written on the gate, and nothing should stand in front of this
      u.sound('whoosh')
      await over
    } catch (e) {
      this.built = null
      this.become('road')
      return u.missed(e, { at: id === this.today?.id ? '#day' : '#track=' + id }, () => u.table())
    }
    this.built = null // it belongs to the race now
    this.live = false
    this.become('road')
    this.table.takeBack(this.el)
  }
  /** What the window shows of the page, in metres of the world: there x runs to the left, and z up the page. */
  seen() {
    const middle = (e) => {
        const q = this.plan.P.map((p) => p[e])
        return (Math.min(...q) + Math.max(...q)) / 2
      },
      zero = this.place([0, 0]),
      c = this.table.page(innerWidth / 2, innerHeight / 2)
    return {
      x: middle(0) - (c[0] - zero[0]) / this.scale,
      z: middle(1) - (c[1] - zero[1]) / this.scale,
      high: innerHeight / (this.table.view.k * this.scale)
    }
  }
  /** Remember when the car was in the gold: the squares of the day want to know. And whoever cannot wait has arrived when the counting starts. */
  watch(S, arrive) {
    const golds = (S.golds = []),
      tell = S.emit
    S.emit = (e, d) => {
      if (e === 'count') {
        arrive.end(S)
        S.arrive = null // once is a surprise; whoever drives it again wants to drive
        golds.length = 0
      }
      if (e === 'gold') golds.push([S.time, d.on])
      if (e === 'undone') while (golds.length && golds[golds.length - 1][0] > S.time) golds.pop()
      tell(e, d)
    }
  }

  // ---- every frame
  step(dt) {
    this.t += dt
    const T = this.table,
      s = this.t - this.since,
      small = Math.max(20, Math.min(34, Math.min(innerWidth, innerHeight) * 0.058))
    T.clear()
    if (this.state === 'blank') return this.lure(dt, small)
    if (this.state === 'tracing') {
      const L = this.strokes[0],
        to = Math.min(L.length - 1, Math.floor(smooth(s / 1.5) * (L.length - 1)))
      if (to >= this.drawn) {
        T.part(L, this.drawn, to)
        if (s - (this.pen || 0) > 0.25 || s < this.pen) {
          this.pen = s
          this.ui.sound('draw')
        }
        this.drawn = to + 1
      }
      if (s > 1.7) this.settle()
    }
    if (/drawing|waiting|tracing/.test(this.state)) {
      this.chase(dt, this.state === 'tracing' ? this.strokes[0].slice(0, Math.max(2, this.drawn)) : this.strokes.flat(), small)
      return
    }
    // from the line to the road
    const k = this.state === 'easing' ? Math.min(1, s / 1.5) : 1,
      go = smooth(k)
    if (this.state === 'easing') {
      const a = this.from,
        b = this.goal
      T.view = { x: a.x + (b.x - a.x) * go, y: a.y + (b.y - a.y) * go, k: a.k + (b.k - a.k) * go }
      const q = T.view.k / a.k
      T.ic.style.transformOrigin = '0 0'
      T.ic.style.transform = `matrix(${q},0,0,${q},${T.view.x - a.x * q},${T.view.y - a.y * q})`
      T.ic.style.opacity = 1 + (PAPERS[this.style].soft - 1) * smooth(k * 1.6)
    }
    const F = this.frames,
      f = Math.min(F.length - 1, go * (F.length - 1)),
      i = Math.floor(f),
      j = Math.min(F.length - 1, i + 1),
      ring = k < 1 ? F[i].map((p, n) => [p[0] + (F[j][n][0] - p[0]) * (f - i), p[1] + (F[j][n][1] - p[1]) * (f - i)]) : this.ring,
      half = Math.max(4.4, 8 * this.scale * T.view.k)
    for (const d of this.plants || []) {
      d.k = Math.min(1, Math.max(0, (this.t - d.born) / 0.7))
      if (d.k && this.state !== 'easing') T.doodle(d)
    }
    T.road(ring, {
      half,
      k: smooth(k * 1.5 - 0.35),
      upto: Math.min(1, 0.02 + smooth(k * 2.4)),
      X: this.plan.X,
      over: this.plan.over,
      start: this.first,
      jumps: this.track.jumps.map((q) => Math.round((q.s / this.track.R.length) * ring.length))
    })
    this.lap(dt, ring, Math.max(small * 0.8, half * 2.3))
    if (this.state === 'easing' && k >= 1) {
      this.stand()
      this.ui.sound('stamp')
      this.ui.nav.use(this.el, this.doit)
    }
  }
  /** Nothing has been drawn yet: a pencil nobody holds shows how it is done. */
  lure(dt, small) {
    this.ghost += dt
    const T = this.table,
      c = this.ghost % 6.5,
      k = smooth(Math.min(1, c / 3.4)),
      fade = c > 5.4 ? Math.max(0, 1 - (c - 5.4) / 0.9) : 1,
      W = innerWidth > innerHeight ? 0.36 : 0.3,
      P = []
    for (let i = 0; i <= 90 * k; i++) {
      const a = (i / 90) * 6.2832
      P.push([W * Math.sin(a) * 0.98 + 0.02 * Math.sin(a * 5), -0.05 + 0.15 * Math.sin(2 * a + 0.35) + 0.015 * Math.cos(a * 4)])
    }
    const x = T.m
    x.globalAlpha = 0.3 * fade
    x.strokeStyle = this.el.style.getPropertyValue('--lead')
    x.lineWidth = 2.4
    x.lineCap = 'round'
    x.setLineDash([1, 9])
    x.beginPath()
    P.forEach((p, i) => {
      const g = T.glass(p)
      i ? x.lineTo(...g) : x.moveTo(...g)
    })
    x.stroke()
    x.setLineDash([])
    x.globalAlpha = 1
    if (P.length > 8) {
      this.where = Math.max(0, P.length - 6)
      const a = T.glass(P[P.length - 7]),
        b = T.glass(P[P.length - 5])
      x.globalAlpha = 0.85 * fade
      T.car(b, Math.atan2(b[1] - a[1], b[0] - a[0]), small)
      x.globalAlpha = 1
    }
  }
  /** Behind the pencil: the car follows the line as far as it goes, and waits at its end. */
  chase(dt, line, size) {
    const T = this.table,
      long = measure(line) * T.view.k,
      left = long - (this.where || 0) * T.view.k - size * 0.8,
      v = Math.max(0, Math.min(620, left * 4.2))
    this.where = Math.min((this.where || 0) + (v * dt) / T.view.k, long / T.view.k)
    this.ride(line, this.where, size, v, false)
  }
  /** Round and round. */
  lap(dt, ring, size) {
    const T = this.table,
      total = measure(ring, true)
    if (this.state === 'easing' && !this.lapping) {
      this.lapping = true
      this.where = 0
      let best = 1e9
      ring.forEach((p, i) => {
        const g = T.glass(p),
          d = this.at ? Math.hypot(g[0] - this.at[0], g[1] - this.at[1]) : i
        if (d < best) {
          best = d
          this.where = (i / ring.length) * total
        }
      })
    }
    if (this.state !== 'easing') this.lapping = false
    this.where = ((this.where || 0) + (240 * dt) / T.view.k) % total
    this.ride(ring, this.where, size, 240, true)
  }
  ride(line, s, size, v, ring) {
    const T = this.table,
      Q = ring ? [...line, line[0]] : line,
      find = (d) => {
        if (ring) d = ((d % this.total) + this.total) % this.total
        let left = Math.max(0, d)
        for (let i = 1; i < Q.length; i++) {
          const l = Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])
          if (left <= l || i === Q.length - 1) {
            const t = l ? Math.min(1, left / l) : 0
            return T.glass([Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * t, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * t])
          }
          left -= l
        }
        return T.glass(Q[0])
      }
    this.total = measure(Q)
    if (Q.length < 2) return
    const u = size / T.view.k,
      a = find(s - u * 0.42),
      b = find(s + u * 0.12),
      c = find(s + u * 0.75),
      go = Math.atan2(b[1] - a[1], b[0] - a[0]),
      next = Math.atan2(c[1] - b[1], c[0] - b[0]),
      bend = Math.atan2(Math.sin(next - go), Math.cos(next - go)),
      want = Math.max(-0.85, Math.min(0.85, bend * 1.25)) * Math.min(1, v / 160)
    this.slip = (this.slip || 0) + (want - (this.slip || 0)) * 0.16
    this.at = find(s)
    T.car(this.at, go + this.slip, size, Math.abs(this.slip))
  }
}

// ---- after the run
/** What there is to send of a track that somebody drew: the road as a link, or, if it was the sheet of the day, the result in coloured squares. day: which day, squares: the picture, send(): hand it over, and say what became of it. */
export function parting(S, r) {
  const day = dayDriven(S.map.id),
    map = squares(S, S.golds)
  if (day) keepDay(day, r)
  return {
    day,
    squares: map,
    send: () =>
      day
        ? pass(report(S, r, map, day, location.origin + location.pathname + '#day'))
        : pass(`I drew you a road: “${S.map.name}”.${r.best ? ` My best lap is ${clock(r.best, 2)}.` : ''}`, address(S.map.id))
  }
}
