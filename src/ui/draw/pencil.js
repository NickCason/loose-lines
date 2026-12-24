// What the drawing table is made of: four kinds of paper with the pencil that belongs to each, a line that feels like graphite, and the road it becomes.
import { rnd } from '../ink.js'

const css = (c, a = 1) => `rgb(${c >> 16} ${(c >> 8) & 255} ${c & 255} / ${a})`,
  TAU = Math.PI * 2
/**
 * In the order of STYLES (src/maps/drawn/styles.js). paper, ink: colours; w: how wide the pencil is, in px of a small screen; thin: how much thinner it gets when it is fast; grain: how much paper shows through (0 ink .. 1 wax);
 * road: colour of the road; dash: its middle; soft: the pencil line under the finished road
 */
export const PAPERS = [
  {
    name: 'Pen',
    paper: 0xf8f0de,
    ink: 0x2c2833,
    w: 3.4,
    thin: 0.45,
    grain: 0.18,
    road: 0xe9dcc0,
    dash: 0xc9382a,
    soft: 0.28,
    warm: 0xe99c5a
  },
  {
    name: 'Brush',
    paper: 0xf4f0e4,
    ink: 0x15151b,
    w: 11,
    thin: 0.72,
    grain: 0.34,
    road: 0xc6d0e2,
    dash: 0xe0503a,
    soft: 0.16,
    warm: 0xe0503a
  },
  {
    name: 'Blueprint',
    paper: 0x18428a,
    ink: 0xedf4ff,
    w: 3.2,
    thin: 0.3,
    grain: 0.4,
    road: 0x23529c,
    dash: 0xffb040,
    soft: 0.34,
    warm: 0xffb040,
    dark: true
  },
  {
    name: 'Crayon',
    paper: 0xfbf5e6,
    ink: 0xe03226,
    w: 10,
    thin: 0.12,
    grain: 0.72,
    road: 0xc4c0cb,
    dash: 0xf07d1a,
    soft: 0.3,
    warm: 0x3a80de
  }
]

/** A patch of paper that repeats: fibres, specks, on blueprint a grid. */
function sheet(P, size = 256) {
  const c = document.createElement('canvas'),
    x = ((c.width = c.height = size), c.getContext('2d')),
    I = x.createImageData(size, size),
    r = rnd(P.paper & 255),
    B = [P.paper >> 16, (P.paper >> 8) & 255, P.paper & 255]
  const cells = 32,
    g = Array.from({ length: cells * cells }, r)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i / size) * cells,
        v = (j / size) * cells,
        a = Math.floor(u),
        b = Math.floor(v),
        s = u - a,
        t = v - b,
        q = (p, k) => g[(k % cells) * cells + (p % cells)],
        n = (q(a, b) * (1 - s) + q(a + 1, b) * s) * (1 - t) + (q(a, b + 1) * (1 - s) + q(a + 1, b + 1) * s) * t,
        k = (n - 0.5) * (P.dark ? 9 : 7) + (r() - 0.5) * (P.dark ? 8 : 7),
        o = (j * size + i) * 4
      for (let e = 0; e < 3; e++) I.data[o + e] = B[e] + k
      I.data[o + 3] = 255
    }
  x.putImageData(I, 0, 0)
  if (P.dark) {
    x.strokeStyle = css(0xffffff, 0.09)
    x.lineWidth = 1
    for (let k = 0; k <= size; k += 32) {
      x.globalAlpha = k % 128 ? 0.55 : 1
      x.beginPath()
      x.moveTo(k + 0.5, 0)
      x.lineTo(k + 0.5, size)
      x.moveTo(0, k + 0.5)
      x.lineTo(size, k + 0.5)
      x.stroke()
    }
  }
  return c
}
/** One touch of the pencil: a round spot with the tooth of the paper in it. */
function touch(P, size = 48) {
  const c = document.createElement('canvas'),
    x = ((c.width = c.height = size), c.getContext('2d')),
    I = x.createImageData(size, size),
    r = rnd(3 + (P.ink & 63)),
    n = 12,
    g = Array.from({ length: n * n }, r)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const d = Math.hypot(i - size / 2 + 0.5, j - size / 2 + 0.5) / (size / 2),
        t = g[Math.floor((j / size) * n) * n + Math.floor((i / size) * n)] * 0.6 + r() * 0.4,
        a = Math.max(0, Math.min(1, (1 - d) * 4)) * (t > P.grain ? 1 : 0.12)
      const o = (j * size + i) * 4
      I.data[o] = P.ink >> 16
      I.data[o + 1] = (P.ink >> 8) & 255
      I.data[o + 2] = P.ink & 255
      I.data[o + 3] = 255 * a
    }
  x.putImageData(I, 0, 0)
  return c
}

