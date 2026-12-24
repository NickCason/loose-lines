// The stationery is drawn by the same hand as the world: pen lines that waver and overshoot, hatching for shadow, tape, brush strokes, worn rubber stamps.
// Everything here returns SVG markup in pixels. dress(el, draw) keeps such a drawing behind an element at whatever size it turns out to be.
const NS = 'http://www.w3.org/2000/svg',
  f = (n) => (Math.round(n * 10) / 10).toString()
export const rnd = (seed = 1) => {
  let a = (Math.imul(seed + 1, 2654435761) ^ 0x5bd1e995) >>> 0 || 7
  const n = () => {
    a ^= a << 13
    a >>>= 0
    a ^= a >>> 17
    a ^= a << 5
    a >>>= 0
    return a / 4294967296
  }
  for (let i = 0; i < 6; i++) n()
  return n
}
export const el = (tag, cls = '', html = '') => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (html) e.innerHTML = html
  return e
}
export const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ')
export const clock = (t, d = 1) => {
  if (t == null || !isFinite(t)) return '–'
  const k = 10 ** d,
    n = Math.max(0, Math.round(t * k)),
    m = Math.floor(n / k / 60),
    s = (n / k - m * 60).toFixed(d)
  return m + ':' + s.padStart(d ? 3 + d : 2, '0')
}
export const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0')

/** How wide a text is, in em. Asked of the font, not of the page: reading a width from the page makes the browser lay it out on the spot, and that is a stutter in the first corner. */
let ruler = null
export const width = (t, font = 'MarkA') => {
  ruler ||= document.createElement('canvas').getContext('2d')
  ruler.font = '100px ' + font
  return ruler.measureText(t).width / 100
}

