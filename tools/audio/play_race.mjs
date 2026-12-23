// Plays a race tape (race.mjs) through the real GameAudio, offline and exactly, and writes what comes out, one wav per bus.
//   node tools/audio/play_race.mjs <tape.json> <out folder> [--wavs /music/] [--only all,car,hits,music] [--from s] [--secs s] [--set music=0.6,...] [--src /src/audio/] [--simple 1: without AudioWorklet]
// Needs serve.mjs on 5320. Chromium cannot decode AAC, so the music comes from the wavs of make_music.py --wav, served with their own music.json.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { wav } from './car.mjs'
const [tape, dir, ...rest] = process.argv.slice(2),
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
  )
mkdirSync(dir, { recursive: true })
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
for (const bus of opt('only', 'all,car,hits,music').split(',')) {
  const r = await p.evaluate(
    async ({ bus, from, secs, vol, base, src }) => {
      const { GameAudio } = await import(src + 'index.js'),
        SR = 48000,
        c = new OfflineAudioContext(2, secs * SR, SR),
        a = new GameAudio({ base, context: c })
      a.setVolumes({ ...vol, ...(bus === 'music' ? { sfx: 0 } : bus === 'all' ? {} : { music: 0 }) })
      await a.unlock()
      while (Object.keys(a.bank).length < 30) await new Promise((r) => setTimeout(r, 50))
      await new Promise((r) => setTimeout(r, 400))
      if (bus !== 'car') await a.music(T.music) // silent for `hits`, but the glass needs to know the chords
      const s = { surface: 'asphalt', cam: 0.5 },
        keys = ['rpm', 'throttle', 'load', 'gear', 'speed', 'slip', 'drift', 'ground', 'surface', 'boost', 'scrape', 'timeScale'],
        step = 768
      let e = T.events.findIndex((x) => x[0] >= from)
      if (e < 0) e = 1e9
      const rv = [0, 1, 2, 3, 4].map(() => ({ dist: 99, rel: 0, rpm: 0, pan: 0 }))
      let tick = 0
      const turn = () => {
        const t = from + c.currentTime,
          i = Math.min(T.state.length - 1, (t * 60) | 0),
          q = T.state[i]
        for (let k = 0; k < 12; k++) s[keys[k]] = q[k]
        s.ground = !!q[7]
        s.chain = q[13]
        if (bus === 'hits') Object.assign(s, { timeScale: 0 })
        if (tick++ % 2 === 0) {
          const R = T.rivals[Math.min(T.rivals.length - 1, i >> 1)]
          if (R && bus !== 'hits') {
            R.forEach((x, k) => {
              rv[k].dist = x[0]
              rv[k].rel = x[1]
              rv[k].rpm = x[2]
              rv[k].pan = x[3]
            })
            a.rivals(rv)
          }
        }
        a.update(1 / 60, s)
        if (bus !== 'car' || true) a.setIntensity(q[12])
        while (e < T.events.length && T.events[e][0] <= t) {
          const [, f, ...x] = T.events[e++],
            own = f === 'shift' || f === 'skid' || f === 'land'
          if (bus === 'all' || bus === 'music' || (bus === 'car') === own) a[f]?.(...x)
        }
      }
      turn()
      for (let n = step; n < secs * SR; n += step)
        c.suspend(n / SR).then(() => {
          turn()
          c.resume()
        })
      const y = await c.startRendering(),
        L = y.getChannelData(0),
        R = y.getChannelData(1),
        o = new Float32Array(L.length * 2)
      for (let i = 0; i < L.length; i++) {
        o[2 * i] = L[i]
        o[2 * i + 1] = R[i]
      }
      const u = new Uint8Array(o.buffer),
        parts = []
      for (let i = 0; i < u.length; i += 0x8000) parts.push(String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)))
      a.dispose = null
      return btoa(parts.join(''))
    },
    { bus, from, secs, vol, base: opt('wavs', '/music/'), src: opt('src', '/src/audio/') }
  )
  const raw = Buffer.from(r, 'base64')
  wav(`${dir}/${bus}.wav`, new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)))
}
if (bad.length) console.log('page errors:', bad.slice(0, 5))
await b.close()
