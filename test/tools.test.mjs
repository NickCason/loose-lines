// The pencil case: how one gets a tool, what each of them does to whom, that UNDO takes all of it back, and that the flip-book shows it as it was.
// All of it on the short test sheet, with two pencils, one session for everybody. LONG=1: every tool on every finished sheet too, and a whole race.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open, REST } from './headless.mjs'
import { EARN, NAMES } from '../src/race/tools.js'
import { inside } from '../src/race/tools/ink.js'
import { Paper } from '../src/race/tools/wings.js'
import { Flip } from '../src/race/replay.js'

const LONG = !!process.env.LONG,
  kept = new Map()
/** On the road, with the bot at the wheel: a fresh run in a session that is used again and again. go(secs, wish, each): drive on; wish() bends what the bot wants. draw: also the pictures. wild: the pencils do as they like. */
async function race(id = 'test', { mode = 'race', draw = false, wild = false, rivals = 2, laps = 99 } = {}) {
  const key = id + mode + rivals
  if (!kept.has(key)) {
    const S = await open(id, { mode, rivals, laps })
    kept.set(key, { S, emit: S.emit })
  }
  const { S, emit } = kept.get(key),
    T = S.tools,
    heard = []
  for (const [o, k] of [
    [T, '_earn'],
    [T, 'ahead'],
    [T.wits, 'step'],
    [S.score, 'tick']
  ])
    delete o[k]
  S.emit = (e, d) => {
    heard.push([S.time, e, d])
    emit(e, d)
  }
  S.reset()
  if (!wild) T.wits.step = T._earn = () => {} // nobody does anything unless the test says so
  while (S.phase !== 'race') S.frame(1 / 60, REST, 1.6)
  const go = (secs, wish = null, each = null) => {
    const end = S.time + secs - 1e-6
    for (let n = 0; S.time < end && n < 40000; n++) {
      S.frame(1 / 60, { ...S.bots[0].step(1 / 60), ...wish?.() }, 1.6)
      if (draw) S.draw(1 / 60)
      each?.()
    }
  }
  /** Put it in the hand of car i and press the button until it is used. */
  const use = (name, i = 0, wait = 30) => {
    const c = S.cars[i],
      n = T.log.length
    T.hand[i] = null
    assert.ok(T.give(c, name))
    for (let k = 0; k < wait * 10; k++) {
      T.use(c)
      const u = T.log.slice(n).find((x) => x.what === 'use' && x.by === i)
      if (u) return u
      go(0.1)
    }
    assert.fail(`${name} could not be used on ${id}`)
  }
  return { S, T, go, use, heard }
}
const undo = (S, draw) => {
    assert.ok(S.undo())
    while (S.phase === 'rewind') {
      S.frame(1 / 60, REST, 1.6)
      if (draw) S.draw(1 / 60)
    }
  },
  long = (name, f) => test(name, { skip: !LONG && 'LONG=1' }, f)

test('two seconds in the gold are a tool, one at a time, and the one that was being drawn is the one that comes', async () => {
  for (const mode of ['race', 'free']) {
    const { S, T, go } = await race('test', { mode, wild: true })
    T.wits.step = () => {}
    go(1.5)
    T.hand[0] = null
    let gold = 0
    S.score.tick = function (dt, ...a) {
      const r = Object.getPrototypeOf(this).tick.call(this, dt, ...a)
      this.gold = gold += dt
      return r
    }
    go(1)
    const o = T.offer
    assert.ok(NAMES.includes(o.name) && o.k > 0.4 && o.k < 0.6, JSON.stringify(o))
    assert.equal(T.held, null)
    go(1.1)
    assert.equal(T.held, o.name, mode)
    assert.equal(T.offer, null)
    go(EARN + 0.2)
    assert.equal(T.log.filter((n) => n.what === 'give' && n.by === 0).length, 1, 'not another one while the hand is full')
  }
})
test('whoever is further back gets the wilder ones more often, and nobody in front is given tape', async () => {
  const { S, T } = await race()
  const draw = (order) => {
    const n = Object.fromEntries(NAMES.map((k) => [k, 0]))
    S.cars.forEach((c, i) => (c.prog = order[i]))
    for (let k = 0; k < 3000; k++) {
      S.raceT = k * 0.37
      n[T.pick(0)]++
    }
    return n
  }
  const first = draw([900, 2, 1]),
    last = draw([0, 2, 1])
  assert.equal(first.tape, 0)
  assert.ok(last.plane > first.plane * 1.3 && last.ruler > first.ruler * 1.2, JSON.stringify([first, last]))
  for (const k of NAMES) assert.ok(last[k] > 150, k)
})

