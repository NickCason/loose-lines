// The cat of Nonna Pia: how it is drawn, piece by piece, and how the pieces hang together. What it does all day is in hunt.js.
// Its own frame: +Z ahead, +X its left, the ground at 0. Metres and radians throughout. It is sixteen metres long without the tail.
import { framed, GONE, mix, mul, set, spun, TAU, turned } from './turn.js'

const NAME = 'IL GATTO DI NONNA PIA',
  HEAD = 1.68, // the head is drawn small and then enlarged by this
  UPPER = 3.8, // length of the upper half of a leg, and of the lower
  LOWER = 3.7,
  ANKLE = 1.05, // height of the ankle above the sole
  LINK = 1.95, // from one joint of the tail to the next
  EYE = { x: 0.98, y: 0.12, z: 1.62, yaw: 0.34 } // where the left eye lies on the head, and how far it looks to its side
export const TAIL = 8

/** Standing about, thinking of nothing. Every other pose says what is different. */
export const STAND = {
  // where: the point on the ground under its middle; then the whole cat tipped forward (+ nose down) and to its right
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  tip: 0,
  lean: 0,
  // the two ends of the spine, the hump between them, a bend to the left, and how far each end lies on its side
  hx: 0,
  hy: 8.7,
  hz: -4.5,
  cx: 0,
  cy: 9,
  cz: 4.1,
  arch: 0.2,
  bend: 0,
  hr: 0,
  cr: 0,
  // the head: where it is from the chest, where it looks (left, down), and its tilt
  nx: 0,
  ny: 4,
  nz: 4.9,
  ty: 0,
  tp: 0.06,
  tr: 0,
  // ears laid back 0 to 1; eyes 0 shut, 0.5 bored, 1 open; pupils 0 to 1; mouth 0 to 1; how much it keeps looking at you
  ear: 0,
  eyeL: 1,
  eyeR: 1,
  pupil: 0,
  jaw: 0,
  gaze: 0,
  // soles of the four paws, and toes down
  ax: 2.3,
  ay: 0,
  az: 5.2,
  ap: 0,
  bx: -2.3,
  by: 0,
  bz: 5.4,
  bp: 0,
  dx: 2.4,
  dy: 0,
  dz: -4.6,
  dp: 0,
  ex: -2.4,
  ey: 0,
  ez: -4.9,
  ep: 0,
  // the tail: how far it swings, how fast; the behind before a leap; fast asleep or not; and the direction of each joint, up from the ground and round to its left
  wag: 0.12,
  pace: 1.7,
  wiggle: 0,
  doze: 0,
  ...tail(0.5, 0.18, 0)
}
/** A tail that starts at angle up and turns by curl (and side) at every joint. */
export function tail(up, curl, side = 0, start = 0) {
  const o = {}
  for (let i = 0; i < TAIL; i++) {
    o['u' + i] = up + curl * i
    o['v' + i] = start + side * i
  }
  return o
}
export const KEYS = Object.keys(STAND),
  /** Poses are written as { name: number } and worked with as plain rows of numbers. AT says which number is which. */
  AT = Object.fromEntries(KEYS.map((k, i) => [k, i])),
  pose = (o, base = STAND) => ({ ...base, ...o }),
  pack = (P) => Float64Array.from(KEYS, (k) => P[k])

// ---- where every piece is, for a pose
const LEGS = ['a', 'b', 'd', 'e'], // front left, front right, hind left, hind right
  EYES = ['shut', 'open', 'slit', 'round', 'half'],
  PARTS = ['chest', 'belly', 'hips', 'neck', 'head', 'earL', 'earR', 'chin', 'mouth']
for (const k of EYES) PARTS.push(k + 'L', k + 'R')
for (const k of LEGS) PARTS.push(k + 'Upper', k + 'Lower', k + 'Paw')
for (let i = 0; i < TAIL; i++) PARTS.push('tail' + i)
/** Number of every piece, by name. */
export const PIECE = Object.fromEntries(PARTS.map((k, i) => [k, i]))

