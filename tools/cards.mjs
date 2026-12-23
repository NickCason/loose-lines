// node tools/cards.mjs      the five rivals as paper cut-outs for the interface: public/sheets/rivals.webp (one strip, 5 across, transparent round the cars). Run again when a rival changes. Through the lock, like the other picture tools.
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const W = 900,
  H = 600,
  dir = 'shots/ui/cut'
fs.mkdirSync(dir, { recursive: true })
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 150000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: W, height: H } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
for (const sil of [0, 1]) {
  await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/dev.html?map=studio&wash=1&dpr=1`, { timeout: 60000 })
  await p.waitForFunction('window.dev && window.dev.frames > 1', null, { timeout: 60000, polling: 50 })
  await p.evaluate(async (sil) => {
    const { Rivals } = await import('/src/race/rivals.js'),
      D = window.dev,
      P = D.page,
      R = new Rivals(P, 5)
    P.u.uFog.value.set(1e5, 1e6, 0, 0)
    P.u.uWash.value.set(0.85, 0.6, 0.25, 0.5)
    for (const a of R.cars) a.u.uHatch.value[2] *= 1.6
    if (sil)
      for (const a of R.cars) {
        a.mf.fragmentShader = 'precision mediump float; out vec4 o; void main() { o = vec4(.1, .1, .1, 1.); }'
        a.mf.vertexShader = a.mf.vertexShader.replace(
          'int b = int(aB.x + .5);',
          'int b = int(aB.x + .5); if (b == 10) { gl_Position = vec4(2., 2., 2., 1.); return; }'
        )
      }
    for (let i = 0; i < 5; i++) R.place(i, { x: (i - 2) * 15, y: 0, z: 24, yaw: 0, pitch: 0, roll: 0, steer: 0.3, spin: 0.4 + i })
    D.speed = 0
    window.look = (i) => {
      R.cars.forEach((a, k) => {
        for (const q of a.sets) {
          q.f.visible = k === i
          q.l.visible = !sil && k === i
        }
      })
      const x = (i - 2) * 15,
        z = 24,
        yaw = 0.66,
        pitch = 0.15,
        d = 12,
        up = 0.74
      D.view({
        fov: 23,
        from: [x + Math.sin(yaw) * Math.cos(pitch) * d, up + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
        to: [x, up, z]
      })
    }
  }, sil)
  for (let i = 0; i < 5; i++) {
    await p.evaluate(`dev.at(${100 + i * 0.37}); look(${i})`)
    const n = await p.evaluate('dev.frames')
    await p.waitForFunction(`dev.frames > ${n + 2}`, null, { polling: 16 })
    await p.screenshot({ path: `${dir}/${sil ? 'm' : 'c'}${i}.png` })
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
console.log(
  execFileSync(process.env.HOME + '/.venvs/loose-font/bin/python', [
    '-c',
    `
import numpy as np, sys; from PIL import Image, ImageFilter; from scipy import ndimage as nd
S = 440; out = Image.new('RGBA', (S * 5, 300))
for i in range(5):
    c = Image.open('${dir}/c%d.png' % i).convert('RGB'); m = np.asarray(Image.open('${dir}/m%d.png' % i).convert('RGB')).astype(int); a = m.sum(-1) < 190; l, n = nd.label(nd.binary_closing(a, iterations=3)); k = np.bincount(l.ravel()); k[0] = 0; a = np.isin(l, np.where(k > 900)[0])
    a = nd.binary_dilation(a, iterations=6); al = Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6)); al = al.point(lambda v: 0 if v < 96 else min(255, int((v - 96) * 3))); q = c.convert('RGBA'); q.putalpha(al); x0, y0, x1, y1 = al.getbbox(); q = q.crop((x0, y0, x1, y1)); s = min((S - 16) / q.width, 292 / q.height, 0.8); q = q.resize((round(q.width * s), round(q.height * s)), Image.LANCZOS); out.paste(q, (i * S + (S - q.width) // 2, 298 - q.height)); print(i, q.size)
out.save('public/sheets/rivals.webp', quality=78, method=6, alpha_quality=80); import os; print(out.size, os.path.getsize('public/sheets/rivals.webp') // 1000, 'kB')
bg = Image.new('RGB', out.size, '#f7efdb'); bg.paste(out, (0, 0), out); b2 = Image.new('RGB', out.size, '#18428a'); b2.paste(out, (0, 0), out); s = Image.new('RGB', (out.width, 600)); s.paste(bg, (0, 0)); s.paste(b2, (0, 300)); s.resize((1650, 450)).save('shots/ui/rivals.jpg', quality=90)
`
  ]).toString()
)
process.exit(0)
