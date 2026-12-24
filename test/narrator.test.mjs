// The narrator speaks at the right moment, not too often, never twice in a row about the same thing, and what was undone was never said.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Narrator } from '../src/race/narrator.js'
import { LINES } from '../src/maps/issue/lines.js'
import { PANELS } from '../src/maps/issue/page.js'

const make = (lines = LINES, where = () => 'bank') => {
  const said = [],
    S = {
      time: 100,
      raceT: 20,
      phase: 'race',
      mode: 'race',
      pos: 3,
      wrong: 0,
      car: { x: 0, z: 0, speed: 20, slide: 1, on: true },
      data: { names: ['', 'Lamp post', 'CRATE'] }
    },
    N = new Narrator(S, lines, where)
  S.emit = (e, d) => {
    said.push({ t: S.time, ...d })
    N.note(e, d)
  }
  return { S, N, said }
}

test('the narrator: right thing, right moment, and then silence for a while', () => {
  const { S, N, said } = make()
  N.note('held', 2)
  assert.equal(said.length, 1)
  assert.ok(LINES.drift.includes(said[0].text))
  S.time += 2
  N.note('pop', { text: 'LAMP POST', points: 40 })
  assert.equal(said.length, 1, 'two seconds later he is still catching his breath')
  S.time += 3
  N.note('pop', { text: 'LAMP POST', points: 40 })
  assert.ok(LINES['LAMP POST'].includes(said[1].text), 'a thing with lines of its own')
  S.time += 13
  N.note('pop', { text: 'CRATE', points: 5 })
  assert.match(said[2].text, /CRATE/)
  S.time += 13
  N.note('pop', { text: 'TRADED PAINT', points: 40 })
  assert.equal(said.length, 3, 'that is not a thing, and nobody broke it')
})
test('the narrator: never the same occasion twice in a row, never the same line twice in a race, not even after starting again', () => {
  const { S, N, said } = make(),
    when = []
  for (let i = 0; i < 800; i++) {
    S.time += 1.7
    N.step(S.time)
    if (i % 60 === 59) {
      S.time = 100
      N.reset()
    }
    N.note(
      ['held', 'smudge', 'back', 'lap', 'pop', 'pop'][i % 6],
      [2, 1, null, { lap: 2 }, { text: 'AIR 0.6 S' }, { text: 'JO', kind: 'person' }][i % 6]
    )
    if (said.length > when.length) when.push(i * 1.7)
  }
  assert.ok(said.length > 40)
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i].cue, said[i - 1].cue)
  for (const cue of ['drift', 'smudge', 'back', 'air', 'person'])
    for (const line of LINES[cue]) {
      const t = when.filter((_, i) => said[i].text === line)
      assert.ok(t.length > 2, line)
      for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] > 230, line)
    }
})
test('the narrator: UNDO is announced at once, and what is taken back was never said', () => {
  const { S, N, said } = make()
  N.note('held', 2)
  S.time += 1
  N.note('undo', 2)
  assert.equal(said[1].text, 'BUT WAIT! THAT NEVER HAPPENED.')
  N.rewind(99.5)
  assert.equal(N.log.length, 0)
  S.time = 100.5
  N.note('undo', 1)
  assert.equal(said[2].text, LINES.undo[1], 'not the same words again')
})
test('the narrator: he notices where you are, and that nothing is going on', () => {
  let place = 'bank'
  const { S, N, said } = make(LINES, () => place)
  const wait = (s) => {
    for (let i = 0; i < s * 4; i++) N.step((S.time += 0.25))
  }
  wait(3)
  place = 'space'
  wait(1)
  assert.equal(said.at(-1).text, LINES['in:space'][0])
  N.note('back')
  S.time += 4
  N.note('back')
  assert.equal(said.at(-1).text, LINES['back:space'][0])
  S.car.speed = 0
  wait(12)
  assert.ok(LINES.idle.includes(said.at(-1).text))
})
test('the lines of Issue No. 1: enough, short enough to read at speed, every blank is one that gets filled in, every place exists', () => {
  const all = Object.values(LINES).flat()
  assert.ok(all.length >= 40)
  assert.equal(new Set(all).size, all.length)
  for (const l of all) {
    assert.ok(l.length < 66, l)
    for (const [, w] of l.matchAll(/\{(\w+)\}/g)) assert.ok(['THING', 'PLACE', 'N'].includes(w), l)
  }
  for (const k of Object.keys(LINES))
    if (/^(in|back):/.test(k))
      assert.ok(
        PANELS.some((p) => p.id === k.split(':')[1]),
        k
      )
})
