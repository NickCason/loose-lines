// What is written on the page while you drive. Two strips of drafting tape carry the facts; the chain is lettered straight on the sky, because the car owns everything below it.
// Costs next to nothing per frame: text is only touched when it changes, everything that moves is a transform, and one-shot things (pop-ups, stamps) are handed to the browser's own animations.
import { GRADES } from '../race/rivals.js'
import { patience } from '../race/score.js'
import { crayon } from './crayon.js'
import { row as nibrow } from './nibs.js'
import { area, box, brush, clock, dress, DRAW, el, line, loop, num, rnd, streaks, width } from './ink.js'
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  NS = 'xmlns="http://www.w3.org/2000/svg"'
const WORDS = {
  2: 'loose',
  4: 'looser',
  6: 'very loose',
  8: 'freehand',
  10: 'off the page',
  12: 'unsupervised',
  15: 'out of hand',
  20: 'wall to wall',
  25: 'high tide',
  30: 'no white left',
  35: 'open a window',
  40: 'unframeable',
  45: 'who taught you',
  50: 'masterpiece',
  60: 'call the museum',
  75: 'priceless',
  99: 'out of numbers'
}
/** Which of the small words are the great ones. */
const RANK = { gold: 1, big: 2 }
/** Below this height (px) a picture has room for one small word at a time: half a phone that lies on its side. */
export const LOW = 270
const NEXT = [
  [10000, 'revise'],
  [28000, 'as noted'],
  [60000, 'approved']
]
export const BOTTLE = (id) => {
  const r = rnd(4)
  return `<svg ${NS} class="bottle" viewBox="-4 -4 68 76"><defs><clipPath id="${id}"><path d="M20 15 L20 22 Q4 26 3 36 L3 63 Q3 67 8 67 L52 67 Q57 67 57 63 L57 36 Q56 26 40 22 L40 15Z"/></clipPath></defs><path class="glass" d="M19 14 L19 22 Q3 26 2 36 L2 63 Q2 68 8 68 L52 68 Q58 68 58 63 L58 36 Q57 26 41 22 L41 14Z"/><g clip-path="url(#${id})"><g class="level"><path class="liquid" d="M-6 3 Q6 -3 16 2 T38 2 T66 1 L66 80 L-6 80Z"/></g></g><path class="pen" d="${line(19, 13, 19, 22, r)}M19 22Q3 26 2 36L2.4 63Q2 68 8 68.4L53 68Q58 68 58 62L57.6 36Q57 26 41 22${line(41, 22, 41, 13, r, { over: 2 })}${line(14, 13.5, 46, 13, r, { over: 3 })}"/><path class="cap" d="M16 1 L44 0 L45 11 L15 12Z"/><path class="pen thin" d="${line(9, 38, 9, 58, r)}${line(13, 36, 13, 46, r)}"/></svg>`
}
const ARROW = {
  steer: `<svg ${NS} viewBox="0 0 80 60"><path class="back" d="M14 4 Q8 30 34 48 M34 48 L20 47 M34 48 L31 34"/><path d="M14 4 Q8 30 34 48 M34 48 L20 47 M34 48 L31 34"/></svg>`
}
ARROW.drift = ARROW.gold = ARROW.shoot = ''
/** seconds held in the gold, counted the way people count: four strokes and a bar */
const TALLY = () => {
  const r = rnd(21)
  let d = ''
  for (let i = 0; i < 15; i++) {
    const g = Math.floor(i / 5) * 52,
      k = i % 5
    d += `<path pathLength="1" d="${k < 4 ? line(6 + g + k * 10 + r() * 2, 3 + r() * 3, 4 + g + k * 10 + r() * 3, 31 + r() * 3, r, { wob: 0.8 }) : line(g - 3, 25 + r() * 3, g + 42, 8 + r() * 3, r, { wob: 1 })}"/>`
  }
  return `<svg ${NS} class="tally" viewBox="0 0 156 36">${d}</svg>`
}
/** seconds ahead or behind, always with its sign */
export const signed = (d) => (d <= 0 ? '−' : '+') + Math.abs(d).toFixed(2)
export class Hud {
  constructor(ui) {
    this.ui = ui
    const e = (this.el = el('div', 'hud'))
    e.setAttribute('aria-hidden', 'true')
    const r = rnd(3)
    let rings = ''
    for (let i = 0; i < 9; i++)
      rings += `<path pathLength="1" style="stroke-width:${2.6 + (i > 5 ? 1.6 : 0)}" d="${loop(50, 50, 39 + i * 1.4 + r() * 4, 34 + i * 1.5 + r() * 4, r, { turns: 1.06 + r() * 0.2, wob: 0.06 + i * 0.006, from: r() * 6.3 })}"/>`
    e.innerHTML = `<div class="share"><svg ${NS} preserveAspectRatio="none" viewBox="0 0 1000 10"><path class="wash" d="${brush(-8, 0.4, 990, 8.6, r, { dry: 0.05 })}"/><path class="gap" d="${streaks(0, 0, 1000, 9, r, 7)}"/></svg></div>
<div class="tape tl"><b class="pos"></b><span class="of"></span><span class="lap"></span></div><div class="tape tr"><b class="time"></b><span class="sub"></span></div>
<div class="mid"><div class="six row">${'<i></i>'.repeat(6)}</div><div class="split"><b></b><span></span></div><div class="row one"><b class="total on"></b></div><div class="chain"><div class="row"><div class="swing"><span class="pts on"></span><span class="mul"><svg ${NS} class="rings" viewBox="0 0 100 100">${rings}</svg><b class="on"></b></span>${TALLY()}<svg ${NS} class="fuse" viewBox="0 0 200 12" preserveAspectRatio="none"><path d="${brush(2, 1, 190, 9, r, { bend: 1.5 })}"/></svg></div></div><span class="word on"></span></div></div>
<div class="gauge"><b class="kmh on">0</b><span class="unit on">km/h</span><span class="flask">${BOTTLE('fl')}</span></div><div class="rub"><svg ${NS} viewBox="0 0 74 42"><path class="shade" d="${line(9, 38, 66, 38, r)}${line(12, 41, 62, 41, r)}"/><path class="rubber" d="M4 14 L22 3 L70 3 L70 24 L52 36 L4 36Z"/><path class="sleeve" d="M24 14 L41 3 L70 3 L70 24 L52 36 L24 36Z"/><path class="pen" d="${line(4, 14, 52, 14, r, { over: 2 })}${line(52, 14, 52, 36, r, { over: 2 })}${line(52, 36, 4, 36, r, { over: 2 })}${line(4, 36, 4, 14, r, { over: 2 })}${line(4, 14, 22, 3, r)}${line(22, 3, 70, 3, r, { over: 2 })}${line(70, 3, 70, 24, r, { over: 2 })}${line(70, 24, 52, 36, r)}${line(52, 14, 70, 3, r)}${line(24, 14, 24, 36, r)}"/></svg><b class="on"></b><span class="on">undo <u>Z</u></span></div>
<div class="found"><div class="nibs"><span class="five"></span></div><em class="on"></em></div><div class="says"></div><div class="wrong"><b class="on">wrong way</b><svg ${NS} viewBox="0 0 120 60"><path d="M106 54 L106 28 Q104 8 82 8 L40 8 Q16 9 16 34 M3 20 L16 38 L31 21"/></svg></div>`
    const q = (s) => e.querySelector(s)
    this.$ = {
      share: q('.share svg'),
      pos: q('.pos'),
      of: q('.of'),
      lap: q('.lap'),
      tl: q('.tl'),
      time: q('.time'),
      sub: q('.sub'),
      tr: q('.tr'),
      total: q('.total'),
      mid: q('.mid'),
      chain: q('.chain'),
      swing: q('.swing'),
      pts: q('.pts'),
      mul: q('.mul'),
      x: q('.mul b'),
      rings: [...e.querySelectorAll('.rings path')],
      tally: [...e.querySelectorAll('.tally path')],
      fuse: q('.fuse'),
      word: q('.word'),
      kmh: q('.kmh'),
      level: q('.level'),
      flask: q('.flask'),
      rub: q('.rub'),
      left: q('.rub b'),
      says: q('.says'),
      wrong: q('.wrong'),
      six: [...e.querySelectorAll('.six i')],
      split: q('.split'),
      found: q('.found')
    }
    dress(this.$.split, DRAW.tracing, { seed: 13 })
    dress(
      q('.nibs'),
      (w, h, r) =>
        `<path class="slip" d="${area(0, 0, w, h, r, 1)}"/><path class="pen" d="${box(0, 0, w, h, r, { over: 5, wob: 0.8, twice: 0.5 })}"/>`,
      { seed: 14 }
    )
    dress(this.$.tl, DRAW.tape, { seed: 11 })
    dress(this.$.tr, DRAW.tape, { seed: 12 })
    this.pops = Array.from({ length: 6 }, (_, i) => {
      const p = el('div', 'pop')
      p.innerHTML = '<b class="on"></b><i class="on"></i>'
      e.append(p)
      return { p, b: p.firstChild, i: p.lastChild, until: 0, side: i % 2 ? 1 : -1, row: i >> 1 }
    })
    this.stamps = [0, 1].map(() => {
      const s = el('div', 'bankstamp', '<b></b><i></i>')
      this.$.chain.before(s)
      return s
    })
    this.smear = el('div', 'smear', '<b></b><b></b><b></b><i class="on">smudged</i>')
    this.$.chain.before(this.smear)
    this.last = {}
  }
  set(k, v, f) {
    if (this.last[k] === v) return false
    this.last[k] = v
    f(v)
    return true
  }
  text(k, v) {
    return this.set(k, v, (t) => {
      this.$[k].textContent = t
    })
  }
  /** A new drive on this sheet. */
  open(S) {
    this.full = 0
    this.wide = ''
    this.fit()
    this.el.dataset.mode = S.mode
    this.last = {}
    this.shown = 0
    this.wait = 0
    this.sc = 1
    this.vs = 0
    this.rot = 0
    this.k = 0
    this.t = 0
    this.flash = 0
    this.live = false
    this.note = null
    this.ce?.classList.remove('live')
    this.ui.thumbs?.el.classList.remove('calling')
    this.pops.forEach((p) => {
      p.until = 0
      p.p.getAnimations?.().forEach((a) => a.cancel())
    })
    this.$.says.textContent = ''
    this.$.chain.classList.remove('live')
    this.$.mid.classList.remove('busy')
    this.$.wrong.classList.remove('live')
    this.$.word.textContent = ''
    this.rings(1)
    this.gold(false)
    this.held(0)
    this.ahead = null
    this.told = 0
    this.blank = !(S.ghost?.guest || S.ghost?.first || S.ghost?.flying)
    this.line = null
    clearTimeout(this.wipe)
    for (const i of this.$.six) i.className = ''
    for (const q of [this.$.split, this.$.found]) {
      q.getAnimations().forEach((a) => a.cancel())
      q.classList.remove('live')
    }
    this.hint('')
    if (S.mode === 'trace') {
      this.$.of.textContent = '/' + S.laps
      this.of = -1
    }
    this.el.classList.add('live')
  }
  close() {
    this.el.classList.remove('live', 'ready')
  }
  /** How much a chain may swell: a phone on its side has little sky above the ring, a phone held upright little width. */
  fit() {
    const { W, H, tall, slim } = this.ui,
      { tl, tr } = this.$
    this.grow = tall ? 0.036 : 0.032
    this.most = 1.22 + (H < 480 ? 5.5 : 11) * this.grow
    const l = tl.offsetLeft + tl.offsetWidth,
      r = tr.offsetLeft
    this.room = tall ? W - 46 : slim ? W - 94 : W - 2 * Math.max(l, r > 0 ? W - r : 0, 60) - 30
    this.short = W < 760
    this.narrow = W < 620 || (tall && this.short) // no room beside the car: see _alone
    this.low = H < LOW
    this.wide = ''
    this.em = parseFloat(getComputedStyle(this.el).fontSize) || 16
    this.sem = parseFloat(getComputedStyle(this.$.swing).fontSize) || 24
    this.under = this.$.mid.offsetTop + this.$.chain.offsetTop + (slim ? 7 : 10) * this.em // below the number at its largest, its strokes, and the word for how loose it is
  } // the only place that asks the page for sizes: when a drive opens, when the count starts, when the window changes
  // ---- once a frame
  frame(dt, S) {
    const k = S.score,
      c = S.car,
      $ = this.$,
      n = ++this.k
    this.t += dt
    const calm = this.ui.still
    if (n % 3 === 0) this.text('kmh', String(Math.round(c.speed * 3.6)))
    if (n % 2 === 0) {
      const ink = Math.round((1 - k.ink) * 44) + 19
      this.set('ink', ink, (v) => {
        $.level.style.transform = `translateY(${v}px)`
        this.ui.thumbs.level(v)
      })
      this.set('dry', k.ink < 0.04, (v) => {
        $.flask.classList.toggle('dry', v)
        this.ui.root.classList.toggle('dry', v)
      })
      this.set('boost', c.boosting > 0.3, (v) => this.ui.root.classList.toggle('boosting', v))
    }
    if (n % 6 === 0) {
      const cv = S.painted / Math.max(1, S.cellN),
        pc = Math.floor(cv * 100)
      this.set('cv', Math.round(cv * 400), () => {
        $.share.style.transform = `translateX(${(clamp(cv, 0.004) - 1) * 100}%)`
      })
      if (S.shares && S.mode !== 'race') {
        // two crayons on one page (src/race/duo.js): how much of it is yours
        this.text('pos', Math.round(S.shares.share(S.me) * 100) + '%')
        this.text('lap', 'yours')
      } else if (S.mode === 'free') this.text('pos', pc + '%')
      else if (S.mode === 'race') {
        if (
          this.set('place', S.pos, () => {
            $.pos.textContent = S.pos
          })
        )
          this.place(S)
        this.who(S)
        if (this.told > 0) this.told -= dt * 6
        else {
          this.text('lap', S.done ? '' : S.lap >= S.laps ? 'last lap' : `lap ${S.lap} of ${S.laps}`)
          this.set('mood', '', () => {
            $.lap.dataset.mood = ''
          })
        }
      } else if (S.mode === 'drift') this.next(k.total)
      else if (S.mode === 'trace') {
        this.text('pos', String(Math.min(S.lap, S.laps)))
        this.text('lap', S.lap >= S.laps ? 'last lap' : 'lap')
      }
      this.text('left', S.mode === 'free' ? '' : '×' + S.undos)
      this.set('spent', S.mode !== 'free' && S.undos <= 0, (v) => {
        $.rub.classList.toggle('spent', v)
        this.ui.thumbs.undo.classList.toggle('spent', v)
      })
      this.set('undos', S.undos, (v) => this.ui.thumbs.undos(S.mode === 'free' ? '' : v))
      this.set('wrong', S.wrong > 0.9 && !S.done, (v) => $.wrong.classList.toggle('live', v))
    }
    if (n % 8 === 5) {
      const q = this.ui.game.set.seen
      if (S.mode === 'trace' && !this.told) this.begin(S)
      if (S.people < 2 && (this.note || !(q.steer && q.drift && q.gold && q.shoot))) this.coach(S)
    }
    if (n % 3 === 1) this.clock(S, dt * 3)
    this.chain(dt, S, calm)
  }
  clock(S, dt) {
    const $ = this.$
    if (this.flash > 0) {
      this.flash -= dt
      if (this.flash <= 0) {
        $.tr.classList.remove('hot')
        this.text('sub', S.mode === 'trace' ? this.beat(S) : S.bestLap ? 'best ' + clock(S.bestLap, 2) : '')
      }
      return
    }
    if (S.mode === 'free') return
    if (S.mode === 'drift') {
      const t = Math.max(0, S.clockLeft),
        low = t < 10
      this.text('time', clock(t, 1))
      this.set('low', low && !S.done, (v) => $.tr.classList.toggle('low', v))
    } else if (S.mode === 'trace') {
      this.text('time', clock(S.lapT, 1))
      if (this.k % 24 === 1) this.text('sub', this.beat(S))
    } else this.text('time', clock(S.raceT, 1))
  }
  // ---- tracing paper: alone against your own best lap
  beat(S) {
    const b = S.ghost?.best
    return b ? (S.ghost.guest?.who || 'to beat') + ' ' + clock(b, 2) : 'nothing to trace'
  }
  /** Said once, a second after GO. */
  begin(S) {
    if (S.raceT < 0.8) return
    this.told = 1
    const g = S.ghost?.guest
    if (g?.flying) this.hint(`${g.who || 'they'} will show you round.<br>the next lap counts`, 5)
    else if (S.ghost?.best == null) this.hint('nothing to trace yet.<br>draw one lap', 5)
  }
  /** A few words in pencil, for s seconds, and what comes after them; '' takes them away, and what would have come. */
  hint(text, s = 4, then = null) {
    const e = (this.he ||= this.el.appendChild(el('div', 'coach on trace')))
    clearTimeout(this.ht)
    if (!text) return e.classList.remove('live')
    e.innerHTML = text
    requestAnimationFrame(() => e.classList.add('live'))
    this.ht = setTimeout(() => {
      e.classList.remove('live')
      if (then) this.ht = setTimeout(then, 450)
    }, s * 1000)
  }
  /** Every sixth of a lap: ahead or behind. k = of is the line itself; that is said with the lap time, by lap() or by the finish. */
  split({ d, k, of }, S) {
    if (S.mode !== 'trace') return
    const up = d <= 0
    this.$.six[k - 1].className = up ? 'up' : 'down'
    if (k === of) {
      this.line = { d, up }
      return
    }
    this.scrap(signed(d), up ? 'ahead' : 'behind', up)
  }
  /** A scrap of tracing paper with one number on it, big enough to read at 200. */
  scrap(big, small, up, ms = 1900) {
    const s = this.$.split,
      calm = this.ui.still
    s.querySelector('b').textContent = big
    s.querySelector('span').textContent = small
    s.dataset.mood = up === null ? '' : up ? 'up' : 'down'
    s.classList.add('live')
    s.getAnimations().forEach((a) => a.cancel())
    const T = (y, r, k) => `translate(-50%,${y}) rotate(${r}deg) scale(${k})`
    s.animate(
      [
        { transform: calm ? T('0', -1.5, 1) : T('-60%', -9, 1.25), opacity: 0 },
        { transform: T('0', -1.5, 1), opacity: 1, offset: 0.09, easing: 'linear' },
        { transform: T('0', -1.5, 1), opacity: 1, offset: 0.84, easing: 'ease-in' },
        { transform: T('-30%', 2, 0.94), opacity: 0 }
      ],
      { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)' }
    ).onfinish = () => s.classList.remove('live')
  }
  /** The line: this lap's time and how it compares. */
  traced(time, S) {
    const L = this.line,
      last = S.done
    this.line = null
    const g = S.ghost?.guest
    this.scrap(
      clock(time, 2),
      L ? signed(L.d) + (L.up ? ', ' + (g ? 'quicker than ' + (g.who || 'theirs') : 'best line yet') : '') : 'your line',
      L ? L.up : null,
      3000
    )
    this.ui.sound(L?.up ? 'star' : 'lap')
    clearTimeout(this.wipe)
    this.wipe = setTimeout(() => {
      for (const i of this.$.six) i.className = ''
    }, 1500)
    if (!L && !last) this.hint(g ? `now beat ${g.who || 'it'}` : 'that is your line.<br>now beat it', 4.5)
  }
  /** UNDO: sixths that have been taken back are blank again. */
  undone(S) {
    if (S.mode !== 'trace') return
    const k = clamp(Math.floor(((S.car.prog - (S.lap - 1) * S.L) * 6) / S.L), 0, 5)
    this.$.six.forEach((e, i) => {
      if (i >= k) e.className = ''
    })
  }
  /** A gold nib: the row of five for a moment, the new one last to turn gold. */
  nib({ fresh, have, of }, all) {
    const f = this.$.found,
      five = f.querySelector('.five'),
      calm = this.ui.still
    five.innerHTML = nibrow(have, of)
    f.lastElementChild.textContent = have >= of && !all ? 'all five' : ''
    f.classList.add('live')
    f.getAnimations().forEach((a) => a.cancel())
    const ms = all ? 5200 : 3200,
      E = (x, o) => ({ transform: `translateX(${x})`, opacity: o })
    f.animate([E(calm ? '0' : '60%', 0), { ...E('0', 1), offset: 0.09 }, { ...E('0', 1), offset: 0.9 }, E('0', 0)], {
      duration: ms,
      easing: 'cubic-bezier(.2,.9,.3,1)'
    }).onfinish = () => f.classList.remove('live')
    const n = five.children[have - 1]
    if (n && fresh && !calm)
      n.animate(
        [
          { transform: 'translateY(-160%) rotate(-200deg) scale(2.6)', opacity: 0 },
          { transform: 'translateY(8%) rotate(8deg) scale(.86)', opacity: 1, offset: 0.7 },
          { transform: 'none', opacity: 1 }
        ],
        { duration: 620, delay: 180, fill: 'backwards', easing: 'cubic-bezier(.3,.1,.5,1)' }
      )
    else if (n && !calm)
      n.animate(
        [
          { transform: 'none' },
          { transform: 'rotate(-14deg) scale(1.2)' },
          { transform: 'rotate(10deg) scale(1.1)' },
          { transform: 'none' }
        ],
        { duration: 420, delay: 200 }
      )
  }
  place(S) {
    const was = this.was
    this.was = S.pos
    if (this.of !== S.cars.length) {
      this.of = S.cars.length
      this.$.of.textContent = '/' + S.cars.length
    }
    if (!was || S.phase !== 'race' || S.raceT < 1.5) return
    const up = S.pos < was
    this.$.pos.animate(
      [
        { transform: `translateY(${up ? 60 : -60}%) rotate(${up ? 14 : -14}deg) scale(1.5)`, color: up ? 'var(--green)' : 'var(--red)' },
        { transform: 'none', color: up ? 'var(--green)' : 'var(--red)', offset: 0.35 },
        { transform: 'none' }
      ],
      { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1)' }
    )
    this.ui.sound(up ? 'star' : 'tick')
  }
  /** Which pencil was that? */
  who(S) {
    const me = S.cars[0].prog,
      A = this.ahead,
      now = S.cars.map((c) => c.prog > me)
    this.ahead = now
    if (!A || S.raceT < 2 || S.done || S.phase !== 'race') return
    for (let i = 1; i < now.length; i++)
      if (A[i] !== now[i]) {
        const g = i < S.people ? 'the other one' : GRADES[i - S.people]?.[this.short ? 'id' : 'name'] || 'someone',
          up = !now[i]
        this.told = 1.7
        this.text('lap', up ? 'past ' + g : g + ' came by')
        this.set('mood', up ? 'up' : 'down', (v) => {
          this.$.lap.dataset.mood = v
        })
      }
  }
  next(total) {
    // whoever has all the stamps has nobody left to beat but themselves
    const { map, mode } = this.ui.game.session,
      best = this.ui.game.set.best[[map.id, mode, map.mood?.id].filter(Boolean).join(':')]?.score || 0,
      g = NEXT.find((x) => total < x[0]) || (total < best && [best, 'mine'])
    if (this.set('goal', g ? g[0] : 0, () => {})) {
      this.$.pos.textContent = g ? num(g[0]) : 'approved'
      this.$.lap.textContent = g ? (g[1] === 'mine' ? 'your best' : 'next stamp') : best ? 'your best yet' : 'keep drawing'
    }
  }
  // ---- pencil notes at the right moment of the first drives, then never again
  coach(S) {
    const g = this.ui.game,
      seen = g.set.seen,
      now = S.time,
      thumbs = this.ui.root.classList.contains('thumbed'),
      pad = g.input.last === 'pad',
      c = S.car,
      k = S.score,
      show = (n, text, s = 5) => {
        this.note = n
        this.at = now
        this.until = now + s
        const e = (this.ce ||= this.el.appendChild(el('div', 'coach on')))
        e.className = 'coach on ' + n
        e.innerHTML = `<div>${text}</div>` + ARROW[n]
        this.ui.thumbs.el.classList.toggle('calling', n === 'drift')
        requestAnimationFrame(() => e.classList.add('live'))
      },
      done = () => {
        this.ui.thumbs.el.classList.remove('calling')
        seen[this.note] = 1
        g.save({ seen })
        this.note = null
        this.ce?.classList.remove('live')
      }
    if (S.done || S.phase !== 'race' || g.autopilot || (this.note && now > this.until)) return this.note && done()
    const age = now - this.at
    switch (this.note) {
      case 'steer':
        if (Math.abs(c.steer) > 0.5 && age > 1.6) done()
        return
      case 'drift':
        if (k.inGold) {
          done()
          show(
            'gold',
            thumbs ? 'now let go of DRIFT.<br>keep it gold with the steering' : 'now let go.<br>keep it gold with the steering',
            6
          )
        }
        return // the ring is gold: hand over from the button to the wheel
      case 'gold':
        if (age > 1.8 && (k.gold > 2.2 || (!k.inGold && age > 2.6) || !c.slide)) {
          done()
          if (c.slide) show('shoot', 'straighten up<br>to shoot out', 3.5)
        }
        return
      case 'shoot':
        if (!c.slide && age > 1.2) done()
        return
    }
    const hall = S.mode === 'hub' // no clock runs there, and nobody needs to know more than how to steer
    if (!seen.steer && (hall ? S.walked === 1 && !S.tour && this.t > 1 : S.raceT > 0.7))
      return show('steer', thumbs ? 'slide this thumb<br>to steer' : pad ? 'left stick steers' : 'arrows steer.<br>up is go')
    if (hall) return
    const near = () => [20, 32, 44].reduce((m, d) => Math.max(m, Math.abs(S.road.at(c.s + d, 0, (this.rq ||= {})).k)), 0) > 0.021
    if ((!seen.drift || (!seen.gold && !c.slide)) && c.speed > 15 && near())
      return show('drift', `hold ${thumbs ? 'DRIFT' : pad ? 'A' : 'SPACE'}<br>until the ring turns gold`, 6)
    if (seen.gold && !seen.shoot && k.gold > 1.6) show('shoot', 'straighten up<br>to shoot out', 3.5)
  }
  // ---- the chain
  chain(dt, S, calm) {
    const k = S.score,
      $ = this.$,
      c = S.car,
      on = k.pts > 9 && S.phase !== 'rewind'
    if (on !== this.live) {
      this.live = on
      $.chain.classList.toggle('live', on)
      $.mid.classList.toggle('busy', on)
      if (on) {
        this.sc = 0.7
        this.vs = 6
        this.rings(k.mult)
      }
    }
    this.wait -= dt
    if (this.wait <= 0 && this.shown !== k.total) {
      const d = k.total - this.shown
      this.shown = Math.abs(d) < 4 ? k.total : this.shown + d * Math.min(1, dt * 11)
    }
    this.text('total', this.shown > 0 || S.mode === 'drift' ? num(this.shown) : '')
    if (!on) return
    const m = k.mult,
      size = Math.min(m, 10) - 1 + clamp((m - 10) / 20) * 4, // past ten it grows on, only slower
      base = 1 + size * this.grow + (k.inGold ? 0.1 : 0),
      heat = clamp(k.angle * 1.1) * clamp(m / 6, 0.25, 1)
    this.vs += ((base - this.sc) * 260 - this.vs * 17) * dt
    this.sc += this.vs * dt
    this.rot += (clamp(c.beta * -9, -9, 9) - this.rot) * Math.min(1, dt * 7)
    const j = calm ? 0 : heat * (1.4 + Math.min(m, 16) * 0.34) * this.ui.shake,
      t = this.t
    $.swing.style.transform = `translate(${(Math.sin(t * 61) * j).toFixed(1)}px,${(Math.sin(t * 47 + 1) * j).toFixed(1)}px) rotate(${(this.rot + Math.sin(t * 39) * j * 0.25).toFixed(2)}deg) scale(${(Math.min(clamp(this.sc, 0.5, this.most), this.full ? this.room / this.full : 9) / 1.5).toFixed(3)})` // set half as large again as it is shown, so that it stays sharp when it swells
    if (this.tl && !k.gold) this.held(0)
    if (this.k % 3 === 2) {
      const t = num(k.pts)
      this.text('pts', t)
      const n = t.length * 20 + m
      if (n !== this.wide) {
        this.wide = n
        this.full = ((width(t) * 3.4 + 4.1 + (m >= 10 ? 0.3 : 0)) * this.sem) / 1.5
      }
    }
    if (
      this.set('m', m, () => {
        $.x.textContent = '×' + m
        $.chain.dataset.heat = m >= 30 ? 7 : m >= 20 ? 6 : m >= 15 ? 5 : m >= 10 ? 4 : m >= 7 ? 3 : m >= 4 ? 2 : m >= 2 ? 1 : 0
      })
    )
      this.rings(m)
    const left = clamp(1 - (k.idle - 0.12) / (patience(m) - 0.12))
    this.set('fuse', Math.round(left * 50), () => {
      $.fuse.style.transform = `scaleX(${left.toFixed(3)})`
      $.fuse.classList.toggle('short', left < 0.45)
    })
  }
  /** Nine rings to every ten steps. Then they begin again, in another colour. */
  rings(m) {
    const n = m > 10 ? (m - 1) % 10 : m - 1
    this.$.rings.forEach((p, i) => p.classList.toggle('on', i < n))
  }
  /** the slide is at the angle it wants to be held at */
  gold(on) {
    this.$.chain.classList.toggle('gold', on)
    if (on) this.vs += 2
  }
  held(n) {
    this.tl = n
    const g = this.$.tally
    g.forEach((p, i) => p.classList.toggle('on', i < n))
    if (!n) return
    this.vs += 3
    const m = Math.min(n, g.length) - 1,
      used = Math.floor(m / 5) * 52 + (m % 5 < 4 ? (m % 5) * 10 + 14 : 48)
    g[0].parentNode.style.transform = this.ui.tall || this.ui.slim ? '' : `translateX(${((1 - used / 156) * 100).toFixed(1)}%)`
  } // on a wide screen the strokes stand against the number
  mult(m) {
    this.vs += 7 + Math.min(m, 16) * 0.5
    if (WORDS[m]) this._word(WORDS[m])
    if (m % 5 || this.ui.still) return
    // something has gone off
    this.vs += 9
    this.$.mul.animate(
      [
        { transform: 'scale(2.1) rotate(-14deg)' },
        { transform: 'scale(.92) rotate(3deg)', offset: 0.3 },
        { transform: 'scale(1.06) rotate(-1deg)', offset: 0.55 },
        { transform: 'none' }
      ],
      { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }
    )
  }
  /** A word under the number. */
  _word(w) {
    const e = this.$.word
    e.textContent = w
    e.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-6px) scale(1.7) rotate(-7deg)' },
        { opacity: 1, transform: 'translate(-50%,0) scale(1) rotate(-3deg)', offset: 0.14 },
        { opacity: 1, transform: 'translate(-50%,0) scale(1.03) rotate(-3deg)', offset: 0.7 },
        { opacity: 0, transform: 'translate(-50%,8px) scale(1) rotate(-3deg)' }
      ],
      { duration: 1300, easing: 'ease-out' }
    )
  }
  /** A wall in the middle of a long chain: half the multiplier is gone, and it goes on. */
  dent({ from, to }) {
    this.vs -= 10
    this._word(`×${from}, now ×${to}`)
    this.ui.sound('deny')
    this.$.mul.animate(
      [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 1.4}deg)` })),
      { duration: 420 }
    )
  }
  bank({ v, m, p }) {
    if (v < 120) {
      this.wait = 0
      return
    }
    const s = this.stamps.reverse()[0],
      big = v >= 4000 ? 2 : v >= 800 ? 1 : 0,
      tilt = -3 - Math.random() * 5
    s.dataset.big = big
    s.firstChild.textContent = num(v)
    s.lastChild.textContent = m > 1 ? `${num(p)} × ${m}` : ''
    this.wait = big ? 0.86 : 0.6
    s.getAnimations().forEach((a) => a.cancel())
    this.ui.sound(big ? 'bank' : 'tick')
    const T = (y, r, k) => `translate(-50%,${y}) rotate(${r}deg) scale(${k})`
    s.animate(
      [
        { transform: T('0', tilt - 9, big ? 2.6 : 1.6), opacity: 0 },
        { transform: T('0', tilt, 0.93), opacity: 1, offset: 0.09, easing: 'ease-out' },
        { transform: T('0', tilt, 1), opacity: 1, offset: 0.15 },
        { transform: T('0', tilt, 1), opacity: 1, offset: 0.66, easing: 'cubic-bezier(.5,0,.9,.4)' },
        { transform: T('-2.6em', 0, 0.3), opacity: 0.2 }
      ],
      { duration: big ? 1150 : 850 }
    )
    if (big && !this.ui.still)
      this.$.total.parentNode.animate(
        [{ transform: 'none' }, { transform: `translateY(${4 + big * 4}px)`, offset: 0.12 }, { transform: 'none' }],
        { duration: 260 }
      )
    this.$.total.animate([{ transform: 'none' }, { transform: `scale(${1.15 + big * 0.14})`, offset: 0.2 }, { transform: 'none' }], {
      duration: 420,
      delay: this.wait * 1000
    })
  }
  smudge(n) {
    const s = this.smear,
      t = num(n)
    ;[...s.children].forEach((b, i) => {
      if (i < 3) b.textContent = t
    })
    this.ui.sound('deny')
    s.style.visibility = 'visible'
    ;[...s.children].forEach((b, i) => {
      b.getAnimations().forEach((a) => a.cancel())
      b.animate(
        i < 3
          ? [
              { transform: 'translate(-50%,0)', opacity: 0.9 - i * 0.25 },
              {
                transform: `translate(calc(-50% + ${0.5 + i * 0.5}em),.05em) skewX(${-16 - i * 9}deg) scaleX(${1.2 + i * 0.24})`,
                opacity: 0.8 - i * 0.22,
                offset: 0.16
              },
              { transform: `translate(calc(-50% + ${0.9 + i}em),.1em) skewX(${-24 - i * 12}deg) scaleX(${1.5 + i * 0.5})`, opacity: 0 }
            ]
          : [
              { opacity: 0, transform: 'translate(-50%,0) rotate(3deg) scale(1.4)' },
              { opacity: 1, transform: 'translate(-50%,0) rotate(-2deg)', offset: 0.14 },
              { opacity: 1, transform: 'translate(-50%,0) rotate(-2deg)', offset: 0.7 },
              { opacity: 0, transform: 'translate(-50%,.4em) rotate(-2deg)' }
            ],
        { duration: i < 3 ? 900 : 1200, easing: 'ease-out', fill: 'both' }
      )
    })
  }
  // ---- words thrown up by the world
  pop({ text, points, x, y, z, kind }, S) {
    const { W, H } = this.ui,
      v = S.cam.position.clone().set(x, y, z).project(S.cam),
      gone = v.z > 1
    let px = (v.x * 0.5 + 0.5) * W,
      py = (0.5 - v.y * 0.5) * H
    if (gone) {
      px = W - px
      py = H * 0.6
    }
    this.vs += kind === 'big' ? 5 : 1.6
    const now = performance.now(),
      wide = !this.ui.tall,
      bang = kind === 'bang'
    if (bang && (gone || px < 0 || px > W || py < 0)) return
    const same = this.pops.find((q) => q.name === text && q.until - now > 260)
    if (same && !bang) {
      same.n++
      same.sum += points
      same.b.textContent = text + ' ×' + same.n
      same.i.textContent = same.sum ? '+' + same.sum : ''
      same.i.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 180 })
      return
    }
    if ((this.narrow || this.low) && !bang && !this._alone(kind, now)) return
    const side = px < W * 0.49 ? -1 : px > W * 0.51 ? 1 : (this.flip = -(this.flip || 1)),
      free = this.pops.filter((q) => q.until < now),
      P = free.find((q) => q.side === side) || free[0] || this.pops.reduce((a, b) => (a.until < b.until ? a : b))
    const big = kind === 'big',
      ms = bang ? 520 : big ? 1150 : 900
    P.until = now + ms
    P.name = text
    P.n = 1
    P.sum = points
    P.since = now
    P.rank = RANK[kind] || 0
    P.b.textContent = text
    P.i.textContent = points ? '+' + points : ''
    P.p.dataset.kind = kind || ''
    P.p.style.fontSize = big ? '1.5em' : ''
    px = clamp(px, 20, W - 20)
    py = clamp(py, H * (wide ? 0.2 : 0.3), H * 0.8)
    const s = P.side,
      tilt = s * (3 + Math.random() * 7),
      T = (a, b, r, k) => `translate(${a.toFixed(0)}px,${b.toFixed(0)}px) translate(-50%,-50%) rotate(${r.toFixed(1)}deg) scale(${k})`
    P.p.getAnimations().forEach((a) => a.cancel())
    if (bang) {
      P.p.animate(
        [
          { transform: T(px, py, 0, 0.3), opacity: 1 },
          { transform: T(px, py - 26, tilt, 1.5), opacity: 1, offset: 0.3 },
          { transform: T(px, py - 22, tilt, 1.2), opacity: 1, offset: 0.7 },
          { transform: T(px, py - 20, tilt, 1), opacity: 0 }
        ],
        { duration: ms, easing: 'ease-out' }
      )
      return
    }
    const half = Math.min(
        W * 0.42,
        ((width(text) + (points ? width('+' + points) + 0.25 : 0)) * 1.28 * this.em * (big ? 1.5 : kind === 'gold' ? 1.25 : 1)) / 2 + 8
      ),
      row = this.low ? 0 : P.row,
      rx = this.narrow ? W / 2 : clamp(W * 0.5 + s * (wide ? W * (0.15 + row * 0.025) + half : W * 0.16), half, W - half),
      ry = this.narrow ? this.under : H * (wide ? 0.45 - row * 0.07 : 0.45 - row * 0.045),
      most = big ? 1.35 : 1.2 // how large it is for a moment. Then too it has to stay on the page
    P.p.animate(
      [
        { transform: T(px, py, -tilt * 2, 0.35), opacity: 0.6, easing: 'cubic-bezier(.2,.7,.3,1)' },
        {
          transform: T(
            clamp(px + (rx - px) * 0.62, half * most, W - half * most),
            Math.max(H * (wide ? 0.13 : 0.26), Math.min(py, ry) - H * 0.07),
            tilt * 1.6,
            most
          ),
          opacity: 1,
          offset: 0.17,
          easing: 'ease-in-out'
        },
        { transform: T(rx, ry, tilt, 1), opacity: 1, offset: 0.36 },
        { transform: T(rx + s * 5, ry - 6, tilt, 1), opacity: 1, offset: 0.76, easing: 'ease-in' },
        { transform: T(rx + s * 12, ry - 30, tilt * 1.4, 0.92), opacity: 0 }
      ],
      { duration: ms }
    )
  }
  /** On an upright phone, and in a narrow or low half of a screen for two, there is one place for the small words, and one of them at a time. A great one is not pushed away by a small one, and whatever is not said still counts. */
  _alone(kind, now) {
    const on = this.pops.find((q) => q.until > now && q.p.dataset.kind !== 'bang'),
      rank = RANK[kind] || 0
    if (!on) return true
    if (on.rank > rank || (on.rank === rank && now - on.since < 420)) return false
    on.until = 0
    on.p.getAnimations().forEach((a) => a.cancel())
    return true
  }
  // ---- words of ours
  say(text, cls = '', ms = 900, frames) {
    const e = el('div', 'say on boil ' + cls, text)
    this.$.says.append(e)
    const a = e.animate(
      frames || [
        { transform: 'translate(-50%,-50%) scale(1.8) rotate(-7deg)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(.96) rotate(-2deg)', opacity: 1, offset: 0.13 },
        { transform: 'translate(-50%,-50%) scale(1) rotate(-2deg)', opacity: 1, offset: 0.78 },
        { transform: 'translate(-50%,-62%) scale(1) rotate(-1deg)', opacity: 0 }
      ],
      { duration: ms, easing: 'ease-out', fill: 'both' }
    )
    a.onfinish = () => e.remove()
    return e
  }
  count(n) {
    this.el.classList.add('ready')
    if (n === 3) this.fit()
    this.$.says.querySelector('.sheetname')?.remove()
    if (n) this.say(n, 'count', 720)
    else
      this.say('draw!', 'count go', 820, [
        { transform: 'translate(-90%,-50%) scale(1.5,.8) skewX(-30deg)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.06) skewX(-7deg) rotate(-4deg)', opacity: 1, offset: 0.16 },
        { transform: 'translate(-48%,-50%) skewX(-7deg) rotate(-4deg)', opacity: 1, offset: 0.66 },
        { transform: 'translate(20%,-52%) scale(1.3,.85) skewX(-34deg) rotate(-4deg)', opacity: 0 }
      ])
  }
  lap({ lap, time }, S) {
    if (S.mode === 'trace') this.traced(time, S)
    const best = S.bestLap === time && S.times.length > 1
    this.flash = 2.4
    this.$.tr.classList.add('hot')
    this.text('time', clock(time, 2))
    this.text('sub', best ? 'best lap yet' : `lap ${lap - 1}`)
    if (S.mode === 'race' && lap === S.laps) this.say('last lap', 'mid2', 1500)
  }
  /** The giant of the sheet is up. Said after "last lap", where that is being said. */
  wakes({ wakes }, S) {
    if (!wakes) return
    const [a] = this.say(wakes, 'mid2 wakes', 2600).getAnimations()
    a?.effect.updateTiming({ delay: S.mode === 'race' ? 1300 : 0 })
  }
  /** The caption while the page draws itself. */
  title(map) {
    const n = el('div', 'sheetname')
    n.innerHTML = `<i class="on">sheet ${map.no ?? '–'}</i>${map.stamps ? `<div class="hers">${crayon(map.name, { seed: 4 })}</div>` : `<b class="on boil">${map.name}</b>`}<span class="on">${map.tagline || ''}</span>`
    this.$.says.append(n)
  }
}
