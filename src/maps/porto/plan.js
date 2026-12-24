// The plan of the last lap: where the cat goes, when, and what comes down. It is worked out once, while the town is drawn, because it needs to know how high the roofs are. How the cat moves from one line to the next is in hunt.js.
import { CRASH, FLIGHT, PUSH_AT, SNAP, SWIPE } from './hunt.js'
import { tunnel } from './marks.js'
import { plume, print } from './cat.js'

/** Height of whatever house stands at x z, or of the land. */
const top = (w, x, z) => {
  let y = w.ground(x, z)
  for (const o of w.objs) {
    if (!o || o.name !== 'CASA') continue
    const dx = x - o.x,
      dz = z - o.z,
      u = dx * o.cos - dz * o.sin,
      v = dx * o.sin + dz * o.cos
    if (u > o.u0 - 1 && u < o.u1 + 1 && v > o.v0 - 1 && v < o.v1 + 1) y = Math.max(y, o.y1)
  }
  return y
}

/**
 * Ten scenes, each set off by the player passing a place on the road (s metres along). Every scene is a list of moves (see play() in hunt.js); a move may also have a hit: what happens where it lands.
 * home: the roof it sleeps on. faro: what lighthouse() says about itself. joint: where the bell tower comes apart. arch: height of the top of the finishing arch.
 */
