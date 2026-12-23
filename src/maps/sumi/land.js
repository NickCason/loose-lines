// The land of Sumi Pass. Flat ground stays bare paper (that is the mist), steep ground turned from the sun goes black: so every mountain is
// steep above and flattens out below, and fades into the page at its foot as a painted one does.
import { clamp, lerp, noise2, smooth } from '../../core/math.js'
import { M, ROAD } from './road.js'

export const FLOOR = -16,
  WATER = -21,
  BOUNDS = [-320, -192, 128, 448] // whole chunks
// x, z, radius, top, seed: rock pillars and peaks
export const PEAKS = {
  brushA: [50, 402, 25, 53, 1.3],
  brushB: [-27, 375, 22, 64, 4.1],
  pagoda: [-82, 173, 25, 35, 7.7],
  finger: [-36, 92, 9.5, 25, 2.2],
  twin: [-47, 78, 7, 13, 5.2],
  needle: [-106, 128, 10, 45, 9.4],
  needle2: [-92, 106, 7.5, 25, 3.3],
  mid: [-104, 58, 13, 21, 6.1],
  low: [-66, 34, 11, 6, 8.8],
  west1: [-236, 222, 21, 60, 2.9],
  west2: [-262, 128, 27, 52, 5.5],
  west3: [-246, 34, 19, 37, 1.9],
  west4: [-190, 268, 15, 67, 7.1],
  north1: [-198, 332, 22, 80, 3.7],
  east1: [86, 268, 26, 58, 2.4],
  east2: [76, 196, 13, 34, 9.9],
  falls: [64, 105, 27, 49, 4.8],
  falls2: [76, 56, 18, 32, 6.9],
  gate: [60, -62, 14, 24, 1.1],
  gate2: [70, -128, 24, 38, 3.9],
  shrine: [-66, -158, 34, 20, 5.9],
  south1: [-150, -150, 25, 33, 8.4],
  south2: [-212, -96, 24, 28, 2.6]
}
// (flat arrays and small functions from here to height(): this runs for 72 000 cells, once, cold)
const PK = new Float64Array(Object.values(PEAKS).flatMap((p) => p)),
  SK = new Float64Array(ROAD.filter((_, i) => i * 12 > M.e4 - 12 && i * 12 < M.ridge + 60).flatMap((p) => [p[0], p[1], p[2]])),
  { sqrt, abs, max, min, sin, cos, atan2 } = Math,
  far = (x, z) => sqrt(x * x + z * z)
// height of the nearby road, spread over the land: worked out every 8 m, read in between
const C = 8,
  NX = (BOUNDS[2] - BOUNDS[0]) / C + 2,
  NZ = (BOUNDS[3] - BOUNDS[1]) / C + 2,
  BASE = new Float32Array(NX * NZ)
for (let j = 0; j < NZ; j++)
  for (let i = 0; i < NX; i++) {
    let a = 0,
      b = 0
    for (let k = 0; k < ROAD.length; k += 2) {
      const p = ROAD[k],
        dx = BOUNDS[0] + i * C - p[0],
        dz = BOUNDS[1] + j * C - p[1],
        w = dx * dx + dz * dz + 30,
        v = 1 / (w * w)
      a += v * p[2]
      b += v
    }
    BASE[j * NX + i] = a / b
  }
