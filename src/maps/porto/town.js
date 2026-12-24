// Where everything stands. s = metres along the road; side +1 is the sea side on the quay, the outside of the church square, the inside of the market hairpin.
import { rng, TAU } from '../../core/math.js'
import { acrossWashing, bunting, buttress, house, overpass, row, shack, style, startAgain } from './houses.js'
import { dir, aqueduct, bigFish, campanile, church, festa, fountain, gate, hall, lighthouse, moka, mole } from './marks.js'
import {
  agave,
  amphora,
  ape,
  barrel,
  bench,
  board,
  boat,
  bollard,
  bush,
  cabin,
  chair,
  citrus,
  cone,
  crate,
  cypress,
  deckchair,
  FISH,
  gelato,
  gull,
  kiosk,
  kitty,
  lamp,
  netRack,
  olive,
  palm,
  parasol,
  pine,
  pot,
  potsPile,
  roadworks,
  scooter,
  stall,
  table,
  boatsAgain
} from './props.js'
import { frame, rect } from './parts.js'
import { cat, looseRoof } from './cat.js'
import { NAP } from './hunt.js'
import { plan } from './plan.js'
import { roofway } from './roofs.js'
import { QUAY, SEA, shore, START } from './land.js'
import { people } from './folk.js'
import { cantiere, ceramiche, doll, forno, watcher } from './shops.js'
import { PADS } from './land.js'
import {
  autovelox,
  jury,
  mill,
  chalk,
  elephantSign,
  goat,
  jumpingGoat,
  pyramid,
  sandcastle,
  stand3,
  balloons,
  casement,
  diver,
  dog,
  domino,
  flyaway,
  football,
  hats,
  mutandoni,
  painter,
  piano,
  rack,
  runaway,
  sail,
  shave,
  shower,
  sister,
  spotOn,
  telecaffe,
  track,
  waiter,
  whale
} from './acts.js'
import { elephant } from './shops.js'

