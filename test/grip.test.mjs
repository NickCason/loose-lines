// Rain and snow under the wheels, and a four-year-old at the wheel.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car/physics.js'
import { Ground } from '../src/car/ground.js'
import { Road } from '../src/core/road.js'
import { Bot } from '../src/race/bot.js'
import { Solids } from '../src/race/solids.js'
import { lerp, rng } from '../src/core/math.js'
import { buildMap } from '../src/kit/world.js'
import street from '../src/maps/test.js'

const dt = 1 / 120,
  D = 57.3,
  sheet = buildMap(street).data,
  road = Road.from(sheet.road)
/** A field as large as you like. */
const field = (wet, snow) => ({
  wet,
  snow,
  land: () => 0,
  at: (x, z, y, h, o) =>
    Object.assign(o, {
      y: 0,
      surf: 'asphalt',
      kind: 0,
      grip: lerp(lerp(1, 0.76, wet), 0.52, snow),
      drag: 0,
      on: true,
      s: z,
      d: x,
      w: 400,
      i: 0,
      yaw: 0,
      k: 0,
      edge: 99,
      roadY: 0
    })
})
function put(g, v, help) {
  const c = new Car(g)
  c.assist = help
  c.place(0, 0, 0, 0)
  c.vz = v
  for (let i = 0; i < 40; i++) c.step(dt, { steer: 0, throttle: 0.5, brake: 0 })
  return c
}
/** Somebody who sees the angle a quarter of a second late and is heavy-handed. */
const beginner = (a, i, aim = 35) => {
  const seen = i > 30 ? a[i - 30] : 0,
    was = i > 42 ? a[i - 42] : 0
  return Math.max(-1, Math.min(1, 0.45 + ((aim - seen) / D) * 2.4 - ((seen - was) / D / 0.1) * 0.22))
}

