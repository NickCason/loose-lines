// Everything on the pass that lives: drawn in pieces at rest, then handed to a function of the clock in moves.js.
import { clamp, lerp, TAU } from '../../core/math.js'
import { mark, rock } from './brush.js'
import { brushTip, carpPiece, CRANE_DRAW, greatBrush, toadBody, toadLegs, toadLid, toadThroat } from './beasts.js'
import { noren, roof, stones } from './built.js'
import { kana, KANJI } from './kanji.js'
import { DROP, landsAt, carpPose, CRANE, cranePose, euler, toadPose } from './moves.js'
import { CAVE } from './land.js'

const T0 = 100,
  Q0 = [0, 0, 0, 1],
  { sin, cos } = Math
/** One moving piece: fn draws it in its own frame, at X turned by q; then MOVES[key] has it. What is off stage at rest (away) is drawn far below. */
export function part(w, key, { X, q = Q0, away }, p, fn, { kind = 'paper', name = '', hp = Infinity, score, ...m } = {}) {
  let id
  if (away) X = [X[0], X[1] - 900, X[2]]
  world(w, () =>
    w.s.at({ x: X[0], y: X[1], z: X[2], ...euler(q) }, (g) => {
      id = g.object({ kind, moving: true, solid: false, hp, name, score, detail: 0 }, () => fn(g))
    })
  )
  w.mover(id, key, { pivot: X, p: { ...p, P: X, q }, ...m })
  return id
}
/** Out of whatever frame we are in: draw in the world. */
function world(w, fn) {
  const T = w.s.T
  w.s.T = { m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], w: null, up: null }
  fn(w.s)
  w.s.T = T
}
/** The same for things built in a frame of the world helpers: yaw of the frame, and an axis of that frame to turn about. */
const local = (yaw, x, y, z) => [cos(yaw) * x + sin(yaw) * z, y, -sin(yaw) * x + cos(yaw) * z],
  off = (X, yaw, x, y, z) => {
    const d = local(yaw, x, y, z)
    return [X[0] + d[0], X[1] + d[1], X[2] + d[2]]
  },
  turned = (yaw) => [0, sin(yaw / 2), 0, cos(yaw / 2)]
export { off }

// ---- the red sun, brushed on by hand, resting on the last hairpin; and the brush that did it
export function sun(w) {
  const X = [-297, 173, 815],
    R = 96,
    r = w.r
  w.s.far((f) =>
    f.at(X[0], X[1], X[2], Math.atan2(-X[0], 18 - X[2]), (g) => {
      g.face(
        [...Array(28).keys()].map((i) => [cos((i / 28) * TAU) * R * 0.985, sin((i / 28) * TAU) * R * 0.985, 0]),
        'sun',
        { tone: -0.7, shard: 999 }
      )
      const o = { color: 1, w: 6.3, rank: 0, wob: 0.8 }
      for (let i = 0; i < 66; i++) {
        const y = lerp(-R, R, (i + 0.5) / 66) + r.range(-0.7, 0.7),
          h = Math.sqrt(Math.max(4, R * R - y * y))
        g.path(
          [
            [-h * r.range(0.985, 1.03), y - 0.7, 1.5],
            [0, y + r.range(-1.2, 1.2), 1.5],
            [h * r.range(0.96, 1.05), y + 1.2, 1.5]
          ],
          { ...o, over: 0 }
        )
      }
      for (let i = 0; i < 9; i++) {
        const y = -R * r.range(0.1, 0.75),
          h = Math.sqrt(R * R - y * y)
        g.path(
          [
            [h * 0.7, y, 2],
            [h * r.range(1.06, 1.2), y + 2.4, 2]
          ],
          { ...o, w: r.range(1.5, 4), over: 0 }
        )
      }
    })
  )
}
export const BRUSH = { a: [71.3, 55.3, 410.7], b: [-106.5, 81.8, 344], R: 8.5 }
/** The great brush across its two summits. Its tip hangs over the last hairpin: every twelve seconds a drop falls, and is a blot on the road. */
export function brushAndDrop(w) {
  const { a, b, R } = BRUSH,
    r = w.r
  w.s.far((g) => greatBrush(g, a, b, R))
  const tip = brushTip(a, b, R),
    q = w.road.nearest(tip[0], tip[2]),
    X = [tip[0], tip[1] - 1.5, tip[2]],
    H = X[1] - q.y - 1,
    far = { range: 250, kind: 'water' }
  part(
    w,
    'drop',
    { X },
    { H },
    (g) => {
      g.lathe(
        [
          [0, -1.25],
          [0.62, -1.12],
          [1, -0.72],
          [1.12, -0.2],
          [0.95, 0.38],
          [0.55, 0.95],
          [0.2, 1.5],
          [0.04, 2.1]
        ],
        'ink',
        { seg: 9, lines: false, tone: 1 }
      )
      for (const s of [1, -1])
        g.path(
          [
            [-0.5, 0.35, 0.72 * s],
            [-0.72, -0.2, 0.74 * s],
            [-0.6, -0.65, 0.66 * s]
          ],
          { color: 5, w: 6, rank: 0, over: 0 }
        )
    },
    far
  )
  const land = (x, z, up = 0.06) => [x, w.road.nearest(x, z, -1, {}).y + up, z],
    C = [tip[0], q.y, tip[2]],
    blob = (g, x, z, rad, n, spike) => {
      const P = [land(x, z)],
        I = []
      for (let i = 0; i < n; i++) {
        const an = (i / n) * TAU,
          k = rad * (i % 2 ? r.range(0.62, 0.9) : r.range(1, 1 + spike))
        P.push(land(x + sin(an) * k, z + cos(an) * k))
        I.push(0, 1 + i, 1 + ((i + 1) % n))
      }
      g.piece(P, I, [0, 1, 0], 'ink', 1)
    }
  // blots: the middle, its fingers, the far spots. They are drawn in the world, lying in the slope of the road
  const lay = (late, fn) => {
    let id
    id = w.s.object({ kind: 'water', moving: true, solid: false, hp: Infinity, detail: 0 }, () => fn(w.s))
    w.mover(id, 'blot', {
      pivot: C,
      p: { H, late },
      range: 250,
      beat: late ? null : { every: DROP.every, at: landsAt(H) - DROP.off, sound: 'blot', r: 75 }
    })
  }
  lay(0, (g) => blob(g, C[0], C[2], 1.7, 18, 0.35))
  lay(0.05, (g) => {
    blob(g, C[0], C[2], 2.5, 26, 0.75)
    for (let i = 0; i < 7; i++) {
      const an = (i / 7) * TAU + r(),
        d = r.range(3.2, 4.2)
      blob(g, C[0] + sin(an) * d, C[2] + cos(an) * d, r.range(0.25, 0.5), 9, 0.3)
    }
  })
  lay(0.12, (g) => {
    for (let i = 0; i < 16; i++) {
      const an = (i / 16) * TAU + r() * 0.4,
        d = r.range(4.4, 7.4)
      blob(g, C[0] + sin(an) * d, C[2] + cos(an) * d, r.range(0.12, 0.36), 7, 0.3)
    }
  })
  for (let k = 0; k < 4; k++)
    part(
      w,
      'blot',
      { X: [C[0], C[1] + 0.4, C[2]] },
      { H, k: 'fly', a: (k / 4) * TAU + 0.5, v: r.range(4.5, 7), up: r.range(6.5, 8.5) },
      (g) => {
        for (let i = 0; i < 5; i++)
          g.blob(
            r.range(-1.1, 1.1),
            r.range(-0.3, 0.9),
            r.range(-1.1, 1.1),
            r.range(0.1, 0.24),
            r.range(0.14, 0.34),
            r.range(0.1, 0.24),
            'ink',
            { seg: 5, rough: 0, tone: 1 }
          )
      },
      far
    )
}