// ---- what each of them does
const straight = () => ({ steer: 0, hand: false, throttle: 1, brake: 0 }),
  WORKS = {
    /** A ramp in front of the car, and over it goes. */
    pencil({ S, go, use }, id) {
      let up = 0
      for (let q = 0; q < 3 && up < 1; q++) {
        const n = use('pencil'),
          r = S.ramps.list.at(-1)
        assert.ok(r && r.by === 0 && Math.hypot(n.x - S.car.x, n.z - S.car.z) > 4)
        go(1.6, straight, () => (up = Math.max(up, S.car.y - S.car.c.flat))) // as somebody would who wants to jump
        go(1)
      }
      assert.ok(up > 1, `${id}: ${up.toFixed(2)} m`)
    },
    /** It flies, comes down on the road, and is a car again. */
    plane({ S, T, go, use }, id) {
      for (const i of LONG ? [0, 2] : [2]) {
        const c = S.cars[i],
          n = use('plane', i)
        let top = 0
        go(2.6, null, () => (top = Math.max(top, c.y - c.c.flat)))
        assert.ok(top > 1.5, `${id}: ${top}`)
        assert.ok(n.trail.length > 25)
        for (let k = 0; k < 30 && !n.down; k++) go(0.5)
        assert.ok(n.down && n.open && n.open <= n.down, 'landed')
        assert.equal(c.wings, 0)
        assert.ok(!T.flying(i) && Math.abs(c.d) < c.roadW * (i ? 1 : 1.5), `${id}: ${c.d} m off`) // the pencils know how to fly, the bot at the player's wheel only how to drive
      }
    },
    /** Dead straight, enormously fast, and it ends on the road. */
    ruler({ S, go, use }, id) {
      for (const i of LONG ? [0, 1] : [0]) {
        const c = S.cars[i],
          n = use('ruler', i, 60)
        let off = 0,
          fast = 0
        go(n.len / 60 + 0.8, null, () => {
          if (n.off || S.time < n.t + 0.45) return
          off = Math.max(off, Math.abs((c.x - n.x) * Math.cos(n.yaw) - (c.z - n.z) * Math.sin(n.yaw)))
          fast = Math.max(fast, c.speed)
        })
        go(0.8)
        assert.ok(n.off && n.off - n.t < 3.4, `${n.off - n.t} s`)
        assert.ok(off < 0.5, `${id}: ${off.toFixed(2)} m off the line`)
        assert.ok(fast > 52, `${id}: ${fast.toFixed(0)} m/s along ${n.len} m`)
        assert.ok(n.far > n.len * 0.6, `${n.far} of ${n.len}`)
      }
    },
    /** The car ahead goes pale and loses its push, one drives through it, and then it is a car again. */
    eraser({ S, T, go, use }) {
      for (let k = 0; k < 400 && T.ahead(0, 6, 55) < 0; k++) go(0.1)
      const n = use('eraser')
      assert.ok(n.to > 0)
      const c = S.cars[n.to]
      go(0.55)
      assert.ok(n.hit, 'it does not miss a pencil')
      assert.ok(T.rubbed(n.to) && T.apart(0, n.to, S.time) && T.pale(n.to, S.time))
      const v = c.speed
      go(0.2)
      assert.ok(c.speed <= v + 0.5, 'an engine that is not drawn does not push')
      go(2.3)
      assert.equal(T.rubbed(n.to), null)
      assert.equal(T.pale(n.to, S.time), null)
    },
    /** A blot where the car was. Whoever drives through it slides, and gets away again. */
    ink({ S, T, go, use }, id) {
      const k = 2,
        c = S.cars[k],
        slipped = () => T.log.some((x) => x.what === 'slip' && x.to === k && x.by === 0)
      let beta = 0,
        mu = 99
      // (in a bend the first one may miss)
      for (let q = 0; q < 4 && !slipped(); q++) {
        const n = use('ink'),
          s = Math.sin(n.yaw),
          o = Math.cos(n.yaw)
        go(0.7)
        assert.ok(inside(n, n.x, n.z) && !inside(n, n.x + 20, n.z))
        c.place(n.x - s * 10, n.y, n.z - o * 10, n.yaw)
        c.vx = s * 28
        c.vz = o * 28
        go(1.1, null, () => {
          beta = Math.max(beta, Math.abs(c.beta))
          mu = Math.min(mu, c.T.mu / c.mu0)
        })
      }
      assert.ok(slipped(), id)
      assert.ok(beta > 0.15 && mu < 0.5, `${id}: ${beta.toFixed(2)}, grip ${mu.toFixed(2)}`)
      go(1)
      assert.equal(c.T.mu, c.mu0, 'dry again')
    },
    /** Past whoever was ahead, sooner or later. */
    tape({ S, T, go, use }, id) {
      let past = 0,
        all = 0
      const near = () => S.cars.findIndex((_, i) => T.ahead(i, 9, 30) >= 0)
      for (let q = 0; q < 5 && !past; q++) {
        for (let k = 0; k < 300 && near() < 0; k++) go(0.1)
        const n = use('tape', Math.max(0, near()))
        go(2.2 + 0.9 * (n.to === 0))
        assert.ok(n.off)
        if (n.to < 0) continue
        all++
        if (T.gap(n.by, n.to) > S.L / 2) past++
      }
      assert.ok(past > 0 || !all, `${id}: past none of ${all}`)
    }
  }