/**
 * The three sheets that lie on each other on the table: paper, what the pencil left, and everything that moves (the road easing itself into shape, the little car, small drawings beside the road).
 * Places on the page are in units of the page: 0 0 is its middle, 1 is the shorter side of the window it was drawn in. view = { x, y, k } brings them to the glass.
 */
export class Table {
  constructor(root) {
    this.el = document.createElement('div')
    this.el.className = 'spread'
    const add = (n) => {
      const c = document.createElement('canvas')
      c.className = n
      this.el.append(c)
      return [c, c.getContext('2d')]
    }
    ;[this.bc, this.b] = add('under')
    ;[this.ic, this.i] = add('ink')
    ;[this.mc, this.m] = add('over')
    root.append(this.el)
    this.style = -1
    this.view = { x: 0, y: 0, k: 1 }
    this.r = rnd(5)
    this.skid = []
  }
  /** Take a paper from the pile. */
  use(style) {
    if (style === this.style) return
    this.style = style
    this.P = PAPERS[style]
    this.tile = sheet(this.P)
    this.tip = touch(this.P)
    this.lay()
  }
  size() {
    const W = innerWidth,
      H = innerHeight,
      d = Math.min(2, devicePixelRatio || 1)
    if (W === this.W && H === this.H && d === this.d) return false
    this.W = W
    this.H = H
    this.d = d
    for (const c of [this.bc, this.ic, this.mc]) {
      c.width = W * d
      c.height = H * d
    }
    this.lay()
    return true
  }
  lay() {
    if (!this.W || !this.tile) return
    const x = this.b
    x.setTransform(this.d, 0, 0, this.d, 0, 0)
    x.fillStyle = x.createPattern(this.tile, 'repeat')
    x.fillRect(0, 0, this.W, this.H)
    // the light falls from the left
    const g = x.createLinearGradient(0, 0, this.W, this.H)
    g.addColorStop(0, css(0xffffff, this.P.dark ? 0.06 : 0.22))
    g.addColorStop(1, css(this.P.dark ? 0x04122e : 0x7a6a50, this.P.dark ? 0.34 : 0.13))
    x.fillStyle = g
    x.fillRect(0, 0, this.W, this.H)
  }
  /** From the table onto the page of the game, which is a canvas: the paper gives way at once, the drawing stays for a moment, and what it is a drawing of comes up through it. */
  async handOver(page, still) {
    const fade = (e, ms, offset) =>
      e.animate([{ opacity: 1 }, { opacity: 1, offset }, { opacity: 0 }], {
        duration: still ? 1 : ms,
        easing: 'ease-in-out',
        fill: 'forwards'
      })
    page.after(this.bc, this.el)
    this.el.classList.add(this.P.dark ? 'glow' : 'through')
    this.fades = [fade(this.bc, 600, 0.05), fade(this.el, 2200, 0.45)]
    await this.fades[1].finished
  }
  takeBack(root) {
    this.fades?.forEach((a) => a.cancel())
    this.fades = null
    this.el.prepend(this.bc)
    this.el.classList.remove('through', 'glow')
    if (this.el.parentNode !== root) root.prepend(this.el)
  }
  /** px of the glass to the page, and back. */
  page(px, py) {
    return [(px - this.view.x) / this.view.k, (py - this.view.y) / this.view.k]
  }
  glass(p) {
    return [this.view.x + p[0] * this.view.k, this.view.y + p[1] * this.view.k]
  }
  wipe() {
    this.i.setTransform(1, 0, 0, 1, 0, 0)
    this.i.clearRect(0, 0, this.ic.width, this.ic.height)
    this.ic.style.opacity = 1
  }
  /** How wide the pencil is at this speed, in px. press: of a pencil that can feel it, else 0. */
  width(speed, press) {
    const P = this.P,
      big = Math.min(1.7, Math.max(0.85, Math.min(this.W, this.H) / 560))
    return P.w * big * (press ? 0.5 + press : 1.12 - P.thin * Math.min(1, speed / 2.6))
  }
  /** One piece of pencil line, a to b in px, with its width at both ends. */
  stroke(a, b, wa, wb) {
    const x = this.i,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      r = this.r
    x.setTransform(this.d, 0, 0, this.d, 0, 0)
    const n = Math.max(1, Math.ceil(l / Math.max(0.55, wa * 0.16)))
    for (let k = 0; k < n; k++) {
      const t = (k + r()) / n,
        w = (wa + (wb - wa) * t) * (0.9 + 0.2 * r()),
        X = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * w * 0.14,
        Y = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * w * 0.14
      x.globalAlpha = 0.55 + 0.4 * r()
      x.drawImage(this.tip, X - w / 2, Y - w / 2, w, w)
    }
    x.globalAlpha = 1
  }
  /** Draw kept strokes again, at another size or with another pencil: [[u, v, speed, press], ...] each. */
  again(strokes) {
    this.wipe()
    for (const s of strokes) this.part(s, 0, s.length - 1)
  }
  part(s, from, to) {
    for (let i = Math.max(1, from); i <= to; i++) {
      const a = s[i - 1],
        b = s[i]
      this.stroke(this.glass(a), this.glass(b), this.width(a[2], a[3]), this.width(b[2], b[3]))
    }
  }

