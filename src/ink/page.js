import * as THREE from 'three'
import { falling, FILL_VS, hand, LINE_VS, share, TOWN } from './cast.js'
import { FILL_FS, HATCH, HEAD, LINE_FS, LOOK, MIST_FS, MIST_VS } from './glsl.js'
import { GROUND_FS, GROUND_VS, PAGE_FS, PAGE_TOP, ROAD_FS, ROAD_VS, SHADE, SKY_FS, SKY_VS } from './glsl2.js'
import { PEN, SMEAR, uniforms as waxy } from './crayon.js'
import { WINDOWS } from './quick.js'
import { noiseTexture } from './textures.js'
import { weave } from './weave.js'
import { CHUNK, HCELL, OBJ_TEX } from '../kit/world.js'
import { Road } from '../core/road.js'

const V3 = (h) =>
  Array.isArray(h) ? new THREE.Vector3(...h) : new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)
const QUAD = new THREE.BufferGeometry().setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
)
const INKONLY = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.ZeroFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor
}
const TINTED = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor
}

export const DEFAULT_THEME = {
  medium: 0, // 0 pen and watercolour, 1 brush and ink, 2 white pencil on blueprint, 3 wax crayon
  style: null, // a style of its own that starts from one of these: docs/INK.md (a map sets it as theme.ink, and its ink colour as theme.pen)
  sun: [0.52, 0.72, 0.46],
  paper: 0xf6efdf,
  ink: 0x2b2730,
  dry: 0xd9d5d2,
  shade: 0xa2a6d6,
  haze: 0xeef0ee,
  glow: 0xffc65a,
  skyTop: 0x9cc4dc,
  skyLow: 0xf7e9cf,
  cloud: 0xffffff,
  hatch: [11, 1.0, 0.7, 0.14],
  wash: [0.92, 0.62, 0.26, 0.55],
  fog: [120, 430],
  line: 1,
  bleed: 3.2,
  edge: 0.55,
  grain: 0.09,
  vignette: 0.5,
  ridge: [],
  ridgeCol: [],
  ridgeDir: [0, 7, 0.4],
  sea: [0, 0],
  road: [1, 0, 1, 1],
  surf: {
    asphalt: 0xb9b3b8,
    cobble: 0xd6c3a6,
    grass: 0xa9b877,
    wood: 0xc79f6d,
    gravel: 0xcfc3ae,
    water: 0x5a93b8,
    concrete: 0xc4c2ba,
    sand: 0xe8d5a6,
    plaza: 0xe0cba8
  },
  accents: [0, 0xc8402f, 0x2f5fa8, 0xe39a2e, 0x3f8a5a, 0xffffff, 0x222222, 0xd96a8f]
}

