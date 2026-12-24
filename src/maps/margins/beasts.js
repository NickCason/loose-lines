// The larger animals, and people put into poses. Beasts are drawn from the side, in the XY plane, walking toward +X, as beasts always were.
import { TAU } from '../../core/math.js'
import { PIVOT } from '../../people/figures.js'
import { alive, ball, LIFE, lines, path, pipe, puff, ring } from './parts.js'
import { FIGURES } from './folk.js'
import { band, through, turned } from './shapes.js'

const PARENT = { 3: 2, 5: 4, 10: 5, 7: 6, 9: 8 }
/** One of the figures in a pose of our own: { bone: [pitch, roll] }, turned about its joint. 0 bends the trunk and all that hangs on it. */
export function posed(g, kind, pose = {}) {
  const keep = g.bone,
    joint = (i, fn) => {
      const own = () => {
        const q = pose[i]
        if (!q) return fn()
        const [x, y, z] = PIVOT[i]
        return g.at({ x, y, z, roll: q[1] || 0 }, () => g.at({ pitch: q[0] || 0 }, () => g.at(-x, -y, -z, 0, fn)))
      }
      return PARENT[i] !== undefined ? joint(PARENT[i], own) : own()
    }
  g.bone = (i, fn) => joint(i, fn)
  FIGURES[kind].draw(g)
  g.bone = keep
}
export const SIT = { 6: [-1.35, 0.22], 7: [1.3, 0], 8: [-1.35, -0.22], 9: [1.3, 0] },
  RIDE = { ...SIT, 6: [-1.0, 0.55], 8: [-1.0, -0.55], 4: [-1.1, -0.15], 5: [-0.35, 0], 2: [-0.5, 0.1], 3: [-0.9, 0] }

const pen = { w: 1.8, rank: 0 },
  fine = { w: 1.2, rank: 2 }
/**
 * A snail, k metres to the unit; about four units long. part(fn, options) draws one piece of it as an object of its own. eyes: the stalks live. shell: its colour.
 */
