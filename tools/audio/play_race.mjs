// Plays a race tape (race.mjs) through the real GameAudio, offline and exactly, and judges what comes out.
//   node tools/audio/play_race.mjs <tape.json> [--music /music/] [--from s] [--secs s] [--set music=0.6,...] [--simple 1: without AudioWorklet] [--wavs folder] [--json file]
// Needs serve.mjs on 5320. Playwright's Chromium cannot decode AAC, so the music comes from wavs with their own music.json (make_music.py <work> table),
// in a folder that serve.mjs serves as --music.
// The finished mix is rendered together with its parts, each on a track of its own: before the limiter, music, hits, desk, car. --wavs writes them down.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { wav } from './car.mjs'
const [tape, ...rest] = process.argv.slice(2),
  opt = (k, d) => {
    const i = rest.indexOf('--' + k)
    return i < 0 ? d : rest[i + 1]
  }
const T = JSON.parse(readFileSync(tape)),
  from = +opt('from', 0),
  secs = Math.min(+opt('secs', 1e9), T.secs - from),
  vol = Object.fromEntries(
    opt('set', 'master=0.85,music=0.6,sfx=0.8')
      .split(',')
      .map((x) => x.split('='))
      .map(([k, v]) => [k, +v])
  ),
  TRACKS = ['all', 'unlimited', 'music', 'hits', 'desk', 'car']
const b = await chromium.launch({ channel: 'chromium', args: ['--headless=new', '--no-sandbox'] }),
  p = await b.newPage(),
  bad = []
