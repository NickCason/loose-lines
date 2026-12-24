// node tools/intro.mjs <map> [out] [mode] [away]: the first seconds on a sheet, twelve pictures: it is drawn lying flat, folds up, and the reader dives into it. With away: how it is folded up again when one leaves
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const [map = 'test', out = 'shots/intro', mode = 'race', away = ''] = process.argv.slice(2),
  AT = [0.35, 0.8, 1.15, 1.45, 1.7, 1.95, 2.2, 2.5, 2.8, 3.1, 3.5, 4.3]
setTimeout(() => process.exit(3), 120000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  [w, h] = process.env.PHONE ? [390, 844] : [960, 540],
  p = await b.newPage({ viewport: { width: w, height: h } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500)))
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/?map=studio&mode=garage&fixed&mute`, { timeout: 60000 })
await p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 50 })
const pics = await p.evaluate(
  async ({ map, mode, AT, away }) => {
    const g = window.game,
      S = await g.open(map, mode),
      out = []
    g.paused = true // from here on the clock goes only when it is told to
    S.reset()
    if (away) {
      S.skip = true
      for (let i = 0; i < 60 * 16; i++) {
        S.frame(1 / 60, S.bots[0].step(1 / 60), g.aspect)
        if (i % 8 === 0) S.draw(1 / 60)
      }
      for (let i = 0; i < AT.length; i++) {
        S.putAway(i / (AT.length - 1), g.aspect)
        S.draw(0)
        out.push(g.canvas.toDataURL('image/jpeg', 0.88))
      }
      return out
    }
    let t = 0
    for (const at of AT) {
      for (; t < at; t += 1 / 60) S.frame(1 / 60, {}, g.aspect)
      S.draw(1 / 60)
      out.push(g.canvas.toDataURL('image/jpeg', 0.88))
    }
    return out
  },
  { map, mode, AT, away }
)
const f = pics.map((d, i) => {
  writeFileSync(`${out}_${i}.jpg`, Buffer.from(d.split(',')[1], 'base64'))
  return `${out}_${i}.jpg`
})
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
const cols = w > h ? 3 : 6
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  ...f.flatMap((x) => ['-i', x]),
  '-filter_complex',
  `${f.map((_, i) => `[${i}:v]scale=${Math.round(1920 / cols)}:-1[v${i}]`).join(';')};${f.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${f.length}:layout=${f
    .map((_, i) => {
      const x = i % cols,
        y = Math.floor(i / cols)
      return `${x ? Array(x).fill('w0').join('+') : '0'}_${y ? Array(y).fill('h0').join('+') : '0'}`
    })
    .join('|')}`,
  '-q:v',
  '3',
  `${out}_sheet.jpg`
])
console.log(`${out}_sheet.jpg`)
process.exit(0)
