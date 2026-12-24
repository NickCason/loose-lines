// Blackout: a city in which every lamp hangs on a piece of road, a giant that is a function of the clock, and a road that nothing stands in.
import test from 'node:test'
import assert from 'node:assert/strict'
import map from '../src/maps/blackout.js'
import { buildMap, HCELL } from '../src/kit/world.js'
import { OWN } from '../src/ink/gel.js'
import { along, arms, surge } from '../src/maps/blackout/giant.js'
import { BLOCKS, blockAt, ribAt, RIBS, road } from '../src/maps/blackout/look.js'

const { data } = buildMap(map),
  L = road.length,
  on = (x, z) => road.nearest(x, z, -1, {})

test('every house hangs on road that the car has just left, so the light runs ahead of it', () => {
  for (let s = 0; s < L; s += 3) {
    const [, , x, z] = BLOCKS[blockAt(s) - 1].road,
      ahead = (s - on(x, z).s + L) % L
    assert.ok(ahead > 2 && ahead < 40, `at ${s} m the current comes from ${ahead.toFixed(0)} m back`)
  }
  assert.ok(ribAt(RIBS - 1) < OWN && BLOCKS.length < OWN, 'whatever has its own battery hangs on no road')
})

// an awning, or the tip of the great spoon, may lean in over the edge, but not by two metres
test('nothing is drawn in the space where cars drive, solid or not', () => {
  const C = 4,
    cells = new Map(),
    moving = new Set(data.movers.flatMap((m) => m.ids)),
    found = new Set()
  for (let i = 0; i < road.n; i++) {
    const r = road.w[i] / 2
    for (let a = Math.floor((road.x[i] - r) / C); a <= (road.x[i] + r) / C; a++)
      for (let b = Math.floor((road.z[i] - r) / C); b <= (road.z[i] + r) / C; b++) {
        const k = a * 4096 + b
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(i)
      }
  }
  const look = (x, y, z, name) => {
    for (const i of cells.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []) {
      const c = Math.cos(road.yaw[i]),
        s = Math.sin(road.yaw[i]),
        dx = x - road.x[i],
        dz = z - road.z[i],
        d = dx * c - dz * s,
        h = y - road.y[i] - Math.tan(road.bank[i]) * d
      if (Math.abs(dx * s + dz * c) < road.ds * 0.55 && Math.abs(d) < road.w[i] / 2 - 2 && h > 0.35 && h < 3)
        return found.add(`${name} at ${(i * road.ds).toFixed(0)} m`)
    }
  }
  for (const { pos, idx, id } of data.chunks)
    for (let k = 0; k < idx.length; k += 3) {
      const own = id[idx[k] * 2]
      if (moving.has(own)) continue
      const [A, B, D] = [idx[k], idx[k + 1], idx[k + 2]].map((i) => pos.subarray(i * 3, i * 3 + 3)),
        far = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]),
        n = Math.min(40, Math.ceil(Math.max(far(A, B), far(B, D), far(A, D)) / 1.2))
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n,
            v = j / n,
            w = 1 - u - v
          look(
            A[0] * w + B[0] * u + D[0] * v,
            A[1] * w + B[1] * u + D[1] * v,
            A[2] * w + B[2] * u + D[2] * v,
            data.names[data.nameId[own]] || 'scenery'
          )
        }
    }
  assert.deepEqual([...found], [])
})

test('the land lies under the road everywhere, also where one road goes over another', () => {
  const land = (x, z) => {
    const i = Math.floor((x - data.x0) / HCELL),
      j = Math.floor((z - data.z0) / HCELL),
      u = (x - data.x0) / HCELL - i,
      v = (z - data.z0) / HCELL - j,
      h = (a, b) => data.h[(j + b) * data.hw + i + a]
    return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v
  }
  for (let s = 0; s < L; s += 2) {
    const w = road.at(s, 0, {}).w
    for (let d = 0.6 - w / 2; d < w / 2 - 0.5; d += 1.5) {
      const p = road.at(s, d, {})
      assert.ok(land(p.x, p.z) < p.y + 0.03, `at ${s} m, ${d.toFixed(1)} m from the middle`)
    }
  }
})

test('whatever moves follows from the clock: asked again, in any order, it says the same', () => {
  const cues = Object.fromEntries(data.movers.filter((m) => m.cue).map((m) => [m.cue, { at: 131 }])),
    M = { cues, me: { x: 12, y: 0, z: 70 } },
    pose = (t) =>
      data.movers.flatMap((m) => {
        const o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }
        map.movers[m.key]?.(t, t - 133, m.p || 0, o, M)
        return Object.values(o)
      }),
    times = [134.1, 139.7, 151.2, 170.4, 183.3],
    first = times.map(pose)
  assert.ok(first.flat().every(Number.isFinite))
  for (const i of [3, 0, 4, 2, 1]) assert.deepEqual(pose(times[i]), first[i], 'not the same city at ' + times[i])
})

test('the arms that lie across the road can be jumped, and not driven round', () => {
  for (const [a, s, name] of [
    [0, 9, 'over the street'],
    [3, 37, 'over the highway']
  ]) {
    const P = arms(100 + s, s)[a],
      side = []
    for (let u = 0; u < 1; u += 0.004) {
      const [x, y, z] = along(P, u),
        q = on(x, z),
        high = y - q.y
      if (Math.abs(q.d) > q.w / 2 || Math.abs(high) > 9) continue
      if (Math.abs(q.d) < q.w / 2 - 3) assert.ok(high < 1.3, `${name}: ${high.toFixed(1)} m high at ${q.d.toFixed(1)} m from the middle`)
      side.push(q.d / q.w)
    }
    assert.ok(Math.min(...side) < -0.44 && Math.max(...side) > 0.44, name + ' it reaches from edge to edge')
  }
})

test('when the whole city comes on, it comes on kindly: never more than two flashes in a second', () => {
  const up = []
  for (let s = 0; s < 70; s += 1 / 120) if (surge(s) > 0.4 && surge(s - 1 / 120) <= 0.4) up.push(s)
  assert.ok(up.length > 2)
  for (let i = 2; i < up.length; i++) assert.ok(up[i] - up[i - 2] > 1, 'three in one second at ' + up[i].toFixed(1))
  assert.equal(surge(70), 0)
  assert.equal(surge(60), 1)
})
