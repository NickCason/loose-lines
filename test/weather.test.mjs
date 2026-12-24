// Light and weather: everything follows from the clock and a few written notes, so it must be the same forwards, backwards and twice; and a sheet without a mood must not notice that there are any.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blind, drive, REST } from './headless.mjs'
import { Forecast, gust, KEYS, lag } from '../src/weather/forecast.js'
import { dress } from '../src/weather/moods.js'
import { costume, Weather } from '../src/weather/index.js'
import { overlay } from '../src/weather/style.js'
import { find } from '../src/weather/lights.js'
import { festa } from '../src/weather/build.js'
import { packTrack, unpackTrack } from '../src/core/pack.js'
import { buildMap } from '../src/kit/world.js'
import { sheetOf } from '../src/maps/drawn/daily.js'
import { Page } from '../src/ink/page.js'
import { Flip } from '../src/race/replay.js'
import { Session } from '../src/race/session.js'
import * as LIST from '../src/maps/list.js'

globalThis.localStorage ??= { getItem: () => null, setItem() {} }
/** A ring road, a lap of ten seconds, with one house that has a window and a lantern on a string. */
const ring = {
    id: 'ring',
    name: 'Ring',
    seed: 3,
    start: 0,
    bounds: [-128, -128, 128, 128],
    road: Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 45, Math.sin((i * Math.PI) / 4) * 45, 0, 12, 0, 'asphalt']),
    theme: { medium: 0, sun: [0.4, 0.8, 0.2], surf: { asphalt: 0x111111 } },
    build(w) {
      w.beside(30, 1, 5, (g) => {
        const house = g.object({ kind: 'stone', name: 'house' }, () => {
          g.box(0, 0, 0, 6, 5, 5, 0xddccaa)
          g.material('window', () => g.quad([-0.5, 1, 2.6], [0.5, 1, 2.6], [0.5, 2.4, 2.6], [-0.5, 2.4, 2.6], 0x333344, { shard: 9 }))
        })
        g.object({ kind: 'paper', on: house, solid: false, name: 'lantern' }, () =>
          g.material('lamp', () => g.box(0, 5, 6, 0.6, 0.7, 0.6, 0xff8833, { lines: false }))
        )
      })
    },
    moods: {
      night: { name: 'Night', line: '.', night: 1, wet: 0.5, theme: { ink: 0x101020, surf: { cobble: 0x222222 } } },
      rain: { name: 'Rain', line: '.', rain: 0.8 },
      snow: { name: 'Snow', line: '.', snow: 1 },
      feast: { name: 'Feast', line: '.', night: 1, fireworks: 1 },
      late: {
        name: 'Late',
        line: '.',
        theme: { paper: 0x000000, sun: [1, 0.1, 0] },
        plan: [{ wind: 0.2 }, { lap: 2, over: 4, dress: 1, rain: 1, lightning: 1 }, { lap: 3, over: 2, rain: 0 }]
      }
    }
  },
  /** A session on it, in a mood. */
  open = (mood, opt = {}) => {
    const map = dress(ring, mood),
      S = new Session({ ...blind(), getRenderTarget: () => null }, map, buildMap(map).data, {
        quality: 1,
        rivals: 0,
        weather: map.mood && Weather,
        ...opt
      })
    S.hero._stand()
    S.skip = true
    S.page.setSize(640, 360, 640, 360)
    return S
  },
  bot = (S) => (dt) => S.bots[0].step(dt),
  shaders = (S) =>
    [S.page.matFill, S.page.matLine, S.page.matGround, S.page.matRoad, S.page.matSky, S.page.matPage].map(
      (m) => m.vertexShader + m.fragmentShader + JSON.stringify(m.defines)
    )

test('without a mood a sheet is left alone', () => {
  assert.equal(dress(ring), ring)
  assert.equal(dress(ring, 'plain'), ring)
  const S = open()
  assert.equal(S.weather, null)
  assert.equal(S.page.ink, null)
  for (const s of shaders(S)) assert.doesNotMatch(s, /uBack|uWet|uDark|uSnow/)
  assert.ok(
    shaders(open('night')).every((s) => /uWet/.test(s)),
    'and with one the shaders do know'
  )
})

