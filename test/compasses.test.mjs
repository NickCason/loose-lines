// The last lap of The Works: the compasses walk. They must be in the same place every time the clock says the same, stand on their own two points, and let go of whatever they pick up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Road } from '../src/core/road.js'
import { buildMap } from '../src/kit/world.js'
import works from '../src/maps/works.js'
import { stance } from '../src/maps/works/compasses.js'
import { ASTRIDE, BOW, CUES, HOLES, LEG, PUT } from '../src/maps/works/walk.js'
import { Movers } from '../src/race/movers.js'

const { data } = buildMap(works),
  make = () => {
    const m = new Movers(data, { touch() {} }, { broken: new Uint8Array(data.objects), d: data, blast() {} }, works.movers)
    m.me = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 30 }
    return m
  },
  // when a good driver gets to each of the places
  times = {
    wake: 100,
    jab: 100.6,
    round: 102.9,
    rival: 104.5,
    stride: 111.2,
    onward: 114.4,
    circle: 116.2,
    fall: 116.2,
    measure: 122.8,
    hall: 133.3,
    last: 135.7,
    line: 140
  },
  set = (M, t) => {
    for (const k in times) M.cues[k].at = times[k] <= t ? times[k] : -1
  },
  look = (M, t) => {
    set(M, t)
    return M.list.map((m) => {
      const o = M._eval(m, t)
      return [o.x, o.y, o.z, o.yaw, o.pitch, o.roll]
    })
  }

test('every scene has its cue, and every cue its place on the road', () => {
  const M = make()
  assert.deepEqual(M.missing, [])
  for (const k in CUES) assert.ok(M.cues[k]?.trigger, k)
})

test('they walk on their own two legs from the first scene to the last', () => {
  const M = make()
  let last = null
  for (let t = 97; t < 144; t += 1 / 30) {
    assert.ok(look(M, t).flat().every(Number.isFinite), 'a broken number at ' + t.toFixed(2))
    const P = M.compasses.P,
      { h } = stance(P)
    for (const f of ['n', 'l']) {
      const long = Math.hypot(P[f + 'x'] - h[0], P[f + 'y'] - h[1], P[f + 'z'] - h[2])
      assert.ok(long < LEG + 4, `a leg is ${(long - LEG).toFixed(1)} m too short at ${t.toFixed(2)}`)
    }
    if (last) assert.ok(Math.hypot(h[0] - last[0], h[1] - last[1], h[2] - last[2]) < 11, 'they jump at ' + t.toFixed(2))
    last = h
  }
})

test('the same moment looks the same, however one gets there', () => {
  const A = make(),
    B = make()
  for (let t = 98; t < 142; t += 0.4) look(A, t)
  for (const t of [141.3, 131, 121.9, 118.4, 106, 101.2, 99]) assert.deepEqual(look(B, t), look(A, t), 'not the same at ' + t)
})

test('whatever waits for a cue is where it would be if it were asked every time, forwards, backwards and after UNDO', () => {
  const A = make(),
    B = make(),
    T = [A, B].map((M) => (M.tex = data.tex.slice()))
  B.busy = B.list
  B.waiting = []
  for (const t of [99, 100.2, 101, 105.3, 107, 116, 120.4, 123, 131, 137, 141.4, 143, 122, 104.9, 99.5]) {
    for (const M of [A, B]) {
      set(M, t)
      for (let i = 0; i < 3; i++) M.frame(t + i / 60, 0, 0, true)
    }
    let worst = 0
    for (let i = 0; i < T[0].length; i++) worst = Math.max(worst, Math.abs(T[0][i] - T[1][i]))
    assert.ok(worst < 0.03, `somebody was left ${worst.toFixed(2)} m behind at ${t}`)
  }
})

test('the softest pencil in reach is picked up, looked at, and put back the wrong way round', () => {
  const M = make(),
    trigger = M.cues.rival.trigger,
    car = (x, z) => ({
      x,
      y: 0,
      z,
      yaw: Math.PI,
      vx: 0,
      vy: 0,
      vz: -20,
      yr: 0,
      pv: 0,
      rv: 0,
      pitch: 0,
      roll: 0,
      speed: 20,
      grounded: true
    }),
    cars = [car(trigger.x, trigger.z), car(98, 84), car(96, 96), car(-60, 0)]
  M.finale = true
  let top = 0,
    t = 120
  for (; t < 124; t += 1 / 60) {
    M.step(t, cars)
    top = Math.max(top, cars[2].y)
  }
  assert.equal(M.cues.rival.toy.k, 2, 'the third is out of reach')
  assert.ok(top > 15, 'high enough to be looked at: ' + top.toFixed(1))
  assert.ok(
    Math.hypot(cars[2].x - PUT.x, cars[2].z - PUT.z) < 1 && cars[2].y < 0.5,
    `back on the road, not at ${cars[2].x.toFixed(1)} ${cars[2].y.toFixed(1)} ${cars[2].z.toFixed(1)}`
  )
  assert.ok(Math.abs(cars[2].yaw - PUT.yaw) % (2 * Math.PI) < 0.01, 'the wrong way round')
  assert.equal(cars[1].z, 84)
})

test('lightning sets off a cue, and UNDO takes it back', () => {
  const M = make()
  M.fire('struck', 130)
  M.fire('nobody has heard of this one', 130)
  assert.equal(M.cues.struck.at, 130)
  M.rewind(129)
  assert.equal(M.cues.struck.at, -1)
})

