import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { file } from '../core/file.js'
import { Arms } from './arms.js'
import { HEAD } from '../ink/glsl.js'
import { SHADOW } from '../ink/crayon.js'
import { INK_LINES_VS, INK_LINES_FS } from '../ink/glsl3.js'
import { FLEET, numbersOf, PAINTS } from './fleet.js'
import { dye, KINDS, lacquer, stuff, words } from './lacquer.js'
import { Livery } from './livery.js'
import { Mirror } from './mirror.js'
import { Stains } from './stains.js'
import { facades, pigments, Strip } from './street.js'

export { PAINTS }

/** Fetched once and kept: the next sheet has the same car on it, and two players may have the same one. So have the shapes that are made from it: the fat shells of the contour, and the ribbons of the pen lines. */
const files = new Map(),
  shells = new WeakMap(),
  ribbons = new WeakMap(),
  streets = new WeakMap(),
  fetched = (url, get) => {
    if (!files.has(url)) {
      const p = get(url)
      files.set(url, p)
      p.catch(() => files.delete(url))
    }
    return files.get(url)
  },
  model = (name) => fetched(file(`./car/${name}.glb`), (url) => new GLTFLoader().loadAsync(url))
/** Send for a car before there is a page to draw it on. quality: that of the page. */
export const order = ({ kind, model: name }, quality) => {
  if (kind === 'finished') model(quality > 1 ? name : name + '_lo').catch(() => {})
}
const V3 = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)
const HULL_VS =
  HEAD +
  'in vec3 position, normal; void main() { vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal); vec4 v = viewMatrix * w; float k = (.0042 + -v.z * .00165) * uPx * (720. / uRes.y + .35); w.xyz += n * clamp(k, .006, .05); gl_Position = projectionMatrix * viewMatrix * w; }'

/** A shape that brings no colours gets plain ones: open to the sky everywhere, no edges. */
function plain(g) {
  const n = g.attributes.position.count
  if (!g.attributes.color)
    g.setAttribute(
      'color',
      new THREE.BufferAttribute(
        new Uint8Array(n * 4).map((_, i) => (i % 4 === 0 || i % 4 === 3 ? 255 : 0)),
        4,
        true
      )
    )
  return g
}
/** The shells for these shapes: the same corners, with normals averaged across hard edges, so that a shell that grows has no gaps. Gives the map from shape to shell. */
export function fatten(shapes) {
  if ([...shapes].every((g) => shells.has(g))) return shells
  const sum = new Map(),
    key = (a, i) => `${Math.round(a.getX(i) * 2000)},${Math.round(a.getY(i) * 2000)},${Math.round(a.getZ(i) * 2000)}`
  for (const { attributes } of shapes) {
    const { position: p, normal: n } = attributes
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
  for (const g of shapes) {
    const p = g.attributes.position,
      a = new Float32Array(p.count * 3),
      h = new THREE.BufferGeometry()
    for (let i = 0; i < p.count; i++) {
      const v = sum.get(key(p, i)),
        l = Math.hypot(...v) || 1
      a[i * 3] = v[0] / l
      a[i * 3 + 1] = v[1] / l
      a[i * 3 + 2] = v[2] / l
    }
    h.setAttribute('position', p)
    h.setAttribute('normal', new THREE.BufferAttribute(a, 3))
    if (g.index) h.setIndex(g.index)
    shells.set(g, h)
  }
  return shells
}

/** A list of pen lines as one shape: every piece a flat ribbon that the shader turns to the reader. */
export function ribbon(list) {
  const a = [],
    b = [],
    s = [],
    t = [],
    ix = []
  let n = 0
  for (const l of list) {
    const m = l.p.length / 3,
      w = (l.w || 1) * (l.k === 'gap' ? 1.15 : 1),
      P = Array.from({ length: m }, (_, i) => new THREE.Vector3().fromArray(l.p, i * 3).divideScalar(1000)),
      round = m > 3 && P[0].distanceTo(P[m - 1]) < 0.002,
      way = (i) => new THREE.Vector3().subVectors(P[i + 1], P[i]).normalize(), // of piece i
      turn = (i) => {
        // at point i: halfway between the piece before it and the piece after it
        const before = i > 0 ? way(i - 1) : round ? way(m - 2) : way(0),
          after = i < m - 1 ? way(i) : round ? way(0) : way(m - 2)
        return before.add(after).normalize()
      },
      T = P.map((_, i) => turn(i))
    for (let i = 0; i < m - 1; i++) {
      for (const [e, q] of [
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 1]
      ]) {
        a.push(...P[i])
        b.push(...P[i + 1])
        s.push(e, q, w, (i + e) / (m - 1))
        t.push(...T[i + e])
      }
      ix.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
      n += 4
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(a), 3))
  g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(b), 3))
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(s), 4))
  g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(t), 3))
  g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(ix), 1) : ix)
  return g
}

