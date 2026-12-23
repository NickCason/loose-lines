// The scale figures of Porto Storto, in small stories. Colours are clothes; everybody is a doodle.
import { drawFigure } from '../../people/figures.js'
const W = 0xfaf6ec,
  K = 0x34323f
export const FIGURES = {
  fisher: { name: 'PESCATORE', top: 0xf0e6cf, legs: 0x3f6f9f, hat: 'beret', hatCol: 0x2f4f86, beard: 0xe9e4da, build: 1.25 },
  netter: { name: 'PESCATORE', top: 0x3f7fb5, legs: 0x6a5c4c, hat: 'cap', hatCol: 0xd2442f, beard: 0x8a7462, build: 1.1 },
  monger: {
    name: 'PESCIVENDOLO',
    top: W,
    legs: 0x4c4b5e,
    apron: 0x7fb0cf,
    hat: 'cap',
    hatCol: 0x3f7fb5,
    hold: 'fish',
    holdCol: 0x9fb9cc,
    build: 1.5
  },
  nonna: { name: 'NONNA', top: 0x6a5a86, skirt: 0x57506e, hat: 'scarf', hatCol: 0x45405c, hold: 'broom', holdCol: 0xe0b65c, build: 1.35 },
  comare: { name: 'COMARE', top: 0xd98a5e, skirt: 0x8f5a4a, hat: 'scarf', hatCol: 0xe99c8c, bag: 0xc99a68, build: 1.3 },
  signora: { name: 'SIGNORA', top: 0xdb4f92, skirt: 0xf2bfae, hat: 'straw', hatCol: 0xf4da84, bag: 0x3f7fb5 },
  dama: { name: 'SIGNORA', top: 0x4a8f74, skirt: 0xb9c79a, hat: 'straw', hatCol: 0xfaf0d0 },
  nun: { name: 'SUORA', top: K, skirt: K, hat: 'hood', hatCol: 0x2c2a36, scarf: W, build: 1.15 },
  priest: { name: 'DON GINO', top: 0x3a3646, skirt: 0x3a3646, hat: 'straw', hatCol: 0x2c2a36, build: 1.45 },
  bride: { name: 'SPOSA', top: W, skirt: W, hat: 'scarf', hatCol: 0xfffdf6, hold: 'balloon', holdCol: 0xdb4f92 },
  groom: { name: 'SPOSO', top: 0x3b4260, legs: 0x3b4260, hat: 'top', hatCol: 0x2f3348, sash: 0xd2442f },
  guest: { name: 'INVITATO', top: 0xa9b588, legs: 0x5b6478, hat: 'top', hatCol: 0x6d6a80, build: 1.2 },
  waiter: { name: 'CAMERIERE', top: W, legs: K, apron: 0x3b3848, hold: 'tray', holdCol: 0xd8dde0 },
  vigile: { name: 'VIGILE', top: W, legs: 0x2f4f86, hat: 'hard', hatCol: W, sash: 0x2f4f86, hold: 'flag', holdCol: 0xd2442f },
  painter: { name: 'PITTORE', top: 0x5fa3cc, legs: 0xc9b48c, hat: 'beret', hatCol: 0xd2442f, beard: 0x5a4638, hold: 'easel' },
  tourist: { name: 'TURISTA', top: 0xf6cd3c, legs: 0xb9a98c, shorts: true, hat: 'straw', bag: 0xd2442f, hold: 'phone', build: 1.2 },
  fotografo: { name: 'FOTOGRAFO', top: 0xb9c79a, legs: 0x6b6358, hat: 'cap', hatCol: 0x7a8f6a, hold: 'camera' },
  kid: { name: 'MONELLO', top: 0xd2442f, legs: 0x3f7fb5, shorts: true, sleeves: false },
  kid2: { name: 'MONELLA', top: 0xf6cd3c, skirt: 0xf6cd3c, sleeves: false, hold: 'balloon', holdCol: 0x3f7fb5 },
  umarell: { name: 'UMARELL', top: 0xc9b99a, legs: 0x7a7488, hat: 'cap', hatCol: 0x9a917c, hair: 0xf0ece2, hold: 'cane', build: 1.2 },
  worker: { name: 'OPERAIO', top: 0xee8b34, legs: 0x4c5a78, hat: 'hard', hatCol: 0xf6cd3c, hold: 'wrench', build: 1.3 },
  tifoso: { name: 'TIFOSO', top: 0xd2442f, legs: 0x55586b, scarf: 0xf6cd3c, hold: 'flag', holdCol: 0xf6cd3c },
  tifosa: { name: 'TIFOSA', top: 0x3f7fb5, skirt: 0x2f4f86, scarf: W, hold: 'flag', holdCol: 0x4a8f74 },
  chef: { name: 'GINO', top: W, legs: 0x8a8496, hat: 'chef', hatCol: W, apron: W, beard: 0x4a3a34, build: 1.6 },
  farmer: { name: 'CONTADINO', top: 0xb9c79a, legs: 0x6f7f9a, hat: 'straw', hatCol: 0xe2c27a, build: 1.2, bag: 0xc99a68 },
  bather: { name: 'BAGNANTE', top: 0x3f7fb5, legs: 0xe8bd97, sleeves: false, shorts: true, hat: 'straw', hatCol: 0xf4da84, build: 1.35 },
  bather2: { name: 'BAGNANTE', top: 0xdb4f92, legs: 0xe8bd97, sleeves: false, shorts: true },
  bagnino: { name: 'BAGNINO', top: 0xd2442f, legs: 0xd2442f, shorts: true, sleeves: false, hat: 'cap', hatCol: W },
  barbiere: { name: 'BARBIERE', top: 0xfbf7ec, legs: 0x3b3848, apron: 0xa8cbdc, hair: 0x2c2833, beard: 0x2c2833, build: 1.2 },
  fornaio: {
    name: 'FORNAIO',
    top: 0xfbf7ec,
    legs: 0x8a8496,
    apron: 0xf7e8c6,
    hat: 'chef',
    hatCol: 0xfbf7ec,
    build: 1.5,
    hold: 'broom',
    holdCol: 0xc99a68
  },
  stroller: { name: 'PASSANTE', top: 0xc87f5a, legs: 0x5b6478 }
}
/** show: draw them into the sheet as well (only for looking at a map without the game). */
export function people(w, r, show = false) {
  const R = w.road,
    by = (s, d) => {
      const p = R.at(s, 0, {}),
        e = Math.sign(d) * (p.w / 2 + Math.abs(d))
      return [p.x + Math.cos(p.yaw) * e, p.z - Math.sin(p.yaw) * e]
    } // d = metres outside the road's edge, + left
  const P = (kind, [x, z], look, o = {}) =>
      w.person({
        kind,
        x,
        z,
        yaw: look ? Math.atan2(look[0] - x, look[1] - z) : r() * 6.28,
        scale: r.range(0.94, 1.1) * (kind.startsWith('kid') ? 0.68 : 1),
        ...o
      }),
    walk = (kind, path, o = {}) =>
      w.person({
        kind,
        x: path[0][0],
        z: path[0][1],
        path,
        scale: r.range(0.94, 1.08) * (kind.startsWith('kid') ? 0.68 : 1),
        speed: r.range(0.7, 1.2),
        ...o
      }),
    near = ([x, z], dx, dz) => [x + dx, z + dz]
  // the start: flags, a policeman who has given up, a photographer in the wrong place
  for (let i = 0; i < 5; i++) P(i % 2 ? 'tifoso' : 'tifosa', by(82 + i * 5, i % 3 ? 2.6 : -2.4), by(70, 0), { pose: 'cheer' })
  P('vigile', by(101, 1.6), by(80, 0), { pose: 'wave' })
  P('fotografo', by(106, -1.5), by(90, 0))
  P('kid', by(92, -2.2), by(80, 0), { pose: 'wave' })
  {
    const p = R.at(66, 0, {}),
      e = p.w / 2 + 4.2
    for (let i = 0; i < 9; i++) {
      const row = i % 3,
        q = R.at(63.6 + i * 0.62 + (i % 2) * 0.3, e + 0.45 + row * 0.85, {})
      P(['tifoso', 'tifosa', 'umarell', 'signora', 'kid', 'guest', 'tourist', 'comare', 'tifoso'][i], [q.x, q.z], by(74, 0), {
        y: w.ground(q.x, q.z) + 0.57 + row * 0.55,
        pose: i % 4 === 2 ? 'sit' : 'cheer'
      })
    }
  }
  // the quay: menders of nets, the painter and his critics, shopping, the sisters
  const net = by(128, 5.2)
  for (const [a, b] of [
    [-1.4, 0],
    [0.2, 0.7],
    [1.5, -0.1]
  ])
    P('netter', near(net, a, b), near(net, 0, -3), { pose: 'work' })
  P('fisher', near(net, 3.2, 1), net)
  P('fisher', by(66, 5.6), [-100, -40], { pose: 'sit' })
  const ea = by(146, 4.6)
  P('painter', ea, [169, -100], { pose: 'work' })
  P('umarell', near(ea, -1.6, 0.9), [169, -100])
  P('kid', near(ea, -0.6, 1.8), ea)
  P('kid2', near(ea, 0.9, 1.9), ea)
  for (const [s, k] of [
    [31, 'signora'],
    [118, 'comare'],
    [120.5, 'signora'],
    [178, 'signora']
  ])
    P(k, by(s, -3.6), by(s + 1, 0))
  for (const s of [27, 141, 176, 207]) P('waiter', by(s, -3.4), by(s, 0))
  walk('nun', [by(108, -4.3), by(150, -4.3), by(192, -4.2)])
  walk('nun', [by(109.4, -4.2), by(151, -4.4), by(193, -4.3)], { speed: 0.9 })
  walk('nun', [by(110.6, -4.4), by(152, -4.2), by(194, -4.4)], { speed: 0.8 })
  walk('kid', [by(152, -3), by(186, -3.2)], { speed: 2.2 })
  walk('stroller', [by(20, 3), by(60, 4)])
  walk('dama', [by(172, 5), by(214, 5)])
  P('stroller', by(186, 6.2), [120, -90])
  P('signora', by(187, 6.2), [120, -90])
  // the old men and their hole; the fish market; Nonna Pia looking for her cat
  const h = by(228, 6.4)
  for (const [a, b] of [
    [-1.9, 1.5],
    [-0.7, 2.1],
    [0.8, 2.2],
    [2, 1.6]
  ])
    P('umarell', near(h, a, b), h)
  P('worker', near(h, 0.2, -1.4), near(h, 0, 3))
  P('monger', [70, -7.2], [66, 0], { pose: 'wave' })
  P('monger', [75.5, -9.2], [71, 0], { pose: 'work' })
  P('comare', [68.6, -4], [70, -7])
  P('nonna', [99, 1], [106, 8], { pose: 'wave' })
  P('kid', [97.6, 2.2], [106, 8])
  w.crowd({
    x: by(262, 7.2)[0],
    z: by(262, 7.2)[1],
    r: 5,
    n: 7,
    kinds: ['tifoso', 'tifosa', 'stroller', 'signora', 'kid2', 'guest'],
    look: by(250, 0),
    gap: 5.6,
    pose: 'cheer'
  })
  for (const s of [240, 254, 268]) P(s === 254 ? 'waiter' : 'dama', by(s, -5.4), by(s, 0))
  // the alleys
  for (const [s, d, k, p] of [
    [311, -1.2, 'nonna', 'work'],
    [326, 1.1, 'comare', 'stand'],
    [327.4, 1.2, 'nonna', 'wave'],
    [347, -1.1, 'signora', 'stand'],
    [361, 1.1, 'umarell', 'stand'],
    [399, 1.2, 'waiter', 'stand'],
    [533, -1.3, 'nonna', 'work'],
    [547, 1.2, 'comare', 'stand'],
    [669, -1.3, 'farmer', 'stand'],
    [696, 1.1, 'nonna', 'wave']
  ])
    P(k, by(s, d), by(s - 6, 0), { pose: p })
  // a wedding, on the steps, at racing speed
  const st = [86, 230]
  P('priest', near(st, 0, 1.6), [88, 200], { pose: 'wave' })
  P('bride', near(st, 1, 0), [88, 200], { pose: 'cheer' })
  P('groom', near(st, -0.6, 0), [88, 200], { pose: 'cheer' })
  for (const [a, b, k] of [
    [-5, -1.2, 'guest'],
    [-6.2, 0.4, 'signora'],
    [-4.4, 1, 'dama'],
    [5, -1, 'guest'],
    [6.4, 0.2, 'signora'],
    [5.4, 1.2, 'comare'],
    [7.4, -1.4, 'kid2'],
    [-7.4, -0.8, 'kid']
  ])
    P(k, near(st, a, b), st, { pose: 'cheer' })
  P('fotografo', near(st, 2, -5.4), st)
  for (const [s, d, k] of [
    [436, 3.4, 'waiter'],
    [441, 3, 'gent'],
    [449, 3.6, 'waiter'],
    [501, 2.8, 'signora'],
    [506, 3, 'waiter']
  ])
    P(k, by(s, d), by(s, 0))
  P('kid', [85.4, 187], [91, 189.5], { pose: 'wave' })
  P('kid2', [86, 191.6], [91, 189.5])
  P('nun', [96.8, 194], [91, 189.5])
  // market, belvedere, gate, the inn, the jump
  P('fornaio', [26.4, 131.4], [32, 134], { pose: 'work' })
  P('comare', [36.6, 131.2], [32, 134])
  P('barbiere', [66.3, 131.6], [67.4, 131], { pose: 'work' })
  P('gent', [64.4, 135.2], [68, 131], { pose: 'sit' })
  P('worker', [-190.6, 38.6], [-187, 37], { pose: 'work' })
  for (const [x, z, k] of [
    [23.6, 119.6, 'nonna'],
    [27.2, 120, 'comare'],
    [35.4, 120, 'signora'],
    [39.6, 119.4, 'dama'],
    [33.6, 114.2, 'monger'],
    [28.8, 114.4, 'kid2']
  ])
    P(k, [x, z], [31, 116], { pose: k === 'monger' ? 'wave' : 'stand' })
  for (const [s, d, k, p] of [
    [593, -1.6, 'waiter', 'stand'],
    [597, -2.2, 'signora', 'stand'],
    [603, -3, 'tourist', 'cheer'],
    [605, -3.2, 'fotografo', 'stand'],
    [611, -2.6, 'tifosa', 'cheer'],
    [613, -3.4, 'tifoso', 'cheer'],
    [616, -2.4, 'kid', 'cheer'],
    [622, -1.8, 'comare', 'wave'],
    [628, -2, 'waiter', 'stand'],
    [635, -1.8, 'umarell', 'stand'],
    [637, -1.7, 'umarell', 'stand'],
    [641, -1.6, 'dama', 'stand']
  ])
    P(k, by(s, d), by(s - 4, 0), { pose: p })
  P('farmer', by(804, 1), by(780, 0), { pose: 'wave' })
  P('farmer', by(846, -3.6), by(840, 0), { pose: 'work' })
  P('chef', by(956, -1.6), by(940, 0), { pose: 'cheer' })
  P('nun', by(876, -1.3), by(860, 0))
  for (let i = 0; i < 8; i++)
    P(['tifoso', 'tifosa', 'kid', 'tourist', 'farmer'][i % 5], by(986 + i * 4.2, i % 2 ? 2.6 : -2.6), by(1003, 0), { pose: 'cheer' })
  // the beach
  for (let i = 0; i < 7; i++) {
    const x = -240 + i * 11.4,
      z = 26 - i * 7.9
    if (w.offRoad(x, z) > 3)
      P(i % 3 ? (i % 2 ? 'bather' : 'bather2') : 'kid', [x, z], [x + 10, z - 40], { pose: ['stand', 'sit', 'wave'][i % 3] })
  }
  P('bagnino', by(1086, 2.2), by(1070, 0), { pose: 'wave' })
  walk('bather', [
    [-206, -22],
    [-176, -30],
    [-158, -24]
  ])
  if (show)
    for (const p of w.people)
      w.s.at(p.x, w.ground(p.x, p.z), p.z, p.path ? Math.atan2(p.path[1][0] - p.x, p.path[1][1] - p.z) : p.yaw, (g) =>
        g.at({ scale: p.scale }, () => g.object({ kind: 'paper', solid: false, name: 'FOLK' }, () => drawFigure(g, FIGURES[p.kind] || {})))
      )
}
