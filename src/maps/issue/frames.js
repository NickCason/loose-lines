// The sheets the panels are printed on, the frames round them, and the paper you burst through to get from one to the next.
// A sheet is one side of a panel, standing up: printed inside, blank behind. Where the road goes out there is a hole in it with a frame, and in the frame hangs a picture of what comes next.
import { STUFF } from '../../ink/dots.js'
import { black, caption, rect } from './brush.js'
import { LOOKS } from './looks.js'
import { M } from './road.js'
import { PANELS, RECTS, TALL } from './page.js'
import { PREVIEW } from './previews.js'

export const HALF = 11.5, // half the width of a frame, and its height
  HIGH = 12
/** Where the road leaves a panel, where it comes into the next, and what is written over the way out */
export const GATES = [
  { out: M.fold1, into: M.quay, from: 'bank', to: 'harbour', says: ['MEANWHILE, AT THE HARBOUR...'] },
  { out: M.gap2, into: M.hall, from: 'harbour', to: 'museum', says: ['THAT NIGHT, AT THE MUSEUM...'] },
  { out: M.gap3, into: M.foot, from: 'museum', to: 'volcano', says: ['ELSEWHERE, SOMEBODY IS HOME...'] },
  { out: M.fold2, into: M.space, from: 'volcano', to: 'space', says: ['SOMEWHAT HIGHER UP...'] },
  { out: M.gap5, into: M.roof, from: 'space', to: 'roofs', says: ['BACK DOWN, ON THE ROOFTOPS...'] },
  { out: M.gap6, into: M.corner0, from: 'roofs', to: 'bank', says: ['NEXT MORNING, AT THE BANK...'] }
]
/** The four sides of a panel: where the middle of its foot is, which way it faces, how long it is. For whoever looks at it from inside, +X is to the right and +Z comes toward him. */
export function side(id, which) {
  const [x0, z0, x1, z1] = RECTS[PANELS.findIndex((p) => p.id === id)]
  return {
    top: { x: (x0 + x1) / 2, z: z1, yaw: Math.PI, long: x1 - x0 },
    bottom: { x: (x0 + x1) / 2, z: z0, yaw: 0, long: x1 - x0 },
    right: { x: x0, z: (z0 + z1) / 2, yaw: Math.PI / 2, long: z1 - z0 },
    left: { x: x1, z: (z0 + z1) / 2, yaw: -Math.PI / 2, long: z1 - z0 }
  }[which]
}
/** The part of polygon P where f(x, y) is not negative */
const half = (P, f) =>
  P.flatMap((p, i) => {
    const q = P[(i + 1) % P.length],
      a = f(p[0], p[1]),
      b = f(q[0], q[1]),
      out = a >= 0 ? [p] : []
    if (a >= 0 !== b >= 0) out.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b)))
    return out
  })
/** Draw on the inside of a sheet: fn(g, half its length, free, cut). free(x0, x1): is there no frame between these two? cut(P): what is left of a convex shape round the frames. What is painted in front of a frame would hang in the air as soon as it is open. */
export function paint(w, id, which, fn, z = 0.25) {
  const s = side(id, which),
    g = w.s,
    c = Math.cos(s.yaw),
    n = Math.sin(s.yaw),
    gaps = GATES.flatMap((e) => (e.from === id ? [e.out] : e.to === id ? [e.into] : []))
      .map((m) => w.road.at(m, 0, {}))
      .filter((p) => Math.abs((p.x - s.x) * n + (p.z - s.z) * c) < 3)
      .map((p) => ({ x: (p.x - s.x) * c - (p.z - s.z) * n, y: p.y + HIGH })),
    free = (a, b) => gaps.every(({ x }) => b < x - HALF - 1 || a > x + HALF + 1),
    cut = (P) =>
      gaps
        .reduce(
          (L, e) =>
            L.flatMap((Q) => {
              const mid = half(
                half(Q, (x) => x - e.x + HALF),
                (x) => e.x + HALF - x
              )
              return [half(Q, (x) => e.x - HALF - x), half(Q, (x) => x - e.x - HALF), half(mid, (_, y) => y - e.y)]
            }),
          [P]
        )
        .filter((Q) => Q.length > 2)
  g.at({ x: s.x + n * z, y: 0, z: s.z + c * z, yaw: s.yaw }, () => g.material(STUFF.scene, () => fn(g, s.long / 2, free, cut)))
}
/** Holes that a car can tear in a sheet: [panel, side, metres from its middle, half width]. The four short cuts go through these. */
export const TORN = []

