// The plan of the museum: rooms, levels, lamps, and what hangs where. The builder (in the worker) and the hall (on the page) both read it, so a frame and its picture always meet.
// Metres. z goes north, x goes west (left, for a car that faces north), and north is where the first three pictures hang.
import { clamp, smooth } from '../../core/math.js'

/** The long corridor and the studio lie this much higher than the great hall. */
export const LEVEL = 3.2
/** The stairs: where they start and end, half their width, and the lip at the top that makes a car fly. */
export const STAIRS = { foot: -4, top: -18, half: 10, lip: 0.5 }

/** Rooms are boxes between walls two metres thick. h: height of the walls. floor: what the floor is laid with (FLOORS). wall: the colour of the walls by lamplight. */
export const ROOMS = {
  hall: { x0: -28, x1: 28, z0: -16, z1: 60, h: 13, floor: 1, wall: 0x7a3a3e },
  west: { x0: 30, x1: 80, z0: 20, z1: 60, h: 11, floor: 1, wall: 0x3d6655 },
  east: { x0: -80, x1: -30, z0: 20, z1: 60, h: 11, floor: 1, wall: 0x3c5480 },
  kitchen: { x0: 30, x1: 64, z0: -16, z1: 18, h: 11, floor: 3, wall: 0x8d9a7c },
  shop: { x0: -64, x1: -30, z0: -16, z1: 18, h: 11, floor: 4, wall: 0xa98352 },
  downWest: { x0: 66, x1: 80, z0: -18, z1: 18, h: 11, floor: 2, wall: 0x6d5a72 },
  downEast: { x0: -80, x1: -66, z0: -18, z1: 18, h: 11, floor: 2, wall: 0x9a7f4e },
  corridor: { x0: -80, x1: 80, z0: -34, z1: -18, h: 9, floor: 2, wall: 0x6d5a72 },
  studio: { x0: -12, x1: 12, z0: -58, z1: -36, h: 8, floor: 5, wall: 0x9a9384 }
}
/** What a floor is laid with: parquet, marble, kitchen tiles, a shop's carpet, bare boards. 0 is the garden outside. */
export const FLOORS = { garden: 0, parquet: 1, marble: 2, tiles: 3, carpet: 4, boards: 5 }
const KIND = ['grass', 'wood', 'concrete', 'cobble', 'plaza', 'asphalt']

/** The north end of the great hall is cut to three sides of an octagon, so that all three of its pictures can be seen from where the car stands. */
const inHall = (x, z) => {
  const ax = Math.abs(x)
  return z > -16 && z < 60 && ax < 28 && (z < 38 || ax < 28 - ((z - 38) * 18) / 22)
}
const BOXES = Object.entries(ROOMS)
  .filter(([name]) => name !== 'hall')
  .map(([name, r]) => ({ name, ...r }))
/** The name of the room at x z, or null. grow: count this much of the walls as well. */
export function roomAt(x, z, grow = 0) {
  if (inHall(x, z)) return 'hall'
  for (const r of BOXES) if (x > r.x0 - grow && x < r.x1 + grow && z > r.z0 - grow && z < r.z1 + grow) return r.name
  return grow && inHall(x * 0.95, z - Math.sign(z - 20) * grow) ? 'hall' : null
}

export function height(x, z) {
  const ax = Math.abs(x),
    { foot, top, half, lip } = STAIRS
  if (ax <= half + 0.5) {
    if (z >= top) return (LEVEL + lip) * clamp((foot - z) / (foot - top))
    return LEVEL + lip * smooth(top - 5, top, z)
  }
  if (ax >= 65) return LEVEL * smooth(6, -18, z)
  return z <= top + 0.5 ? LEVEL : 0
}
export const surface = (x, z) =>
  Math.abs(x) < STAIRS.half + 1.5 && z > STAIRS.top - 1 && z < STAIRS.foot + 0.5 ? 'concrete' : KIND[ROOMS[roomAt(x, z, 1.2)]?.floor ?? 0]

/** A canvas, metres across and up. As wide as a road, because it is there to be driven into. */
const CANVAS = [12.6, 8.82]
const place = (room, x, z, nx, nz, more) => ({ room, x, z, y: height(x, z), yaw: Math.atan2(nx, nz), w: CANVAS[0], h: CANVAS[1], ...more })
/**
 * Where pictures of sheets hang, the best places first: SHEETS (src/maps/index.js) are hung in this order, and a place without a sheet stays under its cloth.
 * yaw: the way the picture faces.
 */
