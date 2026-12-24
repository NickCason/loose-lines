// The things on the fridge. Everything else in this interface is ink on paper; this is a real door with a real child's drawing on it, so here there is shine, and wax, and letters that face the wrong way.
import { layout } from '../kit/letters.js'
import { blotches, curve, line, rnd } from './ink.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  f = (n) => n.toFixed(1)
export const WAX = ['#e03226', '#2458c8', '#f07d1a', '#2f8f3a', '#7a35b0', '#e0559b', '#7a4a26'],
  PLASTIC = { red: '#e8443a', yellow: '#f6b818', blue: '#3b7ddd', green: '#36a85a', purple: '#8a55d0', orange: '#f28a24' }
/** The tooth of the paper: a crayon skips over it. */
let tooth = null
export const grain = () => (tooth ||= blotches(192, 31, 0.385, 0.075))
/** A child's capitals as strokes: each letter its own crayon, none quite straight, a few the wrong way round. Units: h is the height of a letter. Returns [{ d, colour }] and how wide it came out. */
export function strokes(text, { h = 60, seed = 4, colours = WAX, turn = 'NSRZGJ', odds = 0.5, wild = 1 } = {}) {
  const r = rnd(seed),
    out = []
  let x = 0,
    k = Math.floor(r() * colours.length)
  for (const ch of String(text).toUpperCase()) {
    if (ch === ' ') {
      x += 0.52
      continue
    }
    const L = layout(ch),
      W = L.width,
      s = 0.92 + (r() - 0.4) * 0.26 * wild,
      a = (r() - 0.5) * 0.22 * wild,
      dy = (r() - 0.5) * 0.15 * wild,
      mir = turn.includes(ch) && r() < odds ? -1 : 1,
      c = Math.cos(a),
      q = Math.sin(a),
      colour = colours[k++ % colours.length],
      at = ([u, v]) => {
        const X = (u - W / 2) * s * mir,
          Y = (v - 0.5) * s
        return [(x + (W * s) / 2 + X * c + Y * q) * h, (0.74 + dy - (Y * c - X * q)) * h]
      }
    for (const S of L.strokes) {
      const P = []
      for (let i = 0; i < S.length - 1; i++) {
        const [p, z] = [S[i], S[i + 1]],
          n = Math.max(1, Math.round(Math.hypot(z[0] - p[0], z[1] - p[1]) / 0.24))
        for (let j = 0; j < n; j++)
          P.push(
            at([p[0] + ((z[0] - p[0]) * j) / n + (r() - 0.5) * 0.035 * wild, p[1] + ((z[1] - p[1]) * j) / n + (r() - 0.5) * 0.035 * wild])
          )
      }
      P.push(at(S[S.length - 1]))
      if (P.length < 2) P.push([P[0][0] + 1, P[0][1] + 1])
      out.push({ d: curve(P), colour })
    }
    x += W * s + 0.2
  }
  return { list: out, w: Math.max(0.1, x - 0.2) * h, h: h * 1.48 }
}
/** The same as a picture. */
export function crayon(text, o = {}) {
  const S = strokes(text, o),
    w = (o.h || 60) * (o.pen || 0.175)
  return `<svg ${NS} class="wax" viewBox="${f(-w)} 0 ${f(S.w + w * 2)} ${f(S.h)}" role="img" aria-label="${text}">${S.list.map((s) => `<path d="${s.d}" style="stroke:${s.colour};stroke-width:${f(w)}"/>`).join('')}</svg>`
}
/** And on a canvas. x y: left end, top. */
export function crayonOn(c, text, x, y, o = {}) {
  const S = strokes(text, o),
    w = (o.h || 60) * (o.pen || 0.175)
  c.save()
  c.translate(x, y)
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = w
  for (const s of S.list) {
    c.strokeStyle = s.colour
    c.stroke(new Path2D(s.d))
  }
  c.restore()
  return S.w
}
/** Rub the tooth of the paper out of what is on a canvas. */
export function rub(c, w, h, k = 1) {
  c.save()
  c.globalCompositeOperation = 'destination-in'
  c.scale(k, k)
  c.fillStyle = c.createPattern(grain(), 'repeat')
  c.fillRect(0, 0, w / k, h / k)
  c.restore()
}

