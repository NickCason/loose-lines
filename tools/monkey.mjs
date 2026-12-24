// node tools/monkey.mjs [maps] [modes] [seconds]: somebody who presses everything (a mode with a 2 behind it, as in drift2: two of them; a map with a mood behind it, as in porto:rain: in that weather). Fast-forwards a run on every sheet in every mode with wild steering, UNDO, ink, camera, pause and the flip-book, and looks for errors, lost cars and things left behind on the graphics card.
import { chromium } from 'playwright'
const [maps = 'porto,sumi,works,fridge', modes = 'race,drift,free,trace', secs = 70] = process.argv.slice(2),
  PORT = process.env.PORT || 5310
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(process.env.LIMIT_MS || 170000)
).unref()
const b = await chromium.launch({
  channel: 'chromium',
  env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' }) },
  args: [
    '--headless=new',
    '--use-angle=gl-egl',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--mute-audio',
    '--js-flags=--expose-gc'
  ]
})
const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }),
  bad = new Map()
const note = (t) => bad.set(t.slice(0, 220), (bad.get(t.slice(0, 220)) || 0) + 1)
p.on('pageerror', (e) => note('ERROR ' + String(e.stack || e)))
p.on('console', (m) => {
  if (m.type() === 'error') note('CONSOLE ' + m.text())
})
await p.goto(`http://127.0.0.1:${PORT}/?map=studio&mode=garage&fixed`, { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 100 })
let fail = 0
for (const m of maps.split(','))
  for (const mode of modes.split(',')) {
    const r = await p
      .evaluate(
        async ({ m, mode, secs }) => {
          const g = window.game
          let seed = 7
          const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
            raf = () => new Promise((ok) => setTimeout(ok, 0))
          const two = mode.endsWith('2'),
            [id, mood] = m.split(':'),
            S = await g.open(id, two ? mode.slice(0, -1) : mode, { mood, ...(two ? { two: true } : {}) })
          if (!S) return { fail: 'did not open' }
          S.skip = true
          g.paused = true
          let steer = 0,
            hand = 0,
            undos = 0,
            books = 0,
            lost = 0,
            far = 0
          const inp = { steer: 0, throttle: 1, brake: 0, hand: 0, drift: 0, boost: 0 },
            t0 = performance.now()
          for (let i = 0; i < 60 * secs && !S.done; i++) {
            if (i % 20 === 0) {
              const o = S.bots?.[0]
              steer = rnd() < 0.55 && o ? null : rnd() * 2 - 1
              hand = rnd() < 0.3 ? 1 : 0
            }
            const auto = steer === null ? S.bots[0].step(1 / 60) : null
            Object.assign(inp, auto || { steer, throttle: rnd() < 0.96 ? 1 : 0, brake: 0 })
            if (hand) inp.hand = inp.drift = 1
            else if (!auto) inp.hand = inp.drift = 0
            inp.boost = rnd() < 0.3 ? 1 : 0
            inp.undo = false
            inp.tool = rnd() < 0.03
            if (i % 240 === 0)
              for (const [k, c] of S.cars.entries())
                if (!S.tools.hand[k]) S.tools.give(c, ['pencil', 'plane', 'eraser', 'ruler', 'ink', 'tape'][(i / 240 + k) % 6])
            if (S.phase === 'race' && rnd() < 0.004) {
              S.undo?.()
              undos++
            }
            if (rnd() < 0.002) S.back?.()
            S.frame(1 / 60, two ? { two: [inp, { ...inp, steer: -inp.steer, hand: !inp.hand, horn: rnd() < 0.02 }] } : inp, g.aspect)
            if (i % 10 === 0) S.draw(1 / 60)
            const c = S.car
            if (![c.x, c.y, c.z, c.vx, c.vz, c.yaw].every(Number.isFinite)) {
              lost = i
              break
            }
            far = Math.max(far, Math.abs(c.x), Math.abs(c.z))
            if (i % 900 === 899) {
              const f = g.flipbook(true)
              if (f) {
                books++
                for (const cam of f.cameras) {
                  f.camera = cam
                  f.t = f.from + rnd() * (f.to - f.from)
                  f.frame?.(1 / 60, g.aspect)
                  await raf()
                }
                g.flipbook(false)
              }
              g.paused = true
              await raf()
            }
          }
          // the good bits of it: a second and a half of them, and then somebody presses Back
          let film = 0
          if (g.canFilm) {
            const f = await g.goodBits()
            await new Promise((ok) => setTimeout(ok, 1500))
            film = Math.round(f?.seconds || 0)
            f?.stop()
          }
          const info = g.gl.info.memory
          return {
            s: Math.round((performance.now() - t0) / 1000),
            at: Math.round(S.time),
            done: S.done,
            undos,
            books,
            film,
            lost,
            far: Math.round(far),
            broken: S.solids.count,
            score: Math.round(S.score.total || 0),
            geo: info.geometries,
            tex: info.textures,
            prog: g.gl.info.programs.length,
            heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6)
          }
        },
        { m, mode, secs: +secs }
      )
      .catch((e) => ({ fail: String(e).slice(0, 300) }))
    if (r.fail || r.lost) fail++
    console.log(m.padEnd(7), mode.padEnd(6), JSON.stringify(r))
  }
for (const [t, n] of bad) console.log(n + ' x', t)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(fail || bad.size ? 1 : 0)
