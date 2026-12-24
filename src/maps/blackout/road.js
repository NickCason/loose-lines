// The road of Blackout. Seen from above: a street, once round a bowl of soup, back through the market, along the canal, up a spiral, and round everything again on stilts.
import { clamp, lerp } from '../../core/math.js'

// [what, metres or radius, degrees, width at its end, name]. Two lengths, 'south' and 'east', are whatever closes the loop.
const PLAN = [
  ['S', 138, 0, 21, 'street'],
  ['L', 46, 90, 22, 'bowl'],
  ['L', 46, 90, 21, 'bowl2'],
  ['S', 6, 0, 16.5, 'market'],
  ['R', 50, 34, 15.5, 'm1'],
  ['L', 50, 62, 15.5, 'm2'],
  ['R', 50, 46, 15.5, 'm3'],
  ['L', 50, 18, 16.5, 'm4'],
  ['S', 'south', 0, 18, 'm5'],
  ['L', 30, 90, 20.5, 'corner'],
  ['S', 'east', 0, 18, 'quay'],
  ['L', 48, 90, 18, 'tunnel'],
  ['R', 90, 16, 18, 'tun1'],
  ['L', 90, 16, 18, 'tun2'],
  ['S', 62, 0, 18, 'tun3'],
  ['R', 25, 360, 19, 'spiral'],
  ['S', 44, 0, 18, 'rise'],
  ['L', 80, 90, 18.5, 'ring'],
  ['S', 14, 0, 18.5, 'north'],
  ['L', 80, 134, 18, 'west'],
  ['S', 34, 0, 18, 'over'],
  ['R', 40, 44, 18, 'dive0'],
  ['S', 28, 0, 19, 'dive'],
  ['L', 35, 180, 22, 'hook']
]
const RAD = Math.PI / 180
function run(free, keep) {
  let x = 0,
    z = 0,
    a = 0,
    s = 0,
    w = 21
  const pts = [],
    marks = {}
  for (const [k, l0, deg, w1, name] of PLAN) {
    const l = free[l0] ?? l0
    marks[name] = s
    if (k === 'S') {
      const n = Math.max(1, Math.round(Math.abs(l) / 11))
      if (keep)
        for (let i = 0; i < n; i++) {
          const t = i / n
          pts.push({ x: x + Math.sin(a) * l * t, z: z + Math.cos(a) * l * t, a, s: s + l * t, w: lerp(w, w1, t), name })
        }
      x += Math.sin(a) * l
      z += Math.cos(a) * l
      s += l
    } else {
      const sg = k === 'L' ? 1 : -1,
        th = deg * RAD,
        L = l * th,
        n = Math.max(2, Math.round(L / 7.5)),
        cx = x + Math.cos(a) * sg * l,
        cz = z - Math.sin(a) * sg * l,
        at = (b) => [cx - Math.cos(b) * sg * l, cz + Math.sin(b) * sg * l]
      if (keep)
        for (let i = 0; i < n; i++) {
          const b = a + (sg * th * i) / n,
            p = at(b)
          pts.push({ x: p[0], z: p[1], a: b, s: s + (L * i) / n, w: lerp(w, w1, i / n), name })
        }
      a += sg * th
      ;[x, z] = at(a)
      s += L
      marks[name + 'C'] = [cx, cz]
    }
    w = w1
  }
  return { x, z, s, pts, marks }
}
const o = run({ south: 0, east: 0 }),
  p = run({ south: 1, east: 0 }),
  q = run({ south: 0, east: 1 }),
  [a, b, c, d] = [p.x - o.x, q.x - o.x, p.z - o.z, q.z - o.z],
  T = run({ south: (b * o.z - d * o.x) / (a * d - b * c), east: (c * o.x - a * o.z) / (a * d - b * c) }, true)
/** Where each stretch begins, in metres along; nameC: the centre [x, z] a bend turns about. */
export const M = { ...T.marks, end: T.s }

/** How high the highway stands above the street, and how low the canal lies. */
export const DECK = 10,
  WATER = -2.3
