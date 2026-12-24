// Drawing on the car. A finger on the bodywork draws, a finger beside it turns the car, two fingers do that and come closer. Everything that is drawn is a stroke in src/car/livery.js.
import * as THREE from 'three'
import { clamp, lerp, smooth } from '../core/math.js'
import { INKS, MOST, PENS, stroke, thin } from '../car/livery.js'
import { READY } from '../car/readymade.js'
import { Surface } from '../car/surface.js'

const WIDTH = 7, // numbers to a point, see livery.js
  STEP = 5, // pixels between two questions to the bodywork
  LEAP = 0.09, // metres: farther than this and the pen has jumped to another part of the car
  BACK = 40 // how many steps UNDO remembers

export class Drawing {
  /** on: the element that feels the fingers. ui: for the sounds and the game. changed: called when a stroke is done, or taken back. */
  constructor(on, ui, changed) {
    this.ui = ui
    this.changed = changed
    this.live = false
    this.pen = 0
    this.ink = 1
    this.size = 1
    this.both = 1
    this.down = new Map()
    this.done = []
    this.look = new THREE.Vector3(0, 0.5, 0)
    // these ears are on before those that turn the car (handle in keep.js), and while a pen is out they keep everything to themselves
    for (const [n, f] of [
      ['pointerdown', this._down],
      ['pointermove', this._move],
      ['pointerup', this._up],
      ['pointercancel', this._up],
      ['lostpointercapture', this._up],
      ['wheel', this._wheel]
    ])
      on.addEventListener(
        n,
        (e) => {
          if (!this.live) return
          e.preventDefault()
          e.stopImmediatePropagation()
          f.call(this, e)
        },
        { passive: false }
      )
    this.on = on
  }
  get hero() {
    return this.ui.game.session?.hero
  }
  get livery() {
    return this.hero?.livery
  }
  get orbit() {
    return this.ui.game.session.orbit
  }
  // ---- the pen case
  /** Pens out, or away again. */
  take(out) {
    const H = this.hero
    this.live = out && !!H?.livery.charts
    this._drop()
    this.on.classList.toggle('pens', this.live)
    if (!this.live) return
    this.livery.sharpen()
    this.orbit.idle = -1e9
    if (this.of === H) return
    this.of = H
    this.done.length = 0
    this.surface = null
  }
  /** The bodywork, sorted for questions. Made when the first one comes: it takes a tenth of a second. */
  get body() {
    return (this.surface ||= new Surface(this.hero.shell(['body', 'door_L', 'door_R', 'wing', 'glass'])))
  }
  // ---- strokes
  /** What the pen meets at x y on the glass, in the car's own frame. */
  _ask(x, y) {
    const { cam } = this.ui.game.session,
      into = this.hero.u.uCarInv.value
    _o.setFromMatrixPosition(cam.matrixWorld)
    _d.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5)
      .unproject(cam)
      .applyMatrix4(into)
    _o.applyMatrix4(into)
    _d.sub(_o).normalize()
    return this.body.hit([_o.x, _o.y, _o.z], [_d.x, _d.y, _d.z])
  }
  _begin(e, hit) {
    this._note()
    const pen = PENS[this.pen]
    this.s = {
      id: e.pointerId,
      line: null,
      x: e.clientX,
      y: e.clientY,
      px: e.clientX,
      py: e.clientY,
      t: e.timeStamp,
      v: 0,
      r: pen.r * this.size * (pen.alive > 0.5 ? 0.3 : 1),
      long: 0,
      still: 0,
      first: this.livery.strokes.length
    }
    this.livery.busy = true
    this._point(hit, e)
    this.ui.sound('draw')
  }
  /** One more point, where the bodywork has been met; a new line if the pen had to be lifted. */
  _point(hit, e) {
    const s = this.s,
      L = this.livery
    if (!hit?.paint) {
      s.gap = (s.gap || 0) + 1 // over a shut line it stays down, over a window it does not
      return
    }
    const q = s.line?.q,
      n = q ? q.length : 0,
      far = n ? Math.hypot(hit.p[0] - q[n - 7], hit.p[1] - q[n - 6], hit.p[2] - q[n - 5]) : 0
    if (!n || far > LEAP || s.gap > 5) {
      if (L.strokes.length >= MOST) return this.changed('full')
      s.line = stroke(this.pen, this.ink, this.both)
      L.strokes.push(s.line)
    } else s.long += far
    s.gap = 0
    const pen = PENS[this.pen],
      hand = e?.pointerType === 'pen' && e.pressure ? 0.35 + 1.1 * e.pressure : 1 - pen.alive * smooth(0.25, 2.4, s.v),
      want = pen.r * this.size * (pen.off ? 1 : hand) * (pen.alive > 0.5 ? lerp(0.25, 1, smooth(0, 0.05, s.long)) : 1)
    s.r += (want - s.r) * 0.22
    s.line.q.push(...hit.p, ...hit.n, clamp(s.r, 0.0012, 0.05))
    L.more(s.line, s.line.q.length / WIDTH - 1)
  }
  /** The pen follows the finger round the bends: a curve through the middles of the way, not a chain of straight bits. */
  _follow(x, y, e) {
    const s = this.s,
      dt = Math.max(1, e.timeStamp - s.t),
      d = Math.hypot(x - s.px, y - s.py)
    if (d < 0.8) return
    s.v += (d / dt - s.v) * 0.3
    s.t = e.timeStamp
    s.still = 0
    const mx = (s.px + x) / 2,
      my = (s.py + y) / 2,
      n = Math.max(1, Math.ceil(Math.hypot(mx - s.x, my - s.y) / STEP))
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        u = 1 - t
      this._point(this._ask(u * u * s.x + 2 * u * t * s.px + t * t * mx, u * u * s.y + 2 * u * t * s.py + t * t * my), e)
    }
    s.x = mx
    s.y = my
    s.px = x
    s.py = y
  }
  /** The pen is lifted. keep: false for a finger that turns out to be one of two. */
  _drop(keep = true) {
    const s = this.s,
      L = this.livery
    if (!s) return
    this.s = null
    L.busy = false
    if (!keep) {
      L.strokes.length = s.first
      this.done.pop()
      L.all()
      return
    }
    for (let i = s.first; i < L.strokes.length; i++) L.strokes[i] = thin(L.strokes[i])
    if (L.strokes.length === s.first) this.done.pop()
    this.changed(L.save() ? 'drawn' : 'full')
  }
  /** Once a frame. A felt pen that rests goes on bleeding. */
  frame(dt) {
    const s = this.s
    if (!this.live || !s?.line || PENS[this.pen].id !== 'marker') return
    s.still += dt
    if (s.still < 0.12 || s.still > 1.6) return
    const q = s.line.q,
      n = q.length
    s.r = Math.min(s.r * (1 + dt * 0.35), 0.05)
    if (s.r > q[n - 1] * 1.03) {
      s.line.q.push(...q.slice(n - 7, n - 1), s.r)
      this.livery.more(s.line, s.line.q.length / WIDTH - 1)
    }
  }
  // ---- fingers
  _down(e) {
    if (e.pointerType === 'mouse' && e.button) return
    try {
      this.on.setPointerCapture(e.pointerId)
    } catch {
      /* fine */
    }
    this.down.set(e.pointerId, [e.clientX, e.clientY])
    if (this.down.size === 1) {
      const hit = this._ask(e.clientX, e.clientY)
      if (hit?.paint) this._begin(e, hit)
    } else if (this.down.size === 2) {
      if (this.s) this._drop(this.s.long > 0.15) // hardly begun: it was never meant to be a line
      this.far = this._spread()
      this._aim(...this._middle())
    }
  }
  _move(e) {
    const p = this.down.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1]
    p[0] = e.clientX
    p[1] = e.clientY
    if (this.s) {
      if (this.s.id !== e.pointerId) return
      const all = e.getCoalescedEvents?.() || []
      for (const c of all.length ? all : [e]) this._follow(c.clientX, c.clientY, c)
      return
    }
    const two = this.down.size > 1,
      o = this.orbit
    o.yaw -= dx * (two ? 0.0035 : 0.0085)
    o.pitch = clamp(o.pitch + dy * (two ? 0.002 : 0.005), 0.015, 1.35)
    if (two) {
      const far = this._spread()
      if (this.far > 0 && far > 0) this._zoom(this.far / far)
      this.far = far
    }
  }
  _up(e) {
    if (!this.down.delete(e.pointerId)) return
    this.far = this._spread()
    if (this.s?.id === e.pointerId) {
      const s = this.s
      if (Math.hypot(s.px - s.x, s.py - s.y) > 0.5) this._point(this._ask(s.px, s.py), e) // the last half step
      this._drop()
    }
  }
  _wheel(e) {
    this._aim(e.clientX, e.clientY)
    this._zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.0022))
  }
  _spread() {
    if (this.down.size < 2) return 0
    const [a, b] = [...this.down.values()]
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  _middle() {
    const [a, b] = [...this.down.values()]
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }
  /** Closer to what? To the place between the two fingers, or under the mouse. */
  _aim(x, y) {
    const h = this._ask(x, y)
    if (h) this.look.set(...h.p)
  }
  _zoom(k) {
    const o = this.orbit,
      more = clamp(1.2 - innerWidth / innerHeight, 0, 0.8) * 5.2 // an upright phone stands that much farther back, see Session._garage
    o.dist = clamp((o.dist + more) * k, 1.6, 16) - more
    o.at = this.look
  }
  // ---- taking back, wiping, ready-made
  _note() {
    this.done.push(this.livery.strokes.slice())
    if (this.done.length > BACK) this.done.shift()
  }
  get canUndo() {
    return this.done.length > 0 || !!this.livery?.strokes.length
  }
  undo() {
    const L = this.livery
    if (!this.canUndo) return false
    L.strokes = this.done.pop() || L.strokes.slice(0, -1) // what was drawn another day can be taken back too, line by line
    this.last = null
    this._again()
    return true
  }
  wipe() {
    if (!this.livery.strokes.length) return false
    this._note()
    this.livery.strokes = []
    this.last = null
    this._again()
    return true
  }
  /** One of the drawings to start from. Asked for twice, it takes the place of the first: another number. */
  ready(id) {
    const L = this.livery,
      H = this.hero,
      it = READY.find((r) => r.id === id)
    if (this.last === id && this.done.length) L.strokes = this.done.pop()
    this._note()
    const { F, R } = H.wheels,
      made = it.make({
        S: this.body,
        F: F[2],
        R: R[2],
        tall: H.size[2] / 1.2,
        n: 1 + Math.floor(Math.random() * 98),
        paint: H.colours[0],
        paint2: H.colours[1]
      })
    L.strokes = [...L.strokes, ...made].slice(-MOST)
    this.last = id
    this._again()
  }
  _again() {
    this.livery.all()
    this.changed(this.livery.save() ? 'changed' : 'full')
  }
}
export { INKS, PENS, READY }
const _o = new THREE.Vector3(),
  _d = new THREE.Vector3()
