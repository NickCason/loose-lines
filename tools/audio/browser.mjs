// The real thing, end to end, in Firefox (it can decode AAC; Playwright's Chromium cannot): node tools/audio/browser.mjs <out folder> [scene ...]
// Needs tools/audio/serve.mjs on 5320. Records what leaves GameAudio at default volumes, and renders each music loop across its join.
import { firefox } from 'playwright'
import { mkdirSync } from 'node:fs'
import { wav } from './car.mjs'
const dir = process.argv[2],
  only = process.argv.slice(3)
mkdirSync(dir, { recursive: true })
const b = await firefox.launch({ firefoxUserPrefs: { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 } })
const p = await b.newPage(),
  bad = []
p.on('pageerror', (e) => bad.push(e.message))
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
await p.goto('http://localhost:5320/src/audio/listen.html')
await p.evaluate(async () => {
  const { GameAudio } = await import('/src/audio/index.js'),
    { NAMES } = await import('/src/audio/foley.js'),
    a = (window.g = new GameAudio()),
    t0 = performance.now()
  await a.unlock()
  while (NAMES.some((n) => !a.bank[n])) await new Promise((r) => setTimeout(r, 100))
  window.baked = performance.now() - t0 // a sound that is not baked yet is silent
  const src = `registerProcessor('tap', class extends AudioWorkletProcessor { constructor() { super(); this.b = []; } process([x]) { if (x.length) { this.b.push(x[0].slice(), (x[1] || x[0]).slice()); if (this.b.length > 255) { this.port.postMessage(this.b); this.b = [] } } return true } })`
  await a.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
  const tap = new AudioWorkletNode(a.ctx, 'tap', { channelCount: 2, channelCountMode: 'explicit' }),
    quiet = a.ctx.createGain()
  quiet.gain.value = 0
  a.out.connect(tap).connect(quiet).connect(a.ctx.destination)
  let tape = []
  tap.port.onmessage = (e) => tape.push(...e.data)
  const still = {
    rpm: 0,
    throttle: 0,
    load: 0,
    gear: 3,
    speed: 0,
    slip: 0,
    drift: 0,
    ground: true,
    surface: 'asphalt',
    boost: 0,
    scrape: 0,
    timeScale: 0,
    cam: 0
  }
  window.record = async (secs, state, at = []) => {
    // state(t) every 16 ms; at: [[t, fn], ...]
    await new Promise((r) => setTimeout(r, 400))
    tape = []
    const t0 = a.ctx.currentTime,
      todo = at.slice()
    while (a.ctx.currentTime - t0 < secs) {
      const t = a.ctx.currentTime - t0
      a.update(0.016, { ...still, ...state?.(t) })
      while (todo.length && todo[0][0] <= t) todo.shift()[1]()
      await new Promise((r) => setTimeout(r, 14))
    }
    a.update(0.016, still)
    const n = (tape.length / 2) * 128,
      y = new Float32Array(n * 2)
    for (let i = 0; i < tape.length; i += 2)
      for (let j = 0; j < 128; j++) {
        y[(i * 64 + j) * 2] = tape[i][j]
        y[(i * 64 + j) * 2 + 1] = tape[i + 1][j]
      }
    return { y: btoa(Array.from(new Uint8Array(y.buffer), (c) => String.fromCharCode(c)).join('')), sr: a.ctx.sampleRate }
  }
})
const full = 't => ({ rpm: Math.min(0.97, 0.5 + t * 0.12), throttle: 1, load: 1, speed: 20 + 6 * t, timeScale: 1 })'
const slide =
  't => ({ rpm: 0.7, throttle: 0.9, load: 0.9, speed: 24, slip: 0.7, drift: 1, edge: 1.2, chain: t > 4 ? 6 : 2, timeScale: t > 3 && t < 4.5 ? -1.2 : 1 })'
const house =
  "() => { for (let i = 0; i < 40; i++) g.hit(['wood','stone','wood','glass','paper','stone'][i % 6], 0.4 + 0.5 * Math.random(), Math.random() - 0.5) }"
const each = (list, gap, call) =>
  `record(${list.length * gap + 1.5}, null, ${JSON.stringify(list)}.map((k, i) => [0.2 + ${gap} * i, () => g.${call}]))`
