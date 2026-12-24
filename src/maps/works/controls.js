// The controls: a relay ladder you drive along, the motor it starts, the barrier it closes too late, the hall that can be tripped, dials, a loop tuned by ear, a watchdog.
import { lerp, TAU } from '../../core/math.js'
import { BIG, dash, dial, F, FINE, MID, OUT, polar, THIN, txt } from './parts.js'
import { bubble, note, ORANGE, RED, YELLOW } from './marks.js'
import { trace } from './moves.js'
import { M } from './road.js'

/** One moving part, drawn in the frame we are in. Turns about `at` (local, default the origin). It stays in the chunk it was drawn in, so it thins out with distance like everything else; free: true for things that sweep far from home or must cast no shadow. */
export function mv(w, key, o, draw) {
  const g = w.s,
    id = g.object(
      { kind: o.kind || 'metal', moving: !!o.free, solid: false, name: o.name || '', on: o.on || 0, score: o.score, detail: o.detail },
      () => draw(g)
    )
  w.mover(id, key, { pivot: g.xf(o.at || [0, 0, 0]), trigger: o.trigger, hit: o.hit, p: o.p, range: o.range || 130 })
  return id
}
/** A note that lies on the ground until a car is `lead` metres short of it, stands up on its leader, and lies down again behind the car: so nobody ever reads it from the wrong side.
 *  heading: the way the car is going. from: what the arrow touches, to: where the words stand, in the upright plane, x to the driver's right. */
export function pop(
  w,
  x,
  z,
  heading,
  from,
  to,
  lines,
  {
    size = 0.75,
    o = ORANGE,
    lead = 36,
    r = 13,
    hold = 3.4,
    y = w.ground(x, z) + 0.06,
    at = [x - Math.sin(heading) * lead, z - Math.cos(heading) * lead]
  } = {}
) {
  const g = w.s
  g.at({ x, y, z, yaw: heading + Math.PI, pitch: -Math.PI / 2 }, () =>
    mv(
      w,
      'note',
      {
        kind: 'paper',
        name: 'note',
        p: { u: [-Math.cos(heading), Math.sin(heading)], hold },
        trigger: { x: at[0], z: at[1], r, again: hold + 2.5 },
        range: 110
      },
      () => note(g, from[0], from[1], to[0], to[1], lines, { size, o })
    )
  )
}
const box = (g, x, y, X, Y, z, o = THIN) =>
  g.path(
    [
      [x, y, z],
      [X, y, z],
      [X, Y, z],
      [x, Y, z],
      [x, y, z]
    ],
    { over: 0.1, ...o }
  )

// ---- the ladder. World: along the hall road, x from 206 down to 164, front toward the road (-z). Left to right is the way you drive.
const LX = 185,
  LZ = -113.4,
  ON = { color: 7, w: 5, rank: 0, over: 0.1 },
  TAGS = [
    ['CAR', 0],
    ['E-STOP', 1],
    ['GUARDS', 0],
    ['COFFEE', 0],
    ['MONDAY', 1],
    ['PERMIT', 0]
  ]
const Y0 = 5.5,
  YB = 4.3,
  Y1 = 2.75,
  Y2 = 1.05,
  cx = (k) => -18 + 6 * k
const contact = (g, x, y, o, nc = 0, z = 0.06) => {
    for (const s of [-1, 1]) g.line([x + s * 0.38, y - 0.5, z], [x + s * 0.38, y + 0.5, z], { ...o, over: 0 })
    if (nc) g.line([x - 0.55, y - 0.55, z], [x + 0.55, y + 0.55, z], { ...o, over: 0 })
  },
  coil = (g, x, y, o, z = 0.06) => {
    for (const s of [0, Math.PI])
      g.circle([x, y, z], 0.62, { axis: 'z', a0: s + Math.PI / 2 - 0.95, a1: s + Math.PI / 2 + 0.95, closed: false, seg: 6, ...o, over: 0 })
  },
  wire = (g, a, b, y, o, z = 0.06) => g.line([a, y, z], [b, y, z], { ...o, over: 0 })
