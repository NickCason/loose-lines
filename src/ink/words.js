import * as THREE from 'three'
import { clamp, hash2, hashStr } from '../core/math.js'
import { layout } from '../kit/letters.js'

/**
 * The noise of a crash, standing in the street as letters: cut out of card in three layers, white, ink and colour, a little bigger than is reasonable.
 * They jump up, stand there, fall over one after the other like dominoes, and lie on the road until somebody rubs them out. Drive into one and it flies.
 *
 * Everything is worked out from two lists (what was shouted, which letter was hit), so slow motion, UNDO and the flip-book need nothing extra.
 *   words.shout('SBAM', { x, y, z, yaw, size, color })      yaw: which way the front looks; size: height of a letter in metres; color: number of a coloured pencil of the theme
 *   words.crash(kind, id, …)                                 picks a noise for a material: map.noise = { stone: ['SBAM', …], wood: […], … }
 * A noise is a string, or a list of characters drawn as strokes ({ w, s: [[[x, y], …], …] } on a grid six high), for scripts that src/kit/letters.js does not know.
 */
const LIFE = 5.2,
  STAND = 1.25,
  MOST = 7,
  CAP = 14000,
  G = 15
export const NOISE = {
  stone: ['BOOM', 'KRUNCH', 'WHAM', 'KRAKK'],
  wood: ['KRAK', 'SNAP', 'CRUNCH', 'THWACK'],
  metal: ['CLANG', 'DONK', 'SPANG', 'KLONK'],
  glass: ['KRSSH', 'TINKLE', 'KLIRR'],
  paper: ['RRRIP', 'FLAP'],
  cloth: ['FWUMP', 'FLOP'],
  foliage: ['FWOOSH', 'RUSTLE', 'SWISH'],
  fruit: ['SPLUT', 'SQUISH'],
  water: ['SPLOSH', 'PLOP'],
  bell: ['DOOONG', 'BONNNG'],
  car: ['BONK', 'BIFF']
}
/** Strokes of every letter: [{ x: middle, w: half width, s: strokes round that middle }], one unit high. */
const letters = (text) => {
  let x = 0
  const out = []
  for (const ch of Array.isArray(text) ? text : [...text]) {
    const g = typeof ch === 'string' ? layout(ch) : { width: ch.w / 6, strokes: ch.s.map((s) => s.map(([a, b]) => [a / 6, b / 6])) },
      w = g.width / 2
    if (g.strokes.length) out.push({ x: x + w, w, s: g.strokes.map((s) => s.map(([a, b]) => [a - w, b])) })
    x += g.width + 0.27
  }
  for (const l of out) l.x -= (x - 0.27) / 2
  return out
}
/** A fat stroke as a flat strip with round ends, into P: x y layer letter. */
function strip(P, I, line, w, layer, letter) {
  const n = line.length,
    put = (x, y) => P.push(x, y, layer, letter) / 4 - 1
  let l0 = -1,
    r0 = -1
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(n - 1, i + 1)],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (-(b[1] - a[1]) / d) * w,
      ny = ((b[0] - a[0]) / d) * w,
      l = put(line[i][0] + nx, line[i][1] + ny),
      r = put(line[i][0] - nx, line[i][1] - ny)
    if (i) I.push(l0, r0, l, l, r0, r)
    l0 = l
    r0 = r
  }
  for (const e of [line[0], line[n - 1]]) {
    const c = put(e[0], e[1]),
      f = put(e[0] + w, e[1])
    let p = f
    for (let k = 1; k <= 8; k++) {
      const a = (k / 8) * Math.PI * 2,
        q = k === 8 ? f : put(e[0] + Math.cos(a) * w, e[1] + Math.sin(a) * w)
      I.push(c, p, q)
      p = q
    }
  }
}

