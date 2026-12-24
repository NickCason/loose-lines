// What the dragon does on the last lap, and what comes down because of it. Where it flies and when stands in flight.js, how it is painted in dragon.js.
// Everything here is worked out from the clock and from when the player passed the places in CUES, so slow motion, UNDO and the flip-book need nothing extra.
import { clamp, lerp, smooth, TAU } from '../../core/math.js'
import { GAZE, mesh, thick } from './dragon.js'
import { abreast, CUES, frame, levelWith, LONG, PAGODA, reach, SEAL, timetable, watch, way } from './flight.js'
import { AWAY, MOVES, mul, put, rx, ry, rz, turn } from './moves.js'
import { say } from './noise.js'

const { sin, cos, max, min, abs, sqrt, PI } = Math

// ---- how it behaves, written as a score: seconds of the timetable, and how much; gently from one to the next
const score = (line) => line.split(' ').map((k) => k.split(':').map(Number))
const ACT = {
  /** Metres of it that the ink has filled, from the tail on. */
  full: score('0.05:0 1.2:178'),
  /** The gold eye. */
  eye: score(
    '1.05:0 1.18:1.2 1.6:1 9.72:1 9.8:1.35 11.2:1.3 12:1 20.3:1 20.6:0.42 21.15:0.36 21.35:1.25 21.9:1 27.75:1 28.05:0.12 28.6:0.1 28.95:1.15 29.4:1'
  ),
  /** The other one is still asleep. It misses a toad that way. */
  other: score('9.7:0 9.78:1.4 11.6:1.3 12.4:0 28.55:0 28.65:1 29.2:0.6 29.7:0 42.7:0 42.85:1.1'),
  jaw: score(
    '1.2:0.03 1.75:0.62 2.4:0.3 2.85:0.2 3.15:0.78 3.6:0.7 4.1:0.12 7.9:0.12 8.25:0.62 8.36:0.04 8.9:0.1 9.12:0.74 9.55:0.68 9.72:0.18 9.86:0.64 10.6:0.5 11.5:0.1 20.3:0.1 20.7:0.03 21.2:0.02 21.4:0.42 22:0.15 22.3:0.2 22.55:0.8 22.7:0.8 22.8:0.02 27.2:0.08 27.34:0.5 27.6:0.16 27.7:0.2 27.95:0.74 28.3:0.62 28.42:0.95 28.75:0.82 29.1:0.2 30:0.1 35:0.1 35.4:0.64 36.2:0.52 36.6:0.1 42.1:0.1 42.4:0.78 42.7:0.7 43:0.3'
  ),
  /** How far it turns its head to the player. */
  gaze: score(
    '1.3:0 1.8:0.95 3.7:1 4.6:0.3 5.2:0 8.7:0 9:0.9 9.6:0.9 9.75:0 20.2:0 20.6:1 21.5:1 22.2:0.2 22.5:0 26.4:0 27:1 29.1:1 29.6:0.2 30.8:0.2 31.2:0.95 33.2:0.95 33.8:0 39.7:0 40:1 41.5:1 41.9:0.2 42.2:0'
  ),
  /** And where else it looks: to its left, down, and with its head on one side. */
  left: score('9.7:0 9.82:-1 10.6:-0.7 11.4:0'),
  down: score('27.2:0 27.36:-0.35 27.55:-0.1 27.7:-0.12 28.15:-0.85 28.32:-0.9 28.43:0.5 28.8:0.2 29.2:0'),
  tilt: score('31:0 31.6:0.2 33:0.15 33.6:0 40:0 40.4:0.22 41.2:0.18 41.6:0'),
  fright: score('9.74:0 9.82:1 10.8:0.8 12:0'),
  shake: score('9.76:0 9.84:1 11:0.5 11.6:0 20.5:0 20.7:0.35 21.2:0.5 21.3:0'),
  sway: score(
    '1.3:0 2.4:0.7 8.5:0.8 9.2:0.35 10.6:0.5 11.6:0.9 19.6:0.8 20.2:0.05 21.4:0.05 22:0.6 38.4:0.7 39:0.2 41.4:0.15 42.2:0.6 43.4:0.2'
  ),
  breath: score('27.75:0 28.2:0.26 28.42:-0.06 29:0'),
  /** The brush runs dry between the frog and the great brush, and again before the river. */
  dry: score('9:0 14.2:0.42 15.3:0.46 15.7:0 24:0 33:0.28 37.9:0.4 38.2:0'),
  wet: score('1:0 1.6:1 9:0.7 14:0.1 15.4:0.1 15.8:1 28:0.7 37.8:0.1 38.4:1.3 40:1 43:0.6'),
  /** How hard it squeezes the pagoda: once, and once more. */
  tight: score('19.9:0 20.45:0.1 20.7:0.07 21.1:0.17 21.3:0')
}
const act = (name, T) => {
  const L = ACT[name]
  let i = 0
  while (i < L.length && L[i][0] <= T) i++
  if (!i) return L[0][1]
  if (i === L.length) return L[i - 1][1]
  return lerp(L[i - 1][1], L[i][1], smooth(L[i - 1][0], L[i][0], T))
}
/** When things happen. */
export const WHEN = {
  awake: 1.25,
  pop: 21.3,
  worn: 21.75,
  word: 22.68,
  sneeze: 28.42,
  plunge: 37.95,
  lies: 38.65,
  gate: 42.34,
  fall: 43.12,
  stamp: 43.68,
  lift: 44.4,
  gone: 45.3
}

