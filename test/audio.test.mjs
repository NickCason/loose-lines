// Sound, tested as numbers: the engine's DSP runs here in Node, the one-shots are plain functions, the music is files on disk.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { GameAudio, lean, mend, pieceFor, tuneOf } from '../src/audio/index.js'
import { bake, LOOPS, NAMES, rateOf, variants } from '../src/audio/foley.js'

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
// Everything hit() knows. (The desk's own sounds are asked for by name in the interface.)
const text = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const module_ = text('../src/audio/index.js')
const between = (a, b) => module_.slice(module_.indexOf(a), module_.indexOf(b, module_.indexOf(a)))
const KINDS = [...between('const KINDS = {', '\n}').matchAll(/^  (\w+): \[/gm)].map((m) => m[1])
const DESK = [...between('const UI = {', '\n}').matchAll(/^  (\w+): /gm)].map((m) => m[1])

test('everything that can be asked for exists, and no two sounds share a name', () => {
  assert.ok(KINDS.length >= 60 && DESK.length >= 18)
  for (const k of [
    ...KINDS,
    ...DESK,
    'rip',
    'sticks',
    'boom',
    'land',
    'clunk',
    'touch',
    'ting',
    'rim',
    'pluck',
    'toot',
    ...Object.keys(LOOPS)
  ])
    assert.ok(NAMES.includes(k), k)
  const keys = ['foley', 'voices', 'scenes'].flatMap((f) =>
    [...text(`../src/audio/${f}.js`).matchAll(/^  (\w+): \[(?:$|\d)/gm)].map((m) => m[1])
  )
  assert.deepEqual(
    keys.filter((k, i) => keys.indexOf(k) !== i),
    []
  )
})
test('every one-shot bakes clean', () => {
  for (const n of NAMES)
    for (let v = 0; v < variants(n); v++) {
      const x = bake(n, v, rateOf(n, 44100))
      let peak = 0,
        sum = 0
      for (const y of x) {
        assert.ok(Number.isFinite(y), n)
        peak = Math.max(peak, Math.abs(y))
        sum += y
      }
      assert.ok(Math.abs(peak - 1) < 1e-3, n)
      assert.ok(Math.abs(sum / x.length) < 0.004, n + ' has DC')
      if (!(n in LOOPS)) assert.ok(Math.abs(x[x.length - 1]) < 1e-3, n + ' ends in a click')
    }
})
test('what goes round for ever has no seam', () => {
  for (const n in LOOPS) {
    const x = bake(n, 0, 24000),
      steps = Array.from(x, (y, i) => Math.abs(y - x[(i + x.length - 1) % x.length]))
    const usual = [...steps].sort((a, b) => a - b)[(steps.length * 0.995) | 0]
    assert.ok(steps[0] <= usual * 1.2, `${n}: ${steps[0]} at the join, ${usual} elsewhere`)
  }
})
test('two cars stand to their sides, what is hit stays where it is, and the second has no tape', () => {
  const play = (car, state, hit) => {
    const p = {}
    for (const d of Car.parameterDescriptors) p[d.name] = [state[d.name] ?? d.defaultValue]
    let left = 0,
      right = 0
    for (let b = 0; b < 700; b++) {
      const L = new Float32Array(128),
        R = new Float32Array(128)
      car.process([hit ? [new Float32Array(128).fill(hit)] : []], [[L, R]], p)
      if (b > 350)
        for (let i = 0; i < 128; i++) {
          left += L[i] ** 2
          right += R[i] ** 2
        }
    }
    return [db(Math.sqrt(left)), db(Math.sqrt(right))]
  }
  const pull = { ...on(0.6), speed: 30 },
    middle = play(new Car(), pull),
    [l, r] = play(new Car({ processorOptions: { second: true } }), { ...pull, side: 0.35 })
  assert.ok(Math.abs(middle[0] - middle[1]) < 1.5, 'one car is in the middle')
  const moved = r - l - (middle[1] - middle[0])
  assert.ok(moved > 3 && moved < 4.5, `two are not: ${moved} dB`)
  assert.ok(r < middle[1] && r > middle[1] - 3, 'and both together are about as loud as one was')
  const [hl, hr] = play(new Car(), { time: 0, side: -1 }, 0.1)
  assert.ok(Math.abs(hl - hr) < 0.1, 'hits keep their own place')
  const second = new Car({ processorOptions: { second: true } })
  play(second, pull)
  assert.ok(play(second, { time: -1 })[0] < -100, 'nothing to rewind')
})
test('a loop that nobody asks for any more is put away', () => {
  const a = new GameAudio({ base: '/audio/' }),
    ends = []
  a.loops = {
    rain: {
      next: 1,
      level: 0.5,
      gain: { disconnect: () => ends.push('gone') },
      readings: [0, 1].map((k) => ({ stop: () => ends.push(k) }))
    },
    wind: { next: 9, level: 0.5, gain: {}, readings: [] },
    snow: { next: 0, level: 0, gain: null }
  }
  a.rest(5)
  assert.deepEqual(ends, [], 'it has only just stopped raining')
  a.rest(10)
  assert.deepEqual(ends, [0, 1, 'gone'])
  assert.ok(!a.loops.rain.gain && a.loops.wind.gain, 'and the wind still blows')
})
test('the glass sounds while either of two drivers holds the gold', () => {
  const a = new GameAudio({ base: '/audio/' }),
    held = () => a.drivers.map((d) => d.held > 0)
  Object.defineProperty(a, 'live', { value: true })
  a.ctx = { currentTime: 0 }
  a.gold(true, 1, 0)
  a.gold(true, 0, 1)
  assert.deepEqual(held(), [true, true])
  a.gold(false, 0, 0)
  assert.deepEqual(held(), [false, true])
  a.gold(false, 0, 1)
  assert.deepEqual(held(), [false, false])
})
test('a toot, and every note of a flood, belong to the chord that is playing when they sound', () => {
  const index = JSON.parse(text('../public/audio/music.json')),
    midi = (rate, base) => Math.round(base + 12 * Math.log2(rate)),
    // the notes that these are recorded at: see scenes.js
    at = { bloom: 50, dew: 81 }
  for (const id in index) {
    const info = index[id],
      a = new GameAudio({ base: '/audio/' }),
      heard = []
    let beat = 0
    Object.defineProperty(a, 'live', { value: true })
    Object.defineProperty(a, 'place', { get: () => beat })
    a.playing = { info }
    a.play = (name, gain, pan, rate, delay = 0) => at[name] && heard.push([name, midi(rate, at[name]), delay])
    const inside = (note, later) => {
      const half = Math.floor((beat + (later * info.bpm) / 60) / 2)
      return ((half < 0 ? info.opening.at(half) : info.chords[half % info.chords.length]) >> note % 12) & 1
    }
    const before = info.opening?.length || 0
    assert.equal(before % 2, 0)
    if (info.opening) assert.equal(before, info.introBars * 2, id + ': a chord for every half bar before the loop')
    for (beat = before * -2; beat < info.bars * 4; beat += 0.7) {
      assert.ok(inside(midi(a.inTune('toot'), 65), 0), `${id}: a toot at beat ${beat}`)
      heard.length = 0
      a.flood(0.2 + 0.8 * Math.abs((beat * 7) % 1), 0)
      assert.ok(heard.length >= 2)
      for (const [name, note, delay] of heard) assert.ok(inside(note, delay), `${id}: ${name} ${note} at beat ${beat}`)
    }
  }
})
test('a layer that waits for a chain: silent in a piece of the game, a ghost in a song, and all there in its opening', () => {
  const param = () => ({ v: 0, setTargetAtTime(v) { this.v = v } }), // prettier-ignore
    play = (info) => {
      const a = new GameAudio({ base: '/audio/' })
      a.ctx = { currentTime: 0 }
      a.at = 0
      Object.defineProperty(a, 'place', { get: () => a.at })
      a.playing = { info, stems: [0, 1].map((i) => ({ i, on: 0, wanted: -99, fade: { gain: param() }, tone: { frequency: param() } })) }
      a.level = 0.8
      a.colour(0)
      a.step = (place, chain, t) => {
        Object.assign(a, { at: place, chain, chainAt: t })
        a.ctx.currentTime = t
        a.bloom(t)
        return a.playing.stems[1]
      }
      return a
    }
  let a = play({ enter: [0, 2] })
  assert.equal(a.step(-4, 1, 1).fade.gain.v, 0, 'a piece of the game keeps it back from the first beat')
  assert.ok(a.step(8, 2, 2).fade.gain.v > 0.8)
  assert.equal(a.step(30, 1, 12).fade.gain.v, 0)
  a = play({ enter: [0, 2], song: 'x' })
  assert.ok(a.step(-4, 1, 1).fade.gain.v > 0.85, 'a song begins as it was made')
  let s = a.step(8, 1, 20)
  assert.ok(s.fade.gain.v > 0.1 && s.fade.gain.v < 0.5 && s.tone.frequency.v < 1000, 'then it is behind the wall')
  a.colour(0)
  assert.ok(s.tone.frequency.v < 1000, 'and stays there while one drives faster')
  s = a.step(40, 3, 30)
  assert.ok(s.fade.gain.v > 0.85 && s.tone.frequency.v > 9000, 'until somebody lights the street')
  assert.ok(a.playing.stems[0].fade.gain.v > 0.9, 'the beat has been there all the time')
})
test('any name gets a piece of music, and always the same one', () => {
  const index = JSON.parse(text('../public/audio/music.json'))
  for (const id in index) assert.equal(pieceFor(id, index), id)
  for (const id of [
    'menu',
    'gallery',
    'studio',
    'crayon',
    'blackout',
    'neon',
    'track-1a2b',
    'daily 2027-01-01',
    '',
    0,
    1,
    2,
    3,
    99,
    undefined
  ]) {
    const a = pieceFor(id, index)
    assert.ok(index[a], `${id} got ${a}`)
    assert.equal(pieceFor(id, index), a)
  }
  assert.equal(pieceFor('brush', index), 'sumi')
  assert.equal(pieceFor(2, index), 'works')
})
test('the first piece is fetched before the first touch, and only once', async () => {
  const was = globalThis.fetch,
    asked = [],
    index = JSON.parse(text('../public/audio/music.json'))
  let lost = false
  globalThis.fetch = async (f) => {
    asked.push(f.split('/').pop())
    if (lost) throw new Error('no network')
    return { ok: true, json: async () => index, arrayBuffer: async () => new ArrayBuffer(8) }
  }
  try {
    const a = new GameAudio({ base: '/audio/' })
    await a.ahead()
    assert.deepEqual(asked, [], 'nobody has asked for music')
    await a.music('menu')
    lost = true
    await a.ahead()
    lost = false
    asked.length = 0
    await a.ahead()
    assert.deepEqual(asked, ['music.json', ...index.gallery.stems], 'one lost request is not for ever')
    a.ctx = { decodeAudioData: (d, ok) => ok({ sampleRate: 48000, length: 0, numberOfChannels: 2 }) }
    const piece = await a.load('gallery')
    assert.equal(piece.buffers.length, index.gallery.stems.length)
    assert.equal(asked.length, 1 + index.gallery.stems.length, 'what is here already is not fetched again')
    assert.deepEqual(a.files, {}, 'and not kept twice')
    const quiet = new GameAudio({ base: '/audio/' })
    quiet.setVolumes({ music: 0 })
    await quiet.music('menu')
    asked.length = 0
    await quiet.ahead()
    assert.deepEqual(asked, [], 'who plays without music does not pay for it')
  } finally {
    globalThis.fetch = was
  }
})
test('a loop is mended where its two ends meet', () => {
  const info = { loopStart: 0.1, loopLength: 1 },
    copy = (i) => Math.sin(i / 40) + 0.2 * Math.sin(i * i), // the same tune, and noise that is never the same twice
    d = Float32Array.from({ length: SR * 1.3 }, (_, i) => copy(i)),
    before = d.slice(),
    a = Math.round(0.1 * SR),
    b = Math.round(1.1 * SR),
    from = b - Math.round(0.03 * SR)
  mend({ sampleRate: SR, length: d.length, numberOfChannels: 1, getChannelData: () => d }, info)
  assert.ok(Math.abs(d[b - 1] - before[a - 1]) < 1e-6, 'what comes last in the loop is what comes before its beginning')
  assert.deepEqual(d.slice(0, from), before.slice(0, from), 'nothing before that is touched')
  assert.deepEqual(d.slice(b), before.slice(b), 'and nothing after it')
  const short = {
    sampleRate: SR,
    length: 100,
    numberOfChannels: 1,
    getChannelData: () => assert.fail('a file that is too short is left alone')
  }
  mend(short, info)
})
test('the game goes to the key of a song that somebody brought along', () => {
  const scale = (key, major) => (major ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]).map((n) => (n + key) % 12),
    inside = (notes, key, major) => notes.every((n) => scale(key, major).includes((n + 120) % 12))
  for (const major of [false, true])
    for (let key = 0; key < 12; key++) {
      const info = { key, major },
        by = lean(info),
        tune = tuneOf(info)
      // what bells and the like are made of, in minor and in major
      const notes = major ? [2, 6, 9, 4, 11] : [2, 5, 7, 9, 0]
      assert.ok(
        Math.abs(by) <= 2 &&
          inside(
            notes.map((n) => n + by),
            key,
            major
          ),
        `${key} ${major}: bells ${by}`
      )
      assert.ok(tune[0] % 12 === key && inside(tune, key, major), `${key} ${major}: the horn plays ${tune}`)
      assert.ok(tune[0] >= 57 && tune[0] <= 68, 'and stays a horn')
    }
  assert.equal(lean({}), 0)
  assert.deepEqual(tuneOf({}), tuneOf(null))
  assert.equal(tuneOf(undefined)[0], 62, 'on its own it is in D')
})
test('the documents name every sound', () => {
  const path = ['../docs/public/SOUND.md', '../docs/SOUND.md'].find((p) => existsSync(new URL(p, import.meta.url))),
    words = new Set(text(path).match(/\w+/g))
  assert.deepEqual(
    [...KINDS, ...DESK, ...Object.keys(LOOPS), 'snow', 'hall'].filter((k) => k !== 'rim' && !words.has(k)),
    []
  )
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
  a.second(0.016, { rpm: 0.5 })
  a.shift(3, 1)
  a.skid('grass', 1)
  a.land(1, 1)
  a.horn(1)
  a.backfire(1)
  a.gold(true, 2, 1)
  a.second(0.016, null)
  a.hit('meow', 1, 0)
  a.loop('rain', 0.5)
  a.horn()
  a.setIntensity(0.2)
  a.setVolumes({ music: 0 })
  await null
  for (let i = 0; i < 3; i++) {
    const b = a.beat()
    assert.ok(
      b.live === false && b.bpm === 100 && b.phase >= 0 && b.phase < 1 && b.bar === Math.floor(b.beat / 4),
      'it counts on without music'
    )
  }
  a.dispose()
  a.dispose()
})
test('the music is all there, small enough, and loops inside its files', () => {
  const dir = new URL('../public/audio/', import.meta.url),
    index = JSON.parse(readFileSync(new URL('music.json', dir))),
    size = { own: 0, songs: 0 }
  for (const id in index) {
    const m = index[id],
      length = m.introBars * (240 / m.bpm) + m.loopLength
    // a song that somebody brought along may be there whole, in one piece
    assert.ok(m.stems.length >= (m.song ? 1 : 2) && m.stems.length <= 3, id)
    assert.ok(m.loopLength >= 40 && m.loopLength <= 260, `${id}: ${m.loopLength} s`)
    const heap = (length + 0.5) * m.stems.length * 48000 * 2 * 4
    assert.ok(heap < 112e6, `${id}: ${(heap / 1e6).toFixed(0)} MB in the head of a phone`)
    assert.ok(Math.abs(m.loopLength - (m.bars * 240) / m.bpm) < 0.02, `${id}: whole bars, or the lamps would drift away from it`)
    assert.ok(m.key === undefined || (Number.isInteger(m.key) && m.key >= 0 && m.key < 12), id)
    assert.equal(m.chords.length, m.bars * 2, 'a chord for every half bar')
    assert.equal(m.lead.length, m.bars * 8)
    assert.ok(m.cuts.length >= 4, id + ' has places to cut a film')
    m.cuts.forEach(([t, w], i) => assert.ok(t >= 0 && t < length && w >= 1 && w <= 3 && (!i || t > m.cuts[i - 1][0]), `${id}: cut ${i}`))
    assert.ok(
      [...m.chords, ...(m.opening || [])].every((c) => c & 4095 && c >> 12 < 12 && (c >> (c >> 12)) & 1),
      'every root is in its chord'
    )
    for (const sr of [48000, 44100, 32000])
      assert.ok(Math.abs(m.loopLength * sr - Math.round(m.loopLength * sr)) < 1e-6, 'whole samples at ' + sr)
    for (const f of m.stems) {
      const b = readFileSync(new URL(f, dir)),
        i = b.indexOf('mvhd'),
        secs = b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16)
      assert.ok(secs > m.loopStart + m.loopLength + 0.1, `${f}: ${secs}`)
      size[m.song ? 'songs' : 'own'] += b.length
      if (m.song) assert.ok(b.length < 3.6e6, `${f} is ${(b.length / 1e6).toFixed(1)} MB, and people wait for it`)
    }
  }
  assert.ok(size.own < 9e6 && size.songs < 40e6, JSON.stringify(size))
  const used = new Set(Object.values(index).flatMap((m) => m.stems))
  assert.deepEqual(
    readdirSync(dir).filter((f) => f.endsWith('.m4a') && !used.has(f)),
    [],
    'nothing lies about that nobody plays'
  )
})