// ---- creatures
export function toad(w, S = 8.4) {
  const at = (s, gap) => {
      const p = w.road.at(s, 0, {}),
        d = p.w / 2 + gap
      return { p, x: p.x + cos(p.yaw) * d, z: p.z - sin(p.yaw) * d }
    },
    a = at(325, 10.5),
    b = at(361, 12.6),
    A = [a.x, w.ground(a.x, a.z) - 0.4, a.z, Math.atan2(-23 - a.x, 288 - a.z)],
    B = [b.x, b.p.y + 5.3, b.z, Math.atan2(-19 - b.x, 318 - b.z)],
    t = w.road.at(270, 0, {}),
    P = { A, B, S }
  for (const [k, fn] of [
    ['body', toadBody],
    ['throat', toadThroat],
    ['lid', toadLid],
    ['legs', toadLegs]
  ]) {
    const q = toadPose(k, T0 + 60, -1, P)
    part(w, 'toad', q, { ...P, k }, (g) => fn(g, S), {
      kind: 'foliage',
      name: 'sleeping toad',
      always: true, // (it has something to do at the other end of the sheet)
      trigger: { x: t.x, z: t.z, r: 11, speed: 6, again: 30, ...(k === 'body' ? { sound: 'croak', pop: 'THE TOAD LOOKS', score: 60 } : {}) }
    })
  }
}
export function crane(w, x, z) {
  const foot = [x, w.ground(x, z) - 0.3, z],
    t = w.road.at(1097, 0, {}),
    trig = { x: t.x, z: t.z, r: 12, speed: 6, again: 34 }
  for (const k of CRANE)
    part(
      w,
      'crane',
      cranePose(k, T0, -1, foot),
      { k, foot },
      (g) =>
        k === 'iL'
          ? CRANE_DRAW.inner(g, 1)
          : k === 'iR'
            ? CRANE_DRAW.inner(g, -1)
            : k === 'oL'
              ? CRANE_DRAW.outer(g, 1)
              : k === 'oR'
                ? CRANE_DRAW.outer(g, -1)
                : CRANE_DRAW[k](g),
      { name: 'crane', range: 420, trigger: { ...trig, ...(k === 'body' ? { sound: 'flutter', pop: 'THE CRANE WAKES', score: 100 } : {}) } }
    )
  // one feather comes down on the start straight just as you get there
  const p = w.road.at(118, 1.2, {})
  part(
    w,
    'feather',
    { X: [p.x, p.y + 0.3, p.z], q: turned(0.5) },
    { wait: 5.6, fall: 5, H: 31 },
    (g) => {
      const S = (u) => [0.5 * sin(u * 2.4), 0.25 * sin(u * 3.1), (u - 0.5) * 10.4]
      mark(g, [0.1, 0.35, 0.6, 0.86].map(S), (u) => 0.7 + 2.1 * sin(Math.min(1, u * 1.15 + 0.15) * 3.0), {
        n: [0, 1, 0],
        color: 'paper',
        tone: -0.5,
        dry: 0.15,
        m: 8,
        strips: 2
      })
      mark(
        g,
        [0.72, 0.86, 1].map((u) => [S(u)[0], S(u)[1] + 0.04, S(u)[2]]),
        (u) => 1.9 * (1 - 0.75 * u),
        { n: [0, 1, 0], dry: 0.7, m: 4, strips: 3 }
      )
      for (const y of [0.06, -0.06]) {
        g.path(
          [0, 0.25, 0.5, 0.75, 1].map((u) => [S(u)[0], S(u)[1] + y, S(u)[2]]),
          { w: 3, rank: 0, over: 0 }
        )
        for (const e of [-1, 1])
          g.path(
            [0.08, 0.25, 0.45, 0.65, 0.86, 1].map((u) => [
              S(u)[0] + e * (0.35 + 1.1 * sin(Math.min(1, u * 1.1 + 0.1) * 3)),
              S(u)[1] + y,
              S(u)[2]
            ]),
            { w: 2, rank: 0, over: 0 }
          )
      }
      for (let i = 0; i < 9; i++)
        for (const s of [1, -1]) {
          const u = 0.16 + i * 0.075,
            a = S(u)
          g.line([a[0], a[1] + 0.05, a[2]], [a[0] + s * (1.0 + 0.14 * (i % 3)), a[1] + 0.05, a[2] + 1.05], { w: 1.3, rank: 1, over: 0.05 })
        }
    },
    { name: "crane's feather", hp: 3, score: 250, range: 330, trigger: trig, hit: { r: 2, h: 2.4, hp: 3, kind: 'paper' } }
  )
}
/** A carp of cloth, L long, over the road at s: swims toward whoever drives in. */
export function carp(w, s, d, y, L, R, o) {
  const p = w.road.at(s, d, {}),
    P = { M: [p.x, p.y + y, p.z], a: p.yaw, L, f: s * 0.7 }
  for (let i = 0; i < 4; i++)
    part(w, 'carp', carpPose(i, T0, P), { ...P, i }, (g) => carpPiece(g, i, L, R, o), { kind: 'cloth', name: 'carp streamer', range: 150 })
}
/** A tree that lets go of its blossom when somebody comes past at speed. */
export function shower(w, s, side, gap, h) {
  const p = w.road.at(s, 0, {}),
    d = side * (p.w / 2 + gap - 1.5),
    X = [p.x + cos(p.yaw) * d, 0, p.z - sin(p.yaw) * d]
  X[1] = w.ground(X[0], X[2]) + h * 0.62
  for (let k = 0; k < 2; k++)
    part(
      w,
      'shower',
      { X: [X[0], X[1] + k * 0.8, X[2]] },
      {
        d: 0.05 + k * 0.45,
        v: k * 0.5,
        dx: sin(p.yaw) + -side * cos(p.yaw) * 0.5,
        dz: cos(p.yaw) - -side * sin(p.yaw) * 0.5,
        f: k * 2 + s,
        spin: k ? -1 : 1
      },
      (g) => {
        const r = g.r
        for (let i = 0; i < 52; i++) {
          const a = r() * TAU,
            d = Math.sqrt(r()) * 4.8,
            y = (r() - 0.5) * 3.6,
            e = r() * TAU,
            l = r.range(0.1, 0.24)
          g.line([sin(a) * d, y, cos(a) * d], [sin(a) * d + sin(e) * l, y + r.range(-0.1, 0.1), cos(a) * d + cos(e) * l], {
            color: 7,
            w: r.range(3.4, 6),
            rank: 0,
            over: 0,
            wob: 0.2
          })
        }
      },
      { kind: 'foliage', range: 90, trigger: { x: p.x, z: p.z, r: 10, speed: 13, again: 9 } }
    )
}