const HUMP = M.quay + 31,
  LEVEL = [
    [0, 0],
    [M.m2, 0],
    [M.m2 + 30, 0.9],
    [M.m4, 0],
    [HUMP - 25, 0],
    [HUMP - 13, 1.1],
    [HUMP, 3.1],
    [HUMP + 5, 2.4],
    [HUMP + 17, 0.35],
    [HUMP + 28, 0],
    [M.tunnel + 24, 0],
    [M.tun1 + 6, -2.6],
    [M.tun3 + 14, -2.4],
    [M.tun3 + 56, 0.3],
    [M.spiral + 8, 1.0],
    [M.rise - 4, DECK - 0.3],
    [M.rise + 14, DECK],
    [M.ring + 60, DECK + 0.4],
    [M.north, DECK + 2.6],
    [M.west + 70, DECK + 0.6],
    [M.over, DECK],
    [M.over + 22, DECK - 1.4],
    [M.dive + 6, 3.4],
    [M.hook + 6, 0.2],
    [M.hook + 22, 0],
    [M.end, 0]
  ],
  BANK = [
    [0, 0],
    [M.bowl - 14, 0],
    [M.bowl + 22, -0.075],
    [M.market - 24, -0.075],
    [M.market + 4, 0],
    [M.tunnel + 6, 0],
    [M.tunnel + 26, -0.06],
    [M.tun1 - 6, -0.06],
    [M.tun1 + 14, 0],
    [M.spiral - 6, 0],
    [M.spiral + 16, 0.07],
    [M.rise - 12, 0.07],
    [M.rise + 10, 0],
    [M.ring + 6, 0],
    [M.ring + 34, -0.07],
    [M.over - 26, -0.07],
    [M.over + 2, 0],
    [M.hook + 4, 0],
    [M.hook + 26, -0.07],
    [M.end - 22, -0.07],
    [M.end, 0]
  ]
const table = (T, s) => {
  for (let i = 1; i < T.length; i++)
    if (s <= T[i][0]) {
      const [a, p] = T[i - 1],
        [b, q] = T[i]
      return b - a < 1e-6 ? q : lerp(p, q, clamp((s - a) / (b - a)))
    }
  return T[T.length - 1][1]
}
export const level = (s) => table(LEVEL, s)
M.hump = HUMP
// a point more wherever the height has a corner, so that the smooth curve keeps it
const more = LEVEL.map((l) => l[0])
    .filter((s) => s > 0 && s < M.end - 2)
    .map((s) => {
      const i = T.pts.findIndex((p, k) => p.s <= s && (T.pts[k + 1]?.s ?? 1e9) > s),
        p = T.pts[i],
        n = T.pts[(i + 1) % T.pts.length],
        L = (i + 1 < T.pts.length ? n.s : M.end) - p.s,
        t = (s - p.s) / L,
        bend = Math.sin((((n.a - p.a + Math.PI * 9) % (Math.PI * 2)) - Math.PI) / 2) * (t - t * t) * L
      // on the arc, not on the straight line between its ends
      return {
        x: lerp(p.x, n.x, t) - Math.cos(p.a) * bend,
        z: lerp(p.z, n.z, t) + Math.sin(p.a) * bend,
        s,
        w: lerp(p.w, n.w, t),
        name: p.name
      }
    }),
  P = [...T.pts.filter((p) => !more.some((q) => Math.abs(q.s - p.s) < 2.6)), ...more].sort((a, b) => a.s - b.s),
  KIND = { street: 'asphalt', market: 'plaza', corner: 'cobble', tunnel: 'concrete', spiral: 'asphalt', hook: 'asphalt' }
let kind = 'asphalt'
/** [x, z, y, width, bank, kind] */
export const ROAD = P.map((p) => {
  kind = KIND[p.name] || kind
  return [+p.x.toFixed(2), +p.z.toFixed(2), +level(p.s).toFixed(2), +p.w.toFixed(2), +table(BANK, p.s).toFixed(3), kind]
})
/** Where the road stands on legs: over the side canal, and from the foot of the spiral to the bottom of the dive. */
export const BRIDGES = [
  [HUMP - 11, HUMP + 11],
  [M.spiral + 12, M.dive + 8]
]
export const START = 34
/** The tunnel. */
export const MOUTH = M.tun1 + 6,
  END = M.tun3 + 51
