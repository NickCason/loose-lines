// Panel 3. The museum, after closing time: a burglar on a rope, a guard asleep, a row of armour waiting for somebody to touch the first one, and the road goes through the dinosaur.
import { STUFF } from '../../ink/dots.js'
import { balloon, black, BOTH, caption, card, disc, flat, letters, mv, ONE, outline, rect, shape, star } from './brush.js'
import { cape } from './folk.js'
import { paint } from './frames.js'
import { mix, CYAN, NAVY, RED, STEEL, WHITE, YEL, LOOKS } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
const LILAC = mix(1, 1, 0),
  BONE = mix(0, 0, 1),
  GOLD = mix(0, 1, 3)

const column = (g, h = 17, r = 0.95) =>
  g.object({ kind: 'stone', hp: 10, drag: 0.09, name: 'COLUMN', solid: { w: r * 2.2, d: r * 2.2, x: 0, z: 0, y: 0, h }, detail: 0 }, () => {
    g.box(0, 0, 0, r * 2.7, 0.55, r * 2.7, WHITE, { shard: 9, pen: { w: 2.6, rank: 0 } })
    g.lathe(
      [
        [r * 1.16, 0.55],
        [r * 1.16, 0.95],
        [r, 1.05],
        [r * 0.86, h - 1.3],
        [r * 1.25, h - 0.5]
      ],
      WHITE,
      { seg: 14, rings: [1, 3, 4], pen: { w: 2.2 } }
    )
    g.box(0, h - 0.5, 0, r * 2.9, 0.7, r * 2.9, WHITE, { shard: 9, pen: { w: 2.6, rank: 0 }, skip: '' })
    for (let i = 0; i < 4; i++) {
      const a = -0.75 + i * 0.5
      g.line([Math.sin(a) * r * 1.01, 1.2, Math.cos(a) * r * 1.01], [Math.sin(a) * r * 0.88, h - 1.4, Math.cos(a) * r * 0.88], {
        w: 1.6,
        rank: 2,
        over: 0
      })
    }
  })
/** Something old on something square. */
const urn = (g, r, k) => {
  const foot = g.object({ kind: 'stone', hp: 6, drag: 0.04, name: 'PLINTH' }, () => {
    g.box(0, 0, 0, 1.5, 1.5, 1.5, WHITE, { shard: 9, pen: { w: 2.4, rank: 0 } })
    g.at(0, 0.45, 0.78, 0, () => caption(g, [r.pick(['OLD', 'OLDER', 'FAKE', '£4', 'DITTO'])], 0.3, { color: WHITE, pad: 0.7, pen: 1.8 }))
  })
  g.object({ kind: 'glass', hp: 1, on: foot, solid: false, name: 'VASE (PRICELESS)', score: 90 }, () => {
    const P = [
      [
        [0.3, 1.5],
        [0.62, 1.9],
        [0.7, 2.5],
        [0.36, 3.1],
        [0.34, 3.5],
        [0.5, 3.7]
      ],
      [
        [0.42, 1.5],
        [0.75, 2.3],
        [0.55, 2.9],
        [0.22, 3.2],
        [0.25, 4],
        [0.4, 4.2]
      ],
      [
        [0.5, 1.5],
        [0.85, 1.9],
        [0.82, 2.5],
        [0.6, 2.8],
        [0.68, 2.95]
      ]
    ][k % 3]
    g.lathe(P, [CYAN, RED, GOLD][k % 3], { seg: 14, rings: [1, 2, P.length - 1], pen: { w: 2 } })
    black(g, () =>
      g.lathe(
        [
          [P[1][0] * 1.01, P[1][1]],
          [P[1][0] * 1.02, P[1][1] + 0.16]
        ],
        0,
        { seg: 14, lines: false }
      )
    )
  })
}
/** A suit of armour that has been standing up for five hundred years. */
const armour = (g) =>
  g.material(STUFF.chrome, () => {
    for (const q of [-1, 1]) {
      g.tube(
        [
          [q * 0.34, 0, 0],
          [q * 0.36, 1.05, 0.05],
          [q * 0.3, 2.05, 0]
        ],
        [0.2, 0.24, 0.3],
        STEEL,
        { seg: 8, lines: 0 }
      )
      g.box(q * 0.34, 0, 0.16, 0.3, 0.2, 0.62, STEEL, { shard: 9, pen: { w: 1.6 } })
      g.blob(q * 0.82, 3.1, 0, 0.36, 0.34, 0.36, STEEL, { seg: 8, rough: 0 })
      g.tube(
        [
          [q * 0.84, 3.1, 0],
          [q * 0.96, 2.4, 0.1],
          [q * 0.62, 1.9, 0.5]
        ],
        [0.2, 0.19, 0.16],
        STEEL,
        { seg: 7, lines: 0 }
      )
    }
    g.lathe(
      [
        [0.45, 1.85],
        [0.62, 2.4],
        [0.7, 3],
        [0.3, 3.36]
      ],
      STEEL,
      { seg: 12, rings: [0, 1], pen: { w: 2 } }
    )
    g.lathe(
      [
        [0.3, 3.36],
        [0.36, 3.7],
        [0.33, 4.05],
        [0, 4.3]
      ],
      STEEL,
      { seg: 12, rings: [1], pen: { w: 2 } }
    )
    black(g, () => g.box(0, 3.78, 0.26, 0.44, 0.08, 0.2, 0, { shard: 9, lines: false }))
    g.path(
      [
        [0, 4.3, 0],
        [-0.1, 4.8, -0.2],
        [0, 4.7, -0.6],
        [0.05, 4.2, -0.75]
      ],
      { w: 5, rank: 0 }
    )
    g.line([-0.62, 0, 0.62], [-0.62, 5.6, 0.62], { w: 3.4, rank: 0, over: 0 })
    g.material(STUFF.card, () =>
      g.face(
        [
          [-1.1, 4.5, 0.62],
          [-0.62, 4.3, 0.64],
          [-0.62, 5.4, 0.64],
          [-1.2, 5.3, 0.62]
        ],
        RED,
        BOTH
      )
    )
  })