test('all six do what they say', async (t) => {
  const R = await race()
  R.go(3)
  for (const name of NAMES) await t.test(name, () => WORKS[name](R, 'test'))
})
for (const id of ['porto', 'sumi', 'works', 'fridge', 'quiet', 'issue', 'margins', 'blackout', 'gallery'])
  long(`all that fit on ${id}`, async (t) => {
    const R = await race(id, { rivals: 5 })
    R.go(5)
    // in a house there is no sky and hardly a straight, and the bot is too slow in it to jump or to pass
    const rooms = id === 'gallery'
    assert.deepEqual(R.T.kinds, rooms ? ['pencil', 'eraser', 'ink', 'tape'] : NAMES)
    for (const name of rooms ? ['eraser', 'ink'] : NAMES) await t.test(name, () => WORKS[name](R, id))
  })
test('eraser with nobody ahead: a gate, and what stood there is there again after UNDO', async () => {
  const { S, T, go, use } = await race('test', { mode: 'free' })
  go(3.5)
  const n = use('eraser', 0, 40)
  assert.equal(n.to, -1)
  assert.ok(n.gate.length > 0)
  go(1)
  for (const [, k] of n.gate) assert.ok(S.solids.broken[k])
  undo(S)
  for (const [, k] of n.gate) assert.equal(S.solids.broken[k], 0)
  go(1 / 60)
  assert.equal(T.held, 'eraser')
})
test('tape alone: it sticks to the page and pulls', async () => {
  const { S, go, use } = await race('test', { mode: 'free' })
  go(3)
  const v = S.car.speed,
    n = use('tape')
  assert.equal(n.to, -1)
  let fast = 0
  go(1.6, null, () => (fast = Math.max(fast, S.car.speed)))
  assert.ok(n.off && fast > v + 5, `${v} to ${fast}`)
})
test('a tool that cannot be used here waits for a place, and is not lost if there is none', async () => {
  const { S, T, go, heard } = await race('test', { mode: 'free' })
  go(2)
  const free = T.free
  T.free = () => false
  T.give(S.car, 'ruler')
  assert.equal(T.use(S.car), false)
  go(0.5)
  assert.equal(T.held, 'ruler')
  assert.equal(heard.filter((e) => e[1] === 'tool' && e[2].waits).length, 1)
  go(6)
  assert.equal(T.held, 'ruler')
  assert.equal(heard.filter((e) => e[1] === 'tool' && e[2].no).length, 1, 'given up')
  T.use(S.car)
  T.free = free
  for (let k = 0; k < 60 && T.held; k++) go(0.1)
  assert.equal(T.held, null, 'used by itself as soon as it can be')
})

