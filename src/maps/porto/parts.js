// House parts: windows, shutters, doors, balconies, awnings, tiles, chimneys, stairs, vines. All in the house's own frame: +Z out of the wall, z = 0 the wall.
import { TAU } from '../../core/math.js'
const ONE = { shard: 9 }
/** A long line as one stroke, whatever the bend: for storey-high edges, where nobody sees the curve. */
export const ruled = (g, a, b, o) => g.line(g.xf(a), g.xf(b), { ...o, raw: true })
export const rect = (g, x0, y0, x1, y1, z, c, o = ONE) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, o)
export const frame = (x0, y0, x1, y1, z) => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z]
]
export const arc = (x, y, w, h, z, n = 7) => {
  const p = [
      [x - w / 2, y, z],
      [x + w / 2, y, z]
    ],
    hs = h - w / 2
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI
    p.push([x + (Math.cos(a) * w) / 2, y + hs + (Math.sin(a) * w) / 2, z])
  }
  return p
}
/** A few thick dabs of coloured pencil: flowers, lemons, fairy lights. col = accent 1..7 */
export const dabs = (g, r, n, fn, col = 1, w = 5.2) => {
  for (let i = 0; i < Math.ceil(n * 0.62); i++) {
    const p = fn(r(), r()),
      a = r() * TAU,
      k = 0.035
    g.line(p, [p[0] + Math.cos(a) * k, p[1] + Math.sin(a) * k, p[2]], { color: col, w: w * (0.7 + r() * 0.6), over: 0, rank: 2, wob: 0.2 })
  }
}

