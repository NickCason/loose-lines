// node tools/renew.mjs <folder> <folder> ...: built versions, oldest first. Somebody who has the first one comes back after each of the others was put out: what do they get, and when?
// Without folders: this game as it is built now, and the same with other names after it. In all three engines, because Firefox tells its workers less than the others do.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import * as pw from 'playwright'

const DIR = mkdtempSync(join(tmpdir(), 'loose-renew-')),
  TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.m4a': 'audio/mp4',
    '.glb': 'model/gltf-binary',
    '.woff2': 'font/woff2'
  },
  main = (d) => readFileSync(join(d, 'index.html'), 'utf8').match(/index-[\w-]+\.js/)[0]
let V = process.argv
  .slice(2)
  .filter((a) => existsSync(join(a, 'index.html')))
  .map((a) => resolve(a))
const engines = process.argv.slice(2).filter((a) => pw[a]?.launch)
if (!V.length) {
  execFileSync('npx', ['vite', 'build', '--outDir', join(DIR, 'one'), '--emptyOutDir'], { stdio: 'ignore' })
  V = ['one']
}
/** The same game under other names, as after any change. */
const next = (from, name, mark) => {
  const to = join(DIR, name),
    was = main(from),
    now = `index-${name}.js`
  cpSync(from, to, { recursive: true })
  renameSync(join(to, 'assets', was), join(to, 'assets', now))
  for (const f of [
    'index.html',
    'sw.js',
    ...readdirSync(join(to, 'assets'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => 'assets/' + f)
  ]) {
    const t = readFileSync(join(to, f), 'utf8')
    writeFileSync(join(to, f), t.replaceAll(was, now).replace(/"loose-lines-[0-9a-f]{10}"/, `"loose-lines-${mark}"`))
  }
  return to
}
V = V.map((v) => (v === 'one' ? join(DIR, 'one') : v))
V.push(next(V.at(-1), 'later', '3333333333'), next(V.at(-1), 'latest', '4444444444'))
const names = V.map(main)
let now = 0,
  failed = 0
const server = http.createServer((q, a) => {
  const path = new URL(q.url, 'http://x').pathname
  try {
    const f = join(V[now], path.slice(1) || 'index.html'),
      body = readFileSync(f)
    a.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body)
  } catch {
    a.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const URL0 = `http://127.0.0.1:${server.address().port}/?mute`
setTimeout(() => (console.log('WATCHDOG'), process.exit(3)), 400000).unref()
const say = (ok, what, more = '') => {
  if (!ok) failed++
  console.log('  ', ok ? 'ok   ' : 'FAIL ', what, more)
}
for (const which of engines.length ? engines : ['firefox', 'chromium', 'webkit']) {
  console.log(which)
  const b = await pw[which].launch(
      which === 'chromium'
        ? { channel: 'chromium', args: ['--headless=new', '--no-sandbox', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] }
        : {}
    ),
    x = await b.newContext({ viewport: { width: 640, height: 360 } }),
    up = (p) => p.waitForFunction('window.game?.session', null, { timeout: 60000, polling: 200 }),
    open = async () => {
      const p = await x.newPage()
      // (a page that is loaded again in the middle of loading breaks off what it was doing, and Safari calls that an error)
      p.on(
        'pageerror',
        (e) => /access control checks|Context is stopped|Loading was canceled/.test(e) || say(false, 'an error on the page', String(e).slice(0, 160))
      )
      await p.goto(URL0)
      await up(p)
      return p
    },
    has = (p) =>
      p.evaluate(`({ js: document.querySelector('script[src]').src.split('/').pop() })`).then(
        (r) => names.indexOf(r.js),
        () => -1
      ),
    state = (p) =>
      p.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration()
        return JSON.stringify([
          game.ui.untouched ? 'untouched' : 'touched',
          sessionStorage.getItem('renewed'),
          r?.installing?.state,
          r?.waiting?.state,
          r?.active?.state,
          await caches.keys()
        ])
      }),
    kept = (p) =>
      p.evaluate(
        `caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('loose-lines-')).map(async (n) => (await (await caches.open(n)).keys()).length)))`
      ),
    within = async (p, v, secs) => {
      const t = Date.now()
      while (Date.now() - t < secs * 1000) {
        if ((await has(p)) === v) return ((Date.now() - t) / 1000).toFixed(1) + ' s'
        await new Promise((k) => setTimeout(k, 200))
      }
      return null
    }
  now = 0
  let p = await open()
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
    for (let i = 0; i < 200 && !navigator.serviceWorker.controller; i++) await new Promise((k) => setTimeout(k, 100))
  })
  await p.reload()
  await up(p)
  say((await has(p)) === 0, 'the first version is installed', JSON.stringify(await kept(p)) + ' files')
  for (now = 1; now < V.length; now++) {
    await p.reload()
    const t = await within(p, now, 25)
    say(
      t,
      `version ${now + 1} is out: the same window, loaded again, nobody touches it`,
      t ? 'there after ' + t : 'still version ' + ((await has(p)) + 1) + ' ' + (await state(p))
    )
    await up(p)
    await p.reload()
    await up(p)
    say((await has(p)) === now, '... and stays')
    await new Promise((k) => setTimeout(k, 2500))
    const k = await kept(p)
    say(k.length === 1, '... with nothing left of the ones before', JSON.stringify(k) + ' files')
  }
  // somebody plays in one window while a new version arrives in another
  now = V.length - 2
  await p.close()
  p = await open()
  await within(p, now, 25)
  await up(p)
  await p.mouse.click(320, 180)
  now = V.length - 1
  const q = await open()
  const t = await within(q, now, 25)
  say(t, 'a second window gets the new one', t || '')
  await up(q)
  say((await has(p)) === V.length - 2, 'the window where somebody plays stays what it is')
  await p.evaluate(`game.open('sumi', 'race').then((s) => (window.opened = !!s), (e) => (window.opened = String(e)))`)
  say(
    (await p.waitForFunction('window.opened', null, { timeout: 60000 }).then(
      (h) => h.jsonValue(),
      () => 0
    )) === true,
    '... and still opens its sheets'
  )
  await p.close()
  await q.close()
  p = await open()
  say((await has(p)) === V.length - 1, 'every window shut, and opened again: the new one')
  await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
}
rmSync(DIR, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
