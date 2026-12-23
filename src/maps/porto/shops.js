// The three buildings worth driving through. Thin walls, a real inside, and upper floors that come down behind you.
import { TAU } from '../../core/math.js'
import { arc, awning, door, frame, pane, patch, rect, ruled, tiles } from './parts.js'
const ONE = { shard: 9 },
  both = { shard: 9, both: true }
/** A hollow building. Local frame: middle of the front, +Z out of it; the inside runs back to -D. low / up: { f b l r: (g, bay, width, height, id) => {} } draw on the panels, outside is z = 0, inside z = -.3. */
export function shell(g, r, o) {
  const {
      W,
      D,
      gh = 4,
      fh = 3,
      up = 1,
      col,
      trim = 'cream',
      inn = 'cream2',
      hp = 14,
      drag = 0.1,
      kind = 'stone',
      name,
      group,
      rh = W * 0.3,
      tile = 'tile',
      nf = Math.max(2, Math.round(W / 3)),
      nd = Math.max(2, Math.round(D / 4.4))
    } = o,
    H = gh + up * fh
  const S = {
      f: [nf, W / nf, (i) => [-W / 2 + ((i + 0.5) * W) / nf, 0, 0]],
      b: [nf, W / nf, (i) => [W / 2 - ((i + 0.5) * W) / nf, -D, Math.PI]],
      r: [nd, D / nd, (i) => [W / 2, (-(i + 0.5) * D) / nd, Math.PI / 2]],
      l: [nd, D / nd, (i) => [-W / 2, -D + ((i + 0.5) * D) / nd, -Math.PI / 2]]
    },
    low = {},
    top = {},
    edge = { w: 2.4, rank: 0, dbl: 0.4, over: 0.18 }
  g.wonk({ h: H, lean: o.lean || [0, 0], bulge: 0.03, taper: -0.03 }, () => {
    if (o.floor)
      g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'PAVIMENTO' }, () => {
        const nx = Math.round(W / 1.7),
          nz = Math.round(D / 1.7)
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < nz; j++) {
            const x0 = -W / 2 + (i * W) / nx,
              x1 = x0 + W / nx,
              z1 = (-j * D) / nz,
              z0 = z1 - D / nz
            g.quad([x0, 0.035, z1], [x1, 0.035, z1], [x1, 0.035, z0], [x0, 0.035, z0], o.floor[(i + j) % 2], { shard: 9, tone: 0.08 })
          }
      })
    for (const k of 'fbrl') {
      const [n, bw, at] = S[k]
      low[k] = []
      top[k] = []
      for (let i = 0; i < n; i++) {
        if (o.open?.[k] === i) continue
        const [x, z, yaw] = at(i)
        g.at(x, 0, z, yaw, () => {
          const solid = (y, h) => ({ w: bw, d: 0.5, x: 0, z: -0.15, y, h }),
            ends = (y0, y1) => {
              if (!i) ruled(g, [-bw / 2, y0, 0], [-bw / 2, y1, 0], edge)
              if (i === n - 1) ruled(g, [bw / 2, y0, 0], [bw / 2, y1, 0], edge)
            }
          let on = (low[k][i] = g.object(
            { kind, hp: o.hps?.[k] ?? hp, drag, name, group, score: 60, solid: solid(0, gh), detail: 0 },
            () => {
              rect(g, -bw / 2, -1.8, bw / 2, 0, 0, col, ONE)
              rect(g, -bw / 2, 0, bw / 2, gh, 0, col, { shard: 1.9, tone: r.range(-0.03, 0.04) })
              g.quad([bw / 2, 0, -0.3], [-bw / 2, 0, -0.3], [-bw / 2, gh, -0.3], [bw / 2, gh, -0.3], inn, { shard: 2.6, tone: 0.05 })
              ends(-0.5, gh)
              o.low?.[k]?.(g, i, bw, gh, g.obj.id, n)
            }
          ))
          for (let f = 1; f <= up; f++) {
            const y = gh + (f - 1) * fh
            on = g.object({ kind, hp: Math.max(6, hp - 3), drag: 0.05, on, name, group, solid: solid(y, fh), detail: 0 }, () => {
              rect(g, -bw / 2, y, bw / 2, y + fh, 0, col, { shard: 2.2, tone: r.range(-0.03, 0.04) })
              if (f === up) rect(g, -bw / 2, y + fh - 0.6, bw / 2, y + fh, 0.006, col, { shard: 9, tone: 0.3 })
              ends(y, y + fh)
              if (f === 1) {
                rect(g, -bw / 2, y - 0.1, bw / 2, y + 0.12, 0.07, trim, { shard: 9, tone: -0.08 })
                g.line([-bw / 2, y - 0.1, 0.08], [bw / 2, y - 0.1, 0.08], { w: 1.5, rank: 1, over: 0 })
              }
              if (o.up?.[k]) o.up[k](g, i, bw, y, fh, g.obj.id)
              else
                pane(g, r, 0, y + 0.75, 0.9, 1.35, 0, {
                  round: trim,
                  shut: o.shut,
                  st: r.pick([0, 0, 1, 2]),
                  pots: r.chance(0.4),
                  lite: true
                })
            })
          }
          top[k][i] = on
        })
      }
    }
    // ceiling and roof, in slices across, each carried by the long walls
    for (let i = 0; i < nd; i++) {
      const z1 = (-i * D) / nd,
        z0 = z1 - D / nd,
        on = top.r[i],
        e = 0.5,
        a = i ? 0 : e,
        b = i < nd - 1 ? 0 : e
      if (o.ceil !== false)
        g.object({ kind: 'wood', on: low.r[i], solid: false, group, name: 'SOFFITTO', detail: 0 }, () => {
          g.quad([-W / 2, gh - 0.05, z1], [-W / 2, gh - 0.05, z0], [W / 2, gh - 0.05, z0], [W / 2, gh - 0.05, z1], o.ceil || 'plank', {
            shard: 4,
            tone: 0.1
          })
          for (const q of [0.25, 0.75]) {
            const z = z1 + (z0 - z1) * q
            rect(g, -W / 2, gh - 0.3, W / 2, gh - 0.06, z, 'wood', both)
            g.line([-W / 2, gh - 0.3, z + 0.02], [W / 2, gh - 0.3, z + 0.02], { w: 1.8, rank: 1 })
          }
        })
      g.object({ kind: 'stone', hp: 6, on, solid: false, group, name: 'TETTO', detail: 0 }, () => {
        for (const q of [1, -1]) {
          const L = z1 - z0 + a + b,
            P =
              q > 0
                ? (u, v) => [(W / 2 + e) * (1 - v), H - 0.16 + (rh + 0.16) * v, z1 + a - u]
                : (u, v) => [-(W / 2 + e) * (1 - v), H - 0.16 + (rh + 0.16) * v, z0 - b + u]
          g.quad(P(0, 0), P(L, 0), P(L, 1), P(0, 1), tile, { shard: 2.4, tone: r.range(0.02, 0.12) })
          tiles(g, r, P, L, Math.hypot(W / 2, rh), 0.5)
        }
        g.line([0, H + rh, z1 + a], [0, H + rh, z0 - b], { w: 2.2, rank: 0, dbl: 0.5 })
      })
    }
    for (const [z, k, q] of [
      [0, 'f', 1],
      [-D, 'b', -1]
    ])
      g.object({ kind, hp: 6, on: top[k][nf >> 1] || top[k][0], solid: false, group, name, detail: 0 }, () =>
        g.at(0, 0, z, q > 0 ? 0 : Math.PI, () => {
          g.face(
            [
              [-W / 2, H, 0],
              [W / 2, H, 0],
              [0, H + rh, 0]
            ],
            col,
            { shard: 2.4 }
          )
          pane(g, r, 0, H + rh * 0.14, W * 0.1, rh * 0.46, 0, { arch: true, round: trim, sill: false })
          g.path(
            [
              [-W / 2 - 0.5, H - 0.16, 0.5],
              [0, H + rh + 0.04, 0.5],
              [W / 2 + 0.5, H - 0.16, 0.5]
            ],
            { w: 2.5, rank: 0, dbl: 0.6, over: 0.2 }
          )
        })
      )
    o.inside?.(g, { low, top, H })
  })
  return { low, top, H, ridge: H + rh }
}
// ---- things to put inside
const plate = (g, x, y, z, R, c) =>
  g.lathe(
    [
      [R * 0.45, y],
      [R, y + R * 0.28],
      [0, y + R * 0.1]
    ],
    c,
    { x, z, seg: 6, lines: false }
  )
