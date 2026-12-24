import * as THREE from 'three'
import { heroOf } from '../car/pencil.js'
import { clamp, hashStr, smooth, wrapPi } from '../core/math.js'
import { HEAD } from '../ink/glsl.js'
import { INK_LINES_FS, INK_LINES_VS } from '../ink/glsl3.js'

/**
 * Tracing paper: your best lap on this sheet drives with you, the same car in pen lines on a slightly milky, see-through body. You cannot hit it, it makes no smoke, and it fades when you drive through it.
 * Two laps are kept per sheet, both small: the best from a standing start (you race it on your first lap) and the best flying one (every lap after that). Whichever you beat is replaced at once.
 * Where it is depends only on the clock and on when the lap began, so UNDO and the flip-book need nothing extra.
 *
 * For the interface: every sixth of a lap the event 'split' { d, best, k, of: 6, t }: d seconds behind your best (negative: ahead), best: is this quicker than it was then? k = 6 is the finish line. There is no 'split' until there is a lap to compare with.
 *   session.ghost.best     seconds of the lap you are driving against, or null
 *   session.ghost.guest    somebody else's lap that came in a link (post.js), or null: { t, who, flying, colour, ... }. Then that is the one you drive against, all the time; your own best laps are kept as always.
 *                          Before a flying lap of theirs, your first one is a lap behind them: they go ahead at your pace and show the way. From the second on it counts
 *   and the event 'beaten' { who, by }     by: seconds you were quicker than the guest, each time you are
 */
const SIX = 6,
  ROW = 11,
  KEY = 'loose-lines-trace-',
  MOST = 2000 // bytes per moment: x y z heading in two each, pitch roll steering in one; at most so many moments, so that both laps fit in 60 kB
/** Where the laps of a sheet are kept: apart for every weather, or nobody would ever beat the dry ones in the snow. */
const place = (id, mood) => KEY + id + (mood ? ':' + mood : '')
/** What is kept of a sheet: { first, flying }, as Lap.pack() made them. In private mode, or if it is nonsense: nothing. */
export function kept(id, mood) {
  try {
    return JSON.parse(localStorage.getItem(place(id, mood))) || {}
  } catch {
    return {}
  }
}
export const curve = (a, b, c, d, u) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))

