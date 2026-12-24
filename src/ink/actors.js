import * as THREE from 'three'
import { Sketch } from '../kit/sketch.js'
import { rng } from '../core/math.js'
import { person, PIVOT } from '../people/figures.js'
import { hand, PUPPET, rewritten, RIVAL, share, table } from './cast.js'

/** Runs a draw function through the kit and keeps the result as one small model: paper pieces and pen strokes in its own space, each knowing its bone. */
export function capture(draw, pal = {}, seed = 3) {
  const F = { p: [], n: [], c: [], k: [], b: [], i: [] },
    L = [],
    chunk = {},
    sink = {
      chunkAt: () => chunk,
      addObject: () => 1,
      closeObject() {},
      piece(ch, o, pts, tri, nrm, c, tone, ctr, sd, mat, bone) {
        const b = F.p.length / 3,
          one = typeof nrm[0] === 'number'
        pts.forEach((p, i) => {
          const n = one ? nrm : nrm[i]
          F.p.push(...p)
          F.n.push(n[0] * 127, n[1] * 127, n[2] * 127, mat)
          F.c.push(c >> 16, (c >> 8) & 255, c & 255, tone * 255)
          F.k.push(ctr[0] - p[0], ctr[1] - p[1], ctr[2] - p[2])
          F.b.push(bone, sd % 251)
        })
        for (const t of tri) F.i.push(b + t)
      },
      stroke(ch, o, A, B, s, t0, t1, sd, bone) {
        L.push([A, B, s, t0, t1, sd, bone])
      }
    }
  const g = new Sketch({ sink, rnd: rng(seed), pal })
  draw(g)
  return { F, L }
}

// ---- puppets
const BONES = 11,
  /** So much room does one puppet take in the table: who and where it is, and its bones, three rows each. */
  EACH = 3 + BONES * 3,
  /** Instead of the number of a bone: all of them. */
  ALL = BONES,
  FEET = [0, 0, 0]
/**
 * The bones of one puppet, and the hand that moves them. A bone is three rows of a matrix that say where its points are now. Turn it, push it, stretch it, in the order in which these things happen; ALL moves the whole puppet, after everything its bones have done by themselves.
 * This used to happen on the graphics card, for every corner of every piece anew, and every kind of puppet needed shaders of its own.
 */
export class Bones {
  ALL = ALL
  m = new Float64Array((BONES + 1) * 12)
  /** As drawn. */
  still() {
    const m = this.m.fill(0)
    for (let i = 0; i < m.length; i += 12) m[i] = m[i + 5] = m[i + 10] = 1
  }
  /** Rows i and j (0 x, 1 y, 2 z) of bone b turn into each other about the point o, by a radians. */
  _turn(b, i, j, o, a) {
    if (!a) return
    const m = this.m,
      p = b * 12 + i * 4,
      q = b * 12 + j * 4,
      c = Math.cos(a),
      s = Math.sin(a)
    m[p + 3] -= o[i]
    m[q + 3] -= o[j]
    for (let k = 0; k < 4; k++) {
      const u = m[p + k],
        v = m[q + k]
      m[p + k] = u * c - v * s
      m[q + k] = u * s + v * c
    }
    m[p + 3] += o[i]
    m[q + 3] += o[j]
  }
  /** Bone b turns about an axis through the point o. */
  x(b, o, a) {
    this._turn(b, 1, 2, o, a)
  }
  y(b, o, a) {
    this._turn(b, 2, 0, o, a)
  }
  z(b, o, a) {
    this._turn(b, 0, 1, o, a)
  }
  push(b, x, y, z) {
    const m = this.m
    b *= 12
    m[b + 3] += x
    m[b + 7] += y
    m[b + 11] += z
  }
  /** Seen from its feet. */
  stretch(b, x, y, z) {
    const m = this.m
    b *= 12
    for (let k = 0; k < 4; k++) {
      m[b + k] *= x
      m[b + 4 + k] *= y
      m[b + 8 + k] *= z
    }
  }
  /** The whole puppet turns about any axis (x y z, one long) through a point h above its feet: head over heels. */
  tumble(x, y, z, h, a) {
    const m = this.m,
      o = ALL * 12,
      c = Math.cos(a),
      s = Math.sin(a),
      t = 1 - c
    m[o + 7] -= h
    for (let k = 0; k < 4; k++) {
      const u = m[o + k],
        v = m[o + 4 + k],
        w = m[o + 8 + k],
        d = (x * u + y * v + z * w) * t
      m[o + k] = u * c + (y * w - z * v) * s + x * d
      m[o + 4 + k] = v * c + (z * u - x * w) * s + y * d
      m[o + 8 + k] = w * c + (x * v - y * u) * s + z * d
    }
    m[o + 7] += h
  }
  /** Every bone, with what the whole puppet does, into the table T from place at on. */
  write(T, at) {
    const m = this.m,
      R = ALL * 12
    for (let b = 0; b < BONES; b++) {
      const B = b * 12
      for (let r = 0; r < 12; r += 4) {
        const x = m[R + r],
          y = m[R + r + 1],
          z = m[R + r + 2]
        T[at++] = x * m[B] + y * m[B + 4] + z * m[B + 8]
        T[at++] = x * m[B + 1] + y * m[B + 5] + z * m[B + 9]
        T[at++] = x * m[B + 2] + y * m[B + 6] + z * m[B + 10]
        T[at++] = x * m[B + 3] + y * m[B + 7] + z * m[B + 11] + m[R + r + 3]
      }
    }
  }
}
const bones = new Bones(),
  DIVE = 6,
  THROWN = 7,
  fract = (v) => v - Math.floor(v)