const loaf = (g, r, x, y, z, k, c = 'ochre') => {
  g.at({ x, y: 0, z, sx: 1.6 }, () =>
    g.lathe(
      [
        [0.14 * k, y],
        [0.17 * k, y + 0.1 * k],
        [0, y + 0.24 * k]
      ],
      c,
      { seg: 5, rings: [1], tone: 0.06, pen: { w: 1.1, rank: 1 } }
    )
  )
  for (const q of [0.02])
    g.line([x + q * k - 0.03, y + 0.2 * k, z + 0.1 * k], [x + q * k + 0.05, y + 0.21 * k, z - 0.08 * k], { w: 1.3, rank: 2, over: 0 })
}
/** Shelves of crockery against a wall. Each stands `on` the one before: hit one and the rest follow. */
export function shelf(g, r, w, h, on, goods, name, kind = 'glass', at = 0) {
  return g.object({ kind, hp: 1, drag: 0.012, on, name, score: 40, solid: { w, d: 0.7, h } }, () => {
    const n = Math.round(h / 0.74)
    for (let i = 0; i < n; i++) {
      const y = 0.32 + i * 0.74
      g.quad([-w / 2, y, 0.3], [w / 2, y, 0.3], [w / 2, y, -0.3], [-w / 2, y, -0.3], 'plank', ONE)
      rect(g, -w / 2, y - 0.07, w / 2, y, 0.31, 'wood', ONE)
      g.line([-w / 2, y, 0.33], [w / 2, y, 0.33], { w: 1.4, rank: 1 })
      goods(g, i, w, y, at)
    }
    for (const q of [-w / 2, w / 2]) g.line([q, 0, 0.32], [q, h, 0.32], { w: 2.2, rank: 1 })
  })
}
const china = (r) => (g, i, w, y) => {
  const c = ['white', 'sky', 'white', 'yellow', 'pink'][(i + r.int(0, 4)) % 5],
    n = 3
  for (let k = 0; k < n; k++) {
    const x = (k / (n - 1) - 0.5) * w * 0.72
    if ((i + k) % 3 === 0)
      g.lathe(
        [
          [0.1, y],
          [0.17, y + 0.16],
          [0.07, y + 0.34],
          [0.11, y + 0.42],
          [0, y + 0.42]
        ],
        c,
        { x, seg: 6, rings: [1] }
      )
    else if ((i + k) % 3 === 1) for (let q = 0; q < 2; q++) plate(g, x, y + q * 0.1, 0, 0.23, q ? 'sky' : 'white')
    else
      g.at(x, y + 0.22, -0.12, 0, () => {
        g.face(
          [...Array(8).keys()].map((q) => [Math.cos((q / 8) * TAU) * 0.22, Math.sin((q / 8) * TAU) * 0.22, 0.05]),
          'white',
          ONE
        )
        g.circle([0, 0, 0.07], 0.22, { axis: 'z', seg: 9, w: 1.3, rank: 1 })
        g.circle([0, 0, 0.07], 0.11, { axis: 'z', seg: 7, w: 2.2, rank: 1, color: 2 })
      })
  }
}
const bread = (r) => (g, i, w, y) => {
  for (let k = 0; k < 3; k++) {
    const x = (k / 2 - 0.5) * w * 0.7
    if ((i + k) % 3) loaf(g, r, x, y, 0.02, r.range(0.9, 1.2), k % 2 ? 'ochre' : 'plank')
    else
      g.lathe(
        [
          [0.17, y],
          [0.2, y + 0.08],
          [0, y + 0.17]
        ],
        'plank',
        { x, seg: 6, rings: [], tone: 0.06 }
      )
  }
}
/** Somebody small and cheap (for figures that move with a thing): body, head, arms as strokes. Faces +Z, about 1.7 m. */
export function doll(
  g,
  { bust = false, top = 'white', legs = 'dark', skin = 0xe8bd97, hat, hatCol = 'iron', skirt, arms = 0, hair = 0x4a3a34, foam } = {}
) {
  if (bust)
    g.lathe(
      [
        [0.19, 0.78],
        [0.18, 1.02],
        [0.22, 1.32],
        [0.08, 1.46]
      ],
      top,
      { seg: 7, rings: [0] }
    )
  else
    g.lathe(
      skirt
        ? [
            [0.3, 0.1],
            [0.19, 0.9],
            [0.21, 1.3],
            [0.08, 1.45]
          ]
        : [
            [0.17, 0.85],
            [0.16, 1.05],
            [0.21, 1.32],
            [0.08, 1.45]
          ],
      skirt || top,
      { seg: 6, rings: [0] }
    )
  if (bust) {
    /* only what shows in a window */
  } else if (skirt)
    g.lathe(
      [
        [0.195, 0.95],
        [0.215, 1.33],
        [0.08, 1.46]
      ],
      top,
      { seg: 6, rings: [] }
    )
  else
    for (const q of [-0.09, 0.09])
      g.quad([q - 0.07, 0, 0.05], [q + 0.07, 0, 0.05], [q + 0.08, 0.9, 0.06], [q - 0.08, 0.9, 0.06], legs, both)
  g.blob(0, 1.61, 0, 0.115, 0.14, 0.115, skin, { seg: 6, rough: 0.04 })
  if (hair !== null) g.blob(0, 1.69, -0.04, 0.125, 0.09, 0.11, hair, { seg: 5, rough: 0.2 })
  if (foam) g.blob(0, 1.52, 0.06, 0.13, 0.11, 0.1, 'white', { seg: 5, rough: 0.3 })
  for (const q of [-1, 1]) {
    const a =
      arms === 2 || (arms === 1 && q > 0)
        ? [
            [q * 0.2, 1.36, 0],
            [q * 0.42, 1.5, 0.06],
            [q * 0.4, 1.86, 0.1]
          ]
        : arms === 3
          ? [
              [q * 0.2, 1.36, 0],
              [q * 0.27, 1.12, 0.2],
              [q * 0.12, 1.12, 0.44]
            ]
          : [
              [q * 0.2, 1.36, 0],
              [q * 0.27, 1.1, 0.03],
              [q * 0.24, 0.84, 0.08]
            ]
    g.tube(a, [0.055, 0.05, 0.04], top, { seg: 4, lines: 2, pen: { w: 1, rank: 1 } })
  }
  for (const q of [-0.04, 0.04]) g.line([q, 1.63, 0.118], [q + 0.004, 1.612, 0.118], { w: 1.5, rank: 1, over: 0 })
  g.path(
    [
      [-0.04, 1.55, 0.12],
      [0, 1.535, 0.125],
      [0.04, 1.55, 0.12]
    ],
    { w: 1.1, rank: 1, over: 0 }
  )
  if (hat)
    g.lathe(
      {
        straw: [
          [0.28, 1.7],
          [0.13, 1.72],
          [0.1, 1.83],
          [0, 1.84]
        ],
        cap: [
          [0.13, 1.68],
          [0.13, 1.76],
          [0, 1.82]
        ],
        top: [
          [0.2, 1.72],
          [0.12, 1.73],
          [0.125, 1.98],
          [0, 1.98]
        ],
        chef: [
          [0.11, 1.71],
          [0.1, 1.83],
          [0.17, 1.95],
          [0, 2.02]
        ],
        scarf: [
          [0.14, 1.56],
          [0.14, 1.7],
          [0, 1.8]
        ],
        hood: [
          [0.16, 1.48],
          [0.155, 1.68],
          [0, 1.81]
        ]
      }[hat],
      hatCol,
      { seg: 7, rings: [0, 1] }
    )
}
/** A cat (ordinary size) sitting and staring at a wall: the hint that something is behind it. Faces +Z. */
export const watcher = (g, c = 'fur') =>
  g.object({ kind: 'paper', hp: 1, drag: 0, name: 'MICIO CURIOSO', solid: { w: 0.5, d: 0.5, h: 0.7 } }, () => {
    g.blob(0, 0.27, -0.04, 0.22, 0.28, 0.25, c, { seg: 7, rough: 0.05 })
    g.blob(0, 0.66, 0.08, 0.17, 0.15, 0.15, c, { seg: 7, rough: 0.03 })
    for (const q of [-1, 1]) {
      g.face(
        [
          [q * 0.15 - 0.06, 0.74, 0.06],
          [q * 0.15 + 0.06, 0.74, 0.06],
          [q * 0.13, 0.95, 0.05]
        ],
        c,
        both
      )
      g.circle([q * 0.07, 0.68, 0.22], 0.04, { axis: 'z', seg: 6, w: 1.4, rank: 1 })
      g.path(
        [
          [q * 0.06, 0.6, 0.22],
          [q * 0.3, 0.62, 0.2]
        ],
        { w: 1, rank: 1 }
      )
    }
    g.path(
      [
        [0, 0.06, -0.28],
        [0.32, 0.05, -0.34],
        [0.46, 0.2, -0.22],
        [0.4, 0.42, -0.2]
      ],
      { w: 4.2, rank: 1 }
    )
    g.path(
      [
        [-0.22, 0.02, 0.05],
        [-0.15, 0.36, 0.16],
        [0, 0.5, 0.19],
        [0.15, 0.36, 0.16],
        [0.22, 0.02, 0.05]
      ],
      { w: 1.5, rank: 1 }
    )
  })
