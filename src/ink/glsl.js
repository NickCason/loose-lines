import { DRAWN, FILL, JIG, LINE, WAX } from './crayon.js'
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
uniform vec3 uLean;
#define OT 6
vec4 ob(int id, int k) {
  return texelFetch(uObj, ivec2((id & 255) * OT + k, id >> 8), 0);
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
vec3 turn(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c);
}
vec3 qrot(vec4 q, vec3 v) {
  return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
vec4 rnd4(float s) {
  return fract(sin(vec4(s) * vec4(12.9898, 78.233, 39.425, 93.989) * .013) * vec4(43758.5453, 22578.1459, 19642.3490, 31415.927));
}
/** Is c between the reader and the car (uEye: where the car is, how wide a hole)? Then it is torn out of the picture. */ bool torn(vec3 c) {
  if (uEye.w <= 0.) return false;
  vec3 d = uEye.xyz - cameraPosition, q = c - cameraPosition;
  float L = length(d), t = dot(q, d) / L;
  if (t > L - 1.7 || t < -1.5) return false;
  return length(q - d / L * t) < uEye.w * (.75 + .35 * clamp(t / L, 0., 1.));
}
/** 0 blank sheet, 1 drawn: the drawing spreads out from uReveal.xy */ float drawnAt(vec2 p) {
  return smoothstep(0., 9., uReveal.z - length(p - uReveal.xy));
}
`
// One piece (centre c) of object id: rolled whole, dropped, or blown apart. a and b are carried along (two ends of a stroke, or a point and its normal).
export const BREAK = /* glsl */ `
float gLand = 0., gAge = 0.;
vec3 gAt0 = vec3(1e5); // gAt0: where the middle of the piece is now
void moveObj(inout vec3 a, inout vec3 b, vec3 c, float seed, int id, vec4 o0, bool rod) {
  vec4 k = ob(id, 1);
  if (o0.w > 1.5) {
    vec4 q = ob(id, 4);
    vec3 d = ob(id, 5).xyz, pv = vec3(o0.x, o0.z + k.y * .5, o0.y);
    a = qrot(q, a - pv) + pv + d;
    c = qrot(q, c - pv) + pv + d;
    b = rod ? qrot(q, b - pv) + pv + d : qrot(q, b);
  }
  gAt0 = c;
  if (abs(o0.w - 2.) < .5) return;
  vec4 h = ob(id, 2), m = ob(id, 3);
  float age = uTime - h.x;
  if (age <= 0.) return;
  float G = 15.;
  if (m.w > 0.) {
    float tf = sqrt(2. * m.w / G), t = min(age, tf), dy = .5 * G * t * t;
    float tilt = .22 * (t / tf) * (t / tf) * (fract(o0.x * 7.31) - .5);
    vec3 pv = vec3(o0.x, o0.z, o0.y), ax = normalize(vec3(fract(o0.y * 3.7) - .5, 0., .5));
    a = turn(a - pv, ax, tilt) + pv;
    c = turn(c - pv, ax, tilt) + pv;
    if (rod) b = turn(b - pv, ax, tilt) + pv;
    a.y -= dy;
    c.y -= dy;
    if (rod) b.y -= dy;
    gAt0 = c;
    age -= tf;
    if (age <= 0.) return;
    h.z -= m.w;
  }
  gAge = age;
  vec4 r = rnd4(seed + float(id) * 3.17);
  vec3 rv = r.xyz * 2. - 1.;
  float light = k.x > 4.5 && k.x < 7.5 ? 1. : 0.;
  vec3 away = c - h.yzw;
  float dist = length(away);
  away /= max(dist, .4);
  float near = 1. / (1. + dist * dist * .05);
  vec3 v = m.xyz * (.2 + .8 * r.w) * (.25 + .75 * near) + away * (1.5 + 6. * r.x) * near + rv * 1.4;
  v.y = abs(v.y) * .5 + 1. + 5. * r.y * near;
  if (rod) v *= 1.15;
  G = mix(G, 5.5, light);
  v = mix(v, v * vec3(.6, .8, .6), light);
  float g0 = landY(c.xz), te = (v.y + sqrt(max(v.y * v.y + 2. * G * (c.y - g0), .01))) / G;
  float gy = max(landY(c.xz + v.xz * te), -90.) + .03 + .07 * r.z;
  float t1 = (v.y + sqrt(max(v.y * v.y + 2. * G * (c.y - gy), .01))) / G, y, fly = age;
  if (age < t1) y = c.y + v.y * age - .5 * G * age * age;
  else {
    float v2 = (G * t1 - v.y) * mix(.3, .05, light), t2 = 2. * v2 / G, u = age - t1;
    fly = t1 + (1. - exp(-u * 3.5)) * .16;
    y = gy + (u < t2 ? v2 * u - .5 * G * u * u : 0.);
    gLand = smoothstep(0., max(t2, .12), u);
  }
  vec3 nc = vec3(c.x + v.x * fly, y, c.z + v.z * fly);
  gAt0 = nc;
  vec3 ax = normalize(rv + vec3(.01, .02, .03));
  float an = (r.y - .5) * mix(26., 9., light) * (min(age, t1) + (1. - exp(-max(age - t1, 0.) * 4.)) * .12);
  if (light > .5) an += sin(age * 5. + seed) * .5;
  vec3 ra = turn(a - c, ax, an);
  float flat1 = gLand * (rod ? 1. : .93);
  ra.y *= 1. - flat1;
  a = nc + ra;
  if (rod) {
    vec3 rb = turn(b - c, ax, an);
    rb.y *= 1. - flat1;
    b = nc + rb;
} else {
    b = normalize(mix(turn(b, ax, an), vec3(0., 1., 0.), flat1));
    float keep = r.z < .3 ? 1. : 1. - smoothstep(3.5 + 5. * r.x, 5. + 5. * r.x, age);
    a = mix(nc, a, keep);
  }
}
vec3 leanIn(vec3 p, float base) {
  float h = max(p.y - base, 0.);
  float k = h * h / (h + 7.);
  return p + vec3(uLean.x, 0., uLean.y) * k;
}
${JIG}
`
// Lines of shading that stay stuck to the surface but keep the same width and spacing on the page at any distance: as you come closer, new lines grow in between.
export const HATCH = /* glsl */ `
float ruled(vec2 uv, float ang, float gapPx, float wPx, float tone, float wob) {
  vec2 d = vec2(cos(ang), sin(ang)), n = vec2(-d.y, d.x);
  float x0 = dot(uv, n), y = dot(uv, d);
  float fw = max(length(vec2(dFdx(x0), dFdy(x0))), 1e-5);
  float L = log2(fw * gapPx * uPx), k = floor(L), f = L - k, s = exp2(k);
  float x = x0 + (texture(uNoise, uv * .07).r - .5) * wob * .8;
  float q = x / s, i = floor(q + .5), dd = abs(q - i) * s / fw, odd = abs(mod(i, 2.)), h = fract(sin(i * s * 12.9898 + ang * 7.) * 43758.5453);
  float g = texture(uNoise, vec2(y / (s * 26.) + h * 7.3, h * 3.7)).r, on = smoothstep(.16, .34, g + tone * .55 - .22 * h);
  float w = wPx * uPx * (.55 + .9 * h) * mix(1., 1. - f, odd) * (.7 + .6 * g);
  return on * smoothstep(w + .75, w - .55, dd) * min(1., w * 1.6);
}
float squiggle(vec2 uv, float gapPx, float wPx, float tone) { // curly shading for leaves and clouds: contour lines of noise
  float fw = max(length(fwidth(uv)), 1e-5), L = log2(fw * 40. * uPx), k = floor(L), f = L - k, s = exp2(k) * 9.;
  float a = texture(uNoise, uv / s).r, b = texture(uNoise, uv / (s * 2.)).r;
  float n = mix(a, b, f), v = n * gapPx, e = abs(fract(v) - .5), w = fwidth(v) + 1e-4;
  return smoothstep(wPx * uPx * w + w, wPx * uPx * w - w * .3, abs(e)) * smoothstep(.35, .6, tone + n * .5 - .1);
}
${WAX}
`
export const LOOK = /* glsl */ `
uniform vec3 uDry, uShade, uHaze, uGlow, uPaper;
uniform vec4 uHatch, uWash, uBeam, uBeamD;
vec3 gAt = vec3(1e5); // uBeam: headlights x y z strength, uBeamD: direction x z, reach, width.
// uHatch: gap px, width px, amount, wobble. uWash: strength, whites, granulation, dryness of the unpainted sheet
// col: pigment. tone: 0 light .. 1 dark. soak: how much colour has reached this place. Returns rgb = colour on the paper, a = ink.
vec4 drawn(vec3 pig, vec2 uv, float tone, float soak, float seed, float mat, float fade) {
  vec4 n1 = texture(uNoise, uv * .041), n2 = texture(uNoise, uv * .29 + .37);
  float blot = n1.r * .62 + n2.r * .38, k = smoothstep(blot * .78, blot * .78 + .2, soak), rim = k * (1. - k) * 4.;
  float ink = 0.;
  vec3 col;
  float a0 = .82 + (fract(seed * 5.3) - .5) * .5;
#if MEDIUM == 0
  float sh = smoothstep(.27, .62, tone + (blot - .5) * .16);
  if (mat > 1.5 && mat < 2.5) ink = squiggle(uv, 7., .75, tone) * .8;
  else {
    if (tone > .26) ink = ruled(uv, a0, uHatch.x, uHatch.y * (.35 + tone * .6), tone, uHatch.w) * smoothstep(.26, .46, tone);
    if (tone > .66) ink = max(ink, ruled(uv, a0 - .95, uHatch.x * 1.1, uHatch.y * (.1 + tone * .55), tone - .3, uHatch.w) * smoothstep(.66, .86, tone));
  }
  float g = 1. + (n2.g - .5) * uWash.z;
  vec3 w = mix(vec3(1.), pig, clamp(uWash.x * (.66 + .62 * blot), 0., 1.15));
  w *= mix(vec3(1.), uShade, sh * .92);
  w = mix(w, vec3(1.), smoothstep(.60, .82, (1. - tone) * .5 + n1.a * .28 + n1.r * .2) * uWash.y);
  w *= g;
  w *= 1. - rim * .22;
  col = mix(mix(vec3(1.), uDry, sh * uWash.w + (blot - .5) * .06), w, k);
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
  col = mix(col, uHaze, fade * .88);
  ink *= 1. - fade * .8;
  return vec4(col, clamp(ink, 0., 1.));
}
`
export const FILL_VS = /* glsl */ `
in vec3 position;
in vec4 aN, aC, aCtr;
in vec2 aId;
out vec3 vW, vN;
out vec4 vC, vM;
out float vS;
void main() {
  int id = int(aId.x + .5);
  vec4 o0 = ob(id, 0);
  vec3 p = position, n = aN.xyz;
  float mat = floor(aN.w * 127. + .5), seed = aId.y, fr = step(31.5, mat);
  mat -= fr * 32.;
  vW = p;
  float base = id > 0 ? o0.z : p.y;
#if MEDIUM == 3
  int bo = int(aCtr.w + .5);
  if (bo > 15 && (o0.w < .5 || abs(o0.w - 2.) < .5)) p = jig(p, bo >> 4, id, o0); // everything is alive
#endif
  if (o0.w > .5) moveObj(p, n, p + aCtr.xyz * .005, seed, id, o0, false);
  else if (mat > 1.5 && mat < 2.5) {
    float h = max(p.y - base, 0.);
    p.xz += vec2(sin(uTime * 1.7 + p.x * .6 + p.z * .4), cos(uTime * 1.3 + p.z * .7)) * .018 * h * uWind;
} else if (mat > 3.5 && mat < 4.5) {
    float w = sin(uTime * 3.1 + p.x * 1.4 + p.y * .8 + p.z * 1.1) * .07 * uWind;
    p.z += w;
    p.x += w * .6;
    p.y += w * .3;
  }
  if (o0.w < .5) p = leanIn(p, base);
  vec2 q = position.xz;
  float own = paintAt(q), an = id > 0 ? paintAt(mix(q, o0.xy, .7)) : 0.;
  float soak = max(own, an);
  soak = soak * 1.35 - clamp((position.y - base) * .03, 0., .3) * (1. - soak);
#if MEDIUM == 3
  if (fr > .5) soak = uSkySoak * 1.3; // sun and moon fill in with the sky
#endif
  vec4 v = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  float far = -v.z;
  vM = vec4(soak, mat, fract(float(id) * .6180339), smoothstep(uFog.x, uFog.y, far) * (1. - .66 * fr));
  vC = aC;
  vN = n;
  vS = clamp((position.y - base) * .7, 0., 1.);
#if MEDIUM == 3
  vM.y += 16. * float(bo & 15);
  if (fr > .5 && cameraPosition.y > 300.) gl_Position = vec4(2., 2., 2., 1.); // from above there is no sky
#endif
  if (length(position.xz - uReveal.xy) > uReveal.z - 5. || (id > 0 && torn(o0.w < .5 ? position + aCtr.xyz * .005 : gAt0))) gl_Position = vec4(2., 2., 2., 1.); // paper comes after the lines
#if MEDIUM == 3
  if (mat > 10.5) gl_Position = projectionMatrix * v; // the fridge was there before there was a drawing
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
}
#endif
`
// Pen strokes: each is a ribbon that always faces the reader, wobbles, overshoots, tapers, and boils at 8 frames a second.
export const LINE_VS = /* glsl */ `
in vec2 aQ;
in vec3 aA, aB;
in vec4 aS, aX;
in vec2 aId;
out vec4 vL;
out vec4 vK;
flat out int vKind;
uniform float uFar;
void main() {
  int id = int(aId.x + .5);
  vec4 o0 = ob(id, 0);
  vec3 A = aA, B = aB;
  float seed = aId.y;
  bool br = o0.w > .5;
  float base = id > 0 ? o0.z : min(A.y, B.y);
  int fl = int(aX.z + .5), rank = fl & 3, kc = int(aS.y + .5);
  vKind = kc;
  float over = aX.x * .005;
  vec3 dir = B - A;
  float len = length(dir);
  dir /= max(len, 1e-4);
  vec4 r = rnd4(seed);
  vec2 mid = (A.xz + B.xz) * .5;
  float t0 = aS.z / 255., t1 = aS.w / 255.;
  if (t0 < .002) A -= dir * over * (.35 + r.x * 1.3);
  if (t1 > .998) B += dir * over * (.35 + r.y * 1.3);
#if MEDIUM == 3
  int bo = int(aX.w + .5) >> 4;
  if (bo > 0 && (!br || abs(o0.w - 2.) < .5)) {
    A = jig(A, bo, id, o0);
    B = jig(B, bo, id, o0);
  }
#endif
  if (br) moveObj(A, B, (A + B) * .5, seed, id, o0, true);
  else {
    if ((fl & 4) != 0) {
      vec2 s1 = vec2(sin(uTime * 1.7 + A.x * .6 + A.z * .4), cos(uTime * 1.3 + A.z * .7)) * .018 * uWind;
      A.xz += s1 * max(A.y - base, 0.);
      B.xz += s1 * max(B.y - base, 0.);
    }
    A = leanIn(A, base);
    B = leanIn(B, base);
  }
  vec4 va = viewMatrix * vec4(A, 1.), vb = viewMatrix * vec4(B, 1.);
  float nearZ = -.25;
  if (va.z > nearZ && vb.z > nearZ) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  if (va.z > nearZ) va = mix(vb, va, (nearZ - vb.z) / (va.z - vb.z));
  if (vb.z > nearZ) vb = mix(va, vb, (nearZ - va.z) / (vb.z - va.z));
  float t = aQ.x, dist = -mix(va.z, vb.z, t);
  vec4 vp = mix(va, vb, t);
  vp.xyz *= 1. - min(.02, .012 + .02 / max(dist, 1.));
  vec4 c = projectionMatrix * vp, ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 sa = ca.xy / ca.w * uRes * .5, sb = cb.xy / cb.w * uRes * .5, d = sb - sa;
  float lp = length(d);
  d = lp > .01 ? d / lp : vec2(1., 0.);
  vec2 nn = vec2(-d.y, d.x);
  float w = aS.x / 40., near = 1. / (1. + dist * .045), px = max(w * (.5 + 1.5 * near) * uLineK, .62) * uPx, T = mix(t0, t1, t);
  if (br) px *= 1. + .5 * gLand;
#if MEDIUM == 1
  px *= 1.55 + 1.1 * near;
#elif MEDIUM == 3
  px = w * (2.5 + 2.3 * near) * uLineK * uPx * (br ? 1. + .3 * gLand : 1.) * ((kc & 7) == 0 ? .55 : 1.) * mix(1., .5, smoothstep(300., 900., dist)); // number 0 is a pencil, and pencils are for grown-ups
#endif
  float wob = aX.y * .01 * (uLineK * .0 + 1.);
  float ph = seed * .37 + uBoil * 1.7;
  float bend = (sin(T * 6.3 + ph) * .5 + sin(T * 14.1 + ph * 2.3) * .3 + sin(T * 2.2 + seed) * .9) * wob * uPx * clamp(lp / (60. * uPx), .12, 1.6) * (.7 + .6 * near);
  float fr = (fl & 8) != 0 ? 1. : 0.;
  float fade = smoothstep(uFog.x, uFog.y, dist) * (1. - .7 * fr), pr = 1. - .55 * smoothstep(.55, 1., T) - .25 * smoothstep(.25, 0., T) * r.z;
  pr *= .82 + .3 * sin(T * 5. + seed);
#if MEDIUM == 3
  pr = .92 + .16 * sin(T * 5. + seed);
  bend *= 2.1;
  if (fr > .5 && cameraPosition.y > 300.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
#endif
  if (id > 0 && torn(br ? gAt0 : (aA + aB) * .5)) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  float keep = max(fr, 1. - smoothstep(uFar * (1. - .3 * r.w), uFar, dist));
  if (keep <= 0.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  float rv = (length(mid - uReveal.xy) - uReveal.z) * uReveal.w + r.w * .35;
  vK = vec4(1. - rv, float(rank), r.w, T);
  float hw = px * pr * .5, ex = hw + 1.;
  c.xy += (nn * (aQ.y * ex + bend) + d * (t - .5) * 1.2) / (uRes * .5) * c.w;
  gl_Position = c;
  vL = vec4(aQ.y * ex, hw, T * max(len, .1) * 1.7 + seed, (1. - fade * .82) * keep * (br ? 1. - smoothstep(14., 18., gAge) * step(.35, r.z) : 1.));
}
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
  a *= vL.w * min(1., .45 + w * .75);
  int c = vKind >> 3;
#ifdef TINT
  if (c == 0) discard;
  o = vec4(uAcc[c & 7], a);
#else
  if (c != 0) discard;
  o = vec4(0., 0., 0., a);
#endif
#if MEDIUM == 3
  if (a < .1) discard;
  o = vec4(0., 0., 0., enc(float((c > 0 ? c : vKind) & 7), a));
#endif
}
`

// Mist: soft banks of bare paper that lie over what has been drawn, lines and all. Quads only: gl_VertexID tells which corner.
export const MIST_VS = /* glsl */ `
in vec3 position;
in vec4 aN, aC;
in vec2 aId;
out vec4 vM;
out vec3 vW;
out vec2 vU;
void main() {
  int id = int(aId.x + .5), k = gl_VertexID & 3;
  vec4 o0 = ob(id, 0);
  vec3 p = position, n = vec3(0., 1., 0.);
  if (id > 0 && o0.w > .5) moveObj(p, n, p, 1., id, o0, false);
  vU = vec2(k == 1 || k == 2 ? 1. : 0., k > 1 ? 1. : 0.);
  vW = p;
  vec4 v = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  vM = vec4(aC.a, -v.z, 0., 0.);
  if (length(p.xz - uReveal.xy) > uReveal.z) vM.x = 0.;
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
