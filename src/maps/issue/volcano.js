// Panel 4. A volcano with a door in it, a bell, and a mat that says GO AWAY. The road goes once round it and leaves by the top.
import { TAU } from '../../core/math.js'
import { balloon, black, BOTH, caption, card, disc, flat, letters, mv, ONE, outline, rect } from './brush.js'
import { paint } from './frames.js'
import { CONE } from './land.js'
import { mix, CYAN, ORANGE, RED, WHITE, YEL } from './looks.js'
import { at } from './page.js'
import { M } from './road.js'
const LEAF = mix(2, 0, 3)

/** Radius of the mountain at height y (0 at its foot, 1 at the top) and angle a. */
const flank = (a, h) =>
  Math.max(0, 1 - h) ** 1.35 * 17.6 + 6.6 + (1.5 * Math.sin(a * 7 + 1) + 0.9 * Math.sin(a * 13)) * (1 - h * 0.6) * (0.35 + h)
function mountain(w) {
  const g = w.s,
    r = w.r.fork('cone'),
    H = CONE.h,
    P = (a, y, out = 0) => {
      const q = flank(a, y / H) + out
      return [Math.sin(a) * q, y, Math.cos(a) * q]
    }
  g.at(CONE.x, 0, CONE.z, 0, () => {
    g.sheet((u, v) => P(u * TAU, -3 + v * (H + 3)), 42, 11, ORANGE, { both: false, lu: [], lv: [] })
    g.sheet(
      (u, v) => {
        const p = P(u * TAU, H)
        return [p[0] * (1 - v * 0.62), H - v * 6, p[2] * (1 - v * 0.62)]
      },
      24,
      3,
      RED,
      { both: false, lu: [], lv: [] }
    )
    // what runs down it
    for (const [a, len, wd] of [
      [0.55, 0.62, 0.24],
      [2.0, 0.8, 0.3],
      [3.4, 0.5, 0.22],
      [4.5, 0.72, 0.28],
      [5.5, 0.44, 0.2]
    ]) {
      const edge = (v) =>
        wd *
        (0.75 + 0.35 * Math.sin(v * 9 + a * 5)) *
        (v > 0.86 ? Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)) : 1) *
        (1.5 - 0.5 * v)
      g.sheet(
        (u, v) => {
          const y = H + 0.2 - v * H * len
          return P(a + (u - 0.5) * edge(v) + 0.09 * Math.sin(v * 7 + a), y, 0.55)
        },
        5,
        14,
        RED,
        { both: false, lu: [0, 1], lv: [], pen: { w: 3.2, rank: 0 } }
      )
      card(g, () =>
        g.sheet(
          (u, v) =>
            P(
              a + (u - 0.72) * edge(v) * 0.16 + 0.09 * Math.sin((0.1 + v * 0.7) * 7 + a) - edge(0.1 + v * 0.7) * 0.2,
              H - (0.1 + v * 0.7) * H * len,
              0.8
            ),
          1,
          12,
          YEL,
          { both: false, lu: [], lv: [] }
        )
      )
    }
    // cracks
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU,
        y = r.range(2, H * 0.92),
        n = r.int(2, 4),
        L = []
      for (let k = 0; k <= n; k++) L.push(P(a + 0.03 * Math.sin(k * 2.7 + i), y - k * 1.7, 0.12))
      g.path(L, { w: r.range(2, 4), rank: i % 3 ? 1 : 0, over: 0 })
    }
    w.wall({ x: CONE.x, z: CONE.z, r: 18.4, y0: -4, y1: 40 })
  })
}
/** The front door. Local: +Z out of the mountain. */
function frontDoor(w) {
  const g = w.s,
    yaw = Math.atan2(-34, 26),
    R = 22.6,
    x = CONE.x + Math.sin(yaw) * R,
    z = CONE.z + Math.cos(yaw) * R
  g.at(x, w.ground(x, z) - 0.1, z, yaw, () => {
    const arch = (hw, h, zz, c, o = ONE) =>
      g.face(
        [
          [-hw, 0, zz],
          [hw, 0, zz],
          ...Array.from({ length: 11 }, (_, k) => [Math.cos((k / 10) * Math.PI) * hw, h + Math.sin((k / 10) * Math.PI) * hw, zz])
        ],
        c,
        o
      )
    // a porch of stone, sticking out
    g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'PORCH', detail: 0 }, () => {
      for (const q of [-1, 1]) {
        g.box(q * 3.6, -0.5, 0.2, 1.3, 8.4, 3.4, WHITE, { shard: 3, pen: { w: 3, rank: 0 } })
        for (let i = 0; i < 6; i++) g.line([q * 2.95, 0.8 + i * 1.3, 1.92], [q * 4.25, 0.8 + i * 1.3, 1.92], { w: 2, rank: 1, over: 0 })
      }
      g.extrude(
        [
          [-5, 7.8],
          [5, 7.8],
          [0, 11]
        ],
        -2,
        2.4,
        RED,
        { shard: 3, cap: WHITE, pen: { w: 3.2, rank: 0 } }
      )
      g.at(0, 8.2, 2.5, 0, () => letters(g, 'THE GUTTERS', 0, 0.05, 0, 0.82, { w: 2.6, rank: 0, kind: 3 }))
      black(g, () => arch(2.9, 4.6, -3.4, 0))
      for (const q of [-1, 1])
        black(g, () => g.quad([q * 2.94, 0, -3.4], [q * 2.94, 0, 1.6], [q * 2.94, 7.6, 1.6], [q * 2.94, 7.6, -3.4], 0, BOTH))
    })
    g.object(
      { kind: 'wood', hp: 7, drag: 0.05, name: 'FRONT DOOR', score: 250, shard: 1.1, solid: { w: 5.8, d: 0.4, x: 0, z: 1.2, y: 0, h: 6 } },
      () => {
        flat(g, () => arch(2.86, 4.6, 1.3, CYAN, { shard: 1.2, both: true }))
        g.path(
          [
            [-2.86, 0, 1.34],
            [-2.86, 4.6, 1.34],
            ...Array.from({ length: 11 }, (_, k) => [
              -Math.cos((k / 10) * Math.PI) * 2.86,
              4.6 + Math.sin((k / 10) * Math.PI) * 2.86,
              1.34
            ]),
            [2.86, 0, 1.34]
          ],
          { w: 3.4, rank: 0 }
        )
        for (const [a, b, c, d] of [
          [-2.1, 0.7, -0.35, 2.4],
          [0.35, 0.7, 2.1, 2.4],
          [-2.1, 3.7, -0.35, 5.6],
          [0.35, 3.7, 2.1, 5.6]
        ])
          g.path(outline(a, b, c, d, 1.36), { closed: true, w: 2.4, rank: 0 })
        black(g, () => rect(g, -0.9, 2.8, 0.9, 3.2, 1.38, 0))
        letters(g, 'NO HEROES', 0, 3.34, 1.4, 0.24, { w: 1.6, rank: 1, kind: 3 })
        flat(g, () => g.blob(2.2, 2.9, 1.55, 0.26, 0.26, 0.2, YEL, { seg: 9, rough: 0 }))
        letters(g, '13', 0, 5.75, 1.4, 0.7, { w: 3, rank: 0, kind: 3 })
      }
    )
    // the bell is the size of a wheel, for people in a hurry
    const bell = mv(
      g,
      'bell',
      'DOORBELL',
      () =>
        g.at({ x: 3.6, y: 2.9, z: 1.95 }, () => {
          g.face(
            disc(0, 0, 0.85, 18).map(([a, b]) => [a, b, 0.06]),
            YEL,
            ONE
          )
          g.circle([0, 0, 0.1], 0.86, { axis: 'z', seg: 18, w: 3, rank: 0, over: 0 })
          flat(g, () =>
            g.face(
              disc(0, 0, 0.4, 14).map(([a, b]) => [a, b, 0.14]),
              RED,
              ONE
            )
          )
          g.circle([0, 0, 0.18], 0.4, { axis: 'z', seg: 14, w: 2.4, rank: 0, over: 0 })
        }),
      { hp: Infinity }
    )
    const p = w.road.at(M.foot + 27, 0, {}),
      b = g.xf([3.6, 2.9, 2]),
      n = [Math.sin(yaw), 0, Math.cos(yaw)]
    w.mover(bell, 'press', {
      pivot: b,
      p: { n, k: 0.14 },
      range: 120,
      trigger: { x: p.x, z: p.z, r: 12, speed: 5, again: 9, sound: 'chime', pop: 'DING DONG', score: 40 }
    })
    const says = mv(g, 'paper', 'NOBODY HOME', () => balloon(g, ['NOBODY', 'HOME!'], 0.92, { tail: [2.4, -1.2], kind: 'shout' }), {
      hp: Infinity
    })
    w.mover(says, 'shout', {
      pivot: g.xf([0, 0, 0]),
      p: { t0: 0.7, T: 2.6, d: [n[0] * 3 + n[2] * -6, 8.2, n[2] * 3 + n[0] * 6] },
      range: 140,
      trigger: { x: p.x, z: p.z, r: 12, speed: 5, again: 9 }
    })
    // mat, letterbox, a plant that has given up
    g.object({ kind: 'cloth', toss: true, name: 'DOORMAT', solid: { w: 5, d: 2.4, h: 0.2 } }, () =>
      g.at({ x: 0, y: 0.12, z: 4.6, pitch: -Math.PI / 2 }, () => {
        rect(g, -2.5, -1.2, 2.5, 1.2, 0, LEAF, BOTH)
        g.path(outline(-2.5, -1.2, 2.5, 1.2, 0.03), { closed: true, w: 3, rank: 0 })
        letters(g, 'GO AWAY', 0, -0.45, 0.05, 0.9, { w: 3.6, rank: 0, kind: 3 })
      })
    )
    g.object({ kind: 'metal', toss: true, name: 'LETTERBOX' }, () =>
      g.at(-5.4, 0, 4, 0, () => {
        g.line([0, 0, 0], [0, 1.3, 0], { w: 4, rank: 0 })
        g.box(0, 1.3, 0, 1, 0.8, 1.5, RED, { shard: 9, pen: { w: 2.4, rank: 0 }, skip: '' })
        letters(g, 'BILLS', 0, 1.55, 0.78, 0.26, { w: 1.6, rank: 1, kind: 3 })
      })
    )
  })
}
const palm = (g, r) =>
  g.object({ kind: 'wood', hp: 7, drag: 0.05, name: 'PALM', solid: { w: 0.8, d: 0.8, x: 0, z: 0, y: 0, h: 4 }, detail: 0 }, () => {
    const h = r.range(6, 9.5),
      b = r.range(-1.6, 1.6),
      P = [0, 0.25, 0.5, 0.75, 1].map((t) => [b * t * t, h * t, 0.4 * t])
    g.tube(P, [0.42, 0.34, 0.3, 0.27, 0.26], ORANGE, { seg: 7, lines: 0 })
    for (let i = 1; i < 9; i++)
      g.line([b * (i / 9) ** 2 - 0.34, (h * i) / 9, 0.32], [b * (i / 9) ** 2 + 0.32, (h * i) / 9 + 0.12, 0.36], { w: 2, rank: 1, over: 0 })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + r() * 0.4,
        l = r.range(2.6, 3.8)
      g.sheet(
        (u, v) => {
          const wd = 0.62 * Math.sin(Math.min(1, v * 1.15 + 0.08) * Math.PI) * (u - 0.5) * 2
          return [
            b + Math.sin(a) * l * v + Math.cos(a) * wd,
            h + 0.9 * Math.sin(v * 2.4) - v * v * 2.2 - Math.abs(wd) * 0.5,
            0.4 + Math.cos(a) * l * v - Math.sin(a) * wd
          ]
        },
        2,
        5,
        LEAF,
        { both: true, lu: [0.5], lv: [], pen: { w: 2.4, rank: 0 } }
      )
    }
  })
