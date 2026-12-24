// What the cat of Nonna Pia does: it sleeps, and on the last lap it has had enough of the noise. Everything is worked out from the clock and from when the cues in town.js went off, so UNDO, slow motion and the flip-book need nothing extra.
import { AT, bones, facing, pack, PIECE, pose, put, STAND, TAIL, tail } from './cat.js'
import { MOVERS } from './life.js'
import { OBJ_TEX } from '../../kit/world.js'
import { about, ax, bounce, clamp, ease, GONE, mix, mul, set, spun, TAU, turned } from './turn.js'

/** The same pose, left for right. */
const mirror = (P) => {
  const o = { ...P }
  for (const k of ['hx', 'cx', 'bend', 'hr', 'cr', 'nx', 'ty', 'tr', 'lean']) o[k] = -P[k]
  for (const [a, b] of ['ab', 'de'])
    for (const k of 'xyzp') {
      const m = k === 'x' ? -1 : 1
      o[a + k] = m * P[b + k]
      o[b + k] = m * P[a + k]
    }
  for (const k in P) if (/^v\d/.test(k)) o[k] = -P[k]
  return Object.assign(o, { eyeL: P.eyeR, eyeR: P.eyeL })
}

/** Asleep on its side on two roofs, belly to the street. */
export const NAP = pose({
  hy: 3.4,
  hz: -3.6,
  hr: -1.25,
  cy: 3.1,
  cz: 3.6,
  cr: -1.1,
  arch: 0,
  bend: 0.5,
  nx: -2.6,
  ny: 0.6,
  nz: 5.7,
  ty: -1.28,
  tp: 0.12,
  tr: 0.12,
  eyeL: 0,
  eyeR: 0,
  doze: 1,
  ax: -6.6,
  ay: -3.4,
  az: 3.4,
  ap: 1.2,
  bx: -4.6,
  by: 0.1,
  bz: 9.8,
  bp: 0.1,
  dx: -5,
  dy: 0.2,
  dz: -1,
  ex: -5.2,
  ey: 1.6,
  ez: -0.4,
  ep: 0.4,
  wag: 0.05,
  pace: 0.8,
  u0: -0.7,
  v0: -0.6,
  u1: -0.6,
  v1: -1.2,
  u2: -0.2,
  v2: -1.7,
  u3: -0.1,
  v3: -1.9,
  u4: -0.9,
  v4: -1.9,
  u5: -1.5,
  v5: -1.9,
  u6: -1.45,
  v6: -2,
  u7: -0.8,
  v7: -2.6
})
/** Front down, behind up: the first thing after a nap. */
const STRETCH = pose({
  hy: 9.7,
  hz: -4.3,
  cy: 4.7,
  cz: 4.5,
  arch: -0.8,
  ny: 2.7,
  nz: 5.2,
  tp: -0.15,
  ear: 0.3,
  eyeL: 0,
  eyeR: 0,
  jaw: 1,
  az: 11.2,
  bz: 11.4,
  dz: -4.4,
  ez: -4.7,
  ...tail(1.2, 0.04)
})
/** Low, about to go. */
const CROUCH = pose({
  hy: 5.6,
  hz: -4,
  cy: 4.5,
  cz: 3.7,
  arch: 0.3,
  ny: 2,
  nz: 5.2,
  tp: -0.05,
  ear: 0.35,
  pupil: 1,
  az: 6.6,
  bz: 6.4,
  dx: 3,
  dz: -2.2,
  ex: -3,
  ez: -2.6,
  wag: 0.35,
  pace: 5,
  ...tail(0.02, 0.01)
})
/** Lower still in front, and the behind up in the air. */
const AIM = pose(
  {
    hy: 7.4,
    hz: -4.4,
    cy: 3.9,
    cz: 3.9,
    arch: -0.2,
    ny: 1.5,
    nz: 5.4,
    tp: -0.12,
    ear: 0.12,
    az: 7.4,
    bz: 7,
    dz: -3.4,
    ez: -3.8,
    ...tail(0.5, 0.12)
  },
  CROUCH
)
/** Upright on its behind, paws together. */
const SIT = pose({
  hy: 4,
  hz: -3.2,
  cy: 8.9,
  cz: 1.9,
  arch: 0.2,
  ny: 4.3,
  nz: 2.9,
  tp: 0.08,
  ax: 1.5,
  az: 4.4,
  bx: -1.5,
  bz: 4.4,
  dx: 3.4,
  dz: 0.6,
  ex: -3.4,
  ez: 0.6,
  wag: 0.25,
  pace: 2.4,
  ...tail(-0.35, 0.05, -0.32, -0.4)
})
/** In the air and as long as it can be. */
const REACH = pose({
  hy: 8.3,
  hz: -5.3,
  cy: 8.8,
  cz: 5.2,
  arch: -0.3,
  ny: 2.4,
  nz: 5.1,
  tp: 0,
  ear: 0.55,
  pupil: 1,
  ax: 1.7,
  ay: 6.6,
  az: 13,
  ap: 0.1,
  bx: -1.7,
  by: 5.6,
  bz: 12.6,
  bp: 0.1,
  dx: 1.7,
  dy: 5.2,
  dz: -12.4,
  dp: 1.7,
  ex: -1.7,
  ey: 4.4,
  ez: -12,
  ep: 1.7,
  wag: 0.1,
  pace: 3,
  ...tail(0.3, -0.03)
})
/** In the air, everything gathered underneath. */
const TUCK = pose(
  {
    hy: 8.2,
    hz: -3.4,
    cy: 9,
    cz: 3.4,
    arch: 1.5,
    ny: 2.8,
    nz: 4.6,
    tp: 0.15,
    ay: 4.4,
    az: 5.2,
    ap: 0.9,
    by: 4.8,
    bz: 5,
    bp: 0.9,
    dy: 3.6,
    dz: 1.6,
    dp: 0.3,
    ey: 3.2,
    ez: 1.2,
    ep: 0.3,
    ...tail(0.7, 0.05)
  },
  REACH
)
/** Front paws first. */
const LAND = pose(
  {
    hy: 10,
    hz: -4,
    cy: 6.8,
    cz: 4,
    arch: 0.8,
    ny: 3,
    nz: 4.6,
    tp: 0.1,
    ay: 0,
    az: 8.4,
    ap: 0,
    by: 0,
    bz: 8,
    bp: 0,
    dy: 5,
    dz: -2.4,
    dp: 0.6,
    ey: 5.4,
    ez: -3,
    ep: 0.6,
    ...tail(1, 0.05)
  },
  REACH
)
/** What a cat looks like when a bell rings next to it. */
const HISS = pose({
  hy: 9.3,
  hz: -2.7,
  cy: 9.2,
  cz: 2.6,
  arch: 2.7,
  ny: 1.4,
  nz: 4.7,
  tp: 0.12,
  ear: 1,
  jaw: 1,
  az: 3.6,
  bz: 3.2,
  dz: -3.4,
  ez: -3,
  wag: 0.08,
  pace: 14,
  ...tail(1.35, 0.03)
})
/** Sitting, one paw against something; and then the same paw, not so patient. */
const PUSH = pose({ bx: -0.6, by: 9.2, bz: 8.2, bp: -1.2, ny: 4.1, nz: 2.7, eyeL: 0.5, eyeR: 0.5, gaze: 0.9 }, SIT),
  SWAT = pose({ cz: 3.4, cy: 8.4, bx: 0.8, by: 8.4, bz: 11.4, bp: -0.9, cr: 0.2 }, PUSH)
