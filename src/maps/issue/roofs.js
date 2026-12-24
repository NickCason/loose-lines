// Panel 6. The rooftops, by night: where heroes go to be alone, and find the others already there. Washing day for capes.
import { TAU } from '../../core/math.js'
import { skyline } from './bank.js'
import { black, caption, card, disc, letters, mv, ONE, outline, rect, star } from './brush.js'
import { pane, tank } from './city.js'
import { paint } from './frames.js'
import { mix, CYAN, GREEN, NAVY, ORANGE, RED, VIOLET, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
import { chevrons } from './volcano.js'
const BRICK = mix(1, 3, 1),
  SLATE = mix(2, 1, 0)

/** The top of a house that is taller than this roof. Front at z = 0. */
function upstairs(w, r, { w: W = 14, d = 10, h = 12, color = BRICK, board, tankOn = true }) {
  const g = w.s,
    group = (w.houses = (w.houses || 0) + 1)
  let on = 0
  const n = Math.max(1, Math.round(h / 6))
  for (let i = 0; i < n; i++) {
    const y0 = (h * i) / n - (i ? 0 : 1.5),
      y1 = (h * (i + 1)) / n
    on = g.object(
      { kind: 'stone', hp: 11, drag: 0.14, on, group, name: 'HOUSE', solid: { w: W, d, x: 0, z: -d / 2, y: y0, h: y1 - y0 } },
      () => {
        g.quad([-W / 2, y0, 0], [W / 2, y0, 0], [W / 2, y1, 0], [-W / 2, y1, 0], color, { shard: 2.4 })
        for (const q of [-1, 1])
          g.at({ x: (q * W) / 2, y: 0, z: -d / 2, yaw: (q * Math.PI) / 2 }, () => {
            g.quad([-d / 2, y0, 0], [d / 2, y0, 0], [d / 2, y1, 0], [-d / 2, y1, 0], color, { shard: 3.4 })
            for (const a of [-0.24, 0.24]) if (r() < 0.8) pane(g, r, a * d, y0 + 1.8, 1.3, 2, 0.05, { lit: r() < 0.55, sill: false })
          })
        for (const q of [-W / 2, W / 2]) g.line([q, y0, 0.04], [q, y1, 0.04], { w: 3, rank: 0 })
        const m = Math.floor((W - 1) / 2.7)
        for (let a = 0; a < m; a++)
          pane(g, r, -W / 2 + 0.6 + ((W - 1.2) / m) * (a + 0.5), y0 + (i ? 1.4 : 2.6), 1.35, Math.min(2.2, y1 - y0 - 2), 0.05, {
            lit: r() < 0.5
          })
      }
    )
  }
  g.object({ kind: 'stone', hp: 9, on, group, solid: false, name: 'CORNICE' }, () => {
    g.box(0, h, -d / 2 + 0.25, W + 1, 0.8, d + 0.5, SLATE, { shard: 3, pen: { w: 3, rank: 0 }, skip: '' })
    black(g, () => rect(g, -W / 2, h - 0.6, W / 2, h, 0.06, 0))
  })
  if (tankOn) tank(g, r, r.range(-0.2, 0.2) * W, h + 0.8, -d * 0.45, r.range(1, 1.3), on, RED)
  if (board)
    g.object({ kind: 'wood', hp: 5, on, solid: false, name: 'BILLBOARD', detail: 0 }, () =>
      g.at(0, h + 0.8, -0.6, 0, () => {
        for (const q of [-0.3, 0.3]) g.line([q * W, 0, -0.2], [q * W, 1.6, -0.2], { w: 4, rank: 0 })
        g.at(0, 1.5, 0, 0, () => g.material('lamp', () => caption(g, board, 1.5, { color: YEL })))
      })
    )
}
const chimney = (g, r) =>
  g.object({ kind: 'stone', hp: 8, drag: 0.07, name: 'CHIMNEY' }, () => {
    const h = r.range(2.2, 4.2)
    g.box(0, -0.3, 0, 1.7, h, 1.3, BRICK, { shard: 1.6, pen: { w: 2.6, rank: 0 } })
    g.box(0, h - 0.3, 0, 2.1, 0.4, 1.7, SLATE, { shard: 9, pen: { w: 2.4, rank: 0 }, skip: '' })
    for (const q of [-0.4, 0.4])
      g.lathe(
        [
          [0.26, h + 0.1],
          [0.3, h + 0.9]
        ],
        ORANGE,
        { x: q, seg: 9, rings: [0, 1], pen: { w: 2 } }
      )
    for (let i = 0; i < 4; i++)
      g.line([-0.7 + (i % 2) * 0.4, 0.5 + i * 0.5, 0.67], [-0.1 + (i % 2) * 0.4, 0.5 + i * 0.5, 0.67], { w: 1.8, rank: 2, over: 0 })
  })
/** A skylight with somebody still up under it. */
const skylight = (g) =>
  g.object({ kind: 'glass', hp: 2, drag: 0.02, name: 'SKYLIGHT', solid: { w: 5, d: 3.4, h: 1.2 } }, () => {
    g.extrude(
      [
        [-2.5, 0],
        [2.5, 0],
        [2.5, 0.5],
        [0, 1.7],
        [-2.5, 0.5]
      ],
      -1.7,
      1.7,
      YEL,
      { shard: 1.4, cap: SLATE, pen: { w: 2.4, rank: 0 }, sides: [SLATE, SLATE, YEL, YEL, SLATE] }
    )
    for (const z of [-0.6, 0.6]) for (const q of [-1, 1]) g.line([q * 2.5, 0.52, z], [0, 1.72, z], { w: 2.4, rank: 0 })
  })
const vent = (g) =>
  g.object({ kind: 'metal', toss: true, name: 'COWL' }, () => {
    g.tube(
      [
        [0, 0, 0],
        [0, 1.3, 0],
        [0.1, 1.8, 0.3],
        [0.1, 1.9, 0.8]
      ],
      [0.32, 0.32, 0.42, 0.62],
      SLATE,
      { seg: 10, lines: 0 }
    )
    black(g, () =>
      g.at(0.1, 1.92, 0.84, 0, () =>
        g.face(
          disc(0, 0, 0.5, 12).map(([x, y]) => [x, y, 0.02]),
          0,
          ONE
        )
      )
    )
  })
/** Capes on a line, across the road. */
function washing(w, s, h) {
  const g = w.s,
    p = w.road.at(s, 0, {}),
    W = p.w + 9,
    sag = (x) => 0.9 * (1 - ((2 * x) / W) ** 2)
  w.onRoad(
    s,
    0,
    () => {
      for (const q of [-1, 1])
        g.object(
          { kind: 'wood', hp: 8, drag: 0.03, name: 'POLE', solid: { w: 0.6, d: 0.6, x: (q * W) / 2, z: 0, y: 0, h: 5 }, detail: 0 },
          () => {
            g.tube(
              [
                [(q * W) / 2, -0.4, 0],
                [(q * W) / 2 + q * 0.3, h + 0.6, 0]
              ],
              0.2,
              ORANGE,
              { seg: 6, lines: 1 }
            )
          }
        )
      g.path(
        Array.from({ length: 13 }, (_, i) => {
          const x = (i / 12 - 0.5) * W
          return [x, h - sag(x), 0]
        }),
        { w: 2.6, rank: 0, over: 0 }
      )
      const list = [RED, YEL, GREEN, CYAN, RED, WHITE]
      list.forEach((c, i) => {
        const x = (i - 2.5) * (W / 7),
          y = h - sag(x),
          id = mv(
            g,
            'cloth',
            'CAPE',
            () => {
              g.sheet(
                (u, v) => [x + (u - 0.5) * (1.5 + 1.1 * v), y - v * 2.9 - Math.sin(u * 9) * 0.12 * v, Math.sin(u * 8 + i) * 0.22 * v],
                6,
                5,
                c,
                { both: true, lu: [0, 0.35, 0.7, 1], lv: [0, 1], pen: { w: 2.2, rank: 0 } }
              )
              if (i % 2 === 0) g.at(x, y - 1.5, 0.3, Math.PI, () => letters(g, 'TLK'[i / 2], 0, 0, 0.5, 0.8, { w: 3.4, rank: 0 }))
            },
            { hp: 1 }
          ),
          a = g.xf([0, 0, 0]),
          b = g.xf([1, 0, 0])
        w.mover(id, 'flutter', {
          pivot: g.xf([x, y, 0]),
          p: { n: [b[0] - a[0], 0, b[2] - a[2]], a: i * 1.3 },
          range: 150,
          trigger: { x: p.x, z: p.z, r: 12, speed: 10, again: 6, sound: i ? null : 'cape' }
        })
      })
    },
    { yaw: Math.PI }
  )
}
/** The third short cut: straight on where the road turns, over the street, along the gutter. It is a big house. */
function drain(w) {
  const g = w.s,
    x0 = 173.4,
    x1 = 186.6,
    y = 7.03,
    z = -88
  g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'GUTTER', detail: 0 }, () =>
    g.at(x0, y, z, Math.PI / 2, () => {
      const n = 9,
        P = (k, r0) => {
          const a = (k / n - 0.5) * Math.PI
          return [Math.sin(a) * r0, 1.5 - Math.cos(a) * (r0 - 1.55)]
        },
        L = x1 - x0
      for (let k = 0; k < n; k++) {
        const a = P(k, 3.2),
          b = P(k + 1, 3.2),
          c = P(k, 3.5),
          d = P(k + 1, 3.5)
        g.quad([a[0], a[1] - 0.04, 0], [b[0], b[1] - 0.04, 0], [b[0], b[1] - 0.04, L], [a[0], a[1] - 0.04, L], mix(1, 0, 0), { shard: 3 })
        g.quad([d[0], d[1] - 0.4, 0], [c[0], c[1] - 0.4, 0], [c[0], c[1] - 0.4, L], [d[0], d[1] - 0.4, L], SLATE, { shard: 3 })
      }
      for (const q of [-1, 1]) {
        g.tube(
          [
            [q * 3.35, 1.5, 0],
            [q * 3.35, 1.5, L]
          ],
          0.26,
          WHITE,
          { seg: 8, lines: 1 }
        )
        for (let i = 0; i < 4; i++) g.line([q * 3.4, 1.4, 1 + i * 3.6], [q * 3.4, -1.2, 1 + i * 3.6], { w: 4, rank: 0 })
      }
    })
  )
  // the houses on both sides of the street, from the edge of the roof down into the dark
  for (const [x, yaw] of [
    [174, Math.PI / 2],
    [186, -Math.PI / 2]
  ])
    g.at(x, 0, -45, yaw, () => {
      const f = yaw > 0 ? 1 : -1
      for (let i = 0; i < 9; i++) {
        const a = -52 + i * 11.6,
          top = w.ground(x > 180 ? 188 : 172, -45 - f * (a + 5.8))
        g.quad([a, -16, 0.1], [a + 11.6, -16, 0.1], [a + 11.6, top, 0.1], [a, top, 0.1], [VIOLET, BRICK, SLATE][i % 3], { shard: 4 })
        g.line([a, top, 0.14], [a + 11.6, top, 0.14], { w: 3, rank: 0 })
        for (let k = 0; k < 6; k++)
          pane(g, w.r, a + 2 + (k % 3) * 3.6, top - 4 - Math.floor(k / 3) * 4.4, 1.5, 2.4, 0.16, { lit: w.r() < 0.5, sill: false })
      }
    })
  w.beside(M.roof1 - 9, 1, 3, () =>
    g.object({ kind: 'wood', hp: 3, drag: 0.02, name: 'SIGN' }, () => {
      g.line([0, 0, 0], [0, 2.2, 0], { w: 4, rank: 0 })
      g.at({ x: 0, y: 2, z: 0.1, yaw: 0.6 }, () => caption(g, ['SHORT CUT', 'VIA THE GUTTER'], 0.6, { color: YEL }))
    })
  )
}
export function roofs(w) {
  const g = w.s,
    r = w.r.fork('roofs')
  for (const [side, k, moon] of [
    ['top', 1.1, -14],
    ['right', 0.9, 40],
    ['bottom', 0.8, 10],
    ['left', 1, null]
  ])
    paint(
      w,
      'roofs',
      side,
      (g, L, free) => {
        if (moon !== null) {
          const m = side === 'top' ? 12.5 : 8
          g.face(
            disc(moon, 34, m, 34).map(([x, y]) => [x, y, 0.02]),
            YEL,
            { shard: 14 }
          )
          g.path(
            disc(moon, 34, m, 34).map(([x, y]) => [x, y, 0.06]),
            { closed: true, w: 3, rank: 0, over: 0 }
          )
          for (const [a, b, c] of [
            [-0.35, 0.3, 0.2],
            [0.3, -0.2, 0.28],
            [-0.2, -0.45, 0.14],
            [0.5, 0.4, 0.12]
          ])
            g.face(
              disc(moon + a * m, 34 + b * m, c * m, 14).map(([x, y]) => [x, y, 0.05]),
              mix(0, 1, 3),
              ONE
            )
        }
        card(g, () => {
          for (let i = 0; i < L * 0.7; i++) {
            const x = r.range(-L + 2, L - 2),
              y = r.range(26, 54)
            if (moon !== null && Math.hypot(x - moon, y - 34) < 14) continue
            g.face(
              star(4, 0.25 + r() ** 3 * 1.1, 0.24, r()).map(([a, b]) => [a + x, b + y, 0.05]),
              WHITE,
              ONE
            )
          }
        })
        skyline(g, r, -L, L, k, { color: SLATE, near: [VIOLET, NAVY, SLATE], lit: 0.45, free })
      },
      0.2
    )
  // ---- in the bend: a water tower with a room to let
  {
    const [x, z] = at(-180, -113)
    w.stand(x, z, 0.7, () => {
      g.object({ kind: 'wood', hp: Infinity, name: 'WATER TOWER', detail: 0, solid: { w: 5.4, d: 5.4, x: 0, z: 0, y: 0, h: 7 } }, () => {
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ])
          g.tube(
            [
              [a * 3, 0, b * 3],
              [a * 2.3, 7, b * 2.3]
            ],
            0.3,
            NAVY,
            { seg: 6, lines: 1 }
          )
        for (let i = 0; i < 4; i++)
          g.at(0, 0, 0, (i * Math.PI) / 2, () => {
            g.line([-2.8, 1, 2.8], [2.3, 6.6, 2.3], { w: 3, rank: 0 })
            g.line([2.8, 1, 2.8], [-2.3, 6.6, 2.3], { w: 3, rank: 0 })
            g.line([-2.6, 4, 2.6], [2.6, 4, 2.6], { w: 3, rank: 0 })
          })
      })
      g.lathe(
        [
          [4, 6.9],
          [4.2, 10],
          [4, 13.4]
        ],
        RED,
        { seg: 22, rings: [0, 1, 2], pen: { w: 3, rank: 0 } }
      )
      g.lathe(
        [
          [4.8, 13.2],
          [0.3, 17],
          [0, 17.05]
        ],
        NAVY,
        { seg: 22, rings: [0], pen: { w: 3.4, rank: 0 } }
      )
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU
        g.line([Math.sin(a) * 4.16, 7, Math.cos(a) * 4.16], [Math.sin(a) * 4.16, 13.2, Math.cos(a) * 4.16], { w: 1.8, rank: 1, over: 0 })
      }
      for (const a of [0.4, 2.6])
        g.at({ x: Math.sin(a) * 4.25, y: 9.4, z: Math.cos(a) * 4.25, yaw: a }, () => {
          g.material('lamp', () => rect(g, -0.8, 0, 0.8, 2, 0.04, YEL))
          g.path(outline(-0.8, 0, 0.8, 2, 0.08), { closed: true, w: 3, rank: 0 })
        })
    })
  }
  drain(w)
  // ---- round the edges: the houses that go on up, chimneys, skylights, cowls
  const up = [
    [M.roof1 + 2, -1, 6, { h: 17, w: 16, color: VIOLET, board: ['EAT'] }],
    [M.tower + 33, 1, 6, { h: 20, w: 15, color: VIOLET, board: ['CAPE-O-MAT'] }],
    [M.slope - 2, 1, 6, { h: 17, w: 15, color: SLATE }],
    [M.slope + 18, 1, 6, { h: 12, w: 16, color: VIOLET, board: ['LURK HERE'] }],
    [M.slope + 40, 1, 6, { h: 18, w: 15, color: BRICK }],
    [M.slope + 60, 1, 6, { h: 13, w: 16, color: SLATE, board: ['GUTTER', 'CLEANING'] }],
    [M.slope + 82, 1, 6, { h: 19, w: 15, color: VIOLET }],
    [M.slope + 103, 1, 6, { h: 14, w: 16, color: BRICK }],
    [M.slope + 122, 1, 6, { h: 18, w: 14, color: SLATE }],
    [M.slope + 74, -1, 7, { h: 14, w: 15, color: VIOLET }],
    [M.slope + 96, -1, 7, { h: 21, w: 14, color: BRICK, board: ['OPEN', 'LATE'] }],
    [M.slope + 118, -1, 7, { h: 15, w: 15, color: SLATE }]
  ]
  for (const [s, q, gap, o] of up) w.beside(s, q, gap, () => upstairs(w, r, o))
  for (let i = 0; i < 40; i++) {
    const s = M.roof + r() * (M.gap6 - M.roof - 10),
      q = r.sign(),
      gap = r.range(2.6, 9),
      p = w.road.at(s, 0, {}),
      x = p.x + Math.cos(p.yaw) * q * (p.w / 2 + gap),
      z = p.z - Math.sin(p.yaw) * q * (p.w / 2 + gap),
      k = i % 4
    if (up.some(([a, b]) => b === q && Math.abs(a - s) < 11 && gap > 2.9)) continue
    if (!w.claim(x, z, k === 0 ? 2.9 : 1.4, 2.3)) continue
    w.beside(s, q, gap, () => [skylight, chimney, vent, chimney][k](g, r), { yaw: k === 2 ? r() * 6 : r.range(-0.3, 0.3) })
  }
  for (let i = 0; i < 4; i++) w.beside(M.tower + 8 + i * 12.5, 1, 3, () => chevrons(g, -1, YEL))
  washing(w, M.roof2 - 6, 8.6)
  washing(w, M.slope + 48, 8.4)
}
