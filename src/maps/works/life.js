// Small life and small print: birds, bats, steam, notices, and five gold nibs.
import { lerp, TAU } from '../../core/math.js'
import { BIG, F, MID, OUT, THIN, txt } from './parts.js'
import { bubble, ORANGE, RED, tip, YELLOW } from './marks.js'
import { beacon, mv, pop } from './controls.js'
import { basket, crumple } from './desk.js'
import { puffs } from './machines.js'
import { LIP, M } from './road.js'

/** Notice board on two legs: lines of [text, size, pen]. Faces local +z. */
export function board(g, W, H, lines, { y = 1.1, name = 'notice', col = 'white', hp = 3 } = {}) {
  g.object({ kind: 'metal', hp, name, drag: 0.03, solid: { w: W, d: 0.4, h: y + H } }, () => {
    for (const x of [-W * 0.36, W * 0.36]) g.line([x, 0, -0.1], [x, y, -0.1], { ...OUT, w: 2.6 })
    g.box(0, y, -0.12, W, H, 0.24, col, { shard: 2, pen: OUT, base: true, tone: 0.1 })
    let h = y + H
    for (const [t, s, o] of lines) {
      h -= s * 1.5
      if (t) txt(g, t, 0, h, 0.04, s, { rank: 1, w: 1 + s * 1.6, ...o })
    }
  })
}
/** Does it move? Should it? The whole of maintenance on one board. */
function flowchart(g) {
  const box = (x, y, w, h, t, o = {}) => {
      g.path(
        [
          [x - w / 2, y - h / 2, 0.04],
          [x + w / 2, y - h / 2, 0.04],
          [x + w / 2, y + h / 2, 0.04],
          [x - w / 2, y + h / 2, 0.04],
          [x - w / 2, y - h / 2, 0.04]
        ],
        { ...MID, rank: 1, over: 0.05, ...o }
      )
      txt(g, t, x, y - 0.17, 0.05, 0.36, { rank: 1, w: 1.6 })
    },
    dia = (x, y, w, h, t) => {
      g.path(
        [
          [x, y - h, 0.04],
          [x + w, y, 0.04],
          [x, y + h, 0.04],
          [x - w, y, 0.04],
          [x, y - h, 0.04]
        ],
        { ...MID, rank: 1 }
      )
      t.forEach((q, i) => txt(g, q, x, y + 0.08 - i * 0.44, 0.05, 0.34, { rank: 1, w: 1.5 }))
    },
    go = (a, b, t, tx, ty) => {
      g.line([...a, 0.05], [...b, 0.05], { ...ORANGE, w: 1.6, over: 0 })
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      g.at(0, 0, 0.05, 0, () => tip(g, b[0], b[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, 0.34, ORANGE))
      if (t) txt(g, t, tx, ty, 0.05, 0.3, { ...ORANGE, w: 1.4, rank: 1 })
    }
  g.object({ kind: 'metal', hp: 5, name: 'procedure', drag: 0.06, score: 90, solid: { w: 9.6, d: 0.5, h: 7.4 } }, () => {
    for (const x of [-3.6, 3.6]) g.line([x, 0, -0.2], [x, 1, -0.2], { ...BIG, w: 4 })
    g.box(0, 0.9, -0.2, 9.8, 6.6, 0.4, 'teal', { shard: 2.4, pen: BIG, base: true, tone: 0.28 })
    dia(0, 6.1, 2, 0.95, ['DOES IT', 'MOVE?'])
    dia(-2.7, 3.8, 1.9, 0.95, ['SHOULD', 'IT?'])
    dia(2.7, 3.8, 1.9, 0.95, ['SHOULD', 'IT?'])
    go([-1.5, 5.75], [-2.6, 4.8], 'YES', -2.7, 5.4)
    go([1.5, 5.75], [2.6, 4.8], 'NO', 2.6, 5.4)
    go([-3.5, 3.25], [-3.5, 2.2], 'YES', -4.2, 2.6)
    go([-1.9, 3.25], [-1.6, 2.2], 'NO', -1.1, 2.7)
    go([1.9, 3.25], [1.6, 2.2], 'YES', 0.9, 2.7)
    go([3.5, 3.25], [3.5, 2.2], 'NO', 4.1, 2.6)
    box(-3.5, 1.75, 1.9, 0.8, 'FINE')
    box(-1.3, 1.75, 1.9, 0.8, 'TAPE')
    box(1.2, 1.75, 1.9, 0.8, 'OIL')
    box(3.5, 1.75, 1.9, 0.8, 'FINE')
  })
}
/** Harbour tug, in elevation as much as anything. Bow toward -z. */
function tug(w, x, z) {
  const g = w.s,
    y0 = -2.6,
    half = (u) => 3.3 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 2) / 8.6) ** 2)) * (u < -7 ? 0.86 : 1),
    sheer = (u) => 1.1 + 0.018 * (u + 2) ** 2
  g.at(x, y0, z, Math.PI, () =>
    g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'tug' }, () => {
      const n = 12,
        U = (i) => lerp(-9, 10.5, i / n)
      for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) {
          const a = U(i),
            b = U(i + 1),
            A = [s * half(a) * 0.86, 0, a],
            B = [s * half(b) * 0.86, 0, b],
            C = [s * half(b), sheer(b) + 1.6, b],
            D = [s * half(a), sheer(a) + 1.6, a]
          s > 0 ? g.quad(B, A, D, C, 'teal', { shard: 9 }) : g.quad(A, B, C, D, 'teal', { shard: 9 })
        }
        for (const [k, o] of [
          [1.6, BIG],
          [1.15, MID],
          [0.3, THIN]
        ])
          g.path(
            Array.from({ length: n + 1 }, (_, i) => [s * half(U(i)) * 1.01, sheer(U(i)) + k, U(i)]),
            { ...o, over: 0 }
          )
        for (let i = 1; i < n; i += 1) g.circle([s * half(U(i)) * 1.04, 1.5, U(i)], 0.5, { axis: 'x', seg: 8, ...MID, over: 0 })
      }
      g.box(0, 2.4, 1.4, 4.2, 2.4, 6, 'white', { shard: 3, pen: OUT, base: true })
      g.box(0, 4.8, 2.4, 3.6, 2.3, 3.4, 'amber', { shard: 3, pen: OUT })
      for (const s of [-1, 1])
        for (const [u, y, q] of [
          [-0.6, 3.1, 1],
          [1.4, 3.1, 1],
          [3.2, 3.1, 1],
          [1.7, 5.5, 1.1],
          [3.2, 5.5, 1.1]
        ]) {
          const X = s * (y > 5 ? 1.83 : 2.13),
            a = [X, y, u - q / 2],
            b = [X, y, u + q / 2],
            c = [X, y + 1.1, u + q / 2],
            d = [X, y + 1.1, u - q / 2]
          g.material('window', () => (s > 0 ? g.quad(b, a, d, c, 'glow', F) : g.quad(a, b, c, d, 'glow', F)))
          g.path([a, b, c, d, a], MID)
        }
      g.lathe(
        [
          [0.9, 4.8],
          [0.8, 8.2],
          [0.95, 8.3],
          [0.95, 8.7],
          [0.6, 8.7]
        ],
        'red',
        { z: -1, seg: 10, rings: [1, 2, 3], pen: OUT }
      )
      g.line([0, 7.1, 2.6], [0, 11.4, 2.6], OUT)
      g.line([-1.2, 9.6, 2.6], [1.2, 9.6, 2.6], MID)
      for (const s of [-1, 1])
        g.at(s * half(4) * 1.0 + s * 0.08, 2.05, -3.6, (s * Math.PI) / 2, () => txt(g, 'MV ROUGHLY', 0, 0, 0.02, 0.62, { rank: 1, w: 1.9 }))
    })
  )
  puffs(w, x, y0 + 9.4, z + 1, { n: 3, r0: 0.35, r1: 1.1, d: [0.2, 1.3, 0.3], T: 0.7, range: 140 })
}
export function life(w) {
  const g = w.s,
    r = w.r,
    R = w.road,
    on = (s, d) => R.at(s, d, {})
  // gulls asleep on the crane rails, restless ones on the bollards, pigeons on the hall, bats where the lamps are
  for (const z of [-120, -38])
    w.flock({
      kind: 'gull',
      x: 0,
      z,
      n: 11,
      scare: 3.5,
      roost: Array.from({ length: 11 }, (_, i) => [-13 + i * 2.9 + r.range(-0.5, 0.5), 30.55, z - 3])
    })
  w.flock({ kind: 'gull', x: -11.4, z: -40, n: 6, scare: 12, roost: [-96.5, -82, -53, -9.5, 5, 34].map((z) => [-11.4, 1.02, z]) })
  w.flock({
    kind: 'pigeon',
    x: 122,
    z: -126,
    n: 9,
    scare: 6,
    roost: Array.from({ length: 9 }, (_, i) => {
      const u = -20 + i * 5
      return [122.4, lerp(21.6, 16.7, Math.abs(u) / 22), -126 + u]
    })
  })
  w.flock({
    kind: 'crow',
    x: 66,
    z: 48,
    n: 5,
    scare: 16,
    roost: [
      [70, 5.3, 48.4],
      [74, 5.3, 47.8],
      [96, 2.7, 48.1],
      [101, 5.3, 48.2],
      [108, 2.7, 48]
    ]
  })
  w.flock({ kind: 'bat', x: 148, z: -120, y: 1, n: 7, flying: true, wide: 15 })
  w.flock({ kind: 'bat', x: 60, z: 20, y: 5, n: 6, flying: true, wide: 17 })
  w.flock({ kind: 'bat', x: 18, z: -160, y: 6, n: 6, flying: true, wide: 16 })
  w.flock({ kind: 'bat', x: 236, z: -206, y: 4, n: 5, flying: true, wide: 20 })
  w.flock({ kind: 'gull', x: -40, z: 70, y: 9, n: 6, flying: true, wide: 26 })
  // steam: two plumes, a leak everybody knows about, a trap, a relief valve, and the kettle
  g.far(() => {
    for (const [x, y, z, a, b, d, T, yaw] of [
      [203, 80, -191, 8, 17, [6, 11, 3], 4.6, 0.9],
      [82, 60, -72, 6, 13, [5, 9, 2], 3.9, 0.3]
    ])
      for (const q of [0, Math.PI / 2]) puffs(w, x, y, z, { n: 4, r0: a, r1: b, d, T, yaw: yaw + q, range: 420, o: { w: 1.8 } })
  })
  {
    const p = on(M.sweep2 + 30, on(M.sweep2 + 30, 0).w / 2 + 14.2)
    puffs(w, p.x, 6.2, p.z, { n: 4, r0: 0.35, r1: 1.7, d: [-0.75, 1.15, 0.45], T: 0.55, yaw: p.yaw })
    pop(w, p.x + 1, p.z + 1, p.yaw, [0, 6], [1.6, 9.4], ['LEAK', '(KNOWN SINCE REV B)'], { size: 0.85, lead: 34, r: 14 })
  }
  puffs(w, 107, 20.4, -110.4, { n: 4, r0: 0.5, r1: 2, d: [0.4, 1.9, 0.2], T: 0.62, yaw: Math.PI / 2 })
  g.tube(
    [
      [107, 17, -110.4],
      [107, 20, -110.4]
    ],
    0.24,
    'white',
    { seg: 6 }
  )
  puffs(w, 48.8, 1.5, -147.6, { n: 4, r0: 0.25, r1: 1.15, d: [0.3, 1, 0], T: 0.5 })
  g.object({ kind: 'metal', hp: 6, name: 'steam trap', drag: 0.03 }, () => {
    g.tube(
      [
        [52.5, 0.7, -147.6],
        [49.4, 0.7, -147.6],
        [48.8, 1.4, -147.6]
      ],
      0.2,
      'white',
      { seg: 6 }
    )
    g.lathe(
      [
        [0.34, 0.3],
        [0.42, 0.6],
        [0.42, 1],
        [0.02, 1.15]
      ],
      'amber',
      { x: 50.4, z: -147.6, seg: 8, rings: [1, 2], pen: MID }
    )
  })
  pop(w, 49.4, -146.6, Math.PI, [0, 1.5], [1.4, 4.2], ['STEAM TRAP.', 'IT WORKED'], {
    size: 0.68,
    lead: 22,
    at: [40, -128],
    r: 11,
    hold: 3.6
  })
  puffs(w, 72.1, 1.9, 41.9, { n: 3, r0: 0.1, r1: 0.3, d: [0.05, 0.42, 0], T: 0.6, range: 60, yaw: 2.4 })
  puffs(w, -19.2, 34, 13.4, { n: 4, r0: 0.8, r1: 2, d: [0.4, 2.2, 0.6], T: 0.8, yaw: Math.PI / 2, range: 170 })
  // notices, each facing the traffic it is for
  const at = (s, d, fn, turn = 0) => {
    const p = on(s, d)
    g.at(p.x, w.ground(p.x, p.z), p.z, p.yaw + Math.PI + turn, () => fn(g))
  }
  at(
    28,
    12.6,
    (g) =>
      board(
        g,
        5.6,
        3.6,
        [
          ['DAYS SINCE LAST', 0.42],
          ['DRAWING CHANGE', 0.42],
          ['0', 1.35, RED]
        ],
        { name: 'safety board' }
      ),
    -0.25
  )
  at(
    108,
    12.4,
    (g) =>
      board(g, 5.2, 2.5, [
        ['HARD HATS BEYOND', 0.42],
        ['THIS POINT', 0.42],
        ['SOFT ONES BEFORE IT', 0.3]
      ]),
    -0.2
  )
  at(
    214,
    13.6,
    (g) =>
      board(g, 5, 2.7, [
        ['ALL ANGLES 90°', 0.46],
        ['UNLESS THEY ARE NOT', 0.36, ORANGE]
      ]),
    -0.25
  )
  g.at(56, 0, 122.6, -Math.PI / 2 - 0.35, () => flowchart(g))
  at(
    M.in + 6,
    14.4,
    (g) =>
      board(
        g,
        6,
        3.1,
        [
          ['REV A   NOBODY', 0.46],
          ['REV B   SOMEBODY', 0.46],
          ['REV C   YOU', 0.46, RED]
        ],
        { name: 'revision table' }
      ),
    -0.25
  )
  at(
    M.d4 + 8,
    -13.2,
    (g) =>
      board(g, 5.4, 2.6, [
        ['WIRE NUMBERS:', 0.44],
        ['SEE ELECTRICIAN', 0.44],
        ['ELECTRICIAN: SEE WIRE NUMBERS', 0.24]
      ]),
    0.25
  )
  // a site acceptance test, seated
  {
    const s = M.far + 16,
      p = on(s, -12.4)
    g.at(p.x, w.ground(p.x, p.z), p.z, p.yaw + Math.PI / 2, () => {
      g.object({ kind: 'wood', hp: 4, name: 'bench', drag: 0.05, solid: { w: 9, d: 0.7, h: 1 } }, () => {
        g.box(0, 0.42, 0, 9, 0.12, 0.62, 'wood', { shard: 2, pen: MID, base: true })
        for (const x of [-4, -1.4, 1.4, 4]) for (const z of [-0.22, 0.22]) g.line([x, 0, z], [x, 0.42, z], MID)
      })
      g.at(0, 0, -2.2, 0, () =>
        board(
          g,
          8.4,
          2.6,
          [
            ['SITE ACCEPTANCE TEST', 0.52],
            ['(SAT)', 0.6, ORANGE]
          ],
          { y: 2.1 }
        )
      )
      for (let i = 0; i < 5; i++) {
        const q = g.xf([-3.4 + i * 1.7, 0, 0.05])
        w.person({
          kind: ['clerk', 'engineer', 'boss', 'surveyor', 'clerk'][i],
          x: q[0],
          z: q[2],
          y: q[1],
          yaw: p.yaw + Math.PI / 2,
          pose: 'sit'
        })
      }
    })
  }
  // two welders, and the photo eye on the finishing line
  for (const [x, y, z, yaw, at] of [
    [-11.9, 1.05, 12.5, Math.PI / 2, 0],
    [117.6, 0.9, 66.4, -Math.PI / 2, 3.1]
  ]) {
    w.person({ kind: 'welder', x: x + Math.sin(yaw) * 0.75, z: z + Math.cos(yaw) * 0.75, yaw: yaw + Math.PI, pose: 'work' })
    g.at(x, y, z, yaw, () =>
      mv(w, 'arc2', { free: true, kind: 'glass', p: { at, axis: Math.abs(Math.sin(yaw)) > 0.7 ? 'pitch' : 'roll' }, range: 120 }, () => {
        for (let k = 0; k < 11; k++) {
          const a = (k / 11) * TAU,
            q = 0.7 + (k % 3) * 0.55
          g.line([Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0], [Math.sin(a) * q, Math.cos(a) * q, 0.05], {
            ...(k % 2 ? YELLOW : {}),
            w: k % 3 ? 2 : 3.4,
            rank: 0,
            over: 0
          })
        }
      })
    )
  }
  {
    const p = on(77, 0)
    for (const s of [-1, 1])
      g.at(s * 9.6, 0, p.z, 0, () =>
        g.object({ kind: 'metal', hp: 3, name: 'photo eye', drag: 0.02 }, () => {
          g.line([0, 0, 0], [0, 0.8, 0], { ...OUT, w: 3 })
          g.box(0, 0.6, 0, 0.5, 0.7, 0.5, 'amber', { ...F, pen: MID, base: true })
          g.circle([-s * 0.27, 0.95, 0], 0.14, { axis: 'x', seg: 6, ...MID, color: 3, over: 0 })
        })
      )
    g.at(0, 0, p.z, 0, () =>
      mv(w, 'eye', { free: true, kind: 'glass', trigger: { x: 0, z: p.z, r: 9, again: 0.6 }, range: 90 }, () => {
        for (let x = -9.1; x < 9; x += 1.5) g.line([x, 0.95, 0], [x + 0.95, 0.95, 0], { ...RED, w: 1.8, rank: 0, over: 0 })
      })
    )
    g.at(11.6, 0, p.z + 1.2, Math.PI + 0.25, () => {
      g.line([0, 0, -0.1], [0, 3, -0.1], { ...OUT, w: 2.2 })
      g.quad([-1.05, 2.95, -0.08], [1.05, 2.95, -0.08], [1.05, 5.05, -0.08], [-1.05, 5.05, -0.08], 'deep', { shard: 99, tone: 0.4 })
      bubble(g, 0, 4, 0.95, 'PE', 1, { bar: false })
    })
  }
  // outside the last hairpin: where the other revisions went
  basket(w, 2.4, -201)
  for (const [x, z, q] of [
    [-3.4, -180.4, 1.1],
    [0.6, -181.6, 0.8],
    [3.2, -182.8, 1.5],
    [6.6, -181.4, 0.9],
    [8, -184.6, 1.7],
    [1.6, -186, 1.9],
    [11.2, -183.4, 1.2],
    [4.6, -189.6, 1.6],
    [-11, -176, 1],
    [-10.4, -192.5, 1.5],
    [13.6, -186.4, 0.9],
    [7.4, -178.8, 0.7]
  ])
    g.at(x, w.ground(x, z), z, r() * 6, () => crumple(g, q))
  g.at(6.4, 0, -191.4, 0.1, () =>
    board(
      g,
      6.4,
      2.5,
      [
        ['REVISIONS', 0.62],
        ['A TO Y', 0.62],
        ['(Z IS THE ONE YOU ARE ON)', 0.3, ORANGE]
      ],
      { y: 1.6 }
    )
  )
  tug(w, -22.5, -150)
  // you are here: the only thing on the sheet that is certain
  g.at({ x: -41, y: 0.05, z: 58.5, yaw: Math.PI, pitch: -Math.PI / 2 }, () => {
    for (const a of [0.785, -0.785])
      g.line([-1.6 * Math.sin(a), -1.6 * Math.cos(a), 0], [1.6 * Math.sin(a), 1.6 * Math.cos(a), 0], { ...RED, w: 5, rank: 0, wob: 0.8 })
    txt(g, 'YOU ARE HERE', 0, 2.4, 0, 1, { ...RED, rank: 0, w: 2.4 })
  })
  w.nib(-41, 58.5)
  {
    const p = on(LIP + 6.5, 0)
    w.nib(p.x, p.z, p.y + 3.5)
  }
  w.nib(94, -105.7) // the fourth is behind the wall that others were to take down, the fifth behind the dials
  beacon(w, 12.4, 25.5, -43.8, 1.5)
  beacon(w, 123.2, 11.6, -115.2, 1.2)
}
