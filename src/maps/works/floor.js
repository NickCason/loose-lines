// Everything drawn on the road itself: swept paths, buried services, manholes, arrows, second thoughts.
import { lerp } from '../../core/math.js'
import { dash, THIN, txt, OUT } from './parts.js'
import { cloud, lining, onRoad, PALE, YELLOW, RED } from './marks.js'
import { M } from './road.js'

/** Plan of the design vehicle, nose to +Y, as the swept-path people draw it. */
export function planCar(g, o, fine = true) {
  const P = [
      [0.3, 2.25],
      [0.95, 1.5],
      [0.86, 0.3],
      [1.03, -1.0],
      [0.85, -2.2]
    ],
    L = [...P, ...[...P].reverse().map(([x, y]) => [-x, y])]
  g.path(
    L.map(([x, y]) => [x, y, 0]),
    { rank: 1, over: 0, closed: true, ...o }
  )
  if (!fine) return
  g.path(
    [
      [-0.62, 0.8, 0],
      [0.62, 0.8, 0],
      [0.45, 0.05, 0],
      [-0.45, 0.05, 0]
    ],
    { rank: 2, over: 0, closed: true, ...o, w: 1.1 }
  )
  g.path(
    [
      [-0.45, -0.6, 0],
      [-0.2, -1.7, 0],
      [0.2, -1.7, 0],
      [0.45, -0.6, 0]
    ],
    { rank: 2, over: 0, ...o, w: 1.1 }
  )
}
/** Swept path from s0 to s1: the car every `step` metres, sideways by `slip`, d metres off the centre, with its corner tracks. */
function swept(w, s0, s1, step, slip, d, o = YELLOW) {
  const g = w.s,
    R = w.road,
    tr = [[], [], [], []],
    n = Math.round((s1 - s0) / step)
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, i / n),
      k = Math.sin((i / n) * Math.PI),
      a = slip * k,
      dd = typeof d === 'function' ? d(i / n) : d
    onRoad(w, s, dd, () => g.at({ roll: a }, () => planCar(g, { ...o, w: 1.5 }, i % 2 === 0)), 0.05)
    const p = R.at(s, dd, {}),
      y = p.yaw + a
    ;[
      [1, 2.2],
      [-1, 2.2],
      [1, -2.2],
      [-1, -2.2]
    ].forEach(([q, l], j) => tr[j].push([p.x + Math.sin(y) * l + Math.cos(y) * q, p.y + 0.05, p.z + Math.cos(y) * l - Math.sin(y) * q]))
  }
  for (const t of [tr[0], tr[3]]) g.path(t, { ...o, w: 1.2, rank: 1, over: 0.6 })
}
const arrowTurn = (g, dir, o) => {
  for (const k of [-0.35, 0.35])
    g.path(
      [
        [k, -2, 0],
        [k, 1.5, 0],
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (((i + 1) / 8) * Math.PI) / 2,
            q = 2.6 + k * dir * -1
          return [dir * (2.6 - Math.cos(a) * q), Math.sin(a) * q + 1.5, 0]
        })
      ],
      o
    )
  const X = dir * 2.6
  g.path(
    [
      [X, 5.2, 0],
      [X + dir * 2, 4.1, 0],
      [X, 3, 0],
      [X, 5.2, 0]
    ],
    o
  )
}
const big = (w, s, d, t, size, o = {}, sy = 2.3) =>
  onRoad(w, s, d, () => w.s.at({ sy }, () => w.s.text(t, 0, 0, 0, size, { w: 3, rank: 0, ...o })))
