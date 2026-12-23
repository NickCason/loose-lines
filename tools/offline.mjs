// node tools/offline.mjs: does the installed game keep its promise? Builds it, serves it from a folder as GitHub Pages does, and then takes the network away, makes it hang, and publishes a new version while an old window is open.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

const DIR = mkdtempSync(join(tmpdir(), 'loose-offline-')),
  TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.m4a': 'audio/mp4',
    '.glb': 'model/gltf-binary'
  }
setTimeout(() => (console.log('WATCHDOG'), process.exit(3)), 170000).unref()
execFileSync('npx', ['vite', 'build', '--outDir', join(DIR, 'one'), '--emptyOutDir'], { stdio: 'ignore' })

// the next version: the same game with other file names, as after any change
cpSync(join(DIR, 'one'), join(DIR, 'two'), { recursive: true })
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)])),
  code = readdirSync(join(DIR, 'two/assets')).filter((f) => /\.(js|css)$/.test(f))
for (const f of walk(join(DIR, 'two')).filter((f) => /\.(js|css|html)$/.test(f))) {
  let t = readFileSync(f, 'utf8')
  for (const c of code) t = t.replaceAll(c, c.replace(/-(?=[^-]*$)/, '-2'))
  writeFileSync(f, t.replace(/loose-lines-[0-9a-f]{10}/, 'loose-lines-2222222222').replace('<title>Loose Lines', '<title>Loose Lines two'))
}
for (const c of code) renameSync(join(DIR, 'two/assets', c), join(DIR, 'two/assets', c.replace(/-(?=[^-]*$)/, '-2')))

let version = 'one',
  mode = 'well',
  stuck = []
/** The signal is back: what was waiting for an answer breaks off, or it would hold every line to the server. */
const well = () => {
  mode = 'well'
  for (const a of stuck.splice(0)) a.destroy()
}
const server = http.createServer((q, a) => {
  if (mode === 'hangs' || (mode === 'crawls' && !q.url.endsWith('/'))) return stuck.push(a)
  const path = new URL(q.url, 'http://x').pathname
  if (!path.startsWith('/loose-lines/')) return a.writeHead(404).end()
  const f = join(DIR, version, path.slice(13) || 'index.html')
  try {
    const body = readFileSync(f)
    a.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body)
  } catch {
    a.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const URL0 = `http://127.0.0.1:${server.address().port}/loose-lines/`
let failed = 0
const say = (ok, what, more = '') => {
  if (!ok) failed++
  console.log(ok ? 'ok   ' : 'FAIL ', what, more)
}

const b = await chromium.launch({
    channel: 'chromium',
    args: ['--headless=new', '--no-sandbox', '--mute-audio', '--use-angle=gl-egl', '--ignore-gpu-blocklist']
  }),
  x = await b.newContext({ viewport: { width: 640, height: 320 } }),
  open = async (url = URL0) => {
    const p = await x.newPage()
    p.t0 = Date.now()
    await p.goto(url, { waitUntil: 'commit', timeout: 30000 })
    return p
  },
  up = (p, ms = 30000) =>
    p.waitForFunction('window.game?.session', null, { timeout: ms, polling: 50 }).then(
      () => ((Date.now() - p.t0) / 1000).toFixed(1) + ' s',
      () => null
    )

let p = await open()
say(await up(p), 'first visit starts')
const inside = () =>
  p.evaluate(async () => {
    const n = (await caches.keys()).find((k) => k.startsWith('loose-lines-')),
      k = n ? (await (await caches.open(n)).keys()).map((r) => r.url) : []
    return k.filter((u) => /\.m4a/.test(u)).length >= 13 && k.some((u) => /\/ray\.glb/.test(u)) ? k.length : 0
  })
let kept = 0
for (let i = 0; i < 80 && !(kept = await inside()); i++) await p.waitForTimeout(250)
say(kept, 'everything is kept, music too', kept + ' files')
await p.close()

mode = 'hangs'
p = await open()
const slow = await up(p)
say(slow && parseFloat(slow) < 12, 'starts when the network never answers', slow || 'no')
await p.evaluate(`game.open('works', 'race').then((s) => (window.opened = !!s))`)
say(
  await p.waitForFunction('window.opened', null, { timeout: 30000 }).then(
    () => true,
    () => false
  ),
  '... and opens a sheet it has not shown yet'
)
say(
  await p.evaluate(`fetch(performance.getEntriesByType('resource').map((r) => r.name).find((n) => /glb/.test(n))).then((r) => r.ok)`),
  '... with the car'
)
await p.close()

well()
p = await open(URL0 + 'share.jpg')
await p.close()
mode = 'hangs'
p = await open()
say(await up(p), 'looking at a picture by its own address does not replace the start page')

well()
version = 'two'
mode = 'crawls' // right after a release, on a bad line: the start page comes through, its code does not
const old = p
p = await open()
say(await up(p, 20000), 'starts from the installed copy while a new version cannot get through', await p.title())
await p.close()
well()
p = await open()
await up(p)
for (let i = 0; i < 120 && !(await p.title().catch(() => '')).endsWith('two'); i++) await new Promise((ok) => setTimeout(ok, 250))
say((await p.title()).endsWith('two'), 'a new version takes over by itself while nobody has touched the title')
say(await up(p), '... and starts')
await old.evaluate(`game.open('sumi', 'race').then((s) => (window.opened = !!s), (e) => (window.opened = String(e)))`)
say(
  (await old.waitForFunction('window.opened', null, { timeout: 30000 }).then(
    (h) => h.jsonValue(),
    () => 0
  )) === true,
  'the old window still opens its sheets'
)
await old.close()
await p.close()
await new Promise((ok) => setTimeout(ok, 1500))
p = await open()
await up(p)
await new Promise((ok) => setTimeout(ok, 1500))
await p.close()
mode = 'hangs'
p = await open()
say(
  (await up(p)) && (await p.title()).endsWith('two'),
  'with every old window shut, the new version is the one that is installed',
  await p.title()
)
say(
  await p.evaluate(async () => {
    const all = (await caches.keys()).filter((k) => k.startsWith('loose-lines-')),
      k = (await (await caches.open(all[0])).keys()).filter((r) => /\.m4a/.test(r.url))
    return all.length === 1 && k.length >= 13
  }),
  '... with its music, and nothing left of the old one'
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
rmSync(DIR, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
