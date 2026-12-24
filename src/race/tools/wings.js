import * as THREE from 'three'
import { clamp, lerp, smooth } from '../../core/math.js'
import { HATCH, HEAD } from '../../ink/glsl.js'
import { INK_LINES_FS, INK_LINES_VS } from '../../ink/glsl3.js'
import { layout } from '../../kit/letters.js'
import { HCELL } from '../../kit/world.js'
import { Loose } from './paper.js'

/**
 * The car becomes a paper plane, and a car again.
 *
 * A sheet of paper rises through the car, and whatever it passes is no longer a car but a picture of one, printed on the sheet. Then the sheet is folded the way everybody folds it: both corners to the middle, both sides to the middle once more, in half, and the wings down.
 * It is real folding: every point keeps its place on the paper, and each fold turns what lies beyond a crease about that crease. So the picture of the car goes where it would go, and the white back of the paper shows where it would show.
 * How far along it is follows from the clock and the note alone (fold below); where it is from the car.
 */
const W = 1.72, // half the width and the length of the sheet, metres
  L = 4.9,
  K = 0.36, // depth of the keel
  D22 = Math.PI / 8,
  S2 = Math.sin(D22),
  C2 = Math.cos(D22),
  Q1 = Math.SQRT1_2
/** Places on the right half of the sheet [across, along], along from the tail: nose, tail, corner, where the creases meet the edges, where the wing crease crosses them. */
const N = [0, L],
  T = [0, 0],
  R = [W, 0],
  P = [W, L],
  A1 = [W, L - W],
  A2 = [W, L - (W * C2) / S2],
  K1 = [K, 0],
  K2 = [K, L - (K * C2) / S2],
  Q = [W, lerp(A2[1], A1[1], (W - K) / W)],
  S = [W, L - (W * S2) / C2] // the second fold goes through the corner that the first one has laid down, and creases it as well: here
/** The pieces between the creases: four corners, how many folds lie over them (1: the flap of the second fold, 2: the corner of the first), and into how many parts they can bend. A flap and the wing it lies on have the same parts along the crease between them, or one would come through the other. */
const PIECES = [
  [K2, K1, R, A2, 0, 8, 5],
  [N, T, K1, K2, 0, 1, 4],
  [K2, Q, A1, N, 1, 3, 4],
  [K2, K2, A2, Q, 1, 8, 8],
  [N, N, A1, S, 2, 4, 5],
  [N, N, S, P, 2, 4, 5]
]
/** What gets a pen line: from, to, folds, weight, and for a crease which fold makes it. Until then it is dashed, as in every book about folding. */
const EDGES = [
  [N, T, 0, 1.7, 'half'],
  [T, K1, 0, 2],
  [K1, R, 0, 2.3],
  [R, A2, 0, 2.3],
  [K2, K1, 0, 1.6, 'wings'],
  [N, A2, 0, 2.3, 'two'],
  [A2, Q, 1, 1.8],
  [Q, A1, 1, 1.8],
  [K2, Q, 1, 1.1, 'wings'],
  [N, A1, 1, 1.5, 'one'],
  [A1, S, 2, 2],
  [S, P, 2, 2],
  [P, N, 2, 2],
  [N, S, 2, 1.1, 'two']
]
/** Seconds, from the button: the sheet goes up, corners in, sides in, in half, wings down. The right hand is a little behind the left one. */
const STEPS = { rise: [0, 0.24], one: [0.2, 0.36], two: [0.34, 0.52], half: [0.52, 0.68], wings: [0.64, 0.82] },
  BEHIND = 0.045,
  ALL = 0.86,
  OPEN = 0.48 // seconds to unfold again
/** Where in the folding is the plane of note n at time t? Seconds along STEPS, or null when it is a car. */
export function fold(n, t) {
  if (t < n.t) return null
  if (n.open && t >= n.open) {
    const k = clamp((t - n.open) / OPEN)
    return k >= 1 ? null : ALL * (1 - k)
  }
  return Math.min(ALL, t - n.t)
}