/** One lap, thirty moments a second, fifteen when it is a long one. */
export class Lap {
  constructor(o) {
    Object.assign(this, o)
    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.length)
    this.n = this.bytes.length / ROW
  }
  /** Cut a lap out of the tape: from second a to second b on the session's clock. */
  static from(tape, a, b, splits, road) {
    const S = tape.S,
      D = S.data,
      i0 = Math.max(tape.first, Math.ceil((a - tape.t0) * 30 - 1e-3)),
      i1 = Math.min(tape.n, Math.floor((b - tape.t0) * 30 + 1e-3)),
      every = Math.ceil((i1 - i0) / MOST),
      n = Math.floor((i1 - i0) / every) + 1,
      o = [{}]
    if (n < 60) return null
    return Lap.write(
      D,
      n,
      (i) => {
        tape.view((i0 + i * every) / 30, o, 1)
        return o[0]
      },
      {
        t: b - a,
        off: i0 / 30 - (a - tape.t0),
        rate: 30 / every,
        s: splits.slice(0, SIX),
        air: S.tools.flights(a, b),
        car: S.hero.car.id,
        road
      }
    )
  }
  /** A lap of n moments on the sheet D. at(i): where the car is at moment i. more: everything else there is to know about it. */
  static write(D, n, at, more) {
    const K = Lap.scale(D),
      bytes = new Uint8Array(n * ROW),
      v = new DataView(bytes.buffer)
    for (let i = 0; i < n; i++) {
      const p = at(i),
        q = i * ROW
      v.setUint16(q, clamp((p.x - D.x0) * K, 0, 65535), true)
      v.setInt16(q + 2, clamp(p.y * 100, -32767, 32767), true)
      v.setUint16(q + 4, clamp((p.z - D.z0) * K, 0, 65535), true)
      v.setInt16(q + 6, wrapPi(p.yaw) * 10430, true)
      v.setInt8(q + 8, clamp(p.pitch * 160, -127, 127))
      v.setInt8(q + 9, clamp(p.roll * 160, -127, 127))
      v.setInt8(q + 10, clamp(p.wheelA * 180, -127, 127))
    }
    return new Lap({ ...more, bytes, x0: D.x0, z0: D.z0, k: K })
  }
  static scale(D) {
    return 65535 / (Math.max(D.nx, D.nz) * 64)
  }
  /** The road it was driven on. A sheet that has been redrawn makes old laps worthless. */
  static roadOf(S) {
    return hashStr([S.L.toFixed(1), S.start, S.data.x0, S.data.z0, S.road.x[40]?.toFixed(1), S.road.z[S.road.n >> 1]?.toFixed(1)].join())
  }
  pack() {
    let s = ''
    for (let i = 0; i < this.bytes.length; i += 4096) s += String.fromCharCode.apply(null, this.bytes.subarray(i, i + 4096))
    return {
      t: +this.t.toFixed(4),
      off: +this.off.toFixed(4),
      rate: this.rate,
      s: this.s.map((x) => +x.toFixed(3)),
      air: this.air,
      car: this.car,
      road: this.road,
      q: btoa(s)
    }
  }
  static unpack(o, S) {
    if (!o || o.road !== Lap.roadOf(S) || !o.q || !(o.t > 0)) return null
    const s = atob(o.q),
      bytes = new Uint8Array(s.length)
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i)
    if (bytes.length % ROW || bytes.length < ROW * 60) return null
    return new Lap({ ...o, q: null, bytes, x0: S.data.x0, z0: S.data.z0, k: Lap.scale(S.data) })
  }
  /** The car t seconds into the lap. */
  at(t, o) {
    const v = this.view,
      f = clamp((t - this.off) * this.rate, 0, this.n - 1),
      i = Math.min(this.n - 2, Math.floor(f)),
      u = f - i,
      a = Math.max(0, i - 1) * ROW,
      b = i * ROW,
      c = (i + 1) * ROW,
      d = Math.min(this.n - 1, i + 2) * ROW,
      far =
        (Math.hypot(v.getUint16(c, true) - v.getUint16(b, true), v.getUint16(c + 4, true) - v.getUint16(b + 4, true)) / this.k) *
          this.rate >
        120,
      U = far ? 0 : u,
      Y = v.getInt16(b + 6, true) / 10430,
      y = (p) => wrapPi(v.getInt16(p + 6, true) / 10430 - Y)
    o.x = curve(v.getUint16(a, true), v.getUint16(b, true), v.getUint16(c, true), v.getUint16(d, true), U) / this.k + this.x0
    o.y = curve(v.getInt16(a + 2, true), v.getInt16(b + 2, true), v.getInt16(c + 2, true), v.getInt16(d + 2, true), U) / 100
    o.z =
      curve(v.getUint16(a + 4, true), v.getUint16(b + 4, true), v.getUint16(c + 4, true), v.getUint16(d + 4, true), U) / this.k + this.z0
    o.yaw = Y + curve(y(a), 0, y(c), y(d), U)
    o.pitch = curve(v.getInt8(a + 8), v.getInt8(b + 8), v.getInt8(c + 8), v.getInt8(d + 8), U) / 160
    o.roll = curve(v.getInt8(a + 9), v.getInt8(b + 9), v.getInt8(c + 9), v.getInt8(d + 9), U) / 160
    o.wheelA = (v.getInt8(b + 10) + (v.getInt8(c + 10) - v.getInt8(b + 10)) * U) / 180
    o.gone = this._gone(i) + (this._gone(i + 1) - this._gone(i)) * U
    return o
  }
  /** Metres driven up to moment i: the wheels turn by it. */
  _gone(i) {
    if (!this.dist) {
      const v = this.view,
        D = (this.dist = new Float32Array(this.n))
      for (let j = 1; j < this.n; j++) {
        const a = (j - 1) * ROW,
          b = j * ROW,
          d = Math.hypot(v.getUint16(b, true) - v.getUint16(a, true), v.getUint16(b + 4, true) - v.getUint16(a + 4, true)) / this.k
        D[j] = D[j - 1] + (d * this.rate > 120 ? 0 : d)
      }
    }
    return this.dist[i]
  }
}

