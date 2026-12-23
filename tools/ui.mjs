// node tools/ui.mjs [--w 1280 --h 720 --dpr 1 --touch 1 --q "map=sumi&mode=race&bot&skip&fixed&mute" --out shots/ui/x --sheet 2 --store '{"pages":3}'] step step ...     walk through the interface and photograph it
// steps: shot | shot:name | wait:ms | key:Enter | click:css | tap:css | text:Race (click the button with that text) | js:expression | until:expression
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {},
  steps = []
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (opt[A[i].slice(2)] = A[++i]) : steps.push(A[i])
const W = +(opt.w || 1280),
  H = +(opt.h || 720),
  out = opt.out || 'shots/ui/ui',
  PORT = process.env.PORT || 5310
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(opt.limit || 165) * 1000
).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: [
      '--headless=new',
      '--use-angle=gl-egl',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required'
    ]
  }),
  x = await b.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: +(opt.dpr || 1),
    hasTouch: !!opt.touch,
    isMobile: !!opt.touch
  }),
  p = await x.newPage()
const seen = new Map()
p.on('console', (m) => {
  const t = m.text(),
    k = t.slice(0, 60),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 3 && !/\[vite\]|favicon|AudioContext|GPU stall/.test(t)) console.log(t.slice(0, 600))
})
p.on('response', (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url())
})
p.on('pageerror', (e) => {
  const k = String(e).slice(0, 80),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 3) console.log('PAGEERROR', String(e.stack || e).slice(0, 900))
})
if (opt.store) await p.addInitScript(`localStorage.setItem('loose-lines', ${JSON.stringify(opt.store)})`)
await p.goto(`http://127.0.0.1:${PORT}/?${opt.q || 'mute&fixed'}`, { waitUntil: 'load', timeout: 60000 })
const files = []
let n = 0
for (const s of steps.length ? steps : ['wait:2500', 'shot']) {
  const k = s.indexOf(':'),
    c = k < 0 ? s : s.slice(0, k),
    v = k < 0 ? '' : s.slice(k + 1)
  try {
    if (c === 'wait') await p.waitForTimeout(+v)
    else if (c === 'down') await p.keyboard.down(v)
    else if (c === 'up') await p.keyboard.up(v)
    else if (c === 'key') await p.keyboard.press(v)
    else if (c === 'click') await p.click(v, { timeout: 5000 })
    else if (c === 'tap') await p.tap(v, { timeout: 5000 })
    else if (c === 'text')
      await p
        .locator('.screen.open button', { hasText: new RegExp(v, 'i') })
        .first()
        .click({ timeout: 5000 })
    else if (c === 'js') console.log('js ->', JSON.stringify(await p.evaluate(v))?.slice(0, 1500))
    else if (c === 'until') await p.waitForFunction(v, null, { timeout: 90000, polling: 30 })
    else if (c === 'shot') {
      const f = `${out}_${v || n++}.jpg`
      fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true })
      await p.screenshot({ path: f, type: 'jpeg', quality: 90, timeout: 30000 })
      files.push(f)
    }
  } catch (e) {
    console.log('STEP', s, String(e.message).split('\n').slice(0, 4).join(' | ').slice(0, 400))
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
if (opt.sheet && files.length > 1) {
  const c = +opt.sheet,
    a = files.flatMap((f) => ['-i', f]),
    m = files.length
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...a,
    '-filter_complex',
    `${files.map((_, i) => `[${i}:v]scale=${Math.round((opt.sheetw || 1600) / c)}:-1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${m}:layout=${files
      .map((_, i) => {
        const X = i % c,
          Y = Math.floor(i / c)
        return (X ? Array(X).fill('w0').join('+') : '0') + '_' + (Y ? Array(Y).fill('h0').join('+') : '0')
      })
      .join('|')}`,
    '-q:v',
    '3',
    `${out}_sheet.jpg`
  ])
  console.log('sheet', `${out}_sheet.jpg`)
} else console.log(files.join('\n'))
process.exit(0)