/** a smooth line through points */
export function curve(P, close) {
  let d = `M${f(P[0][0])} ${f(P[0][1])}`
  const n = P.length
  for (let i = 1; i < n - 1; i++) d += `Q${f(P[i][0])} ${f(P[i][1])} ${f((P[i][0] + P[i + 1][0]) / 2)} ${f((P[i][1] + P[i + 1][1]) / 2)}`
  d += close ? 'Z' : `L${f(P[n - 1][0])} ${f(P[n - 1][1])}`
  return d
}
/** one pen line from a to b: a slow waver, a little too long at both ends */
export function line(x0, y0, x1, y1, r, { wob = 0.9, over = 0, step = 38 } = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1,
    ux = (x1 - x0) / L,
    uy = (y1 - y0) / L,
    a = over * (0.4 + r()),
    b = over * (0.4 + r()),
    n = Math.max(2, Math.round(L / step)),
    P = []
  const bow = (r() - 0.5) * Math.min(3, L * 0.012) * wob
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      s = -a + (L + a + b) * t,
      w = (i && i < n ? (r() - 0.5) * 2 * wob : 0) + bow * Math.sin(t * 3.14)
    P.push([x0 + ux * s - uy * w, y0 + uy * s + ux * w])
  }
  return curve(P)
}
/** four sides of a box, lifted at the corners. twice: chance that a side is drawn again */
export function box(x, y, w, h, r, { over = 5, wob = 0.9, twice = 0.35, sides = 'trbl' } = {}) {
  const S = { t: [x, y, x + w, y], r: [x + w, y, x + w, y + h], b: [x + w, y + h, x, y + h], l: [x, y + h, x, y] }
  let d = ''
  for (const k of sides) {
    d += line(...S[k], r, { over, wob })
    if (r() < twice) d += line(...S[k].map((v) => v + (r() - 0.5) * 2.6), r, { over: over * 1.4, wob: wob * 1.4 })
  }
  return d
}
/** the area of a box as a hand would fill it: not quite to the line */
export function area(x, y, w, h, r, j = 1.6) {
  const q = () => (r() - 0.5) * 2 * j,
    P = []
  const run = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 60))
    for (let i = 0; i < n; i++) P.push([x0 + ((x1 - x0) * i) / n + q(), y0 + ((y1 - y0) * i) / n + q()])
  }
  run(x, y, x + w, y)
  run(x + w, y, x + w, y + h)
  run(x + w, y + h, x, y + h)
  run(x, y + h, x, y)
  return 'M' + P.map((p) => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z'
}
/** ruled shading inside a box */
export function hatch(x, y, w, h, r, { gap = 5, slope = 1, wob = 0.6 } = {}) {
  let d = ''
  for (let k = -h * slope; k < w; k += gap * (0.8 + r() * 0.4)) {
    let x0 = k,
      y0 = h,
      x1 = k + h * slope,
      y1 = 0
    if (x0 < 0) {
      y0 += x0 / slope
      x0 = 0
    }
    if (x1 > w) {
      y1 += (x1 - w) / slope
      x1 = w
    }
    if (y0 - y1 < 2) continue
    d += line(x + x0, y + y0, x + x1, y + y1, r, { wob, over: 1.2, step: 60 })
  }
  return d
}
/** a pencil going round something, more than once if you ask */
export function loop(cx, cy, rx, ry, r, { turns = 1.12, wob = 0.05, from = -2.4 } = {}) {
  const n = Math.round(turns * 14),
    P = [],
    p = r() * 6,
    q = r() * 6
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = from + t * turns * 6.2832,
      k = 1 + wob * Math.sin(a * 1.0 + p + t * 2) + wob * 0.6 * Math.sin(a * 2 + q) + (t - 0.5) * wob * 1.6
    P.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * (2 - k)])
  }
  return curve(P)
}
/** one pull of a loaded brush, left to right: full at the start, bristles showing at the end */
export function brush(x, y, w, h, r, { dry = 0.35, bend = 0 } = {}) {
  const top = [],
    low = [],
    n = Math.max(6, Math.round(w / 26)),
    B = (t) => Math.sin(t * 3.14) * bend
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      k = 0.42 + 0.08 * Math.sin(t * 9 + r()) - (t < 0.06 ? 0.2 : 0)
    top.push([x + w * t, y + h * (0.5 - k) + (r() - 0.5) * h * 0.14 + B(t)])
    low.push([x + w * t, y + h * (0.5 + k) + (r() - 0.5) * h * 0.14 + B(t)])
  }
  const m = Math.max(3, Math.round(h / 5)),
    end = []
  for (let i = 0; i <= m * 2; i++) {
    const v = i / (m * 2),
      out = i % 2 ? 1 : -1
    end.push([x + w * (1 + (out > 0 ? r() * dry * 0.22 : -r() * dry * 0.3)), y + h * (0.08 + v * 0.84) + B(1)])
  }
  let d =
    curve(top) +
    end.map((p) => `L${f(p[0])} ${f(p[1])}`).join('') +
    low
      .reverse()
      .map((p) => `L${f(p[0])} ${f(p[1])}`)
      .join('') +
    `Q${f(x - h * 0.35)} ${f(y + h * 0.5)} ${f(top[0][0])} ${f(top[0][1])}Z`
  return d
}
/** the bare gaps in a dry brush stroke, to lay over it in paper colour */
export function streaks(x, y, w, h, r, n = 5) {
  let d = ''
  for (let i = 0; i < n; i++) {
    const v = 0.18 + 0.66 * r(),
      a = 0.3 + r() * 0.5,
      b = a + 0.12 + r() * 0.4
    d += line(x + w * a, y + h * v, x + w * Math.min(1.05, b), y + h * (v + (r() - 0.5) * 0.06), r, { wob: 0.5 })
  }
  return d
}
/** drafting tape: straight sides, torn ends */
export function torn(x, y, w, h, r, tooth = 4) {
  const n = Math.max(4, Math.round(h / 7)),
    P = [[x, y]]
  P.push([x + w, y])
  for (let i = 1; i < n; i++) P.push([x + w + (i % 2 ? 1 : -1) * tooth * (0.3 + r() * 0.7), y + (h * i) / n])
  P.push([x + w, y + h], [x, y + h])
  for (let i = n - 1; i > 0; i--) P.push([x + (i % 2 ? -1 : 1) * tooth * (0.3 + r() * 0.7), y + (h * i) / n])
  return 'M' + P.map((p) => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z'
}

const path = (d, cls, more = '') => `<path class="${cls}" d="${d}" ${more}/>`
/** Ready-made pieces: (w, h, r) => markup */
export const DRAW = {
  tape: (w, h, r) => path(torn(0, 0, w, h, r), 'tape') + path(hatch(4, 2, w - 8, h - 4, r, { gap: 17, slope: 0.12, wob: 0.4 }), 'crepe'),
  /** a slip of paper with its own hatched shadow. o.tint: a wash that misses the line. o.sides: which edges are drawn */
  note:
    (o = {}) =>
    (w, h, r) => {
      const s = o.shade ?? 7
      return (
        path(
          hatch(s, h, w, s, r, { gap: 4.2 }) + (o.sides && !o.sides.includes('r') ? '' : hatch(w, s, s, h - s, r, { gap: 4.2 })),
          'shade'
        ) +
        path(area(0, 0, w, h, r, 1.2), 'slip') +
        (o.tint
          ? path(area(5, 4, w - (o.sides && !o.sides.includes('r') ? -4 : 11), h - 9, r, 3.6), 'tint', `style="fill:${o.tint}"`)
          : '') +
        path(box(0, 0, w, h, r, { over: 6, sides: o.sides || 'trbl' }), 'pen')
      )
    },
  /** a scrap of tracing paper: milky, you see the drawing through it, one corner lifted */
  tracing: (w, h, r) =>
    path(area(-3, 0, w + 6, h, r, 1), 'milk') +
    path(box(-3, 0, w + 6, h, r, { over: 4, twice: 0.2, wob: 0.7 }), 'pen thin') +
    path(`M${w + 3} ${h - 12} L${w - 9} ${h} L${w - 7} ${h - 10}Z`, 'milk fold'),
  loop: (w, h, r) => path(loop(w / 2, h / 2, w / 2 + 12, h / 2 + 8, r, { turns: 1.9, wob: 0.035 }), 'loop', 'pathLength="1"'),
  /** the same for big things: a red pencil box, twice round */
  frame: (w, h, r) =>
    path(
      line(-9, -8, w + 9, -8, r, { over: 9 }) +
        line(w + 9, -8, w + 9, h + 9, r, { over: 9 }) +
        line(w + 9, h + 9, -9, h + 9, r, { over: 9 }) +
        line(-9, h + 9, -9, -8, r, { over: 9 }) +
        line(-12, -11, w + 7, -10, r, { over: 12 }) +
        line(w + 11, -6, w + 12, h + 12, r, { over: 12 }),
      'loop',
      'pathLength="1"'
    )
}
const RO =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver((L) => {
        for (const e of L) for (const k of e.target._dress || []) k()
      })
let seeds = 1
/** Keep a drawing behind (or over) an element. draw: (w, h, random) => markup */
export function dress(e, draw, { cls = '', seed = seeds++, over = false } = {}) {
  const s = document.createElementNS(NS, 'svg')
  s.setAttribute('class', 'dress ' + cls)
  s.setAttribute('aria-hidden', 'true')
  over ? e.append(s) : e.prepend(s)
  let W = 0,
    H = 0
  const go = () => {
    const w = e.offsetWidth,
      h = e.offsetHeight
    if (!w || (w === W && h === H)) return
    W = w
    H = h
    s.setAttribute('viewBox', `0 0 ${w} ${h}`)
    s.setAttribute('width', w)
    s.setAttribute('height', h)
    s.innerHTML = draw(w, h, rnd(seed))
  }
  ;(e._dress ||= []).push(go)
  RO?.observe(e)
  go()
  return s
}
/** A button drawn on the page. kind: note | bare. The pencil loop appears when it is chosen. */
export function button(html, on, { cls = '', kind = 'note', tint = null, label = '', sides, shade, ring = DRAW.loop } = {}) {
  const b = el('button', 'btn ' + cls, `<span class="in">${html}</span>`)
  b.type = 'button'
  if (label) b.setAttribute('aria-label', label)
  if (kind === 'note') dress(b, DRAW.note({ tint, sides, shade }))
  dress(b, ring, { over: true, cls: 'ring' })
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    on(e)
  })
  return b
}
/** A rubber stamp. */
export function stamp(text, color, { cls = '', sub = '' } = {}) {
  const s = el('div', 'stamp ' + cls, `<b>${text}</b>${sub ? `<i>${sub}</i>` : ''}`)
  s.style.setProperty('--c', color)
  return s
}
/** How far a wash has crept over a picture, 0..1, as a mask: a puddle with a wandering edge. */
export function bloom(k, seed = 3, w = 120, h = 84) {
  const c = document.createElement('canvas'),
    x = ((c.width = w), (c.height = h), c.getContext('2d')),
    I = x.createImageData(w, h),
    r = rnd(seed),
    wave = Array.from({ length: 7 }, (_, i) => [2 + i * 1.7 + r(), r() * 6.3, 2 + i * 1.4 + r(), r() * 6.3, 0.16 / (1 + i * 0.55)])
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w - 0.47,
        v = j / h - 0.54,
        a = wave.reduce((s, q) => s + Math.sin(u * q[0] * 6 + q[1] + v * 3) * Math.cos(v * q[2] * 6 + q[3] - u * 2) * q[4], 0),
        d = Math.hypot(u, v * 0.86) + a * 0.62,
        e = 0.35 + k * 0.62
      I.data[(j * w + i) * 4 + 3] = 255 * Math.max(0, Math.min(1, (e - d) / 0.035))
    }
  x.putImageData(I, 0, 0)
  return c.toDataURL()
}
/** Worn rubber and dry pigment: one small picture of blotches, used as a mask. Five grids of random dots, each finer than the one before, and what lies between the dots is smoothed. */
export function blotches(size = 256, seed = 5, lo = 0.3, soft = 0.16) {
  const c = document.createElement('canvas'),
    x = ((c.width = c.height = size), c.getContext('2d')),
    I = x.createImageData(size, size),
    r = rnd(seed),
    v = new Float64Array(size * size)
  for (const [n, much] of [
    [4, 0.3],
    [9, 0.2],
    [26, 0.2],
    [64, 0.18],
    [128, 0.12]
  ]) {
    const g = Float64Array.from({ length: n * n }, r),
      // for every pixel along one side: the dot before it, the dot after it, and how much of the second
      a = new Uint8Array(size),
      b = new Uint8Array(size),
      k = new Float64Array(size)
    for (let i = 0; i < size; i++) {
      const at = (i / size) * n,
        t = at % 1
      a[i] = at
      b[i] = (a[i] + 1) % n
      k[i] = t * t * (3 - 2 * t)
    }
    for (let j = 0; j < size; j++) {
      const over = a[j] * n,
        under = b[j] * n,
        low = k[j] * much,
        high = much - low
      for (let i = 0; i < size; i++) {
        const right = k[i],
          left = 1 - right
        v[j * size + i] +=
          (g[over + a[i]] * left + g[over + b[i]] * right) * high + (g[under + a[i]] * left + g[under + b[i]] * right) * low
      }
    }
  }
  for (let i = 0; i < v.length; i++) I.data[i * 4 + 3] = 255 * Math.max(0, Math.min(1, (v[i] - lo) / soft))
  x.putImageData(I, 0, 0)
  return c
}
export const worn = (...a) => blotches(...a).toDataURL()
