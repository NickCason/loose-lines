// What one feels: only in the hands that hold something, one pattern for each thing, and never a drone.
import test from 'node:test'
import assert from 'node:assert/strict'
import { allow, feel, PATTERNS, told, watch } from '../src/core/feel.js'

let clock = 1000
performance.now = () => clock
const buzz = [],
  pad = (i) => ({
    connected: true,
    mapping: 'standard',
    felt: [],
    vibrationActuator: {
      playEffect(kind, o) {
        pads[i].felt.push({ at: clock, ms: o.duration, k: Math.max(o.weakMagnitude, o.strongMagnitude), low: o.strongMagnitude })
        return Promise.resolve('complete')
      }
    }
  }),
  pads = []
pads.push(pad(0), pad(1))
Object.defineProperty(globalThis, 'navigator', {
  value: { getGamepads: () => pads, vibrate: (p) => buzz.push({ at: clock, p: [].concat(p) }) },
  configurable: true
})
const car = () => ({ gear: 1, speed: 20, grounded: true }),
  seat = (more) => ({ car: car(), jolt: 0, goldIn: false, score: { gold: 0 }, ...more }),
  game = (last, S = seat()) => ({ paused: false, input: { last }, session: Object.assign(S, { mode: 'race', phase: 'race' }) }),
  /** Time goes by. each(seconds): what happens in it. */
  pass = (g, secs, each = null) => {
    for (let t = 0; t < secs; t += 1 / 60) {
      clock += 1000 / 60
      each?.(t)
      watch(g, 1 / 60)
      for (const q of g.session.seats || [g.session]) q.jolt *= 1 - 7 / 60
    }
  },
  fresh = (g) => {
    pass(g, 6)
    buzz.length = 0
    for (const p of pads) p.felt.length = 0
  },
  /** Which part of the time something moves. */
  busy = (list, secs) => list.reduce((s, e) => s + (e.ms ?? e.p.reduce((a, b, i) => a + (i % 2 ? 0 : b), 0)), 0) / 1000 / secs

test('gears, the gold, a landing, a crash by its size, and the foot of a giant', () => {
  const g = game('pad'),
    q = g.session,
    f = pads[0].felt
  fresh(g)
  pass(g, 1)
  assert.equal(f.length, 0, 'driving along is not felt')
  q.car.gear = 2
  pass(g, 1)
  assert.equal(f.length, 1)
  assert.ok(f[0].ms < 40 && f[0].k < 0.5, 'a tap')
  fresh(g)
  q.goldIn = true
  pass(g, 0.3)
  assert.equal(f.length, 1, 'a tick when the ring closes')
  pass(g, 1)
  assert.ok(f.length >= 4, 'and then it purrs')
  q.goldIn = false
  fresh(g)
  const size = (k) => {
      fresh(g)
      q.jolt = k
      pass(g, 1)
      return Math.max(...f.map((e) => e.low))
    },
    [small, big] = [size(0.3), size(1)]
  assert.ok(big > small * 2, `${small} and ${big}`)
  fresh(g)
  q.car.grounded = false
  pass(g, 0.5)
  q.car.grounded = true
  q.jolt = 0.5
  pass(g, 1)
  assert.equal(f.length, 1, 'down again: one thump')
  fresh(g)
  q.thud = 0.8
  q.jolt = 0.7
  pass(g, 1)
  assert.equal(f.length, 2, 'the ground gives, and settles')
  assert.ok(f[0].low > 0.7)
})
test('a phone buzzes only if it is what they hold, a pad only if it is', () => {
  for (const [last, phone, other] of [
    ['touch', 1, 0],
    ['pad', 0, 1],
    ['keys', 0, 0]
  ]) {
    const g = game(last)
    fresh(g)
    g.session.jolt = 0.6
    pass(g, 0.5)
    assert.equal(buzz.length, phone, last)
    assert.equal(pads[0].felt.length > 0, !!other, last)
  }
})
test('two people: each feels only their own', () => {
  const a = seat(),
    b = seat(),
    g = {
      paused: false,
      input: { last: 'pad' },
      hands: {
        at: [
          { name: 'pad', i: 1 },
          { name: 'pad', i: 0 }
        ]
      },
      session: { mode: 'race', phase: 'race', people: 2, seats: [a, b] }
    }
  fresh(g)
  a.jolt = 0.8
  pass(g, 0.5)
  assert.ok(pads[1].felt.length && !pads[0].felt.length)
  fresh(g)
  told('warn', {}, 1)
  pass(g, 0.5)
  assert.ok(pads[0].felt.length && !pads[1].felt.length)
})
test('never a drone: half a minute in the gold, along a wall, and through all the gears at once', () => {
  for (const last of ['pad', 'touch']) {
    const g = game(last),
      q = g.session,
      all = last === 'pad' ? pads[0].felt : buzz
    fresh(g)
    q.goldIn = true
    pass(g, 30, (t) => (q.score.gold = t))
    assert.ok(busy(all, 30) < 0.16, `${last}: in the gold ${busy(all, 30).toFixed(2)}`)
    fresh(g)
    pass(g, 30, (t) => {
      q.jolt = Math.max(q.jolt, 0.2 + 0.8 * Math.abs(Math.sin(t * 31)))
      q.car.gear = 1 + (Math.floor(t * 4) % 6)
    })
    assert.ok(busy(all, 30) < 0.4, `${last}: along a wall ${busy(all, 30).toFixed(2)}`)
    q.goldIn = false
  }
})
test('the switch, the pause and the end of a run', () => {
  const g = game('pad'),
    q = g.session,
    f = pads[0].felt,
    crash = () => {
      fresh(g)
      q.jolt = 1
      pass(g, 0.6)
      return f.length
    }
  assert.ok(crash() > 0)
  allow(false)
  assert.equal(crash(), 0)
  assert.equal(feel('stamp'), false)
  allow(true)
  g.paused = true
  assert.equal(crash(), 0)
  g.paused = false
  q.done = true
  assert.equal(crash(), 0)
  q.done = false
  assert.ok(crash() > 0)
  // back from a pause in another gear and in the gold: that is not news
  g.paused = true
  fresh(g)
  q.car.gear = 5
  g.paused = false
  pass(g, 0.1)
  assert.equal(f.length, 0)
})
test('patterns are short, and whatever is not there does no harm', () => {
  for (const [name, p] of Object.entries(PATTERNS)) {
    assert.ok(p.phone.length % 2 === 1 && p.phone.reduce((a, b) => a + b, 0) < 250, name)
    for (const [at, ms, weak, strong] of p.pad) assert.ok(at + ms <= 400 && weak <= 1 && strong <= 1, name)
  }
  pads[0].vibrationActuator = null
  const g = game('pad')
  fresh(g)
  feel('crash')
  pads[0].hapticActuators = [{ pulse: (k, ms) => pads[0].felt.push({ ms, k }) }]
  fresh(g)
  feel('crash')
  assert.equal(pads[0].felt.length, 1, 'Firefox calls it something else')
  pads.length = 0
  fresh(g)
  assert.doesNotThrow(() => feel('crash'))
  assert.equal(feel('nonsense'), false)
  watch({ input: {}, session: null }, 0.016)
})
