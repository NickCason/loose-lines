// Standard parts of a city: walls full of windows, neon, shop fronts, lamps, cables, roofs.
import { clamp, lerp, TAU } from '../../core/math.js'
import { layout } from '../../kit/letters.js'
import { FACADE, GLINT, OWN, PAPER, SCREEN, STEADY, TUBE } from '../../ink/gel.js'

export const BIG = { w: 2.1, rank: 0, over: 0.35 },
  OUT = { w: 1.6, rank: 0, over: 0.2 },
  MID = { w: 1.25, rank: 1, over: 0.12 },
  THIN = { w: 1, rank: 2, over: 0.07 },
  FINE = { w: 0.8, rank: 3, over: 0.03 }
/** One piece, please. */
export const F = { shard: 999 }
export const ring = (n, r, a0 = 0) =>
  Array.from({ length: n }, (_, i) => [Math.sin(a0 + (i / n) * TAU) * r, Math.cos(a0 + (i / n) * TAU) * r])
export const polar = (r, a, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r]
export const box = (x0, x1, y0, y1, z = 0) => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z]
]

// ---- houses
/** A wall of windows from a to b (bottom, left and right as you face it) up to d and c. slope: how far it leans to the right per metre of height. look: 0 square windows, 1 ribbons, 2 pairs, 3 tall ones, 4 tiny ones, 5 all glass, 6 a few. */
export function wall(g, a, b, c, d, look, dye, slope = 0, seed = 7) {
  const half = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2,
    byte = (v) => clamp(Math.round(v), 0, 255),
    say = (byte((half / 32) * 255) << 16) | (byte(dye * 32 + (seed & 31)) << 8) | byte((slope * 2 + 0.50196) * 255),
    tone = ((look + 0.5) / 8) * 2 - 1 - g.toneAdd
  g.material(FACADE, () => g.quad(a, b, c, d, say, { shard: 999, tone }))
}
/** A tower w wide and d deep, its front at z = 0, h high from y on. lean: how far its roof is off to the side and to the front. edge: tubes up its corners and round its top, in this colour, in lengths, so that the light can climb them. */
export function tower(
  g,
  w,
  d,
  h,
  { y = 0, look = 0, dye = 1, kind = 0, lean = [0, 0], sides = [1, 1, 1, 1], belts = 0, pen = 2, edge = 0, from = 0 } = {}
) {
  const x = w / 2,
    [lx, lz] = lean,
    s = g.r.int(0, 31),
    at = (p, t) => [p[0] + lx * t, y + h * t, p[1] + lz * t],
    C = [
      [-x, 0],
      [x, 0],
      [x, -d],
      [-x, -d]
    ],
    slope = [lx / h, -lz / h, -lx / h, lz / h]
  for (let i = 0; i < 4; i++) {
    const p = C[i],
      q = C[(i + 1) & 3]
    if (sides[i]) wall(g, at(p, 0), at(q, 0), at(q, 1), at(p, 1), look, dye, slope[i], s + i)
  }
  g.quad(at(C[0], 1), at(C[1], 1), at(C[2], 1), at(C[3], 1), 'wall', { shard: 999, tone: 0.2 })
  g.ink({ kind }, () => {
    for (let i = 0; i < 4; i++) {
      const p = C[i],
        q = C[(i + 1) & 3]
      if (sides[i] || sides[(i + 3) & 3]) g.line(at(p, 0), at(p, 1), { ...BIG, w: i < 2 ? pen : pen * 0.7 })
      g.line(at(p, 1), at(q, 1), { ...BIG, w: i === 0 ? pen : pen * 0.7 })
      if (sides[i]) for (let k = 1; k <= belts; k++) g.line(at(p, k / (belts + 1)), at(q, k / (belts + 1)), MID)
    }
  })
  if (edge) {
    const n = Math.round((h - from) / 5),
      k = 1 + 0.2 / Math.max(w, d)
    for (const i of [0, 1]) {
      const p = [C[i][0] * k, 0.12]
      for (let q = 0; q < n; q++) {
        const t0 = (from + ((h - from) * (q + 0.08)) / n) / h,
          t1 = (from + ((h - from) * (q + 0.92)) / n) / h
        g.line(at(p, t0), at(p, t1), { color: edge, w: 2.2, rank: 0, over: 0, wob: 0.3 })
      }
    }
    for (const t of [0.985, 0.955]) g.line(at([-x * k, 0.12], t), at([x * k, 0.12], t), { color: edge, w: 2.2, rank: 0, over: 0, wob: 0.3 })
    for (const i of [0, 1])
      g.line(at([C[i][0] * k, 0], 0.985), at([C[i][0] * k, -d], 0.985), { color: edge, w: 2, rank: 0, over: 0, wob: 0.3 })
  }
  return (t = 1) => [lx * t, y + h * t, lz * t]
}
/** An invisible wall round what has just been drawn here: w wide, d deep, its front at z = 0. */
export function firm(world, w, d, y1 = 60, y0 = -5) {
  const g = world.s,
    a = g.xf([0, 0, -d / 2]),
    b = g.xf([0, 0, -d / 2 + 1])
  world.wall({ x: a[0], z: a[2], w, d, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), y0, y1 })
  world.take(a[0], a[2], Math.hypot(w, d) * 0.42)
}
/** What stands about on a roof w by d, its middle at the origin. */
export function roof(g, w, d, n = 3) {
  const r = g.r
  g.path(
    box(-w / 2 + 0.2, w / 2 - 0.2, 0, 0).map(([x], i) => [x, 0.9, i < 2 ? d / 2 - 0.2 : -d / 2 + 0.2]),
    { ...MID, closed: true }
  )
  for (let i = 0; i < n; i++) {
    const x = r.range(-w * 0.32, w * 0.32),
      z = r.range(-d * 0.3, d * 0.3),
      k = r()
    g.at(x, 0, z, r.range(-0.3, 0.3), () => {
      if (k < 0.3) tank(g, r.range(1.5, 2.4), r.range(2.4, 3.6), r.range(1.8, 3.4))
      else if (k < 0.55) {
        g.box(0, 0, 0, r.range(2, 3.6), r.range(1.4, 2.4), 2, 'wall', { ...F, pen: MID })
        g.circle([0, 0.9, 1.04], 0.6, { axis: 'z', seg: 9, ...THIN })
      } else if (k < 0.8) {
        const h = r.range(5, 11)
        g.line([0, 0, 0], [0, h, 0], { ...OUT, over: 0 })
        for (let j = 0; j < 4; j++) g.line([-0.9 + j * 0.12, h * (0.6 + j * 0.1), 0], [0.9 - j * 0.12, h * (0.6 + j * 0.1), 0], THIN)
        g.line([0, h * 0.7, 0], [1.8, 0, 1], FINE)
        g.line([0, h * 0.7, 0], [-1.6, 0, 1.2], FINE)
        g.material('lamp', () => g.box(0, h, 0, 0.3, 0.3, 0.3, 'red', { ...F, lines: false }))
      } else g.box(0, 0, 0, 2.6, 2.7, 3, 'wall', { ...F, pen: OUT })
    })
  }
}
/** A water tank on legs. */
export function tank(g, R, H, legs) {
  g.lathe(
    [
      [R, legs],
      [R * 1.04, legs + H],
      [0.05, legs + H + R * 0.7]
    ],
    'wood',
    { seg: 10, rings: [0, 1], sides: 0, pen: MID }
  )
  for (let i = 1; i < 3; i++) g.circle([0, legs + (H * i) / 3, 0], R * 1.03, { seg: 10, ...THIN })
  for (let i = 0; i < 4; i++) {
    const a = polar(R * 0.8, (i / 4) * TAU + 0.6),
      b = polar(R * 0.8, ((i + 1) / 4) * TAU + 0.6)
    g.line([a[0], 0, a[2]], [a[0], legs, a[2]], MID)
    g.line([a[0], 0, a[2]], [b[0], legs, b[2]], FINE)
  }
}

