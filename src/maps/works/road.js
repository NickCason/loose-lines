// The road of The Works: a turtle that mostly turns by right angles. +X is to the left of someone driving along the quay (+Z).
import { clamp, lerp } from '../../core/math.js'

// [what, metres or radius, degrees, width at its end, name]
const PLAN = [
  ['S', 231, 0, 17, 'quay'],
  ['L', 27, 90, 21, 'compass'],
  ['S', 48, 0, 22, 'apron'],
  ['L', 23, 180, 21, 'tank'],
  ['S', 15, 0, 19, 'in'],
  ['R', 16, 90, 18.5, 'c1'],
  ['S', 18, 0, 17.5, 'd1'],
  ['R', 16, 90, 18.5, 'c2'],
  ['S', 28, 0, 17.5, 'd2'],
  ['L', 16, 90, 18.5, 'c3'],
  ['S', 15, 0, 17.5, 'd3'],
  ['R', 16, 90, 18.5, 'c4'],
  ['S', 15, 0, 18, 'd4'],
  ['L', 17, 90, 18, 'c5'],
  ['S', 158, 0, 18, 'ruler'],
  ['R', 48, 90, 19, 'sweep1'],
  ['R', 50, 90, 19, 'sweep2'],
  ['S', 'up', 0, 19, 'far'],
  ['R', 46, 90, 18, 'sweep3'],
  ['S', 'across', 0, 17, 'hall'],
  ['R', 16, 90, 19, 'c6'],
  ['S', 9, 0, 19, 'd5'],
  ['L', 18, 180, 19, 'hook']
]
function run(up, across, keep) {
  let x = 0,
    z = -151,
    a = 0,
    s = 0,
    w = 17
  const pts = [],
    marks = {}
  for (const [k, l0, deg, w1, name] of PLAN) {
    const l = l0 === 'up' ? up : l0 === 'across' ? across : l0
    marks[name] = s
    if (k === 'S') {
      const n = Math.max(1, Math.round(l / 12))
      if (keep)
        for (let i = 0; i < n; i++) {
          const t = i / n
          pts.push({ x: x + Math.sin(a) * l * t, z: z + Math.cos(a) * l * t, s: s + l * t, w: lerp(w, w1, t), k: 0, name })
        }
      x += Math.sin(a) * l
      z += Math.cos(a) * l
      s += l
    } else {
      const sg = k === 'L' ? 1 : -1,
        th = (deg * Math.PI) / 180,
        L = l * th,
        n = Math.max(2, Math.round(L / 8)),
        cx = x + Math.cos(a) * sg * l,
        cz = z - Math.sin(a) * sg * l
      if (keep)
        for (let i = 0; i < n; i++) {
          const b = a + sg * th * (i / n)
          pts.push({
            x: cx - Math.cos(b) * sg * l,
            z: cz + Math.sin(b) * sg * l,
            s: s + (L * i) / n,
            w: lerp(w, w1, i / n),
            k: sg / l,
            name
          })
        }
      a += sg * th
      x = cx - Math.cos(a) * sg * l
      z = cz + Math.sin(a) * sg * l
      s += L
      marks[name + 'C'] = [cx, cz]
    }
    w = w1
  }
  return { x, z, s, pts, marks }
}
// two straights are whatever length closes the loop (all turns are right angles, so each fixes one axis)
const e = run(0, 0),
  T = run(-(e.z + 151), e.x, true)
export const M = T.marks

// ---- levels. Everything stands on a flat yard at 0; the ruler climbs at 12 % and kicks up at its end, you fall 3 m off it on to the eraser, and the sweeper is banked.
const R0 = M.ruler
export const LIP = R0 + 96,
  LAND = LIP + 10,
  RAMP0 = R0 + 3
const LEVEL = [
  [0, 0],
  [RAMP0, 0],
  [LIP - 22, 8.6],
  [LIP, 12.4],
  [LAND, 8.0],
  [R0 + 158, 2.9],
  [M.sweep1 + 45, 1.5],
  [M.far, 1.3],
  [M.sweep3 + 40, 1.1],
  [M.hall + 26, 0],
  [T.s, 0]
]
export const level = (s) => {
  for (let i = 1; i < LEVEL.length; i++)
    if (s <= LEVEL[i][0]) {
      const [a, p] = LEVEL[i - 1],
        [b, q] = LEVEL[i]
      return b - a < 1e-6 ? q : lerp(p, q, clamp((s - a) / (b - a)))
    }
  return 0
}
const BANK = [
  [M.sweep1 - 24, 0],
  [M.sweep1 + 20, 0.115],
  [M.sweep3 + 52, 0.115],
  [M.hall + 22, 0]
]
const bank = (s) => {
  for (let i = 1; i < BANK.length; i++)
    if (s >= BANK[i - 1][0] && s <= BANK[i][0])
      return lerp(BANK[i - 1][1], BANK[i][1], (s - BANK[i - 1][0]) / (BANK[i][0] - BANK[i - 1][0]))
  return 0
}
// extra control points where the profile has corners, so the smooth curve keeps them
const extra = [LIP - 22, LIP - 6, LIP, LIP + 5, LAND, LAND + 8, RAMP0].map((s) => {
    const p = [...T.pts].reverse().find((q) => q.s <= s),
      d = s - p.s
    return { ...p, z: p.z - d, s }
  }),
  P = [...T.pts.filter((p) => !extra.some((q) => Math.abs(q.s - p.s) < 3)), ...extra].sort((a, b) => a.s - b.s)
const KIND = { quay: 'plaza', c1: 'asphalt', hall: 'plaza' }
let kind = 'plaza'
export const ROAD = P.map((p) => {
  kind = KIND[p.name] || kind
  return [+p.x.toFixed(2), +p.z.toFixed(2), +level(p.s).toFixed(2), +p.w.toFixed(2), +bank(p.s).toFixed(3), kind]
})
export const BRIDGES = [[RAMP0 + 8, R0 + 150]]