test('a mood is laid over the theme, colour by colour', () => {
  const m = dress(ring, 'night')
  assert.equal(m.theme.ink, 0x101020)
  assert.equal(m.theme.surf.asphalt, 0x111111)
  assert.equal(m.theme.surf.cobble, 0x222222)
  assert.equal(m.mood.id, 'night')
  assert.equal(dress({ ...ring, today: 'rain' }).mood.id, 'rain', 'a map can say how it opens')
  assert.equal(dress({ ...ring, today: 'rain' }, 'night').mood.id, 'night')
  assert.equal(dress({ ...ring, today: 'rain' }, 'plain').mood, undefined)
  assert.deepEqual(dress(ring, 'late').theme.sun, ring.theme.sun, 'shadows are drawn once, so weather that comes later cannot move the sun')
})

test('a sheet with a style of its own keeps it: a colour for its ink is a colour for its pen, and what it brings as last comes last', () => {
  const style = { roadEnd: 'o.a = .1;', groundEnd: 'o.a = .2;', last: { roadEnd: 'o.a = .3;' } },
    own = { ...ring, theme: { ...ring.theme, ink: style, pen: 0x222222 }, moods: { ...ring.moods } },
    T = dress(own, 'night').theme
  assert.equal(T.ink, style)
  assert.equal(T.pen, 0x101020)
  const both = overlay(style, { snow: { roadEnd: 'SNOW;', groundEnd: 'SNOW;' } }, { defines: {}, uniforms: () => ({}) })
  assert.deepEqual([both.roadEnd, both.groundEnd], ['SNOW;\no.a = .3;', 'o.a = .2;\nSNOW;'])
})
test('what stays the same stays the same', () => {
  const F = new Forecast({ rain: 0.6, snow: 0.3 })
  for (const t of [-5, 0, 100, 1e4]) {
    assert.equal(F.at('rain', t), 0.6)
    assert.equal(F.wet(t), 0.6)
    assert.equal(F.at('flakes', t), 0.3)
    assert.equal(F.at('dress', t), 1)
  }
  assert.deepEqual(
    KEYS.filter((k) => F.ever(k)),
    ['dress', 'rain', 'snow', 'flakes']
  )
})

test('a plan: weather that arrives, leaves, and leaves traces', () => {
  const F = new Forecast(ring.moods.late)
  assert.equal(F.at('wind', 0), 0.2, 'already before the start')
  F.go(100)
  assert.equal(F.at('rain', 130), 0, 'its lap has not come')
  F.lap(2, 140)
  assert.equal(F.at('rain', 140), 0)
  assert.equal(F.at('rain', 145), 1)
  let last = 0
  for (let t = 139; t < 146; t += 0.05) {
    const v = F.at('rain', t)
    assert.ok(v >= last && v - last < 0.03, 'it comes gently')
    last = v
  }
  assert.equal(F.wet(141), 0, 'paper is not wet at once')
  assert.ok(F.wet(155) > 0.95)
  F.lap(3, 170)
  assert.equal(F.at('rain', 173), 0)
  assert.ok(F.wet(180) > 0.5 && F.wet(180) < F.wet(174), 'it dries slowly')
  assert.equal(F.wet(230), 0)
  assert.ok(F.stain(230) > 0.99, 'but what has run stays run')
  F.rewind(150)
  assert.equal(F.at('rain', 173), 1, 'after an UNDO lap 3 never began')
  F.rewind(120)
  assert.equal(F.at('rain', 173), 0)
})

