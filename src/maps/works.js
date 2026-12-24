// Sheet 3, The Works: white pencil on a blueprint, with orange, yellow and one red.
import { BRIDGES, ROAD } from './works/road.js'
import { height, surface } from './works/land.js'
import { apron, canyon, climb, control, floor, hall, joints, landmarks, life, mile, quay, sweeper, yards } from './works/sites.js'
import { MOVES } from './works/moves.js'
import { LAST, ROD } from './works/giant.js'
import { BLUEPRINT } from '../weather/presets.js'

export default {
  id: 'works',
  no: 3,
  name: 'The Works',
  seed: 23,
  tagline: 'All dimensions in millimetres. Verify in field.',
  music: 'works',
  bounds: [-120, -320, 326, 190],
  pal: {
    steel: 0xbfd2ea,
    white: 0xffffff,
    rust: 0xe08a55,
    amber: 0xf2b84a,
    teal: 0x6fb7b0,
    red: 0xe0604c,
    slate: 0x7d9cc6,
    brick: 0xc98a72,
    sand: 0xe6d6b0,
    deep: 0x16386e,
    glow: 0xffd9a0,
    rubber: 0xe9b7a8,
    wood: 0xd8b07a
  },
  theme: {
    medium: 2,
    sun: [0.56, 0.62, -0.2],
    paper: 0x18428a,
    ink: 0xedf4ff,
    dry: 0x173a74,
    haze: 0x234f92,
    glow: 0xffb040,
    skyTop: 0x123063,
    skyLow: 0x2b5a9b,
    shade: 0x0f2a57,
    hatch: [8, 0.5, 0.9, 0],
    wash: [0.44, 0.2, 0.3, 1],
    fog: [130, 430],
    bleed: 1.2,
    edge: 0.15,
    grain: 0.12,
    vignette: 0.6,
    envTop: 0x0f2a57,
    envLow: 0x6f9bd8,
    envGround: 0x16386e,
    road: [1, 0, 1, 1],
    surf: {
      asphalt: 0x3f6fae,
      cobble: 0x4a78b0,
      grass: 0x2f6a9c,
      concrete: 0x4b7ab8,
      gravel: 0x3a679f,
      water: 0x2f7aa8,
      wood: 0x7d86a0,
      sand: 0x6c86ac,
      plaza: 0x5a80b4
    },
    accents: [0, 0xff9142, 0xffd35c, 0xff5a4c, 0x8fc4ff, 0xffffff, 0x123063, 0xa6efd0],
    ridge: [
      [0.02, 0.05, 3, 0.2],
      [0.004, 0.035, 5, 0.6]
    ],
    ridgeCol: [0x2c5ea6, 0x24508f],
    ridgeDir: [0, 7, 0.4]
  },
  road: ROAD,
  bridges: BRIDGES,
  start: 74,
  shoulder: 1.6,
  blend: 9,
  height,
  surface,
  figures: {
    fitter: { top: 0xe39a2e, legs: 0x4a6a9a, hat: 'hard', hatCol: 0xffffff, hold: 'wrench' },
    clerk: { top: 0xdfe8f5, legs: 0x55698c, hat: 'hard', hatCol: 0xf2b84a, hold: 'clipboard', holdCol: 0xffffff },
    engineer: { top: 0x7d9cc6, legs: 0x3f5478, hat: 'hard', hatCol: 0xffffff, hold: 'roll', beard: 0xe8eef6 },
    boss: { top: 0x44597f, legs: 0x3a4a68, hat: 'hard', hatCol: 0xe0604c, hold: 'phone', build: 1.45 },
    welder: { top: 0x8a94a6, legs: 0x55698c, hat: 'hood', hatCol: 0x7d9cc6, hold: 'lantern', holdCol: 0xffd35c, apron: 0xd8b07a },
    surveyor: { top: 0xe39a2e, legs: 0x55698c, hat: 'cap', hatCol: 0xe39a2e, hold: 'easel' },
    inspector: { top: 0xe6d6b0, legs: 0x55698c, hat: 'hard', hatCol: 0xffffff, build: 1.35, beard: 0xe8eef6 },
    sweeper: { top: 0xe39a2e, legs: 0x4a6a9a, hat: 'cap', hatCol: 0x7d9cc6, hold: 'broom', holdCol: 0xe6d6b0 }
  },
  movers: { ...MOVES, ...LAST },
  giant: { name: 'the compasses', wakes: 'WHO PRESSED WALK?' },
  // what a crash looks like here. Short, as a rule: they stand beside the road as tall as a man
  noise: {
    stone: ['CRUMP', 'THUD', 'BANG (TYP.)'],
    metal: ['KLONK', 'DONK', 'SPANG', 'KLONK (TYP.)'],
    wood: ['KRACK', 'SNAP', 'SNAP, N.T.S.'],
    glass: ['KRSSH', 'TINKLE'],
    paper: ['RRRIP', 'FLAP'],
    cloth: ['FWUMP', 'FWUMP (SOFT)'],
    foliage: ['RUSTLE'],
    fruit: ['SPLUT'],
    water: ['SPLOSH'],
    bell: ['DING (CAL.)'],
    car: ['CONTACT', 'BUMP']
  },
  // the same plant in another light: src/weather/moods.js. rod: the top of the compasses, wherever they are, is where the lightning goes in
  moods: { storm: { ...BLUEPRINT.storm, rod: ROD }, night: BLUEPRINT.night },
  build(w) {
    const g = w.s
    g.ink({ wob: 0.22, over: 0.2, dbl: 0 }, () => {
      joints(w)
      floor(w)
      landmarks(w)
      quay(w)
      apron(w)
      canyon(w)
      climb(w)
      sweeper(w)
      hall(w)
      control(w)
      mile(w)
      yards(w)
      life(w)
    })
    const on = (s, d, h) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + h, p.z]
    }
    w.spot('hero', [3.4, 2.7, -66], [3, 21, 40], 62)
    w.spot('menu', [2.4, 2.4, -24], [3.4, 25, 58], 62)
    w.spot('apron', on(262, 6, 3), [72, 9, 88], 58)
    w.spot('canyon', on(486, 2, 2.4), on(530, 0, 6), 60)
    w.spot('ruler', on(604, -3, 1.8), [152, 21, -104], 62)
    w.spot('sweeper', on(812, 5, 2.4), on(858, -14, 12), 62)
    w.spot('hall', on(1108, 1.5, 2.1), on(1150, 0, 6.4), 62)
    w.spot('dials', on(1166, 2, 1.9), [24, 7, -127], 56)
    w.spot('ship', [7.4, 2.2, -72], [-20, 6.6, -22], 64)
    w.spot('jump', [178, 5.5, -128], [151, 9.5, -164], 58)
    w.spot('pump', [6, 2, -48], [25, 11, -14], 60)
    w.spot('hairpin', [60, 30, -118], [14, 3, -168], 60)
    w.spot('ladder', [212, 3.2, -128], [176, 4.6, -115], 62)
  }
}
