import { HEAD } from './glsl.js'
// Pen lines that belong to the car: drawn on the finished thing, at full resolution.
export const INK_LINES_VS =
  HEAD +
  /* glsl */ `
in vec3 aA, aB;
in vec4 aS;
uniform vec2 uView;
out vec4 v;
void main() {
  mat4 mv = viewMatrix * modelMatrix;
  vec4 a = mv * vec4(aA, 1.), b = mv * vec4(aB, 1.);
  if (a.z > -.1 || b.z > -.1) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 p = mix(a, b, aS.x);
  p.xyz *= .9985;
  vec4 c = projectionMatrix * p, ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uView;
  float l = length(d);
  d = l > .01 ? d / l : vec2(1., 0.);
  float k = uView.y / 900., w = aS.z * k * clamp(5.2 / -p.z, .35, 2.2) * (.72 + .5 * sin(aS.w * 3.14));
  c.xy += vec2(-d.y, d.x) * aS.y * (w * .5 + 1.) / uView * 2. * c.w;
  gl_Position = c;
  v = vec4(aS.y * (w * .5 + 1.), w * .5, aS.w, min(1., w * 1.1));
}
`
export const INK_LINES_FS =
  HEAD +
  /* glsl */ `
in vec4 v;
out vec4 o;
uniform sampler2D uDepth;
uniform vec2 uView;
uniform vec3 uInkC;
uniform float uGhost;
uniform vec4 uCam;
float away(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24) discard;
  float a = smoothstep(v.y + .6, v.y - .6, abs(v.x)) * v.w;
  o = vec4(uInkC * .55, a * .82 * uGhost);
}
`
