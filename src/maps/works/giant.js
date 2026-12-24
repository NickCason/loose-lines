// The last lap of The Works: what sets the compasses off, the noises they make, and what they do to whoever is in reach. How they walk is in walk.js, how they are drawn in compasses.js.
import { alarm, ALARM } from './alarm.js'
import { bones, compasses, put, SPINDLE, stance } from './compasses.js'
import { gauge, GAUGE } from './gauge.js'
import { ax, clamp, ease, framed, GONE, mix, mul, spun, turned } from '../porto/turn.js'
import { note, ORANGE, RED } from './marks.js'
import { MOVES, step2 } from './moves.js'
import { F, hoop, MID, OUT, THIN, txt } from './parts.js'
import { FALL, LANDED } from './tower.js'
import { inked, since, trail, TRAIL } from './trail.js'
import { ASTRIDE, bored, BOW, CLOSED, CUES, HOLES, LINE, ORDER, PICK, PUT, REST, SCENES, THIGH, TOWER, whereabouts } from './walk.js'

/** The top of the handle: where lightning goes in (moods.storm.rod in works.js). It walks with them. */
export const ROD = [27, 74, 80]

// ---- picking things up
/** A crate that is there for them to look at when no pencil is in reach. */
const CRATE = [104, 0, 110],
  /** Half the length of a car: that far from its middle is the end they take it by. */
  TAIL = 2.1
/** Seconds of braking so far, for a car that has to stand still at PICK. */
const braked = (s) => {
  const u = clamp(s / PICK)
  return PICK * (u - (u * u) / 2)
}
/** Where the needle has to go to pick it up. */
function thing(M) {
  const toy = M.cues.rival?.toy
  if (!toy) return { x: CRATE[0], z: CRATE[2], y: 3.3 }
  const [, x, y, z, yaw] = toy.from,
    d = braked(PICK)
  return { x: x + toy.vx * d - Math.sin(yaw) * TAIL, z: z + toy.vz * d - Math.cos(yaw) * TAIL, y: y + 0.9 }
}
/** And where it puts it back: a pencil on the road, the wrong way round; the crate where it came from. */
const back = (M) => (M.cues.rival?.toy ? { x: PUT.x - TAIL, z: PUT.z, y: 0.9 } : { x: CRATE[0], z: CRATE[2], y: 3.3 })

// ---- letting go
/** Seconds after they wake: when the spindle comes off, and how long it flies; and how fast, in metres a second. */
const LOOSE = 0.3,
  SPLASH = 2.55,
  OFF = [-25, 14, 5]

