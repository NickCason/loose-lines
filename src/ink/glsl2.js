// The ground, the road, the sky and the sheet of paper itself.
import { GROUND, GROUND_ID, GROUND_VS3, PAGE, PAGE_HEAD, ROAD, SKY } from './crayon.js'
export const SHADE = /* glsl */ `
#if MEDIUM == 2
#define BLANK uPaper
#else
#define BLANK vec3(1.)
#endif
uniform sampler2D uShadow;
uniform vec3 uSurf[9], uGiant[8], uGiants; // uGiant: the shadow of something enormous that walks about, as circles: x z radius. uGiants: one circle round all of them, so that ground far away from it has one thing to ask and not eight
float shadeAt(vec2 p) {
  vec4 n = texture(uNoise, p * .09);
  vec2 q = p + (n.ra - .5) * .7;
  float s = smoothstep(.36, .62, texture(uShadow, (q - uP0.xy) * uP0.zw).r);
  if (distance(q, uGiants.xy) < uGiants.z) for (int i = 0; i < 8; i++) s = max(s, smoothstep(.35, -.35, length(q - uGiant[i].xy) - uGiant[i].z));
  return s;
}
float tick(float v, float at, float wpx) {
  float w = fwidth(v) + 1e-5;
  return smoothstep(wpx * uPx + .7, wpx * uPx - .5, abs(v - at) / w) * smoothstep(.42, .12, w);
} // a drawn line where v == at, in steps of one unit of v
float grid(float v, float wpx) {
  float w = fwidth(v) + 1e-5;
  return smoothstep(wpx * uPx + .7, wpx * uPx - .5, abs(fract(v + .5) - .5) / w) * smoothstep(.42, .12, w);
}
float grass(vec2 uv, float vWy) { // little upright marks, always standing up from the reader's side
  vec2 cv = uv - cameraPosition.xz;
  float kd = clamp(length(cv) / max(cameraPosition.y - vWy, .6), 1., 3.2);
  vec2 d = normalize(cv + 1e-4), n = vec2(-d.y, d.x), g = uv / 2.3, c = floor(g), f = fract(g) - .5;
  float h = fract(sin(dot(c, vec2(12.9, 78.2))) * 437.5), h2 = fract(h * 91.7), h3 = fract(h * 317.3);
  vec2 q = (f - (vec2(h, h2) - .5) * .45) * 2.3;
  float a = (dot(q, d) + .4) / kd, x = dot(q, n), pxw = length(cv) * .00125 / uPx, w = pxw * .75 * uPx, o = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i) - 1., len = .16 + .16 * fract(h3 * (3.1 + float(i) * 2.7)), lx = k * (.05 + .05 * h2) + a * k * .5;
    o = max(o, smoothstep(w + pxw * .7, w - pxw * .4, abs(x - lx) + a * .02) * step(0., a) * smoothstep(len, len * .7, a));
  }
  return o * step(.3, h3);
}
`
export const GROUND_VS = /* glsl */ `
in vec3 position;
in vec4 aG;
out vec3 vW, vN;
out vec4 vG;
out float vWat;
uniform vec3 uSurf[9];
out vec3 vC;
${GROUND_ID}void main() {
  vW = position;
  vN = vec3(aG.x, sqrt(max(0., 1. - aG.x * aG.x - aG.y * aG.y)), aG.y);
  vC = uSurf[int(aG.w + .5)];
  float id = aG.w;
  vec4 v = viewMatrix * vec4(position, 1.);
  vWat = id > 4.5 && id < 5.5 ? 1. : 0.;
  gl_Position = projectionMatrix * v;
  vG = vec4(aG.z, id > 1.5 && id < 2.5 ? 1. : 0., (id > .5 && id < 1.5) || id > 7.5 ? 1. : 0., smoothstep(uFog.x, uFog.y, -v.z));
  ${GROUND_VS3}
}
`
export const GROUND_FS =
  SHADE +
  /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
