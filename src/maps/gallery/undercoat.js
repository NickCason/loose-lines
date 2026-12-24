// The car before it is finished: white paper and charcoal. Its lacquer needs a dozen shaders, more than the rest of the museum together, and nobody should have to wait for paint before driving off.
import * as THREE from 'three'
import { HEAD } from '../../ink/glsl.js'

const VS =
  HEAD +
  /* glsl */ `
in vec3 position, normal;
out vec3 vN, vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vN = mat3(modelMatrix) * normal;
  vP = position;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const FS =
  HEAD +
  /* glsl */ `
in vec3 vN, vP;
out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uCam;
uniform vec2 uView;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24) discard;
  vec3 n = normalize(vN);
  float light = dot(gl_FrontFacing ? n : -n, uSun) * .5 + .5, tooth = texture(uNoise, gl_FragCoord.xy / 256.).g, stroke = abs(fract((vP.x + vP.y * 1.4 - vP.z * .8) * 11.) - .5);
  vec3 c = mix(vec3(.36, .40, .50), vec3(.95, .93, .87), smoothstep(.15, .80, light + (tooth - .5) * .25));
  o = vec4(mix(c, vec3(.09, .10, .14), smoothstep(.13, .05, stroke) * smoothstep(.55, .25, light) * .7), 1.);
}
`
export class Undercoat {
  constructor(hero) {
    this.hero = hero
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: hero.u, vertexShader: VS, fragmentShader: FS })
  }
  /** Everything of the car that has a surface, in paper; its pen lines wait for the lacquer. */
  render(gl, camera) {
    const { hero, mat } = this,
      hidden = []
    hero.scene.traverse((m) => {
      if (m.isMesh && m.visible && !m.geometry.attributes.normal) {
        m.visible = false
        hidden.push(m)
      }
    })
    hero.u.uView.value.copy(hero.page.fu.uOut.value)
    hero.scene.overrideMaterial = mat
    gl.render(hero.scene, camera)
    hero.scene.overrideMaterial = null
    for (const m of hidden) m.visible = true
  }
  dispose() {
    this.mat.dispose()
  }
}
