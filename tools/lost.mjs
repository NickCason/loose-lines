// node tools/lost.mjs [chromium|firefox|webkit]: what stands on the sheet while nothing works yet, or nothing ever will? Builds the game, serves it as GitHub Pages does, and lets single files get lost on the way.
import * as playwright from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

const engine = process.argv[2] || 'chromium',
  DIR = mkdtempSync(join(tmpdir(), 'loose-lost-')),
  TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' }
setTimeout(() => (console.log('WATCHDOG'), process.exit(3)), 170000).unref()
execFileSync('npx', ['vite', 'build', '--outDir', DIR, '--emptyOutDir'], { stdio: 'ignore' })
let lost = null, // these never arrive
  late = null // and these only after a while
const server = http.createServer(async (q, a) => {
  const { pathname } = new URL(q.url, 'http://x')
  if (lost?.test(pathname)) return q.socket.destroy()
  if (late?.test(pathname)) await new Promise((ok) => setTimeout(ok, 3000))
  try {
    const f = join(DIR, pathname.replace('/loose-lines/', '') || 'index.html')
    a.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(
      readFileSync(f)
    )
  } catch {
    a.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const browser = await playwright[engine].launch()
let failed = 0
const words = (p) => p.evaluate(() => document.getElementById('first')?.innerText.trim() ?? (window.game ? 'THE GAME' : 'NOTHING'))
/** what: what goes wrong; is: what has to be there to read; then: a tap, and all is well again. */
async function look(name, { files = null, slow = null, code = '', js = true, is, then = false }) {
  lost = files
  late = slow
  const x = await browser.newContext({ viewport: { width: 430, height: 775 }, javaScriptEnabled: js, serviceWorkers: 'block' }),
    p = await x.newPage()
  if (code) await p.route('**/three-*.js', (r) => r.fulfill({ contentType: 'text/javascript', body: code }))
  await p.goto(`http://127.0.0.1:${server.address().port}/loose-lines/`, { waitUntil: 'commit' })
  const wait = async (is, s) => {
    for (const end = Date.now() + s * 1000; ; await p.waitForTimeout(150)) {
      const t = js ? await words(p).catch(() => '') : (await p.locator('#first').innerText()).replace(/\s+/g, ' ').trim()
      if (is.test(t) || Date.now() > end) return t
    }
  }
  let t = await wait(is, slow ? 2 : 12),
    ok = is.test(t)
  if (ok && then) {
    lost = null
    await p.mouse.click(200, 400)
    t += ' ... and after a tap: ' + (await wait(/THE GAME/, 20))
    ok = t.endsWith('THE GAME')
  }
  if (!ok) failed++
  console.log(ok ? 'ok ' : 'NO ', name.padEnd(28), t)
  await x.close()
}
const again = /^The paper did not arrive/
await look('on the way', { slow: /three-/, is: /^Loose Lines$/ })
await look('a file is lost', { files: /three-/, is: again, then: true })
await look('the first one is lost', { files: /assets\/index-.*js/, is: again, then: true })
await look('the styles are lost', { files: /assets\/index-.*css/, is: again, then: true })
await look('an old browser', { code: 'class {', is: /^This browser is too old/ })
await look('no scripts', { js: false, is: /drawn by a script/ })
await look('all is well', { is: /THE GAME/ })
await Promise.race([browser.close(), new Promise((ok) => setTimeout(ok, 3000))])
rmSync(DIR, { recursive: true, force: true })
console.log(failed ? failed + ' WRONG' : 'whoever comes finds something to read')
process.exit(failed ? 1 : 0)
