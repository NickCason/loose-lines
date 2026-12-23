// The power station: cooling tower and its graduated curve, the turbine hall you drive through, the wall of dials, the switch yard.
import { lerp, TAU } from '../../core/math.js'
import {
  beam,
  BIG,
  conveyor,
  dash,
  dial,
  F,
  facing,
  FINE,
  flange,
  lattice,
  mast,
  MID,
  OUT,
  pipe,
  polar,
  pylon,
  rail,
  tank,
  THIN,
  txt,
  wire
} from './parts.js'
import { balloon, dim, note, onFloor, onRoad, tip, vdim, ORANGE, PALE, YELLOW } from './marks.js'
import { barrel, barrier, chevron, cone, crate, cylinderRack, drum, fence, lamp, pallet, pillar, spool, toilet } from './props.js'
import { M } from './road.js'
import { bays, mv, needle, pop, rotor, slipGauge, tacho } from './controls.js'
import { deskLamp, gears, snore } from './machines.js'

const CX = 203,
  CZ = -191

export function sweeper(w) {
  const g = w.s,
    r = w.r,
    R = w.road,
    edge = (s, d, y = 0.04) => {
      const p = R.at(s, d, {})
      return [p.x, p.y + y, p.z]
    }
  // the road as a protractor: a tick every degree, a number every ten, a board every thirty
  const yaw0 = Math.PI
  let last = -1
  for (let s = M.sweep1 - 4; s < M.hall + 6; s += 0.4) {
    const p = R.at(s, 0, {})
    let deg = ((yaw0 - p.yaw) * 180) / Math.PI
    while (deg < -20) deg += 360
    const n = Math.floor(deg / 2) * 2
    if (n <= last || n < 0 || n > 270) continue
    last = n
    const h = p.w / 2,
      k = n % 10 === 0 ? 3 : 1.4
    g.line(edge(s, h + 0.4), edge(s, h + 0.4 + k), { w: n % 10 ? 1.1 : 2.2, rank: n % 10 ? 2 : 0, over: 0 })
    if (n % 10 === 0 && n % 30) onRoad(w, s, h - 1.7, () => g.at({ sy: 1.7 }, () => txt(g, n + '°', 0, 0, 0, 1.0, { w: 2, rank: 1 })), 0.12)
    if (n % 30 === 0 && n)
      w.onRoad(s, h + 5.4, () =>
        g.at(0, 0, 0, Math.PI - 0.45, () =>
          g.object({ kind: 'metal', hp: 5, name: 'angle board', drag: 0.04, solid: { w: 4, d: 0.3, h: 3.6 } }, () => {
            for (const x of [-1.4, 1.4]) g.line([x, 0, 0], [x, 1.2, 0], { ...OUT, w: 2.4 })
            g.box(0, 1.2, 0, 4.6, 2.5, 0.12, 'white', { shard: 1.2, pen: OUT })
            txt(g, n + '°', 0.1, 1.65, 0.1, 1.6, { w: 3.4, rank: 0, color: 1 })
          })
        )
      )
  }
  for (let s = M.sweep1 - 14; s < M.hall - 4; s += 5)
    w.onRoad(s, R.at(s, 0, {}).w / 2 + 3.6, () =>
      g.object({ kind: 'metal', hp: 7, name: 'crash barrier', drag: 0.05, solid: { w: 0.35, d: 5, h: 1 } }, () => {
        for (const y of [0.45, 0.62, 0.8])
          g.line([0, y, -2.55], [0, y, 2.55], { ...(y === 0.62 ? THIN : OUT), w: y === 0.62 ? 1 : 1.9, over: 0.05 })
        g.quad([-0.02, 0.45, -2.5], [-0.02, 0.45, 2.5], [-0.02, 0.8, 2.5], [-0.02, 0.8, -2.5], 'white', { both: true, shard: 2.5 })
        for (const z of [-1.25, 1.25]) g.line([0.1, 0, z], [0.1, 0.8, z], MID)
      })
    )
  // tower: basin, legs near the road, the fire inside
  g.at(CX, 0, CZ, 0, () => {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU,
        b = ((i + 1) / 24) * TAU,
        o = polar(17, a + TAU / 48)
      g.at(o[0], 0, o[2], 0, () =>
        g.object({ kind: 'metal', hp: Infinity, solid: false }, () => {
          const A = polar(25.2, a),
            B = polar(25.2, b),
            q = (p, y) => [p[0] - o[0], y, p[2] - o[2]]
          g.material('lamp', () => g.quad(q(A, 0.6), q(B, 0.6), q(B, 6.6), q(A, 6.6), 'amber', { shard: 3 }))
          for (const y of [1.6, 2.8, 4, 5.2]) g.line(q(A, y), q(B, y), { ...THIN, over: 0 })
        })
      )
    }
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU,
        b = ((i + 1) / 36) * TAU
      g.quad(polar(30, a, -0.2), polar(30, b, -0.2), polar(30, b, 1.3), polar(30, a, 1.3), 'steel', { shard: 6 })
      g.line(polar(30, a, 1.3), polar(30, b, 1.3), { ...OUT, over: 0 })
    }
    winder(g)
  })
  w.wall({ x: CX, z: CZ, r: 30.2, y0: -2, y1: 1.4 })
  for (const [s, d, q, k, T, z] of [
    [M.sweep1 - 6, -13.6, [6.5, 5], [2, 9], ['COOLING TOWER.', 'DO NOT LEAN ON'], 1],
    [M.sweep1 + 62, -13, [6, 3.5], [1.6, 7.6], ['WATER: YES'], 1],
    [M.sweep2 + 58, -13, [6, 4], [1.6, 8], ['EXISTING,', 'TO REMAIN'], 1],
    [M.sweep3 + 22, 12.6, [-1, 5], [-3.4, 9], ['DRIFT ALLOWANCE', '± 35°'], 1]
  ]) {
    const p = R.at(s, d, {}),
      e = R.at(s - 34, 0, {})
    pop(w, p.x, p.z, p.yaw, q, k, T, { size: z, at: [e.x, e.z], hold: 3.6 })
  }
  for (const a of [-1.2, -2.2, 2.4, 1.2]) {
    const p = polar(31, a)
    onFloor(g, CX + p[0], 0.06, CZ + p[2], a, () => {
      g.line([0, -30, 0], [0, 26, 0], { ...ORANGE, w: 1.6, rank: 0 })
      tip(g, 0, 16.6 - 9, 0, 1, 2, { ...ORANGE, w: 2, rank: 0 })
    })
  }
  g.at(CX, 0, CZ, 0, () => {
    dash(g, [0, 0, 0], [0, 92, 0], { ...ORANGE, w: 1.6, rank: 0 }, [7, 1.4, 1.4, 1.4])
  })
  g.at(CX, 0, CZ, 0, () => {
    vdim(g, 0, 74, -34, '74 000', { size: 2.6, foot: [-29, -18] })
  })
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU,
      p = polar(r.range(32, 36.5), a),
      x = CX + p[0],
      z = CZ + p[2]
    if (!w.claim(x, z, 0.8, 1.5)) continue
    w.stand(x, z, r() * 6, () => {
      const k = i % 8
      k < 3
        ? barrel(g, r.pick(['rust', 'teal', 'amber']))
        : k === 3
          ? drum(g, 1)
          : k === 4
            ? spool(g, 3, 0.5)
            : k === 5
              ? pallet(g, r.int(3, 8))
              : k === 6
                ? crate(g, 1)
                : cone(g)
    })
  }
  for (const s of [M.sweep1 + 26, M.sweep2 + 30, M.far + 18, M.sweep3 + 40])
    w.onRoad(s, R.at(s, 0, {}).w / 2 + 9.5, () => g.at(0, 0, 0, -Math.PI / 2, () => flood(g, 19)))
  for (const [s, n] of [
    [M.sweep1 + 50, 6],
    [M.sweep2 + 60, 6],
    [M.sweep3 + 14, 6]
  ]) {
    const p = R.at(s, R.at(s, 0, {}).w / 2 + 7.6, {})
    w.crowd({ x: p.x, z: p.z, r: 3.4, n, gap: 4.4, kinds: ['fitter', 'clerk', 'engineer', 'surveyor', 'welder'], look: [CX, CZ] })
  }
  // pipe bridge along the outside of the curve: speed you can read
  const PR = [],
    at = (s, k) => {
      const p = R.at(s, 0, {}),
        d = p.w / 2 + 15.5 + k
      return [p.x + Math.cos(p.yaw) * d, p.z - Math.sin(p.yaw) * d]
    }
  for (let s = M.sweep1 + 8; s < M.sweep3 + 52; s += 9.2) PR.push(s)
  for (let i = 1; i < PR.length; i++) {
    const p = [2.2, 3.3].map((k) => [at(PR[i - 1], k), at(PR[i], k)])
    for (const [a, b] of p) {
      g.line([a[0], 9.4, a[1]], [b[0], 9.4, b[1]], { ...MID, over: 0 })
      g.line([a[0], 8.4, a[1]], [b[0], 8.4, b[1]], { ...OUT, over: 0 })
      g.line([a[0], 8.4, a[1]], [a[0], 9.4, a[1]], THIN)
      g.line([(a[0] + b[0]) / 2, 8.4, (a[1] + b[1]) / 2], [(a[0] + b[0]) / 2, 9.4, (a[1] + b[1]) / 2], THIN)
    }
  }
  PR.forEach((s, i) => {
    const [x, z] = at(s, 0),
      yaw = R.at(s, 0, {}).yaw
    g.at(x, 0, z, yaw, () =>
      g.object({ kind: 'metal', hp: 11, name: 'pipe rack', drag: 0.12, solid: { w: 6, d: 0.8, h: 7.5 } }, () => {
        for (const q of [-2.8, 2.8]) beam(g, [q, -0.2, 0], [q, 8.4, 0], 0.42, 'white', { edges: 2, pen: OUT })
        for (const y of [5.2, 8]) beam(g, [-3.3, y, 0], [3.3, y, 0], 0.4, 'white', { edges: 2 })
        g.line([-2.8, 0.2, 0], [2.8, 5, 0], THIN)
        g.line([2.8, 0.2, 0], [-2.8, 5, 0], THIN)
        if (i % 4 === 1) txt(g, 'R' + (i + 1), 0, 6.3, 0.3, 0.8, { ...ORANGE, w: 1.7, rank: 1 })
      })
    )
  })
  for (const [k, y, q, c] of [
    [-2.1, 5.75, 0.36, 'rust'],
    [-1, 5.7, 0.3, 'white'],
    [0.6, 5.95, 0.55, 'teal'],
    [-1.7, 8.7, 0.5, 'steel'],
    [0.2, 8.5, 0.3, 'amber'],
    [1.6, 8.65, 0.45, 'white']
  ])
    for (let i = 1; i < PR.length; i++) {
      const a = at(PR[i - 1], k),
        b = at(PR[i], k),
        P = [a[0], y, a[1]],
        Q = [b[0], y, b[1]]
      g.tube([P, Q], q, c, { seg: 6, lines: 1, cap: false, pen: { ...MID, over: 0 } })
      if ((i + Math.round(k * 3)) % 3 === 0) flange(g, P, [b[0] - a[0], 0, b[1] - a[1]], q, c)
    }
  // cooling water crosses over the road twice
  for (const [s, tag, c] of [
    [M.sweep1 + 60, 'HEADROOM: SOME', 'teal'],
    [M.sweep2 + 66, 'COLD SIDE (WARM)', 'rust']
  ]) {
    const p = R.at(s, 0, {}),
      h = p.w / 2,
      d0 = h + 15,
      d1 = -h - 5.5
    w.onRoad(s, 0, () => {
      const y = 8.8 - p.y
      for (const [z, q, col] of [
        [-1, 0.62, c],
        [0.7, 0.42, 'white']
      ]) {
        pipe(
          g,
          [
            [d0, y - 0.6, z],
            [d0 - 2, y + 0.9, z],
            [d1 + 1, y + 0.9, z],
            [d1, y - 1, z],
            [d1, 0.4, z]
          ].map((v, i) => (i === 0 ? [d0 + 0.2, y - 0.5, z] : v)),
          q,
          col,
          { flanges: 2 }
        )
        for (const x of [h - 2, 0, -h + 2]) flange(g, [x, y + 0.9, z], [1, 0, 0], q, 'white')
      }
      for (const x of [h + 2.6, -h - 3.4]) {
        for (const z of [-1.6, 1.4]) g.line([x, -0.6, z * 1.4], [x, y + 0.2, z], { ...OUT, w: 2.6 })
        g.line([x, y + 0.2, -2.2], [x, y + 0.2, 2], { ...OUT, w: 3 })
        g.line([x, 0.4, -2], [x, y * 0.6, 1.7], THIN)
        g.line([x, 0.4, 1.9], [x, y * 0.6, -1.8], THIN)
      }
      g.at(0, 0, -1.9, Math.PI, () => {
        g.box(0, y - 1.5, 0, 8.4, 1.15, 0.2, 'deep', { ...F, tone: 0.3, pen: OUT, base: true })
        txt(g, tag, 0, y - 1.2, 0.14, 0.62, { rank: 0, w: 2.1 })
      })
    })
  }
  slipGauge(w, M.sweep1 + 88, R.at(M.sweep1 + 88, 0, {}).w / 2 + 9)
  // beyond: tank farm and the line of pylons
  for (const [x, z, q, h] of [
    [284, -236, 12, 12],
    [286, -206, 9, 16],
    [262, -278, 10, 10],
    [226, -290, 12, 14],
    [176, -290, 9, 18]
  ]) {
    g.at(x, 0, z, 0, () => tank(g, q, h, { stair: 1.7, a0: facing([x, z], [CX, CZ]) - 0.5, courses: 3 }))
    w.wall({ x, z, r: q, y0: -1, y1: 8 })
  }
}
function winder(g) {
  for (let i = 0; i < 24; i++) {
    const a = 3.6 + i * 0.03,
      y = 1.3 + i * 0.3
    g.line(polar(28.6 - i * 0.05, a, y), polar(29.8 - i * 0.05, a, y), THIN)
  }
}
/** Floodlight mast: lattice, a head of six lamps over the road (+Z side), the light drawn as dashed lines. */
function flood(g, h) {
  g.object({ kind: 'metal', hp: 10, name: 'floodlight', drag: 0.1, solid: { w: 1.6, d: 1.6, h: 5 } }, () => {
    mast(g, h, 0.8, 0.35, 8, { pen: MID })
    g.box(0, h, 0.5, 4.2, 0.3, 1, 'steel', { ...F, pen: MID })
    for (const x of [-1.5, 0, 1.5])
      for (const y of [0.4, 1.5])
        g.material('lamp', () =>
          g.quad([x - 0.6, h + y, 1.0], [x + 0.6, h + y, 1.0], [x + 0.6, h + y + 0.85, 0.75], [x - 0.6, h + y + 0.85, 0.75], 'glow', {
            ...F,
            both: true
          })
        )
    g.path(
      [
        [-2.2, h + 0.3, 0.9],
        [2.2, h + 0.3, 0.9],
        [2.2, h + 2.5, 0.8],
        [-2.2, h + 2.5, 0.8],
        [-2.2, h + 0.3, 0.9]
      ],
      OUT
    )
  })
  for (const x of [-6, 0, 6]) dash(g, [x * 0.2, h + 0.8, 1], [x, 0.3, 15], { ...YELLOW, w: 0.9, rank: 1 }, [3, 1.8])
}

