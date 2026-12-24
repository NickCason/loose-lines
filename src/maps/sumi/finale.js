// What is only brought on for the last lap: the block that holds the seal, the river when somebody dives into it, a lamp for the night; and the dragon (giant.js).
import { TAU } from '../../core/math.js'
import { SEAL } from './flight.js'
import { giant, STONE } from './giant.js'
import { kana } from './kanji.js'
import { part } from './life.js'
import { AWAY } from './moves.js'

export function finale(w) {
  // what holds the seal: a block of black stone, cut on two sides, with red still on its lower edge
  part(w, 'stone', { X: [SEAL.x, SEAL.y + AWAY, SEAL.z] }, {}, (g) => stone(g, STONE.w, STONE.h), {
    kind: 'stone',
    name: 'seal',
    always: true
  })
  part(w, 'plume', { X: [41, -22 + AWAY, -45] }, {}, plume, { kind: 'water', name: 'river', always: true })
  giant(w)
}
/** At night there is a lamp behind the gold eye. (By day nobody would see it.) */
export function eyelight(w) {
  part(
    w,
    'eyelight',
    { X: [0, AWAY, 0] },
    {},
    (g) => g.material('lamp', () => g.blob(0, 0, 0, 0.62, 0.62, 0.62, 'gold', { seg: 8, rough: 0 })),
    {
      kind: 'glass',
      name: 'eye',
      always: true
    }
  )
}
function stone(g, W, H) {
  g.box(0, 2.2, 0, W, H - 2.2, W, 'ink', { shard: 6, tone: 0.93, pen: { w: 5, rank: 0 } })
  g.box(0, 0, 0, W + 0.3, 2.3, W + 0.3, 'red', { shard: 6, tone: -0.3, lines: false })
  for (const a of [0, 1, 2, 3])
    g.at(0, 0, 0, (a * TAU) / 4, () => {
      const z = W / 2
      for (let k = 0; k < 8; k++)
        g.line([-z - 0.15, 0.15 + k * 0.28, z + 0.2], [z + 0.15, 0.2 + k * 0.28, z + 0.2], {
          color: 1,
          w: 6,
          rank: 0,
          over: 0.05,
          wob: 0.5
        })
      // veins, and an edge that has been knocked against many things
      for (let k = 0; k < 3; k++) {
        const x = g.r.range(-z, z)
        g.path(
          [
            [x, H * 0.98, z + 0.06],
            [x + g.r.range(-2, 2), H * 0.6, z + 0.06],
            [x + g.r.range(-4, 4), H * g.r.range(0.2, 0.4), z + 0.06]
          ],
          { color: 5, w: g.r.range(1.2, 2.6), rank: 0, over: 0, wob: 1.6 }
        )
      }
      if (a % 2 === 0)
        for (const [x, word] of [
          [-W * 0.23, 'sumi'],
          [W * 0.23, 'toge']
        ])
          kana(g, word, 6.6, x, 2.5, z + 0.1, { color: 5, w: 6, rank: 0 })
    })
}
/** A crown of water, thrown up by something that dived in. Drawn at the height of the river. */
function plume(g) {
  const n = 11,
    at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = a + (TAU / n) * 0.92,
      h = g.r.range(9, 17),
      P = [at(a, 5, 0), at(b, 5, 0), at((a + b) / 2, 9.5, h)]
    g.face(P, i % 2 ? 'indigo' : 'paper', { shard: 4, both: true, tone: -0.1 })
    g.path([P[0], P[2], P[1]], { w: 4, rank: 0, over: 0.1 })
    for (let k = 0; k < 2; k++) {
      const q = g.r() * TAU,
        r = g.r.range(9, 14),
        y = g.r.range(6, 19)
      g.line(at(q, r, y), at(q, r + 0.6, y + g.r.range(0.8, 1.8)), { w: 5, rank: 0, over: 0 })
    }
  }
}