/** A crack running up the plaster, and what shows through it. */
export function crack(g, r, x, y0, h, k = 1) {
  const p = []
  let a = x
  for (let i = 0; i <= 9; i++) {
    p.push([a, y0 + (h * i) / 9, 0.02])
    a += r.range(-0.24, 0.24) * k + (i % 2 ? 0.1 : -0.1)
  }
  g.path(p, { w: 3.4, rank: 0, over: 0, dbl: 1 })
  for (let i = 2; i < 9; i += 2) {
    const [u, v] = p[i],
      q = i % 4 ? 1 : -1
    g.path(
      [
        [u, v, 0.02],
        [u + q * 0.3 * k, v + r.range(-0.05, 0.3), 0.02],
        [u + q * 0.62 * k, v + r.range(0.05, 0.4), 0.02]
      ],
      { w: 2, rank: 1, over: 0 }
    )
  }
  patch(g, r, x + 0.25 * k, y0 + h * 0.42, 0.5 * k, 0.012)
}
/** A painted arrow on a wall, n strokes of a wide brush. dir +1 to the reader's right, -1 left, 0 straight in. */
export function arrow(g, x, y, k, dir, col = 'red') {
  const P = dir
    ? [
        [-1.1, -0.16],
        [0.3, -0.16],
        [0.3, -0.52],
        [1.15, 0],
        [0.3, 0.52],
        [0.3, 0.16],
        [-1.1, 0.16]
      ].map(([a, b]) => [x + a * k * dir, y + b * k, 0.03])
    : [
        [-0.16, -0.9],
        [0.16, -0.9],
        [0.16, 0.2],
        [0.52, 0.2],
        [0, 1],
        [-0.52, 0.2],
        [-0.16, 0.2]
      ].map(([a, b]) => [x + a * k, y + b * k, 0.03])
  if (dir < 0) P.reverse()
  g.face(P, col, { shard: 9, tone: -0.1 })
  g.path(P, { closed: true, w: 1.9, rank: 0, dbl: 0.6 })
}