/** One ear up, both eyes open, still lying down. */
const ALERT = pose({ ny: 2.4, nz: 5.9, ty: -1.1, tp: -0.1, tr: 0, eyeL: 1, eyeR: 1, doze: 0, wag: 0.5, pace: 9 }, NAP)
/** Straight up, all four legs out. */
const FRIGHT = pose(
  {
    arch: 2.2,
    ny: 2.2,
    nz: 4.4,
    tp: -0.1,
    pupil: 1,
    ax: 5.4,
    ay: 2.2,
    az: 7.4,
    ap: -0.4,
    bx: -5.4,
    by: 2.6,
    bz: 7,
    bp: -0.4,
    dx: 5.6,
    dy: 1.8,
    dz: -6.4,
    ex: -5.6,
    ey: 2.2,
    ez: -6.8,
    ...tail(1.35, 0.03)
  },
  HISS
)
/** Holding on to something round and tall: belly to it, everything else round it. The cat is tipped up on end. */
const CLING = pose({
  tip: -1.5,
  hy: 8,
  hz: -4.6,
  cy: 8.2,
  cz: 4.4,
  arch: 0.9,
  ny: 3.4,
  nz: 4.2,
  tp: 0.3,
  ear: 0.8,
  pupil: 1,
  ax: 5,
  ay: 1.6,
  az: 7.8,
  bx: -5,
  by: 1.6,
  bz: 6.6,
  dx: 5,
  dy: 1.8,
  dz: -2,
  ex: -5,
  ey: 1.8,
  ez: -3.4,
  gaze: 0.5,
  wag: 0.4,
  pace: 6,
  ...tail(0.3, 0.02)
})
/** Squeezed into a gap, chin on the ground, one eye on the road. */
const PEEK = pose(
  {
    hy: 6.6,
    hz: -4.6,
    cy: 4.4,
    cz: 3.4,
    ny: 0.9,
    nz: 5.4,
    tp: 0,
    ear: 0.05,
    gaze: 0.75,
    ax: 1.9,
    az: 7.6,
    bx: -1.9,
    bz: 7,
    dz: -3.6,
    ez: -4,
    ...tail(0.8, 0.1)
  },
  CROUCH
)
/** A paw goes up, and comes down flat. */
const RAISE = pose({ bx: -2.6, by: 8.4, bz: 9.8, bp: -0.7, cy: 5.2, cr: 0.35, pupil: 1 }, PEEK),
  SLAP = pose({ bx: -2.2, by: 0, bz: 12.4, bp: 0, cy: 4, cz: 4.4, cr: 0.1, pupil: 1 }, PEEK)
