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

/** The same, but the time also depends on how far one sees the small things. Returns how far that is at the end, and for how long it was less. */
function few(cost, beat, seconds, k = 0.72) {
  const pace = new Pace({ max: 0.8 })
  let less = 0,
    late = 0
  for (let t = 0; t < seconds * 1000; ) {
    const ms = Math.max(1, Math.ceil(cost(k, pace.reach) / beat - 1e-6)) * beat
    k = pace.step(ms, k)
    if (pace.reach < 1) less += ms
    if (t > (seconds - 30) * 1000 && ms > beat + 1) late += ms
    t += ms
  }
  return { k: +k.toFixed(2), reach: +pace.reach.toFixed(2), less: less / 1000, late: late / 1000, pace }
}
test('too many things: there are fewer of them, and the fineness comes back', () => {
  const r = few((k, reach) => 6 + 18 * reach, 1000 / 60, 120)
  assert.equal(r.reach, 0.55)
  assert.ok(r.k > 0.7, String(r.k))
  assert.equal(r.late, 0, 'sixty again')
})
test('too many pixels and too many things, and neither alone would be enough: some of both', () => {
  const r = few((k, reach) => 4 + 24 * k * k + 12 * reach, 1000 / 60, 120)
  assert.equal(r.reach, 0.55)
  assert.ok(r.k < 0.55, String(r.k))
  assert.ok(r.late < 7, `late for ${r.late} s of the last thirty`)
})
test('nothing is left out for a slow screen, or where it does not help', () => {
  for (const [cost, beat] of [
    [() => 6, 20],
    [() => 6, 1000 / 30],
    [() => 40, 1000 / 60]
  ]) {
    const r = few(cost, beat, 120)
    assert.deepEqual([r.reach, r.k], [1, 0.72])
    assert.ok(r.less < 6.5, `less for ${r.less} s`)
  }
})
test('nor where there are only too many pixels', () => {
  const r = few((k, reach) => 4 + 30 * k * k, 1000 / 60, 120)
  assert.equal(r.reach, 1)
})
test('on the next sheet everything is drawn again', () => {
  const { pace } = few((k, reach) => 6 + 18 * reach, 1000 / 60, 60)
  pace.fresh()
  for (let i = 0; i < 400; i++) pace.step(1000 / 60, 0.8)
  assert.equal(pace.reach, 1)
})

/** The same, and the last step and the car cost something for every point of the screen, whatever the drawing. */
function whole(cost, seconds, { k = 1, pace = new Pace() } = {}) {
  let late = 0
  for (let t = 0; t < seconds * 1000; ) {
    const beat = 1000 / 60,
      ms = Math.max(1, Math.ceil(cost(k, pace.reach, pace.screen) / beat - 1e-6)) * beat
    k = pace.step(ms, k)
    if (t > (seconds - 30) * 1000 && ms > beat + 1) late += ms
    t += ms
  }
  return { k: +k.toFixed(2), screen: +pace.screen.toFixed(2), late: late / 1000, pace }
}
const OFFICE = (k, reach, screen) => 4 + 4 * reach + 8 * k * k + 10 * screen * screen // an office laptop at full HD
test('when the coarsest and emptiest drawing is not enough, the car and the last step get fewer points too', () => {
  const r = whole(OFFICE, 120)
  assert.ok(r.screen < 1, String(r.screen))
  assert.ok(r.late < 7, `late for ${r.late} s of the last thirty`)
})
test('but not before', () => assert.equal(whole((k, reach, screen) => 5 + 20 * k * k + 6 * screen * screen, 120).screen, 1))
test('nor for a slow processor or a slow screen', () => {
  const r = whole(() => 28, 120)
  assert.deepEqual([r.screen, r.k], [1, 1])
})
test('it comes back when there is time again, after the fineness of the drawing', () => {
  const { pace, k } = whole(OFFICE, 60),
    seen = []
  let q = k
  for (let i = 0; i < 60 * 240; i++) {
    q = pace.step(1000 / 60, q)
    if (pace.screen < 1) seen.push(q)
  }
  assert.equal(pace.screen, 1)
  assert.equal(q, 1)
  assert.ok(seen.at(-1) === 1)
})
test('whoever was slow the last time but is quick today has the finest drawing back within half a minute', () => {
  const pace = new Pace()
  pace.screen = pace.rough
  let k = pace.min,
    t = 0
  while (t < 60 && (k < 1 || pace.screen < 1)) {
    k = pace.step(1000 / 60, k)
    t += 1 / 60
  }
  assert.ok(t < 30, `${t.toFixed(1)} s`)
})
test('and who is still slow is not brought into trouble by that: at most one step too far', () => {
  const pace = new Pace()
  pace.screen = pace.rough
  const r = whole(OFFICE, 90, { k: pace.min, pace })
  assert.ok(r.late < 7, `late for ${r.late} s of the last thirty`)
})