/** The hero: the one finished thing on the page. Drawn at full screen resolution over the sheet, hidden behind whatever the sheet says is nearer. */
export class Hero {
  /** car: which one, from fleet.js */
  constructor(page, car = FLEET[0]) {
    this.page = page
    this.car = car
    this.T = numbersOf(car)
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
      uPaint1: { value: V3(PAINTS[0].c) }, // for whoever wants to know what colour it is
      uPaint2: { value: V3(PAINTS[0].c2) },
      ...words(),
      uEnvTop: { value: V3(T.envTop ?? T.skyTop) },
      uEnvLow: { value: V3(T.envLow ?? T.skyLow) },
      uEnvGround: { value: V3(T.envGround ?? T.surf.asphalt) },
      uInkC: { value: V3(T.medium === 2 ? 0x0b1d3d : T.ink) },
      uPaperC: { value: V3(T.medium === 2 ? 0xdfe8f5 : T.paper) },
      uNight: { value: T.medium === 2 ? 1 : 0 },
      uBrake: { value: 0 },
      uFlow: { value: 0 },
      uGrain: { value: T.grain * 0.8 },
      uFlake: { value: 0.6 },
      uSee: { value: car.see ?? 1 },
      uGhost: { value: 1 },
      uCut: { value: new THREE.Vector3(99, 99, -99) },
      uAxles: { value: new THREE.Vector2(1.36, -1.28) },
      // for whoever makes the light (src/weather/): what the evening does to the colours of the street, and the lantern the car is passing under
      uDusk: { value: new THREE.Vector3(1, 1, 1) },
      uLamp: { value: new THREE.Vector4(1, 1, 1, 0) },
      uLampAt: { value: new THREE.Vector3() }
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
      fragmentShader: page.ink?.hull ?? 'precision mediump float; out vec4 o; void main() { o = vec4(1., 1., 1., 1.); }'
    })
    this.sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      page.make(HERO_SHADOW_VS, page.ink?.shadow ?? HERO_SHADOW_FS, {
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
    this.sh.material.uniforms = { ...page.u, uSpread: { value: new THREE.Vector2(2.9, 5.7) } }
    this.sh.frustumCulled = false
    this.sh.matrixAutoUpdate = false
    this.sh.renderOrder = 4.5
    page.scene.add(this.sh)
    this.parts = {}
    this.shut = {}
    /** the numbers of its materials */
    this.stuff = stuff()
    dye(this.u, this.stuff, PAINTS[0])
    /** what the lacquer reflects: the real street on strong machines, a strip of paper with its houses on phones and on computers that had to coarsen the page, and an invented one where there is nothing but clean paper */
    if (car.kind === 'finished' && page.data.objects >= 20 && !streets.has(page.data))
      streets.set(page.data, facades(page.data, page.road, page.theme.surf))
    const houses = car.kind === 'finished' ? streets.get(page.data) : null
    this.street = !houses ? null : page.q < 2 ? new Strip(page, houses) : new Mirror(page)
    /** and what it is splashed with */
    this.stains = houses ? new Stains(page, pigments(houses, page.road, page.theme)) : null
    /** and what somebody has drawn on it */
    this.livery = new Livery(car.id, page)
    Object.assign(this.u, this.street?.u, this.stains?.u, this.livery.u)
  }
  /** kind: what a part is made of. door: 'door_L' or 'door_R' for the lacquer on a door, which has to know how far that door is open. */
  _mat(kind, door = '') {
    const all = (this.cache ||= new Map()),
      key = kind + door
    if (!all.has(key))
      all.set(key, lacquer(this.u, this.page.q > 1, kind, this.stuff[kind], (this.shut[door] ||= { value: new THREE.Matrix4() })))
    return all.get(key)
  }
  /** Phones get the lighter model if there is one. A car whose files are not there is replaced by the first one. */
  async load() {
    const any = (name) => (this.page.q > 1 ? [name, name + '_lo'] : [name + '_lo', name]).map((file) => [name, file])
    let g = null,
      name = ''
    for (const [car, f] of [...any(this.car.model), ...any(FLEET[0].model)]) {
      try {
        g = await model(f)
        name = car
        break
      } catch {
        /* try the next */
      }
    }
    if (!g) {
      this._stand()
      return this
    }
    if (name !== this.car.model) console.warn(`no model for ${this.car.model} yet: this is ${name}`)
    const src = g.scene.clone(true),
      ex = { ...src.userData, ...(src.children[0]?.userData || {}), ...(g.asset?.extras || {}) }
    this._measure(ex.wheels, ex.size)
    this.swing = ex.doors ?? [1.18, 0.22]
    this._adopt(src)
    this.livery.fit(
      this.shell(['body', 'door_L', 'door_R', 'wing']).filter((q) => q.paint),
      (this.wheels.F[2] + this.wheels.R[2]) / 2
    )
    try {
      this._lines((await fetched(file(`./car/${name}_ink.json`), async (url) => (await fetch(url)).json())).parts)
    } catch {
      /* the car is fine without its pen lines */
    }
    this.ready = true
    return this
  }
  /** wheels: { F, R }, each [x, y, z, radius, width] of the left one; size: [length, width, height] */
  _measure(wheels = { F: [0.86, 0.34, 1.36, 0.34, 0.285], R: [0.87, 0.365, -1.28, 0.365, 0.36] }, size = [4.82, 2.14, 1.2]) {
    this.wheels = wheels
    this.size = size
    this.u.uAxles.value.set(wheels.F[2], wheels.R[2])
    this.sh.material.uniforms.uSpread.value.set(size[1] + 0.76, size[0] + 0.88)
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
    const dress = (o, part = '') => {
      o.traverse((m) => {
        if (!m.isMesh) return
        const k = KINDS[(m.material?.name || '').replace(/[._]\d+$/, '')] ?? KINDS.carbon
        plain(m.geometry)
        m.material = this._mat(k, k <= KINDS.paint2 ? part : '')
        m.renderOrder = k === KINDS.glass ? 5 : 0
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
        if (side < 0) bc.scale.x = -1
        hub.add(bc)
      }
      hub.position.set(wx * side, wy, wz)
      this.root.add(hub)
      this.wheelNodes.push({ hub, spin, side, front, r: this.wheels[front ? 'F' : 'R'][3], y: wy })
    }
    for (const n of named) {
      if (/^(wheel|brake)/.test(n) || !found[n]) continue
      const o = dress(found[n], /^door/.test(n) ? n : ''),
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
      o.updateMatrix()
      o.userData.m0 = o.matrix.clone()
    }
    for (const f of [true, false]) for (const s of [1, -1]) steerable(f ? 'wheel_F' : 'wheel_R', 0, s, f)
    this.arms = new Arms(this, src, dress)
    this._hull()
  }
  /** These parts as shapes in the car's own frame, with the doors shut: [{ geometry, matrix, paint, second }]. */
  shell(names) {
    const out = [],
      home = new THREE.Matrix4()
    this.root.updateMatrixWorld(true)
    for (const n of names) {
      const o = this.parts[n]
      if (!o) continue
      home.copy(o.matrixWorld).invert().premultiply(o.userData.m0)
      o.traverse((m) => {
        if (m.isMesh && !m.userData.line)
          out.push({
            geometry: m.geometry,
            matrix: new THREE.Matrix4().multiplyMatrices(home, m.matrixWorld),
            paint: m.userData.kind < 2,
            second: m.userData.kind === KINDS.paint2
          })
      })
    }
    return out
  }
  /** The contour: every solid part again, a little fatter, inside out, in ink, on the sheet. */
  _hull() {
    this.root.updateMatrixWorld(true)
    this.hulls = []
    const list = []
    this.root.traverse((m) => {
      if (m.isMesh && ![9, 6, 7, 8, 10, 11, 12, 5, 3].includes(m.userData.kind)) list.push(m)
    })
    fatten(new Set(list.map((m) => m.geometry)))
    for (const m of list) {
      const h = new THREE.Mesh(shells.get(m.geometry), this.hullMat)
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
        const m = new THREE.Mesh(plain(new THREE.BoxGeometry(w, h, l)), this._mat(k))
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
    this._measure()
    this.wheelNodes = []
    for (const f of [true, false])
      for (const s of [1, -1]) {
        const [x, y, z, r, w] = this.wheels[f ? 'F' : 'R'],
          hub = new THREE.Group(),
          spin = new THREE.Group(),
          g = new THREE.CylinderGeometry(r, r, w, 20)
        g.rotateZ(Math.PI / 2)
        const m = new THREE.Mesh(plain(g), this._mat(KINDS.rubber))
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
  /** What the pen lines are drawn with. */
  get penMat() {
    return (this.lineMat ||= new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      vertexShader: INK_LINES_VS,
      fragmentShader: INK_LINES_FS,
      defines: { CUT: 1 },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    }))
  }
  _lines(parts) {
    this.lines = []
    for (const [name, list] of Object.entries(parts || {})) {
      const hosts = /^wheel/.test(name)
        ? this.wheelNodes.filter((w) => w.front === (name === 'wheel_F')).map((w) => ({ o: w.spin, flip: w.side < 0 }))
        : this.parts[name]
          ? [{ o: this.parts[name] }]
          : (this.arms?.hosts(name) ?? [])
      if (!hosts.length) continue
      if (!ribbons.has(list)) ribbons.set(list, ribbon(list))
      for (const h of hosts) {
        const m = new THREE.Mesh(ribbons.get(list), this.penMat)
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
    this.colours = [p.c, p.c2]
    this.u.uPaint1.value.copy(V3(p.c))
    this.u.uPaint2.value.copy(V3(p.c2))
    dye(this.u, this.stuff, p)
  }
  /** c: position and attitude of the car (interpolated), dt in game seconds */
  pose(c, dt) {
    const e = this.root
    e.position.set(c.x, c.y + c.heave, c.z)
    e.rotation.set(-c.pitch * -1, c.yaw, c.roll, 'YXZ')
    // how far a front wheel of 35 cm and a rear one of 36 have turned
    this.a = (this.a || 0) + (c.fwd / 0.35) * dt
    this.b = (this.b || 0) + ((c.fwd + c.spin * 9) / 0.36) * dt * (c.hand ? 0.05 : 1)
    // how far each wheel is up in its arch: what the lean of the body on its springs says, and what physics.js adds for that wheel (stones, kerbs, a twist in the road; replays do without). Never further than the arches of this car allow
    const nod = Math.tan(c.pitch) - Math.tan(c.gp),
      lean = Math.tan(c.roll) - Math.tan(c.gr)
    for (const w of this.wheelNodes) {
      w.spin.rotation.x = w.front ? (this.a * 0.35) / w.r : (this.b * 0.36) / w.r
      if (w.front) w.hub.rotation.y = c.wheelA
      const own = (w.front ? (w.side > 0 ? c.wFL : c.wFR) : w.side > 0 ? c.wRL : c.wRR) || 0
      w.hub.position.y =
        w.y + THREE.MathUtils.clamp(w.hub.position.z * nod - w.hub.position.x * lean - c.heave + own, -this.T.droop, this.T.bump)
    }
    this.arms?.pose(c.wheelA)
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
          this.parts[n].rotateX(this.swing[0] * this.doors)
          this.parts[n].rotateZ(s * this.swing[1] * this.doors)
        }
        this.parts[n].updateMatrix()
        this.shut[n]?.value.copy(this.parts[n].matrix).invert().premultiply(this.parts[n].userData.m0)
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
    const p = this.root.position
    if (this.root.visible) this.street?.step(gl, p.x, p.y, p.z)
    this.stains?.at(this.page.u.uTime.value)
    this.livery.step(gl)
    this.u.uView.value.copy(this.page.fu.uOut.value)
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
    this.hullMat.dispose()
    this.lineMat?.dispose()
    this.street?.dispose()
    this.livery.dispose()
  }
}
const HERO_SHADOW_VS = /* glsl */ `
in vec3 position;
out vec2 q;
uniform vec2 uSpread;
void main() {
  q = position.xy * 2.;
  vec2 s = -uSun.xz / uSun.y * .32;
  vec4 w = modelMatrix * vec4(position.x * uSpread.x, 0., position.y * uSpread.y, 1.);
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
