// The review: torn out of the newspaper, and taped to the page. On the fridge she writes it herself.
import { magnet, PLASTIC } from './crayon.js'
import { dress, el, line, width } from './ink.js'

/** Newsprint, torn by hand, never cut: ragged left and right, nearly straight above and below. */
function newsprint(w, h, r) {
  const P = [],
    side = (x, from, to, n) => {
      for (let i = 0; i <= n; i++) P.push([x + (r() - 0.5) * 5, from + ((to - from) * i) / n])
    }
  for (let i = 0; i <= 9; i++) P.push([(w * i) / 9, (r() - 0.5) * 2.4])
  side(w, 6, h - 6, Math.round(h / 16))
  for (let i = 0; i <= 14; i++) P.push([w - (w * i) / 14, h + (r() - 0.5) * 6])
  side(0, h - 6, 6, Math.round(h / 16))
  const d = 'M' + P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'
  let rules = ''
  for (let y = 7; y < h - 4; y += 5.2) rules += `M4 ${y.toFixed(1)}H${(w - 4).toFixed(1)}`
  return `<path class="under" d="${d}" transform="translate(3 5)"/><path class="news" d="${d}"/><path class="grey" d="${rules}"/>`
}
/** A page from an exercise book. */
function lined(w, h, r) {
  let rules = ''
  for (let y = 26; y < h - 6; y += 21) rules += line(2, y, w - 2, y, r, { wob: 0.2, step: 200 })
  return `<path class="under" d="M4 5H${w + 4}V${h + 5}H4Z"/><path class="leaf" d="M0 0H${w}V${h}H0Z"/><path class="blue" d="${rules}"/><path class="margin" d="${line(22, 0, 22, h, r, { wob: 0.2, step: 200 })}"/>`
}

/**
 * place: the element that becomes the cutting. c: { headline, lines, verdict, by }, from src/race/critic.js. page: which page of the album it was.
 * All of it goes in as text: a track may have been named by anybody.
 */
export function cutting(place, c, { page = 1, hers = false } = {}) {
  const [who, ...paper] = c.by.split(', '),
    put = (tag, cls, text) => {
      const e = el(tag, cls)
      e.textContent = text
      place.append(e)
      return e
    }
  place.textContent = ''
  place.classList.add('live')
  place.classList.toggle('hers', hers)
  dress(place, hers ? lined : newsprint, { seed: page % 40 })
  if (hers) place.insertAdjacentHTML('beforeend', magnet(PLASTIC.red, 'held'))
  else {
    place.append(el('i', 'strip-of-tape'))
    const name = paper.join(', '),
      where = `art, page ${page}`,
      mast = put('p', 'paper-name', name)
    mast.append(el('span', '', where))
    mast.style.setProperty('--em', (width(name.toUpperCase()) + width(where, 'Hand') + 0.8).toFixed(2)) // on one line, whatever the paper is called
  }
  put('h3', '', c.headline)
  if (!hers) put('p', 'byline', 'by ' + who)
  put('p', 'column', c.lines.join(' '))
  put('p', 'judged', c.verdict)
  if (hers) put('p', 'byline', c.by)
  return place
}
