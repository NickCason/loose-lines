// Standard parts. Everything is drawn once here, so that detail is cheap everywhere else.
import { clamp, lerp, TAU } from '../../core/math.js'
import { layout } from '../../kit/letters.js'
import { V } from '../../kit/sketch.js'
export const { sub, add, cross, len, norm, mix } = V
export const BIG = { w: 2.5, rank: 0, over: 0.4 },
  OUT = { w: 1.85, rank: 0, over: 0.28 },
  MID = { w: 1.4, rank: 1, over: 0.2 },
  THIN = { w: 1.05, rank: 2, over: 0.12 },
  FINE = { w: 0.85, rank: 3, over: 0.05 }
export const F = { shard: 99 }
export const polar = (r, a, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r]
/** Walk along world points: a frame at p with +Z toward q. */
export const facing = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1])

const GL = new Map()
/** Lettering with a third fewer strokes than g.text: for notes, dimensions and anything small. Same arguments. Returns the width. */
export function txt(g, str, x, y, z, size, { align = 'c', slant = 0.06, track = 0.9, ...o } = {}) {
  const key = str + track + slant
  let T = GL.get(key)
  if (!T) {
    const l = layout(str, { track, slant })
    T = { width: l.width, strokes: l.strokes.map((s) => (s.length < 7 ? s : s.filter((_, i) => i % 2 === 0 || i === s.length - 1))) }
    GL.set(key, T)
  }
  const x0 = x - (align === 'c' ? T.width / 2 : align === 'r' ? T.width : 0) * size
  for (const s of T.strokes) {
    const P = s.map(([a, b]) => [x0 + a * size, y + b * size, z])
    if (P.length === 2) g.line(P[0], P[1], { rank: 2, over: size * 0.04, w: 1.5, ...o })
    else g.path(P, { rank: 2, over: 0, w: 1.5, ...o })
  }
  return T.width * size
}
/** Straight member a to b, t wide and h deep (t1, h1 at the far end). edges = how many of its four edges get a line. */
export function beam(
  g,
  a,
  b,
  t,
  col,
  { h = t, t1 = t, h1 = h, up = [0, 1, 0], edges = 4, pen = MID, tone = 0, cap = false, shard = 99 } = {}
) {
  const d = norm(sub(b, a))
  let u = cross(d, up)
  if (len(u) < 0.02) u = cross(d, [0, 0, 1])
  u = norm(u)
  const v = cross(u, d),
    q = (p, t, h) => [
      add(add(p, u, t / 2), v, h / 2),
      add(add(p, u, -t / 2), v, h / 2),
      add(add(p, u, -t / 2), v, -h / 2),
      add(add(p, u, t / 2), v, -h / 2)
    ],
    A = q(a, t, h),
    B = q(b, t1, h1),
    o = { shard, tone }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3
    g.quad(A[j], A[i], B[i], B[j], col, o)
  }
  for (let i = 0; i < edges; i++) g.line(A[i], B[i], pen)
  if (cap) {
    g.quad(B[3], B[0], B[1], B[2], col, o)
    g.quad(A[1], A[0], A[3], A[2], col, o)
    for (const K of [A, B]) for (let i = 0; i < 4; i++) g.line(K[i], K[(i + 1) & 3], pen)
  }
  return [A, B]
}
/** Flat lattice girder: chords a-b and a+o .. b+o, n panels. style W (zigzag), N (posts and one diagonal), X. */
export function lattice(g, a, b, o, n, { pen = MID, web = THIN, style = 'W' } = {}) {
  const c = add(a, o),
    d = add(b, o)
  g.line(a, b, pen)
  g.line(c, d, pen)
  for (let i = 0; i < n; i++) {
    const p = mix(a, b, i / n),
      r = mix(a, b, (i + 1) / n),
      P = mix(c, d, i / n),
      R = mix(c, d, (i + 1) / n)
    if (style === 'W') {
      const q = mix(P, R, 0.5)
      g.line(p, q, web)
      g.line(q, r, web)
    } else {
      g.line(p, P, web)
      g.line(i % 2 ? p : P, i % 2 ? R : r, web)
      if (style === 'X') g.line(i % 2 ? P : p, i % 2 ? r : R, web)
    }
  }
  if (style !== 'W') g.line(b, d, web)
}
/** Lattice tower on four legs, half width w0 at the foot, w1 at the top. */
export function mast(g, h, w0, w1, n, { pen = MID, web = THIN, y = 0 } = {}) {
  const at = (i, k) => {
    const t = i / n,
      w = lerp(w0, w1, t)
    return [
      [w, y + h * t, w],
      [-w, y + h * t, w],
      [-w, y + h * t, -w],
      [w, y + h * t, -w]
    ][k & 3]
  }
  for (let k = 0; k < 4; k++) {
    g.line(at(0, k), at(n, k), pen)
    for (let i = 0; i < n; i++) {
      g.line(at(i, k), at(i + 1, k + 1), web)
      if (i % 2 === 0) g.line(at(i, k + 1), at(i + 1, k), web)
      if (i) g.line(at(i, k), at(i, k + 1), web)
    }
  }
}
/** Long dash, short dash, long dash: centre lines. */
export function dash(g, a, b, o, pat = [3.2, 0.7, 0.7, 0.7]) {
  const L = len(sub(b, a))
  let t = 0
  for (let i = 0; t < L; i++) {
    const e = Math.min(L, t + pat[i % pat.length])
    if (!(i & 1)) g.line(mix(a, b, t / L), mix(a, b, e / L), { over: 0, ...o })
    t = e
  }
}
export function hoop(g, p, d, r, o = {}, seg = 12, a0 = 0, a1 = TAU) {
  const n = norm(d),
    u = norm(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
    v = cross(n, u),
    P = []
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg
    P.push(add(add(p, u, Math.cos(a) * r), v, Math.sin(a) * r))
  }
  g.path(P, { ...THIN, over: 0.1, ...o })
}