/** The paper: a point of the sheet to where it is, in the frame of the car. a: seconds along STEPS, air: { t, bend, twist } what the wind does to the wings. */
export class Paper {
  constructor() {
    this.o = [0, 0, 0]
    this.set(0, { t: 0, bend: 0, twist: 0 })
  }
  /** big: 1 is a sheet for a car of 4.85 metres; top: how high it has to rise to be over the roof. */
  set(a, air, big = 1, top = 1.3) {
    const step = ([from, to], late = 0) => smooth(from + late, to + late, a),
      // paper does not lie flat at once: it comes up again a little, twice, until the next fold holds it down
      press = ([from, to], late) => {
        const k = step([from, to], late),
          b = a - to - late
        return Math.PI * k - (b > 0 ? 0.3 * Math.exp(-b * 22) * Math.abs(Math.sin(b * 34)) : 0)
      }
    this.a = a
    this.air = air
    this.one = [press(STEPS.one, 0), press(STEPS.one, BEHIND)]
    this.two = [press(STEPS.two, 0), press(STEPS.two, BEHIND)]
    this.shut = a > STEPS.half[0] + 0.06 // the first corners lie between two others now, and nobody sees them any more
    const half = step(STEPS.half),
      down = step(STEPS.wings)
    this.half = half
    this.down = down
    this.keel = half * 1.42
    this.wing = lerp(half * 1.42, 0.17, down)
    this.lag = 0.5 * Math.sin(half * Math.PI) - 0.42 * Math.sin(down * Math.PI) // the tips come after
    this.gape = 0.011 + 0.03 * Math.min(1, Math.sin(half * Math.PI) + Math.sin(down * Math.PI)) // and while the wings bend, the flaps lift off them a little
    this.up = lerp(-0.05, top, step(STEPS.rise)) - down * (top - 0.35) // of the sheet, over the road
    this.size = big * (1 + 0.24 * half) // a sheet is as big as the car, but wings may be bigger
    return this
  }
  /** Has the fold been made that makes this crease? */
  creased(name, side) {
    return this.a > (STEPS[name][0] + STEPS[name][1]) / 2 + (side < 0 ? BEHIND : 0)
  }
  /** side: 1 the left half, -1 the right one. folds: see PIECES. Returns [x, y, z] in this.o, to be read at once. */
  at(x, z, folds, side) {
    let y = 0,
      dz = z - L,
      dx = x
    const hand = side > 0 ? 0 : 1
    if (folds > 1 && this.shut) dx = dz = 0
    if (folds > 1) {
      // a flap is not a board: the farther from the crease, the later it comes
      const a = (dx - dz) * Q1,
        b = (dx + dz) * Q1,
        turn = this.one[hand] - Math.sin(this.one[hand]) * 0.62 * (b / W),
        c = b * Math.cos(turn)
      y = b * Math.sin(turn) + 0.007
      dx = (a + c) * Q1
      dz = (c - a) * Q1
    }
    const b = dx * C2 + dz * S2 // beyond the second crease?
    if (folds === 1 || (folds > 1 && b > 0)) {
      const a = dx * S2 - dz * C2,
        turn = this.two[hand] - Math.sin(this.two[hand]) * 0.55 * (Math.max(0, b) / W),
        c = Math.cos(turn),
        s = Math.sin(turn),
        q = b * c - y * s
      y = b * s + y * c + (this.gape * (folds > 1 ? 0.45 : 1) * Math.min(1, Math.max(0, b) * 12 + 0.15) * this.two[hand]) / Math.PI
      dx = a * S2 + q * C2
      dz = q * S2 - a * C2
    }
    // the bend along the middle, and the one where the wing begins
    const ck = Math.cos(this.keel),
      sk = Math.sin(this.keel),
      o = this.o
    let X, Y
    if (dx <= K) {
      X = dx * ck - y * sk
      Y = dx * sk + y * ck
    } else {
      const u = dx - K,
        k = u / (W - K),
        { t, bend, twist } = this.air,
        tail = clamp(-dz / L),
        a =
          this.wing -
          this.lag * k * k +
          this.down *
            (bend * k + (0.03 * Math.sin(t * 13 + side) + 0.022 * Math.sin(t * 31 + side * 2)) * k * tail - twist * side * tail * tail * k)
      X = K * ck + u * Math.cos(a) - y * Math.sin(a)
      Y = K * sk + u * Math.sin(a) + y * Math.cos(a)
    }
    o[0] = X * side * this.size
    o[1] = Y * this.size + this.up
    o[2] = (dz + L / 2) * this.size
    return o
  }
}