// ---- everything about them at this moment, worked out once however many pieces ask
function now(t, M) {
  const S = (M.compasses ||= {
    t: NaN,
    key: NaN,
    cues: ORDER.map((k) => M.cues[k] || { at: -1 }),
    from: ORDER.map(() => ({ at: -2, P: null })),
    gone: () => M.cues.fall?.at ?? -1,
    world: { land: (x, z) => Math.max(-0.1, M.ramps?.ground.land(x, z) ?? 0), thing: () => thing(M), back: () => back(M) },
    P: null,
    B: null
  })
  let key = 0
  for (const c of S.cues) key = key * 1.37 + c.at
  if (S.t !== t || S.key !== key) {
    S.t = t
    S.key = key
    const P = (S.P = whereabouts(t, S))
    if (P.gaze > 0.01 && M.me) follow(P, M.me)
    if (M.me) wonder(P, since(t, M, 'flood', 0.1), M.me)
    const s = since(t, M, 'struck', 0)
    if (s >= 0 && s < 1.8) {
      P.eye += 26 * s * (1 - s / 1.8)
      P.tilt += 0.09 * Math.sin(t * 61) * (1 - s / 1.8)
      P.lid = 0
    }
    S.B = bones(P)
    shade(S.B, M)
    const top = spun(S.B.head[1], [0, 18, 0])
    for (let i = 0; i < 3; i++) ROD[i] = S.B.head[0][i] + top[i]
  }
  return S
}
/** They keep an eye on you, with whichever side of the head is nearer. k: how much of an eye. */
function follow(P, me, k = P.gaze) {
  const { h, x, y, z } = stance(P),
    d = [me.x - h[0], me.y + 1 - h[1], me.z - h[2]],
    on = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2],
    side = on(z) < 0 ? -1 : 1,
    ahead = on(z) * side,
    across = on(x) * side
  P.turn = mix(P.turn, clamp(Math.atan2(across, ahead), -0.75, 0.75), k)
  P.nod = mix(P.nod, side * clamp(Math.atan2(-on(y), Math.hypot(ahead, across)), -0.2, 0.6), k)
}
/** Somebody has cashed in a chain, s seconds ago, and colour runs down the street, on a blueprint: wide awake at once, their eye goes after it, comes back to whoever did that, and they put their head on one side. */
function wonder(P, s, me) {
  const k = s < 0 ? 0 : ease(0, 0.15, s) * (1 - ease(2.2, 2.8, s))
  if (!k) return
  const far = (100 * ease(0.1, 0.7, s) * (1 - ease(1.1, 1.6, s))) / Math.max(1, Math.hypot(me.vx, me.vz))
  follow(P, { x: me.x + me.vx * far, y: me.y, z: me.z + me.vz * far }, 0.9 * k)
  P.eye = mix(P.eye, Math.PI / 2, k)
  P.tilt += 0.26 * ease(1.4, 1.7, s) * k
  if (k > 0.3) P.lid = 0
}
/** Their shadow on the ground: a circle for every joint and the middle of every bone, pushed away from the sun by how high it is. */
const DARK = [
  ['head', 0, 4.6],
  ['head', 11, 2.2],
  ['shinN', 0, 2.3],
  ['shinL', 0, 2.3],
  ['thighN', -THIGH / 2, 1.8],
  ['thighL', -THIGH / 2, 1.8],
  ['shinN', -15, 1.3],
  ['shinL', -15, 1.3]
]
function shade(B, M) {
  const G = M.page?.u?.uGiant?.value,
    sun = M.page?.u?.uSun?.value,
    ground = M.ramps?.ground
  if (!G || !ground) return
  if (M.cues.wake.at < 0) {
    G[0].z = -1 // as long as they stay where they are the ground has nothing to look out for (shadeAt() in src/ink/glsl2.js)
    return
  }
  DARK.forEach(([n, along, r], i) => {
    const [p, q] = B[n],
      v = spun(q, [0, along, 0]),
      x = p[0] + v[0],
      z = p[2] + v[2],
      high = Math.max(0, p[1] + v[1] - Math.max(-0.1, ground.land(x, z))) / sun.y
    G[i].set(x - sun.x * high, z - sun.z * high, r)
  })
}

/** What they say at the finish: seconds after the cue `line`, and for how long. */
const LAST_WORD = { after: LINE.take + 0.15, hold: 2.9 }

