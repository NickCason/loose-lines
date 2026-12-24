// node tools/compile.mjs <query> [<query> ...]   How long the graphics driver takes to translate the shaders of a sheet, by kind (its first lines), the slowest first. On a weak card nobody waits longer for a sheet than for this.
//   query: porto, or map=porto&mood=night   PORT=5310
import { chromium } from 'playwright'
setTimeout(() => (console.log('WATCHDOG'), process.exit(3)), 165000).unref()
const b = await chromium.launch({
  channel: 'chromium',
  env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' }) },
  args: [
    '--headless=new',
    '--use-angle=gl-egl',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--mute-audio',
    '--disable-gpu-program-cache',
    '--disable-gpu-shader-disk-cache'
  ]
})
for (const q of process.argv.slice(2)) {
  const c = await b.newContext({ viewport: { width: 960, height: 540 } }),
    p = await c.newPage()
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 300)))
  p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)))
  await p.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype,
      link = G.linkProgram,
      source = G.shaderSource,
      attach = G.attachShader,
      text = new WeakMap(),
      parts = new WeakMap()
    window.links = []
    G.shaderSource = function (s, t) {
      text.set(s, t)
      return source.call(this, s, t)
    }
    G.attachShader = function (p, s) {
      parts.set(p, [...(parts.get(p) || []), text.get(s) || ''])
      return attach.call(this, p, s)
    }
    G.linkProgram = function (p) {
      const t = performance.now()
      link.call(this, p)
      this.getProgramParameter(p, this.LINK_STATUS) // waits for the driver
      const [a, z] = parts.get(p) || ['', ''],
        main = (s) => s.slice(s.lastIndexOf('void main')).split('\n').slice(1, 3).join(' ').trim().slice(0, 70)
      window.links.push({
        ms: Math.round(performance.now() - t),
        vs: a.length,
        fs: z.length,
        at: main(z) || main(a),
        lost: this.isContextLost()
      })
    }
  })
  const t = Date.now()
  await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/?${/=/.test(q) ? q : 'map=' + q}&mode=race&skip&mute&fixed`, {
    timeout: 60000
  })
  const ok = await p
    .waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 100000, polling: 100 })
    .then(() => true)
    .catch(() => false)
  const L = await p.evaluate('window.links')
  L.sort((a, b) => b.ms - a.ms)
  console.log(
    `\n${q} on ${process.env.INTEL ? 'the weak card' : 'the fast card'}: ${ok ? 'open' : 'NOT OPEN'} after ${((Date.now() - t) / 1000).toFixed(1)} s, ${L.length} shaders, ${(L.reduce((s, x) => s + x.ms, 0) / 1000).toFixed(1)} s in the driver`
  )
  const kinds = new Map()
  for (const x of L) kinds.set(x.at, [...(kinds.get(x.at) || []), x])
  for (const [at, K] of [...kinds]
    .map(([at, K]) => [at, K, K.reduce((s, x) => s + x.ms, 0)])
    .sort((a, b) => b[2] - a[2])
    .slice(0, 12))
    console.log(
      `${String(K.reduce((s, x) => s + x.ms, 0)).padStart(6)} ms  ${String(K.length).padStart(2)} x ${K[0].fs} characters  ${at}${K.some((x) => x.lost) ? '  THE CARD GAVE UP' : ''}`
    )
  await c.close()
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
