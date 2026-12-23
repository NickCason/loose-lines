// How a small child draws. The shapes she knows, each a little wrong every time, and never quite closed.
import { layout } from '../../kit/letters.js'
import { TAU } from '../../core/math.js'

/** The eight crayons outlines are drawn with (theme.accents, in this order). */
export const LEAD = 0,
  RED = 1,
  BLUE = 2,
  ORANGE = 3,
  GREEN = 4,
  BROWN = 5,
  PURPLE = 6,
  BLACK = 7
/** How a thing keeps itself busy (see JIG in src/ink/crayon.js). */
export const HOP = 1,
  DANCE = 2,
  BEND = 3,
  SWIM = 4,
  FLOAT = 5,
  FLICKER = 6,
  SHIVER = 7,
  STEP = 8,
  BLINK = 9
/** Plastic and china: not drawn at all. */
export const PLASTIC = 11
export const GLAD = [
  'wheee',
  'again!',
  'yay',
  'do it again',
  'me next',
  'boing',
  'thank you',
  'haha',
  'more!',
  'bye bye',
  'that tickles',
  'so fast',
  'oopsie',
  'hooray',
  'faster!',
  'you did it'
]
export const glad = (r) => r.pick(GLAD)

/** Everything inside is outlined with one crayon, and moves in one way. */
export const wax = (g, crayon, fn, { jig = g.boneId >> 4, w = 1.8, ...pen } = {}) =>
  g.bone(crayon + jig * 16, () => g.ink({ w, over: 0.1, wob: 1.5, rank: 1, ...pen, kind: crayon }, fn))
/** A round thing in the plane facing +Z that does not quite meet itself. */
export function loop(g, x, y, z, rx, ry = rx, o = {}) {
  const n = o.n || Math.max(8, Math.min(18, Math.round(7 + rx * 4))),
    a0 = o.a0 ?? g.r() * TAU,
    miss = (g.r() - 0.3) * 0.5,
    P = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = a0 + t * (TAU + miss),
      k = 1 + (t - 0.5) * 0.1 * (g.r() < 0.5 ? 1 : -1) * 0.6 + (g.r() - 0.5) * 0.05
    P.push([x + Math.sin(a) * rx * k, y + Math.cos(a) * ry * k, z])
  }
  g.path(P, { over: 0, ...o })
}
/** A spiral: a cheek, a snail, a head full of ideas. */
export function curl(g, x, y, z, r, turns = 2.4, o = {}) {
  const m = o.n || 9,
    n = Math.round(turns * m),
    P = []
  for (let i = 0; i <= n; i++) {
    const a = (i / m) * TAU,
      k = r * (0.1 + 0.9 * (i / n))
    P.push([x + Math.sin(a) * k, y + Math.cos(a) * k, z])
  }
  g.path(P, { over: 0, ...o })
}
/** W W W: grass, teeth, snow, the bottom of a dress. */
export function zig(g, a, b, n, h, o = {}) {
  const P = [],
    u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(u[0], u[1]) || 1,
    v = [-u[1] / l, u[0] / l]
  for (let i = 0; i <= n * 2; i++) {
    const t = (i + (i > 0 && i < n * 2 ? (g.r() - 0.5) * 0.4 : 0)) / (n * 2),
      k = i % 2 ? h * (0.75 + g.r() * 0.5) : 0
    P.push([a[0] + u[0] * t + v[0] * k, a[1] + u[1] * t + v[1] * k, a[2] + u[2] * t])
  }
  g.path(P, { over: 0, ...o })
}
/** Smoke is a spring. So is a pig's tail. */
export function spring(g, a, b, r, turns, o = {}) {
  const n = turns * 9,
    P = [],
    w = o.grow ?? 0.8
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      q = (i / 9) * TAU,
      k = r * (1 - w + w * t * 1.4)
    P.push([
      a[0] + (b[0] - a[0]) * t + Math.sin(q) * k,
      a[1] + (b[1] - a[1]) * t + Math.cos(q) * k * 0.55,
      a[2] + (b[2] - a[2]) * t + Math.cos(q) * k * 0.8
    ])
  }
  g.path(P, { over: 0, w: 2.2, ...o })
}
/** How far forward the front of a lump (rx, ry, rz) is at x y. */
export const front = (rx, ry, rz, x, y, e = 0.06) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)) + e
/** A path given flat, wrapped on to the front of a lump standing at c. */
export const wrap = (c, R, pts, e = 0.06) => pts.map(([x, y]) => [c[0] + x, c[1] + y, c[2] + front(R[0], R[1], R[2], x, y, e)])
/**
 * A face on a lump. c: middle of the lump, R: its radii, s: size of an eye. o: { gap, up, look: [x, y], mouth: width, grin: depth, open: true shows teeth, lash, cheeks, brows, one: true for a single eye; eyes, smile: false leaves them out }
 * One eye is always bigger than the other.
 */
