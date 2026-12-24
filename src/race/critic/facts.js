import { clamp } from '../../core/math.js'
import { moments } from '../moments.js'

/**
 * What really happened on a drive, in numbers, for somebody who wants to write about it. Nothing here is an opinion.
 * What happens after the finish does not count, so it does not matter when somebody asks.
 * result is what session.result() says. places are the stretches of the road that this sheet has names for: [[name, from, to], ...], from and to as shares of the way round.
 */
export function facts(result, session, places = THIRDS) {
  const S = session,
    T = S.tape,
    over = T?.notes.find((n) => n.e === 'finish')?.t ?? Infinity,
    M = T?.n > 0 ? moments(S).filter((m) => m.t + T.t0 <= over) : [],
    of = (what) => M.filter((m) => m.what === what),
    most = (what) => of(what).reduce((a, m) => Math.max(a, m.len || 0), 0),
    st = result.stats,
    used = (S.tools?.log || []).filter((n) => n.what === 'use' && n.by === 0),
    count = (name) => used.filter((n) => n.name === name).length
  return {
    mode: result.mode,
    map: result.map,
    mood: result.mood || '',
    page: result.page ? result.page + (result.whim || 0) : 0, // the page of the album: with every one of them the words go round. (whim: where they begin)
    stamp: result.stamp ?? 2,
    place: result.place || 0,
    of: result.of || 1,
    time: result.time || 0,
    secs: T ? Math.min(T.n / T.rate, over - T.t0) : 0,
    // sideways, in seconds: the longest hold in the gold, and the longest slide. circles: once round
    gold: most('gold'),
    slide: result.longest || 0,
    circles: of('figure').length,
    // off the ground, in seconds
    air: most('jump'),
    flown: most('plane'),
    // what was hit; people who were knocked over, and people who got out of the way
    smashed: st.smashed || 0,
    things: things(S, over),
    people: st.figures || 0,
    jumped: st.close || 0,
    // colour, as a share of the road
    colour: result.coverage || 0,
    flood: Math.floor(of('flood').reduce((a, m) => Math.max(a, m.far), 0) / 10) * 10, // metres that one chain painted when it was cashed in
    ...stretches(S, places),
    // and the rest
    undone: S.mode === 'free' ? 0 : clamp(3 - (S.undos ?? 3), 0, 3),
    swam: heard(T, 'water', over),
    horn: heard(T, 'horn', over),
    passed: of('pass').length,
    nibs: of('nib').length,
    hidden: S.data.nibs?.length || 0, // so many there are
    ramps: count('pencil'),
    ruled: count('ruler'),
    dropped: count('ink'),
    gates: used.filter((n) => n.name === 'eraser' && n.gate).length,
    giant: T?.notes.some((n) => n.e === 'finale') ? S.map.giant?.name || '' : ''
  }
}
/** How often something was heard that only the player's own car does. */
function heard(T, kind, over) {
  const k = T ? T.kinds.indexOf(kind) : -1
  if (k < 0) return 0
  const L = T.sounds
  let n = 0
  for (let i = L.first; i < L.n; i++) if (L.kind[i % L.cap] === k && L.what[i % L.cap] === 8 && L.t[i % L.cap] <= over) n++
  return n
}
/** What the player broke that has a name: { name: how many }. A house is made of many walls: whatever belongs together, or stands on top of each other, counts once. */
function things(S, over) {
  const D = S.data.solids,
    out = {},
    seen = new Set()
  for (const { i, t, by } of S.solids.log) {
    const name = by === 0 && t <= over && S.solids.name(i),
      o = i * 16
    if (!name || name === 'nib') continue
    const key = name + (D[o + 13] || `${Math.round(D[o] * 2)} ${Math.round(D[o + 1] * 2)}`)
    if (seen.has(key)) continue
    seen.add(key)
    out[name] = (out[name] || 0) + 1
  }
  return out
}
const THIRDS = [
  ['the first bend', 0.06, 0.2],
  ['the far side of the page', 0.42, 0.58],
  ['the last stretch', 0.8, 0.95]
]
/** How much colour each stretch has: parts, [[name, 0 to 1], ...]. white: the name of one that has next to none; full: of one that has it nearly everywhere. */
function stretches(S, places) {
  const R = S.road,
    { cells, cc, cw } = S,
    { x0, z0 } = S.data,
    p = {},
    parts = places.map(([name, a, b]) => {
      let n = 0,
        done = 0
      for (let s = a * R.length; s < b * R.length; s += 3)
        for (const side of [-0.3, 0, 0.3]) {
          R.at(s, 0, p)
          R.at(s, side * p.w, p)
          const q = cells[Math.floor((p.z - z0) / cc) * cw + Math.floor((p.x - x0) / cc)]
          if (q) n++
          if (q === 2) done++
        }
      return [name, n ? done / n : 0.5]
    }),
    by = parts.slice().sort((a, b) => a[1] - b[1]),
    last = by[by.length - 1]
  return { parts, white: by[0][1] < 0.05 ? by[0][0] : '', full: last[1] > 0.9 ? last[0] : '' }
}
