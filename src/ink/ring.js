import * as THREE from 'three'
import { HEAD } from './glsl.js'

/**
 * The drift ring: one brush stroke round the car, facing the reader. It starts under the car and goes round the way the tail swings; the wider the angle, the nearer it comes to closing.
 * The gold stretch is where a drift wants to be held. If the circle closes, you have gone round.
 */
export const GOLD = [0.46, 0.8],
  SPUN = 1.38 // radians: about 26 to 46 degrees, and 79
/** Slide angle -> how much of the circle is drawn. The gold part is stretched, so that there is room to work in it. */
export const closed = (a) =>
  a < GOLD[0]
    ? (0.58 * a) / GOLD[0]
    : a < GOLD[1]
      ? 0.58 + (0.27 * (a - GOLD[0])) / (GOLD[1] - GOLD[0])
      : Math.min(1, 0.85 + (0.15 * (a - GOLD[1])) / (SPUN - GOLD[1]))

export class Ring {
  constructor(page) {
    const n = page.theme.medium === 2
    this.a = 0
    this.g = 0
    this.r = 0
    this.side = 1
    this.scene = new THREE.Scene()
    this.u = {
      ...page.u,
      uRing: { value: new THREE.Vector4(0, 0, 0, 1) },
      uBeat: { value: new THREE.Vector2(0, 0) },
      uInkR: { value: new THREE.Color(...(n ? [0.93, 0.96, 1] : [0.13, 0.12, 0.17])) },
      uGoldR: { value: new THREE.Color(...(n ? [1, 0.76, 0.24] : [0.93, 0.64, 0.08])) },
      uZone: { value: new THREE.Vector2(closed(GOLD[0]), closed(GOLD[1])) },
      uPale: { value: 0 } // 1 on a page that has gone dark (src/weather): a light pen, with a dark edge under everything
    }
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader:
        HEAD +
        `in vec3 position; out vec2 q; void main() { q = position.xy * 6.6; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(q, 0., 1.); }`,
      fragmentShader:
        HEAD +
        /* glsl */ `
in vec2 q;
out vec4 o;
uniform vec4 uRing;
uniform vec2 uZone, uBeat;
uniform float uPale;
uniform vec3 uInkR, uGoldR; // uRing: drawn, gold, strength, side
void main() {
  float r = length(q);
  if (r < 2.0 || r > 3.25) discard;
  float s = fract(atan(q.x * uRing.w, -q.y) / 6.2831853 + 1.), k = uRing.x, hot = smoothstep(uZone.y + .02, .98, k), g = uRing.y; // s: 0 behind the car, running the way it slides
  vec4 n = texture(uNoise, vec2(s * 1.7, r * .11)), f = texture(uNoise, vec2(s * .42 + .1, r * 1.05)), w0 = texture(uNoise, vec2(s * 2.6 + uBoil * .21, .3));
  float R = 2.42 + (n.r - .5) * .06 + (w0.r - .5) * .05 * (1. + hot * 2.), head = smoothstep(k, k - .07, s), wd = (.040 + .026 * n.a) * (1. + .75 * g + .5 * smoothstep(.12, .0, s)) * mix(.45, 1., head) * (1. + uBeat.x * .5), d = abs(r - R), px = fwidth(r) + 1e-4;
  float body = smoothstep(wd + px, wd - px * .5, d) * step(s, k), dry = smoothstep(.20 + .34 * s, .42 + .30 * s, f.b + .35 * (1. - s) + g * .3);
  body *= mix(dry, 1., .25 + .4 * g);
  vec3 c = mix(mix(uInkR, vec3(.94, .93, .88), uPale), uGoldR * (.92 + .28 * n.r + .22 * smoothstep(.55, .9, f.b)), g);
  c = mix(c, vec3(.80, .13, .09), hot * (1. - g));
  float a = body * mix(.80, .97, max(g, hot));
  float zr = 2.62, zone = step(uZone.x, s) * step(s, uZone.y), mark = smoothstep(.016 + px, .016, abs(r - zr - (n.r - .5) * .03)) * zone * smoothstep(.25, .4, f.r + .1);
  for (int i = 0; i < 2; i++) {
    float e = abs(s - (i == 0 ? uZone.x : uZone.y)) * 6.2831853 * r;
    mark = max(mark, smoothstep(.016 + px, .016, e) * smoothstep(.15, .12, abs(r - zr + .03)));
  }
  float m = mark * (.80 - .3 * g);
  c = mix(c, uGoldR, m * (1. - a));
  a = max(a, m); // the gold stretch, ticked in pencil
  float rr = 2.42 + uBeat.y * .7, wave = smoothstep(.03 + px, .0, abs(r - rr)) * (1. - uBeat.y) * step(.001, uBeat.y) * .8;
  c = mix(c, uGoldR, wave * (1. - a));
  a = max(a, wave);
  float under = uPale * max(.62 * smoothstep(wd + .10, wd + .025, d) * step(s, k + .004), .5 * smoothstep(.085, .03, abs(r - zr)) * zone), all = a + under * (1. - a);
  c = mix(vec3(.05, .05, .13), c, a / max(all, 1e-4));
  o = vec4(c, all * uRing.z);
}
`
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.scene.add(this.mesh)
    this.beat = 0
    this.wave = 0
  }
  /** Once a frame. v: the car as drawn (position, attitude, velocity), a: slide angle, on: is it sliding, gold: is it being held there */
  step(real, v, a, on, gold, beat) {
    const f = (r) => 1 - Math.exp(-r * real)
    this.r += ((on ? 1 : 0) - this.r) * f(on ? 14 : 5)
    this.a += ((on ? a : 0) - this.a) * f(on ? 26 : 7)
    this.g += ((gold ? 1 : 0) - this.g) * f(gold ? 16 : 9)
    if (on && Math.abs(v.beta) > 0.05) this.side = v.beta > 0 ? 1 : -1
    if (beat) {
      this.beat = 1
      this.wave = 0.001
    }
    this.beat *= 1 - f(7)
    if (this.wave > 0) {
      this.wave += real * 1.9
      if (this.wave >= 1) this.wave = 0
    }
    this.u.uRing.value.set(closed(this.a), this.g, this.r, this.side)
    this.u.uBeat.value.set(this.beat, this.wave)
    this.x = v.x
    this.y = v.y + 0.72
    this.z = v.z
    this.mesh.visible = this.r > 0.01
  }
  render(gl, cam) {
    if (!this.mesh.visible) return
    const m = this.mesh.matrix
    m.copy(cam.matrixWorld)
    m.setPosition(this.x, this.y, this.z)
    this.mesh.matrixWorld.copy(m)
    gl.render(this.scene, cam)
  }
  dispose() {
    this.mesh.geometry.dispose()
    this.mat.dispose()
  }
}
