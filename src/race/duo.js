import * as THREE from 'three'
import { numbersOf, PAINTS } from '../car/fleet.js'
import { heroOf } from '../car/pencil.js'
import { clamp, smooth } from '../core/math.js'
import { Ring } from '../ink/ring.js'
import { Scribble } from '../ink/scribble.js'
import { Chase } from './camera.js'
import { crayons, partner } from './crayons.js'
import { Score } from './score.js'
import { Session } from './session.js'
import { Shares } from './shares.js'

/**
 * Two people, one drawing. Two finished cars on one sheet, a picture for each of the two, one road, one paper, one clock.
 *
 *   game.open(id, mode, { two: true })          or two: { layout, paint, names }
 *     mode       'drift': whose crayon has most of the page after two minutes. 'race': first over the line, three pencils along for the ride. 'free': simply nothing
 *     layout     'auto' (beside each other, or one above the other in a tall window), 'beside', 'stacked', 'facing' (the upper half is turned round, for a tablet lying between two people)
 *     car        an entry of src/car/fleet.js for the second person; if it is left out, the same as the first
 *     paint      one of PAINTS for the second car; if it is left out, one that goes with the first
 *     names      ['Ida', 'Leo'], for the drawing at the end
 *
 *   session.seats[k]    the session as person k sees it. Everything that is said about a session with one player is true for it: car, score, cam, lap, pos, done ... Whoever draws a HUD for one player can hand it a seat.
 *     .crayon .paint .name    their colour (0xrrggbb), their car's paint, what they are called
 *     .here                   somebody is at the wheel. Until then, and after the finish, the car draws by itself
 *   session.halves      [{ x, y, w, h, turned }, ...] where each picture is on the screen, as shares of it, from the upper left corner
 *   session.shares.share(k)   0 to 1: how much of the page is theirs
 *   session.left        seconds the second one home still has, or null
 *   session.enough()    pencils down: straight to the finished drawing
 *
 *   events, with the seat as the third argument of ui.event (undefined: it concerns both):
 *     whatever a session with one player says, and
 *     'halves' [...]    the halves have moved: a window was resized, a tablet turned
 *     'here' { on }     somebody has sat down there
 *     'ask' { on }      the other one is holding UNDO. There is one sheet and one clock, so it takes both
 *     'home' { place }  over the line; the other one is still driving
 *     'finish' result   once, for both: result.two = [{ name, crayon, share, place, best, score, ... }, ...], result.won = 0, 1 or -1 (it is a draw)
 *
 * How it is done: each seat is an object with the session behind it (its prototype). What is one person's alone, lap, points, camera, whatever is written while they drive, is the seat's own; everything else is found in the session. And the lists of cars begin with their own car. So all the rules for one player hold for each of the two as they stand in session.js.
 */
const H = 1 / 120,
  /** What each of them does as if they were alone. In the whole session these same names mean: both. */
  ALONE = ['_rules', '_events', '_after', '_show', '_finish', '_touched', '_safe', '_trace', '_mine', '_restore', 'result'],
  GRACE = 30, // seconds for the second one home
  HOLD = 0.35, // seconds that both have to hold UNDO
  NEAR = 45, // metres: whoever is closer than this to a great crash sees it in slow motion too
  EVEN = 0.005, // shares closer together than this: it is a draw
  SILENT = {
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
    cam: 0
  }

/** What is inside a finished car, and from how many metres on it is not missed. */
const INSIDE = ['cabin', 'driver', 'driver_head', 'steering', 'engine'],
  OFF = 22,
  _s = new THREE.Sphere(new THREE.Vector3(), 3.4)

