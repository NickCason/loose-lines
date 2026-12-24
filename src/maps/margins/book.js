// Everything in its place. The order matters: scenes first, then what grows between them.
import { LAID, plates } from '../../ink/gold.js'
import { M } from './road.js'
import { SEA } from './land.js'
import { arch, camp, spoon, trebuchet } from './siege.js'
import { besiegers, warSnail } from './snail.js'
import { desk, motto, scribe } from './hand.js'
import { fortune, hunt, joust, surrender } from './tilt.js'
import { across, column, comfort, dragon, lesson, organ } from './scenes.js'
import { bookmark, calm, curl, fishes, fort, hoop, island, mill, ship } from './shore.js'
import { leveret } from './beasts.js'
import { bezant, bower, scroll, tree, tuft } from './vine.js'
import { at, on } from './place.js'
import { codices } from './codex.js'

/** Ground that is spoken for: [u, v, radius]. */
const TAKEN = [
  [-38, -62, 17],
  [-47, -80, 9],
  [-44, -118, 11],
  [-60, -113, 4],
  [-78, -120, 14],
  [36, -118, 6],
  [52, -120, 7],
  [70, -118, 6],
  [86, -121, 7],
  [104, -121, 6],
  [150, -112, 4],
  [163, -105, 16],
  [72, 108, 6],
  [-92, 113, 6],
  [176, 68, 6],
  [30, -74, 8],
  [48, -44, 22],
  [84, -56, 22],
  [112, -52, 14],
  [175, -26, 13],
  [176, 34, 13],
  [172, 6, 9],
  [148, 117, 14],
  [128, 118, 7],
  [90, -26, 12],
  [38, 60, 12],
  [46, 54, 8],
  [-106, 72, 10],
  [-106, 33, 14],
  [-175, -30, 9],
  [-175, -8, 6],
  [-177, -53, 6],
  [-166, 6, 6]
]

function growth(w) {
  const g = w.s,
    r = w.r
  for (const [u, v, q] of TAKEN) w.take(-u, v, q)
  // gateways over the road
  for (const [s, stem, leaf, h] of [
    [318, 'green', ['red', 'gold', 'blue'], 11.5],
    [482, 'murrey', ['gold', 'blue', 'rose'], 12],
    [612, 'blue', ['gold', 'red', 'green'], 12],
    [706, 'green', ['rose', 'gold', 'red'], 11.5],
    [1010, 'rose', ['blue', 'gold', 'green'], 12]
  ])
    w.onRoad(
      s,
      0,
      (q, p) => {
        for (const side of [-1, 1]) {
          const o = on(w, s, side * (p.w / 2 + 1))
          w.take(o[0], o[2], 2.5)
        }
        bower(g, p.w + 0.6, h, { stem, leaf })
      },
      { yaw: Math.PI }
    )
  // the great scrolls, wherever there is room for one, turned toward whoever is coming
  const stems = ['green', 'blue', 'rose', 'murrey', 'green'],
    leaves = [
      ['blue', 'red', 'gold'],
      ['gold', 'green', 'rose'],
      ['red', 'gold', 'blue'],
      ['rose', 'gold', 'green']
    ]
  let i = 0
  const plant = (s, side, gap, h) => {
    const R = h * r.range(0.27, 0.33),
      p = on(w, s, side * (w.road.at(s, 0, {}).w / 2 + gap))
    if (!w.claim(p[0], p[2], 2.6, 0.8)) return
    i++
    w.stand(p[0], p[2], p[3] + Math.PI + side * r.range(0.15, 0.55), () =>
      scroll(g, {
        h,
        R,
        dir: r.chance(0.72) ? side : -side,
        stem: stems[i % stems.length],
        leaf: leaves[i % leaves.length],
        kind: i % 3 ? 'acanthus' : 'ivy',
        heart: i % 5 < 2 ? 'ball' : 'flower',
        heartCol: ['red', 'blue', 'rose'][i % 3]
      })
    )
  }
  w.every(
    2,
    w.road.length - 8,
    () => r.range(11, 17),
    (s, k) => {
      const side = k % 2 ? 1 : -1
      if (s > M.lip - 24 && s < M.land + 6) return
      if ((s > M.words - 2 && s < M.turn + 2) || (s > M.rise - 4 && s < M.sweep + 14)) return
      // nothing tall where the snail will have to be seen from
      if (s > M.zag - 6 && s < M.last && side > 0) return
      plant(s, side, r.range(1.6, 3.2), r.range(8, 13.5))
      if (r.chance(0.4) && !(s > M.zag - 12 && s < M.last)) plant(s + 5, -side, r.range(5, 11), r.range(9, 15))
    }
  )
  // trees, a little further off
  w.every(
    8,
    w.road.length - 8,
    () => r.range(15, 26),
    (s, k) => {
      const side = r.sign(),
        p = on(w, s, side * (w.road.at(s, 0, {}).w / 2 + r.range(9, 20)))
      if (Math.abs(p[0]) < 30 || p[0] > -SEA.u - 6 || (s > M.zag - 10 && s < M.last && side > 0)) return
      if (w.claim(p[0], p[2], 3, 5))
        w.stand(p[0], p[2], p[3] + Math.PI + side * 0.4, () =>
          tree(g, r.range(6, 11), { crown: r.pick(['green', 'leaf', 'blue']), fruit: k % 3 ? 'gold' : 'red', shape: r.range(0.9, 1.25) })
        )
    }
  )
  // hares, small ones, in companies of three
  w.every(
    20,
    w.road.length - 20,
    () => r.range(44, 70),
    (s) => {
      const side = r.sign()
      for (let i = 0; i < 3; i++) {
        const q = on(w, s + i * r.range(1.6, 2.4), side * (w.road.at(s, 0, {}).w / 2 + r.range(1.4, 4.5)))
        if (Math.abs(q[0]) > 26 && w.claim(q[0], q[2], 0.8, 0.6))
          w.stand(q[0], q[2], q[3] + Math.PI + r.range(-0.7, 0.7), () => leveret(g, r.range(1, 1.7), r.pick(['fur', 'white', 'grey'])))
      }
    }
  )
  // small things by the wayside: herbs on the outside of bends, balls of gold on the inside, where they are in the way
  w.every(
    3,
    w.road.length - 3,
    () => r.range(3.4, 6.4),
    (s) => {
      const p = w.road.at(s, 0, {}),
        side = r.sign(),
        inside = Math.abs(p.k) > 0.02 ? Math.sign(p.k) : 0,
        q = on(w, s, side * (p.w / 2 + r.range(0.9, 4)))
      if (Math.abs(q[0]) < 26 && Math.abs(p.y) > 1) return
      if (inside === side && r.chance(0.55)) {
        if (w.claim(q[0], q[2], 0.9, 0.2))
          w.stand(q[0], q[2], 0, () =>
            g.object({ kind: 'bell', toss: true, hp: 1, drag: 0.004, name: 'BEZANT', solid: { w: 1.3, d: 1.3 }, detail: 1 }, () =>
              bezantBall(g, r.range(0.6, 0.85))
            )
          )
      } else if (w.claim(q[0], q[2], 1, 0.4))
        w.stand(q[0], q[2], p.yaw + Math.PI + side * r.range(0.2, 1), () =>
          tuft(g, r.range(1, 1.9), {
            bloom: r.pick(['red', 'blue', 'rose', 'gold']),
            kind: r.pick(['drop', 'ivy']),
            leaf: r.pick(['green', 'leaf'])
          })
        )
    }
  )
}
const bezantBall = (g, r) => bezant(g, 0, r, r, { whiskers: false, grow: false, loose: true })

