// What Blackout is made of: black paper, eight gel pens, and the power grid.
import * as GEL from '../../ink/gel.js'
import { Road } from '../../core/road.js'
import { MOUTH, ROAD } from './road.js'

/** The gel pens, as strokes ask for them: { color } is a neon tube, { kind } a pen line that takes this dye once the current is back. */
export const WARM = 0,
  PINK = 1,
  CYAN = 2,
  YELLOW = 3,
  MINT = 4,
  WHITE = 5,
  VIOLET = 6,
  ORANGE = 7
export const DYES = [0xfff0d8, 0xff4a96, 0x37dcff, 0xffd23c, 0x4dffa0, 0xffffff, 0x9d6cff, 0xff7f38]
export const PAL = {
  white: 0xffffff,
  warm: 0xffc25e,
  pink: 0xff4a96,
  rose: 0xff9ac2,
  cyan: 0x37dcff,
  ice: 0xb8f0ff,
  yellow: 0xffd23c,
  mint: 0x4dffa0,
  violet: 0x9d6cff,
  lilac: 0xc9b0ff,
  orange: 0xff7f38,
  red: 0xff4038,
  steel: 0x8a92b4,
  slate: 0x565c80,
  wall: 0x4a4672,
  brick: 0x9a4a5c,
  wood: 0xb07a50,
  soup: 0xffa040,
  leaf: 0x3fbf7a,
  dark: 0x20203a
}

export const road = new Road(ROAD)
/**
 * The grid. Every 32 m of road make a block. The current runs ahead of the car: what stands in a block hangs on the 40 m of road that end just before it, so the houses in front of you come on while you slide towards them, and the longer you hold it, the higher up.
 * The ribs of the tunnel are blocks of their own, or four of them would come on at once.
 */
const HOUSES = 46,
  STEP = road.length / HOUSES,
  DUO = [
    [PINK, CYAN],
    [CYAN, VIOLET],
    [ORANGE, PINK],
    [VIOLET, MINT],
    [YELLOW, PINK],
    [CYAN, MINT],
    [PINK, VIOLET],
    [ORANGE, CYAN]
  ],
  stretch = (s0, s1, high, dye) => {
    const a = road.at(s0, 0, {}),
      b = road.at(s1, 0, {})
    return { road: [a.x, a.z, b.x, b.z], from: 0, high, dye }
  }
export const RIBS = 16,
  RIB = 6
export const BLOCKS = [
  ...Array.from({ length: HOUSES }, (_, i) => stretch(i * STEP - 40, i * STEP - 3, 62, DUO[(i * 5 + (i >> 3)) % DUO.length])),
  ...Array.from({ length: RIBS }, (_, i) => stretch(MOUTH + i * RIB - 21, MOUTH + i * RIB - 15, 60, DUO[i % DUO.length]))
]
/** Which block a place s metres along the road belongs to: for g.bone(). */
export const blockAt = (s) => 1 + (Math.floor((((s % road.length) + road.length) % road.length) / STEP) % HOUSES)
/** Rib i of the tunnel. */
export const ribAt = (i) => HOUSES + 1 + i

export const theme = {
  medium: 2,
  ink: GEL,
  stain: { kind: 'glow', colours: [PINK, CYAN, YELLOW, MINT, VIOLET, ORANGE].map((i) => DYES[i]) },
  pen: 0xb4b9cc,
  // what is written on the glass is written with the same pens
  hud: { '--pen': '#e8ecff', '--halo': '#0c0a14', '--hot': '#ff5c9a', '--cool': '#5fe0ff', '--gold': '#ffd35c' },
  blocks: BLOCKS,
  sun: [-0.42, 0.62, 0.52],
  paper: 0x0a0a10,
  dry: 0x0a0a10,
  haze: 0x0f0f22,
  glow: 0xffd68a,
  shade: 0x05050a,
  skyTop: 0x2a1660,
  skyLow: 0xc23a86,
  hatch: [8, 0.7, 0.8, 0.05],
  wash: [0.6, 0.2, 0.3, 1],
  fog: [110, 460],
  bleed: 1.2,
  edge: 0.15,
  grain: 0.12,
  vignette: 0.55,
  envTop: 0x14122e,
  envLow: 0x7a4ab8,
  envGround: 0x16162c,
  road: [1, 1, 1, 1],
  surf: {
    asphalt: 0x3c3a78,
    cobble: 0x4a3f86,
    grass: 0x2c5a58,
    concrete: 0x3a3f70,
    gravel: 0x38365e,
    water: 0x1f4a8a,
    wood: 0x7a5a6a,
    sand: 0x5a4a6e,
    plaza: 0x553a78
  },
  accents: DYES,
  smoke: [0xff7ab4, 0x7ae4ff, 0xb59aff],
  marks: [0xffe27a, 0x3a3c58]
}
