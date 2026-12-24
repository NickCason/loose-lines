// node tools/mapcheck.mjs <id>[:mood] : is this map fair, legal and light enough? For a drawn track, its id is what follows #track= in the address.
import { buildMap } from '../src/kit/world.js'
import { Road } from '../src/core/road.js'
import { find } from '../src/maps/list.js'
import { dress } from '../src/weather/moods.js'
const [id, mood] = process.argv[2].split(':'),
  map = dress(await find(id), mood),
  bad = [],
  warn = []
let t = performance.now()
const { data: D } = buildMap(map)
t = performance.now() - t
const R = Road.from(D.road),
  L = R.length,
  st = D.stats
if (L < 1050 || L > 1600) warn.push(`road is ${L.toFixed(0)} m (want 1100 to 1500)`)
let rMin = 1e9,
  gMax = 0,
  at = 0,
  gs = 0
for (let i = 0; i < R.n; i++) {
  const r = 1 / Math.max(1e-6, Math.abs(R.k[i]))
  if (r < rMin) {
    rMin = r
    at = i
  }
  const g = Math.abs(Math.tan(R.pitch[i]))
  if (g > gMax) {
    gMax = g
    gs = i
  }
  if (r < R.w[i] / 2 + 3) bad.push(`corner too tight at s=${(i * R.ds).toFixed(0)}: radius ${r.toFixed(1)}, width ${R.w[i].toFixed(1)}`)
}
if (gMax > 0.17) warn.push(`steepest grade ${(gMax * 100).toFixed(0)} % at s=${(gs * R.ds).toFixed(0)}`)
for (let i = 0; i < R.n; i += 4)
  for (let j = i + 60; j < R.n; j += 4) {
    if (R.n - j + i < 60) continue
    const d = Math.hypot(R.x[i] - R.x[j], R.z[i] - R.z[j]) - (R.w[i] + R.w[j]) / 2
    if (d < 9 && Math.abs(R.y[i] - R.y[j]) < 5.5) {
      bad.push(`road runs into itself: s=${(i * R.ds).toFixed(0)} and s=${(j * R.ds).toFixed(0)}, ${d.toFixed(1)} m apart`)
      i += 24
      break
    }
  }
const S = D.solids,
  q = {},
  on = new Map()
for (let k = 1; k < D.objects; k++) {
  const o = k * 16,
    fl = S[o + 11]
  if (!(fl & 1)) continue
  const [x, z, hx, hz, yaw, y0, y1, hp] = S.subarray(o, o + 8),
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  let e = 1e9,
    near = null
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, 0],
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0]
  ]) {
    const px = x + a * hx * c + b * hz * s,
      pz = z - a * hx * s + b * hz * c
    R.nearest(px, pz, -1, q)
    const w = Math.abs(q.d) - q.w / 2
    if (q.dist < q.w && w < e && y0 < q.y + 2.2 && y1 > q.y + 0.35) {
      e = w
      near = q.s
    }
  }
  const nm = D.names[D.nameId[k]] || 'object'
  if (e < -0.3 && !(fl & 4)) {
    const key = nm
    on.set(key, [(on.get(key)?.[0] || 0) + 1, near?.toFixed(0)])
  }
  if (e < 2 && hp > 1e5) warn.push(`unbreakable ${nm} within ${e.toFixed(1)} m of the road edge at s=${near.toFixed(0)}`)
}
for (const [n, [c, s]] of on) bad.push(`${c} x "${n}" stands on the road (first near s=${s})`)
if (st.vertices > 330000) bad.push('too many vertices')
if (st.strokes > 130000) bad.push('too many strokes')
if (st.objects > 6500) bad.push('too many objects')
if (t > 2500) bad.push(`slow to build: ${t.toFixed(0)} ms`)
else if (t > 1200) warn.push(`build takes ${t.toFixed(0)} ms (busy machine?)`)
for (const k of ['hero', 'menu']) if (!D.spots[k]) bad.push(`no "${k}" spot`)
if (Object.keys(D.spots).length < 6) warn.push('fewer than six camera spots')
if (D.people.length < 25) warn.push(`only ${D.people.length} scale figures`)
if (map.start === undefined) bad.push('no start')
for (const c of D.chunks)
  for (const a of [c.pos, c.lp])
    for (let i = 0; i < a.length; i += 97)
      if (!Number.isFinite(a[i])) {
        bad.push('NaN in geometry')
        i = 1e9
      }
console.log(
  JSON.stringify({
    ...st,
    people: D.people.length,
    solids: [...Array(D.objects).keys()].filter((k) => S[k * 16 + 11] & 1).length,
    road: Math.round(L),
    tightest: +rMin.toFixed(1),
    at: Math.round(at * R.ds),
    grade: +(gMax * 100).toFixed(1),
    ms: Math.round(t),
    bytes: (D.chunks.reduce((a, c) => a + c.pos.byteLength * 2.7 + c.lp.byteLength * 1.5, 0) / 1e6) | 0
  })
)
for (const w of warn.slice(0, 20)) console.log('warn ', w)
for (const b of bad.slice(0, 30)) console.log('BAD  ', b)
console.log(bad.length ? `FAIL (${bad.length})` : 'PASS')
process.exit(bad.length ? 1 : 0)
