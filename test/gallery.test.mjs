// The museum: the plan fits together, nobody gets out through a wall, every painting that may be entered can be, the guard puts everything back, and nothing is left on the graphics card.
// LONG=1: five minutes of a hooligan instead of twenty seconds, every lane of every painting, and every cloth.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blind, desk, REST, to } from './headless.mjs'
import { buildMap } from '../src/kit/world.js'
import { FIRST, loadMap, SHEETS } from '../src/maps/index.js'
import { FRIDGE, GROUND, HOME, LANE, MODES, PLACES, ROOMS, roomAt, SPOTS, survey } from '../src/maps/gallery/plan.js'
import { MOVES, WAKE } from '../src/maps/gallery/life.js'
import { hang, pages } from '../src/maps/gallery/wall.js'

/** A window's worth of paper: canvases that take every stroke, and pictures that are there at once. */
const pen = () =>
    new Proxy(
      {},
      {
        get: (o, k) =>
          o[k] ??
          (k === 'measureText'
            ? () => ({ width: 50 })
            : k === 'getImageData'
              ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(180) })
              : () => new Proxy({}, { get: () => () => {} })),
        set: (o, k, v) => ((o[k] = v), true)
      }
    ),
  kept = {}
globalThis.document = {
  createElement: () => ({ getContext: pen, style: {}, append() {}, toDataURL: () => 'data:image/jpeg;base64,' + 'x'.repeat(400) }),
  fonts: { load: async () => [] }
}
globalThis.Image = class {
  async decode() {}
}
globalThis.Path2D = class {}
globalThis.localStorage = {
  getItem: (k) => kept[k] ?? null,
  setItem(k, v) {
    if (v.length > 9000) throw new Error('full')
    kept[k] = v
  },
  removeItem: (k) => delete kept[k]
}
const { Hall } = await import('../src/maps/gallery/hall.js'),
  map = await loadMap('gallery'),
  LONG = !!process.env.LONG,
  built = buildMap(map).data
async function open(o = {}) {
  const told = [],
    S = new Hall(blind(), map, structuredClone(built), {
      mode: 'hub',
      quality: 1,
      sheets: FIRST,
      set: {},
      emit: (e, d) => told.push([e, d]),
      ...o
    })
  S.hero._stand()
  S.coated = true
  S.page.setSize(1280, 720, 1280, 720)
  S.lay()
  return { S, told }
}
const run = (S, secs, wheel = () => REST) => {
    for (let i = 0; i < secs * 60; i++) {
      S.frame(1 / 60, wheel(i), 16 / 9)
      if (i % 12 === 0) S.draw(1 / 60)
    }
  },
  put = (S, x, z, yaw, v = 0) => {
    const c = S.car
    c.place(x, S.ground.land(x, z), z, yaw)
    c.vx = Math.sin(yaw) * v
    c.vz = Math.cos(yaw) * v
  }

