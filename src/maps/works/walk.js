// The last lap of the compasses: where they put their points, and when. Everything is worked out from the clock and from when the player passed certain places, so UNDO, slow motion and the flip-book need nothing extra.
// They walk the only way compasses can: swing round one point, plant the other. A scene is a list of such steps and of ways to hold themselves; play() turns it into a pose, and compasses.js turns the pose into places for every piece.
import { clamp, ease, mix, TAU } from '../porto/turn.js'

/** Length of a leg from the hinge to the knee, and from the knee to the point. */
export const THIGH = 32,
  SHIN = 30,
  LEG = THIGH + SHIN
/** They cannot open wider than this without lying down. */
const WIDEST = 114,
  QUARTER = Math.PI / 2

/**
 * How they stand on the first two laps: needle in the middle of the circle, lead on it.
 *   n l     the two points, needle and lead: x y z
 *   low     0 stands up straight, 1 sits on the ground: the knees go outward
 *   bow     leans over the line between its points, radians
 *   own h face   how much (0 to 1) the hinge is at h, looking along the yaw `face`, instead of where the legs would carry it
 *   knees   0 the knees go outward, 1 upward
 *   nod turn tilt   of the head; gaze: how much it follows the player
 *   eye     the slot of the screw: 0 lies flat and is bored, a quarter turn is wide awake. lid: 1 half shut, brow: how crooked
 *   sway    how badly it keeps its balance
 */
export const REST = {
  nx: 27,
  ny: 0,
  nz: 80,
  lx: -17,
  ly: 0,
  lz: 80,
  low: 0,
  bow: 0,
  own: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  face: 0,
  knees: 0,
  nod: 0,
  turn: 0,
  tilt: 0,
  gaze: 0,
  eye: 0,
  lid: 1,
  brow: 0,
  sway: 0
}

// ---- what a scene is made of
/**
 * Swing round one point and plant the other ('n' the needle, 'l' the lead) at x z. at, take: seconds after the cue. lift: metres it clears on the way.
 * more: y how high it ends (0 on the ground); way 1 or -1 to go round the long way; round: so many full turns; sag: metres it comes nearer to the standing point in the middle; soft: it does not come down hard.
 */
const step = (at, take, foot, [x, z], lift = 6, more = {}) => ({ at, take, foot, x, z, lift, ...more }),
  /** Hold yourself differently: any of the numbers above except the points. */
  hold = (at, take, to, more = {}) => ({ at, take, to, ...more })
const AWAKE = { eye: QUARTER, lid: 0 },
  UP = { own: 0, knees: 0, low: 0, bow: 0, nod: 0, turn: 0, tilt: 0, sway: 0 }

const wrap = (a) => a - TAU * Math.round(a / TAU),
  other = { n: 'l', l: 'n' }
/** One point k of the way (0 to 1) through its step, the other one standing. land(x, z): height of the ground. */
export function swing(P, m, k, land) {
  const a = m.foot,
    b = other[a],
    e = ease(0, 1, k)
  let px = P[b + 'x'],
    pz = P[b + 'z']
  const far = Math.hypot(m.x - px, m.z - pz)
  if (far > WIDEST) {
    // too far for one step: the standing foot comes along
    const q = ((far - 78) / far) * e
    P[b + 'x'] = px += (m.x - px) * q
    P[b + 'z'] = pz += (m.z - pz) * q
    P[b + 'y'] += 14 * Math.sin(Math.PI * k)
  } else P[b + 'y'] = mix(P[b + 'y'], land(px, pz), ease(0, 0.25, k)) // whoever was interrupted in the middle of a step puts that foot down first
  const x0 = P[a + 'x'] - px,
    z0 = P[a + 'z'] - pz,
    x1 = m.x - px,
    z1 = m.z - pz,
    a0 = Math.atan2(x0, z0)
  let turn = wrap(Math.atan2(x1, z1) - a0)
  if (m.way && turn * m.way < 0) turn += TAU * m.way
  if (m.round) turn = TAU * m.round
  const t = a0 + turn * e,
    r = mix(Math.hypot(x0, z0), Math.hypot(x1, z1), e) - (m.sag || 0) * Math.sin(Math.PI * e)
  P[a + 'x'] = px + Math.sin(t) * r
  P[a + 'z'] = pz + Math.cos(t) * r
  P[a + 'y'] = mix(P[a + 'y'], m.y ?? land(m.x, m.z), e) + m.lift * Math.sin(Math.PI * k) ** 0.75
}
/** They weigh something: after a point comes down everything gives a little, and comes back. */
const give = (s) => (s < 0 || s > 1.6 ? 0 : 0.11 * Math.exp(-s * 4.6) * Math.sin(s * 12))

