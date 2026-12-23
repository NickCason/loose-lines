// Things to hit. Small, quick, numerous.
import { TAU } from '../../core/math.js'
import { F, dash, dial, FINE, flange, hoop, MID, OUT, polar, THIN, txt } from './parts.js'
const toss = (g, name, kind, fn, o = {}) => g.object({ kind, toss: true, name, hp: 1, drag: 0.012, ...o }, () => fn(g))
export const barrel = (g, col = 'rust') =>
  toss(
    g,
    'barrel',
    'metal',
    () => {
      g.lathe(
        [
          [0.3, 0],
          [0.3, 0.88],
          [0.02, 0.88]
        ],
        col,
        { seg: 8, rings: [1], pen: MID }
      )
      for (const y of [0.3, 0.6]) g.circle([0, y, 0], 0.31, { seg: 8, ...THIN, rank: 3, over: 0 })
    },
    { solid: 'round' }
  )
export const cone = (g) =>
  toss(
    g,
    'cone',
    'paper',
    () => {
      g.box(0, 0, 0, 0.42, 0.05, 0.42, 'rust', { ...F, lines: false })
      g.lathe(
        [
          [0.16, 0.05],
          [0.03, 0.74]
        ],
        'rust',
        { seg: 6, lines: false }
      )
      g.line([-0.16, 0.05, 0], [-0.03, 0.74, 0], { ...MID, color: 1, over: 0.02 })
      g.line([0.16, 0.05, 0], [0.03, 0.74, 0], { ...MID, color: 1, over: 0.02 })
      for (const [y, r] of [
        [0.3, 0.115],
        [0.46, 0.085]
      ])
        g.circle([0, y, 0], r, { seg: 5, w: 1.6, rank: 2, over: 0 })
    },
    { solid: 'round' }
  )
export const crate = (g, s = 0.9, tag = '') =>
  toss(g, 'crate', 'wood', () => {
    const h = s * 0.8
    g.box(0, 0, 0, s * 1.2, h, s, 'wood', { ...F, pen: { ...MID, over: 0.06 }, base: true })
    g.line([-s * 0.6, 0.02, s / 2 + 0.01], [s * 0.6, h, s / 2 + 0.01], THIN)
    for (const y of [0.33, 0.66]) g.line([-s * 0.6, h * y, s / 2 + 0.01], [s * 0.6, h * y, s / 2 + 0.01], FINE)
    if (tag) txt(g, tag, 0, h * 0.4, s / 2 + 0.03, s * 0.2, { rank: 3, w: 1.5 })
  })
export const pallet = (g, n = 1) => {
  for (let k = 0; k < n; k++)
    g.at(g.r.range(-0.05, 0.05), k * 0.17, 0, g.r.range(-0.12, 0.12), () =>
      toss(g, 'pallet', 'wood', () => {
        g.box(0, 0, 0, 1.2, 0.15, 1, 'wood', { ...F, lines: false })
        for (const s of [-1, 1]) {
          g.line([-0.6, 0.15, s * 0.5], [0.6, 0.15, s * 0.5], { ...THIN, w: 1.3 })
          g.line([s * 0.6, 0.15, -0.5], [s * 0.6, 0.15, 0.5], { ...THIN, w: 1.3 })
        }
        if (k === n - 1) for (const x of [-0.2, 0.2]) g.line([x, 0.16, -0.5], [x, 0.16, 0.5], FINE)
      })
    )
}
export const barrier = (g, L = 2.4, col = 'white') =>
  toss(
    g,
    'barrier',
    'stone',
    () => {
      g.extrude(
        [
          [-0.3, 0],
          [0.3, 0],
          [0.22, 0.22],
          [0.09, 0.45],
          [0.09, 0.85],
          [-0.09, 0.85],
          [-0.09, 0.45],
          [-0.22, 0.22]
        ],
        -L / 2,
        L / 2,
        col,
        { ...F, pen: { ...THIN, over: 0.04 }, smooth: true }
      )
      for (let z = -L / 2 + 0.3; z < L / 2 - 0.2; z += 0.5)
        for (const s of [-1, 1]) g.line([s * 0.1, 0.5, z], [s * 0.1, 0.8, z + 0.28], { ...MID, color: 1, w: 2.4, over: 0 })
    },
    { drag: 0.04 }
  )
