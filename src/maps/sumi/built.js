// What people built on the pass. Roofs and posts are black, walls are bare paper, one thing in ten is red.
import { clamp, lerp, TAU } from '../../core/math.js'
import { mark } from './brush.js'
import { kana } from './kanji.js'

/** A beam along X that follows y(x), h high, d deep. */
function beam(g, X, y, h, d, color, tone, n = 10, z = 0, rake = 0) {
  const at = (i, k, s) => {
      const x = lerp(-X - rake * k, X + rake * k, i / n)
      return [x, y(x) + k * h, z + s * d * 0.5]
    },
    o = { shard: 9, tone }
  for (let i = 0; i < n; i++) {
    g.quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 1, 1), at(i, 1, 1), color, o)
    g.quad(at(i + 1, 0, -1), at(i, 0, -1), at(i, 1, -1), at(i + 1, 1, -1), color, o)
    g.quad(at(i, 1, 1), at(i + 1, 1, 1), at(i + 1, 1, -1), at(i, 1, -1), color, o)
    g.quad(at(i, 0, -1), at(i + 1, 0, -1), at(i + 1, 0, 1), at(i, 0, 1), color, { shard: 9, tone: tone + 0.3 })
  }
  g.quad(at(n, 0, 1), at(n, 0, -1), at(n, 1, -1), at(n, 1, 1), color, o)
  g.quad(at(0, 0, -1), at(0, 0, 1), at(0, 1, 1), at(0, 1, -1), color, o)
}
const RED = { color: 1, w: 6, rank: 0, over: 0.12, wob: 0.7 }
/** W wide between the legs, H high. pieces: into how many slices its legs come apart. */
export function torii(g, W, H, { hp = Infinity, strokes = 5, plaque = null, name = 'torii', pieces = 1 } = {}) {
  const x = W / 2,
    R = H * 0.058,
    curve = (h) => (u) => h + H * 0.085 * Math.abs(u / (x + R * 4)) ** 2.6,
    lean = R * 0.7,
    more = pieces > 1 ? 3 : 1
  for (const q of [-1, 1])
    g.object({ kind: 'wood', name, hp, solid: { w: R * 2.3, d: R * 2.3, x: q * x, h: H * 0.8 } }, () => {
      const slices = [...Array(pieces + 1).keys()].map((i) => i / pieces)
      g.tube(
        slices.map((u) => [q * (x - lean * u), lerp(-1.2, H * 0.9, u), 0]),
        slices.map((u) => R * (1 - 0.16 * u)),
        'red',
        { seg: 9, lines: 0, cap: false, tone: -0.62 }
      )
      g.lathe(
        [
          [R * 1.45, -1],
          [R * 1.42, H * 0.035],
          [R * 1.16, H * 0.06],
          [R * 1.13, H * 0.12]
        ],
        'ink',
        { x: q * x, seg: 9, tone: 0.95, lines: false }
      )
      for (let i = 0; i < strokes; i++) {
        const a = (i / strokes) * TAU + 0.3,
          c = Math.cos(a) * R * 1.02,
          s = Math.sin(a) * R * 1.02
        g.path(
          [
            [q * x + c, H * 0.12, s],
            [q * (x - lean * 0.5) + c * 0.93, H * 0.5, s * 0.93],
            [q * (x - lean) + c * 0.86, H * 0.88, s * 0.86]
          ],
          RED
        )
      }
    })
  // (nobody drives into a beam up there; the small solid in it is for whatever blows the gate up)
  g.object({ kind: 'wood', name, hp, solid: { w: 1, d: 1, y: H * 0.7, h: 1 } }, () => {
    const lv = (h, X, zz, n = 3) => {
      for (let i = 0; i < n; i++)
        for (const s of [-1, 1])
          g.path(
            [-1, -0.5, 0, 0.5, 1].map((u) => [u * X, h(u * X) + (0.15 + (0.7 * i) / Math.max(1, n - 1)) * H * 0.07, s * zz]),
            RED
          )
    }
    beam(g, x + R * 2.6, () => H * 0.66, H * 0.07, R * 1.1, 'red', -0.62, 6 * more)
    lv(() => H * 0.66, x + R * 2.6, R * 0.58, 2)
    beam(g, x + R * 3.4, curve(H * 0.87), H * 0.07, R * 1.7, 'red', -0.6, 12 * more, 0, R * 0.3)
    lv(curve(H * 0.87), x + R * 3.4, R * 0.88, 2)
    beam(g, x + R * 4.4, curve(H * 0.94), H * 0.05, R * 2.5, 'ink', 0.95, 12 * more, 0, R * 0.9)
    g.box(0, H * 0.73, 0, R * 1.5, H * 0.14, R * 0.9, 'red', { shard: 9, lines: false, tone: -0.6 })
    if (plaque)
      for (const s of [0, Math.PI])
        g.at(0, H * 0.7, 0, s, () => {
          g.box(0, 0, R * 1.3, R * 2.6, H * 0.19, 0.18, 'ink', { shard: 9, tone: 0.95, lines: false })
          g.quad(
            [-R * 1.05, H * 0.015, R * 1.3 + 0.11],
            [R * 1.05, H * 0.015, R * 1.3 + 0.11],
            [R * 1.05, H * 0.175, R * 1.3 + 0.11],
            [-R * 1.05, H * 0.175, R * 1.3 + 0.11],
            'paper',
            { tone: -0.8, shard: 9 }
          )
          kana(g, plaque, H * 0.13, 0, H * 0.03, R * 1.3 + 0.16, { w: 5.5, rank: 0 })
        })
  })
}
export function lantern(g, h) {
  const k = (a) => a.map(([r, y]) => [r * h, y * h]),
    t = g.r.range(-0.05, 0.25)
  g.lathe(
    k([
      [0.3, -0.08],
      [0.3, 0.07],
      [0.12, 0.17],
      [0.1, 0.5],
      [0.29, 0.62],
      [0.29, 0.66]
    ]),
    'stone',
    { seg: 6, rings: [1, 4], tone: t, pen: { w: 1.8 } }
  )
  g.material('lamp', () =>
    g.lathe(
      k([
        [0.19, 0.66],
        [0.19, 0.83]
      ]),
      'straw',
      { seg: 6, lines: false, tone: -0.3, sides: 3 }
    )
  )
  g.lathe(
    k([
      [0.5, 0.86],
      [0.3, 0.93],
      [0.08, 1.005],
      [0.1, 1.06],
      [0, 1.15]
    ]),
    'stone',
    { seg: 6, rings: [0], tone: 0.42, pen: { w: 2.4, rank: 0 } }
  )
}
/** Dry stone wall, L long, H high, leaning back. */
export function stones(g, L, H, { size = 1, batter = 0.2, tone = -0.06, top = true } = {}) {
  const r = g.r,
    rows = Math.max(1, Math.round(H / (size * 0.72))),
    Z = (y) => {
      const t = clamp(y / H)
      return -batter * H * (1.35 * t - 0.35 * t * t)
    }
  g.quad([-L / 2, -0.6, Z(0)], [L / 2, -0.6, Z(0)], [L / 2, H, Z(H)], [-L / 2, H, Z(H)], 'ink', { shard: 9, tone: 0.85 })
  const o0 = g.xf([0, 0, 0]),
    o1 = g.xf([0, batter * 0.9, 1]),
    nl = Math.hypot(o1[0] - o0[0], o1[1] - o0[1], o1[2] - o0[2]),
    nw = [(o1[0] - o0[0]) / nl, (o1[1] - o0[1]) / nl, (o1[2] - o0[2]) / nl]
  let y = -0.4 // dark joints first, then every stone is a patch of paper
  for (let j = 0; j < rows; j++) {
    const y1 = ((j + 1) / rows) * H,
      big = 1.25 - 0.4 * (j / rows)
    let x = -L / 2 - r() * size * 0.5
    while (x < L / 2 - 0.2) {
      const x1 = Math.min(L / 2 + 0.15, x + size * big * (0.7 + 1.1 * r())),
        q = 0.13 * size,
        c = () => (r() - 0.5) * q * 1.6,
        up = r() < 0.16 && j < rows - 1 ? (y1 - y) * 0.45 : 0,
        f = (a, h) => g.xf([clamp(a, -L / 2 - 0.05, L / 2 + 0.15), h, Z(h) + 0.1 + r() * 0.1]),
        A = [
          f(x + q * 0.6 + c(), y + q * 0.5 + c()),
          f((x + x1) / 2, y + q * 0.2 + c() * 0.6),
          f(x1 - q * 0.5 + c(), y + q * 0.6 + c()),
          f(x1 - q * 0.3 + c(), y1 - q * 0.5 + up + c()),
          f((x + x1) / 2 + c(), y1 - q * 0.1 + up),
          f(x + q * 0.5 + c(), y1 - q * 0.7 + up + c())
        ]
      g.piece(A, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5], nw, r() < 0.12 ? 'moss' : 'stone', tone + (r() - 0.3) * 0.34)
      x = x1
    }
    y = y1
  }
  if (top) {
    g.quad([-L / 2, H, Z(H) + 0.25], [L / 2, H, Z(H) + 0.25], [L / 2, H, Z(H) - 1], [-L / 2, H, Z(H) - 1], 'moss', { shard: 9, tone: -0.1 })
    g.line([-L / 2, H, Z(H) + 0.27], [L / 2, H, Z(H) + 0.27], { w: 3.4, rank: 0, over: 0.3, wob: 1.8 })
  }
}
/** Hipped roof with lifted corners over a 2hx by 2hz plan. y eaves, rise, over = overhang, up = lift of the corners, k = how much of the plan is left at the top. */
export function roof(
  g,
  hx,
  hz,
  y,
  rise,
  { over = 1.2, up = 0.7, k = 0.35, tone = 0.55, color = 'roof', n = 4, tiles = 0, edge = 3.6 } = {}
) {
  const P = (side, u, v) => {
      const a = u * 2 - 1,
        ox = hx + over,
        oz = hz + over,
        q = v ** 0.72,
        X = lerp(ox, ox * k, v),
        Z = lerp(oz, oz * (hz < hx ? k * 0.25 : k), v),
        yy = y + rise * (v * 0.45 + 0.55 * v * v) + up * Math.abs(a) ** 3 * (1 - q)
      return side === 0 ? [a * X, yy, Z] : side === 1 ? [X, yy, -a * Z] : side === 2 ? [-a * X, yy, -Z] : [-X, yy, a * Z]
    },
    V = [0, 0.5, 1]
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++)
        g.quad(P(s, i / n, V[j]), P(s, (i + 1) / n, V[j]), P(s, (i + 1) / n, V[j + 1]), P(s, i / n, V[j + 1]), color, {
          shard: 9,
          tone: tone + (j ? -0.08 : 0.06)
        })
    g.path(
      [0, 0.25, 0.5, 0.75, 1].map((u) => P(s, u, 0)),
      { w: edge, rank: 0, over: 0.3, dbl: 0.5 }
    )
    g.path(
      V.map((v) => P(s, 0, v)),
      { w: edge * 0.8, rank: 0, over: 0.15 }
    )
    for (let t = 0; t < tiles; t++) {
      const u = (t + 0.5) / tiles,
        v = g.r() * 0.3
      g.path(
        [P(s, u, v), P(s, u, v + 0.25), P(s, u, Math.min(1, v + 0.55))].map((p) => [p[0], p[1] + 0.05, p[2]]),
        { w: 1.8, rank: 2, over: 0 }
      )
    }
    const A = P(s, 0, 0),
      B = P(s, 1, 0),
      c = 0.55
    g.quad([A[0] * c, y - 0.05, A[2] * c], [B[0] * c, y - 0.05, B[2] * c], B, A, 'ink', { shard: 9, tone: 0.95 })
  }
  if (k > 0.02) g.quad(P(0, 0, 1), P(0, 1, 1), P(2, 0, 1), P(2, 1, 1), color, { shard: 9, tone })
}
/** Storey k of a pagoda of five, H metres high: how high its floor lies, half its width, its height, and how far up it is (0 to 1). */
export const storey = (H, k) => {
  const at = (i) => ((H * 0.76) / 5) * lerp(1.05, 0.9, i / 4)
  let y = 1
  for (let i = 0; i < k; i++) y += at(i)
  return { y, hw: lerp(4.6, 2.5, k / 4), h: at(k), t: k / 4 }
}
const lid = (g, { hw, h, t }, y) =>
  roof(g, hw, hw, y, h * 0.46, { over: lerp(3.5, 2.5, t), up: lerp(1.5, 1.2, t), k: 0.42, tone: 0.75, edge: 5 })