// ---- where all of it is
const SLEEP = 1.35, // where on its way it lies until then
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** Once, when the first of its parts is asked for. */
function settle(M) {
  const me = M.list.find((m) => m.key === 'dragon')
  return { ...me.p, tt: timetable(me.p.way.at), cues: CUES.map(([k]) => M.cues[k] || { at: -1 }), t: NaN, key: NaN, B: null }
}
/** Everything about the dragon at time t: worked out once per moment, asked for by all its parts. */
export function pose(t, M) {
  const D = (M.dragon ||= settle(M)),
    ats = D.cues.map((c) => c.at)
  let key = M.cues.breath?.at ?? -1
  for (const at of ats) key = key * 1.37 + at
  if (D.t === t && D.key === key) return D
  D.t = t
  D.key = key
  const { T, born } = watch(t, ats, D.tt),
    me = M.me,
    A = (name) => act(name, T)
  let s = reach(D.tt, max(T, SLEEP))
  // through the bamboo it keeps pace with you, first beside you, then further round the bend (or its own neck would hide the eye), then in front
  const pace = me ? smooth(30.7, 31.3, T) * (1 - smooth(33.3, 34, T)) : 0
  if (pace > 0) s = lerp(s, clamp(levelWith(D.way, abreast(M.ramps.ground.road, me.x, me.z)) + 13 + 7 * smooth(31.1, 31.7, T) + 12 * smooth(32.2, 33.2, T), s - 40, s + 40), pace * 0.9)
  const F = frame(D.way, s),
    shake = A('shake'),
    pull = [sin(t * 53) * 0.2 * shake, sin(t * 47 + 1) * 0.15 * shake, sin(t * 59 + 2) * 0.2 * shake],
    tight = A('tight'),
    ex = F.o[0] - PAGODA.x,
    ez = F.o[2] - PAGODA.z,
    grip = tight * smooth(24, 17, sqrt(ex * ex + ez * ez))
  F.o[0] += pull[0] - ex * grip
  F.o[1] += pull[1]
  F.o[2] += pull[2] - ez * grip
  let left = A('left'),
    down = A('down')
  const gaze = A('gaze')
  if (gaze > 0 && me) {
    const to = [me.x - F.o[0], me.y + 1 - F.o[1], me.z - F.o[2]],
      a = dot(to, F.x),
      b = dot(to, F.y),
      c = dot(to, F.z)
    left += gaze * clamp(Math.atan2(a, c), -1.9, 1.9)
    down += gaze * clamp(-Math.atan2(b, sqrt(a * a + c * c)), -0.9, 0.9)
  }
  const asleep = T < WHEN.awake,
    nap = asleep && M.cues.breath?.at >= 0 ? t - M.cues.breath.at : -1
  return Object.assign(D, {
    T,
    s,
    born,
    asleep,
    at: F.o,
    q: mul(mul(F.q, ry(left)), mul(rx(down), rz(A('tilt')))),
    pull,
    tight,
    sway: A('sway'),
    run: s * 0.22 + 2.4 * max(0, T - WHEN.awake), // it does not run in its sleep
    full: A('full'),
    dry: A('dry'),
    wet: A('wet'),
    // on the second lap the mountain breathes, and once it looks who is making that noise
    breath: nap < 0 ? A('breath') : 0.4 * (0.5 - 0.5 * cos(nap * 1.5)),
    eye: nap < 0 ? A('eye') : 0.42 * smooth(1.9, 2.2, nap) * (1 - smooth(3.6, 4, nap)),
    other: A('other'),
    jaw: A('jaw'),
    fright: A('fright')
  })
}
/** What its watch says. On a sheet without a dragon (a drawn track borrows our toad and our lanterns) it is always long before. */
const hour = (t, M) => (M?.cues?.wake ? pose(t, M).T : -1e3)
/** Hands it all to the graphics card (see BEAST in dragon.js), puts its back over the bridge, and its shadow on the ground. */
function steer(t, M) {
  const D = pose(t, M),
    U = M.page?.u,
    B = U?.uBeast?.value
  if (B) {
    B[0].set(D.s, D.born, D.sway, D.run)
    B[1].set(D.full, D.asleep ? 1 : 0, D.dry, D.breath)
    B[2].set(D.pull[0], D.pull[1], D.pull[2], 24)
    B[3].set(D.q[0], D.q[1], D.q[2], D.q[3])
    B[4].set(D.jaw, D.eye, D.other, D.fright)
    B[5].set(PAGODA.x, PAGODA.z, D.tight, D.wet)
    B[6].set(D.at[0], D.at[1], D.at[2], 0)
    B[7].set(D.T >= WHEN.stamp ? 1 : 0, 0, 0, 0)
    // the ink it sneezed, and since when its back is the road
    const wet = D.cues[SNEEZE].at,
      back = D.cues[BRIDGE].at
    U.uInked.value.set(
      wet >= 0 && D.T > WHEN.sneeze - 1 ? wet + WHEN.sneeze - CUES[SNEEZE][2] : -1,
      back >= 0 && D.T > WHEN.lies - 1 ? back + WHEN.lies - CUES[BRIDGE][2] : -1,
      0,
      0
    )
    shade(D, M, U.uGiant.value)
    slippery(D, M, U.uInked.value.x >= 0 ? t - U.uInked.value.x : -1)
  }
  bridge(D, M)
}
/** Wet ink is slippery. Only the player gets that far while it is; so as long as he is in it, all the ground is as if it had rained (and the weather, if there is any, has the last word). */
function slippery(D, M, age) {
  const me = M.me,
    ground = M.ramps?.ground
  if (!me || !ground) return
  const deep =
    age > 0 && age < 30 && D.blots.some(([x, z, r, late]) => Math.hypot(me.x - x, me.z - z) < r * (1 - Math.exp(-9 * max(0, age - late))))
  if (deep || D.slick) ground.wet = deep ? 0.85 * (1 - smooth(12, 30, age)) : 0
  D.slick = deep
}
const SNEEZE = CUES.findIndex(([k]) => k === 'sneeze'),
  BRIDGE = CUES.findIndex(([k]) => k === 'bridge')
