import * as THREE from 'three'
import { clamp } from '../../core/math.js'
import { Actors, capture } from '../../ink/actors.js'
import { LOOSE } from '../../ink/cast.js'
import { bottle, pencil, roll, rubber, tapeColor } from './props.js'

// What the tools are drawn with. Everything here is written anew from frame to frame; nothing remembers.

// ---- paper and strokes
/** A drawing of at most so many four-sided pieces and so many strokes, written anew whenever it changes: begin(), quad(), line(), end(). */
export class Loose {
  constructor(page, quads, strokes, { order = 1.7, tint = false } = {}) {
    this.page = page
    this.Q = quads
    this.L = strokes
    const buf = (a, n, norm = false, make = THREE.BufferAttribute) => new make(a, n, norm).setUsage(THREE.DynamicDrawUsage),
      g = (this.paper = new THREE.BufferGeometry()),
      ix = new Uint16Array(quads * 6)
    for (let q = 0; q < quads; q++) ix.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6)
    this.a = {
      position: buf(new Float32Array(quads * 12), 3),
      qCtr: buf(new Float32Array(quads * 12), 3), // here: where the corner is on the thing itself
      aN: buf(new Int8Array(quads * 16), 4, true),
      aC: buf(new Uint8Array(quads * 16), 4, true)
    }
    for (const k in this.a) g.setAttribute(k, this.a[k])
    g.setIndex(new THREE.BufferAttribute(ix, 1))
    const s = (this.lines = new THREE.InstancedBufferGeometry())
    this.p = new THREE.InstancedInterleavedBuffer(new Float32Array(strokes * 6), 6, 1).setUsage(THREE.DynamicDrawUsage)
    s.setAttribute('aQ', page.strips[1][0])
    s.setIndex(page.strips[1][1])
    s.setAttribute('aA', new THREE.InterleavedBufferAttribute(this.p, 3, 0))
    s.setAttribute('aB', new THREE.InterleavedBufferAttribute(this.p, 3, 3))
    this.b = {
      qS: buf(new Uint8Array(strokes * 4), 4, true, THREE.InstancedBufferAttribute),
      qX: buf(new Uint8Array(strokes * 4), 4, true, THREE.InstancedBufferAttribute),
      qId: buf(new Uint16Array(strokes * 2), 2, true, THREE.InstancedBufferAttribute)
    }
    for (const k in this.b) s.setAttribute(k, this.b[k])
    const put = (geo, mat, order) => {
      const m = new THREE.Mesh(geo, mat)
      m.frustumCulled = false
      m.matrixAutoUpdate = false
      m.renderOrder = order
      m.visible = false
      page.scene.add(m)
      return m
    }
    this.meshes = [put(g, paper(page), order), put(s, page.matLine, 10.6)]
    if (tint) this.meshes.push(put(s, page.matTint, 10.9))
    this.begin()
  }
  begin() {
    this.q = this.n = 0
  }
  /** Four corners [x, y, z], counter-clockwise from the side it is seen from; n: the way it faces. color 0xrrggbb, tone: 0.5 plain, more is darker. local: the same four corners on the thing itself. */
  quad(a, b, c, d, n, color, tone = 0.5, local = null, mat = 0) {
    if (this.q >= this.Q) return
    const { position: P, qCtr, aN, aC } = this.a,
      o = this.q++ * 4,
      pts = [a, b, c, d]
    for (let k = 0; k < 4; k++) {
      const v = o + k,
        l = local ? local[k] : pts[k]
      P.array.set(pts[k], v * 3)
      qCtr.array.set(l, v * 3)
      aN.array[v * 4] = n[0] * 127
      aN.array[v * 4 + 1] = n[1] * 127
      aN.array[v * 4 + 2] = n[2] * 127
      aN.array[v * 4 + 3] = mat
      aC.array[v * 4] = color >> 16
      aC.array[v * 4 + 1] = (color >> 8) & 255
      aC.array[v * 4 + 2] = color & 255
      aC.array[v * 4 + 3] = clamp(tone) * 255
    }
  }
  /** One stroke from a to b. w: weight, over: overshoot in metres, wob: wobble, color: 0 the ink of the sheet, 1 to 7 its coloured pencils; t0 t1: which part of a longer stroke this is. */
  line(a, b, w, { over = 0.05, wob = 0.6, color = 0, t0 = 0, t1 = 1, seed = this.n * 97 + 13 } = {}) {
    if (this.n >= this.L) return
    const i = this.n++,
      { qS, qX, qId } = this.b
    this.p.array.set(a, i * 6)
    this.p.array.set(b, i * 6 + 3)
    qS.array[i * 4] = clamp(w * 40, 4, 255)
    qS.array[i * 4 + 1] = color << 3
    qS.array[i * 4 + 2] = Math.round(t0 * 255)
    qS.array[i * 4 + 3] = Math.round(t1 * 255)
    qX.array[i * 4] = clamp(over * 200, 0, 255)
    qX.array[i * 4 + 1] = clamp(wob * 100, 0, 255)
    qX.array[i * 4 + 2] = qX.array[i * 4 + 3] = 0
    qId.array[i * 2] = 0
    qId.array[i * 2 + 1] = seed % 65535
  }
  /** One stroke through many points. */
  path(P, w, o = {}) {
    const n = P.length - 1
    for (let i = 0; i < n; i++) this.line(P[i], P[i + 1], w, { over: 0.04, ...o, t0: i / n, t1: (i + 1) / n, seed: (o.seed ?? 5) + 31 })
  }
  /** Something nobody sees, so that the graphics card has made everything ready before the first real one. */
  blank() {
    const p = (x, z) => [x, -500, z]
    this.quad(p(0, 0), p(0, 1), p(1, 1), p(1, 0), [0, 1, 0], 0xffffff)
    this.line(p(0, 0), p(0, 1), 1)
  }
  end() {
    const send = (a, n) => {
      a.clearUpdateRanges()
      a.addUpdateRange(0, n)
      a.needsUpdate = true
    }
    if (this.q) for (const k in this.a) send(this.a[k], this.q * 4 * this.a[k].itemSize)
    if (this.n) {
      send(this.p, this.n * 6)
      for (const k in this.b) send(this.b[k], this.n * this.b[k].itemSize)
    }
    this.paper.setDrawRange(0, this.q * 6)
    this.lines.instanceCount = this.n
    this.show(this.q + this.n > 0)
  }
  show(v) {
    this.meshes[0].visible = v && this.q > 0
    for (let i = 1; i < this.meshes.length; i++) this.meshes[i].visible = v && this.n > 0
  }
  dispose() {
    for (const m of this.meshes) this.page.scene.remove(m)
    this.paper.dispose()
    this.lines.dispose()
  }
}
/** One material for all of them on a page, which also puts it away (Page.dispose looks for everything called mat...). */
const paper = (page) =>
  (page.matToolPaper ??= new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: page.matFill.vertexShader,
    fragmentShader: page.matFill.fragmentShader,
    uniforms: { ...page.u, uRole: { value: LOOSE }, uOwn: { value: new THREE.Vector3(1.4, 0.37, 0.8) } },
    defines: page.defines,
    blending: THREE.NoBlending,
    side: THREE.DoubleSide
  }))