// ---- 1. IL FORNO: bread, and the cake for the wedding up the hill
export function forno(g, r, D = 18) {
  const W = 11.6,
    shop = (g2, i, bw, h, id) => {
      const P = arc(0, 0.05, bw * 0.74, 3, 0.02, 6),
        w = bw * 0.74
      rect(g2, -bw * 0.47, 0, bw * 0.47, 3.1, 0.008, 'lemon', { shard: 9, tone: 0.26 })
      g2.material('lamp', () => g2.face(P, 'yellow', { shard: 9, tone: -0.05 }))
      g2.path(P, { closed: true, w: 2, rank: 0, dbl: 0.5 })
      for (const y of [0.75, 1.4]) {
        g2.line([-w / 2, y, 0.05], [w / 2, y, 0.05], { w: 1.6, rank: 1 })
        for (let k = 0; k < 4; k++) loaf(g2, r, (k / 3 - 0.5) * w * 0.74, y, 0.09, 0.95, k % 2 ? 'ochre' : 'plank')
      }
      g2.line([0, 0, 0.05], [0, 3, 0.05], { w: 1.3, rank: 1 })
      g2.object({ kind: 'cloth', hp: 1, on: id, solid: false, name: 'TENDA', detail: 1 }, () =>
        awning(g2, r, 0, 3.25, bw * 0.94, 1.5, 0.6, i % 2 ? 'orange' : 'red', 'cream2')
      )
    }
  return shell(g, r, {
    W,
    D,
    gh: 4.1,
    fh: 2.9,
    up: 1,
    col: 'lemon',
    trim: 'white',
    inn: 'cream',
    hp: 14,
    drag: 0.09,
    name: 'IL FORNO',
    group: 901,
    nf: 3,
    nd: 4,
    rh: 3,
    floor: ['cream2', 'terra'],
    shut: 'green',
    lean: [0.5, 0.3],
    low: {
      r: (g2, i, bw, h, id) => {
        shop(g2, i, bw, h, id)
        if (i === 1 || i === 2) {
          rect(g2, -bw / 2, 3.42, bw / 2, 4.02, 0.07, 'cream2', ONE)
          g2.line([-bw / 2, 3.42, 0.09], [bw / 2, 3.42, 0.09], { w: 1.6, rank: 0 })
          g2.text(i === 1 ? 'PANE E' : 'TORTE', 0, 3.54, 0.1, 0.4, { w: 2.3, rank: 0, color: 1 })
        }
      },
      l: (g2, i) => pane(g2, r, 0, 1.2, 1.2, 1.5, 0, { round: 'white', shut: 'green', st: i % 3 }),
      f: (g2, i) => {
        if (i === 1) {
          crack(g2, r, -0.2, 0.1, 3.4, 1.2)
          arrow(g2, 0.2, 2, 1.05, 0)
        } else pane(g2, r, 0, 1.3, 1.1, 1.5, 0, { round: 'white', shut: 'green', st: 3 })
      },
      b: (g2, i) => {
        if (i === 1) {
          crack(g2, r, 0.2, 0.1, 3.2, 1.1)
          g2.text('MURO', 0, 2.9, 0.03, 0.42, { w: 2.4, rank: 0, color: 1 })
        } else door(g2, r, 0, 0.1, 0, 'blue', { w: 1, h: 1.7 })
      }
    },
    inside: (g2, { top, H }) => {
      const zc = -D * 0.52,
        T = [
          [1.5, 0, 0.85],
          [1.18, 0.85, 0.72],
          [0.88, 1.57, 0.62],
          [0.6, 2.19, 0.5],
          [0.36, 2.69, 0.4]
        ],
        c = ['white', 'pink', 'white', 'pink', 'white']
      g2.object({ kind: 'fruit', hp: 3, drag: 0.05, name: 'LA TORTA DEGLI SPOSI', score: 500, solid: 'round', detail: 0 }, () => {
        for (const [i, [R, y, h]] of T.entries()) {
          g2.lathe(
            [
              [R, y],
              [R, y + h],
              [0, y + h]
            ],
            c[i],
            { z: zc, seg: 10, rings: [0, 1], pen: { w: 1.7, rank: 0 } }
          )
          const p = []
          for (let k = 0; k <= 20; k++) {
            const a = (k / 20) * TAU
            p.push([Math.sin(a) * (R + 0.03), y + h - 0.1 - (k % 2) * 0.16, zc + Math.cos(a) * (R + 0.03)])
          }
          g2.path(p, { w: 1.6, rank: 1, over: 0 })
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * TAU + i
            g2.line(
              [Math.sin(a) * R * 0.9, y + h + 0.06, zc + Math.cos(a) * R * 0.9],
              [Math.sin(a) * R * 0.9 + 0.05, y + h + 0.09, zc + Math.cos(a) * R * 0.9],
              { color: 1, w: 6.2, rank: 1, over: 0 }
            )
          }
        }
        for (const q of [-0.13, 0.13])
          g2.at({ x: q, y: 3.09, z: zc, scale: 0.42 }, () =>
            doll(g2, q < 0 ? { top: 'white', skirt: 'white', hat: 'scarf', hatCol: 'white' } : { top: 'iron', legs: 'iron', hat: 'top' })
          )
      })
      const B = bread(r)
      for (const [x, z, yaw, w] of [
        [-W / 2 + 0.7, -4, Math.PI / 2, 3],
        [-W / 2 + 0.7, -8.8, Math.PI / 2, 3],
        [-W / 2 + 0.7, -13.6, Math.PI / 2, 3],
        [W / 2 - 0.7, -6.4, -Math.PI / 2, 3],
        [W / 2 - 0.7, -11.6, -Math.PI / 2, 3]
      ])
        g2.at(x, 0, z, yaw, () => shelf(g2, r, w, 2.6, 0, B, 'PAGNOTTE', 'fruit'))
      g2.at(-W / 2 + 1.6, 0, -D + 1.7, 0.7, () =>
        g2.object({ kind: 'stone', hp: 10, drag: 0.12, name: 'IL FORNO (CALDO)', solid: { w: 2.6, d: 1.6, h: 2.2 } }, () => {
          g2.blob(0, 0.5, 0, 1.6, 1.9, 1.1, 'terra', { seg: 8, rough: 0.06, flat: false })
          g2.material('lamp', () => g2.face(arc(0, 0.7, 1.1, 0.85, 1.1, 5), 'orange', ONE))
          g2.path(arc(0, 0.7, 1.1, 0.85, 1.13, 5), { closed: true, w: 2.2, rank: 0 })
          g2.line([0.3, 1, 1.2], [1.3, 1.2, 2.6], { w: 2.6, rank: 1 })
        })
      )
      for (let i = 0; i < 5; i++)
        g2.at(r.range(-3, 3), 0, i < 3 ? -2.6 - i * 0.7 : -D + 2 + (i - 3) * 0.9, r() * 3, () =>
          g2.object({ kind: 'paper', hp: 1, drag: 0.008, toss: i % 2 === 0, name: 'FARINA 00', solid: 'round' }, () => {
            g2.blob(0, 0.42, 0, 0.34, 0.5, 0.3, 'white', { seg: 6, rough: 0.12 })
            g2.path(
              [
                [-0.12, 0.86, 0.05],
                [0, 0.78, 0.1],
                [0.12, 0.87, 0.04]
              ],
              { w: 1.8, rank: 1 }
            )
          })
        )
      // the biggest croissant in the province
      g2.object({ kind: 'fruit', hp: 6, on: top.r[1], solid: false, name: 'IL CORNETTO', score: 400, detail: 0 }, () => {
        const yr = H + 3,
          n = 9
        for (let i = 0; i < n; i++) {
          const t = (i / (n - 1)) * 2 - 1,
            a = t * 1.5,
            R = 2.5,
            th = 0.28 + 1.05 * Math.cos(t * 1.45) ** 0.8
          g2.blob(
            Math.cos(a) * R * 0.35 - 0.6,
            yr + 0.55 + th * 0.55,
            -D * 0.5 + Math.sin(a) * R * 1.25,
            th * 0.9,
            th,
            th * 0.62 + 0.25,
            i % 2 ? 'ochre' : 'fur',
            { seg: 7, rough: 0.08, tone: 0.06 }
          )
        }
        for (let i = 1; i < n; i++) {
          const t = ((i - 0.5) / (n - 1)) * 2 - 1,
            a = t * 1.5,
            th = 0.3 + 1.05 * Math.cos(t * 1.45) ** 0.8,
            x = Math.cos(a) * 2.5 * 0.35 - 0.6,
            z = -D * 0.5 + Math.sin(a) * 2.5 * 1.25
          g2.path(
            [
              [x + th * 0.95, yr + 0.3, z],
              [x + th * 0.6, yr + 0.6 + th * 1.3, z],
              [x - th * 0.5, yr + 0.6 + th * 1.35, z],
              [x - th * 0.95, yr + 0.4, z]
            ],
            { w: 2, rank: 0, over: 0.1 }
          )
        }
      })
    }
  })
}

