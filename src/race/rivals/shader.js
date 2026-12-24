// How the paper of a rival is shaded. Plugged into Actors (src/ink/actors.js) by Rivals.
import { HATCH, LOOK } from '../../ink/glsl.js'
import { PENCIL } from '../../ink/cast.js'

/** Same drawing as the world's paper, but the shading is laid out on the car itself, so it turns with it. */
export const PAPER =
  HATCH +
  LOOK +
  PENCIL +
  /* glsl */ `
uniform vec4 uLead; // the colour of a coloured pencil, and 1 if it is one
in vec3 vW, vN, vNl, vAt, vRub;
in vec4 vC, vM;
in float vS;
out vec4 o;
void main() {
  if (rubbed(vRub)) discard;
  vec3 n = normalize(vN), m = normalize(vNl);
  float mat = vM.y;
  vec2 uv;
  if (abs(m.y) > .80) uv = vW.zx;
  else {
    vec2 h = normalize(vec2(m.z, -m.x) + 1e-5);
    uv = vec2(dot(vW.xz, h), vW.y);
  }
  float tone = .30 - .43 * dot(n, uSun) + (vC.a - .5) * 2. + (1. - vS) * .12;
  if (mat > .5 && mat < 1.5) tone = max(tone, .42) + .06;
  vec3 pig = mix(vC.rgb, mix(uLead.rgb, vec3(1.), dot(vC.rgb, vec3(.3, .6, .1))), uLead.a); // its greys are light and heavy strokes of the same pencil
#if MEDIUM == 2
  if (mat > 7.5 && mat < 8.5) {
    pig = uPaper * .5;
    tone = 1.;
  } // roundels and plates: white numbers need a dark place to stand
#endif
  gAt = vAt;
  o = drawn(pig, uv, clamp(tone, 0., 1.), vM.x, vM.z, mat, vM.w);
  //:rival
#if MEDIUM == 0
  if (mat > .5 && mat < 1.5) {
    float g = ruled(uv, 1.1, 26., 2.6, .3, .1);
    o.rgb = mix(o.rgb, vec3(1.), g * .5);
    o.a *= .75;
  }
#endif
#if MEDIUM != 3
  o.rgb = mix(o.rgb, uLead.rgb, o.a * uLead.a); // its shading has the colour of its lines
  o.a *= 1. - .85 * uLead.a;
#endif
}
`
