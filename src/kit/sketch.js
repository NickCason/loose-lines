import { clamp, earcut, hash2, noise2, TAU } from '../core/math.js'
import { layout } from './letters.js'

/**
 * Sketch: a kit for drawing in three dimensions. Every shape leaves two things: paper (flat coloured pieces) and pen strokes.
 * Metres, +Y up. Inside a building's own frame +Z is the front, +X is to the right for someone facing that front. See docs/KIT.md.
 */
export const KIND = { none: 0, wood: 1, stone: 2, metal: 3, glass: 4, paper: 5, cloth: 6, foliage: 7, fruit: 8, water: 9, bell: 10 }
export const MAT = { plain: 0, window: 1, foliage: 2, water: 3, cloth: 4, lamp: 5, bark: 6, metal: 7, sign: 8, roof: 9, mist: 10 }
const HP = { none: 1e9, wood: 5, stone: 12, metal: 8, glass: 2, paper: 1, cloth: 1, foliage: 3, fruit: 1, water: 1, bell: 9 }
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] // 3x4, rows
const mul = (a, b) => {
  const o = new Array(12)
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)
  return o
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = (a) => Math.hypot(a[0], a[1], a[2]),
  norm = (a) => {
    const l = len(a) || 1
    return [a[0] / l, a[1] / l, a[2] / l]
  },
  mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const V = { sub, add, cross, len, norm, mix }

