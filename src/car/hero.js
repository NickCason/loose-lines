import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { file } from '../core/file.js'
import { HEAD } from '../ink/glsl.js'
import { SHADOW } from '../ink/crayon.js'
import { INK_LINES_VS, INK_LINES_FS } from '../ink/glsl3.js'

const V3 = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)
// kind: 0 paint 1 second paint 2 satin black 3 metal 4 rubber 5 rim 6 cloth 7 front lamp 8 rear lamp 9 glass 10 deep gap 11 helmet 12 harness webbing
const KINDS = {
  paint: 0,
  paint2: 1,
  carbon: 2,
  metal: 3,
  rubber: 4,
  rim: 5,
  fabric: 6,
  lamp_front: 7,
  lamp_rear: 8,
  glass: 9,
  gap: 10,
  helmet: 11,
  belt: 12
}
const VS =
  HEAD +
  /* glsl */ `
in vec3 position, normal;
#ifdef USE_COL
in vec4 color;
#endif
uniform mat3 normalMatrix;
uniform mat4 uCarInv;
out vec3 vP, vN, vL;
out vec4 vCol;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vL = (uCarInv * w).xyz;
#ifdef USE_COL
  vCol = color;
#else
  vCol = vec4(1., 0., 0., 1.);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
// A marker rendering come to life: deep colour, one hard sun, and a reflected world of sky, horizon line and passing street, all in the inks of the map it drives through.
const FS =
  HEAD +
  /* glsl */ `
