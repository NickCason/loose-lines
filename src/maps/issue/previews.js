// The pictures that hang in the frames: what comes next, as it looks from the road. Each is a list of shapes from back to front, [x, y] in metres, the eye 2 m up:
// { P: polygon, color, ink: true for solid black, w: weight of the line round it } or { line: [[x, y] ...], w }
import { cloud, disc, star } from './brush.js'
import { mix } from './looks.js'
const EYE = 2,
  box = (x0, y0, x1, y1) => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ],
  /** ground and road as far as the eye can see */
  way = (land, road, w = 8.5) => [
    { P: box(-14, -1, 14, EYE), color: land },
    {
      P: [
        [-w * 1.5, -1],
        [w * 1.5, -1],
        [0.25, EYE],
        [-0.25, EYE]
      ],
      color: road,
      w: 3.4
    },
    {
      line: [
        [-14, EYE],
        [14, EYE]
      ],
      w: 2.6
    }
  ],
  blocks = (r, list, color) =>
    list.flatMap(([x, w, h]) => [
      { P: box(x, EYE, x + w, EYE + h), color, w: 2.4 },
      { P: box(x + w * 0.62, EYE, x + w, EYE + h), ink: true },
      ...Array.from({ length: Math.floor(h / 1.1) }, (_, i) => ({
        P: box(x + 0.3, EYE + 0.4 + i * 1.1, x + w * 0.5, EYE + 0.9 + i * 1.1),
        ink: true
      }))
    ])
export const PREVIEW = {
  harbour: (r) => [
    { P: disc(-3.5, EYE + 1.2, 3.4, 22), color: mix(0, 0, 3), w: 3 },
    { P: box(-14, EYE - 0.5, 14, EYE + 0.5), color: mix(3, 1, 0) },
    ...way(mix(0, 1, 2), mix(0, 1, 1)),
    {
      P: [
        [4.4, EYE + 0.4],
        [9.8, EYE + 0.4],
        [9.2, EYE + 1],
        [8.4, EYE + 1.1],
        [8.2, EYE + 5.4],
        [5.9, EYE + 5.4],
        [5.7, EYE + 1.1],
        [4.9, EYE + 1]
      ],
      ink: true
    },
    { P: box(5.75, EYE + 1.2, 8.4, EYE + 2), color: mix(0, 3, 3) },
    {
      line: [
        [-10, EYE],
        [-10, 9],
        [-3, 9.6]
      ],
      w: 4
    },
    {
      line: [
        [-10, 7.4],
        [-6.5, 9.2]
      ],
      w: 3
    },
    {
      line: [
        [-3.4, 9.5],
        [-3.4, 6]
      ],
      w: 2
    }
  ],
  museum: (r) => [
    { P: box(-14, EYE, 14, 14), color: mix(1, 2, 0) },
    ...way(mix(0, 0, 1), mix(2, 0, 1), 6),
    ...[-10.5, -6.6, 5, 9].flatMap((x) => [
      { P: box(x, 0.8, x + 1.9, 11), color: 0xffffff, w: 3 },
      { P: box(x + 1.2, 0.8, x + 1.9, 11), ink: true },
      { P: box(x - 0.5, 10.4, x + 2.4, 11.4), color: 0xffffff, w: 3 }
    ]),
    { P: box(-4.4, 0.6, 2.6, 2.4), color: mix(0, 1, 2), w: 3 },
    { P: disc(-0.9, 4.6, 1.5, 16), color: mix(0, 0, 2), w: 3 },
    { P: disc(-0.9, 5.6, 1.1, 16), color: mix(0, 0, 2) }
  ],
  volcano: (r) => [
    { P: cloud(1.5, 9.6, 9, 3, r, 5), color: 0xffffff, w: 3 },
    ...way(mix(0, 1, 2), mix(0, 0, 2)),
    {
      P: [
        [-9, EYE],
        [9, EYE],
        [3.2, 9.2],
        [2, 8.7],
        [0.6, 9.4],
        [-0.8, 8.8],
        [-2.2, 9.3]
      ],
      color: mix(0, 2, 3),
      w: 3.6
    },
    {
      P: [
        [2.6, EYE],
        [9, EYE],
        [3.2, 9.2],
        [2, 8.7]
      ],
      ink: true
    },
    {
      P: [
        [-0.8, 8.8],
        [0.6, 9.4],
        [2, 8.7],
        [1.5, 6.6],
        [0.9, 7.4],
        [0.2, 5.4],
        [-0.3, 7.2]
      ],
      color: mix(0, 3, 3),
      w: 2.4
    },
    {
      P: [
        [-3.4, EYE],
        [-1.6, EYE],
        [-1.6, 4.4],
        [-2.5, 5.1],
        [-3.4, 4.4]
      ],
      color: mix(3, 0, 0),
      w: 3
    },
    { P: disc(-1.95, 3.4, 0.13, 8), ink: true }
  ],
  space: (r) => [
    { P: box(-14, -2, 14, 14), ink: true },
    { P: disc(4.4, 7.6, 2.9, 24), color: mix(0, 2, 3), w: 2 },
    {
      P: [
        [0, 6.6],
        [4, 6.2],
        [9.4, 8.4],
        [8.8, 9.2],
        [4.6, 7.4],
        [0.4, 7.4]
      ],
      color: mix(3, 0, 0)
    },
    ...Array.from({ length: 26 }, (_, i) => {
      const x = -11 + r() * 22,
        y = 0.4 + r() * 11
      return { P: star(4, 0.12 + r() ** 3 * 0.5, 0.25, i).map(([a, b]) => [a + x, b + y]), color: 0xffffff }
    }),
    {
      P: [
        [-11, -1],
        [11, -1],
        [0.3, EYE],
        [-0.3, EYE]
      ],
      color: mix(1, 0, 0),
      w: 3
    }
  ],
  roofs: (r) => [
    { P: box(-14, EYE, 14, 14), color: mix(3, 2, 0) },
    { P: disc(-4.5, 8.6, 2.4, 22), color: mix(0, 0, 2) },
    ...blocks(
      r,
      [
        [-11.5, 3.4, 4.4],
        [-7.6, 2.6, 2.6],
        [3.6, 3, 3.6],
        [7.4, 4, 6]
      ],
      mix(2, 1, 0)
    ),
    ...way(mix(1, 1, 0), mix(1, 0, 0)),
    {
      line: [
        [1.4, EYE],
        [1.9, 5],
        [3.3, 5],
        [3.8, EYE]
      ],
      w: 3
    },
    {
      P: [
        [1.4, 5],
        [3.8, 5],
        [3.8, 7.4],
        [2.6, 8.6],
        [1.4, 7.4]
      ],
      ink: true
    }
  ],
  bank: (r) => [
    { P: cloud(-6, 8, 6, 2.2, r, 4), color: 0xffffff, w: 2.6 },
    ...blocks(
      r,
      [
        [-11.5, 3, 6.4],
        [-8.2, 2.6, 4.2],
        [6.6, 2.6, 5.4],
        [9.4, 3, 7]
      ],
      mix(0, 3, 3)
    ),
    ...way(mix(0, 0, 1), mix(1, 0, 0)),
    { P: disc(3, 4.6, 2.5, 22).map(([x, y]) => [3 + (x - 3) * 1.35, y]), color: mix(0, 1, 0), w: 3.4 },
    { P: disc(-0.2, 4.7, 0.8, 12), color: mix(0, 2, 0), w: 2.4 },
    { P: box(1.2, EYE, 2, 2.9), ink: true },
    { P: box(4.2, EYE, 5, 2.9), ink: true }
  ]
}
