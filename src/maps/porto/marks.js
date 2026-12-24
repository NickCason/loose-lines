// The landmarks: pencil lighthouse, cat, church and leaning tower, fountain, festival arch, market halls. Not to scale, on purpose.
import { TAU } from '../../core/math.js'
import { arc, door, frame, pane, rect, tiles } from './parts.js'
import { SEA } from './land.js'
const ONE = { shard: 9 },
  X = [1, 0, 0],
  ring = (n, R, a0 = 0) =>
    [...Array(n).keys()].map((i) => {
      const a = a0 + (i / n) * TAU
      return [Math.sin(a) * R, Math.cos(a) * R]
    })
/** World direction of a local vector v at local point p. */
export const dir = (g, p, v) => {
  const a = g.xf(p),
    b = g.xf([p[0] + v[0], p[1] + v[1], p[2] + v[2]]),
    l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]
}
export const disc = (g, x, y, z, R, c, n = 6) => {
  const P = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    P.push([x + Math.cos(a) * R, y + Math.sin(a) * R, z])
  }
  g.face(P, c, { shard: 99, both: true })
}

/**
 * A lighthouse that is a pencil. Its shaft, its point and its light are three things: on the last lap the point comes off (hunt.js).
 * Returns where things are: foot, neck (middle of the end of the shaft), tip, and middle(h), the middle of the shaft h metres up; and two things for plan.js to fill in: about which axis it sways, and where the point lands.
 */
