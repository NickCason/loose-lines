// Pick a sheet: the maps as finished drawings, pinned side by side. The more of a page you have coloured, the more of its picture is painted.
import { file } from '../core/file.js'
import { Road } from '../core/road.js'
import { loadMap, SECRET } from '../maps/index.js'
import { STAMPS } from '../race/score.js'
import { Colouring, coloured, crayon, lettermagnet, magnet, PLASTIC, star, stick, torn, WAX, waxline } from './crayon.js'
import { got, nib, row as nibrow } from './nibs.js'
import { bloom, box, button, clock, curve, dress, DRAW, el, hatch, hex, line, num, rnd, stamp } from './ink.js'
export const MODES = {
  race: ['Race', 'three laps, five pencils'],
  drift: ['Drift', 'two minutes'],
  free: ['Free sketch', 'no clock'],
  trace: ['Trace', 'five laps against your best']
}
/** The lap you would be tracing, or null: what src/race/ghost.js has kept of this sheet. */
const toTrace = (id) => {
  try {
    const o = JSON.parse(localStorage.getItem('loose-lines-trace-' + id) || '{}')
    return (o.flying || o.first)?.t || null
  } catch {
    return null
  }
}
const SHE = 0.5 // how much of her own drawing she coloured in; the rest is for whoever drives there
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  mix = (c, k, to) => {
    const a = [16, 8, 0].map((s) => (c >> s) & 255),
      b = [16, 8, 0].map((s) => (to >> s) & 255)
    return (
      '#' +
      a
        .map((v, i) =>
          Math.round(v + (b[i] - v) * k)
            .toString(16)
            .padStart(2, '0')
        )
        .join('')
    )
  }
