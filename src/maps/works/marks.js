// Annotation: what makes it a drawing and not a place. All of it is drawn in the XY plane, reading from +Z; onFloor() lays it down.
import { dash, txt } from './parts.js'
export const ORANGE = { color: 1 },
  YELLOW = { color: 2 },
  RED = { color: 3 },
  PALE = { color: 4 }
const L = { rank: 1, over: 0, w: 1.4 }

/** Lay something on the floor: reads for someone travelling along yaw. */
export const onFloor = (g, x, y, z, yaw, fn, tilt = 0) => g.at({ x, y, z, yaw: yaw + Math.PI, pitch: tilt - Math.PI / 2 }, fn)
/** The same on the road, tilted with its slope and its banking. */
export const onRoad = (w, s, d, fn, up = 0.05) =>
  w.onRoad(s, d, (g, p) => g.at({ roll: p.bank }, () => onFloor(g, 0, up, 0, 0, fn, p.pitch)))
/** Closed arrowhead with its point at p, pointing along (dx, dy). */
export function tip(g, x, y, dx, dy, s, o) {
  const a = x - dx * s,
    b = y - dy * s,
    k = s * 0.2,
    q = { ...L, w: 1.6, ...o }
  g.path(
    [
      [x, y, 0],
      [a - dy * k, b + dx * k, 0],
      [a + dy * k, b - dx * k, 0],
      [x, y, 0]
    ],
    q
  )
  g.line([x, y, 0], [a, b, 0], { ...q, w: q.w * 1.7 })
}
/** Dimension from x0 to x1 at height y, with extension lines down to foot (a number or [left, right]). */
export function dim(g, x0, x1, y, text, { size = 0.9, foot = null, o = ORANGE, gap = 0.35, ticks = false, above = true } = {}) {
  const q = { ...L, ...o },
    s = Math.min(size * 1.1, Math.abs(x1 - x0) * 0.3)
  g.line([x0, y, 0], [x1, y, 0], q)
  if (ticks) for (const x of [x0, x1]) g.line([x - s * 0.4, y - s * 0.4, 0], [x + s * 0.4, y + s * 0.4, 0], { ...q, w: 2.2 })
  else {
    const d = Math.sign(x1 - x0)
    tip(g, x0, y, -d, 0, s, o)
    tip(g, x1, y, d, 0, s, o)
  }
  if (foot !== null)
    [x0, x1].forEach((x, i) => {
      const f = Array.isArray(foot) ? foot[i] : foot,
        d = Math.sign(y - f)
      g.line([x, f + d * gap, 0], [x, y + d * size * 0.7, 0], { ...q, w: 1 })
    })
  if (text) txt(g, text, (x0 + x1) / 2, y + (above ? size * 0.4 : -size * 1.4), 0, size, { ...L, w: 1.9 })
}
/** The same, standing up: from height y0 to y1 at x, number reading upward. */
export const vdim = (g, y0, y1, x, text, o = {}) =>
  g.at({ roll: Math.PI / 2 }, () =>
    dim(g, y0, y1, -x, text, {
      ...o,
      foot: o.foot === undefined || o.foot === null ? null : Array.isArray(o.foot) ? o.foot.map((v) => -v) : -o.foot
    })
  )
