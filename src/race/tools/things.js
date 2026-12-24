import * as THREE from 'three'
import { clamp, hash2, lerp, smooth } from '../../core/math.js'
import { HEAD } from '../../ink/glsl.js'
import { layout } from '../../kit/letters.js'
import { BLOT, Loose, MARK, RUBBED, SPLASH } from './paper.js'
import { FIXED, spot } from './eraser.js'
import { tapeColor } from './props.js'

// How five of the six tools look (the paper plane has ./wings.js to itself). Each class draws all notes of its kind, for the moment t: frame(t, notes).

/** A point of car v, as it is drawn: a metres ahead of its middle, b to the left, h up. */
const on = (v, a, b, h) => {
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw)
  return [v.x + s * a + c * b, v.y + h - Math.sin(v.pitch || 0) * a * 0.9, v.z + c * a - s * b]
}
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
/** There from 0 on, gone again at `end`: how much of a thing to show. */
const there = (age, end, quick = 0.1) => {
  const k = clamp(age / quick) - 1
  return age <= 0 || age >= end ? 0 : (1 + 2.7 * k * k * k + 1.7 * k * k) * clamp((end - age) / (quick * 1.4))
}

/** An enormous pencil that scribbles the ramp, from the foot to the lip, and flicks away. */
export class PencilDrawing {
  constructor(desk) {
    this.d = desk
  }
  frame(t, notes) {
    for (const n of notes) {
      const age = t - n.t
      if (n.what !== 'use' || age > 1.05) continue
      const at = n.down - n.t,
        u = clamp((age - at) / 0.34),
        climb = (u < 0.5 ? u * u : u - 0.25) / 0.75,
        v = Math.sin(u * 29) * 0.4 * n.wide * smooth(1, 0.86, u),
        s = Math.sin(n.yaw),
        c = Math.cos(n.yaw),
        // from above, and away over the lip
        up = (1 - clamp(age / at)) ** 2 * 7,
        off = Math.max(0, age - at - 0.34),
        lift = off * off * 34 + off * 5
      this.d.props.put(
        this.d.T.person(n.by) ? 'pencil' : 'graphite',
        n.x + s * (u * n.len + off * 6) + c * v,
        n.y + climb * n.rise * (u > 0 ? 1 : 0) + up + lift + 0.04,
        n.z + c * (u * n.len + off * 6) - s * v,
        n.yaw,
        -0.42 - Math.cos(u * 29) * 0.1 + off * 1.6,
        0.62 + Math.sin(u * 29 + 0.6) * 0.16,
        1,
        there(age, 1.05, 0.08)
      )
    }
  }
  dispose() {}
}