  // ---- everything that moves
  clear() {
    this.m.setTransform(this.d, 0, 0, this.d, 0, 0)
    this.m.clearRect(0, 0, this.W, this.H)
  }
  /**
   * The road. ring: points on the page, closed. half: half its width, px. k: 0 a pencil line .. 1 a road. upto: how much of the ring is there, 0..1. X, over: its crossings and which passage is on top. start: at which point it starts.
   */
  road(ring, { half, k = 1, upto = 1, X = [], over = [], start = null, jumps = [] }) {
    const x = this.m,
      P = this.P,
      n = ring.length,
      G = ring.map((p) => this.glass(p)),
      I = (i) => ((i % n) + n) % n,
      run = (a, b, off = 0) => {
        x.beginPath()
        for (let i = a; i <= b; i++) {
          const p = G[I(i)],
            q = G[I(i + 1)],
            o = G[I(i - 1)],
            l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1,
            X0 = p[0] - ((q[1] - o[1]) / l) * off,
            Y0 = p[1] + ((q[0] - o[0]) / l) * off
          i === a ? x.moveTo(X0, Y0) : x.lineTo(X0, Y0)
        }
        if (b - a >= n) x.closePath()
      },
      last = Math.round(n * upto),
      piece = (a, b) => {
        x.lineCap = 'butt'
        x.lineJoin = 'round'
        run(a, b)
        x.strokeStyle = css(P.road, 0.9 * k)
        x.lineWidth = half * 2 * (0.25 + 0.75 * k)
        x.stroke()
        for (const s of [-1, 1]) {
          run(a, b, s * half * (0.1 + 0.9 * k))
          x.strokeStyle = css(P.ink, 0.92)
          x.lineWidth = P.w > 8 ? 2.4 : 1.7
          x.stroke()
        }
      }
    piece(0, last)
    x.setLineDash([half * 1.3, half * 1.6])
    run(0, last)
    x.strokeStyle = css(P.dash, 0.85 * k)
    x.lineWidth = Math.max(1.2, half * 0.2)
    x.stroke()
    x.setLineDash([])
    if (k > 0.5)
      X.forEach((c, i) => {
        // the upper road once more, on top of the lower one, with a rail on either side
        const m = Math.round(over[i] ? c.i : c.j),
          w = 4
        piece(m - w, m + w)
        for (const s of [-1, 1]) {
          run(m - w, m + w, s * half * 1.35)
          x.strokeStyle = css(P.ink, 0.95 * (k * 2 - 1))
          x.lineWidth = 2.6
          x.stroke()
        }
      })
    if (start !== null && k > 0.7) {
      const p = G[I(start)],
        q = G[I(start + 1)],
        a = Math.atan2(q[1] - p[1], q[0] - p[0]),
        f = (k - 0.7) / 0.3
      x.save()
      x.translate(p[0], p[1])
      x.rotate(a)
      const s = (half * 2) / 6
      for (let i = 0; i < 6 * f; i++)
        for (let j = 0; j < 2; j++) {
          x.fillStyle = css((i + j) % 2 ? P.paper : P.ink)
          x.fillRect(-s + j * s, -half + i * s, s, s)
        }
      x.restore()
    }
    for (const j of jumps) {
      if (k < 0.8) continue
      const p = G[I(j)],
        q = G[I(j + 1)],
        a = Math.atan2(q[1] - p[1], q[0] - p[0])
      x.save()
      x.translate(p[0], p[1])
      x.rotate(a)
      x.strokeStyle = css(P.dash)
      x.lineWidth = 2.2
      for (const u of [-half * 1.1, -half * 0.4, half * 0.3]) {
        x.beginPath()
        x.moveTo(u - half * 0.5, -half * 0.62)
        x.lineTo(u, 0)
        x.lineTo(u - half * 0.5, half * 0.62)
        x.stroke()
      }
      x.restore()
    }
  }
  /** The little car, seen from above. at: px, yaw: the way it points, size: its length in px, slide: how far it is from the way it goes, for the rubber it leaves. */
  car(at, yaw, size, slide = 0) {
    const x = this.m,
      S = this.skid,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    if (slide > 0.12) {
      S.push([
        at[0] - c * size * 0.32 - s * size * 0.18,
        at[1] - s * size * 0.32 + c * size * 0.18,
        at[0] - c * size * 0.32 + s * size * 0.18,
        at[1] - s * size * 0.32 - c * size * 0.18,
        slide
      ])
      if (S.length > 160) S.splice(0, S.length - 160)
    } else if (S.length && S[S.length - 1]) S.push(null)
    x.lineCap = 'round'
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i]
      if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > size) continue
      x.strokeStyle = css(this.P.dark ? 0xffd27a : 0x3b3f63, (0.5 * i) / S.length)
      x.lineWidth = size * 0.09
      for (const o of [0, 2]) {
        x.beginPath()
        x.moveTo(a[o], a[o + 1])
        x.lineTo(b[o], b[o + 1])
        x.stroke()
      }
    }
    x.save()
    x.translate(at[0], at[1])
    x.rotate(yaw)
    const u = size / 100
    x.scale(u, u)
    x.fillStyle = css(this.P.dark ? 0x04122e : 0x2c2833, 0.22)
    x.beginPath()
    x.ellipse(4, 7, 52, 25, 0, 0, TAU)
    x.fill()
    // body: long bonnet, narrow waist, wide hips
    x.beginPath()
    x.moveTo(50, 0)
    x.bezierCurveTo(50, 14, 42, 20, 26, 20)
    x.bezierCurveTo(12, 20, 6, 17, -6, 18)
    x.bezierCurveTo(-20, 23, -34, 24, -46, 20)
    x.bezierCurveTo(-51, 14, -51, -14, -46, -20)
    x.bezierCurveTo(-34, -24, -20, -23, -6, -18)
    x.bezierCurveTo(6, -17, 12, -20, 26, -20)
    x.bezierCurveTo(42, -20, 50, -14, 50, 0)
    x.fillStyle = '#cf3a28'
    x.fill()
    x.lineWidth = 3.4
    x.strokeStyle = this.P.dark ? '#edf4ff' : '#2c2833'
    x.stroke()
    x.fillStyle = '#2b3040'
    x.beginPath()
    x.moveTo(14, -13)
    x.quadraticCurveTo(19, 0, 14, 13)
    x.lineTo(2, 11)
    x.quadraticCurveTo(5, 0, 2, -11)
    x.closePath()
    x.fill()
    x.beginPath()
    x.moveTo(-18, -11)
    x.quadraticCurveTo(-21, 0, -18, 11)
    x.lineTo(-30, 10)
    x.quadraticCurveTo(-32, 0, -30, -10)
    x.closePath()
    x.fill()
    x.fillStyle = 'rgb(255 255 255 / .5)'
    x.fillRect(22, -9, 18, 3.4)
    x.restore()
  }
  /** A small drawing beside the road, as much of it as has been drawn so far. d: { lines: [[[x, y], ...], ...] in a box -1..1, at: page, size px, k: 0..1 } */
  doodle(d) {
    const x = this.m,
      P = this.P,
      [X, Y] = this.glass(d.at),
      n = d.lines.reduce((s, l) => s + l.length - 1, 0)
    let left = n * d.k
    x.lineCap = x.lineJoin = 'round'
    x.lineWidth = P.w > 8 ? 2.8 : 1.6
    d.lines.forEach((l, i) => {
      if (left <= 0) return
      x.strokeStyle = css(i % 3 === 2 ? P.warm : P.ink, P.w > 8 && !P.dark ? 0.72 : 0.8)
      x.beginPath()
      l.forEach(([a, b], j) => {
        if (j > left + 1) return
        const t = Math.min(1, left - j + 1),
          q = j ? l[j - 1] : [a, b],
          u = X + (q[0] + (a - q[0]) * t) * d.size,
          v = Y + (q[1] + (b - q[1]) * t) * d.size
        j ? x.lineTo(u, v) : x.moveTo(u, v)
      })
      x.stroke()
      left -= l.length - 1
    })
  }
}