// ---- models
/** How a prop stands: vx its nod, vy its roll. It grows from its own origin. */
function stand(S, { vx, vy }) {
  S.z(S.ALL, ORIGIN, vy)
  S.x(S.ALL, ORIGIN, vx)
}
const ORIGIN = [0, 0, 0]
const MOST = 4
export class Props {
  constructor(desk) {
    const paint = desk.S.hero.u.uPaint1.value,
      own = (Math.round(paint.x * 255) << 16) | (Math.round(paint.y * 255) << 8) | Math.round(paint.z * 255),
      list = {
        pencil: (g) => pencil(g, own),
        graphite: (g) => pencil(g, 0xf3eee2, true),
        rubber,
        bottle,
        roll: (g) => roll(g, tapeColor(desk.page))
      }
    this.names = Object.keys(list)
    this.actors = new Actors(
      desk.page,
      this.names.map((k, i) => ({ model: capture(list[k], {}, 11 + i), count: MOST })),
      { pose: stand, flat: 1.4 }
    )
    this.n = this.names.map(() => 0)
  }
  begin() {
    this.n.fill(0)
  }
  /** One more of kind k, at x y z. pitch: nose down, there: 0 to 1, how much of it has been drawn. */
  put(k, x, y, z, yaw, pitch, roll, size, there = 1, seed = 0.3) {
    const m = this.names.indexOf(k)
    if (there <= 0.001 || this.n[m] >= MOST) return
    this.actors.set(m, this.n[m]++, [x, y, z, yaw], [0, 0, 0, size * there], [pitch, roll, 0, seed])
  }
  end(warm) {
    this.n.forEach((n, m) => {
      if (warm && !n) this.actors.set(m, n++, [0, -500, 0, 0], [0, 0, 0, 0.01], [0, 0, 0, 0])
      this.actors.count(m, n)
    })
  }
  dispose() {
    this.actors.dispose()
  }
}

