import * as THREE from 'three'
import { HEAD } from './glsl.js'

/**
 * What tells two people's drawing apart: where one of them slides, their own crayon goes to and fro across the road behind the car, on top of whatever the sheet does by itself.
 *
 * On the road lies a ribbon of paper along the way the car went; the strokes on it are worked out in the shader, so from far away they melt into one colour instead of flickering. Every piece of the ribbon knows when it was drawn, and the drawing only asks the clock: slow motion and the flip-book need nothing extra, and UNDO tears off the end.
 */
const CAP = 4200, // pieces; the oldest go first
  ACROSS = 5, // points from one edge of the ribbon to the other, each at the height of the ground there
  LONG = 1.1, // metres to a piece
  LIFT = 0.045,
  V = ACROSS * 2,
  NEVER = 1e9

export class Scribble {
  /** colours: 0xrrggbb, one for each person */
  constructor(page, colours) {
    this.page = page
    this.n = 0
    this.head = 0
    this.pos = new THREE.BufferAttribute(new Float32Array(CAP * V * 3), 3)
    this.at = new THREE.BufferAttribute(new Float32Array(CAP * V * 4), 4)
    this.whose = new THREE.BufferAttribute(new Uint8Array(CAP * V * 2), 2)
    const index = new Uint16Array(CAP * (ACROSS - 1) * 6)
    for (let i = 0, q = 0; i < CAP; i++)
      for (let j = 0; j < ACROSS - 1; j++) {
        const a = i * V + j,
          b = a + ACROSS
        index.set([a, b, a + 1, a + 1, b, b + 1], q)
        q += 6
      }
    const g = (this.geo = new THREE.BufferGeometry())
    g.setAttribute('position', this.pos)
    g.setAttribute('aS', this.at)
    g.setAttribute('aC', this.whose)
    g.setIndex(new THREE.BufferAttribute(index, 1))
    for (const a of [this.pos, this.at, this.whose]) a.setUsage(THREE.DynamicDrawUsage)
    this.u = { ...page.u, uCrayon: { value: colours.map(() => new THREE.Vector3()) } }
    this.colour(colours)
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      defines: { MEDIUM: page.theme.medium },
      ...(page.theme.medium === 3 ? page.smear : WAXY),
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -5,
      vertexShader: HEAD + VS,
      fragmentShader: HEAD + FS
    })
    page.ink?.scribble?.(this.mat, page)
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3.6 // over the road, under the marks of the tyres
    page.scene.add(this.mesh)
    this.trail = colours.map((_, k) => ({ k, on: false, x: 0, z: 0, u: k * 37.7, r: 0, hard: 0, row: new Float32Array(ACROSS * 3) }))
    this.reset()
  }
  colour(colours) {
    colours.forEach((c, k) => this.u.uCrayon.value[k].set(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255))
  }
  /** Person `who` is colouring: x z the middle of the ribbon now, yaw the way it runs, r half its width in metres, hard how hard they press (0 to 1; 0 lifts the crayon). height(x, z): how high the ground is there. */
  draw(who, x, z, yaw, r, hard, time, height) {
    const T = this.trail[who]
    if (hard <= 0.02) {
      T.on = false
      return
    }
    const d = Math.hypot(x - T.x, z - T.z)
    if (T.on && d < LONG) return
    const row = _row,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (let j = 0; j < ACROSS; j++) {
      const a = r * ((2 * j) / (ACROSS - 1) - 1),
        px = x + c * a,
        pz = z - s * a
      row[j * 3] = px
      row[j * 3 + 1] = height(px, pz) + LIFT
      row[j * 3 + 2] = pz
    }
    if (T.on && d < 7) this._piece(T, row, T.u + d, r, hard, time)
    else T.u += 11.3 // a new stretch: other strokes than the last one
    T.on = true
    T.x = x
    T.z = z
    T.r = r
    T.hard = hard
    T.row.set(row)
  }
  _piece(T, row, u, r, hard, time) {
    const i = this.head,
      P = this.pos.array,
      A = this.at.array,
      C = this.whose.array
    P.set(T.row, i * V * 3)
    P.set(row, (i * V + ACROSS) * 3)
    for (let j = 0; j < V; j++) {
      const now = j >= ACROSS,
        half = now ? r : T.r,
        q = (i * V + j) * 4
      A[q] = now ? u : T.u
      A[q + 1] = half * ((2 * (j % ACROSS)) / (ACROSS - 1) - 1)
      A[q + 2] = half
      A[q + 3] = time
      C[(i * V + j) * 2] = T.k
      C[(i * V + j) * 2 + 1] = 255 * (now ? hard : T.hard)
    }
    T.u = u
    this._send(i)
    this.head = (i + 1) % CAP
    this.n = Math.min(CAP, this.n + 1)
    this.geo.setDrawRange(0, this.n * (ACROSS - 1) * 6)
  }
  _send(i) {
    for (const [a, w] of [
      [this.pos, 3],
      [this.at, 4],
      [this.whose, 2]
    ]) {
      a.addUpdateRange(i * V * w, V * w)
      a.needsUpdate = true
    }
  }
  /** UNDO: what was drawn after t never was. */
  rewind(t) {
    const A = this.at.array
    while (this.n > 0) {
      const i = (this.head - 1 + CAP) % CAP
      if (A[i * V * 4 + 3] <= t) break
      for (let j = 0; j < V; j++) A[(i * V + j) * 4 + 3] = NEVER
      this._send(i)
      this.head = i
      this.n--
    }
    for (const T of this.trail) T.on = false
  }
  reset() {
    this.n = this.head = 0
    this.geo.setDrawRange(0, 0)
    for (const T of this.trail) T.on = false
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    this.geo.dispose()
    this.mat.dispose()
  }
}
const _row = new Float32Array(ACROSS * 3),
  /** Wax lies on the colour and lets the pen lines through. */
  WAXY = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor
  }
