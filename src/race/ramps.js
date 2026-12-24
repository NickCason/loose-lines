import * as THREE from 'three'
import { clamp, hash2, lerp, rng, smooth } from '../core/math.js'
import { share } from '../ink/cast.js'

/**
 * Ramps: something to jump from that turns up while you drive.
 *
 * ramps.add({ x, z, yaw, len, w, rise, t0, life, look }) puts one on the ground. x z is the middle of its foot and yaw the way up, so a car that drives that way goes over the lip. len, w and rise (the height of the lip) are in metres.
 * It grows within a quarter of a second from t0 on (now, if you leave it out), stands for `life` seconds and then crumbles, slowly enough for whoever stands on it to settle with it. look: 'pencil' draws one in the ink of the sheet, 'none' leaves the drawing to you.
 * y (the height of the road there) is only needed where one road crosses over another. by: whose it is, 0 the player. add() returns the ramp, and cut(ramp) makes it crumble at once.
 *
 * foot (0 to 1) is the share of its length that is rounded; less makes a straighter ramp and a harder kick. firm: so many seconds after t0 a pencil ramp does not come apart, whoever runs into its side.
 *
 * Decks are the other kind: roofs, planks and awnings that a map hangs in the air for good (w.deck in src/kit/world.js). They stand until what carries them breaks, and an awning throws whoever lands on it back up.
 *
 * The ground asks raise() about every point it is asked about, so every car, bot and wheel knows. A wheel climbs on at the foot or lands on top. Whoever runs into the side goes straight through, like through paper, and a ramp made of pencil lines comes apart.
 * All of it follows from the clock and one list. UNDO forgets the end of the list; slow motion and the flip-book need nothing at all.
 */
const GROW = 0.25,
  SINK = 0.8,
  LIE = 1.6
/** Metres a wheel can climb from one moment to the next: the foot of a ramp, never its side. */
const STEP = 0.12
/** Share of the length that is rounded, so that the springs can follow. */
const FOOT = 0.5

/** How high a ramp is at a share s of the way up: a round foot, then straight to the lip. */
const climb = (s, foot = FOOT) => (s < foot ? (s * s) / (2 * foot) : s - foot / 2) / (1 - foot / 2)
/** Metres a wheel can step up from one deck to the next: roofs in an old town are never quite level. */
const SILL = 0.7
/** Size of a cell in the map that says where decks are, in metres. */
const CELL = 16
/** How much of its height a ramp has at time t. */
const tall = (r, t) => smooth(0, GROW, t - r.t0) * (1 - smooth(0, SINK, t - r.end))

