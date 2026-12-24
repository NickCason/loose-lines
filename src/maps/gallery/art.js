// What the museum has had lettered and painted for the player who is here now: the lanes in front of the paintings, the labels beside them, the player's own drawings, and the rivals who have been beaten.
import { FLEET } from '../../car/fleet.js'
import { file } from '../../core/file.js'
import { GRADES } from '../../race/rivals.js'
import { brush, clock, line, loop, rnd } from '../../ui/ink.js'
import { MODES } from './plan.js'
import { PAGE, pages } from './wall.js'

const sheet = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    x.lineCap = x.lineJoin = 'round'
    return [c, x]
  },
  image = async (url) => {
    const i = new Image()
    i.src = url
    await i.decode()
    return i
  },
  /** A path from the interface's pencil case, in one colour. */
  pen = (x, d, w, col, fill) => {
    const p = new Path2D(d)
    if (fill) {
      x.fillStyle = fill
      x.fill(p)
    }
    if (!w) return
    x.lineWidth = w
    x.strokeStyle = col
    x.stroke(p)
  },
  words = (x, t, at, y, size, col, { font = 'MarkA', max = 1e9, align = 'center' } = {}) => {
    x.font = `${size}px ${font}, sans-serif`
    const w = x.measureText(t).width
    if (w > max) x.font = `${(size * max) / w}px ${font}, sans-serif`
    x.textAlign = align
    x.fillStyle = col
    x.fillText(t, at, y)
  }

// ---- the lanes
const CHALK = '#f6f0e2',
  INK = '#23222c',
  LANES = {
    race: { word: 'RACE', c: '#d9543f' },
    drift: { word: 'DRIFT', c: '#e3a02c' },
    free: { word: 'SKETCH', c: '#3f86b8' },
    trace: { word: 'TRACE', c: '#5e9a63' }
  }
