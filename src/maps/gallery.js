// The Gallery: a museum at night, and the front door of the game. Its paintings are the other sheets, and you enter them by driving into them.
import * as CHARCOAL from '../ink/charcoal.js'
import { GROUND, HOME, ROAD, height, surface, survey } from './gallery/plan.js'
import { guard, hand } from './gallery/folk.js'
import { house } from './gallery/house.js'
import { MOVES } from './gallery/life.js'
import { furnish } from './gallery/things.js'

export default {
  id: 'gallery',
  no: 0,
  name: 'The Gallery',
  seed: 7,
  tagline: 'Open all night. Please do touch.',
  music: 'menu',
  bounds: [-90, -62, 90, 63],
  shoulder: 0.4,
  blend: 0.6,
  pal: {
    stone: 0xb9b4b4,
    marble: 0xe4e2dc,
    gold: 0xdca53e,
    brass: 0xc9973c,
    oak: 0x8a5a36,
    dark: 0x3a2c2c,
    iron: 0x4b5468,
    red: 0xa8262c,
    green: 0x3f7d62,
    blue: 0x3d62a0,
    cream: 0xefe5cf,
    white: 0xf6f2e8,
    rose: 0xd98a86,
    leaf: 0x5f8a54,
    navy: 0x34487c,
    skin: 0xe6b592
  },
  theme: {
    medium: 2,
    ink: CHARCOAL,
    pen: 0x12141d,
    chalk: 0xf2ecdf,
    sun: [0.14, 0.96, -0.12],
    moon: [-0.36, 0.46, 0.82],
    moonlight: [-0.34, 0.8, 0.5],
    light: { ...GROUND, survey },
    paper: 0x4f5b74,
    dry: 0x2a3245,
    haze: 0xa9bbdc,
    glow: 0xffd48a,
    shade: 0x1b2136,
    skyTop: 0x1e2740,
    skyLow: 0x3a4866,
    cloud: 0x64759a,
    hatch: [9, 0.9, 0.85, 0.12],
    wash: [0.95, 0.55, 0.3, 0.3],
    fog: [70, 260],
    bleed: 1.6,
    edge: 0.2,
    grain: 0.2,
    vignette: 0.62,
    envTop: 0x2a3450,
    envLow: 0xb48a5c,
    envGround: 0x3a2f2c,
    road: [0, 0, 0, 0],
    marks: [0x15161f, 0xe9e2d2],
    hud: { '--pen': '#f2ecdf', '--halo': '#1b2136' },
    smoke: [0x8d99b4, 0x7885a3, 0xa3adc2],
    accents: [0, 0xc8402f, 0x5f8fd0, 0xe8b64c, 0x5fa57a, 0xf2ecdf, 0x12141d, 0xe08aa0],
    // the last figure of a colour says which floor it is (FLOORS in plan.js)
    surf: { grass: 0x1c2a00, wood: 0x9a7001, concrete: 0xd0d002, cobble: 0xb0b003, plaza: 0xa05004, asphalt: 0x606005 }
  },
  road: ROAD,
  start: 8,
  hub: HOME,
  // the two ways down are as level from wall to wall as the runner in the middle of them
  height: (x, z, q) => (Math.abs(x) >= 65 && z > -20 && z < 16 ? q.y : height(x, z)),
  surface,
  figures: {},
  movers: MOVES,
  build(w) {
    house(w)
    furnish(w)
    guard(w)
    hand(w)
    w.spot('hero', [0, 2.6, 18], [0, 4.4, 60], 52)
    w.spot('menu', [9, 1.6, 20], [-3, 4, 48], 46)
    w.spot('stairs', [-14, 2.2, 22], [1, 3.4, -30], 50)
    w.spot('corridor', [70, 5.4, -27], [-20, 5, -26], 50)
    w.spot('west', [36, 2.4, 27], [66, 4.6, 52], 56)
    w.spot('kitchen', [34, 2.4, 12], [50, 4, -10], 56)
    w.spot('studio', [0, 5.6, -22], [0, 5.4, -53], 50)
  }
}
