// A paper lantern in the shape of a fish, as long as a street. It has candles of its own, and is the only thing in the city that is lit when you arrive.
import { lerp, TAU } from '../../core/math.js'
import { Road } from '../../core/road.js'
import { OWN, PAPER } from '../../ink/gel.js'
import { ORANGE, PINK, WARM, WHITE, YELLOW } from './look.js'
import { BIG, F, MID, OUT, THIN } from './parts.js'

/** Where it swims: down the street, round the lamp, over the market and back between the towers. [x, z, height] */
const SWIM = new Road(
  [
    [-3, -30, 24],
    [1, 30, 18],
    [-2, 84, 17],
    [4, 132, 21],
    [30, 176, 29],
    [74, 172, 29],
    [92, 132, 26],
    [92, 82, 27],
    [66, 48, 30],
    [58, 6, 30],
    [42, -36, 30],
    [14, -52, 28]
  ].map(([x, z, y]) => ({ x, z, y, w: 10 }))
)
export const SPEED = 5.2
/** Where it is at time t, `back` metres behind its nose. When the race begins (the clock starts at 100, the lights go out seven seconds later) it hangs over the street in front of the grid. */
export const swim = (t, back = 0, o = {}) => SWIM.at((t - 107) * SPEED + 118 - back, 0, o)

const N = 13,
  LONG = 5.1
/** Half height of the body at a share u of its length, nose first. */
const fat = (u) => 4.6 * Math.sin(Math.min(1, u * 1.9 + 0.13) * Math.PI * 0.5) * (1 - 0.86 * Math.max(0, (u - 0.36) / 0.64) ** 1.25)

