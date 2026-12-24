// Fireworks. Coloured pencils scratched outwards from a point, sparks that fall as ticks. Each of them leaves its colour behind: on the sky, on the water and on the roofs below it, for good.
import * as THREE from 'three'
import { hash2, smooth } from '../core/math.js'
import { lag } from './forecast.js'
import { drop, loose } from './loose.js'

const LIVE = 7, // so many are in the sky at once
  KEEP = 12, // and of so many the colour is remembered
  STROKES = 96,
  RISE = 1.05, // seconds on the way up
  LAST = 3.4 // seconds until the last spark is out
/** Coloured pencils: bright ones, for dark paper. */
const PENCILS = [0xff5a4a, 0xffc13d, 0x6fc3ff, 0x8be08a, 0xff8ad0, 0xfff3d6, 0xc79bff]
export const uniforms = (V3, V4) => ({
  uBurst: { value: Array.from({ length: KEEP }, () => new V4(0, 0, 0, 1e9)) }, // where, and when it went off
  uBurstC: { value: Array.from({ length: KEEP }, () => new V4()) }, // its colour, and how big it is
  uBursts: { value: 0 }
})
const head = /* glsl */ `
uniform vec4 uBurst[${KEEP}], uBurstC[${KEEP}];
uniform int uBursts;
`
/** In the wash (wash.js), after the night: the sky, the water and the roofs keep the colour of every one of them, and while it burns it lights whatever faces it. */
const wash = /* glsl */ `
for (int i = 0; i < uBursts; i++) {
  vec4 B = uBurst[i], C = uBurstC[i];
  float age = uTime - B.w;
  if (age <= 0.) continue;
  float grown = 1. - exp(-age * 1.6), glow = exp(-age * 1.9) * smoothstep(0., .06, age);
  vec3 to = B.xyz - cameraPosition;
  if (wSky) {
    float off = acos(clamp(dot(wD, normalize(to)), -1., 1.)) * length(to) / C.w + (nA.r - .5) * .55 + (nB.r - .5) * .12;
    float blot = smoothstep(1.25 * grown, .55 * grown, off), edge = blot * (1. - blot) * 4.;
    laid.rgb += C.rgb * (blot * .13 + edge * .05 + glow * .42 * exp(-off * off * 1.4)) * (1. - left.rgb * .5);
  } else {
    float far1 = distance(wW.xz, B.xz) / (C.w * 1.7) + (texture(uNoise, wW.xz * .021 + float(i)).r - .5) * .7, blot = smoothstep(grown, grown * .45, far1) * clamp(wN.y + .35, 0., 1.);
    left.rgb *= mix(vec3(1.), C.rgb * 1.15, blot * .34);
    vec3 way = normalize(B.xyz - wW);
    laid.rgb += C.rgb * glow * .20 * clamp(dot(wN, way) * .8 + .2, 0., 1.) * smoothstep(420., 90., distance(B.xyz, wW));
  }
}
`
export const fireworks = { head, wash }