export const HITS = ['wood', 'stone', 'glass', 'metal', 'paper', 'cloth', 'foliage', 'person', 'cone', 'car', 'water', 'bell', 'fruit'],
  THINGS = [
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
    'lala'
  ],
  CLICKS = [
    'tick',
    'select',
    'back',
    'page',
    'flip',
    'stamp',
    'cap',
    'sharpen',
    'undo',
    'count',
    'go',
    'lap',
    'star',
    'deny',
    'whoosh',
    'draw'
  ]
const SCENES = {
  engine: `record(5, ${full})`,
  off: 'record(3, t => ({ rpm: 0.7 - 0.05 * t, load: -1, speed: 30, timeScale: 1 }))',
  hits: each(HITS, 1, 'hit(k, 1, 0)'),
  things: each(THINGS, 2.4, 'hit(k, 1, 0)'),
  ui: each(CLICKS, 1, 'ui(k)'),
  menu: `(async () => { await g.music('menu'); return record(20) })()`,
  fridge: `(async () => { g.setIntensity(1); await g.music('fridge'); return record(20) })()`,
  gold: `(async () => { g.setIntensity(0.6); await g.music('porto'); return record(14, t => ({ rpm: 0.7, throttle: 0.8, load: 0.7, speed: 22, slip: t > 5 && t < 12 ? 0.6 : 0, drift: 0.6, edge: 1.1, timeScale: 1 }), [[6, () => g.gold(true)], ...[1, 2, 3, 4, 5].map(n => [6 + n, () => g.gold(true, n)]), [11.5, () => g.gold(false)]]) })()`,
  everything: `(async () => { g.setIntensity(1); await g.music('sumi'); return record(8, ${slide}, [[1.5, ${house}], [2.4, () => g.word(5)], [6, ${house}], [6.02, ${house}], [6.6, () => g.land(1)]]) })()`,
  next: `(async () => { g.setIntensity(0.15); await g.music('works'); return record(8, null, [[4, () => g.setIntensity(1)]]) })()`
}
console.log('all sounds baked', ((await p.evaluate('baked')) / 1000).toFixed(1), 's after unlock')
for (const name of (only.length ? only : Object.keys(SCENES)).filter((k) => k in SCENES)) {
  const { y, sr } = await p.evaluate(SCENES[name])
  const raw = Buffer.from(y, 'base64')
  wav(`${dir}/${name}.wav`, new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), 2, sr)
}
// the join: play across it exactly as index.js does, compare with the uninterrupted file
if (!only.length || only.includes('join'))
  console.log(
    await p.evaluate(async () => {
      const { mend } = await import('/src/audio/index.js')
      const out = [],
        index = await (await fetch('/audio/music.json')).json()
      for (const sr of [48000, 44100])
        for (const id in index)
          for (const f of index[id].stems.filter((f) => f.endsWith('.m4a'))) {
            const m = index[id],
              c = new OfflineAudioContext(2, sr * 3, sr),
              buf = mend(await c.decodeAudioData(await (await fetch('/audio/' + f)).arrayBuffer()), m),
              s = c.createBufferSource()
            s.buffer = buf
            s.loop = true
            s.loopStart = m.loopStart
            s.loopEnd = m.loopStart + m.loopLength
            s.connect(c.destination)
            s.start(0, m.loopStart + m.loopLength - 1.5)
            const y = (await c.startRendering()).getChannelData(0),
              at = Math.round(1.5 * sr)
            let step = 0,
              usual = 0
            for (let i = -3; i < 4; i++) step = Math.max(step, Math.abs(y[at + i] - y[at + i - 1]))
            const d = []
            for (let i = at - sr; i < at + sr; i++) d.push(Math.abs(y[i] - y[i - 1]))
            d.sort((a, b) => a - b)
            usual = d[(d.length * 0.99) | 0]
            out.push(
              `${f} ${sr}: step at join ${step.toFixed(4)}, 99% of steps nearby are under ${usual.toFixed(4)}${step > usual * 1.5 ? '  <-- LOOK' : ''}`
            )
          }
      return out.join('\n')
    })
  )
console.log('page errors:', bad.length ? bad : 'none')
await b.close()
