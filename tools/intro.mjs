// node tools/intro.mjs <map> [out]: the first seconds of a race, while the sheet draws itself
import { chromium } from 'playwright'
import { execFileSync } from 'child_process'
const map = process.argv[2] || 'test',
  out = process.argv[3] || 'shots/intro'
setTimeout(() => process.exit(3), 100000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
await p.goto(`http://127.0.0.1:5310/?map=${map}&mode=race&bot&fixed&mute`, { timeout: 60000 })
await p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 5 })
const f = []
for (const t of [0.25, 0.8, 1.5, 2.3, 3.1, 4.6]) {
  await p
    .waitForFunction(
      `(() => { const S = window.game.session; return S.phase !== 'intro' ? (S.phaseT + 3.6 >= ${t}) : S.phaseT >= ${t} })()`,
      null,
      { timeout: 20000, polling: 8 }
    )
    .catch(() => {})
  await p.screenshot({ path: `${out}_${f.length}.jpg`, type: 'jpeg', quality: 88 })
  f.push(`${out}_${f.length}.jpg`)
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...f.flatMap((x) => ['-i', x]),
  '-filter_complex',
  f.map((_, i) => `[${i}:v]scale=533:-1[v${i}]`).join(';') +
    ';' +
    f.map((_, i) => `[v${i}]`).join('') +
    'xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0',
  '-q:v',
  '3',
  out + '_sheet.jpg'
])
console.log(out + '_sheet.jpg')
process.exit(0)
