import { clamp, hashStr, rng } from '../core/math.js'
import { facts } from './critic/facts.js'
import { wordsOf } from './critic/sheets.js'
import { WORDS } from './critic/words.js'

/**
 * An art critic looks at a drive as if it were a drawing in an exhibition.
 *
 *   critic(result, session)    { headline, lines, verdict, by }. result: what the event 'finish' brings (with result.stamp, and with result.page, the number of the page in the album, if there is one, and result.whim). lines: two or three, to be set as one paragraph
 *
 * Pompous, dry, kind underneath, and always about what really happened: a sentence knows when it may be said (if), and takes its numbers from the facts, so it cannot claim what is not so.
 * What is worth writing about depends on how unusual it was; which words are used goes round with the number of the page, so that a sentence does not come back for a long time. The same drive always gets the same review.
 * The words are in ./critic/words.js, and what each sheet adds to them in ./critic/sheets.js.
 */
export function critic(result, session) {
  const own = wordsOf(session.map)
  return write(facts(result, session, own.places), own)
}

/** The same from the bare facts. own: the words of the sheet. */
export function write(f, own) {
  const W = own.voice || WORDS,
    K = { ...f, ...nouns(f, own), paint: own.paint, painted: own.painted, blank: own.blank, empty: own.empty, wet: own.wet },
    r = rng(hashStr(`${f.map} ${f.page} ${Math.round(f.time * 10)} ${f.smashed}`)),
    T = topics(W.topics, own.voice ? {} : own.topics)
      .filter((t) => t.if(K) && t.say.some((x) => fits(x, K)) && !rests(t, f.page))
      .map((t) => ({ ...t, w: t.weight(K) + r() * 2.2, page: t.seldom ? Math.ceil(f.page / 4) : f.page }))
      .sort((a, b) => b.w - a.w),
    first = T[0],
    // then the other side of it: blame after praise, praise after blame
    second = T.find((t) => t !== first && !t.good !== !first?.good) || T[1],
    one = (list, name, skip = 0, page = K.page) => {
      const x = turn(list, K, name, r, page, skip),
        t = x.say || x
      return typeof t === 'function' ? t(K) : t
    },
    lines = []
  if (first) lines.push(one(first.say, first.id, 0, first.page))
  if (second) {
    let t = one(second.say, second.id, 0, second.page)
    if (!second.good !== !first.good && r() < 0.55) {
      const link = one(second.good ? W.yet : W.but, 'link')
      t = `${link} ${t}`
    }
    lines.push(t)
  }
  for (const n of [0, 1, 2]) {
    if (lines.length > 1 && lines.join(' ').length > 199) break
    const t = one([...W.closers, ...(own.closers || [])], 'closers', n)
    if (lines.length < 3 && !lines.includes(t)) lines.push(t)
  }
  const level = clamp(f.stamp, 0, 3)
  return {
    headline: first ? one(first.heads, first.id + ' head', 0, first.page) : own.voice ? 'my car' : 'Untitled',
    lines,
    verdict: one([...W.verdicts[level], ...(own.verdicts?.[level] || [])], 'verdict ' + level),
    by: `${W.by}, ${own.paper}`
  }
}
/** Whatever has few sentences takes a rest between two pages, or somebody who hits the same fountain in every race would read the same line in every review. */
const rests = (t, page) => page > 0 && (page * 7 + hashStr(t.id)) % 4 >= (t.seldom ? 1 : t.say.length)
/** May this be said now? */
const fits = (x, K) => !x.if || x.if(K)
/** The general topics, with what the sheet has to add to them, and its own. */
function topics(all, own = {}) {
  const L = all.map((t) => {
    const o = own[t.id]
    return o ? { ...t, heads: [...t.heads, ...(o.heads || [])], say: [...t.say, ...(o.say || [])] } : t
  })
  for (const id in own) if (own[id].if) L.push({ id, ...own[id] })
  return L
}
/** One of a list that may be said now. Every list is gone through in long strides and an order of its own, one stride for every page, so that nothing comes back before everything else has had its turn. Without a page: any. skip: so many further on, for a second one from the same list; a stride is longer than that. */
function turn(list, K, name, r, page, skip) {
  const n = list.length,
    order = rng(hashStr(name)),
    L = list
      .map((x) => [order(), x])
      .sort((a, b) => a[0] - b[0])
      .map(([, x]) => x)
  let stride = Math.max(1, Math.round(n * 0.38))
  while (stride > 1 && shared(stride, n) > 1) stride--
  const from = (page ? page * stride : Math.floor(r() * n)) + skip
  for (let i = 0; i < n; i++) if (fits(L[(from + i) % n], K)) return L[(from + i) % n]
}
/** The largest number that divides both. */
const shared = (a, b) => (b ? shared(b, a % b) : a)

/** What was hit, in the words of the sheet. thing: { one, many, n }, whatever was hit most often, if it was more than one; star: something there is only one of. */
function nouns(f, own) {
  const all = new Map(),
    stars = []
  for (const name in f.things) {
    const [one, many] = own.things[name] || []
    if (!one) continue
    if (!many) stars.push(one)
    // two names for the same kind of thing are the same thing
    else if (all.has(one)) all.get(one).n += f.things[name]
    else all.set(one, { one, many, n: f.things[name] })
  }
  const often = [...all.values()].filter((t) => t.n > 1).sort((a, b) => b.n - a.n)
  // not always the same: the first three take turns
  return { thing: often.length ? often[f.page % Math.min(3, often.length)] : null, star: stars.length ? stars[f.page % stars.length] : '' }
}