const toward = (a, b, roll = 0) => {
    const x = b[0] - a[0],
      z = b[2] - a[2]
    return turned(Math.atan2(x, z), Math.atan2(a[1] - b[1], Math.sqrt(x * x + z * z)), roll)
  },
  between = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
  from = (p, q, x, y, z) => {
    const u = spun(q, [x, y, z])
    u[0] += p[0]
    u[1] += p[1]
    u[2] += p[2]
    return u
  }
/** A bone that hangs from a to b, its front toward f. */
const hang = (a, b, f) => {
  let x = a[0] - b[0],
    y = a[1] - b[1],
    z = a[2] - b[2],
    l = Math.sqrt(x * x + y * y + z * z) || 1
  x /= l
  y /= l
  z /= l
  const d = f[0] * x + f[1] * y + f[2] * z
  let u = f[0] - x * d,
    v = f[1] - y * d,
    w = f[2] - z * d
  l = Math.sqrt(u * u + v * v + w * w) || 1
  u /= l
  v /= l
  w /= l
  return framed([y * w - z * v, z * u - x * w, x * v - y * u], [x, y, z], [u, v, w])
}
/** Height of the middle of the body: what it turns about when it tips or leans. */
const MIDDLE = 8,
  LEG = LEGS.map((k) => ({ n: PIECE[k + 'Upper'], x: AT[k + 'x'], front: k < 'c', q: k === 'a' || k === 'd' ? 1 : -1 })),
  SIDES = [
    [PIECE.earL, AT.eyeL, 0, 1],
    [PIECE.earR, AT.eyeR, 1, -1]
  ]

