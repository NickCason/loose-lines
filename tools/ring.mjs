// node tools/ring.mjs <map> [w h]: the drift ring at four angles, set by hand, to judge it as a drawing
import { chromium } from 'playwright'
import { execFileSync } from 'child_process'
const [map = 'sumi', w = 1280, h = 720] = process.argv.slice(2)
setTimeout(() => process.exit(3), 110000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
p.on('console', (m) => {
  if (/SHADER/.test(m.text())) console.log(m.text().slice(0, 700))
})
await p.goto(`http://127.0.0.1:5310/?map=${map}&mode=drift&skip&fixed&mute`, { timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 50 })
const f = []
await p.evaluate(
  `(() => { const S = game.session, R = S.road, i = 60 % R.n, y = R.yaw[i]; S.page.washSheet(1); S.page.u.uSkySoak.value = 1; window.__hold = (deg, gold) => { const c = S.car, a = deg / 57.3; c.x = R.x[i]; c.z = R.z[i]; c.y = R.y[i]; c.yaw = y + a; c.vx = Math.sin(y) * 24; c.vz = Math.cos(y) * 24; c.beta = a; c.slide = 1; c.yr = 0; c.speed = 24; c.fwd = 24 * Math.cos(a); c.grounded = true; c.steer = .4; c.wheelA = -a * .8; c.save(S.prev[0]); c.save(S.now[0]); S._step = () => { c.speed = 24; S.time += 1 / 120; S.tick++; S.score.inGold = gold; S.score.gold = gold ? 1.2 : 0 } } })(); void 0`
)
for (const [d, g] of [
  [14, false],
  [36, true],
  [52, false],
  [70, false]
]) {
  await p.evaluate(`__hold(${d}, ${g})`)
  await p.waitForTimeout(900)
  const n = `shots/ring_${d}.jpg`
  await p.screenshot({ path: n, type: 'jpeg', quality: 90 })
  f.push(n)
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...f.flatMap((x) => ['-i', x]),
  '-filter_complex',
  f.map((_, i) => `[${i}:v]scale=800:-1[v${i}]`).join(';') +
    ';' +
    f.map((_, i) => `[v${i}]`).join('') +
    'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0',
  '-q:v',
  '3',
  'shots/ring_sheet.jpg'
])
console.log('shots/ring_sheet.jpg')
process.exit(0)
