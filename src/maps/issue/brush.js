// What a comic is made of: fat letters with a black side, speech balloons, captions, bursts, sheets of card. All drawn standing on y = 0 unless it says otherwise, facing +Z.
import { STUFF } from '../../ink/dots.js'
import { layout } from '../../kit/letters.js'
import { TAU } from '../../core/math.js'
export const ONE = { shard: 9 },
  BOTH = { shard: 9, both: true }
export const rect = (g, x0, y0, x1, y1, z, c, o = ONE) => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, o)
export const outline = (x0, y0, x1, y1, z) => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z]
]
/** A line of flat pigment, never shaded: card, paper, letters. */
export const flat = (g, fn) => g.material(STUFF.flat, fn)
export const card = (g, fn) => g.material(STUFF.card, fn)
export const black = (g, fn) => g.material(STUFF.black, fn)

/** The two edges of a stroke h to either side of a line of points, with proper corners. loop: it ends where it began */
function sides(P, h, loop) {
  const n = P.length,
    L = [],
    R = [],
    unit = (a, b) => {
      const x = b[0] - a[0],
        y = b[1] - a[1],
        l = Math.hypot(x, y) || 1
      return [x / l, y / l]
    }
  for (let i = 0; i < n; i++) {
    const a = P[i ? i - 1 : loop ? n - 2 : 0],
      b = P[i],
      c = P[i < n - 1 ? i + 1 : loop ? 1 : n - 1],
      u = i || loop ? unit(a, b) : unit(b, c),
      v = i < n - 1 || loop ? unit(b, c) : u
    let mx = -u[1] - v[1],
      my = u[0] + v[0]
    const l = Math.hypot(mx, my) || 1
    mx /= l
    my /= l
    const k = Math.min(1.9, 1 / Math.max(0.35, mx * -v[1] + my * v[0])) * h
    L.push([b[0] + mx * k, b[1] + my * k])
    R.push([b[0] - mx * k, b[1] - my * k])
  }
  return [L, R]
}
/**
 * Fat letters cut out of something thick. x: middle of the line, y: its foot. size: height of a capital. o: { fat: thickness of a stroke as a share of size, deep: metres, color, side: colour of the edges, track, slant, each(ch, x, width, draw): how to wrap every letter (default: draw), wobble: how much each letter dances }
 * The outline comes from the page itself; the sides are dark because the light does not reach them.
 */