export function floor(w) {
  const g = w.s,
    r = w.r,
    R = w.road,
    pt = (s, d, y = 0.04) => {
      const p = R.at(s, d, {})
      return [p.x, p.y + y, p.z]
    }
  // start line: section lining between two rules
  onRoad(w, 74, 0, () => {
    for (const y of [0, 1.6]) g.line([-8.3, y, 0], [8.3, y, 0], { ...OUT, w: 2.6 })
    for (let i = 0; i < 11; i++) if (i % 2) lining(g, -8.2 + i * 1.5, 0, -6.7 + i * 1.5, 1.6, 0.36, { rank: 1, w: 1.5 })
  })
  big(w, 80, 0, 'START HERE', 1.5, { w: 2.8 })
  big(w, 63, 0, 'FINISH HERE. OR NOT', 1.1, { w: 2, ...PALE })
  // a second thought about speed
  big(w, 124, 0, 'SLOW', 2.6, { w: 3.6 })
  onRoad(w, 124, 0, () => {
    for (const k of [0, 1.3]) g.line([-6.4, 1.6 + k, 0], [6.4, 3.4 + k, 0], { ...RED, w: 3.4, rank: 0, wob: 1.2 })
  })
  onRoad(w, 121.6, 0, () => {
    cloud(g, -7.4, 0.6, 7.4, 9.4, { r: 1.1, n: 'E' })
  })
  big(w, 134.5, 2.6, 'DELETED, REV E', 0.85, { ...RED, w: 2.2 }, 2)
  // how the design vehicle is meant to go round
  swept(w, M.compass + 2, M.apron + 4, 6.4, 0.75, -3.2)
  swept(w, M.tank + 2, M.in - 2, 7, 0.95, -3.4)
  swept(w, M.c2 - 5, M.d2 + 5, 5.4, -0.8, 1.6)
  swept(w, M.c5 - 4, M.ruler + 2, 5.6, 0.8, -1.6)
  swept(w, M.hook - 2, M.hook + 56, 6.6, 1.0, -2.6)
  swept(w, M.sweep2 + 6, M.sweep2 + 66, 8.6, -0.7, 2.4)
  for (const [s, t] of [
    [M.apron - 14, 'SWEPT PATH'],
    [M.tank + 30, 'DESIGN VEHICLE'],
    [M.hook + 24, 'SIDEWAYS: OK'],
    [M.sweep2 + 36, 'HOLD IT']
  ])
    onRoad(w, s, s > 700 && s < 1000 ? -5.4 : 6, () => g.at({ sy: 1.7 }, () => txt(g, t, 0, 0, 0, 0.95, { ...YELLOW, w: 2, rank: 1 })))
  for (const [s, k] of [
    [M.compass - 26, 1],
    [M.compass - 14, 1],
    [M.c1 - 9, -1],
    [M.c2 - 10, -1],
    [M.c3 - 12, 1],
    [M.c4 - 9, -1],
    [M.c5 - 9, 1],
    [M.c6 - 16, -1]
  ])
    onRoad(w, s, 0, () => g.at({ sy: 1.5 }, () => arrowTurn(g, -k, { ...OUT, w: 2.2, over: 0.1 })))
  // buried services: hidden lines, straight across, each with its tag
  for (const [s, a, t] of [
    [96, 3, 'Ø600 DRAIN (HIDDEN)'],
    [152, -5, 'CABLES, LIVE'],
    [178, 4, 'OLD TUNNEL, IGNORE'],
    [M.apron + 38, -3, 'GAS. MAYBE WATER'],
    [M.d2 + 6, 5, 'SOMETHING, EXISTING'],
    [M.hall - 14, -6, 'DUCT, THIS WAY ISH'],
    [M.hall + 32, 5, 'STEAM'],
    [M.d5 + 4, 3, 'DRAIN BY OTHERS']
  ]) {
    const h = R.at(s, 0, {}).w / 2 + 3,
      A = pt(s - a, h),
      B = pt(s + a, -h)
    for (const k of [0, 0.7])
      dash(
        g,
        [A[0], A[1], A[2]],
        [B[0], B[1], B[2]].map((v, i) => v + (i === 1 ? 0 : k * 0.7)),
        { ...(k ? {} : PALE), w: 1.5, rank: 1 },
        [1.5, 0.9]
      )
    onRoad(w, s + 1.7, -1.5, () => g.at({ sy: 1.9 }, () => txt(g, t, 0, 0, 0, 0.62, { w: 1.5, rank: 2 })))
  }
  for (let i = 0; i < 22; i++) {
    const s = 30 + i * 56 + r.range(-12, 12)
    if ((s > M.ruler - 6 && s < M.ruler + 156) || s > R.length - 20) continue
    onRoad(w, s, r.range(-5.5, 5.5), () => {
      g.circle([0, 0, 0], 0.62, { axis: 'z', seg: 11, ...OUT, rank: 1, w: 2.2, over: 0.05 })
      for (const k of [-0.24, 0, 0.24]) {
        g.line([-0.42, k, 0], [0.42, k, 0], THIN)
        g.line([k, -0.42, 0], [k, 0.42, 0], THIN)
      }
    })
  }
  // chainage up the right-hand edge
  for (let s = 50; s < R.length; s += 50) {
    if (s > M.ruler - 4 && s < M.ruler + 156) continue
    const h = R.at(s, 0, {}).w / 2
    g.line(pt(s, -h + 0.4), pt(s, -h + 2.6), { ...OUT, w: 2.2, over: 0 })
    onRoad(w, s + 0.4, -h + 3.4, () =>
      g.at({ sy: 1.8 }, () => txt(g, `${(s / 1000) | 0}+${String(s % 1000).padStart(3, '0')}`, 0, 0, 0, 0.72, { w: 1.6, rank: 1 }))
    )
  }
  // the inside of each corner, hatched off
  for (const [k, sg, q, a0] of [
    ['c1', -1, 8, 0.1],
    ['c2', -1, 8, 0.1],
    ['c3', 1, 8, 0.1],
    ['c4', -1, 8, 0.1],
    ['c5', 1, 9, 0.1],
    ['c6', -1, 7.6, 0.1],
    ['compass', 1, 17.6, 0.15]
  ]) {
    const [x, z] = M[k + 'C'],
      e = R.at(M[k], 0, {}),
      th = Math.atan2(e.x - x, e.z - z),
      P = [],
      n = 14
    for (let i = 0; i <= n; i++) {
      const t = th + sg * (a0 + (i / n) * (Math.PI / 2 - 2 * a0)),
        rr = q + 1.6 * Math.sin((i / n) * Math.PI)
      P.push([x + Math.sin(t) * rr, 0.05, z + Math.cos(t) * rr])
      if (i > 0 && i < n)
        g.line(
          [x + Math.sin(t) * q, 0.05, z + Math.cos(t) * q],
          [x + Math.sin(t + 0.12 * sg) * (rr + 0.05), 0.05, z + Math.cos(t + 0.12 * sg) * (rr + 0.05)],
          { ...YELLOW, w: 1.8, rank: 1, over: 0 }
        )
    }
    g.path(P, { ...YELLOW, w: 1.8, rank: 1, over: 0 })
  }
  // somebody has been here before: rubber laid down in the corners, two lines at a time
  for (const [a, b, sg, n] of [
    [M.compass - 10, M.apron + 6, 1, 4],
    [M.tank - 6, M.in + 4, 1, 5],
    [M.c1 - 6, M.d1 + 8, -1, 3],
    [M.c2 - 8, M.d2 + 8, -1, 4],
    [M.c3 - 8, M.d3 + 6, 1, 4],
    [M.c4 - 6, M.d4 + 6, -1, 3],
    [M.c5 - 6, M.ruler + 4, 1, 4],
    [M.sweep1 + 4, M.sweep2 + 10, -1, 4],
    [M.sweep2 + 20, M.far + 10, -1, 4],
    [M.sweep3 - 4, M.hall + 12, -1, 4],
    [M.c6 - 8, M.d5 + 8, -1, 3],
    [M.hook - 6, M.hook + 60, 1, 5]
  ])
    for (let k = 0; k < n; k++) {
      const s0 = a + r.range(0, 9),
        s1 = b - r.range(0, 12),
        d0 = sg * r.range(-5, -1),
        d1 = sg * r.range(1.5, 5),
        d2 = sg * r.range(-6, 0),
        m = Math.max(5, Math.round((s1 - s0) / 3.8))
      for (const q of [-0.8, 0.8]) {
        const P = []
        for (let i = 0; i <= m; i++) {
          const t = i / m
          P.push(
            pt(
              lerp(s0, s1, t),
              (1 - t) * (1 - t) * d0 + 2 * t * (1 - t) * (d1 * 1.6) + t * t * d2 + q * (0.75 + 0.25 * Math.sin(t * 3)),
              0.035
            )
          )
        }
        g.path(P, { w: r.range(2.6, 4.6), rank: k < 2 ? 0 : 1, over: 0.8, color: k === 1 ? 4 : 0, wob: 0.5 })
      }
    }
  // marker lights along both edges: they come on as the colour reaches them
  for (let s = 6, i = 0; s < R.length - 4; s += 11.6, i++) {
    if ((s > M.ruler - 2 && s < M.ruler + 156) || (s > M.hall + 78 && s < M.hall + 146)) continue
    const h = R.at(s, 0, {}).w / 2 + 0.95
    for (const q of [-1, 1])
      w.onRoad(s, q * h, () =>
        g.object({ kind: 'glass', toss: true, hp: 1, name: 'marker light', drag: 0.004, solid: 'round' }, () => {
          g.material('lamp', () =>
            g.lathe(
              [
                [0.2, 0.02],
                [0.19, 0.4],
                [0.02, 0.5]
              ],
              'glow',
              { seg: 5, lines: false }
            )
          )
        })
      )
  }
  // the draughtsman's sign for concrete: triangles and dots, in patches
  for (let i = 0; i < 26; i++) {
    const s = r.range(0, R.length),
      k = R.at(s, 0, {})
    if (s > M.ruler - 4 && s < M.ruler + 156) continue
    const d = r.sign() * r.range(k.w * 0.18, k.w * 0.4)
    onRoad(w, s, d, () => {
      for (let j = 0; j < 15; j++) {
        const x = r.norm() * 2.2,
          y = r.norm() * 3.4,
          a = r() * 6,
          q = r.range(0.12, 0.3)
        if (j % 3 === 2) g.line([x, y, 0], [x + 0.07, y + 0.05, 0], { w: 2, rank: 3, over: 0 })
        else
          g.path(
            [0, 1, 2, 3].map((e) => [x + Math.sin(a + e * 2.094) * q, y + Math.cos(a + e * 2.094) * q * 1.5, 0]),
            { w: 1.2, rank: 3, over: 0 }
          )
      }
    })
  }
}
