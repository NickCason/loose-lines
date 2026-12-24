// A row of books that somebody has stood on end. Nobody has ever been able to leave such a row alone.
import { GOLD, pipe, puff, ring, turnery } from './parts.js'
import { on } from './place.js'
import { M } from './road.js'

/** Seconds from the first book to the bell. */
const RINGS = 2.75
export function codices(w) {
  const g = w.s,
    n = 20,
    s0 = M.back + 3,
    step = 2.45,
    fire = { x: on(w, s0 - 14)[0], z: on(w, s0 - 14)[2], r: 12, speed: 7, again: 16 },
    cols = ['red', 'blue', 'green', 'murrey', 'rose']
  // on the outside of the bend: they fall as fast as one can slide past them
  const gap = (s) => w.road.at(s, 0, {}).w / 2 + 4.6
  for (let i = 0; i < n; i++) {
    const s = s0 + i * step,
      p = on(w, s, gap(s)),
      q = on(w, s + step, gap(s + step)),
      yaw = Math.atan2(q[0] - p[0], q[2] - p[2]),
      h = 5.6 - (i % 3) * 0.6
    w.take(p[0], p[2], 2.4)
    w.stand(p[0], p[2], yaw, () => {
      const id = g.object({ kind: 'paper', name: 'CODEX', moving: true, solid: false, hp: 1e9, detail: 0 }, () => {
          const c = cols[i % cols.length],
            W = 3.6,
            t = 0.55
          for (const z of [t, -t]) g.box(0, 0, z, W, h, 0.16, c, { shard: 99, skip: 'none', pen: { w: 1.9, rank: 0 } })
          g.box(0.1, 0.12, 0, W - 0.35, h - 0.24, 2 * t - 0.1, 'white', { shard: 99, skip: 'none', lines: false })
          for (const z of [-0.3, 0, 0.3]) g.line([W / 2 - 0.05, 0.2, z], [W / 2 - 0.05, h - 0.2, z], { w: 1, rank: 2, over: 0 })
          pipe(
            g,
            [
              [-W / 2, 0, 0],
              [-W / 2, h, 0]
            ],
            [t + 0.1, t + 0.1],
            c,
            { seg: 8 }
          )
          g.material(GOLD, () => {
            for (const z of [t + 0.12])
              for (const [x, y] of [
                [-1.3, 0.5],
                [1.3, 0.5],
                [-1.3, h - 0.5],
                [1.3, h - 0.5],
                [0, h / 2]
              ])
                puff(g, ring(x, y, x ? 0.26 : 0.55, x ? 0.26 : 0.55, 8), 'white', {
                  z,
                  t: 0.07,
                  thin: true,
                  back: false,
                  line: !x,
                  pen: { w: 1.3, rank: 1 }
                })
          })
        }),
        o = g.xf([0, 0, 0]),
        foot = g.xf([0, 0, 0.62]),
        a = g.xf([1, 0, 0])
      w.mover(id, 'domino', {
        pivot: foot,
        p: { i, n: [a[0] - o[0], 0, a[2] - o[2]], last: i === n - 1 ? 1 : 0 },
        trigger: {
          ...fire,
          // the first knock, a clatter every fifth book, and then the bell
          ...(i === 0
            ? { sound: 'wood', pop: 'LIBRI CADUNT' }
            : i === n - 1
              ? { sound: 'toll', after: RINGS }
              : i % 5
                ? {}
                : { sound: 'wood', after: 0.5 + i * 0.105 })
        },
        hit: { r: 1.1, h: 3, hp: 5, kind: 'paper' },
        range: 170
      })
    })
  }
  // at the end of the row, a bell, which had been wondering when
  const s = s0 + n * step + 0.6,
    p = on(w, s, gap(s)),
    q = on(w, s + 1, gap(s + 1))
  w.take(p[0], p[2], 3)
  w.stand(p[0], p[2], Math.atan2(q[0] - p[0], q[2] - p[2]), () => {
    g.object({ kind: 'wood', hp: 6, name: 'CAMPANILE', solid: { w: 4.4, d: 1 }, detail: 0 }, () => {
      for (const x of [-2, 2])
        pipe(
          g,
          [
            [x, 0, 0],
            [x, 6.2, 0]
          ],
          [0.26, 0.2],
          'fur',
          { seg: 6 }
        )
      pipe(
        g,
        [
          [-2.5, 6.2, 0],
          [2.5, 6.2, 0]
        ],
        0.28,
        'fur',
        { seg: 6 }
      )
      puff(
        g,
        [
          [-2.9, 6.4],
          [2.9, 6.4],
          [0, 8.4]
        ],
        'red',
        { t: 0.5, pen: { w: 1.8, rank: 0 } }
      )
    })
    const o = g.xf([0, 0, 0]),
      a = g.xf([1, 0, 0])
    w.mover(
      g.object({ kind: 'bell', name: 'CAMPANA', moving: true, solid: false, hp: 1e9, detail: 0 }, () =>
        g.material(GOLD, () =>
          turnery(
            g,
            [
              [1.35, 2.7],
              [1.2, 3.0],
              [0.85, 3.9],
              [0.7, 5.0],
              [0.3, 5.6],
              [0.1, 6]
            ],
            'white',
            { seg: 12, rings: [0, 1], pen: { w: 1.7, rank: 0 } }
          )
        )
      ),
      'bell',
      { pivot: g.xf([0, 6, 0]), p: { n: [a[0] - o[0], 0, a[2] - o[2]], w: RINGS }, trigger: fire, range: 170 }
    )
  })
}
