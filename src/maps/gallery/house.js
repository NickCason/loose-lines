// The building itself: walls and doors, the stairs, the glass roof. What stands about in it is in things.js.
import { LEAP, LEVEL, PLACES, ROOMS, STAIRS } from './plan.js'
import { CHALK, column, FINE, frame, PEN, rule, side, THIN, wall } from './fabric.js'

/** Doorways: the middle of each, how wide and how high, and how much of the height is arch. */
const DOORS = [
  { x: 29, z: 24, w: 10.5, h: 8.4, arch: 2.6 },
  { x: -29, z: 24, w: 10.5, h: 8.4, arch: 2.6 },
  { x: 29, z: 4, w: 8, h: 6.4, arch: 1.8 },
  { x: -29, z: 4, w: 8, h: 6.4, arch: 1.8 },
  { x: 73, z: 19, w: 11, h: 8, arch: 2.4 },
  { x: -73, z: 19, w: 11, h: 8, arch: 2.4 },
  { x: 65, z: 10, w: 7.6, h: 6, arch: 1.6 },
  { x: -65, z: 10, w: 7.6, h: 6, arch: 1.6 },
  { x: 40, z: 19, w: 7.6, h: 6.2, arch: 1.8 },
  { x: -40, z: 19, w: 7.6, h: 6.2, arch: 1.8 }
]
/** The tall windows of the long corridor. Between them is the way to the studio. */
const WINDOWS = Array.from({ length: 16 }, (_, i) => -75 + i * 10)
  .filter((x) => Math.abs(x) > 14)
  .map((x) => ({ x, z: -34, w: 4.5, h: 7.9, arch: 2.1, y: 1, kind: 'window' }))
const CANVASES = PLACES.map((p) => ({ x: p.x, z: p.z, w: p.w, h: p.h, kind: 'canvas' })),
  OPENINGS = [...DOORS, ...WINDOWS, ...CANVASES]

/** One wall of a room from a to b (the room on the right), with every opening that lies in it. */
function between(w, a, b, y, { h, color, deep, plain }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / len,
    uz = (b[1] - a[1]) / len,
    open = []
  for (const o of OPENINGS) {
    const dx = o.x - (a[0] + b[0]) / 2,
      dz = o.z - (a[1] + b[1]) / 2,
      at = dx * ux + dz * uz,
      off = Math.abs(dx * uz - dz * ux)
    if (off < 1.3 && Math.abs(at) + o.w / 2 < len / 2 + 0.1) open.push({ ...o, at })
  }
  side(w, a, b, y, { h, color, open, deep, plain })
}
/** The four walls of a room, or those named: s n are the ends in z, e w in x. */
function walls(w, name, which = 'nesw', y = 0) {
  const r = ROOMS[name],
    o = { h: r.h, color: r.wall },
    W = {
      e: [
        [r.x0, r.z1],
        [r.x0, r.z0]
      ],
      s: [
        [r.x0, r.z0],
        [r.x1, r.z0]
      ],
      w: [
        [r.x1, r.z0],
        [r.x1, r.z1]
      ],
      n: [
        [r.x1, r.z1],
        [r.x0, r.z1]
      ]
    }
  for (const k of which) between(w, ...W[k], y, o)
}

