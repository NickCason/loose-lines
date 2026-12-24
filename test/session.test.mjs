// A run from the grid to the drawing, and what must hold whatever the player does on the way: laps, UNDO, "start again", pausing, and what is kept.
import test from 'node:test'
import assert from 'node:assert/strict'
import { desk, drive, open, REST, to } from './headless.mjs'
import { MODS } from '../src/maps/list.js'
import { Flip, Tape } from '../src/race/replay.js'
import { MOST, Score } from '../src/race/score.js'

const kept = {}
globalThis.localStorage = {
  getItem: (k) => kept[k] ?? null,
  setItem: (k, v) => {
    kept[k] = String(v)
  }
}
test.beforeEach(() => {
  for (const k in kept) delete kept[k]
})
/** A ring road round an empty field, so small that a lap takes ten seconds. Beside it stand two stacks (two crates and a glass on top) and some gulls. */
MODS.ring = async () => ({
  default: {
    id: 'ring',
    name: 'Ring',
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

const bot = (S) => () => S.bots[0].step(1 / 60),
  go = (S) => drive(S, 0, () => REST),
  /** Drive for so many seconds more. */
  on = (S, secs, wheel = () => REST, o) => drive(S, S.time - S.tape.t0 + secs, wheel, o),
  near = (S, p, r) => Math.hypot(S.car.x - p.x, S.car.z - p.z) < r,
  undo = (S) => {
    assert.ok(S.undo(), 'there is an UNDO to be had')
    while (S.phase === 'rewind') S.frame(1 / 60, REST, 1.6)
  },
  /** Metres past the line, by where the car is on the road. */
  past = (S) => {
    const d = (S.car.s - S.start + S.L) % S.L
    return d > S.L / 2 ? d - S.L : d
  },
  /** Put a car down, already moving: anywhere, or on the road as if it had come so many metres. */
  put = (c, x, z, yaw, v) => {
    c.place(x, 0, z, yaw)
    c.vx = Math.sin(yaw) * v
    c.vz = Math.cos(yaw) * v
  },
  bring = (S, c, metres, v, d = 0) => {
    const p = S.road.at(S.start + metres, d, {})
    put(c, p.x, p.z, p.yaw, v)
    c.prog = metres
    c.ls = c.s
  },
  /** The plain numbers and words in a thing, but for a few that the first step sets anyway. */
  plain = (o) =>
    Object.fromEntries(
      Object.entries(o).filter(([k, v]) => v && !/object|function/.test(typeof v) && !/^(shot|smokeT|goldIn|goldWas)$/.test(k))
    ),
  /** An ear for the game: writes down everything the sound is asked for. */
  ear = () => {
    const heard = [],
      copy = (x) => (x?.constructor === Object ? { ...x } : x)
    return [
      heard,
      new Proxy(
        {},
        {
          get:
            (_, k) =>
            (...a) =>
              void heard.push([k, ...a.map(copy)])
        }
      )
    ]
  }

// ---- laps
test('circles in a field are not laps, whichever way round', async () => {
  const S = await open('ring', { mode: 'trace' })
  go(S)
  drive(S, 30, () => to(S, 0, 10, 12), { stop: () => near(S, { x: 0, z: 10 }, 2) })
  const was = S.car.prog
  for (const way of [1, -1]) {
    let a = null,
      round = 0
    const wheel = () => {
      const b = Math.atan2(S.car.x, S.car.z)
      if (a !== null) round += Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
      a = b
      return to(S, Math.sin(a + way * 0.8) * 9, Math.cos(a + way * 0.8) * 9, 9)
    }
    on(S, 30, wheel, { stop: () => round > 7 })
    assert.ok(round > 7, 'he went all the way round')
    assert.equal(S.lap, 1)
    assert.ok(Math.abs(S.car.prog - was) < 1, `${(S.car.prog - was).toFixed(0)} m on, of ${S.L.toFixed(0)}`)
  }
})
test('cut off too much and that lap does not count, but the line stays where it is drawn', async () => {
  const S = await open('ring', { mode: 'trace' }),
    p = S.road.at(S.start + S.L * 0.7, 0, {}),
    ends = [],
    tell = S.emit
  S.emit = (e, d) => {
    if (e === 'lap') ends.push(past(S))
    tell(e, d)
  }
  go(S)
  bring(S, S.car, S.L * 0.2, 14)
  on(S, 30, () => to(S, p.x, p.z, 14), { stop: () => near(S, p, 4) }) // straight across the field
  on(S, 60, bot(S), { stop: () => past(S) > 0 && past(S) < 20 })
  assert.equal(S.lap, 1, 'over the line, but that was no lap')
  on(S, 60, bot(S), { stop: () => ends.length })
  assert.ok(Math.abs(ends[0]) < 3, `the next one ends ${ends[0]?.toFixed(0)} m from the line`)
})

// ---- UNDO
test('UNDO just after GO puts you back on the grid with everybody else', async () => {
  const S = await open('ring', { mode: 'race' })
  go(S)
  const grid = S.cars.map((c) => c.prog)
  on(S, 3, bot(S))
  assert.ok(S.car.prog > grid[0] + 20)
  undo(S)
  S.cars.forEach((c, i) => assert.ok(Math.abs(c.prog - grid[i]) < 4, `car ${i} is ${(c.prog - grid[i]).toFixed(0)} m from its place`))
})
test('UNDO and then R: you stand where UNDO put you, not where you were before it', async () => {
  const S = await open('ring', { mode: 'trace' })
  go(S)
  on(S, 6, bot(S))
  const far = S.car.prog
  undo(S)
  const back = S.car.prog
  assert.ok(back < far - 40)
  S.frame(1 / 60, { ...REST, reset: true }, 1.6)
  assert.ok(S.car.prog < back + 1 && S.car.prog > back - 30, `${(S.car.prog - back).toFixed(0)} m on`)
  assert.ok(S.car.speed < 1)
})
test('tracing paper forgets a lap that UNDO took back, and keeps the one driven instead', async () => {
  const S = await open('ring', { mode: 'trace' }),
    lap = (n) => on(S, 60, bot(S), { stop: () => S.lap > n }),
    stored = () => JSON.parse(kept['loose-lines-trace-ring']),
    is = (which, t) => {
      for (const lap of [S.ghost[which], stored()[which]]) assert.ok(Math.abs(lap.t - t) < 1e-3, `${lap.t} s are kept, ${t} were driven`)
    },
    field = S.road.at(S.L - 45, 30, {}),
    road = S.road.at(S.L - 5, 0, {})
  go(S)
  lap(1)
  is('first', S.times[0])
  undo(S)
  assert.ok(!S.ghost.first && !stored().first, 'as if it had never been')
  on(S, 3)
  lap(1)
  is('first', S.times[0]) // slower than the one that was taken back, but this one counts
  on(S, 60, bot(S), { stop: () => S.car.prog > S.L * 2 - 60 })
  on(S, 6, () => to(S, field.x, field.z, near(S, field, 8) ? 0 : 14))
  on(S, 60, () => to(S, road.x, road.z, 14), { stop: () => near(S, road, 5) })
  lap(2)
  const slow = S.times[1]
  undo(S)
  lap(2)
  assert.ok(S.times[1] < slow - 2, `${S.times[1]} instead of ${slow}`)
  is('flying', S.times[1])
})

// ---- a race, and the end of it
test('start again leaves nothing behind: white paper, and everything scores and sounds as it did the first time', async () => {
  const told = [],
    [heard, audio] = ear(),
    S = await open('ring', { mode: 'race', rivals: 1, audio, emit: (e, d) => told.push(d?.text) }),
    begin = () => {
      told.length = heard.length = 0
      go(S)
      on(S, 0.5)
      bring(S, S.cars[1], 0, 0)
      bring(S, S.car, -8, 20)
      on(S, 1, bot(S))
      return [told.includes('TRADED PAINT'), heard.some((h) => h[0] === 'hit' && h[1] === 'flutter')]
    }
  assert.deepEqual(begin(), [true, true], 'he runs into somebody, and frightens the gulls')
  on(S, 20, () => ({ ...REST, throttle: 1, steer: 1, hand: true }), { stop: () => S.page.stamps.length > 3 })
  assert.ok(S.page.stamps.length > 3, 'colour is still soaking in')
  S.reset()
  assert.equal(S.page.stamps.length, 0)
  const N = await open('ring', { mode: 'race', rivals: 1 })
  assert.deepEqual([S, S.score, S.flocks].map(plain), [N, N.score, N.flocks].map(plain), 'like a new sheet')
  assert.deepEqual(begin(), [true, true])
})
test('what a rival knocks over is worth nothing to you', async () => {
  const told = [],
    S = await open('ring', { mode: 'race', rivals: 1, emit: (e, d) => told.push(d?.text) }),
    crates = [...Array(S.data.objects).keys()].filter((i) => S.solids.name(i) === 'crate')
  go(S)
  for (const [i, stack] of [
    [1, crates.slice(0, 3)],
    [0, crates.slice(3)]
  ]) {
    const [x, z] = S.data.solids.subarray(stack[0] * 16),
      k = 1 - 7 / Math.hypot(x, z)
    told.length = 0
    put(S.cars[i], x * k, z * k, Math.atan2(x, z), 16) // from the road straight at it
    on(S, 0.5)
    assert.deepEqual(
      stack.map((n) => S.solids.broken[n]),
      [2, 2, 1],
      'two crates tumble, the glass on top breaks'
    )
    assert.equal(S.score.stats.smashed, i ? 0 : 3)
    assert.equal(told.includes('CRATE'), !i)
  }
})
test('the place you finish in is the place that is shown', async () => {
  const S = await open('ring', { mode: 'race', rivals: 1, laps: 1 }),
    r = S.cars[1],
    seen = new Set()
  let passed = 0
  go(S)
  bring(S, S.car, S.L - 1, 3)
  bring(S, r, S.L - 9, 20, -4) // somebody comes from behind, a moment too late
  on(S, 5, undefined, { stop: () => S.done })
  assert.deepEqual([S.place, r.fin], [1, 0])
  on(S, 2.4, undefined, {
    each() {
      seen.add(S.pos)
      if (r.fin && r.prog > S.car.prog) passed++
    }
  })
  assert.ok(passed > 20, 'and goes past after the line')
  assert.deepEqual([...seen], [1])
})
test('every gear change and every slide is heard once, and the rivals all the time, at any frame rate', async () => {
  for (const fps of [60, 144]) {
    const [heard, audio] = ear(),
      S = await open('ring', { mode: 'race', rivals: 2, audio }),
      count = (k) => heard.filter((h) => h[0] === k).length,
      step = S.car.step.bind(S.car),
      pen = S.marks.put.bind(S.marks),
      were = { shift: 0, skid: 0 },
      marks = [0, 0, 0]
    S.car.step = (dt, i) => {
      step(dt, i)
      if (S.car.shifted) were.shift++
      if (S.car.kicked) were.skid++
    }
    S.marks.put = (key, ...a) => {
      marks[key >> 2]++
      pen(key, ...a)
    }
    go(S)
    while (S.tick % 2 === 0) S.frame(1 / 120, REST, 1.6) // at 60 Hz every frame now ends on an odd step
    heard.length = were.shift = were.skid = 0
    marks.fill(0)
    bring(S, S.car, 40, 15)
    const wheel = () => {
      const u = (S.time - S.tape.t0) % 3,
        o = S.bots[0].step(1 / fps)
      return u < 0.6 ? { ...REST, steer: 1, throttle: 1, hand: true } : { ...o, throttle: u < 2 ? 1 : 0, brake: u < 2 ? 0 : 1 }
    } // a slide, full throttle, hard on the brakes, and again
    on(S, 6, wheel, { fps })
    assert.ok(were.shift > 2 && were.skid > 1, `${were.shift} gear changes, ${were.skid} slides`)
    assert.deepEqual({ shift: count('shift'), skid: count('skid') }, were, `at ${fps} Hz`)
    assert.ok(count('rivals') > 150, `at ${fps} Hz the rivals were heard ${count('rivals')} times`)
    assert.ok(Math.abs(marks[1] - marks[2]) < 9, `at ${fps} Hz their tyres drew ${marks[1]} and ${marks[2]} times`)
  }
})
test('the flip-book of a long drive shows only the moments that are still in it', async () => {
  const S = await open('ring', { mode: 'free' })
  S.tape = new Tape(S, 0.1) // six seconds
  go(S)
  bring(S, S.car, S.L - 5, 15)
  on(S, 8, bot(S))
  bring(S, S.car, S.L * 2 - 5, 15)
  on(S, 2, bot(S))
  assert.equal(S.lap, 3)
  const F = new Flip(S)
  assert.ok(F.from > 3)
  assert.equal(F.marks.filter((m) => m.what === 'lap').length, 1)
  assert.ok(F.marks.every((m) => m.t > F.from))
  F.close()
})
test('a sheet that is closed takes all its shapes off the graphics card', async () => {
  const S = await open('ring', { mode: 'race' }),
    left = new Set()
  go(S)
  for (const s of [S.page.scene, S.page.shScene, S.page.stScene, S.hero.scene, S.ring.scene, S.over])
    s.traverse(({ geometry: g }) => g && left.add(g) && g.addEventListener('dispose', () => left.delete(g)))
  assert.ok(left.size > 50)
  S.dispose()
  assert.equal(left.size, 0)
})

// ---- the whole game
/** The ring in a window of its own, a moment after GO. */
const start = async (mode, o) => {
  const d = await desk(o),
    S = await d.game.open('ring', mode)
  S.skip = d.game.autopilot = true
  d.frames(400, () => S.phase === 'race')
  d.told.length = 0
  return { ...d, S }
}
test('a finished run cannot be paused, so its drawing stays up', async () => {
  const { game, S, told, hide, press, frames } = await start('drift')
  hide()
  assert.deepEqual([game.paused, told], [true, ['pause']], 'before the end it can')
  press('Escape')
  frames(2)
  assert.equal(game.paused, false)
  S.clockLeft = 0.01
  frames(3)
  assert.ok(S.done)
  told.length = 0
  hide()
  press('Escape')
  frames(3)
  assert.deepEqual([game.paused, told], [false, []])
})
test('a sheet that is being left can be neither paused nor woken', async () => {
  for (const paused of [false, true]) {
    const { game, S, told, hide, press, frames } = await start('drift')
    if (paused) press('Escape')
    frames(2)
    assert.equal(game.paused, paused)
    told.length = 0
    const next = game.open('ring', 'show', { quiet: true })
    press('Escape')
    frames(3)
    hide()
    assert.equal(game.session, S, 'the next one is still being made')
    assert.deepEqual([game.paused, told], [paused, []])
    assert.equal(await next, game.session)
    assert.equal(game.paused, false)
  }
})
test('a free sketch keeps what you coloured, and your best lap, when you put the pencils down', async () => {
  const { S, press, frames } = await start('free')
  frames(60)
  bring(S, S.car, S.L - 5, 15)
  frames(60)
  assert.ok(S.painted > 0 && S.bestLap)
  press('Escape')
  frames(2)
  const { coverage, best } = JSON.parse(kept['loose-lines'])
  assert.equal(coverage.ring, S.painted / S.cellN)
  assert.equal(best['ring:free'].lap, S.bestLap)
})
test('the car is silent at the finish, in a pause and once it has been left', async () => {
  const [heard, audio] = ear(),
    { game, S, press, frames } = await start('drift', { audio }),
    now = () => [heard.findLast((h) => h[0] === 'update')[2].timeScale > 0, heard.findLast((h) => h[0] === 'gold')?.[1]]
  frames(60)
  audio.gold((S.goldIn = true))
  assert.deepEqual(now(), [true, true])
  press('Escape')
  frames(3)
  assert.deepEqual(now(), [false, false], 'in a pause')
  assert.equal(S.goldIn, false, 'or the note would not come back with the slide')
  press('Escape')
  frames(9)
  audio.gold(true)
  assert.deepEqual(now(), [true, true], 'after it')
  S.clockLeft = 0.01
  frames(60)
  assert.deepEqual(now(), [false, false], 'at the finish')
  game.flipbook(true).playing = true
  frames(9)
  assert.equal(now()[0], true, 'in the flip-book')
  game.flipbook(false)
  frames(3)
  assert.equal(now()[0], false, 'when it shuts')
  await game.open('ring', 'drift')
  frames(9)
  audio.gold(true)
  await game.open('ring', 'show')
  frames(3)
  assert.deepEqual(now(), [false, false], 'behind the title')
})
test('a game pad and the keys steer although the screen has been touched', async () => {
  const touch = { active: true, steer: -0.5, stick: { on: true }, held: new Map() },
    { game, pads, event } = await desk({ touch }),
    read = () => {
      const { steer, throttle, auto } = game.input.read()
      return { steer, throttle, auto }
    }
  assert.deepEqual(read(), { steer: -0.5, throttle: 1, auto: true }, 'a thumb steers, and the throttle opens by itself')
  touch.steer = 0
  touch.stick.on = false
  assert.deepEqual(read(), { steer: 0, throttle: 1, auto: true }, 'also when the thumb is lifted')
  pads.push({ connected: true, mapping: 'standard', axes: [-1, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0 })) })
  assert.deepEqual(read(), { steer: 1, throttle: 0, auto: false })
  pads.length = 0
  event('keydown', { code: 'ArrowRight' })
  assert.deepEqual(read(), { steer: -1, throttle: 0, auto: false })
})
test('on a phone the car goes by itself, before the first touch as well', async () => {
  const { game } = await desk({ phone: true, touch: { active: true, steer: 0, stick: { on: false }, held: new Map() } })
  assert.equal(game.input.read().throttle, 1)
})
test('the paper you chose is there the next time', async () => {
  for (const [quality, k] of [
    ['light', 0.5],
    ['auto', 1]
  ]) {
    kept['loose-lines'] = JSON.stringify({ quality })
    assert.equal((await desk()).game.sheetK, k, quality)
  }
})
test('the horn: whoever is in the way makes room, the others wave, birds go up, and UNDO forgets it', async () => {
  const ring = (await MODS.ring()).default
  MODS.walk = async () => ({
    default: {
      ...ring,
      id: 'walk',
      build(w) {
        ring.build(w)
        w.person({ x: 45, z: 14, yaw: 0 })
        w.person({ x: 54, z: 6, yaw: 0 })
      }
    }
  })
  const S = await open('walk', { mode: 'free' })
  go(S)
  on(S, 0.6)
  put(S.car, 45, 0, 0, 6)
  const [inTheWay, beside] = S.crowd.list
  S.honk()
  assert.deepEqual([inTheWay.st, beside.st], [6, 2], 'one leaps, one waves')
  on(S, 1.2)
  assert.ok(
    S.flocks.birds.some((b) => b.at >= 0),
    'the gulls are up'
  )
  on(S, 2)
  assert.ok(Math.abs(inTheWay.x - 45) > 1.5, 'and stands beside the road, not on it: ' + inTheWay.x.toFixed(1))
  S.crowd.rewind(-1e9)
  assert.deepEqual([inTheWay.st, inTheWay.x, beside.st], [0, 45, 0])
  S.dispose()
})
test('a cashed-in chain sends its colour ahead down the road: the better the chain, the farther, and UNDO calls it back', async () => {
  const S = await open('ring', { mode: 'free' }),
    reach = (v) => {
      S.reset()
      go(S)
      on(S, 0.2)
      bring(S, S.car, 20, 20)
      S.painted = 0
      const n = S.page.stamps.length
      S._flood(v)
      on(S, 2, bot(S))
      return { cells: S.painted, stamps: S.floods.length || S.page.stamps.length - n }
    },
    none = reach(100),
    some = reach(600),
    much = reach(9000)
  assert.ok(some.cells > none.cells + 20, `${none.cells}, ${some.cells}`)
  assert.ok(much.cells > some.cells * 1.5, `${some.cells}, ${much.cells}`)
  assert.equal(S.floods.length, 0, 'and then it has run out')
  on(S, 4, bot(S))
  S._flood(9000)
  assert.equal(S.floods.length, 1)
  undo(S)
  assert.equal(S.floods.length, 0, 'it never happened')
  S.dispose()
})
test('the giant of a sheet wakes once, when the last lap begins, and again if UNDO takes that back', async () => {
  const ring = (await MODS.ring()).default
  MODS.den = async () => ({ default: { ...ring, id: 'den', giant: { name: 'the cat', wakes: 'UP IT GETS' } } })
  const said = [],
    S = await open('den', { mode: 'race', laps: 2, rivals: 0, emit: (e, d) => e === 'finale' && said.push(d.wakes) })
  go(S)
  on(S, 1)
  bring(S, S.car, S.L - 20, 25)
  on(S, 0.4)
  assert.deepEqual(said, [], 'asleep')
  on(S, 1.2, bot(S))
  assert.equal(S.lap, 2)
  assert.deepEqual(said, ['UP IT GETS'])
  undo(S)
  on(S, 0.1)
  assert.equal(S.finale, false, 'back before the line it sleeps again')
  bring(S, S.car, S.L - 20, 25)
  on(S, 1.6, bot(S))
  assert.deepEqual(said, ['UP IT GETS', 'UP IT GETS'])
  S.dispose()
})
test('a game that is open in two windows forgets nothing', async () => {
  const a = await desk(),
    b = await desk()
  b.game.save({ nibs: { porto: [0, 1, 2] } })
  a.event('storage', { key: 'loose-lines' }) // what a browser tells the other windows
  a.game.save()
  assert.deepEqual(JSON.parse(kept['loose-lines']).nibs, { porto: [0, 1, 2] })
})

// ---- long chains
const HZ = 1 / 120
test('a multiplier has no lid: whoever holds on gets more, and gets it faster', () => {
  const s = new Score(),
    at = {}
  for (let t = 0; t < 60; t += HZ) {
    s.tick(HZ, { slide: true, speed: 30, beta: 0.55 }, true)
    at[s.mult] ??= t
  }
  assert.ok(s.mult > 60, `after a minute in the gold: ×${s.mult}`)
  assert.ok(at[10] > 8 && at[10] < 14, `×10 after ${at[10]} s`)
  assert.ok(at[20] - at[10] < at[10], 'the next ten come sooner')
  for (let i = 0; i < 1e4; i++) s.add(1, 1)
  assert.equal(s.mult, MOST)
})
test('a long chain survives a longer straight', () => {
  for (const [mult, secs] of [
    [2, 1.5],
    [12, 2.1],
    [40, 2.65]
  ]) {
    const s = new Score()
    s.add(100, mult - 1)
    let t = 0
    while (!s.tick(HZ, { slide: false, speed: 30, beta: 0 }, true)?.bank) t += HZ
    assert.ok(t > secs && t < secs + 0.2, `×${mult} waited ${t.toFixed(2)} s`)
  }
})
test('a wall ends a short chain and takes half of a long one, and one wall is one wall', async () => {
  const s = new Score()
  s.add(900, 3)
  assert.equal(s.smudge(), 900)
  assert.deepEqual([s.pts, s.mult], [0, 1])
  s.add(900, 23)
  assert.deepEqual(s.smudge(), { from: 24, to: 12 })
  s.add(1, 0.01)
  assert.deepEqual([s.pts, s.mult], [901, 12], 'and it goes on from there')
  assert.equal(s.smudge(true), 901, 'unless one has to be carried back to the road')
  const said = [],
    S = await open('ring', { mode: 'free', emit: (e, d) => said.push([e, d]) })
  go(S)
  on(S, 1)
  S.score.add(500, 23)
  for (let i = 0; i < 5; i++) S._smudge()
  assert.deepEqual(
    said.filter(([e]) => e === 'dent').map(([, d]) => d),
    [{ from: 24, to: 12 }]
  )
  S.dispose()
})
test('colour runs ahead while one is still sliding, every fifth step throws things in the air, and UNDO takes all of it back', async () => {
  const S = await open('ring', { mode: 'free' }),
    step = (m) => {
      Object.assign(S.score, { pts: 400, steps: m - 1, mult: m, idle: 0 })
      S._rise()
      return S.waves[S.waves.length - 1]
    }
  go(S)
  on(S, 2, bot(S))
  const c = S.car,
    p = S.road.at(62, 0, {})
  c.place(p.x, p.y, p.z, p.yaw) // the first stack of crates stands thirty metres ahead
  on(S, 0.1)
  const broken = S.solids.log.length
  assert.equal(step(2), undefined, 'the first steps are for the driver alone')
  assert.equal(step(4).boom, 0)
  const painted = S.painted
  on(S, 0.8)
  assert.ok(S.painted > painted, 'colour in front of the car')
  assert.equal(S.solids.log.length, broken, 'a step only paints')
  assert.ok(step(5).boom, 'and every fifth is a boom')
  assert.equal(step(30).boom, 3, 'a bigger one later on')
  on(S, 0.15)
  S._crests()
  const { value: K } = S.page.u.uCrestK
  assert.ok(K[0].x > 0.3, 'the town jumps')
  S.chase.rough = 0
  S._crests()
  assert.deepEqual([K[0].x, K[1].x], [0, 0], 'but not for those who have switched the shaking off')
  S.chase.rough = 1
  on(S, 1)
  assert.ok(S.solids.log.length > broken, 'crates are in the air')
  undo(S)
  assert.equal(S.solids.log.length, broken, 'and are back')
  assert.ok(S.waves.every((f) => f.t <= S.time) && S.floods.every((f) => f.t <= S.time), 'what has not happened runs nowhere')
  // the longer the chain, the more of it
  const L = [6, 12, 24, 36].map((m) => step(m)).map((f) => f.n * f.r)
  assert.ok(L[0] < L[1] && L[1] <= L[2] && L[2] <= L[3], L.map(Math.round).join(' '))
  S.dispose()
})
