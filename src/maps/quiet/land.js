// The land: long dunes with one sharp crest each, a lake of salt, a canyon, a mesa. And the plates it is printed from (see src/ink/clear.js).
import { clamp, lerp, noise2, smooth } from '../../core/math.js'
import { BRIDGE, M, MESA, road } from './road.js'

const { abs, atan2, cos, exp, floor, hypot, log, max, min, sin, sqrt } = Math

export const BOUNDS = [-384, -448, 192, 320]
/** Low sun from the left of the start: everything stands half in the light and throws a long shadow over the road. */
export const SUN = [0.8, 0.52, 0.12]

// ---- the lake: dry salt, flat as a table at height 0
export const LAKE = { x: 18, z: 62, y: 0 }
/** How far the shore is from the middle of the lake, in direction a. */
export const reach = (a) => {
  const c = sin(a) / 108,
    s = cos(a) / 106
  return (1 + 0.09 * sin(2 * a + 0.4) + 0.06 * sin(3 * a + 2.1) + 0.035 * sin(5 * a + 1)) / sqrt(c * c + s * s)
}
/** Metres to the shore: + on the lake, - on the land. (True near the shore, which is all that matters.) */
export const shore = (x, z) => {
  const dx = x - LAKE.x,
    dz = z - LAKE.z
  return reach(atan2(dx, dz)) - hypot(dx, dz)
}

// ---- the canyon: how far from the edge of the road its walls stand, and how high the rock goes
export const WALLS = 19
export const inCanyon = (s) => smooth(M.mouth + 50, M.canyon1 + 24, s) * (1 - smooth(M.canyon4 + 16, M.needles + 16, s))
/** side +1 left, -1 right */
export const wallAt = (s, side) => 4.2 + 4.4 * (0.5 + 0.5 * noise2(s * 0.031 + side * 40, side * 7.7)) ** 1.4

/** The wall on the side of the sun is broken in four places, and there the light comes in. 1: open. */
export const GAPS = [M.canyon1 + 26, M.canyon2 + 34, M.canyon3 + 26, M.canyon4 + 6],
  GAP = 12
const gap = (s) => GAPS.reduce((a, q) => max(a, smooth(GAP + 5, GAP + 1.5, abs(s - q))), 0)

// ---- the mesa: a table, and a shelf cut into its side for the road
export const TABLE = 25.4,
  /** Metres from the turning point: the wall behind the road, and the rock face below it. */
  INNER = MESA.r - 12.5 - 3.4,
  OUTER = MESA.r + 12.5 + 6.2

// ---- ways that are not the road
/** A straight way from a to b, half as wide as `half`, cut into whatever stands there. floor(u): how high it runs, u metres from a. */
const cut = (a, b, half, floor) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = hypot(dx, dz)
  return { a, b, half, floor, l, ux: dx / l, uz: dz / l }
}
const onRim = (angle, r) => [MESA.x + sin(angle) * r, MESA.z + cos(angle) * r]
export const CUTS = {
    /** From the first gap in the canyon to the third, behind the rock. */
    slot: cut([-188, -9], [-120, -128], 4.7, (u) => 1.5 + 0.9 * smooth(0, 130, u) + 1.5 * smooth(20, 60, u) * (1 - smooth(80, 122, u))),
    /** Up through the wall of the mesa, over the table and down on the bridge. */
    table: cut(onRim(-2.6, MESA.r - 11.5), onRim(-1.15, INNER + 1), 4.8, (u) => lerp(16.2, TABLE, smooth(-7, 33, u)))
  },
  /** Between the thumb and the first finger of the hand the sand has made something to jump from. */
  MOUND = { x: -41, z: 160, ux: -0.694, uz: 0.72, len: 16, rise: 2, half: 4.2 }
const along = (c, x, z) => (x - c.a[0]) * c.ux + (z - c.a[1]) * c.uz,
  across = (c, x, z) => (x - c.a[0]) * c.uz - (z - c.a[1]) * c.ux

/** One dune after the other: a long slope up on the side of the wind, a sharp crest, a steep fall. The wind comes from where the sun stands. */
const WAVE = 74
export function dunes(x, z) {
  const bend = 19 * noise2(x * 0.0052 + 3, z * 0.0105) + 7 * noise2(x * 0.017, z * 0.026 + 7),
    u = (-x * 0.985 - z * 0.17 + bend) / WAVE,
    t = u - floor(u),
    n = floor(u),
    big = smooth(-0.55, 0.6, noise2(x * 0.0062 + n * 5.1, z * 0.0062 + n * 3.7)),
    up = (t / 0.68) ** 1.35,
    down = (1 - t) / 0.32,
    k = 12
  return (2.2 + 8.2 * big) * max(0, -log(exp(-k * up) + exp(-k * down)) / k)
}