const base = (x, z) => {
  const fx = clamp((x - BOUNDS[0]) / C, 0, NX - 1.01),
    fz = clamp((z - BOUNDS[1]) / C, 0, NZ - 1.01),
    i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = j * NX + i
  return (BASE[k] * (1 - u) + BASE[k + 1] * u) * (1 - v) + (BASE[k + NX] * (1 - u) + BASE[k + NX + 1] * u) * v
}
const GORGE = new Float64Array([-84, 52, -52, 12, -24, -24, 0, -33, 36, -40, 140, -44])
function gorge(x, z) {
  let b = 1e9
  for (let i = 0; i < 10; i += 2) {
    const ax = GORGE[i],
      az = GORGE[i + 1],
      ux = GORGE[i + 2] - ax,
      uz = GORGE[i + 3] - az
    let t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const dx = x - ax - ux * t,
      dz = z - az - uz * t,
      d = dx * dx + dz * dz
    if (d < b) b = d
  }
  return sqrt(b)
}
// how the land behaves on the outside of the loop: s, metres it rises (or falls), over how many metres, then how far out it drops into the mist, over what width, down to what height
const OUT = [
  [0, 3, 26, 70, 30, 0],
  [132, 4, 22, 46, 26, -4],
  [160, 4.5, 13, 17, 26, -14],
  [300, 4.5, 13, 17, 26, -14],
  [338, 5.4, 8.5, 25, 22, -8],
  [402, 5.4, 8.5, 23, 22, -8],
  [412, 3, 20, 60, 30, 0],
  [500, 3, 20, 60, 30, 0],
  [522, 5.8, 8.5, 20, 22, -8],
  [578, 5.8, 8.5, 18, 22, -8],
  [592, -62, 17, 200, 9, 0],
  [700, -62, 19, 200, 9, 0],
  [735, -46, 40, 200, 9, 0],
  [790, -34, 52, 200, 9, 0],
  [880, -18, 60, 200, 9, 0],
  [930, 7, 40, 200, 9, 0],
  [1010, 12, 34, 200, 9, 0],
  [1075, 10, 30, 200, 9, 0],
  [1110, 13, 30, 200, 9, 0],
  [1170, 7, 30, 200, 9, 0],
  [1200, 4, 30, 200, 9, 0],
  [1283, 3, 26, 70, 30, 0]
]
const OT = new Float64Array(1291 * 5)
for (let s = 0; s < 1291; s++) {
  let i = 1
  while (i < OUT.length - 1 && s > OUT[i][0]) i++
  const a = OUT[i - 1],
    b = OUT[i],
    t = clamp((s - a[0]) / (b[0] - a[0]))
  for (let k = 0; k < 5; k++) OT[s * 5 + k] = lerp(a[k + 1], b[k + 1], t)
}
// ---- places cut into the land by hand
/** The old stone road: straight on where the new one bends, off the edge, through the mist and down to the road below. x and height of its middle for a given z. */
export const LEAP = {
  from: 167,
  lip: 150,
  to: -4,
  x: (z) => -143.5 - 6.1 * smooth(86, 52, z) + 4.4 * smooth(50, 20, z) - 2.6 * smooth(16, -2, z),
  y: (z) => (z > 150 ? 49.1 + 0.095 * (163 - Math.min(z, 163)) : z > 125 ? lerp(40.6, 43.8, (z - 125) / 25) : 40.6 - (125 - z) * 0.1465)
}
export const GARDEN = { x0: 11, x1: 40, z0: 5, z1: 124, y: 6.3 } // raked gravel left of the start
export const CAVE = { x: 64, z: 105, a: -2.3, r0: 8, r1: 33, w: 5, y: 6.5 } // the slot behind the waterfall
export const STAIR = { x: -89.8, z0: -103.5, rise: 0.42, n: 22, y: 8.6 } // up to the shrine
export const CLEARING = { x: -198, z: -70, r: 9, y: 15.6 } // inside the bamboo
let kind = 'grass',
  steep = 0,
  own = null,
  wet = false