// ---- pipes
export function bends(pts, R, n = 4) {
  const out = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const b = pts[i],
      p = norm(sub(pts[i - 1], b)),
      q = norm(sub(pts[i + 1], b)),
      phi = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1))
    if (phi > 3.1) {
      out.push(b)
      continue
    }
    const t = R / Math.tan(phi / 2),
      O = add(b, norm(add(p, q)), R / Math.sin(phi / 2)),
      S = norm(sub(add(b, p, t), O)),
      E = norm(sub(add(b, q, t), O)),
      w = Math.PI - phi
    for (let k = 0; k <= n; k++) {
      const f = k / n,
        A = Math.sin((1 - f) * w) / Math.sin(w),
        B = Math.sin(f * w) / Math.sin(w)
      out.push(add(O, add([S[0] * A, S[1] * A, S[2] * A], E, B), R))
    }
  }
  out.push(pts[pts.length - 1])
  return out
}
export function flange(g, p, d, r, col = 'white', tone = 0) {
  const n = norm(d),
    k = Math.max(0.05, r * 0.22)
  g.tube([add(p, n, -k), add(p, n, k)], r * 1.55, col, { seg: 9, lines: 0, tone })
  hoop(g, p, n, r * 1.57, { rank: 2, w: 1.1 }, 9)
}
/** Pipe through corner points, with real bends and a flange at every bend and end. */
export function pipe(g, pts, r, col = 'steel', { R = r * 3, seg = 7, flanges = 1, tone = 0, line = 1 } = {}) {
  g.tube(bends(pts, R), r, col, { seg, lines: line, tone, cap: false, pen: { rank: 2, w: 1 } })
  if (!flanges) return
  const n = pts.length
  flange(g, pts[0], sub(pts[1], pts[0]), r, col)
  flange(g, pts[n - 1], sub(pts[n - 1], pts[n - 2]), r, col)
  if (flanges > 1)
    for (let i = 1; i < n - 1; i++) {
      const d = norm(sub(pts[i + 1], pts[i]))
      if (len(sub(pts[i + 1], pts[i])) > R * 2.6) flange(g, add(pts[i], d, R * 1.12), d, r, col)
    }
}
/** Gate valve on a pipe through p along d; up = where the wheel points. */
export function valve(g, p, d, r, { up = [0, 1, 0], color = 3, wheel = 2, k = 1 } = {}) {
  const n = norm(d)
  g.tube([add(p, n, -r * 1.3), p, add(p, n, r * 1.3)], [r * 1.1, r * 1.75, r * 1.1], 'white', { seg: 8, lines: 0 })
  for (const s of [-1, 1]) flange(g, add(p, n, s * r * 1.6), n, r, 'white')
  const h = r * (3 + k),
    top = add(p, up, h)
  g.tube([add(p, up, r), add(p, up, h * 0.72)], [r * 0.95, r * 0.5], 'white', { seg: 7, lines: 0 })
  g.line(add(p, up, h * 0.7), add(top, up, r * 0.5), { ...MID, over: 0 })
  hoop(g, top, up, r * wheel, { color, w: 2.4, rank: 1 }, 14)
  hoop(g, top, up, r * wheel * 0.86, { color, w: 1.2, rank: 2 }, 14)
  const u = norm(cross(up, n))
  for (const [a, b] of [
    [u, -1],
    [n, -1]
  ])
    g.line(add(top, a, r * wheel * 0.9), add(top, a, b * r * wheel * 0.9), { color, w: 1.6, over: 0 })
}
/** Round dial facing +Z, centre at the origin. v 0..1 where the needle stands. */
export function dial(g, R, v, { ticks = 21, label = '', color = 3, red = 0.8, seg = 18, needle = true } = {}) {
  const at = (r, t) => {
      const a = lerp(-2.3, 2.3, t)
      return [Math.sin(a) * r, Math.cos(a) * r, 0.06]
    },
    ring = []
  for (let i = 0; i < seg; i++) ring.push([-Math.sin((i / seg) * TAU) * R, Math.cos((i / seg) * TAU) * R, 0])
  g.material('lamp', () => g.face(ring, 'glow', { shard: R * 1.3 }))
  g.circle([0, 0, 0.05], R, { axis: 'z', seg: seg + 4, w: 2.2, rank: 0, over: 0.1 })
  g.circle([0, 0, 0.05], R * 0.93, { axis: 'z', seg: seg, w: 0.9, rank: 2, over: 0 })
  for (let i = 0; i < ticks; i++) {
    const t = i / (ticks - 1),
      big = i % 5 === 0
    g.line(at(R * (big ? 0.7 : 0.78), t), at(R * 0.88, t), { w: big ? 1.6 : 0.9, rank: big ? 1 : 2, over: 0 })
  }
  const arc = []
  for (let i = 0; i <= 3; i++) arc.push(at(R * 0.82, lerp(red, 1, i / 3)))
  if (R > 0.6) g.path(arc, { color: 3, w: 2.6, rank: 1, over: 0 })
  const e = at(R * 0.74, v),
    b = at(-R * 0.2, v)
  e[2] = b[2] = 0.12
  if (needle) g.line(b, e, { color, w: 2.8, rank: 0, over: 0 })
  g.circle([0, 0, 0.12], R * 0.08, { axis: 'z', seg: 7, w: 1.6, rank: 1, over: 0 })
  if (label) txt(g, label, 0, -R * 0.56, 0.08, R * 0.21, { rank: 1, w: 2, color: 3 })
}