in vec3 vP, vN, vL;
in vec4 vCol;
out vec4 o;
uniform sampler2D uDepth, uShadow;
uniform vec2 uView;
uniform vec3 uPaint1, uPaint2, uRim, uEnvTop, uEnvLow, uEnvGround, uInkC, uPaperC, uShadeC, uGlowC;
uniform float uNight, uBrake, uBoostK, uFlow, uGrain, uFlake, uSee, uGhost;
uniform vec4 uLivery;
uniform vec4 uCam;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
} // metres from the eye. The car hides behind things at least a hand's breadth in front of it, so tyres never look sunk into a slope
float cast1(vec2 p) {
  return smoothstep(.3, .7, texture(uShadow, (p - uP0.xy) * uP0.zw).r);
}
vec3 envAt(vec3 d, float rough) {
  // Level 0 of the noise by hand: a reflection jumps from pixel to pixel, and the card would pick blurry copies in ragged patches.
  float y = d.y, soft = .6 * min(fwidth(y), .25), az = atan(d.x, d.z) / 6.2831853, n = textureLod(uNoise, vec2(az * 3. + uFlow * .015, y * .6 + .2), 0.).r;
  vec3 sky = mix(uEnvLow * 1.08, uEnvTop, smoothstep(.04, .62, y + (n - .5) * .16));
  sky = mix(sky, vec3(1.) * (1. - uNight * .55), smoothstep(.60 - rough * .2, .66 + rough * .2, n) * .62 * (1. - uNight));
  sky = mix(sky, uEnvTop * .72, smoothstep(.6, 1., y) * .5);
  float u = az * 22. + uFlow * .22, i = floor(u), next = smoothstep(1. - min(fwidth(u), 1.), 1., u - i); // one house of the passing street, melting into the next over a pixel
  float b = mix(textureLod(uNoise, vec2(i * .137, .37), 0.).r, textureLod(uNoise, vec2((i + 1.) * .137, .37), 0.).r, next), h = .03 + .30 * b * b;
  float st = smoothstep(h + .010 + rough * .12 + soft, h - .010 - rough * .12 - soft, y) * smoothstep(-.03, .0, y);
  vec3 wall = mix(uEnvGround, uEnvLow, .25 + .35 * fract(b * 7.3)) * .62;
  sky = mix(sky, wall, st * .85);
  vec3 gr = mix(uEnvGround * .80, uEnvGround * .42, smoothstep(0., -.7, y));
  float w = .012 + rough * .22 + soft;
  vec3 c = mix(gr, sky, smoothstep(-w, w, y));
  return mix(c, uInkC * .5, smoothstep(.055 + rough * .1, .0, abs(y + .022)) * .8 * (1. - rough));
}
vec3 L(vec3 c) {
  return c * c * (c * .305306 + .682171) + c * .012523;
} // screen colour -> light
void main() {
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (!gl_FrontFacing) n = -n;
  float ao = vCol.r, edge = vCol.g, nv = clamp(dot(n, v), 0., 1.), nl = dot(n, uSun), sun = (1. - cast1(vP.xz) * .86) * mix(1., .10, uNight);
  vec3 r = reflect(-v, n);
  float F = pow(1. - nv, 5.), rs = max(dot(r, uSun), 0.);
  vec3 up = L(mix(uEnvLow, uEnvTop, .45)), dn = L(uEnvGround), amb = mix(dn * .55, up, smoothstep(-.7, .9, n.y)) * (.35 + .65 * ao) * mix(.82, .55, uNight);
  float dl = max(nl, 0.) * sun * ao;
  vec3 S = vec3(1.95, 1.86, 1.70), c;
  float al = 1.;
#define ENV(rough) L(envAt(r, rough))
#if KIND < 2
  vec3 base = L(KIND == 0 ? uPaint1 : uPaint2);
  {
    float m = max(base.r, max(base.g, base.b));
    base = m * pow(base / max(m, 1e-3), vec3(1.25)) * 1.06;
  }
  float band = uLivery.w > .5 ? smoothstep(.0, .012, sin(dot(vL.zy, vec2(4.2, -5.6)) + 1.3) - .72) * step(.42, abs(vL.x)) : 0.;
  if (KIND == 0) base = mix(base, L(uLivery.rgb), band);
  float wrap = smoothstep(-.35, 1., nl) * sun;
  c = base * (amb * .74 + S * (dl * .92 + wrap * .12));
  float fl = texture(uNoise, vL.zy * 23. + vL.x * 19.).g;
  c += base * S * (pow(rs, 7.) * .34 + pow(rs, 28.) * uFlake * .9 * step(.80, fl)) * sun; // colour, then the glow and sparkle under the lacquer
  float k = clamp(.030 + .92 * F + .035 * (1. - nv), 0., 1.) * (.3 + .7 * ao);
  vec3 e = ENV(0.);
  float el = dot(e, vec3(.3, .55, .15));
  c = c * (1. - k) + e * k * (1.05 + 1.5 * smoothstep(.45, 1., el));
  c += S * (smoothstep(.9945, .9978, rs) * 2.6 + pow(rs, 160.) * .7) * sun;
  c += edge * (.07 + .26 * max(nl, 0.) * sun) * up;
#elif KIND == 2
  float wv = texture(uNoise, vL.zy * 9.).g;
  c = vec3(.012, .012, .014) * (.6 + .8 * wv) * (amb * 2.4 + S * dl * 1.6);
  c += ENV(.5) * (.028 + .42 * F) * (.4 + .6 * ao) + S * pow(rs, 22.) * .10 * sun + edge * .05 * up;
#elif KIND == 3 || KIND == 5
  vec3 tint = KIND == 5 ? L(uRim) : vec3(.56, .57, .60);
  c = ENV(.16) * tint * (1.25 + F) * (.25 + .75 * ao) + tint * (amb * .22 + S * dl * .22) + S * tint * pow(rs, 70.) * 1.8 * sun + edge * .08 * up;
#elif KIND == 4
  c = vec3(.014, .0135, .015) * (amb * 2.2 + S * dl * 1.7) + ENV(1.) * (.012 + .10 * F);
#elif KIND == 6
  c = vec3(.022, .021, .027) * (amb * 1.8 + S * dl);
#elif KIND == 11
  c = L(mix(uPaint2, vec3(.94), .15)) * (amb + S * dl * .6);
  c = mix(c, ENV(.05) * 1.3, .05 + .7 * F);
#elif KIND == 12
  c = L(uPaint1) * .8 * (amb * .8 + S * dl * .45);
#elif KIND == 7
  c = mix(vec3(.012, .013, .016), ENV(0.) * 1.4, .10 + .7 * F);
  c += vec3(1., .95, .82) * (vCol.b * (1.3 + uNight * 2.) + .10 + uNight * .7);
#elif KIND == 8
  c = vec3(.20, .004, .005) * (amb + .2) + ENV(0.) * (.05 + .6 * F);
  c += vec3(1.5, .05, .03) * (uBrake * 1.25 + .10 + uNight * .30) * (.5 + .5 * nv);
#elif KIND == 9
  c = ENV(0.) * (.07 + .93 * F) * 1.5 + vec3(.004, .005, .007);
  al = clamp(.55 + F * 1.2 + .15 * (1. - nv), 0., 1.) * uSee;
  c += S * smoothstep(.994, .998, rs) * 2. * sun;
  al = max(al, smoothstep(.994, .998, rs) * sun);
#else
  c = vec3(.0022, .0022, .003) + amb * .004;
#endif
  c = 1. - exp(-c * 1.28);
  c = mix(1.055 * pow(max(c, 0.), vec3(.41667)) - .055, c * 12.92, step(c, vec3(.0031308)));
  float tooth = texture(uNoise, gl_FragCoord.xy / 256.).g;
  c *= 1. + (tooth - .5) * uGrain * .7;
  o = vec4(mix(c, c * uPaperC * 1.03, .22), al * uGhost);
}
`
const HULL_VS =
  HEAD +
  'in vec3 position, normal; void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal); vec4 v = viewMatrix * w; float k = (.0042 + -v.z * .00165) * uPx * (720. / uRes.y + .35); w.xyz += n * clamp(k, .006, .05); gl_Position = projectionMatrix * viewMatrix * w; }'

export const PAINTS = [
  { id: 'sanguine', name: 'Sanguine', c: 0xd8321f, c2: 0xf4efe2, rim: 0xc9a25a },
  { id: 'prussian', name: 'Prussian', c: 0x163e7a, c2: 0xf2c230, rim: 0xd8dbe0 },
  { id: 'viridian', name: 'Viridian', c: 0x0f6b52, c2: 0xf0e2c0, rim: 0xc9a25a },
  { id: 'gamboge', name: 'Gamboge', c: 0xf2b21b, c2: 0x20222c, rim: 0x33343c },
  { id: 'opera', name: 'Opera Rose', c: 0xe8468c, c2: 0xfaf4ea, rim: 0xf4f1ea },
  { id: 'payne', name: "Payne's Grey", c: 0x3c4756, c2: 0xd8321f, rim: 0xb9bec8 },
  { id: 'chinese', name: 'Chinese White', c: 0xf3f0e8, c2: 0xd8321f, rim: 0x2b2c34 },
  { id: 'lamp', name: 'Lamp Black', c: 0x1b1b20, c2: 0xc9a25a, rim: 0xc9a25a }
]

/** The hero: the one finished thing on the page. Drawn at full screen resolution over the sheet, hidden behind whatever the sheet says is nearer. */
export class Hero {
  constructor(page) {
    this.page = page
    this.root = new THREE.Group()
    this.scene = new THREE.Scene()
    this.scene.add(this.root)
    this.hullRoot = new THREE.Group()
    page.scene.add(this.hullRoot)
    this.ready = false
    const T = page.theme,
      F = page.fu
    this.u = {
      ...page.u,
      uDepth: F.uDepth,
      uCam: F.uCam,
      uView: { value: new THREE.Vector2(1, 1) },
      uCarInv: { value: new THREE.Matrix4() },
      uPaint1: { value: V3(PAINTS[0].c) },
      uPaint2: { value: V3(PAINTS[0].c2) },
      uRim: { value: V3(PAINTS[0].rim) },
      uEnvTop: { value: V3(T.envTop ?? T.skyTop) },
      uEnvLow: { value: V3(T.envLow ?? T.skyLow) },
      uEnvGround: { value: V3(T.envGround ?? T.surf.asphalt) },
      uInkC: { value: V3(T.medium === 2 ? 0x0b1d3d : T.ink) },
      uPaperC: { value: V3(T.medium === 2 ? 0xdfe8f5 : T.paper) },
      uShadeC: { value: V3(T.shade) },
      uGlowC: { value: V3(T.glow) },
      uNight: { value: T.medium === 2 ? 1 : 0 },
      uBrake: { value: 0 },
      uBoostK: { value: 0 },
      uFlow: { value: 0 },
      uGrain: { value: T.grain * 0.8 },
      uFlake: { value: 0.6 },
      uSee: { value: 1 },
      uGhost: { value: 1 },
      uLivery: { value: new THREE.Vector4(1, 1, 1, 0) }
    }
    this.hullMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: page.u,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.NoBlending,
      ...(T.medium === 3 ? page.pen : {}),
      vertexShader: T.medium === 3 ? HULL_VS.replace('clamp(k,', 'clamp(k * 1.9,') : HULL_VS,
      fragmentShader: 'precision mediump float; out vec4 o; void main() { o = vec4(1., 1., 1., 1.); }'
    })
    this.sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      page.make(HERO_SHADOW_VS, HERO_SHADOW_FS, {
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
    this.sh.frustumCulled = false
    this.sh.matrixAutoUpdate = false
    this.sh.renderOrder = 4.5
    page.scene.add(this.sh)
    this.parts = {}
  }
  _mat(kind, col, glass) {
    const key = kind + (col ? 'c' : '')
    return (
      (this.cache ||= new Map()).get(key) ||
      (this.cache.set(
        key,
        new THREE.RawShaderMaterial({
          glslVersion: THREE.GLSL3,
          uniforms: this.u,
          vertexShader: VS,
          fragmentShader: FS,
          defines: { KIND: kind, ...(col ? { USE_COL: 1 } : {}) },
          transparent: !!glass,
          depthWrite: !glass,
          side: kind === 6 || kind === 2 || kind === 10 ? THREE.DoubleSide : THREE.FrontSide
        })
      ),
      this.cache.get(key))
    )
  }
  /** Phones get the lighter model if there is one. */
  async load(url = './car/ray.glb', inkUrl = './car/ray_ink.json') {
    const L = new GLTFLoader(),
      light = url.replace('.glb', '_lo.glb')
    let g = null
    for (const u of this.page.q < 2 ? [light, url] : [url, light]) {
      try {
        g = await L.loadAsync(file(u))
        break
      } catch {
        /* try the next */
      }
    }
    if (!g) {
      this._stand()
      return this
    }
    const src = g.scene,
      ex = { ...src.userData, ...(src.children[0]?.userData || {}), ...(g.asset?.extras || {}) }
    this.wheels = ex.wheels || { F: [0.86, 0.34, 1.36, 0.34, 0.285], R: [0.87, 0.365, -1.28, 0.365, 0.36] }
    this._adopt(src)
    try {
      const j = await (await fetch(file(inkUrl))).json()
      this._lines(j.parts)
    } catch {
      /* the car is fine without its pen lines */
    }
    this.ready = true
    return this
  }
  _adopt(src) {
    src.updateMatrixWorld(true)
    const named = [
        'body',
        'door_L',
        'door_R',
        'wing',
        'glass',
        'cabin',
        'driver',
        'driver_head',
        'steering',
        'engine',
        'wheel_F',
        'wheel_R',
        'brake_F',
        'brake_R'
      ],
      found = {}
    src.traverse((o) => {
      const n = named.find((k) => o.name === k)
      if (n && !found[n]) found[n] = o
    })
    this.wheelNodes = []
    const dress = (o) => {
      o.traverse((m) => {
        if (!m.isMesh) return
        const k = KINDS[(m.material?.name || '').replace(/[._]\d+$/, '')] ?? 2
        m.material = this._mat(k, !!m.geometry.attributes.color, k === 9)
        m.renderOrder = k === 9 ? 5 : 0
        m.frustumCulled = false
        m.userData.kind = k
      })
      return o
    }
    const steerable = (name, x, side, front) => {
      const w = found[name],
        b = found['brake_' + name.slice(-1)]
      if (!w) return
      const [wx, wy, wz] = this.wheels[front ? 'F' : 'R'],
        hub = new THREE.Group(),
        spin = new THREE.Group(),
        wc = dress(w.clone(true))
      wc.position.set(0, 0, 0)
      if (side < 0) {
        wc.rotation.y = Math.PI
      }
      spin.add(wc)
      hub.add(spin)
      if (b) {
        const bc = dress(b.clone(true))
        bc.position.set(0, 0, 0)
        if (side < 0) bc.rotation.y = Math.PI
        hub.add(bc)
      }
      hub.position.set(wx * side, wy, wz)
      this.root.add(hub)
      this.wheelNodes.push({ hub, spin, side, front, r: this.wheels[front ? 'F' : 'R'][3], y: wy })
    }
    for (const n of named) {
      if (/^(wheel|brake)/.test(n) || !found[n]) continue
      const o = dress(found[n]),
        p = new THREE.Vector3(),
        q = new THREE.Quaternion(),
        s = new THREE.Vector3()
      o.matrixWorld.decompose(p, q, s)
      if (o.parent !== src && named.some((k) => found[k] === o.parent)) continue
      o.position.copy(p)
      o.quaternion.copy(q)
      o.scale.copy(s)
      this.root.add(o)
      this.parts[n] = o
      o.userData.q0 = o.quaternion.clone()
    }
    for (const f of [true, false]) for (const s of [1, -1]) steerable(f ? 'wheel_F' : 'wheel_R', 0, s, f)
    this._hull()
  }
  /** The contour: every solid part again, a little fatter, inside out, in ink, on the sheet. Normals are averaged across hard edges so the fat shell has no gaps. */
  _hull() {
    this.root.updateMatrixWorld(true)
    this.hulls = []
    const sum = new Map(),
      key = (a, i) => `${Math.round(a.getX(i) * 2000)},${Math.round(a.getY(i) * 2000)},${Math.round(a.getZ(i) * 2000)}`,
      list = []
    this.root.traverse((m) => {
      if (m.isMesh && ![9, 6, 7, 8, 10, 11, 12, 5, 3].includes(m.userData.kind)) list.push(m)
    })
    for (const m of new Set(list.map((x) => x.geometry))) {
      const p = m.attributes.position,
        n = m.attributes.normal
      for (let i = 0; i < p.count; i++) {
        const k = key(p, i),
          v = sum.get(k)
        if (v) {
          v[0] += n.getX(i)
          v[1] += n.getY(i)
          v[2] += n.getZ(i)
        } else sum.set(k, [n.getX(i), n.getY(i), n.getZ(i)])
      }
    }
    const fat = new Map()
    for (const g of new Set(list.map((x) => x.geometry))) {
      const p = g.attributes.position,
        a = new Float32Array(p.count * 3)
      for (let i = 0; i < p.count; i++) {
        const v = sum.get(key(p, i)),
          l = Math.hypot(...v) || 1
        a[i * 3] = v[0] / l
        a[i * 3 + 1] = v[1] / l
        a[i * 3 + 2] = v[2] / l
      }
      const h = new THREE.BufferGeometry()
      h.setAttribute('position', p)
      h.setAttribute('normal', new THREE.BufferAttribute(a, 3))
      if (g.index) h.setIndex(g.index)
      fat.set(g, h)
    }
    for (const m of list) {
      const h = new THREE.Mesh(fat.get(m.geometry), this.hullMat)
      h.matrixAutoUpdate = false
      h.frustumCulled = false
      h.renderOrder = 12
      h.userData.src = m
      this.hullRoot.add(h)
      this.hulls.push(h)
    }
  }
  /** A stand-in made of boxes, for when no model can be loaded, and for the tests. */
  _stand() {
    const b = (w, h, l, x, y, z, k) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), this._mat(k, false, k === 9))
        m.position.set(x, y, z)
        m.userData.kind = k
        m.frustumCulled = false
        return m
      },
      body = new THREE.Group()
    body.add(
      b(2, 0.42, 4.4, 0, 0.5, 0, 0),
      b(1.2, 0.34, 1.9, 0, 0.9, -0.2, 9),
      b(0.2, 0.02, 4.4, 0, 0.72, 0, 1),
      b(1.9, 0.04, 0.35, 0, 1.3, -2.1, 2),
      b(0.4, 0.12, 0.05, 0.6, 0.6, -2.21, 8),
      b(0.4, 0.12, 0.05, -0.6, 0.6, -2.21, 8)
    )
    this.root.add(body)
    this.parts.body = body
    this.wheels = { F: [0.86, 0.34, 1.36, 0.34, 0.285], R: [0.87, 0.365, -1.28, 0.365, 0.36] }
    this.wheelNodes = []
    for (const f of [true, false])
      for (const s of [1, -1]) {
        const [x, y, z, r, w] = this.wheels[f ? 'F' : 'R'],
          hub = new THREE.Group(),
          spin = new THREE.Group(),
          g = new THREE.CylinderGeometry(r, r, w, 20)
        g.rotateZ(Math.PI / 2)
        const m = new THREE.Mesh(g, this._mat(4, false))
        m.userData.kind = 4
        spin.add(m, b(w + 0.02, r * 1.2, 0.06, 0, 0, 0, 5), b(w + 0.02, 0.06, r * 1.2, 0, 0, 0, 5))
        hub.add(spin)
        hub.position.set(x * s, y, z)
        this.root.add(hub)
        this.wheelNodes.push({ hub, spin, side: s, front: f, r, y })
      }
    this._hull()
    this.ready = true
    this.standin = true
  }
  _lines(parts) {
    this.lines = []
    for (const [name, list] of Object.entries(parts || {})) {
      const hosts = /^wheel/.test(name)
        ? this.wheelNodes.filter((w) => w.front === (name === 'wheel_F')).map((w) => ({ o: w.spin, flip: w.side < 0 }))
        : this.parts[name]
          ? [{ o: this.parts[name] }]
          : []
      if (!hosts.length) continue
      const a = [],
        b = [],
        s = [],
        ix = []
      let n = 0
      for (const l of list) {
        const p = l.p,
          m = p.length / 3,
          w = (l.w || 1) * (l.k === 'gap' ? 1.15 : 1)
        for (let i = 0; i < m - 1; i++) {
          const A = [p[i * 3] / 1000, p[i * 3 + 1] / 1000, p[i * 3 + 2] / 1000],
            B = [p[i * 3 + 3] / 1000, p[i * 3 + 4] / 1000, p[i * 3 + 5] / 1000]
          for (const [t, q] of [
            [0, -1],
            [0, 1],
            [1, -1],
            [1, 1]
          ]) {
            a.push(...A)
            b.push(...B)
            s.push(t, q, w, (i + t) / (m - 1))
          }
          ix.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
          n += 4
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(a), 3))
      g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(b), 3))
      g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(s), 4))
      g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(ix), 1) : ix)
      this.lineMat ||= new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: this.u,
        vertexShader: INK_LINES_VS,
        fragmentShader: INK_LINES_FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      })
      for (const h of hosts) {
        const m = new THREE.Mesh(g, this.lineMat)
        m.frustumCulled = false
        m.renderOrder = 3
        m.userData.line = true
        if (h.flip) m.rotation.y = Math.PI
        h.o.add(m)
        this.lines.push(m)
      }
    }
  }
  paint(p) {
    this.u.uPaint1.value.copy(V3(p.c))
    this.u.uPaint2.value.copy(V3(p.c2))
    this.u.uRim.value.copy(V3(p.rim))
    this.u.uLivery.value.set(...V3(p.c2).toArray(), p.stripes ? 1 : 0)
  }
  /** c: position and attitude of the car (interpolated), dt in game seconds */
  pose(c, dt) {
    const e = this.root
    e.position.set(c.x, c.y + c.heave, c.z)
    e.rotation.set(-c.pitch * -1, c.yaw, c.roll, 'YXZ')
    this.a = (this.a || 0) + (c.fwd / 0.35) * dt
    this.b = (this.b || 0) + ((c.fwd + c.spin * 9) / 0.36) * dt * (c.hand ? 0.05 : 1)
    // how far each wheel is up in its arch: what the lean of the body on its springs says, and what physics.js adds for that wheel (stones, kerbs, a twist in the road; replays do without). Never further than the arches allow: 4 cm up, 8 cm down
    const nod = Math.tan(c.pitch) - Math.tan(c.gp),
      lean = Math.tan(c.roll) - Math.tan(c.gr)
    for (const w of this.wheelNodes) {
      w.spin.rotation.x = w.front ? this.a : this.b
      if (w.front) w.hub.rotation.y = c.wheelA
      const own = (w.front ? (w.side > 0 ? c.wFL : c.wFR) : w.side > 0 ? c.wRL : c.wRR) || 0
      w.hub.position.y = w.y + THREE.MathUtils.clamp(w.hub.position.z * nod - w.hub.position.x * lean - c.heave + own, -0.08, 0.04)
    }
    if (this.parts.steering) {
      this.parts.steering.quaternion.copy(this.parts.steering.userData.q0)
      this.parts.steering.rotateZ(-c.wheelA * 2.6)
    }
    if (this.parts.driver_head) {
      this.parts.driver_head.quaternion.copy(this.parts.driver_head.userData.q0)
      const want = THREE.MathUtils.clamp(-c.beta * 0.45 + c.steer * 0.12, -0.42, 0.42)
      this.gaze = (this.gaze || 0) + (want - (this.gaze || 0)) * Math.min(1, Math.abs(dt) * 5)
      this.parts.driver_head.rotateY(this.gaze)
      this.parts.driver_head.rotateZ(THREE.MathUtils.clamp(c.ay * 0.0035, -0.07, 0.07))
    } // he looks where the car is going, calmly
    for (const [n, s] of [
      ['door_L', 1],
      ['door_R', -1]
    ])
      if (this.parts[n]) {
        this.parts[n].quaternion.copy(this.parts[n].userData.q0)
        if (this.doors > 0) {
          this.parts[n].rotateX(1.18 * this.doors)
          this.parts[n].rotateZ(s * 0.22 * this.doors)
        }
      }
    e.updateMatrixWorld(true)
    this.u.uCarInv.value.copy(e.matrixWorld).invert()
    this.u.uFlow.value = c.x * 0.6 + c.z * 0.6
    this.u.uBrake.value = c.brakeLight
    for (const h of this.hulls) h.matrix.copy(h.userData.src.matrixWorld), (h.matrixWorldNeedsUpdate = true), h.updateMatrixWorld(true)
    const g = c.ground ?? c.y,
      m = this.sh.matrix
    m.makeRotationFromEuler(new THREE.Euler(c.gp ?? 0, c.yaw, c.gr ?? 0, 'YXZ'))
    m.setPosition(c.x, g + 0.035, c.z)
    this.sh.updateMatrixWorld(true)
    this.sh.matrixWorld.copy(m)
    this.sh.userData.h = c.y - g
  }
  render(gl, camera) {
    gl.getDrawingBufferSize(this.u.uView.value)
    gl.render(this.scene, camera)
  }
  show(v) {
    this.root.visible = this.hullRoot.visible = this.sh.visible = v
  }
  dispose() {
    this.hullRoot.traverse((o) => o.geometry?.dispose())
    this.sh.geometry.dispose()
    this.page.scene.remove(this.hullRoot, this.sh)
    this.scene.traverse((o) => o.geometry?.dispose())
    this.cache?.forEach((m) => m.dispose())
  }
}
const HERO_SHADOW_VS = /* glsl */ `
in vec3 position;
out vec2 q;
void main() {
  q = position.xy * 2.;
  vec2 s = -uSun.xz / uSun.y * .32;
  vec4 w = modelMatrix * vec4(position.x * 2.9, 0., position.y * 5.7, 1.);
  w.xz += s;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const HERO_SHADOW_FS = /* glsl */ `
in vec2 q;
out vec4 o;
${SHADOW}void main() {
  vec2 p = abs(q);
  float n = texture(uNoise, q * .21).r, d = length(max(p - vec2(.52, .66), 0.) / vec2(.44, .32)) + (n - .5) * .22;
  float k = smoothstep(.95, .55, d), core = smoothstep(.55, .0, d);
  vec3 c = mix(vec3(1.), uShade * .92, k * .85);
  c *= 1. - core * .34;
  float ink = k * ruled(q * vec2(1.4, 2.8), .5, 8., .8, .8, .05) * .55 + core * .34;
  o = vec4(c, ink * (MEDIUM == 2 ? 0. : 1.));
}
#endif
`