export class Duo extends Session {
  constructor(gl, map, data, o = {}) {
    const two = o.two === true ? {} : o.two || {}
    super(gl, map, data, { rivals: 3, ...o, people: 2, quality: Math.min(o.quality ?? 1, 1.5) }) // each picture is half as big: the phones' street in the lacquer will do
    this.ghost?.dispose()
    this.ghost = null // tracing paper is for one
    this.tell = o.emit || (() => {})
    this.two = two // as it was asked for: the next sheet is opened with the same
    this.layout = two.layout || 'auto'
    const paints = [o.paint || PAINTS[0], two.paint || partner(o.paint)],
      colours = crayons(paints, this.page.theme)
    this.heroes = [this.hero, heroOf(this.page, two.car || o.car)]
    if (two.car) {
      this.cars[1].T = numbersOf(two.car)
      this.cars[1].setup()
    }
    this.scribble = new Scribble(this.page, colours)
    this.shares = new Shares(data, this.road)
    this.cars[1].assist = this.car.assist
    this.own = [0, 1].map((k) => {
      const cam = k ? new THREE.PerspectiveCamera(58, 1, 0.2, 1400) : this.cam
      return {
        me: k,
        cam,
        car: this.cars[k],
        hero: this.heroes[k],
        chase: k ? new Chase(cam, this.ground, this.solids) : this.chase,
        score: k ? new Score() : this.score,
        ring: k ? new Ring(this.page) : this.ring,
        rays: new THREE.Vector4(),
        audio: this.audio && this._ear(k),
        paint: paints[k],
        crayon: colours[k],
        name: two.names?.[k] || paints[k].name, // whoever has not signed is called after their paint
        emit: (e, d) => this._said(k, e, d)
      }
    })
    this.heroes.forEach((h, k) => {
      h.paint(paints[k])
      h.scene.matrixWorldAutoUpdate = false // pose() has just seen to that, and it is drawn twice
    })
    this.eye = new THREE.PerspectiveCamera()
    this.size(1280, 720, 1280, 720)
    this._begin()
  }
  async ready() {
    await Promise.all(this.heroes.map((h) => h.load()))
    return this
  }
  reset() {
    super.reset()
    if (this.own) this._begin()
  }
  /** Two fresh seats: nothing is left of the last run. */
  _begin() {
    const [a, b] = this.own
    b.score.reset()
    b.score.ink = a.score.ink
    b.hero.stains?.reset()
    this.seats = this.own.map((_, k) => this._seat(k))
    for (const s of this.seats) s.chase.snap(s.car)
    this.scribble.reset()
    this.shares.reset()
    this.left = null
    this.both = 0
    this.agreed = false
    this._view(1)
  }
  /** The session as person k sees it. */
  _seat(k) {
    const S = this,
      mine = (a) => [a[k], a[1 - k], ...a.slice(2)],
      seat = Object.create(this)
    Object.assign(seat, this.own[k], {
      cars: mine(this.cars),
      prev: mine(this.prev),
      now: mine(this.now),
      v: mine(this.v),
      times: [],
      path: [],
      punches: [],
      here: false,
      inp: null,
      // the session keeps these as well, for both, so each needs their own from the start
      done: false,
      slowT: 0,
      slowWait: 0,
      lap: 1,
      raceT: 0,
      clockLeft: this.clockLeft
    })
    for (const f of ALONE) seat[f] = Session.prototype[f]
    Object.defineProperties(seat, {
      painted: { get: () => S.painted, set: (v) => (S.painted = v) }, // there is one page to be coloured
      finished: { get: () => S._before(k) }, // whoever was over the line first
      finale: { get: () => S.finale } // the giant wakes for both, when the first of them begins the last lap
    })
    return seat
  }
  /** Who was home before person k. None of them is 0, because that is "I". */
  _before(k) {
    const L = this.finished,
      at = L.indexOf(k)
    return L.slice(0, at < 0 ? L.length : at).map((i) => i || 1)
  }
  /** Side by side on the grid, behind the pencils. */
  _grid(i) {
    return i < 2 ? [this.start - 7 - Math.ceil((this.cars.length - 2) / 2) * 8, i ? -2.7 : 2.7] : super._grid(i - 1)
  }
  /** What person k says about their drive goes to the interface with their seat, and to the flip-book. */
  _said(k, e, d) {
    if (e === 'finish') return this._arrived(k)
    this.tape?.note(e, d, k)
    this.tell(e, d, this.seats[k])
    this.narrator?.note(e, d)
  }

