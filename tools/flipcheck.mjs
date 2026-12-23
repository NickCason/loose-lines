// node tools/flipcheck.mjs <map> [--secs 60 --n 20 --mode race]: is a page the same whether you jumped to it or played up to it? Twenty random moments, every camera in turn, pixel by pixel, with the boil frozen. Also: is the colour on the sheet what the race left there, and does closing the book put everything back?
import { chromium } from 'playwright'
import fs from 'fs'
const A = process.argv.slice(2),
  opt = {}
let map = 'porto'
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (opt[A[i].slice(2)] = A[++i]) : (map = A[i])
const PORT = process.env.PORT || 5310,
  NV = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 168000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: NV }) },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: 960, height: 540 } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 900)))
p.on('console', (m) => {
  if (m.type() === 'error' && !/404/.test(m.text())) console.log(m.text().slice(0, 500))
})
await p.goto(`http://127.0.0.1:${PORT}/?map=${map}&mode=${opt.mode || 'race'}&bot&skip&fixed&mute`, { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 100 })
const r = await p.evaluate(
  async ({ secs, N }) => {
    const g = game,
      S = g.session,
      T = S.tape,
      gl = g.gl,
      W = g.canvas.width,
      H = g.canvas.height
    g.paused = true
    g.set.boil = false
    S.page.freeze = true
    document.getElementById('ui').style.display = 'none'
    let n = 0,
      undo = false
    const t0 = performance.now()
    // the race itself, drawn frame by frame like the real thing, so that the colour grows as it does on screen
    while (S.time - T.t0 < secs && !S.done && performance.now() - t0 < 90000) {
      for (let i = 0; i < 6; i++) {
        const t = S.time - T.t0,
          dt = 1 / 60,
          o = { ...S.bots[0].step(dt), boost: S.score.ink > 0.4 },
          k = t % 11
        if (k > 7.6 && k < 9.2) {
          o.steer = Math.floor(t / 11) % 2 ? 1 : -1
          o.hand = k < 8.5
          o.throttle = 1
          o.brake = 0
        }
        if (!undo && t > secs * 0.4) o.undo = undo = true
        S.frame(dt, o, g.aspect)
        S.page._stampStep(dt * (S.phase === 'rewind' ? 0 : S.scale))
      }
      S.draw(0)
      if (++n % 4 === 0) await new Promise((r) => setTimeout(r, 0))
    }
    const cx = gl.getContext(),
      read = () => {
        const a = new Uint8Array(W * H * 4)
        cx.readPixels(0, 0, W, H, cx.RGBA, cx.UNSIGNED_BYTE, a)
        return a
      },
      diff = (a, b) => {
        let n = 0,
          m = 0
        for (let i = 0; i < a.length; i++) {
          const d = Math.abs(a[i] - b[i])
          if (d > m) m = d
          if (d > 2) n++
        }
        return [m, +((n / a.length) * 100).toFixed(4)]
      }
    const paint = (rt) => {
        const w = rt.width,
          h = rt.height,
          q = new Uint8Array(w * h * 4),
          a = new Uint8Array(w * h)
        gl.setRenderTarget(rt)
        cx.readPixels(0, 0, w, h, cx.RGBA, cx.UNSIGNED_BYTE, q)
        gl.setRenderTarget(null)
        for (let i = 0; i < a.length; i++) a[i] = q[i * 4]
        return a
      },
      live0 = (() => {
        for (let i = 0; i < 130; i++) S.page._stampStep(1 / 60)
        return paint(S.page.paintRT)
      })()
    S.draw(0)
    const page0 = read(),
      before = { tex: S.data.tex.slice(), v: JSON.stringify(S.now.map((a) => [...a])), time: S.time }
    const t1 = performance.now(),
      F = g.flipbook(true),
      open = performance.now() - t1
    F.playing = false
    F.t = F.to
    F.seek(F.to)
    F.wash.at(T.t0 + F.to + 3)
    const back = paint(F.wash.base)
    let hit = 0,
      any = 0,
      worst = 0,
      sum = 0
    for (let i = 0; i < back.length; i++) {
      if (live0[i] < 3 && back[i] < 3) continue
      any++
      const d = Math.abs(back[i] - live0[i])
      sum += d
      worst = Math.max(worst, d)
      if (d > 24) hit++
    }
    const out = [],
      cams = ['chase', 'trackside', 'wheel', 'helicopter', 'orbit', 'director']
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let jump = 0,
      play = 0,
      frames = 0
    for (let k = 0; k < N; k++) {
      const t = F.from + 1 + rnd() * (F.to - F.from - 1),
        cam = cams[k % cams.length]
      F.camera = cam
      F.t = F.from + rnd() * (F.to - F.from)
      F.show(g.aspect)
      let q = performance.now()
      F.t = t
      F.show(g.aspect)
      jump += performance.now() - q
      const a = read(),
        a2 = (F.show(g.aspect), read())
      F.t = F.from + rnd() * (F.to - F.from)
      F.show(g.aspect)
      const s0 = Math.max(F.from, t - 2 - rnd() * 3)
      q = performance.now()
      for (let s = s0; s < t; s += 1 / 60) {
        F.t = s
        F.show(g.aspect)
        frames++
      }
      F.t = t
      F.show(g.aspect)
      play += performance.now() - q
      const b = read()
      out.push([+t.toFixed(2), cam, ...diff(a, b), 'again', ...diff(a, a2)])
      await new Promise((r) => setTimeout(r, 0))
    }
    g.flipbook(false)
    S.draw(0)
    const page1 = read()
    let tex = 0
    for (let i = 0; i < before.tex.length; i++) if (before.tex[i] !== S.data.tex[i]) tex++
    {
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const x = c.getContext('2d'),
        m = x.createImageData(W, H)
      for (let i = 0; i < W * H; i++) {
        const o = i * 4,
          y = (H - 1 - Math.floor(i / W)) * W + (i % W),
          q = y * 4,
          d = Math.max(Math.abs(page0[o] - page1[o]), Math.abs(page0[o + 1] - page1[o + 1]))
        for (let k = 0; k < 3; k++) m.data[q + k] = d > 2 ? (k ? 0 : 255) : page1[o + k] * 0.4 + 120
        m.data[q + 3] = 255
      }
      x.putImageData(m, 0, 0)
      window.shot = c.toDataURL('image/jpeg', 0.92)
    }
    const live1 = paint(S.page.paintRT)
    let lp = 0
    for (let i = 0; i < live0.length; i++) if (live0[i] !== live1[i]) lp++
    return {
      secs: +(S.time - T.t0).toFixed(1),
      open: +open.toFixed(0),
      notes: T.n,
      broken: S.solids.log.length,
      soaks: T.soaks.n,
      colour: {
        texels: any,
        worst,
        mean: +(sum / Math.max(1, any)).toFixed(2),
        'off by more than a tenth %': +((hit / Math.max(1, any)) * 100).toFixed(2)
      },
      pages: out,
      jump: +(jump / N).toFixed(1),
      play: +(play / frames).toFixed(2),
      closed: {
        table: tex,
        paint: lp,
        cars: before.v === JSON.stringify(S.now.map((a) => [...a])),
        time: before.time === S.time,
        page: diff(page0, page1)
      }
    }
  },
  { secs: +(opt.secs || 60), N: +(opt.n || 20) }
)
fs.mkdirSync('shots/flip', { recursive: true })
fs.writeFileSync('shots/flip/closed.jpg', Buffer.from((await p.evaluate('shot')).split(',')[1], 'base64'))
const bad = r.pages.filter((x) => x[2] > 2 && x[3] > 0.01) // (the weak card itself wavers by a step or two on a handful of pixels: `again` is the same page drawn twice)
for (const x of r.pages) console.log(x.join(' '))
delete r.pages
console.log(JSON.stringify(r))
console.log(bad.length ? bad.length + ' pages differ' : 'all pages the same')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
process.exit(0)