test('what is done to the player is said well before, on a place he can leave, and costs a second or two', async () => {
  for (const wits of [false, true]) {
    const { S, T, go, use, heard } = await race()
    go(3)
    T.ahead = () => 0
    const n = use('eraser', 2)
    assert.equal(n.to, 0)
    const said = heard.find((e) => e[1] === 'warn')
    assert.ok(said && n.comes - said[0] > 1.2)
    let place = null
    go(1.8, () => {
      place ||= n.place && S.time
      // whoever looks where it is going to come down is somewhere else by then
      return wits && n.place && S.time < n.comes ? { steer: 0, throttle: 0, brake: 1, hand: false } : null
    })
    assert.ok(n.comes - place > 0.7)
    assert.equal(!!n.hit, !wits)
    assert.equal(!!heard.find((e) => e[1] === 'hurt'), !wits)
  }
})
test('the pencils show the player mercy', async () => {
  const { S, T } = await race(),
    W = T.wits
  S.raceT = 5
  assert.equal(W.mercy(0, S.time), false, 'not at the start')
  S.raceT = 40
  assert.equal(W.mercy(0, S.time), true)
  T.log.push({ t: S.time - 5, what: 'use', name: 'ink', by: 1, to: 0 })
  assert.equal(W.mercy(0, S.time), false, 'not twice within a few seconds')
  T.log.length = 0
  S.car.prog = S.laps * S.L - 80
  assert.equal(W.mercy(0, S.time), false, 'not just before the line')
})
long('a whole race: many tools, seldom at the player, few words', async () => {
  const { S, T, go } = await race('works', { wild: true, rivals: 5, laps: 3 })
  while (!S.done && S.raceT < 200) go(1)
  const mine = T.log.filter((n) => n.what === 'use' && n.to === 0 && n.by > 0)
  for (let k = 1; k < mine.length; k++) assert.ok(mine[k].t - mine[k - 1].t > 10, `${mine[k - 1].name} and ${mine[k].name}`)
  const used = T.log.filter((n) => n.what === 'use' && n.by > 0)
  assert.ok(used.length > 4 && used.length < 40, `${used.length} tools`)
  assert.ok(new Set(used.map((n) => n.by)).size >= 3, 'and not always the same one')
  const R = T.remarks.log
  for (let k = 1; k < R.length; k++) assert.ok(R[k].t - R[k - 1].t > 2.9)
  assert.ok(R.length > 0 && R.length < 20)
})

test('UNDO gives a tool back, takes back what it did, and forgets every note after its moment', async () => {
  for (const mode of LONG ? ['race', 'free'] : ['race']) {
    const { S, T, go, use } = await race('test', { mode, draw: true })
    for (const name of NAMES) {
      S.undos = 3
      go(3.8)
      T.give(S.car, name)
      const n = use(name)
      go(0.9)
      undo(S, true)
      assert.ok(S.time < n.t, name)
      go(1 / 60)
      assert.equal(T.held, name, `${name} is in the hand again`)
      assert.ok(T.log.every((x) => x.t <= S.time))
      assert.ok(!T.log.includes(n))
      assert.equal(T.flying(0) || T.riding(0) || T.taped(0) || T.rubbed(0) || T.inked(0), null)
      assert.equal(S.car.wings, 0)
      assert.equal(S.car.T.mu, S.car.mu0)
      for (const c of S.cars) for (const k of ['x', 'y', 'z', 'yaw', 'vx', 'vz']) assert.ok(Number.isFinite(c[k]))
      if (name === 'pencil') assert.equal(S.ramps.list.length, 0)
      assert.ok(S.hero.root.visible)
      T.reset()
    }
  }
})
test('UNDO never costs a tool: one that was earned and used in the stretch that is taken back comes back as well', async () => {
  const { S, T, go, use } = await race()
  go(4.2)
  use('ink')
  go(0.6)
  undo(S)
  go(1 / 60)
  assert.equal(T.held, 'ink')
  T.use(S.car)
  go(4)
  T.give(S.car, 'ruler')
  go(0.6)
  undo(S)
  go(1 / 60)
  assert.equal(T.held, 'ruler', 'nor one that was only earned')
})
test('UNDO takes back what was done to the player', async () => {
  const { S, T, go, use } = await race('test', { draw: true })
  go(4)
  T.ahead = () => 0
  const n = use('eraser', 2)
  go(1.9)
  assert.ok(n.hit && T.rubbed(0))
  assert.ok(S.hero.u.uCut.value.x < 5)
  undo(S, true)
  go(1 / 60)
  assert.equal(T.rubbed(0), null)
  assert.ok(S.hero.u.uCut.value.x > 50 && S.hero.u.uGhost.value === 1)
})

test('the plane is folded, not morphed: the paper never tears at a crease, and ends as long as it began', () => {
  const p = new Paper(),
    calm = { t: 0, bend: 0, twist: 0 },
    at = (x, z, folds, side) => [...p.at(x, z, folds, side)],
    far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    L = 4.9,
    W = 1.72
  // along the first crease the corner meets the flap, along the second the flap meets the wing
  for (let a = 0; a < 0.55; a += 0.01) {
    p.set(a, calm)
    for (const side of [1, -1])
      for (let k = 0.1; k <= 1; k += 0.1) {
        assert.ok(far(at(W * k, L - W * k, 1, side), at(W * k, L - W * k, 2, side)) < 0.02, `the first crease at ${a}`)
        const z = L - (W * k) / Math.tan(Math.PI / 8)
        assert.ok(far(at(W * k, z, 0, side), at(W * k, z, 1, side)) < 0.02, `the second crease at ${a}`)
      }
  }
  const long = (a) => {
    p.set(a, calm)
    const k = p.size
    return [far(at(0, L, 0, 1), at(0, 0, 0, 1)) / k, far(at(0, L, 0, 1), at(W, 0.748, 0, 1)) / k]
  }
  const flat = long(0),
    done = long(2)
  flat.forEach((x, i) => assert.ok(Math.abs(x - done[i]) < (i ? 0.12 : 1e-6), `${x} and ${done[i]}`))
  assert.ok(at(W, 1, 0, 1)[0] > 0 && at(W, 1, 0, -1)[0] < 0)
})

