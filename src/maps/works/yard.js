// The apron with its sphere, the container canyon, and the foot of the ruler.
import { lerp, TAU } from '../../core/math.js'
import {
  beam,
  BIG,
  container,
  conveyor,
  dash,
  F,
  facing,
  hoop,
  MID,
  OUT,
  pipe,
  polar,
  rail,
  scaffold,
  silo,
  sphere,
  tank,
  THIN,
  txt,
  valve,
  flange
} from './parts.js'
import { centre, cloud, dim, north, onFloor, onRoad, ORANGE, RED, scaleBar, tip, titleBlock, vdim, YELLOW } from './marks.js'
import { barrel, barrier, bricks, chevron, cone, crate, cylinderRack, drum, fence, forklift, lamp, pallet, pillar, spool } from './props.js'
import { mv, pop } from './controls.js'
import { arcs, belt, dominoes, flood, limitSwitch } from './machines.js'
import { M } from './road.js'

/** Low concrete wall along points [x,z]: keeps cars where the road is. Never breaks. */
export function bund(w, pts, { h = 0.95, t = 0.45 } = {}) {
  const g = w.s
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(L / 14)),
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n,
        x = lerp(a[0], b[0], u),
        z = lerp(a[1], b[1], u),
        l = L / n
      g.at(x, w.ground(x, z), z, yaw, () => {
        g.box(0, -0.1, 0, t, h + 0.1, l, 'white', { ...F, pen: { ...MID, over: 0.1 } })
        for (const s of [-1, 1])
          for (let q = -l / 2 + 0.6; q < l / 2 - 0.5; q += 2.2)
            g.line([(s * t) / 2 + s * 0.02, 0.15, q], [(s * t) / 2 + s * 0.02, h - 0.15, q + 0.7], { ...THIN, over: 0 })
      })
    }
    w.wall({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: t + 0.1, d: L, yaw, y0: -2, y1: h })
  }
}
/** Joints between the slabs of the road, so speed can be read from the ground. */
export function joints(w) {
  const g = w.s,
    R = w.road,
    p = (s, d) => {
      const q = R.at(s, d, {})
      return [q.x, q.y + 0.03, q.z]
    }
  for (let s = 3; s < R.length; s += 6) {
    if (s > M.ruler && s < M.ruler + 153) continue
    const h = R.at(s, 0, {}).w / 2 - 0.35
    g.line(p(s, h), p(s, -h), { w: 0.9, rank: s % 12 > 6 ? 2 : 1, over: 0 })
  }
  for (const k of [-0.25, 0.25])
    for (let s = 0; s < R.length - 10; s += 12) {
      if (s > M.ruler - 4 && s < M.ruler + 153) continue
      const P = []
      for (let i = 0; i <= 2; i++) {
        const q = s + i * 6
        P.push(p(q, R.at(q, 0, {}).w * k))
      }
      g.path(P, { w: 0.8, rank: 2, over: 0 })
    }
}
const COL = ['rust', 'teal', 'amber', 'white', 'slate', 'red', 'steel'],
  BIGT = ['NTS', 'TBC', 'TBA', 'HOLD', 'TYP', 'THIS SIDE UP', 'OTHER SIDE UP', 'EMPTY?', 'MISC', 'DO NOT STACK']
