// The car, upside down in the polished floor. It is looked at from as far below the floor as the reader is above it, drawn small into a picture of its own, and laid on the parquet where the parquet can be seen.
// Only for machines with strength to spare (page.q > 1).
import * as THREE from 'three'

const VS = /* glsl */ `
in vec3 position;
out vec2 v;
out vec3 vD;
void main() {
  v = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
  vD = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.) * mat3(viewMatrix);
}
`
const FS = /* glsl */ `
in vec2 v;
in vec3 vD;
out vec4 o;
uniform sampler2D uCar, uDepth;
uniform vec4 uCam;
uniform float uFloor;
uniform mat4 uBelow; // from the world to the picture taken from below
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  if (vD.y > -.01) discard;
  // where this glance meets the floor, and whether something stands in front of it there
  float t = (cameraPosition.y - uFloor) / -vD.y;
  vec3 f = cameraPosition + vD * t;
  if (lin(texture(uDepth, v).r) < t - .12) discard;
  float wax = clamp(paintAt(f.xz) * 1.3 - .08, 0., 1.);
  vec4 n = texture(uNoise, f.xz * vec2(.31, .07)), m = texture(uNoise, f.xz * .9);
  vec4 b = uBelow * vec4(f, 1.);
  vec2 q = b.xy / b.w * .5 + .5 + (vec2(n.b, m.r) - .5) * mix(.016, .003, wax);
  if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) discard;
  vec4 c = textureLod(uCar, q, mix(2.6, .4, wax));
  float up = clamp(-normalize(vD).y, 0., 1.);
  o = vec4(c.rgb / max(c.a, .01), c.a * (.26 + .50 * wax) * mix(1.25, .7, smoothstep(.05, .5, up)) * (.8 + .3 * m.g));
  if (o.a < .01) discard;
}
`
export class Mirror {
  constructor(page, hero) {
    this.page = page
    this.hero = hero
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter
    })
    // seen from down there, nothing is in front of the car
    this.clear = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    this.clear.needsUpdate = true
    this.mat = page.make(VS, FS, { state: { transparent: true, depthTest: false, depthWrite: false } })
    this.own = { uCar: { value: this.rt.texture }, uFloor: { value: 0 }, uBelow: { value: new THREE.Matrix4() } }
    this.eye = new THREE.PerspectiveCamera()
    this.mat.uniforms = { ...page.fu, ...this.own }
    this.scene = new THREE.Scene()
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)
    quad.frustumCulled = false
    this.scene.add(quad)
    this.quad = quad
  }
  /** floor: the height it stands on. Call it before the car itself is drawn. */
  render(gl, camera, floor) {
    const { hero, rt } = this,
      depth = hero.u.uDepth,
      was = depth.value,
      out = this.page.fu.uOut.value,
      w = Math.round(out.x / 2),
      h = Math.round(out.y / 2)
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    // the eye goes through the floor. Its picture is the wrong way round, left and right, like every picture in a mirror; uBelow knows that
    const E = this.eye,
      m = E.matrixWorld.copy(camera.matrixWorld).elements
    for (const i of [1, 5, 9]) m[i] = -m[i]
    m[13] = floor * 2 - m[13]
    for (const i of [0, 1, 2]) m[i] = -m[i]
    E.matrixAutoUpdate = E.matrixWorldAutoUpdate = false
    E.matrixWorldInverse.copy(E.matrixWorld).invert()
    E.projectionMatrix.copy(camera.projectionMatrix)
    E.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    this.own.uBelow.value.multiplyMatrices(E.projectionMatrix, E.matrixWorldInverse)
    depth.value = this.clear
    gl.setRenderTarget(rt)
    gl.setClearColor(0, 0)
    gl.clear(true, true, false)
    gl.render(hero.scene, E)
    gl.setRenderTarget(null)
    depth.value = was
    this.own.uFloor.value = floor
    gl.render(this.scene, camera)
  }
  dispose() {
    this.rt.dispose()
    this.clear.dispose()
    this.mat.dispose()
    this.quad.geometry.dispose()
  }
}
