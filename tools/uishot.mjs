// node tools/uishot.mjs <w> <h> <out> "js@ms" ... : open the game as people do, run steps, photograph each
import { chromium } from 'playwright'
const [w, h, out, ...steps] = process.argv.slice(2)
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 110000).unref()
const touch = +w < 1000
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1.5, hasTouch: touch, isMobile: touch })
const seen = new Set()
p.on('pageerror', (e) => {
  const k = String(e.stack || e).slice(0, 260)
  if (!seen.has(k)) {
    seen.add(k)
    console.log('PAGEERROR', k)
  }
})
await p.goto((process.env.URL || 'http://127.0.0.1:5310/') + (process.env.Q || ''), { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 100 }).catch(() => console.log('no session'))
let n = 0
for (const s of steps) {
  const k = s.lastIndexOf('@'),
    js = s.slice(0, k),
    ms = +s.slice(k + 1)
  if (js) {
    try {
      const r = await p.evaluate(js)
      if (r !== undefined) console.log(js.slice(0, 40), '->', JSON.stringify(r)?.slice(0, 200))
    } catch (e) {
      console.log('ERR', String(e).slice(0, 200))
    }
  }
  await p.waitForTimeout(ms)
  const f = `${out}_${n++}.jpg`
  await p.screenshot({ path: f, type: 'jpeg', quality: 88 })
  console.log(f)
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