/** The valley inside the loop falls away to the mist. */
function inside(y, out, ridge, n1, n2, n3) {
  const t = smooth(ridge ? 3 : 8 + 4 * n1, ridge ? 24 + 6 * n1 : 32 + 12 * n1 + 6 * n2, out + 2.2 * n2 + n3)
  steep = t * (1 - t) * 4
  return lerp(y, FLOOR, t)
}
/** Outside: a shoulder that rises or falls as OUT says, then the drop. */
function outside(y, out, s, n1, n2, n3) {
  const c = s < 0 ? 0 : s > 1289 ? 1289 : s,
    i = c | 0,
    u = c - i,
    o = i * 5,
    h = OT[o] + (OT[o + 5] - OT[o]) * u,
    l = OT[o + 1] + (OT[o + 6] - OT[o + 1]) * u,
    e = OT[o + 2] + (OT[o + 7] - OT[o + 2]) * u,
    g = OT[o + 3] + (OT[o + 8] - OT[o + 3]) * u,
    fl = OT[o + 4] + (OT[o + 9] - OT[o + 4]) * u,
    t = smooth(3, l * (1 + 0.3 * n1), out + 2.4 * n2 * (h < 0 ? 1 : 0.35) + n3 * 0.5),
    d = smooth(e, e + g, out + 6 * n1 + 3 * n2)
  y += h * t * (1 + 0.2 * n1)
  steep = h < -30 ? t * (1 - t) * 4 : 0
  if (d > 0) {
    y = lerp(y, fl, d)
    steep = max(steep, d * (1 - d) * 4)
  }
  return y
}
/** Three stacked terraces: between two legs the upper one holds the ground. */
function terrace(x, z, y) {
  let up = -1e9
  for (let i = 0; i < SK.length; i += 3) {
    const dx = x - SK[i],
      dz = z - SK[i + 1]
    if (SK[i + 2] > up && dx * dx + dz * dz < 729) up = SK[i + 2]
  }
  return up > y && up < y + 16 ? lerp(y, up - 0.3, smooth(0, 3, up - y)) : y
}
/** Rock pillars: steep above, ribbed, flattening into the page below. */
function pillars(x, z, y, n2, n3) {
  for (let i = 0; i < PK.length; i += 5) {
    const r = PK[i + 2],
      dx = x - PK[i],
      dz = z - PK[i + 1],
      R = r * 1.7
    if (dx > R || dx < -R || dz > R || dz < -R) continue
    y = pillar(x, z, y, n2, n3, dx, dz, r, PK[i + 3], PK[i + 4])
  }
  return y
}
function pillar(x, z, y, n2, n3, dx, dz, r, high, e) {
  const d = far(dx, dz),
    an = atan2(dx, dz),
    rib = noise2(an * 3.1 + e * 9, e) * 0.2 + noise2(an * 8 + e, d * 0.05 + e) * 0.09 + noise2(x * 0.09 + e * 7, z * 0.09) * 0.16,
    t = clamp((1.42 - d / r - rib) / 1.12)
  if (t <= 0) return y
  const f = t * t * (3 - 2 * t),
    f2 = f * (0.72 + 0.28 * t) + 0.05 * sin(t * 19 + e * 5) * t * (1 - t),
    foot = min(y, FLOOR + 6),
    top = lerp(foot, high + n2 * 2.2 + n3 * 1.2, f2)
  if (top <= y) return y
  const k = clamp((top - y) / 5)
  steep = max(steep, t < 0.9 ? 1 : 0.5)
  return lerp(y, top, k * k * (3 - 2 * k))
}
/** The stone garden, and the cleft behind the waterfall. */
function garden(x, z, y, n1, n2) {
  const G = GARDEN,
    k =
      smooth(G.x0 - 3, G.x0, x) *
      (1 - smooth(G.x1 - 3 + 2 * n2, G.x1 + 7 + 3 * n1, x)) *
      smooth(G.z0 - 6, G.z0 + 3, z) *
      (1 - smooth(G.z1 - 3, G.z1 + 10, z))
  if (k > 0) {
    y = lerp(y, G.y, k)
    if (k > 0.7) own = 'sand'
  }
  const c = CAVE,
    dx = x - c.x,
    dz = z - c.z,
    u = dx * CS + dz * CC,
    v = abs(dx * CC - dz * CS)
  if (u > c.r0 - 2 && u < c.r1 + 3 && v < c.w + 1.2 && y > c.y) {
    const m = max(smooth(c.w, c.w + 1.2, v), smooth(c.r0, c.r0 - 2, u))
    y = lerp(c.y, y, m * m)
    own = m < 0.5 ? 'sand' : null
    if (m > 0.2) steep = 1
  }
  return y
}
const CS = sin(CAVE.a),
  CC = cos(CAVE.a)
