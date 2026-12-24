// The sheet of the day, and what is left of it afterwards: a few lines of plain text with the road in small coloured squares, to be sent to people.
import { today } from '../../maps/drawn/daily.js'
import { clock, num } from '../ink.js'
import { NAME } from '../name.js'

const DAYS = 'loose-lines-day',
  load = () => {
    try {
      return JSON.parse(localStorage.getItem(DAYS) || '{}')
    } catch {
      return {}
    }
  },
  save = (o) => {
    try {
      localStorage.setItem(DAYS, JSON.stringify(o))
    } catch {
      /* private mode: no memory */
    }
  }
/** The sheet of a day takes a moment to work out, so it is kept until the next one: { key, id, title, style }, or null if nobody has asked for it yet. */
export function sheetKept(key) {
  const q = load().sheet
  return q?.key === key ? q : null
}
export function keepSheet(key, q) {
  const sheet = { key, ...q }
  save({ ...load(), sheet })
  return sheet
}
/** If this map is today's sheet: its date. */
export const dayDriven = (id) => (sheetKept(today())?.id === id ? today() : null)
/** The best result on today's sheet, or null. */
export const doneToday = (key = today()) => {
  const o = load()
  return o.best?.key === key ? o.best : null
}
/** '2026-12-23' is 23 December. */
export const inWords = (key) => {
  const [, m, d] = key.split('-').map(Number)
  return `${d} ${'January February March April May June July August September October November December'.split(' ')[m - 1]}`
}

const PAPER = '⬜',
  ROAD = '⬛',
  SLIDE = '🟦',
  GOLD = '🟨'
/** The road as seen from above, in at most nine by nine squares: black where it was only driven, blue where the car slid, yellow where it slid in the gold. golds: [[time, on], ...] */
export function squares(S, golds = []) {
  const R = S.road,
    [x0, z0, x1, z1] = R.box,
    cell = Math.max(x1 - x0, z1 - z0) / 8.6,
    W = Math.max(3, Math.ceil((x1 - x0) / cell + 0.2)),
    H = Math.max(3, Math.ceil((z1 - z0) / cell + 0.2)),
    ox = (W * cell - (x1 - x0)) / 2,
    oz = (H * cell - (z1 - z0)) / 2,
    at = (x, z) => Math.min(H - 1, Math.floor((z1 - z + oz) / cell)) * W + Math.min(W - 1, Math.floor((x1 - x + ox) / cell)),
    long = new Float32Array(W * H),
    how = new Int8Array(W * H)
  for (let i = 0; i < R.n; i++) long[at(R.x[i], R.z[i])] += R.ds
  const gold = (t) => {
    let on = false
    for (const [when, v] of golds) {
      if (when > t) break
      on = v
    }
    return on
  }
  for (const [x, z, slide, t] of S.path) {
    if (slide < 0.22) continue
    const k = at(x, z)
    if (k >= 0 && k < how.length) how[k] = Math.max(how[k], gold(t) ? 2 : 1)
  }
  const rows = []
  for (let j = 0; j < H; j++)
    rows.push([...Array(W).keys()].map((i) => (long[j * W + i] < cell * 0.42 ? PAPER : [ROAD, SLIDE, GOLD][how[j * W + i]])).join(''))
  // no empty rows at the top or the bottom
  while (rows.length > 3 && ![...rows[0]].some((c) => c !== PAPER)) rows.shift()
  while (rows.length > 3 && ![...rows[rows.length - 1]].some((c) => c !== PAPER)) rows.pop()
  return rows.join('\n')
}
const PLACE = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Last, with style']
/** What there is to say about a run on the sheet of the day. map: the squares(), day: '2026-12-23'. */
export function report(S, r, map, day, address) {
  const facts =
    r.mode === 'race'
      ? [PLACE[r.place], clock(r.time, 1), `${num(r.score)} points`]
      : r.mode === 'trace'
        ? [`best lap ${clock(r.best, 2)}`]
        : [`${num(r.score)} points`, r.best ? `best lap ${clock(r.best, 1)}` : '']
  return [`${NAME.join(' ')}, ${inWords(day)}`, `“${S.map.name}”`, map, facts.filter(Boolean).join(' · '), address].join('\n')
}
/** Keep the best run of the day. Returns true if this is it. */
export function keepDay(key, r) {
  const o = load(),
    was = o.best?.key === key ? o.best : null,
    better = !was || (r.mode === 'race' ? !was.time || r.time < was.time : r.score > (was.score || 0))
  if (!better) return false
  o.best = { key, time: r.mode === 'race' ? r.time : was?.time, score: r.score, place: r.place }
  save(o)
  return true
}
