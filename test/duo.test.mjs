// Two people, one drawing: whose lap, whose crates, whose corner of the page, and an UNDO that takes both back.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blind, desk, REST, to } from './headless.mjs'
import { buildMap } from '../src/kit/world.js'
import { MODS } from '../src/maps/list.js'
import { crayons, partner } from '../src/race/crayons.js'
import { Duo } from '../src/race/duo.js'
import { Hands } from '../src/race/hands.js'
import { Shares } from '../src/race/shares.js'
import { PAINTS } from '../src/car/fleet.js'
import { Flip } from '../src/race/replay.js'

globalThis.localStorage = { getItem: () => null, setItem() {} }
/** A ring road round an empty field: a lap takes ten seconds. Beside it stand two stacks of crates, and some gulls. */
MODS.pair = async () => ({
  default: {
    id: 'pair',
    name: 'Pair',
    seed: 3,
    start: 0,
    bounds: [-128, -128, 128, 128],
    road: Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 45, Math.sin((i * Math.PI) / 4) * 45, 0, 12, 0, 'asphalt']),
    build(w) {
      for (const s of [90, 180])
        w.beside(s, 1, 12, (g) => {
          let below = 0
          for (let k = 0; k < 3; k++)
            below = g.object({ kind: k < 2 ? 'wood' : 'glass', toss: k < 2, on: below, name: 'crate' }, () =>
              g.box(0, k * 0.7, 0, 0.7, 0.68, 0.7, 0xc8a070)
            )
        })
      w.flock({ kind: 'gull', x: 56, z: 12, r: 2, n: 5 })
    }
  }
})
const map = (await MODS.pair()).default,
  /** told: [who (0, 1 or null for both), what, how] */
  open = async (opt = {}) => {
    const told = [],
      S = new Duo(blind(), map, buildMap(map).data, {
        quality: 1,
        two: true,
        emit: (e, d, s) => told.push([s ? s.me : null, e, d]),
        ...opt
      })
    for (const h of S.heroes) h._stand()
    S.skip = true
    S.size(1280, 720, 1280, 720)
    return { S, told }
  },
  /** Time goes by. a, b: what the two want, or functions that say so (nothing: nobody is there, and a bot draws). */
  on = (S, secs, a = null, b = null, stop = null) => {
    const until = S.time + secs,
      say = (w) => (typeof w === 'function' ? w() : w)
    let n = 0
    while (n++ < 40000 && !stop?.() && (S.phase === 'intro' || S.phase === 'grid' || S.phase === 'rewind' || S.time < until)) {
      S.frame(1 / 60, { two: [say(a), say(b)] }, 16 / 9)
      S.draw(1 / 60)
    }
  },
  go = async (opt) => {
    const o = await open(opt)
    on(o.S, 0, REST, REST, () => o.S.phase === 'race')
    o.told.length = 0
    return o
  },
  put = (S, k, x, z, yaw, v) => {
    const c = S.cars[k]
    c.place(x, 0, z, yaw)
    c.vx = Math.sin(yaw) * v
    c.vz = Math.cos(yaw) * v
  },
  bring = (S, k, metres, v, d = 0) => {
    const p = S.road.at(S.start + metres, d, {}),
      c = S.cars[k]
    put(S, k, p.x, p.z, p.yaw, v)
    c.prog = metres
    c.ls = c.s
  },
  /** Round and round, sliding. */
  spin = { ...REST, throttle: 1, steer: 1, hand: true },
  names = (told, who) => told.filter((t) => t[0] === who).map((t) => t[1])

