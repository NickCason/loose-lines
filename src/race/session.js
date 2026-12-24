import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, wrapPi } from '../core/math.js'
import { Page } from '../ink/page.js'
import { translated } from '../ink/rehearsal.js'
import { Marks, Puffs, Splinters } from '../ink/marks.js'
import { Ground } from '../car/ground.js'
import { Car } from '../car/physics.js'
import { carOf, FLEET, tuneOf } from '../car/fleet.js'
import { heroOf } from '../car/pencil.js'
import { Solids } from './solids.js'
import { Crowd } from '../people/crowd.js'
import { Flocks } from '../people/critters.js'
import { Movers } from './movers.js'
import { Ramps } from './ramps.js'
import { huesOf, Surf } from './surf.js'
import { Tools } from './tools.js'
import { GRADES, Rivals } from './rivals.js'
import { Bot } from './bot.js'
import { Chase } from './camera.js'
import { Score } from './score.js'
import { Ring } from '../ink/ring.js'
import { Words } from '../ink/words.js'
import { Tape } from './replay.js'
import { Ghost } from './ghost.js'

const H = 1 / 120,
  NF = Car.FIELDS.length,
  HIST = 300,
  HSTEP = 1 / 30,
  UNDO = 3
const FI = Object.fromEntries(Car.FIELDS.map((k, i) => [k, i])),
  ANG = new Set(['yaw', 'beta'])
const DUST = {
  wood: 0xc9a77b,
  stone: 0xe6d9c4,
  metal: 0xc7ccd4,
  glass: 0xdfeaf0,
  paper: 0xffffff,
  cloth: 0xffffff,
  foliage: 0xa9c188,
  fruit: 0xe88a4a,
  water: 0xcfe4f0,
  bell: 0xe2c27a
}