/** The old road under the mist. */
function stoneRoad(x, z, y, n2, n3) {
  const d = abs(x - LEAP.x(z)),
    w = z > LEAP.lip ? 9 : 6 + 4 * smooth(78, 100, z),
    k = 1 - smooth(w, w + 4 + n2, d)
  if (k <= 0) return y
  const yp = LEAP.y(z) - 0.25 * smooth(w - 3, w, d) + 0.25 * n3 * smooth(w - 2, w, d)
  if (y >= yp && d >= w) return y
  if (y < yp) steep = max(steep, 1 - k)
  if (d < w - 1.3 && z < LEAP.lip) own = 'cobble'
  else if (k > 0.8) own = 'grass'
  return lerp(y, yp, k)
}
/** The ramp under the shrine stair, and the yard at its top. */
function stair(x, z, y) {
  const L = STAIR.n * 1.25,
    up = clamp(STAIR.z0 - z, 0, L),
    w = STAIR.z0 - z > L ? 9 : 4.6,
    k = (1 - smooth(w, w + 5, abs(x - STAIR.x))) * (1 - smooth(-143, -151, z))
  if (k > 0.5 && steep < 1) steep = 0
  return lerp(y, STAIR.y + up * STAIR.rise, k)
}
export function height(x, z, q) {
  const a = abs(q.d),
    out = (a > q.dist ? a : q.dist) - q.w / 2,
    n1 = noise2(x * 0.045, z * 0.045),
    n2 = noise2(x * 0.13 + 40, z * 0.13),
    n3 = noise2(x * 0.31, z * 0.31 + 9),
    s = q.s
  let y = base(x, z) - 0.4
  own = null
  wet = false
  y = q.d < 0 ? inside(y, out, s > 575 && s < 720, n1, n2, n3) : outside(y, out, s, n1, n2, n3)
  if (s > M.e4 && s < M.ridge + 34) y = terrace(x, z, y)
  y = pillars(x, z, y, n2, n3)
  if (x > 8 && z > -6 && z < 138) y = garden(x, z, y, n1, n2)
  if (z < LEAP.from + 4 && z > LEAP.to && x < -128 && x > -160) y = stoneRoad(x, z, y, n2, n3)
  if (z < STAIR.z0 + 3 && z > -152 && x < STAIR.x + 16 && x > STAIR.x - 16) y = stair(x, z, y)
  if (x < -170 && z < -40) {
    const c = CLEARING,
      d = far(x - c.x, z - c.z)
    if (d < c.r + 9) {
      const k = 1 - smooth(c.r, c.r + 9, d + 1.5 * n2)
      y = lerp(y, c.y, k)
      if (k > 0.5) steep = 0
    }
  }
  if (x > -122 && z > -100 && z < 88) {
    const gd = gorge(x, z) + 3 * n2 + 3.5 * n1
    if (gd < 17) {
      if (y > WATER) {
        y = WATER
        wet = true
      }
    } else {
      if (gd < 25 && y > 0) steep = max(steep, 0.6) // sheer walls, water from side to side: a fall ends in a splash
      const tea = far(x + 22, z + 71)
      if (tea < 28 && q.d < 0) {
        const k = 1 - smooth(18, 27, tea + 2 * n2)
        y = lerp(y, min(9.4, base(x, z) - 0.12), k)
        if (k > 0.6) steep = 0
      }
    }
  }
  const ex = min(min(x - BOUNDS[0], BOUNDS[2] - x), min(z - BOUNDS[1], BOUNDS[3] - z))
  if (ex < 46) y = lerp(-46, y, smooth(2, 46, ex + 5 * n1))
  if (wet && y > WATER - 1) {
    y = WATER
    kind = 'water'
  } else kind = own || (steep > 0.45 ? 'gravel' : y < FLOOR + 9 ? 'sand' : 'grass')
  return y
}
export const surface = () => kind