/** What it stands on. */
export const pagodaFoot = (g) => g.box(0, -3, 0, 15, 4, 15, 'stone', { shard: 5, tone: 0.1, pen: { w: 3, rank: 0 } })
/** One storey, its floor at 0, with its roof; the last one without: that one is a hat. */
export function pagodaStorey(g, H, k) {
  const S = storey(H, k),
    { hw, h } = S
  g.box(0, 0, 0, hw * 2, h * 0.62, hw * 2, 'paper', { shard: 9, tone: -0.25, pen: { w: 2.6, rank: 0 } })
  for (let s = 0; s < 4; s++)
    g.at(0, 0, 0, (s * TAU) / 4, () => {
      for (const u of [-0.55, 0, 0.55]) g.line([u * hw, 0, hw + 0.05], [u * hw, h * 0.6, hw + 0.05], { w: 2.6, rank: 1, over: 0 })
      g.quad(
        [-hw * 0.22, 0, hw + 0.06],
        [hw * 0.22, 0, hw + 0.06],
        [hw * 0.22, h * 0.45, hw + 0.06],
        [-hw * 0.22, h * 0.45, hw + 0.06],
        'ink',
        { shard: 9, tone: 0.9 }
      )
      g.path(
        [
          [-hw - 0.7, h * 0.1, hw + 0.7],
          [hw + 0.7, h * 0.1, hw + 0.7]
        ],
        { w: 3, rank: 1, over: 0.2, ...(k === 2 ? { color: 1 } : {}) }
      )
    })
  if (k < 4) lid(g, S, h * 0.6)
}
/** The top roof and its spire, the eaves at 0. */
export function pagodaHat(g, H) {
  const S = storey(H, 4),
    y = S.h * 0.4
  lid(g, S, 0)
  g.tube(
    [
      [0, y - 0.4, 0],
      [0.1, y + H * 0.13, 0],
      [0, y + H * 0.24, 0]
    ],
    [0.32, 0.2, 0.08],
    'ink',
    { seg: 5, lines: 0, tone: 1 }
  )
  for (let k = 0; k < 6; k++)
    g.lathe(
      [
        [0.95 - k * 0.1, y + 1.2 + k * 0.62],
        [0.95 - k * 0.1, y + 1.42 + k * 0.62]
      ],
      'ink',
      { seg: 7, lines: false, tone: 1 }
    )
}
/** All of it in one piece, its foot at 0. Returns how high it is. */
export function pagoda(g, H) {
  const top = storey(H, 4),
    y = top.y + top.h * 0.6
  pagodaFoot(g)
  for (let k = 0; k < 5; k++) g.at(0, storey(H, k).y, 0, 0, () => pagodaStorey(g, H, k))
  g.at(0, y, 0, 0, () => pagodaHat(g, H))
  return top.y + top.h + H * 0.24
}
const slats = (g, x0, x1, y0, y1, z, step, o) => {
  const n = Math.round((x1 - x0) / step)
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n)
    g.line([x, y0, z], [x + (g.r() - 0.5) * 0.03, y1, z], { w: 2.4, rank: i % 2 ? 2 : 1, over: 0.03, ...o })
  }
}
export function noren(g, x, y, w, h, color, n = 4, tone = 0.1) {
  g.material('cloth', () => {
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + (i / n) * w + 0.02,
        b = x - w / 2 + ((i + 1) / n) * w - 0.03,
        d = g.r.range(0.02, 0.14)
      g.quad([a, y - h, 0.1 + d], [b, y - h * g.r.range(0.94, 1.03), 0.1 + d], [b, y, 0.08], [a, y, 0.08], color, {
        both: true,
        shard: 9,
        tone
      })
      g.line([a, y - h, 0.12 + d], [a, y, 0.1], { w: 1.4, rank: 2 })
    }
  })
  g.line([x - w / 2 - 0.2, y, 0.08], [x + w / 2 + 0.2, y, 0.08], { w: 3, rank: 1 })
}
/** A town house on the village street: W wide, D deep, front at z = 0. Two floors, each bay breaks by itself. */
export function machiya(g, W, D, { two = true, mark: sign = null, cloth = 'indigo', lit = false } = {}) {
  const r = g.r,
    h1 = r.range(2.7, 3.1),
    h2 = two ? r.range(2.1, 2.7) : 0,
    H = h1 + h2,
    bw = W / 2,
    low = []
  g.wonk(
    {
      h: H,
      lean: [r.range(-0.5, 0.5), r.range(0.2, 0.75)],
      bulge: r.range(-0.02, 0.05),
      taper: r.range(-0.12, -0.03),
      twist: r.range(-0.04, 0.04)
    },
    () => {
      for (let b = 0; b < 2; b++) {
        const x = (b - 0.5) * bw,
          door = b === (sign ? 0 : 1)
        low[b] = g.object({ kind: 'wood', hp: 7, drag: 0.12, name: 'town house', solid: { w: bw, d: D, x, z: -D / 2, h: h1 } }, () => {
          g.quad([x - bw / 2, 0, 0], [x + bw / 2, 0, 0], [x + bw / 2, h1, 0], [x - bw / 2, h1, 0], 'paper', { shard: 1.7, tone: -0.1 })
          const sx = b ? 1 : -1
          g.quad(
            ...(b
              ? [
                  [x + bw / 2, 0, 0],
                  [x + bw / 2, 0, -D],
                  [x + bw / 2, h1, -D],
                  [x + bw / 2, h1, 0]
                ]
              : [
                  [x - bw / 2, 0, -D],
                  [x - bw / 2, 0, 0],
                  [x - bw / 2, h1, 0],
                  [x - bw / 2, h1, -D]
                ]),
            'wood',
            { shard: 2.6, tone: 0.12 }
          )
          g.quad([x + bw / 2, 0, -D], [x - bw / 2, 0, -D], [x - bw / 2, h1, -D], [x + bw / 2, h1, -D], 'paper', { shard: 3 })
          g.line([(sx * W) / 2, 0, 0.03], [(sx * W) / 2, h1, 0.03], { w: 4.4, rank: 0, over: 0.1 })
          if (!b) g.line([0, 0, 0.03], [0, h1, 0.03], { w: 3.6, rank: 1 })
          if (door) {
            g.quad([x - 0.9, 0, 0.03], [x + 0.9, 0, 0.03], [x + 0.9, 2.1, 0.03], [x - 0.9, 2.1, 0.03], 'ink', {
              shard: 1.2,
              tone: lit ? 0.2 : 0.85
            })
            noren(g, x, 2.25, 2.1, 0.95, cloth)
          } else {
            g.quad([x - bw * 0.42, 0.5, 0.03], [x + bw * 0.42, 0.5, 0.03], [x + bw * 0.42, 2.2, 0.03], [x - bw * 0.42, 2.2, 0.03], 'wood', {
              shard: 9,
              tone: 0.2
            })
            slats(g, x - bw * 0.42, x + bw * 0.42, 0.45, 2.25, 0.07, 0.24)
          }
          g.line([x - bw / 2, 0.35, 0.05], [x + bw / 2, 0.35, 0.05], { w: 2.4, rank: 1 })
        })
        if (two)
          g.object(
            { kind: 'paper', hp: 6, on: low[b], drag: 0.06, name: 'town house', solid: { w: bw, d: D, x, z: -D / 2, y: h1, h: h2 } },
            () => {
              const y = h1
              g.quad([x - bw / 2, y, 0], [x + bw / 2, y, 0], [x + bw / 2, y + h2, 0], [x - bw / 2, y + h2, 0], 'paper', {
                shard: 1.7,
                tone: -0.2
              })
              g.quad(
                ...(b
                  ? [
                      [x + bw / 2, y, 0],
                      [x + bw / 2, y, -D],
                      [x + bw / 2, y + h2, -D],
                      [x + bw / 2, y + h2, 0]
                    ]
                  : [
                      [x - bw / 2, y, -D],
                      [x - bw / 2, y, 0],
                      [x - bw / 2, y + h2, 0],
                      [x - bw / 2, y + h2, -D]
                    ]),
                'paper',
                { shard: 2.6 }
              )
              g.line([((b ? 1 : -1) * W) / 2, y, 0.03], [((b ? 1 : -1) * W) / 2, y + h2, 0.03], { w: 4, rank: 0 })
              const a = bw * 0.36
              g.quad(
                [x - a, y + 0.75, 0.04],
                [x + a, y + 0.75, 0.04],
                [x + a, y + h2 - 0.35, 0.04],
                [x - a, y + h2 - 0.35, 0.04],
                'straw',
                { shard: 9, tone: -0.35 }
              )
              slats(g, x - a, x + a, y + 0.7, y + h2 - 0.3, 0.08, bw * 0.12, { w: 2 })
              g.line([x - a - 0.15, y + 0.72, 0.1], [x + a + 0.15, y + 0.72, 0.1], { w: 3, rank: 1 })
            }
          )
      }
      const slope = (y0, h, z0, z1, over, tone, name, on) =>
        g.object({ kind: 'stone', hp: 6, on, solid: false, name }, () => {
          const X = W / 2 + over
          g.material('roof', () => {
            g.quad([-X, y0, z0], [X, y0, z0], [X, y0 + h, z1], [-X, y0 + h, z1], 'roof', { shard: 2.4, tone, both: true })
          })
          g.line([-X, y0, z0 + 0.03], [X, y0, z0 + 0.03], { w: 5, rank: 0, over: 0.2, dbl: 0.5 })
          for (let i = 0, n = Math.round(W * 1.7); i < n; i++) {
            const x = lerp(-X, X, (i + 0.5) / n),
              t = r() * 0.4,
              u = t + 0.25 + 0.35 * r()
            g.line([x, lerp(y0, y0 + h, t) + 0.05, lerp(z0, z1, t)], [x, lerp(y0, y0 + h, u) + 0.05, lerp(z0, z1, u)], {
              w: 2,
              rank: 2,
              over: 0
            })
          }
        })
      if (two) slope(h1 - 0.25, 0.6, 1.25, -0.05, 0.25, 0.35, 'eaves', low[1])
      const y = H - 0.15,
        rh = r.range(1.7, 2.5)
      g.object({ kind: 'stone', hp: 6, on: low[0], solid: false, name: 'roof' }, () => {
        const X = W / 2 + 0.55
        g.material('roof', () => {
          g.quad([-X, y, 1.15], [X, y, 1.15], [X, y + rh, -D / 2], [-X, y + rh, -D / 2], 'roof', { shard: 2.6, tone: 0.42 })
          g.quad([X, y, -D - 0.8], [-X, y, -D - 0.8], [-X, y + rh, -D / 2], [X, y + rh, -D / 2], 'roof', { shard: 3.4, tone: 0.3 })
          g.quad([-X, y - 0.04, -0.1], [X, y - 0.04, -0.1], [X, y - 0.04, 1.12], [-X, y - 0.04, 1.12], 'ink', { shard: 9, tone: 0.95 })
        })
        for (const q of [-1, 1]) {
          g.face(
            q > 0
              ? [
                  [W / 2, y, 0],
                  [W / 2, y, -D],
                  [W / 2, y + rh * 0.92, -D / 2]
                ]
              : [
                  [-W / 2, y, -D],
                  [-W / 2, y, 0],
                  [-W / 2, y + rh * 0.92, -D / 2]
                ],
            'paper',
            { shard: 4 }
          )
          g.line([q * X, y, 1.15], [q * X, y + rh, -D / 2], { w: 4.6, rank: 0, over: 0.15 })
        }
        g.line([-X, y, 1.2], [X, y, 1.2], { w: 5.5, rank: 0, over: 0.3, dbl: 0.6 })
        mark(
          g,
          [
            [-X - 0.45, y + rh + 0.42, -D / 2],
            [-X * 0.6, y + rh + 0.12, -D / 2],
            [X * 0.6, y + rh + 0.1, -D / 2],
            [X + 0.45, y + rh + 0.45, -D / 2]
          ],
          0.42,
          { dry: 0.2, m: 6, strips: 2 }
        )
        for (let i = 0, n = Math.round(W * 1.5); i < n; i++) {
          const x = lerp(-X, X, (i + 0.5) / n),
            t = r() * 0.45,
            u = t + 0.2 + 0.3 * r(),
            f = (q) => [x, lerp(y, y + rh, q) + 0.05, lerp(1.15, -D / 2, q)]
          g.line(f(t), f(u), { w: 2.2, rank: 2, over: 0 })
        }
      })
      if (sign)
        g.object({ kind: 'wood', hp: 3, on: low[0], solid: false, name: 'shop sign' }, () => {
          g.at(W * 0.32, h1 + 0.1, 0.75, 0, () => {
            g.box(0, 0, 0, 1.15, 2, 0.14, 'paper', { shard: 9, tone: -0.4, pen: { w: 3.4, rank: 0 } })
            kana(g, sign, 1.0, 0, 0.8, 0.1, { w: 4 })
            g.at(0, 0.2, 0.1, 0, () => {
              for (let i = 0; i < 4; i++) g.line([-0.24, 0.08 + i * 0.12, 0.02], [0.24, 0.08 + i * 0.12, 0.02], { color: 1, w: 4, rank: 1 })
            })
          })
        })
    }
  )
  return low
}
export function banner(g, H, { color = 'paper', sign = 'toge', ink = {}, red = false } = {}) {
  g.object({ kind: 'cloth', hp: 1, drag: 0.01, name: 'banner', solid: { w: 0.4, d: 0.4 } }, () => {
    g.tube(
      [
        [0, 0, 0],
        [0.05, H * 0.6, 0],
        [0.15, H, 0]
      ],
      [0.07, 0.055, 0.035],
      'bark',
      { seg: 4, lines: 1, tone: 0.8 }
    )
    g.line([0.1, H * 0.97, 0], [1.25, H * 0.965, 0.02], { w: 3, rank: 1 })
    g.material('cloth', () =>
      g.sheet((u, v) => [0.16 + u * 1.02, H * 0.96 - v * H * 0.72, 0.1 * Math.sin(v * 5 + u * 2)], 2, 6, color, {
        tone: red ? -0.05 : -0.4,
        lu: [0, 1],
        lv: [0, 1],
        pen: { w: 2.2, rank: 1, over: 0 }
      })
    )
    for (const s of [0.09, -0.09]) kana(g, sign, 0.9, 0.66, H * 0.72, s, { w: 4.6, rank: 1, ...ink })
    for (let k = 0; k < 3; k++)
      g.path(
        [
          [0.45, H * (0.6 - k * 0.1), 0.12],
          [0.7, H * (0.57 - k * 0.1), 0.12],
          [0.95, H * (0.6 - k * 0.1), 0.12]
        ],
        { w: 4, rank: 1, over: 0, ...ink }
      )
    if (!red)
      g.at(0.66, H * 0.28, 0.14, 0, () => {
        for (let k = 0; k < 5; k++) g.line([-0.26, k * 0.12, 0], [0.26, k * 0.12, 0], { color: 1, w: 4.5, rank: 1, over: 0.02 })
      })
  })
}
export { beam }