export function lighthouse(w, r, x, z, yaw, scale) {
  const g = w.s,
    R = 5,
    top = 43,
    bands = 7,
    V = ring(6, R, Math.PI / 6),
    bent = { h: 50, lean: [-6, 2], twist: 0.12, taper: -0.06 },
    part = (name, fn) => g.object({ kind: 'wood', hp: Infinity, solid: false, moving: true, name, detail: 0 }, fn),
    /** The core of the pencil, as you see it where it has broken. */
    broken = (y, up) => {
      const P = V.map(([a, b]) => [a * 0.99, y, b * 0.99])
      g.face(up ? P : P.reverse(), 'plank', { shard: 3 })
      for (const [q, c] of [
        [1.5, 'iron'],
        [0.7, 'dark']
      ]) {
        const D = ring(9, q).map(([a, b]) => [a, y + (up ? 0.05 : -0.05) * (q > 1 ? 1 : 1.6), b])
        g.face(up ? D : D.reverse(), c, { shard: 9 })
      }
      for (let i = 0; i < 9; i++) {
        const a = r() * TAU,
          k = r.range(1.7, 2.6),
          m = r.range(3, 4.4),
          h = y + (up ? 0.06 : -0.06)
        g.line([Math.sin(a) * k, h, Math.cos(a) * k], [Math.sin(a + 0.1) * m, h, Math.cos(a + 0.1) * m], { w: 1.6, rank: 0 })
      }
    },
    out = w.s.at({ x, y: SEA, z, yaw, scale }, () =>
      g.wonk(bent, () => {
        const here = g.T,
          foot = [x, SEA, z],
          neck = g.xf([0, top, 0]),
          tip = g.xf([0, top + 17.4, 0]),
          sway = { n: [1, 0, 0] },
          middle = (h) => {
            const now = g.T
            g.T = here
            const p = g.xf([0, h / scale, 0])
            g.T = now
            return p
          },
          lands = { neck, tip, end: neck, lead: tip, high: 30 }
        g.tone(-0.27, () => {
          const shaft = part('FARO', () => {
            for (let k = 0; k < 6; k++) {
              const a = V[k],
                b = V[(k + 1) % 6]
              for (let i = 0; i < bands; i++) {
                const y0 = i ? (i * top) / bands : -5,
                  y1 = ((i + 1) * top) / bands,
                  c = i % 2 ? 'white' : 'red'
                g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], c, { shard: 3.4 })
                g.line([a[0], y1, a[1]], [b[0], y1, b[1]], { w: 1.4, rank: 0 })
              }
              g.line([a[0], -1, a[1]], [a[0], top, a[1]], { w: 2.4, rank: 0, dbl: 0.9 })
            }
            broken(top, true)
            for (const [y, q] of [
              [12, 1],
              [24, -1],
              [36, 1]
            ])
              g.at(0, 0, 0, (q * Math.PI) / 3, () => pane(g, r, 0, y, 1.3, 2.2, R * 0.866 + 0.05, { arch: true, round: 'cream', rank: 0 }))
            door(g, r, 0, 2.2, R * 0.866 + 0.06, 'green', { w: 1.5, h: 2.6 })
            g.lathe(
              [
                [R + 0.1, top - 2.2],
                [R + 1.5, top - 1.9],
                [R + 1.5, top - 1.6],
                [R, top - 1.6]
              ],
              'white',
              { seg: 12, rings: [1, 2] }
            )
            for (let i = 0; i < 24; i++) {
              const a = (i / 24) * TAU
              g.line([Math.sin(a) * 6.4, top - 1.6, Math.cos(a) * 6.4], [Math.sin(a) * 6.4, top - 0.2, Math.cos(a) * 6.4], {
                w: 1,
                rank: 0
              })
            }
            g.circle([0, top - 0.2, 0], 6.4, { seg: 24, w: 1.5, rank: 0 })
            g.at({ x: 0.95, y: 5.4, z: R * 0.866 + 0.12, roll: Math.PI / 2 }, () =>
              g.text('2B O NON 2B', 0, -0.4, 0, 2.7, { align: 'l', w: 3.2, rank: 0, dbl: 0.5 })
            )
          })
          w.mover(shaft, 'shaft', { pivot: foot, always: true, p: sway })
        })
        const point = part('PUNTA', () => {
          g.tone(-0.27, () => {
            for (let k = 0; k < 6; k++) {
              const a = V[k],
                b = V[(k + 1) % 6],
                P = [[b[0], top, b[1]]],
                n = 6
              for (let i = 0; i <= n; i++) {
                const t = i / n,
                  m = 1 - (2 * t - 1) ** 2
                P.push([b[0] + (a[0] - b[0]) * t, top + 0.1 + m * 2, b[1] + (a[1] - b[1]) * t])
              }
              P.push([a[0], top, a[1]])
              g.face(P.reverse(), 'red', { shard: 4 })
              g.path(P, { w: 1.8, rank: 0 })
            }
            // sharpened: a cone, but where the six flat sides are nearer to the middle than the cone, the paint is still there
            const cone = (y) => (y < 5.6 ? R - (y / 5.6) * R * 0.36 : R * 0.64 - ((y - 5.6) / 6.8) * (R * 0.64 - 1.3)),
              side = (a) => (R * 0.866) / Math.cos(((a + TAU / 12) % (TAU / 6)) - TAU / 12)
            g.sheet(
              (u, v) => {
                const a = u * TAU,
                  y = v * 5.6,
                  q = Math.min(cone(y), side(a) - 0.03)
                return [Math.sin(a) * q, top + y, Math.cos(a) * q]
              },
              24,
              3,
              'plank',
              { both: false, lu: [], lv: [], tone: -0.05 }
            )
            g.lathe(
              [
                [cone(5.6), top + 5.6],
                [1.3, top + 12.4]
              ],
              'plank',
              { seg: 14, rings: [1], sides: 9, pen: { w: 1.3, rank: 0 }, tone: -0.05 }
            )
            g.lathe(
              [
                [1.3, top + 12.4],
                [0.85, top + 14.6],
                [0, top + 17.4]
              ],
              'iron',
              { seg: 8, rings: [0], sides: 4, tone: 0.3, pen: { w: 2.4, rank: 0 } }
            )
            broken(top, false)
          })
        })
        w.mover(point, 'point', { pivot: neck, always: true, p: lands })
        const c = [0, top + 15, 0],
          light = part('FASCIO', () => {
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * TAU + 0.2,
                q = 3.2 + r() * 0.8,
                l = 2.4 + r() * 2.4
              g.line([Math.cos(a) * q, top + 16 + Math.sin(a) * q, 0], [Math.cos(a) * (q + l), top + 16 + Math.sin(a) * (q + l), 0], {
                color: 3,
                w: 4,
                rank: 0
              })
            }
            for (const q of [1, -1]) {
              g.material('lamp', () =>
                g.face(
                  [
                    [q * 2.6, c[1], -0.3],
                    [q * 66, c[1] - 7, -4.6],
                    [q * 66, c[1] - 7, 4.6],
                    [q * 2.6, c[1], 0.3]
                  ],
                  0xfff0b0,
                  { shard: 90, both: true, tone: -0.57 }
                )
              )
              for (let k = -2; k <= 2; k++)
                g.line([q * 2.6, c[1] + 0.1, k * 0.12], [q * (62 + r() * 8), c[1] - 6.6, k * 2.1], {
                  color: 3,
                  w: 3,
                  rank: 0,
                  wob: 1.4
                })
            }
          })
        w.mover(light, 'beam', { pivot: g.xf(c), always: true })
        return { foot, neck, tip, middle, sway, lands }
      })
    )
  w.s.at(x, SEA + 0.05, z, 0, (g) =>
    g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'ONDE' }, () => {
      for (let i = 0; i < 5; i++) {
        const R = 9.4 + i * 2.2,
          a0 = r() * 6
        g.circle([0, 0.04, 0], R, { a0, a1: a0 + 4.6 - i * 0.3, seg: 16, w: 2 - i * 0.2, rank: 0, wob: 1.6 })
      }
      for (let i = 0; i < 9; i++) {
        const a = r() * TAU,
          R = r.range(8, 11)
        g.blob(Math.sin(a) * R, 0.1, Math.cos(a) * R, r.range(0.8, 2), r.range(0.6, 1.6), r.range(0.8, 1.8), 'slate', {
          seg: 6,
          rough: 0.5,
          leaves: 1
        })
      }
    })
  )
  return out
}
/** The mole: a kinked stone causeway from a to b. */
export function mole(w, r, pts) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i],
      [x1, z1] = pts[i + 1],
      L = Math.hypot(x1 - x0, z1 - z0),
      yaw = Math.atan2(x1 - x0, z1 - z0)
    w.s.at((x0 + x1) / 2, 0, (z0 + z1) / 2, yaw, (g) => {
      g.object({ kind: 'stone', hp: Infinity, name: 'MOLO' }, () => {
        g.box(0, -3, 0, 7, 3.45, L + 1, 'stone', { shard: 3, top: 'cream2', pen: { w: 2, rank: 0, dbl: 0.5 } })
        for (const q of [-1, 1]) g.box(q * 3.2, 0.45, 0, 0.7, 0.75, L + 0.4, 'stone', { shard: 5, pen: { w: 1.6, rank: 0 } })
        for (let k = 0; k < L / 1.5; k++) {
          const y = -0.4 - (k % 3) * 0.5,
            z = -L / 2 + r() * L
          for (const q of [-1, 1])
            g.line([q * 3.52, y, z], [q * 3.52, y + r.range(-0.05, 0.05), z + r.range(0.7, 1.8)], { rank: 1, w: 1.1, over: 0 })
        }
      })
      for (let k = 0; k < L / 3.4; k++)
        for (const q of [-1, 1])
          if (r.chance(0.7))
            g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'SCOGLIO' }, () =>
              g.blob(
                q * r.range(4, 5.4),
                SEA + 0.1,
                -L / 2 + (k + r()) * 3.4,
                r.range(0.9, 1.7),
                r.range(0.7, 1.5),
                r.range(0.9, 1.7),
                r.pick(['slate', 'stone']),
                { seg: 5, rough: 0.55, leaves: 1, curl: 0.5 }
              )
            )
    })
  }
}
export function church(w, r, x, z, yaw) {
  const P = [-10.5, -6.6, -2.9, 2.9, 6.6, 10.5]
  w.stand(
    x,
    z,
    yaw,
    (g) =>
      g.wonk({ h: 19, bulge: 0.13, lean: [0.8, 1.6], taper: -0.05, twist: -0.04 }, () => {
        const low = [],
          up = [],
          pil = (a, y0, y1) => {
            rect(g, a - 0.42, y0, a + 0.42, y1, 0.32, 'cream', { shard: 3, tone: -0.06 })
            for (const q of [-0.42, 0.42]) g.line([a + q, y0, 0.34], [a + q, y1, 0.34], { w: 1.7, rank: 0, dbl: 0.5 })
            rect(g, a - 0.6, y1 - 0.5, a + 0.6, y1, 0.42, 'white', ONE)
            g.path(frame(a - 0.6, y1 - 0.5, a + 0.6, y1, 0.44), { closed: true, w: 1.3, rank: 1 })
            g.path(
              [
                [a - 0.5, y1 - 0.1, 0.46],
                [a - 0.3, y1 - 0.4, 0.46],
                [a, y1 - 0.15, 0.46],
                [a + 0.3, y1 - 0.4, 0.46],
                [a + 0.5, y1 - 0.1, 0.46]
              ],
              { w: 1.1, rank: 2 }
            )
            rect(g, a - 0.55, y0, a + 0.55, y0 + 0.6, 0.4, 'stone', ONE)
            g.line([a - 0.55, y0 + 0.6, 0.42], [a + 0.55, y0 + 0.6, 0.42], { w: 1.2, rank: 1 })
          },
          corn = (a, b, y, h = 0.7, d = 0.8) => {
            g.box((a + b) / 2, y, d / 2 - 0.1, b - a, h, d, 'cream', { skip: 'z-', shard: 4, pen: { w: 1.8, rank: 0, dbl: 0.4 } })
            g.line([a, y + h * 0.5, d - 0.08], [b, y + h * 0.5, d - 0.08], { w: 1.1, rank: 1 })
            for (let i = 0; i < (b - a) / 0.5; i++)
              g.line([a + i * 0.5 + 0.1, y, d - 0.08], [a + i * 0.5 + 0.1, y + h * 0.4, d - 0.08], { rank: 2, w: 1, over: 0 })
          }
        for (let i = 0; i < 5; i++) {
          const a = P[i],
            b = P[i + 1],
            m = (a + b) / 2,
            c = i === 2
          low[i] = g.object(
            { kind: 'stone', hp: 13, drag: 0.2, name: 'DUOMO DI SAN STORTO', score: 200, solid: { w: b - a, d: 2.4, x: m, z: -1.2, h: 9 } },
            () => {
              rect(g, a, -1, b, 9, 0, 'rose', { shard: 2.3 })
              if (!i) {
                g.quad([a, -1, -3], [a, -1, 0], [a, 9, 0], [a, 9, -3], 'rose', { shard: 4 })
                g.line([a, 0, 0], [a, 9, 0], { w: 2.4, rank: 0, dbl: 0.8 })
              }
              if (i === 4) g.quad([b, -1, 0], [b, -1, -3], [b, 9, -3], [b, 9, 0], 'rose', { shard: 4 })
              pil(i < 2 ? a + 0.5 : i > 2 ? b - 0.5 : -2.5, 0, 8.2)
              if (c) pil(2.5, 0, 8.2)
              corn(a, b, 8.3, 0.8, 1)
              if (c) {
                door(g, r, 0, 0.3, 0.1, 'green', { w: 1.05, h: 1.75, step: false })
                const F = [
                  [-2, 0.1],
                  [-2, 5],
                  [-1.2, 6.1],
                  [0, 6.5],
                  [1.2, 6.1],
                  [2, 5],
                  [2, 0.1]
                ]
                g.path(
                  F.map(([p, q]) => [p, q, 0.36]),
                  { w: 2.4, rank: 0, dbl: 0.8 }
                )
                for (const q of [-1, 1]) {
                  g.box(q * 1.65, 0, 0.2, 0.5, 5, 0.5, 'white', { skip: 'z- y-', shard: 9, pen: { w: 1.5, rank: 0 } })
                  g.path(
                    [
                      [q * 2.2, 5.1, 0.5],
                      [q * 1.8, 6, 0.5],
                      [q * 0.9, 6.2, 0.5],
                      [q * 0.7, 5.6, 0.5],
                      [q * 1.15, 5.45, 0.5]
                    ],
                    { w: 2.2, rank: 0, dbl: 0.6 }
                  )
                }
                g.face(arc(0, 2.9, 2.4, 2, 0.12, 6), 'sky', ONE)
                g.path(arc(0, 2.9, 2.4, 2, 0.15, 6), { closed: true, w: 1.6, rank: 1 })
                g.circle([0, 3.9, 0.2], 0.5, { axis: 'z', seg: 9, w: 1.6, rank: 1 })
                for (let k = 0; k < 9; k++) {
                  const t = (k / 9) * TAU
                  g.line([Math.cos(t) * 0.6, 3.9 + Math.sin(t) * 0.6, 0.2], [Math.cos(t) * 0.9, 3.9 + Math.sin(t) * 0.9, 0.2], {
                    color: 3,
                    w: 2.6,
                    rank: 1
                  })
                }
                g.text('PATRONVS CVRVARVM', 0, 7.35, 0.1, 0.5, { w: 1.8, rank: 1 })
              } else if (i === 1 || i === 3) {
                g.face(arc(m, 2.4, 1.9, 3.9, 0.04, 6), 'pit', { shard: 9, tone: 0.1 })
                g.path(arc(m, 2.4, 1.9, 3.9, 0.07, 6), { closed: true, w: 1.8, rank: 0, dbl: 0.5 })
                g.lathe(
                  [
                    [0.45, 2.45],
                    [0.38, 3.6],
                    [0.5, 4.3],
                    [0.15, 4.75]
                  ],
                  'white',
                  { x: m, z: 0.15, seg: 7, rings: [2] }
                )
                g.blob(m, 5.02, 0.2, 0.26, 0.32, 0.26, 'white', { seg: 6, rough: 0.05 })
                g.circle([m, 5.35, 0.1], 0.34, { axis: 'z', ry: 0.12, w: 1.6, rank: 1, seg: 8 })
                if (i === 1)
                  w.mover(
                    g.object({ kind: 'wood', moving: true, solid: false, on: g.obj.id, name: 'VOLANTE SACRO', detail: 0 }, () => {
                      g.circle([m, 3.9, 0.8], 0.62, { axis: 'z', w: 3, rank: 0, seg: 12, dbl: 0.8 })
                      for (const t of [0, 2.1, 4.2])
                        g.line([m, 3.9, 0.8], [m + Math.sin(t) * 0.6, 3.9 + Math.cos(t) * 0.6, 0.8], { w: 2.2, rank: 0 })
                    }),
                    'wheel',
                    {
                      pivot: g.xf([m, 3.9, 0.8]),
                      p: { n: dir(g, [m, 3.9, 0.8], [0, 0, 1]) },
                      range: 125,
                      trigger: { ...w.piazza, speed: 12, again: 8 }
                    }
                  )
                else
                  g.path(
                    [
                      [m + 0.4, 4.2, 0.3],
                      [m + 0.75, 4.6, 0.4],
                      [m + 0.8, 3, 0.4]
                    ],
                    { w: 2, rank: 1 }
                  )
              } else {
                pane(g, r, m, 3.2, 1, 2.6, 0.02, { arch: true, round: 'cream' })
              }
            }
          )
        }
        for (let i = 1; i < 4; i++) {
          const a = P[i],
            b = P[i + 1],
            c = i === 2
          up[i] = g.object(
            {
              kind: 'stone',
              hp: 13,
              on: low[i],
              name: 'DUOMO DI SAN STORTO',
              solid: { w: b - a, d: 2.4, x: (a + b) / 2, z: -1.2, y: 9, h: 8 },
              detail: 0
            },
            () => {
              rect(g, a, 9, b, 16.6, 0, 'pink', { shard: 2.3 })
              if (i === 1) {
                g.quad([a, 9, -3], [a, 9, 0], [a, 16.6, 0], [a, 16.6, -3], 'pink', { shard: 4 })
                g.line([a, 9, 0], [a, 16.6, 0], { w: 2.3, rank: 0, dbl: 0.6 })
              }
              if (i === 3) {
                g.quad([b, 9, 0], [b, 9, -3], [b, 16.6, -3], [b, 16.6, 0], 'pink', { shard: 4 })
                g.line([b, 9, 0], [b, 16.6, 0], { w: 2.3, rank: 0 })
              }
              if (c) {
                pil(-2.5, 9.2, 15.9)
                pil(2.5, 9.2, 15.9)
                const Q = []
                for (let k = 0; k < 12; k++) {
                  const t = (k / 12) * TAU
                  Q.push([Math.cos(t) * 1.65, 12.9 + Math.sin(t) * 1.65, 0.06])
                }
                g.material('window', () => g.face(Q, 'dark', ONE))
                g.circle([0, 12.9, 0.1], 1.65, { axis: 'z', seg: 16, w: 2.2, rank: 0 })
                g.circle([0, 12.9, 0.1], 2.05, { axis: 'z', seg: 16, w: 1.4, rank: 0 })
                g.circle([0, 12.9, 0.1], 0.5, { axis: 'z', seg: 9, w: 1.3, rank: 1 })
                for (let k = 0; k < 10; k++) {
                  const t = (k / 10) * TAU
                  g.line([Math.cos(t) * 0.5, 12.9 + Math.sin(t) * 0.5, 0.1], [Math.cos(t) * 1.62, 12.9 + Math.sin(t) * 1.62, 0.1], {
                    w: 1.3,
                    rank: 1
                  })
                }
              } else {
                pane(g, r, (a + b) / 2, 11, 1.3, 3.2, 0.02, { arch: true, round: 'cream', rank: 0 })
                pil(i === 1 ? a + 0.5 : b - 0.5, 9.2, 15.9)
              }
              corn(a, b, 16, 0.7, 1)
            }
          )
        }
        for (const q of [-1, 1])
          g.object({ kind: 'stone', hp: 9, on: low[q < 0 ? 0 : 4], solid: false, name: 'VOLUTA', detail: 0 }, () => {
            const V = [
              [6.6, 9.1],
              [10.6, 9.1],
              [10.7, 10.3],
              [9.6, 10.9],
              [8.4, 11.5],
              [7.5, 13],
              [7.1, 15],
              [6.6, 15.4]
            ].map(([a, b]) => [q * a, b])
            g.extrude(V, -1.1, 0.15, 'cream', { shard: 3, smooth: true, pen: { w: 2, rank: 0, dbl: 0.5 } })
            const p = []
            for (let k = 0; k <= 14; k++) {
              const t = k * 0.55,
                R = 1.15 * (1 - k / 17)
              p.push([q * (9.35 + Math.cos(t) * R), 10.1 + Math.sin(t) * R * 0.85, 0.2])
            }
            g.path(p, { w: 2, rank: 0 })
          })
        g.object({ kind: 'stone', hp: 9, on: up[2], solid: false, name: 'FRONTONE', detail: 0 }, () => {
          const F = [
            [-6.6, 16.7],
            [-6.2, 18.2],
            [-4.4, 18.5],
            [-3.2, 19.6],
            [-1.6, 20.9],
            [0, 21.3],
            [1.6, 20.9],
            [3.2, 19.6],
            [4.4, 18.5],
            [6.2, 18.2],
            [6.6, 16.7]
          ]
          g.extrude(F, -1, 0.2, 'rose', { shard: 2.6, smooth: true, pen: { w: 2.5, rank: 0, dbl: 0.8 } })
          g.path(
            F.slice(1, -1).map(([a, b]) => [a * 0.92, b - 0.55, 0.24]),
            { w: 1.3, rank: 1 }
          )
          g.text('S. STORTO', 0, 17.7, 0.25, 0.85, { w: 2.2, rank: 0 })
          g.line([0, 21.2, -0.4], [0, 23.4, -0.4], { w: 2.4, rank: 0 })
          g.line([-0.7, 22.7, -0.4], [0.7, 22.8, -0.4], { w: 2.2, rank: 0 })
          for (const q of [-1, 1])
            g.lathe(
              [
                [0.3, 18.3],
                [0.5, 18.9],
                [0.2, 19.5],
                [0.3, 19.8],
                [0, 20.3]
              ],
              'white',
              { x: q * 5.6, z: -0.4, seg: 6, rings: [1, 3] }
            )
        })
        g.object({ kind: 'stone', hp: 15, drag: 0.3, name: 'NAVATA', solid: { w: 15, d: 20, z: -13, h: 13 } }, () => {
          g.box(0, -3, -13, 15, 15.5, 20, 'rose', { skip: 'y- y+ z+', shard: 5, lines: false })
          for (const x of [-7.5, 7.5]) {
            g.line([x, -1, -23], [x, 12.5, -23], { w: 2, rank: 0 })
            for (const z of [-7, -12, -17])
              g.at(x, 0, z, (Math.sign(x) * Math.PI) / 2, () => pane(g, r, 0, 6, 1.4, 3.4, 0.03, { arch: true, round: 'cream', rank: 0 }))
          }
        })
        const nr = g.object({ kind: 'stone', hp: 9, solid: false, name: 'TETTO', detail: 0 }, () => {
          for (const q of [1, -1]) {
            const F = q > 0 ? (u, v) => [8.2 * (1 - v), 12.2 + 4 * v, -2.6 - u] : (u, v) => [-8.2 * (1 - v), 12.2 + 4 * v, -23.6 + u]
            g.quad(F(0, 0), F(21, 0), F(21, 1), F(0, 1), 'tile', { shard: 4, tone: 0.05 })
            tiles(g, r, F, 21, 9, 0.7)
          }
          g.face(
            [
              [7.5, 12.5, -23],
              [-7.5, 12.5, -23],
              [0, 16.2, -23]
            ],
            'rose',
            { shard: 5 }
          )
          g.line([0, 16.2, -3], [0, 16.2, -23.6], { w: 2, rank: 0 })
        })
        g.object({ kind: 'stone', hp: 9, on: nr, solid: false, name: 'CUPOLA', detail: 0 }, () => {
          const z = -15
          g.lathe(
            [
              [4.7, 13],
              [4.7, 17.4],
              [5.1, 17.6],
              [5.1, 18]
            ],
            'cream',
            { z, seg: 14, rings: [1, 2, 3] }
          )
          for (let i = 0; i < 8; i++)
            g.at(0, 0, z, (i / 8) * TAU, () => pane(g, r, 0, 14.6, 0.9, 2, 4.68, { arch: true, sill: false, rank: 0 }))
          const D = [
            [4.8, 18],
            [4.7, 19.6],
            [4, 21.6],
            [2.7, 23.3],
            [1, 24.2]
          ]
          for (let k = 0; k < 4; k++)
            g.lathe([D[k], D[k + 1]], ['green', 'yellow', 'green', 'yellow'][k], { z, seg: 14, rings: [1], tone: 0.04 })
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * TAU
            g.path(
              D.map(([a1, b]) => [Math.sin(a) * a1 * 1.01, b, z + Math.cos(a) * a1 * 1.01]),
              { w: 1.4, rank: 0 }
            )
          }
          g.lathe(
            [
              [0.9, 24.2],
              [0.8, 26],
              [1.1, 26.1],
              [0.6, 27.2],
              [0, 28.2]
            ],
            'cream',
            { z, seg: 8, rings: [1, 2] }
          )
          g.line([0, 28, z], [0, 29.6, z], { w: 2, rank: 0 })
          g.line([-0.45, 29.1, z], [0.45, 29.1, z], { w: 1.8, rank: 0 })
        })
        g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'GRADINI' }, () => {
          for (let i = 0; i < 4; i++)
            g.box(0, -0.6, 1.6 - i * 0.25 + 0.9, 13 - i * 1.4, 0.75 + i * 0.15 - 0.2, 3.4 - i * 0.7, 'cream2', {
              shard: 4,
              skip: 'y- z-',
              pen: { w: 1.4, rank: 1 }
            })
        })
      }),
    { sink: 0.1 }
  )
}
/**
 * The bell tower: stripes, a clock that has given up, and bells that never fitted. lean: metres at the top.
 * Everything above its first floor can come off in one piece (the mover `top`, in hunt.js). Returns the middle of the place where it does.
 */
