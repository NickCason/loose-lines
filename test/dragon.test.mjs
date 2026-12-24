// The ink dragon of Sumi Pass: its way through the air, the watch it flies by, and that it is in the same place whenever the clock says the same.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Road } from '../src/core/road.js'
import { buildMap } from '../src/kit/world.js'
import { loadMap } from '../src/maps/index.js'
import { FLAT } from '../src/maps/sumi/dragon.js'
import { CUES, frame, LONG, reach, timetable, watch } from '../src/maps/sumi/flight.js'
import { GIANT, pose, WHEN } from '../src/maps/sumi/giant.js'
import { NOISE } from '../src/maps/sumi/noise.js'

const map = await loadMap('sumi'),
  { data, move } = buildMap(map),
  own = data.movers.find((m) => m.key === 'dragon').p,
  W = own.way,
  tt = timetable(W.at),
  road = Road.from(data.road),
  land = (x, z) => data.h[Math.round((z - data.z0) / 2) * data.hw + Math.round((x - data.x0) / 2)],
  /** When each cue goes off for somebody who needs k times as long as the timetable. */
  lap = (k, from = 100) => CUES.map(([, , T]) => from + T * k),
  upTo = (ats, t) => ats.map((at) => (at >= 0 && at <= t ? at : -1)),
  /** Just enough of a race for the giant to be asked where it is. */
  stage = (ats, me = { x: 0, y: 6, z: 0 }) => {
    const v = () => ({
      set(...a) {
        this.v = a
      }
    })
    return {
      me,
      cues: Object.fromEntries([['breath', { at: 40 }], ...CUES.map(([name], i) => [name, { at: ats[i] }])]),
      list: [{ key: 'dragon', p: own }],
      page: {
        u: { uBeast: { value: Array.from({ length: 8 }, v) }, uGiant: { value: Array.from({ length: 8 }, v) }, uInked: { value: v() } }
      },
      ramps: { ground: { land, road }, decks: data.decks.map((d) => ({ ...d })) }
    }
  }

test('its way has no kinks, and does not lead through the mountain', () => {
  const p = (m, k) => W.P[m * 4 + k]
  for (let m = 3; m < Math.floor(W.at.seal) - 4; m++) {
    const a = frame(W, m - 1).z,
      b = frame(W, m + 1).z,
      bend = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / 2
    assert.ok(bend < 0.34, `it breaks its neck at ${m}: ${bend.toFixed(2)}`)
    // where it lies on something, comes up the bank of the gorge or goes down into it, it may touch
    const lies = m < W.at.asleep || (m > W.at.corner + 70 && m < W.at.chin)
    if (!lies) assert.ok(p(m, 1) - land(p(m, 0), p(m, 2)) > 2, `into the ground at ${m}: ${[0, 1, 2].map((k) => p(m, k).toFixed(0))}`)
  }
  for (const list of [W.P, W.U, own.mesh.a, own.mesh.b, own.mesh.c, own.mesh.d]) assert.ok(list.every(Number.isFinite))
  assert.ok(Math.max(...own.mesh.i) < own.mesh.a.length / 4)
})

test('its watch goes with the player: it waits for the slow, catches up with the fast, and never jumps', () => {
  for (const k of [0.85, 1, 1.3, 2.2]) {
    const ats = lap(k)
    let was = null
    for (let t = 100; t < 100 + 46 * k; t += 1 / 60) {
      const { T, born } = watch(t, upTo(ats, t), tt)
      assert.equal(born, 0, 'everybody has seen it wake')
      if (was !== null)
        assert.ok(T - was > -0.02 && T - was < 0.12, `at ${((t - 100) / k).toFixed(1)} it goes from ${was.toFixed(2)} to ${T.toFixed(2)}`)
      was = T
    }
    // two seconds after a cue it is where it should be, and it never gets far ahead of the next
    ats.forEach((at, i) => {
      const next = ats[i + 1] ?? 1e9
      if (next - at < 2.4) return
      const { T } = watch(at + 2.4, upTo(ats, at + 2.4), tt)
      assert.ok(Math.abs(T - Math.min(CUES[i][2] + 2.4, (CUES[i + 1]?.[2] ?? 1e3) + 1.2)) < 1.3)
      assert.ok(T < (CUES[i + 1]?.[2] ?? 1e3) + 1.21)
    })
  }
  assert.ok(
    watch(
      50,
      CUES.map(() => -1),
      tt
    ).T < 0,
    'before the last lap it sleeps'
  )
})

test('where nobody has seen it wake it is painted out of nothing, and a new lap begins with sleep', () => {
  const k = CUES.findIndex(([name]) => name === 'cherry'),
    ats = CUES.map((_, i) => (i === k ? 200 : -1)),
    { T, born } = watch(200.5, ats, tt)
  assert.ok(Math.abs(T - CUES[k][2] - 0.5) < 1e-6)
  assert.ok(born > reach(tt, CUES[k][2]) - 7 && born < reach(tt, T), 'it begins right there')
  // a second round of a free sketch: everything older than the last awakening is forgotten
  const again = lap(1)
  again[0] = 160
  assert.ok(watch(161, again, tt).T < 1.1)
})

