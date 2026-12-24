// Glitter. Somebody has opened the tube. It comes down in all colours, winks, and stays wherever there was any glue, which is everywhere.
import { drop, loose, many } from './loose.js'

/** Hearts, stars, dots and little squares, one colour each. In: q, -1 to 1; h.x which of them, h.y which colour. */
const SHAPES = /* glsl */ `
vec3 foil(float i) {
  i = floor(fract(i) * 7.);
  return i < .5 ? vec3(1., .30, .42) : i < 1.5 ? vec3(1., .76, .18) : i < 2.5 ? vec3(.42, .84, .38) : i < 3.5 ? vec3(.22, .72, 1.) : i < 4.5 ? vec3(.72, .42, .98) : i < 5.5 ? vec3(1., .52, .80) : vec3(.96, .96, 1.);
}
float cutout(vec2 p, float kind) {
  if (kind < .3) return length(p) - .82;
  if (kind < .5) return max(abs(p.x), abs(p.y)) - .68;
  if (kind < .8) {
    float a = atan(p.x, p.y), k = 1.2566371, f = abs(mod(a + k * .5, k) - k * .5);
    vec2 s = length(p) * vec2(sin(f), cos(f)), A = vec2(0., .98), B = .42 * vec2(sin(k * .5), cos(k * .5)), e = B - A;
    return dot(s - A, normalize(vec2(-e.y, e.x)));
  }
  vec2 s = vec2(abs(p.x), p.y) * .62 + vec2(0., .52);
  return ((s.y + s.x > 1.) ? length(s - vec2(.25, .75)) - .354 : min(length(s - vec2(0., 1.)), length(s - .5 * max(s.x + s.y, 0.))) * sign(s.x - s.y)) * 1.4;
}
`
export class Glitter {
  constructor(S, sky) {
    this.S = S
    this.sky = sky
    this.most = many(S.page, [180, 360, 640])
    this.falling = loose(S, { count: this.most, vs: SHAPES + FALL_VS, fs: SHAPES + FOIL_FS, order: 62 })
    this.lying = loose(S, { count: this.most, vs: SHAPES + LIE_VS, fs: SHAPES + FOIL_FS, order: 60 })
  }
  frame(camera, t) {
    const much = this.sky.at('glitter', t)
    for (const m of [this.falling, this.lying]) {
      m.visible = much > 0.01
      m.geometry.instanceCount = Math.ceil(this.most * Math.min(1, much))
    }
  }
  dispose() {
    drop(this.S, this.falling)
    drop(this.S, this.lying)
  }
}
const FALL_VS = /* glsl */ `
in vec3 position;
out vec2 q;
flat out vec4 h;
flat out vec3 at;
void main() {
  float i = float(gl_InstanceID), fall = 1.5 + 1.5 * one(i + .3);
  const vec3 BOX = vec3(26., 15., 26.);
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), mid = cameraPosition + ahead * 10., p = vec3(one(i), one(i + .11), one(i + .23)) * BOX;
  p += vec3(sin(uTime * 1.7 + i) * .4, -fall * uTime, cos(uTime * 1.3 + i * 2.) * .4);
  p = mid + (fract((p - mid) / BOX) - .5) * BOX;
  // it turns over and over; when it is flat to the reader it winks
  float a = uTime * (2.5 + 4. * one(i + .5)) + i, face = cos(a);
  vec4 v = viewMatrix * vec4(p, 1.);
  float size = (.12 + .15 * one(i + .7)) * smoothstep(1., 3., -v.z), spin = uTime * (one(i + .8) - .5) * 5. + i;
  vec2 e = vec2(position.x * max(abs(face), .12), position.y);
  v.xy += vec2(e.x * cos(spin) - e.y * sin(spin), e.x * sin(spin) + e.y * cos(spin)) * size;
  q = position.xy;
  h = vec4(one(i + .9), one(i + .43), pow(abs(face), 9.), -v.z);
  at = p;
  gl_Position = projectionMatrix * v;
}
`
/** What has come down lies there and glints when one goes past. */
const LIE_VS = /* glsl */ `
in vec3 position;
out vec2 q;
flat out vec4 h;
flat out vec3 at;
void main() {
  float i = float(gl_InstanceID);
  const float R = 40.;
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 mid = cameraPosition.xz + normalize(ahead.xz + 1e-4) * 15., p = mid + (fract((vec2(one(i), one(i + .21)) * R - mid) / R) - .5) * R;
  vec3 c = vec3(p.x, landY(p) + .05, p.y), to = normalize(cameraPosition - c);
  float size = .14 + .15 * one(i + .7), spin = i * 2.4, wink = pow(abs(sin(dot(to, vec3(31., 17., 23.)) + i)), 12.);
  vec2 e = vec2(position.x * cos(spin) - position.y * sin(spin), position.x * sin(spin) + position.y * cos(spin)) * size * (1. + .8 * wink);
  vec4 v = viewMatrix * vec4(c + vec3(e.x, 0., e.y), 1.);
  q = position.xy;
  h = vec4(one(i + .9), one(i + .43), wink, -v.z);
  at = c;
  gl_Position = projectionMatrix * v;
}
`
const FOIL_FS = /* glsl */ `
in vec2 q;
flat in vec4 h;
flat in vec3 at;
out vec4 o;
void main() {
  if (away(texture(uDepth, fract(gl_FragCoord.xy / uOut)).r) < h.w - .12) discard;
  // the scrap itself fills half the quad; the rest is for the flash it gives when it lies flat to the reader: four thin rays
  float d = cutout(q * 2., h.x), w = fwidth(d) + 1e-4, a = smoothstep(w, -w, d), ray = smoothstep(.80, 1., h.z) * smoothstep(.10, .02, min(abs(q.x), abs(q.y))) * smoothstep(1., .15, length(q));
  if (max(a, ray) < .02) discard;
  vec3 c = foil(h.y) * (.78 + .22 * step(q.x + q.y, 0.));
  c = mix(c, vec3(1.), clamp(h.z * 1.2, 0., 1.));
  c = mix(c * .55, c, smoothstep(-w * 1.2, -w * 2.6, d));
  o = vec4(mix(c, vec3(1.), ray), max(a, ray) * smoothstep(30., 16., h.w));
}
`
