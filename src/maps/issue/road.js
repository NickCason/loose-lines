// The road of Issue No. 1: a turtle that draws straight lines and bends on the page, in the coordinates of page.js.
import { clamp, lerp } from '../../core/math.js'

// [S straight | L left | R right, metres or radius, degrees, width at its end, name]
const PLAN = [
  ['S', 163, 0, 17, 'start'],
  ['S', 16, 0, 17, 'fold1'],
  ['S', 26, 0, 17, 'quay'],
  ['L', 44, 35, 17, 'ess1'],
  ['R', 38, 70, 17, 'ess2'],
  ['L', 44, 35, 17, 'ess3'],
  ['S', 32, 0, 17, 'swing'],
  ['L', 28, 45, 18, 'out'],
  ['R', 19, 135, 19, 'lair'],
  ['S', 'down', 0, 17, 'pier'],
  ['S', 12, 0, 17, 'gap2'],
  ['S', 18, 0, 17, 'hall'],
  ['R', 20, 90, 18.5, 'hall1'],
  ['S', 34, 0, 17, 'gallery'],
  ['L', 20, 90, 18.5, 'hall2'],
  ['S', 26, 0, 17, 'ribs'],
  ['S', 12, 0, 17, 'gap3'],
  ['S', 40, 0, 17.5, 'foot'],
  ['R', 34, 180, 18.5, 'volcano'],
  ['L', 20, 90, 18, 'rim'],
  ['S', 42, 0, 17, 'lip'],
  ['S', 16, 0, 19, 'fold2'],
  ['S', 90, 0, 19, 'space'],
  ['S', 12, 0, 17, 'gap5'],
  ['S', 36, 0, 17, 'roof'],
  ['L', 17, 90, 18.5, 'roof1'],
  ['S', 8, 0, 18.5, 'roof2'],
  ['R', 17, 180, 18.5, 'tower'],
  ['S', 'up', 0, 17, 'slope'],
  ['S', 12, 0, 17, 'gap6'],
  ['S', 34, 0, 17, 'corner0'],
  ['R', 26, 90, 17, 'corner']
]
const START_AT = [-171, 100]
function run(down, up, keep) {
  let [u, v] = START_AT,
    a = 0,
    s = 0,
    w = 17
  const pts = [],
    M = {},
    at = {}
  for (const [k, l0, deg, w1, name] of PLAN) {
    const l = l0 === 'down' ? down : l0 === 'up' ? up : l0
    M[name] = s
    at[name] = [u, v]
    if (k === 'S') {
      const n = Math.max(1, Math.round(l / 12))
      if (keep)
        for (let i = 0; i < n; i++)
          pts.push({ u: u + (Math.cos(a) * l * i) / n, v: v + (Math.sin(a) * l * i) / n, s: s + (l * i) / n, w: lerp(w, w1, i / n) })
      u += Math.cos(a) * l
      v += Math.sin(a) * l
      s += l
    } else {
      const q = k === 'L' ? 1 : -1,
        th = (deg * Math.PI) / 180,
        L = l * th,
        n = Math.max(2, Math.round(L / 7)),
        cu = u - Math.sin(a) * q * l,
        cv = v + Math.cos(a) * q * l
      if (keep)
        for (let i = 0; i < n; i++) {
          const b = a + (q * th * i) / n
          pts.push({ u: cu + Math.sin(b) * q * l, v: cv - Math.cos(b) * q * l, s: s + (L * i) / n, w: lerp(w, w1, i / n) })
        }
      a += q * th
      u = cu + Math.sin(a) * q * l
      v = cv - Math.cos(a) * q * l
      s += L
    }
    w = w1
  }
  M.end = s
  return { pts, M, at, u, v }
}
// two straights are as long as they have to be: the one down to the edge of the harbour, and the one back up to where the road began
const edge = 40,
  try0 = run(50, 140),
  down = 50 + try0.at.gap2[1] - edge,
  up = 140 - (run(down, 140).v - START_AT[1]),
  { pts, M, u: last } = run(down, up, true),
  miss = last - START_AT[0]
