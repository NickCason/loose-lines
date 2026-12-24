/**
 * Charcoal and white chalk on blue-grey paper, for a museum at night (docs/INK.md says how a style is put together; this one starts from medium 2).
 * The paper is the middle tone: charcoal goes down from it, chalk goes up. Colour shows only where there is light to see it by, so the paintings, which shine, are the brightest things in the house.
 * What spreads where you slide is not paint here but polish: the better a floor is polished, the more you see in it.
 *
 * The theme brings: moon (where it stands in the sky), moonlight (the direction it seems to shine from; theme.sun is only for the short shadows under things), chalk (a colour), and light { w, h, survey }: a picture of the light on the whole plan, w by h
 * (rgb lamplight, a moonlight). survey() paints it. Whoever wants to paint it himself, and more than once, leaves an empty one in data.plates.
 */
export const mips = true
export const defines = { DRAWN_RETURNS: 1 }

export const uniforms = (T, V3, THREE, data) => {
  const light = new THREE.DataTexture((data.plates ??= T.light.survey()), T.light.w, T.light.h, THREE.RGBAFormat)
  light.magFilter = light.minFilter = THREE.LinearFilter
  light.needsUpdate = true
  return {
    uSun: { value: new THREE.Vector3(...T.moonlight).normalize() },
    uMoon: { value: new THREE.Vector3(...T.moon).normalize() },
    uLight: { value: light },
    uHouse: { value: 0 },
    uChalk: { value: V3(T.chalk) }
  }
}

export const dispose = (u) => u.uLight.value.dispose()

export const head = /* glsl */ `
uniform sampler2D uLight;
uniform vec3 uChalk;
uniform float uHouse; // the big lights, 0 to 1
/** The light at a place on the plan: rgb lamps, a moon. */ vec4 lightAt(vec2 p) {
  return textureLod(uLight, (p - uP0.xy) * uP0.zw, 0.) + vec4(.62, .58, .50, .2) * uHouse;
}
`

/** Curtains, and the cloths over the paintings, get out of the way of the car. hem: how far below the rail this bit of cloth hangs. */
export const vertex = /* glsl */ `
vec3 parted(vec3 p, float hem) {
  vec3 off = p - uEye.xyz;
  float near = 1. - smoothstep(1.4, 5.2, length(off * vec3(1., .45, 1.)));
  return p + normalize(vec3(off.x, abs(off.y) * .3 + .4, off.z)) * near * near * 2.4 * smoothstep(.1, 2.5, hem) * step(.01, uEye.w);
}
`
export const fillVertex = /* glsl */ `
  if (mat > 3.5 && mat < 4.5) p = parted(p, o0.z + ob(id, 1).y - p.y);
`
export const lineVertex = /* glsl */ `
  if ((fl & 4) != 0 && (!br || abs(o0.w - 2.) < .5)) {
    float rail = o0.z + ob(id, 1).y;
    A = parted(A, rail - A.y);
    B = parted(B, rail - B.y);
  }
`

export const drawn = /* glsl */ `
{
  vec3 gn = normalize(cross(dFdx(gAt), dFdy(gAt)) + 1e-9), bd = gAt - uBeam.xyz;
  vec4 lit = lightAt(gAt.xz + gn.xz * 1.4);
  float bf = dot(bd.xz, uBeamD.xy), bl = abs(dot(bd.xz, vec2(uBeamD.y, -uBeamD.x)));
  float bm = uBeam.w * smoothstep(0., 2.5, bf) * smoothstep(uBeamD.z, uBeamD.z * .15, bf) * smoothstep(uBeamD.w * (1.2 + bf * .30), uBeamD.w * (.3 + bf * .10), bl) * smoothstep(6., 1.2, bd.y);
  vec3 lamp = lit.rgb * 1.5 * mix(.25, 1., smoothstep(15., 4., gAt.y)) + vec3(1., .92, .74) * bm * .62;
  float glow = max(lamp.r, max(lamp.g, lamp.b)), moon = lit.a, full = max(dot(gn, normalize(cameraPosition - gAt)), 0.), shade = clamp(tone * .8 + .44 - full * .20 - glow * .62 - moon * .42, 0., 1.), tooth = n2.g * .62 + n1.a * .38;
  // charcoal, rubbed in with a finger
  float rub = smoothstep(.08, 1., shade + (blot - .5) * .34 + (tooth - .5) * .20);
  col = uPaper * mix(1.10, uWash.w, rub);
  // pastel, where there is light to see it by
  float lay = clamp(glow * 1.2 + .22 + moon * .3, 0., 1.) * uWash.x * smoothstep(.02, .55, tooth + glow * .55);
  vec3 seen = .34 + lamp * .92 + moon * vec3(.12, .17, .27);
  seen /= 1. + max(seen - .85, 0.) * 1.1;
  col = mix(col, pig * seen * mix(1.12, .62, tone), lay);
  // chalk on what faces the light, and a second hatching in the shade
  float hi = smoothstep(.62, 1.25, (1. - tone) * .9 + glow * .35 + moon * .5);
  col = mix(col, uChalk, hi * ruled(uv, a0 - .35, uHatch.x * 1.15, uHatch.y * 1.5, .75, uHatch.w) * uWash.y);
  ink = ruled(uv, a0, uHatch.x, uHatch.y * (.3 + shade), shade, uHatch.w) * smoothstep(.40, .82, shade) * uHatch.z;
  return vec4(mix(col, uDry, fade * .8), clamp(ink * (1. - fade * .8), 0., 1.));
}
`