test('the needle is out of the road again before anybody can run into it', () => {
  const M = make()
  // as fast as anybody goes, from where the cue goes off to the hole
  for (const [k, there] of [
    ['jab', 63 / 47],
    ['hall', 58 / 47]
  ])
    for (let s = there; s < 2; s += 0.02) {
      look(M, times[k] + s)
      const P = M.compasses.P,
        [x, z] = HOLES[k === 'jab' ? 0 : 1]
      assert.ok(
        P.ny > 5 || Math.hypot(P.nx - x, P.nz - z) > 11,
        `${k}: the needle is still there ${s.toFixed(2)} s later, at ${P.ny.toFixed(1)} m`
      )
    }
})

test('at the finish they stand over the road, look at whoever comes, bow, and leave room to drive through', () => {
  const M = make(),
    pose = (s) => {
      look(M, times.line + s)
      return { P: { ...M.compasses.P }, S: stance(M.compasses.P) }
    },
    up = pose(BOW - 0.01),
    down = pose(BOW + 0.5)
  assert.ok(ASTRIDE[0][0] > 10 && ASTRIDE[1][0] < -10, 'a foot is in the way')
  for (const { S } of [up, down]) {
    assert.ok(Math.abs(S.h[0]) < 4, 'over the middle')
    assert.ok(S.h[2] > -40 && S.h[2] < -15, 'far enough beyond the line to be seen from it: ' + S.h[2].toFixed(0))
    assert.ok(S.z[2] < -0.9, 'with the face to the driver')
    assert.ok(S.h[1] - 4.7 > 5, 'no room under the head: ' + S.h[1].toFixed(1))
  }
  assert.ok(up.S.h[1] - down.S.h[1] > 3 && down.P.lid === 1 && !up.P.lid, 'that was no bow')
})

test('colour on a blueprint: they notice, and from then on the lead draws in yellow, until UNDO', () => {
  const M = make(),
    lines = M.list.filter((m) => m.p?.ink !== undefined && ['drawn', 'cut', 'under'].includes(m.key)),
    drawn = (t) => {
      set(M, t)
      const n = [0, 0]
      for (const m of lines) if (M._eval(m, t).y > -100) n[m.p.ink]++
      return n
    },
    notes = (t) => M.list.filter((m) => m.p?.cue === 'flood' && M._eval(m, t).y > -100).length
  assert.ok(lines.length > 20 && lines.length % 2 === 0)
  M.fire('flood', 60) // long before the last lap: that colour is dry
  assert.deepEqual(drawn(141.5), [lines.length / 2, 0])
  M.fire('flood', 130)
  assert.equal(notes(131), 1, 'one of them says something')
  assert.equal(notes(134), 0, 'and not for ever')
  M.cues.flood.at = times.line + 0.2
  assert.equal(M.list.filter((m) => m.p?.riding && M._eval(m, times.line + BOW).y > -100).length, 1, 'one at a time beside the head')
  M.cues.flood.at = 130
  assert.deepEqual(drawn(141.5), [0, lines.length / 2])
  M.fire('flood', 141)
  assert.deepEqual(drawn(141.5), [0, lines.length / 2], 'a second chain changes nothing')
  M.rewind(129)
  assert.equal(M.cues.flood.at, 60)
  assert.equal(drawn(141.5)[1], 0, 'UNDO takes the colour back')
})

test('the night shift runs, one picture of every pair at a time, and never on the road', () => {
  const M = make(),
    road = new Road(works.road),
    run = M.list.filter((m) => m.key === 'run')
  let most = 0
  for (let s = 0; s < 13; s += 0.05) {
    set(M, times.stride + s)
    const there = run.filter((m) => M._eval(m, times.stride + s).y > -100)
    assert.ok(there.length <= run.length / 2)
    most = Math.max(most, there.length)
    for (const m of there) {
      const q = road.nearest(m.pivot[0] + m.o.x, m.pivot[2] + m.o.z, -1, {})
      assert.ok(Math.abs(q.d) > q.w / 2 + 0.5, `on the road at s=${q.s.toFixed(0)}, ${q.d.toFixed(1)} m from the middle`)
    }
  }
  assert.equal(most, run.length / 2, 'all of them')
  assert.equal(run.filter((m) => M._eval(m, times.stride + 13).y > -100).length, 0, 'and then they are gone')
})

test('every pencil hears what is true of it, with one player and with two', () => {
  const said = { 1: 'TOO HARD', 2: 'TOO HARD', 3: 'BLUNT', 4: 'TOO SOFT', 5: 'TOO SOFT' }
  for (const people of [1, 2])
    for (const grade of [1, 3, 5]) {
      const M = make(),
        there = { x: 90, y: 0, z: 84, yaw: Math.PI, vx: 0, vy: 0, vz: -20, speed: 20, grounded: true }
      M.people = people
      M.finale = true
      const { x, z } = M.cues.rival.trigger,
        cars = [...Array(people + 5).keys()].map((i) =>
          i === grade + people - 1 ? { ...there } : i < people ? { ...there, x, z } : { ...there, x: -500 }
        )
      let t = 120
      for (; t < 121.8; t += 1 / 60) M.step(t, cars)
      assert.equal(M.cues.rival.toy.k, grade + people - 1)
      const words = M.list.filter((m) => m.key === 'verdict' && M._eval(m, t).y > -100).map((m) => m.p.for)
      assert.equal(words.length, 1)
      assert.ok(words[0].includes(grade), `${people} at the wheel: pencil ${grade} should hear ${said[grade]}`)
    }
})
