// Doors in the middle of nowhere. One is as high as a house of thirteen floors, and the race begins in it.
import { beside } from './canyon.js'
import { mirrored } from './mirror.js'
import { casts, FINE, PEN, THIN } from './rock.js'
import { M, START } from './road.js'

const W = { shard: 999 }
/** A sunk panel: a frame of thin lines and a slightly darker field, on the face z, facing out (+1) or in (-1). */
function panel(g, x0, y0, x1, y1, z, out, k = 1) {
  const at = (x, y, d) => [x, y, z + out * d],
    e = 0.09 * Math.min(Math.abs(x1 - x0), y1 - y0) * k,
    q =
      out > 0
        ? [at(x0, y0, 0.02), at(x1, y0, 0.02), at(x1, y1, 0.02), at(x0, y1, 0.02)]
        : [at(x1, y0, 0.02), at(x0, y0, 0.02), at(x0, y1, 0.02), at(x1, y1, 0.02)]
  g.path([at(x0, y0, 0.03), at(x1, y0, 0.03), at(x1, y1, 0.03), at(x0, y1, 0.03)], { ...THIN, closed: true })
  g.path([at(x0 + e, y0 + e, 0.03), at(x1 - e, y0 + e, 0.03), at(x1 - e, y1 - e, 0.03), at(x0 + e, y1 - e, 0.03)], {
    ...FINE,
    closed: true
  })
  // the light falls into it from the left: one side and the lower edge are in the shade
  g.quad(...q, 'teal', W)
}
/** One wing, hinged at x = 0, reaching to x = w (either way), h high. */
function wing(g, w, h, t, color, { knob = 0.9 } = {}) {
  const x0 = Math.min(0, w),
    x1 = Math.max(0, w),
    q = Math.sign(w),
    L = x1 - x0
  g.box((x0 + x1) / 2, 0, 0, L, h, t, color, { shard: 999, skip: 'y-', pen: PEN })
  for (const out of [1, -1]) {
    const z = (out * t) / 2,
      a = L * 0.13
    for (const [b, c] of [
      [0.05, 0.3],
      [0.36, 0.6],
      [0.66, 0.94]
    ])
      panel(g, x0 + a, h * b, x1 - a, h * c, z, out)
    g.blob(w - q * a * 0.45, h * 0.33, z + out * knob, knob, knob, knob, 'saffron', { seg: 12, rough: 0 })
    g.lathe(
      [
        [knob * 0.4, 0],
        [knob * 0.4, 0.1]
      ],
      'saffron',
      { lines: false }
    )
  }
}
/** The frame round an opening w wide and h high: two posts, a beam, a ledge. a: how thick. */
function frame(g, w, h, a, d, color) {
  for (const q of [1, -1]) {
    g.box(q * (w / 2 + a / 2), -1.2, 0, a, h + 1.2, d, color, { shard: 999, skip: 'y-y+', pen: PEN })
    for (const z of [d / 2 + 0.02, -d / 2 - 0.02])
      for (const e of [0.24, 0.76]) g.line([q * (w / 2 + a * e), 0.4, z], [q * (w / 2 + a * e), h - 0.4, z], FINE)
    g.box(q * (w / 2 + a / 2), -1.2, 0, a * 1.3, 2.9, d * 1.25, color, { shard: 999, pen: THIN })
  }
  g.box(0, h, 0, w + a * 2, a, d, color, { shard: 999, skip: '', pen: PEN })
  g.box(0, h + a, 0, w + a * 2.7, a * 0.34, d * 1.4, color, { shard: 999, skip: '', pen: PEN })
  g.box(0, h + a * 1.34, 0, w + a * 2.2, a * 0.2, d * 1.15, color, { shard: 999, skip: '', pen: THIN })
}

