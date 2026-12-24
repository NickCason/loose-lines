// Sheet 4, The Fridge: wax crayon on cheap paper, by a small child, held up by magnets. It turns up when all fifteen gold nibs on the other three have been found (see src/maps/index.js).
import { BRIDGES, M, ROAD, START } from './fridge/road.js'
import { CAKE, height, LEAF, PUDDLE, surface } from './fridge/land.js'
import { MOVERS } from './fridge/life.js'
import { ORANGE, wax } from './fridge/hand.js'
import { beginning, by } from './fridge/start.js'
import { cake } from './fridge/cake.js'
import { bed } from './fridge/bed.js'
import { rainbow, volcano } from './fridge/hot.js'
import { sea } from './fridge/sea.js'
import { icecream, middle } from './fridge/middle.js'
import { sky } from './fridge/sky.js'
import { door } from './fridge/door.js'
import { FIGURES, people, PUPPET } from './fridge/folk.js'
import { CRAYON } from '../weather/presets.js'

export default {
  id: 'fridge',
  no: 4,
  secret: true,
  name: 'The Fridge',
  seed: 4,
  tagline: 'Best one yet.',
  stamps: ['BEST ONE YET', 'SO GOOD', 'I LOVE IT', 'KEEP THIS ONE'],
  music: 'fridge',
  bounds: [-320, -320, 320, 320],
  shoulder: 1.6,
  blend: 7,
  water: { y: PUDDLE.y },
  pal: {
    white: 0xffffff,
    red: 0xea3b2a,
    orange: 0xf98f2c,
    yellow: 0xffd83a,
    green: 0x58b848,
    leaf: 0x63bb45,
    blue: 0x3a80de,
    sky: 0x86cdf6,
    purple: 0xa765d8,
    lilac: 0xd9a8f0,
    pink: 0xff90c2,
    tan: 0xd59a5c,
    brick: 0xd2694a,
    dark: 0x57506a,
    grey: 0xbdb9c6,
    skin: 0xffc79a,
    tape: 0xf3e3a8,
    sponge: 0xf6cf86,
    icing: 0xff9fca,
    night: 0x4a3d78,
    teal: 0x4fc3b0,
    black: 0x2a2433,
    mint: 0x7fd6a8,
    cloud: 0xe8f4ff,
    sand: 0xffd873,
    moon: 0xf6f0c0
  },
  theme: {
    medium: 3,
    sun: [0.5, 0.8, -0.4],
    paper: 0xfbf5e6,
    ink: 0x2a2433,
    haze: 0xffffff,
    skyTop: 0x3f9be8,
    skyLow: 0x6fb8f0,
    fog: [260, 760],
    hatch: [11, 1, 0.8, 0.1],
    wash: [1, 0, 0, 0],
    bleed: 3.2,
    edge: 0.5,
    grain: 0.16,
    vignette: 0.6,
    road: [1, 1, 1, 1],
    enamel: 0xa9e0d0,
    leaf: LEAF,
    tape: [-196, -86, -40, -112, 15],
    ring: [50, -103, 37],
    print: [-36, 97, 26, 0.9],
    hole: [-183, -62, 3.6, 74],
    envTop: 0x7fbfe8,
    envLow: 0xfff6e2,
    envGround: 0x9a98a6,
    surf: {
      asphalt: 0xa9a6b4,
      grass: 0x6cc24e,
      water: 0x3f9be8,
      plaza: 0xffb3d4,
      sand: 0xffd873,
      gravel: 0xb07a50,
      wood: 0xffffff,
      concrete: 0xd8d4cc,
      cobble: 0x6d5a94
    },
    accents: [0x4a4656, 0xe03226, 0x2458c8, 0xf07d1a, 0x2f8f3a, 0x7a4a26, 0x7a35b0, 0x1d1a22],
    smoke: [0xff9ec8, 0xffdf6a, 0x9ad8ff, 0xb9e58a, 0xd6b0f4],
    marks: [0xe8402c, 0x2f6fdc, 0xf6b21a, 0x3fa64a, 0x5a5664]
  },
  road: ROAD,
  start: START,
  bridges: BRIDGES,
  height,
  surface,
  movers: MOVERS,
  // the same drawing on another day: src/weather/moods.js
  moods: { glitter: CRAYON.glitter },
  figures: FIGURES,
  puppet: PUPPET,
  person: 'wheee',
  reach: 1.7,
  build(w) {
    beginning(w)
    cake(w)
    bed(w, 460)
    volcano(w)
    rainbow(w)
    sea(w)
    middle(w)
    sky(w)
    door(w)
    people(w)
    for (const [s, k, gap, h] of [
      [886, 1, 6, 11],
      [897, 1, 13, 14],
      [909, 1, 5, 9.5],
      [921, 1, 11, 13],
      [934, 1, 5.5, 11.5],
      [947, 1, 12, 15],
      [904, -1, 6, 10]
    ])
      by(w, s, k, gap, 0.4, () => icecream(w.s, w.r, h, Math.round(s)))
    // ---- five nibs: inside the cake; in the O of YOU; under the rainbow; in the air where it stops; behind the shopping list
    const lip = w.road.at(M.bow1 + 8, 0, {}),
      under = w.road.at(M.bow0 + 46, 0, {})
    wax(w.s, ORANGE, () => {
      w.nib(CAKE.tier.x, CAKE.tier.z, CAKE.h + 1.3)
      w.nib(-5, -42)
      w.nib(under.x, under.z)
      w.nib(lip.x, lip.z, w.road.at(M.bow1, 0, {}).y + 1.2)
      w.nib(128, LEAF[3] + 24)
    })
    const on = (s, d, h) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + h, p.z]
    }
    w.spot('hero', on(43, 1.5, 3.2), on(150, -5, 14), 66)
    w.spot('menu', on(40, 3, 2.6), on(150, 0, 12), 62)
    w.spot('cake', on(219, -4, 5), on(300, 6, 9), 60)
    w.spot('bed', on(404, 3, 4), on(462, 0, 7.5), 58)
    w.spot('monster', on(446, 4.5, 2), on(468, -12, 3.4), 58)
    w.spot('rainbow', [-74, 7, -8], [-132, 7, -10], 64)
    w.spot('jump', on(812, 2, 3), on(880, 0, 3), 62)
    w.spot('sea', on(896, 4, 2.6), [PUDDLE.x, 8, PUDDLE.z], 50)
    w.spot('people', on(470, 5, 2.2), on(497, -13, 2.6), 60)
    w.spot('door', [150, 26, 96], [118, 26, 190], 62)
  }
}