// ---- things people made
/** A circle in one breath, big enough to drive through: it is painted in front of whoever comes. */
export function enso(w, s, from) {
  const p = w.road.at(s, 0, {}),
    t = w.road.at(from, 0, {}),
    R = 12.6,
    n = 13,
    m = 52,
    sweep = 5.95,
    X = [p.x, p.y + 7.4, p.z],
    P = [...Array(27).keys()].map((i) => {
      const a = -2.5 - (i / 26) * sweep,
        k = R * (1 + 0.02 * sin(i))
      return [sin(a) * k, cos(a) * k, i * 0.02]
    }),
    keep = w.s.r
  for (let i = 0; i < n; i++)
    part(
      w,
      'stroke',
      { X, q: turned(p.yaw) },
      { i, n, a: sweep / n, wait: 2.2, T: 1.25, ax: local(p.yaw, 0, 0, 1) },
      (g) => {
        g.r = w.r.fork('enso')
        mark(g, P, (u) => 2.9 - 1.5 * u + 0.5 * sin(u * 9), { m, strips: 6, dry: 0.8, only: [(i * m) / n, ((i + 1) * m) / n] })
        g.r = keep
      },
      { name: 'circle', range: 165, trigger: { x: t.x, z: t.z, r: 13, speed: 4, again: 22 } }
    )
}
/** Paper lanterns on a string over the road: the wind of the car sets them swinging. */
export function lanterns(w, s, y, n) {
  const p = w.road.at(s, 0, {}),
    X = [p.x, p.y + y + 0.5, p.z]
  part(
    w,
    'sway',
    { X, q: turned(p.yaw) },
    { n: [-cos(p.yaw), 0, sin(p.yaw)], f: s },
    (g) => {
      const W = p.w / 2 + 3.4,
        Y = (u) => 0.9 * u * u - 0.5
      g.path(
        [-1, -0.5, 0, 0.5, 1].map((u) => [u * W, Y(u), 0]),
        { w: 2.8, rank: 0, over: 0 }
      )
      for (let k = 0; k < n; k++) {
        const u = ((k + 0.5) / n) * 2 - 1,
          red = k % 2,
          c = Y(u) - 0.66
        g.material('lamp', () =>
          g.lathe(
            [
              [0.16, c - 0.42],
              [0.37, c - 0.2],
              [0.39, c + 0.12],
              [0.16, c + 0.4]
            ],
            red ? 'red' : 'paper',
            { x: u * W, seg: 7, lines: false, tone: -0.2 }
          )
        )
        for (let j = 0; j < 3; j++)
          for (const z of red ? [0.3, -0.3] : [0.3])
            g.line([u * W - 0.36, c - 0.18 + j * 0.16, z], [u * W + 0.36, c - 0.18 + j * 0.16, z], {
              w: red ? 5 : 1.8,
              color: red ? 1 : 0,
              rank: 1,
              over: 0
            })
        for (const e of [-0.44, 0.42]) g.line([u * W - 0.17, c + e, 0], [u * W + 0.17, c + e, 0], { w: 4.5, rank: 1, over: 0.02 })
      }
    },
    { range: 170, name: 'paper lanterns', trigger: { x: p.x, z: p.z, r: 9, speed: 7, again: 8 } }
  )
}
/** Bell tower: four posts, a big roof, a bell taller than a man and the log that strikes it. +Z looks at the road. */
export function bellTower(w, s, side, gap) {
  w.beside(
    s,
    side,
    gap,
    (g, i) => {
      const X = [i.x, i.y, i.z],
        th = i.yaw,
        Z = -4.2
      g.object({ kind: 'stone', hp: Infinity, name: 'bell tower', solid: { w: 8.4, d: 8.4, h: 1, z: Z } }, () => {
        g.at(0, 0, 0, 0, () => stones(g, 8.4, 1.1, { size: 1.1, batter: 0, top: false }))
        g.box(0, -1, Z - 0.02, 8.4, 2.1, 8.3, 'stone', { shard: 5, tone: -0.05, pen: { w: 3.4, rank: 0 } })
      })
      g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'bell tower' }, () => {
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ])
          g.tube(
            [
              [a * 3.5, 0.9, Z + b * 3.5],
              [a * 3.05, 7.8, Z + b * 3.05]
            ],
            [0.24, 0.2],
            'bark',
            { seg: 6, lines: 1, tone: 0.95, pen: { w: 4 } }
          )
        for (const b of [-1, 1]) {
          g.tube(
            [
              [-4, 6.9, Z + b * 3.1],
              [4, 6.9, Z + b * 3.1]
            ],
            0.2,
            'bark',
            { seg: 4, lines: 0, tone: 0.95 }
          )
          g.tube(
            [
              [b * 3.1, 7.4, Z - 4],
              [b * 3.1, 7.4, Z + 4]
            ],
            0.2,
            'bark',
            { seg: 4, lines: 0, tone: 0.95 }
          )
        }
        g.tube(
          [
            [-3.2, 7.9, Z],
            [3.2, 7.9, Z]
          ],
          0.34,
          'bark',
          { seg: 5, lines: 0, tone: 0.95 }
        )
        g.at(0, 0, Z, 0, () => roof(g, 3.6, 3.6, 7.9, 4.6, { over: 2.6, up: 1.7, k: 0.34, tone: 0.75, edge: 6, tiles: 5 }))
      })
      const at = (x, y, z) => off(X, th, x, y, z),
        q = turned(th),
        c = w.road.at(s, 0, {}),
        trig = { x: c.x, z: c.z, r: 18, speed: 8, again: 15 },
        k = 1.62
      part(
        w,
        'bell',
        { X: at(0.5, 7.7, Z), q },
        { n: local(th, 0, 0, 1) },
        (h) => {
          h.lathe(
            [
              [1.34, -3.5],
              [1.3, -3.2],
              [1.12, -2.6],
              [1.02, -1.6],
              [0.92, -0.95],
              [0.62, -0.6],
              [0, -0.48]
            ].map(([a, y]) => [a * k, y * k]),
            'bronze',
            { seg: 14, lines: false, tone: -0.02 }
          )
          h.lathe(
            [
              [1.14 * k, -3.44 * k],
              [1.3 * k, -3.5 * k]
            ],
            'ink',
            { seg: 14, lines: false, tone: 1 }
          )
          for (const [y, rad, ww] of [
            [-3.3, 1.36, 6],
            [-2.55, 1.13, 5],
            [-2.4, 1.12, 3],
            [-1.5, 1.03, 3.4],
            [-1, 0.95, 5]
          ])
            h.circle([0, y * k, 0], rad * k, { w: ww, rank: 0, seg: 18, over: 0 })
          for (let j = 0; j < 8; j++) {
            const a = (j / 8) * TAU + 0.2
            h.line([sin(a) * 1.06 * k, -1.55 * k, cos(a) * 1.06 * k], [sin(a) * 0.98 * k, -1.05 * k, cos(a) * 0.98 * k], {
              w: 3.4,
              rank: 0,
              over: 0
            })
            h.line([sin(a) * 1.2 * k, -2.65 * k, cos(a) * 1.2 * k], [sin(a) * 1.32 * k, -3.15 * k, cos(a) * 1.32 * k], {
              w: 3,
              rank: 0,
              over: 0
            })
          }
          h.circle([0, -0.25 * k, 0], 0.3 * k, { axis: 'z', w: 6, rank: 0, seg: 9, over: 0 })
          for (const a of [0, Math.PI])
            h.at(0, 0, 0, a, () => {
              h.circle([0, -2.05 * k, 1.12 * k], 0.24 * k, { axis: 'z', color: 1, w: 6, rank: 0, seg: 10 })
              h.circle([0, -2.05 * k, 1.12 * k], 0.11 * k, { axis: 'z', color: 1, w: 6, rank: 0, seg: 7 })
            })
        },
        { kind: 'bell', name: 'temple bell', range: 230, trigger: { ...trig, sound: 'bell', pop: 'TEMPLE BELL', score: 80 } }
      )
      const d = local(th, 1, 0, 0)
      part(
        w,
        'log',
        { X: at(-4.9, 4.1, Z), q },
        { A: 0.92, dx: d[0], dz: d[2] },
        (h) => {
          h.tube(
            [
              [-2.6, 0, 0],
              [2.6, 0, 0]
            ],
            0.42,
            'wood',
            { seg: 9, lines: 3, tone: -0.12, pen: { w: 4, rank: 0 } }
          )
          for (const e of [-2.62, 2.62]) h.circle([e, 0, 0], 0.4, { axis: 'x', w: 4, rank: 0, seg: 10, over: 0 })
          for (const x of [-1.7, 1.7]) {
            h.circle([x, 0, 0], 0.46, { axis: 'x', w: 6, rank: 0, seg: 10, over: 0 })
            for (const z of [-0.3, 0.3]) h.line([x, 0.4, z], [x * 0.9, 3.1, z * 2.4], { w: 4, rank: 0, over: 0 })
          }
          h.path(
            [
              [-2.5, -0.3, 0],
              [-2.9, -1.7, 0.1],
              [-2.7, -2.9, 0]
            ],
            { color: 1, w: 6, rank: 0, over: 0 }
          )
        },
        { kind: 'wood', range: 230, trigger: trig }
      )
    },
    { yaw: 0 }
  )
}
/** A monk whose whole upper half bows. Stands at x z looking along yaw; d = how long he waits. */
export function monk(w, x, y, z, yaw, d, trig, col = 'indigo') {
  const S = 1.5
  w.s.at({ x, y, z, yaw, scale: S }, (g) =>
    g.object({ kind: 'paper', hp: 2, name: 'monk', solid: { w: 0.7, d: 0.7, h: 1.7 } }, () => {
      g.lathe(
        [
          [0.36, 0],
          [0.31, 0.4],
          [0.22, 0.92]
        ],
        col,
        { seg: 8, rings: [0], tone: 0.25, pen: { w: 2 } }
      )
      for (const s of [-1, 1]) g.line([s * 0.33, 0.03, 0.12], [s * 0.2, 0.9, 0.1], { w: 2.4, rank: 1 })
    })
  )
  part(
    w,
    'bow',
    { X: [x, y + 0.9 * S, z], q: turned(yaw) },
    { d, n: local(yaw, 1, 0, 0) },
    (g) =>
      g.at({ x: 0, y: 0, z: 0, scale: S }, () => {
        g.lathe(
          [
            [0.22, 0],
            [0.27, 0.28],
            [0.25, 0.44],
            [0.1, 0.56]
          ],
          col,
          { seg: 8, lines: false, tone: 0.2 }
        )
        g.path(
          [
            [-0.2, 0.46, 0.14],
            [0, 0.18, 0.27],
            [0.14, 0.02, 0.22]
          ],
          { w: 4, rank: 0, over: 0, color: 3 }
        )
        for (const s of [-1, 1])
          g.tube(
            [
              [s * 0.25, 0.4, 0],
              [s * 0.27, 0.16, 0.14],
              [s * 0.04, 0.2, 0.32]
            ],
            [0.1, 0.12, 0.06],
            col,
            { seg: 5, lines: 1, tone: 0.25, pen: { w: 2 } }
          )
        g.blob(0, 0.72, 0.03, 0.12, 0.15, 0.13, 'skin', { seg: 8, rough: 0.02, tone: -0.15 })
        g.lathe(
          [
            [0.46, 0.76],
            [0.22, 0.9],
            [0, 0.99]
          ],
          'straw',
          { seg: 9, rings: [0], sides: 5, tone: 0.05, pen: { w: 1.8 } }
        )
      }),
    { name: 'monk', range: 110, trigger: trig }
  )
}
/** A great drum and the man on it: he stands with his back to us. S = size. yaw: the way he looks. */
export function taiko(w, x, y, z, yaw, S, trig, f = 0) {
  const X = [x, y, z]
  w.s.at({ x, y, z, yaw, scale: S }, (g) =>
    g.object({ kind: 'wood', hp: Infinity, name: 'great drum', solid: { w: 3, d: 4.4, h: 3.4, z: 0.6 } }, () => {
      g.at({ x: 0, y: 2.55, z: 1.5, pitch: Math.PI / 2 }, () => {
        g.lathe(
          [
            [1.42, -1.05],
            [1.72, -0.45],
            [1.78, 0],
            [1.72, 0.45],
            [1.42, 1.05]
          ],
          'wood',
          { seg: 16, lines: false, tone: 0.42 }
        )
        for (const [e, k] of [
          [-1.05, 1.43],
          [1.05, 1.43],
          [-0.78, 1.58],
          [0.78, 1.58]
        ])
          g.circle([0, e, 0], k, { w: 5, rank: 0, seg: 20, over: 0 })
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU
          g.path(
            [
              [sin(a) * 1.5, -0.9, cos(a) * 1.5],
              [sin(a) * 1.8, 0, cos(a) * 1.8],
              [sin(a) * 1.5, 0.9, cos(a) * 1.5]
            ],
            { w: 2, rank: 2, over: 0 }
          )
        }
      })
      for (const [zz, sg] of [
        [0.44, -1],
        [2.56, 1]
      ]) {
        const F = [...Array(18).keys()].map((i) => [sin((i / 18) * TAU) * 1.42 * -sg, 2.55 + cos((i / 18) * TAU) * 1.42, zz])
        g.face(F, 'paper', { tone: -0.35, shard: 99 })
        for (let k = 0; k < 3; k++) {
          const a0 = (k / 3) * TAU,
            C = (t, r) => [sin(a0 + t) * r, 2.55 + cos(a0 + t) * r, zz + sg * 0.03]
          mark(g, [C(0, 0.42), C(0.5, 0.62), C(1.25, 0.86), C(2.1, 0.98)], (t) => 0.62 * (1 - 0.86 * t), {
            n: [0, 0, sg],
            dry: 0.2,
            m: 7,
            strips: 2
          })
        }
      }
      for (const s of [-1, 1]) {
        g.tube(
          [
            [s * 1.5, 0, 0.7],
            [s * 0.75, 1.15, 0.9]
          ],
          0.13,
          'ink',
          { seg: 4, lines: 0, tone: 1 }
        )
        g.tube(
          [
            [s * 1.5, 0, 2.3],
            [s * 0.75, 1.15, 2.1]
          ],
          0.13,
          'ink',
          { seg: 4, lines: 0, tone: 1 }
        )
      }
      g.box(0, 0, 1.5, 3.4, 0.24, 2.6, 'ink', { shard: 9, tone: 0.95, lines: false })
      // the drummer: wide stance, short coat with a red wheel on the back
      for (const s of [-1, 1])
        g.tube(
          [
            [s * 0.14, 0.95, -0.75],
            [s * 0.38, 0.5, -0.68],
            [s * 0.42, 0, -0.85]
          ],
          [0.14, 0.11, 0.08],
          'ink',
          { seg: 6, lines: 1, tone: 0.75, pen: { w: 3, rank: 0 } }
        )
      g.lathe(
        [
          [0.36, 0.72],
          [0.3, 0.95],
          [0.34, 1.3],
          [0.36, 1.48],
          [0.14, 1.62]
        ],
        'indigo',
        { z: -0.75, seg: 9, lines: false, tone: 0.45 }
      )
      g.circle([0, 1.22, -1.11], 0.17, { axis: 'z', color: 1, w: 6, rank: 0, seg: 10, over: 0 })
      g.circle([0, 1.22, -1.11], 0.07, { axis: 'z', color: 1, w: 6, rank: 0, seg: 7, over: 0 })
      g.path(
        [
          [-0.36, 0.74, -0.95],
          [0, 0.7, -1.12],
          [0.36, 0.74, -0.95]
        ],
        { w: 4, rank: 0 }
      )
      g.blob(0, 1.82, -0.72, 0.17, 0.2, 0.18, 'skin', { seg: 8, rough: 0.02, tone: -0.1 })
      g.blob(0, 1.93, -0.76, 0.18, 0.13, 0.18, 'ink', { seg: 8, rough: 0.1, tone: 1 })
      g.circle([0, 1.86, -0.72], 0.2, { color: 1, w: 5, rank: 0, seg: 10, over: 0 })
      g.path(
        [
          [0.05, 1.86, -0.92],
          [0.12, 1.7, -1.0]
        ],
        { color: 1, w: 4.5, rank: 0 }
      )
    })
  )
  for (const s of [-1, 1])
    part(
      w,
      'drum',
      { X: off(X, yaw, s * 0.34 * S, 1.5 * S, -0.72 * S), q: turned(yaw) },
      { n: local(yaw, 1, 0, 0), f: f + (s > 0 ? 0 : Math.PI) },
      (g) =>
        g.at({ x: 0, y: 0, z: 0, scale: S }, () => {
          g.tube(
            [
              [0, 0, 0],
              [s * 0.12, 0.33, 0.02],
              [s * 0.02, 0.64, 0.06]
            ],
            [0.115, 0.095, 0.07],
            'skin',
            { seg: 6, lines: 1, tone: 0, pen: { w: 3, rank: 0 } }
          )
          g.tube(
            [
              [s * 0.02, 0.6, 0.05],
              [-s * 0.06, 1.22, 0.16]
            ],
            [0.05, 0.04],
            'paper',
            { seg: 5, lines: 2, tone: -0.2, pen: { w: 3, rank: 0 } }
          )
        }),
      { name: 'drummer', range: 150, trigger: { ...trig, sound: 'taiko' } }
    )
}
/** A water mill at the lip of the gorge. +Z of the frame is the side with the wheel. */
export function mill(w, x, z, yaw, R = 4.2) {
  w.stand(x, z, yaw, (g, i) => {
    const X = [i.x, i.y, i.z]
    g.object({ kind: 'wood', hp: Infinity, name: 'water mill', solid: { w: 6, d: 5, z: -3.4, h: 4 } }, () => {
      g.wonk({ h: 5, lean: [0.4, 0.2], taper: -0.05 }, () => {
        g.box(0, -1, -3.6, 6, 4.2, 4.8, 'wood', { shard: 2.4, tone: 0.18, pen: { w: 3.6, rank: 0 } })
        for (let k = -2; k < 3; k++) g.line([k * 1.1, 0, -1.17], [k * 1.1, 3.1, -1.17], { w: 2.4, rank: 1 })
        g.at(0, 0, -3.6, 0, () =>
          roof(g, 3, 2.4, 3.1, 3.3, { over: 1.3, up: 0.3, k: 0.55, tone: 0.32, color: 'straw', tiles: 7, edge: 5.5 })
        )
      })
      for (const s of [-1, 1])
        g.tube(
          [
            [s * 1.6, -4, 0.7],
            [0, R * 0.55 - 0.6, 0.55]
          ],
          [0.2, 0.16],
          'bark',
          { seg: 5, lines: 0, tone: 0.9 }
        )
      g.box(-R - 0.6, R * 1.25, -0.3, R * 1.6, 0.35, 0.8, 'wood', { shard: 9, tone: 0.3, pen: { w: 3, rank: 0 } })
    })
    mark(
      g,
      [
        [-0.7, R * 1.28 + 0.1, -0.2],
        [0.4, R * 1.15, -0.1],
        [R * 0.72, R * 0.5, 0],
        [R * 0.9, -R * 0.4, 0]
      ],
      0.9,
      { color: 'paper', tone: -1, dry: 0.5, m: 7, strips: 3 }
    )
    part(
      w,
      'mill',
      { X: off(X, yaw, 0, R * 0.55 - 0.6, 0), q: turned(yaw) },
      { n: local(yaw, 0, 0, 1) },
      (h) => {
        const n = 12
        for (const z of [-0.55, 0.55]) {
          for (const [rr, ww] of [
            [R, 6],
            [R * 0.86, 4]
          ])
            h.circle([0, 0, z], rr, { axis: 'z', w: ww, rank: 0, seg: 26, over: 0 })
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI
            h.line([sin(a) * -R, cos(a) * -R, z], [sin(a) * R, cos(a) * R, z], { w: 4.5, rank: 0, over: 0 })
          }
        }
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU,
            u = [sin(a), cos(a)],
            v = [sin(a + 0.2), cos(a + 0.2)]
          h.quad(
            [u[0] * R, u[1] * R, -0.6],
            [u[0] * R, u[1] * R, 0.6],
            [v[0] * R * 0.84, v[1] * R * 0.84, 0.6],
            [v[0] * R * 0.84, v[1] * R * 0.84, -0.6],
            'wood',
            { both: true, shard: 9, tone: 0.55 }
          )
        }
        h.tube(
          [
            [0, 0, -1.2],
            [0, 0, 1.1]
          ],
          0.3,
          'bark',
          { seg: 7, lines: 0, tone: 0.9 }
        )
      },
      { kind: 'wood', range: 170 }
    )
  })
}
/** Shishi-odoshi: a bamboo pipe fills, tips, knocks on its stone. Seven metres of it. */
export function tipper(w, x, z, yaw, L = 6.4) {
  w.stand(x, z, yaw, (g, i) => {
    const X = [i.x, i.y, i.z]
    g.object({ kind: 'wood', hp: 9, solid: { w: 1.6, d: 1, h: 2.4 }, name: 'deer scarer' }, () => {
      for (const s of [-1, 1])
        g.tube(
          [
            [0, -0.3, s * 0.62],
            [0, 2.9, s * 0.62]
          ],
          [0.17, 0.14],
          'bark',
          { seg: 5, lines: 1, tone: 0.8, pen: { w: 3 } }
        )
    })
    g.object({ kind: 'stone', hp: 14, solid: 'round', name: 'rock' }, () =>
      g.at(-L * 0.5, 0, 0, 0, () => rock(g, 1, { tone: 0.3, tall: 0.62 }))
    )
    g.tube(
      [
        [L * 0.72, 3.6, -0.9],
        [L * 0.36, 3.35, 0]
      ],
      [0.16, 0.13],
      'bamboo',
      { seg: 6, lines: 1, tone: 0.1 }
    )
    g.tube(
      [
        [L * 0.72, -0.3, -0.9],
        [L * 0.72, 3.9, -0.9]
      ],
      [0.2, 0.17],
      'bamboo',
      { seg: 6, lines: 1, tone: 0.2 }
    )
    g.path(
      [
        [L * 0.36, 3.3, 0],
        [L * 0.33, 2.9, 0],
        [L * 0.33, 2.4, 0]
      ],
      { color: 5, w: 5, rank: 0, over: 0 }
    )
    part(
      w,
      'tipper',
      { X: off(X, yaw, 0, 2.55, 0), q: turned(yaw) },
      { n: local(yaw, 0, 0, -1) },
      (h) =>
        h.at({ x: 0, y: 0, z: 0, roll: -0.34 + 0.72 }, () => {
          h.tube(
            [
              [-L * 0.52, 0, 0],
              [-L * 0.2, 0, 0],
              [L * 0.12, 0, 0],
              [L * 0.38, 0, 0]
            ],
            [0.36, 0.34, 0.34, 0.36],
            'bamboo',
            { seg: 9, lines: 2, tone: 0.06, pen: { w: 3.4, rank: 0 } }
          )
          for (const x of [-L * 0.33, -L * 0.02, L * 0.22]) {
            h.circle([x, 0, 0], 0.38, { axis: 'x', w: 4.5, rank: 0, seg: 12, over: 0 })
          }
          h.tube(
            [
              [0, 0, -0.75],
              [0, 0, 0.75]
            ],
            0.09,
            'ink',
            { seg: 5, lines: 0, tone: 1 }
          )
        }),
      { kind: 'wood', name: 'deer scarer', range: 120, trigger: { x: X[0], z: X[2], r: 19, speed: 9, again: 7.5, sound: 'wood' } }
    )
  })
}
/** A kite on a long line, held by a child. */
export function kite(w, x, z, away, H = 46) {
  const y = w.ground(x, z),
    D = H * 0.72,
    dir = [sin(away) * D, H, cos(away) * D],
    X = [x, y + 1.3, z]
  w.person({ kind: 'child', x, z, yaw: away, pose: 'cheer' })
  part(
    w,
    'kite',
    { X },
    {},
    (g) => {
      g.path([[0, 0, 0], [dir[0] * 0.4, dir[1] * 0.3, dir[2] * 0.4], [dir[0] * 0.8, dir[1] * 0.72, dir[2] * 0.8], dir], {
        w: 1.4,
        rank: 0,
        over: 0
      })
      g.at({ x: dir[0], y: dir[1], z: dir[2], yaw: away + Math.PI, pitch: 0.42 }, () => {
        const P = [
          [-3.1, -2.6],
          [0, -4.6],
          [3.1, -2.6],
          [3.1, 2.6],
          [0, 4.6],
          [-3.1, 2.6]
        ].map(([a, b]) => [a, b, 0])
        g.face(P, 'paper', { both: true, tone: -0.45, shard: 99 })
        for (const s of [0.06, -0.06]) {
          g.path(
            P.map((p) => [p[0], p[1], s]),
            { closed: true, w: 5, rank: 0, over: 0 }
          )
          kana(g, 'toge', 5, 0, -2.4, s, { w: 6, rank: 0 })
        }
        for (let i = 0; i < 7; i++)
          g.line([-3 + 0.05 * i, 2.5 - i * 0.12, 0.07], [3 - 0.05 * i, 2.5 - i * 0.12, 0.07], { color: 1, w: 6, rank: 0, over: 0 })
      })
    },
    { kind: 'paper', name: 'kite', range: 330 }
  )
  for (const t of [1, 2])
    part(
      w,
      'kite',
      { X },
      { tail: t },
      (g) => {
        for (const s of [-1, 1])
          mark(
            g,
            [0, 1, 2, 3].map((k) => [
              dir[0] + cos(away) * s * (1.6 + 0.5 * sin(k * 1.4 + t)),
              dir[1] - 4 - (t - 1) * 5.4 - k * 1.9,
              dir[2] - sin(away) * s * (1.6 + 0.5 * sin(k * 1.4 + t)) + 0.4 * k
            ]),
            0.6,
            { n: [sin(away), 0, cos(away)], color: t === 1 ? 'paper' : 'red', tone: t === 1 ? -0.4 : 0, dry: 0.4, m: 5, strips: 2 }
          )
      },
      { kind: 'paper', range: 330 }
    )
}
/** Six sake barrels as tall as a car, stacked on their sides. The first to come by sets them off: down they come, one by one, across the road. */
export function heap(w, s, side, gap) {
  const R = 0.86,
    p = w.road.at(s, 0, {}),
    bar = (g) => {
      g.tube(
        [
          [-0.95, 0, 0],
          [-0.7, 0, 0],
          [0.7, 0, 0],
          [0.95, 0, 0]
        ],
        [R * 0.86, R, R, R * 0.86],
        'straw',
        { seg: 11, lines: 0, tone: -0.08 }
      )
      for (const x of [-0.6, 0.6]) g.circle([x, 0, 0], R * 1.01, { axis: 'x', w: 5, rank: 0, seg: 10, over: 0 })
      for (const e of [-0.96, 0.96]) {
        g.circle([e, 0, 0], R * 0.55, { axis: 'x', color: 1, w: 6, rank: 0, seg: 8, over: 0 })
        g.circle([e, 0, 0], R * 0.26, { axis: 'x', color: 1, w: 6, rank: 0, seg: 5, over: 0 })
      }
      for (let i = 0; i < 3; i++)
        g.line([-0.4 + i * 0.4, R * 0.94, 0.35], [-0.4 + i * 0.4, R * 0.94, -0.35], { color: 1, w: 5, rank: 0, over: 0 })
    }
  w.beside(s, side, gap, (g, i) => {
    const X0 = [i.x, p.y, i.z],
      fw = local(i.yaw, 0, 0, 1),
      rows = [
        [0, 2, 0.02],
        [0, 1, 0.34],
        [1, 1, 0.62],
        [0, 0, 0.95],
        [1, 0, 1.25],
        [2, 0, 1.6]
      ] // [place in its row, row, when]
    rows.forEach(([k, row, d], n) => {
      const z = -k * 1.78 - row * 0.89,
        y = R + row * R * 1.72,
        X = off(X0, i.yaw, n % 2 ? 0.12 : -0.1, y, z)
      part(
        w,
        'barrel',
        { X, q: turned(i.yaw) },
        ((D) => ({
          r: R,
          y0: y - R,
          d,
          D,
          edge: 1.2 - z * 0.7,
          dx: fw[0],
          dz: fw[2],
          g: w.ground(X[0] + fw[0] * D, X[2] + fw[2] * D) - p.y
        }))(21.5 + n * 0.8 - z),
        bar,
        {
          kind: 'wood',
          name: 'sake barrel',
          hp: 2,
          score: 30,
          range: 150,
          hit: { r: 0.8, h: 1.5, hp: 2.5, kind: 'wood' },
          trigger: { x: p.x, z: p.z, r: 10, speed: 7, any: true, ...(n === 0 ? { sound: 'wood' } : {}) }
        }
      )
    })
  })
}

