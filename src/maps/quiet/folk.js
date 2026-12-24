// Travellers: a long robe, a hood, a staff that is taller than they are. They have come a long way and do not say from where.
import { TAU } from '../../core/math.js'
import { beside } from './canyon.js'
import { HAND } from './hand.js'
import { INNER, TABLE } from './land.js'
import { TRAIL } from './life.js'
import { LENGTH, M, MESA, START } from './road.js'

const PEN = { w: 1.2, rank: 1, over: 0, wob: 0.1 },
  FINE = { w: 0.9, rank: 2, over: 0, wob: 0.1 }
/** Bones as in src/people/figures.js: 0 trunk, 1 head, 2 3 left arm, 4 5 right arm, 7 9 feet, 10 the staff. look: { robe, hood, sash, top: what the staff ends in: 'ring' | 'lamp' | 'flag' } */
function draw(g, { robe, hood = robe, sash = 'coral', top = 'ring' }) {
  g.ink(PEN, () => {
    g.bone(0, () => {
      g.lathe(
        [
          [0.36, 0.05],
          [0.31, 0.4],
          [0.22, 0.95],
          [0.21, 1.25],
          [0.09, 1.46]
        ],
        robe,
        { seg: 9, rings: [0] }
      )
      for (const a of [-0.7, 0.2, 0.9])
        g.path(
          [
            [Math.sin(a) * 0.35, 0.08, Math.cos(a) * 0.35],
            [Math.sin(a) * 0.29, 0.5, Math.cos(a) * 0.29],
            [Math.sin(a) * 0.23, 0.86, Math.cos(a) * 0.23]
          ],
          FINE
        )
      g.lathe(
        [
          [0.235, 0.9],
          [0.232, 1]
        ],
        sash,
        { seg: 9, rings: [0, 1], pen: FINE }
      )
      // the end of a scarf
      g.quad([-0.07, 1.38, -0.17], [0.07, 1.38, -0.17], [0.11, 0.98, -0.42], [-0.09, 1, -0.46], sash, { both: true, shard: 9 })
    })
    g.bone(1, () => {
      g.lathe(
        [
          [0.16, 1.4],
          [0.185, 1.55],
          [0.15, 1.72],
          [0.05, 1.88],
          [0, 1.92]
        ],
        hood,
        { seg: 9, rings: [0], z: -0.01 }
      )
      const face = Array.from({ length: 9 }, (_, i) => [Math.sin((i / 9) * TAU) * 0.095, 1.585 + Math.cos((i / 9) * TAU) * 0.12, 0.178])
      g.face([...face].reverse(), 'plum', { shard: 9, both: true })
      for (const q of [-1, 1]) g.line([q * 0.035, 1.6, 0.185], [q * 0.035, 1.58, 0.185], { w: 1.6, rank: 2, over: 0, color: 5 })
    })
    for (const q of [1, -1]) {
      g.bone(q > 0 ? 2 : 4, () =>
        g.tube(
          [
            [q * 0.18, 1.36, 0],
            [q * 0.27, 1.1, 0.06]
          ],
          [0.075, 0.085],
          robe,
          { seg: 6, lines: 0 }
        )
      )
      g.bone(q > 0 ? 3 : 5, () =>
        g.tube(
          [
            [q * 0.27, 1.12, 0.06],
            [q * 0.28, 0.9, 0.16]
          ],
          [0.085, 0.1],
          robe,
          { seg: 6, lines: 0 }
        )
      )
      g.bone(q > 0 ? 7 : 9, () => g.box(q * 0.1, 0, 0.06, 0.1, 0.07, 0.24, 'plum', { shard: 9, lines: false }))
    }
    g.bone(10, () => {
      g.line([-0.29, 0.02, 0.2], [-0.29, 2.5, 0.16], { ...PEN, w: 2 })
      if (top === 'ring') g.circle([-0.29, 2.64, 0.16], 0.14, { ...PEN, axis: 'z', seg: 10 })
      else if (top === 'lamp') g.blob(-0.29, 2.62, 0.16, 0.12, 0.15, 0.12, 'saffron', { seg: 7, rough: 0 })
      else
        g.face(
          [
            [-0.29, 2.5, 0.16],
            [-0.29, 2.24, 0.16],
            [0.36, 2.34, 0.16]
          ],
          sash,
          { both: true, shard: 9 }
        )
    })
  })
}
const kind = (o) => ({ ...o, draw, name: 'traveller' })
export const FIGURES = {
  traveller: kind({ robe: 'bone' }),
  pilgrim: kind({ robe: 'ochre', sash: 'teal', top: 'lamp' }),
  elder: kind({ robe: 'teal', hood: 'turq', sash: 'saffron' }),
  child: kind({ robe: 'coral', sash: 'bone', top: 'flag' }),
  guide: kind({ robe: 'lilac', hood: 'mauve', sash: 'coral', top: 'flag' })
}