p.on('pageerror', (e) => bad.push(e.message))
p.on('console', (m) => m.type() === 'error' && bad.push(m.text()))
if (opt('simple', 0)) await p.addInitScript(() => Object.defineProperty(BaseAudioContext.prototype, 'audioWorklet', { value: undefined }))
await p.goto('http://localhost:5320/tools/audio/blank.html')
await p.evaluate((t) => {
  window.T = t
}, T)
const out = await p.evaluate(
  async ({ from, secs, vol, base, TRACKS }) => {
    const { GameAudio } = await import('/src/audio/index.js'),
      { NAMES } = await import('/src/audio/foley.js'),
      SR = 48000,
      c = new OfflineAudioContext(TRACKS.length * 2, Math.ceil(secs * SR), SR),
      a = new GameAudio({ base, context: c })
    c.destination.channelInterpretation = 'discrete'
    a.setVolumes(vol)
    a.underfoot = T.underfoot
    await a.unlock()
    while (!NAMES.every((n) => a.bank[n])) await new Promise((r) => setTimeout(r, 100))
    await a.music(T.music)

    // the parts, as loud as they are in the mix
    const merge = c.createChannelMerger(TRACKS.length * 2),
      loud = (k) => (vol[k] / 0.8) ** 2,
      tap = (node, track, gain) => {
        const g = c.createGain(),
          s = c.createChannelSplitter(2)
        g.gain.value = gain
        g.channelCount = 2
        g.channelCountMode = 'explicit'
        node.connect(g).connect(s)
        for (const k of [0, 1]) s.connect(merge, k, TRACKS.indexOf(track) * 2 + k)
      }
    merge.connect(c.destination)
    tap(a.master, 'unlimited', 1)
    tap(a.music_, 'music', loud('master'))
    tap(a.hits, 'hits', loud('sfx') * loud('master'))
    tap(a.desk, 'desk', loud('sfx') * loud('master'))
    if (a.car.node) {
      // the hits go through the car's own node; so for the car alone there is a second one that is told the same and hits nothing
      const shadow = new AudioWorkletNode(c, 'car', { outputChannelCount: [2], processorOptions: { second: true } }),
        names = [...a.car.node.parameters],
        twin = a.car.p.map((q) => shadow.parameters.get(names.find(([, v]) => v === q)[0])),
        { set, post } = a.car
      a.car.set = function (i, v) {
        if (v !== this.v[i]) twin[i].value = v
        set.call(this, i, v)
      }
      a.car.post = function (m) {
        shadow.port.postMessage(m)
        post.call(this, m)
      }
      tap(shadow, 'car', loud('sfx') * loud('master'))
    }
    // every single sound: when, which, how loud
    const played = [],
      play = a.play
    a.play = function (name, gain, pan = 0, rate = 1, delay = 0, desk = false) {
      const n = this.voices.length
      play.call(this, name, gain, pan, rate, delay, desk)
      if (this.voices.length > n || this.voices.at(-1)?.gain === gain)
        played.push([+(c.currentTime + delay).toFixed(3), name, +gain.toFixed(4)])
    }

    const s = { cam: 0.5 },
      KEYS = 'rpm throttle load gear speed slip drift ground surface boost scrape timeScale level chain edge'.split(' '),
      rv = [0, 1, 2, 3, 4].map(() => ({ dist: 99, rel: 0, rpm: 0, pan: 0 })),
      step = 768
    let e = T.events.findIndex((x) => x[0] >= from)
    if (e < 0) e = 1e9
    let tick = 0
    const turn = () => {
      const t = from + c.currentTime,
        i = Math.min(T.state.length - 1, (t * T.fps) | 0)
      KEYS.forEach((k, j) => {
        s[k] = T.state[i][j]
      })
      s.ground = !!s.ground
      if (tick++ % 2 === 0) {
        const R = T.rivals[Math.min(T.rivals.length - 1, i >> 1)] || []
        rv.forEach((o, k) => {
          ;[o.dist, o.rel, o.rpm, o.pan] = R[k] || [99, 0, 0, 0]
        })
        a.rivals(rv)
      }
      a.update(1 / 60, s)
      a.setIntensity(s.level)
      while (e < T.events.length && T.events[e][0] <= t) {
        const [, f, ...x] = T.events[e++]
        a[f]?.(...x)
      }
    }
    turn()
    for (let n = step; n < secs * SR; n += step)
      c.suspend(n / SR).then(() => {
        turn()
        c.resume()
      })
    const y = await c.startRendering()
    window.Y = y

    // ---- the measuring: loudness (K-weighted, as in ITU-R BS.1770) of every track in tenths of a second, peaks, and what the car has over the music in each band
    const H = SR / 10,
      n = Math.floor(y.length / H),
      db = (v) => +(-0.691 + 10 * Math.log10(v + 1e-12)).toFixed(1),
      R = { secs, played, lufs: {}, peak: {} }
    TRACKS.forEach((track, q) => {
      const E = new Float64Array(n)
      let peak = 0
      for (const ch of [0, 1]) {
        const x = y.getChannelData(q * 2 + ch),
          f = [0, 0, 0, 0]
        for (let i = 0; i < n * H; i++) {
          const v = x[i]
          if (v > peak || -v > peak) peak = Math.abs(v)
          const u = 1.53512485958697 * v + f[0]
          f[0] = -2.69169618940638 * v + 1.69065929318241 * u + f[1]
          f[1] = 1.19839281085285 * v - 0.73248077421585 * u
          const w = u + f[2]
          f[2] = -2 * u + 1.99004745483398 * w + f[3]
          f[3] = u - 0.99007225036621 * w
          E[(i / H) | 0] += w * w
        }
      }
      R.lufs[track] = Array.from(E, (v) => db(v / H))
      R.peak[track] = +(20 * Math.log10(peak + 1e-9)).toFixed(2)
    })
    // how loud each sound is by itself at a gain of 1: its loudest tenth of a second, the average of its versions
    R.loud = {}
    for (const name of new Set(played.map((x) => x[1]))) {
      const all = a.bank[name].map(({ x, rate }) => {
        const h = Math.round(rate / 10),
          e = new Float64Array(x.length)
        // the same weighting, near enough at any rate: what lies under 60 Hz counts less, what lies over 1.5 kHz a little more
        let hp = 0,
          was = 0,
          lp = 0,
          sum = 0,
          best = 0
        const kh = Math.exp((-2 * Math.PI * 45) / rate),
          kl = 1 - Math.exp((-2 * Math.PI * 1500) / rate)
        for (let i = 0; i < x.length; i++) {
          const v = x[i] / 32767
          hp = kh * (hp + v - was)
          was = v
          lp += (hp - lp) * kl
          e[i] = (hp + 0.55 * (hp - lp)) ** 2
          sum += e[i] - (i >= h ? e[i - h] : 0)
          best = Math.max(best, sum)
        }
        return best / h
      })
      R.loud[name] = db((all.reduce((a, v) => a + v, 0) / all.length) * (loud('sfx') * loud('master')) ** 2)
    }
    // bands a third of an octave apart would be finer than the ear needs here: ten of them, an octave each but the lowest
    const N = 4096,
      win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)),
      cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N)),
      sin = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / N)),
      EDGE = [40, 90, 180, 300, 450, 650, 900, 1250, 1800, 2600, 3800, 5600, 9000],
      bands = (x, at) => {
        const re = new Float64Array(N),
          im = new Float64Array(N)
        for (let i = 0, j = 0; i < N; i++) {
          re[j] = win[i] * (x[at + i] || 0)
          let m = N >> 1
          while (j & m) {
            j ^= m
            m >>= 1
          }
          j |= m
        }
        for (let len = 2; len <= N; len *= 2)
          for (let i = 0; i < N; i += len)
            for (let k = 0; k < len / 2; k++) {
              const w = (k * N) / len,
                p = i + k,
                q = p + len / 2,
                a = re[q] * cos[w] + im[q] * sin[w],
                b = im[q] * cos[w] - re[q] * sin[w]
              re[q] = re[p] - a
              im[q] = im[p] - b
              re[p] += a
              im[p] += b
            }
        const out = EDGE.slice(1).map(() => 0)
        for (let k = 1; k < N / 2; k++) {
          const f = (k * SR) / N,
            j = EDGE.findIndex((x) => x > f) - 1
          if (j >= 0) out[j] += re[k] ** 2 + im[k] ** 2
        }
        return out
      },
      mono = (track) => {
        const q = TRACKS.indexOf(track) * 2,
          L = y.getChannelData(q),
          r = y.getChannelData(q + 1)
        return Float32Array.from(L, (v, i) => (v + r[i]) / 2)
      },
      car = mono('car'),
      others = [mono('music'), mono('hits')]
    // in how many bands the car stands above what would cover it (6 dB under whatever else sounds there), and by how much in the best one
    R.above = []
    for (let k = 0; k < n; k += 5) {
      const C = bands(car, k * H),
        O = others.map((x) => bands(x, k * H)),
        over = C.map((v, j) => 10 * Math.log10((v + 1e-9) / (O[0][j] + O[1][j] + 1e-9)) + 6)
      R.above.push([over.filter((v) => v > 0).length, +Math.max(...over).toFixed(1)])
    }
    return R
  },
  { from, secs, vol, base: opt('music', '/music/'), TRACKS }
)
if (opt('wavs')) {
  mkdirSync(opt('wavs'), { recursive: true })
  for (const [q, track] of TRACKS.entries()) {
    const all = []
    for (let at = 0; at < secs; at += 10) {
      const s = await p.evaluate(
        ({ q, at }) => {
          const L = Y.getChannelData(q * 2).subarray(at * 48000, (at + 10) * 48000),
            R = Y.getChannelData(q * 2 + 1).subarray(at * 48000, (at + 10) * 48000),
            o = new Float32Array(L.length * 2)
          for (let i = 0; i < L.length; i++) {
            o[2 * i] = L[i]
            o[2 * i + 1] = R[i]
          }
          const u = new Uint8Array(o.buffer),
            parts = []
          for (let i = 0; i < u.length; i += 0x8000) parts.push(String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)))
          return btoa(parts.join(''))
        },
        { q, at }
      )
      const raw = Buffer.from(s, 'base64')
      all.push(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)))
    }
    const whole = new Float32Array(all.reduce((n, x) => n + x.length, 0))
    let at = 0
    for (const x of all) {
      whole.set(x, at)
      at += x.length
    }
    wav(`${opt('wavs')}/${track}.wav`, whole)
  }
}
await b.close()
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(out))

