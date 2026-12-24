// The start, the siege of the hill, and what throws you over the gutter.
import { TAU } from '../../core/math.js'
import { GOLD, pipe, puff, ribbon, ring, sided, tent, turnery } from './parts.js'
import { posed, snail } from './beasts.js'
import { at, axes, troupe } from './place.js'
import { bezant, leafAt } from './vine.js'
import { M } from './road.js'
import { slab, through, turned } from './shapes.js'

const pen = { w: 2, rank: 0, over: 0 },
  STONE = { kind: 'stone', hp: Infinity, detail: 0 }

/** Incipit: here begins. On the back, for those who come round again: explicit, here ends. */
export function arch(w) {
  const g = w.s,
    p = w.road.at(M.start, 0, {}),
    W = p.w / 2 + 3.7
  w.onRoad(
    M.start,
    0,
    () => {
      for (const q of [-1, 1])
        g.at(q * (W + 0.6), -0.3, 0, 0, () => {
          // a pier: base, twisted shaft, a capital of leaves with a face on it
          g.object({ ...STONE, name: 'COLUMNA', solid: { w: 2.6, d: 2.6 } }, () => {
            sided(
              g,
              [
                [2.0, 0],
                [2.0, 0.9],
                [1.5, 1.5]
              ],
              'rose',
              8,
              { rings: [1, 2] }
            )
            const n = 8
            for (let i = 0; i < n; i++)
              turnery(
                g,
                [
                  [1.15, 1.5 + i * 1.05],
                  [1.15, 1.5 + (i + 1) * 1.05]
                ],
                i % 2 ? 'blue' : 'white',
                { seg: 10 }
              )
            for (const s of [0, 2.1, 4.2])
              g.path(
                Array.from({ length: 19 }, (_, i) => [Math.sin(s + i * 0.42) * 1.2, 1.5 + (i / 18) * 8.4, Math.cos(s + i * 0.42) * 1.2]),
                { w: 2.2, rank: 1, over: 0 }
              )
            g.material(GOLD, () => {
              turnery(
                g,
                [
                  [1.35, 9.8],
                  [1.35, 10.15]
                ],
                'white',
                { seg: 10 }
              )
              turnery(
                g,
                [
                  [1.35, 1.35],
                  [1.35, 1.65]
                ],
                'white',
                { seg: 10 }
              )
            })
            sided(
              g,
              [
                [1.2, 10.1],
                [1.9, 11.5],
                [2.1, 12.0]
              ],
              'green',
              8,
              { rings: [0, 1, 2] }
            )
          })
          for (const a of [0, 1.57, -1.57, 3.14])
            g.at({ x: Math.sin(a) * 1.55, y: 10.1, z: Math.cos(a) * 1.55, yaw: a }, () =>
              leafAt(g, 0, 0, Math.PI / 2, 1.9, 'gold', { kind: 'ivy', roll: 0, grow: false })
            )
        })
      // the arch itself: wedges of red and white, a rim of gold
      const R = W + 0.6,
        inner = through(
          [
            [-R + 1, 11.6],
            [-R + 0.9, 13.6],
            [-R * 0.66, 17.6],
            [-R * 0.3, 20.2],
            [0, 22]
          ],
          3
        ),
        outer = through(
          [
            [-R - 1.5, 11.6],
            [-R - 1.5, 14.2],
            [-R * 0.86, 19.4],
            [-R * 0.42, 23],
            [0, 25.6]
          ],
          3
        ),
        n = inner.length - 1
      g.object({ ...STONE, name: 'ARCUS', solid: false }, () => {
        for (const q of [-1, 1]) {
          for (let i = 0; i < n; i++) {
            const P = [inner[i], outer[i], outer[i + 1], inner[i + 1]].map(([x, y]) => [x * -q, y])
            slab(g, P, -0.9, 0.9, i % 2 ? 'red' : 'white', { pen: { w: 1.5, rank: 1 } })
          }
          g.material(GOLD, () => {
            pipe(
              g,
              inner.map(([x, y]) => [x * -q, y - 0.1, 0]),
              0.42,
              'white',
              { seg: 6, parts: 2 }
            )
            pipe(
              g,
              outer.map(([x, y]) => [x * -q, y + 0.1, 0]),
              0.5,
              'white',
              { seg: 6, parts: 2 }
            )
          })
        }
      })
      // crockets up both sides, and the sun and the moon for finials
      for (const q of [-1, 1])
        for (let i = 2; i < n; i += 2) {
          const [x, y] = outer[i],
            [a, b] = outer[i + 1] || outer[i],
            t = Math.atan2(b - y, (a - x) * -q)
          leafAt(g, x * -q, y + 0.3, t + q * 0.9, 2.3, i % 4 ? 'blue' : 'gold', { kind: 'acanthus', flip: q < 0, grow: i % 4 === 0 })
        }
      g.at(0, 26, 0, 0, () => {
        bezant(g, 0, 1.6, 1.5, { grow: false, whiskers: false })
        for (const a of [0.35, 1.05, 1.57, 2.09, 2.79])
          leafAt(g, 0, 1.4, a, 3.2, a > 1.5 && a < 1.6 ? 'red' : 'blue', { kind: 'drop', grow: false, z: -0.4 })
      })
      // the words
      g.at(0, 13.4, 1.5, 0, () => ribbon(g, 'incipit', { size: 2.3, wave: 0.18, both: false, hp: 1e9, ink: 'red' }))
      g.at(0, 13.4, -1.5, Math.PI, () => ribbon(g, 'explicit', { size: 2.3, wave: 0.18, both: false, hp: 1e9 }))
      // heralds: hares, who else
      for (const q of [-1, 1])
        g.at({ x: q * (R + 0.2), y: 11.8, z: 0.9, yaw: q * 0.5, scale: 2.3 }, () =>
          g.object({ kind: 'paper', solid: false, hp: 1e9, name: 'LEPUS' }, () => {
            posed(g, 'lepus', { 4: [-1.5, 0.3], 5: [-0.2, 0], 2: [-1.4, -0.2] })
          })
        )
    },
    { yaw: Math.PI }
  )
}
/** A trumpet with a banner on it, for whoever has a hand free. */
export const trumpet = (g, l = 1.3, c = 'red') => {
  g.material(GOLD, () =>
    pipe(
      g,
      [
        [0, 0, 0],
        [0, 0, l * 0.75],
        [0, 0, l * 0.9],
        [0, 0, l]
      ],
      [0.02, 0.028, 0.06, 0.13],
      'white',
      { seg: 7 }
    )
  )
  g.quad([0, -0.06, l * 0.3], [0, -0.06, l * 0.7], [0, -0.5, l * 0.7], [0, -0.5, l * 0.3], c, { shard: 9, both: true })
}

