// A lap in a link: it comes back as it was driven, it is small, and whatever a stranger puts into the address, nothing breaks and nothing but letters is shown.
import test from 'node:test'
import assert from 'node:assert/strict'
import { drive, open } from './headless.mjs'
import { FLEET, inksOf, PAINTS } from '../src/car/fleet.js'
import { wrapPi } from '../src/core/math.js'
import { packTrack } from '../src/core/pack.js'
import { MODS } from '../src/maps/list.js'
import { card, lap, LETTERS, plain, read, sixths, write } from '../src/race/post.js'

const LONG = !!process.env.LONG,
  kept = {}
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => (kept[k] = String(v)) }
/** A road like a bent coin, with a hill in it: a lap takes a quarter of a minute. */
MODS.ring = async () => ({
  default: {
    id: 'ring',
    name: 'Ring',
    seed: 3,
    start: 30,
    bounds: [-128, -128, 128, 128],
    road: [
      [70, 0, 0],
      [55, 45, 2],
      [0, 60, 6],
      [-30, 25, 4],
      [-75, 20, 1],
      [-70, -40, 0],
      [0, -60, 0],
      [50, -45, 0]
    ].map(([x, z, y]) => [x, z, y, 12, 0, 'asphalt']),
    build() {}
  }
})
/** Laps by a bot. skill: for each lap. */
async function laps(id, skill, opt = {}) {
  const S = await open(id, { mode: 'trace', laps: skill.length, ...opt }),
    told = [],
    E = S.emit
  S.emit = (e, d) => {
    if (/split|beaten|lap/.test(e)) told.push([e, d, S.lap])
    E(e, d)
  }
  S.bots[0].loose = 1
  drive(
    S,
    150,
    (dt) => {
      S.bots[0].skill = skill[S.lap - 1] ?? 0.8
      return S.bots[0].step(dt)
    },
    { stop: () => S.done, each: opt.each }
  )
  return Object.assign(S, { told })
}
const forget = () => Object.keys(kept).forEach((k) => delete kept[k])

const S = await laps('ring', [0.7, 0.75]),
  ida = card(S, { name: 'Ida', paint: PAINTS[1].id, stripes: true }),
  text = write(ida)

test('a name is up to twelve letters, and nothing else', () => {
  assert.equal(plain('Ida'), 'Ida')
  assert.equal(plain('  Anna-Lena  O’Neill '), 'Anna-Lena O’')
  assert.equal(plain('<img src=x onerror=alert(1)>'), 'img srcx one')
  assert.equal(plain('evil.example/1'), 'evilexample')
  assert.equal(plain('‮adI​\u0000'), 'adI')
  assert.equal(plain('Zoë'), 'Zoë')
  assert.equal([...plain('A' + '̖'.repeat(40) + 'B')].length, 4, 'no towers of accents')
  assert.equal(plain('さくら'), 'さくら')
  for (const nobody of [undefined, null, 7, '', '😀', 'ㅤ', {}]) assert.ok(plain(nobody).length <= LETTERS)
  assert.equal(plain('ㅤ😀 -'), '')
})
test('a lap goes into a link and comes out as it was driven', () => {
  const c = read(text),
    mine = S.ghost.flying,
    theirs = lap(c, S),
    a = {},
    b = {}
  assert.deepEqual([c.who, c.id, c.mood, c.car.id, c.paint.id, c.stripes, c.flying], ['Ida', 'ring', '', 'ray', PAINTS[1].id, true, true])
  assert.ok(Math.abs(c.t - mine.t) < 0.001)
  let far = 0,
    turned = 0,
    high = 0
  for (let t = 0; t < mine.t; t += 0.05) {
    mine.at(t, a)
    theirs.at(t, b)
    far = Math.max(far, Math.hypot(a.x - b.x, a.z - b.z))
    turned = Math.max(turned, Math.abs(wrapPi(a.yaw - b.yaw)))
    high = Math.max(high, Math.abs(a.y - b.y))
  }
  assert.ok(far < 0.6 && turned < 0.12 && high < 0.3, `${far} m, ${turned} radians, ${high} m up`)
  mine.s.forEach((s, i) => assert.ok(Math.abs(s - theirs.s[i]) < 0.05, `sixth ${i + 1}: ${s} and ${theirs.s[i]}`))
})
test('it fits into a message, and into any address', () => {
  assert.match(text, /^[\w-]+$/)
  assert.ok(text.length < 60 + (1100 * ida.t) / 90, `${text.length} signs for ${ida.t.toFixed(1)} s`)
  assert.deepEqual(read(text + '). See?'), read(text), 'the end of a sentence does not belong to it')
})
test('every car, every paint, the weather and a drawn track come back', () => {
  const drawn = packTrack({ style: 0, steps: [0, 8, 16, 24, 32, 40, 48, 56], title: 'Mira’s Loop', mood: 1 })
  for (const car of FLEET)
    for (const paint of inksOf(car)) {
      const c = read(write({ ...ida, car, paint, id: 'porto', mood: 'rain', who: '' }))
      assert.deepEqual([c.car.id, c.paint.id, c.id, c.mood, c.who], [car.id, paint.id, 'porto', 'rain', ''])
    }
  assert.equal(read(write({ ...ida, id: drawn })).id, drawn)
  const flew = read(write({ ...ida, air: [[3.2, 6.05]] }))
  assert.deepEqual(flew.air, [[3.2, 6.05]])
})
test('a sheet is only opened if it is one of ours', () => {
  for (const id of ['nowhere', 'constructor', '__proto__']) {
    Object.defineProperty(MODS, id, { value: MODS.ring, configurable: true })
    const text = write({ ...ida, id })
    assert.equal(read(text).id, id)
    delete MODS[id]
    assert.equal(read(text), null, id)
  }
  for (const id of ['gallery', 'studio']) assert.equal(read(write({ ...ida, id })), null, 'indoors nobody drives laps')
})

