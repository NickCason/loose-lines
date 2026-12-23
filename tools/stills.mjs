// node tools/stills.mjs <map> [--w 1600 --h 900 --secs 80 --paint sanguine --out shots/still] : let the bot drive, then photograph the best moments of the run with the flip-book's cameras
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const A = process.argv.slice(2),
  opt = { w: 1600, h: 900, secs: 80, paint: 'sanguine', out: 'shots/still', n: 4, cams: 'director,chase,trackside,helicopter' }
let map = 'porto'
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (opt[A[i].slice(2)] = A[++i]) : (map = A[i])
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 170000).unref()
const b = await chromium.launch({
  channel: 'chromium',
  env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' }) },
  args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
})
const p = await b.newPage({ viewport: { width: +opt.w, height: +opt.h } })
p.on('pageerror', (e) => console.log('ERROR', String(e.stack || e).slice(0, 300)))
await p.addInitScript(`localStorage.setItem('loose-lines', ${JSON.stringify(JSON.stringify({ paint: opt.paint, stripes: false }))})`)
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/?map=${map}&mode=race&mute&fixed&bot&skip`, {
  waitUntil: 'load',
  timeout: 60000
})
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 50 })
const list = await p.evaluate(async (o) => {
  const g = window.game,
    S = g.session
  g.paused = true
  for (let i = 0; i < 60 * o.secs && !S.done; i++) {
    const s = S.bots[0].step(1 / 60)
    S.frame(1 / 60, { ...s, boost: S.score.ink > 0.5 }, g.aspect)
    if (i % 8 === 0) S.draw(1 / 60)
    if (i % 600 === 0) await new Promise((r) => setTimeout(r, 0))
  }
  const F = g.flipbook(true)
  window.F = F
  const m = F.marks.filter((x) => /slide|smash|jump|gold/.test(x.what))
  return m.map((x) => [x.what, +x.t.toFixed(2), x.text])
}, opt)
console.log(JSON.stringify(list).slice(0, 900))
const files = []
const pick = list
  .filter((x) => x[0] === 'slide')
  .concat(list.filter((x) => x[0] !== 'slide'))
  .slice(0, +opt.n)
let k = 0
for (const [what, t] of pick)
  for (const cam of opt.cams.split(',')) {
    const d = await p.evaluate(
      async ({ t, cam }) => {
        const g = window.game,
          F = window.F
        F.playing = false
        F.camera = cam
        F.t = t + 0.5
        F.frame(0.016, g.aspect)
        F.frame(0.016, g.aspect)
        F.S?.draw?.(0)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        F.frame(0.001, g.aspect)
        return g.canvas.toDataURL('image/jpeg', 0.92)
      },
      { t, cam }
    )
    const f = `${opt.out}_${map}_${k++}.jpg`
    writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'))
    files.push(f)
    console.log(f, what, t, cam)
  }
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
const c = 4
if (files.length > 1)
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...files.flatMap((f) => ['-i', f]),
    '-filter_complex',
    `${files.map((_, i) => `[${i}:v]scale=480:-1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${files
      .map((_, i) => {
        const X = i % c,
          Y = Math.floor(i / c)
        return (X ? Array(X).fill('w0').join('+') : '0') + '_' + (Y ? Array(Y).fill('h0').join('+') : '0')
      })
      .join('|')}`,
    '-q:v',
    '3',
    `${opt.out}_${map}_sheet.jpg`
  ])
process.exit(0)