export const rock = (g, r, k, c = ORANGE) =>
  g.object({ kind: 'stone', toss: true, name: 'ROCK', solid: 'round' }, () =>
    g.blob(0, 0.55 * k, 0, 0.85 * k, 0.7 * k, 0.8 * k, c, { seg: 8, rough: 0.35, freq: 2 })
  )
/** Which way the road is about to go. */
export const chevrons = (g, dir, c = RED) =>
  g.object({ kind: 'wood', hp: 4, drag: 0.03, name: 'BOARD' }, () => {
    for (const q of [-1.7, 1.7]) g.line([q, 0, -0.1], [q, 1.4, -0.1], { w: 4, rank: 0 })
    g.box(0, 0.7, 0, 4.4, 1.5, 0.16, WHITE, { shard: 9, pen: { w: 3, rank: 0 }, skip: '' })
    flat(g, () => {
      for (const i of [-1.3, 0, 1.3]) {
        const s = dir
        g.face(
          [
            [i - s * 0.55, 0.85, 0.12],
            [i + s * 0.1, 0.85, 0.12],
            [i + s * 0.55, 1.45, 0.12],
            [i + s * 0.1, 2.05, 0.12],
            [i - s * 0.55, 2.05, 0.12],
            [i - s * 0.1, 1.45, 0.12]
          ],
          c,
          BOTH
        )
      }
    })
  })
