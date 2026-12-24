// The Quiet Planet: clear line and flat colour. A desert under two moons, wide enough to slide for a hundred metres.
import * as CLEAR from '../ink/clear.js'
import { BOUNDS, CUTS, height, LAKE, MOUND, plates, SUN, surface, TABLE } from './quiet/land.js'
import { BRIDGE, LENGTH, ROAD, START } from './quiet/road.js'
import { mirror } from './quiet/mirror.js'
import { bones } from './quiet/bones.js'
import { canyon, mesa } from './quiet/canyon.js'
import { city } from './quiet/city.js'
import { doors, greatDoor, NIGHT, SALT } from './quiet/doors.js'
import { FIGURES, folk } from './quiet/folk.js'
import { hand } from './quiet/hand.js'
import { life } from './quiet/life.js'
import { stones } from './quiet/stones.js'
import { swell, whale } from './quiet/whale.js'
import { way } from './quiet/way.js'
import { MOVES } from './quiet/moves.js'

export default {
  id: 'quiet',
  no: 7,
  name: 'The Quiet Planet',
  seed: 12,
  tagline: 'Nobody has drawn here before.',
  music: 'quiet',
  bounds: BOUNDS,
  pal: {
    bone: 0xfbf0dc,
    cream: 0xf8e2c0,
    sand: 0xf5bfab,
    road: 0xfbe5cf,
    rose: 0xec9ca4,
    coral: 0xe66f5c,
    terra: 0xcf7f62,
    ochre: 0xe9b062,
    saffron: 0xf4bd52,
    turq: 0x6cc6bb,
    teal: 0x2f8e96,
    lilac: 0xc3aede,
    mint: 0xa9dccb,
    mauve: 0x9b7fb9,
    plum: 0x5a4272,
    whale: 0x6c67b0,
    night: 0x2e2a62,
    white: 0xffffff
  },
  theme: {
    medium: 0,
    ink: CLEAR,
    stain: 'dust',
    pen: 0x2f2547,
    paper: 0xfcf8ee,
    sun: SUN,
    dusk: 0xd2b6f5,
    lake: LAKE.y,
    shade: 0xb9a6e0,
    haze: 0xf7dccb,
    skyTop: 0x79c6c4,
    skyLow: 0xf8dcc6,
    envTop: 0x64b2ba,
    envLow: 0xfbe4cf,
    envGround: 0xd99a94,
    fog: [110, 900],
    hatch: [10, 0.8, 0.5, 0.05],
    grain: 0.035,
    vignette: 0,
    line: 1,
    road: [1, 0, 1, 1],
    surf: { asphalt: 0xfbe5cf, concrete: 0xf6e6d2, plaza: 0xf9dcc2, sand: 0xf6c3ae, gravel: 0xf2b6a4 },
    accents: [0, 0xe66f5c, 0x2f8e96, 0xf4bd52, 0x6cc6bb, 0xffffff, 0x2f2547, 0xec9ca4],
    marks: [0xb98bbf, 0xd9a7b4],
    smoke: [0xf5bfab, 0xf9dcc0, 0xec9ca4]
  },
  // the same planet, turned away from its sun (src/weather/moods.js). Behind the door there is a day now
  moods: {
    night: {
      name: 'Night',
      line: 'Somebody left the door open.',
      theme: {
        heaven: { night: true },
        envTop: 0x2e2a62,
        envLow: 0xa58ad0,
        envGround: 0x54427c,
        hud: { '--pen': '#fdf3dc', '--halo': '#2e2a62', '--hot': '#ff9a78', '--cool': '#8fe0d6', '--gold': '#f8cf6a' }
      }
    }
  },
  road: ROAD,
  bridges: [BRIDGE],
  start: START,
  shoulder: 3,
  blend: 4,
  reach: 1.7,
  height,
  surface,
  movers: MOVES,
  figures: FIGURES,
  person: 'traveller',
  // salt, trodden sand, slabs with sand on them: tyres hiss here, they do not squeal
  underfoot: { asphalt: 'sand', concrete: 'sand', plaza: 'sand' },
  // it is quiet here, and whoever crashes is asked to be so too
  noise: {
    stone: ['SHHH', 'HUSH', 'PSSST'],
    wood: ['SHHH', 'PSST'],
    metal: ['SHHH', 'HUSH'],
    glass: ['PSST'],
    paper: ['OH'],
    cloth: ['SHH'],
    car: ['EASY', 'PSST', 'SHHH']
  },
  giant: { name: 'the whale', wakes: 'THE SAND IS MOVING' },
  build(w) {
    w.plates = plates(w)
    mirror(w)
    bones(w)
    canyon(w)
    mesa(w)
    greatDoor(w)
    doors(w)
    stones(w)
    way(w)
    city(w)
    hand(w)
    life(w)
    folk(w)
    whale(w)
    swell(w)
    nibs(w)
    const on = (s, d, h) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + h, p.z]
    }
    w.spot('hero', on(LENGTH - 14, 6, 2.6), on(LENGTH + 100, -8, 14), 58)
    w.spot('menu', [8, 2.4, 78], [-30, 9, 170], 52)
    w.spot('bones', on(1405, 4, 3), on(1490, -3, 9), 58)
    w.spot('mouth', on(1536, 3, 3), [0, 17, 60], 60)
    w.spot('hand', [-14, 3, 92], [-46, 11, 150], 54)
    w.spot('dunes', on(318, 5, 2.6), on(392, -1, 9), 58)
    w.spot('needles', on(440, 6, 3), on(520, 14, 9), 60)
    w.spot('canyon', on(655, 3, 2.6), on(716, 0, 8), 62)
    w.spot('arch', on(944, 4, 2.8), on(1000, 2, 11), 60)
    w.spot('mesa', [-196, 46, -426], [-20, 12, -270], 46)
    w.spot('ridge', [66, 20, -132], [-4, 14, -40], 56)
  }
}

/** Five gold nibs: over the jump in the hand, in the doorway of the night, behind the rock of the canyon, on the table of the mesa, and in the door on the lake. */
function nibs(w) {
  const { slot, table } = CUTS,
    at = (c, u) => [c.a[0] + c.ux * u, c.a[1] + c.uz * u]
  w.nib(MOUND.x + MOUND.ux * 7, MOUND.z + MOUND.uz * 7, w.ground(MOUND.x, MOUND.z) + 2.2)
  w.nib(NIGHT.x, NIGHT.z)
  w.nib(...at(slot, slot.l * 0.55))
  w.nib(...at(table, table.l * 0.72), TABLE + 1.3)
  w.nib(SALT.x, SALT.z, 1.4)
}
