// The market: an alley full of stalls under borrowed umbrellas. The highway goes over the middle of it.
import { lerp, TAU } from '../../core/math.js'
import { RUN } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WARM, WHITE, YELLOW } from './look.js'
import { awning, bin, box, crate, F, FINE, lantern, MID, neon, OUT, THIN, tube, wire } from './parts.js'
import { M } from './road.js'
import { shop } from './street.js'
import * as SIGN from './signs.js'

/** An open umbrella, handle down, its rim r wide and level at the origin. */
export function brolly(g, r, color, kind, { stick = 1.1 } = {}) {
  const n = 8,
    P = (a, k, y) => [Math.sin(a) * r * k, y * r, Math.cos(a) * r * k]
  g.material('cloth', () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU
      g.quad(P(a, 1, 0), P(b, 1, 0), P(b, 0.62, 0.3), P(a, 0.62, 0.3), color, { shard: 99, both: true })
      g.face([P(a, 0.62, 0.3), P(b, 0.62, 0.3), [0, 0.42 * r, 0]], color, { shard: 99, both: true })
    }
  })
  const rim = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU
    rim.push(P(a, 1, 0))
    if (i < n) {
      rim.push(P(a + TAU / n / 2, 0.93, 0.05))
      g.path([P(a, 1, 0), P(a, 0.62, 0.3), [0, 0.42 * r, 0]], { ...THIN, kind, over: 0 })
    }
  }
  g.path(rim, { ...MID, kind, over: 0 })
  g.line([0, 0.42 * r, 0], [0, 0.42 * r - stick, 0], { ...MID, kind, over: 0 })
}
/** What stalls sell. Each draws its goods on a counter 0.95 m high, W wide, 1.3 deep. */
const GOODS = {
  fruit(g, W) {
    const r = g.r
    for (let x = -W / 2 + 0.3; x < W / 2 - 0.2; x += 0.62) {
      const c = r.pick(['orange', 'red', 'mint', 'yellow', 'pink'])
      g.box(x, 0.95, 0.2, 0.56, 0.22, 0.8, 'wood', { ...F, pen: FINE })
      g.material('lamp', () => {
        for (let i = 0; i < 3; i++) g.blob(x + r.range(-0.1, 0.1), 1.2, -0.05 + i * 0.25, 0.15, 0.13, 0.14, c, { seg: 4, rough: 0.05 })
      })
    }
  },
  fish(g, W) {
    const r = g.r
    g.quad([-W / 2 + 0.1, 1, 0.75], [W / 2 - 0.1, 1, 0.75], [W / 2 - 0.1, 1.35, -0.4], [-W / 2 + 0.1, 1.35, -0.4], 'ice', {
      ...F,
      tone: -0.3
    })
    for (let i = 0; i < 9; i++) {
      const x = lerp(-W / 2 + 0.4, W / 2 - 0.4, (i % 5) / 4) + (i > 4 ? 0.2 : 0),
        z = i > 4 ? 0 : 0.42,
        y = 1.06 + (0.75 - z) * 0.3
      g.path(
        [
          [x - 0.28, y, z],
          [x - 0.05, y + 0.05, z - 0.09],
          [x + 0.2, y, z],
          [x + 0.34, y + 0.04, z - 0.12],
          [x + 0.32, y - 0.02, z + 0.1],
          [x + 0.2, y, z],
          [x - 0.05, y - 0.03, z + 0.09],
          [x - 0.28, y, z]
        ],
        { ...MID, rank: 2, kind: CYAN, over: 0 }
      )
    }
  },
  masks(g, W) {
    const r = g.r
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const x = lerp(-W / 2 + 0.45, W / 2 - 0.45, i / 3),
          y = 1.35 + j * 0.62,
          c = r.pick(['white', 'red', 'yellow', 'mint'])
        g.material('sign', () =>
          g.face(
            Array.from({ length: 8 }, (_, k) => [x - Math.sin((k / 8) * TAU) * 0.2, y + Math.cos((k / 8) * TAU) * 0.26, -0.35]),
            c,
            F
          )
        )
        for (const q of [-1, 1])
          g.line([x + q * 0.09 - 0.03, y + 0.05, -0.33], [x + q * 0.09 + 0.03, y + 0.07, -0.33], { w: 1.6, rank: 2, over: 0 })
        g.line([x - 0.07, y - 0.1, -0.33], [x + 0.07, y - 0.1 + r.range(-0.05, 0.05), -0.33], { w: 1.4, rank: 2, over: 0 })
      }
  },
  buns(g, W) {
    for (const x of [-W * 0.28, 0, W * 0.28])
      for (let k = 0; k < 3; k++) {
        g.lathe(
          [
            [0.42, 0.95 + k * 0.24],
            [0.42, 1.16 + k * 0.24]
          ],
          'wood',
          { x, z: 0.2, seg: 9, rings: [0, 1], sides: 0, pen: THIN }
        )
        if (k === 2)
          for (let i = 0; i < 3; i++)
            tube(
              g,
              Array.from({ length: 5 }, (_, j) => [x - 0.2 + i * 0.2 + Math.sin(j * 1.4 + i) * 0.07, 1.75 + j * 0.24, 0.2]),
              WARM,
              { kind: RUN, w: 1.1 }
            )
      }
  },
  goldfish(g, W) {
    const r = g.r
    for (let i = 0; i < 6; i++) {
      const x = lerp(-W / 2 + 0.4, W / 2 - 0.4, i / 5),
        y = 1.75 - (i % 2) * 0.35
      g.line([x, 2.3, 0.35], [x, y + 0.24, 0.35], FINE)
      g.material('lamp', () => g.blob(x, y, 0.35, 0.21, 0.24, 0.21, 'cyan', { seg: 7, rough: 0.03 }))
      tube(
        g,
        [
          [x - 0.08, y - 0.02, 0.57],
          [x + 0.03, y + 0.04, 0.58],
          [x + 0.11, y, 0.57],
          [x + 0.03, y - 0.05, 0.58],
          [x - 0.08, y - 0.02, 0.57]
        ],
        ORANGE,
        { w: 1.4 }
      )
    }
    g.box(0, 0.95, 0.1, W * 0.8, 0.4, 0.9, 'cyan', { ...F, pen: MID })
  },
  lamps(g, W) {
    const r = g.r
    for (let i = 0; i < 5; i++) {
      const x = lerp(-W / 2 + 0.4, W / 2 - 0.4, i / 4),
        c = r.pick(['yellow', 'pink', 'mint', 'cyan'])
      g.material('lamp', () =>
        g.lathe(
          [
            [0.24, 1.32],
            [0.1, 1.68],
            [0.02, 1.7]
          ],
          c,
          { x, z: 0.25, seg: 7, lines: false }
        )
      )
      g.line([x, 0.95, 0.25], [x, 1.32, 0.25], MID)
      g.circle([x, 1.32, 0.25], 0.24, { seg: 7, ...THIN })
    }
  }
}
const KINDS = Object.keys(GOODS)
/** A stall W wide, its counter at z = 0 facing +z, a roof on four sticks. */
export function stall(g, W, what, a, b, dye) {
  const id = g.object(
    {
      kind: 'wood',
      hp: 4,
      name: what === 'goldfish' ? 'goldfish stall' : what + ' stall',
      drag: 0.05,
      score: 45,
      solid: { w: W, d: 1.6, h: 1.4 }
    },
    () => {
      g.ink({ kind: dye }, () => {
        g.box(0, 0, 0.1, W, 0.95, 1.2, 'wall', { shard: 1.4, pen: MID })
        g.material('sign', () => g.quad(...box(-W / 2 + 0.1, W / 2 - 0.1, 0.12, 0.8, 0.72), a, { shard: 1.2 }))
        for (let x = -W / 2 + 0.4; x < W / 2 - 0.2; x += 0.5) g.line([x, 0.12, 0.74], [x, 0.8, 0.74], FINE)
        GOODS[what](g, W)
        for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [0.66, -0.7]) g.line([x, 0, z], [x, 2.5, z], MID)
      })
    }
  )
  g.object({ kind: 'cloth', hp: 1, on: id, name: 'awning', drag: 0.01, solid: { w: W, d: 2, h: 0.8, y: 2 } }, () => {
    g.at(0, 0, -0.75, 0, () => awning(g, W + 0.3, 2.95, 1.9, a, b, 6))
  })
  g.object({ kind: 'paper', hp: 1, on: id, name: 'lantern', solid: false }, () => {
    for (const q of [-1, 1]) g.at(q * (W / 2 - 0.2), 2.1, 1.2, 0, () => lantern(g, 0.24, 0.5, q > 0 ? 'orange' : 'yellow', { own: false }))
  })
}
export function market(w) {
  const g = w.s,
    r = w.r.fork('market'),
    R = w.road,
    a = M.market + 2,
    b = M.corner - 6,
    // on the left it stops early: that is the way into the laundry
    end = (k) => (k > 0 ? M.m5 + 1 : b),
    COL = [
      ['pink', 'white', PINK],
      ['cyan', 'dark', CYAN],
      ['orange', 'yellow', ORANGE],
      ['mint', 'white', MINT],
      ['violet', 'pink', VIOLET],
      ['red', 'white', ORANGE],
      ['yellow', 'dark', YELLOW]
    ],
    under = (s) => s > M.m2 + 12 && s < M.m2 + 72
  // ---- behind: shops, elbow to elbow
  const keys = [
    'masks',
    'dumplings',
    'hats',
    'goldfish',
    'mended',
    'buns',
    'kites',
    'spoons',
    'noodles',
    'twine',
    'ices',
    'tea',
    'candles',
    'socks',
    'radio',
    'baths'
  ]
  let n = 0
  for (const k of [1, -1])
    for (let s = a + 4; s < end(k) - 4; ) {
      const W = r.range(7.6, 10.4),
        m = s + W / 2
      // behind these stalls stands a machine with toys in it, and nobody would look at a shop
      if (k > 0 && m > M.m3 + 11 && m < M.m3 + 48) {
        s += W
        n++
        continue
      }
      w.beside(m, k, 4.7, (_, q) => {
        w.take(q.x, q.z, 6)
        g.bone(blockAt(m - 4), () => shop(g, W - 0.5, keys[(n * 5 + 1) % keys.length], { h: r.range(5.6, 6.8), sign: !under(m) }))
      })
      s += W
      n++
    }
  // ---- in front: stalls, with gaps to dive through
  n = 0
  for (const k of [1, -1])
    for (let s = a + (k > 0 ? 8 : 5); s < end(k); ) {
      const W = r.range(3.2, 4.2),
        c = COL[(n * 3 + (k > 0 ? 0 : 2)) % COL.length],
        what = KINDS[(n * 5 + (k > 0 ? 0 : 3)) % KINDS.length]
      g.bone(blockAt(s - 3), () => w.beside(s, k, 1.35, () => stall(g, W, what, c[0], c[1], c[2]), { yaw: r.range(-0.06, 0.06) }))
      s += W + (r() < 0.3 ? r.range(2.2, 4) : r.range(0.5, 0.9))
      n++
    }
  for (let i = 0; i < 34; i++) {
    const k = r.sign(),
      s = r.range(a, end(k))
    g.bone(blockAt(s), () =>
      w.beside(s, k, r.range(0.6, 3.6), () => (r() < 0.7 ? crate(g, r.range(0.6, 0.9)) : bin(g, 'cyan')), { yaw: r.range(-1, 1) })
    )
  }
  // ---- above: umbrellas, all the ones that were sold out
  const cols = [
    ['pink', PINK],
    ['cyan', CYAN],
    ['yellow', YELLOW],
    ['mint', MINT],
    ['violet', VIOLET],
    ['orange', ORANGE],
    ['red', PINK],
    ['ice', WHITE]
  ]
  let c = 0
  for (const [s0, s1] of [
    [a + 10, a + 46],
    [M.m3 + 22, M.m3 + 60]
  ])
    for (let s = s0; s < s1; s += 3.2) {
      const p = R.at(s, 0, {}),
        W = p.w / 2 + 3
      g.bone(blockAt(s - 5), () =>
        w.onRoad(s, 0, () => {
          const at = wire(g, [-W, 7.4, 0], [W, 7.4, 0], 0.7, { w: 1 })
          for (let i = 0; i < 6; i++) {
            const t = 0.12 + (i + (c % 2) * 0.5) * 0.145,
              [x, y] = at(t),
              [col, kind] = cols[(c * 3 + i * 5) % cols.length]
            g.at(
              {
                x,
                y: y - 0.55 + r.range(-0.2, 0.2),
                z: r.range(-0.4, 0.4),
                yaw: r() * 3,
                pitch: r.range(-0.18, 0.18),
                roll: r.range(-0.18, 0.18)
              },
              () => brolly(g, r.range(1.1, 1.35), col, kind)
            )
          }
          c++
        })
      )
    }
  // lanterns on strings where there are no umbrellas
  for (let s = a + 50; s < b - 2; s += 5.6) {
    if (s > M.m3 + 20 && s < M.m3 + 62) continue
    const p = R.at(s, 0, {}),
      W = p.w / 2 + 3.4,
      y = under(s) ? 6.6 : 7.6
    g.bone(blockAt(s - 5), () =>
      w.onRoad(s, 0, () => {
        const at = wire(g, [-W, y, 0], [W, y + 0.4, 1.4], 1.3, { w: 1 })
        for (let i = 0; i < 6; i++) {
          const q = at(0.1 + i * 0.16)
          g.at(q[0], q[1], q[2], 0, () => lantern(g, 0.42, 0.84, i % 2 ? 'red' : 'orange', { own: false }))
        }
      })
    )
  }
  // ---- a gate at each end
  for (const [s, t, d1] of [
    [M.market + 3, 'MARKET', PINK],
    [b + 1, 'TEKRAM', MINT]
  ]) {
    const p = R.at(s, 0, {}),
      W = p.w / 2 + 1.5
    g.bone(blockAt(s - 14), () =>
      w.onRoad(s, 0, () =>
        g.at(0, 0, 0, Math.PI, () => {
          for (const x of [-W, W])
            g.at(x, 0, 0, 0, () =>
              g.object({ kind: 'wood', hp: Infinity, name: 'gate', solid: { w: 0.8, d: 0.8, h: 7 } }, () => {
                g.box(0, -0.2, 0, 0.8, 8, 0.8, 'red', { shard: 999, pen: OUT })
                for (let y = 0.6; y < 7; y += 0.6)
                  tube(
                    g,
                    [
                      [-0.42, y, 0.43],
                      [0.42, y + 0.28, 0.43]
                    ],
                    d1,
                    { w: 1.7, kind: RUN }
                  )
              })
            )
          const top = (y, q, h) => {
            const P = Array.from({ length: 9 }, (_, i) => {
              const u = i / 4 - 1
              return [u * (W + q), y + 0.9 * u ** 4]
            })
            for (let i = 1; i < 9; i++)
              g.quad(
                [P[i - 1][0], P[i - 1][1], 0.6],
                [P[i][0], P[i][1], 0.6],
                [P[i][0], P[i][1] + h, 0.6],
                [P[i - 1][0], P[i - 1][1] + h, 0.6],
                'red',
                F
              )
            for (const k of [0, h])
              g.path(
                P.map(([x, v]) => [x, v + k, 0.62]),
                { ...OUT, kind: d1, over: 0 }
              )
          }
          top(8.6, 2.4, 0.9)
          top(7.2, 0.6, 0.5)
          g.box(0, 7.6, 0.2, 8.4, 2.3, 0.4, 'dark', { ...F, pen: OUT, tone: 0.3 })
          tube(g, box(-4, 4, 7.78, 9.72, 0.44), d1, { closed: true })
          neon(g, t, 0, 8.1, 0.46, 1.35, WHITE)
        })
      )
    )
  }
}
