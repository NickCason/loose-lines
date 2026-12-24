// Stickers, for whoever can not read yet: what one meets on each sheet, drawn with a fat pen and cut out along the edge. A sticker is a list of shapes in a square of 100 by 100; nothing here needs a browser.
import { curve } from './ink.js'

const INK = '#2c2833',
  CUT = '#fffdf6',
  f = (v) => v.toFixed(1),
  /** '30,92 26,72': points, written so that one can still see the drawing. */
  P = (s) => (typeof s === 'string' ? s.split(' ').map((p) => p.split(',').map(Number)) : s),
  /** A soft closed shape through these points; a shape with corners; an egg; a line; a tube, which is a line with an outline of its own; and a path as it stands. */
  soft = (s, fill) => ({ d: curve(P(s), true), fill }),
  hard = (s, fill) => ({
    d:
      'M' +
      P(s)
        .map((p) => p.map(f).join(' '))
        .join('L') +
      'Z',
    fill
  }),
  egg = (x, y, rx, ry, fill, w = 2.6) => ({
    d: `M${f(x - rx)} ${f(y)}A${f(rx)} ${f(ry)} 0 1 1 ${f(x + rx)} ${f(y)}A${f(rx)} ${f(ry)} 0 1 1 ${f(x - rx)} ${f(y)}Z`,
    fill,
    w
  }),
  line = (s, w = 2.6, col = INK) => ({ d: curve(P(s)), line: true, w, col }),
  tube = (s, w, fill) => ({ d: curve(P(s)), line: true, tube: true, w, col: fill }),
  path = (d, fill) => ({ d, fill }),
  /** Dots without an outline. */
  dot = (x, y, r, col = INK) => egg(x, y, r, r, col, 0),
  /** The same on the other side of the middle. make: with x, which does that to a number, and m, which does it to points. */
  both = (make) => [
    make(
      (x) => x,
      (s) => s
    ),
    make(
      (x) => 100 - x,
      (s) => P(s).map(([x, y]) => [100 - x, y])
    )
  ],
  /** Two eyes that look at you, and a mouth. k: how big; look: a little to one side. */
  face = (x, y, gap, k = 1, { look = 0, mouth = 1, col = INK, cheeks = '#f29a8e' } = {}) => [
    ...[-gap, gap].flatMap((d) => [
      egg(x + d, y, 4.2 * k, 5.2 * k, '#fff', 1.8),
      dot(x + d + look, y + 0.8 * k, 2.4 * k),
      dot(x + d + look + 0.9 * k, y - 0.6 * k, 0.8 * k, '#fff')
    ]),
    ...(cheeks ? [-gap, gap].map((d) => dot(x + d * 1.55, y + 7.5 * k, 2.8 * k, cheeks)) : []),
    ...(mouth
      ? [
          line(
            [
              [x - 5 * k, y + 7.5 * k],
              [x, y + (7.5 + 3.5 * mouth) * k],
              [x + 5 * k, y + 7.5 * k]
            ],
            2.2,
            col
          )
        ]
      : [])
  ],
  /** The nose of a cat or a rabbit, and what comes under it. */
  snout = (y) => [
    hard(
      [
        [46, y],
        [54, y],
        [50, y + 4.5]
      ],
      '#e8788a'
    ),
    line(
      [
        [50, y + 5],
        [47.5, y + 8.5],
        [43, y + 7.5]
      ],
      2.2
    ),
    line(
      [
        [50, y + 5],
        [52.5, y + 8.5],
        [57, y + 7.5]
      ],
      2.2
    )
  ],
  star = (x, y, R, r, n, fill, a = -Math.PI / 2) =>
    hard(
      Array.from({ length: n * 2 }, (_, i) => {
        const q = i % 2 ? r : R,
          t = a + (i * Math.PI) / n
        return [x + Math.cos(t) * q, y + Math.sin(t) * q]
      }),
      fill
    )

