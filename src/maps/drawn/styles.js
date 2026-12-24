import { BLUEPRINT, BRUSH, CRAYON, PEN } from '../../weather/presets.js'

/**
 * The papers a drawn track can be drawn on. A style is one small module, src/maps/drawn/<name>.js, that says how a world grows round any road:
 *
 *   export const lie = { hill(x, z, half), dig, floor, kind(town, x, z) }     how the road lies in the country: height of the land it follows; how many metres the lower road may go down under a bridge (0 on flat ground), and to what level at most; what it is paved with, by how much of a town there is (0..1)
 *   export function land(T) → { height(x, z), surface(x, z, out, y), water(x, z), sea, margin, verge }     the country between the roads (see ground.js)
 *   export const sheet = { … } or (T) => ({ pal, theme, movers, figures, music, water, person, … })     everything else a map has (docs/KIT.md); usually borrowed from the sheet of the same name
 *   export function grow(k)     draws it all. k is the survey of the place (site.js): corners, straights, what the loops enclose, what a driver looks at, where the town is. k.recipe.sign is the name of the track in letters that the kit can write
 *
 * What grow() must see to: a gate across the start with the title on it; signs on the outside of every corner, and something tempting on the inside; sides and legs for the bridges; something to jump over or through; the middle of the track; a crowd, birds, things that move; the spots hero, menu and four more.
 * Its order in this list is its number in every link that was ever sent: new styles go at the end.
 */
export const STYLES = [
  { id: 'porto', name: 'Pen and watercolour', moods: PEN, load: () => import('./porto.js') },
  { id: 'sumi', name: 'Brush and ink', moods: BRUSH, load: () => import('./sumi.js') },
  { id: 'works', name: 'Blueprint', moods: BLUEPRINT, load: () => import('./works.js') },
  { id: 'fridge', name: 'Wax crayon', moods: CRAYON, load: () => import('./fridge.js') }
]
/** Weather by its number in a recipe. What it does to which paper is in src/weather/presets.js; on a paper that does not know it, nothing happens. New ones go at the end, for the same reason. */
export const MOODS = ['', 'rain', 'night', 'snow', 'storm', 'glitter', 'evening']
/** The numbers of the weather that a style knows, 0 (none) first. */
export const weathers = (style) => MOODS.flatMap((m, i) => (!i || STYLES[style].moods[m] ? [i] : []))
