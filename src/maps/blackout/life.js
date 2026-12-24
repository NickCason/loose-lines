// Small life: who is still up, what flies, what steams, five gold nibs, and three things that ought to have been seen to long ago.
import { lerp, TAU } from '../../core/math.js'
import { BREATHE, FAIL, OWN, VAPOUR } from '../../ink/gel.js'
import { BOWL, SPOON, wayUp } from './bowl.js'
import { WASH } from './canal.js'
import { blockAt, CYAN, MINT, ORANGE, WHITE, YELLOW } from './look.js'
import { BIG, box, chevron, cone, F, FINE, marker, MID, neon, OUT, polar, tank, THIN, tube, wire } from './parts.js'
import { M } from './road.js'
import { ROOF } from './socket.js'
import { transformer } from './under.js'

/** Night owls. One had been in the bath. */
export const FIGURES = {
  owl: { top: 0x7a6cff, legs: 0x3a3a5c, hold: 'umbrella', holdCol: 0xff4a96 },
  cook: { top: 0xffffff, legs: 0x4a4a6a, apron: 0xff7f38, hat: 'chef', hatCol: 0xffffff },
  lady: { top: 0x37dcff, skirt: 0x37dcff, hat: 'beret', hatCol: 0xff4a96, hold: 'umbrella', holdCol: 0xffd23c, bag: 0xff7f38 },
  sleeper: { top: 0xb8f0ff, legs: 0xb8f0ff, hat: 'cone', hatCol: 0x9d6cff, hold: 'lantern', holdCol: 0xffd23c, shoes: 0xff9ac2 },
  fuse: { top: 0xffd23c, legs: 0x4a5a8a, hat: 'hard', hatCol: 0xff7f38, hold: 'wrench', build: 1.2 },
  bather: { top: 0xffc79a, skirt: 0xffffff, legs: 0xffc79a, hat: 'scarf', hatCol: 0xb8f0ff, shoes: 0xffc79a, hold: 'phone' },
  kid: { top: 0x4dffa0, legs: 0x5a4a9a, shorts: true, hold: 'balloon', holdCol: 0xff4a96 },
  clerk: { top: 0x8a92b4, legs: 0x4a5070, hold: 'phone', build: 1.05 },
  granny: { top: 0xff9ac2, skirt: 0x9d6cff, hair: 0xe8e8f4, scarf: 0x4dffa0, hold: 'cane', bag: 0x37dcff }
}
const ALL = ['owl', 'lady', 'clerk', 'granny', 'kid', 'sleeper', 'cook', 'fuse']

