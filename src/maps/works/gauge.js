// They measure you: a dimension line that keeps beside the car, with its speed on it, correct to one decimal.
import { GONE } from '../porto/turn.js'
import { ORANGE } from './marks.js'
import { step2 } from './moves.js'
import { F, txt } from './parts.js'
import { since } from './trail.js'

/** Where it is drawn, under the yard, until it is wanted. Its frame: x to the right of whoever drives behind it, z back toward them. */
const HOME = [40, -20, -40],
  SIZE = 0.72,
  /** Middle of each figure: hundreds, tens, ones, tenths. */
  SLOT = [-6.35, -5.75, -5.15, -4.3],
  SHELF = 1.35,
  AHEAD = -2.4
/** How long they keep at it, in seconds. */
const LASTS = 10.6

/** Place, direction and figures at time t, once for everybody who asks. */
function reading(t, M) {
  const S = (M.gauge ||= { t: NaN, on: false, x: 0, y: 0, z: 0, yaw: 0, n: [-1, -1, -1, -1] })
  if (S.t === t) return S
  S.t = t
  const s = since(t, M, 'measure', 0.15),
    c = M.me
  S.on = !!c && s >= 0 && s < LASTS
  if (!S.on) return S
  const v = Math.hypot(c.vx, c.vz),
    tenths = Math.round(v * 36)
  S.x = c.x
  S.y = c.y - 2.2 * (1 - step2(s, 8, 0.5)) - 3 * Math.max(0, s - LASTS + 0.3) * 4
  S.z = c.z
  S.yaw = (v > 3 ? Math.atan2(c.vx, c.vz) : c.yaw) + Math.PI
  S.n[0] = tenths >= 1000 ? Math.floor(tenths / 1000) % 10 : -1
  S.n[1] = tenths >= 100 ? Math.floor(tenths / 100) % 10 : -1
  S.n[2] = Math.floor(tenths / 10) % 10
  S.n[3] = tenths % 10
  return S
}
export const GAUGE = {
  /** slot and n: one figure in one place, there only while that is what it says. Without them: the line itself. */
  gauge: (t, _, p, o, M) => {
    const S = reading(t, M)
    if (!S.on || (p.n !== undefined && S.n[p.slot] !== p.n)) {
      o.y = GONE
      return
    }
    o.x = S.x - HOME[0]
    o.y = S.y - HOME[1]
    o.z = S.z - HOME[2]
    o.yaw = S.yaw
  }
}
export function gauge(w) {
  const g = w.s,
    pen = { ...ORANGE, w: 2.4, rank: 0, over: 0 },
    part = (p, draw) => {
      const id = g.object({ kind: 'paper', hp: Infinity, solid: false, moving: true, name: 'dimension', detail: 0 }, () => draw(g))
      w.mover(id, 'gauge', { pivot: HOME, always: true, wait: ['measure', 0.1, LASTS + 0.3], p })
    }
  g.at(...HOME, 0, () => {
    part({}, () => {
      const x = -2.7,
        y = 0.4
      for (const z of [-2.2, 2.2]) {
        g.line([-1.2, y, z], [x - 0.5, y, z], pen)
        // the arrowheads lie flat, one at each end of the car
        const d = Math.sign(z)
        g.path(
          [
            [x, y, z],
            [x - 0.2, y, z - d * 0.95],
            [x + 0.2, y, z - d * 0.95],
            [x, y, z]
          ],
          pen
        )
      }
      g.line([x, y, -2.2], [x, y, 2.2], pen)
      g.path(
        [
          [x, y, AHEAD + 0.6],
          [x - 0.25, SHELF, AHEAD],
          [-6.8, SHELF, AHEAD]
        ],
        pen
      )
      g.quad(
        [-6.85, SHELF, AHEAD - 0.05],
        [-2.7, SHELF, AHEAD - 0.05],
        [-2.7, SHELF + 1.1, AHEAD - 0.05],
        [-6.85, SHELF + 1.1, AHEAD - 0.05],
        'deep',
        {
          ...F,
          tone: 0.45
        }
      )
      txt(g, '.', -4.72, SHELF + 0.18, AHEAD, SIZE, { ...pen, w: 3.2 })
      txt(g, 'KM/H', -3.86, SHELF + 0.18, AHEAD, SIZE * 0.5, { ...pen, w: 1.9, align: 'l' })
    })
    SLOT.forEach((x, slot) => {
      for (let n = slot ? 0 : 1; n < (slot ? 10 : 4); n++)
        part({ slot, n }, () => txt(g, String(n), x, SHELF + 0.18, AHEAD, SIZE, { ...pen, w: 3 }))
    })
  })
}
