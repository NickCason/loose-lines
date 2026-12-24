import { clamp, lerp, rng, smooth, TAU } from '../core/math.js'
import { Road } from '../core/road.js'
import { KIND, MAT, Sketch } from './sketch.js'

export const CHUNK = 64,
  HCELL = 2,
  OBJ_TEX = 6 // metres per chunk, metres per height cell, texels per object
const SURF = ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete', 'sand', 'plaza']
export const SURFACES = SURF

class Fill {
  // paper: vertices + indices
  constructor(n = 512) {
    this.cap = n
    this.n = 0
    this.pos = new Float32Array(n * 3)
    this.nrm = new Int8Array(n * 4)
    this.col = new Uint8Array(n * 4)
    this.id = new Uint16Array(n * 2)
    this.ctr = new Int16Array(n * 4)
    this.ni = 0
    this.idx = new Uint32Array(n * 2)
  }
  room(v, i) {
    if (this.n + v > this.cap) {
      const c = Math.max(this.cap * 2, this.n + v)
      for (const [k, s] of [
        ['pos', 3],
        ['nrm', 4],
        ['col', 4],
        ['id', 2],
        ['ctr', 4]
      ]) {
        const a = new this[k].constructor(c * s)
        a.set(this[k].subarray(0, this.n * s))
        this[k] = a
      }
      this.cap = c
    }
    if (this.ni + i > this.idx.length) {
      const a = new Uint32Array(Math.max(this.idx.length * 2, this.ni + i))
      a.set(this.idx.subarray(0, this.ni))
      this.idx = a
    }
  }
  add(o) {
    this.room(o.n, o.ni)
    const b = this.n
    this.pos.set(o.pos.subarray(0, o.n * 3), b * 3)
    this.nrm.set(o.nrm.subarray(0, o.n * 4), b * 4)
    this.col.set(o.col.subarray(0, o.n * 4), b * 4)
    this.id.set(o.id.subarray(0, o.n * 2), b * 2)
    this.ctr.set(o.ctr.subarray(0, o.n * 4), b * 4)
    for (let i = 0; i < o.ni; i++) this.idx[this.ni + i] = o.idx[i] + b
    this.n += o.n
    this.ni += o.ni
  }
}
class Line {
  // pen strokes: one record each
  constructor(n = 256) {
    this.cap = n
    this.n = 0
    this.p = new Float32Array(n * 6)
    this.s = new Uint8Array(n * 4)
    this.x = new Uint8Array(n * 4)
    this.id = new Uint16Array(n * 2)
  }
  room(k) {
    if (this.n + k > this.cap) {
      const c = Math.max(this.cap * 2, this.n + k)
      for (const [q, s] of [
        ['p', 6],
        ['s', 4],
        ['x', 4],
        ['id', 2]
      ]) {
        const a = new this[q].constructor(c * s)
        a.set(this[q].subarray(0, this.n * s))
        this[q] = a
      }
      this.cap = c
    }
  }
  add(o) {
    this.room(o.n)
    const b = this.n
    this.p.set(o.p.subarray(0, o.n * 6), b * 6)
    this.s.set(o.s.subarray(0, o.n * 4), b * 4)
    this.x.set(o.x.subarray(0, o.n * 4), b * 4)
    this.id.set(o.id.subarray(0, o.n * 2), b * 2)
    this.n += o.n
  }
}

