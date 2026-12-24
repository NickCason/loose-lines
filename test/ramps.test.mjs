// Ramps: up and over, straight through from the side, settling as they crumble, and forgotten by UNDO.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car/physics.js'
import { Ground } from '../src/car/ground.js'
import { Road } from '../src/core/road.js'
import { Ramps } from '../src/race/ramps.js'
import { buildMap } from '../src/kit/world.js'
import { drive, open } from './headless.mjs'
import map from '../src/maps/test.js'

const dt = 1 / 120,
  sheet = buildMap(map).data
/** A straight, level piece of the test sheet: the car doing v metres a second, and a ramp 30 m straight ahead of it. */
function setUp(v, ramp = {}) {
  const road = Road.from(sheet.road),
    ground = new Ground(sheet, road),
    ramps = new Ramps(ground),
    car = new Car(ground)
  let s0 = 0,
    best = 1e9
  for (let s = 0; s < road.length; s += 2) {
    let bend = 0
    for (let k = -10; k < 90; k += 2) bend = Math.max(bend, Math.abs(road.at(s + k, 0).k) + Math.abs(road.at(s + k, 0).pitch) * 0.2)
    if (bend < best) {
      best = bend
      s0 = s
    }
  }
  const at = road.at(s0, 0),
    foot = { x: at.x + Math.sin(at.yaw) * 30, y: at.y, z: at.z + Math.cos(at.yaw) * 30, yaw: at.yaw },
    r = ramps.add({ x: foot.x, z: foot.z, yaw: foot.yaw, t0: 0, life: 100, ...ramp })
  car.assist = 0
  car.place(at.x, at.y, at.z, at.yaw)
  car.vx = Math.sin(at.yaw) * v
  car.vz = Math.cos(at.yaw) * v
  let t = 1
  return {
    car,
    ramps,
    ramp: r,
    road,
    foot,
    /** sec seconds; each(car) after every step */
    go(sec, inp = {}, each) {
      for (let i = 0; i < sec * 120; i++) {
        ramps.step((t += dt), [car])
        car.step(dt, { steer: 0, throttle: 0.3, brake: 0, ...(typeof inp === 'function' ? inp(car) : inp) })
        each?.(car, t)
      }
      return car
    }
  }
}

