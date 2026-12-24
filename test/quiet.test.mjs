// The Quiet Planet: a road that ends where it began, a city that looks where it treads, and a whale that is a function of the clock.
import test from 'node:test'
import assert from 'node:assert/strict'
import map from '../src/maps/quiet.js'
import { SPINE, WHALE } from '../src/ink/clear.js'
import { cityAt } from '../src/maps/quiet/city.js'
import { road, ROAD } from '../src/maps/quiet/road.js'
import { act } from '../src/maps/quiet/whale.js'

const pose = (key, t, since, p) => {
  const o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }
  map.movers[key](t, since, p, o)
  return o
}

test('the turtle comes home', () => {
  const [a, b] = [ROAD.at(-1), ROAD[0]]
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 12, 'the last piece meets the first')
  assert.ok(road.length > 1400 && road.length < 1700, `${road.length.toFixed(0)} m`)
})
test('the city walks for an hour and never puts a foot on the road', () => {
  let moved = 0,
    was = cityAt(100)
  for (let t = 100; t < 3700; t += 0.7) {
    const c = cityAt(t)
    for (const { foot, knee, hip } of c.legs) {
      const r = road.nearest(foot[0], foot[2], -1, {}),
        ground = foot[1] < 1.5
      if (ground) assert.ok(Math.max(Math.abs(r.d), r.dist) > r.w / 2 + 2, `at ${t.toFixed(0)} s a foot stands at ${r.s.toFixed(0)} m`)
      for (const [a, b, l] of [
        [hip, knee, 27],
        [knee, foot, 33]
      ])
        assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - l) < 0.4, 'no leg is longer than it is')
    }
    moved = Math.max(moved, Math.hypot(c.x - was.x, c.z - was.z))
  }
  assert.ok(moved > 150, 'and it is somewhere else every time')
})
test('whatever moves follows from the clock: asked again, in any order, it says the same', () => {
  const p = {
      x: 1,
      y: 2,
      z: 3,
      yaw: 0,
      f: 0,
      back: 8,
      side: 7,
      up: 1,
      which: 99,
      off: -11,
      d: 0.1,
      wait: 0.5,
      T: 0.9,
      ux: 0.6,
      uz: 0.8,
      a: 1.3,
      R: 1,
      k: 0,
      low: 0,
      at: [0, 0, 0],
      after: 6,
      life: 10
    },
    asks = Object.keys(map.movers)
      .filter((k) => !/whale/.test(k))
      .flatMap((k) => [100.5, 131, 222.25].flatMap((t) => [-1, 0.4, 3, 12].map((s) => [k, t, s]))),
    first = asks.map((q) => pose(...q, p))
  ;[...asks.keys()].reverse().forEach((i) => assert.deepEqual(pose(...asks[i], p), first[i], asks[i].join(' ')))
})
test('the whale is not there until it is called, and then always in the same place', () => {
  const at = (since) => {
    since.forEach((s, k) => act({ k, last: k === 2 }, 200, s))
    return [WHALE.value.w, ...SPINE.value.flatMap((v) => v.toArray())]
  }
  assert.ok(
    at([-1, -1, -1])
      .slice(1)
      .filter((_, i) => i % 4 === 1)
      .every((y) => y < -500)
  )
  const leap = at([60, 20, 4.4])
  assert.ok(leap[2 + 8 * 4] > 25, 'in the middle of the leap it is as high as a house')
  at([-1, -1, -1])
  assert.deepEqual(at([60, 20, 4.4]), leap)
})
