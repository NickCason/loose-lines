// Every light in a drawing, found by itself: whatever a map drew in material('window') or material('lamp') shines at night.
//
// A light is drawn four times. Its pool goes into a picture of the ground from above (Floor), which the last step of the page reads for every point it draws: that is how light falls on the road, on walls and on people. The pane or lamp itself is laid on the finished page as bare warm paper. Round it the ink has been lifted a little with a wet brush. And on a wet road stands its reflection, broken by the stones.
// Where a light is now, and whether it burns at all, the graphics card works out from the table of objects: lights swing with what they hang on, and go out when it breaks.
import * as THREE from 'three'
import { clamp, smooth } from '../core/math.js'
import { SCENERY } from '../ink/cast.js'
import { HEAD } from '../ink/glsl.js'
import { weave } from '../ink/weave.js'
import { many } from './loose.js'
import { stars } from './night.js'
import { LAYERS } from './wash.js'

const WINDOW = 1,
  LAMP = 5
/** Metres within which a lantern shows in the paint of the car. */
const CELL = 9
/** A lamp's power goes with its size: a paper lantern lights the street, the hundred bulbs of an arch hardly do. The same as in SHINING below. */
const power = (w, h) => {
  const a = clamp(w * h * 4.5)
  return a * (a + (1 - a) * a)
}
/** Share of a window that is one light, and how far apart two lamps of one object must hang to be two. */
const APART = { [WINDOW]: 0.9, [LAMP]: 0.7 }

/** Look through the paper of a map for lights. Returns the pieces themselves as shapes, one for each chunk of the map (glass), and a list of what shines: { x y z: its middle, nx nz: which way it looks, w h: half its size, r g b, lamp, id, seed }. */
export function find(data) {
  const byId = new Map(),
    glass = data.chunks.map((c) => {
      const pos = [],
        nrm = [],
        col = [],
        ids = [],
        ctr = [],
        idx = [],
        seen = new Map()
      for (let t = 0; t < c.idx.length; t += 3) {
        const m = c.nrm[c.idx[t] * 4 + 3] & 31
        if (m !== WINDOW && m !== LAMP) continue
        const T = [0, 1, 2].map((k) => {
          const v = c.idx[t + k]
          let n = seen.get(v)
          if (n === undefined) {
            seen.set(v, (n = pos.length / 3))
            for (let j = 0; j < 3; j++) pos.push(c.pos[v * 3 + j])
            for (let j = 0; j < 4; j++) {
              nrm.push(c.nrm[v * 4 + j])
              col.push(c.col[v * 4 + j])
              ctr.push(c.ctr[v * 4 + j])
            }
            ids.push(c.id[v * 2], c.id[v * 2 + 1])
          }
          return n
        })
        idx.push(...T)
        const [a, b, d] = T.map((n) => [pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]]),
          u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
        if (area < 1e-4) continue
        const mid = [0, 1, 2].map((j) => (a[j] + b[j] + d[j]) / 3),
          id = ids[T[0] * 2],
          list = byId.get(id) || byId.set(id, []).get(id)
        let L = list.find((l) => l.m === m && Math.hypot(l.x / l.a - mid[0], l.y / l.a - mid[1], l.z / l.a - mid[2]) < APART[m] + l.size)
        if (!L)
          list.push((L = { m, id, seed: ids[T[0] * 2 + 1], a: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, size: 0, p: [] }))
        L.a += area
        ;['x', 'y', 'z'].forEach((k, j) => (L[k] += mid[j] * area))
        ;['nx', 'ny', 'nz'].forEach((k, j) => (L[k] += (nrm[T[0] * 4 + j] / 127) * area))
        ;['r', 'g', 'b'].forEach((k, j) => (L[k] += (col[T[0] * 4 + j] / 255) * area))
        L.p.push(a, b, d)
        L.size = m === WINDOW ? Math.max(L.size, Math.hypot(...u) / 2, Math.hypot(...v) / 2) : 0
      }
      return idx.length
        ? {
            position: [new Float32Array(pos), 3],
            aN: [new Int8Array(nrm), 4, true],
            aC: [new Uint8Array(col), 4, true],
            qId: [new Uint16Array(ids), 2, true],
            qCtr: [new Int16Array(ctr), 4, true],
            index: new Uint32Array(idx)
          }
        : null
    })
  const list = []
  for (const l of [...byId.values()].flat()) {
    for (const k of ['x', 'y', 'z', 'r', 'g', 'b']) l[k] /= l.a
    const n = Math.hypot(l.nx, l.nz)
    let nx = 0,
      nz = 0
    if (n > l.a * 0.4) {
      nx = l.nx / n
      nz = l.nz / n
    }
    let w = 0,
      y0 = 1e9,
      y1 = -1e9
    for (const p of l.p) {
      w = Math.max(w, nx || nz ? Math.abs((p[0] - l.x) * nz - (p[2] - l.z) * nx) : Math.hypot(p[0] - l.x, p[2] - l.z))
      y0 = Math.min(y0, p[1])
      y1 = Math.max(y1, p[1])
    }
    list.push({
      power: power(w, (y1 - y0) / 2),
      x: l.x,
      y: (y0 + y1) / 2,
      z: l.z,
      nx,
      nz,
      w,
      h: (y1 - y0) / 2,
      r: l.r,
      g: l.g,
      b: l.b,
      lamp: l.m === LAMP,
      id: l.id,
      seed: l.seed
    })
  }
  return { glass, list }
}

