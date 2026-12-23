import test from 'node:test'
import assert from 'node:assert/strict'
import { Pace } from '../src/core/pace.js'

/** Plays for so many seconds on a machine whose frames take cost(k) milliseconds, on a screen that shows a picture every `beat`. Returns how fine the drawing ends up, and how long it was coarser than it began. */
function play(cost, beat, seconds, k = 0.72) {
  const pace = new Pace({ max: 0.8 }),
    from = k
  let coarse = 0
  for (let t = 0; t < seconds * 1000; ) {
    const ms = Math.max(1, Math.ceil(cost(k) / beat - 1e-6)) * beat
    k = pace.step(ms, k)
    if (k < from - 0.01) coarse += ms
    t += ms
  }
  return { k: +k.toFixed(2), coarse: coarse / 1000 }
}

test('a slow screen is not taken for a slow machine', () => {
  for (const [name, beat] of [
    ['50 Hz', 20],
    ['a phone saving its battery', 1000 / 30]
  ]) {
    const r = play(() => 6, beat, 120)
    assert.equal(r.k, 0.72, name)
    assert.ok(r.coarse < 12, `${name}: coarse for ${r.coarse} s`)
  }
})
test('nor is a slow processor cured by a coarse drawing', () => assert.equal(play(() => 28, 1000 / 60, 120).k, 0.72))
test('a machine that cannot keep up gets a coarser drawing, only as coarse as it needs', () => {
  const r = play((k) => 4 + 30 * k * k, 1000 / 60, 120)
  assert.ok(r.k > 0.5 && r.k < 0.68, String(r.k))
})
test('a weak machine keeps the coarsest drawing if that helps at all', () =>
  assert.equal(play((k) => 8 + 60 * k * k, 1000 / 60, 120).k, 0.45))
test('a quick machine gets the finest', () => assert.equal(play(() => 5, 1000 / 60, 60).k, 0.8))
