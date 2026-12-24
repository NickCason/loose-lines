// Who is standing about, what they say, and the small business of every panel. Balloons hang where a car can reach them.
import { TAU } from '../../core/math.js'
import { balloon, black, BOTH, caption, card, disc, fat, flat, letters, mv, rect } from './brush.js'
import { CONE } from './land.js'
import { mix, CYAN, GREEN, NAVY, ORANGE, RED, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'

/** Somebody speaks: a balloon beside the road, turned to whoever is coming. gap: metres from the edge of the road to its middle, up: how high its foot hangs; the tail points to the speaker (tail, in metres to the right and up). */
function says(w, s, side, gap, up, lines, h = 0.8, { tail = [0, -1.8], kind = 'say', turn = 0.35 } = {}) {
  const p = w.road.at(s, side * (w.road.at(s, 0, {}).w / 2 + gap), {})
  w.s.at(p.x, w.ground(p.x, p.z) + up, p.z, p.yaw + Math.PI + side * turn, () => {
    w.s.object(
      {
        kind: 'paper',
        hp: 1,
        drag: 0.008,
        name: 'BALLOON',
        score: 35,
        detail: 0,
        solid: { w: 3.4, d: 0.5, h: 2.6, y: -Math.min(up - 0.1, 1.2), x: 0, z: 0 }
      },
      () => balloon(w.s, lines, h, { tail, kind })
    )
  })
}
export function people(w) {
  const g = w.s,
    r = w.r.fork('people'),
    spot = (s, d) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.z]
    },
    crowd = (s, side, gap, n, kinds, o = {}) => {
      const e = w.road.at(s, 0, {}).w / 2,
        [x, z] = spot(s, side * (e + gap))
      w.crowd({ x, z, r: o.r || 3, n, kinds, look: spot(s, 0), gap: 1.3, ...o })
    },
    town = ['gent', 'lady', 'reader', 'kid', 'gent', 'lady']
  // ---- the bank
  for (const s of [8, 26, 46, 64, 84, 98]) {
    crowd(s, 1, 3.6, 3, town, { r: 2.6 })
    if (s < 70) crowd(s + 4, -1, 4, 3, town, { r: 3 })
  }
  crowd(136, -1, 5, 5, ['henchman'], { r: 4, pose: 'work' })
  crowd(147, -1, 6, 3, ['henchman'], { r: 3, pose: 'cheer' })
  crowd(126, -1, 6, 2, ['guard'], { r: 2, pose: 'wave' })
  says(w, 78, -1, 3.2, 2.3, ['WHAT DID WE MISS?'], 0.72, { tail: [-0.4, -1.6] })
  says(w, 112, 1, 2.4, 2.2, ['IS THIS', 'THE QUEUE?'], 0.8, { tail: [0.8, -1.6] })
  says(w, 127, -1, 2.2, 2.6, ['STOP! OR', "I'LL FILL IN", 'A FORM!'], 0.74, { tail: [1, -1.8], kind: 'shout' })
  // the sack race
  // ---- the harbour
  crowd(M.pier + 22, -1, 5.4, 6, ['picketer', 'dental'], { r: 4 })
  crowd(M.pier + 6, -1, 4.6, 3, ['picketer', 'dental'], { r: 2.6, pose: 'cheer' })
  for (const [a, b, k] of [
    [M.pier + 2, M.pier + 32, 5.2],
    [M.pier + 32, M.pier + 4, 6.6]
  ]) {
    const P = (s) => spot(s, -(8.6 + k))
    w.person({ kind: 'dental', path: [P(a), P((a + b) / 2), P(b)], speed: 1.1 })
    w.person({ kind: 'picketer', path: [P(b), P((a + b) / 2), P(a)], speed: 0.9 })
  }
  says(w, M.pier + 8, -1, 2.6, 2.4, ['ON STRIKE!', 'WE WANT LINES'], 0.8, { tail: [1.2, -1.8], kind: 'shout' })
  crowd(200, 1, 4, 3, ['henchman'], { pose: 'work' })
  crowd(258, -1, 5, 3, ['henchman', 'lady'], { r: 3 })
  says(w, 214, -1, 2.4, 2.3, ['MIND THE DOOM.'], 0.84, { tail: [0.6, -1.6] })
  crowd(M.swing + 17, 1, 4.6, 4, ['sidekick', 'reader', 'kid'], { r: 3 })
  says(w, M.swing + 13, 1, 3, 2.3, ['WHAT LAIR?'], 0.95, { tail: [-0.5, -1.6] })
  // ---- the museum
  crowd(M.hall + 12, -1, 5, 1, ['guard'], { r: 0.5, pose: 'sit' })
  crowd(M.gallery + 12, -1, 6, 2, ['lint'], { r: 2, pose: 'wave' })
  crowd(M.hall2 + 12, 1, 6, 3, ['guard'], { r: 3, pose: 'cheer' })
  {
    // a librarian's voice, if they had one. Out of everybody's way: it has to be up when the armour comes down
    const [x, z] = spot(M.gallery + 15, 10)
    w.s.at(x, 3.2, z, w.road.at(M.gallery + 15, 0, {}).yaw + Math.PI - 0.25, () =>
      g.object({ kind: 'paper', toss: true, name: 'SILENCE' }, () => balloon(g, ['SHHHHH!'], 1.25, { tail: [-1.4, -1.4], kind: 'shout' }))
    )
  }
  // ---- the volcano
  crowd(M.foot + 15, -1, 5.5, 2, ['sidekick'], { r: 1.6, pose: 'wave' })
  says(w, M.foot + 13, -1, 2.6, 2.3, ['PARCEL FOR A', 'MR. DOOM?'], 0.8, { tail: [-1, -1.8] })
  crowd(M.volcano + 30, 1, 6, 4, ['henchman'], { r: 3, pose: 'cheer' })
  crowd(M.volcano + 66, 1, 6, 4, ['henchman', 'picketer'], { r: 3 })
  says(w, M.volcano + 62, 1, 3, 2.4, ['MY MUM THINKS', 'I SELL SHOES.'], 0.8, { tail: [0.6, -1.8] })
  crowd(M.rim + 12, -1, 5, 3, ['henchman'], { r: 2.4, pose: 'wave' })
  // ---- the rooftops: heroes, off duty
  {
    const [x, z] = at(-134, -116)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      w.person({
        kind: ['tuesday', 'lint', 'sidekick', 'tuesday', 'lint'][i % 5],
        x: x + Math.sin(a) * 3.6,
        z: z + Math.cos(a) * 3.6,
        yaw: a + Math.PI,
        pose: i === 3 ? 'stand' : 'sit'
      })
    }
    w.stand(x, z, 2.4, () =>
      g.object({ kind: 'paper', hp: 1, solid: false, name: 'BALLOON', detail: 0 }, () =>
        g.at(2, 3, 0, 0, () => balloon(g, ['MY NAME IS TUESDAY', 'AND I WEAR A CAPE.'], 0.82, { tail: [-2.6, -1.4] }))
      )
    )
    w.stand(x, z, 2.4, () =>
      g.object({ kind: 'paper', hp: 1, solid: false, name: 'BALLOON', detail: 0 }, () =>
        g.at(-5, 1.9, 1, 0, () => balloon(g, ['HI, TUESDAY.'], 0.7, { tail: [1.6, -0.8] }))
      )
    )
  }
  crowd(M.slope + 26, 1, 4, 3, ['lint', 'tuesday', 'sidekick'], { r: 2 })
  says(w, M.slope + 24, 1, 2.6, 2.3, ['MINE SHRANK.'], 0.95, { tail: [0.6, -1.6] })
  crowd(M.slope + 58, -1, 4.4, 3, ['lint', 'sidekick'], { r: 2, pose: 'wave' })
  says(w, M.slope + 88, -1, 3, 2.4, ['WHO LEFT THE', 'SIGNAL ON?'], 0.8, { tail: [0.6, -1.8] })
  crowd(M.slope + 90, -1, 5, 2, ['tuesday'], { r: 1.6 })
  crowd(M.corner + 20, -1, 8, 5, town, { r: 4 })
  crowd(M.corner + 24, 1, 5, 6, town, { r: 4, pose: 'cheer' })
  // ---- the corner before the start: changing rooms, for people with two jobs
  ;['HERO', 'HERO', 'VILLAIN', 'OTHER', 'OUT OF ORDER'].forEach((t, i) => {
    const [x, z] = at(-163 + i * 5.6, 66 - i * 4.4)
    w.stand(x, z, -0.7, () => {
      g.object({ kind: 'wood', hp: 4, drag: 0.035, name: 'CHANGING ROOM', score: 70 }, () => {
        const c = [RED, CYAN, NAVY, YEL, GREEN][i]
        g.box(0, 0, 0, 3, 5, 3, c, { shard: 1.4, pen: { w: 3, rank: 0 }, skip: 'y- y+' })
        g.extrude(
          [
            [-1.8, 5],
            [1.8, 5],
            [0, 6.2]
          ],
          -1.8,
          1.8,
          WHITE,
          { shard: 2, pen: { w: 3, rank: 0 } }
        )
        black(g, () => rect(g, -1.05, 0.5, 1.05, 3.9, 1.53, 0))
        for (let k = 0; k < 7; k++) g.line([-1, 0.8 + k * 0.44, 1.56], [1, 0.8 + k * 0.44, 1.56], { w: 1.6, rank: 1, over: 0 })
        g.at(0, 4.05, 1.56, 0, () => caption(g, [t], t.length > 7 ? 0.24 : 0.42, { color: WHITE, pen: 2 }))
      })
      // the one in the third had just got to his socks
      if (i === 2) {
        const p = g.xf([0, 0, 0]),
          sorry = mv(
            g,
            'paper',
            'DO YOU MIND',
            () => g.at(0, 6.8, 0, 0, () => balloon(g, ['DO YOU MIND?!'], 0.95, { tail: [0, -1.6], kind: 'shout' })),
            { hp: Infinity }
          )
        w.mover(sorry, 'shout', {
          pivot: p,
          p: { t0: 0.15, T: 2.6 },
          range: 110,
          trigger: { x: p[0], z: p[2], r: 9, speed: 8, again: 12, pop: 'INDECENT', score: 60 }
        })
      }
    })
  })
  goings(w, r, spot)
}
/** Things that go on by themselves. */
function goings(w, r, spot) {
  const g = w.s
  // MR. TUESDAY, caught by the cape on a flagpole. He would rather not talk about it
  w.beside(106, 1, 5.2, () => {
    g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'FLAGPOLE', detail: 0 }, () => {
      g.tube(
        [
          [0, 11.4, 0],
          [0, 12.6, 6.4]
        ],
        0.16,
        YEL,
        { seg: 6, lines: 1 }
      )
      flat(g, () => g.blob(0, 12.7, 6.6, 0.34, 0.34, 0.34, YEL, { seg: 8, rough: 0 }))
    })
    g.at({ x: 0, y: 12.3, z: 5.6 }, () => {
      const id = mv(
          g,
          'cloth',
          'MR. TUESDAY',
          () =>
            g.at({ x: 0, y: -4.9, z: 0, scale: 2.7 }, () => {
              for (const q of [-1, 1]) {
                g.tube(
                  [
                    [q * 0.09, 0.94, 0],
                    [q * 0.13, 0.5, 0.04],
                    [q * 0.16, 0.1, -0.03]
                  ],
                  [0.09, 0.075, 0.06],
                  CYAN,
                  { seg: 7, lines: 0 }
                )
                g.blob(q * 0.17, 0.05, 0.05, 0.07, 0.06, 0.13, RED, { seg: 7 })
                g.tube(
                  [
                    [q * 0.24, 1.36, 0],
                    [q * 0.44, 1.08, 0.05],
                    [q * 0.46, 0.8, 0.12]
                  ],
                  [0.07, 0.06, 0.05],
                  CYAN,
                  { seg: 7, lines: 0 }
                )
              }
              g.lathe(
                [
                  [0.17, 0.9],
                  [0.2, 1.15],
                  [0.27, 1.38],
                  [0.08, 1.47]
                ],
                CYAN,
                { seg: 11, rings: [], pen: { w: 2 } }
              )
              flat(g, () =>
                g.lathe(
                  [
                    [0.185, 0.92],
                    [0.19, 1.0]
                  ],
                  YEL,
                  { seg: 11, rings: [0, 1] }
                )
              )
              g.blob(0, 1.62, 0.02, 0.12, 0.15, 0.13, mix(0, 1, 1), { seg: 10 })
              g.blob(0, 1.73, -0.02, 0.125, 0.09, 0.125, NAVY, { seg: 9 })
              black(g, () => g.box(0, 1.6, 0.11, 0.22, 0.055, 0.08, 0, { shard: 9, lines: false }))
              letters(g, 'T', 0, 1.18, 0.27, 0.15, { w: 3, rank: 0 })
              // the cape goes up, to where it is caught
              g.sheet(
                (u, v) => [(u - 0.5) * (0.5 * (1 - v) + 0.05), 1.4 + v * 0.44, -0.14 - Math.sin(v * 3) * 0.2 + Math.sin(u * 9) * 0.03],
                4,
                5,
                RED,
                { both: true, lu: [0, 0.5, 1], lv: [0], pen: { w: 2 } }
              )
              g.sheet((u, v) => [(u - 0.5) * (0.4 + 0.6 * v), 1.4 - v * 0.9, -0.2 - 0.2 * v + Math.sin(u * 9) * 0.06], 5, 4, RED, {
                both: true,
                lu: [0, 0.5, 1],
                lv: [1],
                pen: { w: 2 }
              })
            }),
          { hp: Infinity }
        ),
        p = g.xf([0, 0, 0]),
        [x, z] = spot(104, 0),
        a = g.xf([0, 0, 1])
      w.mover(id, 'swing', {
        pivot: p,
        p: { n: [a[0] - p[0], 0, a[2] - p[2]], a: 0.1, w: 1.7, k: 0.5 },
        range: 170,
        trigger: { x, z, r: 13, speed: 10, again: 6 }
      })
      g.at(3.6, -2.2, 0.4, 0, () =>
        g.object({ kind: 'paper', hp: Infinity, solid: false, name: 'BALLOON', detail: 0 }, () =>
          balloon(g, ['I MEANT TO', 'DO THAT.'], 0.92, { tail: [-2, -0.6] })
        )
      )
    })
  })
  // the savings: a coin that will not go in, and what comes out when somebody drives past too fast
  {
    const p = w.road.at(141, 0, {}),
      out = [Math.cos(p.yaw) * -1, Math.sin(p.yaw)]
    w.beside(141, -1, 6.5, () =>
      g.at(0.4, 0, -7.9, 0, () => {
        const id = mv(
          g,
          'metal',
          'COIN',
          () => {
            g.at({ x: 0, y: 24.2, z: 0 }, () => {
              const P = disc(0, 0, 3, 26)
              g.extrude(P, -0.35, 0.35, YEL, { smooth: true, shard: 9, pen: { w: 3, rank: 0 } })
              g.circle([0, 0, 0.42], 2.4, { axis: 'z', seg: 22, w: 2.4, rank: 0, over: 0 })
              letters(g, '10', 0, -0.95, 0.45, 1.9, { w: 6, rank: 0, kind: 3 })
            })
          },
          { hp: Infinity }
        )
        w.mover(id, 'coin', { range: 220 })
        const top = g.xf([0, 20, 0])
        for (let i = 0; i < 10; i++) {
          const c = mv(
              g,
              'metal',
              'COINS',
              () => {
                for (let k = 0; k < 4; k++)
                  g.at({ x: r.range(-0.7, 0.7), y: 19.5 + r.range(-0.5, 0.5), z: r.range(-0.7, 0.7), pitch: r() * 3, yaw: r() * 3 }, () =>
                    g.lathe(
                      [
                        [0.42, -0.06],
                        [0.42, 0.06],
                        [0, 0.06]
                      ],
                      YEL,
                      { seg: 10, rings: [1], pen: { w: 1.8 } }
                    )
                  )
              },
              { hp: Infinity }
            ),
            a = r.range(-0.9, 0.9)
          w.mover(c, 'spill', {
            pivot: top,
            p: {
              v: [
                -out[0] * 7 * Math.cos(a) + out[1] * 7 * Math.sin(a),
                r.range(7, 12),
                -out[1] * 7 * Math.cos(a) - out[0] * 7 * Math.sin(a)
              ],
              t0: i * 0.11,
              h: 19
            },
            range: 160,
            trigger: {
              x: p.x,
              z: p.z,
              r: 10,
              speed: 16,
              again: 9,
              sound: i === 0 ? 'coins' : null,
              pop: i === 0 ? 'INTEREST' : null,
              score: 70
            }
          })
        }
      })
    )
  }
  // the getaway vehicle: a tricycle, driven by the smallest henchman, round and round the block
  {
    const L = Array.from({ length: 28 }, (_, i) => {
      const s = 150 - i * 3.6,
        q = w.road.at(s, -(8.5 + 1.9), {})
      return [q.x, w.ground(q.x, q.z), q.z]
    })
    g.at(L[0][0], L[0][1], L[0][2], 0, () => {
      const id = mv(g, 'metal', 'GETAWAY VEHICLE', () => {
        for (const [x, z, k] of [
          [0, 0.75, 0.42],
          [-0.42, -0.5, 0.28],
          [0.42, -0.5, 0.28]
        ])
          g.at({ x, y: k, z, yaw: Math.PI / 2 }, () => {
            black(g, () =>
              g.face(
                disc(0, 0, k, 12).map(([a, b]) => [a, b, 0]),
                0,
                BOTH
              )
            )
            card(g, () =>
              g.face(
                disc(0, 0, k * 0.55, 10).map(([a, b]) => [a, b, 0.02]),
                YEL,
                BOTH
              )
            )
          })
        g.tube(
          [
            [0, 0.42, 0.75],
            [0, 1.1, 0.55]
          ],
          0.06,
          RED,
          { seg: 5, lines: 1 }
        )
        g.tube(
          [
            [0, 0.7, 0.5],
            [0, 0.45, -0.5]
          ],
          0.07,
          RED,
          { seg: 5, lines: 1 }
        )
        g.line([-0.42, 1.12, 0.5], [0.42, 1.12, 0.5], { w: 4, rank: 0 })
        g.at({ x: 0, y: 0.35, z: -0.35, scale: 0.86 }, () => {
          g.lathe(
            [
              [0.22, 0.4],
              [0.3, 0.8],
              [0.24, 1.1],
              [0.1, 1.2]
            ],
            WHITE,
            { seg: 9, rings: [], pen: { w: 1.8 } }
          )
          black(g, () => {
            for (let i = 0; i < 3; i++)
              g.lathe(
                [
                  [0.3, 0.6 + i * 0.16],
                  [0.3, 0.68 + i * 0.16]
                ],
                0,
                { seg: 9, lines: false }
              )
          })
          g.blob(0, 1.42, 0.02, 0.2, 0.22, 0.2, mix(0, 1, 1), { seg: 9 })
          black(g, () => g.box(0, 1.42, 0.17, 0.36, 0.09, 0.1, 0, { shard: 9, lines: false }))
          g.lathe(
            [
              [0.24, 1.52],
              [0.2, 1.68],
              [0, 1.72]
            ],
            NAVY,
            { seg: 9, rings: [0] }
          )
          for (const q of [-1, 1])
            g.tube(
              [
                [q * 0.24, 1.02, 0],
                [q * 0.4, 0.9, 0.5]
              ],
              0.07,
              WHITE,
              { seg: 5, lines: 0 }
            )
        })
        g.blob(0, 1.0, -1.1, 0.5, 0.5, 0.42, WHITE, { seg: 9, rough: 0.08 })
        g.at(0, 0, 0, Math.PI, () => letters(g, '$', 0, 0.8, 1.54, 0.42, { w: 3, rank: 0 }))
      })
      w.mover(id, 'getaway', { p: { P: L, v: 7 }, range: 170, hit: { r: 0.9, h: 2, hp: 4, kind: 'metal' } })
    })
  }
  // the guard dreams
  {
    const [x, z] = spot(M.hall + 12, -13.4)
    for (let i = 0; i < 3; i++)
      g.at(x, 2.2, z, w.road.at(M.hall + 12, 0, {}).yaw + Math.PI, () => {
        const id = mv(g, 'paper', 'ZZZ', () => fat(g, 'Z', 0, 0, 0, 1 + i * 0.4, { color: YEL, deep: 0.25 }), { hp: 1 })
        w.mover(id, 'zed', { p: { a: i / 3 }, range: 110 })
      })
  }
  // the mountain clears its throat: letters the size of vans, and a smoke ring now and then
  {
    const top = [CONE.x, CONE.h - 1, CONE.z],
      p = w.road.at(M.volcano + 12, 0, {})
    ;[...'KABOOM!'].forEach((ch, i) => {
      const a = -0.5 + i * 0.9
      g.at(top[0], top[1] - 4, top[2], a, () => {
        const id = mv(
          g,
          'stone',
          'KABOOM',
          () => fat(g, ch, 0, -2.4, 0, 5.4, { color: i % 2 ? YEL : RED, side: ORANGE, deep: 1.7, fat: 0.26 }),
          { hp: Infinity }
        )
        w.mover(id, 'spit', {
          pivot: [top[0], top[1] - 4, top[2]],
          p: {
            x: Math.sin(a) * (9 + (i % 3) * 3.5),
            z: Math.cos(a) * (9 + (i % 3) * 3.5),
            v: 21 + (i % 4) * 2.6,
            t0: i * 0.13,
            w: (i % 2 ? 1 : -1) * (1.4 + i * 0.2)
          },
          range: 200,
          trigger: {
            x: p.x,
            z: p.z,
            r: 17,
            speed: 10,
            again: 11,
            ...(i ? {} : { sound: 'roar', then: [{ after: 0.12, x: top[0], z: top[2], sound: 'pow' }] })
          }
        })
      })
    })
    for (let i = 0; i < 4; i++)
      g.at(top[0], top[1] + 2, top[2], i * 1.9, () => {
        const id = mv(
          g,
          'cloth',
          'SMOKE',
          () => {
            const k = 1 + (i % 2) * 0.3
            for (let q = 0; q < 6; q++)
              g.blob(
                Math.sin(q * 1.05) * 4.4 * k,
                Math.sin(q * 2.3) * 0.8,
                Math.cos(q * 1.05) * 4.4 * k,
                2.7 * k,
                2.2 * k,
                2.7 * k,
                WHITE,
                { seg: 10, rough: 0.05 }
              )
            g.blob(0, 1.6, 0, 4 * k, 2.8 * k, 4 * k, WHITE, { seg: 12, rough: 0.05 })
          },
          { hp: Infinity }
        )
        w.mover(id, 'smoke', { p: { a: i / 4 }, range: 260 })
      })
  }
  // birds: gulls on the quay, pigeons on the rooftops and in front of the bank
  const roost = (s0, n, side, gap) => {
    const [x, z] = spot(s0, side * (8.6 + gap))
    return { x, z, n, r: 3 }
  }
  w.flock({ kind: 'pigeon', ...roost(58, 7, -1, 5), scare: 12 })
  w.flock({ kind: 'gull', ...roost(M.swing + 2, 8, 1, 6), scare: 14 })
  w.flock({ kind: 'gull', flying: true, x: -120, z: 132, y: 14, r: 10, n: 5, wide: 26 })
  w.flock({ kind: 'pigeon', ...roost(M.slope + 34, 7, 1, 4.6), scare: 13 })
  w.flock({ kind: 'bat', flying: true, x: 150, z: -40, y: 22, r: 12, n: 5, wide: 22 })
}