/** Where a light is now, and how brightly it burns. */
const SHINING = /* glsl */ `
float power(vec2 size) {
  float a = clamp(size.x * size.y * 4.5, 0., 1.);
  return a * mix(a, 1., a);
}
vec4 shining(vec3 c, int id, float lamp, float seed) {
  vec4 o0 = ob(id, 0);
  float on = drawnAt(c.xz) * uLit;
  if (o0.w < .5) c = sway(c, id, o0);
  else if (id > 0) {
    if (o0.w > 1.5) {
      vec3 pv = vec3(o0.x, o0.z + ob(id, 1).y * .5, o0.y);
      c = qrot(ob(id, 4), c - pv) + pv + ob(id, 5).xyz;
    }
    if (abs(o0.w - 2.) > .5) on *= 1. - smoothstep(0., .22, uTime - ob(id, 2).x);
  }
  if (lamp < .5) on *= home(id, o0.xy);
  else on *= .93 + .07 * sin(uTime * 7. + seed) * sin(uTime * 4.3 + seed * 3.);
  return vec4(c, on);
}
`
const _sum = new Float64Array(7)
const CORNERS = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]
/** Light adds up, but it never gets lighter than paper. */
const LIFT = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor
  },
  /** Into the wash (wash.js): what was there gives way, and light is laid over it. The pen stays. */
  WIPE = { ...LIFT, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor },
  /** On the floor the fourth number is the height of the ground there: the highest wins. */
  LAY = { ...LIFT, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }

