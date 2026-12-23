// node tools/pits.mjs <map> [steepest climb, default 0.55]: where can a car fall in, or roll in, and not get out again?
// The land as a grid: going down is always possible, going up only as steeply as the car can climb from a standstill on that ground. Whatever the road can lead to, but which cannot lead back to the road, is a pit.
import { buildMap, HCELL } from '../src/kit/world.js'
import { Road } from '../src/core/road.js'
import { Ground } from '../src/car/ground.js'
const id = process.argv[2],
  climb = +(process.argv[3] || 0.55),
  map = (await import(`../src/maps/${id}.js`)).default,
  { data: D } = buildMap(map),
  R = Road.from(D.road),
  G = new Ground(D, R),
  W = D.hw,
  H = D.hh,
  h = D.h,
  N = W * H,
  ok = new Uint8Array(N),
  near = new Float32Array(N),
  q = {}
for (let k = 0; k < N; k++) {
  const x = D.x0 + (k % W) * HCELL,
    z = D.z0 + ((k / W) | 0) * HCELL
  ok[k] = G.surface(x, z) === 'water' ? 2 : 0
  near[k] = D.edge[k]
}
const solid = new Uint8Array(N),
  S = D.solids
for (let i = 1; i < D.objects; i++) {
  const o = i * 16
  if (!(S[o + 11] & 1) || S[o + 7] < 1e5) continue
  const x = S[o],
    z = S[o + 1],
    hx = S[o + 2],
    hz = S[o + 3],
    c = Math.cos(S[o + 4]),
    s = Math.sin(S[o + 4]),
    r = Math.hypot(hx, hz)
  for (let a = Math.floor((x - r - D.x0) / HCELL); a <= (x + r - D.x0) / HCELL; a++)
    for (let b = Math.floor((z - r - D.z0) / HCELL); b <= (z + r - D.z0) / HCELL; b++) {
      if (a < 0 || b < 0 || a >= W || b >= H) continue
      const dx = D.x0 + a * HCELL - x,
        dz = D.z0 + b * HCELL - z
      if (Math.abs(dx * c - dz * s) < hx && Math.abs(dx * s + dz * c) < hz && h[b * W + a] > S[o + 5] - 1) solid[b * W + a] = 1
    }
}
const nb = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ],
  road = (k) => near[k] < 0.3,
  step = (a, b, d) => (h[b] - h[a]) / (HCELL * d) <= climb,
  flood = (seed, back) => {
    const m = new Uint8Array(N),
      st = []
    for (let k = 0; k < N; k++)
      if (seed(k)) {
        m[k] = 1
        st.push(k)
      }
    while (st.length) {
      const k = st.pop(),
        i = k % W,
        j = (k / W) | 0
      for (const [a, b] of nb) {
        const x = i + a,
          y = j + b
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue
        const n = y * W + x
        if (m[n] || solid[n] || ok[n] === 2) continue
        if (back ? step(n, k, a && b ? 1.414 : 1) : step(k, n, a && b ? 1.414 : 1) || road(k)) {
          m[n] = 1
          st.push(n)
        }
      }
    }
    return m
  }
const there = flood(road, false),
  home = flood(road, true),
  seen = new Uint8Array(N),
  pits = []
for (let k = 0; k < N; k++) {
  if (seen[k] || !there[k] || home[k]) continue
  const st = [k],
    c = []
  seen[k] = 1
  while (st.length) {
    const n = st.pop()
    c.push(n)
    for (const [a, b] of nb) {
      const m = n + b * W + a
      if (m > 0 && m < N && !seen[m] && there[m] && !home[m]) {
        seen[m] = 1
        st.push(m)
      }
    }
  }
  if (c.length < 6) continue
  let x = 0,
    z = 0,
    lo = 1e9,
    e = 1e9
  for (const n of c) {
    x += n % W
    z += (n / W) | 0
    lo = Math.min(lo, h[n])
    e = Math.min(e, near[n])
  }
  x = D.x0 + (x / c.length) * HCELL
  z = D.z0 + (z / c.length) * HCELL
  R.nearest(x, z, -1, q)
  pits.push({
    area: c.length * HCELL * HCELL,
    s: Math.round(q.s),
    side: q.d > 0 ? 'left' : 'right',
    from: +e.toFixed(1),
    deep: +(q.y - lo).toFixed(1),
    x: Math.round(x),
    z: Math.round(z)
  })
}
pits.sort((a, b) => b.area - a.area)
console.log(`${id}: ${pits.length} pits a car cannot climb out of (steeper than ${climb * 100} %)`)
for (const p of pits.slice(0, 24))
  console.log(
    `  s ${String(p.s).padStart(4)} ${p.side.padEnd(5)} ${p.from} m from the road edge, ${p.area} m2, ${p.deep} m below the road, at ${p.x}, ${p.z}`
  )
process.exit(pits.some((p) => p.from < 30) ? 1 : 0)
