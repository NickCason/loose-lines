// A plain static server for the sound work: node tools/audio/serve.mjs [port]. public/ answers at the root, as it does under Vite.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../..', import.meta.url)),
  port = +process.argv[2] || 5320,
  more = process.argv.slice(3) // further folders to serve from
const type = {
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav'
}
createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '')
  for (const at of [join(root, path), join(root, 'public', path), ...more.map((m) => join(m, path))]) {
    try {
      const body = await readFile(at)
      r.writeHead(200, { 'content-type': type[extname(at)] || 'application/octet-stream', 'cache-control': 'no-store' })
      return r.end(body)
    } catch {
      /* try the next place */
    }
  }
  r.writeHead(404)
  r.end()
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port + '/src/audio/listen.html'))
