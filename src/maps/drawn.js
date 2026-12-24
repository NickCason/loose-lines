// The blank sheet. A map that nobody drew beforehand: it is made from a recipe, which is a line somebody drew with a finger, a kind of paper and a name. The recipe is the name of the map: the text after #track= in a link.
import { hashStr } from '../core/math.js'
import { unpackTrack } from '../core/pack.js'
import { ground } from './drawn/ground.js'
import { plan } from './drawn/line.js'
import { survey } from './drawn/site.js'
import { MOODS, STYLES } from './drawn/styles.js'
import { lay } from './drawn/track.js'

const kept = new Map() // the same line is asked for by the drawing table, by the cover and by the game
/** The plan of a line, worked out once. */
export function planned(steps) {
  const key = steps.join()
  if (!kept.has(key)) {
    if (kept.size > 80) kept.clear()
    kept.set(key, plan(steps))
  }
  return kept.get(key)
}
/** The drawing table has its plans worked out in a worker (drawn/planner.js), and hands them over here. */
export const remember = (steps, p) => kept.set(steps.join(), p)
/** A name as the pens of the kit can write it (kit/letters.js): in capitals, without accents they do not know. Letters from elsewhere stay on the title, but cannot be put on a sign. */
const onSigns = (title) => {
  const known = /^[A-Z0-9 .,!?'":+=/()%&#×°*Ø→←↑_€$ÈÉÀÌÒÙŌŪ-]$/
  return (
    [
      ...title
        .toUpperCase()
        .replace(/[‘’`´]/g, "'")
        .replace(/[“”„«»]/g, '"')
        .replace(/[–—]/g, '-')
    ]
      .map((c) => (known.test(c) ? c : c.normalize('NFD')[0]))
      .filter((c) => known.test(c))
      .join('')
      .trim() || 'UNTITLED'
  )
}
/** The map for a recipe. The world depends on the line and the paper only: another title is another sign over the start, and nothing else. */
export async function sheet(id) {
  const recipe = unpackTrack(id),
    style = STYLES[recipe?.style]
  if (!style) throw new Error('not a track: ' + String(id).slice(0, 40))
  const S = await style.load(),
    seed = hashStr(style.id + recipe.steps.join()),
    title = recipe.title || 'Untitled',
    T = lay(planned(recipe.steps), S.lie),
    lies = ground(T, S.land(T))
  return {
    no: 'of your own',
    tagline: 'Drawn by hand. Driven once.',
    ...(typeof S.sheet === 'function' ? S.sheet(T) : S.sheet),
    id,
    name: title,
    seed,
    drawn: style.id,
    moods: style.moods,
    today: MOODS[recipe.mood], // see src/weather/moods.js
    road: T.road,
    bridges: T.bridges,
    start: T.start,
    ...lies,
    build(w) {
      const k = survey(w, T, { ...recipe, seed, title, sign: onSigns(title) })
      S.grow(k)
    }
  }
}
