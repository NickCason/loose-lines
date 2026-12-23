// The road of The Fridge. Seen from above it is a heart, because that is what it is for; nobody driving it is told.
// Worked out the way it looks on the wall: u to the right, v up. In the world x = -u and z = v, so the picture at the end of a run hangs the right way up.
import { clamp, lerp, noise2, smooth, TAU } from '../../core/math.js'

const TIP = [5, -141, 30],
  CAKE = [-97, 59, 71],
  CLEFT = [-3, 96, 24],
  VOLCANO = [97, 57, 67] // circles the road leans on: [u, v, radius]
const touch = (a, b, side, cross) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.hypot(dx, dy),
    t = Math.atan2(dy, dx) + Math.acos((cross ? a[2] + b[2] : a[2] - b[2]) / d) * side,
    n = [Math.cos(t), Math.sin(t)],
    s = cross ? -1 : 1
  return [
    [a[0] + n[0] * a[2], a[1] + n[1] * a[2]],
    [b[0] + s * n[0] * b[2], b[1] + s * n[1] * b[2]]
  ]
}
const ang = (c, p) => Math.atan2(p[1] - c[1], p[0] - c[0])

// a pen that goes once round, a metre at a time
const pen = [],
  M = {}
let s = 0
const line = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.round(l)
  for (let i = 0; i < n; i++) pen.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), s + (l * i) / n])
  s += l
}
const arc = (c, a, b, dir) => {
  const t0 = ang(c, a)
  let t1 = ang(c, b)
  while (dir * (t1 - t0) < 0) t1 += dir * TAU
  const l = Math.abs(t1 - t0) * c[2],
    n = Math.round(l)
  for (let i = 0; i < n; i++) {
    const t = lerp(t0, t1, i / n)
    pen.push([c[0] + Math.cos(t) * c[2], c[1] + Math.sin(t) * c[2], s + (l * i) / n])
  }
  s += l
}
const up = touch(TIP, CAKE, 1, false),
  dip = touch(CAKE, CLEFT, 1, true),
  rise = touch(CLEFT, VOLCANO, -1, true),
  down = touch(VOLCANO, TIP, 1, false)
M.up = s
line(...up)
M.cake = s
arc(CAKE, up[1], dip[0], -1)
M.dip = s
line(...dip)
M.cleft = s
arc(CLEFT, dip[1], rise[0], 1)
M.rise = s
line(...rise)
M.volcano = s
arc(VOLCANO, rise[1], down[0], -1)
M.down = s
line(...down)
M.tip = s
arc(TIP, down[1], up[0], -1)
M.end = s
export { M }
export const wall = ([u, v, r]) => ({ x: -u, z: v, r }),
  VOLC = wall(VOLCANO),
  POINT = wall(TIP)

// ---- how high it goes. [metres along, height]
const J1 = M.cake + 150,
  R0 = M.volcano + 172,
  J2 = R0 + 118 // off the cake; where the rainbow starts; where the rainbow stops, because there was no more purple
Object.assign(M, { ramp: M.cake - 34, top: M.cake + 14, jump1: J1, bow0: R0, bow1: J2, jump2: J2 })
const LEVEL = [
  [0, 0],
  [M.ramp, 0],
  [M.ramp + 8, 0.5],
  [M.top - 7, 5.4],
  [M.top, 5.8],
  [J1 - 20, 5.8],
  [J1 - 9, 6.9],
  [J1, 8.7],
  [J1 + 5, 6.6],
  [J1 + 11, 4.1],
  [J1 + 24, 2.3],
  [J1 + 44, 0.8],
  [M.dip + 4, 0],
  [M.volcano - 6, 0],
  [M.volcano + 14, 0.6],
  [R0 - 20, 10.2],
  [R0, 11.8],
  [R0 + 30, 13.4],
  [R0 + 48, 13],
  [J2 - 26, 5.3],
  [J2 - 16, 4.7],
  [J2 - 8, 5.4],
  [J2, 7.0],
  [J2 + 5, 4.9],
  [J2 + 11, 2.2],
  [J2 + 22, 0.7],
  [J2 + 38, 0.1],
  [M.tip, 0],
  [M.end, 0]
]
const BANK = [
    [M.volcano, 0],
    [M.volcano + 30, -0.09],
    [R0 - 24, -0.09],
    [R0, 0]
  ],
  WIDE = [
    [0, 19],
    [M.cake, 19],
    [M.top + 30, 23],
    [J1 - 20, 22],
    [J1 + 20, 24],
    [M.dip, 20],
    [M.cleft + 25, 22],
    [M.volcano, 19],
    [R0, 18],
    [J2 - 10, 18.5],
    [J2 + 16, 24],
    [M.tip - 10, 21],
    [M.tip + 40, 23],
    [M.end, 19]
  ]
const table = (T, s) => {
  for (let i = 1; i < T.length; i++)
    if (s <= T[i][0]) {
      const [a, p] = T[i - 1],
        [b, q] = T[i]
      return s <= a ? p : lerp(p, q, clamp((s - a) / Math.max(1e-6, b - a)))
    }
  return T[T.length - 1][1]
}
export const level = (s) => table(LEVEL, s)
const KIND = (s) => (s > M.top - 4 && s < J1 + 1 ? 'plaza' : s > R0 + 2 && s < J2 + 1 ? 'wood' : 'asphalt')
const stops = new Set()
for (let q = 0; q < M.end - 7; q += 12) stops.add(q)
for (const [q] of LEVEL) if (q > 0 && q < M.end - 3) stops.add(q)
const S = [...stops]
  .sort((a, b) => a - b)
  .filter((q, i, l) => i === 0 || q - l[i - 1] > 3.2 || LEVEL.some((e) => e[0] === q))
  .filter((q, i, l) => i === l.length - 1 || l[i + 1] - q > 1.5 || LEVEL.some((e) => e[0] === q))
let kind = ''
/** [x, z, y, width, bank, kind] */
export const ROAD = S.map((q) => {
  const p = pen[Math.min(pen.length - 1, Math.round((q / M.end) * pen.length))],
    calm = smooth(60, 30, Math.min(Math.abs(q - J1), Math.abs(q - J2))),
    k = 1 - calm,
    x = -p[0] + noise2(q * 0.021, 3.3) * 2.4 * k,
    z = p[1] + noise2(q * 0.021, 9.1) * 2.4 * k,
    w = KIND(q),
    o = [+x.toFixed(2), +z.toFixed(2), +level(q).toFixed(2), table(WIDE, q), +table(BANK, q).toFixed(3)]
  if (w !== kind) o.push((kind = w))
  return o
})
export const BRIDGES = [[R0 + 4, J2 + 9]],
  START = 72