export class Ghost {
  /** guest: makes the lap of somebody else out of the session, if one has come (post.js). */
  constructor(S, guest = null) {
    this.S = S
    this.road = Lap.roadOf(S)
    this.guest = guest?.(S) ?? null
    this.half = null // when the first lap was well under way
    this.first = this.flying = null
    this.laps = []
    this.splits = []
    this.k = 0
    this.p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, wheelA: 0, gone: 0 }
    this.alpha = 0
    const old = kept(S.map.id, S.map.mood?.id)
    try {
      this.first = Lap.unpack(old.first, S)
      this.flying = Lap.unpack(old.flying, S)
    } catch {
      /* nonsense: start with a clean sheet */
    }
  }
  /** A guest who drove another car is drawn as that car. Only its shapes are needed. */
  async ready() {
    const { hero, page } = this.S,
      car = this.guest?.car
    if (!car || car.id === hero.car.id) return
    const like = heroOf(page, car)
    await like.load()
    this.like = { root: like.root, hulls: like.hulls, wheelNodes: like.wheelNodes }
    like.dispose()
  }
  /** As soon as the car is there, behind the loading cover: then its shaders are translated together with those of the sheet. */
  begin() {
    if (!this.scene) this._trace()
  }
  /** The lap to beat, for lap number n. */
  against(n) {
    if (this.guest) return this.guest
    return n < 2 ? this.first || this.flying : this.flying || this.first
  }
  get best() {
    const l = this.laps[this.laps.length - 1]?.lap
    return l ? l.t : null
  }
  // ---- the lap being driven
  /** Everything the session tells the world goes past here first. */
  note(e, d) {
    const S = this.S
    if (e === 'go') {
      this.laps.length = 0
      this.half = null
      this._begin(1)
    } else if (e === 'lap') this._end(d.time)
    else if (e === 'finish' && S.mode === 'trace') this._end(S.times[S.times.length - 1])
    else if (e === 'undone') {
      const L = this.laps
      if (this.half > S.time) this.half = null
      while (L.length > 1 && L[L.length - 1].t0 > S.time + 1e-6) {
        L.pop()
        const q = L[L.length - 1]
        if (q.was) {
          ;[this.first, this.flying] = q.was
          q.was = null
          this._save()
        }
        this.splits = q.splits
      }
      this.splits.length = Math.min(this.splits.length, (this.k = clamp(Math.floor((this._into() * SIX) / S.L), 0, SIX - 1)))
    }
  }
  _into() {
    const S = this.S
    return S.car.prog - (S.lap - 1) * S.L
  }
  _begin(n) {
    const S = this.S
    this.k = 0
    this.splits = []
    this.laps.push({ t0: S.time, n, lap: this.against(n), leads: n < 2 && !!this.guest?.flying, splits: this.splits })
  }
  _end(time) {
    const S = this.S,
      now = this.laps[this.laps.length - 1]
    if (!now) return
    this._split(SIX, time)
    if (this.guest && !now.leads && time < this.guest.t) S.emit('beaten', { who: this.guest.who, by: this.guest.t - time })
    const n = now.n,
      was = n < 2 ? this.first : this.flying
    if (this.splits.length === SIX && S.tape && (!was || time < was.t)) {
      const lap = Lap.from(S.tape, now.t0, now.t0 + time, this.splits, this.road)
      if (lap) {
        now.was = [this.first, this.flying]
        if (n < 2) this.first = lap
        else this.flying = lap
        this._save()
      }
    }
    if (!S.done) this._begin(n + 1)
  }
  /** After every step of the physics. */
  step() {
    const S = this.S,
      x = this._into()
    if (this.half === null && x > S.L * 0.3) this.half = S.time
    while (this.k < SIX - 1 && x >= ((this.k + 1) * S.L) / SIX) this._split(++this.k, S.lapT)
  }
  _split(k, t) {
    const S = this.S,
      now = this.laps[this.laps.length - 1],
      r = now?.leads ? null : now?.lap
    if (this.splits.length === k - 1) this.splits.push(t)
    if (r && r.s[k - 1] > 0) S.emit('split', { d: t - r.s[k - 1], best: t < r.s[k - 1], k, of: SIX, t })
  }
  _save() {
    try {
      localStorage.setItem(
        place(this.S.map.id, this.S.map.mood?.id),
        JSON.stringify({ first: this.first?.pack(), flying: this.flying?.pack() })
      )
    } catch {
      /* no room: it lives until the page is closed */
    }
  }

  // ---- the drawing
  /** Trace the hero: the same shapes and pen lines, on other paper. */
  _trace() {
    const S = this.S,
      H = this.like || S.hero,
      T = S.page.theme,
      night = T.medium === 2,
      C3 = (r, g, b) => new THREE.Vector3(r, g, b),
      P = S.page.u.uPaper.value,
      I = S.page.u.uInk.value,
      his = this.guest?.colour, // a guest has a pencil in the colour of their car
      u = (this.u = {
        ...S.hero.u,
        uGhost: { value: 1 },
        uInkC: { value: night ? C3(1.45, 1.8, 1.65) : C3(I.x * 1.5 + 0.03, I.y * 1.5 + 0.03, I.z * 1.5 + 0.06) },
        uPencil: {
          value: his ? C3(...[16, 8, 0].map((b) => ((his >> b) & 255) / 255)) : night ? C3(0.56, 0.97, 0.8) : C3(0.14, 0.28, 0.62)
        },
        uMilk: {
          value: night
            ? new THREE.Vector4(0.52, 0.72, 0.92, 0.31)
            : new THREE.Vector4(P.x * 0.4 + 0.6, P.y * 0.4 + 0.6, P.z * 0.35 + 0.65, 0.58)
        }
      }),
      raw = (o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, ...o })
    this.mats = {
      deep: raw({ vertexShader: BODY_VS, fragmentShader: DEEP_FS, colorWrite: false, side: THREE.DoubleSide }),
      body: raw({
        vertexShader: BODY_VS,
        fragmentShader: BODY_FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        defines: { NIGHT: night ? 1 : 0 }
      }),
      edge: raw({
        vertexShader: EDGE_VS,
        fragmentShader: EDGE_FS,
        defines: { WIDE: night ? '1.5' : '2.1' },
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide
      }),
      line: raw({
        vertexShader: night ? INK_LINES_VS : LINE_VS,
        fragmentShader: INK_LINES_FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
      under: raw({
        vertexShader: LINE_VS,
        fragmentShader: INK_LINES_FS.replace('a * .82 * uGhost', 'a * .16 * uGhost'),
        transparent: true,
        depthWrite: false,
        depthFunc: THREE.GreaterDepth,
        side: THREE.DoubleSide
      })
    }
    const root = (this.root = H.root.clone(true)),
      twin = new Map(),
      pair = (a, b) => {
        twin.set(a, b)
        a.children.forEach((c, i) => pair(c, b.children[i]))
      }
    pair(H.root, root)
    this.scene = new THREE.Scene()
    this.scene.add(root)
    root.visible = true
    const add = [],
      drop = []
    root.traverse((m) => {
      if (!m.isMesh) return
      m.frustumCulled = false
      if (m.userData.line) {
        m.material = this.mats.line
        m.renderOrder = 4
        m.layers.set(1)
        add.push([m, this.mats.under, 3])
      } else if (SHELL.has(m.userData.kind)) {
        m.material = this.mats.body
        m.renderOrder = 2
      } else drop.push(m)
    })
    for (const m of drop) m.removeFromParent()
    for (const [m, mat, o] of add) {
      const k = new THREE.Mesh(m.geometry, mat)
      k.frustumCulled = false
      k.renderOrder = o
      k.layers.set(1)
      m.add(k)
    }
    for (const h of H.hulls) {
      const m = twin.get(h.userData.src)
      if (!m?.parent) continue
      const e = new THREE.Mesh(h.geometry, this.mats.edge)
      e.frustumCulled = false
      e.renderOrder = 1
      e.layers.set(1)
      m.add(e)
    }
    this.wheels = H.wheelNodes.map((w) => ({ hub: twin.get(w.hub), spin: twin.get(w.spin), front: w.front, r: w.r }))
    this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      S.page.make(SHADE_VS, SHADE_FS, {
        state: {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.DstColorFactor,
          blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -8
        }
      })
    )
    this.shade.frustumCulled = false
    this.shade.matrixAutoUpdate = false
    this.shade.renderOrder = 4.4
    this.shade.visible = false
    S.page.scene.add(this.shade)
  }
  /** On the first lap a guest who came flying goes ahead, as far as one sees at your pace, and shows the way: where they are does not depend on the clock, but on where you are. At the end of the lap you are side by side. Returns which second of their lap that is. */
  _leads(G, v, time) {
    const { road, start, L } = this.S,
      q = road.nearest(v.x, v.z, -1, _q, v.y)
    let into = ((((q.s - start + L / 2) % L) + L) % L) - L / 2
    if (into < 0 && this.half !== null && time >= this.half) into += L
    const x = into + Math.min(14 + 0.5 * (v.speed || 0), (L - into) * 0.35),
      D = G.done
    let a = 0,
      b = D.length - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      D[m] > x ? (b = m) : (a = m)
    }
    return (a + clamp((x - D[a]) / (D[b] - D[a] || 1))) / G.rate
  }
  /** Before the page is drawn: where is it now, and how much of it can be seen? v: the player's car as drawn. */
  place(time, v, cam) {
    const L = this.laps
    let l = null
    for (let i = L.length - 1; i >= 0; i--)
      if (L[i].t0 <= time + 1e-6) {
        l = L[i]
        break
      }
    const G = l?.lap
    this.alpha = 0
    this.S.tools.traced(null)
    if (this.shade) this.shade.visible = false
    if (!this.S.hero.ready) return
    if (!this.shown) {
      this.shown = true
      this.begin()
      this._lay({ ...this.p, x: v.x, y: v.y, z: v.z, yaw: v.yaw }, 0.012, false)
      return
    } // the very first picture is made behind the loading cover: there it is drawn for the first time, and not in the first corner
    if (!G) return
    const on = this.guest?.flying ? this.guest : this.flying // after the line it goes on
    let t = time - l.t0,
      way = G
    this.alpha = 1
    if (l.leads) t = this._leads(G, v, time)
    else if (t > G.t + 2.6) this.alpha = 0
    else {
      this.alpha = 1 - smooth(G.t + 0.6, G.t + 2.5, t)
      if (t > G.t) {
        if (on) way = on
        t = on ? t - G.t : G.t
      }
    }
    if (!this.alpha) return
    const p = way.at(t, this.p)
    this.alpha *=
      smooth(2.0, 6.5, Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z)) *
      smooth(2.2, 5, Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z))
    if (this.alpha < 0.01) return
    if (this.S.tools.traced(p, t, way.air, this.alpha)) {
      this.alpha = 0 // here it flew: a paper plane, on tracing paper
      return
    }
    this._lay(
      p,
      this.alpha,
      Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < Math.hypot(v.x - cam.position.x, v.z - cam.position.z)
    )
  }
  _lay(p, alpha, near) {
    this.alpha = alpha
    this.near = near
    const e = this.root
    e.position.set(p.x, p.y, p.z)
    e.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
    for (const w of this.wheels) {
      w.spin.rotation.x = (p.gone / w.r) % 6.283185
      if (w.front) w.hub.rotation.y = p.wheelA
    }
    this.u.uGhost.value = alpha
    const m = this.shade.matrix
    m.makeRotationFromEuler(_e.set(p.pitch, p.yaw, p.roll, 'YXZ'))
    m.scale(_v.set(1, alpha, 1))
    m.setPosition(p.x, p.y + 0.03, p.z)
    this.shade.matrixWorld.copy(m)
    this.shade.visible = true
  }
  /** Laid over the finished picture: behind the real car (before it is drawn) or in front of it (after). */
  render(gl, cam, near) {
    if (this.alpha < 0.01 || near !== this.near) return
    const s = this.scene,
      k = cam.layers.mask
    gl.getDrawingBufferSize(this.u.uView.value)
    gl.clearDepth()
    s.overrideMaterial = this.mats.deep
    cam.layers.set(0)
    gl.render(s, cam)
    s.overrideMaterial = null
    cam.layers.enable(1)
    gl.render(s, cam)
    cam.layers.mask = k
    gl.clearDepth()
  }
  dispose() {
    if (!this.scene) return
    for (const k in this.mats) this.mats[k].dispose()
    this.S.page.scene.remove(this.shade)
    this.shade.geometry.dispose()
    this.shade.material.dispose()
  }
}
const _q = {},
  _e = new THREE.Euler(),
  _v = new THREE.Vector3(),
  SHELL = new Set([0, 1, 2, 4, 5, 7, 8, 9]) // what tracing paper shows of the car: paint, black parts, tyres, rims, lamps, glass