test('flashes: the same every time, and far enough apart for everybody', () => {
  const F = new Forecast({ lightning: 1 }),
    all = () => {
      const out = []
      for (let t = 100, n = 0; n < 120 * 400; n++, t = 100 + n / 120) {
        const f = F.flash(t - 1 / 120, t)
        if (f) out.push(f)
      }
      return out
    }
  F.go(100)
  const a = all()
  assert.ok(a.length > 25, `${a.length} in 400 seconds`)
  assert.deepEqual(all(), a)
  // each blinks twice; never more than two in any second
  for (let i = 1; i < a.length; i++) assert.ok(a[i].t - a[i - 1].t > 1.3, 'no two flashes within a second')
  assert.ok(lag(340) === 1 && lag(1700) === 5, 'thunder comes later from farther away')
})

test('gusts are never the wrong way round', () => {
  for (let t = 0; t < 500; t += 0.1) assert.ok(gust(t, 1) >= 0 && gust(t, 1) < 2)
  assert.equal(gust(33, 0), 0)
})

test('every window and lamp of a map is found, and nothing else', () => {
  const { list, glass } = find(buildMap(ring).data)
  assert.equal(list.length, 2)
  const [win] = list.filter((l) => !l.lamp),
    [lamp] = list.filter((l) => l.lamp)
  assert.ok(Math.abs(win.w - 0.5) < 0.01 && Math.abs(win.h - 0.7) < 0.01)
  assert.ok(Math.hypot(win.nx, win.nz) > 0.99, 'a window looks somewhere')
  assert.ok(lamp.r > 0.9 && lamp.b < 0.3 && lamp.power > 0.2)
  assert.equal(
    glass.filter(Boolean).reduce((n, g) => n + g.index.length / 3, 0),
    2 + 10,
    'two triangles of glass, ten of a lantern without a floor'
  )
})

test('rain and snow reach the road, and the road tells the tyres', () => {
  for (const [mood, key, much] of [
    ['rain', 'wet', 0.8],
    ['snow', 'snow', 1]
  ]) {
    const S = open(mood)
    drive(S, 3, bot(S))
    assert.equal(S.ground[key], much)
    assert.ok(S.ground.hold < 1)
  }
})

test('the same drive in the rain twice is the same drive', () => {
  const run = () => {
    const S = open('late')
    drive(S, 26, bot(S))
    return [S.car.x, S.car.z, S.ground.wet, S.weather.sky.laps.length, S.weather.parts.find((p) => p.log)?.log.length]
  }
  const a = run()
  assert.ok(a[2] > 0 && a[3] >= 1, 'the storm has come')
  assert.deepEqual(run(), a)
})

test('tracks in the snow: written down while driving, forgotten by UNDO', () => {
  const S = open('snow')
  drive(S, 9, bot(S))
  const T = S.weather.parts.find((p) => p.tracks).tracks,
    n = T.n
  assert.ok(n > 60, `${n} pieces`)
  const before = T.at.array.slice(0, 64)
  assert.ok(S.undo())
  while (S.phase === 'rewind') S.frame(1 / 60, REST, 1.6)
  assert.ok(T.n < n - 10, 'the last seconds are gone')
  assert.deepEqual(T.at.array.slice(0, 64), before, 'and the first are not')
  assert.ok(T._when(T.n - 1) <= S.time - S.weather.sky.t0 + 1e-3)
  const kept = T.n
  drive(S, S.time - S.tape.t0 + 2, bot(S))
  assert.ok(T.n > kept + 10, 'and it goes on from there')
  S.reset()
  assert.equal(T.n, 0)
})

test('whoever has switched the shaking off is spared the flashes', () => {
  const S = open('late')
  drive(S, 14, bot(S))
  const L = S.weather.parts.find((p) => p.log)
  L._strike({ t: S.time, far: 300, side: 0, seed: 1 })
  const U = S.page.u.uFlash.value
  S.time += 0.01
  S.draw(0)
  assert.ok(U.x > 0.9)
  S.chase.rough = 0
  S.draw(0)
  assert.equal(U.x, 0)
  assert.equal(U.z, 0)
  assert.ok(L.mesh.visible, 'the stroke itself is still there')
})