/** The holes noPits found, baked: [cell, height] pairs. If the land changes, run tools/pits.mjs; it says when this list is out of date. */
export function fillPits(w, list) {
  for (let i = 0; i < list.length; i += 2) if (w.h[list[i]] < list[i + 1]) w.h[list[i]] = list[i + 1]
}
/** No traps: wherever a car can fall or roll to, it can drive back from. Finds the holes in the finished land and raises each into a slope that leads out by its lowest side. */
export function noPits(w, climb = 0.43) {
  const W = w.hw,
    H = w.hh,
    N = W * H,
    h = w.h,
    wet = w.surf,
    near = w.edge,
    st = new Int32Array(N),
    O = [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1],
    D = [2, 2, 2, 2, 2.83, 2.83, 2.83, 2.83],
    rim = new Uint8Array(N)
  for (let i = 0; i < W; i++) rim[i] = rim[N - 1 - i] = 1
  for (let j = 0; j < H; j++) rim[j * W] = rim[j * W + W - 1] = 1
  const flood = (back) => {
    const m = new Uint8Array(N)
    let n0 = 0
    for (let k = 0; k < N; k++)
      if (near[k] < 0.3) {
        m[k] = 1
        st[n0++] = k
      }
    while (n0) {
      const k = st[--n0],
        y = h[k],
        road = near[k] < 0.3
      for (let e = 0; e < 8; e++) {
        const n = k + O[e]
        if (m[n] || rim[n] || wet[n] === 5) continue
        if (back ? y - h[n] <= climb * D[e] : h[n] - y <= 0.6 * D[e] || road) {
          m[n] = 1
          st[n0++] = n
        }
      }
    }
    return m
  }
  const there = flood(false),
    home = flood(true),
    done = new Uint8Array(N),
    Q = []
  let raised = 0 // Q: a heap, lowest exit first; every cell is settled once, from a neighbour that already leads out
  const push = (v, n) => {
      let i = Q.push([v, n]) - 1
      while (i > 0) {
        const p = (i - 1) >> 1
        if (Q[p][0] <= Q[i][0]) break
        ;[Q[p], Q[i]] = [Q[i], Q[p]]
        i = p
      }
    },
    pop = () => {
      const t = Q[0],
        l = Q.pop()
      if (Q.length) {
        Q[0] = l
        let i = 0
        for (;;) {
          const a = i * 2 + 1,
            b = a + 1
          let m = i
          if (a < Q.length && Q[a][0] < Q[m][0]) m = a
          if (b < Q.length && Q[b][0] < Q[m][0]) m = b
          if (m === i) break
          ;[Q[m], Q[i]] = [Q[i], Q[m]]
          i = m
        }
      }
      return t
    }
  const relax = (k, v) => {
    for (let e = 0; e < 8; e++) {
      const n = k + O[e]
      if (there[n] && !home[n] && !done[n] && !rim[n] && wet[n] !== 5) push(Math.max(h[n], v - climb * D[e] * 0.97), n)
    }
  }
  for (let k = 0; k < N; k++) {
    if (!there[k] || home[k]) continue
    for (let e = 0; e < 8; e++) if (home[k + O[e]]) push(Math.max(h[k], h[k + O[e]] - climb * D[e] * 0.97), k)
  }
  while (Q.length) {
    const [v, n] = pop()
    if (done[n]) continue
    done[n] = 1
    if (v > h[n]) {
      h[n] = v
      raised++
    }
    relax(n, h[n])
  }
  return raised
}
