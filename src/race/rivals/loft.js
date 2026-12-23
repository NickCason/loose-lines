// Cars are skinned like boats: sections along Z, smooth paper over them, and a pen that knows its way round the shape.
// Everything here is in the car's own frame: +Z forward, +X left, metres.
import { V } from '../../kit/sketch.js'
import { clamp, lerp, TAU } from '../../core/math.js'
const { sub, add, cross, norm, len, mix } = V,
  flip = (p) => [-p[0], p[1], p[2]],
  QUAD = [0, 1, 2, 0, 2, 3],
  TRI = [0, 1, 2]

/** A draughtsman's spline through knots [[t, value, corner?], ...]. Numbers and functions pass straight through. */
export function curve(K) {
  if (typeof K === 'function') return K
  if (typeof K === 'number') return () => K
  const P = [...K].sort((a, b) => a[0] - b[0]),
    n = P.length,
    h = [],
    d = [],
    A = [],
    B = []
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-6, P[i + 1][0] - P[i][0])
    d[i] = (P[i + 1][1] - P[i][1]) / h[i]
  }
  for (let i = 0; i < n; i++) {
    const e = n < 3,
      s =
        i === 0
          ? e
            ? d[0]
            : d[0] + ((d[0] - d[1]) * h[0]) / (h[0] + h[1])
          : i === n - 1
            ? e
              ? d[0]
              : d[n - 2] + ((d[n - 2] - d[n - 3]) * h[n - 2]) / (h[n - 2] + h[n - 3])
            : (h[i] * d[i - 1] + h[i - 1] * d[i]) / (h[i] + h[i - 1])
    A[i] = P[i][2] && i ? d[i - 1] : s
    B[i] = P[i][2] && i < n - 1 ? d[i] : s
  }
  return (t) => {
    if (t <= P[0][0]) return P[0][1]
    if (t >= P[n - 1][0]) return P[n - 1][1]
    let i = 0
    while (i < n - 2 && t > P[i + 1][0]) i++
    const u = (t - P[i][0]) / h[i],
      v = u * u,
      w = v * u
    return (2 * w - 3 * v + 1) * P[i][1] + (w - 2 * v + u) * h[i] * B[i] + (3 * v - 2 * w) * P[i + 1][1] + (w - v) * h[i] * A[i + 1]
  }
}
/** How thick a drop of water is: 0 at its round front (t 0), 1 where it is fattest (t m), 0 at the pointed tail (t 1). */
export const drop = (t, m = 0.3) => {
  t = clamp(t) ** (Math.log(0.3) / Math.log(m))
  return Math.max(0, 10 * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4))
}
/** Leave out the points a line does not need. */
function thin(P, tol) {
  if (P.length < 3) return P
  const keep = new Uint8Array(P.length)
  keep[0] = keep[P.length - 1] = 1
  const go = (a, b) => {
    const ab = sub(P[b], P[a]),
      l = len(ab) || 1e-9
    let m = 0,
      at = -1
    for (let i = a + 1; i < b; i++) {
      const c = len(ab) < 1e-6 ? len(sub(P[i], P[a])) : len(cross(ab, sub(P[i], P[a]))) / l
      if (c > m) {
        m = c
        at = i
      }
    }
    if (m > tol) {
      keep[at] = 1
      go(a, at)
      go(at, b)
    }
  }
  go(0, P.length - 1)
  return P.filter((_, i) => keep[i])
}

