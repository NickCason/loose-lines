// The last lap: named cues, roofs to drive on, and the cat of Porto Storto, who must be in the same place every time the clock says the same.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Car } from '../src/car/physics.js'
import { Movers } from '../src/race/movers.js'
import { Ramps } from '../src/race/ramps.js'
import { buildMap } from '../src/kit/world.js'
import porto from '../src/maps/porto.js'
import { bones, facing, pack, PIECE, STAND } from '../src/maps/porto/cat.js'

const flat = (decks) => {
    const g = {
      d: { decks },
      at(x, z, y, hint, out) {
        Object.assign(out, {
          y: 0,
          flat: 0,
          ramp: false,
          deck: null,
          grip: 1,
          drag: 0,
          surf: 'asphalt',
          kind: 0,
          i: 0,
          on: true,
          s: z,
          d: x,
          w: 20,
          yaw: 0,
          k: 0,
          edge: -9,
          roadY: 0
        })
        g.ramps?.raise(x, z, y, out)
        return out
      },
      bump(x, z, o) {
        o.bump = 0
      },
      land: () => 0
    }
    return g
  },
  drive = (g, ramps, secs, start) => {
    const c = new Car(g)
    c.place(...start)
    c.vz = 14
    let top = 0
    for (let i = 0; i < secs * 120; i++) {
      ramps.step(i / 120, [c])
      c.step(1 / 120, { steer: 0, throttle: 0.4, brake: 0, hand: false })
      top = Math.max(top, c.y)
    }
    return [c, top]
  }

test('a roof carries a car, an awning throws it up, and neither is there any more when the house has fallen', () => {
  const roof = { x: 0, z: -5, yaw: 0, len: 60, w: 6, y0: 5, y1: 6, on: [3], bounce: 0 }
  let g = flat([roof]),
    r = new Ramps(g)
  r.broken = []
  let [c] = drive(g, r, 1.5, [0, 5.1, 0, 0])
  assert.ok(c.y > 5 && c.y < 6.2 && c.grounded, 'on the roof: ' + c.y)
  r.broken = { 3: 1 }
  ;[c] = drive(g, r, 1.5, [0, 5.1, 0, 0])
  assert.ok(c.y < 0.2, 'through it: ' + c.y)
  g = flat([{ ...roof, y0: 2, y1: 2, len: 14, on: [], bounce: 18 }])
  r = new Ramps(g)
  const [, top] = drive(g, r, 1.5, [0, 3, 0, 0])
  assert.ok(top > 4.5 && top < 8, 'thrown up: ' + top)
  // and whoever drives underneath never notices
  const [under] = drive(flat([roof]), r, 1, [0, 0, 0, 0])
  assert.ok(under.y < 0.2)
})

const bare = (movers, own = {}) => {
  const m = new Movers({ tex: new Float32Array(24 * 8), movers }, { touch() {} }, { broken: [], blast() {} }, own)
  m.finale = m.bell = true
  return m
}
const cue = (name, trigger) => ({ ids: [], cue: name, key: '_cue', pivot: [0, 0, 0], trigger })

test('a cue is known by its name, does things on time, can go off anew, and UNDO forgets it', () => {
  const m = bare([
      cue('first', {
        x: 0,
        z: 0,
        r: 5,
        lap: 'last',
        keep: true,
        again: 2,
        then: [
          { after: 0.3, sound: 'slap' },
          { after: 0.6, stomp: 1, x: 3, y: 0, z: 0 }
        ]
      }),
      cue('second', { x: 0, z: 0, r: 5, unless: 'first' })
    ]),
    car = { x: 1, y: 0, z: 0, vx: 0, vy: 0, vz: 9, speed: 9, grounded: true },
    heard = []
  let t = 1
  for (; t < 1.99; t += 1 / 60) {
    m.step(t, [car])
    for (const e of m.events) if (e.sound) heard.push([e.sound, +(t - m.cues.first.at).toFixed(1)])
    m.events.length = 0
  }
  assert.deepEqual(heard, [
    ['slap', 0.3],
    ['stomp', 0.6]
  ])
  assert.ok(car.vy > 5, 'whoever is near hops')
  assert.equal(m.cues.second.at, -1)
  const at = m.cues.first.at
  for (; t < 3.5; t += 1 / 60) m.step(t, [car])
  assert.ok(m.cues.first.at > at + 1.9, 'again, without ever having been off')
  m.rewind(2)
  assert.equal(m.cues.first.at, at)
  m.rewind(0.5)
  assert.equal(m.cues.first.at, -1)
})

