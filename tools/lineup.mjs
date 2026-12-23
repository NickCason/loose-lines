// node tools/lineup.mjs [--cars 4H,HB] [--views f34,r34,side,top] [--sil 1] [--card 1] [--t 0.1,0.3 (clock times: the moving parts)] [--out shots/rivals/lineup] [--w 800 --h 450] [--map studio] : the rivals on clean paper, one row each. Views: f34 r34 side top rear front low group chase far40, or a JSON list [yaw, pitch, dist, fov, up]
// Run it through the lock: flock -w 170 /tmp/loose-shot.lock nice -n 12 node tools/lineup.mjs ...
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {}
for (let i = 0; i < A.length; i += 2) opt[A[i].slice(2)] = A[i + 1]
const W = +(opt.w || 800),
  H = +(opt.h || 450),
  out = opt.out || 'shots/rivals/lineup',
  IDS = ['4H', '2H', 'HB', '2B', '6B'],
  cars = (opt.cars || IDS.join(',')).split(',').map((c) => IDS.indexOf(c)),
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
const VIEWS = {
    f34: [0.62, 0.13, 11, 19, 0.62],
    r34: [2.55, 0.2, 11, 19, 0.66],
    side: [1.5708, 0.02, 14, 15.5, 0.72],
    top: [1.5708, 1.45, 14, 16, 0],
    rear: [3.14159, 0.12, 11, 15, 0.85],
    front: [0, 0.07, 11, 15, 0.8],
    low: [0.9, 0.02, 9, 32],
    chase: [3.0, 0.17, 9, 56, 0.9],
    far40: [3.05, 0.05, 40, 14, 0.7],
    group: null,
    groupr: null,
    road10: null,
    road20: null,
    road40: null
  },
  views = opt.views?.startsWith('[') ? JSON.parse(opt.views) : (opt.views || 'f34,r34,side,top').split(',').map((v) => VIEWS[v] ?? v) // road40: all five on a real road (--map porto --road 60), seen from 40 m behind through the game's lens
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 150000).unref()
fs.mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true })
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: NV },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(opt.dpr || 1) })
let said = 0
p.on('pageerror', (e) => said++ < 4 && console.log('PAGEERROR', String(e.stack || e).slice(0, 900)))
p.on('console', (m) => {
  if (/SHADER|LINK|rror/.test(m.text()) && !/404/.test(m.text()) && said++ < 8) console.log(m.text().slice(0, 900))
})
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/dev.html?map=${opt.map || 'studio'}&wash=${opt.wash ?? 1}&dpr=${opt.dpr || 1}`, {
  timeout: 60000
})
await p.waitForFunction('window.dev && window.dev.frames > 1', null, { timeout: 60000, polling: 50 })
console.log(
  await p.evaluate(
    async ([mod, sil, map, road, card]) => {
      document.getElementById('c').addEventListener('webglcontextlost', () => {
        window.lost = true
      })
      const { Rivals } = await import(mod),
        D = window.dev,
        P = D.page,
        t0 = performance.now(),
        R = new Rivals(P, 5, { cards: card }),
        ms = performance.now() - t0
      if (map === 'studio') {
        P.u.uFog.value.set(1e5, 1e6, 0, 0)
        P.u.uWash.value.set(0.85, 0.6, 0.25, 0.5)
        for (const a of R.cars) {
          a.u.uHatch.value[2] *= 1.6
        }
      } // colour and shading as strong as on the real sheets, not the garage's near-blank paper
      if (sil)
        for (const a of R.cars) {
          a.mf.fragmentShader = 'precision mediump float; out vec4 o; void main() { o = vec4(.12, .11, .14, 1.); }'
          a.ml.visible = false
          a.mf.vertexShader = a.mf.vertexShader.replace(
            'int b = int(aB.x + .5);',
            'int b = int(aB.x + .5); if (b == 10) { gl_Position = vec4(2., 2., 2., 1.); return; }'
          )
        }
      const L = P.road.length,
        S0 = +(road || 60)
      window.spot = (i, group) => {
        if (map !== 'studio') {
          const p = P.road.at(S0, (i - 2) * 2.75, {})
          return [p.x, p.y, p.z, p.yaw]
        }
        return flat(i, group)
      }
      const flat = (i, group) => (group ? [(i - 2) * 3.1, 0, 26 + Math.abs(i - 2) * -0.9] : [(i - 2) * 15, 0, 24])
      window.put = (group, steer = 0.3) => {
        for (let i = 0; i < 5; i++) {
          const [x, y, z, yaw = 0] = window.spot(i, group)
          R.place(i, { x, y, z, yaw, pitch: 0, roll: 0, steer, spin: 0.4 + i })
        }
      }
      window.put(false)
      window.look = (i, v, group) => {
        if (typeof v === 'string' && v.startsWith('road')) {
          const m = +v.slice(4),
            a = P.road.at((S0 - m + L) % L, 0, {}),
            b = P.road.at(S0 + 3, 0, {})
          return D.view({ fov: 58, from: [a.x, a.y + 1.95, a.z], to: [b.x, b.y + 0.9, b.z] })
        }
        R.cars.forEach((a, k) => {
          for (const q of a.sets) {
            q.f.visible = !!group || k === i
            q.l.visible = !sil && (!!group || k === i)
          }
        })
        const [x, , z] = window.spot(i, group),
          [yaw, pitch, d, fov, up = 0.5] = v
        D.view({
          fov,
          from: [x + Math.sin(yaw) * Math.cos(pitch) * d, up + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
          to: [x, up, z]
        })
      }
      const t1 = performance.now(),
        R2 = new Rivals(P, 5),
        ms2 = performance.now() - t1
      R2.dispose()
      return (
        `built in ${ms.toFixed(0)} ms, again in ${ms2.toFixed(0)} ms\n` +
        R.list.map((r, i) => `${r.id} ${r.name}: ${R.cars[i].sets[0].tris} triangles, ${R.cars[i].sets[0].lines} strokes`).join('\n')
      )
    },
    [opt.mod || '/src/race/rivals/index.js', !!opt.sil, opt.map || 'studio', opt.road, !!opt.card]
  )
)
const files = [],
  snap = async () => {
    const n = await p.evaluate('dev.frames')
    await p.waitForFunction(`dev.frames > ${n + 2}`, null, { polling: 16 })
    const f = `${out}_${files.length}.jpg`
    await p.screenshot({ path: f, type: 'jpeg', quality: 93 })
    files.push(f)
  }
for (const i of views.some((v) => typeof v === 'string') ? [2] : cars)
  for (const v of views)
    for (const t of opt.t ? opt.t.split(',') : [null]) {
      const g = typeof v === 'string'
      await p.evaluate(
        ([i, v, g, t]) => {
          if (t !== null) {
            dev.speed = 0
            dev.at(+t)
          }
          window.put(g, v[0] === Math.PI / 2 ? 0 : 0.3)
          window.look(i, v, g)
        },
        [i, g ? (v === 'group' ? [0.42, 0.16, 25, 34, 0.4] : v === 'groupr' ? [2.74, 0.17, 25, 34, 0.4] : v) : v, g, t]
      )
      await snap()
    }
if (await p.evaluate('!!window.lost')) console.log('CONTEXT LOST: the GPU was taken away part of the way, run it again')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
const n = files.length,
  c = +(opt.cols || views.length),
  k = Math.round(+(opt.sheet || 1600) / c)
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...files.flatMap((f) => ['-i', f]),
  ...(n > 1
    ? [
        '-filter_complex',
        files
          .map(
            (_, i) =>
              `[${i}:v]${opt.crop ? `crop=${opt.crop.split(',')[i % opt.crop.split(',').length]},` : ''}scale=${k}:-1:flags=lanczos[v${i}]`
          )
          .join(';') +
          ';' +
          files.map((_, i) => `[v${i}]`).join('') +
          `xstack=inputs=${n}:layout=` +
          files
            .map(
              (_, i) =>
                `${
                  i % c
                    ? Array(i % c)
                        .fill('w0')
                        .join('+')
                    : '0'
                }_${
                  Math.floor(i / c)
                    ? Array(Math.floor(i / c))
                        .fill('h0')
                        .join('+')
                    : '0'
                }`
            )
            .join('|')
      ]
    : ['-vf', `scale=${k}:-1`]),
  '-q:v',
  '2',
  out + '_sheet.jpg'
])
if (!opt.keep) for (const f of files) fs.unlinkSync(f)
console.log(out + '_sheet.jpg')
process.exit(0)