/** Points, four-sided cells and pen lines of the whole sheet: [across, along, folds, side]. */
export const net = (() => {
  const pts = [],
    cells = [],
    lines = []
  for (const side of [1, -1]) {
    for (const [a, b, c, d, folds, nu, nv] of PIECES) {
      const o = pts.length
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const u = i / nu,
            v = j / nv,
            q = [0, 1].map((k) => lerp(lerp(a[k], b[k], v), lerp(d[k], c[k], v), u))
          pts.push([...q, folds, side])
        }
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const k = o + j * (nu + 1) + i,
            q = [k, k + 1, k + nu + 2, k + nu + 1]
          cells.push({ q: side > 0 ? q : q.reverse(), folds })
        }
    }
    for (const [a, b, folds, w, made] of EDGES) {
      if (a === N && b === T && side < 0) continue
      const m = made ? 2 * Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.6) + 1 : 6
      for (let i = 0; i < m; i++)
        lines.push({
          a: [lerp(a[0], b[0], i / m), lerp(a[1], b[1], i / m)],
          b: [lerp(a[0], b[0], (i + 1) / m), lerp(a[1], b[1], (i + 1) / m)],
          folds,
          side,
          w,
          made,
          gap: made && i % 2 === 1,
          t0: i / m,
          t1: (i + 1) / m
        })
    }
  }
  return { pts, cells, lines }
})()

/** What the wind does to the wings of whatever is drawn at v. */
const winds = (v, t) => ({
  t,
  bend: clamp(0.02 + (v.speed ?? 30) * 0.0012 + Math.abs(v.roll) * 0.06, 0, 0.12),
  twist: clamp(v.roll * 0.16, -0.12, 0.12)
})
/** The frame of car v. */
function stand(v, M) {
  M.makeRotationFromEuler(_e.set(v.pitch, v.yaw, v.roll, 'YXZ'))
  M.setPosition(v.x, v.y + (v.heave || 0), v.z)
  return M
}