/** The stairs, with a runner held down by brass rods, and a wall on either side to slide along. */
function stairs(w) {
  const g = w.s,
    { foot, top, half, lip } = STAIRS,
    n = 22,
    rise = (LEVEL + lip) / n,
    run = (foot - top) / n
  for (let k = 0; k < n; k += 2)
    g.object({ kind: 'stone', hp: Infinity, solid: false, detail: 0 }, () => {
      for (let i = k; i < k + 2; i++) {
        const z = foot - i * run,
          y = (i - 0.5) * rise, // wheels roll on the slope through the middle of the steps
          red = 3.1
        for (const [a, b, c] of [
          [-half, -red, 'marble'],
          [-red, red, 'red'],
          [red, half, 'marble']
        ]) {
          g.quad([a, y, z], [b, y, z], [b, y + rise, z], [a, y + rise, z], c, { shard: 7, tone: 0.3 })
          g.quad([a, y + rise, z], [b, y + rise, z], [b, y + rise, z - run], [a, y + rise, z - run], c, { shard: 7, tone: -0.12 })
        }
        rule(g, [-half, y + rise, z], [-red, y + rise, z], { ...THIN, rank: 1 })
        rule(g, [red, y + rise, z], [half, y + rise, z], { ...THIN, rank: 1 })
        if (i % 2) g.line([-red - 0.15, y + rise * 0.1, z + 0.05], [red + 0.15, y + rise * 0.1, z + 0.05], { ...THIN, color: 3, w: 0.8 })
      }
    })
  for (const s of [-1, 1]) {
    const x = s * (half + 1)
    // the wall beside the steps; what stops a car is as high as the wall is just there
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) / 5
      w.wall({ x, z: foot + (top - foot) * u, w: 1.9, d: (foot - top) / 5, y0: -2, y1: 1.15 + (LEVEL + lip - 0.2) * u })
    }
    g.object({ kind: 'stone', hp: Infinity, solid: false, detail: 0 }, () => {
      const A = [foot + 0.6, 0],
        prof = [
          [A[0], 0],
          [A[0], 1.1],
          [foot - 0.6, 1.2],
          [top, LEVEL + lip + 0.95],
          [top, 0]
        ]
      for (const q of [-0.95, 0.95])
        g.face(
          (q > 0 ? prof : [...prof].reverse()).map(([z, y]) => [x + q, y, z]),
          'stone',
          { shard: 5, tone: 0.05 }
        )
      for (let i = 0; i < 3; i++) {
        const [z0, y0] = prof[i],
          [z1, y1] = prof[i + 1]
        g.quad([x - 0.95, y0, z0], [x + 0.95, y0, z0], [x + 0.95, y1, z1], [x - 0.95, y1, z1], 'marble', { shard: 6, tone: -0.15 })
        for (const q of [-0.97, 0.97]) rule(g, [x + q, y0, z0], [x + q, y1, z1], { ...PEN, rank: 0, w: 1.9 })
      }
    })
    // a stone pencil sharpener where other museums have a lion
    g.at(x, 1.2, foot + 0.1, s * 0.12, () =>
      g.object({ kind: 'stone', hp: 13, name: 'stone lion, sort of', score: 90, drag: 0.1 }, () => {
        g.box(0, 0, 0, 1.9, 0.3, 2.3, 'marble', { shard: 3, pen: PEN })
        g.wonk({ h: 1.6, bulge: -0.12 }, () => g.box(0, 0.3, 0, 1.25, 1.35, 1.7, 'marble', { shard: 3, pen: PEN }))
        g.quad([-0.5, 1.66, -0.6], [0.5, 1.68, -0.62], [0.5, 1.95, 0.6], [-0.5, 1.93, 0.62], 'iron', { shard: 3, both: true })
        g.path(
          [
            [-0.5, 1.68, -0.6],
            [0.5, 1.7, -0.62],
            [0.5, 1.97, 0.6],
            [-0.5, 1.95, 0.62]
          ],
          { ...PEN, closed: true }
        )
        g.circle([0, 1.84, 0.1], 0.14, { ...THIN, seg: 7 })
        g.circle([0, 1, 0.87], 0.34, { axis: 'z', ...PEN, seg: 9 })
        g.circle([0, 1, 0.88], 0.2, { axis: 'z', ...THIN, seg: 8 })
      })
    )
  }
}

