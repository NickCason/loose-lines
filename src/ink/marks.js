import * as THREE from 'three'
import { HEAD } from './glsl.js'
import * as WAX from './crayon.js'

/** What the tyres draw: long brush strokes on the road, wet at first, dry at the ends. Each piece remembers when it was made, so UNDO can take it back. */
export class Marks {
  constructor(page, colors, cap = 9000) {
    this.cap = cap
    this.n = 0
    this.head = 0
    this.pos = new THREE.BufferAttribute(new Float32Array(cap * 12), 3)
    this.at = new THREE.BufferAttribute(new Float32Array(cap * 16), 4)
    this.col = new THREE.BufferAttribute(new Uint8Array(cap * 4), 1)
    const ix = new Uint32Array(cap * 6)
    for (let i = 0; i < cap; i++) {
      const v = i * 4
      ix.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6)
    }
    const g = (this.geo = new THREE.BufferGeometry())
    g.setAttribute('position', this.pos)
    g.setAttribute('aM', this.at)
    g.setAttribute('aI', this.col)
    g.setIndex(new THREE.BufferAttribute(ix, 1))
    for (const a of [this.pos, this.at, this.col]) a.setUsage(THREE.DynamicDrawUsage)
    this.u = {
      ...page.u,
      uTint: { value: colors.map((c) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)) }
    }
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      ...page.smear,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      vertexShader:
        HEAD +
        'in vec3 position; in vec4 aM; in float aI; out vec4 v; out float f; flat out int c; void main() { v = aM; c = int(aI + .5); vec4 p = viewMatrix * vec4(position, 1.); f = smoothstep(uFog.x, uFog.y, -p.z); gl_Position = aM.w > uTime ? vec4(2., 2., 2., 1.) : projectionMatrix * p; }',
      fragmentShader:
        HEAD +
        'in vec4 v; in float f; flat in int c; out vec4 o; uniform vec3 uTint[8]; void main() { float a = texture(uNoise, vec2(v.x * .012, v.y * .21 + float(c) * .13)).b, b = texture(uNoise, vec2(v.x * .09, v.y * .06 + .4)).r, e = 1. - smoothstep(.62, 1., abs(v.y) + (b - .5) * .5); float k = e * smoothstep(.92 - v.z * .95, 1.12 - v.z * .75, a * .7 + b * .3 + .18); o = vec4(uTint[c], clamp(k * (.55 + .45 * v.z), 0., .94) * (1. - f * .8)); }'
    })
    if ((this.wax = page.theme.medium === 3)) WAX.marks(this.mat, page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    page.scene.add(this.mesh)
    this.page = page
    this.trail = new Map()
  }
  /** key: which tyre. Strength 0 lifts the brush. (tape: the flip-book's notes, src/race/replay.js) */
  put(key, x, y, z, yaw, width, k, time, color) {
    if (this.wax) color = Math.min(key, 4)
    let t = this.trail.get(key)
    if (!t) this.trail.set(key, (t = { on: false, x: 0, y: 0, z: 0, lx: 0, lz: 0, rx: 0, rz: 0, u: Math.random() * 90, k: 0 }))
    if (k <= 0.02) {
      t.on = false
      return
    }
    const c = Math.cos(yaw) * width * 0.5,
      s = -Math.sin(yaw) * width * 0.5
    if (!t.on) {
      t.on = true
      t.x = x
      t.y = y
      t.z = z
      t.lx = x + c
      t.lz = z + s
      t.rx = x - c
      t.rz = z - s
      t.k = 0
      t.seg = -1
      return
    }
    const d = Math.hypot(x - t.x, z - t.z)
    if (d < 0.34) return
    if (d > 6) {
      t.on = false
      return
    }
    const i = this.head,
      e = END
    e.x = x
    e.y = y
    e.z = z
    e.lx = x + c
    e.lz = z + s
    e.rx = x - c
    e.rz = z - s
    e.u = t.u + d
    e.k = k
    this.tape?.mark(t, e, yaw, width, time, color)
    this.quad(i, t, e, time, color)
    t.x = x
    t.y = y
    t.z = z
    t.lx = e.lx
    t.lz = e.lz
    t.rx = e.rx
    t.rz = e.rz
    t.u = e.u
    t.k = k
    this.head = (i + 1) % this.cap
    this.n = Math.min(this.cap, this.n + 1)
    this.geo.setDrawRange(0, this.n * 6)
  }
  /** Piece i of the ring: from one end of a stroke to the next. An end: lx lz rx rz (its two corners), y, u (metres along), k (strength). bulk: the caller sends the whole buffer afterwards. */
  quad(i, a, b, time, color, bulk = false) {
    const p = this.pos.array,
      m = this.at.array,
      h = 0.03
    let q = i * 12
    p[q++] = a.lx
    p[q++] = a.y + h
    p[q++] = a.lz
    p[q++] = a.rx
    p[q++] = a.y + h
    p[q++] = a.rz
    p[q++] = b.lx
    p[q++] = b.y + h
    p[q++] = b.lz
    p[q++] = b.rx
    p[q++] = b.y + h
    p[q++] = b.rz
    q = i * 16
    for (let v = 0; v < 4; v++) {
      const e = v < 2 ? a : b
      m[q++] = e.u
      m[q++] = v % 2 ? -1 : 1
      m[q++] = e.k
      m[q++] = time
    }
    this.col.array.fill(color, i * 4, i * 4 + 4)
    if (!bulk) {
      this.pos.addUpdateRange(i * 12, 12)
      this.at.addUpdateRange(i * 16, 16)
      this.col.addUpdateRange(i * 4, 4)
    }
    this.pos.needsUpdate = this.at.needsUpdate = this.col.needsUpdate = true
  }
  rewind(time) {
    const a = this.at.array
    let k = 0
    while (this.n > 0 && k++ < this.cap) {
      const i = (this.head - 1 + this.cap) % this.cap
      if (a[i * 16 + 3] <= time) break
      a[i * 16 + 3] = a[i * 16 + 7] = a[i * 16 + 11] = a[i * 16 + 15] = 1e9
      this.at.addUpdateRange(i * 16, 16)
      this.at.needsUpdate = true
      this.head = i
      if (this.n < this.cap) this.n--
    }
    for (const t of this.trail.values()) t.on = false
  }
  reset() {
    this.n = this.head = 0
    this.trail.clear()
    this.geo.setDrawRange(0, 0)
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    this.geo.dispose()
    this.mat.dispose()
  }
}

