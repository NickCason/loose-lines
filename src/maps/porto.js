// Sheet 1. Porto Storto: fountain pen and watercolour, a crooked harbour on a sunny morning. The pieces live in ./porto/.
import { height, ROAD, START, surface } from './porto/land.js'
import { build } from './porto/town.js'
import { FIGURES } from './porto/folk.js'
import { PAL } from './porto/palette.js'
import { MOVERS } from './porto/life.js'

export default {
  id: 'porto',
  no: 1,
  name: 'Porto Storto',
  seed: 11,
  tagline: 'Nothing here is straight, least of all the road',
  music: 'porto',
  margin: 90,
  bounds: [-318, -126, 250, 318],
  shoulder: 1.6,
  blend: 3,
  water: { y: -1.7 },
  pal: PAL,
  road: ROAD,
  start: START,
  height,
  surface,
  figures: FIGURES,
  movers: MOVERS,
  build,
  theme: {
    medium: 0,
    sun: [0.5, 0.7, -0.56],
    paper: 0xf8f0de,
    ink: 0x2c2833,
    dry: 0xdad6d4,
    shade: 0xa6a5d8,
    haze: 0xf3efe6,
    skyTop: 0x8abbdc,
    skyLow: 0xfae6c8,
    fog: [150, 560],
    hatch: [11, 1, 0.7, 0.14],
    wash: [0.96, 0.6, 0.26, 0.55],
    bleed: 3.2,
    edge: 0.6,
    surf: {
      asphalt: 0xc3bab8,
      cobble: 0xe5cfa9,
      plaza: 0xecd8b4,
      grass: 0xb4bb74,
      gravel: 0xdcc79c,
      sand: 0xf0dcaa,
      water: 0x3f83bb,
      concrete: 0xd2ccbe
    },
    ridge: [
      [0.11, 0.1, 3, 0.23],
      [0.07, 0.07, 4, 0.55],
      [0.035, 0.05, 6, 0.8],
      [0.008, 0.035, 9, 0.4]
    ],
    ridgeCol: [0xb3bfe0, 0xa9c0cf, 0xaec29a, 0xc6c884],
    ridgeDir: [0.12, 3.7, 0.75]
  }
}