/** The edge of the upper floor over the great hall: a low wall, balusters that give way, and columns with a beam on them. */
function terrace(w) {
  const g = w.s
  for (const s of [-1, 1]) {
    g.at(s * 20, 0, -16, 0, () => wall(g, { len: 16, h: LEVEL, color: 0x8d8a93, deep: 2, plain: true, cornice: 0 }))
    for (let i = 0; i < 4; i++)
      g.at(s * (14 + i * 4), LEVEL, -16.9, 0, () =>
        g.object({ kind: 'stone', hp: 6.5, drag: 0.07, name: 'balustrade', score: 40, detail: 1, solid: { w: 3.9, d: 0.7 } }, () => {
          g.box(0, 0, 0, 3.95, 0.16, 0.62, 'marble', { shard: 4, pen: THIN })
          for (let k = 0; k < 6; k++)
            g.lathe(
              [
                [0.1, 0.16],
                [0.17, 0.36],
                [0.08, 0.66],
                [0.12, 0.8]
              ],
              'marble',
              { x: -1.65 + k * 0.66, seg: 5, rings: [1], pen: FINE }
            )
          g.box(0, 0.8, 0, 4, 0.18, 0.72, 'marble', { shard: 4, pen: PEN })
        })
      )
  }
  const X = [-27, -19.6, -12.2, 12.2, 19.6, 27],
    col = X.map((x) =>
      g.at(x, LEVEL, -17.3, 0, () =>
        g.object({ kind: 'stone', hp: 12, drag: 0.2, name: 'column', score: 120, solid: 'round' }, () => column(g, 7.4, 0.62))
      )
    )
  for (let i = 0; i < 5; i++) {
    const a = X[i],
      b = X[i + 1]
    g.at((a + b) / 2, LEVEL + 7.4, -17.3, 0, () =>
      g.object({ kind: 'stone', hp: 12, on: col[i], solid: false, score: 60 }, () => {
        g.box(0, 0, 0, b - a, 0.9, 1.5, 'stone', { shard: 5, skip: 'x+x-', pen: PEN })
        g.box(0, 0.9, 0, b - a, 0.34, 1.9, 'marble', { shard: 5, skip: 'x+x-y-', pen: PEN })
      })
    )
  }
}

/** An empty gold frame, standing at the top of the stairs. */
function emptyFrame(w) {
  const g = w.s
  g.at(LEAP.x, LEAP.y, LEAP.z, LEAP.yaw, () => {
    frame(g, LEAP.w, LEAP.h, 1, { f: 1.1 })
    g.at(0, 0, -0.1, Math.PI, () => frame(g, LEAP.w, LEAP.h, 1, { f: 1.1, crest: false }))
  })
}

/** Iron ribs and glazing bars. Nothing under a roof casts a shadow here: the moonlight on the floor is drawn by the floor itself. */
function roof(w) {
  const g = w.s,
    iron = { kind: 'metal', hp: Infinity, solid: false, moving: true },
    arch = (z, half, y, rise, n = 12) => {
      const P = Array.from({ length: n + 1 }, (_, i) => {
        const u = (i / n) * 2 - 1
        return [u * half, y + rise * Math.sqrt(Math.max(0, 1 - u * u * 0.98)), z]
      })
      g.tube(P, 0.2, 'iron', { seg: 4, cap: false, lines: 2, pen: { ...THIN, rank: 1, w: 1.3 } })
      return P
    }
  g.object(iron, () => {
    const ribs = []
    for (let z = -16; z <= 38; z += 9) ribs.push(arch(z, 28.4, 13, 7.6))
    for (let k = 0; k < ribs.length - 1; k++)
      for (let i = 1; i < 12; i++) g.line(ribs[k][i], ribs[k + 1][i], { ...THIN, rank: 1, over: 0.2, w: i % 3 ? 1 : 1.5 })
    // over the apse the ribs run together
    const A = [
      [-28, 38],
      [-19, 49],
      [-10, 60],
      [0, 60],
      [10, 60],
      [19, 49],
      [28, 38]
    ]
    A.forEach(([x, z]) => {
      const c = [0, 20.6, 38]
      g.path(
        [0, 0.25, 0.5, 0.75, 1].map((t) => [x + (c[0] - x) * t, 13 + 7.6 * Math.sqrt(1 - (1 - t) ** 2), z + (c[2] - z) * t]),
        { ...PEN, rank: 0, over: 0, w: 2 }
      )
    })
    for (const t of [0.3, 0.6]) {
      const y = 13 + 7.6 * Math.sqrt(1 - (1 - t) ** 2)
      g.path(
        A.map(([x, z]) => [x * (1 - t), y, z + (38 - z) * t]),
        { ...THIN, rank: 1, over: 0 }
      )
    }
  })
  // the side rooms have flat glass on beams
  for (const name of ['west', 'east', 'kitchen', 'shop', 'downWest', 'downEast', 'studio', 'corridor']) {
    const r = ROOMS[name],
      up = /corridor|studio/.test(name) ? LEVEL : 0,
      y = r.h + up + 0.1,
      long = r.x1 - r.x0 > r.z1 - r.z0
    g.object(iron, () => {
      const a0 = long ? r.x0 : r.z0,
        a1 = long ? r.x1 : r.z1,
        b0 = long ? r.z0 : r.x0,
        b1 = long ? r.z1 : r.x1,
        n = Math.max(2, Math.round((a1 - a0) / 9)),
        P = (a, b, h) => (long ? [a, h, b] : [b, h, a])
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n
        rule(g, P(a, b0, y), P(a, b1, y), { ...PEN, rank: 0, w: 2.2, go: 20 })
        rule(g, P(a, b0, y + 0.5), P(a, b1, y + 0.5), { ...THIN, rank: 1, go: 20 })
      }
      for (let k = 1; k < 5; k++)
        rule(g, P(a0, b0 + ((b1 - b0) * k) / 5, y + 0.5), P(a1, b0 + ((b1 - b0) * k) / 5, y + 0.5), { ...THIN, rank: 1, go: 20 })
    })
  }
}