const END = { x: 0, y: 0, z: 0, lx: 0, lz: 0, rx: 0, rz: 0, u: 0, k: 0 }

/** Smoke, dust, paper dust and splashes: puffs drawn with a pen and one wash, on top of the page. Pure functions of the clock. */
export class Puffs {
  constructor(page, cap = 110) {
    this.cap = cap
    this.i = 0
    const g = (this.geo = new THREE.InstancedBufferGeometry())
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    this.a = ['iP', 'iV', 'iT', 'iC'].map((n, k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)
      if (k === 2) a.array.fill(-99)
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(n, a)
      return a
    })
    g.instanceCount = cap
    this.u = { ...page.fu, uView: { value: new THREE.Vector2(1, 1) } }
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      defines: { MEDIUM: page.theme.medium },
      vertexShader:
        HEAD +
        'in vec3 position; in vec4 iP, iV, iT, iC; out vec2 q; out vec4 k; out vec4 c; out float vz; void main() { float a = (uTime - iT.x) / iT.y; if (a <= 0. || a >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } float t = uTime - iT.x, d = (1. - exp(-t * 2.6)) / 2.6; vec3 p = iP.xyz + iV.xyz * d + vec3(0., iV.w * t, 0.); float s = iP.w * (.16 + 1.08 * (1. - exp(-a * 4.2))); vec4 v = viewMatrix * vec4(p, 1.); float r = iT.z * 6.3 + t * (iT.z - .5) * 1.4, cs = cos(r), sn = sin(r); v.xy += vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * s; q = position.xy; k = vec4(a, iT.z, iT.w, r); c = iC; vz = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader:
        HEAD +
        'in vec2 q; in vec4 k; in vec4 c; in float vz; out vec4 o; uniform sampler2D uDepth; uniform vec4 uCam; uniform vec2 uView; uniform vec3 uPaper, uInk; float lin(float d) { float z = d * 2. - 1.; return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x)); } void main() { float n = texture(uNoise, q * .21 + k.y * 7.).r, m = texture(uNoise, q * .47 + k.y * 3. + uBoil * .13).r, r = length(q) + (n - .5) * .62 + (m - .5) * .2; float edge = .80 - .10 * k.x, body = smoothstep(edge, edge - .03, r), hole = smoothstep(k.x * 1.25 - .32, k.x * 1.25 - .22, n * .7 + m * .3); float a = body * hole; if (a < .02) discard; float fw = fwidth(r) + 1e-4, ln = smoothstep(2.2 * uPx, .6, abs(r - edge + .03) / fw) + smoothstep(1.6 * uPx, .3, abs(fract((n + r * .55) * 2.6 + .2) - .5) / (fwidth((n + r * .55) * 2.6) + 1e-4)) * step(.42, m) * .55 * smoothstep(edge, edge - .2, r); vec2 w = vec2(q.x * cos(k.w) - q.y * sin(k.w), q.x * sin(k.w) + q.y * cos(k.w)); float sh = smoothstep(.35, -.7, w.y + (n - .5) * .5); vec3 wash = mix(uPaper, c.rgb * mix(vec3(1.), uPaper, .5), clamp(c.a * (.30 + .75 * sh + .3 * (n - .5)), 0., 1.)); vec3 col = mix(wash, uInk, clamp(ln, 0., 1.) * .62 * (1. - k.x * .5)); float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r); a *= smoothstep(-.05, .5, z - vz) * smoothstep(.4, 1.6, vz); o = vec4(col, a * k.z * (1. - smoothstep(.55, 1., k.x))); }'
    })
    if (page.theme.medium === 3) WAX.puffs(this.mat, page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 60
  }
  /** at x y z, size r metres, drifting vx vy vz, for `life` seconds, colour 0xrrggbb with strength k */
  add(x, y, z, r, vx, vy, vz, rise, life, time, color, k = 0.7, alpha = 0.92) {
    const i = this.i * 4
    this.i = (this.i + 1) % this.cap
    const [P, V, T, C] = this.a
    P.array.set([x, y, z, r], i)
    V.array.set([vx, vy, vz, rise], i)
    T.array.set([time, life, Math.random(), alpha], i)
    C.array.set([((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, k], i)
    for (const a of this.a) {
      a.addUpdateRange(i, 4)
      a.needsUpdate = true
    }
    this.tape?.puff(this.a, i, time)
  }
  reset() {
    this.a[2].array.fill(-99)
    this.a[2].clearUpdateRanges()
    this.a[2].needsUpdate = true
  }
  dispose() {
    this.geo.dispose()
    this.mat.dispose()
  }
}

/** Loose pen strokes thrown up by a hit: they fly, tumble, land and lie there for a while. */
export class Splinters {
  constructor(page, cap = 420) {
    this.cap = cap
    this.i = 0
    this.page = page
    const g = (this.geo = new THREE.InstancedBufferGeometry())
    g.setAttribute('aQ', page.strips[1][0])
    g.setIndex(page.strips[1][1])
    this.a = ['iP', 'iV', 'iD'].map((n, k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)
      if (k === 0) for (let i = 0; i < cap; i++) a.array[i * 4 + 3] = 1e9
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(n, a)
      return a
    })
    g.instanceCount = cap
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: page.u,
      defines: { MEDIUM: page.theme.medium },
      ...page.pen,
      side: THREE.DoubleSide,
      fragmentShader: page.matLine.fragmentShader,
      vertexShader:
        HEAD +
        `
in vec2 aQ;
in vec4 iP, iV, iD;
out vec4 vL, vK;
flat out int vKind;
void main() {
  float age = uTime - iP.w;
  if (age <= 0. || age > 11.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 r = rnd4(iD.w);
  float G = 16., gy = landY(iP.xz + iV.xz * .7) + .03, t1 = (iV.y + sqrt(max(iV.y * iV.y + 2. * G * (iP.y - gy), .01))) / G, t = min(age, t1), u = max(age - t1, 0.), fly = t + (1. - exp(-u * 4.)) * .12;
  vec3 c = vec3(iP.x + iV.x * fly, age < t1 ? iP.y + iV.y * t - .5 * G * t * t : gy + abs(sin(min(u * 9., 3.14159))) * .16 * step(u, .35), iP.z + iV.z * fly);
  float an = (r.x - .5) * 30. * (t + (1. - exp(-u * 5.)) * .08), dn = smoothstep(0., .2, u);
  vec3 d = turn(normalize(iD.xyz), normalize(r.yzw - .5), an);
  d.y *= 1. - dn;
  d *= iV.w;
  vec4 va = viewMatrix * vec4(c - d, 1.), vb = viewMatrix * vec4(c + d, 1.);
  if (va.z > -.25 || vb.z > -.25) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 vp = mix(va, vb, aQ.x), q = projectionMatrix * vp, ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 e = (cb.xy / cb.w - ca.xy / ca.w) * uRes;
  float lp = length(e);
  e = lp > .01 ? e / lp : vec2(1., 0.);
  float near = 1. / (1. - vp.z * .05), px = (1.1 + 1.6 * r.y) * (.4 + 1.4 * near) * uPx, hw = px * .5, ex = hw + 1.;
  q.xy += vec2(-e.y, e.x) * aQ.y * ex / (uRes * .5) * q.w;
  gl_Position = q;
  vL = vec4(aQ.y * ex, hw, aQ.x * 3. + iD.w, 1. - smoothstep(7., 11., age));
  vK = vec4(2., 1., r.z, aQ.x);
  vKind = 0;
}
`
    })
    if (page.theme.medium === 3) WAX.splinters(this.mat, page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 10.7
    page.scene.add(this.mesh)
  }
  burst(x, y, z, n, size, vx, vy, vz, time) {
    const seed = (Math.random() * 1e9) | 0
    this.tape?.burst(x, y, z, n, size, vx, vy, vz, time, seed)
    this.toss(x, y, z, n, size, vx, vy, vz, time, seed)
  }
  /** The throw itself: the same seed throws the same splinters. */
  toss(x, y, z, n, size, vx, vy, vz, time, seed) {
    const [P, V, D] = this.a,
      r = () => {
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
      }
    for (let k = 0; k < n; k++) {
      const i = this.i * 4
      this.i = (this.i + 1) % this.cap
      const sp = 0.35 + r() * 0.9
      P.array.set([x + (r() - 0.5) * size, y + (r() - 0.4) * size * 0.8, z + (r() - 0.5) * size, time], i)
      V.array.set([vx * sp + (r() - 0.5) * 9, vy * (0.4 + r()) + r() * 4, vz * sp + (r() - 0.5) * 9, 0.09 + r() * r() * 0.55], i)
      D.array.set([r() - 0.5, r() - 0.5, r() - 0.5, r() * 1000], i)
      for (const a of this.a) {
        a.addUpdateRange(i, 4)
      }
    }
    for (const a of this.a) a.needsUpdate = true
  }
  reset() {
    const a = this.a[0]
    for (let i = 0; i < this.cap; i++) a.array[i * 4 + 3] = 1e9
    a.clearUpdateRanges()
    a.needsUpdate = true
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    this.geo.dispose()
    this.mat.dispose()
  }
}
