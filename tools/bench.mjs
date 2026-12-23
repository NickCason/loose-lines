// node tools/bench.mjs <map> [w h dpr q]: milliseconds a frame of the sheet costs along the road, on an integrated GPU (about a mid-range phone). NV=1 uses an NVIDIA card if there is one.
import { chromium } from 'playwright'
const [map, w = 844, h = 390, dpr = 1.5, q = 1] = process.argv.slice(2)
setTimeout(() => process.exit(3), 160000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, ...(process.env.NV ? { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' } : {}) },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 400)))
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/dev.html?map=${map}&dpr=${dpr}&q=${q}`, { timeout: 60000 })
await p.waitForFunction('window.dev && window.dev.frames > 4', null, { timeout: 90000, polling: 300 })
const r = await p.evaluate('window.dev.bench()'),
  ms = r.map((x) => x[1]).sort((a, b) => a - b)
console.log(
  map,
  'median',
  ms[ms.length >> 1],
  'ms, worst',
  ms[ms.length - 1],
  'ms;',
  'calls up to',
  Math.max(...r.map((x) => x[2])),
  'triangles up to',
  Math.max(...r.map((x) => x[3])) + 'k'
)
console.log(
  'heaviest',
  r
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map((x) => `s=${x[0]}: ${x[1]} ms ${x[2]} calls ${x[3]}k`)
    .join(' | ')
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