export class Lights {
  /** wash: the picture between sheet and page (wash.js), where halos and reflections go. */
  constructor(S, wash) {
    const page = (this.page = S.page),
      { glass, list } = find(S.data),
      n = (this.n = list.length),
      o = {}
    this.S = S
    this.wash = wash
    this.list = list
    // the lowest ground there is, so that heights fit into a byte (fifty metres, five steps to each)
    let low = 1e9
    for (let i = 0; i < S.road.n; i += 4) low = Math.min(low, S.road.y[i])
    this.low = low - 4
    const A = new Float32Array(n * 4),
      B = new Float32Array(n * 4),
      C = new Float32Array(n * 4),
      D = new Float32Array(n * 2)
    list.forEach((l, i) => {
      const g = S.ground.at(l.x + l.nx * 1.2, l.z + l.nz * 1.2, l.y + 0.4, -1, o)
      l.ground = Math.min(l.y, g.flat ?? g.y)
      A.set([l.x, l.y, l.z, l.ground], i * 4)
      B.set([l.nx, l.nz, l.w, l.h], i * 4)
      C.set([l.r, l.g, l.b, l.lamp ? 1 : 0], i * 4)
      D.set([l.id, l.seed % 997], i * 2)
    })
    this.each = [
      ['iA', A, 4],
      ['iB', B, 4],
      ['iC', C, 4],
      ['iD', D, 2]
    ].map(([k, a, s]) => [k, new THREE.InstancedBufferAttribute(a, s)])
    this.u = { ...page.fu, uView: { value: new THREE.Vector2(1, 1) } }
    this._lampsByPlace()
    this._cars()
    this._floor()
    this._soft()
    this._crisp(glass)
  }
  _material(vs, fs, state, uniforms = this.page.u) {
    const ink = this.page.ink
    return new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: weave(HEAD + (vs === GLASS_VS ? SCENERY : '//:vertex\n') + SHINING + vs, ink), // (panes come loose and fly with their walls)
      fragmentShader: weave(HEAD + fs, ink),
      uniforms,
      defines: { MEDIUM: this.page.theme.medium, COARSE: this.wash.coarse, WEAK: this.page.q < 1 ? 1 : 0, ...ink.defines },
      ...state
    })
  }
  _quads(attributes, count) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CORNERS), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    for (const [k, a] of attributes) g.setAttribute(k, a)
    g.instanceCount = count
    return g
  }
  _add(scene, g, m, order = 0) {
    const o = new THREE.Mesh(g, m)
    o.frustumCulled = false
    o.renderOrder = order
    scene.add(o)
    return o
  }
  // ---- the light on the ground, from above
  _floor() {
    const n = many(this.page, [512, 640, 1024])
    this.metres = 176
    this.rt = new THREE.WebGLRenderTarget(n, n, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    })
    this.page.u.uFloor.value = this.rt.texture
    this.floor = new THREE.Scene()
    this.eye = new THREE.Camera()
    const pool = this._material(POOL_VS, POOL_FS, LAY)
    this._add(this.floor, this._quads(this.each, this.n), pool)
    this._add(this.floor, this._quads(this.carried, this.S.cars.length * 3), pool)
    const cars = this.S.cars.length
    this.beam = new THREE.InstancedBufferAttribute(new Float32Array(cars * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this._add(this.floor, this._quads([['iA', this.beam]], cars), this._material(BEAM_VS, BEAM_FS, LAY))
  }
  _lampsByPlace() {
    this.cells = new Map()
    this.list.forEach((l) => {
      if (!l.lamp || l.power < 0.05) return
      const k = Math.floor(l.x / CELL) * 4096 + Math.floor(l.z / CELL)
      this.cells.get(k)?.push(l) ?? this.cells.set(k, [l])
    })
  }
  /** The lantern the car is passing under, for its paint: colour and strength into rgbw, its place into at. Several in a row count as one that wanders from the first to the last, so nothing jumps. */
  over(x, y, z, rgbw, at) {
    const cx = Math.floor(x / CELL),
      cz = Math.floor(z / CELL),
      S = _sum.fill(0)
    let most = 0
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const l of this.cells.get((cx + i) * 4096 + cz + j) || []) {
          if (this.S.solids.broken[l.id]) continue
          const far = Math.hypot(l.x - x, (l.y - y) * 0.6, l.z - z),
            w = l.power * smooth(CELL, 2.5, far),
            k = w * w
          if (k <= 0) continue
          most = Math.max(most, w)
          S[0] += k
          ;[l.r, l.g, l.b, l.x, l.y, l.z].forEach((v, n) => (S[n + 1] += v * k))
        }
    if (!most) return rgbw.setW(0)
    rgbw.set(S[1] / S[0], S[2] / S[0], S[3] / S[0], most)
    at.set(S[4] / S[0], S[5] / S[0], S[6] / S[0])
  }
  /** What the cars carry: two lamps in front and one bar of red behind. */
  _cars() {
    const n = this.S.cars.length * 3
    this.carried = [4, 4, 4, 2].map((s, k) => [
      ['iA', 'iB', 'iC', 'iD'][k],
      new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)
    ])
  }
  _drive() {
    const [A, B, C] = this.carried.map((a) => a[1].array)
    this.S.v.forEach((v, i) => {
      const s = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        me = i === 0
      for (let k = 0; k < 3; k++) {
        const f = k < 2 ? 2.05 : -2.2,
          d = k < 2 ? (k ? -0.62 : 0.62) : 0,
          q = (i * 3 + k) * 4,
          glow = k < 2 ? 1 : v.brakeLight ? 1 : 0.55
        A[q] = v.x + s * f + c * d
        A[q + 1] = v.y + 0.62
        A[q + 2] = v.z + c * f - s * d
        A[q + 3] = v.ground ?? v.y
        B[q] = k < 2 ? s : -s
        B[q + 1] = k < 2 ? c : -c
        B[q + 2] = k < 2 ? 0.17 : 0.62
        B[q + 3] = k < 2 ? 0.17 : me ? 0.12 : 0.09
        // brighter than its size: only for the pool it throws behind the car
        const far = k < 2 ? 1 : me ? 4.5 : 2.5
        C[q] = glow * far
        C[q + 1] = glow * far * (k < 2 ? 0.93 : 0.1)
        C[q + 2] = glow * far * (k < 2 ? 0.74 : 0.04)
        C[q + 3] = 1
      }
    })
    for (const [, a] of this.carried) a.needsUpdate = true
  }
  // ---- halos, and reflections in a wet road: soft things, for the wash
  _soft() {
    const u = this.wash.u,
      halo = this._material(HALO_VS, LAYERS + HALO_FS, WIPE, u),
      shine = this._material(SHINE_VS, LAYERS + SHINE_FS, WIPE, u)
    this.shine = []
    for (const [a, n] of [
      [this.each, this.n],
      [this.carried, this.S.cars.length * 3]
    ]) {
      this.shine.push(this._add(this.wash.scene, this._quads(a, n), shine, 1))
      this._add(this.wash.scene, this._quads(a, n), halo, 2)
    }
  }
  // ---- the lights themselves, on the finished page: one shape for every chunk of the map, shown when the chunk is
  _crisp(glass) {
    this.scene = new THREE.Scene()
    this.small = new THREE.Vector4()
    const over = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide },
      mat = this._material(GLASS_VS, GLASS_FS, over, this.u)
    this.glass = []
    glass.forEach((shape, i) => {
      if (!shape) return
      const g = new THREE.BufferGeometry()
      for (const k in shape)
        if (k === 'index') g.setIndex(new THREE.BufferAttribute(shape[k], 1))
        else g.setAttribute(k, new THREE.BufferAttribute(...shape[k]))
      this.glass.push([this._add(this.scene, g, mat, 1), this.page.chunks[i]])
    })
    const sky = stars(),
      dots = Object.entries(sky).map(([k, [a, n]]) => [k, new THREE.InstancedBufferAttribute(a, n)])
    this.stars = this._add(this.scene, this._quads(dots, sky.iL[0].length / 2), this._material(STAR_VS, STAR_FS, LIFT, this.u), 0)
  }
  /** Before the sheet is drawn: the pools of everything round the reader. */
  frame(camera) {
    const page = this.page,
      gl = page.gl,
      P = page.u.uFloorP.value,
      S = this.S,
      wide = page.wide,
      D = S.data,
      size = wide ? Math.max(D.nx, D.nz) * 64 : this.metres,
      texel = size / this.rt.width,
      e = camera.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1,
      ahead = wide ? 0 : size * 0.38,
      x = wide ? D.x0 + (D.nx * 64) / 2 : camera.position.x - (e[8] / l) * ahead,
      z = wide ? D.z0 + (D.nz * 64) / 2 : camera.position.z - (e[10] / l) * ahead
    // it moves on in whole steps, or the edge of every pool would crawl
    P.set(Math.round((x - size / 2) / texel) * texel, Math.round((z - size / 2) / texel) * texel, 1 / size, this.low)
    S.v.forEach((v, i) => this.beam.array.set([v.x, (v.ground ?? v.y) + (v.y - (v.ground ?? v.y)) * 0.5, v.z, v.yaw], i * 4))
    this.beam.needsUpdate = true
    this._drive()
    for (const m of this.shine) m.visible = page.u.uWet.value.x > 0.02
    gl.setRenderTarget(this.rt)
    gl.setClearColor(0, 0)
    gl.clear(true, false, false)
    gl.render(this.floor, this.eye)
    gl.setRenderTarget(null)
  }
  /** Which panes to draw: those of the chunks that are drawn. */
  _choose() {
    for (const [mesh, chunk] of this.glass) mesh.visible = !chunk.fill || chunk.fill.visible
  }
  /** Into the paint of the car: one side of the cube that reflects the street (src/car/mirror.js), seen by its own camera, whose picture is in flat. */
  mirrored(gl, camera, flat) {
    const U = this.u,
      keep = [U.uSheet, U.uDepth, U.uCam].map((u) => u.value)
    U.uSheet.value = flat.texture
    U.uDepth.value = flat.depthTexture
    U.uCam.value = this.small.set(camera.near, camera.far, 1, 1)
    U.uView.value.set(flat.width, flat.height)
    this.stars.visible = false
    this._choose()
    gl.render(this.scene, camera)
    ;[U.uSheet, U.uDepth, U.uCam].forEach((u, i) => (u.value = keep[i]))
  }
  /** When the page lies there and before the car is put on it. */
  draw(gl, camera) {
    this.u.uView.value.copy(this.page.fu.uOut.value)
    this.stars.visible = true
    this._choose()
    gl.render(this.scene, camera)
  }
  dispose() {
    for (const s of [this.floor, this.scene])
      s.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
    this.rt.dispose()
  }
}