/** People, or what passes for them. */
function crowd(w) {
  const r = w.r,
    court = ['dominus', 'domina', 'rex', 'domina', 'dominus', 'stultus'],
    beasts = ['lepus', 'canis', 'vulpes', 'lepus', 'piscis'],
    plain = ['rusticus', 'miles', 'domina', 'stultus', 'rusticus']
  const row = (s0, s1, step, side, gap, kinds, scale, pose = null) =>
    w.every(
      s0,
      s1,
      () => step * r.range(0.75, 1.3),
      (s) => {
        const p = w.road.at(s, 0, {}),
          q = on(w, s, side * (p.w / 2 + gap + r.range(0, 1.8)))
        if (!w.claim(q[0], q[2], 0.9, 0.7)) return
        w.person({
          kind: r.pick(kinds),
          x: q[0],
          z: q[2],
          yaw: Math.atan2(p.x - q[0], p.z - q[2]) + side * r.range(-0.3, 0.7),
          pose: pose || (r.chance(0.35) ? 'wave' : 'stand'),
          scale: r.range(...scale)
        })
      }
    )
  row(6, 32, 3.6, 1, 2.6, court, [2.2, 3.1])
  row(12, 34, 4.2, -1, 2.8, [...plain, 'piscis'], [1.9, 2.6])
  row(M.corner + 4, M.corner + 46, 6, -1, 3.4, [...plain, 'canis'], [1.8, 2.6])
  row(M.esses + 24, M.hairpin - 26, 15, -1, 2.2, ['miles', 'dominus', 'domina'], [2, 2.8])
  row(M.hairpin + 6, M.hairpin + 50, 4.4, -1, 3, court, [2, 3], 'cheer')
  row(M.turn + 6, M.turn + 74, 6, 1, 3, beasts, [1.8, 2.6])
  row(M.dragon - 30, M.dragon - 8, 7, -1, 3.4, ['miles'], [2.2, 2.6], 'work')
  row(M.wheel + 4, M.wheel + 54, 5, -1, 2.4, ['piscis', 'piscis', 'lepus', 'rusticus'], [1.7, 2.4])
  row(M.back + 14, M.back + 54, 7, -1, 2.6, [...court, ...beasts], [2, 2.9])
  row(M.last + 20, M.last + 46, 3.6, -1, 3, [...court, 'stultus', 'lepus'], [2, 3.2], 'cheer')
}