test('rain and snow leave less grip, and slides last longer', () => {
  const [dry, wet, snow] = [
    [0, 0],
    [1, 0],
    [0, 1]
  ].map(([w, s]) => {
    const c = put(field(w, s), 25, 0.25)
    for (let i = 0; i < 200; i++) c.step(dt, { steer: 1, throttle: 0.4, brake: 0 })
    const radius = c.speed / Math.abs(c.yr),
      q = put(field(w, s), 24, 0.25)
    let home = 9
    for (let i = 0; i < 700 && home > 8; i++) {
      q.step(dt, { steer: i < 72 ? 0.7 : 0, throttle: 1, brake: 0, hand: i > 12 && i < 72 })
      if (i > 90 && Math.abs(q.beta * D) < 7) home = i / 120
    }
    return { radius, home }
  })
  assert.ok(wet.radius > dry.radius * 1.1 && snow.radius > wet.radius * 1.15, [dry, wet, snow].map((x) => x.radius.toFixed(0)).join(' '))
  assert.ok(wet.home > dry.home && snow.home > wet.home, [dry, wet, snow].map((x) => x.home.toFixed(2)).join(' '))
})
test('a beginner with help holds a slide in the rain and in the snow', () => {
  for (const [w, s] of [
    [1, 0],
    [0, 0.6],
    [0, 1]
  ])
    for (const [help, auto] of [
      [0.7, false],
      [0.35, true]
    ]) {
      const c = put(field(w, s), 24, help),
        a = []
      let miss = 0,
        deep = 0
      for (let i = 0; i < 720; i++) {
        c.step(dt, { steer: beginner(a, i), throttle: 1, brake: 0, auto, hand: i > 12 && i < 72 })
        a.push(c.beta * D)
        if (i > 200) miss += Math.abs(a[i] - 35) / 520
        deep = Math.max(deep, a[i])
      }
      assert.ok(deep < 75 && miss < 14, `wet ${w} snow ${s} help ${help}: deepest ${deep.toFixed(0)}, off by ${miss.toFixed(0)}`)
    }
})
test('drivers who look ahead stay on the road whatever the weather', () => {
  for (const [w, s] of [
    [1, 0],
    [0, 1]
  ])
    for (const [skill, loose] of [
      [0.93, 0.12],
      [0.8, 0.5]
    ]) {
      const g = new Ground(sheet, road),
        c = new Car(g),
        b = new Bot(c, road, { skill, loose }),
        p = road.at(street.start || 10, 0)
      g.wet = w
      g.snow = s
      c.assist = 0.12
      c.place(p.x, p.y, p.z, p.yaw)
      let off = 0,
        went = 0,
        last = c.s
      for (let i = 0; i < 120 * 40; i++) {
        c.step(dt, b.step(dt))
        if (c.c.edge > 0.5) off += dt
        const ds = c.s - last
        went += Math.abs(ds) < 50 ? ds : 0
        last = c.s
      }
      assert.ok(off < 0.8 && went > 700, `wet ${w} snow ${s} skill ${skill}: ${off.toFixed(1)} s beside the road, ${went.toFixed(0)} m`)
    }
})
test('little hands: the car goes, stays, never turns round and never stays stuck, and the stick still decides where', () => {
  const kids = {
      asleep: () => ({}),
      left: () => ({ steer: 1, throttle: 1 }),
      right: () => ({ steer: -1, throttle: 1 }),
      everything: () => ({ steer: 1, throttle: 1, brake: 1, hand: true, boost: true }),
      drift: (t) => ({ steer: Math.sin(t), throttle: 1, hand: Math.floor(t) % 2 === 0 }),
      wild: (t, r) => ({ steer: r() * 2 - 1, throttle: r(), brake: r() < 0.2 ? 1 : 0, hand: r() < 0.4 })
    },
    side = {}
  for (const [name, hands] of Object.entries(kids)) {
    const g = new Ground(sheet, road),
      S = new Solids(sheet, null, g),
      c = new Car(g),
      r = rng(3),
      p = road.at(street.start || 10, 0)
    S.reset()
    c.nanny = 1
    c.place(p.x, p.y, p.z, p.yaw)
    let went = 0,
      last = c.s,
      stood = 0,
      longest = 0,
      deep = 0,
      d = 0,
      n = 0
    let cur = {}
    for (let i = 0; i < 120 * 45; i++) {
      if (i % 70 === 0 || name !== 'wild') cur = hands(i * dt, r)
      c.step(dt, { steer: 0, throttle: 0, brake: 0, hand: false, ...cur })
      S.car(c, i * dt, 0)
      S.events.length = 0
      let ds = c.s - last
      if (ds > road.length / 2) ds -= road.length
      if (ds < -road.length / 2) ds += road.length
      went += ds
      last = c.s
      stood = c.speed < 1.5 ? stood + dt : 0
      longest = Math.max(longest, stood)
      if (c.speed > 5 && !c.wings) deep = Math.max(deep, Math.abs(c.beta * D))
      d += c.d
      n++
    }
    side[name] = d / n
    assert.ok(went > 330, `${name} got ${went.toFixed(0)} m far`)
    assert.ok(longest < 2.5, `${name} stood still for ${longest.toFixed(1)} s`)
    assert.ok(deep < 95, `${name}: ${deep.toFixed(0)} degrees`)
    S.reset()
  }
  assert.ok(
    side.left > 3 && side.right < -3 && Math.abs(side.asleep) < 1.5,
    `left ${side.left.toFixed(1)}, right ${side.right.toFixed(1)}, asleep ${side.asleep.toFixed(1)}`
  )
})
test('little hands: behind a wall, far from the road, it is carried home; and a paper plane stays over the road', () => {
  const g = new Ground(sheet, road),
    fenced = {
      ...sheet,
      walls: [...sheet.walls, ...[-1, 1].map((q) => ({ ...road.at(60, q * 22), w: 0.6, d: 200, yaw: road.at(60, 0).yaw, y0: -50, y1: 60 }))]
    },
    S = new Solids(fenced, null, g),
    c = new Car(g)
  c.nanny = 1
  for (const side of [-1, 1]) {
    const p = road.at(60, side * 32),
      r = road.at(60, 0)
    c.place(p.x, g.land(p.x, p.z), p.z, p.yaw)
    // which side of the fence, as the crow flies: the road itself bends
    const beyond = () => ((c.x - r.x) * Math.cos(r.yaw) - (c.z - r.z) * Math.sin(r.yaw)) * side
    assert.ok(beyond() > 22, 'it starts behind the fence')
    let t = 0
    for (; t < 12 && (c.wings || !c.on); t += dt) {
      c.step(dt, { steer: side, throttle: 1, brake: 0, hand: false })
      S.car(c, t, 0)
    }
    assert.ok(t < 6.5, `back after ${t.toFixed(1)} s`)
    // now a real flight, with the stick held to one side all the way
    c.glide(5)
    let far = 0,
      sum = 0,
      n = 0
    for (t = 0; t < 12 && c.wings; t += dt) {
      c.step(dt, { steer: side, throttle: 1, brake: 0, hand: false })
      far = Math.max(far, c.c.edge)
      sum += c.d * side
      n++
    }
    assert.ok(!c.wings && c.on && far < 4, `${far.toFixed(1)} m off the road, ${t.toFixed(1)} s in the air`)
    assert.ok(sum / n > 1.5, `and on the side it is held to: ${(sum / n).toFixed(1)} m`)
  }
})
test('a drive with little hands, in changing weather, can be stopped, saved and carried on', () => {
  const g = new Ground(sheet, road),
    r = rng(8),
    p = road.at(street.start || 10, 0),
    hands = Array.from({ length: 40 }, () => ({ steer: r() * 2 - 1, throttle: r(), brake: r() < 0.2 ? 1 : 0, hand: r() < 0.4 })),
    run = (stop) => {
      g.wet = g.snow = 0
      let c = new Car(g)
      c.nanny = 1
      c.place(p.x, p.y, p.z, p.yaw)
      for (let i = 0; i < 2000; i++) {
        g.wet = Math.max(0, Math.sin(i / 300))
        g.snow = Math.max(0, -Math.sin(i / 300))
        c.step(dt, hands[Math.floor(i / 50)])
        if (i !== stop) continue
        const keep = new Float64Array(Car.FIELDS.length)
        c.save(keep)
        c = new Car(g)
        c.nanny = 1
        c.load(keep)
      }
      return Car.FIELDS.map((k) => c[k])
    },
    a = run(-1)
  for (const stop of [150, 700, 1333, 1801]) assert.deepEqual(run(stop), a, 'stopped after ' + stop)
})
