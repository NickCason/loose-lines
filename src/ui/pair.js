// What is written about a page that two people have drawn. r: the result of a drive for two (src/race/duo.js): r.two holds what each of them did, r.won says whose it is (-1: nobody's).
import { clock, hex } from './ink.js'
const PLACE = ['', 'first', 'second', 'third', 'fourth', 'fifth'],
  share = (q) => Math.round(q.share * 100) + ' %'

/** "Ida and Leo". */
export const signed = (r) => r.two.map((q) => q.name).join(' and ')
/** The one with the longest slide: that is the one the reviewer points at. */
export const longest = (r) => (r.two[1].longest > r.two[0].longest ? 1 : 0)
/** Two rows of the title block: [what, how much, a word in the corner, the colour it is written in]. */
export function rows(r) {
  const [a, b] = r.two,
    laps = r.two.filter((q) => q.best).sort((x, y) => x.best - y.best),
    each = (f, word) => r.two.map((q, k) => [q.name, f(q), r.won === k ? word : '', hex(q.crayon)]),
    sum = (what) => a.stats[what] + b.stats[what],
    lap = ['best lap', clock(laps[0]?.best, 2), laps[0]?.name || '']
  return [
    r.mode === 'race'
      ? [...each((q) => PLACE[q.place] || '–', 'won'), ['time', clock(Math.min(a.time, b.time), 1)], lap]
      : [
          ...each(share, 'more of it'),
          ['still white', Math.max(0, 100 - Math.round(a.share * 100) - Math.round(b.share * 100)) + ' %'],
          lap
        ],
    [
      ['longest slide', Math.max(a.longest, b.longest).toFixed(1) + ' s', r.two[longest(r)].name],
      ['people scribbled over', sum('figures')],
      ['houses with new doors', sum('houses')],
      ['page coloured', Math.round(r.coverage * 100) + ' %']
    ]
  ]
}
/** The same in one line. */
export const line = (r) => r.two.map((q) => `${q.name} ${r.mode === 'race' ? PLACE[q.place] : share(q)}`).join(', ')
/** A headline, and what the reviewer has to say about it. */
export function verdict(r) {
  if (r.mode === 'free') return ['done', 'Two hands, one page.']
  if (r.won < 0) return ["it's a draw", 'Nobody can say where one line ends and the other begins.']
  const name = r.two[r.won].name
  return r.mode === 'race'
    ? [name, 'was first over the line. The other line is just as long.']
    : [name, 'has more of it. But it took two to fill it.']
}