/** P is how they stood when the cue went off; it is changed into how they stand s seconds later. at: { land, thing, back }: the ground, what they are about to pick up, and where they put it back (m.pick says which). */
export function play(list, s, P, at) {
  let rock = 0
  for (const m of list) {
    if (s <= m.at) continue
    const k = clamp((s - m.at) / m.take)
    if (m.foot) {
      swing(P, m.pick ? { ...m, ...at[m.pick]() } : m, k, at.land)
      if (k === 1 && !m.soft) rock += give(s - m.at - m.take)
    } else {
      if (m.to.own && !P.own) for (const q of ['hx', 'hy', 'hz', 'face']) P[q] = m.to[q] // it counts from nothing: no journey from where it was last
      for (const q in m.to) P[q] = mix(P[q], m.to[q], m.snap ? 1 - (1 - k) ** 3 : ease(0, 1, k))
    }
  }
  P.rock = rock
  return P
}

// ---- the lap
/** The middle of the hole, how wide it is, how high the tower on it is, and how far below the page the desk is. */
export const TOWER = { x: 198, z: -212, r: 30.5, high: 43, desk: -8 }
const START = [TOWER.x + Math.sin(0.24) * TOWER.r, TOWER.z + Math.cos(0.24) * TOWER.r],
  MID = [TOWER.x, TOWER.z]
/** Where the needle goes through the road: on the quay, and in the turbine hall. */
export const HOLES = [
  [3.4, 37],
  [84.6, -123.2]
]
/** Seconds from the cue `circle` until the circle is closed. */
export const CLOSED = 3.75
/** Seconds after the cue `rival`: when they have got hold of it, and when they let go again; and where on the road it stands then, facing the wrong way. */
export const PICK = 0.55,
  PUT = { at: 2.85, x: 83, z: 55, yaw: Math.PI / 2 }
/** The line they draw at the very end: from here, straight across the road, in so many seconds. */
export const LINE = { x0: 11, x1: -11, z: -80.6, take: 0.9 }
/** Beyond the finish: where the needle waits while the lead draws, and where the lead comes down afterwards, so that they stand over the road for whoever drives out. */
export const ASTRIDE = [
  [14.5, -34],
  [-11.2, -17]
]
/** And when they bow, seconds after the cue `line`. */
export const BOW = 1.6