export function fish(w) {
  const g = w.s,
    p = { w: 1.5, rank: 1, over: 0, wob: 0.4 }
  for (let i = 0; i < N; i++) {
    const at = swim(100, i * LONG),
      u0 = i / N,
      u1 = (i + 1.35) / N,
      // rings of one stave: narrower in front, flaring back over the next one like a scale
      rings = [0, 0.3, 0.62, 1].map((k) => [lerp(u0, u1, k), LONG * (0.68 - 1.36 * k)]),
      n = 12
    const id = g.bone(OWN, () =>
      g.at(at.x, at.y, at.z, at.yaw, () =>
        g.object({ kind: 'paper', hp: Infinity, moving: true, solid: false, name: 'fish', detail: 0 }, () => {
          const P = (u, z, a, k = 1) => {
            const r = fat(Math.min(u, 1)) * k
            return [Math.sin(a) * r * 0.72, Math.cos(a) * r + (u > 0.8 ? (u - 0.8) * 5 : 0), z]
          }
          for (let j = 1; j < rings.length; j++)
            for (let q = 0; q < n; q++) {
              const a = (q / n) * TAU,
                b = ((q + 1) / n) * TAU,
                belly = Math.cos((a + b) / 2) < -0.35,
                [u, z] = rings[j - 1],
                [v, y] = rings[j],
                c = belly ? 'warm' : (i + q) % 2 && j > 1 ? 'red' : 'orange'
              g.material(PAPER, () =>
                g.quad(P(v, y, a), P(v, y, b), P(u, z, b), P(u, z, a), c, { shard: 999, both: j === rings.length - 1 })
              )
            }
          for (const [j, o] of [
            [0, THIN],
            [1, MID],
            [3, OUT]
          ])
            g.path(
              Array.from({ length: n + 1 }, (_, q) => P(rings[j][0], rings[j][1], (q / n) * TAU, 1.012)),
              { ...p, ...o, kind: j === 3 ? YELLOW : ORANGE, over: 0 }
            )
          // scales: one loose arc on each plate
          for (let q = 0; q < n; q += 1) {
            const a = ((q + 0.5) / n) * TAU
            if (Math.cos(a) < -0.5 || i === 0) continue
            g.path(
              [-0.24, -0.12, 0, 0.12, 0.24].map((d) =>
                P(lerp(rings[1][0], rings[3][0], 0.5), lerp(rings[1][1], rings[3][1], 0.75 - 26 * d * d * 0.1 * 1.6), a + d, 1.02)
              ),
              { ...p, w: 1.2, kind: WARM }
            )
          }
          if (i === 0) head(g, P)
          if (i === 3 || i === 6) fins(g, i, P)
          if (i > 0 && i < 9) back(g, i, P)
          if (i === N - 1) tail(g)
          // the candle
          g.material('lamp', () => g.blob(0, 0, 0, 0.5, 0.9, 0.5, 'yellow', { seg: 5, rough: 0 }))
        })
      )
    )
    w.mover(id, 'swim', {
      pivot: [at.x, at.y, at.z],
      range: 500,
      always: true,
      p: { back: i * LONG, x: at.x, y: at.y, z: at.z, yaw: at.yaw, i }
    })
  }
}
function head(g, P) {
  const nose = Array.from({ length: 12 }, (_, q) => P(0, LONG * 0.68, (q / 12) * TAU))
  g.material(PAPER, () => {
    for (let q = 0; q < 12; q++)
      g.quad(nose[q], nose[(q + 1) % 12], [0, 0.3, LONG * 0.68 + 1.1], [0, 0.3, LONG * 0.68 + 1.1], 'warm', { shard: 999, both: true })
  })
  for (const s of [-1, 1]) {
    // eyes like dinner plates
    g.at({ x: s * 2.15, y: 1.3, z: 0.9, yaw: s * 1.35 }, () => {
      g.material(PAPER, () =>
        g.face(
          Array.from({ length: 12 }, (_, k) => [-Math.sin((k / 12) * TAU) * 1.25, Math.cos((k / 12) * TAU) * 1.25, 0.05]),
          'white',
          F
        )
      )
      g.face(
        Array.from({ length: 10 }, (_, k) => [-Math.sin((k / 10) * TAU) * 0.62, Math.cos((k / 10) * TAU) * 0.62 + 0.1, 0.16]),
        'dark',
        F
      )
      g.circle([0, 0, 0.18], 1.26, { axis: 'z', seg: 12, ...OUT, kind: YELLOW, over: 0 })
      g.circle([0.2, 0.32, 0.2], 0.16, { axis: 'z', seg: 5, ...MID, kind: WHITE, over: 0 })
    })
    // whiskers
    g.path(
      [
        [s * 0.7, -0.5, 4.2],
        [s * 1.9, -0.9, 4.9],
        [s * 2.9, -2, 4.4],
        [s * 3.3, -3.4, 3.2]
      ],
      { ...OUT, kind: YELLOW, over: 0 }
    )
  }
  g.path(
    [-0.9, -0.45, 0, 0.45, 0.9].map((x) => [x, -0.5 - 0.3 * (1 - x * x), 4.4 - x * x * 0.5]),
    { ...BIG, kind: PINK, over: 0 }
  )
}
const paper = (g, P, col) => {
  g.material(PAPER, () => g.face(P, col, { shard: 999, both: true }))
  g.path(P, { ...OUT, kind: YELLOW, closed: true, over: 0 })
}
function fins(g, i, P) {
  for (const s of [-1, 1]) {
    const a = [s * 2.6, -1.6, 1.4],
      L = i === 3 ? 6.4 : 4,
      F1 = [
        a,
        [s * (2.6 + L * 0.62), -2.6 - L * 0.34, -0.8],
        [s * (2.6 + L * 0.7), -2.4 - L * 0.42, -L * 0.62],
        [s * (2.6 + L * 0.3), -2.3 - L * 0.2, -L * 0.5],
        [s * 2.5, -1.8, -1.6]
      ]
    paper(g, s > 0 ? F1 : [...F1].reverse(), 'red')
    for (const k of [0.3, 0.55, 0.8])
      g.line(
        [lerp(a[0], F1[4][0], k), lerp(a[1], F1[4][1], k), lerp(a[2], F1[4][2], k)],
        [lerp(F1[1][0], F1[3][0], k), lerp(F1[1][1], F1[3][1], k), lerp(F1[1][2], F1[3][2], k)],
        { ...THIN, kind: WARM }
      )
  }
}
function back(g, i, P) {
  const u = (i + 0.5) / N,
    y = fat(u) - 0.2,
    h = 2.6 * Math.sin((i / 9) * Math.PI) + 0.5
  paper(
    g,
    [
      [0, y, LONG * 0.6],
      [0, y + h * 0.9, LONG * 0.2],
      [0, y + h, -LONG * 0.5],
      [0, y - 0.3, -LONG * 0.66]
    ],
    'pink'
  )
  g.line([0, y, 0.6], [0, y + h * 0.95, -0.4], { ...THIN, kind: WARM })
}
function tail(g) {
  for (const s of [-1, 1]) {
    const T = [
      [0, 0.9, 1],
      [0, s * 5.4 + 1, -5.4],
      [0, s * 4.8 + 1, -9.6],
      [0, s * 1.6 + 1, -6.2],
      [0, 1, -3.6]
    ]
    paper(g, s > 0 ? T : [...T].reverse(), s > 0 ? 'red' : 'orange')
    for (const k of [0.35, 0.65]) g.line([0, 1, -1], [0, 1 + s * lerp(1.8, 5, k), lerp(-6, -8.4, k)], { ...THIN, kind: WARM })
  }
}
/** Where stave i of the fish is at time t; o as for all movers. The tail swings, the head hardly does. */
export function swims(t, since, p, o) {
  const q = swim(t, p.back, _q),
    k = p.i / N,
    a = Math.sin(t * 1.25 - p.i * 0.52) * (0.35 + 2.5 * k * k)
  o.yaw = q.yaw - p.yaw + Math.cos(t * 1.25 - p.i * 0.52) * (0.05 + 0.32 * k)
  o.x = q.x - p.x + Math.cos(q.yaw) * a
  o.y = q.y - p.y + Math.sin(t * 0.7 - p.i * 0.2) * 0.8
  o.z = q.z - p.z - Math.sin(q.yaw) * a
}
const _q = {}