// ---- the turbine hall. Local +Z along the driving direction, +X to the left.
const HX = 92,
  HZ = -126,
  HL = 30,
  WO = 22,
  CO = 11.7,
  EAVE = 14.5,
  RIDGE = 21
function truss(g, z) {
  const n = 10,
    X = (i) => lerp(-WO, WO, i / n),
    top = (x) => lerp(RIDGE, EAVE + 1.6, Math.abs(x) / WO)
  g.line([-WO, EAVE, z], [WO, EAVE, z], { ...BIG, over: 0.4 })
  for (const s of [-1, 1]) g.line([s * WO, top(WO), z], [0, RIDGE, z], { ...BIG, over: 0.4 })
  for (let i = 0; i < n; i++) {
    const a = X(i),
      b = X(i + 1),
      m = (a + b) / 2
    g.line([a, EAVE, z], [m, top(m), z], { ...MID, w: 1.6 })
    g.line([m, top(m), z], [b, EAVE, z], { ...MID, w: 1.6 })
  }
}
const M2 = { ...MID, rank: 2 }
function turbine(w, no) {
  const g = w.s
  g.box(0, 0, 0, 6.6, 1.3, 23, 'steel', { shard: 6, pen: OUT, base: true })
  for (let z = -10; z < 11; z += 4) for (const s of [-1, 1]) g.line([s * 3.33, 0.1, z], [s * 3.33, 1.2, z + 1.1], THIN)
  const y = 3.9
  g.at({ y, pitch: Math.PI / 2 }, () => {
    const o = { seg: 14, pen: M2 }
    g.lathe(
      [
        [0.02, -11.4],
        [1.2, -11.4],
        [1.2, -9.8],
        [0.5, -9.8],
        [0.5, -9.2]
      ],
      'teal',
      { ...o, rings: [1, 2] }
    )
    g.lathe(
      [
        [2.3, -9.2],
        [2.5, -8.9],
        [2.5, -2.4],
        [2.3, -2.1],
        [0.5, -2.1]
      ],
      'amber',
      { ...o, rings: [0, 1, 2, 3], pen: OUT }
    )
    g.lathe(
      [
        [0.02, -9.2],
        [2.3, -9.2]
      ],
      'amber',
      { ...o, lines: false }
    )
    for (let k = 0; k < 7; k++) g.circle([0, -8.2 + k * 0.85, 0], 2.54, { seg: 14, ...THIN })
    for (const [P, c] of [
      [
        [
          [1.2, -0.6],
          [3.3, 0.6],
          [3.5, 3],
          [3.3, 5.4],
          [1.2, 6.4]
        ],
        'white'
      ],
      [
        [
          [0.9, 7.2],
          [1.7, 7.6],
          [2, 9.2],
          [1.6, 10.8],
          [0.9, 11]
        ],
        'rust'
      ]
    ]) {
      g.lathe(P, c, { ...o, a0: -0.2, a1: Math.PI * 0.86 + 0.2, rings: [0, 1, 2, 3, 4], pen: OUT })
      g.lathe(P, c, { ...o, a0: Math.PI * 1.14, a1: TAU + 0.2 - 0.4, rings: [0, 1, 2, 3, 4], pen: M2 })
    }
  })
  rotor(w, y)
  for (const z of [-9.5, -1.4, 6.7, 11.2]) g.box(0, 1.3, z, 1.5, 2.3, 0.7, 'white', { ...F, pen: M2 })
  pipe(
    g,
    [
      [2.4, 1.3, 9],
      [2.4, 7.4, 9],
      [2.4, 7.4, 3],
      [2.4, 12.6, 3]
    ],
    0.42,
    'rust',
    { flanges: 1 }
  )
  pipe(
    g,
    [
      [-2.2, 1.3, 3],
      [-2.2, 6.6, 3],
      [-2.2, 6.6, -3],
      [-2.2, 1.3, -3]
    ],
    0.36,
    'steel',
    { flanges: 1 }
  )
  g.text('SET ' + no, 0, 0.3, 11.56, 0.7, { w: 1.6 })
}
export function hall(w) {
  const g = w.s,
    r = w.r,
    Q = -Math.PI / 2,
    cols = []
  g.at(HX, 0, HZ, Q, () => {
    for (let i = 0; i <= 6; i++) {
      const z = -HL + i * 10,
        ids = []
      for (const s of [-1, 1])
        ids.push(
          g.at(s * CO, 0, z, 0, () =>
            g.object({ kind: 'metal', hp: 12, name: 'column', drag: 0.18, solid: { w: 0.9, d: 1, h: EAVE } }, () => {
              beam(g, [0, 0, 0], [0, EAVE, 0], 0.62, 'white', { h: 0.95, up: [0, 0, 1], pen: OUT, shard: 5 })
              g.box(0, 0, 0, 1.3, 0.35, 1.5, 'steel', { ...F, pen: THIN })
              g.box(-s * 0.6, 10.7, 0, 0.9, 0.5, 0.6, 'white', { ...F, pen: THIN })
              for (let k = 1; k < 9; k++) g.line([-0.31, k * 1.5, 0.48], [0.31, k * 1.5 + 0.7, 0.48], { ...FINE, rank: 2 })
              g.at(-s * 0.36, 0, -0.52, Math.PI, () => {
                balloon(g, s * -0.3, 4.6, 0.62, 'ABCDEFG'[i] + (s > 0 ? 1 : 2), { ...ORANGE, w: 1.7 })
              })
            })
          )
        )
      cols.push(ids)
      if (i > 0 && i < 6)
        g.at(0, 0, z, 0, () =>
          g.object({ kind: 'metal', hp: Infinity, solid: false, on: ids[i % 2], name: 'roof truss' }, () => truss(g, 0))
        )
      else truss(g, z)
      if (i < 6)
        for (const s of [-1, 1])
          g.at(s * 9, 0, z + 5, 0, () =>
            g.object({ kind: 'stone', hp: 12, name: 'turbine hall', solid: { x: s * (WO - 9), w: 0.5, d: 10, h: EAVE } }, () => {
              const x = s * (WO - 9),
                P = (Z, y) => [x, y, Z]
              s > 0
                ? g.quad(P(-5, 0), P(5, 0), P(5, EAVE), P(-5, EAVE), 'brick', { shard: 5, tone: 0.1 })
                : g.quad(P(5, 0), P(-5, 0), P(-5, EAVE), P(5, EAVE), 'brick', { shard: 5, tone: 0.1 })
              for (const c of [-2.4, 2.4]) {
                const q = x - s * 0.06,
                  A = [q, 3, c - 1.6],
                  B = [q, 3, c + 1.6],
                  C = [q, 12.4, c + 1.6],
                  D = [q, 12.4, c - 1.6]
                g.material('window', () => (s > 0 ? g.quad(A, B, C, D, 'glow', { shard: 4 }) : g.quad(B, A, D, C, 'glow', { shard: 4 })))
                g.path([A, B, C, D, A], MID)
                for (let k = 1; k < 6; k++) g.line([q, 3 + k * 1.57, c - 1.6], [q, 3 + k * 1.57, c + 1.6], { ...THIN, over: 0 })
                for (const u of [-0.53, 0.53]) g.line([q, 3, c + u], [q, 12.4, c + u], { ...THIN, over: 0 })
              }
            })
          )
    }
    // purlins, some sheets left on, lamps
    for (const s of [-1, 1]) {
      for (let k = 0; k <= 5; k++) {
        const x = (s * WO * k) / 5,
          y = lerp(RIDGE, EAVE + 1.6, k / 5)
        for (let i = 0; i < 6; i++) g.line([x, y + 0.1, -HL + i * 10], [x, y + 0.1, -HL + i * 10 + 10], { ...THIN, rank: 1 })
      }
      for (let i = 0; i < 6; i++) {
        const a = -HL + i * 10,
          y = (x) => lerp(RIDGE, EAVE + 1.6, x / WO) + 0.2
        for (const [p, q] of i % 2 ? [[13, 22]] : [[8.8, 22]]) {
          const A = [s * p, y(p), a],
            B = [s * q, y(q), a],
            C = [s * q, y(q), a + 10],
            D = [s * p, y(p), a + 10]
          s > 0
            ? g.quad(A, D, C, B, 'steel', { shard: 6, both: true, tone: 0.15 })
            : g.quad(D, A, B, C, 'steel', { shard: 6, both: true, tone: 0.15 })
          g.path([B, A, D, C], MID)
        }
        g.line([s * 10.9, 11.3, a], [s * 10.9, 11.3, a + 10], { ...OUT, over: 0 })
        g.line([s * 10.9, 10.9, a], [s * 10.9, 10.9, a + 10], { ...MID, over: 0 })
      }
      for (let i = 0; i < 6; i++)
        g.at(s * 6.6, 0, -HL + 5 + i * 10, 0, () =>
          g.object({ kind: 'metal', hp: Infinity, solid: false }, () => {
            g.line([0, 9.7, 0], [0, EAVE, 0], MID)
            g.lathe(
              [
                [1.15, 8.6],
                [0.4, 9.5],
                [0.15, 9.7]
              ],
              'teal',
              { seg: 9, rings: [0, 1], pen: MID }
            )
          })
        )
    }
    for (const s of [-1, 1])
      for (const [z, n] of [
        [-15.5, 1],
        [11.5, 2]
      ]) {
        g.at(s * 16.4, 0, z, s > 0 ? 0 : Math.PI, () => turbine(w, n + (s > 0 ? 0 : 2)))
        w.wall({ x: HX - z, z: HZ + s * 16.4, w: 23.4, d: 6.8, y0: 0, y1: 6 })
      }
    bays(w)
    g.at(0, 12.35, -15.6, Math.PI, () => tacho(w))
    // travelling crane and its hook
    g.at(0, 11.7, 3, 0, () => {
      for (const z of [-1.3, 1.3]) beam(g, [-10.9, 0.6, z], [10.9, 0.6, z], 0.6, 'amber', { h: 1.3, pen: OUT, shard: 5 })
      g.box(3, 1.3, 0, 2.4, 1, 3, 'teal', { ...F, pen: MID })
      for (const x of [2.7, 3.3]) g.line([x, 1.2, 0], [x, -3, 0], MID)
      g.path(
        [
          [3, -3, 0],
          [3, -3.5, 0],
          [3.5, -3.9, 0],
          [3.2, -4.5, 0],
          [2.6, -4.4, 0],
          [2.5, -4, 0]
        ],
        { ...OUT, w: 3.2, over: 0 }
      )
      g.at(0, 0, -1.65, Math.PI, () => {
        for (let k = 0; k < 11; k++) g.line([-10.4 + k * 0.8, 0.05, 0], [-9.8 + k * 0.8, 1.15, 0], { color: 2, w: 3, rank: 1, over: 0 })
        g.text('100 T, PROBABLY', 3, 0.25, 0, 0.8, { ...ORANGE, w: 1.9, rank: 0 })
      })
    })
    for (const s of [-1, 1]) {
      for (let z = -28; z < 29; z += 4) {
        g.line([s * 8.9, 0.05, z], [s * 10.4, 0.05, z + 1.6], { color: 2, w: 2.6, rank: 1, over: 0 })
      }
      g.line([s * 8.9, 0.05, -30], [s * 8.9, 0.05, 30], { color: 2, w: 1.7, rank: 0 })
    }
    for (let i = 0; i <= 6; i++) dash(g, [-CO, 0.05, -HL + i * 10], [CO, 0.05, -HL + i * 10], { ...PALE, w: 1.1, rank: 1 })
    // gables
    for (const e of [-1, 1])
      g.at(0, 0, e * HL, e < 0 ? Math.PI : 0, () => {
        const O = 10.7,
          OH = 10.6,
          y = (x) => lerp(RIDGE, EAVE + 1.6, Math.abs(x) / WO) + 0.4
        for (const s of [-1, 1])
          g.at(s * (O + 1), 0, 0, 0, () =>
            g.object(
              { kind: 'stone', hp: 12, name: 'gable', drag: 0.2, solid: { x: s * ((WO - O) / 2 - 1), w: WO - O, d: 0.8, h: 12 } },
              () => {
                const X = (x) => x - s * (O + 1),
                  L = s > 0 ? [O, WO] : [-WO, -O],
                  P = [
                    [X(L[0]), 0, 0.3],
                    [X(L[1]), 0, 0.3],
                    [X(L[1]), y(L[1]), 0.3],
                    [X(L[0]), y(L[0]), 0.3]
                  ]
                g.quad(...P, 'brick', { shard: 4 })
                g.quad(...[1, 0, 3, 2].map((i) => [P[i][0], P[i][1], -0.3]), 'brick', { shard: 4, tone: 0.2 })
                const e0 = X(s * O)
                g.quad(
                  ...(s > 0
                    ? [
                        [e0, 0, -0.3],
                        [e0, 0, 0.3],
                        [e0, OH, 0.3],
                        [e0, OH, -0.3]
                      ]
                    : [
                        [e0, 0, 0.3],
                        [e0, 0, -0.3],
                        [e0, OH, -0.3],
                        [e0, OH, 0.3]
                      ]),
                  'white',
                  { shard: 3 }
                )
                g.line([X(s * WO), 0, 0.3], [X(s * WO), y(WO), 0.3], BIG)
                g.line([e0, 0, 0.32], [e0, OH, 0.32], BIG)
                for (let k = 0; k < 24; k++) {
                  const x = X(s * r.range(O + 0.6, WO - 1.2)),
                    q = r.range(0.4, 13)
                  g.line([x, q, 0.33], [x + 1.1, q, 0.33], { ...THIN, over: 0 })
                  if (k % 2) g.line([x + 0.5, q, 0.33], [x + 0.5, q + 0.4, 0.33], FINE)
                }
                const c = X(s * 16.4),
                  z = 0.36
                g.material('window', () =>
                  g.quad([c - 2, 3.4, z], [c + 2, 3.4, z], [c + 2, 10.4, z], [c - 2, 10.4, z], 'glow', { shard: 3 })
                )
                g.path(
                  [
                    [c - 2, 3.4, z],
                    [c + 2, 3.4, z],
                    [c + 2, 10.4, z],
                    [c - 2, 10.4, z],
                    [c - 2, 3.4, z]
                  ],
                  OUT
                )
                for (const u of [-1, 0, 1]) g.line([c + u, 3.4, z], [c + u, 10.4, z], THIN)
                for (let k = 1; k < 5; k++) g.line([c - 2, 3.4 + k * 1.4, z], [c + 2, 3.4 + k * 1.4, z], THIN)
              }
            )
          )
        g.object({ kind: 'stone', hp: Infinity, solid: false }, () => {
          const P = [
            [-O, OH],
            [O, OH],
            [O, y(O)],
            [0, y(0)],
            [-O, y(O)]
          ]
          g.face(
            P.map(([a, b]) => [a, b, 0.3]),
            'brick',
            { shard: 5 }
          )
          g.face(
            [...P].reverse().map(([a, b]) => [a, b, -0.3]),
            'brick',
            { shard: 5, tone: 0.2 }
          )
          g.line([-O, OH, 0.32], [O, OH, 0.32], BIG)
          g.line([-WO - 0.6, y(WO) - 0.15, 0.35], [0, y(0), 0.35], { ...BIG, over: 0.8 })
          g.line([WO + 0.6, y(WO) - 0.15, 0.35], [0, y(0), 0.35], { ...BIG, over: 0.8 })
          const F0 = [],
            q = 0.4
          for (let k = 0; k <= 10; k++) {
            const a = Math.PI * (k / 10)
            F0.push([Math.cos(a) * 4.4, 14 + Math.sin(a) * 4.4, q])
          }
          g.material('window', () => g.face(F0, 'glow', { shard: 3 }))
          g.path([...F0, F0[0]], OUT)
          for (let k = 1; k < 5; k++)
            g.line([0, 14, q + 0.02], [Math.cos((k * Math.PI) / 5) * 4.4, 14 + Math.sin((k * Math.PI) / 5) * 4.4, q + 0.02], MID)
          g.circle([0, 14, q + 0.02], 2.2, { axis: 'z', a0: -Math.PI / 2, a1: Math.PI / 2, closed: false, seg: 9, ...MID })
          if (e < 0) g.text('TURBINE HALL', 0, 11.5, q, 1.5, { w: 3, rank: 0, track: 1.3 })
        })
        if (e > 0)
          g.at(0, 0, -0.9, Math.PI, () => {
            g.box(0, 10.9, 0, 11, 1.7, 0.2, 'teal', { ...F, pen: MID })
            g.text('WAY OUT, PROBABLY', 0, 11.35, 0.16, 0.85, { ...YELLOW, w: 2.2, rank: 0 })
          })
        g.at(0, 0, 0.8, 0, () => {
          if (e < 0) dim(g, -O, O, 8.7, '21 400', { size: 1 })
          if (e < 0) {
            note(g, 5, 19, 12, 25, ['ROOF OMITTED', 'FOR CLARITY'], { size: 1.2 })
            vdim(g, 0, OH, -9.6, '10 600 DUCK', { size: 0.8 })
          }
        })
      })
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1,
        z = -26 + i * 4.6
      if (i % 3 === 0) g.at(s * 12.6, 0, z, (-s * Math.PI) / 2, () => pillar(g, 'SET', 0.2 + 0.06 * i))
      else g.at(s * r.range(10.6, 12.4), 0, z, r() * 6, () => (i % 3 === 1 ? barrel(g, 'amber') : crate(g, 0.8, 'SPARES')))
    }
  })
  for (const [x, z] of [
    [108, -115.4],
    [84, -114.8],
    [98, -137],
    [72, -137.4]
  ])
    w.crowd({ x, z, r: 1.6, n: 3, kinds: ['fitter', 'clerk', 'engineer', 'welder'], look: [x, HZ], gap: 1.4 })
}
// ---- the wall of dials, straight ahead as you leave the hall
export function control(w) {
  const g = w.s,
    T = ['TEA', 'NOISE', 'SIDEWAYS', 'MORALE', 'GAIN', 'NOT ENOUGH', 'MONDAY', 'OTHER'],
    KIND = ['drain', 'you', 'pin', 'mood', 'hunt', 'low', 'back', 'round'],
    W = 12,
    H = 13,
    D = 11.4
  g.at(24.4, 0, -125.4, Math.PI / 2, () => {
    const low = []
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const x = -9 + i * 6,
          y = j * 6.5,
          k = j * 4 + i
        const id = g.at(x, y, 0, 0, () =>
          g.object(
            { kind: 'metal', hp: 11, on: j ? low[i] : 0, name: 'control room', score: 120, drag: 0.2, solid: { w: 6, d: 1, h: 6.5 } },
            () => {
              g.quad([-3, 0, 0], [3, 0, 0], [3, 6.5, 0], [-3, 6.5, 0], 'teal', { shard: 2 })
              g.quad([3, 0, -0.4], [-3, 0, -0.4], [-3, 6.5, -0.4], [3, 6.5, -0.4], 'teal', { shard: 3, tone: 0.2 })
              if (i === 0) g.line([-3, 0, 0.02], [-3, 6.5, 0.02], BIG)
              g.line([3, 0, 0.02], [3, 6.5, 0.02], i === 3 ? BIG : THIN)
              g.line([-3, 6.5, 0.02], [3, 6.5, 0.02], j ? BIG : MID)
              const q = j ? 2.5 : 2.05,
                cy = j ? 3.2 : 3.6
              g.at(0, cy, 0.12, 0, () => dial(g, q, 0.5, { label: T[k], ticks: 26, seg: 20, needle: false }))
              for (const s of [-1, 1])
                for (const c of [0, 1])
                  g.at(s * 2.45, cy + (c ? 2.2 : -2.3) * (j ? 1 : 0.9), 0.1, 0, () =>
                    dial(g, 0.42, (k * 0.37 + c * 0.4 + (s > 0 ? 0.2 : 0)) % 1, { ticks: 6, seg: 9 })
                  )
              if (!j)
                for (let b = 0; b < 9; b++)
                  g.material('lamp', () =>
                    g.box(-2.4 + b * 0.6, 0.75, 0.05, 0.32, 0.32, 0.12, b % 3 ? 'glow' : 'red', { ...F, pen: { ...THIN, over: 0 } })
                  )
            }
          )
        )
        if (!j) low[i] = id
        g.at(x, y + (j ? 3.2 : 3.6), 0.27, 0, () =>
          mv(
            w,
            'needle',
            {
              on: id,
              name: 'needle',
              trigger: { x: 74, z: -126, y: 0, r: 11, speed: 4, again: 12 },
              p: { k: KIND[k], v: 0.5, axis: 'pitch', s: -1 }
            },
            () => needle(g, j ? 2.5 : 2.05, 0.5)
          )
        )
      }
    for (const s of [-1, 1])
      g.object({ kind: 'stone', hp: 12, solid: { x: s * W, z: -D / 2, w: 0.5, d: D, h: H }, name: 'control room' }, () => {
        const A = [s * W, 0, 0],
          B = [s * W, 0, -D],
          C = [s * W, H, -D],
          E = [s * W, H, 0]
        s > 0 ? g.quad(A, B, C, E, 'brick', { shard: 5 }) : g.quad(B, A, E, C, 'brick', { shard: 5 })
        g.path([B, C, E], BIG)
        for (let k = 0; k < 3; k++) {
          const z = -2.4 - k * 3.2,
            x = s * (W + 0.05),
            q = [
              [x, 7.6, z],
              [x, 7.6, z - 2],
              [x, 11, z - 2],
              [x, 11, z]
            ]
          g.material('window', () => g.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), 'glow', F))
          g.path([...q, q[0]], MID)
        }
      })
    g.at(0, 0, -D, Math.PI, () => {
      for (let i = 0; i < 4; i++)
        g.at(-9 + i * 6, 0, 1.6, 0, () =>
          g.object({ kind: 'stone', hp: Infinity, name: 'control room', solid: { z: -1.6, w: 6, d: 0.6, h: H } }, () => {
            const z = -1.6
            g.quad([-3, 0, z], [3, 0, z], [3, H, z], [-3, H, z], 'brick', { shard: 4 })
            g.line([-3, H, z], [3, H, z], BIG)
            if (i === 0) g.line([-3, 0, z], [-3, H, z], BIG)
            if (i === 3) g.line([3, 0, z], [3, H, z], BIG)
            for (const y of [1.2, 5.2, 9.2]) {
              if (i === 2 && y < 2) {
                g.path(
                  [
                    [-1, 0, z + 0.06],
                    [-1, 2.5, z + 0.06],
                    [1, 2.5, z + 0.06],
                    [1, 0, z + 0.06]
                  ],
                  OUT
                )
                g.text('WRONG DOOR', 0, 2.8, z + 0.08, 0.36, { ...ORANGE, w: 1.6 })
                continue
              }
              g.material('window', () =>
                g.quad([-2, y, z + 0.05], [2, y, z + 0.05], [2, y + 2.3, z + 0.05], [-2, y + 2.3, z + 0.05], 'glow', { shard: 3 })
              )
              g.path(
                [
                  [-2, y, z + 0.08],
                  [2, y, z + 0.08],
                  [2, y + 2.3, z + 0.08],
                  [-2, y + 2.3, z + 0.08],
                  [-2, y, z + 0.08]
                ],
                MID
              )
              for (const u of [-1, 0, 1]) g.line([u, y, z + 0.08], [u, y + 2.3, z + 0.08], THIN)
            }
            for (let k = 0; k < 9; k++) {
              const x = g.r.range(-2.8, 1.6),
                y = g.r.range(0.3, H - 0.6)
              g.line([x, y, z + 0.04], [x + 1.1, y, z + 0.04], { ...FINE, rank: 2, over: 0 })
            }
          })
        )
    })
    // behind the dials: the night shift, who can see everything except you
    for (let i = 0; i < 3; i++)
      g.at(-7 + i * 6.6, 0, -4.4, Math.PI, () =>
        g.object({ kind: 'wood', hp: 3, name: 'console', drag: 0.05, score: 60 }, () => {
          g.box(0, 0, 0, 4.2, 0.85, 1.1, 'wood', { shard: 1.4, pen: MID, base: true })
          g.extrude(
            [
              [-0.55, 0.85],
              [0.1, 0.85],
              [-0.1, 1.7],
              [-0.45, 1.7]
            ].map(([a, b]) => [a, b]),
            -2,
            2,
            'teal',
            { shard: 1.4, pen: MID }
          )
          for (const x of [-1.2, 0, 1.2])
            g.material('lamp', () => g.box(x, 0.86, 0.3, 0.5, 0.06, 0.3, x ? 'glow' : 'red', { ...F, lines: false }))
          g.lathe(
            [
              [0.1, 0.85],
              [0.12, 1.05]
            ],
            'white',
            { x: 1.7, z: 0.3, seg: 6, rings: [1], pen: THIN }
          )
        })
      )
    g.at(0, 0, -D + 0.45, 0, () => {
      g.box(0, 5.6, 0, 9, 1.5, 0.12, 'white', { ...F, pen: OUT, base: true })
      txt(g, 'NOT A SHORT CUT', 0, 6.15, 0.1, 0.72, { ...ORANGE, rank: 0, w: 2.4 })
    })
    g.object({ kind: 'stone', hp: Infinity, solid: false, on: low[1] }, () => {
      g.quad([-W, H, 0], [W, H, 0], [W, H, -D], [-W, H, -D], 'steel', { shard: 6 })
      rail(
        g,
        [
          [-W, H, -0.3],
          [W, H, -0.3]
        ],
        { step: 3 }
      )
      for (const s of [0, Math.PI])
        g.at(0, 0, s ? -D : 0, s, () => {
          g.box(0, H + 0.9, -0.9, 20, 2.9, 0.5, 'deep', { shard: 5, pen: OUT, base: true, tone: 0.3 })
          g.text('CONTROL ROOM', 0, H + 1.4, -0.58, 1.8, { w: 3.6, rank: 0, track: 1.3 })
          for (let x = -9; x < 10; x += 4.5) g.line([x, H, -0.9], [x, H + 0.9, -0.9], MID)
        })
      g.line([-8, H, -6], [-8, H + 9, -6], MID)
      g.circle([-8, H + 5, -6], 1.4, { axis: 'z', seg: 10, ...MID })
    })
  })
  w.crowd({ x: 29, z: -114, r: 2, n: 3, kinds: ['clerk', 'boss'], look: [44, -126], gap: 0.6 })
  for (const [z, k] of [
    [-119, 'clerk'],
    [-125, 'boss'],
    [-131.4, 'engineer']
  ])
    w.person({ kind: k, x: 18.4, z, yaw: Math.PI / 2, pose: 'work' })
  w.nib(15.6, -122.2)
}
export function yards(w) {
  const g = w.s,
    r = w.r // switch yard by the quay
  for (let i = 0; i < 3; i++)
    g.at(19, 0, -100 + i * 9.4, -Math.PI / 2, () =>
      g.object({ kind: 'metal', hp: 13, name: 'transformer', drag: 0.25, score: 150, solid: { w: 5, d: 4, h: 4 } }, () => {
        g.box(0, 0.5, 0, 4.6, 3.6, 2.8, 'steel', { shard: 2.4, pen: OUT, base: true })
        for (const z of [1.5, -1.5]) for (let k = 0; k < 9; k++) g.line([-2 + k * 0.5, 0.8, z], [-2 + k * 0.5, 3.7, z], { ...MID, rank: 2 })
        g.tube(
          [
            [-2, 5.4, -0.9],
            [1.6, 5.4, -0.9]
          ],
          0.5,
          'steel',
          { seg: 8 }
        )
        for (const x of [-1.4, 0, 1.4]) {
          g.line([x, 4.1, 0.5], [x, 6.4, 0.5], MID)
          for (let k = 0; k < 5; k++) g.circle([x, 4.4 + k * 0.38, 0.5], 0.36 - k * 0.03, { seg: 7, ...MID, rank: 2, over: 0 })
        }
        g.at(0, 2.5, 1.62, 0, () => {
          g.path(
            [
              [-0.6, -0.5, 0],
              [0.6, -0.5, 0],
              [0, 0.6, 0],
              [-0.6, -0.5, 0]
            ],
            { ...YELLOW, w: 2 }
          )
          g.path(
            [
              [0.08, 0.35, 0],
              [-0.12, -0.05, 0],
              [0.1, 0, 0],
              [-0.05, -0.38, 0]
            ],
            { ...YELLOW, w: 1.8 }
          )
        })
      })
    )
  for (const z of [-104.6, -76]) {
    for (const x of [13.8, 24.4]) g.at(x, 0, z, 0, () => mast(g, 10, 0.6, 0.35, 5))
    lattice(g, [13.8, 9.6, z], [24.4, 9.6, z], [0, 0.9, 0], 7)
  }
  for (const x of [16, 19, 22]) wire(g, [x, 9.6, -104.6], [x, 9.6, -76], 1.4, { w: 1.3 })
  g.at(11.6, 0, -90, -Math.PI / 2, () => fence(g, 9, { sign: 'HUMS' }))
  for (let i = 0; i < 6; i++) g.at(12.4, 0, -106 + i * 6, -1.5, () => cone(g))
  // pylons march off to somewhere that needs power
  const P = [
    [30, -112, -0.5],
    [120, -196, -0.55],
    [150, -300, -0.2],
    [300, -290, 1.2]
  ].map(([x, z, a], i) => {
    const h = i === 0 ? 34 : 40
    let t
    g.at(x, 0, z, a, () => {
      const q = pylon(g, h)
      t = q.map((p) => g.xf(p))
    })
    return t
  })
  for (let i = 0; i < 6; i++) {
    wire(g, P[0][i], P[1][i], 6, { rank: 0 }, 12)
    wire(g, P[1][i], P[2][i], 6, { rank: 0 }, 10)
  }
  // boiler house south of the hall, coal coming up to it
  g.at(92, 0, -166, 0, () => {
    g.box(0, 0, 0, 36, 24, 20, 'brick', { shard: 9, pen: BIG, base: true })
    g.box(-6, 24, 0, 14, 5, 12, 'steel', { shard: 8, pen: OUT })
    for (const [yaw, W, D] of [
      [0, 36, 10],
      [Math.PI, 36, 10],
      [Math.PI / 2, 20, 18],
      [-Math.PI / 2, 20, 18]
    ])
      g.at(0, 0, 0, yaw, () => {
        const n = Math.floor(W / 5)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 3; j++) {
            const x = (i - n / 2 + 0.5) * 5,
              y = 3 + j * 6.8,
              z = D + 0.06
            g.material('window', () => g.quad([x - 1.4, y, z], [x + 1.4, y, z], [x + 1.4, y + 4.6, z], [x - 1.4, y + 4.6, z], 'glow', F))
            g.path(
              [
                [x - 1.4, y, z],
                [x + 1.4, y, z],
                [x + 1.4, y + 4.6, z],
                [x - 1.4, y + 4.6, z],
                [x - 1.4, y, z]
              ],
              MID
            )
            for (let k = 1; k < 4; k++) g.line([x - 1.4, y + k * 1.15, z], [x + 1.4, y + k * 1.15, z], THIN)
            g.line([x, y, z], [x, y + 4.6, z], THIN)
          }
      })
  })
  conveyor(g, [128, 1, -214], [104, 24, -170], { step: 11 })
  // the last hairpin: an island with a gear on it, the sleeping inspector, and what is outside
  gears(w)
  deskLamp(w)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++)
      g.at(17 + i * 6.4 - 40 * (i === 9), j * 2.7, -216 - i * 0.8, 0.12, () =>
        g.object({ kind: 'metal', hp: 8, name: 'site office', drag: 0.12, score: 80 }, () => {
          g.box(0, 0, 0, 6, 2.6, 2.6, ['amber', 'teal', 'white'][(i + j) % 3], { shard: 2.4, pen: OUT, base: true })
          for (const x of [-1.8, 0.4]) {
            g.material('window', () =>
              g.quad([x - 0.7, 1, 1.33], [x + 0.7, 1, 1.33], [x + 0.7, 2.1, 1.33], [x - 0.7, 2.1, 1.33], 'glow', F)
            )
            g.path(
              [
                [x - 0.7, 1, 1.35],
                [x + 0.7, 1, 1.35],
                [x + 0.7, 2.1, 1.35],
                [x - 0.7, 2.1, 1.35],
                [x - 0.7, 1, 1.35]
              ],
              MID
            )
          }
          g.path(
            [
              [1.8, 0, 1.35],
              [1.8, 2.1, 1.35],
              [2.6, 2.1, 1.35],
              [2.6, 0, 1.35]
            ],
            MID
          )
          if (!j) txt(g, 'SITE OFFICE', -0.4, 2.22, 1.36, 0.24, { rank: 2 })
        })
      )
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6 - j; i++)
      g.at(50 + (i + j / 2) * 2.1, 1.05 + j * 1.8, -186, 0, () =>
        g.object({ kind: 'metal', hp: 8, name: 'big pipe', drag: 0.1, solid: { w: 2, d: 7, h: 2, y: -1 } }, () => {
          g.at({ pitch: Math.PI / 2 }, () => {
            g.lathe(
              [
                [1.02, -3.5],
                [1.02, 3.5]
              ],
              i % 2 ? 'steel' : 'white',
              { seg: 10, rings: [0, 1], pen: MID }
            )
            g.lathe(
              [
                [0.86, 3.5],
                [0.86, -3.5]
              ],
              'slate',
              { seg: 10, lines: false, tone: 0.5 }
            )
          })
        })
      )
  for (const [x, z, a] of [
    [-8, -164, 1.9],
    [44, -190, -0.3],
    [62, -160, -1.9]
  ])
    w.stand(x, z, a, () => flood(g, 17))
  g.at(33, 0, -206, 0, () =>
    g.at(0, 0, 0, -0.35, () => {
      for (const x of [0, 10]) g.at(x, 0, 0, 0, () => fence(g, 4, { sign: 'KEEP OUT' }))
    })
  )
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + 0.25 + (i / 8) * 2.6,
      p = polar(31, a)
    g.at(18 + p[0], 0, -151 + p[2], a + Math.PI, () => (i % 2 ? barrier(g, 3) : chevron(g, -1)))
  }
  w.crowd({ x: -2, z: -181, r: 4, n: 7, kinds: ['clerk', 'fitter', 'engineer', 'boss'], look: [18, -151], pose: 'wave' })
  w.crowd({ x: 40, z: -180, r: 4, n: 6, kinds: ['fitter', 'surveyor', 'welder'], look: [18, -151] })
  g.at(47.5, 0, -168, -1.9, () => {
    g.object({ kind: 'wood', hp: 4, name: "inspector's chair", drag: 0.03 }, () => {
      g.box(0, 0.4, 0, 0.55, 0.06, 0.5, 'wood', { ...F, pen: MID })
      for (const x of [-0.24, 0.24]) {
        g.line([x, 0, 0.2], [x, 0.4, 0.2], MID)
        g.line([x, 0, -0.22], [x, 1.1, -0.28], MID)
      }
      g.line([-0.24, 1.1, -0.28], [0.24, 1.1, -0.28], MID)
    })
  })
  snore(w, 47.5, 1.95, -168, -1.9)
  pop(w, 47.5, -168, Math.PI, [0.3, 1.9], [2.4, 4.6], ['INSPECTOR', '(INSPECTING)'], {
    size: 0.72,
    lead: 0,
    at: [38, -140],
    r: 12,
    hold: 4
  })
  w.person({ kind: 'inspector', x: 47.5, z: -168, yaw: -1.9, pose: 'sit' })
  for (const s of [M.hall + 4, M.c6 + 12]) w.onRoad(s, -11.6, () => g.at(0, 0, 0, Math.PI / 2, () => lamp(g, 8, 2.4)))
  for (let i = 0; i < 26; i++) {
    const x = r.range(28, 62),
      z = r.range(-186, -142)
    if (!w.claim(x, z, 1, 1.2)) continue
    w.stand(x, z, r() * 6, () => {
      const k = i % 6
      k < 2
        ? barrel(g, r.pick(['rust', 'teal']))
        : k === 2
          ? crate(g, 1)
          : k === 3
            ? pallet(g, 5)
            : k === 4
              ? cylinderRack(g)
              : spool(g, 3, 0.45)
    })
  }
  w.stand(29, -139, 1.4, () => toilet(g))
}