// ---- each of them is alone in the world, as far as the rules go
test('they wait side by side, each behind their own car, and each drives only their own', async () => {
  const { S } = await go({ mode: 'drift' }),
    [a, b] = S.cars
  assert.ok(Math.abs(a.s - b.s) < 1 && Math.abs(a.d - b.d) > 4, 'next to each other')
  assert.ok(a.d > b.d, 'and the one with the left half of the screen on the left')
  on(S, 1.5, { ...REST, throttle: 1 }, REST)
  assert.ok(a.speed > 12 && b.speed < 1)
  for (const s of S.seats) assert.ok(Math.hypot(s.cam.position.x - s.car.x, s.cam.position.z - s.car.z) < 9, 'a camera behind each')
  S.dispose()
})
test('each has laps, points and a best lap of their own', async () => {
  const { S, told } = await go({ mode: 'drift' })
  bring(S, 0, S.L - 5, 15)
  on(S, 1, () => S.bots[0].step(1 / 60), REST)
  assert.deepEqual(
    S.seats.map((s) => s.lap),
    [2, 1]
  )
  assert.deepEqual(
    S.seats.map((s) => s.times.length),
    [1, 0]
  )
  assert.ok(names(told, 0).includes('lap') && !names(told, 1).includes('lap'))
  assert.equal(S.lap, 2, 'the sheet goes by the one in front')
  bring(S, 1, S.L - 5, 15)
  on(S, 1, REST, () => S.bots[1].step(1 / 60))
  assert.deepEqual(
    S.seats.map((s) => s.lap),
    [2, 2]
  )
  S.dispose()
})
test('what one of them knocks over is theirs, and only theirs', async () => {
  for (const k of [0, 1]) {
    const { S, told } = await go({ mode: 'drift' }),
      i = [...Array(S.data.objects).keys()].find((n) => S.solids.name(n) === 'crate'),
      [x, z] = S.data.solids.subarray(i * 16),
      q = 1 - 7 / Math.hypot(x, z)
    put(S, k, x * q, z * q, Math.atan2(x, z), 16)
    on(S, 0.5, REST, REST)
    assert.deepEqual(
      S.seats.map((s) => s.score.stats.smashed),
      k ? [0, 3] : [3, 0]
    )
    assert.ok(told.some(([who, e, d]) => who === k && e === 'pop' && d.text === 'CRATE'))
    assert.ok(!told.some(([who, e]) => who === 1 - k && e === 'pop'))
    S.dispose()
  }
})
test('when they run into each other, both feel it', async () => {
  const { S, told } = await go({ mode: 'race' })
  bring(S, 0, 20, 24, -1)
  bring(S, 1, 25, 2, -1)
  on(S, 0.4, REST, REST)
  for (const k of [0, 1])
    assert.ok(
      told.some(([who, e, d]) => who === k && e === 'pop' && d.text === 'TRADED PAINT'),
      'person ' + k
    )
  S.dispose()
})

// ---- whose page
test('a place belongs to whoever coloured it last, and going back in time gives it back', () => {
  const road = { n: 3, x: [20, 30, 40], z: [30, 30, 30], w: [12, 12, 12] },
    P = new Shares({ x0: 0, z0: 0, nx: 1, nz: 1 }, road)
  assert.ok(P.all > 10)
  P.take(0, 20, 30, 40, 1)
  assert.deepEqual([P.share(0), P.share(1)], [1, 0], 'never more than there is')
  P.take(1, 20, 30, 7, 2)
  const b = P.share(1)
  assert.ok(b > 0.1 && b < 0.7 && Math.abs(P.share(0) + b - 1) < 1e-9)
  P.take(0, 40, 30, 7, 3)
  P.rewind(2.5)
  assert.equal(P.share(1), b)
  P.rewind(1.5)
  assert.deepEqual([P.share(0), P.share(1)], [1, 0])
  P.reset()
  assert.deepEqual([P.share(0), P.share(1), P.log.length], [0, 0, 0])
})
test('sliding lays down your crayon; driving does not', async () => {
  const { S } = await go({ mode: 'free' })
  bring(S, 0, 60, 18)
  bring(S, 1, 10, 18)
  on(S, 2.5, spin, () => to(S.seats[1], S.road.at(S.cars[1].s + 14, 0, {}).x, S.road.at(S.cars[1].s + 14, 0, {}).z, 14))
  assert.ok(S.shares.share(0) > 0.01 && S.shares.share(1) === 0, `${S.shares.share(0)} and ${S.shares.share(1)}`)
  assert.ok(S.scribble.n > 3)
  assert.ok(S.painted > 0, 'and the watercolour of the sheet comes as it always does')
  assert.ok(S.scribble.pos.array.every(Number.isFinite))
  S.dispose()
})
test('two crayons that anybody can tell apart, on every paper', () => {
  // how it looks to somebody who cannot tell red from green, more or less: blue against yellow, and light against dark
  const look = (c) => {
      const y = 0.4 * ((c >> 16) & 255) + 0.6 * ((c >> 8) & 255)
      return [y, (c & 255) - y]
    },
    far = (a, b) => look(a).reduce((s, v, i) => s + Math.abs(v - look(b)[i]), 0)
  for (const paper of [0xf6efdf, 0xf5f0e4, 0xe8d9b8, 0x1c4687, 0x101018, 0xbfe3da])
    for (const p of PAINTS) {
      const [a, b] = crayons([p, partner(p)], { paper }),
        what = `${p.id} and ${partner(p).id} on ${paper.toString(16)}: ${a.toString(16)} ${b.toString(16)}`
      assert.ok(far(a, b) > 90, what)
      assert.ok(far(a, paper) > 70 && far(b, paper) > 70, what)
    }
})