// ---- neon
// The kit's S closes up when it is a hand high and made of glass; this one stays open.
const S = [
  [3.5, 5.1],
  [2.7, 5.9],
  [1.2, 5.9],
  [0.3, 4.9],
  [0.7, 3.8],
  [2, 3.1],
  [3.3, 2.3],
  [3.6, 1.1],
  [2.6, 0.1],
  [1, 0.1],
  [0, 1]
]
/** Lettering in glass tubes. act: what they do (see src/ink/gel.js). */
export function neon(g, str, x, y, z, size, color, { act = STEADY, align = 'c', track = 0.9, slant = 0, ...o } = {}) {
  const pen = { color, kind: act, w: 1.35 + Math.min(size, 6) * 0.24, rank: 0, wob: 0.3, over: 0, ...o }
  let W = 0
  const L = [...str].map((ch) => {
    const l = layout(ch, { slant }),
      q = { x: W, s: ch === 'S' ? [S.map(([a, b]) => [a / 6 + (b / 6) * slant, b / 6])] : l.strokes }
    W += (ch === ' ' ? 0.5 : l.width) + (track + 0.2) / 6
    return q
  })
  W -= (track + 0.2) / 6
  const x0 = x - (align === 'c' ? W / 2 : align === 'r' ? W : 0) * size
  for (const l of L)
    for (const s of l.s)
      g.path(
        s.map(([a, b]) => [x0 + (l.x + a) * size, y + b * size, z]),
        pen
      )
  return W * size
}
/** Letters one under the other, from top down. */
export function column(g, str, x, top, z, size, color, o = {}) {
  let y = top
  for (const ch of str) {
    y -= size * 1.24
    if (ch !== ' ') neon(g, ch, x, y, z, size, color, o)
  }
  return top - y
}
/** A bent tube through points in the plane facing +z. */
export const tube = (g, pts, color, o = {}) =>
  g.path(
    pts.map((p) => (p.length > 2 ? p : [p[0], p[1], 0])),
    { color, kind: STEADY, w: 1.9, rank: 0, wob: 0.3, over: 0, ...o }
  )