export function life(w) {
  const g = w.s,
    r = w.r.fork('life'),
    R = w.road,
    at = (s, d) => R.at(s, d, {}),
    group = (s, side, gap, n, kinds = ALL, look = 0, o = {}) => {
      const p = at(s, side * (at(s, 0).w / 2 + gap)),
        q = at(s + look, 0)
      w.crowd({ x: p.x, z: p.z, r: 2.6, n, kinds, look: [q.x, q.z], gap: 0.7, ...o })
    }
  // ---- people: on the pavements, at the stalls, round the soup, on the quay
  for (const [s, k, n] of [
    [16, -1, 3],
    [27, 1, 4],
    [39, -1, 4],
    [52, 1, 3],
    [66, -1, 3],
    [82, -1, 3],
    [99, -1, 4],
    [113, -1, 3],
    [127, -1, 3]
  ])
    group(s, k, 1.6, n, ALL, -12)
  for (const s of [150, 178, 222, 262]) group(s, -1, 3.4, 5, ['owl', 'lady', 'kid', 'clerk', 'granny'], -10, { r: 3.4 })
  for (let s = M.market + 14; s < M.m5 + 10; s += 11) {
    group(s, 1, 3.2, 2, ['cook', 'cook', 'granny', 'lady'], 0)
    group(s + 5, -1, 3.2, 2, ['cook', 'owl', 'kid', 'clerk'], 0)
  }
  group(M.quay + 6, -1, 2.4, 3, ['fuse', 'sleeper', 'owl'], -10)
  group(M.hump + 24, -1, 1.4, 4, ['lady', 'granny', 'kid', 'clerk'], -12)
  group(M.tunnel + 18, 1, 5, 3, ['fuse', 'fuse', 'clerk'], -12)
  group(M.hook + 34, -1, 3, 5, ALL, -12)
  group(M.hook + 70, -1, 3, 5, ALL, -12)
  group(M.end - 12, 1, 4.6, 3, ['kid', 'kid', 'clerk'], 0)
  {
    const [x, z] = [21, 60]
    w.person({ kind: 'bather', x: -13.4, z: 92, yaw: 1.2, pose: 'wave' })
    w.person({ kind: 'bather', x: -13.1, z: 94.4, yaw: 1.8, pose: 'stand' })
    w.person({
      kind: 'sleeper',
      path: [
        [-12.6, 44],
        [-12.8, 74]
      ],
      speed: 0.7
    })
    w.person({
      kind: 'sleeper',
      path: [
        [x - 8, z + 14],
        [x + 9, z + 42]
      ],
      speed: 0.6
    })
    for (const [x1, z1] of [
      [31, 244],
      [38, 247],
      [49, 236]
    ])
      w.person({ kind: r.pick(['clerk', 'lady', 'owl']), x: x1, z: z1, y: ROOF.y, yaw: Math.PI, pose: r.pick(['wave', 'stand']) })
  }
  // ---- what flies
  w.flock({ kind: 'bat', x: 42, z: 146, y: 30, n: 9, flying: true, wide: 19 })
  w.flock({ kind: 'bat', x: 2, z: 70, y: 13, n: 6, flying: true, wide: 12 })
  w.flock({ kind: 'bat', x: 70, z: 18, y: 28, n: 6, flying: true, wide: 13 })
  w.flock({ kind: 'bat', x: -50, z: 96, y: 24, n: 5, flying: true, wide: 20 })
  w.flock({
    kind: 'crow',
    x: 0,
    z: 50,
    n: 8,
    scare: 15,
    roost: Array.from({ length: 8 }, (_, i) => [lerp(-8, 8, (i + 0.5) / 8), 12.15, START_Z])
  })
  w.flock({
    kind: 'crow',
    x: BOWL.x,
    z: BOWL.z,
    n: 9,
    scare: 13,
    roost: Array.from({ length: 9 }, (_, i) => {
      const a = -2.5 + i * 0.12,
        q = polar(33.7, a, BOWL.rim + 0.06)
      return [BOWL.x + q[0], q[1], BOWL.z + q[2]]
    })
  })
  w.flock({ kind: 'gull', x: 20, z: -84, n: 7, scare: 12, roost: Array.from({ length: 7 }, (_, i) => [2 + i * 4.2, 0.14, -81.9]) })
  w.flock({
    kind: 'pigeon',
    x: 0,
    z: 0,
    n: 8,
    scare: 9,
    r: 3,
    ...(() => {
      const p = at(M.market - 14, 14)
      return { x: p.x, z: p.z }
    })()
  })
  // ---- steam out of the road
  for (const [s, d] of [
    [44, -6.4],
    [88, 5.8],
    [240, -8],
    [600, -6.6],
    [1440, 7.4]
  ])
    g.bone(blockAt(s), () =>
      w.onRoad(s, d, () => {
        g.circle([0, 0.04, 0], 0.62, { seg: 11, ...MID, over: 0 })
        g.circle([0, 0.04, 0], 0.48, { seg: 11, ...THIN, over: 0 })
        for (let i = -2; i < 3; i++) g.line([i * 0.17, 0.04, -0.36], [i * 0.17, 0.04, 0.36], FINE)
        for (let i = 0; i < 3; i++) {
          const a = r() * TAU,
            k = r.range(0.7, 1.3)
          tube(
            g,
            Array.from({ length: 9 }, (_, j) => [
              Math.sin(a + j * 0.55) * (0.25 + j * 0.1) * k,
              0.2 + j * 0.42 * k,
              Math.cos(a + j * 0.5) * (0.25 + j * 0.1) * k
            ]),
            i % 2 ? WHITE : CYAN,
            { kind: VAPOUR, w: 0.7 }
          )
        }
      })
    )
  // ---- poles that hum. Drive into one and its block is back
  transformer(w, 24, -1, 1.2)
  transformer(w, 116, -1, 1.2)
  transformer(w, 206, -1, 1.6, { reach: 30, name: 'LET THERE BE SOUP' })
  transformer(w, M.m2 + 16, -1, 0.9)
  transformer(w, M.corner + 22, -1, 1.7)
  transformer(w, M.rise + 22, -1, 0.75, { reach: 28 })
  transformer(w, M.ring + 30, -1, 0.75, { reach: 28 })
  transformer(w, M.west + 74, -1, 0.75, { reach: 28 })
  transformer(w, M.hook + 52, -1, 1.5, { reach: 28 })
  // ---- which way
  for (const [s, k] of [
    [M.bowl + 16, 1],
    [M.bowl + 46, 1],
    [M.bowl + 78, 1],
    [M.bowl + 110, 1],
    [M.hook + 24, 1],
    [M.hook + 48, 1],
    [M.hook + 80, 1]
  ])
    g.bone(blockAt(s - 14), () => w.beside(s, -k, 3.3, () => chevron(g, 1, k > 0 ? YELLOW : MINT, 4), { yaw: -0.35 }))
  // posts with reflectors round the outside of every bend: by headlight they are all there is of it
  for (const [s0, s1, k, step, c] of [
    [M.bowl - 22, M.market - 6, -1, 9, ORANGE],
    [M.market - 26, M.market + 1, 1, 9, YELLOW],
    [M.corner - 4, M.quay + 2, -1, 6, ORANGE],
    [M.tunnel - 2, M.tun1 + 2, -1, 9, ORANGE],
    [M.hook + 2, M.end - 6, -1, 8, ORANGE]
  ])
    for (let s = s0; s < s1; s += step) g.bone(blockAt(s), () => w.beside(s, k, 0.75, () => marker(g, c), { yaw: k < 0 ? 0.9 : -0.9 }))
  for (const s of [M.dive + 14, M.hook + 6])
    for (let i = 0; i < 4; i++) g.bone(blockAt(s), () => w.beside(s + i * 2.4, -1, 1.2, () => cone(g)))
  // the sound of it: slide past, and tubes tick on; every third time it is a whole block
  for (let i = 0; i < 30; i++) {
    const p = at(14 + i * 49, 0)
    w.cue('hum' + i, { x: p.x, y: p.y, z: p.z, r: 13, speed: 9, slide: true, again: 25, sound: i % 3 ? 'neon' : 'power' })
  }
  nibs(w)
  sign(w)
  tower(w)
}
const START_Z = 34
/** Five gold nibs: on the chopsticks over the soup; behind the last machine in the laundry; in the yard; at the far edge of the roof; and up the claw machine's sleeve, among the toys. */
function nibs(w) {
  const t = SPOON.near + 30,
    a = Math.sin(SPOON.yaw),
    b = Math.cos(SPOON.yaw)
  w.nib(SPOON.x + a * t, SPOON.z + b * t, wayUp(t) + 1.3)
  w.nib(WASH.x + 2.6, WASH.z - 2.6, 1.2)
  w.nib(-13.5, -36, 1.2)
  w.nib(ROOF.x1 - 4, ROOF.z1 - 3.4, ROOF.y + 1.3)
  w.nib(55.6, 13, 1.3)
}
/** OPEN ALL NIGHT, on two cables over the street, with a battery of its own. One cable goes (moves.js: snap). */
function sign(w) {
  const g = w.s,
    z = 61,
    y = 21.5,
    x = -8.6,
    id = g.bone(OWN, () =>
      g.at(0, y, z, Math.PI, () =>
        g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'sign', detail: 0 }, () => {
          g.box(0, -2.2, 0, 17, 4.4, 0.9, 'dark', { ...F, pen: BIG, tone: 0.3, skip: 'none' })
          tube(g, box(-8.2, 8.2, -1.9, 1.9, 0.5), ORANGE, { closed: true, w: 2.6 })
          neon(g, 'OPEN ALL NIGHT', 0, -0.85, 0.52, 1.7, YELLOW, { act: FAIL, w: 2.4 })
          g.line([8.4, 2.2, 0], [9.6, 4.6, 0], { ...OUT, w: 2.2, over: 0 })
        })
      )
    )
  w.mover(id, 'snap', {
    pivot: [x, y + 2, z],
    range: 230,
    trigger: {
      x: 0,
      z: 44,
      r: 15,
      speed: 14,
      again: 75,
      after: 0.15,
      sound: 'relay',
      pop: 'CLOSED',
      score: 60,
      then: [
        { after: 0.95, sound: 'metal' },
        { after: 2.2, sound: 'creak' }
      ]
    }
  })
  g.bone(OWN, () => {
    wire(g, [x - 0.6, y + 2.2, z], [-17.4, y + 8, z], 0.6, { ...OUT, w: 1.8 })
    wire(g, [8.6, y + 2.2, z], [17.6, y + 7, z], 0.6, { ...OUT, w: 1.8 })
  })
}
/** The water tower on the corner. It has been leaning for years (moves.js: topple, wave). */
function tower(w) {
  const g = w.s,
    p = w.road.at(M.corner + 13, 0, {}),
    d = -(p.w / 2 + 15),
    x = p.x + Math.cos(p.yaw) * d,
    z = p.z - Math.sin(p.yaw) * d,
    yaw = Math.atan2(p.x - x, p.z - z),
    q = [Math.sin(yaw), Math.cos(yaw)],
    b = blockAt(M.corner - 8)
  w.take(x, z, 9)
  const id = g.bone(b, () =>
    g.at(x, -0.1, z, yaw, () =>
      g.object({ kind: 'wood', hp: Infinity, moving: true, solid: false, name: 'water tower', detail: 0 }, () => {
        tank(g, 4.2, 6.4, 13)
        neon(g, 'H2O', 0, 15.2, 4.35, 2.2, CYAN, { act: BREATHE })
        for (const h of [4.5, 9])
          for (let i = 0; i < 4; i++) {
            const a = polar(3.36, (i / 4) * TAU + 0.6, h),
              c = polar(3.36, ((i + 1) / 4) * TAU + 0.6, h)
            g.line(a, c, MID)
          }
      })
    )
  )
  const u = [Math.cos(yaw), -Math.sin(yaw)]
  w.mover(id, 'topple', {
    pivot: [x + q[0] * 3, 0, z + q[1] * 3],
    range: 260,
    p: { u },
    trigger: {
      x: w.road.at(M.corner - 16, 0, {}).x,
      z: w.road.at(M.corner - 16, 0, {}).z,
      r: 12,
      speed: 12,
      again: 70,
      after: 0.1,
      sound: 'creak',
      then: [
        { after: 1.5, sound: 'splash', stomp: 0.5, x: p.x, z: p.z },
        { after: 1.55, soak: 30, x: p.x, z: p.z }
      ]
    }
  })
  // what was in it goes down the road in five rings
  for (let i = 0; i < 5; i++) {
    const wv = g.bone(OWN, () =>
      g.at(p.x - q[0] * 7, 0, p.z - q[1] * 7, yaw, () =>
        g.object({ kind: 'water', hp: Infinity, moving: true, solid: false, name: 'wave' }, () => {
          const R1 = 3 + i * 2.6
          tube(
            g,
            Array.from({ length: 23 }, (_, k) => {
              const a = lerp(-1.9, 1.9, k / 22)
              return [Math.sin(a) * R1, 0.5 + 0.35 * Math.sin(k * 2.1 + i), Math.cos(a) * R1]
            }),
            i % 2 ? WHITE : CYAN,
            { w: 2.4 }
          )
          for (let k = 0; k < 7; k++) {
            const a = r2(i, k) * 3.4 - 1.7
            g.line([Math.sin(a) * R1, 0.6, Math.cos(a) * R1], [Math.sin(a) * (R1 + 0.6), 1.7, Math.cos(a) * (R1 + 0.6)], {
              color: CYAN,
              w: 1.4,
              rank: 0,
              over: 0
            })
          }
        })
      )
    )
    w.mover(wv, 'wave', {
      pivot: [p.x, 0, p.z],
      range: 200,
      p: { i, q },
      trigger: { x: w.road.at(M.corner - 16, 0, {}).x, z: w.road.at(M.corner - 16, 0, {}).z, r: 12, speed: 12, again: 70 }
    })
  }
}
const r2 = (i, k) => (((i * 7 + k * 13) * 37) % 101) / 101