/**
 * Near the road the land takes its height from the road, and goes back to dunes no more steeply than a car can climb. So there is a lowest and a highest land for every place, given by all the road within reach.
 * Worked out every eight metres, read in between. The shelf of the mesa and the bridge have no say: they stand on rock.
 */
const CELL = 8,
  CLIMB = 0.4,
  NX = (BOUNDS[2] - BOUNDS[0]) / CELL + 2,
  NZ = (BOUNDS[3] - BOUNDS[1]) / CELL + 2,
  LOWEST = new Float32Array(NX * NZ).fill(-1e3),
  HIGHEST = new Float32Array(NX * NZ).fill(1e3),
  // and the back of the rock the canyon is cut into
  ROCK = new Float32Array(NX * NZ)
/** Every cell less than R metres from p: fn(its number, how far it is). */
const round = (p, R, fn) => {
  const cell = (v, from, n) => clamp(Math.round((v - from) / CELL), 0, n - 1)
  for (let j = cell(p.z - R, BOUNDS[1], NZ); j <= cell(p.z + R, BOUNDS[1], NZ); j++)
    for (let i = cell(p.x - R, BOUNDS[0], NX); i <= cell(p.x + R, BOUNDS[0], NX); i++) {
      const dx = BOUNDS[0] + i * CELL - p.x,
        dz = BOUNDS[1] + j * CELL - p.z
      fn(j * NX + i, sqrt(dx * dx + dz * dz))
    }
}
for (let s = 0; s < road.length; s += 5) {
  if (s > M.mesa + 26 && s < BRIDGE[1]) continue
  const p = road.at(s, 0, {})
  // (farther away than this even the highest road has nothing to say to the highest dune)
  round(p, 76, (k, far) => {
    const d = max(0, far - p.w / 2 - 2.5) * CLIMB
    LOWEST[k] = max(LOWEST[k], p.y - d)
    HIGHEST[k] = min(HIGHEST[k], p.y + d)
  })
}
for (let s = M.mouth + 50; s < M.needles + 16; s += 8) {
  const top = 2 + WALLS * inCanyon(s)
  round(road.at(s, 0, {}), 92, (k, far) => (ROCK[k] = max(ROCK[k], top * (1 - smooth(26, 92, far)))))
}
const between = (F, x, z) => {
  const fx = (x - BOUNDS[0]) / CELL,
    fz = (z - BOUNDS[1]) / CELL,
    i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = j * NX + i
  return (F[k] * (1 - u) + F[k + 1] * u) * (1 - v) + (F[k + NX] * (1 - u) + F[k + NX + 1] * u) * v
}
const LOW = []
for (let s = M.needles; s < M.mesa + 60; s += 3) {
  const p = road.at(s, 0, {})
  LOW.push([p.x, p.z, p.w / 2])
}
/** Metres from the edge of the road that comes from the needles and goes under the bridge. */
const fromLow = (x, z) => {
  let best = 1e9
  for (const [a, b, r] of LOW) best = min(best, sqrt((x - a) * (x - a) + (z - b) * (z - b)) - r)
  return best
}
/** Where the road goes under the bridge, a wall stands on its right: the end of the long ridge the bones lie on. How far from the edge of the road, and between which places. */
export const ABUTMENT = { from: M.needles + 44, to: M.mesa + 34, gap: 7.5 }

export function height(x, z, q) {
  const wet = shore(x, z)
  if (wet > 0) return LAKE.y
  const s = q.s,
    out = max(abs(q.d), q.dist) - q.w / 2,
    r = hypot(x - MESA.x, z - MESA.z)
  // the shelf of the mesa: the table on one side, nothing on the other
  if (r < INNER + 9) {
    const c = CUTS.table,
      u = along(c, x, z),
      v = abs(across(c, x, z))
    if (u > -9 && u < c.l && c.floor(u) < TABLE - 0.1) {
      if (v < c.half + 1) return c.floor(u)
      if (v < c.half + 4 && r < INNER - 1) return lerp(c.floor(u), TABLE, smooth(c.half + 1.2, c.half + 4, v))
    }
    if (r < INNER - 3.6) return TABLE
  }
  // the desert goes on for ever; where this drawing of it ends it is flat
  const rim = min(x - BOUNDS[0], BOUNDS[2] - x, z - BOUNDS[1], BOUNDS[3] - z)
  let y = lerp(1, 1.6 + dunes(x, z), smooth(4, 70, rim))
  y *= smooth(0, 46, -wet) * 0.92 + 0.08 * smooth(0, 8, -wet)
  const lo = between(LOWEST, x, z),
    hi = between(HIGHEST, x, z)
  if (lo <= hi) y = clamp(y, lo, hi)
  else y = fromLow(x, z) < ABUTMENT.gap + 4 ? hi : lo
  if (r < OUTER + 9) y = r < MESA.r && s > M.mesa && s < BRIDGE[0] ? q.y : min(y, 3.6)
  const top = between(ROCK, x, z)
  if (top > 2 && out > 0 && s < M.mesa) {
    const near = s > M.mouth + 40 && s < M.needles + 20,
      w = near ? wallAt(s, q.d > 0 ? 1 : -1) : 3,
      low = near && q.d < 0 ? 1 - 0.8 * gap(s) * (1 - smooth(34, 70, out)) : 1
    y = max(y, lerp(q.y, low * top * (1 + 0.13 * noise2(x * 0.03, z * 0.03 + 5)), smooth(w + 1.2, w + 5.5, out)))
    const c = CUTS.slot,
      u = along(c, x, z),
      v = abs(across(c, x, z))
    if (u > -4 && u < c.l + 4 && v < c.half + 4.2) y = min(y, lerp(c.floor(u), y, smooth(c.half + 1.6, c.half + 4.2, v)))
  }
  if (abs(x - MOUND.x) < 26 && abs(z - MOUND.z) < 26) {
    const c = MOUND,
      u = (x - c.x) * c.ux + (z - c.z) * c.uz,
      v = abs((x - c.x) * c.uz - (z - c.z) * c.ux)
    y += c.rise * smooth(-c.len, 0, u) * (1 - smooth(0.4, 3.4, u)) * (1 - smooth(c.half, c.half + 3.4, v))
  }
  return y
}