test('the same moment is the same picture, however one got there', () => {
  const ats = lap(1.1),
    look = (t) => {
      const M = stage(upTo(ats, t))
      GIANT.dragon(t, -1, null, {}, M)
      return JSON.stringify(M.page.u.uBeast.value.map((v) => v.v))
    },
    one = stage(ats.map(() => -1)),
    walk = (t) => {
      CUES.forEach(([name], i) => (one.cues[name].at = upTo(ats, t)[i]))
      GIANT.dragon(t, -1, null, {}, one)
      return JSON.stringify(one.page.u.uBeast.value.map((v) => v.v))
    },
    times = [101, 109.5, 131, 126, 147.9, 104, 144]
  for (const t of times) assert.equal(walk(t), look(t), 'at ' + t)
})

test('beside the bamboo it keeps pace with you, and does not judder', () => {
  for (const T of [31.2, 31.8, 32.6, 33.2]) {
    const M = stage(upTo(lap(1), 100 + T))
    let was = null
    for (let s = 945; s < 1012; s += 0.1) {
      M.me = road.at(s, 1.5, {})
      if (M.dragon) M.dragon.t = NaN // the same moment, with the car somewhere else
      const now = pose(100 + T, M).s
      if (was !== null) assert.ok(now - was > -1e-6 && now - was < 0.2, `${T} s, car at ${s.toFixed(1)}: ten centimetres further it moves ${(now - was).toFixed(2)} m`)
      was = now
    }
  }
})

test('its back is a road as long as it lies there: a wheel can climb it, and before and after there is nothing', () => {
  const at = (T) => {
      const M = stage(upTo(lap(1), 100 + T))
      GIANT.dragon(100 + T, -1, null, {}, M)
      return M
    },
    q = {}
  assert.ok(own.planks.length > 6)
  for (const T of [0, 20, 38, 43.6]) for (const { i } of own.planks) assert.ok(at(T).ramps.decks[i].y0 < -100, 'nothing at ' + T)
  const M = at(40.6)
  let was = null
  for (const { i } of own.planks) {
    const d = M.ramps.decks[i]
    road.nearest(d.x, d.z, -1, q)
    const up = d.y0 - road.at(q.s, 0, {}).y
    assert.ok(up > -0.05 && up < 0.7, 'a step of ' + up.toFixed(2))
    if (was !== null) assert.ok(Math.abs(d.y0 - was) < 0.05, 'and none between two planks')
    was = d.y1
  }
  // what one sees lies where the wheels are, over the whole width that somebody drives on: nobody sinks into it, and it does not come up on one side
  const from = road.nearest(M.ramps.decks[own.planks[0].i].x, M.ramps.decks[own.planks[0].i].z, -1, {}).s,
    long = 6
  for (let m = W.at.plank - 12; m < W.at.plankend + 14; m++) {
    const F = frame(W, m)
    for (let e = -0.95; e < 1; e += 0.1) {
      road.nearest(F.o[0] + F.x[0] * e * FLAT[0], F.o[2] + F.x[2] * e * FLAT[0], -1, q)
      const k = (q.s - from) / long,
        plank = own.planks[Math.floor(k)]
      if (F.flat < 0.98 || !plank || Math.abs(q.d) > 5) continue
      const wheel = plank.y0 + (plank.y1 - plank.y0) * (k % 1),
        top = F.o[1] + F.x[1] * e * FLAT[0] + F.y[1] * FLAT[1] * (1 - Math.abs(e) ** (1 / 0.55)) ** 0.55
      if (Math.abs(e) < 0.8) assert.ok(Math.max(top, road.at(q.s, q.d, {}).y) - wheel > -0.5, `${q.s.toFixed(0)} m along and ${q.d.toFixed(1)} beside the middle a car floats: ${(top - wheel).toFixed(2)}`)
      assert.ok(top - wheel < 0.35, `${q.s.toFixed(0)} m along and ${q.d.toFixed(1)} beside the middle a car sinks in: ${(top - wheel).toFixed(2)}`)
    }
  }
  // and it really lies there: the middle of its back where the planks are
  const D = pose(140.6, M),
    F = frame(W, W.at.plank + 26)
  assert.ok(D.s > W.at.plankend && D.s - LONG < W.at.plank && F.flat > 0.98)
})

test('the worker can hand all of it over to the page', () => {
  assert.ok(
    move.every((b) => b instanceof ArrayBuffer),
    'only buffers can change hands'
  )
  const copy = structuredClone(data.movers).find((m) => m.key === 'dragon').p
  assert.deepEqual(copy.way.at, W.at)
  assert.equal(copy.mesh.i.length, own.mesh.i.length)
})

test('the last thing it does is the seal, just as the first car comes over the line', () => {
  const [, s, T] = CUES[CUES.length - 1],
    start = road.length + map.start - (s - 14)
  // at a hundred and forty kilometres an hour, give or take twenty
  for (const v of [33, 45]) assert.ok(Math.abs(start / v - (WHEN.stamp - T)) < 0.25)
  assert.ok(
    Object.values(NOISE)
      .flat()
      .every((word) => word.every(({ w: wide, s: strokes }) => wide > 0 && strokes.length))
  )
})

test('every noise that this sheet asks for has been made: an unknown one would be a wooden crash', () => {
  const made = new Set([...readFileSync(new URL('../src/audio/index.js', import.meta.url), 'utf8').matchAll(/^  (\w+): \[/gm)].map((m) => m[1])),
    asked = data.movers.flatMap(({ trigger: g, beat }) => [g?.sound, beat?.sound, ...(g?.then || []).map((e) => e.sound)]).filter(Boolean)
  assert.ok(asked.includes('inkrush') && asked.includes('croak') && asked.length > 40)
  for (const name of new Set(asked)) assert.ok(made.has(name), name)
})