const DRAW = {
  cat: () => [
    tube('70,86 88,84 92,68 84,60', 8, '#f0a24a'),
    soft('30,92 26,72 34,54 50,50 66,54 74,72 70,92 50,94', '#f0a24a'),
    soft('40,91 40,72 50,62 60,72 60,91 50,93', '#fbe3bd'),
    ...both((x) => egg(x(39), 91, 7, 4.5, '#fbe3bd')),
    ...both((_, m) => hard(m('23,32 22,6 44,18'), '#f0a24a')),
    ...both((_, m) => hard(m('27,24 26,12 36,18'), '#f6b8a8')),
    egg(50, 34, 28, 22, '#f0a24a'),
    line('50,13 50,21', 3.4, '#c9702a'),
    ...both((_, m) => line(m('42,14 43,20'), 3.4, '#c9702a')),
    ...face(50, 31, 12, 1.15, { mouth: 0 }),
    ...snout(37),
    ...both((_, m) => line(m('28,41 12,38'), 1.8)),
    ...both((_, m) => line(m('28,44 13,47'), 1.8))
  ],
  gull: () => [
    line('50,66 48,90 40,92', 3.4, '#ee8a1d'),
    line('60,66 60,90 52,93', 3.4, '#ee8a1d'),
    soft('24,50 36,42 58,42 80,50 96,54 80,64 54,72 32,66', '#ffffff'),
    soft('44,50 66,48 90,58 70,64 52,62', '#b5c1cd'),
    line('62,56 80,59', 1.8),
    egg(28, 32, 15, 14, '#ffffff'),
    hard('16,30 0,36 15,40', '#f2a21c'),
    egg(24, 29, 4, 4.8, '#fff', 1.8),
    dot(23, 30, 2.3),
    line('16,21 25,21', 2.4),
    dot(33, 38, 3, '#f29a8e')
  ],
  fish: () => [
    soft('68,50 90,28 97,34 90,50 97,66 90,72', '#ef7d3a'),
    soft('42,30 54,14 68,18 66,36', '#ef7d3a'),
    soft('5,52 22,32 46,26 68,38 78,50 68,62 46,74 22,70', '#f6a63c'),
    ...[36, 48, 60].map((x) =>
      line(
        [
          [x, 38],
          [x + 6, 50],
          [x, 62]
        ],
        2.6,
        '#cf6a1e'
      )
    ),
    egg(23, 46, 6, 7, '#fff', 1.8),
    dot(22, 47, 3.4),
    line('8,57 15,62 22,60', 2.4),
    ...[
      [6, 30, 3],
      [12, 18, 4],
      [3, 12, 2.4]
    ].map(([x, y, r]) => egg(x + 4, y, r, r, '#cfe6f5', 1.6))
  ],
  icecream: () => [
    hard('31,50 69,50 50,97', '#dfa65c'),
    line('40,52 57,80', 1.8, '#a96c2c'),
    line('60,52 43,80', 1.8, '#a96c2c'),
    egg(36, 42, 16, 13, '#f3a0b6'),
    egg(64, 42, 16, 13, '#fbe08e'),
    egg(50, 25, 18, 16, '#93d0a4'),
    ...face(50, 23, 7, 0.9),
    line('52,6 56,0 63,0', 2.2),
    egg(50, 7, 5, 5, '#d8342c')
  ],
  dragon: () => [
    ...P('84,82 64,86 44,84 40,58 58,56 76,48').map(([x, y]) => star(x, y, 13, 6, 3, '#e8b23a', x * 0.1)),
    tube('94,92 74,88 46,88 26,78 32,62 56,62 80,58 82,40 62,32', 13, '#c93a2c'),
    tube('58,20 66,8 76,6', 4, '#e8b23a'),
    tube('48,17 52,5 61,1', 4, '#e8b23a'),
    soft('12,34 16,24 34,16 56,16 70,26 68,40 50,46 28,46 14,42', '#c93a2c'),
    soft('12,38 26,38 44,42 34,48 18,46', '#f3d9a4'),
    line('14,40 28,41 44,39', 2.2),
    egg(44, 26, 5.4, 6.4, '#fff', 1.8),
    dot(42, 27, 3.2),
    line('36,17 48,17', 3),
    dot(17, 31, 1.8),
    line('16,44 6,54 10,66', 2.2),
    line('26,47 22,58 28,68', 2.2)
  ],
  crane: () => [
    hard('42,58 8,34 36,66', '#ffffff'),
    hard('8,34 0,46 15,39', '#d8342c'),
    hard('58,56 97,32 64,66', '#e6e0d2'),
    hard('54,56 80,6 66,62', '#d9d2c2'),
    hard('36,66 50,48 66,64 50,84', '#ffffff'),
    hard('40,60 28,4 60,58', '#ffffff'),
    line('42,58 34,26', 1.6, '#a79f90'),
    line('50,50 50,82', 1.6, '#a79f90'),
    dot(9, 38, 1.5)
  ],
  lantern: () => [
    line('50,0 50,12', 2.6),
    line('50,82 50,98', 4, '#e8b23a'),
    line('44,82 42,94', 3, '#e8b23a'),
    line('56,82 58,94', 3, '#e8b23a'),
    hard('36,10 64,10 66,18 34,18', '#5a3a2a'),
    egg(50, 47, 34, 30, '#dc3a2a'),
    ...both((_, m) => line(m('34,20 24,47 34,74'), 2, '#8e1f18')),
    line('50,18 50,28', 2, '#8e1f18'),
    line('50,66 50,76', 2, '#8e1f18'),
    hard('36,76 64,76 62,84 38,84', '#5a3a2a'),
    ...face(50, 42, 11, 1.2, { cheeks: '#f59a62' })
  ],
  compasses: () => [
    line('12,90 44,98 82,90', 2.4, '#2f5fa8'),
    hard('42,30 50,34 26,84 18,94 20,80', '#8fb4d8'),
    hard('58,30 50,34 72,80 80,78', '#8fb4d8'),
    hard('70,76 80,74 86,88 84,95 78,92', '#f2b83a'),
    hard('79,92 85,90 84,97', INK),
    line('36,60 50,56 64,60', 3.4),
    line('50,2 50,9', 7, '#8fb4d8'),
    egg(50, 25, 19, 18, '#c9d8e6'),
    ...face(50, 23, 7.5, 1)
  ],
  robot: () => [
    ...both((_, m) => tube(m('28,66 12,70 10,84'), 5, '#8fb4d8')),
    hard('30,58 70,58 72,90 28,90', '#3f74b8'),
    egg(50, 74, 8, 8, '#f2c230'),
    line('50,74 54,69', 2),
    line('50,16 50,5', 2.6),
    egg(50, 5, 4, 4, '#d8342c'),
    path('M24 16L76 16Q82 16 82 22L82 50Q82 56 76 56L24 56Q18 56 18 50L18 22Q18 16 24 16Z', '#8fb4d8'),
    ...both((x) => egg(x(15), 36, 4, 7, '#d8342c')),
    ...face(50, 33, 13, 1.35, { cheeks: null }),
    ...both((x) => egg(x(38), 93, 8, 4.5, '#2c4f86'))
  ],
  gear: () => [star(50, 50, 47, 36, 9, '#5d89bd'), egg(50, 50, 32, 32, '#a9c6e2'), ...face(50, 46, 12, 1.4)],
  sun: () => [
    star(50, 50, 48, 32, 11, '#f7941d'),
    egg(50, 50, 30, 30, '#fdd043'),
    ...both((x) => path(`M${f(x(24))} 40L${f(x(48))} 40Q${f(x(48))} 56 ${f(x(36))} 56Q${f(x(24))} 56 ${f(x(24))} 40Z`, INK)),
    line('46,42 54,42', 3.4),
    line('36,63 50,71 64,63', 3),
    ...both((x) => dot(x(28), 62, 4, '#f59a62'))
  ],
  dino: () => [
    ...P('44,34 53,38 64,44 75,53 84,64').map(([x, y]) => star(x, y, 11, 5, 3, '#f2a21c', -Math.PI / 2 + (x - 44) * 0.018)),
    ...[42, 62].map((x) =>
      hard(
        [
          [x - 6, 70],
          [x + 6, 70],
          [x + 6, 93],
          [x - 7, 93]
        ],
        '#4b9a4e'
      )
    ),
    soft('97,88 82,82 70,80 50,82 36,76 31,60 30,40 24,32 10,32 4,24 8,12 24,6 40,12 44,28 46,42 62,46 78,58 90,74', '#63b85e'),
    soft('38,72 36,56 44,52 58,58 66,74 52,80', '#cdeaa0'),
    egg(24, 17, 4.6, 5.4, '#fff', 1.8),
    dot(23, 18, 2.7),
    dot(9, 20, 1.6),
    line('7,27 16,29 26,26', 2.4),
    dot(31, 26, 3, '#f29a8e')
  ],
  rocket: () => [
    soft('40,82 36,92 44,90 50,100 56,90 64,92 60,82', '#f7941d'),
    ...both((_, m) => hard(m('34,56 16,76 18,88 38,78'), '#d8342c')),
    soft('50,0 64,16 70,44 64,80 50,83 36,80 30,44 36,16', '#fbf4e4'),
    path('M50 0Q61 9 65 22L35 22Q39 9 50 0Z', '#d8342c'),
    egg(50, 44, 15, 15, '#a9d4f0'),
    ...face(50, 41, 6, 0.95)
  ],
  flower: () => [
    tube('50,60 52,78 48,98', 4, '#4b9a4e'),
    soft('52,86 66,74 80,76 70,88', '#63b85e'),
    soft('49,90 36,80 22,84 34,94', '#63b85e'),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 - 0.3
      return egg(50 + Math.cos(a) * 22, 36 + Math.sin(a) * 22, 13, 13, i % 2 ? '#e8569a' : '#f28fbe')
    }),
    egg(50, 36, 18, 18, '#fdd043'),
    ...face(50, 34, 7, 0.95)
  ],
  octopus: () => [
    line('74,58 94,22', 5, '#b5642c'),
    line('80,60 99,28', 5, '#b5642c'),
    soft('24,64 20,40 28,16 48,5 68,14 78,38 74,64 50,68', '#e2583e'),
    ...[
      [34, 14, 3.4],
      [64, 20, 3],
      [28, 28, 2.4]
    ].map(([x, y, r]) => dot(x, y, r, '#f39a7e')),
    ...face(48, 36, 12, 1.5),
    path('M8 62L92 62Q90 94 64 96L36 96Q10 94 8 62Z', '#2f5fa8'),
    line('14,74 30,79 50,74 70,79 86,74', 3, '#fdf8ea'),
    tube('26,62 20,58 12,66 16,80 8,84', 7, '#e2583e'),
    tube('66,60 74,57 80,66 74,78 84,84', 7, '#e2583e'),
    ...P('13,70 15,78 79,70 76,77').map(([x, y]) => dot(x, y, 1.7, '#fbd3c4'))
  ],
  bowl: () => [
    line('38,30 34,18 42,10 38,2', 3.4, '#c9c0cf'),
    line('56,30 52,18 60,10 56,2', 3.4, '#c9c0cf'),
    line('60,50 96,20', 4.4, '#b5642c'),
    line('66,52 99,28', 4.4, '#b5642c'),
    egg(50, 52, 42, 15, '#e9a94c'),
    ...P('22,48 36,44 50,48').map(([x, y]) =>
      line(
        [
          [x - 8, y + 6],
          [x, y - 3],
          [x + 8, y + 6],
          [x + 14, y]
        ],
        2.6,
        '#fdf1c4'
      )
    ),
    egg(68, 48, 10, 7.5, '#ffffff'),
    egg(68, 48, 5, 4, '#f7941d', 1.6),
    path('M8 54Q50 72 92 54Q92 92 64 95L36 95Q8 92 8 54Z', '#d8342c'),
    ...face(50, 74, 12, 1.2, { cheeks: '#f59a62' })
  ],
  moon: () => [
    path('M60 6A45 45 0 1 0 95 68A37 37 0 1 1 60 6Z', '#fbdc6a'),
    line('20,50 26,54.5 33,51', 3),
    line('31,74 40,77 46,72', 2.8),
    dot(28, 65, 3.8, '#f59a62'),
    star(80, 30, 9, 4, 5, '#fdf1c4'),
    star(66, 48, 5.5, 2.4, 5, '#fdf1c4'),
    soft('16,40 26,12 52,0 72,6 54,14 44,26', '#4d6fc0'),
    egg(74, 7, 5, 5, '#ffffff')
  ],
  snail: () => [
    line('62,24 62,2', 2.8),
    hard('62,2 84,8 62,15', '#d8342c'),
    soft('8,80 8,62 16,52 27,56 32,70 56,78 88,76 98,84 92,92 40,94 16,92', '#e6c36a'),
    tube('13,56 6,38', 3.4, '#e6c36a'),
    tube('22,55 26,37', 3.4, '#e6c36a'),
    egg(6, 35, 5, 5.6, '#fff', 1.8),
    dot(5, 36, 2.6),
    egg(27, 34, 5, 5.6, '#fff', 1.8),
    dot(26, 35, 2.6),
    line('10,72 16,76 23,73', 2.4),
    dot(26, 70, 2.8, '#f29a8e'),
    egg(62, 50, 28, 27, '#b7523a'),
    line(
      Array.from({ length: 26 }, (_, i) => {
        const a = i * 0.52 + 2.6,
          r = 23 * (1 - i / 27)
        return [62 + Math.cos(a) * r, 50 + Math.sin(a) * r]
      }),
      3,
      '#f3cf8e'
    )
  ],
  rabbit: () => [
    tube('78,94 88,40', 4, '#cfd4dc'),
    tube('73,80 90,83', 3.4, '#e8b23a'),
    ...both((_, m) => soft(m('40,40 28,28 26,6 36,0 44,14 48,34'), '#efe3cf')),
    ...both((_, m) => line(m('39,30 34,10'), 4, '#f0b0a4')),
    soft('28,96 30,76 50,70 70,76 72,96', '#6d86b8'),
    egg(50, 52, 26, 23, '#efe3cf'),
    ...face(50, 46, 11, 1.15, { mouth: 0 }),
    hard('46,60 54,60 54,67 46,67', '#ffffff'),
    line('50,61 50,67', 1.6),
    ...snout(52)
  ],
  crown: () => [
    hard('10,84 6,30 28,54 50,14 72,54 94,30 90,84', '#f2b83a'),
    ...P('6,27 50,11 94,27').map(([x, y]) => egg(x, y, 6, 6, '#d8342c')),
    ...face(50, 58, 12, 1.25),
    hard('10,78 90,78 90,90 10,90', '#e09a22'),
    ...[24, 50, 76].map((x, i) => egg(x, 84, 4, 4, ['#4d86c6', '#d8342c', '#4b9a4e'][i], 1.8))
  ],
  whale: () => [
    tube('40,30 40,16 28,10', 4, '#a9d4f0'),
    tube('42,30 43,14 56,9', 4, '#a9d4f0'),
    soft('78,52 82,34 72,22 88,26 99,14 99,32 92,48 88,60', '#3f74b8'),
    soft('3,60 10,40 34,28 60,32 78,48 92,52 88,68 66,82 36,86 12,78', '#4d86c6'),
    soft('4,66 26,70 52,70 72,72 58,83 36,85 14,78', '#e9f1f7'),
    ...[24, 36, 48].map((x) =>
      line(
        [
          [x, 73],
          [x + 3, 83]
        ],
        1.8,
        '#8fb0d0'
      )
    ),
    line('5,65 18,68 32,62', 2.8),
    egg(28, 50, 5, 6, '#fff', 1.8),
    dot(27, 51, 3),
    dot(38, 59, 3.6, '#f29a8e'),
    soft('52,66 66,66 72,78 58,78', '#3f74b8')
  ],
  planet: () => [
    tube('14,60 2,72 20,74 60,58 96,34 98,24 80,30', 5, '#f2b83a'),
    egg(50, 50, 31, 31, '#e8845a'),
    line('24,40 40,34 60,26', 4, '#f3ab84'),
    line('36,76 58,72 76,60', 4, '#c9623a'),
    ...face(50, 40, 11, 1.3),
    tube('12,62 22,73 60,60 84,44', 5, '#f2b83a'),
    star(16, 18, 8, 3.4, 5, '#fdd043')
  ],
  star: () => [star(50, 54, 50, 24, 5, '#fdd043'), ...face(50, 52, 9, 1.25)],
  hand: () => [
    hard('34,82 76,82 78,100 32,100', '#4d86c6'),
    soft('30,60 20,52 22,44 32,47 37,52 37,10 42,3 48,3 52,10 53,40 66,42 76,46 80,56 77,74 72,84 40,84', '#f3c49a'),
    line('53,40 54,54', 2.2),
    line('64,43 65,55', 2.2),
    line('74,47 74,57', 2.2)
  ],
  again: () => [
    tube(
      Array.from({ length: 22 }, (_, i) => [50 + Math.cos(i * 0.245 - 0.9) * 33, 50 + Math.sin(i * 0.245 - 0.9) * 33]),
      9,
      '#e03226'
    ),
    hard('58,6 88,10 76,38', '#e03226')
  ],
  hat: () => [
    ...both((_, m) => tube(m('38,72 36,86'), 5, '#5a4a72')),
    ...both((x) => egg(x(32), 92, 10, 5.5, '#d8342c')),
    path('M26 8Q50 2 74 8L72 58L28 58Z', '#3a3350'),
    path('M27 44L73 44L72 58L28 58Z', '#d8342c'),
    egg(50, 62, 44, 11, '#3a3350'),
    ...[-11, 11].flatMap((d) => [egg(50 + d, 28, 7, 8, '#fff', 1.8), dot(50 + d + 1, 30, 4)]),
    line('40,39 50,42 60,39', 2.6, '#fff')
  ],
  hero: () => [
    star(50, 50, 50, 35, 13, '#fdd043'),
    egg(50, 50, 28, 28, '#f3c49a'),
    path('M20 40Q50 30 80 40Q82 56 66 56Q56 56 50 48Q44 56 34 56Q18 56 20 40Z', '#d8342c'),
    ...[-12, 12].flatMap((d) => [egg(50 + d, 45, 5.6, 5.6, '#fff', 1.6), dot(50 + d, 46, 2.8)]),
    line('39,63 50,69 61,63', 3),
    soft('34,26 44,16 60,18 68,28 52,26', '#5a3a2a')
  ]
}