export function folk(w) {
  const { r } = w,
    look = (x, z, to) => Math.atan2(to.x - x, to.z - z),
    by = (s, side, gap, kind, pose = 'stand', scale = 1.25) => {
      const p = beside(s, side, gap),
        c = beside(s, 0, 0)
      w.person({ kind, x: p.x, z: p.z, yaw: look(p.x, p.z, c) + r.range(-0.3, 0.3), pose, scale })
    }
  // at the great door, and at the one beside it that nobody uses
  by(START - 3, 1, 9, 'elder')
  by(START + 1, 1, 11, 'child', 'wave', 0.9)
  by(START + 6, -1, 9.5, 'guide')
  by(START + 9, -1, 11.5, 'traveller')
  w.person({ kind: 'pilgrim', x: 66.5, z: 32, yaw: -0.9, scale: 1.25 })
  // one sits on the thumb of the hand, one stands under it
  const c = Math.cos(HAND.yaw),
    s = Math.sin(HAND.yaw),
    at = (x, z) => [HAND.x + x * c + z * s, HAND.z - x * s + z * c],
    [tx, tz] = at(-23.4, 10.2)
  w.person({ kind: 'traveller', x: tx, z: tz, y: w.ground(HAND.x, HAND.z) + 17.2, yaw: HAND.yaw, pose: 'sit', scale: 1.2 })
  const [ux, uz] = at(6, 9)
  w.person({ kind: 'elder', x: ux, z: uz, yaw: HAND.yaw, scale: 1.25 })
  // with the caravan, walking in its shade
  for (let i = 0; i < 6; i++) {
    const path = []
    for (let q = 0; q < TRAIL.length; q += 14) {
      const p = TRAIL.at(q + i * 37, i % 2 ? 3.4 : -3.6, {})
      path.push([p.x, p.z])
    }
    w.person({
      kind: ['guide', 'pilgrim', 'traveller', 'child', 'elder', 'traveller'][i],
      path,
      loop: true,
      speed: 1.35,
      scale: i === 3 ? 0.95 : 1.25
    })
  }
  // on the crests, where one sees them against the sky
  by(M.crest1 + 26, -1, 8, 'guide', 'wave')
  by(M.crest1 + 30, -1, 9.4, 'traveller')
  by(M.crest3 + 14, 1, 9, 'pilgrim')
  by(M.crest3 + 18, 1, 10.6, 'child', 'cheer', 0.95)
  by(M.crest3 + 20, 1, 12, 'elder')
  // in the canyon, in the shade, close to the wall
  by(M.canyon2 - 6, 1, 2.6, 'traveller')
  by(M.canyon2 - 3, 1, 3, 'guide')
  by(M.canyon4 - 14, 1, 2.8, 'pilgrim')
  // before the climb, and on the table of the mesa: they sit at the edge and look at the evening
  by(M.needles + 34, 1, 5, 'elder')
  by(M.needles + 38, 1, 6, 'traveller', 'wave')
  for (const [a, k] of [
    [1.9, 'pilgrim'],
    [2.06, 'child'],
    [2.2, 'guide'],
    [-2.2, 'elder']
  ])
    w.person({
      kind: k,
      x: MESA.x + Math.sin(a) * (INNER - 1),
      z: MESA.z + Math.cos(a) * (INNER - 1),
      y: TABLE + 0.1,
      yaw: a,
      pose: 'sit',
      scale: k === 'child' ? 0.95 : 1.25
    })
  // beside the bones they go on foot, one behind the other
  for (let i = 0; i < 4; i++) {
    const path = [0, 1, 2, 3, 4, 5].map((k) => {
      const p = beside(M.bones + 4 + k * 20 + i * 3, -1, 15 + (i % 2))
      return [p.x, p.z]
    })
    w.person({ kind: ['pilgrim', 'pilgrim', 'elder', 'traveller'][i], path, speed: 0.9, scale: 1.25 })
  }
  by(LENGTH - 62, -1, 13, 'guide', 'wave')
}
