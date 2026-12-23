// node tools/car.mjs [out] [paint]: the car in the garage from several sides
import { chromium } from 'playwright'
import { execFileSync } from 'child_process'
const out = process.argv[2] || 'shots/carview',
  paint = process.argv[3]
setTimeout(() => process.exit(3), 100000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: 1100, height: 620 }, deviceScaleFactor: +(process.env.DPR || 1) })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 700)))
p.on('console', (m) => {
  if (/SHADER|rror/.test(m.text()) && !/404/.test(m.text())) console.log(m.text().slice(0, 500))
})
await p.goto(`http://127.0.0.1:5310/?map=studio&mode=garage&fixed&mute&dpr=${process.env.DPR || 1}&q=${process.env.Q || 2}`, {
  timeout: 60000
})
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 50 })
await p.evaluate(`document.getElementById('ui').style.display = 'none'; ${paint ? `game.save({ paint: '${paint}' });` : ''} void 0`)
const f = []
const V = process.env.VIEWS
  ? JSON.parse(process.env.VIEWS)
  : [
      [2.62, 0.16, 5.4],
      [0.62, 0.08, 5.4],
      [1.571, 0.05, 5.8],
      [3.6, 0.36, 5.2],
      [0.0, 0.06, 5.2],
      [3.14, 0.1, 5.2]
    ]
for (const [y, pt, d, doors = 0] of V) {
  await p.evaluate(
    `Object.assign(game.session.orbit ||= { idle: 0, doors: 0 }, { yaw: ${y}, pitch: ${pt}, dist: ${d}, idle: -99, doors: ${doors} }); void 0`
  )
  await p.waitForTimeout(doors ? 900 : 260)
  const n = `${out}_${f.length}.jpg`
  await p.screenshot({ path: n, type: 'jpeg', quality: 92 })
  f.push(n)
}
console.log(
  await p.evaluate(
    `JSON.stringify({ parts: Object.keys(game.session.hero.parts), hulls: game.session.hero.hulls.length, tris: game.gl.info.render.triangles })`
  )
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
const n = f.length,
  c = n > 1 ? 2 : 1
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...f.flatMap((x) => ['-i', x]),
  ...(n > 1
    ? [
        '-filter_complex',
        f.map((_, i) => `[${i}:v]scale=${process.env.DPR > 1 ? 1200 : 800}:-1[v${i}]`).join(';') +
          ';' +
          f.map((_, i) => `[v${i}]`).join('') +
          `xstack=inputs=${n}:layout=` +
          f
            .map(
              (_, i) =>
                `${i % c ? 'w0' : '0'}_${
                  Math.floor(i / c)
                    ? Array(Math.floor(i / c))
                        .fill('h0')
                        .join('+')
                    : '0'
                }`
            )
            .join('|')
      ]
    : []),
  '-q:v',
  '2',
  out + '_sheet.jpg'
])
console.log(out + '_sheet.jpg')
process.exit(0)