export const drum = (g, R = 0.9) =>
  toss(
    g,
    'cable drum',
    'wood',
    () => {
      g.at({ y: R, roll: Math.PI / 2 }, () => {
        for (const y of [-0.42, 0.34]) {
          g.lathe(
            [
              [0.02, y],
              [R, y],
              [R, y + 0.08],
              [0.02, y + 0.08]
            ],
            'wood',
            { seg: 12, lines: false }
          )
          g.circle([0, y < 0 ? y - 0.01 : y + 0.09, 0], R, { seg: 14, ...MID })
          g.circle([0, y < 0 ? y - 0.01 : y + 0.09, 0], R * 0.3, { seg: 8, ...THIN })
          for (let k = 0; k < 6; k++)
            g.line(polar(R * 0.3, (k / 6) * TAU, y < 0 ? y - 0.01 : y + 0.09), polar(R, (k / 6) * TAU, y < 0 ? y - 0.01 : y + 0.09), FINE)
        }
        g.lathe(
          [
            [R * 0.62, -0.34],
            [R * 0.62, 0.34]
          ],
          'slate',
          { seg: 10, lines: false, tone: 0.2 }
        )
        for (const y of [-0.2, 0, 0.2]) g.circle([0, y, 0], R * 0.63, { seg: 10, ...FINE })
      })
    },
    { solid: 'round' }
  )
export const toilet = (g) =>
  toss(
    g,
    'site toilet',
    'metal',
    () => {
      g.box(0, 0, 0, 1.15, 2.2, 1.15, 'teal', { ...F, pen: MID, base: true })
      g.path(
        [
          [-0.42, 0.15, 0.59],
          [0.42, 0.15, 0.59],
          [0.42, 1.95, 0.59],
          [-0.42, 1.95, 0.59],
          [-0.42, 0.15, 0.59]
        ],
        THIN
      )
      txt(g, 'IN USE', 0, 1.5, 0.61, 0.17, { color: 3, w: 1.5 })
      g.box(0, 2.2, 0, 1.25, 0.14, 1.25, 'white', { ...F, pen: THIN })
    },
    { drag: 0.05 }
  )
export const bollard = (g) =>
  g.object({ kind: 'metal', hp: 9, name: 'bollard', solid: 'round', drag: 0.1 }, () => {
    g.lathe(
      [
        [0.34, 0],
        [0.24, 0.12],
        [0.22, 0.62],
        [0.38, 0.78],
        [0.34, 0.95],
        [0.02, 1]
      ],
      'white',
      { seg: 9, rings: [0, 3, 4], pen: MID }
    )
  })
/** Fence panels: n of them along +X, breaking one by one. */
export function fence(g, n, { pw = 2.6, h = 1.9, sign = '' } = {}) {
  for (let i = 0; i < n; i++)
    g.at((i - n / 2 + 0.5) * pw, 0, g.r.range(-0.05, 0.05), g.r.range(-0.03, 0.03), () =>
      g.object({ kind: 'metal', hp: 3, name: 'fence', drag: 0.015, solid: { w: pw, d: 0.12, h } }, () => {
        const x = pw / 2 - 0.05
        g.path(
          [
            [-x, 0, 0],
            [-x, h, 0],
            [x, h, 0],
            [x, 0, 0]
          ],
          { ...MID, over: 0.1 }
        )
        g.line([-x, 0.2, 0], [x, 0.2, 0], THIN)
        g.line([-x, h * 0.55, 0], [x, h * 0.55, 0], FINE)
        for (let k = 1; k < 5; k++)
          g.line([-x + (k / 5) * 2 * x, 0.2, 0], [-x + (k / 5) * 2 * x, h, 0], { ...FINE, rank: k % 2 ? 2 : 3, over: 0 })
        if (sign && i % 3 === 1) {
          g.box(0, h * 0.42, 0.04, 1.3, 0.62, 0.03, 'white', { ...F, pen: THIN })
          txt(g, sign, 0, h * 0.42 + 0.22, 0.07, 0.2, { rank: 3, w: 1.5 })
        } else g.box(0, h * 0.9, 0, 0.1, 0.1, 0.03, 'white', { ...F, lines: false })
      })
    )
}
/** Striped board that shows a bend. */
export const chevron = (g, s = 1) =>
  g.object({ kind: 'metal', hp: 3, name: 'chevron board', drag: 0.02, solid: { w: 1.7, d: 0.2, h: 2 } }, () => {
    for (const x of [-0.6, 0.6]) g.line([x, 0, 0], [x, 0.7, 0], { ...MID, w: 2 })
    g.box(0, 0.7, 0, 1.7, 1.15, 0.06, 'rust', { ...F, pen: OUT })
    for (const k of [-0.5, 0, 0.5])
      g.path(
        [
          [(k - 0.14) * s, 0.8, 0.05],
          [(k + 0.18) * s, 1.27, 0.05],
          [(k - 0.14) * s, 1.75, 0.05]
        ],
        { w: 4, rank: 0, over: 0, color: 2 }
      )
  })