/** The paper plane of somebody at a wheel: as finished as their car, drawn right after it. */
class Finished {
  constructor(desk, i) {
    this.d = desk
    this.i = i
    this.hero = desk.S.heroes?.[i] ?? desk.S.hero
    const n = net.pts.length,
      g = (this.g = new THREE.BufferGeometry()),
      ix = []
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    g.setAttribute('normal', this.nor)
    g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(net.pts.flatMap(([x, z, , s]) => [x * s, z])), 2))
    for (const { q } of net.cells) ix.push(q[0], q[1], q[2], q[0], q[2], q[3])
    g.setIndex(ix)
    this.print = new THREE.WebGLRenderTarget(512, Math.round((512 * L) / (2 * W)), {
      samples: 4,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true
    })
    this.u = { ...this.hero.u, uGhost: { value: 1 }, uPrint: { value: this.print.texture } }
    const raw = (o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, side: THREE.DoubleSide, ...o })
    this.mat = raw({ vertexShader: PLANE_VS, fragmentShader: PLANE_FS, defines: { MEDIUM: desk.page.theme.medium } })
    this.lineMat = raw({ vertexShader: INK_LINES_VS, fragmentShader: INK_LINES_FS, transparent: true, depthWrite: false })
    const m = net.lines.length,
      l = (this.lg = new THREE.BufferGeometry()),
      s = new Float32Array(m * 16),
      li = []
    this.la = new THREE.BufferAttribute(new Float32Array(m * 12), 3).setUsage(THREE.DynamicDrawUsage)
    this.lb = new THREE.BufferAttribute(new Float32Array(m * 12), 3).setUsage(THREE.DynamicDrawUsage)
    net.lines.forEach(({ w, t0, t1 }, i) => {
      for (let v = 0; v < 4; v++) s.set([v >> 1, v & 1 ? 1 : -1, w, v >> 1 ? t1 : t0], (i * 4 + v) * 4)
      const k = i * 4
      li.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    })
    l.setAttribute('aA', this.la)
    l.setAttribute('aB', this.lb)
    l.setAttribute('aS', new THREE.BufferAttribute(s, 4))
    l.setIndex(li)
    this.scene = new THREE.Scene()
    this.root = new THREE.Group()
    this.root.matrixAutoUpdate = false
    for (const [geo, mat, order] of [
      [g, this.mat, 0],
      [l, this.lineMat, 1]
    ]) {
      const o = new THREE.Mesh(geo, mat)
      o.frustumCulled = false
      o.renderOrder = order
      this.root.add(o)
    }
    this.scene.add(this.root)
    this.on = this.was = false
    this.printed = null
    this.big = 1
  }
  /** n: the note of the flight, a: how far along the folding is; null: it is a car. */
  frame(n, a, t, paper, shade, warm) {
    const H = this.hero,
      U = H.u
    this.on = !!n || warm
    if (!n && !this.was && !warm) return
    this.was = !!n
    if (this.on) {
      if (n ? n !== this.printed : !this.printed) this._print(n || {})
      const v = this.d.S.v[this.i]
      paper.set(a, winds(v, t), this.big, (H.size?.[2] ?? 1.2) + 0.1)
      this._write(paper)
      stand(v, this.root.matrix)
      this.root.updateMatrixWorld(true)
      if (n) shade.put(paper, this.root.matrixWorld, smooth(0.1, 0.3, a))
    }
    // the car: what the sheet has passed is on the sheet now
    const up = n ? smooth(...STEPS.rise, a) : 0
    U.uCut.value.z = n ? paper.up : -99
    H.root.visible = up < 1
    H.hullRoot.visible = up <= 0
    H.sh.visible = up < 0.6
  }
  _write(p) {
    const X = this.pos.array,
      Y = this.nor.array
    net.pts.forEach(([x, z, f, s], i) => X.set(p.at(x, z, f, s), i * 3))
    // which way it faces: every corner takes something from the cells around it, and there are none across a crease. So the paper is round where it bends and sharp where it is folded
    Y.fill(0)
    for (const { q } of net.cells) {
      const [A, B, C, D] = q
      for (let k = 0; k < 3; k++) {
        const u = (k + 1) % 3,
          v = (k + 2) % 3,
          n = (X[C * 3 + u] - X[A * 3 + u]) * (X[D * 3 + v] - X[B * 3 + v]) - (X[C * 3 + v] - X[A * 3 + v]) * (X[D * 3 + u] - X[B * 3 + u])
        for (const i of q) Y[i * 3 + k] += n
      }
    }
    net.lines.forEach(({ a, b, folds, side, gap, made }, i) => {
      const hide = (folds > 1 && p.shut) || (gap && !p.creased(made, side)),
        A = hide ? _far : [...p.at(a[0], a[1], folds, side)],
        B = hide ? _far : [...p.at(b[0], b[1], folds, side)]
      for (let k = 0; k < 4; k++) {
        this.la.array.set(A, (i * 4 + k) * 3)
        this.lb.array.set(B, (i * 4 + k) * 3)
      }
    })
    this.pos.needsUpdate = this.nor.needsUpdate = this.la.needsUpdate = this.lb.needsUpdate = true
  }
  /** The car from above, on paper: painted once for every flight, with whatever paint and drawing it wears now. */
  _print(n) {
    const H = this.hero,
      gl = this.d.S.gl,
      U = H.u,
      root = H.root
    this.printed = n
    if (!H.ready) return
    const keep = [
      root.position.clone(),
      root.rotation.clone(),
      U.uDepth.value,
      U.uShadow.value,
      U.uView.value.clone(),
      U.uGhost.value,
      root.visible,
      U.uCarInv.value.clone()
    ]
    this.big = Math.max(1, (H.size?.[0] ?? 0) / 4.85)
    this.cam ||= new THREE.OrthographicCamera(-W, W, L / 2, -L / 2, 0.1, 20)
    const c = this.cam
    c.zoom = 1 / this.big
    c.updateProjectionMatrix()
    c.up.set(0, 0, 1)
    c.position.set(0, 3.4, 0) // the pen lines of the car get thinner with distance (glsl3.js): this near they are as strong as they look from behind
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    root.visible = true
    root.updateMatrixWorld(true)
    this.blank ||= [255, 0].map((x) => {
      const d = new THREE.DataTexture(new Uint8Array([x, x, x, 255]), 1, 1)
      d.needsUpdate = true
      return d
    })
    U.uDepth.value = this.blank[0]
    U.uShadow.value = this.blank[1]
    U.uView.value.set(this.print.width, this.print.height)
    U.uGhost.value = 1
    U.uCut.value.set(99, 99, -99)
    U.uCarInv.value.identity() // or whatever is painted on the car would come to lie somewhere else
    gl.setRenderTarget(this.print)
    gl.setClearColor(0, 0)
    gl.clear(true, true, false)
    gl.render(H.scene, c)
    gl.setRenderTarget(null)
    root.position.copy(keep[0])
    root.rotation.copy(keep[1])
    U.uDepth.value = keep[2]
    U.uShadow.value = keep[3]
    U.uView.value.copy(keep[4])
    U.uGhost.value = keep[5]
    root.visible = keep[6]
    U.uCarInv.value.copy(keep[7])
    root.updateMatrixWorld(true)
  }
  render(gl, cam) {
    if (!this.on) return
    this.u.uView.value.copy(this.d.page.fu.uOut.value)
    gl.render(this.scene, cam)
  }
  dispose() {
    this.g.dispose()
    this.lg.dispose()
    this.mat.dispose()
    this.lineMat.dispose()
    this.print.dispose()
    this.blank?.forEach((x) => x.dispose())
  }
}