/** Behind a mouse hole, one arm through it. The arm sweeps from side to side. */
const HOLE = pose({ cy: 4, ny: 0.4, nz: 5, ax: 7.5, ay: 0.6, az: 11, ap: 0.2, gaze: 0.6 }, PEEK),
  FEEL = pose({ ax: 1.6, ay: 0, az: 11.8, ap: 0, cr: -0.12 }, HOLE)
/** On its side beside the road, face and all paws toward whoever comes. (Drawn for the other side of the road, see mirror) */
const FLOP = pose({
  hy: 3.6,
  hz: -4.2,
  hr: -1.2,
  cy: 3.4,
  cz: 3.8,
  cr: -1.15,
  arch: 0,
  bend: 0.8,
  nx: -1.8,
  ny: 1.6,
  nz: 5.3,
  ty: -0.45,
  tp: 0,
  tr: -0.35,
  pupil: 1,
  gaze: 0.6,
  ax: -6.8,
  ay: 0.6,
  az: 5.6,
  ap: 0.9,
  bx: -7.4,
  by: 5,
  bz: 6.4,
  bp: 0.4,
  dx: -5.6,
  dy: 0.5,
  dz: -1.6,
  dp: 0.7,
  ex: -6.4,
  ey: 3.6,
  ez: -2.4,
  ep: 0.7,
  wag: 0.5,
  pace: 5,
  ...tail(-0.1, 0, -0.1, -0.5)
})
/** The upper paw winds up, and comes down flat on the road; then the lower one. */
const WIND = pose({ bx: -5.4, by: 9, bz: 6.6, bp: -0.8, cr: -0.95, tr: -0.45 }, FLOP),
  CLAP = pose({ bx: -9.6, by: 0, bz: 6.2, bp: 0, cy: 3.9, cr: -0.6, ax: -6.6, ay: 1.6, az: 3.4 }, FLOP),
  CLAP2 = pose({ ax: -9.4, ay: 0, az: 2.6, ap: 0, cr: -0.8, bx: -6.4, by: 6.4, bz: 8 }, FLOP)
/** Like a leopard on a branch: belly on something narrow, a leg down each side. */
const DRAPE = pose({
  hy: 3.1,
  hz: -4.2,
  cy: 3.2,
  cz: 4,
  arch: -0.2,
  ny: 0.4,
  nz: 5.6,
  tp: 0.12,
  ty: 0.5,
  tr: 0.1,
  ax: 4.2,
  ay: -5.2,
  az: 4.8,
  ap: 0.9,
  bx: -4.2,
  by: -4.7,
  bz: 5.4,
  bp: 0.9,
  dx: 4.3,
  dy: -4.8,
  dz: -4.6,
  dp: 0.9,
  ex: -4.3,
  ey: -5.3,
  ez: -4.2,
  ep: 0.9,
  wag: 0.25,
  pace: 1.6,
  u0: -0.2,
  u1: -0.7,
  u2: -1.2,
  u3: -1.5,
  u4: -1.55,
  u5: -1.4,
  u6: -1.1,
  u7: -0.6,
  v0: 0,
  v1: 0,
  v2: 0,
  v3: 0,
  v4: 0,
  v5: 0,
  v6: 0,
  v7: 0
})
/** The same, and off it goes. */
const DOZE = pose({ ny: -0.6, nz: 5.7, tp: 0.35, eyeL: 0, eyeR: 0, doze: 1, wag: 0.06, pace: 0.8 }, DRAPE)
export const POSES = {
  STAND,
  FLOP: mirror(FLOP),
  WIND: mirror(WIND),
  CLAP: mirror(CLAP),
  CLAP2: mirror(CLAP2),
  NAP,
  ALERT,
  FRIGHT,
  STRETCH,
  CROUCH,
  AIM,
  SIT,
  REACH,
  TUCK,
  LAND,
  HISS,
  CLING,
  PUSH,
  SWAT,
  PEEK,
  RAISE,
  SLAP,
  HOLE,
  FEEL,
  DRAPE,
  DOZE
}

