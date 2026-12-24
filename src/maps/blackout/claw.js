// A machine that sells you the chance of a toy, as high as a crane. The highway comes down through it. Next to it, in the crook of the last bend, the arcade it must have escaped from.
import { lerp, TAU } from '../../core/math.js'
import { BLINK, FAIL, RUN, WINK } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WHITE, YELLOW } from './look.js'
import { box, F, FINE, MID, neon, OUT, polar, THIN, tube } from './parts.js'
import { M } from './road.js'
import * as SIGN from './signs.js'

/** The box: its four sides, how high the glass goes, and the top of the header. */
export const BOX = { x0: 50.5, x1: 83.4, z0: -4, z1: 38, sill: 7.5, glass: 50, top: 62 }

// ---- the prizes
const cloth = (g, x, y, z, a, b, c, col, o = {}) => g.material('cloth', () => g.blob(x, y, z, a, b, c, col, { rough: 0.05, seg: 9, ...o }))
const eye = (g, x, y, z, s) => {
  g.blob(x, y, z, s, s, s * 0.5, 'dark', { seg: 6, rough: 0 })
  g.line([x - s * 0.5, y + s * 0.4, z + s * 0.5], [x - s * 0.1, y + s * 0.7, z + s * 0.55], { w: 2, rank: 1, kind: WHITE, over: 0 })
}
/** Soft toys about two units high, sitting, facing +z. */
const TOYS = {
  bear(g) {
    cloth(g, 0, 0.62, 0, 0.62, 0.66, 0.52, 'orange')
    cloth(g, 0, 1.5, 0.06, 0.5, 0.46, 0.44, 'orange')
    for (const s of [-1, 1]) {
      cloth(g, s * 0.38, 1.88, 0, 0.18, 0.18, 0.1, 'orange', { seg: 7 })
      cloth(g, s * 0.52, 0.22, 0.46, 0.24, 0.22, 0.42, 'orange', { seg: 7 })
      cloth(g, s * 0.66, 0.86, 0.2, 0.17, 0.36, 0.18, 'orange', { seg: 7 })
      eye(g, s * 0.18, 1.58, 0.45, 0.07)
    }
    cloth(g, 0, 1.36, 0.42, 0.2, 0.16, 0.14, 'warm', { seg: 7 })
    g.line([0, 1.4, 0.56], [0, 1.28, 0.55], { ...MID, kind: ORANGE })
    g.circle([0, 0.62, 0.53], 0.3, { axis: 'z', seg: 10, ...MID, kind: ORANGE })
  },
  bunny(g) {
    cloth(g, 0, 0.58, 0, 0.55, 0.62, 0.48, 'pink')
    cloth(g, 0, 1.4, 0.06, 0.44, 0.4, 0.4, 'pink')
    for (const s of [-1, 1]) {
      g.at({ x: s * 0.2, y: 1.7, z: 0, roll: -s * 0.16 }, () => cloth(g, 0, 0.5, 0, 0.13, 0.55, 0.09, 'pink', { seg: 7 }))
      cloth(g, s * 0.42, 0.18, 0.44, 0.2, 0.18, 0.4, 'pink', { seg: 7 })
      eye(g, s * 0.16, 1.48, 0.41, 0.065)
      for (let i = -1; i < 2; i++) g.line([s * 0.1, 1.3, 0.46], [s * 0.42, 1.3 + i * 0.09, 0.4], { ...FINE, rank: 2, kind: PINK })
    }
    g.path(
      [
        [-0.07, 1.36, 0.47],
        [0, 1.31, 0.48],
        [0.07, 1.36, 0.47]
      ],
      { ...MID, kind: PINK }
    )
  },
  duck(g) {
    cloth(g, 0, 0.55, -0.05, 0.62, 0.55, 0.75, 'yellow')
    cloth(g, 0, 1.38, 0.3, 0.4, 0.4, 0.4, 'yellow')
    g.face(
      [
        [-0.2, 1.36, 0.66],
        [0.2, 1.36, 0.66],
        [0, 1.3, 1.04]
      ],
      'orange',
      { ...F, both: true }
    )
    g.path(
      [
        [-0.2, 1.36, 0.66],
        [0, 1.3, 1.04],
        [0.2, 1.36, 0.66]
      ],
      { ...MID, kind: ORANGE }
    )
    for (const s of [-1, 1]) {
      eye(g, s * 0.16, 1.5, 0.64, 0.065)
      cloth(g, s * 0.58, 0.62, -0.1, 0.12, 0.3, 0.44, 'yellow', { seg: 7 })
    }
  },
  whale(g) {
    cloth(g, 0, 0.62, 0, 0.8, 0.62, 1.05, 'cyan')
    g.material('cloth', () => {
      for (const s of [-1, 1])
        g.face(
          [
            [0, 0.9, -1],
            [s * 0.6, 1.4, -1.3],
            [s * 0.2, 1.1, -1.35]
          ],
          'cyan',
          { ...F, both: true }
        )
    })
    for (const s of [-1, 1]) {
      eye(g, s * 0.42, 0.7, 0.86, 0.08)
      g.path(
        [
          [0, 0.9, -1],
          [s * 0.6, 1.4, -1.3],
          [s * 0.2, 1.1, -1.35],
          [0, 0.9, -1]
        ],
        { ...MID, kind: CYAN }
      )
    }
    for (let i = 0; i < 5; i++)
      g.path(
        [
          [-0.5 + i * 0.25, 0.3, 0.86],
          [-0.42 + i * 0.21, 0.1, 0.7]
        ],
        { ...THIN, kind: WHITE }
      )
    for (const s of [-1, 0, 1])
      tube(
        g,
        [
          [0, 1.25, 0.1],
          [s * 0.2, 1.6, 0.1],
          [s * 0.4, 1.55, 0.1]
        ],
        CYAN,
        { kind: BLINK, w: 1.4 }
      )
  },
  star(g) {
    const P = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * TAU,
        r = i % 2 ? 0.5 : 1.05
      return [Math.sin(a) * r, 1 + Math.cos(a) * r]
    })
    g.material('cloth', () => g.extrude(P, -0.2, 0.2, 'mint', { shard: 9, pen: { ...MID, kind: MINT } }))
    for (const s of [-1, 1]) eye(g, s * 0.2, 1.08, 0.24, 0.07)
    g.path(
      [
        [-0.16, 0.84, 0.24],
        [0, 0.76, 0.24],
        [0.16, 0.84, 0.24]
      ],
      { ...MID, kind: MINT }
    )
  },
  ghost(g) {
    g.material('cloth', () =>
      g.lathe(
        [
          [0.72, 0],
          [0.6, 0.7],
          [0.55, 1.3],
          [0.34, 1.72],
          [0.02, 1.86]
        ],
        'lilac',
        { seg: 10, rings: [0], pen: { ...MID, kind: VIOLET }, sides: 0 }
      )
    )
    for (const s of [-1, 1]) eye(g, s * 0.17, 1.28, 0.52, 0.09)
    g.circle([0, 0.98, 0.58], 0.08, { axis: 'z', seg: 7, ...MID, kind: VIOLET })
  }
}
const KIND = Object.keys(TOYS)
/** One soft toy k metres to the unit. */
export function toy(g, what, k, o = {}) {
  return g.object(
    {
      kind: 'cloth',
      hp: 5,
      name: what === 'star' ? 'plush star' : 'plush ' + what,
      drag: 0.07,
      score: 110,
      solid: { w: 1.3 * k, d: 1.3 * k, h: 1.7 * k },
      ...o
    },
    () => g.at({ scale: k }, () => TOYS[what](g))
  )
}

