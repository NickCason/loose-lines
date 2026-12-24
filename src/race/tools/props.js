import { TAU } from '../../core/math.js'

/** The four things that are bigger than they should be. Each stands on its working end, at the origin. */

/** A pencil seven metres long, the point down. hard: one of the rivals' own, plain cedar with a band. */
export function pencil(g, color, hard = false) {
  const six = Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.36, Math.cos((i / 6) * TAU) * 0.36]),
    top = 5.6
  g.lathe(
    [
      [0, 0],
      [0.05, 0.1],
      [0.12, 0.42]
    ],
    0x33323a,
    { seg: 6, rings: [2], tone: 0.3 }
  )
  g.lathe(
    [
      [0.12, 0.42],
      [0.34, 1.32]
    ],
    0xeccf9f,
    { seg: 8, rings: [], sides: 5, pen: { w: 1, rank: 2 } }
  )
  g.ink({ w: 2, rank: 0, over: 0.06, dbl: 0.5 }, () => g.prism(six, 1.24, top, color, { shard: 9, cap: false }))
  // where the knife went round, the paint ends in scallops
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU,
      at = (u, y) => [Math.sin(a + u) * 0.355, y, Math.cos(a + u) * 0.355]
    g.path([at(-0.5, 1.26), at(-0.25, 1.46), at(0, 1.52), at(0.25, 1.46), at(0.5, 1.26)], { w: 1.4, over: 0 })
  }
  if (hard)
    g.lathe(
      [
        [0.365, top - 1.1],
        [0.365, top - 0.7]
      ],
      0x4a4650,
      { seg: 6, rings: [0, 1] }
    )
  g.lathe(
    [
      [0.38, top],
      [0.4, top + 0.12],
      [0.37, top + 0.3],
      [0.4, top + 0.48],
      [0.38, top + 0.62]
    ],
    0xc9ccd4,
    { seg: 10, rings: [0, 1, 2, 3, 4] }
  )
  g.lathe(
    [
      [0.35, top + 0.62],
      [0.36, top + 1.0],
      [0.26, top + 1.2],
      [0, top + 1.26]
    ],
    0xe79a96,
    { seg: 10, rings: [1], sides: 2 }
  )
  for (const s of [0, 3])
    g.at({ x: 0, y: 3.6, z: 0, yaw: ((s + 0.5) / 6) * TAU }, () =>
      g.at({ x: 0.06, y: 0, z: 0.325, roll: Math.PI / 2 }, () => g.text('NOT TO SCALE', 0, 0, 0, 0.2, { w: 1.6, rank: 1 }))
    )
}

/** An eraser as big as a shed, in its paper sleeve, one end worn round. */
export function rubber(g) {
  const w = 1.25,
    d = 0.62,
    end = [
      [-w, 0.34],
      [-w * 0.86, 0.1],
      [-w * 0.45, 0],
      [w * 0.35, 0.03],
      [w * 0.8, 0.16],
      [w, 0.46],
      [w, 1.0],
      [-w, 1.0]
    ]
  g.ink({ w: 2.2, rank: 0, dbl: 0.6 }, () => {
    g.extrude(end, -d, d, 0xf2a7a8, { shard: 9 })
    g.box(0, 0.98, 0, w * 2 + 0.08, 1.75, d * 2 + 0.08, 0x3f6db5, { shard: 9, top: 0xf6f2e8 })
  })
  for (const z of [d + 0.05, -d - 0.05]) {
    const s = Math.sign(z)
    g.at({ x: 0, y: 0, z, yaw: s < 0 ? Math.PI : 0 }, () => {
      g.quad([-w - 0.03, 1.42, 0], [w + 0.03, 1.42, 0], [w + 0.03, 2.34, 0], [-w - 0.03, 2.34, 0], 0xfaf6ec, { shard: 9 })
      g.line([-w - 0.03, 1.42, 0.01], [w + 0.03, 1.42, 0.01], { w: 1.4 })
      g.line([-w - 0.03, 2.34, 0.01], [w + 0.03, 2.34, 0.01], { w: 1.4 })
      g.text('SOFT', 0, 1.78, 0.03, 0.42, { w: 2.6, rank: 0 })
      g.text('NOT FOR 6B', 0, 1.52, 0.03, 0.17, { w: 1.4, rank: 1 })
    })
  }
  // worn: it is grey where it has been rubbing
  for (let i = 0; i < 5; i++) g.line([-0.7 + i * 0.28, 0.06, d + 0.01], [-0.5 + i * 0.28, 0.3, d + 0.01], { w: 1, over: 0 })
}

/** A bottle of drawing ink, about its middle, so that it can tumble. */
export function bottle(g) {
  g.at(0, -0.5, 0, 0, () => {
    g.ink({ w: 2, rank: 0, dbl: 0.4 }, () => {
      g.lathe(
        [
          [0, 0],
          [0.42, 0],
          [0.5, 0.1],
          [0.5, 0.52],
          [0.22, 0.72],
          [0.21, 0.86]
        ],
        0x2b4a94,
        { seg: 12, rings: [1, 3, 5], sides: 2, tone: 0.1 }
      )
      g.lathe(
        [
          [0.27, 0.84],
          [0.28, 1.1],
          [0, 1.13]
        ],
        0xd9b27a,
        { seg: 10, rings: [0, 1] }
      )
    })
    for (const a of [0, Math.PI])
      g.at({ x: 0, y: 0, z: 0, yaw: a }, () => {
        g.quad([-0.3, 0.14, 0.49], [0.3, 0.14, 0.49], [0.3, 0.46, 0.49], [-0.3, 0.46, 0.49], 0xfaf6ec, { shard: 9 })
        g.text('INK', 0, 0.22, 0.51, 0.18, { w: 2, rank: 0 })
      })
  })
}

/** Painters' tape: blue where the paper is light, cream where it is blue. */
export const tapeColor = (page) => (page.theme.medium === 2 ? 0xf0dca4 : 0x7db9dd)
/** A roll of it, lying flat, about its middle, so that it can roll. */
export function roll(g, color) {
  const R = 0.5,
    r = 0.3,
    h = 0.2,
    band = (profile, color, o) => g.lathe(profile, color, { seg: 14, ...o })
  g.ink({ w: 2, rank: 0, over: 0.03 }, () => {
    band(
      [
        [R, -h],
        [R, h]
      ],
      color,
      { rings: [0, 1] }
    )
    for (const s of [1, -1]) {
      const face = [
        [R, h * s],
        [r + 0.04, h * s]
      ]
      band(s > 0 ? face : face.reverse(), color, { rings: [], tone: -0.12 })
      g.circle([0, h * s, 0], r + 0.04, { seg: 14 })
      // layer upon layer, and the end of it
      g.circle([0, h * s, 0], 0.43, { seg: 14, w: 0.9, a0: 0.4, a1: 4.4, closed: false })
      g.circle([0, h * s, 0], 0.385, { seg: 14, w: 0.8, a0: 2.6, a1: 7.2, closed: false })
      g.line([0.02, h * s, r + 0.06], [-0.03, h * s, R + 0.05], { w: 1.4, over: 0 })
      g.line([R * 0.8, h * s, -0.22], [R * 0.6, h * s, -0.12], { w: 1, over: 0 })
    }
    band(
      [
        [r + 0.04, h],
        [r, h * 0.9],
        [r, -h * 0.9],
        [r + 0.04, -h]
      ],
      0xc79a62,
      { rings: [], tone: 0.12 }
    )
  })
  g.line([0.04, -h, R + 0.01], [0.02, h, R + 0.01], { w: 1.6, over: 0 })
}
