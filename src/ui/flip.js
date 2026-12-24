// The flip-book: watch the run again. The run is a strip of small drawings along the bottom edge with the good moments pencilled over it; everything else is seven small tools beside it, and all of it fades when nobody touches it, because the picture is the point.
// What there is to play with is written at the top of src/race/replay.js (the book) and src/race/clip.js (the films). Opening it riffles through the pages once: that is how the strip gets its drawings, and it costs one picture per frame, like playing.
import { area, box, button, clock, dress, DRAW, el, hatch, line, rnd, width } from './ink.js'
import { hand, handle } from './keep.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  phone = matchMedia('(pointer: coarse)'),
  SECONDS = 8
/** Time has a scale too, and is written like one. */
const SPEEDS = [
  [1, '1:1', 'as it was'],
  [0.5, '1:2', 'half speed'],
  [0.25, '1:4', 'a quarter'],
  [0.1, '1:10', 'a tenth']
]
const CAMS = {
  director: 'the director',
  chase: 'right behind',
  trackside: 'from the kerb',
  wheel: 'at the wheel',
  helicopter: 'from above',
  orbit: 'walk round it'
}
const ICO = {
  play: 'M10.5 5.5 Q10 16 11 26.5 Q18.5 21.5 26 16 Q18.5 10.5 10.5 5.5Z',
  pause: 'M11.5 6.5 Q11 16 12 25.5 M20.8 6.5 Q21.4 16 20.4 25.5',
  again: 'M25.4 12.4 A10 10 0 1 0 26 17.6 M26.4 5.8 L25.8 12.8 L19 11.6',
  last: 'M7.5 7 L7.8 25 M25 6.5 Q17 11.5 12.6 16 Q17 20.5 25 25.5Z',
  next: 'M24.5 7 L24.2 25 M7 6.5 Q15 11.5 19.4 16 Q15 20.5 7 25.5Z',
  camera: 'M4.6 10.4 L10.6 10 L13 6.6 L19.4 6.4 L21.6 10 L27.4 10.2 L26.8 24.6 L5.2 24.8Z M16 12.6 A4.8 4.8 0 1 0 16.1 12.6',
  keep: 'M21.6 4.6 L12.4 21 M10.6 4.6 L19.8 21 M9.6 21.4 A3.5 3.5 0 1 0 9.8 21.4 M22.4 21.4 A3.5 3.5 0 1 0 22.6 21.4',
  shut: 'M8 8.4 Q15 15 24 23.8 M23.8 8 Q16 15.4 8.2 24.2'
}
/** The good moments, sixteen by sixteen. */
const MARK = {
  smash:
    'M8 .8 L9.4 5.4 L13.6 2.9 L11.4 7 L15.6 8.6 L11 9.8 L12.9 14 L8.9 11.3 L7.4 15.5 L6.6 11 L2.6 13 L4.9 9.2 L.6 7.8 L5.2 6.8 L3.4 2.6 L7 5.3Z',
  slide: 'M1 12.6 Q6.4 12.2 8.4 7.6 Q10.4 3 15 2.4 M2.6 15.4 Q8.4 15 10.8 9.6 Q12.6 5.8 15.6 5.2',
  jump: 'M1 13.4 Q8 -4.4 15 13.4 M12 12.4 L15 13.6 L15.6 10.4',
  figure: 'M13.4 6.2 A5.8 5.8 0 1 0 13.9 9 M14.6 2.4 L13.6 6.6 L9.6 5.6',
  pass: 'M2.6 8.8 L8 3 L13.4 8.8 M2.6 14 L8 8.2 L13.4 14',
  person: 'M8 1 A2.1 2.1 0 1 0 8.1 1 M8 5.4 L8 10.4 L5 15.2 M8 10.4 L11 15.2 M3.4 3.6 L8 7.4 L12.6 3.6',
  nib: 'M8 15.4 Q7 12.4 4 8.4 Q3 4.8 5.2 1.2 L10.8 1.2 Q13 4.8 12 8.4 Q9 12.4 8 15.4Z',
  lap: 'M4 15.4 L4 1.4 L13 4.4 L4 7.8',
  undo: 'M5.8 2 L2 5.8 L5.8 9.6 M2.2 5.8 L10 5.8 Q14 5.8 14 9.8 Q14 13.8 9.6 13.8 L6 13.8',
  finish: 'M3.2 15.4 L3.2 1.2 L13.8 1.2 L13.8 8.8 L3.2 8.8 M6.8 1.2 L6.8 8.8 M10.3 1.2 L10.3 8.8 M3.2 5 L13.8 5',
  gold: 'M8 1.6 A6.4 6.4 0 1 0 8.1 1.6Z M8 5.2 A2.8 2.8 0 1 1 7.9 5.2Z',
  plane: 'M.8 8.4 L15.2 1.4 L11 14.4 L7.2 9.9Z M7.2 9.9 L15.2 1.4 M7.2 9.9 L6.9 14.2 L9 12',
  tool: 'M1.6 14.6 L2.9 10.2 L11.2 1.8 L14.4 5 L6 13.4Z M9.4 3.6 L12.6 6.8 M2.9 10.2 L6 13.4',
  flood: 'M.8 14.8 Q2.2 3 9.2 2.4 Q15.2 2.6 15 8.4 Q12.8 5.4 10.6 7.2 Q9 9 10.8 11.6 Q12.6 14 15.4 14.8Z'
}
/** What wakes on the last lap, on every sheet another one. */
const GIANT = {
  porto:
    'M2.6 13.6 Q1.2 6.4 2.8 1.6 L6.2 4.4 Q8 3.8 9.8 4.4 L13.2 1.6 Q14.8 6.4 13.4 13.6 Q8 16 2.6 13.6 M5.6 8 L5.8 9 M10.4 8 L10.2 9 M7 11.4 L8 12.2 L9 11.4',
  sumi: 'M1 14.6 Q1.6 8.4 4.6 9.4 Q7.4 11.6 9.4 10.4 Q11.4 8.6 9.2 6.6 L6.4 5.2 Q7.8 3.2 10.4 3.4 L11.6 .8 L12.8 3.6 L15.4 2.6 L14 6 Q15.4 11.6 11 14 Q8.4 15.2 6 14.2',
  works: 'M8 4 L2.8 15.2 M8 4 L13.2 15.2 M8 .8 L8 4 M4.6 10.8 Q8 13 11.4 10.8',
  blackout:
    'M3.6 8.8 Q2.4 1.4 8 1.4 Q13.6 1.4 12.4 8.8 Q12.6 12 15.2 12.8 M3.6 8.8 Q3.4 12 .8 12.8 M6.4 9.4 Q6.6 13 4.6 15.2 M9.6 9.4 Q9.4 13 11.4 15.2 M6.2 5.4 L6.3 6.6 M9.8 5.4 L9.7 6.6',
  margins:
    'M1 14.6 L11.6 14.6 Q14.4 14 14.2 9.4 L12.8 6.8 M14.2 9.4 L15.4 6.8 M10.8 14.4 Q12.4 9.6 9.4 6.8 Q5.8 4.4 3 7.6 Q1 11.2 4 13.2 Q7.6 14 8 10.8 Q7.6 8.8 5.6 9.6',
  quiet:
    'M.9 9.6 Q1.4 4.8 6.8 5 Q11.2 5.6 12.6 9.4 Q13.2 7 12.8 5 L10.4 3 M12.8 5 L15.4 3.4 M.9 9.6 Q4.6 14 9.8 12.8 Q12.2 12 12.6 9.4 M4.2 8 L4.4 9',
  issue: 'M.9 11.6 Q8 15.4 15.1 11.6 M3.8 12.4 L4.6 4.4 Q6.4 2 8 3.6 Q9.8 2 11.4 4.4 L12.2 12.4 M4.2 9.2 Q8 11.2 11.8 9.2'
}
const FULL = new Set(['smash', 'nib', 'gold', 'flood']),
  ico = (d, cls = '') =>
    `<svg ${NS} viewBox="0 0 32 32" class="ico ${cls}" aria-hidden="true"><path class="back" d="${d}"/><path class="pen" d="${d}"/></svg>`

