// Works beside the drawing table, so that the little car never stops: a line becomes a plan, with pictures of it on the way there; and the sheet of the day.
import { sheetOf } from './daily.js'
import { plan, settle } from './line.js'
onmessage = ({ data: { k, steps, day } }) => {
  try {
    if (day) return postMessage({ k, v: sheetOf(day) })
    const v = plan(steps),
      frames = []
    settle(v.Q, v.L, { show: frames })
    postMessage({ k, v: { ...v, frames } })
  } catch (e) {
    postMessage({ k, error: String(e?.stack || e) })
  }
}
