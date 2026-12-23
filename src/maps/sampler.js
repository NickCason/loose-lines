// Every tool in the kit once, side by side: a check that they all work. dev.html?map=sampler
import { drawFigure, WARDROBE } from '../people/figures.js'
export default {
  id: 'sampler',
  name: 'Kit sampler',
  seed: 2,
  margin: 60,
  pal: { a: 0xe2b266, b: 0xdf8f7a, c: 0x86a457, d: 0x5d8fb8, e: 0xf3e3c3, f: 0x8d6b4f },
  theme: {},
  road: [
    [0, 0, 0, 12],
    [120, 0, 0, 12],
    [140, 60, 0, 12],
    [60, 80, 0, 12],
    [-20, 60, 0, 12]
  ],
  build(w) {
    const put = (i, name, fn) =>
      w.stand(6 + i * 7, -12 - (i % 2) * 7, 0, (g) => {
        g.object({ kind: 'wood', name }, () => fn(g))
        g.text(name, 0, 0.05, 3.2, 0.5, { w: 1.2 })
      })
    let i = 0
    put(i++, 'box', (g) => g.box(0, 0, 0, 3, 2, 2, 'a', { top: 'e' }))
    put(i++, 'prism', (g) =>
      g.prism(
        [
          [-1.5, -1],
          [1, -1.5],
          [1.8, 0.5],
          [0, 1.6],
          [-1.6, 0.8]
        ],
        0,
        2.4,
        'b'
      )
    )
    put(i++, 'extrude', (g) =>
      g.extrude(
        [
          [-1.6, 0],
          [1.6, 0],
          [1.6, 1.6],
          [0, 2.9],
          [-1.6, 1.6]
        ],
        -1.2,
        1.2,
        'e'
      )
    )
    put(i++, 'lathe', (g) =>
      g.lathe(
        [
          [1.2, 0],
          [1.5, 0.6],
          [0.7, 1.4],
          [0.6, 2.4],
          [1, 2.8],
          [0, 3.3]
        ],
        'd',
        { sides: 5 }
      )
    )
    put(i++, 'tube', (g) =>
      g.tube(
        [
          [-1.5, 0, 0],
          [-1.4, 1.6, 0],
          [0, 2.5, 0.4],
          [1.4, 1.6, 0],
          [1.5, 0, 0]
        ],
        0.25,
        'f',
        { lines: 2 }
      )
    )
    put(i++, 'sheet', (g) => {
      g.material('cloth', () =>
        g.sheet((u, v) => [(u - 0.5) * 3.4, 2.4 - v * 0.9 - Math.sin(u * 3.14) * 0.35, v * 1.7], 8, 4, 'b', { lu: [0, 0.25, 0.5, 0.75, 1] })
      )
      g.tube(
        [
          [-1.7, 0, 1.7],
          [-1.7, 1.5, 1.7]
        ],
        0.04,
        'f'
      )
      g.tube(
        [
          [1.7, 0, 1.7],
          [1.7, 1.5, 1.7]
        ],
        0.04,
        'f'
      )
    })
    put(i++, 'blob', (g) => {
      g.tube(
        [
          [0, 0, 0],
          [0.1, 1.6, 0]
        ],
        [0.2, 0.12],
        'f',
        { lines: 2 }
      )
      g.material('foliage', () => {
        g.blob(0, 2.6, 0, 1.5, 1.2, 1.4, 'c', { leaves: 22, rough: 0.35 })
        g.blob(0.9, 1.9, 0.4, 0.8, 0.7, 0.8, 'c', { leaves: 9, rough: 0.3 })
      })
    })
    put(i++, 'circle', (g) => {
      for (const a of ['x', 'y', 'z']) g.circle([0, 1.5, 0], 1.3, { axis: a, seg: 20 })
    })
    put(i++, 'hatch', (g) => {
      const q = [
        [-1.5, 0, 0],
        [1.5, 0, 0],
        [1.5, 2.4, 0],
        [-1.5, 2.4, 0]
      ]
      g.quad(...q, 'e', { both: true })
      g.hatch(...q, { angle: 0.7, gap: 0.16 })
    })
    put(i++, 'scribble', (g) => g.scribble([-1.6, 0.1, 0], [1.6, 0.1, 0], [1.6, 2, 0], [-1.6, 2, 0], { turns: 16 }))
    put(i++, 'wonk', (g) =>
      g.wonk({ h: 5, lean: [1.1, 0.4], bulge: 0.1, taper: -0.15, twist: 0.25 }, () => {
        g.box(0, 0, 0, 2.4, 5, 2, 'a')
        for (let k = 0; k < 4; k++)
          g.quad([-0.4, 0.6 + k * 1.1, 1.02], [0.4, 0.6 + k * 1.1, 1.02], [0.4, 1.3 + k * 1.1, 1.02], [-0.4, 1.3 + k * 1.1, 1.02], 'd')
      })
    )
    put(i++, 'brush', (g) => {
      g.ink({ kind: 1, w: 5 }, () => {
        g.path([
          [-1.4, 0.3, 0],
          [-0.6, 2, 0],
          [0.4, 1, 0],
          [1.4, 2.4, 0]
        ])
      })
    })
    const kinds = Object.keys(WARDROBE)
    kinds.forEach((k, j) =>
      w.stand(10 + j * 1.6, 9, Math.PI, (g) => g.object({ kind: 'paper', name: k }, () => drawFigure(g, WARDROBE[k])))
    )
    ;['umbrella', 'tray', 'broom', 'easel', 'clipboard', 'roll', 'flag', 'lantern', 'fish'].forEach((h, j) =>
      w.stand(19 + j * 1.7, 9, Math.PI, (g) =>
        g.object({ kind: 'paper', name: h }, () =>
          drawFigure(g, {
            hold: h,
            hat: ['cone', 'chef', 'scarf', 'beret', 'hard', 'hard', 'top', 'hood', 'cap'][j],
            top: [0x8a4f6a, 0xffffff, 0x54607c, 0x3f5f8a, 0xe39a2e, 0xe39a2e, 0x333344, 0x7a3b32, 0x4a79b0][j],
            skirt: j === 0 || j === 2 ? 0x6f4a6a : undefined,
            apron: j === 1 ? 0xffffff : undefined,
            beard: j === 8 ? 0xdddddd : undefined,
            build: 1 + (j % 3) * 0.2
          })
        )
      )
    )
    w.spot('row1', [27, 7, 12], [27, 1.2, -12], 60)
    w.spot('row2', [66, 7, 12], [66, 1.2, -12], 60)
    w.spot('people', [22, 1.7, 1.5], [22, 1.05, 9], 62)
  }
}
