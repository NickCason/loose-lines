// The flip-book: a scripted run (with two UNDOs and a rescue in it, at an uneven frame rate) is noted down and shown again. No browser needed; tools/flipcheck.mjs compares the pictures.
import test from 'node:test'
import assert from 'node:assert/strict'
import { drive, hooligan, open } from './headless.mjs'
import { Flip } from '../src/race/replay.js'
const LONG = !!process.env.LONG, // the whole of it takes a while: every camera, long stretches, many moments
  SECS = LONG ? 44 : 20,
  uneven = (k) => 38 + ((k * 7919) % 71)
/** Where hero.js puts the four wheels: metres up in their arches. */
const wheels = (c) =>
  [
    [1.36, 0.86, 'wFL'],
    [1.36, -0.86, 'wFR'],
    [-1.28, 0.87, 'wRL'],
    [-1.28, -0.87, 'wRR']
  ].map(([z, x, k]) =>
    Math.max(
      -0.08,
      Math.min(0.04, z * (Math.tan(c.pitch) - Math.tan(c.gp)) - x * (Math.tan(c.roll) - Math.tan(c.gr)) - c.heave + (c[k] || 0))
    )
  )
/** Drive, and write down the truth beside the tape: where every car really was after every step of the physics, and when everything really broke. */
async function run(id, mode = 'race') {
  const S = await open(id, { mode }),
    T = S.tape,
    truth = [],
    step = S._step.bind(S),
    emit = S.emit
  S._step = (i) => {
    step(i)
    if (T.on) truth.push([S.time, S.cars.map((c) => [c.x, c.y, c.z, c.yaw]), wheels(S.car)])
  }
  S.emit = (e, d) => {
    emit(e, d)
    if (e === 'undone') while (truth.length && truth[truth.length - 1][0] > S.time - 1e-6) truth.pop()
  }
  const bang = [3, 12.5]
  drive(S, SECS, hooligan(S, LONG ? { undo: [15, 31], back: [23] } : { undo: [7, 15], back: [11] }), {
    fps: uneven,
    each: () => {
      if (!(T.on && S.time - T.t0 > bang[0])) return
      bang.shift()
      // so that enough things are broken, wherever he drives
      const D = S.data.solids
      for (let i = 1, n = 0; i < S.data.objects && n < 9; i++)
        if (D[i * 16 + 11] & 1 && D[i * 16 + 7] < 12 && !S.solids.broken[i]) {
          S.solids.smash(i, S.time, [D[i * 16], D[i * 16 + 5], D[i * 16 + 1]], [6, 3, -2])
          n++
        }
    }
  })
  return { S, T, truth }
}
const state = (S) => ({
  tex: S.data.tex.slice(),
  broken: S.solids.broken.slice(),
  marks: S.marks.at.array.slice(),
  ends: S.marks.pos.array.slice(),
  puffs: S.puffs.a.map((a) => a.array.slice()),
  bursts: S.splint.a.map((a) => a.array.slice()),
  people: S.crowd.list.map((p) => [p.st, p.t, p.x, p.y, p.z, p.yaw, p.vx, p.vy, p.vz]),
  birds: (S.flocks.birds || []).map((b) => [b.at, b.away]),
  machines: S.movers.list.map((m) => m.at),
  time: S.time,
  cars: S.now.map((a) => [...a]),
  eye: S.cam.position.toArray()
})
/** Like deepEqual, but says where. */
const same = (a, b, why) => {
  const walk = (x, y, at) => {
    if (x && typeof x === 'object') {
      assert.equal(x.length, y.length, at)
      for (const k in x) walk(x[k], y[k], `${at}.${k}`)
    } else if (x !== y && !(x !== x && y !== y)) assert.fail(`${why}: ${at} is ${x}, not ${y}`)
  }
  walk(a, b, 'page')
}
const R = await run(LONG ? 'porto' : 'test')

