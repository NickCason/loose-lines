// The end of a run: the page from above with your line on it, framed as a drawing with a title block, reviewed, stamped, and yours to keep.
import { crayonOn, PLASTIC, rub, starPoints, WAX } from './crayon.js'
import { GRADES } from '../race/rivals.js'
import { STAMPS } from '../race/score.js'
import { blotches, box, button, clock, dress, el, hatch, hex, line, loop, num, rnd } from './ink.js'
import { keep } from './keep.js'
import { NAME } from './name.js'
export const W = 1600,
  H = 2000
const F = { x: 92, y: 92, w: W - 184, h: H - 184 },
  ROWS = [176, 132, 132, 92],
  BLOCK = ROWS.reduce((a, b) => a + b),
  PIC = { x: F.x, y: F.y, w: F.w, h: F.h - BLOCK }
const mix = (a, b, k) => {
    const q = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k))
    return (q[0] << 16) | (q[1] << 8) | q[2]
  },
  far = (a, b) => [16, 8, 0].reduce((s, k) => s + Math.abs(((a >> k) & 255) - ((b >> k) & 255)), 0),
  PLACE = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth']
/** The colour of your line is the colour of your car, unless the paper would swallow it. */
export function lineColour(paint, theme) {
  const P = theme.paper ?? 0xf6efdf
  for (const c of [paint.c, paint.c2, theme.medium === 2 ? 0xffb040 : 0x26315e])
    if (far(c, P) > 230) return hex(theme.medium === 2 ? mix(c, 0xffffff, 0.18) : c)
  return theme.medium === 2 ? '#ffb040' : '#26315e'
}
export function dated(d = new Date()) {
  return [d.getDate(), d.getMonth() + 1, d.getFullYear()].map((n) => String(n).padStart(2, '0')).join('.')
}
class Pen {
  constructor(c, ink) {
    this.c = c
    this.ink = ink
    this.r = rnd(17)
    c.lineCap = c.lineJoin = 'round'
  }
  path(d, w = 2, col = this.ink, a = 1) {
    const c = this.c
    c.strokeStyle = col
    c.lineWidth = w
    c.globalAlpha = a
    c.stroke(new Path2D(d))
    c.globalAlpha = 1
  }
  line(x0, y0, x1, y1, w, o = {}) {
    this.path(line(x0, y0, x1, y1, this.r, { wob: 1.3, over: 0, step: 90, ...o }), w, o.col, o.a)
  }
  text(t, x, y, size, { font = 'Hand', col = this.ink, align = 'left', max = 0, a = 1, back = null } = {}) {
    const c = this.c
    t = String(t)
    if (font === 'MarkA') t = t.toUpperCase()
    c.font = `${size}px ${font}, sans-serif`
    if (max) {
      const w = c.measureText(t).width
      if (w > max) {
        size *= max / w
        c.font = `${size}px ${font}, sans-serif`
      }
    }
    c.textAlign = align
    c.textBaseline = 'alphabetic'
    c.globalAlpha = a
    if (back) {
      c.strokeStyle = back
      c.lineWidth = size * 0.3
      c.strokeText(t, x, y)
    }
    c.fillStyle = col
    c.fillText(t, x, y)
    c.globalAlpha = 1
    return c.measureText(t).width
  }
}
/** Everything but the stamp. d: { r: result, map, pic, name, date, page, path } */
export function drawSheet(cv, d) {
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d'),
    T = d.map.theme || {},
    dark = T.medium === 2,
    ink = hex(T.ink ?? 0x2b2730),
    paper = hex(T.paper ?? 0xf6efdf),
    red = dark ? '#ffb060' : '#c9382a',
    p = new Pen(c, ink),
    r = rnd(23),
    R = d.r
  c.fillStyle = paper
  c.fillRect(0, 0, W, H)
  const g = blotches(256, 3, 0.35, 0.4),
    q = c.createPattern(g, 'repeat')
  c.globalAlpha = 0.05
  c.fillStyle = q
  c.fillRect(0, 0, W, H)
  c.globalAlpha = 1
  c.save()
  c.beginPath()
  c.rect(PIC.x, PIC.y, PIC.w, PIC.h)
  c.clip()
  c.drawImage(d.pic, PIC.x, PIC.y, PIC.w, PIC.h)
  notes(p, d, red, paper)
  c.restore()
  // the frame, with zones so a reviewer can say "see C4"
  const m = 46
  p.path(box(m, m, W - m * 2, H - m * 2, r, { over: 14, wob: 1.2, twice: 0 }), 2)
  p.path(box(F.x, F.y, F.w, F.h, r, { over: 16, wob: 1.4, twice: 0.6 }), 5.5)
  for (let i = 0; i < 6; i++) {
    const x = F.x + (F.w * (i + 0.5)) / 6
    for (const y of [m + 34, H - m - 12]) p.text(i + 1, x, y, 27, { align: 'center' })
    if (i) for (const y of [m, H - F.y]) p.line(F.x + (F.w * i) / 6, y, F.x + (F.w * i) / 6, y + 46, 2)
  }
  for (let i = 0; i < 7; i++) {
    const y = F.y + (F.h * (i + 0.5)) / 7
    for (const x of [m + 23, W - m - 23]) p.text('ABCDEFG'[i], x, y + 9, 27, { align: 'center' })
    if (i) for (const x of [m, W - F.x]) p.line(x, F.y + (F.h * i) / 7, x + 46, F.y + (F.h * i) / 7, 2)
  }
  // title block
  let y = PIC.y + PIC.h
  const rule = (yy, w = 3) => p.line(F.x - 6, yy, F.x + F.w + 6, yy, w, { over: 8 }),
    cell = (cols, h, big) => {
      const cw = F.w / cols.length
      cols.forEach(([label, v, extra], i) => {
        const x = F.x + cw * i
        if (i) p.line(x, y, x, y + h, 2.4, { over: 5 })
        p.text(label, x + 20, y + 34, 27, { a: 0.86 })
        p.text(v, x + 20, y + h - 24, big, { font: 'MarkA', max: cw - 40 })
        if (extra) p.text(extra, x + cw - 18, y + 34, 27, { align: 'right', col: red })
      })
      y += h
    }
  c.fillStyle = paper
  c.fillRect(F.x + 3, y, F.w - 6, BLOCK - 3)
  rule(y, 5)
  p.text(`Sheet ${d.map.no ?? ''}`, F.x + 22, y + 44, 32)
  p.text(d.map.name, F.x + 20, y + 138, 104, { font: 'MarkA', max: 700 })
  y += ROWS[0]
  rule(y)
  const S = R.stats,
    rec = R.record || {}
  const five = R.mode === 'trace',
    spread = five && R.laps.length > 1 ? (Math.max(...R.laps) - Math.min(...R.laps)).toFixed(2) + ' s' : '–'
  cell(
    five
      ? R.laps.slice(0, 5).map((t, i) => [`lap ${i + 1}`, clock(t, 1), t === R.best ? 'best' : ''])
      : R.mode === 'race'
        ? [
            ['time', clock(R.time, 1), rec.time ? 'best yet' : ''],
            ['place', `${PLACE[R.place] || R.place}`],
            ['best lap', clock(R.best, 2), rec.lap ? 'best yet' : ''],
            ['points', num(R.score), rec.score ? 'best yet' : '']
          ]
        : R.mode === 'drift'
          ? [
              ['points', num(R.score), rec.score ? 'best yet' : ''],
              ['best chain', num(R.chain)],
              ['held in the gold', (S.gold || 0).toFixed(1) + ' s'],
              ['best lap', clock(R.best, 2), rec.lap ? 'best yet' : '']
            ]
          : [
              ['points', num(R.score)],
              ['best chain', num(R.chain)],
              ['held in the gold', (S.gold || 0).toFixed(1) + ' s'],
              ['best lap', clock(R.best, 2)]
            ],
    ROWS[1],
    60
  )
  rule(y, 2.4)
  cell(
    [
      ...(five
        ? [
            ['best lap', clock(R.best, 2), rec.lap ? 'best yet' : ''],
            ['best to worst', spread]
          ]
        : []),
      ['longest slide', R.longest ? R.longest.toFixed(1) + ' s' : '–'],
      ...(five
        ? []
        : [
            ['scale figures harmed', S.figures],
            ['houses with new doors', S.houses]
          ]),
      ['page coloured', Math.round(R.coverage * 100) + ' %']
    ],
    ROWS[2],
    60
  )
  rule(y, 2.4)
  {
    const h = ROWS[3],
      X = [0, 0.36, 0.55, 0.81, 1].map((k) => F.x + F.w * k)
    ;[
      ['drawn by', d.name || '................'],
      ['date', d.date],
      ['scale', 'not to scale'],
      ['revision', d.page]
    ].forEach(([l, v], i) => {
      if (i) p.line(X[i], y, X[i], y + h, 2.4, { over: 5 })
      p.text(l, X[i] + 20, y + 30, 25, { a: 0.86 })
      p.text(v, X[i] + 20, y + h - 19, i ? 36 : 44, {
        font: i ? 'MarkA' : 'Hand',
        max: X[i + 1] - X[i] - 36,
        col: i ? ink : dark ? '#9fd0ff' : '#2b4c9b'
      })
    })
  }
  p.text(NAME.join(' '), F.x, H - 16, 24, { font: 'MarkA' })
  p.text('nothing on this sheet is to scale. verify in field.', W - F.x, H - 16, 24, { align: 'right', a: 0.86 })
  return cv
}
/** Leader notes at the places where things happened, a north arrow that is nearly sure of itself, and a scale bar. */
function notes(p, d, red, paper) {
  const P = d.path || [],
    at = (q) => {
      const [x, y] = d.pic.project(q[0], q[1])
      return [PIC.x + (x * PIC.w) / d.pic.width, PIC.y + (y * PIC.h) / d.pic.height]
    },
    r = rnd(5),
    used = [
      [PIC.x + 190, PIC.y + PIC.h - 60],
      [PIC.x + PIC.w - 190, PIC.y + 110]
    ],
    cx = PIC.x + PIC.w / 2,
    cy = PIC.y + PIC.h / 2
  const lead = (q, text, sub) => {
    p.c.font = '40px Hand, sans-serif'
    const w = p.c.measureText(text).width + 60
    let [x, y] = at(q),
      best = null
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.283,
        R = 150 + (k % 3) * 60,
        X = x + Math.cos(a) * R,
        Y = y + Math.sin(a) * R * 0.8,
        L = X > x ? 1 : -1
      if (Math.min(X, X + L * w) < PIC.x + 24 || Math.max(X, X + L * w) > PIC.x + PIC.w - 24 || Y < PIC.y + 60 || Y > PIC.y + PIC.h - 40)
        continue
      let s = 0
      for (let i = 0; i < P.length; i += 3) {
        const [a2, b2] = at(P[i])
        for (const u of [0.1, 0.5, 0.9]) s += 1 / (900 + (a2 - X - L * w * u) ** 2 + (b2 - Y) ** 2)
      }
      for (const o of used) s += 0.02 / (1 + ((o[0] - X) ** 2 + (o[1] - Y) ** 2) / 40000)
      s += Math.hypot(X - cx, Y - cy) * -2e-7
      if (!best || s < best.s) best = { s, X, Y, L }
    }
    if (!best) return
    const { X, Y, L } = best
    used.push([X, Y])
    const e = L * 34
    p.path(line(x, y, X, Y, r, { wob: 1.6 }) + line(X, Y, X + e, Y, r), 3.4, red)
    p.path(loop(x, y, 13, 13, r, { turns: 1.3 }), 3.4, red)
    p.text(text, X + e + L * 10, Y + 9, 40, { col: red, align: L > 0 ? 'left' : 'right', back: paper })
    if (sub) p.text(sub, X + e + L * 10, Y + 44, 28, { col: red, align: L > 0 ? 'left' : 'right', back: paper })
  }
  let run = null,
    bestRun = null
  for (let i = 0; i < P.length; i++) {
    if (P[i][2] > 0.12) {
      run ||= { i, t: P[i][3] }
      const t = P[i][3] - run.t
      if (!bestRun || t > bestRun.t) bestRun = { t, i: (run.i + i) >> 1 }
    } else if (run && P[i][3] - P[Math.max(0, i - 1)][3] > 0.4) run = null
    else if (P[i][2] < 0.02) run = null
  }
  if (bestRun && d.r.longest > 1) lead(P[bestRun.i], `longest slide, ${d.r.longest.toFixed(1)} s`)
  if (P.length > 8) {
    const [x, y] = at(P[0]),
      [u, v] = at(P[6]),
      a = Math.atan2(v - y, u - x),
      n = [-Math.sin(a), Math.cos(a)]
    p.path(line(x + n[0] * 34, y + n[1] * 34, x - n[0] * 34, y - n[1] * 34, r, { over: 6 }), 6, red)
    p.text('start', x + n[0] * 62, y + n[1] * 62 + 10, 32, { col: red, align: 'center', back: paper })
  }
  const X = PIC.x + PIC.w - 84,
    Y = PIC.y + 116
  p.path(
    loop(X, Y - 8, 40, 40, r, { turns: 1.15 }) +
      line(X, Y + 54, X, Y - 78, r) +
      line(X, Y - 78, X - 15, Y - 44, r) +
      line(X, Y - 78, X + 15, Y - 44, r) +
      line(X - 15, Y - 44, X + 15, Y - 44, r),
    3.4
  )
  p.text('N, more or less', X - 58, Y + 6, 28, { align: 'right', back: paper })
  const bx = PIC.x + 44,
    by = PIC.y + PIC.h - 62
  p.path(
    line(bx, by + 20, bx + 300, by + 20, r, { over: 4 }) +
      line(bx, by + 6, bx, by + 34, r) +
      line(bx + 300, by + 6, bx + 300, by + 34, r) +
      line(bx + 150, by + 11, bx + 150, by + 29, r) +
      hatch(bx, by + 20, 150, 12, r, { gap: 9 }),
    3
  )
  p.text('some metres', bx + 2, by - 6, 28, { back: paper })
}
export const DARK = { approved: '#8fe3b4', noted: '#d3e6ff', revise: '#ffc65c', rejected: '#ff8f7c' } // the same four inks, for blue paper
/** The review stamp on its own transparent sheet, 760 x 300. STAMP_AT is where it goes on the drawing. */
export function drawStamp(cv, d) {
  cv.width = 760
  cv.height = 300
  const c = cv.getContext('2d'),
    s = STAMPS[d.r.stamp] || STAMPS[3],
    dark = d.map.theme?.medium === 2,
    col = dark ? DARK[s.id] : hex(s.c),
    words =
      s.text === 'APPROVED AS NOTED'
        ? ['approved', 'as noted']
        : s.text === 'REVISE AND RESUBMIT'
          ? ['revise and', 'resubmit']
          : [s.text.toLowerCase()],
    p = new Pen(c, col),
    one = words.length === 1
  c.fillStyle = hex(d.map.theme?.paper ?? 0xf6efdf)
  c.globalAlpha = 0.72
  c.fillRect(24, 24, 712, 252)
  c.globalAlpha = 1
  p.path(box(22, 22, 716, 256, p.r, { over: 0, wob: 0.6, twice: 0 }), 11)
  p.path(box(40, 40, 680, 220, p.r, { over: 0, wob: 0.5, twice: 0 }), 3.4)
  words.forEach((w, i) => p.text(w, 380, one ? 168 : 126 + i * 80, one ? 122 : 84, { font: 'MarkA', align: 'center', max: 630 }))
  const y = one ? 236 : 246
  p.text(`reviewed by ${d.by}, ${d.date}`, 380, y, 27, { align: 'center' })
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = c.createPattern(blotches(256, 11 + d.r.stamp, 0.27, 0.13), 'repeat')
  c.fillRect(0, 0, 760, 300)
  c.globalCompositeOperation = 'source-over'
  return cv
}
export const STAMP_AT = { x: 1196, y: PIC.y + PIC.h + 22, rot: -7.5, k: 0.92 } // centre, on the big sheet

