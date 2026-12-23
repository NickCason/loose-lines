// How a rival moves and how its paper is shaded. Plugged into Actors (src/ink/actors.js) by Rivals.
import { HATCH, LOOK } from '../../ink/glsl.js'

/** Bones 1 to 6 are wheels, each about its own hub; 7 to 9 are whatever this car has that will not sit still (moves: one piece of GLSL per car, working on p and b); 10 is the shadow, which stays on the road. iC: metres rolled, steer, body roll. */
export const pose = (moves) => /* glsl */ `
uniform float uRad[7];
uniform vec3 uTurn; // uTurn: how many wheels steer, how much of the steering they show, which car this is
vec3 pose(vec3 p, int b, float st, float age, float ph) {
  if (b == 10) return p;
  if (b > 0 && b < 7) {
    vec3 o = uPiv[b];
    p = rx(p, o, iC.x / uRad[b]);
    if (float(b) < uTurn.x + .5) {
      p -= o;
      p = ry(p, iC.y * uTurn.y);
      p += o;
    }
    return p;
  }
  if (b > 6) {
    int car = int(uTurn.z + .5);
    float t = uTime;
    ${moves
      .map((m, i) => (m ? `    ${i ? 'else ' : ''}if (car == ${i}) { ${m} }` : ''))
      .filter(Boolean)
      .join('\n')}
  }
  return rz(p, vec3(0., .35, 0.), iC.z);
}
`
/** Same drawing as the world's paper, but the shading is laid out on the car itself, so it turns with it. */
export const PAPER =
  HATCH +
  LOOK +
  /* glsl */ `
in vec3 vW, vN, vNl, vAt;
in vec4 vC, vM;
in float vS;
out vec4 o;
void main() {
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
  vec3 pig = vC.rgb;
#if MEDIUM == 2
  if (mat > 7.5 && mat < 8.5) {
    pig = uPaper * .5;
    tone = 1.;
  } // roundels and plates: white numbers need a dark place to stand
#endif
  gAt = vAt;
  o = drawn(pig, uv, clamp(tone, 0., 1.), vM.x, vM.z, mat, vM.w);
#if MEDIUM == 0
  if (mat > .5 && mat < 1.5) {
    float g = ruled(uv, 1.1, 26., 2.6, .3, .1);
    o.rgb = mix(o.rgb, vec3(1.), g * .5);
    o.a *= .75;
  }
#endif
}
`
