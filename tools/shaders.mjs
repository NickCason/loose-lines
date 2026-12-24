// node tools/shaders.mjs [porto,sumi@snow,…]: every shader of these sheets (of all of them, in every mood) goes through a real driver twice: as it is written, and as src/ink/quick.js puts it for Windows. Whoever draws on another computer would never notice that only the second went wrong.
import { chromium } from 'playwright'
globalThis.location = { search: '?windows', href: 'http://sheet/?windows' } // (before anybody asks: the programs are made up as on Windows)
const { open } = await import('../test/headless.mjs'),
  { find, MODS } = await import('../src/maps/list.js'),
  { quick } = await import('../src/ink/quick.js'),
  MODE = { gallery: 'hub', studio: 'garage' },
  all = new Map()

let sheets = process.argv[2]?.split(',')
if (!sheets) {
  sheets = []
  for (const id of Object.keys(MODS)) sheets.push(id, ...Object.keys((await find(id)).moods ?? {}).map((mood) => `${id}@${mood}`))
}
for (const where of sheets) {
  const [id, mood] = where.split('@'),
    S = await open(id, { mode: MODE[id] ?? 'race', mood })
  for (let i = 0; i < 3; i++) S.frame(1 / 60, {}, 1.6)
  S.draw(1 / 60)
  for (const x of S.scenes())
    x.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (!m?.isShaderMaterial) continue
        const defines = Object.entries(m.defines ?? {})
          .filter(([, v]) => v !== false)
          .map(([k, v]) => `#define ${k} ${v}\n`)
        for (const [text, pixel] of [
          [m.vertexShader, false],
          [m.fragmentShader, true]
        ]) {
          const plain = `#version 300 es\n${defines.join('')}${text}`
          if (!all.has(plain)) all.set(plain, { where, pixel, texts: [plain, quick(plain, pixel)] })
        }
      }
    })
}

const b = await chromium.launch({
    channel: 'chromium',
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox']
  }),
  p = await b.newPage()
const bad = await p.evaluate(
  (list) => {
    const g = document.createElement('canvas').getContext('webgl2')
    return list.flatMap(({ where, pixel, texts }) =>
      texts.flatMap((text, k) => {
        const s = g.createShader(pixel ? g.FRAGMENT_SHADER : g.VERTEX_SHADER)
        g.shaderSource(s, text)
        g.compileShader(s)
        const log = g.getShaderParameter(s, g.COMPILE_STATUS) ? '' : g.getShaderInfoLog(s).replaceAll('\0', '').trim()
        g.deleteShader(s)
        if (!log) return []
        const line = text.split('\n')[(log.match(/0:(\d+)/)?.[1] ?? 1) - 1]
        return [
          `${where}, ${pixel ? 'pixel' : 'vertex'} shader ${k ? 'as on Windows' : 'as it is written'}\n  ${log.split('\n')[0]}\n  ${line.slice(0, 300)}`
        ]
      })
    )
  },
  [...all.values()]
)
for (const line of bad) console.log(line)
console.log(
  `${all.size} shaders from ${sheets.length} sheets and moods, ${bad.length ? `${bad.length} FAULTS` : 'all of them right in both wordings'}`
)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(bad.length ? 1 : 0)
