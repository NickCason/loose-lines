// The soup. A bowl as wide as a stadium, sunk into the square, with a lamp swinging over it, and a road that has to go round.
import { lerp, smooth, TAU } from '../../core/math.js'
import { BREATHE, OWN, RUN, TUBE } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, WARM, WHITE, YELLOW } from './look.js'
import { BIG, MID, OUT, polar, THIN, tube, wire } from './parts.js'
import { M } from './road.js'

export const BOWL = { x: M.bowlC[0], z: M.bowlC[1], r: 34, rim: 9, soup: 6.3 }
/** The short way: up the handle of the spoon, along the chopsticks, and off the far edge. */
export const SPOON = { x: 13.6, z: 72 }
const DX = BOWL.x - SPOON.x,
  DZ = BOWL.z - SPOON.z,
  WAY = Math.hypot(DX, DZ)
SPOON.yaw = Math.atan2(DX, DZ)
SPOON.near = WAY - BOWL.r + 1
SPOON.far = WAY + BOWL.r + 0.6
/** Height of the short way t metres along it: a round foot, a straight climb, a round top, and then gently down. */
export function wayUp(t) {
  const u = t / SPOON.near
  if (u < 1) return 9.6 * (u < 0.25 ? 2.2 * u * u : u < 0.8 ? 0.1375 + 1.1 * (u - 0.25) : 1 - 1.31 * (1 - u) ** 2 - 0.2027 * (1 - u))
  return lerp(9.6, 7.2, smooth(0, 1, (t - SPOON.near) / (SPOON.far - SPOON.near)))
}
/** Which piece of the grid a bearing (from the middle of the bowl) hangs on. It is the first thing anybody slides at, so it is quicker than the houses: it answers when the car is nearly there. */
const facing = (w, a) => {
  const p = w.road.nearest(BOWL.x + Math.sin(a) * 46, BOWL.z + Math.cos(a) * 46, -1, {})
  return blockAt(Math.min(Math.max(p.s, 122), M.market + 6) + 8)
}