export const SCENES = {
  // somebody has pressed the wrong button. The needle comes out of the page
  wake: [
    hold(0, 0.12, AWAKE, { snap: true }),
    hold(0.08, 0.2, { bow: 0.09 }),
    hold(0.28, 0.14, { bow: -0.04 }, { snap: true }),
    step(0.28, 0.36, 'n', [25, 75], 4, { y: 8, soft: true })
  ],
  // and goes into the road in front of you. Not there, then
  jab: [
    hold(0, 0.3, { ...UP, ...AWAKE }),
    step(0, 0.62, 'n', HOLES[0], 7),
    hold(0.5, 0.25, { bow: 0.22, gaze: 0.8 }),
    step(1.15, 0.3, 'n', HOLES[0], 0, { y: 12, soft: true }),
    hold(1.15, 0.6, { bow: 0 }),
    step(1.45, 0.72, 'n', [37.5, 65.5], 10)
  ],
  // the lead runs ahead of you round the outside of the bend, and draws your line
  round: [hold(0, 0.4, { ...UP, gaze: 0 }), step(0, 1.75, 'l', [114, 101], 0, { way: 1, sag: 28 })],
  // a pencil is a pencil
  rival: [
    hold(0, 0.5, { low: 0.2, gaze: 0 }),
    step(0, PICK, 'n', [0, 0], 14, { pick: 'thing', soft: true }),
    hold(0.6, 0.65, { own: 1, hx: 97, hy: 19, hz: 104.5, face: -1.55 }),
    step(0.6, 0.65, 'n', [87, 96.5], 0, { y: 20, soft: true }),
    hold(1.25, 0.2, { tilt: 0.24, eye: 0.9 }, { snap: true }),
    hold(1.7, 0.2, { tilt: -0.24, eye: 2.2 }, { snap: true }),
    hold(2.1, 0.2, { tilt: 0, eye: 0.15 }, { snap: true }),
    step(2.2, PUT.at - 2.2, 'n', [0, 0], 0, { pick: 'back', soft: true }),
    hold(2.2, 0.65, { own: 0, low: 0.35 }),
    hold(2.9, 0.4, { ...AWAKE, gaze: 0.8 })
  ],
  // over the tank farm, to stand behind the containers at the end of the road and wait for you
  stride: [
    hold(0, 0.4, { ...UP, ...AWAKE, low: 0.2, gaze: 0 }),
    step(0, 0.95, 'n', [176, 30], 9),
    step(0.95, 0.95, 'l', [186, -46], 9),
    hold(1.3, 0.7, { low: 0.42, gaze: 0.75 }),
    hold(2.5, 0.3, { tilt: 0.16 }),
    hold(3.4, 0.3, { tilt: -0.12 })
  ],
  // no, not you
  onward: [hold(0, 0.35, { ...UP, low: 0.2, gaze: 0 }), step(0, 0.9, 'n', [216, -104], 9), step(0.9, 0.85, 'l', START, 9)],
  // one leg down the cooling tower, the other round it
  circle: [
    hold(0, 0.45, { ...UP, own: 1, knees: 1, hx: START[0], hy: 56, hz: START[1], face: -1.34 }),
    step(0, 0.5, 'n', MID, 0, { y: TOWER.high + 5, soft: true }),
    // down the chimney, through the page, and into the desk (from higher up nobody would see the face)
    step(0.5, 0.36, 'n', MID, 0, { y: TOWER.desk }),
    hold(0.68, 0.28, { own: 0, knees: 0, low: 0.11 }),
    step(1.05, CLOSED - 1.05, 'l', START, 0, { round: 1, soft: true }),
    // the ground has gone from under one of their legs, and so has the tower. They bend down over the hole to see where, and then look at you
    hold(CLOSED + 0.3, 0.3, { nod: 0.55, eye: 1.2 }),
    hold(CLOSED + 0.4, 0.8, { own: 1, hx: 197, hy: 25, hz: -230, face: -0.4, nod: 0.6 }),
    hold(CLOSED + 1.6, 0.35, { nod: 0, gaze: 0.9, eye: QUARTER })
  ],
  // bent low over the paper, step by step along the road ahead of you: that is how one measures with a pair of compasses
  measure: [
    hold(0, 0.7, { ...UP, ...AWAKE, low: 0.62, gaze: 0.7 }),
    step(0, 0.9, 'n', [167.6, -261.5], 14),
    step(0.9, 0.8, 'l', [203, -246], 8),
    step(1.7, 1.0, 'n', [243.7, -251.5], 12, { way: -1 }),
    step(2.7, 0.9, 'l', [238, -206], 8),
    step(3.6, 1.0, 'n', [262, -170], 9, { way: -1 }),
    step(4.6, 0.9, 'l', [226.5, -146.5], 8),
    step(5.5, 1.0, 'n', [214, -110], 9, { way: -1 }),
    hold(6.4, 0.6, { low: 0.1, gaze: 0 }),
    step(6.5, 0.9, 'l', [176, -140], 9),
    step(7.4, 1.1, 'n', [112, -99], 18, { way: -1 }),
    step(8.5, 1.1, 'l', [86, -152], 14)
  ],
  // the roof of the turbine hall has been left out for clarity. Down through it, and out again before anybody gets there
  hall: [hold(0, 0.3, UP), step(0, 0.55, 'n', HOLES[1], 30), step(0.92, 0.36, 'n', HOLES[1], 0, { y: 15, soft: true })],
  // over the wall of dials and ahead of you to the finish, one leg stretched out beyond it, the head over the last thing that stands in the way
  last: [
    hold(0, 0.3, UP),
    step(0, 0.9, 'n', [38, -108], 26),
    step(0.9, 1.0, 'l', [LINE.x0, LINE.z], 10, { way: -1 }),
    step(1.9, 0.85, 'n', ASTRIDE[0], 20),
    hold(2.35, 0.7, { own: 1, hx: 10, hy: 21, hz: -88.5, face: Math.PI, gaze: 0.8 })
  ],
  // underline it. Then one step back, as far as the legs will go, and a bow, high enough to look over the place that is written in the middle of the picture then
  line: [
    step(0, LINE.take, 'l', [LINE.x1, LINE.z], 0, { sag: 1.3 }),
    hold(0, LINE.take, { hx: 3 }),
    step(LINE.take + 0.05, BOW - LINE.take - 0.05, 'l', ASTRIDE[1], 20),
    hold(LINE.take, BOW - LINE.take, { hx: 1.6, hy: 19.5, hz: -24 }),
    hold(BOW + 0.1, 0.35, { hy: 15.8, gaze: 0, nod: 0.75, eye: 0, lid: 1 }),
    hold(BOW + 0.9, 0.5, { hy: 19.5, gaze: 0.8, nod: 0, ...AWAKE })
  ]
}
const PEER = [
  hold(0, 0.4, { ...UP, ...AWAKE, low: 0.35, gaze: 0 }),
  step(0, 0.9, 'n', [TOWER.x - 24, TOWER.z + 27], 9),
  step(0.9, 0.8, 'l', START, 6),
  hold(1.8, 0.4, { nod: 0.5, tilt: 0.15 }),
  hold(3.4, 0.4, { nod: 0, tilt: 0, gaze: 0.9 })
]
/** What the player passes to set each of them off, metres along the road. */
export const CUES = {
  wake: 74,
  jab: 98,
  round: 197,
  rival: 253,
  stride: 424,
  onward: 500,
  circle: 545,
  measure: 742,
  hall: 1096,
  last: 1188,
  line: 14
}
export const ORDER = Object.keys(CUES)