// ---- getting about
export function rail(g, pts, { h = 1.05, step = 1.8, pen = THIN } = {}) {
  const up = (p, k) => [p[0], p[1] + k, p[2]]
  g.path(
    pts.map((p) => up(p, h)),
    { ...pen, w: 1.3 }
  )
  g.path(
    pts.map((p) => up(p, h * 0.55)),
    { ...pen, rank: 3 }
  )
  for (let i = 1; i < pts.length; i++) {
    const L = len(sub(pts[i], pts[i - 1])),
      n = Math.max(1, Math.round(L / step))
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const p = mix(pts[i - 1], pts[i], k / n)
      g.line(p, up(p, h), { ...pen, over: 0.03 })
    }
  }
}
export function ladder(g, h, { y = 0, w = 0.5, cage = h > 4, step = 0.42 } = {}) {
  for (const s of [-1, 1]) g.line([(s * w) / 2, y, 0], [(s * w) / 2, y + h + 0.9, 0], THIN)
  for (let k = y + step; k < y + h; k += step) g.line([-w / 2, k, 0], [w / 2, k, 0], { ...FINE, over: 0 })
  if (cage) {
    for (let k = y + 2.4; k < y + h + 0.8; k += 1.3)
      g.circle([0, k, 0.1], 0.42, { a0: -1.9, a1: 1.9, closed: false, seg: 6, ...FINE, over: 0 })
    for (const a of [-0.8, 0.8])
      g.line([Math.sin(a) * 0.42, y + 2.4, 0.1 + Math.cos(a) * 0.42], [Math.sin(a) * 0.42, y + h + 0.8, 0.1 + Math.cos(a) * 0.42], FINE)
  }
}
/** Stair winding up a round wall of radius r(y). */
export function winder(g, r, y0, y1, a0, turn, { w = 0.95, step = 0.55 } = {}) {
  const n = Math.max(6, Math.round((y1 - y0) / step)),
    at = (t, k, h = 0) => {
      const y = lerp(y0, y1, t)
      return polar(r(y) + k, a0 + turn * t, y + h)
    },
    P = (k, h) => {
      const o = []
      for (let i = 0; i <= n; i += 2) o.push(at(i / n, k, h))
      if (n % 2) o.push(at(1, k, h))
      return o
    }
  g.path(P(w, 0), { ...MID, over: 0.1 })
  g.path(P(w, 1), { ...THIN, w: 1.3 })
  g.path(P(w, 0.5), FINE)
  for (let i = 0; i <= n; i++) g.line(at(i / n, 0.05), at(i / n, w), { ...THIN, over: 0 })
  for (let i = 0; i <= n; i += 3) g.line(at(i / n, w), at(i / n, w, 1), { ...THIN, over: 0 })
}

