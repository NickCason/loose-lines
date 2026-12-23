// node tools/share.mjs <picture> [out]: the picture people see when somebody sends them the link. A still from the game with the name drawn over it, 1200 x 630.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const [still, out = 'public/share.jpg'] = process.argv.slice(2)
setTimeout(() => process.exit(3), 120000).unref()
const b = await chromium.launch({ channel: 'chromium', args: ['--headless=new', '--no-sandbox', '--mute-audio', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
await p.goto(`http://127.0.0.1:${process.env.PORT || 5310}/?mute`, { waitUntil: 'load', timeout: 60000 })
await p.waitForSelector('.title .name', { timeout: 60000 })
await p.evaluate((src) => {
  document.getElementById('page').style.visibility = 'hidden'
  document.body.style.background = `url(${src}) 50% 62% / cover`
  document.head.append(Object.assign(document.createElement('style'), { textContent: '.begin,.desk,.pinup,.install,.skid{display:none!important}.title .name{left:4%!important;top:7%!important;width:60%!important;transform:rotate(-2.2deg)!important}*{animation-duration:.01s!important;animation-delay:0s!important}' }))
}, 'data:image/jpeg;base64,' + readFileSync(still).toString('base64'))
await p.waitForTimeout(2500)
await p.screenshot({ path: '/tmp/share.png' })
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '/tmp/share.png', '-vf', 'scale=1200:630:flags=lanczos', '-q:v', '3', out])
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
