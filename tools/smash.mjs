// node tools/smash.mjs <map> [index]: put the car in front of a house and floor it, then UNDO. A strip of pictures.
import { chromium } from 'playwright'
import { execFileSync } from 'child_process'
const map = process.argv[2] || 'test',
  nth = +(process.argv[3] || 2),
  wash = process.argv[4] || '1',
  PORT = process.env.PORT || 5310,
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 120000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: NV },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 600)))
await p.goto(`http://127.0.0.1:${PORT}/?map=${map}&mode=free&skip&fixed&mute`, { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 100 })
console.log(
  await p.evaluate(
    `(() => { const g = window.game, S = g.session, D = S.solids.d.solids, q = {}; const c = []; for (let i = 1; i < S.data.objects; i++) { const o = i * 16; if (D[o + 9] !== 2 || D[o + 10] || !(D[o + 11] & 1) || D[o + 7] > 1e5 || !(S.solids.kids.get(i))) continue; S.road.nearest(D[o], D[o + 1], -1, q); if (q.dist - q.w / 2 < 12 && Math.abs(D[o + 5] - q.y) < 2) c.push(i) } const i = c[${nth} % c.length], o = i * 16, r = S.road.nearest(D[o], D[o + 1], -1, {}), yaw = Math.atan2(D[o] - S.road.x[r.i], D[o + 1] - S.road.z[r.i]), k = S.car, back = r.w * 0.5 + 1; g.autopilot = false; const x = S.road.x[r.i] - Math.sin(yaw) * back * 0.3, z = S.road.z[r.i] - Math.cos(yaw) * back * 0.3; k.place(x, r.y, z, yaw); k.vx = Math.sin(yaw) * 24; k.vz = Math.cos(yaw) * 24; k.assist = 0; S.chase.snap(k); S.page.washSheet(${wash}); S.page.u.uSkySoak.value = 1; k.save(S.prev[0]); k.save(S.now[0]); g.input.keys.add('ArrowUp'); S.t0 = S.time; return c.length + ' houses, hitting ' + i + ' ' + S.solids.name(i) })()`
  )
)
const files = []
const shot = async (n) => {
  const f = `shots/smash_${n}.jpg`
  await p.screenshot({ path: f, type: 'jpeg', quality: 90 })
  files.push(f)
}
for (const t of [0.28, 0.45, 0.7, 1.15]) {
  await p.waitForFunction(`window.game.session.time - window.game.session.t0 >= ${t}`, null, { polling: 8, timeout: 20000 })
  await shot('a' + t)
}
console.log(
  await p.evaluate(
    `(() => { const S = window.game.session; return JSON.stringify({ broken: S.solids.count, log: S.solids.log.length, v: (S.car.speed * 3.6) | 0, undo: S.undo() }) })()`
  )
)
await p.waitForTimeout(620)
await shot('undo')
await p.waitForFunction('window.game.session.phase === "race"', null, { timeout: 8000, polling: 20 })
await shot('after')
console.log(
  await p.evaluate(
    `JSON.stringify({ log: window.game.session.solids.log.length, broken: window.game.session.solids.broken.reduce((a, b) => a + (b ? 1 : 0), 0) })`
  )
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...files.flatMap((f) => ['-i', f]),
  '-filter_complex',
  files.map((_, i) => `[${i}:v]scale=800:-1[v${i}]`).join(';') +
    ';' +
    files.map((_, i) => `[v${i}]`).join('') +
    `xstack=inputs=6:layout=0_0|w0_0|0_h0|w0_h0|0_h0+h0|w0_h0+h0`,
  '-q:v',
  '3',
  'shots/smash_sheet.jpg'
])
console.log('shots/smash_sheet.jpg')
process.exit(0)
