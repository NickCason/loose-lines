// The giant. All through the race the road leads through the bones of one of them. On the last lap a living one comes by.
// It swims in the sand: first a fin beside the road, then its back, like a hill that was not there before, then a long shadow that goes under the road and lifts it.
// From the bridge one sees it dive: it stands on its head, and the tail goes down last. And when everybody comes home over the lake, it leaps.
import { clamp, lerp, rng, smooth, TAU } from '../../core/math.js'
import { Road } from '../../core/road.js'
import { ALOFT, FLIGHT, LENGTH as LONG, PLUMES, SPINE, WHALE } from '../../ink/clear.js'
import { beside } from './canyon.js'
import { height, SUN } from './land.js'
import { mirrored } from './mirror.js'
import { FINE, PEN, THIN } from './rock.js'
import { M, road } from './road.js'

const NODES = 16,
  WHOLE = { shard: 999 },
  /** Seven corners make one flat round spot. */
  STAR = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6]

// ---- the body, drawn straight
/** [share of the way from nose to tail, half its width, height above the middle, depth below it] */
const HULL = [
  [0, 0.5, 0.3, 0.6],
  [0.02, 2.9, 1.7, 2.2],
  [0.06, 4.9, 2.9, 3.9],
  [0.13, 6.7, 4.2, 6],
  [0.22, 7.9, 5.3, 7.6],
  [0.32, 8.3, 6, 8.2],
  [0.44, 7.8, 6, 7.4],
  [0.56, 6.5, 5.4, 5.9],
  [0.68, 4.7, 4.5, 4.2],
  [0.79, 3, 3.4, 2.8],
  [0.89, 1.7, 2.2, 1.7],
  [0.96, 1, 1.2, 0.9]
]
/** A place on its skin: t from nose to tail, turn from the ridge of the back (0) to the belly (PI). */
function skin(t, turn, out = 0) {
  let i = 1
  while (i < HULL.length - 1 && HULL[i][0] < t) i++
  const a = HULL[i - 1],
    b = HULL[i],
    p = HULL[Math.max(0, i - 2)],
    q = HULL[Math.min(HULL.length - 1, i + 1)],
    f = (t - a[0]) / (b[0] - a[0]),
    v = (k) => {
      const m = ((b[k] - p[k]) / (b[0] - p[0] || 1)) * (b[0] - a[0]),
        n = ((q[k] - a[k]) / (q[0] - a[0] || 1)) * (b[0] - a[0])
      return a[k] + f * (m + f * (3 * (b[k] - a[k]) - 2 * m - n + f * (m + n - 2 * (b[k] - a[k]))))
    },
    c = Math.cos(turn)
  return [Math.sin(turn) * (v(1) + out), ALOFT + c * ((c > 0 ? v(2) : v(3)) + out), (0.5 - t) * LONG]
}
/** Where the dark back ends and the pale belly begins. */
const water = (t) => 1.98 + 0.2 * Math.sin(t * 8.5 + 0.4) - 0.5 * smooth(0.6, 0.95, t)