/** A car from above, nose up, the way everybody draws one. dash: only its dotted outline. */
function car(x, cx, cy, k, body, { dash = null, tilt = 0 } = {}) {
  x.save()
  x.translate(cx, cy)
  x.rotate(tilt)
  x.scale(k, k)
  x.lineWidth = 7 / k
  const shape = new Path2D('M-26 52 Q-32 20 -27 -20 Q-24 -58 0 -60 Q24 -58 27 -20 Q32 20 26 52 Q0 60 -26 52Z')
  if (dash) {
    x.setLineDash([12, 13])
    x.strokeStyle = dash
    x.stroke(shape)
  } else {
    x.fillStyle = INK
    for (const [a, b] of [
      [-35, -34],
      [24, -34],
      [-36, 22],
      [25, 22]
    ])
      x.fillRect(a, b, 11, 24)
    x.fillStyle = body
    x.fill(shape)
    x.lineWidth = 5
    x.strokeStyle = INK
    x.stroke(shape)
    x.fillStyle = INK
    x.fill(new Path2D('M-18 -14 Q0 -26 18 -14 L15 4 Q0 -2 -15 4Z'))
    x.fill(new Path2D('M-14 24 Q0 30 14 24 L16 38 Q0 44 -16 38Z'))
  }
  x.restore()
}
const ICON = {
  /** a flag, and somebody to beat */
  race(x, r) {
    const X = 58,
      Y = 300,
      s = 27
    pen(x, line(X - 6, Y - 16, X - 14, Y + 250, r), 11, INK)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) {
        const w = (u) => Math.sin(u * 0.95) * 9
        x.fillStyle = (i + j) % 2 ? INK : CHALK
        x.beginPath()
        x.moveTo(X + i * s, Y + j * s + w(i))
        x.lineTo(X + (i + 1) * s, Y + j * s + w(i + 1))
        x.lineTo(X + (i + 1) * s, Y + (j + 1) * s + w(i + 1))
        x.lineTo(X + i * s, Y + (j + 1) * s + w(i))
        x.fill()
      }
    car(x, 92, 560, 0.62, '#e9d9a8')
    car(x, 164, 512, 0.62, '#d9543f')
  },
  /** two tyres, round and round */
  drift(x, r) {
    for (const [R, w] of [
      [74, 15],
      [104, 17]
    ]) {
      const P = Array.from({ length: 40 }, (_, i) => {
        const t = i / 39,
          a = -0.6 + t * 5.3,
          k = R * (1 - t * 0.1)
        return `${(128 + Math.cos(a) * k).toFixed(1)} ${(400 + Math.sin(a) * k * 1.12).toFixed(1)}`
      })
      pen(x, 'M' + P.join('L'), w, INK)
    }
    car(x, 196, 352, 0.72, '#d9543f', { tilt: 0.95 })
    for (let i = 0; i < 3; i++)
      pen(x, loop(52 + i * 30, 556 - i * 9, 15 + i * 3, 13 + i * 3, r, { turns: 1.1 }), 5, CHALK, 'rgba(255,255,255,.35)')
  },
  /** paint, everywhere */
  free(x, r) {
    const blot = (cx, cy, R, col) => {
      const n = 26,
        P = Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2,
            k = R * (0.72 + 0.42 * Math.abs(Math.sin(i * 1.9 + cx)) + r() * 0.16)
          return `${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)}`
        })
      pen(x, 'M' + P.join('L') + 'Z', 0, INK, col)
    }
    blot(98, 348, 62, '#f2c13a')
    blot(168, 420, 58, '#d9543f')
    blot(90, 492, 54, '#58a86a')
    for (const [a, b, c] of [
      [196, 322, '#f6f0e2'],
      [44, 422, '#d9543f'],
      [190, 520, '#f2c13a']
    ])
      blot(a, b, 13, c)
    // the brush
    x.save()
    x.translate(150, 452)
    x.rotate(0.62)
    pen(x, 'M-11 -70 L-8 -190 Q0 -204 8 -190 L11 -70Z', 6, INK, '#c98f4e')
    pen(x, 'M-13 -70 L13 -70 L15 -40 L-15 -40Z', 6, INK, '#cdd3de')
    pen(x, 'M-15 -40 Q-22 -6 2 26 Q20 -4 15 -40Z', 6, INK, CHALK)
    x.restore()
  },
  /** you, and the you of before */
  trace(x) {
    car(x, 96, 400, 1.18, '', { dash: CHALK })
    car(x, 158, 470, 1.02, '#d9543f')
  }
}
/** Four runners side by side, 256 pixels each, the way in is up. */
export function lanes() {
  const [c, x] = sheet(1024, 896)
  MODES.forEach((m, i) => {
    const { word, c: col } = LANES[m],
      r = rnd(20 + i)
    x.save()
    x.translate(i * 256, 0)
    // cloth with a border, frayed at the near end
    x.fillStyle = col
    x.beginPath()
    x.moveTo(12, 0)
    x.lineTo(244, 0)
    for (let k = 0; k <= 16; k++) x.lineTo(244 - (k * 232) / 16, k % 2 ? 894 : 868)
    x.fill()
    x.globalAlpha = 0.16
    x.fillStyle = INK
    for (let k = 0; k < 90; k++) x.fillRect(12 + r() * 232, r() * 880, 2 + r() * 40, 2)
    x.globalAlpha = 1
    pen(x, line(26, 0, 27, 852, r, { wob: 1.5 }) + line(230, 0, 229, 852, r, { wob: 1.5 }) + line(24, 846, 232, 848, r), 7, CHALK)
    ICON[m](x, r)
    // the way in
    for (let k = 0; k < 3; k++) pen(x, `M70 ${206 - k * 62} L128 ${152 - k * 62} L186 ${206 - k * 62}`, 16, CHALK)
    x.lineWidth = 15
    x.strokeStyle = INK
    x.font = '78px MarkA, sans-serif'
    x.textAlign = 'center'
    const w = x.measureText(word).width
    if (w > 184) x.font = `${(78 * 184) / w}px MarkA, sans-serif`
    x.strokeText(word, 128, 774)
    x.fillStyle = CHALK
    x.fillText(word, 128, 774)
    x.restore()
  })
  return c
}