export class Ramps {
  /** page: where to draw (none in tests). events: the list that sounds are read from. splint: throws the splinters. */
  constructor(ground, page = null, events = [], splint = null) {
    this.ground = ground
    this.page = page
    this.events = events
    this.splint = splint
    this.list = []
    this.live = []
    this.log = []
    this.drawings = []
    this.time = 0
    this.count = 0
    this.me = null
    this.broken = null // which objects are broken (solids.js), for decks that lie on them
    this.sunAt = null // where the light comes from at x z, on a sheet where that differs from place to place
    this.decks = (ground.d?.decks || []).map((d) => ({ ...d, s: Math.sin(d.yaw), c: Math.cos(d.yaw), low: Math.min(d.y0, d.y1) }))
    this._mapDecks()
    ground.ramps = this
  }
  /** Which decks reach into which cell. The ground asks about every wheel 120 times a second, and nearly always there is no deck anywhere near. */
  _mapDecks() {
    const cells = (this.cells = new Map())
    for (const d of this.decks) {
      const x = [0, d.len * d.s].flatMap((v) => [d.x + v - Math.abs(d.c * d.w) / 2, d.x + v + Math.abs(d.c * d.w) / 2]),
        z = [0, d.len * d.c].flatMap((v) => [d.z + v - Math.abs(d.s * d.w) / 2, d.z + v + Math.abs(d.s * d.w) / 2])
      for (let a = Math.floor(Math.min(...x) / CELL); a <= Math.floor(Math.max(...x) / CELL); a++)
        for (let b = Math.floor(Math.min(...z) / CELL); b <= Math.floor(Math.max(...z) / CELL); b++) {
          const k = a * 4096 + b
          if (!cells.has(k)) cells.set(k, [])
          cells.get(k).push(d)
        }
    }
  }
  add({ x, y = null, z, yaw = 0, len = 7, w = 5, rise = 1.3, t0 = this.time, life = 6, look = 'pencil', by = -1, foot = FOOT, firm = 0 }) {
    const near = y === null ? this.ground.road?.nearest(x, z, -1, {}) : null,
      at = this.ground.at(x, z, (y ?? near?.y ?? 0) + 0.4, near?.i ?? -1, {}),
      r = {
        id: ++this.count,
        x,
        y: at.flat ?? at.y,
        z,
        yaw,
        s: Math.sin(yaw),
        c: Math.cos(yaw),
        len,
        w,
        rise,
        foot,
        t0,
        end: t0 + life,
        firm: t0 + firm,
        look,
        by,
        k: 0
      }
    this.list.push(r)
    this.log.push({ t: this.time, r, was: null })
    if (look === 'pencil') this._sound('paper', r)
    return r
  }
  /** Make a ramp crumble now. */
  cut(r) {
    if (r.end <= this.time) return
    this.log.push({ t: this.time, r, was: r.end })
    r.end = this.time
  }
  _sound(sound, r) {
    if (this.me && Math.hypot(this.me.x - r.x, this.me.z - r.z) > 50) return
    this.events.push({ type: 'trigger', x: r.x, y: r.y + 0.5, z: r.z, sound, score: 0 })
  }
  /** Which of them stand at time t, and how tall. */
  _now(t) {
    this.time = t
    this.live.length = 0
    for (const r of this.list)
      if (t >= r.t0 && t < r.end + SINK) {
        r.k = tall(r, t)
        this.live.push(r)
      }
  }
  /** Before every physics step. */
  step(t, cars) {
    this._now(t)
    this.me = cars[0]
    for (const c of cars) {
      const d = c.c.deck
      if (!d?.bounce || c.y - c.c.y > 0.25 || c.vy > 1) continue
      c.vy = d.bounce
      c.y += 0.15 // clear of its own springs, which would hold it back
      this._sound('boing', c)
    }
    for (const r of this.live) {
      if (r.look !== 'pencil' || r.k < 0.5 || r.end <= t || t < r.firm) continue
      for (const c of cars) {
        const h = this._high(r, c.x, c.z, 0.3)
        if (h - (c.y - (c.c.flat ?? c.y)) < 0.35) continue
        this.cut(r)
        this._sound('wood', r)
        this.splint?.burst(c.x, r.y + 0.6, c.z, 26, 2.2, c.vx * 0.5, 4, c.vz * 0.5, t)
        break
      }
    }
  }
  /** Metres above the ground at x z. in: how far from its edges to stay. */
  _high(r, x, z, edge = 0) {
    const dx = x - r.x,
      dz = z - r.z,
      u = dx * r.s + dz * r.c,
      v = dx * r.c - dz * r.s
    if (u < edge || u > r.len - edge || Math.abs(v) > r.w / 2 - edge) return 0
    return r.k * r.rise * climb(u / r.len, r.foot)
  }
  /** Height of deck d at x z, or -1e9 beside it. */
  _top(d, x, z) {
    const dx = x - d.x,
      dz = z - d.z,
      u = dx * d.s + dz * d.c
    if (u < 0 || u > d.len || Math.abs(dx * d.c - dz * d.s) > d.w / 2) return -1e9
    if (this.broken) for (const i of d.on) if (this.broken[i]) return -1e9
    return lerp(d.y0, d.y1, u / d.len)
  }
  /** Ground.at has just found out everything about the point x z for somebody whose feet are at y - 0.4. Is there a ramp, and are they on it? */
  raise(x, z, y, out) {
    for (let i = 0; i < this.live.length; i++) {
      const r = this.live[i]
      if (Math.abs(out.flat - r.y) > 3) continue
      const top = out.flat + this._high(r, x, z)
      if (top <= out.y || top > y - 0.4 + STEP) continue
      out.y = top
      out.ramp = true
      out.grip = Math.max(out.grip, 1)
      out.drag = 0
    }
    out.deck = null
    const here = this.decks.length ? this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) : undefined
    if (!here) return
    const feet = y - 0.4 + SILL
    for (let i = 0; i < here.length; i++) {
      const d = here[i]
      if (d.low > feet) continue
      const top = this._top(d, x, z)
      if (top <= out.y || top > feet) continue
      out.y = out.flat = top
      out.ramp = true
      out.deck = d
      out.grip = Math.max(out.grip, 1)
      out.drag = 0
    }
  }
  /** Once a frame: every ramp drawn the way it looks at time t. */
  frame(t) {
    if (t !== this.time) this._now(t)
    if (!this.page) return
    const seen = (r) => r.look === 'pencil' && !r.gone && t > r.t0 && t < r.end + LIE
    for (const d of this.drawings) if (d.r && !seen(d.r)) d.hide()
    for (const r of this.list) {
      if (!seen(r)) continue
      let d = this.drawings.find((d) => d.r === r) || this.drawings.find((d) => !d.r)
      if (!d) this.drawings.push((d = new Drawing(this.page)))
      if (d.r !== r) d.begin(r, this.ground, this.sunAt?.(r.x, r.z))
      d.show(t)
    }
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) {
      const e = this.log.pop()
      if (e.was === null) this.list.pop().gone = true
      else e.r.end = e.was
    }
    this._now(t)
  }
  /** t: what the clock says at the start. */
  reset(t = 0) {
    for (const d of this.drawings) d.hide()
    this.list.length = this.live.length = this.log.length = 0
    this.time = t
  }
  dispose() {
    for (const d of this.drawings) d.dispose()
    this.drawings.length = 0
  }
}