/** Paper over a grid of points, and the way to find, draw on and shade any place on it: k counts control points round the section, z is z. */
export class Skin {
  /** P[j][i]: j from nose to tail, i round the section, counter-clockwise seen from the front (sill, left flank, top). o: grid(k) -> i, creases (k), closed, mirror, arch, col, tone, both, flat, bare */
  constructor(g, P, o) {
    this.g = g
    this.P = P
    this.o = o
    this.z = P.map((r) => r[0][2])
    this.sides = o.mirror === false ? [1] : [1, -1]
    const J = P.length,
      I = P[0].length,
      C = new Set((o.creases || []).map((k) => Math.round(o.grid(k))))
    const round = (j, i, s) => {
      const R = P[clamp(j, 0, J - 1)],
        a = s > 0 ? R[i] : i > 0 ? R[i - 1] : o.closed ? R[I - 2] : Math.abs(R[0][0]) < 2e-3 ? flip(R[1]) : R[0],
        b = s < 0 ? R[i] : i < I - 1 ? R[i + 1] : o.closed ? R[1] : Math.abs(R[I - 1][0]) < 2e-3 ? flip(R[I - 2]) : R[I - 1]
      return sub(b, a)
    }
    this.N = P.map((R, j) =>
      R.map((_, i) => {
        const f = (s) => {
          let d = round(j, i, s),
            t = sub(P[Math.min(J - 1, j + 1)][i], P[Math.max(0, j - 1)][i])
          if (len(d) < 2e-3) d = round(j + (j < J / 2 ? 1 : -1), i, s)
          return norm(cross(t, d))
        }
        if (C.has(i)) return [f(i ? -1 : 1), f(i < I - 1 ? 1 : -1)]
        const n = f(0)
        return [n, n]
      })
    )
    this.edges = (o.arch || []).map(() => [])
    this.Q = P.map((R) => {
      const z = R[0][2]
      let ya = -9
      ;(o.arch || []).forEach((a, k) => {
        const t = Math.abs(z - a.z) / a.r
        if (t < 1.03) this.edges[k].push((this.edges[k].n = z))
        if (t < 1) ya = Math.max(ya, a.y + (a.h ?? a.r) * (1 - t ** (a.e || 2)) ** (1 / (a.e || 2)))
      })
      if (R[0][1] >= ya) return R
      let i = 0
      while (i < I - 2 && R[i + 1][1] < ya) i++
      const e = mix(R[i], R[i + 1], clamp((ya - R[i][1]) / Math.max(1e-5, R[i + 1][1] - R[i][1])))
      return R.map((p, k) => (k <= i ? e : p))
    })
    if (!o.bare) this._paper()
    for (const [e, j] of [
      ['front', 0],
      ['rear', J - 1]
    ])
      if (o.cap === e || o.cap === 'both') {
        const R = this.Q[j],
          L = [
            ...R,
            ...[...R]
              .reverse()
              .filter((p) => p[0] > 2e-3)
              .map(flip)
          ]
        g.face(j ? L.reverse() : L, o.capCol ?? (typeof o.col === 'function' ? 0xffffff : o.col), {
          shard: 9,
          tone: o.capTone ?? (typeof o.tone === 'number' ? o.tone : 0.24) + 0.08
        })
      }
  }
  /** The outline of the flat end. */
  rim(end, pen) {
    const R = this.Q[end === 'front' ? 0 : this.Q.length - 1]
    stroke(
      this.g,
      thin(
        [
          ...R,
          ...[...R]
            .reverse()
            .filter((p) => p[0] > 2e-3)
            .map(flip),
          R[0]
        ],
        0.004
      ),
      pen
    )
  }
  _paper() {
    const { g, Q, N, o } = this,
      J = Q.length,
      I = Q[0].length,
      X = (p, n, a) => norm(sub(g.xf(add(p, n, 0.01)), a))
    for (const q of this.sides) {
      const W = Q.map((R, j) =>
          R.map((p, i) => {
            const f = q > 0 ? (v) => v : flip,
              w = f(p),
              a = g.xf(w),
              [n0, n1] = N[j][i],
              b = X(w, f(n0), a)
            return [a, b, n0 === n1 ? b : X(w, f(n1), a)]
          })
        ),
        near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 2e-4
      for (let j = 0; j < J - 1; j++)
        for (let i = 0; i < I - 1; i++) {
          const c = typeof o.col === 'function' ? o.col(i / (I - 1), this.z[j], q) : o.col
          if (c === null) continue
          const A = W[j][i],
            B = W[j + 1][i],
            C = W[j + 1][i + 1],
            D = W[j][i + 1],
            P = [],
            M = []
          if (!near(A[0], B[0])) {
            P.push(A[0])
            M.push(A[2])
          }
          if (!near(B[0], C[0])) {
            P.push(B[0])
            M.push(B[2])
          }
          if (!near(C[0], D[0])) {
            P.push(C[0])
            M.push(C[1])
          }
          if (!near(D[0], A[0])) {
            P.push(D[0])
            M.push(D[1])
          }
          if (P.length < 3) continue
          if (q < 0) {
            P.reverse()
            M.reverse()
          }
          const tri = P.length === 4 ? QUAD : TRI,
            nn = o.flat ? norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))) : M,
            t = typeof o.tone === 'function' ? o.tone(i / (I - 1), this.z[j]) : o.tone || 0
          g.piece(P, tri, nn, c, t)
          if (o.both)
            g.piece([...P].reverse(), tri, o.flat ? nn.map((v) => -v) : [...nn].reverse().map((n) => n.map((v) => -v)), c, t + 0.25)
        }
    }
  }
  _find(k, z) {
    const Z = this.z,
      n = Z.length,
      I = this.P[0].length
    let j = 0
    while (j < n - 2 && Z[j + 1] > z) j++
    const f = clamp((Z[j] - z) / Math.max(1e-6, Z[j] - Z[j + 1])),
      x = clamp(this.o.grid(k), 0, I - 1),
      i = Math.min(I - 2, Math.floor(x))
    return [j, f, i, x - i]
  }
  /** The point k round and z along, on side q (1 left, -1 right), lifted off the paper. */
  at(k, z, q = 1, lift = 0) {
    const [j, f, i, u] = this._find(k, z),
      Q = this.Q,
      p = mix(mix(Q[j][i], Q[j][i + 1], u), mix(Q[j + 1][i], Q[j + 1][i + 1], u), f),
      r = lift ? add(p, this.nor(k, z), lift) : p
    return q < 0 ? flip(r) : r
  }
  nor(k, z, q = 1) {
    const [j, f, i, u] = this._find(k, z),
      N = this.N,
      n = norm(mix(mix(N[j][i][1], N[j][i + 1][0], u), mix(N[j + 1][i][1], N[j + 1][i + 1][0], u), f))
    return q < 0 ? flip(n) : n
  }
  /** Pen line over the skin through [[k, z], ...]. o: smooth, sides, lift, step, closed, tol */
  trace(pts, pen, { smooth = false, sides = this.sides, lift = 0.008, step = 0.09, closed = false, tol = 0.004 } = {}) {
    const K = closed ? [...pts, pts[0]] : pts,
      n = K.length,
      X = smooth ? [0, 1].map((a) => curve(K.map((p, i) => [i, p[a]]))) : null
    for (const q of sides) {
      const P = []
      for (let s = 0; s < n - 1; s++) {
        const a = K[s],
          b = K[s + 1],
          m = Math.max(1, Math.ceil(Math.max(Math.abs(a[1] - b[1]) / step, len(sub(this.at(a[0], a[1]), this.at(b[0], b[1]))) / step)))
        for (let i = s ? 1 : 0; i <= m; i++) {
          const t = i / m,
            k = smooth ? X[0](s + t) : lerp(a[0], b[0], t),
            z = smooth ? X[1](s + t) : lerp(a[1], b[1], t)
          P.push(this.at(k, z, q, lift))
        }
      }
      stroke(this.g, thin(P, tol), pen)
    }
  }
  /** The line that stays at k, from z0 to z1. */
  long(k, pen, z0 = this.z[0], z1 = this.z[this.z.length - 1], o) {
    const f = curve(k),
      P = [z0, ...this.z.filter((z) => z < z0 - 0.02 && z > z1 + 0.02), z1]
    this.trace(
      P.map((z) => [f(z), z]),
      pen,
      { step: 0.3, ...o }
    )
  }
  /** Once round the section at z, from k0 to k1. */
  rib(z, pen, k0, k1, o) {
    this.trace(
      [
        [k0, z],
        [k1, z]
      ],
      pen,
      o
    )
  }
  /** The cut edge round wheel a: pen line, a dark lip going in `deep` metres, and the dark behind the wheel. */
  arch(a, pen, { deep = 0.2, dark = 0x4a4754, tone = 0.2 } = {}) {
    const g = this.g,
      E = this.edges[a].map((z) => this.Q[this.z.indexOf(z)][0])
    if (E.length < 3) return
    const In = E.map((p) => [p[0] - deep, p[1], p[2]])
    for (const q of this.sides) {
      const f = q > 0 ? (p) => p : flip
      for (let i = 0; i < E.length - 1; i++) {
        const V4 = [E[i], In[i], In[i + 1], E[i + 1]].map(f)
        g.quad(...(q > 0 ? V4 : V4.reverse()), dark, { shard: 9, tone })
      }
      const poly = [...In].reverse().map(f)
      g.face(q > 0 ? poly : poly.reverse(), dark, { shard: 9, tone: tone + 0.1 })
      if (pen)
        stroke(
          g,
          thin(
            E.map((p) => f([p[0] + 0.008, p[1], p[2]])),
            0.003
          ),
          pen
        )
    }
  }
  /** Something laid on the skin (glass, a lamp, a hole): z [front, back], k [low, high] as numbers or knots over z. */
  patch({ z: [z0, z1], k: [lo, hi], col, tone = 0, nz = 5, nk = 2, lift = 0.012, line = null, sides = this.sides, end = true }) {
    const a = curve(lo),
      b = curve(hi),
      g = this.g
    for (const q of sides) {
      const at = (i, j) => {
        const z = lerp(z0, z1, j / nz),
          k = lerp(a(z), b(z), i / nk),
          p = this.at(k, z, q, lift),
          w = g.xf(p)
        return [w, norm(sub(g.xf(add(p, this.nor(k, z, q), 0.01)), w))]
      }
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nk; i++) {
          const W = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)].filter(
            ([p], n, L) => len(sub(p, L[(n + 1) % L.length][0])) > 1e-4
          )
          if (W.length < 3) continue
          if (q < 0) W.reverse()
          g.piece(
            W.map((w) => w[0]),
            W.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2],
            W.map((w) => w[1]),
            col,
            tone
          )
        }
    }
    if (line) {
      const L = [],
        m = nz * 2
      for (let j = 0; j <= m; j++) {
        const z = lerp(z0, z1, j / m)
        L.push([a(z), z])
      }
      for (let j = m; j >= 0; j--) {
        const z = lerp(z0, z1, j / m)
        if (Math.abs(a(z) - b(z)) > 1e-3) L.push([b(z), z])
      }
      this.trace(L, line, { lift: lift + 0.006, sides, closed: end })
    }
  }
  /** Draw at a place on the skin as on a drawing board: x to the right and y up for someone looking straight at it. */
  label(k, z, fn, { sides = this.sides, lift = 0.012, up } = {}) {
    for (const q of sides) {
      const c = this.at(k, z, q, lift),
        n = this.nor(k, z, q),
        v = up || (Math.abs(n[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]),
        u = norm(add(v, n, -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]))),
        r = cross(u, n)
      this.g.wonk(
        (p) => add(add(add(c, r, p[0]), u, p[1]), n, p[2]),
        () => fn(this.g, q)
      )
    }
  }
  /** A flat round thing on the skin: lamp, porthole, roundel. */
  spot(k, z, r, { col, pen, seg = 10, tone = 0, ry = r, mat = 0, ...o } = {}) {
    this.label(
      k,
      z,
      (g) => {
        if (col !== undefined)
          g.material(mat, () =>
            g.face(
              Array.from({ length: seg }, (_, i) => [Math.cos((i / seg) * TAU) * r, Math.sin((i / seg) * TAU) * ry, 0]),
              col,
              { shard: 9, tone }
            )
          )
        if (pen) g.circle([0, 0, 0.005], r, { axis: 'z', seg, ry, over: 0, ...pen })
      },
      o
    )
  }
  /** Pencil shading that follows the form: strokes round the section from k[0] to k[1], one every `gap` metres from z[0] to z[1]. slant: how far each leans along z; ragged: how uneven the ends are; gate(z) -> false or [k0, k1] */
  shade({ k: [k0, k1], z: [z0, z1], gap = 0.07, slant = 0.12, ragged = 0.35, bend = 2, pen, sides = this.sides, gate, clump = 0.5 }) {
    const r = this.g.r,
      a = curve(k0),
      b = curve(k1)
    for (const q of sides) {
      let z = z0 - gap * r(),
        c = 1
      while (z > z1) {
        if (r() < 0.12) c = r()
        const G = gate ? gate(z, q) : null
        if (G !== false && (c > clump * 0.45 || r() < 0.5)) {
          const lo = G ? G[0] : a(z),
            hi = G ? G[1] : b(z),
            s0 = lo + (hi - lo) * ragged * 0.5 * r(),
            s1 = hi - (hi - lo) * ragged * r(),
            P = []
          for (let i = 0; i <= bend; i++) P.push(this.at(lerp(s0, s1, i / bend), z + slant * (i / bend - 0.5), q, 0.009))
          this.g.path(P, pen)
        }
        z -= gap * (0.6 + 0.8 * r()) * (c < 0.3 ? 1.8 : 1)
      }
    }
  }
}
/** A pen stroke that runs on a little past its ends, as a hand does. */
export function stroke(g, P, pen = {}) {
  const o = pen.over ?? g.pen.over
  if (o > 0 && P.length > 1) {
    const n = P.length,
      a = norm(sub(P[0], P[1])),
      b = norm(sub(P[n - 1], P[n - 2]))
    P = [...P]
    P[0] = add(P[0], a, o * (0.4 + g.r()))
    P[n - 1] = add(P[n - 1], b, o * (0.4 + g.r()))
  }
  g.path(P, pen)
}