// ---- 2. CERAMICHE DELL'ELEFANTE, and the barber who shares its wall
export function elephant(g) {
  const c = 'slate',
    body = g.object(
      { kind: 'cloth', hp: 7, drag: 0.1, name: "L'ELEFANTE", score: 300, solid: { w: 1.6, d: 2.2, h: 2.2 }, detail: 0 },
      () => {
        g.blob(0, 1.5, -0.3, 0.95, 0.95, 1.25, c, { seg: 9, rough: 0.05 })
        for (const [x, z] of [
          [-0.55, 0.5],
          [0.55, 0.5],
          [-0.5, -1.1],
          [0.5, -1.1]
        ]) {
          g.tube(
            [
              [x, 0, z],
              [x * 0.95, 1.1, z * 0.95]
            ],
            [0.27, 0.32],
            c,
            { seg: 6, lines: 1 }
          )
          for (const q of [-0.1, 0.05])
            g.path(
              [
                [x + q, 0.1, z + 0.27],
                [x + q + 0.06, 0.02, z + 0.28]
              ],
              { w: 1.6, rank: 1 }
            )
        }
        g.path(
          [
            [0, 1.9, -1.5],
            [0.15, 1.4, -1.72],
            [0.1, 1.1, -1.7]
          ],
          { w: 2.4, rank: 1 }
        )
      }
    )
  const head = g.object({ kind: 'cloth', moving: true, solid: false, on: body, name: "L'ELEFANTE", detail: 0 }, () => {
    g.blob(0, 2.15, 1, 0.68, 0.7, 0.62, c, { seg: 8, rough: 0.05 })
    for (const q of [-1, 1]) {
      const E = [
        [q * 0.5, 2.55, 0.95],
        [q * 1.25, 2.85, 0.75],
        [q * 1.6, 2.2, 0.65],
        [q * 1.25, 1.5, 0.75],
        [q * 0.55, 1.75, 0.95]
      ]
      g.face(q > 0 ? E : [...E].reverse(), 'plum', { shard: 9, both: true, tone: -0.2 })
      g.path(E, { closed: true, w: 2, rank: 0, dbl: 0.4 })
      g.circle([q * 0.3, 2.35, 1.55], 0.08, { axis: 'z', seg: 7, w: 2, rank: 0 })
      g.path(
        [
          [q * 0.2, 2.52, 1.55],
          [q * 0.32, 2.6, 1.55],
          [q * 0.44, 2.52, 1.5]
        ],
        { w: 1.6, rank: 1 }
      )
      g.tube(
        [
          [q * 0.25, 1.85, 1.5],
          [q * 0.3, 1.72, 1.85]
        ],
        [0.07, 0.03],
        'white',
        { seg: 5 }
      )
    }
    g.tube(
      [
        [0, 2.05, 1.5],
        [0, 1.6, 1.95],
        [0.05, 1.35, 2.3],
        [0.12, 1.6, 2.6]
      ],
      [0.26, 0.2, 0.15, 0.11],
      c,
      { seg: 7, lines: 1 }
    )
    for (let k = 0; k < 5; k++)
      g.path(
        [
          [-0.16, 1.9 - k * 0.11, 1.8 + k * 0.11],
          [0.16, 1.9 - k * 0.11, 1.8 + k * 0.11]
        ],
        { w: 1.1, rank: 1 }
      )
    g.lathe(
      [
        [0.07, 1.62],
        [0.13, 1.78],
        [0, 1.76]
      ],
      'white',
      { x: 0.12, z: 2.66, seg: 7, rings: [1] }
    )
    g.circle([0.27, 1.7, 2.66], 0.06, { axis: 'z', seg: 6, w: 1.4, rank: 1 })
  })
  return head
}
export function ceramiche(g, r, D) {
  const W = 8.8,
    half = D * 0.5
  let party
  const S = shell(g, r, {
    W,
    D,
    gh: 4,
    fh: 2.9,
    up: 2,
    col: 'sky',
    trim: 'white',
    inn: 'white',
    hp: 17,
    hps: { b: 12, l: 14, r: 14 },
    drag: 0.13,
    name: 'CERAMICHE',
    group: 902,
    nf: 3,
    nd: 5,
    rh: 2.6,
    floor: ['white', 'sky'],
    shut: 'blue',
    lean: [0.2, 0.8],
    low: {
      f: (g2, i, bw) => {
        rect(g2, -bw * 0.47, 0, bw * 0.47, 3.05, 0.008, 'sky', { shard: 9, tone: 0.28 })
        const P = frame(-bw * 0.43, 0.1, bw * 0.43, 2.75, 0.03)
        g2.material('window', () => g2.face(P, 'dark', ONE))
        g2.path(P, { closed: true, w: 2, rank: 0, dbl: 0.4 })
        if (i === 1) {
          arrow(g2, 0, 1.5, 0.95, 0, 'yellow')
        } else
          for (const y of [0.55, 1.25, 1.95]) {
            g2.line([-bw * 0.4, y, 0.06], [bw * 0.4, y, 0.06], { w: 1.5, rank: 1 })
            for (let k = 0; k < 3; k++) {
              const x = (k - 1) * bw * 0.26
              g2.face(
                [...Array(7).keys()].map((q) => [x + Math.cos((q / 7) * TAU) * 0.2, y + 0.22 + Math.sin((q / 7) * TAU) * 0.2, 0.07]),
                k % 2 ? 'sky' : 'white',
                ONE
              )
              g2.circle([x, y + 0.22, 0.08], 0.2, { axis: 'z', seg: 8, w: 1.2, rank: 1 })
            }
          }
        rect(g2, -bw / 2, 3.1, bw / 2, 3.85, 0.08, 'navy', ONE)
        g2.line([-bw / 2, 3.1, 0.1], [bw / 2, 3.1, 0.1], { w: 1.8, rank: 0 })
        g2.text(['CERAM', 'ICHE &', 'VETRI'][i], 0, 3.26, 0.11, 0.44, { w: 2.6, rank: 0, color: 5 })
      },
      b: (g2, i, bw) => {
        rect(g2, -bw * 0.47, 0, bw * 0.47, 3.05, 0.008, 'sky', { shard: 9, tone: 0.26 })
        const P = frame(-bw * 0.42, 0.1, bw * 0.42, 2.7, 0.03)
        g2.material('window', () => g2.face(P, 'dark', ONE))
        g2.path(P, { closed: true, w: 2, rank: 0, dbl: 0.4 })
        if (i === 1) crack(g2, r, 0, 0.2, 2.4, 1)
        else {
          g2.line([0, 0.1, 0.05], [0, 2.7, 0.05], { w: 1.4, rank: 1 })
          g2.lathe(
            [
              [0.14, 1],
              [0.14, 2.4]
            ],
            'white',
            { x: (i - 1) * bw * 0.5, z: 0.3, seg: 6, rings: [0, 1] }
          )
          for (let k = 0; k < 4; k++)
            g2.line([(i - 1) * bw * 0.5 - 0.13, 1.1 + k * 0.32, 0.45], [(i - 1) * bw * 0.5 + 0.13, 1.3 + k * 0.32, 0.45], {
              color: k % 2 ? 2 : 1,
              w: 5,
              rank: 1,
              over: 0
            })
        }
        rect(g2, -bw / 2, 3.1, bw / 2, 3.8, 0.08, 'cream2', ONE)
        g2.text(['SOLO', 'BARBIERE', 'BASETTE'][i], 0, 3.26, 0.11, i === 1 ? 0.4 : 0.32, { w: 2.4, rank: 0, color: i === 1 ? 1 : 2 })
      }
    },
    inside: (g2) => {
      const C = china(r)
      let on = 0
      for (let i = 0; i < 3; i++)
        g2.at(-W / 2 + 0.75, 0, -2.2 - i * 3, Math.PI / 2, () => {
          on = shelf(g2, r, 2.5, 3, on, C, 'PIATTI', 'glass', i)
        })
      for (let i = 0; i < 2; i++)
        g2.at(W / 2 - 0.75, 0, -half + 1.8 + i * 3, -Math.PI / 2, () => {
          on = shelf(g2, r, 2.5, 3, on, C, 'TAZZE', 'glass', i)
        })
      for (const [x, z, h] of [
        [-1.7, -3.2, 5],
        [0.4, -2.3, 7],
        [-0.6, -5.4, 6],
        [1.2, -4.6, 9]
      ]) {
        on = g2.object(
          {
            kind: 'glass',
            hp: 1,
            drag: 0.012,
            on: x === -1.7 ? on : 0,
            name: 'PILA DI PIATTI',
            score: 60,
            solid: { w: 0.8, d: 0.8, x, z, h: 1.4 }
          },
          () => {
            g2.lathe(
              [
                [0.5, 0],
                [0.12, 0.1],
                [0.12, 0.6],
                [0.5, 0.68],
                [0, 0.68]
              ],
              'plank',
              { x, z, seg: 7, rings: [0, 3] }
            )
            for (let k = 0; k < h; k++)
              plate(
                g2,
                x + Math.sin(k * 1.7) * 0.035 * k * 0.4,
                0.7 + k * 0.1,
                z + Math.cos(k * 1.3) * 0.03,
                0.33,
                k % 3 === 1 ? 'sky' : k % 3 === 2 ? 'pink' : 'white'
              )
          }
        )
      }
      party = [0, 1, 2].map((i) => {
        const bw = W / 3,
          x = -W / 2 + (i + 0.5) * bw
        return g2.object(
          { kind: 'stone', hp: 14.5, drag: 0.15, group: 902, name: 'PARETE', score: 60, solid: { w: bw, d: 0.4, x, z: -half, h: 4 } },
          () => {
            rect(g2, x - bw / 2, 0, x + bw / 2, 4, -half + 0.16, 'white', { shard: 1.9 })
            g2.quad(
              [x + bw / 2, 0, -half - 0.16],
              [x - bw / 2, 0, -half - 0.16],
              [x - bw / 2, 4, -half - 0.16],
              [x + bw / 2, 4, -half - 0.16],
              'pink',
              { shard: 1.9 }
            )
            if (i === 1) g2.at(x, 0, -half + 0.16, 0, () => crack(g2, r, 0, 0.2, 3, 1))
            g2.at(x, 0, -half - 0.16, Math.PI, () => {
              const P = frame(-0.8, 1.2, 0.8, 2.7, 0.02)
              g2.face(P, 'sky', { shard: 9, tone: -0.2 })
              g2.path(P, { closed: true, w: 2.4, rank: 0, dbl: 0.5 })
              g2.line([-0.5, 1.4, 0.04], [0.1, 2.5, 0.04], { w: 1.2, rank: 1 })
              g2.line([-0.15, 1.4, 0.04], [0.4, 2.4, 0.04], { w: 1.2, rank: 1 })
              rect(g2, -0.9, 0.85, 0.9, 1, 0.25, 'white', ONE)
              for (let k = 0; k < 4; k++)
                g2.lathe(
                  [
                    [0.06, 1],
                    [0.07, 1.2],
                    [0.03, 1.28],
                    [0, 1.34]
                  ],
                  ['green', 'red', 'yellow', 'blue'][k],
                  { x: -0.6 + k * 0.4, z: 0.16, seg: 5, lines: false }
                )
            })
          }
        )
      })
      for (let i = 0; i < 3; i++)
        g2.object(
          {
            kind: 'wood',
            hp: 1,
            drag: 0.01,
            toss: true,
            name: 'SEDIA',
            solid: { w: 0.5, d: 0.5, x: -W / 2 + 1, z: -half - 2 - i * 1.3, h: 1 }
          },
          () => {
            const x = -W / 2 + 1,
              z = -half - 2 - i * 1.3
            g2.quad(
              [x - 0.24, 0.45, z + 0.24],
              [x + 0.24, 0.45, z + 0.24],
              [x + 0.24, 0.45, z - 0.24],
              [x - 0.24, 0.45, z - 0.24],
              'red',
              both
            )
            g2.quad([x - 0.24, 0.5, z - 0.24], [x - 0.24, 0.5, z + 0.24], [x - 0.24, 1, z + 0.24], [x - 0.24, 1, z - 0.24], 'red', both)
            for (const [a, b] of [
              [-0.22, -0.22],
              [0.22, -0.22],
              [-0.22, 0.22],
              [0.22, 0.22]
            ])
              g2.line([x + a, 0, z + b], [x + a, 0.45, z + b], { w: 1.8, rank: 1 })
          }
        )
    }
  })
  return { ...S, party, W, half }
}