test('a ramp throws a car as far as its speed says, and it lands on its wheels', () => {
  const far = [14, 25, 40].map((v) => {
    const S = setUp(v)
    let air = 0,
      top = 0,
      tilt = 0
    S.go(4, {}, (c) => {
      if (!c.grounded) air += dt
      top = Math.max(top, c.y + c.heave - c.c.flat)
      tilt = Math.max(tilt, Math.abs(c.roll), Math.abs(c.pitch))
    })
    assert.ok(S.car.grounded && S.car.speed > v * 0.7, `still going at ${S.car.speed}`)
    assert.ok(tilt < 0.6, 'never tips over: ' + tilt)
    assert.ok(top > 1.2 && top < 7, 'height ' + top)
    return air
  })
  assert.ok(far[0] > 0.2 && far[1] > far[0] && far[2] > far[1] && far[2] < 1.8, 'seconds in the air: ' + far.map((x) => x.toFixed(2)))
})
test('whoever runs into the side goes straight through, and a pencil ramp comes apart', () => {
  for (const look of ['pencil', 'none'])
    for (const v of [6, 15, 30]) {
      const S = setUp(0, { look, len: 9, w: 6, rise: 2 }),
        { car, foot } = S,
        // square to it, aimed at the high end
        yaw = foot.yaw - Math.PI / 2,
        x = foot.x + Math.sin(foot.yaw) * 7.5 + Math.cos(foot.yaw) * 6,
        z = foot.z + Math.cos(foot.yaw) * 7.5 - Math.sin(foot.yaw) * 6
      car.place(x, foot.y, z, yaw)
      car.vx = Math.sin(yaw) * v
      car.vz = Math.cos(yaw) * v
      let up = 0,
        turn = 0
      S.go(Math.min(1.2, 9 / v), {}, (c) => {
        up = Math.max(up, c.y + c.heave - c.c.flat)
        turn = Math.max(turn, Math.abs(c.yr))
      })
      assert.ok(up < 0.25, `${look} at ${v} m/s: thrown up ${up.toFixed(2)} m`)
      assert.ok(turn < 1.5 && car.speed > v * 0.8, `${look} at ${v} m/s: turned ${turn.toFixed(2)}, still doing ${car.speed.toFixed(1)}`)
      assert.equal(S.ramp.end < 100, look === 'pencil', 'only pencil lines come apart')
    }
})
test('whoever stands on a ramp when it crumbles settles with it', () => {
  const S = setUp(0, { life: 3, rise: 2, len: 9 }),
    { car, foot } = S,
    // just enough throttle not to roll back down
    hold = (c) => ({ throttle: c.fwd < 0 ? 0.5 : 0.15 })
  S.ramps.step(1, [car])
  car.place(foot.x + Math.sin(foot.yaw) * 6.5, foot.y, foot.z + Math.cos(foot.yaw) * 6.5, foot.yaw)
  car.y += 1.6
  S.go(1.5, hold)
  assert.ok(car.y - car.c.flat > 0.8, 'it stands on the ramp, ' + (car.y - car.c.flat))
  let fall = 0,
    hit = 0
  S.go(3, hold, (c) => {
    fall = Math.min(fall, c.vy)
    hit = Math.max(hit, c.landed)
  })
  assert.ok(Math.abs(car.y - car.c.flat) < 0.02 && car.grounded, 'back on the road')
  assert.ok(fall > -5 && hit < 0.2, `it came down at ${fall.toFixed(1)} m/s and landed ${hit.toFixed(2)}`)
})
test('a ramp that turns up under a car lifts it, but not into the sky', () => {
  for (const v of [0, 10, 30]) {
    const S = setUp(v, { t0: 1e9 })
    S.go(0.5)
    const { car } = S
    S.ramps.add({ x: car.x - Math.sin(car.yaw) * 3, z: car.z - Math.cos(car.yaw) * 3, yaw: car.yaw, len: 9, w: 6, rise: 2, life: 5 })
    let top = 0
    S.go(3, { throttle: v ? 0.4 : 0, brake: v ? 0 : 1 }, (c) => (top = Math.max(top, c.y + c.heave - c.c.flat)))
    assert.ok(top < 4, `at ${v} m/s it was thrown ${top.toFixed(1)} m high`)
    assert.ok(car.grounded)
  }
})
test('UNDO forgets a ramp, and driving over one is the same drive every time', async () => {
  const run = async (undo) => {
    const S = await open('test', { mode: 'free' })
    let set = false,
      ramps = 0,
      undone = false
    drive(
      S,
      14,
      (h) => {
        const t = S.time - S.tape.t0,
          o = { ...S.bots[0].step(h) }
        if (t > 3 && !set) {
          set = true
          const p = S.road.at(S.car.s + 18, 0)
          S.ramps.add({ x: p.x, z: p.z, yaw: p.yaw })
        }
        ramps = Math.max(ramps, S.ramps.list.length)
        if (undo && t > 5 && !undone) {
          undone = true
          o.undo = true
        }
        return o
      },
      { fps: 60 }
    )
    return { S, ramps, end: [S.car.x, S.car.y, S.car.z, S.car.yaw] }
  }
  const a = await run(false),
    b = await run(false),
    c = await run(true)
  assert.equal(a.ramps, 1)
  assert.ok(a.S.score.stats.air > 0 || a.S.ramps.list.length === 1)
  assert.deepEqual(a.end, b.end)
  assert.equal(c.S.ramps.list.length, 0, 'gone with everything after it')
  assert.ok(c.S.ramps.drawings.every((d) => !d.r))
})
test('the flip-book shows ramps and flights as they were, forwards, backwards and at a jump', async () => {
  const { Flip } = await import('../src/race/replay.js'),
    S = await open('test', { mode: 'free' }),
    was = []
  let set = 0
  drive(
    S,
    15,
    (h) => {
      const t = S.time - S.tape.t0,
        o = { ...S.bots[0].step(h) }
      if (t > 2.5 && set === 0) {
        const p = S.road.at(S.car.s + 20, 0)
        S.ramps.add({ x: p.x, z: p.z, yaw: p.yaw, life: 2 })
        set = 1
      }
      if (t > 8 && set === 1) {
        S.car.glide(2.5)
        set = 2
      }
      return o
    },
    {
      each: () => {
        if (S.phase !== 'race') return
        const v = S.v[0]
        was.push({
          t: S.time - S.tape.t0,
          y: v.y + v.heave,
          fold: v.fold,
          lines: S.ramps.drawings.map((d) => (d.r ? d.lines.instanceCount : 0)).join()
        })
      }
    }
  )
  const F = (S.flip = new Flip(S))
  assert.ok(was.some((w) => +w.lines > 90) && was.some((w) => w.fold > 0.9), 'there was a ramp and a flight')
  // in any order: where a moment is reached from must not matter
  const some = was.filter((w, i) => w.t > 1 && w.t < F.to - 0.2 && i % 37 === 0)
  for (const w of [...some, ...some.slice().reverse(), ...some.filter((_, i) => i % 3 === 0)]) {
    F.t = w.t
    F.show(1.6, 0)
    const v = S.v[0],
      lines = S.ramps.drawings.map((d) => (d.r ? d.lines.instanceCount : 0)).join()
    assert.ok(
      Math.abs(v.y + v.heave - w.y) < 0.12,
      `at ${w.t.toFixed(2)} s: ${(v.y + v.heave).toFixed(2)} m high instead of ${w.y.toFixed(2)}`
    )
    assert.ok(Math.abs(v.fold - w.fold) < 0.2, `at ${w.t.toFixed(2)} s: folded ${v.fold.toFixed(2)} instead of ${w.fold.toFixed(2)}`)
    if (+w.lines > 100 || !+w.lines) assert.equal(+lines, +w.lines, `the ramp at ${w.t.toFixed(2)} s`)
  }
  F.close()
  S.flip = null
})
