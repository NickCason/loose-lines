// The critic: a thousand reviews are read by somebody who knows the facts. No holes, no wrong plurals, and nothing that is not so.
import test from 'node:test'
import assert from 'node:assert/strict'
import { rng } from '../src/core/math.js'
import { critic, write } from '../src/race/critic.js'
import { facts } from '../src/race/critic/facts.js'
import { wordsOf } from '../src/race/critic/sheets.js'
import { WORDS } from '../src/race/critic/words.js'
import { desk, drive, hooligan, open } from './headless.mjs'

const MAPS = ['porto', 'sumi', 'works', 'fridge', 'blackout', 'margins', 'quiet', 'issue', 'somewhere'].map((id) => ({ id })),
  DRAWN = ['porto', 'sumi', 'works', 'fridge'].map((drawn) => ({ id: 'a line', drawn })),
  few = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '),
  value = (w) => (few.includes(w) ? few.indexOf(w) : +w),
  NUM = `(${few.join('|')}|\\d+)`

/** A drive that could have happened. */
function made(map, r) {
  const own = wordsOf(map),
    any = (...a) => a[Math.floor(r() * a.length)],
    names = Object.keys(own.things),
    things = {},
    places = (own.places || [['the first bend']]).map(([n]) => n),
    smashed = any(0, 0, 1, 2, 3, 12, 49, 50, 140),
    pick = (n) => {
      things[n] = any(1, 1, 2, 3, 5, 12, 13)
    }
  if (smashed) {
    for (let i = any(0, 1, 2, 4); i > 0 && names.length; i--) pick(any(...names))
    if (own.extra?.length) for (let i = any(0, 0, 1, 2); i > 0; i--) pick(any(...own.extra))
  }
  const secs = any(20, 45, 70, 170),
    gold = any(0, 0, 1.2, 2.4, 2.5, 2.99, 4.1, 5, 11.9),
    of = any(1, 2, 6)
  return {
    mode: any('race', 'race', 'trace', 'free', 'drift'),
    map: map.id,
    mood: any('', '', '', 'night', 'rain', 'snow'),
    page: Math.floor(r() * 90),
    stamp: any(0, 1, 2, 3),
    place: any(...Array.from({ length: of }, (_, i) => i + 1)),
    of,
    time: secs,
    secs,
    gold,
    slide: Math.max(gold, any(0, 1, 1.5, 2, 4, 4.99, 7.7, 13.2)),
    circles: any(0, 0, 0, 1, 2),
    air: any(0, 0.6, 1.1, 1.99, 2.4),
    flown: any(0, 0, 1.4, 2, 6.3),
    smashed,
    things,
    people: any(0, 0, 1, 2, 7, 14),
    jumped: any(0, 0, 1, 2, 9, 21),
    colour: any(0, 0.02, 0.031, 0.25, 0.4, 0.55, 0.62, 0.87, 1),
    flood: any(0, 0, 40, 80, 180, 240),
    parts: [],
    white: any('', '', ...places),
    full: any('', '', '', ...places),
    undone: any(0, 0, 1, 2, 3),
    swam: any(0, 0, 0, 1, 2, 3),
    horn: any(0, 2, 5, 30),
    passed: any(0, 1, 3, 8),
    nibs: any(0, 0, 1, 2, 4, 5),
    hidden: 5,
    ramps: any(0, 0, 1, 2),
    ruled: any(0, 0, 1, 2),
    dropped: any(0, 0, 1, 3),
    gates: any(0, 0, 1, 2),
    giant: any('', '', 'the cat')
  }
}
/** Things that sentences of a sheet ask for, beyond those that have a name: { sheet: [names] }. */
const ASKED = new Map()
for (const map of [...MAPS, ...DRAWN]) {
  const own = wordsOf(map),
    seen = new Set(),
    spy = new Proxy(
      {},
      {
        get: (_, k) => {
          if (typeof k === 'string') seen.add(k)
          return 0
        }
      }
    ),
    K = { ...made(map, rng(3)), things: spy }
  for (const t of [...Object.values(own.topics || {}), ...(own.voice?.topics || [])]) t.if?.(K)
  ASKED.set(own, [...seen])
  own.extra = [...seen]
}