  // ---- the two pictures
  size(w, h, W, H) {
    const tall = this.layout === 'auto' ? H > W : this.layout !== 'beside',
      facing = this.layout === 'facing',
      hw = tall ? W : W >> 1,
      hh = tall ? H >> 1 : H,
      D = this.page.depth
    this.whole = [W, H]
    this.half = [hw, hh]
    this.shape = hw / hh
    // the cars and the smoke look up in the depth of their own page what hides them. In the second half that picture begins again from the start
    D.wrapS = tall || this.flip ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
    D.wrapT = tall && !this.flip ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
    if (this.flip) this.page.setSize(w, h, W, H)
    else this.page.setSize((w / W) * hw, (h / H) * hh, hw, hh)
    // where on the canvas each of them begins, from its lower left corner
    this.corners = !tall
      ? [
          [0, 0],
          [hw, 0]
        ]
      : facing
        ? [
            [0, 0],
            [0, hh]
          ]
        : [
            [0, hh],
            [0, 0]
          ]
    const was = JSON.stringify(this.halves)
    this.halves = this.corners.map(([x, y], k) => ({
      x: x / W,
      y: 1 - (y + hh) / H,
      w: hw / W,
      h: hh / H,
      turned: facing && k === 1
    }))
    if (this.seats && JSON.stringify(this.halves) !== was) this.emit('halves', this.halves)
  }
  _show(real) {
    if (this.flip) return super._show(real) // the flip-book has one picture for both
    const gl = this.gl,
      d = gl.getPixelRatio(),
      [w, h] = this.half,
      sp = this.page.fu.uSpeed.value
    gl.setScissorTest(true)
    for (const s of this.seats) {
      const [x, y] = this.corners[s.me],
        cam = s.cam
      gl.setViewport(x / d, y / d, w / d, h / d)
      gl.setScissor(x / d, y / d, w / d, h / d)
      sp.copy(s.rays)
      if (s.fold) this.page.u.uReveal.value.copy(s.fold)
      if (this.halves[s.me].turned) {
        // for whoever sits opposite the whole page is drawn upside down
        s.cam = this.eye.copy(cam, false)
        s.cam.rotateZ(Math.PI)
        s.cam.updateMatrixWorld()
        sp.x = 1 - sp.x
        sp.y = 1 - sp.y
      }
      s._show(real)
      s.cam = cam
    }
    gl.setScissorTest(false)
    gl.setViewport(0, 0, this.whole[0] / d, this.whole[1] / d)
  }
  /** The sheet is folded up, for each of them round their own car. */
  putAway(k, aspect) {
    const R = this.page.u.uReveal.value,
      reach = R.z
    for (const s of this.seats) {
      R.z = reach
      Session.prototype.putAway.call(s, k, this.shape)
      s.fold = R.clone()
    }
    this.away = true
  }
  _pose(real) {
    super._pose(real)
    const s = this.seats[1]
    s.hero.pose(s.v[0], this.phase === 'rewind' ? -real * 2.6 : real * this.scale)
    this.movers.frame(this.time, s.cam.position.x, s.cam.position.z)
  }
  /** Each of them sees both cars. But the other one takes the processor as long as a third of the page, so it is drawn only where it is in the picture. */
  _cars() {
    for (const h of this.heroes) {
      if (h === this.hero) h.render(this.gl, this.cam)
      else if (this._sees(h.root.position)) {
        // from some way off nobody sees who sits in it, and that is a third of its parts
        const inside = h.root.position.distanceTo(this.cam.position) > OFF ? INSIDE.map((k) => h.parts[k]).filter((o) => o?.visible) : []
        for (const o of inside) o.visible = false
        h.render(this.gl, this.cam)
        for (const o of inside) o.visible = true
      }
    }
  }
  /** Is there a car at p in the picture that has just been drawn? */
  _sees(p) {
    _s.center.set(p.x, p.y + 0.6, p.z)
    return p.distanceTo(this.cam.position) < this.page.u.uFog.value.y && this.page.frustum.intersectsSphere(_s)
  }
  _after(real) {
    for (const s of this.seats) {
      s._after(real, this.shape)
      if (s.done && !this.done) s.audio?.update(real, SILENT)
    }
  }