// ---- what lies on the road
const GRID = 6,
  SPOTS = 28,
  VERTS = (GRID + 1) * (GRID + 1)
/** kind of a decal: a blot of ink, a place marked with a dashed line, a place that has been rubbed. */
export const BLOT = 0,
  MARK = 1,
  RUBBED = 2
/** Small pieces of ground, drawn over the road and under the cars. Each lies in the ground as it is, so a blot goes down a kerb. */
export class Decals {
  constructor(desk) {
    this.page = desk.page
    this.S = desk.S
    this.list = []
    const g = (this.g = new THREE.BufferGeometry()),
      n = SPOTS * VERTS,
      ix = []
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.uv = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this.say = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
    for (let s = 0; s < SPOTS; s++)
      for (let j = 0; j < GRID; j++)
        for (let i = 0; i < GRID; i++) {
          const k = s * VERTS + j * (GRID + 1) + i
          ix.push(k, k + GRID + 1, k + 1, k + 1, k + GRID + 1, k + GRID + 2)
        }
    g.setAttribute('position', this.pos)
    g.setAttribute('aU', this.uv)
    g.setAttribute('aD', this.say)
    g.setIndex(ix)
    const T = this.page.theme,
      ink = T.blot ?? [0x26315e, 0x17171d, 0x0a1a38, 0x5b3a9a][T.medium]
    this.mat = this.page.make(DECAL_VS, DECAL_FS, {
      state: {
        ...this.page.smear,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -10,
        uniforms: {
          ...this.page.u,
          uBlot: { value: new THREE.Vector3(((ink >> 16) & 255) / 255, ((ink >> 8) & 255) / 255, (ink & 255) / 255) }
        }
      }
    })
    this.page.ink?.blots?.(this.mat, this.page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4.2
    this.mesh.visible = false
    this.page.scene.add(this.mesh)
    this.was = []
  }
  begin() {
    this.list.length = 0
  }
  /** kind, the middle, the heading, half the width and half the length in metres; a: how far it has come, b: how wet or how urgent it is, both 0 to 1. */
  put(kind, x, y, z, yaw, w, l, a, b, seed) {
    this.list.push([kind, x, y, z, yaw, w, l, a, b, seed])
  }
  end(warm) {
    if (warm && !this.list.length) this.put(BLOT, 0, -500, 0, 0, 0.01, 0.01, 1, 0, 0)
    const L = this.list.slice(-SPOTS)
    this.mesh.visible = L.length > 0
    if (!L.length) return
    // most of them have lain there for a while: only what has changed is written again
    let moved = this.was.length !== L.length,
      grown = moved
    for (let s = 0; s < L.length && !moved; s++) {
      const a = L[s],
        b = this.was[s]
      for (let k = 0; k < 10; k++)
        if (a[k] !== b[k]) {
          if (k > 0 && k < 7) moved = true
          grown = true
        }
    }
    this.was = L
    if (moved) this._lie(L)
    if (moved || grown) this._look(L)
  }
  /** Where they lie, on the ground as it is. */
  _lie(L) {
    const P = this.pos.array,
      U = this.uv.array
    L.forEach(([, x, y, z, yaw, w, l], s) => {
      const c = Math.cos(yaw),
        k = Math.sin(yaw)
      for (let j = 0; j <= GRID; j++)
        for (let i = 0; i <= GRID; i++) {
          const v = s * VERTS + j * (GRID + 1) + i,
            u = (i / GRID) * 2 - 1,
            q = (j / GRID) * 2 - 1,
            px = x + c * u * w + k * q * l,
            pz = z - k * u * w + c * q * l
          P[v * 3] = px
          P[v * 3 + 1] = (y < -400 ? y : this.S.ground.at(px, pz, y + 0.8, -1, _g).flat) + 0.05
          P[v * 3 + 2] = pz
          U.set([u, q, w, l], v * 4)
        }
    })
    this.pos.needsUpdate = this.uv.needsUpdate = true
    this.g.setDrawRange(0, L.length * GRID * GRID * 6)
  }
  /** How far they have come, and how wet they are. */
  _look(L) {
    const D = this.say.array
    L.forEach(([kind, , , , , , , a, b, seed], s) => {
      for (let v = 0; v < VERTS; v++) {
        const o = (s * VERTS + v) * 4
        D[o] = kind
        D[o + 1] = a
        D[o + 2] = b
        D[o + 3] = seed
      }
    })
    this.say.clearUpdateRanges()
    this.say.addUpdateRange(0, L.length * VERTS * 4)
    this.say.needsUpdate = true
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    this.g.dispose()
    this.mat.dispose()
  }
}
const _g = {}
const DECAL_VS = /* glsl */ `
in vec3 position;
in vec4 aU, aD;
out vec4 vU;
flat out vec4 vD;
out float vF;
void main() {
  vU = aU;
  vD = aD;
  vec4 v = viewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * v;
  vF = smoothstep(uFog.x, uFog.y, -v.z);
}
`
/** How far a splash reaches in direction p: round, with fingers, and drops thrown off it. Below 0 is ink. */
export const SPLASH = /* glsl */ `
float splash(vec2 p, float seed, float grown) {
  float r = length(p) + 1e-4;
  vec2 d = p / r;
  vec4 n = texture(uNoise, d * .11 + seed * .37), m = texture(uNoise, d * .37 + seed * .73), f = texture(uNoise, d * .83 + seed * .19);
  float reach = min(.95, .54 + .17 * (n.r - .5) + .10 * (m.r - .5) + .20 * pow(smoothstep(.55, 1., m.a), 2.) + .24 * pow(smoothstep(.66, 1., f.r), 1.5)) * grown, e = r - reach;
  for (int i = 0; i < 7; i++) {
    float h = fract(sin(float(i) * 78.23 + seed * 12.99) * 437.58), k = fract(h * 57.3), a = (float(i) + h) * .8976, far = (.74 + .18 * k) * grown;
    e = min(e, length(p - vec2(cos(a), sin(a)) * far) - (.018 + .045 * fract(h * 91.7)) * grown);
  }
  return e;
}
`
const DECAL_FS =
  SPLASH +
  /* glsl */ `
in vec4 vU;
flat in vec4 vD;
in float vF;
out vec4 o;
uniform vec3 uBlot, uAcc[8];
void main() {
  vec2 p = vU.xy, m = vU.xy * vU.zw;
  float a = 0.;
  vec3 c = uBlot;
  if (vD.x < .5) {
    float e = splash(p, vD.w, vD.y), w = fwidth(e) + 1e-4;
    vec4 n = texture(uNoise, m * .16 + vD.w), f = texture(uNoise, m * vec2(.05, .4) + vD.w);
    a = smoothstep(w, -w, e) * (.90 + .1 * n.g);
    float rim = smoothstep(-.10, -.02, e), dry = 1. - vD.z;
    a *= mix(1., .72 + .28 * max(rim, smoothstep(.35, .7, n.r)), dry); // it dries from the middle, and darker at the edge
    float shine = smoothstep(.57, .66, n.r * .6 + f.b * .4) * smoothstep(-.06, -.16, e) * vD.z;
    c = mix(c, MEDIUM == 2 ? vec3(.55, .70, .95) : vec3(.86, .90, 1.), shine * .6);
#if MEDIUM == 2
    c = mix(c, vec3(.80, .90, 1.), smoothstep(-.035, -.012, e) * .85); // a dark pool on dark paper needs an edge
#endif
  } else if (vD.x < 1.5) {
    vec2 q = abs(m), h = vU.zw - .16;
    float side = max(q.x - h.x, q.y - h.y), run = q.x - h.x > q.y - h.y ? m.y : m.x, w = fwidth(side) + 1e-4, wob = (texture(uNoise, m * .07 + vD.w).r - .5) * .10;
    float line = smoothstep(.10 + w, .10 - w * .5, abs(side + wob)), dash = mix(smoothstep(.40, .34, abs(fract(run / 1.15 + vD.w) - .5)), 1., vD.z);
    float hatch = smoothstep(.10, .04, abs(fract((m.x + m.y) / 1.05) - .5) - .02) * step(side, -.12) * vD.z * .75;
    a = max(line * dash, hatch) * vD.y;
    c = uAcc[1];
  } else {
    float n = texture(uNoise, m * vec2(.09, .31) + vD.w).r, z = abs(fract(m.y * .62 + (n - .5) * .5) - .5) * 4. - 1., e = max(abs(p.x + z * .16) - .72, abs(p.y) - .86) + (n - .5) * .3;
    a = smoothstep(.06, -.10, e) * vD.y * (.72 + .28 * texture(uNoise, m * vec2(.5, .06)).b);
    c = MEDIUM == 2 ? uPaper : vec3(1.);
  }
  a *= 1. - vF * .8;
  if (a < .01) discard;
  o = vec4(c, a);
}
`