/** the road from above as one brush line. Returns svg; w x h is the box it must fit */
export function roadline(road, w = 300, h = 170, cls = '') {
  const [x0, z0, x1, z1] = road.box,
    turn = x1 - x0 > z1 - z0 !== w > h,
    P = [],
    W = turn ? z1 - z0 : x1 - x0,
    H = turn ? x1 - x0 : z1 - z0,
    k = Math.min((w - 24) / W, (h - 24) / H),
    ox = (w - W * k) / 2,
    oy = (h - H * k) / 2,
    at = (i) => (turn ? [ox + (z1 - road.z[i]) * k, oy + (x1 - road.x[i]) * k] : [ox + (x1 - road.x[i]) * k, oy + (z1 - road.z[i]) * k])
  for (let i = 0; i < road.n; i += 5) P.push(at(i))
  P.push(P[0])
  const s = at(Math.round(road.startI || 0) % road.n),
    t = at((Math.round(road.startI || 0) + 14) % road.n),
    a = Math.atan2(t[1] - s[1], t[0] - s[0]),
    c = Math.cos(a),
    q = Math.sin(a),
    T = (u, v) => `${(s[0] + c * u - q * v).toFixed(1)} ${(s[1] + q * u + c * v).toFixed(1)}`,
    r = rnd(6),
    J = (n) => P.map(([x, y]) => [x + (r() - 0.5) * n, y + (r() - 0.5) * n])
  return `<svg ${NS} class="roadline ${cls}" viewBox="0 0 ${w} ${h}"><path class="b1" pathLength="1" d="${curve(P)}"/><path class="b2" d="${curve(J(1.6))}"/><path class="flagline" d="M${T(0, -8)}L${T(0, 8)}M${T(5, -12)}L${T(17, -12)}M${T(12, -16)}L${T(18, -12)}L${T(12, -8)}"/></svg>`
}
export class Sheets {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen sheets veil')
    for (const n of ['pointerdown', 'click'])
      this.el.addEventListener(
        n,
        (e) => {
          if (this.party && n === 'pointerdown') this.wake()
          if (this.party || performance.now() - (this.over || 0) < 350) {
            e.stopPropagation()
            e.preventDefault()
          }
        },
        true
      )
    this.bar = el('div', 'modes')
    this.wall = el('div', 'wall')
    this.wall.setAttribute('role', 'list')
    this.el.append(this.bar, this.wall)
    this.cards = []
  }
  open({ mode }) {
    this.mode = mode
    const u = this.ui
    this.bar.textContent = ''
    this.bar.append(button('<b>←</b>', () => u.back(), { cls: 'backbtn', kind: 'bare', label: 'Back' }))
    for (const m in MODES) {
      const b = button(
        `<b>${MODES[m][0]}</b>`,
        () => {
          if (this.mode === m) return
          this.mode = m
          u.sound('tick')
          this.fill()
        },
        { cls: 'mode', kind: 'bare' }
      )
      b.dataset.mode = m
      this.bar.append(b)
    }
    const L = u.game.sheets,
      S = u.game.set
    if (this.cards.length !== L.length) this.reset()
    if (!this.cards.length) for (const id of L) this.cards.push(id === SECRET ? this.door(id) : this.card(id))
    this.lure(L)
    this.fill()
    const kid = this.cards.find((c) => c.id === SECRET)
    if (kid && !S.seen.fridge) {
      this.debut(kid)
      return null
    }
    const last = this.cards.find((c) => c.id === u.last) || this.cards[0]
    requestAnimationFrame(() => (last.door || last.b).scrollIntoView({ inline: 'center', block: 'nearest' }))
    return last.b
  }
  reset() {
    this.cards = []
    this.party = null
    this.wall.classList.remove('party')
    this.wall.textContent = ''
  }
  close() {
    this._enough()
  }
  /** Any key or tap during the ceremony: let it be over. */
  wake() {
    const P = this.party
    if (!P) return false
    if (P.hurry) return true
    P.hurry = true
    for (const f of P.waits.splice(0)) f()
    for (const a of P.anims)
      try {
        a.finish()
      } catch {
        /* one that never ends */
      }
    return true
  }
  _enough() {
    if (!this.party) return
    this.wake()
    this.party = null
    this.wall.classList.remove('party')
    this.over = performance.now()
    this.flight?.remove()
    for (const c of this.cards) {
      c.b.classList.remove('blank', 'spelling')
      c.door?.classList.remove('away')
      c.b.querySelector('.doing')?.remove()
    }
    this.wall.querySelectorAll('.lent').forEach((e) => e.classList.remove('lent'))
  }
  /** From five nibs on there is a magnet at the end of the wall, and from ten another. They hold nothing. */
  lure(L) {
    this.wall.classList.toggle('four', L.length > 3)
    this.wall.querySelector('.lure')?.remove()
    const S = this.ui.game.set,
      n = L.reduce((s, id) => s + got(S, id), 0)
    if (L.length > 3 || n < 5) return
    const e = el('div', 'lure', magnet(PLASTIC.red, 'one') + (n >= 10 ? magnet(PLASTIC.yellow, 'two') : ''))
    e.setAttribute('aria-hidden', 'true')
    this.wall.append(e)
  }
  /** The fourth sheet does not hang on the wall. It is on the fridge. */
  door(id) {
    const D = el('div', 'door', '<i class="gap"></i><i class="grip"></i>'),
      c = this.card(id)
    D.append(c.b)
    D.insertAdjacentHTML(
      'beforeend',
      `<div class="stuck">${lettermagnet('R', PLASTIC.blue, 'm3')}${lettermagnet('4', PLASTIC.green, 'm4')}${lettermagnet('Q', PLASTIC.purple, 'm5')}${lettermagnet('B', PLASTIC.orange, 'm6')}</div>`
    )
    this.wall.append(D)
    c.door = D
    c.b.insertAdjacentHTML('beforeend', magnet(PLASTIC.red, 'm1') + magnet(PLASTIC.yellow, 'm2'))
    return c
  }
  /** Fifteen nibs' worth: the fridge comes in at the end of the wall with a blank sheet on it, the nibs fly over from the other three, and somebody small draws the picture. Six seconds; a tap ends it. */
  async debut(c) {
    const u = this.ui,
      D = c.door,
      b = c.b,
      S = u.game.set,
      P = (this.party = { hurry: u.still, waits: [], anims: [] }),
      on = () => this.party === P,
      wait = (ms) =>
        P.hurry
          ? null
          : new Promise((ok) => {
              const t = setTimeout(ok, ms)
              P.waits.push(() => {
                clearTimeout(t)
                ok()
              })
            }),
      play = (e, k, o) => {
        const a = e.animate(k, { fill: 'both', ...o })
        P.anims.push(a)
        if (P.hurry)
          try {
            a.finish()
          } catch {
            /* fine */
          }
        return a
      },
      W = innerWidth,
      H = innerHeight,
      r = rnd(15),
      pic = b.querySelector('.pic')
    this.wall.classList.add('party')
    D.classList.add('away')
    b.classList.add('blank', 'spelling')
    this.flight?.remove()
    const F = (this.flight = el('div', 'flight'))
    this.el.append(F)
    u.tell('All fifteen gold nibs. A fourth sheet has turned up.')
    await c.ready
    const imgs = [...b.querySelectorAll('img')]
    await Promise.all(imgs.map((i) => i.decode?.().catch(() => {})))
    await wait(450)
    if (!on()) return
    // the nibs leave their sheets and gather in the middle
    const R = Math.min(W, H),
      cloud = (j, a) => [
        W * 0.5 + Math.cos((j / 15) * 6.283 + a) * R * (0.2 + 0.05 * (j % 3)),
        H * 0.46 + Math.sin((j / 15) * 6.283 + a) * R * (0.17 + 0.04 * (j % 3))
      ],
      T = ([x, y], q, k) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${q}deg) scale(${k})`,
      homes = [...this.wall.querySelectorAll('.sheet:not(.waxy) .nibby')],
      N = homes.slice(0, 15).map((h, j) => {
        const q = h.getBoundingClientRect(),
          seen = q.right > 0 && q.left < W && q.width > 0,
          e = el('i', 'flyer', nib(true))
        F.append(e)
        h.classList.add('lent')
        const from = seen ? [q.left, q.top] : [q.left < 0 ? -40 : W + 40, H * (0.2 + 0.6 * r())]
        play(
          e,
          [
            { transform: T(from, 0, 1), opacity: seen ? 1 : 0 },
            { transform: T(cloud(j, 0), 200 + j * 20, 1.7), opacity: 1, offset: 0.55, easing: 'linear' },
            { transform: T(cloud(j, 1.1), 420 + j * 20, 1.8), opacity: 1 }
          ],
          { duration: 1500, delay: j * 32, easing: 'cubic-bezier(.3,.1,.3,1)' }
        )
        return e
      })
    u.sound('whoosh')
    await wait(520)
    if (!on()) return
    // the fridge
    D.classList.remove('away')
    const end = this.wall.scrollWidth - this.wall.clientWidth // measured before the door is moved aside: a transform makes the wall longer for as long as it lasts, and a wall that snaps would run after the door (hence .party)
    this.wall.scrollTo({ left: end, behavior: P.hurry ? 'auto' : 'smooth' })
    play(
      D,
      [
        { transform: 'translateX(130%)', transformOrigin: '100% 50%' },
        { transform: 'scaleX(1.024)', transformOrigin: '100% 50%', offset: 0.78, easing: 'ease-out' },
        { transform: 'none', transformOrigin: '100% 50%' }
      ],
      { duration: 900, easing: 'cubic-bezier(.3,.5,.3,1)' }
    )
    await wait(700)
    if (!on()) return
    S.seen.fridge = 1
    u.game.save({ seen: S.seen })
    u.sound('stamp')
    if (!P.hurry)
      play(
        this.wall,
        [{ transform: 'none' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'none' }],
        { duration: 200, fill: 'none' }
      )
    await wait(420)
    if (!on()) return
    // one after another they go into the paper
    const q = pic.getBoundingClientRect()
    N.forEach((e, j) =>
      play(
        e,
        [
          { transform: T(cloud(j, 1.1), 420 + j * 20, 1.8), opacity: 1 },
          {
            transform: T([q.left + q.width * (0.15 + 0.7 * r()), q.top + q.height * (0.2 + 0.6 * r())], 760, 0.7),
            opacity: 1,
            offset: 0.92
          },
          { transform: T([q.left + q.width * 0.5, q.top + q.height * 0.5], 780, 0.2), opacity: 0 }
        ],
        { duration: 420, delay: j * 38, easing: 'cubic-bezier(.6,0,.8,.5)' }
      )
    )
    u.sound('nib')
    await wait(520)
    if (!on()) return
    // and somebody draws
    const cv = el('canvas', 'doing'),
      tip = el('i', 'tip-of-wax', stick(WAX[0]))
    cv.width = 480
    cv.height = 336
    pic.append(cv, tip)
    await new Promise((ok) => {
      const C = new Colouring(cv, imgs[0], imgs[1]),
        t0 = performance.now()
      let said = 0,
        was = -1
      const step = () => {
        if (!on()) return ok()
        const s = (performance.now() - t0) / 1000,
          end = 1 + SHE,
          t = P.hurry ? end : s < 1.15 ? s / 1.15 : 1 + (s - 1.15) / 2,
          [x, y] = C.to(Math.min(end, t)),
          k = Math.floor(t * 5) % WAX.length
        if (k !== was) {
          was = k
          tip.innerHTML = stick(WAX[k])
        }
        tip.style.left = x * 100 + '%'
        tip.style.top = y * 100 + '%'
        if (s > said && !P.hurry) {
          said = s + 0.27
          u.sound('draw')
        }
        if (t >= end) return ok()
        requestAnimationFrame(step)
      }
      step()
    })
    if (!on()) return
    tip.remove()
    b.classList.remove('blank')
    cv.remove()
    // her name for it, letter by letter
    const L = [...b.querySelectorAll('.nm path')]
    if (!P.hurry) {
      L.forEach((e, i) => play(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: i * 42 }))
      u.sound('draw')
    }
    b.classList.remove('spelling')
    await wait(L.length * 42 + 260)
    if (!on()) return
    const badge = b.querySelector('.fresh')
    if (badge)
      play(
        badge,
        [
          { transform: 'rotate(-40deg) scale(3)', opacity: 0 },
          { transform: 'rotate(6deg) scale(.9)', opacity: 1, offset: 0.7 },
          { transform: 'rotate(9deg) scale(1)', opacity: 1 }
        ],
        { duration: 300 }
      )
    await wait(190)
    if (!on()) return
    u.sound('stamp')
    u.sound('cheer')
    navigator.vibrate?.([20, 40, 20])
    await wait(500)
    if (!on()) return
    P.hurry = true
    this._enough()
    u.nav.use(this.el, b)
  }
  card(id) {
    const kid = id === SECRET,
      c = { id, kid },
      b = (c.b = button('', () => this.ui.start(id, this.mode), {
        cls: 'sheet' + (kid ? ' waxy' : ''),
        kind: kid ? 'bare' : 'note',
        shade: 9,
        ring: DRAW.frame
      }))
    if (kid)
      dress(b, (w, h, r) => {
        const d = torn(w, h, r)
        return `<path class="under" d="${d}" transform="translate(4 7)"/><path class="pad-paper" d="${d}"/>`
      })
    const n = b.querySelector('.in')
    n.innerHTML = `<span class="pic"><img class="dry" alt="" draggable="false"><img class="wet" alt="" draggable="false"></span><span class="no"><em></em><span class="five"></span></span><b class="nm"></b><span class="tag"></span><span class="map"></span><span class="data"></span>`
    if (!kid) b.append(el('i', 'pin'))
    b.setAttribute('role', 'listitem')
    b.style.setProperty('--tilt', (rnd(id.length * 7 + id.charCodeAt(0))() - 0.5) * 2.4 + 'deg')
    this.wall.append(b)
    const [dry, wet] = n.querySelectorAll('img'),
      lost = (e) => {
        e.target.remove()
        if (b.classList.contains('nopic')) return
        b.classList.add('nopic')
        const r = rnd(id.length)
        n.querySelector('.pic').innerHTML +=
          `<svg ${NS} viewBox="0 0 300 210"><path class="void" d="${box(8, 8, 284, 194, r)}${line(8, 8, 292, 202, r)}${line(292, 8, 8, 202, r)}"/><path class="void thin" d="${hatch(96, 82, 108, 44, r, { gap: 6 })}"/></svg><em>view to follow</em>`
      }
    dry.onerror = lost
    wet.onerror = lost
    dry.src = file(`./sheets/${id}-ink.webp`)
    wet.src = file(`./sheets/${id}.webp`)
    c.ready = loadMap(id)
      .then((m) => {
        const T = m.theme || {},
          dark = T.medium === 2
        b.style.setProperty('--slip', dark ? hex(T.paper) : mix(T.paper ?? 0xf6efdf, 0.35, 0xffffff))
        b.style.setProperty('--ink', hex(T.ink ?? 0x2b2730))
        b.style.setProperty('--hot', dark ? '#ffb060' : '#c8402f')
        b.style.setProperty('--roadc', dark ? '#ffd35c' : hex(T.ink ?? 0x2b2730))
        b.dataset.medium = T.medium || 0
        const q = (s) => n.querySelector(s)
        q('.no em').textContent = `Sheet ${m.no}`
        if (kid) q('.nm').innerHTML = crayon(m.name, { seed: 4 })
        else q('.nm').textContent = m.name
        q('.tag').textContent = m.tagline || ''
        b.setAttribute('aria-label', `Sheet ${m.no}, ${m.name}`)
        c.map = m
        const road = new Road(m.road)
        road.startI = (m.start || 0) / road.ds
        c.len = road.length
        c.road = road
        q('.map').innerHTML = kid ? '' : roadline(road)
        this.fill(c)
      })
      .catch(() => {
        b.disabled = true
        b.classList.add('unfinished')
        n.querySelector('.nm').textContent = 'Not drawn yet'
      })
    return c
  }
  fill(one) {
    const S = this.ui.game.set
    this.bar.querySelectorAll('.mode').forEach((b) => {
      const on = b.dataset.mode === this.mode
      b.classList.toggle('chosen', on)
      b.setAttribute('aria-pressed', on)
    })
    for (const c of one ? [one] : this.cards) {
      if (!c.map) continue
      if (this.mode === 'trace') c.trace = toTrace(c.id)
      const k = c.id + ':' + this.mode,
        B = S.best[k] || {},
        cv = S.coverage[c.id] || 0,
        st = S.stamps[k],
        row = (a, v) => `<span><i>${a}</i><b>${v}</b></span>`
      const wk = Math.round(cv * 40)
      if (c.wk !== wk) {
        c.wk = wk
        c.b.style.setProperty(
          '--wet',
          cv > 0.96 ? 'none' : `url(${c.kid ? coloured(SHE + (1 - SHE) * cv, 8) : bloom(cv, c.id.charCodeAt(1))})`
        )
      }
      c.b.querySelector('.data').innerHTML =
        row('length', num(c.len) + ' m') +
        (this.mode === 'race'
          ? row('best race', B.time ? clock(B.time, 1) : '–') + row('best lap', B.lap ? clock(B.lap, 2) : '–')
          : this.mode === 'drift'
            ? row('best score', B.score ? num(B.score) : '–') + row('best lap', B.lap ? clock(B.lap, 2) : '–')
            : this.mode === 'trace'
              ? row('lap to trace', c.trace ? clock(c.trace, 2) : 'none')
              : row('best lap', B.lap ? clock(B.lap, 2) : '–')) +
        row('coloured', Math.round(cv * 100) + ' %')
      {
        const n = got(S, c.id)
        if (c.nibs !== n) {
          c.nibs = n
          c.b.querySelector('.five').innerHTML = nibrow(n)
        }
        c.b.setAttribute('aria-label', `Sheet ${c.map.no}, ${c.map.name}. ${n} of 5 gold nibs found`)
      }
      c.b.querySelector('.stamp')?.remove()
      if (c.kid) this.hers(c, st)
      else if (st !== undefined) {
        const q = STAMPS[st]
        c.b.append(stamp(q.text, hex(q.c), { cls: 'mark' }))
      }
    }
  }
  /** Her sheet is marked with stars, in her own words (map.stamps). What the road looks like from above is not for telling: it is a secret until a drawing of it has been finished once. */
  hers(c, st) {
    const S = this.ui.game.set,
      done = Object.keys(S.stamps).some((k) => k.startsWith(c.id + ':')),
      b = c.b,
      m = b.querySelector('.map'),
      key = done + '|' + st
    if (c.said === key) return
    c.said = key
    b.querySelector('.fresh')?.remove()
    m.innerHTML = done
      ? roadline(c.road, 300, 170, 'waxroad')
      : `<span class="sekrit">${crayon('sekrit', { seed: 9, colours: [WAX[4]] })}</span>`
    const best = st !== undefined ? c.map.stamps?.[st] : done ? null : 'new'
    if (best)
      b.append(
        el('div', 'fresh', star() + crayon(best, { seed: 5 + best.length, colours: best === 'new' ? [WAX[0]] : [WAX[1], WAX[0], WAX[3]] }))
      )
    const d = b.querySelector('.data')
    if (!d._waxed) {
      d._waxed = true
      dress(
        d,
        (w, h, r) =>
          `<path style="stroke:${WAX[3]}" d="${waxline(0, 0, w, 0, r)}"/><path style="stroke:${WAX[2]}" d="${waxline(0, h / 2, w, h / 2, r)}"/><path style="stroke:${WAX[1]}" d="${waxline(w / 2, 4, w / 2, h - 2, r)}"/>`,
        { cls: 'waxlines' }
      )
    }
  }
}