// ---- UNDO
test('UNDO takes both: one alone only asks', async () => {
  const { S, told } = await go({ mode: 'free' }),
    ask = { ...REST, undo: true },
    was = [], // where both were, and what was on the page, at every moment
    spy = (w) => () => {
      was.push({ t: S.time, at: S.cars.map((c) => [c.x, c.z]), n: S.scribble.n, share: S.shares.share(0) })
      return w
    }
  bring(S, 0, 60, 18)
  on(S, 5, spy(spin), { ...REST, throttle: 1, steer: 0.2 })
  told.length = 0
  on(S, 1, spy(ask), REST)
  assert.equal(S.phase, 'race', 'he may hold it as long as he likes')
  assert.deepEqual(
    told.filter((t) => t[1] === 'ask').map((t) => [t[0], t[2].on]),
    [[1, true]],
    'the other one is asked'
  )
  const now = S.time
  on(S, 0.6, ask, ask, () => S.phase === 'rewind')
  assert.equal(S.phase, 'rewind')
  assert.deepEqual(
    told.filter((t) => t[1] === 'ask').map((t) => t[2].on),
    [true, false]
  )
  on(S, 0.01, ask, ask, () => S.phase === 'race')
  assert.ok(S.time < now - 2.9 && S.time > now - 9, `from ${now} to ${S.time}`)
  const then = was.findLast((w) => w.t <= S.time)
  S.cars.forEach((c, k) => {
    const d = Math.hypot(c.x - then.at[k][0], c.z - then.at[k][1])
    assert.ok(d < 5, `car ${k} is ${d.toFixed(1)} m from where it was`)
  })
  assert.ok(
    was.at(-1).n > then.n && S.scribble.n === then.n,
    `the crayon is rubbed out as well: ${was.at(-1).n}, then ${then.n}, now ${S.scribble.n}`
  )
  assert.ok(Math.abs(S.shares.share(0) - then.share) < 1e-9 && was.at(-1).share > then.share)
  told.length = 0
  on(S, 2, ask, ask)
  assert.equal(S.undos, 3, 'a free sketch has as many as you like')
  assert.ok(!told.some((t) => t[1] === 'undo'), 'but whoever goes on holding it does not go back again and again')
  on(S, 1.2, REST, REST)
  on(S, 1, ask, ask, () => S.phase === 'rewind')
  assert.equal(S.phase, 'rewind', 'let go, and it can be had again')
  S.dispose()
})
test('where nobody sits, nobody has to be asked', async () => {
  const { S } = await go({ mode: 'free' })
  on(S, 5, REST)
  on(S, 1, { ...REST, undo: true }, null, () => S.phase === 'rewind')
  assert.equal(S.phase, 'rewind')
  S.dispose()
})