export function fat(g, text, x, y, z, size, o = {}) {
  const {
      fat: f = 0.2,
      deep = size * 0.22,
      color = 0xffff00,
      side = color,
      track = 1.5,
      slant = 0.04,
      align = 'c',
      each,
      wobble = 0,
      back = true
    } = o,
    h = (f * size) / 2,
    all = [...text].map((ch) => ({ ch, ...layout(ch, { slant }) })),
    adv = (q) => (q.ch === ' ' ? 0.5 : q.width + f + track * 0.06) * size,
    W = all.reduce((a, q) => a + adv(q), 0)
  let u = x - (align === 'c' ? W / 2 : align === 'r' ? W : 0)
  all.forEach((q, i) => {
    const w = adv(q)
    if (q.ch !== ' ') {
      const draw = (gg) => {
        for (const s of q.strokes) {
          const P = s.map(([a, b]) => [(a - q.width / 2) * size, (f / 2 + b * (1 - f)) * size]),
            m = P.length - 1,
            loop = m > 2 && Math.hypot(P[0][0] - P[m][0], P[0][1] - P[m][1]) < size * 0.05
          if (loop) P[m] = P[0]
          else {
            const cut = (a, b) => {
              const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
              return [a[0] + ((a[0] - b[0]) / l) * h * 0.9, a[1] + ((a[1] - b[1]) / l) * h * 0.9]
            }
            const a = cut(P[0], P[1]),
              b = cut(P[m], P[m - 1])
            P[0] = a
            P[m] = b
          }
          const [L, R] = sides(P, h, loop),
            z0 = -deep / 2,
            z1 = deep / 2
          for (let k = 0; k < m; k++) {
            const a = L[k],
              b = L[k + 1],
              c = R[k + 1],
              d = R[k]
            gg.quad([d[0], d[1], z1], [c[0], c[1], z1], [b[0], b[1], z1], [a[0], a[1], z1], color, ONE)
            if (back) gg.quad([a[0], a[1], z0], [b[0], b[1], z0], [c[0], c[1], z0], [d[0], d[1], z0], color, ONE)
            gg.quad([a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0], [a[0], a[1], z0], side, ONE)
            gg.quad([c[0], c[1], z1], [d[0], d[1], z1], [d[0], d[1], z0], [c[0], c[1], z0], side, ONE)
          }
          if (!loop)
            for (const [a, b] of [
              [L[0], R[0]],
              [R[m], L[m]]
            ])
              gg.quad([a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0], [a[0], a[1], z0], side, ONE)
          o.on?.(gg, P, z1, h)
        }
      }
      const at = {
        x: u + w / 2,
        y: y + (wobble ? (g.r() - 0.5) * wobble * size * 0.3 : 0),
        z,
        roll: wobble ? (g.r() - 0.5) * wobble * 0.4 : 0
      }
      g.at(at, () => (each ? each(q.ch, i, w, draw) : draw(g)))
    }
    u += w
  })
  return W
}
/**
 * Lettering that is there only for whoever stands in front of it. A pen line shows through anything thin, and from behind it would read backwards.
 * Which way it faces goes along as the bone number of its strokes (lineVertex in src/ink/dots.js): 0 any way, 1 to 127 once round. Not on people: they need their bones.
 */
export function letters(g, text, ...o) {
  const a = g.xf([0, 0, 0]),
    b = g.xf([0, 0, 1]),
    x = b[0] - a[0],
    z = b[2] - a[2]
  g.bone(
    g.boneId ||
      (Math.hypot(x, z) < 0.3 * Math.hypot(...a.map((v, i) => b[i] - v)) ? 0 : 1 + Math.round(((Math.atan2(x, z) / TAU + 1) % 1) * 126)),
    () => g.text(text, ...o)
  )
}
/** Lines of hand lettering, centred on x, the first at the top. h: height of a capital */
export function write(g, lines, x, y, z, h, o = {}) {
  lines.forEach((t, i) =>
    letters(g, t, x, y - h - i * h * 1.52, z, h, { w: 1 + h * 1.5, rank: 0, over: 0, wob: 0.15, slant: 0.1, track: 1.1, kind: 3, ...o })
  )
}
/** How wide a line of lettering comes out, in heights of a capital */
export const wide = (t) => layout(t, { slant: 0.1, track: 1.1 }).width

