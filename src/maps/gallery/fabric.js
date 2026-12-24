// What the house is made of: walls with openings in them, columns, doors, and gold frames.
import { TAU } from '../../core/math.js'

export const PEN = { w: 1.5, rank: 1, over: 0.12, wob: 0.8 },
  THIN = { w: 1, rank: 2, over: 0.05, wob: 0.7 },
  FINE = { w: 0.9, rank: 3, over: 0.03, wob: 0.6 },
  /** White chalk, and gold (theme.accents). */
  CHALK = { color: 5 },
  GILT = { color: 3 }

/** A long straight line the way a hand draws it: in several goes, each a little past the last. */
export function rule(g, a, b, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    n = Math.max(1, Math.round(L / (o.go || 9))),
    at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (let i = 0; i < n; i++) g.line(at(i / n), at((i + 1) / n), { over: 0.35, ...o })
}

/** How high an opening is at u, -1 to 1 across it. An arch is a flat ellipse. */
const top = (o, u) => (o.arch ? o.h - o.arch + o.arch * Math.sqrt(Math.max(0, 1 - u * u)) : o.h)

/**
 * One side of a wall, seen from inside a room. The frame is at the foot of its middle, +Z into the room.
 * { len, h, color, dado, open: [{ at, w, h, arch, y, kind: 'door' | 'canvas' | 'window' }], deep: how much of its thickness belongs to this side, plain: no mouldings }
 * What is left between the openings never breaks. In front of a canvas there is nothing in the way: it is there to be driven into.
 */