export function clawMachine(w) {
  const g = w.s,
    r = w.r.fork('claw'),
    { x0, x1, z0, z1, sill, glass, top } = BOX,
    mx = (x0 + x1) / 2,
    mz = (z0 + z1) / 2
  w.take(mx, mz, 27)
  // four posts with running bulbs, in lengths, so that the light climbs
  for (const [x, z] of [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1]
  ])
    g.bone(blockAt(M.over + 26), () => {
      g.at(x, 0, z, 0, () => {
        g.object({ kind: 'metal', hp: Infinity, name: 'post', solid: { w: 1.8, d: 1.8, h: 8 } }, () => {
          g.box(0, -0.3, 0, 1.7, top, 1.7, 'red', { shard: 999, pen: OUT })
        })
        for (const [a, b, q] of [
          [0.88, 0, Math.PI / 2],
          [-0.88, 0, -Math.PI / 2],
          [0, 0.88, 0],
          [0, -0.88, Math.PI]
        ])
          for (let y = 1; y < top - 1; y += 2.6)
            tube(
              g,
              [
                [a, y, b],
                [a, y + 1.7, b]
              ],
              y % 5.2 < 2.6 ? YELLOW : PINK,
              { w: 2.2, kind: RUN }
            )
      })
    })
  // the four sides. [corner a, corner b, opening or null, which way it faces]
  const side = (a, b, gap, words, s) =>
    g.bone(blockAt(s), () => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
      g.at(a[0], 0, a[1], yaw, () => {
        const panel = (u0, u1, y0, y1) => {
          g.quad([u0, y0, 0], [u1, y0, 0], [u1, y1, 0], [u0, y1, 0], 'wall', { shard: 999, both: true })
          g.path(box(u0, u1, y0, y1, 0.04), { ...OUT, closed: true, kind: PINK })
        }
        if (gap) {
          panel(0, gap[0], -0.3, gap[2])
          panel(gap[1], L, -0.3, gap[2])
          tube(
            g,
            [
              [gap[0], 0, 0.1],
              [gap[0], gap[2] - 1.4, 0.1],
              [gap[0] + 1.4, gap[2], 0.1],
              [gap[1] - 1.4, gap[2], 0.1],
              [gap[1], gap[2] - 1.4, 0.1],
              [gap[1], 0, 0.1]
            ],
            YELLOW,
            { w: 3, kind: RUN }
          )
        } else {
          panel(0, L, -0.3, sill)
          // as thick as a wall, so that the lettering does not shine through to the inside
          g.quad([L, -0.3, -1.8], [0, -0.3, -1.8], [0, sill, -1.8], [L, sill, -1.8], 'wall', { shard: 999 })
          g.quad([0, sill, 0], [L, sill, 0], [L, sill, -1.8], [0, sill, -1.8], 'wall', { shard: 999 })
          neon(g, words[2], L / 2, 2, 0.1, 2.4, CYAN, { act: FAIL })
        }
        const y0 = gap ? gap[2] : sill
        // glass is what it reflects: a frame, and a few strokes the wrong way
        for (let i = 1; i < 4; i++) g.line([(L * i) / 4, y0, 0.03], [(L * i) / 4, glass, 0.03], { ...MID, over: 0 })
        for (const y of [y0, lerp(y0, glass, 0.5), glass]) g.line([0, y, 0.03], [L, y, 0.03], OUT)
        for (let i = 0; i < 7; i++) {
          const u = r.range(0.06, 0.8) * L,
            y = r.range(y0 + 4, glass - 12),
            k = r.range(4, 10)
          g.line([u, y, 0.05], [u + k * 0.5, y + k, 0.05], { ...THIN, rank: 1, kind: CYAN })
          if (i % 2) g.line([u + 0.7, y, 0.05], [u + 0.7 + k * 0.4, y + k * 0.8, 0.05], { ...FINE, rank: 1, kind: CYAN })
        }
        // the header
        g.quad([-0.5, glass, 0.4], [L + 0.5, glass, 0.4], [L + 0.5, top, 0.4], [-0.5, top, 0.4], 'dark', { shard: 999, tone: 0.2 })
        tube(g, box(0.4, L - 0.4, glass + 0.8, top - 0.8, 0.5), PINK, { closed: true, w: 3 })
        neon(g, words[0], L / 2, glass + 4.3, 0.55, Math.min(5.2, (L * 0.9) / (words[0].length * 0.74)), YELLOW, { w: 3.6 })
        neon(g, words[1], L / 2, glass + 1.7, 0.55, 1.6, WHITE)
      })
      const ax = b[0] - a[0],
        az = b[1] - a[1]
      for (const [u, v] of gap
        ? [
            [0, gap[0]],
            [gap[1], L]
          ]
        : [[0, L]])
        w.wall({ x: a[0] + (ax * (u + v)) / 2 / L, z: a[1] + (az * (u + v)) / 2 / L, w: v - u, d: 0.8, yaw, y0: -3, y1: 60 })
    })
  // seen from the highway, from the market, from the last bend, from the street
  side([x0, z1], [x1, z1], [60.6 - x0, 81.9 - x0, 14.5], ['LUCKY DIP', '1 COIN = 1 REGRET'], M.over + 2)
  side([x1, z1], [x1, z0], null, ['LUCKY DIP', 'EVERY PRIZE A LOSER', 'NO SLEEPING INSIDE'], M.m3)
  side([x1, z0], [x0, z0], [x1 - 81.4, x1 - 58.6, 10.5], ['YOU WON', 'A CAR (THIS ONE)'], M.dive + 4)
  side([x0, z0], [x0, z1], null, ['LUCKY DIP', 'PLEASE DO NOT TILT THE CITY', 'KEEP BACK'], 30)
  g.bone(blockAt(M.over + 24), () => {
    g.quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0], 'wall', { shard: 999 })
    // an inner lining, or from behind one would read the letters the wrong way round
    const k = 3
    g.box(mx, glass, mz, x1 - x0 - 2 * k, top - glass - 0.1, z1 - z0 - 2 * k, 'dark', { ...F, lines: false, tone: 0.3, skip: 'none' })
    // rails for the trolley
    for (const z of [z0 + 3, z1 - 3])
      for (const q of [-0.4, 0.4]) g.line([x0, glass - 1.2, z + q], [x1, glass - 1.2, z + q], { ...OUT, kind: WHITE })
    for (let i = 0; i < 7; i++)
      tube(
        g,
        [
          [x0 + 1, glass - 0.3, lerp(z0 + 2, z1 - 2, i / 6)],
          [x1 - 1, glass - 0.3, lerp(z0 + 2, z1 - 2, i / 6)]
        ],
        i % 2 ? WHITE : PINK,
        { w: 2.2 }
      )
  })
  prizes(w, r)
  claw(w)
}
function prizes(w, r) {
  const g = w.s,
    put = (x, z, k, what, yaw, y = -0.1, on = 0) =>
      g.bone(blockAt(M.dive0 + 6 + (38 - z) * 0.9), () => g.at(x, y, z, yaw, () => toy(g, what, k, { on }))),
    { x0 } = BOX
  // the heap on the wide side: two rows, and some that sit on others
  let i = 0
  const base = []
  for (const [x, z, k, q] of [
    [56, 33, 3.4, 1.2],
    [53.4, 27.5, 3, 1.5],
    [57.4, 25.6, 2.9, 1.6],
    [54, 21.4, 3.5, 1.3],
    [57.8, 17.6, 2.7, 1.8],
    [53.2, 14.4, 3, 1.4],
    [57.2, 11, 3.2, 1.5],
    [53.4, 7, 3.3, 1.7],
    [57.4, 4, 2.6, 1.2],
    [54, 0.4, 3.2, 0.9]
  ])
    base.push([put(x, z, k, KIND[(i++ * 5 + 1) % 6], q + r.range(-0.3, 0.3)), x, z, k])
  for (const [n, k] of [
    [1, 2.6],
    [3, 3],
    [5, 2.8],
    [7, 2.7]
  ]) {
    const [id, x, z, kk] = base[n]
    put(x - 0.3, z + 0.4, k, KIND[(i++ * 5 + 2) % 6], 1.4 + r.range(-0.4, 0.4), kk * 1.55, id)
  }
  for (const [x, z, k] of [
    [81.7, 11, 1.5],
    [81.6, 5.4, 1.7],
    [81.8, 0.6, 1.4]
  ])
    put(x, z, k, KIND[(i++ * 5) % 6], -1.5)
}
/** The claw itself: a trolley on rails, a rope, three fingers, and whatever it has got hold of this time (moves.js: trolley, claw, finger, catch). */
function claw(w) {
  const g = w.s,
    y = BOX.glass - 2.4,
    X = 66,
    Z = 17,
    /** at, sound: something in it can be heard so many seconds into each round of sixteen */
    mover = (key, pv, p, fn, at, sound) => {
      const id = g.at(...pv, 0, () =>
        g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'claw', detail: 0 }, () => fn())
      )
      w.mover(id, key, { pivot: pv, range: 300, always: true, p, beat: sound && { every: 16, at, sound, r: 46 } })
    }
  g.bone(blockAt(M.over + 30), () => {
    const cart = () => {
      g.box(0, 0, 0, 5, 1.7, 5, 'yellow', { ...F, pen: { ...OUT, kind: YELLOW }, skip: 'none' })
      for (const q of [-1.6, 1.6]) g.line([q, 1.7, -20], [q, 1.7, 20], { ...OUT, kind: WHITE, over: 0 })
    }
    mover('trolley', [X, y, Z], { X, Z }, cart, 1.2, 'motor')
    mover('claw', [X, y - 5, Z], { X, Z }, () => {
      for (const q of [-0.35, 0.35]) g.line([q, 2.6, 0], [q, 60, 0], { ...OUT, kind: WHITE, over: 0 })
      g.lathe(
        [
          [0.6, 2.8],
          [1.6, 2.2],
          [2.1, 0.8],
          [2.1, -0.4],
          [1, -1],
          [0.02, -1.1]
        ],
        'red',
        { seg: 12, rings: [1, 2, 3], sides: 0, pen: { ...OUT, kind: PINK } }
      )
      tube(
        g,
        Array.from({ length: 13 }, (_, i) => polar(2.16, (i / 12) * TAU, 0.2)),
        YELLOW,
        { kind: RUN, w: 2.4 }
      )
    })
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4,
        d = [Math.sin(a), Math.cos(a)],
        P = [
          [1.7, -0.6],
          [4.1, -2.6],
          [4.5, -5.4],
          [3, -7.6],
          [1.4, -8.4]
        ].map(([q, h]) => [d[0] * q, h, d[1] * q])
      const finger = () => {
        g.tube(P, [0.42, 0.4, 0.36, 0.28, 0.1], 'steel', { seg: 6, lines: 2, pen: { ...MID, kind: WHITE } })
        tube(
          g,
          P.map((q) => [q[0] * 1.09, q[1], q[2] * 1.09]),
          CYAN,
          { w: 2 }
        )
      }
      mover('finger', [X, y - 5, Z], { X, Z, a, d }, finger, 6.8, k ? null : 'relay')
    }
    mover('catch', [X, y - 14, Z], { X, Z }, () => g.at({ scale: 3 }, () => TOYS.duck(g)))
  })
}

