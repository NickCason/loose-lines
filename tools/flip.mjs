// node tools/flip.mjs <map> [--secs 40 --mode race --w 1280 --h 720 --dpr 1 --out shots/flip/x --sheet 3 --cams chase,trackside --wild 1 --query q=2 --film 0.5 (the director's shots, half way through each)] t1 t2 'js@t3' ...     drive fast-forward with a hooligan at the wheel, open the flip-book, photograph it from each camera at each time (seconds after GO)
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
  out = opt.out || 'shots/flip/' + map,
  PORT = process.env.PORT || 5310,
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json',
  cams = (opt.cams || 'chase,trackside,wheel,helicopter').split(',')
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(opt.limit || 165) * 1000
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
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(opt.dpr || 1) })
const seen = new Map()
p.on('console', (m) => {
  const t = m.text(),
    k = t.slice(0, 60),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 4 && !/\[vite\]|favicon|404|AudioContext|GPU stall/.test(t)) console.log(t.slice(0, 1200))
})
p.on('pageerror', (e) => {
  const k = String(e).slice(0, 80),
    n = (seen.get(k) || 0) + 1
  seen.set(k, n)
  if (n < 3) console.log('PAGEERROR', String(e.stack || e).slice(0, 900))
})
await p.goto(`http://127.0.0.1:${PORT}/?map=${map}&mode=${opt.mode || 'race'}&bot&skip&fixed&mute${opt.query ? '&' + opt.query : ''}`, {
  waitUntil: 'load',
  timeout: 60000
})
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 100 })
console.log(
  await p.evaluate(
    `(async () => { const g = game, S = g.session, T = S.tape, wild = ${opt.wild ?? 1}; g.paused = true; g.set.boil = false; S.page.freeze = true; document.getElementById('ui').style.display = 'none'; document.head.insertAdjacentHTML('beforeend', '<style>body > div:not(#ui), body > button { display: none !important }</style>'); let n = 0; const t0 = performance.now(); while (S.time - T.t0 < ${opt.secs || 40} && !S.done && performance.now() - t0 < 80000) { for (let i = 0; i < 8; i++) { const t = S.time - T.t0, dt = 1 / 60, o = { ...S.bots[0].step(dt), boost: S.score.ink > 0.4 }, k = t % 11; if (wild && k > 7.6 && k < 9.2) { o.steer = Math.floor(t / 11) % 2 ? 1 : -1; o.hand = k < 8.5; o.throttle = 1; o.brake = 0 } S.frame(dt, o, g.aspect) } if (++n % 6 === 0) await new Promise((r) => setTimeout(r, 0)) } const t1 = performance.now(); const F = g.flipbook(true); F.playing = false; return JSON.stringify({ drove: Math.round(t1 - t0), open: Math.round(performance.now() - t1), to: F.to, mb: +(T.bytes / 1e6).toFixed(2), marks: F.marks.map((m) => m.t.toFixed(1) + ' ' + m.what + ' ' + m.text) }) })()`
  )
)
await p.waitForFunction('!document.querySelector(".flip.riffling")', null, { timeout: 20000, polling: 50 })
await p.waitForTimeout(200) // the screens riffle through it once by themselves
if (opt.film) {
  const L = await p.evaluate(
    `(() => { const F = game.session.flip; F.direct.work(); return F.direct.shots.map((s) => [s.a, s.b, s.cam + (s.at ? '*' : '') + (s.front ? ' front' : ''), s.slow ? s.slow[0] : 0]) })()`
  )
  console.log(L.map((s) => `${s[0].toFixed(1)}-${s[1].toFixed(1)} ${s[2]}${s[3] ? ' slow at ' + s[3].toFixed(1) : ''}`).join(' | '))
  at.length = 0
  cams.length = 0
  cams.push('director')
  for (const s of L) at.push(String((s[3] ? s[3] + 0.3 : s[0] + (s[1] - s[0]) * +opt.film).toFixed(2)))
}
const files = []
fs.mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true })
for (const q of at.length ? at : ['5', '20']) {
  const [js, t] = q.includes('@') ? [q.slice(0, q.lastIndexOf('@')), +q.slice(q.lastIndexOf('@') + 1)] : ['', +q]
  for (const c of cams) {
    await p.evaluate(
      `(() => { const F = game.session.flip; F.playing = false; F.camera = '${c}'; F.t = ${t}; ${js}; F.show(game.aspect); return F.shot })()`
    )
    await p.waitForTimeout(120)
    const f = `${out}_${String(t).replace('.', '_')}_${c}.jpg`
    await p.screenshot({ path: f, type: 'jpeg', quality: 90, timeout: 30000 })
    files.push(f)
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
if (opt.sheet) {
  const c = +opt.sheet,
    a = files.flatMap((f) => ['-i', f]),
    n = files.length
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...a,
    '-filter_complex',
    `${files.map((_, i) => `[${i}:v]scale=${Math.round(1600 / c)}:-1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=${files
      .map((_, i) => {
        const x = i % c,
          y = Math.floor(i / c)
        return (x ? Array(x).fill('w0').join('+') : '0') + '_' + (y ? Array(y).fill('h0').join('+') : '0')
      })
      .join('|')}`,
    '-q:v',
    '3',
    `${out}_sheet.jpg`
  ])
  console.log('sheet', `${out}_sheet.jpg`)
} else console.log(files.join('\n'))
process.exit(0)