${GROUND}void main() {
  vec2 uv = vW.xz;
  vec3 n = normalize(vN);
  float sh = shadeAt(uv), nl = dot(n, uSun), tone = clamp(.40 - .52 * nl, 0., 1.);
  float steep = 1. - n.y;
  tone = max(tone, sh * .56);
  vec4 a = texture(uNoise, uv * .023), b = texture(uNoise, uv * .17);
  float soak = paintAt(uv) * 1.3;
  vec3 pig = vC * (.9 + .2 * a.r);
  pig = mix(pig, pig * vec3(.86, .97, .82), vG.y * smoothstep(.45, .8, b.r));
#if MEDIUM == 2
  tone = mix(.80, 1., sh);
#endif
  gAt = vW;
  o = drawn(pig, uv, tone, soak, .37, 0., vG.w);
  float near = 1. - vG.w;
  float land = 1. - smoothstep(.35, .6, vWat);
#if MEDIUM != 2
  float gd = distance(vW, cameraPosition);
  if (vG.y > .4 && gd < 55.) o.a = max(o.a, grass(uv, vW.y) * smoothstep(.40, .60, a.r * .6 + b.r * .4) * smoothstep(55., 30., gd) * .75 * land * (1. - sh * .5));
  float dirt = smoothstep(2.2, .0, vG.x) * smoothstep(.4, .7, b.r);
  o.a = max(o.a, dirt * .10 * near * land);
#endif
  if (land < .99) { // water: long lazy brush lines, sparkle left as bare paper
    vec2 q = uv + vec2(uTime * .35, sin(uTime * .3) * .6);
    float w1 = texture(uNoise, q * vec2(.012, .045)).r, w2 = texture(uNoise, q * vec2(.031, .11) + .4).r, wv = w1 * .6 + w2 * .4;
    float crest = smoothstep(.66, .74, wv + .08 * b.a);
    vec4 sea = drawn(vC * (.82 + .36 * w1), uv, .12, soak, .1, 0., vG.w);
    float l = abs(fract(wv * 9.) - .5), fw = fwidth(wv * 9.) + 1e-4;
    float ln = smoothstep(1.4 * uPx, .3, l / fw) * smoothstep(.45, .7, w2) * smoothstep(.5, .15, fw);
    sea.rgb = mix(sea.rgb, mix(sea.rgb, uPaper * float(MEDIUM == 2) + vec3(1.) * float(MEDIUM != 2), .75), crest * (1. - vG.w));
    sea.a = max(sea.a * .4, ln * .6 * near);
    float fm = smoothstep(.95, .55, vWat);
    sea.rgb = mix(sea.rgb, vec3(1.), fm * .7 * step(float(MEDIUM), 1.5));
    o = mix(o, sea, 1. - land);
  }
  if (vG.z > .5 && land > .5) {
    vec2 q = uv / 2.2;
    q.x += floor(q.y) * .5;
    float m = smoothstep(.42, .62, a.r);
    o.a = max(o.a, max(grid(q.x, .5), grid(q.y, .5)) * m * .5 * near);
  }
#if MEDIUM == 2
  vec2 g = uv / 4.;
  float gr = max(grid(g.x, .35), grid(g.y, .35)) * .22;
  g = uv / 20.;
  gr = max(gr, max(grid(g.x, .55), grid(g.y, .55)) * .45);
  o.a = max(o.a, gr * near);
  o.a *= 1. - sh * .55;
#endif
  //:groundEnd
  float rl = drawnAt(uv);
  o = vec4(mix(BLANK, o.rgb, rl), o.a * rl);
}
#endif
`
export const ROAD_VS = /* glsl */ `
in vec3 position, aK;
in vec4 aR;
out vec3 vW, vK;
out vec4 vR;
out float vF;
void main() {
  vW = position;
  vR = aR;
  vK = aK;
  vec4 v = viewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * v;
  vF = smoothstep(uFog.x, uFog.y, -v.z);
}
`
export const ROAD_FS =
  SHADE +
  /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
uniform vec4 uRoad; // uRoad: edge line, centre line, pattern, wear
${ROAD}void main() {
  vec2 uv = vW.xz;
  float s = vR.x, d = vR.y, w = vR.z, near = 1. - vF;
  float rag = MEDIUM == 2 ? .1 : 1., jn = vK.z + ((texture(uNoise, vec2(d * .031, .13)).r - .5) * 2.2 + (texture(uNoise, vec2(d * .19, .71)).g - .5) * .5) * (vK.x == 3. || vK.y == 3. ? .06 : rag);
  int k = int((jn < 0. ? vK.x : vK.y) + .5);
  vec4 a = texture(uNoise, vec2(s, d) * .031), b = texture(uNoise, vec2(s * .012, d * .22)), c = texture(uNoise, vec2(s, d) * .19);
  float sh = shadeAt(uv), tone = max(.08, sh * .56), soak = paintAt(uv) * 1.35;
  vec3 pig = uSurf[k] * (.92 + .16 * a.r);
  float wear = smoothstep(.35, .0, abs(abs(d) - w * .22) / w * 3.);
  pig *= 1. - wear * .05;
#if MEDIUM == 2
  tone = mix(.72, 1., sh);
#endif
  gAt = vW;
  o = drawn(pig, vec2(s, d), tone, soak, .61, 0., vF);
  float ink = 0., e = w * .5 - .28, wob = (texture(uNoise, vec2(s * .013, .3)).r - .5) * .34, wob2 = (texture(uNoise, vec2(s * .019, .7)).r - .5) * .5;
  float ln = tick(abs(d) + wob * sign(d), e, 1.05) * smoothstep(.10, .24, texture(uNoise, vec2(s * .021, sign(d) * .21)).r) + tick(abs(d) + wob2, e - .22, .5) * .6 * smoothstep(.45, .6, texture(uNoise, vec2(s * .017, .5 + sign(d) * .2)).r);
  ink = max(ink, ln * uRoad.x);
  if (uRoad.z < .5) {
} else if (k == 0) {
    ink = max(ink, smoothstep(.80, .97, b.b) * .20 * smoothstep(.3, .6, a.r));
    float i = floor(s / 9.), h = fract(sin(i * 91.7) * 4375.5), u = fract(s / 9.) * 9. + (texture(uNoise, vec2(d * .11, h)).r - .5) * 1.6 * rag;
    ink = max(ink, tick(u, 2. + h * 5., .7) * step(.35, h) * smoothstep(.35, .55, c.r + h * .2) * .7);
    ink = max(ink, smoothstep(.93, .985, texture(uNoise, uv * .83).g) * .4 * smoothstep(.4, .7, a.a));
} else if (k == 1 || k == 8) {
    float r = .58, bow = .34 * abs(sin(d * .72)) + (texture(uNoise, vec2(s * .05, d * .4)).r - .5) * .22, v = s / r + bow, row = floor(v), h = fract(sin(row * 12.99) * 437.5), x = d / .50 + h, m = smoothstep(.40, .62, a.r * .7 + .3 * c.r);
    float g = max(grid(v, .55), grid(x, .45));
    ink = max(ink, g * m * .62);
    vec2 cell = floor(vec2(v, x));
    float q = fract(sin(dot(cell, vec2(12.9, 78.2))) * 437.5);
    o.rgb *= 1. - .10 * q * soak * near * smoothstep(.45, .1, fwidth(v));
} else if (k == 3) {
    ink = max(ink, grid(s / .34, .8) * smoothstep(.12, .3, a.r) * .8);
} else if (k == 4 || k == 7) {
    ink = max(ink, smoothstep(.86, .96, texture(uNoise, uv * .52).g) * .5);
} else if (k == 6) {
    ink = max(ink, max(grid(s / 6., .8), grid(d / 6. + .5, .7)) * .8);
    float i = floor(s / 6. + .5), h = fract(sin(i * 31.7) * 437.5);
    ink = max(ink, tick(fract(s / 6.) * 6. + (texture(uNoise, vec2(d * .15, h)).r - .5) * 3. * rag, 1.5 + 3. * h, .55) * step(.6, h) * .6);
  }
  if (vK.z > -30. && vK.z < 30.) ink = max(ink, tick(jn, 0., 1.1) * .8); // where one surface meets the next
  float cl = tick(d + wob * .5, 0., 1.6) * step(.5, fract(s / 8.)) * smoothstep(.2, .35, c.r) * uRoad.y;
  ink = max(ink, cl);
#if MEDIUM == 1
  float fib = smoothstep(.62, .92, texture(uNoise, vec2(s * .017, d * .13)).b) * smoothstep(.25, .7, texture(uNoise, vec2(s * .03, d * .05 + .3)).r);
  o.a = max(o.a, fib * .15 * (1. + sh));
  ink *= .8;
#endif
#if MEDIUM == 2
  o.a *= 1. - sh * .5;
  ink = max(ink, tick(fract(d / w + .5), .5, .6) * step(.22, fract(s / 7.)) * step(.1, abs(fract(s / 7.) - .11)) * .7);
#endif
  o.a = max(o.a, ink * near * .85);
  //:roadEnd
  float rl = drawnAt(uv);
  o = vec4(mix(BLANK, o.rgb, rl), o.a * rl);
}
#endif
`
export const SKY_VS = /* glsl */ `
in vec3 position;
out vec3 vD;
out vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = vec4(position.xy, .99999, 1.);
  vD = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.) * mat3(viewMatrix);
}
`
export const SKY_FS =
  SHADE +
  /* glsl */ `
in vec3 vD;
in vec2 vP;
out vec4 o;
uniform vec3 uSkyTop, uSkyLow, uCloud;
uniform float uSkySoak, uDisc;
uniform vec4 uRidge[5], uRidgeDir;
uniform vec3 uRidgeCol[5];
float ridgeY(int i, float az) {
  vec4 r = uRidge[i];
  float f = floor(r.z + .5), n = texture(uNoise, vec2(az * f, r.w)).r, m = texture(uNoise, vec2(az * f * 3., r.w + .31)).r, k = texture(uNoise, vec2(az * f * 11., r.w + .77)).a;
  float pk = 1. - abs(n * 2. - 1.), h = mix(n * .7 + m * .3, pk * .75 + m * .18 + k * .07, clamp(r.y * 5., 0., 1.));
  if (uRidgeDir.w > .5) h = floor(texture(uNoise, vec2(floor(az * f * 24.) / 24. + .01, r.w)).r * 7.) / 7.;
  float w = 1. - smoothstep(uRidgeDir.y * .5, uRidgeDir.y * .5 + uRidgeDir.z, abs(mod(az * 6.2831853 - uRidgeDir.x + 3.14159, 6.2831853) - 3.14159));
  return r.x * w + r.y * h * w - (1. - w) * .06;
}
void main() {
  vec3 d = normalize(vD);
  float az = atan(d.x, d.z) / 6.2831853, el = d.y;
  vec4 a = texture(uNoise, vec2(az * 3., el * 1.1 + .1)), b = texture(uNoise, vec2(az * 9., el * 3.3 + .4)), c = texture(uNoise, vec2(az * 2., el * .6 + .7));
  float ink = 0.;
  vec3 col = vec3(1.);
#if MEDIUM == 3
  ${SKY}
#endif
#if MEDIUM == 0
  float cl = a.r * .62 + b.r * .26 + c.a * .3 - .12 + el * .16, edge = smoothstep(.46, .60, cl), t = clamp(el * 2.1 + (a.a - .5) * .4, 0., 1.);
  vec3 w = mix(uSkyLow, uSkyTop, smoothstep(.02, .75, t));
  w *= 1. + (b.g - .5) * .06;
  float rim = edge * (1. - edge) * 4.;
  vec3 cloud = mix(vec3(1.), uShade * 1.25, smoothstep(.42, .1, cl) * .32);
  col = mix(cloud, w, edge);
  col *= 1. - rim * .07;
  float hz = smoothstep(.16, -.02, el);
  col = mix(col, uHaze, hz);
  float so = clamp(uSkySoak * 1.5 - (a.r * .5 + .1), 0., 1.);
  so = smoothstep(0., .25, so);
  col = mix(mix(vec3(1.), col, .22), col, so);
  float ln = abs(cl - .505) / (fwidth(cl) + 1e-4);
  ink = smoothstep(1.1 * uPx, .2, ln) * smoothstep(.55, .75, b.a) * smoothstep(.06, .2, el) * .34;
#elif MEDIUM == 1
  float m = smoothstep(.0, .5, el + (a.r - .5) * .3), g = smoothstep(.35, .9, a.r * .6 + c.a * .5 + el * .25);
  col = mix(uHaze, mix(uSkyLow, uSkyTop, g), m * .8);
  vec3 sd = normalize(uSun * vec3(1., .42, 1.));
  float su = acos(clamp(dot(d, sd), -1., 1.)) + (b.r - .5) * .008;
  float disc = smoothstep(.092, .087, su) * uDisc;
  col = mix(col, uGlow * (.86 + .22 * b.r), disc * (.82 + .15 * a.r));
  ink = smoothstep(.62, .92, a.r * .5 + b.b * .5) * .10 * m;
#else
  col = uPaper * (1. - .22 * smoothstep(.0, .8, el));
  vec2 g = vec2(az * 72., asin(clamp(el, -1., 1.)) * 11.46);
  float gr = max(tick(fract(g.x), .5, .3), tick(fract(g.y), .5, .3)) * .16;
  ink = gr * smoothstep(-.02, .08, el);
  vec2 q = floor(g * 1.);
  float h = fract(sin(dot(q, vec2(12.9, 78.2))) * 437.5);
  vec2 f = fract(g) - .5 - (vec2(h, fract(h * 17.)) - .5) * .7;
  float st = step(.90, h) * smoothstep(.15, .2, el);
  float r = .06 + .10 * fract(h * 91.);
  vec2 pw = fwidth(g);
  float cr = max(smoothstep(1.1, .3, abs(f.x) / pw.x) * step(abs(f.y), r), smoothstep(1.1, .3, abs(f.y) / pw.y) * step(abs(f.x), r));
  ink = max(ink, cr * st * .8);
#endif
  for (int i = 0; i < 5; i++) {
    if (uRidge[i].x < -1.) break;
    float y = ridgeY(i, az), e = el - y, fw = fwidth(el) + 1e-5;
    if (e < fw) {
      float in1 = smoothstep(fw, -fw, e), dep = clamp(-e * 6., 0., 1.);
      vec3 rc = uRidgeCol[i] * (.92 + .16 * a.r);
#if MEDIUM == 2
      rc = mix(uPaper, rc, .5);
#else
      rc = mix(vec3(1.), rc, clamp(uSkySoak * 1.4 - b.r * .4, .12, 1.));
      rc = mix(rc, uHaze, dep * .85);
#endif
      col = mix(col, rc, in1);
      ink = mix(ink, 0., in1);
#if MEDIUM == 1
      ink = max(ink, in1 * (1. - dep) * (.10 + .10 * float(i)) * (.6 + .7 * b.r));
#endif
      ink = max(ink, smoothstep(1.5 * uPx, .3, abs(e) / fw) * (.25 + .13 * float(i)) * smoothstep(.2, .4, b.a));
    }
  }
  //:skyEnd
  float rl = smoothstep(.0, 1., uReveal.z / 130. - b.r * .8);
  o = vec4(mix(BLANK, col, rl), ink * rl);
}
`
// The last step: colour that strays a little from its lines, wet edges, outlines of whatever stands in front of something far, unfinished margins, construction lines at speed, and the tooth of the paper.
export const PAGE_TOP = /* glsl */ `
in vec2 v;
out vec4 o;
uniform sampler2D uSheet, uDepth;
uniform vec4 uCam, uMix, uSpeed;
uniform vec2 uOut;
uniform vec3 uPaper, uInk;
uniform float uFade, uErase;
uniform vec4 uImpact;
uniform vec3 uAcc[8];
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
/**
 * The two or three frames an animator draws by hand when something really big happens: everything in black and white, splinters of ink flying in from the edges, the place of the hit blown out.
 * uImpact: strength, which frame (0: none, 1: black on white, 2: white on black, 3: with one colour), and where on the page it happened. Every style calls this last.
 */ vec3 impact(vec3 col, vec2 v) {
  if (uImpact.y < .5) return col;
  vec2 p = (v - uImpact.zw) * vec2(uRes.x / uRes.y, 1.);
  float r = length(p), turns = atan(p.y, p.x) / 6.2831853 + .5, dark = 0.;
  vec4 n = texture(uNoise, v * uRes / (420. * uPx) + uImpact.y * .31);
  for (int i = 0; i < 2; i++) {
    float N = i == 0 ? 31. : 67., u = turns * N, k = floor(u), h = fract(sin((k + float(i) * 57. + uImpact.y * 13.) * 91.7) * 4375.5), h2 = fract(h * 57.3);
    float from = mix(.95, .28, h * uImpact.x), w = (r - from) * mix(.9, 2.6, h2) * (i == 0 ? 1. : .6);
    dark = max(dark, step(h2, i == 0 ? .62 : .5) * smoothstep(0., .02, w - abs(fract(u) - .5) * 6.2831853 / N * r * 3.2 + (n.r - .5) * .05)); // a splinter: a point near the hit, wide at the edge of the page
  }
  float l = dot(col, vec3(.30, .52, .18)) + (n.g - .5) * .22 + smoothstep(.42 * uImpact.x, .0, r) * .7;
  float ink = max(smoothstep(.56, .50, l), dark);
  if (uImpact.y > 2.5) return mix(mix(uAcc[1], vec3(1.), smoothstep(.62, .70, l)), vec3(.05, .04, .07), ink);
  return uImpact.y > 1.5 ? mix(vec3(.04, .03, .06), vec3(1.), max(1. - smoothstep(.40, .46, abs(l - .52) * 3.), dark)) : mix(vec3(1.), vec3(.05, .04, .07), ink);
}
`
export const PAGE_FS =
  PAGE_TOP +
  /* glsl */ `
${PAGE_HEAD}${PAGE}void main() {
  vec2 px = 1. / uRes;
  vec4 nA = texture(uNoise, v * uRes / (300. * uPx)), nB = texture(uNoise, v * uRes / (74. * uPx) + uBoil * .37);
  float calm = 1. - uSpeed.w;
  vec2 off = ((nA.ra - .5) * 2. * uMix.x + (nB.ra - .5) * .9) * uPx * px * calm;
  vec4 s0 = texture(uSheet, v + (nB.ra - .5) * .8 * uPx * px * calm);
  vec2 q = v + off;
  vec3 w = texture(uSheet, q).rgb;
  float r = 2.3 * uPx;
  vec3 m = (texture(uSheet, q + vec2(r, 0.) * px).rgb + texture(uSheet, q - vec2(r, 0.) * px).rgb + texture(uSheet, q + vec2(0., r) * px).rgb + texture(uSheet, q - vec2(0., r) * px).rgb) * .25;
  vec3 lap = m - w;
  float l = dot(lap, vec3(.36, .42, .22));
  w = clamp(w - max(l, 0.) * uMix.y * 1.5, 0., 1.);
  float ink = s0.a;
#if MEDIUM == 2
  vec3 halo = vec3(0.);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.047 + .4;
    vec3 c = texture(uSheet, v + vec2(cos(a), sin(a)) * px * uPx * (9. + 9. * float(i & 1))).rgb;
    halo += max(c - c.bbb - .06, 0.);
  }
  w += halo * vec3(.20, .16, .06);
#endif
  vec2 e = px * max(1., uPx * 1.15);
  float z = lin(texture(uDepth, v).r), a = lin(texture(uDepth, v + vec2(e.x, 0.)).r), b = lin(texture(uDepth, v - vec2(e.x, 0.)).r), c = lin(texture(uDepth, v + vec2(0., e.y)).r), d = lin(texture(uDepth, v - vec2(0., e.y)).r);
  float ed = max(abs(a + b - 2. * z), abs(c + d - 2. * z)) / z;
  float ol = smoothstep(.02, .085, ed) / (1. + max(0., min(z, min(min(a, b), min(c, d))) - 30.) * .022) * (1. - smoothstep(uFog.x * .6, uFog.y, min(z, min(min(a, b), min(c, d))))) * smoothstep(.12, .36, nB.r + .12);
#if MEDIUM == 1
  ol *= .55 + .5 * nA.r;
#elif MEDIUM == 2
  ol *= .8;
#endif
  ink = max(ink, ol * .72);
  vec2 cc = abs(v * 2. - 1.);
  float asp = uRes.x / uRes.y;
  float vg = smoothstep(.66, 1.08, max(cc.x, cc.y * (asp > 1. ? .96 : 1.02)) + (nA.r - .5) * .42 + (nB.r - .5) * .1) * uMix.w;
#if MEDIUM == 2
  vec3 blank = uPaper;
#else
  vec3 blank = vec3(1.);
#endif
  w = mix(w, blank, vg * .9);
  ink *= 1. - vg * .35;
  if (uSpeed.z > .001) {
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 23., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 9.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * rr / 23. * uRes.y;
    float ray = smoothstep(1.3 * uPx, .2, f) * step(.62, h) * smoothstep(.22 + h * .3, .75, rr) * uSpeed.z;
    ink = max(ink, ray * .55);
  }
  vec2 g = gl_FragCoord.xy / max(1., uOut.y / 900.);
  vec4 t = texture(uNoise, g / 256.), t2 = texture(uNoise, g / 97. + .3), t3 = texture(uNoise, g / 900.);
  float tooth = t.g * .6 + t2.g * .4;
  vec3 paper = (1. + (tooth - .5) * uMix.z + (t3.r - .5) * uMix.z * .55 + (t.b - .5) * uMix.z * .25) *
#if MEDIUM == 2
  vec3(1.);
#else
  uPaper;
#endif
  ink = clamp(ink * (.9 + .26 * tooth), 0., 1.);
  //:pageWash
  vec3 col = mix(paper * w, uInk, ink);
  if (uFade > 0.) {
    float k = smoothstep(uFade * 1.3 - .3, uFade * 1.3, nA.r * .6 + nB.r * .4);
    vec3 bl = paper * blank;
    col = mix(bl, col, k);
  }
  //:pageEnd
  o = vec4(impact(col, v), 1.);
}
#endif
`
