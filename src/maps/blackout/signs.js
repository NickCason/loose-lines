// Pictures in neon. Each is drawn in the plane that faces +z, about two units high, its middle at the origin.
import { TAU } from '../../core/math.js'
import { BLINK, BREATHE, FAIL, RUN, VAPOUR, WINK } from '../../ink/gel.js'
import { CYAN, MINT, ORANGE, PINK, VIOLET, WARM, WHITE, YELLOW } from './look.js'
import { tube } from './parts.js'

const arc = (cx, cy, rx, ry, a0, a1, n = 9) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
const steam = (g, x, y, h, color) => {
  for (let i = -1; i < 2; i++)
    tube(
      g,
      Array.from({ length: 7 }, (_, k) => [x + i * 0.34 + Math.sin(k * 1.25 + i) * 0.1, y + (h * k) / 6]),
      color,
      { kind: VAPOUR, w: 1.6 }
    )
}
/** A bowl of noodles, and chopsticks that cannot wait. */
export function noodles(g) {
  tube(g, [[-1, 0], ...arc(0, 0, 1, 0.95, 180, 360, 10)], PINK)
  tube(
    g,
    [
      [-1.15, 0],
      [1.15, 0]
    ],
    PINK
  )
  tube(g, arc(0, -0.05, 0.5, 0.12, 200, 340, 4), PINK)
  tube(
    g,
    [
      [-0.35, -0.95],
      [-0.4, -1.12],
      [0.4, -1.12],
      [0.35, -0.95]
    ],
    PINK
  )
  tube(
    g,
    Array.from({ length: 13 }, (_, i) => [-0.75 + i * 0.125, -0.32 + Math.sin(i * 1.6) * 0.1]),
    WARM
  )
  for (const [k, a] of [
    [BLINK, 0],
    [WINK, 0.42]
  ]) {
    tube(
      g,
      [
        [0.1, 0.15 + a],
        [1.3, 1.0 + a]
      ],
      YELLOW,
      { kind: k }
    )
    tube(
      g,
      [
        [0.22, 0.05 + a],
        [1.42, 0.85 + a]
      ],
      YELLOW,
      { kind: k }
    )
    for (let i = 0; i < 3; i++)
      tube(
        g,
        [
          [0.08 + i * 0.09, 0.1 + a],
          [0.05 + i * 0.1, 0]
        ],
        WARM,
        { kind: k }
      )
  }
  steam(g, -0.4, 0.2, 0.9, CYAN)
}
/** A bed for the moon. */
export function moon(g) {
  tube(g, [...arc(0, 0, 0.9, 0.9, 50, 310, 14)], YELLOW)
  tube(g, [...arc(0.42, 0, 0.72, 0.72, 74, 286, 12)], YELLOW)
  tube(g, arc(-0.28, 0.08, 0.16, 0.1, 200, 340, 4), YELLOW)
  tube(g, arc(-0.2, -0.32, 0.18, 0.14, 230, 330, 4), YELLOW)
  for (const [x, y, s, k] of [
    [0.55, 0.15, 0.22, BLINK],
    [0.85, 0.55, 0.32, WINK],
    [1.25, 1.05, 0.44, BLINK]
  ])
    tube(
      g,
      [
        [x, y + s],
        [x + s, y + s],
        [x, y],
        [x + s, y]
      ],
      CYAN,
      { kind: k }
    )
}
export function prawn(g) {
  tube(g, [...arc(0, 0, 0.85, 0.85, -40, 200, 14), [-0.5, -0.5], [-0.2, -0.35]], ORANGE)
  tube(g, arc(0, 0.05, 0.42, 0.42, -20, 190, 9), ORANGE)
  for (const a of [10, 50, 90, 130, 165])
    tube(g, [arc(0, 0, 0.85, 0.85, a, a, 1)[0], arc(0, 0.05, 0.42, 0.42, a, a, 1)[0]], ORANGE, { w: 1.5 })
  tube(
    g,
    [
      [0.65, -0.55],
      [0.95, -0.9],
      [0.45, -0.95],
      [0.4, -0.6]
    ],
    ORANGE
  )
  for (const s of [0, 0.25]) tube(g, arc(-1.2, -0.4 + s, 0.7, 0.9, 10, 80, 6), PINK, { w: 1.4 })
  tube(g, arc(-0.58, 0.1, 0.07, 0.07, 0, 360, 5), WHITE)
  for (let i = 0; i < 4; i++)
    tube(
      g,
      [
        [-0.2 + i * 0.2, -0.3],
        [-0.3 + i * 0.2, -0.62]
      ],
      ORANGE,
      { w: 1.4, kind: i % 2 ? BLINK : WINK }
    )
}
/** Open, shut, open: an optician. */
export function eye(g) {
  tube(g, [...arc(0, -0.75, 1.35, 1.35, 35, 145, 9)], CYAN)
  tube(g, [...arc(0, 0.75, 1.35, 1.35, 215, 325, 9)], CYAN)
  tube(g, arc(0, 0, 0.42, 0.42, 0, 360, 11), VIOLET, { kind: BLINK })
  tube(g, arc(0, 0, 0.16, 0.16, 0, 360, 7), WHITE, { kind: BLINK })
  tube(g, arc(0, 0.7, 1.35, 1.0, 222, 318, 7), CYAN, { kind: WINK })
  for (const a of [55, 75, 90, 105, 125])
    tube(g, [arc(0, -0.75, 1.42, 1.42, a, a, 1)[0], arc(0, -0.75, 1.72, 1.72, a, a, 1)[0]], CYAN, { w: 1.5 })
}
/** A bulb that will not. */
export function bulb(g) {
  tube(g, [[-0.28, -0.55], ...arc(0, 0.25, 0.75, 0.75, 232, -52, 14), [0.28, -0.55]], YELLOW, { kind: FAIL })
  tube(
    g,
    [
      [-0.2, -0.45],
      [-0.25, 0.2],
      [-0.1, 0.05],
      [0, 0.25],
      [0.1, 0.05],
      [0.25, 0.2],
      [0.2, -0.45]
    ],
    ORANGE,
    { kind: FAIL, w: 1.5 }
  )
  for (let i = 0; i < 3; i++)
    tube(
      g,
      [
        [-0.28, -0.62 - i * 0.13],
        [0.28, -0.56 - i * 0.13]
      ],
      WARM,
      { w: 1.5 }
    )
  for (const a of [20, 55, 90, 125, 160])
    tube(g, [arc(0, 0.25, 0.95, 0.95, a, a, 1)[0], arc(0, 0.25, 1.25, 1.25, a, a, 1)[0]], YELLOW, { kind: BLINK, w: 1.5 })
}
/** A socket looks like somebody who has just heard the news. */
export function socket(g, a = WHITE, b = MINT) {
  tube(
    g,
    arc(0, 0, 1, 1, 45, 405, 4).map(([x, y]) => [x * 1.25, y * 1.25]),
    b
  )
  tube(g, arc(0, 0, 0.72, 0.72, 0, 360, 13), b)
  for (const s of [-1, 1])
    tube(
      g,
      [
        [s * 0.3, 0.05],
        [s * 0.3, 0.32]
      ],
      a,
      { w: 2.6 }
    )
  tube(g, arc(0, -0.3, 0.12, 0.14, 0, 360, 7), a, { w: 2.2 })
}
export function tea(g) {
  tube(
    g,
    [
      [-0.7, 0.1],
      [-0.6, -0.7],
      [0.45, -0.7],
      [0.55, 0.1],
      [-0.7, 0.1]
    ],
    MINT
  )
  tube(g, arc(0.62, -0.25, 0.32, 0.28, 100, -110, 7), MINT)
  tube(
    g,
    [
      [-0.95, -0.85],
      [0.85, -0.85]
    ],
    MINT
  )
  steam(g, -0.1, 0.25, 0.85, WHITE)
}
export function note(g) {
  tube(g, arc(-0.45, -0.65, 0.3, 0.22, 0, 360, 9), VIOLET)
  tube(g, arc(0.55, -0.45, 0.3, 0.22, 0, 360, 9), VIOLET)
  tube(
    g,
    [
      [-0.16, -0.6],
      [-0.16, 0.7],
      [0.84, 0.95],
      [0.84, -0.4]
    ],
    VIOLET
  )
  tube(
    g,
    [
      [-0.16, 0.45],
      [0.84, 0.7]
    ],
    VIOLET
  )
  for (const [s, k] of [
    [1.35, BLINK],
    [1.7, WINK]
  ])
    for (const q of [-1, 1]) tube(g, arc(0.2, 0.1, s, s, q > 0 ? -25 : 155, q > 0 ? 25 : 205, 4), PINK, { kind: k, w: 1.5 })
}
/** A fish that jumps: three tubes, one after the other. */
export function leap(g) {
  const fish = (x, y, a, kind) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      T = (P) => P.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c])
    tube(
      g,
      T([...arc(0, -0.35, 0.62, 0.62, 40, 140, 6), [-0.75, -0.22], [-0.75, 0.3], ...arc(0, 0.35, 0.62, 0.62, 220, 320, 6), [0.62, 0]]),
      CYAN,
      { kind }
    )
  }
  fish(-0.95, -0.35, 0.9, BLINK)
  fish(0.05, 0.45, 0, WINK)
  fish(1.0, -0.35, -0.9, BLINK)
  tube(
    g,
    Array.from({ length: 15 }, (_, i) => [-1.6 + i * 0.23, -0.95 + (i % 2) * 0.14]),
    VIOLET
  )
}
/** This way. An arrow that runs, dir 1 to the right. */
export function arrow(g, dir = 1, color = YELLOW, len = 1.6) {
  tube(
    g,
    [
      [-len * dir, 0.28],
      [0.2 * dir, 0.28],
      [0.2 * dir, 0.72],
      [1.1 * dir, 0],
      [0.2 * dir, -0.72],
      [0.2 * dir, -0.28],
      [-len * dir, -0.28],
      [-len * dir, 0.28]
    ],
    color
  )
  for (let i = 0; i < 5; i++) tube(g, arc(-len * dir * (1 - i * 0.26), 0, 0.07, 0.07, 0, 360, 4), WHITE, { kind: RUN })
}
/** An umbrella, in this weather. */
export function umbrella(g) {
  tube(g, [...arc(0, 0, 1, 0.95, 0, 180, 11)], PINK)
  for (let i = 0; i < 4; i++) tube(g, arc(-0.75 + i * 0.5, 0, 0.25, 0.16, 0, 180, 4), PINK)
  tube(g, [[0, 0.95], [0, -0.85], ...arc(0.18, -0.85, 0.18, 0.18, 180, 360, 5)], WHITE)
  for (let i = 0; i < 6; i++)
    tube(
      g,
      [
        [-1.25 + i * 0.5, 1.35 - (i % 2) * 0.15],
        [-1.32 + i * 0.5, 1.1 - (i % 2) * 0.15]
      ],
      CYAN,
      { kind: i % 2 ? BLINK : WINK, w: 1.5 }
    )
}
export function star(g, color = PINK, n = 5) {
  for (const [k, q] of [
    [1, 0.42],
    [0.66, 0.28]
  ])
    tube(
      g,
      Array.from({ length: n * 2 + 1 }, (_, i) => {
        const a = (i / (n * 2)) * TAU,
          r = i % 2 ? q : k
        return [Math.sin(a) * r, Math.cos(a) * r]
      }),
      color,
      { kind: k === 1 ? BREATHE : RUN }
    )
}
/** A tap shoe that taps. */
export function shoe(g) {
  for (const [kind, a] of [
    [BLINK, 0],
    [WINK, 0.42]
  ]) {
    const T = (P) => P.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a) + a * 0.3, x * Math.sin(a) + y * Math.cos(a)])
    tube(
      g,
      T([
        [-0.9, 0.75],
        [-0.95, -0.3],
        [-0.95, -0.62],
        [-0.55, -0.62],
        [-0.5, -0.38],
        [0.1, -0.5],
        [1, -0.55],
        [0.95, -0.25],
        [0.3, 0.05],
        [-0.25, 0.3],
        [-0.3, 0.75]
      ]),
      YELLOW,
      { kind }
    )
  }
  for (const x of [0.4, 0.75, 1.1])
    tube(
      g,
      [
        [x, -0.75],
        [x + 0.2, -0.95]
      ],
      WHITE,
      { kind: BLINK, w: 1.5 }
    )
}