/** A waterfall is what is not painted: a curtain of bare paper in a cleft of black rock, hairlines slipping down it for ever. There is room behind it. */
export function falls(w) {
  const c = CAVE,
    s = w.s,
    th = c.a,
    X = [c.x, c.y, c.z],
    P = (v, u, y) => off(X, th, v, y - c.y, u),
    U = 18.4,
    top = 34
  s.object({ kind: 'stone', hp: Infinity, solid: false, name: 'waterfall' }, () => {
    s.at(c.x, 0, c.z, th, (g) => {
      g.box(0, 12.5, 12.4, 13, 23, 8.6, 'stone', { tone: 0.55, shard: 5, lines: false, skip: '' })
      for (let i = 0; i < 5; i++)
        g.blob((i - 2) * 2.5, 12.6 + (i % 2) * 0.8, 15.6 + (i % 3) * 0.6, 1.8, 1.5, 1.4, 'stone', { tone: 0.6, seg: 7, rough: 0.6 })
      for (const [v, y, a, b, t] of [
        [-5.4, 8, 2.1, 3.4, 0.25],
        [-5.9, 17, 1.8, 5, 0.4],
        [-4.9, 30, 2.2, 4.4, 0.3],
        [5.5, 9.5, 1.9, 4.6, 0.35],
        [5.8, 23, 2.2, 6, 0.25],
        [4.6, 34.5, 2.4, 2.6, 0.2]
      ])
        g.blob(v, y, U - 1.7 + g.r.range(-0.6, 0.6), a, b, 1.8, 'stone', { tone: t, seg: 8, rough: 0.6 })
    })
  })
  // a long tongue of paper bent over the lip, ragged at both sides, in three strands that part and meet
  const row = [
      [U - 5, top + 3.4, 1.5, 0],
      [U - 2.2, top + 2, 1.7, 0.1],
      [U - 0.2, top - 0.6, 1.9, 0.15],
      [U + 0.35, top - 6, 2.1, 0],
      [U + 0.45, top - 13, 2.7, -0.35],
      [U + 0.5, 13.5, 3.2, -0.1],
      [U + 0.6, 9, 3.9, 0.1],
      [U + 0.9, c.y - 0.3, 4.6, 0.1]
    ],
    at = (k, e) => {
      const f = clamp(k, 0, row.length - 1),
        i = Math.min(row.length - 2, Math.floor(f)),
        t = f - i,
        a = row[i],
        b = row[i + 1],
        hw = lerp(a[2], b[2], t) * (1 + 0.16 * sin(k * 5.3 + e * 1.7))
      return P(lerp(a[3], b[3], t) + e * hw, lerp(a[0], b[0], t), lerp(a[1], b[1], t))
    },
    r = w.r
  s.object({ kind: 'water', hp: Infinity, solid: false, name: 'waterfall', detail: 0 }, () => {
    for (let k = 0; k < 14; k++)
      for (let j = 0; j < 4; j++) {
        const a = k / 2,
          b = (k + 1) / 2,
          e0 = (j / 4) * 2 - 1,
          e1 = ((j + 1) / 4) * 2 - 1
        s.quad(at(b, e0), at(b, e1), at(a, e1), at(a, e0), 'paper', { tone: -1, shard: 99, both: true })
      }
    for (const e of [-1.02, 1.02])
      for (let k = 0; k < 4; k++) {
        const a = 0.6 + k * 1.6 + r() * 0.3
        s.path(
          [0, 0.5, 1, 1.4].map((t) => at(a + t, e)),
          { w: r.range(2.4, 5), rank: 0, over: 0.2, wob: 2 }
        )
      }
  })
  for (let k = 0; k < 2; k++) {
    let id
    id = s.object({ kind: 'water', moving: true, hp: Infinity, solid: false, detail: 0 }, () => {
      const D = 9,
        q = w.r.fork('fall' + k)
      for (let i = 0; i < 4; i++) {
        const v = (((i + 0.5 + q.range(-0.3, 0.3)) / 4) * 2 - 1) * 1.7,
          y0 = q.range(0, D),
          len = q.range(4, 8)
        for (let n = 0; n < 4; n++) {
          const y = c.y - 1 + n * D + y0,
            sp = 1 + Math.max(0, (22 - y) / 16) * 0.9
          if (y + len < top)
            s.path(
              [
                P(v * sp, U + 0.75, y),
                P(v * sp + q.range(-0.12, 0.12), U + 0.75, y + len * 0.5),
                P(v * (0.6 + sp * 0.4), U + 0.7, y + len)
              ],
              { w: i % 2 ? 0.6 : 1.1, rank: 0, over: 0, wob: 0.8 }
            )
        }
      }
    })
    w.mover(id, 'water', { pivot: X, p: { v: k ? 6.4 : 8.6, D: 9, f: k * 4 }, range: 190 })
  }
  for (const [v, u, y, L, H, tone] of [
    [0, U + 2.2, c.y + 1.6, 15, 5.4, 0.7],
    [-3, U + 5.5, c.y + 1.1, 18, 4, 0.4],
    [3, U + 9.5, c.y + 0.8, 20, 3.2, 0.1]
  ])
    fog(w, ...P(v, u, y), L, H, th, tone)
}
/** Soft mist: one bank standing up, L long and H high, looking along yaw. tone -1 nothing .. 1 solid. drift: { T, dx, dz, up } sets it moving. */
export function fog(w, x, y, z, L, H, yaw, tone = 0, drift = null) {
  const f = (g) =>
    g.material('mist', () =>
      g.quad([-L / 2, -H / 2, 0], [L / 2, -H / 2, 0], [L / 2, H / 2, 0], [-L / 2, H / 2, 0], 'paper', { shard: 999, tone })
    )
  if (drift) part(w, 'drift', { X: [x, y, z], q: turned(yaw) }, { T: 50, f: 0, dx: 0, dz: 0, up: 0, ...drift }, f, { range: 400 })
  else
    w.s.at(x, y, z, yaw, (g) => {
      w.objs[g.object({ kind: 'paper', solid: false, hp: Infinity, detail: 0 }, () => f(g))].moving = true
    })
} // (moving: a bank of mist throws no shadow)
/** The same lying flat over a valley. */
export function fogBed(w, x, y, z, L, W, yaw, tone = 0) {
  w.s.at(x, y, z, yaw, (g) => {
    w.objs[
      g.object({ kind: 'paper', solid: false, hp: Infinity, detail: 0 }, () =>
        g.material('mist', () =>
          g.quad([-L / 2, 0, W / 2], [L / 2, 0, W / 2], [L / 2, 0, -W / 2], [-L / 2, 0, -W / 2], 'paper', { shard: 999, tone })
        )
      )
    ].moving = true
  })
}

