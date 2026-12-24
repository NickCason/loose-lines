// node tools/undo.mjs [map] [x z]: fall into the deepest hole of a map in the real game, and check that UNDO and the rescue bring the car back to the road, standing still
import { chromium } from 'playwright'
const [map = 'works', X = 198, Z = -212] = process.argv.slice(2) // (where the holes are: tools/pits.mjs)
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 160000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: 640, height: 360 } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 400)))
await p.goto(`http://127.0.0.1:5310/?map=${map}&mode=free&skip&fixed&mute&q=0`, { timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 90000, polling: 50 })
let bad = 0
const say = (n, ok, s) => {
    if (!ok) bad++
    console.log(ok ? 'ok  ' : 'BAD ', n, s)
  },
  look = () =>
    p
      .evaluate(
        `(() => { const S = game.session, c = S.car; S._step({ steer: 0, throttle: 0, brake: 0 }); return JSON.stringify({ on: c.on, up: +(c.y - c.c.roadY).toFixed(2), v: +c.speed.toFixed(2), s: Math.round(c.s), d: +c.d.toFixed(1), facing: +Math.cos(c.yaw - S.road.yaw[c.hint]).toFixed(2), phase: S.phase, t: +S.time.toFixed(1) }) })()`
      )
      .then(JSON.parse)
// time runs by hand, so the test is quick and exact on a slow machine
await p.evaluate(
  `(() => { const S = game.session; window.__run = (sec, inp, pit) => { for (let i = 0; i < sec * 120; i++) { if (!pit) S.pitT = S.jamT = 0; S._step(inp) } }; window.__fall = (x, z) => { const c = S.car, y = S.ground.land(+x, +z); c.place(+x, y, +z, 1); c.y = y; c.ls = c.s }; game.autopilot = false; game.tick = ((old) => (t) => { if (window.__hold) return; old.call(game, t) })(game.tick); window.__hold = true })(); void 0`
)
const drive = () =>
    p.evaluate(`(() => { const S = game.session; for (let i = 0; i < 240; i++) S._step(S.bots[0].step(1 / 120)); return S.car.speed })()`),
  undo = async () => {
    const r = await p.evaluate(
      `(() => { const S = game.session, ok = S.undo(); let n = 0; while (S.phase === 'rewind' && n++ < 400) S.frame(1 / 60, {}, 1.7); return JSON.stringify({ ok, n }) })()`
    )
    return JSON.parse(r)
  }
await drive()
await p.evaluate(`__fall(${X}, ${Z}); __run(4, { steer: 0, throttle: 0, brake: 0 }, false)`)
const hole = await look()
say('in the hole', !hole.on || hole.up < -3, JSON.stringify(hole))
let u = await undo(),
  a = await look()
say('UNDO after 4 s', u.ok && a.on && Math.abs(a.up) < 0.4 && a.v < 1 && a.facing > 0.95, JSON.stringify(a))
await drive()
await p.evaluate(`__fall(${X}, ${Z}); __run(16, { steer: 0, throttle: 0, brake: 0 }, false)`)
u = await undo()
a = await look()
say('UNDO after 16 s, longer than it can remember', u.ok && a.on && Math.abs(a.up) < 0.4 && a.v < 1 && a.facing > 0.95, JSON.stringify(a))
await drive()
await p.evaluate(`__fall(${X}, ${Z}); __run(8, { steer: 0, throttle: 0, brake: 0 }, true)`)
a = await look()
say('rescue from a hole, hands off', a.on && Math.abs(a.up) < 0.4, JSON.stringify(a))
await drive()
await p.evaluate(
  `(() => { const S = game.session, c = S.car; S.home && 0; const q = S.solids; q.__car = q.car; q.car = (k, t, by) => { if (k === c) { c.vx = c.vz = 0; c.speed = 0 } }; __run(3, { steer: 0, throttle: 1, brake: 0 }, true); q.car = q.__car })()`
)
a = await look()
say('jammed with the throttle open', a.on, JSON.stringify(a))
await drive()
await drive()
u = await undo()
a = await look()
say('UNDO on an open road', u.ok && a.on && a.v < 1 && a.facing > 0.95, JSON.stringify(a))
console.log(bad ? `FAIL (${bad})` : 'PASS')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(bad ? 1 : 0)