/** An eraser that comes down out of nowhere, rubs to and fro, and is gone. */
export class EraserDrawing {
  constructor(desk) {
    this.d = desk
  }
  frame(t, notes) {
    for (const n of notes) if (n.what === 'use') n.gate ? this._gate(n, t) : this._car(n, t)
  }
  _y(x, z, y) {
    return this.d.S.ground.at(x, z, y + 1, -1, _g).flat
  }
  _car(n, t) {
    const { decals, props, S } = this.d,
      v = S.v[n.to],
      age = t - n.t,
      a = t - n.comes
    if (a > 9) return
    if (this.d.T.person(n.to)) {
      // the place on the road: it runs ahead of the car until it is fixed
      const p = n.place && t >= n.place.t ? n.place : null,
        q = p || spot(S, v, Math.min(FIXED, Math.max(0, -a))),
        y = this._y(q.x, q.z, q.y)
      if (a < 0.4) decals.put(MARK, q.x, y, q.z, q.yaw, 2.5, 4.4, clamp(age / 0.15) * clamp((0.4 - a) / 0.3), p ? 1 : 0, 0.3)
      const missed = n.done && t >= n.done && !(n.hit && t >= n.hit)
      if (missed || a < 0) {
        const drop = a < 0 ? smooth(-0.32, -0.02, a) : 1,
          rub = clamp(a / 0.45),
          z = lerp(3, -3, rub),
          s = Math.sin(q.yaw),
          c = Math.cos(q.yaw),
          to = a > 0 ? Math.sin(a * 52) * 1.1 : 0
        if (a > 0) decals.put(RUBBED, q.x, y, q.z, q.yaw, 2.6, 4.6, smooth(0, 0.5, a) * (1 - smooth(6, 9, a)), 0, 0.7)
        props.put(
          'rubber',
          q.x + s * z * (a > 0 ? 1 : 0) + c * to,
          y + lerp(5.6 + Math.sin(t * 5) * 0.25, 0.05, drop) + Math.max(0, a - 0.45) * 14,
          q.z + c * z * (a > 0 ? 1 : 0) - s * to,
          q.yaw,
          0.25 * drop,
          Math.sin(a * 52) * 0.22 * (a > 0 ? 1 : 0) + (1 - drop) * 0.35,
          1.35,
          there(age, n.comes - n.t + 0.75)
        )
        return
      }
    }
    const shown = n.comes - n.t + 0.78
    if (age > shown || (n.done && t >= n.done && !n.hit)) return
    const drop = smooth(-0.26, 0, a),
      rub = clamp(a / 0.42),
      off = Math.max(0, a - 0.42),
      p = on(
        v,
        lerp(2, -2.1, rub),
        a > 0 ? Math.sin(a * 56) * 0.75 : 0,
        lerp(6.5, rub > 0.2 && rub < 0.75 ? 1.12 : 0.85, drop) + off * off * 40 + off * 4
      )
    props.put('rubber', ...p, v.yaw, 0.3 * drop, (a > 0 ? Math.sin(a * 56) * 0.24 : 0.4 * (1 - drop)) + off * 2, 1.05, there(age, shown))
  }
  _gate(n, t) {
    const { decals, props, S } = this.d,
      a = t - n.comes,
      all = 0.1 + n.deep * 0.026,
      s = Math.sin(n.yaw),
      c = Math.cos(n.yaw)
    if (a > 16) return
    const y = this._y(n.x + s * 2, n.z + c * 2, n.y),
      mid = n.deep / 2 - 1
    if (a > 0)
      decals.put(
        RUBBED,
        n.x + s * mid,
        this._y(n.x + s * mid, n.z + c * mid, y),
        n.z + c * mid,
        n.yaw,
        3,
        n.deep / 2 + 1,
        smooth(0, all, a) * (1 - smooth(12, 16, a)),
        0,
        0.2
      )
    const d = clamp(a / all) * n.deep,
      off = Math.max(0, a - all),
      to = a > 0 ? Math.sin(a * 44) * 1.3 : 0,
      drop = smooth(-0.3, 0, a)
    props.put(
      'rubber',
      n.x + s * d + c * to,
      y + lerp(8, 0.1, drop) + off * off * 40,
      n.z + c * d - s * to,
      n.yaw,
      0.3 * drop,
      a > 0 ? Math.sin(a * 44) * 0.22 : 0.4,
      1.9,
      there(t - n.t, n.comes - n.t + all + 0.35)
    )
  }
  dispose() {}
}

/** The ruler: two hundred metres of boxwood with a steel edge, laid over hill and dale. */
const SLAP = 0.2, // seconds it takes to come down, as in ./ruler.js
  EDGE = -1.25,
  BACK = -3.15,
  THICK = 0.1,
  ROW = 3
