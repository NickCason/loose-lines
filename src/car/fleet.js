import { TUNE } from './physics.js'
import { TUNES } from './tunes.js'

/** Eight inks that suit every finished car: lacquer, second colour, rims. */
export const PAINTS = [
  { id: 'sanguine', name: 'Sanguine', c: 0xd8321f, c2: 0xf4efe2, rim: 0xc9a25a },
  { id: 'prussian', name: 'Prussian', c: 0x163e7a, c2: 0xf2c230, rim: 0xd8dbe0 },
  { id: 'viridian', name: 'Viridian', c: 0x0f6b52, c2: 0xf0e2c0, rim: 0xc9a25a },
  { id: 'gamboge', name: 'Gamboge', c: 0xf2b21b, c2: 0x20222c, rim: 0x33343c },
  { id: 'opera', name: 'Opera Rose', c: 0xe8468c, c2: 0xfaf4ea, rim: 0xf4f1ea },
  { id: 'payne', name: "Payne's Grey", c: 0x3c4756, c2: 0xd8321f, rim: 0xb9bec8 },
  { id: 'chinese', name: 'Chinese White', c: 0xf3f0e8, c2: 0xd8321f, rim: 0x2b2c34 },
  { id: 'lamp', name: 'Lamp Black', c: 0x1b1b20, c2: 0xc9a25a, rim: 0xc9a25a }
]

/**
 * Every car that can be driven.
 *
 * id      what the game calls it: in the settings, in an address (?car=brick), and in tunes.js
 * kind    'finished': modelled, painted and polished: public/car/<model>.glb, <model>_lo.glb and <model>_ink.json
 *         'pencil': one of the rivals, drawn like all the others. model: which of them (src/race/rivals/index.js)
 * tune    how it drives: the key in tunes.js
 * unlock  null: yours from the start. { beat: '4H' }: yours once you have finished a race ahead of that pencil
 * line    all there is to say about it, on the slip in the garage
 * see     how much its glass hides, next to that of the first car
 * inks    its own colours, offered before the eight that every finished car can have
 */
export const FLEET = [
  { id: 'ray', name: 'Fair Copy', kind: 'finished', model: 'ray', tune: 'ray', unlock: null, line: 'The one that was finished.' },
  {
    id: 'needle',
    name: 'Needle',
    kind: 'finished',
    model: 'needle',
    tune: 'needle',
    unlock: null,
    line: 'For long straight lines.',
    see: 0.75,
    inks: [
      { id: 'midnight', name: 'Midnight', c: 0x17305f, c2: 0xf0e4c8, rim: 0xc9a25a },
      { id: 'oxblood', name: 'Oxblood', c: 0x6b1420, c2: 0xefe3cb, rim: 0xd8dbe0 }
    ]
  },
  {
    id: 'brick',
    name: 'Brick',
    kind: 'finished',
    model: 'brick',
    tune: 'brick',
    unlock: null,
    line: 'Goes sideways with the luggage in.',
    see: 0.6,
    inks: [
      { id: 'mustard', name: 'Mustard', c: 0xe0a62c, c2: 0xf4ead2, rim: 0xf4f1ea },
      { id: 'bottle', name: 'Bottle Green', c: 0x14402f, c2: 0xf0e4c8, rim: 0xc9a25a },
      { id: 'mortar', name: 'Brick and Mortar', c: 0x9a4a36, c2: 0xe2d8c6, rim: 0xf4f1ea },
      { id: 'powder', name: 'Powder Blue', c: 0x7ea8c0, c2: 0xf6efdf, rim: 0xc9a25a }
    ]
  },
  ...['4H', '2H', 'HB', '2B', '6B'].map((grade, i) => ({
    id: ['h4', 'h2', 'hb', 'b2', 'b6'][i],
    grade,
    kind: 'pencil',
    model: i,
    tune: ['h4', 'h2', 'hb', 'b2', 'b6'][i],
    unlock: { beat: grade }
  }))
]
const GRAPHITE = { id: 'graphite', name: 'Graphite', c: 0x57545f, c2: 0xfdf8ea, rim: 0x57545f }
/** What a car can be painted with: its own colours first, then the eight. A pencil can have a coloured lead instead of a grey one; only white would not show. */
export const inksOf = (car) =>
  car.kind === 'pencil' ? [GRAPHITE, ...PAINTS.filter((q) => q.id !== 'chinese')] : [...(car.inks || []), ...PAINTS]
/** What it is painted with. set: the player's settings; set.paints holds one choice per car, set.paint is that of the first (it was there before there were others). */
export const paintOf = (car, set) => {
  const inks = inksOf(car),
    id = set.paints?.[car.id] ?? (car.kind === 'pencil' || car.inks ? null : set.paint)
  return { ...(inks.find((q) => q.id === id) || inks[0] || PAINTS[0]), stripes: !!set.stripes }
}
/** Is it yours already? set.beaten: which pencils you have finished ahead of, by number (Game._finish). */
export const isYours = (car, set) => !car.unlock || !!set.beaten?.[FLEET.find((c) => c.grade === car.unlock.beat).model]
/** How many have become yours since you were last in the garage (set.seen.cars: how many there were then). */
export const arrivals = (set) => FLEET.filter((c) => isYours(c, set)).length - (set.seen?.cars ?? FLEET.filter((c) => !c.unlock).length)
/** The car with that name, or the first one. */
export const carOf = (id) => FLEET.find((c) => c.id === id) || FLEET[0]
/** All its numbers for physics.js, and only those that differ from the first car's. */
export const tuneOf = (car) => TUNES[car?.tune] || {}
export const numbersOf = (car) => ({ ...TUNE, ...tuneOf(car) })