// ---- how it gets from one pose to the next
const HERE = 4, // the first numbers of a pose, x y z yaw, say where the cat is; the rest says how it holds itself
  wrap = (a) => a - TAU * Math.round(a / TAU),
  /** P goes k of the way to pose Q, without leaving its place. */
  blend = (P, Q, k) => {
    for (let i = HERE; i < P.length; i++) P[i] += (Q[i] - P[i]) * k
  },
  /** The pose a move asks for: a name, or [name, { what is different }]. Packed once. */
  asked = (m) => {
    const n = m.to || m.as
    return (m.pose ||= pack(typeof n === 'string' ? POSES[n] : pose(n[1], POSES[n[0]])))
  },
  AIR = pack(REACH),
  GATHER = pack(TUCK),
  DOWN = pack(LAND),
  SLEEP = pack(NAP)
/** In the air, k of the way (0 to 1): long, then gathered, then front paws first. */
function flight(P, k) {
  if (k < 0.4) blend(P, AIR, ease(0, 0.16, k))
  else {
    blend(P, AIR, 1)
    blend(P, GATHER, ease(0.38, 0.6, k))
    blend(P, DOWN, ease(0.6, 0.92, k))
  }
}
/**
 * A scene is a list of moves: { at, take, to, go, high, as, run }, seconds after its cue.
 *   to: name of a pose, or [name, { what is different }]          go: [x, y, z, yaw], a leap to there, `high` metres over the straight line, through the poses of a leap (or `as`, one pose all the way)
 *   run: [[x, y, z], ...], a gallop along these points
 * P is where the cat was when the cue went off; it is changed into where the cat is s seconds later.
 */
