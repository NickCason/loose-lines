// The paper plane: up from anywhere, round where it leans, over the houses, and down again as a car.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car/physics.js'
import { Ground } from '../src/car/ground.js'
import { Road } from '../src/core/road.js'
import { Solids } from '../src/race/solids.js'
import { rng } from '../src/core/math.js'
import { buildMap } from '../src/kit/world.js'
import porto from '../src/maps/porto.js'

const dt = 1 / 120,
  sheet = buildMap(porto).data,
  road = Road.from(sheet.road),
  ground = new Ground(sheet, road)
/** A car on the road of the sheet, s metres along, doing v metres a second. */
function put(s, v = 30, help = 0.2) {
  const c = new Car(ground),
    p = road.at(s, 0)
  c.assist = help
  c.place(p.x, p.y, p.z, p.yaw)
  c.vx = Math.sin(p.yaw) * v
  c.vz = Math.cos(p.yaw) * v
  return c
}
const go = (c, sec, inp = {}, each) => {
  for (let i = 0; i < sec * 120; i++) {
    c.step(dt, { steer: 0, throttle: 1, brake: 0, hand: false, ...(typeof inp === 'function' ? inp(i * dt) : inp) })
    each?.(c, i * dt)
  }
  return c
}
const high = (c) => c.y + c.heave - c.gy

test('it lifts off from standing still, backing up, sliding and flat out, and comes down softly on its wheels', () => {
  for (const [v, how] of [
    [0, {}],
    [-6, {}],
    [22, { steer: 1, hand: true }],
    [45, {}]
  ]) {
    const c = put(150, v)
    go(c, 0.6, how)
    c.glide(4)
    let top = 0,
      t = 0,
      hit = 0
    while (c.wings && t < 12) {
      go(c, dt)
      top = Math.max(top, high(c))
      t += dt
    }
    assert.ok(top > 2.5, `from ${v} m/s it rose ${top.toFixed(1)} m`)
    assert.ok(t > 3.5 && t < 9, `it flew ${t.toFixed(1)} s`)
    assert.ok(Math.abs(c.roll - c.gr) < 0.2 && Math.abs(c.pitch - c.gp) < 0.2 && Math.abs(c.beta) < 0.1, 'level and straight at the end')
    assert.ok(c.fold < 0.3, 'unfolded in time: ' + c.fold)
    const speed = c.speed
    go(c, 0.5, { throttle: 0.4 }, (k) => (hit = Math.max(hit, k.landed)))
    assert.ok(hit < 0.25 && c.grounded, `touched down with ${hit.toFixed(2)}`)
    assert.ok(Math.abs(c.speed - speed) < 6 && Math.abs(c.beta) < 0.2, 'and drives on')
  }
})
test('it goes where it leans', () => {
  for (const side of [1, -1]) {
    const c = put(150, 30, 0),
      yaw = c.yaw
    c.glide(4)
    go(c, 1.2, { steer: side })
    const turned = Math.atan2(Math.sin(c.yaw - yaw), Math.cos(c.yaw - yaw))
    assert.ok(turned * side > 0.5, `turned ${turned.toFixed(2)}`)
    assert.ok(c.roll * side < -0.4, `leaned ${c.roll.toFixed(2)}: left side down when it goes left`)
  }
})
test('pulling up trades speed for height, and houses are flown over', () => {
  const a = put(150)
  a.glide(5)
  go(a, 1)
  const v = a.speed,
    y = high(a)
  go(a, 1.3, { hand: true })
  assert.ok(
    high(a) > y + 6 && a.speed < v - 2,
    `rose ${(high(a) - y).toFixed(1)} m and went from ${v.toFixed(1)} to ${a.speed.toFixed(1)} m/s`
  )
  const slow = a.speed
  go(a, 1.4)
  assert.ok(a.speed > slow + 1, 'the way down gives it back')
  // straight at the houses beside the road, again and again: nobody ends up inside one
  const S = new Solids(sheet, null, ground)
  let over = 0
  for (let s = 40; s < 400; s += 45)
    for (const side of [1, -1]) {
      const c = put(s, 30, 0)
      c.glide(4)
      let t = 0
      go(c, 2.2, { steer: 0 }, () => 0)
      while (c.wings > 0.5) {
        go(c, dt, { steer: t < 0.7 ? side : side * 0.3 }) // (with nobody at the wheel it would go back to the road)
        t += dt
        const roof = ground.roof(c.x, c.z)
        if (roof > c.gy + 3 && c.y > roof) over++
        S.car(c, 100 + t, 0)
      }
      assert.ok(Number.isFinite(c.x + c.y + c.vx) && c.speed > 4)
    }
  assert.ok(over > 40, 'steps spent above a roof: ' + over)
  S.reset()
})
test('with nobody at the wheel it follows the road and comes down on it', () => {
  for (const s of [60, 250, 480, 700, 930]) {
    const c = put(s)
    c.glide(4)
    let t = 0,
      far = 0
    while (c.wings && t < 12) {
      go(c, dt)
      t += dt
      far = Math.max(far, c.c.edge)
    }
    assert.ok(far < 14 && c.c.edge < 3, `from ${s} m it strayed ${far.toFixed(0)} m and came down ${c.c.edge.toFixed(0)} m beside the road`)
  }
})
test('it can be stopped, saved and carried on in the middle of a flight, and every flight is the same flight', () => {
  const r = rng(4),
    hands = Array.from({ length: 1400 }, () => ({
      steer: Math.sign(r() - 0.5) * r(),
      throttle: 1,
      brake: r() < 0.1 ? 1 : 0,
      hand: r() < 0.3
    })),
    hand = (i) => hands[Math.floor(i / 20) * 20],
    fly = (stop) => {
      let c = put(200, 26)
      c.glide(5)
      for (let i = 0; i < 1400; i++) {
        c.step(dt, hand(i))
        if (i === stop) {
          const keep = new Float64Array(Car.FIELDS.length)
          c.save(keep)
          c = new Car(ground)
          c.assist = 0.2
          c.load(keep)
        }
      }
      return Car.FIELDS.map((k) => c[k])
    },
    a = fly(-1)
  assert.deepEqual(fly(-1), a)
  for (const stop of [90, 300, 555]) assert.deepEqual(fly(stop), a, 'stopped after ' + stop)
})