export function ladder(w) {
  const g = w.s,
    W = { ...OUT, w: 2, rank: 1 },
    ids = []
  g.at(LX, 0, LZ, Math.PI, () => {
    for (let k = 0; k < 7; k++)
      ids.push(
        g.at(cx(k), 0, 0, 0, () =>
          g.object({ kind: 'metal', hp: 9, name: 'relay ladder', drag: 0.09, score: 90, solid: { z: -0.7, w: 6, d: 1.4, h: 7.7 } }, () =>
            g.at(-cx(k), 0, 0, 0, () => {
              const a = cx(k) - 3,
                b = cx(k) + 3
              g.quad([a, 0.25, 0], [b, 0.25, 0], [b, 7.75, 0], [a, 7.75, 0], 'teal', { shard: 2.4, tone: 0.28 })
              g.quad([b, 0.25, -1.4], [a, 0.25, -1.4], [a, 7.75, -1.4], [b, 7.75, -1.4], 'teal', { shard: 3, tone: 0.1 })
              g.quad([a, 7.75, 0], [b, 7.75, 0], [b, 7.75, -1.4], [a, 7.75, -1.4], 'teal', { shard: 3 })
              g.line([a, 7.75, -1.42], [b, 7.75, -1.42], OUT)
              g.line([b, 0.25, -1.42], [b, 7.75, -1.42], THIN)
              g.line([a + 3, 0.25, -1.42], [a + 3, 7.75, -1.42], THIN)
              if (k === 0) {
                g.quad([a, 0.25, -1.4], [a, 0.25, 0], [a, 7.75, 0], [a, 7.75, -1.4], 'teal', { shard: 3 })
                g.line([a, 7.75, 0], [a, 7.75, -1.4], OUT)
              }
              if (k === 6) {
                g.quad([b, 0.25, 0], [b, 0.25, -1.4], [b, 7.75, -1.4], [b, 7.75, 0], 'teal', { shard: 3 })
                g.line([b, 7.75, 0], [b, 7.75, -1.4], OUT)
              }
              g.line([a, 7.75, 0.02], [b, 7.75, 0.02], BIG)
              g.line([a, 0.25, 0.02], [b, 0.25, 0.02], MID)
              for (const x of [a + 0.4, b - 0.4]) g.line([x, 0, -0.3], [x, 0.3, -0.3], { ...OUT, w: 3 })
              g.line([b, 0.25, 0.02], [b, 7.75, 0.02], THIN)
              if (k === 0) {
                g.line([a, 0.25, 0.02], [a, 7.75, 0.02], BIG)
                g.line([-20.2, 0.5, 0.06], [-20.2, 6.8, 0.06], { ...BIG, w: 3 })
                txt(g, 'L1', -20.6, 6.3, 0.06, 0.5, { rank: 1, w: 1.8, align: 'r' })
              }
              if (k === 6) {
                g.line([b, 0.25, 0.02], [b, 7.75, 0.02], BIG)
                g.line([20.2, 0.5, 0.06], [20.2, 6.8, 0.06], { ...BIG, w: 3 })
              }
              const l = k ? a : -20.2,
                r = k < 6 ? b : 20.2
              if (k < 6) {
                const [t, nc] = TAGS[k]
                wire(g, l, cx(k) - 0.38, Y0, W)
                wire(g, cx(k) + 0.38, r, Y0, W)
                contact(g, cx(k), Y0, W, nc)
                txt(g, t, cx(k), Y0 + 0.68, 0.06, 0.52, { rank: 1, w: 1.7 })
              } else {
                wire(g, l, 16.38, Y0, W)
                coil(g, 17, Y0, W)
                wire(g, 17.62, r, Y0, W)
                txt(g, 'M1', 17, Y0 - 0.22, 0.06, 0.44, { rank: 1, w: 1.8 })
              }
              if (k === 0) {
                wire(g, l, cx(0) - 0.38, YB, W)
                contact(g, cx(0), YB, W)
                wire(g, cx(0) + 0.38, -15.6, YB, W)
                g.line([-15.6, YB, 0.06], [-15.6, Y0, 0.06], W)
                txt(g, 'M1', cx(0) + 1.4, YB + 0.18, 0.06, 0.36, { w: 1.4 })
                contact(g, cx(0), Y1, W)
                wire(g, l, cx(0) - 0.38, Y1, W)
                wire(g, cx(0) + 0.38, r, Y1, W)
                txt(g, 'M1', cx(0), Y1 + 0.62, 0.06, 0.42, { rank: 1, w: 1.5 })
                contact(g, cx(0), Y2, W)
                wire(g, l, cx(0) - 0.38, Y2, W)
                wire(g, cx(0) + 0.38, r, Y2, W)
                txt(g, 'T1.DN', cx(0) + 1.75, Y2 + 0.2, 0.06, 0.38, { rank: 1, w: 1.4 })
              } else if (k < 5) {
                wire(g, l, r, Y1, W)
                wire(g, l, r, Y2, W)
              } else if (k === 5) {
                wire(g, l, 11, Y1, W)
                wire(g, l, r, Y2, W)
                box(g, 11, 1.95, 15, 3.75, 0.05, W)
                txt(g, 'TON  T1', 11.35, 3.2, 0.07, 0.4, { align: 'l', rank: 1, w: 1.5 })
                txt(g, 'PRE  2000', 11.35, 2.65, 0.07, 0.36, { align: 'l', w: 1.4 })
                txt(g, 'ACC  LATE', 11.35, 2.12, 0.07, 0.36, { align: 'l', w: 1.4 })
              } else {
                box(g, 15, 1.95, 15.4, 3.75, 0.05, W)
                wire(g, 15.4, r, Y1, W)
                wire(g, l, 16.38, Y2, W)
                coil(g, 17, Y2, W)
                wire(g, 17.62, r, Y2, W)
                txt(g, 'BARRIER', 17, Y2 + 0.78, 0.06, 0.38, { rank: 1, w: 1.5 })
              }
              const C = [
                null,
                ['RUNG 000: GO WHEN A CAR COMES. AS PER EMAIL', -15, 6.98],
                null,
                ['SEALS ITSELF IN. WE HOPE', -14.6, 4.2],
                ['RUNG 001: WAIT UNTIL IT IS TOO LATE', -3.4, 3.55],
                ['RUNG 002: THEN CLOSE THE BARRIER', -3.4, 1.5],
                null
              ][k]
              if (C) txt(g, C[0], C[1], C[2], 0.07, 0.42, { align: 'l', rank: 1, w: 1.6 })
            })
          )
        )
      )
    // power flow: the same rungs in green, waiting under the floor
    const T = (x) => ({ x: LX - x + 5, z: -126, y: 0, r: 9.5, speed: 3, again: 13 }),
      run = (k, x, off, d, draw, snd) =>
        g.at(cx(k), -10, 0.12, 0, () =>
          mv(w, 'rung', { on: ids[k], range: 120, p: { y: 10, d, off }, trigger: { ...T(x), ...(snd || {}) } }, () =>
            g.at(-cx(k), 0, 0, 0, () => draw())
          )
        )
    for (let k = 0; k < 6; k++)
      run(
        k,
        cx(k),
        8.6 - k * 0.12,
        0,
        () => {
          wire(g, k ? cx(k) - 3 : -20.2, cx(k) - 0.38, Y0, ON)
          wire(g, cx(k) + 0.38, cx(k) + 3, Y0, ON)
          contact(g, cx(k), Y0, { ...ON, w: 6.5 }, TAGS[k][1])
          if (!k) g.line([-20.2, 0.5, 0.06], [-20.2, 6.8, 0.06], ON)
        },
        k === 0 ? { sound: 'relay' } : null
      )
    run(
      6,
      17,
      8,
      0,
      () => {
        wire(g, 15, 16.38, Y0, ON)
        coil(g, 17, Y0, { ...ON, w: 6.5 })
        wire(g, 17.62, 20.2, Y0, ON)
        g.line([20.2, 0.5, 0.06], [20.2, 6.8, 0.06], ON)
        wire(g, -20.2, -18.38, YB, ON)
        contact(g, -18, YB, ON)
        wire(g, -17.62, -15.6, YB, ON)
        g.line([-15.6, YB, 0.06], [-15.6, Y0, 0.06], ON)
        wire(g, -20.2, -18.38, Y1, ON)
        contact(g, -18, Y1, ON)
        wire(g, -17.62, 11, Y1, ON)
        box(g, 11, 1.95, 15.4, 3.75, 0.06, { ...ON, w: 3.4 })
      },
      { sound: 'relay', pop: 'M1 PULLED IN', score: 60 }
    )
    run(6, 17, 9, 2, () => {
      wire(g, -20.2, -18.38, Y2, ON)
      contact(g, -18, Y2, ON)
      wire(g, -17.62, 16.38, Y2, ON)
      coil(g, 17, Y2, { ...ON, w: 6.5 })
      wire(g, 17.62, 20.2, Y2, ON)
    })
    // a real one, for comparison, and the state of things
    g.at({ x: -23.6, y: 0, z: 0.6, pitch: -0.22 }, () => {
      for (const s of [-0.35, 0.35]) g.line([s, 0, 0], [s, 7.6, 0], { ...OUT, w: 2.4 })
      for (let y = 0.5; y < 7.4; y += 0.62) g.line([-0.35, y, 0], [0.35, y, 0], { ...MID, w: 1.7, over: 0 })
    })
    g.at(12.2, 7.75, -0.3, 0, () =>
      g.object({ kind: 'metal', on: ids[5], solid: false, name: 'status' }, () => {
        g.box(0, 0.35, -0.5, 13.6, 1.15, 1.3, 'deep', { shard: 2.4, tone: 0.3, pen: OUT, base: true })
        for (const x of [-5.4, 0, 5.4]) g.line([x, 0, 0], [x, 0.35, 0], { ...OUT, w: 2.6 })
        for (const [x, s, o] of [
          [-6.4, 'RUN MODE', {}],
          [-1.7, 'NO EDITS', {}],
          [2.5, 'FORCES: ON', RED]
        ])
          txt(g, s, x, 0.62, 0.19, 0.6, { align: 'l', rank: 1, w: 2, ...o })
      })
    )
  })
  pop(w, 208.6, -114.6, -Math.PI / 2, [0, 5.2], [1.6, 8.8], ['LADDER.', 'NOT LOGIC'], { size: 0.8, lead: 24, r: 12, hold: 3.2 })
}
/** M1: a squirrel-cage motor started the old way. Shaft along the road, flywheel toward the oncoming car. */
export function motor(w) {
  const g = w.s,
    X = 158.2,
    Z = -112.4,
    y = 2.9,
    t = { x: LX - 17 + 5, z: -126, y: 0, r: 9.5, speed: 3, again: 16 }
  w.wall({ x: X, z: Z, w: 8, d: 4.2, y0: -1, y1: 4 })
  g.box(X - 0.4, -0.1, Z, 8.6, 0.75, 4.4, 'steel', { ...F, pen: MID, base: true })
  g.at(X, 0, Z, Math.PI / 2, () => {
    // local +z is world +x: toward the car
    mv(w, 'shake', { at: [0, y, 0], trigger: { ...t, sound: 'motor' }, name: 'motor' }, () => {
      g.at({ y, pitch: Math.PI / 2 }, () => {
        g.lathe(
          [
            [0.4, -3.6],
            [1.7, -3.5],
            [2.1, -3],
            [2.15, -2.2],
            [2, -2.1],
            [2, 1.7],
            [2.15, 1.8],
            [2.1, 2.3],
            [0.9, 2.6],
            [0.9, 2.9],
            [0.02, 2.9]
          ],
          'amber',
          { seg: 16, rings: [2, 3, 5, 6, 8], pen: OUT }
        )
      })
      for (let k = 0; k < 13; k++) {
        const a = -2.0 + k * 0.333,
          c = Math.sin(a),
          s = Math.cos(a)
        g.line([c * 2.22, y + s * 2.22, -2.0], [c * 2.22, y + s * 2.22, 1.6], { ...MID, w: 1.2, over: 0 })
      }
      g.box(-0.2, y + 1.9, -0.3, 1.5, 1.0, 1.7, 'steel', { ...F, pen: MID })
      for (const z of [-2, 1.6]) g.box(0, 0.6, z, 3.6, 0.8, 0.7, 'steel', { ...F, pen: MID })
      g.at(2.05, y, -0.2, Math.PI / 2, () => {
        txt(g, 'M1', 0, -0.5, 0.2, 1.1, { rank: 0, w: 2.6 })
      })
      g.box(-1.05, 0.7, 3.4, 0.5, 1.9, 0.6, 'steel', { ...F, pen: THIN })
    })
    g.at(0, y, 4.0, 0, () =>
      mv(w, 'fly', { trigger: t, p: { axis: 'pitch', n: 11 } }, () => {
        g.tube(
          [
            [0, 0, -1.1],
            [0, 0, 0.6]
          ],
          0.3,
          'white',
          { seg: 6, lines: 0 }
        )
        g.at({ pitch: Math.PI / 2 }, () =>
          g.lathe(
            [
              [2.15, -0.3],
              [2.5, -0.3],
              [2.5, 0.3],
              [2.15, 0.3]
            ],
            'teal',
            { seg: 18, rings: [1, 2, 3], pen: OUT }
          )
        )
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU,
            p = polar(1, a),
            q = [p[0], p[2]]
          for (const s of [-0.12, 0.12])
            g.line([q[0] * 0.4 - q[1] * s, q[1] * 0.4 + q[0] * s, 0.1], [q[0] * 2.15 - q[1] * s, q[1] * 2.15 + q[0] * s, 0.1], {
              ...OUT,
              over: 0
            })
        }
        g.circle([0, 0, 0.32], 0.5, { axis: 'z', seg: 9, ...OUT, over: 0 })
      })
    )
    for (const s of [-1.1, 1.1]) g.box(s, 4.6, 1.2, 0.22, 1.6, 0.22, 'white', { ...F, pen: THIN })
    g.at(0, 7.1, 1.4, 0, () => {
      dial(g, 1.25, 0, { label: 'AMPS', ticks: 11, seg: 14, needle: false })
      g.at(0, 0, 0.13, 0, () => mv(w, 'needle', { trigger: t, p: { k: 'amps', v: 0, axis: 'pitch', s: -1 } }, () => needle(g, 1.25, 0)))
    })
  })
  pop(w, X + 5.6, -115.8, -Math.PI / 2, [0.6, 4.6], [2.4, 8.4], ['DIRECT ON LINE.', 'LIGHTS MAY DIP'], { size: 0.72, lead: 30 })
}
/** Needle for a dial of radius R, drawn standing at v. */
export function needle(g, R, v, color = 3) {
  const a = lerp(-2.3, 2.3, v),
    s = Math.sin(a),
    c = Math.cos(a),
    k = R * 0.045
  g.path(
    [
      [-s * R * 0.24, -c * R * 0.24, 0],
      [c * k, -s * k, 0],
      [s * R * 0.76, c * R * 0.76, 0],
      [-c * k, s * k, 0],
      [-s * R * 0.24, -c * R * 0.24, 0]
    ],
    { color, w: 2.6, rank: 0, over: 0 }
  )
}
/** The barrier the ladder closes: two seconds after the coil, which is one second after you. */
export function barrier(w) {
  const g = w.s,
    X = 131,
    Z = -115.6,
    L = 16.6
  g.at(X, 0, Z, 0, () => {
    g.object({ kind: 'metal', hp: 8, name: 'barrier post', drag: 0.08 }, () => {
      g.box(0, 0, 0.5, 0.9, 1.5, 0.9, 'amber', { ...F, pen: OUT, base: true })
      g.line([-0.46, 0.3, 0.1], [-0.46, 1.2, 0.8], { ...MID, color: 6 })
    })
    g.at(0, 1.25, 0, 0, () =>
      mv(
        w,
        'arm',
        {
          kind: 'wood',
          name: 'barrier',
          trigger: { x: LX - 17 + 5, z: -126, y: 0, r: 9.5, speed: 3, again: 12, sound: 'barrier', after: 1.9 },
          p: { u: [1, 0], a: -1.5, wait: 2.0, hold: 3.6 },
          hit: { at: [X, 1.25 + L * 0.5, Z], r: 3.4, h: 1.5, hp: 4, kind: 'wood' }
        },
        () => {
          g.box(0, -1.2, 0, 0.16, L + 1.2, 0.34, 'white', { ...F, pen: { ...OUT, over: 0.05 }, base: true })
          for (let y = 0.6; y < L; y += 1.7) g.line([0.1, y, 0], [0.1, y + 0.85, 0], { color: 3, w: 6.5, rank: 0, over: 0 })
          g.box(0, -1.9, 0, 0.5, 0.9, 0.9, 'steel', { ...F, pen: MID })
        }
      )
    )
  })
  g.at(X, 0, -133.6, 0, () =>
    g.object({ kind: 'metal', hp: 5, name: 'barrier rest', drag: 0.03 }, () => {
      g.line([0, 0, 0], [0, 1, 0], { ...OUT, w: 2.6 })
      g.path(
        [
          [0, 1.35, -0.25],
          [0, 1, 0],
          [0, 1.35, 0.25]
        ],
        { ...OUT, w: 2.6 }
      )
    })
  )
  beacon(w, X, 2.6, Z + 0.5)
  pop(w, X + 1, -115.2, -Math.PI / 2, [-0.4, 2], [-3.6, 6.8], ['BARRIER', '(TOO LATE)'], { size: 0.8, lead: 34, hold: 3.4 })
}
/** Amber beacon: a glass and four strokes of light going round. */
export function beacon(w, x, y, z, r = 1) {
  const g = w.s
  g.at(x, y, z, 0, () => {
    g.material('lamp', () =>
      g.lathe(
        [
          [0.24, -0.3],
          [0.24, 0.1],
          [0.02, 0.28]
        ],
        'glow',
        { seg: 7, rings: [0, 1], pen: MID }
      )
    )
    mv(w, 'turn', { free: true, p: { axis: 'yaw', w: 4.4 }, range: 110 }, () => {
      for (const s of [-1, 1])
        for (const [a, b] of [
          [0.12, 2.4],
          [-0.12, 2.4],
          [0, 3.1]
        ])
          g.line([s * Math.sin(a) * 0.4, 0, s * 0.4], [s * Math.sin(a * 1.3) * b * r * 1.4, 0, s * b * r], {
            ...YELLOW,
            w: 1.9,
            rank: 0,
            over: 0
          })
    })
  })
}
/** Somebody hung a hook block from the ruler. It has been swinging ever since. */
export function hook(w) {
  const g = w.s,
    HZ = -121.6,
    s = M.ruler + 69,
    p = w.road.at(s, 0, {}),
    top = p.y - 1.1,
    L = top - 1.55
  g.at(152, top, HZ, 0, () => {
    g.box(0, 0, 0, 1.6, 0.3, 1.6, 'steel', { ...F, pen: MID })
    mv(
      w,
      'hook',
      { name: 'hook block', p: { a: 0.66, w: Math.sqrt(9.81 / L) }, hit: { at: [152, 1.5, HZ], r: 0.75, h: 1.7, kind: 'bell', swat: { push: 8, up: 1.8, spin: 1.2, keep: 0.8, rest: 1.6 } } }, // a shove, not a wall
      () => {
        for (const q of [-0.25, 0.25]) for (const k of [-0.2, 0.2]) g.line([q, 0, k], [q, -L + 1.6, k * 2], { ...OUT, over: 0 })
        g.box(0, -L + 0.1, 0, 0.95, 1.6, 1.5, 'amber', { ...F, pen: { ...OUT, w: 2.6 }, base: true })
        for (const q of [-0.5, 0.5]) {
          g.circle([q, -L + 0.9, 0], 0.55, { axis: 'x', seg: 10, ...MID, over: 0 })
          for (const k of [-0.5, 0, 0.5])
            g.line([q * 1.02, -L + 0.15, k - 0.15], [q * 1.02, -L + 0.45, k + 0.15], { color: 6, w: 3, rank: 1, over: 0 })
        }
        g.path(
          [
            [0, -L + 0.1, 0],
            [0, -L - 0.35, 0],
            [0, -L - 0.55, 0.42],
            [0, -L - 1.0, 0.45],
            [0, -L - 1.18, 0],
            [0, -L - 0.95, -0.38],
            [0, -L - 0.7, -0.42]
          ],
          { ...BIG, w: 5, over: 0 }
        )
      }
    )
  })
  pop(w, 153, -135.4, -Math.PI / 2, [-7, 6.6], [2, 9.4], ['KEEP RIGHT.', 'THE HOOK DOES NOT'], { size: 0.72, lead: 34 })
}
/** The mushroom button by the hall door. It says decorative. Everything on the shaft and every lamp in the hall listens to it. */
export const TRIP = { x: 119.6, z: -136.3, y: 0, r: 2.5, speed: 3, again: 25 }
export function estop(w) {
  const g = w.s
  g.at(TRIP.x, 0, TRIP.z, 0.5, () => {
    g.object({ kind: 'metal', hp: 3, name: 'emergency stop', score: 150, drag: 0.03, solid: { w: 1.7, d: 1.4, h: 2.4 } }, () => {
      g.line([0, 0, 0], [0, 0.6, 0], { ...BIG, w: 5 })
      g.box(0, 0.5, 0, 1.9, 1.9, 1, 'amber', { shard: 0.8, pen: OUT, base: true })
      g.at({ y: 1.5, z: 0.5, pitch: Math.PI / 2 }, () =>
        g.lathe(
          [
            [0.34, 0],
            [0.34, 0.3],
            [0.72, 0.36],
            [0.72, 0.52],
            [0.5, 0.72],
            [0.02, 0.8]
          ],
          'red',
          { seg: 14, rings: [2, 3], pen: OUT }
        )
      )
      g.circle([0, 1.5, 0.52], 0.86, { axis: 'z', seg: 14, color: 3, w: 2.4, rank: 1 })
    })
  })
  pop(w, 121.2, -137, -Math.PI / 2, [-0.4, 2.2], [0.9, 5.4], ['E-STOP', '(DECORATIVE)'], { size: 0.62, lead: 30, hold: 3.4, o: RED })
}
/** The old way to hold a speed: two balls on a spindle. Slows with the turbines. */
export function governor(w) {
  const g = w.s,
    X = 128.6,
    Z = -142.4
  g.at(X, 0, Z, 0, () => {
    g.object({ kind: 'stone', hp: 12, name: 'plinth', drag: 0.15 }, () => {
      g.box(0, -0.1, 0, 2.6, 1.7, 2.6, 'white', { shard: 1.6, pen: OUT })
      g.at(1.32, 0, 0, Math.PI / 2, () => {
        txt(g, 'CONTROL LOOP', 0, 0.95, 0.03, 0.3, { rank: 1, w: 1.4 })
        txt(g, 'REV 1788', 0, 0.45, 0.03, 0.3, { ...ORANGE, rank: 1, w: 1.4 })
      })
    })
    g.tube(
      [
        [0, 1.6, 0],
        [0, 7.6, 0]
      ],
      0.16,
      'white',
      { seg: 6 }
    )
    g.lathe(
      [
        [0.4, 7.6],
        [0.3, 7.95],
        [0.02, 8.1]
      ],
      'amber',
      { seg: 8, rings: [0], pen: MID }
    )
    const B = (s) =>
      g.at(0, 7.3, 0, 0, () =>
        mv(w, 'ball', { trigger: TRIP, p: { w: 3.4, s } }, () => {
          g.tube(
            [
              [0, 0, 0],
              [0, -3.1, 0]
            ],
            0.09,
            'white',
            { seg: 5, lines: 1, cap: false }
          )
          g.blob(0, -3.4, 0, 0.62, 0.62, 0.62, 'amber', { rough: 0, seg: 9 })
          g.circle([0, -3.4, 0], 0.63, { axis: 'z', seg: 12, ...OUT, over: 0 })
          g.circle([0, -3.4, 0], 0.63, { axis: 'x', seg: 12, ...THIN, over: 0 })
        })
      )
    B(1)
    B(-1)
    g.at(0, 3.5, 0, 0, () =>
      mv(w, 'sleeve', { trigger: TRIP, p: { w: 3.4, h: 1.7 } }, () => {
        g.lathe(
          [
            [0.42, -0.35],
            [0.3, -0.15],
            [0.3, 0.15],
            [0.42, 0.35]
          ],
          'steel',
          { seg: 9, rings: [0, 3], pen: MID }
        )
        for (const s of [-1, 1]) g.line([s * 0.3, 0.2, 0], [s * 1.2, 1.5, 0], { ...OUT, over: 0 })
      })
    )
  })
  pop(w, 130.4, -140.6, -Math.PI / 2, [0.4, 5.2], [2.8, 8.6], ['THE ORIGINAL', 'CONTROL LOOP'], { size: 0.68, lead: 36 })
}
// ---- the station's own dials
/** Bay lamps, their light and their pools on the floor: called in the hall's frame (+z the way you drive). */
export function bays(w) {
  const g = w.s
  for (let i = 0; i < 6; i++)
    g.at(0, 0, -25 + i * 10, 0, () =>
      mv(
        w,
        'bay',
        { kind: 'glass', trigger: i ? TRIP : { ...TRIP, sound: 'relay', pop: 'WHO TURNED THAT OFF', score: 120 }, p: { i }, range: 120 },
        () => {
          for (const s of [-1, 1]) {
            const x = s * 6.6
            g.material('lamp', () =>
              g.lathe(
                [
                  [0.02, 8.42],
                  [0.8, 8.5],
                  [1.02, 8.68]
                ],
                'glow',
                { seg: 9, lines: false, x }
              )
            )
            g.circle([x, 0.06, 0], 2.5, { seg: 12, ...YELLOW, w: 1.3, rank: 0, over: 0 })
            for (const u of [-1, 1]) dash(g, [x + u * 0.7, 8.45, 0], [x + u * 2.5, 0.08, 0], { ...YELLOW, w: 1.1, rank: 0 }, [2.1, 1.1])
          }
        }
      )
    )
}
/** Rotor of a set whose section faces the road: shaft, low-pressure and high-pressure wheels. Called in the set's frame, axis along z at height y. */
export function rotor(w, y) {
  const g = w.s
  g.at(0, y, 0, 0, () =>
    mv(w, 'rotor', { trigger: TRIP, p: { axis: 'pitch', w: 3.1 }, range: 95 }, () => {
      g.at({ pitch: Math.PI / 2 }, () => {
        g.lathe(
          [
            [0.5, -2.1],
            [0.5, 11]
          ],
          'white',
          { seg: 7, lines: false }
        )
        for (let k = 0; k < 5; k++) {
          const q = lerp(1.8, 3.0, Math.abs(k - 2) / 2),
            h = 0.8 + k * 1.1
          g.circle([0, h, 0], q, { seg: 12, ...OUT, over: 0 })
          for (let j = 0; j < 8; j++) {
            const a = (j / 8) * TAU + k * 0.4
            g.line(polar(q * 0.45, a, h), polar(q, a + 0.13, h), { ...MID, over: 0 })
          }
        }
        for (let k = 0; k < 3; k++) {
          const q = lerp(1.05, 1.6, k / 2),
            h = 7.8 + k * 1.1
          g.circle([0, h, 0], q, { seg: 9, ...MID, over: 0 })
          for (let j = 0; j < 5; j++) {
            const a = (j / 5) * TAU + k
            g.line(polar(0.5, a, h), polar(q, a + 0.15, h), { ...THIN, over: 0 })
          }
        }
      })
    })
  )
}
/** Speed of the set, over the road just inside the door. Local +z faces the driver. */
export function tacho(w, R = 1.9) {
  const g = w.s
  g.box(0, -R - 0.5, -0.3, R * 2 + 1.2, R * 2 + 1, 0.4, 'teal', { ...F, pen: OUT, base: true, tone: 0.2 })
  dial(g, R, 0.75, { label: 'RPM X 1000', ticks: 21, seg: 16, needle: false })
  for (let k = 0; k <= 4; k++) {
    const a = lerp(-2.3, 2.3, k / 4)
    txt(g, String(k), Math.sin(a) * R * 0.56, Math.cos(a) * R * 0.56 - 0.15, 0.08, 0.34, { rank: 1, w: 1.5 })
  }
  bubble(g, R + 1.5, 0.2, 0.8, 'SI', 1)
  g.line([R + 0.6, 0.2, 0], [R + 0.7, 0.2, 0], MID)
  g.at(0, 0, 0.13, 0, () => mv(w, 'needle', { trigger: TRIP, p: { k: 'rpm', v: 0.75, axis: 'pitch', s: -1 } }, () => needle(g, R, 0.75)))
}
/** Chart recorder: set point dashed, the answer in white, and a pen that goes over it again whenever a car upsets the process. Faces +x. */
export function recorder(w) {
  const g = w.s,
    X = 31,
    Z = -107,
    W = 8.4,
    H = 3.1
  g.at(X, 0, Z, Math.PI / 2 + 0.42, () => {
    g.object({ kind: 'metal', hp: 6, name: 'chart recorder', drag: 0.08, score: 80, solid: { w: 10, d: 0.6, h: 6.4 } }, () => {
      for (const x of [-4, 4]) g.line([x, 0, 0], [x, 0.8, 0], { ...BIG, w: 4 })
      g.box(0, 0.7, 0, 10.4, 6.3, 0.4, 'teal', { shard: 2.4, pen: OUT, base: true, tone: 0.2 })
      g.quad([-4.7, 1.2, 0.24], [4.7, 1.2, 0.24], [4.7, 6.0, 0.24], [-4.7, 6.0, 0.24], 'white', { shard: 2.4, tone: 0.1 })
      for (let k = 0; k <= 8; k++) g.line([-4.2 + k * 1.05, 1.3, 0.27], [-4.2 + k * 1.05, 5.9, 0.27], { ...FINE, rank: 2 })
      for (let k = 0; k <= 4; k++) g.line([-4.6, 1.5 + k * 1.05, 0.27], [4.6, 1.5 + k * 1.05, 0.27], { ...FINE, rank: 2 })
      dash(g, [-4.2, 1.5 + H * 0.62, 0.29], [4.2, 1.5 + H * 0.62, 0.29], { ...ORANGE, w: 1.7, rank: 0 }, [0.7, 0.35])
      g.path(
        Array.from({ length: 41 }, (_, i) => [-4.2 + (i / 40) * W, 1.5 + H * 0.62 * trace(i / 40), 0.3]),
        { ...OUT, w: 2.2, over: 0 }
      )
      txt(g, 'LOOP TUNED BY EAR', 0, 6.3, 0.26, 0.46, { ...ORANGE, rank: 1, w: 1.8 })
      bubble(g, 4.1, 5.35, 0.52, 'TIC', 9, { z: 0.31 })
      txt(g, 'SP', 4.3, 1.62 + H * 0.62, 0.3, 0.3, { ...ORANGE, w: 1.4, align: 'r' })
    })
  })
  const a = Math.PI / 2 + 0.42
  g.at(X, 0, Z, a, () =>
    g.at(-4.2, 1.5, 0.36, 0, () => {
      const p = g.xf([0, 0, 0]),
        id = g.object({ kind: 'metal', solid: false }, () => {
          g.path(
            [
              [0, 0, 0],
              [0.18, 0.42, 0],
              [-0.18, 0.42, 0],
              [0, 0, 0]
            ],
            { color: 3, w: 2.6, rank: 0, over: 0 }
          )
          g.line([0, 0.42, 0], [0, 4.6, 0], { ...OUT, w: 2, over: 0 })
        })
      w.mover(id, 'pen', {
        pivot: p,
        trigger: { x: 66, z: -126, y: 0, r: 10, speed: 4, again: 10 },
        p: { ux: Math.cos(a), uz: -Math.sin(a), w: W, h: H * 0.62 },
        range: 110
      })
    })
  )
}
/** WATCHDOG (TIMED OUT). */
export function watchdog(w, x, z, yaw) {
  const g = w.s
  g.at(x, 0, z, yaw, () => {
    g.object({ kind: 'wood', hp: 4, name: 'kennel', drag: 0.05, solid: { x: 1.9, w: 2.2, d: 2, h: 2 } }, () => {
      g.extrude(
        [
          [0.9, 0],
          [2.9, 0],
          [2.9, 1.3],
          [1.9, 2.1],
          [0.9, 1.3]
        ],
        -1,
        1,
        'wood',
        { shard: 1, pen: MID }
      )
      g.path(
        [
          [1.45, 0, 1.03],
          [1.45, 0.8, 1.03],
          [1.9, 1.15, 1.03],
          [2.35, 0.8, 1.03],
          [2.35, 0, 1.03]
        ],
        OUT
      )
      txt(g, 'WDT', 1.9, 1.32, 1.04, 0.3, { rank: 1, w: 1.5 })
    })
    g.object({ kind: 'cloth', toss: true, name: 'watchdog', hp: 1, drag: 0 }, () => {
      const b = 'white'
      g.blob(-0.35, 0.36, 0.7, 0.72, 0.36, 0.42, b, { rough: 0.08, seg: 8, leaves: 3, curl: 0.12 })
      g.blob(0.52, 0.26, 0.92, 0.3, 0.24, 0.26, b, { rough: 0.05, seg: 7 })
      g.blob(0.8, 0.18, 0.98, 0.17, 0.13, 0.14, b, { seg: 5 })
      g.path(
        [
          [0.38, 0.42, 1.12],
          [0.3, 0.2, 1.24],
          [0.46, 0.08, 1.2]
        ],
        { ...OUT, w: 2.4 }
      )
      g.path(
        [
          [-1.02, 0.3, 0.6],
          [-1.3, 0.12, 0.85],
          [-1.05, 0.06, 1.15]
        ],
        { ...OUT, w: 2.4, over: 0 }
      )
      g.line([0.6, 0.33, 1.14], [0.72, 0.31, 1.13], { ...MID, over: 0 })
      g.circle([0.96, 0.21, 1.03], 0.05, { axis: 'z', seg: 5, ...OUT })
    })
  })
  pop(w, x, z, -Math.PI / 2, [0, 0.9], [-2, 3.4], ['WATCHDOG', '(TIMED OUT)'], { size: 0.62, at: [58, -126], r: 11, hold: 5 })
}
/** The mile between the last sweeper and the hall, in the order it happens to you. */
export function mile(w) {
  ladder(w)
  motor(w)
  barrier(w)
  hook(w)
  estop(w)
  governor(w)
  recorder(w)
  watchdog(w, 33.6, -116.6, -0.6)
}
/** Slip angle, measured: a protractor on legs whose needle only moves while somebody goes past sideways. Faces the traffic at s, d metres to the left. */
export function slipGauge(w, s, d) {
  const g = w.s,
    p = w.road.at(s, d, {}),
    y = 2.2,
    R = 5.6,
    a = p.yaw + Math.PI,
    e = w.road.at(s - 16, 0, {}),
    P = (r, th) => [Math.sin(th) * r, y + Math.cos(th) * r],
    n = [Math.sin(a), Math.cos(a)]
  g.at(p.x, w.ground(p.x, p.z), p.z, a, () => {
    g.object({ kind: 'metal', hp: 7, name: 'slip gauge', drag: 0.08, score: 120, solid: { w: 11, d: 0.5, h: 6 } }, () => {
      for (const x of [-4.4, 4.4]) g.line([x, 0, -0.1], [x, y, -0.1], { ...BIG, w: 4 })
      const F0 = []
      for (let i = 0; i <= 16; i++) {
        const [x, h] = P(R, Math.PI / 2 - (i / 16) * Math.PI)
        F0.push([x, h, 0])
      }
      g.face(F0, 'white', { shard: 3, tone: 0.12 })
      g.face(
        [...F0].reverse().map(([x, h]) => [x, h, -0.4]),
        'white',
        { shard: 4, tone: 0.3 }
      )
      g.path(
        [...F0, F0[0]].map(([x, h]) => [x, h, 0.03]),
        { ...BIG, over: 0 }
      )
      for (let k = 0; k <= 36; k++) {
        const th = -Math.PI / 2 + (k / 36) * Math.PI,
          big = k % 2 === 0,
          A = P(R * (big ? 0.86 : 0.92), th),
          B = P(R * 0.98, th)
        g.line([...A, 0.05], [...B, 0.05], { ...MID, rank: big ? 1 : 2, w: big ? 1.7 : 1, over: 0 })
        if (k % 6 === 0) {
          const [x, h] = P(R * 0.74, th)
          txt(g, String(Math.abs(k * 5 - 90)), x, h - 0.2, 0.05, 0.5, { rank: 1, w: 1.7 })
        }
      }
      for (const s of [-1, 1])
        g.path(
          Array.from({ length: 6 }, (_, i) => [...P(R * 0.9, s * (0.52 + i * 0.05)), 0.07]),
          { ...YELLOW, w: 6, rank: 0, over: 0 }
        )
      txt(g, 'SLIP ANGLE', 0, y + 1.5, 0.05, 0.62, { rank: 0, w: 2.2 })
      txt(g, 'YELLOW: WITHIN TOLERANCE', 0, y + 0.72, 0.05, 0.34, { ...ORANGE, rank: 1, w: 1.5 })
    })
    g.at(0, y, 0.14, 0, () =>
      mv(
        w,
        'slip',
        {
          name: 'needle',
          trigger: { x: e.x, z: e.z, r: 17, slide: true, speed: 8, again: 4.6, sound: 'chime', pop: 'WITHIN TOLERANCE', score: 80 },
          p: { u: n, a: 0.66 },
          range: 120
        },
        () => {
          needle(g, R * 1.12, 0.5)
          g.circle([0, 0, 0.02], 0.34, { axis: 'z', seg: 9, ...OUT, over: 0 })
        }
      )
    )
  })
}
