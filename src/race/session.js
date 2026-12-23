import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, wrapPi } from '../core/math.js'
import { Page } from '../ink/page.js'
import { Marks, Puffs, Splinters } from '../ink/marks.js'
import { Ground } from '../car/ground.js'
import { Car } from '../car/physics.js'
import { Hero } from '../car/hero.js'
import { Solids } from './solids.js'
import { Crowd } from '../people/crowd.js'
import { Flocks } from '../people/critters.js'
import { Movers } from './movers.js'
import { GRADES, Rivals } from './rivals.js'
import { Bot } from './bot.js'
import { Chase } from './camera.js'
import { Score } from './score.js'
import { Ring } from '../ink/ring.js'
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

/** One sheet being driven on: the drawing, everyone in it, the clock, the score. mode: 'race' | 'drift' | 'free' | 'trace' (five laps alone against your own best, see ghost.js) | 'show' (menus: a bot drives, the page is painted) | 'garage' (the car alone, on clean paper). */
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
      ink = null
    } = {}
  ) {
    this.gl = gl
    this.map = map
    this.data = data
    this.mode = mode
    this.laps = laps
    this.audio = audio
    this.emit = emit
    this.r = rng(5)
    const theme = map.theme || {}
    this.page = new Page(gl, data, theme, { quality })
    this.road = this.page.road
    this.ground = new Ground(data, this.road)
    this.solids = new Solids(data, this.page, this.ground)
    this.crowd = new Crowd(this.page, data, map, this.ground)
    this.movers = new Movers(data, this.page, this.solids, map.movers)
    this.flocks = new Flocks(this.page, data, this.ground)
    this.bangs = []
    this.start = map.start ?? 20
    this.L = this.road.length
    const n = mode === 'race' ? rivals : 0
    this.cars = [new Car(this.ground)]
    this.bots = [new Bot(this.cars[0], this.road, { skill: 0.78, loose: 0.75, seed: 3 })]
    this.rivals = n ? new Rivals(this.page, n) : null
    for (let i = 0; i < n; i++) {
      const c = new Car(this.ground, { power: 410 })
      c.assist = 0.12
      this.cars.push(c)
      this.bots.push(new Bot(c, this.road, { skill: GRADES[i].skill, loose: GRADES[i].loose, line: GRADES[i].side, seed: i + 1 }))
    }
    this.car = this.cars[0]
    this.car.assist = assist
    this.hero = new Hero(this.page)
    this.markCol = theme.marks || [
      theme.medium === 2 ? 0xffd27a : theme.medium === 1 ? 0x15151c : 0x3b3f63,
      theme.medium === 2 ? 0xdce8f7 : 0x4a4650
    ]
    if (ink) this.markCol[0] = ink
    this.marks = new Marks(this.page, [...this.markCol, 0, 0, 0, 0, 0, 0].slice(0, 8))
    this.puffs = new Puffs(this.page, quality > 0 ? 120 : 70)
    this.ring = new Ring(this.page)
    this.splint = new Splinters(this.page, quality > 0 ? 420 : 240)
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
    this._cover()
    this.reset()
    if (paint) this.hero.paint(paint)
    if (!/show|garage/.test(mode)) {
      this.tape = new Tape(this)
      if (mode !== 'race') this.ghost = new Ghost(this)
      this.emit = (e, d) => {
        this.tape.note(e, d)
        this.ghost?.note(e, d)
        emit(e, d)
      }
    } // notes for the flip-book (replay.js), and your best lap on tracing paper (ghost.js)
  }
  async ready() {
    await this.hero.load()
    return this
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
    this.movers.reset()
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
    this.page.washSheet(this.mode === 'show' ? 1 : 0)
    this.page.u.uSkySoak.value = this.mode === 'show' ? 1 : 0.1
    this.soakT = 0
    this.airT = 0
    this.jolt = 0
    this.lastDir = 0
    const N = this.cars.length,
      slot = (i) => {
        const row = Math.floor(i / 2)
        return [this.start - 7 - row * 8 - (i % 2) * 3.5, (i % 2 ? -1 : 1) * 2.7]
      }
    this.cars.forEach((c, i) => {
      const [s, d] = slot(i === 0 ? N - 1 : i - 1),
        p = this.road.at(s, this.mode === 'race' ? d : 0, {})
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
    if (this.phase === 'intro' && this.phaseT > (this.skip ? 0.1 : 3.6)) {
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
    this.car.ink = this.score.ink
    for (let i = 0; i < C.length; i++) {
      const c = C[i],
        q = i ? this.bots[i].step(H) : I
      c.step(H, race ? q : { steer: i ? 0 : I.steer || 0, throttle: 0, brake: 1, hand: true })
      if (i === 0 && this.phase !== 'finish') {
        if (c.shifted) this.audio?.shift(c.gear)
        if (c.kicked) this.audio?.skid(c.surf)
      }
      if (!race) {
        c.vx *= 0.9
        c.vz *= 0.9
        c.rpm = Math.max(c.rpm, 0.12 + (i ? 0.4 : I.throttle || 0) * 0.62 * (0.8 + 0.2 * Math.sin(t * 40)))
      }
      if (i === 0 || (this.tick + i) % 2 === 0) this.solids.car(c, t, i)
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
        const h = Solids.pair(C[i], C[j])
        if (h > 1.5 && i === 0) {
          this.car.jolt = Math.max(this.car.jolt, clamp(h / 14))
          this.audio?.hit('car', clamp(h / 12), 0)
          this.tape?.bang(C[j], h)
          if (h > 5 && t - (this.tradeT || 0) > 1.5 && ((this.tradeT = t), true))
            this._pop('TRADED PAINT', C[j].x, C[j].y + 1.4, C[j].z, 40, 0.4)
        }
      }
    if (this.tick % 2 === 0) this.solids.bodiesStep(H * 2, t)
    if (this.tick % 3 === 0) this.crowd.step(t, C)
    if (this.tick % 2 === 0) this.movers.step(t, C)
    if (this.tick % 9 === 0) {
      this.flocks.step(t, C, this.bangs)
      this.bangs.length = 0
    }
    if (race) this._rules(I)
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
  _rules(I) {
    const c = this.car,
      S = this.score,
      t = this.time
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
      if (r?.bank) this.emit('bank', r.bank)
      if (r?.up) {
        this.emit('mult', S.mult)
        this.audio?.word(S.mult)
      }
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
    for (let i = 1; i < this.cars.length; i++) {
      const k = this.cars[i]
      if ((k.wet && k.grounded) || Math.abs(k.d) > k.roadW * 1.6 + 14) this._back(k)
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
  _pop(text, x, y, z, points = 0, step = 0.25, kind = '') {
    if (this.mode === 'show' || this.done) return
    const up = this.score.add(points, step)
    this.emit('pop', { text, points, x, y, z, kind })
    if (up) {
      this.emit('mult', this.score.mult)
      this.audio?.word(this.score.mult)
    }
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
        if (e.by === 0) {
          S.stats.smashed++
          if (!this.done && this.mode !== 'show') this.page.soak(e.x, e.z, 4 + e.size, 1, 1.2)
          if (e.kind === 'stone' && c.speed > 12) {
            if (e.group && e.group === S.group && t - S.groupT < 1.4) {
              S.groupN++
              if (S.groupN === 3) {
                S.stats.houses++
                this._pop('NEW DOOR', e.x, e.y + 1, e.z, 250, 1, 'big')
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
          if (e.name && e.name !== 'nib' && shown++ < 2) this._pop(e.name.toUpperCase(), e.x, e.y + 1.2, e.z, e.score, 0.2)
          else S.add(this.done ? 0 : e.score * 0.5, 0.05, 0.008)
        }
      } else if (e.type === 'toss') {
        this.audio?.hit(e.kind, 0.5 * vol, this._pan(e.x, e.z))
        if (e.by === 0) {
          S.stats.smashed++
          if (shown++ < 1) this._pop((e.name || e.kind).toUpperCase(), e.x, e.y + 1, e.z, e.score || 10, 0.12)
        }
      } else if (e.type === 'knock') {
        if (vol > 0.2) this.audio?.hit(e.kind, e.strength * 0.5 * vol, this._pan(e.x, e.z))
      } else if (e.type === 'bump' && e.by === 0) {
        this.audio?.hit(e.kind, clamp(0.3 + e.strength), this._pan(e.x, e.z))
        this.jolt = Math.max(this.jolt, e.strength)
        for (let i = 0; i < 3; i++) this._dust(e.x, e.y, e.z, 0.4, 0xffffff, 0.5, e.nx * 3, e.nz * 3)
        if (e.strength > 0.55) {
          const p = S.smudge()
          if (p > 150) this.emit('smudge', Math.round(p))
        } else if (c.slide && e.tail && S.pts > 60) this._pop('KISSED THE WALL', e.x, e.y + 1.2, e.z, 90, 0.5)
      } else if (e.type === 'scrape' && e.by === 0) this.scrape = 1
    }
    E.length = 0
    for (const e of this.movers.events) {
      if (e.type === 'trigger') {
        if (e.sound) this.audio?.hit(e.sound, 0.75, this._pan(e.x, e.z))
        if (e.pop) this._pop(e.pop, e.x, e.y, e.z, e.score, 0.3)
      } else if (e.by === 0) {
        this.audio?.hit(e.kind, clamp(0.3 + e.strength), this._pan(e.x, e.z))
        this.jolt = Math.max(this.jolt, e.strength)
        if (e.strength > 0.55) {
          const p = S.smudge()
          if (p > 150) this.emit('smudge', Math.round(p))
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
          this._pop(this.map.person || 'SCALE FIGURE', e.x, e.y + 1.3, e.z, 25, 0.15, 'person')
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
    this.shot = ((this.shot || 0) + 1) % 2
    if (this.phase !== 'rewind') {
      this.cars.forEach((k, i) => {
        if (i && (this.shot + i) % 2) return
        const x = k.x,
          s = Math.sin(k.yaw),
          co = Math.cos(k.yaw),
          a = Math.abs(k.beta),
          sl = k.slide ? clamp(0.25 + a * 1.3) : clamp(k.spin * 0.8 - 0.1) + (k.brakeLight && k.speed > 9 ? 0.35 : 0),
          on = k.grounded ? sl : 0
        for (const q of [1, -1]) {
          const px = x - s * 1.28 + co * q * 0.88,
            pz = k.z - co * 1.28 - s * q * 0.88
          this.marks.put(
            i * 4 + (q > 0 ? 0 : 1),
            px,
            this.ground.land !== undefined ? this._gy(px, pz, k) : k.y,
            pz,
            k.speed > 2 ? Math.atan2(k.vx, k.vz) : k.yaw,
            i ? 0.26 : 0.36,
            on,
            t,
            i ? 1 : 0
          )
          if (!i) {
            const fx = x + s * 1.36 + co * q * 0.86,
              fz = k.z + co * 1.36 - s * q * 0.86
            this.marks.put(
              2 + (q > 0 ? 0 : 1),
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
    if (this.mode !== 'show') sk.value = lerp(sk.value, clamp(0.12 + cv * 1.5), damp(0.8, real))
    this.jolt = Math.max(this.jolt * (1 - 7 * real), c.jolt * 0.9)
    if (this.phase === 'intro') this._introCam(aspect)
    else if (this.phase === 'finish' && this.phaseT > 1.6) this._orbit(real, aspect)
    else
      this.chase.step({ ...v, speed: c.speed, fwd: c.fwd, slide: c.slide, grounded: c.grounded, ay: c.ay }, real, aspect, {
        boost: c.boosting,
        jolt: this.jolt
      })
    const sp = this.page.fu.uSpeed.value,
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
    return this.ground.at(x, z, c.y + 0.4, c.hint, (this.gq ||= {})).y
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
    const v = this.v[0]
    this.hero.pose(v, this.phase === 'rewind' ? -real * 2.6 : real * this.scale)
    if (this.rivals)
      for (let i = 1; i < this.cars.length; i++) {
        const q = this.v[i]
        q.rollA = (q.rollA || 0) + (q.fwd / 0.34) * real * this.scale
        this.rivals.place(i - 1, {
          x: q.x,
          y: q.y + q.heave,
          z: q.z,
          yaw: q.yaw,
          pitch: q.pitch,
          roll: q.roll - q.gr + q.gr,
          steer: q.wheelA,
          spin: q.rollA
        })
      }
    {
      const e = this.cam.matrixWorld.elements,
        l = Math.hypot(e[8], e[10]) || 1
      this.crowd.cull(this.cam.position.x, this.cam.position.z, -e[8] / l, -e[10] / l)
      this.flocks.frame(this.time, this.cam.position.x, this.cam.position.z, -e[8] / l, -e[10] / l)
      this.movers.frame(this.time, this.cam.position.x, this.cam.position.z)
    }
    this.page.u.uEye.value.set(v.x, v.y + 0.7, v.z, /garage/.test(this.mode) ? 0 : 1.9)
    if (this.page.theme.medium === 2) {
      const U = this.page.u,
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw)
      U.uBeam.value.set(v.x + s * 1.9, v.y, v.z + c * 1.9, this.mode === 'garage' ? 0 : 1)
      U.uBeamD.value.set(s, c, 48, 1.7)
    }
    this.ghost?.place(this.time, v, this.cam)
    this.page.draw(this.cam, this.time, real * (this.phase === 'rewind' ? 0 : this.scale))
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
    this.hero.render(this.gl, this.cam)
    this.puffs.u.uView.value.copy(this.hero.u.uView.value)
    this.gl.render(this.over, this.cam)
    this.ghost?.render(this.gl, this.cam, true)
  }
  // ---- cameras that are not the chase
  /** Down the empty road toward the grid, over the rivals' roofs, and round behind the car while the sheet draws itself. */
  _introCam(aspect) {
    const k = clamp(this.phaseT / 3.6),
      e = smooth(0, 1, k),
      c = this.car,
      C = this.cam,
      tall = clamp(1.15 - aspect, 0, 0.75)
    this.chase.snap(c)
    this.chase.step({ ...this.v[0], speed: 0, fwd: 0, slide: 0, grounded: true, ay: 0 }, 1 / 60, aspect, {})
    _a.copy(C.position)
    _q.copy(C.quaternion)
    const f = C.fov
    const p = this.road.at(c.s + lerp(44, -5.5, e), lerp(3.2, c.d, e) + Math.sin(k * 3.14) * 1.4, {})
    C.position.set(p.x, p.y + lerp(6.4, 2.6, e) + Math.sin(k * 3.14) * 1.2, p.z)
    C.up.set(0, 1, 0)
    const l = lerp(0.7, 1.0, e)
    C.lookAt(c.x + Math.sin(c.yaw) * lerp(6, 3, e), c.y + l, c.z + Math.cos(c.yaw) * lerp(6, 3, e))
    const w = smooth(0.8, 1, k)
    C.position.lerp(_a, w)
    C.quaternion.slerp(_q, w)
    C.fov = lerp(46 + tall * 20, f, smooth(0.5, 1, k))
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
      y = 0.42 + Math.sin(o.pitch) * r
    C.position.set(c.x + Math.sin(o.yaw) * Math.cos(o.pitch) * r, y, c.z + Math.cos(o.yaw) * Math.cos(o.pitch) * r)
    C.up.set(0, 1, 0)
    C.fov = 36
    C.aspect = aspect
    if (this.shift) C.setViewOffset(1000 * aspect, 1000, this.shift[0] * 1000 * aspect, this.shift[1] * 1000, 1000 * aspect, 1000)
    else C.clearViewOffset()
    C.lookAt(c.x, 0.5, c.z)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this._view(1)
    this.v[0].wheelA = 0.36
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
    const p = this.score.smudge()
    if (p > 150) this.emit('smudge', Math.round(p))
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
      score: this.score.save(),
      lap: this.lap,
      lapT: this.lapT,
      raceT: this.raceT,
      left: this.clockLeft,
      prog: this.cars.map((c) => c.prog),
      fin: this.cars.map((c) => c.fin),
      done: this.finished.length,
      times: this.times.length,
      best: this.bestLap,
      home: this.home
    }
    this.hk++
    this.hn = Math.min(HIST, this.hn + 1)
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
      this.score.load(s.score)
      this.lap = s.lap
      this.lapT = s.lapT
      this.raceT = s.raceT
      this.clockLeft = s.left
      this.finished.length = s.done
      this.times.length = s.times
      this.bestLap = s.best
      this.home = s.home
      this._stand(R.lost ? this.home : null)
      this.marks.rewind(t)
      while (this.path.length && this.path[this.path.length - 1][3] > t) this.path.pop()
      this.phase = 'race'
      this.acc = 0
      this.airT = 0
      this.wetT = 0
      this.chase.snap(this.car)
      this.emit('undone')
    }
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
    const keep = [
        U.uFog.value.clone(),
        U.uReveal.value.z,
        U.uLean.value.clone(),
        P.fu.uSpeed.value.z,
        P.fu.uMix.value.w,
        gl.getPixelRatio()
      ],
      sz = gl.getSize(new THREE.Vector2()),
      rs = [P.rt.width, P.rt.height]
    U.uFog.value.set(1e6, 1e7, 0, 0)
    U.uReveal.value.z = 1e6
    U.uLean.value.set(0, 0, 0)
    U.uEye.value.w = 0
    P.fu.uSpeed.value.z = 0
    P.fu.uMix.value.w = 0
    P.wide = true
    this.hero.show(false)
    this.rivals?.show(false)
    gl.setPixelRatio(1)
    gl.setSize(w, h, false)
    P.setSize(w, h, w, h)
    P.draw(cam, this.time, 0)
    const out = document.createElement('canvas')
    out.width = w
    out.height = h
    const x = out.getContext('2d')
    x.drawImage(gl.domElement, 0, 0, w, h)
    P.wide = false
    U.uFog.value.copy(keep[0])
    U.uReveal.value.z = keep[1]
    U.uLean.value.copy(keep[2])
    P.fu.uSpeed.value.z = keep[3]
    P.fu.uMix.value.w = keep[4]
    this.hero.show(true)
    this.rivals?.show(true)
    gl.setPixelRatio(keep[5])
    gl.setSize(sz.x, sz.y, false)
    P.setSize(rs[0], rs[1], sz.x * keep[5], sz.y * keep[5])
    const pt = (px, pz) => {
        _v.set(px, 0, pz).project(cam)
        return [(_v.x * 0.5 + 0.5) * w, (0.5 - _v.y * 0.5) * h]
      },
      k = w / 1000
    x.lineCap = x.lineJoin = 'round'
    if (road && line) {
      for (const pass of [0, 1])
        for (let i = 1; i < this.path.length; i++) {
          const p = this.path[i - 1],
            q = this.path[i]
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 14) continue
          const [ax, ay] = pt(p[0], p[1]),
            [bx, by] = pt(q[0], q[1]),
            s = q[2]
          if (pass && s < 0.1) continue
          x.strokeStyle = line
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
  _a = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  wrapD = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d)