// ---- vessels
/** Upright tank: courses of plate, cone roof, winding stair, railing round the top. */
export function tank(
  g,
  r,
  h,
  { col = 'steel', seg = 20, courses = 4, stair = 1.9, a0 = 0.4, roof = 0.14, tag = '', face = 0, tone = 0 } = {}
) {
  g.lathe(
    [
      [r, -0.2],
      [r, h]
    ],
    col,
    { seg, rings: [1], pen: OUT, tone }
  )
  g.lathe(
    [
      [r, h],
      [0.01, h + r * roof]
    ],
    col,
    { seg, lines: false, tone: tone + 0.1 }
  )
  for (let c = 1; c < courses; c++) g.circle([0, (h * c) / courses, 0], r * 1.004, { seg, ...THIN, over: 0.1 })
  for (let c = 0; c < courses; c++)
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + c * 0.37
      g.line(polar(r * 1.006, a, (h * c) / courses), polar(r * 1.006, a, (h * (c + 1)) / courses), { ...FINE, over: 0 })
    }
  for (let k = 0; k < 8; k++) g.line(polar(r, (k / 8) * TAU, h), [0, h + r * roof, 0], { ...THIN, over: 0 })
  const top = []
  for (let k = 0; k <= 16; k++) top.push(polar(r * 0.985, (k / 16) * TAU, h))
  rail(g, top, { step: 3 })
  if (stair) winder(g, () => r, 0, h, a0, stair)
  if (tag) g.at(0, h * 0.52, 0, face, () => g.text(tag, 0, 0, r * 1.0 + 0.12, Math.min(2.2, r * 0.26), { rank: 1, w: 2 }))
}
/** Sphere of radius R on legs, centre at height c. */
export function sphere(g, R, c, { legs = 10, seg = 22, rows = 11, col = 'white', stair = true } = {}) {
  const pr = []
  for (let i = 0; i <= rows; i++) {
    const b = (i / rows) * Math.PI
    pr.push([Math.sin(b) * R, c - Math.cos(b) * R])
  }
  g.lathe(pr, col, { seg, lines: false })
  const rr = (y) => Math.sqrt(Math.max(0.01, R * R - (y - c) ** 2))
  for (const [y, p] of [
    [c, BIG],
    [c + R * 0.55, THIN],
    [c - R * 0.55, THIN],
    [c + R * 0.86, THIN]
  ])
    g.circle([0, y, 0], rr(y) * 1.004, { seg: 26, ...p, over: 0.1 })
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.2,
      P = []
    for (let i = 1; i < rows; i++) P.push(polar(pr[i][0] * 1.004, a, pr[i][1]))
    g.path(P, { ...THIN, rank: k % 2 ? 2 : 1 })
  }
  for (let k = 0; k < legs; k++) {
    const a = (k / legs) * TAU,
      b = ((k + 1) / legs) * TAU,
      r = R * 0.93
    g.tube([polar(r, a, 0), polar(r, a, c)], 0.34, 'steel', { seg: 6, lines: 1, cap: false })
    g.line(polar(r, a, 0.4), polar(r, b, c * 0.72), THIN)
    g.line(polar(r, b, 0.4), polar(r, a, c * 0.72), THIN)
    g.lathe(
      [
        [0.9, 0],
        [0.9, 0.35],
        [0.5, 0.36]
      ],
      'steel',
      { x: polar(r, a)[0], z: polar(r, a)[2], seg: 6, lines: false }
    )
  }
  if (stair) {
    winder(g, (y) => (y < c ? R + 0.35 : rr(y) + 0.3), 0, c + R * 0.9, 2.2, 5.2, { step: 0.62 })
    g.lathe(
      [
        [2.2, c + R * 0.98],
        [2.2, c + R * 1.02],
        [0.02, c + R * 1.03]
      ],
      'steel',
      { seg: 10, rings: [1] }
    )
    const q = []
    for (let k = 0; k <= 10; k++) q.push(polar(2.2, (k / 10) * TAU, c + R * 1.02))
    rail(g, q)
    g.tube(
      [
        [0, c + R, 0],
        [0, c + R + 2.4, 0]
      ],
      0.28,
      'white',
      { seg: 6 }
    )
  }
}
/** Cooling tower: a hyperboloid, so every line on it is dead straight. */
export function coolingTower(g, R, H, { seg = 26, rule = 30, legs = 24, near = false, pen = OUT } = {}) {
  const y0 = H * 0.095,
    yt = H * 0.79,
    rt = R * 0.55,
    c = (yt - y0) / Math.sqrt((R / rt) ** 2 - 1),
    rad = (y) => rt * Math.hypot(1, (y - yt) / c),
    ys = [0, 0.13, 0.27, 0.42, 0.57, 0.71, 0.86, 1].map((t) => lerp(y0, H, t))
  g.far(() => {
    g.lathe(
      ys.map((y) => [rad(y), y]),
      'white',
      { seg, rings: [0, 7], pen: { ...pen, over: 0.1 }, tone: 0.06 }
    )
    g.lathe(
      [
        [rad(H) - 0.4, H],
        [rad(H * 0.93) - 0.4, H * 0.93]
      ],
      'white',
      { seg, lines: false, tone: 0.5 }
    )
  })
  g.circle([0, H - 1.4, 0], rad(H) * 1.012, { seg, ...MID })
  g.circle([0, y0 + 1.6, 0], rad(y0 + 1.6) * 1.005, { seg, ...MID })
  const on = (p, y, s) => {
    const k = (s * (y - yt)) / c
    return [rt * (Math.cos(p) - Math.sin(p) * k) * 1.006, y, rt * (Math.sin(p) + Math.cos(p) * k) * 1.006]
  }
  for (let i = 0; i < rule; i++)
    for (const s of [-1, 1]) {
      const p = (i / rule) * TAU
      g.line(on(p, y0, s), on(p, H, s), { w: 0.9, rank: i % 3 ? 1 : 0, over: 0 })
    }
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * TAU,
      r = rad(y0) - 0.4,
      b = r + 1.1
    for (const s of [-0.5, 0.5]) {
      const p = polar(b, a, -0.2),
        q = polar(r, a + (s * TAU) / legs, y0 + 0.2)
      near ? beam(g, p, q, 0.75, 'steel', { edges: 2, pen: MID }) : g.line(p, q, { ...MID, rank: 0 })
    }
  }
  return { y0, rad }
}
export function chimney(g, h, r0, r1, { seg = 12, bands = 5, lights = true } = {}) {
  const at = (t) => lerp(r0, r1, t)
  g.far(() => {
    for (let i = 0; i < 6; i++)
      g.lathe(
        [
          [at(i / 6), (h * i) / 6],
          [at((i + 1) / 6), (h * (i + 1)) / 6]
        ],
        i % 2 ? 'red' : 'white',
        { seg, lines: false, tone: i % 2 ? 0.12 : -0.05 }
      )
    g.circle([0, h, 0], at(1) * 1.26, { seg: 10, ...OUT, over: 0.1 })
  })
  for (let i = 1; i <= 6; i++) g.circle([0, (h * i) / 6, 0], at(i / 6) * 1.01, { seg: 12, ...(i === 6 ? OUT : MID), rank: 0, over: 0.1 })
  for (let i = 0; i < bands; i++) {
    const t = 0.35 + (0.6 * i) / bands
    g.circle([0, h * t, 0], at(t) + 0.9, { seg: 12, ...THIN, over: 0.1 })
    g.circle([0, h * t + 1, 0], at(t) + 0.9, { seg: 12, ...FINE, over: 0.1 })
  }
  g.lathe(
    [
      [at(1) * 1.25, h - 1.1],
      [at(1) * 1.25, h],
      [at(1) * 0.8, h]
    ],
    'white',
    { seg, rings: [0, 1], pen: MID }
  )
  if (lights)
    for (const [t, n] of [
      [1, 3],
      [0.6, 3]
    ])
      for (let k = 0; k < n; k++) {
        const p = polar(at(t) + 0.5, (k / n) * TAU, h * t + 0.5)
        g.material('lamp', () => g.box(p[0], p[1], p[2], 0.6, 0.7, 0.6, 'red', { ...F, pen: { color: 3, w: 1.6, over: 0 } }))
      }
  g.at(0, 0, at(0) + 0.1, 0, () => ladder(g, h * 0.35, { step: 0.9 }))
}
export function silo(g, r, h, { seg = 16, cone = 3, tag = '', face = 0 } = {}) {
  g.lathe(
    [
      [r * 0.35, cone * 0.4],
      [r, cone],
      [r, h],
      [r * 0.3, h + r * 0.45],
      [r * 0.3, h + r * 0.45 + 0.9],
      [0, h + r * 0.45 + 0.9]
    ],
    'steel',
    { seg, rings: [1, 2, 3], pen: OUT }
  )
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU
    g.line(polar(r, a, 0), polar(r, a, cone + 0.5), { ...MID, w: 2 })
  }
  for (let k = 1; k < 9; k++) g.circle([0, lerp(cone, h, k / 9), 0], r * 1.005, { seg: 14, ...(k % 3 ? FINE : THIN), over: 0.05 })
  if (tag) g.at(0, h * 0.6, 0, face, () => g.text(tag, 0, 0, r + 0.12, r * 0.62, { rank: 1, w: 2.2 }))
}

