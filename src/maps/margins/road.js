// The bar of the border, once round two pages. Laid out as the book is read: u to the right, v up. In the world x = -u and z = v, so the picture at the end of a run hangs the right way up.
import { clamp, lerp, noise2, smooth, TAU } from '../../core/math.js'

const pen = [],
  M = {}
let s = 0
const step = (l, at) => {
  const n = Math.max(1, Math.round(l))
  for (let i = 0; i < n; i++) pen.push([...at(i / n), s + (l * i) / n])
  s += l
}
/** Straight from a to b, or swinging w metres to either side of it, n times. */
const line = (a, b, w = 0, n = 1) =>
  step(Math.hypot(b[0] - a[0], b[1] - a[1]), (t) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      k = w * Math.sin(t * TAU * n) * smooth(0, 0.14, t) * smooth(1, 0.86, t)
    return [lerp(a[0], b[0], t) - ((b[1] - a[1]) / l) * k, lerp(a[1], b[1], t) + ((b[0] - a[0]) / l) * k]
  })
/** Round c with radius r from angle a to angle b, in quarter turns. */
const arc = (c, r, a, b) =>
  step(Math.abs(b - a) * r * (TAU / 4), (t) => {
    const q = (lerp(a, b, t) * TAU) / 4
    return [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r]
  })

// ---- the foot of the left page, over the gutter, the foot of the right page
line([-122, -98], [118, -98])
M.corner = s
arc([118, -64], 34, -1, 0)
// ---- up the outer margin, in and out of the vine
M.esses = s
line([152, -64], [152, 84], -6, 2)
M.hairpin = s
arc([135, 84], 17, 0, 2)
// ---- down through one column of text and up through the other
M.words = s
line([118, 84], [118, 20])
M.turn = s
arc([92, 20], 26, 4, 2)
M.rise = s
line([66, 20], [66, 54])
M.sweep = s
arc([30, 54], 36, 0, 1)
// ---- down into the gutter and out again, along the head of the left page
M.dip = s
line([30, 90], [-124, 90], 2, 1)
M.wheel = s
arc([-124, 72], 18, 1, 3)
// ---- to and fro between the lines
M.zig = s
line([-124, 54], [-84, 54])
M.back = s
arc([-84, 33], 21, 1, -1)
M.zag = s
line([-84, 12], [-130, 12])
M.bend = s
arc([-130, -10], 22, 1, 2)
M.shore = s
line([-152, -10], [-152, -68])
M.last = s
arc([-122, -68], 30, 2, 3)
M.end = s
// named places along it, all in metres
Object.assign(M, { start: 35, lip: 105, land: 146, gutter: M.dip + 30, dragon: M.dip + 98 })
export { M }

/** How high the road is: [metres along, height]. */
const LEVEL = [
    [0, 0],
    [38, 0],
    [74, 2.9],
    [M.lip - 17, 4.5],
    [M.lip - 8, 6.1],
    [M.lip, 8.6],
    [M.lip + 5, 6.3],
    [M.lip + 12, 4.1],
    [M.lip + 22, 3.3],
    [M.land, 3.4],
    [M.land + 26, 2.2],
    [M.land + 56, 0.4],
    [M.corner - 14, 0],
    [M.sweep + 26, 0],
    [M.gutter - 32, 2.4],
    [M.gutter - 16, 0.6],
    [M.gutter, -1.5],
    [M.gutter + 16, 0.6],
    [M.gutter + 31, 2.0],
    [M.gutter + 50, 1.3],
    [M.gutter + 72, 0.3],
    [M.gutter + 86, 0],
    [M.end, 0]
  ],
  WIDE = [
    [0, 17.5],
    [M.lip - 20, 16.5],
    [M.lip + 14, 17],
    [M.land + 20, 18],
    [M.corner, 18],
    [M.esses + 10, 15.5],
    [M.hairpin - 14, 16],
    [M.hairpin + 26, 19],
    [M.words + 20, 15.5],
    [M.turn + 30, 17],
    [M.rise + 10, 15.5],
    [M.dip, 16],
    [M.wheel - 20, 16],
    [M.wheel + 28, 19],
    [M.zig + 16, 15.5],
    [M.back + 30, 18],
    [M.zag + 16, 15.5],
    [M.bend, 16.5],
    [M.shore + 6, 15.5],
    [M.last, 17],
    [M.end, 17.5]
  ],
  BANK = [
    [0, 0],
    [M.corner, 0],
    [M.corner + 24, -0.07],
    [M.esses, 0],
    [M.turn, 0],
    [M.turn + 40, 0.07],
    [M.rise, 0],
    [M.sweep, 0],
    [M.sweep + 28, -0.07],
    [M.dip, 0],
    [M.last, 0],
    [M.last + 26, -0.07],
    [M.end, 0]
  ]
const table = (T, q) => {
  for (let i = 1; i < T.length; i++)
    if (q <= T[i][0]) {
      const [a, x] = T[i - 1],
        [b, y] = T[i]
      return q <= a ? x : lerp(x, y, clamp((q - a) / Math.max(1e-6, b - a)))
    }
  return T[T.length - 1][1]
}
export const level = (q) => table(LEVEL, q)
/** Which colour the bar has where: lapis, rose, malachite, chequers; and the cords over the gutter. */
const COLOUR = [
    [0, 'asphalt'],
    [M.lip + 4, 'wood'],
    [M.land - 6, 'concrete'],
    [M.esses + 6, 'plaza'],
    [M.hairpin - 8, 'asphalt'],
    [M.words + 14, 'concrete'],
    [M.turn + 6, 'cobble'],
    [M.rise - 4, 'plaza'],
    [M.dip - 6, 'asphalt'],
    [M.dragon + 14, 'concrete'],
    [M.wheel - 4, 'cobble'],
    [M.zig + 4, 'asphalt'],
    [M.zag, 'concrete'],
    [M.shore - 4, 'plaza'],
    [M.last + 4, 'asphalt']
  ],
  colour = (q) => COLOUR.reduce((c, [a, k]) => (q >= a ? k : c), 'asphalt')
const stops = new Set()
for (let q = 0; q < M.end - 7; q += 11) stops.add(q)
for (const [q] of LEVEL) if (q > 0 && q < M.end - 3) stops.add(q)
for (const [q] of COLOUR) if (q > 0) stops.add(q)
const fixed = (q) => LEVEL.some((e) => e[0] === q),
  S = [...stops]
    .sort((a, b) => a - b)
    .filter((q, i, l) => i === 0 || q - l[i - 1] > 3.2 || fixed(q))
    .filter((q, i, l) => i === l.length - 1 || l[i + 1] - q > 1.8 || fixed(q))
let kind = ''
/** [x, z, y, width, bank, kind] */
export const ROAD = S.map((q) => {
  const p = pen[Math.min(pen.length - 1, Math.round((q / M.end) * pen.length))],
    k = 1 - smooth(70, 34, Math.abs(q - M.lip - 10)),
    x = -p[0] + noise2(q * 0.021, 3.3) * 1.8 * k,
    z = p[1] + noise2(q * 0.021, 9.1) * 1.8 * k,
    w = colour(q),
    o = [+x.toFixed(2), +z.toFixed(2), +level(q).toFixed(2), table(WIDE, q), +table(BANK, q).toFixed(3)]
  if (w !== kind) o.push((kind = w))
  return o
})
export const BRIDGES = [[M.lip + 4, M.land - 8]],
  START = M.start
