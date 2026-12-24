// One invitation after a drive, never two: a postcard with a picture of something nobody has tried yet. So the game shows its things by itself, and no menu has to.
import { arrivals, FLEET, isYours } from '../car/fleet.js'
import { file } from '../core/file.js'
import { CATALOGUE } from '../maps/catalogue.js'
import { SHEETS } from '../maps/index.js'
import { known, skyOf } from '../maps/visit.js'
import { drawer, ofToday, thumb } from './draw.js'
import { doneToday } from './draw/day.js'
import { button, dress, DRAW, el, hatch, line, loop, rnd } from './ink.js'
import { unpackTrack } from '../core/pack.js'
import { painted } from './wall.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  /** So often one of them is shown before it gives up. */
  TWICE = 2,
  /** What is said about another sky. */
  LATER = {
    night: 'the same, after dark',
    rain: 'it has started to rain',
    evening: 'the same, a little later',
    snow: 'it has snowed since',
    dawn: 'the same, before breakfast',
    storm: 'a storm is coming',
    glitter: 'somebody found the glitter'
  }

const drawing = (inner, box = '0 0 100 70') => `<svg ${NS} viewBox="${box}">${inner}</svg>`
/** Has anybody drawn on a car yet? */
const doodled = () => {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('loose-lines-livery-'))
  } catch {
    return true // nothing is kept here: a drawing on a car would be gone tomorrow
  }
}
/** The elevations of the three finished cars, one below the other. */
const elevation = (i) =>
  `<i class="car-from-the-side" style="background-image:url(${file('./sheets/cars.webp')});background-position:0 ${i * 50}%"></i>`

/** Everything there is to be invited to, by kind. Each gives { id, pic, words, go }, or nothing. */
const KINDS = {
  /** The same sheet in the sky it hangs in now. */
  sky(ui, S, r) {
    const set = ui.game.set,
      id = S.map.id,
      sky = CATALOGUE[id] && skyOf(set, id)
    if (!sky || sky === S.map.mood?.id || known(set, id, sky)) return null
    return {
      id: `sky ${id} ${sky}`,
      pic: painted(id, sky),
      words: LATER[sky] || CATALOGUE[id].skies[sky][0],
      go: () => ui.start(id, r.mode, { mood: sky, ...(S.two && { two: S.two }) })
    }
  },
  pens(ui) {
    if (doodled()) return null
    const r = rnd(6)
    return {
      id: 'pens',
      pic: `${elevation(0)}${drawing(`<path class="red" d="${loop(41, 40, 7, 6, r, { turns: 2 })}"/><path class="blue" d="M56 44Q61 34 66 43T77 41"/><path class="gold" d="${hatch(24, 38, 11, 7, r, { gap: 3 })}"/>`)}`,
      words: 'you may draw on it',
      go: () => ui.garage({ leaf: 'pens' })
    }
  },
  own(ui) {
    if (drawer().length) return null
    const r = rnd(31)
    return {
      id: 'own',
      pic: drawing(
        `<path class="red" d="M14 48C25 18 38 20 44 37S63 58 80 25"/><g transform="translate(80 25) rotate(28)"><path class="wood" d="M0 0L-4-9L-4-34L4-34L4-9Z"/><path d="M0 0L-4-9L-4-34L4-34L4-9ZM-4-9Q0-12 4-9${line(-4, -28, 4, -28, r)}"/></g>`
      ),
      words: 'draw a line. it will be a road',
      go: () => ui.draw()
    }
  },
  two(ui, S, r) {
    if (ui.game.set.seen.two || S.people > 1) return null
    return {
      id: 'two',
      pic: `${elevation(0)}${elevation(2)}`,
      cls: 'both',
      words: 'one page, two people',
      go: () => {
        ui.company = true
        ui.stand(CATALOGUE[S.map.id] ? S.map.id : SHEETS[0])
      }
    }
  },
  /** A sheet that nobody has been to. */
  sheet(ui) {
    const id = SHEETS.find((k) => !known(ui.game.set, k))
    return id && { id: 'sheet ' + id, pic: painted(id), words: CATALOGUE[id].name, go: () => ui.stand(id) }
  },
  /** Today's line. It has to have been worked out already. */
  day(ui) {
    if (doneToday() || !today) return null
    return {
      id: 'day ' + today.key,
      pic: thumb(unpackTrack(today.id).steps, 100, 70),
      cls: 'line-of-the-day',
      words: `today: ${today.title}`,
      go: () => ui.draw({ day: true })
    }
  }
}
let today = null

/** Things that have just happened come before everything else. */
function news(ui) {
  const g = ui.game
  if (ui.news)
    return {
      id: 'news',
      pic: drawing('<circle cx="50" cy="35" r="13" fill="#e8443a"/><circle cx="45" cy="30" r="4" fill="#fff" opacity=".7"/>'),
      words: 'something has changed on the wall',
      go: () => {
        g.via = null
        ui.desk()
      }
    }
  if (arrivals(g.set) <= 0) return null
  const won = FLEET.filter((c) => c.unlock && isYours(c, g.set)).at(-1)
  return {
    id: 'car ' + won.id,
    pic: `<i class="pencil" style="background-image:url(${file('./sheets/rivals.webp')});background-position:${won.model * 25}% 0"></i>`,
    words: `the ${won.grade} is yours now`,
    go: () => ui.garage({ leaf: 'cars' })
  }
}

/** The postcard for the end of this drive, as a button, or null: nothing after the very first one, because then the drawing alone is the reward. */
export function invite(ui, S, r) {
  const set = ui.game.set,
    C = (set.cards = { n: {}, ...set.cards }),
    fits = (c) => c && (C.n[c.id] || 0) < TWICE
  ofToday().then(
    (q) => (today = q),
    () => {}
  )
  if ((set.pages || 0) < 2) return null
  // one kind after the other, so that it is not always the weather
  const kinds = Object.keys(KINDS),
    from = kinds.indexOf(C.last) + 1
  let card = news(ui),
    kind = C.last
  for (let i = 0; i < kinds.length && !fits(card); i++) {
    kind = kinds[(from + i) % kinds.length]
    card = KINDS[kind](ui, S, r)
  }
  if (!fits(card)) return null
  C.last = kind
  C.n[card.id] = (C.n[card.id] || 0) + 1
  ui.game.save()
  const b = button(
      '<span class="view"></span><span class="written"></span>',
      () => {
        C.n[card.id] = TWICE // taken up: it need not come again
        ui.game.save()
        ui.sound('select')
        card.go()
      },
      { kind: 'bare', cls: 'postcard ' + (card.cls || '') }
    ),
    view = b.querySelector('.view')
  dress(b, DRAW.note({ shade: 5 }), { seed: 33 })
  if (typeof card.pic === 'string') view.innerHTML = card.pic
  else view.append(card.pic)
  b.querySelector('.written').textContent = card.words // the title of a day is made of words from a list, but text is text
  return b
}
