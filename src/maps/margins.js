// Sheet 6, The Margins: gall ink, lapis, vermilion, malachite and gold leaf on vellum. The road is the border of an enormous book. The pieces live in ./margins/.
import * as GOLD from '../ink/gold.js'
import { BRIDGES, ROAD, START } from './margins/road.js'
import { BLOCKS, DONE, height, PAGE, ROWS, SEA, surface } from './margins/land.js'
import { build } from './margins/book.js'
import { MOVES } from './margins/moves.js'
import { FIGURES } from './margins/folk.js'

export default {
  id: 'margins',
  no: 6,
  name: 'The Margins',
  seed: 1312,
  tagline: 'This hill is not a snail.',
  person: 'marginalium',
  giant: { wakes: 'the hill gets up', name: 'the war snail' },
  // what a crash says, in the words of people who wrote comedies in this language
  noise: {
    stone: ['BOMBAX', 'TUXTAX', 'RUIT!'],
    wood: ['TUXTAX', 'CREPAT', 'TAX TAX'],
    metal: ['TINNIT!', 'TAX!'],
    glass: ['TINNIT!', 'HEI!'],
    paper: ['HEU', 'VERBA!'],
    cloth: ['EHEU', 'HUI!'],
    foliage: ['BABAE', 'HEIA!'],
    fruit: ['PAX!', 'BABAE'],
    water: ['COAX', 'PLAUDIT'],
    bell: ['TARATANTARA', 'TINNIT!'],
    car: ['PAX!', 'VAE']
  },
  reach: 1.45,
  music: 'margins',
  // when a slide has been held in the gold for a second, gold leaf is laid on the road, and that can be heard
  golden: 'leaf',
  bounds: [-256, -200, 256, 200],
  shoulder: 1.8,
  blend: 9,
  pal: {
    white: 0xffffff,
    blue: 0x3c67b4,
    sky: 0x93b4dc,
    red: 0xc9483a,
    orange: 0xe07b43,
    rose: 0xdc9ba0,
    green: 0x5f9c78,
    leaf: 0x8dba86,
    murrey: 0x8d4460,
    skin: 0xf6dcc0,
    fur: 0xc79b6c,
    buff: 0xe9cda4,
    grey: 0xb9b4ae,
    stone: 0xe6d8c4,
    dark: 0x4a3226,
    vellum: 0xfbf3e2
  },
  road: ROAD,
  bridges: BRIDGES,
  start: START,
  height,
  surface,
  movers: MOVES,
  figures: FIGURES,
  build,
  theme: {
    medium: 0,
    ink: GOLD,
    stain: 'leaf',
    sun: [0.5, 0.62, 0.42],
    pen: 0x2c1a0f,
    paper: 0xf5e9cf,
    dry: 0xe6d8bc,
    shade: 0xb9a08c,
    haze: 0xf4ead6,
    glow: 0xffd070,
    skyTop: 0x2d57a8,
    skyLow: 0xfaf3e4,
    cloud: 0xc9dcf0,
    hatch: [10, 1, 0.7, 0.1],
    wash: [0.95, 0.4, 0.2, 0.5],
    fog: [230, 620],
    line: 1.15,
    bleed: 1.1,
    edge: 0.4,
    grain: 0.09,
    vignette: 0.55,
    envTop: 0x4a74bc,
    envLow: 0xf7e7c2,
    envGround: 0xb79a72,
    surf: {
      asphalt: 0x3c67b4,
      concrete: 0xdc9ba0,
      plaza: 0x5f9c78,
      cobble: 0xc9483a,
      wood: 0xe6d2ac,
      gravel: 0xf5e9cf,
      water: 0x6f9cc4,
      grass: 0xf5e9cf,
      sand: 0xf5e9cf
    },
    pigments: [0x3c67b4, 0xc9483a, 0x5f9c78, 0xdb8f8e],
    accents: [0x4a2e1c, 0xc9483a, 0x3c67b4, 0xd9a02e, 0x5f9c78, 0xffffff, 0x2a1a10, 0xdc9ba0],
    marks: [0xe0ac3c, 0x4a3120],
    smoke: [0xa9c4e4, 0xbcd0ea, 0xd3dff0],
    book: { page: PAGE, blocks: BLOCKS, rows: ROWS, done: DONE, gutter: 0, sea: SEA.y }
  }
}
