// The middle of the book: the road goes through the text itself, a cat plays, a fox teaches, a dragon has taken the shape of a letter.
import { ball, cloth, DIAPER, GOLD, LIFE, alive, lines, path, pipe, puff, ribbon, sided, turnery } from './parts.js'
import { posed } from './beasts.js'
import { at, axes } from './place.js'
import { words } from './words.js'
import { M } from './road.js'
import { band, card, through, turned } from './shapes.js'

const pen = { w: 2, rank: 0, over: 0 },
  fine = { w: 1.3, rank: 2, over: 0 }

// ---- text ---------------------------------------------------------------------------------------
/** Lines of standing text on both sides of a stretch of road, read as you go: the road has been cut through the column. rows: [left word, right word]. */
export function column(w, s0, s1, rows, { k = 0.66, gap = 1.7, yaw = 0.24, red = 3 } = {}) {
  const g = w.s
  rows.forEach(([a, b], i) => {
    const s = s0 + ((s1 - s0) * (i + 0.5)) / rows.length
    for (const [side, t] of [
      [1, a],
      [-1, b]
    ]) {
      if (!t) continue
      const p = w.road.at(s, 0, {}),
        W = p.w / 2 + gap
      // the word begins or ends at the edge of the road, whichever is nearer to it, and stands on the page
      w.onRoad(
        s,
        0,
        () => {
          const o = g.xf([0, 0, 0]),
            l = g.xf([side < 0 ? W + 5 : -W - 5, 0, 0])
          g.at({ y: w.ground(l[0], l[2]) - o[1], yaw: side * yaw * -1 }, () =>
            words(g, t, { k, x: side < 0 ? W : 'r' + -W, first: i % red === 0 ? (i % 2 ? 'blue' : 'red') : null, wild: 0.08 })
          )
        },
        { yaw: Math.PI }
      )
    }
  })
}
/** A word that somebody has written right across the road. */
export function across(w, s, text, { k = 0.62, d = 0, color = null } = {}) {
  w.onRoad(s, d, () => words(w.s, text, { k, color, first: 'red', hp: 2, drag: 0.008, name: 'VERBUM' }), { yaw: Math.PI })
}

/** Five lines that say there is no danger, right where the danger is going to walk. */
export function comfort(w) {
  ;['cochlea dormit', 'nemo eam timet', 'castra in monte', 'omnia tuta', 'nihil timendum'].forEach((t, i) =>
    at(w, -86 - i * 3, -7 - i * 8.2, -64, 34, () => words(w.s, t, { k: 0.7, first: i % 2 ? 'blue' : 'red', wild: 0.1 }))
  )
}

