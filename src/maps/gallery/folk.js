// The two who live here: the guard, who is asleep, and the hand that is drawing all this.
import { TAU } from '../../core/math.js'
import { FINE, PEN, THIN } from './fabric.js'
import { GUARD, SKY } from './plan.js'

const still = { hp: Infinity, solid: false, moving: true, detail: 0 }

/** A round man in a uniform. up: on his feet, hands on his hips; otherwise asleep in his chair. Head and body are objects of their own, so that the head can nod or shake. */
function body(g, up) {
  const cloth = 'navy',
    skin = 'skin',
    leg = (s) =>
      up
        ? [
            [s * 0.2, 0.08, 0],
            [s * 0.2, 0.55, 0.02],
            [s * 0.17, 1.05, 0]
          ]
        : [
            [s * 0.3, 0.08, 1.35],
            [s * 0.26, 0.55, 0.75],
            [s * 0.2, 0.75, 0.1]
          ],
    base = up ? 1.02 : 0.72
  for (const s of [-1, 1]) {
    g.tube(leg(s), [0.11, 0.13, 0.17], cloth, { seg: 6, pen: THIN })
    const [x, y, z] = leg(s)[0]
    g.blob(x + s * 0.03, y + 0.02, z + 0.12, 0.13, 0.1, 0.22, 'iron', { rough: 0, seg: 6 })
  }
  g.lathe(
    [
      [0.3, base],
      [0.47, base + 0.26],
      [0.45, base + 0.55],
      [0.28, base + 0.92],
      [0.12, base + 1.04]
    ],
    cloth,
    { seg: 10, rings: [1], pen: THIN }
  )
  g.path(
    [
      [0, base + 0.95, 0.24],
      [0.02, base + 0.5, 0.47],
      [0, base + 0.1, 0.42]
    ],
    PEN
  )
  for (let i = 0; i < 4; i++)
    g.circle([0.06, base + 0.22 + i * 0.19, 0.47 - Math.abs(i - 1) * 0.05], 0.035, { axis: 'z', seg: 5, color: 3, w: 2.4 })
  g.circle([0.24, base + 0.66, 0.34], 0.075, { axis: 'z', seg: 5, color: 3, w: 2.4 })
  for (const s of [-1, 1]) {
    const y = base + 0.86
    // hands on the hips, or folded on the belly
    if (up) {
      g.tube(
        [
          [s * 0.28, y, 0],
          [s * 0.72, y - 0.32, 0.02],
          [s * 0.42, y - 0.66, 0.16]
        ],
        [0.12, 0.1, 0.08],
        cloth,
        { seg: 6, pen: THIN }
      )
      g.blob(s * 0.4, y - 0.68, 0.2, 0.1, 0.09, 0.1, skin, { rough: 0, seg: 6 })
    } else {
      g.tube(
        [
          [s * 0.28, y, 0],
          [s * 0.5, y - 0.36, 0.2],
          [s * 0.08, y - 0.46, 0.5]
        ],
        [0.12, 0.11, 0.08],
        cloth,
        { seg: 6, pen: THIN }
      )
      g.blob(s * 0.05, y - 0.46 + s * 0.03, 0.54, 0.11, 0.08, 0.08, skin, { rough: 0, seg: 6 })
    }
  }
}
function head(g, up) {
  g.blob(0, 0.24, 0, 0.23, 0.26, 0.24, 'skin', { rough: 0.03, seg: 9 })
  g.blob(0, 0.2, 0.25, 0.065, 0.06, 0.08, 'rose', { rough: 0, seg: 6 })
  for (const s of [-1, 1]) {
    g.blob(s * 0.23, 0.22, 0, 0.04, 0.07, 0.05, 'skin', { rough: 0, seg: 5 })
    // a moustache with opinions
    g.path(
      [
        [0, 0.12, 0.26],
        [s * 0.1, 0.1, 0.27],
        [s * 0.2, 0.15, 0.22],
        [s * 0.26, 0.24, 0.17]
      ],
      { ...PEN, w: 4 }
    )
    if (up) {
      g.circle([s * 0.09, 0.29, 0.22], 0.05, { axis: 'z', seg: 7, ...PEN })
      g.circle([s * 0.09, 0.275, 0.245], 0.016, { axis: 'z', seg: 5, ...PEN, w: 3 })
      g.line([s * 0.03, 0.385, 0.23], [s * 0.17, 0.35, 0.2], { ...PEN, w: 2.6 })
    } else
      g.path(
        [
          [s * 0.04, 0.27, 0.24],
          [s * 0.09, 0.25, 0.24],
          [s * 0.15, 0.27, 0.21]
        ],
        PEN
      )
  }
  if (up)
    g.path(
      [
        [-0.07, 0.03, 0.22],
        [0, 0.055, 0.24],
        [0.07, 0.03, 0.22]
      ],
      PEN
    )
  const cap = () => {
    g.lathe(
      [
        [0.24, 0.38],
        [0.25, 0.46],
        [0.33, 0.56],
        [0.3, 0.61],
        [0.02, 0.63]
      ],
      'navy',
      { seg: 10, rings: [0, 1, 2], pen: PEN }
    )
    g.face(
      [
        [-0.17, 0.4, 0.19],
        [0.17, 0.4, 0.19],
        [0.11, 0.37, 0.4],
        [-0.11, 0.37, 0.4]
      ],
      'iron',
      { both: true }
    )
    g.circle([0, 0.5, 0.285], 0.05, { axis: 'z', seg: 6, color: 3, w: 2.6 })
  }
  up ? cap() : g.at({ x: 0, y: -0.06, z: 0.06, pitch: 0.24 }, cap)
}
export function guard(w) {
  const g = w.s,
    { x, z, yaw } = GUARD,
    k = 1.5,
    at = (fn) => w.stand(x, z, yaw, () => g.at({ x: 0, y: 0, z: 0, scale: k }, fn)),
    part = (key, y, dz, fn, p = {}) =>
      at(() =>
        g.at(0, y, dz, 0, () => {
          const id = g.object({ kind: 'cloth', ...still }, () => fn(g))
          w.mover(id, key, { p: { yaw, ...p }, always: true })
        })
      )
  // the chair, a lamp, a radio that plays very quietly
  at(() => {
    g.object({ kind: 'wood', hp: Infinity, solid: { w: 1.7, d: 1.5, h: 3, z: 0.2 } }, () => {
      g.box(0, 0.55, -0.05, 0.9, 0.09, 0.8, 'oak', { shard: 2, pen: PEN })
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1]
      ])
        g.line([a * 0.4, 0, b * 0.36 - 0.05], [a * 0.38, 0.55, b * 0.33 - 0.05], { ...PEN, w: 2.6 })
      g.box(0, 0.64, -0.46, 0.9, 1.1, 0.08, 'oak', { shard: 2, pen: PEN })
      for (let i = 0; i < 3; i++) g.line([-0.25 + i * 0.25, 0.7, -0.41], [-0.25 + i * 0.25, 1.66, -0.41], THIN)
    })
    g.at(1.35, 0, -0.15, 0, () => {
      const t = g.object({ kind: 'wood', hp: 6, name: 'little table', score: 30 }, () => {
        g.box(0, 0.7, 0, 1.1, 0.07, 0.8, 'oak', { shard: 2, pen: PEN })
        for (const [a, b] of [
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, -1]
        ])
          g.line([a * 0.48, 0, b * 0.34], [a * 0.46, 0.7, b * 0.32], { ...PEN, w: 2 })
      })
      g.at(0.25, 0.77, -0.1, 0, () =>
        g.object({ kind: 'metal', hp: 2, on: t, name: 'lamp', score: 20 }, () => {
          g.lathe(
            [
              [0.17, 0],
              [0.14, 0.05]
            ],
            'brass',
            { seg: 7, pen: THIN }
          )
          g.path(
            [
              [0, 0.04, 0],
              [0.1, 0.38, 0],
              [-0.08, 0.62, 0.05]
            ],
            { ...PEN, w: 2.4 }
          )
          g.lathe(
            [
              [0.24, 0.5],
              [0.09, 0.72]
            ],
            'green',
            { x: -0.14, z: 0.06, seg: 8, rings: [0, 1], pen: PEN }
          )
          g.material('lamp', () =>
            g.lathe(
              [
                [0.02, 0.49],
                [0.22, 0.5]
              ],
              0xffe2a4,
              { x: -0.14, z: 0.06, seg: 8, lines: false }
            )
          )
        })
      )
      g.at(-0.28, 0.77, 0.08, 0.3, () =>
        g.object({ kind: 'wood', toss: true, hp: 1, on: t, name: 'radio', score: 20 }, () => {
          g.box(0, 0, 0, 0.46, 0.28, 0.18, 'red', { shard: 2, pen: PEN })
          g.circle([-0.1, 0.14, 0.1], 0.08, { axis: 'z', seg: 7, ...THIN })
          g.line([0.18, 0.28, 0], [0.36, 0.75, -0.05], THIN)
        })
      )
    })
  })
  part('asleep', 0, 0, (g) => body(g, false), { nod: 0 })
  part('asleep', 1.72, 0.12, (g) => head(g, false), { nod: 1 })
  part('awake', 0, 1.05, (g) => body(g, true), { shake: 0 })
  part('awake', 2.06, 1.05, (g) => head(g, true), { shake: 1 })
  for (let i = 0; i < 3; i++) part('snore', 2.3, 0.3, (g) => g.text('Z', 0, 0, 0, 0.3 + i * 0.12, { color: 5, w: 3, rank: 0 }), { i })
}