export class Words {
  constructor(page, noise = {}) {
    this.page = page
    this.noise = { ...NOISE, ...noise }
    this.log = [] // { t, text, x, y, z, yaw, size, color, seed }
    this.hits = [] // { t, word, letter, vx, vy, vz }
    this.shapes = new Map()
    const g = (this.g = new THREE.BufferGeometry())
    this.pos = new THREE.BufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.kind = new THREE.BufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this.index = new THREE.BufferAttribute(new Uint16Array(CAP * 3), 1).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    g.setAttribute('aK', this.kind)
    g.setIndex(this.index)
    this.mat = page.make(VS, FS, { state: { side: THREE.DoubleSide, blending: THREE.NoBlending } })
    page.ink?.words?.(this.mat, page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 9
    this.mesh.visible = false
    page.scene.add(this.mesh)
  }
  shout(text, { t, x, y, z, yaw = 0, size = 2, color = 1 }) {
    this.log.push({ t, text, x, y, z, yaw, size, color, seed: hashStr(String(text) + Math.round(x * 7)) % 997 })
    if (this.log.length > 400) this.log.shift()
  }
  /** Something broke. Not everything has to be loud: small things, and things that break while another word is going up, keep quiet. */
  crash(kind, id, o) {
    const last = this.log[this.log.length - 1],
      list = this.noise[kind]
    if (!list || (last && o.t - last.t < 0.55)) return
    this.shout(list[Math.floor(hash2(id, 17) * list.length)], { ...o, color: [1, 3, 2, 7][Math.floor(hash2(id, 5) * 4)] })
  }
  _shape(w) {
    const key = JSON.stringify(w.text)
    let s = this.shapes.get(key)
    if (!s) {
      const L = letters(w.text),
        P = [],
        I = []
      L.forEach((l, i) => {
        for (const [layer, fat] of [
          [0, 0.25],
          [1, 0.185],
          [2, 0.125]
        ])
          for (const line of l.s) strip(P, I, line.length > 1 ? line : [line[0], [line[0][0] + 0.01, line[0][1]]], fat, layer, i)
      })
      this.shapes.set(key, (s = { L, P, I }))
      if (this.shapes.size > 40) this.shapes.delete(this.shapes.keys().next().value)
    }
    return s
  }
  /** Where letter i of word w is at time t: middle of its foot, scale, and how it is turned (its own x, y and z axis). Returns false when it is gone. */
  _pose(w, i, l, t, o) {
    const a = t - w.t,
      late = a - i * 0.028,
      grow = clamp(late / 0.16),
      k = grow - 1,
      s = w.size * (0.82 + 0.36 * hash2(w.seed, i)) * (1 + 2.7 * k * k * k + 1.7 * k * k) * clamp((LIFE - a) / 0.35)
    if (late <= 0 || s <= 0.01) return false
    const c = Math.cos(w.yaw),
      n = Math.sin(w.yaw),
      wob = (hash2(i, w.seed) - 0.5) * 0.34,
      hit = this.hits.find((h) => h.word === w && h.letter === i && h.t <= t)
    let x = w.x + c * l.x * w.size,
      y = w.y + (hash2(i + 9, w.seed) - 0.5) * 0.18 * w.size,
      z = w.z - n * l.x * w.size,
      lean = 0,
      roll = wob,
      yaw = w.yaw
    if (hit) {
      const b = t - hit.t,
        end = (hit.vy + Math.sqrt(hit.vy * hit.vy + 2 * G * 0.3)) / G,
        f = Math.min(b, end) + (1 - Math.exp(-Math.max(0, b - end) * 4)) * 0.16
      x += hit.vx * f
      z += hit.vz * f
      y = b < end ? y + hit.vy * b - 0.5 * G * b * b : w.y + 0.06
      lean = b < end ? (b / end) * (Math.PI * 2.5) : Math.PI / 2
      roll += Math.min(b, end) * 5 * (hash2(i, 3) - 0.5)
      yaw += Math.min(b, end) * 3 * (hash2(i, 4) - 0.5)
    } else {
      const b = a - STAND - i * 0.07
      if (b > 0) {
        const fall = Math.min(Math.PI / 2, 4.2 * b * b),
          rest = b - 0.61
        lean = -(rest > 0 ? Math.PI / 2 - Math.abs(Math.sin(rest * 13)) * 0.16 * Math.exp(-rest * 7) : fall)
      }
    }
    // roll in its own plane, lean about its foot, then turn to face the street
    const cr = Math.cos(roll),
      sr = Math.sin(roll),
      cl = Math.cos(lean),
      sl = Math.sin(lean),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    o.x = x
    o.y = y
    o.z = z
    o.s = s
    o.X = [cr * cy + sr * sl * sy, sr * cl, -cr * sy + sr * sl * cy]
    o.Y = [-sr * cy + cr * sl * sy, cr * cl, sr * sy + cr * sl * cy]
    o.Z = [cl * sy, -sl, cl * cy]
    return true
  }
  /** Between physics steps: letters are card, and cars are not. */
  step(t, cars) {
    for (let q = this.log.length - 1; q >= 0 && t - this.log[q].t < LIFE; q--) {
      const w = this.log[q]
      if (t < w.t + 0.05) continue
      const L = this._shape(w).L
      for (const c of cars) {
        if (Math.abs(c.x - w.x) > 14 || Math.abs(c.z - w.z) > 14 || c.speed < 4) continue
        for (let i = 0; i < L.length; i++) {
          if (!this._pose(w, i, L[i], t, _o) || Math.hypot(c.x - _o.x, c.z - _o.z) > 1.3 + L[i].w * w.size || c.y > _o.y + w.size) continue
          if (this.hits.some((h) => h.word === w && h.letter === i)) continue
          this.hits.push({
            t,
            word: w,
            letter: i,
            vx: c.vx * 0.8 + (hash2(i, 1) - 0.5) * 5,
            vy: 4 + c.speed * 0.16,
            vz: c.vz * 0.8 + (hash2(i, 2) - 0.5) * 5
          })
        }
      }
    }
  }
  /** Before every picture. */
  frame(t) {
    const P = this.pos.array,
      K = this.kind.array,
      I = this.index.array
    let n = 0,
      m = 0,
      shown = 0
    for (let q = this.log.length - 1; q >= 0 && shown < MOST; q--) {
      const w = this.log[q]
      if (w.t > t || t - w.t > LIFE) continue
      const S = this._shape(w),
        k = S.P.length / 4
      if (n + k > CAP || m + S.I.length > I.length) break
      shown++
      const poses = S.L.map((l, i) => (this._pose(w, i, l, t, _o) ? { ..._o } : null))
      for (let v = 0; v < k; v++) {
        const o = poses[S.P[v * 4 + 3]],
          j = (n + v) * 3,
          a = S.P[v * 4],
          b = S.P[v * 4 + 1],
          layer = S.P[v * 4 + 2]
        if (!o) P[j] = P[j + 1] = P[j + 2] = 0
        else {
          const d = (layer - 1) * 0.045
          P[j] = o.x + (o.X[0] * a + o.Y[0] * b + o.Z[0] * d) * o.s
          P[j + 1] = o.y + (o.X[1] * a + o.Y[1] * b + o.Z[1] * d) * o.s
          P[j + 2] = o.z + (o.X[2] * a + o.Y[2] * b + o.Z[2] * d) * o.s
        }
        const e = (n + v) * 4
        K[e] = layer
        K[e + 1] = w.color
        K[e + 2] = b
        K[e + 3] = a + S.P[v * 4 + 3] * 1.7 + w.seed
      }
      for (const i of S.I) I[m++] = n + i
      n += k
    }
    this.mesh.visible = m > 0
    if (!m) return
    this.g.setDrawRange(0, m)
    for (const a of [this.pos, this.kind, this.index]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, a === this.index ? m : n * a.itemSize)
      a.needsUpdate = true
    }
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) this.log.pop()
    while (this.hits.length && this.hits[this.hits.length - 1].t > t) this.hits.pop()
  }
  reset() {
    this.log.length = this.hits.length = 0
  }
}
const _o = { x: 0, y: 0, z: 0, s: 0, X: null, Y: null, Z: null }