/** A pool of lamplight is as wide as the lamp hangs high. A window throws its own picture out over the street, cross and all, stretched the more the higher it is: as if one lamp hung a little way inside, just above it. */
const POOL_VS = /* glsl */ `
in vec2 position;
in vec4 iA, iB, iC;
in vec2 iD;
out vec4 q;
flat out vec4 c;
flat out vec3 g;
const float IN = 2.6;
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  float wide = 1. / uFloorP.z;
  if (distance(iA.xz, uFloorP.xy + wide * .5) > wide * .72) return;
  vec4 s = shining(iA.xyz, int(iD.x + .5), iC.w, iD.y);
  if (s.w < .01) return;
  float up = max(s.y - iA.w, .3), high = clamp((iA.w - uFloorP.w) / 51., 1. / 255., 1.);
  c = vec4(iC.rgb, s.w);
  g = vec3(0.);
  vec2 p;
  if (iC.w > .5) {
    bool low = up < 1., car = iD.x < .5; // what a car carries lies in front of it, or close behind its bumper
    float R = !low ? clamp(1.1 + up * .52, 1.3, 6.5) : car && iB.z > .4 ? 1.8 : 2.4;
    p = s.xz + iB.xy * (low ? R * .7 : .5) + position * R;
    q = vec4(position, high, 0.);
    c.w *= clamp(1.05 - up * .075, .25, .9) * power(iB.zw) * (car ? mix(.4, 1., uWet.x) : 1.); // (a tail lamp needs a wet road to show)
  } else {
    float h0 = max(up - iB.w, .05), h1 = up + iB.w, top = h1 + .55, d0 = IN * h0 / (top - h0), d1 = min(IN * h1 / (top - h1), d0 + 6.5), d = mix(d0, d1, position.y * .5 + .5);
    vec2 n = iB.xy, t = vec2(n.y, -n.x);
    p = s.xz + n * d + t * position.x * iB.z * (1. + d / IN) * 1.08;
    q = vec4(position.x * 1.08 * (IN + d), d, IN + d, 1. + high);
    g = vec3(h0, h1, top);
    c = vec4(uPane, s.w * clamp(1.15 - h0 * .12, 0., 1.));
  }
  if (c.w < .01) return;
  gl_Position = vec4((p - uFloorP.xy) * uFloorP.z * 2. - 1., 0., 1.);
}
`
const POOL_FS = /* glsl */ `
in vec4 q;
flat in vec4 c;
flat in vec3 g;
out vec4 o;
const float IN = 2.6;
void main() {
  float I, high;
  if (q.w < .5) {
    float r = length(q.xy), n = texture(uNoise, q.xy * .13 + c.xy).r;
    I = smoothstep(1., .12, r + (n - .5) * .30);
    I = mix(I * I, I, .4);
    high = q.z;
  } else {
    float d = q.y, x = q.x / q.z, y = (g.z * d / (IN + d) - g.x) / max(g.y - g.x, .1), bar = smoothstep(.045, .085, abs(x)) * smoothstep(.03, .06, abs(y - .62));
    I = smoothstep(1.06, .92, abs(x)) * smoothstep(-.04, .06, y) * smoothstep(1.04, .90, y) * mix(.35, 1., bar) * 1.15 / (1. + d * .36);
    high = q.w - 1.;
  }
  I *= c.a;
  if (I < .012) discard;
  o = vec4(c.rgb * I, high);
}
`
/** Two headlamps each. The beams of the player reach farther than those of pencils. */
const BEAM_VS = /* glsl */ `
in vec2 position;
in vec4 iA;
out vec2 q;
flat out vec3 g;
void main() {
  float s = sin(iA.w), c = cos(iA.w), me = gl_InstanceID == 0 ? 1. : 0., L = mix(26., 54., me);
  q = vec2(position.x * L * .30, (position.y * .5 + .5) * L);
  vec2 p = iA.xz + vec2(s, c) * (q.y + 1.7) + vec2(c, -s) * q.x;
  g = vec3(L, mix(.42, 1., me) * uLit, clamp((iA.y - uFloorP.w) / 51., 1. / 255., 1.));
  gl_Position = vec4((p - uFloorP.xy) * uFloorP.z * 2. - 1., 0., 1.);
}
`
const BEAM_FS = /* glsl */ `
in vec2 q;
flat in vec3 g;
out vec4 o;
void main() {
  float I = 0.;
  for (int i = -1; i < 2; i += 2) {
    float w = .36 + q.y * .098, x = abs(q.x - float(i) * (.62 + q.y * .105));
    I += smoothstep(w * 1.45, w * .45, x);
  }
  I = min(I * .80, 1.) * smoothstep(0., 1.6, q.y) * smoothstep(g.x, g.x * .22, q.y) * g.y;
  if (I < .012) discard;
  o = vec4(vec3(1., .93, .74) * I, g.z);
}
`