/** The hand. It comes in through the hole in the glass roof (SKY) and holds a pencil nine metres long; the point of the pencil is where it is drawn standing, on the floor below the hole. */
export function hand(w) {
  const g = w.s,
    { x, z, y } = SKY,
    d = [-0.42, 0.82, 0.385],
    on = (s, ox = 0, oy = 0, oz = 0) => [d[0] * s + ox, d[1] * s + oy, d[2] * s + oz]
  g.at(x, 0, z, 0, () => {
    const pencil = g.object({ kind: 'wood', ...still }, () => {
        g.at({ x: 0, y: 0, z: 0, yaw: Math.atan2(d[0], d[2]), pitch: Math.acos(d[1]) }, () => {
          const hex = (r, y0, y1, c, o) =>
            g.prism(
              Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6) * r, Math.sin((i * TAU) / 6) * r]),
              y0,
              y1,
              c,
              { shard: 4, cap: false, pen: PEN, ...o }
            )
          g.lathe(
            [
              [0.02, 0],
              [0.13, 0.42]
            ],
            'iron',
            { seg: 6, rings: [1], pen: THIN }
          )
          g.lathe(
            [
              [0.13, 0.42],
              [0.4, 1.35]
            ],
            'cream',
            { seg: 6, rings: [], pen: THIN }
          )
          hex(0.4, 1.35, 8.4, 'gold')
          hex(0.42, 8.4, 9, 'stone')
          g.lathe(
            [
              [0.4, 9],
              [0.4, 9.7],
              [0.3, 9.85],
              [0, 9.88]
            ],
            'rose',
            { seg: 8, rings: [1], pen: PEN }
          )
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6
            g.path(
              [
                [Math.cos(a) * 0.4, 1.35, Math.sin(a) * 0.4],
                [Math.cos(a + TAU / 12) * 0.34, 1.15, Math.sin(a + TAU / 12) * 0.34],
                [Math.cos(a + TAU / 6) * 0.4, 1.35, Math.sin(a + TAU / 6) * 0.4]
              ],
              THIN
            )
          }
          g.at(0, 5.6, 0.36, 0, () =>
            g.at({ x: 0, y: 0, z: 0, roll: Math.PI / 2 }, () => g.text('NOT TO SCALE', 0, -0.13, 0.03, 0.34, { ...PEN, w: 2 }))
          )
        })
      }),
      fist = g.object({ kind: 'cloth', ...still }, () => {
        const f = (pts, r, o) => g.tube(pts, r, 'skin', { seg: 7, pen: PEN, lines: 2, ...o }),
          tip = ([a, b, c], r) => g.blob(a, b, c, r, r * 1.05, r, 'skin', { rough: 0, seg: 7 })
        g.blob(0.75, 5.7, -0.55, 1.35, 1.55, 1.05, 'skin', { rough: 0.05, seg: 10 })
        g.tube(
          [
            [0.75, 6.2, -0.6],
            [0.62, 7.6, -0.6],
            [0.55, 9, -0.55]
          ],
          [1.05, 0.82, 0.86],
          'skin',
          { seg: 9, pen: PEN, lines: 3, cap: false }
        )
        // forefinger along the pencil, thumb against it, the others tucked away under it
        const a = on(2.7, -0.3, 0.42, 0.2),
          b = on(2.75, 0.5, 0.05, 0.42),
          c = on(2.6, 0.18, -0.2, -0.45)
        f([[0.1, 6.3, 0.35], [-1.2, 5.6, 1.35], [-1.6, 4.1, 1.7], a], [0.5, 0.44, 0.38, 0.3])
        tip(a, 0.3)
        f([[1.3, 5.3, 0.4], [0.9, 4.1, 1.3], [0.05, 3.2, 1.6], b], [0.55, 0.48, 0.42, 0.34])
        tip(b, 0.34)
        f([[0.3, 5.4, -0.2], [-0.9, 4.4, 0.3], [-1.15, 3.2, 0.5], c], [0.48, 0.42, 0.36, 0.3])
        tip(c, 0.3)
        f(
          [
            [0.7, 4.9, -0.6],
            [-0.4, 3.7, -0.25],
            [-0.35, 2.9, 0.3],
            [0.25, 2.9, 0.4]
          ],
          [0.46, 0.4, 0.34, 0.28]
        )
        f(
          [
            [1.2, 4.7, -0.9],
            [0.35, 3.4, -0.75],
            [0.35, 2.7, -0.2],
            [0.85, 2.8, 0]
          ],
          [0.4, 0.34, 0.3, 0.24]
        )
        // knuckles, nails, and the ink that never quite washes off
        for (const [u, v, q] of [
          [-1.24, 5.66, 1.72],
          [-0.92, 4.45, 0.74],
          [0.95, 4.2, 1.78]
        ])
          for (let i = 0; i < 3; i++)
            g.path(
              [
                [u - 0.2, v + i * 0.13, q],
                [u, v + 0.05 + i * 0.13, q + 0.06],
                [u + 0.2, v + i * 0.13, q]
              ],
              THIN
            )
        g.path(
          [
            [a[0] - 0.16, a[1] - 0.05, a[2] + 0.28],
            [a[0], a[1] - 0.22, a[2] + 0.3],
            [a[0] + 0.16, a[1] - 0.05, a[2] + 0.28],
            [a[0], a[1] + 0.2, a[2] + 0.3]
          ],
          { ...PEN, closed: true }
        )
        for (let i = 0; i < 9; i++)
          g.line([1.2 + 0.09 * i, 6.7 - 0.2 * i, 0.44 - 0.07 * i], [1.55 + 0.05 * i, 6.2 - 0.2 * i, 0.2 - 0.08 * i], FINE)
      }),
      sleeve = g.object({ kind: 'cloth', ...still }, () => {
        g.lathe(
          [
            [1.16, 8.3],
            [1.22, 9.5]
          ],
          'white',
          { x: 0.55, z: -0.55, seg: 12, rings: [0, 1], pen: { ...PEN, w: 2 } }
        )
        g.circle([0.55, 8.9, 0.68], 0.13, { axis: 'z', seg: 8, ...PEN })
        g.lathe(
          [
            [1.3, 9.2],
            [1.42, 9.35],
            [1.5, 14],
            [1.75, 22],
            [2.1, 46]
          ],
          'navy',
          { x: 0.55, z: -0.55, seg: 12, rings: [0, 1], pen: { ...PEN, w: 2.2 } }
        )
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9
          g.path(
            [
              [0.55 + Math.sin(a) * 1.46, 10.4 + i * 1.3, -0.55 + Math.cos(a) * 1.46],
              [0.55 + Math.sin(a + 0.5) * 1.5, 10.1 + i * 1.3, -0.55 + Math.cos(a + 0.5) * 1.5],
              [0.55 + Math.sin(a + 1.1) * 1.52, 10.7 + i * 1.3, -0.55 + Math.cos(a + 1.1) * 1.52]
            ],
            PEN
          )
        }
      })
    w.mover([pencil, fist, sleeve], 'hand', { pivot: [x, y, z], p: { x, z, lift: 0 }, always: true })
  })
}
