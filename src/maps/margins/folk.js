// Who lives in the margins: lords and ladies as tall as their houses, and animals who have watched people for a long time and do it better.
// Drawn standing at the origin, facing +Z, 1.75 m tall; bones and pivots are those of the scale figures (src/people/figures.js), so they walk, wave, dive and cheer like everybody else.
import { TAU } from '../../core/math.js'
import { GOLD } from '../../ink/gold.js'
import { ball, crown, path, pipe, puff, ring, shield, turnery } from './parts.js'

const PEN = { w: 1.2, rank: 1, over: 0, wob: 0.4 }
const on = (g, c, f) => (c === 'gold' ? g.material(GOLD, () => f('white')) : f(c))
/** Where the front of an egg is at x y. */
const front = ([cx, cy, cz], [rx, ry, rz], x, y, e = 0.006) => [
  cx + x,
  cy + y,
  cz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)) + e
]
/** The look they all have: large eyes that glance to one side, thin brows, a very small mouth. */
function face(g, c, r, { glance = 1, brow = 0, mouth = 'calm', cheeks = true, k = 1 } = {}) {
  const P = (l, o) =>
    g.path(
      l.map(([x, y]) => front(c, r, x * r[0], y * r[1])),
      { ...PEN, ...o }
    )
  for (const q of [-1, 1]) {
    P(
      [
        [q * 0.18, 0.1],
        [q * 0.4, 0.22],
        [q * 0.64, 0.1]
      ],
      { w: 1.5 * k }
    )
    P(
      [
        [q * 0.2, 0.08],
        [q * 0.4, 0.0],
        [q * 0.6, 0.08]
      ],
      { w: 0.9 * k }
    )
    P(
      [
        [q * 0.4 + glance * 0.07, 0.17],
        [q * 0.4 + glance * 0.09, 0.04]
      ],
      { w: 3.6 * k }
    )
    P(
      [
        [q * 0.14, 0.34 - brow * 0.1],
        [q * 0.4, 0.46],
        [q * 0.68, 0.34 + brow * 0.1]
      ],
      { w: 1.1 * k }
    )
    if (cheeks) {
      const [x, y, z] = front(c, r, q * 0.55 * r[0], -0.28 * r[1], 0)
      ball(g, x, y, z, r[0] * 0.17, r[1] * 0.13, 0.012, 'rose', { seg: 6 })
    }
  }
  P(
    [
      [0.06, 0.3],
      [0.13, -0.12],
      [-0.02, -0.16]
    ],
    { w: 1.1 * k }
  )
  if (mouth === 'calm')
    P(
      [
        [-0.2, -0.42],
        [0, -0.38],
        [0.2, -0.42]
      ],
      { w: 1.6 * k }
    )
  else if (mouth === 'oh') P(ring(0, -0.44, 0.11, 0.13, 7).concat([[0.11, -0.44]]), { w: 1.8 * k })
  else
    P(
      [
        [-0.26, -0.36],
        [0, -0.48],
        [0.26, -0.36]
      ],
      { w: 1.6 * k }
    )
}
/** A gown to the ground, with folds, a hem and a girdle. */
function gown(g, c, { hem = 'gold', belt = 'gold', w = 1, folds = 5, short = 0 } = {}) {
  g.bone(0, () => {
    const P = [
      [0.31 * w, 0.01 + short],
      [0.27 * w, 0.1 + short],
      [0.2 * w, 0.6],
      [0.145 * w, 1.0],
      [0.175 * w, 1.24],
      [0.18 * w, 1.37],
      [0.06, 1.47]
    ]
    turnery(g, P, c, { seg: 9, rings: [0] })
    if (hem)
      on(g, hem, (k) =>
        turnery(
          g,
          [
            [0.316 * w, 0.03 + short],
            [0.283 * w, 0.11 + short]
          ],
          k,
          { seg: 9 }
        )
      )
    if (belt)
      on(g, belt, (k) =>
        turnery(
          g,
          [
            [0.158 * w, 0.96],
            [0.158 * w, 1.03]
          ],
          k,
          { seg: 9 }
        )
      )
    for (let i = 0; i < folds; i++) {
      const a = (i / folds) * TAU + 0.5
      g.path(
        [
          [0.153 * w, 0.95],
          [0.2 * w, 0.6],
          [0.28 * w, 0.12 + short]
        ].map(([r, y], j) => [Math.sin(a + j * 0.07) * r * 1.02, y, Math.cos(a + j * 0.07) * r * 1.02]),
        { ...PEN, rank: 2 }
      )
    }
    for (const q of [-1, 1])
      g.path(
        [
          [0.18, 1.36],
          [0.15, 1.02],
          [0.2, 0.6],
          [0.3, 0.03 + short]
        ].map(([r, y]) => [q * r * w, y, 0]),
        PEN
      )
  })
}
/** Sleeves that hang from the wrist, and hands with one finger out. */
function arms(g, c, skin, { lining = 'white', hang = 0.16, w = 1, r = 0.055 } = {}) {
  for (const q of [1, -1]) {
    const a = q > 0 ? 2 : 4,
      E = [q * 0.25 * w, 1.12, 0],
      H = [q * 0.27 * w, 0.88, 0.02]
    g.bone(a, () => {
      pipe(g, [[q * 0.17 * w, 1.38, 0], [q * 0.22 * w, 1.26, 0], E], [r, r * 1.05, r], c, { seg: 6 })
      g.line([q * 0.23 * w, 1.37, 0], [q * 0.29 * w, 1.13, 0], PEN)
    })
    g.bone(a + 1, () => {
      pipe(g, [E, H], [r, r * 1.25], c, { seg: 6 })
      if (hang) {
        puff(
          g,
          [
            [E[0] - 0.02, 1.1],
            [H[0] + q * 0.02, 0.9],
            [H[0] + q * 0.05, 0.86 - hang],
            [E[0], 0.95 - hang * 0.6]
          ],
          c,
          { t: 0.02, thin: true, pen: PEN }
        )
        g.line([H[0] - 0.05, 0.9, 0.05], [H[0] + 0.06, 0.9, 0.05], { ...PEN, w: 1.6 })
      }
      ball(g, H[0], 0.84, 0.03, 0.036, 0.055, 0.04, skin, { seg: 6 })
      g.line([H[0], 0.8, 0.05], [H[0] + q * 0.01, 0.73, 0.09], { ...PEN, w: 2 })
    })
  }
}
function legs(g, c, shoe, { pointed = true, r = 0.075 } = {}) {
  for (const q of [1, -1]) {
    const b = q > 0 ? 6 : 8
    g.bone(b, () =>
      pipe(
        g,
        [
          [q * 0.1, 0.96, 0],
          [q * 0.1, 0.48, 0.005]
        ],
        [r * 1.1, r * 0.85],
        c,
        { seg: 6 }
      )
    )
    g.bone(b + 1, () => {
      pipe(
        g,
        [
          [q * 0.1, 0.48, 0.005],
          [q * 0.1, 0.06, 0]
        ],
        [r * 0.82, r * 0.6],
        c,
        { seg: 6 }
      )
      puff(
        g,
        path(`M-.05 0 L${pointed ? 0.32 : 0.2} 0 L.1 .1 L-.05 .1Z`, 1).map(([x, y]) => [x, y]),
        shoe,
        { t: 0.001, line: false, back: false }
      )
      pipe(
        g,
        [
          [q * 0.1, 0.045, -0.05],
          [q * 0.1, 0.05, 0.08],
          [q * 0.1, 0.03, pointed ? 0.3 : 0.17]
        ],
        [0.045, 0.055, 0.015],
        shoe,
        { seg: 5 }
      )
    })
  }
}
const HEAD = [0, 1.64, 0.01],
  SKULL = [0.13, 0.155, 0.125]
