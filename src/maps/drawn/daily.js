// The sheet of the day: a line, a paper and a title, made from the date alone, the same everywhere. Half the days it is a thing drawn in one line, half the days it is just a good road.
import { packTrack } from '../../core/pack.js'
import { rng } from '../../core/math.js'
import { crossings, even, plan, spread, take } from './line.js'
import { MOODS } from './styles.js'
import { title } from './titles.js'

/** Things that can be drawn without lifting the pencil, on a page ten by ten, y down; and what the picture is called. sharp: corner to corner, not round. */
const THINGS = {
  fish: [
    ['Nearly a Fish', 'The One That Got Away', 'Catch of Several Days Ago'],
    '9,2.2 6.5,4.6 3.5,6.7 .8,5 3.5,3.2 6.5,5.2 9,7.8 8.3,5 9,2.2'
  ],
  duck: [
    ['Weather for Ducks', 'Not Listening, Duck', 'Portrait of Somebody’s Aunt'],
    '.6,4.2 2,3.9 2.2,2.4 3.6,1.6 5,2.4 4.9,4 4.2,5.2 6.2,5.4 8,4.8 9.6,3.8 9.2,6.6 7.4,8.4 4,8.6 2.2,7.2 2.3,5.6 .6,4.2'
  ],
  teapot: [
    ['The Teapot Incident', 'Short and Stout', 'Four O’Clock, Roughly'],
    '1,3.2 2.4,3 3,4.8 3.3,3.6 4.6,2.9 4.9,1.9 5.9,1.9 6.2,2.9 7.4,3.6 8.7,3.3 9.6,4.6 9,6.2 7.6,6.6 6.9,8.2 3.9,8.2 3,6.9 1.9,5.4 1,3.2'
  ],
  whale: [
    ['A Whale of a Sunday', 'Thar She Goes', 'Slightly Too Big for the Bath'],
    '.8,6.4 1.4,4.4 3.4,3.4 5.8,3.9 7.6,5.2 8.3,3.8 7.2,2 9,2.6 10,1 10,3.8 9.3,5.8 8,7.4 5,8.2 2.2,8 .8,6.4'
  ],
  cat: [
    ['The Cat Would Like a Word', 'Knocked It Off the Table', 'Not My Cat'],
    '1,3.2 1,.6 3.2,2.3 5,2 6.8,2.3 9,.6 9,3.2 9.4,5.6 8,8 5,9 2,8 .6,5.6 1,3.2'
  ],
  mitten: [
    ['Has Anyone Lost This', 'One of a Pair', 'Lost Property'],
    '2,9.4 1.8,6 .5,4.4 1.3,3 2.8,4 3,2.2 4.4,.8 6.4,.9 7.6,2.6 7.6,6 7.2,9.4 2,9.4'
  ],
  arrow: [['This Way, Possibly', 'You Cannot Miss It', 'One Way or Another'], '.6,3.6 5.4,3.6 5.4,1 9.8,5 5.4,9 5.4,6.4 .6,6.4 .6,3.6', 1],
  bone: [
    ['Buried by Somebody', 'Good Boy', 'A Bone to Pick'],
    '2.8,3.9 7.2,3.9 7.3,2.4 8.7,1.7 9.8,3 9.1,5 9.8,7 8.7,8.3 7.3,7.6 7.2,6.1 2.8,6.1 2.7,7.6 1.3,8.3 .2,7 .9,5 .2,3 1.3,1.7 2.7,2.4 2.8,3.9'
  ],
  crown: [
    ['Uneasy Lies the Road', 'His Majesty’s Corners', 'Heavy Is the Right Foot'],
    '1,8.8 .6,2.2 3.2,5.6 5,1 6.8,5.6 9.4,2.2 9,8.8 1,8.8',
    1
  ],
  boat: [['Small Craft Warning', 'Ship, Not to Scale', 'Red Sky, Late Lunch'], '.6,6.6 4.4,6.6 4.4,.8 9,6.6 9.8,6.6 8,9 2.4,9 .6,6.6', 1],
  bulb: [
    ['Bright Idea, Seldom Used', 'How Many Does It Take', 'It Came to Me in the Bath'],
    '4,9.6 3.8,7.2 2.1,5.2 1.8,3 3.3,1 5.2,.5 7.1,1.1 8.3,3.2 7.9,5.4 6.3,7.2 6.1,9.6 4,9.6'
  ],
  apple: [
    ['One a Day', 'Upon My Head', 'The Teacher Has Three'],
    '5,2.7 3.6,2 1.6,2.8 .9,5 1.8,7.8 3.6,9.2 5,8.6 6.4,9.2 8.2,7.8 9.1,5 8.4,2.8 6.6,2 7,.2 5.4,.9 5,2.7'
  ],
  mushroom: [
    ['Ask Before Eating', 'Not Much Room', 'A Fungus Among Us'],
    '3.8,9.2 4,5.8 1,6 .8,3.8 3,1.4 5.2,.8 7.4,1.4 9.4,3.8 9.2,6 6.2,5.8 6.6,9.2 3.8,9.2'
  ],
  rabbit: [
    ['Late, Very Late', 'All Ears', 'It Went Down a Hole'],
    '2,9 1.2,6.8 2.6,4.8 1.7,1.4 2.7,.4 4.2,3.8 5.6,3.8 7,.4 8.1,1.4 7.2,4.8 8.6,6.8 7.8,9 2,9'
  ],
  key: [
    ['Under the Flowerpot', 'Which One Was It', 'Fits Something'],
    '4.4,4 9.6,4 9.6,7.4 8,7.4 8,6 6.6,6 6.6,7 5.4,6 4.4,6 3.6,7.4 1.8,7.6 .4,6.2 .4,3.8 1.8,2.4 3.6,2.6 4.4,4'
  ],
  elephant: [
    ['Somebody Has to Say It', 'In the Room', 'He Remembers You'],
    '.6,9 1.4,5.8 .8,3.9 2.4,2.1 4.6,2.5 7.6,2.5 9.4,4.2 9.4,9 7.4,9 7.2,7 4.8,7 4.6,9 3,9 2.8,6.4 2,7 1.9,9.4 .6,9'
  ],
  dinosaur: [
    ['Not Extinct, Only Late', 'Before the Meteor', 'Short Arms, Long Road'],
    '.4,8.6 2.8,6.6 4.4,4.4 6.1,4.2 6.8,2.2 7.3,.6 9.2,.5 9.8,2 8.5,2.7 8.4,5 8.2,9 6.7,9 6.4,7.4 5.1,7.4 4.8,9 3.4,9 3.1,7.8 .4,8.6'
  ],
  cloud: [
    ['Chance of Drift', 'Shaped Like a Cloud', 'Silver Lining, Extra'],
    '2,7.6 .5,6.1 1.5,4.4 3,4.2 3.8,2.1 6,1.7 7.3,3.5 9,3.8 9.7,5.7 8.6,7.6 2,7.6'
  ],
  hat: [
    ['Keep It Under Your Hat', 'I Will Eat This', 'Gentleman, Partly Visible'],
    '.4,7 2.6,6.8 2.8,2.2 5,1.3 7.3,2.2 7.5,6.8 9.6,7 8.6,8.6 5,9.1 1.4,8.6 .4,7'
  ],
  pan: [
    ['Out of the Frying Pan', 'Two Eggs, Sunny Side Up', 'Do Not Touch the Handle'],
    '.4,4.1 4.7,4.1 5.4,2.4 7.3,1.6 9.2,2.6 9.8,5 9.2,7.4 7.3,8.4 5.4,7.6 4.7,5.9 .4,5.9 .4,4.1'
  ],
  bolt: [
    ['The Shortest Way to the Ground', 'Seldom Strikes Twice', 'Shocking, Really'],
    '5.6,.4 1.4,5.7 4.4,5.7 2.6,9.8 8.8,4 5.6,4 8,.4 5.6,.4',
    1
  ],
  puzzle: [
    ['The Missing One', 'Under the Sofa', 'Nearly Finished'],
    '1.2,3 3.9,3 3.5,1.6 4.8,.5 6.1,1.6 5.7,3 8.2,3 8.2,5.4 9.6,5 10,6.3 9.6,7.6 8.2,7.2 8.2,9.6 1.2,9.6 1.2,3'
  ],
  boot: [['Made for Walking', 'The Other Foot', 'Laces Not Included'], '2,.8 5.2,.8 5.4,4.8 9,6 9.6,8.9 2,8.9 2,.8'],
  ghost: [
    ['It Was Like That Already', 'Nobody Lives Here', 'Boo, He Said'],
    '1.6,9.4 1.6,4.2 3,1.4 5,.7 7,1.4 8.4,4.2 8.4,9.4 6.7,7.4 5,9.4 3.3,7.4 1.6,9.4'
  ],
  tree: [
    ['It Was Up When We Got Here', 'Needles Everywhere', 'Leave It Until March'],
    '5,.2 8,3.7 6.4,3.7 8.9,6.7 7.2,6.7 9.6,9.6 .4,9.6 2.8,6.7 1.1,6.7 3.6,3.7 2,3.7 5,.2',
    1
  ],
  heart: [
    ['Yours, Slightly Skidding', 'All My Love, and Corners', 'Heart, Not to Scale'],
    '5,9.2 1.4,5.8 .6,3.4 1.8,1.4 3.6,1.2 5,3 6.4,1.2 8.2,1.4 9.4,3.4 8.6,5.8 5,9.2'
  ],
  star: [
    ['Five Points, No Licence', 'Wish You Were Here', 'Sheriff’s Day Off'],
    '5,.2 6.5,3.6 9.9,3.9 7.3,6.3 8.2,9.7 5,7.8 1.8,9.7 2.7,6.3 .1,3.9 3.5,3.6 5,.2',
    1
  ],
  bow: [['Somebody’s Shoelace', 'Tied by a Professional', 'Gift, Unsuitable'], '5,5 1.6,1.8 .6,5 1.6,8.2 5,5 8.4,1.8 9.4,5 8.4,8.2 5,5'],
  ampersand: [
    ['And Another Thing', 'Et Cetera', 'You, Me and the Road'],
    '9,9.2 3.6,3.6 3.3,1.6 4.8,.6 6.4,1.6 6,3.4 2,5.9 1.2,7.7 2.6,9.4 5,9 7.6,6.4 8.6,4.6'
  ],
  scissors: [
    ['Do Not Run with These', 'Cut Along the Line', 'Snip'],
    '9.6,1.2 4.4,5.8 2,5.6 .5,7.2 1.4,9.2 3.6,9.2 4.4,7 4.4,3 3.6,.8 1.4,.8 .5,2.8 2,4.4 4.4,4.2 9.6,8.8'
  ],
  question: [['Are We There Yet', 'Why Not', 'Good Question'], '1.8,3.2 3,1 5.6,.5 7.8,2 7.4,4.2 5.2,5.6 5,9.4']
}
/** Days that are not like other days: which thing, and which of its titles. */
const DAYS = {
  '01-01': ['star', 1],
  '02-14': ['heart', 0],
  '04-01': ['fish', 0],
  '10-31': ['ghost', 1],
  '12-24': ['tree', 0],
  '12-25': ['bow', 2]
}
/** What weather a day can have on each paper, by its number in MOODS. Written out, so that a new kind of weather does not change the days that people share already. */
const SKIES = [[1, 2, 6], [2, 3], [2, 4], [5]]