// ---- steelwork
/** Shipping container, L long, front (+Z) toward the road. */
export function container(g, L, col, { tag = '', big = '', seed = 0, side = true, ends = [-1, 1] } = {}) {
  const H = 2.6,
    D = 2.44,
    x = L / 2,
    z = D / 2,
    o = { ...OUT, w: 1.6, rank: 1, over: 0.18 }
  g.box(0, 0, 0, L, H, D, col, { shard: 3.2, lines: false, tone: ((seed * 37) % 10) * 0.035 - 0.05 })
  g.line([-x, 0, z], [-x, H, z], { ...o, rank: 0 })
  g.line([x, 0, z], [x, H, z], { ...o, rank: 0 })
  g.line([-x, H, z], [x, H, z], { ...o, rank: 0 })
  g.line([-x, 0, z], [x, 0, z], o)
  g.line([-x, H, -z], [x, H, -z], o)
  for (const s of [-1, 1]) g.line([s * x, H, z], [s * x, H, -z], o)
  if (side) {
    const n = Math.round(L / 1.5),
      k0 = seed % 3,
      a = big ? 0.3 : 0
    for (let i = 1; i < n; i++) {
      const u = -x + (i / n) * L
      if (big && Math.abs(u) < L * a) continue
      if ((i + k0) % 4 === 3 && i % 5) continue
      g.line([u, 0.22, z + 0.02], [u, H - 0.2, z + 0.02], { ...FINE, rank: i % 3 ? 3 : 2, over: 0 })
    }
    for (const y of [0.18, H - 0.16]) g.line([-x, y, z + 0.02], [x, y, z + 0.02], { ...THIN, over: 0.05 })
  }
  for (const s of ends)
    g.at(s * x, 0, 0, (s * Math.PI) / 2, () => {
      for (const u of [-z, z]) g.line([u, 0, 0], [u, H, 0], o)
      g.line([0, 0.1, 0.03], [0, H - 0.1, 0.03], THIN)
      for (const u of [-0.8, -0.35, 0.35, 0.8]) {
        g.line([u, 0.12, 0.06], [u, H - 0.12, 0.06], { ...THIN, rank: 3, w: 1.3, over: 0 })
      }
      for (const u of [-0.5, 0.5]) g.line([u - 0.2, 1.1, 0.07], [u + 0.25, 1.1, 0.07], { ...FINE, w: 1.4, over: 0 })
    })
  if (big) txt(g, big, 0, 0.72, z + 0.04, 1.15, { rank: 1, w: 2.4 })
  if (tag) txt(g, tag, -x + 0.4, H - 0.62, z + 0.04, 0.28, { align: 'l', w: 1.1, rank: 3 })
}
/** Lattice transmission tower with three pairs of arms. Returns where the wires hang (local). */
export function pylon(g, h) {
  mast(g, h * 0.62, h * 0.11, h * 0.035, 6, { pen: OUT })
  mast(g, h * 0.38, h * 0.035, h * 0.02, 5, { y: h * 0.62, pen: OUT })
  const pts = []
  for (const [t, a] of [
    [0.66, 0.2],
    [0.79, 0.16],
    [0.92, 0.12]
  ])
    for (const s of [-1, 1]) {
      const e = [s * h * a, h * t + h * 0.012, 0]
      for (const z of [-1, 1]) {
        g.line([s * h * 0.03, h * t, z * h * 0.03], e, MID)
        g.line([s * h * 0.03, h * t + h * 0.05, z * h * 0.03], e, THIN)
      }
      g.line(e, [e[0], e[1] - h * 0.05, 0], { ...MID, w: 2.2 })
      pts.push([e[0], e[1] - h * 0.05, 0])
    }
  g.line([0, h, 0], [0, h * 1.05, 0], MID)
  return pts
}
export function wire(g, a, b, sag = 3, o = {}, n = 8) {
  const P = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = mix(a, b, t)
    p[1] -= sag * 4 * t * (1 - t)
    P.push(p)
  }
  g.path(P, { w: 1, rank: 1, over: 0, ...o })
}
/** Rows of a breaking scaffold: nx bays by ny lifts, front on +Z. */
export function scaffold(g, nx, ny, { bw = 2.4, bh = 2, d = 1.3, hp = 5, sheet = 0, sign = '' } = {}) {
  const r = g.r,
    below = []
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = (i - nx / 2 + 0.5) * bw,
        y = j * bh,
        x0 = -bw / 2,
        x1 = bw / 2
      if (j > 1 && r() < 0.12) continue
      const on = below[i]
      below[i] = g.at(x, y, 0, 0, () =>
        g.object({ kind: 'metal', hp, on, name: 'scaffolding', drag: 0.05, solid: { w: bw, d, h: bh } }, () => {
          const T = { w: 1.9, rank: 1, over: 0.22 }
          for (const z of [d / 2, -d / 2]) {
            if (i === 0) g.line([x0, 0, z], [x0, bh, z], T)
            g.line([x1, 0, z], [x1, bh, z], T)
            g.line([x0, bh, z], [x1, bh, z], T)
            if (z > 0) g.line([x0, bh * 0.52, z], [x1, bh * 0.52, z], { ...THIN, over: 0.15 })
          }
          g.line([x1, bh, d / 2], [x1, bh, -d / 2], THIN)
          if ((i + j) % 2) g.line([x0, 0, d / 2], [x1, bh, d / 2], { ...THIN, w: 1.4, over: 0.2 })
          else g.line([x1, 0, d / 2], [x0, bh, d / 2], { ...THIN, w: 1.4, over: 0.2 })
          if (r() < 0.85) {
            g.box(0, bh - 0.02, 0, bw, 0.06, d * 0.92, 'wood', { ...F, pen: THIN })
            g.line([x0, bh + 0.05, 0], [x1, bh + 0.05, 0], FINE)
          }
          if (sheet && r() < sheet)
            g.material('cloth', () =>
              g.quad([x0, 0.05, d / 2 + 0.08], [x1, 0.05, d / 2 + 0.08], [x1, bh, d / 2 + 0.08], [x0, bh, d / 2 + 0.08], 'amber', {
                both: true,
                tone: 0.25,
                shard: 1.2
              })
            )
          if (sign && j === 1 && i === nx >> 1) {
            g.box(0, 0.45, d / 2 + 0.1, 2.2, 1, 0.05, 'white', { ...F, pen: MID })
            g.text(sign, 0, 0.8, d / 2 + 0.15, 0.3, { color: 1, w: 1.6 })
          }
        })
      )
    }
}
/** Covered conveyor from a to b (world-ish points in the local frame), w wide. */
export function conveyor(g, a, b, { w = 3, h = 2.7, step = 13, base = () => 0 } = {}) {
  const d = sub(b, a),
    L = len(d),
    yaw = Math.atan2(d[0], d[2]),
    pitch = -Math.asin(d[1] / L)
  g.at({ x: a[0], y: a[1], z: a[2], yaw, pitch }, () => {
    g.box(0, 0, L / 2, w, h, L, 'steel', { shard: 6, pen: OUT, base: true })
    for (const s of [-1, 1]) {
      const x = (s * w) / 2 + s * 0.03
      for (let z = 3; z < L - 2; z += 4.2) {
        const q = [
          [x, h * 0.45, z],
          [x, h * 0.45, z + 1.6],
          [x, h * 0.8, z + 1.6],
          [x, h * 0.8, z]
        ]
        g.material('window', () => g.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q), 'glow', F))
        g.path([...q, q[0]], THIN)
      }
      g.line([x, h * 0.3, 0], [x, h * 0.3, L], THIN)
    }
  })
  for (let t = step; t < L - 2; t += step) {
    const p = mix(a, b, t / L),
      y0 = base(p)
    const u = norm([d[2], 0, -d[0]])
    for (const s of [-1, 1]) {
      const f = add([p[0], y0, p[2]], u, s * w * 0.9),
        k = add(p, u, (s * w) / 2)
      g.line(f, k, { ...OUT, w: 2 })
      if (s > 0)
        for (let i = 0, n = Math.max(1, Math.round((p[1] - y0) / 5)); i < n; i++) {
          const A = mix(add([p[0], y0, p[2]], u, w * 0.9), add(p, u, w / 2), i / n),
            B = mix(add([p[0], y0, p[2]], u, -w * 0.9), add(p, u, -w / 2), (i + 1) / n)
          g.line(A, B, THIN)
          g.line([A[0], A[1], A[2]], [A[0] + (B[0] - A[0]), A[1], A[2] + (B[2] - A[2])], THIN)
        }
    }
  }
}
