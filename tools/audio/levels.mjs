// How loud does every noise come out? Plays each kind of hit, one after the other, and then each loop, through the real GameAudio, offline.
//   node tools/audio/levels.mjs [strength 0..1, default 0.75: what a mover's trigger sends] [out.json]
// Needs serve.mjs on 5320. In LUFS at the volumes the game begins with; for hits it is the loudest tenth of a second, for loops a steady four seconds.
// For comparison: the music lies at about -23, the car near -28, a car crash at -17.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const [strength = '0.75', out] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chromium', args: ['--headless=new', '--no-sandbox'] }),
  p = await b.newPage()
p.on('pageerror', (e) => console.log('page error:', e.message))
await p.goto('http://localhost:5320/tools/audio/blank.html')
const rows = await p.evaluate(async (strength) => {
  const { GameAudio } = await import('/src/audio/index.js'),
    { NAMES, rateOf } = await import('/src/audio/foley.js'),
    SR = 48000,
    rest = {
      rpm: 0,
      throttle: 0,
      load: 0,
      gear: 1,
      speed: 0,
      slip: 0,
      drift: 0,
      ground: true,
      surface: 'asphalt',
      timeScale: 0,
      cam: 0.5,
      edge: 0
    },
    loops = ['rain', 'glide', 'hiss', 'wind', 'drip', 'crickets', 'glitter', 'polisher'],
    kinds = Object.keys(new GameAudio({ base: '/audio/' }).queue)
  // bake first: how long a noise is decides how long its turn is
  const first = new GameAudio({ base: '/audio/', context: new OfflineAudioContext(2, SR, SR) })
  await first.unlock()
  while (!NAMES.every((n) => first.bank[n])) await new Promise((r) => setTimeout(r, 100))
  const secs = (n) => Math.max(...first.bank[n].map((v) => v.x.length / rateOf(n, SR))),
    turns = []
  let t = 0.5
  for (const kind of kinds) {
    turns.push({ kind, t, len: secs(kind) + 0.5 })
    t += secs(kind) + 0.5
  }
  for (const kind of loops) {
    turns.push({ kind, t, len: 5, loop: true })
    t += 7
  }
  const c = new OfflineAudioContext(2, Math.ceil(t * SR), SR),
    a = new GameAudio({ base: '/audio/', context: c }),
    when = (s, f) => c.suspend(Math.round(s * 375) / 375).then(() => (f(), c.resume()))
  a.bank = first.bank
  for (const n in a.bank) for (const v of a.bank[n]) v.buffer = null
  a.bakeAll = () => {}
  await a.unlock()
  a.update(1 / 60, rest)
  for (const { kind, t, loop } of turns)
    if (loop) for (let q = 0; q < 5; q += 0.2) when(t + q, () => a.loop(kind, 1))
    else when(t, () => a.hit(kind, strength, 0))
  const y = await c.startRendering(),
    e = new Float64Array(y.length),
    peaks = new Float32Array(y.length)
  // K-weighting, as in ITU-R BS.1770
  for (let ch = 0; ch < 2; ch++) {
    const x = Float64Array.from(y.getChannelData(ch))
    for (let i = 0; i < x.length; i++) peaks[i] = Math.max(peaks[i], Math.abs(x[i]))
    for (const [b0, b1, b2, a1, a2] of [
      [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
      [1, -2, 1, -1.99004745483398, 0.99007225036621]
    ])
      for (let i = 0, p = 0, q = 0; i < x.length; i++) {
        const v = b0 * x[i] + p
        p = b1 * x[i] - a1 * v + q
        q = b2 * x[i] - a2 * v
        x[i] = v
      }
    for (let i = 0; i < x.length; i++) e[i] += x[i] ** 2
  }
  const db = (v) => +(-0.691 + 10 * Math.log10(v + 1e-12)).toFixed(1)
  return turns.map(({ kind, t, len, loop }) => {
    const from = Math.round((t + (loop ? 1 : 0)) * SR),
      to = Math.round((t + len) * SR),
      h = loop ? to - from - 1 : SR / 10
    let sum = 0,
      best = 0,
      peak = 0
    for (let i = from; i < to; i++) {
      sum += e[i] - (i - h >= from ? e[i - h] : 0)
      best = Math.max(best, sum)
      peak = Math.max(peak, peaks[i])
    }
    return { kind, loop: !!loop, loud: db(best / h), peak: +(20 * Math.log10(peak + 1e-9)).toFixed(1) }
  })
}, +strength)
rows.sort((a, b) => a.loop - b.loop || b.loud - a.loud)
for (const r of rows)
  console.log(
    `${r.loop ? 'loop' : '    '} ${r.kind.padEnd(11)}${r.loud.toFixed(1).padStart(6)} LUFS   peak ${r.peak.toFixed(1).padStart(6)}`
  )
if (out) writeFileSync(out, JSON.stringify(rows))
await b.close()