test('fireworks: when there is something to celebrate, and the same ones after UNDO', () => {
  const up = (S) => S.weather.parts.find((p) => p.constructor.name === 'Fireworks').log,
    since = (S, e) => e.t - S.weather.sky.t0
  const early = open('feast', { laps: 3 })
  drive(early, 8, bot(early))
  assert.equal(up(early).length, 0, 'not on the first of three laps')
  const roam = open('feast', { mode: 'free' })
  drive(roam, 45, bot(roam))
  assert.ok(up(roam).length > 3, 'for whoever only drives about, a few')
  for (const e of up(roam)) assert.ok(since(roam, e) > 12 && since(roam, e) < 25, 'and then a rest')
  const S = open('feast', { laps: 1 })
  drive(S, 9, bot(S))
  const first = new Map(up(S).map((e) => [e.seed, e.t]))
  assert.ok(first.size > 3, 'the last lap')
  assert.ok(S.undo())
  while (S.phase === 'rewind') S.frame(1 / 60, REST, 1.6)
  assert.ok(up(S).length < first.size, 'UNDO takes the last ones back')
  drive(S, 9, bot(S))
  for (const [seed, t] of first)
    assert.ok(Math.abs(up(S).find((e) => e.seed === seed).t - t) < 0.02, 'and they come again when they are due')
})

test('the flip-book: the same moment is the same weather, from whichever side one comes', () => {
  for (const [mood, secs, laps] of [
    ['late', 27, 3],
    ['snow', 12, 3],
    ['feast', 12, 1]
  ]) {
    const S = open(mood, { laps })
    drive(S, secs, bot(S))
    const F = (S.flip = new Flip(S)),
      U = S.page.u,
      W = S.weather,
      look = (t) => {
        F.t = t
        F.frame(0, 16 / 9)
        return JSON.stringify([
          U.uTime.value,
          ...[U.uWet, U.uDark, U.uFlash, U.uSnow, U.uBursts].map((u) => u.value),
          U.uBurst.value.slice(0, U.uBursts.value),
          W.all.map((m) => [m.visible, m.visible && m.geometry.instanceCount]),
          W.parts.map((p) => p.tracks?.shown)
        ])
      }
    F.playing = false
    for (const back of [1.3, 4, 6.5]) {
      const t = F.to - back,
        now = look(t)
      look(t + 0.9)
      assert.equal(look(t), now, `${mood}: turning back`)
      look(t - 2)
      assert.equal(look(t), now, `${mood}: turning on`)
    }
    F.close()
    S.flip = null
    S.dispose()
  }
})

test('every shader of the weather is translated with the rest, before anybody drives', () => {
  for (const mood of ['night', 'rain', 'snow', 'late', 'feast']) {
    const S = open(mood),
      known = new Set(),
      own = new Set(),
      seen = new Set([S, S.page, S.map, S.data, S.road, S.ground, S.cars])
    for (const s of S.scenes()) s.traverse((o) => o.material && known.add(o.material))
    const walk = (o) => {
      if (!o || typeof o !== 'object' || seen.has(o) || ArrayBuffer.isView(o)) return
      seen.add(o)
      if (o.isMaterial) own.add(o)
      else for (const v of Object.values(o)) walk(v)
    }
    walk(S.weather)
    assert.ok(own.size > 0, mood)
    for (const m of own) assert.ok(known.has(m), `${mood}: ${m.vertexShader.slice(-90)}`)
    S.dispose()
  }
})

test('what is heard: rain while it rains, gutters when it has stopped, tyres only while they roll', () => {
  const S = open('late'),
    W = S.weather,
    heard = (t) => {
      const all = {}
      W.hear({ loop: (k, v) => (all[k] = v) }, t)
      return all
    }
  drive(S, 3, bot(S))
  assert.ok(!heard(S.time).rain && !heard(S.time).drip, 'nothing yet')
  W.sky.lap(2, 100)
  assert.ok(heard(109).rain > 0.9 && heard(109).hiss > 0 && !heard(109).drip)
  W.sky.lap(3, 110)
  const after = [114, 125, 140].map((t) => heard(t).drip ?? 0)
  assert.ok(after[0] > 0.5 && after[0] > after[1] && after[1] > after[2], after.join())
  assert.ok(!heard(114).rain)
  S.v[0].speed = S.v[0].fwd = 0
  assert.ok(!heard(114).hiss)
})