/**
 * Many copies of small drawn models (people, birds, props, rivals). Each copy is a few numbers (set); before every picture they say how its bones lie (act), and the graphics card does the rest (cast.js).
 *   pose(bones, who, t): moves the bones (Bones) of one copy at the time t. who: { st: state, age: seconds since it began, ph: phase, vx, vy, vz: push, seed }
 *   rival: { paper: GLSL, lead: the coloured pencil that draws it, or 0, uniforms }: it is a car
 *   flat: how much colour it has from the start
 */
export class Actors {
  constructor(page, models, { pose = person, rival = null, flat = 0 } = {}) {
    this.page = page
    this.pose = pose
    this.rub = rival && [0, 1] // how far an eraser has come from its nose, and what has been drawn again from its tail (src/race/tools/eraser.js)
    this.sets = []
    const P = page,
      all = models.reduce((n, m) => n + m.count, 0),
      medium = P.theme.medium,
      who = rival ? RIVAL : PUPPET,
      U = (this.u = {
        ...P.u,
        ...hand(who, medium),
        ...(this.table = table(all, EACH)),
        uRole: { value: who },
        uOwn: { value: new THREE.Vector3(flat, 0, 1) },
        uPencil: { value: (rival?.lead ?? 0) * 8 },
        ...rival?.uniforms
      }),
      mk = (base, state) =>
        new THREE.RawShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: base.vertexShader,
          fragmentShader: base.fragmentShader,
          uniforms: U,
          defines: base === rival?.paper ? base.defines : P.defines,
          ...state
        })
    this.mf = mk(rival?.paper ?? P.matFill, { blending: THREE.NoBlending, side: rival ? THREE.FrontSide : THREE.DoubleSide })
    this.ml = mk(P.matLine, {
      ...(rival?.lead ? laid(P.matTint) : P.pen), // a rival may be drawn with a coloured pencil, like the signs in the street
      side: THREE.DoubleSide
    })
    let first = 0
    for (const { model, count } of models) {
      const f = new THREE.Mesh(paper(model.F, first), this.mf),
        l = new THREE.Mesh(strokes(model.L, first), this.ml),
        now = new Float64Array(count * 12)
      f.geometry.instanceCount = l.geometry.instanceCount = count
      f.frustumCulled = l.frustumCulled = false
      f.renderOrder = 1.5
      l.renderOrder = 10.5
      f.userData.rival = l.userData.rival = rival && now // where it is, for the lacquer of the one who drives beside it (src/car/mirror.js)
      P.scene.add(f, l)
      this.sets.push({ f, l, count, n: count, first, now, tris: model.F.i.length / 3, lines: model.L.length })
      first += count
    }
    P.actors.add(this)
  }
  /** Set copy i of model m. a: x y z yaw, b: state when phase size, c: push x y z seed */
  set(m, i, a, b, c) {
    const { now } = this.sets[m]
    if (a) now.set(a, i * 12)
    if (b) now.set(b, i * 12 + 4)
    if (c) now.set(c, i * 12 + 8)
  }
  /** How many copies of model m to draw. */
  count(m, n) {
    const s = this.sets[m]
    s.n = s.f.geometry.instanceCount = s.l.geometry.instanceCount = n
    s.f.visible = s.l.visible = n > 0
  }
  /** Before every picture: the bones of all of them, as they are at the time t. */
  act(t) {
    const T = this.table.uBones.value.image.data
    for (const { now, n, first } of this.sets) {
      for (let i = 0; i < n; i++) {
        const o = i * 12,
          q = this._who(now, o, t),
          x = now[o],
          y = now[o + 1],
          z = now[o + 2],
          at = (first + i) * EACH * 4
        bones.still()
        this.pose(bones, q, t)
        bones.stretch(ALL, q.size, q.size, q.size)
        bones.y(ALL, FEET, now[o + 3])
        const apart = q.st === THROWN ? this._throw(q) : -9,
          k = q.st === DIVE ? (1 - Math.exp(-q.age * 3.2)) / 3.2 : 0
        bones.push(ALL, x + q.vx * k, y, z + q.vz * k)
        T[at] = x
        T[at + 1] = y
        T[at + 2] = z
        T[at + 4] = this.rub ? this.rub[0] : apart
        T[at + 5] = this.rub ? this.rub[1] : q.vx
        T[at + 6] = q.vz
        T[at + 11] = q.seed
        bones.write(T, at + 12)
      }
      if (n) rewritten(this.table, first, first + n)
    }
  }
  _who(now, o, t) {
    const q = _q
    q.st = now[o + 4]
    q.age = t - now[o + 5]
    q.ph = now[o + 6]
    q.size = now[o + 7]
    q.vx = now[o + 8]
    q.vy = now[o + 9]
    q.vz = now[o + 10]
    q.seed = now[o + 11]
    return q
  }
  /** Up, over, and at the top of the arc (or on landing) it comes apart into its own lines. Returns how long ago that was. */
  _throw({ age, vx, vy, vz, size, seed }) {
    const T = 0.55 + 0.35 * fract(seed * 7.13),
      t = Math.min(age, T),
      x = vz + 0.01,
      z = 0.01 - vx,
      l = Math.hypot(x, 0.31, z)
    bones.tumble(x / l, 0.31 / l, z / l, 0.95 * size, t * (7 + 5 * fract(seed * 3.7)))
    bones.push(ALL, vx * t, vy * t - 9 * t * t, vz * t)
    return Math.max(age - T, -1)
  }
  dispose() {
    this.page.actors.delete(this)
    for (const s of this.sets) {
      this.page.scene.remove(s.f, s.l)
      s.f.geometry.dispose()
      s.l.geometry.dispose()
    }
    this.mf.dispose()
    this.ml.dispose()
    this.table.uBones.value.dispose()
  }
}
const _q = { st: 0, age: 0, ph: 0, size: 1, vx: 0, vy: 0, vz: 0, seed: 0 }
/** How a material lays its strokes on what is there already. */
const laid = ({ transparent, depthWrite, blending, blendEquation, blendSrc, blendDst, blendSrcAlpha, blendDstAlpha }) => ({
  transparent,
  depthWrite,
  blending,
  blendEquation,
  blendSrc,
  blendDst,
  blendSrcAlpha,
  blendDstAlpha
})
/** The paper of a model, with the names and in the measures of the town's (FILL_VS in cast.js). first: the number of its first copy in the table. */
function paper(F, first) {
  const n = F.p.length / 3,
    ctr = new Float32Array(n * 4),
    id = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) ctr[i * 4 + k] = F.k[i * 3 + k] / 163.835
    ctr[i * 4 + 3] = F.b[i * 2] / 32767
    id[i * 2] = first / 65535
    id[i * 2 + 1] = F.b[i * 2 + 1] / 65535
  }
  return new THREE.InstancedBufferGeometry()
    .setAttribute('position', share(new Float32Array(F.p), 3))
    .setAttribute('aN', share(new Int8Array(F.n), 4))
    .setAttribute('aC', share(new Uint8Array(F.c), 4))
    .setAttribute('qCtr', share(ctr, 4))
    .setAttribute('qId', share(id, 2))
    .setIndex(F.i)
}
/** Its strokes: here every one is a shape of its own, because the copies are the puppets. */
function strokes(L, first) {
  const S = 2,
    V = (S + 1) * 2,
    n = L.length * V,
    q = new Float32Array(n * 2),
    a = new Float32Array(n * 3),
    b = new Float32Array(n * 3),
    s = new Float32Array(n * 4),
    x = new Float32Array(n * 4),
    id = new Float32Array(n * 2),
    ix = []
  L.forEach(([p0, p1, pen, t0, t1, seed, bone], i) => {
    for (let j = 0; j < V; j++) {
      const v = i * V + j
      q.set([(j >> 1) / S, j & 1 ? 1 : -1], v * 2)
      a.set(p0, v * 3)
      b.set(p1, v * 3)
      s.set([(pen.w * 40) / 255, 0, t0, t1], v * 4)
      x.set([0, (pen.wob * 100) / 255, pen.rank / 255, bone / 255], v * 4)
      id[v * 2] = first / 65535
      id[v * 2 + 1] = (seed % 251) / 65535
      if (j < S * 2 && !(j & 1)) ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
    }
  })
  return new THREE.InstancedBufferGeometry()
    .setAttribute('aQ', share(q, 2))
    .setAttribute('aA', share(a, 3))
    .setAttribute('aB', share(b, 3))
    .setAttribute('qS', share(s, 4))
    .setAttribute('qX', share(x, 4))
    .setAttribute('qId', share(id, 2))
    .setIndex(ix)
}