/** What a stranger, a messenger or a cat on the keyboard makes of an address. */
function* damaged(n, seed = 7) {
  let a = seed
  const r = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296,
    k = (m) => Math.floor(r() * m),
    ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
    any = () => (r() < 0.9 ? ABC[k(64)] : String.fromCodePoint(k(0x2ff) + 1))
  for (let i = 0; i < n; i++) {
    const at = k(text.length),
      to = at + k(40)
    yield [
      () => text.slice(0, at) + any() + text.slice(at + 1),
      () => text.slice(0, at),
      () => text.slice(at),
      () => text.slice(0, at) + text.slice(to),
      () => text.slice(0, at) + text.slice(at, to) + text.slice(at),
      () => [...text].map((c) => (r() < 0.03 ? any() : c)).join(''),
      () => Array.from({ length: k(900) }, any).join(''),
      () => text.toLowerCase(),
      () => [...text].reverse().join(''),
      () => text.slice(0, 30) + Array.from({ length: k(700) }, any).join(''),
      () => 'A'.repeat(k(3000)),
      () => '_'.repeat(k(6000))
    ][i % 12]()
  }
}
/** Whatever came out of an address: is it safe to play with? */
function sound(c, on) {
  if (c === null) return 0
  assert.equal(c.who, plain(c.who))
  assert.ok(FLEET.includes(c.car) && (!c.paint || inksOf(c.car).includes(c.paint)))
  for (const k of ['x', 'z', 'yaw', 'up']) assert.ok(c[k].length <= 1001 && c[k].every((v) => Number.isFinite(v) && Math.abs(v) < 2000), k)
  const L = lap(c, on)
  if (!L) return 1
  const p = {}
  for (let t = -1; t < c.t + 3; t += c.t / 40) for (const v of Object.values(L.at(t, p))) assert.ok(Number.isFinite(v))
  return 2
}
test(`${LONG ? 'ten thousand' : 'some hundred'} damaged links: nothing breaks, and nothing is believed`, () => {
  const n = LONG ? 10000 : 600,
    whole = JSON.stringify(read(text)),
    seen = [0, 0, 0]
  let worst = 0
  for (const s of damaged(n)) {
    const t = performance.now(),
      c = read(s)
    if (JSON.stringify(c) === whole) continue // no harm done: what was lost says nothing
    seen[sound(c, S)]++
    worst = Math.max(worst, performance.now() - t)
  }
  assert.ok(seen[0] > n * 0.9 && seen[1] + seen[2] <= n / 5000, `${seen[1]} were read, and ${seen[2]} could even have been driven`)
  assert.ok(worst < 1500, `one took ${worst} ms`)
})
test('links that somebody has written on purpose: anything goes in, only a lap comes out', () => {
  const n = ida.x.length,
    all = (f) => Array.from({ length: n }, (_, i) => f(i))
  let a = 5
  const r = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296
  const evil = [
    { who: '<script>alert(1)</script>' },
    { who: '‮' + 'x'.repeat(9999) },
    { who: '1 0 % . / : & < > "' },
    { x: all(() => 0), z: all(() => 0) },
    { x: all(() => r() * 3000 - 1500), z: all(() => r() * 3000 - 1500) },
    { x: all((i) => (i % 2 ? 1600 : -1600)) },
    { yaw: all(() => r() * 1e6) },
    { up: all(() => r() * 1000) },
    { up: all((i) => (i % 2 ? 190 : 0)) },
    { t: 5 },
    { t: 599.9 },
    { air: Array.from({ length: 20 }, () => [r() * 900, r() * 900]) },
    { mood: 'constructor' },
    { mood: 'proto' }
  ]
  for (const e of evil) {
    let s = ''
    try {
      s = write({ ...ida, ...e })
    } catch {
      continue // not even our own pen writes that
    }
    sound(read(s), S)
  }
  for (const t of [4.9, 601, 0]) assert.equal(read(write({ ...ida, t })), null, `${t} s is no lap`)
  assert.equal(lap(read(write({ ...ida, x: all(() => 0), z: all(() => 0) })), S), null, 'whoever stands still has not been round')
  assert.equal(
    lap(read(write({ ...ida, x: ida.x.slice().reverse(), z: ida.z.slice().reverse() })), S),
    null,
    'nor whoever goes the wrong way'
  )
})
test('a guest goes ahead on the first lap, then it counts; and your own laps are kept as always', async () => {
  forget()
  const gaps = [],
    T = await laps('ring', [0.62, 0.7, 0.99], {
      guest: (S) => lap(read(text), S),
      each(S) {
        if (S.phase !== 'race' || S.done) return
        const G = S.ghost,
          l = G.laps[G.laps.length - 1]
        G.hero = null
        S.hero.ready = true
        if (l?.leads && G.scene) gaps.push([S.car.prog, G.p.x, G.p.z, S.car.x, S.car.z])
      }
    }),
    G = T.ghost
  assert.equal(G.guest.who, 'Ida')
  assert.equal(G.best, G.guest.t)
  assert.ok(gaps.length > 300)
  for (const [prog, x, z, cx, cz] of gaps) {
    const d = Math.hypot(x - cx, z - cz)
    if (prog > 0 && prog < T.L * 0.8) assert.ok(d > 8 && d < 60, `${d} m ahead at ${prog} m`)
    if (prog > T.L - 2 && prog < T.L) assert.ok(d < 12, `${d} m at the line: side by side`)
  }
  const splits = T.told.filter(([e]) => e === 'split')
  assert.equal(splits.filter(([, , lap]) => lap === 1).length, 0, 'the first lap is for looking')
  assert.ok(splits.filter(([, , lap]) => lap === 2).length >= 5)
  const quick = T.times.slice(1).filter((t) => t < G.guest.t)
  assert.deepEqual(
    T.told.filter(([e]) => e === 'beaten').map(([, d]) => [d.who, +d.by.toFixed(2)]),
    quick.map((t) => ['Ida', +(G.guest.t - t).toFixed(2)])
  )
  assert.ok(Math.abs(G.flying.t - Math.min(...T.times.slice(1))) < 1e-3 && Math.abs(G.first.t - T.times[0]) < 1e-3)
  const back = card(T, { name: 'Leo' })
  assert.ok(back.t <= G.flying.t + 0.001 && back.who === 'Leo')
})
test('a lap from standing is told as one', async () => {
  forget()
  const T = await laps('ring', [0.8]),
    c = read(write(card(T, {}))),
    U = await laps('ring', [0.6], { guest: (S) => lap(c, S) })
  assert.equal(c.flying, false)
  assert.equal(c.who, '')
  assert.ok(
    U.told.some(([e]) => e === 'split'),
    'and it counts from the start'
  )
  assert.ok(sixths(c, T.road, T.start).length === 6)
})