/** What there is to meet on each sheet: its giant first. */
export const ALBUM = {
  porto: ['cat', 'gull', 'icecream', 'fish'],
  sumi: ['dragon', 'crane', 'lantern'],
  works: ['compasses', 'robot', 'gear'],
  fridge: ['sun', 'dino', 'rocket', 'flower'],
  blackout: ['octopus', 'bowl', 'moon'],
  margins: ['snail', 'rabbit', 'crown'],
  quiet: ['whale', 'planet', 'star'],
  issue: ['hat', 'hero', 'star']
}
/** Every picture there is, those two included that are not stickers: a hand that shows how it is done, and an arrow for once more. */
export const STICKERS = Object.keys(DRAW)
/** The one they get today: the first of this sheet that is not in the album yet; when all of them are, they come round again. have: the names that are in it. n: how many drives there have been. */
export function today(map, have = [], n = 0) {
  const all = ALBUM[map.id] || ALBUM[map.drawn] || ['star', 'sun', 'flower']
  return all.find((k) => !have.includes(k)) || all[n % all.length]
}
/** A sticker as a picture: its shapes in a fat pen, on a white edge that has been cut a little too generously, and a shadow under it. */
export function sticker(name, cls = '') {
  // the colours are written as style, because the interface's own style sheet says that a path is not filled
  const L = (DRAW[name] || DRAW.star)(),
    line = (s, w, col) => `<path d="${s.d}" style="fill:none;stroke:${col};stroke-width:${f(w)}"/>`,
    edge = (col) =>
      L.map((s) =>
        s.line ? line(s, s.w + (s.tube ? 5 : 0) + 8, col) : `<path d="${s.d}" style="fill:${col};stroke:${col};stroke-width:10.5"/>`
      ).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="sticker ${cls}" viewBox="-8 -8 116 118" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<g transform="translate(2 3.4)" opacity=".2">${edge('#2c2320')}</g>${edge(CUT)}` +
    L.map((s) =>
      s.tube
        ? line(s, s.w + 5, INK) + line(s, s.w, s.col)
        : s.line
          ? line(s, s.w, s.col)
          : `<path d="${s.d}" style="fill:${s.fill}${s.w === 0 ? '' : `;stroke:${INK};stroke-width:${f(s.w ?? 2.6)}`}"/>`
    ).join('') +
    '</svg>'
  )
}