// ---- small drawings, one line after another, in a box from -1 to 1 with y down
const D = (s) => s.split('|').map((l) => l.split(' ').map((p) => p.split(',').map(Number)))
export const DOODLES = [
  [
    D('-.7,.9 -.7,-.1 .7,-.1 .7,.9 -.7,.9|-.9,0 0,-.8 .9,0|-.2,.9 -.2,.3 .2,.3 .2,.9|-.5,.2 -.3,.2 -.3,.45 -.5,.45 -.5,.2'), // a house
    D('0,1 0,.5 -.28,.3 -.3,-.4 0,-1 .3,-.4 .28,.3 0,.5|-.1,-.5 .1,-.1|0,.2 .1,-.3'), // a cypress
    D('-.9,.3 .9,.3 .6,.8 -.6,.8 -.9,.3|-.1,.3 -.1,-.9 .7,.1 -.1,.1|-.1,-.7 -.6,.1 -.1,.1'), // a boat
    D('-.4,1 -.4,-.4 .4,-.4 .4,1|-.5,-.4 0,-.95 .5,-.4|-.12,.1 -.12,-.2 .12,-.2 .12,.1|0,-1 0,-1.3') // a bell tower
  ],
  [
    D('-1,.9 -.5,-.3 -.3,-.1 .1,-.95 .5,0 .7,-.2 1,.9|-.1,-.5 .05,-.2 .2,-.5'), // a mountain
    D('0,1 .15,.4 -.1,0 .1,-.4|-.7,-.1 -.1,-.35 .6,-.2|-.5,-.6 .1,-.8 .7,-.55|-.8,.3 -.3,.1 .1,.25'), // a pine
    D('-.7,1 -.62,-.6|.7,1 .62,-.6|-1,-.75 0,-.62 1,-.75|-.8,-.4 .8,-.4'), // a gate
    D('-.7,1 -.5,-1|0,1 .05,-.9|.6,1 .5,-.8|.05,-.4 .4,-.6|-.55,-.3 -.2,-.55') // bamboo
  ],
  [
    D('-.6,.9 -.6,-.5 .6,-.5 .6,.9 -.6,.9|-.6,-.5 -.3,-.75 .3,-.75 .6,-.5|-.6,.4 .6,.4|-.6,-.05 .6,-.05'), // a tank
    D('-.6,1 -.4,-.2 -.5,-1 .5,-1 .4,-.2 .6,1|-.45,-.6 .45,-.6|-.42,-.1 .42,-.1'), // a cooling tower
    D('-1,.2 1,.2|-1,-.2 -1,.6|1,-.2 1,.6|-1,.2 -.8,.1|-1,.2 -.8,.3|1,.2 .8,.1|1,.2 .8,.3'), // a dimension
    D('-.8,1 -.8,-.9 .8,-.9 .8,1|-.8,-.6 .8,-.6|.1,-.6 .1,.1|-.15,.1 .35,.1 .35,.5 -.15,.5 -.15,.1') // a crane
  ],
  [
    D('0,1 .05,0|0,0 -.4,-.2 -.5,-.6 -.1,-.9 .4,-.8 .5,-.3 0,0|-.15,-.5 -.1,-.45|.15,-.5 .2,-.45|-.15,-.3 0,-.2 .2,-.3'), // a flower that is pleased
    D('-.8,1 -.8,0 .8,0 .8,1 -.8,1|-1,.1 0,-.9 1,.1|-.2,1 -.2,.4 .2,.4 .2,1|.4,-.5 .9,-.7 .7,-.9'), // her house
    D(
      '-.6,0 -.4,-.5 0,-.7 .5,-.5 .6,0 .4,.5 0,.6 -.5,.4 -.6,0|0,-.8 0,-1.1|.7,-.5 .95,-.7|-.7,-.5 -.9,-.7|-.2,-.1 -.2,0|.2,-.1 .2,0|-.25,.2 0,.35 .3,.2'
    ), // the sun
    D('-.8,.9 -.7,.2 .3,.2 .5,-.6 .9,-.5 .8,-.1 .6,.2 .6,.9|-.4,.9 -.4,.4|.2,.9 .2,.4|-.7,.2 -1,-.2') // a dog, or a horse
  ]
]
/** Weather, as one draws it in the corner of a page sixty by forty. By the names in MOODS (src/maps/drawn/styles.js). */
export const SKY = {
  '': 'M30 12.5a7.5 7.5 0 1 0 .1 0M30 3v4.5M30 32.5v4.5M12.5 20h5M42.5 20h5M17.5 7.5l3.5 3.5M42.5 32.5l-3.5-3.5M42.5 7.5l-3.5 3.5M17.5 32.5l3.5-3.5',
  rain: 'M19 22c-8 0-7-9 0-9c2-8 15-8 17 0c8-1 9 9 1 9zM21 27l-3 7M29 27l-3 7M37 27l-3 7',
  night: 'M34 6c-13 0-19 13-11 22c5 6 15 6 19 0c-12 2-18-13-8-22zM45 8v6M42 11h6',
  snow: 'M30 5v30M17 12.5l26 15M43 12.5l-26 15M26 7l4 4l4-4M26 33l4-4l4 4',
  storm: 'M35 4L20 22h9L24 36L42 17h-10z',
  glitter: 'M23 8l2.5 7.5 7.5 2.5-7.5 2.5-2.5 7.5-2.5-7.5-7.5-2.5 7.5-2.5zM43 20l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5z',
  dawn: 'M10 30h40M19 30a11 11 0 0 1 22 0M30 4v10M25 9l5-5l5 5M14 15l4 3.5M46 15l-4 3.5M18 36h24',
  evening: 'M10 27h40M20 27a10 10 0 0 1 20 0M30 7v5M15 13l4 3.5M45 13l-4 3.5M18 33h24'
}