// ---- the verdict
const mid = (x, q = 0.5) => {
    const s = x.filter((v) => v > -90).sort((a, b) => a - b)
    return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : -99
  },
  state = (k) => T.state[Math.min(T.state.length - 1, Math.floor((from + k / 10) * T.fps))],
  when = {
    straight: (s) => s[5] < 0.05 && s[1] > 0.7,
    'off the throttle': (s) => s[5] < 0.05 && s[1] < 0.1 && s[4] > 8,
    sliding: (s) => s[5] > 0.2
  },
  L = out.lufs,
  mean = (x) => 10 * Math.log10(x.reduce((a, v) => a + 10 ** (v / 10), 0) / x.length)
console.log(`${T.map}${T.mood ? ' by ' + T.mood : ''}, ${out.secs.toFixed(0)} s`)
console.log(
  `  whole ${mean(L.all).toFixed(1)} LUFS, quietest tenth ${mid(L.all, 0.1).toFixed(0)}, loudest 0.1 s ${Math.max(...L.all).toFixed(1)}; peak ${out.peak.all.toFixed(1)} dB after the limiter, ${out.peak.unlimited.toFixed(1)} before it; ` +
    `the limiter holds back more than 1 dB in ${((100 * L.all.filter((v, i) => L.unlimited[i] - v > 1).length) / L.all.length).toFixed(1)} % of the time`
)
for (const [name, is] of Object.entries(when)) {
  const at = L.car.map((_, i) => i).filter((i) => is(state(i)))
  if (at.length < 20) continue
  const half = out.above.filter((_, k) => is(state(k * 5)))
  console.log(
    `  ${name.padEnd(17)}${((100 * at.length) / L.car.length).toFixed(0).padStart(3)} %: car ${mid(at.map((i) => L.car[i])).toFixed(0)}, music ${mid(at.map((i) => L.music[i])).toFixed(0)}, hits ${mid(at.map((i) => L.hits[i])).toFixed(0)}` +
      ` | the car stands clear in ${mid(half.map((h) => h[0])).toFixed(0)} of 12 bands, best by ${mid(half.map((h) => h[1])).toFixed(0)} dB; covered completely ${((100 * half.filter((h) => h[0] === 0).length) / Math.max(1, half.length)).toFixed(0)} %`
  )
}
// every single noise, as loud as it was played: the crashes, and whatever else comes near them
const CRASH = new Set(
    'car stone wood metal glass cone fruit paper cloth foliage water person bell rip sticks boom land clunk touch chirp spray'.split(' ')
  ),
  most = {}
for (const [t, name, gain] of out.played) {
  const v = out.loud[name] + 20 * Math.log10(gain)
  if (!(most[name]?.[0] > v)) most[name] = [v, t]
}
const list = (is) =>
  Object.entries(most)
    .filter(([k]) => is(k))
    .sort((a, b) => b[1][0] - a[1][0])
    .slice(0, 7)
    .map(([k, [v, t]]) => `${k} ${v.toFixed(0)} (${t.toFixed(0)} s)`)
    .join(', ')
console.log(`  loudest crashes: ${list((k) => CRASH.has(k))}`)
console.log(`  loudest others:  ${list((k) => !CRASH.has(k))}`)
if (bad.length) console.log('  page errors:', bad.slice(0, 5))