/** The way in is under the chin. Local: the animal stands along Z, its head at the front; the road runs through it. */
function dinosaur(w) {
  const g = w.s,
    s0 = M.ribs - 1
  w.onRoad(s0, 0, () => {
    const bone = (pts, r, o = {}) => g.tube(pts, r, BONE, { seg: 8, lines: 0, ...o }),
      top = (z) => 9.4 + Math.sin((z / 24) * Math.PI) * 2.4
    // the back and the neck are not a thing that can break, and throw no shadow
    {
      for (let i = 0; i < 13; i++) {
        const z = i * 1.95
        g.blob(0, top(z), z, 0.85, 0.72, 0.8, BONE, { seg: 9, rough: 0.06 })
        g.face(
          [
            [0, top(z) + 0.5, z - 0.4],
            [0, top(z) + 1.9, z - 0.1],
            [0, top(z) + 0.5, z + 0.5]
          ],
          BONE,
          BOTH
        )
        g.path(
          [
            [0, top(z) + 0.5, z - 0.4],
            [0, top(z) + 1.9, z - 0.1],
            [0, top(z) + 0.5, z + 0.5]
          ],
          { w: 2.4, rank: 0 }
        )
      }
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        g.blob(0, 9.2 + t * 3.4, -1.4 - t * 6.4, 0.72 - t * 0.12, 0.62, 0.72, BONE, { seg: 8, rough: 0.06 })
      }
    }
    // every rib throws a stripe of shadow across the carpet: the shadow the kit would give it is that of a solid block, and all of them together are a black hole
    const [lx, ly, lz] = LOOKS.museum.sun,
      { yaw } = w.road.at(s0, 0, {}),
      ax = (lz * Math.sin(yaw) - lx * Math.cos(yaw)) / ly,
      az = -(lx * Math.sin(yaw) + lz * Math.cos(yaw)) / ly,
      stripe = (P, h) => {
        const Q = P.map(([x, y, z]) => [x + Math.max(0, y) * ax, z + Math.max(0, y) * az]),
          E = Q.map(([x, z], i) => {
            const a = Q[Math.max(0, i - 1)],
              b = Q[Math.min(Q.length - 1, i + 1)],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
              n = [((b[1] - a[1]) / l) * h, (-(b[0] - a[0]) / l) * h]
            return [
              [x + n[0], 0.05, z + n[1]],
              [x - n[0], 0.05, z - n[1]]
            ]
          })
        for (let i = 1; i < E.length; i++) g.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], 0, BOTH)
      }
    for (let i = 1; i < 11; i++) {
      const z = i * 2.05,
        k = 0.82 + 0.18 * Math.sin((i / 10) * Math.PI)
      for (const q of [-1, 1])
        g.object(
          { kind: 'stone', hp: 8, drag: 0.03, name: 'RIB', solid: { w: 1, d: 0.9, x: q * 11.2, z, y: 0, h: 3 }, detail: 0, shade: false },
          () => {
            const P = []
            for (let j = 0; j <= 7; j++) {
              const a = (j / 7) * 2.05
              P.push([
                q * Math.sin(a) * 12.6 * k * (1 - (0.06 * j) / 7),
                top(z) - (1 - Math.cos(a)) * (top(z) / 1.46),
                z + Math.sin(a) * 0.9
              ])
            }
            bone(P, [0.3, 0.42, 0.44, 0.42, 0.38, 0.34, 0.3, 0.24])
            black(g, () => stripe(P, 0.36))
          }
        )
    }
    // the skull looks down at whoever is coming; the jaw is loose
    g.at({ x: 0, y: 12.4, z: -9.2, pitch: -0.32, yaw: Math.PI }, () => {
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'SKULL', detail: 0 }, () => {
        g.blob(0, 0.9, -0.4, 2, 1.7, 2, BONE, { seg: 13, rough: 0.05 })
        g.blob(0, 0.35, 2.4, 1.35, 0.95, 2.6, BONE, { seg: 12, rough: 0.05 })
        black(g, () => {
          for (const q of [-1, 1]) {
            g.blob(q * 1.45, 1.2, 0.5, 0.62, 0.72, 0.6, 0, { seg: 9, rough: 0 })
            g.blob(q * 0.55, 0.95, 4.35, 0.24, 0.26, 0.3, 0, { seg: 7, rough: 0 })
          }
        })
        for (let i = 0; i < 9; i++)
          for (const q of [-1, 1]) {
            const z = 1 + i * 0.42,
              x = q * (1.32 - i * 0.05)
            g.face(
              [
                [x, -0.2, z],
                [x, -0.2, z + 0.4],
                [x * 0.98, -1, z + 0.2]
              ],
              WHITE,
              BOTH
            )
            g.path(
              [
                [x, -0.2, z],
                [x * 0.98, -1, z + 0.2],
                [x, -0.2, z + 0.4]
              ],
              { w: 1.8, rank: 1, over: 0 }
            )
          }
      })
      const jaw = mv(
          g,
          'stone',
          'JAW',
          () => {
            g.blob(0, -1.5, 1.6, 1.25, 0.5, 2.7, BONE, { seg: 12, rough: 0.05 })
            for (let i = 0; i < 7; i++)
              for (const q of [-1, 1])
                g.face(
                  [
                    [q * 1.05, -1.3, 1 + i * 0.45],
                    [q * 1.05, -1.3, 1.4 + i * 0.45],
                    [q, -0.7, 1.2 + i * 0.45]
                  ],
                  WHITE,
                  BOTH
                )
          },
          { hp: Infinity }
        ),
        a = g.xf([0, 0, 0]),
        b = g.xf([1, 0, 0]),
        p = w.road.at(s0 - 13, 0, {})
      w.mover(jaw, 'jaw', {
        pivot: g.xf([0, -0.6, -0.9]),
        p: { n: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] },
        range: 150,
        trigger: { x: p.x, z: p.z, r: 13, speed: 7, again: 8, sound: 'monster', any: true }
      })
    })
  })
}
/** Dominoes, and what they lead to. */
function heist(w) {
  const g = w.s,
    q = w.road.at(M.gallery - 24, 0, {}),
    // set off by whoever comes into the hall, so that the last of them fall where he can see it, and the egg is on its way when he gets there
    start = { x: q.x, z: q.z, r: 12, speed: 9, again: 24 },
    bust = w.road.at(M.gallery + 15, 10, {}),
    hush = [{ after: 1.05, x: bust.x, z: bust.z, sound: 'shush' }], // SHHHHH! (people.js), and then the glass breaks
    n = 9,
    row = Array.from({ length: n }, (_, i) => at(189 - i * 3, 4.6))
  row.forEach(([x, z], i) =>
    w.stand(x, z, Math.PI, () => {
      const id = mv(g, 'metal', 'ARMOUR', () => armour(g), { hp: 6 })
      w.mover(id, 'topple', {
        pivot: [x, w.ground(x, z), z],
        p: { n: [0, 0, -1], k: i === n - 1 ? 1.38 : 1.16, t0: 0.25 + i * 0.12, T: 0.42 },
        trigger: i ? start : { ...start, sound: 'clatter', after: 0.6, pop: 'DOMINOES', score: 80, then: hush },
        hit: { r: 0.8, h: 4, hp: 5, kind: 'metal' },
        range: 120
      })
    })
  )
  // the glass case at the end of the row, and the second largest egg in the world
  const [cx, cz] = at(156.4, 6.4)
  w.stand(cx, cz, Math.PI, () => {
    g.object({ kind: 'stone', hp: 9, name: 'PLINTH', drag: 0.08 }, () => {
      g.box(0, 0, 0, 6, 1.2, 6, WHITE, { shard: 3, pen: { w: 3, rank: 0 } })
      g.at(0, 0.12, 3.05, 0, () => caption(g, ['SECOND LARGEST EGG IN THE WORLD'], 0.34, { color: WHITE, pen: 1.8 }))
    })
    g.object({ kind: 'glass', hp: 3, drag: 0.02, name: 'GLASS CASE', score: 120, shard: 1.1 }, () => {
      const e = { w: 2.6, rank: 0, over: 0 }
      for (const a of [0, 1, 2, 3])
        g.at(0, 1.2, 0, (a * Math.PI) / 2, () => {
          g.line([-2.6, 0, 2.6], [-2.6, 7, 2.6], e)
          g.line([-2.6, 7, 2.6], [2.6, 7, 2.6], e)
          card(g, () => {
            g.quad([-2.2, 1.6, 2.62], [-1.7, 1.6, 2.62], [0.2, 5.8, 2.62], [-0.3, 5.8, 2.62], WHITE, { shard: 1 })
            g.quad([-1.3, 1.6, 2.62], [-1.15, 1.6, 2.62], [0.75, 5.8, 2.62], [0.6, 5.8, 2.62], WHITE, { shard: 1 })
          })
        })
    })
    const y = 1.2,
      p0 = g.xf([0, y + 2.6, 0]),
      egg = mv(
        g,
        'glass',
        'EGG',
        () => {
          g.lathe(
            [
              [0.02, y],
              [1.3, y + 0.35],
              [2, y + 1.7],
              [1.86, y + 3],
              [1.1, y + 4.5],
              [0.02, y + 5.1]
            ],
            BONE,
            { seg: 16, rings: [], pen: { w: 2 } }
          )
          for (const [a, h, k] of [
            [0.3, 1.6, 0.4],
            [-0.5, 2.6, 0.32],
            [0.9, 3, 0.36],
            [2.2, 2, 0.4],
            [3.4, 2.7, 0.34],
            [-1.6, 1.7, 0.38]
          ])
            g.at({ x: Math.sin(a) * 1.96, y: y + h, z: Math.cos(a) * 1.96, yaw: a }, () =>
              card(g, () => g.blob(0, 0, 0, k, k * 1.2, 0.08, LILAC, { seg: 8, rough: 0.1 }))
            )
        },
        { hp: 6 }
      ),
      // round the column, and off to the feet of the dinosaur
      to = w.road.at(M.ribs - 11, -12, {}),
      d = [to.x - p0[0], to.z - p0[2]],
      l = Math.hypot(...d),
      roll = { to: d, arc: [(-d[1] / l) * 4.6, (d[0] / l) * 4.6], t0: 1.75, T: 1.5, r: 2 }
    w.mover(egg, 'egg', {
      pivot: p0,
      p: roll,
      trigger: { ...start, blast: { x: cx, z: cz, y: w.ground(cx, cz) + 2, r: 3.4, power: 5, after: 1.65 } },
      hit: { r: 1.7, h: 3, hp: 9, kind: 'glass' },
      range: 150
    })
    // to be read from the last bend before the dinosaur, whose jaw drops a moment later
    const eye = w.road.at(M.hall2 + 2, 0, {})
    g.at({ x: 0, y: 6.4, z: 0, yaw: Math.atan2(eye.x - to.x, eye.z - to.z) - Math.PI }, () => {
      const id = mv(g, 'paper', 'MUM?', () => balloon(g, ['MUM?'], 1.3, { tail: [-1, -1.8] }), { hp: Infinity }),
        p1 = g.xf([0, 0, 0])
      w.mover(id, 'mum', { pivot: p1, p: { ...roll, says: 2.4 }, trigger: { ...start, after: 2.5, sound: 'peep' } })
    })
  })
}
/** The burglar: Sock Malone, who never could afford a proper mask. Three times life size, hanging by his knees. */
function burglar(w) {
  const g = w.s,
    [x, z] = at(180, -26)
  g.at(x, 40, z, 0, () => {
    const id = mv(
        g,
        'cloth',
        'SOCK MALONE',
        () => {
          g.line([0, 0, 0], [0, -27, 0], { w: 3.4, rank: 0, over: 0 })
          g.at({ x: 0, y: -21, z: 0, scale: 3.1, roll: Math.PI, yaw: 0.5 }, () => {
            g.lathe(
              [
                [0.17, 0.95],
                [0.2, 1.2],
                [0.19, 1.38],
                [0.08, 1.46]
              ],
              WHITE,
              { seg: 10, rings: [], pen: { w: 2 } }
            )
            black(g, () => {
              for (let i = 0; i < 4; i++)
                g.lathe(
                  [
                    [0.2, 1 + i * 0.1],
                    [0.205, 1.045 + i * 0.1]
                  ],
                  0,
                  { seg: 10, lines: false }
                )
            })
            g.blob(0, 1.62, 0, 0.13, 0.16, 0.14, mix(0, 1, 2), { seg: 10, rough: 0.02 })
            g.tube(
              [
                [0, 1.72, 0],
                [0.05, 1.86, 0],
                [0.2, 1.92, 0.02]
              ],
              [0.09, 0.07, 0.05],
              mix(0, 1, 2),
              { seg: 7, lines: 0 }
            )
            black(g, () => {
              for (const q of [-1, 1]) g.blob(q * 0.05, 1.62, 0.125, 0.026, 0.032, 0.02, 0, { seg: 6, rough: 0 })
            })
            for (const q of [-1, 1]) {
              g.tube(
                [
                  [q * 0.1, 0.95, 0],
                  [q * 0.13, 0.55, 0.24],
                  [q * 0.04, 0.5, -0.12]
                ],
                [0.09, 0.08, 0.06],
                NAVY,
                { seg: 7, lines: 0 }
              )
              g.tube(
                [
                  [q * 0.2, 1.38, 0],
                  [q * 0.36, 1.62, 0.1],
                  [q * 0.3, 1.95, 0.12]
                ],
                [0.06, 0.055, 0.05],
                WHITE,
                { seg: 7, lines: 0 }
              )
              g.blob(q * 0.3, 2.0, 0.12, 0.06, 0.07, 0.06, mix(0, 1, 1), { seg: 6 })
            }
            g.blob(0.42, 2.2, 0.12, 0.2, 0.24, 0.2, WHITE, { seg: 9, rough: 0.06 })
            g.at({ x: 0.42, y: 2.2, z: 0.12, roll: Math.PI }, () => letters(g, '$', 0, -0.06, 0.21, 0.14, { w: 2, rank: 1 }))
          })
        },
        { hp: Infinity }
      ),
      p = g.xf([0, 0, 0])
    w.mover(id, 'swing', {
      pivot: p,
      p: { n: [0.3, 0, 1], a: 0.05, w: 0.9, k: 0.16 },
      range: 170,
      trigger: { x: x, z: z + 14, r: 18, speed: 8, again: 9, sound: 'creak' }
    })
  })
}
export function museum(w) {
  const g = w.s,
    r = w.r.fork('museum')
  // ---- the walls: tall arches with the night in them, and paintings
  const art = [
    (g) => {
      flat(g, () => rect(g, -5, 0, 5, 7, 0.1, CYAN))
      shape(
        g,
        [
          [-5, 0],
          [5, 0],
          [5, 2.4],
          [-5, 1.6]
        ],
        0.13,
        YEL,
        { w: 2 }
      )
      shape(
        g,
        [
          [-3.4, 1.4],
          [-2.6, 2.6],
          [0.6, 3],
          [1.8, 2.2],
          [3.6, 2.1],
          [3.6, 1.1],
          [-3, 0.9]
        ],
        0.16,
        RED,
        { w: 3 }
      )
    },
    (g) => {
      black(g, () => rect(g, -4, 0, 4, 7, 0.1, 0))
      card(g, () => {
        for (const q of [-0.6, 0.6])
          g.face(
            disc(q, 3.6, 0.32, 9).map(([x, y]) => [x, y, 0.14]),
            YEL,
            ONE
          )
      })
    },
    (g) => {
      flat(g, () => rect(g, -3.4, 0, 3.4, 8, 0.1, mix(0, 1, 0)))
      shape(
        g,
        disc(0, 3.4, 2, 18).map(([x, y]) => [x * 0.86, y * 1.25 - 0.6]),
        0.13,
        BONE,
        { w: 3 }
      )
      black(g, () =>
        g.face(
          [
            [-1.7, 3, 0.18],
            [0, 3.5, 0.18],
            [1.7, 3, 0.18],
            [1.2, 2.6, 0.18],
            [0, 3, 0.18],
            [-1.2, 2.6, 0.18]
          ].reverse(),
          0,
          BOTH
        )
      )
    },
    (g) => {
      flat(g, () => rect(g, -4.6, 0, 4.6, 6.4, 0.1, YEL))
      black(g, () => {
        rect(g, -2, 1.6, 2, 5, 0.14, 0)
        rect(g, -3.4, 1.2, 3.4, 1.8, 0.14, 0)
      })
      flat(g, () => rect(g, -2, 1.9, 2, 2.7, 0.17, RED))
    }
  ]
  for (const side of ['top', 'right', 'bottom', 'left'])
    paint(
      w,
      'museum',
      side,
      (g, L, free) => {
        const n = Math.floor((L * 2) / 15),
          step = (L * 2) / n
        for (let i = 0; i < n; i++) {
          const x = -L + step * (i + 0.5)
          if (!free(x - 5, x + 5)) continue
          const arch = (w2, h, z, c, m) =>
            g.material(m, () =>
              g.face(
                [
                  [-w2, 0, z],
                  [w2, 0, z],
                  ...Array.from({ length: 11 }, (_, k) => [Math.cos((k / 10) * Math.PI) * w2, h + Math.sin((k / 10) * Math.PI) * w2, z])
                ],
                c,
                { shard: 12 }
              )
            )
          g.at(x, 0, 0, 0, () => {
            if (i % 2) {
              arch(5.2, 20, 0, WHITE, STUFF.scene)
              arch(4.3, 20, 0.05, 0, STUFF.black)
              card(g, () => {
                for (let k = 0; k < 7; k++) {
                  const x = r.range(-3.4, 3.4),
                    y = r.range(8, 22)
                  g.face(
                    star(4, 0.3 + r() * 0.5, 0.25, r()).map(([a, b]) => [a + x, b + y, 0.1]),
                    WHITE,
                    ONE
                  )
                }
              })
              for (const q of [-1.4, 1.4]) g.at(0, 0, 0, 0, () => card(g, () => rect(g, q - 0.12, 0, q + 0.12, 24, 0.09, WHITE)))
              card(g, () => {
                for (const y of [7, 14]) rect(g, -4.3, y, 4.3, y + 0.25, 0.09, WHITE)
              })
              g.path(outline(-5.2, 0, 5.2, 20, 0.1).slice(0, 1), { w: 3 })
            } else {
              g.at({ x: 0, y: 6.4, z: 0, roll: r.range(-0.05, 0.05), scale: 1.25 }, () => {
                black(g, () => rect(g, -5.6, -0.8, 5.6, 8.6, 0.02, 0))
                flat(g, () => rect(g, -5.3, -0.5, 5.3, 8.3, 0.05, GOLD))
                art[(i >> 1) % art.length](g)
              })
            }
            for (const q of [-step / 2, step / 2]) g.line([q, 0, 0.1], [q, 34, 0.1], { w: 3, rank: 0 })
          })
        }
        g.quad([-L, 33, 0.12], [L, 33, 0.12], [L, 35.4, 0.12], [-L, 35.4, 0.12], WHITE, { shard: 16 })
        for (const y of [33, 35.4]) g.line([-L, y, 0.16], [L, y, 0.16], { w: 3, rank: 0 })
        g.quad([-L, -2, 0.12], [L, -2, 0.12], [L, 1.6, 0.12], [-L, 1.6, 0.12], NAVY, { shard: 16 })
      },
      0.2
    )
  for (const [s, q] of [
    [M.hall + 5, 1],
    [M.hall + 5, -1],
    [M.gallery - 6, 1],
    [M.gallery + 6, 1],
    [M.gallery + 18, 1],
    [M.gallery + 30, 1],
    [M.hall2 + 6, -1],
    [M.hall1 + 8, 1]
  ])
    w.beside(s, q, 3.4, () => column(g))
  for (const [u, v] of [
    [128, 14],
    [128, 2],
    [126, -14],
    [152, -40],
    [152, -52],
    [124, -46],
    [124, -34],
    [170, -46],
    [192, -46],
    [214, -46],
    [228, -36],
    [228, -20]
  ]) {
    const [x, z] = at(u, v)
    w.stand(x, z, 0, () => column(g, 17, 1.05))
  }
  for (let i = 0; i < 7; i++) w.beside(M.gallery - 2 + i * 4.6, 1, 2.6 + (i % 2) * 2.4, () => urn(g, r, i), { yaw: r.range(-0.2, 0.2) })
  heist(w)
  burglar(w)
  dinosaur(w)
  // the statue of the city's favourite: he works Tuesdays
  {
    const [x, z] = at(226, -4)
    w.stand(x, z, 0.5, () => {
      const foot = g.object({ kind: 'stone', hp: 12, drag: 0.15, name: 'PLINTH' }, () => {
        g.box(0, 0, 0, 5, 3.4, 5, WHITE, { shard: 2.4, pen: { w: 3, rank: 0 } })
        g.at(0, 0.7, 2.56, 0, () => caption(g, ['MR. TUESDAY', 'CLOSED WEDNESDAYS'], 0.42, { color: WHITE, pen: 2 }))
      })
      g.object({ kind: 'stone', hp: 12, on: foot, solid: false, name: 'MR. TUESDAY', score: 300, detail: 0 }, () =>
        g.at({ x: 0, y: 3.4, z: 0, scale: 5.2 }, () => {
          const S = mix(2, 0, 1)
          for (const q of [-1, 1]) {
            g.tube(
              [
                [q * 0.16, 0, 0],
                [q * 0.17, 0.5, 0.02],
                [q * 0.1, 0.95, 0]
              ],
              [0.09, 0.09, 0.12],
              S,
              { seg: 9, lines: 0 }
            )
            g.tube(
              [
                [q * 0.26, 1.4, 0],
                [q * 0.5, 1.12, 0.02],
                [q * 0.22, 0.95, 0.12]
              ],
              [0.09, 0.08, 0.07],
              S,
              { seg: 9, lines: 0 }
            )
          }
          g.lathe(
            [
              [0.19, 0.9],
              [0.22, 1.15],
              [0.3, 1.38],
              [0.1, 1.48]
            ],
            S,
            { seg: 12, rings: [], pen: { w: 2 } }
          )
          g.blob(0, 1.62, 0, 0.12, 0.15, 0.13, S, { seg: 10, rough: 0.02 })
          letters(g, 'T', 0, 1.2, 0.26, 0.14, { w: 5, rank: 0 })
          cape(g, S, { out: 0.8 })
          g.blob(0.06, 1.82, 0, 0.1, 0.06, 0.05, WHITE, { seg: 7 })
        })
      )
    })
  }
}
