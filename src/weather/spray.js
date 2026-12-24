import * as THREE from 'three'
import { drop, loose, sheet } from './loose.js'

/** What the wheels throw up: water in the rain, powder in the snow. Two fans for every car. */
export class Spray {
  constructor(S) {
    this.S = S
    this.u = {
      uSpray: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
      uSprayV: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }
    }
    this.mesh = loose(S, { ...sheet(9, 5), count: Math.min(6, S.cars.length) * 2, vs: FAN_VS, fs: FAN_FS, order: 60.5, uniforms: this.u })
  }
  /** How much there is to throw: wet ground, or snow. */
  frame() {
    const U = this.S.page.u,
      much = Math.max(U.uWet.value.x, U.uSnow?.value.x ?? 0),
      { uSpray, uSprayV } = this.u
    this.mesh.visible = much > 0.05
    if (!this.mesh.visible) return
    this.S.v.forEach((v, i) => {
      const on = v.grounded === false ? 0 : much,
        fwd = v.fwd || 0
      uSpray.value[i]?.set(v.x, v.ground ?? v.y, v.z, v.yaw)
      uSprayV.value[i]?.set(
        v.vx ?? Math.sin(v.yaw) * fwd,
        v.vz ?? Math.cos(v.yaw) * fwd,
        on * Math.min(1, Math.abs(fwd) / 24),
        v.slide ? Math.abs(v.beta || 0) : 0
      )
    })
  }
  dispose() {
    drop(this.S, this.mesh)
  }
}

/**
 * What a wheel throws up: a fan of blue wash. x: how long ago it left the wheel, y: from low and wide to high and steep. Where a drop is now follows from when it left, and where the wheel was then from how fast the car goes; so this too needs no memory.
 */
const FAN_VS = /* glsl */ `
in vec3 position;
uniform vec4 uSpray[6], uSprayV[6]; // the cars: where and which way; how fast, how much there is to throw, how far sideways
out vec4 q;
out float vz;
void main() {
  int car = gl_InstanceID >> 1;
  float side = (gl_InstanceID & 1) == 0 ? 1. : -1., t = position.x * .52, k = position.y;
  vec4 C = uSpray[car], V = uSprayV[car];
  vec2 f = vec2(sin(C.w), cos(C.w)), l = vec2(f.y, -f.x) * side, slip = V.xy - f * dot(V.xy, f);
  float push = V.z * (.8 + 1.2 * smoothstep(.1, .8, V.w)) * (.8 + .6 * puddle(C.xz - f * 1.3)), flick = one(floor(uTime * 24.) + float(gl_InstanceID) * 3.7);
  vec2 foot = C.xz - f * mix(1.1, 1.5, k) + l * 1.0 - V.xy * t * .11;
  vec3 v0 = vec3(0., mix(1.6, 5., k) * (.85 + .3 * flick), 0.);
  v0.xz = l * mix(5.6, 1.6, k) - slip * .15 - f * 1.4;
  vec3 p = vec3(foot.x, C.y + .06, foot.y) + v0 * t * min(push, 1.4) - vec3(0., 5.6 * t * t, 0.);
  p.y = max(p.y, C.y + .03);
  q = vec4(position.xy, push, float(gl_InstanceID) * 1.7);
  vec4 e = viewMatrix * vec4(p, 1.);
  vz = -e.z;
  gl_Position = projectionMatrix * e;
  if (push < .06) gl_Position = vec4(2., 2., 2., 1.);
}
`
const FAN_FS = /* glsl */ `
in vec4 q;
in float vz;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  // it runs outwards, tears into fingers, and the fingers into drops
  vec4 n = texture(uNoise, vec2(q.x * .13 - uTime * .55, q.y * .21 + q.w)), m = texture(uNoise, vec2(q.x * .42 - uTime * 1.5, q.y * .75 + q.w));
  float body = n.a * .45 + m.r * .55, need = .10 + q.x * .74 + pow(abs(q.y - .42) * 1.75, 3.) * .55 + max(.8 - q.z, 0.) * .3, a = smoothstep(need, need + .035, body);
  a *= smoothstep(-.3, .15, away(texture(uDepth, s).r) - vz) * smoothstep(2.2, 4.2, vz);
  if (a < .02) discard;
  float edge = smoothstep(need + .085, need + .03, body), core = smoothstep(need + .20, need + .42, body);
  vec3 c = ON_PAPER(mix(mix(uDrop[2], uDrop[2] * vec3(.58, .64, .80), edge * .85), vec3(1.), core * .7));
#ifdef NIGHT
  c = dusk(c, (uBack * vec4(vec3((s * 2. - 1.) / uCam.zw, -1.) * vz, 1.)).xyz);
#endif
  o = vec4(c, a * mix(.66, .92, edge));
}
`
