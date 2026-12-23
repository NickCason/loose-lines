// node tools/serve.mjs <folder> [port]: serve a built copy as it will be on the web. Nothing clever.
import http from 'http'
import fs from 'fs'
import path from 'path'
const root = path.resolve(process.argv[2] || 'dist'),
  port = +(process.argv[3] || 5311),
  T = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript',
    mjs: 'text/javascript',
    css: 'text/css',
    json: 'application/json',
    webmanifest: 'application/manifest+json',
    svg: 'image/svg+xml',
    png: 'image/png',
    jpg: 'image/jpeg',
    woff2: 'font/woff2',
    m4a: 'audio/mp4',
    glb: 'model/gltf-binary'
  }
http
  .createServer((q, r) => {
    let p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)))
    if (!p.startsWith(root)) {
      r.writeHead(403).end()
      return
    }
    if (p.endsWith(path.sep) || p === root) p = path.join(p, 'index.html')
    fs.readFile(p, (e, d) => {
      if (e) {
        r.writeHead(404).end('not here')
        return
      }
      r.writeHead(200, {
        'content-type': T[p.split('.').pop()] || 'application/octet-stream',
        'cache-control': /assets\//.test(p) ? 'max-age=31536000, immutable' : 'no-cache'
      })
      r.end(d)
    })
  })
  .listen(port, '0.0.0.0', () => console.log('serving', root, 'on', port))