export class RulerDrawing {
  constructor(desk) {
    this.d = desk
    this.pool = []
  }
  _take(n) {
    let r = this.pool.find((p) => p.n === n) || this.pool.find((p) => !p.busy)
    if (!r) this.pool.push((r = { L: new Loose(this.d.page, 250, 1050, { order: 1.65 }), n: null, busy: true, still: false }))
    if (r.n !== n) {
      r.n = n
      r.still = false
      r.plan = this._plan(n)
    }
    return r
  }
  /** Everything that is on it, once: [along, across, along, across, weight], and how the ground lies under it. */
  _plan(n) {
    const S = this.d.S,
      s = Math.sin(n.yaw),
      c = Math.cos(n.yaw),
      rows = Math.ceil(n.len / ROW),
      G = [],
      lines = []
    let y = n.y
    for (let i = 0; i <= rows; i++) {
      const u = Math.min(n.len, i * ROW),
        q = [EDGE, BACK].map((v) => S.ground.at(n.x + s * u + c * v, n.z + c * u - s * v, y + 1, -1, _g).flat)
      y = q[0]
      G.push(q)
    }
    for (let u = 1; u < n.len - 0.5; u++) lines.push([u, EDGE, u, EDGE - (u % 5 ? 0.34 : 0.7), u % 5 ? 1.1 : 1.8])
    for (let u = 0.5; u < Math.min(n.len, 70); u++) lines.push([u, EDGE, u, EDGE - 0.2, 0.8])
    /** Letters lie on it so that whoever drives along it can read them. */
    const write = (text, u, v, size, w) => {
      const { strokes, width } = layout(text)
      for (const l of strokes)
        for (let i = 1; i < l.length; i++) {
          const [a, b] = [l[i - 1], l[i]]
          lines.push([u + a[1] * size, v + (width / 2 - a[0]) * size, u + b[1] * size, v + (width / 2 - b[0]) * size, w])
        }
    }
    for (let k = 1; k * 5 < n.len - 1.5; k++) write(k === 4 ? '3.5' : String(k > 3 ? k - 1 : k), k * 5 + 0.2, EDGE - 1.12, 0.62, 1.9)
    const word = (text, u) => {
      // along the ruler, for whoever stands beside it
      const { strokes, width } = layout(text)
      if (u + width * 0.7 > n.len - 2) return
      for (const l of strokes)
        for (let i = 1; i < l.length; i++) {
          const [a, b] = [l[i - 1], l[i]]
          lines.push([u + a[0] * 0.7, BACK + 0.2 + a[1] * 0.42, u + b[0] * 0.7, BACK + 0.2 + b[1] * 0.42, 1.3])
        }
    }
    for (let u = 7; u < n.len; u += 48) word('MORE OR LESS STRAIGHT', u)
    return { G, rows, lines }
  }
  frame(t, notes, _, warm) {
    for (const r of this.pool) r.busy = false
    for (const n of notes) {
      const off = n.off && t >= n.off ? t - n.off : t > n.end - 1.2 ? t - n.end + 1.2 : 0
      if (n.what !== 'use' || off > 0.42) continue
      const r = this._take(n),
        age = t - n.t,
        still = age > SLAP + 0.1 && !off
      r.busy = true
      if (still && r.still) {
        r.L.show(true)
        continue
      }
      r.still = still
      this._lay(r, n, age, off)
    }
    for (const r of this.pool) if (!r.busy) r.L.show(false)
    if (warm && !this.pool.length) this._take({ x: 0, y: -500, z: 0, yaw: 0, len: 6 }).busy = false
  }
  _lay({ L, plan }, n, age, off) {
    const k = clamp(age / SLAP),
      gone = clamp(off / 0.36),
      // it falls over its far edge, bounces once, and at the end it is flipped up again and is gone
      tilt = k < 1 ? 1.75 * (1 - k * k) : Math.max(0, Math.sin((age - SLAP) * 31) * 0.1 * (age < SLAP + 0.1 ? 1 : 0)) + gone * gone * 1.9,
      sh = n.len * smooth(0, 0.75, k),
      from = n.len * gone * 0.15,
      ct = Math.cos(tilt),
      st = Math.sin(tilt),
      s = Math.sin(n.yaw),
      c = Math.cos(n.yaw),
      size = 1 - gone,
      at = (u, v, h) => {
        const f = u / ROW,
          i = Math.min(plan.rows - 1, Math.floor(f)),
          q = Math.min(1, f - i),
          w = v - BACK,
          g = lerp(lerp(plan.G[i][1], plan.G[i + 1][1], q), lerp(plan.G[i][0], plan.G[i + 1][0], q), (w * ct) / (EDGE - BACK)),
          d = BACK + (w * ct - h * st) * size
        return [n.x + s * u + c * d, g + 0.03 + (w * st + h * ct) * size, n.z + c * u - s * d]
      },
      face = [c * -st, ct, s * st],
      side = [c * ct, st, -s * ct]
    L.begin()
    if (gone < 1)
      for (let i = 0; i < plan.rows; i++) {
        const a = Math.max(from, i * ROW),
          b = Math.min(sh, (i + 1) * ROW, n.len)
        if (b - a < 0.05) continue
        const strip = EDGE - 0.2,
          q = (u0, u1, v0, v1, h) => [at(u0, v0, h), at(u1, v0, h), at(u1, v1, h), at(u0, v1, h)],
          l = (u0, u1, v0, v1) => [
            [v0, 0, u0],
            [v0, 0, u1],
            [v1, 0, u1],
            [v1, 0, u0]
          ]
        L.quad(...q(a, b, strip, BACK, THICK), face, 0xf0d79c, 0.44, l(a, b, strip, BACK))
        L.quad(...q(a, b, EDGE, strip, THICK), face, 0xc7ced8, 0.52, l(a, b, EDGE, strip))
        L.quad(at(a, EDGE, 0), at(b, EDGE, 0), at(b, EDGE, THICK), at(a, EDGE, THICK), side, 0xa9b2c0, 0.66, [
          [0, 0, a],
          [0, 0, b],
          [0, THICK, b],
          [0, THICK, a]
        ])
        const T = [i / plan.rows, (i + 1) / plan.rows],
          o = { over: 0.05, wob: 0.25, t0: T[0], t1: T[1], seed: 77 }
        L.line(at(a, EDGE, THICK), at(b, EDGE, THICK), 2.6, o)
        L.line(at(a, BACK, THICK), at(b, BACK, THICK), 2.2, { ...o, seed: 91 })
        L.line(at(a, strip, THICK), at(b, strip, THICK), 0.9, { ...o, seed: 23 })
      }
    if (!gone)
      for (const [u0, v0, u1, v1, w] of plan.lines) {
        if (Math.max(u0, u1) > sh) continue
        L.line(at(u0, v0, THICK + 0.012), at(u1, v1, THICK + 0.012), w, { over: 0.02, wob: 0.25 })
      }
    for (const u of [Math.max(from, 0), sh]) L.line(at(u, EDGE, THICK), at(u, BACK, THICK), 2.4, { over: 0.1 })
    L.end()
  }
  reset() {
    for (const r of this.pool) {
      r.n = null
      r.L.show(false)
    }
  }
  dispose() {
    for (const r of this.pool) r.L.dispose()
  }
}