export function play(list, s, P) {
  for (const m of list) {
    if (s <= m.at) break
    const k = clamp((s - m.at) / m.take)
    if (m.run) gallop(P, m, k)
    else if (m.go) {
      const [x, y, z, yaw] = m.go,
        dx = x - P[AT.x],
        dy = y - P[AT.y],
        dz = z - P[AT.z],
        far = Math.hypot(dx, dz),
        way = far > 4 ? Math.atan2(dx, dz) : yaw,
        first = P[AT.yaw] + wrap(way - P[AT.yaw]) * ease(0, 0.25, k),
        rise = (dy + 4 * m.high * (1 - 2 * k)) / Math.max(12, far)
      P[AT.x] += dx * k
      P[AT.z] += dz * k
      P[AT.y] += dy * k + 4 * m.high * k * (1 - k)
      P[AT.yaw] = first + wrap(yaw - first) * ease(0.55, 1, k)
      if (m.as) blend(P, asked(m), ease(0, 0.3, k))
      else flight(P, k)
      if (far > 4) P[AT.tip] += -Math.atan(rise) * 0.75 * ease(0, 0.12, k) * (1 - ease(0.9, 1, k))
    } else blend(P, asked(m), m.snap ? 1 - (1 - k) ** 3 : ease(0, 1, k))
  }
  return P
}
const STRIDE = 19
/** Flat out: gathered, stretched, gathered. */
function gallop(P, m, k) {
  const L = m.run,
    f = k * (L.length - 1),
    i = Math.min(L.length - 2, Math.floor(f)),
    u = f - i,
    a = L[i],
    b = L[i + 1],
    n = L[Math.min(L.length - 1, i + 2)],
    y0 = Math.atan2(b[0] - a[0], b[2] - a[2]),
    y1 = Math.atan2(n[0] - b[0], n[2] - b[2]) || y0,
    turn = TAU * ((k * m.far) / STRIDE + 0.12),
    long = Math.cos(turn),
    on = ease(0, 0.05, k),
    paw = (q) => [Math.cos(turn - q), Math.max(0, -Math.sin(turn - q))],
    fl = paw(0),
    fr = paw(0.45),
    hl = paw(Math.PI),
    hr = paw(Math.PI + 0.35)
  P[AT.x] = mix(a[0], b[0], u)
  P[AT.y] = mix(a[1], b[1], u) + 1.5 * Math.max(0, -Math.sin(turn + 0.5))
  P[AT.z] = mix(a[2], b[2], u)
  P[AT.yaw] = y0 + wrap(y1 - y0) * u
  const G = AIR.slice(),
    leg = (n, x, y, z, p) => {
      G[n] = x
      G[n + 1] = y
      G[n + 2] = z
      G[n + 3] = p
    }
  G[AT.hz] = -4 - long
  G[AT.hy] = 8.1 - 0.5 * long
  G[AT.cz] = 4.2 + 0.9 * long
  G[AT.cy] = 8.5 - 0.3 * long
  G[AT.arch] = 0.7 - 1.3 * long
  G[AT.ny] = 2.8
  G[AT.nz] = 5
  G[AT.ear] = 0.7
  // over its shoulder, at you. One sees that eye from the side: a wide pupil would fill it
  G[AT.gaze] = 1
  G[AT.pupil] = 0
  G[AT.tip] = 0.09 * Math.sin(turn)
  leg(AT.ax, 1.7, 3.4 * fl[1], 5.2 + 6 * fl[0], 0.8 * fl[1])
  leg(AT.bx, -1.7, 3.4 * fr[1], 5.2 + 6 * fr[0], 0.8 * fr[1])
  leg(AT.dx, 1.7, 3 * hl[1], -4.2 + 5.6 * hl[0], 0.9 * hl[1])
  leg(AT.ex, -1.7, 3 * hr[1], -4.2 + 5.6 * hr[0], 0.9 * hr[1])
  for (let i = 0; i < TAIL; i++) G[AT.u0 + 2 * i] = 0.5 + 0.2 * long - 0.05 * i
  blend(P, G, on)
}

// ---- the last lap
export const SCENES = ['sveglia', 'tetti', 'piazza', 'agguato', 'zampa', 'porta', 'corsa', 'salto', 'mare', 'arrivo'],
  /** Seconds after it wakes: when the point of the lighthouse comes off, and how long that flies. */
  SNAP = 4,
  FLIGHT = 1.75,
  /** Seconds after it goes for the bell tower: when it starts to push, when it loses patience, and when the top of the tower comes down on the other side of the square. */
  PUSH_AT = 1.6,
  SWIPE = 2.1,
  CRASH = 3.3

/** How the lighthouse stands at time s after the cat woke: it leans over when the cat jumps at it, and never quite comes back. */
const shove = (s) => (s < SNAP - 0.08 ? 0 : 0.075 + (0.13 * Math.sin((s - SNAP) * 6) - 0.075) * Math.exp(-(s - SNAP + 0.08) * 1.3))

/** The top of the bell tower on its way over the square: { d: how far its joint has moved, q: how it is turned }, or null while it stands. */
function tumble(t, M) {
  const s = M.cues.campana?.at >= 0 ? t - M.cues.campana.at : -1
  if (s < PUSH_AT) return null
  const { joint, end } = tower(M).p,
    k = clamp((s - SWIPE) / (CRASH - SWIPE)),
    x = end[0] - joint[0],
    z = end[2] - joint[2],
    l = Math.hypot(x, z),
    doubt = 0.16 * ease(PUSH_AT, SWIPE, s)
  if (k >= 1) return { gone: true }
  return {
    q: mul(ax(z / l, 0, -x / l, mix(doubt, Math.PI / 2, k)), ax(0, 1, 0, Math.PI * ease(0, 1, k))),
    d: [x * k, (end[1] - joint[1]) * k + 52 * k * (1 - k) + 3.4 * Math.sin(doubt) * (1 - k), z * k]
  }
}
const tower = (M) => (M.tower ||= M.list.find((m) => m.key === 'top')),
  /** Has it come down here? Not if somebody had knocked the whole tower over before the cat got to it. */
  down = (t, M) => M.cues.campana?.at >= 0 && t - M.cues.campana.at >= CRASH && !M.solids.broken[tower(M).ids[0]]