export class FlipBook {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen flip')
    this.grab = el('div', 'grab')
    this.leaves = [0, 1, 2].map(() => {
      const l = el('i', 'leaf')
      dress(
        l,
        (w, h, r) =>
          `<path class="slip" d="${area(0, -20, w, h + 40, r, 0)}"/><path class="pen" d="${line(1, -10, 1, h + 10, r, { wob: 1.6 })}"/><path class="shade" d="${hatch(w * 0.62, -10, w * 0.38, h + 20, r, { gap: 9, slope: 1.6 })}"/>`
      )
      return l
    })
    this.el.append(this.grab, ...this.leaves)
    const T = (k, text, f, aria = text) => {
        const b = button(
          `${ico(ICO[k])}<span class="l on">${text}</span>`,
          () => {
            this.poke()
            f()
          },
          { kind: 'bare', cls: 'tool ' + k, label: aria }
        )
        return b
      },
      d = (this.deck = el('div', 'deck'))
    d.setAttribute('role', 'toolbar')
    d.setAttribute('aria-label', 'Flip-book')
    this.play = T('play', 'play', () => this.toggle(), 'Play or pause')
    this.slow = button(
      `<b class="ratio on">1:1</b><span class="l on">speed</span>`,
      () => {
        this.poke()
        this.slower()
      },
      { kind: 'bare', cls: 'tool slow', label: 'Speed' }
    )
    this.cam = T('camera', 'camera', () => this.cameras(), 'Camera')
    this.cut = T('keep', 'keep', () => this.shapes(), 'Keep this bit as a film')
    const A = el('div', 'acts'),
      B = el('div', 'acts')
    A.append(
      T('last', 'before', () => this.jump(-1), 'The good moment before'),
      this.play,
      T('next', 'next', () => this.jump(1), 'The next good moment')
    )
    B.append(
      this.slow,
      this.cam,
      this.cut,
      T('shut', 'shut', () => this.shut(), 'Shut the flip-book')
    )
    const s = (this.strip = el(
      'div',
      'strip',
      '<canvas></canvas><div class="snip"><i></i></div><div class="lane"></div><i class="run"></i><i class="needle"></i><div class="flag"><b class="on"></b><span class="on"></span></div>'
    ))
    s.tabIndex = -1
    s.setAttribute('role', 'slider')
    s.setAttribute('aria-label', 'Time')
    const q = (x) => s.querySelector(x)
    this.cv = q('canvas')
    this.snip = q('.snip')
    this.lane = q('.lane')
    this.head = q('.needle')
    this.gone = q('.run')
    this.tag = q('.flag')
    this.when = q('.flag b')
    this.what = q('.flag span')
    d.append(A, s, B)
    this.fold = el('div', 'fold')
    this.inner = el('div', 'inner')
    dress(this.fold, DRAW.note({ shade: 7 }), { seed: 71 })
    this.fold.append(this.inner)
    this.el.append(d, this.fold)
    this._scrub(s)
    this.pages = []
    handle(this.grab, {
      turn: (dx, dy) => {
        if (this.film) return
        this.poke()
        this.F?.turn(dx * 0.0065, dy * 0.0045)
      },
      zoom: (k) => {
        this.poke()
        if (!this.film) this.F?.zoom(k)
      },
      tap: () => {
        if (this.pop) return this.unfold()
        if (this.deck.classList.contains('dim')) return this.poke()
        this.poke()
        this.toggle()
      }
    })
    this.el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.poke()
    })
  }
  get F() {
    return this.ui.game.session?.flip
  }
  // ---- opening: riffle through it once
  open() {
    const F = this.F,
      S = this.ui.game.session
    this.pop = null
    this.film = null
    this.fold.classList.remove('live')
    this.snip.classList.remove('live')
    this.said = {}
    this.ended = false
    this.pages = []
    this.capT = 0
    this.text = ''
    if (!F) return this.play
    this.name = S.map.name
    const best = F.marks.reduce((a, m) => (m.t > F.from + 1 && m.what !== 'finish' && (!a || m.w > a.w) ? m : a), null)
    this.start = S.done ? (best ? Math.max(F.from, best.t - 1.6) : F.from) : Math.max(F.from, F.to - 9)
    F.playing = false
    F.held = false
    F.speed = 1
    F.camera = 'chase'
    this.riff = null
    this.el.classList.add('riffling')
    requestAnimationFrame(() => {
      if (this.F !== F) return
      this.fit()
      const n = this.n
      this.riff = { k: 0, acc: 0, n }
      F.t = this._at(0)
    })
    this.poke()
    return this.play
  }
  _at(k) {
    const F = this.F
    return F.from + ((F.to - F.from) * (k + 0.5)) / this.n
  }
  /** The page now on the canvas goes into the strip; turn to the next. */
  _riffle(dt) {
    const R = this.riff,
      F = this.F,
      g = this.ui.game,
      c = g.canvas
    R.acc += dt
    if (R.acc < 0.052) return
    R.acc = 0
    const s = 104 / Math.min(c.width, c.height),
      p = document.createElement('canvas')
    p.width = Math.max(1, Math.round(c.width * s))
    p.height = Math.max(1, Math.round(c.height * s))
    p.getContext('2d').drawImage(c, 0, 0, p.width, p.height)
    this.pages[R.k] = p
    this._cell(R.k)
    if (++R.k < R.n) {
      F.t = this._at(R.k)
      if (!this.ui.still) this._leaf(R.k)
    } else {
      this.riff = null
      this.el.classList.remove('riffling')
      F.camera = 'director'
      F.t = this.start
      F.playing = true
      this._shape()
    }
    this._head(true)
  }
  /** A page going by under the thumb. */
  _leaf(k) {
    const l = this.leaves[k % 3]
    l.getAnimations().forEach((a) => a.cancel())
    l.animate(
      [
        { transform: 'translateX(405%) skewX(-7deg)', opacity: 1 },
        { transform: 'translateX(-175%) skewX(-16deg)', opacity: 1 }
      ],
      { duration: 190, easing: 'cubic-bezier(.4,.1,.7,.9)' }
    )
  }
  // ---- the strip
  fit() {
    const F = this.F
    if (!F) return
    const c = this.cv,
      W = (this.W = c.clientWidth || this.strip.clientWidth),
      H = c.clientHeight || 40,
      d = Math.min(3, devicePixelRatio || 1)
    if (!W) return
    if (!this.pages.length && !this.riff) this.n = clamp(Math.round(W / (H * 1.42)), 6, 16)
    c.width = Math.round(W * d)
    c.height = Math.round(H * d)
    this.d = d
    for (let k = 0; k < this.n; k++) this._cell(k)
    this._marks()
    this._head(true)
    if (this.pop === 'keep') this._bracket()
  }
  /** One small drawing in its pencil frame. A page not turned yet is an empty frame. */
  _cell(k) {
    const x = this.cv.getContext('2d'),
      d = this.d,
      w = this.cv.width / this.n,
      h = this.cv.height,
      g = 1.6 * d,
      X = k * w + g,
      Y = g,
      cw = w - 2 * g,
      ch = h - 2 * g,
      p = this.pages[k],
      r = rnd(k + 90)
    x.save()
    x.clearRect(k * w, 0, w, h)
    x.fillStyle = '#fdf8ea'
    x.fillRect(X, Y, cw, ch)
    if (p) {
      const s = Math.max(cw / p.width, ch / p.height),
        sw = cw / s,
        sh = ch / s
      x.drawImage(p, (p.width - sw) / 2, clamp(p.height * 0.6 - sh / 2, 0, p.height - sh), sw, sh, X, Y, cw, ch)
    }
    x.strokeStyle = '#2c2833'
    x.lineCap = 'round'
    x.lineWidth = 1.25 * d
    x.stroke(new Path2D(box(X, Y, cw, ch, r, { over: 1.6 * d, wob: 0.5 * d, twice: 0.2 })))
    x.restore()
  }
  /** The good moments in pencil. The best get a drawing; one that would lie on top of a better one is only a tick. */
  _marks() {
    const F = this.F,
      W = this.W,
      H = this.lane.clientHeight || 15,
      S = H,
      X = (t) => ((t - F.from) / Math.max(0.1, F.to - F.from)) * W,
      { map } = this.ui.game.session,
      used = []
    let a = '',
      b = ''
    for (const m of [...F.marks].sort((p, q) => q.w - p.w)) {
      const d = m.what === 'giant' ? GIANT[map.id] : MARK[m.what]
      if (!d) continue
      const x = clamp(X(m.t), S / 2, W - S / 2)
      if (used.some((u) => Math.abs(u - x) < S * 1.02)) {
        a += `<path class="mini ${m.what}" d="M${x.toFixed(1)} ${(H * 0.72).toFixed(1)}L${(x + 0.6).toFixed(1)} ${H}"/>`
        continue
      }
      used.push(x)
      b += `<g class="mk ${m.what}" transform="translate(${(x - S / 2).toFixed(1)} 0) scale(${(S / 16).toFixed(3)})"><path class="back" d="${d}"/><path class="${FULL.has(m.what) ? 'full' : 'thin'}" d="${d}"/></g>`
    }
    this.lane.innerHTML = `<svg ${NS} width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${a}${b}</svg>`
  }
  /** Where we are. */
  _head(now) {
    const F = this.F
    if (!F || !this.W) return
    const k = clamp((F.t - F.from) / Math.max(0.1, F.to - F.from)),
      x = k * this.W
    this.head.style.transform = `translateX(${x.toFixed(1)}px)`
    this.gone.style.transform = `scaleX(${k.toFixed(4)})`
    const s = clock(F.t, 1)
    if (s !== this.said.when || now) {
      this.said.when = s
      this.when.textContent = s
      const f = (this.em ||= parseFloat(getComputedStyle(this.tag).fontSize) || 14),
        w = width(s, 'MarkA') * f * 1.05 + (this.text ? width(this.text, 'Hand') * f + f * 0.5 : 0)
      this.tag.style.transform = `translateX(${clamp(x - 14, 0, Math.max(0, this.W - w - 4)).toFixed(1)}px)`
    }
  }
  say(text, s = 1.7) {
    this.text = text
    this.what.textContent = text
    this.capT = s
    this.said.when = ''
  }
  /** Put a thumb down anywhere on the strip and slide. Slide it up, away from the strip, and it goes finer. */
  _scrub(s) {
    let id = null,
      x = 0,
      t = 0
    const at = (e) => {
      const b = this.cv.getBoundingClientRect()
      return clamp((e.clientX - b.left) / b.width)
    }
    s.addEventListener(
      'pointerdown',
      (e) => {
        const F = this.F
        if (!F || this.film || this.riff || (e.pointerType === 'mouse' && e.button)) return
        e.preventDefault()
        id = e.pointerId
        try {
          s.setPointerCapture(id)
        } catch {
          /* fine */
        }
        F.held = true
        F.t = F.from + at(e) * (F.to - F.from)
        x = e.clientX
        t = F.t
        this.ended = false
        this.near()
        this.poke()
      },
      { passive: false }
    )
    s.addEventListener('pointermove', (e) => {
      const F = this.F
      if (e.pointerId !== id || !F) return
      const b = this.cv.getBoundingClientRect(),
        up = Math.max(0, b.top - e.clientY - 26)
      t = clamp(t + (((e.clientX - x) / b.width) * (F.to - F.from)) / (1 + up / 34), F.from, F.to)
      x = e.clientX
      F.t = t
      this.near()
      this.poke()
      if (this.pop === 'keep') this._bracket()
    })
    const up = (e) => {
      if (e.pointerId !== id) return
      id = null
      if (this.F) this.F.held = false
      this.poke()
    }
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(n, up)
    for (const n of ['touchstart', 'contextmenu'])
      s.addEventListener(
        n,
        (e) => {
          if (e.cancelable) e.preventDefault()
        },
        { passive: false }
      )
  }
  /** While the thumb slides: what is here? */
  near() {
    const F = this.F,
      W = this.W || 1
    let b = null
    for (const m of F.marks) {
      const d = Math.abs(m.t - F.t) * (W / Math.max(1, F.to - F.from))
      if (d < 9 && (!b || m.w > b.w)) b = m
    }
    if (b) this.say(b.text, 0.6)
  }
  // ---- playing
  toggle() {
    const F = this.F
    if (!F || this.riff || this.film) return
    if (!F.playing && F.t >= F.to - 0.05) {
      F.t = F.from
      this.ended = false
    }
    F.playing = !F.playing
    this.ui.sound('tick')
  }
  slower() {
    const F = this.F
    if (!F) return
    const i = (SPEEDS.findIndex((s) => s[0] === F.speed) + 1) % SPEEDS.length
    F.speed = SPEEDS[i][0]
    this.say(SPEEDS[i][2], 1.3)
    this.ui.sound('tick')
  }
  jump(dir) {
    const F = this.F
    if (!F || this.riff || this.film) return
    this.ended = false
    const t = F.next(dir),
      m = F.marks.filter((q) => Math.abs(q.t - 1.2 - t) < 0.02 || (t === F.from && q.t < F.from + 1.2)).sort((a, b) => b.w - a.w)[0]
    this.say(m ? m.text : dir > 0 ? 'the last page' : 'the first page', 2.2)
    this.ui.sound('tick')
  }
  shut() {
    if (this.film?.on) return this.stop()
    this.ui.sound('back')
    this.ui.game.flipbook(false)
  }
  back() {
    if (this.pop) {
      this.unfold()
      return true
    }
    this.shut()
    return true
  }
  end() {
    this.ended = true
    this.say('the end', 6)
    this.poke(5)
  }
  /** Somebody is there: the tools come back, and go again after a while. */
  poke(s = 3.4) {
    this.idle = s
    this.deck.classList.remove('dim')
  }
  frame(dt) {
    const F = this.F
    if (!F) return
    if (this.riff) return this._riffle(dt)
    const p = this.t0 ?? F.t
    this.t0 = F.t
    if (F.playing && !F.held && F.t > p && F.t - p < 0.5)
      for (const m of F.marks) if (m.t > p && m.t <= F.t && m.what !== 'undo') this.say(m.text)
    if (this.capT > 0 && (this.capT -= dt) <= 0) {
      this.text = ''
      this.what.textContent = ''
      this.said.when = ''
    }
    this._head()
    this._shape()
    if (!this.pop && !F.held && this.idle > 0 && (this.idle -= dt) <= 0) this.deck.classList.add('dim')
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((q) => q?.connected && q.mapping === 'standard') : null
    if (g && Math.hypot(g.axes[2], g.axes[3]) > 0.2) {
      F.turn(g.axes[2] * dt * 2, g.axes[3] * dt * 1.2)
      this.poke()
    }
  }
  _shape() {
    const F = this.F,
      k = F.playing ? 'pause' : this.ended || F.t >= F.to - 0.05 ? 'again' : 'play',
      q = SPEEDS.find((s) => s[0] === F.speed) || SPEEDS[0]
    if (this.said.play !== k) {
      this.said.play = k
      this.play.classList.toggle('round', k === 'again')
      for (const x of this.play.querySelectorAll('.ico path')) x.setAttribute('d', ICO[k])
      this.play.querySelector('.l').textContent = k
    }
    if (this.said.speed !== q[1]) {
      this.said.speed = q[1]
      this.slow.querySelector('.ratio').textContent = q[1]
      this.slow.classList.toggle('chosen', q[0] !== 1)
    }
  }
  // ---- keys: the strip under the arrows, the rest where a hand finds it
  key(e) {
    if (this.pop) return false
    this.poke()
    const F = this.F,
      k = e.code
    if (!F || this.riff) return k !== 'Escape'
    if (k === 'Space') {
      if (!e.repeat) this.toggle()
    } else if (k === 'KeyS') this.slower()
    else if (k === 'KeyC') {
      const L = F.cameras
      this._look(L[(L.indexOf(F.camera) + 1) % L.length])
    } else if (k === 'KeyK') this.shapes()
    else if (e.shiftKey && /Arrow(Left|Right)/.test(k)) F.t += k === 'ArrowLeft' ? -1 / 30 : 1 / 30
    else return false
    return true
  }
  arrows(x, y) {
    if (this.pop) return false
    const F = this.F
    if (!F || this.riff) return true
    this.poke()
    if (x) {
      F.t += x
      this.ended = false
    } else this.jump(y < 0 ? 1 : -1)
    return true
  }
  // ---- six cameras: the same moment through each
  _open(kind, first) {
    this.pop = kind
    this.fold.className = 'fold live ' + kind
    this.ui.nav.use(this.fold, first)
    this.poke()
  }
  unfold() {
    if (this.film?.on) return
    this.pop = null
    this.film = null
    this.fold.classList.remove('live')
    this.snip.classList.remove('live')
    const F = this.F
    if (F && this.resume) F.playing = true
    this.resume = false
    this.ui.nav.use(this.el, this.play)
    this.poke()
  }
  _look(c) {
    this.F.camera = c
    this.say(CAMS[c] || c, 1.6)
    this.ui.sound('cap')
  }
  cameras() {
    if (this.pop) return this.unfold()
    const F = this.F,
      g = this.ui.game,
      I = this.inner
    if (!F || this.riff) return
    const was = F.camera,
      L = []
    I.textContent = ''
    const grid = el('div', 'six-cams')
    I.append(grid)
    for (const c of F.cameras) {
      const b = button(
        `<canvas width="176" height="110"></canvas><span>${CAMS[c] || c}</span>`,
        () => {
          this._look(c)
          this.unfold()
        },
        { kind: 'bare', cls: 'lens' + (c === was ? ' chosen' : ''), label: CAMS[c] || c }
      )
      grid.append(b)
      L.push(b)
      F.camera = c
      F.show(g.aspect, 4)
      const v = b.querySelector('canvas'),
        x = v.getContext('2d'),
        s = Math.max(176 / g.canvas.width, 110 / g.canvas.height),
        w = 176 / s,
        h = 110 / s
      x.drawImage(g.canvas, (g.canvas.width - w) / 2, clamp(g.canvas.height * 0.58 - h / 2, 0, g.canvas.height - h), w, h, 0, 0, 176, 110)
      x.strokeStyle = '#2c2833'
      x.lineWidth = 2.4
      x.stroke(new Path2D(box(2, 2, 172, 106, rnd(L.length + 60), { over: 2, wob: 1 })))
    }
    F.camera = was
    F.show(g.aspect, 4)
    this._open('cams', L[Math.max(0, F.cameras.indexOf(was))])
    this.ui.sound('page')
  }
  // ---- keep this bit
  /** What the film will show: the same sum as moments() in clip.js. */
  _span() {
    const F = this.F,
      n = SECONDS * 10,
      v = Math.abs(F.speed) || 1,
      step = (t) => (v * (F.direct?.pace(t) ?? 1)) / 10
    let a = F.t,
      b = F.t,
      k = 1
    for (; k < n * 0.62 && a > F.from; k++) a = Math.max(F.from, a - step(a))
    for (; k < n && b < F.to; k++) b = Math.min(F.to, b + step(b))
    for (; k < n && a > F.from; k++) a = Math.max(F.from, a - step(a))
    return [a, b]
  }
  _bracket() {
    const F = this.F,
      [a, b] = this._span(),
      T = Math.max(0.1, F.to - F.from),
      x = ((a - F.from) / T) * this.W,
      w = Math.max(10, ((b - a) / T) * this.W)
    this.snip.style.transform = `translateX(${x.toFixed(1)}px)`
    this.snip.style.width = w.toFixed(1) + 'px'
  }
  shapes() {
    if (this.pop) return this.unfold()
    const F = this.F,
      I = this.inner
    if (!F || this.riff) return
    this.resume = F.playing
    F.playing = false
    I.textContent = ''
    I.append(el('h2', '', 'Keep this bit'), el('p', '', `${SECONDS} seconds round here, as a film.<br>slide the strip to choose`))
    const r = el('div', 'shapes'),
      S = [
        ['square', 30, 30],
        ['wide', 40, 23],
        ['tall', 21, 36]
      ].map(([k, w, h], i) =>
        button(
          `<svg ${NS} viewBox="0 0 48 42"><path class="paper" d="${area(24 - w / 2, 21 - h / 2, w, h, rnd(i), 0.5)}"/><path class="pen" d="${box(24 - w / 2, 21 - h / 2, w, h, rnd(i + 4), { over: 2.4, wob: 0.6 })}"/><path class="wee" transform="translate(24 22) scale(1.45)" d="M-7 2.6 L-6.6 -.4 Q-3 -1.6 -1.6 -3.6 L2.6 -3.8 L5.4 -.8 L7.4 -.2 L7.4 2.6Z M9 -3.4 L5.6 -3.2"/></svg><span>${k}</span>`,
          () => this.make(k),
          { kind: 'bare', cls: 'shape', label: k + ' film' }
        )
      )
    r.append(...S)
    I.append(r)
    this._bracket()
    this.snip.classList.add('live')
    this._k(0)
    this._open('keep', S[phone.matches ? 2 : 1])
    this.ui.sound('page')
  }
  _k(k) {
    this.snip.firstChild.style.transform = `scaleX(${k.toFixed(3)})`
  }
  /** Making it takes some seconds. A phone opens its share sheet only for a fresh tap, so there the film waits for one. */
  async make(shape) {
    const g = this.ui.game,
      I = this.inner,
      F = this.F
    if (!F || g.filming) return
    const job = (this.film = { on: true }),
      pc = el('b', 'pc', '0 %'),
      P = (h, p) => {
        I.textContent = ''
        I.append(el('h2', '', h))
        if (p) I.append(el('p', '', p))
      }
    P('Drawing it again', `${shape}, page by page`)
    I.append(
      pc,
      button('<b>Stop</b>', () => this.stop(), { kind: 'bare', cls: 'row' })
    )
    this.pc = pc
    this.fold.classList.add('working')
    this.ui.nav.use(this.fold, I.querySelector('.btn'))
    this.ui.sound('sharpen')
    let film = null,
      bad = null
    try {
      film = await g.clip({ shape, seconds: SECONDS })
    } catch (e) {
      bad = e
      console.error(e)
    }
    job.on = false
    this.fold.classList.remove('working')
    if (this.film !== job || !this.F) return
    if (!film) {
      if (bad) {
        P('No film today', 'this browser would not write one')
        I.append(button('<b>Never mind</b>', () => this.unfold(), { kind: 'bare', cls: 'row' }))
        this.ui.nav.use(this.fold, I.querySelector('.btn'))
        this.ui.sound('deny')
        return
      }
      return this.unfold()
    }
    const ext = /quicktime/.test(film.type) ? 'mov' : /mp4/.test(film.type) ? 'mp4' : 'webm',
      give = async () => {
        if (await hand(film, this.name + '-' + shape, ext)) {
          P('Kept')
          clearTimeout(this.th)
          this.th = setTimeout(() => {
            if (this.pop === 'keep' && !this.film?.on) this.unfold()
          }, 1300)
        }
      }
    this.ui.sound('star')
    this._k(1)
    if (phone.matches && navigator.canShare) {
      P('There it is', `${(film.size / 1e6).toFixed(1)} MB`)
      const b = button('<b>Share it</b>', give, { cls: 'main', tint: 'var(--t2)' })
      I.append(
        b,
        button('<b>Throw it away</b>', () => this.unfold(), { kind: 'bare', cls: 'row' })
      )
      this.ui.nav.use(this.fold, b)
    } else await give()
  }
  stop() {
    this.ui.sound('deny')
    this.ui.game.clip(false)
  }
  /** 'clip' events: how far along. The game stands still meanwhile, so frame() does not come by. */
  progress(d) {
    if (d.error || !this.film) return
    this._k(d.k || 0)
    if (this.pc) this.pc.textContent = Math.round((d.k || 0) * 100) + ' %'
  }
  close() {
    clearTimeout(this.th)
    this.pages = []
    this.riff = null
    this.em = 0
    this.t0 = undefined
    this.pop = null
    this.film = null
    this.fold.classList.remove('live', 'working')
    this.leaves.forEach((l) => l.getAnimations().forEach((a) => a.cancel()))
  }
}
