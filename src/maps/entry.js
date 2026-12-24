import { Road } from '../core/road.js'

/** What the catalogue says about a sheet. skies: { mood: [name, line] }, in the order in which they come round (visit.js). length: metres. way: the road from above, x y x y …, on a page a thousand wide, start first. */
export function entry(map) {
  const road = new Road(map.road),
    [x0, z0, x1, z1] = road.box,
    k = 1000 / Math.max(x1 - x0, z1 - z0),
    skies = {},
    way = []
  for (const id in map.moods || {}) skies[id] = [map.moods[id].name, map.moods[id].line]
  // north is up, and x grows to the west
  const from = Math.round((map.start || 0) / road.ds),
    step = Math.max(1, Math.round(14 / road.ds))
  for (let j = 0; j < road.n - step / 2; j += step) {
    const i = (from + j) % road.n
    way.push(Math.round((x1 - road.x[i]) * k), Math.round((z1 - road.z[i]) * k))
  }
  return {
    no: map.no,
    name: map.name,
    line: map.tagline || '',
    skies,
    length: Math.round(road.length),
    way: way.join(' '),
    ...(map.stamps && { stamps: map.stamps })
  }
}
