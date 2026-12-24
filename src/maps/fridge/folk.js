// Potato people. A head, arms out of the head, legs out of the head, and as many fingers as there was time for. This is what people look like if you ask someone who has only just started looking.
import { smooth } from '../../core/math.js'
import { by } from './start.js'
import { M } from './road.js'
import { CAKE, PUDDLE } from './land.js'
import { BLACK, BLUE, BROWN, curl, face, front, GREEN, HOP, loop, ORANGE, PURPLE, RED, wax, wrap, write } from './hand.js'

/** Where each part turns: 0 1 the head, 2 3 left arm, 4 5 right arm, 6 7 left leg, 8 9 right leg, 10 whatever is in the right hand. */
const piv = [
  [0, 0.85, 0],
  [0, 0.85, 0],
  [0.58, 1.5, 0],
  [0.95, 1.3, 0.04],
  [-0.58, 1.5, 0],
  [-0.95, 1.3, 0.04],
  [0.22, 0.92, 0],
  [0.24, 0.5, 0],
  [-0.22, 0.92, 0],
  [-0.24, 0.5, 0],
  [-1.12, 1.62, 0.06]
]
const LEFT = [2, 3],
  RIGHT = [4, 5, 10]
/** They cannot stand still. st 0 hops on the spot, 1 waddles, 2 waves with everything, 5 runs, 6 throws itself out of the way, 7 flies, 8 is beside itself with joy. (S: the bones, see person() in src/people/figures.js) */
export function PUPPET(S, { st, age, ph }, t) {
  const { sin, cos, abs, min } = Math,
    T = t * 5.6549,
    own = (ph * 7.13) % 1,
    a = abs(sin(T * 0.5 + ph * 2))
  let hop = a * (0.1 + 0.16 * own),
    squash = smooth(0.32, 0, a) * 0.11,
    armL = -0.15 + 0.35 * sin(T * 0.5 + ph * 6),
    armR = 0.15 - 0.35 * sin(T * 0.5 + ph * 6 + 1.4),
    legL = 0,
    legR = 0,
    roll = 0.05 * sin(T * 0.5 + ph * 5)
  if (st === 1 || st === 5) {
    const w = T * (st > 4 ? 1.6 : 1)
    legL = sin(w + ph) * 0.75
    legR = -legL
    hop = abs(sin(w + ph)) * 0.13
    roll = 0.16 * sin(w + ph)
    squash = 0
    armL = 0.5 + 0.4 * sin(w)
    armR = -0.5 + 0.4 * sin(w)
  } else if (st === 2) {
    armL = 1.5 + 0.55 * sin(T * 1.6 + ph * 9)
    armR = -1.5 + 0.55 * sin(T * 1.6 + ph * 9 + 0.8)
    hop = a * 0.34
  } else if (st === 8) {
    const j = abs(sin(T * 0.8 + ph * 3))
    hop = j * 0.95
    squash = smooth(0.3, 0, j) * 0.16
    armL = 1.7 + 0.4 * sin(T * 3 + ph)
    armR = -1.7 + 0.4 * sin(T * 3 + ph + 1)
    roll = 0.22 * sin(T * 0.8 + ph * 3)
  } else if (st === 3) {
    hop = -0.45
    legL = legR = -1.4
  } else if (st === 6) {
    roll = -Math.PI * 2 * smooth(0, 0.5, age)
    hop = 1.1 * sin((min(age, 0.55) / 0.55) * Math.PI)
    armL = 1.3
    armR = -1.3
    squash = 0
  } else if (st === 7) {
    const k = age * 15 + ph * 9
    armL = 1 + sin(k) * 1.2
    armR = -1 + cos(k * 1.1) * 1.2
    legL = sin(k * 0.9) * 0.9
    legR = cos(k * 0.8) * 0.9
    hop = 0
    squash = 0
  }
  S.z(3, piv[3], armL * 0.35)
  S.z(5, piv[5], armR * 0.35)
  S.z(10, piv[5], armR * 0.35)
  for (const b of LEFT) S.z(b, piv[2], armL)
  for (const b of RIGHT) S.z(b, piv[4], armR)
  S.x(6, piv[6], legL)
  S.x(7, piv[6], legL)
  S.x(8, piv[8], legR)
  S.x(9, piv[8], legR)
  S.stretch(S.ALL, 1 + squash * 0.7, 1 - squash, 1 + squash * 0.7)
  S.z(S.ALL, [0, st === 6 ? 1.1 : 0, 0], roll)
  S.push(S.ALL, 0, hop, 0)
}