/** Lamp post, arm over the road (+Z), with its light drawn as dashed lines. */
export const lamp = (g, h = 7.5, arm = 2.2, rays = true) =>
  g.object({ kind: 'metal', hp: 8, name: 'lamp post', drag: 0.05, solid: { w: 0.4, d: 0.4, h: 3 } }, () => {
    g.tube(
      [
        [0, 0, 0],
        [0, h, 0]
      ],
      [0.13, 0.08],
      'white',
      { seg: 6, lines: 1, pen: MID }
    )
    g.box(0, 0, 0, 0.5, 0.35, 0.5, 'steel', { ...F, pen: THIN })
    g.path(
      [
        [0, h - 0.9, 0],
        [0, h, 0.3],
        [0, h + 0.15, arm]
      ],
      { ...MID, w: 2.2 }
    )
    g.line([0, h - 1.6, 0], [0, h + 0.05, arm * 0.7], THIN)
    g.material('lamp', () => g.box(0, h - 0.1, arm, 0.55, 0.22, 1.1, 'glow', { ...F, pen: MID }))
    if (rays)
      for (const x of [-1.6, 1.6]) dash(g, [x * 0.12, h - 0.15, arm], [x, 0.2, arm + 0.4], { color: 2, w: 0.9, rank: 2 }, [1.4, 0.9])
  })
/** Brick wall, L long, h high: courses of loose blocks that come out one by one. */
export function bricks(g, L, h, { bw = 1.6, bh = 0.84, sign = '', col = 'brick', hp = 9, drag = 0.05 } = {}) {
  const nx = Math.round(L / bw),
    ny = Math.round(h / bh),
    below = []
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = (i - nx / 2 + 0.5) * bw
      below[i] = g.at(x, j * bh, 0, 0, () =>
        g.object({ kind: 'stone', hp, on: below[i], name: 'brick wall', drag, solid: { w: bw, d: 0.4, h: bh } }, () => {
          g.box(0, 0, 0, bw, bh, 0.4, col, { ...F, lines: false })
          if (j === ny - 1) g.line([-bw / 2, bh, 0.2], [bw / 2, bh, 0.2], OUT)
          if (i === 0) g.line([-bw / 2, 0, 0.2], [-bw / 2, bh, 0.2], OUT)
          if (i === nx - 1) g.line([bw / 2, 0, 0.2], [bw / 2, bh, 0.2], OUT)
          for (const s of [1, -1]) {
            for (const y of [0.01, bh / 2]) g.line([-bw / 2, y, s * 0.21], [bw / 2, y, s * 0.21], { ...THIN, rank: s > 0 ? 2 : 3, over: 0 })
            if (s > 0)
              for (const [a, y] of [
                [-0.25, 0],
                [0.25, 0],
                [0, bh / 2]
              ])
                g.line([a * bw, y, s * 0.21], [a * bw, y + bh / 2, s * 0.21], { ...FINE, rank: 2, over: 0 })
          }
        })
      )
    }
  if (sign)
    g.at(0, 0, 0, 0, () =>
      g.object({ kind: 'paper', hp: 1, on: below[nx >> 1], solid: false }, () => {
        ;[]
          .concat(sign)
          .forEach((t, k) =>
            g.text(t, 0, h * (sign.length > 2 ? 0.42 : 0.55 - k * 0.27), 0.26, h * (k ? 0.13 : 0.21), {
              color: 1,
              w: k ? 2.2 : 3.2,
              rank: 1
            })
          )
      })
    )
  return below[nx >> 1]
}
/** Control pillar with a dial and a lamp. */
export const pillar = (g, label = '', v = 0.6) =>
  g.object({ kind: 'metal', hp: 4, name: 'control panel', drag: 0.04 }, () => {
    g.box(0, 0, 0, 0.9, 1.7, 0.5, 'teal', { ...F, pen: MID, base: true })
    g.at(0, 1.18, 0.26, 0, () => dial(g, 0.32, v, { ticks: 11 }))
    g.material('lamp', () => {
      g.box(-0.28, 0.55, 0.26, 0.14, 0.14, 0.05, 'glow', { ...F, pen: THIN })
      g.box(0, 0.55, 0.26, 0.14, 0.14, 0.05, 'red', { ...F, pen: THIN })
    })
    if (label) txt(g, label, 0, 0.25, 0.27, 0.14, { w: 1.1 })
  })