test('what is rehearsed while a sheet is still being built are the shaders it will have', () => {
  for (const mood of ['night', 'rain', 'snow', 'late']) {
    const S = open(mood),
      P = new Page(blind(), S.data, costume(dress(ring, mood)).theme, { quality: 1 }),
      text = (page) =>
        [page.matFill, page.matRoad, page.finalScene.children[0].material].map(
          (m) => m.vertexShader + m.fragmentShader + JSON.stringify(m.defines)
        )
    assert.deepEqual(text(P), text(S.page), mood)
    P.dispose()
    S.dispose()
  }
})

test('the page only asks the wash if there is one', () => {
  for (const mood of ['night', 'rain', 'snow', 'late']) {
    const S = open(mood),
      asks = S.page.finalScene.children[0].material.fragmentShader.includes('uLeft')
    assert.equal(asks, !!S.weather.wash, mood)
    S.dispose()
  }
})

test('lantern strings keep clear of the start, of bridges and of whoever flies', async () => {
  for (const key of ['2026-12-23', '2026-12-26']) {
    const map = await LIST.find(packTrack({ ...unpackTrack(sheetOf(key).id), style: 0, mood: 2 }))
    let hung, W
    buildMap({
      ...map,
      build(w) {
        map.build(w)
        W = w
        hung = festa(w)
      }
    })
    const R = W.road,
      apart = (a, b) => Math.abs(((((a - b) % R.length) + R.length * 1.5) % R.length) - R.length / 2)
    assert.ok(hung.length >= 9 && hung.length <= 30, `${key}: ${hung.length} strings`)
    for (const s of hung) {
      const i = Math.round(s / R.ds) % R.n
      assert.ok(apart(s, map.start) >= 14, `${key}: over the start`)
      assert.ok(!W._bridge(i), `${key}: on a bridge`)
      for (let k = 0; k < R.n; k++)
        if (R.y[(k + 6) % R.n] - R.y[k] > 0.13 * 6 * R.ds) assert.ok(apart(k * R.ds, s) > 56, `${key}: over a jump`)
    }
  }
})

test('nothing stays behind on the graphics card', () => {
  for (const mood of ['night', 'rain', 'snow', 'late']) {
    const S = open(mood)
    drive(S, 1.5, bot(S))
    const W = S.weather,
      left = new Set()
    const watch = (o) => {
      for (const x of [o.geometry, o.material]) {
        if (!x) continue
        left.add(x)
        x.addEventListener('dispose', () => left.delete(x))
      }
    }
    for (const p of W.parts) for (const k of ['scene', 'floor']) p[k]?.traverse(watch)
    W.wash?.scene.traverse(watch)
    const over = S.over.children.filter((m) => m !== S.puffs.mesh)
    over.forEach(watch)
    assert.ok(left.size > 0)
    S.dispose()
    assert.equal(left.size, 0, `${mood}: ${left.size} things not freed`)
    for (const m of over) if (m.material.fragmentShader?.includes('gloom')) assert.ok(!S.over.children.includes(m))
  }
})

test('every mood of every sheet has a name, a sentence and a sheet to go with it', async () => {
  for (const id of ['porto', 'sumi', 'works', 'fridge']) {
    const map = await LIST.find(id)
    assert.ok(Object.keys(map.moods || {}).length, id)
    for (const [k, m] of Object.entries(map.moods)) {
      assert.ok(m.name && m.line && m.line.length < 70, `${id}: ${k}`)
      assert.ok(
        KEYS.some((key) => new Forecast(m).ever(key) && key !== 'dress'),
        `${id}: ${k} does something`
      )
    }
  }
})
