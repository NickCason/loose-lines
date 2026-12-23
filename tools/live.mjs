// node tools/live.mjs <url> [w h dpr]: open a built copy at the address people use, start a race from the menu by touch, and report
import { chromium } from 'playwright'
const [url, w = 844, h = 390, dpr = 2] = process.argv.slice(2)
setTimeout(() => process.exit(3), 100000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: true, isMobile: true })
const bad = []
p.on('pageerror', (e) => bad.push('PAGEERROR ' + String(e.stack || e).slice(0, 300)))
p.on('console', (m) => {
  if (m.type() === 'error') bad.push(m.text().slice(0, 200))
})
p.on('requestfailed', (r) => bad.push('FAILED ' + r.url()))
p.on('response', (r) => {
  if (r.status() >= 400) bad.push(r.status() + ' ' + r.url())
})
const t = Date.now()
await p.goto(url, { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 100 })
console.log('first picture', Date.now() - t, 'ms; secure', await p.evaluate('isSecureContext'))
await p.waitForTimeout(1500)
await p.screenshot({ path: 'shots/live_title.jpg', type: 'jpeg', quality: 85 })
const btn = await p.$('#ui button')
if (btn) {
  console.log('tapping', (await btn.textContent()).trim())
  await btn.tap()
  await p
    .waitForFunction('window.game?.session?.phase === "race" && window.game.session.mode !== "show"', null, {
      timeout: 60000,
      polling: 100
    })
    .catch(() => bad.push('race did not start'))
  await p.waitForTimeout(2500)
  await p.screenshot({ path: 'shots/live_race.jpg', type: 'jpeg', quality: 85 })
  console.log(
    await p.evaluate('JSON.stringify({ map: game.session.map.id, v: (game.session.car.speed * 3.6) | 0, audio: game.audio?.ctx?.state })')
  )
}
console.log(bad.length ? bad.slice(0, 8).join('\n') : 'no errors')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