/** A wall of stacked boxes from a to b, fronts turned toward `face` (yaw). */
function stacks(w, a, b, face, { lo = 2, hi = 4, row2 = 0 } = {}) {
  const g = w.s,
    r = w.r,
    L = Math.hypot(b[0] - a[0], b[1] - a[1])
  const S = []
  for (let t = 0; t < L - 4; ) {
    const l = L - t > 12 && r() < 0.75 ? 12.2 : 6.1
    S.push({ l, c: (t + l / 2) / L, n: r.int(lo, hi) })
    t += l + 0.3
  }
  const fwd = (b[0] - a[0]) * Math.cos(face) - (b[1] - a[1]) * Math.sin(face) > 0 ? 1 : -1
  S.forEach(({ l, c, n }, i) => {
    const long = l > 7,
      x = lerp(a[0], b[0], c),
      z = lerp(a[1], b[1], c)
    let on = 0
    for (let k = 0; k < n; k++) {
      const ends = []
      if ((S[i + 1]?.n ?? 0) <= k) ends.push(fwd)
      if ((S[i - 1]?.n ?? 0) <= k) ends.push(-fwd)
      const big = r() < 0.42 ? r.pick(BIGT) : '',
        sd = r.int(0, 99)
      on = g.at(x + r.range(-0.12, 0.12), k * 2.62, z + r.range(-0.12, 0.12), face + r.range(-0.025, 0.025), () =>
        g.object({ kind: 'metal', hp: 11, on, name: 'container', drag: 0.13, score: 60 }, () =>
          container(g, l, r.pick(COL), {
            ends,
            big: long && big.length < 9 ? big : big.length < 5 ? big : '',
            tag: k < 2 && r() < 0.2 ? r.pick(['NTS 001', 'TBC 230', 'VOID 404', 'BYO 114']) : '',
            seed: sd
          })
        )
      )
    }
    if (row2 && r() < 0.8) {
      const m = n + r.int(0, 1),
        X = x - Math.sin(face) * 2.7,
        Zz = z - Math.cos(face) * 2.7
      for (let k = Math.max(1, m - 2); k < m; k++)
        g.at(X, k * 2.62, Zz, face, () =>
          g.object({ kind: 'metal', hp: 11, solid: false }, () =>
            container(g, l, r.pick(COL), { side: k === m - 1, ends: k === m - 1 ? [1, -1] : [], seed: k * 7 })
          )
        )
    }
  })
}
/** Long factory with north lights, seen across the yard: mostly its silhouette and its windows. */
function sawtooth(g, x0, z, n, bay) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * bay,
      h = 9,
      t = 6
    g.at(x, 0, z, Math.PI, () => {
      g.face(
        [
          [-bay / 2, 0, 0],
          [bay / 2, 0, 0],
          [bay / 2, h, 0],
          [bay / 2, h + t, 0],
          [-bay / 2, h, 0]
        ],
        'brick',
        { shard: 9, tone: 0.15 }
      )
      g.path(
        [
          [-bay / 2, h, 0.05],
          [bay / 2, h + t, 0.05],
          [bay / 2, h, 0.05]
        ],
        { ...OUT, over: 0.3 }
      )
      g.line([-bay / 2, h, 0.05], [bay / 2, h, 0.05], MID)
      g.line([-bay / 2, 0, 0.05], [-bay / 2, h, 0.05], MID)
      for (const u of [-2.4, 2.4]) {
        const q = [
          [u - 1.5, 2, 0.06],
          [u + 1.5, 2, 0.06],
          [u + 1.5, 7, 0.06],
          [u - 1.5, 7, 0.06]
        ]
        g.material('window', () => g.quad(...q, 'glow', F))
        g.path([...q, q[0]], MID)
        g.line([u, 2, 0.07], [u, 7, 0.07], THIN)
        g.line([u - 1.5, 4.5, 0.07], [u + 1.5, 4.5, 0.07], THIN)
      }
    })
  }
}
export function apron(w) {
  const g = w.s,
    r = w.r
  g.at(75, 0, 84, 0, () => sphere(g, 9.4, 12.6, {}))
  w.wall({ x: 75, z: 84, r: 9.2, y0: -1, y1: 8 })
  const flat = (x, z, yaw, fn) => onFloor(g, x, 0.04, z, yaw, fn)
  // what the compasses have just drawn
  arcs(w)
  g.at(27, 0.05, 80, 0, () => {
    g.circle([0, 0, 0], 2.2, { seg: 16, ...MID })
    g.circle([0, 0, 0], 0.7, { seg: 9, ...MID })
  })
  flat(27, 80, 0, () => centre(g, 0, 0, 6, { ...ORANGE, rank: 0 }))
  w.wall({ x: 27, z: 80, r: 0.9, y0: -1, y1: 6 })
  flat(27, 80, -0.62, () => {
    g.line([0, 0, 0], [0, 43.6, 0], { ...ORANGE, w: 1.8, rank: 0 })
    tip(g, 0, 43.8, 0, 1, 2.6, { ...ORANGE, rank: 0, w: 2.2 })
  })
  flat(3, 99, -0.05, () => g.at({ sy: 1.9 }, () => g.text('R 44 000', 0, 0, 0, 2.3, { ...ORANGE, w: 2.8, rank: 0 })))
  // the title block, big as a car park, with the road running over it
  onFloor(g, 34, 0.05, 86, Math.PI / 2, () => g.at({ sy: 1.55 }, () => titleBlock(g, 43, 21)))
  // circles for going round and round
  for (const [q, o] of [
    [12.4, { ...YELLOW, w: 2 }],
    [17, { ...THIN, rank: 1 }]
  ])
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU
      g.path(
        [0, 0.5, 1].map((t) => {
          const p = polar(q, a + t * 0.17)
          return [75 + p[0], 0.05, 84 + p[2]]
        }),
        { rank: 0, over: 0, ...o }
      )
    }
  flat(75, 84, -Math.PI / 2, () => {
    centre(g, 0, 0, 22, { ...ORANGE, rank: 0 })
    g.at({ sy: 1.8 }, () => {
      g.text('GROUND LOOP', 0, 8.1, 0, 1.6, { ...YELLOW, w: 2.6, rank: 0 })
      txt(g, '(INTENTIONAL)', 0, 7, 0, 0.8, { ...YELLOW, w: 1.8, rank: 1 })
    })
  })
  g.at({ x: 75, y: 22.3, z: 84, yaw: -Math.PI / 2, pitch: -Math.PI / 2 }, () =>
    mv(w, 'note', { p: { u: [0, 1], hold: 4.4 }, trigger: { x: 34, z: 106, r: 15, again: 7 }, range: 130 }, () =>
      dim(g, -9.4, 9.4, 2.6, '18 800 ACROSS', { size: 1.2, foot: -0.4 })
    )
  )
  g.at(75, 0, 84, Math.PI / 2, () => {
    g.text('TK-1', 0, 12.4, 9.6, 2.6, { w: 3, rank: 0 })
  })
  pop(w, 75, 95, Math.PI / 2, [-3.8, 18.6], [-0.5, 22.4], ['CONTENTS UNDER', 'PRESSURE. SO ARE WE'], { size: 0.9, at: [40, 107], r: 13 })
  pop(w, 75, 73, -Math.PI / 2, [-3.8, 18.6], [-0.5, 22.4], ['BALL,', 'LARGE'], { size: 1.1, at: [101, 68], r: 13 })
  belt(w)
  flood(w)
  limitSwitch(w, 111.4, 71.6, -Math.PI / 2, 'LS-1')
  // median: a pipe with a valve
  bund(w, [
    [33.6, 81],
    [59, 85.4]
  ])
  const md = (t, y = 1.5) => [lerp(33.6, 59, t), y, lerp(81, 85.4, t)],
    dr = [25.4, 0, 4.4]
  g.at(0, 0, 0, 0, () => {
    g.tube([md(0.02), md(0.98)], 0.62, 'steel', { seg: 9, lines: 2 })
    for (const t of [0.03, 0.27, 0.73, 0.97]) flange(g, md(t), dr, 0.62)
    for (const t of [0.1, 0.35, 0.65, 0.9]) {
      const p = md(t, 0)
      g.line([p[0], 0.8, p[2]], [p[0], 1, p[2]], { ...OUT, w: 4 })
    }
    valve(g, md(0.5), dr, 0.95, { wheel: 0.01, k: 1.6 })
  })
  {
    const p = md(0.5, 5.92)
    g.at(p[0], p[1], p[2], 0, () =>
      mv(w, 'hand', { p: { w: 0.42 }, range: 110 }, () => {
        hoop(g, [0, 0, 0], [0, 1, 0], 2.5, { color: 3, w: 3.4, rank: 0 }, 16)
        hoop(g, [0, 0, 0], [0, 1, 0], 2.15, { color: 3, w: 1.4, rank: 1 }, 12)
        for (const a of [0.2, 1.25, 2.3]) g.line(polar(2.3, a), polar(-2.3, a), { color: 3, w: 2.2, over: 0 })
      })
    )
  }
  {
    const p = md(0.5, 0)
    g.at(p[0], 0, p[2], -0.17, () => {
      for (const x of [-3.6, 3.6]) g.line([x, 0.9, 0], [x, 8.2, 0], { ...OUT, w: 2.2 })
      g.box(0, 8, 0, 9.6, 3.5, 1, 'deep', { shard: 4, pen: OUT, base: true, tone: 0.3 })
      for (const s of [0, Math.PI])
        g.at(0, 0, 0, s, () => {
          txt(g, 'THIS VALVE', 0, 9.95, 0.54, 1.05, { ...ORANGE, w: 2.6, rank: 0 })
          txt(g, 'DOES NOTHING', 0, 8.45, 0.54, 1.05, { ...ORANGE, w: 2.6, rank: 0 })
        })
    })
  }
  // north side: silos, conveyor, chimneys of the cement plant
  for (let i = 0; i < 7; i++)
    g.at(17.6 + i * 10.4, 0, 141 + (i % 2) * 2, 0, () => silo(g, 4.8, 21 + ((i * 5) % 9), { tag: 'S' + (i + 1), face: Math.PI + 0.25 }))
  sawtooth(g, -78, 166, 16, 10)
  conveyor(g, [-24, 1.5, 130], [27, 29, 141])
  g.at(-26, 0, 129, 0, () => {
    g.lathe(
      [
        [1.4, 1.2],
        [4.6, 5.6]
      ],
      'steel',
      { seg: 4, rings: [0, 1], sides: 4, pen: OUT }
    )
    for (const [x, z] of [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3]
    ])
      g.line([x, 0, z], [x, 5, z], { ...OUT, w: 2.2 })
  })
  conveyor(g, [84, 30, 141], [128, 14, 112], { step: 11 })
  for (const [x, z, q, h, t] of [
    [126, 106, 9, 13, 'TK-2'],
    [129, 82, 9.5, 15.5, 'TK-3'],
    [122, 60, 7, 11, 'TK-4']
  ]) {
    g.at(x, 0, z, 0, () => tank(g, q, h, { tag: t, face: facing([x, z], [84, 84]), a0: facing([x, z], [84, 84]) + 0.9, stair: 2 }))
    w.wall({ x, z, r: q + 0.4, y0: -1, y1: 9 })
  }
  g.at(127.6, 12.2, 94, 0, () => {
    g.box(0, 0, 0, 1.5, 0.16, 7, 'steel', { ...F, pen: MID, base: true })
    for (const x of [-0.75, 0.75])
      rail(
        g,
        [
          [x, 0.1, -3.4],
          [x, 0.1, 3.4]
        ],
        { step: 1.7 }
      )
  })
  g.at(129, 0, 82, -Math.PI / 2, () => vdim(g, 0, 15.5, -11.4, '15 500 OR SO', { size: 1.1, foot: -9.6 }))
  // round the outside of the hairpin
  for (let i = 0; i < 11; i++) {
    const a = lerp(-0.1, Math.PI + 0.25, i / 10),
      p = polar(36, a)
    if (i >= 4 && i <= 6) continue
    if (i % 2 === 0) g.at(75 + p[0], 0, 84 + p[2], a + Math.PI, () => chevron(g, -1))
    else g.at(75 + p[0], 0, 84 + p[2], a + Math.PI / 2, () => barrier(g, 3))
  }
  for (let i = 0; i < 7; i++) {
    const a = lerp(0.35, 2.7, i / 6),
      p = polar(39.5, a)
    g.at(75 + p[0], 0, 84 + p[2], a + Math.PI, () => fence(g, 3, { sign: 'KEEP CLEAR' }))
  }
  for (let i = 0; i < 3; i++) {
    const p = polar(41.6, 0.7 + i * 0.75)
    w.crowd({ x: 75 + p[0], z: 84 + p[2], r: 2.4, n: 5, kinds: ['clerk', 'fitter', 'engineer', 'boss', 'surveyor'], look: [75, 84] })
  }
  for (let i = 0; i < 4; i++) {
    const a = -1.4 + i * 0.44,
      p = polar(41, a)
    g.at(27 + p[0], 0, 80 + p[2], a + Math.PI, () => (i % 2 ? chevron(g, -1) : lamp(g, 9, 2.6)))
  }
  for (let i = 0; i < 16; i++) {
    const p = polar(14.6, -Math.PI / 2 + (i / 15) * 1.5)
    g.at(27 + p[0], 0, 80 + p[2], 0, () => cone(g))
  }
  for (let i = 0; i < 26; i++) {
    const x = r.range(-38, 30),
      z = r.range(56, 128)
    if (!w.claim(x, z, 1.4, 1.6) || Math.hypot(x - 27, z - 80) < 5 || Math.hypot(x + 17, z - 80) < 5) continue
    w.stand(x, z, r() * 6, () => {
      const k = i % 7
      k < 2
        ? barrel(g, r.pick(['rust', 'amber']))
        : k === 2
          ? pallet(g, r.int(2, 7))
          : k === 3
            ? drum(g, 1.1)
            : k === 4
              ? spool(g, 3.4, 0.5)
              : k === 5
                ? crate(g, 1.2, 'FRAGILE-ISH')
                : cylinderRack(g)
    })
  }
  w.stand(14, 64, 2.6, () => forklift(g))
  flat(-30, 100, -0.2, () => north(g, 8, { rank: 0 }))
  flat(-12, 116, -0.4, () => scaleBar(g, 0, 0, 6, 4, 1.3, { rank: 0 }))
  w.crowd({ x: 22, z: 72, r: 5, n: 6, kinds: ['surveyor', 'clerk', 'engineer'], look: [27, 80] })
  w.crowd({ x: 48, z: 79.5, r: 3, n: 3, kinds: ['boss', 'fitter', 'clerk'], look: [46, 83] })
  for (const [x, z, a] of [
    [36, 122, 0.4],
    [92, 121, 0.2],
    [58, 121.5, 0]
  ])
    w.stand(x, z, Math.PI + a, () => lamp(g, 9, 2.6))
}
/** Yard gantry over the road: legs behind the stacks. Span along local X. */
function rtg(g, w, x, z, yaw, S, H, tx) {
  g.at(x, 0, z, yaw, () => {
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) beam(g, [s * S, 0.9, k * 3.4], [s * S, H, k * 2.6], 0.85, 'white', { pen: OUT, shard: 9 })
      beam(g, [s * S, 1.2, -4.6], [s * S, 1.2, 4.6], 0.8, 'amber')
      for (const k of [-3.8, 3.8]) hoop(g, [s * S + 0.5, 0.75, k], [1, 0, 0], 0.72, MID, 10)
      beam(g, [s * S, H * 0.6, -3], [s * S, H * 0.6, 3], 0.5, 'white')
    }
    for (const k of [-1, 1])
      beam(g, [-S - 1.6, H + 0.6, k * 2.6], [S + 1.6, H + 0.6, k * 2.6], 0.8, 'white', { h: 1.5, pen: OUT, shard: 12 })
    g.box(tx, H + 1.3, 0, 3.4, 1.2, 5.6, 'amber', { ...F, pen: MID })
    g.box(tx + 3, H - 2.2, 1.6, 1.8, 2, 1.8, 'white', { ...F, pen: MID })
    g.material('window', () =>
      g.quad([tx + 2.2, H - 1.8, 2.55], [tx + 3.8, H - 1.8, 2.55], [tx + 3.8, H - 0.5, 2.55], [tx + 2.2, H - 0.5, 2.55], 'glow', F)
    )
    for (const s of [-1, 1]) for (const k of [-1, 1]) g.line([tx + s, H, k * 2.2], [tx + s * 1.1, 11, k * 2.6], THIN)
    g.at(tx, 8.3, 0, Math.PI / 2, () => container(g, 6.1, 'amber', { big: 'OOPS', seed: 4 }))
    for (const u of [-6, 0, 6]) g.material('lamp', () => g.box(u, H - 0.6, 2.9, 1, 0.45, 0.6, 'glow', { ...F, pen: MID }))
  })
}
export function canyon(w) {
  const g = w.s,
    r = w.r,
    q = Math.PI / 2
  for (const [a, b, f, o] of [
    [[31.6, 49], [31.6, -3], q, { lo: 2, hi: 5 }],
    [[34, -1.4], [79.6, -1.4], 0, { lo: 2, hi: 4, row2: 1 }],
    [[91.6, -17.4], [91.6, -46], q, { lo: 2, hi: 5 }],
    [[94, -48.6], [126, -48.6], 0, { lo: 1, hi: 3 }],
    [[67, 48], [112, 48], 0, { lo: 1, hi: 4, row2: 1 }],
    [[82, 23.4], [114, 23.4], Math.PI, { lo: 2, hi: 5, row2: 1 }],
    [[121.4, 20], [121.4, -9], -q, { lo: 1, hi: 2 }],
    [[128, -23.6], [163, -23.6], Math.PI, { lo: 2, hi: 4, row2: 1 }],
    [[164.6, -26], [164.6, -58], -q, { lo: 1, hi: 4 }],
    [[31.6, 71], [31.6, 53], q, { lo: 1, hi: 3 }],
    [[34, 74], [59, 74], Math.PI, { lo: 1, hi: 2 }]
  ])
    stacks(w, a, b, f, o)
  bund(w, [
    [26.6, -112.6],
    [26.6, 56],
    [31, 78]
  ])
  rtg(g, w, 82, 11, q, 17, 19, 1)
  rtg(g, w, 44, 43.6, 0, 17.4, 18, -3)
  // pockets in the outside corners, full of temptation
  for (const [x, z, k] of [
    [37.5, 67, 9],
    [38, 3, 10],
    [110, 13, 5],
    [97.4, -42.6, 9],
    [158.6, -29.5, 9],
    [81, -8, 5],
    [124, -16, 3]
  ])
    for (let i = 0; i < k; i++) {
      const X = x + r.range(-4, 4),
        Z = z + r.range(-4, 4)
      if (!w.claim(X, Z, 0.75, 0.6)) continue
      w.stand(X, Z, r() * 6, () => {
        const t = (i + k) % 7
        t < 2
          ? barrel(g, r.pick(['rust', 'amber', 'teal']))
          : t < 4
            ? crate(g, r.range(0.7, 1.1), r() < 0.25 ? 'SPARE' : '')
            : t === 4
              ? pallet(g, r.int(2, 6))
              : t === 5
                ? cone(g)
                : drum(g, 0.8)
      })
    }
  for (const [x, z, n, a] of [
    [40, 66.5, 5, 2.2],
    [112, 12, 5, -2.1],
    [96.5, -36, 5, 0.9]
  ])
    w.crowd({ x, z, r: 2.6, n, kinds: ['fitter', 'clerk', 'welder', 'boss'], look: [x + Math.sin(a) * 9, z + Math.cos(a) * 9], gap: 1 })
  w.person({ kind: 'fitter', x: 88, z: 22.4, y: w.ground(88, 22) + 2.62 * 2, yaw: Math.PI, pose: 'wave' })
  for (const [s, d] of [
    [M.c2 + 13, 11.6],
    [M.c3 + 13, -11.6],
    [M.c4 + 13, 11.6],
    [M.c5 + 14, -11.8],
    [M.c1 + 13, 11.8]
  ])
    for (const k of [-5, 0, 5]) w.onRoad(s + k, d, () => g.at(0, 0, 0, d > 0 ? -q : q, () => chevron(g, d > 0 ? 1 : -1)))
  // dimensions hung across the road
  const across = (s, h, t, o) => w.onRoad(s, 0, () => g.at(0, 0, 0, Math.PI, () => dim(g, -9, 9, h, t, { size: 1, foot: 0.4, ...o })))
  across(M.d1 + 8, 7.2, '18 000 (TIGHT)')
  across(M.d2 + 22, 6.6, '17 500 TYP.')
  across(M.d3 + 8, 7, '90° EXACTLY. ISH')
  across(M.d4 + 7, 6.6, '18 000', {})
  for (const [k, n] of [
    ['c1', 'R 16'],
    ['c2', 'R 16'],
    ['c3', 'R 16'],
    ['c4', 'R 16'],
    ['c5', 'R 17']
  ]) {
    const [x, z] = M[k + 'C'],
      p = w.road.at(M[k] + 13, 0, {}),
      a = facing([x, z], [p.x, p.z])
    onFloor(g, x, 0.05, z, a, () => {
      centre(g, 0, 0, 2.6, ORANGE)
      g.line([0, 0, 0], [0, 24.6, 0], { ...ORANGE, w: 1.5, rank: 1 })
      tip(g, 0, 24.8, 0, 1, 1.6, { ...ORANGE, w: 1.8 })
    })
    onRoad(w, M[k] + 9, 0, () => g.at({ sy: 2 }, () => txt(g, n + ' 000', 0, 0, 0, 1.5, { ...ORANGE, w: 2.2, rank: 1 })))
  }
  // a wall that is on its way out
  shortcuts(w)
  dominoes(w)
  g.at(83, 0, 41, 0, () => scaffold(g, 6, 7, { hp: 5, sheet: 0.35, sign: 'WET PAINT' }))
}
/** Container open at both ends, standing across the inside of a corner. Local z runs through it. */
function openBox(w, x, z, yaw, L = 12.2, W = 4.3, H = 3.6) {
  const g = w.s,
    c = W / 2
  for (const s of [-1, 1])
    w.wall({ x: x + Math.cos(yaw) * s * (c + 0.05), z: z - Math.sin(yaw) * s * (c + 0.05), w: 0.36, d: L, yaw, y0: -1, y1: 3.4 })
  g.at(x, 0, z, yaw, () => {
    for (const s of [-1, 1])
      g.at(s * c, 0, 0, 0, () =>
        g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'open container' }, () => {
          const e = L / 2,
            A = [
              [0, 0.02, -e],
              [0, 0.02, e],
              [0, H, e],
              [0, H, -e]
            ],
            B = A.map(([a, b, d]) => [a + s * 0.12, b, d])
          s > 0
            ? (g.quad(B[1], B[0], B[3], B[2], 'rust', { shard: 3 }), g.quad(A[0], A[1], A[2], A[3], 'rust', { shard: 3, tone: 0.25 }))
            : (g.quad(B[0], B[1], B[2], B[3], 'rust', { shard: 3 }), g.quad(A[1], A[0], A[3], A[2], 'rust', { shard: 3, tone: 0.25 }))
          for (const d of [-e, e]) {
            g.line([0, 0, d], [0, H, d], { ...BIG, w: 3.4 })
            g.at(s * 0.2, 0, d, s * (d > 0 ? 0.32 : -0.32) + (d > 0 ? 0 : Math.PI), () => {
              g.quad([0, 0.12, 0], [0, 0.12, -2.1], [0, H - 0.1, -2.1], [0, H - 0.1, 0], 'rust', { ...F, both: true, tone: 0.05 })
              g.path(
                [
                  [0, 0.12, 0],
                  [0, 0.12, -2.1],
                  [0, H - 0.1, -2.1],
                  [0, H - 0.1, 0],
                  [0, 0.12, 0]
                ],
                OUT
              )
              for (const q of [-0.7, -1.4]) g.line([0, 0.2, q], [0, H - 0.2, q], MID)
            })
          }
          g.line([0, H, -e], [0, H, e], BIG)
          g.line([0, 0.05, -e], [0, 0.05, e], OUT)
          for (let d = -e + 0.9; d < e - 0.4; d += 1.05) {
            g.line([-s * 0.03, 0.1, d], [-s * 0.03, H - 0.1, d], { ...THIN, over: 0 })
            g.line([s * 0.15, 0.1, d], [s * 0.15, H - 0.1, d], { ...THIN, rank: 3, over: 0 })
          }
          g.at(s * 0.17, 0, 0, (s * Math.PI) / 2, () => txt(g, 'NORMALLY OPEN', 0, 1.3, 0.05, 1.05, { rank: 1, w: 2.5 }))
        })
      )
    g.object({ kind: 'metal', hp: Infinity, solid: false }, () => {
      g.quad([-c, H, L / 2], [c, H, L / 2], [c, H, -L / 2], [-c, H, -L / 2], 'rust', { shard: 4, both: true })
      for (const d of [-1, 1]) {
        const e = (d * L) / 2
        g.line([-c, H, e], [c, H, e], { ...BIG, w: 3.2 })
        g.at(0, 0, e + d * 0.05, d > 0 ? 0 : Math.PI, () => {
          g.box(0, H, 0, 3.6, 0.75, 0.1, 'white', { ...F, pen: MID, base: true })
          txt(g, d < 0 ? 'NORMALLY OPEN' : 'AND OUT', 0, H + 0.2, 0.08, 0.36, { ...ORANGE, rank: 0, w: 1.9 })
        })
      }
      for (let d = -5; d <= 5; d += 2.5) g.line([-c, 0.05, d], [c, 0.05, d], { ...THIN, over: 0 })
      for (const d of [-4, 0, 4]) g.material('lamp', () => g.box(0, H - 0.22, d, 0.35, 0.16, 1.5, 'glow', { ...F, pen: THIN }))
    })
    g.at(0.3, H + 0.02, 0.4, Math.PI / 2 + 0.12, () =>
      g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'container' }, () => {
        container(g, 12.2, 'teal', { big: 'NORMALLY CLOSED', seed: 3 })
        g.at(0, 0, 0, Math.PI, () => txt(g, 'NORMALLY CLOSED', 0, 0.75, 1.27, 1.05, { rank: 1, w: 2.4 }))
      })
    )
  })
}
/** The two quick ways through the canyon: a wall that others were to take down, then a box with no ends. Both lie on one straight line, for those who leave the first corner fast enough. */
export function shortcuts(w) {
  const g = w.s,
    q = Math.PI / 2
  let id
  w.stand(56.5, 35.6, -q, () => {
    id = bricks(g, 14.4, 4.2, { sign: ['DEMOLISH', '(BY OTHERS)'], hp: 18, drag: 0.035 })
    g.object({ kind: 'paper', solid: false, on: id }, () => {
      g.at(0, 0, 0.4, 0, () => cloud(g, -7.8, -0.2, 7.8, 5.3, { r: 0.95, n: 'D' }))
    })
  })
  openBox(w, 89, -4, Math.PI * 0.75)
  // the clue: somebody has already surveyed the short way
  {
    const P = [
      [42.6, 45.6],
      [56.5, 33.4],
      [84.8, 0.4],
      [93.2, -8.2],
      [103.6, -20]
    ]
    for (let i = 1; i < P.length; i++)
      for (const k of [0])
        dash(g, [P[i - 1][0], 0.06 + k, P[i - 1][1]], [P[i][0], 0.06 + k, P[i][1]], { ...ORANGE, w: 2.6, rank: 0 }, [3, 0.8, 0.8, 0.8])
    onFloor(g, 50.6, 0.06, 36.4, 2.42, () =>
      g.at({ sy: 1.8 }, () => {
        txt(g, 'PROPOSED ROAD', 0, 1, 0, 0.95, { ...ORANGE, w: 2.2, rank: 0 })
        txt(g, '(NOT APPROVED)', 0, 0, 0, 0.6, { ...ORANGE, w: 1.7, rank: 1 })
      })
    )
    onFloor(g, 76.4, 0.06, 9.4, 2.356, () => {
      tip(g, 0, 4, 0, 1, 2.4, { ...ORANGE, w: 2.4, rank: 0 })
    })
  }
  // behind the wall: a yard nobody was meant to see, and the people who were to do the job
  w.nib(66.5, 43.4)
  g.at(71.6, 0, 41.6, -2.05, () => {
    g.object({ kind: 'metal', hp: 4, name: 'tea urn', drag: 0.03 }, () => {
      g.box(0, 0, 0, 2.4, 0.8, 1, 'wood', { ...F, pen: MID, base: true })
      g.lathe(
        [
          [0.34, 0.8],
          [0.36, 1.5],
          [0.2, 1.7],
          [0.02, 1.75]
        ],
        'steel',
        { seg: 9, rings: [1, 2], pen: MID, x: 0.5 }
      )
      for (const x of [-0.8, -0.5, -0.2])
        g.lathe(
          [
            [0.09, 0.8],
            [0.11, 0.98]
          ],
          'white',
          { seg: 6, rings: [1], x, pen: THIN }
        )
    })
    g.at(0, 0, -1.4, 0, () => {
      g.box(0, 2.3, 0, 4.4, 1.5, 0.1, 'white', { ...F, pen: OUT, base: true })
      for (const x of [-2, 2]) g.line([x, 0, 0], [x, 3.8, 0], { ...OUT, w: 2.2 })
      txt(g, 'OTHERS', 0, 3.1, 0.08, 0.5, { rank: 1, w: 2 })
      txt(g, '(ON TEA BREAK)', 0, 2.5, 0.08, 0.36, { ...ORANGE, rank: 1, w: 1.6 })
    })
  })
  for (const [x, z, a, k, s] of [
    [70.2, 43.6, 2.4, 'fitter', 'stand'],
    [73.4, 43.2, -2.6, 'welder', 'stand'],
    [73.8, 40, -1.2, 'boss', 'stand'],
    [69.4, 40.6, 1.1, 'clerk', 'wave']
  ])
    w.person({ kind: k, x, z, yaw: a, pose: s })
  for (let i = 0; i < 6; i++) g.at(66 + i * 2.5, 0, 21.6 + (i % 2) * 0.3, 0, () => cone(g))
  g.at(79, 0, 21.4, Math.PI, () =>
    g.object({ kind: 'metal', hp: 3, name: 'sign', drag: 0.02 }, () => {
      g.line([0, 0, 0], [0, 1.1, 0], { ...OUT, w: 2.4 })
      g.box(0, 1, 0, 2.6, 1.1, 0.08, 'white', { ...F, pen: MID, base: true })
      txt(g, 'NO WAY OUT', 0, 1.6, 0.06, 0.32, { ...RED, rank: 1, w: 1.6 })
      txt(g, '(EXCEPT HERE)', 0, 1.2, 0.06, 0.24, { rank: 1, w: 1.3 })
    })
  )
  w.wall({ x: 61.4, z: 43.6, w: 1.1, d: 9.2, y0: -1, y1: 4 })
}
export function climb(w) {
  const g = w.s
  bund(w, [
    [90, -51.6],
    [128, -51.6],
    [136, -54],
    [139.6, -62],
    [139.6, -113],
    [125, -113]
  ])
  bund(w, [
    [122, -20.6],
    [150, -20.6],
    [168, -24],
    [168.4, -60],
    [165.6, -70],
    [165.6, -109.9],
    [209, -110.4]
  ])
  bund(w, [
    [164.4, -180],
    [175, -184]
  ])
  pop(w, 165, -106, Math.PI, [-1, 22], [4, 30], ['SET SQUARE,', 'LEFT ON SITE'], { size: 1.7, at: [152, -44], r: 15, hold: 5 })
  g.at(162.4, 0, -66, 0, () => {
    g.path(
      [
        [0, 1.4, 0],
        [8, 1.4, 0],
        [8, 2.6, 0],
        [0, 1.4, 0]
      ],
      { ...ORANGE, w: 2, rank: 0 }
    )
    txt(g, '1:8 (VERIFY IN FIELD)', 4, 3.3, 0, 0.85, { ...ORANGE, w: 1.8, rank: 0 })
  })
  onRoad(w, M.ruler - 8, 0, () =>
    g.at({ sy: 2.2 }, () => {
      g.text('UP', 0, 0, 0, 3, { ...YELLOW, w: 3.4, rank: 0 })
      for (const s of [-1, 1])
        g.path(
          [
            [s * 5.4 - 1.3, 0.3, 0],
            [s * 5.4, 2.7, 0],
            [s * 5.4 + 1.3, 0.3, 0]
          ],
          { ...YELLOW, w: 3.4, rank: 0 }
        )
    })
  )
  for (const [x, z, h, q] of [
    [106, -66, 30, 1.7],
    [113, -74, 38, 2.1],
    [121, -66, 24, 1.5],
    [110, -86, 27, 1.8]
  ])
    g.at(x, 0, z, 0, () => {
      g.lathe(
        [
          [q * 1.5, 0],
          [q, 3],
          [q, h * 0.55],
          [q * 0.8, h * 0.6],
          [q * 0.8, h - 1],
          [0.3, h]
        ],
        'white',
        { seg: 10, rings: [1, 2, 3, 4], pen: OUT }
      )
      for (let y = 7; y < h - 2; y += 5.6) {
        g.circle([0, y, 0], q + 1.1, { seg: 10, ...MID, rank: 0 })
        g.circle([0, y + 1, 0], q + 1.1, { seg: 10, ...THIN })
        g.material('lamp', () => g.box(q + 1.1, y + 1, 0, 0.35, 0.35, 0.35, 'glow', { ...F, lines: false }))
      }
      pipe(
        g,
        [
          [q + 0.5, h - 2, 0],
          [q + 1.9, h - 2, 0],
          [q + 1.9, 2, 0],
          [q + 5, 2, 0]
        ],
        0.32,
        'steel',
        { flanges: 1 }
      )
    })
  for (let i = 0; i < 4; i++)
    g.at(133 - i * 0.2, 0, -66 - i * 12, 0, () => {
      for (const x of [-3.2, 3.2]) beam(g, [x, 0, 0], [x, 8, 0], 0.4, 'white', { edges: 2 })
      for (const y of [5.4, 7.6]) beam(g, [-3.4, y, 0], [3.4, y, 0], 0.35, 'white', { edges: 2 })
    })
  for (const [x, y, q, c] of [
    [131, 6, 0.42, 'rust'],
    [132.4, 6, 0.3, 'white'],
    [134, 6.1, 0.55, 'teal'],
    [131.4, 8.2, 0.35, 'white'],
    [134.4, 8.3, 0.5, 'steel']
  ])
    pipe(
      g,
      [
        [x, y, -60],
        [x, y, -106]
      ],
      q,
      c,
      { flanges: 1 }
    )
  for (const d of [-10.2, 10.2]) w.onRoad(M.ruler + 1, d, () => g.at(0, 0, 0, Math.PI, () => pillar(g, 'RAMP', 0.8)))
  w.crowd({ x: 144, z: -45, r: 2, n: 3, kinds: ['clerk', 'surveyor'], look: [152, -60], gap: 0.8 })
}
export { rtg, sawtooth, stacks }