/** A sine for whole turns, from sums and products only, so that it is the same number in every browser. */
const wave = (t) => {
  t -= Math.floor(t)
  const s = t < 0.5 ? 1 : -1,
    x = (t < 0.5 ? t : t - 0.5) * 2, // half a turn: 0 .. 1
    p = x * (1 - x)
  return s * p * (3.1 + p * 3.6)
}
/** A round line through points, or a straight one. */
function through(P, sharp) {
  if (sharp) return even(P, 240)
  const n = P.length,
    ring = P[0][0] === P[n - 1][0] && P[0][1] === P[n - 1][1],
    at = (i) => (ring ? P[((i % (n - 1)) + n - 1) % (n - 1) | 0] : P[Math.max(0, Math.min(n - 1, i))]),
    out = []
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < 12; k++) {
      const t = k / 12,
        [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      out.push(
        [0, 1].map(
          (q) =>
            (2 * b[q] +
              (c[q] - a[q]) * t +
              (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
              (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t) /
            2
        )
      )
    }
  out.push(P[n - 1])
  return out
}
const points = (s) => s.split(' ').map((p) => p.split(',').map(Number))
/** Lines that are nothing in particular, but good roads: sums of a few waves; stars that nobody measured; a rope laid round some pegs. */
const ROADS = [
  (r) => {
    const a = [1, 2, 3].map((k) => [k === 1 ? 1 : r.range(0.1, 0.75) / (k * 0.7), r(), k === 1 ? 1 : r.range(0.1, 0.7) / (k * 0.8), r(), k])
    return Array.from({ length: 241 }, (_, i) => [0, 2].map((q) => a.reduce((s, c) => s + c[q] * wave((i / 240) * c[4] + c[q + 1]), 0)))
  },
  (r) => {
    const n = r.int(3, 5),
      m = r.pick([2, 3, n + 1]),
      a = r.range(0.25, 0.55),
      b = r.range(0.05, 0.2),
      p = r(),
      q = r.range(0.7, 1.35)
    return Array.from({ length: 241 }, (_, i) => {
      const t = i / 240,
        l = 1 + a * wave(t * n + p) + b * wave(t * m)
      return [wave(t + 0.25) * l * q, wave(t) * l]
    })
  },
  (r) => {
    const n = r.int(6, 10),
      P = Array.from({ length: n }, (_, i) => {
        const l = i % 2 ? r.range(0.35, 0.75) : r.range(0.85, 1.2),
          t = (i + r.range(-0.22, 0.22)) / n
        return [wave(t + 0.25) * l * 1.25, wave(t) * l]
      })
    return through([...P, P[0]])
  },
  (r) => {
    // a rope with a loop or two in it
    const k = r.int(2, 3),
      a = r.range(0.45, 0.95),
      p = r()
    return Array.from({ length: 241 }, (_, i) => {
      const t = i / 240
      return [wave(t + 0.25) + a * wave(t * (r.odd ? k : -k) + p + 0.25), 0.8 * wave(t) + a * wave(t * -k + p)]
    })
  }
]
/** How good a road it is: some of everything, none of it too much. */
export function worth(p) {
  const n = p.P.length,
    long = n * p.d,
    K = p.P.map((b, i) => {
      const a = p.P[(i + n - 2) % n],
        c = p.P[(i + 2) % n],
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        vx = c[0] - b[0],
        vy = c[1] - b[1]
      return (ux * vy - uy * vx) / (Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) * 2 * p.d)
    })
  let tight = 0,
    round = 0,
    straight = 0,
    run = 0,
    best = 0,
    turns = 0,
    way = 0
  for (let i = 0; i < n * 2; i++) {
    const k = K[i % n],
      a = Math.abs(k)
    run = a < 1 / 170 ? run + p.d : 0
    best = Math.max(best, run)
    if (i >= n) continue
    if (a > 1 / 28) tight += p.d
    else if (a > 1 / 75) round += p.d
    else straight += p.d
    if (a > 1 / 75 && Math.sign(k) !== way) {
      way = Math.sign(k)
      turns++
    }
  }
  const part = (v, lo, hi) => Math.max(0, 1 - Math.max(0, lo - v, v - hi) / (0.25 * long)),
    fit = (v, lo, hi, soft) => Math.max(0, 1 - Math.max(0, lo - v, v - hi) / soft)
  return (
    p.like * 1.6 +
    part(tight, 0.1 * long, 0.3 * long) +
    part(round, 0.2 * long, 0.42 * long) +
    fit(best, 95, 210, 70) +
    fit(turns, 5, 11, 5) * 0.8 +
    [0.15, 0.9, 1, 0.6, 0.2][Math.min(4, p.X.length)] +
    fit((12.6 * spread(p.P)) / (long * long), 0.34, 0.9, 0.2) +
    fit(long, 1120, 1440, 160) * 0.6 -
    p.bad * 3
  )
}
const DAY = 86400000,
  shuffled = (list, r) => {
    const L = list.slice()
    for (let i = L.length - 1; i > 0; i--) {
      const j = r.int(0, i)
      ;[L[i], L[j]] = [L[j], L[i]]
    }
    return L
  }
/** The date where the player is, as '2026-12-23'. */
export const today = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0')).join('-')
/** The paper of day n: all four in every four days, never the same twice running. */
const paper = (n) => {
  const block = (b) => shuffled([0, 1, 2, 3], rng(7919 + b)),
    b = Math.floor(n / 4),
    now = block(b),
    was = block(b - 1)
  if (now[0] === was[3]) [now[0], now[1]] = [now[1], now[0]] // the last one stays the last, or tomorrow's block would have to know
  return now[((n % 4) + 4) % 4]
}
/** The sheet of a day. key: '2026-12-23'. Returns { id (for game.open and for links), title, style, mood: its weather, 0 on most days, thing: what it is a picture of, or null }. */
export function sheetOf(key) {
  const [y, m, d] = key.split('-').map(Number),
    n = Math.round(Date.UTC(y, m - 1, d) / DAY),
    r = rng(n * 31 + 5),
    names = Object.keys(THINGS),
    special = DAYS[key.slice(5)],
    half = Math.floor(n / 2),
    thing = special?.[0] ?? (n % 2 ? shuffled(names, rng(3))[half % names.length] : null), // every thing has its turn before any comes back
    tries = []
  if (thing) {
    const [, pts, sharp] = THINGS[thing],
      line = through(points(pts), sharp)
    for (const flip of [1, -1]) tries.push(line.map(([a, b]) => [a * flip, b])) // either way round; a mirror picture is another road
  } else {
    // many are drawn, most go straight into the basket: what is thin as a string or all knots. The best few are laid out as roads
    const lines = Array.from({ length: 32 }, (_, i) => {
      const line = ROADS[(half + (i % 5 ? 0 : 1)) % ROADS.length](r), // one sort of road after another, day by day; a fifth of the paper goes to the next sort
        P = even(line, 120, true),
        l = 120 * Math.sqrt((P[1][0] - P[0][0]) * (P[1][0] - P[0][0]) + (P[1][1] - P[0][1]) * (P[1][1] - P[0][1])),
        x = crossings(P).length
      return { line, good: [0.2, 1, 1.05, 0.7, 0.3][Math.min(4, x)] + Math.min(0.5, (12.6 * spread(P)) / (l * l)) * 3 + r() * 0.5 }
    })
    lines.sort((a, b) => b.good - a.good)
    tries.push(...lines.slice(0, 4).map((q) => q.line))
  }
  let top = null
  for (const [i, line] of tries.entries()) {
    const steps = take([line]),
      p = plan(steps),
      w = worth(p) + (thing ? r() * 0.6 : 0)
    if (!top || w > top.w) top = { w, steps, p, i }
  }
  const style = paper(n),
    name = thing ? THINGS[thing][0][special?.[1] ?? Math.floor(half / names.length) % 3] : title(top.p, half)
  const own = MOODS.indexOf(special?.[2]),
    mood = SKIES[style].includes(own) ? own : r.chance(0.3) ? r.pick(SKIES[style]) : 0
  return { id: packTrack({ style, steps: top.steps, title: name, mood }), title: name, style, mood, thing }
}
