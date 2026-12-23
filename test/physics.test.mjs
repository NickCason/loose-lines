// The car on its springs: who carries the weight, what a landing does, and that the same drive always gives the same drive.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car/physics.js'
import { Ground } from '../src/car/ground.js'
import { Road } from '../src/core/road.js'
import { rng } from '../src/core/math.js'
import { buildMap } from '../src/kit/world.js'
import map from '../src/maps/test.js'
const dt = 1 / 120,
  D = 180 / Math.PI,
  world = (h = () => 0, more = {}) => ({
    land: h,
    at: (x, z, y, hint, o) =>
      Object.assign(o, {
        y: h(x, z),
        surf: 'asphalt',
        kind: 0,
        grip: 1,
        drag: 0,
        on: true,
        s: z,
        d: x,
        w: 400,
        i: 0,
        yaw: 0,
        k: 0,
        edge: -99,
        roadY: 0
      }),
    ...more
  })
const start = (v, g = world()) => {
    const c = new Car(g)
    c.place(0, 0, 0, 0)
    c.vz = v
    for (let i = 0; i < 30; i++) c.step(dt, { steer: 0, throttle: 0.4, brake: 0 })
    return c
  },
  go = (c, sec, inp, each) => {
    for (let i = 0; i < sec * 120; i++) {
      c.step(dt, typeof inp === 'function' ? inp(i * dt, c) : { steer: 0, throttle: 0, brake: 0, ...inp })
      each?.(c, i)
    }
    return c
  }
/** Height of the lowest point of each wheel, exactly as the picture puts it (pose() in hero.js), above the ground under it. */
const gaps = (c, h) => {
  const s = Math.sin(c.yaw),
    k = Math.cos(c.yaw),
    nod = Math.tan(c.pitch) - Math.tan(c.gp),
    lean = Math.tan(c.roll) - Math.tan(c.gr)
  return [
    ['wFL', 0.86, 1.36],
    ['wFR', -0.86, 1.36],
    ['wRL', 0.87, -1.28],
    ['wRR', -0.87, -1.28]
  ].map(([w, x, z]) => {
    const up = Math.max(-0.08, Math.min(0.04, z * nod - x * lean - c.heave + c[w]))
    return c.y + c.heave + up - Math.tan(c.pitch) * z + Math.tan(c.roll) * x - h(c.x + s * z + k * x, c.z + k * z - s * x)
  })
}