/** Moonlit glass, lamps, gold, white card. */
export const fillEnd = /* glsl */ `
if (mat > .5 && mat < 1.5) {
  float s = texture(uNoise, uv * .045).r;
  o.rgb = mix(vec3(.34, .43, .60), uChalk, smoothstep(.25, 1.05, s + uv.y * .012) * .55);
  o.a = ruled(uv, 1.1, 30., 1.4, .2, .1) * .25;
} else if (mat > 4.5 && mat < 5.5) {
  o = vec4(pig, 0.);
} else if (mat > 6.5 && mat < 7.5) {
  vec3 e = normalize(vW - cameraPosition), m = reflect(e, n);
  float s = texture(uNoise, uv * vec2(.11, .9)).b, l = max(max(lightAt(vW.xz + gn.xz * 1.4).r * 1.5, .16), 0.), g = smoothstep(.25, .95, m.y * .45 + s * .5 + .28);
  vec3 metal = mix(pig * vec3(.30, .24, .26), pig, g) * (.42 + l * .85);
  metal = mix(metal, vec3(1., .95, .78), smoothstep(.80, 1.08, g + s * .22) * (.25 + l * .7));
  o.rgb = mix(metal, uDry, vM.w * .7);
  o.a *= .55;
}
`

// ---- floors. Which one: the kind of ground, written into the colours of theme.surf (see FLOOR in gallery.js)
const FLOOR = /* glsl */ `
/** Pieces of a wooden floor laid in a herringbone. xy: metres along and across a piece, z: which piece, w: 0 or 1, the way it lies. */ vec4 herring(vec2 p, float w, float n) {
  p = vec2(p.x + p.y, p.y - p.x) * .7071 / w;
  vec2 c = floor(p);
  float k = mod(c.x - c.y, 2. * n);
  if (k < n) return vec4(p.x - c.x + k, p.y - c.y, dot(vec2(c.x - k, c.y), vec2(12.9898, 78.233)), 0.);
  float m = 2. * n - 1. - k;
  return vec4(p.y - c.y + m, p.x - c.x, dot(vec2(c.x, c.y - m), vec2(39.346, 11.135)), 1.);
}
float joint(vec2 q, vec2 size, float fw, float w) {
  vec2 d = min(q, size - q);
  return smoothstep(w * uPx + .7, w * uPx - .5, min(d.x, d.y) / fw) * smoothstep(.40, .10, fw);
}
float hash1(float n) {
  return fract(sin(n) * 43758.5453);
}
`
const FLOOR_TOP = /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
`
export const ground =
  FLOOR_TOP +
  FLOOR +
  /* glsl */ `