// ---- the cat who plays --------------------------------------------------------------------------
export function organ(w, u, v, tu, tv) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    const f = g.xf([0, 0, 22]),
      fire = { x: f[0], z: f[2], r: 21, speed: 6, again: 9 },
      A = axes(g)
    // the case
    g.object({ kind: 'wood', hp: 13, drag: 0.2, name: 'ORGANA', solid: { w: 13, d: 4.5 }, detail: 0 }, () => {
      g.box(2.6, 0, 0, 11, 3.6, 4, 'blue', { shard: 99, top: 'murrey', pen })
      g.material(DIAPER, () => g.box(2.6, 3.6, -0.6, 11, 1.3, 2.6, 'red', { shard: 99, pen }))
      g.material(GOLD, () => {
        for (const y of [3.45, 4.85]) g.box(2.6, y, 0, 11.4, 0.32, 4.3, 'white', { shard: 99, pen: { w: 1.4, rank: 1 } })
      })
      // the keys, and nobody's fault but the cat's
      g.quad([-2.8, 3.9, 2.0], [3.4, 3.9, 2.0], [3.4, 4.05, 0.9], [-2.8, 4.05, 0.9], 'white', { shard: 99 })
      for (let i = 1; i < 12; i++)
        g.line([-2.8 + i * 0.52, 3.92, 2.02], [-2.8 + i * 0.52, 4.07, 0.95], { w: i % 3 ? 1.4 : 4, rank: 1, over: 0 })
      // gables
      for (const [x, r, h] of [
        [-2.4, 1.0, 13.6],
        [2.6, 1.5, 17.4],
        [7.6, 1.0, 13.6]
      ])
        puff(
          g,
          [
            [x - r * 1.5, h - 2.2],
            [x + r * 1.5, h - 2.2],
            [x, h + 0.6]
          ],
          'green',
          { z: -0.7, t: 0.4, thin: true, pen }
        )
    })
    // the pipes: they jump when their turn comes, and out of each comes a mouse
    const n = 9
    for (let i = 0; i < n; i++) {
      const x = -2.2 + i * 1.2,
        h = 5.4 + 4.9 * Math.exp(-(((i - 4) / 2.6) ** 2)),
        T = (o) => ({ ...fire, ...o })
      w.mover(
        g.object({ kind: 'metal', name: 'CALAMUS', moving: true, solid: false, hp: 1e9, detail: 0 }, () =>
          g.material(GOLD, () => {
            turnery(
              g,
              [
                [0.16, 4.9],
                [0.46, 5.7],
                [0.46, 4.9 + h]
              ],
              'white',
              { x, z: -0.6, seg: 8, rings: [2], pen }
            )
            g.at(x, 6.0, -0.12, 0, () =>
              puff(g, path('M-.22 0 L.22 0 C.2 .4 .1 .6 0 .7 C-.1 .6 -.2 .4 -.22 0Z', 2), 'white', {
                t: 0.05,
                thin: true,
                back: false,
                pen: { w: 1.5, rank: 1 }
              })
            )
          })
        ),
        'toot',
        {
          p: { i },
          trigger: T(i ? {} : { sound: 'organ', pop: 'FELIS ORGANA PULSAT' }), // all nine notes, each when its pipe jumps
          range: 170
        }
      )
      g.at(x, 4.9 + h - 0.2, -0.6, 0, () => {
        const id = g.object({ kind: 'paper', name: 'MUS', moving: true, solid: false, hp: 1e9, detail: 0 }, () => {
          ball(g, 0, 0.1, 0, 0.34, 0.5, 0.34, 'grey', { seg: 7 })
          ball(g, 0, 0.62, 0.12, 0.26, 0.24, 0.3, 'grey', { seg: 7 })
          for (const q of [-1, 1]) {
            ball(g, q * 0.24, 0.86, 0, 0.17, 0.17, 0.05, 'rose', { seg: 7 })
            g.line([q * 0.1, 0.68, 0.38], [q * 0.1, 0.64, 0.38], { w: 3.6, rank: 0, over: 0 })
          }
          g.path(
            [
              [0, -0.2, -0.3],
              [0.3, -0.4, -0.5],
              [0.2, -0.8, -0.5]
            ],
            { w: 2, rank: 1, over: 0 }
          )
        })
        w.mover(id, 'mouse', { p: { i }, trigger: T({}), range: 170 })
      })
    }
    // the player, on a stool, his back to nobody
    g.at(-5.4, 0, 1.2, 0.62, () => {
      const cat = (fn, o = {}) => g.object({ kind: 'cloth', name: 'FELIS', hp: 9, drag: 0.1, solid: false, detail: 0, ...o }, fn)
      g.object({ kind: 'wood', name: 'SELLA', hp: 6, solid: { w: 2.6, d: 2.2 }, detail: 0 }, () => {
        g.box(0, 2.1, 0, 3, 0.4, 2.2, 'red', { shard: 99, skip: 'none', pen })
        for (const [a, b] of [
          [-1.2, 0.8],
          [1.2, 0.8],
          [-1.2, -0.8],
          [1.2, -0.8]
        ])
          pipe(
            g,
            [
              [a, 0, b],
              [a, 2.1, b]
            ],
            0.18,
            'fur',
            { seg: 5 }
          )
      })
      cat(() => {
        puff(g, path('M-1.5 2.4 C-2.1 3.6 -1.8 5.6 -.9 6.8 L.9 6.8 C1.9 5.6 2.0 3.4 1.5 2.4Z', 5), 'grey', { t: 1.15, pen })
        for (const q of [1, -1])
          puff(g, path('M-.9 2.5 C-1.1 3.6 -.8 5 0 5.6 C.8 5 1.1 3.6 .9 2.5Z', 4), 'white', {
            z: q * 0.72,
            t: 0.5,
            thin: true,
            line: false,
            back: q < 0
          })
        for (const y of [3.4, 4.3, 5.2])
          for (const q of [-1, 1])
            lines(
              g,
              [
                [
                  [q * 1.75, y],
                  [q * 1.1, y + 0.25],
                  [q * 1.0, y - 0.1]
                ]
              ],
              1.02,
              { w: 3, rank: 1 }
            )
      })
      g.at(-1.3, 2.7, -0.4, 0, () =>
        cat(() =>
          alive(g, LIFE.wag, () =>
            puff(
              g,
              band(
                through([
                  [0, 0],
                  [-1.6, -0.3],
                  [-2.6, 0.9],
                  [-2.4, 2.4],
                  [-3.1, 3.2]
                ]),
                [0.6, 0.55, 0.5, 0.45, 0.35]
              ),
              'grey',
              { t: 0.25, thin: true, pen }
            )
          )
        )
      )
      g.at(0.1, 6.6, 0.2, 0, () =>
        cat(() =>
          alive(g, LIFE.nod, () => {
            ball(g, 0, 1.25, 0.1, 1.55, 1.32, 1.25, 'grey', { seg: 14 })
            for (const q of [-1, 1]) {
              puff(
                g,
                [
                  [q * 0.45, 2.2],
                  [q * 1.4, 1.8],
                  [q * 1.45, 3.2]
                ],
                'grey',
                { t: 0.2, pen }
              )
              puff(
                g,
                [
                  [q * 0.75, 2.2],
                  [q * 1.25, 2.05],
                  [q * 1.28, 2.8]
                ],
                'rose',
                { z: 0.2, t: 0.03, thin: true, back: false, line: false }
              )
              g.material(GOLD, () => ball(g, q * 0.58, 1.5, 1.12, 0.36, 0.3, 0.22, 'white', { seg: 8 }))
              g.line([q * 0.58, 1.72, 1.36], [q * 0.58, 1.3, 1.36], { w: 5.5, rank: 0, over: 0 })
              for (const e of [-0.12, 0.05, 0.22])
                g.path(
                  [
                    [q * 0.4, 0.92 + e * 0.4, 1.3],
                    [q * 2.2, 0.85 + e * 2.2, 1.0]
                  ],
                  { ...fine, w: 1.1 }
                )
              g.path(
                [
                  [0, 0.86, 1.42],
                  [q * 0.22, 0.66, 1.38],
                  [q * 0.48, 0.74, 1.3]
                ],
                { w: 2, rank: 1, over: 0 }
              )
            }
            ball(g, 0, 0.98, 1.34, 0.17, 0.12, 0.1, 'rose', { seg: 6 })
            for (const x of [-0.35, 0, 0.35])
              g.path(
                [
                  [x, 2.5, 0.35],
                  [x * 0.8, 2.05, 0.95]
                ],
                { w: 3, rank: 1, over: 0 }
              )
          })
        )
      )
      // two paws, and he does not look at the keys
      for (const [q, k] of [
        [1, 'wave'],
        [-1, 'wag']
      ])
        g.at(1.1, 5.0, q * 0.7, -0.2, () =>
          cat(() =>
            alive(g, LIFE[k], () => {
              pipe(
                g,
                [
                  [0, 0, 0],
                  [1.4, -0.5, 0.2],
                  [2.7, -0.35, 0.2]
                ],
                [0.5, 0.42, 0.4],
                'grey',
                { seg: 8 }
              )
              ball(g, 2.95, -0.4, 0.2, 0.52, 0.44, 0.46, 'white', { seg: 8 })
            })
          )
        )
    })
    // the bellows are a job for a dog
    g.at({ x: 10.4, y: 0, z: 0.6, yaw: -0.9, scale: 2.7 }, () =>
      alive(g, LIFE.bob, () =>
        g.object({ kind: 'paper', hp: 3, name: 'CANIS', solid: { w: 0.7, d: 0.7 }, detail: 0 }, () =>
          posed(g, 'canis', { 2: [-1.2, 0.1], 4: [-1.2, -0.1] })
        )
      )
    )
  })
}
/** Vulpes docet, anseres audiunt. */
export function lesson(w, u, v, tu, tv) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    g.object({ kind: 'wood', hp: 5, drag: 0.05, name: 'CATHEDRA', solid: { w: 3.6, d: 3 }, detail: 0 }, () => {
      sided(
        g,
        [
          [1.5, 0],
          [1.15, 1.2],
          [1.5, 2.6],
          [1.6, 3.6]
        ],
        'murrey',
        8,
        { rings: [0, 2, 3] }
      )
      for (let i = 0; i < 3; i++)
        g.box(-2.2 + i * 0.35, 0, -0.4, 1.3 - i * 0.3, 0.8 * (i + 1), 1.8, 'murrey', { shard: 99, pen: { w: 1.4, rank: 1 } })
      g.material(GOLD, () =>
        sided(
          g,
          [
            [1.64, 3.4],
            [1.7, 3.75]
          ],
          'white',
          8
        )
      )
      g.at({ x: 0, y: 4.0, z: 1.6, pitch: -0.5 }, () => {
        g.quad([-0.9, -0.5, 0], [0.9, -0.5, 0], [0.9, 0.6, 0], [-0.9, 0.6, 0], 'white', { shard: 99, both: true })
        for (let i = 0; i < 4; i++)
          for (const q of [-1, 1]) g.line([q * 0.12, 0.35 - i * 0.2, 0.03], [q * 0.75, 0.35 - i * 0.2, 0.03], { w: 1.8, rank: 1, over: 0 })
        g.path(
          [
            [-0.9, -0.5, 0],
            [0, -0.44, 0.05],
            [0.9, -0.5, 0],
            [0.9, 0.6, 0],
            [0, 0.66, 0.05],
            [-0.9, 0.6, 0]
          ],
          { closed: true, w: 1.8, rank: 0, over: 0 }
        )
      })
    })
    g.at({ x: 0, y: 1.6, z: 0, scale: 3 }, () =>
      alive(g, LIFE.nod, () =>
        g.object({ kind: 'paper', hp: 4, name: 'VULPES', solid: false, detail: 0 }, () =>
          posed(g, 'vulpes', { 4: [-2.3, -0.5], 5: [-0.3, 0], 2: [-1.0, 0.15], 3: [-0.7, 0] })
        )
      )
    )
    g.at(0.4, 9.8, 0, 0.12, () => ribbon(g, 'vulpes docet', { size: 1.25 }))
    // the class: in rows, facing him, one of them asleep. They have an opinion about cars
    const [x, , z] = g.xf([0, 0, 9])
    w.cue('schola', { x, z, r: 30, speed: 5, again: 14, sound: 'geese' })
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const o = g.xf([(i - 1.5) * 2.5 + (j % 2) * 1.1, 0, 6 + j * 2.8]),
          c = g.xf([0, 0, 0])
        if (w.offRoad(o[0], o[2]) < 1) continue
        w.person({
          kind: 'anser',
          x: o[0],
          z: o[2],
          yaw: Math.atan2(c[0] - o[0], c[2] - o[2]) + (w.r() - 0.5) * 0.5,
          scale: 1.25 + 0.35 * w.r(),
          pose: 'stand'
        })
      }
  })
}