function draw(g) {
  const r = rng(77),
    ROWS = 30,
    norm = (p) => {
      const l = Math.hypot(...p) || 1
      return p.map((v) => v / l)
    }
  g.bone(16, () => {
    const at = (i) => 0.96 * (i / ROWS) ** 1.12,
      turns = (t, k) => (k <= 6 ? (water(t) * k) / 6 : lerp(water(t), Math.PI, (k - 6) / 4))
    for (let i = 0; i < ROWS; i++)
      for (let k = 0; k < 10; k++)
        for (const q of [1, -1]) {
          const P = [
              [at(i), k],
              [at(i), k + 1],
              [at(i + 1), k + 1],
              [at(i + 1), k]
            ].map(([t, j]) => skin(t, q * turns(t, j))),
            N = P.map((p) => norm([p[0] * 0.8, p[1] - ALOFT, 0]))
          q > 0
            ? g.piece(P, [0, 1, 2, 0, 2, 3], N, k < 6 ? 'whale' : 'bone')
            : g.piece([...P].reverse(), [0, 1, 2, 0, 2, 3], [...N].reverse(), k < 6 ? 'whale' : 'bone')
        }
    const line = (f, n, pen) => {
      for (const q of [1, -1])
        g.path(
          [...Array(n + 1).keys()].map((i) => f(i / n, q)),
          pen
        )
    }
    line((u, q) => skin(0.96 * u ** 1.1, q * water(0.96 * u ** 1.1), 0.03), 34, THIN)
    // the pleats of its throat, the mouth, the eye
    for (let k = 1; k <= 5; k++)
      line((u, q) => skin(0.03 + u * (0.5 - k * 0.02), q * lerp(water(0.03 + u * 0.4), Math.PI, k / 5.6), 0.04), 18, FINE)
    line((u, q) => skin(0.004 + u * 0.19, q * (1.72 + 0.24 * Math.sin(u * 3)), 0.05), 9, PEN)
    for (const q of [1, -1]) {
      const [x, y, z] = skin(0.2, q * 1.66, 0.05)
      g.blob(x, y, z, 0.3, 0.5, 0.7, 'white', { seg: 8, rough: 0 })
      g.blob(x + q * 0.2, y, z, 0.2, 0.3, 0.38, 'plum', { seg: 7, rough: 0 })
      g.path(
        [-1, -0.4, 0.3, 1].map((v) => [x + q * 0.1, y + 0.75 - 0.3 * v * v, z + v]),
        THIN
      )
    }
    // stars on its back
    for (let i = 0; i < 46; i++) {
      const t = 0.08 + 0.74 * r(),
        a = (r() - 0.5) * 2.9,
        R = 0.16 + 0.42 * r() ** 2.4,
        c = skin(t, a, 0.06),
        u = norm([Math.cos(a), -Math.sin(a), 0]),
        n = 7,
        P = [...Array(n).keys()].map((j) => {
          const b = (j / n) * TAU
          return [c[0] + u[0] * Math.cos(b) * R, c[1] + u[1] * Math.cos(b) * R, c[2] + Math.sin(b) * R]
        }),
        N = norm([Math.sin(a), Math.cos(a), 0])
      g.piece(P, STAR, N, 'bone')
      g.piece([...P].reverse(), STAR, N, 'bone')
    }
    fins(g)
    // somebody lives there too
    const [, y, z] = skin(0.33, 0)
    g.at(0, y - 0.2, z, 0.5, () => {
      g.box(0, 0, 0, 2.6, 2.3, 2.2, 'white', { shard: 99, pen: FINE })
      g.extrude(
        [
          [-1.6, 2.2],
          [1.6, 2.2],
          [0, 3.8]
        ],
        -1.4,
        1.4,
        'coral',
        { shard: 99, pen: FINE }
      )
      g.quad([-0.35, 0, 1.12], [0.35, 0, 1.12], [0.35, 1.4, 1.12], [-0.35, 1.4, 1.12], 'teal', { shard: 99 })
    })
    g.line([0.8, y - 0.3, z - 4], [0.8, y + 5.4, z - 4.4], PEN)
    g.face(
      [
        [0.8, y + 5.3, z - 4.4],
        [0.8, y + 4.1, z - 4.4],
        [0.9, y + 4.9, z - 8.4]
      ],
      'saffron',
      { both: true, shard: 99 }
    )
  })
}
/** Flat things that stick out: P is a list of [front edge, back edge] pairs from root to tip, d half the thickness at the root. */
function fins(g) {
  const Y = ALOFT,
    blade = (P, up, down, d) => {
      const n = P.length
      for (let i = 0; i < n - 1; i++) {
        const k = (j) => d * (1 - j / (n - 1)),
          mid = (j, o) => P[j][0].map((v, c) => v * 0.6 + P[j][1][c] * 0.4 + (c === 1 ? o * k(j) : 0))
        for (const o of [1, -1])
          for (const s of [0, 1]) {
            const Q = [P[i][s], P[i + 1][s], mid(i + 1, o), mid(i, o)]
            const flip = (Q[1][0] - Q[0][0]) * (Q[3][2] - Q[0][2]) - (Q[1][2] - Q[0][2]) * (Q[3][0] - Q[0][0]) > 0 !== o < 0
            g.quad(...(flip ? Q : [...Q].reverse()), o > 0 ? up : down, WHOLE)
          }
      }
      g.path(
        P.map((p) => p[0]),
        PEN
      )
      g.path(
        P.map((p) => p[1]),
        PEN
      )
      g.line(P[n - 1][0], P[n - 1][1], PEN)
    }
  for (const q of [1, -1]) {
    // arms as long as a street is wide
    blade(
      [
        [
          [q * 6.4, Y - 2.6, 20],
          [q * 6.4, Y - 3, 12]
        ],
        [
          [q * 12, Y - 4.2, 17.6],
          [q * 11.4, Y - 4.6, 9.8]
        ],
        [
          [q * 18, Y - 5.6, 12.6],
          [q * 16.8, Y - 5.8, 5.6]
        ],
        [
          [q * 23.6, Y - 6.2, 5.6],
          [q * 21.8, Y - 6.3, 0.2]
        ],
        [
          [q * 27.6, Y - 6, -3],
          [q * 26.8, Y - 6, -4.6]
        ]
      ],
      'whale',
      'bone',
      0.75
    )
    // the tail
    blade(
      [
        [
          [0, Y + 0.4, -35],
          [0, Y + 0.4, -41.6]
        ],
        [
          [q * 4.6, Y + 0.7, -36.8],
          [q * 4, Y + 0.7, -43.2]
        ],
        [
          [q * 9, Y + 1.2, -39.8],
          [q * 8, Y + 1.2, -44.4]
        ],
        [
          [q * 13.2, Y + 1.9, -44.6],
          [q * 12.8, Y + 1.9, -45.4]
        ]
      ],
      'whale',
      'bone',
      0.6
    )
  }
  // the fin that is seen first
  const F = [
    [5.2, 1],
    [7.6, -2.2],
    [10, -5.6],
    [12.2, -9.2],
    [13.8, -13.4],
    [11.4, -11.6],
    [9, -10.6],
    [7, -10.6],
    [4.8, -11.8]
  ].map(([y, z]) => [0, Y + y, z])
  for (const o of [0.45, -0.45]) {
    const P = F.map(([, y, z]) => [o * (1 - (y - Y - 5) / 9), y, z])
    g.face(o > 0 ? [...P].reverse() : P, 'whale', { shard: 5 })
  }
  g.path(F, PEN)
}