export function plan(w, r, { home, faro, joint, arch }) {
  const R = w.road,
    /** A place beside the road: [x, height, z, which way it looks], turned by `turn` from the way the road goes. */
    by = (s, d, turn = 0, lift = 0) => {
      const p = R.at(((s % R.length) + R.length) % R.length, d, {})
      return [p.x, (Math.abs(d) < p.w / 2 ? p.y : w.ground(p.x, p.z)) + lift, p.z, p.yaw + turn]
    },
    roof = (s, d, turn = 0) => {
      const p = by(s, d, turn)
      return [p[0], top(w, p[0], p[2]), p[2], p[3]]
    },
    HALF = Math.PI / 2,
    go = (at, take, to, high, hit, more) => ({ at, take, go: to, high, hit, ...more }),
    on = (at, take, to, more) => ({ at, take, to, ...more }),
    // where it holds on to the pencil: on the side of the town, belly to it
    grip = faro.middle(34),
    away = Math.atan2(home.x - grip[0], home.z - grip[2]),
    hold = [grip[0] + Math.sin(away) * 8.6, grip[1] - 8, grip[2] + Math.cos(away) * 8.6, away + Math.PI],
    // the point of the pencil comes down at the way out of the harbour bend, lead first, half buried: a ramp up to the roofs
    lead = by(298, 13.2, 0, 0.1),
    end = by(317, 12.4, 0, 0.85),
    run = Math.atan2(end[0] - lead[0], end[2] - lead[2]),
    // a landing on somebody's roof
    tiles = (() => {
      const [x, y, z] = roof(406, -13)
      return { stomp: 0.7, blast: { x, y, z, r: 5, power: 14 } }
    })(),
    beach = [-238, -1.7, 14, 2.6],
    // the top of the bell tower comes down where the road leaves the square, along the line of somebody who forgets to turn: straight through it, the gardens and a wall, to the second climb
    way = { x: 60.5, z: 199.5, yaw: Math.atan2(-52.5, -42.5), len: 14.6 },
    middle = [way.x + (Math.sin(way.yaw) * way.len) / 2, w.ground(55, 195), way.z + (Math.cos(way.yaw) * way.len) / 2]
  tunnel(w, r, way)
  for (const m of w.movers) if (m.key === 'top') m.p = { joint, end: [way.x, w.ground(way.x, way.z) + 3.3, way.z] }
  faro.sway.n = [-Math.cos(away), 0, Math.sin(away)]
  Object.assign(faro.lands, { end: end.slice(0, 3), lead: lead.slice(0, 3), high: 26 })
  const S = {
    // the bell rings for the last lap, and that is that
    sveglia: [
      on(0.3, 0.25, 'ALERT', { snap: true }),
      go(
        0.95,
        0.8,
        [home.x, home.y, home.z, 0.1],
        9,
        { stomp: 0.6, shout: { text: 'BASTA', size: 4, color: 1 }, reach: 420 },
        { as: 'FRIGHT' }
      ),
      on(1.75, 0.15, 'HISS'),
      on(2.3, 0.3, ['CROUCH', { gaze: 0.6 }]),
      go(2.75, 1.2, hold, 9, { sound: 'wood', punch: 0.5, y: grip[1] }),
      on(3.9, 0.15, 'CLING', { snap: true })
    ],
    // over the bend, over you, and down in the middle of the street; then into a gap between two houses, and a paw comes out of it
    tetti: [
      go(0.05, 1.3, by(341, 0.5, Math.PI + 0.15), 17, {
        stomp: 1,
        punch: 0.8,
        shout: { text: 'SBAM', size: 2.4, x: by(341, 8)[0], z: by(341, 8)[2] },
        blast: { x: roof(341, -13)[0], y: roof(341, -13)[1], z: roof(341, -13)[2], r: 5, power: 14 }
      }),
      on(1.35, 0.12, ['CROUCH', { gaze: 0.6, ear: 0.1 }]),
      go(1.85, 0.75, by(373.6, -14.5, HALF, -0.6), 9, { stomp: 0.7 }),
      on(2.6, 0.2, 'PEEK'),
      on(3.1, 0.25, 'RAISE', { snap: true }),
      on(3.5, 0.12, 'SLAP', { snap: true, hit: { stomp: 0.6, sound: 'slap', at: by(373.6, -4) } }),
      on(4, 0.3, 'PEEK')
    ],
    // over the roofs beside you while the tiles rain down, to the far side of the bell tower; and then the thing cats do with whatever stands near an edge, looking you in the eye
    piazza: [
      go(0.05, 0.6, roof(406, -13), 6, { ...tiles, sound: 'tiles' }),
      go(0.67, 0.75, [122.5, w.ground(122.5, 246.5), 246.5, -2.4], 14, { stomp: 1, punch: 0.9, shout: { text: 'PATAPUM', size: 3.4 } }),
      on(1.42, 0.18, 'PUSH', { snap: true }),
      on(PUSH_AT + 0.02, SWIPE - PUSH_AT - 0.1, ['PUSH', { bz: 9.4 }]),
      on(SWIPE - 0.06, 0.12, 'SWAT', { snap: true }),
      on(SWIPE + 0.3, 0.5, ['SIT', { gaze: 0.9, eyeL: 0.5, eyeR: 0.5 }])
    ],
    // at the end of the street, behind first
    agguato: [
      on(0, 0.15, 'CROUCH'),
      go(0.15, 1.2, [48, w.ground(48, 95), 95, 0.2], 30, { stomp: 0.9 }),
      on(1.4, 0.25, ['AIM', { wiggle: 1, gaze: 0.7 }]),
      go(2.55, 1, [39, w.ground(39, 159), 159, 0.6], 12, { stomp: 0.7 }), // beside the road, or somebody slow would find it sitting in the way
      on(3.55, 0.2, 'CROUCH'),
      on(3.8, 0.4, ['SIT', { gaze: 0.9 }])
    ],
    // on its side among the lemon trees, all paws out
    zampa: [
      on(0, 0.15, 'CROUCH'),
      go(0.15, 1, by(703, 13.5, Math.PI), 15, { stomp: 0.6, blast: { x: by(701, 13.5)[0], z: by(701, 13.5)[2], r: 9, power: 9 } }),
      on(1.15, 0.3, 'FLOP', { hit: { sound: 'purr', at: by(700, 8), reach: 90 } }),
      on(1.5, 0.3, 'WIND', { snap: true }),
      on(1.95, 0.14, 'CLAP', { snap: true, hit: { stomp: 0.6, sound: 'slap', at: by(698, 4) } }),
      on(2.4, 0.25, 'WIND', { snap: true }),
      on(2.75, 0.14, 'CLAP2', { snap: true, hit: { stomp: 0.6, sound: 'slap', at: by(700, 4) } }),
      on(3.2, 0.5, 'FLOP')
    ],
    // a town gate is a mouse hole, and you are the mouse
    porta: [
      on(0, 0.12, 'CROUCH'),
      go(0.12, 0.95, by(806, 7.5, Math.PI), 22, { stomp: 0.9 }),
      on(1.07, 0.2, 'HOLE', { snap: true, hit: { sound: 'meow', at: by(796, 6), reach: 120 } }),
      on(1.4, 0.22, 'FEEL', { snap: true, hit: { stomp: 0.4, sound: 'slap', at: by(794, 3) } }),
      on(1.8, 0.25, 'HOLE'),
      on(2.15, 0.22, 'FEEL', { snap: true, hit: { stomp: 0.4, sound: 'slap', at: by(794, 3) } }),
      on(2.6, 0.3, 'HOLE')
    ],
    // over you, over the aqueduct, and down the hill ahead of you, behind the cypresses: on the outside of the bend, because that is where one looks
    corsa: [
      on(0, 0.12, 'CROUCH'),
      go(0.12, 1.4, by(932, 18, 0), 33, { stomp: 0.8 }),
      { at: 1.52, take: 2.2, run: [932, 943, 954, 965, 976, 987, 998].map((s) => by(s, 18).slice(0, 3)), far: 78 },
      on(4, 0.4, ['SIT', { gaze: 0.9 }]) // whoever is slower finds it waiting
    ],
    // you jump, it jumps: across the road, between the pines
    salto: [go(0, 1.6, by(1064, -15, 0), 8, { stomp: 0.8 }), on(1.6, 0.2, ['CROUCH', { gaze: 0.8 }])],
    // into the sea, which was a mistake
    mare: [
      on(0, 0.1, 'CROUCH'),
      go(0.1, 0.9, beach, 13, { sound: 'splash', stomp: 0.5, shout: { text: 'CIAFF', size: 3, color: 2 } }),
      go(1.05, 0.75, [beach[0] + 6, beach[1] + 1, beach[2] + 4, 1.2], 12, { sound: 'meow' }, { as: 'FRIGHT' }),
      on(1.8, 0.2, ['HISS', { gaze: 0.6 }])
    ],
    // ahead of you once more, behind first, over you, over you again; and then it lies down on the one thing nobody can do without
    arrivo: [
      go(0.05, 1, by(44, 0, Math.PI), 20, { stomp: 1 }),
      on(1.05, 0.2, ['AIM', { wiggle: 1, gaze: 0.8 }]),
      go(1.85, 0.75, by(6, 1, 0), 10, { stomp: 1, punch: 0.6 }),
      go(2.65, 1, by(96, -1.5, HALF, arch), 16, { stomp: 0.7, sound: 'creak' }),
      on(3.65, 0.25, ['DRAPE', { gaze: 0.6 }], { snap: true }),
      on(5, 0.9, 'DOZE', { hit: { sound: 'purr', at: by(96, 0), reach: 200 } })
    ]
  }
  const NOISES = {
    // it wakes and it is cross; and then it hisses, because that was not cross enough
    sveglia: [
      [0.95, 'miao', [home.x, home.y, home.z], 420],
      [1.02, 'tiles', [home.x, home.y, home.z], 200],
      [2, 'spit', [home.x, home.y, home.z], 300]
    ],
    // what cats say to birds
    agguato: [[1.4, 'chatter', [48, w.ground(48, 95), 95], 120]],
    mare: [[1.95, 'spit', [beach[0] + 6, beach[1], beach[2] + 4], 140]],
    arrivo: [[1.05, 'chatter', by(44, 0), 120]]
  }
  // what the player passes to set each of them off
  const cues = {
    sveglia: 10,
    tetti: 258,
    piazza: 376,
    agguato: 508,
    zampa: 628,
    porta: 728,
    corsa: 838,
    salto: 968,
    mare: 1040,
    arrivo: 1106
  }
  // whichever pencil comes by while it lies among the lemon trees is the toy
  const bat = (t, s, d, turn, high) => {
    const [x, y, z, yaw] = by(s, d, turn, 0.05)
    return [t, x, y, z, yaw, high]
  }
  const toy = {
    after: 1.45,
    near: 24,
    path: [
      bat(1.75, 694, 5, 0.4, 1),
      bat(2.05, 694, 5, 0.4, 0),
      bat(2.5, 687, 3.4, -0.9, 2.6),
      bat(2.86, 691, 4.4, 0.5, 1.6),
      bat(3.4, 703, 1.5, 0, 3),
      bat(3.7, 713, 1, 0, 0)
    ]
  }
  for (const k in cues) {
    const p = R.at(cues[k], 0, {}),
      then = S[k]
        .filter((m) => m.hit)
        .map(({ at, take, go: to, hit }) => {
          const [x, y, z] = hit.at || to
          return { after: at + take, x, y: hit.y ?? y, z, ...hit, at: undefined, blast: hit.blast && { x, y: y - 2, z, ...hit.blast } }
        })
    // a paw can be heard coming
    for (const { at, take, hit } of S[k])
      if (hit?.sound === 'slap') {
        const [x, y, z] = hit.at
        then.push({ after: at + take - 0.25, x, y, z, sound: 'swish', reach: 90 })
      }
    // what it says, and what it brings down, at moments when it does not land anywhere
    for (const [after, sound, [x, y, z], reach] of NOISES[k] || []) then.push({ after, x, y, z, sound, reach })
    if (k === 'sveglia') {
      then.push(
        { after: 0.01, x: 113, y: 32, z: 238, sound: 'toll', reach: 420 },
        { after: SNAP, x: grip[0], y: faro.neck[1], z: grip[2], sound: 'crack', punch: 0.8, reach: 300 },
        {
          after: SNAP + FLIGHT,
          x: end[0],
          y: end[1],
          z: end[2],
          stomp: 0.9,
          punch: 0.7,
          blast: { x: (end[0] + lead[0]) / 2, y: end[1], z: (end[2] + lead[2]) / 2, r: 10, power: 9 },
          ramp: {
            x: lead[0],
            z: lead[2],
            yaw: run,
            len: Math.hypot(end[0] - lead[0], end[2] - lead[2]),
            w: 7.6,
            rise: 6.3,
            foot: 0.25,
            life: 1e6,
            look: 'none'
          },
          shout: { text: 'CRAC', size: 3 }
        }
      )
    }
    // its paws are black from the pencil, so it signs the drawing wherever it lands on the ground
    if (k !== 'sveglia')
      for (const m of S[k].filter((m) => m.go && m.hit && !m.as)) {
        const [x, y, z, yaw] = m.go
        if (y > w.ground(x, z) + 2 || y < -1) continue
        print(
          w,
          r,
          [x, z, yaw],
          (a, b) => {
            const q = R.nearest(a, b, -1, {})
            return (Math.abs(q.d) < q.w / 2 && q.dist < q.w ? R.at(q.s, q.d, {}).y : w.ground(a, b)) + 0.08
          },
          { cue: k, after: m.at + m.take }
        )
      }
    w.cue(k, {
      ...(k === 'zampa' ? { toy } : null),
      x: p.x,
      z: p.z,
      r: 14,
      ...(k === 'sveglia' ? { lap: 'bell' } : { lap: 'last', keep: true, again: 20 }),
      then
    })
  }
  plume(w, r, beach, { cue: 'mare', after: 0.98 })
  // the bell tower comes down only once
  const p = R.at(cues.piazza, 0, {}),
    [x, y, z] = middle
  w.cue('campana', {
    x: p.x,
    z: p.z,
    r: 14,
    lap: 'last',
    then: [
      { after: PUSH_AT, x: 113, y: 24, z: 238, sound: 'creak', reach: 200 },
      { after: SWIPE, x: 113, y: 24, z: 238, sound: 'campanile', reach: 260 },
      { after: CRASH - 0.12, x, y, z, blast: { x, y: y + 5, z, r: 8, power: 14 } },
      { after: CRASH, x, y, z, stomp: 1, punch: 1, shout: { text: 'DONNNG', size: 3, color: 2, y: y + 7.4 }, sound: 'stone' },
      { after: CRASH + 0.05, x, y, z, sound: 'bell', reach: 150 }
    ]
  })
  return S
}