const DASH = 90,
  LINGER = 3.4 // seconds the dashed line stays in the air
export class PlaneDrawing {
  constructor(desk) {
    this.d = desk
    this.paper = new Paper()
    this.shade = new Shade(desk.page, desk.S.map.sunAt)
    this.own = Array.from({ length: desk.T.people }, (_, i) => new Finished(desk, i))
    // the pencils', the dashed lines, and the one on tracing paper
    this.loose = new Loose(desk.page, net.cells.length * 3, net.lines.length * 3 + DASH * 2 + 120, { order: 1.55 })
    this.trace = new Loose(desk.page, 1, net.lines.length, { tint: true })
  }
  frame(t, notes, real, warm) {
    const { S, T } = this.d,
      { loose, shade } = this,
      now = Array(S.cars.length).fill(null)
    loose.begin()
    shade.begin()
    for (const n of notes) {
      if (n.what !== 'use') continue
      this._dashes(n, t)
      const a = fold(n, t)
      if (a !== null) now[n.by] = [n, a]
    }
    for (let i = 0; i < now.length; i++) {
      const [n, a] = now[i] || [null, 0]
      if (T.person(i)) {
        this.own[i].frame(n, a, t, this.paper, shade, warm)
        if (n && (real > 0 || S.flip?.playing)) T.seat(i).audio?.loop?.('glide', smooth(0.3, 0.9, a) * clamp((S.v[i].speed ?? 30) / 42))
        continue
      }
      if (n) this._pencil(n, t, a)
      for (const s of S.rivals?.cars[i - T.people]?.sets || []) s.f.visible = s.l.visible = !n
    }
    if (warm && !loose.n) loose.blank()
    loose.end()
    shade.end()
  }
  /** A pencil's own: white paper, and as much graphite on it as its grade allows. */
  _pencil(n, t, a) {
    const { S, T } = this.d,
      v = S.v[n.by],
      p = this.paper.set(a, winds(v, t)),
      M = stand(v, _m),
      R = S.rivals?.list[n.by - T.people],
      dark = R?.dark ?? 1,
      L_ = this.loose,
      at = net.pts.map(([x, z, f, s]) =>
        _v
          .fromArray(p.at(x, z, f, s))
          .applyMatrix4(M)
          .toArray()
      )
    for (const { q, folds } of net.cells) {
      if (folds > 1 && p.shut) continue
      const [A, B, C, D] = q.map((k) => at[k])
      _a.set(C[0] - A[0], C[1] - A[1], C[2] - A[2])
      _b.set(D[0] - B[0], D[1] - B[1], D[2] - B[2])
      _a.cross(_b).normalize()
      L_.quad(
        A,
        B,
        C,
        D,
        [_a.x, _a.y, _a.z],
        folds ? 0xf1ece0 : 0xfffdf6,
        0.42 + 0.17 * dark + (folds ? 0.04 : 0),
        q.map((k) => [net.pts[k][0] * net.pts[k][3], 0, net.pts[k][1]])
      )
    }
    for (const { a, b, folds, side, w, t0, t1, gap, made } of net.lines) {
      if ((folds > 1 && p.shut) || (gap && !p.creased(made, side))) continue
      const A = _v
          .fromArray(p.at(a[0], a[1], folds, side))
          .applyMatrix4(M)
          .toArray(),
        B = _v
          .fromArray(p.at(b[0], b[1], folds, side))
          .applyMatrix4(M)
          .toArray()
      L_.line(A, B, w * (0.65 + 0.45 * dark), { over: 0.08, wob: 0.5 * dark, t0, t1, seed: 300 + Math.round(w * 10) })
    }
    // its grade, on the right wing, as one reads it from behind
    const { strokes, width } = layout(R?.id ?? ''),
      on = ([x, y]) =>
        _v
          .fromArray(p.at(K + 0.62 + (x - width / 2) * 0.62, 0.5 + y * 0.62, 0, -1))
          .applyMatrix4(M)
          .toArray()
    if (a > STEPS.half[0])
      for (const s of strokes)
        for (let i = 1; i < s.length; i++) {
          const A = on(s[i - 1]),
            B = on(s[i])
          A[1] += 0.02
          B[1] += 0.02
          L_.line(A, B, 2.6 * (0.6 + 0.4 * dark), { over: 0.02, wob: 0.3 })
        }
    this.shade.put(p, M, 1)
  }
  /** Your best lap flew here as well: its plane in blue pencil, lines only. */
  traced(p, t, air, alpha) {
    const L_ = this.trace,
      f = p && air?.find(([from, to]) => t >= from && t < to + OPEN)
    L_.begin()
    if (f) {
      const v = this.paper.set(fold({ t: f[0], open: f[1] }, t) ?? 0, winds(p, t)),
        M = stand(p, _m)
      for (const { a, b, folds, side, w, t0, t1 } of net.lines) {
        if (folds > 1 && v.shut) continue
        const A = _v
            .fromArray(v.at(a[0], a[1], folds, side))
            .applyMatrix4(M)
            .toArray(),
          B = _v
            .fromArray(v.at(b[0], b[1], folds, side))
            .applyMatrix4(M)
            .toArray()
        L_.line(A, B, w * (0.4 + 1.1 * alpha), { over: 0.1, wob: 0.6, color: 2, t0, t1, seed: 400 + Math.round(w * 10) })
      }
    }
    L_.end()
    return !!f
  }
  /** The way it came, as everybody draws it. */
  _dashes(n, t) {
    const P = n.trail
    if (!P || t - (P[P.length - 1]?.[0] ?? -1e9) > LINGER) return
    for (let i = 3; i + 1 < P.length; i += 2) {
      const a = P[i],
        b = P[i + 1],
        age = t - b[0]
      if (age < 0) break
      if (age > LINGER) continue
      const k = clamp((LINGER - age) / 0.8),
        // it swings from side to side and up and down, or it would be one line for whoever flies after it
        dx = b[1] - a[1],
        dz = b[3] - a[3],
        l = Math.hypot(dx, dz) || 1,
        at = (p, i) => {
          const w = Math.sin(i * 0.52) * 0.55
          return [p[1] + (dz / l) * w, p[2] + Math.cos(i * 0.52) * 0.3, p[3] - (dx / l) * w]
        },
        A = at(a, i),
        B = at(b, i + 1)
      this.loose.line(A, [lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k)], 2.3, { over: 0, wob: 0.3 })
    }
  }
  reset() {
    for (const o of this.own) {
      o.printed = null
      o.was = true
    }
  }
  render(gl, cam) {
    for (const o of this.own) o.render(gl, cam)
  }
  dispose() {
    for (const o of this.own) o.dispose()
    this.loose.dispose()
    this.trace.dispose()
    this.shade.dispose()
  }
}
const _e = new THREE.Euler(),
  _m = new THREE.Matrix4(),
  _v = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _far = [0, -900, 0]