export function whale(w) {
  const g = w.s,
    r = rng(5)
  let id
  g.far(() => {
    const twin = mirrored(w, () => {
      id = g.at(0, ALOFT, 0, 0, () =>
        g.object({ kind: 'cloth', hp: Infinity, moving: true, solid: false, name: 'whale', detail: 0 }, () =>
          g.at(0, -ALOFT, 0, 0, () => draw(g))
        )
      )
    })
    // sand that comes up with it, runs off it, and closes over it
    mirrored(w, () => {
      for (const [kind, n] of [
        [3, 150],
        [4, 170],
        [5, 230]
      ])
        g.at(0, 600, 0, 0, () =>
          g.object({ kind: 'none', moving: true, solid: false, detail: 0 }, () =>
            g.bone(kind, () => {
              for (let i = 0; i < n; i++) g.line([0, 0, 0], [0, 1, 0], { ...PEN, rank: 0, w: r.range(1, 2.4) })
            })
          )
        )
    })
    // the acts, and last of all whoever puts the body where the latest of them wants it
    ACTS.forEach(({ trigger }, k) => {
      const c = trigger(),
        last = k === ACTS.length - 1
      w.mover(last ? [id, twin(id)] : [], 'whale', {
        pivot: [0, 0, 0],
        always: true,
        p: { k, last },
        trigger: { ...c, lap: 'last', again: 75 }
      })
    })
    // and the ground feels it when it comes down
    const { x, z } = at2(M.bones + 2),
      down = { x: LEAP.x1, z: LEAP.z1, y: 0 }
    w.cue('landing', { x, z, r: 26, lap: 'last', again: 75, then: [{ ...down, after: LEAP.wait + LEAP.T * 0.95, stomp: 1.2, reach: 420 }] })
  })
}

// ---- how it swims
/** Where it notices whoever comes. */
const NEAR = M.hand + 96,
  /** Where it goes under the road, and lifts it. */
  UNDER = { s: M.crest3 + 14, len: 10, rise: 1.5, after: 5, life: 10 }
