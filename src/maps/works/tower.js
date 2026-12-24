// The cooling tower inside the long bend, and the sheet it stands on. On the last lap the compasses draw a perfect circle round it, and whatever has been cut out all the way round falls out of a page: down there is the desk.
import { TAU } from '../../core/math.js'
import { bounce, ease, GONE } from '../porto/turn.js'
import { bund } from './yard.js'
import { centre, ORANGE, vdim } from './marks.js'
import { puffs } from './machines.js'
import { coolingTower, dash, MID, OUT, polar, THIN, txt } from './parts.js'
import { CLOSED, TOWER } from './walk.js'

const { x: X, z: Z, r: R, high: H, desk: DESK } = TOWER,
  BASE = 24.5,
  /** The cut-out is good strong paper. (Any thinner, and the grain of the desk shows through: pen lines are drawn a little nearer than they are.) */
  THICK = 1.3,
  /** Where the cut-out slides to: away from the side that one sees first, coming down the ruler. */
  SLID = [14.4, 10.8]

// ---- how it falls. s: seconds since the circle was closed
/** It hangs there for a moment, gives a little, and goes. */
const drop = (s) => (s <= 0 ? 0 : 0.4 * ease(0, 0.12, s) + 17 * Math.max(0, s - 0.35) ** 2)
/** Seconds from the closed circle to the noise from below. */
export const LANDED = 0.35 + Math.sqrt((-DESK - 1.8) / 17)
const since = (t, M) => (M.cues.fall?.at >= 0 ? t - M.cues.fall.at - CLOSED : -1)
export const FALL = {
  /** The disc of paper comes down on the desk and slides on, half under the page. */
  slab: (t, _, p, o, M) => {
    const s = since(t, M)
    if (s <= 0) return
    const down = Math.min(drop(s), -DESK - THICK - 0.1),
      rest = s - LANDED,
      slide = 1 - Math.exp(-Math.max(0, rest + 0.12) * 3.2)
    o.y = -down + (rest > 0 ? bounce(rest, 3, 26, 0.35) : 0)
    o.x = SLID[0] * slide
    o.z = SLID[1] * slide
    o.yaw = 0.2 * ease(0.3, LANDED, s) + 0.45 * slide
  },
  /** The tower was never more than a drawing: it goes back into its own plan. */
  tower: (t, _, p, o, M) => {
    const d = drop(since(t, M))
    o.y = d > H + 18 ? GONE : -d
  },
  /** The steam has not noticed yet. */
  steam: (t, _, p, o, M) => {
    const s = since(t, M),
      k = ((t % p.T) + p.T) % p.T
    o.x = (p.dx * k) / p.T
    o.y = (p.dy * k) / p.T
    o.z = (p.dz * k) / p.T
    if (s > 2.3) o.y -= 24 * (s - 2.3) ** 2
    if (s > 4.4) o.y = GONE
  }
}