/** Collects what a map draws and turns it into packed buffers. Pure data: runs in a worker, in Node tests, anywhere. */
export class World {
  constructor(map) {
    this.map = map
    this.r = rng(map.seed ?? map.id)
    this.road = new Road(map.road)
    this.objs = [null]
    this.chunks = new Map()
    this.people = []
    this.spots = {}
    this.extraSolids = []
    this.occ = new Map()
    const m = map.margin ?? 90,
      [x0, z0, x1, z1] = map.bounds || [this.road.box[0] - m, this.road.box[1] - m, this.road.box[2] + m, this.road.box[3] + m]
    this.x0 = Math.floor(x0 / CHUNK) * CHUNK
    this.z0 = Math.floor(z0 / CHUNK) * CHUNK
    this.nx = Math.ceil((x1 - this.x0) / CHUNK)
    this.nz = Math.ceil((z1 - this.z0) / CHUNK)
    this.x1 = this.x0 + this.nx * CHUNK
    this.z1 = this.z0 + this.nz * CHUNK
    this.farChunk = {
      k: -1,
      i: (this.nx - 1) / 2,
      j: (this.nz - 1) / 2,
      far: true,
      fill: [new Fill(), new Fill(), new Fill()],
      line: [new Line(), new Line(), new Line(), new Line()],
      tint: new Line(4),
      y0: 1e9,
      y1: -1e9,
      r: 0
    }
    this.chunks.set(-1, this.farChunk)
    this.moveChunk = {
      ...this.farChunk,
      k: -2,
      fill: [new Fill(), new Fill(), new Fill()],
      line: [new Line(), new Line(), new Line(), new Line()],
      tint: new Line(4)
    }
    this.chunks.set(-2, this.moveChunk)
    this.movers = []
    this.decks = []
    this.flocks = []
    this.nibs = []
    this._terrain()
    this.s = new Sketch({ sink: this, rnd: this.r.fork('sketch'), pal: map.pal || {} })
    this.sun = map.theme?.sun || [0.5, 0.75, 0.35]
  }
  // ---- the land
  _terrain() {
    const W = (this.hw = (this.nx * CHUNK) / HCELL + 1),
      H = (this.hh = (this.nz * CHUNK) / HCELL + 1),
      h = (this.h = new Float32Array(W * H)),
      surf = (this.surf = new Uint8Array(W * H)),
      edge = (this.edge = new Float32Array(W * H)),
      q = {},
      map = this.map,
      nat = map.height || (() => 0),
      sh = map.shoulder ?? 2.2,
      blend = map.blend ?? 12
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = this.x0 + i * HCELL,
          z = this.z0 + j * HCELL
        this.road.nearest(x, z, -1, q)
        const e = Math.abs(q.d) - q.w / 2,
          far = q.dist - q.w / 2,
          out = Math.max(e, far),
          onBridge = this.road.points.length && this._bridge(q.i)
        const y = nat(x, z, q),
          t = onBridge ? 1 : smooth(sh, sh + blend, out)
        h[j * W + i] = lerp(q.y - 0.06, y, t)
        edge[j * W + i] = out
        const s = out < 0.5 && !onBridge ? q.kind : map.surface ? map.surface(x, z, q) : 'grass'
        surf[j * W + i] = Math.max(0, SURF.indexOf(s))
      }
  }
  _bridge(i) {
    const P = this.map.bridges
    if (!P) return false
    const s = i * this.road.ds
    for (const [a, b] of P) if (a <= b ? s >= a && s <= b : s >= a || s <= b) return true
    return false
  }
  /** Height of the land (not of bridges). */
  ground(x, z) {
    const fx = clamp((x - this.x0) / HCELL, 0, this.hw - 1.001),
      fz = clamp((z - this.z0) / HCELL, 0, this.hh - 1.001),
      i = Math.floor(fx),
      j = Math.floor(fz),
      u = fx - i,
      v = fz - j,
      k = j * this.hw + i,
      h = this.h
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + this.hw] * (1 - u) + h[k + this.hw + 1] * u) * v
  }
  slope(x, z) {
    return Math.hypot(this.ground(x + 1.5, z) - this.ground(x - 1.5, z), this.ground(x, z + 1.5) - this.ground(x, z - 1.5)) / 3
  }
  /** Distance from the edge of the road, metres (negative on the road). */
  offRoad(x, z) {
    const q = this.road.nearest(x, z, -1, {})
    return Math.max(Math.abs(q.d), q.dist) - q.w / 2
  }
  // ---- placing things
  /** Frame beside the road: s metres along, side +1 left / -1 right, gap metres from the edge. Local +Z faces the road, +X runs along it. fn(sketch, { x, z, y, s, side }). sink = how far to push into the ground. */
  beside(s, side, gap, fn, { yaw = 0, sink = 0, y = null } = {}) {
    const p = this.road.at(s, 0, {}),
      d = side * (p.w / 2 + gap),
      x = p.x + Math.cos(p.yaw) * d,
      z = p.z - Math.sin(p.yaw) * d,
      gy = y ?? this.ground(x, z) - sink,
      face = Math.atan2(p.x - x, p.z - z) + yaw
    return this.s.at(x, gy, z, face, () => fn(this.s, { x, z, y: gy, s, side, yaw: face, w: p.w }))
  }
  /** Frame on the road itself, +Z along the driving direction. */
  onRoad(s, d, fn, { yaw = 0, y = 0 } = {}) {
    const p = this.road.at(s, d, {})
    return this.s.at(p.x, p.y + y, p.z, p.yaw + yaw, () => fn(this.s, p))
  }
  /** Frame standing on the land at x z. */
  stand(x, z, yaw, fn, { sink = 0 } = {}) {
    const y = this.ground(x, z) - sink
    return this.s.at(x, y, z, yaw, () => fn(this.s, { x, y, z }))
  }
  every(a, b, step, fn) {
    let i = 0
    for (let s = a; s < b; ) {
      fn(s, i++)
      s += typeof step === 'function' ? step() : step
    }
  }
  /** Is there room for a circle of radius r at x z, clear of the road by `gap` and of everything claimed so far? claim() also takes it. */
  free(x, z, r, gap = 1) {
    if (x < this.x0 + 4 || z < this.z0 + 4 || x > this.x1 - 4 || z > this.z1 - 4 || this.offRoad(x, z) < r + gap) return false
    const c = 12,
      a = Math.ceil((r + 12) / c),
      gx = Math.floor(x / c),
      gz = Math.floor(z / c)
    for (let i = -a; i <= a; i++)
      for (let j = -a; j <= a; j++) {
        const l = this.occ.get((gx + i) * 4096 + gz + j)
        if (l) for (const o of l) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r) return false
      }
    return true
  }
  take(x, z, r) {
    const c = 12,
      k = Math.floor(x / c) * 4096 + Math.floor(z / c),
      l = this.occ.get(k)
    l ? l.push([x, z, r]) : this.occ.set(k, [[x, z, r]])
  }
  claim(x, z, r, gap = 1) {
    if (!this.free(x, z, r, gap)) return false
    this.take(x, z, r)
    return true
  }
  // ---- people and named places
  /** One scale figure. { kind, x, z, yaw } stands; add path: [[x,z],...] to stroll along it (there and back, or loop: true); pose: 'stand'|'sit'|'wave'|'work'|'cheer'; scale 1; speed m/s */
  person(p) {
    this.people.push({
      kind: 'stroller',
      yaw: 0,
      pose: 'stand',
      scale: 1,
      speed: 1.1,
      y: this.ground(p.x ?? p.path[0][0], p.z ?? p.path[0][1]),
      ...p
    })
  }
  crowd({ x, z, r = 4, n = 6, kinds = ['stroller'], look = null, gap = 0.8, pose = 'stand', scale = [0.92, 1.1] }) {
    for (let i = 0, t = 0; i < n && t < n * 20; t++) {
      const a = this.r() * TAU,
        d = Math.sqrt(this.r()) * r,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d
      if (this.offRoad(px, pz) < gap) continue
      i++
      this.person({
        kind: this.r.pick(kinds),
        x: px,
        z: pz,
        yaw: look ? Math.atan2(look[0] - px, look[1] - pz) + this.r.range(-0.4, 0.4) : this.r() * TAU,
        pose,
        scale: this.r.range(...scale)
      })
    }
  }
  /**
   * Make objects move by the clock. ids: one object id or several that move as one (create them with g.object({ moving: true, solid: false, ... })). key: which function of the map's `movers` drives them.
   * wait: [cue, from, to]: it only moves between so many seconds after that cue, and costs nothing before and after. (Where it is then, its function says all the same. Such a thing has no trigger, hit or beat of its own.)
   * pivot: [x,y,z] in world metres that they turn about. trigger: { x, z, r, speed, again, sound, pop, score } sets `since` running when the player comes within r. hit: { r, h, hp, at, kind } makes it something cars run into. p: any numbers the function wants.
   */
  mover(ids, key, { pivot, trigger = null, hit = null, p = null, range = 260, always = false, beat = null, wait = null } = {}) {
    ids = [].concat(ids)
    const o = this.objs[ids[0]]
    this.movers.push({ ids, key, pivot: pivot || [o.x, o.y, o.z], trigger, hit, p, range, always, beat, wait })
  }
  /** A trigger with nothing to move, known by its name. It can make noises, blow things up and raise ramps by itself (then: see steps() in src/race/movers.js), and any mover can ask when it went off: (t, since, p, o, M) => M.cues[name].at (-1: not yet). */
  cue(name, trigger) {
    this.movers.push({
      ids: [],
      cue: name,
      key: '_cue',
      pivot: [trigger.x, 0, trigger.z],
      trigger,
      hit: null,
      p: null,
      range: 0,
      always: false,
      beat: null
    })
  }
  /**
   * Something to drive on that hangs in the air: a roof, a plank, an awning. x z is the middle of its near end and yaw the way along it; y0 and y1 are the heights of its two ends in world metres. The kit draws nothing: draw what is there.
   * on: ids of the objects that carry it (if one of them breaks, nobody can stand there any more). bounce: m/s that it throws a car up with. A car gets on from above, or from the ground where its edge is low enough for a wheel.
   */
  deck({ x, z, yaw = 0, len, w, y0, y1 = y0, on = [], bounce = 0 }) {
    this.decks.push({ x, z, yaw, len, w, y0, y1, on: [].concat(on), bounce })
  }
  /** A gold pen nib to be found: five per map, in places that take some finding or some nerve (roofs, tunnels, behind breakable walls, over jumps). y: height of its middle; default just above the ground. */
  nib(x, z, y = this.ground(x, z) + 1.2) {
    const g = this.s,
      gold = 0xf2b632,
      pen = { w: 1.5, over: 0.02, wob: 0.4, rank: 0 }
    g.at(x, y, z, 0, () => {
      const id = g.object({ kind: 'metal', moving: true, solid: false, name: 'nib', detail: 0 }, () => {
        for (const q of [1, -1])
          g.at({ x: 0, y: 0, z: 0, yaw: q > 0 ? 0 : Math.PI }, () => {
            const P = [
              [0, -0.75, 0.02],
              [0.13, -0.32, 0.05],
              [0.25, 0.12, 0.07],
              [0.21, 0.42, 0.06],
              [0.13, 0.72, 0.05],
              [-0.13, 0.72, 0.05],
              [-0.21, 0.42, 0.06],
              [-0.25, 0.12, 0.07],
              [-0.13, -0.32, 0.05]
            ]
            g.face(P, gold, { shard: 9 })
            g.path(P, { ...pen, closed: true })
            g.line([0, -0.72, 0.07], [0, 0.1, 0.09], pen)
            g.circle([0, 0.17, 0.09], 0.055, { axis: 'z', seg: 7, ...pen })
            g.path(
              [
                [-0.15, 0.5, 0.08],
                [0, 0.44, 0.09],
                [0.15, 0.5, 0.08]
              ],
              { ...pen, w: 1 }
            )
          })
      })
      this.nibs.push({ id, x, y, z })
      this.mover(id, '_nib', { pivot: [x, y, z], p: { a: this.nibs.length * 1.7 } })
    })
  }
  /** Birds that take off when a car comes near and come home later. kind: gull pigeon crow swallow crane bat. n of them within r of x z, or on given perches: roost [[x,y,z], ...]. flying: true for birds that never land (give y, wide). scare: metres. */
  flock(f) {
    this.flocks.push(f)
  }
  /** A camera spot for menus, trailers and pictures: from, to = [x,y,z]. */
  spot(name, from, to, fov = 45) {
    this.spots[name] = { from, to, fov }
  }
  /** An invisible wall. { x, z, w, d, yaw, y0, y1 } or { x, z, r }. Never breaks. */
  wall(o) {
    this.extraSolids.push({ y0: -50, y1: 50, yaw: 0, ...o })
  }
  // ---- sink for Sketch
  chunkAt(x, z) {
    const i = clamp(Math.floor((x - this.x0) / CHUNK), 0, this.nx - 1),
      j = clamp(Math.floor((z - this.z0) / CHUNK), 0, this.nz - 1),
      k = j * this.nx + i
    let c = this.chunks.get(k)
    if (!c)
      this.chunks.set(
        k,
        (c = {
          k,
          i,
          j,
          fill: [new Fill(), new Fill(), new Fill()],
          line: [new Line(), new Line(), new Line(), new Line()],
          tint: new Line(4),
          mist: null,
          y0: 1e9,
          y1: -1e9,
          r: 0
        })
      )
    return c
  }
  addObject(o) {
    o.tf = new Fill(96)
    o.tl = new Line(48)
    this.objs.push(o)
    return this.objs.length - 1
  }
  closeObject(o) {
    const size = Math.max(o.u1 - o.u0, o.v1 - o.v0, o.y1 - o.y0)
    o.detail ??= size > 3.4 ? 0 : size > 1.3 ? 1 : 2
    if (o.n) o.chunk.fill[o.detail].add(o.tf)
    const bump = o.detail === 2 ? 1 : 0,
      l = o.tl,
      by = [0, 1, 2, 3].map(() => new Line(8))
    for (let i = 0; i < l.n; i++) {
      const b = by[Math.min(3, (l.x[i * 4 + 2] & 3) + bump)]
      b.room(1)
      const k = b.n++
      b.p.set(l.p.subarray(i * 6, i * 6 + 6), k * 6)
      b.s.set(l.s.subarray(i * 4, i * 4 + 4), k * 4)
      b.x.set(l.x.subarray(i * 4, i * 4 + 4), k * 4)
      b.id.set(l.id.subarray(i * 2, i * 2 + 2), k * 2)
    }
    by.forEach((b, r) => b.n && o.chunk.line[r].add(b))
    const c = o.chunk,
      cx = this.x0 + (c.i + 0.5) * CHUNK,
      cz = this.z0 + (c.j + 0.5) * CHUNK
    c.r = Math.max(c.r, Math.hypot(o.x - cx, o.z - cz) + size)
    o.tf = o.tl = null
  }
  // (mist goes to a pile of its own: it is drawn last, by itself, and only in quads)
  piece(ch, o, pts, tri, nrm, c, tone, ctr, seed, mat, bone) {
    const f = (mat & 31) === MAT.mist ? (ch.mist ||= new Fill(32)) : o ? o.tf : ch.fill[0]
    f.room(pts.length, tri.length)
    const b = f.n,
      one = typeof nrm[0] === 'number'
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i],
        n = one ? nrm : nrm[i],
        k = b + i
      f.pos[k * 3] = p[0]
      f.pos[k * 3 + 1] = p[1]
      f.pos[k * 3 + 2] = p[2]
      f.nrm[k * 4] = n[0] * 127
      f.nrm[k * 4 + 1] = n[1] * 127
      f.nrm[k * 4 + 2] = n[2] * 127
      f.nrm[k * 4 + 3] = mat
      f.col[k * 4] = c >> 16
      f.col[k * 4 + 1] = (c >> 8) & 255
      f.col[k * 4 + 2] = c & 255
      f.col[k * 4 + 3] = tone * 255
      f.id[k * 2] = o ? o.id : 0
      f.id[k * 2 + 1] = seed & 65535
      for (let a = 0; a < 3; a++) f.ctr[k * 4 + a] = clamp(Math.round((ctr[a] - p[a]) * 200), -32767, 32767)
      f.ctr[k * 4 + 3] = bone
      if (p[1] < ch.y0) ch.y0 = p[1]
      if (p[1] > ch.y1) ch.y1 = p[1]
    }
    for (let i = 0; i < tri.length; i++) f.idx[f.ni + i] = b + tri[i]
    f.n += pts.length
    f.ni += tri.length
  }
  stroke(ch, o, A, B, s, t0, t1, seed, bone) {
    const l = s.color ? ch.tint : o ? o.tl : ch.line[Math.min(3, s.rank)]
    l.room(1)
    const k = l.n++
    l.p[k * 6] = A[0]
    l.p[k * 6 + 1] = A[1]
    l.p[k * 6 + 2] = A[2]
    l.p[k * 6 + 3] = B[0]
    l.p[k * 6 + 4] = B[1]
    l.p[k * 6 + 5] = B[2]
    l.s[k * 4] = clamp(s.w * 40, 4, 255)
    l.s[k * 4 + 1] = (s.kind & 7) + ((s.color & 31) << 3)
    l.s[k * 4 + 2] = Math.round(t0 * 255)
    l.s[k * 4 + 3] = Math.round(t1 * 255)
    l.x[k * 4] = clamp(s.over * 200, 0, 255)
    l.x[k * 4 + 1] = clamp(s.wob * 100, 0, 255)
    l.x[k * 4 + 2] = (s.rank & 3) + ((s.sway || (o && (o.kind === KIND.foliage || o.kind === KIND.cloth)) ? 1 : 0) << 2) + (s.far ? 8 : 0)
    l.x[k * 4 + 3] = bone
    l.id[k * 2] = o ? o.id : 0
    l.id[k * 2 + 1] = seed & 65535
    const y0 = Math.min(A[1], B[1]),
      y1 = Math.max(A[1], B[1])
    if (y0 < ch.y0) ch.y0 = y0
    if (y1 > ch.y1) ch.y1 = y1
  }
  // ---- out
  /** Everything as transferable arrays. */
  finish() {
    const n = this.objs.length,
      rows = Math.ceil(n / 256),
      tex = new Float32Array(rows * 256 * OBJ_TEX * 4),
      OS = 16,
      solids = new Float32Array(n * OS),
      names = [''],
      nameId = new Uint16Array(n),
      shadow = [],
      sunAt = this.map.sunAt || (() => this.sun) // a map may have a different hour in every corner
    for (let i = 1; i < n; i++) {
      const o = this.objs[i],
        t = i * OBJ_TEX * 4,
        gy = this.ground(o.x, o.z),
        has = o.n > 0,
        so = o.solid
      if (!has) Object.assign(o, { u0: 0, u1: 0, v0: 0, v1: 0, y0: o.y, y1: o.y }) // nothing but pen lines, like an aerial: a point where it was put
      tex[t] = o.x
      tex[t + 1] = o.z
      tex[t + 2] = has ? Math.min(o.y0, o.y) : o.y
      tex[t + 3] = 0
      tex[t + 4] = o.kind
      tex[t + 5] = has ? o.y1 - o.y0 : 1
      tex[t + 6] = gy
      tex[t + 7] = Math.max(o.u1 - o.u0, o.v1 - o.v0) * 0.5
      tex[t + 8] = -1
      tex[t + 16 + 3] = 1
      let cx = (o.u0 + o.u1) / 2,
        cz = (o.v0 + o.v1) / 2,
        hx = (o.u1 - o.u0) / 2,
        hz = (o.v1 - o.v0) / 2,
        y0 = o.y0,
        y1 = o.y1,
        on = has && so !== false
      if (typeof so === 'object') {
        cx = so.x ?? 0
        cz = so.z ?? 0
        hx = (so.w ?? hx * 2) / 2
        hz = (so.d ?? hz * 2) / 2
        y0 = o.y + (so.y ?? 0)
        y1 = y0 + (so.h ?? o.y1 - o.y0)
      }
      const wx = o.x + cx * o.cos + cz * o.sin,
        wz = o.z - cx * o.sin + cz * o.cos,
        k = i * OS
      solids[k] = wx
      solids[k + 1] = wz
      solids[k + 2] = hx
      solids[k + 3] = hz
      solids[k + 4] = o.yaw
      solids[k + 5] = y0
      solids[k + 6] = y1
      solids[k + 7] = Math.min(o.hp, 1e6)
      solids[k + 8] = o.drag ?? clamp(0.012 * hx * hz * 4 + (o.kind === KIND.stone ? 0.12 : 0.02), 0.01, 0.4)
      solids[k + 9] = o.kind
      solids[k + 10] = o.on
      solids[k + 11] = (on ? 1 : 0) + (so === 'round' ? 2 : 0) + (o.toss ? 4 : 0) + (o.detail << 4)
      solids[k + 12] = o.score ?? Math.round(clamp((hx * hz * (y1 - y0)) ** 0.5 * 10, 5, 250) / 5) * 5
      solids[k + 13] = o.group
      solids[k + 14] = has ? (o.y1 + o.y0) / 2 : o.y
      if (o.name) {
        let j = names.indexOf(o.name)
        if (j < 0) j = names.push(o.name) - 1
        nameId[i] = j
      }
      if (has && !o.moving && o.shade && o.y1 - gy > 0.35) {
        const pts = [],
          hh = o.y1 - gy,
          h0 = Math.max(0, o.y0 - gy),
          [lx, ly, lz] = sunAt(o.x, o.z),
          sx = -lx / ly,
          sz = -lz / ly,
          uc = (o.u0 + o.u1) / 2,
          vc = (o.v0 + o.v1) / 2,
          uh = (o.u1 - o.u0) / 2,
          vh = (o.v1 - o.v0) / 2
        for (const a of o.solid === 'round' || o.kind === KIND.foliage
          ? [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [Math.cos((q * Math.PI) / 4), Math.sin((q * Math.PI) / 4)])
          : [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1]
            ]) {
          const u = uc + a[0] * uh,
            v = vc + a[1] * vh,
            x = o.x + u * o.cos + v * o.sin,
            z = o.z - u * o.sin + v * o.cos
          pts.push([x + sx * h0, z + sz * h0], [x + sx * hh, z + sz * hh])
        }
        const H = hull(pts)
        for (let q = 1; q < H.length - 1; q++) shadow.push(H[0][0], H[0][1], i, H[q][0], H[q][1], i, H[q + 1][0], H[q + 1][1], i)
      }
    }
    const chunks = [],
      move = [tex.buffer, solids.buffer, nameId.buffer]
    for (const c of this.chunks.values()) {
      if (c.far && !c.fill.some((f) => f.n) && !c.line.some((f) => f.n) && !c.tint.n && !c.mist?.n) continue
      const F = new Fill(
          Math.max(
            4,
            c.fill.reduce((a, f) => a + f.n, 0)
          )
        ),
        L = new Line(
          Math.max(
            1,
            c.line.reduce((a, f) => a + f.n, 0)
          )
        ),
        fc = [],
        lc = []
      for (const f of c.fill) {
        F.add(f)
        fc.push(F.ni)
      }
      for (const l of c.line) {
        L.add(l)
        lc.push(L.n)
      }
      const big = F.n > 65535,
        o = {
          i: c.i,
          j: c.j,
          far: !!c.far,
          y0: Math.min(c.y0, 1e8),
          y1: Math.max(c.y1, -1e8),
          r: c.r,
          fc,
          lc,
          pos: F.pos.slice(0, F.n * 3),
          nrm: F.nrm.slice(0, F.n * 4),
          col: F.col.slice(0, F.n * 4),
          id: F.id.slice(0, F.n * 2),
          ctr: F.ctr.slice(0, F.n * 4),
          idx: big ? F.idx.slice(0, F.ni) : new Uint16Array(F.idx.subarray(0, F.ni)),
          tp: c.tint.p.slice(0, c.tint.n * 6),
          ts: c.tint.s.slice(0, c.tint.n * 4),
          tx: c.tint.x.slice(0, c.tint.n * 4),
          tid: c.tint.id.slice(0, c.tint.n * 2),
          lp: L.p.slice(0, L.n * 6),
          ls: L.s.slice(0, L.n * 4),
          lx: L.x.slice(0, L.n * 4),
          lid: L.id.slice(0, L.n * 2)
        }
      for (const k of ['pos', 'nrm', 'col', 'id', 'ctr', 'idx', 'lp', 'ls', 'lx', 'lid', 'tp', 'ts', 'tx', 'tid']) move.push(o[k].buffer)
      if (c.mist?.n) {
        const M = c.mist
        o.mist = {
          pos: M.pos.slice(0, M.n * 3),
          col: M.col.slice(0, M.n * 4),
          nrm: M.nrm.slice(0, M.n * 4),
          id: M.id.slice(0, M.n * 2),
          idx: new Uint16Array(M.idx.subarray(0, M.ni))
        }
        for (const k in o.mist) move.push(o.mist[k].buffer)
      }
      chunks.push(o)
    }
    const sh = new Float32Array(shadow)
    move.push(sh.buffer, this.h.buffer, this.surf.buffer, this.edge.buffer)
    if (this.plates) move.push(this.plates.buffer) // pictures of the land that a map gives its own style (docs/INK.md)
    return {
      data: {
        id: this.map.id,
        x0: this.x0,
        z0: this.z0,
        nx: this.nx,
        nz: this.nz,
        hw: this.hw,
        hh: this.hh,
        h: this.h,
        surf: this.surf,
        edge: this.edge,
        road: this.road.pack(),
        bridges: this.map.bridges || [],
        chunks,
        objects: n,
        rows,
        tex,
        solids,
        names,
        nameId,
        shadow: sh,
        walls: this.extraSolids,
        people: this.people,
        movers: this.movers,
        decks: this.decks,
        flocks: this.flocks,
        nibs: this.nibs,
        spots: this.spots,
        plates: this.plates,
        stats: {
          objects: n,
          vertices: chunks.reduce((a, c) => a + c.pos.length / 3, 0),
          triangles: chunks.reduce((a, c) => a + c.idx.length / 3, 0),
          strokes: chunks.reduce((a, c) => a + c.lp.length / 6, 0)
        }
      },
      move
    }
  }
}
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    l = [],
    u = []
  for (const q of p) {
    while (l.length > 1 && c(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop()
    l.push(q)
  }
  for (const q of p.reverse()) {
    while (u.length > 1 && c(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop()
    u.push(q)
  }
  l.pop()
  u.pop()
  return l.concat(u)
}

export function buildMap(map) {
  const w = new World(map)
  map.build(w)
  const sheet = w.finish()
  sheet.data.waterY = map.water?.y
  return sheet
}
export { KIND }
