// The rest of the fleet: every car has its own character, and everybody can drive every one of them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car, TUNE } from '../src/car/physics.js'
import { TUNES } from '../src/car/tunes.js'
import { Solids } from '../src/race/solids.js'
import { traits, fit, WANT } from '../tools/tune.mjs'

const T = (id) => ({ ...TUNE, ...TUNES[id] }),
  of = Object.fromEntries(Object.keys(TUNES).map((id) => [id, traits(T(id), WANT[id]?.aim)]))

test('every number in a tune is one the car knows', () => {
  for (const id in TUNES) for (const k in TUNES[id]) assert.ok(k in TUNE && Number.isFinite(TUNES[id][k]), `${id}.${k}`)
  assert.deepEqual(Object.keys(TUNES).sort(), ['ray', ...Object.keys(WANT)].sort())
})
test('every car is what it says it is', () => {
  for (const id in WANT) assert.ok(fit(T(id), id) < 9, `${id} misses its wishes by ${fit(T(id), id).toFixed(1)}`)
})
test('and they are not alike', () => {
  const { ray, needle, brick, h4, b2, b6 } = of
  assert.ok(h4.peak22 < 20 && h4.flick < 20, '4H never gets loose')
  assert.ok(brick.lift > 1.4 * ray.lift && brick.lean > 1.5 * ray.lean, 'the brick leans, and slides when you lift')
  assert.ok(needle.build22 < ray.build22 - 5 && needle.lean < ray.lean, 'the needle lets go late and stays flat')
  assert.ok(b6.stop > h4.stop && b6.top > ray.top && b6.bite > h4.bite, '6B: slow to stop, slow to turn, fast in the end')
  assert.ok(b2.lean > ray.lean && b2.mercy > ray.mercy, '2B is soft')
})
test('a hand that is not quick, and a thumb, can hold the slide each car likes', () => {
  for (const id in of)
    assert.ok(
      of[id].miss < 2.5 && of[id].wild < 14 && of[id].thumb < 4,
      `${id}: ${of[id].miss.toFixed(1)} ${of[id].wild.toFixed(1)} ${of[id].thumb.toFixed(1)}`
    )
})
test('a locomotive shoves a hairline aside, and ordinary cars share a knock as before', () => {
  const g = { at: (x, z, y, h, o) => Object.assign(o, { y: 0, grip: 1, drag: 0, i: 0, s: z, d: x, w: 9, edge: -9, yaw: 0, k: 0 }) },
    meet = (a, b) => {
      const c = [a, b].map((id, i) => {
        const q = new Car(g, TUNES[id])
        q.place(i * 1.7, 0, 0, 0)
        q.vx = i ? -4 : 4
        return q
      })
      Solids.pair(...c)
      return c.map((q) => q.vx)
    },
    [big, small] = meet('b6', 'h4'),
    [one, other] = meet('ray', 'ray')
  assert.ok(Math.abs(one + other) < 1e-9, 'equals are pushed back equally')
  assert.ok(Math.abs(4 - big) < 0.6 * Math.abs(-4 - small), `6B goes from 4 to ${big.toFixed(1)}, 4H from -4 to ${small.toFixed(1)}`)
})
