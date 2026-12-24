// Who else is out tonight: small cars that take their time, and a tram with nobody in it.
import { OWN, RUN } from '../../ink/gel.js'
import { CYAN, MINT, ORANGE, PINK, road, VIOLET, WARM, WHITE, YELLOW } from './look.js'
import { box, F, MID, neon, OUT, THIN, tube } from './parts.js'

const CLOCK = 107,
  /** When a car has been driven to pieces, the next of its kind comes up out of the road at the end of the shift. */
  SHIFT = 47,
  SHIFTS = 3
export const TRAM = { v: 8.4, s0: 96, cars: 3, long: 8.6 }
const CARS = [
  { s: 205, v: 8, what: 'bubble', dye: PINK, col: 'pink' },
  { s: 330, v: 7.2, what: 'taxi', dye: YELLOW, col: 'yellow' },
  { s: 520, v: 8.6, what: 'trike', dye: MINT, col: 'mint' },
  { s: 655, v: 7.6, what: 'bubble', dye: CYAN, col: 'cyan' },
  { s: 830, v: 8, what: 'taxi', dye: ORANGE, col: 'orange' },
  { s: 1010, v: 9, what: 'bubble', dye: VIOLET, col: 'violet' },
  { s: 1160, v: 7.4, what: 'trike', dye: PINK, col: 'red' },
  { s: 1340, v: 8.2, what: 'taxi', dye: YELLOW, col: 'yellow' }
]
/** Drawn round the origin, nose to +z. */
const DRAW = {
  bubble(g, { col, dye }) {
    g.ink({ kind: dye }, () => {
      g.blob(0, 0.62, 0, 0.84, 0.52, 1.5, col, { seg: 9, rough: 0.02 })
      g.material('window', () => g.blob(0, 1.02, -0.12, 0.64, 0.5, 0.86, 'ice', { seg: 8, rough: 0 }))
      g.path(
        [
          [-0.84, 0.62, 0],
          [-0.6, 0.62, 1.05],
          [0, 0.62, 1.5],
          [0.6, 0.62, 1.05],
          [0.84, 0.62, 0],
          [0.6, 0.62, -1.05],
          [0, 0.62, -1.5],
          [-0.6, 0.62, -1.05],
          [-0.84, 0.62, 0]
        ],
        { ...MID, over: 0 }
      )
      g.path(
        [
          [-0.62, 1.05, -0.1],
          [-0.4, 1.4, -0.1],
          [0, 1.52, -0.1],
          [0.4, 1.4, -0.1],
          [0.62, 1.05, -0.1]
        ],
        { ...MID, over: 0 }
      )
    })
  },
  taxi(g, { col, dye }) {
    const glass = (P) => {
      g.material('window', () => g.quad(...P, 'warm', { ...F, both: true }))
      g.path(P, { ...MID, closed: true, over: 0 })
    }
    g.ink({ kind: dye }, () => {
      // from the side it is a hat with a wide brim
      g.at(0, 0, 0, -Math.PI / 2, () =>
        g.extrude(
          [
            [-1.75, 0.34],
            [1.75, 0.34],
            [1.72, 0.84],
            [0.95, 0.95],
            [0.5, 1.46],
            [-0.85, 1.46],
            [-1.15, 0.95],
            [-1.75, 0.88]
          ],
          -0.8,
          0.8,
          col,
          { ...F, pen: OUT, tone: 0.35 }
        )
      )
      // a rear window, a windscreen, and two on each side, all steamed up
      glass([
        [0.62, 1, -1.16],
        [-0.62, 1, -1.16],
        [-0.52, 1.4, -0.93],
        [0.52, 1.4, -0.93]
      ])
      glass([
        [-0.62, 1.02, 0.94],
        [0.62, 1.02, 0.94],
        [0.52, 1.4, 0.6],
        [-0.52, 1.4, 0.6]
      ])
      for (const x of [-0.815, 0.815])
        for (const [z0, z1, z2, z3] of [
          [-1, -0.28, -0.28, -0.8],
          [-0.18, 0.8, 0.46, -0.18]
        ])
          glass([
            [x, 1, z0],
            [x, 1, z1],
            [x, 1.38, z2],
            [x, 1.38, z3]
          ])
      // who drives: a hat
      g.quad([0.42, 1.02, -1.175], [0.14, 1.02, -1.175], [0.16, 1.26, -1.03], [0.4, 1.26, -1.03], 'dark', { ...F, both: true })
      g.line([0.5, 1.2, -1.08], [0.06, 1.2, -1.08], OUT)
      // squares all round
      for (const x of [-0.815, 0.815])
        for (let i = 0; i < 8; i++) {
          const z = 1.5 - i * 0.4,
            y = i % 2 ? 0.62 : 0.72
          g.quad([x, y, z], [x, y, z - 0.4], [x, y + 0.1, z - 0.4], [x, y + 0.1, z], 'dark', { ...F, both: true })
        }
      for (let i = 0; i < 6; i++)
        g.quad(...box(-0.75 + i * 0.25, -0.5 + i * 0.25, i % 2 ? 0.48 : 0.56, i % 2 ? 0.56 : 0.64, -1.77), 'dark', { ...F, both: true })
      g.box(0, 1.46, -0.15, 0.95, 0.3, 0.34, 'dark', { ...F, pen: THIN })
    })
    for (const s of [-1, 1])
      g.at(0, 0, -0.15 + s * 0.18, s > 0 ? 0 : Math.PI, () =>
        neon(g, dye === YELLOW ? 'TAXI' : 'NO TAXI', 0, 1.53, 0.02, 0.17, WHITE, { w: 1.2 })
      )
  },
  trike(g, { col, dye }) {
    g.ink({ kind: dye }, () => {
      g.box(0, 0.45, -0.5, 1.3, 1.3, 1.7, col, { ...F, pen: MID })
      g.box(0, 0.4, 0.8, 0.8, 0.5, 1, 'slate', { ...F, pen: MID })
      g.path(
        [
          [0, 0.9, 1.2],
          [0, 1.45, 1.05],
          [-0.34, 1.5, 0.95]
        ],
        OUT
      )
      g.line([0, 1.45, 1.05], [0.34, 1.5, 0.95], OUT)
      // supper for eleven
      for (let i = 0; i < 6; i++)
        g.lathe(
          [
            [0.2, 1.78 + i * 0.26],
            [0.42, 1.98 + i * 0.26]
          ],
          i % 2 ? 'white' : 'pink',
          { x: Math.sin(i * 1.9) * 0.08, z: -0.5, seg: 9, rings: [0, 1], sides: 0, pen: THIN }
        )
    })
    tube(
      g,
      Array.from({ length: 5 }, (_, i) => [Math.sin(i * 1.4) * 0.1, 3.5 + i * 0.3, -0.5]),
      WARM,
      { kind: RUN, w: 1.2 }
    )
  }
}
function lights(g, wide, z0, z1, y) {
  for (const s of [-1, 1]) {
    g.material('lamp', () => {
      g.blob(s * wide, y, z1, 0.15, 0.13, 0.08, 'white', { seg: 6, rough: 0 })
      g.blob(s * wide, y, z0, 0.14, 0.1, 0.07, 'red', { seg: 6, rough: 0 })
    })
    for (const z of [z0 + 0.42, z1 - 0.42])
      g.at({ x: s * (wide + 0.2), y: 0.31, z, roll: Math.PI / 2 }, () => {
        g.lathe(
          [
            [0.02, -0.11],
            [0.31, -0.11],
            [0.31, 0.11],
            [0.02, 0.11]
          ],
          'dark',
          { seg: 11, rings: [1, 2], sides: 0, pen: { ...THIN, kind: WHITE } }
        )
        g.circle([0, -s * 0.12, 0], 0.15, { seg: 8, ...THIN, kind: WHITE, over: 0 })
      })
  }
  tube(
    g,
    [
      [-wide - 0.1, y, z0 - 0.03],
      [wide + 0.1, y, z0 - 0.03]
    ],
    PINK,
    { w: 1.6 }
  )
}
export function traffic(w) {
  const g = w.s
  CARS.forEach((c, n) => {
    for (let k = 0; k < SHIFTS; k++) {
      const p = place(c.s, 0),
        id = g.bone(OWN, () =>
          g.at(p.x, p.y, p.z, p.yaw, () =>
            g.object(
              {
                kind: 'metal',
                hp: 14,
                moving: true,
                solid: false,
                name: c.what === 'bubble' ? 'bubble car' : c.what === 'trike' ? 'supper' : c.dye === YELLOW ? 'taxi' : 'not a taxi',
                score: 90,
                detail: 0
              },
              () => {
                DRAW[c.what](g, c)
                if (c.what === 'bubble') lights(g, 0.5, -1.44, 1.42, 0.66)
                else if (c.what === 'taxi') lights(g, 0.6, -1.77, 1.77, 0.66)
                else lights(g, 0.42, -1.37, 1.32, 0.72)
                tube(
                  g,
                  [
                    [-0.7, 0.16, 1],
                    [-0.7, 0.16, -1]
                  ],
                  c.dye,
                  { w: 1.6 }
                )
                tube(
                  g,
                  [
                    [0.7, 0.16, 1],
                    [0.7, 0.16, -1]
                  ],
                  c.dye,
                  { w: 1.6 }
                )
              }
            )
          )
        )
      w.mover(id, 'car', {
        pivot: [p.x, p.y, p.z],
        range: 190,
        hit: { r: 1.15, h: 2, hp: 14, kind: 'metal' },
        // it says something nearly every time somebody goes by
        beat: { every: 1.6 + n * 0.13, at: n, sound: 'toot', r: 20, here: true },
        p: { s: c.s, v: c.v, k, x: p.x, y: p.y, z: p.z, yaw: p.yaw, n }
      })
    }
  })
  for (let i = 0; i < TRAM.cars; i++) {
    const s = TRAM.s0 - i * TRAM.long,
      p = rail(s),
      id = g.bone(OWN, () =>
        g.at(p.x, p.y, p.z, p.yaw, () =>
          g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'tram', detail: 0 }, () => tram(g, i))
        )
      )
    w.mover(id, 'tram', {
      pivot: [p.x, p.y + 1, p.z],
      range: 240,
      beat: i ? null : { every: 6, at: 2, sound: 'tram', r: 38, here: true },
      p: { back: i * TRAM.long, x: p.x, y: p.y, z: p.z, yaw: p.yaw }
    })
    // it is long, so it is felt in three places
    for (const q of [-2.7, 0, 2.7])
      w.mover([], 'tram', {
        pivot: [p.x, p.y + 1, p.z],
        hit: { r: 1.05, h: 3, kind: 'metal', at: [p.x + Math.sin(p.yaw) * q, p.y + 1, p.z + Math.cos(p.yaw) * q] },
        p: { back: i * TRAM.long, x: p.x, y: p.y, z: p.z, yaw: p.yaw }
      })
  }
}
function tram(g, i) {
  const L = 3.9,
    W = 1.16
  g.ink({ kind: MINT }, () => {
    g.box(0, 0.35, 0, W * 2, 1.05, L * 2, 'mint', { ...F, pen: OUT })
    g.box(0, 2.35, 0, W * 2, 0.4, L * 2, 'white', { ...F, pen: OUT })
    for (const s of [-1, 1]) {
      g.at(s * W, 0, 0, (s * Math.PI) / 2, () => {
        for (let k = 0; k < 5; k++) {
          const x = -L + 0.5 + k * 1.42
          g.material('window', () => g.quad(...box(x, x + 1.2, 1.45, 2.3, 0), 'warm', F))
          g.path(box(x, x + 1.2, 1.45, 2.3, 0.02), { ...MID, closed: true })
        }
        tube(
          g,
          [
            [-L + 0.2, 1.05, 0.03],
            [L - 0.2, 1.05, 0.03]
          ],
          MINT,
          { w: 2 }
        )
        if (i === 1) neon(g, 'NOT IN SERVICE', 0, 0.55, 0.03, 0.36, WHITE, { w: 1.3 })
      })
      g.at(0, 0, s * L, s > 0 ? 0 : Math.PI, () => {
        g.material('window', () => g.quad(...box(-0.9, 0.9, 1.45, 2.3, 0), s > 0 ? 'ice' : 'warm', F))
        g.path(box(-0.9, 0.9, 1.45, 2.3, 0.02), { ...MID, closed: true })
      })
    }
    for (const z of [-2.4, 2.4]) for (const s of [-1, 1]) g.circle([s * (W + 0.02), 0.4, z], 0.36, { axis: 'x', seg: 9, ...MID, over: 0 })
  })
  if (i === 0) {
    g.material('lamp', () => {
      for (const s of [-1, 1]) g.blob(s * 0.7, 0.85, L + 0.02, 0.18, 0.18, 0.08, 'white', { seg: 7, rough: 0 })
    })
    neon(g, '0', 0, 2.42, L + 0.05, 0.28, YELLOW, { w: 1.4 })
  }
  if (i === 2)
    for (const s of [-1, 1])
      tube(
        g,
        [
          [s * 0.9, 0.6, -L - 0.03],
          [s * 0.9, 1.2, -L - 0.03]
        ],
        PINK,
        { w: 2.4 }
      )
  if (i === 1) {
    g.path(
      [
        [-0.5, 2.75, -0.9],
        [0, 3.5, 0],
        [-0.5, 4.2, 0.9]
      ],
      OUT
    )
    g.path(
      [
        [0.5, 2.75, -0.9],
        [0, 3.5, 0],
        [0.5, 4.2, 0.9]
      ],
      OUT
    )
    g.line([-0.9, 4.2, 0.9], [0.9, 4.2, 0.9], { ...OUT, w: 2.2 })
  }
}
// ---- where they are at time t
const _p = {}
const place = (s, back = 0, o = {}) => {
  const w = road.at(s - back, 0, o).w
  return road.at(s - back, -w * 0.27, o)
}
const rail = (s, o = {}) => {
  const w = road.at(s, 0, o).w
  return road.at(s, 1.75 - w / 2, o)
}
const follow = (q, p, o) => {
  o.x = q.x - p.x
  o.y = q.y - p.y
  o.z = q.z - p.z
  o.yaw = q.yaw - p.yaw
  o.pitch = -q.pitch
}
/** On the right-hand side, keeping to the limit, whatever that is. Each works one shift, comes up through the road, and goes down again after it. */
export function drives(t, since, p, o) {
  const u = t - CLOCK,
    k = Math.min(SHIFTS - 1, Math.max(0, Math.floor(u / SHIFT)))
  if (k !== p.k) {
    // off duty: where nobody can see, meet or hear it
    o.x = 4000
    o.y = -60
    return
  }
  follow(place(p.s + u * p.v, 0, _p), p, o)
  const up = Math.min(1, (u - k * SHIFT) / 0.7)
  if (k > 0 && up < 1) o.y -= 3.2 * (1 - up) ** 2
  o.y += 0.03 * Math.abs(Math.sin(t * 5.3 + p.n))
}
export function trams(t, since, p, o) {
  follow(rail(TRAM.s0 + (t - 100) * TRAM.v - p.back, _p), p, o)
}
