import * as THREE from 'three'
import { buildSheet, loadMap, sheetsFor } from './maps/index.js'
import { drove } from './maps/visit.js'
import { Session } from './race/session.js'
import { Flip } from './race/replay.js'
import { Input } from './race/input.js'
import { carOf, paintOf } from './car/fleet.js'
import { order } from './car/hero.js'
import { allow, told, watch } from './core/feel.js'
import { clamp } from './core/math.js'
import { Pace } from './core/pace.js'
import { Shelf } from './core/shelf.js'
import { hasten, WINDOWS } from './ink/quick.js'
import { hold, rehearse } from './ink/rehearsal.js'

const STORE = 'loose-lines',
  Q = new URLSearchParams(location.search)
const phone = matchMedia('(pointer: coarse)').matches
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches // somebody has asked their device for less movement
export const DEFAULTS = {
  master: 0.85,
  music: 0.6,
  sfx: 0.8,
  car: 'ray',
  paint: 'sanguine',
  stripes: false,
  assist: phone ? 0.35 : 0.2,
  tilt: false,
  auto: false,
  shake: calm ? 0 : 1,
  rumble: true, // game pads and phones may move in the hand (src/core/feel.js)
  boil: !calm,
  quality: 'auto',
  name: '',
  other: '', // whoever draws with you
  seen: {},
  best: {},
  stamps: {},
  coverage: {},
  nibs: {},
  beaten: {},
  pages: 0,
  whim: Math.floor(Math.random() * 1000) // where the critic opens the book of words: not everybody's first page is to get the same review
}

