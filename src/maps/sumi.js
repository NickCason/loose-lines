// Sheet 2, Sumi Pass: brush and ink on ivory washi, with one red.
import { M, ROAD } from './sumi/road.js'
import { BOUNDS, fillPits, height, surface } from './sumi/land.js'
import { RAISED } from './sumi/raised.js'
import { MOVES } from './sumi/moves.js'
import { climb, descent, leap, pass, start, START, summit, village } from './sumi/scenes.js'
import { eyelight, finale } from './sumi/finale.js'
import { GIANT } from './sumi/giant.js'
import { NOISE } from './sumi/noise.js'
import * as INK from './sumi/ink.js'
import { afloat } from '../weather/build.js'
import { BRUSH } from '../weather/presets.js'

export default {
  id: 'sumi',
  no: 2,
  name: 'Sumi Pass',
  seed: 7,
  tagline: 'One brush, one breath, no corrections.',
  music: 'sumi',
  pal: {
    ink: 0x4a5878,
    paper: 0xffffff,
    red: 0xe0503a,
    moss: 0xa8b088,
    indigo: 0x7089b4,
    pink: 0xf6bccb,
    blush: 0xfce4e8,
    rose: 0xee9db2,
    wood: 0xcdb394,
    bark: 0x6b6470,
    pine: 0x7f9a78,
    bamboo: 0xb9c48e,
    stone: 0xd3cfc4,
    roof: 0x8492b0,
    straw: 0xe6d49c,
    bristle: 0xe9dcc2,
    toad: 0xb4bd92,
    sun: 0xe24a34,
    gold: 0xf0b83c,
    bronze: 0x8fa398,
    skin: 0xf0cfae
  },
  theme: {
    medium: 1,
    smoke: [0xc6cad6, 0xe8e3da, 0xb4bccd],
    envTop: 0x8fa3c0,
    envLow: 0xfdfaf3,
    envGround: 0x8a8782,
    sun: [-0.1, 0.72, 1.0],
    paper: 0xf4f0e4,
    ink: 0x15151b,
    style: INK, // the dragon, and what it leaves on the road
    haze: 0xfdfcf8,
    skyTop: 0xe9e8e2,
    skyLow: 0xfdfaf3,
    glow: 0xfdfcf8,
    disc: false,
    shade: 0x9aa3b8,
    hatch: [11, 1, 0.96, 0.1],
    wash: [0.86, 0.7, 0.2, 0.4],
    fog: [50, 390],
    bleed: 5,
    edge: 0.7,
    vignette: 0.5,
    surf: { asphalt: 0x9fb3d6, cobble: 0xb9c3d4, grass: 0xaab28a, gravel: 0x93a4c2, sand: 0xffffff, water: 0x86a3c2, wood: 0xd6c0a0 },
    road: [1, 0, 1, 1],
    accents: [0, 0xcf3b28, 0x3d5a8f, 0xd9a441, 0x6f8a4f, 0xffffff, 0x16161c, 0xe88aa0],
    ridge: [
      [0.045, 0.085, 3, 0.2],
      [0.02, 0.07, 4, 0.55],
      [-0.005, 0.05, 6, 0.8]
    ],
    ridgeCol: [0xeceded, 0xdde1e5, 0xcad2da],
    ridgeDir: [0.1, 3.3, 0.9]
  },
  road: ROAD,
  bridges: [[M.bridge + 8, M.bridge + 58]],
  start: START,
  bounds: BOUNDS,
  shoulder: 3,
  blend: 6.5,
  height,
  surface,
  movers: { ...MOVES, ...GIANT },
  giant: { name: 'the ink dragon', wakes: 'THAT WAS NOT A MOUNTAIN' },
  noise: NOISE,
  // the same mountain in another light (src/weather/moods.js). At night the moon hangs where the dragon crosses it when it gets up, and its eye is a lamp.
  moods: {
    ...BRUSH,
    night: {
      ...BRUSH.night,
      dark: { ...BRUSH.night.dark, at: [0.5, 0.27, 0.1] },
      build(w) {
        afloat(w)
        eyelight(w)
      }
    }
  },
  figures: {
    hiker: { top: 0x8c9a7a, legs: 0x5a6274, hat: 'cone', hatCol: 0xe6d49c, hold: 'cane', bag: 0xb89a76 },
    monk: { top: 0x4c5470, skirt: 0x3c4258, sash: 0xd8b45a, hair: null, hat: 'cone', hatCol: 0xd9c690, hold: 'cane', build: 1.15 },
    lady: { top: 0x8ea0c4, skirt: 0x8ea0c4, sash: 0xd8432e, hair: 0x22222a, hold: 'umbrella', holdCol: 0xd8432e },
    aunt: { top: 0xe9b9c4, skirt: 0xd49aa8, sash: 0x4c5470, hair: 0x2a2a32, hold: 'umbrella', holdCol: 0xf6ecd8 },
    painter: { top: 0xf4f0e4, legs: 0x3f4458, hat: 'beret', hatCol: 0x22222a, beard: 0xe4e0d8, hold: 'easel' },
    photographer: { top: 0x6e7788, legs: 0x4a4f60, hat: 'cap', hatCol: 0x4a4f60, hold: 'camera' },
    child: { top: 0xe8a13a, legs: 0x4a6a9a, shorts: true, hair: 0x22222a, hold: 'flag', holdCol: 0xd8432e },
    boy: { top: 0x6c8fc4, legs: 0x3f4458, shorts: true, hair: 0x22222a, hold: 'flag', holdCol: 0x4a66a0 },
    keeper: { top: 0x4a5878, legs: 0x3a4052, apron: 0xf4f0e4, hat: 'scarf', hatCol: 0xf4f0e4, hold: 'tray', holdCol: 0xb0523c },
    sweeper: { top: 0x9aa08c, legs: 0x5a6274, hat: 'cone', hatCol: 0xe6d49c, hold: 'broom', holdCol: 0xc8b070 },
    pilgrim: { top: 0xfbf8f0, legs: 0xf0ece0, hat: 'cone', hatCol: 0xe6d49c, sash: 0xd8432e, hold: 'lantern', holdCol: 0xf0c060 }
  },
  build(w) {
    fillPits(w, RAISED)
    summit(w)
    start(w)
    climb(w)
    pass(w)
    leap(w)
    descent(w)
    village(w)
    finale(w)
    const on = (s, d, h) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + h, p.z]
    }
    w.spot('hero', [3, 11.2, -26], [-14.6, 20.4, 74], 27)
    w.spot('menu', on(1262, 1, 2.6), [-12, 17.5, 110], 46)
    w.spot('grid', [-3.4, 8.1, 14], [-10.5, 13.6, 80], 50)
    w.spot('esses', on(196, -2, 2.6), on(250, 2, 12), 58)
    w.spot('toad', on(326, -1, 2.4), on(372, 8, 10), 56)
    w.spot('bell', on(436, -2, 2.4), on(468, -14, 6), 54)
    w.spot('brush', on(500, 2, 2.2), [-99, 57, 344], 56)
    w.spot('stack', [-34, 53, 236], [-84, 44, 344], 58)
    w.spot('ridge', on(622, 1, 2.6), on(690, 0, 7), 54)
    w.spot('mist', on(696, 1, 2.8), [-139, 58, 145], 54)
    w.spot('cherry', on(776, -2, 2.8), on(836, 3, 4), 56)
    w.spot('bamboo', on(996, 3, 2.4), on(1044, 2, 6), 60)
    w.spot('street', [-122, 11, -93], [-20, 14, -91], 56)
    w.spot('stair', [-87.6, 10.2, -98], [-90, 18, -125], 58)
    w.spot('crane', on(1149, 0, 2.2), [22, 26, -90], 54)
    w.spot('gorge', [27, 15, -76], [-8, 4, -22], 60)
    w.spot('garden', [9, 9.2, 24], [34, 11, 74], 54)
    w.spot('pagoda', [-14, 26, 128], [-80, 44, 173], 50)
  }
}