/** What each phrase claims: [what it looks like, is it so?]. m: what was found, f: the facts, s: the sentence it is in. */
const floor = Math.floor,
  CLAIMS = [
    // seconds: how long what lasted
    [
      new RegExp(`${NUM} (?:second|sekond)s?`, 'gi'),
      ([, n], f, s) => {
        const v = value(n.toLowerCase())
        if (/plane|flies|flew/i.test(s)) return v === floor(f.flown)
        if (/in the air|ground|jump|nothing at all/i.test(s)) return v === floor(f.air)
        if (/gold/i.test(s)) return v === floor(f.gold) || (v === 3 && f.gold >= 5)
        return v === floor(f.slide) || (v === floor(f.gold) && f.gold >= 2.5)
      }
    ],
    [/more than a second/i, (_, f) => f.air >= 1 && f.air < 2],
    [new RegExp(`${NUM} percent`, 'gi'), ([, n], f) => +n === Math.round(f.colour * 100)],
    [new RegExp(`every ten metres of road, ${NUM}`, 'i'), ([, n], f) => value(n) === floor(f.colour * 10)],
    [/(\d+) (?:metres|meeters)/, ([, n], f) => +n === f.flood],
    [/ran ahead of the car|did not wait for the car|culer ran down/, (_, f) => f.flood >= 60],
    // people
    [
      new RegExp(`(?<!not )\\b${NUM} (?:people|person|peepul)`, 'gi'),
      ([, n], f, s) => value(n.toLowerCase()) === (/jump|EEEEK/.test(s) ? f.jumped : f.people)
    ],
    [
      /(nobody|not one person|dint nok over|nobody was) (was )?(knocked|hit|enybody)|still standing|hit none of them/i,
      (_, f) => f.people === 0
    ],
    [/nobody had to jump/i, (_, f) => !f.jumped],
    // the race
    [/came first|won it|artist won|Nobody in front|It won|you wun|number 1\b/i, (_, f) => f.mode === 'race' && f.place === 1 && f.of > 1],
    [/came last|come last|which was last|Last, and/i, (_, f) => f.mode === 'race' && f.place === f.of && f.of > 1],
    [
      /(?:came|in|Second|Third|Fourth|Fifth) (second|third|fourth|fifth|sixth)\b/i,
      ([, n], f) => f.mode === 'race' && ['second', 'third', 'fourth', 'fifth', 'sixth'].indexOf(n.toLowerCase()) + 2 === f.place
    ],
    [/On the last lap/, (_, f) => /race|trace/.test(f.mode) && f.giant],
    [/There was no race/, (_, f) => f.mode === 'free'],
    [/overtook|overtaken/, (_, f) => f.passed > 2],
    // what was broken
    [
      new RegExp(`(?:broke|brok|left|counted|It was|was only|used to be|only|be) ${NUM} (?:more )?(?:broken )?things?`, 'gi'),
      ([, n], f) => value(n) === f.smashed
    ],
    [/broken things\. It was (\d+)/, ([, n], f) => +n === f.smashed],
    [/Nothing was broken|Everything is still where|Nothing is broken|dint brake/, (_, f) => f.smashed === 0],
    [
      /water|soup\.|boat\.|fish out|pudl|harbour\. In it/i,
      (_, f, s) => !/into|out of|In it|not a boat|pudl/.test(s) || f.swam > 0 || /octopus/.test(s)
    ],
    [new RegExp(`${NUM} (?:mistakes?|bits?)\\b`, 'gi'), ([, n], f, s) => /missed/.test(s) || value(n.toLowerCase()) === f.undone],
    [/All three UNDOs/, (_, f) => f.undone === 3],
    [new RegExp(`${NUM} gold nibs?`, 'gi'), ([, n], f, s) => value(n) === (/found all/.test(s) ? f.hidden : f.nibs)],
    [/found all/, (_, f) => f.nibs === f.hidden],
    [/where the last one is/, (_, f) => f.nibs === f.hidden - 1],
    [new RegExp(`(?:drew|dror?d) ${NUM} ramps`, 'i'), ([, n], f) => value(n) === f.ramps],
    [/night picture/, (_, f) => f.mood === 'night'],
    [/painted in the rain/, (_, f) => f.mood === 'rain'],
    [/There is snow/, (_, f) => f.mood === 'snow']
  ],
  /** How often: [what is said to have happened, how often it did]. */
  TIMES = [
    [/went into|fished out|drive into it|pudl/, 'swam'],
    [/overtook|overtaken/, 'passed'],
    [/turned back time|bakwuds/, 'undone'],
    [/turned all the way/, 'circles'],
    [/horn|beep/, 'horn'],
    [/ruler/, 'ruled'],
    [/dropped ink/, 'dropped']
  ],
  often = (w) => (w === 'once' ? 1 : w === 'twice' ? 2 : value(w.split(' ')[0]))

