import * as THREE from 'three'
import { HEAD } from '../ink/glsl.js'
import { weave } from '../ink/weave.js'

/**
 * Between the sheet and the page: a smaller picture in which the weather works out what it does to every place of the page. Two numbers for each: how much is LEFT of what lies there (the colour, and in a the pen), and what is LAID over it.
 * Water and light are soft by nature, so a quarter of the points will do, on a phone a sixteenth, and it costs that much less. The page itself then needs only one look (page, pageEnd below).
 *
 * Each kind of weather brings a piece of it (`wash`), one after the other. In scope: v, z (metres from the eye) and those of the four neighbours a b c d, cc and nA as in the page, and what common.js finds out. They change left and laid.
 * Afterwards quads may be laid on top (this.scene): lights add themselves this way.
 */
export class Wash {
  constructor(page, pieces) {
    this.page = page
    /** How many points of the sheet share one of the wash, each way. */
    this.coarse = page.q > 1 ? 2 : 4
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      count: 2,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    })
    page.fu.uLeft.value = this.rt.textures[0]
    page.fu.uLaid.value = this.rt.textures[1]
    this.u = page.fu
    this.scene = new THREE.Scene()
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      defines: { MEDIUM: page.theme.medium, COARSE: this.coarse, ...page.ink.defines },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: weave(HEAD, page.ink) + LAYERS + START + pieces.join('\n') + '\n}'
    })
    const all = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      this.mat
    )
    all.frustumCulled = false
    all.renderOrder = -1
    this.scene.add(all)
  }
  /** The sheet is drawn, the page is not. */
  draw(camera) {
    const { page, rt } = this,
      w = Math.ceil(page.rt.width / this.coarse),
      h = Math.ceil(page.rt.height / this.coarse)
    if (rt.width !== w || rt.height !== h) {
      rt.setSize(w, h)
      this.u.uLays.value.x = 1.7 / w
      this.u.uLays.value.y = 1.7 / h
    }
    page.gl.setRenderTarget(rt)
    page.gl.render(this.scene, camera)
    page.gl.setRenderTarget(null)
  }
  dispose() {
    this.scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    this.rt.dispose()
  }
}
/** Outputs, and distances: for everything that is drawn into the wash. Each of its points looks at one point of the sheet, always the same corner of its square: halfway between two of them, the card would take now one and now the other. */
export const LAYERS = /* glsl */ `
layout(location = 0) out vec4 left;
layout(location = 1) out vec4 laid;
uniform sampler2D uSheet, uDepth;
uniform vec4 uCam;
uniform vec2 uOut;
uniform vec3 uPaper, uInk;
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
// light lifts what was washed over the paper; on a blueprint, where no paper is bare, it has to be rubbed on
#if MEDIUM == 2
#define LIGHT(c, gone) left = vec4(0., 0., 0., gone); laid = vec4(c, gone);
#else
#define LIGHT(c, gone) left = vec4(c, gone); laid = vec4(0., 0., 0., 0.);
#endif
/** Which point of the sheet this is, and how far away the thing there. */ ivec2 mine() {
  return ivec2(gl_FragCoord.xy) * COARSE;
}
float far(ivec2 p) {
  return lin(texelFetch(uDepth, clamp(p, ivec2(0), ivec2(uRes) - 1), 0).r);
}
`
const START = /* glsl */ `
void main() {
  ivec2 me = mine();
  vec2 v = (vec2(me) + .5) / uRes, e = float(COARSE) / uRes, cc = abs(v * 2. - 1.);
  float z = far(me), a = far(me + ivec2(COARSE, 0)), b = far(me - ivec2(COARSE, 0)), c = far(me + ivec2(0, COARSE)), d = far(me - ivec2(0, COARSE));
  vec4 nA = texture(uNoise, v * uRes / (300. * uPx)), nB = texture(uNoise, v * uRes / (74. * uPx));
  left = vec4(1.);
  laid = vec4(0.);
`
/** On the page: what the wash found out. Its edges break up in the tooth of the paper, as water does, so nobody sees how coarse it is. */
export const page = {
  head: /* glsl */ `
uniform sampler2D uLeft, uLaid;
uniform vec3 uLays; // how far the tooth of the paper may carry an edge, and whether anything is laid on just now
`,
  pageWash: /* glsl */ `
vec2 wAt = v + off + (vec2(t.g, t2.g) - .5) * uLays.xy;
vec4 wLeft = texture(uLeft, wAt), wLaid = uLays.z > 0. ? texture(uLaid, wAt) : vec4(0.);
`,
  pageEnd: /* glsl */ `
  col += wLaid.rgb * (1. - .7 * ink);
`
}
/** The last word before colour, pen and paper are put together. */
export const settle = {
  pageWash: /* glsl */ `
  w *= wLeft.rgb;
  ink *= wLeft.a;
`
}
