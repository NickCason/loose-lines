// The blank sheet: whatever somebody scribbles, it has to become a road that can be driven. A few scribbles are planned, one is driven, and a world grows on every paper.
// LONG=1 tools/tests.sh test/drawn.test.mjs does it with all of scribbles.mjs, three laps round each of them on each paper: some 230 drives, several minutes. For whoever changes how roads or styles are made.
import test from 'node:test'
import assert from 'node:assert/strict'
import { hashStr, rng } from '../src/core/math.js'
import { LETTERS, packTrack, STEPS, tidy, unpackTrack } from '../src/core/pack.js'
import { Road } from '../src/core/road.js'
import { Car } from '../src/car/physics.js'
import { Ground } from '../src/car/ground.js'
import { buildMap } from '../src/kit/world.js'
import { planned, sheet } from '../src/maps/drawn.js'
import { sheetOf } from '../src/maps/drawn/daily.js'
import { ground } from '../src/maps/drawn/ground.js'
import { LONG, SHORT, take } from '../src/maps/drawn/line.js'
import { survey } from '../src/maps/drawn/site.js'
import { STYLES } from '../src/maps/drawn/styles.js'
import { lay } from '../src/maps/drawn/track.js'
import { Bot } from '../src/race/bot.js'
import { Session } from '../src/race/session.js'
import { Solids } from '../src/race/solids.js'
import { blind } from './headless.mjs'
import { SCRIBBLES } from './scribbles.mjs'

const LONG_ONE = !!process.env.LONG,
  NAMES = LONG_ONE ? Object.keys(SCRIBBLES) : ['circle', 'eight', 'leo'],
  lines = new Map(NAMES.map((n) => [n, take(SCRIBBLES[n])])),
  dt = 1 / 120
/** The track by itself, on hilly ground with nothing on it. */
const bare = (steps) => {
  const T = lay(planned(steps), { hill: (x, z, half) => 1 + 0.04 * (z + half[1]), dig: 2, floor: 0.4 })
  return {
    id: 'bare',
    seed: 1,
    road: T.road,
    bridges: T.bridges,
    start: T.start,
    ...ground(T, { height: (x, z) => 1 + 0.04 * Math.max(0, z + T.half[1]), surface: () => 'grass' }),
    build: (w) => survey(w, T, { seed: 1, title: '' })
  }
}
/** Some laps by a bot. Returns what went wrong, as words with the place; nothing if it was a good drive. */
function drive(map, laps = LONG_ONE ? 3 : 1) {
  const { data } = buildMap(map),
    road = Road.from(data.road),
    on = new Ground(data, road),
    solids = new Solids(data, null, on),
    c = new Car(on),
    bot = new Bot(c, road, { skill: 0.78, loose: 0.6, seed: 3 }),
    L = road.length,
    p = road.at(map.start - 8, 0, {}),
    wrong = [],
    at = (what) => wrong.push(`${what} at ${Math.round(c.s)} m`)
  c.place(p.x, p.y, p.z, p.yaw)
  let far = 0,
    last = c.s,
    t = 0,
    still = 0,
    lost = 0,
    inside = 0
  while (far < L * laps && wrong.length < 3) {
    c.step(dt, bot.step(dt))
    solids.car(c, t)
    t += dt
    const ds = c.s - last - Math.round((c.s - last) / L) * L
    if (Math.abs(ds) < 40) far += ds
    last = c.s
    still = c.speed < 1.5 ? still + dt : 0
    lost = c.grounded && !c.on && c.c.edge > 2 && c.c.roadY - c.y > 2.5 ? lost + dt : 0
    inside = solids.inside(c.x, c.y + 0.6, c.z) ? inside + dt : 0
    if (still > 3) at('stuck')
    if (lost > 1.5) at('in a pit')
    if (inside > 0.1) at('in a wall')
    if (still > 3) still = -1e9
    if (lost > 1.5) lost = -1e9
    if (inside > 0.1) inside = -1e9
    if (t > (L * laps) / 9) {
      at('too slow')
      break
    }
  }
  return { wrong, data, road }
}
const broken = (data) =>
  data.chunks.some((c) => [c.pos, c.lp].some((a) => a.some((v) => !Number.isFinite(v)))) ? 'a place that is no number' : ''