/** The arcade: glass on two sides, games along the other two. In from the first half of the last bend, out into the end of it. */
export const HALL = { x0: 19.5, x1: 49.5, z0: -17, z1: -2 }
export function arcade(w) {
  const g = w.s,
    r = w.r.fork('arcade'),
    { x0, x1, z0, z1 } = HALL,
    H = 6.4
  w.take(35, -4, 21)
  const b0 = blockAt(M.hook + 50),
    front = (x, turn, b) =>
      g.bone(b, () =>
        g.at(x, -0.1, (z0 + z1) / 2, turn, () => {
          const W = (z1 - z0) / 2,
            n = 5
          for (let i = 0; i < n; i++)
            g.at(-W + ((i + 0.5) * W * 2) / n, 0, 0, 0, () =>
              g.object({ kind: 'glass', hp: 2, name: 'arcade door', drag: 0.01, solid: { w: (W * 2) / n - 0.3, d: 0.3, h: 3.6 } }, () => {
                const q = W / n - 0.12
                g.material('window', () =>
                  g.quad(...box(-q, q, 0.1, 3.8, 0), ['pink', 'violet', 'cyan', 'violet', 'pink'][i], { shard: 1.1, both: true })
                )
                g.path(box(-q, q, 0.1, 3.8, 0.04), { ...OUT, closed: true, kind: PINK })
                g.line([-q * 0.4, 1, 0.05], [q * 0.3, 3.2, 0.05], THIN)
              })
            )
          g.box(0, 3.9, -0.3, W * 2 + 0.8, 4.6, 0.6, 'dark', { ...F, pen: OUT, tone: 0.3 })
          tube(g, box(-W, W, 4.15, 8.25, 0.06), VIOLET, { closed: true, w: 2.6 })
          tube(g, box(-W + 0.45, W - 0.45, 4.5, 7.9, 0.06), PINK, { closed: true, kind: RUN, w: 2.2 })
          neon(g, 'ARCADE', 0, 5.35, 0.1, 2.5, YELLOW, { w: 2.8 })
        })
      )
  front(x0, -Math.PI / 2, blockAt(M.end - 20))
  front(x1, Math.PI / 2, blockAt(M.hook + 2))
  g.bone(b0, () => {
    for (const [z, q] of [
      [z0, 1],
      [z1, -1]
    ]) {
      const Q = [
        [x0, -0.1, z],
        [x1, -0.1, z],
        [x1, H + 2, z],
        [x0, H + 2, z]
      ]
      g.quad(...(q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), 'wall', { shard: 999, both: true })
      for (const y of [0, H + 2]) g.line([x0, y, z], [x1, y, z], { ...OUT, kind: VIOLET })
      w.wall({ x: (x0 + x1) / 2, z: z - q * 0.7, w: x1 - x0, d: 1.2, y0: -3, y1: 9 })
      // games
      const n = 10
      for (let i = 0; i < n; i++) {
        const x = lerp(x0 + 2.2, x1 - 2.2, i / (n - 1)),
          c = r.pick(['pink', 'cyan', 'mint', 'violet', 'yellow', 'orange'])
        g.at(x, -0.1, z + q * 1.1, q > 0 ? 0 : Math.PI, () =>
          g.object({ kind: 'wood', hp: 4, toss: i % 4 === 1, name: 'arcade game', drag: 0.03, score: 60 }, () => {
            g.extrude(
              [
                [-0.45, 0],
                [0.55, 0],
                [0.55, 0.95],
                [0.75, 1.05],
                [0.3, 1.3],
                [0.2, 1.95],
                [0.6, 2.25],
                [0.5, 2.45],
                [-0.45, 2.45]
              ].map(([a, b]) => [a, b]),
              -0.5,
              0.5,
              'slate',
              { ...F, pen: { ...MID, kind: 1 + (i % 7) } }
            )
          })
        )
        // the picture, on a face of its own because the cabinet is seen from the side it is not drawn on
        g.at(x, -0.1, z + q * 1.1, q > 0 ? 0 : Math.PI, () => {
          g.material('sign', () => g.quad(...box(-0.42, 0.42, 1.25, 1.95, 0.53), c, F))
          tube(g, box(-0.46, 0.46, 2.05, 2.4, 0.55), 1 + ((i * 3) % 7), { closed: true, w: 1.3, kind: i % 2 ? BLINK : WINK })
        })
      }
    }
    g.quad([x0, H + 1.6, z1], [x1, H + 1.6, z1], [x1, H + 1.6, z0], [x0, H + 1.6, z0], 'wall', { shard: 999, both: true, tone: 0.2 })
    for (let i = 0; i < 9; i++) {
      const x = lerp(x0 + 2, x1 - 2, i / 8)
      tube(
        g,
        [
          [x, H + 1.4, z0 + 0.5],
          [x, H + 1.4, z1 - 0.5]
        ],
        [PINK, CYAN, VIOLET][i % 3],
        { w: 2.4, kind: RUN }
      )
    }
    // two tables in the way
    for (const [x, z, yaw] of [
      [30, -5.2, 0.5],
      [39, -13.4, -0.4]
    ])
      g.at(x, -0.1, z, yaw, () =>
        g.object({ kind: 'wood', hp: 3, toss: true, name: 'pinball', score: 70 }, () => {
          g.at({ x: 0, y: 0.8, z: 0, pitch: 0.12 }, () => {
            g.box(0, 0, 0, 1.1, 0.35, 2.3, 'violet', { ...F, pen: MID })
            g.material('sign', () => g.quad([-0.48, 0.37, 1.1], [0.48, 0.37, 1.1], [0.48, 0.37, -1], [-0.48, 0.37, -1], 'cyan', F))
          })
          for (const [a, b] of [
            [-0.45, 0.95],
            [0.45, 0.95],
            [-0.45, -0.95],
            [0.45, -0.95]
          ])
            g.line([a, 0, b], [a, 0.9, b], MID)
          g.box(0, 1, -1.15, 1.1, 1.1, 0.25, 'pink', { ...F, pen: MID })
        })
      )
    // a joystick on the roof, for somebody bigger
    g.at(28, H + 1.6, -9.5, 0, () => {
      g.lathe(
        [
          [4.4, 0],
          [4.4, 1],
          [1.6, 1.5],
          [0.5, 1.8]
        ],
        'slate',
        { seg: 14, rings: [0, 1, 2], pen: OUT }
      )
      g.at({ x: 0, y: 1.4, z: 0, roll: -0.28 }, () => {
        g.tube(
          [
            [0, 0, 0],
            [0, 7.5, 0]
          ],
          0.42,
          'steel',
          { seg: 7, lines: 2, pen: MID }
        )
        g.material('lamp', () => g.blob(0, 8.6, 0, 2, 2, 2, 'red', { seg: 12, rough: 0 }))
        g.circle([0, 8.6, 0], 2.02, { axis: 'z', seg: 14, color: PINK, w: 2.6, rank: 0, over: 0 })
      })
      for (const [x, c, k] of [
        [8, 'yellow', YELLOW],
        [13, 'mint', MINT]
      ]) {
        g.material('lamp', () =>
          g.lathe(
            [
              [1.9, 0],
              [1.9, 0.9],
              [1.5, 1.2],
              [0.02, 1.3]
            ],
            c,
            { x, seg: 12, lines: false }
          )
        )
        g.circle([x, 0.95, 0], 1.95, { seg: 14, color: k, w: 2.4, rank: 0, over: 0, kind: BLINK })
      }
    })
  })
}