test('standing still: every wheel carries its own weight and nothing creeps', () => {
  const c = new Car(world())
  c.place(0, 0, 0, 0.7)
  go(c, 3, {})
  for (const k of ['nFL', 'nFR', 'nRL', 'nRR']) assert.ok(Math.abs(c[k] - 1) < 0.01, k + ' ' + c[k])
  assert.ok(Math.hypot(c.x, c.z) < 0.01 && Math.abs(c.heave) < 0.001 && c.grounded)
})
test('weight goes forward under braking and back under power, and the body shows it', () => {
  const b = go(start(30), 0.5, { brake: 1 }),
    g = go(start(12), 0.5, { throttle: 1 }),
    sum = (c) => (c.nFL + c.nFR) * 0.215 + (c.nRL + c.nRR) * 0.285
  assert.ok(b.nFL > 1.25 && b.nRL < 0.85, `braking ${b.nFL.toFixed(2)} ${b.nRL.toFixed(2)}`)
  assert.ok(b.pitch * D > 0.7, 'nose down ' + b.pitch * D)
  assert.ok(g.nFL < 0.9 && g.nRL > 1.05, `power ${g.nFL.toFixed(2)} ${g.nRL.toFixed(2)}`)
  assert.ok(g.pitch * D < -0.5, 'nose up ' + g.pitch * D)
  for (const c of [b, g]) assert.ok(Math.abs(sum(c) - 1) < 0.05, 'the whole car still weighs what it weighs: ' + sum(c))
})
test('in a corner the outer wheels carry the car and the body leans out, both ways alike', () => {
  const l = go(start(26), 1, { steer: 1, throttle: 0.4 }),
    r = go(start(26), 1, { steer: -1, throttle: 0.4 })
  assert.ok(l.nFR > 1.4 && l.nRR > 1.3 && l.nFL < 0.6 && l.nRL < 0.7, [l.nFL, l.nFR, l.nRL, l.nRR].map((x) => x.toFixed(2)).join(' '))
  assert.ok(l.roll * D > 1.5 && l.roll * D < 3.2, 'left side up ' + l.roll * D)
  for (const [a, b] of [
    ['nFL', 'nFR'],
    ['nRL', 'nRR'],
    ['wFL', 'wFR']
  ])
    assert.ok(Math.abs(l[a] - r[b]) < 1e-9)
  assert.ok(Math.abs(l.roll + r.roll) < 1e-9 && Math.abs(l.x + r.x) < 1e-9 && Math.abs(l.beta + r.beta) < 1e-9, 'a mirror image')
})
test('light over a crest, heavy in a dip', () => {
  for (const sg of [1, -1]) {
    const h = (x, z) => (Math.abs(z - 60) < 20 ? sg * 1.1 * Math.cos(((z - 60) / 40) * Math.PI) ** 2 : 0),
      c = start(22, world(h))
    let at = 1
    go(c, 3, { throttle: 0.3 }, (q) => {
      if (Math.abs(q.z - 60) < 1.5) at = (q.nFL + q.nFR) * 0.215 + (q.nRL + q.nRR) * 0.285
    })
    assert.ok(sg > 0 ? at < 0.75 : at > 1.25, `${sg > 0 ? 'crest' : 'dip'} ${at.toFixed(2)}`)
  }
})
test('a jump: one landing, wheels hang and then fold, no second flight, and soon all is as before', () => {
  const h = (x, z) => (z < 60 ? 2 : 0),
    c = start(28, world(h))
  c.place(0, 2, 0, 0)
  c.vz = 28
  let lands = 0,
    how = 0,
    hang = 1,
    fold = -1,
    low = 1,
    hard = 0,
    after = 0,
    flew = 0
  go(c, 4, { throttle: 0.4 }, (q) => {
    const P = Math.tan(q.pitch) - Math.tan(q.gp),
      up = 1.36 * P - q.heave + q.wFL
    hang = Math.min(hang, up)
    fold = Math.max(fold, up)
    low = Math.min(low, q.heave)
    hard = Math.max(hard, q.nRL)
    if (q.landed) {
      lands++
      how = q.landed
    }
    if (!q.grounded) {
      flew += dt
      if (lands) after += dt
    }
  })
  assert.equal(lands, 1)
  assert.ok(how > 0.3 && how <= 1, 'how hard ' + how)
  assert.ok(flew > 0.25, 'in the air ' + flew)
  assert.equal(after, 0)
  assert.ok(hang < -0.07 && hang > -0.0805 && fold > 0.02 && fold < 0.0405, `wheel travel ${hang.toFixed(3)} to ${fold.toFixed(3)}`)
  assert.ok(low < -0.012, 'the body sinks ' + low)
  assert.ok(hard > 1.5, 'and presses hard ' + hard)
  assert.ok(Math.abs(c.heave) < 0.006 && Math.abs(c.nRL - 1.05) < 0.1 && Math.abs(c.beta) < 0.01, `at rest again ${c.heave} ${c.nRL}`)
})
test('wheels in the picture touch the ground they stand on', () => {
  const h = (x, z) => 0.4 * Math.sin(z * 0.11) + 0.05 * x + 0.02 * Math.sin(z * 0.5 + x),
    c = start(20, world(h))
  let worst = 0,
    n = 0
  go(
    c,
    6,
    (t) => ({ steer: Math.sin(t * 1.7), throttle: 0.7, brake: 0 }),
    (q, i) => {
      if (i < 20 || !q.grounded) return
      const g = gaps(q, h),
        L = [q.nFL, q.nFR, q.nRL, q.nRR]
      for (let k = 0; k < 4; k++)
        if (L[k] > 0.3) {
          worst = Math.max(worst, Math.abs(g[k]))
          n++
        }
    }
  )
  assert.ok(n > 1000 && worst < 0.012, `off by at most ${(worst * 1000).toFixed(1)} mm`)
})
test('the same drive twice is the same drive, and so is one picked up from a saved moment', () => {
  const { data } = buildMap(map),
    road = Road.from(data.road),
    ground = new Ground(data, road),
    p = road.at(8, 0, {}),
    r = rng(7),
    I = Array.from({ length: 2400 }, (_, i) => ({
      steer: Math.max(-1, Math.min(1, Math.sin(i * 0.013) * 0.6 + r.norm() * 0.5)),
      throttle: r() < 0.8 ? 1 : 0,
      brake: r() < 0.06 ? 1 : 0,
      hand: i % 300 < 50,
      boost: i % 500 < 60
    })),
    N = Car.FIELDS.length
  const drive = () => {
      const c = new Car(ground)
      c.place(p.x, p.y, p.z, p.yaw)
      c.ink = 1
      return c
    },
    a = drive(),
    b = drive(),
    A = [],
    kept = new Float64Array(N),
    short = new Float32Array(N)
  I.forEach((q, i) => {
    a.step(dt, q)
    b.step(dt, q)
    if (i === 900) {
      a.save(kept)
      a.save(short)
    }
    if (i % 100 === 0 || i === 2399) A.push([a.x, a.z, a.yaw, a.nFL, a.wRR])
  })
  for (const k of Car.FIELDS) assert.equal(a[k], b[k], k)
  const c = new Car(ground),
    d = new Car(ground)
  c.load(kept)
  d.load(short)
  for (let i = 901; i < 2400; i++) {
    c.step(dt, I[i])
    if (i < 1020) d.step(dt, I[i])
    if (i === 1019) {
      assert.ok(Math.hypot(c.x - d.x, c.z - d.z) < 0.01, 'from short numbers, as UNDO keeps them: ' + Math.hypot(c.x - d.x, c.z - d.z))
    }
  }
  for (const k of Car.FIELDS) assert.equal(c[k], a[k], 'after loading: ' + k)
  a.place(p.x, p.y, p.z, p.yaw)
  a.ink = 1
  I.forEach((q) => a.step(dt, q))
  for (const k of Car.FIELDS) assert.equal(a[k], b[k], 'after putting it back at the start: ' + k)
})
test('a flick starts a slide that plain steering does not', () => {
  const top = (f) => {
      const c = start(27)
      c.assist = 0.25
      let m = 0
      go(c, 1.8, f, (q) => (m = Math.max(m, q.beta * D)))
      return m
    },
    flick = top((t) => ({ steer: t < 0.35 ? -1 : 1, throttle: t > 0.2 && t < 0.6 ? 0 : 1, brake: 0 })),
    plain = top(() => ({ steer: 1, throttle: 1, brake: 0 }))
  assert.ok(flick > 20 && flick < 60, 'flick ' + flick.toFixed(0))
  assert.ok(plain < 9, 'plain ' + plain.toFixed(0))
})
test('front wheels never turn past 35 degrees, wheels never leave their arches, whatever you do', () => {
  const h = (x, z) => 0.25 * Math.sin(z * 0.3) * Math.sin(x * 0.21) + 0.0006 * x * x,
    c = start(20, world(h)),
    r = rng(3)
  let s = 1,
    b = 0
  for (let i = 0; i < 12000; i++) {
    if (i % 23 === 0) {
      s = r.pick([-1, 1, 0, -1, 1])
      b = r() < 0.2 ? 1 : 0
    }
    c.step(dt, { steer: s, throttle: b ? 0 : 1, brake: b, hand: r() < 0.3 })
    assert.ok(Math.abs(c.wheelA) < 0.6109)
    for (const k of Car.FIELDS) assert.ok(Number.isFinite(c[k]), k)
    if (Math.hypot(c.x, c.z) > 400) {
      c.place(0, h(0, 0), 0, r() * 6)
      c.vz = 20
    }
  }
})
