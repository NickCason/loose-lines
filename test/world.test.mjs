import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildMap } from '../src/kit/world.js'
import { Road } from '../src/core/road.js'
import { Ground } from '../src/car/ground.js'
import { Car } from '../src/car/physics.js'
import { Solids } from '../src/race/solids.js'
import { Bot } from '../src/race/bot.js'
import map from '../src/maps/test.js'
const make = () => {
    const { data } = buildMap(map),
      road = Road.from(data.road),
      ground = new Ground(data, road)
    return { data, road, ground, solids: new Solids(data, null, ground) }
  },
  dt = 1 / 120

test('road: a point put down beside the road is found again', () => {
  const { road } = make()
  for (let i = 0; i < 300; i++) {
    const s = (i * 37.7) % road.length,
      d = ((i * 13) % 11) - 5,
      p = road.at(s, d, {}),
      q = road.nearest(p.x, p.z)
    assert.ok(Math.abs(q.d - d) < 0.25)
    const e = Math.abs(q.s - s)
    assert.ok(Math.min(e, Math.abs(e - road.length)) < 0.4)
  }
})
test('car: reaches 100 km/h in about 2 s, stops, and stays finite', () => {
  const { ground, road } = make(),
    c = new Car(ground),
    p = road.at(5, 0, {})
  c.assist = 0.5
  c.place(p.x, p.y, p.z, p.yaw)
  for (let i = 0; i < 240; i++) c.step(dt, { steer: 0, throttle: 1, brake: 0 })
  assert.ok(c.speed * 3.6 > 85 && c.speed * 3.6 < 130, String(c.speed * 3.6))
  for (let i = 0; i < 360; i++) c.step(dt, { steer: 0, throttle: 0, brake: 1 })
  assert.ok(c.fwd < 1)
  for (const k of Car.FIELDS) assert.ok(Number.isFinite(c[k]), k)
})
test('car: a flick starts a slide that way, letting go ends it', () => {
  const { ground } = make()
  for (const dir of [1, -1]) {
    const c = new Car({
      ...ground,
      land: () => 0,
      at: (x, z, y, h, o) =>
        Object.assign(o, { y: 0, surf: 'asphalt', grip: 1, drag: 0, on: true, s: z, d: x, w: 400, i: 0, yaw: 0, k: 0, edge: 99, roadY: 0 })
    })
    c.place(0, 0, 0, 0)
    c.vz = 26
    for (let i = 0; i < 90; i++) c.step(dt, { steer: dir * 0.7, throttle: 1, brake: 0, hand: i > 8 && i < 70 })
    assert.equal(c.slide, 1)
    assert.ok(c.beta * dir > 0.3, 'nose points into the corner: ' + c.beta.toFixed(2))
    for (let i = 0; i < 260; i++) c.step(dt, { steer: 0, throttle: 1, brake: 0 })
    assert.equal(c.slide, 0)
    assert.ok(Math.abs(c.beta) < 0.05)
  }
})
test('smashing: a house comes down in slices, and UNDO puts back every piece', () => {
  const { data, solids, ground } = make(),
    before = data.tex.slice(),
    c = new Car(ground),
    S = data.solids
  let wall = 0
  for (let i = 1; i < data.objects; i++)
    if (S[i * 16 + 9] === 2 && S[i * 16 + 10] === 0) {
      wall = i
      break
    }
  const o = wall * 16,
    yaw = S[o + 4] + Math.PI
  c.place(S[o] - Math.sin(yaw) * 9, 0, S[o + 1] - Math.cos(yaw) * 9, yaw)
  c.y = S[o + 5]
  c.vx = Math.sin(yaw) * 26
  c.vz = Math.cos(yaw) * 26
  let t = 10
  for (let i = 0; i < 60; i++) {
    c.step(dt, { steer: 0, throttle: 1, brake: 0 })
    solids.car(c, t)
    t += dt
  }
  assert.equal(solids.broken[wall], 1)
  assert.ok(solids.count >= 1 && solids.log.length > 2, 'upper floors follow')
  assert.ok(c.speed > 9, 'and the car goes through: ' + c.speed.toFixed(1))
  assert.ok(solids.rewind(9.9) > 2)
  for (let i = 1; i < data.objects; i++)
    for (const k of [3, 8]) assert.equal(data.tex[i * 24 + k], before[i * 24 + k], 'state and time of ' + i)
  assert.equal(
    solids.broken.reduce((a, b) => a + b, 0),
    0
  )
})
test('tumbling: crates bounce, settle flat and go to sleep', () => {
  const { data, solids } = make()
  let n = 0
  for (let i = 1; i < data.objects && n < 12; i++)
    if (data.solids[i * 16 + 11] & 4) {
      solids.toss(i, 1, 9, 5, -4, 6, 3, -8)
      n++
    }
  assert.ok(n > 5)
  for (let i = 0; i < 1200; i++) solids.bodiesStep(1 / 60)
  for (const b of solids.bodies) {
    assert.ok(b.rest, 'asleep')
    assert.ok(Number.isFinite(b.x + b.y + b.z))
  }
})
test('a rival gets round the road', () => {
  const { road, ground, solids } = make(),
    c = new Car(ground),
    b = new Bot(c, road, { skill: 0.7, loose: 0.4 }),
    p = road.at(5, 0, {})
  c.place(p.x, p.y, p.z, p.yaw)
  let far = 0,
    last = c.s
  for (let i = 0; i < 120 * 40; i++) {
    c.step(dt, b.step(dt))
    solids.car(c, i * dt, 1)
    let ds = c.s - last
    if (ds < -road.length / 2) ds += road.length
    if (ds > road.length / 2) ds -= road.length
    far += ds
    last = c.s
  }
  assert.ok(far > road.length * 1.2, `${far.toFixed(0)} m in 40 s`)
})

