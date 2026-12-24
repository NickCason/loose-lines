import { PAINTS } from '../car/fleet.js'

/** Which colour somebody draws with: two people on one page (duo.js), or somebody whose lap came in a link (post.js). */

/** Paints that are easily told apart, by everybody: blue and yellow are, red and green are not. */
const PARTNER = {
  sanguine: 'prussian',
  prussian: 'gamboge',
  viridian: 'gamboge',
  gamboge: 'prussian',
  opera: 'prussian',
  payne: 'gamboge',
  chinese: 'prussian',
  lamp: 'sanguine'
}
export const partner = (paint) => PAINTS.find((p) => p.id === PARTNER[paint?.id]) || PAINTS[1]
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255],
  /** Light and dark, blue and yellow, and a little red and green: how colours differ for nearly everybody. */
  look = (c) => {
    const [r, g, b] = rgb(c),
      y = 0.4 * r + 0.6 * g
    return [y, b - y, 0.35 * (r - g)]
  },
  apart = (a, b) => look(a).reduce((s, v, i) => s + Math.abs(v - look(b)[i]), 0),
  /** The same colour as a chalk, for dark paper. */
  chalk = (c) => {
    const top = Math.max(...rgb(c), 1)
    return rgb(c).reduce((s, v) => s * 256 + Math.round(((v * 245) / top) * 0.8 + 51), 0)
  }
/** A crayon for each car: the colour of its paint, or its second one, or whatever else is in the box, if the paper, the pen or the other crayon would swallow that. */
export function crayons(paints, theme) {
  const paper = theme.paper ?? 0xf6efdf,
    dark = look(paper)[0] < 130,
    out = []
  for (const p of paints) {
    const box = [p.c, p.c2, p.rim, ...PAINTS.map((q) => q.c)].map((c) => (dark ? chalk(c) : c)),
      room = (c) => Math.min(apart(c, paper) - 90, dark ? 999 : apart(c, 0x2b2730) - 45, ...out.map((o) => apart(c, o) - 120))
    out.push(box.find((c) => room(c) > 0) ?? box.reduce((a, c) => (room(c) > room(a) ? c : a)))
  }
  return out
}