/** Moonlight on the floor of the great hall, through the bars of the glass roof; and through the tall windows of the corridor. */ float moonAt(vec2 p, float y) {
  if (y < 1.6 && abs(p.x) < 28. && p.y > -16.) {
    vec2 q = p + uSun.xz / uSun.y * 14.5;
    float in1 = smoothstep(26., 25.4, abs(q.x)) * smoothstep(41., 40., q.y) * smoothstep(-16., -15., q.y);
    vec2 b = abs(fract(q / vec2(2.2, 4.4)) - .5) * vec2(2.2, 4.4);
    float bars = smoothstep(1.04, .98, b.x) * smoothstep(2.10, 2.02, b.y) * smoothstep(5.42, 5.2, abs(fract(q.y / 11.) - .5) * 11.);
    return in1 * bars;
  }
  if (y > 2.6 && p.y > -34. && p.y < -18.) {
    float v = (p.y + 34.) * .72, u = (fract((p.x - v * .5 + 80.) / 10.) - .5) * 10.;
    float arch = v < 6. ? abs(u) : length(vec2(u, v - 6.)), pane = min(abs(abs(u) - .75), abs(abs(u) - 2.25)), row = abs(fract(v / 1.7) - .5) * 1.7;
    return smoothstep(2.25, 2.1, arch) * smoothstep(.9, 1.1, v) * smoothstep(.05, .13, pane) * smoothstep(.80, .74, row) * step(14.5, abs(p.x - v * .5));
  }
  return 0.;
}
void main() {
  vec2 p = vW.xz;
  float kind = floor(vC.b * 255. + .5), fw = max(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y)))) + 1e-5, near = 1. - vG.w, sh = shadeAt(p);
  vec4 a = texture(uNoise, p * .023), b = texture(uNoise, p * .19);
  vec3 pig = vec3(.10, .16, .16);
  float line = 0., tone = .46, wax = clamp(paintAt(p) * 1.2 - (a.r * .3 + b.r * .2) * .5, 0., 1.), gloss = 0.;
  if (kind > .5 && kind < 1.5) {
    vec4 q = herring(p, .46, 5.);
    float h = hash1(q.z), grain = texture(uNoise, vec2(q.x * .035 + h * 7., q.y * .55 + h * 3.)).b;
    pig = mix(vec3(.60, .40, .24), vec3(.80, .59, .37), h * .55 + grain * .45);
    tone += (h - .5) * .22 + (q.w - .5) * .12;
    line = joint(q.xy, vec2(5., 1.), fw / .46, .75) * (.55 + .4 * a.r) + smoothstep(.80, .95, grain) * .16 * smoothstep(.09, .02, fw);
    gloss = .34;
  } else if (kind > 1.5 && kind < 2.5) {
    vec2 q = p / 2., c = floor(q), f = fract(q);
    float h = hash1(dot(c, vec2(12.9898, 78.233))), dia = abs(f.x - .5) + abs(f.y - .5), v = abs(texture(uNoise, p * .06 + h * 3.).r - .5 + (b.r - .5) * .16);
    float inset = smoothstep(.80 + fw * .5, .80 - fw * .5, dia);
    pig = mix(vec3(.20, .22, .29), vec3(.90, .90, .88) - h * .07, inset);
    tone += (h - .5) * .08 - .10 * inset;
    line = max(joint(f, vec2(1.), fw / 2., .5) * .3, smoothstep(1.6 * uPx, .3, abs(dia - .80) * 2. / fw) * .55 * smoothstep(.4, .1, fw)) + smoothstep(.035, .0, v) * .20 * inset;
    gloss = .42;
  } else if (kind > 2.5 && kind < 3.5) {
    vec2 c = floor(p / 1.1);
    float k = mod(c.x + c.y, 2.), h = hash1(dot(c, vec2(12.9898, 78.233)));
    pig = mix(vec3(.24, .28, .27), vec3(.90, .88, .78), k) * (1. - h * .08);
    tone += .08 - .16 * k;
    line = joint(fract(p / 1.1), vec2(1.), fw / 1.1, .7) * .6;
    gloss = .26;
  } else if (kind > 3.5 && kind < 4.5) {
    vec2 q = fract(p / 2.4) - .5;
    float r = length(q), pet = .28 + .08 * cos(atan(q.y, q.x) * 6.);
    pig = mix(vec3(.52, .17, .17), vec3(.80, .56, .28), smoothstep(pet + .02 + fw, pet - fw, r) * smoothstep(.10, .13, r) * smoothstep(.5, .1, fw));
    tone += (b.g - .5) * .2;
  } else if (kind > 4.5) {
    float c = floor(p.x / .55), h = hash1(c * 3.17), z = p.y / 5. + h * 7., f = floor(z);
    vec2 q = vec2(fract(p.x / .55), fract(z));
    float grain = texture(uNoise, vec2(p.y * .02 + h * 5., p.x * .5)).b;
    pig = mix(vec3(.55, .45, .35), vec3(.74, .65, .52), hash1(c * 7.1 + f) * .5 + grain * .5);
    line = max(smoothstep(1.4 * uPx, .2, min(q.x, 1. - q.x) * .55 / fw), smoothstep(1.4 * uPx, .2, min(q.y, 1. - q.y) * 5. / fw)) * smoothstep(.3, .08, fw) * .7 + smoothstep(.8, .95, grain) * .14;
    vec2 s = p / 1.9;
    float spot = smoothstep(.70, .74, texture(uNoise, s * .11).a) * smoothstep(.62, .66, texture(uNoise, s * .29 + .3).r); // somebody has been painting here
    pig = mix(pig, mix(vec3(.25, .45, .75), vec3(.90, .45, .28), step(.5, texture(uNoise, s * .05).r)), spot);
    gloss = .10;
  }
  float shine = gloss * (.42 + .58 * wax);
  tone = mix(tone, 1., sh * .62) - wax * .05;
  gAt = vW;
  o = drawn(pig, p, clamp(tone, 0., 1.), 0., .37, 0., vG.w);
  float m = moonAt(p, vW.y) * smoothstep(.12, .5, a.a * .6 + b.r * .5) * (1. - sh * .8);
  o.rgb = mix(o.rgb, uChalk * vec3(.80, .89, 1.02), m * (.26 + .22 * b.g) * near);
  o.a = max(o.a * (1. - m * .7), line * near * (.85 - .45 * wax));
  // what a floor shows of the lit walls: the light at the place where this glance, thrown back up, would meet them
  vec3 e = vW - cameraPosition;
  float far = length(e.xz) + 1e-4, up = max(-e.y, .2) / far, F = shine * (.25 + .75 * pow(1. - min(up, 1.), 4.));
  vec3 back = lightAt(p + e.xz / far * min(3.6 / up, 30.)).rgb;
  o.rgb += back * back * F * 1.15 * (.7 + .6 * b.b);
  o.a *= 1. - F * .5;
  //:groundEnd
  float rl = drawnAt(p);
  o = vec4(mix(uPaper, o.rgb, rl), o.a * rl);
}
`

/** The red runner visitors follow through the house. */
export const road = /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
uniform vec4 uRoad;
void main() {
  vec2 p = vW.xz;
  float s = vR.x, d = vR.y, w = vR.z * .5, e = w - abs(d), fw = fwidth(d) + 1e-5, near = 1. - vF, sh = shadeAt(p);
  vec4 a = texture(uNoise, vec2(s, d) * .05), b = texture(uNoise, vec2(s, d) * vec2(.7, .23));
  float band = smoothstep(.62 + fw, .62, e) * smoothstep(.34, .34 + fw, e), thin = smoothstep(.95 + fw, .95, e) * smoothstep(.85, .85 + fw, e);
  vec2 q = vec2(fract(s / 2.6) - .5, d / 2.6);
  float dia = abs(q.x) + abs(q.y), knot = smoothstep(.36 + fw, .36, dia) * smoothstep(.27, .27 + fw, dia) * smoothstep(.45, .12, fw);
  vec3 pig = mix(vec3(.62, .12, .13), vec3(.86, .62, .26), max(max(band, thin), knot * .75));
  pig *= .92 + .16 * a.r;
  gAt = vW;
  o = drawn(pig, vec2(s, d), clamp(.44 + sh * .4 + (b.g - .5) * .16, 0., 1.), 0., .61, 0., vF);
  float rib = smoothstep(.55, .95, abs(fract(s / .19) - .5) * 2.) * .14 * smoothstep(.10, .03, fw), edge = smoothstep(1.5 * uPx, .3, abs(e - .06) / fw);
  o.a = max(o.a, max(rib, edge * .8) * near);
  //:roadEnd
  float rl = drawnAt(p);
  o = vec4(mix(uPaper, o.rgb, rl), o.a * rl);
}
`