test('every car is shown within two centimetres of where it was, at every step', () => {
  const { S, T, truth } = R,
    V = S.cars.map(() => ({}))
  assert.ok(truth.length > SECS * 110)
  let worst = 0,
    turn = 0
  const map = (T.map = new Map())
  for (let k = T.fine.first; k < T.fine.n; k++) map.set(T.fine.i[k % T.fine.cap], k % T.fine.cap)
  for (const [t, C] of truth) {
    const s = t - T.t0
    if (s > T.n / 30) continue
    T.view(s, V)
    C.forEach((c, i) => {
      worst = Math.max(worst, Math.hypot(V[i].x - c[0], V[i].y - c[1], V[i].z - c[2]))
      turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(V[i].yaw - c[3]), Math.cos(V[i].yaw - c[3]))))
    })
  }
  T.map = null
  assert.ok(worst < 0.02, `${(worst * 100).toFixed(1)} cm`)
  assert.ok(turn < 0.02, `${turn} radians`)
})
test('the wheels hang, and ride up over stones, as they did', () => {
  const { S, T, truth } = R,
    V = S.cars.map(() => ({})),
    all = []
  let notes = 0,
    moved = 0
  for (const [t, , w] of truth) {
    const s = t - T.t0
    if (s > T.n / 30) continue
    T.view(s, V)
    const v = wheels(V[0]),
      d = Math.max(...v.map((x, i) => Math.abs(x - w[i])))
    all.push(d)
    moved = Math.max(moved, Math.max(...w) - Math.min(...w))
    if (Math.abs(s * 30 - Math.round(s * 30)) < 1e-3 && !(T.raw(Math.round(s * 30), 7) & 2048)) {
      notes++
      assert.ok(d < 0.001, `${(d * 1000).toFixed(1)} mm at ${s}`)
    }
  }
  all.sort((a, b) => a - b)
  assert.ok(notes > SECS * 25 && moved > 0.05, 'they moved')
  assert.ok(all[Math.floor(all.length * 0.98)] < 0.03, `${all[Math.floor(all.length * 0.98)]}`) // between two notes a stone can come and go
})
test('everything breaks at exactly the instant it broke, and mends when the pages turn back', () => {
  const { S } = R,
    log = S.solids.log,
    end = state(S),
    F = (S.flip = new Flip(S)),
    tex = S.data.tex
  assert.ok(log.length > 8, 'something broke: ' + log.length)
  F.playing = false
  F.camera = 'chase'
  const down = (t) => new Set(log.filter((e) => e.t <= t).map((e) => e.i))
  for (const s of [F.to, 3, 29, 12, F.to, 0, 36, 20.5]) {
    F.t = s
    F.show(16 / 9)
    const want = down(S.tape.t0 + s)
    for (const e of log) {
      const up = want.has(e.i)
      assert.equal(!!S.solids.broken[e.i], up, `object ${e.i} at ${s}`)
      if (up && !e.a) assert.equal(tex[e.i * 24 + 8], end.tex[e.i * 24 + 8], 'the time of its hit')
    }
  }
  for (const e of log) {
    F.t = e.t - S.tape.t0 - 1e-4
    F.seek(F.t)
    const before = S.solids.broken[e.i]
    F.t = e.t - S.tape.t0 + 1e-4
    F.seek(F.t)
    if (e.t - S.tape.t0 > 0.01 && e.t - S.tape.t0 < F.to) {
      assert.equal(before, 0)
      assert.ok(S.solids.broken[e.i] > 0)
    }
  }
  F.close()
  S.flip = null
})
test('jumping to a moment and playing up to it leave the same page', () => {
  const { S } = R,
    F = (S.flip = new Flip(S))
  F.playing = false
  let seed = 5
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    page = () => {
      const o = state(S)
      delete o.cars
      o.count = [S.marks.geo.drawRange.count, F.wash.m, S.puffs.i, S.splint.i]
      o.view = S.v.map((v) => [v.x, v.y, v.z, v.yaw, v.pitch, v.roll, v.wheelA, v.rollA || 0, v.spin || 0])
      o.wheels = [S.hero.a, S.hero.b]
      return o
    }
  // empty slots hold old numbers nobody sees: only compare what is drawn
  const seen = (o) => {
    for (let i = 0; i < o.tex.length; i += 24) if (o.tex[i + 3] < 1.5) o.tex.fill(0, i + 16, i + 23)
    for (let i = 0; i < o.puffs[2].length; i += 4) if (o.puffs[2][i] < -9) for (const a of o.puffs) a.fill(0, i, i + 4)
    for (let i = 0; i < o.bursts[0].length; i += 4) if (o.bursts[0][i + 3] > 1e8) for (const a of o.bursts) a.fill(0, i, i + 4)
    for (let i = 0; i < o.marks.length; i += 16)
      if (o.marks[i + 3] > o.time + 1e-3 || i / 16 >= o.count[0] / 6)
        o.marks.fill(0, i, i + 16), o.ends.fill(0, (i / 16) * 12, (i / 16) * 12 + 12)
    return o
  }
  for (let k = 0; k < (LONG ? 20 : 5); k++) {
    const t = rnd() * F.to
    F.camera = F.cameras[k % F.cameras.length]
    F.t = rnd() * F.to
    F.show(1.6)
    F.t = t
    F.show(1.6)
    const a = seen(page())
    F.t = rnd() * F.to
    F.show(1.6)
    for (let s = Math.max(0, t - (LONG ? 1 + rnd() * 3 : 0.7)); s < t; s += 0.016) {
      F.t = s
      F.show(1.6)
    }
    F.t = t
    F.show(1.6)
    same(seen(page()), a, `second ${t.toFixed(2)}, ${F.camera}`)
  }
  F.close()
  S.flip = null
})
test('when the book shuts the race is exactly where it was, and goes on', () => {
  const { S, T } = R,
    a = state(S),
    F = (S.flip = new Flip(S))
  for (let i = 0; i < 90; i++) F.frame(0.05, 0.5)
  F.t = 2
  F.show(0.5)
  F.close()
  S.flip = null
  assert.deepEqual(state(S), a)
  const n = T.n
  drive(S, SECS + 3, hooligan(S))
  assert.ok(T.n >= n + 85)
})
test('the notes of a whole race fit in three megabytes, and an UNDO takes its notes back', () => {
  const { S, T } = R
  assert.ok(T.bytes < 3.1e6, `${(T.bytes / 1e6).toFixed(2)} MB`)
  const n = T.n,
    m = T.marks.n,
    t = S.time
  for (let i = 0; i < 200 && !S.undo(); i++) S.frame(1 / 60, S.bots[0].step(1 / 60), 1.6)
  while (S.phase === 'rewind') S.frame(1 / 60, {}, 1.6)
  assert.ok(T.n < n + 100 && S.time < t + 3.5)
  for (const [k, L] of [
    ['marks', T.marks],
    ['puffs', T.puffs],
    ['sounds', T.sounds]
  ])
    for (let i = L.first; i < L.n; i++)
      assert.ok(L.t[i % L.cap] <= S.time + 1e-3, `${k} ${i} of ${L.n}: ${L.t[i % L.cap]} at ${S.time}, ${S.phase}`)
  assert.ok(m)
})
test('whole things that are knocked over end where they ended', async () => {
  const { S } = await run('test', 'free'),
    T = S.tape
  let n = 0
  for (let i = 1; i < S.data.objects && n < 9; i++)
    if (S.data.solids[i * 16 + 11] & 4 && !S.solids.broken[i]) {
      S.solids.toss(i, S.time, 7 + n, 4, -3, 5, 2, -6)
      n++
    }
  drive(S, LONG ? 46 : 9, S.bots[0] ? (dt) => S.bots[0].step(dt) : () => ({}), { fps: uneven })
  const tex = S.data.tex.slice(),
    F = (S.flip = new Flip(S))
  assert.ok(
    S.solids.log.some((e) => e.b),
    'something was tossed'
  )
  for (const { i, b, t } of S.solids.log) {
    if (!b || t > T.t0 + F.to) continue
    const k = i * 24,
      at = (s) => {
        F.t = s - T.t0
        F.seek(F.t)
        return [20, 21, 22].map((j) => S.data.tex[k + j])
      }
    at(T.t0 + F.to)
    assert.equal(S.data.tex[k + 3], tex[k + 3])
    const mid = at(t + 0.3),
      late = at(Math.min(T.t0 + F.to, (b.end ?? 1e9) - 1e-4)),
      last = [20, 21, 22].map((j) => tex[k + j])
    assert.ok(Math.hypot(...mid) > 0.3, 'on its way')
    if (b.end && b.end < T.t0 + F.to)
      assert.ok(Math.hypot(late[0] - last[0], late[1] - last[1], late[2] - last[2]) < 0.02, `${i}: ${late} and ${last}`)
  }
  F.close()
  S.flip = null
  assert.deepEqual(S.data.tex, tex)
})
test('a drive longer than the tape keeps its last part, and that can be watched like any other', async () => {
  const S = await open('test', { mode: 'free' }),
    { Tape } = await import('../src/race/replay.js'),
    T = (S.tape = new Tape(S, 0.1)),
    truth = [],
    step = S._step.bind(S)
  S._step = (i) => {
    step(i)
    if (T.on) truth.push([S.time, S.car.x, S.car.z])
  }
  drive(S, 14, hooligan(S, { undo: [8] }), { fps: uneven })
  assert.equal(T.cap, 180)
  assert.ok(T.first > 180)
  const a = state(S),
    F = (S.flip = new Flip(S))
  assert.ok(F.from > 6 && Math.abs(F.to - F.from - 179 / 30) < 1e-6)
  F.playing = false
  for (const c of F.cameras)
    for (const t of [F.from, F.from + 1.6, F.to, F.from + 3.3]) {
      F.camera = c
      F.t = t
      F.show(1.5)
      const w = truth.filter((q) => q[0] <= T.t0 + F.t + 1e-6).pop()
      assert.ok(Math.hypot(S.v[0].x - w[1], S.v[0].z - w[2]) < 0.6, `${c} at ${t}`)
      for (const v of [...S.cam.position.toArray(), ...S.cam.quaternion.toArray(), S.cam.fov, S.hero.a, S.hero.b])
        assert.ok(Number.isFinite(v), c)
    }
  F.t = 0
  assert.equal(F.t, F.from)
  F.close()
  S.flip = null
  assert.deepEqual(state(S), a)
})
test('the book cannot be opened before there is something in it, and an UNDO half done is finished first', async () => {
  const S = await open('test', { mode: 'race' }),
    T = S.tape
  drive(S, 7, hooligan(S))
  assert.ok(S.undo())
  for (let i = 0; i < 20; i++) S.frame(1 / 60, {}, 1.6)
  assert.equal(S.phase, 'rewind')
  const F = (S.flip = new Flip(S))
  assert.equal(S.phase, 'race')
  assert.ok(F.to < 10 && Math.abs(F.to - (S.time - T.t0)) < 0.05, `${F.to}`)
  F.show(1.6)
  F.close()
  S.flip = null
  S.reset()
  assert.equal(T.n, -1)
  assert.equal(T.on, false)
})
test('everything the tape notes about a car is still something a car has', () => {
  const { S } = R
  for (const c of S.cars) {
    for (const k of [
      'x',
      'y',
      'z',
      'yaw',
      'pitch',
      'roll',
      'heave',
      'wheelA',
      'fwd',
      'rpm',
      'slide',
      'brakeLight',
      'gear',
      'vx',
      'vy',
      'vz',
      'beta',
      'spin',
      'gp',
      'gr',
      'gy',
      'ay',
      'steer',
      'throttle',
      'boosting'
    ])
      assert.ok(Number.isFinite(c[k]), k)
    assert.equal(typeof c.surf, 'string')
    assert.equal(typeof c.grounded, 'boolean')
    assert.equal(typeof c.hand, 'boolean')
    for (const k of ['wFL', 'wFR', 'wRL', 'wRR']) assert.ok(Number.isFinite(c[k]), k)
    assert.ok(c.Z.length === 4 && c.X.length === 4)
  }
})
test('what was heard is heard again: every kind of sound, the late ones and those on the clock too', async () => {
  let fall = 0
  const live = [],
    again = [],
    ear = (L, now) => ({
      update() {},
      rivals() {},
      shift() {},
      skid() {},
      land() {},
      gold() {},
      word() {},
      ui() {},
      setIntensity() {},
      setVolumes() {},
      hit: (kind, s, pan) => {
        assert.ok(Math.abs(pan) <= 1)
        if (S.flip || S.tape.on) L.push([now(), kind, s])
      }
    }),
    S = await open('test', { mode: 'race', audio: ear(live, () => S.time - S.tape.t0 + fall) }),
    m = S.movers.list[0]
  Object.assign(m.trigger, S.road.at(S.start + 60, 0, {})) // where the car comes by at once
  m.trigger.after = 0.7
  m.beat = { every: 0.9, at: 0.4, sound: 'taiko', r: 1e4 }
  m.trigger.any = true
  m.trigger.sound = 'meow'
  let wet = false
  const timer = globalThis.setTimeout
  globalThis.setTimeout = (f, ms) => {
    fall = (ms / 1000) * S.scale
    f()
    fall = 0
  }
  try {
    drive(S, 13, hooligan(S), {
      fps: uneven,
      each: () => {
        if (!wet && S.tape.on && S.time - S.tape.t0 > 8) {
          wet = true
          S.wetT = 1
        }
      }
    })
  } finally {
    globalThis.setTimeout = timer
  } // what comes down is heard when it lands; there is no waiting for that here
  assert.ok(live.some((x) => x[1] === 'meow') && live.filter((x) => x[1] === 'taiko').length > 12)
  const F = (S.flip = new Flip(S))
  S.audio = ear(again, () => F.t)
  F.camera = 'chase'
  F.t = 0
  F.playing = true
  while (F.playing) F.frame(1 / 60, 1.6)
  F.close()
  S.flip = null
  for (const kind of ['meow', 'taiko']) {
    const a = live.filter((x) => x[1] === kind && x[0] > 0.05 && x[0] < F.to - 0.05).map((x) => x[0]),
      b = again.filter((x) => x[1] === kind && x[0] < F.to - 0.03).map((x) => x[0])
    assert.ok(b.length <= a.length + 1 && b.length > 0, `${kind}: ${b.length} of ${a.length}`)
    for (const t of b)
      assert.ok(
        a.some((q) => Math.abs(q - t) < 0.04),
        `${kind} at ${t}`
      )
  }
  const kinds = (L) => [...new Set(L.map((x) => x[1]))].sort()
  for (const [t, k, s] of live)
    if (s > 0.2 && t > 0.05 && t < F.to - 0.05)
      assert.ok(
        again.some((x) => x[1] === k && Math.abs(x[0] - t) < 0.07),
        `${k} at ${t.toFixed(2)}, strength ${s}`
      )
  for (const k of kinds(again.filter((x) => x[2] > 0.12))) assert.ok(kinds(live).includes(k), k) // (the camera may stand nearer to something than the car did, and just hear it)
})