// ---- S ------------------------------------------------------------------------------------------
/** The letter S, forty metres high, on a ground of gold. It is a dragon, and the road goes through the lower half of it. */
export function dragon(w, s) {
  const g = w.s,
    p = w.road.at(s, 0, {}),
    y = Math.min(w.ground(p.x, p.z), p.y) - 0.3
  g.at({ x: p.x, y, z: p.z, yaw: p.yaw + Math.PI }, () => {
    const W = 21,
      H = 36,
      hole = p.w / 2 + 3.1,
      A = axes(g),
      n = [A.z[0], 0, A.z[1]],
      f = g.xf([0, 0, 34]),
      fire = { x: f[0], z: f[2], r: 15, speed: 7, again: 10 }
    // the field: gold inside, a frame of lapis with white tendrils. In pieces, with a gate in it
    const at2 = (x0, y0, x1, y1, z, c, m) =>
        g.material(m, () => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, { shard: 9 })),
      both = (fn) => {
        fn(0.7)
        g.at({ yaw: Math.PI }, () => fn(0.7))
      }
    g.object(
      { kind: 'stone', hp: Infinity, name: 'LITTERA S', solid: { w: W - hole, d: 1.8, x: -(W + hole) / 2, h: 30 }, detail: 0 },
      () => {
        both((z) => {
          for (const q of [-1, 1]) {
            const a = q < 0 ? -W + 2 : hole,
              b = q < 0 ? -hole : W - 2
            at2(a, 0, b, 13, z, 'white', GOLD)
            at2(q < 0 ? -W : W - 2, 0, q < 0 ? -W + 2 : W, H, z, 'blue', 0)
          }
          at2(-W + 2, 13, W - 2, H - 2, z, 'white', GOLD)
          at2(-W + 2, H - 2, W - 2, H, z, 'blue', 0)
          // the arch of the gate
          const P = path(
            `M${-hole} 13 L${-hole} 7 C${-hole} 11 ${-hole * 0.5} 12.4 0 12.4 C${hole * 0.5} 12.4 ${hole} 11 ${hole} 7 L${hole} 13Z`,
            6
          )
          g.material(GOLD, () =>
            g.face(
              P.map(([a, b]) => [a, b, z]),
              'white',
              { shard: 99 }
            )
          )
          // white tendrils on the frame, and punched dots in the gold
          for (const q of [-1, 1])
            g.path(
              Array.from({ length: 34 }, (_, i) => [q * (W - 1) + 0.55 * Math.sin(i * 1.1), 1 + i, z + 0.06]),
              { color: 5, w: 3, rank: 0, over: 0 }
            )
          g.path(
            Array.from({ length: 38 }, (_, i) => [-W + 2 + i, H - 1 + 0.55 * Math.sin(i * 1.1), z + 0.06]),
            { color: 5, w: 3, rank: 0, over: 0 }
          )
          for (const [x0, y0, x1, y1] of [
            [-W, 0, W, H],
            [-W + 2, 0, W - 2, H - 2],
            [-W + 2.7, 0, W - 2.7, H - 2.7]
          ])
            g.path(
              [
                [x0, y0, z],
                [x0, y1, z],
                [x1, y1, z],
                [x1, y0, z]
              ],
              { ...pen, w: x0 === -W ? 2.8 : 1.6 }
            )
          for (let i = 0; i < 40; i++) {
            const x = (g.r() - 0.5) * 2 * (W - 4),
              yy = 14 + g.r() * (H - 18)
            g.circle([x, yy, z + 0.05], 0.22, { axis: 'z', seg: 6, w: 1.2, rank: 2, over: 0 })
          }
          g.path(
            P.slice(1, -1).map(([a, b]) => [a, b, z + 0.05]),
            { ...pen, w: 2.6 }
          )
        })
        // the inside of the gate, red all the way round
        const J = path(
          `M${-hole} 0 L${-hole} 7 C${-hole} 11 ${-hole * 0.5} 12.4 0 12.4 C${hole * 0.5} 12.4 ${hole} 11 ${hole} 7 L${hole} 0`,
          6
        )
        cloth(g, (u, v) => [...J[Math.round(u * (J.length - 1))], 1.4 * v - 0.7], J.length - 1, 1, 'red')
        for (const q of [-1, 1])
          g.quad(
            ...(q > 0
              ? [
                  [W, 0, 0.7],
                  [W, 0, -0.7],
                  [W, H, -0.7],
                  [W, H, 0.7]
                ]
              : [
                  [-W, 0, -0.7],
                  [-W, 0, 0.7],
                  [-W, H, 0.7],
                  [-W, H, -0.7]
                ]),
            'blue',
            { shard: 9 }
          )
        g.quad([-W, H, 0.7], [W, H, 0.7], [W, H, -0.7], [-W, H, -0.7], 'blue', { shard: 9 })
      }
    )
    g.object({ kind: 'stone', hp: Infinity, solid: { w: W - hole, d: 1.8, x: 0, h: 30 }, detail: 0, name: 'LITTERA S' }, () => {}) // (the other pier: a wall without a drawing of its own)
    w.wall({
      x: g.xf([(W + hole) / 2, 0, 0])[0],
      z: g.xf([(W + hole) / 2, 0, 0])[2],
      w: W - hole,
      d: 1.8,
      yaw: p.yaw + Math.PI,
      y0: y - 2,
      y1: y + H
    })
    // the body: up out of the page on the right, over the road, round, and back to look at you
    const S = through(
        [
          [14.5, -3, 2.6],
          [16.6, 4, 2.8],
          [15.6, 11, 3.0],
          [9, 16.4, 3.1],
          [0, 18.6, 3.0],
          [-9, 21, 3.0],
          [-13, 26, 3.0],
          [-9.6, 31.6, 2.9],
          [-1.5, 33.6, 2.9],
          [6.5, 32, 3.1]
        ],
        4
      ),
      R = S.map((_, i) => {
        const t = i / (S.length - 1)
        return 0.5 + 2.1 * Math.sin(Math.min(1, t * 1.25 + 0.05) * Math.PI) ** 0.55 * (1 - 0.25 * t)
      })
    g.object({ kind: 'cloth', hp: 1e9, name: 'DRACO', solid: false, detail: 0 }, () => {
      g.material(DIAPER, () => pipe(g, S, R, 'green', { seg: 12, parts: 4 }))
      // a belly in bands, and a comb along the back
      for (let i = 3; i < S.length - 1; i++) {
        const a = S[i - 1],
          b = S[i + 1],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
          r = R[i]
        g.path(
          [-0.75, 0, 0.75].map((q) => [S[i][0] + m[0] * r * q, S[i][1] + m[1] * r * q, S[i][2] + r * Math.sqrt(1 - q * q * 0.95) + 0.08]),
          { w: 1.4, rank: 2, over: 0 }
        )
        if (i % 2) {
          const o = [S[i][0] - m[0] * r * -1.0, S[i][1] - m[1] * r * -1.0],
            t = Math.atan2(m[1], m[0])
          puff(
            g,
            turned(
              [
                [0, -0.75],
                [1.5, 0.2],
                [0, 0.75]
              ],
              t,
              o[0],
              o[1]
            ),
            'red',
            { z: S[i][2], t: 0.18, thin: true, pen: { w: 1.6, rank: 1 } }
          )
        }
      }
      // what you see of the tail, on the other side of the road
      const T = through(
        [
          [-14.2, -2, 2.4],
          [-15.4, 3, 2.6],
          [-12.6, 7, 2.8],
          [-15.6, 9.6, 2.8],
          [-17.6, 7.6, 2.8]
        ],
        4
      )
      g.material(DIAPER, () =>
        pipe(
          g,
          T,
          T.map((_, i) => 1.35 * (1 - (0.8 * i) / T.length)),
          'green',
          { seg: 8 }
        )
      )
      puff(
        g,
        turned(
          [
            [0, 0],
            [1.4, 1.5],
            [3.4, 0],
            [1.4, -1.5]
          ],
          -2.5,
          -17.4,
          7.7
        ),
        'red',
        { z: 2.8, t: 0.2, thin: true, pen }
      )
    })
    // on the back of the leaf the letter shows through, as they do
    g.object({ kind: 'cloth', hp: 1e9, solid: false, detail: 0, name: 'LITTERA S' }, () => {
      const L = S.filter((_, i) => i % 2 === 0).map(([a, b]) => [a, b]),
        B = band(L, [2.2, 4.6, 5.4, 4.8, 5.2, 4.6, 2.4])
      g.at({ yaw: Math.PI }, () => {
        card(
          g,
          B.map(([a, b]) => [-a, b]),
          'blue',
          { z: 0.95, pen }
        )
        g.path(
          L.map(([a, b], i) => [-a + 0.7 * Math.sin(i * 1.7), b + 0.7 * Math.cos(i * 1.7), 1.05]),
          { color: 5, w: 4, rank: 0, over: 0 }
        )
      })
    })
    // a leg that holds on to the frame, and wings
    g.object({ kind: 'cloth', hp: 1e9, solid: false, detail: 0 }, () => {
      pipe(
        g,
        [
          [9.4, 16.6, 4.6],
          [6.6, 14.2, 5.6],
          [8.6, 13.0, 4.0]
        ],
        [1.2, 0.8, 0.5],
        'green',
        { seg: 7 }
      )
      for (const q of [-0.7, 0, 0.7])
        pipe(
          g,
          [
            [8.6, 13.0, 4.0],
            [9.2 + q, 12.0, 3.4]
          ],
          [0.35, 0.1],
          'orange',
          { seg: 5 }
        )
    })
    g.at({ x: -10.5, y: 23.5, z: 5.2, yaw: 0.25 }, () =>
      alive(g, LIFE.nod, () =>
        g.object({ kind: 'cloth', hp: 1e9, solid: false, detail: 0 }, () => {
          for (const [i, c] of [
            [0, 'red'],
            [1, 'blue'],
            [2, 'red'],
            [3, 'blue'],
            [4, 'red']
          ]) {
            const a = 2.0 + i * 0.27,
              L = 12.5 - i * 1.3,
              b = a + 0.3
            puff(
              g,
              [
                [0, 0],
                [Math.cos(a) * L, Math.sin(a) * L],
                [Math.cos(a + 0.13) * L * 0.86, Math.sin(a + 0.13) * L * 0.86],
                [Math.cos(b) * (L - 1.3), Math.sin(b) * (L - 1.3)]
              ],
              c,
              { z: -0.12 * i, t: 0.16, thin: true, pen }
            )
          }
        })
      )
    )
    // the head: nods; the jaw drops when you come, and out comes a breath of gold leaf
    const J = g.xf([6.5, 32, 3.1]),
      M0 = { moving: true, solid: false, hp: 1e9, detail: 0, kind: 'cloth', name: 'DRACO' }
    g.at({ x: 6.5, y: 32, z: 3.1, roll: -0.35 }, () => {
      const top = g.object(M0, () => {
          puff(
            g,
            path('M-1.6 -1.0 C-1.8 1.6 .2 2.6 2.2 2.4 C4.2 2.4 5.6 1.7 7.8 1.5 C8.8 1.3 8.8 .3 8.0 .1 L2.2 -.4 L.4 -1.4Z', 5),
            'green',
            { t: 1.5, pen }
          )
          for (const x of [3, 4.4, 5.8, 7.2])
            puff(
              g,
              [
                [x - 0.35, 0],
                [x + 0.35, 0.05],
                [x, -0.95]
              ],
              'white',
              { z: 0.9, t: 0.1, thin: true, pen: { w: 1.3, rank: 1 } }
            )
          for (const q of [1, -1]) {
            ball(g, 2.4, 1.4, q * 1.35, 0.72, 0.72, 0.4, 'white', { seg: 9 })
            ball(g, 2.6, 1.3, q * 1.65, 0.34, 0.4, 0.25, 'dark', { seg: 7 })
            g.path(
              [
                [1.3, 2.1, q * 1.45],
                [2.5, 2.5, q * 1.5],
                [3.5, 2.0, q * 1.35]
              ],
              { ...pen, w: 2.6 }
            )
            ball(g, 7.6, 1.15, q * 0.75, 0.24, 0.2, 0.15, 'dark', { seg: 6 })
            pipe(
              g,
              [
                [-0.2, 2.0, q * 0.9],
                [-1.6, 4.0, q * 1.6],
                [-3.4, 4.6, q * 2.0]
              ],
              [0.55, 0.36, 0.05],
              'white',
              { seg: 6 }
            )
            puff(
              g,
              path('M0 0 C-1.4 .2 -2.4 1.4 -3.6 1.2 C-2.8 .4 -2.2 -.8 -.4 -1.2Z', 4).map(([a, b]) => [a - 0.6, b + 0.4]),
              'red',
              { z: q * 1.3, t: 0.12, thin: true, pen: { w: 1.6, rank: 1 } }
            )
          }
        }),
        jaw = g.object(M0, () => {
          puff(g, path('M-1.0 -1.1 C.4 -2.4 4 -1.9 6.6 -1.3 C7.6 -1.0 7.4 -.4 6.6 -.4 L2.0 -.6 L.2 -.6Z', 4), 'green', { t: 1.1, pen })
          pipe(
            g,
            [
              [1.5, -0.7, 0],
              [5, -0.55, 0],
              [7.5, 0.1, 0.3],
              [9.2, -0.6, 0.6]
            ],
            [0.4, 0.36, 0.26, 0.04],
            'red',
            { seg: 6 }
          )
          for (const x of [2.6, 4.2, 5.8])
            puff(
              g,
              [
                [x - 0.3, -0.5],
                [x + 0.3, -0.45],
                [x, 0.35]
              ],
              'white',
              { z: 0.7, t: 0.1, thin: true, pen: { w: 1.3, rank: 1 } }
            )
        })
      w.mover(top, 'nod', { pivot: J, p: { n, a: 0.07, b: 0.1 }, trigger: { ...fire, sound: 'monster' }, range: 260 })
      w.mover(jaw, 'nod', { pivot: J, p: { n, a: 0.07, b: -0.46 }, trigger: { ...fire }, range: 260 })
    })
    for (let i = 0; i < 9; i++)
      g.at({ x: 12.4, y: 27.6, z: 3.4 }, () => {
        const a = -0.72 + (g.r() - 0.5) * 0.7,
          id = g.object({ ...M0, name: 'FLAMMA' }, () =>
            g.material(i % 3 ? GOLD : 0, () =>
              puff(
                g,
                turned(path('M0 0 C.4 .5 1.4 .8 2.6 .2 C2.0 .1 2.2 -.3 2.8 -.5 C1.6 -.9 .5 -.6 0 0Z', 3), a, 0, 0, 0.8 + 0.5 * g.r()),
                i % 3 ? 'white' : 'red',
                { t: 0.12, thin: true, pen: { w: 1.6, rank: 1 } }
              )
            )
          )
        w.mover(id, 'breath', {
          p: { i, d: [A.x[0] * Math.cos(a) + A.z[0] * 0.35, Math.sin(a), A.x[1] * Math.cos(a) + A.z[1] * 0.35], n },
          trigger: { ...fire, ...(i === 2 ? { pop: 'HIC SUNT DRACONES', sound: 'rocket', after: 0.3 } : {}) },
          range: 260
        })
      })
  })
}