export const PLACES = [
  place('hall', 0, 60, 0, -1),
  place('hall', 19, 49, -22, -18),
  place('hall', -19, 49, 22, -18),
  place('corridor', 80, -26, -1, 0),
  place('corridor', -80, -26, 1, 0),
  place('west', 55, 60, 0, -1),
  place('east', -55, 60, 0, -1),
  place('west', 80, 42, -1, 0),
  place('east', -80, 42, 1, 0)
]
/** The door of the fridge in the staff kitchen, and the easel in the studio at the back. */
export const FRIDGE = place('kitchen', 47, -14.6, 0, 1, { w: 9.6, h: 6.72 })
export const EASEL = place('studio', 0, -53, 0, 1, { w: 8.4, h: 5.88 })
/**
 * Places on the floor that lead somewhere else: the ground in front of the easel, and a big sheet of white paper in the east gallery, which is the way to the garage. event: what the game is told when the car comes to rest on one.
 * x z: the edge where it ends, at the wall; yaw: the way into the room; w across, d deep.
 */
export const SPOTS = [
  { place: 'easel', event: 'studio', room: 'studio', x: 0, z: -55, y: LEVEL, yaw: 0, w: 8.4, d: 5.6 },
  { place: 'garage', event: 'garage', room: 'east', x: -55, z: 21.3, y: 0, yaw: 0, w: 8.6, d: 5.8 }
]
/** The three finished cars, drawn from the side, hang on the wall above that paper. */
export const CARS = [-60.6, -55, -49.4].map((x) => ({ x, z: 20, y: 2.15, yaw: 0, w: 5, h: 2.6 }))
/** In front of every picture lie four lanes, one for each way to drive it, this many metres long. */
export const MODES = ['race', 'drift', 'free', 'trace'],
  LANE = 11

/** The hole in the glass roof that the hand comes through, and the chair the guard sleeps in. */
export const SKY = { x: 0, y: 20.5, z: 15.5 }
export const GUARD = { x: -20, z: -10.5, yaw: 0.6 }
/** The middle of the pendulum's ring, in the east gallery. */
export const RING = { x: -55, z: 36, r: 5.4 }
/** The empty frame at the top of the stairs. Whoever jumps through it is painted. */
export const LEAP = { x: 0, y: LEVEL + STAIRS.lip - 0.04, z: STAIRS.top - 0.2, yaw: 0, w: 15.6, h: 7.2 }
/** Where the car stands when the museum opens: whoever just goes straight ahead ends up on the lane for sketching, where nobody can lose. */
export const HOME = { x: -1.58, z: 27, yaw: 0 }
/** Your own drawings, newest first: one row along the west half of the long corridor, opposite the windows. The five pencils hang in its east half. */
export const PAGES = Array.from({ length: 12 }, (_, i) => ({ x: 31.5 + i * 2.95, z: -18, y: LEVEL + 1.7, yaw: Math.PI, w: 2.24, h: 2.8 }))
export const PORTRAITS = Array.from({ length: 5 }, (_, i) => ({ x: -33 - i * 6.6, z: -18, y: LEVEL + 1.9, yaw: Math.PI, w: 4.8, h: 3.3 }))

/** Lamps that hang in no particular frame: their room, x z, how far they reach, colour, how bright. */
const lamp = (room, x, z, reach, colour, bright) => ({ room, x, z, reach, colour, bright }),
  LAMPS = [
    lamp('hall', 20, -9, 9, [1, 0.82, 0.5], 0.75), // the glass case
    lamp('hall', -20, -9, 8, [1, 0.7, 0.38], 0.7), // the guard's desk
    lamp('hall', 0, 12, 20, [0.9, 0.86, 0.8], 0.3),
    lamp('kitchen', 47, 2, 20, [1, 0.93, 0.76], 0.85),
    lamp('shop', -47, 1, 18, [1, 0.76, 0.46], 0.9),
    lamp('studio', 0, -48, 13, [1, 0.93, 0.8], 0.95),
    lamp('downEast', -73, 4, 13, [1, 0.88, 0.66], 0.6),
    lamp('downWest', 73, 4, 12, [1, 0.8, 0.6], 0.4),
    lamp('corridor', 47, -20, 24, [1, 0.88, 0.7], 0.75),
    lamp('corridor', -46, -20, 24, [1, 0.88, 0.7], 0.75),
    lamp('west', 54, 36, 18, [0.86, 0.98, 0.84], 0.55),
    lamp('east', -55, 36, 18, [0.82, 0.9, 1], 0.55),
    lamp('east', -55, 22, 12, [1, 0.94, 0.82], 0.85)
  ],
  /** How much moonlight each room gets through its roof, and the garden. */
  MOON = { hall: 0.34, west: 0.2, east: 0.22, corridor: 0.3, downWest: 0.14, downEast: 0.14, studio: 0.2, kitchen: 0.06, shop: 0.05 },
  OUTDOORS = 0.5,
  INDOORS = Object.keys(ROOMS)