// ---- the labels
export const CARD = [320, 232]
const MATTER = [
  'Fountain pen and watercolour',
  'Brush, ink and one red',
  'White pencil on blueprint',
  'Wax crayon, some of it still in the box'
]
/** The card beside a painting. map: what hangs there, or null while it is under its cloth. set: the player's records. */
export function label(x, map, set, seed) {
  const [w, h] = CARD,
    r = rnd(seed)
  x.fillStyle = '#f5efe0'
  x.fillRect(6, 6, w - 12, h - 12)
  pen(x, line(8, 9, w - 8, 8, r) + line(w - 8, 8, w - 9, h - 8, r) + line(w - 9, h - 8, 9, h - 9, r) + line(9, h - 9, 8, 9, r), 3, INK)
  if (!map) {
    words(x, 'NOT DRY YET', w / 2, 104, 40, INK, { max: w - 50 })
    words(x, 'please lift nothing', w / 2, 150, 26, '#6c6673', { font: 'Hand' })
    return
  }
  words(x, map.name.toUpperCase(), 24, 58, 42, INK, { max: w - 48, align: 'left' })
  words(x, map.matter || MATTER[map.theme?.medium || 0], 24, 92, 23, '#5b5563', { font: 'Hand', max: w - 48, align: 'left' })
  words(x, 'not to scale', 24, 118, 23, '#5b5563', { font: 'Hand', align: 'left' })
  const B = set.best?.[map.id + ':race'] || {},
    T = Math.min(...MODES.map((m) => set.best?.[map.id + ':' + m]?.lap || Infinity))
  words(x, B.time ? 'best race ' + clock(B.time, 1) : 'never raced', 24, 160, 27, '#2f5fa8', { font: 'Hand', align: 'left' })
  words(x, isFinite(T) ? 'best lap ' + clock(T, 2) : 'no lap yet', 24, 190, 27, '#2f5fa8', { font: 'Hand', align: 'left' })
  const have = new Set(set.nibs?.[map.id]).size
  for (let i = 0; i < 5; i++) {
    x.save()
    x.translate(196 + i * 21, 152)
    pen(x, 'M8 40 Q7 32 2 20 Q0 12 4 2 L12 2 Q16 12 14 20 Q9 32 8 40Z', 2.4, INK, i < have ? '#e5ab2c' : '#f5efe0')
    x.restore()
  }
}

// ---- the player's own drawings, each in a thin black frame
export async function ownPages() {
  const list = pages(),
    [w, h] = PAGE,
    [c, x] = sheet((w + 24) * 4, (h + 24) * 3)
  await Promise.all(
    list.map(async (p, i) => {
      const u = (i % 4) * (w + 24),
        v = Math.floor(i / 4) * (h + 24)
      x.fillStyle = '#1b1a20'
      x.fillRect(u, v, w + 24, h + 24)
      x.fillStyle = '#f6f1e4'
      x.fillRect(u + 7, v + 7, w + 10, h + 10)
      try {
        x.drawImage(await image(p.src), u + 12, v + 12, w, h)
      } catch {
        /* a picture that has been damaged stays an empty mount */
      }
    })
  )
  return {
    canvas: c,
    n: list.length,
    uv: (i) => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 3, ((i % 4) + 1) / 4, 1 - Math.floor(i / 4) / 3]
  }
}

// ---- the five pencils
/** Whoever has been beaten hangs in oil. The others hang with their faces to the wall. */
export async function portraits(set) {
  const w = 320,
    h = 220,
    [c, x] = sheet(w * 5, h),
    strip = await image(file('./sheets/rivals.webp'))
  GRADES.forEach((g, i) => {
    const r = rnd(60 + i)
    x.save()
    x.translate(i * w, 0)
    x.beginPath()
    x.rect(0, 0, w, h)
    x.clip()
    if (set.beaten?.[i]) {
      // brown soup, the way the old masters had it
      const G = x.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.62)
      G.addColorStop(0, ['#8d7a52', '#7c8468', '#93703e', '#8a5f58', '#6d7280'][i])
      G.addColorStop(1, '#241a16')
      x.fillStyle = G
      x.fillRect(0, 0, w, h)
      for (let k = 0; k < 60; k++) {
        x.globalAlpha = 0.07
        pen(x, brush(r() * w - 60, r() * h, 90 + r() * 120, 8 + r() * 14, r), 0, INK, k % 2 ? '#c9a566' : '#15100e')
      }
      x.globalAlpha = 1
      x.drawImage(strip, i * 440, 0, 440, 300, 20, 14, 280, 191)
      x.fillStyle = '#c9973c'
      x.fillRect(w / 2 - 66, h - 30, 132, 24)
      words(x, `${g.id}, ${g.name}`, w / 2, h - 12, 19, '#2a1d10', { font: 'Hand', max: 122 })
    } else {
      x.fillStyle = '#b9a68a'
      x.fillRect(0, 0, w, h)
      x.fillStyle = '#8a6a45'
      for (const q of [
        [0, 0, w, 26],
        [0, h - 26, w, 26],
        [0, 0, 26, h],
        [w - 26, 0, 26, h],
        [w / 2 - 12, 0, 24, h]
      ])
        x.fillRect(...q)
      pen(
        x,
        line(26, 26, w - 26, 26, r) +
          line(26, h - 26, w - 26, h - 26, r) +
          line(26, 26, 26, h - 26, r) +
          line(w - 26, 26, w - 26, h - 26, r),
        3,
        INK
      )
      words(x, g.id, w * 0.25, 112, 46, '#4a3524')
      words(x, 'not beaten yet', w * 0.74, 100, 23, '#4a3524', { font: 'Hand' })
      words(x, 'will not look at you', w * 0.74, 128, 21, '#4a3524', { font: 'Hand' })
    }
    x.restore()
  })
  return c
}

