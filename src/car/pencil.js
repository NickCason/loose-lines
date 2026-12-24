import * as THREE from 'three'
import { clamp } from '../core/math.js'
import { HEAD } from '../ink/glsl.js'
import { CARS, model, Rivals } from '../race/rivals/index.js'
import { fatten, Hero, ribbon } from './hero.js'

/**
 * A pencil with you at the wheel: one of the rivals, drawn on the sheet like the others, in the place of the finished car. To everybody else it is a Hero: it has the same names and answers the same calls.
 *
 * For those who copy the car (the tracing paper: src/race/ghost.js) or take a picture of it (the paper plane, the polished floor of the museum) there is a second one made of the same drawing, cut out of white card and taken apart into body and wheels. It never stands on the sheet itself.
 */
const CARD_VS =
    HEAD +
    /* glsl */ `
in vec3 position, normal;
out vec3 n;
void main() {
  n = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
}
`,
  CARD_FS =
    HEAD +
    /* glsl */ `
in vec3 n;
out vec4 o;
uniform vec3 uPaperC, uInkC;
void main() {
  o = vec4(mix(uPaperC, uInkC, .3 * smoothstep(.4, -.5, dot(normalize(n), normalize(uSun)))), 1.);
}
`

export class Pencil extends Hero {
  constructor(page, car) {
    super(page, car)
    page.scene.remove(this.sh) // it has drawn its own shadow
    this.lead = null
  }
  async load() {
    this._stand()
    return this
  }
  _stand() {
    this._draw()
    this.card = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      vertexShader: CARD_VS,
      fragmentShader: CARD_FS,
      side: THREE.DoubleSide
    })
    this._take(model(this.car.model), CARS[this.car.model])
    this.ready = true
  }
  _draw() {
    const P = this.page
    this.drawn?.dispose()
    this.drawn = new Rivals(P, 1, { mine: this.car.model, lead: this.lead })
    if (P.data.objects >= 20) return
    // on the nearly white sheet of the garage it is as strongly coloured and shaded as on the others
    const U = this.drawn.cars[0].u
    U.uWash = { value: new THREE.Vector4(0.85, 0.6, 0.25, 0.5) }
    U.uHatch.value[2] *= 1.6
  }
  /** Grey, or a coloured pencil. */
  paint(p) {
    super.paint(p)
    const lead = p.id === 'graphite' ? null : p.id === 'chinese' ? p.c2 : p.c // white does not show on paper
    if (lead === this.lead) return
    this.lead = lead
    if (this.drawn) this._draw()
  }
  /** Take the drawing apart: paper and strokes by the bone they hang on. Bones 1 to 6 are wheels, 10 is the shadow, everything else is the body. */
  _take({ F, L }, C) {
    const part = (bone) => (bone > 0 && bone < 7 ? bone : bone === 10 ? -1 : 0),
      paper = new Map(),
      lines = new Map(),
      put = (map, k, v) => (map.has(k) ? map.get(k).push(v) : map.set(k, [v]))
    for (let i = 0; i < F.i.length; i += 3) put(paper, part(F.b[F.i[i] * 2]), F.i.slice(i, i + 3))
    for (const [A, B, s, , , , bone] of L) if (s.rank < 3) put(lines, part(bone), { p: [...A, ...B].map((v) => v * 1000), w: s.w * 0.9 })
    const size = new THREE.Box3(),
      v = new THREE.Vector3(),
      build = (k, home) => {
        const g = new THREE.BufferGeometry(),
          ids = (paper.get(k) || []).flat(),
          p = new Float32Array(ids.length * 3),
          n = new Float32Array(ids.length * 3)
        ids.forEach((i, j) => {
          for (let a = 0; a < 3; a++) {
            p[j * 3 + a] = F.p[i * 3 + a] - home[a]
            n[j * 3 + a] = F.n[i * 4 + a] / 127
          }
          size.expandByPoint(v.fromArray(F.p, i * 3))
        })
        g.setAttribute('position', new THREE.BufferAttribute(p, 3))
        g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
        const m = new THREE.Mesh(g, this.card)
        m.userData.kind = 0
        const l = new THREE.Mesh(
          ribbon((lines.get(k) || []).map((q) => ({ ...q, p: q.p.map((x, i) => x - home[i % 3] * 1000) }))),
          this.penMat
        )
        l.userData.line = true
        l.renderOrder = 3
        l.frustumCulled = m.frustumCulled = false
        const o = new THREE.Group()
        o.add(m, l)
        this.shapes.push(m)
        return o
      }
    this.shapes = []
    this.hulls = []
    this.wheelNodes = []
    this.parts.body = build(0, [0, 0, 0])
    this.root.add(this.parts.body)
    C.wheels.forEach(([x, y, z, r], i) => {
      const hub = new THREE.Group(),
        spin = build(i + 1, [x, y, z])
      hub.position.set(x, y, z)
      hub.add(spin)
      this.root.add(hub)
      this.wheelNodes.push({ hub, spin, side: Math.sign(x), front: i < C.steer[0], r, y })
    })
    const at = (front) => {
      const w = C.wheels.filter((q) => q[0] > 0 && q[2] > 0 === front)
      return [w[0][0], w[0][1], w.reduce((a, q) => a + q[2], 0) / w.length, w[0][3], 0.25]
    }
    size.getSize(v)
    this._measure({ F: at(true), R: at(false) }, [v.z, v.x, v.y])
    for (const m of this.shapes) {
      const h = new THREE.Mesh(fatten(new Set([m.geometry])).get(m.geometry))
      h.userData.src = m
      this.hulls.push(h)
    }
  }
  pose(c, dt) {
    super.pose(c, dt)
    const { x: gone, y: back } = this.u.uCut.value // an eraser at work (src/race/tools/desk.js), in metres along the car
    this.drawn.place(0, {
      x: c.x,
      y: c.y + c.heave,
      z: c.z,
      yaw: c.yaw,
      pitch: c.pitch,
      roll: c.roll,
      steer: c.wheelA,
      spin: (this.a * 0.35) / 0.34,
      rub: [clamp((2.9 - gone) / 5.8), clamp((back + 2.9) / 5.8)]
    })
    this.drawn.show(this.root.visible && this.u.uCut.value.z < -50) // it goes into its paper plane all at once, like the other pencils (src/race/tools/wings.js)
  }
  /** It is on the sheet already. */
  render() {
    this.u.uView.value.copy(this.page.fu.uOut.value)
  }
  show(v) {
    super.show(v)
    this.drawn?.show(v)
  }
  dispose() {
    this.drawn?.dispose()
    this.card?.dispose()
    super.dispose()
  }
}
/** The player's car on a sheet, whichever it is. */
export const heroOf = (page, car) => (car?.kind === 'pencil' ? new Pencil(page, car) : new Hero(page, car))