/** The bottle that flies, the blots that stay, and the ink on the page of whoever drove through one. */
const DROPS = 7
export class InkDrawing {
  constructor(desk) {
    this.d = desk
    const g = (this.g = new THREE.BufferGeometry()),
      n = DROPS * 4,
      ix = []
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this.how = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
    for (let q = 0; q < DROPS; q++) ix.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3)
    g.setAttribute('position', this.pos)
    g.setAttribute('aH', this.how)
    g.setIndex(ix)
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { ...desk.page.u, uBlot: desk.decals.mat.uniforms.uBlot },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader:
        HEAD +
        'in vec4 position, aH; out vec4 vP; out vec4 vH; void main() { vP = position; vH = aH; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: HEAD + SPLASH + PAGE_BLOT
    })
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.scene = new THREE.Scene()
    this.scene.add(this.mesh)
    this.slips = Array(desk.T.people).fill(null)
  }
  frame(t, notes, _, warm) {
    const { decals, props } = this.d
    this.slips.fill(null)
    this.t = t
    this.warm = warm
    for (const n of notes) {
      if (n.what === 'slip') {
        if (this.d.T.person(n.to) && t - n.t < 2.6) this.slips[n.to] = n
        continue
      }
      if (n.what !== 'use') continue
      const f = clamp((t - n.t) / (n.land - n.t)),
        a = t - n.land
      if (a < 0) {
        const p = mix(n.from, [n.x, n.y + 0.4, n.z], f)
        props.put('bottle', p[0], p[1] + 12 * f * (1 - f), p[2], n.yaw + f * 3, -f * 9, f * 4, 1.25, clamp(f * 9))
      } else
        decals.put(
          BLOT,
          n.x,
          n.y,
          n.z,
          n.yaw,
          n.r / 0.6,
          (n.r * 1.35) / 0.6,
          1 - (1 - clamp(a / 0.34)) ** 3,
          1 - smooth(9, 14, a),
          (n.seed % 97) / 97
        )
    }
  }
  /** Drops on the sheet itself, mostly round the edge, so that one can still see where one is going. */
  _splat(n, age, cam) {
    const P = this.pos.array,
      H = this.how.array,
      wide = cam.aspect || 1.7,
      seed = n ? Math.round(n.t * 60) : 1
    for (let i = 0; i < DROPS; i++) {
      const h = (k) => hash2(seed + i * 13, k),
        turn = ((i + h(1) * 0.7) / DROPS) * 6.283,
        far = 0.62 + 0.34 * h(2),
        cx = Math.cos(turn) * far,
        cy = Math.sin(turn) * far * 0.9,
        late = i * 0.022,
        a = age - late,
        r = (0.17 + 0.25 * h(3) * h(3)) * (i % 3 ? 0.8 : 1.25),
        k = a <= 0 ? 0 : 1 - (1 - clamp(a / 0.12)) ** 3,
        run = Math.max(0, a - 0.15) * 0.05 * (0.4 + h(4)) // it runs down a little
      for (let q = 0; q < 4; q++) {
        const u = q === 1 || q === 2 ? 1 : -1,
          v = q > 1 ? 1 : -1,
          o = (i * 4 + q) * 4
        P[o] = cx + (u * r) / wide
        P[o + 1] = cy + v * r - (v < 0 ? run * 2.2 : run * 0.5)
        P[o + 2] = u
        P[o + 3] = v
        H[o] = h(5) * 40
        H[o + 1] = k
        H[o + 2] = 1 - smooth(1.2 + h(6) * 0.8, 2.4, a)
        H[o + 3] = 0
      }
    }
    this.pos.needsUpdate = this.how.needsUpdate = true
  }
  render(gl, cam, me) {
    const n = this.slips[me]
    if (!n && !this.warm) return
    this._splat(n, n ? this.t - n.t : 9, cam)
    gl.render(this.scene, cam)
  }
  dispose() {
    this.g.dispose()
    this.mat.dispose()
  }
}
const PAGE_BLOT = /* glsl */ `
in vec4 vP, vH;
out vec4 o;
uniform vec3 uBlot;
void main() {
  if (vH.y < .01) discard;
  float e = splash(vP.zw, vH.x, vH.y), w = fwidth(e) + 1e-4;
  vec4 n = texture(uNoise, vP.zw * .21 + vH.x), g = texture(uNoise, gl_FragCoord.xy / 256.);
  float a = smoothstep(w, -w, e), rim = smoothstep(-.12, -.015, e);
  a *= mix(smoothstep(0., .25, vH.z - n.r * .55 + rim * .25), 1., step(.99, vH.z)) * (.88 + .12 * g.g); // the paper drinks it, the middle first
  vec3 c = mix(uBlot, vec3(.80, .87, 1.), smoothstep(.66, .74, n.r * .7 + n.a * .3) * (1. - rim) * vH.z * .32);
  if (a < .01) discard;
  o = vec4(c, a * .94);
}
`