/** What is left of polygon P inside the triangle A B C (both counter-clockwise). */
function clip(P, T) {
  for (let i = 0; i < 3 && P.length; i++) {
    const a = T[i],
      b = T[(i + 1) % 3],
      out = [],
      e = ([x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
    for (let k = 0; k < P.length; k++) {
      const p = P[k],
        q = P[(k + 1) % P.length],
        s = e(p),
        t = e(q)
      if (s >= 0) out.push(p)
      if (s >= 0 !== t >= 0) out.push([p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)])
    }
    P = out
  }
  return P
}
const area = (P) => P.reduce((a, p, i) => a + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) / 2
const inside = (p, T) => T.every((a, i) => ((b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]))(T[(i + 1) % 3]) >= -0.02)

/** The picture in the frame, cut into flaps that hang from the frame by their outer edge. A car that comes through throws them open; two seconds later they have swung shut. */
function paper(w, gate) {
  const g = w.s,
    p = w.road.at(gate.out, 0, {}),
    c = [0.2, 3.6],
    H = HALF - 0.2,
    T = HIGH - 0.2,
    rim = [
      [-H, -0.6],
      [-3.6, -0.6],
      [4.2, -0.6],
      [H, -0.6],
      [H, 5],
      [H, T],
      [2.5, T],
      [-5, T],
      [-H, T],
      [-H, 4.4]
    ],
    art = PREVIEW[gate.to](g.r),
    beyond = w.road.at(gate.out + 10.4, 0, {})
  w.cue('into ' + gate.to, { x: beyond.x, z: beyond.z, y: beyond.y, r: 11.6, speed: 4, again: 4, sound: 'burst' }) // only yours is heard
  // seen by whoever drives at it: +X is to the right, +Z comes toward him
  g.at({ x: p.x, y: p.y, z: p.z, yaw: p.yaw + Math.PI }, () => {
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length],
        tri = [c, a, b],
        id = g.object({ kind: 'paper', moving: true, solid: false, detail: 0, name: 'PAGE' }, () => {
          const cut = (P, z, color, m) => {
            const Q = clip(area(P) < 0 ? [...P].reverse() : P, tri)
            if (Q.length < 3 || Math.abs(area(Q)) < 0.01) return
            g.material(m, () =>
              g.face(
                Q.map(([x, y]) => [x, y, z]),
                color,
                { shard: 9 }
              )
            )
          }
          cut(
            [
              [-20, -2],
              [20, -2],
              [20, 20],
              [-20, 20]
            ],
            0,
            LOOKS[gate.to].sky[0],
            STUFF.scene
          )
          g.material(STUFF.card, () =>
            g.face(
              [c, b, a].map(([x, y]) => [x, y, -0.05]),
              0xffffff,
              { shard: 9 }
            )
          )
          art.forEach(({ P, color, ink, w: pen, line }, k) => {
            const z = 0.04 + k * 0.025
            if (P) cut(P, z, color, ink ? STUFF.black : STUFF.scene)
            const L = line || (pen ? [...P, P[0]] : null)
            if (!L) return
            for (let j = 1; j < L.length; j++) {
              const n = Math.max(1, Math.round(Math.hypot(L[j][0] - L[j - 1][0], L[j][1] - L[j - 1][1]) / 1.4))
              for (let q = 0; q < n; q++) {
                const at = (t) => [L[j - 1][0] + (L[j][0] - L[j - 1][0]) * t, L[j - 1][1] + (L[j][1] - L[j - 1][1]) * t],
                  m = at((q + 0.5) / n)
                if (inside(m, tri))
                  g.line([...at(q / n), z + 0.03], [...at((q + 1) / n), z + 0.03], { w: pen || 2.4, rank: 0, over: 0.03, wob: 0.2 })
              }
            }
          })
        }),
        m = g.xf([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]),
        u = g.xf([b[0], b[1], 0]),
        v = g.xf([a[0], a[1], 0]),
        l = Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])
      w.mover(id, 'flap', {
        pivot: m,
        range: 130,
        p: { n: [(u[0] - v[0]) / l, (u[1] - v[1]) / l, (u[2] - v[2]) / l], a: 1.75 + g.r() * 0.7, k: g.r() },
        trigger: { x: beyond.x, z: beyond.z, y: beyond.y, r: 11.6, speed: 4, again: 2.6, any: true }
      })
    }
  })
}