/** Every piece of the cat in pose P (a packed one) at time t: [place, turn] by its number, in the world. Pieces that are not wanted (the other eyes) are left out. */
export function bones(P, t) {
  const B = new Array(PARTS.length),
    H = [P[AT.hx], P[AT.hy], P[AT.hz]],
    K = [P[AT.cx], P[AT.cy], P[AT.cz]],
    M = [(H[0] + K[0]) / 2 + P[AT.bend], (H[1] + K[1]) / 2 + P[AT.arch], (H[2] + K[2]) / 2],
    hips = toward(H, between(M, K, 0.4), P[AT.hr]),
    chest = toward(between(M, H, 0.4), K, P[AT.cr]),
    D = [K[0] + P[AT.nx], K[1] + P[AT.ny], K[2] + P[AT.nz]],
    head = turned(P[AT.ty], P[AT.tp], P[AT.tr]),
    throat = from(K, chest, 0, 1.1, 2),
    face = [D, head]
  B[PIECE.hips] = [H, hips]
  B[PIECE.chest] = [K, chest]
  B[PIECE.belly] = [M, toward(H, K, (P[AT.hr] + P[AT.cr]) / 2)]
  B[PIECE.neck] = [between(throat, D, 0.42), toward(throat, D)]
  B[PIECE.head] = face
  for (const [ear, eye, side, q] of SIDES) {
    const back = P[AT.ear],
      e = P[eye]
    B[ear] = [from(D, head, q * 1.27 * HEAD, 0.95 * HEAD, 0.05), mul(head, turned(0, -1.1 * back, -q * (0.05 + 0.75 * back)))]
    if (e < 0.25) B[PIECE.shutL + side] = face
    else {
      B[PIECE.openL + side] = face
      B[(P[AT.pupil] > 0.5 ? PIECE.roundL : PIECE.slitL) + side] = face
      if (e < 0.75) B[PIECE.halfL + side] = face
    }
  }
  B[PIECE.chin] = [from(D, head, 0, -0.75 * HEAD, 0.7 * HEAD), mul(head, turned(0, 0.62 * P[AT.jaw], 0))]
  if (P[AT.jaw] > 0.12) B[PIECE.mouth] = face
  for (const { n, x, front, q } of LEG) {
    const T = [P[x], P[x + 1] + ANKLE, P[x + 2]],
      body = front ? chest : hips,
      J = front ? from(K, body, q * 2.1, -1, 0.9) : from(H, body, q * 2.2, -0.9, -0.5),
      pole = spun(body, front ? [q * 0.25, 0, -1] : [q * 0.35, 0, 1])
    let u = T[0] - J[0],
      v = T[1] - J[1],
      w = T[2] - J[2]
    const far = Math.sqrt(u * u + v * v + w * w) || 1
    u /= far
    v /= far
    w /= far
    // the elbow points back, the knee ahead; a leg that cannot reach is stretched, which cats can
    const s = Math.max(1, far / (UPPER + LOWER - 0.05)),
      a = UPPER * s,
      b = LOWER * s,
      c = Math.min(1, (a * a + far * far - b * b) / (2 * a * far)),
      on = pole[0] * u + pole[1] * v + pole[2] * w,
      o = [pole[0] - u * on, pole[1] - v * on, pole[2] - w * on],
      e = Math.sqrt(1 - c * c) / (Math.hypot(o[0], o[1], o[2]) || 1),
      knee = [J[0] + (u * c + o[0] * e) * a, J[1] + (v * c + o[1] * e) * a, J[2] + (w * c + o[2] * e) * a],
      ahead = front ? [-o[0], -o[1], -o[2]] : o
    B[n] = [J, hang(J, knee, ahead)]
    B[n + 1] = [knee, hang(knee, T, ahead)]
    B[n + 2] = [T, turned(0, P[x + 3], 0)]
  }
  const wag = P[AT.wag],
    pace = P[AT.pace]
  let p = from(H, hips, 0, 1.5, -3.2)
  for (let i = 0; i < TAIL; i++) {
    const up = P[AT.u0 + 2 * i] + 0.35 * wag * Math.sin(pace * t * 0.7 - i * 0.5) * (i / TAIL),
      side = P[AT.v0 + 2 * i] + wag * Math.sin(pace * t - i * 0.55) * ((i + 1) / TAIL),
      flat = Math.cos(up) * LINK,
      n = [p[0] + Math.sin(side) * flat, p[1] + Math.sin(up) * LINK, p[2] - Math.cos(side) * flat]
    B[PIECE.tail0 + i] = [p, toward(p, n)]
    p = n
  }
  // and the whole cat where it belongs
  const tip = turned(0, P[AT.tip], P[AT.lean]),
    way = turned(P[AT.yaw], 0, 0),
    all = mul(way, tip),
    done = new Set()
  for (let i = 0; i < B.length; i++) {
    const b = B[i]
    if (!b || done.has(b)) continue
    done.add(b) // (the face has several pieces in one place)
    const [v, q] = b,
      u = spun(tip, [v[0], v[1] - MIDDLE, v[2]])
    u[1] += MIDDLE
    const w = spun(way, u)
    b[0] = [P[AT.x] + w[0], P[AT.y] + w[1], P[AT.z] + w[2]]
    b[1] = mul(all, q)
  }
  return B
}
const AHEAD = HEAD * (EYE.x * Math.sin(EYE.yaw) + EYE.z * Math.cos(EYE.yaw) + 0.2), // how far in front of the middle of the head an eye lies
  FLAT = ['openL', 'slitL', 'roundL', 'halfL'].map((k) => PIECE[k])
/** Eyes are flat and lie in front of the face: from behind they would be black discs in the air, and from the side black lines. So an eye that does not look at least ten degrees toward v is left out of B. */
export function facing(B, v) {
  const [at, q] = B[PIECE.head]
  for (const side of [0, 1]) {
    const n = spun(q, [Math.sin(side ? -EYE.yaw : EYE.yaw), 0, Math.cos(EYE.yaw)]),
      x = v.x - at[0],
      y = v.y - at[1],
      z = v.z - at[2]
    if (n[0] * x + n[1] * y + n[2] * z - AHEAD > Math.sqrt(x * x + y * y + z * z) * 0.17) continue
    for (const k of FLAT) B[k + side] = undefined
  }
}
/** For src/race/movers.js: move a piece that was drawn at place p, turned by q, to where it is in B. */
export function put(o, B, p, q) {
  if (!B) {
    o.y = GONE
    return
  }
  o.x = B[0][0] - p[0]
  o.y = B[0][1] - p[1]
  o.z = B[0][2] - p[2]
  set(o, mul(B[1], [-q[0], -q[1], -q[2], q[3]]))
}