export class Fireworks {
  /** mood.launch: [[x, z], …] where they go up; without it, somewhere ahead. cat: does one in five look like the cat? */
  constructor(S, sky, mood) {
    this.S = S
    this.sky = sky
    this.launch = mood.launch
    this.shape = mood.shape ? 1 : 0
    this.log = []
    this.u = { uShape: { value: this.shape } }
    this.mesh = loose(S, {
      corners: [0, -1, 0, 0.5, -1, 0, 1, -1, 0, 0, 1, 0, 0.5, 1, 0, 1, 1, 0],
      index: [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4],
      count: STROKES * LIVE,
      vs: STROKE_VS,
      fs: STROKE_FS,
      order: 57,
      uniforms: this.u
    })
  }
  step(t) {
    const was = this.was ?? t,
      S = this.S
    this.was = t
    if (!(t > was && t - was < 0.2)) return
    // from the last lap on, and at the finish twice as many. Where nothing ever ends (driving about, the picture behind the menu) a few every minute
    if (S.done && !this.end) this.end = { t }
    const roam = S.mode === 'free' || S.mode === 'show',
      from = this.sky.laps.find((l) => l.n === 'last')?.t ?? this.end?.t ?? (roam ? this.sky.t0 + 12 : Infinity),
      r = this.sky.rocket(was, t, from) || (this.end && t - this.end.t < 16 ? this.sky.rocket(was + 50, t + 50, from) : null)
    if (r && !(roam && (t - from) % 60 > 11)) this._send(r, t)
    for (const e of this.log) {
      const at = e.t + e.late
      if (was < at && t >= at) S.audio?.hit('fireworks', e.loud, S._pan(e.x, e.z))
    }
  }
  _send({ seed }, t) {
    const S = this.S,
      c = S.car,
      e = S.cam.matrixWorld.elements,
      look = Math.atan2(-e[8], -e[10]),
      q = (k) => hash2(seed, k)
    let x, z
    // the place that is nearest to where the reader looks; if all of them are behind him, one ahead
    const best = (this.launch || [])
      .map(([a, b]) => ({
        a,
        b,
        off: Math.abs(Math.atan2(Math.sin(Math.atan2(a - c.x, b - c.z) - look), Math.cos(Math.atan2(a - c.x, b - c.z) - look)))
      }))
      .sort((m, n) => m.off - n.off)[0]
    if (best && best.off < 0.75) {
      x = best.a + (q(31) - 0.5) * 70
      z = best.b + (q(32) - 0.5) * 50
    } else {
      const a = look + (q(31) - 0.5) * 0.9,
        d = 120 + 110 * q(32)
      x = c.x + Math.sin(a) * d
      z = c.z + Math.cos(a) * d
    }
    const far = Math.hypot(x - c.x, z - c.z),
      size = 20 + 20 * q(33),
      b = {
        t: t + RISE,
        x,
        y: S.ground.land(c.x, c.z) + 10 + far * 0.11 + 15 * q(34), // about twelve degrees up: where somebody at the wheel can see it
        z,
        size,
        seed,
        color: PENCILS[Math.floor(q(35) * PENCILS.length)],
        loud: 1 - 0.6 * smooth(60, 320, far),
        late: lag(far)
      }
    this.log.push(b)
    if (this.log.length > 80) this.log.shift()
    S.tape?._sound(5, 'fireworks', 0, b.loud, RISE + b.late, x, b.y, z)
    S.audio?.hit('whistle', b.loud * 0.6, S._pan(x, z))
    S.tape?._sound(5, 'whistle', 0, b.loud * 0.6, 0, x, b.y, z)
    // the colour of what stands below comes, too
    if (!S.done) S.page.soak(x, z, 22, 1, 3)
  }
  frame(camera, t) {
    const U = this.S.page.u,
      seen = this.log.filter((e) => e.t - RISE <= t).slice(-KEEP),
      { uBurst, uBurstC } = U
    seen.reverse().forEach((e, i) => {
      uBurst.value[i].set(e.x, e.y, e.z, e.t)
      uBurstC.value[i].set(((e.color >> 16) & 255) / 255, ((e.color >> 8) & 255) / 255, (e.color & 255) / 255, e.size)
    })
    U.uBursts.value = seen.length
    const live = seen.filter((e) => t - e.t < LAST).length
    this.mesh.visible = live > 0
    this.mesh.geometry.instanceCount = STROKES * Math.min(LIVE, live)
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t - RISE > t) this.log.pop()
    if (this.end && this.end.t > t) this.end = null
    this.was = t
  }
  reset() {
    this.log.length = 0
    this.end = null
    this.was = undefined
  }
  dispose() {
    drop(this.S, this.mesh)
  }
}
/** One scratch of the pencil. It starts near the middle and runs outwards, slower and slower, and stays on the paper a while; then the sparks at its end fall, each of them only a tick. What it looks like as a whole goes with its number: a ball, a ring, a willow, or a face with two ears. */
const STROKE_VS = /* glsl */ `
in vec3 position;
uniform vec2 uOut;
uniform float uShape;
out vec3 q;
flat out vec4 c;
void main() {
  int b = gl_InstanceID / ${STROKES}, j = gl_InstanceID - b * ${STROKES};
  vec4 B = uBurst[b], C = uBurstC[b];
  float age = uTime - B.w, id = B.x * .37 + B.z * .11, i = float(j) + id, r1 = one(i), r2 = one(i + .37), r3 = one(i + .71), kind = floor(one(id + 3.) * 5.);
  gl_Position = vec4(2., 2., 2., 1.);
  vec3 a, e;
  float w = 1.5 + 1.6 * r2, fade = 1.;
  if (age < 0.) { // on its way up: a single line with a kink in it
    if (j > 0 || age < -${RISE.toFixed(2)}) return;
    float k = 1. + age / ${RISE.toFixed(2)}, y = 1. - (1. - k) * (1. - k), y0 = max(y - .16, 0.);
    a = B.xyz - vec3(0., (1. - y0) * B.y, 0.);
    e = B.xyz - vec3(sin(age * 30.) * .4, (1. - y) * B.y, 0.);
    w = 1.6;
  } else {
    if (age > ${LAST.toFixed(1)}) return;
    float y = 1. - 2. * (float(j) + .5) / ${STROKES.toFixed(1)}, t = float(j) * 2.39996 + id, s = sqrt(max(1. - y * y, 0.));
    vec3 d = vec3(cos(t) * s, y, sin(t) * s), side = normalize(cross(vec3(0., 1., 0.), B.xyz - cameraPosition));
    float R = C.w * (.75 + .35 * r1), k = 1. - exp(-age * 3.4), sag = 0.;
    if (kind < 1.5) d = normalize(d + (vec3(r1, r2, r3) - .5) * .25);
    else if (kind < 2.5) { // a ring that stands on edge
      float an = float(j) / ${STROKES.toFixed(1)} * 6.2831853;
      d = side * cos(an) + vec3(0., 1., 0.) * sin(an);
      R = C.w * (j % 2 == 0 ? .95 : .55);
    } else if (kind < 3.5 || uShape < .5) { // a willow
      d.y = abs(d.y) * .6 + .1;
      sag = 1.;
    } else { // two ears
      float an = float(j) / ${STROKES.toFixed(1)} * 6.2831853, up = sin(an), ear = max(0., 1. - abs(abs(an - 1.5708) - .62) * 3.4);
      d = side * cos(an) + vec3(0., 1., 0.) * up;
      R = C.w * (.72 + .50 * ear) * (j % 6 == 0 ? .34 : 1.);
    }
    float fall = age * age * (1.1 + 3.6 * sag) + age * .4, tick = step(1.15 + .5 * r3, age), from = mix(.18, .72, smoothstep(.35, 1.7, age)) * k;
    e = B.xyz + d * R * k - vec3(0., fall, 0.);
    a = tick > .5 ? e + vec3(0., 1.1 + r2 * .8, 0.) : B.xyz + d * R * from - vec3(0., fall * from * from, 0.);
    fade = smoothstep(${LAST.toFixed(1)}, 1.6, age + r3 * .8) * (tick > .5 ? .35 + .65 * step(.45, fract(age * (3. + 3. * r1) + r2)) : 1.);
  }
  vec4 va = viewMatrix * vec4(a, 1.), vb = viewMatrix * vec4(e, 1.);
  if (va.z > -1. || vb.z > -1. || fade < .02) return;
  vec4 ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 sa = ca.xy / ca.w * uOut * .5, sb = cb.xy / cb.w * uOut * .5, v = sb - sa;
  float len = max(length(v), 1e-3), px = w * uOut.y / 760. * clamp(150. / -vb.z, .7, 1.7);
  v /= len;
  vec2 n = vec2(-v.y, v.x), at = mix(sa, sb, position.x) + v * (position.x - .5) * px + n * (position.y * (px * .5 + 1.) + sin(position.x * 3.1416) * (r2 - .5) * len * .10);
  q = vec3(position.y * (px * .5 + 1.), px * .5 * (.55 + .6 * position.x), position.x);
  c = vec4(mix(C.rgb, vec3(1., .97, .88), .30 * r3 + .25 * step(age, .12)), fade);
  gl_Position = vec4(at / uOut * 2., cb.z / cb.w, 1.);
}
`
const STROKE_FS = /* glsl */ `
in vec3 q;
flat in vec4 c;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  float z = texture(uDepth, s).r;
  if (z < .99999 && away(z) < away(gl_FragCoord.z)) discard;
  float grain = texture(uNoise, gl_FragCoord.xy / max(1., uOut.y / 760.) / 210.).g, a = smoothstep(q.y + .7, q.y - .6, abs(q.x)) * smoothstep(1.02 - c.a * .98, 1.24 - c.a * .9, grain * .8 + .28) * smoothstep(0., .25, q.z + .08);
  if (a < .02) discard;
  o = vec4(c.rgb * (.92 + .16 * grain), a);
}
`
