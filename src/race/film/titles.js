import { NAME } from '../../ui/name.js'

/** What is lettered on a film. */
const hex = (h) => '#' + h.toString(16).padStart(6, '0')

/** A canvas does not wait for its lettering. */
export const fonts = () => Promise.all(['40px MarkA', '40px Hand'].map((f) => document.fonts?.load(f))).catch(() => {})

/** A line drawn by hand on x: a little bent, and a little too long at both ends. u: size of a pixel on a sheet 1080 wide. */
export function pen(x, u, seed = 7) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2
  return (x0, y0, x1, y1, w) => {
    const o = 7 * u,
      d = Math.hypot(x1 - x0, y1 - y0),
      dx = (x1 - x0) / d,
      dy = (y1 - y0) / d
    x.lineWidth = w * u
    x.beginPath()
    x.moveTo(x0 - dx * o + r() * u, y0 - dy * o + r() * u)
    x.quadraticCurveTo((x0 + x1) / 2 + dy * r() * 2 * u, (y0 + y1) / 2 + dx * r() * 2 * u, x1 + dx * o + r() * u, y1 + dy * o + r() * u)
    x.stroke()
  }
}

/** The title block: a corner of a drawing sheet with its name on it. Returns { c, x, y }: a canvas, and where it goes on a film of W by H. */
export function titleBlock(map, W, H) {
  const T = map.theme || {},
    ink = hex(T.ink ?? 0x2b2730),
    paper = hex(T.paper ?? 0xf6efdf),
    u = Math.min(W, H) / 1080,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    name = map.name.toUpperCase(),
    big = 46 * u,
    small = 25 * u
  const wide = (font, t) => {
      x.font = font
      return x.measureText(t).width
    },
    F1 = `${big}px MarkA, sans-serif`,
    F2 = `${small}px MarkA, sans-serif`,
    F3 = `${small * 0.86}px Hand, sans-serif`,
    w = Math.max(wide(F1, name), wide(F2, 'NOT TO SCALE') + 34 * u + wide(F3, NAME.join(' '))) + 52 * u,
    h = 128 * u,
    pad = 14 * u
  c.width = Math.ceil(w + pad * 2)
  c.height = Math.ceil(h + pad * 2)
  x.translate(pad, pad)
  const line = pen(x, u)
  x.globalAlpha = 0.86
  x.fillStyle = paper
  x.fillRect(0, 0, w, h)
  x.globalAlpha = 1
  x.strokeStyle = x.fillStyle = ink
  x.lineCap = 'round'
  line(0, 0, w, 0, 3.4)
  line(w, 0, w, h, 3.4)
  line(w, h, 0, h, 3.4)
  line(0, h, 0, 0, 3.4)
  line(0, h * 0.62, w, h * 0.62, 2)
  x.textBaseline = 'alphabetic'
  x.font = F1
  x.fillText(name, 26 * u, h * 0.62 - 21 * u)
  x.font = F2
  x.fillText('NOT TO SCALE', 26 * u, h - 15 * u)
  x.font = F3
  x.textAlign = 'right'
  x.globalAlpha = 0.8
  x.fillText(NAME.join(' '), w - 22 * u, h - 15 * u)
  const m = 26 * u
  return { c, x: W - c.width - m + pad, y: H - c.height - m + pad }
}