/** Colouring in: one long zigzag from corner to corner, never quite reaching the edge. at(t) is where the crayon is. */
export function zigzag(w, h, n = 11, seed = 3) {
  const r = rnd(seed),
    P = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = t * (w + h * 0.9),
      j = () => (r() - 0.5) * w * 0.035
    P.push(i % 2 ? [a - h * 0.95 + j(), h * 1.03 + j()] : [a + j(), -h * 0.03 + j()])
  }
  const L = [0]
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
  const T = L[L.length - 1]
  return {
    width: (w * 1.75) / n,
    at(t) {
      const s = Math.min(1, Math.max(0, t)) * T
      let i = 1
      while (i < L.length - 1 && L[i] < s) i++
      const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]),
        a = P[i - 1],
        b = P[i]
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    }
  }
}
/** How much of a picture has been coloured in, 0..1, as a mask. */
export function coloured(k, seed = 3, w = 240, h = 168) {
  const c = document.createElement('canvas'),
    x = ((c.width = w), (c.height = h), c.getContext('2d')),
    Z = zigzag(w, h, 13, seed)
  x.lineCap = x.lineJoin = 'round'
  x.lineWidth = Z.width
  x.beginPath()
  for (let i = 0; i <= 260 * k; i++) x.lineTo(...Z.at(i / 260))
  x.stroke()
  return c.toDataURL()
}
/** A picture being coloured in on a canvas: first the outlines, then the wax. */
export class Colouring {
  constructor(cv, first, second) {
    this.cv = cv
    this.x = cv.getContext('2d')
    this.pic = [first, second]
    const w = cv.width,
      h = cv.height
    this.z = [zigzag(w, h, 9, 5), zigzag(w, h, 13, 8)]
    this.m = document.createElement('canvas')
    this.m.width = w
    this.m.height = h
    this.done = document.createElement('canvas')
    this.done.width = w
    this.done.height = h
    this.was = 0
    this.pass = 0
  }
  /** t runs from 0 to 2: 0..1 the outlines, 1..2 the colour. Returns where the crayon is, as fractions. */
  to(t) {
    const { cv, x, m, z } = this,
      w = cv.width,
      h = cv.height,
      pass = t >= 1 ? 1 : 0,
      k = Math.min(1, t - pass),
      M = m.getContext('2d')
    if (pass !== this.pass) {
      this.done.getContext('2d').drawImage(this.pic[0], 0, 0, w, h)
      M.clearRect(0, 0, w, h)
      this.pass = pass
      this.was = 0
    }
    const Z = z[pass]
    M.globalCompositeOperation = 'source-over'
    M.lineCap = M.lineJoin = 'round'
    M.lineWidth = Z.width
    M.beginPath()
    for (let i = 0; i <= 12; i++) M.lineTo(...Z.at(this.was + ((k - this.was) * i) / 12))
    M.stroke()
    this.was = k
    const tmp = (this.tmp ||= Object.assign(document.createElement('canvas'), { width: w, height: h })),
      T = tmp.getContext('2d')
    T.globalCompositeOperation = 'source-over'
    T.clearRect(0, 0, w, h)
    T.drawImage(m, 0, 0)
    T.globalCompositeOperation = 'source-in'
    if (this.pic[pass]) T.drawImage(this.pic[pass], 0, 0, w, h)
    x.clearRect(0, 0, w, h)
    if (pass) x.drawImage(this.done, 0, 0)
    x.drawImage(tmp, 0, 0)
    const p = Z.at(k)
    return [p[0] / w, p[1] / h]
  }
}