/** Its shadow falls straight down: a row of circles under the part of it that is closest to the player. */
function shade(D, M, G) {
  const me = M.me,
    ground = M.ramps?.ground
  let u0 = -1
  if (me && ground && !D.asleep && D.T < WHEN.stamp) {
    let bd = 60
    for (let u = 0; u < 140; u += 5) {
      const i = Math.floor(clamp(D.s - u, 0, D.way.n - 1)) * 4,
        P = D.way.P,
        d = Math.hypot(P[i] - me.x, P[i + 2] - me.z)
      if (d < bd && P[i + 1] > me.y + 2) {
        bd = d
        u0 = u
      }
    }
  }
  for (let k = 0; k < 8; k++) {
    if (u0 < 0) {
      G[k].set(0, 0, -1e3)
      continue
    }
    const u = clamp(u0 + (k - 3.5) * 3.6, 0, 150),
      i = Math.floor(clamp(D.s - u, 0, D.way.n - 1)) * 4,
      P = D.way.P,
      high = P[i + 1] - ground.land(P[i], P[i + 2])
    G[k].set(P[i], P[i + 2], thick(u) * (1.05 - 0.6 * smooth(12, 60, high)))
  }
}
/** As long as it lies across the bridge, its back carries whoever drives there (the planks are laid in giant() below). */
function bridge(D, M) {
  const L = M.ramps?.decks
  if (!L || !D.planks) return
  D.planks.forEach(({ i, y0, y1, s }) => {
    const d = L[i],
      here = D.s > s + 6 && D.s - LONG * 0.94 < s
    if (!d) return
    d.y0 = here ? y0 : AWAY
    d.y1 = here ? y1 : AWAY
    d.low = here ? min(y0, y1) : AWAY
  })
}

