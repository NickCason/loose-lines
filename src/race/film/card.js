import * as THREE from 'three'
import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'
import { drawStamp, drawStar, dated, lineColour } from '../../ui/drawing.js'
import { NAME } from '../../ui/name.js'
import { GRADES } from '../rivals/index.js'
import { pen } from './titles.js'

/**
 * How a film ends: the camera goes up from the car, faster and faster, until the whole page lies there, coloured as far as you got, with your line on it. Then it gets its frame, its name, a word from the critic, and the stamp.
 */
const LOW = 15,
  HIGH = 1500, // metres up, with a long lens: from there the page is flat
  DEG = 57.29578,
  hex = (h) => '#' + h.toString(16).padStart(6, '0')

export class Card {
  /** said: { r: what the session's result() said at the finish, if there was one; headline, by: what the critic says, and who that is }. */
  constructor(game, F, W, H, said) {
    const S = (this.S = F.S),
      T = S.map.theme || {}
    this.F = F
    this.W = W
    this.H = H
    this.u = Math.min(W, H) / 1080
    this.said = said
    this.wide = W > H * 1.2
    this.ink = hex(T.ink ?? 0x2b2730)
    this.paper = hex(T.paper ?? 0xf6efdf)
    this.line = lineColour(game.paint, T)
    this.kid = !!S.map.stamps
    this.fog = S.page.u.uFog.value.clone()
    this.top = this._top()
    this.stamp = null
    if (said.r?.stamp !== undefined) {
      this.stamp = document.createElement('canvas')
      // the same signature as on the poster
      const { mode, place, page } = said.r,
        by = mode === 'race' && place === 1 ? 'everyone else' : GRADES[(page || 0) % 5].name,
        d = { r: said.r, map: S.map, by, date: dated() }
      this.kid ? drawStar(this.stamp, d) : drawStamp(this.stamp, d)
    }
  }
  /** Straight above the page, so that the road fills the upper part of the picture (or the left one, if it is a wide one). */
  _top() {
    const { W, H } = this,
      B = this.S.road.box,
      cx = (B[0] + B[2]) / 2,
      cz = (B[1] + B[3]) / 2,
      long = B[2] - B[0] + 60,
      deep = B[3] - B[1] + 60,
      // the room there is for it, in pixels, and its middle
      [w, h, mx, my] = this.wide ? [W * 0.58, H * 0.9, 0.325, 0.5] : [W * 0.92, H * (W < H ? 0.62 : 0.52), 0.5, W < H ? 0.368 : 0.32],
      turned = long > deep === w < h,
      [a, b] = turned ? [deep, long] : [long, deep],
      k = Math.max(a / w, b / h), // metres to a pixel
      // on the page x runs to the left and z upwards, or a quarter turn on
      right = turned ? [0, 1] : [-1, 0],
      up = turned ? [1, 0] : [0, 1],
      dx = (0.5 - mx) * W * k,
      dy = (my - 0.5) * H * k,
      C = new THREE.PerspectiveCamera(2 * Math.atan((H * k) / 2 / HIGH) * DEG, W / H, HIGH - 420, HIGH + 260)
    C.up.set(up[0], 0, up[1])
    C.position.set(cx + right[0] * dx + up[0] * dy, HIGH, cz + right[1] * dx + up[1] * dy)
    C.lookAt(C.position.x, 0, C.position.z)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    return C
  }
  /** Stand camera C a share k of the way up: from right above the car (way: where it is going, that is up in the picture) to where the whole page can be seen. Every second it sees so many times as much as the second before. Returns how high it is. */
  climb(C, k, way) {
    const Z = this.top,
      v = this.F.v,
      e = k * k * (3 - 2 * k),
      h = Math.exp(lerp(Math.log(LOW), Math.log(HIGH), e)),
      far = ((h - LOW) / (HIGH - LOW)) ** 1.25,
      wide = Math.exp(lerp(Math.log(Math.tan(0.52)), Math.log(Math.tan(Z.fov / DEG / 2)), e)),
      // which way is up turns from the car's to that of the page, the short way round
      to = Math.atan2(Z.up.x, Z.up.z),
      w = way + wrapPi(to - way) * smooth(0.05, 0.75, e),
      x = lerp(v.x, Z.position.x, far),
      z = lerp(v.z, Z.position.z, far)
    C.up.set(Math.sin(w), 0, Math.cos(w))
    C.position.set(x, v.y * (1 - far) + h, z)
    C.lookAt(x, 0, z)
    C.fov = Math.atan(wide) * 2 * DEG
    C.aspect = Z.aspect
    C.near = Math.max(0.2, h * 0.5)
    C.far = h * 1.6 + 700
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    this._air(h)
    return h
  }
  /** Far out at sea the water takes its colour from the page as if it lay in it, which nobody notices from the quay. From above it would be a blue rug beside the drawing: so for as long as this is on, it stays paper. */
  calm(on) {
    if (on === !!this.dry) return
    const { data: D, solids, page } = this.S
    if (on) {
      const ids = new Set()
      for (const c of D.chunks) if (c.far) for (let i = 0; i < c.id.length; i += 2) if (solids.kind(c.id[i]) === 'water') ids.add(c.id[i])
      this.dry = [...ids].map((i) => [i, D.tex[i * 24], D.tex[i * 24 + 1]])
    }
    for (const [i, x, z] of this.dry) {
      D.tex[i * 24] = on ? 1e6 : x
      D.tex[i * 24 + 1] = on ? 1e6 : z
      page.touch(i)
    }
    if (!on) this.dry = null
  }
  /** The higher, the clearer; and beyond the page there is no more sky, only paper. */
  _air(h) {
    const P = this.S.page,
      fog = P.u.uFog.value
    fog.set(Math.max(this.fog.x, h * 5), Math.max(this.fog.y, h * 9), 0, 0)
    P.u.uSkySoak.value *= 1 - smooth(50, 220, h)
    P.wide = h > 130
  }
  /** The page alone, from above, as it is drawn for the poster. */
  page(C) {
    const S = this.S,
      P = S.page,
      eye = P.u.uEye.value,
      speed = P.fu.uSpeed.value
    eye.w = speed.z = speed.w = 0
    for (const h of this.F.heroes) h.show(false)
    S.rivals?.show(false)
    P.draw(C, S.time, 0)
    for (const h of this.F.heroes) h.show(true)
    S.rivals?.show(true)
  }
  /** Everything as it was. */
  done(C) {
    const P = this.S.page
    P.u.uFog.value.copy(this.fog)
    P.wide = false
    C.near = 0.2
    C.far = 1400
  }
  /** The lines of whoever drove, on x. much: 0 to 1. */
  path(x, C, much) {
    if (much > 0) for (const [P, colour] of this.S._lines(this.line)) if (P.length > 1) this._line(x, C, much, P, colour)
  }
  _line(x, C, much, P, colour) {
    const { W, H, u } = this
    x.save()
    x.strokeStyle = colour
    x.lineCap = x.lineJoin = 'round'
    const at = ([px, , ...r], z) => {
        _v.set(px, 0, z).project(C)
        return [(_v.x * 0.5 + 0.5) * W, (0.5 - _v.y * 0.5) * H, ...r]
      },
      Q = P.map((p) => at(p, p[1]))
    for (const pass of [0, 1])
      for (let i = 1; i < Q.length; i++) {
        const p = P[i - 1],
          q = P[i],
          s = q[2]
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 14 || (pass && s < 0.1)) continue
        x.globalAlpha = much * (pass ? 0.5 : 0.85)
        x.lineWidth = u * (pass ? 2 + s * 9 : 1.9)
        x.beginPath()
        x.moveTo(Q[i - 1][0], Q[i - 1][1])
        x.lineTo(Q[i][0], Q[i][1])
        x.stroke()
      }
    x.restore()
  }
  /** What is lettered on it, s seconds after the page has come to rest. beat: seconds. The frame first, then the block with the name, then a word from the critic, and on the first beat of the next bar the stamp. */
  letter(x, s, beat) {
    const { W, H, u, S, said, wide } = this,
      line = pen(x, u, 11),
      m = 40 * u,
      facts = this._facts(),
      square = !wide && W > H * 0.8,
      name = (square ? 124 : 150) * u,
      row = (wide ? 84 : square ? 108 : 122) * u,
      foot = (square ? 52 : 62) * u,
      // the block: x, y, width, height
      w = wide ? W * 0.315 : W - m * 3.2,
      h = name + row * (wide ? facts.length : 1) + foot,
      X = wide ? W * 0.655 : m * 1.6,
      Y = wide ? H * 0.3 : H * (square ? 0.612 : 0.708)
    x.save()
    x.lineCap = 'round'
    x.strokeStyle = this.ink
    const text = (t, px, py, size, font, align = 'left', max = 0) => {
        x.font = `${size * u}px ${font}, sans-serif`
        const l = max && x.measureText(t).width
        if (l > max) x.font = `${(size * u * max) / l}px ${font}, sans-serif`
        x.textAlign = align
        x.fillText(t, px, py)
      },
      rect = (a, b, c, d, wide) => {
        line(a, b, c, b, wide)
        line(c, b, c, d, wide)
        line(c, d, a, d, wide)
        line(a, d, a, b, wide)
      },
      grow = clamp(s / (beat * 0.9)) * 4
    ;[
      [m, m, W - m, m],
      [W - m, m, W - m, H - m],
      [W - m, H - m, m, H - m],
      [m, H - m, m, m]
    ].forEach(([a, b, c, d], i) => {
      const k = clamp(grow - i)
      if (k > 0) line(a, b, lerp(a, c, k), lerp(b, d, k), 4)
    })
    x.fillStyle = this.paper
    x.globalAlpha = 0.93
    x.fillRect(X, Y, w, h)
    x.globalAlpha = 1
    x.fillStyle = this.ink
    x.textBaseline = 'alphabetic'
    rect(X, Y, X + w, Y + h, 5)
    const pad = 26 * u
    text(S.map.name.toUpperCase(), X + pad, Y + name * 0.74, wide ? 104 : square ? 104 : 124, 'MarkA', 'left', w - pad * 2)
    line(X, Y + name, X + w, Y + name, 3)
    facts.forEach(([k, v], i) => {
      if (wide) {
        const y = Y + name + row * i
        text(k, X + pad, y + row * 0.66, 34, 'Hand')
        text(v, X + w - pad, y + row * 0.7, 46, 'MarkA', 'right')
        line(X, y + row, X + w, y + row, 1.8)
        return
      }
      const cell = w / facts.length,
        a = X + cell * i
      if (i) line(a, Y + name, a, Y + name + row, 2.2)
      text(k, a + pad, Y + name + 38 * u, 31, 'Hand', 'left', cell - pad * 1.6)
      text(v, a + pad, Y + name + row - 20 * u, square ? 48 : 54, 'MarkA', 'left', cell - pad * 1.6)
    })
    if (!wide) line(X, Y + h - foot, X + w, Y + h - foot, 2.2)
    text(NAME.join(' '), X + pad, Y + h - foot * 0.33, 32, 'MarkA')
    if (S.map.no) text(`sheet ${S.map.no}`, X + w * 0.53, Y + h - foot * 0.32, 30, 'Hand', 'center')
    text('not to scale', X + w - pad, Y + h - foot * 0.32, 30, 'Hand', 'right')
    if (said.headline && s > beat) this._quote(x, said, X + w / 2, wide ? Y - 34 * u : Y + h, wide ? w : W * 0.86, clamp((s - beat) / 0.12))
    if (this.stamp && s > beat * 4 - 0.12) {
      const k = clamp((s - beat * 4 + 0.12) / 0.12),
        size = lerp(2.3, 1, k) * (wide ? 0.66 : 0.74) * u
      x.globalAlpha = smooth(0, 0.7, k)
      x.translate(wide ? X + w * 0.52 : X + w * 0.71, wide ? Y + h + 112 * u : Y - (square ? 74 : 104) * u)
      x.rotate(-0.13)
      x.scale(size, size)
      x.drawImage(this.stamp, -380, -150)
    }
    x.restore()
  }
  /** What the critic says, in the middle of cx: under y, or in a wide film above it. */
  _quote(x, { headline, by }, cx, y, most, a) {
    const { u, wide } = this,
      size = (wide ? 46 : this.W > this.H * 0.8 ? 46 : 56) * u,
      rows = []
    x.font = `${size}px Hand, sans-serif`
    let row = ''
    for (const t of `“${headline}”`.split(' ')) {
      if (row && x.measureText(row + ' ' + t).width > most) {
        rows.push(row)
        row = t
      } else row = row ? row + ' ' + t : t
    }
    rows.push(row)
    const small = by ? 32 * u : 0,
      top = wide ? y - small * 1.5 - (rows.length - 1) * size * 1.12 : y + size * 1.36
    x.textAlign = 'center'
    x.globalAlpha = a
    x.lineJoin = 'round'
    x.strokeStyle = this.paper
    x.lineWidth = size * 0.34
    const say = (t, py) => {
      x.strokeText(t, cx, py)
      x.fillText(t, cx, py)
    }
    rows.forEach((t, i) => say(t, top + i * size * 1.12))
    if (by) {
      x.font = `${small}px Hand, sans-serif`
      say(by, top + (rows.length - 1) * size * 1.12 + small * 1.5)
    }
    x.globalAlpha = 1
  }
  /** Three things worth a line. */
  _facts() {
    const r = this.said.r || this.S.result(),
      clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`,
      num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' '),
      place = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][r.place],
      L = []
    if (r.mode === 'race' && place) L.push(['place', place], ['time', clock(r.time)])
    else if (r.mode === 'trace' && r.best) L.push(['best lap', clock(r.best)])
    else L.push(['points', num(r.score)])
    if (r.longest > 1 && L.length < 3) L.push(['longest slide', r.longest.toFixed(1) + ' s'])
    if (L.length < 3) L.push(['coloured in', Math.round(r.coverage * 100) + ' %'])
    return L.slice(0, 3)
  }
}
const _v = new THREE.Vector3()