/** A balloon: an oval of paper with a tail, lettered on the side you come from (a pen line shows through anything thin). The middle of its foot is at 0 0. tail: [x, y] where the voice comes from. kind: 'say' 'shout' 'think' */
export function balloon(g, lines, h, { tail = [0, -2], kind = 'say', color = 0xffffff, pad = 1 } = {}) {
  const w = Math.max(...lines.map(wide)) * h * 0.5 + h * 1.5 * pad,
    H = (lines.length * 1.52 * h) / 2 + h * 1.0 * pad,
    n = kind === 'shout' ? 26 : 28,
    P = [],
    a0 = Math.atan2(tail[1] - H, tail[0]),
    half = kind === 'think' ? 0 : 0.17
  for (let i = 0; i < n; i++) {
    const a = a0 + half + ((TAU - 2 * half) * i) / (n - 1),
      sq = 1 + 0.1 * Math.abs(Math.sin(2 * a)),
      k = kind === 'shout' ? (i % 2 ? 1.0 : 1.22) : kind === 'think' ? 1 + 0.07 * Math.abs(Math.sin(a * 5)) : 1
    P.push([Math.cos(a) * w * sq * k, H + Math.sin(a) * H * sq * k])
  }
  if (kind !== 'think') P.push([tail[0], tail[1]])
  const C = [0, H]
  card(g, () => {
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length]
      for (const q of [1, -1]) {
        const [m, k] = q > 0 ? [a, b] : [b, a]
        g.face(
          [
            [C[0], C[1], q * 0.02],
            [m[0], m[1], q * 0.02],
            [k[0], k[1], q * 0.02]
          ],
          color,
          ONE
        )
      }
    }
    if (kind === 'think')
      for (let i = 1; i < 4; i++) {
        const t = i / 4,
          x = tail[0] * t,
          y = tail[1] * t
        g.at(x, y, 0, 0, () => g.blob(0, 0, 0, h * (0.62 - t * 0.4), h * (0.5 - t * 0.3), 0.06, color, { seg: 8, rough: 0 }))
      }
  })
  g.path(
    P.map(([x, y]) => [x, y, 0.05]),
    { closed: true, w: 3.4, rank: 0, over: 0, wob: 0.5 }
  )
  write(g, lines, 0, H + (lines.length * 1.52 * h) / 2 - h * 0.26, 0.06, h)
  return [w, H * 2]
}
/** A caption: a yellow box with a black edge, lettered on the front. Its foot is at y = 0 */
export function caption(g, lines, h, { color = 0xffff40, w: W, pad = 0.8, pen = 3.2, ...o } = {}) {
  const w = W ?? Math.max(...lines.map(wide)) * h * 0.5 + h * pad,
    H = lines.length * 1.52 * h + h * 0.9
  card(g, () => rect(g, -w, 0, w, H, 0.04, color, BOTH))
  g.path(outline(-w, 0, w, H, 0.07), { closed: true, w: pen, rank: 0, over: h * 0.2 })
  write(g, lines, 0, H - h * 0.45, 0.08, h, o)
  return [w, H]
}
/** The star something makes when it hits something. n points, radii r and k r, around 0 0 */
export const star = (n, r, k, a0 = 0, jitter = null) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = a0 + (i / (n * 2)) * TAU,
      q = (i % 2 ? r * k : r) * (jitter ? 1 + (jitter() - 0.5) * 0.35 : 1)
    return [Math.cos(a) * q, Math.sin(a) * q]
  })
/** A flat shape standing in the XY plane at z, with a brush line round it. */
export function shape(g, P, z, color, { w = 3, rank = 0, both = false, lines = true, shard = 9 } = {}) {
  const Q = P.map(([x, y]) => [x, y, z])
  g.face(Q, color, { shard, both })
  if (lines)
    g.path(
      Q.map(([x, y, q]) => [x, y, q + 0.03]),
      { closed: true, w, rank, over: 0, wob: 0.6 }
    )
}
/** A disc in the XY plane */
export const disc = (x, y, r, n = 20, a0 = 0) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + (i / n) * TAU) * r, y + Math.sin(a0 + (i / n) * TAU) * r])
/** A cloud, the way a cloud is always drawn: a flat foot and a row of humps. */
export function cloud(x, y, w, h, r, n = 6) {
  const P = [[x - w / 2, y]]
  for (let i = 0; i < n; i++) {
    const a = x + w / 2 - (w * i) / n,
      b = x + w / 2 - (w * (i + 1)) / n,
      m = (a + b) / 2,
      R = Math.abs(a - b) * 0.62,
      top = y + h * Math.sin(((i + 0.5) / n) * Math.PI) ** 0.7 * (0.75 + r() * 0.4)
    for (let k = 0; k <= 5; k++) {
      const t = (k / 5) * Math.PI
      P.push([m + Math.cos(t) * R, Math.max(y, top - R * 0.6 + Math.sin(t) * R)])
    }
  }
  return P
}
/** Something that moves by the clock (see movers in life.js). */
export const mv = (g, kind, name, fn, o = {}) => g.object({ kind, name, moving: true, solid: false, detail: 0, ...o }, fn)
