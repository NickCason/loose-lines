import { HEAD } from './glsl.js'
// Pen lines that belong to the car: drawn on the finished thing, at full resolution.
export const INK_LINES_VS =
  HEAD +
  /* glsl */ `
in vec3 aA, aB, aT;
in vec4 aS;
uniform vec2 uView;
#ifdef CUT
uniform mat4 uCarInv;
uniform vec3 uCut;
#endif
out vec4 v; // a piece of line runs from aA to aB. aT: which way the whole line goes at this end of it, so that a piece and the next share their corners (left out: the way of the piece)
void main() {
  mat4 mv = viewMatrix * modelMatrix;
  vec4 a = mv * vec4(aA, 1.), b = mv * vec4(aB, 1.);
  if (a.z > -.1 || b.z > -.1) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
#ifdef CUT
  if (uCut.z > -50.) { // a sheet of paper is rising through the car, and takes the lines with it (src/race/tools/wings.js)
    float ha = (uCarInv * (modelMatrix * vec4(aA, 1.))).y - uCut.z, hb = (uCarInv * (modelMatrix * vec4(aB, 1.))).y - uCut.z;
    if (max(ha, hb) <= 0.) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
    if (ha < 0.) a = mix(a, b, ha / (ha - hb));
    if (hb < 0.) b = mix(b, a, hb / (hb - ha));
  }
#endif
  vec4 p = mix(a, b, aS.x);
  p.xyz *= .9985 - .012 / max(-p.z, 1.); // lifted off the lacquer, or it bites into the ribbon where it turns away
  vec4 c = projectionMatrix * p, on = projectionMatrix * (p + mv * vec4(normalize(dot(aT, aT) > 0. ? aT : aB - aA) * .02, 0.));
  vec2 d = (on.xy / on.w - c.xy / c.w) * uView;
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
