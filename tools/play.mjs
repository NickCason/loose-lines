// node tools/play.mjs <map> [--mode race --w 1280 --h 720 --dpr 1 --out shots/play --sheet 2 --touch 1] t1 t2 'js@t3' ...   play with the bot at the wheel; take a picture at each time (seconds after GO)
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {},
  at = []
let map = 'test'
for (let i = 0; i < A.length; i++) {
  if (A[i].startsWith('--')) opt[A[i].slice(2)] = A[++i]
  else if (/^[\d.]+$/.test(A[i]) || A[i].includes('@')) at.push(A[i])
  else map = A[i]
}
const W = +(opt.w || 1280),
  H = +(opt.h || 720),
  out = opt.out || 'shots/play_' + map,
  PORT = process.env.PORT || 5310,
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(opt.limit || 160) * 1000
).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: NV }) },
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
  p = await b.newPage({
    viewport: { width: W, height: H },
    deviceScaleFactor: +(opt.dpr || 1),
    hasTouch: !!opt.touch,
    isMobile: !!opt.touch
  })
const seen = new Map()
p.on('console', (m) => {
  const t = m.text(),
    k = t.slice(0, 60),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 4 && !/\[vite\]|favicon|404|AudioContext/.test(t)) console.log(t.slice(0, 1400))
})
p.on('pageerror', (e) => {
  const k = String(e).slice(0, 80),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 3) console.log('PAGEERROR', String(e.stack || e).slice(0, 900))
})
await p.goto(
  `http://127.0.0.1:${PORT}/?map=${map}&mode=${opt.mode || 'race'}&${opt.bot === '0' ? '' : 'bot&'}skip&fixed${opt.sound ? '' : '&mute'}${opt.q ? '&q=' + opt.q : ''}${opt.query ? '&' + opt.query : ''}`,
  { waitUntil: 'load', timeout: 60000 }
)
await p
  .waitForFunction('window.game && window.game.session && window.game.session.phase === "race"', null, { timeout: 60000, polling: 100 })
  .catch((e) => console.log('NOT RACING', e.message.slice(0, 160)))
const files = []
for (const q of at.length ? at : ['2']) {
  const [js, t] = q.includes('@') ? [q.slice(0, q.lastIndexOf('@')), +q.slice(q.lastIndexOf('@') + 1)] : ['', +q]
  await p
    .waitForFunction(`window.game.session.time - 100 >= ${t} || window.game.session.done`, null, { timeout: 90000, polling: 30 })
    .catch(() => console.log('late', t))
  if (js) {
    console.log(js.slice(0, 40), '->', await p.evaluate(js))
    await p.waitForTimeout(+(opt.wait || 60))
  }
  const f = `${out}_${String(t).replace('.', '_')}.jpg`
  fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true })
  await p.screenshot({ path: f, type: 'jpeg', quality: 90, timeout: 30000 })
  files.push(f)
}
console.log(
  await p.evaluate(
    `(() => { const g = window.game, S = g.session; return JSON.stringify({ frames: g.frames, ft: g.pace.ft.toFixed(1), sheetK: g.sheetK, info: S.page.info, r: S.result() }) })()`
  )
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
if (opt.sheet) {
  const c = +opt.sheet,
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
  console.log('sheet', `${out}_sheet.jpg`)
} else console.log(files.join('\n'))
process.exit(0)