export function sheets(w) {
  const g = w.s,
    q = {},
    holes = GATES.flatMap((e) => [
      { id: e.from, s: e.out },
      { id: e.to, s: e.into }
    ]).map((e) => ({ ...e, ...(({ x, y, z, yaw }) => ({ x, y, z, yaw }))(w.road.at(e.s, 0, q)) }))
  for (const p of PANELS) {
    const look = LOOKS[p.id],
      open = p.id === 'space' // outer space has walls for whoever looks in from next door. Whoever is there sees none (src/ink/dots.js), and may fall off
    for (const which of ['top', 'right', 'bottom', 'left']) {
      const S = side(p.id, which),
        L = S.long / 2
      g.at(S.x, 0, S.z, S.yaw, () => {
        const c = Math.cos(S.yaw),
          s = Math.sin(S.yaw),
          here = holes
            .filter((h) => h.id === p.id)
            .map((h) => ({ x: (h.x - S.x) * c - (h.z - S.z) * s, off: Math.abs((h.x - S.x) * s + (h.z - S.z) * c), y: h.y }))
            .filter((h) => h.off < 3 && Math.abs(h.x) < L),
          tears = TORN.filter((t) => t[0] === p.id && t[1] === which).map(([, , x, half]) => ({ x, half })),
          sheet = (x0, x1, y0, y1, o) => {
            if (x1 - x0 < 0.01) return
            g.material(STUFF.sky, () =>
              g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], look.sky[1], { shard: 13, both: true, ...o })
            )
          },
          /** thin enough to drive through */ soft = (x0, x1, y1) =>
            g.at(0, 0, 0, 0, () =>
              g.object(
                {
                  kind: 'paper',
                  hp: 2,
                  drag: 0.03,
                  moving: true,
                  detail: 0,
                  name: 'PAGE',
                  solid: { x: (x0 + x1) / 2, z: 0, w: x1 - x0, d: 0.3, y: 0, h: y1 }
                },
                () => sheet(x0, x1, -1.5, y1, { shard: 1.5 })
              )
            ),
          hard = (x0, x1) => {
            if (open || x1 - x0 < 0.5) return
            const m = g.xf([(x0 + x1) / 2, 0, 0])
            w.wall({ x: m[0], z: m[2], w: x1 - x0, d: 0.5, yaw: S.yaw, y0: -20, y1: 40 })
          }
        const cuts = [
          ...here.map((h) => ({ x0: h.x - HALF, x1: h.x + HALF, gate: h })),
          ...(open ? [] : here).flatMap((h) => [
            { x0: Math.max(-L, h.x - HALF - 8), x1: h.x - HALF, soft: h.y + HIGH },
            { x0: h.x + HALF, x1: Math.min(L, h.x + HALF + 8), soft: h.y + HIGH }
          ]),
          ...tears.map((t) => ({ x0: t.x - t.half, x1: t.x + t.half, soft: 9 }))
        ].sort((a, b) => a.x0 - b.x0)
        let x = -L
        for (const k of cuts) {
          sheet(x, k.x0, -20, TALL)
          hard(x, k.x0)
          if (k.gate) {
            sheet(k.x0, k.x1, k.gate.y + HIGH, TALL)
            sheet(k.x0, k.x1, -20, k.gate.y - 1.2)
          } else {
            sheet(k.x0, k.x1, k.soft, TALL)
            sheet(k.x0, k.x1, -20, -1.4)
            soft(k.x0, k.x1, k.soft)
          }
          x = k.x1
        }
        sheet(x, L, -20, TALL)
        hard(x, L)
        if (open) return
        black(g, () => {
          for (const q of [1, -1])
            g.at(0, 0, 0, q > 0 ? 0 : Math.PI, () => {
              rect(g, -L, TALL - 0.9, L, TALL, 0.1, 0)
              rect(g, -L, -2, -L + 0.8, TALL, 0.1, 0)
              rect(g, L - 0.8, -2, L, TALL, 0.1, 0)
            })
        })
      })
    }
  }
  for (const e of GATES) {
    for (const s of [e.out, e.into]) frame(w, s, s === e.out ? e : null)
    paper(w, e)
  }
}
/** Four fat strokes round the hole, and over the way out a caption. */
function frame(w, s, gate) {
  const g = w.s,
    p = w.road.at(s, 0, {})
  g.at({ x: p.x, y: p.y, z: p.z, yaw: p.yaw + Math.PI }, () => {
    black(g, () => {
      for (const q of [-1, 1]) g.box(q * (HALF + 0.35), -3, 0, 1.1, HIGH + 3.7, 0.9, 0, { lines: false, shard: 9 })
      g.box(0, HIGH, 0, HALF * 2 + 1.8, 1, 0.9, 0, { lines: false, shard: 9 })
    })
    for (const q of [-1, 1]) {
      const m = g.xf([q * (HALF + 0.35), 0, 0])
      w.wall({ x: m[0], z: m[2], r: 0.6, y0: p.y - 6, y1: p.y + 14 })
    }
    if (gate) g.at({ x: -HALF + 9.2, y: HIGH - 0.6, z: 0.8, roll: 0.02 }, () => caption(g, gate.says, 1))
  })
}
