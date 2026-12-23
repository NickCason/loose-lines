// node tools/sheets.mjs porto sumi works [--spot hero]     the pictures of the sheet picker: public/sheets/<id>.webp painted, <id>-ink.webp not. Run again when a map changes.
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  k = A.indexOf('--spot'),
  spot = k < 0 ? 'hero' : A.splice(k, 2)[1],
  ids = A.length ? A : ['porto', 'sumi'],
  W = 1200,
  H = 840,
  PORT = process.env.PORT || 5310,
  tmp = 'shots/ui'
setTimeout(() => process.exit(3), 165000).unref()
fs.mkdirSync('public/sheets', { recursive: true })
fs.mkdirSync(tmp, { recursive: true })
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: W, height: H } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 400)))
for (const id of ids)
  for (const wash of [1, 0]) {
    await p.goto(`http://127.0.0.1:${PORT}/dev.html?map=${id}&dpr=1&wash=${wash}&q=2`, { waitUntil: 'load', timeout: 60000 })
    await p.waitForFunction('window.dev && window.dev.frames > 4', null, { timeout: 60000, polling: 200 })
    await p.evaluate(`dev.view({ spot: '${spot}' })`)
    await p.waitForTimeout(700)
    const f = `${tmp}/sheet_${id}_${wash}.png`
    await p.screenshot({ path: f })
    const o = `public/sheets/${id}${wash ? '' : '-ink'}.webp`
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      f,
      '-vf',
      'scale=760:-1:flags=lanczos',
      '-c:v',
      'libwebp',
      '-quality',
      wash ? '74' : '66',
      '-compression_level',
      '6',
      o
    ])
    fs.unlinkSync(f)
    console.log(o, (fs.statSync(o).size / 1000).toFixed(0) + ' kB')
  }
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
