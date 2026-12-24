// The museum while somebody drives in it. A Session like any other, but nobody counts laps: here the walls are full of ways out.
import * as THREE from 'three'
import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'
import { Pictures } from '../../ink/picture.js'
import { kit, stage, translated } from '../../ink/rehearsal.js'
import { Session } from '../../race/session.js'
import { SECRET, SHEETS, loadMap } from '../index.js'
import { Drawing, hum, Pendulum, polish, Watch } from './acts.js'
import { CARD, cars, label, lanes, ownPages, paper, portraits } from './art.js'
import { forget, framed, walk } from './door.js'
import { Mirror } from './mirror.js'
import { Undercoat } from './undercoat.js'
import {
  CARS,
  FRIDGE,
  GROUND,
  GUARD,
  HOME,
  lamplight,
  LANE,
  LEAP,
  MODES,
  PAGES,
  PLACES,
  PORTRAITS,
  roomAt,
  SPOTS,
  survey,
  WARM
} from './plan.js'

const H = 1 / 120,
  /** How fast one drives indoors, metres a second; with the throttle held by a thumb; and with ink. */
  TOP = 21,
  THUMB = 15,
  INKED = 31,
  /** Seconds from touching a canvas until it fills the sheet, and from coming out of one until the camera is behind the car again. */
  SWALLOW = 0.95,
  EMERGE = 1.7,
  /** The sheet as it always is has no name of its own for its sky. */
  plain = (mood) => (mood && mood !== 'plain' ? mood : null),
  /** A picture that lies on the floor in front of something, as Pictures.flat wants it: from its near edge. */
  floored = ({ x, y, z, yaw, w, d }) => ({
    x: x + Math.sin(yaw) * d,
    y: y + 0.035,
    z: z + Math.cos(yaw) * d,
    yaw,
    w,
    h: d,
    flat: true,
    dim: 0.5
  })

// this module is fetched while the worker is still building the house: time enough for the lamps
lamplight()

