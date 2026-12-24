// Somebody who is four: random fingers, five at once, the ball of a hand on the glass. The car always goes on, nobody is ever over the line before them, and every drive ends well.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blind } from './headless.mjs'
import { rng } from '../src/core/math.js'
import { buildMap } from '../src/kit/world.js'
import { loadMap } from '../src/maps/index.js'
import { Little } from '../src/race/little.js'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const LONG = !!process.env.LONG,
  sheets = new Map()
async function open(id = 'test', opt = {}) {
  if (!sheets.has(id)) {
    const map = await loadMap(id),
      { data } = buildMap(map)
    data.waterY = map.water?.y
    sheets.set(id, { map, data })
  }
  const { map, data } = sheets.get(id),
    told = [],
    S = new Little(blind(), map, data, { quality: 1, emit: (e, d) => told.push([e, d]), ...opt })
  S.hero._stand()
  S.skip = true
  S.page.setSize(390, 844, 390, 844)
  return { S, told, map, data }
}
/** Time goes by on a phone held upright. each(): before every picture. */
function pass(S, secs, each = null, aspect = 390 / 844) {
  for (let i = 0; i < secs * 60; i++) {
    each?.(i)
    S.frame(1 / 60, {}, aspect)
    S.draw(1 / 60)
  }
}
const start = (S) => {
  for (let i = 0; i < 600 && S.phase !== 'race'; i++) pass(S, 1 / 60)
  assert.equal(S.phase, 'race')
}
/** A child: fingers that come, wander and go, sometimes five at once, sometimes a whole hand that stays, sometimes one that is lost without a word. */
function child(S, seed) {
  const r = rng(seed),
    on = new Map()
  let n = 0
  return () => {
    if (r.chance(0.05)) {
      const many = r.chance(0.12) ? 5 : 1
      for (let k = 0; k < many && on.size < 10; k++) {
        const f = { u: r(), v: r(), du: r.range(-0.01, 0.01), dv: r.range(-0.01, 0.01), left: r.chance(0.08) ? 600 : r.int(2, 90) }
        S.touch(++n, f.u, f.v)
        on.set(n, f)
      }
    }
    for (const [id, f] of on) {
      f.u += f.du
      f.v += f.dv
      S.move(id, f.u, f.v)
      if (--f.left > 0) continue
      on.delete(id)
      if (r.chance(0.97)) S.lift(id)
    }
    if (r.chance(0.002)) S.lift()
  }
}
/** Nothing may be sad: watches a drive, and says what was. */
function watch(S) {
  const sad = [],
    c = S.car
  let still = 0,
    astray = 0,
    round = 0,
    wet = 0,
    last = 0,
    was = 0
  return {
    sad,
    see() {
      if (S.phase !== 'race') return
      const go = Math.atan2(c.vx, c.vz),
        way = Math.cos(S.road.yaw[c.hint] - go)
      still = c.speed < 1.5 && !c.wings ? still + 1 / 60 : 0
      astray = !c.wings && c.c.edge > 12 ? astray + 1 / 60 : 0
      round = !c.wings && c.speed > 4 && way < -0.3 ? round + 1 / 60 : 0
      if (![c.x, c.y, c.z, c.yaw, c.vx].every(Number.isFinite)) sad.push('lost in nowhere')
      wet = c.wet && c.grounded ? wet + 1 / 60 : 0
      if (wet > 0.8) sad.push(`in the water at ${c.s.toFixed(0)}`), (wet = 0)
      if (still > 2.5) sad.push(`stood still at ${c.s.toFixed(0)}`), (still = 0)
      if (astray > 4) sad.push(`far from the road at ${c.s.toFixed(0)}`), (astray = 0)
      if (round > 2) sad.push(`going the wrong way at ${c.s.toFixed(0)}`), (round = 0)
      if (S.raceT < was) last = 0 // the next drive
      was = S.raceT
      if (c.prog < last - 40) sad.push(`taken back from ${last.toFixed(0)} to ${c.prog.toFixed(0)}`), (last = c.prog)
      last = Math.max(last, c.prog)
    }
  }
}

