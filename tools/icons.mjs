// node tools/icons.mjs      the app icons, drawn with the interface's own pen (src/ui/ink.js): public/icons/*
import fs from 'fs'
import { execFileSync } from 'child_process'
import { chromium } from 'playwright'
import { curve, hatch, rnd } from '../src/ui/ink.js'
const INK = '#26222d',
  RED = '#db3a26',
  f = (n) => n.toFixed(1),
  B = (P, t) => {
    const u = 1 - t
    return [0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k])
  }
const WAY = [
  [-150, 452],
  [330, 560],
  [560, 330],
  [330, 196]
]
/** a band along the drift: from a to b metres of paint either side, edges wandering */
function band(a, b, t0, t1, r, j, taper = 0.12) {
  const L = [],
    R = [],
    n = 34
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n,
      p = B(WAY, t),
      q = B(WAY, t + 0.01),
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = -(q[1] - p[1]) / l,
      ny = (q[0] - p[0]) / l,
      e = Math.min(1, i / n / taper + 0.25),
      w = (v) => v * e + (r() - 0.5) * 2 * j
    L.push([p[0] + nx * w(a), p[1] + ny * w(a)])
    R.push([p[0] + nx * w(b), p[1] + ny * w(b)])
  }
  return curve([...L, ...R.reverse()], true)
}
/** one bristle of it */
function mid(a, t0, t1) {
  const L = []
  for (let i = 0; i <= 14; i++) {
    const t = t0 + ((t1 - t0) * i) / 14,
      p = B(WAY, t),
      q = B(WAY, t + 0.01),
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    L.push([p[0] - ((q[1] - p[1]) / l) * a, p[1] + ((q[0] - p[0]) / l) * a])
  }
  return curve(L)
}
function art({ simple = false } = {}) {
  const r = rnd(12),
    tyre = (o, w) =>
      `<path d="${band(o, o + w, 0.02, 0.965, r, 2.2, 0.5)}" fill="${INK}"/>${simple ? '' : `<path d="${Array.from({ length: 4 }, (_, k) => mid(o + w * (0.2 + k * 0.2), 0.14 + r() * 0.4, 0.62 + r() * 0.3)).join('')}" fill="none" stroke="#f7efdb" stroke-width="2.2" opacity=".75"/>`}`
  const half = [
      [0, -128],
      [27, -124],
      [45, -102],
      [57, -80],
      [58, -58],
      [49, -28],
      [47, 2],
      [55, 26],
      [64, 50],
      [64, 84],
      [54, 116]
    ],
    body = curve(
      [
        ...half,
        [0, 122],
        ...half
          .slice(1)
          .reverse()
          .map(([x, y]) => [-x, y]),
        [0, -128]
      ],
      true
    ),
    glass = 'M0 -46Q31 -42 35 -10Q34 34 13 76L-13 76Q-34 34 -35 -10Q-31 -42 0 -46Z',
    roof = 'M-24 -6Q0 -13 24 -6Q24 24 14 44L-14 44Q-24 24 -24 -6Z'
  return `<path d="${band(-96, 104, 0.0, 0.93, r, 12, 0.7)}" fill="#f2bd4f"/><path d="${band(-90, -30, 0.05, 0.72, r, 9, 0.5)}" fill="#7db3cf"/><path d="${band(-96, 104, 0.0, 0.93, r, 12, 0.7)}" fill="none" stroke="#b9791c" stroke-width="3" opacity=".4"/>${tyre(-44, 21)}${tyre(26, 21)}
<g transform="translate(228 186) rotate(-68) scale(1.32)">${simple ? '' : `<path d="${hatch(-46, -96, 150, 214, r, { gap: 9, slope: 0.7 })}" fill="none" stroke="#4d4a78" stroke-width="3.4" opacity=".75" transform="translate(10 22)"/>`}${[
    [-55, -74],
    [55, -74],
    [-61, 66],
    [61, 66]
  ]
    .map(([x, y]) => `<rect x="${x - 11}" y="${y - 25}" width="22" height="50" rx="5" fill="${INK}"/>`)
    .join('')}
<path d="${body}" fill="${RED}" stroke="${INK}" stroke-width="8.5" stroke-linejoin="round"/><path d="M-9 -122L-6 -46L6 -46L9 -122ZM-6 70L-9 118L9 118L6 70Z" fill="#fbf4e4"/><path d="${glass}" fill="#33405a" stroke="${INK}" stroke-width="5.5"/><path d="${roof}" fill="${RED}" stroke="${INK}" stroke-width="4"/><path d="M-5 -8L-4 44L4 44L5 -8Z" fill="#fbf4e4"/>${[
    [-37, -92],
    [37, -92]
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5" fill="#fffaf0" stroke="${INK}" stroke-width="4"/>`)
    .join('')}
<path d="M40 -76Q52 -60 45 -34M-40 -76Q-52 -60 -45 -34" fill="none" stroke="#fff" stroke-width="4" opacity=".55" stroke-linecap="round"/><path d="M-78 104L78 104L79 126L-79 126Z" fill="${INK}"/><path d="M-80 96L-80 134M80 96L80 134" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></g>`
}
const svg = ({ pad = 0, simple } = {}) => {
  const k = 1 - pad * 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#f7efdb"/><g transform="translate(${f(512 * pad)} ${f(512 * pad)}) scale(${k})">${art({ simple })}</g></svg>`
}
fs.mkdirSync('public/icons', { recursive: true })
fs.writeFileSync('public/icons/favicon.svg', svg({ simple: true }).replace(/(\d\.\d)\d+/g, '$1'))
const b = await chromium.launch({ channel: 'chromium', args: ['--headless=new', '--no-sandbox'] }),
  p = await b.newPage()
for (const [name, size, o] of [
  ['icon-512', 512, {}],
  ['icon-192', 192, {}],
  ['maskable-512', 512, { pad: 0.09 }],
  ['maskable-192', 192, { pad: 0.09 }],
  ['apple-180', 180, { pad: 0.02 }]
]) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(o)}`)
  await p.screenshot({ path: `public/icons/${name}.png` })
  console.log(name, (fs.statSync(`public/icons/${name}.png`).size / 1000).toFixed(0) + ' kB')
}
await b.close()
try {
  execFileSync(process.env.HOME + '/.venvs/loose-font/bin/python', [
    '-c',
    `import glob
from PIL import Image
for p in glob.glob('public/icons/*.png'):
    Image.open(p).convert('RGB').quantize(128, method=0, dither=0).save(p, optimize=True)`
  ])
} catch {
  console.log('not shrunk: no Pillow')
}
console.log('favicon.svg', (fs.statSync('public/icons/favicon.svg').size / 1000).toFixed(1) + ' kB')