export function campanile(w, r, x, z, yaw, lean) {
  return w.stand(x, z, yaw, (g) =>
    g.wonk({ h: 26, lean, bulge: 0.04, taper: -0.22, twist: 0.1 }, () => {
      let on = 0
      const s = 3.2,
        joint = g.xf([0, 7.6, 0]),
        /** Something of its own that moves, on the part that comes off. */
        rides = (id, key, o) => w.mover(id, 'rides', { ...o, always: true, p: { ...o.p, key, at: o.pivot, joint } })
      for (let l = 1; l < 3; l++)
        on = g.object(
          {
            kind: 'stone',
            hp: 13,
            drag: 0.22,
            on,
            name: 'CAMPANILE',
            score: 400,
            solid: { w: 6.4, d: 6.4, y: (l - 1) * 7.6, h: 7.6 },
            moving: l > 1,
            detail: 0
          },
          () => {
            const y = (l - 1) * 7.6
            for (let a = 0; a < 4; a++)
              g.at(0, 0, 0, (a * Math.PI) / 2, () => {
                for (let k = l > 1 ? 0 : -2; k < 6; k++) {
                  rect(g, -s, y + k * 1.267, s, y + (k + 1) * 1.267, s, k % 2 ? 'white' : 'sage', { shard: 3.1 })
                  if (k > 0) g.line([-s, y + k * 1.267, s + 0.02], [s, y + k * 1.267 + r.range(-0.05, 0.05), s + 0.02], { w: 1, rank: 1 })
                }
                g.line([-s, Math.max(-0.5, y), s], [-s, y + 7.6, s], { w: 2.6, rank: 0, dbl: 0.8, over: 0.2 })
                g.box(0, y + 7.3, s + 0.12, 2 * s + 0.5, 0.35, 0.3, 'cream', { skip: 'z- y-', shard: 9, pen: { w: 1.6, rank: 0 } })
                if (l === 1) pane(g, r, 0, y + 3.4, 1.1, 2.9, s, { arch: true, round: 'cream', rank: 0 })
                if (l === 1 && a === 0) door(g, r, 0, 0.1, s, 'red', { w: 0.8, h: 1.2 })
                if (l === 2) {
                  const P = []
                  for (let i = 0; i < 14; i++) {
                    const t = (i / 14) * TAU
                    P.push([Math.cos(t) * 2.1, y + 3.7 + Math.sin(t) * 2.1, s + 0.1])
                  }
                  g.face(P, 'white', { shard: 9, tone: -0.1 })
                  g.circle([0, y + 3.7, s + 0.13], 2.1, { axis: 'z', seg: 18, w: 2.4, rank: 0, dbl: 0.8 })
                  for (let i = 0; i < 12; i++) {
                    const t = (i / 12) * TAU
                    g.line(
                      [Math.cos(t) * 1.7, y + 3.7 + Math.sin(t) * 1.7, s + 0.14],
                      [Math.cos(t) * 1.95, y + 3.7 + Math.sin(t) * 1.95, s + 0.14],
                      { w: 1.8, rank: 1 }
                    )
                  }
                  if (a) {
                    g.line([0, y + 3.7, s + 0.16], [0.9, y + 4.6, s + 0.16], { w: 3.4, rank: 0 })
                    g.line([0, y + 3.7, s + 0.16], [-1.3, y + 2.6, s + 0.16], { w: 2.4, rank: 0 })
                  } else
                    for (const [L, wd, v] of [
                      [1.75, 3, 1.1],
                      [1.15, 5, -0.23]
                    ])
                      rides(
                        g.object({ kind: 'metal', moving: true, solid: false, on: g.obj.id, name: 'LANCETTA', detail: 0 }, () => {
                          g.face(
                            [
                              [-0.09, y + 3.45, s + 0.2],
                              [0.09, y + 3.45, s + 0.2],
                              [0.02, y + 3.7 + L, s + 0.2],
                              [-0.02, y + 3.7 + L, s + 0.2]
                            ],
                            'iron',
                            ONE
                          )
                          g.line([0, y + 3.4, s + 0.22], [0, y + 3.7 + L, s + 0.22], { w: wd, rank: 0, over: 0 })
                        }),
                        'hand',
                        {
                          pivot: g.xf([0, y + 3.7, s + 0.2]),
                          p: { n: dir(g, [0, y + 3.7, s], [0, 0, 1]), v },

                          trigger: { ...w.piazza, speed: 12, again: 8 }
                        }
                      )
                  g.text('PIÙ O MENO', 0, y + 0.75, s + 0.06, 0.55, { w: 1.8, rank: 1 })
                }
              })
          }
        )
      w.mover(on, 'top', { pivot: joint, always: true })
      const y = 15.2,
        b = g.object({ kind: 'stone', hp: 12, on, solid: false, moving: true, name: 'CAMPANILE', detail: 0 }, () => {
          for (const p of [-1, 1])
            for (const q of [-1, 1])
              g.box(p * 2.6, y, q * 2.6, 0.85, 6.8, 0.85, 'cream', { shard: 3.4, pen: { w: 1.8, rank: 0, dbl: 0.4 } })
          for (let a = 0; a < 4; a++)
            g.at(0, 0, 0, (a * Math.PI) / 2, () => {
              const n = 7
              for (let i = 0; i < n; i++) {
                const A = (k) => [-Math.cos((k / n) * Math.PI) * 2.2, y + 4.7 + Math.sin((k / n) * Math.PI) * 1.7],
                  [p, q] = A(i),
                  [u, v] = A(i + 1)
                g.quad([p, q, 3], [u, v, 3], [u, y + 7.4, 3], [p, y + 7.4, 3], 'cream', { shard: 9, both: true })
              }
              g.path(arc(0, y, 4.4, 6.4, 3.03, 8), { w: 2, rank: 0 })
              g.box(0, y + 7.2, 3.2, 7.2, 0.5, 0.6, 'white', { skip: 'z-', shard: 5, pen: { w: 1.9, rank: 0, dbl: 0.5 } })
            })
          g.lathe(
            [
              [2.9, y + 7.7],
              [3.1, y + 9.2],
              [2.7, y + 10.8],
              [1.3, y + 12.4],
              [0.4, y + 13.6],
              [0, y + 14.8]
            ],
            'coral',
            { seg: 10, rings: [], sides: 7, pen: { w: 1.5, rank: 0 } }
          )
          g.line([0, y + 14.6, 0], [0.1, y + 17.4, 0], { w: 2.4, rank: 0 })
          rides(
            g.object({ kind: 'metal', moving: true, solid: false, on: g.obj.id, name: 'GALLO', detail: 0 }, () => {
              g.face(
                [
                  [-1.2, y + 16.4, 0],
                  [-0.2, y + 16.2, 0],
                  [0.9, y + 16.5, 0],
                  [1.3, y + 17.4, 0],
                  [0.6, y + 17, 0],
                  [-0.5, y + 17.1, 0],
                  [-0.9, y + 17.7, 0]
                ],
                'yellow',
                { shard: 9, both: true }
              )
              g.path(
                [
                  [-1.2, y + 16.4, 0],
                  [-0.2, y + 16.2, 0],
                  [0.9, y + 16.5, 0],
                  [1.3, y + 17.4, 0],
                  [0.6, y + 17, 0],
                  [-0.5, y + 17.1, 0],
                  [-0.9, y + 17.7, 0]
                ],
                { closed: true, w: 1.8, rank: 0 }
              )
            }),
            'vane',
            { pivot: g.xf([0, y + 16.4, 0]), trigger: { ...w.piazza, speed: 20, again: 9 } }
          )
        })
      w.mover(b, 'top', { pivot: joint, always: true })
      for (const [bx, bz, k] of [
        [0, 2.2, 1.62],
        [-1.9, -1.4, 1.05],
        [1.9, -1.5, 1.2]
      ]) {
        const Y = y + 5.6 - 3.4 * k
        rides(
          g.object({ kind: 'bell', hp: 9, on: b, moving: true, solid: false, name: 'DIN DON', score: 300, detail: 0 }, () => {
            g.lathe(
              [
                [1.75 * k, Y],
                [1.5 * k, Y + 0.5 * k],
                [1.15 * k, Y + 1.5 * k],
                [0.95 * k, Y + 2.5 * k],
                [0.5 * k, Y + 3.1 * k],
                [0, Y + 3.3 * k]
              ],
              'ochre',
              { x: bx, z: bz, seg: 12, rings: [1, 3], tone: 0.1, pen: { w: 1.7, rank: 0 } }
            )
            g.lathe(
              [
                [0.3 * k, Y - 0.5 * k],
                [0.38 * k, Y - 0.15 * k],
                [0, Y + 0.1 * k]
              ],
              'iron',
              { x: bx, z: bz, seg: 6 }
            )
            g.line([bx, Y + 3.2 * k, bz], [bx, y + 6.8, bz], { w: 2.4, rank: 0 })
          }),
          'bell',
          {
            pivot: g.xf([bx, y + 6.6, bz]),
            p: { n: dir(g, [bx, y + 6.6, bz], [0, 0, 1]), k: 0.95 - k * 0.22, w: k > 1.5 ? 3 : 3.6 - k * 0.7, a: k * 9 },

            trigger: { ...w.piazza, speed: 15, again: 10, ...(k > 1.5 ? { sound: 'toll', pop: 'DIN DON', score: 40 } : {}) }
          }
        )
      }
      return joint
    })
  )
}
/** Half a bell tower lying on its side: a tunnel, with its bells still in it. Drawn where it ends up, from its broken end at x z along yaw; the mover `lying` keeps it out of sight until then. */
export function tunnel(w, r, { x, z, yaw, len }) {
  const g = w.s,
    A = 3.35, // half as wide as it is inside, and how high
    HIGH = 6.5,
    ROOM = 7.7, // where the clock room ends and the bells begin
    y0 = w.ground(x, z),
    e = [x + Math.sin(yaw) * len, z + Math.cos(yaw) * len],
    pitch = -Math.atan2(w.ground(...e) - y0, len),
    part = (kind, name, fn, o) => g.object({ kind, name, solid: false, moving: true, hp: Infinity, detail: 0, ...o }, fn),
    show = (id, key = 'lying', o = {}) => w.mover(id, key, { always: true, ...o })
  g.at({ x, y: y0 + 0.06, z, yaw, pitch }, () => {
    const shell = part('stone', 'CAMPANILE', () => {
      // bands of white and green go round it; seen from inside and from outside
      const n = 6,
        T = 0.55
      for (let i = 0; i < n; i++) {
        const a = (i * ROOM) / n,
          b = ((i + 1) * ROOM) / n,
          c = i % 2 ? 'white' : 'sage',
          bite = i ? 0 : 1
        for (const q of [1, -1]) {
          const X = q * A,
            O = q * (A + T),
            top = HIGH - bite * r.range(0.4, 1.6),
            I = [
              [X, 0, a],
              [X, 0, b],
              [X, HIGH, b],
              [X, top, a]
            ],
            U = [
              [O, -0.6, b],
              [O, -0.6, a],
              [O, top + 0.3, a],
              [O, HIGH + T, b]
            ]
          g.quad(...(q > 0 ? I : I.reverse()), c, { shard: 2.4, tone: 0.22 })
          g.quad(...(q > 0 ? U : U.reverse()), c, { shard: 2.6 })
          g.line([O, 0, b], [O, HIGH + T, b], { w: 1.1, rank: 1 })
          g.line([X, 0, b], [X, HIGH, b], { w: 1, rank: 1 })
        }
        g.quad([A, HIGH, a], [A, HIGH, b], [-A, HIGH, b], [-A, HIGH, a], c, { shard: 2.4, tone: 0.3 })
        g.quad([-A - T, HIGH + T, a], [-A - T, HIGH + T, b], [A + T, HIGH + T, b], [A + T, HIGH + T, a], c, { shard: 2.6 })
        g.quad([A, 0, a], [-A, 0, a], [-A, 0, b], [A, 0, b], c === 'white' ? 'cream2' : 'stone', { shard: 1.8, tone: 0.05 })
        g.line([-A, 0.04, b], [A, 0.04, b], { w: 1.1, rank: 1 })
      }
      // the broken edge
      const edge = []
      for (const [p, q, k] of [
        [[A + 0.3, 0], [A + 0.3, HIGH], 6],
        [[A + 0.3, HIGH + 0.2], [-A - 0.3, HIGH + 0.2], 8],
        [[-A - 0.3, HIGH], [-A - 0.3, 0], 6]
      ])
        for (let i = 0; i <= k; i++)
          edge.push([p[0] + ((q[0] - p[0]) * i) / k, p[1] + ((q[1] - p[1]) * i) / k, i % 2 ? -r.range(0.3, 1.1) : r.range(0.1, 0.4)])
      for (let i = 0; i + 1 < edge.length; i++) {
        const [a, b] = [edge[i], edge[i + 1]],
          m = (p) => [p[0] * 1.07, p[1] * 1.05 + 0.15, p[2] + 0.5]
        g.quad(a, b, m(b), m(a), 'stone', { shard: 9, both: true, tone: 0.1 })
      }
      g.path(edge, { w: 3, rank: 0, dbl: 0.7 })
      for (const q of [-1, 1])
        for (const y of [0, HIGH + T]) g.line([q * (A + T), y, 0.4], [q * (A + T), y, len], { w: 2.6, rank: 0, dbl: 0.6 })
      // the clock, on the side that faces the square and on top
      const dial = (P, at) => {
        const D = [...Array(14).keys()].map((i) => P(Math.cos((i / 14) * TAU) * 2.1, Math.sin((i / 14) * TAU) * 2.1))
        g.face(at ? D : D.reverse(), 'white', { shard: 9, tone: -0.1 })
        g.path(D, { closed: true, w: 2.6, rank: 0, dbl: 0.8 })
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU
          g.line(P(Math.cos(a) * 1.7, Math.sin(a) * 1.7), P(Math.cos(a) * 1.95, Math.sin(a) * 1.95), { w: 1.8, rank: 1 })
        }
        g.line(P(0, 0), P(0.9, 0.9), { w: 3.4, rank: 0 })
        g.line(P(0, 0), P(-1.3, -1.1), { w: 2.4, rank: 0 })
      }
      dial((a, b) => [A + T + 0.05, 3.3 + b, 3.8 + a], true)
      dial((a, b) => [a, HIGH + T + 0.05, 3.8 + b], false)
      // the bell room: four posts, and an arch on every side
      for (const q of [-1, 1])
        for (const y of [0, HIGH - 0.85])
          g.box(q * (A + 0.1), y, (ROOM + len) / 2, 0.85, 0.85, len - ROOM, 'cream', { shard: 3.4, pen: { w: 1.8, rank: 0, dbl: 0.4 } })
      const m = 7,
        L = len - ROOM - 1,
        arch = (P) => {
          const R = (k) => {
            const a = (k / m) * Math.PI
            return [-Math.cos(a) * 2.35, ROOM + L * 0.55 + Math.sin(a) * L * 0.38]
          }
          for (let i = 0; i < m; i++) {
            const [p, q] = R(i),
              [u, v] = R(i + 1)
            g.quad(P(p, q), P(u, v), P(u, len), P(p, len), 'cream', { shard: 9, both: true })
          }
          g.path([P(-2.35, ROOM), ...[...Array(m + 1).keys()].map((i) => P(...R(i))), P(2.35, ROOM)], { w: 2.2, rank: 0 })
        }
      arch((a, b) => [A + 0.4, HIGH / 2 + a, b])
      arch((a, b) => [-A - 0.4, HIGH / 2 + a, b])
      arch((a, b) => [a, HIGH + 0.4, b])
      for (const q of [-1, 1]) g.box(q * (A + 0.1), -0.3, len, 1.1, HIGH + 1, 0.6, 'white', { shard: 5, pen: { w: 2, rank: 0, dbl: 0.5 } })
      g.box(0, HIGH + 0.1, len, 2 * A + 1.3, 0.9, 0.6, 'white', { shard: 5, pen: { w: 2, rank: 0, dbl: 0.5 } })
      // its dome came off, and lies in the vegetables
      g.at({ x: -8.4, y: 2.4, z: len + 3, roll: 1.9, yaw: 0.7 }, () =>
        g.lathe(
          [
            [2.9, 0],
            [3.1, 1.5],
            [2.7, 3.1],
            [1.3, 4.7],
            [0.4, 5.9],
            [0, 7.1]
          ],
          'coral',
          { seg: 10, rings: [], sides: 7, pen: { w: 1.5, rank: 0 } }
        )
      )
    })
    show(shell)
    for (const [bx, bz, k] of [
      [0.2, len - 1.3, 1.3],
      [-1.9, len - 3.9, 0.85],
      [1.9, len - 3.6, 0.95]
    ]) {
      const pivot = [bx, HIGH - 0.1, bz],
        Y = HIGH - 0.6 - 3.3 * k
      show(
        part('bell', 'DIN DON', () => {
          g.lathe(
            [
              [1.6 * k, Y],
              [1.35 * k, Y + 0.5 * k],
              [1.05 * k, Y + 1.5 * k],
              [0.88 * k, Y + 2.5 * k],
              [0.45 * k, Y + 3.1 * k],
              [0, Y + 3.3 * k]
            ],
            'ochre',
            { x: bx, z: bz, seg: 12, rings: [1, 3], tone: 0.1, pen: { w: 1.7, rank: 0 } }
          )
          g.line([bx, Y + 3.2 * k, bz], pivot, { w: 3, rank: 0 })
          g.lathe(
            [
              [0.3 * k, Y - 0.4 * k],
              [0.38 * k, Y - 0.1 * k],
              [0, Y + 0.2 * k]
            ],
            'iron',
            { x: bx, z: bz, seg: 6 }
          )
        }),
        'swinging',
        {
          pivot: g.xf(pivot),
          p: { n: dir(g, pivot, X), w: 3.3 - k * 0.6, a: k * 9 },
          trigger: {
            x: x + Math.sin(yaw) * (len - 3),
            z: z + Math.cos(yaw) * (len - 3),
            r: 7,
            speed: 5,
            again: 5,
            lap: 'last',
            ...(k > 1 ? { sound: 'bell', pop: 'DON', score: 80 } : {})
          }
        }
      )
    }
    // its walls, for cars: a row of bumps on each side
    for (const q of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const at = g.xf([q * (A + 1.1), 1, 1 + i * 2.5])
        w.mover([], 'lying', { pivot: at, range: 0, hit: { r: 1.25, h: 3, kind: 'stone' } })
      }
  })
}

