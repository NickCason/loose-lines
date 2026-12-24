// The hill beside the start, which is not a snail. It says so on the sign. On the last lap it gets up.
import { hash2, lerp, TAU } from '../../core/math.js'
import { ball, cloth, DIAPER, GOLD, LAID, pipe, ribbon, tower, turnery, write } from './parts.js'
import { DEEP, HEADING, passes, STATION, THERE, TRAIL } from './moves.js'
import { M as ROAD } from './road.js'
import { posed, runner } from './beasts.js'
import { at, gather, troupe } from './place.js'
import { through } from './shapes.js'

const pen = { w: 2.2, rank: 0, over: 0 },
  fine = { w: 1.4, rank: 1, over: 0 }

export function warSnail(w) {
  const g = w.s,
    [bx, bz] = TRAIL[0],
    // drawn as it lies asleep: all but the top of it is under the ground
    y0 = w.ground(bx, bz) - 0.2 - DEEP,
    c0 = Math.cos(HEADING),
    s0 = Math.sin(HEADING),
    M = { moving: true, solid: false, hp: 1e9, detail: 0 },
    wake = { x: bx, z: bz, r: 76, lap: 'last', again: 176 },
    /** From the frame of the snail (its nose toward +Z) to the world, as it lies in its bed. */
    world = (x, y, z) => [bx + x * c0 + z * s0, y0 + y, bz + z * c0 - x * s0],
    X = [c0, 0, -s0],
    Z = [s0, 0, c0],
    road = w.road.at(ROAD.start + 60, 0, {})
  // what happens on the way: things fall over, colours run, the ground shakes at every pull
  const walk = [
    { after: 0.9, x: bx, z: bz, stomp: 0.7, soak: 34, shout: { text: 'COCHLEA', y: 3, size: 3.4, color: 1, x: road.x, z: road.z } },
    { after: 1.6, x: bx, z: bz, sound: 'snail' },
    { after: THERE - 0.2, x: STATION[0] * -1, z: STATION[1], stomp: 0.9, soak: 30, punch: 0.7 },
    { after: THERE + 0.6, x: STATION[0] * -1, z: STATION[1], sound: 'snail' }
  ]
  for (let m = 8; m < TRAIL.length - 4; m += 9) {
    const [x, z] = TRAIL[m],
      after = passes(m) - 0.5
    walk.push(
      { after, blast: { x, z, y: 2, r: 15, power: 20 }, x, z },
      { after: after + 0.4, x, z, soak: 24, ...(m % 2 ? { stomp: 0.4 } : {}) }
    )
  }
  const off = (x, y, z) => {
      const J = world(x, y, z)
      return [J[0] - bx, 0, J[2] - bz]
    },
    move = (ids, key, { j = null, trigger = {}, ...o } = {}) =>
      w.mover(ids, key, {
        pivot: j ? world(...j) : [bx, y0, bz],
        always: true,
        trigger: { ...wake, ...trigger },
        ...o,
        p: { ...o.p, j: j && off(...j) }
      })
  const body = (fn, o = {}) => g.object({ kind: 'cloth', name: 'COCHLEA', ...M, ...o }, fn)

  g.at({ x: bx, y: y0, z: bz, yaw: HEADING }, () => {
    // ---- the shell: a green hill, and a white road that winds up it on either side
    const [rx, ry, rz] = [12.6, 13.6, 15.6],
      [cy, cz] = [17, -2],
      hill = (r, a, q, e = 0) => [q * (rx * Math.sqrt(Math.max(0, 1 - r * r)) + e), cy + Math.sin(a) * r * ry, cz + Math.cos(a) * r * rz]
    move(
      body(
        () => {
          // cut off where the vault under it begins
          cloth(
            g,
            (u, v) => {
              const b = 2.06 * (1 - v),
                a = u * TAU
              return [Math.sin(b) * Math.sin(a) * rx, cy + Math.cos(b) * ry, cz + Math.sin(b) * Math.cos(a) * rz]
            },
            24,
            11,
            'green'
          )
          for (const q of [-1, 1]) {
            const P = Array.from({ length: 58 }, (_, i) => {
              const t = i / 57
              return hill(0.97 - 0.9 * t ** 0.85, -0.35 + t * TAU * 2.55, q, 0.05)
            })
            // (in pieces: where it would dip below the hill there is nothing)
            let run = []
            for (let i = 0; i <= P.length; i++) {
              if (i < P.length && P[i][1] > 11.6) {
                run.push(i)
                continue
              }
              if (run.length > 2) {
                pipe(
                  g,
                  run.map((j) => P[j]),
                  run.map((j) => 0.95 * (1 - (0.62 * j) / 57)),
                  'white',
                  { seg: 6, parts: 2 }
                )
                g.path(
                  run.map((j) => P[j]),
                  { w: 1.6, rank: 0, over: 0 }
                )
              }
              run = []
            }
            // grass, and stones by the wayside
            for (let i = 0; i < 26; i++) {
              const r = 0.15 + 0.8 * hash2(i, q + 5),
                a = hash2(i, q + 9) * TAU,
                [x, y, z] = hill(r, a, q, 0.12)
              if (y < 11.6) continue
              g.path(
                [
                  [x, y + 0.9, z - 0.35],
                  [x, y, z],
                  [x, y + 1.1, z],
                  [x, y, z],
                  [x, y + 0.8, z + 0.4]
                ],
                { w: 1.3, rank: 2, over: 0 }
              )
            }
          }
        },
        { kind: 'foliage' }
      ),
      'hill',
      { hit: { at: world(0, 1 + DEEP, cz), r: 13, h: 7, kind: 'foliage' }, trigger: { pop: 'COCHLEA EST', then: walk } } // (solid while it is a hill; once it stands, this is far over your head)
    )
    // small trees, like the ones that grow on hills in books, and sheep
    const stands = (x, z) => [x, cy + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - ((z - cz) / rz) ** 2)), z]
    for (const [i, x, z, h] of [
      [0, -6.5, -9, 5],
      [1, 7.4, 3.5, 4.4],
      [2, -8.6, 2, 5.4],
      [3, 5.5, -10.5, 4.8]
    ]) {
      const [a, b, c] = stands(x, z)
      move(
        body(
          () =>
            g.at(a, b - 0.4, c, 0, () => {
              pipe(
                g,
                [
                  [0, 0, 0],
                  [0.1, h * 0.55, 0]
                ],
                [0.32, 0.22],
                'fur',
                { seg: 5 }
              )
              ball(g, 0, h * 0.72, 0, h * 0.27, h * 0.33, h * 0.27, i % 2 ? 'leaf' : 'green', { seg: 9 })
              g.material(GOLD, () => {
                for (let k = 0; k < 7; k++)
                  ball(
                    g,
                    Math.sin(k * 0.9 + i) * h * 0.25,
                    h * (0.62 + 0.05 * (k % 4)),
                    Math.cos(k * 0.9 + i) * h * 0.25,
                    0.24,
                    0.24,
                    0.24,
                    'white',
                    { seg: 5 }
                  )
              })
            }),
          { kind: 'foliage' }
        ),
        'war',
        { p: { a: 0.03, n: Z } }
      )
    }
    for (const [i, x, z] of [
      [0, -9.4, -4],
      [1, 8.8, -3],
      [2, 9.8, 0.5],
      [3, -4.6, 7.4]
    ]) {
      const [a, b, c] = stands(x, z)
      g.at(a, b, c, i * 1.9, () => {
        const id = body(() => {
          ball(g, 0, 1.0, 0, 0.62, 0.62, 0.95, 'white', { seg: 8 })
          ball(g, 0, 1.3, 1.02, 0.28, 0.32, 0.36, 'dark', { seg: 6 })
          for (const [u, v] of [
            [-0.3, 0.5],
            [0.3, 0.5],
            [-0.3, -0.5],
            [0.3, -0.5]
          ])
            g.line([u, 0.5, v], [u, -0.1, v], { w: 3.4, rank: 0, over: 0 })
          for (let k = 0; k < 5; k++)
            g.circle([-0.62, 0.8 + (k % 2) * 0.35, -0.6 + k * 0.3], 0.17, { axis: 'x', seg: 6, w: 1.2, rank: 1, over: 0 })
        })
        move(id, 'aboard', { j: [a, b, c], p: { w: 0.15 + i * 0.08, h: 7 + i * 2, n: i % 2 ? X : Z } })
      })
    }
    // ---- the castle on top of it, and those who thought they were safe there
    const top = cy + ry - 1.1
    for (const [x, z, r, h, o] of [
      [0, -3.5, 3.1, 9, { roof: 'red', flagCol: 'blue', wall: 'stone', windows: 3 }],
      [-4.6, 0.6, 2.0, 6.2, { roof: 'blue', wall: 'rose' }],
      [4.5, 0.2, 2.0, 7.0, { roof: 'blue', wall: 'rose', flagCol: 'red' }],
      [0.4, 4.6, 1.7, 4.6, { top: 'crown', wall: 'stone', door: true }]
    ])
      move(
        gather(g, M, () => g.at(x, top - 1.2, z, 0, () => tower(g, r, h, { ...o, solid: false }))),
        'war',
        { p: { a: 0.035, n: Math.abs(x) > 1 ? Z : X }, j: [x, top, z] }
      )
    move(
      gather(g, M, () => {
        for (const [x, z, yaw, l] of [
          [-2.2, 2.7, 0.75, 5.4],
          [2.6, 2.6, -0.78, 5.2]
        ])
          g.at({ x, y: top - 0.9, z, yaw }, () =>
            g.object('stone', () => g.box(0, 0, 0, l, 3, 0.8, 'stone', { shard: 99, pen: { w: 1.5, rank: 0 } }))
          )
      }),
      'war',
      { p: { a: 0.02, n: X } }
    )
    g.at({ x: 0.4, y: top + 4.8, z: 4.6, scale: 2.1 }, () =>
      move(
        body(() => posed(g, 'rex', { 2: [-2.7, 0.35], 3: [-0.3, 0], 4: [-2.7, -0.35], 5: [-0.3, 0] })),
        'aboard',
        { j: [0.4, top + 4.8, 4.6], p: { w: 0.3, h: 5, n: X } }
      )
    )

    // ---- under the hill: a body like a gateway. Two skirts of flesh along the road, a vault between them
    const soft = (P) => through(P, 2),
      out = soft([
        [14.6, 0],
        [15.8, 4.5],
        [14, 9.8],
        [8.4, 13],
        [0, 14.2],
        [-8.4, 13],
        [-14, 9.8],
        [-15.8, 4.5],
        [-14.6, 0]
      ]),
      inn = soft([
        [-9.9, 0],
        [-9.8, 4.8],
        [-8.3, 8.2],
        [-4.4, 10],
        [0, 10.6],
        [4.4, 10],
        [8.3, 8.2],
        [9.8, 4.8],
        [9.9, 0]
      ]),
      nn = out.length - 1,
      z = (v) => 17 - 39 * v,
      k = (v) => 1 - 0.12 * v * v,
      wall = (P) => (u, v) => {
        const q = P[Math.round((1 - u) * nn)],
          s = k(v)
        return [q[0] * (0.96 + 0.04 * s), q[1] * s, z(v)]
      }
    move(
      body(() => {
        cloth(g, wall(out), nn, 6, 'fur')
        cloth(g, wall(inn), nn, 6, 'rose', { tone: 0.1 })
        for (const v of [0, 1])
          cloth(
            g,
            (u, t) => {
              const a = out[Math.round(u * nn)],
                b = inn[nn - Math.round(u * nn)],
                s = k(v),
                m = (i) => (a[i] + (b[i] - a[i]) * t) * (i ? s : 0.96 + 0.04 * s)
              return [m(0), m(1), z(v) + (v ? -1 : 1) * 1.6 * Math.sin(t * Math.PI)]
            },
            nn,
            3,
            'fur',
            { both: true, pen, lv: [0, 1] }
          )
        for (const q of [-1, 1]) {
          // the edge of the foot, crimped, and the tail in two tips that let the road out between them
          g.path(
            Array.from({ length: 25 }, (_, i) => [q * (15.2 + 0.5 * (i % 2)), 0.5 + 0.3 * (i % 2), 17 - i * 1.6]),
            { w: 2, rank: 1, over: 0 }
          )
          pipe(
            g,
            [
              [q * 12.2, 3.8, -17.4],
              [q * 12.2, 3.6, -18],
              [q * 12.4, 2.6, -23],
              [q * 12.8, 1.2, -27],
              [q * 13.4, 0.2, -30]
            ],
            [0.4, 4.2, 2.9, 1.5, 0.3],
            'fur',
            { seg: 8 }
          )
        }
        for (let i = 1; i < 6; i++)
          g.path(
            inn.map(([x, y]) => [x * 0.985, y * 0.985 * k(i / 6), z(i / 6)]),
            { w: 1.4, rank: 1, over: 0 }
          )
      }),
      'war',
      { hit: { at: world(12.6, 2, 15.4), to: world(12.6, 2, -15), r: 3.1, h: 9, slip: 9, kind: 'cloth' } }
    )
    // the other skirt can be touched as well
    move(
      body(() => g.at(-12.6, 0, 0, 0, () => g.quad([-0.1, 0.2, 0], [0.1, 0.2, 0], [0.1, 0.4, 0], [-0.1, 0.4, 0], 'fur', { shard: 9 }))),
      'war',
      { hit: { at: world(-12.6, 2, 15.4), to: world(-12.6, 2, -15), r: 3.1, h: 9, slip: 9, kind: 'cloth' } }
    )
    // ---- dressed for war: a chequered coat with a fringe of gold
    for (const q of [-1, 1])
      move(
        body(() => {
          const P =
            q > 0
              ? [
                  [16.4, 1.6],
                  [16.7, 4.8],
                  [14.8, 10.2],
                  [8.8, 13.7]
                ]
              : [
                  [-8.8, 13.7],
                  [-14.8, 10.2],
                  [-16.7, 4.8],
                  [-16.4, 1.6]
                ]
          g.material(DIAPER, () =>
            cloth(g, (u, v) => [P[Math.round(u * 3)][0], P[Math.round(u * 3)][1], 13 - 29 * v], 3, 5, 'red', {
              both: true,
              pen,
              lu: [0, 1],
              lv: [0, 1]
            })
          )
          g.material(GOLD, () => {
            for (let i = 0; i < 10; i++) ball(g, q * 16.5, 1.1, 12 - i * 3, 0.62, 0.8, 0.62, 'white', { seg: 7 })
          })
        }),
        'war',
        { p: { a: 0.012, n: Z } }
      )
    // the motto over the gate, and a word of advice for whoever comes flying in
    move(
      gather(g, M, () => {
        g.at(0, 11.6, 22.6, 0, () => ribbon(g, 'festina lente', { size: 1.6, wave: 0.2, both: false }))
        g.at(0, 8.6, -4, 0, () => ribbon(g, 'cave caput', { size: 0.9, wave: 0.3, both: false, ink: 'red' }))
      }),
      'war'
    )

    // ---- the head, which has seen everything
    const J = [0, 12, 12],
      // the neck comes out over the gate, not into it: [height, forward, radius]
      NECK = [
        [15, 7, 3],
        [18.4, 12.5, 7],
        [20.4, 19, 7],
        [23.6, 23, 6.6]
      ],
      /** A place on its skin: t joints along, and round by angle a from the side (q: left or right) to the throat. */
      throat = (t, a, q) => {
        const i = Math.min(2, Math.floor(t)),
          [y, z, r] = [0, 1, 2].map((k) => lerp(NECK[i][k], NECK[i + 1][k], t - i)),
          rise = Math.atan2(NECK[i + 1][0] - NECK[i][0], NECK[i + 1][1] - NECK[i][1]),
          out = Math.sin(a) * r * 1.01
        return [q * Math.cos(a) * r * 1.01, y - Math.cos(rise) * out, z + Math.sin(rise) * out]
      }
    move(
      body(() => {
        pipe(
          g,
          NECK.map(([y, z]) => [0, y, z]),
          NECK.map((q) => q[2]),
          'fur',
          { seg: 12, parts: 1 }
        )
        ball(g, 0, 25.6, 24, 8.4, 7.4, 8, 'fur', { seg: 16 })
        // the muzzle: a smile of great patience, drawn on the front of an egg
        const E = [6.7, 5.0, 4.9],
          on = (x, y, e = 0.12) => [x, 22 + y, 30.2 + E[2] * Math.sqrt(Math.max(0, 1 - (x / E[0]) ** 2 - (y / E[1]) ** 2)) + e]
        ball(g, 0, 22, 30.2, ...E, 'buff', { seg: 16 })
        const smile = Array.from({ length: 13 }, (_, i) => {
          const x = (i / 12 - 0.5) * 10.6
          return on(x, -2.3 + 3.5 * Math.abs(x / 5.3) ** 1.7)
        })
        pipe(
          g,
          smile,
          smile.map((_, i) => 0.12 + 0.34 * Math.sin((i / 12) * Math.PI)),
          'dark',
          { seg: 5 }
        )
        g.path([on(-1.9, -3.5), on(0, -3.8), on(1.9, -3.5)], fine)
        for (const q of [-1, 1]) {
          ball(g, ...on(q * 4.7, 0.6, -0.1), 1.35, 1.0, 0.6, 'rose', { seg: 9 })
          ball(g, ...on(q * 1.2, 2.5, -0.1), 0.34, 0.5, 0.3, 'dark', { seg: 6 })
          g.path([on(q * 5.0, 2.2), on(q * 5.7, 1.3), on(q * 5.7, 0.3)], pen)
          for (let i = 0; i < 4; i++)
            g.path([on(q * (2.6 + i * 0.6), 1.4 + (i % 2) * 0.5), on(q * (2.7 + i * 0.6), 1.3 + (i % 2) * 0.5)], { w: 4, rank: 1, over: 0 })
          // folds in the neck
          for (let i = 0; i < 4; i++)
            g.path(
              [-0.3, 0.1, 0.5, 0.9].map((a) => throat(1.3 + i * 0.4, a, q)),
              fine
            )
        }
        // a helmet that was made for a horse
        turnery(
          g,
          [
            [8.7, 27.4],
            [8.2, 30.4],
            [5.6, 32.6],
            [0, 33.6]
          ],
          'grey',
          { seg: 14, z: 23.6, rings: [0], pen }
        )
        g.material(GOLD, () => {
          turnery(
            g,
            [
              [9.0, 27.0],
              [8.9, 28.1]
            ],
            'white',
            { seg: 14, z: 23.6 }
          )
          ball(g, 0, 34, 23.6, 1, 1, 1, 'white', { seg: 8 })
        })
        pipe(
          g,
          [
            [0, 34, 23.4],
            [0, 38.5, 21],
            [0, 40, 16],
            [0, 37, 10.5],
            [0, 33.5, 9]
          ],
          [0.5, 1.5, 2.2, 1.6, 0.2],
          'red',
          { seg: 8, parts: 2 }
        )
        for (let i = 0; i < 6; i++)
          g.path(
            [
              [0, 35 + i * 0.7, 22.6 - i * 2.2],
              [1.7, 37.6 + i * 0.4, 21 - i * 2.4],
              [1.2, 40 - i * 0.6, 19.4 - i * 2.4]
            ],
            fine
          )
      }),
      'warhead',
      { j: J, p: { wait: 0.28, n: X, deep: 36 } }
    )
    for (const [q, wait] of [
      [-1, 0.05],
      [1, 0.16]
    ])
      move(
        body(() => {
          pipe(
            g,
            [
              [q * 3.6, 30, 24],
              [q * 4.6, 34.5, 26.4],
              [q * 6.2, 38.6, 27.8],
              [q * 7, 41, 28.4]
            ],
            [1.7, 1.45, 1.2, 1.25],
            'fur',
            { seg: 9 }
          )
          const e = [q * 7.2, 43.4, 28.8]
          ball(g, ...e, 3.3, 3.3, 3.3, 'white', { seg: 14 })
          g.material(GOLD, () => ball(g, e[0], e[1] - 0.2, e[2] + 1.55, 2.05, 2.05, 1.95, 'white', { seg: 12 }))
          ball(g, e[0], e[1] - 0.2, e[2] + 2.3, 1.35, 1.45, 1.5, 'dark', { seg: 10 })
          ball(g, e[0] + 0.5, e[1] + 0.6, e[2] + 3.55, 0.36, 0.36, 0.3, 'white', { seg: 5 })
          // lids at half mast
          g.at({ x: e[0], y: e[1], z: e[2], pitch: 0.42 }, () =>
            turnery(
              g,
              [
                [3.55, 0.1],
                [3.3, 1.3],
                [2.2, 2.75],
                [0, 3.5]
              ],
              'fur',
              { seg: 14, rings: [0], pen }
            )
          )
        }),
        'horn',
        { j: [q * 3.6, 29.5, 24], p: { wait, n: X, q, deep: 58, hub: off(...J) } }
      )
    // ---- the carpet it rolls out for whoever has come this far: to jump from
    const len = 12,
      foot = 30.5,
      climb = (s) => (s < 0.5 ? s * s : s - 0.25) / 0.75
    move(
      body(() => {
        for (const [a, b, c, e] of [
          [-7.5, 7.5, 'red', 0],
          [-7.6, -6.7, 'gold', 0.03],
          [6.7, 7.6, 'gold', 0.03]
        ])
          g.material(c === 'gold' ? LAID : 0, () =>
            cloth(g, (u, v) => [a + (b - a) * u, 0.24 + e + 1.5 * climb(v), foot - len * v], 2, 8, c === 'gold' ? 'white' : c, {
              both: true,
              pen,
              lu: [0, 1],
              lv: [0, 1]
            })
          )
      }),
      'tongue',
      { p: { long: 16 }, trigger: { ramp: { x: 0, z: 0, yaw: 0, len, w: 15, rise: 1.5, after: THERE + 0.2, life: 100, look: 'none' } } }
    )
    // the ramp under it does not travel: it is where the carpet will be
    const E = TRAIL[TRAIL.length - 1],
      R = w.movers[w.movers.length - 1].trigger.ramp
    R.x = E[0] + Math.sin(E[2]) * foot
    R.z = E[1] + Math.cos(E[2]) * foot
    R.yaw = E[2] + Math.PI
  })

  // ---- what it leaves on the page: two bands of gold
  for (let m = 4; m < TRAIL.length - 26; m += 9) {
    const a = TRAIL[m],
      b = TRAIL[Math.min(TRAIL.length - 1, m + 9)]
    g.at(a[0], w.ground(a[0], a[1]), a[1], 0, () => {
      const id = g.object({ kind: 'cloth', name: 'MUCUS', ...M }, () =>
        g.material(LAID, () => {
          for (const q of [-1, 1])
            for (const [lo, hi] of [[9.6, 15.4]]) {
              const P = [
                [a, lo],
                [a, hi],
                [b, hi],
                [b, lo]
              ].map(([p, d]) => {
                const x = p[0] + Math.cos(p[2]) * d * q,
                  z = p[1] - Math.sin(p[2]) * d * q,
                  n = w.road.nearest(x, z, -1, {}),
                  y = Math.abs(n.d) < n.w / 2 + 1 && n.dist < n.w ? n.y : w.ground(x, z)
                return [x - a[0], y - w.ground(a[0], a[1]) + 0.1, z - a[1]]
              })
              g.quad(...(q > 0 ? P : [P[1], P[0], P[3], P[2]]), 'white', { shard: 99, both: true })
            }
        })
      )
      w.mover(id, 'slime', { p: { at: passes(m + 24) }, trigger: { ...wake }, always: true })
    })
  }
  // where the hill was
  g.at({ x: bx, y: y0 + DEEP + 0.32, z: bz, yaw: Math.PI, pitch: -Math.PI / 2 }, () =>
    g.object({ kind: 'paper', solid: false, hp: 1e9 }, () => write(g, 'abiit', 0, -3, 0, 7.5))
  )
}

