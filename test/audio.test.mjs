// Sound, tested as numbers: the engine's DSP runs here in Node, the one-shots are plain functions, the music is files on disk.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { GameAudio } from '../src/audio/index.js'
import { bake, NAMES, variants } from '../src/audio/foley.js'

const SR = 48000
let Car
globalThis.sampleRate = SR
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = {}
  }
}
globalThis.registerProcessor = (_, c) => {
  Car = c
}
await import('../src/audio/engine.worklet.js')

function run(seconds, state) {
  // mono, first half second dropped
  const car = new Car(),
    p = {},
    out = []
  for (const d of Car.parameterDescriptors) p[d.name] = [d.defaultValue]
  for (let b = 0; b < (seconds * SR) / 128; b++) {
    Object.entries(typeof state === 'function' ? state((b * 128) / SR) : state).forEach(([k, v]) => {
      p[k][0] = v
    })
    const L = new Float32Array(128),
      R = new Float32Array(128)
    car.process([[]], [[L, R]], p)
    if (b * 128 > SR / 2) for (let i = 0; i < 128; i++) out.push((L[i] + R[i]) / 2)
  }
  return out
}
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length),
  db = (v) => 20 * Math.log10(v + 1e-12)
const level = (x, hz) => {
  let a = 0,
    b = 0
  for (let i = 0; i < x.length; i++) {
    const w = 0.5 - 0.5 * Math.cos((6.28318 * i) / x.length),
      t = (6.283185307 * hz * i) / SR
    a += w * x[i] * Math.cos(t)
    b += w * x[i] * Math.sin(t)
  }
  return (Math.hypot(a, b) * 4) / x.length
}
const peakNear = (x, hz, spread = 0.12) => {
  let best = 0,
    at = 0
  for (let f = hz * (1 - spread); f < hz * (1 + spread); f += hz * 0.004) {
    const v = level(x, f)
    if (v > best) {
      best = v
      at = f
    }
  }
  return at
}
const firing = (rpm) => (900 + 6400 * rpm) / 15 // four bangs a turn

const on = (r) => ({ rpm: r, thr: 1, load: 1, gear: 3 }),
  off = (r) => ({ rpm: r, thr: 0, load: -1, gear: 3 })

