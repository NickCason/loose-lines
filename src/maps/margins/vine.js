// The vine that all of this grows on: stems that roll themselves up, ivy with three lobes, acanthus, and balls of gold with whiskers.
import { TAU } from '../../core/math.js'
import { GOLD, LIFE } from '../../ink/gold.js'
import { alive, ball, card, lines, path, pipe, puff, ring, through, turned } from './shapes.js'

/** Leaves one unit long that grow out of 0,0 toward +x. */
export const IVY = path(
    'M0 0 C.03 .10 .02 .20 -.07 .31 C.06 .34 .15 .42 .25 .60 C.29 .44 .36 .33 .47 .24 C.62 .27 .82 .15 1 0 C.82 -.15 .62 -.27 .47 -.24 C.36 -.33 .29 -.44 .25 -.60 C.15 -.42 .06 -.34 -.07 -.31 C.02 -.20 .03 -.10 0 0Z',
    2
  ),
  DROP = path('M0 0 C.18 .22 .50 .34 .72 .20 C.86 .12 .92 .04 1 0 C.92 -.04 .86 -.12 .72 -.20 C.50 -.34 .18 -.22 0 0Z', 3),
  ACANTHUS = path(
    'M0 .06 C.04 .24 .16 .36 .32 .36 C.32 .50 .46 .60 .60 .52 C.68 .64 .88 .60 .92 .44 C1.06 .38 1.10 .16 .98 .04 C.90 -.06 .76 -.04 .72 .06 C.80 .06 .84 .14 .80 .20 C.68 .08 .56 .02 .44 -.04 C.30 -.12 .12 -.12 0 -.06Z',
    2
  )
const VEIN = {
  ivy: [path('M.04 0 L.84 0', 1), path('M.14 0 C.18 .14 .20 .28 .24 .44', 2), path('M.14 0 C.18 -.14 .20 -.28 .24 -.44', 2)],
  drop: [path('M.05 0 L.85 0', 1)],
  acanthus: [
    path('M.03 0 C.24 .14 .54 .14 .86 .30', 3),
    path('M.22 .09 L.26 .28', 1),
    path('M.42 .14 L.52 .42', 1),
    path('M.64 .18 L.78 .48', 1)
  ]
}
const SHAPE = { ivy: IVY, drop: DROP, acanthus: ACANTHUS }
/** One leaf in the XY plane at x y, pointing along angle a. color 'gold' lays it in leaf. grow: false and it was there before the painter came. flip: curls the other way. */
export function leafAt(g, x, y, a, size, color, { kind = 'ivy', grow = true, z = 0, roll = 0, flip = false, on = 0 } = {}) {
  const F = (P) => turned(flip ? P.map(([p, q]) => [p, -q]) : P, 0, 0, 0, size),
    draw = () =>
      g.object({ kind: 'foliage', solid: false, detail: size > 1.5 ? 1 : 2, hp: 1e9, on }, () => {
        puff(g, F(SHAPE[kind]), color === 'gold' ? 'white' : color, {
          t: size * 0.11,
          thin: true,
          pen: { w: 1.6, rank: size > 1.5 ? 1 : 2 }
        })
        lines(g, VEIN[kind].map(F), size * 0.115, { w: 1, rank: 2 })
      }),
    go = () => (color === 'gold' ? g.material(GOLD, draw) : draw())
  g.at({ x, y, z, roll: a }, () => g.at({ pitch: roll }, () => (grow ? alive(g, LIFE.sprout, go) : go())))
}
/** A ball of gold with three whiskers: the small change of every border. loose: only the ball, for an object of your own. */
export function bezant(g, x, y, r, { z = 0, a = 0, whiskers = true, grow = true, loose = false, ...o } = {}) {
  if (loose) return g.material(GOLD, () => ball(g, x, y, z, r, r, r, 'white', { seg: 9 }))
  g.at({ x, y: y - r, z }, () =>
    (grow ? (f) => alive(g, LIFE.grow, f) : (f) => f())(() =>
      g.object({ kind: 'bell', solid: false, hp: 1e9, ...o }, () =>
        g.material(GOLD, () => {
          ball(g, 0, r, 0, r, r, r * 0.85, 'white', { seg: r > 0.6 ? 12 : 8 })
          if (whiskers)
            for (const q of [-0.45, 0, 0.45])
              g.path(
                [1.02, 1.5, 2.1].map((k) => [
                  Math.cos(a + q * (1 + (k - 1) * 0.3)) * r * k,
                  r + Math.sin(a + q * (1 + (k - 1) * 0.3)) * r * k,
                  0
                ]),
                { w: 1, rank: 2, over: 0 }
              )
        })
      )
    )
  )
}
/** A flower seen from in front: two rounds of petals, a middle of gold. */
export function flower(g, x, y, r, color, { n = 5, z = 0, grow = true, inner = 'white', on = 0 } = {}) {
  const petal = DROP.map(([p, q]) => [p, q * 1.55])
  g.at({ x, y, z }, () =>
    (grow ? (f) => alive(g, LIFE.grow, f) : (f) => f())(() =>
      g.object({ kind: 'foliage', solid: false, hp: 1e9, on }, () => {
        for (let i = 0; i < n; i++)
          puff(g, turned(petal, (i / n) * TAU + 0.3, 0, 0, r), color, { t: r * 0.12, thin: true, pen: { w: 1.6, rank: 1 } })
        for (let i = 0; i < n; i++)
          puff(g, turned(petal, ((i + 0.5) / n) * TAU + 0.3, 0, 0, r * 0.55), inner, {
            z: r * 0.1,
            t: r * 0.08,
            thin: true,
            back: false,
            pen: { w: 1.2, rank: 2 }
          })
        g.material(GOLD, () => ball(g, 0, 0, r * 0.08, r * 0.23, r * 0.23, r * 0.2, 'white', { seg: 8 }))
      })
    )
  )
}
/**
 * A stem that grows up out of the ground and rolls itself up. In the XY plane, facing +Z. h: height, R: radius of the scroll, dir: +1 rolls to the right, leaf: list of colours, kind: of leaf, heart: 'flower' | 'ball' | fn(g, r) drawn where the scroll ends.
 */
