// Masonry, tents, flags and ribbons with writing on them, as people drew them who had seen a castle, but not the rules of perspective: towers grow wider toward the top, and whatever stands behind stands higher.
import { clamp, TAU } from '../../core/math.js'
import { DIAPER, GOLD, INK, LAID, LIFE, PLAIN, SAMITE, SKIN } from '../../ink/gold.js'
import { alive, ball, cloth, lines, path, pipe, puff, ring, turnery } from './shapes.js'
import { swept, textura } from './script.js'

/** Lettering that lies on something: small black-letter, one flat piece for every stroke of the quill. x y: the middle of the line ('l': its left end), size: height of an m. color: null for ink. */
export function write(g, text, x, y, z, size, { align = 'c', color = null, back = false } = {}) {
  const t = textura(text),
    k = size / 4,
    x0 = x - (align === 'c' ? (t.width * k) / 2 : 0)
  g.material(color === null ? INK : PLAIN, () => {
    for (const s of t.strokes)
      for (let i = 1; i < s.length; i++) {
        const P = swept(s[i - 1], s[i]).map(([a, b]) => [x0 + a * k, y + b * k, z])
        if (back) P.reverse()
        const W = P.map((p) => g.xf(p)),
          n = g.xf([P[0][0], P[0][1], z + (back ? -1 : 1)])
        g.piece(W, [0, 1, 2, 0, 2, 3], [n[0] - W[0][0], n[1] - W[0][1], n[2] - W[0][2]], color ?? 'white', 0)
      }
  })
  return t.width * k
}
export const wide = (text, size) => (textura(text).width * size) / 4

/** A ribbon with something written on it, rolled up at both ends: how everybody in a margin talks. In the XY plane, its middle at 0,0. size: height of an m. */
export function ribbon(
  g,
  text,
  { size = 1, color = 'vellum', ink = null, wave = 0.5, both = true, name = 'SCHEDULA', solid = false, hp = 1.5, ...o } = {}
) {
  const W = wide(text, size) + size * 3,
    H = size * 2.5,
    bend = (x) => [size * wave * Math.sin((x / W) * 7.4 + 0.6), size * wave * 0.9 * Math.cos((x / W) * 7.4 + 0.6)],
    n = clamp(Math.round(W / size), 8, 20),
    L = []
  // from the left end: rolled up, then along, then rolled up again
  for (let i = 0; i <= 6; i++) {
    const a = (1 - i / 6) * 5.2,
      r = size * (0.62 - 0.4 * (1 - i / 6)),
      [dy, dz] = bend(-W / 2)
    L.push([-W / 2 - Math.sin(a) * r, dy, dz - r + Math.cos(a) * r])
  }
  for (let i = 1; i < n; i++) L.push([-W / 2 + (W * i) / n, ...bend(-W / 2 + (W * i) / n)])
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * 5.2,
      r = size * (0.62 - 0.4 * (i / 6)),
      [dy, dz] = bend(W / 2)
    L.push([W / 2 + Math.sin(a) * r, dy, dz - r + Math.cos(a) * r])
  }
  const m = L.length - 1,
    f = (u, v) => {
      const q = L[Math.round(u * m)]
      return [q[0], q[1] + (v - 0.5) * H, q[2]]
    }
  return g.object({ kind: 'paper', hp, solid, name, detail: 0, drag: 0.01, ...o }, () => {
    g.material(color === 'vellum' ? SKIN : 0, () =>
      g.sheet(f, m, 1, color, { both: true, lu: [0, 1], lv: [0, 1], pen: { w: 1.7, rank: 0, over: 0 } })
    )
    for (const q of both ? [1, -1] : [1])
      g.wonk(
        ([x, y, z]) => {
          const [dy, dz] = bend(x)
          return [x, y + dy, z + dz]
        },
        () => g.at({ yaw: q > 0 ? 0 : Math.PI }, () => write(g, text, 0, -size * 0.45, size * 0.09, size, { color: ink }))
      )
  })
}