/** Four paw prints of a cat that has landed at x z, looking along yaw: graphite on paper. floor(x, z) is the height of whatever is there. */
export function print(w, r, [x, z, yaw], floor, p) {
  const g = w.s,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    /** A blot of n corners, in the frame of the cat. */
    blot = (u, v, a, b, n) => {
      const P = []
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU,
          k = r.range(0.88, 1.1),
          m = u + Math.cos(q) * a * k,
          l = v - Math.sin(q) * b * k,
          X = x + m * c + l * s,
          Z = z - m * s + l * c
        P.push([X, floor(X, Z), Z])
      }
      g.face(P, 'iron', { shard: 9, tone: -0.32 })
    }
  w.mover(
    g.object({ kind: 'paper', moving: true, solid: false, hp: Infinity, name: 'ZAMPATA', detail: 0 }, () => {
      for (const [u, v] of [
        [2.5, 7.4],
        [-2.3, 8],
        [2.8, -2.6],
        [-2.6, -3.2]
      ]) {
        blot(u, v - 0.3, 0.95, 0.72, 7)
        for (const [a, b] of [
          [-1.05, 0.75],
          [-0.4, 1.3],
          [0.4, 1.3],
          [1.05, 0.75]
        ])
          blot(u + a, v + b, 0.34, 0.45, 5)
      }
    }),
    'print',
    { pivot: [x, floor(x, z), z], p, always: true }
  )
}

/** A flat roof that comes off when somebody very heavy leaves it in a hurry: it tips over the front of its house and slides down (mover `slide`). Drawn in the frame of the house, w wide, d deep, at height y. */
export function looseRoof(w, r, { x, y, w: W, d: D, col, on, p }) {
  const g = w.s,
    e = 0.35,
    x0 = x - W / 2 - e,
    x1 = x + W / 2 + e,
    z0 = -D - e,
    z1 = e,
    pen = { w: 2.2, rank: 0, dbl: 0.4 },
    id = g.object({ kind: 'stone', hp: Infinity, solid: false, moving: true, on, name: 'TETTO', detail: 0 }, () => {
      g.box(x, y - 0.35, (z0 + z1) / 2, x1 - x0, 0.6, z1 - z0, col, { shard: 2.6, top: 'terra', pen })
      for (const [a, b, c, d] of [
        [x, z1 - 0.12, x1 - x0, 0.24],
        [x, z0 + 0.12, x1 - x0, 0.24],
        [x0 + 0.12, (z0 + z1) / 2, 0.24, z1 - z0],
        [x1 - 0.12, (z0 + z1) / 2, 0.24, z1 - z0]
      ])
        g.box(a, y + 0.25, b, c, 0.5, d, col, { shard: 4, skip: 'y-', pen: { w: 1.5, rank: 1 } })
      g.box(x + W * 0.28, y + 0.25, -D * 0.72, 0.9, 1.7, 0.8, 'cream', { shard: 9, pen: { w: 1.8, rank: 0, dbl: 0.4 } })
      for (let i = 0; i < 5; i++) {
        const a = r.range(x0 + 0.6, x1 - 1),
          b = r.range(z0 + 0.6, z1 - 0.8)
        g.line([a, y + 0.27, b], [a + r.range(0.5, 1.4), y + 0.27, b + r.range(-0.2, 0.2)], { w: 0.9, rank: 2 })
      }
    }),
    edge = g.xf([x, y, z1]),
    out = g.xf([x, y, z1 + 1])
  w.mover(id, 'slide', { pivot: edge, always: true, p: { ...p, n: [out[0] - edge[0], out[2] - edge[2]], fall: y - 0.4 } })
}
/** Water thrown up by something that should not have jumped in: a crown of it, and drops. Under the surface until then (mover `plume`). */
export function plume(w, r, [x, y, z], p) {
  const g = w.s
  g.at(x, y, z, 0, () => {
    const id = g.object({ kind: 'water', hp: Infinity, solid: false, moving: true, name: 'CIAFF', detail: 0 }, () => {
      const n = 9
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          b = a + (TAU / n) * 0.9,
          m = (a + b) / 2,
          h = r.range(5.5, 9.5),
          P = (q, R, k) => [Math.sin(q) * R, k, Math.cos(q) * R]
        g.face([P(a, 6.4, -1), P(b, 6.4, -1), P(m, 9.6, h)], i % 2 ? 'water' : 'white', { shard: 3, both: true, tone: -0.25 })
        g.path([P(a, 6.4, -1), P(m, 9.6, h), P(b, 6.4, -1)], { w: 2.4, rank: 0, dbl: 0.4 })
        for (let k = 0; k < 3; k++) {
          const q = r() * TAU,
            R = r.range(8.5, 12.5),
            y0 = r.range(4, 11.5)
          g.line(P(q, R, y0), P(q, R + 0.5, y0 + r.range(0.7, 1.5)), { w: 4, rank: 0, color: 2, over: 0 })
        }
      }
    })
    w.mover(id, 'plume', { pivot: [x, y, z], always: true, p })
  })
}