/** Everything the desk would send to the graphics card for this moment, as numbers. */
function picture(S) {
  const D = S.tools.desk,
    d = D.draw,
    loose = (L) =>
      L.meshes[0].visible || L.meshes[1].visible
        ? [L.q, L.n, ...L.a.position.array.slice(0, L.q * 12), ...L.p.array.slice(0, L.n * 6)]
        : [0],
    A = D.props.actors.sets.map((s) => (s.f.visible ? [...s.now.slice(0, s.n * 12)] : [0]))
  return {
    props: A,
    spots: D.decals.list.map((q) => q.slice()),
    tape: loose(d.tape.L),
    rulers: d.ruler.pool.filter((r) => r.busy).map((r) => loose(r.L)),
    wings: loose(d.plane.loose),
    mine: d.plane.own[0].on ? [...d.plane.own[0].pos.array] : [0],
    splat: d.ink.slips[0] ? [d.ink.slips[0].t, d.ink.t] : [0],
    car: [S.hero.root.visible, S.hero.hullRoot.visible, S.hero.u.uCut.value.toArray(), S.hero.u.uGhost.value],
    bubble: D.bubble.mesh.visible ? D.bubble.mesh.matrixWorld.toArray() : [0]
  }
}
test('the flip-book: jumping to a moment and playing up to it show the same tools, and the race goes on as it was', async () => {
  const { S, T, go, use } = await race('test', { draw: true })
  go(1.5)
  for (const k of NAMES) {
    use(k)
    go(1.6)
  }
  T.ahead = () => 0
  use('eraser', 2)
  use('plane', 1)
  go(2.6)
  T.remarks.log.push({ t: S.time - 1, by: 1, text: 'EXACTLY.' })
  const log = JSON.stringify(T.log.map((n) => [n.t, n.what, n.name, n.by, n.off, n.hit])),
    F = (S.flip = new Flip(S)),
    moments = T.log
      .filter((n) => n.what === 'use')
      .flatMap((n) => (LONG ? [-0.05, 0.12, 0.5, 1.3] : [0.12, 0.7]).map((d) => n.t + d - S.tape.t0))
      .filter((t) => t < F.to)
  F.playing = false
  F.camera = 'chase'
  let shown = 0
  for (const t of moments.sort((a, b) => Math.sin(a * 91) - Math.sin(b * 91))) {
    F.t = t
    F.show(1.6)
    const a = picture(S)
    for (let s = Math.max(0, t - 0.4); s < t; s += 1 / 20) {
      F.t = s
      F.show(1.6)
    }
    F.t = t
    F.show(1.6)
    assert.deepEqual(picture(S), a, `second ${t.toFixed(2)}`)
    if (a.props.some((p) => p.length > 1) || a.mine.length > 1 || a.tape.length > 1 || a.rulers.length) shown++
  }
  assert.ok(shown > moments.length / 3, `${shown} of ${moments.length}`)
  F.close()
  S.flip = null
  assert.equal(JSON.stringify(T.log.map((n) => [n.t, n.what, n.name, n.by, n.off, n.hit])), log)
  go(0.3)
})
test('a new run starts with an empty case, and nothing is left on the graphics card', async () => {
  const { S, T, go, use } = await race('test', { draw: true })
  go(1)
  use('ink')
  use('plane')
  go(0.6)
  const n = S.page.scene.children.length
  S.reset()
  assert.equal(T.held, null)
  assert.equal(T.log.length + T.live.length, 0)
  while (S.phase !== 'race') S.frame(1 / 60, REST, 1.6)
  go(0.3)
  assert.equal(S.page.scene.children.length, n)
  assert.ok(S.hero.root.visible)
  T.dispose()
  const D = T.desk
  for (const o of [D.decals.mesh, D.bubble.mesh, ...D.draw.tape.L.meshes]) assert.ok(!S.page.scene.children.includes(o))
})
