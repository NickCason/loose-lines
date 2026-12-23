// node tools/shot.mjs <map> [--w 1280 --h 720 --dpr 1 --wash 1 --q 1 --out shots/x --sheet cols] name='{"s":10}' ...      pictures of a map from given views
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {},
  views = []
let map = 'test'
for (let i = 0; i < A.length; i++) {
  if (A[i].startsWith('--')) opt[A[i].slice(2)] = A[++i]
  else if (A[i].includes('=')) {
    const k = A[i].indexOf('=')
    views.push([A[i].slice(0, k), A[i].slice(k + 1)])
  } else map = A[i]
}
const W = +(opt.w || 1280),
  H = +(opt.h || 720),
  out = opt.out || 'shots/' + map,
  PORT = process.env.PORT || 5310,
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(opt.limit || 150) * 1000
).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: NV }) },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(opt.dpr || 1) })
const seen = new Map()
p.on('console', (m) => {
  const t = m.text(),
    k = t.slice(0, 60),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 4 && !/\[vite\]|favicon|404/.test(t)) console.log(t.slice(0, 1500))
})
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 900)))
await p.goto(
  `http://127.0.0.1:${PORT}/dev.html?map=${map}&dpr=${opt.dpr || 1}&wash=${opt.wash ?? 1}&q=${opt.q ?? 1}${opt.medium ? '&medium=' + opt.medium : ''}`,
  { waitUntil: 'load', timeout: 60000 }
)
await p
  .waitForFunction('window.dev && window.dev.frames > 4', null, { timeout: 60000, polling: 300 })
  .catch((e) => console.log('NOT READY', e.message.slice(0, 200)))
const files = []
for (const [name, js] of views.length ? views : [['a', '{}']]) {
  await p.evaluate(`(async () => { const v = ${js}; if (v.do) await eval(v.do); window.dev.view(v) })()`)
  await p.waitForTimeout(+(opt.wait || 350))
  const f = `${out}_${name}.jpg`
  fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true })
  await p.screenshot({ path: f, type: 'jpeg', quality: 90, timeout: 30000 })
  files.push(f)
}
console.log(await p.evaluate('JSON.stringify({ fps: window.dev?.fps?.toFixed(1), ...window.dev?.page.info })'))
await b.close()
if (opt.sheet) {
  const c = +opt.sheet,
    r = Math.ceil(files.length / c),
    a = files.flatMap((f) => ['-i', f]),
    n = files.length,
    s = `${files.map((_, i) => `[${i}:v]scale=${Math.round(1600 / c)}:-1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=${files
      .map((_, i) => {
        const x = i % c,
          y = Math.floor(i / c)
        return (x ? Array(x).fill('w0').join('+') : '0') + '_' + (y ? Array(y).fill('h0').join('+') : '0')
      })
      .join('|')}`
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...a,
    ...(n > 1 ? ['-filter_complex', s] : ['-vf', 'scale=1600:-1']),
    '-q:v',
    '3',
    `${out}_sheet.jpg`
  ])
  console.log('sheet', `${out}_sheet.jpg`, r)
} else console.log(files.join('\n'))
process.exit(0)