/** The page: draws one map as a sketch into an off-screen sheet (rgb = colour, a = ink), then lays it on paper on screen. Hero things (the car, smoke) are drawn on top afterwards by the caller, against `depth`. */
export class Page {
  /** draft: only its shaders are wanted (rehearsal.js). */
  constructor(renderer, data, theme = {}, { quality = 1, draft = false } = {}) {
    this.gl = renderer
    renderer.autoClear = false
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    const T = (this.theme = { ...DEFAULT_THEME, ...theme, surf: { ...DEFAULT_THEME.surf, ...theme.surf } })
    this.data = data
    this.q = quality
    this.road = Road.from(data.road)
    this.scene = new THREE.Scene()
    this.scene.matrixWorldAutoUpdate = false
    this.noise = noiseTexture(draft)
    const W = data.nx * CHUNK,
      H = data.nz * CHUNK,
      f = THREE.FloatType
    this.objTex = new THREE.DataTexture(data.tex, 256 * OBJ_TEX, data.rows, THREE.RGBAFormat, f)
    this.objTex.needsUpdate = true
    // the whole table goes over now: once touch() has asked for a few rows, three.js sends only those, and houses would start out blank
    renderer.initTexture(this.objTex)
    this.hTex = new THREE.DataTexture(data.h, data.hw, data.hh, THREE.RedFormat, f)
    this.hTex.needsUpdate = true
    const rt = (n, m) =>
        new THREE.WebGLRenderTarget(n, m, {
          format: THREE.RedFormat,
          type: THREE.UnsignedByteType,
          depthBuffer: false,
          generateMipmaps: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter
        }),
      P = quality > 0 ? 1024 : 768,
      sc = P / Math.max(W, H)
    this.paintRT = rt(Math.round(W * sc), Math.round(H * sc))
    this.shadowRT = rt(Math.round(W * sc * 2), Math.round(H * sc * 2))
    const U = (this.u = {
      uTime: { value: 0 },
      uBoil: { value: 0 },
      uPx: { value: 1 },
      uWind: { value: 1 },
      uLineK: { value: T.line },
      uRes: { value: new THREE.Vector2(1, 1) },
      uSun: { value: new THREE.Vector3(...T.sun).normalize() },
      uObj: { value: this.objTex },
      uH: { value: this.hTex },
      uPaint: { value: this.paintRT.texture },
      uShadow: { value: this.shadowRT.texture },
      uGiant: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, -1e3)) },
      uGiants: { value: new THREE.Vector3(0, 0, -1) },
      uNoise: { value: this.noise },
      uH0: { value: new THREE.Vector4(data.x0, data.z0, HCELL, 0) },
      uP0: { value: new THREE.Vector4(data.x0, data.z0, 1 / W, 1 / H) },
      uFog: { value: new THREE.Vector4(T.fog[0], T.fog[1], 0, 0) },
      uReveal: { value: new THREE.Vector4(0, 0, 1e6, 0.05) },
      uDry: { value: V3(T.dry) },
      uShade: { value: V3(T.shade) },
      uHaze: { value: V3(T.haze) },
      uGlow: { value: V3(T.glow) },
      uHatch: { value: new THREE.Vector4(...T.hatch) },
      uWash: { value: new THREE.Vector4(...T.wash) },
      uFar: { value: 260 },
      uAcc: { value: T.accents.map(V3) },
      uPaper: { value: V3(T.paper) },
      uInk: { value: V3(T.ink) },
      uSkyTop: { value: V3(T.skyTop) },
      uSkyLow: { value: V3(T.skyLow) },
      uCloud: { value: V3(T.cloud) },
      uSurf: { value: ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete', 'sand', 'plaza'].map((k) => V3(T.surf[k])) },
      uRoad: { value: new THREE.Vector4(...T.road) },
      uSkySoak: { value: 0 },
      uDisc: { value: T.disc === false ? 0 : 1 },
      uBeam: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBeamD: { value: new THREE.Vector4(0, 1, 46, 1.6) },
      uEye: { value: new THREE.Vector4(0, 0, 0, 0) },
      uImpact: { value: new THREE.Vector4(0, 0, 0.5, 0.5) },
      uBeat: { value: 0 },
      uCrest: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // colour on its way down the street, and the jump of the town as it passes: Session._crests()
      uCrestK: { value: [new THREE.Vector4(), new THREE.Vector4()] },
      uStutter: { value: 1 }, // 0: nothing may flicker (somebody has switched the shaking off)
      // who is drawn, and with what kind of hand: cast.js. Whoever is not the town brings numbers of his own
      uRole: { value: TOWN },
      uStands: { value: new THREE.Vector2(1, 0) },
      ...falling(),
      uBones: { value: null },
      uBeside: { value: new THREE.Vector2(1, 1) },
      uOwn: { value: new THREE.Vector3(0, 0, 1) },
      uTint: { value: false },
      uPencil: { value: 0 },
      uShy: { value: 0 },
      uScarf: { value: new THREE.Vector2() },
      ...hand(TOWN, T.medium),
      uRidge: { value: [0, 1, 2, 3, 4].map((i) => new THREE.Vector4(...(T.ridge[i] || [-9, 0, 1, 0]))) },
      uRidgeCol: { value: [0, 1, 2, 3, 4].map((i) => V3(T.ridgeCol[i] ?? 0xffffff)) },
      uRidgeDir: { value: new THREE.Vector4(...T.ridgeDir, T.medium === 2 ? 1 : 0) },
      ...(T.medium === 3 ? waxy(T, V3) : {}),
      ...T.style?.uniforms?.(T, V3, THREE, data)
    })
    const wax = T.medium === 3,
      ink = (this.ink = T.style)
    this.pen = ink?.pen || (wax ? PEN : INKONLY)
    this.smear = ink?.smear || (wax ? SMEAR : TINTED) // how lines, and how marks, go down on the sheet
    const defines = (this.defines = { MEDIUM: T.medium, ...ink?.defines }),
      mk = (vs, fs, o = {}) =>
        new THREE.RawShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: weave(HEAD + vs, ink),
          fragmentShader: weave(HEAD + HATCH + LOOK + fs, ink),
          uniforms: o.uniforms ? { ...U, ...o.uniforms } : U,
          defines: { ...defines, ...o.defines },
          ...(o.state || {})
        })
    this.make = mk
    this.head = weave(HEAD, ink)
    // On Windows a program less counts for more than a question less in it, so everybody shares one for paper and one for strokes. Elsewhere the town has these two to itself, which leaves a little less to do for every corner of a house
    const own = WINDOWS ? {} : { ONLY: 'TOWN' }
    this.matFill = mk(FILL_VS, ink?.fill ?? FILL_FS, { defines: own, state: { blending: THREE.NoBlending } })
    this.matLine = mk(LINE_VS, LINE_FS, { defines: own, state: { ...this.pen, side: THREE.DoubleSide } })
    this.matTint = mk(LINE_VS, LINE_FS, {
      uniforms: { uTint: { value: true } },
      defines: own,
      state: { ...(ink?.tint || (wax ? PEN : TINTED)), side: THREE.DoubleSide }
    })
    this.matGround = mk(GROUND_VS, ink?.ground ? SHADE + ink.ground : GROUND_FS, { state: { blending: THREE.NoBlending } })
    this.matRoad = mk(ROAD_VS, ink?.road ? SHADE + ink.road : ROAD_FS, {
      state: { blending: THREE.NoBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }
    })
    this.matSky = mk(ink?.skyVertex ?? SKY_VS, ink?.sky ? SHADE + ink.sky : SKY_FS, {
      state: { blending: THREE.NoBlending, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide }
    })
    this.actors = new Set() // everybody whose bones have to be moved before a picture (actors.js)
    this._chunks()
    this._ground()
    this._road()
    const sky = new THREE.Mesh(QUAD, this.matSky)
    sky.frustumCulled = false
    sky.renderOrder = 5
    this.scene.add(sky)
    this._shadow()
    this._paint()
    this._final()
    this.ink?.begin?.(this)
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.sph = new THREE.Sphere()
    this.shadowDirty = true
    this.info = { calls: 0, tris: 0 }
  }
  /** Mist is only made where there is some. */
  get matMist() {
    return (this.mist ||= this.make(MIST_VS, MIST_FS, { state: { ...this.smear, side: THREE.DoubleSide } }))
  }
  _mesh(g, m, order, cx, cy, cz, r) {
    const o = new THREE.Mesh(g, m)
    o.frustumCulled = false
    o.matrixAutoUpdate = false
    o.renderOrder = order
    o.userData = { c: new THREE.Vector3(cx, cy, cz), r }
    g.boundingSphere = new THREE.Sphere(o.userData.c, r) // or three.js would measure every shape, corner by corner, before it sorts them
    this.scene.add(o)
    return o
  }
  _chunks() {
    const D = this.data,
      strip = (n) => {
        const q = [],
          ix = []
        for (let i = 0; i <= n; i++) q.push(i / n, -1, i / n, 1)
        for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
        return [new THREE.BufferAttribute(new Float32Array(q), 2), new THREE.BufferAttribute(new Uint16Array(ix), 1)]
      }
    this.strips = [strip(5), strip(2), strip(1)]
    this.chunks = []
    const heap = (p, s, x, id) => {
      const ib = new THREE.InstancedInterleavedBuffer(p, 6, 1)
      return {
        n: p.length / 6,
        a: {
          aA: new THREE.InterleavedBufferAttribute(ib, 3, 0),
          aB: new THREE.InterleavedBufferAttribute(ib, 3, 3),
          qS: share(s, 4, true),
          qX: share(x, 4, true),
          qId: share(id, 2, true)
        }
      }
    }
    // one copy of the strokes on the graphics card, however many shapes they are drawn with
    const lines = (S, st) => {
      const g = new THREE.InstancedBufferGeometry()
      g.setAttribute('aQ', st[0])
      g.setIndex(st[1])
      for (const k in S.a) g.setAttribute(k, S.a[k])
      g.instanceCount = S.n
      return g
    }
    this._lines = { heap, lines }
    for (const c of D.chunks) {
      const cx = D.x0 + (c.i + 0.5) * CHUNK,
        cz = D.z0 + (c.j + 0.5) * CHUNK,
        cy = (c.y0 + c.y1) / 2,
        r = c.far ? 1e5 : Math.max(c.r, Math.hypot(CHUNK * 0.71, 0)) + Math.max(0, (c.y1 - c.y0) / 2) + 4,
        o = { c, cx, cz, fill: null, near: null, far: null, thin: null, tint: null, tintThin: null, mist: null, long: null, short: null }
      if (c.idx.length) {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', share(c.pos, 3))
        g.setAttribute('aN', share(c.nrm, 4))
        g.setAttribute('aC', share(c.col, 4))
        g.setAttribute('qId', share(c.id, 2))
        g.setAttribute('qCtr', share(c.ctr, 4))
        g.setIndex(new THREE.BufferAttribute(c.idx, 1))
        o.fill = this._mesh(g, this.matFill, 1, cx, cy, cz, r)
      }
      if (c.lp.length) {
        const S = heap(c.lp, c.ls, c.lx, c.lid)
        o.near = this._mesh(lines(S, this.strips[0]), this.matLine, 10, cx, cy, cz, r)
        o.far = this._mesh(lines(S, this.strips[1]), this.matLine, 10, cx, cy, cz, r)
        o.thin = this._mesh(lines(S, this.strips[2]), this.matLine, 10, cx, cy, cz, r)
      } // the same strokes with 5, 2 and 1 bends: close, middling, far
      if (c.mist) {
        const g = new THREE.BufferGeometry(),
          M = c.mist
        g.setAttribute('position', share(M.pos, 3))
        g.setAttribute('aC', share(M.col, 4))
        g.setAttribute('qId', share(M.id, 2))
        g.setIndex(new THREE.BufferAttribute(M.idx, 1))
        o.mist = this._mesh(g, this.matMist, 11.5, cx, cy, cz, r)
      }
      if (c.tp.length) {
        const S = heap(c.tp, c.ts, c.tx, c.tid)
        o.tint = this._mesh(lines(S, this.strips[0]), this.matTint, 11, cx, cy, cz, r)
        o.tintThin = this._mesh(lines(S, this.strips[2]), this.matTint, 11, cx, cy, cz, r)
      }
      this.chunks.push(o)
    }
  }
  /** The first time a chunk comes close: its strokes in two piles. Those longer than 60 cm get five bends, the rest (more than half: louvres, letters, leaves) one, which nobody can tell. */
  _split(o) {
    const c = o.c,
      n = c.lp.length / 6,
      L = [],
      S = []
    for (let i = 0; i < n; i++) {
      const k = i * 6,
        p = c.lp
      ;(Math.hypot(p[k + 3] - p[k], p[k + 4] - p[k + 1], p[k + 5] - p[k + 2]) > 0.6 ? L : S).push(i)
    }
    const take = (l) => {
        const p = new Float32Array(l.length * 6),
          s = new Uint8Array(l.length * 4),
          x = new Uint8Array(l.length * 4),
          id = new Uint16Array(l.length * 2)
        l.forEach((i, j) => {
          for (let k = 0; k < 6; k++) p[j * 6 + k] = c.lp[i * 6 + k]
          for (let k = 0; k < 4; k++) {
            s[j * 4 + k] = c.ls[i * 4 + k]
            x[j * 4 + k] = c.lx[i * 4 + k]
          }
          id[j * 2] = c.lid[i * 2]
          id[j * 2 + 1] = c.lid[i * 2 + 1]
        })
        return this._lines.heap(p, s, x, id)
      },
      u = o.near.userData
    o.long = this._mesh(this._lines.lines(take(L), this.strips[0]), this.matLine, 10, u.c.x, u.c.y, u.c.z, u.r)
    o.short = this._mesh(this._lines.lines(take(S), this.strips[2]), this.matLine, 10, u.c.x, u.c.y, u.c.z, u.r)
  }
  _ground() {
    const D = this.data,
      n = CHUNK / HCELL,
      ix = [],
      ix2 = []
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i
        ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
      }
    for (let j = 0; j < n; j += 2)
      for (let i = 0; i < n; i += 2) {
        const k = j * (n + 1) + i,
          s = 2 * (n + 1)
        ix2.push(k, k + s, k + 2, k + 2, k + s, k + s + 2)
      }
    const idx = new THREE.BufferAttribute(new Uint16Array(ix), 1)
    this.groundLo = new THREE.BufferAttribute(new Uint16Array(ix2), 1)
    {
      const a = []
      for (let j = 0; j < n; j += 4)
        for (let i = 0; i < n; i += 4) {
          const k = j * (n + 1) + i,
            s = 4 * (n + 1)
          a.push(k, k + s, k + 4, k + 4, k + s, k + s + 4)
        }
      this.groundFar = new THREE.BufferAttribute(new Uint16Array(a), 1)
    }
    this.groundHi = idx
    this.tiles = []
    const g0 = (i, j) => D.h[Math.min(D.hh - 1, Math.max(0, j)) * D.hw + Math.min(D.hw - 1, Math.max(0, i))]
    for (let b = 0; b < D.nz; b++)
      for (let a = 0; a < D.nx; a++) {
        const p = new Float32Array((n + 1) * (n + 1) * 3),
          q = new Float32Array((n + 1) * (n + 1) * 4)
        let y0 = 1e9,
          y1 = -1e9,
          k = 0
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++, k++) {
            const gi = a * n + i,
              gj = b * n + j,
              y = g0(gi, gj),
              w = gj * D.hw + gi
            p[k * 3] = D.x0 + gi * HCELL
            p[k * 3 + 1] = y
            p[k * 3 + 2] = D.z0 + gj * HCELL
            const dx = g0(gi - 1, gj) - g0(gi + 1, gj),
              dz = g0(gi, gj - 1) - g0(gi, gj + 1),
              l = Math.hypot(dx, 2 * HCELL, dz)
            q[k * 4] = dx / l
            q[k * 4 + 1] = dz / l
            q[k * 4 + 2] = D.edge[w]
            q[k * 4 + 3] = D.surf[w]
            y0 = Math.min(y0, y)
            y1 = Math.max(y1, y)
          }
        if (D.waterY !== undefined && y1 < D.waterY - 3) continue
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(p, 3))
        g.setAttribute('aG', new THREE.BufferAttribute(q, 4))
        g.setIndex(idx)
        this.tiles.push(
          this._mesh(g, this.matGround, 2, D.x0 + (a + 0.5) * CHUNK, (y0 + y1) / 2, D.z0 + (b + 0.5) * CHUNK, CHUNK * 0.72 + (y1 - y0) / 2)
        )
      }
  }
  /** The road in lengths of 40 m. Every row knows the nearest place where the surface changes, how far away it is and what lies on either side, so the shader can draw one ragged join there. */
  _road() {
    const NAMES = ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete', 'sand', 'plaza'],
      R = this.road,
      seg = 40,
      N = Math.ceil(R.length / seg),
      A = 5,
      step = 2
    this.roadMeshes = []
    const q = {},
      kind = (s) => {
        R.at(s, 0, q)
        return R.kinds.length ? Math.max(0, NAMES.indexOf(R.kinds[R.kind[q.i]])) : 0
      },
      cuts = []
    for (let s = 0, k = kind(R.length - 0.5); s < R.length; s += 0.5) {
      const n = kind(s)
      if (n !== k) cuts.push({ s, a: k, b: n })
      k = n
    }
    const near = (s) => {
        let best = null,
          bt = 1e9
        for (const c of cuts) {
          let t = s - c.s
          if (t > R.length / 2) t -= R.length
          if (t < -R.length / 2) t += R.length
          if (Math.abs(t) < Math.abs(bt)) {
            bt = t
            best = c
          }
        }
        return best
      },
      from = (c, s) => {
        let t = s - c.s
        if (t > R.length / 2) t -= R.length
        if (t < -R.length / 2) t += R.length
        return t
      }
    for (let c = 0; c < N; c++) {
      const s0 = c * seg,
        s1 = Math.min(R.length, s0 + seg),
        m = Math.max(1, Math.round((s1 - s0) / step)),
        p = [],
        a = [],
        e = [],
        ix = []
      let mx = 0,
        my = 0,
        mz = 0,
        rows = 0,
        cut = near(s0)
      const row = (s, join) => {
        const k = kind(s)
        for (let j = 0; j < A; j++) {
          const d = (j / (A - 1) - 0.5) * (q.w + 0.5)
          p.push(q.x + Math.cos(q.yaw) * d, q.y + Math.tan(q.bank) * d + 0.012, q.z - Math.sin(q.yaw) * d)
          a.push(s, d, q.w, k)
          if (cut) e.push(cut.a, cut.b, from(cut, s))
          else e.push(k, k, 99)
          if (join && j < A - 1) {
            const o = (rows - 1) * A + j
            ix.push(o, o + A, o + 1, o + 1, o + A, o + A + 1)
          }
        }
        rows++
      }
      for (let i = 0; i <= m; i++) {
        const s = s0 + ((s1 - s0) * i) / m,
          n = near(s)
        if (n !== cut && i) {
          row(s, true)
          cut = n
          row(s, false)
        } else {
          cut = n
          row(s, i > 0)
        }
      }
      for (let i = 0; i < p.length; i += 3) {
        mx += p[i]
        my += p[i + 1]
        mz += p[i + 2]
      }
      const k = p.length / 3,
        g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3))
      g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(a), 4))
      g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(e), 3))
      g.setIndex(ix)
      this.roadMeshes.push(this._mesh(g, this.matRoad, 3, mx / k, my / k, mz / k, seg * 0.62 + 10))
    }
  }
  _shadow() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.data.shadow, 3))
    this.shScene = new THREE.Scene()
    const m = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader:
          HEAD +
          'in vec3 position; void main() { vec4 o = ob(int(position.z + .5), 0); vec2 p = (position.xy - uP0.xy) * uP0.zw * 2. - 1.; gl_Position = o.w > .5 ? vec4(2., 2., 2., 1.) : vec4(p, 0., 1.); }',
        fragmentShader: 'precision mediump float; out vec4 o; void main() { o = vec4(1.); }'
      }),
      s = new THREE.Mesh(g, m)
    s.frustumCulled = false
    this.shScene.add(s)
    this.ortho = new THREE.Camera()
  }
  _paint() {
    const n = (this.stampMax = 96),
      g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    this.stampA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)
    this.stampA.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aD', this.stampA)
    g.instanceCount = 0
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      vertexShader:
        HEAD +
        'in vec3 position; in vec4 aD; out vec4 v; void main() { vec2 w = aD.xy + position.xy * aD.z; v = vec4(position.xy, aD.w, aD.x * .013 + aD.y * .029); gl_Position = vec4((w - uP0.xy) * uP0.zw * 2. - 1., 0., 1.); }',
      fragmentShader:
        HEAD +
        'in vec4 v; out vec4 o; void main() { float a = atan(v.y, v.x), r = length(v.xy), n = texture(uNoise, v.xy * .16 + v.w).r * .5 + texture(uNoise, v.xy * .42 + v.w).r * .25; float k = 1. - smoothstep(.3, 1., r + n * .55 - .2); o = vec4(k * v.z); }'
    })
    this.stampMesh = new THREE.Mesh(g, m)
    this.stampMesh.frustumCulled = false
    this.stScene = new THREE.Scene()
    this.stScene.add(this.stampMesh)
    this.stamps = [] // colour that is spreading just now
    this.spreading = null // the same for the moment that the flip-book shows, while it is open
    this.washAll = 0
  }
  _final() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: this.ink?.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: !!this.ink?.mips,
      samples: this.q > 1 && this.theme.medium !== 3 ? (this.ink?.samples ?? 4) : 0
    })
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter
    this.depth = this.rt.depthTexture
    const T = this.theme
    this.fu = {
      ...this.u,
      uSheet: { value: this.rt.texture },
      uDepth: { value: this.rt.depthTexture },
      uCam: { value: new THREE.Vector4(0.2, 900, 1, 1) },
      uMix: { value: new THREE.Vector4(T.bleed, T.edge, T.grain, T.vignette) },
      uSpeed: { value: new THREE.Vector4(0, 0, 0, 0) },
      uOut: { value: new THREE.Vector2(1, 1) },
      uFade: { value: 0 },
      uErase: { value: 0 }
    }
    this.finalScene = new THREE.Scene()
    this.matPage = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.fu,
      defines: { MEDIUM: T.medium, ...(this.q > 1 ? { FINE: 1 } : {}), ...this.ink?.defines }, // FINE: there is time for the expensive version
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      vertexShader: 'in vec3 position; out vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: weave(HEAD + (this.ink?.page ? PAGE_TOP + this.ink.page : PAGE_FS), this.ink)
    })
    const m = new THREE.Mesh(QUAD, this.matPage)
    m.frustumCulled = false
    this.finalScene.add(m)
  }
  /** Size of the sheet in pixels (the drawing can be coarser than the screen) and of the screen. */
  setSize(w, h, outW, outH) {
    w = Math.max(16, Math.round(w))
    h = Math.max(16, Math.round(h))
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h)
    this.u.uRes.value.set(w, h)
    this.u.uPx.value = Math.max(0.55, Math.min(w, h * 1.5) / 1000)
    this.fu.uOut.value.set(outW, outH)
  }
  // ---- colour
  /** Let colour soak in at x z: it grows to radius r over `t` seconds. */
  soak(x, z, r, strength = 1, t = 1.7) {
    if (this.stamps.length >= this.stampMax) this.stamps.shift()
    this.stamps.push({ x, z, r, k: strength, t: 0, T: t })
  }
  /** 0 empty sheet, 1 fully painted */
  washSheet(v) {
    this.washAll = v
    this.washDirty = true
  }
  _stampStep(dt) {
    const gl = this.gl
    if (this.washDirty) {
      gl.setRenderTarget(this.paintRT)
      gl.setClearColor(new THREE.Color(this.washAll, this.washAll, this.washAll), 1)
      gl.clear(true, false, false)
      this.washDirty = false
      gl.setRenderTarget(null)
    }
    if (!this.stamps.length) return
    const a = this.stampA.array
    let n = 0
    for (const s of this.stamps) {
      s.t += dt
      const k = Math.min(1, s.t / s.T),
        e = 1 - (1 - k) ** 2.2
      a[n * 4] = s.x
      a[n * 4 + 1] = s.z
      a[n * 4 + 2] = s.r * (0.35 + 0.65 * e)
      a[n * 4 + 3] = s.k * Math.min(1, 0.25 + e)
      n++
    }
    this.stampA.needsUpdate = true
    this.stampMesh.geometry.instanceCount = n
    gl.setRenderTarget(this.paintRT)
    gl.render(this.stScene, this.ortho)
    gl.setRenderTarget(null)
    this.stamps = this.stamps.filter((s) => s.t < s.T)
  }
  /** After changing object id's six texels in data.tex. */
  touch(id) {
    this.objTex.addUpdateRange(id * OBJ_TEX * 4, OBJ_TEX * 4)
    this.objTex.needsUpdate = true
  }
  // ---- a frame
  /** One circle round all the circles of a giant's shadow. Without the first of them there is no shadow. */
  _giant() {
    const C = this.u.uGiant.value.filter((c) => c.z > 0),
      all = this.u.uGiants.value
    all.z = -1
    if (this.u.uGiant.value[0].z <= 0) return
    all.x = C.reduce((s, c) => s + c.x, 0) / C.length
    all.y = C.reduce((s, c) => s + c.y, 0) / C.length
    for (const c of C) all.z = Math.max(all.z, Math.hypot(c.x - all.x, c.y - all.y) + c.z + 0.4)
  }
  /** Draw the sheet. dt = real seconds (for colour soaking in; null: this frame has been drawn once already, from somewhere else), time = game clock. */
  draw(camera, time, dt) {
    const gl = this.gl,
      U = this.u
    U.uTime.value = time
    U.uBoil.value = Math.floor(performance.now() / 125) % 5
    if (this.freeze) U.uBoil.value = 0
    this._giant()
    if (dt !== null) this._stampStep(dt)
    if (this.shadowDirty) {
      gl.setRenderTarget(this.shadowRT)
      gl.setClearColor(0, 1)
      gl.clear(true, false, false)
      gl.render(this.shScene, this.ortho)
      gl.setRenderTarget(null)
      this.shadowDirty = false
    }
    this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.m4)
    const cp = camera.position,
      far = (this.q > 1 ? 1 : this.q > 0 ? 0.86 : 0.68) * (this.ink?.reach ?? 1) * (this.reach ?? 1), // a style in which the distance goes under anyway need not draw it
      vis = (o) => {
        this.sph.center.copy(o.userData.c)
        this.sph.radius = o.userData.r
        return this.frustum.intersectsSphere(this.sph)
      },
      drop = U.uFog.value.y * 1.15,
      all = (this.reach ?? 1) > 0.9 // somebody whose machine can not keep up (reach below 1, see pace.js) does without the finest strokes, without the careful ones right in front of them, and without careful mountains
    for (const c of this.chunks) {
      const any = c.fill || c.near || c.tint || c.mist
      if (!any) continue
      const v = vis(any),
        d = Math.max(0, Math.hypot(c.cx - cp.x, c.cz - cp.z) - CHUNK * 0.6) / far,
        fr = c.c.far,
        on = v && (fr || d < drop)
      if (c.mist) c.mist.visible = on
      if (fr) {
        if (c.fill) {
          c.fill.visible = on
          c.fill.geometry.setDrawRange(0, c.c.fc[2])
        }
        if (c.tint) {
          c.tint.visible = on
          c.tintThin.visible = false
        }
        if (c.near) {
          const m = all ? c.near : c.far
          c.near.visible = c.far.visible = c.thin.visible = false
          m.visible = on
          m.geometry.instanceCount = c.c.lc[3]
        }
        continue
      }
      if (c.fill) {
        c.fill.visible = on
        if (on) c.fill.geometry.setDrawRange(0, c.c.fc[this.wide ? 1 : d < 70 ? 2 : d < 190 ? 1 : 0])
      }
      if (c.tint) {
        c.tint.visible = on && d < 40
        c.tintThin.visible = on && d >= 40 && d < 220
      }
      if (c.near) {
        const n = c.c.lc[this.wide ? 1 : d < 28 && all ? 3 : d < 68 ? 2 : d < 155 ? 1 : 0],
          close = d < 24 && all && !this.wide,
          m = d < 60 && !this.wide ? c.far : c.thin
        c.near.visible = c.far.visible = c.thin.visible = false
        if (c.long) c.long.visible = c.short.visible = false
        if (on && n > 0) {
          if (close) {
            if (!c.long) this._split(c)
            c.long.visible = c.short.visible = true
          } else {
            m.visible = true
            m.geometry.instanceCount = n
          }
        }
      }
    }
    for (const t of this.tiles) {
      t.visible = vis(t)
      if (t.visible) {
        const d = Math.hypot(t.userData.c.x - cp.x, t.userData.c.z - cp.z)
        t.geometry.setIndex(d < 95 ? this.groundHi : d < 230 ? this.groundLo : this.groundFar)
      }
    }
    for (const t of this.roadMeshes) t.visible = vis(t)
    U.uFar.value = this.wide ? 1e7 : 210 * far + 60
    for (const a of this.actors) a.act(time)
    this.ink?.frame?.(this, camera)
    gl.setRenderTarget(this.rt)
    gl.setClearColor(0xffffff, 0)
    gl.clear(true, true, false)
    gl.render(this.scene, camera)
    this.info.calls = gl.info.render.calls
    this.info.tris = gl.info.render.triangles
    gl.setRenderTarget(null)
    this.fu.uCam.value.set(camera.near, camera.far, camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
    this.ink?.wash?.(this, camera)
    gl.render(this.finalScene, this.ortho)
  }
  dispose() {
    for (const s of [this.scene, this.shScene, this.stScene]) s.traverse((o) => o.geometry?.dispose())
    for (const t of [this.paintRT, this.shadowRT, this.rt, this.objTex, this.hTex, this.noise]) t.dispose()
    for (const k of Object.keys(this)) if (k.startsWith('mat')) this[k].dispose?.()
    this.mist?.dispose()
    this.ink?.dispose?.(this.u, this)
  }
}