export function house(w) {
  const g = w.s,
    H = ROOMS.hall,
    o = { h: H.h, color: H.wall },
    c = ROOMS.corridor,
    hall = [
      [
        [-28, 38],
        [-28, -16]
      ],
      [
        [28, -16],
        [28, 38]
      ],
      [
        [28, 38],
        [10, 60]
      ],
      [
        [10, 60],
        [-10, 60]
      ],
      [
        [-10, 60],
        [-28, 38]
      ]
    ]
  for (const [a, b] of hall) between(w, a, b, 0, o)
  for (const k of ['west', 'east']) walls(w, k)
  walls(w, 'kitchen')
  walls(w, 'shop')
  walls(w, 'downWest', 'we')
  walls(w, 'downEast', 'we')
  // the long corridor: open to the great hall in the middle, and to the two ways down at its ends
  const cor = { h: c.h, color: c.wall }
  between(w, [80, -34], [80, -18], LEVEL, cor)
  between(w, [-80, -18], [-80, -34], LEVEL, cor)
  between(w, [66, -18], [28, -18], LEVEL, cor)
  between(w, [-28, -18], [-66, -18], LEVEL, cor)
  between(w, [-80, -34], [-12, -34], LEVEL, cor)
  between(w, [12, -34], [80, -34], LEVEL, cor)
  walls(w, 'studio', 'esw', LEVEL)
  stairs(w)
  terrace(w)
  emptyFrame(w)
  roof(w)
  PLACES.forEach((p, i) => g.at(p.x, p.y, p.z, p.yaw, () => frame(g, p.w, p.h, i)))
  // moonlit glass in the windows
  for (const q of WINDOWS)
    g.at(q.x, LEVEL, q.z - 0.72, 0, () =>
      g.object({ kind: 'glass', hp: Infinity, solid: false, moving: true }, () => {
        g.material('window', () => g.quad([-2.25, 1, 0], [2.25, 1, 0], [2.25, q.h, 0], [-2.25, q.h, 0], 0x9fb4d8, { shard: 5 }))
        for (const x of [-0.75, 0.75]) g.line([x, 1, 0.06], [x, q.h - 0.2, 0.06], { ...PEN, over: 0 })
        for (let y = 2.7; y < 7; y += 1.7) g.line([-2.25, y, 0.06], [2.25, y, 0.06], { ...THIN, rank: 1, over: 0 })
        g.line([-2.1, 1.3, 0.09], [-0.9, 3.4, 0.09], { ...THIN, ...CHALK, w: 1.6 })
      })
    )
}
