// The city walks. It has six legs and is in no hurry; whoever comes round again finds it somewhere else. Once in a while it steps over the road.
import { clamp, lerp, rng, smooth, TAU } from '../../core/math.js'
import { Road } from '../../core/road.js'
import { height, SUN } from './land.js'
import { block, corners, FINE, PEN, THIN } from './rock.js'
import { M, road } from './road.js'

/** The way it goes, a closed curve; and how fast, in metres a second. */
const POINTS = [
    [-246, 262],
    [-196, 226],
    [-150, 188],
    [-114, 124],
    [-104, 62],
    [-134, 36],
    [-186, 62],
    [-240, 96],
    [-292, 113],
    [-352, 134],
    [-374, 188],
    [-350, 246],
    [-300, 270]
  ],
  SPEED = 2.6,
  STRIDE = 32
const HIGH = 50,
  THIGH = 27,
  SHIN = 33
const WAY = new Road(
  POINTS.map(([x, z]) => [x, z, 0, 10]),
  { step: 2 }
)
const land = (x, z) => height(x, z, road.nearest(x, z, -1, {}))
/** Where it sets its feet, on either side: metres along its way, about every STRIDE metres, and never on the road. If there is no good place there, it takes a longer step or a shorter one. */
const PRINTS = [1, -1].map((side) => {
  const free = (a) => {
      const p = WAY.at(a, side * 20, {}),
        r = road.nearest(p.x, p.z, -1, {})
      // the needles outside the great bend are somebody's work, too
      return Math.max(Math.abs(r.d), r.dist) > r.w / 2 + (r.d > 0 && r.s > M.door - 20 && r.s < M.canyon1 ? 17 : 5)
    },
    list = [0]
  for (;;) {
    const a = list.at(-1) + STRIDE
    let best = a
    for (let k = 0; k < 2 * STRIDE; k++) {
      const q = a + (k % 2 ? 0.5 : -0.25) * k
      if (free(q)) {
        best = q
        break
      }
    }
    if (best > WAY.length - STRIDE * 0.6) return list
    list.push(best)
  }
})
const list = (side) => PRINTS[side > 0 ? 0 : 1],
  print = (k, side) => {
    const L = list(side),
      n = L.length
    return L[((k % n) + n) % n] + Math.floor(k / n) * WAY.length
  }
const LEGS = [
  [1, 15, 2.5],
  [-1, 15, -2.5],
  [1, 0, -2.5],
  [-1, 0, 2.5],
  [1, -15, 2.5],
  [-1, -15, -2.5]
]
const spots = new Map()
/** The place of print k on one side: worked out once. */
const spot = (k, side) => {
  const n = list(side).length,
    id = (((k % n) + n) % n) * 2 + (side > 0 ? 1 : 0)
  if (!spots.has(id)) {
    const p = WAY.at(print(k, side), side * 20, {})
    spots.set(id, [p.x, land(p.x, p.z) - 0.6, p.z])
  }
  return spots.get(id)
}
/** How often leg k has put its foot down by time t. */
export function footfalls(t, k) {
  const [side, along, early] = LEGS[k],
    A = SPEED * (t - 100) + 12 + along + early
  let n = Math.floor(A / STRIDE)
  while (print(n + 1, side) <= A) n++
  while (print(n, side) > A) n--
  return n + (A - print(n, side) >= 0.7 * (print(n + 1, side) - print(n, side)) ? 1 : 0)
}
/** Where everything is at time t: the middle of the platform, its yaw, and for every leg its hip, knee and foot. */
export function cityAt(t) {
  const s = SPEED * (t - 100) + 12,
    a = WAY.at(s - 14, 0, {}),
    b = WAY.at(s + 14, 0, {}),
    yaw = Math.atan2(b.x - a.x, b.z - a.z),
    x = (a.x + b.x) / 2,
    z = (a.z + b.z) / 2,
    y = HIGH + 4 + 0.7 * Math.sin((s / STRIDE) * TAU * 2),
    sn = Math.sin(yaw),
    cs = Math.cos(yaw)
  const legs = LEGS.map(([side, along, early]) => {
    const A = s + along + early
    let k = Math.floor(A / STRIDE)
    while (print(k + 1, side) <= A) k++
    while (print(k, side) > A) k--
    const f = (A - print(k, side)) / (print(k + 1, side) - print(k, side)),
      g = clamp((f - 0.3) / 0.4),
      e = smooth(0, 1, g),
      p = spot(k, side),
      q = spot(k + 1, side),
      foot = [lerp(p[0], q[0], e), lerp(p[1], q[1], e) + 7 * Math.sin(Math.PI * g) ** 1.3, lerp(p[2], q[2], e)],
      hip = [x + cs * side * 13 + sn * along, y - 1.5, z - sn * side * 13 + cs * along],
      d = foot.map((v, i) => v - hip[i]),
      D = Math.min(Math.hypot(...d), THIGH + SHIN - 0.1),
      u = d.map((v) => v / D),
      m = (THIGH * THIGH - SHIN * SHIN + D * D) / (2 * D),
      h = Math.sqrt(Math.max(0, THIGH * THIGH - m * m)),
      // the knee goes out to the side, and a little up
      o = [cs * side, 0.15, -sn * side],
      along2 = o[0] * u[0] + o[1] * u[1] + o[2] * u[2],
      n = o.map((v, i) => v - u[i] * along2),
      l = Math.hypot(...n)
    return { hip, foot, knee: hip.map((v, i) => v + u[i] * m + (n[i] / l) * h) }
  })
  return { x, y, z, yaw, legs }
}