/** Which scene went off last, before time t (or at t, if `now`)? -1: none yet. */
function latest(S, t, now) {
  let k = -1,
    at = -1
  for (let i = 0; i < S.cues.length; i++) {
    const a = S.cues[i].at
    if (a >= 0 && a > at && (a < t || (now && a === t))) {
      k = i
      at = a
    }
  }
  return k
}
/** Where the cat was when scene k went off: wherever the scene before had got to. Kept, because every scene needs it all the time. */
function start(k, M, S) {
  const s = S.from[k],
    at = S.cues[k].at
  if (s.at !== at) {
    const j = latest(S, at)
    s.P = j < 0 ? asleep(at, M, S) : play(S.scenes[SCENES[j]], at - S.cues[j].at, start(j, M, S).slice())
    s.at = at
  }
  return s.P
}
/** Where the cat is and what it does at time t. */
function whereabouts(t, M, S) {
  const k = latest(S, t, true)
  if (k < 0) return asleep(t, M, S)
  const s = t - S.cues[k].at,
    P = play(S.scenes[SCENES[k]], s, start(k, M, S).slice())
  if (k === 0) {
    P[AT.y] -= sunk(t, M, S) * (1 - ease(2.75, 3.2, s))
    // it goes where the pencil goes
    const a = shove(s)
    if (a) {
      P[AT.x] -= S.sway[2] * a * 35
      P[AT.z] += S.sway[0] * a * 35
      P[AT.tip] += a
    }
  }
  if (P[AT.wiggle] > 0.01) {
    // the behind, side to side, faster and faster
    const w = P[AT.wiggle] * Math.sin(t * 25)
    P[AT.hx] += 0.75 * w
    P[AT.hr] += 0.16 * w
    P[AT.hy] += 0.2 * Math.abs(w)
  }
  return P
}
/** How far it has come down, because somebody has driven its bed from under it. It goes on sleeping. */
function sunk(t, M, S) {
  let when = Infinity
  for (const i of S.home.on || []) if (M.solids.broken[i]) when = Math.min(when, M.solids.d.tex[i * OBJ_TEX * 4 + 8])
  if (t < when) return 0
  return (
    S.home.y -
    S.home.floor -
    bounce(Math.max(0, t - when - 0.9), 4, 21, 0.4) -
    (S.home.y - S.home.floor) * (1 - clamp((t - when) / 0.9) ** 2)
  )
}
/** On its roof: it breathes, its tail has opinions, and if somebody slides past it opens one eye. */
function asleep(t, M, S) {
  const P = SLEEP.slice(),
    c = M.cues.gatto,
    s = c && c.at >= 0 ? t - c.at : -1,
    b = Math.sin(t * 1.05),
    q = t % 7.3,
    up = s < 0 ? 0 : ease(0.1, 0.7, s) * (1 - ease(4.6, 6.6, s)),
    { x, y, z, yaw } = S.home
  P[AT.x] = x
  P[AT.y] = y - sunk(t, M, S)
  P[AT.z] = z
  P[AT.yaw] = yaw
  P[AT.hy] += 0.16 * (b + 0.22 * b * b)
  P[AT.cy] += 0.13 * Math.sin(t * 1.05 + 0.5)
  P[AT.ny] += 0.1 * Math.sin(t * 1.05 + 0.6) + 2.2 * up
  P[AT.tr] -= 0.25 * up
  P[AT.ty] += 0.5 * up * (1 - ease(0.8, 3, s)) - 0.25 * up
  P[AT.doze] = up > 0.05 ? 0 : 1
  P[AT.eyeL] = s > 0.3 && s < 5.6 && !(s > 2.2 && s < 2.32) ? 1 : 0
  P[AT.wag] = 0.05 + (q < 1.3 ? 0.3 * Math.exp(-q * 1.6) : 0) + 0.45 * up
  P[AT.pace] = 0.8 + (q < 1.3 ? 6 : 0) + 4 * up
  return P
}
/** Where every piece is at time t. Asked for once per piece, worked out once per moment. */
function now(t, M) {
  const S = (M.cat ||= settle(M))
  let key = 0
  for (let i = 0; i < S.cues.length; i++) key = key * 1.37 + S.cues[i].at
  if (S.t !== t || S.key !== key) {
    S.t = t
    S.key = key
    const P = (S.P = whereabouts(t, M, S)),
      gaze = P[AT.gaze]
    if (gaze > 0.01 && M.me) {
      // it keeps an eye on you
      const s = Math.sin(P[AT.yaw]),
        c = Math.cos(P[AT.yaw]),
        dx = M.me.x - P[AT.x] - s * 6,
        dz = M.me.z - P[AT.z] - c * 6,
        y = P[AT.y] + P[AT.cy] + P[AT.ny]
      P[AT.ty] = mix(P[AT.ty], clamp(wrap(Math.atan2(dx, dz) - P[AT.yaw]), -1.35, 1.35), gaze)
      P[AT.tp] = mix(P[AT.tp], clamp(Math.atan2(y - M.me.y - 1, Math.hypot(dx, dz)), -0.3, 0.85), gaze)
    }
    if (P[AT.eyeL] > 0.9 && P[AT.eyeR] > 0.9 && t % 4.1 < 0.11) P[AT.eyeL] = P[AT.eyeR] = 0
    S.B = bones(P, t)
    if (M.me) facing(S.B, M.me)
    shade(S.B, M)
  }
  return S.B
}
const DARK = Object.entries({ hips: 3.6, belly: 3.6, chest: 3.5, head: 3.7, tail1: 1.2, tail3: 1.1, tail5: 1, tail7: 1 }).map(([k, r]) => [
  PIECE[k],
  r
])
/** Its shadow on the ground: a circle for every big piece, pushed away from the sun by how high that piece is. */
function shade(B, M) {
  const G = M.page?.u?.uGiant?.value,
    sun = M.page?.u?.uSun?.value,
    ground = M.ramps?.ground
  if (!G || !ground) return
  DARK.forEach(([k, r], i) => {
    const [x, y, z] = B[k][0],
      h = Math.max(0, y - ground.land(x, z)) / sun.y
    G[i].set(x - sun.x * h, z - sun.z * h, r)
  })
}
/** Once, when the first piece is asked for: everything town.js has written down for us. */
function settle(M) {
  const { home, scenes } = M.list.find((m) => m.p?.scenes).p
  return {
    t: NaN,
    key: NaN,
    home,
    scenes,
    sway: M.list.find((m) => m.key === 'shaft')?.p.n, // a cat may also sleep where there is no lighthouse (src/maps/drawn/porto.js)
    cues: SCENES.map((k) => M.cues[k] || { at: -1 }),
    from: SCENES.map(() => ({ at: -2, P: null })),
    P: null,
    B: null
  }
}