/** look: { color, pen: the crayon of the outline, hair: 'spikes'|'curls'|'long'|'bun'|'one', hairPen, hat: 'crown'|'party'|'pirate', specs, dummy, patch, fingers, hold: 'balloon'|'ice'|'flag'|'stick'|'flower', holdCol, open: shows teeth } */
function draw(g, look) {
  const {
      color = 'yellow',
      pen = BLUE,
      hair = 'spikes',
      hairPen = BROWN,
      hat,
      specs,
      dummy,
      patch,
      fingers = 5,
      hold,
      holdPen = RED,
      open = false,
      R = [0.64, 0.68, 0.42],
      lash = 0
    } = look,
    c = [0, 1.5, 0],
    P = { w: 1.8, rank: 1, over: 0, wob: 1.2 },
    B = (b, crayon, fn) => g.bone(b + crayon * 16, fn),
    V = (l, o) => g.path(wrap(c, R, l, 0.03), { ...P, ...o })
  g.ink(P, () => {
    B(0, pen, () => {
      g.blob(...c, ...R, color, { rough: 0.07, seg: 10, freq: 0.8 })
      V(
        [
          [-0.05, -0.48],
          [0.05, -0.42],
          [0.0, -0.5],
          [0.02, -0.4]
        ],
        { w: 1.4 }
      )
    })
    const f = { seg: 6, gap: 0.2, up: 0.19, mouth: 0.33, grin: 0.24, down: -0.1, lash }
    B(0, BLACK, () => {
      if (patch) {
        V(
          [
            [-R[0] * 0.8, 0.32],
            [-0.05, 0.3],
            [R[0] * 0.82, 0.5]
          ],
          { w: 1.8 }
        )
        g.blob(-0.2, 1.68, front(...R, -0.2, 0.18) - 0.02, 0.17, 0.16, 0.05, 'black', { seg: 7 })
        face(g, c, R, 0.135, { ...f, one: true, smile: false })
      } else face(g, c, R, 0.135, { ...f, smile: false })
      if (specs) for (const q of [-1, 1]) loop(g, q * 0.2, 1.69, front(...R, 0.2, 0.19) + 0.1, 0.2, 0.2, { ...P, n: 9 })
    })
    B(0, RED, () => {
      if (dummy) {
        g.blob(0, 1.33, front(...R, 0, -0.17) + 0.03, 0.13, 0.12, 0.06, 'sky', { seg: 7 })
        loop(g, 0, 1.3, front(...R, 0, -0.2) + 0.1, 0.07, 0.07, { ...P, n: 7 })
      } else face(g, c, R, 0.13, { ...f, eyes: false, open, cheeks: 0xff9ac4 })
    })
    B(0, hairPen, () => {
      if (hair === 'spikes')
        for (let i = 0; i < 7; i++) {
          const a = (i / 6 - 0.5) * 1.7
          g.line(
            [Math.sin(a) * R[0] * 0.92, 1.5 + Math.cos(a) * R[1] * 0.95, 0],
            [Math.sin(a) * R[0] * 1.35, 1.5 + Math.cos(a) * R[1] * (1.32 + (i % 2) * 0.14), 0.04],
            P
          )
        }
      else if (hair === 'curls')
        for (let i = 0; i < 7; i++) {
          const a = (i / 6 - 0.5) * 2.5
          curl(g, Math.sin(a) * R[0] * 1.05, 1.5 + Math.cos(a) * R[1] * 1.08, 0.1, 0.15, 1.7, { ...P, n: 5 })
        }
      else if (hair === 'long')
        for (const q of [-1, 1])
          for (let i = 0; i < 4; i++)
            g.path(
              [
                [q * (0.1 + i * 0.06), 2.17 - i * 0.02, 0.05],
                [q * (R[0] + 0.1 + i * 0.06), 1.8, 0.1 - i * 0.04],
                [q * (R[0] + 0.16 + i * 0.07), 1.2 - i * 0.06, 0.08]
              ],
              P
            )
      else if (hair === 'bun') {
        g.blob(0, 2.3, 0, 0.24, 0.2, 0.2, 'brick', { seg: 7 })
        curl(g, 0, 2.3, 0.2, 0.16, 1.6, { ...P, n: 5 })
      } else if (hair === 'one')
        g.path(
          [
            [0, 2.17, 0],
            [0.06, 2.4, 0],
            [0.2, 2.48, 0],
            [0.24, 2.36, 0]
          ],
          P
        )
    })
    if (hat === 'crown')
      B(0, ORANGE, () => {
        const n = 5
        for (let i = 0; i < n; i++) {
          const x0 = (i / n - 0.5) * 0.9,
            x1 = ((i + 1) / n - 0.5) * 0.9
          g.face(
            [
              [x0, 2.0, 0.16],
              [x1, 2.0, 0.16],
              [(x0 + x1) / 2, 2.46, 0.16]
            ],
            'yellow',
            { both: true, shard: 9 }
          )
        }
        g.path(
          [
            [-0.45, 2, 0.19],
            [-0.45, 2.1, 0.19],
            [-0.36, 2.46, 0.19],
            [-0.27, 2.12, 0.19],
            [-0.18, 2.46, 0.19],
            [-0.09, 2.12, 0.19],
            [0, 2.48, 0.19],
            [0.09, 2.12, 0.19],
            [0.18, 2.46, 0.19],
            [0.27, 2.12, 0.19],
            [0.36, 2.46, 0.19],
            [0.45, 2.1, 0.19],
            [0.45, 2, 0.19],
            [-0.45, 2, 0.19]
          ],
          P
        )
      })
    else if (hat === 'party')
      B(0, PURPLE, () => {
        g.lathe(
          [
            [0.34, 2.02],
            [0, 2.8]
          ],
          'pink',
          { seg: 7, rings: [0] }
        )
        g.blob(0, 2.84, 0, 0.1, 0.1, 0.1, 'yellow', { seg: 6 })
        g.path(
          [
            [-0.24, 2.3, 0.22],
            [0, 2.22, 0.32],
            [0.24, 2.3, 0.22]
          ],
          P
        )
      })
    else if (hat === 'pirate')
      B(0, BLACK, () => {
        const H = [
          [-0.75, 2],
          [0, 1.94],
          [0.75, 2],
          [0.5, 2.34],
          [0, 2.52],
          [-0.5, 2.34]
        ]
        g.face(
          H.map(([x, y]) => [x, y, 0.2]),
          'dark',
          { both: true, shard: 9 }
        )
        g.path(
          [...H, H[0]].map(([x, y]) => [x, y, 0.24]),
          P
        )
      })
    for (const q of [1, -1]) {
      const u = q > 0 ? 2 : 4,
        l = q > 0 ? 6 : 8,
        W = { ...P, w: 2.1 }
      B(u, pen, () =>
        g.tube(
          [
            [q * 0.54, 1.52, 0],
            [q * 0.95, 1.3, 0.04]
          ],
          0.085,
          color,
          { seg: 5, lines: 2, pen: W }
        )
      )
      B(u + 1, pen, () => {
        g.tube(
          [
            [q * 0.95, 1.3, 0.04],
            [q * 1.12, 1.62, 0.06]
          ],
          0.08,
          color,
          { seg: 5, lines: 2, pen: W }
        )
        for (let i = 0; i < fingers; i++) {
          const a = (i / (fingers - 1) - 0.5) * 2.7 + q * 0.3
          g.line([q * 1.12, 1.62, 0.06], [q * 1.12 + Math.sin(a) * 0.3, 1.62 + Math.cos(a) * 0.3, 0.08], { ...P, w: 2 })
        }
      })
      B(l, pen, () =>
        g.tube(
          [
            [q * 0.2, 0.98, 0],
            [q * 0.24, 0.5, 0]
          ],
          0.06,
          color,
          { seg: 5, lines: 1, pen: W }
        )
      )
      B(l + 1, pen, () =>
        g.tube(
          [
            [q * 0.24, 0.5, 0],
            [q * 0.24, 0.08, 0]
          ],
          0.055,
          color,
          { seg: 5, lines: 1, pen: W }
        )
      )
      B(l + 1, look.shoePen || RED, () => g.blob(q * 0.3, 0.09, 0.1, 0.17, 0.1, 0.25, look.shoes || 'red', { seg: 5 }))
    }
    if (hold)
      B(10, holdPen, () => {
        const x = -1.12,
          y = 1.62,
          z = 0.1
        if (hold === 'balloon') {
          g.path(
            [
              [x, y, z],
              [x - 0.1, y + 0.7, z],
              [x, y + 1.3, z]
            ],
            P
          )
          g.blob(x, y + 1.75, z, 0.38, 0.46, 0.34, look.holdCol || 'red', { seg: 9, rough: 0.03 })
        } else if (hold === 'ice') {
          g.lathe(
            [
              [0, y - 0.1],
              [0.14, y + 0.34]
            ],
            'tan',
            { x, z, seg: 6, rings: [1] }
          )
          g.blob(x, y + 0.5, z, 0.2, 0.2, 0.19, look.holdCol || 'pink', { seg: 7 })
        } else if (hold === 'flag') {
          g.line([x, y - 0.4, z], [x, y + 1.3, z], P)
          g.quad([x, y + 0.75, z], [x + 0.8, y + 0.8, z], [x + 0.8, y + 1.3, z], [x, y + 1.3, z], look.holdCol || 'red', {
            both: true,
            shard: 9
          })
          g.path(
            [
              [x, y + 0.75, z + 0.02],
              [x + 0.8, y + 0.8, z + 0.02],
              [x + 0.8, y + 1.3, z + 0.02],
              [x, y + 1.3, z + 0.02]
            ],
            P
          )
        } else if (hold === 'stick')
          g.path(
            [
              [x - 0.1, y + 0.1, z],
              [x, y + 0.3, z],
              [x + 0.1, y + 0.1, z],
              [x + 0.1, 0.02, z + 0.1]
            ],
            { ...P, w: 2 }
          )
        else if (hold === 'flower') {
          g.line([x, y - 0.2, z], [x, y + 0.7, z], P)
          for (let i = 0; i < 5; i++) {
            const a = i * 1.257
            g.blob(x + Math.sin(a) * 0.16, y + 0.85 + Math.cos(a) * 0.16, z, 0.11, 0.11, 0.05, look.holdCol || 'pink', { seg: 6 })
          }
          g.blob(x, y + 0.85, z + 0.04, 0.09, 0.09, 0.06, 'yellow', { seg: 6 })
        }
      })
  })
}
const F = (o) => ({ ...o, draw })
export const FIGURES = {
  big: F({ color: 'sky', pen: BLUE, hair: 'spikes', fingers: 6 }),
  long: F({ color: 'pink', pen: PURPLE, hair: 'long', hairPen: ORANGE, lash: 3, hold: 'flower', holdPen: GREEN }),
  me: F({ color: 'yellow', pen: RED, hair: 'one', fingers: 7, shoes: 'blue', shoePen: BLUE }),
  baby: F({ color: 'skin', pen: BROWN, hair: 'one', dummy: true, fingers: 4 }),
  gran: F({ color: 'lilac', pen: PURPLE, hair: 'curls', hairPen: BLACK, specs: true, hold: 'stick', holdPen: BROWN }),
  king: F({ color: 'orange', pen: BROWN, hair: 'none', hat: 'crown', hold: 'flag', shoes: 'purple', shoePen: PURPLE }),
  party: F({ color: 'mint', pen: GREEN, hair: 'none', hat: 'party', hold: 'balloon' }),
  ice: F({ color: 'orange', pen: ORANGE, hair: 'bun', hold: 'ice', holdPen: BROWN, lash: 3 }),
  pirate: F({ color: 'skin', pen: BLACK, hair: 'none', hat: 'pirate', patch: true, open: true }),
  fan: F({ color: 'leaf', pen: GREEN, hair: 'spikes', hairPen: RED, hold: 'flag', holdCol: 'yellow', holdPen: ORANGE })
}
/** A word with an arrow under it, hanging over somebody's head. */
function tag(w, x, z, y, t, crayon, yaw, size = 1.7) {
  const g = w.s
  w.stand(x, z, yaw, () =>
    g.object({ kind: 'paper', solid: false, hp: 1e9 }, () =>
      wax(
        g,
        crayon,
        () => {
          write(g, t, 0, y + 1.6, 0, size, { crayons: crayon, w: 3.4, rank: 0 })
          g.line([0, y + 1.2, 0], [0.1, y + 0.2, 0], { w: 3 })
          g.path(
            [
              [-0.5, y + 0.7, 0],
              [0.1, y + 0.15, 0],
              [0.6, y + 0.75, 0]
            ],
            { w: 3 }
          )
        },
        { jig: HOP }
      )
    )
  )
}

