// What this sheet adds to the brush and the ink it is drawn with (docs/INK.md): the dragon, which is a stroke and not a thing, and the ink that it leaves on the road.
import { FS, VS, WIDE } from './dragon.js'

const BLOTS = 9
let three = null // the page hands it over, so that the worker who draws the map need not load it
/** What giant.js has left for the page: it travels with the thing that moves it. (A drawn track in this style has no dragon.) */
const dragon = (data) => data?.movers?.find((m) => m.key === 'dragon')?.p

/** The way of the dragon as a picture for the graphics card, the numbers it is moved by, and where its ink lies since when (giant.js writes them, from the clock alone). */
export const uniforms = (T, V3, THREE, data) => {
  three = THREE
  const D = dragon(data)?.way,
    n = D?.n ?? 8,
    rows = Math.ceil(n / WIDE) * 2,
    px = new Float32Array(WIDE * rows * 4)
  if (D)
    for (let r = 0; r < rows / 2; r++)
      for (const [k, list] of [
        [0, D.P],
        [1, D.U]
      ])
        px.set(list.subarray(r * WIDE * 4, Math.min(list.length, (r + 1) * WIDE * 4)), (r * 2 + k) * WIDE * 4)
  const way = new THREE.DataTexture(px, WIDE, rows, THREE.RGBAFormat, THREE.FloatType)
  way.needsUpdate = true
  return {
    uWay: { value: way },
    uWays: { value: n },
    uBeast: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uBlots: { value: Array.from({ length: BLOTS }, (_, i) => new THREE.Vector4(...(dragon(data)?.blots[i] || [0, 0, 0, 0]))) },
    uInked: { value: new THREE.Vector4(-1, -1, 0, 0) }
  }
}
export const head = /* glsl */ `
uniform vec4 uBlots[${BLOTS}], uInked; // blots: x z, how big, how much later. uInked: when it sneezed, and when it lay down on the bridge (-1: not yet)
/** How much of the ink lies at p that the dragon has sneezed over the road: 0 none, 1 a black you could fall into. */ float spilt(vec2 p) {
  float age = uTime - uInked.x, d = 9.;
  if (uInked.x < 0. || age < 0. || distance(p, uBlots[4].xy) > 46.) return 0.;
  for (int i = 0; i < ${BLOTS}; i++) {
    float late = age - uBlots[i].w;
    if (late > 0.) d = min(d, distance(p, uBlots[i].xy) - uBlots[i].z * (1. - exp(-9. * late)));
  }
  vec4 n = texture(uNoise, p * .043), m = texture(uNoise, p * .17);
  float fringe = d + (n.r - .5) * 6.5 + (m.a - .5) * 2.6;
  return max(smoothstep(.25, -.25, fringe), smoothstep(.80, .84, m.r) * smoothstep(4.5, 1., d));
}
`
/** On the road and beside it. at: where; along: metres in the direction in which it glistens. */
const pool = (at, along) => /* glsl */ `
float lies = spilt(${at});
if (lies > 0.) {
  float wet = 1. - .55 * smoothstep(6., 26., uTime - uInked.x);
  // the sky in it, in long strokes, as a brush would leave them out
  vec3 look = normalize(vW - cameraPosition);
  float sky = smoothstep(.70, .86, texture(uNoise, ${along}).b + .16 * smoothstep(-.10, -.02, look.y)) * wet;
  o = mix(o, vec4(vec3(1.), mix(.99, .16, sky * .85) * mix(.80, 1., wet)), lies);
}
`
export const roadEnd = pool('uv', 'vec2(s * .010 + look.x * .3, d * .055)')
export const groundEnd = pool('uv', 'uv.yx * vec2(.010, .055)')
/** The same again for a sheet in another mood: it comes after all weather, so that the ink lies on top of the snow (src/weather/style.js). */
export const last = { roadEnd, groundEnd }

/** Tyres take the ink away with them: on black their marks are white. The first moment, too, at which there is a page to put the dragon on. */
export function marks(mat, page) {
  mat.vertexShader = mat.vertexShader.replace('void main() {', 'out vec3 vAt; void main() { vAt = position;')
  mat.fragmentShader = mat.fragmentShader
    .replace(
      'void main() {',
      `
${head} in vec3 vAt;
/** Was it black under the wheel at that time? */ float black(float when) {
  float back = uInked.y >= 0. && when > uInked.y && when < uInked.y + 9. && abs(vAt.x) < 7.6 && vAt.z > -64. && vAt.z < -5. ? 1. : 0.;
  return max(back, uInked.x >= 0. && when > uInked.x ? spilt(vAt.xz) : 0.);
}
void main() {
`
    )
    .replace(
      'o = vec4(uTint[c], clamp(',
      'float under = black(v.w); k = max(k, e * under * .9); o = vec4(mix(uTint[c], vec3(1.), under), clamp('
    )
  const m = dragon(page.data)?.mesh
  if (!m) return
  const g = new three.BufferGeometry()
  for (const [name, list] of [
    ['aA', m.a],
    ['aB', m.b],
    ['aC', m.c],
    ['aD', m.d]
  ])
    g.setAttribute(name, new three.BufferAttribute(list, 4))
  g.setIndex(new three.BufferAttribute(m.i, 1))
  const it = new three.Mesh(g, page.make(VS, FS, { state: { side: three.DoubleSide, blending: three.NoBlending } }))
  it.frustumCulled = false
  it.matrixAutoUpdate = false
  it.renderOrder = 1.5 // after the houses, before the land: it covers a lot of both
  page.u.uWay.mesh = it
  page.scene.add(it)
}
export const dispose = (u) => {
  u.uWay.value.dispose()
  u.uWay.mesh?.material.dispose()
}