// ---- the way to the garage
/** A big sheet of white paper on the floor, with room for one car on it. */
export function paper() {
  const [c, x] = sheet(688, 464),
    r = rnd(90)
  x.fillStyle = '#f7f2e6'
  x.fillRect(4, 4, 680, 456)
  pen(x, line(26, 24, 662, 25, r) + line(662, 24, 661, 440, r) + line(662, 440, 26, 439, r) + line(26, 440, 27, 24, r), 4, INK)
  // where to put it, and how long it is, more or less
  x.setLineDash([13, 11])
  pen(x, 'M344 74 L344 398', 2.5, '#c8402f')
  pen(x, 'M150 236 L538 236', 2.5, '#c8402f')
  x.setLineDash([])
  car(x, 344, 214, 1.55, '', { dash: INK })
  for (const s of [-1, 1])
    pen(
      x,
      line(344 + s * 122, 118, 344 + s * 122, 300, r) +
        line(344 + s * 110, 118, 344 + s * 134, 118, r) +
        line(344 + s * 110, 300, 344 + s * 134, 300, r),
      3,
      '#c8402f'
    )
  words(x, 'GARAGE', 344, 410, 74, INK)
  words(x, 'wipe your tyres', 128, 408, 23, '#5b5563', { font: 'Hand' })
  words(x, 'one at a time', 566, 408, 23, '#5b5563', { font: 'Hand' })
  return c
}
/** The three cars that have been finished, from the side (tools/elevations.py), each on a sheet of its own. mine: the one that is being driven. */
export async function cars(mine) {
  const w = 720,
    h = 376,
    [c, x] = sheet(w, h * 3),
    drawn = await image(file('./sheets/cars.webp'))
  FLEET.filter((q) => q.kind === 'finished').forEach((q, i) => {
    const r = rnd(95 + i),
      y = i * h
    x.fillStyle = '#f3ecdb'
    x.fillRect(0, y, w, h)
    pen(
      x,
      line(18, y + 16, w - 18, y + 17, r) +
        line(w - 18, y + 16, w - 19, y + h - 16, r) +
        line(w - 18, y + h - 17, 18, y + h - 16, r) +
        line(18, y + h - 16, 19, y + 16, r),
      4,
      INK
    )
    x.drawImage(drawn, 0, i * 256, 720, 256, 0, y + 18, 720, 256)
    pen(x, line(60, y + 247, 660, y + 246, r, { over: 14 }), 3, INK)
    words(x, q.name.toUpperCase(), 44, y + 312, 52, INK, { align: 'left' })
    words(x, q.line, 46, y + 346, 25, '#5b5563', { font: 'Hand', align: 'left', max: 420 })
    if (q.id === (mine || FLEET[0].id)) {
      pen(x, loop(590, y + 314, 88, 30, r, { turns: 1.9 }), 4, '#c8402f')
      words(x, 'yours', 590, y + 325, 34, '#c8402f', { font: 'Hand' })
    }
  })
  return c
}
