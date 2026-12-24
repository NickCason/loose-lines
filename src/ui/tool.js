// The tool in your hand. While a slide is held in the gold it is drawn here, stroke by stroke; after two seconds it is finished, coloured in, and yours. The same picture is the button: E, Enter, the left shoulder of a pad, or a thumb.
// And the slip that says something is coming for you, with a fuse as long as there is time.
import './tool.css'
import { brush, curve, el, line, loop, rnd } from './ink.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  clamp = (x) => Math.min(1, Math.max(0, x)),
  poly = (P) => 'M' + P.map((p) => p.join(' ')).join('L') + 'Z'

/** Every tool as a drawing on a sheet of 100 x 100: [colour, area] pieces first, then the pen strokes in the order a hand would make them. */
const DRAWN = {
  pencil(r) {
    const u = [0.72, -0.69],
      v = [0.69, 0.72],
      at = (a, b) => [18 + u[0] * a + v[0] * b, 80 + u[1] * a + v[1] * b].map((x) => +x.toFixed(1)),
      L = (a, b, c, d, o) => line(...at(a, b), ...at(c, d), r, o)
    return {
      fills: [
        ['var(--own)', poly([at(20, -9), at(74, -9), at(74, 9), at(20, 9)])],
        ['#ecd2a4', poly([at(0, 0), at(20, -9), at(20, 9)])],
        ['#e9a9a2', poly([at(80, -9), at(90, -8), at(90, 8), at(80, 9)])],
        ['#c9ccd4', poly([at(74, -9), at(80, -9), at(80, 9), at(74, 9)])]
      ],
      lines: [
        L(20, -9, 80, -9, { over: 3 }),
        L(20, 9, 80, 9, { over: 3 }),
        L(0, 0, 20, -9),
        L(0, 0, 20, 9),
        L(20, -3, 74, -3),
        L(74, -9, 74, 9),
        L(80, -9, 80, 9),
        curve([at(80, -9), at(90, -8), at(91, 0), at(90, 8), at(80, 9)]),
        curve([at(20, -9), at(23, -6), at(20, -3), at(24, 3), at(20, 9)]),
        L(1, -1, 6, -2),
        line(10, 92, 52, 90, r, { over: 4 })
      ]
    }
  },
  plane(r) {
    const N = [90, 30],
      A = [8, 34],
      B = [40, 56],
      C = [48, 84],
      D = [58, 58]
    return {
      fills: [
        ['var(--own)', poly([N, A, B])],
        ['#fffdf4', poly([N, B, C])],
        ['var(--own)', poly([N, D, C])]
      ],
      lines: [
        line(...A, ...N, r, { over: 3 }),
        line(...A, ...B, r, { over: 3 }),
        line(...B, ...N, r, { over: 2 }),
        line(...B, ...C, r, { over: 3 }),
        line(...C, ...N, r, { over: 3 }),
        line(...C, ...D, r),
        line(...D, ...N, r),
        curve([
          [6, 74],
          [14, 66],
          [22, 68],
          [20, 78],
          [12, 78],
          [16, 90],
          [30, 92]
        ])
      ]
    }
  },
  eraser(r) {
    return {
      fills: [
        [
          '#e9a9a2',
          poly([
            [14, 60],
            [40, 40],
            [60, 46],
            [34, 68]
          ])
        ],
        [
          '#de918c',
          poly([
            [14, 60],
            [34, 68],
            [36, 84],
            [16, 76]
          ])
        ],
        [
          '#e9a9a2',
          poly([
            [34, 68],
            [60, 46],
            [61, 62],
            [36, 84]
          ])
        ],
        [
          '#5f86b8',
          poly([
            [46, 35],
            [72, 15],
            [92, 22],
            [66, 42]
          ])
        ],
        [
          '#4a70a3',
          poly([
            [60, 46],
            [66, 42],
            [92, 22],
            [92, 38],
            [61, 62]
          ])
        ]
      ],
      lines: [
        line(14, 60, 72, 15, r, { over: 3 }),
        line(34, 68, 92, 22, r, { over: 3 }),
        line(14, 60, 34, 68, r, { over: 2 }),
        line(72, 15, 92, 22, r, { over: 2 }),
        line(36, 84, 92, 38, r, { over: 3 }),
        line(14, 60, 16, 76, r),
        line(16, 76, 36, 84, r, { over: 2 }),
        line(34, 68, 36, 84, r),
        line(92, 22, 92, 38, r),
        line(40, 40, 60, 46, r),
        line(60, 46, 61, 62, r),
        line(8, 92, 13, 89, r),
        line(22, 95, 28, 94, r),
        line(44, 92, 47, 88, r)
      ]
    }
  },
  ruler(r) {
    const u = [0.86, -0.51],
      v = [0.51, 0.86],
      at = (a, b) => [9 + u[0] * a + v[0] * b, 62 + u[1] * a + v[1] * b].map((x) => +x.toFixed(1)),
      L = (a, b, c, d, o) => line(...at(a, b), ...at(c, d), r, o)
    return {
      fills: [
        ['#f0d79c', poly([at(0, 0), at(92, 0), at(92, 24), at(0, 24)])],
        ['#c7ced8', poly([at(0, 0), at(92, 0), at(92, 4), at(0, 4)])]
      ],
      lines: [
        L(0, 0, 92, 0, { over: 4 }),
        L(92, 0, 92, 24, { over: 2 }),
        L(92, 24, 0, 24, { over: 4 }),
        L(0, 24, 0, 0, { over: 2 }),
        ...[8, 16, 24, 32, 40, 48, 56, 64, 72, 80].map((a, i) => L(a, 4, a, i % 3 === 1 ? 15 : 10)),
        line(4, 50, 78, 6, r, { over: 5 })
      ]
    }
  },
  ink(r) {
    const P = []
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283,
        k = i % 2 ? 19 + r() * 5 : 29 + r() * 17
      P.push([50 + Math.cos(a) * k, 52 + Math.sin(a) * k * 0.92])
    }
    const blob = curve([...P, P[0], P[1]], true),
      drops = [
        [13, 22, 4.4],
        [88, 20, 5],
        [86, 86, 3.8],
        [16, 88, 4.6],
        [52, 5, 3]
      ],
      round = ([x, y, k]) => `M${x - k} ${y}a${k} ${k} 0 1 0 ${k * 2} 0a${k} ${k} 0 1 0 ${-k * 2} 0Z`
    return {
      fills: [blob, ...drops.map(round)].map((d) => ['#31438a', d]),
      lines: [
        blob,
        ...drops.map(([x, y, k]) => loop(x, y, k, k, r)),
        curve([
          [36, 46],
          [41, 39],
          [50, 36]
        ]),
        line(57, 37, 60, 39, r)
      ]
    }
  },
  tape(r) {
    return {
      fills: [
        ['#7db9dd', 'M44 14 A31 31 0 1 0 45 76 A31 31 0 1 0 44 14 M44 30 A15 15 0 1 1 45 60 A15 15 0 1 1 44 30'],
        [
          '#7db9dd',
          poly([
            [50, 75],
            [92, 70],
            [95, 75],
            [91, 79],
            [94, 84],
            [50, 89],
            [38, 77]
          ])
        ]
      ],
      lines: [
        loop(44, 45, 31, 31, r, { turns: 1.08, wob: 0.015 }),
        loop(44, 45, 15, 15, r, { turns: 1.1, wob: 0.02 }),
        loop(44, 45, 19, 19, r, { turns: 0.7, wob: 0.02 }),
        line(46, 76, 92, 70, r),
        curve([
          [92, 70],
          [95, 75],
          [91, 79],
          [94, 84]
        ]),
        line(94, 84, 50, 89, r),
        curve([
          [50, 89],
          [40, 88],
          [32, 74]
        ]),
        line(62, 74, 63, 87, r),
        line(78, 72, 79, 86, r)
      ]
    }
  }
}
const svg = (name, seed = 5) => {
  const { fills, lines } = DRAWN[name](rnd(seed))
  return `<svg ${NS} class="made" viewBox="-6 -4 112 108">${fills.map(([c, d]) => `<path class="col" style="fill:${c}" fill-rule="evenodd" d="${d}"/>`).join('')}${lines.map((d) => `<path class="pen" pathLength="1" d="${d}"/>`).join('')}</svg>`
}
/** What it says on the slip, and what to do about it. */
const COMING = { eraser: 'get off the spot', ink: 'mind the ink', tape: 'slide to tear it' }