/** What a quick hand draws, one stroke after another. Every end is (u, v, h): u share of the length, v share of the width, h 0 on the ground, 1 on top. */
function strokes(rnd) {
  const L = [],
    j = (k = 1) => (rnd() - 0.5) * 0.05 * k,
    line = (a, b, w, o = {}) => L.push({ a, b, w, over: 0.12, wob: 0.6, t0: 0, t1: 1, color: 0, ...o }),
    // along the slope, in five pieces that make one stroke
    up = (v, s0, s1, w, o = {}) => {
      for (let i = 0; i < 5; i++)
        line([lerp(s0, s1, i / 5), v, 1], [lerp(s0, s1, (i + 1) / 5), v, 1], w, { t0: i / 5, t1: (i + 1) / 5, ...o })
    }
  line([0, -0.5, 0], [0, 0.5, 0], 1.7)
  for (const v of [-0.5, 0.5]) {
    line([0, v, 0], [1, v, 0], 1.5)
    up(v, 0.02, 1, 2.4)
    line([1, v, 0], [1, v, 1], 2.2)
    up(v + j(0.5), 0.1, 1.02, 1, { wob: 1.4 })
  }
  line([1, -0.5, 1], [1, 0.5, 1], 2.6, { over: 0.25 })
  line([1, -0.5, 0], [1, 0.5, 0], 1.5)
  line([1.01, -0.52, 1.02], [1.01, 0.5, 0.98], 1.2, { over: 0.4, wob: 1.2 })
  // the arrows say which way, in the coloured pencil of the sheet
  for (const s of [0.4, 0.63, 0.86])
    for (const w of [4.6, 3])
      for (const v of [-0.27, 0.27]) line([s - 0.09 + j(), v + j(), 1], [s + 0.03 + j(), j(), 1], w, { color: 1, over: 0.05, wob: 1 })
  // shading: both sides and the end, slanted, closer together near the lip
  for (let i = 0; i < 13; i++) {
    const s = 0.22 + 0.76 * (i / 12) ** 0.8
    for (const v of [-0.5, 0.5]) line([s + j(0.6), v, 0], [Math.min(1, s + 0.07), v, 0.86 + j(3)], 0.9, { over: 0.03 })
  }
  for (let i = 0; i < 11; i++) {
    const v = -0.48 + i * 0.085
    line([1, v + j(0.6), 0], [1, v + 0.09, 0.9 + j(3)], 1, { over: 0.03 })
  }
  // and a few long loose ones where the hand felt its way
  for (const v of [-0.34, -0.02, 0.31]) up(v + j(), 0.06 + rnd() * 0.1, 0.97, 0.7, { wob: 1.2 })
  line([-0.06, -0.5, 0], [0.5, -0.5, 0.42], 0.6, { over: 0.3 })
  line([-0.06, 0.5, 0], [0.5, 0.5, 0.42], 0.6, { over: 0.3 })
  // its shadow on the ground, on the side away from the sun
  for (let i = 0; i < 12; i++) line([0.28 + i * 0.065, 'shade', 0], [0.28 + i * 0.065, 'shade', 1], 1.1, { over: 0 })
  return L
}

const _sun = new THREE.Vector3()
const FACES = 8,
  DRAW = 0.07 // seconds a stroke takes