/** The paper of the thing again, exactly where the sheet has it. */
const GLASS_VS = /* glsl */ `
in vec3 position;
in vec4 aN, aC, qCtr;
in vec2 qId;
out vec3 vW, vN;
out vec4 vC;
out vec2 vQ;
void main() {
  int id = int(qId.x * 65535. + .5);
  vec4 o0 = ob(id, 0);
  vec3 p = position, n = aN.xyz, u = qCtr.xyz * -163.835, c = p - u;
  float lamp = mod(floor(aN.w * 127. + .5), 32.) > 3. ? 1. : 0., on = uLit, seed = floor(qId.y * 65535. + .5);
  if (o0.w > .5) {
    play(c, u, n, seed, id, o0, 0, float(id) * 3.17 + seed);
    p = c + u;
  } else p = sway(p, id, o0);
  if (o0.w < .5 || o0.w > 1.5 && o0.w < 2.5) p = upright(p, popUp(id, o0));
  on *= 1. - smoothstep(0., .3, gAge);
  if (lamp < .5) on *= home(id, o0.xy);
  vC = vec4(aC.rgb, lamp);
  vW = p;
  vN = n;
  vQ = vec2(on, fract(float(id) * .618 + seed * .0137));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  if (on < .01 || length(position.xz - uReveal.xy) > uReveal.z - 5. || (id > 0 && torn(o0.w < .5 ? qCtr.xyz * 163.835 + position : gAt0))) gl_Position = vec4(2., 2., 2., 1.);
}
`
const AWAY = /* glsl */ `
uniform sampler2D uSheet, uDepth;
uniform vec4 uCam;
uniform vec2 uView, uOut;
uniform vec3 uPaper, uInk;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
`
const GLASS_FS =
  AWAY +
  /* glsl */ `
in vec3 vW, vN;
in vec4 vC;
in vec2 vQ;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uView); // with two players there are two pages side by side
  float z = away(gl_FragCoord.z);
  if (z > away(texture(uDepth, s).r) * 1.004 + .07) discard;
  float pen = texture(uSheet, s).a, face = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
  vec4 n = texture(uNoise, vec2(vW.x + vW.z, vW.y) * .21 + vQ.y * 7.), t = texture(uNoise, gl_FragCoord.xy / max(1., uOut.y / 900.) / 256.);
  // behind a window a thin wash of yellow; a lamp is bare paper in the middle, and its own colour round the edge
  vec3 c = vC.w < .5 ? mix(uPane, vec3(1., .95, .80), .42 * smoothstep(.35, .75, n.r)) * (.90 + .16 * vQ.y) : mix(vC.rgb, vec3(1., .97, .86), .72 * smoothstep(.35, 1., face) * (.8 + .4 * n.r));
  c = ON_PAPER(min(mix(uPane * .10 + c * .95, vC.rgb * .14 + c * .92, vC.w), 1.)) * (1. + (t.g - .5) * .09);
  o = vec4(mix(c, uInk, clamp(pen, 0., 1.) * .86), vQ.x);
}
`
/** The ink has been lifted round a light, a little farther than was meant. */
const HALO_VS = /* glsl */ `
in vec2 position;
in vec4 iA, iB, iC;
in vec2 iD;
out vec2 q;
flat out vec4 c;
flat out vec2 g;
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  if (distance(iA.xyz, cameraPosition) > (COARSE > 2 && iC.w < .5 ? 90. : 260.)) return;
  vec4 s = shining(iA.xyz, int(iD.x + .5), iC.w, iD.y), p = viewMatrix * vec4(s.xyz + vec3(iB.x, 0., iB.y) * .12, 1.);
  float z = -p.z, size = sqrt(iB.z * iB.w), R = iC.w > .5 ? .35 + size * 3.6 : .5 + size * 1.7;
  R = max(R, z * .008);
  c = vec4(iC.w > .5 ? mix(iC.rgb / max(1., iC.r), vec3(1., .9, .7), .25) : uPane, s.w * (iC.w > .5 ? .20 + .34 * power(iB.zw) : .24) * mix(.35, 1., smoothstep(90., 20., z)) * smoothstep(260., 150., z));
  q = position;
  g = vec2(z, iD.y * .37);
  p.xy += position * R;
  if (c.w > .012 && z > .6) gl_Position = projectionMatrix * p;
}
`
const HALO_FS = /* glsl */ `
in vec2 q;
flat in vec4 c;
flat in vec2 g;
void main() {
  float r = length(q);
  if (r > 1.) discard;
  vec4 n = texture(uNoise, q * .15 + g.y), m = texture(uNoise, q * .43 + g.y);
  float e = r + (n.r - .5) * .20 + (m.r - .5) * .07, I = (exp(-r * r * 6.) * .72 + .28 * (1. - r)) * smoothstep(.86, .72, e), see = smoothstep(-1.6, .2, far(mine()) - g.x);
  I *= (.78 + .44 * m.g) * c.w * see;
  float ring = smoothstep(.70, .80, e) * smoothstep(.90, .83, e) * .10 * c.w * see * smoothstep(50., 12., g.x);
  if (I + ring < .004) discard;
  LIGHT(c.rgb * I, I * .45 + ring)
}
`
/**
 * A light in a wet road. Every stone lies a little differently, so instead of one picture of the lantern there is a long stripe towards the reader: whole in the middle, breaking up into dabs at its ends, and shorter and clearer in a puddle.
 * The quad covers the stripe, from the foot of the light down past its mirror image. What each point of it shows is worked out there: how would a stone have to lie here to throw this light into the eye, and how far is that from how it lies?
 */