export function fountain(w, r, x, z) {
  w.stand(x, z, 0, (g) => {
    const b = g.object({ kind: 'stone', hp: 11, drag: 0.2, solid: 'round', name: 'FONTANA DEL PESCE', score: 250 }, () => {
      g.lathe(
        [
          [5.3, -0.3],
          [5.3, 0.22],
          [4.6, 0.24],
          [4.5, 0.75],
          [4.75, 0.92],
          [4.3, 0.95],
          [4.15, 0.6]
        ],
        'stone',
        { seg: 16, rings: [1, 3, 4, 5], sides: 8, pen: { w: 1.5, rank: 0 } }
      )
      g.lathe(
        [
          [4.2, 0.62],
          [0, 0.66]
        ],
        'water',
        { seg: 12, rings: [], tone: 0.08 }
      )
      for (const R of [1.4, 2.3, 3.3]) g.circle([0, 0.7, 0], R, { seg: 12, w: 1, rank: 1, wob: 1.5 })
      g.lathe(
        [
          [1.1, 0.6],
          [0.85, 1.3],
          [0.5, 2.1],
          [0.75, 2.6],
          [1.9, 3.05],
          [2.15, 3.3],
          [1.8, 3.3],
          [0, 3.2]
        ],
        'stone',
        { seg: 10, rings: [1, 3, 5], pen: { w: 1.4, rank: 0 } }
      )
    })
    g.object({ kind: 'stone', hp: 6, on: b, solid: false, name: 'PESCE', detail: 0 }, () =>
      g.wonk({ h: 7, lean: [0.7, 0], twist: 0.3 }, () => {
        g.blob(0, 4.7, 0, 0.95, 1.6, 0.75, 'fish', { seg: 9, rough: 0.06 })
        g.face(
          [
            [-0.25, 6, 0],
            [0.25, 6, 0],
            [1.25, 7.4, 0],
            [0.3, 7, 0],
            [-0.25, 7.6, 0],
            [-0.5, 6.9, 0],
            [-1.2, 7.1, 0]
          ],
          'fish',
          { shard: 9, both: true }
        )
        g.path(
          [
            [-0.25, 6, 0],
            [-1.2, 7.1, 0],
            [-0.5, 6.9, 0],
            [-0.25, 7.6, 0],
            [0.3, 7, 0],
            [1.25, 7.4, 0],
            [0.25, 6, 0]
          ],
          { w: 2, rank: 0, dbl: 0.6 }
        )
        for (const yaw of [0, Math.PI])
          g.at(0, 0, 0, yaw, () => {
            g.circle([-0.35, 3.9, 0.62], 0.17, { axis: 'z', seg: 8, w: 1.8, rank: 0 })
            g.path(
              [
                [-0.5, 3.35, 0.5],
                [0, 3.55, 0.7],
                [0.5, 3.35, 0.5]
              ],
              { w: 2, rank: 0 }
            )
            for (let i = 0; i < 9; i++) {
              const a = -0.5 + (i % 3) * 0.5,
                y = 4.5 + ((i / 3) | 0) * 0.42
              g.path(
                [
                  [a - 0.2, y + 0.1, 0.7],
                  [a, y - 0.1, 0.76],
                  [a + 0.2, y + 0.1, 0.7]
                ],
                { w: 1.1, rank: 1 }
              )
            }
          })
      })
    )
    g.object({ kind: 'water', hp: 1, on: b, solid: false, name: 'SPLASH', detail: 0 }, () => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU,
          p = []
        for (let k = 0; k <= 7; k++) {
          const t = k / 7,
            R = 1.7 + t * 2
          p.push([Math.sin(a) * R, 3.4 + t * 1.7 - t * t * 4.4, Math.cos(a) * R])
        }
        g.path(p, { color: 2, w: 2.2, rank: 0, over: 0, wob: 1.4 })
        g.path(
          p.map(([a1, b1, c]) => [a1 * 1.04, b1 + 0.08, c * 1.04]),
          { w: 0.9, rank: 1, over: 0 }
        )
      }
    })
  })
}
/** Festival arch of painted wood and coloured lamps, as in the south, across the road at s. */
export function festa(w, r, s, name = 'PORTO STORTO') {
  w.onRoad(s, 0, (g, p) => {
    const a = p.w / 2 + 3.7,
      y0 = 5.6,
      ry = 6.6,
      cols = ['red', 'yellow', 'green', 'blue', 'orange'],
      pen = { w: 1.5, rank: 0, dbl: 0.35 },
      bulb = (x, y, R, i) => {
        g.material('lamp', () => disc(g, x, y, 0, R, cols[i % 5]))
        g.circle([x, y, 0], R, { axis: 'z', seg: 7, w: 1.1, rank: 1 })
      }
    for (const q of [-1, 1])
      g.object({ kind: 'wood', hp: Infinity, name: 'LUMINARIA', solid: { w: 2.2, d: 0.7, x: q * a, z: 0, h: 9 } }, () => {
        const x = q * a
        g.toneAdd = -0.2
        g.box(x, -0.6, 0, 2.3, 1.3, 0.8, 'white', { shard: 9, pen })
        for (const e of [-1, 1]) g.box(x + e * 0.95, 0.7, 0, 0.28, 6, 0.3, 'white', { shard: 3, pen })
        for (let k = 0; k < 4; k++) {
          const y = 1.5 + k * 1.45
          g.circle([x, y, 0], 0.62, { axis: 'z', seg: 11, w: 1.5, rank: 0 })
          bulb(x, y, 0.3, k + (q > 0 ? 2 : 0))
          for (const e of [-1, 1]) {
            g.line([x + e * 0.8, y - 0.7, 0], [x + e * 0.4, y - 0.45, 0], { w: 1.2, rank: 1 })
            bulb(x + e * 0.95, y + 0.72, 0.13, k)
          }
        }
        g.box(x, 6.6, 0, 2.7, 0.35, 0.7, 'white', { shard: 9, pen })
        g.lathe(
          [
            [0.5, 6.95],
            [0.75, 7.6],
            [0.3, 8.2],
            [0.42, 8.6],
            [0, 9.6]
          ],
          'white',
          { x, seg: 8, rings: [1, 3], pen: { w: 1.4, rank: 0 } }
        )
      })
    g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'LUMINARIA' }, () => {
      const n = 22,
        A = (t, k) => [-Math.cos(t * Math.PI) * (a - k), y0 + 0.8 + Math.sin(t * Math.PI) * (ry - k * 0.8), 0]
      for (let i = 0; i < n; i++) {
        const t0 = i / n,
          t1 = (i + 1) / n
        g.quad(A(t0, 1.05), A(t1, 1.05), A(t1, -0.75), A(t0, -0.75), 'white', { shard: 9, both: true, tone: -0.28 })
        const m = A((t0 + t1) / 2, 0.15)
        g.circle(m, 0.6, { axis: 'z', seg: 9, w: 1.3, rank: 0 })
        bulb(m[0], m[1], 0.3, i)
        const o = A((t0 + t1) / 2, -1.15)
        g.path([A(t0, -0.75), o, A(t1, -0.75)], { w: 1.4, rank: 0 })
        bulb(o[0], o[1], 0.15, i + 2)
        const d = A((t0 + t1) / 2, 1.75)
        g.path([A(t0, 1.05), d, A(t1, 1.05)], { w: 1.4, rank: 0 })
        bulb(d[0], d[1], 0.17, i + 1)
      }
      for (const k of [1.05, -0.75]) {
        const P = []
        for (let i = 0; i <= 26; i++) P.push(A(i / 26, k))
        g.path(P, { w: 2.3, rank: 0, dbl: 0.9 })
      }
      const cy = y0 + ry + 2.2
      w.mover(
        g.object({ kind: 'wood', moving: true, solid: false, hp: Infinity, name: 'SOLE' }, () => {
          g.circle([0, cy, 0], 2.3, { axis: 'z', seg: 18, w: 2.2, rank: 0, dbl: 1 })
          for (let i = 0; i < 16; i++) {
            const t = (i / 16) * TAU,
              c = Math.cos(t),
              q = Math.sin(t)
            g.line([c * 1.3, cy + q * 1.3, 0], [c * (i % 2 ? 2.25 : 2.9), cy + q * (i % 2 ? 2.25 : 2.9), 0], { w: 1.6, rank: 0 })
            if (i % 2) bulb(c * 2.62, cy + q * 2.62, 0.22, i >> 1)
          }
        }),
        'sun',
        { pivot: g.xf([0, cy, 0]), p: { n: dir(g, [0, cy, 0], [0, 0, 1]) } }
      )
      disc(g, 0, cy, -0.02, 1.25, 'yellow', 12)
      g.circle([0, cy, 0], 1.25, { axis: 'z', seg: 14, w: 1.8, rank: 0 })
      for (const yaw of [0, Math.PI])
        g.at(0, 0, 0, yaw, () => {
          g.path(
            [
              [-0.5, cy + 0.2, 0.04],
              [-0.35, cy + 0.35, 0.04],
              [-0.2, cy + 0.2, 0.04]
            ],
            { w: 2, rank: 0 }
          )
          g.path(
            [
              [0.2, cy + 0.2, 0.04],
              [0.35, cy + 0.35, 0.04],
              [0.5, cy + 0.2, 0.04]
            ],
            { w: 2, rank: 0 }
          )
          g.path(
            [
              [-0.55, cy - 0.25, 0.04],
              [0, cy - 0.62, 0.04],
              [0.55, cy - 0.25, 0.04]
            ],
            { w: 2.2, rank: 0 }
          )
        })
    })
    g.object({ kind: 'cloth', hp: Infinity, solid: false, name: 'STRISCIONE' }, () => {
      const W = 16.5,
        Y = (x) => 7.95 - 0.5 * (1 - ((2 * x) / W) ** 2)
      g.material('cloth', () =>
        g.sheet((u, v) => [(u - 0.5) * W, Y((u - 0.5) * W) - 1.85 * v, 0.1], 10, 1, 'cream2', {
          tone: -0.25,
          smooth: false,
          pen: { w: 2, rank: 0 }
        })
      )
      for (const q of [-1, 1]) g.line([(q * W) / 2, 7.7, 0.1], [q * a * 0.93, 8.6, 0], { w: 1.4, rank: 0 })
      g.at(0, 0, 0, Math.PI, () => {
        g.text(name, 0, 6.02, 0.05, Math.min(1.08, 13 / (name.length * 0.8)), { w: 3, rank: 0, dbl: 0.5, color: 1 })
      })
    })
  })
}
/** The old town gate: two towers and an arch, all leaning on each other. */
export function gate(w, r, s, c = 'stone') {
  w.onRoad(s, 0, (g, p) => {
    const a = p.w / 2 + 3.6,
      on = []
    const crown = (x, y, W, z, D) => {
      for (let i = 0; i < W / 1.3; i++)
        for (const q of D ? [z, z - D] : [z])
          g.box(x - W / 2 + 0.5 + i * 1.3, y, q, 0.75, 0.9, 0.5, c, { shard: 9, pen: { w: 1.6, rank: 0 } })
    }
    for (const q of [-1, 1])
      g.at(q * a, 0, 0, 0, () =>
        g.wonk({ h: 12, lean: [-q * r.range(0.6, 1.2), r.range(-0.8, 0.4)], taper: -0.1, bulge: 0.05 }, () => {
          let id = 0
          for (let l = 0; l < 2; l++)
            id = g.object(
              {
                kind: 'stone',
                hp: 13,
                drag: 0.2,
                on: id,
                name: 'PORTA STORTA',
                score: 200,
                solid: { w: 4.6, d: 5.4, y: l * 5.6, h: 5.6 },
                detail: 0
              },
              () => {
                g.box(0, l ? 5.6 : -2, 0, 4.6, l ? 5.6 : 7.6, 5.4, c, { shard: 2.4, pen: { w: 2.4, rank: 0, dbl: 0.7 } })
                for (const yaw of [0, Math.PI])
                  g.at(0, 0, 0, yaw, () => {
                    if (l) pane(g, r, 0, 7.4, 0.7, 1.7, 2.72, { arch: true, sill: false })
                    for (let k = 0; k < 16; k++) {
                      const x = r.range(-2.1, 1.5),
                        y = l * 5.6 + r.range(0.2, 5.2)
                      g.path(
                        [
                          [x, y, 2.73],
                          [x + r.range(0.35, 0.7), y + 0.02, 2.73],
                          [x + r.range(0.35, 0.7), y + 0.32, 2.73]
                        ],
                        { rank: k % 3 ? 2 : 1, w: 1.1 }
                      )
                    }
                  })
                if (l) {
                  g.box(0, 11.2, 0, 5.3, 0.5, 6, c, { shard: 4, pen: { w: 1.8, rank: 0 } })
                  crown(0, 11.7, 5.2, 2.7, 5.4)
                }
              }
            )
          on.push(id)
        })
      )
    const n = 10,
      P = []
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI
      P.push([-Math.cos(t) * (a - 1.6), 4.9 + Math.sin(t) * 2.7])
    }
    P.push([a - 1.6, 9.8], [1.6 - a, 9.8])
    g.object({ kind: 'stone', hp: 13, on: on[0], solid: false, name: 'PORTA STORTA', detail: 0 }, () => {
      g.extrude(P, -1.5, 1.5, c, { shard: 2.6, smooth: true, pen: { w: 2.2, rank: 0, dbl: 0.5 } })
      crown(0, 9.8, 2 * a - 4, 1.2, 2.4)
      for (const yaw of [0, Math.PI])
        g.at(0, 0, 0, yaw, () => {
          for (let i = 1; i < 14; i++) {
            const t = (i / 14) * Math.PI
            g.line(
              [-Math.cos(t) * (a - 1.55), 4.95 + Math.sin(t) * 2.75, 1.52],
              [-Math.cos(t) * (a - 0.8), 5.2 + Math.sin(t) * 3.35, 1.52],
              { rank: 1, w: 1.2 }
            )
          }
        })
      g.at(0, 0, 0, Math.PI, () => {
        rect(g, -3.6, 8.45, 3.6, 9.4, 1.56, 'cream2', ONE)
        g.path(frame(-3.6, 8.45, 3.6, 9.4, 1.58), { closed: true, w: 1.6, rank: 0 })
        g.text('PORTA STORTA', 0, 8.68, 1.6, 0.52, { w: 2.4, rank: 0 })
      })
    })
  })
}
/** Aqueduct from a to b with its water at height top (a road, too, for whoever gets up there: from the hill behind, or on paper wings); the span nearest the road is made wide enough to drive under. */
export function aqueduct(w, r, [x0, z0], [x1, z1], top) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    ux = (x1 - x0) / L,
    uz = (z1 - z0) / L,
    P = [0]
  for (let t = 0; t < L; ) {
    let n = t + 7.5
    for (let k = 0; k < 12 && w.offRoad(x0 + ux * n, z0 + uz * n) < 2.4; k++) n += 2.4
    P.push(n)
    t = n
  }
  const ids = []
  P.forEach((t, i) => {
    const x = x0 + ux * t,
      z = z0 + uz * t,
      y = w.ground(x, z)
    if (y > top - 2) return
    w.take(x, z, 2)
    w.s.at(x, y, z, Math.atan2(ux, uz) + Math.PI / 2, (g) => {
      ids[i] = g.object(
        { kind: 'stone', hp: 13, drag: 0.2, name: 'ACQUEDOTTO', score: 150, solid: { w: 1.7, d: 2.3, h: top - y - 3 } },
        () => {
          g.box(0, -1.5, 0, 1.7, top - y - 1, 2.3, 'stone', { shard: 2.6, pen: { w: 2, rank: 0, dbl: 0.5 } })
          for (let k = 0; k < (top - y) * 1.2; k++)
            for (const q of [1.17, -1.17]) {
              const b = r.range(0.2, Math.max(0.4, top - y - 3.4)),
                a = r.range(-0.75, 0.2)
              g.line([a, b, q], [a + 0.5, b + 0.02, q], { rank: 2, w: 1 })
            }
          g.box(0, top - y - 2.9, 0, 2.1, 0.35, 2.7, 'cream2', { shard: 9, pen: { w: 1.5, rank: 0 } })
        }
      )
    })
  })
  for (let i = 0; i + 1 < P.length; i++) {
    const m = (P[i] + P[i + 1]) / 2,
      h = (P[i + 1] - P[i]) / 2,
      x = x0 + ux * m,
      z = z0 + uz * m,
      y = w.ground(x, z)
    if (y > top - 1.6) continue
    const span = w.s.at(x, 0, z, Math.atan2(ux, uz) - Math.PI / 2, (g) =>
      g.object({ kind: 'stone', hp: 13, on: ids[i] || ids[i + 1] || 0, solid: false, name: 'ACQUEDOTTO', detail: 0 }, () => {
        const Q = [],
          n = h > 6 ? 12 : 7,
          k = Math.min(h - 0.8, 3.6),
          sp = top - 2.6 - (h > 6 ? 1.4 : 0)
        for (let j = 0; j <= n; j++) {
          const a = (j / n) * Math.PI
          Q.push([-Math.cos(a) * (h - 0.7), sp - (h > 6 ? 0 : 1.2) + Math.sin(a) * (h > 6 ? 2.6 : k)])
        }
        Q.push([h, sp - 1.2], [h, top], [-h, top], [-h, sp - 1.2])
        g.extrude(Q, -1, 1, 'stone', { shard: 3, smooth: true, pen: { w: 1.9, rank: 0, dbl: 0.4 } })
        g.box(0, top, 0, 2 * h + 0.1, 0.5, 2.8, 'cream2', { shard: 4, pen: { w: 1.6, rank: 0 } })
        g.quad([-h, top + 0.52, 0.8], [h, top + 0.52, 0.8], [h, top + 0.52, -0.8], [-h, top + 0.52, -0.8], 'water', {
          shard: 4,
          tone: -0.1
        })
        for (const q of [-0.85, 0.85]) g.line([-h, top + 0.54, q], [h, top + 0.54, q], { w: 1.3, rank: 1 })
        if (r.chance(0.4))
          g.material('foliage', () =>
            g.blob(r.range(-h, h) * 0.7, top + 0.4, 0.9, 1.2, 0.7, 0.5, r.pick(['leaf', 'leaf2']), { seg: 6, leaves: 6, rough: 0.5 })
          )
      })
    )
    w.deck({ x: x - ux * h, z: z - uz * h, yaw: Math.atan2(ux, uz), len: 2 * h + 0.1, w: 2.9, y0: top + 0.52, on: span })
  }
}
/** A coffee pot as tall as a house: the bar inside it opens at five. */
export function moka(w, g, r) {
  const N = 8,
    R = (a) =>
      [...Array(N).keys()].map((i) => {
        const t = ((i + 0.5) / N) * TAU
        return [Math.sin(t) * a, Math.cos(t) * a]
      }),
    part = (P, c, tone = 0) => {
      for (let k = 0; k + 1 < P.length; k++) {
        const A = R(P[k][0]),
          B = R(P[k + 1][0])
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N
          g.quad(
            [A[i][0], P[k][1], A[i][1]],
            [A[j][0], P[k][1], A[j][1]],
            [B[j][0], P[k + 1][1], B[j][1]],
            [B[i][0], P[k + 1][1], B[i][1]],
            c,
            { shard: 1.7, tone: tone + (i % 2) * 0.07 }
          )
          g.line([A[i][0], P[k][1], A[i][1]], [B[i][0], P[k + 1][1], B[i][1]], { w: 1.9, rank: 0, dbl: 0.5 })
          g.line([B[i][0], P[k + 1][1], B[i][1]], [B[j][0], P[k + 1][1], B[j][1]], { w: 1.6, rank: 0 })
        }
      }
    }
  g.wonk({ h: 11, lean: [1.1, 0.8], twist: 0.12 }, () => {
    const a = g.object({ kind: 'metal', hp: 10, drag: 0.18, name: 'BAR MOKA', score: 500, solid: { w: 6, d: 6, h: 4.6 } }, () => {
      part(
        [
          [3.5, -1],
          [3.45, 0.2],
          [2.45, 4.3]
        ],
        'sky'
      )
      part(
        [
          [2.75, 4.3],
          [2.75, 5]
        ],
        'slate',
        0.1
      )
      door(g, r, 0, 0.15, 3.1, 'red', { w: 0.8, h: 1.4 })
      g.at({ y: 2.3, z: 2.86, pitch: -0.24 }, () => {
        rect(g, -1.1, 0, 1.1, 0.75, 0.08, 'cream2', ONE)
        g.path(frame(-1.1, 0, 1.1, 0.75, 0.1), { closed: true, w: 1.6, rank: 0 })
        g.text('BAR', 0, 0.14, 0.12, 0.46, { w: 2.6, rank: 0, color: 1 })
      })
    })
    const b = g.object({ kind: 'metal', hp: 8, on: a, solid: false, name: 'BAR MOKA', detail: 0 }, () => {
      part(
        [
          [2.35, 5],
          [3.05, 9.2]
        ],
        'sky'
      )
      g.tube(
        [
          [2.9, 8.7, 0],
          [4.7, 9, 0],
          [5.1, 8, 0],
          [4.6, 5.6, 0],
          [4.3, 5.2, 0]
        ],
        [0.32, 0.36, 0.36, 0.34, 0.28],
        'iron',
        { seg: 6, lines: 2 }
      )
      g.face(
        [
          [-2.8, 9.15, 0.7],
          [-2.8, 9.15, -0.7],
          [-4.3, 9.6, 0]
        ],
        'sky',
        { both: true, shard: 9 }
      )
      g.face(
        [
          [-2.75, 7.7, 0],
          [-2.8, 9.15, 0.7],
          [-4.3, 9.6, 0]
        ],
        'sky',
        { both: true, shard: 9 }
      )
      g.face(
        [
          [-2.8, 9.15, -0.7],
          [-2.75, 7.7, 0],
          [-4.3, 9.6, 0]
        ],
        'sky',
        { both: true, shard: 9 }
      )
      g.path(
        [
          [-2.75, 7.7, 0],
          [-4.3, 9.6, 0],
          [-2.8, 9.15, 0.7]
        ],
        { w: 2.2, rank: 0 }
      )
    })
    const c = g.xf([0, 9.3, 0]),
      trigger = { x: c[0], z: c[2] + 22, r: 24, speed: 8, again: 7 }
    w.mover(
      g.object({ kind: 'metal', on: b, moving: true, solid: false, name: 'COPERCHIO', detail: 0 }, () => {
        const L = R(3.2),
          T = [0, 10.4, 0]
        for (let i = 0; i < N; i++) {
          const p = L[i],
            q = L[(i + 1) % N]
          g.face([[p[0], 9.2, p[1]], [q[0], 9.2, q[1]], T], 'slate', { shard: 2.4 })
          g.line([p[0], 9.2, p[1]], T, { w: 1.7, rank: 0 })
          g.line([p[0], 9.2, p[1]], [q[0], 9.2, q[1]], { w: 2.2, rank: 0 })
        }
        g.lathe(
          [
            [0.3, 10.2],
            [0.5, 10.9],
            [0.32, 11.5],
            [0, 11.6]
          ],
          'iron',
          { seg: 7, rings: [1] }
        )
      }),
      'lid',
      { pivot: c, trigger: { ...trigger, sound: 'steam', pop: 'CAFFÈ!', score: 60 }, p: { t0: 0.35 } }
    )
    for (let k = 0; k < 3; k++)
      w.mover(
        g.object({ kind: 'paper', on: b, moving: true, solid: false, name: 'VAPORE', detail: 0 }, () => {
          const p = []
          for (let i = 0; i < 9; i++) {
            const t = i / 8
            p.push([-4.4 - t * 0.8 + Math.sin(i * 0.9 + k * 2) * (0.3 + t * 0.5), 9.9 + t * 3.2, k * 0.4 - 0.4])
          }
          g.path(p, { w: 2.2, rank: 0, over: 0, wob: 1.8 })
        }),
        'puff',
        { p: { a: k / 3 }, trigger, range: 130 }
      )
  })
}
/** An open hall on columns with a tiled roof: drive through it. */
export function hall(g, r, { bays = 4, bw = 4.2, D = 8, h = 3.7, col = 'cream', sign, top }) {
  const W = bays * bw,
    on = []
  for (let i = 0; i <= bays; i++)
    for (const z of [0, -D]) {
      const x = -W / 2 + i * bw,
        id = g.object({ kind: 'stone', hp: 7, drag: 0.06, name: 'COLONNA', solid: { w: 0.7, d: 0.7, x, z, h } }, () => {
          g.box(x, -1, z, 0.85, 1.5, 0.85, 'stone', { shard: 9, pen: { w: 1.3, rank: 1 } })
          g.lathe(
            [
              [0.32, 0.5],
              [0.29, h - 0.5],
              [0.45, h - 0.2],
              [0.45, h]
            ],
            col,
            { x, z, seg: 8, rings: [1, 2], sides: 3, pen: { w: 1.3, rank: 1 } }
          )
        })
      if (!z) on.push(id)
    }
  for (let b = 0; b < bays; b++) {
    const x0 = -W / 2 + b * bw,
      x1 = x0 + bw,
      xm = (x0 + x1) / 2,
      rh = 2.4,
      ov = 0.7,
      H = h + 1.7
    const id = g.object({ kind: 'stone', hp: 6, on: on[b], solid: false, name: 'MERCATO', detail: 0 }, () => {
      for (const [z, yaw] of [
        [0, 0],
        [-D, Math.PI]
      ])
        g.at(xm, 0, z, yaw, () => {
          const n = 7,
            R = bw / 2 - 0.1
          for (let i = 0; i < n; i++) {
            const A = (k) => [-Math.cos((k / n) * Math.PI) * R, h + Math.sin((k / n) * Math.PI) * 1.3],
              [p, q] = A(i),
              [u, v] = A(i + 1)
            g.quad([p, q, 0], [u, v, 0], [u, H, 0], [p, H, 0], col, { shard: 9, both: true })
          }
          const P = []
          for (let i = 0; i <= 9; i++) P.push([-Math.cos((i / 9) * Math.PI) * R, h + Math.sin((i / 9) * Math.PI) * 1.3, 0.03])
          g.path(P, { w: 2, rank: 0, dbl: 0.6 })
          rect(g, -bw / 2, H - 0.35, bw / 2, H, 0.03, col, { shard: 9, tone: 0.28 })
        })
      for (const q of [1, -1]) {
        const F =
          q > 0
            ? (u, v) => [x0 + u, H - 0.1 + rh * v, ov - (D / 2 + ov) * v]
            : (u, v) => [x1 - u, H - 0.1 + rh * v, -D - ov + (D / 2 + ov) * v]
        g.quad(F(0, 0), F(bw, 0), F(bw, 1), F(0, 1), 'tile', { shard: 2.6, tone: r.range(0, 0.1) })
        tiles(g, r, F, bw, 5, 0.8)
      }
      g.line([x0, H + rh - 0.1, -D / 2], [x1, H + rh - 0.1, -D / 2], { w: 2.1, rank: 0, dbl: 0.5 })
      for (const x of b === 0 ? [x0] : b === bays - 1 ? [x1] : []) {
        const s = Math.sign(x)
        g.face(
          s > 0
            ? [
                [x, H, 0],
                [x, H, -D],
                [x, H + rh - 0.1, -D / 2]
              ]
            : [
                [x, H, -D],
                [x, H, 0],
                [x, H + rh - 0.1, -D / 2]
              ],
          col,
          { shard: 3, both: true }
        )
        g.quad(
          ...(s > 0
            ? [
                [x, h + 0.9, 0],
                [x, h + 0.9, -D],
                [x, H, -D],
                [x, H, 0]
              ]
            : [
                [x, h + 0.9, -D],
                [x, h + 0.9, 0],
                [x, H, 0],
                [x, H, -D]
              ]),
          col,
          { shard: 3, both: true }
        )
        g.path(
          [
            [x + s * 0.02, H - 0.1, ov],
            [x + s * 0.02, H + rh, -D / 2],
            [x + s * 0.02, H - 0.1, -D - ov]
          ],
          { w: 2.2, rank: 0, dbl: 0.6 }
        )
      }
    })
    if (b === bays >> 1) {
      if (sign)
        g.object({ kind: 'wood', on: id, solid: false, name: 'INSEGNA', detail: 0 }, () => {
          const w2 = sign.length * 0.36 + 1,
            y = H + 0.35,
            z = ov + 0.1,
            x = bays % 2 ? xm : x0
          g.box(x, y, z, w2, 1.15, 0.16, 'cream2', { shard: 2.4, pen: { w: 2, rank: 0, dbl: 0.5 } })
          g.text(sign, x, y + 0.3, z + 0.1, 0.58, { w: 2.4, rank: 0 })
        })
      top?.(g, id, bays % 2 ? xm : x0, H + rh, -D / 2)
    }
  }
  return on
}
/** A fish the size of a car, for the roof of the fish market. */
export function bigFish(w, g, r, id, x, y, z) {
  const fish = g.object({ kind: 'wood', hp: 5, on: id, solid: false, name: 'IL PESCE FRESCO', score: 300, detail: 0 }, () =>
    g.at({ x, y: y + 1.5, z, roll: 0.12 }, () => {
      for (const q of [-1.6, 1.4]) g.line([q, -1.8, 0], [q, -0.6, 0], { w: 3, rank: 0 })
      g.blob(0, 0, 0, 3.5, 1.35, 0.7, 'fish', { seg: 12, rough: 0.03 })
      g.face(
        [
          [-0.9, 1.2, 0],
          [0.9, 1.2, 0],
          [-0.3, 2.2, 0],
          [-1.3, 2, 0]
        ],
        'sky',
        { both: true, shard: 9 }
      )
      g.path(
        [
          [-0.9, 1.2, 0],
          [-1.3, 2, 0],
          [-0.3, 2.2, 0],
          [0.9, 1.2, 0]
        ],
        { w: 2, rank: 0 }
      )
      for (const yaw of [0, Math.PI])
        g.at(0, 0, 0, yaw, () => {
          const s = yaw ? -1 : 1
          g.circle([s * 2.4, 0.3, 0.62], 0.3, { axis: 'z', seg: 9, w: 2.2, rank: 0 })
          g.circle([s * 2.45, 0.3, 0.64], 0.1, { axis: 'z', seg: 6, w: 3, rank: 0 })
          g.path(
            [
              [s * 1.6, 0.95, 0.6],
              [s * 1.35, 0.1, 0.75],
              [s * 1.6, -0.8, 0.6]
            ],
            { w: 2, rank: 0 }
          )
          g.path(
            [
              [s * 3.4, -0.15, 0.2],
              [s * 2.9, -0.35, 0.5],
              [s * 2.6, -0.2, 0.6]
            ],
            { w: 2, rank: 0 }
          )
          for (let i = 0; i < 12; i++) {
            const a = s * (0.7 - (i % 4) * 0.65),
              y1 = 0.5 - ((i / 4) | 0) * 0.45
            g.path(
              [
                [a + 0.2 * s, y1 + 0.18, 0.72],
                [a - 0.06 * s, y1, 0.76],
                [a + 0.2 * s, y1 - 0.18, 0.72]
              ],
              { w: 1.3, rank: 1 }
            )
          }
        })
    })
  )
  g.at({ x, y: y + 1.5, z, roll: 0.12 }, () =>
    w.mover(
      g.object({ kind: 'wood', moving: true, solid: false, on: fish, name: 'CODA', detail: 0 }, () => {
        const T = [
          [-3.1, 0.1, 0],
          [-5, 1.5, 0],
          [-4.5, 0.1, 0],
          [-5.1, -1.2, 0],
          [-3.1, -0.15, 0]
        ]
        g.face(T, 'fish', { both: true, shard: 2 })
        g.path(T, { w: 2.2, rank: 0, dbl: 0.7 })
      }),
      'flap',
      { pivot: g.xf([-3.1, 0, 0]), trigger: { x: 58, z: 4, r: 27, speed: 10, again: 8, sound: 'thud', pop: 'ANCORA FRESCO', score: 25 } }
    )
  )
}
