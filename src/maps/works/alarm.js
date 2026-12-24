// What The Works do about it: the wrong button, the sirens, a night shift that runs, cranes that try to hold on, and a set square the size of a house as the last line of defence.
import { about, ax, clamp, ease, GONE, spun } from '../porto/turn.js'
import { setSquare } from './desk.js'
import { note, ORANGE, RED, YELLOW } from './marks.js'
import { step2 } from './moves.js'
import { BIG, F, lattice, mast, MID, OUT, THIN, txt } from './parts.js'
import { since } from './trail.js'

/** The wall across the quay: where it is hinged, how wide and high it is, and how wide its rim. */
const WALL = { z: -88, x: 12.4, wide: 26.4, high: 24, rim: 2.4 }

export const ALARM = {
  /** A button the size of a door: down it goes, and nobody ever sees it come up again. */
  button: (t, _, p, o, M) => {
    const s = since(t, M, 'wake', 0)
    if (s < 0) return
    const k = 0.55 * step2(s, 26, 0.6)
    o.x = p.in[0] * k
    o.z = p.in[1] * k
  },
  /** Light that goes round, once there is something to be alarmed about. */
  siren: (t, _, p, o, M) => {
    if (since(t, M, 'wake', p.after) < 0) o.y = GONE
    else o.yaw = t * p.w + p.after * 9
  },
  /** It stands up in the way, and falls down flat round whoever drives at it: the hole in a set square is exactly big enough. */
  wall: (t, _, p, o, M) => {
    const s = since(t, M, 'last', 0.5)
    if (s < 0) {
      o.y = GONE
      return
    }
    const gone = M.cues.line.at > M.cues.last.at ? since(t, M, 'line', 0) : -1, // in a free sketch there is another lap, and the wall is there again
      car = M.me,
      near = car && Math.abs(car.x) < 16 ? clamp((car.z - WALL.z + 48) / 45) ** 2.2 : 0,
      down = gone < 0 ? 0 : Math.max(near, ease(1.8, 2.8, gone))
    o.pitch = -(Math.PI / 2) * (1 - step2(s, 6, 0.45) * (1 - down))
  },
  /** The night shift: two pictures of every pair take turns, left foot and right foot, along p.way (one point for every metre). */
  run: (t, _, p, o, M) => {
    const s = since(t, M, 'stride', p.after),
      far = s * SHIFT.speed,
      i = Math.floor(far),
      step = s * SHIFT.steps
    if (s < 0 || i >= p.way.length - 1 || (Math.floor(step) % 2 === 0) !== p.left) {
      o.y = GONE
      return
    }
    const [x, z] = p.way[i],
      dx = p.way[i + 1][0] - x,
      dz = p.way[i + 1][1] - z
    o.x = x + dx * (far - i) - p.at[0]
    o.y = 0.3 * Math.abs(Math.sin(step * Math.PI))
    o.z = z + dz * (far - i) - p.at[1]
    o.yaw = Math.atan2(dx, dz)
  },
  /** The crane that has got hold of a leg: it leans, it leans more, and then it is on its own again and rings for quite a while. */
  strain: (t, _, p, o, M) => about(o, ACROSS, lean(t, M)),
  /** Its rope, in three pieces, because the way to the leg changes all the time. */
  rope: (t, _, p, o, M) => {
    const s = since(t, M, 'measure', HOOKED),
      leg = M.compasses?.B?.shinN
    if (s < 0 || s > SNAP || !leg) {
      o.y = GONE
      return
    }
    const a = tip(lean(t, M)),
      v = spun(leg[1], [0, -21, 0]),
      x = leg[0][0] + v[0] - a[0],
      y = leg[0][1] + v[1] - a[1],
      z = leg[0][2] + v[2] - a[2]
    o.x = a[0] + x * p.k - TIP[0]
    o.y = a[1] + y * p.k - TIP[1]
    o.z = a[2] + z * p.k - TIP[2]
    o.yaw = Math.atan2(x, z)
    o.pitch = -Math.atan2(y, Math.hypot(x, z))
  }
}
/** The crane at the end of the long bend. The compasses put their needle down right under its hook, `HOOKED` seconds after the cue `measure`, and `SNAP` seconds later the rope has had enough. */
const CRANE = [227, 0, -76],
  FOOT = [214, -110],
  WAY = Math.atan2(FOOT[0] - CRANE[0], FOOT[1] - CRANE[2]),
  AHEAD = [Math.sin(WAY), 0, Math.cos(WAY)],
  /** The axis it tips over: to the left of the way it looks. */
  ACROSS = [Math.cos(WAY), 0, -Math.sin(WAY)],
  HIGH = 25,
  JIB = 23,
  TIP = [CRANE[0] + AHEAD[0] * JIB, HIGH + 0.6, CRANE[2] + AHEAD[2] * JIB],
  HOOKED = 6.6,
  SNAP = 1.35