function head(g, skin, o = {}) {
  pipe(
    g,
    [
      [0, 1.42, 0],
      [0, 1.54, 0]
    ],
    0.05,
    skin,
    { seg: 6 }
  )
  ball(g, ...HEAD, ...SKULL, skin, { seg: 9 })
  face(g, HEAD, SKULL, o)
}
/** Curls down to the collar on both sides. */
const curls = (g, c, n = 3) => {
  ball(g, 0, 1.69, -0.045, 0.145, 0.14, 0.12, c, { seg: 8 })
  for (const q of [-1, 1])
    for (let i = 0; i < n; i++) {
      ball(g, q * (0.135 + 0.012 * i), 1.6 - i * 0.075, -0.01, 0.045, 0.045, 0.05, c, { seg: 6 })
      g.path(
        ring(q * (0.135 + 0.012 * i), 1.6 - i * 0.075, 0.03, 0.03, 6).map(([x, y]) => [x, y, 0.045]),
        PEN
      )
    }
}
const stick = (g, a, b, w = 2) => g.line(a, b, { ...PEN, w, rank: 0 })

// ---- heads that are not people's
/** An animal's head: an egg with a muzzle, looking along +Z. */
function muzzle(g, fur, { long = 0.16, thick = 0.07, y = 1.62, nose = 'dark', chin = 'white', tip = 0.6 } = {}) {
  pipe(
    g,
    [
      [0, 1.4, -0.01],
      [0, y - 0.05, 0]
    ],
    [0.075, 0.07],
    fur,
    { seg: 6 }
  )
  ball(g, 0, y, 0, 0.115, 0.115, 0.13, fur, { seg: 8 })
  pipe(
    g,
    [
      [0, y - 0.015, 0.05],
      [0, y - 0.035, 0.05 + long * 0.7],
      [0, y - 0.045, 0.06 + long]
    ],
    [thick * 1.25, thick, thick * tip],
    fur,
    { seg: 7 }
  )
  pipe(
    g,
    [
      [0, y - 0.06, 0.06],
      [0, y - 0.075, 0.05 + long * 0.85]
    ],
    [thick * 0.8, thick * 0.5],
    chin,
    { seg: 6 }
  )
  ball(g, 0, y - 0.02, 0.07 + long, 0.026, 0.022, 0.02, nose, { seg: 5 })
  for (const q of [-1, 1]) {
    g.path(
      [
        [q * 0.01, y - 0.07, 0.07 + long],
        [q * thick * 0.85, y - 0.07, 0.05 + long * 0.5],
        [q * 0.085, y - 0.035, 0.07]
      ],
      { ...PEN, w: 1.4 }
    )
    const e = [q * 0.075, y + 0.045, 0.1]
    ball(g, ...e, 0.03, 0.034, 0.024, 'white', { seg: 6 })
    g.line([e[0] + q * 0.008, e[1] + 0.012, e[2] + 0.024], [e[0] + q * 0.008, e[1] - 0.014, e[2] + 0.024], { ...PEN, w: 4 })
    g.path(
      [
        [e[0] - q * 0.04, e[1] + 0.035, e[2] + 0.01],
        [e[0], e[1] + 0.05, e[2]],
        [e[0] + q * 0.03, e[1] + 0.03, e[2] - 0.02]
      ],
      { ...PEN, w: 1.5 }
    )
  }
}
const cowl = (g, c) => {
  // a hood pushed back far enough for the ears
  turnery(
    g,
    [
      [0.2, 1.3],
      [0.17, 1.42],
      [0.09, 1.5]
    ],
    c,
    { seg: 8, rings: [0] }
  )
  turnery(
    g,
    [
      [0.1, 1.46],
      [0.165, 1.6],
      [0.15, 1.74],
      [0.05, 1.82]
    ],
    c,
    { seg: 8, a0: 1.15, a1: TAU - 1.15, z: -0.02 }
  )
  g.path(
    [1.15, 0.9].flatMap((a) => [
      [Math.sin(a) * 0.16, 1.6, Math.cos(a) * 0.16 - 0.02],
      [Math.sin(a) * 0.14, 1.75, Math.cos(a) * 0.14 - 0.02]
    ]),
    { ...PEN, w: 1.6 }
  )
}
const EAR = path('M-.035 0 C-.07 .12 -.06 .3 0 .42 C.06 .3 .07 .12 .035 0Z', 3)
const ears = (g, fur, { y = 1.7, k = 1, out = 0.22, floppy = false, inner = 'rose' } = {}) => {
  for (const q of [-1, 1])
    g.at({ x: q * 0.055, y, z: -0.02, roll: floppy ? -q * 2.5 : -q * out, scale: k }, () => {
      puff(g, EAR, fur, { t: 0.02, thin: true, pen: { ...PEN, w: 1.6 } })
      puff(
        g,
        EAR.map(([x, h]) => [x * 0.5, 0.05 + h * 0.75]),
        inner,
        { z: 0.022, t: 0.004, thin: true, back: false, line: false }
      )
    })
}