/** The night over the glass roof: a moon that is far too big, a few stars, clouds rubbed in with the thumb. */
export const sky = /* glsl */ `
in vec3 vD;
in vec2 vP;
out vec4 o;
uniform vec3 uSkyTop, uSkyLow, uCloud;
uniform float uSkySoak, uDisc;
uniform vec4 uRidge[5], uRidgeDir;
uniform vec3 uRidgeCol[5], uMoon;
void main() {
  vec3 d = normalize(vD);
  float az = atan(d.x, d.z) / 6.2831853, el = d.y;
  vec4 a = texture(uNoise, vec2(az * 3. + uTime * .0006, el * 1.3 + .1)), b = texture(uNoise, vec2(az * 9., el * 3.7 + .4));
  float cloud = smoothstep(.38, .86, a.r * .6 + b.r * .28 + a.a * .16), away = acos(clamp(dot(d, uMoon), -1., 1.)), R = .105, near = exp(-max(away - R, 0.) * 5.5);
  vec3 col = mix(uSkyLow, uSkyTop, smoothstep(-.05, .55, el)) * (.86 + .28 * b.r);
  col = mix(col, uCloud, cloud * (.22 + .5 * near));
  col += uChalk * near * near * .26;
  float ink = (1. - cloud) * smoothstep(.3, .8, b.b) * .20 * (1. - near);
  // rings round the moon, the way a stick of chalk goes round
  float ring = abs(fract(away * 26. + (b.r - .5) * .5) - .5) / (fwidth(away) * 26. + 1e-4);
  col = mix(col, uChalk, smoothstep(1.3 * uPx, .2, ring) * near * step(R, away) * .30 * smoothstep(.3, .6, b.b));
  vec3 u = normalize(cross(vec3(0., 1., 0.), uMoon)), v = cross(uMoon, u);
  vec2 q = vec2(dot(d, u), dot(d, v)) / R;
  float disc = smoothstep(1.015, .985, away / R + (b.g - .5) * .02), sea = smoothstep(.46, .62, texture(uNoise, q * .10 + .23).a) * .55 + smoothstep(.6, .75, texture(uNoise, q * .32 + .6).r) * .3;
  vec3 moon = mix(uChalk * 1.04, uChalk * vec3(.66, .72, .84), sea * .75 + smoothstep(.55, 1.1, length(q - vec2(-.25, .3))) * .35);
  col = mix(col, moon, disc);
  ink = mix(ink, 0., disc);
  vec2 g = vec2(az * 60., asin(clamp(el, -1., 1.)) * 9.6), c = floor(g), f = fract(g) - .5;
  float h = fract(sin(dot(c, vec2(12.9, 78.2))) * 437.5);
  f -= (vec2(h, fract(h * 17.)) - .5) * .7;
  vec2 pw = fwidth(g) + 1e-5;
  float r = .05 + .10 * fract(h * 91.), star = max(smoothstep(1.3, .2, abs(f.x) / pw.x) * step(abs(f.y), r), smoothstep(1.3, .2, abs(f.y) / pw.y) * step(abs(f.x), r * .8));
  col = mix(col, uChalk, star * step(.80, h) * smoothstep(.1, .2, el) * (1. - cloud * .8) * (1. - disc) * (.55 + .45 * sin(uTime * (1. + h * 2.) + h * 40.)));
  //:skyEnd
  o = vec4(col, ink);
}
`