/** Straight-sided tower on n sides that widens toward the top. prof: [[radius, height], ...]. Every side is flat, so that light falls on it in planes. */
export function sided(g, prof, color, n = 8, { a0 = 0.3927, tone = 0, pen, edges = true, rings = [], x = 0, z = 0, cols } = {}) {
  const at = (r, y, i) => [x + r * Math.sin(a0 + (i / n) * TAU), y, z + r * Math.cos(a0 + (i / n) * TAU)]
  for (let j = 0; j < prof.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [prof[j], prof[j + 1]],
        c = cols ? cols[i % cols.length] : color,
        A = at(a[0], a[1], i),
        B = at(a[0], a[1], i + 1),
        C = at(b[0], b[1], i + 1),
        D = at(b[0], b[1], i)
      if (b[0] < 1e-3) g.face([A, B, D], c, { shard: 99, tone })
      else if (a[0] < 1e-3) g.face([A, C, D], c, { shard: 99, tone })
      else g.quad(A, B, C, D, c, { shard: 99, tone })
      if (edges) g.line(A, D, { w: 1.4, rank: 1, over: 0.02, ...pen })
    }
  for (const j of rings)
    g.path(
      [...Array(n).keys()].map((i) => at(prof[j][0], prof[j][1], i)),
      { closed: true, over: 0, w: 1.7, rank: 0, ...pen }
    )
}
/** A slit of a window with a pointed top, dark inside. */
export const lancet = (g, x, y, z, w, h) =>
  g.material(INK, () => {
    const P = path(
      `M${x - w / 2} ${y} L${x - w / 2} ${y + h * 0.55} Q${x - w / 2} ${y + h * 0.85} ${x} ${y + h} Q${x + w / 2} ${y + h * 0.85} ${x + w / 2} ${y + h * 0.55} L${x + w / 2} ${y}`,
      2
    )
    g.face(P.map(([a, b]) => [a, b, z]).reverse(), 'white', { shard: 99 })
  })
/** A flag that streams from the top of its pole. kind: 'pennon' (one point), 'banner' (two tails). */
export function flag(g, x, y, z, h, color, { len = h * 0.9, sign = null, yaw = 0, pole = true } = {}) {
  g.at({ x, y, z, yaw }, () => {
    if (pole)
      g.object({ kind: 'wood', solid: false, hp: 1e9, detail: 1 }, () => g.line([0, 0, 0], [0, h * 1.5, 0], { w: 2, rank: 0, over: 0 }))
    g.at(0, h * 0.75, 0, 0, () =>
      alive(g, LIFE.flutter, () =>
        g.object({ kind: 'cloth', solid: false, hp: 1e9, detail: 1 }, () => {
          const n = 5,
            f = (u, v) => [u * len, (v - 0.5) * h * 0.7 * (1 - u * 0.62) + h * 0.35, 0]
          g.sheet(f, n, 2, color, { both: true, lu: [0], lv: [0, 1], pen: { w: 1.6, rank: 1, over: 0 } })
          if (sign)
            g.material(GOLD, () =>
              g.face(
                ring(len * 0.27, h * 0.35, h * 0.14, h * 0.14, 7).map(([a, b]) => [a, b, 0.05]),
                'white',
                { shard: 99, both: true }
              )
            )
        })
      )
    )
  })
}
/**
 * A tower. r: its foot, h: up to the battlements. top: 'cone' | 'crown' | 'both'. flare: how much wider it is at the top. hp: Infinity never falls.
 */
