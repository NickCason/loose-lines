import { MODS } from './list.js'
// The sheets. Each is a module: its look and people are read on the page, its drawing is built in a worker.
export const SHEETS = ['porto', 'sumi', 'works'],
  SECRET = 'fridge',
  NIBS = 5
/** The sheets a player may open. The fourth joins them when all the gold nibs on the other three have been found. set: the player's settings and records, of which only nibs { id: [which ones] } matters. */
export const found = (set) => SHEETS.every((id) => new Set(set?.nibs?.[id]).size >= NIBS)
export const sheetsFor = (set) => (found(set) ? [...SHEETS, SECRET] : SHEETS)
export const loadMap = async (id) => (await MODS[id]()).default
let worker,
  n = 0
const waiting = new Map()
/** Build a map off the main thread. Falls back to building here if workers are not to be had. */
export async function buildSheet(id) {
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
      worker.postMessage({ k, id })
    })
  } catch (e) {
    console.warn('building on the page:', e.message)
    const { buildMap } = await import('../kit/world.js')
    return buildMap(await loadMap(id)).data
  }
}