/** Everything that moves by the clock on this map moves: the parts are borrowed from other maps, and whoever changes them there should hear about it here. */
function alive(map, data) {
  data.waterY = map.water?.y
  const S = new Session(blind(), map, data, { quality: 1 })
  S.hero._stand()
  S.skip = true
  for (let i = 0; i < 12; i++) S.frame(1 / 20, {}, 16 / 9)
  S.dispose()
}
/** One number for everything that was drawn. */
const ink = (data) => data.chunks.reduce((s, c) => [c.pos, c.lp].reduce((q, A) => A.reduce((h, v) => (h * 31 + v) % 1e9, q), s), 7)
let first = null // [recipe, its ink]

test('any line at all becomes a road: closed, of a good length, no corner too tight, nowhere too close to itself, bridges where it crosses', () => {
  for (const [name, steps] of lines) {
    const T = lay(planned(steps)),
      R = T.R,
      say = (t) => `${name}: ${t}`
    assert.ok(R.length > SHORT - 30 && R.length < LONG + 40, say(`${R.length.toFixed(0)} m long`))
    let tight = 1e9,
      steep = 0,
      close = 1e9
    const jump = (i) => T.jumps.some((j) => Math.abs(i * R.ds - j.s) < 40),
      floats = (i) => T.bridges.some(([a, b]) => (a < b ? i * R.ds > a && i * R.ds < b : i * R.ds > a || i * R.ds < b)),
      crossing = (i) => T.crossings.some((c) => Math.hypot(R.x[i] - c.x, R.z[i] - c.z) < 46)
    for (let i = 0; i < R.n; i++) {
      tight = Math.min(tight, 1 / Math.max(1e-6, Math.abs(R.k[i])) - R.w[i] / 2)
      if (!jump(i)) steep = Math.max(steep, Math.abs(Math.tan(R.pitch[i])))
      if (i % 4 || floats(i) || crossing(i)) continue
      for (let j = i + 60; j < R.n; j += 4)
        if (R.n - j + i > 60 && !floats(j)) close = Math.min(close, Math.hypot(R.x[i] - R.x[j], R.z[i] - R.z[j]) - (R.w[i] + R.w[j]) / 2)
    }
    assert.ok(tight > 5, say(`the inside of a corner has a radius of ${tight.toFixed(1)} m`))
    assert.ok(steep < 0.21, say(`climbs ${(steep * 100).toFixed(0)} %`))
    assert.ok(close > 7, say(`two stretches are ${close.toFixed(1)} m apart`))
    for (const c of T.crossings) assert.ok(c.rise > 6, say(`only ${c.rise.toFixed(1)} m of room under a bridge`))
  }
})
test('a bot drives round the bare road without getting stuck or falling into a pit', () => {
  const mine = LONG_ONE ? NAMES : ['eight'],
    bad = mine.flatMap((name) => drive(bare(lines.get(name))).wrong.map((q) => `${name}: ${q}`))
  assert.deepEqual(bad, [])
})
for (const [k, style] of STYLES.entries()) {
  const mine = LONG_ONE ? NAMES : [k === 1 ? 'eight' : 'circle']
  test(`${style.name}: ${LONG_ONE ? 'a bot drives round every one, and nothing in its way is unbreakable' : 'a world grows round a line, and everything in it moves'}`, async () => {
    const bad = []
    for (const name of mine) {
      const id = packTrack({ style: k, steps: lines.get(name), title: name }),
        map = await sheet(id),
        { wrong, data } = LONG_ONE ? drive(map) : { wrong: [], data: buildMap(map).data },
        s = data.stats
      if (k === 2) first ||= [id, ink(data)]
      if (name === mine[0]) alive(map, data)
      if (broken(data)) wrong.push(broken(data))
      if (s.vertices > 330000 || s.strokes > 130000 || s.objects > 6500) wrong.push(`too much of everything: ${JSON.stringify(s)}`)
      for (const v of ['hero', 'menu']) if (!data.spots[v]) wrong.push(`no spot "${v}"`)
      bad.push(...wrong.map((q) => `${name}: ${q}`))
    }
    assert.deepEqual(bad, [])
  })
}
test('the same line gives the same world, stroke by stroke', { skip: !LONG_ONE }, async () => {
  const [id, sum] = first
  assert.equal(ink(buildMap(await sheet(id)).data), sum)
})
test('a link brings back every step, the paper and the name; a damaged one is noticed', () => {
  const r = rng(3),
    letters = [...'abcdefgh ABC  xyz0123456789!?&,.-ßéΣ你😀']
  let long = 0
  for (let i = 0; i < (LONG_ONE ? 3000 : 200); i++) {
    const steps = Array.from({ length: r.int(1, STEPS) }, () => r.int(0, 63)),
      title = tidy(Array.from({ length: r.int(0, 28) }, () => r.pick(letters)).join('')),
      style = r.int(0, 40),
      mood = r.chance(0.5) ? r.int(1, 9) : 0,
      id = packTrack({ style, steps, title, mood })
    assert.deepEqual(unpackTrack(id), { style, steps, title, mood })
    assert.match(id, /^[\w-]*[A-Za-z0-9]$/) // nothing that a program for messages would cut off or change
  }
  for (const [name, steps] of lines) {
    const id = packTrack({ style: 3, steps, title: 'The Long Way to the Kitchen' })
    long = Math.max(long, id.length)
    assert.deepEqual(unpackTrack(id).steps, steps, name)
  }
  assert.ok(long < 140, `the longest is ${long} letters`)
  const id = packTrack({ style: 1, steps: lines.get('eight'), title: 'Heart' })
  let missed = 0
  for (let i = 0; i < id.length; i++) if (unpackTrack(id.slice(0, i) + (id[i] === 'Q' ? 'R' : 'Q') + id.slice(i + 1))) missed++
  assert.ok(missed < 4, `${missed} of ${id.length} wrong letters went by`)
  for (const junk of ['', 'heart', '%%%', 'A', '-'.repeat(400)]) assert.equal(unpackTrack(junk), null)
  // nobody draws as many steps as somebody could write into a link, and a road made of them takes long to work out
  for (const [name, steps] of lines) assert.ok(steps.length <= STEPS, `${name} has ${steps.length} steps`)
  assert.equal(unpackTrack(packTrack({ style: 0, steps: Array.from({ length: STEPS + 1 }, (_, i) => (i % 2) * 32) })), null)
})
test('a name in a link is a name and nothing else', () => {
  const steps = lines.get('circle'),
    back = (title) => unpackTrack(packTrack({ style: 0, steps, title })).title
  assert.equal(back('<img src=x onerror=alert(1)>'), 'img src=x onerror=alert(1)')
  assert.equal(back('  Over\n &‮  Under '), 'Over & Under')
  assert.equal([...back('x'.repeat(90))].length, LETTERS)
})
// Every link that was ever sent, and every day that somebody shares with somebody else, hangs on these numbers. If a test below fails, the rules for making roads have changed: then pack.js needs a new EDITION, and the old rules stay for the old links.
test('a line is the same road, and a day the same sheet, as in the edition that people have', () => {
  const roads = { eight: 2363001319, leo: 2895098537 },
    days = {
      '2026-12-25': 'XwvDa8bx2RTGEKQD9OVZ9VJhlGIavutoyS-BAu1-n8LD1hHbH_WRqopV5L4c',
      '2027-01-07': 'TyvFZ0NNXygBLwgIi64bDOYl2NjxiQQGlVNbyn96BQJ9GEb27CVHKzjFpzRA6vujw8EZXEQv8'
    },
    mm = (steps) =>
      hashStr(
        planned(steps)
          .P.map((p) => p.map((v) => Math.round(v * 1000)))
          .join()
      )
  for (const [name, sum] of Object.entries(roads)) assert.equal(mm(lines.get(name)), sum, name)
  for (const [key, id] of Object.entries(days)) assert.equal(sheetOf(key).id, id, key)
})
test('every day is another line on another paper', () => {
  const week = Array.from({ length: LONG_ONE ? 9 : 2 }, (_, i) => sheetOf(`2027-03-0${i + 1}`))
  assert.equal(new Set(week.map((q) => q.id)).size, week.length)
  assert.equal(new Set(week.map((q) => q.title)).size, week.length)
  week.forEach((q, i) => i && assert.notEqual(q.style, week[i - 1].style, 'the same paper two days running'))
  for (const q of week) assert.ok(unpackTrack(q.id) && STYLES[q.style] && [...q.title].length <= LETTERS, q.title)
})