export const page = /* glsl */ `
void main() {
  vec2 px = 1. / uRes;
  vec4 nA = texture(uNoise, v * uRes / (300. * uPx)), nB = texture(uNoise, v * uRes / (74. * uPx) + uBoil * .37);
  float calm = 1. - uSpeed.w;
  vec2 off = ((nA.ra - .5) * 2. * uMix.x + (nB.ra - .5) * .8) * uPx * px * calm;
  vec4 s0 = texture(uSheet, v + (nB.ra - .5) * .7 * uPx * px * calm);
  vec3 w = texture(uSheet, v + off).rgb;
  float ink = s0.a;
  // what shines spills over its edges
  vec2 j = (nB.rg - .5) * px * uPx;
  vec3 h1 = textureLod(uSheet, v + j * 10., 3.).rgb, h2 = textureLod(uSheet, v + j * 26., 4.6).rgb, h3 = textureLod(uSheet, v + j * 60., 6.).rgb;
  w = 1. - (1. - w) * (1. - clamp(max(h1 - .52, 0.) * .10 + max(h2 - .42, 0.) * .24 + max(h3 - .30, 0.) * .40, 0., 1.));
  // the outlines of whatever stands in front of something far
  vec2 e = px * max(1., uPx * 1.15);
  float z = lin(texture(uDepth, v).r), a = lin(texture(uDepth, v + vec2(e.x, 0.)).r), b = lin(texture(uDepth, v - vec2(e.x, 0.)).r), c = lin(texture(uDepth, v + vec2(0., e.y)).r), d = lin(texture(uDepth, v - vec2(0., e.y)).r), zn = min(z, min(min(a, b), min(c, d)));
  float ed = max(abs(a + b - 2. * z), abs(c + d - 2. * z)) / z, ol = smoothstep(.02, .085, ed) / (1. + max(0., zn - 30.) * .022) * (1. - smoothstep(uFog.x * .6, uFog.y, zn)) * smoothstep(.10, .34, nB.r + .12);
  ink = max(ink, ol * .80);
  vec2 cc = abs(v * 2. - 1.);
  float asp = uRes.x / uRes.y, vg = smoothstep(.60, 1.12, max(cc.x, cc.y * (asp > 1. ? .96 : 1.02)) + (nA.r - .5) * .40 + (nB.r - .5) * .1) * uMix.w;
  w *= 1. - vg * .55;
  if (uSpeed.z > .001) {
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 23., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 9.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * rr / 23. * uRes.y;
    w = mix(w, uChalk, smoothstep(1.3 * uPx, .2, f) * step(.62, h) * smoothstep(.22 + h * .3, .75, rr) * uSpeed.z * .5);
  }
  // the tooth of the paper: charcoal and chalk catch on it, and miss the hollows
  vec2 g = gl_FragCoord.xy / max(1., uOut.y / 900.);
  vec4 t = texture(uNoise, g / 256.), t2 = texture(uNoise, g / 97. + .3), t3 = texture(uNoise, g / 900.);
  float tooth = t.g * .6 + t2.g * .4;
  w *= 1. + (tooth - .5) * uMix.z + (t3.r - .5) * uMix.z * .5 + (t.b - .5) * uMix.z * .4;
  ink = clamp(ink * (.78 + .5 * tooth), 0., 1.);
  vec3 col = mix(w, uInk, ink);
  //:pageEnd
  o = vec4(impact(col, v), 1.);
}
`

