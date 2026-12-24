// The draughtsman's own tools, left lying about on the drawing. None of them to scale.
import { clamp, lerp, TAU } from '../../core/math.js'
import { add, beam, BIG, F, hoop, MID, norm, OUT, polar, rail, THIN } from './parts.js'
import { centre, dim, onRoad, ORANGE, RED, YELLOW } from './marks.js'
import { LAND, LIP, M } from './road.js'

const turnY = (g, x, y, z, fn) => g.at({ x, y, z, pitch: Math.PI / 2 }, fn) // a frame whose lathe axis points at the reader
/** Spring bow compasses in one piece, for the tracks that somebody has drawn (src/maps/drawn/works.js); those that walk are in compasses.js. Local +Z faces the reader; needle at x = -S, lead at x = +S, hinge at height H. */
export function compasses(w, S, H) {
  const g = w.s
  let id = 0
  const leg = (s, t) => [s * lerp(1.7, S, t), H * (1 - t), 0],
    edge = { ...BIG, over: 0.3 }
  g.far(() => {
    id = g.object({ kind: 'metal', moving: true, solid: false, name: 'compasses' }, () => {
      for (const s of [-1, 1]) {
        const k = 0.6,
          A = leg(s, 0),
          B = leg(s, k)
        beam(g, A, B, 2.4, 'white', { h: 3.6, t1: 1.9, h1: 2.3, up: [1, 0, 0], pen: edge, shard: 9 })
        beam(g, leg(s, k - 0.015), leg(s, k + 0.06), 3.1, 'steel', { up: [1, 0, 0], pen: MID, cap: true, tone: 0.1 })
        g.tube([leg(s, k + 0.05), leg(s, 0.86)], [0.95, 0.72], 'white', { seg: 8, lines: 2, pen: MID })
        g.tube([leg(s, 0.86), leg(s, 0.885)], [1.05, 1.05], 'steel', { seg: 8, lines: 0 })
        if (s < 0) g.tube([leg(s, 0.885), leg(s, 0.965), leg(s, 1.0)], [0.34, 0.3, 0.031], 'white', { seg: 6, lines: 1, pen: MID })
        else g.tube([leg(s, 0.885), leg(s, 0.945), leg(s, 1.0)], [0.6, 0.6, 0.05], 'slate', { seg: 7, lines: 2, tone: 0.25, pen: MID })
      }
      const y = H * 0.56,
        x = lerp(1.7, S, 0.44)
      g.tube(
        [
          [-x - 3.2, y, 0],
          [x + 3.2, y, 0]
        ],
        0.42,
        'white',
        { seg: 6, lines: 2, pen: MID }
      )
      g.at({ y, roll: Math.PI / 2 }, () => {
        g.lathe(
          [
            [2.9, -0.95],
            [3.3, -0.7],
            [3.3, 0.7],
            [2.9, 0.95]
          ],
          'amber',
          { seg: 20, rings: [0, 1, 2, 3], pen: OUT }
        )
        g.lathe(
          [
            [0.05, 0.95],
            [2.9, 0.95]
          ],
          'amber',
          { seg: 20, lines: false }
        )
        g.lathe(
          [
            [2.9, -0.95],
            [0.05, -0.95]
          ],
          'amber',
          { seg: 20, lines: false }
        )
      })
      for (const s of [-1, 1])
        g.at({ x: s * x, y, roll: Math.PI / 2 }, () =>
          g.lathe(
            [
              [0.9, -1.7],
              [0.9, 1.7]
            ],
            'steel',
            { seg: 8, rings: [0, 1], pen: MID }
          )
        )
      turnY(g, 0, H, 0, () => {
        g.lathe(
          [
            [4.3, -1.6],
            [4.3, 1.6],
            [3.6, 1.9],
            [0.02, 1.9]
          ],
          'white',
          { seg: 24, rings: [0, 1, 2], pen: OUT }
        )
        g.lathe(
          [
            [0.02, -1.6],
            [4.3, -1.6]
          ],
          'white',
          { seg: 24, lines: false }
        )
        g.lathe(
          [
            [1.5, 1.9],
            [1.5, 2.5],
            [0.02, 2.5]
          ],
          'steel',
          { seg: 14, rings: [0, 1], pen: MID }
        )
      })
      g.line([-0.9, H + 0.5, 2.6], [0.9, H - 0.5, 2.6], { w: 4, rank: 0, over: 0 })
      g.lathe(
        [
          [1.1, H + 4],
          [1.0, H + 6.4],
          [1.75, H + 7.2],
          [1.9, H + 15.4],
          [1.3, H + 16.6],
          [0.02, H + 17]
        ],
        'white',
        { seg: 12, rings: [0, 1, 2, 3, 4], pen: OUT }
      )
      for (let i = 0; i < 12; i++)
        for (const s of [-1, 1]) {
          const P = []
          for (let k = 0; k <= 3; k++) P.push(polar(1.93, (i / 12) * TAU + ((s * k) / 3) * 1.0, H + 7.4 + (k / 3) * 7.8))
          g.path(P, { ...THIN, rank: 1, over: 0 })
        }
      g.material('lamp', () => g.box(0, H + 17, 0, 1, 1.2, 1, 'red', { ...F, pen: { ...MID, color: 3 } }))
      // thread, knurl, slots, screws
      for (let i = 0; i < 22; i++) {
        const u = lerp(-x - 3, x + 3, i / 21)
        if (Math.abs(u) < 1.1) continue
        g.line([u, y + 0.43, 0.1], [u + 0.18, y - 0.43, 0.3], { ...THIN, rank: 1, over: 0 })
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU
        g.line([-0.7, y + Math.sin(a) * 3.33, Math.cos(a) * 3.33], [0.7, y + Math.sin(a) * 3.33, Math.cos(a) * 3.33], {
          ...THIN,
          rank: 1,
          over: 0
        })
      }
      for (const s of [-1, 1]) {
        for (const o of [-0.5, 0.5])
          g.line(add(leg(s, 0.16), [o * 0.9, 0, 1.3]), add(leg(s, 0.5), [o * 0.6, 0, 1.12]), { ...THIN, rank: 1 })
        for (const t of [0.12, 0.54]) {
          const p = leg(s, t)
          g.circle([p[0], p[1], 1.35], 0.55, { axis: 'z', seg: 9, ...MID, over: 0 })
          g.line([p[0] - 0.4, p[1] - 0.3, 1.4], [p[0] + 0.4, p[1] + 0.3, 1.4], MID)
        }
        const q = leg(s, 0.63),
          n = [s, 0.32, 0]
        g.tube([add(q, n, 1.4), add(q, n, 3)], 0.5, 'steel', { seg: 7, lines: 1 })
        for (const d of [3, 3.7]) hoop(g, add(q, n, d), n, 1.15, { ...MID }, 10)
        g.tube([add(q, n, 3), add(q, n, 3.7)], 1.12, 'steel', { seg: 10, lines: 0 })
      }
    })
  })
  return id
}
/** The ruler you drive up: steel rule, graduated both sides, bent a little by its own weight. */
export function ruler(w) {
  const g = w.s,
    R0 = M.ruler + 3,
    H = 8.35,
    T = 1.05,
    at = (s, d, y = 0) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + y, p.z]
    },
    n = 12,
    S = (i) => lerp(R0, LIP, i / n)
  for (let i = 0; i < n; i++) {
    const a = S(i),
      b = S(i + 1)
    g.at(152, 0, at((a + b) / 2, 0)[2], 0, () => {
      const L = (s, d, y) => {
        const p = at(s, d, y),
          o = at((a + b) / 2, 0)
        return [p[0] - 152, p[1], p[2] - o[2]]
      }
      for (const q of [-1, 1]) {
        const A = L(a, q * H, 0.02),
          B = L(b, q * H, 0.02),
          C = L(b, q * H, -T),
          D = L(a, q * H, -T)
        q < 0 ? g.quad(A, D, C, B, 'white', F) : g.quad(D, A, B, C, 'white', F)
        g.line(A, B, { ...BIG, over: 0.05 })
        g.line(D, C, { ...MID, rank: 0, over: 0.05 })
      }
      g.quad(L(b, H, -T), L(b, -H, -T), L(a, -H, -T), L(a, H, -T), 'steel', { shard: 99, tone: 0.2 })
      g.quad(L(b, H, 0), L(a, H, 0), L(a, 7.6, 0.02), L(b, 7.6, 0.02), 'white', F)
      g.quad(L(a, -H, 0), L(b, -H, 0), L(b, -7.6, 0.02), L(a, -7.6, 0.02), 'white', F)
    })
  }
  const e = [at(LIP, H, 0.02), at(LIP, -H, 0.02), at(LIP, -H, -T), at(LIP, H, -T)]
  g.quad(e[3], e[2], e[1], e[0], 'white', { shard: 3 })
  g.line(e[0], e[1], { ...BIG, w: 3 })
  g.line(e[2], e[3], OUT)
  // graduations: metres on the left, something else on the right
  for (let i = 0; i <= Math.floor(LIP - R0); i++) {
    const s = R0 + i,
      k = i % 10 === 0 ? 2.6 : i % 5 === 0 ? 1.8 : 1.05,
      o = { w: i % 5 ? 1.2 : 2, rank: i % 10 === 0 ? 0 : i % 5 === 0 ? 1 : 2, over: 0 }
    g.line(at(s, 8.2, 0.05), at(s, 8.2 - k, 0.05), o)
    if (i % 10 === 0 && i > 0) onRoad(w, s - 0.7, 4.5, () => g.text(String(i), 0, 0, 0, 1.7, { w: 2.2, rank: 1 }))
  }
  for (let i = 0; i * 1.27 <= LIP - R0; i++) {
    const s = R0 + i * 1.27,
      k = i % 8 === 0 ? 2.4 : i % 4 === 0 ? 1.7 : 0.9
    g.line(at(s, -8.2, 0.05), at(s, -8.2 + k, 0.05), { w: i % 4 ? 1 : 1.8, rank: i % 8 === 0 ? 1 : 2, over: 0 })
    if (i % 8 === 0 && i > 0) onRoad(w, s - 0.6, -5, () => g.text(String(i / 8), 0, 0, 0, 1.3, { w: 1.8, rank: 1, color: 4 }))
  }
  ;['DO', 'NOT', 'SCALE', 'FROM', 'THIS', 'DRAWING'].forEach((t, i) =>
    onRoad(w, R0 + 5 + i * 12, 0, () =>
      g.at({ sy: 2.4 }, () => g.text(t, 0, 0, 0, t.length > 5 ? 2.3 : 3, { w: 3.4, rank: 0, track: 1.1 }))
    )
  )
  onRoad(w, LIP - 15.6, 0, () => {
    g.circle([0, 0, 0], 2.3, { axis: 'z', seg: 22, w: 2.4, rank: 0 })
    centre(g, 0, 0, 3, ORANGE)
  })
  onRoad(w, LIP - 11.4, 0, () => g.at({ sy: 2.6 }, () => g.text('LANDING BY OTHERS', 0, 0, 0, 1.2, { ...RED, w: 2.8, rank: 0 })), 0.1)
  for (const q of [-1, 1]) {
    const pts = []
    for (let s = R0 + 5; s <= LIP - 14; s += 5) pts.push(at(s, q * 8.05, 0))
    rail(g, pts, { h: 0.95, step: 5, pen: { ...THIN, rank: 1 } })
  }
  for (let s = R0 + 3; s < LIP - 15; s += 10)
    for (const q of [-1, 1]) {
      const p = at(s + 5, q * 8.5)
      w.wall({ x: p[0], z: p[2], w: 0.5, d: 11, y0: p[1] - 1.6, y1: p[1] + 1.4 })
    }
  // what holds it up: lattice trestles, clear of the road below
  for (const o of [27, 41, 88]) {
    const [x, y, z] = at(M.ruler + o, 0),
      h = y - T
    g.at(x, 0, z, 0, () => {
      for (const q of [-1, 1])
        for (const k of [-1.4, 1.4]) {
          beam(g, [q * 7.6, -0.2, k * 1.5], [q * 6.6, h, k], 0.32, 'steel', { edges: 2 })
        }
      for (const k of [-1, 1]) {
        const f = Math.max(1, Math.round(h / 3.2))
        for (let i = 0; i < f; i++) {
          const a = i / f,
            b = (i + 1) / f,
            X = (t) => lerp(7.6, 6.6, t)
          g.line([-X(a), h * a, k * 1.9], [X(b), h * b, k * 1.6], THIN)
          g.line([X(a), h * a, k * 1.9], [-X(b), h * b, k * 1.6], THIN)
          g.line([-X(b), h * b, k * 1.6], [X(b), h * b, k * 1.6], MID)
        }
      }
      g.box(0, h - 0.5, 0, 14.5, 0.5, 3.2, 'steel', { ...F, pen: MID })
    })
    for (const q of [-1, 1]) w.wall({ x: x + q * 7.3, z, w: 1.2, d: 4.6, y0: -1, y1: h - 1 })
  }
}
/** Bridging plates over the gap, and the eraser you land on. */
export function eraser(w) {
  const g = w.s,
    at = (s, d, y = 0) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + y, p.z]
    },
    END = M.ruler + 152
  for (let s = LIP + 0.5; s < LAND; s += 0.62) g.line(at(s, 7.4, 0.05), at(s, -7.4, 0.05), { w: 1.3, rank: 1, over: 0.25 })
  for (const d of [7.4, 2.5, -2.5, -7.4])
    g.path(
      [0, 0.33, 0.66, 1].map((t) => at(lerp(LIP, LAND, t), d, 0.04)),
      { ...OUT, over: 0.5 }
    )
  for (const s of [LIP + 4.5, LIP + 10]) {
    const p = at(s, 0),
      h = p[1] - 0.2
    g.at(p[0], 0, p[2], 0, () => {
      for (const x of [-7, -2.4, 2.4, 7]) g.line([x, 0, 0], [x, h, 0], { ...MID, w: 2, over: 0.4 })
      for (let y = 2; y < h; y += 2) g.line([-7, y, 0], [7, y, 0], { ...THIN, over: 0.5 })
      g.line([-7, 0.2, 0], [7, h * 0.95, 0], THIN)
      g.line([7, 0.2, 0], [-7, h * 0.95, 0], THIN)
    })
  }
  onRoad(w, LIP + 6.2, 0, () => g.text('TEMPORARY WORKS', 0, 0, 0, 1.1, { ...YELLOW, w: 2.2, rank: 0 }))
  const n = 7,
    W = 10.6,
    S = (i) => lerp(LAND - 0.6, END, i / n),
    sl = 4
  for (let i = 0; i < n; i++) {
    const a = S(i),
      b = S(i + 1),
      z = at((a + b) / 2, 0)[2],
      x = 152
    g.at(x, 0, z, 0, () => {
      const L = (s, d, y, k = 0) => {
          const p = at(s, d, 0)
          return [p[0] - x + Math.sign(d) * k, y === null ? p[1] - 0.03 : y, p[2] - z]
        },
        col = i < sl ? (i === 0 || i === sl - 1 ? 'white' : 'teal') : 'rubber'
      for (const q of [-1, 1]) {
        const A = L(a, q * W, null),
          B = L(b, q * W, null),
          C = L(b, q * W, -0.3, 0.5),
          D = L(a, q * W, -0.3, 0.5)
        q < 0 ? g.quad(A, D, C, B, col, { shard: 4 }) : g.quad(D, A, B, C, col, { shard: 4 })
        g.line(A, B, { ...BIG, over: 0.05 })
        if (i < sl) g.line(A, D, i === 0 || i === sl - 1 ? OUT : THIN)
        const e = L(a, q * 9.8, null),
          f = L(b, q * 9.8, null)
        e[1] += 0.05
        f[1] += 0.05
        q < 0 ? g.quad(A, B, f, e, col, F) : g.quad(B, A, e, f, col, F)
      }
    })
    const p = at(b, 0)
    w.wall({ x, z, w: 20.6, d: Math.abs(at(a, 0)[2] - at(b, 0)[2]), y0: -1, y1: p[1] - 0.6 })
  }
  const y = at(LAND, 0)[1]
  g.at(152, 0, at(LAND - 0.6, 0)[2], 0, () => {
    g.quad([-W - 0.5, -0.3, 0], [W + 0.5, -0.3, 0], [W, y - 0.05, 0], [-W, y - 0.05, 0], 'white', { shard: 4 })
    g.path(
      [
        [-W - 0.5, 0, 0.03],
        [-W, y, 0.03],
        [W, y, 0.03],
        [W + 0.5, 0, 0.03]
      ],
      { ...BIG, over: 0.3 }
    )
    for (const s of [-1, 1])
      g.path(
        [
          [s * W, y * 0.75, 0.05],
          [s * (W - 1.2), y * 0.9, 0.05],
          [s * (W - 2.6), y, 0.05]
        ],
        MID
      )
    g.text('SOFT', 0, y * 0.28, 0.1, 2.6, { w: 3.4, rank: 0 })
  })
  for (const q of [-1, 1])
    g.at(152 + q * 10.98, 0, at(LAND + 17, 0)[2], (q * Math.PI) / 2, () => {
      g.text('ERASER', 0, 1.6, 0, 2.7, { w: 3.6, rank: 0, track: 1.4 })
      g.text('ONE SIDE REMOVES ALL. OTHER SIDE UP', 0, 0.6, 0, 0.55, { w: 1.5 })
    })
  onRoad(w, LAND + 15, 0, () => g.at({ sy: 2.4 }, () => g.text('SOFT LANDING', 0, 0, 0, 1.9, { w: 3, rank: 0 })))
  for (let i = 0; i < 26; i++) {
    const q = g.r.sign(),
      s = g.r.range(LAND + 8, END + 16),
      p = at(s, q * g.r.range(11.8, 16))
    g.at(p[0], w.ground(p[0], p[2]), p[2], g.r() * 6, () =>
      g.object({ kind: 'cloth', toss: true, hp: 1, name: 'eraser crumb', drag: 0.005 }, () =>
        g.at({ y: 0.25, roll: 1.4, pitch: g.r() }, () =>
          g.blob(0, 0, 0, g.r.range(0.2, 0.42), g.r.range(0.5, 1.1), g.r.range(0.2, 0.4), 'rubber', {
            rough: 0.35,
            seg: 5,
            leaves: 2,
            curl: 0.2
          })
        )
      )
    )
  }
}
/** Set square standing across the road. Right angle at the origin, B wide, H high, border b, D half its thickness; and what it says in the other two corners. */
export function setSquare(g, B, H, b, D = 0.55, angles = ['60°', '30°']) {
  const L = Math.hypot(B, H),
    q = (B * H) / (B + H + L),
    k = (q - b) / q,
    i0 = [b, b],
    i1 = [b + B * k, b],
    i2 = [b, b + H * k],
    O = [
      [0, 0],
      [B, 0],
      [0, H]
    ],
    I = [i0, i1, i2]
  g.far(() => {
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3,
        a = O[i],
        c = O[j],
        e = I[j],
        f = I[i],
        P = (p, z) => [p[0], p[1], z]
      g.quad(P(a, D), P(c, D), P(e, D), P(f, D), 'white', { shard: 14, tone: 0.32 })
      g.quad(P(c, -D), P(a, -D), P(f, -D), P(e, -D), 'white', { shard: 14, tone: 0.2 })
      g.quad(P(c, D), P(a, D), P(a, -D), P(c, -D), 'white', { shard: 14 })
      g.quad(P(f, D), P(e, D), P(e, -D), P(f, -D), 'white', { shard: 14 })
      for (const z of [D, -D]) {
        g.line(P(a, z), P(c, z), { ...BIG, over: 0.9 })
        g.line(P(f, z), P(e, z), { ...OUT, over: 0.5 })
      }
      g.line(P(f, D), P(f, -D), MID)
      g.line(P(a, D), P(a, -D), MID)
    }
  })
  const u = norm([-B, H, 0]),
    nn = [-u[1], u[0], 0],
    z = D + 0.06,
    tick = (p, d, i) => {
      const l = i % 10 === 0 ? 2 : i % 5 === 0 ? 1.4 : 0.8
      g.line(p, add(p, d, l), { w: i % 5 ? 1 : 1.8, rank: i % 5 ? 2 : 1, over: 0 })
    }
  for (let i = 1; i < L - 1; i++) {
    const p = add([B, 0, z], u, i)
    tick(p, nn, i)
    if (i % 10 === 0) {
      const c = add(p, nn, 2.9)
      g.at({ x: c[0], y: c[1], z, roll: Math.atan2(u[1], u[0]) - Math.PI }, () =>
        g.text(String(i / 10), 0, -0.6, 0, 1.3, { rank: 1, w: 2 })
      )
    }
  }
  for (let i = 1; i < H - 1; i++) {
    tick([0, i, z], [1, 0, 0], i)
    if (i % 10 === 0) g.text(String(i / 10), 2.9, i - 0.6, z, 1.3, { rank: 1, w: 2 })
  }
  const arc = (c, r, a0, a1, t, x, y) => {
      const P = []
      for (let i = 0; i <= 10; i++) {
        const a = lerp(a0, a1, i / 10)
        P.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z])
      }
      g.path(P, { ...YELLOW, w: 1.8, rank: 0, over: 0 })
      g.text(t, x, y, z, 2, { ...YELLOW, w: 2.2, rank: 0 })
    },
    th = Math.atan2(H, B)
  arc([B, 0], 8.5, Math.PI - th, Math.PI, angles[0], B - 11.6, 1.6)
  arc([0, H], 12, -Math.PI / 2, -th, angles[1], 2.6, H - 15)
  g.path(
    [
      [3, 0, z],
      [3, 3, z],
      [0, 3, z]
    ],
    { ...YELLOW, w: 1.8, rank: 0 }
  )
}
/** Vernier calipers over the start line: they are measuring the road. half = half the gap between the jaws. Local +Z faces the oncoming cars. */
export function caliper(g, w, half, text) {
  const y0 = 8.6,
    y1 = 11.4,
    D = 0.7,
    box = (x0, x1, a, b, c = 'white', o = {}) =>
      g.box((x0 + x1) / 2, a, 0, x1 - x0, b - a, D * 2, c, { shard: 5, pen: OUT, base: true, ...o }),
    jaw = (s, flip) => {
      const X = s * half,
        P = [
          [X, y0],
          [X, 0],
          [X + s * 0.8, 0],
          [X + s * 3.4, y0 - 1.6],
          [X + s * 3.4, y0]
        ],
        Q = [
          [X, y1],
          [X, y1 + 5.6],
          [X + s * 0.5, y1 + 5.6],
          [X + s * 2.6, y1 + 1.2],
          [X + s * 2.6, y1]
        ]
      g.extrude(P, -D, D, 'white', { shard: 4, pen: OUT })
      if (!flip) g.extrude(Q, -D * 0.6, D * 0.6, 'white', { shard: 4, pen: MID })
    }
  g.object({ kind: 'metal', hp: Infinity, solid: { x: -half - 1.2, w: 2.2, d: 1.4, h: 6 }, name: 'calipers' }, () => jaw(-1))
  g.object({ kind: 'metal', hp: Infinity, solid: { x: half + 1.2, w: 2.2, d: 1.4, h: 6 }, name: 'calipers' }, () => jaw(1))
  box(-half - 3.4, half + 17, y0, y1)
  box(half - 6.4, half + 3.4, y0 - 0.5, y1 + 0.9, 'steel')
  g.tube(
    [
      [half + 17, y0 + 1.4, 0],
      [half + 23, y0 + 1.4, 0]
    ],
    0.35,
    'white',
    { seg: 6 }
  )
  g.at({ x: half - 1.4, y: y1 + 1.2, z: 0, pitch: Math.PI / 2 }, () =>
    g.lathe(
      [
        [1.1, -0.5],
        [1.1, 0.5]
      ],
      'amber',
      { seg: 12, rings: [0, 1] }
    )
  )
  for (const s of [0, Math.PI])
    g.at(0, 0, 0, s, () => {
      const z = D + 0.05,
        m = s ? -1 : 1
      for (let i = 0; i <= 44; i++) {
        const x = lerp(-half, half + 16, i / 44) * m
        if (m > 0 ? x > half - 6.4 && x < half + 3.4 : -x > half - 6.4 && -x < half + 3.4) continue
        g.line([x, y1, z], [x, y1 - (i % 5 ? 0.6 : 1.1), z], { w: i % 5 ? 1.1 : 1.8, rank: 1, over: 0 })
        if (i % 5 === 0) g.text(String(i / 5), x, y1 - 2.0, z, 0.7, { rank: 1, w: 1.6 })
      }
      for (let i = 0; i <= 10; i++)
        g.line([(half - 5.6 + i * 0.6) * m, y0 - 0.4, z], [(half - 5.6 + i * 0.6) * m, y0 + (i % 5 ? 0.4 : 0.8), z], {
          w: 1.3,
          rank: 1,
          over: 0,
          color: 3
        })
      if (!s) g.at(0, 0, z + 0.3, 0, () => dim(g, -half, half, 5.5, text, { size: 1.1 }))
    })
  g.object({ kind: 'metal', hp: Infinity, solid: false }, () => {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.5
      g.box(x, y0 - 1.15, D, 1.1, 1.1, 0.4, 'slate', { ...F, pen: THIN, tone: 0.3 })
      g.at({ x, y: y0 - 0.6, z: D + 0.22, pitch: Math.PI / 2 }, () =>
        g.material('lamp', () =>
          g.lathe(
            [
              [0.4, 0],
              [0.02, 0.06]
            ],
            'red',
            { seg: 10, rings: [0], pen: { color: 3, w: 1.8 } }
          )
        )
      )
    }
  })
}
/** A pencil sharpener the size of a boiler house, pencil in place. Front (blade) on +Z. */
export function sharpener(g) {
  const W = 9,
    H = 19,
    d0 = 5,
    d1 = 9
  g.object({ kind: 'metal', hp: Infinity, solid: { w: 18, d: 16, h: 12 }, name: 'pencil sharpener' }, () => {
    const P = (x, y) => {
        const t = y / H
        return [x, y, lerp(d0, d1, t)]
      },
      waist = (y) => W - 1.5 * Math.sin(clamp(y / H) * Math.PI),
      ys = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => t * H)
    for (let i = 0; i < 5; i++) {
      const a = ys[i],
        b = ys[i + 1],
        p = waist(a),
        q = waist(b),
        z = -6
      g.quad(P(-p, a), P(p, a), P(q, b), P(-q, b), 'steel', { shard: 6 })
      for (const s of [-1, 1]) {
        const A = P(s * p, a),
          B = P(s * q, b),
          C = [s * q, b, z],
          E = [s * p, a, z]
        s > 0 ? g.quad(A, E, C, B, 'steel', { shard: 6 }) : g.quad(E, A, B, C, 'steel', { shard: 6 })
        g.line(A, B, { ...BIG, over: 0.05 })
        for (let k = 0; k < 4; k++) {
          const y = lerp(a, b, k / 4),
            x = waist(y) * s * 1.01
          g.line([x, y, lerp(d0, d1, y / H)], [x, y, z], THIN)
        }
      }
    }
    g.quad(P(-W, H), P(W, H), [W, H, -6], [-W, H, -6], 'white', { shard: 6 })
    g.path([P(-W, H), P(W, H), [W, H, -6], [-W, H, -6], P(-W, H)], BIG)
    g.line(P(-W, 0.02), P(W, 0.02), OUT)
    const N = norm([0, -(d1 - d0) / H, 1]),
      Q = (x, y, k = 0.35) => add(P(x, y), N, k),
      bl = [Q(-3.8, 2.6), Q(5.6, 2.6), Q(4.4, 15.8), Q(-5, 15.8)]
    g.quad(...bl, 'white', { shard: 6, tone: -0.2 })
    g.path([...bl, bl[0]], { ...BIG, over: 0.2 })
    g.line(Q(5, 2.8, 0.4), Q(3.8, 15.6, 0.4), MID)
    const c = Q(0.2, 9.2, 0.4)
    g.at({ x: c[0], y: c[1], z: c[2], pitch: Math.PI / 2 - Math.atan2(d1 - d0, H) }, () => {
      g.lathe(
        [
          [1.9, 0],
          [1.9, 0.5],
          [1.4, 0.9],
          [0.02, 0.9]
        ],
        'steel',
        { seg: 16, rings: [0, 1, 2], pen: OUT }
      )
      g.line([-1.3, 0.95, -0.6], [1.3, 0.95, 0.6], { w: 4.4, rank: 0, over: 0 })
    })
    g.at(-6.6, 0, d0 + 0.3, 0, () => {
      g.material('window', () => g.quad([-0.8, 0, 0.1], [0.8, 0, 0.1], [0.8, 2.3, 0.1], [-0.8, 2.3, 0.1], 'glow', F))
      g.path(
        [
          [-0.8, 0, 0.15],
          [-0.8, 2.3, 0.15],
          [0.8, 2.3, 0.15],
          [0.8, 0, 0.15]
        ],
        MID
      )
      g.text('BLUNT INSTRUMENTS', 0.1, 2.7, 0.2, 0.32, { color: 1, w: 1.5 })
    })
  })
  // the pencil
  const hex = (r, y) => Array.from({ length: 6 }, (_, i) => polar(r, ((i + 0.5) / 6) * TAU, y)),
    z0 = 1
  g.far(() =>
    g.at(0, 0, z0, 0, () => {
      const a = hex(5, H - 0.5),
        b = hex(5, 60)
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6
        g.quad(a[i], a[j], b[j], b[i], 'amber', { shard: 14, tone: i % 2 ? 0.12 : -0.05 })
        g.line(a[i], b[i], { ...BIG, over: 0.1 })
      }
      g.path([...b, b[0]], OUT)
      g.lathe(
        [
          [4.7, 60],
          [4.7, 68]
        ],
        'steel',
        { seg: 16, rings: [0, 1], pen: OUT }
      )
      for (const y of [61.4, 62.6, 65.4, 66.6]) g.circle([0, y, 0], 4.74, { seg: 16, ...MID, rank: 0 })
      g.lathe(
        [
          [4.5, 68],
          [4.6, 73],
          [3.6, 75],
          [0.02, 75.6]
        ],
        'rubber',
        { seg: 16, rings: [1], pen: OUT }
      )
    })
  )
  g.at({ x: 0, y: H + 4, z: z0 + 4.45, roll: Math.PI / 2 }, () =>
    g.text('2B OR NOT 2B', 0, -1.2, 0, 2.6, { align: 'l', w: 3.4, rank: 0, track: 1.2 })
  )
  g.hatch([-5, H + 0.02, z0 + 7], [5, H + 0.02, z0 + 7], [5, H + 0.02, z0 + 4.6], [-5, H + 0.02, z0 + 4.6], { gap: 0.6, rank: 1 })
  // one long shaving
  g.object({ kind: 'wood', hp: 4, name: 'pencil shaving', drag: 0.06, solid: { x: 10, z: 10, w: 7, d: 7, h: 5 } }, () => {
    const turns = 1.85,
      f = (u, v) => {
        const a = -u * TAU * turns - 2.2,
          zig = 0.45 * Math.abs(Math.sin(u * turns * TAU * 1.5)),
          r = lerp(0.7, 2.5, u) + v * (lerp(1.7, 2.5, u) - zig * v)
        return [10.4 + Math.sin(a) * r, Math.max(0.06, 4.3 + Math.cos(a) * r), 9 + u * 3.4 + v * 1.3]
      },
      E = (v, k) =>
        Array.from({ length: 49 }, (_, i) => {
          const p = f(i / 48, v)
          return [p[0], p[1], p[2] + k]
        })
    g.sheet(f, 48, 1, 'wood', { lu: [0, 1], lv: [], tone: -0.05, pen: MID })
    g.path(E(1, 0.04), { ...OUT, over: 0 })
    g.path(E(0, 0.04), { ...MID, over: 0 })
    g.path(E(0.9, 0.06), { ...MID, color: 2, w: 2.6, over: 0 })
    for (let i = 0; i <= 33; i++) {
      const a = f(i / 33, 0.05),
        b = f(i / 33, 0.86)
      a[2] += 0.05
      b[2] += 0.05
      g.line(a, b, { ...THIN, over: 0 })
    }
  })
}
/** French curve on its end: clear plastic, so nothing but edges. h tall. */
export function frenchCurve(g, h) {
  const k = h / 26,
    spline = (P, n = 4) => {
      const o = [],
        m = P.length
      for (let i = 0; i < m; i++) {
        const [a, b, c, d] = [P[(i + m - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]]
        for (let j = 0; j < n; j++) {
          const t = j / n,
            q = (u) =>
              0.5 *
              (2 * b[u] +
                (c[u] - a[u]) * t +
                (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t +
                (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t * t * t)
          o.push([q(0) * k, q(1) * k])
        }
      }
      return o
    }
  const A = spline([
      [0, 0],
      [3, -0.2],
      [6, 0.8],
      [8, 3],
      [8.6, 6],
      [7.6, 9],
      [5.4, 11.4],
      [4.2, 14],
      [4.6, 17],
      [6.2, 19.4],
      [7, 22],
      [6.2, 24.6],
      [4, 26],
      [1.6, 25.4],
      [0.2, 23.2],
      [-0.2, 20],
      [0.6, 16],
      [1, 12],
      [0, 8],
      [-1.6, 5],
      [-2, 2.2]
    ]),
    B = spline([
      [2, 3],
      [4, 2],
      [6, 3.6],
      [6.4, 6.4],
      [5, 8.6],
      [3.6, 7.6],
      [2.4, 5.4]
    ]),
    C = spline([
      [2.2, 20],
      [3.4, 18.6],
      [4.8, 20.4],
      [5, 22.6],
      [3.6, 24],
      [2.2, 22.6]
    ]),
    L = (P, z, o) =>
      g.path(
        [...P, P[0]].map(([x, y]) => [x, y, z]),
        { over: 0, ...o }
      )
  g.far(() => {
    L(A, 0.35, { w: 2.6, rank: 0 })
    L(B, 0.35, { w: 2, rank: 0 })
    L(C, 0.35, { w: 2, rank: 0 })
  })
  L(A, -0.35, { w: 1.3, rank: 1 })
  L(B, -0.35, { w: 1.1, rank: 1 })
  L(C, -0.35, { w: 1.1, rank: 1 })
  for (let i = 0; i < A.length; i += 3) g.line([...A[i], 0.35], [...A[i], -0.35], { ...THIN, over: 0 })
  g.text('NO. 26', 4.1 * k, 12.2 * k, 0.4, 1.1 * k, { rank: 1, w: 2 })
}
/** Crumpled drawing. Light, and it rolls. */
export const crumple = (g, q) =>
  g.object({ kind: 'paper', toss: true, name: 'revision', hp: 1, drag: 0.004, solid: 'round', score: 15 }, () => {
    g.at({ y: q * 0.9, pitch: g.r() * 3, roll: g.r() * 3 }, () => {
      g.blob(0, 0, 0, q, q * 0.92, q * 0.96, 'white', { rough: 0.5, seg: 7, freq: 2.6, tone: -0.05 })
      for (let k = 0; k < 7; k++) {
        const a = g.r() * TAU,
          b = 0.5 + g.r() * 2,
          P = []
        let u = a,
          v = b
        for (let i = 0; i < 4; i++) {
          P.push([Math.sin(v) * Math.sin(u) * q * 1.03, Math.cos(v) * q * 0.97, Math.sin(v) * Math.cos(u) * q * 1.0])
          u += g.r.range(-0.7, 0.7)
          v += g.r.range(-0.5, 0.5)
        }
        g.path(P, { ...(k < 3 ? OUT : MID), over: 0.02 })
      }
    })
  })
/** Wire waste-paper basket, nine metres high and overflowing. */
export function basket(w, x, z) {
  const g = w.s,
    H = 9.6,
    a0 = 3.5,
    a1 = 5,
    rad = (y) => lerp(a0, a1, y / H)
  w.wall({ x, z, r: 4, y0: -1, y1: 4 })
  g.at(x, 0, z, 0, () => {
    g.lathe(
      [
        [a0, 0],
        [a0 * 1.02, 0.5]
      ],
      'steel',
      { seg: 16, rings: [0, 1], pen: OUT }
    )
    for (const [y, p] of [
      [H, BIG],
      [H - 0.35, OUT],
      [H * 0.5, MID]
    ])
      g.circle([0, y, 0], rad(y), { seg: 22, ...p, over: 0.05 })
    const n = 26,
      on = (i, y, s) => polar(rad(y), (i / n) * TAU + s * (y / H) * 1.15, y)
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1])
        g.path(
          [0.3, H * 0.34, H * 0.68, H].map((y) => on(i, y, s)),
          { ...THIN, rank: 1, w: 1.3, over: 0 }
        )
    for (const [u, v, y, q] of [
      [-1.6, 0.6, H - 1.2, 2],
      [1.5, -0.4, H - 0.9, 2.2],
      [0.2, 1.4, H - 0.6, 1.8],
      [0.3, -1.9, H + 0.4, 1.9],
      [-0.3, 0.4, H + 1.1, 1.7],
      [0.8, 0.8, 1.2, 2.1],
      [-1.2, -0.6, 1.4, 2],
      [0.2, 0.2, 4, 2.2]
    ])
      g.at(u, y, v, 0, () => crumple(g, q))
  })
}