/** What flies: cranes over the sea, crows on the lookout, pigeons who have come for the lesson. */
function birds(w) {
  w.flock({ kind: 'crane', x: 168, z: 96, y: 24, wide: 24, n: 4, flying: true })
  w.flock({ kind: 'crow', x: -92, z: 62, y: 17, wide: 15, n: 4, flying: true })
  w.flock({ kind: 'pigeon', x: -46, z: 70, r: 5, n: 7, scare: 15 })
  w.flock({ kind: 'pigeon', x: 100, z: -86, r: 5, n: 6, scare: 14 })
}

export function build(w) {
  const g = w.s
  w.plates = plates()
  g.ink({ wob: 0.5, over: 0.02, dbl: 0 }, () => {
    warSnail(w)
    besiegers(w)
    arch(w)
    trebuchet(w)
    spoon(w)
    camp(w)
    motto(w)
    scribe(w)
    desk(w)
    joust(w, 175, -26, 163, -60)
    joust(w, 176, 34, 160, 0, { ph: 4, shell: 'green', coat: ['red', 'white'] })
    surrender(w, 172, 6, 160, -30)
    hunt(w, 410)
    fortune(w, 148, 117, 151, 60)
    column(w, 497, 557, [
      ['cochlea', 'parva'],
      ['tarde', 'venit'],
      ['sed', 'venit'],
      ['noli', 'ridere'],
      ['castra', 'portat'],
      ['in', 'tergo'],
      ['cave', 'lector'],
      ['cave', 'cave']
    ])
    column(w, 640, 682, [
      ['quid', 'vides'],
      ['nihil', 'video'],
      ['nisi', 'verba'],
      ['verba', 'volant'],
      ['hic', 'quidem']
    ])
    across(w, 530, 'lector')
    across(w, 662, 'volant')
    comfort(w)
    organ(w, 90, -25, 98, 20)
    lesson(w, 38, 60, 66, 40)
    bookmark(w)
    dragon(w, M.dragon)
    ship(w, -184, 84, 1.15)
    island(w, -178, 46, -150, 66)
    fishes(w, [
      [-160, 112, -4, -26, 1.2],
      [-164, 78, -14, 14, 1.4],
      [-160, 36, -16, 6, 1.1],
      [-170, 104, 12, 16, 1.3]
    ])
    hoop(w, -106, 72, -106, 90)
    fort(w, -106, 33)
    calm(w)
    codices(w)
    mill(w, 72, 108, 66, 40, 1.25)
    mill(w, -92, 113, -40, 92, 1.1)
    mill(w, 176, 68, 156, 30, 1)
    curl(w)
    growth(w)
    crowd(w)
    birds(w)
  })
  // ---- five gold nibs: in the gutter under the boards; under the corner of the page that has rolled up; among the words between two columns; in the letter O; in the yard of the castle
  g.material(LAID, () => {
    w.nib(1, -96)
    w.nib(-164.5, -106)
    w.nib(-92, 47)
    w.nib(106, 72)
    w.nib(106, 33)
  })
  const eye = (s, d, h) => on(w, s, d, h).slice(0, 3)
  w.spot('hero', eye(M.gutter - 26, 3, 2.2), eye(M.dragon - 6, -3, 14), 62)
  w.spot('menu', eye(M.gutter - 14, 3.4, 2.4), eye(M.dragon - 10, -2, 13), 60)
  w.spot('hill', eye(8, 3, 2.4), eye(80, 12, 9), 60)
  w.spot('hand', eye(M.lip + 8, 2, 4.6), eye(M.corner - 26, 12, 13), 66)
  w.spot('joust', eye(306, 3, 2.2), eye(352, -13, 4), 58)
  w.spot('wheel', eye(410, -3, 2.2), eye(462, -14, 14), 64)
  w.spot('words', eye(498, 3, 2.2), eye(548, 0, 4), 62)
  w.spot('organ', eye(560, 4, 2.4), eye(600, 14, 7), 58)
  w.spot('lesson', eye(684, 5, 2.4), eye(712, 14, 4), 58)
  w.spot('sea', eye(M.wheel - 6, 4, 2.6), eye(M.wheel + 34, -26, 6), 62)
  w.spot('castle', eye(M.zig, 3, 2.4), eye(M.zig + 34, -14, 6), 62)
  at(w, 0, 0, 0, 1, () => {})
}
