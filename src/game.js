import * as THREE from 'three'
import { buildSheet, loadMap, sheetsFor } from './maps/index.js'
import { Session } from './race/session.js'
import { Flip } from './race/replay.js'
import { Input } from './race/input.js'
import { PAINTS } from './car/hero.js'
import { clamp } from './core/math.js'
import { Pace } from './core/pace.js'

const STORE = 'loose-lines',
  Q = new URLSearchParams(location.search)
const phone = matchMedia('(pointer: coarse)').matches
export const DEFAULTS = {
  master: 0.85,
  music: 0.6,
  sfx: 0.8,
  paint: 'sanguine',
  stripes: false,
  assist: phone ? 0.35 : 0.2,
  tilt: false,
  auto: false,
  shake: 1,
  boil: true,
  quality: 'auto',
  name: '',
  seen: {},
  best: {},
  stamps: {},
  coverage: {},
  nibs: {},
  pages: 0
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
    this.input.touch = ui.touch || null
    if (phone) this.input.last = 'touch'
    const gl = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }))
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
      return {
        ...DEFAULTS,
        ...o,
        seen: { ...o.seen },
        best: { ...o.best },
        stamps: { ...o.stamps },
        coverage: { ...o.coverage },
        nibs: { ...o.nibs }
      }
    } catch {
      return { ...DEFAULTS, seen: {}, best: {}, stamps: {}, coverage: {}, nibs: {} }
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
    this.audio?.setVolumes({ master: s.master, music: s.music, sfx: s.sfx })
    this.input.useTilt = s.tilt
    this.input.auto = s.auto
    if (this.session) {
      this.session.car.assist = s.assist
      this.session.chase.rough = s.shake
      this.session.page.freeze = !s.boil
      this.session.hero.paint(this.paint)
    }
  }
  get paint() {
    return { ...(PAINTS.find((p) => p.id === this.set.paint) || PAINTS[0]), stripes: !!this.set.stripes }
  }
  resize() {
    if (this.filming) return // the film has a size of its own; clip.js calls this again when it is done
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio || 1, this.dprCap)
    this.gl.setPixelRatio(dpr)
    this.gl.setSize(w, h, false)
    this.aspect = w / h
    const k = this.sheetK
    this.session?.page.setSize(w * dpr * k, h * dpr * k, w * dpr, h * dpr)
  }
  /** Open a sheet. mode: race | drift | free | trace | show | garage */
  async open(id, mode = 'race', opt = {}) {
    this.flipbook(false)
    const k = (this.opening = (this.opening || 0) + 1),
      quiet = opt.quiet
    if (this.session) {
      this._hush()
      this.session.done = true
    } // it is being left: nothing may pause it or wake it any more
    if (!quiet) this.ui.loading?.(id, mode)
    const map = await loadMap(id),
      data = await buildSheet(id)
    if (k !== this.opening) return null
    const old = this.session
    this.session = null
    old?.dispose()
    this.gl.renderLists?.dispose()
    const S = new Session(this.gl, map, data, {
      mode,
      quality: this.level,
      audio: mode === 'show' || mode === 'garage' ? null : this.audio,
      emit: (e, d) => this._on(e, d),
      paint: this.paint,
      assist: this.set.assist,
      ...opt
    })
    await S.ready()
    if (k !== this.opening) {
      S.dispose()
      return null
    }
    S.page.freeze = !this.set.boil
    S.chase.rough = this.set.shake
    S.hero.paint(this.paint)
    this.session = S
    this.resize()
    this.warm(S)
    this.audio?.music(mode === 'show' || mode === 'garage' ? 'menu' : map.music || id)
    if (phone && this.input.touch && !/show|garage/.test(mode)) this.input.touch.active = true
    this.paused = false
    this.last = performance.now()
    if (!quiet) this.ui.opened?.(id, mode, S)
    return S
  }
  /** Never mind the sheet that is being drawn. What goes round behind the desk goes on. */
  cancel() {
    this.opening = (this.opening || 0) + 1
    if (this.session?.mode === 'show') this.session.done = false
  }
  /** The garage: the car alone on clean paper. garage(false) goes back to the show behind the title. */
  garage(on) {
    return on ? this.open('studio', 'garage', { quiet: true }) : this.open(this.showId || this.sheets[0], 'show', { quiet: true })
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
  _on(e, d) {
    if (e === 'finish') {
      this._finish(d)
      this._hush()
    }
    if (e === 'nib') {
      const id = this.session.map.id,
        had = (this.set.nibs[id] ||= [])
      d.fresh = !had.includes(d.i)
      if (d.fresh) {
        had.push(d.i)
        this.save()
      }
      d.have = had.length
      const S = this.session
      S._pop(d.fresh ? `GOLD NIB ${d.have} OF ${d.of}` : 'HAVE THAT ONE', S.car.x, S.car.y + 2, S.car.z, d.fresh ? 500 : 50, 1, 'gold')
    }
    this.ui.event?.(e, d, this.session)
  }
  _finish(r) {
    const s = this.set,
      key = r.map + ':' + r.mode,
      b = (s.best[key] ||= {}),
      was = b.lap
    r.record = {}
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
    if (s.stamps[key] === undefined || r.stamp < s.stamps[key]) {
      s.stamps[key] = r.stamp
      r.record.stamp = true
    }
    s.coverage[r.map] = Math.max(s.coverage[r.map] || 0, r.coverage)
    s.pages++
    r.page = s.pages
    this.save()
  }
  _keep(r) {
    const s = this.set,
      b = (s.best[r.map + ':' + r.mode] ||= {})
    if (r.best && (!b.lap || r.best < b.lap)) b.lap = r.best
    s.coverage[r.map] = Math.max(s.coverage[r.map] || 0, r.coverage)
    this.save()
  }
  pause() {
    if (!this.session || this.session.done || /show|garage/.test(this.session.mode) || this.paused) return
    this.paused = true
    this._hush()
    if (this.session.mode === 'free') this._keep(this.session.result())
    this.ui.event?.('pause')
  }
  /** The engine stops, and so does the note held in the gold. */
  _hush() {
    if (this.session) this.session.goldIn = false
    this.audio?.update(0.016, SILENT)
    this.audio?.gold?.(false)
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
      d = gl.getPixelRatio(),
      k = this.sheetK
    gl.setPixelRatio(Math.min(4, d * scale))
    this.sheetK = 1
    const keep = this.dprCap
    this.dprCap = Math.min(4, d * scale)
    const w = innerWidth,
      h = innerHeight
    gl.setSize(w, h, false)
    S.page.setSize(w * d * scale, h * d * scale, w * d * scale, h * d * scale)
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
      this.ui.event?.('flip', { on: true }, S)
      return S.flip
    }
    if (S?.flip) {
      if (this.filming) {
        this.filming.off = this.filming.shut = true
        return S.flip
      }
      S.flip.close()
      S.flip = null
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
      if (this.filming) this.filming.off = true
      return null
    }
    return (await import('./race/clip.js')).film(this, o)
  }
  resume() {
    this.flipbook(false)
    this.paused = false
    this.looking = false
    this.last = performance.now()
    this.ui.event?.('resume')
  }
  restart() {
    this.flipbook(false)
    this.session?.reset()
    this.resume()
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
    const S = this.session,
      inp = this.input.read()
    if (inp.pause && S && S.mode !== 'show') S.flip ? this.flipbook(false) : S.done ? 0 : this.paused ? this.resume() : this.pause()
    if (!S || this.filming) return
    if ((this.paused || S.done) && !S.flip) S.tape?.idle(3)
    if ((this.paused || S.done || !S.audio) && !S.flip) this.audio?.update(real, SILENT) // or the last note would ring for ever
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
    const k = this.pace.step(ms, this.sheetK)
    if (k === this.sheetK) return
    this.sheetK = k
    this.resize()
  }
  get sheets() {
    return sheetsFor(this.set)
  }
}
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
