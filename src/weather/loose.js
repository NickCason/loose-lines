import * as THREE from 'three'

/**
 * Loose things over the finished page and over the car: drops, flakes, spray, sparks. Many copies of one small shape, each placed by the graphics card from its number and the clock, so that a thousand cost the processor no more than one.
 * corners: x y z of the shape, one after the other; index: its triangles; vs, fs: main() and what it needs; uniforms of its own, blending (state).
 * kind: which weather it belongs to. A sheet with a style of its own can change the material: weather: { rain: { loose(material, page) { … } } } (docs/INK.md).
 */
export function loose(S, { corners = QUAD, index = [0, 1, 2, 0, 2, 3], count, vs, fs, kind, order = 61, uniforms = {}, state = {} }) {
  const g = new THREE.InstancedBufferGeometry(),
    page = S.page
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners), 3))
  g.setIndex(index)
  g.instanceCount = count
  const mesh = new THREE.Mesh(
    g,
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: page.head + ONE + vs,
      fragmentShader: page.head + LOOKING + fs,
      uniforms: { ...page.fu, ...uniforms },
      defines: { MEDIUM: page.theme.medium, ...page.ink.defines },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...state
    })
  )
  page.ink.weather?.[kind]?.loose?.(mesh.material, page)
  mesh.frustumCulled = false
  mesh.renderOrder = order
  S.over.add(mesh)
  S.weather?.all.push(mesh)
  return mesh
}
/** How many: for weak machines, for phones, for strong ones. */
export const many = (page, list) => list[Math.max(0, Math.min(2, Math.floor(page.q)))]
export function drop(S, mesh) {
  S.over.remove(mesh)
  mesh.geometry.dispose()
  mesh.material.dispose()
}
const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]
/** A flat grid of n by m, 0 to 1 both ways. */
export function sheet(n, m) {
  const corners = [],
    index = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) corners.push(i / n, j / m, 0)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const k = i * (m + 1) + j
      index.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1)
    }
  return { corners, index }
}

const ONE = /* glsl */ `
float one(float n) {
  return fract(sin(n * 78.233 + .5) * 43758.5453);
}
`
/** Over the finished page: what is on it here, and how far away. */
export const LOOKING = /* glsl */ `
uniform sampler2D uSheet, uDepth;
uniform vec4 uCam;
uniform vec2 uOut;
uniform vec3 uPaper, uInk;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
/** 1 where the page is dark, so that a stroke can be pale there. */ float gloom(vec2 s) {
  vec4 c = texture(uSheet, s);
#if MEDIUM == 2
  return 1.;
#else
  return smoothstep(.90, .66, dot(c.rgb, vec3(.3, .55, .15)) * (1. - c.a * .8));
#endif
}
`
