/** What every kind of weather needs, in every shader of a sheet that has some: how wet the paper is, how the wind blows, and what hangs in it. */
export const head = /* glsl */ `
uniform mat4 uBack; // from the reader's eye to the world
uniform vec4 uWet; // how wet the paper is, the wettest it has been, how hard it rains, how strongly the wind blows just now
uniform vec2 uGale; // which way it blows
// a colour laid on the paper of the sheet. On a blueprint the paper is not what one paints on, it is what one paints over
#if MEDIUM == 2
#define ON_PAPER(c) (c)
#else
#define ON_PAPER(c) (uPaper * (c))
#endif
/** How low the ground lies here. Where paper is so wet, water stands wherever this is more than .42 * (1. - wet). */ float hollow(vec2 p) {
  return texture(uNoise, p * .021).r * .82 + texture(uNoise, p * .17).a * .18 - .62;
}
/** Where water stands: 1 in a puddle, 0 beside it. They grow with the rain. */ float puddle(vec2 p) {
  return uWet.x > 0. ? smoothstep(0., .05, hollow(p) - .42 * (1. - uWet.x)) : 0.;
}
`
/** Paper and cloth that hang higher than anybody can reach sway: strings of lanterns, bunting, washing. No mover, no memory: only where they hang, and the clock. */
export const vertex = /* glsl */ `
vec3 sway(vec3 p, int id, vec4 o0) {
  if (o0.w > -.5) return p; // (see hang)
  vec4 k = ob(id, 1);
  float ph = o0.x * .37 + o0.y * .23, a = (sin(uTime * 1.25 + ph) * .05 + sin(uTime * 2.7 + ph * 3.) * .016) * (1. + uWet.w * 2.2) + uWet.w * .22;
  p.xz += uGale * a * (o0.z + k.y - p.y);
  return p;
}
`
const fillVertex = /* glsl */ `
  p = sway(p, id, o0);
`
const lineVertex = /* glsl */ `
  A = sway(A, id, o0);
  B = sway(B, id, o0);
`
/** Where in the world is this point of the page, and which way does it face? For whoever comes after in the wash (wash.js): wRay (through the page, one deep), wD (which way that is), and unless wSky: wP seen by the reader, wW and wN in the world. */
const wash = /* glsl */ `
vec3 wRay = vec3((v * 2. - 1.) / uCam.zw, -1.), wD = normalize(mat3(uBack) * wRay), wP = wRay * z, wW = vec3(0.), wN = vec3(0., 1., 0.);
bool wSky = z > uCam.y * .8;
if (!wSky) {
  vec2 wx = vec2(2. * e.x / uCam.z, 0.), wy = vec2(0., 2. * e.y / uCam.w);
  vec3 ax = abs(a - z) < abs(z - b) ? vec3(wRay.xy + wx, -1.) * a - wP : wP - vec3(wRay.xy - wx, -1.) * b;
  vec3 ay = abs(c - z) < abs(z - d) ? vec3(wRay.xy + wy, -1.) * c - wP : wP - vec3(wRay.xy - wy, -1.) * d;
  wW = (uBack * vec4(wP, 1.)).xyz;
  wN = normalize(mat3(uBack) * cross(ax, ay));
}
`
/** Which things are paper or cloth and hang that high? They get a -1 where the table of objects says that a thing stands still (0), so that the graphics card need not ask any other. */
export function hang({ tex, objects }) {
  for (let i = 1; i < objects; i++) {
    const t = i * 24,
      kind = tex[t + 4]
    if (tex[t + 3] === 0 && kind > 4.5 && kind < 6.5 && tex[t + 2] - tex[t + 6] > 3.2) tex[t + 3] = -1
  }
}
export const common = { head, vertex, fillVertex, lineVertex, wash }