/** One sheet being driven on: the drawing, everyone in it, the clock, the score. mode: 'race' | 'drift' | 'free' | 'trace' (five laps alone against your own best, see ghost.js) | 'show' (menus: a bot drives, the page is painted) | 'garage' (the car alone, on clean paper) | 'hub' (the museum: see maps/gallery/hall.js, which is a Session of its own kind). */
export class Session {
  constructor(
    gl,
    map,
    data,
    {
      mode = 'race',
      laps = mode === 'trace' ? 5 : map.laps || 3,
      quality = 1,
      audio = null,
      emit = () => {},
      paint = null,
      assist = 0.25,
      rivals = 5,
      ink = null,
      arrive = null,
      weather = null,
      people = 1,
      car = carOf(),
      guest = null
    } = {}
  ) {
    this.gl = gl
    this.map = map
    this.data = data
    this.mode = mode
    this.laps = laps
    this.audio = audio
    this.emit = emit
    this.arrive = arrive // how the reader comes in, if not from above (see maps/gallery/door.js): a camera, and the seconds it takes
    this.r = rng(5)
    this.weather = weather && new weather(this) // the sheet was opened in one of its moods: src/weather
    const theme = this.weather?.theme || map.theme || {}
    this.page = new Page(gl, data, theme, { quality })
    this.road = this.page.road
    this.people = people // how many there are at a wheel. They are the first cars of all, and the pencils come after them (two: see duo.js)
    this.me = 0 // and which of them this is
    this.rays = this.page.fu.uSpeed.value // where the lines of speed run together, and how strong they are
    this.ground = new Ground(data, this.road)
    this.ground.oneway = /race|trace/.test(mode) // for whoever flies: which way to come down
    this.solids = new Solids(data, this.page, this.ground)
    this.crowd = new Crowd(this.page, data, map, this.ground)
    this.movers = new Movers(data, this.page, this.solids, map.movers)
    this.flocks = new Flocks(this.page, data, this.ground)
    this.bangs = []
    this.start = map.start ?? 20
    this.L = this.road.length
    const n = mode === 'race' ? rivals : 0
    this.cars = Array.from({ length: people }, () => new Car(this.ground, tuneOf(car))) // which car the player has: src/car/fleet.js
    this.bots = this.cars.map((c, i) => new Bot(c, this.road, { skill: 0.78, loose: 0.75, seed: 3 + i }))
    this.rivals = n ? new Rivals(this.page, n) : null
    for (let i = 0; i < n; i++) {
      const { mass } = tuneOf(FLEET.find((f) => f.grade === GRADES[i].id)),
        c = new Car(this.ground, { power: 410, mass }) // 6B shoves, 4H is shoved
      c.assist = 0.12
      this.cars.push(c)
      this.bots.push(new Bot(c, this.road, { skill: GRADES[i].skill, loose: GRADES[i].loose, line: GRADES[i].side, seed: i + 1 }))
    }
    this.car = this.cars[0]
    this.car.assist = assist
    this.hero = heroOf(this.page, car)
    this.markCol = theme.marks || [
      theme.medium === 2 ? 0xffd27a : theme.medium === 1 ? 0x15151c : 0x3b3f63,
      theme.medium === 2 ? 0xdce8f7 : 0x4a4650
    ]
    if (ink) this.markCol[0] = ink
    this.marks = new Marks(this.page, [...this.markCol, 0, 0, 0, 0, 0, 0].slice(0, 8))
    this.puffs = new Puffs(this.page, quality > 0 ? 240 : 130)
    this.ring = new Ring(this.page)
    this.words = new Words(this.page, map.noise)
    this.splint = new Splinters(this.page, quality > 0 ? 420 : 240)
    this.ramps = this.movers.ramps = new Ramps(this.ground, this.page, this.movers.events, this.splint)
    this.ramps.broken = this.solids.broken
    this.ramps.sunAt = map.sunAt
    this.path = []
    this.over = new THREE.Scene()
    this.over.add(this.puffs.mesh)
    this.cam = new THREE.PerspectiveCamera(58, 1, 0.2, 1400)
    this.chase = new Chase(this.cam, this.ground, this.solids)
    this.score = new Score()
    this.hist = new Float32Array(HIST * NF * this.cars.length)
    this.snaps = new Array(HIST).fill(null)
    this.prev = this.cars.map(() => new Float32Array(NF))
    this.now = this.cars.map(() => new Float32Array(NF))
    this.v = this.cars.map(() => ({ gp: 0, gr: 0 }))
    this.movers.me = this.v[0] // for whoever keeps an eye on you
    this.crowd.people = this.movers.people = people
    this.tools = new Tools(this)
    this.surf = this.mode === 'show' ? null : new Surf(this)
    this.weather?.begin()
    this._cover()
    this.reset()
    if (paint) this.hero.paint(paint)
    if (!/show|garage|hub/.test(mode)) {
      this.tape = new Tape(this)
      if (mode !== 'race') this.ghost = new Ghost(this, guest)
      this.emit = (e, d) => {
        this.tape.note(e, d)
        this.ghost?.note(e, d)
        emit(e, d)
        this.narrator?.note(e, d)
      }
      this.narrator = map.narrator?.(this) // a sheet may have somebody who remarks on how you drive (narrator.js)
    } // notes for the flip-book (replay.js), and your best lap on tracing paper (ghost.js)
  }
  async ready() {
    await Promise.all([this.hero.load(), this.ghost?.ready()])
    this.tools.desk?.begin()
    this.ghost?.begin()
    return this
  }
  /** Everything that is going to be drawn. Found by looking: whatever keeps a scene, a few steps from here (the page, the car, the ring, the weather, the tools). Materials that are kept on their own, to be put on something later, come in one more scene. */
  scenes() {
    const scenes = new Set(),
      loose = new THREE.Scene(),
      nothing = new THREE.BufferGeometry(),
      seen = new Set([this.gl, this.map, this.data, this.audio]),
      look = (o, steps) => {
        seen.add(o)
        for (const v of Object.values(o))
          if (v?.isScene) scenes.add(v)
          else if (v?.isMaterial) loose.add(new THREE.Mesh(nothing, v))
          else if (steps && v && typeof v === 'object' && !seen.has(v) && !v.isObject3D && !v.isMaterial && !(v.length > 8))
            look(v, steps - 1)
      }
    look(this, 3)
    return scenes.add(loose)
  }
  /** Hand all shaders to the graphics driver at once. It translates them on the side, and the cover goes on moving meanwhile; used for the first time without this, each would stop everything until it is ready. */
  async translate() {
    const all = new Set()
    for (const s of this.scenes()) s.traverse((o) => [o.material].flat().forEach((m) => m?.isShaderMaterial && all.add(m)))
    await translated(this.gl, all)
  }
  _cover() {
    const c = (this.cc = 8),
      w = (this.cw = Math.ceil((this.data.nx * 64) / c)),
      h = Math.ceil((this.data.nz * 64) / c),
      a = (this.cells = new Uint8Array(w * h))
    let n = 0
    const q = {}
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = this.data.x0 + (i + 0.5) * c,
          z = this.data.z0 + (j + 0.5) * c
        this.road.nearest(x, z, -1, q)
        if (Math.max(Math.abs(q.d), q.dist) - q.w / 2 < 11) {
          a[j * w + i] = 1
          n++
        }
      }
    this.cellN = n
    this.painted = 0
  }
  reset() {
    this.tape?.reset()
    this.time = 100
    this.scale = 1
    this.want = 1
    this.slowT = 0
    this.slowWait = 0
    this.phase = this.mode === 'show' ? 'race' : 'intro'
    this.phaseT = 0
    this.acc = 0
    this.hk = 0
    this.hn = 0
    this.ht = 0
    this.lapT = 0
    this.raceT = 0
    this.times = []
    this.bestLap = null
    this.lap = 1
    this.pos = this.cars.length
    this.undos = 3
    this.done = false
    this.place = 0
    this.wrong = 0
    this.wetT = 0
    this.jamT = this.pitT = this.okT = 0
    this.home = null
    this.tick = 0
    this.count = 4
    this.clockLeft = 120
    this.finished = []
    this.solids.reset()
    this.crowd.reset()
    this.hero.stains?.reset()
    this.movers.reset()
    this.ramps.reset(this.time)
    this.weather?.reset()
    this.narrator?.reset()
    this.burstLap = 0
    this.tools.reset()
    this.flocks.reset()
    this.marks.reset()
    this.puffs.reset()
    this.splint.reset()
    this.path.length = 0
    this.score.reset()
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) this.cells[i] = 1
    this.painted = 0
    this.page.stamps.length = 0
    this.tradeT = this.lastT = 0
    this.punches = []
    this.floods = []
    this.waves = [] // all of them, also those that have run out: for the flip-book
    this.lead = 0
    this.dentT = this.boomT = -9
    this.splash = 0 // points for what the last boom has thrown up
    this.words.reset()
    this.page.washSheet(this.mode === 'show' ? 1 : 0)
    this.page.u.uSkySoak.value = this.mode === 'show' ? 1 : 0.1
    this.soakT = 0
    this.airT = 0
    this.jolt = 0
    this.lastDir = 0
    this.woke = false
    this.cars.forEach((c, i) => {
      const [s, d] = this._grid(i),
        p = this.road.at(s, d, {})
      c.place(p.x, p.y, p.z, p.yaw)
      c.ink = 0
      c.prog = wrapD(s - this.start, this.L)
      c.ls = c.s
      c.lapT = 0
      c.fin = 0
      c.save(this.prev[i])
      c.save(this.now[i])
    })
    this.score.ink = this.mode === 'free' ? 1 : 0.35
    this.chase.snap(this.car)
    this._view(1)
    if (this.mode === 'garage') {
      const c = this.car
      c.place(0, 0, 0, 0)
      c.save(this.prev[0])
      c.save(this.now[0])
      this.page.washSheet(1)
      this.phase = 'race'
    }
    const R = this.page.u.uReveal.value
    R.set(this.car.x, this.car.z, this.mode === 'show' || this.mode === 'garage' ? 1e6 : 0, 0.045)
  }
  /** Where car i waits for the start: metres along the road, and left of its middle. The player is the last on the grid. */
  _grid(i) {
    const k = i === 0 ? this.cars.length - 1 : i - 1,
      right = k % 2
    return [this.start - 7 - Math.floor(k / 2) * 8 - right * 3.5, this.mode === 'race' ? (right ? -2.7 : 2.7) : 0]
  }
  /** The sheet is to be drawn w x h, and laid into a picture of W x H (all in pixels). */
  size(w, h, W, H) {
    this.page.setSize(w, h, W, H)
  }
  go() {
    this.phase = 'race'
    this.phaseT = 0
    this.emit('go')
  }
  // ---- time
  /** real: seconds since the last frame. inp: the player's wishes. */
  frame(real, inp, aspect) {
    real = Math.min(real, 0.05)
    this.phaseT += real
    if (this.mode === 'garage') return this._garage(real, aspect)
    const R = this.page.u.uReveal.value
    if (R.z < 1200) R.z += real * (9 + R.z * 1.15)
    if (this.phase === 'rewind') {
      this._rewind()
      this._view(1, true)
      this._after(real, aspect)
      return
    }
    if (this.phase === 'intro' && this.phaseT > (this.skip ? 0.1 : (this.arrive?.secs ?? 3.6))) {
      this.phase = 'grid'
      this.phaseT = 0
      this.count = 4
    }
    if (this.phase === 'grid') {
      const c = 3 - Math.floor(this.phaseT / 0.72)
      if (c !== this.count && c >= 0) {
        this.count = c
        this.emit('count', c)
        if (c === 0) this.go()
      }
    }
    this.slowWait -= real
    if (this.slowT > 0) {
      this.slowT -= real
      this.want = 0.32
    } else this.want = 1
    this.scale = lerp(this.scale, this.want, damp(this.want < this.scale ? 30 : 7, real))
    this.acc += real * this.scale
    if (inp?.undo) this.undo()
    if (inp?.reset) this.putBack()
    if (inp?.cam) this.chase.mode = (this.chase.mode + 1) % 3
    if (inp?.tool) this.tools.use(this.car)
    let k = 0
    while (this.acc >= H && k++ < 14) {
      this.acc -= H
      this.now.forEach((a, i) => this.prev[i].set(a))
      this._step(inp)
      this.cars.forEach((c, i) => c.save(this.now[i]))
    }
    if (k >= 14) this.acc = 0
    this._view(this.acc / H)
    this._after(real, aspect)
  }
  _step(inp) {
    const t = (this.time += H),
      race = this.phase === 'race' || this.phase === 'finish',
      bot = this.mode === 'show' || this.done,
      C = this.cars,
      I = bot ? this.bots[0].step(H) : inp || {}
    this.tick++
    this.weather?.step(t)
    this.ramps.step(t, C)
    if (race) this.tools.step(t, H)
    this.narrator?.step(t)
    this.car.ink = this.score.ink
    for (let i = 0; i < C.length; i++) {
      const c = C[i],
        own = i < this.people,
        q = this.tools.hands(i, this.wish(i, I))
      c.step(H, race ? q : { steer: own ? q.steer || 0 : 0, throttle: 0, brake: 1, hand: true })
      if (race) this.tools.push(i, t, H)
      if (own && this.phase !== 'finish') {
        if (c.shifted) this.audio?.shift(c.gear, i)
        if (c.kicked) this.audio?.skid(c.surf, i)
      }
      if (!race) {
        c.vx *= 0.9
        c.vz *= 0.9
        c.rpm = Math.max(c.rpm, 0.12 + (own ? q.throttle || 0 : 0.4) * 0.62 * (0.8 + 0.2 * Math.sin(t * 40)))
      }
      if (own || (this.tick + i) % 2 === 0) this.solids.car(c, t, i)
      if (c.c.edge < 15) {
        let ds = c.s - c.ls
        if (ds > this.L / 2) ds -= this.L
        if (ds < -this.L / 2) ds += this.L
        if (Math.abs(ds) < this.L * 0.3) c.prog += ds
        else {
          const at = (((c.s - this.start) % this.L) + this.L) % this.L
          c.prog = at + this.L * Math.floor((c.prog - at) / this.L)
        } // too much for a shortcut: this lap does not count, but the line stays where it is drawn
        c.ls = c.s
      } // far from the road, the nearest piece of it says nothing about how far you have come
      c.hand = !!q.hand
    }
    for (let i = 0; i < C.length; i++)
      for (let j = i + 1; j < C.length; j++) {
        if (this.tools.apart(i, j, t)) continue
        const h = Solids.pair(C[i], C[j])
        if (h > 1.5 && i < this.people) this._touched(i, j, h, t)
      }
    if (this.tick % 2 === 0) this.solids.bodiesStep(H * 2, t)
    if (this.tick % 3 === 0) this.crowd.step(t, C)
    if (this.tick % 2 === 0) {
      this.movers.lap = this.lap
      this.movers.finale = this.finale
      this.movers.calm = !this.chase.rough
      this.movers.over = this.done
      this.movers.bell = this.finale || (/race|trace/.test(this.mode) && this.lap === this.laps - 1)
      this.movers.step(t, C)
      this.words.step(t, C)
    }
    if (this.tick % 9 === 0) {
      this.flocks.step(t, C, this.bangs)
      this.bangs.length = 0
    }
    if (race) this._rules(I)
    this._run(t)
    if (race) this.hero.stains?.step(t, this.car)
    this.tape?.hear()
    this._events(t)
    this.tape?.step()
    if (race && !this.done) this.ghost?.step()
    this.ht += H
    if (this.ht >= HSTEP && race) {
      this.ht -= HSTEP
      this._remember()
    }
  }
  /** What does the driver of car i want? I: the player's own wishes. */
  wish(i, I) {
    return i ? this.bots[i].step(H) : I
  }
  /** Car i, with somebody at the wheel, and car j have run into each other, h metres a second hard. */
  _touched(i, j, h, t) {
    const c = this.cars[i],
      o = this.cars[j]
    c.jolt = Math.max(c.jolt, clamp(h / 14))
    this.audio?.hit('car', clamp(h / 12), 0)
    this.tape?.bang(o, h)
    if (h > 4) this.tools.remarks.bump(j)
    if (h > 5 && t - (this.tradeT || 0) > 1.5 && ((this.tradeT = t), true)) this._pop('TRADED PAINT', o.x, o.y + 1.4, o.z, 40, 0.4)
  }
  /** The end is near: the last lap, the last forty seconds of a drift, or a free sketch that has gone on for two minutes. Then the giant of the sheet wakes. */
  get finale() {
    return this.mode === 'drift'
      ? this.raceT > 80
      : this.mode === 'free'
        ? this.raceT > 120
        : this.lap >= this.laps && this.phase !== 'intro'
  }
  _rules(I) {
    const c = this.car,
      S = this.score,
      t = this.time
    if (this.woke !== this.finale) {
      this.woke = this.finale
      if (this.woke && this.map.giant) {
        this.emit('finale', this.map.giant)
        this.audio?.hit('waking', 0.8, 0)
        this.tape?.wakes(c)
      }
    }
    if (!this.done) {
      this.raceT += H
      this.lapT += H
      if (this.mode === 'drift') {
        this.clockLeft -= H
        if (this.clockLeft <= 0) this._finish()
      }
    }
    const wasBoost = I.boost && S.ink > 0 && this.mode !== 'show'
    if (wasBoost && c.grounded) S.ink = Math.max(0, S.ink - H * (this.mode === 'free' ? 0.12 : 0.36))
    if (!this.done && this.mode !== 'show') {
      const r = S.tick(H, c, c.grounded)
      if (r?.bank) {
        this.emit('bank', r.bank)
        this._flood(r.bank.v)
      }
      if (r?.up) this._rise()
      this._ahead(H)
    }
    if (c.slide && c.speed > 11 && Math.abs(c.beta) > 0.42) {
      const side = Math.sign(c.beta)
      if (this.lastDir && side !== this.lastDir) this._pop('SWITCHBACK', c.x, c.y + 1.8, c.z, 120, 0.8)
      this.lastDir = side
      this.lastT = t
    } else if (t - (this.lastT || 0) > 1.6) this.lastDir = 0 // from a real slide one way to a real slide the other
    if (this.mode !== 'show' && !this.done) {
      const g = S.gold,
        was = this.goldWas || 0
      if (S.inGold && !this.goldIn) {
        this.goldBeat = true
        this.emit('gold', { on: true, t: g })
        this.audio?.gold?.(true)
      } else if (!S.inGold && this.goldIn) {
        this.emit('gold', { on: false, t: was })
        this.audio?.gold?.(false)
      }
      this.goldIn = S.inGold
      if (g > 0 && Math.floor(g) > Math.floor(was)) {
        this.goldBeat = true
        const n = Math.floor(g)
        this.audio?.gold?.(true, n)
        if (n === 1 && this.map.golden)
          this.movers.events.push({ type: 'trigger', x: c.x, y: c.y, z: c.z, sound: this.map.golden, score: 0 })
        this.emit('held', n)
        if (n === 2 || n === 4 || n === 7 || (n > 7 && n % 4 === 0))
          this._pop(n === 2 ? 'HELD' : n === 4 ? 'STILL HELD' : 'GOLDEN LINE', c.x, c.y + 2, c.z, n * 60, 0.6, 'gold')
      }
      this.goldWas = g
    } // holding it in the gold
    if (this.tick % 5 === 0 && this.data.nibs && this.mode !== 'show')
      for (let i = 0; i < this.data.nibs.length; i++) {
        const n = this.data.nibs[i]
        if (this.solids.broken[n.id] || Math.abs(n.x - c.x) > 3 || Math.abs(n.z - c.z) > 3 || Math.abs(n.y - c.y - 0.6) > 2.6) continue
        this.solids.smash(n.id, t, [c.x, c.y, c.z], [c.vx * 0.4, 6, c.vz * 0.4], 0)
        this.emit('nib', { i, of: this.data.nibs.length })
        this.audio?.ui('nib')
      }
    if (!c.grounded) this.airT += H
    else if (this.airT > 0) {
      if (this.airT > 0.42 && this.mode !== 'show') {
        S.stats.air += this.airT
        this._pop(`AIR ${this.airT.toFixed(1)} S`, c.x, c.y + 2, c.z, Math.round(this.airT * 160), 1)
      }
      this.airT = 0
    }
    if (c.landed) {
      this.audio?.land(c.landed)
      this.jolt = Math.max(this.jolt, c.landed * 0.8)
      for (let i = 0; i < 6; i++) this._dust(c.x + this.r.range(-1.4, 1.4), c.y + 0.2, c.z + this.r.range(-1.4, 1.4), 0.9, 0xd9d2c4, 0.7)
    }
    if (this.mode === 'race' || this.mode === 'show')
      this.cars.forEach((k, i) => {
        const lap = Math.floor(k.prog / this.L) + 1
        if (i === 0 && lap > this.lap && !this.done) {
          this.lap = lap
          const lt = this.lapT
          this.times.push(lt)
          this.bestLap = Math.min(this.bestLap ?? 1e9, lt)
          this.lapT = 0
          if (lap > this.laps && this.mode === 'race') this._finish()
          else if (this.mode === 'race') {
            this.emit('lap', { lap, time: lt })
            this.audio?.ui('lap')
          }
        }
        if (this.mode === 'race' && k.prog >= this.laps * this.L && !k.fin) {
          k.fin = this.raceT
          this.finished.push(i)
        }
      })
    if (this.mode !== 'race' && !this.done) {
      const lap = Math.floor(c.prog / this.L) + 1
      if (lap > this.lap) {
        this.lap = lap
        this.times.push(this.lapT)
        this.bestLap = Math.min(this.bestLap ?? 1e9, this.lapT)
        if (this.mode === 'trace' && lap > this.laps) this._finish()
        else this.emit('lap', { lap, time: this.lapT })
        this.lapT = 0
      }
    }
    if (this.done && this.mode === 'race') this.pos = this.place
    else if (this.tick % 12 === 0) {
      const me = c.prog + (c.fin ? 1e6 - c.fin : 0)
      this.pos = 1 + this.cars.filter((k, i) => i && k.prog + (k.fin ? 1e6 - k.fin : 0) > me).length
    }
    if (!this.done && this.mode !== 'show') {
      // jammed and trying to get out, or down a hole: lifted back onto the road
      const G = c.c,
        trying = (I.throttle || 0) > 0.4 || (I.brake || 0) > 0.4
      this.jamT = trying && c.speed < 2 ? (this.jamT || 0) + H : Math.max(0, (this.jamT || 0) - H * 3)
      this.pitT =
        c.grounded && !c.on && G.edge > 3 && G.roadY - c.y > 3 && c.speed < 12 ? (this.pitT || 0) + H : Math.max(0, (this.pitT || 0) - H)
      if (this.jamT > 2.2 || this.pitT > 4) this.putBack()
    }
    const back = c.speed > 6 && Math.cos(wrapPi(Math.atan2(c.vx, c.vz) - this.road.yaw[c.hint])) < -0.4 && c.on
    this.wrong = back ? this.wrong + H : 0
    this.wetT = c.wet && c.grounded ? this.wetT + H : 0
    if (this.wetT > 0.7 || c.y < this.ground.land(c.x, c.z) - 6) {
      this.audio?.hit('water', 1, 0)
      this.tape?.splash(c)
      this.putBack()
    }
    const D = this.data
    if (c.x < D.x0 + 6 || c.z < D.z0 + 6 || c.x > D.x0 + D.nx * 64 - 6 || c.z > D.z0 + D.nz * 64 - 6) this.putBack()
    for (let i = this.people; i < this.cars.length; i++) {
      const k = this.cars[i],
        b = this.bots[i]
      if ((k.wet && k.grounded) || (!k.wings && Math.abs(k.d) > k.roadW * 1.6 + 14) || b.tries > (k.on ? 1 : 0)) {
        this._back(k)
        b.tries = b.back = 0
      }
    }
  }
  _finish() {
    this.done = true
    this.place = this.mode === 'race' ? 1 + this.finished.filter((i) => i).length : 0
    if (this.score.pts > 0) this.emit('bank', this.score.bank())
    this.phase = 'finish'
    this.phaseT = 0
    this.slowT = 0.9
    this.emit('finish', this.result())
  }
  result() {
    return {
      mode: this.mode,
      map: this.map.id,
      mood: this.map.mood?.id,
      place: this.place,
      of: this.cars.length,
      time: this.raceT,
      best: this.bestLap,
      laps: this.times.slice(),
      score: this.score.total,
      chain: this.score.best,
      longest: this.score.longest,
      stats: { ...this.score.stats },
      coverage: this.painted / Math.max(1, this.cellN)
    }
  }
  // ---- what happened
  /** Something that does not give. all: the chain is over, however long it was. */
  _smudge(all = false) {
    if (!all && this.time - (this.dentT ?? -9) < 1) return // one wall is one wall, however often it is touched
    const was = this.score.smudge(all)
    if (was.to) {
      this.dentT = this.time
      this.emit('dent', was)
    } else if (was > 150) this.emit('smudge', Math.round(was))
  }
  /** The multiplier has gone up, in the middle of whatever is going on. */
  _rise() {
    const m = this.score.mult
    this.emit('mult', m)
    this.audio?.word(m)
    if (m < 3) return
    // Colour leaves the car, overtakes it and runs down the street in front of it: a little farther with every step. And every fifth step something really goes off
    const boom = m % 5 === 0,
      k = clamp(m / 30)
    if (boom)
      this._wave({ far: Math.min(420, 70 + 9 * m), r: 21 + 14 * k, k: 0.45 + 0.55 * k, boom: 1 + (m >= 15) + (m >= 30), tall: 5 + 4.5 * k })
    else this._wave({ far: Math.min(260, 34 + 7 * m), r: 15 + 8 * k, k: 0.1 + 0.3 * k, tall: m < 4 ? 0 : 1.2 + 2 * k })
  }
  /** A chain is cashed in, and all of its colour runs out at once: the better the chain, the farther. */
  _flood(v) {
    if (v < 250) return
    const size = Math.sqrt(v)
    this._wave({
      far: clamp(24 + size * 1.6, 40, 620),
      r: clamp(17 + size * 0.2, 20, 40),
      k: clamp(size / 110, 0.15, 1),
      boom: v > 20000 ? 1 : 0,
      tall: clamp(size / 42, 0, 9),
      last: true
    })
  }
  /**
   * Colour on its way down the street, faster than any car, and the town jumps as it passes (lift() in src/ink/cast.js).
   * far, r: so many metres, and so wide. k: how much of an event it is, 0 to 1. tall: so many metres it shoots up on both sides of the road (surf.js). boom: 1 to 3, whatever stands loose there goes up in the air with it. last: this is the one that ends a chain.
   */
  _wave({ far, r, k, tall = 0, boom = 0, last = false }) {
    const c = this.car,
      t = this.time,
      ahead = c.speed > 3 ? Math.atan2(c.vx, c.vz) : c.yaw,
      f = {
        t,
        n: Math.ceil(Math.min(far, this.road.length * 0.9) / (r * 0.75)),
        i: 0,
        r,
        s: Math.abs(c.d) < c.roadW / 2 + 8 ? c.s : null, // somewhere out in the fields there is no street to run down
        way: Math.cos(ahead - this.road.yaw[c.hint]) < 0 ? -1 : 1,
        x: c.x,
        z: c.z,
        yaw: ahead,
        dt: last ? 0.13 : (r * 0.75) / (c.speed + 52), // seconds from one patch to the next. The last one is gone in a moment; the others stay in sight for a while
        k,
        tall,
        boom: this.little ? 0 : boom,
        who: Math.max(0, this.cars.indexOf(c))
      }
    this.floods.push(f)
    this.waves.push(f)
    const loud = boom || last
    this.audio?.hit('flood', k, 0)
    this.tape?.flood(c, k, loud ? f : null)
    if (!loud) return
    this.movers.fire('flood', t) // whoever on this sheet has an opinion about colour
    if (boom) this.boomT = t
    if (boom && !last) {
      const p = this._along(f, 16)
      this.punch(0.45 + 0.4 * k, p.x, c.y + 2, p.z)
      this.audio?.hit('fireworks', 0.5 + 0.5 * k, 0)
      this.tape?.boom(c, 0.5 + 0.5 * k)
    }
  }
  /** Where the wave f is when it has come so many metres, or a place beside it: side metres to the left of the road. */
  _along(f, far, side = 0, o = _spot) {
    if (f.s !== null) return this.road.at(f.s + f.way * far, side, o)
    const s = Math.sin(f.yaw),
      co = Math.cos(f.yaw)
    o.x = f.x + s * far + co * side
    o.z = f.z + co * far - s * side
    o.yaw = f.yaw
    o.y = undefined // (as high as the land there, and as wide as a road)
    o.w = undefined
    return o
  }
  /** One step of every colour that is on its way. */
  _run(t) {
    for (const f of this.floods)
      while (f.i < f.n && t >= f.t + f.i * f.dt) {
        const far = f.r * (0.35 + 0.75 * f.i),
          { x, z } = this._along(f, far)
        this.page.soak(x, z, f.r, 1, 0.9)
        this._colour(x, z, f.r * 0.9)
        this.crowd.cheer(t, x, z, f.r)
        this.bangs.push([x, z])
        if (f.k > 0.18 || f.boom) this._fountains(f, far, t)
        // what is light and stands about loose. Not the whole street: something has to be left for the next one
        if (f.boom && f.i > 0 && far < 46 + 22 * f.boom)
          this.solids.blast(t, { x, z, y: this.ground.land(x, z) + 1.5, r: f.r * 0.62, power: [6, 8, 12][f.boom - 1], most: 5 }, f.who) // (12: pieces of houses)
        f.i++
      }
    if (this.floods.length && this.floods[0].i >= this.floods[0].n) this.floods.shift()
  }
  /** On both sides of the road colour shoots up as the wave goes past. */
  _fountains(f, far, t) {
    const c = this.cars[f.who],
      w = c.roadW / 2 + 1.6,
      hues = huesOf(this.map),
      tall = 6 + 8 * f.k + 3 * f.boom
    for (const side of [w, -w]) {
      const { x, z } = this._along(f, far + this.r.range(-4, 4), side + Math.sign(side) * this.r.range(0, 2)),
        near = Math.hypot(x - c.x, z - c.z)
      if (near > 190) continue
      const y = this.ground.land(x, z),
        hue = hues[1 + ((f.i + (side > 0 ? 2 : 0)) % 4)],
        n = near < 90 ? 2 + f.boom : 1
      for (let i = 0; i < n; i++)
        this.puffs.add(
          x,
          y + 0.4,
          z,
          (0.7 + 0.5 * f.k) * (1 + i * 0.35),
          this.r.range(-1.6, 1.6),
          tall * (1 - i * 0.22),
          this.r.range(-1.6, 1.6),
          -1.2,
          0.75 + 0.5 * f.k,
          t,
          hue,
          1,
          0.95
        )
      if (near < 110) this.splint.burst(x, y + 0.3, z, 5 + 5 * f.boom, 0.7 + 0.4 * f.boom, 0, tall * 0.8, 0, t)
    }
  }
  /**
   * While somebody slides, the colour keeps ahead of them: nothing at first, and with every step of the multiplier the front of it is farther down the street, until one drives into a town that has been painted long before one gets there.
   * this.lead: so many metres it is in front just now.
   */
  _ahead(dt) {
    const c = this.car,
      m = this.score.mult
    this.lead = Math.max(0, (this.lead || 0) - c.speed * dt) // the car catches up with it
    if (m < 4 || !c.slide || !c.grounded || c.speed < 8 || Math.abs(c.d) > c.roadW / 2 + 8) return
    const to = Math.min(170, (m - 3) * 8)
    if (this.lead + 9 > to) return
    this.lead = Math.max(this.lead + 9, 12)
    const way = Math.cos(Math.atan2(c.vx, c.vz) - this.road.yaw[c.hint]) < 0 ? -1 : 1,
      { x, z } = this.road.at(c.s + way * this.lead, 0, _spot),
      r = 13 + Math.min(12, m * 0.5)
    this.page.soak(x, z, r, 1, 0.8)
    this._colour(x, z, r * 0.9)
  }
  /** For the page: the two latest waves that are on their way at this moment. Worked out from the clock, so an UNDO takes them back and the flip-book has them too. */
  _crests() {
    const U = this.page.u,
      t = this.time,
      at = U.uCrest.value,
      how = U.uCrestK.value
    let n = 0
    if (this.chase.rough)
      for (let i = this.waves.length; i-- && n < 2; ) {
        const f = this.waves[i],
          age = t - f.t
        if (age < 0) continue
        const run = (f.r * 0.75) / f.dt, // metres a second
          all = f.n * f.r * 0.75
        if (age > 8) break // (they are in the order in which they began, and none is on its way for longer)
        const far = age * run
        if (far > all + run * 0.55) continue
        const { x, z, yaw } = this._along(f, far, 0, _crest),
          w = f.s !== null && f.way < 0 ? -1 : 1
        at[n].set(x, z, Math.sin(yaw) * w, Math.cos(yaw) * w)
        how[n].set(
          (0.25 + 1.9 * f.k) * clamp(age / 0.12) * clamp((all + run * 0.55 - far) / (run * 0.4)),
          1 / (run * 0.5),
          1 / (f.r * 1.5) ** 2,
          far
        )
        n++
      }
    for (; n < 2; n++) how[n].x = 0
  }
  /** The horn: birds go up, and whoever is in the way makes room. */
  honk() {
    if (this.phase !== 'race' || this.mode === 'show') return
    const c = this.car
    this.audio?.horn?.()
    this.tape?.horn(c)
    this.bangs.push([c.x, c.z])
    this.crowd.honk(this.time, c)
  }
  /** Something enormous has happened at x y z: two or three frames of pure ink (impact() in src/ink/glsl2.js). k: 0 to 1. Rare on purpose, and never for people who have switched the shaking off. */
  punch(k, x, y, z) {
    const last = this.punches[this.punches.length - 1]
    if (this.mode === 'show' || !this.chase.rough || (last && this.time - last.t < 1.1)) return
    this.punches.push({ t: this.time, k, x, y, z })
    this.jolt = Math.max(this.jolt, k)
  }
  /** The noise of it, as letters: on the edge of the road a little ahead, on the side where it happened, so that the reader sees it before it is behind them. */
  _loud(e, t) {
    if (this.mode === 'show') return
    const c = this.car,
      v = Math.hypot(c.vx, c.vz) || 1,
      ux = c.vx / v,
      uz = c.vz / v,
      side = (e.x - c.x) * uz - (e.z - c.z) * ux > 0 ? 1 : -1,
      onRoad = Math.abs(c.d) < this.road.at(c.s, 0, {}).w / 2 + 6 && ux * Math.sin(c.yaw) + uz * Math.cos(c.yaw) > 0.5
    let x = e.x + ux * (3 + v * 0.42) + uz * side * 3.4,
      z = e.z + uz * (3 + v * 0.42) - ux * side * 3.4
    if (onRoad) {
      const q = this.road.at((c.s + 8 + v * 0.5) % this.L, 0, {}),
        d = side * (q.w / 2 - 0.8)
      x = q.x + Math.cos(q.yaw) * d
      z = q.z - Math.sin(q.yaw) * d
    }
    const yaw = Math.atan2(this.cam.position.x - x, this.cam.position.z - z)
    this.words.crash(e.kind, e.i, {
      t,
      x,
      y: this.ground.at(x, z, c.y + 2, -1, _g).y + 0.05,
      z,
      yaw,
      size: clamp(1.4 + e.size * 0.3 + v * 0.025, 1.8, 3.6)
    })
  }
  /** Something enormous has put a foot down (movers.js): the picture jumps, dust flies in a ring, birds and people leave, and the paper there takes up colour. */
  _stomp({ x, y, z, stomp: k }) {
    this.thud = k * clamp(1.3 - Math.hypot(x - this.car.x, z - this.car.z) / 90) // what is felt of it (src/core/feel.js)
    this.jolt = Math.max(this.jolt, k * 0.9)
    this.bangs.push([x, z])
    this.crowd.scatter(this.time, x, z, 12 + 10 * k)
    if (this.mode !== 'show' && !this.done) this.page.soak(x, z, 9 + 8 * k, 1, 0.7)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + this.r() * 0.5,
        s = Math.sin(a),
        o = Math.cos(a)
      this._dust(x + s * 2, y + 0.3, z + o * 2, 0.9 + k, 0xe9dcc4, 0.8, s * 7, o * 7)
    }
  }
  /** Which frame of a punch is on now? Worked out from the clock, so slow motion holds it and UNDO takes it back. */
  _punched() {
    const U = this.page.u.uImpact.value,
      P = this.punches
    let i = P.length - 1
    while (i >= 0 && P[i].t > this.time) i--
    const age = i < 0 ? 1 : this.time - P[i].t
    U.y = age < 0.02 ? 1 : age < 0.042 ? 2 : age < 0.07 ? 3 : 0
    if (!U.y) return
    _p.set(P[i].x, P[i].y, P[i].z).project(this.cam)
    U.set(P[i].k, U.y, clamp(_p.x * 0.5 + 0.5, -0.2, 1.2), clamp(_p.y * 0.5 + 0.5, -0.2, 1.2))
  }
  _pop(text, x, y, z, points = 0, step = 0.25, kind = '') {
    if (this.mode === 'show' || this.done) return
    const up = this.score.add(points, step)
    this.emit('pop', { text, points, x, y, z, kind })
    if (up) this._rise()
  }
  _pan(x, z) {
    const e = this.cam.matrixWorld.elements,
      dx = x - this.cam.position.x,
      dz = z - this.cam.position.z,
      d = Math.hypot(dx, dz) || 1
    return clamp((dx * e[0] + dz * e[2]) / d)
  }
  _dust(x, y, z, r, col, life = 0.9, vx = 0, vz = 0, k = 0.7) {
    this.puffs.add(
      x,
      y,
      z,
      r * this.r.range(0.7, 1.3),
      vx + this.r.range(-1.4, 1.4),
      this.r.range(0.4, 1.6),
      vz + this.r.range(-1.4, 1.4),
      0.35,
      life * this.r.range(0.7, 1.3),
      this.time,
      col,
      k
    )
  }
  _events(t) {
    const E = this.solids.events,
      S = this.score,
      c = this.car
    let shown = 0
    for (const e of E) {
      const near = Math.hypot(e.x - c.x, e.z - c.z),
        vol = clamp(1.15 - near / 60)
      if (e.type === 'break') {
        if (this.bangs.length < 12) this.bangs.push([e.x, e.z])
        const big = e.size > 2.4 || e.kind === 'stone'
        if (vol > 0) {
          const go = () => this.audio?.hit(e.kind, clamp(0.25 + e.size * 0.16) * vol, this._pan(e.x, e.z))
          e.fall ? setTimeout(go, (e.fall * 1000) / Math.max(0.3, this.scale)) : go()
        }
        if (near < 70) {
          const n = big ? 3 : 1
          for (let i = 0; i < n && !e.fall; i++)
            this._dust(
              e.x + this.r.range(-1, 1) * e.size * 0.4,
              e.y + this.r.range(-0.6, 0.6),
              e.z + this.r.range(-1, 1) * e.size * 0.4,
              0.4 + Math.min(4, e.size) * 0.15,
              DUST[e.kind] ?? 0xffffff,
              0.65,
              c.vx * 0.35,
              c.vz * 0.35
            )
        }
        if (near < 60 && !e.fall)
          this.splint.burst(e.x, e.y, e.z, Math.min(34, Math.round(5 + e.size * 6)), Math.min(3, e.size), c.vx * 0.55, 4, c.vz * 0.55, t)
        if (e.by === 0 && big && !e.fall && c.speed > 9 && t - this.boomT > 0.8) this._loud(e, t) // (what a wave has thrown up makes no words: there is enough to look at)
        if (e.by === 0) {
          S.stats.smashed++
          if (!this.done && this.mode !== 'show') this.page.soak(e.x, e.z, 4 + e.size, 1, 1.2)
          if (e.kind === 'stone' && c.speed > 12) {
            if (e.group && e.group === S.group && t - S.groupT < 1.4) {
              S.groupN++
              if (S.groupN === 3) {
                S.stats.houses++
                this._pop('NEW DOOR', e.x, e.y + 1, e.z, 250, 1, 'big')
                this.punch(0.6 + c.speed / 120, e.x, e.y, e.z)
              }
            } else {
              S.group = e.group
              S.groupN = 1
            }
            S.groupT = t
            if (this.slowWait <= 0 && this.mode !== 'show') {
              this.slowT = 0.42
              this.slowWait = 5
            }
            this.jolt = Math.max(this.jolt, 0.8)
          }
          if (t - this.boomT < 0.8)
            this.splash += e.score * 0.5 // all of it together, when the wave has gone past
          else if (e.name && e.name !== 'nib' && shown++ < 2) this._pop(e.name.toUpperCase(), e.x, e.y + 1.2, e.z, e.score, 0.2)
          else S.add(this.done ? 0 : e.score * 0.5, 0.05, 0.008)
        }
      } else if (e.type === 'toss') {
        this.audio?.hit(e.kind, 0.5 * vol, this._pan(e.x, e.z))
        if (e.by === 0) {
          S.stats.smashed++
          if (t - this.boomT < 0.8) this.splash += e.score || 10
          else if (shown++ < 1) this._pop((e.name || e.kind).toUpperCase(), e.x, e.y + 1, e.z, e.score || 10, 0.12)
        }
      } else if (e.type === 'knock') {
        if (vol > 0.2) this.audio?.hit(e.kind, e.strength * 0.5 * vol, this._pan(e.x, e.z))
      } else if (e.type === 'bump' && e.by === 0) {
        this.audio?.hit(e.kind, clamp(0.3 + e.strength), this._pan(e.x, e.z))
        this.jolt = Math.max(this.jolt, e.strength)
        for (let i = 0; i < 3; i++) this._dust(e.x, e.y, e.z, 0.4, 0xffffff, 0.5, e.nx * 3, e.nz * 3)
        if (e.strength > 0.55) {
          this._smudge()
        } else if (c.slide && e.tail && S.pts > 60) this._pop('KISSED THE WALL', e.x, e.y + 1.2, e.z, 90, 0.5)
      } else if (e.type === 'scrape' && e.by === 0) this.scrape = 1
    }
    E.length = 0
    if (this.splash > 0 && t - this.boomT > 0.55) {
      const p = this.road.at(c.s + 22, 0, _spot)
      this._pop(this.map.splash || 'SPLASH', p.x, c.y + 3, p.z, Math.round(this.splash / 5) * 5, 0.5, 'big')
      this.splash = 0
    }
    for (const e of this.movers.events) {
      if (e.type === 'trigger') {
        if (e.sound) this.audio?.hit(e.sound, 0.75 * (e.vol ?? 1), this._pan(e.x, e.z))
        if (e.stomp) this._stomp(e)
        if (e.shout) this.words.shout(e.shout.text, { t, x: e.x, y: e.y, z: e.z, yaw: Math.atan2(c.x - e.x, c.z - e.z), ...e.shout })
        if (e.punch && Math.hypot(e.x - c.x, e.z - c.z) < 90) this.punch(e.punch, e.x, e.y, e.z)
        if (e.pop) this._pop(e.pop, e.x, e.y, e.z, e.score, 0.3)
      } else if (e.type === 'soak') {
        this.page.soak(e.x, e.z, e.r, 1, 2)
        this._colour(e.x, e.z, e.r)
      } else if (e.by === 0) {
        this.audio?.hit(e.kind, clamp(0.3 + e.strength), this._pan(e.x, e.z))
        this.jolt = Math.max(this.jolt, e.strength)
        if (e.strength > 0.55) {
          this._smudge()
        }
      }
    }
    this.movers.events.length = 0
    for (const e of this.flocks.events) if (Math.hypot(e.x - c.x, e.z - c.z) < 40) this.audio?.hit('flutter', 0.5, this._pan(e.x, e.z))
    this.flocks.events.length = 0
    const P = this.crowd.events
    for (const e of P) {
      if (e.type === 'person') {
        this.audio?.hit('person', clamp(0.5 + e.speed / 60), this._pan(e.x, e.z))
        for (let i = 0; i < 3; i++) this._dust(e.x, e.y, e.z, 0.5, 0xffffff, 0.6)
        if (e.by === 0) {
          S.stats.figures++
          this.emit('person', e)
          this._pop(this.map.person || 'SCRIBBLED!', e.x, e.y + 1.3, e.z, 25, 0.15, 'person')
        }
      } else if (e.type === 'dive' && e.by === 0) {
        S.stats.close++
        this._pop('CLOSE', e.x, e.y + 0.4, e.z, 30, 0.2)
      } else if (e.type === 'freeze') this.emit('pop', { text: '!', points: 0, x: e.x, y: e.y + 0.4, z: e.z, kind: 'bang' })
    }
    P.length = 0
  }
  // ---- effects that follow the cars
  _after(real, aspect) {
    const t = this.time,
      c = this.car,
      v = this.v[0],
      dt = real * Math.max(0.05, this.scale),
      A = this.audio
    this.page.fu.uErase.value = this.phase === 'rewind' ? 1 : 0
    if (A) this.weather?.hear(A, t)
    if (A) this.map.hear?.(A, this)
    this.shot = ((this.shot || 0) + 1) % 2
    if (this.phase !== 'rewind') {
      const all = this.me ? [] : this.cars // with two people everybody's tyres are drawn once, not twice
      all.forEach((k, i) => {
        const own = i < this.people
        if (!own && (this.shot + i) % 2) return
        const x = k.x,
          s = Math.sin(k.yaw),
          co = Math.cos(k.yaw),
          a = Math.abs(k.beta),
          sl = k.slide ? clamp(0.25 + a * 1.3) : clamp(k.spin * 0.8 - 0.1) + (k.brakeLight && k.speed > 9 ? 0.35 : 0),
          on = k.grounded ? sl : 0
        for (const q of [1, -1]) {
          const { zF, xF, zR, xR } = k.T,
            px = x - s * zR + co * q * (xR + 0.01),
            pz = k.z - co * zR - s * q * (xR + 0.01)
          this.marks.put(
            i * 4 + (q > 0 ? 0 : 1),
            px,
            this.ground.land !== undefined ? this._gy(px, pz, k) : k.y,
            pz,
            k.speed > 2 ? Math.atan2(k.vx, k.vz) : k.yaw,
            own ? 0.36 : 0.26,
            on,
            t,
            own ? 0 : 1
          )
          if (own) {
            const fx = x + s * zF + co * q * xF,
              fz = k.z + co * zF - s * q * xF
            this.marks.put(
              i * 4 + 2 + (q > 0 ? 0 : 1),
              fx,
              this._gy(fx, fz, k),
              fz,
              k.speed > 2 ? Math.atan2(k.vx, k.vz) : k.yaw,
              0.26,
              on * smooth(0.3, 0.8, a) * 0.7,
              t,
              0
            )
          }
        }
      })
      this.soakT -= dt
      const heat = c.slide && c.grounded ? clamp(Math.abs(c.beta) * 1.5) * smooth(4, 14, c.speed) : 0
      if (this.map.burst && this.mode !== 'show' && heat > 0.3 && this.burstLap !== this.lap) {
        // the first real slide of a lap, on a sheet that asks for it: its colour comes all at once, so that nobody can miss what sliding is for
        const { r, sound } = this.map.burst
        this.burstLap = this.lap
        this.page.soak(c.x, c.z, r, 1, 0.75)
        this._colour(c.x, c.z, r * 0.8)
        this.movers.events.push({ type: 'trigger', x: c.x, y: c.y, z: c.z, sound, score: 0 })
      }
      if (this.mode !== 'show' && (heat > 0.12 || c.boosting > 0.4) && this.soakT <= 0) {
        this.soakT = 0.085
        const r = (6.5 + heat * 8 + c.boosting * 2) * (this.map.reach || 1)
        this.page.soak(c.x - Math.sin(c.yaw) * 1.4, c.z - Math.cos(c.yaw) * 1.4, r, 1, 1.5)
        this._colour(c.x, c.z, r)
      }
      this.smokeT = (this.smokeT || 0) - dt
      if (this.smokeT <= 0 && c.grounded && (heat > 0.18 || (c.spin > 0.5 && c.speed < 14))) {
        this.smokeT = lerp(0.075, 0.03, heat)
        const q = this.r.sign(),
          s = Math.sin(c.yaw),
          co = Math.cos(c.yaw),
          hue = this.map.theme?.smoke || [0xe9e4da, 0xd9dbe8, 0xf1e2d0]
        this.puffs.add(
          c.x - s * 1.7 + co * q * 1.0,
          c.y + 0.25,
          c.z - co * 1.7 - s * q * 1.0,
          this.r.range(0.5, 0.85) + heat * 0.7,
          c.vx * 0.1 - s * 1.5 + co * q * 1.2 + this.r.range(-1, 1),
          this.r.range(0.3, 1.0),
          c.vz * 0.1 - co * 1.5 - s * q * 1.2 + this.r.range(-1, 1),
          0.7,
          this.r.range(0.8, 1.5),
          t,
          this.r.pick(hue),
          0.75,
          0.9
        )
      }
      if (c.surf === 'grass' || c.surf === 'gravel' || c.surf === 'sand')
        if (c.speed > 8 && this.r() < dt * 26)
          this._dust(
            c.x - Math.sin(c.yaw) * 1.6,
            c.y + 0.25,
            c.z - Math.cos(c.yaw) * 1.6,
            0.8,
            c.surf === 'grass' ? 0xb9c98e : 0xdccba6,
            0.8,
            c.vx * 0.3,
            c.vz * 0.3
          )
    }
    const sk = this.page.u.uSkySoak,
      cv = this.painted / Math.max(1, this.cellN)
    if (this.mode !== 'show' && !this.me) sk.value = lerp(sk.value, clamp(0.12 + cv * 1.5), damp(0.8, real))
    this.jolt = Math.max(this.jolt * (1 - 7 * real), c.jolt * 0.9)
    if (this.phase === 'intro') this.arrive ? this.arrive(this, aspect) : this._introCam(aspect)
    else if (this.phase === 'finish' && this.phaseT > 1.6) this._orbit(real, aspect)
    else
      this.chase.step({ ...v, speed: c.speed, fwd: c.fwd, slide: c.slide, grounded: c.grounded, ay: c.ay }, real, aspect, {
        boost: c.boosting,
        jolt: this.jolt,
        high: this.tools.high(this.time, this.me)
      })
    const sp = this.rays,
      vp = _v.set(c.x + (c.vx / Math.max(1, c.speed)) * 90, c.y + 6, c.z + (c.vz / Math.max(1, c.speed)) * 90).project(this.cam)
    sp.set(vp.x * 0.5 + 0.5, vp.y * 0.5 + 0.5, clamp((c.speed - 34) / 26) * 0.55 + c.boosting * 0.6, smooth(3, 16, c.speed) * 0.9)
    if (A && this.phase !== 'finish') {
      const rr = (this.rs ||= Array.from({ length: 5 }, () => ({ dist: 99, rel: 0, rpm: 0, pan: 0 })))
      if (this.shot === 0) {
        for (let i = 1; i < this.cars.length; i++) {
          const k = this.cars[i],
            dx = k.x - c.x,
            dz = k.z - c.z,
            d = Math.hypot(dx, dz) || 1,
            o = rr[i - 1]
          o.rel = -((k.vx - c.vx) * dx + (k.vz - c.vz) * dz) / d
          o.dist = d
          o.rpm = k.rpm
          o.pan = this._pan(k.x, k.z)
        }
        A.rivals(rr)
      }
      const q = (this.as ||= {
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
        timeScale: 1,
        cam: 0.5
      })
      q.rpm = c.rpm
      q.throttle = c.throttle
      q.load = c.throttle ? 1 - 0.3 * c.rpm : -c.rpm
      q.gear = c.gear
      q.speed = c.speed
      q.slip = c.grounded ? clamp(Math.abs(c.beta) * 1.3 * (c.slide || 0) + c.spin * 0.4) : 0
      q.drift = c.slide && c.grounded ? this.score.angle : 0
      q.ground = c.grounded
      q.surface = c.surf
      q.boost = c.boosting
      q.chain = this.score.mult
      q.edge = c.grounded ? clamp(Math.abs(Math.atan2(c.lat - c.T.b * c.yr, Math.max(Math.abs(c.fwd), 4.5))) / c.T.peakR, 0, 1.5) : 0
      q.scrape = this.scrape || 0
      q.timeScale = this.phase === 'rewind' ? -1 : this.scale
      A.update(real, q)
      A.setIntensity(clamp(0.25 + this.score.mult * 0.09 + c.speed / 160 + (this.lap >= this.laps && this.mode === 'race' ? 0.2 : 0)))
    }
    this.scrape = Math.max(0, (this.scrape || 0) - real * 8)
  }
  _gy(x, z, c) {
    return this.ground.at(x, z, c.y + 0.4, c.hint, (this.gq ||= {})).flat // under a ramp, not on it: the ramp will be gone, and the marks stay
  }
  _colour(x, z, r) {
    const c = this.cc,
      w = this.cw
    for (let j = Math.floor((z - r - this.data.z0) / c); j <= (z + r - this.data.z0) / c; j++)
      for (let i = Math.floor((x - r - this.data.x0) / c); i <= (x + r - this.data.x0) / c; i++) {
        const k = j * w + i
        if (this.cells[k] === 1 && Math.hypot(this.data.x0 + (i + 0.5) * c - x, this.data.z0 + (j + 0.5) * c - z) < r * 0.9) {
          this.cells[k] = 2
          this.painted++
        }
      }
  }
  /** Smooth in-between positions for drawing. */
  _view(a, raw) {
    this.cars.forEach((c, i) => {
      const p = this.prev[i],
        n = this.now[i],
        v = this.v[i]
      for (const k of Car.FIELDS) {
        const j = FI[k]
        v[k] = raw ? n[j] : ANG.has(k) ? p[j] + wrapPi(n[j] - p[j]) * a : p[j] + (n[j] - p[j]) * a
      }
      v.fwd = c.fwd
      v.brakeLight = c.brakeLight
      v.hand = c.hand
      v.ground = c.gy
    })
  }
  draw(real) {
    this._pose(real)
    this._show(real)
  }
  /** Everything that moves is put where it is now. */
  _pose(real) {
    this.hero.pose(this.v[0], this.phase === 'rewind' ? -real * 2.6 : real * this.scale)
    if (this.rivals)
      for (let i = this.people; i < this.cars.length; i++) {
        const q = this.v[i]
        q.rollA = (q.rollA || 0) + (q.fwd / 0.34) * real * this.scale
        this.rivals.place(i - this.people, {
          x: q.x,
          y: q.y + q.heave,
          z: q.z,
          yaw: q.yaw,
          pitch: q.pitch,
          roll: q.roll - q.gr + q.gr,
          steer: q.wheelA,
          spin: q.rollA,
          rub: this.tools.pale(i, this.time)
        })
      }
    this.movers.frame(this.time, this.cam.position.x, this.cam.position.z)
    this.ramps.frame(this.time)
    this.tools.frame(this.time, real)
    this.surf?.frame(this.time)
    this.words.frame(this.time)
    const beat = this.audio?.beat?.()
    this.page.u.uStutter.value = this.chase.rough ? 1 : 0
    this.page.u.uBeat.value = this.chase.rough ? (1 - (beat ? beat.phase : (this.time * 1.8) % 1)) ** 2 : 0
  }
  /** And the picture of it, as this.cam sees it. */
  _show(real) {
    const v = this.v[0],
      e = this.cam.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1
    this.crowd.cull(this.cam.position.x, this.cam.position.z, -e[8] / l, -e[10] / l, 125 * (this.page.reach ?? 1))
    this.flocks.frame(this.time, this.cam.position.x, this.cam.position.z, -e[8] / l, -e[10] / l)
    this.page.u.uEye.value.set(v.x, v.y + 0.7, v.z, /garage/.test(this.mode) ? 0 : 1.9)
    if (this.page.theme.medium === 2 || this.page.ink?.lamps) {
      const U = this.page.u,
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw)
      U.uBeam.value.set(v.x + s * 1.9, v.y, v.z + c * 1.9, this.mode === 'garage' ? 0 : 1)
      U.uBeamD.value.set(s, c, 48, 1.7)
    }
    this.ghost?.place(this.time, v, this.cam)
    this._punched()
    this._crests()
    this.page.draw(this.cam, this.time, this.me ? null : real * (this.phase === 'rewind' ? 0 : this.scale)) // colour soaks in once a frame, however many look
    this.weather?.light(this.gl, this.cam)
    this.gl.clearDepth()
    this.ghost?.render(this.gl, this.cam, false)
    if (!this.flip) {
      const c = this.car,
        on =
          this.phase === 'race' &&
          !this.done &&
          this.mode !== 'show' &&
          c.grounded &&
          c.speed > 6 &&
          (c.slide || (c.loose > 0.15 && Math.abs(c.beta) > 0.05))
      this.ring.step(real, v, Math.abs(v.beta), !!on, !!(on && this.score.inGold), this.goldBeat)
      this.goldBeat = false
      this.ring.render(this.gl, this.cam)
    }
    this._cars()
    this.tools.render(this.gl, this.cam, this.me)
    this.puffs.u.uView.value.copy(this.hero.u.uView.value)
    this.gl.render(this.over, this.cam)
    this.gl.getContext().flush() // some drivers hand a picture on before the last things in it are drawn: now and then the car had no paint
    this.ghost?.render(this.gl, this.cam, true)
  }
  /** The finished cars, on top of the page. */
  _cars() {
    this.hero.render(this.gl, this.cam)
  }
  // ---- cameras that are not the chase
  /** The page from above, while the lines run out over it. Then the town folds up, and the reader dives down between the rising houses to a place behind the car. */
  _introCam(aspect) {
    const k = clamp(this.phaseT / 3.6),
      dive = smooth(0.2, 0.9, k),
      fall = dive * dive * (1.6 - 0.6 * dive), // the last metres go fastest
      c = this.car,
      C = this.cam,
      tall = clamp(1.15 - aspect, 0, 0.75),
      s = Math.sin(c.yaw),
      o = Math.cos(c.yaw)
    this.chase.snap(c)
    this.chase.step({ ...this.v[0], speed: 0, fwd: 0, slide: 0, grounded: true, ay: 0 }, 1 / 60, aspect, {})
    _a.copy(C.position)
    _q.copy(C.quaternion)
    const f = C.fov,
      up = lerp(50 + tall * 26, 2.4, fall),
      back = lerp(12, 7, dive) + Math.sin(dive * Math.PI) * 9,
      side = Math.sin(dive * Math.PI) * 5,
      ahead = lerp(9, 14, dive)
    C.position.set(c.x - s * back + o * side, c.y + up, c.z - o * back - s * side)
    C.up.set(s * (1 - dive), dive, o * (1 - dive)).normalize()
    C.lookAt(c.x + s * ahead, c.y + lerp(0, 1.2, dive), c.z + o * ahead)
    const w = smooth(0.78, 1, k)
    C.position.lerp(_a, w)
    C.quaternion.slerp(_q, w)
    C.fov = lerp(50 + tall * 18, f, smooth(0.5, 1, k))
    C.up.set(0, 1, 0)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  /** The sheet is put away: the lines run back to the car, everything they pass folds flat again, and the reader rises off the page. k: 0 to 1. */
  putAway(k, aspect) {
    const C = this.cam,
      R = this.page.u.uReveal.value,
      from = (this.away ||= { p: C.position.clone(), q: C.quaternion.clone(), fov: C.fov, reach: Math.min(R.z, 420) }),
      c = this.v[0],
      s = Math.sin(c.yaw),
      o = Math.cos(c.yaw),
      tall = clamp(1.15 - aspect, 0, 0.75),
      e = smooth(0, 1, k)
    R.set(c.x, c.z, from.reach * (1 - k) ** 1.8, R.w)
    C.position.set(c.x - s * 12, c.y + 50 + tall * 26, c.z - o * 12)
    C.up.set(s, 0, o)
    C.lookAt(c.x + s * 9, c.y, c.z + o * 9)
    C.up.set(0, 1, 0)
    C.position.lerpVectors(from.p, _a.copy(C.position), e)
    const swing = Math.sin(e * Math.PI) * 14 // back a little on the way up, or the car drops out of the picture
    C.position.x -= s * swing
    C.position.z -= o * swing
    C.quaternion.slerpQuaternions(from.q, _q.copy(C.quaternion), e)
    C.fov = lerp(from.fov, 50 + tall * 18, e)
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  _orbit(real, aspect) {
    this.orb = (this.orb ?? this.chase.yaw + Math.PI) + real * 0.28
    const c = this.v[0],
      C = this.cam,
      tall = clamp(1.15 - aspect, 0, 0.75),
      r = 6.4 + tall * 3
    _a.set(c.x + Math.sin(this.orb) * r, c.y + 1.5, c.z + Math.cos(this.orb) * r)
    _a.y = Math.max(_a.y, this.ground.land(_a.x, _a.z) + 0.6)
    C.position.lerp(_a, damp(2.4, real))
    C.up.set(0, 1, 0)
    C.lookAt(c.x, c.y + 0.6, c.z)
    C.fov = lerp(C.fov, 42 + tall * 22, damp(2, real))
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  /** The clock is stopped: look round the frozen moment. look: { yaw, pitch, dist, fov } is moved by the interface. */
  still(real, aspect) {
    const c = this.v[0],
      C = this.cam,
      o = (this.look ||= { yaw: Math.atan2(C.position.x - c.x, C.position.z - c.z), pitch: 0.24, dist: 6.2, fov: 46 }),
      tall = clamp(1.15 - aspect, 0, 0.75),
      k = damp(9, real),
      r = o.dist + tall * 3
    _a.set(c.x + Math.sin(o.yaw) * Math.cos(o.pitch) * r, c.y + 0.5 + Math.sin(o.pitch) * r, c.z + Math.cos(o.yaw) * Math.cos(o.pitch) * r)
    _a.y = Math.max(_a.y, this.ground.at(_a.x, _a.z, _a.y, -1, {}).y + 0.35)
    C.position.lerp(_a, k)
    C.up.set(0, 1, 0)
    C.lookAt(c.x, c.y + 0.6, c.z)
    C.fov = lerp(C.fov, o.fov + tall * 20, k)
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this.page.fu.uSpeed.value.z = 0
  }
  /** The car on clean paper. orbit: { yaw, pitch, dist } is moved by the interface; it turns slowly by itself when left alone. */
  _garage(real, aspect) {
    const o = (this.orbit ||= { yaw: 0.7, pitch: 0.2, dist: 6.3, idle: 9, doors: 0 }),
      c = this.car,
      C = this.cam,
      tall = clamp(1.2 - aspect, 0, 0.8)
    this.time += real
    o.idle += real
    if (o.idle > 2.5) o.yaw += real * 0.22 * Math.min(1, (o.idle - 2.5) / 2)
    this.hero.doors = lerp(this.hero.doors || 0, o.doors, damp(6, real))
    this.page.u.uReveal.value.z = 1e6
    const r = o.dist + tall * 5.2,
      near = o.at ? smooth(7, 3.2, r) : 0 // the closer, the more the eye is on one place of the bodywork: orbit.at, in the car's own frame
    _v.set(c.x, 0.5, c.z)
    if (near) _v.lerp(_a.copy(o.at).add(_v.clone().setY(0)), near)
    C.position.set(
      _v.x + Math.sin(o.yaw) * Math.cos(o.pitch) * r,
      _v.y - 0.08 * (1 - near) + Math.sin(o.pitch) * r,
      _v.z + Math.cos(o.yaw) * Math.cos(o.pitch) * r
    )
    C.position.y = Math.max(0.12, C.position.y)
    C.up.set(0, 1, 0)
    C.fov = 36
    C.aspect = aspect
    if (this.shift) C.setViewOffset(1000 * aspect, 1000, this.shift[0] * 1000 * aspect, this.shift[1] * 1000, 1000 * aspect, 1000)
    else C.clearViewOffset()
    C.lookAt(_v)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this._view(1)
    // orbit.roll: 1 when a car has just been brought, 0 when it stands
    o.roll = Math.max(0, (o.roll || 0) - real * 1.1)
    this.v[0].z -= 9 * o.roll ** 3
    this.v[0].fwd = 30 * o.roll ** 2
    this.v[0].wheelA = 0.36 * (1 - o.roll)
    this.page.fu.uSpeed.value.z = 0
  }
  // ---- getting unstuck, and UNDO
  /** Stand still on the road, facing the right way: where the car is now, or at a remembered place { s, d, prog }. */
  _stand(home) {
    const c = this.car,
      q = home || { s: c.s, d: c.d, prog: c.prog },
      p = this.road.at(q.s, clamp(q.d, 2.2 - c.roadW / 2, c.roadW / 2 - 2.2), {})
    c.place(p.x, p.y, p.z, p.yaw)
    c.prog = q.prog
    c.ls = c.s
    c.fin = c.fin || 0
    c.save(this.prev[0])
    c.save(this.now[0])
    this.jamT = this.pitT = this.okT = 0
  }
  _back(c) {
    const q = this.road.nearest(c.x, c.z, -1, {}),
      p = this.road.at(q.s - 6, clamp(q.d, -2, 2), {}),
      pr = c.prog
    c.place(p.x, p.y, p.z, p.yaw)
    c.vx = Math.sin(p.yaw) * 9
    c.vz = Math.cos(p.yaw) * 9
    c.prog = pr
    c.ls = c.s
    const i = this.cars.indexOf(c)
    c.save(this.prev[i])
    c.save(this.now[i])
  }
  putBack() {
    const c = this.car
    if (this.home) this._stand(this.home)
    else this._back(c)
    this.wetT = 0
    this.chase.snap(c)
    this._smudge(true)
    this.emit('back')
  }
  _trace() {
    const c = this.car,
      P = this.path,
      l = P[P.length - 1]
    if (!l || Math.hypot(c.x - l[0], c.z - l[1]) > 1.6)
      P.push([c.x, c.z, c.slide && c.grounded ? clamp(Math.abs(c.beta) * 1.4) : 0, this.time])
  }
  /** Safe: on the road, wheels down, not at its very edge, and it has been so for half a second. UNDO and rescue bring you back to such a place. */
  _safe() {
    const c = this.car,
      ok = c.grounded && c.on && !c.wet && Math.abs(c.d) < c.roadW / 2 - 0.7 && Math.abs(c.beta) < 1
    this.okT = ok ? (this.okT || 0) + HSTEP : 0
    if (this.okT > 0.5) {
      this.home = { s: c.s, d: c.d, prog: c.prog }
      return true
    }
    return false
  }
  _remember() {
    const safe = this._safe()
    if (!this.done) this._trace()
    const i = this.hk % HIST
    this.cars.forEach((c, k) => c.save(this.hist, (i * this.cars.length + k) * NF))
    this.snaps[i] = {
      t: this.time,
      safe,
      prog: this.cars.map((c) => c.prog),
      fin: this.cars.map((c) => c.fin),
      done: this.finished.length,
      ...this._mine()
    }
    this.hk++
    this.hn = Math.min(HIST, this.hn + 1)
  }
  /** What UNDO gives back to whoever drives, besides the car. */
  _mine() {
    return {
      score: this.score.save(),
      lap: this.lap,
      lapT: this.lapT,
      raceT: this.raceT,
      left: this.clockLeft,
      times: this.times.length,
      best: this.bestLap,
      home: this.home
    }
  }
  /** Here it is back. s: what _mine() said at time t. lost: there was no safe place to go back to, so stand where it was safe last. */
  _restore(s, t, lost) {
    this.score.load(s.score)
    this.lap = s.lap
    this.lapT = s.lapT
    this.raceT = s.raceT
    this.clockLeft = s.left
    this.times.length = s.times
    this.bestLap = s.best
    this.home = s.home
    this._stand(lost ? this.home : null)
    this.hero.stains?.rewind(t)
    while (this.punches.length && this.punches[this.punches.length - 1].t > t) this.punches.pop()
    // (one list for both who drive: shortened, never replaced)
    for (const L of [this.floods, this.waves]) for (let i = L.length; i--; ) if (L[i].t > t) L.splice(i, 1)
    this.lead = 0
    this.dentT = this.boomT = -9
    this.splash = 0
    while (this.path.length && this.path[this.path.length - 1][3] > t) this.path.pop()
    this.airT = 0
    this.wetT = 0
    this.chase.snap(this.car)
  }
  undo() {
    if (this.phase !== 'race' || this.undos <= 0 || this.hn < 20 || this.done || this.mode === 'show') return false
    if (this.mode !== 'free') this.undos--
    this.phase = 'rewind'
    this.phaseT = 0
    {
      let to = null
      const at = (k) => this.snaps[(this.hk - 1 - k + HIST * 2) % HIST]
      for (let k = 0; k < this.hn; k++) {
        const q = at(k)
        if (q.t <= this.time - UNDO && q.safe) {
          to = q.t
          break
        }
      }
      const span = this.time - (to ?? at(this.hn - 1).t)
      this.rw = { from: this.time, to: to ?? at(this.hn - 1).t, long: clamp(0.8 + span * 0.15, 1.15, 2.3), lost: to === null }
    }
    this.audio?.ui('undo')
    this.emit('undo', this.undos)
    return true
  }
  _rewind() {
    const R = this.rw,
      k = clamp(this.phaseT / R.long),
      e = k * k * (3 - 2 * k),
      t = lerp(R.from, R.to, e)
    this.time = t
    while (this.hn > 2 && this.snaps[(this.hk - 1 + HIST) % HIST].t > t) {
      this.hk--
      this.hn--
    }
    const i1 = (this.hk - 1 + HIST) % HIST,
      N = this.cars.length
    this.cars.forEach((c, j) => {
      const o = (i1 * N + j) * NF
      this.now[j].set(this.hist.subarray(o, o + NF))
      this.prev[j].set(this.now[j])
    })
    this.solids.rewind(t)
    this.crowd.rewind(t)
    this.movers.rewind(t)
    this.ramps.rewind(t)
    this.weather?.rewind(t)
    this.narrator?.rewind(t)
    this.tools.rewind(t)
    this.flocks.rewind(t)
    if (k >= 1) {
      const s = this.snaps[i1]
      this.cars.forEach((c, j) => {
        c.load(this.hist, (i1 * N + j) * NF)
        c.prog = s.prog[j]
        c.fin = s.fin[j]
        c.ls = c.s
        c.save(this.now[j])
        c.save(this.prev[j])
      })
      this.finished.length = s.done
      this._restore(s, t, R.lost)
      this.marks.rewind(t)
      this.words.rewind(t)
      this.phase = 'race'
      this.acc = 0
      this.emit('undone')
    }
  }
  /** Whose lines are drawn on the finished page: [path, colour] each. */
  _lines(line) {
    return [[this.path, line]]
  }
  /** The cars step aside, for a picture of nothing but the page. */
  _aside(yes) {
    this.hero.show(!yes)
    this.rivals?.show(!yes)
  }
  /** The page from above, coloured as far as you got, with your line on it. Returns a 2D canvas w x h. line: colour of your line. */
  picture(w, h, { line = '#26315e', road = true } = {}) {
    const gl = this.gl,
      P = this.page,
      U = P.u,
      B = this.road.box,
      cx = (B[0] + B[2]) / 2,
      cz = (B[1] + B[3]) / 2,
      W = B[2] - B[0] + 90,
      D = B[3] - B[1] + 90,
      turnIt = W > D === w < h,
      a = turnIt ? D : W,
      b = turnIt ? W : D,
      H = 1500,
      cam = new THREE.PerspectiveCamera(2 * Math.atan(Math.max(b, (a * h) / w) / 2 / H) * 57.2958, w / h, H - 400, H + 200)
    cam.up.set(turnIt ? 1 : 0, 0, turnIt ? 0 : 1)
    cam.position.set(cx, H, cz)
    cam.lookAt(cx, 0, cz)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const keep = [U.uFog.value.clone(), U.uReveal.value.z, P.fu.uSpeed.value.z, P.fu.uMix.value.w, gl.getPixelRatio()],
      sz = gl.getSize(new THREE.Vector2()),
      rs = [P.rt.width, P.rt.height, P.fu.uOut.value.x, P.fu.uOut.value.y]
    U.uFog.value.set(1e6, 1e7, 0, 0)
    U.uReveal.value.z = 1e6
    U.uEye.value.w = 0
    P.fu.uSpeed.value.z = 0
    P.fu.uMix.value.w = 0
    P.wide = true
    this._aside(true)
    gl.setPixelRatio(1)
    gl.setSize(w, h, false)
    P.setSize(w, h, w, h)
    P.draw(cam, this.time, 0)
    this.weather?.light(gl, cam)
    const out = document.createElement('canvas')
    out.width = w
    out.height = h
    const x = out.getContext('2d')
    x.drawImage(gl.domElement, 0, 0, w, h)
    P.wide = false
    U.uFog.value.copy(keep[0])
    U.uReveal.value.z = keep[1]
    P.fu.uSpeed.value.z = keep[2]
    P.fu.uMix.value.w = keep[3]
    this._aside(false)
    gl.setPixelRatio(keep[4])
    gl.setSize(sz.x, sz.y, false)
    P.setSize(...rs)
    this.draw(0) // a canvas that has changed its size is empty, and this may be the last thing that happens before it is shown
    const pt = (px, pz) => {
        _v.set(px, 0, pz).project(cam)
        return [(_v.x * 0.5 + 0.5) * w, (0.5 - _v.y * 0.5) * h]
      },
      k = w / 1000
    x.lineCap = x.lineJoin = 'round'
    if (road && line) {
      for (const [path, colour] of this._lines(line))
        for (const pass of [0, 1])
          for (let i = 1; i < path.length; i++) {
            const p = path[i - 1],
              q = path[i]
            if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 14) continue
            const [ax, ay] = pt(p[0], p[1]),
              [bx, by] = pt(q[0], q[1]),
              s = q[2]
            if (pass && s < 0.1) continue
            x.strokeStyle = colour
            x.globalAlpha = pass ? 0.55 : 0.8
            x.lineWidth = k * (pass ? 2 + s * 9 : 1.6)
            x.beginPath()
            x.moveTo(ax, ay)
            x.lineTo(bx, by)
            x.stroke()
          }
      x.globalAlpha = 1
    }
    out.project = pt
    return out
  }
  dispose() {
    this.flip?.wash.dispose()
    this.ghost?.dispose()
    this.ring.dispose()
    this.splint.dispose()
    this.ramps.dispose()
    this.weather?.dispose()
    this.tools.dispose()
    this.surf?.dispose()
    this.flocks.dispose()
    this.crowd.dispose()
    this.rivals?.dispose()
    this.marks.dispose()
    this.puffs.dispose()
    this.hero.dispose()
    this.page.dispose()
  }
}
const _v = new THREE.Vector3(),
  _g = {},
  _spot = {},
  _crest = {},
  _p = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  wrapD = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d)