test('a giant plays with the softest pencil in reach, and lets it go on the road', () => {
  const path = [
      [1.2, 0, 0, 0, 0, 0],
      [1.8, 4, 0, 0, 0, 2],
      [2.2, 4, 0, 10, 0, 0]
    ],
    m = bare([cue('play', { x: 0, z: 0, r: 5, toy: { after: 1, near: 20, path } })]),
    cars = [0, 6, 12, 90].map((x) => ({ x, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, yr: 0, speed: 9 }))
  let high = 0
  for (let t = 1; t < 3.5; t += 1 / 60) {
    m.step(t, cars)
    high = Math.max(high, cars[2].y)
  }
  assert.ok(high > 1.5, 'it flew')
  assert.ok(Math.abs(cars[2].x - 4) < 0.1 && Math.abs(cars[2].z - 10) < 1 && Math.abs(cars[2].vz - 25) < 0.1, 'and drives on')
  assert.equal(cars[1].x, 6)
  assert.equal(cars[0].x, 0)
})

test('its eyes are flat: each is drawn only for somebody it looks at', () => {
  const eyes = (x, z) => {
    const B = bones(pack(STAND), 0)
    facing(B, { x, y: 12, z })
    return ['openL', 'openR', 'slitL', 'slitR'].map((k) => !!B[PIECE[k]])
  }
  assert.deepEqual(eyes(0, 50), [true, true, true, true], 'from the front')
  assert.deepEqual(eyes(0, -50), [false, false, false, false], 'from behind')
  assert.deepEqual(eyes(50, 12), [true, false, true, false], 'from its left')
  assert.deepEqual(eyes(-50, 12), [false, true, false, true], 'from its right')
})

test('the cat of Porto Storto: whole from the first scene to the last, and the same at the same moment however it got there', () => {
  const { data } = buildMap(porto),
    solids = { broken: new Uint8Array(data.objects), d: data, blast() {} },
    make = () => {
      const m = new Movers(data, { touch() {} }, solids, porto.movers)
      m.me = { x: 0, y: 0, z: 0 }
      return m
    },
    A = make(),
    B = make(),
    times = {
      sveglia: 100,
      tetti: 106,
      piazza: 110,
      campana: 110,
      agguato: 114.6,
      zampa: 119,
      porta: 122.5,
      corsa: 126,
      salto: 129,
      mare: 131,
      arrivo: 133.6
    },
    parts = A.list.filter((m) => m.key === 'cat').length,
    look = (M, t) => {
      for (const k in times) M.cues[k].at = times[k] <= t ? times[k] : -1
      return M.list
        .filter((m) => /cat|point|top|lying|slide|print/.test(m.key))
        .flatMap((m) => {
          const o = M._eval(m, t)
          return [o.x, o.y, o.z, o.yaw, o.pitch, o.roll]
        })
    }
  assert.deepEqual(A.missing, [])
  assert.ok(parts > 35)
  let last = null
  for (let t = 98; t < 142; t += 1 / 30) {
    const a = look(A, t)
    assert.ok(a.every(Number.isFinite), 'a broken number at ' + t.toFixed(2))
    const belly = [A.cat.P[0], A.cat.P[1], A.cat.P[2]]
    if (last) assert.ok(Math.hypot(...belly.map((v, i) => v - last[i])) < 8, 'it jumped from one place to another at ' + t.toFixed(2))
    last = belly
  }
  // B looks at a few moments only, and backwards
  for (const t of [140, 131.7, 123.4, 112.2, 104.4, 99]) assert.deepEqual(look(B, t), look(A, t), 'not the same cat at ' + t)
})