/** What stands round the hill on the first two laps: the sign, and an army of hares with ladders. */
export function besiegers(w) {
  const g = w.s,
    [bx, bz] = TRAIL[0],
    wake = { x: bx, z: bz, r: 76, lap: 'last', again: 176 }
  at(w, -47, -80, -100, -99, () => {
    const id = gather(g, { moving: true, solid: false, hp: 1e9 }, () => {
      g.object({ kind: 'wood' }, () => {
        for (const q of [-7.5, 7.5])
          pipe(
            g,
            [
              [q, 0, -0.5],
              [q * 1.02, 6.6, -0.5]
            ],
            [0.3, 0.24],
            'fur',
            { seg: 6 }
          )
      })
      g.at(0, 4.8, 0, 0, () => ribbon(g, 'hic mons non est cochlea', { size: 1.35, wave: 0.25 }))
    })
    const o = g.xf([0, 0, 0]),
      a = g.xf([1, 0, 0])
    w.mover(id, 'topple', { p: { a: 0.35, n: [a[0] - o[0], 0, a[2] - o[2]] }, trigger: { ...wake, sound: 'creak', after: 0.4 }, pivot: o })
    // whoever wrote it is man enough to say so: we were wrong
    g.at(0, 0, -1.6, 0, () => {
      const back = gather(g, { moving: true, solid: false, hp: 1e9 }, () => {
        g.object({ kind: 'wood' }, () =>
          pipe(
            g,
            [
              [0, 0, -0.5],
              [0, 5.4, -0.5]
            ],
            0.3,
            'fur',
            { seg: 6 }
          )
        )
        g.at(0, 5.6, 0, 0, () => ribbon(g, 'erravimus', { size: 1.6, wave: 0.25, ink: 'red' }))
      })
      w.mover(back, 'popup', { p: { a: 0.75, h: 9 }, trigger: { ...wake }, pivot: g.xf([0, 0, 0]) })
    })
  })
  // on the second lap somebody has a look: one eye, over the edge of the hill
  at(w, -57, -66, -90, -98, () => {
    const f = w.road.at(8, 0, {}),
      id = g.object({ kind: 'cloth', name: 'OCULUS', moving: true, solid: false, hp: 1e9, detail: 0 }, () => {
        pipe(
          g,
          [
            [0, -4, 0],
            [0.3, 2, 0],
            [0, 6.4, 0.3]
          ],
          [1.5, 1.2, 1.1],
          'fur',
          { seg: 9 }
        )
        ball(g, 0, 8.4, 0.6, 2.6, 2.6, 2.6, 'white', { seg: 13 })
        g.material(LAID, () => ball(g, 0, 8.3, 1.9, 1.6, 1.6, 1.5, 'white', { seg: 11 }))
        ball(g, 0, 8.3, 2.5, 1.05, 1.15, 1.15, 'dark', { seg: 9 })
        g.at({ y: 8.4, z: 0.6, pitch: 0.3 }, () =>
          turnery(
            g,
            [
              [2.8, 0.1],
              [2.55, 1.1],
              [1.7, 2.2],
              [0, 2.75]
            ],
            'fur',
            { seg: 13, rings: [0], pen }
          )
        )
      })
    w.mover(id, 'peep', { p: { h: 14 }, trigger: { x: f.x, z: f.z, r: 14, lap: 2, again: 90, sound: 'snail', after: 0.5 }, range: 200 })
  })
  // hares: they were about to storm it
  for (const [i, u, v, tu, tv] of [
    [0, -58, -70, 0, -30],
    [1, -64, -64, -80, -20],
    [2, -36, -78, 20, -60],
    [3, -26, -72, 30, -40],
    [4, -62, -76, -120, -72],
    [5, -46, -80, 10, -74]
  ]) {
    const d = Math.hypot(tu - u, tv - v),
      dx = -(tu - u) / d,
      dz = (tv - v) / d
    // drawn from the side, running toward +X of its own frame
    w.stand(-u, v, Math.atan2(dx, dz) - Math.PI / 2, () => {
      const T = troupe(w, 'LEPUS')
      runner(g, T.part, 1.5, { fur: i % 2 ? 'grey' : 'fur' })
      T.move('flee', {
        p: { w: 0.3 + i * 0.13, v: 15 + (i % 3) * 3, d: [dx, dz], L: d },
        trigger: { ...wake },
        hit: { r: 1.2, h: 2.2, hp: 3, kind: 'cloth' }
      })
    })
  }
}