export function shutters(g, r, x, y, w, h, z, c, st = 0, lite = false) {
  for (const q of [-1, 1]) {
    const shut = st === 2 || (st === 3 && q < 0),
      half = w / 2,
      hx = x + q * half,
      a = st === 1 ? r.range(0.45, 1.2) : r.range(0.04, 0.2),
      E = shut ? [x + q * 0.015, z + 0.05] : [hx + q * half * Math.cos(a), z + 0.04 + half * Math.sin(a)],
      P = [hx, z + 0.035],
      [A, B] = q > 0 !== shut ? [P, E] : [E, P],
      y0 = y - 0.03,
      y1 = y + h + 0.03 + r.range(-0.05, 0.06)
    g.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], c, {
      shard: 9,
      both: st === 1,
      tone: r.range(-0.05, 0.1)
    })
    g.path(
      q > 0 !== shut
        ? [
            [A[0], y0, A[1]],
            [B[0], y0, B[1]],
            [B[0], y1, B[1]],
            [A[0], y1, A[1]]
          ]
        : [
            [B[0], y0, B[1]],
            [A[0], y0, A[1]],
            [A[0], y1, A[1]],
            [B[0], y1, B[1]]
          ],
      { w: 1.2, rank: 1, over: 0.08 }
    )
    const n = Math.round(h / 0.5),
      m = lite ? 0 : r.chance(0.4) ? n >> 1 : n
    for (let k = 1; k < m; k++) {
      const t = k / n,
        d = 0.05
      g.line(
        [A[0] + (B[0] - A[0]) * 0.14, y0 + (y1 - y0) * t, A[1] + 0.02],
        [A[0] + (B[0] - A[0]) * 0.88, y0 + (y1 - y0) * t + d * 0.4, B[1] + 0.02],
        { rank: k % 3 ? 3 : 2, w: 0.85, over: 0 }
      )
    }
  }
}
/** One window. { arch, round: painted surround colour, shut: shutter colour, st: 0 open 1 ajar 2 closed 3 one of each, sill, pots } */
export function pane(
  g,
  r,
  x,
  y,
  w,
  h,
  z,
  { arch, round, shut, st = 0, sill = 'stone', pots, glass = 'dark', rank = 1, lite = false } = {}
) {
  if (round) {
    const e = 0.17
    if (arch) g.face(arc(x, y - 0.1, w + 2 * e, h + 0.1 + e, z + 0.012, 5), round, { shard: 9, tone: -0.05 })
    else rect(g, x - w / 2 - e, y - 0.12, x + w / 2 + e, y + h + 0.22, z + 0.012, round, { shard: 9, tone: -0.05 })
  }
  if (st !== 2) {
    const P = arch ? arc(x, y, w, h, z + 0.025) : frame(x - w / 2, y, x + w / 2, y + h, z + 0.025)
    g.material('window', () => g.face(P, glass, ONE))
    g.path(P, { closed: true, w: 1.35, rank, over: 0.05, dbl: 0.1 })
    g.line([x + r.range(-0.03, 0.03), y, z + 0.04], [x, y + h * 0.97, z + 0.04], { rank: 2, w: 0.9 })
    if (!lite) g.line([x - w / 2, y + h * 0.6, z + 0.04], [x + w / 2, y + h * 0.58, z + 0.04], { rank: 2, w: 0.9 })
  }
  if (shut) shutters(g, r, x, y, w, arch ? h - w * 0.3 : h, z, shut, st, lite)
  if (sill) {
    rect(g, x - w / 2 - 0.13, y - 0.13, x + w / 2 + 0.13, y, z + 0.1, sill, { shard: 9, tone: -0.05 })
    g.line([x - w / 2 - 0.16, y, z + 0.11], [x + w / 2 + 0.16, y + r.range(-0.02, 0.02), z + 0.11], { w: 1.2, rank: 2 })
    if (r.chance(0.25))
      for (let k = 0; k < 3; k++) {
        const a = x + r.range(-w / 2, w / 2)
        g.line([a, y - 0.2, z + 0.02], [a + 0.02, y - 0.3 - r() * 0.5, z + 0.02], { rank: 3, w: 0.8, over: 0 })
      }
  }
  if (pots) {
    rect(g, x - w * 0.42, y - 0.02, x + w * 0.42, y + 0.17, z + 0.22, 'tile2')
    g.material('foliage', () => g.blob(x, y + 0.27, z + 0.15, w * 0.5, 0.2, 0.17, 'leaf', { seg: 5, leaves: 2, curl: 0.15, rough: 0.3 }))
    dabs(g, r, 6, (a, b) => [x + (a - 0.5) * w * 0.9, y + 0.22 + b * 0.28, z + 0.34], r.pick([1, 1, 7, 3]))
  }
}
/** A door for somebody small. */
export function door(g, r, x, y, z, c, { w = 0.78, h = 1.34, no, step = true, trim = 'stone', arch = true } = {}) {
  const f = arch ? arc(x, y, w + 0.3, h + 0.17, z + 0.012, 5) : frame(x - w / 2 - 0.15, y, x + w / 2 + 0.15, y + h + 0.16, z + 0.012),
    P = arch ? arc(x, y, w, h, z + 0.03, 5) : frame(x - w / 2, y, x + w / 2, y + h, z + 0.03)
  g.face(f, trim, { shard: 9, tone: -0.05 })
  g.face(P, c, { shard: 9, tone: 0.12 })
  g.path(f, { closed: true, w: 1.1, rank: 2 })
  g.path(P, { closed: true, w: 1.6, rank: 1, over: 0.04, dbl: 0.4 })
  for (const q of [-0.22, 0.22])
    g.path(frame(x + q * w - 0.13 * w, y + 0.12, x + q * w + 0.13 * w, y + h * 0.55, z + 0.045), { closed: true, rank: 3, w: 0.8 })
  g.line([x, y, z + 0.045], [x, y + h * 0.9, z + 0.045], { rank: 2, w: 0.9 })
  g.circle([x + w * 0.1, y + h * 0.5, z + 0.05], 0.045, { axis: 'z', seg: 5, rank: 2, w: 1.6 })
  if (step) {
    g.box(x, y - 0.5, z + 0.3, w + 0.5, 0.5, 0.6, 'stone', { skip: 'y- z-', shard: 9, pen: { w: 1.1, rank: 2 } })
  }
  if (no) g.text(no, x + w * 0.5 + 0.42, y + h * 0.72, z + 0.03, 0.2, { w: 1.1 })
}
/** Striped awning, sloping out d metres and down by drop. */
export function awning(g, r, x, y, w, d, drop, c1, c2 = 'white') {
  const n = Math.max(4, Math.round(w / 0.52)),
    x0 = x - w / 2,
    st = w / n,
    yf = y - drop,
    val = 0.27
  g.material('cloth', () => {
    for (let i = 0; i < n; i++) {
      const a = x0 + i * st,
        b = a + st,
        c = i % 2 ? c2 : c1
      g.quad([a, yf, d], [b, yf, d], [b, y, 0.06], [a, y, 0.06], c, { shard: 9, both: true })
      rect(g, a, yf - val, b, yf, d + 0.01, c)
    }
  })
  g.line([x0, y, 0.08], [x0 + w, y, 0.08], { w: 1.3, rank: 1, sway: 1 })
  g.line([x0, yf, d + 0.02], [x0 + w, yf, d + 0.02], { w: 1.7, rank: 1, dbl: 0.5, sway: 1 })
  for (const q of [0, w])
    g.path(
      [
        [x0 + q, y, 0.06],
        [x0 + q, yf, d],
        [x0 + q, yf - val, d]
      ],
      { w: 1.4, rank: 1 }
    )
  const sc = []
  for (let i = 0; i < n; i++) sc.push([x0 + i * st, yf - val - (i % 2) * 0.1, d + 0.03])
  sc.push([x0 + w, yf - val, d + 0.03])
  g.path(sc, { w: 1.1, rank: 2, over: 0 })
  for (let i = 1; i < n; i++) g.line([x0 + i * st, y, 0.08], [x0 + i * st, yf, d + 0.02], { rank: 3, w: 0.8, over: 0 })
}
export function rail(g, r, x0, x1, y, z, h, o = {}) {
  // iron rail along the front, with returns to the wall when d is given
  const n = Math.max(3, Math.round((x1 - x0) / 0.42)),
    d = o.d || 0,
    pen = { rank: 2, w: 0.9, over: 0.02 }
  g.path(
    d
      ? [
          [x0, y + h, z - d],
          [x0, y + h, z],
          [x1, y + h, z],
          [x1, y + h, z - d]
        ]
      : [
          [x0, y + h, z],
          [x1, y + h, z]
        ],
    { w: 1.7, rank: 1, over: 0, dbl: 0.15 }
  )
  g.line([x0, y + 0.1, z], [x1, y + 0.1, z], { rank: 2, w: 1 })
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    if (o.belly)
      g.path(
        [
          [x, y + h, z],
          [x, y + h * 0.35, z + 0.14],
          [x, y + 0.08, z]
        ],
        pen
      )
    else g.line([x, y, z], [x, y + h, z], pen)
    if (o.curl && i % 3 === 1) g.circle([x + 0.1, y + h * 0.6, z], 0.08, { axis: 'z', seg: 5, rank: 3, w: 0.8 })
  }
  if (d) for (const x of [x0, x1]) for (let k = 1; k < 3; k++) g.line([x, y, z - (d * k) / 3], [x, y + h, z - (d * k) / 3], pen)
}
export function balcony(g, r, x, y, w, on, { slab = 'stone', plants = true, cloth } = {}) {
  return g.object({ kind: 'metal', hp: 4, on, solid: false, name: 'BALCONE', detail: 1 }, () => {
    const d = 0.85
    g.box(x, y - 0.17, d / 2, w, 0.17, d, slab, { skip: 'z-', shard: 2.4, lines: false })
    g.line([x - w / 2, y, d], [x + w / 2, y, d], { w: 1.2, rank: 1 })
    g.line([x - w / 2, y - 0.17, d], [x + w / 2, y - 0.17, d], { w: 1.8, rank: 1 })
    for (const q of [-1, 1])
      g.line([x + q * (w / 2 - 0.25), y - 0.17, d - 0.15], [x + q * (w / 2 - 0.25), y - 0.75, 0.03], { w: 1.8, rank: 2 })
    rail(g, r, x - w / 2 + 0.06, x + w / 2 - 0.06, y, d - 0.06, 0.88, { d: d - 0.1, belly: r.chance(0.2), curl: r.chance(0.25) })
    if (plants) {
      const n = w > 3 ? 2 : 1
      for (let i = 0; i < n; i++) {
        const px = x + r.range(-0.36, 0.36) * w,
          hang = r.chance(0.5)
        g.material('foliage', () =>
          g.blob(
            px,
            y + (hang ? 0.5 : 0.72),
            d - (hang ? -0.04 : 0.12),
            0.34,
            hang ? 0.5 : 0.32,
            0.22,
            r.pick(['leaf', 'leaf2', 'bloom']),
            { seg: 5, leaves: 2, curl: 0.22, rough: 0.4 }
          )
        )
        dabs(g, r, 5, (a, b) => [px + (a - 0.5) * 0.5, y + 0.45 + b * 0.5, d + 0.16], r.pick([1, 7, 3, 5]))
      }
    }
    if (cloth)
      g.material('cloth', () => {
        const px = x + r.range(-0.2, 0.2) * w
        g.quad(
          [px - 0.3, y + 0.1, d],
          [px + 0.32, y + 0.14, d + 0.02],
          [px + 0.3, y + 0.9, d - 0.03],
          [px - 0.3, y + 0.9, d - 0.03],
          cloth,
          { shard: 0.5, both: true }
        )
        g.path(frame(px - 0.3, y + 0.1, px + 0.3, y + 0.9, d + 0.01), { closed: true, w: 1.1, rank: 2 })
      })
  })
}
/** Pen texture of a tiled slope. P(u, v): u metres along the eave 0..W, v 0 at the eave .. 1 at the ridge. */
export function tiles(g, r, P, W, L, k = 1) {
  const e = [],
    st = 0.95
  for (let u = 0; u <= W - st * 0.5; u += st) e.push(P(u, 0), ((p) => [p[0], p[1] - 0.09, p[2]])(P(u + st * 0.5, 0)))
  e.push(P(W, 0))
  g.path(e, { w: 1.7, rank: 1, over: 0.06 })
  for (let i = 0; i < W * 0.5 * k; i++) {
    const u = r() * W,
      v = r() * 0.7,
      l = 0.12 + r() * 0.3
    g.line(P(u, v), P(u + r.range(-0.05, 0.05), Math.min(1, v + l)), { rank: 2, w: 1, over: 0 })
  }
  for (let c = 0; c < W * 0.4 * k; c++) {
    const u0 = r() * (W - 0.9),
      v0 = r() * 0.7,
      row = 0.3 / L
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 3; i++)
        if (r.chance(0.8)) {
          const u = u0 + i * 0.24 + (j % 2) * 0.12,
            v = v0 + j * row
          g.line(P(u, v), P(u + 0.2, v - row * 0.2), { rank: 3, w: 1, over: 0, wob: 2 })
        }
  }
}
export function chimney(g, r, x, y, z, on, k = 1) {
  return g.object({ kind: 'stone', hp: 6, on, solid: false, name: 'COMIGNOLO', detail: 1 }, () => {
    const w = 0.55 * k,
      h = r.range(0.9, 1.7) * k,
      c = r.pick(['cream', 'terra', 'white', 'stone'])
    g.box(x, y - 0.5, z, w, h + 0.5, w * 0.85, c, { shard: 9, lines: false })
    for (const q of [-0.5, 0.5]) g.line([x + q * w, y - 0.3, z + w * 0.42], [x + q * w, y + h, z + w * 0.42], { w: 1.7, rank: 0 })
    g.line([x - w / 2, y + h, z + w * 0.42], [x + w / 2, y + h, z + w * 0.42], { w: 1.6, rank: 0 })
    const t = r.int(0, 3)
    if (t === 0) {
      g.box(x, y + h, z, w + 0.22, 0.1, w + 0.15, 'stone', { shard: 9, pen: { rank: 1 } })
      for (const q of [-1, 1])
        g.lathe(
          [
            [0.11, y + h + 0.1],
            [0.13, y + h + 0.55]
          ],
          'tile',
          { x: x + q * w * 0.24, z, seg: 5, rings: [] }
        )
    } else if (t === 1) {
      for (const q of [-1, 1]) g.line([x + q * w * 0.4, y + h, z], [x + q * w * 0.4, y + h + 0.35, z], { w: 1.6 })
      const e = w * 0.75
      g.quad(
        [x - e, y + h + 0.3, z + e],
        [x + e, y + h + 0.3, z + e],
        [x + e * 0.1, y + h + 0.8, z],
        [x - e * 0.1, y + h + 0.8, z],
        'tile',
        ONE
      )
      g.quad(
        [x + e, y + h + 0.3, z - e],
        [x - e, y + h + 0.3, z - e],
        [x - e * 0.1, y + h + 0.8, z],
        [x + e * 0.1, y + h + 0.8, z],
        'tile',
        ONE
      )
      g.path(
        [
          [x - e, y + h + 0.3, z + e],
          [x + e, y + h + 0.3, z + e],
          [x, y + h + 0.82, z],
          [x - e, y + h + 0.3, z + e]
        ],
        { w: 1.5, rank: 1 }
      )
    } else {
      g.lathe(
        [
          [w * 0.36, y + h],
          [w * 0.28, y + h + 0.5],
          [w * 0.52, y + h + 0.58],
          [0, y + h + 0.95]
        ],
        t === 2 ? 'tile' : 'stone',
        { x, z, seg: 5, rings: [1, 2] }
      )
    }
    if (r.chance(0.25)) {
      const p = []
      let a = r() * 6
      for (let i = 0; i < 10; i++) {
        const q = i / 9
        p.push([x + Math.sin(a + i * 0.8) * 0.32 * (0.3 + q) - q * 1.1, y + h + 0.9 + q * 3.2 * k, z + Math.cos(a + i * 0.7) * 0.2])
      }
      g.path(p, { w: 1, rank: 1, over: 0, wob: 1.6 })
    }
  })
}
export const antenna = (g, r, x, y, z) => {
  const h = r.range(1.6, 2.8),
    t = r.range(-0.2, 0.2),
    top = [x + t, y + h, z]
  g.line([x, y - 0.3, z], top, { w: 1.3, rank: 1 })
  for (let i = 0; i < 4; i++) {
    const q = h - 0.1 - i * 0.22,
      l = 0.62 - i * 0.09,
      a = x + (t * q) / h
    g.line([a - l, y + q + 0.05, z + 0.1], [a + l, y + q - 0.05, z - 0.1], { w: 1, rank: 2 })
  }
}
/** Creeper over a wall: a stem with side shoots, and leaves hung on it one by one. */
export function vine(g, r, pts, size, c, on, flowers = 7) {
  const bloom = c === 'bloom',
    G = bloom
      ? ['bloom', 'bloom', 'pink', 'leaf2']
      : c === 'leaf2'
        ? ['leaf2', 'green', 'leaf2', 'leaf']
        : ['leaf', 'leaf2', 'leaf', 'olive']
  return g.object({ kind: 'foliage', hp: 3, on, solid: false, name: bloom ? 'BOUGAINVILLEA' : 'RAMPICANTE', detail: 0 }, () => {
    g.path(
      pts.map((p) => [p[0], p[1], p[2] + 0.05]),
      { w: 2.6, rank: 1, over: 0 }
    )
    const n = pts.length - 1
    for (let i = 1; i <= n; i++) {
      const p = pts[i],
        q = pts[i - 1],
        k = size * (1.25 - 0.35 * (i / n))
      for (const e of [-1, 1])
        g.path(
          [
            [p[0], p[1], 0.06],
            [p[0] + e * k * 0.5, p[1] + k * 0.1, 0.12],
            [p[0] + e * k * 0.95, p[1] - k * 0.25, 0.1]
          ],
          { w: 1.4, rank: 2, over: 0 }
        )
      const m = bloom ? 12 : 10
      for (let j = 0; j < m; j++) {
        const t = r(),
          e = (r() + r() - 1) * 1.25 * k,
          x = q[0] + (p[0] - q[0]) * t + e,
          y = q[1] + (p[1] - q[1]) * t + r.range(-0.35, 0.3) * k,
          z = 0.1 + (1 - Math.abs(e) / (1.3 * k)) * r.range(0.08, 0.34),
          a = r.range(-1, 1) - Math.sign(e) * 0.5,
          l = r.range(0.2, 0.34) * (bloom ? 0.95 : 1.1),
          u = l * 0.56,
          s = Math.sin(a),
          co = Math.cos(a),
          P = (b, d, h) => [x + b * co + d * s, y - d * co + b * s, z + h]
        g.quad(P(0, -l * 0.15, 0), P(-u, l * 0.5, 0.05), P(0, l * 1.25, 0.1), P(u, l * 0.5, 0.05), G[(i + j) % 4], {
          shard: 9,
          tone: r.range(-0.12, 0.26)
        })
        if (j % 2) g.path([P(-u, l * 0.5, 0.06), P(0, l * 1.25, 0.11), P(u, l * 0.5, 0.06)], { w: 1.2, rank: j % 4 === 1 ? 1 : 2, over: 0 })
      }
    }
    if (!bloom)
      dabs(
        g,
        r,
        n * 2,
        (a, b) => {
          const p = pts[1 + Math.floor(a * (n - 0.01))]
          return [p[0] + (b - 0.5) * size * 1.6, p[1] + (r() - 0.5) * size, 0.42]
        },
        flowers
      )
  })
}
/** Outside stairs along a front, from the pavement at x0 up to a landing at height h near x1. */
export function stairs(g, r, x0, x1, h, d, on, c = 'stone') {
  const n = Math.round(h / 0.27),
    dir = Math.sign(x1 - x0),
    run = (Math.abs(x1 - x0) - 1) / n,
    land = x0 + dir * run * n,
    prof = [[x0, -1]]
  for (let i = 0; i < n; i++) prof.push([x0 + dir * i * run, ((i + 1) * h) / n], [x0 + dir * (i + 1) * run, ((i + 1) * h) / n])
  prof.push([x1, h], [x1, -1])
  g.object({ kind: 'stone', hp: 8, on, name: 'SCALA', solid: { w: Math.abs(x1 - x0), d, x: (x0 + x1) / 2, z: d / 2, h } }, () => {
    g.extrude(prof, 0.02, d, c, { shard: 2.6, smooth: true, tone: -0.04 })
    g.ink({ rank: 2, w: 1 }, () => {
      for (let i = 0; i < n; i++) {
        const a = x0 + dir * i * run,
          y = ((i + 1) * h) / n
        g.line([a, y, 0.04], [a, y, d], { rank: i % 2 ? 3 : 2 })
      }
    })
    g.path(
      [
        [x0, 1, d - 0.04],
        [land, h + 0.95, d - 0.04],
        [x1, h + 0.95, d - 0.04],
        [x1, h + 0.95, 0.04]
      ],
      { w: 1.8, rank: 1 }
    )
    for (let i = 0; i <= n; i += 2) {
      const a = x0 + dir * i * run,
        y = (i * h) / n
      g.line([a, y, d - 0.04], [a, y + 0.98, d - 0.04], { rank: 2, w: 1 })
    }
  })
}
/** Old plaster fallen off: a patch of brick. */
export function patch(g, r, x, y, w, z) {
  const n = 7,
    P = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      k = r.range(0.6, 1.15)
    P.push([x + Math.cos(a) * w * k, y + Math.sin(a) * w * 0.6 * k, z])
  }
  g.face(P, 'terra', { shard: 9, tone: 0.06 })
  g.path(P, { closed: true, w: 1, rank: 2, over: 0 })
  for (let j = -2; j <= 2; j++) {
    const yy = y + j * w * 0.2,
      h = w * (0.85 - Math.abs(j) * 0.2)
    g.line([x - h * r.range(0.5, 0.9), yy, z + 0.01], [x + h * r.range(0.5, 0.9), yy, z + 0.01], { rank: 3, w: 0.85, over: 0 })
    for (let i = 0; i < 2; i++) {
      const xx = x + r.range(-0.7, 0.7) * h
      g.line([xx, yy, z + 0.01], [xx, yy + w * 0.2, z + 0.01], { rank: 3, w: 0.85, over: 0 })
    }
  }
}
