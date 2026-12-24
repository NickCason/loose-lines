import { CATALOGUE } from './catalogue.js'
import { FIRST, found, SECRET, SHEETS } from './index.js'

/**
 * What a visitor finds: which pictures hang, and in which sky. All of it follows from what has been driven so far, and is kept in the player's settings:
 *
 *   set.drives          so many times somebody has driven on a sheet
 *   set.skies[id]       { on: the sky it hangs in now, seen: [every sky it has been driven in] }
 *
 * A sky is the name of one of the map's moods; '' is the sheet as it always is.
 */
export const skiesOf = (id) => ['', ...Object.keys(CATALOGUE[id]?.skies || {})]

/** What is known about a sheet. Somebody who coloured it before there were skies has seen it as it always is. */
const past = (set, id) => set.skies?.[id] || (set.coverage?.[id] ? { seen: [''], on: skiesOf(id)[1] || '' } : { seen: [], on: '' })

/** The sky a sheet hangs in now. */
export function skyOf(set, id) {
  const { on } = past(set, id)
  return skiesOf(id).includes(on) ? on : ''
}

/** Has it been driven in this sky before? Without a sky: at all? */
export const known = (set, id, sky) => (sky === undefined ? !!past(set, id).seen?.length : !!past(set, id).seen?.includes(sky))

/** Hang it in another sky. */
export const choose = (set, id, sky) => {
  set.skies = { ...set.skies, [id]: { ...past(set, id), on: sky } }
}

/** So many drives; one for somebody who has played before they were counted. */
export const drives = (set) => set.drives ?? (set.pages ? 1 : 0)

/** Somebody has driven there. The next time it hangs in the next sky that nobody has seen yet, so that nobody misses the town at night; and when all of them have been seen, it stays as it was left. */
export function drove(set, id, sky = '') {
  set.drives = drives(set) + 1
  if (!CATALOGUE[id]) return
  const seen = [...new Set([...(past(set, id).seen || []), sky])]
  set.skies = { ...set.skies, [id]: { seen, on: skiesOf(id).find((s) => !seen.includes(s)) ?? sky } }
}

/** What may be entered in the museum: three pictures from the first day on, and with every drive the next cloth falls. In the list all of them are open from the start. */
export const hung = (set) => [...SHEETS.slice(0, FIRST.length + drives(set)), ...(found(set) ? [SECRET] : [])]
