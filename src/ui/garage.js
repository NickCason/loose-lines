// Colour and trim: the finished car on clean paper, eight inks, and a few notes with leader lines that follow it round.
import { PAINTS } from '../car/hero.js'
import { button, el, hex, line, rnd } from './ink.js'
import { handle } from './keep.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  TAU = Math.PI * 2
/** a drop of ink that has landed: a puddle, a run, a few flecks */
function drop(c, c2, r) {
  const P = [],
    n = 22,
    k = [r() * 6, r() * 6]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      R = 27 + 2.6 * Math.sin(a * 2 + k[0]) + 2.2 * Math.sin(a * 3 + k[1]) + r() * 1.6
    P.push([40 + Math.cos(a) * R * 1.12, 34 + Math.sin(a) * R * 0.86])
  }
  const d = P.map((p, i) => {
    const q = P[(i + 1) % n]
    return `${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`
  })
  let f = ''
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU,
      R = 36 + r() * 8,
      s = 0.8 + r() * 1.8
    f += `<circle cx="${(40 + Math.cos(a) * R * 1.1).toFixed(1)}" cy="${(34 + Math.sin(a) * R * 0.8).toFixed(1)}" r="${s.toFixed(1)}" fill="${c}"/>`
  }
  const s = P[n - 1],
    e = P[0]
  return `<svg ${NS} viewBox="0 0 80 68"><path d="M${((s[0] + e[0]) / 2).toFixed(1)} ${((s[1] + e[1]) / 2).toFixed(1)}Q${d.join('Q')}Z" style="fill:${c};stroke:#2c2833;stroke-width:1.4;stroke-opacity:.55"/><path d="M22 26 Q30 14 44 13" style="stroke:#fff;stroke-width:3;opacity:.4"/><path d="M52 50 Q60 46 63 38 Q66 47 60 52 Q55 55 52 50Z" style="fill:${c2};stroke:#2c2833;stroke-width:1;stroke-opacity:.5"/>${f}</svg>`
}
const NOTES = [
  // p: where on the car (metres, +x its left, +z its nose), n: which way that faces, k: how squarely you must be looking at it, two: there is one on each side, low: the note hangs below
  { p: [0.45, 1.22, -2.3], n: [0, 0.3, -1], t: 'wing, for keeping birds off', two: -1, k: 0.35 },
  { p: [0.2, 1.02, -0.75], n: [0.5, 0.6, -0.5], t: 'split window. we argued', two: 1, k: 0.58 },
  { p: [0.12, 0.6, -2.3], n: [0, 0, -1], t: 'two hexagons, one for volume', k: 0.86, low: 1 },
  { p: [0.8, 0.57, 2.04], n: [0.5, 0.1, 1], t: 'lamps, three strokes a side', two: 1, k: 0.5 },
  { p: [0, 0.42, 2.25], n: [0, 0, 1], t: 'mouth. swallows corners whole', k: 0.84, low: 1 },
  { p: [0.98, 0.56, 0.72], n: [1, 0, 0.5], t: 'gills. it breathes through them', two: 1, k: 0.76, low: 1 },
  { p: [1.06, 0.34, -1.28], n: [1, 0, -0.2], t: 'soft rubber, about 2B', two: 1, k: 0.72, low: 1 }
]
export class Garage {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen garage')
    this.grab = el('div', 'grab')
    this.el.append(this.grab)
    this.svg = el('div', 'leads', `<svg ${NS}>${NOTES.map(() => '<g><path class="back"/><path/></g>').join('')}</svg>`)
    this.lines = [...this.svg.querySelectorAll('g')]
    this.notes = NOTES.map((n) => {
      const e = el('span', 'lead', n.t)
      this.svg.append(e)
      return e
    })
    this.el.append(this.svg)
    const p = el('div', 'trim')
    p.append(el('h2', '', 'Colour and trim'))
    const g = el('div', 'inks')
    this.sw = PAINTS.map((q, i) => {
      const b = button(
        drop(hex(q.c), hex(q.c2), rnd(i + 4)) + `<span>${q.name}</span>`,
        () => {
          this.ui.sound('draw')
          this.ui.game.save({ paint: q.id })
          this.fill()
        },
        { kind: 'bare', cls: 'ink', label: q.name }
      )
      g.append(b)
      b.id_ = q.id
      return b
    })
    p.append(g)
    const row = el('div', 'opts')
    this.str = button(
      '',
      () => {
        this.ui.sound('tick')
        this.ui.game.save({ stripes: !this.ui.game.set.stripes })
        this.fill()
      },
      { kind: 'bare', cls: 'tick', label: 'Stripes' }
    )
    this.dr = button('', () => this.doors(), { kind: 'bare', cls: 'tick', label: 'Doors' })
    row.append(this.str, this.dr)
    p.append(row)
    this.done = button('<b>Take it out</b>', () => this.ui.back(), { cls: 'main', tint: 'var(--t1)' })
    p.append(this.done)
    this.el.append(p)
    handle(this.grab, {
      hold: (v) => {
        this.orb.idle = v ? -1e6 : 0
      },
      turn: (dx, dy) => {
        const o = this.orb
        o.yaw -= dx * 0.0085
        o.pitch = clamp(o.pitch + dy * 0.005, 0.015, 1.1)
      },
      zoom: (k) => {
        const o = this.orb
        this.sized = true
        o.dist = clamp(o.dist * k, 3.9, 15)
        o.idle = 0
      },
      tap: () => this.doors()
    })
  }
  get orb() {
    const S = this.ui.game.session
    return S ? (S.orbit ||= { yaw: 2.55, pitch: 0.15, dist: 6.1, idle: 9, doors: 0 }) : {}
  }
  open() {
    this.fill()
    this.fit()
    return this.sw.find((b) => b.id_ === this.ui.game.set.paint) || this.sw[0]
  }
  /** put the car where the panel is not */
  fit() {
    const S = this.ui.game.session
    if (!S || S.mode !== 'garage') return
    const tall = innerHeight > innerWidth
    S.shift = tall ? [0, 0.17] : [0.18, 0.0]
    const o = this.orb,
      A = innerWidth / innerHeight
    if (!this.sized) o.dist = 2.55 / (0.325 * A * (tall ? 0.9 : 0.55)) - Math.min(0.8, Math.max(0, 1.2 - A)) * 5.2
  } // the whole car in the room the panel leaves
  doors() {
    const o = this.orb
    o.doors = o.doors ? 0 : 1
    this.ui.sound(o.doors ? 'whoosh' : 'cap')
    this.fill()
  }
  fill() {
    const s = this.ui.game.set
    for (const b of this.sw) {
      const on = b.id_ === s.paint
      b.classList.toggle('chosen', on)
      b.setAttribute('aria-pressed', on)
    }
    const T = (b, on, t) => {
      b.querySelector('.in').innerHTML = tick(on) + `<span>${t}</span>`
      b.setAttribute('aria-pressed', on)
    }
    T(this.str, !!s.stripes, 'stripes')
    T(this.dr, !!this.orb.doors, 'doors up')
  }
  frame(dt, S) {
    if (S.mode !== 'garage') return
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard') : null
    if (g && Math.hypot(g.axes[2], g.axes[3]) > 0.2) {
      const o = this.orb
      o.yaw -= g.axes[2] * dt * 2.4
      o.pitch = clamp(o.pitch + g.axes[3] * dt * 1.2, 0.015, 1.1)
      o.idle = 0
    }
    const W = innerWidth,
      H = innerHeight,
      c = S.cam,
      C = c.position,
      L = Math.hypot(C.x, C.y, C.z) || 1,
      v = C.clone(),
      mid = v.set(0, 0.6, 0).project(c),
      mx = (mid.x * 0.5 + 0.5) * W,
      my = (0.5 - mid.y * 0.5) * H,
      wide = W > H,
      used = []
    NOTES.forEach((n, i) => {
      const sx = n.two && C.x < 0 ? -1 : 1,
        q = n.two < 0 ? -sx : sx,
        face = (n.n[0] * sx * C.x + n.n[1] * C.y + n.n[2] * C.z) / L / Math.hypot(...n.n),
        on = !S.orbit?.doors && face > n.k + (this.vis?.[i] ? -0.05 : 0.05)
      ;(this.vis ||= [])[i] = on
      const e = this.notes[i],
        l = this.lines[i]
      if (!on) {
        if (e.style.opacity !== '0') e.style.opacity = l.style.opacity = '0'
        return
      }
      v.set(n.p[0] * q, n.p[1], n.p[2]).project(c)
      const x = (v.x * 0.5 + 0.5) * W,
        y = (0.5 - v.y * 0.5) * H,
        w = (e._w ||= e.offsetWidth),
        s = x < mx ? -1 : 1
      const top = my - Math.min(W, H) * (wide ? 0.25 : 0.2),
        low = my + Math.min(W, H) * (wide ? 0.27 : 0.24)
      let X = x + s * Math.min(W, H) * 0.07,
        Y = n.low ? Math.max(low, y + 40) : Math.min(top, y - 40)
      for (const u of used) if (Math.abs(u[1] - Y) < 24) Y += n.low ? 30 : -30
      const lim = wide ? W * 0.61 : W - 20,
        fx = clamp(s > 0 ? X : X - w, 10, lim - w - 8),
        left = x < fx + w / 2,
        ex = left ? fx - 5 : fx + w + 5,
        k = left ? -14 : 14
      used.push([X, Y])
      e.style.opacity = l.style.opacity = '1'
      e.style.transform = `translate(${fx.toFixed(1)}px,${(Y - 12).toFixed(1)}px)`
      {
        const d = `M${(x - 3).toFixed(1)} ${y.toFixed(1)}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M${x.toFixed(1)} ${y.toFixed(1)}L${(ex + k).toFixed(1)} ${Y.toFixed(1)}L${ex.toFixed(1)} ${Y.toFixed(1)}`
        l.firstChild.setAttribute('d', d)
        l.lastChild.setAttribute('d', d)
      }
    })
  }
  close() {
    const S = this.ui.game.session
    if (S) S.shift = null
  }
  back() {
    this.ui.sound('back')
    this.ui.desk()
    return true
  }
}
/** a box, ticked or not */
export function tick(on, seed = 7) {
  const r = rnd(seed)
  return `<svg ${NS} class="tickbox" viewBox="-3 -8 34 36"><path class="pen" d="${line(0, 0, 24, 0, r, { over: 3 })}${line(24, 0, 24, 24, r, { over: 3 })}${line(24, 24, 0, 24, r, { over: 3 })}${line(0, 24, 0, 0, r, { over: 3 })}"/>${on ? '<path class="yes" d="M3 11 Q8 17 10.5 22 Q17 6 30 -6"/>' : ''}</svg>`
}