/** Note with a leader: the arrow touches (px, py), the words stand on a shelf at (tx, ty). lines = array of words, top to bottom. */
export function note(g, px, py, tx, ty, lines, { size = 0.6, o = ORANGE, dot = false, plate = true } = {}) {
  const T = Array.isArray(lines) ? lines : [lines],
    q = { ...L, ...o },
    right = tx >= px,
    dx = px - tx,
    dy = py - ty,
    l = Math.hypot(dx, dy) || 1
  let wd = 0
  T.forEach((t, i) => {
    wd = Math.max(
      wd,
      txt(g, t, tx + (right ? size * 0.3 : -size * 0.3), ty + size * (0.35 + 1.45 * (T.length - 1 - i)), 0, size, {
        ...L,
        align: right ? 'l' : 'r',
        w: 1.8
      })
    )
  })
  if (plate) {
    const a = right ? tx : tx - wd - size * 0.7,
      b = right ? tx + wd + size * 0.7 : tx,
      h = ty + size * (1.45 * T.length + 0.28)
    g.quad([a, ty, -0.06], [b, ty, -0.06], [b, h, -0.06], [a, h, -0.06], 'deep', { shard: 99, tone: 0.45 })
  }
  g.path(
    [
      [tx + (right ? wd + size * 0.6 : -wd - size * 0.6), ty, 0],
      [tx, ty, 0],
      [px, py, 0]
    ],
    q
  )
  dot ? g.circle([px, py, 0], size * 0.22, { axis: 'z', seg: 6, ...q, over: 0 }) : tip(g, px, py, dx / l, dy / l, size, o)
}
/** Revision cloud round a rectangle, with its triangle. */
export function cloud(g, x0, y0, x1, y1, { r = 0.8, n = '', o = RED, w = 2 } = {}) {
  const P = [],
    side = (ax, ay, bx, by) => {
      const l = Math.hypot(bx - ax, by - ay),
        k = Math.max(1, Math.round(l / (r * 1.7))),
        ux = (bx - ax) / l,
        uy = (by - ay) / l
      for (let i = 0; i < k; i++)
        for (let j = 0; j < 6; j++) {
          const t = j / 6,
            b = Math.sin(t * Math.PI) ** 0.8 * r * 0.8,
            m = ((i + t) / k) * l
          P.push([ax + ux * m + uy * b, ay + uy * m - ux * b, 0])
        }
    }
  side(x0, y0, x1, y0)
  side(x1, y0, x1, y1)
  side(x1, y1, x0, y1)
  side(x0, y1, x0, y0)
  P.push(P[0])
  g.path(P, { ...L, w, ...o })
  if (n) rev(g, x1 + r * 1.6, y1 + r * 0.6, r * 1.5, n, o)
}
export function rev(g, x, y, s, n, o = RED) {
  g.path(
    [
      [x - s, y - s * 0.6, 0],
      [x + s, y - s * 0.6, 0],
      [x, y + s * 1.1, 0],
      [x - s, y - s * 0.6, 0]
    ],
    { ...L, w: 1.9, ...o }
  )
  txt(g, n, x, y - s * 0.4, 0, s * 0.85, { ...L, ...o, w: 1.7 })
}
export function balloon(g, x, y, r, n, o = {}) {
  g.circle([x, y, 0], r, { axis: 'z', seg: 10, ...L, w: 1.7, over: 0.05, ...o })
  txt(g, String(n), x, y - r * 0.42, 0, r * 0.84, { ...L, w: 1.8 })
}
/** Section mark: a bubble with a letter, on the end of a thick cutting line, looking along dir. */
export function section(g, x, y, r, letter, dir = 1, o = {}) {
  balloon(g, x, y, r, letter, o)
  g.line([x - r, y, 0], [x + r, y, 0], { ...L, w: 1.2, ...o })
  const s = r * 1.55 * dir
  g.path(
    [
      [x, y + s, 0],
      [x - r * 1.35, y, 0],
      [x - r * 0.98, y, 0]
    ],
    { ...L, w: 2, ...o }
  )
  g.path(
    [
      [x, y + s, 0],
      [x + r * 1.35, y, 0],
      [x + r * 0.98, y, 0]
    ],
    { ...L, w: 2, ...o }
  )
  g.line([x, y + s, 0], [x, y + r, 0], { ...L, w: 2.6, ...o })
}
/** Centre lines through (x, y): they cross in a short dash and run out past r. */
export function centre(g, x, y, r, o = {}) {
  const k = r * 1.18,
    q = { ...L, w: 1.1, ...o },
    p = [k * 0.72, k * 0.09, k * 0.1, k * 0.09]
  for (const [a, b] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1]
  ]) {
    dash(g, [x + a * k, y + b * k, 0], [x + a * k * 0.1, y + b * k * 0.1, 0], q, p)
  }
  g.line([x - k * 0.06, y, 0], [x + k * 0.06, y, 0], q)
  g.line([x, y - k * 0.06, 0], [x, y + k * 0.06, 0], q)
}
/** 45 degree section lining in a rectangle. */
export const lining = (g, x0, y0, x1, y1, gap = 0.5, o = {}) =>
  g.hatch([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], { angle: 0.7854, gap, jitter: 0, rank: 2, w: 1, ...o })