export function tower(
  g,
  r,
  h,
  {
    wall = 'stone',
    roof = 'red',
    top = 'cone',
    flare = 0.22,
    lean = [0, 0],
    n = 8,
    hp = 11,
    drag = 0.16,
    name = 'TURRIS',
    windows = 2,
    door = false,
    on = 0,
    flagCol = null,
    group,
    tall = 1.5,
    solid = true
  } = {}
) {
  let id
  g.wonk({ h, lean }, () => {
    id = g.object({ kind: 'stone', hp, drag, name, on, group, detail: 0, solid: solid && { w: r * 1.75, d: r * 1.75 } }, () => {
      const R = r * (1 + flare)
      sided(
        g,
        [
          [r * 1.08, 0],
          [r * 1.02, h * 0.06],
          [r * (1 + flare * 0.45), h * 0.55],
          [R, h]
        ],
        wall,
        n,
        { rings: [1, 3] }
      )
      // courses of stone: a few, here and there
      for (let i = 0; i < 9; i++) {
        const a = g.r() * TAU,
          y = h * (0.1 + 0.8 * g.r()),
          q = r * (1 + (flare * y) / h) * 0.97,
          s = 0.16 + 0.1 * g.r()
        g.path(
          [-s, 0, s].map((d) => [Math.sin(a + d) * q, y, Math.cos(a + d) * q]),
          { w: 1, rank: 2, over: 0 }
        )
      }
      for (let i = 0; i < windows; i++)
        for (const a of [0, 2.1, -2.1]) {
          const y = h * (0.42 + (0.4 * i) / Math.max(1, windows))
          g.at({ yaw: a }, () => lancet(g, 0, y, r * (1 + (flare * y) / h) * 0.965 + 0.05, r * 0.32, h * 0.13))
        }
      if (door) lancet(g, 0, 0, r * 1.0 + 0.08, r * 0.8, h * 0.26)
      // the battlements stand out on corbels
      sided(
        g,
        [
          [R, h],
          [R * 1.24, h + r * 0.32],
          [R * 1.26, h + r * 0.75]
        ],
        wall,
        n,
        { tone: -0.12, rings: [1, 2] }
      )
      if (top !== 'cone')
        for (let i = 0; i < n; i++) {
          const a = 0.3927 + ((i + 0.5) / n) * TAU
          g.at({ x: Math.sin(a) * R * 1.14, y: h + r * 0.75, z: Math.cos(a) * R * 1.14, yaw: a }, () =>
            g.box(0, 0, 0, R * 0.46, r * 0.42, R * 0.16, wall, { shard: 99, tone: -0.1, pen: { w: 1.3, rank: 1, over: 0.02 } })
          )
        }
      else
        g.face(
          [...Array(n).keys()].map((i) => [
            Math.sin(0.3927 + (i / n) * TAU) * R * 1.26,
            h + r * 0.75,
            Math.cos(0.3927 + (i / n) * TAU) * R * 1.26
          ]),
          wall,
          { shard: 99 }
        )
    })
    if (top !== 'crown') {
      const R = r * (1 + flare) * (top === 'both' ? 0.95 : 1.42),
        y = h + r * (top === 'both' ? 0.95 : 0.72),
        H = r * 2 * tall
      const top1 = g.at(0, y, 0, 0, () =>
        g.object(
          { kind: 'wood', hp: hp === Infinity ? Infinity : 6, on: id, group, drag: 0.05, solid: false, name: 'TECTUM', detail: 0 },
          () => {
            sided(
              g,
              [
                [R * 0.62, 0], // from here to the eaves it is seen from below
                [R, 0],
                [R * 0.52, H * 0.42],
                [0, H]
              ],
              roof,
              n,
              { rings: [1], pen: { w: 1.5 } }
            )
            for (let i = 0; i < 12; i++) {
              const a = g.r() * TAU,
                t = 0.1 + 0.6 * g.r(),
                q = R * (1 - t) * (1 - t * 0.25) + 0.05,
                s = 0.13
              g.path(
                [
                  [-s, 0.35],
                  [0, 0],
                  [s, 0.35]
                ].map(([d, e]) => [Math.sin(a + d) * q, H * t + e * r * 0.3, Math.cos(a + d) * q]),
                { w: 1, rank: 2, over: 0 }
              )
            }
            g.material(GOLD, () => ball(g, 0, H + r * 0.16, 0, r * 0.2, r * 0.2, r * 0.2, 'white', { seg: 7 }))
          }
        )
      )
      if (flagCol && top1) flag(g, 0, y + H + r * 0.3, 0, r * 1.1, flagCol, { len: r * 1.7, sign: true })
    } else if (flagCol) flag(g, 0, h + r * 0.75, 0, r * 1.4, flagCol, { len: r * 2, sign: true })
  })
  return id
}
/** A length of wall with teeth, along X. */
export function rampart(g, w, h, d, { wall = 'stone', hp = 11, drag = 0.15, name = 'MURUS', on = 0, group, solid = true, brick = 8 } = {}) {
  return g.object({ kind: 'stone', hp, drag, name, on, group, detail: 0, solid }, () => {
    g.box(0, 0, 0, w, h, d, wall, { shard: 6, pen: { w: 1.6, rank: 0 } })
    const n = Math.max(2, Math.round(w / 2.2))
    for (let i = 0; i < n; i++)
      for (const q of d > 1.6 ? [1, -1] : [0])
        g.box(((i + 0.5) / n - 0.5) * w, h, q * (d / 2 - 0.3), (w / n) * 0.56, 1.1, 0.6, wall, {
          shard: 99,
          tone: -0.08,
          pen: { w: 1.3, rank: 1 }
        })
    for (let i = 0; i < brick; i++) {
      const x = (g.r() - 0.5) * w * 0.86,
        y = (0.1 + 0.8 * g.r()) * h,
        s = 0.5 + g.r() * 0.5
      for (const q of [1, -1])
        g.path(
          [
            [x - s, y, q * (d / 2 + 0.03)],
            [x + s, y, q * (d / 2 + 0.03)],
            [x + s, y - 0.55, q * (d / 2 + 0.03)]
          ],
          { w: 1, rank: 2, over: 0.03 }
        )
    }
  })
}
/** A pavilion: striped sides, a striped roof like an onion, a flag. */
export function tent(g, r, h, a = 'red', b = 'white', { hp = 3, name = 'PAPILIO', flagCol = 'blue' } = {}) {
  const id = g.object({ kind: 'cloth', hp, drag: 0.04, name, detail: 0, solid: { w: r * 1.7, d: r * 1.7 } }, () => {
    sided(
      g,
      [
        [r * 1.12, 0],
        [r, h * 0.5]
      ],
      a,
      10,
      { cols: [a, b], rings: [0, 1] }
    )
    sided(
      g,
      [
        [r * 1.16, h * 0.46],
        [r * 1.1, h * 0.56],
        [r * 0.5, h * 0.8],
        [r * 0.12, h]
      ],
      a,
      10,
      { cols: [b, a], rings: [0] }
    )
    lancet(g, 0, 0, r * 1.09, r * 0.7, h * 0.42)
    g.material(GOLD, () => ball(g, 0, h + 0.2, 0, r * 0.13, r * 0.13, r * 0.13, 'white', { seg: 7 }))
  })
  if (flagCol) flag(g, 0, h + 0.3, 0, r * 0.5, flagCol, { len: r * 0.9 })
  return id
}
/** Striped post with a gold knob. */
export function post(g, h, r = 0.22, a = 'red', b = 'white', o = {}) {
  return g.object({ kind: 'wood', hp: 3, drag: 0.01, name: 'PALUS', ...o }, () => {
    const n = 6
    for (let i = 0; i < n; i++)
      turnery(
        g,
        [
          [r, (h * i) / n],
          [r, (h * (i + 1)) / n]
        ],
        i % 2 ? b : a,
        { seg: 6 }
      )
    g.material(GOLD, () => ball(g, 0, h + r, 0, r * 1.5, r * 1.5, r * 1.5, 'white', { seg: 7 }))
  })
}
/** A shield with a device on it, standing in the XY plane. device: fn(g) drawn just in front. */
export function shield(g, s, color, { device = null, diaper = false, thick = 0.12, second = null } = {}) {
  const P = path('M-.5 .55 L.5 .55 L.5 .05 C.5 -.35 .2 -.55 0 -.68 C-.2 -.55 -.5 -.35 -.5 .05Z', 4).map(([x, y]) => [x * s, y * s])
  g.material(diaper ? DIAPER : 0, () => puff(g, P, color, { t: thick * s, thin: true, pen: { w: 1.9, rank: 0 } }))
  if (second)
    for (const q of [1, -1])
      g.quad(
        [-0.47 * s, -0.02 * s, q * thick * s * 1.05],
        [0.47 * s, -0.02 * s, q * thick * s * 1.05],
        [0.47 * s, 0.17 * s, q * thick * s * 1.05],
        [-0.47 * s, 0.17 * s, q * thick * s * 1.05],
        second,
        { shard: 99, both: true }
      )
  if (device) for (const q of [0, Math.PI]) g.at({ yaw: q, z: q ? -thick * s * 1.1 : thick * s * 1.1 }, () => device(g))
}
/** A crown, open, with balls on its points. */
export function crown(g, r, h, { n = 5 } = {}) {
  g.material(GOLD, () => {
    const P = []
    for (let i = 0; i <= n * 2; i++) P.push([(i / (n * 2)) * TAU, i % 2 ? h : h * 0.5])
    for (let i = 0; i < P.length - 1; i++) {
      const at = ([a, y], k) => [Math.sin(a) * r * (0.92 + 0.22 * (y / h)) * k, y, Math.cos(a) * r * (0.92 + 0.22 * (y / h)) * k],
        A = at([P[i][0], 0], 1),
        B = at([P[i + 1][0], 0], 1)
      g.quad(A, B, at(P[i + 1], 1), at(P[i], 1), 'white', { shard: 99, both: true })
      g.line(at(P[i], 1), at(P[i + 1], 1), { w: 1.5, rank: 1, over: 0 })
    }
    for (let i = 1; i < P.length; i += 2)
      ball(g, Math.sin(P[i][0]) * r * 1.14, h * 1.08, Math.cos(P[i][0]) * r * 1.14, r * 0.14, r * 0.14, r * 0.14, 'white', { seg: 5 })
  })
  g.circle([0, 0.02, 0], r * 0.94, { w: 1.6, rank: 1, over: 0, seg: 10 })
}
export { alive, ball, cloth, GOLD, INK, DIAPER, SKIN, PLAIN, LAID, LIFE, SAMITE, lines, path, pipe, puff, ring, turnery }
