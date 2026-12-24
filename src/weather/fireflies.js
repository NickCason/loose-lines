// Fireflies. They drift about over the grass in pairs: one blinks, and the other one answers.
import * as THREE from 'three'
import { drop, loose, many } from './loose.js'

export class Fireflies {
  constructor(S, sky) {
    this.S = S
    this.sky = sky
    this.most = many(S.page, [80, 160, 280])
    this.mesh = loose(S, {
      count: this.most,
      vs: FLY_VS,
      fs: FLY_FS,
      order: 60,
      state: { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }
    })
  }
  frame(camera, t) {
    const much = this.sky.at('fireflies', t)
    this.mesh.visible = much > 0.01
    this.mesh.geometry.instanceCount = Math.ceil(this.most * Math.min(1, much))
  }
  dispose() {
    drop(this.S, this.mesh)
  }
}
const FLY_VS = /* glsl */ `
in vec3 position;
out vec2 q;
flat out vec3 c;
void main() {
  float n = float(gl_InstanceID), i = floor(n * .5), who = n - 2. * i;
  const float R = 70.;
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 mid = cameraPosition.xz + normalize(ahead.xz + 1e-4) * 24., p = vec2(one(i), one(i + .21)) * R + vec2(sin(uTime * .31 + i) + sin(uTime * .83 + i * 2.), cos(uTime * .27 + i * 1.3) + cos(uTime * .71 + i * 3.)) * 1.3;
  p = mid + (fract((p - mid) / R) - .5) * R;
  p += who * vec2(sin(uTime * .43 + i * 5.), cos(uTime * .37 + i * 5.)) * (.8 + .7 * one(i + .33)); // the second one flies about the first
  float y = landY(p) + .5 + 2.4 * one(i + .5) * one(i + .8) + .4 * sin(uTime * .9 + i * 2. + who * 2.);
  // a second of light, then some seconds of nothing
  float beat = uTime * (.22 + .08 * one(i + .4)) + one(i + .6) - who * .24, on = pow(max(0., sin(beat * 6.2831853)), 2.);
  vec4 v = viewMatrix * vec4(p.x, y, p.y, 1.);
  float z = -v.z;
  c = vec3(on * smoothstep(1.5, 4., z) * smoothstep(60., 40., z) * uLit, z, one(i + .9));
  v.xy += position.xy * max(.42, z * .013);
  q = position.xy;
  gl_Position = c.x > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.);
}
`
const FLY_FS = /* glsl */ `
in vec2 q;
flat in vec3 c;
out vec4 o;
void main() {
  if (away(texture(uDepth, fract(gl_FragCoord.xy / uOut)).r) < c.y - .1) discard;
  // a dot of bare paper, and round it the ink has been lifted a little
  float r = length(q) + (texture(uNoise, q * .11 + c.z).r - .5) * .16, I = smoothstep(.15, .08, r) + exp(-r * r * 9.) * .40 * smoothstep(.95, .6, r);
  if (I < .01) discard;
  o = vec4(mix(vec3(.72, 1., .36), vec3(1., .92, .45), c.z) * min(I, 1.) * c.x, 1.);
}
`