test('nobody touches anything: the car drives a lap by itself, the pencils come along, and the child is first', async () => {
  const { S, told } = await open(),
    w = watch(S),
    near = []
  let first = null
  start(S)
  const t0 = S.time
  pass(S, 160, () => {
    w.see()
    if (S.car.fin && first === null) first = S.cars.slice(1).every((k) => k.prog <= S.L)
    if (S.phase === 'race' && S.time - t0 > 8) near.push(Math.min(...S.cars.slice(1).map((k) => Math.hypot(k.x - S.car.x, k.z - S.car.z))))
  })
  assert.deepEqual(w.sad, [])
  assert.equal(told.map(([e]) => e).join(), 'home', 'over the line, and nothing else to be told')
  assert.ok(S.raceT > 20 && S.raceT < 110, `${S.raceT.toFixed(0)} s`)
  assert.ok(near.filter((d) => d < 45).length > near.length * 0.9, 'there was always somebody to be seen')
  assert.equal(first, true, 'nobody was over the line before')
  assert.equal(S.place, 1)
  assert.ok(S.result().coverage >= 0)
  S.dispose()
})
test('a finger says to which side, and whatever it touches answers', async () => {
  const { S } = await open(),
    go = (u) => {
      S.touch('a', u, 0.95)
      pass(S, 1.6)
      const d = S.car.d
      S.lift('a')
      pass(S, 2)
      return d
    }
  start(S)
  pass(S, 3)
  assert.ok(go(0.05) > go(0.95) + 3, 'left is left')
  // the car itself: it hops, and soon one of the pencils does too
  const at = S.touch('b', ...onGlass(S))
  assert.equal(at.on, 'car')
  let up = 0,
    theirs = 0,
    was = S.cars.map((k) => k.vy)
  pass(S, 1.6, () => {
    // how much quicker than a moment ago each of them goes up
    const now = S.cars.map((k) => k.vy),
      [mine, ...others] = now.map((v, i) => v - was[i])
    up = Math.max(up, mine)
    theirs = Math.max(theirs, ...others)
    was = now
  })
  assert.ok(up > 2, 'it hops')
  assert.ok(theirs > 1.5, 'and is answered')
  S.lift('b')
  // the page: colour runs out there
  const white = S.painted,
    q = S.touch('c', 0.5, 0.62)
  assert.ok(q.on === 'page' || q.on === 'car')
  for (let k = 0; k < 9; k++) S.touch('d' + k, 0.1 + 0.1 * k, 0.45)
  assert.ok(S.painted > white)
  assert.equal(S.touch('e', 0.5, 0.001).on, 'sky')
  S.lift()
  S.dispose()
})
/** Where the car is on the glass. */
function onGlass(S) {
  const p = S.cam.position
    .clone()
    .set(S.v[0].x, S.v[0].y + 0.6, S.v[0].z)
    .project(S.cam)
  return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]
}
test('two fingers throw the tail out, and it always catches itself, however long they stay', async () => {
  const { S } = await open()
  start(S)
  pass(S, 4)
  S.touch(1, 0.2, 0.8)
  S.touch(2, 0.8, 0.8)
  let slid = 0,
    held = 0,
    longest = 0
  pass(S, 14, () => {
    slid = Math.max(slid, Math.abs(S.car.beta))
    held = S.car.slide ? held + 1 / 60 : 0
    longest = Math.max(longest, held)
    assert.ok(Math.abs(S.car.beta) < 1.4, 'it never goes round')
  })
  assert.ok(slid > 0.25, `${slid}`)
  assert.ok(longest < 5, `${longest.toFixed(1)} s in one slide`)
  assert.ok(S.car.speed > 5)
  S.dispose()
})
test('nothing of what belongs to grown-ups: no UNDO, no pencil case, no slow motion, no picture that turns to ink', async () => {
  const { S, told } = await open(),
    r = child(S, 5)
  start(S)
  S.chase.rough = 1
  let slow = 1
  pass(S, 30, (i) => {
    r()
    if (i % 50 === 0) S.frame(1 / 60, { undo: true, reset: true, tool: true, cam: true, boost: true }, 0.5)
    if (S.phase === 'race') slow = Math.min(slow, S.scale)
    assert.equal(S.page.u.uImpact.value.y, 0)
  })
  assert.ok(slow > 0.98, `${slow}`)
  assert.equal(S.chase.rough, 0)
  assert.equal(S.chase.mode, 0)
  assert.equal(S.undos, 3)
  assert.ok(
    S.tools.log.every((n) => n.name === 'plane' && n.by === 0),
    'nobody has a tool; at most the car has been carried home'
  )
  assert.ok(told.every(([e]) => e === 'home'))
  S.dispose()
})
test('straight on again: the next drive begins as fresh as the first', async () => {
  const { S, told } = await open(),
    kid = child(S, 9)
  start(S)
  for (let k = 0; k < (LONG ? 1 : 1); k++) {
    pass(S, 150, () => S.done || kid())
    assert.equal(told.length, k + 1)
    S.reset()
    assert.equal(S.fingers.size, 0)
    assert.equal(S.painted, 0)
    start(S)
    assert.equal(S.car.nanny, 1)
  }
  S.dispose()
})
/** Ten minutes on every sheet, or a minute on one. */
for (const [id, secs] of LONG
  ? ['fridge', 'porto', 'sumi', 'works', 'blackout', 'margins', 'quiet', 'issue'].map((id) => [id, 600])
  : [['test', 60]])
  test(`${secs} seconds of random fingers on ${id}: never an error, never a stop, never a sad moment`, async () => {
    const { S, told } = await open(id),
      kid = child(S, 3),
      w = watch(S)
    let drives = 0,
      most = 0,
      shape = 0.46
    pass(S, 0.1)
    for (let t = 0; t < secs; t += 5) {
      if (t % 45 === 40) shape = shape < 1 ? 2.16 : 0.46 // the phone is turned round
      pass(
        S,
        5,
        () => {
          kid()
          w.see()
        },
        shape
      )
      if (S.done) {
        drives++
        most = Math.max(most, S.raceT)
        S.reset()
      }
    }
    if (LONG) console.log(`${id}: ${drives} drives in ${secs} s, the longest ${most.toFixed(0)} s`)
    assert.deepEqual(w.sad, [])
    assert.ok(told.every(([e]) => e === 'home') && told.length === drives)
    if (secs > 200) assert.ok(drives >= secs / 130, `${drives} drives`)
    S.dispose()
    sheets.delete(id)
  })