// ---- what else moves because of it
/** The seal and who brings it: down from the sky, a moment of quiet, and up again. */
const falling = (T) => {
  if (T < WHEN.fall || T > WHEN.gone) return AWAY
  if (T < WHEN.stamp) return 95 * (1 - ((T - WHEN.fall) / (WHEN.stamp - WHEN.fall)) ** 2)
  return T < WHEN.lift
    ? 0.5 * abs(sin((T - WHEN.stamp) * 17)) * Math.exp(-(T - WHEN.stamp) * 9)
    : 120 * ((T - WHEN.lift) / (WHEN.gone - WHEN.lift)) ** 2
}
export const STONE = { w: 19, h: 11 }
/** Where on its head a hat sits: on the horns, so that one sees it is a hat. */
const BROW = [0, 6, -1.6]
export const GIANT = {
  dragon: (t, since, p, o, M) => steer(t, M),
  /** The floors of the pagoda are squeezed upwards, one after the other, and settle again. */
  floor: (t, since, p, o, M) => {
    const { T, tight } = pose(t, M),
      s = T - WHEN.pop,
      ring = s > 0 && s < 4 ? sin(s * 15 - p.k) * Math.exp(-s * 1.7) : 0
    o.y = tight * 5.4 * p.k + ring * 0.24 * p.k
    o.yaw = tight * 0.5 * (p.k % 2 ? 1 : -1) + ring * 0.05
    o.roll = tight * 0.12 * sin(t * 31 + p.k * 2)
  },
  /** The top one comes off like a cork, and comes down on the head of whoever did that. The word knocks it off again. */
  hat: (t, since, p, o, M) => {
    const D = pose(t, M),
      { T } = D
    if (T < WHEN.pop || T > 60) {
      GIANT.floor(t, since, p, o, M)
      return
    }
    const seat = (d) => {
      const v = turn(d.q, BROW)
      return { X: [d.at[0] + v[0], d.at[1] + v[1], d.at[2] + v[2]], q: mul(d.q, rx(-0.16)) }
    }
    if (T < WHEN.word) {
      const { X, q } = seat(D),
        k = clamp((T - WHEN.pop) / (WHEN.worn - WHEN.pop))
      put(o, p, { X: [0, 1, 2].map((i) => lerp(p.P[i], X[i], k) + (i === 1 ? 22 * k * (1 - k) : 0)), q: k < 1 ? mul(ry(k * TAU), q) : q })
      return
    }
    // and from there it falls, turning over
    const f = T - WHEN.word,
      from = p.knocked,
      y = from[1] + 9 * f - 7.5 * f * f
    put(o, p, { X: [from[0] + 11 * f, y, from[2] + 9 * f], q: mul(ry(f * 2), rx(f * 3.4)) })
    if (y < -30) o.y = AWAY
  },
  /** The lamp behind its eye: only there while the eye is open. */
  eyelight: (t, since, p, o, M) => {
    const D = pose(t, M)
    if (D.eye < 0.3 || D.T > WHEN.stamp) {
      o.y = 0
      return
    }
    const v = turn(D.q, GAZE)
    o.x = D.at[0] + v[0]
    o.y = D.at[1] + v[1] - p.P[1]
    o.z = D.at[2] + v[2]
  },
  stone: (t, since, p, o, M) => {
    o.y = falling(hour(t, M)) - p.P[1] + SEAL.y
  },
  /** The river goes up where it dives in. */
  plume: (t, since, p, o, M) => {
    const s = hour(t, M) - WHEN.plunge
    if (s < 0 || s > 1.7) o.y = AWAY
    else {
      o.y = -13 * (1 - sin(min(1, s / 1.7) * PI) ** 0.7)
      o.yaw = s * 0.5
    }
  },
  /** The toad sleeps through most of it. Then somebody roars next to its ear; and at the end somebody has to sit on the lid. */
  toad: (t, since, p, o, M) => {
    const T = hour(t, M)
    if (T > WHEN.fall && T < WHEN.gone) {
      const land = T > WHEN.stamp ? Math.exp(-(T - WHEN.stamp) * 6) : 0,
        s = T > WHEN.stamp + 0.04 ? T - WHEN.stamp - 0.04 : -1,
        y = SEAL.y + STONE.h + falling(T)
      MOVES.toad(t, s, { ...p, A: [SEAL.x, y, SEAL.z, SIT], B: [SEAL.x, y - land, SEAL.z, SIT], croak: 1 }, o)
      return
    }
    // on the last lap it does not wake up for a car
    const s = T > 4 && T < 14 ? (T > 9.5 ? T - 9.58 : -1) : since
    MOVES.toad(t, s, T > 9.3 && T < 12 ? { ...p, croak: smooth(9.5, 9.62, T) * (1 - smooth(9.75, 10.1, T)) } : p, o)
  },
  /** A tree lets go of its blossom, all of it, when a dragon sneezes. */
  shower: (t, since, p, o, M) => {
    const s = hour(t, M) - WHEN.sneeze + 0.12
    MOVES.shower(t, s > 0 && s < 9 ? max(since, s) : since, p, o)
  },
  /** Lanterns mind being flown over. */
  sway: (t, since, p, o, M) => {
    const s = hour(t, M) - 34.9 - (p.f % 3) * 0.55
    MOVES.sway(t, s > 0 && s < 7 && (since < 0 || s < since) ? s : since, p, o)
  }
}
/** Which way the toad looks from the seal: down the road, at whoever comes in. */
const SIT = Math.atan2(-24, -60)

