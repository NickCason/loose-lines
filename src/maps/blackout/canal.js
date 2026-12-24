// The bottom of the page: a corner with a laundry in it, a quay, a canal with boats, and a bridge that throws you.
import { lerp, TAU } from '../../core/math.js'
import { BLINK, FAIL, GLINT, OWN, STEADY, WINK } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WHITE, YELLOW } from './look.js'
import { BIG, box, chevron, F, FINE, lamp, lantern, MID, neon, OUT, THIN, tube, wire } from './parts.js'
import { M, WATER } from './road.js'

export const QUAY = -81.6,
  FAR = -104,
  SIDE = [32.5, 49.5, -56]
/** The laundry you can drive through: its middle, its yaw (the way through), half its length and width. */
export const WASH = { x: 77.2, z: -43.4, yaw: (-135 * Math.PI) / 180, l: 13, w: 6.2 }

export function canal(w) {
  corner(w)
  laundry(w)
  quay(w)
  bridge(w)
  boats(w)
}
/** Outside of the corner: arrows, and a row of lamps leaning over. */
function corner(w) {
  const g = w.s,
    R = w.road
  for (let s = M.corner - 2; s < M.quay + 4; s += 6.4)
    g.bone(0, () =>
      w.beside(s, -1, 2.6, () =>
        g.object({ kind: 'stone', hp: 12, name: 'kerb wall', drag: 0.12, solid: { w: 6.2, d: 0.5, h: 1 } }, () => {
          g.box(0, -0.1, 0, 6.2, 1.1, 0.5, 'slate', { shard: 1.6, pen: OUT })
          for (let i = -2; i <= 2; i++) g.line([i * 1.2, 0, 0.27], [i * 1.2 + 0.5, 1, 0.27], FINE)
          tube(
            g,
            [
              [-3, 0.6, 0.29],
              [3, 0.6, 0.29]
            ],
            ORANGE,
            { w: 2.4, kind: GLINT }
          )
        })
      )
    )
  for (const s of [M.corner + 6, M.corner + 18, M.corner + 30])
    g.bone(blockAt(s - 6), () => w.beside(s, -1, 4.2, () => g.at(0, 0.6, 0, 0, () => chevron(g, 1, YELLOW, 4))))
  for (const s of [M.corner - 4, M.corner + 12, M.corner + 26, M.quay + 2])
    g.bone(blockAt(s - 6), () => w.beside(s, -1, 4.6, () => lamp(g, 8.6)))
}
/** WASH AND GO. In at one glass wall, out at the other. */
function laundry(w) {
  const g = w.s,
    r = w.r.fork('wash'),
    { x, z, yaw, l, w: W } = WASH,
    H = 5.4
  w.take(x, z, 15)
  g.bone(blockAt(M.corner + 2), () =>
    g.at(x, -0.1, z, yaw, () => {
      const pane = (zz, turn) =>
        g.at(0, 0, zz, turn, () => {
          for (let i = -1; i < 2; i++)
            g.at(i * (W * 0.64), 0, 0, 0, () =>
              g.object({ kind: 'glass', hp: 2, name: 'shop window', drag: 0.01, solid: { w: W * 0.6, d: 0.3, h: 3.4 } }, () => {
                g.material('window', () => g.quad(...box(-W * 0.3, W * 0.3, 0.1, 3.5, 0), 'ice', { shard: 0.9, both: true }))
                g.path(box(-W * 0.3, W * 0.3, 0.1, 3.5, 0.03), { ...OUT, closed: true, kind: CYAN })
                g.line([-W * 0.2, 0.8, 0.04], [W * 0.1, 3, 0.04], THIN)
                g.line([-W * 0.05, 0.7, 0.04], [W * 0.2, 2.4, 0.04], THIN)
              })
            )
          g.at(0, 3.7, 0.3, 0, () => {
            g.box(0, 0, -0.3, W * 2, 2.6, 0.4, 'dark', { ...F, pen: OUT, tone: 0.3 })
            tube(g, box(-W + 0.2, W - 0.2, 0.2, 2.4, 0), CYAN, { closed: true })
            neon(g, 'WASH', -1.9, 0.7, 0.02, 1.35, WHITE)
            neon(g, '& GO', 3.1, 0.7, 0.02, 1.35, PINK, { act: turn ? STEADY : BLINK })
          })
        })
      pane(l, 0)
      pane(-l, Math.PI)
      // side walls, floor lights, roof
      for (const q of [-1, 1]) {
        const X = q * (W + 0.2)
        g.quad(
          ...(q > 0
            ? [
                [X, 0, l],
                [X, 0, -l],
                [X, H, -l],
                [X, H, l]
              ]
            : [
                [X, 0, -l],
                [X, 0, l],
                [X, H, l],
                [X, H, -l]
              ]),
          'wall',
          { shard: 999, both: true }
        )
        for (const y of [0, H]) g.line([X, y, -l], [X, y, l], { ...OUT, kind: CYAN })
        for (const zz of [-l, l]) g.line([X, 0, zz], [X, H, zz], { ...OUT, kind: CYAN })
        const a = g.xf([X + q * 0.6, 0, 0])
        w.wall({ x: a[0], z: a[2], w: 1.2, d: l * 2 - 1, yaw, y0: -2, y1: 6 })
        // machines, going round
        for (let i = 0; i < 9; i++) {
          const zz = lerp(-l + 2, l - 2, i / 8)
          g.at(q * (W - 0.75), 0, zz, -q * Math.PI * 0.5, () =>
            g.object({ kind: 'metal', hp: 4, toss: i % 3 !== 1, name: 'washing machine', drag: 0.03, score: 45 }, () => {
              g.box(0, 0, 0, 1.25, 1.45, 1.1, 'white', { ...F, pen: MID })
              const c = r.pick(['cyan', 'pink', 'mint', 'violet'])
              g.material('lamp', () =>
                g.face(
                  Array.from({ length: 9 }, (_, k) => [-Math.sin((k / 9) * TAU) * 0.4, 0.66 + Math.cos((k / 9) * TAU) * 0.4, 0.57]),
                  c,
                  F
                )
              )
              g.circle([0, 0.66, 0.59], 0.44, { axis: 'z', seg: 11, ...MID, over: 0 })
              tube(
                g,
                Array.from({ length: 7 }, (_, k) => [Math.sin(k * 1.4) * 0.07 * k * 0.8, 0.66 + Math.cos(k * 1.4) * 0.07 * k * 0.8, 0.6]),
                WHITE,
                { kind: i % 2 ? BLINK : WINK, w: 1.2 }
              )
              for (const u of [-0.4, 0.2]) g.circle([u, 1.27, 0.57], 0.08, { axis: 'z', seg: 5, ...FINE })
            })
          )
        }
      }
      g.quad([-W - 0.2, H, l], [W + 0.2, H, l], [W + 0.2, H, -l], [-W - 0.2, H, -l], 'wall', { shard: 999, both: true, tone: 0.2 })
      for (let i = 0; i < 5; i++)
        tube(
          g,
          [
            [-W + 0.6, H - 0.2, lerp(-l + 2, l - 2, i / 4)],
            [W - 0.6, H - 0.2, lerp(-l + 2, l - 2, i / 4)]
          ],
          i % 2 ? CYAN : WHITE,
          { w: 2.4 }
        )
      // washing, left to dry indoors, naturally
      for (let i = 0; i < 4; i++) {
        const zz = lerp(-l + 4, l - 4, i / 3)
        g.object({ kind: 'cloth', hp: 1, name: 'washing', solid: false }, () => {
          const at = wire(g, [-W, 4.6, zz], [W, 4.6, zz], 0.3, { w: 1 })
          for (let k = 0; k < 6; k++) {
            const q = at(0.12 + k * 0.15),
              s = 0.42,
              c = r.pick(['pink', 'cyan', 'white', 'yellow', 'mint'])
            g.material('cloth', () =>
              g.quad([q[0] - s, q[1] - 1.1, zz], [q[0] + s, q[1] - 1.1, zz], [q[0] + s, q[1], zz], [q[0] - s, q[1], zz], c, {
                ...F,
                both: true
              })
            )
            g.path(
              k % 2
                ? box(q[0] - s, q[0] + s, q[1] - 1.1, q[1], zz + 0.02)
                : [
                    [q[0] - 0.4, q[1], zz + 0.02],
                    [q[0] - 0.36, q[1] - 1.1, zz + 0.02],
                    [q[0], q[1] - 0.5, zz + 0.02],
                    [q[0] + 0.36, q[1] - 1.1, zz + 0.02],
                    [q[0] + 0.4, q[1], zz + 0.02]
                  ],
              { ...THIN, closed: true }
            )
          }
        })
      }
    })
  )
}
/** The quay wall, bollards, chains, and what waits by the water. */
function quay(w) {
  const g = w.s,
    r = w.r.fork('quay'),
    y0 = WATER - 0.6
  const stone = (x0, x1, z, front) => {
    const n = Math.ceil(Math.abs(x1 - x0) / 9)
    for (let i = 0; i < n; i++) {
      const a = lerp(x0, x1, i / n),
        b = lerp(x0, x1, (i + 1) / n)
      g.bone(blockAt(w.road.nearest((a + b) / 2, z, -1, {}).s - 8), () => {
        const Q = [
          [a, y0, z],
          [b, y0, z],
          [b, 0.12, z],
          [a, 0.12, z]
        ]
        g.quad(...(front > 0 ? [Q[1], Q[0], Q[3], Q[2]] : Q), 'slate', { shard: 999, both: true })
        g.line(Q[3], Q[2], { ...BIG, over: 0 })
        for (const y of [-0.7, -1.5]) g.line([a, y, z - front * 0.03], [b, y, z - front * 0.03], THIN)
        for (let k = 0; k < 5; k++) {
          const u = lerp(a, b, r()),
            y = r.pick([0.1, -0.7, -1.5])
          g.line([u, y, z - front * 0.03], [u, y - 0.75, z - front * 0.03], FINE)
        }
        tube(
          g,
          [
            [a + 0.3, -0.35, z - front * 0.06],
            [b - 0.3, -0.35, z - front * 0.06]
          ],
          i % 2 ? CYAN : VIOLET,
          { w: 1.6, kind: i % 5 === 2 ? FAIL : STEADY }
        )
      })
    }
  }
  stone(150, SIDE[1], QUAY, 1)
  stone(SIDE[0], -70, QUAY, 1)
  stone(150, -90, FAR, -1)
  // the side canal, under the bridge
  for (const [x, q] of [
    [SIDE[0], 1],
    [SIDE[1], -1]
  ])
    g.bone(blockAt(M.hump - 14), () => {
      const Q = [
        [x, y0, QUAY],
        [x, y0, SIDE[2]],
        [x, 0.1, SIDE[2]],
        [x, 0.1, QUAY]
      ]
      g.quad(...(q > 0 ? [Q[1], Q[0], Q[3], Q[2]] : Q), 'slate', { shard: 999, both: true })
      g.line(Q[2], Q[3], OUT)
      tube(
        g,
        [
          [x + q * 0.05, -0.4, QUAY],
          [x + q * 0.05, -0.4, SIDE[2]]
        ],
        MINT,
        { w: 1.8 }
      )
    })
  g.bone(blockAt(M.hump - 14), () => {
    const Q = [
      [SIDE[0], y0, SIDE[2]],
      [SIDE[1], y0, SIDE[2]],
      [SIDE[1], 0.1, SIDE[2]],
      [SIDE[0], 0.1, SIDE[2]]
    ]
    g.quad(Q[1], Q[0], Q[3], Q[2], 'slate', { shard: 999, both: true })
    g.line(Q[2], Q[3], OUT)
  })
  for (let s = M.quay - 2; s < M.tunnel + 26; s += 5) {
    if (Math.abs(s - M.hump) < 13) continue
    g.bone(blockAt(s - 5), () =>
      w.beside(s, -1, 3.6, (_, p) => {
        g.object({ kind: 'metal', hp: 4, name: 'bollard', drag: 0.03, solid: { w: 0.5, d: 0.5, h: 1 } }, () =>
          g.lathe(
            [
              [0.22, 0],
              [0.18, 0.6],
              [0.3, 0.75],
              [0.22, 0.95],
              [0.02, 1]
            ],
            'steel',
            { seg: 7, rings: [2, 3], pen: MID }
          )
        )
        g.object({ kind: 'metal', hp: 2, name: 'chain', solid: { w: 4.4, d: 0.2, h: 0.7, x: 2.5 }, drag: 0.01 }, () => {
          const P = Array.from({ length: 6 }, (_, i) => [0.2 + i * 0.92, 0.72 - 0.35 * Math.sin((i / 5) * Math.PI), 0])
          g.path(P, { ...MID, over: 0 })
          for (const [x, y] of P.slice(1, 5)) g.circle([x, y, 0], 0.09, { axis: 'z', seg: 4, ...FINE })
        })
      })
    )
  }
  for (const s of [M.quay + 8, M.hump + 22, M.tunnel + 6, M.tunnel + 22])
    g.bone(blockAt(s - 5), () => w.beside(s, -1, 2.2, () => lamp(g, 8.2, 'ice')))
  // where the boats go from
  g.bone(blockAt(M.hump + 8), () =>
    w.beside(M.hump + 27, -1, 3.1, () =>
      g.object({ kind: 'wood', hp: 5, name: 'ticket office', drag: 0.08, solid: { w: 3, d: 2, h: 2.6 } }, () => {
        g.box(0, 0, 0, 3, 2.6, 1.8, 'wall', { shard: 1.3, pen: OUT })
        g.material('window', () => g.quad(...box(-1, 1, 1.1, 2.1, 0.92), 'warm', { shard: 1 }))
        g.path(box(-1, 1, 1.1, 2.1, 0.94), { ...MID, closed: true })
        neon(g, 'BOATS', 0, 2.85, 0.4, 0.72, CYAN)
        g.text('SINKING ONLY SLIGHTLY', 0, 0.62, 0.94, 0.19, { w: 1.1 })
      })
    )
  )
}
/** The bridge with a kick in it. */
function bridge(w) {
  const g = w.s,
    R = w.road,
    a = M.hump - 12,
    b = M.hump + 12,
    n = 12,
    at = (s, q, h) => {
      const p = R.at(s, 0, {})
      return [p.x + Math.cos(p.yaw) * q * (p.w / 2 + 0.4), p.y + h, p.z - Math.sin(p.yaw) * q * (p.w / 2 + 0.4)]
    }
  g.bone(blockAt(M.hump - 16), () => {
    for (const q of [1, -1]) {
      const top = [],
        low = []
      for (let i = 0; i <= n; i++) {
        const s = lerp(a, b, i / n),
          u = (i / n) * 2 - 1
        top.push(at(s, q, 0.1))
        const p = at(s, q, 0)
        low.push([p[0], Math.abs(u) > 0.72 ? WATER - 0.6 : lerp(WATER - 0.6, p[1] - 1, Math.sqrt(Math.max(0, 1 - (u / 0.72) ** 2))), p[2]])
      }
      for (let i = 0; i < n; i++) {
        const Q = [low[i], low[i + 1], top[i + 1], top[i]]
        g.quad(...(q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), 'slate', { shard: 999, both: true })
      }
      g.path(low, { ...OUT, over: 0 })
      tube(
        g,
        low.slice(2, -2).map((p) => [p[0], p[1] + 0.35, p[2] - q * 0.05 + q * 0.1]),
        PINK,
        { w: 2.2 }
      )
      // parapet, in stones
      for (let i = 0; i < n; i += 1) {
        const s = lerp(a, b, (i + 0.5) / n),
          p = at(s, q, 0),
          pit = R.at(s, 0, {})
        g.at({ x: p[0], y: p[1], z: p[2], yaw: pit.yaw + Math.PI / 2, roll: -pit.pitch }, () =>
          g.object({ kind: 'stone', hp: 14, name: 'parapet', drag: 0.12, solid: { w: 2.1, d: 0.45, h: 1.2, y: -0.5 } }, () => {
            g.box(0, 0, 0, 2.05, 0.75, 0.42, 'slate', { ...F, pen: OUT })
            tube(
              g,
              [
                [-1, 0.86, 0],
                [1, 0.86, 0]
              ],
              CYAN,
              { w: 2, kind: GLINT }
            )
          })
        )
      }
    }
  })
  // under the arch: the deck
  g.bone(blockAt(M.hump - 16), () => {
    for (let i = 0; i < n; i++) {
      const s0 = lerp(a, b, i / n),
        s1 = lerp(a, b, (i + 1) / n)
      g.quad(at(s0, 1, -0.9), at(s0, -1, -0.9), at(s1, -1, -0.9), at(s1, 1, -0.9), 'slate', { shard: 999, tone: 0.4 })
    }
    w.onRoad(M.hump - 26, -(R.at(M.hump - 26, 0, {}).w / 2 + 2.4), () =>
      g.at(0, 0, 0, Math.PI, () =>
        g.object({ kind: 'metal', hp: 5, name: 'road sign', drag: 0.03, solid: { w: 2.4, d: 0.3, h: 3 } }, () => {
          for (const x of [-0.8, 0.8]) g.line([x, 0, -0.06], [x, 1.2, -0.06], OUT)
          g.box(0, 1.1, -0.05, 2.6, 2.1, 0.12, 'dark', { ...F, pen: OUT })
          tube(g, box(-1.2, 1.2, 1.2, 3.1, 0.04), YELLOW, { closed: true, w: 1.6 })
          neon(g, 'HUMP', 0, 2.2, 0.05, 0.62, YELLOW)
          neon(g, 'BACK', 0, 1.42, 0.05, 0.5, WHITE)
        })
      )
    )
  })
}
/** Three boats, always on their way somewhere (moves.js: boat). */
function boats(w) {
  const g = w.s,
    r = w.r.fork('boats')
  const hull = (L, B, col, dye) => {
    const n = 8,
      half = (u) => B * Math.sin(Math.min(1, (0.5 - Math.abs(u)) * 3.4 + 0.25) * Math.PI * 0.5),
      deck = (u) => 0.55 + 1.1 * (Math.abs(u) * 2) ** 3
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const u = i / n - 0.5,
          v = (i + 1) / n - 0.5,
          Q = [
            [s * half(u) * 0.8, -0.4, u * L],
            [s * half(v) * 0.8, -0.4, v * L],
            [s * half(v), deck(v), v * L],
            [s * half(u), deck(u), u * L]
          ]
        g.quad(...(s > 0 ? [Q[1], Q[0], Q[3], Q[2]] : Q), col, { shard: 999 })
        g.line(Q[3], Q[2], { ...OUT, kind: dye, over: 0 })
        g.line([s * half(u) * 0.92, 0.2, u * L], [s * half(v) * 0.92, 0.2, v * L], { ...THIN, kind: dye, over: 0 })
      }
    g.quad([-B, 0.5, L * 0.36], [B, 0.5, L * 0.36], [B, 0.5, -L * 0.36], [-B, 0.5, -L * 0.36], 'wood', { shard: 999 })
  }
  const BOATS = [
    [
      130,
      -90,
      15,
      () => {
        hull(15, 2.1, 'red', ORANGE)
        g.box(0, 0.5, -0.5, 3, 2, 6.4, 'wall', { ...F, pen: { ...OUT, kind: ORANGE } })
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            g.at(s * 1.52, 0, -2.6 + i * 2, (s * Math.PI) / 2, () => {
              g.material('window', () => g.quad(...box(-0.6, 0.6, 1.1, 2, 0.02), 'warm', F))
              g.path(box(-0.6, 0.6, 1.1, 2, 0.04), { ...MID, closed: true, kind: ORANGE })
            })
        for (let i = 0; i < 6; i++)
          for (const s of [-1, 1]) g.at(s * 1.9, 2.7, -3.6 + i * 1.3, 0, () => lantern(g, 0.26, 0.5, i % 2 ? 'orange' : 'red'))
        for (const s of [-1, 1]) g.at(s * 1.58, 0, -0.6, (s * Math.PI) / 2, () => neon(g, 'NOT SOUP', 0, 2.62, 0, 0.62, YELLOW))
      }
    ],
    [
      60,
      -96,
      9,
      () => {
        hull(9, 1.1, 'violet', VIOLET)
        g.line([0, 0.6, 3.2], [0, 3, 3.6], OUT)
        g.at(0, 3, 3.9, 0, () => lantern(g, 0.4, 0.8, 'yellow'))
        g.line([0.9, 2.6, -3.4], [1.6, -0.6, -4.6], { ...OUT, over: 0 })
      }
    ],
    [
      -20,
      -88,
      12,
      () => {
        hull(12, 1.7, 'cyan', CYAN)
        for (let i = 0; i < 9; i++)
          g.at({ x: r.range(-0.9, 0.9), y: 0.6 + (i > 5 ? 0.8 : 0), z: -3 + (i % 6) * 1.1, yaw: r.range(-0.2, 0.2) }, () => {
            g.box(0, 0, 0, 0.9, 0.8, 0.9, 'wood', { ...F, pen: { ...MID, kind: YELLOW } })
          })
        g.at(0, 0.6, 4.2, 0, () => {
          g.line([0, 0, 0], [0, 2, 0], MID)
          g.at(0, 2.2, 0, 0, () => lantern(g, 0.34, 0.66, 'mint'))
        })
      }
    ]
  ]
  BOATS.forEach(([x, z, L, draw], i) => {
    const id = g.bone(OWN, () =>
      g.at(x, WATER, z, i % 2 ? Math.PI / 2 : -Math.PI / 2, () =>
        g.object({ kind: 'wood', hp: Infinity, moving: true, solid: false, name: 'boat', detail: 0 }, draw)
      )
    )
    w.mover(id, 'boat', { pivot: [x, WATER, z], range: 210, p: { x, way: i % 2 ? 1 : -1, v: 2.4 + i * 0.5, i } })
  })
}