export function scroll(
  g,
  {
    h = 9,
    R = 3,
    dir = 1,
    turns = 1.5,
    stem = 'green',
    leaf = ['blue', 'red', 'gold'],
    kind = 'acanthus',
    heart = 'flower',
    heartCol = 'red',
    size = R * 0.6,
    thick = R * 0.1,
    n = 7,
    solid = true,
    name = 'CAPREOLUS',
    hp = 4,
    side = true
  } = {}
) {
  const cx = R,
    cy = h - R,
    P = [],
    W = [],
    m = 24,
    lean = (t) => -dir * Math.sin(t * Math.PI) * h * 0.07,
    at = (t) => {
      const f = t * turns * TAU,
        r = R * (1 - 0.78 * t ** 0.85),
        a = Math.PI - f
      return [dir * (cx + Math.cos(a) * r), cy + Math.sin(a) * r, dir > 0 ? a : Math.PI - a, r]
    }
  for (let i = 0; i < 5; i++) {
    const t = i / 5
    P.push([lean(t), t * cy, 0])
    W.push(thick * (1.5 - 0.5 * t ** 0.5))
  }
  for (let i = 0; i <= m; i++) {
    const [x, y] = at(i / m)
    P.push([x, y, 0])
    W.push(thick * (1 - 0.6 * (i / m)))
  }
  const id = g.object({ kind: 'foliage', hp, drag: 0.05, name, solid: solid ? { w: 1, d: 1, h: 3 } : false, detail: 0 }, () => {
    pipe(g, P, W, stem, { seg: 7, parts: 5 })
    g.path(P, { w: 1.6, rank: 0, over: 0 })
    // the stem leaves the bar out of a cup of small leaves
    for (const q of [-1, 0, 1])
      puff(g, turned(DROP, Math.PI / 2 + q * 0.62, q * thick * 0.7, 0, R * 0.42), leaf[0] === 'gold' ? 'red' : leaf[0], {
        t: 0.12,
        thin: true,
        z: q ? 0 : thick,
        pen: { w: 1.5, rank: 1 }
      })
    for (const y of [0.45, 0.52]) g.circle([lean(y), y * cy, 0], thick * 1.35, { w: 1.4, rank: 2, seg: 7 })
  })
  const put = (x, y, a, k, i) =>
    leafAt(g, x, y, a, size * k, leaf[i % leaf.length], {
      on: id,
      kind: i % 4 === 3 ? 'ivy' : kind,
      grow: i % 3 !== 1,
      z: (i % 2 ? 1 : -1) * thick * 0.7,
      roll: (g.r() - 0.5) * 0.8,
      flip: dir > 0
    })
  for (let i = 0; i < n; i++) {
    const t = 0.03 + (i / n) * 0.72,
      [x, y, a] = at(t)
    put(x, y, a - dir * 0.75 + (g.r() - 0.5) * 0.4, 1.05 - 0.55 * t, i)
  }
  // a side shoot or two, and gold at the end of a hair
  if (side)
    for (let i = 0; i < 2; i++) {
      const t = 0.42 + i * 0.3,
        q = i % 2 ? dir : -dir,
        x = lean(t),
        y = t * cy
      put(x, y, q > 0 ? 0.75 : Math.PI - 0.75, 0.95, i + 2)
      bezant(g, x - q * R * 0.55, y + R * 0.3, R * 0.13, { a: q > 0 ? Math.PI - 0.6 : 0.6, on: id })
      g.line([x, y, 0], [x - q * R * 0.45, y + R * 0.26, 0], { w: 1.2, rank: 2, over: 0 })
    }
  const [ex, ey, ea, er] = at(1),
    mid = [ex - Math.cos(ea) * er, ey - Math.sin(ea) * er]
  if (typeof heart === 'function') g.at(mid[0], mid[1], 0, 0, () => heart(g, R * 0.55))
  else if (heart === 'flower') flower(g, mid[0], mid[1], R * 0.5, heartCol, { grow: false, on: id })
  else if (heart === 'ball') bezant(g, mid[0], mid[1], R * 0.27, { whiskers: false, grow: false, on: id })
  return id
}
/** A gateway over the road: two stems that lean to each other from either side, W metres apart, and meet h metres up. Drawn across the road, facing +Z. hang: fn(g) drawn from the middle, at the top. */
export function bower(g, W, h, { stem = 'green', leaf = ['red', 'gold', 'blue'], kind = 'acanthus', hang = null, thick = 0.42 } = {}) {
  for (const q of [-1, 1]) {
    const P = through(
      [
        [q * (W / 2 + 0.4), -0.3, 0],
        [q * (W / 2 + 1.3), h * 0.34, 0],
        [q * (W / 2 - 0.4), h * 0.72, 0],
        [q * W * 0.24, h * 0.97, 0],
        [q * -0.6, h * 1.04 + (q > 0 ? 0.5 : -0.3), 0],
        [q * -W * 0.14, h * 1.18, 0],
        [q * -W * 0.17, h * 1.32, 0],
        [q * -W * 0.1, h * 1.38, 0],
        [q * -W * 0.065, h * 1.29, 0],
        [q * -W * 0.09, h * 1.235, 0]
      ],
      3
    )
    const id = g.object(
      { kind: 'foliage', hp: 9, drag: 0.1, name: 'PERGULA', solid: { w: 1.4, d: 1.4, x: q * (W / 2 + 0.8), h: 4 }, detail: 0 },
      () => {
        pipe(
          g,
          P,
          P.map((_, i) => thick * (1.25 - 0.85 * (i / P.length))),
          stem,
          { seg: 8, parts: 5 }
        )
        g.path(P, { w: 1.8, rank: 0, over: 0 })
        for (const k of [-1, 0, 1])
          puff(g, turned(DROP, Math.PI / 2 + k * 0.6, q * (W / 2 + 0.4) + k * 0.4, 0, 2.2), leaf[1] === 'gold' ? leaf[0] : leaf[1], {
            t: 0.16,
            thin: true,
            z: k ? 0 : 0.4,
            pen: { w: 1.6, rank: 1 }
          })
      }
    )
    for (let i = 3; i < P.length - 4; i += 2) {
      const [x, y] = P[i],
        [a, b] = P[i + 1],
        t = Math.atan2(b - y, a - x),
        s = i % 4 === 3 ? 1 : -1
      leafAt(g, x, y, t + s * 0.8, h * 0.17 * (1.1 - i / P.length / 2), leaf[i % leaf.length], {
        kind,
        flip: s < 0,
        grow: i % 3 > 0,
        z: s * thick * 0.8,
        roll: (g.r() - 0.5) * 0.6,
        on: id
      })
    }
    // gold on a thread, swinging
    for (const [x, y, l, r] of [
      [0.345, 0.86, 0.26, 0.5],
      [0.235, 0.94, 0.17, 0.36]
    ])
      g.at(q * W * x, h * y, 0, 0, () =>
        alive(g, LIFE.swing, () =>
          g.object({ kind: 'bell', solid: false, hp: 1e9, on: id }, () => {
            g.line([0, 0, 0], [0, -h * l, 0], { w: 1.3, rank: 1, over: 0 })
            g.material(GOLD, () => ball(g, 0, -h * l, 0, r, r, r * 0.9, 'white', { seg: 9 }))
          })
        )
      )
  }
  if (hang) g.at(0, h * 0.98, 0, 0, () => hang(g))
}
const BLADE = path('M0 0 C.14 .20 .46 .32 .74 .16 L1 0 L.74 -.16 C.46 -.32 .14 -.20 0 0Z', 2),
  // five round petals
  ROSETTE = Array.from({ length: 15 }, (_, i) => {
    const a = (i / 15) * TAU,
      r = i % 3 ? 0.31 : 0.17
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
/** Small plants for the foot of the page: a fan of leaves and something in flower. */
export function tuft(g, k = 1, { leaf = 'green', bloom = 'red', kind = 'drop', n = 4, name = 'HERBA' } = {}) {
  g.object({ kind: 'foliage', hp: 1.5, drag: 0.008, name, detail: 1, solid: { w: 0.8 * k, d: 0.8 * k } }, () => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2.1
      card(g, turned(kind === 'ivy' ? IVY : BLADE, a, 0, 0, k * (0.95 + 0.25 * (i % 2))), leaf, {
        z: (i % 2 ? 0.1 : -0.1) * k,
        tone: i % 2 ? 0.06 : -0.06,
        pen: { w: 1.4, rank: 1 }
      })
      g.line([0, 0, (i % 2 ? 0.12 : -0.08) * k], [Math.cos(a) * k * 0.7, Math.sin(a) * k * 0.7, (i % 2 ? 0.12 : -0.08) * k], {
        w: 1,
        rank: 2,
        over: 0
      })
    }
    for (let i = 0; i < 2; i++) {
      const x = (i ? 0.34 : -0.22) * k,
        y = (i ? 1.05 : 1.4) * k
      g.path(
        [
          [0, 0, 0],
          [x * 0.4, y * 0.6, 0],
          [x, y, 0]
        ],
        { w: 1.4, rank: 1, over: 0 }
      )
      if (bloom === 'gold') g.material(GOLD, () => ball(g, x, y, 0, 0.17 * k, 0.17 * k, 0.14 * k, 'white', { seg: 6 }))
      else {
        card(
          g,
          ROSETTE.map(([a, b]) => [x + a * k, y + b * k]),
          bloom,
          { z: 0.06 * k, pen: { w: 1.2, rank: 1 } }
        )
        card(g, ring(x, y, 0.09 * k, 0.09 * k, 6), 'white', { z: 0.08 * k })
      }
    }
  })
}
/** A tree as it grows in books: a trunk, and a crown of leaves laid like tiles. k: height in metres. */
export function tree(g, k, { crown = 'green', fruit = 'gold', trunk = 'fur', shape = 1 } = {}) {
  const id = g.object({ kind: 'wood', hp: 8, drag: 0.1, name: 'ARBOR', detail: 0, solid: { w: 1.1, d: 1.1, h: 3 } }, () => {
    pipe(
      g,
      [
        [0, -0.2, 0],
        [0.12 * k * 0.2, k * 0.22, 0],
        [0, k * 0.46, 0]
      ],
      [k * 0.05, k * 0.036, k * 0.03],
      trunk,
      { seg: 7 }
    )
    for (const q of [-1, 1])
      pipe(
        g,
        [
          [0, k * 0.34, 0],
          [q * k * 0.12, k * 0.44, 0.1],
          [q * k * 0.17, k * 0.55, 0.1]
        ],
        [k * 0.022, k * 0.016, k * 0.01],
        trunk,
        { seg: 5 }
      )
    for (const q of [-1, 0, 1])
      g.path(
        [
          [q * k * 0.03, 0, k * 0.045],
          [q * k * 0.02, k * 0.2, k * 0.038]
        ],
        { w: 1.4, rank: 2, over: 0 }
      )
  })
  g.object({ kind: 'foliage', solid: false, hp: 1e9, on: id, detail: 0, name: 'ARBOR' }, () => {
    const R = k * 0.27,
      cy = k * 0.72
    ball(g, 0, cy, 0, R, R * 1.18 * shape, R * 0.8, crown, { seg: 12 })
    for (let j = 0; j < 6; j++) {
      const b = 0.42 + j * 0.4,
        n = Math.max(3, Math.round(Math.sin(b) * 8))
      for (const z of [1, -1])
        for (let i = 0; i < n; i++) {
          const a = ((i + (j % 2) * 0.5) / n - 0.5) * 2.7,
            e = 0.2 / Math.max(0.35, Math.sin(b)),
            P = (d, c) => [
              Math.sin(a + d) * Math.sin(b + c) * R * 1.03,
              cy + Math.cos(b + c) * R * 1.18 * shape * 1.03,
              z * Math.cos(a + d) * Math.sin(b + c) * R * 0.83
            ]
          g.path([P(-e, -0.1), P(-e * 0.6, 0.16), P(0, 0.26), P(e * 0.6, 0.16), P(e, -0.1)], { w: 1.4, rank: j % 2 ? 2 : 1, over: 0 })
        }
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i + 0.5) / 9) * 0.86,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r,
        z = Math.sqrt(Math.max(0, 1 - x * x - y * y)) * R * 0.86
      for (const q of [1, -1]) {
        if (q < 0 && i % 2) continue
        fruit === 'gold'
          ? g.material(GOLD, () => ball(g, x * R, cy + y * R * 1.18 * shape, q * z, k * 0.032, k * 0.032, k * 0.032, 'white', { seg: 6 }))
          : ball(g, x * R, cy + y * R * 1.18 * shape, q * z, k * 0.032, k * 0.034, k * 0.032, fruit, { seg: 6 })
      }
    }
  })
  return id
}