// ---- the end
test('a race: the second one home has half a minute, and both get the place they earned', async () => {
  const { S, told } = await go({ mode: 'race', laps: 1 }),
    away = () => S.cars.slice(2).forEach((c, i) => bring(S, i + 2, 4 + i * 8, 1))
  away()
  bring(S, 1, S.L - 3, 14)
  bring(S, 0, S.L - 60, 6)
  on(S, 1, REST, REST, () => S.seats[1].done)
  assert.ok(S.seats[1].done && !S.seats[0].done && !S.done)
  assert.deepEqual(
    told.filter((t) => t[1] === 'home').map((t) => [t[0], t[2].place]),
    [[1, 1]]
  )
  assert.ok(S.left > 28)
  bring(S, 0, S.L - 3, 14)
  on(S, 2, REST, REST, () => S.done)
  const ends = told.filter((t) => t[1] === 'finish')
  assert.equal(ends.length, 1, 'the end is said once')
  assert.equal(ends[0][0], null, 'to both')
  assert.deepEqual([ends[0][2].two.map((r) => r.place), ends[0][2].won], [[2, 1], 1])
  S.dispose()
})
test('whoever does not get home in time is placed where they are', async () => {
  const { S, told } = await go({ mode: 'race', laps: 1 })
  bring(S, 0, S.L - 3, 14)
  on(S, 1, REST, REST, () => S.seats[0].done)
  S.cars.slice(2).forEach((c, i) => bring(S, i + 2, 40 + i * 9, 0))
  bring(S, 1, 45, 0)
  S.left = 0.01
  on(S, 1, REST, REST, () => S.done)
  const r = told.find((t) => t[1] === 'finish')[2]
  assert.equal(r.two[0].place, 1)
  assert.equal(r.two[1].place, 2 + S.cars.slice(2).filter((c) => c.prog > S.cars[1].prog).length)
  S.dispose()
})
test('two minutes of colouring, and the page says who has more of it; or it is a draw', async () => {
  const { S, told } = await go({ mode: 'drift' })
  S.shares.take(1, S.cars[1].x, S.cars[1].z, 30, S.time)
  for (const s of S.seats) s.clockLeft = 0.02
  on(S, 1, REST, REST, () => S.done)
  const r = told.find((t) => t[1] === 'finish')[2]
  assert.equal(r.won, 1)
  assert.equal(told.filter((t) => t[1] === 'finish').length, 1)
  assert.ok(r.two[1].share > 0.05 && r.two[0].share === 0)
  S.shares.reset()
  assert.equal(S.result().won, -1)
  S.dispose()
})
test('a free sketch goes on until somebody says enough', async () => {
  const { S, told } = await go({ mode: 'free' })
  on(S, 4, REST, REST)
  S.enough()
  S.enough()
  assert.equal(told.filter((t) => t[1] === 'finish').length, 1)
  assert.ok(S.done && S.seats.every((s) => s.done))
  on(S, 2.5) // the cars roll on behind the drawing
  S.dispose()
})
test('start again leaves nothing behind', async () => {
  const { S } = await go({ mode: 'drift' })
  bring(S, 0, 60, 18)
  bring(S, 1, 120, 18)
  on(S, 3, spin, spin)
  assert.ok(S.scribble.n && S.shares.share(0) && S.seats[1].score.pts + S.seats[1].score.total)
  S.reset()
  assert.deepEqual([S.scribble.n, S.shares.share(0), S.shares.share(1), S.shares.log.length], [0, 0, 0, 0])
  for (const s of S.seats)
    assert.deepEqual([s.lap, s.times.length, s.path.length, s.score.pts, s.score.total, s.done, s.here], [1, 0, 0, 0, 0, false, false])
  on(S, 0, REST, REST, () => S.phase === 'race')
  on(S, 1, REST, REST)
  S.dispose()
})
test('a sheet that is closed takes all its shapes off the graphics card, both cars included', async () => {
  const { S } = await go({ mode: 'race' }),
    left = new Set()
  for (const s of [
    S.page.scene,
    S.page.shScene,
    S.page.stScene,
    ...S.heroes.map((h) => h.scene),
    ...S.seats.map((x) => x.ring.scene),
    S.over
  ])
    s.traverse(({ geometry: g }) => g && left.add(g) && g.addEventListener('dispose', () => left.delete(g)))
  assert.ok(left.size > 50)
  S.dispose()
  assert.equal(left.size, 0)
})
test('the flip-book opens on a drive for two, and leaves both where they were', async () => {
  const { S } = await go({ mode: 'drift' })
  on(S, 6)
  const was = S.cars.map((c) => [c.x, c.z, c.yaw]),
    drawn = S.heroes.map((h) => h.root.position.toArray()),
    F = (S.flip = new Flip(S))
  S.size(1280, 720, 1280, 720)
  assert.deepEqual([S.page.fu.uOut.value.x, S.page.fu.uOut.value.y], [1280, 720], 'one picture, as large as the screen')
  for (const cam of F.cameras) {
    F.camera = cam
    F.t = F.from + 2
    F.frame(1 / 60, 16 / 9)
    for (const h of S.heroes) assert.ok(h.root.position.toArray().every(Number.isFinite))
  }
  assert.ok(
    S.heroes.every((h, k) => Math.hypot(h.root.position.x - drawn[k][0], h.root.position.z - drawn[k][2]) > 5),
    'both cars are where they were then'
  )
  F.close()
  S.flip = null
  S.size(1280, 720, 1280, 720)
  S.draw(0)
  assert.deepEqual(
    S.cars.map((c) => [c.x, c.z, c.yaw]),
    was
  )
  assert.deepEqual([S.page.fu.uOut.value.x, S.page.fu.uOut.value.y], [640, 720])
  S.dispose()
})