/** The shadow a plane throws on the ground: its outline, seen from the sun. */
const RIM = [
  [N, 0],
  [A1, 1],
  [A2, 0],
  [R, 0],
  [T, 0]
]
const WIDE = 1.25
class Shade {
  /** sunAt: where the light comes from at x z, on a sheet where that differs from place to place. */
  constructor(page, sunAt = null) {
    const n = 6 * (RIM.length * 2),
      g = (this.g = new THREE.BufferGeometry()),
      ix = [],
      m = RIM.length * 2 - 2
    this.m = m
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.q = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
    for (let s = 0; s < 6; s++) for (let i = 0; i < m; i++) ix.push(s * (m + 1), s * (m + 1) + 1 + i, s * (m + 1) + 1 + ((i + 1) % m))
    g.setAttribute('position', this.pos)
    g.setAttribute('aQ', this.q)
    g.setIndex(ix)
    this.page = page
    this.mesh = new THREE.Mesh(
      g,
      page.make(SHADE_VS, SHADE_FS, {
        state: {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.DstColorFactor,
          blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -8
        }
      })
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4.45
    page.scene.add(this.mesh)
    this.sun = page.u.uSun.value
    this.sunAt = sunAt
  }
  begin() {
    this.n = 0
  }
  put(paper, M, k) {
    if (this.n > 5) return
    const s = this.sunAt ? _sun.set(...this.sunAt(M.elements[12], M.elements[14])).normalize() : this.sun,
      o = this.n++ * (this.m + 1),
      P = [],
      half = (side) =>
        RIM.map(([[x, z], f]) =>
          _v
            .fromArray(paper.at(x, z, f, side))
            .applyMatrix4(M)
            .toArray()
        )
    const a = half(1),
      b = half(-1)
    P.push(...a, ...b.slice(1, -1).reverse())
    let cx = 0,
      cy = 0,
      cz = 0
    for (const p of P) {
      cx += p[0] / P.length
      cy += p[1] / P.length
      cz += p[2] / P.length
    }
    let mid = null
    const down = (p, i) => {
      // along the sunlight to the ground; two looks are enough, the ground is not that steep
      let h = p[1] - this.land(p[0], p[2]),
        x = p[0] - (s.x / s.y) * h * 0.6,
        z = p[2] - (s.z / s.y) * h * 0.6
      h = p[1] - this.land(x, z)
      x = p[0] - (s.x / s.y) * h * 0.6
      z = p[2] - (s.z / s.y) * h * 0.6
      let y = this.top(x, z)
      if (mid) {
        // farther out than the outline, so that it can fade there; and it does not run up walls
        x = lerp(mid[0], x, WIDE)
        z = lerp(mid[2], z, WIDE)
        const steep = 0.1 + 0.35 * Math.hypot(x - mid[0], z - mid[2])
        y = clamp(this.top(x, z), mid[1] - steep, mid[1] + steep)
      }
      this.pos.array.set([x, y + 0.06, z], (o + i) * 3)
      this.q.array.set([(p[0] - cx) * WIDE, (p[2] - cz) * WIDE, mid ? WIDE : 0, k * clamp(1.15 - h * 0.035, 0.35, 1)], (o + i) * 4)
      return [x, y, z]
    }
    mid = down([cx, cy, cz], 0)
    P.forEach((p, i) => down(p, i + 1))
  }
  land(x, z) {
    const D = this.page.data,
      i = clamp(Math.round((x - D.x0) / HCELL), 0, D.hw - 1),
      j = clamp(Math.round((z - D.z0) / HCELL), 0, D.hh - 1)
    return D.h[j * D.hw + i]
  }
  /** The road where there is one: it may lie higher than the land under it. */
  top(x, z) {
    const q = this.page.road.nearest(x, z, -1, _q),
      y = this.land(x, z)
    return Math.max(Math.abs(q.d), q.dist) < q.w / 2 ? Math.max(y, q.y) : y
  }
  end() {
    this.mesh.visible = this.n > 0
    if (!this.n) return
    this.g.setDrawRange(0, this.n * this.m * 3)
    this.pos.needsUpdate = this.q.needsUpdate = true
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    this.g.dispose()
    this.mesh.material.dispose()
  }
}
const _q = {},
  _sun = new THREE.Vector3()
const SHADE_VS = /* glsl */ `
in vec3 position;
in vec4 aQ;
out vec4 vQ;
void main() {
  vQ = aQ;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`
const SHADE_FS = /* glsl */ `
in vec4 vQ;
out vec4 o;
void main() {
  float n = texture(uNoise, vQ.xy * .13).r, k = smoothstep(1.02, .70, vQ.z + (n - .5) * .35) * vQ.w;
  vec3 c = mix(vec3(1.), uShade * .95, k * .8);
  o = vec4(c * (1. - k * .10), k * ruled(vQ.xy * .9, .6, 8., .85, .8, .05) * (MEDIUM > 1 ? 0. : .6));
}
`

const PLANE_VS =
  HEAD +
  /* glsl */ `
in vec3 position, normal;
in vec2 aS;
out vec3 vP, vN;
out vec2 vS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vS = aS;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
// Coloured with markers, like the car: flat colour in long strokes, a hard sun, light that comes through the paper from behind, and a little hatching where it turns away.
const PLANE_FS =
  HEAD +
  HATCH +
  /* glsl */ `
in vec3 vP, vN;
in vec2 vS;
out vec4 o;
uniform sampler2D uDepth, uPrint;
uniform vec2 uView;
uniform vec4 uCam;
uniform vec3 uPaint1, uPaint2, uInkC, uPaperC, uEnvTop, uEnvLow;
uniform float uNight, uGrain;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24) discard;
  vec3 n = normalize(vN + 1e-9) * (gl_FrontFacing ? 1. : -1.);
  vec2 uv = vec2((${W.toFixed(3)} - vS.x) / ${(2 * W).toFixed(3)}, vS.y / ${L.toFixed(3)});
  vec4 print = texture(uPrint, uv), f = texture(uNoise, vS.yx * vec2(.11, .95)), g = texture(uNoise, vS * .31);
  vec2 e = vec2(5. / 512., 5. / 729.);
  float a1 = texture(uPrint, uv + vec2(e.x, 0.)).a, a2 = texture(uPrint, uv - vec2(e.x, 0.)).a, a3 = texture(uPrint, uv + vec2(0., e.y)).a, a4 = texture(uPrint, uv - vec2(0., e.y)).a, contour = max(max(a1, a2), max(a3, a4)) - min(min(a1, a2), min(a3, a4));
  vec3 paint = uPaint1 * (.95 + .16 * (f.b - .5)) + .05 * smoothstep(.75, 1., f.b), front = mix(paint, print.rgb / max(print.a, .01), smoothstep(.2, .9, print.a)), back = mix(vec3(.985, .965, .92), uPaint1, .07 + .10 * print.a + .05 * g.r);
  front = mix(front, uInkC * .6, smoothstep(.25, .75, contour) * .85); // the outline of the car goes with the paper
  bool top = gl_FrontFacing;
  vec3 c = top ? front : back, other = top ? back : front;
  float nl = dot(n, uSun), tone = clamp(.52 - .50 * nl, 0., 1.);
  c *= mix(top ? vec3(.62, .54, .64) : vec3(.74, .72, .82), vec3(1.10), smoothstep(-.15, .95, nl)) * mix(1., .82, uNight); // shade is cool, on white paper above all
  c += (top ? .05 : .03) * mix(uEnvLow, uEnvTop, clamp(n.y, 0., 1.)) * (1. - uNight * .5);
  c = mix(c, sqrt(max(c * other, 0.)) * vec3(1.18, 1.10, .96), smoothstep(.05, .8, -nl) * .5); // the sun behind it
  float hatch = ruled(vS * 2.1, .9, 8., .8, tone, .12) * smoothstep(.55, .85, tone);
  c = mix(c, uInkC, hatch * .45);
  float edge = min(min(${W.toFixed(3)} - abs(vS.x), vS.y), ${L.toFixed(3)} - vS.y), crease = min(abs(abs(vS.x) - ${K.toFixed(3)}), abs(vS.x));
  c *= 1. - .16 * smoothstep(.09, .0, crease);
  c = mix(c, vec3(.99, .98, .95) * (.7 + .4 * max(nl, 0.)), smoothstep(.030, .012, edge) * .85); // a cut edge is white
  c *= 1. + (texture(uNoise, gl_FragCoord.xy / 256.).g - .5) * uGrain * .8;
  o = vec4(mix(c, c * uPaperC * 1.03, .22), 1.);
}
`
