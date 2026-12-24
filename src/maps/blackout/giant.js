// What was in the soup all the time. It wakes for the last lap, puts the lamp on for a hat, lays its arms across the road, and tries to put the plug back. It means well.
import { clamp, lerp, TAU } from '../../core/math.js'
import { ARMS, OWN, RUN, SKIN, SKINNED, STEADY, VAPOUR } from '../../ink/gel.js'
import { BOWL } from './bowl.js'
import { CYAN, ORANGE, PINK, road, VIOLET, WARM, WHITE, YELLOW } from './look.js'
import { F, MID, OUT, polar, tube } from './parts.js'
import { M } from './road.js'
import { FACE, PLUG } from './socket.js'

/** Where its head comes up: under the lamp. */
export const HEAD = { x: 34, z: 150 }
/** Where an arm comes down on the street, and where one lies over the highway. */
const STREET = 111,
  RING = M.ring + 108
const S = Math.sin,
  c01 = (x) => clamp(x),
  ease = (a, b, x) => {
    const t = c01((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }

// ---- the arms: each is a curve through nine points, worked out here once a frame and bent into shape by the graphics card (src/ink/gel.js)
const N = 9
/** The same curve as in the shader: where it is at a share u of its length. */
export function along(P, u, o = [0, 0, 0]) {
  const k = clamp(u, 0, 0.9999) * (N - 3),
    i = Math.floor(k),
    f = k - i,
    g = 1 - f,
    w = [g * g * g, 3 * f * f * f - 6 * f * f + 4, -3 * f * f * f + 3 * f * f + 3 * f + 1, f * f * f]
  for (let c = 0; c < 3; c++) o[c] = (w[0] * P[i][c] + w[1] * P[i + 1][c] + w[2] * P[i + 2][c] + w[3] * P[i + 3][c]) / 6
  return o
}
const at = (s, d, h = 0) => {
    const p = road.at(s, d, {})
    return [p.x, p.y + h, p.z]
  },
  ring = road.at(RING, 0, {}),
  over = (d, h) => [ring.x + Math.cos(ring.yaw) * d, ring.y + h, ring.z - Math.sin(ring.yaw) * d]
/** Nine points for an arm held up: it leaves the soup at bearing a and waves. */
const up = (a, h = 46, out = 1) =>
    [
      [5, -5],
      [7, 1],
      [10, 8],
      [14, 17],
      [16.5, 27],
      [16, 36],
      [15, 42],
      [18, 46],
      [24, 45]
    ].map(([r, y]) => [HEAD.x + S(a) * r * out, (y * h) / 46 + BOWL.soup * 0.6, HEAD.z + Math.cos(a) * r * out]),
  down = (a) => up(a).map(([x, , z], i) => [lerp(HEAD.x, x, 0.6), -16 + i * 1.4, lerp(HEAD.z, z, 0.6)]),
  mix = (A, B, k) => (k <= 0 ? A : k >= 1 ? B : A.map((p, i) => [lerp(p[0], B[i][0], k), lerp(p[1], B[i][1], k), lerp(p[2], B[i][2], k)]))
/** What each arm does, in the end. */
const LIE = [
    [29, -4, 146],
    [25, 5, 141],
    [21, 15, 134],
    [17, 22, 126],
    [14, 17, 117],
    [9.5, -1.3, 111.6],
    [-1, 0.25, STREET],
    [-12, 0.25, STREET],
    [-25, 0.2, STREET]
  ],
  arch = (s, h) => {
    const a = at(s, 0),
      b = at(s, -14),
      r = Math.atan2(a[0] - HEAD.x, a[2] - HEAD.z),
      d = Math.hypot(a[0] - HEAD.x, a[2] - HEAD.z),
      P = (k, y) => [HEAD.x + S(r) * d * k, y, HEAD.z + Math.cos(r) * d * k]
    return [
      P(0.12, -5),
      P(0.25, 6),
      P(0.42, 18),
      P(0.6, h),
      P(0.8, h + 2),
      [a[0], h, a[2]],
      [lerp(a[0], b[0], 0.6), h * 0.55, lerp(a[2], b[2], 0.6)],
      [b[0], -1, b[2]],
      [b[0], -5, b[2]]
    ]
  },
  ARCH1 = arch(M.bowl + 52, 17),
  ARCH2 = arch(M.bowl + 116, 16),
  /** the plug, held out in front of the socket */
  REACH = [
    [32, -5, 156],
    [31, 8, 161],
    [29, 24, 170],
    [27, 38, 184],
    [24, 46, 200],
    [20, 47, 214],
    [16, 43, 223],
    [13.6, 37, 227],
    [13, 33, 229]
  ],
  PUSH = [
    [32, -5, 156],
    [30, 8, 161],
    [26, 25, 170],
    [20, 40, 184],
    [12, 50, 198],
    [4, 52, 209],
    [-2, 49, 216],
    [-4.6, 45, 220.5],
    [-5, 43, 224]
  ],
  // the second time it leans on the highway to do it
  LEAN = [
    [32, -5, 156],
    [31, 10, 163],
    [28, 27, 176],
    [22, 26, 192],
    over(13, 1.2),
    over(1, -1.6),
    over(-12, 0.6),
    [1, 34, 226],
    [-5, 46, 224.5]
  ],
  CHOP = [
    [30, -5, 150],
    [26, 7, 151],
    [20, 20, 153],
    [13, 31, 155],
    [7, 36, 157],
    [3, 34, 158],
    [2, 28, 158.6],
    [3, 23, 159],
    [4, 19, 159]
  ],
  BEAR = [-2.7, 0.15, 1.35, 0.5, -1.75, 2.3]
/** The eased steps an arm goes through: [from second, to second, pose, how suddenly] */
const PLAN = [
    [
      [1.2, 2.6, up(BEAR[0])],
      [6.1, 6.55, LIE, 2.4],
      [29, 30.6, up(BEAR[0])],
      [62, 65, down(BEAR[0])]
    ],
    [
      [1.6, 3, up(BEAR[1])],
      [6.9, 7.5, ARCH1, 2],
      [30, 31.6, up(BEAR[1])],
      [62.5, 65.5, down(BEAR[1])]
    ],
    [
      [1.9, 3.3, up(BEAR[2])],
      [7.4, 8.1, ARCH2, 2],
      [31, 32.6, up(BEAR[2])],
      [62, 65, down(BEAR[2])]
    ],
    [
      [2.2, 3.6, up(BEAR[3])],
      [9, 12.4, REACH],
      [13, 16, PUSH],
      [19.6, 20.2, up(BEAR[3], 40), 1],
      [31, 34.4, LEAN],
      [44.5, 46.5, up(BEAR[3])],
      [47, 50.6, PUSH],
      [64, 66, down(BEAR[3])]
    ],
    [
      [1.5, 2.8, up(BEAR[4])],
      [4.6, 6, CHOP],
      [27, 28.6, up(BEAR[4])],
      [63, 66, down(BEAR[4])]
    ],
    [
      [2, 3.4, up(BEAR[5])],
      [62, 65, down(BEAR[5])]
    ]
  ],
  REST = BEAR.map(down)
/** How the plug travels, 0 hanging .. 1 in front of its socket, and how far it is in. s: seconds since the giant woke. */
export function plugged(s) {
  const go = Math.max(
      ease(13, 16, s) * (1 - (s > 19.5 ? 1 : 0)),
      ease(34, 37.6, s) * (1 - (s > 42.6 ? 1 : 0)),
      ease(47.4, 50.6, s) * (1 - (s > 64 ? 1 : 0))
    ),
    push = Math.max(ease(16.4, 17, s) * (s < 19.5 ? 1 : 0), ease(38.8, 39.4, s) * (s < 42.6 ? 1 : 0), ease(51, 51.6, s) * (s < 64 ? 1 : 0)),
    // out it comes, and swings on its lead until it has calmed down
    since = s > 64 ? s - 64 : s > 42.6 && s < 47.4 ? s - 42.6 : s > 19.5 && s < 34 ? s - 19.5 : -1
  return { go, push, since }
}
/** For a moment, everybody has light. Twice the fuse goes; the third time it holds, for a while. */
export function surge(s) {
  // on, a dip, and on for good: nobody should be flashed at
  const on = (a, b) => (s > a && s < b ? (s < a + 0.14 ? 0.6 : s < a + 0.34 ? 0.12 : lerp(0.5, 1, c01((s - a - 0.34) / 0.3))) : 0)
  return Math.max(on(17, 19.5), on(39.4, 42.6), on(51.6, 64))
}
/** All arms at second s of its being awake, t on the clock. */
export function arms(t, s) {
  return PLAN.map((steps, a) => {
    let P = REST[a],
      wild = 0
    for (const [t0, t1, pose, hard = 0] of steps) {
      if (s <= t0) break
      const u = c01((s - t0) / (t1 - t0)),
        k = hard ? u ** hard : u * u * (3 - 2 * u)
      P = mix(P, pose, k)
      wild = lerp(
        wild,
        pose === LIE || pose === ARCH1 || pose === ARCH2 || pose === LEAN
          ? 0.07
          : pose === PUSH || pose === REACH || pose === CHOP
            ? 0.3
            : 1,
        k
      )
    }
    // nothing about it is ever quite still
    return P.map(([x, y, z], i) => {
      const q = i * 0.17 * wild * i,
        w = t * 1.5 + a * 1.9 - i * 0.55
      return [x + S(w) * q * 0.62, y + S(w * 0.8 + 1) * q * 0.4, z + S(w * 1.1 + 2) * q * 0.62]
    })
  })
}

// ---- drawing it
const LONG = 60
function limb(w, a) {
  const g = w.s,
    fat = (u) => 2.7 * (1 - u) ** 0.55 + 0.28
  return g.bone(SKINNED + a, () =>
    g.at(HEAD.x, -400, HEAD.z, 0, () =>
      g.object({ kind: 'cloth', hp: Infinity, moving: true, solid: false, name: 'arm', detail: 0 }, () => {
        const n = 32,
          m = 10
        g.material(SKIN, () => {
          for (let i = 0; i < n; i++)
            for (let j = 0; j < m; j++) {
              const P = (p, q) => {
                const u = Math.min(1, p / n),
                  an = (q / m) * TAU,
                  r = fat(u) * (p >= n ? 0.1 : 1)
                return [S(an) * r, u * LONG, Math.cos(an) * r]
              }
              const Q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)],
                nn = Q.map(([x, , z]) => {
                  const l = Math.hypot(x, z) || 1
                  return [x / l, 0, z / l]
                })
              g.piece(
                Q.map((p) => g.xf(p)),
                [0, 1, 2, 0, 2, 3],
                nn,
                a % 2 ? 'pink' : 'violet',
                0
              )
            }
        })
        // suckers, two and two, on the side that looks at you
        for (let i = 0; i < 19; i++)
          for (const s of [-1, 1]) {
            const u = 0.13 + (i + (s > 0 ? 0.5 : 0)) * 0.0455,
              r = fat(u),
              an = Math.PI + s * 0.42,
              k = r * 0.3,
              P = Array.from({ length: 8 }, (_, j) => {
                const b = (j / 7) * TAU,
                  x = S(an) * r + Math.cos(an) * -S(b) * k,
                  z = Math.cos(an) * r + S(an) * S(b) * k,
                  l = (r + 0.1) / Math.hypot(x, z)
                return [x * l, u * LONG + Math.cos(b) * k, z * l]
              })
            tube(g, P, i % 3 ? CYAN : WHITE, { w: 1.7, kind: i % 2 ? RUN : STEADY })
          }
        for (const an of [0.5, -0.5, 1.6, -1.6])
          g.path(
            Array.from({ length: 23 }, (_, i) => [S(an) * fat(i / 22) * 1.01, (i / 22) * LONG, Math.cos(an) * fat(i / 22) * 1.01]),
            { ...OUT, kind: VIOLET, over: 0 }
          )
      })
    )
  )
}
/** The lead of the plug hangs in the same kind of curve. */
function lead(w) {
  const g = w.s
  return g.bone(SKINNED + ARMS - 1, () =>
    g.at(HEAD.x, -400, HEAD.z, 0, () =>
      g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'lead', detail: 0 }, () => {
        g.tube(
          Array.from({ length: 21 }, (_, i) => [0, (i / 20) * LONG, 0]),
          0.62,
          'steel',
          { seg: 6, lines: 2, cap: false, pen: { ...MID, kind: WHITE, over: 0 } }
        )
      })
    )
  )
}
function face(w) {
  const g = w.s,
    y = BOWL.soup,
    yaw = Math.atan2(0 - HEAD.x, 40 - HEAD.z),
    part = (key, p, fn, pivot = [HEAD.x, y, HEAD.z]) => {
      const id = g.bone(SKINNED + ARMS, () =>
        g.at(HEAD.x, y, HEAD.z, yaw, () =>
          g.object({ kind: 'cloth', hp: Infinity, moving: true, solid: false, name: 'octopus', detail: 0 }, () => fn(g))
        )
      )
      w.mover(id, key, { pivot, range: 600, always: true, p: { yaw, ...p } })
      return id
    }
  // the head: a bag that leans back a little, with a brow
  part('head', {}, (g) => {
    const prof = [
      [9.5, -5],
      [9.8, 1],
      [8.6, 5],
      [8.9, 8.5],
      [11, 13],
      [11.8, 18],
      [10.6, 23.5],
      [7.2, 27.6],
      [3, 29.6],
      [0.02, 30]
    ]
    g.wonk(
      (p) => [p[0], p[1], p[2] * (p[1] > 6 && p[2] > 0 ? 0.92 : 1) - Math.max(0, p[1] - 8) ** 1.5 * 0.055],
      () => {
        g.material(SKIN, () => g.lathe(prof, 'violet', { seg: 20, lines: false }))
        for (const an of [0.95, -0.95, 1.9, -1.9, 2.7, -2.7])
          g.path(
            prof.slice(1).map(([r, h]) => polar(r * 1.012, an, h)),
            { ...OUT, kind: PINK, over: 0 }
          )
        for (let i = 0; i < 15; i++) {
          const an = g.r.range(-2.9, 2.9),
            h = g.r.range(11, 25),
            k = g.r.range(0.5, 1.5),
            r = 11.6 - Math.abs(h - 18) * 0.24
          if (Math.abs(an) < 0.8 && h < 15) continue
          tube(
            g,
            Array.from({ length: 9 }, (_, j) => polar(r * 1.02, an + (Math.cos((j / 8) * TAU) * k) / r, h + S((j / 8) * TAU) * k)),
            i % 2 ? CYAN : PINK,
            { w: 1.6 }
          )
        }
        // the thing it blows through
        g.material(SKIN, () =>
          g.tube(
            [
              [8.6, 3.4, 2.5],
              [11, 4.6, 3.6],
              [12.6, 6.4, 4]
            ],
            [1.5, 1.2, 1.6],
            'pink',
            { seg: 8, lines: 0 }
          )
        )
      }
    )
    for (let i = 0; i < 4; i++)
      tube(
        g,
        Array.from({ length: 8 }, (_, j) => [12.8 + j * 0.5 + S(j * 1.1 + i) * 0.7, 7 + j * 1.5, 4.2 + Math.cos(j * 0.9 + i * 2) * 0.7]),
        WHITE,
        { kind: VAPOUR, w: 1.2 }
      )
    // eyes: big, round, sorry
    for (const s of [-1, 1])
      g.at({ x: s * 5.2, y: 7.6, z: 7.4, yaw: s * 0.42 }, () => {
        g.material('lamp', () => g.blob(0, 0, 0, 3.5, 3.4, 2.1, 'yellow', { seg: 14, rough: 0 }))
        g.circle([0, 0, 1.5], 3.3, { axis: 'z', seg: 18, color: ORANGE, w: 3, rank: 0, over: 0 })
      })
  })
  for (const s of [-1, 1]) {
    const c = [s * 5.2, 7.6, 7.4]
    part('pupil', { s, c }, (g) =>
      g.at({ x: c[0] + s * 0.86, y: c[1], z: c[2] + 1.95, yaw: s * 0.42 }, () => {
        g.face(
          Array.from({ length: 14 }, (_, i) => [-S((i / 14) * TAU) * 1.75, Math.cos((i / 14) * TAU) * 0.95, 0.35]),
          'dark',
          { ...F, tone: 0.5 }
        )
        g.circle([0.6, 0.35, 0.5], 0.3, { axis: 'z', seg: 7, color: WHITE, w: 2.6, rank: 0, over: 0 })
      })
    )
    part('lid', { s }, (g) =>
      g.at({ x: c[0], y: c[1], z: c[2], yaw: s * 0.42 }, () => {
        g.material(SKIN, () => g.blob(0, 0, 0, 3.72, 3.6, 2.45, 'violet', { seg: 14, rough: 0 }))
        tube(
          g,
          Array.from({ length: 9 }, (_, i) => [(i / 8 - 0.5) * 6.2, -0.7 - S((i / 8) * Math.PI) * 0.6, 2.6 - Math.abs(i / 8 - 0.5) * 2]),
          PINK,
          { w: 2.4 }
        )
      })
    )
  }
}
/** Rings that go out over the soup when something that size comes up through it. */
function rings(w) {
  const g = w.s
  for (let i = 0; i < 4; i++) {
    const id = g.bone(OWN, () =>
      g.at(HEAD.x, BOWL.soup + 0.25, HEAD.z, 0, () =>
        g.object({ kind: 'water', hp: Infinity, moving: true, solid: false, name: 'ring', detail: 0 }, () => {
          const R = 10.5 + i * 1.6
          tube(
            g,
            Array.from({ length: 31 }, (_, k) => polar(R + S(k * 2.3 + i) * 0.4, (k / 30) * TAU, 0.2 + 0.25 * S(k * 1.7))),
            i % 2 ? YELLOW : WARM,
            { w: 2.6 }
          )
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * TAU + i
            g.line(polar(R, a, 0.3), polar(R + 1.4, a + 0.05, 1.6 + g.r() * 2.6), { color: YELLOW, w: 1.8, rank: 0, over: 0 })
          }
        })
      )
    )
    w.mover(id, 'ripple', { pivot: [HEAD.x, BOWL.soup, HEAD.z], range: 400, always: true, p: { i } })
  }
}
function chopsticks(w) {
  const g = w.s,
    P = CHOP.map((p) => [...p]),
    tip = along(P, 1)
  for (const s of [-1, 1]) {
    const id = g.bone(OWN, () =>
      g.at(tip[0], tip[1], tip[2], 0, () =>
        g.object({ kind: 'wood', hp: Infinity, moving: true, solid: false, name: 'chopstick', detail: 0 }, () => {
          const L = [
            [s * 0.9, 6.5, 0],
            [s * 1.1, -11.2, 0]
          ]
          g.tube(L, [0.62, 0.26], 'red', { seg: 5, lines: 2, pen: { ...OUT, kind: PINK } })
          tube(
            g,
            [
              [L[0][0] + s * 0.66, 6.2, 0],
              [L[1][0] + s * 0.3, -11, 0]
            ],
            PINK,
            { w: 2.2 }
          )
          for (const k of [0.1, 0.16, 0.24])
            g.circle([lerp(L[0][0], L[1][0], k), lerp(L[0][1], L[1][1], k), 0], 0.72, { seg: 7, color: YELLOW, w: 2, rank: 0, over: 0 })
        })
      )
    )
    w.mover(id, 'chop', { pivot: [tip[0], tip[1] + 6, tip[2]], range: 500, always: true, p: { s, tip } })
  }
}
export function giant(w) {
  const g = w.s,
    ids = []
  for (let a = 0; a < ARMS - 1; a++) ids.push(limb(w, a))
  ids.push(lead(w))
  w.mover(ids, 'giant', { pivot: [HEAD.x, 0, HEAD.z], range: 600, always: true })
  face(w)
  rings(w)
  chopsticks(w)
  // the last lap is announced one bend early: it needs a run-up, and you should see it from the hook
  const p = road.at(M.dive - 4, 0, {}),
    q = road.at(RING - 6.4, 0, {}),
    b = road.at(M.bowl + 40, 0, {}),
    // the plug goes home, a moment later the whole city has light, and then it has not
    inOut = (home, out) =>
      [
        [home - 0.3, 'plug'],
        [home + 0.35, 'power'],
        [out, 'fuse']
      ].map(([after, sound]) => ({ after, sound, reach: 900, x: FACE.x, z: FACE.z }))
  w.cue('giant', {
    x: p.x,
    z: p.z,
    y: p.y,
    r: 15,
    lap: 'bell',
    then: [
      { after: 0.05, sound: 'waking', reach: 900, x: HEAD.x, z: HEAD.z },
      { after: 1.0, sound: 'splash', reach: 500, x: HEAD.x, z: HEAD.z },
      { after: 2.2, sound: 'roarbig', reach: 700, x: HEAD.x, z: HEAD.z },
      {
        after: 6.5,
        stomp: 0.8,
        x: 0,
        z: STREET,
        ramp: { x: -2, y: 0, z: STREET - 6.4, yaw: 0, len: 6.4, w: 17.4, rise: 1.15, life: 22.4, look: 'none' },
        punch: 0.6
      },
      { after: 6.55, blast: { x: -14.4, z: STREET, y: 1, r: 4.6, power: 14 } },
      { after: 7.5, stomp: 0.6, x: b.x, z: b.z },
      ...inOut(17, 19.5),
      {
        after: 34.3,
        stomp: 0.7,
        x: q.x,
        y: q.y,
        z: q.z,
        ramp: { x: q.x, y: q.y, z: q.z, yaw: road.at(RING - 3, 0, {}).yaw, len: 6.4, w: 17, rise: 1.0, life: 10.1, look: 'none' }
      },
      ...inOut(39.4, 42.6),
      ...inOut(51.6, 64),
      { after: 52.4, sound: 'fireworks', reach: 900 },
      { after: 53, sound: 'cheer', reach: 900 }
    ]
  })
}

