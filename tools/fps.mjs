// node tools/fps.mjs <map> [w h dpr q secs]: real frame times of a race driven by a bot (MORE='two=facing' or any other piece of an address: something else), on an integrated GPU (NV=1: an NVIDIA card if there is one). Governor on, so it also shows where the sheet resolution settles.
import { chromium } from 'playwright'
const [map, w = 844, h = 390, dpr = 2, q = 1, secs = 18] = process.argv.slice(2)
setTimeout(() => process.exit(3), 170000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, ...(process.env.NV ? { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' } : {}) },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: true, isMobile: true })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
await p.goto(
  `http://127.0.0.1:${process.env.PORT || 5310}/?map=${map}&mode=race&bot&skip&mute&q=${q}${process.env.MORE ? '&' + process.env.MORE : ''}`,
  { timeout: 60000 }
)
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 90000, polling: 100 })
const r = await p.evaluate(
  `new Promise((ok) => { const a = [], t0 = performance.now(); let last = t0, js = 0, n = 0; const g = window.game, tick = g.tick.bind(g); g.tick = (t) => { const s = performance.now(); tick(t); js += performance.now() - s; n++ }; const f = (t) => { a.push(t - last); last = t; if (t - t0 < ${secs} * 1000) requestAnimationFrame(f); else { a.shift(); const s = [...a].sort((x, y) => x - y); ok({ fps: +(1000 / (a.reduce((x, y) => x + y, 0) / a.length)).toFixed(1), p50: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(1), p99: +s[Math.floor(s.length * .99)].toFixed(1), js: +(js / n).toFixed(2), sheetK: +g.sheetK.toFixed(2), info: g.session.page.info }) } }; requestAnimationFrame(f) })`
)
console.log(map, w + 'x' + h + '@' + dpr, JSON.stringify(r))
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
