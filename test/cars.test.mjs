// The list of cars, and whether what is drawn and what is driven are the same car. node --test test/
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { arrivals, carOf, FLEET, inksOf, isYours, numbersOf, paintOf } from '../src/car/fleet.js'
import { TUNES } from '../src/car/tunes.js'
import { CARS, GRADES } from '../src/race/rivals/index.js'
import { open, REST } from './headless.mjs'

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b}`),
  /** The first piece of a glb file is its table of contents. */
  contents = (path) => {
    const b = readFileSync(path)
    return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
  }

test('every car has a name of its own, a way to drive and a rule', () => {
  assert.equal(new Set(FLEET.map((c) => c.id)).size, FLEET.length)
  for (const c of FLEET) {
    assert.ok(TUNES[c.tune], `${c.id} has no numbers in tunes.js`)
    assert.ok(c.unlock === null || GRADES.some((g) => g.id === c.unlock.beat), `${c.id}: nobody is called ${c.unlock?.beat}`)
  }
  assert.equal(carOf('nonsense').id, 'ray')
  assert.equal(carOf(undefined).id, 'ray')
})

test('colours: each car remembers its own, and the first keeps the one from before there were others', () => {
  const [ray, brick] = [carOf('ray'), carOf('brick')]
  assert.equal(paintOf(ray, { paint: 'prussian' }).id, 'prussian')
  assert.equal(paintOf(brick, { paint: 'prussian' }).id, inksOf(brick)[0].id)
  assert.equal(paintOf(brick, { paint: 'prussian', paints: { brick: 'opera' } }).id, 'opera')
  assert.equal(paintOf(ray, { paint: 'gone' }).id, 'sanguine')
  for (const c of FLEET) assert.equal(new Set(inksOf(c).map((q) => q.id)).size, inksOf(c).length)
})

for (const car of FLEET.filter((c) => c.kind === 'finished' && existsSync(`public/car/${c.model}.glb`)))
  test(`${car.id}: the model is complete, and its wheels are where the physics thinks they are`, () => {
    const T = numbersOf(car)
    for (const file of [car.model, car.model + '_lo']) {
      const j = contents(`public/car/${file}.glb`),
        names = new Set(j.nodes.map((n) => n.name)),
        ex = Object.assign({}, ...j.nodes.map((n) => n.extras || {}))
      for (const part of [
        'body',
        'door_L',
        'door_R',
        'glass',
        'cabin',
        'driver',
        'driver_head',
        'steering',
        'wheel_F',
        'wheel_R',
        'brake_F',
        'brake_R'
      ])
        assert.ok(names.has(part), `${file} has no ${part}`)
      near(ex.wheels.F[2], T.zF, 0.011, `${file} front axle`)
      near(ex.wheels.R[2], -T.zR, 0.011, `${file} rear axle`)
      near(ex.wheels.F[0], T.xF, 0.011, `${file} front track`)
      near(ex.wheels.R[0], T.xR, 0.011, `${file} rear track`)
      assert.equal(ex.size.length, 3)
    }
    const ink = JSON.parse(readFileSync(`public/car/${car.model}_ink.json`))
    assert.ok(ink.parts.body.length > 10)
  })

for (const car of FLEET.filter((c) => c.kind === 'pencil'))
  test(`${car.id}: the drawing and the physics agree about its wheels`, () => {
    const T = numbersOf(car),
      W = CARS[car.model].wheels,
      front = W.filter((w) => w[2] > 0),
      rear = W.filter((w) => w[2] < 0),
      mean = (l, k) => l.reduce((a, w) => a + Math.abs(w[k]), 0) / l.length
    near(mean(front, 2), T.zF, 0.011, 'front axle')
    near(mean(rear, 2), T.zR, 0.011, 'rear axle')
    near(mean(front, 0), T.xF, 0.011, 'front track')
    near(mean(rear, 0), T.xR, 0.011, 'rear track')
  })

test('a pencil is yours once you have finished ahead of it, and the garage says so once', () => {
  const h2 = carOf('h2'),
    set = { beaten: {}, seen: {} }
  assert.ok(isYours(carOf('ray'), set) && isYours(carOf('brick'), set))
  assert.ok(!isYours(h2, set) && !isYours(h2, {}))
  assert.equal(arrivals(set), 0)
  set.beaten[1] = true // Game._finish counts them as they stand on the grid
  assert.ok(isYours(h2, set) && !isYours(carOf('h4'), set))
  assert.equal(arrivals(set), 1)
  set.seen.cars = FLEET.filter((c) => isYours(c, set)).length
  assert.equal(arrivals(set), 0)
})

test('a pencil with you at the wheel: it is drawn, driven, undone, traced and put away like the finished car', async () => {
  for (const [id, colour] of [
    ['h4', 'graphite'],
    ['b6', 'opera']
  ]) {
    const car = carOf(id),
      S = await open('test', { mode: 'trace', car, paint: inksOf(car).find((q) => q.id === colour) }),
      H = S.hero
    S.draw(1 / 60)
    for (let i = 0; i < 260; i++) {
      S.frame(1 / 60, S.phase === 'race' ? { ...S.bots[0].step(1 / 60) } : REST, 1.6)
      S.draw(1 / 60)
    }
    assert.equal(S.car.T.zF, TUNES[id].zF)
    assert.ok(S.car.speed > 8, `${id} does not move`)
    // where it is drawn is where it is
    const [x, , z, yaw] = H.drawn.cars[0].sets[0].now
    near(x, S.v[0].x, 1e-3, 'x')
    near(z, S.v[0].z, 1e-3, 'z')
    near(yaw, S.v[0].yaw, 1e-3, 'yaw')
    // and there is something for the tracing paper: as many wheels as it has, all of them on it
    assert.equal(H.wheelNodes.length, CARS[car.model].wheels.length)
    assert.ok(S.ghost.root, 'nothing was traced')
    assert.equal(S.ghost.wheels.length, H.wheelNodes.length)
    let corners = 0
    H.root.traverse((m) => (corners += m.geometry?.attributes.position?.count || 0))
    assert.ok(corners > 2000)
    assert.ok(S.undo())
    for (let i = 0; i < 200 && S.phase === 'rewind'; i++) S.frame(1 / 60, REST, 1.6)
    assert.equal(S.phase, 'race')
    const { f, l } = H.drawn.cars[0].sets[0]
    assert.ok(S.page.scene.children.includes(f))
    S.dispose()
    assert.ok(!S.page.scene.children.includes(f) && !S.page.scene.children.includes(l))
  }
})
