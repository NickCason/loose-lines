// Small maths used everywhere, in the worker, in tests and on the page. No dependencies.
export const TAU = Math.PI * 2
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt) // share of the way to go this step, frame-rate independent
export const approach = (x, to, step) => (x < to ? Math.min(x + step, to) : Math.max(x - step, to))
export const wrapPi = (a) => {
  a = (a + Math.PI) % TAU
  return (a < 0 ? a + TAU : a) - Math.PI
}

/** Whichever of the first n of these is nearest to x z. */
export function nearest(list, n, x, z) {
  let best = list[0]
  for (let i = 1; i < n; i++) if (Math.hypot(list[i].x - x, list[i].z - z) < Math.hypot(best.x - x, best.z - z)) best = list[i]
  return best
}

/** Seeded random numbers. r() in 0..1, plus the helpers map builders reach for. */
export function rng(seed = 1) {
  let a = typeof seed === 'string' ? hashStr(seed) : (seed * 2654435761) >>> 0
  const r = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  r.range = (lo, hi) => lo + (hi - lo) * r()
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r()) // both ends included
  r.sign = () => (r() < 0.5 ? -1 : 1)
  r.pick = (list) => list[Math.floor(r() * list.length)]
  r.chance = (p) => r() < p
  r.norm = () => (r() + r() + r() + r() - 2) * 0.8 // about -1.6..1.6, mostly near 0
  r.fork = (tag) => rng((a ^ hashStr(String(tag))) >>> 0)
  return r
}
export function hashStr(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth value noise, -1..1 */
export function noise2(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y)
  let u = x - xi,
    v = y - yi
  u = u * u * u * (u * (u * 6 - 15) + 10)
  v = v * v * v * (v * (v * 6 - 15) + 10)
  const a = hash2(xi, yi),
    b = hash2(xi + 1, yi),
    c = hash2(xi, yi + 1),
    d = hash2(xi + 1, yi + 1)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}
export function fbm(x, y, oct = 4) {
  let s = 0,
    a = 0.5,
    n = 0
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y)
    n += a
    a *= 0.5
    const t = x * 1.6 + y * 1.2
    y = y * 1.6 - x * 1.2
    x = t + 17.3
  }
  return s / n
}

/** Ear clipping for a simple polygon [[x,y],...]; returns index triples. Good for tens of points. */
export function earcut(p) {
  const n = p.length
  if (n < 3) return []
  const idx = [...p.keys()]
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = p[i],
      b = p[(i + 1) % n]
    area += a[0] * b[1] - b[0] * a[1]
  }
  if (area < 0) idx.reverse()
  const out = [],
    cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  let guard = n * n
  while (idx.length > 3 && guard-- > 0) {
    let cut = false
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length],
        ib = idx[i],
        ic = idx[(i + 1) % idx.length],
        a = p[ia],
        b = p[ib],
        c = p[ic]
      if (cross(a, b, c) <= 1e-12) continue
      let ok = true
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue
        const q = p[j]
        if (cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0) {
          ok = false
          break
        }
      }
      if (ok) {
        out.push(ia, ib, ic)
        idx.splice(i, 1)
        cut = true
        break
      }
    }
    if (!cut) {
      out.push(idx[0], idx[1], idx[2])
      idx.splice(1, 1)
    }
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2])
  return out
}