test('the tape knows both cars equally well, and the book can follow either of them', async () => {
  const { S } = await go({ mode: 'race' }),
    T = S.tape,
    truth = [],
    step = S._step.bind(S),
    say = (c) => [c.x, c.y, c.z, c.beta, c.gp, c.gr, c.vx / 20, c.vz / 20, c.steer]
  S._step = (i) => {
    step(i)
    truth.push([S.time - T.t0, S.cars.slice(0, 2).map(say), S.seats.map((s) => [s.pos, s.lap, s.score.mult])])
  }
  bring(S, 1, S.L - 30, 20)
  on(S, 9, null, () => ({ ...S.bots[1].step(1 / 60), hand: S.tick % 400 < 90 }))
  T.map = new Map()
  for (let k = T.fine.first; k < T.fine.n; k++) T.map.set(T.fine.i[k % T.fine.cap], k % T.fine.cap)
  const V = S.cars.map(() => ({}))
  let n = 0,
    worst = [0, 0]
  for (const [t, cars, seats] of truth) {
    if (Math.abs(t * 30 - Math.round(t * 30)) > 1e-3 || t > T.n / 30 || T.cutAt(Math.round(t * 30))) continue // at the notes themselves
    T.view(t, V)
    n++
    cars.forEach((c, k) => say(V[k]).forEach((v, j) => (worst[k] = Math.max(worst[k], Math.abs(v - c[j])))))
    for (const k of [0, 1]) {
      T.who = k
      const r = T.read(Math.round(t * 30))
      assert.deepEqual([r.place, r.lap, r.mult], seats[k], `person ${k} at ${t.toFixed(2)}`)
      assert.ok(Math.abs(T.point(t, {}).x - cars[k][0]) < 0.01)
      assert.equal(T.lap(t), seats[k][1])
      const [one] = [[{}]]
      T.view(t, one, 1)
      assert.ok(Math.abs(one[0].x - cars[k][0]) < 0.01, 'one car: the one who is watched')
    }
    T.who = 0
  }
  assert.ok(n > 200)
  worst.forEach((w, k) => assert.ok(w < 0.02, `car ${k} is up to ${w} off`))
  assert.ok(truth.at(-1)[2][1][1] === 2 && truth.at(-1)[2][0][1] === 1, 'they were on different laps')
  T.map = null
  const F = (S.flip = new Flip(S))
  F.t = 4
  F.camera = 'chase'
  F.playing = false
  const near = () => {
    F.frame(1 / 60, 1.7)
    return S.v.slice(0, 2).map((v) => Math.hypot(v.x - S.cam.position.x, v.z - S.cam.position.z))
  }
  let [a, b] = near()
  assert.ok(a < 9 && b > 20)
  F.who = 1
  F.direct.work()
  ;[a, b] = near()
  assert.ok(b < 9 && a > b + 5, `the camera goes over to the other car: ${a} and ${b}`)
  F.close()
  S.flip = null
  assert.equal(T.who, 0)
  S.dispose()
})