/**
 * A body from a table of sections, nose to tail: [[z, [x, y], [x, y], ...], ...], the left half from the sill up. Round the section it is smooth except at `creases` (numbers of points); along the car it is smooth except at rows that end in '!'.
 * n: pieces between two points (number or one each); nz: pieces along; arch: [{ z, y, r, h, e }] cuts the lower edge round a wheel (e 2 round, 4 squarish).
 */
export function hull(g, rows, { n = 3, nz = 24, pow = 0.8, arch = [], creases = [], ...o }) {
  const M = rows.length,
    hard = rows.map((r) => r[r.length - 1] === '!'),
    S = rows.map((r) => r.filter((v) => v !== '!').slice(1)),
    K = S[0].length,
    T = [0]
  for (let m = 1; m < M; m++) {
    let d = 0
    for (let k = 0; k < K; k++) d += Math.hypot(S[m][k][0] - S[m - 1][k][0], S[m][k][1] - S[m - 1][k][1], rows[m][0] - rows[m - 1][0])
    T.push(T[m - 1] + (d / K) ** pow)
  }
  const along = (f) => curve(rows.map((r, m) => [T[m], f(r, m), hard[m]])),
    Z = along((r) => r[0]),
    X = S[0].map((_, k) => along((_r, m) => S[m][k][0])),
    Y = S[0].map((_, k) => along((_r, m) => S[m][k][1])),
    end = T[M - 1],
    inv = (z) => {
      let a = 0,
        b = end
      for (let i = 0; i < 30; i++) {
        const m = (a + b) / 2
        Z(m) > z ? (a = m) : (b = m)
      }
      return (a + b) / 2
    }
  let ts = []
  for (let m = 0; m < M - 1; m++) {
    const c = Math.max(1, Math.round((nz * (T[m + 1] - T[m])) / end))
    for (let i = 0; i < c; i++) ts.push(lerp(T[m], T[m + 1], i / c))
  }
  ts.push(end)
  for (const a of arch) {
    const m = a.n || 10
    ts = ts.filter((t) => Math.abs(Z(t) - a.z) > a.r * 1.03)
    for (let i = 0; i <= m; i++) ts.push(inv(a.z + a.r * Math.cos((i / m) * Math.PI) * 0.9995))
    ts.push(inv(a.z + a.r * 1.02), inv(a.z - a.r * 1.02))
  }
  ts = ts.sort((a, b) => a - b).filter((t, i, L) => i === 0 || t - L[i - 1] > end * 2e-4)
  const per = (k) => (Array.isArray(n) ? n[k] : n),
    ki = [0]
  for (let k = 0; k < K - 1; k++) ki.push(ki[k] + per(k))
  const cr = new Set(creases)
  const P = ts.map((t) => {
    const C = X.map((x, k) => [x(t), Y[k](t)]),
      c0 = Math.abs(C[0][0]) < 2e-3 && !cr.has(0),
      c1 = Math.abs(C[K - 1][0]) < 2e-3 && !cr.has(K - 1),
      A = [...(c0 ? [[-C[1][0], C[1][1]]] : []), ...C, ...(c1 ? [[-C[K - 2][0], C[K - 2][1]]] : [])],
      o0 = c0 ? 1 : 0,
      s = [0]
    for (let i = 1; i < A.length; i++) s.push(s[i - 1] + Math.max(1e-4, Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])) ** 0.7)
    const fx = curve(A.map((p, i) => [s[i], p[0], cr.has(i - o0)])),
      fy = curve(A.map((p, i) => [s[i], p[1], cr.has(i - o0)])),
      z = Z(t),
      R = []
    for (let k = 0; k < K - 1; k++)
      for (let i = 0; i < per(k); i++) {
        const u = lerp(s[k + o0], s[k + 1 + o0], i / per(k))
        R.push([fx(u), fy(u), z])
      }
    R.push([C[K - 1][0], C[K - 1][1], z])
    return R
  })
  return new Skin(g, P, {
    ...o,
    arch,
    creases,
    grid: (k) => {
      const a = clamp(Math.floor(k), 0, K - 2)
      return lerp(ki[a], ki[a + 1], k - a)
    }
  })
}
/** A pod (fender, canopy, fuselage): middle x y, half width w, height up and depth dn, each a number, knots over z or a function of (t, z) with t 0 at the nose. e: 2 ellipse .. 4 soft box. k: 0 bottom, 1 outer side, 2 top, 3 inner side; arc [k0, k1] leaves the rest open. */
export function pod(g, { z: [za, zb], x = 0, y = 0, w, up, dn, e = 2, n = 14, nz = 18, ease = 1.5, arc = [0, 4], arch = [], ...o }) {
  const f = (v) =>
      typeof v === 'function'
        ? v
        : (
            (c) => (_t, z) =>
              c(z)
          )(curve(v)),
    F = [x, y, w, up, dn, e].map(f)
  let zs = []
  for (let j = 0; j <= nz; j++) zs.push(lerp(za, zb, (j / nz) ** ease))
  for (const a of arch) {
    const m = a.n || 10
    zs = zs.filter((v) => Math.abs(v - a.z) > a.r * 1.03)
    for (let i = 0; i <= m; i++) zs.push(a.z + a.r * Math.cos((i / m) * Math.PI) * 0.9995)
    zs.push(a.z + a.r * 1.02, a.z - a.r * 1.02)
  }
  zs = zs
    .filter((v) => v <= za && v >= zb)
    .sort((a, b) => b - a)
    .filter((v, i, L) => !i || L[i - 1] - v > 5e-4)
  const P = zs.map((zz) => {
    const t = (za - zz) / (za - zb),
      [cx, cy, ww, uu, dd, ee] = F.map((h) => h(t, zz)),
      R = []
    for (let i = 0; i <= n; i++) {
      const a = (lerp(arc[0], arc[1], i / n) - 1) * (Math.PI / 2),
        c = Math.cos(a),
        s = Math.sin(a),
        p = 2 / ee
      R.push([cx + ww * Math.sign(c) * Math.abs(c) ** p, cy + (s > 0 ? uu : dd) * Math.sign(s) * Math.abs(s) ** p, zz])
    }
    return R
  })
  return new Skin(g, P, { mirror: false, ...o, arch, closed: arc[1] - arc[0] > 3.99, grid: (k) => ((k - arc[0]) / (arc[1] - arc[0])) * n })
}