export function north(g, r, o = {}) {
  g.circle([0, 0, 0], r, { axis: 'z', seg: 24, ...L, w: 2, over: 0.2, ...o })
  g.path(
    [
      [0, r * 1.35, 0],
      [-r * 0.42, -r * 0.8, 0],
      [0, -r * 0.45, 0],
      [r * 0.42, -r * 0.8, 0],
      [0, r * 1.35, 0]
    ],
    { ...L, w: 2.2, ...o }
  )
  g.hatch([0, -r * 0.45, 0], [r * 0.4, -r * 0.7, 0], [r * 0.05, r * 1.2, 0], [0, r * 1.2, 0], {
    angle: 0.2,
    gap: r * 0.09,
    jitter: 0,
    rank: 1,
    w: 1.1,
    ...o
  })
  txt(g, 'N', 0, r * 1.5, 0, r * 0.5, { ...L, w: 2.4, ...o })
}
export function scaleBar(g, x, y, n, u, h, o = {}) {
  for (let i = 0; i < n; i++) {
    g.path(
      [
        [x + i * u, y, 0],
        [x + (i + 1) * u, y, 0],
        [x + (i + 1) * u, y + h, 0],
        [x + i * u, y + h, 0],
        [x + i * u, y, 0]
      ],
      { ...L, ...o }
    )
    if (i % 2) lining(g, x + i * u, y, x + (i + 1) * u, y + h, h * 0.3, o)
    txt(g, String(i * 10), x + i * u, y + h * 1.3, 0, h * 0.8, { ...L, ...o })
  }
}
/** The title block, w wide and h high, lower left corner at 0,0. */
export function titleBlock(g, w, h) {
  const P = { ...L, w: 3, over: 0.4 },
    q = { ...L, w: 2, over: 0.3 },
    R = (x, y, X, Y, o = q) => {
      g.line([x, y, 0], [X, y, 0], o)
      g.line([X, y, 0], [X, Y, 0], o)
      g.line([X, Y, 0], [x, Y, 0], o)
      g.line([x, Y, 0], [x, y, 0], o)
    },
    T = (t, x, y, s, o = {}) => g.text(t, x, y, 0, s, { align: 'l', rank: 1, w: 2.2, ...o }),
    a = w * 0.56,
    b = w * 0.78
  R(0, 0, w, h, P)
  R(-0.5, -0.5, w + 0.5, h + 0.5)
  g.line([a, 0, 0], [a, h, 0], q)
  g.line([0, h * 0.3, 0], [w, h * 0.3, 0], q)
  g.line([a, h * 0.53, 0], [w, h * 0.53, 0], q)
  g.line([a, h * 0.76, 0], [w, h * 0.76, 0], q)
  g.line([b, 0, 0], [b, h * 0.76, 0], q)
  g.line([w * 0.28, 0, 0], [w * 0.28, h * 0.3, 0], q)
  T('THE WORKS', w * 0.022, h * 0.53, w * 0.07, { w: 4.4, rank: 0 })
  T('GENERAL ARRANGEMENT,', w * 0.024, h * 0.41, w * 0.0245)
  T('MORE OR LESS', w * 0.024, h * 0.325, w * 0.0245, ORANGE)
  T('DRAWN', w * 0.02, h * 0.21, w * 0.015)
  T('SIDEWAYS', w * 0.02, h * 0.06, w * 0.036)
  T('CHECKED', w * 0.3, h * 0.21, w * 0.015)
  T('BY OTHERS', w * 0.3, h * 0.06, w * 0.032)
  T('NOT TO SCALE', a + w * 0.015, h * 0.83, w * 0.043, { ...ORANGE, w: 3.6, rank: 0 })
  T('SCALE', a + w * 0.01, h * 0.69, w * 0.013)
  T('NONE', a + w * 0.015, h * 0.565, w * 0.036)
  T('DATE', b + w * 0.01, h * 0.69, w * 0.013)
  T('LATE', b + w * 0.015, h * 0.565, w * 0.036)
  T('SHEET', a + w * 0.01, h * 0.46, w * 0.013)
  T('3 OF 3', a + w * 0.015, h * 0.335, w * 0.036)
  T('REV', b + w * 0.01, h * 0.46, w * 0.013)
  T('Z', b + w * 0.06, h * 0.335, w * 0.04, RED)
  T('UNITS', a + w * 0.01, h * 0.23, w * 0.013)
  T('MM', a + w * 0.015, h * 0.06, w * 0.042)
  T('APPROVED', b + w * 0.01, h * 0.23, w * 0.013)
  T('HOLD', b + w * 0.015, h * 0.06, w * 0.045, { ...RED, w: 3.4 })
}
/** Instrument bubble as on a P&I diagram: letters over the loop number; bar = mounted on the panel. Facing +z. */
export function bubble(g, x, y, r, letters, no, { bar = true, z = 0 } = {}) {
  g.circle([x, y, z], r, { axis: 'z', seg: 14, ...L, w: 2.2, rank: 0, over: 0.03 })
  if (bar) g.line([x - r, y, z], [x + r, y, z], { ...L, w: 1.4 })
  txt(g, letters, x, y + r * 0.16, z, r * 0.56, { ...L, w: 1.9 })
  txt(g, String(no), x, y - r * 0.72, z, r * 0.5, { ...L, w: 1.7 })
}
