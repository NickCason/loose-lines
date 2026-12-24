import { DRAWN, FILL, LINE, WAX } from './crayon.js'
/**
 * smoothstep(a, b, x) for an a and a b that are numbers, times k. The graphics driver would work out the same thing, but step by step, and all of a program has to wait for its longest chain of steps (docs/INK.md, "Quick to translate").
 * x is a piece of shader. a may be larger than b, as always.
 */
export const soft = (a, b, x, k = 1) => {
  const n = (v) =>
      String(+v.toPrecision(9))
        .replace(/^(-?)0\./, '$1.')
        .replace(/^-?\d+$/, '$&.'),
    w = b - a
  return `cubic(clamp(${x}, ${n(Math.min(a, b))}, ${n(Math.max(a, b))})${a ? ` ${a < 0 ? '+' : '-'} ${n(Math.abs(a))}` : ''}, ${n((-2 * k) / w ** 3)}, ${n((3 * k) / w ** 2)})`
}
// Shader source shared by everything that is drawn. MEDIUM: 0 pen and watercolour, 1 brush and ink, 2 white pencil on blueprint, 3 wax crayon (see crayon.js).
export const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
uniform vec3 cameraPosition;
uniform float uTime, uBoil, uPx, uWind, uLineK;
uniform vec2 uRes;
uniform vec3 uSun;
uniform sampler2D uObj, uH, uPaint, uNoise;
uniform vec4 uH0, uP0, uFog, uReveal, uEye;
/** Where the table of things begins to speak about thing id. (Whole numbers that are multiplied take Windows' compiler twice as long as everything else.) */ ivec2 row(int id) {
  float i = float(id), r = floor(i * .00390625);
  return ivec2(i * 6. - r * 1536., r);
}
/** Number k of the six times four that are written there. */ vec4 ob(int id, int k) {
  return texelFetch(uObj, row(id) + ivec2(k, 0), 0);
}
float landY(vec2 p) {
  vec2 f = clamp((p - uH0.xy) / uH0.z, vec2(0.), vec2(textureSize(uH, 0)) - 1.01);
  ivec2 i = ivec2(f);
  vec2 t = f - vec2(i);
  return mix(mix(texelFetch(uH, i, 0).r, texelFetch(uH, i + ivec2(1, 0), 0).r, t.x), mix(texelFetch(uH, i + ivec2(0, 1), 0).r, texelFetch(uH, i + ivec2(1, 1), 0).r, t.x), t.y);
}
float paintAt(vec2 p) {
  return textureLod(uPaint, (p - uP0.xy) * uP0.zw, 0.).r;
}
/** abs(). (Of all things that one and fwidth() keep Windows' compiler busy longest.) */ float mag(float x) {
  return x < 0. ? -x : x;
}
float cubic(float q, float k, float c) {
  return q * q * (q * k + c);
} // see soft() above
/** smoothstep(a, b, x) where a and b are not known beforehand, and a is not the larger one. */ float rise(float a, float b, float x) {
  float q = min(max(x - a, 0.) / max(b - a, 1e-6), 1.);
  return q * q * (q * -2. + 3.);
}
/** atan(y, x), but once round is 1. (A table maker's sum, off by two millionths at most: the driver's own takes it twice as long.) */ float turns(float y, float x) {
  float a = mag(x), b = mag(y), k = min(a, b) / max(max(a, b), 1e-9), s = k * k, t = ((((s * .003317591 - .01355303) * s + .02867323) * s - .05256964) * s + .1591337) * k;
  if (b > a) t = .25 - t;
  if (x < 0.) t = .5 - t;
  return y < 0. ? -t : t;
}
/** v turned about the axis k (which is one long), by the angle a, or by an angle with this cosine and sine */ vec3 turn(vec3 v, vec3 k, float c, float s) {
  float a = dot(k, v);
  return cross(k, v) * s + v * c + k * (a - a * c);
}
vec3 turn(vec3 v, vec3 k, float a) {
  return turn(v, k, cos(a), sin(a));
}
vec3 qrot(vec4 q, vec3 v) {
  vec3 t = cross(q.xyz, v) + v * q.w;
  return cross(q.xyz, t + t) + v;
}
vec4 rnd4(float s) {
  return fract(sin(s * vec4(.1688674, 1.017029, .512525, 1.221857)) * vec4(43758.5453, 22578.1459, 19642.3490, 31415.927));
}
/** Is c between the reader and the car (uEye: where the car is, how wide a hole)? Then it is torn out of the picture. */ bool torn(vec3 c) {
  vec3 d = uEye.xyz - cameraPosition, q = c - cameraPosition;
  float L = length(d), t = dot(q, d) / L;
  return uEye.w > 0. && t < L - 1.7 && t > -1.5 && length(q - d / L * t) < (max(t / L, 0.) * .35 + .75) * uEye.w;
}
/** 0 blank sheet, 1 drawn: the drawing spreads out from uReveal.xy */ float drawnAt(vec2 p) {
  return ${soft(0, 9, 'uReveal.z - length(p - uReveal.xy)')};
}
//:head
`
// Lines of shading that stay stuck to the surface but keep the same width and spacing on the page at any distance: as you come closer, new lines grow in between.
export const HATCH = /* glsl */ `
/** fwidth(): how much x changes from one pixel to the next. */ float slope(float x) {
  return mag(dFdx(x)) + mag(dFdy(x));
}
float ruled(vec2 uv, float ang, float gapPx, float wPx, float tone, float wob) {
  vec2 d = vec2(cos(ang), sin(ang));
  float x0 = uv.y * d.x - uv.x * d.y, y = dot(uv, d), fw = max(length(vec2(dFdx(x0), dFdy(x0))), 1e-5);
  float L = log2(fw * gapPx * uPx), k = floor(L), s = exp2(k);
  float q = ((texture(uNoise, uv * .07).r * .8 - .4) * wob + x0) / s, i = floor(q + .5), e = q - i, h = fract(sin(i * s * 12.9898 + ang * 7.) * 43758.5453); // line number i, how far from its middle, a number of its own
  float g = texture(uNoise, vec2(y / (s * 26.) + h * 7.3, h * 3.7)).r, w = (h * .9 + .55) * (g * .6 + .7) * wPx * uPx;
  if (fract(i * .5) > .25) w *= 1. - L + k; // every other line is a new one
  w = ${soft(0, 1.3, 'w + .75 - (e < 0. ? -e : e) * s / fw')} * min(w * 1.6, 1.);
  return w * ${soft(0.16, 0.34, 'g - h * .22 + tone * .55')};
}
float squiggle(vec2 uv, float gapPx, float wPx, float tone) { // curly shading for leaves and clouds: contour lines of noise
  float fw = max(length(fwidth(uv)), 1e-5), L = log2(fw * 40. * uPx), k = floor(L), s = exp2(-k);
  float n = mix(texture(uNoise, uv * s * .11111111).r, texture(uNoise, uv * s * .05555556).r, L - k), v = n * gapPx, e = fract(v), w = fwidth(v) + 1e-4;
  return ${soft(0, 1.3, 'wPx * uPx + 1. - (.5 - min(e, 1. - e)) / w')} * ${soft(0.35, 0.6, 'n * .5 - .1 + tone')};
}
${WAX}   //:hatch
`
export const LOOK = /* glsl */ `
uniform vec3 uDry, uShade, uHaze, uGlow, uPaper;
uniform vec4 uHatch, uWash, uBeam, uBeamD;
vec3 gAt = vec3(1e5); // uBeam: headlights x y z strength, uBeamD: direction x z, reach, width.
// uHatch: gap px, width px, amount, wobble. uWash: strength, whites, granulation, dryness of the unpainted sheet
// col: pigment. tone: 0 light .. 1 dark. soak: how much colour has reached this place. Returns rgb = colour on the paper, a = ink.
vec4 drawn(vec3 pig, vec2 uv, float tone, float soak, float seed, float mat, float fade) {
  vec4 n1 = texture(uNoise, uv * .041), n2 = texture(uNoise, uv * .29 + .37);
  float blot = n1.r * .62 + n2.r * .38, k = ${soft(0, 0.2, 'soak - blot * .78')}, rim = k * 4. - k * k * 4., ink = 0., a0 = fract(seed * 5.3) * .5 + .57;
  vec3 col;
  //:drawn
#ifndef DRAWN_RETURNS // a style whose own piece always has the last word says so in its defines, and the driver is spared the rest
#if MEDIUM == 0
  float sh = ${soft(0.27, 0.62, 'blot * .16 - .08 + tone')};
  if (mat > 1.5 && mat < 2.5) ink = squiggle(uv, 7., .75, tone) * .8;
  else {
    if (tone > .26) ink = ruled(uv, a0, uHatch.x, (tone * .6 + .35) * uHatch.y, tone, uHatch.w) * ${soft(0.26, 0.46, 'tone')};
    if (tone > .66) ink = max(ink, ruled(uv, a0 - .95, uHatch.x * 1.1, (tone * .55 + .1) * uHatch.y, tone - .3, uHatch.w) * ${soft(0.66, 0.86, 'tone')});
  }
  vec3 w = mix(vec3(1.), pig, min((blot * .62 + .66) * uWash.x, 1.15)) * mix(vec3(1.), uShade, sh * .92);
  w = mix(w, vec3(1.), ${soft(0.6, 0.82, '.5 - tone * .5 + n1.a * .28 + n1.r * .2')} * uWash.y);
  w *= ((n2.g - .5) * uWash.z + 1.) * (1. - rim * .22);
  col = mix(mix(vec3(1.), uDry, sh * uWash.w + blot * .06 - .03), w, k);
  ink *= uHatch.z;
#elif MEDIUM == 1
  float st = texture(uNoise, vec2(uv.x * .013 + uv.y * .004, uv.y * .21 + uv.x * .02) + seed).b, dryb = smoothstep(.42, .62, st + (tone - .5) * .5);
  float wsh = smoothstep(.18, .95, tone + (blot - .5) * .42);
  ink = wsh * (.5 + .22 * blot) + dryb * smoothstep(.45, .9, tone) * .38;
  float e = smoothstep(.02, .0, abs(tone + (blot - .5) * .42 - .5));
  ink += e * .1;
  if (mat > 1.5 && mat < 2.5) ink = max(ink * .8, squiggle(uv, 5., 1.6, tone + .1) * .75);
  ink *= uHatch.z;
  vec3 w = mix(vec3(1.), pig, clamp(uWash.x * (.55 + .75 * blot), 0., 1.1));
  w = mix(w, vec3(1.), smoothstep(.5, .8, (1. - tone) * .6 + n1.a * .38) * uWash.y);
  w *= 1. - rim * .18;
  col = mix(vec3(1.), w, k);
  ink *= mix(1., .82, k);
#elif MEDIUM == 3
  ${DRAWN}
#else
  float lit = 1. - tone;
  if (lit > .34) ink = ruled(uv, .7854, uHatch.x, uHatch.y * (.25 + lit * .8), 1., .0) * smoothstep(.34, .8, lit) * (.25 + .5 * lit);
  ink = max(ink, lit * lit * .13 * (.5 + n2.g));
  if (mat > 1.5 && mat < 2.5) ink = squiggle(uv, 6., .7, lit + .2) * .7;
  ink *= uHatch.z;
  vec3 base = uPaper * (1. - .30 * tone * uWash.w + (blot - .5) * .07), w = mix(base, pig, clamp(uWash.x * (.45 + .55 * lit) * (.55 + .7 * blot), 0., 1.));
  w *= 1. + (n2.g - .5) * uWash.z;
  col = mix(base, w, k);
  col += rim * .05;
  vec3 bd = gAt - uBeam.xyz;
  float bf = dot(bd.xz, uBeamD.xy), bl = abs(dot(bd.xz, vec2(uBeamD.y, -uBeamD.x))), bm = uBeam.w * smoothstep(0., 2.5, bf) * smoothstep(uBeamD.z, uBeamD.z * .25, bf) * smoothstep(uBeamD.w * (1.2 + bf * .30), uBeamD.w * (.5 + bf * .16), bl) * smoothstep(5., 1., bd.y);
  col = mix(col, col * 1.45 + vec3(.20, .19, .12) * (.7 + .6 * blot), bm * .8);
  ink = max(ink * (1. + bm), bm * ruled(uv, .7854, uHatch.x, .75, 1., 0.) * .34);
#endif
  return vec4(mix(col, uHaze, fade * .88), min(ink - ink * fade * .8, 1.));
#endif
}
`
// The pattern lies on the flat facet (gn), the light on the smooth form (n): with the smooth normal, shading far from the middle of the map was squeezed into stripes on anything round.
export const FILL_FS = /* glsl */ `
in vec3 vW, vN;
in vec4 vC, vM;
in float vS;
out vec4 o;
#if MEDIUM == 3
${FILL}
#else
void main() {
  vec3 n = normalize(vN);
  float mat = vM.y;
  vec3 gn = normalize(cross(dFdx(vW), dFdy(vW)) + 1e-9);
  vec2 uv;
  if (abs(gn.y) > .72) uv = vW.xz;
  else {
    vec2 h = normalize(vec2(gn.z, -gn.x) + 1e-5);
    uv = vec2(dot(vW.xz, h), vW.y);
  }
  float nl = dot(n, uSun), tone = .30 - .43 * nl + (vC.a - .5) * 2. + (1. - vS) * .12;
  if (!gl_FrontFacing) tone += .3;
  vec3 pig = vC.rgb;
  float soak = vM.x;
  if (mat > .5 && mat < 1.5) {
    tone = max(tone, .5) + .12;
  }
  gAt = vW;
  o = drawn(pig, uv, clamp(tone, 0., 1.), soak, vM.z, mat, vM.w);
#if MEDIUM == 0
  if (mat > .5 && mat < 1.5) {
    float g = ruled(uv, 1.1, 26., 2.6, .3, .1);
    o.rgb = mix(o.rgb, vec3(1.), g * .5);
    o.a *= .75;
  }
#endif
#if MEDIUM == 2
  if (mat > .5 && mat < 1.5 || mat > 4.5 && mat < 5.5) {
    float k = smoothstep(.35, .6, soak);
    o.rgb = mix(o.rgb, uGlow, k * (.75 + .25 * vM.z) * (1. - vM.w));
    o.a *= 1. - k;
  }
#endif
  //:fillEnd
}
#endif
`
export const LINE_FS = /* glsl */ `
in vec4 vL, vK;
flat in int vKind;
out vec4 o;
uniform vec3 uAcc[8];
void main() {
  if (vK.w > vK.x) discard;
  float d = abs(vL.x), w = vL.y;
  vec4 n = texture(uNoise, vec2(vL.z * .11, vL.x * .035 + vK.z * 9.));
  float a;
#if MEDIUM == 0
  a = smoothstep(w + .75, w - .65, d + (n.g - .5) * .9) * (.8 + .35 * n.r);
  a *= smoothstep(-.1, .12, n.r - .14 + w * .2);
#elif MEDIUM == 1
  float st = texture(uNoise, vec2(vL.z * .02 + vK.z, vL.x / max(w, .5) * .22 + vK.z * 5.)).b;
  a = smoothstep(w + .9, w - .9, d + (n.r - .5) * w * .5) * mix(1., smoothstep(.3, .55, st + .35 * (1. - vK.w)), smoothstep(1.2, 3., w) * .85) * (.72 + .4 * n.r);
#elif MEDIUM == 3
  ${LINE}
#else
  vec4 g = texture(uNoise, gl_FragCoord.xy * .0137 / uPx);
  a = smoothstep(w + .8, w - .4, d) * (.55 + .8 * g.g) * (.8 + .3 * n.r);
#endif
  //:line
  a *= vL.w * min(1., .45 + w * .75);
  int c = vKind >> 3;
  o = vec4(uAcc[c & 7], a); // (plain ink only touches a)
#if MEDIUM == 3
  if (a < .1) discard;
  o = vec4(0., 0., 0., enc(float((c > 0 ? c : vKind) & 7), a));
#endif
  //:lineEnd
}
`

// Mist: soft banks of bare paper that lie over what has been drawn, lines and all. Quads only: gl_VertexID tells which corner.
export const MIST_VS = /* glsl */ `
in vec3 position;
in vec4 aC;
in vec2 qId;
out vec4 vM;
out vec3 vW;
out vec2 vU;
void main() {
  int id = int(qId.x * 65535. + .5), k = gl_VertexID & 3;
  vec4 o0 = ob(id, 0);
  vec3 p = position;
  if (id > 0 && o0.w > 1.5) { // it drifts
    vec3 pv = vec3(o0.x, ob(id, 1).y * .5 + o0.z, o0.y);
    p = qrot(ob(id, 4), p - pv) + pv + ob(id, 5).xyz;
  }
  vU = vec2(k == 1 || k == 2 ? 1. : 0., k > 1 ? 1. : 0.);
  vW = p;
  vec4 v = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  vM = vec4(length(p.xz - uReveal.xy) > uReveal.z ? 0. : aC.a, -v.z, 0., 0.);
}
`
export const MIST_FS = /* glsl */ `
in vec4 vM;
in vec3 vW;
in vec2 vU;
out vec4 o;
void main() {
  float e = smoothstep(0., .45, min(vU.x, 1. - vU.x)) * smoothstep(0., .5, min(vU.y, 1. - vU.y)), g = smoothstep(.2, .75, texture(uNoise, vW.xz * .010 + vW.y * .02 + uTime * .004).r + e * .35);
  float a = vM.x * e * g * smoothstep(1.5, 10., vM.y);
  if (a < .004) discard;
  o = vec4(uHaze, a);
}
`