/** The whole game: what is on the desk, which sheet is open, and the loop that draws it. ui and audio are handed in, so both can be swapped. */
export class Game {
  constructor(canvas, ui, audio) {
    this.canvas = canvas
    this.ui = ui
    this.audio = audio
    this.set = this._load()
    this.input = new Input()
    this.input.useTilt = this.set.tilt
    this.input.auto = this.set.auto
    allow(this.set.rumble)
    this.input.touch = ui.touch || null
    if (phone) this.input.last = 'touch'
    const gl = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }))
    if (WINDOWS) hasten(gl.getContext())
    gl.debug.checkShaderErrors = Q.has('debug') || import.meta.env.DEV
    gl.debug.onShaderError = (g, p, v, f) => {
      for (const s of [v, f]) {
        const m = g.getShaderInfoLog(s)
        if (m) {
          console.error('SHADER', m.slice(0, 900))
          const n = [...m.matchAll(/0:(\d+)/g)].slice(0, 3).map((x) => +x[1]),
            src = g.getShaderSource(s).split('\n')
          for (const l of n) console.error(l + ': ' + (src[l - 1] || '').slice(0, 600))
        }
      }
    }
    this.dprCap = Q.has('dpr') ? +Q.get('dpr') : phone ? 2 : 1.75
    this.level = Q.has('q') ? +Q.get('q') : phone ? 1 : 2
    this.sheetK = { full: 1, light: 0.5 }[this.set.quality] ?? (phone ? 0.72 : 1)
    this.pace = new Pace({ max: phone ? 0.8 : 1 })
    const { fine } = this.set // as fine as this machine could draw in the end the last time
    if (fine && this.set.quality === 'auto' && !Q.has('fixed')) {
      this.sheetK = clamp(fine.k, this.pace.min, this.pace.max)
      this.pace.screen = clamp(fine.screen, this.pace.rough, 1)
    }
    this.shelf = new Shelf(gl, phone ? 5 : 12)
    this.session = null
    this.frames = 0
    this.last = performance.now()
    this.paused = false
    addEventListener('resize', () => this.resize())
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250))
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.session && !/show|garage/.test(this.session.mode) && !this.paused) this.pause()
    })
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
      setTimeout(() => ui.event?.('torn'), 4000) // by then it is back, or it is not coming back by itself
    })
    canvas.addEventListener('webglcontextrestored', () => location.reload())
    addEventListener('storage', (e) => {
      if (e.key === STORE) this.set = this._load()
    }) // another window of the game has written
    ui.bind?.(this)
  }
  _load() {
    try {
      const o = JSON.parse(localStorage.getItem(STORE) || '{}')
      if (calm && !o.calm) Object.assign(o, { shake: 0, boil: false, calm: true }) // once: everything that nobody had chosen was written down as well
      return {
        ...DEFAULTS,
        ...o,
        seen: { ...o.seen },
        best: { ...o.best },
        stamps: { ...o.stamps },
        coverage: { ...o.coverage },
        nibs: { ...o.nibs },
        beaten: { ...o.beaten }
      }
    } catch {
      return { ...DEFAULTS, seen: {}, best: {}, stamps: {}, coverage: {}, nibs: {}, beaten: {} }
    }
  }
  save(o = {}) {
    Object.assign(this.set, o)
    try {
      localStorage.setItem(STORE, JSON.stringify(this.set))
    } catch {
      /* private mode: play on without memory */
    }
    const s = this.set
    this._loud()
    allow(s.rumble)
    this.input.useTilt = s.tilt
    this.input.auto = s.auto
    if (this.session) {
      for (const q of this.session.seats || [this.session]) {
        q.car.assist = s.assist
        q.chase.rough = s.shake
      }
      this.session.page.freeze = !s.boil
      if (['paint', 'paints', 'stripes', 'car'].some((k) => k in o)) this.session.hero.paint(this.paint) // (and only then: a child, or whoever is choosing a second car, has another one on the page)
    }
  }
  /** Somebody who is four hears all of it a little softer. */
  _loud() {
    const { master, music, sfx } = this.set
    this.audio?.setVolumes({ master: master * (this.session?.little ? 0.7 : 1), music, sfx })
  }
  get paint() {
    return paintOf(this.car, this.set)
  }
  /** The car you have chosen in the garage. (?car=brick in the address: only for now) */
  get car() {
    return carOf(Q.get('car') ?? this.set.car)
  }
  resize() {
    if (this.filming) return // the film has a size of its own; clip.js calls this again when it is done
    const w = innerWidth,
      h = innerHeight,
      full = this.ratio,
      dpr = full * (this.set.quality === 'auto' ? this.pace.screen : 1)
    this.gl.setPixelRatio(dpr)
    this.gl.setSize(w, h, false)
    this.aspect = w / h
    const k = this.sheetK * full
    this.session?.size(w * k, h * k, Math.floor(w * dpr), Math.floor(h * dpr))
    if (this.paused && this.session && !this.session.flip) this.session.draw(0) // a canvas that has changed its size is empty, and in a pause nobody else would draw on it
  }
  /** How many points a screen has for every one that the page counts with, as far as we go along with that. */
  get ratio() {
    return Math.min(devicePixelRatio || 1, this.dprCap)
  }
  /** Open a sheet. mode: race | drift | free | trace | show | garage | hub (the museum). opt.data: a sheet that has been drawn already. opt.mood: one of map.moods (src/weather/moods.js). opt.two: two people play (true, or more: src/race/duo.js) */
  async open(id, mode = 'race', opt = {}) {
    if (mode === 'hub' && !opt.quiet) return (await import('./maps/gallery/door.js')).come(this, opt)
    // nobody waits for shaders twice: those of the car are kept while one sheet goes and the next one comes, and those of the new sheet are translated while it is still being built
    const letGo = hold(this.gl, this.session?.hero.scene),
      early = loadMap(id, opt.mood)
        .then(async (map) => (map.mood ? (await import('./weather/index.js')).costume(map) : map))
        .then((map) => rehearse(this.gl, map, this.level, opt.props))
        .catch(() => null)
    order(this.car, this.level)
    try {
      return await this._open(id, mode, opt)
    } finally {
      letGo()
      early.then((end) => end?.())
    }
  }
  async _open(id, mode, opt) {
    this.flipbook(false)
    const k = (this.opening = (this.opening || 0) + 1),
      quiet = opt.quiet
    if (this.session) {
      this.visited()
      this._hush()
      this.session.done = true
    } // it is being left: nothing may pause it or wake it any more
    const parts = Promise.all([
      loadMap(id, opt.mood),
      opt.data || buildSheet(id, opt.mood),
      mode === 'hub' && import('./maps/gallery/hall.js'),
      loadMap(id, opt.mood).then((m) => m.mood && import('./weather/index.js')),
      opt.two && Promise.all([import('./race/duo.js'), import('./race/hands.js')]),
      opt.little && import('./race/little.js')
    ])
    parts.catch(() => {}) // whoever waits for them below hears about it
    if (!quiet) {
      await this.putAway()
      if (k !== this.opening) return null
      this.ui.loading?.(id, mode, opt)
    }
    const [map, data, museum, sky, duo, small] = await parts
    await this.filming?.over
    if (k !== this.opening) return null
    const old = this.session
    this.session = null
    old?.dispose()
    this.gl.renderLists?.dispose()
    if (duo) this.hands = new duo[1].Hands(this.input)
    const S = new (museum ? museum.Hall : duo ? duo[0].Duo : small ? small.Little : Session)(this.gl, map, data, {
      mode,
      sheets: this.sheets,
      set: this.set,
      weather: map.mood && sky.Weather,
      thumb: () => !!(this.input.touch?.stick.on || this.input.touch?.held.size || this.input.keys.size),
      quality: this.level > 1 && this.sheetK < 0.8 ? 1.5 : this.level, // a computer that had to coarsen the page gets the phones' street in its lacquer
      audio: mode === 'show' || mode === 'garage' ? null : this.audio,
      emit: (e, d, who) => this._on(e, d, who),
      paint: this.paint,
      car: this.car,
      assist: this.set.assist,
      ...opt,
      two: duo && { layout: phone ? 'facing' : 'auto', ...opt.two, names: opt.two.names || [this.set.name, this.set.other] }
    })
    if (museum) await S.ready()
    else {
      const paper = S.translate()
      await S.ready()
      await Promise.all([paper, S.translate()]) // the car too, now that it is there
    }
    if (k !== this.opening) {
      S.dispose()
      return null
    }
    S.page.freeze = !this.set.boil
    for (const q of S.seats || [S]) q.chase.rough = this.set.shake
    S.hero.paint(this.paint)
    this.session = S
    this.pace.fresh(!!old && old.people !== S.people)
    this._loud()
    this.resize()
    this.warm(S)
    this.shelf.keep(id + '@' + (map.mood?.id || ''), S.scenes())
    if (this.audio) this.audio.underfoot = map.underfoot
    this.audio?.music(mode === 'show' || mode === 'garage' ? 'menu' : map.music || id)
    if (phone && this.input.touch && !/show|garage/.test(mode)) this.input.touch.active = true
    this.paused = false
    this.last = performance.now()
    if (!quiet) this.ui.opened?.(id, mode, S)
    return S
  }
  /** Fold up the sheet that was driven on. Takes a good half second, and none at all where nobody drove. */
  async putAway() {
    const S = this.session
    if (!S || /show|garage/.test(S.mode) || S.away || document.hidden) return
    this.visited()
    S.done = true
    this.flipbook(false)
    this.ui.leaving?.()
    this.audio?.hit('fold', 0.8, 0)
    this.closing = performance.now()
    await new Promise((r) => setTimeout(r, FOLD))
    this.closing = 0
  }
  /** Never mind the sheet that is being drawn. What goes round behind the desk goes on. */
  cancel() {
    this.opening = (this.opening || 0) + 1
    if (/show|hub/.test(this.session?.mode)) this.session.done = false
  }
  /** The garage: the car alone on clean paper. garage(false) goes back to the show behind the title. */
  garage(on) {
    return on ? this.open('studio', 'garage', { quiet: true }) : this.open(this.showId || this.sheets[0], 'show', { quiet: true })
  }
  /** The museum. Whoever came into a sheet through its painting (game.via) comes back out of it. */
  async hall() {
    if (this.via && this.session) return (await import('./maps/gallery/door.js')).leave(this)
    this.via = null // it is just being left for somewhere else: there is nothing to come out of
    return this.open('gallery', 'hub')
  }
  /** Compile everything while the cover is still up, so the first corner does not stutter. */
  warm(S) {
    const c = S.cam
    c.aspect = this.aspect
    S.frame(0.001, {}, this.aspect)
    const R = S.page.u.uReveal.value,
      z = R.z
    R.z = 1e6
    S.puffs.add(S.car.x, S.car.y + 1, S.car.z, 0.1, 0, 0, 0, 0, 0.1, S.time - 0.01, 0xffffff)
    S.draw(0.001)
    R.z = z
  }
  /** who: with two people, the seat of the one it concerns (src/race/duo.js). */
  _on(e, d, who = this.session) {
    if (e === 'finish') {
      this.visited()
      d.two ? this._shared(d) : this._finish(d)
      this._hush()
    }
    if (e === 'near' && d?.id) import('./maps/gallery/door.js').then((m) => m.prepare(d, this))
    if (e === 'unveil') this.save()
    if (e === 'portal') import('./maps/gallery/door.js').then((m) => m.enter(this, d))
    if (e === 'nib') {
      const id = this.session.map.id,
        had = (this.set.nibs[id] ||= [])
      d.fresh = !had.includes(d.i)
      if (d.fresh) {
        had.push(d.i)
        this.save()
      }
      d.have = had.length
      const S = who
      S._pop(d.fresh ? `GOLD NIB ${d.have} OF ${d.of}` : 'HAVE THAT ONE', S.car.x, S.car.y + 2, S.car.z, d.fresh ? 500 : 50, 1, 'gold')
    }
    told(e, d, who?.me)
    this.ui.event?.(e, d, who)
  }
  /** Somebody has driven here, to the end or at least for a while: the next time the sheet hangs in another sky (maps/visit.js). Counted once per drive. */
  visited() {
    const S = this.session
    if (!S || S.counted || S.little || !/race|drift|free|trace/.test(S.mode) || (!S.done && S.raceT < 12)) return
    S.counted = true
    drove(this.set, S.map.id, S.map.mood?.id)
    this.save()
  }
  _finish(r) {
    const s = this.set,
      key = record(r),
      b = (s.best[key] ||= {}),
      was = b.lap
    r.record = {}
    // the pencils that were still on the road when you were done: their portraits hang in the museum
    if (r.mode === 'race') for (let i = 1; i < r.of; i++) if (!this.session.finished.includes(i)) s.beaten[i - 1] = true
    if (r.mode === 'race' && (!b.time || r.time < b.time)) {
      b.time = r.time
      r.record.time = true
    }
    if (r.best && (!b.lap || r.best < b.lap)) {
      b.lap = r.best
      r.record.lap = true
    }
    if (!b.score || r.score > b.score) {
      b.score = r.score
      r.record.score = true
    }
    r.stamp =
      r.mode === 'race'
        ? r.place - 1 < 1
          ? 0
          : r.place <= 3
            ? 1
            : r.place <= 4
              ? 2
              : 3
        : r.mode === 'drift'
          ? r.score > 60000
            ? 0
            : r.score > 28000
              ? 1
              : r.score > 10000
                ? 2
                : 3
          : r.mode === 'trace'
            ? r.record.lap
              ? 0
              : r.best < was * 1.02
                ? 1
                : r.best < was * 1.06
                  ? 2
                  : 3
            : r.coverage > 0.95
              ? 0
              : r.coverage > 0.7
                ? 1
                : 2
    if (s.pages < 3) r.stamp = Math.min(r.stamp, 2) // nobody's first pages are rejected
    if (s.stamps[key] === undefined || r.stamp < s.stamps[key]) {
      s.stamps[key] = r.stamp
      r.record.stamp = true
    }
    s.coverage[r.map] = Math.max(s.coverage[r.map] || 0, r.coverage)
    s.pages++
    r.page = s.pages
    r.whim = s.whim
    this.save()
  }
  /** A page that two people have drawn is a page, but nobody's record. */
  _shared(r) {
    r.record = {}
    r.page = ++this.set.pages
    r.stamp = r.coverage > 0.7 ? 0 : 1
    this.save()
  }
  _keep(r) {
    const s = this.set,
      b = (s.best[record(r)] ||= {})
    if (r.best && (!b.lap || r.best < b.lap)) b.lap = r.best
    s.coverage[r.map] = Math.max(s.coverage[r.map] || 0, r.coverage)
    this.save()
  }
  pause() {
    if (!this.session || this.session.done || /show|garage/.test(this.session.mode) || this.paused) return
    this.paused = true
    this._hush()
    if (this.session.mode === 'free' && this.session.people < 2) this._keep(this.session.result())
    this.ui.event?.('pause')
  }
  /** The engine stops, and so does the note held in the gold. */
  _hush() {
    for (const q of this.session?.seats || [this.session]) if (q) q.goldIn = false
    this._still(0.016)
    this.audio?.gold?.(false)
    this.audio?.gold?.(false, 0, 1)
  }
  _still(dt) {
    this.audio?.update(dt, SILENT)
    this.audio?.second?.(dt, null)
  }
  /** Photo mode: the clock stops, the interface moves session.look { yaw, pitch, dist, fov }. */
  photo(on) {
    this.looking = on
    if (on && !this.paused) this.pause()
    if (this.session) this.session.look = null
  }
  /** What is on screen now, as a canvas at the size of the screen (scale 2: twice as fine). */
  snapshot(scale = 1) {
    const S = this.session,
      gl = this.gl,
      d = this.ratio,
      k = this.sheetK
    gl.setPixelRatio(Math.min(4, d * scale))
    this.sheetK = 1
    const keep = this.dprCap
    this.dprCap = Math.min(4, d * scale)
    const w = innerWidth,
      h = innerHeight
    gl.setSize(w, h, false)
    S.size(w * d * scale, h * d * scale, w * d * scale, h * d * scale)
    S.draw(0)
    const c = document.createElement('canvas')
    c.width = gl.domElement.width
    c.height = gl.domElement.height
    c.getContext('2d').drawImage(gl.domElement, 0, 0)
    this.dprCap = keep
    this.sheetK = k
    this.resize()
    S.draw(0)
    return c
  }
  /** The flip-book: watch the run so far, from the pause slip or after the finish. Returns session.flip (see race/replay.js for what can be done with it), or null if there is nothing to see. flipbook(false) puts everything back. */
  flipbook(on = true) {
    const S = this.session
    if (on) {
      if (!S?.tape || S.flip || S.tape.n < 15) return S?.flip || null
      if (!S.done) this.pause()
      this.held = this.paused
      this.paused = true
      S.flip = new Flip(S)
      if (S.people > 1) this.resize() // one picture instead of two
      this.ui.event?.('flip', { on: true }, S)
      return S.flip
    }
    if (S?.flip) {
      if (this.filming) {
        this.filming.off = this.filming.shut = true
        this.filming.stop?.()
        return S.flip
      }
      S.flip.close()
      S.flip = null
      if (S.people > 1) this.resize()
      S.draw(0)
      this.paused = this.held
      this.last = performance.now()
      this.ui.event?.('flip', { on: false }, S)
    }
    return null
  }
  /** "Keep this bit": some seconds of the flip-book round the moment it shows, as a film (see race/clip.js). Returns a Blob, with 'clip' events on the way. clip(false) calls it off. */
  async clip(o = {}) {
    if (o === false) {
      if (this.filming) {
        this.filming.off = true
        this.filming.stop?.()
      }
      return null
    }
    await this.cut()
    return (await import('./race/clip.js')).film(this, o)
  }
  /** Whatever film is being cut, made or shown just now comes to its end. */
  async cut() {
    const film = this.filming
    this.takes = (this.takes || 0) + 1 // whoever has only just asked for one, and is still fetching the camera, need not come back
    if (!film) return
    film.off = true
    film.stop?.()
    await film.over
  }
  /** Is there enough of this run for a film, and nobody at one already? After the finish, in a pause, or from the flip-book. */
  get canFilm() {
    const S = this.session
    return !!S?.tape && !this.filming && S.tape.n > 15 * S.tape.rate && (S.done || this.paused || !!S.flip)
  }
  /** "The good bits": the run as a film of about half a minute, cut to the music, played at once (see race/reel.js). Returns { canvas, seconds, stop(), again() }, with 'reel' events on the way, or null. */
  async goodBits(o) {
    await this.cut()
    const take = this.takes,
      { play } = await import('./race/reel.js')
    return take === this.takes ? play(this, o) : null
  }
  /** The same as a file, to keep. Returns a Blob, with 'reel' events on the way. reel(false) calls it off. */
  async reel(o = {}) {
    if (o === false) return this.clip(false)
    await this.cut()
    const take = this.takes,
      { reel } = await import('./race/reel.js')
    return take === this.takes ? reel(this, o) : null
  }
  resume() {
    this.flipbook(false)
    this.paused = false
    this.looking = false
    this.last = performance.now()
    this.ui.event?.('resume')
  }
  /** The same sheet from the beginning. Says whether it is there. */
  async restart() {
    const S = this.session,
      film = this.filming
    this.flipbook(false)
    await film?.over
    if (this.session !== S) return false
    if (S) {
      this.visited()
      S.counted = false // the next drive is a drive of its own
      S.reset()
    }
    this.resume()
    return true
  }
  /** Somebody begins a film of this run, to keep or to show. Until job.end() is called the run is open like a book, and shutting it puts back what was there before: whoever wants to change anything calls it off (job.off) and waits for job.over. */
  filmed() {
    const job = { off: false }
    job.over = new Promise((ok) => (job.end = ok))
    return (this.filming = job)
  }
  start() {
    this.resize()
    const loop = (t) => {
      requestAnimationFrame(loop)
      if (!this.lost) this.tick(t)
    }
    requestAnimationFrame(loop)
  }
  tick(t) {
    const real = clamp((t - this.last) / 1000, 0.001, 0.1)
    this.last = t
    watch(this, real)
    const S = this.session,
      two = S?.people > 1 ? this.hands.read() : null,
      inp = this.input.read()
    inp.two = two
    if (two) {
      inp.horn = false
      inp.pause ||= this.hands.pause
    }
    if (inp.pause && S && !/show|garage/.test(S.mode) && !S.little)
      S.flip ? this.flipbook(false) : S.done ? 0 : this.paused ? this.resume() : this.pause()
    if (!S) this.ui.frame?.(real, null, this) // nothing has been opened yet, but somebody may be holding a game pad
    if (!S || this.filming) return
    if (this.closing) {
      S.putAway(clamp((performance.now() - this.closing) / FOLD), this.aspect)
      S.draw(0)
      return
    }
    if (inp.horn && !this.paused && !S.flip) S.honk()
    if ((this.paused || S.done) && !S.flip) S.tape?.idle(3)
    if ((this.paused || S.done || !S.audio) && !S.flip) this._still(real) // or the last note would ring for ever
    if (S.flip) {
      S.flip.frame(real, this.aspect)
      this.frames++
      this._pace(real * 1000)
    } else if (!this.paused) {
      S.frame(real, this.autopilot ? { ...S.bots[0].step(real), boost: S.score.ink > 0.5 } : inp, this.aspect)
      S.draw(real)
      this.frames++
      this._pace(real * 1000)
    } else if (this.looking) {
      S.still(real, this.aspect)
      S.draw(0)
    }
    this.ui.frame?.(real, S, this)
  }
  /** Keep it smooth: the sheet gives up resolution before the game gives up frames. */
  _pace(ms) {
    if (this.set.quality !== 'auto' || Q.has('fixed')) return
    const { screen } = this.pace,
      k = this.pace.step(ms, this.sheetK)
    this.session.page.reach = this.pace.reach
    if (this.pace.same > 15000) this.set.fine = { k, screen } // (written down with the next thing that is)
    if (k === this.sheetK && screen === this.pace.screen) return
    this.sheetK = k
    this.resize()
  }
  get sheets() {
    return sheetsFor(this.set)
  }
}
const FOLD = 640 // milliseconds
/** Where the best of a sheet is kept. A lap in the rain is not a lap in the dry. */
const record = (r) => [r.map, r.mode, r.mood].filter(Boolean).join(':')
const SILENT = {
  rpm: 0,
  throttle: 0,
  load: 0,
  gear: 1,
  speed: 0,
  slip: 0,
  drift: 0,
  ground: true,
  surface: 'asphalt',
  boost: 0,
  scrape: 0,
  timeScale: 0,
  cam: 0
}