/** Fork-lift truck. */
export const forklift = (g) =>
  g.object({ kind: 'metal', hp: 7, name: 'fork-lift', drag: 0.12 }, () => {
    g.box(0, 0.35, -0.3, 1.2, 0.75, 1.9, 'amber', { ...F, pen: MID })
    g.box(0, 1.1, -0.9, 1.2, 0.35, 0.6, 'amber', { ...F, pen: MID })
    for (const x of [-0.55, 0.55]) {
      g.line([x, 1.1, 0.5], [x, 2.15, 0.2], MID)
      g.line([x, 1.4, -1.1], [x, 2.15, -0.9], MID)
      g.line([x * 0.7, 0.1, 0.85], [x * 0.7, 2.6, 0.85], { ...MID, w: 2.4 })
      g.line([x * 0.5, 0.15, 0.85], [x * 0.5, 0.15, 1.95], { ...MID, w: 2.4 })
      for (const z of [0.45, -0.95]) {
        hoop(g, [x * 1.12, 0.35, z], [1, 0, 0], 0.35, { ...MID }, 9)
        hoop(g, [x * 1.12, 0.35, z], [1, 0, 0], 0.15, { ...THIN }, 7)
      }
    }
    g.box(0, 2.15, -0.35, 1.2, 0.06, 1.2, 'amber', { ...F, pen: THIN })
    g.material('lamp', () => {
      g.box(0.4, 2.21, -0.35, 0.16, 0.18, 0.16, 'glow', { ...F, pen: THIN })
      g.box(-0.4, 0.8, 0.67, 0.2, 0.2, 0.05, 'glow', { ...F, pen: THIN })
    })
  })
export const cylinderRack = (g, n = 4) => {
  for (let i = 0; i < n; i++)
    g.at((i - n / 2) * 0.32, 0, 0, 0, () =>
      toss(
        g,
        'gas bottle',
        'metal',
        () => {
          g.lathe(
            [
              [0.13, 0],
              [0.13, 1.25],
              [0.05, 1.42],
              [0.05, 1.52],
              [0, 1.52]
            ],
            i % 2 ? 'rust' : 'teal',
            { seg: 7, rings: [1], pen: THIN }
          )
        },
        { solid: 'round' }
      )
    )
}
/** Length of big pipe waiting to be fitted: rolls away when hit. */
export const spool = (g, L = 3, r = 0.5) =>
  toss(
    g,
    'pipe spool',
    'metal',
    () => {
      const a = [-L / 2, r * 1.5, 0],
        b = [L / 2, r * 1.5, 0]
      g.tube([a, b], r, 'white', { seg: 9, lines: 2, cap: true, pen: THIN })
      flange(g, a, [1, 0, 0], r, 'white')
      flange(g, b, [1, 0, 0], r, 'white')
    },
    { drag: 0.05 }
  )