// ---- drawing
const oval = (a, b, z, n = 12, x = 0, y = 0) =>
  [...Array(n).keys()].map((i) => [x + Math.cos((i / n) * TAU) * a, y + Math.sin((i / n) * TAU) * b, z])

/** The middle of an eye: q 1 the left one, -1 the right. In the frame of the head. */
const socket = (g, q, fn) => g.at({ scale: HEAD }, () => g.at({ x: q * EYE.x, y: EYE.y, z: EYE.z, yaw: q * EYE.yaw }, fn)),
  /** Both kinds of pupil, `near` in front of where they belong. */
  PUPIL = {
    slit: (g, near = 0) => g.face(oval(0.13, 0.43, 0.24 + near, 8), 'iron', { shard: 9, tone: 0.35 }),
    round: (g, near = 0) => {
      g.face(oval(0.46, 0.45, 0.24 + near, 11), 'iron', { shard: 9, tone: 0.35 })
      g.face(oval(0.13, 0.13, 0.27 + near, 7, -0.17, 0.18), 'white', { shard: 9 })
    }
  }
/** In the dark the eyes shine, and that light is laid over whatever is less than half a metre in front of them (src/weather/lights.js). So the night draws the pupils once more, that much nearer to you. */
export function pupils(w) {
  const g = w.s
  for (const { key, pivot, p } of w.movers.filter((m) => /^(slit|round)[LR]$/.test(m.p?.part))) {
    const id = g.at({ x: pivot[0], y: pivot[1], z: pivot[2], ...set({}, p.turn) }, () =>
      g.object({ kind: 'paper', moving: true, solid: false, hp: Infinity, name: NAME, detail: 0 }, () =>
        socket(g, p.part.endsWith('L') ? 1 : -1, () => PUPIL[p.part.slice(0, -1)](g, 0.3))
      )
    )
    w.mover(id, key, { pivot, p, always: true })
  }
}
/** Draw all of it in pose P (asleep), each piece by itself, and hand every piece to the mover `key`. extra: more numbers for the first piece. */
export function cat(w, P, key, extra) {
  const g = w.s,
    B = bones(pack(P), 0),
    fur = 'fur',
    soft = { w: 2, rank: 1, over: 0, dbl: 0.3 },
    E = (x, y, z, a, b, c, col, seg = 10) => g.blob(x, y, z, a, b, c, col, { seg, rough: 0.05, freq: 0.8 }),
    /** A stripe over the back of a rounded body, z along it, from angle -f to f off the top. */
    tabby = (a, b, c, z, wide, f, o = {}) => {
      const k = Math.sqrt(Math.max(0.05, 1 - (z / c) ** 2)) * 1.015
      g.sheet(
        (u, v) => {
          const n = -f + 2 * f * u,
            q = wide * Math.sin(Math.min(1, u * 1.04 + 0.02) * Math.PI) ** 0.55
          return [a * k * Math.sin(n), b * k * Math.cos(n), z + (0.5 - v) * q + 0.22 * Math.cos(n * 3 + z)]
        },
        8,
        1,
        'fur2',
        { both: false, tone: 0.1, lu: [], lv: [0, 1], pen: { w: 1.5, rank: 2 }, ...o }
      )
    },
    ring = (y0, y1, r0, r1) =>
      g.tube(
        [
          [0, y0, 0],
          [0, y1, 0]
        ],
        [r0, r1],
        'fur2',
        { seg: 8, cap: false, lines: 0 }
      ),
    tuft = (P, o) => g.path(P, { ...soft, ...o })
  const paw = (hind) => {
      const [a, b, c] = hind ? [1.3, 0.85, 2] : [1.42, 0.92, 1.85]
      E(0, -0.2, hind ? 0.75 : 0.6, a, b, c, 'cream', 9)
      for (const x of [-0.5, 0, 0.5])
        tuft(
          [
            [x * 0.9, 0.28, c + 0.05],
            [x, -0.1, c + (hind ? 0.68 : 0.53)],
            [x * 1.05, -0.6, c + (hind ? 0.55 : 0.4)]
          ],
          { w: 2.4, rank: 0 }
        )
      // the soft side, for whoever is underneath
      const pad = (x, z, r, s) =>
        g.face(
          oval(r, s, 0, 8).map(([p, q]) => [x + p, -1.06, z + q]),
          'pink',
          { shard: 9, tone: 0.12 }
        )
      pad(0, 0.35, 0.72, 0.55)
      for (const [x, z] of [
        [-0.82, 1.2],
        [-0.3, 1.62],
        [0.3, 1.62],
        [0.82, 1.2]
      ])
        pad(x, z, 0.25, 0.32)
    },
    ear = (q) => {
      // drawn from the joint: a hollow three-sided thing, pink inside
      const a = [q * 1.05, -0.25, 0.25],
        b = [q * -1.15, 0.3, 0.3],
        c = [q * 0.1, -0.1, -0.95],
        t = [q * 0.55, 3, 0.05]
      for (const F of q > 0
        ? [
            [b, a, t],
            [a, c, t],
            [c, b, t]
          ]
        : [
            [a, b, t],
            [c, a, t],
            [b, c, t]
          ])
        g.face(F, fur, { shard: 2.4 })
      g.path([a, t, b], { w: 2.6, rank: 0, dbl: 0.8 })
      const m = (p, k) => p.map((v, i) => v + (t[i] - v) * k + (i === 2 ? 0.09 : 0))
      g.face(q > 0 ? [m(b, 0.2), m(a, 0.2), m(t, 0)] : [m(a, 0.2), m(b, 0.2), m(t, 0)], 'rose', { shard: 9 })
    },
    small = (fn) => g.at({ scale: HEAD }, fn),
    /** Something lying on the face where an eye is. */
    eye = (q, fn) => socket(g, q, fn)
  const draw = {
    chest: () => {
      E(0, 0, 0, 3.4, 3.5, 4.1, fur, 12)
      E(0, -1, 1.2, 2.5, 2.75, 3.1, 'cream', 10)
      for (let i = 0; i < 4; i++) tabby(3.4, 3.5, 4.1, -2.6 + i * 1.35, i % 2 ? 0.85 : 0.6, i % 2 ? 1.75 : 1.35)
      for (let i = 0; i < 4; i++)
        tuft([
          [-0.9 + i * 0.6, -1.2 - (i % 2) * 0.4, 4.05],
          [-0.75 + i * 0.6, -1.9 - (i % 2) * 0.4, 4.05],
          [-0.95 + i * 0.6, -2.5 - (i % 2) * 0.4, 3.75]
        ])
    },
    belly: () => {
      E(0, 0, 0, 3.7, 3.55, 5, fur, 12)
      E(0, -1.15, 0, 2.7, 2.65, 4.5, 'cream', 10)
      for (let i = 0; i < 5; i++) tabby(3.7, 3.55, 5, -3 + i * 1.5, i % 2 ? 0.95 : 0.65, i % 2 ? 1.95 : 1.5)
    },
    hips: () => {
      E(0, 0, 0, 3.65, 3.6, 4, fur, 12)
      for (let i = 0; i < 4; i++) tabby(3.65, 3.6, 4, -2.5 + i * 1.35, i % 2 ? 0.6 : 0.85, i % 2 ? 1.5 : 1.9)
    },
    neck: () => {
      E(0, 0, 0, 2.5, 2.5, 2.9, fur, 9)
      tabby(2.5, 2.5, 2.9, -0.6, 0.6, 1.3)
      tabby(2.5, 2.5, 2.9, 0.6, 0.45, 1.2)
    },
    head: () =>
      small(() => {
        E(0, 0, 0, 2.3, 1.85, 1.9, fur, 13)
        for (const q of [-1, 1]) E(q * 1.15, -0.55, 0.45, 1.15, 0.98, 1.2, fur, 8)
        for (const [x, q] of [
          [-0.66, 0.26],
          [0, 0.36],
          [0.66, 0.26]
        ])
          g.sheet(
            (u, v) => {
              const f = -0.75 + 1.5 * u,
                k = Math.sqrt(1 - (x / 2.3) ** 2) * 1.015
              return [
                x + (v - 0.5) * q * Math.sin(Math.min(1, u * 1.05 + 0.1) * Math.PI) ** 0.6,
                1.85 * k * Math.cos(f),
                1.9 * k * Math.sin(f)
              ]
            },
            6,
            1,
            'fur2',
            { both: false, tone: 0.1, lu: [], lv: [0, 1], pen: { w: 1.5, rank: 2 } }
          )
        for (const q of [-1, 1]) E(q * 0.48, -0.68, 1.42, 0.72, 0.56, 0.72, 'cream', 8)
        g.face(
          [
            [-0.3, -0.24, 2.03],
            [0, -0.56, 2.12],
            [0.3, -0.24, 2.03]
          ],
          'pink',
          { shard: 9, tone: 0.1 }
        )
        g.path(
          [
            [-0.32, -0.24, 2.05],
            [0, -0.57, 2.14],
            [0.32, -0.24, 2.05]
          ],
          { closed: true, w: 2.2, rank: 0 }
        )
        g.path(
          [...Array(13).keys()].map((i) => {
            const u = (i - 6) / 6,
              k = Math.abs(u)
            return [u * 0.98, -0.66 - 0.4 * Math.sin(k * Math.PI) ** 0.8 - 0.05 * k, 2.14 - 0.17 * k * k]
          }),
          { w: 2.6, rank: 0 }
        )
        for (const q of [-1, 1]) {
          for (let i = 0; i < 3; i++)
            g.path(
              [
                [q * 0.95, -0.6 - i * 0.16, 1.9],
                [q * 2.5, -0.45 - i * 0.32, 2.1],
                [q * 4, -0.15 - i * 0.6, 1.6]
              ],
              { w: 1.2, rank: 1 }
            )
          for (let i = 0; i < 3; i++)
            g.line([q * (1.98 + i * 0.12), 0.16 - i * 0.4, 1.25], [q * (2.36 + i * 0.03), 0.32 - i * 0.46, 0.5], { ...soft, w: 2.6 })
        }
      }),
    earL: () => ear(1),
    earR: () => ear(-1),
    chin: () => small(() => E(0, -0.42, 0.55, 0.62, 0.42, 0.75, 'cream', 8)),
    mouth: () =>
      small(() => {
        g.face(oval(0.62, 0.56, 1.98, 12, 0, -1.22), 'plum', { shard: 9, tone: 0.45 })
        g.path(oval(0.63, 0.57, 2.0, 12, 0, -1.22), { closed: true, w: 2.6, rank: 0 })
        g.face(oval(0.36, 0.26, 2.02, 9, 0, -1.46), 'rose', { shard: 9 })
        for (const q of [-1, 1])
          g.face(
            [
              [q * 0.42 - 0.09, -0.86, 2.04],
              [q * 0.42, -1.1, 2.06],
              [q * 0.42 + 0.09, -0.86, 2.04]
            ],
            'white',
            { shard: 9 }
          )
      })
  }
  for (const [k, q] of [
    ['L', 1],
    ['R', -1]
  ]) {
    draw['shut' + k] = () =>
      small(() => {
        const p = []
        for (let i = 0; i <= 5; i++) {
          const a = i / 5
          p.push([q * (0.5 + a * 0.98), 0.12 - Math.sin(a * Math.PI) * 0.32, 1.88 - a * 0.36])
        }
        g.path(p, { w: 3.2, rank: 0, over: 0 })
      })
    draw['open' + k] = () =>
      eye(q, () => {
        g.material('lamp', () => g.face(oval(0.6, 0.53, 0.2), 'yellow', { shard: 9, tone: -0.15 }))
        g.path(oval(0.62, 0.55, 0.22), { closed: true, w: 3, rank: 0, dbl: 0.5 })
        g.path(
          [
            [-0.72, 0.28, 0.24],
            [-0.34, 0.56, 0.26],
            [0.32, 0.58, 0.26],
            [0.74, 0.32, 0.24]
          ],
          { w: 4, rank: 0, over: 0 }
        )
      })
    draw['slit' + k] = () => eye(q, () => PUPIL.slit(g))
    draw['round' + k] = () => eye(q, () => PUPIL.round(g))
    draw['half' + k] = () =>
      eye(q, () => {
        const top = oval(0.68, 0.62, 0.28, 14).filter((p) => p[1] > -0.02)
        g.face(top, fur, { shard: 9 })
        g.line([-0.7, 0.02, 0.3], [0.7, 0.04, 0.3], { w: 4, rank: 0, over: 0.05 })
      })
  }
  for (const k of LEGS) {
    const front = k < 'c'
    draw[k + 'Upper'] = front
      ? () => {
          E(0, -0.3, 0, 1.75, 2.1, 1.95, fur, 9)
          g.tube(
            [
              [0, -0.6, 0],
              [0, -UPPER, 0]
            ],
            [1.5, 1.2],
            fur,
            { seg: 8, lines: 0 }
          )
          ring(-1.9, -2.4, 1.47, 1.42)
        }
      : () => {
          E(0, -1.5, 0.15, 1.95, 3, 2.35, fur, 10)
          ring(-3.2, -3.6, 1.62, 1.4)
        }
    draw[k + 'Lower'] = () => {
      E(0, 0, 0, 1.22, 1.25, 1.22, fur, 8)
      g.tube(
        [
          [0, 0, 0],
          [0, -LOWER, 0]
        ],
        [1.2, 0.98],
        fur,
        { seg: 8, lines: 0 }
      )
      ring(-1, -1.5, 1.19, 1.16)
      ring(-2.2, -2.65, 1.12, 1.08)
    }
    draw[k + 'Paw'] = () => paw(!front)
  }
  for (let i = 0; i < TAIL; i++) {
    const r = 0.98 - i * 0.03,
      last = i === TAIL - 1
    draw['tail' + i] = () => {
      E(0, 0, 0, r, r, r, fur, 7)
      g.tube(
        [
          [0, 0, 0],
          [0, 0, LINK]
        ],
        r,
        last ? 'fur2' : fur,
        { seg: 8, lines: 0, cap: false }
      )
      if (last) E(0, 0, LINK, r, r, 1.15, 'fur2', 8)
      else
        g.tube(
          [
            [0, 0, 0.75],
            [0, 0, 1.45]
          ],
          r * 1.045,
          'fur2',
          { seg: 8, cap: false, lines: 0 }
        )
    }
  }
  g.tone(-0.1, () => {
    PARTS.forEach((k, i) => {
      const at = B[i] || B[PIECE.head],
        id = g.at({ x: at[0][0], y: at[0][1], z: at[0][2], ...set({}, at[1]) }, () =>
          g.object({ kind: 'paper', moving: true, solid: false, hp: Infinity, name: NAME, detail: 0 }, draw[k])
        )
      w.mover(id, key, {
        pivot: at[0],
        p: { n: i, part: k, at: at[0], turn: at[1], ...(i ? null : extra) },
        always: true,
        hit: k.endsWith('Paw') ? { r: 1.6, h: 2.3, kind: 'cloth', lap: 'bell', swat: { push: 7, up: 3.6, spin: 1.5 } } : null
      })
    })
  })
  const h = B[PIECE.head][0],
    yaw = P.yaw - Math.PI / 2
  for (let i = 0; i < 3; i++) {
    const id = g.at(h[0], h[1], h[2], yaw, () =>
      g.object({ kind: 'paper', moving: true, solid: false, hp: Infinity, name: NAME, detail: 0 }, () =>
        g.text('Z', 0, 0, 0, 1.7 + i * 0.5, { w: 2.8, rank: 0 })
      )
    )
    w.mover(id, 'zed', { pivot: h, p: { a: i / 3, at: h, yaw }, range: 160 })
  }
}
