// What the world leaves on the car: a function of the clock and one list. node --test test/
import test from 'node:test'
import assert from 'node:assert/strict'
import { Stains } from '../src/car/stains.js'

const theme = { medium: 0, accents: [0, 0xc8402f, 0x2f5fa8, 0xe39a2e, 0x3f8a5a, 0xffffff, 0x222222, 0xd96a8f], surf: { grass: 0xa9b877 } },
  street = (x) => [
    [0.8, 0.1, 0.1],
    [0.1, 0.2, x > 50 ? 0.9 : 0.7]
  ],
  fresh = () => new Stains({ theme }, street),
  DT = 1 / 120,
  slide = (S, from, to, beta = 0.7) => {
    for (let t = from; t < to - 1e-9; t += DT)
      S.step(t, { grounded: true, speed: 24, slide: 1, spin: 0, beta, on: true, surf: 'asphalt', x: t * 10, z: 0 })
  },
  look = (S, t) => {
    S.at(t)
    return JSON.stringify([
      S.u.uStained.value,
      S.u.uStainA.value.map((v) => [v.x, v.y]),
      S.u.uStained.value ? S.u.uStainC.value.map((v) => v.toArray()) : 0
    ])
  },
  sum = (S, t, side) => {
    S.at(t)
    if (!S.u.uStained.value) return 0
    return S.u.uStainA.value.reduce((a, v) => a + (side ? v[side] : v.x + v.y), 0)
  }

test('whoever does not slide stays clean', () => {
  const S = fresh()
  for (let t = 0; t < 5; t += DT)
    S.step(t, { grounded: true, speed: 40, slide: 0, spin: 0, beta: 0.05, on: true, surf: 'asphalt', x: t, z: 0 })
  assert.equal(S.n, 0)
  S.at(5)
  assert.equal(S.u.uStained.value, 0)
})

test('the longer the slide, the more of it, on the side that goes first; and it fades', () => {
  const S = fresh()
  slide(S, 10, 16)
  assert.ok(sum(S, 11) > 0.1)
  assert.ok(sum(S, 13) > sum(S, 11) * 1.8)
  assert.ok(sum(S, 15.9, 'y') > sum(S, 15.9, 'x') * 2)
  assert.ok(sum(S, 40) < sum(S, 16) * 0.75)
  assert.ok(sum(S, 400) < 0.02)
})

test('how the car looks depends on the clock alone, in whatever order it is asked', () => {
  const S = fresh()
  slide(S, 10, 14)
  slide(S, 20, 23, -0.8)
  const times = [9, 10.2, 12.7, 14, 17.3, 20.01, 22.5, 30],
    once = times.map((t) => look(S, t))
  assert.deepEqual(
    [...times]
      .reverse()
      .map((t) => look(S, t))
      .reverse(),
    once
  )
  assert.equal(new Set(once).size, times.length)
})

test('UNDO cleans it as far as it goes back, and what follows is the same as if nothing had happened', () => {
  const A = fresh(),
    B = fresh()
  slide(A, 10, 14)
  const before = look(A, 12)
  A.rewind(12)
  assert.ok(A.t[A.n - 1] <= 12)
  assert.equal(look(A, 12), before)
  slide(B, 10, 12 + 1e-6)
  assert.equal(look(A, 13), look(B, 13))
  A.reset()
  assert.equal(sum(A, 13), 0)
})

test('a very long drive forgets its beginning and nothing else', () => {
  const S = fresh()
  slide(S, 0, 700)
  assert.ok(S.n > 4096)
  assert.ok(sum(S, 699) > 1)
  assert.ok(sum(S, 400) > 1)
  S.rewind(650)
  assert.ok(S.t[(S.n - 1) % 4096] <= 650)
})