// ---- laying it out: called while the map is drawn, in the worker
/** Places of the noises, in metres along and to the left of the road. */
export function giant(w) {
  const F = way(w.road),
    by = (s, d, up = 0) => {
      const p = w.road.at(((s % w.road.length) + w.road.length) % w.road.length, d, {})
      return { x: p.x, y: (abs(d) < p.w / 2 ? p.y : max(w.ground(p.x, p.z), p.y - 1.5)) + up, z: p.z }
    },
    on = (x, z, up = 0) => ({ x, y: w.ground(x, z) + up, z }),
    cry = (word, size, color = 6) => ({ shout: { text: say(word), size, color } }),
    ALL = 2e6 // more than anything here is made to stand
  // [when, what]: each belongs to the last cue before it
  const happens = [
    [0.1, { x: -45, y: 43, z: 262, sound: 'creak', reach: 380 }],
    [1.3, { ...on(-38, 268), stomp: 0.35, sound: 'stone', reach: 300 }],
    [1.55, { x: -20, y: 41, z: 265, sound: 'roarbig', reach: 460 }],
    [1.62, { ...by(198, -18), ...cry('ゴゴゴゴ', 3.6) }],
    [3.1, { x: -4, y: 23, z: 213, sound: 'inkrush', reach: 200 }],
    [8.36, { ...by(338, 10.5), sound: 'wood', ...cry('パクッ', 2.2) }],
    [9.12, { ...by(349, 12), sound: 'roarbig', reach: 260, ...cry('ガオー', 3.2) }],
    [9.6, { ...by(366, 9.5), sound: 'croak', reach: 200, ...cry('ゲコ', 2.6, 1) }],
    [9.88, { ...by(376, 10.5), sound: 'flutter', ...cry('ヒィッ', 2.2, 2) }],
    [10, { x: -58, y: 47, z: 367, sound: 'inkrush', reach: 160 }],
    [13.3, { x: -85, y: 52, z: 254, sound: 'inkrush', reach: 160 }],
    [WHEN.pop - 1, { ...by(650, 10.5), sound: 'squeeze', reach: 260, ...cry('ギュー', 3.4) }],
    [WHEN.pop, { ...by(684, -10.5), sound: 'pow', reach: 220, punch: 0.3, ...cry('ポン', 3, 1) }],
    [
      WHEN.word,
      { x: -140, y: 60, z: 145, sound: 'paper', punch: 0.9, stomp: 0.2, reach: 200, blast: { x: -139.5, y: 62, z: 145, r: 15, power: ALL } }
    ],
    [WHEN.word + 0.06, { ...by(738, -10.5), ...cry('ビリビリ', 3.2) }],
    [WHEN.sneeze - 1.1, { ...by(874, 10.5), sound: 'gasp', reach: 260, ...cry('ハッ', 2.2) }],
    [WHEN.sneeze - 0.55, { ...by(884, 11), sound: 'gasp2', reach: 260, ...cry('ハッ', 3.4) }],
    [WHEN.sneeze, { ...by(896, 0, 1), stomp: 0.8, punch: 1, sound: 'sneeze', reach: 260, soak: 30, blast: { ...by(893, 0, 1.5), r: 14, power: 10 } }],
    [WHEN.sneeze + 0.02, { ...by(903, 11.5), ...cry('ハックション!', 3.6, 1) }],
    [WHEN.sneeze + 0.12, { ...by(892, 0), sound: 'splash' }],
    [31.3, { ...by(1000, -14), sound: 'foliage', reach: 90 }],
    [32.5, { ...by(1030, -14), sound: 'foliage', reach: 90 }],
    [35, { ...by(1096, 0), sound: 'inkrush', reach: 160, stomp: 0.1 }],
    [35.4, { ...by(1128, 0, 12), sound: 'roarbig', reach: 220 }],
    [35.7, { ...by(1120, 0), stomp: 0.1 }],
    [36.3, { ...by(1146, 0), stomp: 0.1 }],
    [WHEN.plunge, { x: 41, y: -14, z: -44, sound: 'splash', reach: 200 }],
    [WHEN.plunge + 0.1, { ...on(24, -66), ...cry('ザブン', 4.2, 2) }],
    [WHEN.lies - 0.05, { x: 0, y: 10, z: -36, sound: 'wood', reach: 160, blast: { x: 0, y: 10, z: -36, r: 31, power: 13 } }],
    [WHEN.lies, { ...by(1236, 0), stomp: 0.75, punch: 0.7, sound: 'stone', reach: 160 }],
    [WHEN.lies + 0.06, { ...by(1216, 10), ...cry('ガシャ', 3.2) }],
    [40.3, { ...by(24, -11), sound: 'purr', reach: 90 }],
    [41.7, { x: -4, y: 16, z: 18, sound: 'inkrush', reach: 160 }],
    // three charges, a little on this side of it: so the pieces fly on, the way the dragon goes, and not at whoever comes behind
    [WHEN.gate, { x: 0, y: 20, z: 80, sound: 'timber', punch: 1, stomp: 0.35, reach: 220, blast: { x: 0, y: 22, z: 71, r: 12, power: ALL } }],
    [WHEN.gate, { blast: { x: 13, y: 12, z: 76.5, r: 5, power: ALL } }],
    [WHEN.gate, { blast: { x: -13, y: 12, z: 76.5, r: 5, power: ALL } }],
    [WHEN.gate + 0.05, { ...on(-15, 92), ...cry('ドカーン!', 3.8, 1) }],
    [WHEN.stamp - 0.9, { ...on(SEAL.x, SEAL.z, 12), sound: 'inkup', reach: 260 }],
    [
      WHEN.stamp,
      {
        ...on(SEAL.x, SEAL.z),
        stomp: 1,
        punch: 1,
        sound: 'seal',
        reach: 400,
        blast: { x: SEAL.x, y: SEAL.y + 2, z: SEAL.z, r: 13, power: 40 }
      }
    ],
    [WHEN.stamp + 0.03, { ...on(-15, 124), ...cry('ドン!', 5, 1) }]
  ]
  CUES.forEach(([name, s, T], k) => {
    const { x, z } = w.road.at(s % w.road.length, 0, {}),
      next = CUES[k + 1]?.[2] ?? 1e3
    w.cue(name, {
      x,
      z,
      r: 14,
      lap: 'last',
      keep: true,
      again: 20,
      then: happens.filter(([at]) => at > T && at <= next + 1e-6).map(([at, what]) => ({ ...what, after: at - T }))
    })
  })
  {
    const { x, z } = w.road.at(CUES[0][1], 0, {})
    w.cue('breath', {
      x,
      z,
      r: 14,
      lap: 'bell',
      keep: true,
      again: 1e6,
      then: [{ after: 0.9, x: -24, y: 42, z: 276, sound: 'snore', reach: 340 }]
    })
  }
  // its back, for whoever drives over it: planks end to end, knee-high over the road and level with it at both ends
  const planks = []
  for (let s = 1219; s < 1279; s += 6) {
    const a = by(s, 0),
      b = by(s + 6, 0),
      up = (q) => 0.62 * smooth(1217, 1226, q) * (1 - smooth(1270, 1281, q)),
      yaw = Math.atan2(b.x - a.x, b.z - a.z)
    let m = Math.floor(F.at.plank) - 14 // metres of way above its near end
    for (let i = m; i < F.at.plankend + 8; i++) if (F.P[i * 4 + 2] < a.z) m = i
    planks.push({ i: w.decks.length, y0: a.y + up(s), y1: b.y + up(s + 6), s: m })
    w.deck({ x: a.x, z: a.z, yaw, len: Math.hypot(b.x - a.x, b.z - a.z) + 0.05, w: 15, y0: AWAY, y1: AWAY })
  }
  w.mover([], 'dragon', { pivot: [0, 0, 0], always: true, p: { way: F, planks, blots: blots(w.road), mesh: mesh() } })
  // where the hat is when the word knocks it off
  const G = frame(F, reach(timetable(F.at), WHEN.word)),
    v = turn(G.q, BROW)
  w.movers.find((m) => m.key === 'hat').p.knocked = [G.o[0] + v[0], G.o[1] + v[1], G.o[2] + v[2]]
}
/** What lies on the road after the sneeze: blots, [x, z, radius, how much later it gets there]. The wave runs towards whoever comes. */
export const blots = (road) =>
  [
    [916, 0, 7.5, 0.02],
    [908, -4, 9, 0.06],
    [906, 6, 8, 0.08],
    [898, 1, 10.5, 0.13],
    [890, -5, 9, 0.2],
    [888, 6, 8.5, 0.22],
    [880, 0, 9.5, 0.3],
    [872, -4, 6.5, 0.4],
    [871, 5, 6, 0.42]
  ].map(([s, d, r, late]) => {
    const p = road.at(s, d, {})
    return [p.x, p.z, r, late]
  })