// ---- the sheet that is on the fridge. No title block: the drawing where it hangs, and one more note under a magnet.
const WIDE = 436,
  STAR_AT = { x: 418, y: 1436, rot: -8, k: 0.92 } // metres of door across the picture; where her star goes: under the road, clear of what is written inside it
/** The door from above, upright, with room round the paper. picture() frames what the road's box says, so for a moment the box says the door. */
export function doorPicture(S, line) {
  const R = S.road,
    box = R.box,
    L = S.map.theme.leaf || box,
    cx = (L[0] + L[2]) / 2,
    cz = (L[1] + L[3]) / 2 - 16,
    a = (WIDE - 90) / 2,
    b = ((WIDE * H) / W - 90) / 2
  R.box = [cx - a, cz - b, cx + a, cz + b]
  try {
    return S.picture(W, H, { line })
  } finally {
    R.box = box
  }
}
export function drawDoor(cv, d) {
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d'),
    R = d.r,
    S = R.stats,
    p = new Pen(c, '#2b4c9b'),
    r = rnd(31)
  c.drawImage(d.pic, 0, 0, W, H)
  const x = 96,
    y = 1662,
    w = 940,
    h = 300,
    best = R.best ? `. best lap ${clock(R.best, 2)}` : '',
    said = [
      `by ${d.name || '................'}, ${d.date}`,
      R.mode === 'race'
        ? `${PLACE[R.place] || R.place} of ${R.of}, ${clock(R.time, 1)}${best}`
        : R.mode === 'drift'
          ? `${num(R.score)} points in two minutes`
          : R.mode === 'trace'
            ? `five laps, the best ${clock(R.best, 2)}`
            : `${num(R.score)} points${best}`,
      S.figures
        ? `${S.figures} ${S.figures === 1 ? 'person' : 'people'} went flying. they want another go`
        : 'nobody went flying. ask again tomorrow',
      `${Math.round(R.coverage * 100)} % coloured in. page ${d.page}`
    ]
  c.save()
  c.translate(x + w / 2, y + h / 2)
  c.rotate(-0.026)
  c.translate(-w / 2, -h / 2)
  c.fillStyle = 'rgba(12,58,58,.24)'
  c.fillRect(9, 13, w, h)
  c.fillStyle = '#fffef8'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 4; i++) p.path(line(26, 84 + i * 61, w - 24, 84 + i * 61, r, { wob: 0.4, step: 200 }), 1.6, '#9dbbe0', 0.7)
  said.forEach((t, i) => p.text(t, 40, 76 + i * 61, 46, { max: w - 80 }))
  c.restore()
  const m = (mx, my, q, col) => {
    c.fillStyle = 'rgba(12,58,58,.3)'
    c.beginPath()
    c.ellipse(mx + q * 0.16, my + q * 0.24, q, q * 0.97, 0, 0, 7)
    c.fill()
    c.fillStyle = col
    c.beginPath()
    c.arc(mx, my, q, 0, 7)
    c.fill()
    const g = c.createRadialGradient(mx - q * 0.32, my - q * 0.38, q * 0.05, mx, my, q * 1.05)
    g.addColorStop(0, 'rgba(255,255,255,.9)')
    g.addColorStop(0.24, 'rgba(255,255,255,.2)')
    g.addColorStop(0.62, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,.34)')
    c.fillStyle = g
    c.beginPath()
    c.arc(mx, my, q, 0, 7)
    c.fill()
  }
  m(x + w * 0.5, y + 12, 31, PLASTIC.green)
  p.text(NAME.join(' '), W - 60, H - 62, 34, { font: 'MarkA', align: 'right', col: '#35655d' })
  p.text('not to scale', W - 60, H - 26, 26, { align: 'right', col: '#35655d' })
  return cv
}
/** What she thinks of it, with a gold star. Never a stamp. */
export function drawStar(cv, d) {
  cv.width = 760
  cv.height = 300
  const c = cv.getContext('2d'),
    words = (d.map.stamps?.[d.r.stamp] || 'so good').toUpperCase(),
    t = document.createElement('canvas')
  t.width = 620
  t.height = 120
  const x = t.getContext('2d'),
    h = Math.min(62, 780 / words.length),
    wide = crayonOn(x, words, 12, 10, { h, seed: 5 + words.length, colours: [WAX[1], WAX[0], WAX[3]] })
  rub(x, 620, 120, 0.9)
  const w = wide + 178,
    X = (760 - w) / 2,
    Y = 82,
    k = 136
  c.fillStyle = 'rgba(12,58,58,.26)'
  c.fillRect(X + 8, Y + 11, w, k)
  c.fillStyle = '#fffdf5'
  c.fillRect(X, Y, w, k)
  c.drawImage(t, X + 136, Y + (k - h * 1.48) / 2 - 8)
  const P = starPoints(62),
    sx = X + 72,
    sy = Y + k / 2 + 2,
    tri = (a, b, col) => {
      c.fillStyle = col
      c.beginPath()
      c.moveTo(sx, sy)
      c.lineTo(sx + a[0], sy + a[1])
      c.lineTo(sx + b[0], sy + b[1])
      c.fill()
    }
  for (let i = 0; i < 10; i++) tri(P[i], P[(i + 1) % 10], i % 2 ? '#ffe27a' : '#eeb21c')
  return cv
}
export function flatten(sheet, st, at = STAMP_AT) {
  const o = document.createElement('canvas')
  o.width = W
  o.height = H
  const c = o.getContext('2d')
  c.drawImage(sheet, 0, 0)
  c.translate(at.x, at.y)
  c.rotate((at.rot * Math.PI) / 180)
  c.scale(at.k, at.k)
  c.drawImage(st, -380, -150)
  return o
}

