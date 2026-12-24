// Porto Storto at night: the festa. Strings of paper lanterns over the streets, a lamp on every boat. Whatever is drawn in material('lamp') or material('window') shines by itself: see src/weather/lights.js.
import { rng } from '../../core/math.js'
import { afloat, pole, string } from '../../weather/build.js'
import { pupils } from './cat.js'

export function lanterns(w) {
  const r = rng('porto night'),
    g = w.s,
    /** Across the road at s. left, right: metres from its edges to the ends; a pole, if nothing is there to tie it to. */
    over = (s, n, { left = 1.4, right = 2.2, y = 7.2, poles = 'l', skew = 1 } = {}) =>
      w.onRoad(s, 0, (_, p) => {
        const a = p.w / 2 + left,
          b = -p.w / 2 - right,
          h = y + r.range(-0.25, 0.35)
        let on = 0
        if (poles.includes('l')) on = pole(g, a, h + 0.1)
        if (poles.includes('r')) on = pole(g, b, h + 0.1)
        string(w, r, [a, h, 0], [b, h + r.range(-0.2, 0.7), r.range(-1.6, 1.6) * skew], n, on)
      })
  // the quay: from the houses to poles on the edge of the water
  for (let s = 26; s < 228; s += 12.6) if (Math.abs(s - 96) > 5) over(s, 6, { left: 4.6, right: 5.1, y: 7.4 })
  for (const s of [246, 262, 278]) over(s, 6, { left: 1.4, right: 3.2, y: 7, poles: 'lr' })
  // the alleys: low, and close together. On the left they stay clear of the houses, because somebody drives over those roofs
  for (const s of [300, 322, 337, 361, 376, 390, 409]) over(s, 4, { left: 0.75, right: 2.2, y: 6.3 })
  // round the fountain
  for (const s of [434, 446, 458, 470, 482, 494, 507]) over(s, 6, { left: 1.6, right: 1.4, y: 7.2, poles: 'lr' })
  for (const s of [524, 547, 565, 580]) over(s, 4, { left: 1.2, right: 2.3, y: 6.8 })
  for (const s of [596, 608, 620, 632, 644]) over(s, 5, { left: 1.4, right: 1.4, y: 7, poles: 'lr' })
  for (const s of [660, 676, 692, 708, 726, 744]) over(s, 4, { left: 1.3, right: 1.3, y: 6.8, poles: 'lr' })
  // up on the hill they hang farther apart
  for (const s of [770, 806, 846, 884, 924, 958]) over(s, 4, { left: 1.4, right: 1.4, y: 6.8, poles: 'lr' })
  for (const s of [1072, 1090, 1108, 1126]) over(s, 5, { left: 1.6, right: 1.6, y: 7, poles: 'lr' })
  // and candles in paper boxes, all over the harbour
  afloat(w, { n: 60, near: 60 })
  pupils(w)
}