/** A sign that sticks out from a wall into the street, letters one under the other. face: 1 or -1, which of its two sides the traffic sees (thin panels let the other one shine through, so only one is lettered). Returns its height. */
export function blade(
  g,
  str,
  y,
  size,
  color,
  { panel = 'dark', rim = color, deep = Math.max(0.5, size * 0.55), face = 1, out = 0.6, act = STEADY } = {}
) {
  const H = str.length * size * 1.24 + size * 0.7,
    W = size * 1.7
  g.box(0, y, W / 2 + out, deep, H, W, panel, { ...F, lines: false, tone: 0.3 })
  g.at(face * (deep / 2 + 0.04), 0, W / 2 + out, (face * Math.PI) / 2, () => {
    const a = W / 2 - 0.12
    tube(g, box(-a, a, y + 0.12, y + H - 0.12), rim, { closed: true })
    column(g, str, 0, y + H - size * 0.28, 0.03, size, color, { act })
  })
  for (const k of [0.12, 0.88]) g.line([0, y + H * k, 0], [0, y + H * k, out], { ...OUT, w: 2 })
  return H
}
/** A screen w by h with a frame. what: see film() in src/ink/gel.js */
export function screen(g, x, y, z, w, h, what, color) {
  g.material(SCREEN, () => g.quad(...box(x - w / 2, x + w / 2, y, y + h, z), color, { shard: 999, tone: (what - 4) / 4 - g.toneAdd }))
  g.path(box(x - w / 2, x + w / 2, y, y + h, z + 0.05), { ...BIG, closed: true })
}