const LINE_VS = INK_LINES_VS.replace('clamp(5.2 / -p.z, .35, 2.2)', 'clamp(6.5 / -p.z, .62, 2.2)') // from afar its lines stay thicker than the real car's: they are all there is of it
const BODY_VS =
  HEAD +
  /* glsl */ `
in vec3 position, normal;
out vec3 vP, vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
// Behind whatever the page says is nearer, like the real car.
const HIDE = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uView;
uniform vec4 uCam;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void hide() {
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24) discard;
}
`
const DEEP_FS = HEAD + HIDE + 'out vec4 o; void main() { hide(); o = vec4(1.); }'
const BODY_FS =
  HEAD +
  HIDE +
  /* glsl */ `
in vec3 vP, vN;
out vec4 o;
uniform vec4 uMilk;
uniform float uGhost;
void main() {
  hide();
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (!gl_FrontFacing) n = -n;
  float turn = 1. - clamp(dot(n, v), 0., 1.), px = uView.y / 900.;
  vec2 q = gl_FragCoord.xy / px;
  float fib = texture(uNoise, q / 230.).b, g = texture(uNoise, q / 90.).g;
  float d = distance(cameraPosition, vP), a = uMilk.w * (1. + .35 * smoothstep(9., 26., d)) * (.80 + .45 * turn * turn + .30 * (fib - .5) + .12 * (g - .5)), dark = smoothstep(.25, -.75, dot(n, uSun)); // thicker where it turns away from you, and one can see its fibres
  float h = (q.x + q.y * 1.25 + (g - .5) * 1.5) / 7.5, ln = smoothstep(.20, .08, abs(fract(h) - .5)) * step(.34, texture(uNoise, vec2(floor(h) * .37, (q.x - q.y) / 420.)).r) * dark * smoothstep(19., 9., d); // a little pencil on the side away from the sun
  vec3 c = uMilk.rgb * (1. - .05 * dark);
#if NIGHT
  o = vec4(mix(c, vec3(.95), ln * .5), (a + ln * .10) * uGhost);
#else
  o = vec4(mix(c, vec3(.36, .36, .46), ln * .42), min(.93, a + ln * .12) * uGhost);
#endif
}
`
// The outline: the shape again, a little fatter, inside out. WIDE: how many pixels of a 720 high picture, whatever the distance and the lens.
const EDGE_VS =
  HEAD +
  'in vec3 position, normal; void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal); vec4 v = viewMatrix * w; w.xyz += n * clamp(WIDE / 360. * -v.z / projectionMatrix[1][1], .004, .16); gl_Position = projectionMatrix * viewMatrix * w; }'