// ---- hands
const fake = () => {
    const keys = new Set(),
      edge = new Set()
    return { keys, edge, press: (c) => (keys.add(c), edge.add(c)), lift: (c) => keys.delete(c) }
  },
  pads = []
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true, writable: true })
const pad = (more = {}) => ({
  connected: true,
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  ...more
})

test('whoever presses first sits down first; the two sides of a keyboard keep to their side', () => {
  pads.length = 0
  const I = fake(),
    H = new Hands(I)
  assert.deepEqual(H.read(), [null, null], 'nobody yet')
  I.press('ArrowLeft')
  assert.deepEqual(
    H.at.map((g) => g?.name),
    [undefined, undefined]
  )
  let [a, b] = H.read()
  assert.equal(a, null)
  assert.equal(b.steer, 1)
  assert.deepEqual([b.throttle, b.auto], [1, true], 'it goes by itself')
  I.edge.clear()
  I.press('Space')
  ;[a, b] = H.read()
  assert.ok(a.hand && !b.hand)
  I.lift('ArrowLeft')
  I.press('ArrowUp')
  ;[a, b] = H.read()
  assert.deepEqual([b.throttle, b.auto], [1, false], 'whoever takes the throttle has it')
  I.lift('ArrowUp')
  assert.equal(H.read()[1].throttle, 0)
  I.press('KeyS')
  assert.deepEqual([H.read()[0].brake, H.read()[0].throttle], [1, 0])
  pads.push(pad({ axes: [-1, 0, 0, 0] }))
  assert.equal(H.read()[0].steer, 0, 'a third one has to watch')
})
test('two game pads, in the order in which they are picked up; pulling the plug frees the seat', () => {
  pads.length = 0
  const H = new Hands(fake()),
    one = pad(),
    two = pad()
  pads.push(one, two)
  two.axes[0] = 0.9
  H.read()
  assert.deepEqual(
    H.at.map((g) => g?.i),
    [1, undefined]
  )
  one.buttons[0] = { value: 1, pressed: true }
  const [a, b] = H.read()
  assert.ok(a.steer < -0.7 && b.hand)
  two.buttons[9] = { value: 1, pressed: true }
  H.read()
  assert.equal(H.pause, true, 'either of them can pause')
  H.read()
  assert.equal(H.pause, false)
  two.connected = false
  assert.equal(H.read()[0], null)
  pads.length = 0
})

// ---- the whole game
test('in the game: two seats, one pause, one finished page, and nobody’s records', async () => {
  const { game, told, press, frames, event } = await desk(),
    S = await game.open('pair', 'drift', { two: true })
  assert.equal(S.people, 2)
  S.skip = true
  frames(400, () => S.phase === 'race')
  event('keydown', { code: 'KeyA' })
  event('keydown', { code: 'ArrowRight' })
  frames(80)
  assert.ok(S.seats[0].here && S.seats[1].here)
  assert.ok(S.cars[0].steer > 0.5 && S.cars[1].steer < -0.5)
  assert.ok(
    S.cars.every((c) => c.speed > 3),
    'both go by themselves'
  )
  press('Escape')
  frames(2)
  assert.equal(game.paused, true)
  press('Escape')
  frames(2)
  assert.equal(game.paused, false)
  for (const s of S.seats) s.clockLeft = 0.01
  told.length = 0
  frames(4)
  assert.deepEqual(
    told.filter((e) => e === 'finish'),
    ['finish']
  )
  assert.equal(game.set.pages, 1)
  assert.deepEqual(game.set.best, {})
  await game.restart()
  frames(400, () => S.phase === 'race')
  assert.equal(S.done, false)
  frames(60)
  const leaving = game.open('pair', 'drift') // the sheet folds up first
  frames(20)
  assert.ok(S.seats.every((s) => s.fold.z < 420 && Number.isFinite(s.cam.position.y)))
  await leaving
  assert.equal(game.session.people, 1, 'and alone again')
  frames(9)
})