/** Under the car the charcoal is rubbed in a little deeper. */
export const shadow = /* glsl */ `
in vec2 q;
out vec4 o;
void main() {
  float n = texture(uNoise, q * .21).r, m = texture(uNoise, q * .9).g, d = length(max(abs(q) - vec2(.52, .66), 0.) / vec2(.44, .32)) + (n - .5) * .22 + (m - .5) * .12;
  o = vec4(mix(vec3(1.), vec3(.36, .39, .52), smoothstep(1., .25, d) * .78) * (1. - .30 * smoothstep(.5, 0., d)), 0.);
}
`

/** Smoke and dust: chalk, wiped across the page with the side of the hand. It catches on the tooth of the paper, and has no outline. */
export function puffs(mat, page) {
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec2 q;
in vec4 k, c;
in float vz;
out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uCam;
uniform vec2 uView;
uniform vec3 uPaper;
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  float n = texture(uNoise, q * .23 + k.y * 7.).r, m = texture(uNoise, q * .6 + k.y * 3.).r, tooth = texture(uNoise, gl_FragCoord.xy / (190. * uPx)).g;
  float r = length(q) + (n - .5) * .60, thick = smoothstep(1., .15, r) * (1. - smoothstep(.35, 1., k.x + (m - .5) * .5));
  float a = smoothstep(.10, .85, thick * (.7 + .5 * m) + (tooth - .5) * .42);
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  a *= smoothstep(-.05, .8, z - vz) * smoothstep(.4, 1.6, vz) * k.z;
  if (a < .01) discard;
  vec3 col = mix(uPaper * .82, uChalk * vec3(.86, .90, .98), .18 + .55 * smoothstep(.2, .9, m * .5 + thick * .6));
  o = vec4(mix(col, c.rgb, .25), a * .66);
}
`
}