export class Sketch {
  /** sink: who takes what is drawn (see World in world.js): { chunkAt(x, z) -> chunk, addObject(o) -> id, closeObject(o), piece(...), stroke(...) }, rnd: rng(), pal: { name: 0xrrggbb } */
  constructor({ sink, rnd, pal = {} }) {
    this.sink = sink
    this.r = rnd
    this.pal = pal
    this.T = { m: ident(), w: null, up: null }
    this.obj = null
    this.boneId = 0
    this.pen = { w: 1.4, rank: 1, over: 0.06, kind: 0, wob: 1, dbl: 0, color: 0 }
    this.shard = 1.3
    this.mat = 0
    this.seed = 1
    this.toneAdd = 0
    this.isFar = false
  }
  // ---- frames
  /** Draw inside a moved frame: at(x, y, z, yaw?, fn) or at({ x, y, z, yaw, pitch, roll, scale | sx sy sz }, fn). */
  at(...a) {
    const fn = a.pop(),
      o = typeof a[0] === 'object' ? a[0] : { x: a[0], y: a[1], z: a[2], yaw: a[3] || 0 },
      { x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, scale = 1 } = o,
      sx = (o.sx ?? 1) * scale,
      sy = (o.sy ?? 1) * scale,
      sz = (o.sz ?? 1) * scale
    const cy = Math.cos(yaw),
      s1 = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cr = Math.cos(roll),
      sr = Math.sin(roll)
    let M = [cy, 0, s1, x, 0, 1, 0, y, -s1, 0, cy, z]
    if (pitch) M = mul(M, [1, 0, 0, 0, 0, cp, -sp, 0, 0, sp, cp, 0])
    if (roll) M = mul(M, [cr, -sr, 0, 0, sr, cr, 0, 0, 0, 0, 1, 0])
    if (sx !== 1 || sy !== 1 || sz !== 1) M = mul(M, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0])
    const T = this.T
    this.T = T.w ? { m: M, w: null, up: T } : { m: mul(T.m, M), w: null, up: T.up }
    const v = fn(this)
    this.T = T
    return v
  }
  /** Bend everything drawn inside: fn3 is ([x,y,z]) -> [x,y,z], or { h, lean:[x,z], bulge, twist, taper, sag, curl } (what makes a building "not to scale"; h = its height). */
  wonk(o, fn) {
    let f = o
    if (typeof o !== 'function') {
      const { h = 6, lean = [0, 0], bulge = 0, twist = 0, taper = 0, sag = 0, curl = 0 } = o
      f = (p) => {
        const t = p[1] / h,
          b = 1 + bulge * Math.sin(clamp(t, 0, 1) * Math.PI) - taper * t
        let x = p[0] * b,
          z = p[2] * b
        if (twist) {
          const a = twist * t,
            c = Math.cos(a),
            s = Math.sin(a)
          ;[x, z] = [x * c + z * s, z * c - x * s]
        }
        const q = t * t
        return [
          x + lean[0] * (0.35 * t + 0.65 * q) + curl * q * t,
          p[1] - sag * Math.cos(clamp(p[0] / 8, -1, 1) * 1.57) * clamp(t, 0, 1),
          z + lean[1] * (0.35 * t + 0.65 * q)
        ]
      }
    }
    const T = this.T
    this.T = T.w ? { m: ident(), w: f, up: T } : { m: T.m, w: f, up: T.up }
    const v = fn(this)
    this.T = T
    return v
  }
  xf(p) {
    let T = this.T,
      q = p
    while (T) {
      if (T.w) q = T.w(q)
      const m = T.m
      q = [
        m[0] * q[0] + m[1] * q[1] + m[2] * q[2] + m[3],
        m[4] * q[0] + m[5] * q[1] + m[6] * q[2] + m[7],
        m[8] * q[0] + m[9] * q[1] + m[10] * q[2] + m[11]
      ]
      T = T.up
    }
    return q
  }
  get bent() {
    for (let T = this.T; T; T = T.up) if (T.w) return true
    return false
  }
  // ---- things that break
  /**
   * One breakable thing. Everything drawn inside flies apart together when it is hit. Returns its id.
   * { kind: 'wood'|'stone'|'metal'|'glass'|'paper'|'cloth'|'foliage'|'fruit', hp: speed in m/s that breaks it (Infinity = never), drag: share of the car's speed it takes (0..1), solid: true | false | {w,d,x,z,h} | 'round',
   *   on: id of what carries it (when that breaks, this falls), detail: 0 big, 1 middling, 2 small (dropped with distance), name, score, toss: true for things that tumble whole (cones, barrels), moving: true for things a mover drives, shade: false for what throws no shadow on the ground (strings of lanterns) }
   */
  object(o, fn) {
    if (typeof o === 'string') o = { kind: o }
    const p = this.xf([0, 0, 0]),
      q = this.xf([0, 0, 1]),
      prev = this.obj,
      kind = o.kind || 'wood'
    const ob = {
      id: 0,
      kind: KIND[kind] ?? 1,
      x: p[0],
      y: p[1],
      z: p[2],
      yaw: Math.atan2(q[0] - p[0], q[2] - p[2]),
      hp: o.hp ?? HP[kind] ?? 6,
      drag: o.drag,
      solid: o.solid ?? true,
      on: o.on || 0,
      name: o.name || '',
      score: o.score,
      toss: !!o.toss,
      detail: o.detail,
      u0: 1e9,
      u1: -1e9,
      v0: 1e9,
      v1: -1e9,
      y0: 1e9,
      y1: -1e9,
      moving: !!o.moving,
      shade: o.shade !== false,
      chunk: this.isFar ? this.sink.farChunk : o.moving && this.sink.moveChunk ? this.sink.moveChunk : this.sink.chunkAt(p[0], p[2]),
      n: 0,
      group: o.group ?? (prev ? prev.group : 0)
    }
    ob.cos = Math.cos(ob.yaw)
    ob.sin = Math.sin(ob.yaw)
    ob.id = this.sink.addObject(ob)
    this.obj = ob
    const keep = [this.shard, this.mat, this.toneAdd]
    if (o.shard) this.shard = o.shard
    fn(this)
    this.obj = prev
    ;[this.shard, this.mat, this.toneAdd] = keep
    this.sink.closeObject?.(ob)
    return ob.id
  }
  /** Giant or distant things that must stay clear of the haze: always drawn, at any distance. Use sparingly. */
  far(fn) {
    const f = this.isFar
    this.isFar = true
    fn(this)
    this.isFar = f
  }
  bone(i, fn) {
    const b = this.boneId
    this.boneId = i
    const v = fn(this)
    this.boneId = b
    return v
  }
  /** Change the pen for everything drawn inside: { w: weight 0.5..4, rank: 0 outline .. 3 fine detail, over: overshoot at the ends in metres, kind: 0 pen 1 brush 2 pencil 3 ruled, dbl: chance of a second, looser line, color: 0 ink, 1..7 theme accents, wob: wobble } */
  ink(o, fn) {
    const p = this.pen
    this.pen = { ...p, ...o }
    fn(this)
    this.pen = p
  }
  material(m, fn) {
    const k = this.mat
    this.mat = typeof m === 'string' ? MAT[m] : m
    fn(this)
    this.mat = k
  }
  tone(t, fn) {
    const k = this.toneAdd
    this.toneAdd += t
    fn(this)
    this.toneAdd = k
  } // darker (+) or lighter (-) for everything inside, about -0.5..0.5
  col(c) {
    if (typeof c === 'string') {
      const v = this.pal[c]
      if (v === undefined) throw new Error('no colour called ' + c)
      return v
    }
    return c ?? 0xffffff
  }
  // ---- paper
  _track(p) {
    const o = this.obj
    if (!o) return
    const dx = p[0] - o.x,
      dz = p[2] - o.z,
      u = dx * o.cos - dz * o.sin,
      v = dx * o.sin + dz * o.cos
    if (u < o.u0) o.u0 = u
    if (u > o.u1) o.u1 = u
    if (v < o.v0) o.v0 = v
    if (v > o.v1) o.v1 = v
    if (p[1] < o.y0) o.y0 = p[1]
    if (p[1] > o.y1) o.y1 = p[1]
    o.n++
  }
  /** Raw piece: world points (already transformed), triangle indices, normals (one each or per point). */
  piece(pts, tri, nrm, color, tone = 0) {
    const o = this.obj,
      ch = o ? o.chunk : this.isFar ? this.sink.farChunk : this.sink.chunkAt(pts[0][0], pts[0][2])
    let cx = 0,
      cy = 0,
      cz = 0
    for (const p of pts) {
      cx += p[0]
      cy += p[1]
      cz += p[2]
      this._track(p)
    }
    cx /= pts.length
    cy /= pts.length
    cz /= pts.length
    const c = this.col(color),
      t = clamp(0.5 + (tone + this.toneAdd) * 0.5),
      s = (this.seed = (this.seed * 48271) % 65521)
    this.sink.piece(ch, o, pts, tri, nrm, c, t, [cx, cy, cz], s, this.mat + (this.isFar ? 32 : 0), this.boneId)
  }
  /** A flat (or gently bent) four-sided face a b c d, counter-clockwise from outside. Broken into irregular shards about `shard` metres across. */
  quad(a, b, c, d, color, { shard = this.shard, tone = 0, both = false, raw = false } = {}) {
    const lu = Math.max(len(sub(b, a)), len(sub(c, d))),
      lv = Math.max(len(sub(d, a)), len(sub(c, b))),
      nu = clamp(Math.round(lu / shard), 1, 24),
      nv = clamp(Math.round(lv / shard), 1, 24),
      sd = (this.r() * 1e6) | 0,
      P = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        let u = i / nu,
          v = j / nv
        if (i > 0 && i < nu) u += ((hash2(sd + i, j * 7) - 0.5) * 0.55) / nu
        if (j > 0 && j < nv) v += ((hash2(sd + i * 5, j + 99) - 0.5) * 0.55) / nv
        const p = mix(mix(a, b, u), mix(d, c, u), v)
        P.push(raw ? p : this.xf(p))
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * (nu + 1) + i,
          q = [P[k], P[k + 1], P[k + nu + 2], P[k + nu + 1]],
          n = norm(cross(sub(q[2], q[0]), sub(q[3], q[1])))
        this.piece(q, [0, 1, 2, 0, 2, 3], n, color, tone)
        if (both) this.piece([q[3], q[2], q[1], q[0]], [0, 1, 2, 0, 2, 3], [-n[0], -n[1], -n[2]], color, tone + 0.25)
      }
  }
  /** Any flat polygon, counter-clockwise from outside. */
  face(pts, color, { shard = this.shard, tone = 0, both = false } = {}) {
    if (pts.length === 4) return this.quad(pts[0], pts[1], pts[2], pts[3], color, { shard, tone, both })
    let n = [0, 0, 0]
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length]
      n[0] += (a[1] - b[1]) * (a[2] + b[2])
      n[1] += (a[2] - b[2]) * (a[0] + b[0])
      n[2] += (a[0] - b[0]) * (a[1] + b[1])
    }
    n = norm(n)
    const e = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      ux = norm(cross(e, n)),
      uy = cross(n, ux),
      P = pts.map((p) => [p[0] * ux[0] + p[1] * ux[1] + p[2] * ux[2], p[0] * uy[0] + p[1] * uy[1] + p[2] * uy[2]]),
      I = earcut(P)
    const go = (a, b, c, depth) => {
      const la = len(sub(b, a)),
        lb = len(sub(c, b)),
        lc = len(sub(a, c)),
        m = Math.max(la, lb, lc)
      if (m > shard * 1.9 && depth < 6) {
        if (m === la) {
          const h = mix(a, b, 0.5)
          go(a, h, c, depth + 1)
          go(h, b, c, depth + 1)
        } else if (m === lb) {
          const h = mix(b, c, 0.5)
          go(a, b, h, depth + 1)
          go(a, h, c, depth + 1)
        } else {
          const h = mix(c, a, 0.5)
          go(a, b, h, depth + 1)
          go(h, b, c, depth + 1)
        }
        return
      }
      const q = [this.xf(a), this.xf(b), this.xf(c)],
        nn = norm(cross(sub(q[1], q[0]), sub(q[2], q[0])))
      this.piece(q, [0, 1, 2], nn, color, tone)
      if (both) this.piece([q[2], q[1], q[0]], [0, 1, 2], [-nn[0], -nn[1], -nn[2]], color, tone + 0.25)
    }
    for (let i = 0; i < I.length; i += 3) go(pts[I[i]], pts[I[i + 1]], pts[I[i + 2]], 0)
  }
  // ---- solids
  /** Box standing on y, centred on x z. o: top (colour), skip: any of 'x+ x- y+ y- z+ z-', lines: false for no edges, shard, tone */
  box(x, y, z, sx, sy, sz, color, o = {}) {
    const x0 = x - sx / 2,
      x1 = x + sx / 2,
      z0 = z - sz / 2,
      z1 = z + sz / 2,
      y1 = y + sy,
      sk = o.skip || 'y-',
      f = { shard: o.shard ?? this.shard, tone: o.tone || 0, both: o.both },
      top = o.top ?? color
    const A = [x0, y, z1],
      B = [x1, y, z1],
      C = [x1, y1, z1],
      D = [x0, y1, z1],
      E = [x1, y, z0],
      F = [x0, y, z0],
      Gg = [x0, y1, z0],
      H = [x1, y1, z0]
    if (!sk.includes('z+')) this.quad(A, B, C, D, color, f)
    if (!sk.includes('z-')) this.quad(E, F, Gg, H, color, f)
    if (!sk.includes('x+')) this.quad(B, E, H, C, color, f)
    if (!sk.includes('x-')) this.quad(F, A, D, Gg, color, f)
    if (!sk.includes('y+')) this.quad(D, C, H, Gg, top, f)
    if (!sk.includes('y-')) this.quad(F, E, B, A, color, f)
    if (o.lines === false) return
    const L = [
      [A, D],
      [B, C],
      [D, C],
      [C, H],
      [D, Gg],
      [E, H],
      [F, Gg],
      [H, Gg]
    ]
    if (sk.includes('y-') === false || o.base) L.push([A, B], [B, E], [E, F], [F, A])
    for (const [p, q] of L) this.line(p, q, o.pen)
  }
  /** Straight-sided block over a footprint [[x,z],...] (any simple polygon). smooth = round tower: no vertical lines. */
  prism(poly, y0, y1, color, o = {}) {
    let a = 0
    const n = poly.length
    for (let i = 0; i < n; i++) {
      const p = poly[i],
        q = poly[(i + 1) % n]
      a += p[0] * q[1] - q[0] * p[1]
    }
    const P = a > 0 ? [...poly].reverse() : poly
    for (let i = 0; i < n; i++) {
      const p = P[i],
        q = P[(i + 1) % n]
      this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], color, o)
      if (o.lines !== false) {
        if (!o.smooth) this.line([p[0], y0, p[1]], [p[0], y1, p[1]], o.pen)
        this.line([p[0], y1, p[1]], [q[0], y1, q[1]], o.smooth ? { over: 0, ...o.pen } : o.pen)
        if (o.base) this.line([p[0], y0, p[1]], [q[0], y0, q[1]], o.pen)
      }
    }
    if (o.cap !== false)
      this.face(
        P.map((p) => [p[0], y1, p[1]]),
        o.top ?? color,
        o
      )
    if (o.bottom)
      this.face(
        [...P].reverse().map((p) => [p[0], y0, p[1]]),
        color,
        o
      )
  }
  /** A profile in the XY plane [[x,y],...] pulled along Z from z0 to z1: gables, arches, steps, rails. smooth = no lines along Z. */
  extrude(profile, z0, z1, color, o = {}) {
    let a = 0
    const n = profile.length
    for (let i = 0; i < n; i++) {
      const p = profile[i],
        q = profile[(i + 1) % n]
      a += p[0] * q[1] - q[0] * p[1]
    }
    const P = a < 0 ? [...profile].reverse() : profile
    for (let i = 0; i < n; i++) {
      const p = P[i],
        q = P[(i + 1) % n]
      if (o.open && i === n - 1) break
      this.quad([p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], o.sides?.[i] ?? color, o)
      if (o.lines !== false && !o.smooth) this.line([p[0], p[1], z0], [p[0], p[1], z1], o.pen)
    }
    if (o.caps !== false) {
      this.face(
        P.map((p) => [p[0], p[1], z1]),
        o.cap ?? color,
        o
      )
      this.face(
        [...P].reverse().map((p) => [p[0], p[1], z0]),
        o.cap ?? color,
        o
      )
    }
    if (o.lines !== false)
      for (let i = 0; i < n; i++) {
        const p = P[i],
          q = P[(i + 1) % n],
          ov = o.smooth ? { over: 0, ...o.pen } : o.pen
        this.line([p[0], p[1], z1], [q[0], q[1], z1], ov)
        this.line([p[0], p[1], z0], [q[0], q[1], z0], ov)
      }
  }
  /** Turned on a lathe: profile [[r, y],...] from bottom to top. rings: indexes of the profile that get a drawn circle. */
  lathe(profile, color, { x = 0, z = 0, seg = 10, rings = null, lines = true, tone = 0, a0 = 0, a1 = TAU, sides = 0, pen } = {}) {
    const m = profile.length,
      full = a1 - a0 > TAU - 1e-3,
      P = [],
      N = []
    for (let i = 0; i < m; i++) {
      const p = profile[i],
        q = profile[Math.min(m - 1, i + 1)],
        o = profile[Math.max(0, i - 1)]
      let nr = q[1] - o[1],
        ny = o[0] - q[0]
      const l = Math.hypot(nr, ny) || 1
      nr /= l
      ny /= l
      for (let j = 0; j <= seg; j++) {
        const a = a0 + ((a1 - a0) * j) / seg,
          s = Math.sin(a),
          c = Math.cos(a),
          w = this.xf([x + p[0] * s, p[1], z + p[0] * c])
        P.push(w)
        const w2 = this.xf([x + (p[0] + nr * 0.01) * s, p[1] + ny * 0.01, z + (p[0] + nr * 0.01) * c])
        N.push(norm(sub(w2, w)))
      }
    }
    for (let i = 0; i < m - 1; i++)
      for (let j = 0; j < seg; j++) {
        const k = i * (seg + 1) + j,
          ids = [k, k + 1, k + seg + 2, k + seg + 1]
        if (profile[i][0] < 1e-3) this.piece([P[ids[0]], P[ids[2]], P[ids[3]]], [0, 1, 2], [N[ids[2]], N[ids[2]], N[ids[3]]], color, tone)
        else if (profile[i + 1][0] < 1e-3)
          this.piece([P[ids[0]], P[ids[1]], P[ids[2]]], [0, 1, 2], [N[ids[0]], N[ids[1]], N[ids[1]]], color, tone)
        else
          this.piece(
            ids.map((q) => P[q]),
            [0, 1, 2, 0, 2, 3],
            ids.map((q) => N[q]),
            color,
            tone
          )
      }
    if (!lines) return
    const R = rings || [...Array(m).keys()].filter((i) => i > 0 && profile[i][0] > 0.02)
    for (const i of R)
      this.circle([x, profile[i][1], z], profile[i][0] * 1.004, { a0: a0 * 1, a1, seg: Math.max(8, seg), closed: full, ...pen })
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + 0.4
      this.path(
        profile.map((p) => [x + p[0] * Math.sin(a), p[1], z + p[0] * Math.cos(a)]),
        pen
      )
    }
  }
  /** Round bar through points; r a number or one per point. Thinner than 3 cm: just a pen stroke. */
  tube(pts, r, color, { seg = 6, lines = 1, tone = 0, cap = true, pen } = {}) {
    const R = (i) => (Array.isArray(r) ? r[i] : r)
    if (R(0) < 0.03) return this.path(pts, { w: 1.2 + R(0) * 30, over: 0, ...pen })
    let up = Math.abs(norm(sub(pts[1], pts[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const ringP = [],
      ringN = [],
      n = pts.length
    for (let i = 0; i < n; i++) {
      const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])),
        b = norm(cross(t, up)),
        u = cross(b, t)
      up = u
      const rp = [],
        rn = []
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU,
          d = add([b[0] * Math.cos(a), b[1] * Math.cos(a), b[2] * Math.cos(a)], u, Math.sin(a)),
          p = this.xf(add(pts[i], d, R(i)))
        rp.push(p)
        rn.push(norm(sub(this.xf(add(pts[i], d, R(i) + 0.01)), p)))
      }
      ringP.push(rp)
      ringN.push(rn)
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++)
        this.piece(
          [ringP[i + 1][j], ringP[i + 1][j + 1], ringP[i][j + 1], ringP[i][j]],
          [0, 1, 2, 0, 2, 3],
          [ringN[i + 1][j], ringN[i + 1][j + 1], ringN[i][j + 1], ringN[i][j]],
          color,
          tone
        )
    if (cap)
      for (const [e, f] of [
        [0, 0],
        [n - 1, 1]
      ]) {
        const c = ringP[e].slice(0, seg)
        if (f) c.reverse()
        const nn = norm(cross(sub(c[1], c[0]), sub(c[2], c[0]))),
          I = []
        for (let k = 1; k < seg - 1; k++) I.push(0, k, k + 1)
        this.piece(c, I, nn, color, tone)
      }
    for (let k = 0; k < lines; k++) {
      const j = Math.floor((k / lines) * seg + 1) % seg
      this.path(
        ringP.map((q) => q[j]),
        { raw: true, over: 0, ...pen }
      )
    }
  }
  /** Any curved surface: f(u, v) -> [x,y,z] for u, v in 0..1. lu, lv: which u and v values get a drawn line. */
  sheet(f, nu, nv, color, { both = true, tone = 0, lu = [0, 1], lv = [0, 1], smooth = true, pen } = {}) {
    const P = [],
      N = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(this.xf(f(i / nu, j / nv)))
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const g = (a, b) => P[clamp(b, 0, nv) * (nu + 1) + clamp(a, 0, nu)]
        N.push(norm(cross(sub(g(i + 1, j), g(i - 1, j)), sub(g(i, j + 1), g(i, j - 1)))))
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * (nu + 1) + i,
          ids = [k, k + 1, k + nu + 2, k + nu + 1],
          q = ids.map((t) => P[t]),
          n = smooth ? ids.map((t) => N[t]) : norm(cross(sub(q[2], q[0]), sub(q[3], q[1])))
        this.piece(q, [0, 1, 2, 0, 2, 3], n, color, tone)
        if (both)
          this.piece(
            [q[3], q[2], q[1], q[0]],
            [0, 1, 2, 0, 2, 3],
            smooth ? [n[3], n[2], n[1], n[0]].map((t) => [-t[0], -t[1], -t[2]]) : [-n[0], -n[1], -n[2]],
            color,
            tone + 0.2
          )
      }
    for (const u of lu) {
      const pts = []
      for (let j = 0; j <= nv; j++) pts.push(f(u, j / nv))
      this.path(pts, pen)
    }
    for (const v of lv) {
      const pts = []
      for (let i = 0; i <= nu; i++) pts.push(f(i / nu, v))
      this.path(pts, pen)
    }
  }
  /** Lumpy round mass: foliage, rocks, heaps, clouds of fruit. leaves = number of little curls drawn over it. */
  blob(x, y, z, rx, ry, rz, color, { rough = 0.18, seg = 7, leaves = 0, curl = 0.35, tone = 0, freq = 1.3, pen, flat = false } = {}) {
    const rows = Math.max(3, Math.round(seg * 0.6)),
      sd = this.r() * 500,
      P = [],
      N = [],
      at = (a, b) => {
        const s = Math.sin(b),
          d = [s * Math.sin(a), Math.cos(b), s * Math.cos(a)],
          k = 1 + rough * (0.3 + 0.7 * s) * noise2(d[0] * freq + sd, d[1] * freq + d[2] * freq * 1.7 + sd)
        return [[x + d[0] * rx * k, y + Math.max(flat ? 0 : -9, d[1]) * ry * k, z + d[2] * rz * k], norm([d[0] / rx, d[1] / ry, d[2] / rz])]
      }
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= seg; i++) {
        const [p, n] = at(((i % seg) / seg) * TAU, (j / rows) * Math.PI)
        P.push(this.xf(p))
        const q = this.xf(add(p, n, 0.01))
        N.push(norm(sub(q, P[P.length - 1])))
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < seg; i++) {
        const k = j * (seg + 1) + i,
          ids = [k + seg + 1, k + seg + 2, k + 1, k]
        if (j === 0) this.piece([P[ids[0]], P[ids[1]], P[ids[2]]], [0, 1, 2], [N[ids[0]], N[ids[1]], N[ids[2]]], color, tone)
        else if (j === rows - 1) this.piece([P[ids[0]], P[ids[2]], P[ids[3]]], [0, 1, 2], [N[ids[0]], N[ids[2]], N[ids[3]]], color, tone)
        else
          this.piece(
            ids.map((t) => P[t]),
            [0, 1, 2, 0, 2, 3],
            ids.map((t) => N[t]),
            color,
            tone
          )
      }
    for (let i = 0; i < leaves; i++) {
      const a = this.r() * TAU,
        b = 0.25 + this.r() * 1.75,
        [p, n] = at(a, b),
        t = norm(cross(n, [0.2, 1, 0.1])),
        u = cross(n, t),
        s = curl * (0.6 + this.r() * 0.8),
        c0 = add(p, n, 0.04),
        pts = []
      const turns = 3 + Math.floor(this.r() * 3),
        dir = this.r.sign()
      for (let k = 0; k <= turns; k++) {
        const h = (k / turns - 0.5) * 2
        pts.push(add(add(add(c0, t, h * s), u, (k % 2 ? 0.5 : -0.35) * s * dir), n, 0.02))
      }
      this.path(pts, { rank: i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 3, over: 0, w: 1.1, ...pen })
    }
  }
  // ---- pen strokes
  /** One stroke a -> b. o overrides the pen; raw = points are already world points. */
  line(a, b, o) {
    const s = o ? { ...this.pen, ...o } : this.pen,
      A = o?.raw ? a : this.xf(a),
      B = o?.raw ? b : this.xf(b)
    if (this.bent && !o?.raw && len(sub(A, B)) > 2.2) {
      const n = clamp(Math.ceil(len(sub(A, B)) / 1.6), 2, 14),
        pts = []
      for (let i = 0; i <= n; i++) pts.push(this.xf(mix(a, b, i / n)))
      return this._chain(pts, s)
    }
    this._stroke(A, B, s, 0, 1)
    if (s.dbl && this.r() < s.dbl) this._again([A, B], s)
  }
  /** A stroke through many points (one continuous line: it only tapers at its two ends). */
  path(pts, o) {
    if (pts.length < 2) return
    const s = o ? { ...this.pen, ...o } : this.pen,
      P = o?.raw ? pts : pts.map((p) => this.xf(p))
    if (o?.closed) P.push(P[0])
    this._chain(P, s)
  }
  _chain(P, s) {
    const n = P.length - 1
    let L = 0
    const c = [0]
    for (let i = 1; i <= n; i++) {
      L += len(sub(P[i], P[i - 1]))
      c.push(L)
    }
    if (L < 1e-5) return
    const sd = this._seed()
    for (let i = 0; i < n; i++) if (c[i + 1] - c[i] > 1e-4) this._stroke(P[i], P[i + 1], s, c[i] / L, c[i + 1] / L, sd)
    if (s.dbl && this.r() < s.dbl) this._again(P, s)
  }
  _again(P, s) {
    const k = 0.02 + 0.05 * this.r(),
      j = () => (this.r() - 0.5) * 2 * k,
      q = { ...s, dbl: 0, w: s.w * 0.6, rank: Math.min(3, s.rank + 1), over: s.over * 1.7 }
    const o = [j(), j(), j()]
    const R = P.map((p) => add(p, o))
    if (R.length === 2) this._stroke(R[0], R[1], q, 0, 1)
    else {
      let n = R.length - 1
      for (let i = 0; i < n; i++) this._stroke(R[i], R[i + 1], q, i / n, (i + 1) / n)
    }
  }
  _seed() {
    return (this.seed = (this.seed * 48271) % 65521)
  }
  _stroke(A, B, s, t0, t1, seed = this._seed()) {
    const o = this.obj,
      ch = o ? o.chunk : this.isFar ? this.sink.farChunk : this.sink.chunkAt(A[0], A[2])
    this.sink.stroke(ch, o, A, B, this.isFar ? { ...s, far: 1 } : s, t0, t1, seed, this.boneId)
  }
  /** Circle round centre c, in the plane across `axis` ('y' lying flat, 'z' facing front, 'x' facing sideways). */
  circle(c, r, { axis = 'y', a0 = 0, a1 = TAU, seg = 12, closed = true, ry = r, ...o } = {}) {
    const pts = [],
      full = closed && a1 - a0 > TAU - 1e-3,
      st = full ? this.r() * TAU : a0
    for (let i = 0; i <= seg; i++) {
      const a = st + ((a1 - a0) * i) / seg,
        u = Math.sin(a) * r,
        v = Math.cos(a) * ry
      pts.push(axis === 'y' ? [c[0] + u, c[1], c[2] + v] : axis === 'z' ? [c[0] + u, c[1] + v, c[2]] : [c[0], c[1] + v, c[2] + u])
    }
    this.path(pts, { over: full ? r * 0.12 : this.pen.over, ...o })
  }
  /** Parallel shading strokes over a quad a b c d. angle 0 = along ab. gap in metres. */
  hatch(a, b, c, d, { angle = 0.8, gap = 0.18, jitter = 0.35, ...o } = {}) {
    const W = len(sub(b, a)),
      H = len(sub(d, a)),
      ca = Math.cos(angle),
      sa = Math.sin(angle),
      span = Math.abs(W * sa) + Math.abs(H * ca),
      n = Math.max(1, Math.floor(span / gap)),
      at = (u, v) => mix(mix(a, b, u / W), mix(d, c, u / W), v / H)
    for (let i = 0; i < n; i++) {
      const off = -Math.max(0, W * sa) + (i + 0.5 + (this.r() - 0.5) * jitter) * gap
      let t0 = -1e9,
        t1 = 1e9
      const px = -sa * off,
        py = ca * off
      for (const [p, q, lim] of [
        [px, ca, W],
        [py, sa, H]
      ]) {
        if (Math.abs(q) < 1e-6) {
          if (p < 0 || p > lim) t1 = -1e9
          continue
        }
        let x0 = -p / q,
          x1 = (lim - p) / q
        if (x0 > x1) [x0, x1] = [x1, x0]
        t0 = Math.max(t0, x0)
        t1 = Math.min(t1, x1)
      }
      if (t1 - t0 < gap * 0.5) continue
      const cut = (t1 - t0) * 0.12 * jitter
      t0 += this.r() * cut
      t1 -= this.r() * cut
      this.line(at(px + ca * t0, py + sa * t0), at(px + ca * t1, py + sa * t1), { rank: 3, w: 0.9, over: 0, ...o })
    }
  }
  /** One long zigzag that fills a quad a b c d loosely: grass, shade, bushes, water. */
  scribble(a, b, c, d, { turns = 7, jitter = 0.3, ...o } = {}) {
    const pts = []
    for (let i = 0; i <= turns; i++) {
      const u = clamp((i + (this.r() - 0.5) * jitter) / turns),
        v = i % 2 ? 1 - this.r() * jitter * 0.6 : this.r() * jitter * 0.6
      pts.push(mix(mix(a, b, u), mix(d, c, u), v))
    }
    this.path(pts, { rank: 2, w: 1, over: 0, ...o })
  }
  /** Hand lettering in the XY plane, reading from +Z. x y is the middle of the baseline (its left end with align: 'l', its right end with 'r'). size = height of a capital. */
  text(str, x, y, z, size, { align = 'c', slant = 0.06, track = 0.9, ...o } = {}) {
    const { strokes, width } = layout(str, { track, slant }),
      x0 = x - (align === 'c' ? width / 2 : align === 'r' ? width : 0) * size
    for (const s of strokes) {
      const pts = s.map(([a, b]) => [x0 + a * size, y + b * size, z])
      if (pts.length === 2) this.line(pts[0], pts[1], { rank: 2, over: size * 0.04, wob: 0.6, w: 1.5, ...o })
      else this.path(pts, { rank: 2, over: 0, wob: 0.5, w: 1.5, ...o })
    }
    return width * size
  }
}
