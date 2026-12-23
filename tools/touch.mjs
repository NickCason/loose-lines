// node tools/touch.mjs <map>: drive with two real thumbs (CDP touch events), the way a phone does. Prints what the car did.
import { chromium } from 'playwright'
const map = process.argv[2] || 'sumi'
setTimeout(() => process.exit(3), 100000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  x = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
  p = await x.newPage(),
  c = await x.newCDPSession(p)
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/?map=${map}&mode=free&skip&fixed&mute`, { timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 50 })
const T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) }),
  S = () =>
    p.evaluate(
      `(() => { const S = game.session, c = S.car, t = game.ui.touch; return { v: (c.speed * 3.6) | 0, ang: (c.beta * 57.3) | 0, slide: c.slide, steer: +c.steer.toFixed(2), drift: t.drift, touch: +t.steer.toFixed(2), ink: +S.score.ink.toFixed(2) } })()`
    )
await T('touchStart', [[1, 160, 280]])
console.log('thumb down', JSON.stringify(await S()))
await p.waitForTimeout(1700)
console.log('auto throttle', JSON.stringify(await S()))
for (let i = 1; i <= 6; i++) {
  await T('touchMove', [[1, 160 - i * 13, 280]])
  await p.waitForTimeout(16)
}
console.log('slid left', JSON.stringify(await S()))
const d = await p.evaluate(
  `(() => { const e = [...document.querySelectorAll('#ui *')].find((q) => /DRIFT/i.test(q.textContent) && !q.children.length) || document.querySelector('[data-touch=drift]'); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`
)
await T('touchStart', [
  [1, 82, 280],
  [2, ...d]
])
await p.waitForTimeout(280)
console.log('drift held', JSON.stringify(await S()))
await T('touchEnd', [[2, ...d]])
await p.waitForTimeout(500)
console.log('drift let go, still steering', JSON.stringify(await S()))
await p.screenshot({ path: 'shots/touch.jpg', type: 'jpeg', quality: 88 })
for (let i = 1; i <= 5; i++) {
  await T('touchMove', [[1, 82 + i * 26, 280]])
  await p.waitForTimeout(16)
}
await p.waitForTimeout(450)
console.log('swung right', JSON.stringify(await S()))
await T('touchEnd', [])
await p.waitForTimeout(700)
console.log('hands off', JSON.stringify(await S()))
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