// ---- things in the street
export function wire(g, a, b, sag = 1.5, o = {}, n = 7) {
  const P = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)])
  }
  g.path(P, { w: 1, rank: 1, over: 0, wob: 0.4, ...o })
  return (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]
}
/** Striped awning w wide, its back edge at height y on the wall, `out` metres deep. */
export function awning(g, w, y, out, a, b, n = Math.max(4, Math.round(w / 0.9))) {
  g.material('cloth', () => {
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (w * i) / n,
        x1 = -w / 2 + (w * (i + 1)) / n,
        c = i % 2 ? a : b
      g.quad([x0, y - 0.7, out], [x1, y - 0.7, out], [x1, y, 0], [x0, y, 0], c, { shard: 9, both: true })
      g.quad([x0, y - 1.05, out], [x1, y - 1.05, out], [x1, y - 0.7, out], [x0, y - 0.7, out], c, { shard: 9, both: true, tone: 0.2 })
    }
  })
  g.line([-w / 2, y, 0], [w / 2, y, 0], MID)
  g.line([-w / 2, y - 0.7, out], [w / 2, y - 0.7, out], OUT)
  const P = []
  for (let i = 0; i <= n * 2; i++) P.push([-w / 2 + (w * i) / (n * 2), y - 1.05 - (i % 2 ? 0.14 : 0), out + 0.01])
  g.path(P, { ...MID, over: 0 })
  for (const s of [-1, 1]) g.line([(s * w) / 2, y, 0], [(s * w) / 2, y - 0.7, out], MID)
}
/** Street lamp with a bent neck, leaning out to +z. */
export function lamp(g, h = 7.5, color = 'warm') {
  g.object({ kind: 'metal', hp: 9, name: 'street lamp', drag: 0.05, solid: { w: 0.4, d: 0.4, h: 3 } }, () => {
    g.path(
      [
        [0, 0, 0],
        [0, h * 0.8, 0],
        [0, h * 0.95, 0.5],
        [0, h, 1.5],
        [0, h * 0.97, 2.3]
      ],
      { ...OUT, w: 2.6, over: 0 }
    )
    g.lathe(
      [
        [0.24, 0],
        [0.2, 0.5],
        [0.1, 0.9]
      ],
      'steel',
      { seg: 6, rings: [0, 1], pen: MID }
    )
    g.at({ x: 0, y: h * 0.97, z: 2.5 }, () => {
      g.material('lamp', () =>
        g.lathe(
          [
            [0.02, -0.5],
            [0.34, -0.34],
            [0.4, -0.05]
          ],
          color,
          { seg: 7, lines: false }
        )
      )
      g.lathe(
        [
          [0.55, -0.1],
          [0.2, 0.22],
          [0.02, 0.26]
        ],
        'steel',
        { seg: 7, rings: [0], pen: MID }
      )
    })
  })
}
/** Machine that sells something cold. */
export function vending(g, [name, color, bottle], { toss = true } = {}) {
  g.object({ kind: 'metal', hp: 5, toss, name: 'vending machine', drag: 0.04, score: 40 }, () => {
    g.box(0, 0, 0, 1.15, 2, 0.75, 'slate', { ...F, pen: OUT })
    g.material('sign', () => g.quad(...box(-0.5, 0.5, 0.8, 1.78, 0.39), color, F))
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 5; i++) {
        const x = -0.4 + i * 0.2
        g.quad(...box(x - 0.055, x + 0.055, 0.88 + j * 0.45, 1.16 + j * 0.45, 0.4), bottle, F)
        g.line([x, 0.88 + j * 0.45, 0.41], [x, 1.16 + j * 0.45, 0.41], FINE)
      }
    g.path(box(-0.5, 0.5, 0.8, 1.78, 0.41), { ...MID, closed: true })
    g.path(box(-0.42, 0.2, 0.18, 0.5, 0.39), { ...THIN, closed: true })
    g.text(name, 0, 1.83, 0.4, 0.14, { w: 1.1, rank: 2 })
  })
}
/** Paper lantern, hanging: its top at the origin. */
export function lantern(g, r, h, color, { own = true, str = '' } = {}) {
  const small = r < 0.6,
    seg = small ? 7 : 10
  const draw = () => {
    g.material(own ? PAPER : 'lamp', () =>
      g.lathe(
        small
          ? [
              [r * 0.5, -h],
              [r, -h * 0.5],
              [r * 0.5, 0]
            ]
          : [
              [r * 0.45, -h],
              [r * 0.86, -h * 0.86],
              [r, -h * 0.5],
              [r * 0.86, -h * 0.14],
              [r * 0.45, 0]
            ],
        color,
        { seg, lines: false }
      )
    )
    for (const [k, q] of small
      ? [
          [0, 0.5],
          [0.27, 0.8],
          [0.5, 1],
          [0.73, 0.8],
          [1, 0.5]
        ]
      : [
          [0, 0.45],
          [0.3, 0.95],
          [0.5, 1],
          [0.7, 0.95],
          [1, 0.45]
        ])
      g.circle([0, -h * k, 0], r * q * 1.01, { seg, ...(k === 0 || k === 1 ? MID : k === 0.5 ? THIN : FINE), over: 0 })
    if (str) g.text(str, 0, -h * 0.68, r * 1.02, h * 0.36, { w: 1.6, rank: 1 })
  }
  own ? g.bone(OWN, draw) : draw()
}
export function crate(g, s = 0.9) {
  g.object({ kind: 'wood', hp: 2, toss: true, name: 'crate' }, () => {
    g.box(0, 0, 0, s, s * 0.7, s * 0.8, 'wood', { ...F, pen: MID })
    g.line([-s / 2, s * 0.35, s * 0.41], [s / 2, s * 0.35, s * 0.41], THIN)
  })
}
export function bin(g, color = 'slate') {
  g.object({ kind: 'metal', hp: 2, toss: true, name: 'dustbin' }, () => {
    g.lathe(
      [
        [0.3, 0],
        [0.36, 0.85],
        [0.4, 0.88],
        [0.1, 1.02]
      ],
      color,
      { seg: 8, rings: [1, 2], sides: 5, pen: { ...THIN, w: 1.1 } }
    )
  })
}
export function cone(g) {
  g.object({ kind: 'cloth', hp: 1, toss: true, name: 'cone' }, () => {
    g.box(0, 0, 0, 0.5, 0.05, 0.5, 'orange', { ...F, pen: THIN })
    g.lathe(
      [
        [0.2, 0.05],
        [0.03, 0.72]
      ],
      'orange',
      { seg: 7, rings: [0], sides: 0, pen: THIN }
    )
    for (const [y, r] of [
      [0.28, 0.145],
      [0.45, 0.1]
    ])
      g.circle([0, y, 0], r, { seg: 7, ...MID, color: 5, over: 0 })
  })
}
/** Chevrons on a board: this way. dir: 1 to the right as you face it. */
export function chevron(g, dir, color, n = 3) {
  g.object({ kind: 'metal', hp: 6, name: 'arrow board', drag: 0.03, solid: { w: n * 1.1, d: 0.3, h: 2.2 } }, () => {
    const W = n * 0.95
    for (const x of [-W * 0.4, W * 0.4]) g.line([x, 0, -0.05], [x, 0.9, -0.05], OUT)
    g.box(0, 0.8, -0.05, W + 0.4, 1.35, 0.1, 'dark', { ...F, pen: OUT })
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + (i + 0.5) * (W / n)
      tube(
        g,
        [
          [x - dir * 0.28, 1.0, 0.03],
          [x + dir * 0.28, 1.47, 0.03],
          [x - dir * 0.28, 1.95, 0.03]
        ],
        color,
        { w: 2.6, kind: GLINT }
      )
    }
  })
}
/** A post by the side of a bend with a reflector on it: the first thing headlights find. */
export function marker(g, color) {
  g.object({ kind: 'cloth', hp: 1, toss: true, name: 'marker post', score: 10 }, () => {
    g.box(0, 0, 0, 0.16, 1.05, 0.12, 'white', { ...F, pen: { ...MID, over: 0 } })
    tube(
      g,
      [
        [-0.06, 0.62, 0.08],
        [0.06, 0.9, 0.08]
      ],
      color,
      { kind: GLINT, w: 3 }
    )
    tube(
      g,
      [
        [0, 0.58, 0.08],
        [0, 0.94, 0.08]
      ],
      color,
      { kind: GLINT, w: 3.4 }
    )
  })
}
