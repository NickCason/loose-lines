// The quay: cranes astride the road, a freighter moored in section, an exploded pump in the air.
import { lerp, TAU } from '../../core/math.js'
import { beam, container, dash, dial, F, hoop, ladder, lattice, MID, OUT, pipe, rail, THIN, wire, FINE } from './parts.js'
import { cloud, dim, note, RED, section, vdim, ORANGE, YELLOW } from './marks.js'
import { barrel, bollard, crate, drum, forklift, lamp, pallet, spool, toilet } from './props.js'
import { HEAD, QUAY } from './land.js'
import { pump, screw, trolley } from './machines.js'

const back = (g, x0, x1, y0, y1, z, col = 'slate', tone = 0.2) =>
    g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col, { shard: 9, tone }),
  rect = (g, x0, y0, x1, y1, z, o = THIN) =>
    g.path(
      [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
        [x0, y0, z]
      ],
      o
    )
const M2 = { ...MID, rank: 2 }
/** Freighter cut open along the quay. Local +Z faces the road; stern at x = -73, bow at +73. Rooms light up from the quay edge. */
export function ship(g) {
  const Z = -4.2,
    K = -2.5,
    D = 8.6,
    room = (x0, x1, fn) => {
      const c = (x0 + x1) / 2
      g.at(c, 0, 8, 0, () => g.object({ kind: 'metal', hp: Infinity, solid: false }, () => g.at(-c, 0, -8, 0, fn)))
    },
    cut = (x, y, sx, sy) => g.box(x, y, Z / 2, sx, sy, -Z, 'white', { shard: 12, pen: { ...OUT, over: 0.05 }, base: true }),
    win = (x0, x1, y0, y1) =>
      g.material('window', () =>
        g.quad([x0, y0, Z + 0.05], [x1, y0, Z + 0.05], [x1, y1, Z + 0.05], [x0, y1, Z + 0.05], 'glow', { shard: 9 })
      )
  // shell and floors
  const hull = [
    [-73, D],
    [-72.4, 5],
    [-69, 2.6],
    [-63.5, 1.6],
    [-62.6, K],
    [58, K],
    [64, K + 0.6],
    [69.5, -0.4],
    [69, 1],
    [66.6, 2],
    [68.6, 5.5],
    [72.5, 10.8]
  ]
  room(-70, 70, () => {
    for (const [i, k] of [
      [0, 3.2],
      [0.6, 1.4]
    ])
      g.path(
        hull.map(([x, y], n) => [x + (n < 4 ? i : n > 5 ? -i : 0), y + (n > 3 && n < 7 ? i : 0), 0.02]),
        { w: k, rank: 0, over: 0.2 }
      )
  })
  for (let i = 0; i < 6; i++) {
    const a = lerp(-62, 58, i / 6),
      b = lerp(-62, 58, (i + 1) / 6)
    room(a, b, () => {
      cut((a + b) / 2, K + 1.5, b - a, 0.28)
      back(g, a, b, K, K + 1.5, Z, 'slate', 0.3)
      for (let x = a + 1.2; x < b; x += 2.5) {
        g.line([x, K, 0], [x, K + 1.5, 0], MID)
        g.circle([x + 1.25, K + 0.75, 0], 0.5, { axis: 'z', ry: 0.36, seg: 8, ...THIN, over: 0 })
      }
      for (let x = a; x < b - 0.6; x += 0.8) g.line([x, K - 0.02, 0.03], [x + 0.5, K + 0.5, 0.03], { ...FINE, rank: 2 })
    })
  }
  const holds = [-44, -20, 4, 28, 52]
  room(-73, -46, () => cut(-59.5, D, 27, 0.4))
  room(52, 73, () => {
    cut(62.5, D, 21, 0.35)
    cut(64.5, 10.8, 15, 0.35)
    g.box(57, D, Z / 2, 0.4, 2.2, -Z, 'white', { ...F, pen: MID })
    back(g, 52, 66, -1, D, Z, 'slate', 0.3)
    for (let y = 1; y < 8; y += 2.4) g.line([52, y, 0], [66, y, 0], MID)
    g.text('CHAIN LOCKER', 59, 4.2, 0.1, 0.8, { w: 1.4 })
    for (let k = 0; k < 9; k++) hoop(g, [60 + Math.sin(k * 2.1) * 1.8, -0.3 + k * 0.32, -1], [0.3, 0, 1], 0.5, THIN, 7)
  })
  holds.forEach((x, i) =>
    room(x - 1, x + 1, () => {
      cut(x, K + 1.7, 0.5, D - K - 1.7)
      if (i && i < 4) for (let y = 0; y < D; y += 1.1) g.line([x - 0.25, y, 0.02], [x + 0.25, y + 0.5, 0.02], { ...FINE, rank: 2 })
    })
  )
  for (let h = 0; h < 4; h++) {
    const a = holds[h] + 0.25,
      b = holds[h + 1] - 0.25,
      c = (a + b) / 2
    room(a, b, () => {
      if (h === 1) win(a, b, K + 1.8, D)
      else {
        back(g, a, b, K + 1.8, 4.4, Z, 'slate', 0.3)
        win(a, b, 4.4, D)
        for (let x = a + 2.4; x < b; x += 2.4) g.line([x, 4.4, Z + 0.08], [x, D, Z + 0.08], THIN)
        g.line([a, 4.4, Z + 0.08], [b, 4.4, Z + 0.08], M2)
      }
      for (const s of [-1, 1]) {
        g.box(c + s * 10.4, D + 0.4, Z / 2, 0.3, 1.5, -Z, 'white', { ...F, pen: MID })
        g.box(c + s * 10.6, D, Z / 2, 2.4, 0.4, -Z, 'white', { ...F, pen: MID })
      }
      for (let k = 0; k < 5; k++) g.box(c - 8.2 + k * 4.1, D + 1.9, Z / 2, 3.9, 0.5, -Z, 'steel', { ...F, pen: MID })
      for (const x of [a + 5, b - 5]) g.material('lamp', () => g.box(x, D - 0.5, -0.4, 1.2, 0.25, 0.4, 'glow', { ...F, pen: THIN }))
      if (h === 0)
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) {
            const x = c - 7.6 + i * 7.6,
              y = K + 1.8 + j * 2.7
            g.box(x, y, -1.8, 7, 2.6, 2.6, ['rust', 'teal', 'amber', 'white', 'slate'][(i * 2 + j) % 5], { shard: 9, pen: M2, base: true })
            for (let k = -3; k <= 3; k++) g.line([x + k, y + 0.2, -0.48], [x + k, y + 2.4, -0.48], THIN)
          }
      if (h === 1) {
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 10 - (j % 2); i++) {
            const x = c - 10 + i * 2.2 + (j % 2) * 1.1,
              y = K + 2.95 + j * 1.88,
              P = Array.from({ length: 7 }, (_, k) => [x + Math.sin((k / 6) * TAU) * 1.1, y + Math.cos((k / 6) * TAU) * 1.1, -0.3])
            if (j < 4) g.face(P.slice(0, 6).reverse(), i % 3 ? 'amber' : 'rust', F)
            g.path(P, { ...M2, over: 0 })
            g.circle([x, y, -0.25], 0.26, { axis: 'z', seg: 6, ...THIN, over: 0 })
          }
        g.text('PENCILS, 4000 T, LOOSE', c, D - 1.15, 0.2, 0.75, { ...YELLOW, w: 1.7 })
      }
      if (h === 2) {
        const P = [
          [a, K + 1.8],
          [b, K + 1.8],
          [b, 1.4],
          [c + 5, 4.4],
          [c + 1, 6.2],
          [c - 5, 4],
          [a, 1.8]
        ]
        g.face(
          P.map(([x, y]) => [x, y, -1]),
          'rust',
          { shard: 5, tone: 0.1 }
        )
        g.path(
          P.slice(2).map(([x, y]) => [x, y, -0.95]),
          { ...OUT, wob: 1.4 }
        )
        for (let k = 0; k < 40; k++) {
          const x = g.r.range(a + 1, b - 1),
            y = g.r.range(K + 2, 3)
          g.circle([x, y, -0.9], g.r.range(0.15, 0.4), { axis: 'z', seg: 5, ...THIN, wob: 1, over: 0 })
        }
        g.text('LUMPS', c, 0.6, -0.8, 1.6, { w: 2.2 })
      }
      if (h === 3) {
        const W = [
          [-9, 2],
          [-7, 4.6],
          [-2, 6],
          [3, 5],
          [7, 3.4],
          [9.4, 5.4],
          [10, 3.2],
          [9.2, 1.6],
          [6, 1.4],
          [2, -0.4],
          [-4, -0.7],
          [-8, 0.4],
          [-9, 2]
        ]
        g.face(
          W.slice(0, 12)
            .reverse()
            .map(([x, y]) => [c + x, y, -0.6]),
          'slate',
          { shard: 6, tone: 0.1 }
        )
        for (let i = 1; i < W.length; i++)
          dash(g, [c + W[i - 1][0], W[i - 1][1], -0.5], [c + W[i][0], W[i][1], -0.5], { ...M2, rank: 0, w: 1.7 }, [0.7, 0.4])
        g.circle([c - 6.2, 3, -0.5], 0.25, { axis: 'z', seg: 6, ...MID })
        g.text('HIDDEN DETAIL', c + 0.5, 1.8, -0.4, 0.8, { w: 1.5 })
      }
    })
  }
  // engine room, shaft, screw, rudder
  room(-64, -44, () => {
    win(-62, -44.3, K + 1.8, D)
    g.box(-52, K + 1.8, -1.8, 14, 1.3, 2.6, 'steel', { ...F, pen: M2 })
    for (let i = 0; i < 6; i++) {
      const x = -57.6 + i * 2.25,
        t = Math.sin(i * 2.2) * 0.55
      g.box(x, 2.7, -1.8, 1.6, 2.9, 1.8, i % 2 ? 'teal' : 'white', { ...F, pen: M2 })
      g.box(x, 5.6, -1.8, 0.7, 0.9, 0.8, 'rust', { ...F, pen: THIN })
      g.box(x, 3.5 + t, -0.85, 1.2, 0.8, 0.1, 'white', { ...F, pen: THIN })
      g.line([x, 3.5 + t, -0.7], [x + Math.cos(i * 2.2) * 0.5, 1 + t, -0.5], { ...M2, w: 2.4 })
      g.circle([x, 0.75, -0.45], 0.55, { axis: 'z', seg: 9, ...MID })
    }
    pipe(
      g,
      [
        [-59, 7.4, -1.8],
        [-45.8, 7.4, -1.8]
      ],
      0.45,
      'rust',
      { flanges: 0 }
    )
    g.tube(
      [
        [-59, 0.3, -1.6],
        [-66, 0.3, -1.6]
      ],
      0.34,
      'white',
      { seg: 6 }
    )
    for (let i = 0; i < 3; i++) g.at(-60.6, 3.3 + i * 1.5, -0.6, 0, () => dial(g, 0.6, 0.3 + i * 0.25, { ticks: 11, seg: 10 }))
  })
  room(-73, -63, () => {
    g.lathe(
      [
        [0.5, 0],
        [0.6, 0.8],
        [0.1, 1.5]
      ],
      'white',
      { x: 0, seg: 6, lines: false }
    )
    g.quad([-71.4, -2.3, -1], [-68.4, -2.3, -1], [-68.8, 2.4, -1], [-71, 2.4, -1], 'steel', { ...F, tone: -0.1 })
    rect(g, -71.4, -2.3, -68.5, 2.4, -0.95, OUT)
  })
  // accommodation: six floors of small rooms
  for (let f = 0; f < 6; f++) {
    const x0 = -70 + f * 0.7,
      x1 = -46.5 - f * 1.3,
      y = D + 0.4 + f * 3
    room(x0, x1, () => {
      cut((x0 + x1) / 2, y + 2.75, x1 - x0 + (f === 5 ? 3 : 0.8), 0.25)
      const n = f === 5 ? 1 : 4 - (f >> 1),
        wd = (x1 - x0) / n
      for (let i = 0; i < n; i++) {
        const a = x0 + i * wd,
          b = a + wd,
          c = (a + b) / 2,
          k = (f * 3 + i * 5) % 6
        win(a + 0.1, b - 0.1, y, y + 2.75)
        g.line([b, y, 0], [b, y + 2.75, 0], OUT)
        g.line([a, y, 0], [a, y + 2.75, 0], OUT)
        g.material('lamp', () => g.box(c, y + 2.55, -0.5, 0.6, 0.16, 0.3, 'glow', { ...F, pen: THIN }))
        if (f === 5) {
          for (let q = 0; q < 6; q++) rect(g, a + 0.5 + q * (wd / 6.2), y + 1.2, a + 0.4 + (q + 0.9) * (wd / 6.2), y + 2.4, Z + 0.1, M2)
          hoop(g, [c, y + 1.1, -1], [0, 0, 1], 0.55, MID, 10)
          g.line([c, y, -1], [c, y + 1.1, -1], M2)
        } else if (k < 2) {
          for (const h of [0.5, 1.7]) {
            g.line([a + 0.4, y + h, -0.5], [a + 2.6, y + h, -0.5], { ...M2, w: 2 })
            g.path(
              [
                [a + 0.5, y + h, -0.5],
                [a + 0.7, y + h + 0.35, -0.5],
                [a + 2.2, y + h + 0.3, -0.5],
                [a + 2.5, y + h, -0.5]
              ],
              THIN
            )
          }
        } else if (k === 2) {
          g.line([c - 1, y + 0.8, -0.5], [c + 1, y + 0.8, -0.5], { ...M2, w: 2 })
          for (const q of [-0.8, 0.8]) g.line([c + q, y, -0.5], [c + q, y + 0.8, -0.5], M2)
          g.circle([c, y + 1, -0.5], 0.2, { axis: 'z', seg: 6, ...THIN })
        } else if (k === 3) {
          for (let q = 0; q < 7; q++) g.line([c - 1.4 + q * 0.4, y + q * 0.39, -0.5], [c - 1 + q * 0.4, y + q * 0.39, -0.5], M2)
          g.line([c - 1.4, y, -0.5], [c + 1.4, y + 2.7, -0.5], THIN)
        } else if (k === 4) {
          rect(g, c - 0.5, y, c + 0.5, y + 2, -0.5, M2)
          g.circle([c + 0.3, y + 1, -0.45], 0.08, { axis: 'z', seg: 5, ...THIN })
        } else {
          rect(g, c - 1, y + 0.9, c + 1, y + 2.1, -0.5, THIN)
          g.line([c - 1, y + 1.5, -0.5], [c + 1, y + 1.9, -0.5], RED)
        }
      }
    })
  }
  room(-68, -50, () => {
    const y = D + 18.4
    g.box(-62, y, Z / 2, 6, 6.4, 3.6, 'white', { shard: 9, pen: OUT })
    g.box(-62, y + 4.2, Z / 2, 6.1, 1.5, 3.7, 'rust', { ...F, pen: MID })
    g.line([-52, y, -2], [-52, y + 8, -2], OUT)
    for (const k of [3, 5, 6.6]) g.line([-54, y + k, -2], [-50, y + k, -2], MID)
    g.at(0, 0, 0.2, 0, () => {
      cloud(g, -72, y + 9, -58, y + 14, { r: 1.5, n: 'C', w: 2.4 })
      g.text('SMOKE BY OTHERS', -65, y + 11.1, 0, 0.95, { ...RED, w: 1.7, rank: 1 })
    })
    for (const x of [-60, -64])
      g.path(
        [
          [x, y + 6.4, -1.5],
          [x - 0.5, y + 7.4, -1.4],
          [x + 0.2, y + 8.4, -1.4]
        ],
        { ...MID, wob: 1.6 }
      )
  })
  room(-22, 30, () => {
    for (const x of [-20, 28]) {
      g.tube(
        [
          [x, D, -2],
          [x, D + 13, -2]
        ],
        0.7,
        'white',
        { seg: 8 }
      )
      g.box(x, D + 11, -2, 2.4, 2.2, 2.2, 'amber', { ...F, pen: MID })
      lattice(g, [x + 1, D + 12, -2], [x + 19, D + 17, -2], [0, 1.1, 0], 8)
      g.line([x, D + 15, -2], [x + 19, D + 17.6, -2], THIN)
      g.line([x + 19, D + 17, -2], [x + 19, D + 5, -2], THIN)
    }
  })
  room(-10, 40, () => {
    rail(
      g,
      [
        [-19, D + 0.4, 0],
        [4, D + 0.4, 0],
        [28, D + 0.4, 0],
        [56, D + 0.4, 0]
      ],
      { step: 3 }
    )
    g.at(62, 11.4, 0.1, 0, () => {
      g.text('MV APPROXIMATE', 0, 0, 0, 1.25, { w: 2.4, rank: 0 })
      g.text('SHOWN IN SECTION A-A', 0, -1.6, 0, 0.6, { ...ORANGE, w: 1.5 })
    })
  })
}
/** Quay crane standing over the road. Local +Z along the road, water at -X. tx = where the trolley is, low = how low its box hangs. */
export function sts(g, w, z, { no = 1, tx = -26, low = 14, tag = 'SWL 40 T', run = false } = {}) {
  g.at(0, 0, z, 0, () => {
    const A = -11.8,
      B = 12.4,
      c = 'white'
    for (const x of [A, B]) {
      for (const s of [-1, 1]) {
        beam(g, [x, 1.2, s * 7.4], [x, 27.5, s * 5.2], 1.35, c, { t1: 1, pen: OUT, shard: 9 })
        g.box(x, 0, s * 7.6, 1.2, 1.2, 4, 'amber', { ...F, pen: MID, base: true })
        for (const k of [-1.2, 0, 1.2]) hoop(g, [x + (x < 0 ? 0.62 : -0.62), 0.4, s * 7.6 + k], [1, 0, 0], 0.38, THIN, 8)
        w.wall({ x, z: z + s * 7.5, w: 1.3, d: 4, y0: 0, y1: 5 })
        for (let k = 0; k < 6; k++)
          g.line([x + 0.69, 1.3 + k * 0.7, s * 7.3 - 0.6], [x + 0.69, 1.9 + k * 0.7, s * 7.3 + 0.6], { color: 2, w: 3, rank: 1, over: 0 })
      }
      beam(g, [x, 3.4, -7], [x, 3.4, 7], 0.8, c, { edges: 4 })
      beam(g, [x, 15, -6.2], [x, 15, 6.2], 0.9, c)
      g.line([x, 15, -6.2], [x, 27, 5], MID)
      g.line([x, 15, 6.2], [x, 27, -5], MID)
    }
    for (const s of [-1, 1]) {
      beam(g, [A, 24, s * 5.6], [B, 24, s * 5.6], 0.9, c, { h: 1.9, pen: OUT, shard: 9 })
      g.line([A, 17, s * 6.1], [-5, 23, s * 5.6], MID)
      g.line([B, 17, s * 6.1], [5, 23, s * 5.6], MID)
      beam(g, [-45, 28.4, s * 2.5], [25, 28.4, s * 2.5], 0.8, c, { h: 1.9, pen: OUT, shard: 14 })
      for (const [x, y] of [
        [-40, 30],
        [-24, 30],
        [23, 30]
      ])
        g.line([A, 45, s * 0.6], [x, y - 0.6, s * 2.5], { ...OUT, w: 1.5 })
      beam(g, [A, 28, s * 5], [A, 45.5, s * 0.5], 0.8, c, { edges: 2, pen: OUT })
      beam(g, [B, 28, s * 5], [A, 45, s * 0.6], 0.55, c, { edges: 2 })
    }
    for (let x = -42; x < 24; x += 4.4) {
      g.line([x, 28.4, -2.5], [x, 28.4, 2.5], THIN)
      g.line([x, 28.4, -2.5], [x + 4.4, 28.4, 2.5], THIN)
    }
    rail(
      g,
      [
        [-44, 29.4, -3],
        [24, 29.4, -3]
      ],
      { step: 5, pen: { ...THIN, rank: 2 } }
    )
    g.box(17, 29.5, 0, 8, 3.8, 6, 'steel', { shard: 9, pen: OUT })
    for (const s of [-1, 1]) {
      for (const k of [-2.4, 0, 2.4])
        g.material('window', () =>
          g.quad(
            ...(s > 0
              ? [
                  [17 + k - 0.7, 31, 3.05],
                  [17 + k + 0.7, 31, 3.05],
                  [17 + k + 0.7, 32.4, 3.05],
                  [17 + k - 0.7, 32.4, 3.05]
                ]
              : [
                  [17 + k + 0.7, 31, -3.05],
                  [17 + k - 0.7, 31, -3.05],
                  [17 + k - 0.7, 32.4, -3.05],
                  [17 + k + 0.7, 32.4, -3.05]
                ]),
            'glow',
            F
          )
        )
    }
    if (!run) {
      g.box(tx, 27, 0, 4, 1.1, 5.6, 'amber', { ...F, pen: MID })
      g.box(tx + 4, 24.2, -2.4, 2, 2.4, 2, 'white', { ...F, pen: MID })
      for (const s of [-1, 1]) for (const q of [-1, 1]) g.line([tx + s * 1.4, 27, q * 2], [tx + s * 1.1, low + 3.2, q * 3.2], THIN)
      g.box(tx, low + 2.8, 0, 2.6, 0.45, 7.2, 'amber', { ...F, pen: MID, base: true })
      g.at(tx, low, 0, Math.PI / 2, () =>
        container(g, 12.2, ['rust', 'teal', 'amber'][no % 3], { big: ['TBC', 'NTS', 'TBA'][no % 3], seed: no })
      )
    }
    g.at(B + 0.8, 3.8, -6.8, Math.PI / 2, () => ladder(g, 11, { step: 0.6 }))
    for (const x of [-7.5, -2.5, 2.5, 7.5])
      for (const s of [-1, 1]) g.material('lamp', () => g.box(x, 22.5, s * 5.9, 1.3, 0.5, 0.8, 'glow', { ...F, pen: MID }))
    g.at(0, 0, -7, Math.PI, () => {
      g.text('CRANE ' + no, 0, 23.4, -0.8, 1.25, { w: 2.6, rank: 0 })
      g.text(tag, 0, 21.2, -0.8, 0.8, { ...ORANGE, w: 1.7, rank: 1 })
    })
  })
}
/** Map pin stuck in the sea bed: a channel marker. */
function pin(g, h, col, tag) {
  const R = h * 0.21
  g.tube(
    [
      [0, -3, 0],
      [0, h - R, 0]
    ],
    [0.09, 0.34],
    'white',
    { seg: 6, lines: 1 }
  )
  const P = []
  for (let i = 0; i <= 7; i++) {
    const b = (i / 7) * Math.PI
    P.push([Math.sin(b) * R, h - Math.cos(b) * R])
  }
  g.lathe(P, col, { seg: 14, lines: false })
  g.circle([0, h, 0], R * 1.01, { seg: 16, ...MID, rank: 0 })
  g.circle([0, h + R * 0.5, 0], R * 0.87, { seg: 14, ...THIN })
  g.path(
    [
      [-R * 0.55, h + R * 0.35, R * 0.8],
      [-R * 0.3, h + R * 0.68, R * 0.7],
      [0, h + R * 0.8, R * 0.62]
    ],
    { ...OUT, w: 2.6 }
  )
  for (let k = 1; k < 4; k++) g.circle([0, -2.45, 0], 1 + k * 1.3, { seg: 12, ...THIN, rank: 1, a0: k, a1: k + 4.6, closed: false })
  if (tag)
    g.at(0, h + R * 1.5, 0, Math.PI, () => {
      g.text(tag, 0, 0, 0, 1.5, { ...ORANGE, w: 2, rank: 0 })
    })
}
export function quaySide(w) {
  const g = w.s,
    r = w.r
  for (const [x, z, h, c, t] of [
    [-34, 40, 15, 'red', ''],
    [-62, 74, 20, 'amber', 'YOU ARE NOT HERE'],
    [-58, 128, 14, 'red', ''],
    [-96, 150, 22, 'teal', ''],
    [-86, 22, 13, 'amber', ''],
    [-46, -176, 17, 'amber', 'NOR HERE'],
    [-70, -134, 13, 'red', '']
  ])
    g.at(x, 0, z, 0, () => pin(g, h, c, t))
  g.at(-16.6, 0, -49, Math.PI / 2, () => ship(g))
  screw(w, -18.2, 0.3, 17.4)
  sts(g, w, -38, { no: 2, run: true })
  trolley(w, -38, 2)
  sts(g, w, -120, { no: 1, tx: -20, low: 20 })
  // coping, crane rails, bollards, ropes
  for (let z = -186; z < HEAD - 6; z += 12) {
    g.box(QUAY + 0.4, -0.1, z + 6, 0.9, 0.75, 12, 'white', { ...F, pen: { ...OUT, over: 0.1 } })
    for (const [x] of [
      [-10.4, 1],
      [13.6, 1]
    ]) {
      g.line([x, 0.02, z], [x, 0.02, z + 12], { ...MID, over: 0 })
      g.line([x + 0.18, 0.02, z], [x + 0.18, 0.02, z + 12], { ...THIN, over: 0 })
    }
  }
  w.wall({ x: QUAY + 0.35, z: -67, w: 0.9, d: 240, y0: -3, y1: 0.8 })
  w.wall({ x: -29.5, z: HEAD, w: 34, d: 1, y0: -3, y1: 0.8 })
  for (let x = -46; x < -13; x += 11) g.box(x + 5.5, -0.1, HEAD, 11, 0.75, 0.9, 'white', { ...F, pen: OUT })
  for (let z = -140; z < 50; z += 14.5) g.at(QUAY + 1.6, 0, z, 0, () => bollard(g))
  for (const [z, x, y, z1] of [
    [-125.5, -15, 9, -118],
    [-111, -17, 9, -119],
    [-9.5, -17, 9, 4],
    [19.5, -17, 9, 6],
    [34, -16, 9, 22]
  ])
    wire(g, [QUAY + 1.6, 0.8, z], [x, y, z1], 1.1, { w: 1.6 })
  // the pump, and the people who took it apart
  pump(w)
  g.at(20, 0, -14, -Math.PI / 2, () => {
    g.at(0, 0, 0, 0, () => {
      g.text('DETAIL 7, EXPLODED (SORRY)', 0, 6.3, 0, 1.15, { rank: 0, w: 2.2 })
      g.line([-12, 5.7, 0], [12, 5.7, 0], { ...OUT, w: 2.6 })
      g.text('PARTS LEFT OVER: 1', 0, 4.5, 0, 0.62, { ...ORANGE, rank: 1, w: 1.6 })
    })
  })
  for (let i = 0; i < 34; i++) {
    const x = r.range(12.6, 24),
      z = r.range(-54, 42)
    if (Math.abs(z + 38) < 11 || !w.claim(x, z, 1.1, 1.6)) continue
    w.stand(x, z, r() * 6, () => {
      const k = i % 8
      k === 0
        ? drum(g, r.range(0.7, 1.1))
        : k === 1
          ? spool(g, 3.2, 0.42)
          : k < 4
            ? barrel(g, r.pick(['rust', 'teal', 'amber']))
            : k < 6
              ? crate(g, r.range(0.7, 1.2), k === 4 ? 'HOLD' : '')
              : pallet(g, r.int(2, 6))
    })
  }
  w.stand(17, 28, 2.2, () => forklift(g))
  w.stand(15.5, -58, 0.4, () => toilet(g))
  w.stand(17, -58.4, 0.3, () => toilet(g))
  for (let z = -38; z < 60; z += 26) w.stand(11.4, z + 10, -Math.PI / 2, () => lamp(g, 8, 2.4))
  w.crowd({ x: 17, z: -30, r: 5, n: 7, kinds: ['clerk', 'engineer', 'fitter', 'boss'], look: [24, -14] })
  w.crowd({ x: 16, z: 22, r: 5, n: 5, kinds: ['fitter', 'welder', 'clerk'], look: [0, 0] })
  w.crowd({ x: 13, z: -78, r: 3.5, n: 7, kinds: ['clerk', 'surveyor', 'engineer', 'boss', 'fitter'], look: [0, -80], pose: 'cheer' })
  for (let i = 0; i < 5; i++)
    w.person({
      kind: i % 2 ? 'fitter' : 'clerk',
      x: -11.4,
      z: -100 + i * 31,
      path: [
        [-11.4, -104 + i * 31],
        [-11.4, -90 + i * 31]
      ]
    })
  // notes along the quay, facing the driver
  const N = (x, y, z, fn) => g.at(x, y, z, Math.PI, fn)
  N(0, 0, -106, () => dim(g, -8.5, 8.5, 9.2, '17 000 TYP.', { size: 1, foot: 0.2 }))
  N(-14, 0, -58, () => note(g, 1.5, 1.2, -3.6, 5.6, ['BOLLARD', 'TYP. OF 13'], { size: 0.62 }))
  N(14, 0, 30, () => {
    cloud(g, -5, 1, 3.4, 4.6, { r: 0.7, n: 'B' })
    g.text('HOLD', -0.8, 2, 0, 1.7, { ...RED, w: 3, rank: 0 })
  })
  N(-13, 0, 44, () => {
    section(g, -2, 4, 1.3, 'A', 1, { rank: 0 })
    g.line([-2, 0, 0], [-2, 2.7, 0], { ...OUT, w: 3 })
  })
  N(-13, 0, -124, () => section(g, -2, 4, 1.3, 'A', 1, { rank: 0 }))
  g.at(-9.7, 0, -45.4, Math.PI, () => vdim(g, 0, 22.8, 0, '22 800 CLEAR', { size: 1 }))
}