export function bowl(w) {
  const g = w.s,
    { x, z } = BOWL,
    prof = [
      [30.8, -0.4],
      [31.8, 2],
      [32.7, 4.6],
      [33.5, 7.2],
      [34, 9],
      [33.2, 9.05],
      [32.4, 7],
      [31.9, 5.8]
    ],
    N = 24,
    // a key pattern, the way bowls have it
    key = [
      [0.08, 0.16],
      [0.08, 0.8],
      [0.86, 0.8],
      [0.86, 0.3],
      [0.32, 0.3],
      [0.32, 0.62],
      [0.62, 0.62],
      [0.62, 0.46]
    ]
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU,
      a1 = ((i + 1) / N) * TAU,
      on = (u, k) => polar(lerp(30.8, 34, k) + 0.12, lerp(a0, a1, u), lerp(-0.4, 9, k)),
      arc = (k, o) =>
        g.path(
          [0, 1 / 3, 2 / 3, 1].map((u) => on(u, k)),
          { over: 0, ...o }
        )
    g.bone(facing(w, (a0 + a1) / 2), () =>
      g.at(x, 0, z, 0, () => {
        g.lathe(prof, 'white', { seg: 3, a0, a1, lines: false, tone: 0.1 })
        arc(0.99, { ...BIG, w: 2.8, kind: WHITE })
        arc(0.89, { ...MID, kind: PINK })
        arc(0.09, { ...MID, kind: PINK })
        g.path(
          key.map(([u, k]) => on(u, k)),
          { color: i % 2 ? PINK : ORANGE, w: 2.4, rank: 0, over: 0, wob: 0.3 }
        )
      })
    )
  }
  w.wall({ x, z, r: 33.4, y0: -2, y1: 6.4 })
  soup(w)
  noodles(w)
  crossing(w)
  lampOver(w)
}
/** What is in it. */
function soup(w) {
  const g = w.s,
    r = w.r,
    { x, z, soup: y } = BOWL,
    R = 31.9,
    n = 24
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      c = ((i + 1) / n) * TAU
    g.bone(facing(w, (a + c) / 2), () =>
      g.at(x, y, z, 0, () =>
        g.material('lamp', () => {
          g.face([polar(R * 0.5, a), polar(R, a), polar(R, c), polar(R * 0.5, c)], i % 3 ? 'soup' : 'orange', { shard: 999, tone: -0.1 })
          g.face([[0, 0, 0], polar(R * 0.5, a), polar(R * 0.5, c)], i % 4 ? 'soup' : 'yellow', { shard: 999 })
        })
      )
    )
  }
  const b = blockAt(M.bowl + 30)
  g.bone(b, () =>
    g.at(x, y, z, 0, () => {
      for (let i = 0; i < 40; i++) {
        const q = polar(Math.sqrt(r()) * 29, r() * TAU, 0.08),
          k = r.range(0.5, 2.6)
        g.circle(q, k, { seg: 9, ...(i % 3 ? THIN : MID), kind: i % 2 ? WARM : YELLOW, over: 0 })
      }
      // spring onions
      for (let i = 0; i < 16; i++) {
        const q = polar(r.range(8, 28), r() * TAU, r.range(0.1, 0.5)),
          k = r.range(0.9, 1.7)
        g.at({ x: q[0], y: q[1], z: q[2], pitch: r.range(-0.4, 0.4), roll: r.range(-0.4, 0.4) }, () => {
          g.lathe(
            [
              [k, 0],
              [k * 1.05, 0.7],
              [k * 0.7, 0.72],
              [k * 0.68, 0.1]
            ],
            'leaf',
            { seg: 9, rings: [1, 2], sides: 0, pen: { ...MID, kind: MINT, over: 0 } }
          )
        })
      }
      half(g, 15, -20, 6.6, 0.5)
      half(g, 24, 3, 5.6, -0.6)
      swirl(g, -4, -22, 6.2, 0.35)
      swirl(g, 24, 15, 5, -0.5)
    })
  )
  // three sheets of seaweed, as high as houses
  for (const [a, h, k, l] of [
    [0.42, 21, 0, 0.1],
    [0.68, 24, 1, -0.06],
    [0.95, 19, 2, 0.12]
  ])
    g.bone(facing(w, a), () => {
      const q = polar(29.5, a)
      g.at({ x: x + q[0], y: y - 1, z: z + q[2], yaw: a + Math.PI, pitch: -0.1, roll: l }, () => {
        const f = (u, v) => [(u - 0.5) * 9.5, v * h, Math.sin(v * 2.6 + k) * 0.9 + Math.sin(u * 3 + k) * 0.5]
        g.sheet(f, 5, 7, 'leaf', { pen: { ...BIG, kind: MINT }, tone: 0.3 })
        for (let i = 0; i < 26; i++) {
          const u = r.range(0.06, 0.85),
            v = r.range(0.05, 0.94),
            a = f(u, v),
            b = f(u + r.range(0.04, 0.12), v + r.range(-0.01, 0.01))
          g.line([a[0], a[1], a[2] + 0.12], [b[0], b[1], b[2] + 0.12], { ...THIN, kind: MINT })
        }
      })
    })
}
/** Half an egg, the yolk up. */
function half(g, x, z, R, lean) {
  g.at({ x, y: 0.2, z, roll: lean, pitch: -0.42 }, () => {
    g.lathe(
      [
        [0.05, -R * 0.72],
        [R * 0.62, -R * 0.5],
        [R * 0.95, -R * 0.12],
        [R, 0.1],
        [R * 0.97, 0.2]
      ],
      'white',
      { seg: 14, rings: [3], pen: { ...OUT, kind: WHITE, over: 0 } }
    )
    const P = Array.from({ length: 14 }, (_, i) => polar(R * 0.97, (i / 14) * TAU, 0.2))
    g.face(P, 'white', { shard: 999, tone: -0.4 })
    const Y = Array.from({ length: 14 }, (_, i) => polar(R * 0.52, (i / 14) * TAU, 0.34))
    g.material('lamp', () => g.face(Y, 'orange', { shard: 999 }))
    g.circle([0, 0.4, 0], R * 0.53, { seg: 14, color: ORANGE, w: 2.4, rank: 0, over: 0 })
    g.circle([0, 0.4, 0], R * 0.2, { seg: 8, ...THIN, a0: 0.4, a1: 2.6, closed: false, kind: WHITE })
  })
}
/** Fish cake with a whirl in it, standing on its edge. */
function swirl(g, x, z, R, yaw) {
  g.at({ x, y: R * 0.52, z, yaw, pitch: -0.24 }, () => {
    const n = 22,
      P = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU,
          k = i % 2 ? R : R * 0.88
        return [Math.sin(a) * k, Math.cos(a) * k]
      })
    g.extrude(P, -0.8, 0.8, 'white', { shard: 999, smooth: true, pen: { ...OUT, kind: WHITE }, tone: -0.1 })
    for (const s of [1, -1])
      tube(
        g,
        Array.from({ length: 26 }, (_, i) => {
          const u = i / 25,
            a = u * TAU * 2.1,
            k = R * (0.08 + 0.66 * u)
          return [Math.sin(a) * k * s, Math.cos(a) * k, s * 0.95]
        }),
        PINK,
        { w: 2.8 }
      )
  })
}
/** Noodles, lifted by somebody very patient. They go up and down by the clock (moves.js: lift). */
function noodles(w) {
  const g = w.s,
    r = w.r,
    x = 63,
    z = 127,
    y0 = BOWL.soup,
    top = 40,
    yaw = 0.7
  g.bone(blockAt(M.bowl + 22), () => {
    const id = g.at(x, y0, z, yaw, () =>
      g.object({ kind: 'cloth', hp: Infinity, moving: true, solid: false, name: 'noodles', detail: 0 }, () => {
        const n = 15
        for (let i = 0; i < n; i++) {
          const u = (i / (n - 1) - 0.5) * 2,
            a = r.range(0, TAU),
            k = r.range(2, 7),
            P = []
          for (let j = 0; j <= 9; j++) {
            const v = j / 9,
              wide = lerp(1, 0.55, Math.sin(v * Math.PI) ** 0.7)
            P.push([
              lerp(Math.sin(a) * k, u * 6.4, v) * wide + Math.sin(v * 5 + a) * 0.5,
              lerp(-3, top + 0.3 * (1 - u * u), v),
              lerp(Math.cos(a) * k, r.range(-0.4, 0.4), v) * wide + Math.cos(v * 4 + a) * 0.5
            ])
          }
          g.material(TUBE, () => g.tube(P, 0.36, i % 3 ? 'warm' : 'yellow', { seg: 6, lines: 1, cap: false, pen: { ...THIN, kind: WARM } }))
        }
        // two chopsticks, from out of the picture
        for (const s of [-1, 1]) {
          const a = [-8.5, top - 1.2 + s * 0.9, s * 1.3],
            b = [44, top + 26, s * 3.4]
          stick(g, a, b, 0.55, 1.5, 'red')
        }
      })
    )
    w.mover(id, 'lift', { pivot: [x, y0, z], range: 420, always: true, beat: { every: 9, at: 0.5, sound: 'slurp', r: 70 } })
  })
}
/** A square bar from a to b, t0 and t1 thick at its ends. */
function stick(g, a, b, t0, t1, col) {
  const at = (p, t) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1]
      ].map(([u, v]) => [p[0] - u * t * 0.4, p[1] + u * t * 0.9, p[2] + v * t]),
    A = at(a, t0),
    B = at(b, t1)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3
    g.quad(A[i], A[j], B[j], B[i], col, { shard: 999, both: true })
    g.line(A[i], B[i], { ...OUT, kind: PINK, over: 0 })
    g.line(A[i], A[j], { ...MID, kind: PINK, over: 0 })
  }
  for (const k of [0.62, 0.66, 0.74]) {
    const C = A.map((p, i) => [0, 1, 2].map((q) => lerp(p[q], B[i][q], k)))
    g.path(C, { closed: true, color: YELLOW, w: 2, rank: 0, over: 0 })
  }
}
/** The short way over the soup: a spoon to drive up on and two chopsticks to stay on. */
function crossing(w) {
  const g = w.s,
    s = Math.sin(SPOON.yaw),
    c = Math.cos(SPOON.yaw),
    at = (t, d, h = 0) => [SPOON.x + s * t + c * d, wayUp(Math.max(0, t)) + h, SPOON.z + c * t - s * d]
  // the handle: a shallow trough of china
  const T = [0, 4, 9, 14, 19, 24, 29, 34, SPOON.near + 1.5],
    across = [
      [-7.1, null],
      [-6.6, 0.45],
      [-5.4, 0.5],
      [-4.4, 0.05],
      [0, 0.03],
      [4.4, 0.05],
      [5.4, 0.5],
      [6.6, 0.45],
      [7.1, null]
    ],
    P = (t, [d, h]) => {
      const p = at(t, d * lerp(0.82, 1, smooth(0, 16, t)), h ?? 0)
      if (h === null) p[1] = -0.15
      return p
    }
  for (let i = 1; i < T.length; i++)
    g.bone(blockAt(78 + T[i] * 0.4), () => {
      for (let j = 1; j < across.length; j++)
        g.quad(P(T[i - 1], across[j]), P(T[i - 1], across[j - 1]), P(T[i], across[j - 1]), P(T[i], across[j]), 'ice', {
          shard: 999,
          tone: j === 1 || j === 8 ? 0.35 : 0
        })
      for (const [j, o] of [
        [1, OUT],
        [2, MID],
        [6, MID],
        [7, OUT]
      ])
        g.line(P(T[i - 1], across[j]), P(T[i], across[j]), { ...o, kind: CYAN, over: 0 })
      // arrows in glass, laid into the china
      if (i < T.length - 1) {
        const m = (T[i - 1] + T[i]) / 2
        tube(g, [at(m - 1, -2.2, 0.1), at(m + 1.2, 0, 0.1), at(m - 1, 2.2, 0.1)], YELLOW, { w: 3, kind: RUN })
      }
    })
  const E = (d) => P(0, [d, 0.45])
  g.bone(blockAt(78), () => g.line(E(-6.6), E(6.6), { ...OUT, kind: CYAN }))
  // the chopsticks
  const n = 7
  for (const q of [-1, 1])
    for (let i = 0; i < n; i++) {
      const t0 = lerp(SPOON.near - 2, SPOON.far + 3, i / n),
        t1 = lerp(SPOON.near - 2, SPOON.far + 3, (i + 1) / n),
        d0 = q * 0.35,
        d1 = q * 5.3,
        [l, r1] = q > 0 ? [d1, d0] : [d0, d1],
        A = (t, d, h) => {
          const p = at(Math.min(t, SPOON.far), d, h),
            e = t - Math.min(t, SPOON.far)
          return [p[0] + s * e, p[1] - e * 0.06, p[2] + c * e]
        }
      g.bone(blockAt(M.bowl - 34 + i * 13), () => {
        g.quad(A(t0, l, 0.02), A(t0, r1, 0.02), A(t1, r1, 0.02), A(t1, l, 0.02), 'red', { shard: 999 })
        for (const [d, k] of [
          [l, 1],
          [r1, -1]
        ]) {
          const F4 = [A(t0, d, -1.9), A(t0, d, 0.02), A(t1, d, 0.02), A(t1, d, -1.9)]
          g.quad(...(k > 0 ? F4 : [F4[3], F4[2], F4[1], F4[0]]), 'red', { shard: 999, tone: 0.2 })
          g.line(F4[1], F4[2], { ...OUT, kind: PINK, over: 0 })
        }
        const e = q * 5.05
        tube(g, [A(t0, e, 0.12), A(t1, e, 0.12)], PINK, { w: 2.4 })
        if (i > 3) for (const v of [0.2, 0.32, 0.5]) tube(g, [A(lerp(t0, t1, v), l, 0.1), A(lerp(t0, t1, v), r1, 0.1)], YELLOW, { w: 2 })
      })
    }
}
/** A lamp for reading soup by. It swings (moves.js: lamp). */
function lampOver(w) {
  const g = w.s,
    r = w.r,
    x = 34,
    z = 150,
    y = 36,
    top = 92
  g.bone(blockAt(M.bowl + 48), () => {
    const id = g.at(x, y, z, 0, () =>
      g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'lamp', detail: 0 }, () => {
        g.lathe(
          [
            [14, 0],
            [12.4, 2.6],
            [6.5, 6.6],
            [2.4, 8.6],
            [1.8, 11],
            [0.4, 11.6]
          ],
          'mint',
          { seg: 18, rings: [0, 1, 2, 3, 4], sides: 9, pen: { ...OUT, kind: MINT, over: 0 }, tone: 0.1 }
        )
        g.at({ x: 0, y: 0, z: 0 }, () =>
          g.lathe(
            [
              [2, 7.4],
              [6, 5.8],
              [11.8, 2],
              [13.6, 0]
            ],
            'warm',
            { seg: 18, lines: false }
          )
        )
        g.circle([0, 0, 0], 14, { seg: 26, color: MINT, w: 3, rank: 0, over: 0 })
        g.line([0, 11.5, 0], [0, top - y, 0], { ...BIG, w: 3, over: 0 })
        shine(g, r)
      })
    )
    w.mover(id, 'lamp', { pivot: [x, top, z], range: 420, always: true })
  })
  // the same light once more, with a battery: it comes on when somebody puts the lamp on for a hat (moves.js: hatlight)
  const on = g.bone(OWN, () =>
    g.at(x, y, z, 0, () =>
      g.object({ kind: 'glass', hp: Infinity, moving: true, solid: false, name: 'light', detail: 0 }, () => shine(g, r))
    )
  )
  w.mover(on, 'hatlight', { pivot: [x, top, z], range: 500, always: true })
  g.far(() => {
    wire(g, [-64, 118, 196], [x, top, z], 4, { ...OUT, w: 1.8, kind: MINT })
    wire(g, [x, top, z], [150, 112, 74], 5, { ...OUT, w: 1.8, kind: MINT })
  })
}
/** A bulb, and its light, drawn the only way a pen can. */
function shine(g, r) {
  g.material('lamp', () => g.blob(0, 1.2, 0, 3.2, 3.8, 3.2, 'yellow', { rough: 0.02, seg: 10 }))
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU + r() * 0.1,
      k = r.range(0.3, 1),
      p = polar(3 + 8 * k, a, -0.4 - 1.5 * r()),
      q = polar(8 + 17 * k, a, -r.range(12, 27))
    g.line(p, q, { color: YELLOW, kind: BREATHE, w: 0.9, rank: 0, over: 0 })
  }
}