test('every painting hangs in its room, facing into it, with its lanes on the floor', () => {
  assert.ok(PLACES.length >= SHEETS.length, 'there is a place for every sheet')
  for (const { x, z, yaw, d, room } of SPOTS)
    for (const out of [0.5, d]) assert.equal(roomAt(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out), room)
  for (const p of [...PLACES, FRIDGE])
    for (const out of [1, LANE, LANE + 6]) {
      const x = p.x + Math.sin(p.yaw) * out,
        z = p.z + Math.cos(p.yaw) * out
      assert.equal(roomAt(x, z), p.room, `${out} m in front of the picture at ${p.x}, ${p.z}`)
    }
  assert.equal(roomAt(HOME.x, HOME.z), 'hall')
  for (const k in ROOMS) assert.ok(ROOMS[k].x1 > ROOMS[k].x0 && ROOMS[k].z1 > ROOMS[k].z0)
})
test('the hall is a session of its own kind: it changes these of its ways, and no other by accident', () => {
  const names = (C) => Object.getOwnPropertyNames(C.prototype),
    both = names(Hall).filter((n) => names(Object.getPrototypeOf(Hall)).includes(n))
  assert.deepEqual(
    both.sort(),
    'constructor scenes ready reset _step undo _safe _stand _rewind _rules _pop putBack _after putAway draw dispose'.split(' ').sort()
  )
})
test('the light of the house is brightest in front of the pictures', () => {
  const { x0, z0, w, h } = GROUND,
    light = survey(),
    at = (x, z) => light[((z - z0) * w + x - x0) * 4]
  assert.deepEqual(
    [built.x0, built.z0, built.nx * 64, built.nz * 64],
    [x0, z0, w, h],
    'the kit has laid the ground where the plan thinks it is'
  )
  assert.ok(at(0, 55) > at(0, 30) + 40 && at(0, 55) > at(-20, 5) + 40)
  assert.equal(at(-100, 0), 0, 'the garden is dark')
})
test('everything that moves has numbers at every moment, set off or not', () => {
  for (const [k, f] of Object.entries(MOVES))
    for (const since of [-1, 0, 0.3, 2, 5, 9, 25])
      for (const t of [100, 123.4, 260]) {
        const o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }
        f(
          t,
          since,
          {
            i: 3,
            a: 1,
            p: 1,
            s: 1,
            v: 0.3,
            yaw: 0.6,
            nod: 1,
            shake: 1,
            on: 1,
            stir: 0,
            woke: since < 0 ? -1 : t - since,
            x: 4,
            z: 20,
            lift: 0
          },
          o
        )
        assert.ok(Object.values(o).every(Number.isFinite), `${k} at ${since}`)
      }
})
test('straight ahead from where the car stands there is a way in, and the lane says how to drive it', async () => {
  const { S, told } = await open()
  let n = 0
  while (!told.some(([e]) => e === 'portal') && n++ < 400) S.frame(1 / 60, { ...REST, throttle: 1 }, 16 / 9)
  const [, d] = told.find(([e]) => e === 'portal')
  assert.equal(d.id, SHEETS[0])
  assert.ok(MODES.includes(d.mode))
  assert.ok(
    told.some(([e, q]) => e === 'near' && q?.id === d.id),
    'it was announced'
  )
  run(S, 1.5)
  await d.there
  S.dispose()
})
test('each of the four lanes in front of each open painting leads to its own way of driving', async () => {
  const { S, told } = await open({ sheets: [...SHEETS, 'fridge'], set: { nibs: { a: [0, 1, 2] } } })
  for (const door of S.doors.filter((d, i) => d.free && (LONG || i % 9 < 1)))
    for (let k = 0; k < 4; k++) {
      const { at, s, c } = door,
        x = ((k + 0.5) / 4 - 0.5) * at.w
      S.inside = S.out = null
      told.length = 0
      put(S, at.x + s * 9 + c * x, at.z + c * 9 - s * x, at.yaw + Math.PI, 8)
      for (let i = 0; i < 200 && !told.some(([e]) => e === 'portal'); i++) S.frame(1 / 60, { ...REST, throttle: 0.6 }, 16 / 9)
      const d = told.find(([e]) => e === 'portal')?.[1]
      assert.deepEqual([d?.id, d?.mode], [door.id, MODES[k]])
    }
  S.dispose()
})
test('a cloth gives and gives back; nobody gets through', async () => {
  const { S, told } = await open()
  for (const door of S.doors.filter((d) => !d.free && d.at !== FRIDGE).slice(0, LONG ? 9 : 1)) {
    const { at, s, c } = door
    put(S, at.x + s * 10, at.z + c * 10, at.yaw + Math.PI, 18)
    let near = 99
    for (let i = 0; i < 240; i++) {
      S.frame(1 / 60, { ...REST, throttle: 1 }, 16 / 9)
      near = Math.min(near, S._seen(door, S.car)[1])
    }
    assert.ok(near > -0.6 && near < 2.6, `the cloth at ${at.x}, ${at.z} was touched but not passed: ${near.toFixed(2)}`)
  }
  assert.ok(!told.some(([e]) => e === 'portal'))
  S.dispose()
})
test('a painting that is new is unveiled when somebody comes near, once', async () => {
  const place = PLACES.findIndex((p) => p.room === 'corridor'),
    list = [...SHEETS]
  while (SHEETS.length <= place) SHEETS.push(list[0]) // as if there were more sheets
  const set = { seen: {} },
    { S, told } = await open({ set, sheets: [...SHEETS] }),
    door = S.doors[place],
    { at, s, c } = door
  assert.ok(door.veil && !door.free)
  put(S, at.x + s * 24, at.z + c * 24, at.yaw + Math.PI, 14)
  for (let i = 0; i < 300 && !told.some(([e]) => e === 'portal'); i++) S.frame(1 / 60, { ...REST, throttle: 1 }, 16 / 9)
  assert.ok(
    told.some(([e, d]) => e === 'portal' && d.id === door.id),
    'the cloth was off in time'
  )
  assert.equal(told.filter(([e, d]) => e === 'unveil' && d.id === door.id).length, 1)
  S.dispose()
  const again = (await open({ set, sheets: [...SHEETS] })).S
  assert.equal(again.doors[place].veil, null)
  again.dispose()
  SHEETS.length = list.length
})
test('the car comes back out of the painting it went into', async () => {
  const { S } = await open({ from: SHEETS[1] }),
    { at, s, c } = S.doors[1]
  run(S, 2.5)
  const out = (S.car.x - at.x) * s + (S.car.z - at.z) * c
  assert.ok(out > 4, 'it stands in the room')
  assert.equal(roomAt(S.car.x, S.car.z), 'hall')
  assert.equal(S.out, null)
  S.dispose()
})
test('a hooligan: always in the house, the guard wakes, and puts back every single thing', async () => {
  const { S, told } = await open(),
    D = S.data.solids,
    fresh = S.data.tex.slice()
  S._enter = (door) => put(S, door.at.x + door.s * 14, door.at.z + door.c * 14, door.at.yaw + 0.4)
  let seed = 5,
    goal = [0, 0],
    lost = 0
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  run(S, LONG ? 300 : 20, (i) => {
    if (i % 240 === 0) {
      const k = 1 + Math.floor(r() * (S.data.objects - 1))
      goal = [D[k * 16], D[k * 16 + 1]]
      if (i % 960 === 0) {
        const room = ROOMS[Object.keys(ROOMS)[(i / 960) % 9]]
        put(S, (room.x0 + room.x1) / 2, (room.z0 + room.z1) / 2 + 3, r() * 6, 5)
      }
    }
    if (!roomAt(S.car.x, S.car.z, 2.5)) lost++
    return { ...to(S, ...goal, 19), hand: r() < 0.1 }
  })
  assert.ok(lost < 60, `outside for ${lost} frames`)
  if (LONG) assert.ok(S.watch.times >= 1, 'he woke up')
  assert.ok(told.some(([e, d]) => e === 'pop' && d.text))
  // a little help, if it was not enough to wake him; and then peace and quiet, until he has sat down again
  while (S.watch.woken >= 0 || S.solids.log.length) {
    if (S.watch.woken < 0)
      for (let i = 1; i < S.data.objects && S.solids.log.length < 24; i++)
        if (D[i * 16 + 11] & 1 && D[i * 16 + 7] < 9) S.solids.smash(i, S.time, [0, 0, 0], [1, 2, 1])
    run(S, WAKE.sit + 0.5)
  }
  assert.ok(S.watch.times >= 1)
  for (let i = 1; i < S.data.objects; i++) {
    assert.equal(S.solids.broken[i], 0)
    const o = i * 24
    if (S.data.tex[o + 3] === 0) assert.deepEqual([...S.data.tex.subarray(o, o + 3)], [...fresh.subarray(o, o + 3)])
    else assert.equal(S.data.tex[o + 3], 2, 'only what the clock moves is anywhere else')
  }
  S.dispose()
})
test('UNDO: one stands where one stood, as often as one likes', async () => {
  const { S } = await open()
  for (let k = 0; k < (LONG ? 5 : 2); k++) {
    put(S, 40, 28, 1.2, 9)
    run(S, 1)
    const { x, z } = S.car,
      t = S.time
    run(S, 4, () => ({ ...REST, throttle: 0.4, steer: 0.4 }))
    assert.ok(S.undo())
    while (S.phase === 'rewind') S.frame(1 / 60, REST, 16 / 9)
    assert.ok(S.time < t + 1.6)
    assert.ok(Math.hypot(S.car.x - x, S.car.z - z) < 12, 'not on the other side of the house')
    assert.equal(roomAt(S.car.x, S.car.z), 'west')
  }
  S.dispose()
})
test('places on the floor: they are announced, and whoever comes to rest there is taken along, once', async () => {
  const { S, told } = await open(),
    of = (e) => told.filter(([n]) => n === e)
  for (const { place, event, x, z, d, yaw } of SPOTS) {
    told.length = 0
    put(S, x + Math.sin(yaw) * (d + 7), z + Math.cos(yaw) * (d + 7), yaw + Math.PI, 7)
    for (let i = 0; i < 400; i++) S.frame(1 / 60, { ...REST, throttle: of(event).length ? 0 : 0.3 }, 16 / 9)
    assert.ok(
      of('near').some(([, q]) => q?.place === place && q.d > 0),
      place + ' was announced'
    )
    assert.equal(of(event).length, 1, event)
  }
  S.dispose()
})
test('a painting can hang in another sky, and that is the one it leads into', async () => {
  const { S, told } = await open({ skies: { [SHEETS[0]]: 'night', [SHEETS[1]]: 'plain' }, two: true }),
    into = (k) => {
      const { at, s, c } = S.doors[k]
      S.inside = S.out = S.near = null
      told.length = 0
      put(S, at.x + s * 9, at.z + c * 9, at.yaw + Math.PI, 8)
      for (let i = 0; i < 200 && !told.some(([e]) => e === 'portal'); i++) S.frame(1 / 60, { ...REST, throttle: 0.6 }, 16 / 9)
      const said = (e) => told.find(([n, d]) => n === e && d)?.[1]
      return [said('near')?.mood, said('portal')?.mood, said('portal')?.two]
    }
  assert.deepEqual(into(0), ['night', 'night', true])
  assert.deepEqual(into(1), [null, null, true], 'plain is no sky of its own')
  S.sky(SHEETS[0], 'rain')
  S.two = false
  assert.deepEqual(into(0), ['rain', 'rain', false])
  S.sky('nowhere', 'rain')
  S.dispose()
})
test('whoever comes back sees the sky he was under, and then the next one', async () => {
  const { S } = await open({ from: SHEETS[1], was: 'snow', skies: { [SHEETS[1]]: 'evening' } }),
    door = S.doors[1],
    hung = []
  door.window.show = async (id, mood) => void hung.push([id, mood])
  assert.ok(door.next)
  run(S, 3)
  assert.deepEqual(hung, [[SHEETS[1], 'evening']])
  S.dispose()
  const garage = (await open({ from: 'garage' })).S
  assert.equal(roomAt(garage.car.x, garage.car.z), 'east')
  garage.dispose()
})
test('behind the title the reader strolls through the hall, from where its picture was painted; then he is led to the car', async () => {
  const { S } = await open({ walk: true }),
    { from } = S.data.spots.hero,
    eye = S.cam.position,
    away = (x, y, z) => Math.hypot(eye.x - x, eye.y - y, eye.z - z)
  S.tour = true
  S.frame(1 / 60, REST, 16 / 9)
  assert.ok(away(...from) < 0.1, 'the picture becomes the hall without a jump')
  for (let i = 0; i < 80; i++) {
    const { x, y, z } = eye.clone()
    for (let k = 0; k < 20; k++) S._after(0.05, 16 / 9)
    assert.equal(roomAt(eye.x, eye.z), 'hall')
    assert.ok(away(x, y, z) < 4, 'nobody runs in a museum')
  }
  S.tour = false
  for (let i = 0; i < 30; i++) S._after(0.05, 16 / 9)
  assert.ok(away(S.car.x, S.car.y, S.car.z) < 12)
  S.dispose()
})
test('whoever is leaving by another door is not taken into a painting on the way', async () => {
  const { S, told } = await open(),
    { at, s, c } = S.doors[0]
  put(S, at.x + s * 12, at.z + c * 12, at.yaw + Math.PI, 9)
  S.done = true
  run(S, 3, () => ({ ...REST, throttle: 1 }))
  assert.ok(S.car.speed < 1, 'the car is left where it stands')
  assert.deepEqual(
    told.filter(([e]) => /near|portal|studio|garage/.test(e)),
    []
  )
  S.dispose()
})
test('a sheet that cannot be opened gives the car back', async () => {
  const { S } = await open()
  S._enter(S.doors[2], 0, 1)
  run(S, 1.2)
  S.refuse(S.doors[2].id)
  run(S, 2.5)
  assert.equal(S.inside, null)
  assert.equal(roomAt(S.car.x, S.car.z), 'hall')
  S.dispose()
})
test('nothing stays on the graphics card when the hall is left', async () => {
  const { S } = await open()
  const left = new Set([
    ...S.pictures.textures,
    S.page.u.uLight.value,
    ...S.pictures.meshes.map((m) => m.geometry),
    ...S.pictures.materials
  ])
  for (const x of left) x.addEventListener('dispose', () => left.delete(x))
  assert.ok(left.size > 10)
  S.dispose()
  assert.equal(left.size, 0)
})
test('your own wall holds a dozen: what was kept stays longest, and a full browser costs pictures, not the game', () => {
  const canvas = document.createElement('canvas')
  localStorage.removeItem('loose-lines-wall')
  for (let i = 1; i <= 15; i++) hang(canvas, { page: i, id: 'porto', mode: 'race', stamp: 1, kept: i === 2 })
  let on = pages()
  assert.equal(on.length, 12)
  assert.equal(on[0].page, 15, 'newest first')
  assert.ok(on.some((p) => p.page === 2 && p.kept))
  hang(canvas, { page: 15, id: 'porto', mode: 'race', stamp: 1, kept: true })
  on = pages()
  assert.equal(on.length, 12)
  assert.ok(on[0].kept, 'the same drawing hangs only once')
  canvas.toDataURL = () => 'data:image/jpeg;base64,' + 'x'.repeat(2500)
  for (let i = 16; i < 20; i++) hang(canvas, { page: i, id: 'sumi', mode: 'free', stamp: 0 })
  assert.equal(pages()[0].page, 19)
})
test('through a painting nothing is folded up: not the museum on the way in, and not the sheet on the way out', async () => {
  const { game } = await desk(),
    { enter, leave } = await import('../src/maps/gallery/door.js'),
    make = () => ({
      ...pen(),
      getContext: pen,
      style: {},
      append() {},
      remove() {},
      animate: () => ({ finished: Promise.resolve(), pause() {} }),
      toDataURL: () => ''
    })
  Object.assign(document, { createElement: make, getElementById: () => ({ after() {} }), fonts: { load: async () => [] } })
  game.gl.getRenderTarget = () => null
  let folded = 0
  const fold = game.putAway.bind(game)
  game.putAway = () => {
    folded++
    return fold()
  }
  await enter(game, { id: 'studio', mode: 'free', there: Promise.resolve() })
  assert.deepEqual([game.session.map.id, game.session.mode, game.via], ['studio', 'free', 'studio'])
  await leave(game)
  assert.deepEqual([game.session.map.id, game.session.mode, game.via], ['gallery', 'hub', null])
  assert.equal(folded, 0)
  // and a sheet that breaks while it is being opened leads back into the museum
  const open = game.open.bind(game)
  game.open = (id, ...o) => (id === 'studio' ? Promise.reject(new Error('torn')) : open(id, ...o))
  const loud = console.error
  console.error = () => {}
  await enter(game, { id: 'studio', mode: 'free', there: Promise.resolve() })
  console.error = loud
  assert.deepEqual([game.session.map.id, game.via], ['gallery', null])
  game.cancel()
})