/** The engine beside the ramp. As you leave the ground it lets go: what it throws goes the same way as you, at the same speed, and looks across. */
export function trebuchet(w) {
  const g = w.s,
    lip = w.road.at(M.lip, 0, {}),
    s0 = M.lip - 17,
    d = -(w.road.at(s0, 0, {}).w / 2 + 7.5),
    p = w.road.at(s0, d, {}),
    y0 = w.ground(p.x, p.z) - 0.2,
    fire = { x: lip.x + Math.sin(-lip.yaw) * 0 - Math.sin(lip.yaw) * 30, z: lip.z - Math.cos(lip.yaw) * 30, r: 13, speed: 7, again: 9 }
  g.at({ x: p.x, y: y0, z: p.z, yaw: p.yaw }, () => {
    const H = 11.5
    // two trestles and the axle between them
    g.object({ kind: 'wood', hp: 13, drag: 0.2, name: 'MACHINA', solid: { w: 6, d: 9 }, detail: 0 }, () => {
      for (const q of [-1, 1]) {
        for (const z of [-5, 5])
          pipe(
            g,
            [
              [q * 2.6, 0, z],
              [q * 2.2, H, 0]
            ],
            [0.42, 0.34],
            'fur',
            { seg: 6 }
          )
        pipe(
          g,
          [
            [q * 2.6, 0.5, -6],
            [q * 2.6, 0.5, 6]
          ],
          0.42,
          'fur',
          { seg: 6 }
        )
        pipe(
          g,
          [
            [q * 2.45, 4.6, -3],
            [q * 2.45, 4.6, 3]
          ],
          0.3,
          'fur',
          { seg: 6 }
        )
        g.path(
          [
            [q * 2.6, 0.5, -5],
            [q * 2.4, 4.6, 2.9]
          ],
          { w: 2, rank: 1, over: 0 }
        )
      }
      for (const z of [-5.5, 5.5])
        pipe(
          g,
          [
            [-3, 0.5, z],
            [3, 0.5, z]
          ],
          0.36,
          'fur',
          { seg: 6 }
        )
      pipe(
        g,
        [
          [-3, H, 0],
          [3, H, 0]
        ],
        0.36,
        'grey',
        { seg: 7 }
      )
      for (const q of [-1, 1])
        for (const z of [-4.6, 4.6])
          g.at(q * 2.95, 0.9, z, Math.PI / 2, () => {
            puff(g, ring(0, 0, 0.95, 0.95, 12), 'red', { t: 0.14, thin: true, pen })
            for (let i = 0; i < 4; i++)
              g.line(
                [Math.cos(i * 0.785) * 0.8, Math.sin(i * 0.785) * 0.8, 0.17],
                [-Math.cos(i * 0.785) * 0.8, -Math.sin(i * 0.785) * 0.8, 0.17],
                { w: 1.6, rank: 1, over: 0 }
              )
          })
    })
    const A = axes(g),
      X = [A.x[0], 0, A.x[1]],
      pivot = g.xf([0, H, 0]),
      M0 = { moving: true, solid: false, hp: 1e9, detail: 0 }
    // the beam, at rest: its long end down and back, its short end up in front
    const lo = [0, 1.2, -14.5],
      hi = [0, H + 3.4, 4.8]
    w.mover(
      g.object({ kind: 'wood', name: 'MACHINA', ...M0 }, () => {
        const n = 7,
          P = (t) => lo.map((a, i) => a + (hi[i] - a) * t)
        for (let i = 0; i < n; i++)
          pipe(g, [P(i / n), P((i + 1) / n)], [0.26 + 0.05 * i, 0.31 + 0.05 * i], i % 2 ? 'white' : 'red', { seg: 7 })
        for (let i = 1; i < n; i++) g.circle(P(i / n), 0.36 + 0.05 * i, { axis: 'z', w: 1.8, rank: 1, over: 0, seg: 8 })
        // the spoon
        turnery(
          g,
          [
            [0.2, 0.2],
            [1.5, 0.7],
            [1.9, 1.5]
          ],
          'fur',
          { z: -15.2, seg: 9, rings: [2], pen }
        )
      }),
      'beam',
      { pivot, p: { n: X }, trigger: { ...fire, sound: 'trebuchet', pop: 'MITTE!' }, range: 240 }
    )
    // the weight: a box of stones, and it is not happy about the job
    w.mover(
      g.object({ kind: 'stone', name: 'PONDUS', ...M0 }, () =>
        g.at(0, H + 3.4, 4.8, 0, () => {
          g.box(0, -4.6, 0, 3.4, 3.4, 3.2, 'grey', { shard: 99, skip: 'none', pen })
          for (const q of [-1, 1]) g.line([q * 1.4, -1.2, 0], [0, 0, 0], { w: 2.4, rank: 0, over: 0 })
          for (const z of [1.62, -1.62]) {
            for (const q of [-1, 1])
              g.path(
                ring(q * 0.7, -2.6, 0.3, 0.36, 8)
                  .concat([[q * 0.7 + 0.3, -2.6]])
                  .map(([x, y]) => [x, y, z]),
                { w: 2.4, rank: 1, over: 0 }
              )
            g.path(
              [
                [-0.8, -3.9, z],
                [0, -3.55, z],
                [0.8, -3.9, z]
              ],
              { w: 2.6, rank: 1, over: 0 }
            )
          }
        })
      ),
      'weight',
      { pivot, p: { n: X, r: [A.z[0] * 4.8, 3.4, A.z[1] * 4.8] }, trigger: { ...fire }, range: 240 }
    )
    // the shot: a snail, who is enjoying it
    const to = w.road.at(M.land + 17, d + 1.5, {}),
      from = g.xf([0, 2.2, -15.2])
    g.at({ x: 0, y: 2.0, z: -15.2, yaw: -Math.PI / 2 }, () => {
      const T = troupe(w, 'COCHLEA VOLANS')
      snail(g, T.part, 1.05, { shell: 'blue', skin: 'orange' })
      T.move('flung', {
        p: {
          n: X,
          r: [from[0] - pivot[0], from[1] - pivot[1], from[2] - pivot[2]],
          to: [to.x - from[0], w.ground(to.x, to.z) - from[1] + 0.1, to.z - from[2]],
          crawl: [Math.sin(to.yaw), Math.cos(to.yaw)]
        },
        trigger: { ...fire },
        range: 260
      })
    })
  })
}
/** The spoon of a second engine lies in the right-hand lane, up the ramp. Whoever drives on to it is thrown, as the sign says: you will fly. */
export function spoon(w) {
  const g = w.s,
    s1 = M.lip - 0.8,
    L = 13,
    d = -4.7,
    a = w.road.at(s1 - L, d, {}),
    b = w.road.at(s1, d, {}),
    foot = [b.x, b.y + 0.1, b.z],
    yaw = Math.atan2(b.x - a.x, b.z - a.z),
    pitch = -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)),
    mid = w.road.at(s1 - 4.4, d, {})
  // drawn from the lip back down the ramp, lying on it: the bowl is where the wheels go
  g.at({ x: foot[0], y: foot[1], z: foot[2], yaw, pitch }, () => {
    const A = axes(g),
      id = g.object({ kind: 'wood', name: 'COCHLEAR', moving: true, solid: false, hp: 1e9, detail: 0 }, () => {
        const flat = (P, y) => P.map(([x, z]) => [x, y, z]),
          bowl = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU) * 2.2, -5 + Math.sin((i / 16) * TAU) * 3])
        for (let i = 0; i < 6; i++) {
          const z0 = -L + (i * (L - 7.6)) / 6,
            z1 = -L + ((i + 1) * (L - 7.6)) / 6
          g.quad([-0.7, 0.06, z1], [0.7, 0.06, z1], [0.7, 0.06, z0], [-0.7, 0.06, z0], i % 2 ? 'white' : 'red', { shard: 99, both: true })
        }
        g.face(flat([...bowl].reverse(), 0.07), 'fur', { shard: 99, both: true })
        g.face(
          flat(
            [...bowl].reverse().map(([x, z]) => [x * 0.78, -5 + (z + 5) * 0.8]),
            0.1
          ),
          'murrey',
          { shard: 99 }
        )
        for (const k of [1, 0.78])
          g.path(
            flat(
              bowl.map(([x, z]) => [x * k, -5 + (z + 5) * k]),
              0.12
            ),
            { closed: true, w: 2.2, rank: 0, over: 0 }
          )
        for (const x of [-0.7, 0.7]) g.line([x, 0.08, -L], [x, 0.08, -7.6], { w: 2, rank: 0, over: 0 })
        for (const z of [-0.6, -1.4]) g.line([-1.6, 0.08, z], [1.6, 0.08, z], { w: 2.6, rank: 0, over: 0 })
      })
    w.mover(id, 'spoon', {
      pivot: g.xf([0, 0, 0]),
      p: { n: [A.x[0], 0, A.x[1]] },
      trigger: {
        x: mid.x,
        z: mid.z,
        r: 3.1,
        speed: 9,
        again: 3.5,
        sound: 'cape',
        pop: 'VOLAS',
        score: 60,
        then: [{ after: 0.03, x: mid.x, z: mid.z, stomp: 2.2 }]
      },
      range: 190
    })
  })
  // the sign, beside the foot of the ramp
  const p = w.road.at(M.lip - 31, 0, {}),
    q = w.road.at(M.lip - 31, -(p.w / 2 + 4), {})
  w.stand(q.x, q.z, p.yaw + Math.PI + 0.12, () => {
    g.object({ kind: 'wood', hp: 3, name: 'PALUS', solid: { w: 6.6, d: 0.5, h: 3 } }, () => {
      for (const x of [-2.4, 2.4])
        pipe(
          g,
          [
            [x, 0, -0.2],
            [x, 3.6, -0.2]
          ],
          0.17,
          'fur',
          { seg: 5 }
        )
    })
    g.at(0, 3.4, 0, 0, () => ribbon(g, 'volabis', { size: 1.1, ink: 'red' }))
  })
}
/** Tents of the besiegers, ladders, a king who has come to watch. */
export function camp(w) {
  const g = w.s
  for (const [u, v, r, h, a, b, f] of [
    [-78, -120, 3.4, 7.4, 'red', 'white', 'blue'],
    [-88, -117.5, 2.6, 5.8, 'blue', 'white', 'red'],
    [-68, -122, 2.8, 6.2, 'green', 'white', 'red']
  ])
    at(w, u, v, u + 6, -98, () => tent(g, r, h, a, b, { flagCol: f }))
  for (const [u, v, k] of [
    [-60, -113, 'lepus'],
    [-56.5, -114.5, 'lepus'],
    [-64, -114, 'lepus'],
    [-73, -113, 'lepus'],
    [-52, -114, 'miles']
  ])
    w.person({ kind: k, x: -u, z: v, yaw: Math.atan2(u + 38, v < 0 ? -62 - v : 0), pose: 'work', scale: 1.9 + 0.5 * w.r() })
  // bolts, over your head, all day long
  for (const [i, u, v] of [
    [0, -60, -113],
    [1, -56.5, -114.5],
    [2, -64, -114],
    [3, -73, -113]
  ])
    at(w, u, v, -38, -62, () => {
      const id = g.object({ kind: 'wood', name: 'SAGITTA', moving: true, solid: false, hp: 1e9, detail: 1 }, () => {
        pipe(
          g,
          [
            [0, 2.4, 0],
            [0, 2.4, 1.7]
          ],
          [0.05, 0.05],
          'fur',
          { seg: 5 }
        )
        for (const a of [0, 1.57])
          puff(
            g,
            turned(
              [
                [0, 0],
                [0.22, 0.05],
                [0.22, 0.5],
                [0, 0.6]
              ],
              0
            ),
            'red',
            { t: 0.01, thin: true, line: false }
          )
        g.face(
          [
            [0, 2.52, 1.6],
            [0, 2.4, 2.05],
            [0, 2.28, 1.6]
          ],
          'grey',
          { both: true, shard: 9 }
        )
        g.line([0, 2.4, 0], [0, 2.4, 2], { w: 2, rank: 0, over: 0 })
      })
      const A = axes(g)
      w.mover(id, 'bolt', {
        p: { d: A.z, n: [A.x[0], 0, A.x[1]], L: Math.hypot(u + 38, v + 62) - 12, T: 5.2, ph: i * 1.37, up: 7 },
        range: 150
      })
    })
}