/** Where the race begins: a door, open, and nothing round it. */
export function greatDoor(w) {
  const p = w.road.at(START, 0, {}),
    H = 37,
    half = p.w / 2 + 3.4,
    A = 3.6
  mirrored(w, (g) =>
    g.at(p.x, p.y, p.z, p.yaw + Math.PI, () => {
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'door', detail: 0 }, () => {
        frame(g, half * 2, H, A, 3, 'bone')
        g.text('NOT TO SCALE', 0, H + 1.05, 1.56, 1.6, { ...THIN, w: 1.3, rank: 1 })
      })
      // the two wings stand open, not quite alike
      for (const [q, turn] of [
        [1, 1.72],
        [-1, -1.86]
      ])
        g.at(q * half, 0, -1.2, turn, () =>
          g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'door', detail: 0 }, () => {
            wing(g, -q * (half - 0.4), H - 0.5, 1, 'turq')
            // and in the large one there is a small one, for people
            g.at(-q * half * 0.5, 0, 0, 0, () => {
              for (const out of [1, -1]) {
                const z = out * 0.56,
                  Q = [
                    [-0.6, 0, z],
                    [0.6, 0, z],
                    [0.6, 2.3, z],
                    [-0.6, 2.3, z]
                  ]
                g.quad(...(out > 0 ? Q : Q.reverse()), 'coral', W)
                g.path(Q, { ...THIN, closed: true })
              }
            })
          })
        )
    })
  )
  // what cars run into, and what the sun does
  const g = w.s
  for (const q of [1, -1]) {
    const at = w.road.at(START, q * (half + A / 2), {})
    w.wall({ x: at.x, z: at.z, w: A * 1.3, d: 3.8, yaw: at.yaw, y0: -2, y1: H })
    const a = [at.x, 0, at.z],
      b = [at.x, H + A, at.z]
    casts(g, [a, [a[0], (a[1] + b[1]) / 2, a[2]], b], 2)
    const e = w.road.at(START + half * 0.55, q * (half + 0.9), {})
    w.wall({ x: e.x, z: e.z, w: 2, d: half * 0.98, yaw: e.yaw, y0: -2, y1: H })
  }
  const l = w.road.at(START, half + A, {}),
    r = w.road.at(START, -half - A, {})
  casts(
    g,
    [
      [l.x, H + A, l.z],
      [r.x, H + A, r.z]
    ],
    2.4
  )
}

/** The others. Nobody knows what they were for; each stands exactly where it is of no use, except one. */
export function doors(w) {
  // behind this one it is night, and it saves the whole bend. Whoever drives through it lets the night out (src/ink/clear.js)
  door(w, NIGHT.x, NIGHT.z, NIGHT.yaw, { wide: 9, high: 14, night: true, color: 'lilac', open: 1.9 })
  w.cue('nightfall', { x: NIGHT.x, z: NIGHT.z, r: 6, speed: 4, sound: 'chime', pop: 'GOOD NIGHT' })
  mirrored(w, () => door(w, SALT.x, SALT.z, SALT.yaw, { wide: 3.4, high: 6.2, color: 'coral', open: 1.8, sink: 0 }))
  for (const [s, side, gap, o] of [
    [M.crest1 + 12, 1, 24, { color: 'saffron', turn: 0.5 }],
    [M.crest2 + 30, -1, 16, { color: 'coral', wide: 1.4, high: 3, turn: -0.4 }],
    [M.mouth + 10, 1, 20, { color: 'turq', wide: 3, high: 6.6, turn: 0.3, open: 0.4 }],
    [M.high + 40, -1, 19, { color: 'saffron', wide: 2.4, high: 5.2, turn: 0.2, open: 2.2 }]
  ]) {
    const p = beside(s, side, gap),
      c = beside(s, 0, 0)
    door(w, p.x, p.z, Math.atan2(c.x - p.x, c.z - p.z) + o.turn, o)
  }
}
/** Where the night is, and which way through it; and the door on the lake. */
export const NIGHT = { x: -262, z: 104, yaw: 0.22 },
  SALT = { x: 62, z: 36, yaw: 2.2 }

/** A door for one person or for a giant, standing in the sand. night: behind it there is another sky; it is thin as paper. */
function door(w, x, z, yaw, { wide = 2, high = 4.4, color = 'turq', open = 1.1, night = false, sink = 0.2 } = {}) {
  const a = 0.28 * Math.sqrt(wide)
  w.stand(
    x,
    z,
    yaw,
    (g) => {
      for (const q of [1, -1])
        g.at(q * (wide / 2 + a / 2), 0, 0, 0, () => {
          const p = g.xf([0, 0, 0])
          w.wall({ x: p[0], z: p[2], w: a, d: a * 0.9, yaw, y0: p[1] - 2, y1: p[1] + high })
        })
      g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'door', detail: 0 }, () => frame(g, wide, high, a, a * 0.9, 'bone'))
      g.at(wide / 2, 0, -a * 0.3, Math.PI - open, () =>
        g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'door', detail: 0 }, () =>
          wing(g, wide - 0.1, high - 0.2, a * 0.3, color, { knob: 0.05 * wide })
        )
      )
      if (night)
        g.object({ kind: 'paper', hp: 1, drag: 0.004, name: 'the night', score: 300, detail: 0, solid: { w: wide, d: 0.3, h: high } }, () =>
          g.material('lamp', () => {
            for (const q of [1, -1]) {
              const Q = [
                [-wide / 2, 0, 0],
                [wide / 2, 0, 0],
                [wide / 2, high, 0],
                [-wide / 2, high, 0]
              ]
              g.quad(...(q > 0 ? Q : Q.reverse()), 'night', { shard: wide / 7 })
            }
          })
        )
    },
    { sink }
  )
}
