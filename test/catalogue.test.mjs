// What is said about a sheet before it is opened has to be true; and what a visitor finds follows from what has been driven.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CATALOGUE } from '../src/maps/catalogue.js'
import { entry } from '../src/maps/entry.js'
import { FIRST, loadMap, SECRET, SHEETS } from '../src/maps/index.js'
import { choose, drove, hung, known, skiesOf, skyOf } from '../src/maps/visit.js'
import { BENDS, HIGH } from '../src/ui/bends.js'
import { drawings } from '../tools/bends.mjs'

test('the catalogue says what the sheets say (if not: node tools/catalogue.mjs)', async () => {
  assert.deepEqual(Object.keys(CATALOGUE), [...SHEETS, SECRET])
  for (const id in CATALOGUE) assert.deepEqual(CATALOGUE[id], JSON.parse(JSON.stringify(entry(await loadMap(id)))), id)
})

test('a sheet comes back in the next sky that nobody has seen, and stays as it was left when all are known', () => {
  const set = {},
    L = skiesOf('porto'),
    met = []
  assert.ok(L.length > 2)
  assert.equal(L[1], 'night', 'nobody may miss that one: it is the second')
  for (let i = 0; i < L.length; i++) {
    const sky = skyOf(set, 'porto')
    met.push(sky)
    assert.equal(known(set, 'porto', sky), false)
    drove(set, 'porto', sky)
    assert.equal(known(set, 'porto', sky), true)
  }
  assert.deepEqual(met, L)
  assert.equal(skyOf(set, 'porto'), L.at(-1))
  choose(set, 'porto', 'night')
  assert.equal(skyOf(set, 'porto'), 'night')
  drove(set, 'porto', 'night')
  assert.equal(skyOf(set, 'porto'), 'night')
  choose(set, 'porto', 'no such sky')
  assert.equal(skyOf(set, 'porto'), '')
})

test('whoever played before there were skies finds the town at night, and the first cloth down', () => {
  const set = { pages: 12, coverage: { porto: 0.4 } }
  assert.equal(skyOf(set, 'porto'), 'night')
  assert.equal(known(set, 'porto'), true)
  assert.equal(known(set, 'porto', 'night'), false)
  assert.equal(known(set, 'sumi'), false)
  assert.equal(skyOf(set, 'sumi'), '')
  assert.deepEqual(hung(set), SHEETS.slice(0, 4))
  drove(set, 'porto', 'night')
  assert.equal(set.drives, 2)
  assert.equal(skyOf(set, 'porto'), skiesOf('porto')[2])
})

test('a sheet that is in no catalogue (somebody drew it) counts as a drive and nothing else', () => {
  const set = {}
  drove(set, 'PW1UfEkmm6')
  assert.equal(set.drives, 1)
  assert.equal(set.skies, undefined)
})

test('three pictures hang from the first day on, and with every drive one cloth falls', () => {
  const five = [0, 1, 2, 3, 4]
  assert.deepEqual(hung({}), FIRST)
  assert.deepEqual(hung({ drives: 1 }), SHEETS.slice(0, 4))
  assert.deepEqual(hung({ drives: 99 }), SHEETS)
  assert.deepEqual(hung({ nibs: Object.fromEntries(FIRST.map((id) => [id, five])) }), [...FIRST, SECRET])
})

test('in the garage every car goes round its bend as it does on the road (if not: node tools/bends.mjs)', () => {
  const { high, out } = drawings(),
    numbers = (d) => d.match(/-?\d*\.?\d+/g)?.map(Number) || []
  assert.equal(HIGH, high)
  assert.deepEqual(Object.keys(BENDS), Object.keys(out))
  for (const id in out)
    out[id].forEach((d, i) => {
      const now = numbers(d),
        drawn = numbers(BENDS[id][i])
      assert.equal(drawn.length, now.length, id)
      assert.ok(
        now.every((v, k) => Math.abs(v - drawn[k]) < 0.5),
        id
      )
    })
})