export class Hall extends Session {
  /**
   * o.sheets: the sheets that may be opened; every other picture hangs under its cloth. o.skies: { porto: 'night' }, the skies they hang in. o.two: two people will play (the hall only hands that on; it may be set at any time).
   * o.from: the sheet whose painting the car comes out of (o.was: in which sky it was left), or 'easel' or 'garage' for those places on the floor. o.thumb(): is there a thumb on the glass?
   * Tells the game: 'near' { id, mode, mood, d }, { place, d } or null; 'portal' { id, mode, mood, two, there } (there: a promise, kept when the canvas fills the sheet); 'studio' and 'garage', when the car comes to rest there;
   * 'unveil' { id } (remembered in set.seen: worth saving).
   */
  constructor(gl, map, data, o) {
    data.plates = new Uint8Array(GROUND.w * GROUND.h * 4)
    super(gl, map, data, o)
    this.open = new Set(o.sheets)
    this.set = o.set || {}
    this.thumb = o.thumb || (() => true)
    this.wishes = {}
    this.coated = false
    const [bot] = this.bots,
      drive = bot.step.bind(bot)
    // in every other session a bot takes the wheel when somebody leaves; here the car is left where it stands
    bot.step = (dt) => (this.done ? Object.assign(this.wishes, this._halt(0.8), { steer: 0, hand: false, boost: false }) : drive(dt))
    this.two = o.two || false
    this.hang(o)
    this.watch = new Watch(this)
    this.drawing = new Drawing(this)
    this.pendulum = new Pendulum(this)
    this._dress()
    this.from = this.doors.find((d) => d.window && d.id === o.from) || null
    this.entry = this.spots.find((q) => q.at.place === o.from) || null
    this.walked = o.walk ? 0 : 1
    this.begin()
    this._postpone()
  }
  /**
   * It must not take long before somebody can drive here. What the first picture needs is fetched, painted and translated side by side; the car may come a moment later, while the reader is still walking up to it.
   * What nobody misses in the first second (pigeons, smoke, splinters) stays out of sight, and is translated afterwards, one shader at a time, so that the driver never has to stop for long;
   * and so is the lacquer of the car, which takes longest. Until then the car drives in its undercoat.
   */
  _postpone() {
    this.first = new Set([...kit(this.page), ...this.pictures.materials])
    this.later = [...new Set([this.hero.sh, this.marks.mesh, ...this.page.scene.children, this.puffs.mesh])].filter(
      (o) => o.material && !this.first.has(o.material)
    )
    for (const o of this.later) o.layers.mask = 0
  }
  /** What waits for later must not be asked for yet, not even by the shelf that keeps shaders (core/shelf.js). */
  scenes() {
    return this.settled ? super.scenes() : new Set([stage([...this.first, ...this.pictures.materials])])
  }
  async ready() {
    const fonts = ['MarkA', 'Hand'].map((f) => document.fonts?.load('40px ' + f).catch(() => {})),
      car = super.ready()
    await Promise.all([
      Promise.all(fonts).then(() => this.lay()),
      ...(this.from ? [this.from] : this.doors.slice(0, 3)).map((d) => d.ready)
    ])
    await translated(this.gl, new Set([...this.first, ...this.pictures.materials]))
    for (const d of this.doors) if (d.window?.painted) d.window.painted = 1
    this._afterwards(car)
    return this
  }
  /** When the first picture is up: one thing after the other, in the order in which somebody would miss it. model: a promise of the car. */
  async _afterwards(model) {
    const lacquer = new Set(),
      [shade, marks, ...rest] = this.later,
      /** Has it translated, and then shows it. */
      bring = async (materials, things = []) => {
        await new Promise((ok) => setTimeout(ok, 60))
        if (this.pictures.gone) return
        await translated(this.gl, materials)
        for (const o of things) o.layers.mask = 1
      }
    await bring([this.undercoat.mat, this.hero.hullMat, shade.material, marks.material], [shade, marks])
    this.coated = true
    this.letter()
    await model
    this.hero.scene.traverse(({ material }) => material && lacquer.add(material))
    for (const m of lacquer) await bring([m])
    this.lacquered = this.time
    for (const o of rest) await bring([o.material], [o])
    for (const { material } of this.ring.scene?.children || []) await bring([material])
    this.settled = true
  }
  // ---- what hangs on the walls
  /** A door for each place: { at, id, sheet, window, free }. id: the sheet that hangs there, if there is one; free: it may be entered. */
  hang({ skies = {}, from, was = null }) {
    this.pictures = new Pictures(this.page)
    const facing = (at) => ({ at, s: Math.sin(at.yaw), c: Math.cos(at.yaw) }),
      door = (at, id) => {
        const free = !!id && this.open.has(id),
          mood = plain(skies[id]),
          d = { ...facing(at), id, free, mood, window: free ? this.pictures.window(at, { floor: at.y }) : null }
        // the painting somebody comes out of hangs in the sky he was under, and only then in the next one
        d.next = id === from && was !== mood
        this._hang(d, d.next ? was : mood)
        return d
      }
    this.spots = SPOTS.map(facing)
    this.doors = [...PLACES.map((at, i) => door(at, SHEETS[i])), door(FRIDGE, SECRET)]
    this.leap = this.pictures.window(LEAP, { floor: null, lift: 0 })
    this.leap.off = true
    const has = new Set(Object.values(this.set.nibs || {}).flatMap((l, k) => [...new Set(l)].map((i) => k * 5 + i))).size
    for (const { key, p } of this.movers.list) {
      if (key === 'cloth') {
        const d = this.doors[p.place]
        // a painting that has been hung since the last visit is still under its cloth, and is unveiled for whoever comes near
        d.veil = p.place > 2 && d.window && !this.set.seen?.['hung ' + d.id] ? p : null
        Object.assign(p, { off: !!d.window && !d.veil, fall: 0, s: d.s, c: d.c, yaw: d.at.yaw })
        if (d.veil) d.free = false
      }
      if (key === 'fridgeDoor') p.off = !!this.doors[PLACES.length].window
      if (key === 'caseNib') p.on = p.i < has
    }
    this.lit = false
  }
  _hang(door, mood) {
    door.ready = door.window
      ?.show(door.id, mood)
      .then((pic) => {
        if (pic) this.lit = false
      })
      .catch(() => null)
  }
  /** Hang a sheet in another sky while everybody watches. mood: one of its map.moods, or null for the sheet as it is. */
  sky(id, mood) {
    const door = this.doors.find((d) => d.id === id)
    if (!door?.window) return
    door.mood = plain(mood)
    door.next = false
    this._hang(door, door.mood)
    if (this.near?.door === door) this.near = null // and so it is announced again
  }
  /** The light of the house, with what hangs in it now: a cloth hardly shines, and every painting throws its own colour on the floor. Worked out before the next frame is drawn, however many pictures have come since the last one. */
  _shine() {
    this.lit = true
    const glow = PLACES.map((_, i) => {
      const w = this.doors[i].window
      return w ? w.glow || WARM : [0.34, 0.31, 0.26]
    })
    survey(glow, this.data.plates)
    this.page.u.uLight.value.needsUpdate = true
  }
  /** The four lanes in front of every painting that may be entered. */
  lay() {
    this.ways = this.doors.filter((d) => d.window)
    this.lanes = this.pictures.flat(
      this.ways.map(({ at, s, c }) => ({
        x: at.x + s * (LANE + 0.8),
        y: at.y + 0.035,
        z: at.z + c * (LANE + 0.8),
        yaw: at.yaw,
        w: at.w,
        h: LANE,
        flat: true,
        dim: 0.42
      })),
      lanes(),
      4.1
    )
  }
  /** Labels, your own drawings and the five pencils are hung while you are already looking round. */
  async letter() {
    if (this.pictures.gone) return
    const P = this.pictures,
      cards = document.createElement('canvas'),
      [w, h] = CARD,
      where = this.doors.slice(0, PLACES.length).filter((d) => d.at.room !== 'corridor')
    cards.width = w * 3
    cards.height = h * 3
    const x = cards.getContext('2d')
    where.forEach((d, i) => {
      x.save()
      x.translate((i % 3) * w, Math.floor(i / 3) * h)
      label(x, null, this.set, i)
      x.restore()
    })
    const mesh = P.flat(
      where.map(({ at, s, c }, i) => {
        const out = at.w / 2 + 2.6
        return {
          x: at.x + c * out + s * 0.08,
          y: 1.75,
          z: at.z - s * out + c * 0.08,
          yaw: at.yaw,
          w: 2.2,
          h: 1.6,
          dim: 0.4,
          uv: [(i % 3) / 3, 1 - (Math.floor(i / 3) + 1) / 3, ((i % 3) + 1) / 3, 1 - Math.floor(i / 3) / 3]
        }
      }),
      cards
    )
    P.flat([floored(SPOTS[1])], paper(), 4.05)
    const [own, five, three] = await Promise.all([ownPages(), portraits(this.set), cars(this.set.car)])
    if (P.gone) return
    const off = (p) => ({ ...p, x: p.x + Math.sin(p.yaw) * 0.06, z: p.z + Math.cos(p.yaw) * 0.06 })
    if (own.n)
      P.flat(
        PAGES.slice(0, own.n).map((p, i) => ({ ...off(p), uv: own.uv(i), dim: 0.62 })),
        own.canvas
      )
    P.flat(
      PORTRAITS.map((p, i) => ({ ...off(p), uv: [i / 5, 0, (i + 1) / 5, 1], dim: 0.55 })),
      five
    )
    P.flat(
      CARS.map((p, i) => ({ ...off(p), uv: [0, (2 - i) / 3, 1, (3 - i) / 3], dim: 0.6 })),
      three
    )
    for (const [i, d] of where.entries()) {
      if (!d.window) continue
      const map = await loadMap(d.id).catch(() => null)
      if (P.gone) return
      if (!map) continue
      x.save()
      x.translate((i % 3) * w, Math.floor(i / 3) * h)
      label(x, map, this.set, i)
      x.restore()
    }
    mesh.material.uniforms.uPic.value.needsUpdate = true
  }
  // ---- coming in
  reset() {
    super.reset()
    this.phase = 'race'
    this.page.u.uReveal.value.z = 1e6
    this.page.u.uSkySoak.value = 1
    this.page.u.uWind.value = 0.35
    this.score.ink = 1
    if (!this.doors) return
    this.watch.reset()
    this.begin()
  }
  /** Stand in the hall, or come flying out of a painting. */
  begin() {
    const c = this.car,
      d = this.from
    this.inside = null
    this.out = null
    this.near = null
    this.jamT = this.pitT = 0
    if (d) {
      c.place(d.at.x - d.s * 6, d.at.y, d.at.z - d.c * 6, d.at.yaw)
      this.out = { d, t: 0, gone: false }
    } else if (this.entry) {
      const { at, s, c: k } = this.entry
      c.place(at.x + s * (at.d + 3), at.y, at.z + k * (at.d + 3), at.yaw)
      this.entry = null
    } else c.place(HOME.x, 0, HOME.z, HOME.yaw)
    c.save(this.prev[0])
    c.save(this.now[0])
    this.drawing.reset()
    if (d) this.drawing.moved = this.time - 9
    this.chase.snap(c)
    this._view(1)
  }
  /** x and z of the car so many thirtieths of a second ago. */
  was(back) {
    const n = this.hist.length / 300,
      i = ((this.hk - 1 - back + 600) % 300) * n
    return [this.hist[i], this.hist[i + 2]]
  }
  // ---- driving indoors
  /** What the driver wants, made fit for a building: nobody goes faster than a room is long, and the car stands still while no thumb is on the glass. */
  _wish(inp) {
    const c = this.car,
      o = Object.assign(this.wishes, inp),
      auto = inp?.auto,
      top = o.boost ? INKED : auto ? THUMB : TOP
    if (this.inside || (this.out && !this.out.gone)) return Object.assign(o, { steer: 0, throttle: 0, brake: 0, hand: false, boost: false })
    if (this.watch.stage(this.time) > 0.3) return Object.assign(o, this._halt(0.8), { hand: false, boost: false }) // caught
    if (auto && !this.thumb() && !o.steer) Object.assign(o, this._halt(0.6))
    o.throttle = (o.throttle || 0) * clamp((top - c.speed) / 3)
    // close to a canvas and more or less on the way to it: the picture draws you in
    const n = this.near
    if (n?.door && c.fwd > 2 && !o.brake) {
      const at = n.door.at,
        aim = clamp(n.x, -at.w / 2 + 1.8, at.w / 2 - 1.8),
        x = at.x + n.door.c * aim,
        z = at.z - n.door.s * aim,
        off = wrapPi(Math.atan2(x - c.x, z - c.z) - c.yaw)
      if (Math.abs(off) < 0.9) o.steer = clamp((o.steer || 0) + clamp(off * 1.5, -0.5, 0.5) * (1 - Math.abs(o.steer || 0)), -1, 1)
    }
    return o
  }
  /** Come to rest. (The brake of a car that stands is its reverse gear.) */
  _halt(k) {
    const v = this.car.fwd
    return { throttle: v < -0.6 ? k * 0.6 : 0, brake: v > 0.6 ? k : 0 }
  }
  _step(inp) {
    super._step(this._wish(inp))
    const c = this.car,
      t = this.time
    if (this.out) this._emerge(H)
    else if (this.inside) this._through(H)
    else if (!this.done) this._doors(c, t)
    this.drawing.step(t, c)
    if (this.tick % 4 === 0) {
      this.pendulum.step(t)
      this.watch.step(t)
      hum(this, t)
    }
    if (this.tick % 96 === 0) polish(this, t)
    if (!this.done) this._spots(c)
    this._jump(c, t)
  }
  /** Through the empty frame, in the air: somebody paints that. The next one through it bursts the canvas, and is painted instead. */
  _jump(c, t) {
    const z = c.z - LEAP.z
    if (this.wasZ < 0 && z >= 0 && Math.abs(c.x) < LEAP.w / 2 && c.vz > 9) {
      if (!this.leap.off) this.audio?.hit('paper', 1, 0)
      this.leap.off = true
      this.pose = { t: t + 0.16, hang: t + 1.1 }
      this.slowT = 0.5
    }
    this.wasZ = z
    const p = this.pose
    if (p?.hang && p.picture && t > p.hang) {
      this.leap.put(p.picture)
      this.leap.off = false
      this.pose = null
      this._pop('SELF-PORTRAIT', c.x, c.y + 2.4, c.z, 0, 0, 'gold')
      this.audio?.ui('star')
    }
  }
  /** UNDO costs nothing here, any place on the floor is a safe one, and one stands again where one stood. */
  undo() {
    this.undos = 3
    return !this.inside && !this.out && super.undo()
  }
  _safe() {
    const { x, z, yaw, grounded } = this.car,
      ok = grounded && !!roomAt(x, z)
    if (ok) this.home = { x, z, yaw }
    return ok
  }
  _stand(home) {
    const c = this.car,
      { x, z, yaw } = home || c
    c.place(x, this.ground.land(x, z), z, yaw)
    c.save(this.prev[0])
    c.save(this.now[0])
    this.jamT = this.pitT = 0
  }
  _rewind() {
    super._rewind()
    this.watch.rewind(this.time)
  }
  /** Whoever comes to rest on one of the places on the floor is taken where it leads; once, until he has left it again. */
  _spots(c) {
    for (const q of this.spots) {
      const { at } = q,
        [x, z] = this._seen(q, c),
        on = this.phase === 'race' && Math.abs(x) < at.w / 2 && z > -1 && z < at.d && Math.abs(c.y - at.y) < 3
      if (on && !q.on && c.speed < 9) {
        q.on = true
        this.emit(at.event)
        this.audio?.ui('page')
      } else if (!on) q.on = false
    }
  }
  /** No laps, no places, no clock. Only what keeps a car going. */
  _rules() {
    const c = this.car,
      S = this.score
    S.ink = clamp(S.ink + H * (c.boosting > 0.1 ? -0.14 : 0.09))
    S.tick(H, c, c.grounded) // for the ring, and for the sound of a slide
    S.pts = 0
    if (S.inGold !== this.goldIn) this.audio?.gold?.(S.inGold)
    this.goldBeat ||= S.inGold && !this.goldIn
    this.goldIn = S.inGold
    if (c.grounded) this.airT = 0
    else this.airT += H
    if (c.landed) {
      this.audio?.land(c.landed)
      this.jolt = Math.max(this.jolt, c.landed * 0.8)
      for (let i = 0; i < 6; i++) this._dust(c.x + this.r.range(-1.4, 1.4), c.y + 0.2, c.z + this.r.range(-1.4, 1.4), 0.9, 0xb9c2d4, 0.7)
    }
    this.jamT = c.speed < 1.2 && (this.wishes.throttle || 0) > 0.4 ? this.jamT + H : Math.max(0, this.jamT - H * 3)
    // through a wall, or through a gap that should not be there: back inside
    this.pitT = this.inside || this.out || roomAt(c.x, c.z, 2.4) ? 0 : this.pitT + H
    if (this.jamT > 3 || this.pitT > 0.4 || c.y < -8) this.putBack()
  }
  /** Things have names here, but no price. */
  _pop(text, x, y, z, points, step, kind) {
    super._pop(text, x, y, z, 0, 0, kind)
  }
  putBack() {
    this.from = null
    this.begin()
    this.emit('back')
  }
  // ---- paintings
  /** Where the car is as seen from a painting: x along it (to the reader's right), z out into the room. */
  _seen(d, c) {
    const dx = c.x - d.at.x,
      dz = c.z - d.at.z
    return [dx * d.c - dz * d.s, dx * d.s + dz * d.c]
  }
  /** Does the bonnet point at this thing on the wall, or at this place on the floor? Then how far away it is, or else Infinity. */
  _aimed(q, c) {
    const [x, z] = this._seen(q, c),
      toward = -(Math.sin(c.yaw) * q.s + Math.cos(c.yaw) * q.c),
      aside = Math.sin(c.yaw) * q.c - Math.cos(c.yaw) * q.s,
      close = z > -1 && z < LANE + 14 && Math.abs(c.y - q.at.y) < 3
    return close && toward > 0.35 && Math.abs(x + (aside / toward) * z) < q.at.w / 2 + 0.6 ? z : Infinity
  }
  _doors(c, t) {
    let best = null
    for (const door of this.doors) {
      const [x, z] = this._seen(door, c)
      if (z < -1 || z > LANE + 14 || Math.abs(x) > door.at.w / 2 + 3 || Math.abs(c.y - door.at.y) > 3) continue
      const lane = clamp(Math.floor((x / door.at.w + 0.5) * 4), 0, 3)
      if (door.veil && z < 17 && Math.abs(x) < door.at.w / 2 + 2) this._unveil(door, t)
      if (!door.free) {
        // a cloth gives, and gives back
        if (z < 2.5 && Math.abs(x) < door.at.w / 2) {
          const push = (2.5 - z) * 60 - (c.vx * door.s + c.vz * door.c) * 5
          c.vx += door.s * push * H
          c.vz += door.c * push * H
          if (z < 1.2 && t - (door.boing || 0) > 0.8) {
            door.boing = t
            this.audio?.hit('cloth', 0.8, 0)
          }
        }
        continue
      }
      if (this._aimed(door, c) < (best?.z ?? Infinity)) best = { door, x, z, lane, mode: MODES[lane] }
      // forwards, sideways or in reverse: whoever moves into a canvas is in it
      const into = -(c.vx * door.s + c.vz * door.c)
      if (z < 1.1 && Math.abs(x) < door.at.w / 2 - 0.4 && into > 0.4) return this._enter(door, x, lane)
      if (z < 2.6 && z > 1.1 && into > 1 && !door.wet) {
        door.wet = true
        door.window.touch(clamp(x / door.at.w + 0.5, 0.05, 0.95), 0.08, t, 0.8)
        this.audio?.hit('splash', 0.5, 0)
      } else if (z > 5) door.wet = false
    }
    for (const spot of this.spots) {
      const z = this._aimed(spot, c)
      if (z < (best?.z ?? 16)) best = { spot, z }
    }
    this._near(best)
  }
  /** What the car is making for, if that has changed. */
  _near(best) {
    const was = this.near,
      pick = this.lanes?.material.uniforms.uPick.value,
      { door, lane, spot, mode, z: d } = best || {}
    this.near = best
    pick?.set(door ? this.ways.indexOf(door) : pick.x, door ? lane : pick.y, door ? 1 : 0, 0)
    if (door !== was?.door || lane !== was?.lane || spot !== was?.spot)
      this.emit('near', door ? { id: door.id, mode, mood: door.mood, d } : spot ? { place: spot.at.place, d } : null)
  }
  _unveil(door, t) {
    door.veil.fall = t
    door.veil = null
    door.free = true
    ;(this.set.seen ||= {})['hung ' + door.id] = 1
    this.emit('unveil', { id: door.id })
    this.audio?.hit('cloth', 1, 0)
    this.audio?.ui('star')
  }
  /** The canvas gives, and swallows the car, then the frame, then everything. */
  _enter(door, x, lane) {
    const c = this.car
    door.window.touch(clamp(x / door.at.w + 0.5, 0.05, 0.95), 0.1, this.time, 1.6)
    this.audio?.hit('dive', 0.9, 0)
    this.near = null
    this.inside = { door, t: 0, v: Math.max(7, c.speed), p: this.cam.position.clone(), q: this.cam.quaternion.clone(), fov: this.cam.fov }
    const there = new Promise((ok) => (this.inside.there = ok))
    this.emit('portal', { id: door.id, mode: MODES[lane], mood: door.next ? null : door.mood, two: this.two, there })
  }
  /** The sheet behind the canvas cannot be opened: out again. */
  refuse(id) {
    this.from = this.doors.find((d) => d.id === id)
    this.begin()
  }
  /** Physics steps while the car is in the paint: straight on, a little way. */
  _through(dt) {
    const I = this.inside,
      c = this.car,
      { s, c: k, at } = I.door,
      v = I.t < 0.5 ? I.v : 0
    I.t += dt
    c.vx = -s * v
    c.vz = -k * v
    c.vy = 0
    c.y = at.y
  }
  /** The other way round: out of the paint, on to the floor, and away with it. */
  _emerge(dt) {
    const o = this.out,
      c = this.car,
      { s, c: k, at, window } = o.d
    o.t += dt
    if (o.gone) return
    const wait = 0.55
    if (o.t < wait) {
      c.place(at.x - s * 6, at.y + 0.05, at.z - k * 6, at.yaw)
      return
    }
    c.vx = s * 13
    c.vz = k * 13
    const [, z] = this._seen(o.d, c)
    if (z > -2.6 && !o.wet) {
      o.wet = true
      window.touch(0.5, 0.12, this.time, 1.8)
      this.audio?.hit('emerge', 0.9, 0)
    }
    if (z > 3) {
      o.gone = true
      this.from = null
    }
  }
  // ---- looking
  _after(real, aspect) {
    super._after(real, aspect)
    if (this.inside) this._swallowed(real, aspect)
    else if (this.out) this._welcome(real, aspect)
    else if (this.walked < 1 && !this.tour) walk(this, aspect, (this.walked = clamp(this.walked + real / (this.car.speed > 1 ? 0.7 : 1.7))))
    else if (this.tour || this.touring > 0) this._tour(real, aspect)
    else this._stage(real, aspect)
    this.drawing.frame(this.time)
    this.page.u.uHouse.value = this.watch.lights(this.time)
    this.pictures.frame(real, this.cam)
  }
  /** Behind the title: nobody drives, and the reader strolls through the hall, from the place where its picture was painted: so nobody can tell when the picture ends and the hall begins. Set hall.tour = true for that; when it is false again, the reader is led to the car. */
  _tour(real, aspect) {
    this.walked = 1
    this.touring = clamp((this.touring || 0) + (this.tour ? real / 0.01 : -real / 1.1))
    this.strolled = (this.strolled ?? -real) + real
    const u = this.strolled / 9,
      [x, y, z, yaw, pitch] = stroll(u),
      C = this.cam,
      p = C.position.clone(),
      q = C.quaternion.clone(),
      fov = C.fov,
      e = smooth(0, 1, this.touring),
      tall = clamp(1.3 - aspect, 0, 0.8)
    _a.set(x, y, z)
    _b.set(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch))
    this._set(C, _a, _b, lerp(framed(this.data.spots.hero, aspect, this.closer), 48 + tall * 20, smooth(0, 9, this.strolled)), aspect)
    if (e >= 1) return
    C.position.lerpVectors(p, _a, e)
    C.quaternion.slerpQuaternions(q, C.quaternion.clone(), e)
    C.fov = lerp(fov, C.fov, e)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  /** When the guard wakes, everybody looks at him. */
  _stage(real, aspect) {
    const k = this.watch.stage(this.time),
      C = this.cam
    if (k <= 0) return
    const s = Math.sin(GUARD.yaw),
      c = Math.cos(GUARD.yaw),
      p = C.position.clone(),
      q = C.quaternion.clone(),
      fov = C.fov,
      tall = clamp(1.3 - aspect, 0, 0.8)
    _a.set(GUARD.x + s * (7.4 + tall * 5) + c * 1.2, 2.5, GUARD.z + c * (7.4 + tall * 5) - s * 1.2)
    _b.set(GUARD.x + s * 1.2, 2.7, GUARD.z + c * 1.2)
    this._set(C, _a, _b, 46, aspect)
    if (k >= 1) return
    C.position.lerpVectors(p, _a, k)
    C.quaternion.slerpQuaternions(q, C.quaternion.clone(), k)
    C.fov = lerp(fov, 46, k)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  _set(C, p, to, fov, aspect) {
    C.position.copy(p)
    C.up.set(0, 1, 0)
    C.lookAt(to)
    C.fov = fov
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
  }
  /** After the car, into the picture. */
  _swallowed(real, aspect) {
    const I = this.inside,
      { at, s, c: k, window } = I.door,
      C = this.cam
    I.r = (I.r || 0) + real
    const e = clamp(I.r / SWALLOW),
      go = e * e * (3 - 2 * e)
    _a.set(at.x + s * 3.4, at.y + at.h * 0.42, at.z + k * 3.4)
    _b.copy(I.p).lerp(_a, go)
    C.position.copy(_b)
    C.up.set(0, 1, 0)
    C.lookAt(at.x, at.y + at.h * 0.44, at.z)
    _q.copy(C.quaternion)
    C.quaternion.copy(I.q).slerp(_q, smooth(0, 0.7, e))
    C.fov = lerp(I.fov, 62, go)
    C.aspect = aspect
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    const grown = smooth(0.42, 1, e)
    window.grow(grown, 0, aspect)
    this.page.fu.uSpeed.value.z *= 1 - grown
    if (e >= 1 && I.there) {
      I.there()
      I.there = null
    }
  }
  /** The sheet that was just left shrinks back into its frame, and the car bursts out of it. */
  _welcome(real, aspect) {
    const o = this.out,
      { at, s, c: k, window } = o.d,
      C = this.cam
    o.r = (o.r || 0) + real
    const e = clamp(o.r / 0.8),
      shrink = 1 - e * e * (3 - 2 * e)
    window.grow(shrink > 0.002 ? shrink : 0, 0, aspect)
    // the camera stands in the room and looks at the painting; then it walks round behind the car
    const from = C.position.clone(),
      turn = C.quaternion.clone(),
      fov = C.fov,
      side = 6.5
    _a.set(
      at.x + s * lerp(7, 15, smooth(0, 0.8, o.r)) + k * side * smooth(0.1, 0.9, o.r),
      at.y + lerp(3.6, 2.3, e),
      at.z + k * lerp(7, 15, smooth(0, 0.8, o.r)) - s * side * smooth(0.1, 0.9, o.r)
    )
    const v = this.v[0],
      w = smooth(0.55, 0.95, o.r)
    _b.set(lerp(at.x, v.x, w), lerp(at.y + at.h * 0.42, v.y + 1.1, w), lerp(at.z, v.z, w))
    this._set(C, _a, _b, lerp(62, 52, e), aspect)
    const back = smooth(1.05, EMERGE, o.r)
    if (back > 0) {
      C.position.lerp(from, back)
      C.quaternion.slerp(turn, back)
      C.fov = lerp(C.fov, fov, back)
      C.updateProjectionMatrix()
      C.updateMatrixWorld()
    }
    if (o.r < EMERGE) return
    this.out = null
    if (o.d.next) this.sky(o.d.id, o.d.mood)
  }
  /** The museum folds up like any other sheet, if somebody leaves it by way of the list; its paintings go with their walls. */
  putAway(k, aspect) {
    super.putAway(k, aspect)
    this.pictures.frame(0, this.cam)
  }
  draw(real) {
    if (!this.lit) this._shine()
    this._lit()
    if (this.pose && !this.pose.picture && this.time >= this.pose.t) this.pose.picture = this._sketch()
    super.draw(real)
  }
  /** The car as somebody sees it who stands at the foot of the stairs, on a canvas. */
  _sketch() {
    const gl = this.gl,
      P = this.page,
      C = this.cam,
      c = this.v[0],
      [w, h] = [660, 304],
      was = [C.position.clone(), C.quaternion.clone(), C.fov, C.aspect],
      size = gl.getSize(new THREE.Vector2()),
      ratio = gl.getPixelRatio(),
      sheet = [P.rt.width, P.rt.height],
      out = document.createElement('canvas')
    out.width = w
    out.height = h
    gl.setPixelRatio(1)
    gl.setSize(w, h, false)
    P.setSize(w, h, w, h)
    this._set(C, _a.set(c.x * 0.4 + 4.2, LEAP.y + 0.5, LEAP.z + 11.5), _b.set(c.x * 0.7, c.y + 1.5, c.z), 42, w / h)
    super.draw(0)
    out.getContext('2d').drawImage(gl.domElement, 0, 0, w, h)
    gl.setPixelRatio(ratio)
    gl.setSize(size.x, size.y, false)
    P.setSize(...sheet, size.x * ratio, size.y * ratio)
    C.position.copy(was[0])
    C.quaternion.copy(was[1])
    C.fov = was[2]
    C.aspect = was[3]
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    return out
  }
  /** How the car is drawn here: first in its undercoat, then the lacquer is laid on from the tail to the nose, and a strong machine shows all of it in the polished floor as well. */
  _dress() {
    const { hero } = this,
      pose = hero.pose.bind(hero),
      render = hero.render.bind(hero)
    hero.pose = (...a) => {
      const here = !!hero.wheelNodes // before its model has come there is nothing to put anywhere
      hero.sh.visible = hero.hullRoot.visible = here && this.coated
      if (here) pose(...a)
    }
    this.undercoat = new Undercoat(hero)
    if (this.page.q > 1) this.mirror = new Mirror(this.page, hero)
    hero.render = (gl, camera) => {
      const c = this.v[0],
        floor = this.ground.land(c.x, c.z),
        k = this.lacquered ? clamp((this.time - this.lacquered) / 0.9) : 0
      if (!hero.wheelNodes || !this.coated) return
      if (k < 1) this.undercoat.render(gl, camera)
      if (!k) return
      if (k < 1) hero.u.uCut.value.set(-99, lerp(-3.2, 3.2, k), -99)
      if (this.mirror && this.car.grounded && Math.abs(this.ground.land(c.x, c.z + 1.5) - this.ground.land(c.x, c.z - 1.5)) < 0.2)
        this.mirror.render(gl, camera, floor)
      render(gl, camera)
    }
  }
  /** The car is polished: it takes the light of the room it is in. */
  _lit() {
    const c = this.v[0],
      i = clamp(Math.floor(c.x - GROUND.x0), 0, GROUND.w - 1),
      j = clamp(Math.floor(c.z - GROUND.z0), 0, GROUND.h - 1),
      k = (j * GROUND.w + i) * 4,
      P = this.data.plates,
      U = this.hero.u,
      to = (v, x, y, z) => v.lerp(_a.set(x, y, z), 0.08)
    const [r, g, b] = [P[k] / 170, P[k + 1] / 170, P[k + 2] / 170]
    to(U.uEnvLow.value, 0.34 + r * 0.62, 0.34 + g * 0.56, 0.42 + b * 0.42)
    to(U.uEnvTop.value, 0.2 + r * 0.3, 0.25 + g * 0.28, 0.38 + b * 0.26)
    to(U.uEnvGround.value, 0.16 + r * 0.4, 0.13 + g * 0.26, 0.13 + b * 0.14)
  }
  dispose() {
    forget()
    this.pictures.dispose()
    this.mirror?.dispose()
    this.undercoat.dispose()
    super.dispose()
  }
}
/** A stroll through the great hall: where the reader stands, the way he looks (yaw, as for a car) and how far up (pitch). Nine seconds from one to the next, and round again. The first is the spot 'hero' in gallery.js. */
const STROLL = [
  [0, 2.6, 18, 0, 0.043],
  [-9, 2.4, 20, 0.36, 0.07],
  [-13, 3, 4, 0.62, 0.08],
  [-3, 4.6, -9, 0.06, 0.02],
  [9, 2.4, 2, -1.95, 0.03],
  [16, 1.9, 20, -2.5, 0.1],
  [9.5, 1.5, 38, -2.7, 0.13],
  [13, 1.7, 26, -1.75, 0.08]
]
/** The place on that way at u (1 = one stretch), on a smooth curve through all of them; the head turns whichever way is shorter. */
function stroll(u) {
  const n = STROLL.length,
    i = Math.floor(u),
    k = u - i,
    P = [-1, 0, 1, 2].map((j) => STROLL[(i + j + n) % n].slice())
  for (let j = 1; j < 4; j++) P[j][3] = P[j - 1][3] + wrapPi(P[j][3] - P[j - 1][3])
  const [a, b, c, d] = P
  return b.map(
    (v, j) =>
      0.5 * (2 * v + (c[j] - a[j]) * k + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * k * k + (3 * v - a[j] - 3 * c[j] + d[j]) * k * k * k)
  )
}
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _q = new THREE.Quaternion()