test('a shortcut counts toward the lap, both ways, so driving to and fro gains nothing', () => {
  const L = 1200,
    step = (c, s) => {
      let ds = s - c.ls
      if (ds > L / 2) ds -= L
      if (ds < -L / 2) ds += L
      if (Math.abs(ds) < L * 0.3) c.prog += ds
      c.ls = s
    },
    c = { ls: 570, prog: 570 }
  step(c, 659)
  assert.equal(c.prog, 659, 'the 89 m cut off the hairpin are yours')
  step(c, 570)
  step(c, 659)
  assert.equal(c.prog, 659, 'back and forth is free, not profitable')
  step(c, 1190)
  assert.equal(c.prog, 659, 'half a lap at once is a mistake, not a shortcut')
  const src = readFileSync(new URL('../src/race/session.js', import.meta.url), 'utf8')
  assert.match(src, /Math\.abs\(ds\) < this\.L \* 0\.3\) c\.prog \+= ds/, 'and the session still uses this rule')
})

test('a stack comes down when its bottom is knocked away', () => {
  const stack = {
      ...map,
      id: 'stack',
      build(w) {
        w.stand(-20, 60, 0, (g) => {
          let below = 0
          for (let k = 0; k < 4; k++)
            below = g.object({ kind: k === 3 ? 'glass' : 'wood', toss: k < 3, on: below, name: 'barrel' }, () =>
              g.box(0, k * 0.8, 0, 0.7, 0.78, 0.7, 0xc8a070)
            )
        })
      }
    },
    { data } = buildMap(stack),
    road = Road.from(data.road),
    ground = new Ground(data, road),
    solids = new Solids(data, null, ground),
    ids = [...Array(data.objects).keys()].filter((i) => i && data.names[data.nameId[i]] === 'barrel')
  assert.equal(ids.length, 4)
  solids.toss(ids[0], 5, 9, 3, 2, 1, 2, 3)
  assert.deepEqual(
    ids.map((i) => solids.broken[i]),
    [2, 2, 2, 1],
    'three tumble, the glass on top breaks'
  )
  for (let i = 0; i < 900; i++) solids.bodiesStep(1 / 60)
  for (const b of solids.bodies) assert.ok(b.y - ground.land(b.x, b.z) < 0.7, 'nothing is left in the air')
  assert.ok(solids.rewind(4) === 4)
  assert.ok(
    ids.every((i) => !solids.broken[i]),
    'and UNDO stacks them again'
  )
})