export function build(w) {
  startAgain()
  boatsAgain()
  w.piazza = { x: 104, z: 202, r: 30 }
  const own = (tag) => rng('porto ' + tag)
  let r = own('town')
  const g = w.s,
    R = w.road // every section has its own dice: changing one street leaves the others alone
  /** Something beside the road, if there is room: rad = its size, gap = clear metres to the road's edge. */
  const put = (s, side, gap, rad, fn, o = {}) => {
    const p = R.at(s, 0, {}),
      d = side * (p.w / 2 + gap + rad),
      x = p.x + Math.cos(p.yaw) * d,
      z = p.z - Math.sin(p.yaw) * d
    if (!w.claim(x, z, rad, gap - 0.35)) return false
    w.beside(s, side, gap + rad, fn, o)
    return true
  }
  const at = (x, z, yaw, rad, fn, o = {}) => {
    if (rad && !w.claim(x, z, rad, o.gap ?? 0.4)) return false
    w.stand(x, z, yaw, fn, o)
    return true
  }
  const later = [] // what has to wait until every house has its roof
  // ---- the quay: wall, boats, the mole and its pencil
  r = own(1)
  for (let x = -152, i = 0; x < 98; x += 25, i++)
    g.object({ kind: 'stone', hp: Infinity, solid: false, name: 'BANCHINA' }, () => {
      g.box(x + 12.5, SEA - 0.6, QUAY - 0.1, 25, -SEA + 0.68, 2.1, 'stone', {
        shard: 3.4,
        top: 'cream2',
        skip: 'y- z+',
        pen: { w: 2, rank: 0, dbl: 0.5 }
      })
      for (let k = 0; k < 16; k++) {
        const y = SEA + 0.3 + (k % 3) * 0.45,
          a = x + r() * 23
        g.line([a, y, QUAY - 1.18], [a + r.range(0.6, 1.6), y, QUAY - 1.18], { rank: 1, w: 1, over: 0 })
      }
      g.line([x, 0.09, QUAY + 0.5], [x + 25, 0.09, QUAY + 0.55], { w: 1.1, rank: 1 })
      for (let k = 1; k < 5; k++) g.line([x + k * 5, 0.09, QUAY - 1.1], [x + k * 5 + 0.1, 0.09, QUAY + 0.9], { w: 1, rank: 2 })
    })
  w.wall({ x: -27, z: QUAY + 0.4, w: 250, d: 1, yaw: 0 })
  mole(w, r, [
    [97, -13],
    [111, -26],
    [115, -46]
  ])
  const faro = lighthouse(w, r, 115, -57, Math.atan2(-155, 57), 1.1)
  const berth = [],
    masts = []
  for (let x = -142, i = 0; x < 64; i++) {
    const L = r.range(5.4, 8.6),
      across = r.chance(0.45),
      live = i % 2 === 1 && i < 15,
      z = across ? QUAY - 1.6 - L / 2 : QUAY - 2.6 - L * 0.18
    g.at(
      x + (across ? L * 0.2 : L / 2),
      SEA - 0.12,
      z,
      across ? Math.PI / 2 + r.range(-0.2, 0.2) : r.sign() > 0 ? r.range(-0.1, 0.1) : Math.PI + r.range(-0.1, 0.1),
      () => {
        const id = boat(g, r, L, { mast: i % 3 !== 1, moving: live })
        if (!live && i % 3 !== 1) masts.push(g.xf([L * 0.1, L * 0.89 + 0.02, 0]))
        if (live)
          w.mover(id, 'bob', { p: { u: dir(g, [0, 0, 0], [1, 0, 0]), a: i * 1.7, w: r.range(1, 1.5), k: r.range(0.8, 1.4) }, range: 115 })
      }
    )
    berth.push([x + (across ? L * 0.2 : L / 2), z])
    x += across ? L * 0.4 + r.range(3.4, 6.6) : L + r.range(2.4, 5.6)
  }
  for (const [x, z, L] of [
    [-96, -46, 9],
    [18, -40, 8],
    [70, -52, 9.5],
    [58, -86, 7]
  ])
    g.at(x, SEA - 0.12, z, r() * TAU, () => boat(g, r, L, { mast: true, nets: false }))
  for (const [x, z] of berth)
    for (const q of [-1.7, 1.7])
      at(x + q, QUAY + 1.35, 0, 0, () => {
        bollard(g)
        g.path(
          [
            [0, 0.5, 0],
            [-q * 0.2, 0.15, -1.3],
            [-q * 0.5, -0.1, -2.2],
            [-q * 0.7, SEA + 1.3, z + 2 - QUAY - 1.35 + 0.6]
          ],
          { w: 2, rank: 1, over: 0 }
        )
      })
  // ---- the start
  r = own(2)
  festa(w, r, START)
  for (const q of [-1, 1])
    for (let i = 0; i < 5; i++) put(START - 14 - i * 6, q, 0.8, 0.4, () => (i % 2 ? pot(g, r, 1.15, 'bloom', 7) : barrel(g, r)))
  put(66, 1, 1.6, 2.6, () => stand3(g, 7.4))
  // ---- harbour front, town side
  r = own(3)
  const arcade = { W: 8.4, bays: 3, ground: ['arch', 'arch', 'arch'], balc: [1, 2] },
    Q = [
      { W: 6.4, floors: 4, D: 7.4, col: 'cream', roof: 'eave', ground: ['shop', 'door'], mural: 'VERNICI|STORTE|DAL 1904' },
      { W: 5.4, floors: 5, col: 'rose', roof: 'hip', balc: [1, 3], ground: ['door', 'shop'] },
      { ...arcade, floors: 4, col: 'cream', roof: 'flat', gh: 3.6 },
      { skip: 2.6 },
      { W: 7.2, floors: 3, col: 'coral', roof: 'gable', ground: ['store', 'shop', 'store'], vine: true },
      { W: 4.4, floors: 5, col: 'lemon', roof: 'eave', altana: true, ground: ['door'], bays: 2 },
      { W: 6.4, floors: 4, col: 'sky', roof: 'flat', balc: [1, 2], ground: ['shop'] },
      { W: 5.8, floors: 3, col: 'terra', roof: 'eave', ground: ['door', 'store'], stair: 1, back: 1 },
      { skip: 2.2 },
      { ...arcade, floors: 5, col: 'pink', roof: 'eave', loggia: true, gh: 3.6 },
      { W: 5.2, floors: 3, col: 'white', roof: 'flat', ground: ['shop', 'door'], vine: true },
      { W: 6.8, floors: 4, col: 'ochre', roof: 'gable', ground: ['shop'], balc: [2], sign: 'PENSIONE PENDENTE' },
      { W: 4.6, floors: 5, col: 'rose', roof: 'hip', bays: 2, ground: ['door', 'blank'] },
      { skip: 3 },
      { W: 7.4, floors: 3, col: 'cream', roof: 'eave', ground: ['shop', 'shop', 'door'], balc: [1] },
      { ...arcade, floors: 4, col: 'coral', roof: 'flat', gh: 3.5 },
      { W: 5, floors: 4, col: 'sage', roof: 'eave', ground: ['store', 'door'], altana: true },
      { W: 6.2, floors: 5, col: 'lemon', roof: 'gable', ground: ['shop'], balc: [1, 3] },
      { W: 5.6, floors: 3, col: 'white', roof: 'flat', ground: ['shop', 'store'] },
      { skip: 2 },
      { W: 6.6, floors: 4, col: 'terra', roof: 'eave', ground: ['shop', 'door'], balc: [2] },
      { W: 5.2, floors: 3, col: 'pink', roof: 'hip', ground: ['shop'] },
      { W: 6.4, floors: 4, col: 'ochre', roof: 'flat', ground: ['store', 'shop'], loggia: false }
    ]
  const quay = row(w, r, 11, 226, -1, 5.2, (i) => (Q[i % Q.length].skip ? Q[i % Q.length] : style(r, Q[i % Q.length])))
  // the acts get their places before the furniture does
  put(172, -1, 0.8, 0.8, () => rack(w, g, r, { ...spotOn(w, 158), r: 12, speed: 10, again: 6 }))
  put(148, -1, 1.6, 0.6, () => waiter(w, g, { ...spotOn(w, 134), r: 12, speed: 9, again: 7 }))
  put(204, -1, 1.4, 0.7, () => painter(w, g, 5.7, 3.0, { ...spotOn(w, 184), r: 14, speed: 9, again: 9 }))
  put(446, 1, 1.2, 0.6, () => waiter(w, g, { ...spotOn(w, 434), r: 11, speed: 8, again: 7 }))
  put(268, -1, 1.2, 0.8, () => balloons(w, g, r, { ...spotOn(w, 246), r: 15, speed: 9, again: 28 }))
  for (let s = 14, i = 0; s < 226; s += r.range(4.5, 7), i++) {
    const k = s > 36 && s < 92 ? 5 : i % 9
    if (k === 0)
      put(s, -1, 0.9, 1.7, () => {
        parasol(g, r, r.pick(['red', 'blue', 'green']))
        table(g, r)
      })
    else if (k === 1)
      put(s, -1, 0.8, 1.8, () =>
        stall(
          g,
          r,
          r.pick([
            ['orange', 'yellow', 'red', 'melon'],
            ['plum', 'red', 'yellow', 'leaf'],
            ['yellow', 'yellow', 'orange']
          ]),
          r.pick(['green', 'red', 'orange']),
          r.pick(['LIMONI', 'FRUTTA', 'DUE EURO'])
        )
      )
    else if (k === 2) put(s, -1, 0.9, 0.8, () => scooter(g, r), { yaw: 1.3 })
    else if (k === 3)
      put(s, -1, 0.9, 1.8, () => {
        parasol(g, r, 'yellow')
        table(g, r)
        g.at(1.5, 0, 0.2, 0, () => table(g, r))
      })
    else if (k === 4)
      put(s, -1, 0.7, 0.9, () => {
        crate(g, r, 'plank', 'orange')
        g.at(0.8, 0, 0.1, 0.3, () => crate(g, r, 'plank', 'yellow'))
        g.at(0.4, 0.42, 0, 0.1, () => crate(g, r))
      })
    else if (k === 5) put(s, -1, 1.2, 0.5, () => pot(g, r, 1.3, r.pick(['leaf', 'bloom']), 1))
    else if (k === 6) put(s, -1, 0.8, 0.7, () => lamp(g, r))
    else if (k === 7) put(s, -1, 1, 1, () => citrus(g, r, 3, true))
    else
      put(s, -1, 1, 0.9, () => {
        barrel(g, r)
        g.at(0.9, 0, 0.1, 0, () => barrel(g, r, 'plank'))
      })
  }
  put(150, -1, 1, 1.5, () => gelato(g), { yaw: 0.3 })
  put(122, -1, 1.2, 1.6, () => ape(g, r, 'yellow'), { yaw: 1.35 })
  put(196, -1, 1.2, 1.6, () => kiosk(g), { yaw: -0.6 })
  put(228, 1, 4.6, 2, () => roadworks(g), { yaw: Math.PI })
  // ---- harbour front, sea side
  r = own(4)
  for (const q of [24, 139, 168, 212]) put(q, 1, 2.8, 0.9, () => palm(g, r, r.range(7, 9)))
  for (let s = 13, i = 0; s < 224; s += r.range(3.6, 5), i++) {
    const k = s > 34 && s < 94 ? 8 + (i % 3) : i % 8
    if (k === 0) put(s, 1, 0.7, 0.5, () => pot(g, r, 1.3, r.pick(['leaf', 'bloom']), 1))
    else if (k === 1) put(s, 1, 1.2, 1.6, () => netRack(g, r), { yaw: r.range(-0.4, 0.4) })
    else if (k === 2)
      put(s, 1, 0.7, 1.7, () => stall(g, r, FISH, 'blue', r.pick(['PESCE DI OGGI', 'PESCE DI IERI', 'POLPO?']), 'PESCE FRESCO'))
    else if (k === 3) put(s, 1, 0.9, 1, () => potsPile(g, r))
    else if (k === 4) put(s, 1, 0.6, 0.7, () => lamp(g, r))
    else if (k === 5) put(s, 1, 1.6, 1.1, () => bench(g), { yaw: Math.PI })
    else if (k === 6)
      put(s, 1, 0.7, 1, () => {
        crate(g, r, 'sky', 'fish')
        g.at(0.75, 0, 0.2, 0.2, () => crate(g, r, 'plank', 'fish'))
        g.at(0.3, 0.4, 0.1, 0.5, () => crate(g, r, 'sky'))
      })
    else if (k === 7)
      put(s, 1, 0.7, 0.9, () => {
        barrel(g, r)
        g.at(0.85, 0, 0.2, 0, () => barrel(g, r, 'plank'))
        g.at(0.4, 0.9, 0.1, 0, () => pot(g, r, 0.7, 'bloom', 7))
      })
    else if (k === 8) put(s, 1, 1, 0.5, () => gull(g, r, 1.3))
    else if (k === 9) put(s, 1, 0.8, 0.6, () => pot(g, r, 1.4, 'bloom', 7))
    else put(s, 1, 1.4, 0.8, () => potsPile(g, r))
  }
  for (const q of [58, 126, 157, 188, 219])
    w.onRoad(q, 0, (h, p) => {
      const a = p.w / 2 + 2.2,
        b = p.w / 2 + 5
      g.object({ kind: 'wood', hp: 4, drag: 0.02, name: 'PALO', solid: { w: 0.3, d: 0.3, x: a, z: 0, h: 7 } }, () => {
        g.tube(
          [
            [a, -0.3, 0],
            [a + 0.2, 7.9, 0]
          ],
          0.09,
          'white',
          { seg: 5, lines: 2 }
        )
        g.face(
          [
            [a + 0.2, 7.9, 0],
            [a + 0.2, 7.1, 0],
            [a + 1.4, 7.4, 0.2]
          ],
          'red',
          { both: true, shard: 9 }
        )
      })
      bunting(g, r, [a + 0.2, 7.6, 0], [-b, 7.9, r.range(-2, 2)], 0, 1.1)
    })
  // seen from the road, the way it goes is to the right of whatever stands on its left, and the other way round
  for (const s of [240, 250, 260, 270, 280]) put(s, 1, 1.3, 1.3, () => board(g, r, '', { arrow: '→', w: 3, h: 1 }))
  row(w, r, 232, 296, -1, 13, () => style(r, { floors: 3, ground: ['arch', 'shop', 'arch'], balc: [1], W: r.pick([6, 7.4]), chim: 1 }))
  for (let i = 0; i < 9; i++)
    put(232 + i * 6.6, -1, i % 2 ? 1 : 4.2, 1.7, () => {
      parasol(g, r, ['red', 'yellow', 'blue', 'green'][i % 4], 'white', 1.1)
      table(g, r)
      g.at(1.3, 0, 0.4, 0, () => table(g, r))
    })
  for (let i = 0; i < 7; i++)
    put(236 + i * 8, -1, 0.6, 0.7, () => (i % 2 ? citrus(g, r, 2.8, true, i % 4 === 1 ? 'orange' : 'yellow') : pot(g, r, 1.3, 'bloom', 7)))
  put(262, -1, 7.4, 1.4, () => gelato(g))
  for (let s = 244; s < 296; s += 3.2)
    put(s, 1, 5, 0.9, () =>
      g.object({ kind: 'wood', hp: 3, drag: 0.02, name: 'STACCIONATA', solid: { w: 3, d: 0.3, h: 1.1 } }, () => {
        for (const x of [-1.4, 0, 1.4]) g.line([x, 0, 0], [x, 1.15, 0], { w: 2.6, rank: 1 })
        for (const y of [0.45, 0.95]) {
          rect(g, -1.6, y, 1.6, y + 0.16, 0.04, 'white', { shard: 1.2, both: true })
          g.path(frame(-1.6, y, 1.6, y + 0.16, 0.05), { closed: true, w: 1.2 })
        }
      })
    )
  put(224, 1, 1.2, 1.3, () => board(g, r, 'RALLENTARE\n(PER FAVORE)', { w: 3, h: 1.1 }), { yaw: -0.8 })
  at(
    73,
    -8.6,
    -0.42,
    6,
    () => {
      hall(g, r, {
        bays: 3,
        bw: 4.4,
        D: 6.6,
        col: 'white',
        sign: 'PESCE FRESCO, QUASI',
        top: (h, id, x, y, z) => bigFish(w, g, r, id, x, y, z)
      })
      for (const x of [-4, 0.2, 4.2]) g.at(x, 0, -3.4, 0, () => stall(g, r, FISH, 'blue', null, 'PESCE FRESCO'))
    },
    { gap: 0 }
  )
  // ---- the houses with the cat
  r = own(5)
  {
    const y = -2.72,
      c = [107, 2]
    let home
    const beds = [],
      scenes = {},
      wakes = { x: 92, z: 12, r: 36, speed: 11, again: 13, unless: 'sveglia', sound: 'meow', pop: 'MIAO?', score: 40 }
    w.take(107.5, 6, 9)
    w.stand(c[0], c[1], y, () => {
      const A = style(r, {
          W: 9.4,
          D: 7.6,
          floors: 3,
          bays: 3,
          col: 'ochre',
          roof: 'none',
          bare: true,
          vine: false,
          ground: ['arch', 'arch', 'arch'],
          gh: 3.5,
          balc: [1],
          lean: [0.6, 0.5],
          twist: 0.02,
          taper: -0.05,
          face: 0,
          altana: false
        }),
        B = style(r, {
          W: 7.6,
          D: 7.4,
          floors: 3,
          bays: 3,
          col: 'rose',
          roof: 'none',
          bare: true,
          vine: false,
          ground: ['shop', 'door', 'shop'],
          gh: 3.3,
          fh: 2.95,
          balc: [2],
          lean: [-0.5, 0.5],
          twist: -0.03,
          taper: -0.05,
          face: 0,
          altana: false,
          sign: 'ATTENTI AL GATTO'
        })
      let h
      g.at(-4.8, 0, 0, 0, () => {
        h = house(g, r, { ...A, bare: true })
        looseRoof(w, r, { x: 0.6, y: h.H, w: 9.4, d: 7.2, col: 'ochre', on: h.on, p: { after: 1.95 } })
        beds.push(...h.top)
      })
      g.at(3.9, 0, 0, 0, () => {
        const q = house(g, r, { ...B, bare: true })
        looseRoof(w, r, { x: -0.5, y: q.H, w: 7.6, d: 7, col: 'rose', on: q.on, p: { after: 1.75 } })
        beds.push(q.on)
      })
      const [x, y1, z] = g.xf([0.6, h.H + 0.3, -3.4])
      home = { x, y: y1, z, yaw: y + Math.PI / 2, on: beds, floor: w.ground(x, z) + 0.3 }
    })
    cat(w, { ...NAP, ...home }, 'cat', { home, scenes })
    w.cue('gatto', wakes)
    later.push(() => Object.assign(scenes, plan(w, own('plan'), { home, faro, joint, arch: 12.6 })))
  }
  // ---- the alleys, climbing
  r = own(6)
  const lane = (s0, s1, side, gap, f = {}, sp = {}) =>
    ((r) =>
      row(w, r, s0, s1, side, gap, (i) =>
        i % 6 === 5
          ? { skip: 1.6 }
          : style(r, {
              ...(r.chance(0.36) ? { balc: [1, 2].slice(0, r.int(1, 2)) } : {}),
              ...(r.chance(0.2) ? { loggia: true } : {}),
              floors: r.pick([2, 3, 3, 4, 4]),
              chim: r.chance(0.2) ? 1 : 0,
              ...f,
              ...sp[i]
            })
      ))(own('lane ' + s0 + side))
  const up1 = [
      ...lane(300, 369.4, -1, 2.3, {}, { 0: { floors: 4, W: 6.4, mural: 'GAZZOSA|STORTA|FA BENE' } }),
      ...lane(378.1, 428, -1, 2.3)
    ],
    up2 = [...roofway(w, own('roofs')), ...lane(370, 424, 1, 2.3)],
    on = (L, s) => L.reduce((a, h) => (Math.abs(h.s - s) < Math.abs(a.s - s) ? h : a), L[0] || { s: 0, on: 0 }).on
  overpass(w, r, 354, { sign: 'SENSO UNICO, FORSE', on: on(up1, 354), col: 'ochre' })
  buttress(w, r, 384, 5.8, 'cream', on(up2, 384))
  buttress(w, r, 316, 5.9, 'pink', on(up1, 316))
  overpass(w, r, 414, { sign: 'BUON SENSO: NESSUNO', col: 'rose', on: on(up2, 414), y: 5.6, top: 9.2, t: 2.6 })
  for (const [s, y] of [
    [306, 8.6],
    [331, 7.6],
    [343, 9.2],
    [369, 7.8],
    [396, 7.4],
    [404, 9]
  ])
    acrossWashing(w, r, s, y, on(r.chance(0.5) ? up1 : up2, s))
  // ---- the church square and its fountain
  r = own(7)
  church(w, r, 85, 236, Math.PI + 0.06)
  w.take(85, 249, 15)
  const joint = campanile(w, r, 113, 238, Math.PI - 0.12, [-4.2, 4.6])
  w.take(113, 238, 6)
  fountain(w, r, 91, 189.5)
  w.take(91, 189.5, 5.6)
  row(w, r, 430, 456, 1, 6.5, () => style(r, { floors: 3, balc: [1], ground: ['shop', 'arch', 'shop'], W: 7.6 }))
  row(w, r, 496, 520, 1, 4.6, () => style(r, { floors: r.int(3, 4), balc: [1], ground: ['arch', 'arch', 'arch'], W: 7.8, gh: 3.5 }))
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.5,
      x = 91 + Math.sin(a) * 9.4,
      z = 189.5 + Math.cos(a) * 9.4
    if (i % 3 === 2) at(x, z, a, 1.1, () => bench(g))
    else
      at(x, z, a, 1.7, () =>
        stall(
          g,
          r,
          i % 2 ? ['bloom', 'yellow', 'red', 'white'] : ['bloom', 'orange', 'plum', 'pink'],
          r.pick(['green', 'coral']),
          i ? null : 'FIORI',
          'FIORI'
        )
      )
  }
  for (let i = 0; i < 10; i++) {
    const a = r() * TAU,
      k = r.range(6.4, 11)
    at(91 + Math.sin(a) * k, 189.5 + Math.cos(a) * k, r() * TAU, 0.3, () => (i < 4 ? pot(g, r, 1.1, 'bloom', 7) : gull(g, r, 0.8)))
  }
  for (const [s, x] of [
    [428, 0],
    [447, 0],
    [507, 0]
  ])
    w.onRoad(s, 0, (h, p) => {
      const a = p.w / 2 + 2
      for (const e of [-1, 1])
        g.object({ kind: 'wood', hp: 4, drag: 0.02, name: 'PALO', solid: { w: 0.3, d: 0.3, x: e * a, z: 0, h: 7 } }, () =>
          g.tube(
            [
              [e * a, -0.4, 0],
              [e * a, 7.4, 0]
            ],
            0.09,
            'white',
            { seg: 5, lines: 2 }
          )
        )
      bunting(g, r, [-a, 7.1, 0], [a, 7.1, 0], x, 1)
    })
  for (const [s, gp] of [
    [433, 0.8],
    [438, 1],
    [443, 3.4],
    [447, 1.2],
    [452, 1.4],
    [457, 3],
    [498, 1],
    [503, 0.8],
    [509, 0.8]
  ])
    put(s, 1, gp, 1.7, () => {
      parasol(g, r, r.pick(['red', 'blue', 'orange']))
      table(g, r)
    })
  put(462, 1, 1.4, 1.2, () => board(g, r, '', { arrow: '→', w: 3 }))
  put(486, 1, 1.6, 1.2, () => board(g, r, '', { arrow: '→', w: 3 }))
  // ---- down again: the lane, the covered market, the belvedere
  r = own(8)
  const dn1 = [...lane(520, 561.9, -1, 2.5, { floors: 3 }), ...lane(573.3, 590, -1, 2.5, { floors: 4 })],
    dn2 = lane(516, 549, 1, 2.4)
  buttress(w, r, 531, 5.8, 'ochre', on(dn2, 531))
  acrossWashing(w, r, 540, 7.6, on(dn1, 540))
  acrossWashing(w, r, 556, 7.2, on(dn1, 556))
  // the three short cuts: level floor, front door on one road, back door on the other
  const shop = (k, fn) => {
    const [x, z, a, L, W, y0] = PADS[k],
      X = x - Math.sin(a) * L,
      Z = z - Math.cos(a) * L
    for (let u = -L + 2; u <= L; u += 4) w.take(x + Math.sin(a) * u, z + Math.cos(a) * u, W * 0.8)
    return g.at(X, y0, Z, a + Math.PI, () => fn(L * 2))
  }
  shop(1, (D) => forno(g, r, D))
  shop(0, (D) => {
    const c = ceramiche(g, r, D),
      t = g.xf([0, 0, -D / 2])
    g.at(2.5, 0, -7.6, -0.5, () => {
      const h = elephant(g),
        a = g.xf([0, 2, 0.6])
      w.mover(h, 'trunk', {
        pivot: a,
        p: { n: dir(g, [0, 2, 0.6], [1, 0, 0]) },
        trigger: { x: t[0], z: t[2], r: 13, speed: 9, again: 12, pop: "L'ELEFANTE NON È STATO", score: 60 },
        range: 90
      })
    })
    shave(w, g, 1.5, -c.half - 4.4, { x: t[0], z: t[2], r: 11, speed: 9, again: 12 })
  })
  shop(2, (D) => g.at(0, 0, -2, 0, () => cantiere(g, r, D - 4)))
  {
    const hint = (k, u, v, yaw) => {
      const [x, z, a] = PADS[k]
      w.stand(x + Math.sin(a) * u + Math.cos(a) * v, z + Math.cos(a) * u - Math.sin(a) * v, a + yaw, () => watcher(g, k ? 'fur' : 'iron'))
    }
    hint(1, -10.6, 3.4, 0.2)
    hint(0, -11.9, 3.2, 0.25)
    hint(2, -12.4, 3.4, 0.1)
    w.onRoad(361, -2.4, () => chalk(g, -1))
    w.onRoad(556, 2.6, () => chalk(g, 1))
    w.onRoad(1046, -3, () => chalk(g, -1))
    w.beside(367.4, -1, 1.7, () => elephantSign(g, 5.4), { yaw: 0 })
  }
  put(560, 1, 0.8, 1.2, () => board(g, r, 'SCORCIATOIA\n(NON DITE NIENTE)', { w: 3, h: 1.1 }), { yaw: 0.9 })
  at(31, 115.5, 0.2, 1.9, () => pyramid(g), { gap: 0.8 })
  at(25.4, 121.8, Math.PI + 0.5, 1.8, () => stall(g, r, ['orange', 'yellow', 'red', 'plum'], 'green', 'DUE EURO'), { gap: 0.8 })
  at(37.4, 121.6, Math.PI - 0.5, 1.8, () => stall(g, r, ['bloom', 'yellow', 'red', 'white'], 'coral', 'FIORI', 'FIORI'), { gap: 0.8 })
  for (const [x, z, k] of [
    [28.4, 118.6, 0],
    [34, 119, 1],
    [31.4, 123.6, 2],
    [35.6, 116.4, 3],
    [26.6, 116.6, 1]
  ])
    at(
      x,
      z,
      r() * TAU,
      0.5,
      () => [() => crate(g, r, 'plank', 'melon'), () => pot(g, r, 1.3, 'bloom', 7), () => barrel(g, r), () => amphora(g)][k](),
      { gap: 0.5 }
    )
  at(38, 81.5, 0.12, 3.8, () => moka(w, g, r), { gap: 2 })
  row(w, r, 590.5, 600.5, -1, 3.6, () =>
    style(r, { W: 5.6, floors: 4, D: 6, deep: 5, col: 'coral', roof: 'eave', ground: ['shop', 'door'], balc: [1, 2], altana: true })
  )
  const RING = [
    { W: 5.8, floors: 4, col: 'ochre', roof: 'hip', ground: ['shop', 'shop'], balc: [1, 2] },
    { W: 6.8, floors: 3, col: 'white', roof: 'flat', ground: ['arch', 'arch'], balc: [1], vine: true },
    { W: 5.4, floors: 5, col: 'rose', roof: 'eave', ground: ['shop', 'door'], balc: [2, 3] }
  ]
  row(w, r, 619, 643, -1, 3.6, (i) => style(r, { ...RING[i % 3], D: 6, deep: 5 }))
  for (const q of [598, 607, 616, 625]) put(q, -1, 0.8, 1.1, () => board(g, r, '', { arrow: '←', w: 2.6, h: 1, hp: 2 }))
  for (let q = 590; q < 640; q += 5.2)
    put(q, -1, 4.6, 1.7, () => {
      parasol(g, r, r.pick(['yellow', 'red', 'blue']), 'white', 1.15)
      table(g, r)
    })
  put(632, -1, 1, 1.4, () => board(g, r, 'BELVEDERE\n(GUARDATE LA STRADA)', { w: 3.8, h: 1.1 }), { yaw: -0.5 })
  for (let s = 588; s < 640; s += 3.1)
    put(s, -1, 3.2, 0.9, () => {
      if (((s * 7) | 0) % 5 === 0) return pot(g, r, 1.4, 'bloom', 7)
      g.object({ kind: 'stone', hp: 8, drag: 0.06, name: 'BALAUSTRA', solid: { w: 2.9, d: 0.5, h: 1 } }, () => {
        g.box(0, -0.8, 0, 2.95, 1.05, 0.5, 'stone', { shard: 2, pen: { w: 1.4 } })
        g.box(0, 0.86, 0, 3, 0.2, 0.5, 'white', { shard: 2, pen: { w: 1.7, rank: 0 } })
        for (let i = 0; i < 5; i++)
          g.lathe(
            [
              [0.15, 0.25],
              [0.06, 0.86]
            ],
            'white',
            { x: -1.15 + i * 0.57, seg: 5, rings: [] }
          )
      })
    })
  for (const [s, y] of [
    [596, 9],
    [630, 10.5]
  ])
    put(s, -1, 4, 1.4, () => pine(g, r, y))
  // ---- the town gate, the aqueduct, the farms and the inn
  r = own(9)
  for (const [s, side, o] of [
    [812, 1, { W: 7.4, floors: 2, col: 'pink', roof: 'eave', ground: ['door', 'blank', 'store'], vine: true }],
    [826, 1, { W: 5.4, floors: 3, col: 'ochre', roof: 'hip', ground: ['door', 'blank'] }],
    [866, 1, { W: 8, floors: 2, col: 'white', roof: 'flat', ground: ['arch', 'arch', 'arch'], vine: true, gh: 3.4 }],
    [896, -1, { W: 6, floors: 2, col: 'terra', roof: 'gable', ground: ['store', 'door'] }],
    [918, 1, { W: 7, floors: 3, col: 'lemon', roof: 'eave', ground: ['door', 'blank', 'blank'], balc: [1] }],
    [
      962,
      -1,
      { W: 8.6, floors: 2, col: 'rose', roof: 'eave', ground: ['shop', 'arch', 'arch'], sign: 'DA GINO', gh: 3.3, balc: [1], vine: true }
    ]
  ])
    put(s, side, 2.6, 3.4, () => house(g, r, style(r, o)))
  put(724, 1, 0.9, 0.6, () => autovelox(w, g, { ...spotOn(w, 712), r: 13, speed: 14, again: 8 }))
  put(902, 1, 5.5, 3, () => mill(w, g, r), { yaw: -0.95 })
  put(1043, 1, 1, 2, () => jury(w, g, { ...spotOn(w, 1010), r: 11, speed: 18, again: 9 }), { yaw: -0.95 })
  gate(w, r, 792)
  aqueduct(w, r, [-161, 270], [-159, 126], 26)
  for (let i = 0; i < 12; i++) {
    const x = -196 + (i % 4) * 11,
      z = 176 - ((i / 4) | 0) * 9
    at(x, z, Math.PI / 2 + 0.3, 3.2, () =>
      g.object({ kind: 'foliage', hp: 4, drag: 0.05, name: 'VIGNA', solid: { w: 8, d: 1, h: 1.6 } }, () => {
        for (let k = 0; k < 4; k++) g.line([-3.6 + k * 2.4, -0.3, 0], [-3.6 + k * 2.4, 1.9, 0], { w: 2, rank: 1 })
        g.material('foliage', () => {
          for (const q of [-2, 2]) g.blob(q, 1, 0, 2.3, 0.8, 0.6, q > 0 ? 'leaf' : 'leaf2', { seg: 7, leaves: 8, curl: 0.35, rough: 0.5 })
        })
      })
    )
  }
  // ---- up to the top
  r = own(10)
  const u3 = lane(642, 716, -1, 2.6)
  for (const [s, y] of [
    [660, 7.4],
    [689, 8.2],
    [702, 7.4]
  ])
    acrossWashing(w, r, s, y, on(u3, s))
  const wall = (s0, s1, side, gap, h, c = 'stone') =>
    w.every(s0, s1, 3.4, (s, i) => {
      if (i % 7 === 6) return
      put(s, side, gap, 0.5, () =>
        g.object({ kind: 'stone', hp: 9, drag: 0.08, name: 'MURETTO', solid: { w: 3.4, d: 0.6, h } }, () => {
          g.box(0, -0.8, 0, 3.5, h + 0.8 + r.range(-0.08, 0.1), 0.6, c, { shard: 1.9, top: 'cream2', pen: { w: 1.7, rank: 0, dbl: 0.3 } })
          for (let k = 0; k < 4; k++) {
            const x = r.range(-1.6, 1),
              y = r.range(0.1, h - 0.15)
            g.path(
              [
                [x, y, 0.32],
                [x + r.range(0.3, 0.6), y + 0.02, 0.32],
                [x + r.range(0.3, 0.6), y + 0.2, 0.32]
              ],
              { rank: 2, w: 1 }
            )
          }
        })
      )
    })
  wall(656, 716, 1, 1.4, 1.1, 'pink')
  for (let q = 658; q < 716; q += 5.8)
    put(q, 1, 2.8, 1.2, () => citrus(g, r, r.range(3, 4), false, ((q * 10) | 0) % 2 ? 'orange' : 'yellow', true))
  wall(716, 800, 1, 1.8, 1.3)
  wall(722, 830, -1, 1.8, 0.7, 'cream2')
  wall(800, 960, 1, 2, 1.2)
  wall(836, 968, -1, 2, 0.8)
  wall(1012, 1078, 1, 3, 0.8)
  for (let s = 716; s < 975; s += r.range(4, 6.5)) {
    const k = r()
    put(s, 1, 3, 1.2, () =>
      k < 0.5 ? cypress(g, r, r.range(7, 13)) : k < 0.8 ? olive(g, r, r.range(3.4, 5)) : bush(g, r, 1.5, 'bloom', 7)
    )
  }
  for (let s = 722; s < 975; s += r.range(5, 8.4)) {
    const k = r()
    put(s, -1, 2.8, 1.2, () =>
      k < 0.45
        ? citrus(g, r, r.range(2.6, 3.6), false, k < 0.15 ? 'orange' : 'yellow', true)
        : k < 0.7
          ? agave(g, r, 1.2)
          : k < 0.85
            ? bush(g, r, 1.2, 'bloom', 7)
            : amphora(g)
    )
  }
  for (const [s, sd] of [
    [742, -1],
    [792, -1],
    [878, 1],
    [932, -1],
    [1018, 1],
    [1031, 1],
    [1046, 1],
    [1036, -1]
  ])
    put(s, sd, 3.4, 1.6, () => pine(g, r, r.range(9, 13)))
  // vines over the road
  for (const s of [838, 846, 854])
    w.onRoad(s, 0, (q, p) => {
      const a = p.w / 2 + 2.4
      g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'PERGOLA', detail: 0 }, () => {
        for (const e of [-1, 1]) g.box(e * a, -0.6, 0, 0.35, 6.3, 0.35, 'wood', { shard: 3, pen: { w: 1.7, rank: 0, dbl: 0.4 } })
        g.box(0, 5.6, 0, 2 * a + 1.2, 0.3, 0.3, 'wood', { shard: 4, pen: { w: 1.8, rank: 0 } })
        for (let i = 0; i < 7; i++) g.line([-a + (i * 2 * a) / 6, 5.95, -4], [-a + (i * 2 * a) / 6, 5.95, 4], { w: 2, rank: 1 })
      })
      g.object({ kind: 'foliage', hp: Infinity, solid: false, name: 'VITE', detail: 0 }, () => {
        g.material('foliage', () => {
          for (let i = 0; i < 5; i++)
            g.blob(-a + ((i + 0.5) * 2 * a) / 5, 6.15, r.range(-1.4, 1.4), a * 0.28, 0.5, 2.4, i % 2 ? 'leaf' : 'leaf2', {
              seg: 7,
              leaves: 9,
              curl: 0.4,
              rough: 0.5
            })
        })
        for (let i = 0; i < 7; i++) {
          const x = r.range(-a, a),
            z = r.range(-2, 2)
          g.lathe(
            [
              [0.02, 4.75],
              [0.17, 5.15],
              [0.2, 5.45],
              [0, 5.65]
            ],
            'plum',
            { x, z, seg: 5, lines: false }
          )
        }
      })
    })
  // ---- the jump
  r = own(11)
  put(984, 1, 1, 1.2, () => board(g, r, 'SALTO!', { w: 3.4, h: 1.2, col: 1 }), { yaw: -0.9 })
  put(984, -1, 1, 1.2, () => board(g, r, 'SALTO!', { w: 3.4, h: 1.2, col: 1 }), { yaw: 0.9 })
  put(1018, -1, 1.6, 1.2, () => board(g, r, 'BENVENUTI\nA TERRA', { w: 3, h: 1.2 }), { yaw: 0.8 })
  w.onRoad(989, 0, (q, p) => {
    const a = p.w / 2 + 2
    bunting(g, r, [-a, 7, 0], [a, 7, 0], 0, 1)
    for (const e of [-1, 1])
      g.object({ kind: 'wood', hp: 5, name: 'PALO', solid: { w: 0.3, d: 0.3, x: e * a, z: 0, h: 7 } }, () =>
        g.tube(
          [
            [e * a, -0.5, 0],
            [e * a, 7.2, 0]
          ],
          0.1,
          'wood',
          { seg: 5, lines: 2 }
        )
      )
  })
  for (let s = 978; s < 1080; s += r.range(4, 7)) {
    const k = r()
    put(s, -1, 1.4, 1, () =>
      k < 0.4 ? citrus(g, r, r.range(2.4, 3.4)) : k < 0.6 ? barrel(g, r) : k < 0.8 ? agave(g, r) : crate(g, r, 'plank', 'yellow')
    )
  }
  for (let s = 984; s < 1032; s += 2.6)
    for (const q of [-1, 1])
      if (r.chance(0.8))
        put(
          s,
          q,
          0.7,
          0.75,
          () =>
            g.object({ kind: 'paper', hp: 1.5, drag: 0.02, toss: true, name: 'BALLA DI FIENO', solid: { w: 1.5, d: 1.1, h: 1.1 } }, () => {
              g.at({ y: 0.58, roll: Math.PI / 2 }, () =>
                g.lathe(
                  [
                    [0, -0.7],
                    [0.58, -0.7],
                    [0.58, 0.7],
                    [0, 0.7]
                  ],
                  'yellow',
                  { seg: 9, rings: [1, 2], pen: { w: 1.5 } }
                )
              )
              for (const e of [-0.72, 0.72])
                g.path(
                  [...Array(9).keys()].map((i) => [e, 0.58 + Math.sin(i * 0.9) * 0.06 * i, Math.cos(i * 0.9) * 0.06 * i]),
                  { w: 1.1 }
                )
            }),
          { yaw: r.range(-0.4, 0.4) }
        )
  // ---- the beach and the boatyard
  r = own(12)
  {
    const c = [-222.5, 11.5]
    if (at(...c, 0.4, 3.4, () => sandcastle(g), { gap: 1.5 })) w.nib(c[0], c[1])
  }
  put(1062, 1, 1, 1.9, () => board(g, r, 'BAGNI STORTI\nSI AFFITTA TUTTO', { w: 4.6, h: 1.7, c: 'sky' }), { yaw: -0.7 })
  for (let i = 0; i < 9; i++)
    put(1069 + i * 8.2, 1, 0.8, 1.5, () => {
      parasol(g, r, ['red', 'blue', 'yellow', 'green'][i % 4], 'white', 1.15)
      g.at(0.9, 0, 0.2, 0.5, () => deckchair(g, r))
    })
  put(1126, 1, 4.4, 2, () => gelato(g), { yaw: -0.8 })
  put(1139, 1, 2.4, 0.9, () => palm(g, r, 8.5))
  for (const [s, h] of [
    [1024, 7.2],
    [1086, 7.4],
    [1122, 7.6]
  ])
    w.onRoad(s, 0, (q, p) => {
      const a = p.w / 2 + 2
      for (const e of [-1, 1])
        g.object({ kind: 'wood', hp: 4, drag: 0.02, name: 'PALO', solid: { w: 0.3, d: 0.3, x: e * a, z: 0, h } }, () =>
          g.tube(
            [
              [e * a, -0.6, 0],
              [e * a * 1.02, h + 0.3, 0]
            ],
            0.09,
            'white',
            { seg: 5, lines: 2 }
          )
        )
      bunting(g, r, [-a, h, 0], [a, h, 0], 0, 1)
    })
  const CAB = ['red', 'blue', 'yellow', 'green', 'orange', 'blue', 'coral']
  for (let i = 0; i < 7; i++) put(1080 + i * 3.6, 1, 4.2, 1.2, () => cabin(g, r, CAB[i]))
  for (let i = 0; i < 26; i++) {
    const x = -246 + (i % 9) * 8.6 + r.range(-1, 1),
      z = 40 - ((i / 9) | 0) * 13 - (i % 9) * 6.4 + r.range(-1, 1),
      c = shore(x, z)
    if (c < 4 || x > -156) continue
    at(
      x,
      z,
      r.range(-0.3, 0.3),
      1.6,
      () => {
        parasol(g, r, i % 3 ? 'red' : i % 2 ? 'blue' : 'yellow', 'white', 1.05)
        g.at(0.9, 0, -0.4, Math.PI + 0.3, () => deckchair(g, r))
        if (r.chance(0.6)) g.at(-1, 0, -0.2, Math.PI - 0.2, () => deckchair(g, r))
      },
      { gap: 1 }
    )
  }
  for (const [x, z, a, L] of [
    [-195, 58, 0.8, 7.4],
    [-176, 41, 0.9, 6.6],
    [-170.5, 33, 0.75, 6]
  ])
    at(x, z, a, 2.6, () => boat(g, r, L, { dry: true, mast: L > 7 }), { gap: 1 })
  for (const [x, z] of [
    [-201, 62],
    [-184, 51],
    [-165, 26],
    [-181, 23],
    [-188, 28.5]
  ])
    at(x, z, r() * 3, 1, () => r.pick([potsPile, netRack])(g, r), { gap: 1.4 })
  {
    const j = w.road.at(1007.5, 0, {})
    w.nib(j.x, j.z, 11.3)
    w.nib(38, 81.5, w.ground(38, 81.5) + 1.3)
  }
  {
    const x = -160.2,
      z = 198.3
    w.stand(x + 1.35, z, Math.PI / 2, () => shower(w, g, 0, 8.6, 8.6))
    w.nib(x - 2.4, z, w.ground(x - 2.4, z) + 1.3)
    at(x + 2.6, z + 0.7, 1.2, 0, () =>
      g.object({ kind: 'cloth', hp: 1, name: 'LA DOCCIA', solid: { w: 0.6, d: 0.6, h: 1.7 } }, () =>
        doll(g, { top: 'sky', skirt: 'sky', arms: 2, hat: 'scarf', hatCol: 'yellow' })
      )
    )
  }
  w.nib(86.2, 253.5, w.ground(86, 253) + 1.5)
  w.stand(86.2, 256.2, Math.PI + 0.06, () => {
    g.object({ kind: 'stone', hp: 5, drag: 0.06, name: 'ALTARE', score: 100, solid: { w: 3.4, d: 1.2, h: 1.4 } }, () => {
      g.box(0, 0, 0, 3.4, 1.15, 1.2, 'white', { shard: 1.3, pen: { w: 1.9, rank: 0 } })
      rect(g, -1.4, 0.55, 1.4, 1.17, 0.63, 'red')
      for (const x of [-1.2, -0.7, 0.7, 1.2]) {
        g.lathe(
          [
            [0.07, 1.15],
            [0.06, 1.8],
            [0, 1.82]
          ],
          'cream',
          { x, seg: 5, lines: false }
        )
        g.line([x, 1.84, 0], [x, 1.98, 0], { color: 3, w: 6, rank: 0, over: 0 })
      }
    })
  })
  for (let k = 0; k < 6; k++)
    w.stand(86.2 + (k % 2 ? 2.6 : -2.6), 243.4 + ((k / 2) | 0) * 2.5, Math.PI, () =>
      g.object({ kind: 'wood', hp: 2, drag: 0.015, name: 'PANCA', solid: { w: 3.6, d: 0.7, h: 1 } }, () => {
        g.box(0, 0.4, 0, 3.6, 0.1, 0.55, 'wood', { shard: 1.8, pen: { w: 1.5 } })
        g.box(0, 0.5, 0.25, 3.6, 0.6, 0.1, 'wood', { shard: 1.8, pen: { w: 1.5 } })
      })
    )
  // ---- terraces of the town: the quiet houses behind, gardens in between
  r = own(13)
  const cols = ['cream', 'ochre', 'rose', 'pink', 'white', 'coral', 'lemon', 'terra', 'sky']
  for (const [z, x0, x1] of [
    [29, -146, 66],
    [46, -160, 72],
    [63, -176, 74],
    [80, -180, 76],
    [97, -186, 4]
  ])
    for (let x = x0 + r() * 6; x < x1; x += r.range(11, 16)) {
      if (x < -90 && z > 70 && r.chance(0.5)) continue
      const W = r.range(5, 8),
        D = r.range(5, 7),
        zz = z + r.range(-2, 2)
      if ((x < -124 && z < 60) || (z === 46 && r.chance(0.5)) || !w.claim(x, zz + D / 2, 4.2, 3)) continue
      w.stand(
        x,
        zz,
        Math.PI + r.range(-0.2, 0.2),
        () => shack(g, r, W, r.pick([5.4, 6, 8.4, 9]), D, r.pick(cols), !(x > 8 && z > 58) && !(x < -118) && !(z > 90 && x > -60)),
        { sink: 0.3 }
      )
    }
  for (let i = 0; i < 22; i++) {
    const x = r.range(128, 236),
      z = r.range(6, 178),
      W = r.range(5.5, 9)
    if (shore(x, z) < 9 || !w.claim(x, z, 5, 3)) continue
    w.stand(
      x,
      z,
      -2.5 + r.range(-0.4, 0.4),
      () => shack(g, r, W, r.pick([6, 6, 9, 11.5]), r.range(5.5, 7.5), r.pick(cols), x > 150 && z > 84),
      { sink: 0.5 }
    )
  }
  for (let i = 0; i < 80; i++) {
    const x = r.range(-240, 236),
      z = r.range(20, 292),
      k = r()
    if (shore(x, z) < 6 || !w.claim(x, z, k < 0.5 ? 1.6 : 2.4, 3.5)) continue
    w.stand(x, z, r() * 6, () =>
      k < 0.34
        ? cypress(g, r, r.range(6, 12))
        : k < 0.5
          ? olive(g, r, r.range(3.4, 5))
          : k < 0.72
            ? citrus(g, r, r.range(2.6, 3.6))
            : k < 0.9
              ? bush(g, r, r.range(1, 1.8), r.chance(0.3) ? 'bloom' : 'leaf')
              : pine(g, r, r.range(8, 12))
    )
  }
  for (let l = 0; l < 13; l++) {
    const y = 19.5 + l * 2.5
    let p = [],
      z0 = 0
    const end = () => {
      if (p.length > 2) g.path(p, { w: 1.5, rank: l % 3 ? 1 : 0, over: 0, dbl: 0.5 })
      p = []
    }
    for (let x = -226 + r() * 9; x < 244; x += 6) {
      let z = 0
      if (z0) for (let q = -9; q <= 9 && !z; q += 1.5) if (w.ground(x, z0 + q) < y && w.ground(x, z0 + q + 1.5) >= y) z = z0 + q
      if (!z && !z0) for (let q = 228; q < 312 && !z; q += 2) if (w.ground(x, q) < y && w.ground(x, q + 2) >= y) z = q
      if (!z || r.chance(0.09)) {
        end()
        z0 = 0
        continue
      }
      p.push([x, y + 0.12, z + 0.6])
      z0 = z
      if (r.chance(0.35)) g.line([x + 2, y + 0.15, z + 0.6], [x + 2.1, y - 0.8, z - 0.6], { w: 1, rank: 1 })
    }
    end()
  }
  // ---- everything that moves by itself, or because of you
  r = own(14)
  whale(w, -20, -54)
  sail(w, -30, -92, 1.5, 150, 'red')
  sail(w, 60, -58, 1, 95, 'orange')
  telecaffe(w, [34.5, w.ground(38, 81.5) + 9.4, 81], [73.6, 10.6, -9.5])
  sister(w, 91, 189.5, 6.9)
  football(w, [89, -11.5], [99, -2.4], [82, 24], { ...spotOn(w, 232), r: 15, speed: 12, again: 11, pop: 'GOL!', score: 30 })
  domino(w, r, 522)
  dog(w, track(w, 124, 192, 3, -10.7), 3, { ...spotOn(w, 100), r: 14, speed: 9, again: 12, sound: 'woof', pop: 'BAU!', score: 15 })
  runaway(
    w,
    track(w, 822, 1066, 3, (k, s) => -(w.road.at(s, 0, {}).w / 2 - 1.9 - Math.sin(k * 13) * 0.7)),
    3,
    { ...spotOn(w, 742), r: 14, speed: 9, again: 30 },
    1001 - 822
  )
  w.stand(86, 231.4, Math.PI, () => hats(w, g, { ...spotOn(w, 442), r: 16, speed: 7, again: 9 }))
  for (const [i, s] of [1096, 1105, 1114].entries())
    put(s, 1, 1.2, 1, () => {
      const f = dir(g, [0, 0, 0], [0, 0, -1])
      flyaway(
        w,
        g,
        r,
        [f[0] * (26 + i * 5), f[2] * (26 + i * 5), -2.6],
        9 + i * 2,
        i * 0.28,
        { ...spotOn(w, 1072), r: 15, speed: 12, again: 14, ...(i ? {} : { pop: 'OMBRELLONI!', score: 30, sound: 'cloth' }) },
        ['red', 'blue', 'green'][i]
      )
    })
  diver(w, -171, -17, 0, 15, { ...spotOn(w, 1122), r: 15, speed: 9, again: 9 })
  w.onRoad(684, 0, () => piano(w, g, -4.4, 7.6, 4.1, { ...spotOn(w, 652), r: 13, speed: 9, again: 13 }))
  w.onRoad(337, 0, (q, p) => {
    const a = p.w / 2 + 2.4
    g.path(
      [...Array(9).keys()].map((i) => [-a + (i * a) / 4, 8.1 - 0.5 * Math.sin((i / 8) * Math.PI), 0]),
      { w: 1.6, rank: 0, over: 0 }
    )
  })
  mutandoni(w, 337, 7.55, 391, { ...spotOn(w, 316), r: 10, speed: 13, again: 16 })
  at(-196, 196, 0.4, 1, () => goat(g))
  jumpingGoat(
    w,
    track(w, 922, 952, 2, (k) => 9.8 + 7 * k * k + 1.4 * Math.sin(k * 14)),
    2,
    { ...spotOn(w, 902), r: 13, speed: 9, again: 12, pop: 'BEEE!', score: 15 }
  )
  // birds
  w.flock({ kind: 'pigeon', x: 100, z: 209, r: 6.5, n: 20, scare: 15, up: 8, wide: 13 })
  w.flock({ kind: 'pigeon', x: 31, z: 117, r: 4.5, n: 9, scare: 13 })
  w.flock({ kind: 'gull', roost: masts, x: 0, z: -20, n: 9, scare: 15, up: 9, wide: 24 })
  {
    const q = quay.filter((h, i) => i % 5 === 2).flatMap((h) => h.ridge)
    w.flock({ kind: 'gull', roost: q, x: 0, z: 16, n: q.length, scare: 12, up: 8, wide: 20 })
  }
  w.flock({ kind: 'gull', x: -58, z: -11.6, r: 3.6, n: 5, scare: 16, up: 11, wide: 22 })
  w.flock({ kind: 'gull', x: 44, z: -11.5, r: 3, n: 5, scare: 16, up: 12, wide: 20 })
  w.flock({ kind: 'gull', x: -20, z: -34, y: 13, n: 7, flying: true, wide: 26 })
  w.flock({ kind: 'gull', x: -205, z: 26, y: 14, n: 5, flying: true, wide: 24 })
  {
    const p = w.road.at(354, 0, {})
    w.flock({ kind: 'swallow', x: p.x, z: p.z, y: p.y + 4.2, n: 8, flying: true, wide: 15 })
  }
  w.flock({ kind: 'swallow', x: 108, z: 226, y: 33, n: 7, flying: true, wide: 17 })
  // ---- fields: furrows and vines, only lines, for the hill road and for the page seen from above
  for (const [x, z, a, W, D, gap] of [
    [-172, 128, 0.35, 46, 30, 2.6],
    [-150, 178, 1.2, 34, 30, 2.4],
    [-76, 150, 0.5, 44, 34, 3.2],
    [-88, 118, 1.35, 30, 36, 2.6],
    [-50, 176, -0.5, 36, 26, 2.8]
  ])
    for (let k = -W / 2; k <= W / 2; k += gap * r.range(0.85, 1.15)) {
      const c = Math.cos(a),
        q = Math.sin(a),
        p = []
      const L = D * r.range(0.82, 1.05)
      for (let u = -L / 2; u <= L / 2 + 0.1; u += L / 5) {
        const px = x + k * c + u * q,
          pz = z - k * q + u * c
        if (w.offRoad(px, pz) < 5) continue
        p.push([px + r.range(-0.2, 0.2), w.ground(px, pz) + 0.1, pz])
      }
      if (p.length > 2) g.path(p, { w: 1.5, rank: 0, over: 0, wob: 1.4 })
      if (((k * 10) | 0) % 3 === 0) for (const e of p) g.line(e, [e[0] + 0.1, e[1] + 0.9, e[2]], { w: 1.6, rank: 1 })
    }
  // one was ploughed by somebody who had seen the cat; it makes sense from the air
  {
    const at = (u, v) => [-124 - v, w.ground(-124 - v, 146 + u) + 0.12, 146 + u], // on the finished drawing the way the race starts is up
      furrow = (P, o = {}) => {
        for (const q of [0, 1.1])
          g.path(
            P.map(([u, v], i) => at(u + q * (i % 2 ? 0.5 : 0.6), v + q)),
            { w: 2.2, rank: 0, over: 0, wob: 1.4, ...o }
          )
      },
      arc = (x, z, a, b, t0, t1, n) =>
        [...Array(n + 1).keys()].map((i) => {
          const t = t0 + ((t1 - t0) * i) / n
          return [x + Math.cos(t) * a, z + Math.sin(t) * b]
        })
    furrow(arc(0, 3, 19, 15, -0.75, Math.PI + 0.75, 20))
    for (const q of [-1, 1]) {
      furrow([
        [q * 14, -7.5],
        [q * 15.5, -20],
        [q * 5, -11.6]
      ])
      furrow(arc(q * 7.4, 0, 3.6, 3.4, 0, TAU, 10))
      furrow(arc(q * 7.4, 0, 1.1, 2.4, 0, TAU, 6))
      furrow(arc(q * 2.6, 8, 2.6, 2.6, 0, Math.PI, 6))
      for (const k of [0, 1, 2])
        furrow([
          [q * 8, 7 + k * 1.8],
          [q * 24, 4.5 + k * 4.4]
        ])
    }
    furrow([
      [-5, -11.6],
      [5, -11.6]
    ])
    for (const k of [-1, 0, 1])
      furrow([
        [k * 3.2, -11],
        [k * 2.6, -5.5]
      ])
    furrow([
      [-1.6, 5.4],
      [1.6, 5.4],
      [0, 7.8],
      [-1.6, 5.4]
    ])
  }
  // ---- far away
  r = own(15)
  g.far(() => {
    g.object({ kind: 'water', hp: Infinity, solid: false }, () => {
      const y = SEA - 0.12,
        F = (x0, z0, x1, z1) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 'blue', { shard: 200, tone: 0.1 })
      F(-1000, -1000, 1000, w.z0 + 0.5)
      F(-1000, w.z0, w.x0 + 0.5, 700)
      F(w.x1 - 0.5, w.z0, 1000, 30)
    })
    for (const [x, z, k, c] of [
      [-330, -420, 1, 'sage'],
      [420, -330, 1.3, 'slate']
    ])
      g.object({ kind: 'stone', hp: Infinity, solid: false }, () => {
        g.blob(x, SEA, z, 90 * k, 38 * k, 40 * k, c, { seg: 14, rough: 0.5, tone: -0.1 })
        g.blob(x + 60 * k, SEA, z, 50 * k, 18 * k, 30 * k, c, { seg: 10, rough: 0.5 })
        g.box(x - 8 * k, SEA + 30 * k, z, 14 * k, 18 * k, 12 * k, 'pink', { shard: 30, pen: { w: 1.4, rank: 0 } })
        g.box(x + 6 * k, SEA + 28 * k, z, 9 * k, 11 * k, 12 * k, 'cream', { shard: 30, pen: { w: 1.4, rank: 0 } })
      })
    for (const [x, z, k] of [
      [-190, -240, 1],
      [-60, -300, 1.2],
      [60, -230, 0.8],
      [250, -210, 1.1],
      [-300, -160, 0.9]
    ])
      g.object({ kind: 'cloth', hp: Infinity, solid: false }, () =>
        g.at(x, SEA, z, r.range(-0.6, 0.6), () => {
          g.face(
            [
              [0.6, 2.4 * k, 0],
              [7 * k, 2.6 * k, 0],
              [0.6, 16 * k, 0]
            ],
            'white',
            { both: true, shard: 40 }
          )
          g.face(
            [
              [-0.4, 3 * k, 0],
              [-0.4, 14 * k, 0],
              [-5 * k, 3 * k, 0]
            ],
            r.pick(['red', 'orange', 'cream']),
            { both: true, shard: 40 }
          )
          g.path(
            [
              [-6 * k, 1.8 * k, 0],
              [-5 * k, 0, 0],
              [6 * k, 0, 0],
              [7.5 * k, 2 * k, 0],
              [-6 * k, 1.8 * k, 0]
            ],
            { w: 2, rank: 0 }
          )
          g.path(
            [
              [0.6, 2.4 * k, 0],
              [7 * k, 2.6 * k, 0],
              [0.6, 16 * k, 0],
              [0.4, 1.8 * k, 0]
            ],
            { w: 1.8, rank: 0 }
          )
        })
      )
  })
  for (let i = 0; i < 5; i++) put(r.range(20, 220), -1, 0.6, 0.3, () => kitty(g, r))
  // ---- loose things on the road itself, off the racing line
  r = own(16)
  for (const [s, d, f] of [
    [118, 6.6, () => crate(g, r, 'plank', 'orange')],
    [131, -6.8, () => barrel(g, r)],
    [152, 6.9, () => crate(g, r, 'sky', 'fish')],
    [171, -6.7, () => crate(g, r, 'plank', 'yellow')],
    [199, 6.8, () => barrel(g, r, 'plank')],
    [236, -7, () => chair(g, r)],
    [262, -7.4, () => pot(g, r, 1.2, 'bloom', 7)],
    [321, 5.2, () => crate(g, r, 'plank', 'red')],
    [337, -5.2, () => pot(g, r, 1.2)],
    [364, 5.4, () => barrel(g, r)],
    [388, -5.3, () => chair(g, r)],
    [402, 5.2, () => crate(g, r, 'plank', 'melon')],
    [528, 5.6, () => pot(g, r, 1.2, 'bloom', 7)],
    [553, 6, () => crate(g, r, 'plank', 'melon')],
    [558, 5.4, () => crate(g, r, 'plank', 'orange')],
    [684, -5.6, () => barrel(g, r)],
    [700, 5.4, () => chair(g, r)],
    [833, 6, () => crate(g, r, 'plank', 'plum')],
    [871, -6, () => cone(g)],
    [874, -5.4, () => cone(g)],
    [946, -6, () => chair(g, r)],
    [1052, 6.4, () => cone(g)],
    [1096, -7, () => crate(g, r, 'sky', 'fish')]
  ])
    w.onRoad(s, d, f, { yaw: r() * 6 })
  for (const f of later) f()
  // ---- edges of the world
  r = own(17)
  w.wall({ x: -253, z: 170, w: 2, d: 190, yaw: 0 })
  w.wall({ x: -262, z: 30, w: 2, d: 120, yaw: 0 })
  w.wall({ x: -206, z: -42, w: 112, d: 2, yaw: 0 })
  w.wall({ x: 118, z: -10, w: 60, d: 2, yaw: -0.4 })
  w.wall({ x: -150, z: -29, w: 2, d: 26 })
  w.wall({ x: -34, z: 304, w: 560, d: 2 })
  w.wall({ x: 244, z: 100, w: 2, d: 420 })
  people(w, r, w.map.show)
  // ---- views
  r = own(18)
  w.spot('hero', [-103, 4.4, -9.5], [30, 9.5, 9], 52)
  w.spot('menu', [-31, 3.1, 7.2], [60, 11.5, -12], 50)
  w.spot('mare', [-8, 6.5, -58], [34, 10, 30], 50)
  w.spot('gatto', [66, 6, -21], [106, 11.5, 6], 46)
  w.spot('vicolo', [101.5, 5.6, 64], [92, 10.5, 110], 56)
  w.spot('piazza', [114, 16.6, 164], [94, 24.5, 224], 58)
  w.spot('porta', [-6, 19.6, 193], [-74, 21, 224], 50)
  w.spot('salto', [-216.5, 12.6, 156], [-220, 8.6, 100], 56)
  w.spot('spiaggia', [-226, 5.4, 36], [-168, 5.5, -16], 54)
}