const EDGE_FS =
  HEAD +
  HIDE +
  'out vec4 o; uniform vec3 uInkC; uniform float uGhost; uniform vec3 uPencil; void main() { hide(); o = vec4(uPencil, .92 * uGhost); }'
// Its shadow: a few pencil strokes, no colour. How strong is hidden in the height of the matrix, which a flat thing does not need.
const SHADE_VS =
  'in vec3 position; out vec2 q; out float k; void main() { q = position.xy * 2.; k = length(modelMatrix[1].xyz); vec2 s = -uSun.xz / uSun.y * .3; vec4 w = modelMatrix * vec4(position.x * 2.7, 0., position.y * 5.3, 1.); w.xz += s; gl_Position = projectionMatrix * viewMatrix * w; }'
const SHADE_FS =
  'in vec2 q; in float k; out vec4 o; void main() { vec2 p = abs(q); float n = texture(uNoise, q * .21).r, d = length(max(p - vec2(.5, .64), 0.) / vec2(.44, .32)) + (n - .5) * .3, a = smoothstep(.95, .55, d) * k; o = vec4(vec3(1.) - .10 * a, a * ruled(q * vec2(1.4, 2.8), .5, 9., .8, .8, .05) * (MEDIUM == 2 ? 0. : .5)); }'