export function wall(g, { len, h, color, open = [], deep = 1, plain = false, cornice = 1 }) {
  const list = [...open].sort((a, b) => a.at - b.at),
    x0 = -len / 2,
    x1 = len / 2,
    dado = 1.35,
    face = { shard: 5.5 },
    trim = (a, b) => {
      // skirting, dado rail, picture rail and cornice of one piece of wall
      g.quad([a, 0, 0.09], [b, 0, 0.09], [b, 0.42, 0.09], [a, 0.42, 0.09], 'stone', { ...face, tone: 0.1 })
      g.quad([a, 0.42, 0.09], [b, 0.42, 0.09], [b, 0.46, 0], [a, 0.46, 0], 'stone', { ...face, tone: -0.2 })
      g.quad([a, dado, 0.12], [b, dado, 0.12], [b, dado + 0.16, 0.12], [a, dado + 0.16, 0.12], 'stone', { ...face, tone: -0.1 })
      rule(g, [a, 0.44, 0.1], [b, 0.44, 0.1], PEN)
      rule(g, [a, dado, 0.13], [b, dado, 0.13], THIN)
      rule(g, [a, dado + 0.17, 0.13], [b, dado + 0.17, 0.13], PEN)
      rule(g, [a, 0.02, 0.1], [b, 0.02, 0.1], { ...PEN, w: 1.9 })
    }
  const crown = (a, b) => {
    if (!cornice) return
    const s = [
      [0, h - 1.15],
      [0.14, h - 1.05],
      [0.16, h - 0.62],
      [0.52, h - 0.3],
      [0.62, h]
    ]
    for (let i = 0; i < s.length - 1; i++)
      g.quad([a, s[i][1], s[i][0]], [b, s[i][1], s[i][0]], [b, s[i + 1][1], s[i + 1][0]], [a, s[i + 1][1], s[i + 1][0]], 'stone', {
        ...face,
        tone: [0.12, -0.12, 0.16, -0.24][i]
      })
    rule(g, [a, h - 1.1, 0.13], [b, h - 1.1, 0.13], PEN)
    rule(g, [a, h - 0.62, 0.17], [b, h - 0.62, 0.17], THIN)
    rule(g, [a, h, 0.63], [b, h, 0.63], { ...PEN, w: 2.1, rank: 0, dbl: 0.5 })
    for (let x = a + 0.5; x < b - 0.4; x += 1.25) if (g.r() < 0.72) g.line([x, h - 0.58, 0.2], [x + 0.03, h - 0.34, 0.45], FINE)
  }
  const solidPiece = (a, b) => {
    if (b - a < 0.05) return
    g.object(
      { kind: 'stone', hp: Infinity, detail: 0, solid: { x: (a + b) / 2, z: -deep / 2, w: b - a, d: deep, y: -1, h: h + 1 } },
      () => {
        g.quad([a, 0, 0], [b, 0, 0], [b, dado, 0], [a, dado, 0], color, { ...face, tone: 0.22 })
        g.quad([a, dado, 0], [b, dado, 0], [b, h, 0], [a, h, 0], color, face)
        if (plain) return
        trim(a, b)
        crown(a, b)
        // panels under the dado
        const n = Math.max(1, Math.round((b - a) / 3.4)),
          k = (b - a) / n
        for (let i = 0; i < n; i++) {
          const u = a + i * k + 0.35,
            v = a + (i + 1) * k - 0.35
          if (v - u < 0.6) continue
          g.path(
            [
              [u, 0.6, 0.02],
              [v, 0.6, 0.02],
              [v, dado - 0.14, 0.02],
              [u, dado - 0.14, 0.02]
            ],
            { ...FINE, closed: true }
          )
        }
      }
    )
  }
  const over = (o) => {
    const a = o.at - o.w / 2,
      b = o.at + o.w / 2,
      n = o.arch ? 10 : 1,
      low = o.y || 0,
      P = Array.from({ length: n + 1 }, (_, i) => [a + (o.w * i) / n, top(o, (i / n) * 2 - 1)])
    g.object({ kind: 'stone', hp: Infinity, solid: false, detail: 0 }, () => {
      for (let i = 0; i < n; i++)
        if (h - Math.min(P[i][1], P[i + 1][1]) > 0.02)
          g.quad([P[i][0], P[i][1], 0], [P[i + 1][0], P[i + 1][1], 0], [P[i + 1][0], h, 0], [P[i][0], h, 0], color, face)
      if (low) {
        g.quad([a, 0, 0], [b, 0, 0], [b, low, 0], [a, low, 0], color, { ...face, tone: 0.22 })
        trim(a, b)
      }
      crown(a, b)
      if (o.kind === 'canvas') return
      // the inside of the opening, as deep as this side of the wall
      const S = [[a, low], ...P, [b, low]]
      for (let i = 0; i < S.length - 1; i++)
        g.quad(
          [S[i][0], S[i][1], 0],
          [S[i][0], S[i][1], -deep],
          [S[i + 1][0], S[i + 1][1], -deep],
          [S[i + 1][0], S[i + 1][1], 0],
          'stone',
          { ...face, tone: i === 0 || i === S.length - 2 ? 0.05 : 0.3 }
        )
      if (low) g.quad([a, low, 0], [b, low, 0], [b, low, -deep], [a, low, -deep], 'stone', { ...face, tone: -0.2 })
      // and a moulding round it
      const m = 0.42,
        out = (p, i) => {
          if (i === 0) return [a - m, low]
          if (i === S.length - 1) return [b + m, low]
          const u = ((p[0] - o.at) / (o.w / 2)) * (1 + (2 * m) / o.w)
          return [o.at + (u * o.w) / 2, p[1] + m * (o.arch ? 0.5 + 0.5 * (1 - Math.abs(u) * 0.8) : 1)]
        },
        O = S.map(out)
      for (let i = 0; i < S.length - 1; i++)
        g.quad(
          [O[i][0], O[i][1], 0.14],
          [S[i][0], S[i][1], 0.14],
          [S[i + 1][0], S[i + 1][1], 0.14],
          [O[i + 1][0], O[i + 1][1], 0.14],
          'stone',
          { ...face, tone: -0.08 }
        )
      const line = (Q, z, pen) => g.path(low ? [...Q, Q[0]].map(([x, y]) => [x, y, z]) : Q.map(([x, y]) => [x, y, z]), pen)
      line(S, 0.15, { ...PEN, w: 1.8, rank: 0 })
      line(O, 0.15, { ...PEN, rank: 0 })
      line(S, -deep, THIN)
      if (o.arch) {
        const y = o.h + m * 0.6
        g.box(o.at, y - 0.75, 0.2, 0.8, 1.15, 0.24, 'stone', { shard: 3, tone: -0.15, pen: THIN })
      }
    })
  }
  let at = x0
  for (const o of list) {
    solidPiece(at, o.at - o.w / 2)
    over(o)
    at = o.at + o.w / 2
  }
  solidPiece(at, x1)
}

/** The wall of a room from a to b ([x, z]; the room lies to the right on the way), standing on y. */
export function side(w, a, b, y, o) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz)
  w.s.at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), (g) => wall(g, { len, ...o }))
}