// ---- plastic
let ids = 0
export const magnet = (c = PLASTIC.red, cls = '') => {
  const i = 'mg' + ids++
  return `<svg ${NS} class="magnet ${cls}" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="${i}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".22" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient></defs><ellipse cx="22.5" cy="24" rx="16.5" ry="16" fill="#0c3a3a" opacity=".28"/><circle cx="20" cy="20" r="16.5" fill="${c}"/><circle cx="20" cy="20" r="16.5" fill="url(#${i})"/></svg>`
}
/** An alphabet magnet: fat plastic, a light along its back. */
export function lettermagnet(ch, c = PLASTIC.blue, cls = '') {
  const L = layout(ch),
    k = 34,
    d = L.strokes.map((S) => 'M' + S.map(([x, y]) => `${f(8 + x * k)} ${f(8 + (1 - y) * k)}`).join('L')).join('')
  return `<svg ${NS} class="magnet ${cls}" viewBox="0 0 ${f(L.width * k + 16)} 50" aria-hidden="true"><path d="${d}" transform="translate(2.6 4)" style="stroke:#0c3a3a;stroke-width:9.5;opacity:.26"/><path d="${d}" style="stroke:${c};stroke-width:9.5"/><path d="${d}" transform="translate(1.1 1.5)" style="stroke:#000;stroke-width:7;opacity:.13"/><path d="${d}" transform="translate(-1.3 -1.6)" style="stroke:#fff;stroke-width:2.1;opacity:.6"/></svg>`
}
/** Five points, cut out by hand, gold paper. As points round 0 0, radius R. */
export function starPoints(R = 40, seed = 2) {
  const r = rnd(seed),
    P = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + (r() - 0.5) * 0.13,
      q = (i % 2 ? 0.44 : 1) * R * (0.94 + r() * 0.12)
    P.push([Math.cos(a) * q, Math.sin(a) * q])
  }
  return P
}
export const star = (cls = '') => {
  const P = starPoints(44),
    at = (p) => `${f(p[0] + 50)} ${f(p[1] + 50)}`
  return `<svg ${NS} class="star ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="M${P.map((p) => `${f(p[0] + 53)} ${f(p[1] + 54)}`).join('L')}Z" style="fill:#0c3a3a;opacity:.25"/><path d="M${P.map(at).join('L')}Z" style="fill:#f8c62c"/>${P.map((p, i) => (i % 2 ? `<path d="M50 50L${at(p)}L${at(P[(i + 1) % 10])}Z" style="fill:#fff0a8;opacity:.75"/>` : `<path d="M50 50L${at(p)}L${at(P[i + 1])}Z" style="fill:#c98a0c;opacity:.35"/>`)).join('')}</svg>`
}
/** A stick of wax, point down at 0 0. */
export const stick = (c) =>
  `<svg ${NS} viewBox="-10 -74 30 76"><path d="M0 0 L-4.4 -13 L4.4 -13Z" style="fill:${c}"/><path d="M-5.6 -13 L5.6 -13 L5.6 -70 L-5.6 -70Z" style="fill:${c}"/><path d="M-5.6 -20 L5.6 -20 M-5.6 -62 L5.6 -62" style="stroke:#2a2433;stroke-width:2"/><path d="M-3.4 -16 L-3.4 -66" style="stroke:#fff;stroke-width:1.7;opacity:.5"/></svg>`
/** A box of crayons, shut, and on the label whose it is. 60 by 40, like the papers it lies with. */
export function carton(word) {
  const S = strokes(word, { h: 12, seed: 9, odds: 0, wild: 0.8, colours: ['#e03226', '#2458c8', '#2f8f3a', '#7a35b0'] }),
    x = 30 - S.w / 2
  return `<svg ${NS} class="carton" viewBox="0 0 60 40" aria-hidden="true"><path d="M3 9L56.5 6.5L58 35.5L4 38Z" style="fill:#f3a12f;stroke:#2c2833;stroke-width:1.8"/><path d="M3 9L56.5 6.5L55 13.5Q50 16 30 16.2Q9 16.8 4.6 15.4Z" style="fill:#e58a1f;stroke:#2c2833;stroke-width:1.6"/><path d="M26 15.6Q30 20.5 34.5 15.2" style="fill:#c9701a;stroke:#2c2833;stroke-width:1.4"/><path d="M8.5 19.6L52.5 17.8L53.2 32.6L9.4 34.4Z" style="fill:#fffaf0;stroke:#2c2833;stroke-width:1.2"/><g transform="translate(${f(x)} 16.6)">${S.list.map((s) => `<path d="${s.d}" style="stroke:${s.colour};stroke-width:2.3"/>`).join('')}</g></svg>`
}
/** Paper torn off a pad: a row of holes nearly survived along the top. */
export function torn(w, h, r) {
  const P = [],
    n = Math.round(w / 15)
  for (let i = 0; i <= n; i++) P.push([(w * i) / n, (i % 2 ? 4.5 : 0) + r() * 3])
  for (let i = 1; i <= 7; i++) P.push([w + (r() - 0.5) * 2, (h * i) / 7])
  for (let i = 1; i <= 9; i++) P.push([w - (w * i) / 9, h + (r() - 0.5) * 2.4])
  for (let i = 1; i < 7; i++) P.push([(r() - 0.5) * 2, h - (h * i) / 7])
  return 'M' + P.map((p) => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z'
}
export const waxline = (x0, y0, x1, y1, r) => line(x0, y0, x1, y1, r, { wob: 1.6, over: 3, step: 22 })