function lean(t, M) {
  const s = since(t, M, 'measure', HOOKED)
  if (s < 0) return 0
  const pulled = 0.08 * step2(s, 9, 0.4) + 0.2 * ease(0.5, SNAP, s)
  return s < SNAP ? pulled : 0.28 * (1 - step2(s - SNAP, 3.4, 0.09))
}
/** Where the end of the jib is when it leans by a. */
const tip = (a) => {
  const v = spun(ax(...ACROSS, a), [TIP[0] - CRANE[0], TIP[1], TIP[2] - CRANE[2]])
  return [CRANE[0] + v[0], v[1], CRANE[2] + v[2]]
}

/** They have seen what stands behind the containers, and nobody pays them for that. way: out between the last container and the wall, and along the foot of the wall toward whoever comes. */
const SHIFT = {
  way: [
    [119, 21.1],
    [113, 21],
    [62, 21]
  ],
  speed: 6.6,
  steps: 6.2
}
/** One of them, both arms in the air, on the left foot or on the right. */
function runner(g, x, z, left, col) {
  const k = left ? 1 : -1,
    pen = { ...OUT, w: 2.4, over: 0 },
    coat = [
      [-0.29, 1.54, 0.12],
      [0.29, 1.54, 0.12],
      [0.36, 0.86, -0.04],
      [-0.36, 0.86, -0.04]
    ],
    head = [0, 1, 2, 3, 4].map((i) => [Math.cos((i / 4) * Math.PI) * 0.22, 1.86 - Math.sin((i / 4) * Math.PI) * 0.27, 0.2])
  g.at(x, 0, z, 0, () => {
    g.quad(...coat, col, { ...F, both: true })
    g.path([...coat, coat[0]], pen)
    g.face(head, 'white', { ...F, both: true })
    g.path(head, pen)
    // a helmet, a size too big
    g.path(
      [
        [-0.36, 1.84, 0.24],
        [-0.22, 2.12, 0.18],
        [0.22, 2.12, 0.18],
        [0.36, 1.84, 0.24],
        [-0.36, 1.84, 0.24]
      ],
      { ...pen, ...YELLOW }
    )
    for (const limb of [
      [
        [0.29 * k, 1.48, 0.1],
        [0.56 * k, 1.78, 0.16],
        [0.42 * k, 2.34, 0.3]
      ],
      [
        [-0.29 * k, 1.48, 0.1],
        [-0.66 * k, 1.6, 0.1],
        [-0.9 * k, 2.08, 0]
      ],
      [
        [0.16 * k, 0.86, 0],
        [0.2 * k, 0.56, 0.44],
        [0.17 * k, 0.06, 0.3]
      ],
      [
        [-0.16 * k, 0.86, 0],
        [-0.18 * k, 0.46, -0.1],
        [-0.17 * k, 0.44, -0.62]
      ]
    ])
      g.path(limb, pen)
  })
}
function nightShift(w) {
  const g = w.s,
    way = [SHIFT.way[0]]
  for (let i = 1; i < SHIFT.way.length; i++) {
    const [ax, az] = SHIFT.way[i - 1],
      [bx, bz] = SHIFT.way[i],
      n = Math.round(Math.hypot(bx - ax, bz - az))
    for (let q = 1; q <= n; q++) way.push([ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n])
  }
  const at = way[0],
    y = Math.max(-0.1, w.ground(...at))
  for (const [k, after, ...cols] of [
    [0, 0.15, 'amber', 'white'],
    [1, 0.62, 'white', 'teal'],
    [2, 1.05, 'teal', 'amber'],
    [3, 1.6, 'amber', 'rust']
  ])
    for (const left of [true, false])
      g.at(at[0], y, at[1], 0, () => {
        const id = g.object({ kind: 'cloth', hp: Infinity, solid: false, shade: false, name: 'night shift' }, () => {
          runner(g, -0.75, k % 2 ? 0.8 : 0, left, cols[0])
          runner(g, 0.75, k % 2 ? -0.4 : 0, !left, cols[1])
          if (k) return
          // the first two have had time for a placard. It leans away from the wall
          const board = [
            [-2.95, 2.5, 0.2],
            [0.85, 2.5, 0.2],
            [0.85, 4.3, 0.2],
            [-2.95, 4.3, 0.2]
          ]
          g.quad(...board, 'deep', { ...F, both: true, tone: 0.45 })
          g.path([...board, board[0]], { ...OUT, over: 0 })
          txt(g, 'NOT OUR', -1.05, 3.48, 0.26, 0.64, { w: 2.2, rank: 0 })
          txt(g, 'SHIFT', -1.05, 2.68, 0.26, 0.64, { w: 2.2, rank: 0 })
        })
        w.mover(id, 'run', { pivot: [at[0], y, at[1]], range: 200, wait: ['stride', after, 13], p: { after, left, way, at } })
      })
}
/** Two buttons, and somebody who is still holding out his hand. */
function office(w) {
  const g = w.s,
    yaw = 0.32 - Math.PI
  g.at(15.6, 0, -8, yaw, () => {
    g.object({ kind: 'metal', hp: Infinity, name: 'push buttons', solid: { w: 5.4, d: 1.6, h: 6 } }, () => {
      for (const x of [-1.9, 1.9]) g.box(x, 0, 0, 0.5, 2.2, 0.5, 'steel', { ...F, pen: MID })
      g.box(0, 2, 0, 6.2, 8.6, 1.4, 'teal', { shard: 6, pen: BIG, base: true })
      txt(g, 'COMPASSES', 0, 9.2, 0.76, 0.92, { rank: 0, w: 2.6 })
      txt(g, 'DRAW', 0, 8, 0.76, 0.86, { rank: 0, w: 2.2 })
      txt(g, 'WALK', 0, 4.3, 0.76, 0.86, { ...RED, rank: 0, w: 2.6 })
      txt(g, 'DO NOT PRESS', 0, 2.25, 0.76, 0.5, { ...ORANGE, rank: 0, w: 1.8 })
    })
  })
  const press = (y, col, moves) =>
    g.at(15.6, 0, -8, yaw, () =>
      g.at({ y, z: 0.7, pitch: Math.PI / 2 }, () => {
        const id = g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'button' }, () =>
          g.material('lamp', () =>
            g.lathe(
              [
                [1.05, 0],
                [1.05, 0.55],
                [0.8, 0.8],
                [0.02, 0.85]
              ],
              col,
              { seg: 16, rings: [0, 1, 2], pen: OUT }
            )
          )
        )
        if (moves)
          w.mover(id, 'button', { pivot: g.xf([0, 0, 0]), range: 160, wait: ['wake', 0, 1.5], p: { in: [-Math.sin(yaw), -Math.cos(yaw)] } })
      })
    )
  press(6.9, 'teal', false)
  press(3.2, 'red', true)
  w.person({ kind: 'boss', x: 12.7, z: -9.8, yaw: 0.6, pose: 'wave' })
}
function siren(w, x, y, z, after, long = 11) {
  const g = w.s
  g.at(x, y, z, 0, () => {
    const id = g.object({ kind: 'glass', hp: Infinity, solid: false, shade: false, name: 'siren' }, () => {
      for (const s of [-1, 1])
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.075,
            l = long * (1 - Math.abs(i) * 0.09)
          g.line([Math.sin(a) * 1.2 * s, 0, Math.cos(a) * 1.2 * s], [Math.sin(a) * l * s, -l * 0.06, Math.cos(a) * l * s], {
            ...(i % 2 ? YELLOW : RED),
            w: 2.6,
            rank: 0,
            over: 0
          })
        }
    })
    w.mover(id, 'siren', { pivot: [x, y, z], range: 300, wait: ['wake', after, 1e9], p: { after, w: 4.1 + (after % 1) } })
  })
}
function wall(w) {
  const g = w.s,
    { x, z, wide, high, rim } = WALL
  g.at(x, 0, z, Math.PI, () => {
    const id = g.object({ kind: 'wood', hp: Infinity, solid: false, shade: false, name: 'set square', detail: 0 }, () =>
      g.at(0, -rim, 0, 0, () => {
        setSquare(g, wide, high + rim, rim, 0.12, ['45°', '45°'])
        g.at({ x: wide * 0.5 - 0.95, y: (high + rim) * 0.5 - 1.1, z: 0.17, roll: -Math.atan2(high + rim, wide) }, () =>
          txt(g, 'LAST LINE OF DEFENCE', 0, -0.62, 0, 1.25, { ...RED, w: 3, rank: 0 })
        )
      })
    )
    w.mover(id, 'wall', { pivot: [x, 0, z], range: 330, wait: ['last', 0.5, 1e9] })
  })
}
/** A small tower crane that means well. */
function crane(w) {
  const g = w.s
  w.wall({ x: CRANE[0], z: CRANE[2], r: 1.6, y0: -1, y1: 9 })
  g.at(...CRANE, WAY, () => {
    const id = g.object({ kind: 'metal', hp: Infinity, solid: false, shade: false, name: 'crane', detail: 0 }, () => {
      g.box(0, 0, 0, 4.4, 0.9, 4.4, 'steel', { ...F, pen: MID })
      mast(g, HIGH, 0.85, 0.85, 11, { pen: OUT, web: MID })
      g.box(0, HIGH, 0, 2.2, 0.8, 2.2, 'amber', { ...F, pen: OUT })
      for (const x of [-0.7, 0.7]) lattice(g, [x, HIGH + 0.8, 1], [x * 0.5, HIGH + 0.6, JIB], [0, 1.3, 0], 11, { pen: OUT, web: MID })
      for (const x of [-0.7, 0.7]) g.line([x, HIGH + 0.8, -1], [x, HIGH + 0.8, -9], OUT)
      g.box(0, HIGH - 1.2, -8, 2.6, 2.4, 2, 'rust', { ...F, pen: OUT })
      g.path(
        [
          [0, HIGH + 0.8, -8.6],
          [0, HIGH + 6.4, 0],
          [0, HIGH + 2, JIB * 0.72]
        ],
        { ...OUT, w: 1.7 }
      )
      for (const x of [-0.7, 0.7]) g.line([x, HIGH + 0.8, 0], [0, HIGH + 6.4, 0], OUT)
      g.box(1.7, HIGH - 1.4, 1.2, 1.5, 2, 1.8, 'white', { ...F, pen: MID })
      g.material('window', () =>
        g.quad([1.1, HIGH - 0.8, 2.13], [2.3, HIGH - 0.8, 2.13], [2.3, HIGH + 0.4, 2.13], [1.1, HIGH + 0.4, 2.13], 'glow', F)
      )
      // whoever comes round the bend reads it from in front
      for (const q of [0, Math.PI])
        g.at(q ? -0.9 : 0.9, HIGH + 1.1, JIB * 0.42, q + Math.PI / 2, () =>
          txt(g, 'GOT THEM', 0, 0.3, 0.1, 1.5, { ...YELLOW, w: 2.8, rank: 0 })
        )
    })
    w.mover(id, 'strain', { pivot: CRANE, range: 330, wait: ['measure', HOOKED, HOOKED + 16] })
  })
  for (const k of [1 / 6, 1 / 2, 5 / 6])
    g.at(...TIP, 0, () => {
      const id = g.object({ kind: 'cloth', hp: Infinity, solid: false, shade: false, name: 'rope', detail: 0 }, () => {
        for (const x of [-0.11, 0.11]) g.line([x, 0, -4.2], [x, 0, 4.2], { ...OUT, w: 2.4, over: 0 })
        for (let i = -4; i < 4; i += 1.1) g.line([-0.15, 0, i], [0.15, 0, i + 0.5], { ...THIN, rank: 1, over: 0 })
      })
      w.mover(id, 'rope', { pivot: TIP, range: 330, wait: ['measure', HOOKED, HOOKED + SNAP + 0.1], p: { k } })
    })
}
export function alarm(w) {
  const g = w.s
  office(w)
  nightShift(w)
  crane(w)
  wall(w)
  for (const [x, y, z, after] of [
    [-11.8, 46, -38, 0.05],
    [-11.8, 46, -120, 0.3],
    [82, 22, 11, 0.5],
    [44, 21, 43.6, 0.15],
    [122.6, 23, -126, 0.7],
    [24.4, 23, -125.4, 0.4],
    [82, 57, -72, 0.2],
    [75, 24, 84, 0.6]
  ])
    siren(w, x, y, z, after)
  // the middle of the circle, for as long as they are out
  g.at(27, 0.05, 80, 0, () => {
    const id = g.object({ kind: 'paper', hp: Infinity, solid: false, shade: false, name: 'note' }, () =>
      g.at(0, 0, 0, Math.PI - 0.7, () => note(g, 0.3, 0.6, 2.2, 3, ['BACK IN', '5 MINUTES'], { size: 1.3, o: ORANGE }))
    )
    w.mover(id, 'says', {
      pivot: [27, 0.05, 80],
      range: 230,
      wait: ['wake', 0.8, 3.3],
      p: { cue: 'wake', after: 0.8, u: [Math.cos(Math.PI - 0.7), 0, -Math.sin(Math.PI - 0.7)] }
    })
  })
}
