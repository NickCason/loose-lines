// The rest of the city: towers wherever there is room, taller the farther they are from the road.
import { clamp, noise2 } from '../../core/math.js'
import { BREATHE, FAIL, STEADY } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WHITE } from './look.js'
import { blade, firm, neon, OUT, roof, screen, tower } from './parts.js'
import { hoarding } from './street.js'
import * as SIGN from './signs.js'
import { DECK } from './road.js'

/** What people put on their roofs. */
const WORDS = [
  ['OPEN 24 HOURS', 'NOT IN A ROW'],
  ['OHM SWEET OHM', 'FLATS TO LET'],
  ['PLUG & SONS', 'AND THEIR SISTER'],
  ['GOOD NIGHT', 'AND GOOD LUCK'],
  ['DRY CLEANING', 'NOT TODAY'],
  ['YOUR NAME HERE', 'WHOEVER YOU ARE'],
  ['QUIET PLEASE', 'WE ARE ASLEEP'],
  ['LIFT OUT OF ORDER', 'STAIRS TOO'],
  ['TOMORROW', 'ON SALE NOW'],
  ['SLEEP', 'SEE OTHER SIDE'],
  ['FREE AIR', 'WHILE STOCKS LAST'],
  ['CURRENT AFFAIRS', 'EVENING PAPER'],
  ['HALF PRICE HATS', 'LEFT HALF ONLY'],
  ['THIS SIGN', 'NEEDS NO POWER'],
  ['LOST PROPERTY', 'WHERE WAS IT'],
  ['PIANO REPAIRS', 'BY EAR']
]
const TALL = [
  'HOTEL',
  'SAUNA',
  'SPONGES',
  'JAZZ',
  'MUSEUM',
  'LADDERS',
  'POSTCARDS',
  'WIGS',
  'CLOCKS',
  'TOAST',
  'STAIRS',
  'BUTTONS',
  'MAPS',
  'KITES',
  'TROMBONES',
  'BEDS'
]
const PICTURES = [
  SIGN.moon,
  SIGN.eye,
  SIGN.note,
  SIGN.socket,
  SIGN.umbrella,
  SIGN.star,
  SIGN.shoe,
  SIGN.prawn,
  SIGN.noodles,
  SIGN.leap,
  SIGN.tea,
  SIGN.bulb
]
/** keep: [[x, z, r], ...] places that other parts of the map want for themselves */
export function city(w, keep = []) {
  const g = w.s,
    r = w.r.fork('city'),
    q = {},
    step = 17.5
  for (const [x, z, k] of keep) w.take(x, z, k)
  let words = 0,
    tall = 0,
    pics = 0
  const spots = []
  for (let z = w.z0 + 12; z < w.z1 - 12; z += step)
    for (let x = w.x0 + 12; x < w.x1 - 12; x += step) spots.push([x + r.range(-4, 4), z + r.range(-4, 4), r()])
  for (const [x, z, k] of spots) {
    w.road.nearest(x, z, -1, q)
    const edge = Math.max(Math.abs(q.d), q.dist) - q.w / 2,
      up = q.y > 5,
      W = r.range(9.5, 16),
      D = r.range(9.5, 15),
      half = Math.max(W, D) * 0.62
    // the canal, and the ring round the soup, which one should be able to look into
    if (z < -72 && z > -112) continue
    if (Math.hypot(x - 46, z - 138) < 74) continue
    if (edge < half + (up ? 3 : 5.5) || !w.claim(x, z, half * 0.92, 0)) continue
    const near = edge < 26,
      s = q.s,
      yaw = near ? Math.atan2(w.road.at(s, 0, {}).x - x, w.road.at(s, 0, {}).z - z) : r.range(-0.08, 0.08),
      h = clamp((near ? r.range(20, 44) : r.range(34, 78)) + (up ? DECK : 0) + noise2(x * 0.021, z * 0.021) * 16, 14, 96),
      kind = r.pick([0, 0, PINK, CYAN, VIOLET, MINT, ORANGE]),
      look = near ? r.pick([0, 0, 1, 2, 3, 5, 6]) : r.pick([0, 1, 2, 3, 4, 4])
    g.bone(blockAt(s - 6), () =>
      g.at(x, -0.2, z, yaw, () =>
        g.at(0, 0, D / 2, 0, () => {
          const top = tower(g, W, D, h, {
              look,
              dye: r.int(1, 7),
              kind,
              belts: r.int(0, near ? 4 : 2),
              lean: near ? [r.range(-1, 1), r.range(-0.5, 2)] : [0, 0],
              pen: near ? 2 : 1.5,
              edge: near && r() < 0.42 ? r.int(1, 7) : 0,
              from: up ? DECK : 8
            }),
            [a, b, c] = top(1)
          firm(w, W, D, h)
          g.ink({ kind }, () => g.at(a, b, c - D / 2, 0, () => roof(g, W - 1, D - 1, near ? 3 : 2)))
          if (!near) return
          const base = up ? DECK + 1 : 7
          if (k < 0.26) {
            const t = TALL[tall++ % TALL.length],
              size = Math.min(2.6, (h - base - 3) / (t.length * 1.24 + 1))
            if (size > 0.9)
              g.at(r.range(-W * 0.3, W * 0.3), 0, 0.2, 0, () =>
                blade(g, t, base, size, r.int(1, 7), { face: r.sign(), act: r() < 0.15 ? FAIL : STEADY })
              )
          } else if (k < 0.5) {
            const t = WORDS[words++ % WORDS.length],
              size = Math.min(1.9, (W * 0.95) / (Math.max(t[0].length, t[1].length * 0.62) * 0.74)),
              dye = r.int(1, 7)
            g.at(a, b, c - 1.5, 0, () =>
              hoarding(g, W * 0.96, size * 2.5, () => {
                neon(g, t[0], 0, size * 1.15, 0, size, dye, { act: r.pick([STEADY, STEADY, BREATHE, FAIL]) })
                neon(g, t[1], 0, size * 0.2, 0, size * 0.62, WHITE)
              })
            )
          } else if (k < 0.72) {
            const R = Math.min(W * 0.36, 4.4),
              y = clamp(base + R * 1.7, 0, h - R * 1.5)
            g.at({ x: r.range(-1, 1), y, z: 0.7, scale: R * 0.75 }, () => PICTURES[pics++ % PICTURES.length](g))
          } else if (k < 0.86)
            g.at(0, 0, 0.35, 0, () =>
              screen(
                g,
                0,
                base + 1,
                0,
                W * 0.8,
                Math.min(9, h - base - 3),
                r.int(0, 4),
                r.pick(['pink', 'cyan', 'mint', 'yellow', 'violet'])
              )
            )
        })
      )
    )
  }
}