export const LAST = {
  ...FALL,
  ...TRAIL,
  ...GAUGE,
  ...ALARM,
  /** ink: a piece that is there only when they draw in colour. */
  compasses: (t, _, p, o, M) => put(o, p.ink && !inked(M) ? null : now(t, M).B[p.n], p.at, p.turn),
  /** The spindle with its thumb wheel is all that has held them together. When they pull it unscrews itself, and off it goes into the harbour. */
  spindle: (t, _, p, o, M) => {
    const s = since(t, M, 'wake', LOOSE),
      f = Math.max(0, s)
    if (s > SPLASH + 0.4) {
      o.y = GONE
      return
    }
    const { h, x, y, z } = stance(s < 0 ? now(t, M).P : bored(M.cues.wake.at)),
      at = [h[0] - y[0] * SPINDLE + OFF[0] * f, h[1] - y[1] * SPINDLE + OFF[1] * f - 10.5 * f * f, h[2] - y[2] * SPINDLE + OFF[2] * f],
      spin = p.n === 'wheel' ? 40 * Math.max(0, since(t, M, 'wake', 0.05)) ** 2 : 0
    put(o, [at, mul(mul(turned(1.9 * f, 0, 2.6 * f), framed(x, y, z)), ax(1, 0, 0, spin))], p.at, p.turn)
  },
  /** The pencil that gets picked up (toy.as in src/race/movers.js): it stops with a start, hangs from the needle by its rubber end, and is put back facing the wrong way. */
  held: (s, toy, M) => {
    const [, x, y, z, yaw] = toy.from
    if (s < PICK) return [x + toy.vx * braked(s), y, z + toy.vz * braked(s), yaw]
    if (s > PUT.at) return null
    const P = now(M.cues.rival.at + s, M).P,
      hang = ease(PICK, PICK + 0.35, s) * (1 - ease(PUT.at - 0.3, PUT.at, s)),
      swinging = 0.35 * Math.sin((s - PICK) * 7) * Math.exp(-(s - PICK) * 1.4) * hang,
      a = hang * (Math.PI / 2) + swinging,
      to = yaw + Math.atan2(Math.sin(PUT.yaw - yaw), Math.cos(PUT.yaw - yaw)) * ease(PICK + 0.3, PUT.at - 0.2, s),
      out = TAIL * Math.cos(a)
    return [P.nx + Math.sin(to) * out, P.ny - 0.9 - TAIL * Math.sin(a) + 0.9 * hang, P.nz + Math.cos(to) * out, to, a]
  },
  /** Nobody in reach: then it is the crate they look at. It comes back upside down. */
  crate: (t, _, p, o, M) => {
    const c = M.cues.rival,
      s = c?.at >= 0 && !c.toy ? t - c.at : -1
    if (s < PICK) return
    if (s < PUT.at) {
      const P = now(t, M).P
      o.x = P.nx - CRATE[0]
      o.y = P.ny - 3.3
      o.z = P.nz - CRATE[2]
      o.roll = 0.2 * Math.sin((s - PICK) * 6) * Math.exp(-(s - PICK))
    }
    o.roll += Math.PI * ease(PICK + 1.2, PUT.at - 0.05, s)
  },
  /** What they think of it: one word for the hard ones, one for the soft ones, one for the one in the middle. */
  verdict: (t, _, p, o, M) => {
    const s = since(t, M, 'rival', 1.35),
      toy = M.cues.rival?.toy,
      k = toy ? toy.k - (M.people - 1) : 0 // the pencils come after the players in the list of cars, however many of those there are
    if (s < 0 || s > 2.4 || !p.for.includes(k)) o.y = GONE
    else o.y = 0.5 * Math.sin(s * 5) * Math.exp(-s * 2)
  },
  // ---- what the rest of the plant notices. (own: seconds since the thing's own trigger)
  /** The lamps of the turbine hall go out when the needle comes in through the roof. */
  bay: (t, own, p, o, M) => MOVES.bay(t, own < 0 ? since(t, M, 'hall', 0.6) : own, p, o),
  /** Lightning in the handle: every dial goes past its stop and stays there for a while. */
  needle: (t, own, p, o, M) => {
    MOVES.needle(t, own, p, o)
    const s = since(t, M, 'struck', 0)
    if (s >= 0 && s < 4)
      o[p.axis] = mix(o[p.axis], p.s * 4.6 * (1.1 + 0.02 * Math.sin(t * 67) - p.v), ease(0, 0.07, s) * (1 - ease(2.6, 4, s)))
  },
  /** The recorder writes that down, somewhere above the paper. */
  pen: (t, own, p, o, M) => {
    MOVES.pen(t, own, p, o)
    const s = since(t, M, 'struck', 0)
    if (s >= 0) o.y += 5 * step2(s, 9, 0.35) * (1 - ease(5, 6.5, s))
  },
  /** Signs that say so for a few seconds after cue p.cue. riding: beside the head of the compasses, where there is room for one at a time, and the last word is the one at the finish. turn: one of so many that take turns, [which, of how many]. */
  shocked: (t, own, p, o, M) => {
    const s = since(t, M, p.cue || 'struck', p.after),
      last = p.riding && p.cue !== 'line' ? since(t, M, 'line', LAST_WORD.after) : -1
    if (
      s < 0 ||
      s > p.hold ||
      (last >= 0 && last < LAST_WORD.hold) ||
      (p.turn && Math.floor(M.cues[p.cue].at * 7) % p.turn[1] !== p.turn[0])
    ) {
      o.y = GONE
      return
    }
    if (!p.riding) return
    const [x, y, z] = now(t, M).B.head[0]
    o.x = x - p.at[0]
    o.y = y - p.at[1] + 0.4 * Math.sin(s * 40) * Math.exp(-s * 3)
    o.z = z - p.at[2]
    if (M.me) o.yaw = Math.atan2(M.me.x - x, M.me.z - z)
  }
}