export const surface = (x, z) => (shore(x, z) > 0 ? 'concrete' : 'sand')

// ---- the plates
/**
 * Four pictures of the land in one, a value every two metres. The page cuts sharp edges out of them wherever a value goes through zero:
 * how far a slope is turned toward the sun, how far the ground is above the shadow of what stands before it, metres to the shore of the lake, metres to the road.
 */
export function plates(w, sun = SUN) {
  const W = w.hw,
    H = w.hh,
    h = w.h,
    n = W * H,
    out = new Uint16Array(n * 4),
    soft = blur(blur(h, W, H), W, H),
    l = hypot(...sun),
    [sx, sy, sz] = sun.map((v) => v / l),
    flat = hypot(sx, sz),
    dark = shadows(h, W, H, sx / flat, sz / flat, sy / flat)
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) {
      const a = max(i - 1, 0),
        b = min(i + 1, W - 1),
        c = max(j - 1, 0),
        d = min(j + 1, H - 1),
        gx = (soft[j * W + a] - soft[j * W + b]) / (2 * (b - a)),
        gz = (soft[c * W + i] - soft[d * W + i]) / (2 * (d - c)),
        light = (gx * sx + sy + gz * sz) / hypot(gx, 1, gz)
      out[k * 4] = half(light * 4)
      out[k * 4 + 1] = half(clamp(h[k] - dark[k], -8, 8))
      out[k * 4 + 2] = half(clamp(shore(w.x0 + i * 2, w.z0 + j * 2), -80, 80))
      out[k * 4 + 3] = half(clamp(w.edge[k], -16, 400))
    }
  return out
}
const blur = (h, W, H) => {
  const a = new Float32Array(h.length),
    b = new Float32Array(h.length)
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) a[k] = (h[k - (i > 0)] + 2 * h[k] + h[k + (i < W - 1)]) / 4
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) b[k] = (a[k - (j > 0 ? W : 0)] + 2 * a[k] + a[k + (j < H - 1 ? W : 0)]) / 4
  return b
}
/** How high the shadow reaches over every place: walk toward the sun and see what sticks out. */
function shadows(h, W, H, dx, dz, rise) {
  const o = new Float32Array(h.length),
    top = h.reduce((a, b) => max(a, b), 0),
    // steps of one cell along the longer way, so that one of the two coordinates is always whole
    m = max(abs(dx), abs(dz)),
    ux = dx / m,
    uz = dz / m,
    drop = (rise * 2) / m
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) {
      let best = -99
      for (let n = 1, x = i + ux, z = j + uz, y = -drop; ; n++, x += ux, z += uz, y -= drop) {
        if (top + y < h[k] - 8 || x < 0 || z < 0 || x >= W - 1 || z >= H - 1) break
        const a = floor(x),
          b = floor(z),
          u = x - a,
          v = z - b,
          q = b * W + a,
          t = (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + W] * (1 - u) + h[q + W + 1] * u) * v + y
        if (t > best) best = t
      }
      o[k] = best
    }
  return o
}
/** A number in sixteen bits, as the graphics card likes it. */
const F = new Float32Array(1),
  I = new Uint32Array(F.buffer)
function half(v) {
  F[0] = v
  const b = I[0],
    s = (b >>> 16) & 0x8000,
    e = ((b >>> 23) & 255) - 112
  return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | ((b >>> 13) & 1023)
}