const F = (name, draw, look = {}) => ({ name, draw: (g) => g.ink(PEN, () => draw(g, look)), ...look })
export const FIGURES = {
  domina: F('domina', (g) => {
    gown(g, 'rose', { hem: 'white', belt: 'gold' })
    arms(g, 'rose', 'skin', { hang: 0.22 })
    g.bone(1, () => {
      head(g, 'skin', { glance: 1, mouth: 'calm' })
      // the cone and its veil
      g.at({ x: 0, y: 1.71, z: -0.04, pitch: -0.42 }, () => {
        turnery(
          g,
          [
            [0.155, 0],
            [0.09, 0.3],
            [0.015, 0.62]
          ],
          'blue',
          { seg: 8, rings: [0] }
        )
        g.material(GOLD, () =>
          turnery(
            g,
            [
              [0.16, 0],
              [0.15, 0.06]
            ],
            'white',
            { seg: 8 }
          )
        )
        g.sheet((u, v) => [(u - 0.5) * 0.1 * (1 + v * 2.4), 0.6 - v * 0.75, -0.04 - v * 0.4 - 0.1 * Math.sin(v * 3)], 2, 4, 'white', {
          both: true,
          lu: [0, 1],
          lv: [1],
          pen: PEN
        })
      })
    })
  }),
  dominus: F('dominus', (g) => {
    gown(g, 'blue', { hem: 'gold', belt: 'red', w: 1.12, short: 0.28 })
    legs(g, 'red', 'dark')
    arms(g, 'blue', 'skin', { hang: 0.26, w: 1.1 })
    g.bone(1, () => {
      head(g, 'skin', { glance: -1, brow: 0.4 })
      curls(g, 'fur', 2)
      // a hat that is mostly cloth
      for (const [x, y, z, r] of [
        [-0.09, 1.78, 0.04, 0.09],
        [0.07, 1.79, 0.05, 0.1],
        [0, 1.85, -0.05, 0.11]
      ])
        ball(g, x, y, z, r * 1.2, r, r, 'red', { seg: 7 })
      puff(g, path('M.1 1.8 C.24 1.8 .27 1.6 .24 1.32 L.17 1.34 C.19 1.55 .16 1.68 .08 1.72Z', 3), 'red', { t: 0.02, thin: true, pen: PEN })
    })
  }),
  rex: F('rex', (g) => {
    gown(g, 'red', { hem: 'white', belt: 'gold', w: 1.25 })
    g.bone(0, () => {
      turnery(
        g,
        [
          [0.27, 1.12],
          [0.24, 1.3],
          [0.1, 1.48]
        ],
        'white',
        { seg: 9, rings: [0] }
      )
      for (let i = 0; i < 9; i++) {
        const a = i * 0.72
        g.line([Math.sin(a) * 0.27, 1.22, Math.cos(a) * 0.27], [Math.sin(a) * 0.28, 1.16, Math.cos(a) * 0.28], { ...PEN, w: 3 })
      }
    })
    arms(g, 'red', 'skin', { hang: 0.18, w: 1.2 })
    g.bone(1, () => {
      head(g, 'skin', { glance: 1, brow: -0.6 })
      ball(g, 0, 1.52, 0.07, 0.1, 0.11, 0.07, 'grey', { seg: 8 })
      curls(g, 'grey', 3)
      g.at(0, 1.755, 0, 0, () => crown(g, 0.14, 0.17))
    })
    g.bone(10, () => {
      stick(g, [-0.27, 0.55, 0.06], [-0.27, 1.25, 0.06], 2.6)
      g.material(GOLD, () => ball(g, -0.27, 1.3, 0.06, 0.06, 0.06, 0.06, 'white', { seg: 6 }))
    })
  }),
  stultus: F('stultus', (g) => {
    // half red, half green, and bells
    g.bone(0, () => {
      for (const [a, c] of [
        [0, 'red'],
        [Math.PI, 'green']
      ])
        turnery(
          g,
          [
            [0.24, 0.72],
            [0.15, 1.0],
            [0.18, 1.24],
            [0.175, 1.37],
            [0.06, 1.47]
          ],
          c,
          { seg: 5, a0: a, a1: a + Math.PI, rings: [0] }
        )
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047
        g.material(GOLD, () => ball(g, Math.sin(a) * 0.25, 0.69, Math.cos(a) * 0.25, 0.028, 0.03, 0.028, 'white', { seg: 5 }))
      }
    })
    legs(g, 'orange', 'dark')
    arms(g, 'green', 'skin', { hang: 0 })
    g.bone(1, () => {
      head(g, 'skin', { mouth: 'grin', glance: -1 })
      for (const [q, c] of [
        [-1, 'red'],
        [1, 'green']
      ]) {
        pipe(
          g,
          [
            [q * 0.05, 1.74, -0.02],
            [q * 0.16, 1.92, -0.02],
            [q * 0.27, 1.9, -0.02],
            [q * 0.32, 1.76, -0.02]
          ],
          [0.12, 0.08, 0.045, 0.015],
          c,
          { seg: 7 }
        )
        g.material(GOLD, () => ball(g, q * 0.325, 1.73, -0.02, 0.035, 0.035, 0.035, 'white', { seg: 6 }))
      }
      turnery(
        g,
        [
          [0.15, 1.7],
          [0.14, 1.78],
          [0.04, 1.84]
        ],
        'orange',
        { seg: 8, rings: [0] }
      )
    })
    g.bone(10, () => {
      stick(g, [-0.27, 0.6, 0.05], [-0.27, 1.12, 0.1])
      ball(g, -0.27, 1.2, 0.1, 0.06, 0.07, 0.06, 'skin', { seg: 6 })
      g.path(
        [
          [-0.34, 1.27, 0.1],
          [-0.36, 1.36, 0.1],
          [-0.27, 1.28, 0.1],
          [-0.18, 1.36, 0.1],
          [-0.2, 1.27, 0.1]
        ],
        { ...PEN, w: 2 }
      )
    })
  }),
  rusticus: F('rusticus', (g) => {
    gown(g, 'leaf', { hem: null, belt: 'fur', short: 0.42, folds: 4 })
    legs(g, 'grey', 'fur', { pointed: false })
    arms(g, 'leaf', 'skin', { hang: 0 })
    g.bone(1, () => {
      head(g, 'skin', { mouth: 'oh', glance: 1, brow: -0.5 })
      turnery(
        g,
        [
          [0.17, 1.42],
          [0.155, 1.6],
          [0.15, 1.72],
          [0.05, 1.84]
        ],
        'orange',
        { seg: 8, a0: 0.95, a1: TAU - 0.95, rings: [0] }
      )
      pipe(
        g,
        [
          [0, 1.8, -0.06],
          [0, 1.88, -0.2],
          [0, 1.78, -0.34]
        ],
        [0.07, 0.04, 0.01],
        'orange',
        { seg: 6 }
      )
    })
    g.bone(10, () => {
      stick(g, [-0.27, 0.1, 0.12], [-0.27, 1.75, 0.02], 2.4)
      for (const q of [-0.09, 0, 0.09]) stick(g, [-0.27 + q, 1.72, 0.02], [-0.27 + q * 1.15, 2.02, 0], 1.8)
      g.line([-0.36, 1.73, 0.02], [-0.18, 1.73, 0.02], { ...PEN, w: 2.4 })
    })
  }),
  miles: F('miles', (g) => {
    // on foot, and not brave
    g.bone(0, () => {
      turnery(
        g,
        [
          [0.25, 0.66],
          [0.16, 1.0],
          [0.19, 1.25],
          [0.18, 1.38],
          [0.07, 1.47]
        ],
        'red',
        { seg: 9, rings: [0] }
      )
      g.quad([-0.09, 0.72, 0.245], [0.09, 0.72, 0.245], [0.09, 1.3, 0.2], [-0.09, 1.3, 0.2], 'white', { shard: 9 })
      g.path(
        [
          [-0.05, 1.08, 0.222],
          [0.03, 1.13, 0.222],
          [0.04, 1.02, 0.222],
          [-0.02, 1.0, 0.222],
          [-0.01, 1.06, 0.222]
        ],
        { ...PEN, w: 1.8 }
      )
    })
    legs(g, 'grey', 'grey')
    arms(g, 'grey', 'grey', { hang: 0, r: 0.062 })
    g.bone(1, () => {
      turnery(
        g,
        [
          [0.1, 1.44],
          [0.15, 1.52],
          [0.155, 1.7],
          [0.1, 1.84],
          [0, 1.89]
        ],
        'grey',
        { seg: 9, rings: [1] }
      )
      g.path(
        [
          [-0.13, 1.68, 0.075],
          [0, 1.67, 0.158],
          [0.13, 1.68, 0.075]
        ],
        { ...PEN, w: 3.4 }
      )
      for (const x of [-0.05, 0, 0.05]) g.line([x, 1.61, 0.15], [x, 1.55, 0.147], { ...PEN, w: 1.4 })
      puff(
        g,
        path('M0 1.86 C-.02 2.1 -.16 2.2 -.34 2.1 C-.22 2.08 -.14 1.98 -.08 1.86Z', 4).map(([x, y]) => [x * 0.2, y]),
        'red',
        { t: 0.03, thin: true, pen: PEN }
      )
      pipe(
        g,
        [
          [0, 1.86, 0],
          [0, 2.02, -0.08],
          [0, 2.02, -0.24],
          [0, 1.86, -0.34]
        ],
        [0.02, 0.05, 0.06, 0.01],
        'red',
        { seg: 6 }
      )
    })
    g.bone(3, () =>
      g.at({ x: 0.31, y: 0.98, z: 0.05, yaw: 1.2 }, () =>
        shield(g, 0.48, 'blue', {
          device: (q) =>
            q.path(
              [
                [-0.08, -0.05, 0],
                [0.02, 0.1, 0],
                [0.1, -0.02, 0],
                [0.02, -0.08, 0],
                [0, 0, 0]
              ],
              { ...PEN, w: 2.2, color: 5 }
            )
        })
      )
    )
    g.bone(10, () => {
      stick(g, [-0.27, 0.12, 0.1], [-0.27, 2.35, 0.1], 2.4)
      puff(g, path('M-.3 2.3 L-.27 2.55 L-.24 2.3Z', 1), 'grey', { t: 0.01, z: 0.1, thin: true, pen: PEN })
    })
  }),
  lepus: F('lepus', (g) => {
    g.bone(0, () => {
      turnery(
        g,
        [
          [0.13, 0.78],
          [0.19, 0.95],
          [0.165, 1.2],
          [0.13, 1.36],
          [0.06, 1.46]
        ],
        'fur',
        { seg: 8 }
      )
      ball(g, 0, 1.02, 0.08, 0.13, 0.24, 0.1, 'white', { seg: 7 })
      ball(g, 0, 0.9, -0.2, 0.08, 0.08, 0.08, 'white', { seg: 6 })
      for (const q of [-1, 1])
        g.path(
          [
            [q * 0.12, 1.38, 0],
            [q * 0.17, 1.18, 0],
            [q * 0.19, 0.95, 0],
            [q * 0.13, 0.78, 0]
          ],
          PEN
        )
      g.material(0, () =>
        turnery(
          g,
          [
            [0.17, 1.16],
            [0.176, 1.2]
          ],
          'red',
          { seg: 8 }
        )
      )
    })
    legs(g, 'fur', 'fur', { pointed: true, r: 0.085 })
    arms(g, 'fur', 'fur', { hang: 0, r: 0.045 })
    g.bone(1, () => {
      muzzle(g, 'fur', { long: 0.1, thick: 0.065, tip: 0.8, nose: 'rose' })
      ears(g, 'fur', { k: 1.15 })
      for (const q of [-1, 1])
        for (const e of [-0.02, 0.01]) g.line([q * 0.03, 1.575, 0.14], [q * 0.17, 1.57 + e * 2, 0.12], { ...PEN, w: 0.7, rank: 2 })
    })
    g.bone(10, () => {
      // a crossbow, and he knows how to use it
      stick(g, [-0.24, 0.92, -0.1], [-0.22, 0.98, 0.42], 4.5)
      pipe(
        g,
        [
          [-0.48, 0.96, 0.24],
          [-0.34, 0.97, 0.36],
          [-0.22, 0.98, 0.39],
          [-0.1, 0.97, 0.36],
          [0.04, 0.96, 0.24]
        ],
        [0.012, 0.02, 0.024, 0.02, 0.012],
        'fur',
        { seg: 5 }
      )
      g.path(
        [
          [-0.48, 0.96, 0.24],
          [-0.23, 0.96, 0.08],
          [0.04, 0.96, 0.24]
        ],
        { ...PEN, w: 1.1 }
      )
    })
  }),
  canis: F('canis', (g) => {
    gown(g, 'fur', { hem: null, belt: 'white', w: 1.1 })
    arms(g, 'fur', 'grey', { hang: 0.2, w: 1.05 })
    g.bone(1, () => {
      muzzle(g, 'grey', { long: 0.19, thick: 0.07 })
      cowl(g, 'fur')
      for (const q of [-1, 1])
        g.at({ x: q * 0.115, y: 1.68, z: 0.02, roll: q * 2.75, yaw: q * 0.5 }, () =>
          puff(
            g,
            EAR.map(([x, y]) => [x * 1.5, y * 0.62]),
            'dark',
            { t: 0.02, thin: true, pen: PEN }
          )
        )
    })
    g.bone(3, () => {
      // a book, held open under his nose
      g.at({ x: 0.12, y: 0.9, z: 0.24, pitch: -0.9 }, () => {
        for (const q of [-1, 1])
          g.quad(
            ...(q > 0
              ? [
                  [0, -0.12, 0],
                  [0.18, -0.12, 0.04],
                  [0.18, 0.13, 0.04],
                  [0, 0.13, 0]
                ]
              : [
                  [-0.18, -0.12, 0.04],
                  [0, -0.12, 0],
                  [0, 0.13, 0],
                  [-0.18, 0.13, 0.04]
                ]),
            'white',
            { shard: 9, both: true }
          )
        for (const q of [-1, 1])
          for (let i = 0; i < 4; i++)
            g.line([q * 0.03, 0.08 - i * 0.05, 0.02], [q * 0.15, 0.08 - i * 0.05, 0.045], { ...PEN, w: 1.6, rank: 2 })
        g.path(
          [
            [-0.18, -0.12, 0.04],
            [0, -0.12, 0],
            [0.18, -0.12, 0.04],
            [0.18, 0.13, 0.04],
            [0, 0.13, 0],
            [-0.18, 0.13, 0.04],
            [-0.18, -0.12, 0.04]
          ],
          { ...PEN, w: 1.6 }
        )
      })
    })
  }),
  vulpes: F('vulpes', (g) => {
    gown(g, 'grey', { hem: 'white', belt: 'fur' })
    arms(g, 'grey', 'orange', { hang: 0.22 })
    g.bone(0, () => {
      pipe(
        g,
        [
          [0, 0.62, -0.18],
          [0.05, 0.5, -0.42],
          [0.1, 0.62, -0.66],
          [0.06, 0.86, -0.8]
        ],
        [0.04, 0.1, 0.13, 0.02],
        'orange',
        { seg: 7 }
      )
      ball(g, 0.06, 0.86, -0.8, 0.05, 0.08, 0.05, 'white', { seg: 6 })
    })
    g.bone(1, () => {
      muzzle(g, 'orange', { long: 0.2, thick: 0.055, tip: 0.35 })
      cowl(g, 'grey')
      for (const q of [-1, 1])
        puff(
          g,
          [
            [q * 0.03, 1.72],
            [q * 0.13, 1.71],
            [q * 0.11, 1.88]
          ],
          'orange',
          { t: 0.02, thin: true, z: 0.03, pen: PEN }
        )
    })
  }),
  anser: F('anser', (g) => {
    g.bone(0, () => {
      ball(g, 0, 0.78, -0.08, 0.26, 0.27, 0.42, 'white', { seg: 9 })
      puff(
        g,
        path('M-.5 .86 L-.62 1.04 L-.36 .96Z', 1).map(([x, y]) => [x, y]),
        'white',
        { t: 0.001, line: false, back: false }
      )
      pipe(
        g,
        [
          [0, 0.88, 0.22],
          [0, 1.1, 0.36],
          [0, 1.36, 0.3],
          [0, 1.52, 0.3]
        ],
        [0.12, 0.075, 0.06, 0.06],
        'white',
        { seg: 7 }
      )
      pipe(
        g,
        [
          [0, 0.86, -0.42],
          [0, 0.98, -0.62]
        ],
        [0.14, 0.02],
        'white',
        { seg: 6 }
      )
    })
    for (const q of [1, -1]) {
      g.bone(q > 0 ? 2 : 4, () => {
        g.at({ x: q * 0.25, y: 0.86, z: -0.06, yaw: q * Math.PI * 0.5 }, () =>
          puff(
            g,
            path(
              q > 0
                ? 'M.2 .1 C.1 .18 -.3 .16 -.52 -.12 C-.3 -.14 0 -.2 .2 -.02Z'
                : 'M-.2 .1 C-.1 .18 .3 .16 .52 -.12 C.3 -.14 0 -.2 -.2 -.02Z',
              3
            ),
            'white',
            { t: 0.03, thin: true, pen: PEN }
          )
        )
      })
      g.bone(q > 0 ? 6 : 8, () =>
        pipe(
          g,
          [
            [q * 0.1, 0.55, 0],
            [q * 0.1, 0.3, 0.01]
          ],
          0.028,
          'orange',
          { seg: 5 }
        )
      )
      g.bone(q > 0 ? 7 : 9, () => {
        pipe(
          g,
          [
            [q * 0.1, 0.3, 0.01],
            [q * 0.1, 0.03, 0]
          ],
          0.024,
          'orange',
          { seg: 5 }
        )
        g.face(
          [
            [q * 0.1, 0.02, -0.05],
            [q * 0.1 + 0.09, 0.02, 0.2],
            [q * 0.1 - 0.09, 0.02, 0.2]
          ],
          'orange',
          { shard: 9, both: true }
        )
      })
    }
    g.bone(1, () => {
      ball(g, 0, 1.58, 0.33, 0.085, 0.085, 0.11, 'white', { seg: 8 })
      pipe(
        g,
        [
          [0, 1.57, 0.4],
          [0, 1.54, 0.6]
        ],
        [0.05, 0.018],
        'orange',
        { seg: 6 }
      )
      for (const q of [-1, 1]) g.line([q * 0.072, 1.61, 0.38], [q * 0.072, 1.59, 0.38], { ...PEN, w: 3.6 })
    })
  }),
  piscis: F('piscis', (g) => {
    // stands on his tail, and wears the hat for the balance
    g.bone(0, () => {
      const P = [
        [0.05, 0.2],
        [0.16, 0.5],
        [0.22, 0.9],
        [0.21, 1.25],
        [0.13, 1.5],
        [0.05, 1.62]
      ]
      turnery(g, P, 'sky', { seg: 9 })
      for (const q of [-1, 1])
        g.path(
          P.map(([r, y]) => [q * r, y, 0]),
          PEN
        )
      puff(g, path('M0 .28 C-.1 .2 -.34 .16 -.36 0 C-.2 .04 -.08 .02 0 .1 C.08 .02 .2 .04 .36 0 C.34 .16 .1 .2 0 .28Z', 3), 'blue', {
        t: 0.03,
        thin: true,
        pen: PEN
      })
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++) {
          const y = 0.55 + j * 0.14,
            a = (i - 1 + (j % 2) * 0.5) * 0.62,
            r = 0.2 * (1 - Math.abs(y - 1) * 0.35)
          g.path(
            [
              [-0.2, 0.04],
              [0, -0.03],
              [0.2, 0.04]
            ].map(([d, e]) => [Math.sin(a + d) * r * 1.06, y + e, Math.cos(a + d) * r * 1.06]),
            { ...PEN, w: 1, rank: 2 }
          )
        }
      for (const q of [-1, 1]) {
        ball(g, q * 0.1, 1.34, 0.15, 0.05, 0.055, 0.04, 'white', { seg: 7 })
        g.line([q * 0.1, 1.36, 0.19], [q * 0.1, 1.32, 0.19], { ...PEN, w: 4.4 })
      }
      g.path(
        [
          [-0.09, 1.18, 0.19],
          [0, 1.15, 0.215],
          [0.09, 1.18, 0.19]
        ],
        { ...PEN, w: 2.2 }
      )
    })
    for (const q of [1, -1])
      g.bone(q > 0 ? 2 : 4, () =>
        g.at({ x: q * 0.2, y: 1.12, z: 0 }, () =>
          puff(
            g,
            path(
              q > 0
                ? 'M0 .08 C.14 .1 .3 0 .34 -.2 C.2 -.18 .06 -.14 0 -.08Z'
                : 'M0 .08 C-.14 .1 -.3 0 -.34 -.2 C-.2 -.18 -.06 -.14 0 -.08Z',
              3
            ),
            'blue',
            { t: 0.02, thin: true, pen: PEN }
          )
        )
      )
    g.bone(1, () => {
      turnery(
        g,
        [
          [0.34, 1.5],
          [0.31, 1.53],
          [0.13, 1.56],
          [0.13, 1.72],
          [0.05, 1.78],
          [0, 1.78]
        ],
        'red',
        { seg: 10, rings: [0, 2], pen: { w: 1.6 } }
      )
      pipe(
        g,
        [
          [0.1, 1.6, 0.06],
          [0.2, 1.86, 0],
          [0.12, 2.04, -0.12]
        ],
        [0.012, 0.045, 0.006],
        'white',
        { seg: 5 }
      )
    })
  })
}