/** What the ramp looks like that comes with it: a swell in the sand, right across the road. */
export function swell(w) {
  const p = road.at(UNDER.s, 0, {}),
    g = w.s,
    n = 10,
    W = p.w / 2 + 3,
    id = g.at(p.x, p.y, p.z, p.yaw, () =>
      g.object({ kind: 'none', hp: Infinity, moving: true, solid: false, detail: 0 }, () => {
        // as Ramps in src/race/ramps.js has it: a round foot, then straight to the lip
        const up = (t) => (t < 0.5 ? t * t : t - 0.25) / 0.75,
          at = (i, x) => [x * W, UNDER.rise * up(i / n), (UNDER.len * i) / n]
        for (let i = 0; i < n; i++) g.quad(at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1), 'road', { shard: 4 })
        for (let k = 0; k < 6; k++) {
          const x = 1 - (k / 6) * 2,
            y = x - 1 / 3
          g.quad(at(n, x), at(n, y), [y * W, -0.2, UNDER.len + 3], [x * W, -0.2, UNDER.len + 3], 'sand', WHOLE)
        }
        g.line(at(n, 1), at(n, -1), PEN)
        for (const i of [4, 7]) g.line(at(i, 0.9), at(i, -0.86), FINE)
      })
    )
  w.mover(id, 'swell', {
    pivot: [p.x, p.y, p.z],
    range: 500,
    p: { after: UNDER.after, life: UNDER.life },
    trigger: {
      ...at2(NEAR),
      r: 26,
      lap: 'last',
      again: 75,
      ramp: { x: p.x, z: p.z, yaw: p.yaw, len: UNDER.len, w: W * 2, rise: UNDER.rise, after: UNDER.after, life: UNDER.life, look: 'none' }
    }
  })
}
/** A way through the desert, [x, z] every now and then, and how deep it swims along it: [metres along, metres from the ground to the middle of its body]. */
function way(points, depth) {
  const W = new Road(
      points.map(([x, z]) => [x, z, 0, 10]),
      { closed: false, step: 2 }
    ),
    H = []
  for (let s = 0; s <= W.length; s += 4) {
    const p = W.at(s, 0, {})
    H.push(height(p.x, p.z, road.nearest(p.x, p.z, -1, {})))
  }
  const deep = (s) => {
    let i = 1
    while (i < depth.length - 1 && depth[i][0] < s) i++
    const a = depth[i - 1],
      b = depth[i]
    return lerp(a[1], b[1], smooth(a[0], b[0], s))
  }
  return {
    length: W.length,
    at(s, out) {
      W.at(s, 0, out)
      const over = s - clamp(s, 0, W.length - 0.1),
        f = clamp(s / 4, 0, H.length - 1.01),
        i = Math.floor(f)
      out.x += Math.sin(out.yaw) * over
      out.z += Math.cos(out.yaw) * over
      out.ground = lerp(H[i], H[i + 1], f - i)
      out.y = out.ground - deep(s)
      return out
    }
  }
}
const pts = (from, to, step, side, gap) => {
  const P = []
  for (let s = from; s <= to; s += step) {
    const p = beside(s, side, typeof gap === 'function' ? gap(s) : gap)
    P.push([p.x, p.z])
  }
  return P
}
const lazy = (f) => {
  let v
  return () => (v ??= f())
}
/** Beside the road toward the dunes, and then under it. At 8 metres only the fin is out, at -5 the whole back. */
const BESIDE = lazy(() =>
  way(
    [
      ...pts(M.hand + 34, M.crest2 + 40, 18, 1, 15),
      ...pts(M.crest2 + 58, M.door + 60, 16, 1, (s) => lerp(13, -76, smooth(M.crest2 + 40, M.door + 34, s)))
    ],
    [
      [105, 13],
      [145, 8.6],
      [186, 8],
      [228, -5],
      [266, 9],
      [296, 13],
      [420, 16]
    ]
  )
)
/** The dive, seen from the bridge: where, which way it swims (away from whoever looks), and how high the end of its tail gets. */
const DIVE = { x: 32, z: -181, yaw: 0.68, up: 30 }
/** The leap: from the dunes on the left of the lake to the dunes on its right, slowly, over the road and everybody on it. */
const LEAP = { x0: 138, z0: 214, x1: -118, z1: 18, H: 37, T: 8.6, wait: 0.3 }
const ACTS = [
  {
    trigger: () => ({ ...at2(NEAR), r: 26 }),
    length: 7,
    // as fast as a car, some way ahead of it, so that it is under the road before anybody gets there
    pose: (s, t) => swim(BESIDE(), 158 + 27 * s + 0.86 * s * s, s, t)
  },
  {
    // (this is close enough to the way over the table, too)
    trigger: () => ({ ...at2(M.mesa + 252), r: 30, sound: 'whale' }),
    length: 10,
    pose: dive
  },
  {
    trigger: () => ({ ...at2(M.bones + 2), r: 26, sound: 'whale' }),
    length: 12.5,
    pose: leap
  }
]
function at2(s) {
  const p = road.at(s, 0, {})
  return { x: p.x, z: p.z, y: p.y }
}
const P = {}
/** Along a way, q metres from its beginning; it comes up out of the depth first. */
function swim(W, q, s, t) {
  const deep = 9 * (1 - smooth(0, 1.2, s))
  for (let i = 0; i < NODES; i++) {
    W.at(q + (0.5 - i / (NODES - 1)) * LONG, P)
    // the tail beats, slowly
    const beat = Math.sin(t * 1.9 - i * 0.34) * 1.7 * (i / NODES) ** 2
    SPINE.value[i].set(P.x, P.y + beat - deep, P.z, 0)
  }
  W.at(q, P)
  const in1 = smooth(0, 1.2, s) * (1 - smooth(0.92 * W.length, W.length, q))
  WHALE.value.set(P.x, P.z, P.yaw, LONG * in1)
}
function dive(s, t) {
  const { x, z, yaw, up } = DIVE,
    ux = Math.sin(yaw),
    uz = Math.cos(yaw),
    ground = height(x, z, road.nearest(x, z, -1, {})),
    over = smooth(1, 2.7, s),
    step = LONG / (NODES - 1)
  // from the tail to the nose: ahead by h, up at y
  let h = lerp(-44, -3, over),
    y = ground + lerp(-5, up, over) - 13 * (1 - smooth(0.3, 1.2, s)) - 46 * Math.max(0, (s - 3.1) / 1.9) ** 1.7
  for (let i = NODES - 1; i >= 0; i--) {
    SPINE.value[i].set(x + ux * h, y, z + uz * h, 0)
    const down = lerp(lerp(-0.25, 1.42, over) + 0.07 * Math.sin(t * 1.7), lerp(0.4, 1.5, over), smooth(0, 0.7, 1 - i / (NODES - 1)))
    h += step * Math.cos(down)
    y -= step * Math.sin(down)
  }
  WHALE.value.set(x + ux * 8, z + uz * 8, yaw, LONG * smooth(0, 1, s) * (1 - smooth(1.6, 3.6, s)))
  // it blows before it goes down, sand runs off its tail, and closes over it
  PLUMES.value[0].set(x + ux * 26, ground, z + uz * 26, t - s + 0.6)
  PLUMES.value[1].set(x, ground, z, t - s + 4.1)
  FLIGHT.value[0].set(x - ux, z - uz, x + ux, z + uz)
  FLIGHT.value[1].set(ground + up, 2.4, t - s + 1.6, 1)
}
function leap(s, t) {
  const L = LEAP,
    fast = Math.hypot(L.x1 - L.x0, L.z1 - L.z0) / L.T,
    now = s - L.wait,
    yaw = Math.atan2(L.x1 - L.x0, L.z1 - L.z0)
  for (let i = 0; i < NODES; i++) {
    const u = (now + ((0.5 - i / (NODES - 1)) * LONG * 0.82) / fast) / L.T
    SPINE.value[i].set(
      lerp(L.x0, L.x1, u),
      4 * L.H * u * (1 - u) - 2 + 0.8 * Math.sin(t * 1.5 - i * 0.3) * (i / NODES) ** 2,
      lerp(L.z0, L.z1, u),
      1.15 * smooth(0.05, 0.62, u)
    )
  }
  const u = clamp(now / L.T, -0.15, 1.15),
    y = Math.max(0, 4 * L.H * u * (1 - u)) / SUN[1],
    half = (LONG * 0.4) / fast / L.T
  WHALE.value.set(lerp(L.x0, L.x1, u) - SUN[0] * y, lerp(L.z0, L.z1, u) - SUN[2] * y, yaw, LONG)
  PLUMES.value[0].set(L.x0 - 10, 0, L.z0, t - s + L.wait - half * L.T)
  PLUMES.value[1].set(L.x1 + 6, 0, L.z1, t - s + L.wait + (1 - half) * L.T)
  FLIGHT.value[0].set(L.x0, L.z0, L.x1, L.z1)
  FLIGHT.value[1].set(L.H, L.T, t - s + L.wait, 1)
}
/** What has been set off, and how long ago. Written anew in every picture by the movers, one after the other, so that the last of them knows. */
const since = ACTS.map(() => -1)
export function act(p, t, s) {
  since[p.k] = s
  if (!p.last) return
  let k = -1
  since.forEach((q, i) => {
    if (q >= 0 && q < ACTS[i].length && (k < 0 || q < since[k])) k = i
  })
  if (k < 1) FLIGHT.value[1].w = 0
  if (k >= 0) ACTS[k].pose(since[k], t)
  else {
    for (const n of SPINE.value) n.y = -900
    WHALE.value.w = 0
    if (since[2] < 0) for (const q of PLUMES.value) q.w = -99
  }
}