/** A column with a base and a capital, a little fat in the middle, and never quite upright. */
export function column(g, h, r, color = 'marble', { seg = 10, flutes = 5, base = true } = {}) {
  g.wonk({ h, lean: [g.r.range(-0.12, 0.12), g.r.range(-0.12, 0.12)], bulge: 0.05, taper: 0.1 }, () => {
    if (base) g.box(0, 0, 0, r * 2.9, 0.34, r * 2.9, color, { shard: 4, pen: PEN })
    g.lathe(
      [
        [r * 1.36, base ? 0.34 : 0],
        [r * 1.4, 0.6],
        [r * 1.06, 0.8],
        [r, 1.05],
        [r * 0.98, h * 0.5],
        [r * 0.86, h - 1.0],
        [r * 1.1, h - 0.86],
        [r * 0.95, h - 0.7],
        [r * 1.42, h - 0.32]
      ],
      color,
      { seg, rings: [1, 3, 5, 6, 8], pen: THIN }
    )
    g.box(0, h - 0.32, 0, r * 3.1, 0.32, r * 3.1, color, { shard: 4, pen: PEN })
    for (let i = 0; i < flutes; i++) {
      const a = (i / flutes) * TAU + 0.3,
        s = Math.sin(a),
        c = Math.cos(a)
      g.line([s * r * 1.02, 1.3 + g.r() * 0.8, c * r * 1.02], [s * r * 0.89, h - 1.3 - g.r() * 2, c * r * 0.89], FINE)
    }
  })
}

/** A curl of acanthus, or something like it: the ornament that frame makers never tire of. */
function curl(g, x, y, z, r, turn, dir, pen) {
  const P = []
  for (let i = 0; i <= 11; i++) {
    const t = i / 11,
      a = turn + dir * t * 5.2,
      k = r * (1 - t * 0.78)
    P.push([x + Math.cos(a) * k, y + Math.sin(a) * k, z])
  }
  g.path(P, pen)
}
/**
 * A gold frame round a canvas w across and h up. The frame stands on the floor, and its lowest bar is only a step, so that a car can get in.
 * The middle of the canvas is at x = 0; the canvas hangs in the plane z = 0.12. kind: which ornament.
 */