test('engine pitch follows the revs', () => {
  for (const r of [0.2, 0.5, 0.9]) {
    const want = firing(r),
      got = peakNear(run(1.5, on(r)), want)
    assert.ok(Math.abs(got / want - 1) < 0.015, `${r}: ${got} for ${want}`)
  }
})
test('lifting off is quieter and changes the note: a clear step, not a cliff', () => {
  const x = run(5, (t) => (t < 3 ? { ...on(0.6), speed: 30 } : { ...off(0.6), speed: 30 })),
    a = x.slice(1.5 * SR, 2.4 * SR),
    b = x.slice(2.9 * SR, 3.8 * SR),
    f = firing(0.6),
    step = db(rms(a)) - db(rms(b)),
    high = (y) => level(y, peakNear(y, f, 0.02)) / level(y, peakNear(y, f / 2, 0.02))
  assert.ok(step > 2 && step < 9, `${step} dB`)
  assert.ok(high(a) > 1.4 * high(b), `the high note goes first: ${high(a)} ${high(b)}`)
})
test('it is kind to the ears: little between 2 and 5 kHz, nothing shrill at high revs', () => {
  const share = (x) => {
    let hi = 0,
      all = 0
    for (let f = 60; f < 8000; f *= 1.05) {
      const v = level(x, f) ** 2 * f
      all += v
      if (f > 2000 && f < 5000) hi += v
    }
    return 10 * Math.log10(hi / all)
  }
  for (const r of [0.5, 0.95]) assert.ok(share(run(1.2, on(r)).slice(0, 24000)) < -15, 'at ' + r)
})
test('a straight is quieter than a slide, and the groan comes before the slide', () => {
  const road = { ...on(0.75), speed: 35 },
    late = (x) => x.slice(-SR),
    flat = db(rms(late(run(6, road)))),
    slide = db(rms(late(run(6, { ...road, slip: 0.6, drift: 0.6, edge: 1.3 })))),
    brink = db(rms(late(run(6, { ...road, edge: 1 }))))
  assert.ok(slide - flat > 2, `slide ${slide} straight ${flat}`)
  assert.ok(brink - flat > 1, `brink ${brink} straight ${flat}`)
})
test('slow motion drops the engine an octave', () => {
  const want = firing(0.6) / 2,
    got = peakNear(run(2.5, { ...on(0.6), time: 0.3 }), want)
  assert.ok(Math.abs(got / want - 1) < 0.02, `${got} for ${want}`)
})
test('nothing blows up, whatever the game sends', () => {
  let t = 0
  const x = run(6, () => {
    t++
    const q = (k) => Math.abs(Math.sin(t * k))
    return {
      rpm: q(0.011) * 1.05,
      thr: q(0.07),
      load: q(0.05) * 2 - 1,
      gear: t % 8,
      speed: q(0.003) * 90,
      slip: q(0.02),
      drift: q(0.01),
      ground: t % 90 < 80 ? 1 : 0,
      surf: Math.floor(t / 60) % 7,
      boost: q(0.004),
      scrape: q(0.03),
      time: [1, 0.3, 1, -1.5, 0, 1][Math.floor(t / 150) % 6],
      cam: q(0.01),
      edge: q(0.017) * 1.5,
      gold: q(0.013),
      duck: q(0.019),
      g0: 0.15,
      r0: 14 * q(0.02)
    }
  })
  assert.ok(x.every(Number.isFinite))
  assert.ok(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < 1.6)
})
test('pause is silence, and a stopped car makes no tyre noise', () => {
  assert.ok(db(rms(run(1.5, { ...on(0.5), time: 0 }))) < -70)
  const still = run(1.5, { rpm: 0, slip: 1, speed: 0 }),
    idle = run(1.5, { rpm: 0 })
  assert.ok(Math.abs(db(rms(still)) - db(rms(idle))) < 1)
})
test('UNDO plays the last seconds backwards', () => {
  // a rising sweep on tape must come back falling
  const x = run(5, (t) => ({ ...on(Math.min(0.9, 0.2 + t * 0.25)), time: t > 3 ? -1 : 1 })),
    at = (s) => x.slice((s - 0.5) * SR, (s - 0.35) * SR)
  assert.ok(peakNear(at(3.3), firing(0.8), 0.25) > peakNear(at(4.6), firing(0.5), 0.25))
})
test('every one-shot bakes clean', () => {
  for (const k of [
    'wood',
    'stone',
    'glass',
    'metal',
    'paper',
    'cloth',
    'foliage',
    'person',
    'cone',
    'car',
    'water',
    'bell',
    'fruit',
    'tick',
    'select',
    'back',
    'page',
    'stamp',
    'cap',
    'undo',
    'count',
    'go',
    'lap',
    'star',
    'deny',
    'whoosh',
    'draw',
    'flutter',
    'meow',
    'purr',
    'blot',
    'motor',
    'relay',
    'barrier',
    'steam',
    'splash',
    'nib',
    'creak',
    'thud',
    'cheer',
    'taiko',
    'chime',
    'toll',
    'woof',
    'monster',
    'roar',
    'rocket',
    'lala',
    'sharpen',
    'flip',
    'ting',
    'rim',
    'touch'
  ])
    assert.ok(NAMES.includes(k), k)
  assert.equal(
    new Set(readFileSync(new URL('../src/audio/foley.js', import.meta.url), 'utf8').match(/^  \w+(?=: \[\s*\d+,\s*[\d.]+,\s*(?:\(|s\b))/gm))
      .size,
    NAMES.length,
    'no two sounds share a name'
  )
  for (const n of NAMES)
    for (let v = 0; v < variants(n); v++) {
      const x = bake(n, v, 22050)
      let peak = 0,
        sum = 0
      for (const y of x) {
        assert.ok(Number.isFinite(y), n)
        peak = Math.max(peak, Math.abs(y))
        sum += y
      }
      assert.ok(Math.abs(peak - 1) < 1e-3, n)
      assert.ok(Math.abs(sum / x.length) < 0.004, n + ' has DC')
      assert.ok(Math.abs(x[x.length - 1]) < 1e-3, n + ' ends in a click')
    }
})
test('without any audio support the game still runs', async () => {
  const a = new GameAudio({ base: '/audio/' })
  await a.unlock()
  await a.unlock()
  await a.music('porto')
  a.update(0.016, { rpm: 0.5 })
  a.hit('wood', 1, 0)
  a.hit('no such thing')
  a.land(1)
  a.skid('gravel')
  a.ui('tick')
  a.word(500)
  a.shift(2)
  a.backfire()
  a.rivals([])
  a.gold(true)
  a.gold(true, 1)
  a.gold(false)
  a.hit('meow', 1, 0)
  a.setIntensity(0.2)
  a.setVolumes({ music: 0 })
  await null
  assert.equal(a.beat, 0)
  a.dispose()
  a.dispose()
})
test('the music is all there, small enough, and loops inside its files', () => {
  const dir = new URL('../public/audio/', import.meta.url),
    index = JSON.parse(readFileSync(new URL('music.json', dir)))
  for (const [id, stems] of [
    ['menu', 2],
    ['porto', 3],
    ['sumi', 3],
    ['works', 3],
    ['fridge', 2]
  ]) {
    const m = index[id]
    assert.equal(m.stems.length, stems, id)
    assert.ok(m.loopLength >= 40 && m.loopLength <= 64)
    assert.equal(m.chords.length, m.bars * 2, 'a chord for every half bar')
    assert.equal(m.lead.length, m.bars * 8)
    assert.ok(
      m.chords.every((c) => c & 4095 && c >> 12 < 12 && (c >> (c >> 12)) & 1),
      'every root is in its chord'
    )
    for (const sr of [48000, 44100, 32000])
      assert.ok(Math.abs(m.loopLength * sr - Math.round(m.loopLength * sr)) < 1e-6, 'whole samples at ' + sr)
    for (const f of m.stems) {
      const b = readFileSync(new URL(f, dir)),
        i = b.indexOf('mvhd'),
        secs = b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16)
      assert.ok(secs > m.loopStart + m.loopLength + 0.1, `${f}: ${secs}`)
    }
  }
  assert.ok(readdirSync(dir).reduce((s, f) => s + statSync(new URL(f, dir)).size, 0) < 5e6)
})