// ---- how it moves. All of these ask the cue when it went off
const awake = (t, m) => {
  const a = m?.cues?.giant?.at ?? -1
  return a < 0 ? -1 : t - a
}
/** How far out of the soup it is. */
const risen = (s) => (s < 0 ? 0 : ease(0.5, 2.7, s) * (1 - ease(61, 66, s)))
/** The lamp ends up on its head. 0: hanging, 1: hat */
const hatted = (s) => (s < 0 ? 0 : ease(1.6, 2.7, s) * (1 - ease(61, 64, s)))
const plugAt = (t, s) => {
  const { go, push, since } = s < 0 ? { go: 0, push: 0, since: -1 } : plugged(s),
    k = go * go * (3 - 2 * go),
    fall = since < 0 ? 0 : Math.exp(-since * 0.32),
    a = 0.05 * S(t * 0.71) * (1 - k) + 0.62 * fall * S(since * 1.5 + 0.9),
    L = 46,
    hang = [
      PLUG.x + S(a) * L * 0.9,
      PLUG.y + L - Math.cos(a) * L,
      PLUG.z - 0.6 * fall * Math.abs(S(since * 1.1)) * 6 + S(t * 0.53) * 0.8 * (1 - k)
    ]
  return {
    x: lerp(hang[0], FACE.x, k),
    y: lerp(hang[1], FACE.y + 2.5, k) + 5 * S(k * Math.PI),
    z: lerp(hang[2], FACE.z - 15.6, k) + 6.2 * push + 0.16 * S(t * 31) * push * (go > 0.99 ? 1 : 0),
    pitch: (-Math.PI / 2) * k,
    roll: a * (1 - k),
    yaw: 0.6 * S(t * 0.21) * (1 - k)
  }
}
const LEAD = Array.from({ length: N }, () => [0, 0, 0])
export const GIANT = {
  giant: (t, since, p, o, m) => {
    const s = awake(t, m),
      U = m?.page?.u,
      A = U?.uArm?.value
    if (!A) return
    const P = s < 0 ? null : arms(t, s)
    for (let a = 0; a < ARMS - 1; a++)
      for (let i = 0; i < N; i++) P ? A[a * N + i].set(P[a][i][0], P[a][i][1], P[a][i][2], 1) : A[a * N + i].set(0, -500 - i, 0, 1)
    // the lead: from the roof down to the back of the plug, with some to spare
    const q = plugAt(t, s),
      k = -q.pitch / (Math.PI / 2),
      b = [q.x + S(-q.roll) * -2 * (1 - k), q.y + 2.6 * (1 - k), q.z - 2.6 * k],
      r = [PLUG.x + 2, 80, PLUG.z + 5]
    for (let i = 0; i < N; i++) {
      const u = (i - 1) / (N - 3),
        sag = S(c01(u) * Math.PI) * (14 * k + 0.6)
      LEAD[i][0] = lerp(r[0], b[0], u) + sag * 0.35
      LEAD[i][1] = lerp(r[1], b[1], u) - sag * 0.8
      LEAD[i][2] = lerp(r[2], b[2] - 5 * k * c01(u), u) - sag * 0.55
      A[(ARMS - 1) * N + i].set(...LEAD[i], 1)
    }
    U.uSurge.value = s < 0 ? 0 : surge(s)
  },
  plug: (t, since, p, o, m) => {
    const q = plugAt(t, awake(t, m))
    o.x = q.x - PLUG.x
    o.y = q.y - PLUG.y
    o.z = q.z - PLUG.z
    o.pitch = q.pitch
    o.roll = q.roll
    o.yaw = q.yaw
  },
  head: (t, since, p, o, m) => lift(t, awake(t, m), p, o, m),
  /** they look at you, wherever you are */
  pupil: (t, since, p, o, m) => {
    const s = awake(t, m)
    lift(t, s, p, o, m)
    const me = m?.me
    if (!me || s < 0) return
    const far = Math.hypot(me.x - HEAD.x, me.z - HEAD.z),
      dn = clamp((BOWL.soup + 8 - me.y) / Math.max(20, far), -0.2, 0.7),
      a = turnTo(t, s, p, m),
      side = clamp(0.9 * S(a.want - a.is), -0.8, 0.8)
    const c = Math.cos(o.yaw + p.yaw),
      q = S(o.yaw + p.yaw)
    o.x += c * side
    o.z -= q * side
    o.y -= dn * 1.5
  },
  /** it blinks, and it shuts its eyes when the fuse goes */
  lid: (t, since, p, o, m) => {
    const s = awake(t, m),
      u = (t * 0.27) % 1,
      shut = u < 0.035 || (u > 0.07 && u < 0.1) || (s > 19.4 && s < 20.6) || (s > 42.5 && s < 43.8) || (s > 0 && s < 3.1)
    lift(t, s, p, o, m)
    if (!shut) o.y -= 200
  },
  ripple: (t, since, p, o, m) => {
    const s = awake(t, m)
    if (s < 0.3 || s > 66) {
      o.y = -80
      return
    }
    o.y = 0.5 * S(t * 3 + p.i * 1.7) - (s > 5 ? 0.6 : 0) - p.i * 0.1
    o.yaw = t * 0.1 * (p.i % 2 ? 1 : -1)
  },
  chop: (t, since, p, o, m) => {
    const s = awake(t, m)
    if (s < 3.4 || s > 63) {
      o.y = -200
      return
    }
    const P = arms(t, s)[4],
      e = along(P, 0.97),
      snap = Math.max(0, S(t * 5.2)) ** 3 * (s > 6 && s < 28 ? 1 : 0.2)
    o.x = e[0] - p.tip[0]
    o.y = e[1] - p.tip[1]
    o.z = e[2] - p.tip[2]
    o.roll = p.s * (0.16 - 0.24 * snap)
    o.pitch = 0.12 * S(t * 1.3)
  }
}
/** Which way the head should look (at you) and which way it does (it is not in a hurry to turn all the way). */
function turnTo(t, s, p, m) {
  const me = m?.me,
    want = me ? Math.atan2(me.x - HEAD.x, me.z - HEAD.z) : p.yaw,
    d = Math.atan2(S(want - p.yaw), Math.cos(want - p.yaw))
  return { want, is: p.yaw + d * 0.86 }
}
function lift(t, s, p, o, m) {
  const k = risen(s)
  o.y = lerp(-46, 0, k) + (s > 0 ? 0.6 * S(t * 1.15) + 1.6 * Math.exp(-Math.max(0, s - 2.6) * 1.4) * S(Math.max(0, s - 2.6) * 5) : 0)
  if (s < 0) return
  const a = turnTo(t, s, p, m).is - p.yaw
  o.yaw = Math.atan2(S(a), Math.cos(a))
  // it pulls its head in when the fuse goes
  o.y -=
    2.4 *
    (Math.exp(-Math.max(0, s - 19.5) * 1.6) * (s > 19.5 && s < 30 ? 1 : 0) + Math.exp(-Math.max(0, s - 42.6) * 1.6) * (s > 42.6 ? 1 : 0))
}
/** Where the lamp is when it is a hat: metres from where it hangs. */
export function hat(t, m, o) {
  const s = awake(t, m),
    k = hatted(s)
  if (k <= 0) return 0
  const q = {}
  lift(t, s, { yaw: 0 }, q, null)
  o.y = lerp(o.y, q.y - 6.6, k)
  o.x = lerp(o.x, 1.2, k)
  o.z = lerp(o.z, 1.5, k)
  o.roll = lerp(o.roll, 0.1 + 0.02 * S(t * 1.15), k)
  o.pitch = lerp(o.pitch, 0.08, k)
  return k
}