/** Sand in the shade. */
const SHADE = 0xcb8ba7
const WALLS = ['white', 'bone', 'cream', 'white', 'bone'],
  ROOFS = ['turq', 'coral', 'turq', 'teal', 'ochre', 'lilac']
export function city(w) {
  const g = w.s,
    r = rng(41),
    c = cityAt(0),
    part = (fn) => g.object({ kind: 'stone', hp: Infinity, moving: true, solid: false, name: 'city', detail: 0 }, fn)
  let body
  const legs = []
  g.far(() => {
    g.at(c.x, c.y, c.z, c.yaw, () => {
      body = part(() => town(g, r))
    })
    c.legs.forEach(({ hip, knee }) => {
      legs.push(
        ...[
          [hip, THIGH, 1.7, 1.15],
          [knee, SHIN, 1.2, 0.7]
        ].map(([at, len, r0, r1], i) =>
          // drawn lying along +Z; the mover stands it up
          g.at(at[0], at[1], at[2], 0, () =>
            part(() => {
              g.at({ pitch: Math.PI / 2 }, () => {
                g.lathe(
                  [
                    [r0 * 1.5, -0.4],
                    [r0 * 1.7, 1],
                    [r0, 2.4],
                    [r1, len - 1.6],
                    ...(i
                      ? [
                          [r1 * 1.2, len - 1.4],
                          [r1 * 3.6, len - 0.2],
                          [0, len + 0.1]
                        ]
                      : [[r1 * 1.4, len]])
                  ],
                  i ? 'cream' : 'bone',
                  { seg: 9, rings: i ? [] : [2] }
                )
                if (i) g.circle([0, 1, 0], 2.05, { ...THIN, seg: 12 })
              })
            })
          )
        )
      )
    })
  })
  tracks(w)
  w.mover(body, 'city', { pivot: [c.x, c.y, c.z], always: true, p: { x: c.x, y: c.y, z: c.z, yaw: c.yaw } })
  legs.forEach((id, i) => {
    const k = i >> 1,
      at = i % 2 ? c.legs[k].knee : c.legs[k].hip
    w.mover(id, 'leg', {
      pivot: at,
      always: true,
      p: { k, low: i % 2, at },
      // one hears it from far away, long before one looks up
      beat: i % 2 ? { by: 'footfalls', sound: 'tread', r: 260, reach: 300, here: true } : null,
      hit: i % 2 ? { r: 1.6, h: 5, at: [at[0], at[1], at[2] + SHIN - 1], kind: 'stone' } : null
    })
  })
}
/** It treads in the same places every time it comes round, so its footprints are always there, each as wide as a room. */
function tracks(w) {
  const g = w.s,
    n = 20
  for (const side of [1, -1])
    for (const s of list(side)) {
      const { x, z } = WAY.at(s, side * 20, {}),
        r = road.nearest(x, z, -1, {}),
        at = (a, R) => [x + Math.sin(a) * R, w.ground(x + Math.sin(a) * R, z + Math.cos(a) * R) + 0.05, z + Math.cos(a) * R],
        ring = (R, from, turn) => Array.from({ length: n + 1 }, (_, i) => at(from + (turn * i) / n, R))
      // (behind the crest of a road the lines of one that is too close would shine through)
      if (Math.max(Math.abs(r.d), r.dist) < r.w / 2 + 14) continue
      g.path(ring(2.9, 0, TAU).slice(0, -1), { ...THIN, closed: true })
      g.path(ring(3.7, 0.4, 2.2), FINE)
      // a hollow: the side toward the sun lies in the shade
      const a = Math.atan2(SUN[0], SUN[2]),
        out = ring(2.8, a - 1.5, 3),
        inner = ring(1.2, a - 1.5, 3)
      for (let i = 0; i < n; i++) g.quad(inner[i], out[i], out[i + 1], inner[i + 1], SHADE, { shard: 999 })
    }
}
/** Houses on a plate: the tall ones in the middle, domes, stairs, a lamp in some of the windows, washing. +Z is where it is going. */
function town(g, r) {
  const rim = corners(r, 13, 1, { rough: 0.05 }),
    ring = (k, z = 1.32) => rim.map(([x, y]) => [x * 15.5 * k, y * 15.5 * k * z])
  block(g, ring(0.42), -7.5, ring(0.86), -3.2, 'rose', { under: 'rose', pen: THIN, edges: FINE })
  block(g, ring(0.86), -3.2, ring(1), -1.2, 'ochre', { top: null, pen: THIN, edges: FINE })
  block(g, ring(1), -1.2, ring(1.02), 0, 'bone', { pen: PEN, edges: FINE })
  const taken = [],
    windows = (W, H, z, n) => {
      for (let i = 0; i < n; i++) {
        const x = r.range(-W / 2 + 0.6, W / 2 - 0.6),
          y = r.range(1, H - 1.4),
          s = r.range(0.35, 0.55)
        for (const o of [1, -1]) {
          const Q = [
            [x - s * 0.6, y, o * z],
            [x + s * 0.6, y, o * z],
            [x + s * 0.6, y + s * 2, o * z],
            [x - s * 0.6, y + s * 2, o * z]
          ]
          g.quad(...(o > 0 ? Q : Q.reverse()), r() < 0.3 ? 'saffron' : 'plum', { shard: 9 })
        }
      }
    }
  for (let i = 0, tries = 0; i < 24 && tries < 400; tries++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * 0.84,
      x = Math.sin(a) * d * 14,
      z = Math.cos(a) * d * 18.5,
      R = r.range(1.7, 3.1)
    if (taken.some(([p, q, s]) => Math.hypot(p - x, q - z) < (s + R) * 0.86)) continue
    taken.push([x, z, R])
    i++
    const H = (1 - d) * 17 + r.range(3.5, 8),
      wall = r.pick(WALLS),
      roof = r.pick(ROOFS),
      round = r() < 0.42
    g.at(x, 0, z, r.range(-0.3, 0.3), () => {
      if (round) {
        g.lathe(
          [
            [R * 0.86, 0],
            [R * 0.8, H],
            [R * 0.98, H + 0.05],
            [R * 0.98, H + 0.5]
          ],
          wall,
          { seg: 10, rings: [1, 3] }
        )
        g.lathe(
          Array.from({ length: 6 }, (_, k) => {
            const b = (k / 5) * 1.57
            return [Math.cos(b) * R * 0.96, H + 0.5 + Math.sin(b) * R * 1.15]
          }),
          roof,
          { seg: 10, rings: [] }
        )
        g.line([0, H + R * 1.6, 0], [0, H + R * 1.6 + 1.8, 0], THIN)
        windows(R * 0.9, H, R * 0.8, 5)
      } else {
        const W = R * 1.6,
          D = R * 1.5
        g.box(0, 0, 0, W, H, D, wall, { shard: 99, pen: THIN })
        if (r() < 0.5)
          g.extrude(
            [
              [-W / 2 - 0.25, H],
              [W / 2 + 0.25, H],
              [0, H + W * 0.62]
            ],
            -D / 2 - 0.25,
            D / 2 + 0.25,
            roof,
            { shard: 99, pen: THIN }
          )
        else {
          g.box(0, H, 0, W * 1.12, 0.45, D * 1.12, roof, { shard: 99, pen: THIN })
          g.box(W * 0.14, H + 0.45, 0, W * 0.5, r.range(1, 2.6), D * 0.5, wall, { shard: 99, pen: FINE })
        }
        windows(W, H, D / 2 + 0.02, 6)
      }
    })
  }
  // a pennant at the bow, a ladder that hangs far down, and somebody's lamp at the end of it
  g.line([0, 0, 19], [0, 7, 20.5], PEN)
  g.face(
    [
      [0, 6.9, 20.4],
      [0, 5.2, 20.1],
      [0, 6.4, 14.4]
    ],
    'coral',
    { both: true, shard: 99 }
  )
  for (const x of [-0.35, 0.35]) g.line([6 + x, -1, 12], [6 + x, -24, 12], THIN)
  for (let y = -2; y > -24; y -= 0.9) g.line([5.65, y, 12], [6.35, y, 12], FINE)
  g.blob(6, -24.6, 12, 0.6, 0.8, 0.6, 'saffron', { seg: 7, rough: 0 })
}