export { M }

// ---- how high it goes. [metres along, height]
const J = M.fold2 - 5, // where the volcano stops and you do not
  J2 = M.slope + 34 // from one roof to the next
Object.assign(M, { jump: J, leap: J2 })
const LEVEL = [
  [0, 0],
  [M.foot + 6, 0],
  [M.foot + 24, 0.7],
  [J - 24, 11.4],
  [J - 18, 12],
  [J - 9, 13],
  [J, 14.7],
  [J + 5, 12.7],
  [J + 11, 10.3],
  [J + 24, 8.6],
  [J + 44, 7.4],
  [M.gap5, 7],
  [M.slope + 4, 7],
  [J2 - 12, 7.4],
  [J2, 9.2],
  [J2 + 4, 7.9],
  [J2 + 12, 5.6],
  [J2 + 34, 4],
  [M.gap6 - 26, 1.5],
  [M.gap6 - 4, 0.1],
  [M.gap6 + 6, 0],
  [M.end, 0]
]
const BANK = [
  [0, 0],
  [M.out + 8, 0],
  [M.lair + 8, -0.05],
  [M.pier - 6, -0.05],
  [M.pier + 14, 0],
  [M.volcano, 0],
  [M.volcano + 30, -0.08],
  [M.rim - 16, -0.08],
  [M.rim + 6, 0],
  [M.tower, 0],
  [M.tower + 18, -0.05],
  [M.slope - 12, -0.05],
  [M.slope + 6, 0],
  [M.corner, 0],
  [M.corner + 16, -0.05],
  [M.end - 8, -0.04],
  [M.end, 0]
]
const table = (T, s) => {
  for (let i = 1; i < T.length; i++)
    if (s <= T[i][0]) {
      const [a, p] = T[i - 1],
        [b, q] = T[i]
      return lerp(p, q, clamp((s - a) / Math.max(1e-6, b - a)))
    }
  return T[T.length - 1][1]
}
export const level = (s) => table(LEVEL, s)
/** The kinds only decide how it grips and sounds; what it looks like depends on the panel (src/ink/dots.js). */
const KIND = (s) =>
  s < M.fold1 - 2 || s > M.gap6 + 4
    ? 'asphalt'
    : s < M.pier + 48
      ? 'cobble'
      : s < M.gap3
        ? 'plaza'
        : s < M.jump
          ? 'concrete'
          : s < M.gap5
            ? 'wood'
            : 'concrete'
let kind = ''
const near = (q) => pts.reduce((b, p, i) => (Math.abs(p.s - q) < Math.abs(pts[b].s - q) ? i : b), 0),
  extra = LEVEL.map(([q]) => q).filter((q) => (q > J - 30 && q < J + 50) || (q > J2 - 30 && q < J2 + 40))
/** Straights need their own points where the height bends. */
for (const q of extra) {
  const i = near(q)
  if (Math.abs(pts[i].s - q) < 2) pts[i].s === q || (pts[i] = { ...pts[i], s: pts[i].s })
  else {
    const j = pts.findIndex((p) => p.s > q),
      a = pts[j - 1],
      b = pts[j],
      t = (q - a.s) / (b.s - a.s)
    pts.splice(j, 0, { u: lerp(a.u, b.u, t), v: lerp(a.v, b.v, t), s: q, w: lerp(a.w, b.w, t) })
  }
}
/** [x, z, y, width, bank, kind] */
export const ROAD = pts.map((p) => {
  const k = KIND(p.s),
    u = p.s > M.gallery ? p.u - miss * clamp((p.s - M.gallery) / 34) : p.u,
    o = [+(-u).toFixed(2), +p.v.toFixed(2), +level(p.s).toFixed(2), +p.w.toFixed(1), table(BANK, p.s)]
  if (k !== kind) o.push((kind = k))
  return o
})
export const START = 72,
  BRIDGES = [[M.fold2 + 1, M.gap5 + 10]]