// ---- what happens on time
/** Every point that comes down makes a noise, and whoever stands near it leaves. */
const feet = (k, how = 0.7) =>
  SCENES[k]
    .filter((m) => m.foot && !m.soft)
    .flatMap((m) => [
      { after: m.at + m.take, x: m.x, z: m.z, stomp: how, reach: 190 },
      { after: m.at + m.take + 0.02, x: m.x, z: m.z, sound: 'clank', reach: 160 }
    ])
/** So many pieces of the noise of graphite on paper, one after the other without a gap. */
const drawing = (from, n, x, z) => [...Array(n).keys()].map((i) => ({ after: from + 0.7 * i, x, z, sound: 'lead', reach: 240 }))
const THEN = {
  wake: [
    { after: 0.01, sound: 'relay' },
    { after: 0.3, x: 27, y: 1, z: 80, sound: 'cork', reach: 260, shout: { text: 'PLOP', size: 7, color: 2, x: 13, y: 1, z: 72 } },
    ...[0.1, 1.6, 3.1].map((after) => ({ after, sound: 'siren', reach: 400 })),
    { after: LOOSE, x: 5, z: 80, sound: 'metal', reach: 260 },
    {
      after: LOOSE + SPLASH,
      x: 5 + OFF[0] * SPLASH,
      y: -2,
      z: 80 + OFF[2] * SPLASH,
      sound: 'splash',
      reach: 260,
      shout: { text: 'SPLOSH', size: 5, color: 4 }
    }
  ],
  jab: [
    { after: 0.62, x: HOLES[0][0], y: 0, z: HOLES[0][1], stomp: 1, punch: 0.9 },
    { after: 0.63, x: -10, y: 0, z: 47, sound: 'pierce', shout: { text: 'KLONK (TYP.)', size: 1.9, color: 3 } },
    { after: 2.17, x: 37.5, z: 65.5, stomp: 0.6 }
  ],
  round: [
    ...feet('round', 0.9),
    ...drawing(0, 3, 38, 108),
    {
      after: 0.95,
      x: 40,
      z: 110,
      ramp: { x: 34, z: 110.4, yaw: Math.PI / 2, len: 11, w: 7.4, rise: 1.6, life: 60, firm: 60, look: 'pencil' }
    }
  ],
  rival: [
    { after: PICK, x: 92, z: 84, sound: 'relay', reach: 160 },
    { after: 1.3, x: 100, z: 92, sound: 'creak', reach: 160 },
    { after: 1.75, x: 100, z: 92, sound: 'creak', reach: 160 },
    { after: PUT.at, x: PUT.x, z: PUT.z, sound: 'thud', stomp: 0.3 }
  ],
  stride: feet('stride'),
  onward: feet('onward'),
  circle: [{ after: 0.86, x: TOWER.x, z: TOWER.z, sound: 'bell', reach: 260 }, ...drawing(1.05, 4, TOWER.x, TOWER.z)],
  measure: [
    ...feet('measure', 0.55),
    { after: 6.65, x: 214, z: -110, sound: 'creak', reach: 150 },
    { after: 7.3, x: 214, z: -110, sound: 'creak', reach: 150 },
    { after: 7.95, x: 196, y: 0.2, z: -138, sound: 'sproing', reach: 150, shout: { text: 'SPROING', size: 2.4, color: 2 } }
  ],
  hall: [
    { after: 0.56, x: HOLES[1][0], z: HOLES[1][1], sound: 'pierce' },
    {
      after: 0.55,
      x: HOLES[1][0],
      y: 0,
      z: HOLES[1][1],
      stomp: 1,
      punch: 1,
      shout: { text: 'KLONK, DITTO', size: 2, color: 3, x: 76, z: -132.5 }
    }
  ],
  last: feet('last'),
  line: [
    ...drawing(0, 1, 0, LINE.z),
    { after: LINE.take + 0.05, x: 0, z: LINE.z, sound: 'stamp' },
    { after: BOW, x: ASTRIDE[1][0], z: ASTRIDE[1][1], stomp: 0.6 },
    { after: BOW + 0.02, x: ASTRIDE[1][0], z: ASTRIDE[1][1], sound: 'clank', reach: 160 },
    { after: BOW + 0.1, x: 0, z: -25, sound: 'creak', reach: 160 }
  ]
}
/** Whoever drives over the road at s, on the last lap, on whichever side of it; but not whoever crosses above it on the ruler. */
const gate = (w, s) => {
  const { x, y, z } = w.road.at((s + 12) % w.road.length, 0, {})
  return { x, y, z, r: 14, h: 5, lap: 'last' }
}
/** A crate that knows which way up it is, with a ring to pick it up by. */
function sample(g) {
  g.box(0, 0, 0, 2.4, 2.4, 2.4, 'wood', { shard: 1.2, pen: OUT, base: true })
  for (const a of [0, 1, 2, 3])
    g.at(0, 0, 0, (a * Math.PI) / 2, () => {
      for (const y of [0.3, 2.1]) g.line([-1.1, y, 1.22], [1.1, y, 1.22], MID)
      g.line([-1.05, 0.35, 1.22], [1.05, 2.05, 1.22], THIN)
      txt(g, 'THIS SIDE UP', 0, 1.1, 1.26, 0.29, { ...RED, rank: 0, w: 1.9 })
    })
  g.box(0, 2.4, 0, 0.5, 0.3, 0.5, 'steel', { ...F, pen: MID })
  hoop(g, [0, 3, 0], [0, 0, 1], 0.36, { ...OUT, over: 0 }, 10)
}
export function giant(w) {
  const g = w.s,
    foot = (n, x, r) => ({ at: [x, 1, 80], to: [x + (x > 0 ? -1.4 : 1.4), 5, 80], r, h: 2.4, kind: 'metal', lap: 'last' })
  compasses(w, REST, 'compasses', { shinN: foot('n', 27, 0.5), shinL: foot('l', -17, 0.7) })
  trail(w)
  gauge(w)
  alarm(w)
  // the night shift stands where a night shift stands: exactly in the way. When a point comes down they jump aside and run
  for (const [x, z, r, n] of [
    [15.8, 43, 4, 9],
    [14.6, -92, 3.4, 7]
  ])
    w.crowd({ x, z, r, n, kinds: ['fitter', 'clerk', 'engineer', 'boss', 'surveyor', 'welder'], look: [0, z - 20] })
  for (const k of ORDER) {
    const toy = k === 'rival' ? { toy: { after: 0.01, near: 46, x: 88, z: 84, as: 'held' } } : null
    // in a race the first one goes off on the line; whoever just drives about, or drifts, hears of it wherever they are
    w.cue(k, {
      ...gate(w, CUES[k]),
      ...(k === 'wake' ? { r: 1e4, h: 1e4, speed: 5 } : { keep: true, again: 20 }),
      ...toy,
      then: THEN[k]
    })
  }
  w.cue('fall', {
    ...gate(w, CUES.circle),
    then: [
      { after: CLOSED, x: TOWER.x, z: TOWER.z, sound: 'relay', reach: 300 },
      { after: CLOSED + LANDED - 1, x: TOWER.x, z: TOWER.z, sound: 'cutout', reach: 300 }, // it claps one second later
      { after: CLOSED + 0.4, x: TOWER.x, z: TOWER.z, sound: 'creak', reach: 300 },
      {
        after: CLOSED + LANDED,
        x: TOWER.x - 24,
        y: 0.3,
        z: TOWER.z + 24,
        stomp: 0.9,
        punch: 0.7,
        shout: { text: 'FIG. 7: CRASH', size: 3, color: 1 }
      }
    ]
  })
  // lightning sets off the first of these (src/weather/storm.js), a chain that is cashed in the second (_flood in src/race/session.js), nobody else
  for (const k of ['struck', 'flood']) w.cue(k, { x: 1e6, z: 1e6, r: 0 })
  g.at(...CRATE, 0.3, () => {
    const id = g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'sample' }, () => sample(g))
    w.mover(id, 'crate', { pivot: [CRATE[0], 1.2, CRATE[2]], range: 300, wait: ['rival', PICK, PUT.at + 0.1] })
  })
  // and what is to be read when it does: at the recorder outside the turbine hall, and beside the handle that was hit
  g.at(31, 7.4, -107, Math.PI / 2 + 0.42, () => {
    const id = g.object({ kind: 'paper', hp: Infinity, solid: false, shade: false, name: 'note' }, () =>
      note(g, -4, 0, -3, 1.6, ['LAP RECORD'], { size: 1.7, o: RED })
    )
    w.mover(id, 'shocked', { pivot: g.xf([0, 0, 0]), range: 200, wait: ['struck', 0.25, 6.3], p: { after: 0.25, hold: 6 } })
  })
  for (const [cue, after, hold, words, [tx, ty], size, turn] of [
    ['struck', 0.1, 2.6, ['EARTHED'], [8, -9], 3],
    ['flood', 0.45, 2.3, ['COLOUR:', 'NOT SPECIFIED'], [8, -9], 2.4, [0, 2]],
    ['flood', 0.45, 2.3, ['WHO ORDERED', 'COLOUR?'], [8, -9], 2.4, [1, 2]],
    ['line', LAST_WORD.after, LAST_WORD.hold, ['AFTER', 'YOU'], [5.2, -7.1], 2.1]
  ]) {
    const at = [40, -20, -60]
    g.at(...at, 0, () => {
      const id = g.object({ kind: 'paper', hp: Infinity, solid: false, moving: true, name: 'note', detail: 0 }, () =>
        note(g, 4.4, -2, tx, ty, words, { size, o: ORANGE })
      )
      w.mover(id, 'shocked', {
        pivot: at,
        always: true,
        wait: [cue, after, after + hold + 0.1],
        p: { cue, after, hold, riding: true, at, turn }
      })
    })
  }
  // what they say to it stands beside their face, for whoever comes along the apron
  for (const [words, whom, o] of [
    [['TOO HARD'], [1, 2], ORANGE],
    [['BLUNT'], [3], ORANGE],
    [['TOO SOFT'], [4, 5], ORANGE],
    [['NOT A PENCIL'], [0], RED]
  ])
    g.at(96, 18, 108, Math.PI * 1.5 + 0.1, () => {
      const id = g.object({ kind: 'paper', hp: Infinity, solid: false, shade: false, name: 'note', detail: 0 }, () =>
        note(g, 1.2, 0.6, 3.4, 3.2, words, { size: 1.7, o })
      )
      w.mover(id, 'verdict', { pivot: [96, 18, 108], range: 300, wait: ['rival', 1.35, 3.9], p: { for: whom } })
    })
}