// ---- 3. CANTIERE: the shed where they are building a submarine for the beach
export function cantiere(g, r, D = 15) {
  const W = 9.6,
    planks = (g2, bw, h, k = 5) => {
      for (let i = 1; i < k; i++) {
        const x = -bw / 2 + (i * bw) / k
        g2.line([x + r.range(-0.04, 0.04), 0.05, 0.02], [x + r.range(-0.04, 0.04), h - 0.05, 0.02], {
          w: 1.2,
          rank: i % 2 ? 1 : 2,
          over: 0
        })
      }
      for (let i = 0; i < 3; i++) {
        const x = r.range(-0.4, 0.4) * bw,
          y = r.range(0.4, h - 0.4)
        g2.circle([x, y, 0.02], 0.05, { axis: 'z', seg: 5, w: 1, rank: 3 })
      }
    }
  const doors = (g2, i, bw, h, id, n) => {
    const c = i % 2 ? 'green' : 'blue'
    rect(g2, -bw * 0.5, 0, bw * 0.5, h - 0.3, 0.03, c, { shard: 1.6, tone: 0.05 })
    g2.path(frame(-bw * 0.48, 0.04, bw * 0.48, h - 0.3, 0.05), { closed: true, w: 2, rank: 0, dbl: 0.4 })
    g2.at(0, 0, 0.04, 0, () => planks(g2, bw, h - 0.3, 6))
    g2.line([-bw * 0.45, 0.4, 0.07], [bw * 0.45, h - 0.8, 0.07], { w: 2.6, rank: 1 })
    if (i === 1 && n === 3) {
      arrow(g2, 0, 1.9, 1.05, 0, 'yellow')
    }
  }
  return shell(g, r, {
    W,
    D,
    gh: 4.4,
    up: 0,
    kind: 'wood',
    col: 'plank',
    trim: 'white',
    inn: 'plank',
    hp: 15,
    drag: 0.07,
    name: 'CANTIERE',
    group: 903,
    nf: 3,
    nd: 3,
    open: { f: 1 },
    rh: 2.8,
    ceil: false,
    tile: 'coral',
    lean: [0.6, 0.3],
    floor: null,
    low: {
      f: doors,
      b: doors,
      r: (g2, i, bw, h) => {
        planks(g2, bw, h)
        pane(g2, r, 0, 1.6, 1.3, 1.1, 0, { round: 'white', sill: false })
      },
      l: (g2, i, bw, h) => {
        planks(g2, bw, h)
        if (i === 1) {
          rect(g2, -2.3, 2.1, 2.3, 3.5, 0.03, 'cream2', { shard: 2 })
          g2.path(frame(-2.3, 2.1, 2.3, 3.5, 0.05), { closed: true, w: 1.8, rank: 0 })
          g2.text('CANTIERE', 0, 2.84, 0.06, 0.5, { w: 2.4, rank: 0 })
          g2.text('ENTRATA LIBERA', 0, 2.28, 0.06, 0.34, { w: 2, rank: 1, color: 1 })
        } else pane(g2, r, 0, 1.6, 1.3, 1.1, 0, { round: 'white', sill: false })
      }
    },
    inside: (g2) => {
      const zc = -D / 2,
        c = ['white', 'blue']
      g2.object(
        {
          kind: 'metal',
          hp: 6,
          drag: 0.06,
          name: 'SOTTOMARINO DA SPIAGGIA',
          score: 500,
          solid: { w: 2.2, d: 6, x: 0, z: zc, h: 2.4 },
          detail: 0
        },
        () => {
          const P = [
            [0.05, -3.4],
            [0.75, -2.7],
            [1.1, -1.4],
            [1.18, 0],
            [1.1, 1.3],
            [0.72, 2.5],
            [0.05, 3.1]
          ]
          g2.at({ x: 0, y: 1.45, z: zc, pitch: Math.PI / 2 }, () => {
            for (let k = 0; k < P.length - 1; k++)
              g2.lathe([P[k], P[k + 1]], c[k % 2], { seg: 11, rings: k < P.length - 2 ? [1] : [], pen: { w: 1.7, rank: 0 } })
          })
          g2.lathe(
            [
              [0.5, 2.3],
              [0.46, 3.2],
              [0, 3.25]
            ],
            'red',
            { z: zc - 0.2, seg: 9, rings: [0, 1], pen: { w: 1.8, rank: 0 } }
          )
          for (const q of [-1, 1]) {
            for (const z of [-1.4, 0, 1.4])
              g2.at(q * 1.08, 1.75, zc + z, (q * Math.PI) / 2, () => {
                g2.material('window', () =>
                  g2.face(
                    [...Array(8).keys()].map((k) => [Math.cos((k / 8) * TAU) * 0.24, Math.sin((k / 8) * TAU) * 0.24, 0.1]),
                    'dark',
                    ONE
                  )
                )
                g2.circle([0, 0, 0.13], 0.26, { axis: 'z', seg: 9, w: 2, rank: 0 })
              })
            g2.box(q * 0.9, 0, zc + 1.5, 0.3, 0.8, 0.5, 'wood', { shard: 9 })
            g2.box(q * 0.9, 0, zc - 1.5, 0.3, 0.8, 0.5, 'wood', { shard: 9 })
          }
          for (const a of [0, 1.57, 3.14, 4.71])
            g2.face(
              [
                [0, 1.45, zc - 3.4],
                [Math.cos(a) * 0.7 - Math.sin(a) * 0.16, 1.45 + Math.sin(a) * 0.7 + Math.cos(a) * 0.16, zc - 3.5],
                [Math.cos(a) * 0.7 + Math.sin(a) * 0.16, 1.45 + Math.sin(a) * 0.7 - Math.cos(a) * 0.16, zc - 3.6]
              ],
              'yellow',
              both
            )
          g2.at(1.02, 0, zc + 0.7, Math.PI / 2, () => g2.text('QUASI STAGNO', 0, 1.1, 0.2, 0.26, { w: 1.9, rank: 0 }))
          g2.at(-1.02, 0, zc - 0.7, -Math.PI / 2, () => g2.text('QUASI STAGNO', 0, 1.1, 0.2, 0.26, { w: 1.9, rank: 0 }))
        }
      )
      for (let i = 0; i < 6; i++) {
        const x = (i % 2 ? 1 : -1) * r.range(2.4, 3.8),
          z = -1.8 - i * 2,
          k = ['red', 'blue', 'yellow', 'white', 'green', 'pink'][i]
        g2.at(x, 0, z, 0, () =>
          g2.object({ kind: 'metal', hp: 1, drag: 0.006, toss: true, name: 'VERNICE', solid: 'round' }, () => {
            g2.lathe(
              [
                [0.24, 0],
                [0.24, 0.44],
                [0, 0.42]
              ],
              'slate',
              { seg: 7, rings: [0, 1] }
            )
            g2.lathe(
              [
                [0.21, 0.45],
                [0, 0.46]
              ],
              k,
              { seg: 7, rings: [] }
            )
            g2.path(
              [
                [-0.24, 0.4, 0],
                [0, 0.7, 0.05],
                [0.24, 0.4, 0]
              ],
              { w: 1.4, rank: 2 }
            )
            g2.path(
              [
                [0.1, 0.44, 0.2],
                [0.12, 0.2, 0.25],
                [0.1, 0.08, 0.25]
              ],
              { w: 4, rank: 1, color: [1, 2, 3, 5, 4, 7][i] }
            )
          })
        )
      }
      for (const [x, z] of [
        [-3.6, -5],
        [3.5, -9]
      ])
        g2.at(x, 0, z, 0.1, () =>
          g2.object({ kind: 'wood', hp: 2, drag: 0.015, name: 'ASSI', solid: { w: 0.8, d: 3.4, h: 0.8 } }, () => {
            for (let k = 0; k < 4; k++)
              g2.box(r.range(-0.1, 0.1), k * 0.18, 0, 0.7, 0.15, 3.4, k % 2 ? 'plank' : 'wood', { shard: 2, pen: { w: 1.2, rank: 1 } })
          })
        )
    }
  })
}