// ---- the first two laps: round and round, a little bored
/** How far the lead goes along the circle before it is lifted and carried back, radians. */
export const WALK = 1.93
const ROUND = 34
/** Seconds into the round, how far the lead has walked (radians), and how far it is off the paper on the way back. */
export const idle = (t) => {
  const u = (((t - 103.5) % ROUND) + ROUND) % ROUND
  return [u, WALK * (ease(0, 14, u) - ease(19, 30, u)), ease(17, 19, u) * (1 - ease(30, 32, u))]
}
/** Their pose at time t, if nobody has pressed anything. */
export function bored(t) {
  const P = { ...REST },
    [, a, off] = idle(t)
  P.lx = 27 - 44 * Math.cos(a)
  P.lz = 80 + 44 * Math.sin(a)
  P.ly = 1.2 * off
  P.tilt = 0.05 * Math.sin(t * 0.7)
  P.brow = 0.12 * Math.sin(t * 0.31)
  return P
}

// ---- where they are
/** Which scene went off last before time t (or at t, if `now`)? -1: none yet. */
function latest(S, t, now) {
  let k = -1,
    at = -1
  for (let i = 0; i < S.cues.length; i++) {
    const a = S.cues[i].at
    if (a >= 0 && a >= at && (a < t || (now && a === t))) {
      k = i
      at = a
    }
  }
  return k
}
/** Scene k. There is only one tower: whoever comes round again finds them at the edge of the hole, looking in. */
const scene = (k, S) => (ORDER[k] === 'circle' && S.gone() >= 0 && S.cues[k].at > S.gone() + 1 ? PEER : SCENES[ORDER[k]])
/** How they stood when scene k went off: wherever the scene before had got to. Kept, because every scene needs it all the time. */
function start(k, S) {
  const s = S.from[k],
    at = S.cues[k].at
  if (s.at !== at) {
    const j = latest(S, at)
    s.P = j < 0 ? bored(at) : play(scene(j, S), at - S.cues[j].at, { ...start(j, S) }, S.world)
    s.at = at
  }
  return s.P
}
/** Their pose at time t. */
export function whereabouts(t, S) {
  const k = latest(S, t, true)
  if (k < 0) return bored(t)
  const P = play(scene(k, S), t - S.cues[k].at, { ...start(k, S) }, S.world)
  P.low += P.rock
  if (P.sway) P.bow += P.sway * Math.sin(t * 6.3)
  return P
}