export const HUNT = {
  cat: (t, since, p, o, M) => put(o, now(t, M)[p.n], p.at, p.turn),
  shaft: (t, since, p, o, M) => {
    const c = M.cues.sveglia
    if (c?.at >= 0) about(o, p.n, shove(t - c.at))
  },
  /** The point of the lighthouse: on it, in the air, and then for good where it came down. */
  point: (t, since, p, o, M) => {
    const c = M.cues.sveglia,
      s = c?.at >= 0 ? t - c.at - SNAP : -1
    if (s <= 0) return
    const { neck, tip, end, lead } = p,
      k = clamp(s / FLIGHT),
      d0 = norm(neck, tip),
      d1 = norm(end, lead),
      n = cross(d0, d1),
      l = Math.hypot(...n) || 1,
      a = Math.atan2(l, d0[0] * d1[0] + d0[1] * d1[1] + d0[2] * d1[2])
    o.x = (end[0] - neck[0]) * k
    o.y = (end[1] - neck[1]) * k + 4 * p.high * k * (1 - k)
    o.z = (end[2] - neck[2]) * k
    if (k === 1) o.y += 0.5 * Math.abs(Math.sin((s - FLIGHT) * 14)) * Math.exp(-(s - FLIGHT) * 6)
    set(o, ax(n[0] / l, n[1] / l, n[2] / l, (a + TAU) * k))
  },
  /** Z, as long as it sleeps, wherever that is. */
  zed: (t, since, p, o, M) => {
    const B = now(t, M),
      u = (t * 0.24 + p.a) % 1
    o.y = GONE
    if (M.cat.P[AT.doze] < 0.9) return
    const h = B[PIECE.head][0]
    o.x = h[0] - p.at[0] + 0.7 * Math.sin(t * 1.4 + p.a * 7) + p.a * 2
    o.y = h[1] - p.at[1] + 3 + u * 9
    o.z = h[2] - p.at[2] + 0.4 * Math.sin(t + p.a)
    if (M.cues.arrivo?.at >= 0) o.yaw = -Math.PI / 2 - p.yaw // on the arch it is read from the quay
  },
  top: (t, since, p, o, M) => {
    const T = tumble(t, M)
    if (!T) return
    if (T.gone) o.y = GONE
    else {
      ;[o.x, o.y, o.z] = T.d
      set(o, T.q)
    }
  },
  /** Bells, hands of the clock, the cock: each does what it does (p.key, in life.js), wherever the tower takes it. */
  rides: (t, since, p, o, M) => {
    const T = tumble(t, M)
    MOVERS[p.key](t, T && since < 0 ? t - M.cues.campana.at - PUSH_AT : since, p, o, M)
    if (!T) return
    if (T.gone) {
      o.y = GONE
      return
    }
    const { at, joint } = p,
      v = spun(T.q, [at[0] + o.x - joint[0], at[1] + o.y - joint[1], at[2] + o.z - joint[2]]),
      q = mul(T.q, turned(o.yaw, o.pitch, o.roll))
    o.x = joint[0] + T.d[0] + v[0] - at[0]
    o.y = joint[1] + T.d[1] + v[1] - at[1]
    o.z = joint[2] + T.d[2] + v[2] - at[2]
    set(o, q)
  },
  /** The sun on top of the finishing arch turns, until somebody lies down on it. */
  sun: (t, since, p, o, M) => {
    const c = M.cues.arrivo,
      s = c?.at >= 0 ? t - c.at - 3.6 : -1
    about(o, p.n, t * 0.35 + 0.06 * Math.sin(t * 2.2))
    if (s < 0) return
    const k = ease(0, 0.45, s)
    o.y = -7.4 * k + 0.5 * Math.abs(Math.sin((s - 0.45) * 7)) * Math.exp(-Math.max(0, s - 0.45) * 2.5) * (s > 0.45 ? 1 : 0)
    o.x = p.n[0] * 1.4 * k
    o.z = p.n[2] * 1.4 * k
    about(o, p.n, 0.5 + 0.35 * Math.sin(s * 3.1) * Math.exp(-s * 0.35))
  },
  /** The roofs it slept on: a jolt, and off they go over the front, to lean against their houses for good. */
  slide: (t, since, p, o, M) => {
    const c = M.cues.sveglia,
      s = c?.at >= 0 ? t - c.at - p.after : -1
    if (s <= 0) return
    const k = ease(0.25, 1.05, s),
      fall = ease(0.35, 1.05, s) ** 2,
      rest = s > 1.05 ? 0.07 * Math.sin((s - 1.05) * 16) * Math.exp(-(s - 1.05) * 6) : 0,
      [a, b] = p.n
    o.x = a * 5.4 * k
    o.z = b * 5.4 * k
    o.y = -p.fall * fall + 0.25 * Math.abs(Math.sin(s * 30)) * (1 - ease(0, 0.3, s))
    about(o, [b, 0, -a], 0.1 * ease(0, 0.3, s) + 0.62 * k + rest)
  },
  plume: (t, since, p, o, M) => {
    const c = M.cues[p.cue],
      s = c?.at >= 0 ? t - c.at - p.after : -1
    if (s < 0 || s > 1.5) o.y = GONE
    else {
      o.y = -9 * (1 - Math.sin(Math.min(1, s / 1.5) * Math.PI) ** 0.7)
      o.yaw = s * 0.4
    }
  },
  /** A paw print stays where the paw has been. */
  print: (t, since, p, o, M) => {
    const c = M.cues[p.cue]
    if (!(c?.at >= 0 && t - c.at >= p.after)) o.y = GONE
  },
  /** What is left of the tower after that. */
  lying: (t, since, p, o, M) => {
    if (!down(t, M)) o.y = GONE
  },
  /** Its bells never stop again, and they mind being driven under. */
  swinging: (t, since, p, o, M) => {
    if (!down(t, M)) {
      o.y = GONE
      return
    }
    const s = t - M.cues.campana.at - CRASH
    about(
      o,
      p.n,
      0.13 * Math.sin(t * p.w + p.a) +
        0.8 * Math.exp(-s * 0.4) * Math.sin(s * p.w) +
        (since >= 0 ? 0.9 * Math.exp(-since * 0.6) * Math.sin(since * p.w * 1.4) : 0)
    )
  },
  /** Its light goes out with the point. */
  beam: (t, since, p, o, M) => {
    o.yaw = t * 0.42
    const c = M.cues.sveglia
    if (c?.at >= 0 && t - c.at > SNAP) o.y = GONE
  }
}
const norm = (a, b) => {
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...v)
    return v.map((q) => q / l)
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