export function face(g, c, R, s, o = {}) {
  const {
      gap = s * 1.25,
      up = R[1] * 0.22,
      look = [0, -0.1],
      mouth = R[0] * 0.5,
      grin = R[1] * 0.26,
      open = false,
      lash = 0,
      cheeks = null,
      brows = 0,
      one = false,
      three = false,
      down = -R[1] * 0.18,
      white = 0xffffff,
      eyes: see = true,
      smile = true,
      seg = 9
    } = o,
    P = (l, e, q) => g.path(wrap(c, R, l, e), { over: 0, w: 1.9, rank: 0, ...q })
  const eyes = !see
    ? []
    : one
      ? [[0, 1.25]]
      : three
        ? [
            [-gap * 1.3, 0.85],
            [0, 1.2],
            [gap * 1.25, 0.95]
          ]
        : [
            [-gap, 1.08],
            [gap * 0.96, 0.9]
          ]
  for (const [x, k] of eyes) {
    const e = s * k,
      z = c[2] + front(R[0], R[1], R[2], x, up, 0)
    g.blob(c[0] + x, c[1] + up, z, e, e * 1.12, e * 0.42, white, { rough: 0.05, seg })
    g.blob(c[0] + x + look[0] * e, c[1] + up + look[1] * e, z + e * 0.3, e * 0.46, e * 0.52, e * 0.26, 0x2a2433, {
      rough: 0.02,
      seg: Math.max(5, seg - 1)
    })
    for (let i = 0; i < lash; i++) {
      const a = (i / Math.max(1, lash - 1) - 0.5) * 1.7
      g.line(
        [c[0] + x + Math.sin(a) * e * 1.05, c[1] + up + Math.cos(a) * e * 1.2, z + 0.1],
        [c[0] + x + Math.sin(a) * e * 1.75, c[1] + up + Math.cos(a) * e * 1.95, z + 0.25],
        { w: 1.8, rank: 1 }
      )
    }
    if (brows)
      g.line([c[0] + x - e, c[1] + up + e * 1.7, z + 0.1], [c[0] + x + e, c[1] + up + e * (1.7 + brows * Math.sign(x || 1)), z + 0.1], {
        w: 2.4,
        rank: 1
      })
  }
  if (!smile) return
  const arc = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8 - 0.5
    return [t * 2 * mouth, down - grin * Math.cos(t * Math.PI) * 1.0]
  })
  P(arc, 0.09)
  if (open) {
    P([arc[0], [arc[0][0] * 0.3, down + 0.02], [arc[8][0] * 0.4, down - 0.02], arc[8]], 0.09)
    for (let i = 1; i < 6; i++) {
      const x = (i / 6 - 0.5) * 1.7 * mouth
      P(
        [
          [x, down],
          [x + 0.02, down - grin * 0.5 * Math.cos((x / mouth) * 0.5 * Math.PI)]
        ],
        0.1,
        { w: 1.4, rank: 2 }
      )
    }
  }
  if (cheeks !== null)
    for (const q of [-1, 1]) {
      const x = q * mouth * 1.12,
        y = down + grin * 0.15,
        z = c[2] + front(R[0], R[1], R[2], x, y, 0)
      g.blob(c[0] + x, c[1] + y, z, s * 0.62, s * 0.5, s * 0.16, cheeks, { rough: 0.06, seg: Math.max(5, seg - 2) })
    }
}
/** Lettering. S and N come out the wrong way round, the line will not stay straight, and every letter may have its own crayon. crayons: one number or a list. Returns the width. */
export function write(
  g,
  text,
  x,
  y,
  z,
  size,
  { crayons = BLACK, align = 'c', w = 2.4, wob = 1, right = false, rank = 1, space = 0.42 } = {}
) {
  const L = [...text].map((ch) => ({ ch, ...layout(ch, { slant: 0 }) })),
    adv = (q) => (q.ch === ' ' ? 0.55 : q.width + 0.18 + space * 0.2) * size
  let W = 0
  for (const q of L) W += adv(q)
  let u = x - (align === 'c' ? W / 2 : align === 'r' ? W : 0),
    k = 0
  const list = [].concat(crayons)
  for (const q of L) {
    if (q.ch !== ' ') {
      const flip = !right && /[SNsn]/.test(q.ch),
        a = (g.r() - 0.5) * 0.22 * wob,
        up = (g.r() - 0.5) * 0.16 * size * wob,
        m = size * (1 + (g.r() - 0.5) * 0.22 * wob),
        c = list[k++ % list.length],
        cs = Math.cos(a),
        sn = Math.sin(a)
      for (const s of q.strokes)
        g.path(
          s.map(([p, h]) => {
            const X = ((flip ? q.width - p : p) - q.width / 2) * m,
              Y = (h - 0.5) * m
            return [u + (q.width / 2) * size + X * cs - Y * sn, y + size / 2 + up + X * sn + Y * cs, z]
          }),
          { kind: c, w, over: size * 0.05, wob: 1.2, rank }
        )
    }
    u += adv(q)
  }
  return W
}
/** A sheet of paper with something on it: signs, flags, notes. Drawn in the XY plane, standing on y. */
export function card(g, w, h, y, color, fn, { bend = 0 } = {}) {
  const n = 5,
    f = (u, v) => [(u - 0.5) * w, y + v * h, -bend * Math.sin(u * Math.PI)]
  g.sheet(f, n, 3, color, { both: true, lu: [0, 1], lv: [0, 1], pen: { w: 2, rank: 0 } })
  if (fn) g.at(0, y, 0.12, 0, fn)
}
/** A round bar with no pen line along it: its outline comes from the page. r: a number or one per point. */
export const pipe = (g, pts, r, color, o = {}) => g.tube(pts, r, color, { seg: 7, lines: 0, ...o })
/** Fat round limb between two points, or through several. */
export const limb = (g, a, b, r, c, o = {}) => pipe(g, Array.isArray(a[0]) ? a : [a, b], r, c, o)
/** Fingers: five, or six, or however many there was time for. */
export function hand(g, x, y, z, s, n, a0 = 0, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / (n - 1) - 0.5) * 2.6
    g.line([x, y, z], [x + Math.sin(a) * s * (0.8 + g.r() * 0.4), y + Math.cos(a) * s * (0.8 + g.r() * 0.4), z + 0.02], {
      w: 1.8,
      over: 0,
      rank: 1,
      ...o
    })
  }
}
export const star = (r = 1, q = 0.42, n = 5, a0 = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = a0 + (i / (n * 2)) * TAU,
      k = i % 2 ? q * r : r
    return [Math.sin(a) * k, Math.cos(a) * k]
  })