const VS = /* glsl */ `
in vec3 position;
in vec4 aK;
out vec4 vK;
out vec3 vW;
void main() {
  vK = aK;
  vW = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`
const FS = /* glsl */ `
in vec4 vK;
in vec3 vW;
out vec4 o;
uniform vec3 uAcc[8];
void main() {
  vec4 n = texture(uNoise, vK.wz * .23);
  vec3 blank = MEDIUM == 2 ? uPaper : vec3(1.), col = blank;
  float ink = 0.;
  if (vK.x > 1.5) {
    col = mix(uAcc[int(vK.y + .5) & 7], blank, .30 * smoothstep(.55, .95, vK.z + (n.r - .5) * .5) + .10 * n.g);
    ink = ruled(vK.wz * 2.6, .9, 9., 1.3, .7, .1) * smoothstep(.55, .1, vK.z + (n.r - .5) * .3) * .75;
} else if (vK.x > .5) ink = .92 + .08 * n.g;
#if MEDIUM == 3
  o = vec4(vK.x > 1.5 ? mix(vec3(1.), col, wax(.9, tooth(gl_FragCoord.xy))) : vec3(1.), enc(vK.x > 1.5 ? vK.y : 7., vK.x > 1.5 || vK.x < .5 ? 0. : .95));
#else
  o = vec4(col, ink);
#endif
}
`