export class Tool {
  constructor(ui) {
    this.ui = ui
    const r = rnd(61),
      e = (this.el = el('div', 'case')),
      b = (this.b = el(
        'button',
        'knob tool',
        `<svg ${NS} viewBox="0 0 100 100"><path class="ground" d="${loop(50, 50, 46, 46, r, { turns: 1, wob: 0.02 })}Z"/><path class="fill" d="${loop(50, 50, 44, 44, r, { turns: 1, wob: 0.02 })}Z"/><path class="round" d="${loop(50, 50, 47, 47, r, { turns: 1.9, wob: 0.025 })}"/></svg><span class="thing"></span><u>E</u>`
      ))
    b.type = 'button'
    b.tabIndex = -1
    b.setAttribute('aria-label', 'Use the tool')
    this.thing = b.querySelector('.thing')
    this.key = b.querySelector('u')
    this.slip = el(
      'div',
      'coming',
      `<span></span><b class="on"></b><svg ${NS} viewBox="0 0 200 12" preserveAspectRatio="none"><path d="${brush(2, 1, 194, 9, r, { bend: 1.2 })}"/></svg>`
    )
    ;[this.what, this.says, this.fuse] = this.slip.children
    e.append(b, this.slip)
    ui.touch.button('tool', b)
    const was = ui.touch.onpress
    ui.touch.onpress = (n) => (n === 'tool' ? this.use() : was?.(n))
    this.name = null
    this.k = -1
  }
  use() {
    if (this.S && !this.ui.game.paused) this.S.tools.use(this.S.car)
  }
  /** A new drive. S: the session, or one seat of it when two are playing (src/race/duo.js). */
  open(S) {
    this.S = S
    this.show(null)
    this.held = false
    this.own(S)
    this.slip.getAnimations().forEach((a) => a.cancel())
    this.el.classList.toggle('live', !/show|garage/.test(S.mode))
  }
  close() {
    this.S = null
    this.el.classList.remove('live')
    this.show(null)
  }
  /** The pencil and the plane are in the colour of the car. */
  own(S) {
    const p = S.hero.u.uPaint1.value
    this.el.style.setProperty('--own', `rgb(${[p.x, p.y, p.z].map((x) => Math.round(x * 255)).join()})`)
  }
  show(name) {
    if (this.name === name) return
    this.name = name
    this.k = -1
    this.b.classList.toggle('there', !!name)
    if (!name) return
    this.thing.innerHTML = svg(name)
    this.strokes = [...this.thing.querySelectorAll('.pen')]
  }
  /** How much of it is drawn, 0 to 1. */
  far(k) {
    k = Math.round(k * 60) / 60
    if (k === this.k) return
    this.k = k
    const n = this.strokes.length
    this.strokes.forEach((p, i) => (p.style.strokeDashoffset = 1.02 * (1 - clamp(k * (n + 1) - i))))
  }
  frame(dt, S) {
    const T = S.tools,
      me = S.me ?? 0,
      held = T.hand[me],
      o = held ? null : T.offered(me)
    if (held !== this.held) {
      this.held = held
      this.b.classList.toggle('held', !!held)
      if (held) {
        this.own(S)
        this.show(held)
        this.far(1)
      } else if (!this.leaving) this.show(null)
    }
    if (o) {
      this.show(o.name)
      this.far(o.k)
    } else if (!held && !this.leaving && this.name) this.show(null)
    const last = this.ui.game.input.last
    if (last !== this.last) {
      this.last = last
      this.key.textContent = last === 'pad' ? 'LB' : 'E'
    }
  }
  event(name, d) {
    const calm = this.ui.still,
      b = this.b
    if (name === 'tool') {
      b.classList.toggle('waits', !!d.waits)
      if (d.waits) this.ui.sound('tick')
      else if (d.no) {
        this.ui.sound('deny')
        b.animate(
          [
            { transform: 'none' },
            { transform: 'translateX(-9%) rotate(-7deg)' },
            { transform: 'translateX(8%) rotate(6deg)' },
            { transform: 'none' }
          ],
          { duration: 240 }
        )
      } else if (d.used) {
        // it leaves the hand
        this.leaving = true
        const done = () => {
          this.leaving = false
          if (!this.held) this.show(null)
        }
        if (calm) return done()
        this.thing.animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translate(-30%,-150%) rotate(-40deg) scale(1.7)', opacity: 0 }
          ],
          { duration: 300, easing: 'cubic-bezier(.3,.1,.7,1)' }
        ).onfinish = done
      } else {
        this.ui.sound('cap')
        if (!calm)
          this.thing.animate(
            [{ transform: 'scale(1.9) rotate(-16deg)' }, { transform: 'scale(.9) rotate(4deg)', offset: 0.55 }, { transform: 'none' }],
            { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' }
          )
      }
    } else if (name === 'warn') {
      this.what.innerHTML = svg(d.name, 8)
      this.says.textContent = COMING[d.name] || ''
      this.ui.sound('tick')
      const ms = d.secs * 1000 + 350,
        E = (y, o, at) => ({ transform: `translate(-50%,${y})`, opacity: o, offset: at })
      this.slip.getAnimations().forEach((a) => a.cancel())
      this.slip.animate([E(calm ? '0' : '-70%', 0, 0), E('0', 1, 0.09), E('0', 1, 0.85), E('0', 0, 1)], {
        duration: ms,
        easing: 'ease-out'
      })
      this.fuse.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: d.secs * 1000, fill: 'forwards' })
    }
  }
}
