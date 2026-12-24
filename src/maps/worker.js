import { buildMap } from '../kit/world.js'
import { dress } from '../weather/moods.js'
import { find } from './list.js'
onmessage = async ({ data: { k, id, mood, plan } }) => {
  try {
    if (plan) (await import('./drawn.js')).remember(plan.steps, plan)
    const map = dress(await find(id), mood),
      { data, move } = buildMap(map)
    postMessage({ k, data }, move)
  } catch (e) {
    postMessage({ k, error: String(e?.stack || e) })
  }
}