export function volcano(w) {
  const g = w.s,
    r = w.r.fork('volcano')
  // ---- behind it all, rays: there is no other way to draw a volcano
  for (const side of ['top', 'right', 'bottom', 'left'])
    paint(w, 'volcano', side, (g, L, free, cut) => {
      const n = 15
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI,
          b = ((i + 0.5) / n) * Math.PI,
          F = (q) => {
            const c = Math.cos(q),
              s = Math.sin(q),
              t = Math.min(Math.abs(c) > 1e-3 ? L / Math.abs(c) : 1e9, s > 1e-3 ? 55 / s : 1e9)
            return [c * t, 2 + s * t * 0.96, 0]
          }
        for (const Q of cut([[0, 2, 0], F(a), F(b)])) g.face(Q, YEL, { shard: 26 })
        // and ink between them, thin where they begin and thick where they end
        black(g, () => {
          for (const [p, d] of [
            [b, 0.034],
            [a, -0.02]
          ])
            for (const Q of cut(d > 0 ? [[0, 2, 0.04], F(p), F(p + d)] : [[0, 2, 0.04], F(p + d), F(p)]))
              g.face(
                Q.map(([x, y]) => [x, y, 0.04]),
                0,
                { shard: 26 }
              )
        })
      }
      for (let x = -L; x < L - 6; ) {
        const W = r.range(16, 30),
          h = r.range(8, 19),
          b = Math.min(L, x + W),
          m = x + (b - x) * r.range(0.35, 0.6)
        if (free(x, b)) {
          g.face(
            [
              [x, -2, 0.1],
              [b, -2, 0.1],
              [b, 0, 0.1],
              [m + (b - m) * 0.45, h * 0.52, 0.1],
              [m, h, 0.1],
              [x + (m - x) * 0.5, h * 0.4, 0.1],
              [x, 0, 0.1]
            ],
            mix(1, 2, 0),
            { shard: 14 }
          )
          black(g, () =>
            g.face(
              [
                [m + 1, -2, 0.15],
                [b, -2, 0.15],
                [b, 0, 0.15],
                [m + (b - m) * 0.45, h * 0.52, 0.15],
                [m, h, 0.15],
                [m + (b - m) * 0.2, h * 0.5, 0.15],
                [m - 1, h * 0.3, 0.15]
              ],
              0,
              { shard: 14 }
            )
          )
          g.path(
            [
              [x, 0, 0.2],
              [x + (m - x) * 0.5, h * 0.4, 0.2],
              [m, h, 0.2],
              [m + (b - m) * 0.45, h * 0.52, 0.2],
              [b, 0, 0.2]
            ],
            { w: 3, rank: 0 }
          )
          x += W * r.range(0.7, 1)
        } else x += 5
      }
    })
  mountain(w)
  frontDoor(w)
  // ---- round the outside: boards that show the bend, palms, rocks
  for (let i = 0; i < 9; i++) w.beside(M.volcano + 6 + i * 11.5, 1, 3.4, () => chevrons(g, -1))
  for (let i = 0; i < 26; i++) {
    const s = M.foot + r() * (M.rim - M.foot + 20),
      gap = r.range(5, 13),
      p = w.road.at(s, 0, {}),
      x = p.x + Math.cos(p.yaw) * (p.w / 2 + gap),
      z = p.z - Math.sin(p.yaw) * (p.w / 2 + gap)
    if (w.claim(x, z, 1.7, 3)) w.stand(x, z, r() * 6, () => (i % 3 ? palm(g, r) : rock(g, r, r.range(1.2, 2.2))))
  }
  for (let i = 0; i < 9; i++)
    w.beside(M.foot + 6 + r() * 26, r.sign(), 1.6 + r() * 3, () => rock(g, r, r.range(0.7, 1.4), i % 2 ? RED : ORANGE), { yaw: r() * 6 })
  // the way out
  w.onRoad(
    M.lip + 2,
    0,
    () => {
      for (const q of [-1, 1])
        g.at(q * 11, -0.3, 0, 0, () =>
          g.object({ kind: 'wood', hp: 5, drag: 0.03, name: 'SIGN', solid: { w: 1, d: 0.6, x: 0, z: 0, y: 0, h: 3 } }, () => {
            g.line([0, 0, 0], [0, 3.6, 0], { w: 5, rank: 0 })
            g.at(0, 3.2, 0.1, 0, () => caption(g, q < 0 ? ['MIND THE', 'GAP'] : ['BETWEEN', 'PANELS'], 0.7, { color: YEL }))
          })
        )
    },
    { yaw: Math.PI }
  )
}
