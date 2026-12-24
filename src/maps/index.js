import { dress } from '../weather/moods.js'
import { find } from './list.js'
// The sheets. Each is a module: its look and people are read on the page, its drawing is built in a worker.
export const SHEETS = ['porto', 'sumi', 'works', 'blackout', 'margins', 'quiet', 'issue'],
  FIRST = SHEETS.slice(0, 3), // they hang in the museum from the first day on (visit.js), and what is hidden on them leads to the secret one
  SECRET = 'fridge',
  NIBS = 5
/** The sheets a player may open. The secret one joins them when all the gold nibs on the first three have been found. set: the player's settings and records, of which only nibs { id: [which ones] } matters. */
export const found = (set) => FIRST.every((id) => new Set(set?.nibs?.[id]).size >= NIBS)
export const sheetsFor = (set) => (found(set) ? [...SHEETS, SECRET] : SHEETS)
/** theme.ink is the colour of the ink, or a style of its own (docs/INK.md): then the colour is theme.pen. Whoever asks for a map finds the colour in theme.ink as always, and the style in theme.style. */
const inked = (map) =>
  typeof map.theme?.ink === 'object' ? { ...map, theme: { ...map.theme, style: map.theme.ink, ink: map.theme.pen ?? 0x2b2730 } } : map
/** mood: one of map.moods, if it is to be opened in another light (src/weather/moods.js). */
export const loadMap = async (id, mood) => inked(dress(await find(id), mood))
let worker,
  n = 0
const waiting = new Map()
/** Build a map off the main thread. Falls back to building here if workers are not to be had. plan: of a drawn track, if it has been worked out already (drawn.js). */
export async function buildSheet(id, mood, plan) {
  try {
    worker ||= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    return await new Promise((ok, no) => {
      const k = ++n
      waiting.set(k, [ok, no])
      worker.onmessage = (e) => {
        const w = waiting.get(e.data.k)
        waiting.delete(e.data.k)
        if (!w) return
        e.data.error ? w[1](new Error(e.data.error)) : w[0](e.data.data)
      }
      worker.onerror = (e) => {
        for (const w of waiting.values()) w[1](new Error(e.message || 'worker failed'))
        waiting.clear()
        worker = null
      }
      worker.postMessage({ k, id, mood, plan })
    })
  } catch (e) {
    console.warn('building on the page:', e.message)
    const { buildMap } = await import('../kit/world.js')
    return buildMap(await loadMap(id, mood)).data
  }
}