export class Poster {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen poster veil')
    this.page = el('div', 'page')
    this.sheet = el('canvas', 'sheet-of')
    this.st = el('canvas', 'st')
    this.st.style.left = (STAMP_AT.x / W) * 100 + '%'
    this.st.style.top = (STAMP_AT.y / H) * 100 + '%'
    this.sheet.setAttribute('role', 'img')
    this.page.append(this.sheet, this.st)
    dress(
      this.page,
      (w, h, r) => `<path class="shade" d="${hatch(12, h, w, 12, r, { gap: 5 })}${hatch(w, 12, 12, h - 12, r, { gap: 5 })}"/>`
    )
    this.side = el('div', 'side')
    this.el.append(this.page, this.side)
  }
  open({ result: r, S, again: back }) {
    const u = this.ui,
      g = u.game
    if (back && this.r === r) return this.fb
    this.r = r
    this.map = S.map
    const kid = !!S.map.stamps,
      at = (this.at = kid ? STAR_AT : STAMP_AT),
      th = S.map.theme || {}
    this.st.style.left = (at.x / W) * 100 + '%'
    this.st.style.top = (at.y / H) * 100 + '%'
    const by = r.mode === 'race' && r.place === 1 ? 'everyone else' : GRADES[(r.page || 0) % 5].name
    this.data = {
      r,
      map: S.map,
      name: g.set.name,
      date: dated(),
      page: r.page || g.set.pages,
      path: S.path.slice(),
      by,
      pic: kid ? doorPicture(S, lineColour(g.paint, th)) : S.picture(PIC.w, PIC.h, { line: lineColour(g.paint, th) })
    }
    this.draw = kid ? drawDoor : drawSheet
    this.draw(this.sheet, this.data)
    ;(kid ? drawStar : drawStamp)(this.st, this.data)
    const s = this.side,
      say = r.mode === 'race' ? PLACE[r.place] : r.mode === 'trace' ? r.best && clock(r.best, 2) : num(r.score)
    s.textContent = ''
    s.append(el('h2', '', say || 'done'))
    s.append(el('p', 'verdict', this.verdict(r)))
    const lab = el('label', 'by', '<span>drawn by</span>'),
      inp = el('input')
    inp.type = 'text'
    inp.maxLength = 22
    inp.value = g.set.name || ''
    inp.placeholder = 'your name'
    inp.autocapitalize = 'words'
    inp.spellcheck = false
    inp.setAttribute('autocomplete', 'off')
    inp.setAttribute('enterkeyhint', 'done')
    inp.oninput = () => {
      this.data.name = inp.value.trim()
      clearTimeout(this.later)
      this.later = setTimeout(() => {
        this.draw(this.sheet, this.data)
        g.save({ name: this.data.name })
      }, 250)
    }
    inp.onkeydown = (e) => {
      if (e.key === 'Enter') inp.blur()
    }
    lab.append(inp)
    s.append(lab)
    const B = (t, f, o = {}) => {
      const b = button(`<b>${t}</b>`, f, o)
      s.append(b)
      return b
    }
    this.keep = B('Keep the drawing', () => this.save(), { cls: 'main', tint: 'var(--t2)' })
    this.fb = B('Flip-book', () => u.watch(), { cls: 'small', label: 'Flip-book: watch it again' })
    const again = B(
        'Again',
        () => {
          u.sound('select')
          u.again()
        },
        { cls: 'small' }
      ),
      L = g.sheets,
      next = L[(L.indexOf(S.map.id) + 1) % L.length]
    /* news: something on the wall has to be seen first */ B('Next sheet', () => (u.news ? u.pick(r.mode) : u.start(next, r.mode)), {
      cls: 'small'
    })
    B(
      'Desk',
      () => {
        u.sound('back')
        u.desk()
      },
      { cls: 'small' }
    )
    this.sheet.setAttribute(
      'aria-label',
      `Your drawing of ${S.map.name}. ${(S.map.stamps || STAMPS.map((q) => q.text))[r.stamp]}. ${this.verdict(r)}`
    )
    const calm = u.still
    this.page.animate([{ transform: 'translateY(70vh) rotate(7deg)' }, { transform: 'translateY(0) rotate(-1.2deg)' }], {
      duration: calm ? 1 : 620,
      easing: 'cubic-bezier(.2,.85,.3,1)',
      fill: 'both'
    })
    u.sound('page')
    const T = `translate(-50%,-50%) rotate(${at.rot}deg)`
    this.st.animate(
      [
        { transform: `${T} scale(2.7)`, opacity: 0, offset: 0 },
        { transform: `${T} scale(2.5)`, opacity: 0.4, offset: 0.35, easing: 'cubic-bezier(.7,0,1,.6)' },
        { transform: `${T} scale(.97)`, opacity: 1, offset: 0.72 },
        { transform: `${T}`, opacity: 1, offset: 1 }
      ],
      { duration: calm ? 1 : 380, delay: 1050, fill: 'both' }
    )
    clearTimeout(this.th)
    this.th = setTimeout(() => {
      if (u.now !== this) return
      u.sound('stamp')
      navigator.vibrate?.(30)
      if (!calm)
        this.el.animate(
          [{ transform: 'none' }, { transform: 'translate(3px,7px)' }, { transform: 'translate(-2px,-3px)' }, { transform: 'none' }],
          { duration: 170 }
        )
    }, 1310)
    return again
  }
  verdict(r) {
    if (this.map?.stamps) return ['It is going on the fridge.', 'Mind the magnets.', 'She says you can have it.'][(r.page || 0) % 3]
    if (r.fresh) return 'That is your line. Now there is something to trace.'
    const L = {
      trace: [
        ['You have drawn a better line.'],
        ['A hair off your own line.'],
        ['The you of before was quicker.'],
        ['Not your line today.']
      ],
      race: [
        ['Under the line, and over it.', 'Nobody drew it faster.'],
        ['A strong hand. One or two corners to discuss.'],
        ['The reviewer has questions.'],
        ['The pencils send their regards.']
      ],
      drift: [
        ['Not one straight line in it.'],
        ['Confident curves.'],
        ['Too many straight lines.'],
        ['Very neat. That was not the brief.']
      ],
      free: [['There is no paper left.'], ['Nearly all of it is colour.'], ['Plenty of white left.'], ['Plenty of white left.']]
    }[r.mode]?.[r.stamp] || ['']
    return L[r.page % L.length] || L[0]
  }
  async save() {
    this.ui.sound('draw')
    if (await keep(flatten(this.sheet, this.st, this.at), `${this.map.name}-rev-${this.data.page}`))
      this.keep.querySelector('b').textContent = 'Kept'
  }
  close() {
    clearTimeout(this.th)
    clearTimeout(this.later)
  }
  back() {
    return true
  }
}
