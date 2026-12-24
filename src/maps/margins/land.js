// Two pages lying open, as land: they swell toward the middle, sink into the gutter, and end in the edges of the leaves below. All in the reader's u (to the right) and v (up); the world has x = -u, z = v.
import { noise2, smooth } from '../../core/math.js'

export const PAGE = [-187, -128, 187, 128], // left, bottom, right, top
  CURL = 268 // beyond u - v = CURL the corner of the page has rolled itself up
/** Painted water, which has run off the edge of the page: the outer margin at the head of the left page. */
export const SEA = { u: -157, v0: 24, v1: 122, y: -1.3 }
/** Columns of text [left, bottom, right, top]; the last is the one still being written. */
export const BLOCKS = [
    [-104, 60, -34, 81],
    [-133, -50, -26, 1],
    [-58, 12, -26, 48],
    [76, 30, 108, 74],
    [26, -6, 57, 52],
    [24, -78, 134, -29]
  ],
  ROWS = 7,
  DONE = -50 // so far down has the scribe come

/** The swell of a page a metres from the gutter. */
export const swell = (a) => (a < 29 ? -6.6 + 9.8 * smooth(0, 29, a) : 3.2 * (1 - smooth(29, 92, a)))
/** Metres inside the water; negative: metres from it. */
const wet = (u, v) =>
  Math.min(SEA.u - u + 3.5 * noise2(v * 0.055, 4.2) - 3, v - SEA.v0 + 6 * noise2(u * 0.05, 1.7), SEA.v1 - v + 5 * noise2(u * 0.05, 8.3))
export function height(x, z) {
  const u = -x,
    out = Math.max(Math.abs(u) - PAGE[2], Math.abs(z) - PAGE[3]),
    curl = (u - z - CURL) / 1.414
  let y = swell(Math.abs(u)) + 0.12 * noise2(x * 0.03, z * 0.03)
  // leaf under leaf, all round
  for (const [a, h] of [
    [0, 1.5],
    [10, 1.3],
    [21, 1.6]
  ])
    y -= h * smooth(a, a + 5, out)
  if (out < 1 && curl > 0) y -= 1.4 * smooth(0, 5, curl)
  const sea = wet(u, z)
  return sea > -4 ? y + (SEA.y - y) * smooth(-4, 0, sea) : y
}
export const surface = (x, z) => (wet(-x, z) > 0.6 ? 'water' : 'gravel')