/** One ramp on the sheet, made of the same paper and strokes as the houses, so it comes out in whatever ink the sheet is drawn with. Drawings are used again for the next ramp. */
class Drawing {
  constructor(page) {
    const n = (this.n = strokes(rng(1)).length),
      quads = (this.quads = FACES * 3 + 1),
      inst = (a, size) => share(a, size, true),
      put = (g, m, order) => {
        const o = new THREE.Mesh(g, m)
        o.frustumCulled = false
        o.matrixAutoUpdate = false
        o.renderOrder = order
        o.visible = false
        page.scene.add(o)
        return o
      }
    this.page = page
    this.r = null
    this.plan = null
    this.p = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 6), 6, 1)
    this.p.setUsage(THREE.DynamicDrawUsage)
    this.s = new Uint8Array(n * 4)
    this.x = new Uint8Array(n * 4)
    this.id = new Uint16Array(n * 2)
    const g = (this.lines = new THREE.InstancedBufferGeometry())
    g.setAttribute('aQ', page.strips[1][0])
    g.setIndex(page.strips[1][1])
    g.setAttribute('aA', new THREE.InterleavedBufferAttribute(this.p, 3, 0))
    g.setAttribute('aB', new THREE.InterleavedBufferAttribute(this.p, 3, 3))
    g.setAttribute('qS', inst(this.s, 4))
    g.setAttribute('qX', inst(this.x, 4))
    g.setAttribute('qId', inst(this.id, 2))
    const f = (this.paper = new THREE.BufferGeometry()),
      ix = []
    this.pos = new THREE.BufferAttribute(new Float32Array(quads * 12), 3)
    this.pos.setUsage(THREE.DynamicDrawUsage)
    this.nrm = new THREE.BufferAttribute(new Int8Array(quads * 16), 4, true)
    for (let q = 0; q < quads; q++) ix.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3)
    f.setAttribute('position', this.pos)
    f.setAttribute('aN', this.nrm)
    f.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(quads * 16), 4, true))
    f.setAttribute('qId', share(new Uint16Array(quads * 8), 2))
    f.setAttribute('qCtr', share(new Int16Array(quads * 16), 4))
    f.setIndex(ix)
    const C = f.attributes.aC.array
    for (let q = 0; q < quads; q++)
      for (let k = 0; k < 4; k++) C.set(q < FACES ? [255, 252, 244, 118] : [236, 226, 210, 142], (q * 4 + k) * 4)
    this.meshes = [put(f, page.matFill, 1), put(g, page.matLine, 10), put(g, page.matTint, 11)]
  }
  /** Work out where every stroke and every piece of paper of ramp r goes. at: the sun over it, if not the one that shines on the reader. */
  begin(r, ground, at) {
    this.r = r
    this.done = false
    const rnd = rng(1 + Math.floor(hash2(Math.round(r.x * 8), Math.round(r.z * 8)) * 1e9)),
      sun = at ? _sun.set(...at).normalize() : this.page.u.uSun.value,
      o = {},
      side = -(sun.x * r.c - sun.z * r.s) >= 0 ? 0.5 : -0.5,
      /** u v h to where it is on the ground, and how far above that it will stand. */
      place = (u, v, h) => {
        const a = u * r.len,
          b = v * r.w,
          x = r.x + r.s * a + r.c * b,
          z = r.z + r.c * a - r.s * b,
          g = ground.at(x, z, r.y + 0.4, -1, o)
        return [x, (g.flat ?? g.y) + 0.02, z, h * r.rise * climb(clamp(u))]
      },
      shade = (u, h) => {
        const p = place(u, side, 0),
          far = (h * r.rise * climb(u)) / Math.max(0.25, sun.y),
          q = [p[0] - sun.x * far, p[1], p[2] - sun.z * far]
        return [q[0], (ground.at(q[0], q[2], r.y + 0.4, -1, o).flat ?? o.y) + 0.03, q[2], 0]
      },
      end = ([u, v, h]) => (v === 'shade' ? shade(u, h) : place(u, v, h)),
      L = strokes(rnd)
    this.plan = L.map((l, i) => {
      const seed = Math.floor(rnd() * 65535)
      this.s.set([clamp(l.w * 40, 4, 255), l.color << 3, Math.round(l.t0 * 255), Math.round(l.t1 * 255)], i * 4)
      this.x.set([clamp(l.over * 200, 0, 255), clamp(l.wob * 100, 0, 255), 0, 0], i * 4)
      this.id.set([0, seed], i * 2)
      return {
        a: end(l.a),
        b: end(l.b),
        at: (i / L.length) * (GROW - DRAW),
        turn: (rnd() - 0.5) * 2.4,
        dx: (rnd() - 0.5) * 1.8,
        dz: (rnd() - 0.5) * 1.8,
        fall: 0.3 + rnd() * 0.45,
        rest: rnd() * 0.35
      }
    })
    const Q = (this.faces = []),
      // a flat piece between two places on the ground plan, from height h0 to h1, facing out
      face = (out, a, b, h0, h1) => {
        const q = [place(...a, h0), place(...b, h0), place(...b, h1), place(...a, h1)]
        Q.push(faces(q, out) ? q : q.reverse())
      },
      slab = (s0, s1) => {
        const q = [place(s0, 0.5, 1), place(s0, -0.5, 1), place(s1, -0.5, 1), place(s1, 0.5, 1)]
        Q.push(faces(q, [0, 1, 0]) ? q : q.reverse())
      }
    for (let i = 0; i < FACES; i++) slab(i / FACES, (i + 1) / FACES)
    for (const v of [0.5, -0.5]) for (let i = 0; i < FACES; i++) face([r.c * v, 0, -r.s * v], [(i + 1) / FACES, v], [i / FACES, v], 0, 1)
    face([r.s, 0, r.c], [1, 0.5], [1, -0.5], 0, 1)
    Q.forEach((q, i) => {
      const n = normal(q)
      for (let k = 0; k < 4; k++) this.nrm.array.set([n[0] * 127, n[1] * 127, n[2] * 127, 0], (i * 4 + k) * 4)
      q.late = rnd() * 0.25
    })
    for (const k of ['qS', 'qX', 'qId']) this.lines.attributes[k].needsUpdate = true
    this.nrm.needsUpdate = true
    for (const m of this.meshes) m.visible = true
  }
  /** As it looks at time t: being drawn, standing, or falling to bits. */
  show(t) {
    const r = this.r,
      age = t - r.t0,
      gone = t - r.end,
      still = age > GROW && gone <= 0
    if (still && this.done) return
    this.done = still
    const k = tall(r, t),
      P = this.p.array
    let n = 0
    for (const l of this.plan) {
      const pen = clamp((age - l.at) / DRAW)
      if (pen <= 0) break
      const { a, b } = l,
        x = lerp(a[0], b[0], pen),
        y = lerp(a[1] + a[3] * k, b[1] + b[3] * k, pen),
        z = lerp(a[2], b[2], pen),
        q = n++ * 6
      P[q] = a[0]
      P[q + 1] = a[1] + a[3] * k
      P[q + 2] = a[2]
      P[q + 3] = x
      P[q + 4] = y
      P[q + 5] = z
      if (gone > 0) this._scatter(P, q, l, gone)
    }
    this.p.needsUpdate = true
    this.lines.instanceCount = n
    const V = this.pos.array
    this.faces.forEach((f, i) => {
      const s = gone > 0 ? 1 - smooth(0, 0.4, gone - f.late) : smooth(0, 0.12, age),
        cx = (f[0][0] + f[2][0]) / 2,
        cz = (f[0][2] + f[2][2]) / 2,
        cy = (f[0][1] + f[0][3] * k + f[2][1] + f[2][3] * k) / 2
      f.forEach((p, j) => {
        const o = (i * 4 + j) * 3
        V[o] = lerp(cx, p[0], s)
        V[o + 1] = lerp(cy, p[1] + p[3] * k, s)
        V[o + 2] = lerp(cz, p[2], s)
      })
    })
    this.pos.needsUpdate = true
  }
  /** A stroke comes loose: it drops, turns a little, lies there and is swept away. */
  _scatter(P, q, l, gone) {
    const f = clamp(gone / l.fall) ** 2,
      size = 1 - smooth(LIE - 0.75, LIE - 0.4, gone + l.rest - 0.35),
      ca = Math.cos(l.turn * f),
      sa = Math.sin(l.turn * f),
      low = Math.min(l.a[1], l.b[1]) + 0.02,
      mx = (P[q] + P[q + 3]) / 2,
      my = (P[q + 1] + P[q + 4]) / 2,
      mz = (P[q + 2] + P[q + 5]) / 2
    for (const o of [0, 3]) {
      const x = (P[q + o] - mx) * size,
        y = (P[q + o + 1] - my) * size,
        z = (P[q + o + 2] - mz) * size
      P[q + o] = mx + x * ca - z * sa + l.dx * f
      P[q + o + 1] = lerp(my + y, low, f)
      P[q + o + 2] = mz + x * sa + z * ca + l.dz * f
    }
  }
  hide() {
    this.r = null
    for (const m of this.meshes) m.visible = false
  }
  dispose() {
    for (const m of this.meshes) this.page.scene.remove(m)
    this.lines.dispose()
    this.paper.dispose()
  }
}
/** Which way a flat piece faces, from its corners [x, y, z, height above that]. */
function normal([a, b, c]) {
  const y = (p) => p[1] + p[3],
    ux = b[0] - a[0],
    uy = y(b) - y(a),
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = y(c) - y(a),
    vz = c[2] - a[2],
    n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
    l = Math.hypot(...n) || 1
  return n.map((v) => v / l)
}
const faces = (q, out) => {
  const n = normal(q)
  return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0
}