function desk(g) {
  const warm = { color: 1, rank: 0, over: 0.1 },
    r = g.r,
    /** A plank from x0 to x1, cut off where the page begins again. */
    edge = (z) => Math.sqrt(Math.max(0, (R + 3) ** 2 - z * z))
  g.at(X, DESK, Z, 0, () => {
    for (let z = -R - 2; z < R + 2; z += 6.5) {
      const e = Math.min(edge(z), edge(z + 6.5)) + 2.5
      g.quad([-e, 0, z + 6.5], [e, 0, z + 6.5], [e, 0, z], [-e, 0, z], 'wood', { shard: 9, tone: r.range(-0.12, 0.08) })
      g.line([-e, 0.05, z], [e, 0.05, z], { ...warm, w: 2.4 })
      for (let i = 0; i < 9; i++) {
        const a = r.range(-e, e - 16),
          v = z + r.range(0.8, 5.8),
          w = r.range(9, 20)
        g.path(
          [0, 0.25, 0.5, 0.75, 1].map((u) => [Math.min(e, a + u * w), 0.05, v + 0.35 * Math.sin(u * 5 + i)]),
          { ...warm, w: 1.1, rank: 1, over: 0 }
        )
      }
    }
    // somebody has had coffee here, for years
    for (const [x, z, q, a] of [
      [-13, -10, 8.4, 0.4],
      [-20, -3, 8.4, 2.6]
    ])
      for (const d of [0, 0.35, 0.6])
        g.circle([x, 0.09, z], q + d, { a0: a, a1: a + 5.6, closed: false, seg: 26, color: 1, w: 4.4 - d * 3, rank: 0, over: 0 })
    // and a paper clip, not to scale
    g.at(-5, 0.12, -22, 1.9, () =>
      g.path(
        [
          [-1.6, 0, 4],
          [-1.6, 0, -4],
          [-1, 0, -5.2],
          [0.6, 0, -5.4],
          [1.5, 0, -4.4],
          [1.5, 0, 5],
          [0.8, 0, 6.3],
          [-0.5, 0, 6.4],
          [-1, 0, 5.4],
          [-0.9, 0, -2.6],
          [-0.2, 0, -3.6],
          [0.7, 0, -2.8],
          [0.7, 0, 3.4]
        ],
        { w: 4.6, rank: 0, over: 0 }
      )
    )
  })
}
/** The edge of the paper, seen from the inside: a white cut, and the dark under the page. */
function hole(g) {
  g.at(X, 0, Z, 0, () => {
    const wall = (y0, y1, col, tone) =>
      g.lathe(
        [
          [R + 0.02, y1],
          [R + 0.02, y0]
        ],
        col,
        { seg: 48, lines: false, tone }
      )
    wall(-0.9, 0.05, 'white', -0.25)
    wall(-5, -0.9, 'deep', 0.4)
    wall(DESK, -5, 'deep', 0.75)
    g.circle([0, -0.9, 0], R, { seg: 48, ...MID, rank: 0, over: 0 })
    // what is left of the yard round it
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU,
        b = ((i + 1) / 48) * TAU
      g.quad(polar(R, a, 0.05), polar(R + 4.6, a, 0.05), polar(R + 4.6, b, 0.05), polar(R, b, 0.05), 'slate', { shard: 6 })
      if (i % 2) g.line(polar(R + 2.8, a, 0.08), polar(R + 4.4, a + 0.05, 0.08), THIN)
    }
  })
}
/** What it is when nobody is looking: a circle with a few circles in it. */
function slab(w) {
  const g = w.s
  g.at(X, 0, Z, 0, () => {
    const id = g.object({ kind: 'paper', hp: Infinity, solid: false, shade: false, name: 'base slab', detail: 0 }, () => {
      g.lathe(
        [
          [R - 0.02, -THICK],
          [R - 0.02, 0.06],
          [0.02, 0.06]
        ],
        'slate',
        { seg: 48, rings: [0, 1], pen: { ...MID, rank: 0 } }
      )
      const o = { seg: 40, rank: 0, over: 0.05 }
      for (const [q, pen] of [
        [BASE, { w: 3 }],
        [BASE - 0.7, { w: 1.4 }],
        [15.1, { w: 2.4 }],
        [13.6, { w: 1.6 }]
      ])
        g.circle([0, 0.1, 0], q, { ...o, ...pen })
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU
        for (const s of [-1, 1]) g.line(polar(BASE + 1.2, a, 0.1), polar(BASE - 1.4, a + s * 0.13, 0.1), { ...MID, rank: 0 })
      }
      g.at({ y: 0.12, pitch: -Math.PI / 2, yaw: -1.35 }, () => {
        centre(g, 0, 0, 27, { ...ORANGE, rank: 0, w: 2 })
        txt(g, 'COOLING TOWER', -9, 5.2, 0, 3, { rank: 0, w: 3.4 })
        txt(g, '(PLAN)', -9, 1.2, 0, 2.4, { rank: 0, w: 2.8 })
        txt(g, 'FLAT PACKED', -9, -5.6, 0, 2, { ...ORANGE, rank: 0, w: 2.6 })
      })
    })
    w.mover(id, 'slab', { pivot: [X, 0, Z], range: 420, wait: ['fall', CLOSED, CLOSED + 5] })
  })
}
function shell(w) {
  const g = w.s
  g.far(() =>
    g.at(X, 0, Z, 0, () => {
      const id = g.object({ kind: 'stone', hp: Infinity, solid: false, shade: false, name: 'cooling tower', detail: 0 }, () => {
        coolingTower(g, BASE, H, { seg: 26, rule: 26, legs: 20 })
        // the fire inside, behind the legs, and the basin
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU,
            b = ((i + 1) / 20) * TAU,
            A = polar(BASE - 2.6, a),
            B = polar(BASE - 2.6, b),
            q = (p, y) => [p[0], y, p[2]]
          g.material('lamp', () => g.quad(q(A, 0.5), q(B, 0.5), q(B, 4.6), q(A, 4.6), 'amber', { shard: 3 }))
          for (const y of [1.4, 2.4, 3.4]) g.line(q(A, y), q(B, y), { ...THIN, over: 0 })
        }
        for (let i = 0; i < 32; i++) {
          const a = (i / 32) * TAU,
            b = ((i + 1) / 32) * TAU
          g.quad(polar(26.6, a, 0), polar(26.6, b, 0), polar(26.6, b, 1.2), polar(26.6, a, 1.2), 'steel', { shard: 6 })
          g.line(polar(26.6, a, 1.2), polar(26.6, b, 1.2), { ...OUT, over: 0 })
        }
        for (let i = 0; i < 22; i++) {
          const a = 3.6 + i * 0.035,
            y = 1.2 + i * 0.3
          g.line(polar(BASE + 0.6 - i * 0.05, a, y), polar(BASE + 1.8 - i * 0.05, a, y), THIN)
        }
      })
      w.mover(id, 'tower', { pivot: [X, 0, Z], range: 420, wait: ['fall', CLOSED, CLOSED + 4] })
    })
  )
  g.far(() => {
    for (const q of [0, Math.PI / 2])
      puffs(w, X, H + 5, Z, { n: 4, r0: 7, r1: 14, d: [6, 10, 3], T: 4.6, yaw: 0.9 + q, range: 420, key: 'steam', o: { w: 1.8 } })
  })
}
export function tower(w) {
  const g = w.s
  hole(g)
  desk(g)
  slab(w)
  shell(w)
  // a low wall round the edge of the sheet that is left
  bund(
    w,
    [...Array(17).keys()].map((i) => {
      const p = polar(R + 2.2, (i / 16) * TAU)
      return [X + p[0], Z + p[2]]
    })
  )
  g.at(X, 0, Z, 0, () => {
    dash(g, [0, DESK, 0], [0, H + 16, 0], { ...ORANGE, w: 1.6, rank: 0 }, [7, 1.4, 1.4, 1.4])
    vdim(g, 0, H, -R - 6, '43 000', { size: 2.6, foot: [-R - 3, -16] })
  })
}