const SHINE_VS = /* glsl */ `
in vec2 position;
in vec4 iA, iB, iC;
in vec2 iD;
flat out vec4 c, l;
flat out float size;
out float aside;
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  float off = distance(iA.xz, cameraPosition.xz);
#if COARSE > 2 // on a phone nobody can tell the far ones apart, and the weakest devices only show the lanterns close by
  if (off > (WEAK > 0 ? (iC.w > .5 ? 60. : 0.) : iC.w > .5 ? 100. : 50.)) return;
#endif
  if (off > 125.) return;
  vec4 s = shining(iA.xyz, int(iD.x + .5), iC.w, iD.y), foot = viewMatrix * vec4(s.x, iA.w, s.z, 1.), deep = viewMatrix * vec4(s.x, 2. * iA.w - s.y, s.z, 1.);
  float z = -foot.z, fx = projectionMatrix[0][0], fy = projectionMatrix[1][1];
  size = clamp(iB.z, .16, .8);
  c = vec4(iC.w > .5 ? iC.rgb / max(1., iC.r) : uPane, s.w * uWet.x * (iC.w > .5 ? sqrt(power(iB.zw)) : .55) * smoothstep(120., 60., z));
  l = vec4(s.xyz, iA.w);
  vec2 a = foot.xy / z * vec2(fx, fy), b = deep.xy / -deep.z * vec2(fx, fy);
  float t = position.y * .5 + .5, low = max(b.y - .42 * fy, -1.02), wide = mix(size / -deep.z + .15, size / z + .022, t) * fx;
  aside = position.x;
  if (c.w < .02 || z < 1. || deep.z > -1. || a.y < -1. || low > a.y) return;
  gl_Position = vec4(mix(b.x + (b.x - a.x) * .3, a.x, t) + position.x * wide, mix(low, a.y + .01, t), 0., 1.);
}
`
const SHINE_FS = /* glsl */ `
flat in vec4 c, l;
flat in float size;
in float aside;
void main() {
  ivec2 me = mine();
  vec2 s = (vec2(me) + .5) / uRes;
  float z = far(me);
  if (z > 170.) discard;
  vec3 G = (uBack * vec4(vec3((s * 2. - 1.) / uCam.zw, -1.) * z, 1.)).xyz, n = cross(dFdx(G), dFdy(G)), E = cameraPosition - G, T = l.xyz - G;
  n *= sign(n.y) / max(length(n), 1e-6);
  if (n.y < .93 || G.y > l.w + 1.6 || G.y < l.w - 7.) discard;
  float long_ = length(T), wide = size / long_ * .55;
  E = normalize(E);
  vec3 H = normalize(E + T / long_);
  vec2 lie = H.xz / max(H.y, .05) - n.xz / n.y, way = normalize(G.xz - cameraPosition.xz);
  float along = abs(dot(lie, way)), across = dot(lie, vec2(way.y, -way.x));
  // no stone lies as badly as that. On the quay forty of these stripes lie on top of each other, and most points of most of them end here
  if (along > .25 || abs(across) > wide * 2. + .18) discard;
#if COARSE > 2 // (coarse as it is there, half the noise will do)
  float pool = smoothstep(0., .05, texture(uNoise, G.xz * .021).r * .82 - .53 - .42 * (1. - uWet.x));
  vec4 r1 = texture(uNoise, G.xz * .33), r2 = texture(uNoise, G.zx * .71 + .2), r3 = r1;
#else
  float pool = puddle(G.xz);
  vec4 r1 = texture(uNoise, G.xz * .23), r2 = texture(uNoise, G.zx * .71 + .2), r3 = texture(uNoise, G.xz * .47 + .6);
#endif
  float wob = (r1.a - .5) * mix(.15, .04, pool) + (r2.r - .5) * mix(.13, .05, pool), fat = wide + mix(.020, .011, pool), run = along / mix(.25, .13, pool);
  float I = smoothstep(fat * 2., fat * .6, abs(across - wob)) * smoothstep(.34, .50, r3.r * .55 + r2.g * .12 + .55 * (1. - run)) * smoothstep(1., .7, run);
  I *= mix(.40, 1., pow(1. - E.y, 2.)) * mix(.70, 1., pool) * c.w * smoothstep(1., .8, abs(aside));
  if (I < .01) discard;
  vec3 light = mix(c.rgb, vec3(1.), .30 * I) * I;
  LIGHT(light, dot(light, vec3(.30)))
}
`
/** A star is a dot of white gouache, and it stays behind everything. */
const STAR_VS = /* glsl */ `
in vec2 position;
in vec4 iS;
in vec2 iL;
out vec2 q;
flat out vec3 c;
void main() {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * iS.xyz, 1.);
  float r = iS.w * uPx + 1.;
  q = position * r;
  c = vec3(iL.x * uDark.x * uDark.z * smoothstep(uMoon.w * 1.6, uMoon.w * 3.4, acos(clamp(dot(iS.xyz, uMoon.xyz), -1., 1.))), iL.y, iS.w * uPx);
  gl_Position = p.w > 0. && c.x > .01 ? vec4(p.xy / p.w + q / uRes * 2., 0., 1.) : vec4(2., 2., 2., 1.);
}
`
const STAR_FS =
  AWAY +
  /* glsl */ `
in vec2 q;
flat in vec3 c;
out vec4 o;
void main() {
  if (texture(uDepth, fract(gl_FragCoord.xy / uView)).r < .99999) discard;
  o = vec4(mix(vec3(.80, .86, 1.), vec3(1., .93, .78), c.y) * smoothstep(c.z + .7, c.z - .6, length(q)) * c.x, 1.);
}
`