  // ---- time
  /** inp.two: what each of the two wants, or null where nobody sits. */
  frame(real, inp, aspect) {
    for (const s of this.seats) {
      const I = (s.inp = inp?.two?.[s.me] || null)
      if (I && !s.here) {
        s.here = true
        s.emit('here', { on: true })
      } else if (!I && s.here) {
        s.here = false
        s.emit('here', { on: false })
      }
      s.slowWait -= real
      if (s.done) s.phaseT += real
      if (!I || this.phase !== 'race' || s.done) continue
      if (I.reset) s.putBack()
      if (I.cam) s.chase.mode = (s.chase.mode + 1) % 3
      if (I.horn) s.honk()
      if (I.tool) this.tools.use(s.car)
    }
    super.frame(real, { undo: this._agree(real) }, aspect)
  }
  /** One sheet, one clock, so one UNDO, and both have to want it: both hold it for a moment. Where nobody sits, nobody has to be asked. */
  _agree(real) {
    const S = this.seats.filter((s) => s.inp),
      want = S.map((s) => !!s.inp.undo),
      can = this.phase === 'race' && this.undos > 0 && !this.seats.some((s) => s.done)
    if (!want.includes(true)) this.agreed = false // both have let go: it may be asked for again
    if (S.length === 2)
      S.forEach((s, i) => {
        const on = can && !this.agreed && want[1 - i] && !want[i]
        if (on !== !!s.asked) {
          s.asked = on
          s.emit('ask', { on })
        }
      })
    this.both = can && !this.agreed && S.length && want.every(Boolean) ? this.both + real : 0
    if (this.both < HOLD) return false
    this.both = 0
    return (this.agreed = true)
  }
  wish(i, I) {
    const s = this.seats[i]
    return i < 2 && s.inp && !s.done ? s.inp : this.bots[i].step(H)
  }
  _step(inp) {
    const [, b] = this.seats
    b.car.ink = b.score.ink
    super._step(inp)
    if (this.phase === 'race') for (const s of this.seats) if (!s.done) this._crayon(s)
  }
  /** Sliding, and squirting ink, is colouring. */
  _crayon(s) {
    const c = s.car,
      heat = c.slide && c.grounded ? clamp(Math.abs(c.beta) * 1.5) * smooth(4, 14, c.speed) : 0,
      on = c.grounded && (heat > 0.12 || c.boosting > 0.4),
      r = 2.5 + 2.4 * heat,
      x = c.x - Math.sin(c.yaw) * 1.5,
      z = c.z - Math.cos(c.yaw) * 1.5
    this.scribble.draw(s.me, x, z, Math.atan2(c.vx, c.vz), r, on ? 0.35 + 0.65 * heat : 0, this.time, (px, pz) => this._gy(px, pz, c))
    if (on && this.tick % 4 === 0) this.shares.take(s.me, x, z, r, this.time)
  }
  _rules() {
    if (!this.done) this.raceT += H
    if (this.mode === 'race')
      this.cars.forEach((c, i) => {
        if (c.prog < this.laps * this.L || c.fin) return
        c.fin = this.raceT
        this.finished.push(i)
      })
    for (const s of this.seats) s._rules(s.inp || this.bots[s.me].in)
    const [a, b] = this.seats
    b.hero.stains?.step(this.time, b.car)
    this.lap = Math.max(a.lap, b.lap)
    this.clockLeft = a.clockLeft
    if (this.left === null || this.done) return
    this.left -= H
    if (this.left <= 0) this._finish()
  }
  _touched(i, j, h, t) {
    this.seats[i]._touched(0, j, h, t)
    if (j < 2) this.seats[j]._touched(0, 1, h, t)
  }
  /** Whatever happened is told to the one who did it, or else to whoever is nearest, in their own numbers: 0 is always "I". */
  _events(t) {
    const lists = [this.solids, this.movers, this.flocks, this.crowd].map((x) => x.events)
    if (!lists.some((l) => l.length)) return
    const all = lists.map((l) => l.splice(0)),
      [a, b] = this.seats,
      way = (s, e) => Math.hypot(e.x - s.car.x, e.z - s.car.z),
      whose = (e) => (e.by === 0 || e.by === 1 ? e.by : way(a, e) <= way(b, e) ? 0 : 1)
    for (const s of this.seats) {
      all.forEach((l, i) => {
        for (const e of l) if (whose(e) === s.me) lists[i].push(e.by === 1 ? { ...e, by: 0 } : e)
      })
      s._events(t)
      if (s.slowT > 0) {
        s.slowT = 0
        if (Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z) < NEAR) this.slowT = 0.42
      }
    }
    // something enormous is seen and felt by both
    for (const e of all[1]) {
      const o = this.seats[1 - whose(e)]
      if (!(e.punch || e.stomp) || way(o, e) > 90) continue
      if (e.punch) o.punch(e.punch, e.x, e.y, e.z)
      if (e.stomp) {
        o.jolt = Math.max(o.jolt || 0, e.stomp * 0.9)
        o.thud = e.stomp * clamp(1.3 - way(o, e) / 90)
      }
    }
  }

  // ---- UNDO takes both back
  _safe() {
    const [a, b] = this.seats.map((s) => s._safe())
    return a && b
  }
  _trace() {
    for (const s of this.seats) if (!s.done) s._trace()
  }
  _mine() {
    return { two: this.seats.map((s) => s._mine()) }
  }
  _restore({ two }, t, lost) {
    this.seats.forEach((s, k) => s._restore(two[k], t, lost))
    this.raceT = this.seats[0].raceT
    this.scribble.rewind(t)
    this.shares.rewind(t)
  }

  // ---- the end
  /** One of them is done. In a race the other one has half a minute more. */
  _arrived(k) {
    const s = this.seats[k]
    if (this.seats.every((x) => x.done)) return this._finish()
    if (this.mode !== 'race') return
    this.left = GRACE
    this.tell('home', { place: s.place }, s)
  }
  enough() {
    if (this.phase === 'race' && !this.done) this._finish()
  }
  _finish() {
    if (this.done) return
    this.done = true
    // whoever is still on the road is placed as they come
    if (this.mode === 'race')
      [...this.cars.keys()]
        .filter((i) => !this.cars[i].fin)
        .sort((i, j) => this.cars[j].prog - this.cars[i].prog)
        .forEach((i) => {
          this.cars[i].fin = this.raceT
          this.finished.push(i)
        })
    for (const s of this.seats) if (!s.done) s._finish()
    this.phase = 'finish'
    this.phaseT = 0
    this.slowT = 0.9
    this.emit('finish', this.result())
  }
  result() {
    const two = this.seats.map((s) => ({
        ...s.result(),
        name: s.name,
        paint: s.paint.id,
        crayon: s.crayon,
        share: this.shares.share(s.me)
      })),
      [a, b] = two,
      d = this.mode === 'race' ? b.place - a.place : a.share - b.share
    return { ...a, two, won: this.mode === 'free' || (this.mode === 'drift' && Math.abs(d) < EVEN) ? -1 : d > 0 ? 0 : 1 }
  }
  _lines(line) {
    return line ? this.seats.map((s) => [s.path, '#' + s.crayon.toString(16).padStart(6, '0')]) : []
  }
  _aside(yes) {
    super._aside(yes)
    this.heroes[1].show(!yes)
  }

  // ---- sound
  /** What person k hears goes through here: their half of the room, a second engine for the second one, and one list of pencils for both. */
  _ear(k) {
    const A = this.audio,
      side = () => (this.layout === 'beside' || this.halves[0].w < 0.75 ? (k ? 0.35 : -0.35) : 0),
      merged = (this.heard ||= { near: [], loud: [0, 0] })
    return {
      hit: (kind, v, pan = 0) => A.hit(kind, v, clamp(pan * 0.65 + side(), -1, 1)),
      update: (dt, q) => (k ? A.second?.(dt, q, side()) : A.update(dt, q)),
      land: (v) => A.land(v, k),
      horn: () => A.horn(k),
      gold: (on, n) => A.gold(on, n, k),
      word: (m) => A.word(m),
      ui: (name) => A.ui(name),
      beat: () => A.beat(),
      loop: (kind, v) => A.loop?.(kind, v),
      setIntensity(x) {
        merged.loud[k] = x
        A.setIntensity(Math.max(...merged.loud))
      },
      /** The first in the list is the other finished car, and that one has a real engine. */
      rivals(list) {
        merged.near[k] = list.slice(1)
        if (k) A.rivals(merged.near[1].map((o, i) => (merged.near[0]?.[i]?.dist < o.dist ? merged.near[0][i] : o)))
      }
    }
  }
  dispose() {
    this.scribble.dispose()
    this.own[1].ring.dispose()
    this.heroes[1].dispose()
    super.dispose()
  }
}