export function people(w) {
  const r = w.r,
    some = ['big', 'long', 'me', 'gran', 'party', 'king', 'ice', 'fan', 'baby'],
    who = (s, side, gap, kind, scale, pose = 'wave', turn = 0.55) =>
      by(w, s, side, gap, turn, (_, i) => {
        const p = w.road.at(s, 0, {})
        w.person({ kind, x: i.x, z: i.z, yaw: p.yaw + Math.PI + side * turn, pose, scale })
      })
  // home: everyone has come out to wave, with the labels on
  who(80, 1, 6.4, 'big', 2.05)
  who(83.2, 1, 6.2, 'me', 1.15)
  who(86, 1, 6.6, 'long', 1.9)
  who(88.8, 1, 6, 'baby', 0.8)
  who(76.4, 1, 8, 'gran', 1.6)
  for (const [s, gap, t, c, y] of [
    [80, 6.4, 'YOU', BLACK, 5.6],
    [83.2, 6.2, 'ME', RED, 3.3]
  ]) {
    const p = w.road.at(s, w.road.at(s, 0, {}).w / 2 + gap, {})
    tag(w, p.x, p.z, y, t, c, p.yaw + Math.PI + 0.4, t === 'ME' ? 1.5 : 1.8)
  }
  const row = (s0, s1, step, side, gap, kinds, scale = [1.1, 1.7], pose = 'stand') =>
    w.every(
      s0,
      s1,
      () => r.range(step * 0.7, step * 1.3),
      (s) => who(s, side, gap + r.range(0, 1.6), r.pick(kinds), r.range(...scale), r.chance(0.45) ? 'wave' : pose, r.range(0.5, 1.2))
    )
  row(56, 80, 3.4, -1, 5, some)
  row(34, 68, 5, 1, 5, some)
  row(M.cleft - 2, M.rise + 4, 2.3, -1, 5, some)
  row(M.cleft + 2, M.cleft + 34, 5, -1, 9, some, [1.3, 2])
  row(M.jump1 + 22, M.dip - 6, 6, 1, 4.6, some)
  row(M.tip + 2, M.end - 6, 3, 1, 4, [...some, 'pirate', 'pirate'])
  row(M.volcano + 30, M.bow0 - 30, 14, 1, 3.4, ['fan', 'king', 'me', 'big'])
  row(M.bow1 + 40, M.tip - 8, 7, -1, 5, some)
  w.crowd({
    x: PUDDLE.x + 2,
    z: PUDDLE.z + 19,
    r: 6,
    n: 6,
    kinds: ['pirate', 'me', 'ice'],
    look: [PUDDLE.x, PUDDLE.z],
    pose: 'cheer',
    scale: [1, 1.5]
  })
  w.crowd({
    x: CAKE.x - 40,
    z: CAKE.z + 8,
    r: 8,
    n: 7,
    kinds: ['party', 'king', 'ice', 'baby'],
    look: [CAKE.x, CAKE.z],
    pose: 'cheer',
    scale: [1.2, 1.8]
  })
  for (const [s, side] of [
    [250, 1],
    [262, -1],
    [276, 1],
    [290, -1],
    [306, 1],
    [322, -1],
    [336, 1]
  ])
    who(s, side, 2.2, r.pick(['party', 'ice', 'king', 'me']), r.range(1.2, 1.7), 'stand', 0.7)
}