export const WARM = [1, 0.88, 0.66]
/** The ground that the kit lays under this plan (bounds in gallery.js): where it begins, and how many metres it reaches. */
export const GROUND = { x0: -128, z0: -64, w: 256, h: 128 }
/** Adds one light to a picture of the ground, and only in its own room. bright(x, z): how much of it arrives there. */
function shed(sum, lies, name, [r, g, b], bright) {
  const { x0, z0, w, h } = GROUND,
    R = ROOMS[name],
    n = INDOORS.indexOf(name),
    i1 = Math.min(w, R.x1 - x0 + 3),
    j1 = Math.min(h, R.z1 - z0 + 3)
  for (let j = Math.max(0, R.z0 - z0 - 3); j < j1; j++)
    for (let i = Math.max(0, R.x0 - x0 - 3); i < i1; i++) {
      const k = j * w + i
      if (lies[k] !== n) continue
      const q = bright(x0 + i + 0.5, z0 + j + 0.5)
      sum[k * 3] += r * q
      sum[k * 3 + 1] += g * q
      sum[k * 3 + 2] += b * q
    }
}
let plain = null
/** What never changes: which room (its number in INDOORS, or -1) lies under every square metre, and how much light the lamps alone throw on it. Worked out once; hall.js asks for it while the worker is still building the house. */
export function lamplight() {
  if (plain) return plain
  const { x0, z0, w, h } = GROUND,
    lies = new Int8Array(w * h),
    sum = new Float32Array(w * h * 3)
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) lies[k++] = INDOORS.indexOf(roomAt(x0 + i + 0.5, z0 + j + 0.5, 1.4))
  for (const { room, x, z, reach, colour, bright } of LAMPS)
    shed(sum, lies, room, colour, (a, b) => bright * Math.exp(-((a - x) ** 2 + (b - z) ** 2) / (reach * reach * 0.42)))
  return (plain = { lies, sum })
}
/**
 * The light of the whole house as a small picture seen from above, one pixel to a metre: rgb is lamplight (coloured by the paintings, which glow), a is moonlight.
 * glow: for each place [r, g, b], or null where nothing shines.
 */
export function survey(glow = PLACES.map(() => WARM), out = new Uint8Array(GROUND.w * GROUND.h * 4)) {
  const { lies, sum: lamps } = lamplight(),
    sum = lamps.slice(),
    moon = INDOORS.map((name) => MOON[name] * 255)
  PLACES.forEach((p, i) => {
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    if (!glow[i]) return
    shed(sum, lies, p.room, glow[i], (x, z) => {
      const dx = x - p.x,
        dz = z - p.z,
        away = dx * s + dz * c,
        aside = Math.max(0, Math.abs(dx * c - dz * s) - p.w * 0.42)
      return Math.exp(-((Math.max(0, away) / 10.5) ** 2) - (aside / 6) ** 2) * smooth(-2.4, 0.5, away)
    })
  })
  for (let k = 0; k < lies.length; k++) {
    const n = lies[k]
    out[k * 4 + 3] = n < 0 ? OUTDOORS * 255 : moon[n]
    if (n >= 0) for (let q = 0; q < 3; q++) out[k * 4 + q] = Math.min(255, sum[k * 3 + q] * 170)
  }
  return out
}

/** The way visitors walk: a red runner through all the rooms and back. */
export const ROAD = [
  [0, 9, 0, 5, 0, 'plaza'],
  [-13, 13, 0, 5],
  [-29, 24, 0, 5],
  [-46, 31, 0, 5],
  [-62, 31, 0, 5],
  [-72, 23, 0, 5],
  [-73, 10, 0, 5],
  [-73, -2, height(-73, -2), 5],
  [-73, -12, height(-73, -12), 5],
  [-70, -23, LEVEL, 5],
  [-58, -26.5, LEVEL, 5],
  [-30, -26.5, LEVEL, 5],
  [0, -26.5, LEVEL, 5],
  [30, -26.5, LEVEL, 5],
  [58, -26.5, LEVEL, 5],
  [70, -23, LEVEL, 5],
  [73, -12, height(73, -12), 5],
  [73, -2, height(73, -2), 5],
  [73, 10, 0, 5],
  [72, 23, 0, 5],
  [62, 31, 0, 5],
  [46, 31, 0, 5],
  [29, 24, 0, 5],
  [13, 13, 0, 5]
]
