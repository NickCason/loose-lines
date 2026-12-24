// Panel 1. The bank, at noon: the start, the masthead of the paper, a street of houses, and somebody's savings.
import { STUFF } from '../../ink/dots.js'
import { black, caption, card, disc, fat, flat, letters, rect, shape, star } from './brush.js'
import { door, house, hydrant, lamp, pane, sack } from './city.js'
import { paint } from './frames.js'
import { mix, CYAN, GREEN, ORANGE, RED, WHITE, YEL } from './looks.js'
import { M, START } from './road.js'
const PINK = mix(0, 1, 0),
  STONE = mix(0, 0, 1)

/** The name of the paper, as big as names of papers are. */
function masthead(w) {
  const g = w.s
  w.onRoad(
    START,
    0,
    () => {
      for (const q of [-1, 1])
        g.at(q * 12.6, 0, 0, 0, () =>
          g.object({ kind: 'stone', hp: Infinity, solid: { w: 2.2, d: 2.2, x: 0, z: 0, y: -1, h: 9 }, name: 'MASTHEAD', detail: 0 }, () => {
            g.box(0, -0.5, 0, 2, 9.2, 2, RED, { shard: 3, pen: { w: 3, rank: 0 } })
            g.box(0, -0.5, 0, 2.8, 1.5, 2.8, WHITE, { shard: 3, pen: { w: 2.6, rank: 0 } })
            for (let i = 0; i < 5; i++) black(g, () => rect(g, -0.7, 1.8 + i * 1.35, 0.7, 2.5 + i * 1.35, 1.03, 0))
          })
        )
      // what they carry is not a thing that can break, and throws no shadow: that would be a black bar across the road
      {
        black(g, () => g.box(0, 7.9, -0.5, 28.6, 0.8, 1.2, 0, { lines: false, shard: 9 }))
        // the star behind the name
        card(g, () =>
          shape(
            g,
            star(15, 15.5, 0.8, 0.1, g.r).map(([x, y]) => [x, 11.6 + y * 0.34]),
            -0.7,
            CYAN,
            { w: 4 }
          )
        )
        fat(g, 'SIDEWAYS!', 0, 8.7, 0.2, 5.2, { fat: 0.25, deep: 1.5, color: YEL, side: RED, wobble: 0.35, slant: 0.1, track: 1 })
        g.at({ x: 0, y: 5.8, z: 0.6, roll: 0 }, () => caption(g, ['THE COMIC YOU DRIVE THROUGH'], 0.92, { color: WHITE }))
        g.at({ x: -12.6, y: 9.2, z: 1.2, roll: 0.06 }, () => caption(g, ['ISSUE', 'NO. 1'], 0.9, { color: WHITE }))
        g.at({ x: 12.8, y: 9.6, z: 1.2, roll: -0.05 }, () => caption(g, ['STILL', '10 CENTS'], 0.62, { color: WHITE }))
      }
    },
    { yaw: Math.PI }
  )
}
/** One pig, china, the size of a warehouse. Drawn standing on y = 0, its snout to the right. */
function pig(g, on) {
  return g.object({ kind: 'glass', hp: 13, on, solid: false, name: 'PIGGY BANK', score: 500, detail: 0, shard: 1.6 }, () => {
    for (const [x, z] of [
      [-4.6, 2.2],
      [4, 2.2],
      [-4.6, -2.4],
      [4, -2.4]
    ])
      g.lathe(
        [
          [1.25, 0],
          [1.4, 0.7],
          [1.7, 3.6]
        ],
        PINK,
        { x, z, seg: 10, rings: [0, 1], pen: { w: 3, rank: 0 } }
      )
    g.blob(0, 6.6, 0, 8.2, 5.2, 4.8, PINK, { seg: 22, rough: 0.01 })
    g.at({ x: 7.6, y: 7.2, z: 0, yaw: Math.PI / 2 }, () => {
      g.blob(0, 0.4, 0.2, 3.2, 3.2, 2.9, PINK, { seg: 16, rough: 0.01 })
      g.at({ x: 0, y: 0, z: 2.6, pitch: Math.PI / 2 }, () =>
        g.lathe(
          [
            [1.5, 0],
            [1.45, 1.3],
            [0, 1.35]
          ],
          mix(0, 2, 1),
          { seg: 14, rings: [0, 1], pen: { w: 3, rank: 0 } }
        )
      )
      black(g, () => {
        for (const q of [-0.55, 0.55])
          shape(
            g,
            disc(q, 0, 0.3, 10).map(([x, y]) => [x, y * 1.4]),
            4.0,
            0,
            { lines: false }
          )
      })
      for (const q of [-1, 1]) {
        card(g, () => g.blob(q * 1.35, 1.75, 2.45, 0.62, 0.8, 0.3, WHITE, { seg: 9, rough: 0 }))
        black(g, () => g.blob(q * 1.25, 1.75, 2.75, 0.26, 0.4, 0.14, 0, { seg: 7, rough: 0 }))
        g.face(
          [
            [q * 1.2, 2.9, 0.6],
            [q * 2.7, 2.4, 0.2],
            [q * 2.9, 4.6, 1]
          ],
          mix(0, 2, 0),
          { both: true }
        )
        g.path(
          [
            [q * 1.2, 2.9, 0.62],
            [q * 2.9, 4.6, 1.02],
            [q * 2.7, 2.4, 0.22]
          ],
          { w: 3, rank: 0 }
        )
        g.line([q * 0.7, 3, 2.6], [q * 1.9, 2.7, 2.6], { w: 4, rank: 0 })
      }
    })
    const curl = []
    for (let i = 0; i < 16; i++) curl.push([-8 - i * 0.12, 7.4 + Math.sin(i * 0.9) * 0.8, Math.cos(i * 0.9) * 0.8])
    g.path(curl, { w: 6, rank: 0, over: 0 })
    black(g, () => g.box(0.4, 11.55, 0, 3.6, 0.3, 0.5, 0, { lines: false, shard: 9 }))
  })
}
function savings(w, s) {
  const g = w.s,
    r = w.r
  w.beside(s, -1, 6.5, () => {
    const W = 25,
      D = 13,
      H = 7.4,
      group = 9001
    // steps, and the wall behind the columns, with a hole in it that was not there this morning
    g.object({ kind: 'stone', hp: 12, drag: 0.1, group, name: 'STEPS', solid: { w: W, d: 3, x: 0, z: -1, y: 0, h: 0.9 } }, () => {
      for (let i = 0; i < 3; i++)
        g.box(0, i * 0.3, -1.6 - i * 0.35, W + 1.4 - i * 0.7, 0.3, 3.6, WHITE, { shard: 5, pen: { w: 2, rank: 1 } })
    })
    const base = g.object(
      { kind: 'stone', hp: 12, drag: 0.18, group, name: 'THE BANK', solid: { w: W, d: D - 3, x: 0, z: -D / 2 - 2.4, y: 0, h: H } },
      () => {
        g.at(0, 0, -3.4, 0, () => {
          g.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, H, 0], [-W / 2, H, 0], STONE, { shard: 2.4 })
          for (const q of [-1, 1])
            g.at({ x: (q * W) / 2, y: 0, z: -(D - 3) / 2, yaw: (q * Math.PI) / 2 }, () =>
              g.quad([-(D - 3) / 2, 0, 0], [(D - 3) / 2, 0, 0], [(D - 3) / 2, H, 0], [-(D - 3) / 2, H, 0], STONE, { shard: 3 })
            )
          for (const x of [-9.6, -5.2, 5.4, 9.6]) pane(g, r, x, 1.8, 1.9, 3.6, 0.05)
          door(g, r, 0, 0.9, { w: 2.6, h: 4.2, color: mix(0, 2, 3), step: false })
        })
      }
    )
    for (const x of [-11.4, -7.4, -3.3, 3.3, 7.4, 11.4])
      g.object({ kind: 'stone', hp: 9, drag: 0.08, group, name: 'COLUMN', solid: { w: 1.5, d: 1.5, x, z: -1.8, y: 0, h: H } }, () => {
        g.box(x, 0.9, -1.8, 1.7, 0.4, 1.7, WHITE, { shard: 9, pen: { w: 2 } })
        g.lathe(
          [
            [0.72, 1.3],
            [0.62, H - 0.9],
            [0.9, H - 0.4]
          ],
          WHITE,
          { x, z: -1.8, seg: 12, rings: [0, 1], pen: { w: 2.2 } }
        )
        g.box(x, H - 0.4, -1.8, 1.9, 0.4, 1.9, WHITE, { shard: 9, pen: { w: 2 } })
        for (const a of [-0.35, 0, 0.35])
          g.line([x + Math.sin(a) * 0.72, 1.4, -1.8 + Math.cos(a) * 0.74], [x + Math.sin(a) * 0.64, H - 1, -1.8 + Math.cos(a) * 0.66], {
            w: 1.5,
            rank: 2
          })
      })
    const top = g.object({ kind: 'stone', hp: 12, on: base, group, solid: false, name: 'PEDIMENT', detail: 0 }, () => {
      g.box(0, H, -D / 2 - 0.2, W + 1.4, 1.5, D - 0.4, WHITE, { shard: 4, pen: { w: 3, rank: 0 }, skip: '' })
      g.extrude(
        [
          [-W / 2 - 0.7, H + 1.5],
          [W / 2 + 0.7, H + 1.5],
          [0, H + 4.7]
        ],
        -1.6,
        -0.4,
        WHITE,
        { shard: 4, pen: { w: 3.4, rank: 0 } }
      )
      black(g, () =>
        g.face(
          [
            [-W / 2 + 2.4, H + 1.85, -0.36],
            [W / 2 - 2.4, H + 1.85, -0.36],
            [0, H + 4.1, -0.36]
          ],
          0,
          { shard: 9 }
        )
      )
      letters(g, 'FIRST NATIONAL PIGGY', 0, H + 0.35, 0.36, 0.86, { w: 3, rank: 0, over: 0, slant: 0, kind: 3 })
      flat(g, () => shape(g, disc(0, H + 2.75, 0.75, 14), -0.3, YEL, { w: 2.6 }))
      letters(g, '$', 0, H + 2.4, -0.2, 0.72, { w: 4, rank: 0 })
    })
    g.at(0, H + 1.5, -D / 2 - 1.4, 0, () => pig(g, top))
  })
}
/** A row of flats, let by the letter: the noise the corner makes, as tall as a house, with people living in it. */
function noise(w) {
  const g = w.s,
    r = w.r.fork('noise'),
    text = 'SKREEEE',
    n = text.length
  ;[...text].forEach((ch, i) => {
    const s = M.corner + 1 + (i / (n - 1)) * (M.end - M.corner - 3)
    w.beside(s, 1, 7.4, () => {
      const c = [RED, YEL, CYAN][i % 3],
        group = 9300 + i
      const id = g.object(
        {
          kind: 'stone',
          hp: 11,
          drag: 0.13,
          group,
          name: 'LOUD NOISE',
          score: 120,
          solid: { w: 8.4, d: 4.4, x: 0, z: 0, y: 0, h: 13 },
          detail: 0,
          shard: 2
        },
        () =>
          fat(g, ch, 0, 0, 0, 13.4, {
            fat: 0.27,
            deep: 4.2,
            color: c,
            side: c,
            wobble: 0.25,
            on: (gg, P, z) => {
              // a window wherever the stroke is straight enough for one
              let left = 1.4
              for (let k = 1; k < P.length; k++) {
                const [a, b] = [P[k - 1], P[k]],
                  l = Math.hypot(b[0] - a[0], b[1] - a[1])
                for (let t = left; t < l; t += 2.5)
                  pane(gg, r, a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l - 0.7, 1.05, 1.5, z + 0.04, {
                    lit: r() < 0.2,
                    sill: false
                  })
                left = Math.max(1.1, left - l)
                while (left < 0) left += 2.5
              }
            }
          })
      )
      g.object({ kind: 'metal', hp: 5, on: id, solid: false, name: 'AERIAL', detail: 1 }, () => {
        g.line([0.6, 13, 0], [0.6, 16.4, 0], { w: 3, rank: 0 })
        for (let k = 0; k < 3; k++) g.line([-0.4, 16 - k * 0.7, 0], [1.6, 16 - k * 0.7, 0], { w: 2, rank: 1 })
      })
    })
  })
}
export function bank(w) {
  const g = w.s,
    r = w.r.fork('bank')
  // ---- what is painted on the sheets
  for (const [side, k] of [
    ['top', 0.55],
    ['left', 0.8],
    ['right', 0.85],
    ['bottom', 0.7]
  ])
    paint(w, 'bank', side, (g, L, free) => skyline(g, r, -L, L, k, { free }))
  masthead(w)
  noise(w)
  savings(w, 141)
  // ---- the street on the left: paper shop, tailor for capes, and people who have seen it all
  const row = [
    [
      8,
      {
        w: 13,
        h: 15,
        color: CYAN,
        shop: { name: 'CAPES MENDED', color: WHITE, awning: RED, sign: YEL },
        board: ['WHILE YOU', 'HOVER'],
        paint: YEL
      }
    ],
    [23, { w: 11, h: 24, color: RED, top: 'tank' }],
    [35.5, { w: 9, h: 18, color: YEL, shop: { name: 'NEWS', color: WHITE, awning: CYAN, sign: RED } }],
    [48, { w: 12, h: 29, color: WHITE, trim: RED, top: 'tank' }],
    [91, { w: 12, h: 22, color: ORANGE, shop: { name: 'MASKS', color: WHITE, awning: GREEN, sign: CYAN } }],
    [104, { w: 11, h: 31, color: mix(2, 2, 0), top: 'tank' }],
    [117, { w: 12, h: 19, color: RED, board: ['LEARN TO', 'LURK!'], paint: YEL }],
    [130, { w: 10, h: 26, color: CYAN, trim: YEL }]
  ]
  for (const [s, o] of row) w.beside(s, 1, 5.5, () => house(w, r, { d: 13, lean: 2, ...o }))
  for (const [s, gap, o] of [
    [18, 17, { w: 13, h: 11, color: RED, shop: { name: 'PIE', color: WHITE, awning: YEL, sign: CYAN } }],
    [36, 21, { w: 12, h: 16, color: YEL, board: ['EXPLOSIONS', 'WHOLESALE'], paint: WHITE, letter: 1 }],
    [54, 18, { w: 14, h: 10, color: CYAN, shop: { name: 'PIANO MOVERS', color: WHITE, awning: null, sign: YEL } }],
    [92, 20, { w: 12, h: 13, color: WHITE, trim: RED, top: 'tank' }],
    [109, 17, { w: 12, h: 9, color: ORANGE, shop: { name: 'ALIBIS', color: WHITE, awning: CYAN, sign: RED } }]
  ])
    w.beside(s, -1, gap, () => house(w, r, { d: 11, lean: 1, ...o }))
  for (const s of [16, 42, 84, 110, 136]) w.beside(s, 1, 2.6, () => lamp(g))
  for (const s of [12, 40, 96, 122]) w.beside(s, -1, 2.6, () => lamp(g))
  for (const [s, q] of [
    [29, 1],
    [98, 1],
    [24, -1],
    [88, -1]
  ])
    w.beside(s, q, 2.2, () => hydrant(g))
  for (let i = 0; i < 9; i++) w.beside(124 + r() * 32, -1, 2.4 + r() * 2.6, () => sack(g, r, 0.9 + r() * 0.5), { yaw: r() * 6 })
}
/** Houses too far away to go to: flat colour, black sides, black windows. */
export function skyline(
  g,
  r,
  x0,
  x1,
  k = 1,
  { color = mix(0, 1, 2), near = [mix(0, 2, 3), mix(0, 1, 2), WHITE], base = 0, lit = 0, free = () => true } = {}
) {
  for (let layer = 0; layer < 2; layer++)
    for (let x = x0 - 2; x < x1; ) {
      const wd = r.range(7, 13),
        h = (layer ? r.range(7, 17) : r.range(15, 32)) * k,
        x2 = Math.min(x1, x + wd),
        a = Math.max(x0, x),
        z = layer * 0.3,
        side = Math.max(a, x2 - wd * 0.3)
      if (x2 - a > 2 && free(a, x2)) {
        const c = layer ? r.pick(near) : color
        rect(g, a, base - 1, x2, base + h, z, c, { shard: 9 })
        black(g, () => rect(g, side, base - 1, x2, base + h, z + 0.05, 0))
        for (let y = base + 1.6; y < base + h - 2.2; y += 2.9)
          if (r() < 0.82)
            for (let u = a + 0.9; u < (lit ? x2 : side) - 1.2; u += 2.1)
              if (r() < 0.9) {
                const on = r() < lit
                if (on || u < side - 1.2)
                  g.material(on ? STUFF.scene : STUFF.black, () => rect(g, u, y, u + 1.1, y + 1.5, z + 0.07, on ? mix(0, 0, 3) : 0))
              }
        g.path(
          [
            [a, base, z + 0.1],
            [a, base + h, z + 0.1],
            [x2, base + h, z + 0.1]
          ],
          { w: 3, rank: 0, over: 0.1 }
        )
        if (r() < 0.3) g.line([a + 2, base + h, z + 0.1], [a + 2, base + h + 3.4, z + 0.1], { w: 2.4, rank: 0 })
      }
      x += wd * r.range(0.8, 1.15)
    }
}