const FLAT = '  o = vec4(wax, smoothstep(.40, .56, cover) * .88 * (1. - vC.z) * smoothstep(0., .12, uTime - vS.w));'
/** Where everything is a flat colour with a sharp edge, so are the strokes. A style says so with: export { flat as scribble } from './scribble.js' */
export function flat(mat) {
  mat.fragmentShader = mat.fragmentShader.replace('//:paper', FLAT)
}
/** The same for a sheet that carries printing plates and not colours: as pure an ink as there is for it, or three plates over each other would make every dark crayon the same mud. */
export function print(mat) {
  mat.fragmentShader = mat.fragmentShader.replace(
    '//:paper',
    '  float lo = min(wax.r, min(wax.g, wax.b)), hi = max(wax.r, max(wax.g, wax.b));\n  wax = (wax - lo) / max(hi - lo, .15);\n' + FLAT
  )
}
/** And where there is nothing but light, they are light. */
export function glow(mat) {
  mat.blendSrc = THREE.OneFactor
  mat.blendDst = THREE.OneFactor
  mat.fragmentShader = mat.fragmentShader.replace(
    '//:paper',
    '  o.rgb = wax * wax * cover * (.5 + .5 * vC.y) * 1.1 * (1. - vC.z) * smoothstep(0., .12, uTime - vS.w);'
  )
}
const VS = /* glsl */ `
in vec3 position;
in vec4 aS;
in vec2 aC;
out vec4 vS; // metres along the ribbon, metres across it, half its width there, and when it was drawn
out vec3 vC; // whose crayon, how hard it is pressed, and how far off in the haze
void main() {
  vS = aS;
  vec4 p = viewMatrix * vec4(position, 1.);
  vC = vec3(aC.x, aC.y / 255., smoothstep(uFog.x, uFog.y, -p.z));
  gl_Position = aS.w > uTime ? vec4(2., 2., 2., 1.) : projectionMatrix * p;
}
`
const FS = /* glsl */ `
in vec4 vS;
in vec3 vC;
out vec4 o;
uniform vec3 uCrayon[2];
const float GAP = .56; // metres from one stroke to the next
void main() {
  // Strokes run the way the car went, a little aslant, so they lead into the distance instead of lying across the road like a zebra crossing.
  vec4 m = texture(uNoise, vS.xy * vec2(.030, .110) + vC.x * .37);
  float q = (vS.y + vS.x * .10 + (m.r - .5) * .60) / GAP, i = floor(q), off = (q - i - .5) * GAP, px = fwidth(q) * GAP; // which stroke, how far from its middle, and what a pixel covers of all this
  vec4 h = fract(sin(vec4(1., 2.3, 3.7, 5.1) * (i * 12.9898 + vC.x * 7.7 + 3.1)) * 43758.5453);
  float len = 5.5 + 7. * h.x, p = vS.x / len + h.y, n = floor(p), end = (.5 - abs(p - n - .5)) * len; // each as long as an arm reaches; end: metres to its nearer end
  vec2 k = fract(sin(vec2(i * 3.1 + n * 17.3, i * 7.9 + n * 5.7)) * 917.3);
  float w = .15 + .08 * k.x, line = smoothstep(w + px * .7, w - px * .5, abs(off)) * smoothstep(.06, .30, end) * step(.08, k.y);
  float edge = vS.z * (.80 + .30 * texture(uNoise, vec2(vS.x * .040 + h.z, .7)).r), within = smoothstep(edge + .04, edge - .30, abs(vS.y - off)); // every stroke stops where the hand felt like it
  float cover = mix(line, .56, smoothstep(.22, .55, px / GAP)) * within; // too far off to tell them apart: the tone they make together
  float press = cover * (.56 + .40 * vC.y) * (.76 + .30 * k.x + .22 * m.b), tooth = texture(uNoise, gl_FragCoord.xy / (uPx * 236.)).g;
  float a = smoothstep(1. - press, 1.24 - press, tooth) * .92 * (1. - vC.z) * smoothstep(0., .12, uTime - vS.w);
  vec3 wax = uCrayon[int(vC.x + .5)];
  o = vec4(wax * (.92 + .16 * m.a), a);
  //:paper
}
`
