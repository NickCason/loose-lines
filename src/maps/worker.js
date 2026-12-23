import { buildMap } from '../kit/world.js'
import { MODS } from './list.js'
onmessage = async ({ data: { k, id } }) => {
  try {
    const map = (await MODS[id]()).default,
      { data, move } = buildMap(map)
    postMessage({ k, data }, move)
  } catch (e) {
    postMessage({ k, error: String(e?.stack || e) })
  }
}