/** A smooth outline through flat points [[a, b], ...], n steps between two points. closed: runs round. */
export function outline(P, n = 4, closed = false) {
  const m = P.length,
    Q = closed ? [P[m - 2], P[m - 1], ...P, P[0], P[1]] : P,
    o = closed ? 2 : 0,
    T = [0]
  for (let i = 1; i < Q.length; i++) T.push(T[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]) ** 0.7)
  const f = [0, 1].map((k) => curve(Q.map((p, i) => [T[i], p[k], p[2]]))),
    R = [],
    e = closed ? m : m - 1
  for (let i = 0; i < e; i++)
    for (let j = 0; j < n; j++) {
      const t = lerp(T[o + i], T[o + i + 1], j / n)
      R.push([f[0](t), f[1](t)])
    }
  if (!closed) R.push([P[m - 1][0], P[m - 1][1]])
  return R
}
/** A flat thing standing along the car at x: fins, drawing instruments. P: [[z, y], ...] round its edge, h: half its thickness. */
export function plate(g, P, col, { x = 0, h = 0.016, tone = 0, edge = true } = {}) {
  let a = 0
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length]
    a += -p[0] * q[1] + q[0] * p[1]
  })
  const L = a < 0 ? [...P].reverse() : P,
    at = (q) => L.map(([z, y]) => [x + q * h, y, z]),
    A = at(1),
    B = at(-1),
    n = L.length
  g.face(A, col, { shard: 9, tone })
  g.face([...B].reverse(), col, { shard: 9, tone })
  if (edge)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      g.quad(A[i], B[i], B[j], A[j], col, { shard: 9, tone: tone + 0.1 })
    }
}