test('round bars show their outside, ends included', async () => {
  const { Sketch } = await import('../src/kit/sketch.js'),
    got = [],
    sink = { chunkAt: () => 0, farChunk: 0, piece: (ch, o, pts, tri, n, c, t, mid) => got.push([pts, tri, n, mid]) },
    g = new Sketch({ sink, rnd: () => 0.5 })
  g.tube(
    [
      [0, 0, 0],
      [0, 4, 0]
    ],
    0.5,
    0x808080,
    { seg: 8, lines: 0 }
  )
  assert.equal(got.length, 8 + 2)
  for (const [P, T, N, m] of got) {
    const [a, b, c] = [P[T[0]], P[T[1]], P[T[2]]],
      u = b.map((v, i) => v - a[i]),
      v = c.map((w, i) => w - a[i]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      out = P.length === 4 ? [m[0], 0, m[2]] : [0, m[1] - 2, 0]
    assert.ok(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0, 'the drawn side faces away from the bar: ' + JSON.stringify([n, out]))
    const q = Array.isArray(N[0]) ? N[0] : N
    assert.ok(q[0] * out[0] + q[1] * out[1] + q[2] * out[2] > 0, 'and so does its light')
  }
})

test('a moving thing can be heard late, and by the clock', async () => {
  const { Movers } = await import('../src/race/movers.js'),
    data = {
      tex: new Float32Array(24 * 4),
      movers: [
        { ids: [1], key: 'a', pivot: [0, 0, 0], trigger: { x: 0, z: 0, r: 5, sound: 'splash', after: 0.5 } },
        { ids: [2], key: 'a', pivot: [0, 0, 0], beat: { every: 2, at: 0.25, sound: 'blot', r: 50 } }
      ]
    }
  const m = new Movers(data, { touch() {} }, { broken: [] }, { a: () => {} }),
    car = { x: 1, y: 0, z: 1, speed: 9 },
    heard = []
  for (let i = 0; i <= 600; i++) {
    const t = 1 + i / 120
    m.step(t, [car])
    for (const e of m.events) if (e.sound) heard.push([e.sound, +t.toFixed(2)])
    m.events.length = 0
  }
  assert.deepEqual(heard, [
    ['splash', 1.5],
    ['blot', 2.25],
    ['blot', 4.25]
  ])
})

test('a sheet is the same drawing every time it is opened, and has no broken numbers in it', async () => {
  const arrays = (o) => (ArrayBuffer.isView(o) ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(arrays) : [])
  const hash = (data) => {
    let h = 2166136261
    for (const a of arrays(data)) {
      const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
      for (let i = 0; i < u.length; i += 7) h = Math.imul(h ^ u[i], 16777619)
    }
    return h >>> 0
  }
  for (const id of ['porto', 'sumi', 'works', 'fridge']) {
    const sheet = (await import(`../src/maps/${id}.js`)).default,
      { data } = buildMap(sheet)
    for (const a of arrays(data))
      if (a instanceof Float32Array)
        assert.ok(
          a.every((v) => Math.abs(v) <= 1e6),
          id
        )
    assert.equal(hash(buildMap(sheet).data), hash(data), id)
  }
})

test('a trigger waits for its lap, and can blow things up and put up a ramp', async () => {
  const { Movers } = await import('../src/race/movers.js'),
    done = [],
    solids = { broken: [], blast: (t, b) => done.push(['blast', +t.toFixed(2), b.r]) },
    trigger = {
      x: 0,
      z: 0,
      r: 5,
      lap: 'last',
      blast: { x: 0, z: 0, r: 6, after: 0.5 },
      ramp: { x: 3, z: 0, yaw: 0, len: 8, w: 6, rise: 2 }
    },
    m = new Movers({ tex: new Float32Array(24 * 4), movers: [{ ids: [1], key: 'a', pivot: [0, 0, 0], trigger }] }, { touch() {} }, solids, {
      a: () => {}
    }),
    car = { x: 1, y: 0, z: 1, speed: 9 }
  m.ramps = { add: (r) => done.push(['ramp', +r.t0.toFixed(2), r.len]) }
  for (let i = 0; i <= 480; i++) {
    m.finale = i > 120
    m.step(1 + i / 120, [car])
  }
  assert.deepEqual(done, [
    ['ramp', 2.02, 8],
    ['blast', 2.52, 6]
  ])
})
test('a blast breaks what is weaker than it, near it, and UNDO puts it back', () => {
  const { data, solids } = make(),
    S = data.solids
  let i = 1
  while (!(S[i * 16 + 11] & 1) || S[i * 16 + 7] > 6 || S[i * 16 + 10]) i++
  solids.blast(10, { x: S[i * 16], z: S[i * 16 + 1], r: 9, power: 6 })
  assert.ok(solids.broken[i])
  for (let j = 1; j < data.objects; j++) if (solids.broken[j] && !S[j * 16 + 10]) assert.ok(S[j * 16 + 7] <= 6, 'nothing stronger')
  solids.rewind(9.9)
  assert.equal(solids.broken[i], 0)
})