/** A number and one of the things that this sheet has a word for, the longest words first. */
const nouns = (own) => {
  const L = Object.values(own.things)
    .filter((w) => w.length > 1)
    .flat()
    .sort((a, b) => b.length - a.length)
  return L.length ? new RegExp(`\\b${NUM} (?:fewer |more |new )?(${L.join('|')})\\b(?! and )`, 'gi') : /(?!)/g
}
function check(text, f, own, where) {
  const say = (why) => assert.fail(`${why}\n  ${text}\n  ${where}`)
  assert.equal(typeof text, 'string', where)
  if (/undefined|NaN|null|\[object|=>|\$\{|Infinity/.test(text)) say('a hole')
  if (/\s\s|^\s|\s$|\s[.,!?;:]|\.\.|,\.|\bthe the\b|\ba the\b/.test(text)) say('a slip')
  // plurals
  if (
    /\b(one|1) (seconds|sekonds|times|people|peepul|things|mistakes|bits|ramps|gates|others|letters|whole words|gold nibs|cherrys)\b/i.test(
      text
    )
  )
    say('one of many')
  if (
    /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[02-9]|\d\d+) (second|sekond|time|person|thing|mistake|bit|ramp|gate|other|letter|gold nib|cherry(?! tree))\b/i.test(
      text
    )
  )
    say('many of one')
  own.nouns ??= nouns(own)
  for (const [, n, noun] of text.matchAll(own.nouns)) {
    if (/^no$/i.test(n)) continue
    const [one] = Object.values(own.things).find((w) => w.includes(noun.toLowerCase()) || w.includes(noun)),
      real = Object.entries(own.things).reduce((a, [name, w]) => a + (w[0] === one ? f.things[name] || 0 : 0), 0)
    if ((value(n.toLowerCase()) === 1) !== (noun.toLowerCase() === one.toLowerCase())) say('the wrong plural')
    if (value(n.toLowerCase()) !== real) say(`there were ${real}`)
  }
  for (const [what, so] of CLAIMS)
    for (const m of what.global ? text.matchAll(what) : [text.match(what)])
      if (m && !so(m, f, text)) say(`not so: "${m[0]}" ${JSON.stringify(f)}`)
  for (const [what, key] of TIMES)
    if (what.test(text) && !/octopus|parked/.test(text)) {
      if (!f[key]) say(`that never happened: ${key}`)
      const m = text.match(new RegExp(`\\b(once|twice|${NUM} times?)\\b`, 'i'))
      if (m && often(m[1].toLowerCase()) !== f[key]) say(`${key} was ${f[key]}`)
    }
  if (own.paint && f.white && text.includes(f.white) && own.paint !== 'colour' && /coloured in/.test(text))
    say('the wrong word for this paper')
}

test('every sentence is said, and only when it is so', () => {
  const r = rng(77),
    said = new Map()
  for (const map of [...MAPS, ...DRAWN]) {
    const own = wordsOf(map),
      F = Array.from({ length: 220 }, () => made(map, r)).map((f) => [f, known(f, own)]),
      T = [...(own.voice || WORDS).topics]
    for (const id in own.topics || {}) T.push({ ...T.find((q) => q.id === id), id, ...own.topics[id] })
    for (const t of T) {
      const G = F.filter(([, K]) => t.if(K))
      for (const [kind, list] of [
        ['say', t.say],
        ['heads', t.heads]
      ])
        for (const x of list || []) {
          let n = said.get(x)?.n || 0
          for (const [f, K] of G) {
            if (x.if && !x.if(K)) continue
            const s = x.say || x,
              text = typeof s === 'function' ? s(K) : s
            if (kind === 'say') check(text, f, own, `${map.id} ${t.id}`)
            else if (/undefined|NaN|\s\s/.test(text)) assert.fail(text)
            if (++n % 6 === 0) break
          }
          said.set(x, { n, where: `${map.id}, ${t.id}: ${x.say || x}` })
        }
    }
  }
  for (const { n, where } of said.values()) assert.ok(n, `when would anybody say this? ${where}`)
  assert.ok(said.size > 380, `${said.size} sentences`)
})
/** The facts as the sentences see them: taken from a review of just that. */
function known(f, own) {
  let K
  const t = {
    id: 'spy',
    if: (k) => {
      K = k
      return false
    },
    weight: () => 0,
    heads: [],
    say: []
  }
  write(
    f,
    own.voice ? { ...own, voice: { ...own.voice, topics: [...own.voice.topics, t] } } : { ...own, topics: { ...own.topics, spy: t } }
  )
  return K
}

test('a thousand reviews without a hole, a double space, a wrong plural or a lie', () => {
  const r = rng(5),
    heads = new Set(),
    all = new Set()
  for (let i = 0; i < 1000; i++) {
    const map = [...MAPS, ...DRAWN][i % 13],
      own = wordsOf(map),
      f = made(map, r),
      c = write(f, own),
      where = `${map.id} ${map.drawn || ''} ${JSON.stringify(f)}`
    assert.deepEqual(Object.keys(c), ['headline', 'lines', 'verdict', 'by'])
    assert.ok(c.lines.length >= 1 && c.lines.length <= 3, where)
    for (const l of c.lines) check(l, f, own, where)
    for (const t of [c.headline, c.verdict, c.by]) assert.ok(t && !/undefined|NaN|\s\s|^\s|\s$/.test(t), `${t} ${where}`)
    const body = c.lines.join(' ')
    assert.ok(body.length > 40 && body.length < 460, `${body.length}: ${body}`)
    assert.ok(c.headline.length < 52 && c.verdict.length < 60, `${c.headline} / ${c.verdict}`)
    if (!own.voice) assert.ok(/^["A-Z0-9]/.test(body) && /[.!?"]$/.test(body), body)
    assert.deepEqual(write(f, own), c, 'the same drive, the same review')
    heads.add(c.headline)
    all.add(body)
  }
  assert.ok(heads.size > 150 && all.size > 985, `${heads.size} headlines, ${all.size} reviews`)
})

test('fifty drives on one sheet, and never the same review', () => {
  for (const map of MAPS.slice(0, 8)) {
    const r = rng(9),
      own = wordsOf(map),
      said = new Map(),
      seen = new Set()
    let before = []
    for (let page = 1; page <= 50; page++) {
      const f = { ...made(map, r), page, mode: 'race', of: 6, place: 1 + Math.floor(r() * 6), secs: 160 },
        c = write(f, own),
        body = c.lines.join(' ')
      assert.ok(!seen.has(body), body)
      seen.add(body)
      for (const l of c.lines) {
        assert.ok(!before.includes(l), `twice running: ${l}`)
        said.set(l, (said.get(l) || 0) + 1)
      }
      before = c.lines
    }
    const most = [...said].sort((a, b) => b[1] - a[1])[0]
    assert.ok(most[1] <= (own.voice ? 7 : 5), `${map.id}: ${most}`)
  }
})

test('not everybody gets the same first review', () => {
  // the critic opens the book of words somewhere else for every player (whim)
  for (const map of MAPS.slice(0, 8)) {
    const own = wordsOf(map),
      f = { ...made(map, rng(4)), mode: 'race', of: 6, place: 6, stamp: 2 },
      last = Array.from({ length: 60 }, (_, whim) => write({ ...f, page: 1 + whim * 13 }, own).lines.at(-1))
    assert.ok(new Set(last).size > (own.voice ? 5 : 12), `${map.id}: ${new Set(last).size} endings`)
    assert.ok(!last.some((l) => /did not want to like it/.test(l)), 'that is for somebody who does like it')
  }
})

test('it is about what really happened', async () => {
  const S = await open('test', { mode: 'race' })
  drive(S, 14, hooligan(S, { undo: [9] }))
  const D = S.data.solids,
    named = []
  for (let i = 1; i < S.data.objects && named.length < 3; i++)
    if (S.solids.name(i) && D[i * 16 + 11] & 1 && !S.solids.broken[i]) named.push(i)
  for (const i of named) S.solids.smash(i, S.time, [0, 0, 0], [1, 1, 1])
  S.solids.smash(1 + named[2], S.time, [0, 0, 0], [1, 1, 1], -1) // that was somebody else
  const res = { ...S.result(), stamp: 0, page: 3 },
    f = facts(res, S)
  assert.equal(f.undone, 1)
  assert.equal(f.secs, S.tape.n / 30)
  assert.ok(Math.abs(f.colour - S.painted / S.cellN) < 1e-9)
  assert.ok(Object.values(f.things).reduce((a, n) => a + n, 0) >= 3)
  assert.equal(f.parts.length, 3)
  assert.ok(f.parts.every(([, k]) => k >= 0 && k <= 1))
  // no colour at all, and then colour everywhere
  const cells = S.cells.slice()
  for (let i = 0; i < cells.length; i++) if (cells[i]) S.cells[i] = 1
  assert.ok(facts(res, S).white && !facts(res, S).full)
  for (let i = 0; i < cells.length; i++) if (cells[i]) S.cells[i] = 2
  assert.ok(facts(res, S).full && !facts(res, S).white)
  S.cells.set(cells)
  const c = critic(res, S)
  assert.ok(c.headline && c.lines.length && c.verdict && c.by.includes('Octavia Smudge'))
  // whatever happens after the finish is not in it
  S.tape.notes.push({ t: S.time, e: 'finish', d: res })
  const bare = ({ parts, white, full, secs, ...f }) => ({ ...f, secs: Math.round(secs * 30) }),
    then = bare(facts(res, S))
  drive(S, 16, hooligan(S), { each: () => S.time > S.tape.t0 + 15 && S.tape.horn(S.car) })
  assert.deepEqual(bare(facts(res, S)), then)
})

test('nobody is rejected on their first pages', async () => {
  const { game } = await desk()
  game.session = { finished: [], car: {}, chase: {}, page: {} }
  const last = () => {
    const r = { mode: 'race', map: 'porto', place: 6, of: 6, time: 200, best: 0, score: 10, coverage: 0.9 }
    game._finish(r)
    return r
  }
  assert.deepEqual(
    Array.from({ length: 5 }, () => last().stamp),
    [2, 2, 2, 3, 3]
  )
  const r = last()
  assert.equal(r.page, 6)
  assert.equal(r.whim, game.set.whim)
  assert.ok(game.set.whim >= 0 && game.set.whim < 1000)
})