export function snail(g, part, k = 1, { shell = 'red', skin = 'fur', band2 = 'white', mood = 'calm' } = {}) {
  const S = (P) => P.map(([x, y]) => [x * k, y * k])
  part(() => {
    const B = S(
      path(
        'M-2.4 0 C-1.8 .06 -1.3 .28 -.9 .5 L.3 .55 C.8 .6 1.0 .9 1.02 1.3 C1.04 1.8 1.35 2.05 1.72 1.98 C2.1 1.9 2.22 1.5 2.02 1.16 C1.86 .88 1.95 .5 1.82 .22 C1.76 .08 1.6 0 1.4 0Z',
        4
      )
    )
    puff(g, B, skin, { t: 0.42 * k, pen })
    lines(
      g,
      [
        S(path('M-1.9 .16 C-.9 .2 .6 .16 1.7 .2', 5)),
        S(path('M1.62 1.42 C1.76 1.32 1.92 1.34 2.02 1.42', 3)),
        ...[-1.2, -0.7, -0.2, 0.3, 0.8, 1.2].map((x) =>
          S([
            [x, 0.17],
            [x + 0.08, 0.02]
          ])
        )
      ],
      0.44 * k,
      fine
    )
    if (mood === 'cross')
      lines(
        g,
        [
          S([
            [1.3, 1.84],
            [1.6, 1.72]
          ])
        ],
        0.44 * k,
        { w: 2, rank: 1 }
      )
  })
  part(() => {
    const c = [-0.25, 1.62],
      R = 1.28
    puff(g, S(ring(c[0], c[1], R, R, 20)), shell, { t: 0.62 * k, pen, flat: 0.1 })
    const sp = Array.from({ length: 34 }, (_, i) => {
      const t = i / 33,
        a = -0.5 - t * TAU * 2.4,
        r = R * (0.98 - 0.9 * t ** 0.8)
      return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
    })
    lines(g, [S(sp)], 0.6 * k, { w: 2.2, rank: 0 })
    // light bands that run round with the spiral
    for (const q of [1, -1])
      for (let i = 0; i < 11; i++) {
        const a = -0.6 - i * 0.56,
          r = R * (0.86 - i * 0.045)
        puff(
          g,
          S(
            turned(
              [
                [0, -0.05],
                [0.24, -0.11],
                [0.24, 0.11],
                [0, 0.05]
              ].map(([x, y]) => [x * (1 - i * 0.05), y]),
              a,
              c[0] + Math.cos(a) * (r - 0.18),
              c[1] + Math.sin(a) * (r - 0.18)
            )
          ),
          band2,
          { z: q * 0.5 * k, t: 0.12 * k, thin: true, back: true, line: false }
        )
      }
  })
  for (const [x, a, z] of [
    [1.5, 0.35, 0.16],
    [1.78, -0.05, -0.16]
  ])
    g.at({ x: x * k, y: 1.9 * k, z: z * k, roll: -a }, () =>
      part(() =>
        alive(g, LIFE.nod, () => {
          pipe(
            g,
            [
              [0, 0, 0],
              [0.05 * k, 0.5 * k, 0],
              [0.16 * k, 0.95 * k, 0]
            ],
            [0.12 * k, 0.09 * k, 0.07 * k],
            skin,
            { seg: 6 }
          )
          ball(g, 0.18 * k, 1.05 * k, 0, 0.2 * k, 0.2 * k, 0.2 * k, 'white', { seg: 8 })
          for (const q of [1, -1]) ball(g, 0.24 * k, 1.06 * k, q * 0.13 * k, 0.09 * k, 0.1 * k, 0.07 * k, 'dark', { seg: 6 })
        })
      )
    )
}
/** A horse in a coat that hides most of the horse. Two of its legs run one way, two the other. */
export function steed(g, part, k = 1, { a = 'blue', b = 'white', coat = 'white', run = true, dev = null } = {}) {
  const S = (P) => P.map(([x, y]) => [x * k, y * k])
  for (const [x, z] of [
    [-0.95, 0.2],
    [-0.72, -0.2],
    [0.78, 0.2],
    [0.98, -0.2]
  ])
    g.at({ x: x * k, y: 0, z: z * k }, () =>
      part(() =>
        (run ? (f) => alive(g, LIFE.walk, f) : (f) => f())(() => {
          puff(g, S(path('M-.14 1.1 L.14 1.1 L.07 .55 L.09 .12 L.2 0 L-.1 0 L-.06 .5Z', 1)), coat, {
            t: 0.07 * k,
            thin: true,
            pen: { w: 1.4, rank: 1 }
          })
        })
      )
    )
  part(() => {
    // tail and head
    puff(g, S(path('M-1.35 1.75 C-1.75 1.75 -1.9 1.3 -1.8 .75 C-1.65 1.0 -1.5 1.3 -1.3 1.45Z', 4)), 'fur', { t: 0.08 * k, thin: true, pen })
    puff(
      g,
      S(
        path(
          'M1.0 1.7 C1.2 2.1 1.35 2.5 1.6 2.75 L1.66 2.98 L1.78 2.76 C2.0 2.66 2.15 2.35 2.42 2.12 C2.5 2.0 2.42 1.86 2.26 1.88 C2.05 1.92 1.9 2.05 1.78 2.05 C1.72 1.8 1.6 1.5 1.45 1.35Z',
          3
        )
      ),
      coat,
      { t: 0.18 * k, pen }
    )
    for (const q of [1, -1]) {
      ball(g, 1.86 * k, 2.42 * k, q * 0.17 * k, 0.07 * k, 0.08 * k, 0.04 * k, 'dark', { seg: 6 })
      g.path(
        S(path('M2.42 2.02 C2.34 2.06 2.26 2.04 2.2 1.98', 2)).map(([x, y]) => [x, y, q * 0.16 * k]),
        { ...fine, over: 0 }
      )
    }
    // the coat: two colours, quartered, with a hem that swings
    const C = S(
      path(
        'M-1.42 1.86 C-.9 2.02 .5 2.0 1.0 1.98 C1.2 2.3 1.36 2.56 1.5 2.7 L1.78 2.2 C1.62 1.7 1.6 1.2 1.5 .74 L1.22 .62 L.95 .78 L.66 .64 L.36 .8 L.05 .64 L-.25 .8 L-.56 .64 L-.86 .8 L-1.16 .64 L-1.5 .78 C-1.6 1.2 -1.58 1.6 -1.42 1.86Z',
        3
      )
    )
    puff(g, C, a, { t: 0.34 * k, pen })
    for (const q of [1, -1]) {
      const z = q * 0.355 * k,
        P = (l) => {
          const W = S(l).map(([x, y]) => [x, y, z])
          g.face(q > 0 ? W : W.reverse(), b, { shard: 99, tone: -0.1 })
        }
      P([
        [-1.32, 1.3],
        [0, 1.3],
        [0, 1.84],
        [-1.25, 1.76]
      ])
      P([
        [0, 0.86],
        [1.32, 0.86],
        [1.36, 1.3],
        [0, 1.3]
      ])
      if (dev) g.at({ x: -0.62 * k, y: 1.52 * k, z: z * 1.02, yaw: q > 0 ? 0 : Math.PI }, () => dev(g, 0.2 * k))
    }
  })
}
/** The knight on it, lance down. k: as for the horse. */
export function rider(g, part, k = 1, { lance = 'red', y = 1.28, x = -0.12, kind = 'miles' } = {}) {
  part(() => g.at({ x: x * k, y: y * k, z: 0, yaw: Math.PI / 2, scale: 1.18 * k }, () => posed(g, kind, { ...RIDE })))
  if (lance)
    part(() => {
      const n = 8,
        A = [-0.9 * k, 2.15 * k, 0.42 * k],
        B = [3.5 * k, 2.55 * k, 0.42 * k],
        at = (t) => A.map((a, i) => a + (B[i] - a) * t)
      for (let i = 0; i < n; i++)
        pipe(g, [at(i / n), at((i + 1) / n)], [(0.085 - 0.005 * i) * k, (0.085 - 0.005 * (i + 1)) * k], i % 2 ? 'white' : lance, { seg: 6 })
      g.path([A, B], { w: 1.4, rank: 1, over: 0 })
    })
}
/** A hare on the run, or a hound, or a cat: anything with four legs and no coat. */
export function runner(g, part, k = 1, { fur = 'fur', kind = 'hare', belly = 'white' } = {}) {
  const S = (P) => P.map(([x, y]) => [x * k, y * k]),
    hare = kind === 'hare'
  for (const [x, y, z] of [
    [-0.62, 0.55, 0.14],
    [-0.5, 0.55, -0.14],
    [0.55, 0.5, 0.12],
    [0.66, 0.5, -0.12]
  ])
    g.at({ x: x * k, y: 0, z: z * k }, () =>
      part(() =>
        alive(g, LIFE.walk, () =>
          puff(
            g,
            S(
              hare && x < 0
                ? path('M-.16 .8 C.1 .85 .2 .6 .1 .42 L-.06 .16 L.24 .06 L.24 0 L-.14 0 L-.16 .4Z', 2)
                : path('M-.09 .7 L.1 .7 L.06 .3 L.16 .05 L.16 0 L-.06 0 L-.03 .3Z', 1)
            ),
            fur,
            { t: 0.06 * k, thin: true, pen: { w: 1.4, rank: 1 } }
          )
        )
      )
    )
  part(() => {
    puff(
      g,
      S(path('M-.85 .62 C-.98 .95 -.7 1.2 -.3 1.12 C.1 1.05 .4 1.12 .62 1.2 C.86 1.2 .9 .8 .72 .58 C.4 .42 -.5 .4 -.85 .62Z', 4)),
      fur,
      { t: 0.2 * k, pen }
    )
    puff(
      g,
      S(
        hare
          ? path('M.5 1.05 C.55 1.35 .75 1.55 1.0 1.52 C1.25 1.48 1.38 1.32 1.32 1.2 C1.15 1.1 .95 1.1 .85 .9Z', 4)
          : path('M.5 1.05 C.6 1.4 .8 1.55 1.05 1.5 L1.52 1.32 C1.58 1.22 1.5 1.14 1.36 1.14 L1.05 1.12 L.85 .9Z', 4)
      ),
      fur,
      { t: 0.17 * k, pen }
    )
    for (const q of [1, -1]) {
      ball(g, 1.04 * k, 1.36 * k, q * 0.16 * k, 0.05 * k, 0.055 * k, 0.03 * k, 'dark', { seg: 6 })
      g.at({ x: 0.86 * k, y: 1.48 * k, z: q * 0.07 * k, roll: hare ? 0.75 + q * 0.12 : 2.1 }, () =>
        puff(
          g,
          S(path('M-.07 0 C-.13 .3 -.1 .55 0 .8 C.1 .55 .13 .3 .07 0Z', 3)).map(([x, y]) => [x, y * (hare ? 1 : 0.6)]),
          hare ? fur : 'dark',
          { t: 0.03 * k, thin: true, pen: { w: 1.5, rank: 1 } }
        )
      )
    }
    if (hare) ball(g, -0.95 * k, 0.86 * k, 0, 0.15 * k, 0.15 * k, 0.13 * k, belly, { seg: 7 })
    else
      puff(
        g,
        S(
          band(
            through([
              [-0.85, 0.9],
              [-1.1, 1.05],
              [-1.3, 1.4],
              [-1.2, 1.7]
            ]),
            [0.14, 0.1, 0.05]
          )
        ),
        fur,
        { t: 0.05 * k, thin: true, pen }
      )
  })
}
/** A small hare that cannot sit still. */
export function leveret(g, k = 1, fur = 'fur') {
  const S = (P) => P.map(([x, y]) => [x * k, y * k])
  alive(g, LIFE.hop, () =>
    g.object({ kind: 'cloth', hp: 1.2, drag: 0.004, name: 'LEPUSCULUS', solid: { w: 0.9 * k, d: 0.7 * k }, detail: 1 }, () => {
      puff(
        g,
        S(
          path(
            'M-.62 .12 C-.78 .6 -.4 .92 .02 .86 C.18 1.12 .42 1.22 .62 1.12 C.8 1.02 .82 .86 .66 .78 C.5 .74 .46 .5 .42 .3 L.52 .02 L-.5 .02Z',
            3
          )
        ),
        fur,
        { t: 0.2 * k, pen: { w: 1.7, rank: 0 } }
      )
      for (const [q, a] of [
        [1, 0.25],
        [-1, 0.55]
      ])
        g.at({ x: 0.42 * k, y: 1.08 * k, z: q * 0.07 * k, roll: a }, () =>
          puff(g, S(path('M-.06 0 C-.12 .3 -.08 .5 0 .68 C.08 .5 .12 .3 .06 0Z', 2)), fur, {
            t: 0.03 * k,
            thin: true,
            pen: { w: 1.4, rank: 1 }
          })
        )
      ball(g, -0.66 * k, 0.34 * k, 0, 0.14 * k, 0.14 * k, 0.13 * k, 'white', { seg: 6 })
      for (const q of [1, -1]) g.line([0.6 * k, 1.0 * k, q * 0.18 * k], [0.6 * k, 0.94 * k, q * 0.18 * k], { w: 3.4, rank: 1, over: 0 })
      lines(g, [S(path('M-.2 .08 C.02 .3 -.06 .52 -.3 .56', 3))], 0.21 * k, { w: 1.3, rank: 2 })
    })
  )
}