/** A strip of painters' tape between two cars. The roll flies ahead and lays it out, sticks, and winds it up again: that is what pulls. When it lets go the strip snaps back. */
const BITS = 14,
  HALF = 0.25 // of its width
export class TapeDrawing {
  constructor(desk) {
    this.d = desk
    const { medium, accents } = desk.page.theme,
      blue = medium === 2
    this.L = new Loose(desk.page, 120, 320, { order: 1.75, tint: blue })
    this.color = tapeColor(desk.page)
    // on a blueprint everything has white lines, and nobody would find a strip among them: there it gets the warmest of the coloured pencils
    const warmth = (c) => Math.min(c >> 16, (c >> 8) & 255) - (c & 255)
    this.pen = blue && accents ? [1, 2, 3, 4].reduce((a, b) => (warmth(accents[b]) > warmth(accents[a]) ? b : a)) : 0
  }
  frame(t, notes, _, warm) {
    const L = this.L
    L.begin()
    for (const n of notes) {
      if (n.what !== 'use') continue
      const off = n.off && t >= n.off ? t - n.off : 0
      if (off > 0.9 || t > n.end) continue
      this._strip(n, t, off)
    }
    if (warm && !L.n) L.blank()
    L.end()
  }
  _strip(n, t, off) {
    const { S, props } = this.d,
      L = this.L,
      me = S.v[n.by],
      k = clamp((t - n.t) / (n.stick - n.t)),
      a = on(me, 0.6, 0, this.d.bulk(n.by)[1] + 0.12), // from the roof, or whoever drives behind his own car would never see it
      other = n.to < 0 ? null : S.v[n.to],
      tail = other && this.d.bulk(n.to)[0],
      b = other ? on(other, -tail - 0.22, 0, 1) : [n.x, n.y + 0.5, n.z],
      hub = mix(a, b, k)
    hub[1] += Math.sin(k * Math.PI) * 1.5
    // the roll shows its side as well as its back, or it would be a box
    const wind = t < n.from ? (t - n.t) * 16 * (1 - 0.8 * k) : -(t - n.from) * 15,
      gone = smooth(0.35, 0.9, off)
    props.put(
      'roll',
      hub[0],
      hub[1] - Math.min(b[1] - 0.45, off * off * 5),
      hub[2],
      (other || me).yaw + 0.85 * (n.side || 1),
      wind,
      Math.PI / 2,
      1,
      (0.4 + 0.6 * k) * (1 - gone)
    )
    if (other && t >= n.stick) this._stuck(other, tail)
    // let go at one end: the strip flies back to whoever threw it, or on to the page
    const top = [hub[0], hub[1] + 0.48, hub[2]],
      back = smooth(0, 0.32, off),
      from = other ? a : mix(a, top, back),
      to = other ? mix(top, a, back * 0.85) : top,
      l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]),
      pull = t > n.from && !off ? 1 : 0,
      size = 1 - smooth(0.3, 0.6, off),
      P = []
    if (l < 0.3 || size <= 0) return
    for (let i = 0; i <= BITS; i++) {
      const u = i / BITS,
        p = mix(from, to, u),
        arch = Math.sin(u * Math.PI),
        hang = off ? off * off * 9 : (1 - pull) * Math.min(0.9, l * 0.04) * k - (1 - k) * 0.8
      p[1] += Math.sin(t * 38 + u * 9) * arch * (off ? 0.3 : 0.05) - arch * hang
      p[1] = Math.max(p[1], S.ground.at(p[0], p[2], p[1] + 1, -1, _g).flat + 0.06)
      P.push(p)
    }
    const eye = S.cam.position,
      color = this.pen,
      shine = ((t * 1.7) % 1.6) - 0.3,
      E = P.map((p, i) => {
        // it turns its broad side to whoever is looking, more or less, and twists a little in between. Where it comes close to the eye it lies flat and gets narrow, or one would see nothing else
        const u = i / BITS,
          arch = Math.sin(u * Math.PI),
          near = Math.hypot(eye.x - p[0], eye.y - p[1], eye.z - p[2]),
          far = smooth(4.5, 8, near),
          tw = Math.sin(u * 5 - t * (off ? 24 : 5)) * arch * (off ? 0.8 : 0.42 - 0.2 * pull) * far,
          q = HALF * size * (1 - 0.24 * arch * pull) * smooth(1, 6.5, near)
        _w.fromArray(P[Math.min(BITS, i + 1)]).sub(_v.fromArray(P[Math.max(0, i - 1)]))
        _w.normalize()
        _u.set((eye.x - p[0]) * far, lerp(5, eye.y - p[1], far), (eye.z - p[2]) * far)
          .cross(_w)
          .normalize()
        _v.copy(_w).cross(_u)
        _u.multiplyScalar(Math.cos(tw)).addScaledVector(_v, Math.sin(tw))
        return [
          [p[0] + _u.x * q, p[1] + _u.y * q, p[2] + _u.z * q],
          [p[0] - _u.x * q, p[1] - _u.y * q, p[2] - _u.z * q],
          u * l,
          0.46 + tw * 0.22 - 0.2 * Math.exp(-(((u - shine) * 7) ** 2))
        ]
      })
    for (let i = 0; i < BITS; i++) {
      const [A, B, u, tone] = E[i],
        [C, D, v] = E[i + 1],
        o = { over: 0, wob: 0.35, t0: i / BITS, t1: (i + 1) / BITS, color }
      L.quad(A, B, D, C, [0, 1, 0], this.color, tone, [
        [HALF, 0, u],
        [-HALF, 0, u],
        [-HALF, 0, v],
        [HALF, 0, v]
      ])
      L.line(A, C, 1.8, { ...o, seed: 41 })
      L.line(B, D, 1.8, { ...o, seed: 57 })
      // creases, from the edge inwards, all of them slanting the way it is pulled
      if (i % 2) L.line(A, mix(C, D, 0.45), 0.7 + 0.5 * pull, { over: 0, color })
      else L.line(B, mix(D, C, 0.35), 0.7 + 0.5 * pull, { over: 0, color })
    }
    L.line(E[0][0], E[0][1], 1.8, { over: 0.02, color })
  }
  /** The piece across the tail that holds the roll: cut with a toothed blade at both ends, and a little crooked. */
  _stuck(v, tail) {
    const L = this.L,
      q = (x, y) => on(v, -tail - 0.04 - (y - 0.8) * 0.1, x, y),
      m = [-Math.sin(v.yaw), 0.1, -Math.cos(v.yaw)],
      TEETH = 4,
      edge = (s) =>
        Array.from({ length: TEETH * 2 + 1 }, (_, i) => {
          const y = i / (TEETH * 2)
          return [s * (0.78 + (i % 2) * 0.09), 0.58 + 0.42 * y + s * 0.03]
        }),
      l = edge(1),
      r = edge(-1)
    for (let i = 0; i < TEETH * 2; i++) L.quad(q(...l[i]), q(...r[i]), q(...r[i + 1]), q(...l[i + 1]), m, this.color, 0.42)
    for (const e of [l, r])
      L.path(
        e.map((p) => q(...p)),
        1.5,
        { over: 0, wob: 0.2, color: this.pen }
      )
    for (const i of [0, TEETH * 2]) L.line(q(...l[i]), q(...r[i]), 1.8, { color: this.pen })
  }
  dispose() {
    this.L.dispose()
  }
}
const _u = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3()
const _g = {}