export function frame(g, W, H, kind = 0, { f = 1.25, crest = true, gold = 'gold' } = {}) {
  const x = W / 2,
    // from the outer edge to the inner: [how far in, how far off the wall]
    S = [
      [0, 0.02],
      [0.08, 0.42],
      [0.34, 0.62],
      [0.52, 0.5],
      [0.8, 0.46],
      [0.92, 0.3],
      [1, 0.14]
    ].map(([k, z]) => [k * f, z]),
    tone = [0.25, -0.1, 0.05, 0.1, 0.02, 0.3],
    P = (k, side) => {
      // the four corners of the frame at depth k: down the left, across the top, down the right
      const d = f - k
      return [
        [-x - d, 0.02],
        [-x - d, H + d],
        [x + d, H + d],
        [x + d, 0.02]
      ][side]
    }
  g.material('metal', () => {
    for (let s = 0; s < 3; s++)
      g.object(
        { kind: 'wood', hp: Infinity, solid: s === 1 ? false : { x: s ? x + f / 2 : -x - f / 2, z: -0.4, w: f, d: 1.9, h: H }, detail: 0 },
        () => {
          for (let i = 0; i < S.length - 1; i++) {
            const [k0, z0] = S[i],
              [k1, z1] = S[i + 1],
              a = P(k0, s),
              b = P(k0, s + 1),
              c = P(k1, s + 1),
              d = P(k1, s)
            g.quad([a[0], a[1], z0], [d[0], d[1], z1], [c[0], c[1], z1], [b[0], b[1], z0], gold, { shard: 4.5, tone: tone[i] })
          }
          for (const i of [1, 2, 4, 6]) {
            const a = P(S[i][0], s),
              b = P(S[i][0], s + 1)
            rule(g, [...a, S[i][1] + 0.01], [...b, S[i][1] + 0.01], { ...(i === 6 || i === 1 ? PEN : THIN), rank: i === 6 ? 0 : 1, go: 7 })
          }
          // carving, all the way along
          const a = P(f * 0.63, s),
            b = P(f * 0.63, s + 1),
            L = Math.hypot(b[0] - a[0], b[1] - a[1]),
            n = Math.round(L / 1.35),
            ang = Math.atan2(b[1] - a[1], b[0] - a[0])
          for (let i = 1; i < n; i++) {
            const t = i / n,
              q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
              pen = { ...THIN, rank: 2, over: 0 }
            if (kind % 3 === 0) curl(g, q[0], q[1], 0.52, 0.24, ang, i % 2 ? 1 : -1, pen)
            else if (kind % 3 === 1) {
              g.path(
                [-1, -0.4, 0.4, 1].map((u) => [
                  q[0] + Math.cos(ang) * u * 0.42 - Math.sin(ang) * (1 - u * u) * 0.24,
                  q[1] + Math.sin(ang) * u * 0.42 + Math.cos(ang) * (1 - u * u) * 0.24,
                  0.52
                ]),
                pen
              )
              g.circle([q[0], q[1], 0.52], 0.1, { axis: 'z', seg: 7, ...pen })
            } else {
              g.circle([q[0], q[1], 0.52], 0.2, { axis: 'z', seg: 8, ...pen })
              if (i % 2) g.circle([q[0], q[1], 0.52], 0.08, { axis: 'z', seg: 6, ...pen })
            }
          }
        }
      )
    g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 1 }, () => {
      // the step, and the corners
      g.quad([-x, 0.03, 0.62], [x, 0.03, 0.62], [x, 0.1, 0.16], [-x, 0.1, 0.16], gold, { shard: 4.5, tone: -0.1 })
      rule(g, [-x - f, 0.05, 0.63], [x + f, 0.05, 0.63], { ...PEN, rank: 0 })
      rule(g, [-x, 0.11, 0.17], [x, 0.11, 0.17], THIN)
      for (const s of [-1, 1]) {
        const cx = s * (x + f * 0.5),
          cy = H + f * 0.5
        for (let i = 0; i < 5; i++) {
          const a = Math.PI / 2 - s * (Math.PI / 4) + (i - 2) * 0.42,
            r = 0.95 - Math.abs(i - 2) * 0.12
          g.face(
            [
              [cx, cy, 0.6],
              [cx + Math.cos(a - 0.2) * r * 0.75, cy + Math.sin(a - 0.2) * r * 0.75, 0.74],
              [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.62],
              [cx + Math.cos(a + 0.2) * r * 0.75, cy + Math.sin(a + 0.2) * r * 0.75, 0.74]
            ],
            gold,
            { shard: 3, tone: -0.12 + 0.08 * (i % 2) }
          )
          g.line([cx, cy, 0.7], [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.68], THIN)
        }
        curl(g, cx, cy, 0.78, 0.36, 0.4, s, { ...PEN, over: 0 })
      }
      if (!crest) return
      // the crest: a shell between two scrolls
      const y = H + f * 0.72
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.1 + (0.8 * i) / 6),
          b = Math.PI * (0.1 + (0.8 * (i + 1)) / 6),
          r = 1.5
        if (i < 6)
          g.face(
            [
              [0, y - 0.1, 0.72],
              [Math.cos(a) * r, y + Math.sin(a) * r, 0.5],
              [Math.cos(b) * r, y + Math.sin(b) * r, 0.5]
            ],
            gold,
            { shard: 3, tone: i % 2 ? 0.08 : -0.14 }
          )
        g.line([0, y, 0.74], [Math.cos(a) * r, y + Math.sin(a) * r, 0.53], THIN)
      }
      g.path(
        Array.from({ length: 13 }, (_, i) => {
          const a = Math.PI * (0.1 + (0.8 * i) / 12),
            r = 1.5 + (i % 2) * 0.1
          return [Math.cos(a) * r, y + Math.sin(a) * r, 0.54]
        }),
        { ...PEN, over: 0, rank: 0 }
      )
      for (const s of [-1, 1]) {
        curl(g, s * 2.35, y + 0.1, 0.62, 0.62, s > 0 ? Math.PI : 0, s, { ...PEN, over: 0 })
        g.path(
          [
            [s * 1.35, y + 0.25, 0.6],
            [s * 2.3, y + 0.82, 0.6],
            [s * 3.5, y + 0.3, 0.6],
            [s * 4.6, y - 0.08, 0.6]
          ],
          { ...PEN, over: 0 }
        )
      }
    })
  })
}