// ---- the tea house: a paper gallery laid across the last bend. +Z looks at whoever comes
const clip = (P, a, b, k = 0) => {
  const out = []
  let cur = []
  const dense = []
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 7; j++) dense.push(P[i].map((v, n) => lerp(v, P[i + 1][n], j / 7)))
  dense.push(P[P.length - 1])
  for (const p of dense) {
    if (p[k] >= a && p[k] <= b) cur.push(p)
    else {
      if (cur.length > 1) out.push(cur)
      cur = []
    }
  }
  if (cur.length > 1) out.push(cur)
  return out
}
export function gallery(w, x, z, yaw) {
  const W = 8.8,
    L = 17,
    h = 2.9,
    N = 4,
    pw = W / N,
    r = w.r
  w.stand(x, z, yaw, (g, inf) => {
    const X = [inf.x, inf.y, inf.z]
    g.quad(
      [-W / 2 - 1, 0.07, L / 2 + 1],
      [W / 2 + 1, 0.07, L / 2 + 1],
      [W / 2 + 1, 0.07, -L / 2 - 1],
      [-W / 2 - 1, 0.07, -L / 2 - 1],
      'straw',
      { shard: 4, tone: -0.3 }
    )
    for (let k = 0; k < 9; k++) g.line([-W / 2 - 1, 0.1, L / 2 + 1 - k * 2.35], [W / 2 + 1, 0.1, L / 2 + 1 - k * 2.35], { w: 3, rank: 1 })
    for (const q of [-pw, 0, pw]) g.line([q, 0.1, L / 2 + 1], [q, 0.1, -L / 2 - 1], { w: 2, rank: 2 })
    const pane = (px, pz, turnBy, wd, art, name = 'paper wall') =>
      g.at(px, 0.06, pz, turnBy, () =>
        g.object({ kind: 'paper', hp: 1.2, drag: 0.012, name, solid: { w: wd, d: 0.3, h }, shard: 0.7 }, () => {
          g.quad([-wd / 2, 0, 0], [wd / 2, 0, 0], [wd / 2, h, 0], [-wd / 2, h, 0], 'paper', { both: true, shard: 0.75, tone: -0.55 })
          g.path(
            [
              [-wd / 2, 0, 0.03],
              [-wd / 2, h, 0.03],
              [wd / 2, h, 0.03],
              [wd / 2, 0, 0.03]
            ],
            { closed: true, w: 3.4, rank: 0, over: 0.04 }
          )
          art?.(g)
        })
      )
    const lattice = (wd) => (q) => {
      for (const s of [0.05, -0.05]) {
        for (let k = 1; k < 4; k++) q.line([-wd / 2, (h * k) / 4, s], [wd / 2, (h * k) / 4, s], { w: 1.7, rank: 2 })
        for (let k = 1; k < 4; k++) q.line([-wd / 2 + (wd * k) / 4, 0, s], [-wd / 2 + (wd * k) / 4, h, s], { w: 1.7, rank: 2 })
      }
    }
    // three painted screens across the way, each picture running over four panels
    const wide = (z0, draw) => {
      const ids = []
      for (let k = 0; k < N; k++) {
        const cx = (k - 1.5) * pw
        ids.push(
          pane(
            cx,
            z0,
            0,
            pw - 0.04,
            (q) =>
              draw(
                q,
                (P, o) => {
                  for (const run of clip(P, cx - pw / 2 + 0.05, cx + pw / 2 - 0.05))
                    q.path(
                      run.map(([a, b]) => [a - cx, b, 0.06]),
                      { rank: 0, over: 0, ...o }
                    )
                },
                k
              ),
            'painted screen'
          )
        )
      }
      return ids
    }
    wide(L / 2 - 3.6, (q, put, k) => {
      for (const [y, a, f, wd] of [
        [1.15, 0.62, 1.1, 6],
        [0.7, 0.42, 1.9, 4],
        [0.35, 0.25, 2.7, 2.6]
      ])
        put(
          [...Array(19).keys()].map((i) => {
            const u = -W / 2 + (i / 18) * W
            return [u, y + a * Math.abs(sin(u * f + y * 7)) ** 0.7]
          }),
          { w: wd }
        )
      if (k === 2)
        for (let i = 0; i < 9; i++) {
          const y = -0.4 + i * 0.1,
            e = Math.sqrt(Math.max(0.01, 0.2 - y * y))
          q.line([-e, 2.1 + y, 0.06], [e, 2.1 + y, 0.06], { color: 1, w: 6, rank: 0, over: 0.02 })
        }
    })
    const ring = [...Array(30).keys()].map((i) => {
      const a = 0.6 + (i / 29) * 5.9
      return [sin(a) * 1.28, 1.45 + cos(a) * 1.22]
    })
    wide(0.6, (q, put) => {
      for (const e of [0, 0.05, 0.1])
        put(
          ring.map(([a, b]) => [a * (1 + e), 1.45 + (b - 1.45) * (1 + e)]),
          { w: 6 }
        )
    })
    const last = wide(-L / 2 + 4.4, (q) => {
      for (let i = 0; i < 2; i++) {
        const u = -pw * 0.28 + i * pw * 0.5 + r.range(-0.1, 0.1),
          e = r.range(-0.2, 0.2)
        for (let j = 0; j < 4; j++)
          q.line([u + e * j * 0.25, j * 0.72 + 0.03, 0.06], [u + e * (j + 0.9) * 0.25, j * 0.72 + 0.68, 0.06], { w: 5, rank: 0, over: 0 })
        for (let j = 0; j < 5; j++) {
          const y = r.range(1.2, 2.6),
            a = r.range(-0.5, 0.5)
          q.line([u, y, 0.07], [u + a, y - 0.3, 0.07], { w: 6, rank: 1, over: 0 })
        }
      }
    })
    for (const s of [-1, 1])
      for (let k = 0; k < 6; k++) {
        const wd = L / 6
        pane((s * W) / 2, L / 2 - (k + 0.5) * wd, (s * Math.PI) / 2, wd - 0.05, lattice(wd))
      }
    for (const s of [-1, 1]) for (const k of [0, 1]) pane(s * (1.35 + 0.76 + k * 1.5), -L / 2, 0, 1.48, lattice(1.48))
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++)
        g.object(
          { kind: 'wood', hp: 5, drag: 0.03, name: 'tea house', solid: { w: 0.3, d: 0.3, x: (s * (W + 0.5)) / 2, z: L / 2 - (k * L) / 3 } },
          () =>
            g.tube(
              [
                [(s * (W + 0.5)) / 2, 0, L / 2 - (k * L) / 3],
                [(s * (W + 0.5)) / 2, h + 0.4, L / 2 - (k * L) / 3]
              ],
              0.15,
              'bark',
              { seg: 5, lines: 0, tone: 0.9 }
            )
        )
    g.object({ kind: 'cloth', hp: 1, drag: 0.004, name: 'noren', solid: { w: 5, d: 0.3, h: 2, y: 1, z: L / 2 + 0.1 } }, () => {
      g.at(0, 0, L / 2 + 0.05, 0, () => {
        noren(g, 0, h + 0.12, 5.4, 1.35, 'red', 5, -0.05)
        g.line([-W / 2 - 0.3, h + 0.2, 0], [W / 2 + 0.3, h + 0.2, 0], { w: 6, rank: 0 })
        kana(g, 'yama', 0.8, 0, h - 0.95, 0.26, { color: 5, w: 5 })
      })
    })
    g.object({ kind: 'foliage', hp: 5, on: last[1], solid: false, name: 'thatched roof' }, () =>
      g.at(0, 0, 0, Math.PI / 2, () => {
        roof(g, L / 2, W / 2, h + 0.12, 4.6, { over: 1.8, up: 0.5, k: 0.56, tone: 0.3, color: 'straw', n: 6, tiles: 12, edge: 6 })
        mark(
          g,
          [
            [-L * 0.42, h + 5.2, 0],
            [0, h + 4.95, 0],
            [L * 0.42, h + 5.25, 0]
          ],
          0.7,
          { dry: 0.2, strips: 2 }
        )
        for (let k = -3; k < 4; k++) g.line([k * 1.3, h + 4.5, -0.8], [k * 1.3 + 0.2, h + 5.5, 0.5], { w: 6, rank: 0 })
      })
    )
    // what flies about when you come through: table, five cups, a pot, cushions; and the wash-stone at the door
    const toss = (n, kind, fn, o = {}) => g.object({ kind, hp: 1, toss: true, drag: 0.004, name: n, ...o }, fn)
    g.at(0.2, 0.1, L / 2 - 6.1, 0.2, () => {
      toss('tea table', 'wood', () => {
        g.box(0, 0.32, 0, 1.7, 0.09, 1, 'red', { shard: 0.6, tone: 0, pen: { w: 2.6, rank: 0 } })
        for (const [a, b] of [
          [-0.7, -0.35],
          [0.7, -0.35],
          [0.7, 0.35],
          [-0.7, 0.35]
        ])
          g.line([a, 0, b], [a, 0.33, b], { w: 5, rank: 1 })
      })
      for (let k = 0; k < 6; k++)
        g.at((k - 2.5) * 0.27, 0.42, k % 2 ? 0.2 : -0.16, 0, () =>
          toss(
            k === 2 ? 'teapot' : 'tea cup',
            'glass',
            () =>
              k === 2
                ? g.lathe(
                    [
                      [0.1, 0],
                      [0.17, 0.1],
                      [0.13, 0.22],
                      [0.03, 0.27]
                    ],
                    'ink',
                    { seg: 7, rings: [1], tone: 0.8, pen: { w: 2.4 } }
                  )
                : g.lathe(
                    [
                      [0.05, 0],
                      [0.095, 0.05],
                      [0.1, 0.15]
                    ],
                    'paper',
                    { seg: 6, rings: [2], tone: -0.2, pen: { w: 2.4 } }
                  ),
            { score: 15 }
          )
        )
    })
    for (const [a, b] of [
      [-1.7, 6],
      [2.4, 6.4],
      [-1.2, 2.6],
      [1.6, 2.2],
      [-2.6, -1.6],
      [2.4, -1.2]
    ])
      g.at(a, 0.1, b - 2.4, r() * 3, () =>
        toss('cushion', 'cloth', () => {
          g.box(0, 0, 0, 0.75, 0.13, 0.75, a > 0 ? 'red' : 'indigo', { shard: 0.5, tone: -0.05, pen: { w: 2.2 } })
        })
      )
    g.object({ kind: 'stone', hp: 2.5, drag: 0.02, name: 'wash basin', solid: { w: 1.1, d: 0.9, h: 0.8, x: -1.1, z: L / 2 + 2.6 } }, () => {
      g.at(-1.1, 0, L / 2 + 2.6, 0.3, () => {
        g.lathe(
          [
            [0.5, 0],
            [0.56, 0.35],
            [0.5, 0.72],
            [0.34, 0.74]
          ],
          'stone',
          { seg: 7, rings: [2], tone: 0.15, pen: { w: 3 } }
        )
        g.lathe(
          [
            [0.34, 0.66],
            [0, 0.66]
          ],
          'ink',
          { seg: 7, lines: false, tone: 0.8 }
        )
      })
    })
    // the scroll at the far end falls open while you are on the way to it
    const n = 5,
      sh = 0.52,
      sw = 1.9
    const trig = { x: off(X, yaw, 0, 0, 5)[0], z: off(X, yaw, 0, 0, 5)[2], r: 13, speed: 5, again: 12 }
    for (let i = 0; i < n; i++)
      part(
        w,
        'scroll',
        { X: off(X, yaw, 0, h - 0.06 - (i + 0.5) * sh, -L / 2 + 0.25 + i * 0.012), q: turned(yaw) },
        { T: 0.42, h: sh, i, n: local(yaw, 1, 0, 0) },
        (q) => {
          q.quad([-sw / 2, -sh / 2 - 0.02, 0], [sw / 2, -sh / 2 - 0.02, 0], [sw / 2, sh / 2, 0], [-sw / 2, sh / 2, 0], 'paper', {
            both: true,
            tone: -0.4,
            shard: 0.6
          })
          for (const s of [-1, 1])
            for (const z of [0.03, -0.03])
              q.line([(s * sw) / 2, -sh / 2, z], [(s * sw) / 2, sh / 2, z], { color: 1, w: 5, rank: 0, over: 0 })
          const y0 = -(i + 0.5) * sh,
            k = 0.019
          for (const [wd, , ...f] of KANJI.haya) {
            const P = []
            for (let j = 0; j < f.length; j += 2) P.push([(f[j] - 50) * k, -0.45 - (100 - f[j + 1]) * k])
            for (const run of clip(P, y0 - sh / 2 - 0.01, y0 + sh / 2 + 0.01, 1))
              q.path(
                run.map(([a, b]) => [a, b - y0, 0.035]),
                { w: Math.min(6, wd * 0.62), rank: 0, over: 0 }
              )
          }
          if (i === n - 1)
            q.tube(
              [
                [-sw / 2 - 0.16, -sh / 2 - 0.05, 0],
                [sw / 2 + 0.16, -sh / 2 - 0.05, 0]
              ],
              0.07,
              'ink',
              { seg: 5, lines: 0, tone: 1 }
            )
        },
        { kind: 'paper', name: 'scroll', hp: 1, score: 40, range: 120, trigger: trig, hit: { r: 0.7, h: 2.6, hp: 1.5, kind: 'paper' } }
      )
    world(w, () => w.nib(...((p) => [p[0], p[2], p[1]])(off(X, yaw, 0, 1.5, -1.9))))
  })
}