/** One wheel on bone b, at [x, y, z, radius]: tyre, rim, spokes. style: 'spokes' | 'disc' | 'wire' | 'bolts' */
export function wheel(
  g,
  b,
  [x, y, z, r],
  {
    w = 0.26,
    rim = 0.64,
    dish = 0.05,
    seg = 14,
    tyre = 0x5b5862,
    disc = 0xe2dfd8,
    tone = 0.12,
    spokes = 5,
    style = 'spokes',
    pen = {},
    white = 0
  } = {}
) {
  const q = Math.sign(x) || 1,
    h = w / 2,
    fine = { ...pen, w: (pen.w || 1) * 0.62, rank: 2, over: 0 }
  g.bone(b, () =>
    g.at({ x, y, z, roll: (-q * Math.PI) / 2 }, () => {
      g.lathe(
        [
          [r * 0.5, -h],
          [r * 0.9, -h],
          [r, -h * 0.72],
          [r, h * 0.72],
          [r * 0.93, h],
          [r * rim, h]
        ],
        tyre,
        { seg, lines: false, tone }
      )
      g.lathe(
        [
          [r * rim, h],
          [r * rim * 0.93, h - dish],
          [r * 0.2, h - dish * 0.75],
          [r * 0.16, h + 0.01],
          [0, h + 0.015]
        ],
        disc,
        { seg, lines: false }
      )
      const ring = (R, yy, p, s = seg) => g.circle([0, yy, 0], R, { seg: s, over: 0, ...p })
      ring(r * 0.985, h * 0.8, { rank: 1, ...pen })
      if (style === 'none') return
      ring(r * rim, h + 0.004, { ...pen, w: (pen.w || 1) * 0.8 }, seg - 3)
      ring(r * 0.19, h + 0.012, { ...fine, rank: 1 }, 7)
      if (white) ring(r * (rim + 0.14), h + 0.006, fine)
      const at = (a, R, yy = h - dish * 0.6) => [Math.sin(a) * R, yy, Math.cos(a) * R]
      if (style === 'spokes')
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * TAU
          g.line(at(a - 0.16, r * 0.18), at(a - 0.09, r * rim * 0.93), { ...fine, rank: 1 })
          g.line(at(a + 0.16, r * 0.18), at(a + 0.09, r * rim * 0.93), fine)
        }
      else if (style === 'wire')
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * TAU
          g.line(at(a, r * 0.17), at(a + 0.55 * (k % 2 ? 1 : -1), r * rim * 0.95), fine)
        }
      else if (style === 'bolts') {
        ring(r * rim * 0.62, h - dish * 0.6, fine, 8)
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * TAU
          g.line(at(a, r * rim * 0.36), at(a + 0.1, r * rim * 0.42), { ...fine, w: (pen.w || 1) * 1.6 })
        }
      } else if (style === 'disc') {
        ring(r * rim * 0.7, h - dish * 0.6, fine, 10)
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * TAU
          g.line(at(a, r * rim * 0.72), at(a + 0.12, r * rim * 0.92), fine)
        }
      }
      for (let k = 0; k < 2; k++) {
        const a = k * 3.1 + b,
          P = []
        for (let i = 0; i <= 2; i++) P.push(at(a + i * 0.36, r * 0.82, h * 0.96))
        g.path(P, { ...fine, rank: 3 })
      } // light catching the tyre wall
    })
  )
}
/** The marker shadow a designer drags under a car before anything else: dark paper just above the road and strokes across it (bone 10: it stays down when the body rolls). half: knots of half width over z */
export function shadow(g, half, { z: [z0, z1], gap = 0.1, pen, tone = 0.32, col = 0x77747f, y = 0.028, n = 10 }) {
  const f = curve(half.map(([a, b]) => [a, b, 1]))
  g.bone(10, () => {
    const at = (j) => lerp(z0, z1, j / n)
    for (let j = 0; j < n; j++) {
      const a = at(j),
        b = at(j + 1)
      g.material('sign', () => g.quad([-f(a), y, a], [f(a), y, a], [f(b), y, b], [-f(b), y, b], col, { shard: 9, tone }))
    }
    for (let z = z0 - 0.04; z > z1; z -= gap * (0.7 + 0.6 * g.r())) {
      const w = f(z),
        l = w + 0.05 + 0.13 * g.r(),
        m = w + 0.05 + 0.13 * g.r()
      g.line([-l, y + 0.006, z - 0.05], [m, y + 0.006, z + 0.05 + 0.04 * g.r()], { rank: 2, over: 0, ...pen })
    }
  })
}
export { clamp, lerp, TAU }
