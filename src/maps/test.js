// A bench for the drawing itself: one street, a square, a hill, some trees. Not part of the game.
export default {
  id: 'test',
  name: 'Test sheet',
  seed: 5,
  margin: 80,
  pal: {
    ochre: 0xe2b266,
    rose: 0xdf9a86,
    cream: 0xf3e3c3,
    brick: 0xc8694a,
    tile: 0xc96a46,
    green: 0x4f8a6b,
    wood: 0x9a6b43,
    leaf: 0x86a457,
    blue: 0x5d8fb8,
    stone: 0xcdbfa8,
    dark: 0x5a5568,
    red: 0xc8402f
  },
  theme: {
    ridge: [
      [0.1, 0.09, 3, 0.2],
      [0.05, 0.08, 4, 0.55],
      [0.01, 0.05, 6, 0.8]
    ],
    ridgeCol: [0xb4c3d9, 0xa3bfae, 0xb2c492],
    ridgeDir: [0.4, 3.4, 0.9]
  },
  surface: (x) => (x < -84 ? 'water' : 'grass'),
  road: [
    [0, 0, 0, 13, 0, 'cobble'],
    [70, 4, 0, 13],
    [120, 50, 3, 13, 0, 'asphalt'],
    [96, 118, 9, 12],
    [20, 140, 8, 13],
    [-50, 104, 3, 14],
    [-66, 40, 0, 13]
  ],
  movers: {
    drift: (t, since, p, o) => {
      o.x = Math.sin(t * 0.1) * 6
    },
    swing: (t, since, p, o) => {
      if (since >= 0) o.roll = Math.sin(since * 4) * Math.exp(-since * 0.5) * 0.9
    }
  },
  height: (x, z) => (x < -84 ? -2.5 : 4 * Math.sin(x * 0.021) * Math.cos(z * 0.024) + (z > 90 ? (z - 90) * 0.12 : 0)),
  build(w) {
    const { r } = w
    const house = (g, c, W, H, D, roof) =>
      g.wonk(
        {
          h: H,
          lean: [r.range(-0.7, 0.7), r.range(0.2, 0.9)],
          bulge: r.range(-0.03, 0.05),
          taper: -r.range(0.04, 0.12),
          twist: r.range(-0.05, 0.05)
        },
        () => {
          const floors = Math.round(H / 3),
            fh = H / floors,
            bays = Math.max(1, Math.round(W / 3)),
            bw = W / bays,
            below = []
          for (let f = 0; f < floors; f++)
            for (let b = 0; b < bays; b++) {
              const x = -W / 2 + (b + 0.5) * bw,
                y = f * fh
              below[b] = g.object({ kind: 'stone', on: below[b], solid: { w: bw, d: D, x, z: -D / 2, h: fh } }, () => {
                g.quad([x - bw / 2, y, 0], [x + bw / 2, y, 0], [x + bw / 2, y + fh, 0], [x - bw / 2, y + fh, 0], c)
                g.quad([x + bw / 2, y, -D], [x - bw / 2, y, -D], [x - bw / 2, y + fh, -D], [x + bw / 2, y + fh, -D], c, { shard: 2 })
                if (b === 0) {
                  g.quad([x - bw / 2, y, -D], [x - bw / 2, y, 0], [x - bw / 2, y + fh, 0], [x - bw / 2, y + fh, -D], c, { shard: 2 })
                  g.line([x - bw / 2, y, 0], [x - bw / 2, y + fh, 0], { w: 2, rank: 0, dbl: 0.6, over: 0.12 })
                  g.line([x - bw / 2, y, -D], [x - bw / 2, y + fh, -D], { w: 1.6, rank: 0 })
                }
                if (b === bays - 1) {
                  g.quad([x + bw / 2, y, 0], [x + bw / 2, y, -D], [x + bw / 2, y + fh, -D], [x + bw / 2, y + fh, 0], c, { shard: 2 })
                  g.line([x + bw / 2, y, 0], [x + bw / 2, y + fh, 0], { w: 2, rank: 0, dbl: 0.6, over: 0.12 })
                }
                if (f > 0) g.line([x - bw / 2, y, 0.02], [x + bw / 2, y, 0.02], { w: 0.9, rank: 2 })
                const ww = 0.95,
                  wh = f === 0 ? 2.1 : 1.5,
                  wy = y + (f === 0 ? 0 : 0.8)
                g.material('window', () =>
                  g.quad([x - ww / 2, wy, 0.03], [x + ww / 2, wy, 0.03], [x + ww / 2, wy + wh, 0.03], [x - ww / 2, wy + wh, 0.03], 'dark', {
                    shard: 9
                  })
                )
                g.path(
                  [
                    [x - ww / 2, wy, 0.05],
                    [x - ww / 2, wy + wh, 0.05],
                    [x + ww / 2, wy + wh, 0.05],
                    [x + ww / 2, wy, 0.05]
                  ],
                  { closed: true, w: 1.3 }
                )
                g.line([x, wy, 0.05], [x, wy + wh, 0.05], { rank: 2, w: 0.9 })
                g.line([x - ww / 2, wy + wh * 0.55, 0.05], [x + ww / 2, wy + wh * 0.55, 0.05], { rank: 2, w: 0.9 })
                if (f > 0)
                  for (const q of [-1, 1]) {
                    g.at(x + q * (ww / 2 + 0.03), wy, 0.06, q * -0.35, () => {
                      const a = q > 0 ? 0 : -0.55
                      g.box(a + 0.275, 0, 0, 0.55, wh, 0.05, 'green', { shard: 9, pen: { w: 1, rank: 1 } })
                      for (let k = 1; k < 7; k++)
                        g.line([a + 0.06, (wh * k) / 7, 0.05], [a + 0.5, (wh * k) / 7, 0.05], { rank: 3, w: 0.8, over: 0 })
                    })
                  }
              })
            }
          g.object({ kind: 'wood', on: below[0], solid: false, name: 'roof' }, () => {
            g.material('roof', () => {
              const y = H,
                o = 0.45,
                h = 1.7
              g.quad([-W / 2 - o, y - 0.1, o], [W / 2 + o, y - 0.1, o], [W / 2 + o, y + h, -D / 2], [-W / 2 - o, y + h, -D / 2], roof)
              g.quad(
                [W / 2 + o, y - 0.1, -D - o],
                [-W / 2 - o, y - 0.1, -D - o],
                [-W / 2 - o, y + h, -D / 2],
                [W / 2 + o, y + h, -D / 2],
                roof
              )
              for (const q of [-1, 1])
                g.face(
                  q > 0
                    ? [
                        [W / 2, y, 0],
                        [W / 2, y, -D],
                        [W / 2, y + h, -D / 2]
                      ]
                    : [
                        [-W / 2, y, -D],
                        [-W / 2, y, 0],
                        [-W / 2, y + h, -D / 2]
                      ],
                  c
                )
              g.line([-W / 2 - o, y - 0.1, o], [W / 2 + o, y - 0.1, o], { w: 2.2, rank: 0, dbl: 0.7 })
              g.line([-W / 2 - o, y + h, -D / 2], [W / 2 + o, y + h, -D / 2], { w: 2, rank: 0 })
              for (const q of [-1, 1]) {
                g.line([q * (W / 2 + o), y - 0.1, o], [q * (W / 2 + o), y + h, -D / 2], { w: 1.8, rank: 0 })
                g.line([q * (W / 2 + o), y - 0.1, -D - o], [q * (W / 2 + o), y + h, -D / 2], { w: 1.4, rank: 1 })
              }
              for (let k = 0; k < W * 1.6; k++) {
                const x = -W / 2 + r() * W,
                  t = r() * 0.8,
                  t2 = Math.min(1, t + 0.12 + r() * 0.16)
                g.line(
                  [x, y - 0.1 + (h + 0.1) * t, o - (D / 2 + o) * t + 0.03],
                  [x, y - 0.1 + (h + 0.1) * t2, o - (D / 2 + o) * t2 + 0.03],
                  { rank: 2, w: 1, over: 0 }
                )
              }
            })
          })
        }
      )
    for (const side of [1, -1])
      w.every(
        -30,
        74,
        () => 9.4,
        (q, i) => {
          const W = r.range(6, 9),
            H = r.pick([6, 9, 9, 12])
          if (i === 5 && side > 0) return
          w.beside(q, side, 2.6, (g) => house(g, r.pick(['ochre', 'rose', 'cream', 'brick', 'ochre']), W, H, 7, 'tile'), { sink: 0.1 })
        }
      )
    const tree = (x, z, h) =>
      w.stand(x, z, r() * 6, (g) =>
        g.object({ kind: 'foliage', hp: 9, solid: 'round', name: 'tree' }, () => {
          g.tube(
            [
              [0, 0, 0],
              [0.1, h * 0.3, 0.05],
              [0, h * 0.55, 0]
            ],
            [0.22, 0.17, 0.1],
            'wood',
            { lines: 2 }
          )
          g.material('foliage', () => {
            g.blob(0, h * 0.68, 0, h * 0.3, h * 0.27, h * 0.3, 'leaf', { leaves: 16, rough: 0.35 })
            g.blob(h * 0.16, h * 0.52, h * 0.1, h * 0.2, h * 0.16, h * 0.2, 'leaf', { leaves: 8, rough: 0.35 })
          })
        })
      )
    for (let i = 0; i < 90; i++) {
      const x = r.range(w.x0 + 10, w.x1 - 10),
        z = r.range(w.z0 + 10, w.z1 - 10)
      if (w.claim(x, z, 3, 3)) tree(x, z, r.range(4, 8))
    }
    for (let i = 0; i < 26; i++)
      w.beside(r.range(-20, 70), r.sign(), 0.9, (g) =>
        g.object({ kind: 'wood', toss: true, name: 'crate' }, () => {
          g.box(0, 0, 0, 0.7, 0.6, 0.6, 'wood')
          g.line([-0.35, 0, 0.31], [0.35, 0.6, 0.31], { rank: 2 })
        })
      )
    w.beside(20, 1, 1.4, (g) => {
      g.object({ kind: 'metal', name: 'sign' }, () => {
        g.tube(
          [
            [0, 0, 0],
            [0, 3.2, 0]
          ],
          0.05,
          'dark'
        )
        g.box(0, 2.4, 0.1, 2.6, 0.8, 0.08, 'cream')
        g.text('Caffè Storto', 0, 2.58, 0.17, 0.42, { color: 1 })
      })
    })
    {
      let id
      w.beside(12, -1, 3, (g, i) => {
        id = [
          g.object({ kind: 'metal', moving: true, solid: false, name: 'sign' }, () => {
            g.box(0, 4, 0, 3.2, 1.2, 0.12, 'red')
            g.text('SWING', 0, 4.3, 0.08, 0.6)
          })
        ]
        w.mover(id, 'swing', {
          pivot: [i.x, i.y + 5.4, i.z],
          trigger: { x: i.x, z: i.z, r: 16, sound: 'bell', pop: 'SWING', score: 20, again: 6 }
        })
      })
    }
    w.flock({ kind: 'gull', x: -58, z: 60, r: 5, n: 9 })
    w.flock({ kind: 'pigeon', x: 30, z: -4.6, r: 3, n: 8 })
    w.flock({ kind: 'gull', x: -90, z: 40, y: 12, n: 6, flying: true, wide: 20 })
    {
      let id
      w.beside(150, 1, 6, (g, i) => {
        id = g.object({ kind: 'paper', moving: true, solid: false, name: 'mist' }, () =>
          g.material('mist', () => {
            for (let k = 0; k < 5; k++)
              g.quad([-26, 0, -k * 5], [26, 0, -k * 5], [26, 7 + k, -k * 5], [-26, 7 + k, -k * 5], 0xffffff, { shard: 99, tone: 0.5 })
          })
        )
        w.mover(id, 'drift', { pivot: [i.x, i.y, i.z] })
      })
    }
    w.spot('street', [-24, 3, -1.5], [30, 2.2, 1])
  }
}
