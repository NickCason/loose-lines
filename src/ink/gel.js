// Gel pens on black paper, for a city whose power is out (docs/INK.md explains how a style plugs in). Starts from medium 2.
//
// The sheet carries light instead of pigment: rgb = the light that comes from here (black: none), a = the grey pen everything was drawn with first.
// Light adds up, so strokes and tyre marks are laid down with ONE + ONE. The last step lets it bloom into the paper, mirrors it in whatever is level and wet, and draws the grey pen over what is still dark.
//
// "Colour" arriving means the current is back. A building hangs on a stretch of road (uMeter): the farther along that stretch somebody has drifted, the higher up the building the light has climbed.
import * as THREE from 'three'

/** How many stretches of road there can be, 0 is nobody's. A map says which one a thing hangs on with g.bone(number). What carries its own battery hangs on OWN, and is always lit. */
export const BLOCKS = 64,
  OWN = 63
/** Things without bones: long ones that are drawn standing up, sixty metres high, and then bent by the graphics card along a curve of nine points (uArm, set by whoever moves them). The first hangs on SKINNED, the next on the one after it. */
export const SKINNED = 64,
  ARMS = 7
/** The sheet keeps smaller and smaller copies of itself: blurred light for next to nothing. */
export const mips = true
/** Materials of this style, beside the ones of the kit (window, lamp, sign ...): a whole wall of windows, a moving picture, paper with a candle in it, a glass tube. */
export const FACADE = 11,
  SCREEN = 12,
  PAPER = 13,
  TUBE = 14,
  SKIN = 15
/** What a neon tube does by itself, as the kind of a coloured stroke: nothing, blink in turn with another one, run along the row, or be about to fail. */
export const STEADY = 0,
  BLINK = 1,
  WINK = 2,
  RUN = 3,
  FAIL = 4,
  BREATHE = 5,
  // a reflector: dark like the rest, but headlights are enough for it
  GLINT = 6,
  // steam: nothing at all until there is light to see it by
  VAPOUR = 7

/** What paint is made of that is thrown up beside the road (src/race/surf.js): here it glows. */
export const splash = PAPER

const LIGHT = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor
}
export const pen = LIGHT
export const tint = LIGHT
/** Only haze still covers what is behind it. */
export const smear = {
  ...LIGHT,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor
}

/** theme.blocks: [{ road: [x, z, x, z], from: height, high: metres, dye: [a, b] }], which accents a block likes best */
export function uniforms(T, V3) {
  const all = Array.from({ length: BLOCKS }, (_, i) => T.blocks?.[i - 1] || { road: [0, 1e5, 0, 1e5], from: 0, high: 20, dye: [1, 2] })
  return {
    uMeter: { value: all.map((b) => new THREE.Vector4(...b.road)) },
    uBlock: { value: all.map((b) => new THREE.Vector4(b.from, 1 / b.high, ...b.dye)) },
    uDye: { value: T.accents.map(V3) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uFrom: { value: new THREE.Matrix4() },
    uSurge: { value: 0 },
    uSpark: { value: new THREE.Vector3() },
    uArm: { value: Array.from({ length: ARMS * 9 }, () => new THREE.Vector4(0, -500, 0, 0)) },
    uGen: { value: new THREE.Vector4() },
    uGenD: { value: new THREE.Vector2(0, 1) },
    uLens: { value: new THREE.Vector2(1, 1) }
  }
}
/**
 * Where a lot of light arrives at once there is a flash first; and when it runs down a street, patch after patch, the flash runs ahead of it. It is found by looking at what has just begun to soak in, so it is the same in the race and in the flip-book.
 * out: x z and how bright. It goes past every place once, and does not flicker on the way.
 */
function spark(stamps, out) {
  let a = null,
    b = null
  for (const s of stamps)
    if (s.T < 1 || s.r > 23) {
      a = b
      b = s
    }
  if (!b || b.t > 0.5) return out.set(0, 0, 0)
  const u = a && a.t - b.t < 0.4 && Math.hypot(a.x - b.x, a.z - b.z) < 40 ? Math.min(1, b.t / 0.13) : 1,
    from = u < 1 ? a : b
  return out.set(from.x + (b.x - from.x) * u, from.z + (b.z - from.z) * u, Math.min(1, (0.5 - b.t) / 0.34))
}
/** Before every picture: where the reader stands and which way is up, for the mirror in the road; and where the car is, which is where the current comes from. */
export function frame(page, camera) {
  const U = page.u,
    e = camera.matrixWorld.elements
  U.uUp.value.set(e[1], e[5], e[9])
  U.uFrom.value.copy(camera.matrixWorld)
  U.uLens.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
  spark(page.spreading || page.stamps, U.uSpark.value) // (in the flip-book, what was spreading then)
  U.uGen.value.copy(U.uBeam.value)
  U.uGenD.value.set(U.uBeamD.value.x, U.uBeamD.value.y)
  // the picture you keep shows what you have lit, and nobody else
  if (page.wide) U.uSurge.value = U.uSpark.value.z = 0
}

export const head = /* glsl */ `
uniform vec4 uMeter[${BLOCKS}], uBlock[${BLOCKS}];
uniform vec4 uGen; // where the generator is (x y z, 1 if there is one)
uniform vec2 uGenD; // and which way it points
uniform vec3 uDye[8], uUp;
uniform mat4 uFrom;
uniform vec2 uLens;
uniform vec3 uSpark;
uniform float uBeat, uSurge, uStutter;
float dice(float n) {
  return fract(sin(n * 78.233 + .5) * 43758.5453);
}
/** The flash that runs ahead of the light: how much of it is here. Never close to the car, where it would fill the picture. */ float flash(vec2 p) {
  vec2 d = p - uSpark.xy;
  return uSpark.z * exp(-dot(d, d) * .007) * smoothstep(12., 34., distance(p, uGen.xz));
}
/** The current at a place on the road, 0 dead to 1.35 live. uSurge: for a moment everybody has some. */ float volts(vec2 p) {
  return max(paintAt(p), uSurge) * 1.35 + flash(p);
}
/** The current at height y of block b. A building hangs on a stretch of road, and the light climbs it as far as somebody has drifted along that stretch. */ float feed(int b, float y) {
  if (b >= ${OWN}) return 1.35;
  vec4 m = uMeter[b], k = uBlock[b];
  return volts(mix(m.xy, m.zw, clamp((y - k.x) * k.y, 0., 1.)));
}
/** Is somebody at the switch? Contacts only stutter while the car is near, or the edge of every lit place would flicker for ever. */ float busy(vec2 p) {
  return uGen.w * smoothstep(85., 40., distance(p, uGen.xz));
}
/** A contact: nothing, a few stutters, light, and for the first moment more light than it was made for. need: how much current this one wants, id: whose it is. */ float lit(float soak, float need, float id, float at) {
  float k = (soak - need) * 4.5;
  if (k <= 0.) return 0.;
  float rush = 1. + .75 * at * smoothstep(1.6, .3, k);
  if (k >= 1. || at < .02) return smoothstep(0., .25, k) * rush;
  return step(dice(floor(uTime * uStutter * 21. + id * 40.) * .731 + id * 19.), k * .85 + .12) * rush; // (where nothing may flicker it closes once, and stays)
}
/** The car's lights at a place. x: how brightly gel ink flares up in them, strongest close by and gone after sixty metres. y: what a reflector there sends back, which carries much farther and also to the side. */ vec2 beams(vec3 at) {
  if (uGen.w < .5) return vec2(0.);
  vec3 b = at - uGen.xyz;
  float f = dot(b.xz, uGenD), l = abs(dot(b.xz, vec2(uGenD.y, -uGenD.x))), h = max(b.y - 1.2, -b.y * .6), g = f / 34.;
  float cone = smoothstep(-2., 9., f) * smoothstep(6. + f * .80, 2.4 + f * .30, l) * smoothstep(4.5 + f * .42, 1.2 + f * .20, h);
  float wide = smoothstep(-1., 6., f) * smoothstep(11. + f * 1.05, 5. + f * .5, l) * smoothstep(7. + f * .3, 2.5 + f * .15, h);
  // under street lamps nobody notices headlights
  cone *= (.45 + .55 * smoothstep(4., 18., f)) * (1. - .8 * min(volts(at.xz), 1.));
  return vec2(cone / (1. + g * g) * smoothstep(82., 50., f), wide * smoothstep(210., 100., f));
}
`
/** Bending along a curve: p.xz are metres off its middle, p.y how far along. v: a direction that is to turn with it. */
export const vertex = /* glsl */ `
uniform vec4 uArm[${ARMS * 9}];
void bend(int arm, vec4 o0, inout vec3 p, inout vec3 v) {
  vec3 q = p - vec3(o0.x, o0.z, o0.y);
  float k = clamp(q.y / 60., 0., .9999) * 6., f = fract(k), g = 1. - f;
  int i = arm * 9 + int(k);
  vec3 a = uArm[i].xyz, b = uArm[i + 1].xyz, c = uArm[i + 2].xyz, d = uArm[i + 3].xyz;
  vec3 at = (a * g * g * g + b * (3. * f * f * f - 6. * f * f + 4.) + c * (-3. * f * f * f + 3. * f * f + 3. * f + 1.) + d * f * f * f) / 6.;
  vec3 T = normalize(-a * g * g + b * (3. * f * f - 4. * f) + c * (-3. * f * f + 2. * f + 1.) + d * f * f + 1e-4);
  // the suckers look away from where the arm comes from, and down where it lies
  vec3 out1 = uArm[arm * 9 + 8].xyz - uArm[arm * 9].xyz, side = normalize(vec3(-out1.z, 0., out1.x) + vec3(1e-3, 0., 0.));
  vec3 back = normalize(cross(side, T));
  side = cross(T, back);
  p = at + side * q.x + back * q.z;
  v = side * v.x + T * v.y + back * v.z;
}
`
export const fillVertex = /* glsl */ `
  {
    int arm = int(aCtr.w + .5) - ${SKINNED};
    if (arm >= 0 && arm < ${ARMS}) bend(arm, o0, p, n);
  }
`
export const lineVertex = /* glsl */ `
{
  int arm = int(aX.w + .5) - ${SKINNED};
  if (arm >= 0 && arm < ${ARMS}) {
    vec3 v = vec3(0., 1., 0.);
    bend(arm, o0, A, v);
    bend(arm, o0, B, v);
  }
}
`
export const hatch = /* glsl */ `
/** Where in the world the thing at this pixel is. */ vec3 here() {
  float z = 1. / gl_FragCoord.w;
  return (uFrom * vec4((gl_FragCoord.xy / uRes * 2. - 1.) / uLens * z, -z, 1.)).xyz;
}
/** Filled in by hand: a pen that went to and fro, and left a little black between its lines. */ float scrawl(vec2 uv, float seed) {
  return .42 + .40 * ruled(uv, 1.12 + seed * .5, 5.5, 2.5, 1.2, .5) + .26 * texture(uNoise, uv * .23 + seed).r;
}
`
// ---- pen strokes. Plain ones (color 0) are grey, and take the dye of their pen (kind 1 to 7, 0 is warm white) when the current comes. Coloured ones are neon tubes.
// How brightly a stroke shines is settled at its two ends and travels in the number that is its rank elsewhere, in thousandths. Strokes that other parts of the game draw bring a 1 there: dark.
export const lineWidth = /* glsl */ `
{
  int bk = int(aX.w + .5), act = kc & 7;
  vec3 here = mix(aA, aB, t);
  float have = bk > 0 ? feed(bk, here.y) : max(volts(here.xz), id > 0 ? volts(mix(here.xz, o0.xy, .7)) : 0.) - clamp((here.y - base) * .02, 0., .25);
  float on = lit(have, .10 + .62 * r.z, r.w, busy(bk > 0 && bk < ${BLOCKS} ? uMeter[bk].xy : here.xz)) * (1. + 1.2 * flash(here.xz));
  if (kc > 7) {
    if (act == ${BLINK}) on *= step(fract(uTime * .8667), .5);
    else if (act == ${WINK}) on *= step(.5, fract(uTime * .8667));
    else if (act == ${RUN} || act == ${VAPOUR}) on *= .25 + .75 * smoothstep(.0, .12, fract(r.w * 3. - uTime * 1.3)) * smoothstep(.62, .5, fract(r.w * 3. - uTime * 1.3));
    else if (act == ${FAIL}) on *= uStutter < .5 ? .5 : mix(1., step(.35, dice(floor(uTime * 17.) * .37 + r.w)), step(.55, dice(floor(uTime * .7) * 1.7 + r.w * 3.))); // (where nothing may flicker it is only tired)
    else if (act == ${BREATHE}) on *= .62 + .38 * sin(uTime * 1.9);
    else if (act == ${GLINT}) on = max(on, beams(mix(A, B, t)).y * 1.05);
    on *= .93 + .12 * uBeat;
    // room for the glow round the tube; from far away a tube is thinner than any pen, so it is dimmer instead
    on *= mix(1., .30, smoothstep(30., 190., dist / max(1., w * .55)));
    px = (px * .8 + .4 * uPx) * mix(4.2, 2.6, smoothstep(20., 110., dist));
  }
  if (br) on *= 1. - .75 * smoothstep(3., 9., gAge);
  rank = int(on * 1000.);
}
`
export const line = /* glsl */ `
  a = smoothstep(w + .7, w - .5, d) * (.80 + .28 * n.r);
`
/** The strokes of a rival, in the headlights: see rival below. */
export const rivalLine = 'strength *= 1. - .5 * beams(mix(A, B, t)).x;'
export const lineEnd = /* glsl */ `
float on = vK.y * .001, dark = 1. - smoothstep(.0, .16, on);
if (c > 0) { // a tube
  float wc = w * .27, core = smoothstep(wc + .7, wc - .5, d), halo = exp(-3.4 * d * d / (w * w)) * smoothstep(w, w * .7, d);
  vec3 dye = uDye[c & 7];
  if ((vKind & 7) == ${VAPOUR}) dark = 0.;
  o = vec4((mix(dye, vec3(1.), .55) * core + dye * halo * .40) * on * vL.w, core * .62 * dark * vL.w);
} else {
  vec3 dye = (vKind & 7) == 0 ? vec3(.92, .88, .96) : uDye[vKind & 7];
  o = vec4(dye * a * on * .85, a * (.45 + .55 * dark));
}
`
/**
 * The rivals are pencil drawings on every sheet, and here white pencil would count as light. So: black paper, shaded where the light comes from, and in their own colour as soon as the street has power.
 * In the headlights half of the glare has to do for them, lines and all, or there would be no drawing left.
 */
export const rival = /* glsl */ `
  {
    float lit = 1. - clamp(tone, 0., 1.), live = smoothstep(.12, .85, vM.x), beam = beams(vAt).x, st = ruled(uv, .7854, uHatch.x, uHatch.y * (.5 + lit * .8), 1., 0.) * smoothstep(.25, .75, lit);
    o = vec4(pig * (.03 + live * (.05 + .17 * lit) + st * (.05 + .22 * live) + beam * (.05 + .12 * lit + .10 * st)), st * .34 * (1. - .6 * live) * (1. - .55 * beam));
    o = mix(o, vec4(uHaze, 0.), vM.w * .9);
  }
`
// ---- paper
export const fillVertexEnd = /* glsl */ `
{
  int bk = int(aCtr.w + .5);
  vM.x = bk > 0 ? feed(bk, position.y) : max(vM.x, uSurge * 1.3);
  vM.y = mat + 32. * float(bk);
  if (bk >= ${SKINNED}) {
    vS = dot(normalize(n), normalize(cameraPosition - p)); // skin shines where it turns away from you
    if (torn(p)) gl_Position = vec4(2., 2., 2., 1.);
  }
  if (mat > 10.5 && mat < 12.5) { // walls of windows and screens are flat and do not need their normal: here it says where on the wall we are, and how big it is
    vec3 q = -aCtr.xyz * .005;
    vec2 h = normalize(vec2(aN.z, -aN.x) + 1e-5);
    vN = vec3(dot(q.xz, h), q.y, abs(q.y));
    vS = abs(dot(q.xz, h));
  }
}
`
export const fill = /* glsl */ `
in vec3 vW, vN;
in vec4 vC, vM;
in float vS;
out vec4 o;
/**
 * A whole wall of windows on one piece of paper. Its four bytes of colour say what to draw: half its width (32 m is 1), which dyes its curtains have, how much it leans, which kind of house.
 * Each row asks for its own share of the current, so they fill from the bottom up. L: where on the wall, up: half its height, y0: height of its foot, id: which house.
 */ void facade(vec2 L, float up, vec4 say, float id, int bk, float y0, float at, inout vec3 light, inout float ink) {
  vec2 H = vec2(say.r * 32., up);
  L.x -= (say.b - .50196) * .5 * L.y;
  // what is the same all over the wall comes here through the interpolator, which is not quite exact: round it, or every hash made of it turns to snow
  float kind = floor(say.a * 7.97), sd = floor(id * 4096. + .5) * .0151 + floor(say.g * 255. + .5) * .051;
  vec2 pitch = kind < 1. ? vec2(2.7, 3.3) : kind < 2. ? vec2(7.5, 3.1) : kind < 3. ? vec2(4.4, 3.4) : kind < 4. ? vec2(2.1, 5.2) : kind < 5. ? vec2(1.7, 2.5) : kind < 6. ? vec2(3.4, 3.8) : vec2(5.6, 6.5);
  vec2 size = kind < 1. ? vec2(.60, .56) : kind < 2. ? vec2(.90, .46) : kind < 3. ? vec2(.72, .60) : kind < 4. ? vec2(.52, .78) : kind < 5. ? vec2(.62, .56) : kind < 6. ? vec2(.88, .86) : vec2(.5, .42);
  vec2 N = max(vec2(1.), floor(2. * H / pitch + .0137)), g = (L + H) / (2. * H) * N, px = max(fwidth(g), 1e-4);
  g += (texture(uNoise, vec2(L.y * .043 + sd, L.x * .037)).ra - .5) * .16 * min(vec2(1.), .02 / px + .3);
  vec2 c = floor(g), f = g - c;
  float r = dice(c.x * 7.13 + c.y * 31.7 + sd), r2 = dice(r * 91.3 + 3.1), far = smoothstep(.22, .55, max(px.x, px.y));
  vec2 e = abs(f - .5) - size * .5 * (1. - .10 * r2);
  float in1 = smoothstep(.7, -.7, e.x / px.x) * smoothstep(.7, -.7, e.y / px.y), y = y0 + 2. * H.y * (c.y + .5) / N.y, soak = feed(bk, y);
  float on = lit(soak, .10 + .55 * r2, r, at) * step(.32, r), cover = size.x * size.y * .62;
  vec3 pig = uDye[int(say.g * 7.99)], warm = mix(vec3(1., .64, .22), vec3(1., .85, .52), r2), tone = r < .62 ? warm : r < .78 ? pig : r < .90 ? uDye[int(uBlock[bk].z)] : vec3(.72, .90, 1.);
  float blind = step(.55, dice(r * 17.)) * smoothstep(-.02, .02, f.y - .5 - (r2 - .5) * size.y), fill1 = (far > .98 || in1 * on < .004 ? .8 : mix(scrawl(L, r), .8, far)) * (1. - .55 * blind) * (.38 + .5 * r2);
  // from far away a house is only so much light
  light += mix(tone * fill1 * in1 * on, mix(warm, pig, .3) * cover * smoothstep(.2, .7, soak) * .55, far);
  float frame1 = smoothstep(1.5 * uPx, .3, max(abs(e.x) / px.x, step(0., e.y) * 1e3)) + smoothstep(1.5 * uPx, .3, max(abs(e.y) / px.y, step(0., e.x) * 1e3));
  ink = max(ink, min(frame1, 1.) * .60 * (1. - far) * (.45 + .55 * r2) * (1. - on * .4));
  if (kind > .5 && kind < 2.5) ink = max(ink, smoothstep(1.3 * uPx, .2, abs(f.y - .06) / px.y) * .4 * (1. - far));
}
/** A screen as big as a house. what: 0 bars that jump, 1 a wave, 2 rings, 3 stripes that slide, 4 snow. L: -1..1 across and up. */ vec3 film(vec2 L, float what, vec3 dye, vec3 other) {
  float t = uTime, a = 0., b = 0.;
  if (what < .5) {
    float i = floor((L.x + 1.) * 7.), h = .25 + .65 * abs(sin(t * (1.7 + dice(i) * 2.3) + i * 1.9));
    a = step(abs(fract((L.x + 1.) * 7.) - .5), .36) * step((L.y + 1.) * .5, h) * step(.2, fract((L.y + 1.) * 9.));
    b = a * step(.62, (L.y + 1.) * .5);
  } else if (what < 1.5) {
    float w = .45 * sin(L.x * 5. + t * 3.) * sin(L.x * 2.3 - t * 1.3), d = abs(L.y - w);
    a = smoothstep(.11, .05, d);
    b = smoothstep(.0, -.3, L.y - w) * .45;
  } else if (what < 2.5) {
    float r = length(L * vec2(1., .9)), q = fract(r * 2.2 - t * .55);
    a = smoothstep(.08, .14, q) * smoothstep(.52, .46, q);
    b = step(r, .16);
  } else if (what < 3.5) {
    float q = fract((L.x + L.y) * 1.6 - t * .5);
    a = step(q, .5);
    b = step(.5, q) * .8;
  } else {
    float r = dice(dot(floor(L * vec2(26., 20.)), vec2(1.7, 9.1)) + floor(t * 11.));
    a = step(.55, r) * .7;
  }
  return dye * a + other * b;
}
void main() {
  float code = floor(vM.y + .5), mat = mod(code, 32.), id = floor(vM.z * 4096. + .5) / 4096., fog = vM.w, soak = vM.x, ink = 0.;
  int bk = int((code + .5) / 32.);
  vec3 gn = normalize(cross(dFdx(vW), dFdy(vW)) + 1e-9), n = mat > 10.5 && mat < 12.5 ? gn : normalize(vN), pig = vC.rgb, light = vec3(0.);
  if (!gl_FrontFacing) n = -n;
  vec2 uv;
  if (abs(gn.y) > .72) uv = vW.xz;
  else {
    vec2 h = normalize(vec2(gn.z, -gn.x) + 1e-5);
    uv = vec2(dot(vW.xz, h), vW.y);
  }
  float moon = dot(n, uSun), shade = (vC.a - .5) * 2., live = smoothstep(.12, .85, soak);
  float at = busy(bk > 0 && bk < ${BLOCKS} ? uMeter[bk].xy : vW.xz);
  // the street lights the walls from below, the moon from above; both are laid on in strokes
  float low = exp(-max(vW.y, 0.) * .09), strokes = ruled(uv, .82 + (id - .5) * 1.9, 8., 1.1, .55, .1);
  vec3 wash = bk > 0 && bk < ${BLOCKS} ? mix(uDye[int(uBlock[bk].z)], uDye[int(uBlock[bk].w)], smoothstep(.35, .65, texture(uNoise, uv * .013 + id).a)) : vec3(.55, .45, .9);
  light = live * (pig * (.05 + .08 * max(moon, 0.) + .17 * low) + wash * low * .13) * (.35 + 1.05 * strokes) * (1. - .5 * clamp(shade, 0., 1.));
  ink = strokes * smoothstep(.15, .95, moon - shade) * .24 * (1. - live * .85);
  if (mat > 10.5 && mat < 11.5) {
    pig = vec3(.34, .32, .52);
    light = live * (pig * (.05 + .08 * max(moon, 0.) + .17 * low) + wash * low * .13) * (.35 + 1.05 * strokes);
    if (bk > 0) facade(vN.xy, vN.z, vC, id, bk, vW.y - vN.y - vN.z, at, light, ink);
  }
  if (mat > 11.5 && mat < 12.5) {
    vec2 L = vN.xy / max(vec2(vS, vN.z), 1e-3), pw = abs(vec2(dFdx(L.x), dFdy(L.y))) + 1e-4;
    float on = lit(soak, .3, id, at), line1 = .72 + .28 * smoothstep(.2, .4, abs(fract(vN.y * 3.) - .5));
    light = film(L, floor(shade * .5 * 8. + 4.02), pig, uDye[int(uBlock[max(bk, 1)].w)]) * on * line1 * .85 + pig * .06 * on;
    ink *= 1. - on;
  }
  if (mat > .5 && mat < 1.5) { // a window
    float on = lit(soak, .14 + .5 * id, id, at);
    light = pig * scrawl(uv, id) * .78 * on;
    ink = strokes * .16 * (1. - on);
  } else if (mat > 1.5 && mat < 2.5) {
    ink = squiggle(uv, 6., .7, .55) * .45;
    light += pig * live * ink * .4;
  } else if (mat > 3.5 && mat < 4.5) { // cloth lets light through
    light += pig * live * (.10 + .30 * strokes) * (.5 + .5 * low);
  } else if (mat > 4.5 && mat < 5.5) { // a lamp
    float on = lit(soak, .10 + .3 * id, id, at);
    light = mix(pig, vec3(1.), .30 * on) * on;
    ink = strokes * .22 * (1. - on);
  } else if (mat > 7.5 && mat < 8.5) { // a sign with its light behind it
    float on = lit(soak, .12 + .4 * id, id, at);
    light = pig * scrawl(uv, id) * .85 * on;
    ink = strokes * .12 * (1. - on);
  } else if (mat > 12.5 && mat < 13.5) { // paper with a candle in it: needs nobody's current
    float glow = .50 + .42 * abs(dot(n, normalize(cameraPosition - vW)));
    light = pig * glow * scrawl(uv, id);
    ink = 0.;
  } else if (mat > 13.5 && mat < 14.5) { // a tube you could put your arm round
    float on = lit(soak, .15 + .5 * id, id, at), core = pow(abs(dot(n, normalize(cameraPosition - vW))), 2.);
    light = mix(pig, vec3(1.), core * .6) * (.45 + .6 * core) * on;
    ink = (1. - on) * .30;
  } else if (mat > 14.5) { // skin, lit from inside: drawn round and round with a pen, bright where it turns away, and waves of light run along it
    float turned = 1. - clamp(vS, 0., 1.), rings = ruled(uv, 0., 7., 1.35, .5, .3), spot = smoothstep(.55, .62, texture(uNoise, uv * .061 + id).r), wave = pow(.5 + .5 * sin(vW.y * .36 - uTime * 2.4), 5.);
    vec3 hot = mix(pig, uDye[2], .35);
    light = pig * (.06 + rings * (.14 + .42 * turned + .5 * wave) + .08 * spot) + hot * (smoothstep(.55, 1., turned) * .62 + wave * (.10 + .45 * spot));
    ink = 0.;
  }
  light = mix(light, uHaze, fog * .9);
  o = vec4(light, clamp(ink * (1. - fog * .85), 0., 1.));
}
`
// ---- what lies on the ground
const FLOOR = /* glsl */ `
/** The light the car throws on the wet road, pulled out into streaks, and the glow it carries underneath. p: across and along, speck: how much a grain in the asphalt glitters */ vec3 lamps(vec3 at, vec2 p, vec2 beam, float speck) {
  if (uGen.w < .5) return vec3(0.);
  vec3 b = at - uGen.xyz;
  if (abs(b.y) > 4.) return vec3(0.);
  float f = dot(b.xz, uGenD), l = abs(dot(b.xz, vec2(uGenD.y, -uGenD.x)));
  vec2 q = vec2(max(l - .9, 0.), max(abs(f + 1.9) - 1.9, 0.));
  vec3 c = uDye[2] * exp(-dot(q, q) * .9) * .30;
  float lod = log2(max(max(fwidth(p.x) * 84., fwidth(p.y) * 5.4), 1.)); // asked for out here, where neighbours are still together
  if (beam.x < .004) return c;
  float two = exp(-pow((l - .7 - f * .03) / (.45 + f * .12), 2.)), streak = .35 + .9 * textureLod(uNoise, p * vec2(.33, .021), lod).r * textureLod(uNoise, p * vec2(.9, .07) + .4, lod + 1.5).r * 1.6;
  return c + vec3(1., .93, .76) * beam.x * (.075 + .55 * two * streak + .42 * smoothstep(.86, .97, speck));
}
`
export const ground = /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
${FLOOR}void main() {
  vec2 uv = vW.xz;
  float soak = volts(uv), near = 1. - vG.w, sh = shadeAt(uv);
  vec4 a = texture(uNoise, uv * .023), b = texture(uNoise, uv * .17);
  vec2 beam = beams(vW);
  float edge = a.r * .5 + b.r * .5, live = smoothstep(edge * .7, edge * .7 + .28, soak), rim = live * (1. - live) * 4.;
  vec3 light = lamps(vW, uv, beam, texture(uNoise, uv * .83).g);
  light += vC * live * (.10 + .10 * b.g) + uDye[2] * rim * .16;
  float ink = 0., land = 1. - smoothstep(.35, .6, vWat);
  vec2 g = uv / 1.6;
  g.x += floor(g.y) * .5;
  float slabs = max(grid(g.x, .5), grid(g.y, .5)) * smoothstep(.40, .62, a.r) * near;
  ink = slabs * (.16 + .4 * beam.x);
  light += vC * slabs * live * .5;
  if (land < .99) { // the canal: a few long lines, the rest is what it mirrors
    vec2 q = uv + vec2(uTime * .25, sin(uTime * .3) * .5);
    float w1 = texture(uNoise, q * vec2(.012, .05)).r, w2 = texture(uNoise, q * vec2(.03, .12) + .4).r, wv = w1 * .6 + w2 * .4, l = abs(fract(wv * 9.) - .5), fw = fwidth(wv * 9.) + 1e-4;
    float ln = smoothstep(1.4 * uPx, .3, l / fw) * smoothstep(.5, .75, w2) * smoothstep(.5, .15, fw);
    ink = mix(ink, ln * .22 * near, 1. - land);
    light = mix(light, vC * (.05 + .10 * live + ln * live * .5), 1. - land);
  }
  light *= 1. - sh * .25;
  light = mix(light, uHaze, vG.w * .9);
  float rl = drawnAt(uv);
  o = vec4(light * rl, ink * rl);
}
`
export const road = /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
uniform vec4 uRoad;
const int NEAR[6] = int[6](2, 6, 7, 2, 4, 1), AWAY[6] = int[6](1, 2, 1, 6, 6, 3);
/** The two colours the wet road takes here. They change every ninety metres. */ void district(float s, out vec3 a, out vec3 b) {
  float k = s / 90., f = smoothstep(.72, 1., fract(k));
  int i = int(floor(k)) % 6, j = (i + 1) % 6;
  a = mix(uDye[NEAR[i]], uDye[NEAR[j]], f);
  b = mix(uDye[AWAY[i]], uDye[AWAY[j]], f);
}
/** A painted line where v is 0, w: how much v changes from one pixel to the next. It is never thinner than a pen, so it can be followed as far as the road can be seen. */ float far1(float v, float w, float wpx) {
  return smoothstep(wpx * uPx + .7, wpx * uPx - .5, abs(v) / w) * smoothstep(2.4, .6, w);
}
${FLOOR}void main() {
  vec2 uv = vW.xz;
  float s = vR.x, d = vR.y, w = vR.z, near = 1. - vF, jn = vK.z, fd = fwidth(d) + 1e-5, speck = texture(uNoise, uv * .83).g;
  if (abs(jn) < 2.) jn += (textureLod(uNoise, vec2(d * .031, .13), 0.).r - .5) * 1.4;
  int k = int((jn < 0. ? vK.x : vK.y) + .5);
  vec4 a = texture(uNoise, vec2(s, d) * .031), c = texture(uNoise, vec2(s, d) * .19);
  vec2 beam = beams(vW);
  float soak = volts(uv), edge = a.r * .55 + c.r * .45, live = smoothstep(edge * .72, edge * .72 + .24, soak), rim = live * (1. - live) * 4.;
  vec3 pig = uSurf[k], light = lamps(vW, vec2(d, s), beam, speck), left, right;
  district(max(s, 0.), left, right);
  float ink = 0.;
  // wet asphalt under a lit street: pools of two colours, drawn in dashes that lie across the way you look
  float pool = texture(uNoise, vec2(s * .0045, d * .012 + .2)).a, dash = ruled(vec2(s, d * .55), 1.5708, 7., 1.6, .22, .35);
  vec3 dye = mix(left, right, smoothstep(.35, .65, pool + d / w * .5));
  light += live * (pig * (.11 + .08 * c.g) + dye * (.05 + .34 * dash * smoothstep(.15, .7, a.a)) * (.94 + .14 * uBeat));
  light += mix(left, vec3(1.), .25) * rim * (.10 + .35 * smoothstep(.5, .9, c.b));
  float hot = flash(uv);
  light += mix(right, vec3(1., .97, .90), .7) * hot * hot * (.12 + .50 * dash);
  ink += smoothstep(.93, .985, speck) * .25 * near * (1. - live);
  if (k == 1 || k == 8) { // setts and tiles
    float r = k == 1 ? .62 : 1.1, v = s / r, row = floor(v), x = d / (k == 1 ? .55 : 1.1) + (k == 1 ? dice(row) : 0.), m = smoothstep(.30, .55, a.r * .7 + .3 * c.r), t = max(grid(v, .5), grid(x, .5)) * m;
    ink = max(ink, t * (.20 + .4 * beam.x));
    light += pig * t * live * .5;
  }
  // edges: two lines each side, one of them restless, and a cat's eye every six metres
  float e = w * .5 - .30, wob = 0., mark = 0., off = min(abs(d), abs(abs(d) - e)), fs = fwidth(s), lod = log2(max(fs * 4., 1.));
  if (off < .8 + 4. * fd) wob = (textureLod(uNoise, vec2(s * .013, .3), lod).r - .5) * .22;
  if (abs(abs(d) - e) < .8 + 4. * fd) {
    float wob2 = (textureLod(uNoise, vec2(s * .019, .7), lod).r - .5) * .4, l2 = smoothstep(.6 * uPx + .7, .6 * uPx - .5, abs(abs(d) + wob2 - e + .30) / fd) * smoothstep(.42, .12, fd);
    mark = max(far1(abs(d) + wob * sign(d) - e, fd, 1.7), l2 * .6 * smoothstep(.35, .55, textureLod(uNoise, vec2(s * .017, .5 + sign(d) * .2), lod).r)) * uRoad.x;
  }
  ink = max(ink, mark * .9 * (1. - live * .7));
  light += (d > 0. ? left : right) * mark * live * .95 + vec3(.95, .93, .86) * mark * (beam.y * .85 * (1. - live) + 1.3 * hot);
  float eye = smoothstep(.16, .10, length(vec2(fract(s / 6.) * 6. - 3., abs(d) - e + .75))) * smoothstep(.3, .1, fs);
  light += mix(vec3(1., .93, .75), d > 0. ? left : right, .35) * eye * (.22 + 1.3 * beam.y);
  float y = fract(s / 9.) * 9., dl = max(smoothstep(.10 + fd, .10 - fd * .5, abs(d + wob * .5)), far1(d + wob * .5, fd, 1.1)) * smoothstep(0., .15, y) * smoothstep(4.2, 4., y) * uRoad.y;
  ink = max(ink, dl * .5 * (1. - live));
  light += uDye[3] * dl * live * .9 + vec3(1., .92, .66) * dl * beam.y * .85 * (1. - live);
  if (abs(vK.z) < 30.) ink = max(ink, tick(jn, 0., 1.) * .5);
  light = mix(light, uHaze, vF * .9);
  float rl = drawnAt(uv);
  o = vec4(light * rl, clamp(ink * near, 0., 1.) * rl);
}
`
export const sky = /* glsl */ `
in vec3 vD;
in vec2 vP;
out vec4 o;
uniform vec3 uSkyTop, uSkyLow, uCloud;
uniform float uSkySoak, uDisc;
uniform vec4 uRidge[5], uRidgeDir;
uniform vec3 uRidgeCol[5];
void main() {
  vec3 d = normalize(vD);
  float az = atan(d.x, d.z) / 6.2831853, el = d.y, ink = 0., on = max(smoothstep(.1, 1., uSkySoak), uSurge * .9);
  vec4 a = texture(uNoise, vec2(az * 3., el * 1.1 + .1)), b = texture(uNoise, vec2(az * 9., el * 3.3 + .4));
  // the more of the city is lit, the brighter the air over it, and the fewer stars
  vec3 light = uHaze * smoothstep(.32, -.02, el) + mix(uSkyLow, uSkyTop, smoothstep(.0, .45, el)) * on * smoothstep(.62, .0, el + (a.r - .5) * .12) * .55;
  float band = exp(-pow((el - .42 - .25 * sin(az * 6.2831853 + .8)) * 5., 2.));
  for (int i = 0; i < 2; i++) {
    float K = i == 0 ? 46. : 90.;
    vec2 g = vec2(az * K * 2., asin(clamp(el, -1., 1.)) * K * .32), q = floor(g), f = fract(g) - .5;
    float h = fract(sin(dot(q, vec2(12.9, 78.2)) + float(i) * 7.) * 4375.5), h2 = fract(h * 91.7), h3 = fract(h * 317.3);
    f -= (vec2(h2, h3) - .5) * .7;
    vec2 pw = fwidth(g) + 1e-5, p = f / pw;
    float r = (i == 0 ? 1.5 + 1.3 * h3 : .9 + .5 * h3) * uPx, there = step(h, (i == 0 ? .16 : .22) + band * .5), dot1 = smoothstep(r + .6, r - .6, length(p));
    float ray = i == 0 ? step(.72, h3) * max(smoothstep(1., .2, abs(p.x)) * smoothstep(r * 4., 0., abs(p.y)), smoothstep(1., .2, abs(p.y)) * smoothstep(r * 4., 0., abs(p.x))) : 0.;
    light += mix(vec3(.75, .85, 1.), vec3(1., .88, .7), h2) * max(dot1, ray * .7) * there * (.35 + .65 * h2) * smoothstep(-.02, .12, el) * (1. - on * .85) * (.8 + .2 * sin(uTime * (1. + 3. * h2) + h * 40.)) * .9;
  }
  light += vec3(.10, .11, .20) * band * a.r * smoothstep(.0, .2, el) * (1. - on) * .5;
  // a moon as thin as a nail
  vec3 md = normalize(vec3(uSun.x, .42, uSun.z));
  vec3 mx = normalize(cross(vec3(0., 1., 0.), md)), my = cross(md, mx);
  vec2 m = vec2(dot(d, mx), dot(d, my)) / .060;
  if (dot(d, md) > 0. && dot(m, m) < 9.) {
    float r1 = length(m), r2 = length(m - vec2(.42, .24)), fw = fwidth(r1) + 1e-4;
    float body = smoothstep(1. + fw, 1. - fw, r1) * smoothstep(.92 - fw, .92 + fw, r2);
    light += vec3(1., .96, .82) * body * .95;
    ink = max(ink, smoothstep(1.4 * uPx * fw, .3 * fw, abs(r1 - 1.)) * .4);
  }
  // the rest of the city, three rows deep: only roofs against the sky, until the light reaches it
  for (int i = 0; i < 3; i++) {
    float K = i == 0 ? 74. : i == 1 ? 52. : 38., u = az * K + float(i) * 9.3, w = texture(uNoise, vec2(floor(u) * .137, float(i) * .31)).r;
    float split = step(.35 + .3 * w, fract(u)), cell = floor(u) * 2. + split, h = dice(cell * 3.7 + float(i) * 17.), top = (i == 0 ? .10 : i == 1 ? .06 : .035) + (i == 0 ? .17 : i == 1 ? .11 : .075) * h * h;
    float e = el - top, fw = fwidth(el) + 1e-5, in1 = smoothstep(fw, -fw, e);
    if (in1 <= 0.) continue;
    vec2 g = vec2((az * K * 7.), el * (i == 0 ? 150. : i == 1 ? 190. : 230.)), q = floor(g), f = fract(g), pw = fwidth(g);
    float r = dice(dot(q, vec2(1.7, 9.3)) + float(i)), far = smoothstep(.4, .9, max(pw.x, pw.y));
    float pane = step(.28, f.x) * step(.40, f.y), on1 = step(r, on * .62);
    vec3 base = uHaze * vec3(.80, .86, .70) * (.52 - .22 * float(i)) * (1. + 3. * on * smoothstep(.2, .0, el)), win = mix(vec3(1., .78, .42), uDye[1 + int(dice(cell) * 2.99)], step(.75, dice(r * 7.)));
    light = mix(light, base + win * mix(pane * on1, .42 * on * .62, far) * (.30 + .16 * float(i)) * step(el, top - .006), in1);
    ink = mix(ink, smoothstep(1.3 * uPx, .3, abs(e) / fw) * (.26 + .10 * float(i)), in1);
  }
  float rl = smoothstep(.0, 1., uReveal.z / 130. - b.r * .8);
  o = vec4(light * rl, ink * rl);
}
`
/** The outline of the car, so that it stands off the black: the same current that runs under it. */
export const hull = 'precision mediump float; out vec4 o; void main() { o = vec4(.10, .34, .42, .75); }'

// ---- the last step
/**
 * The soft half of the last step, worked out between the sheet and the page at half the size: light that runs into the paper, and what the wet road mirrors.
 * At full size it was the dearest thing on this sheet, and together with the rest so much to keep in mind that the cards changed into a lower gear. Both are written down as square roots: most of this sheet is dark, and that is where one would see steps.
 */
const SOFT = /* glsl */ `
layout(location = 0) out vec4 glow;
layout(location = 1) out vec4 wet;
uniform sampler2D uSheet, uDepth;
uniform vec4 uCam;
vec2 v;
// how often the mirror guesses, and how many looks at the sheet make one streak of light
#ifdef FINE
const int GUESSES = 5, LOOKS = 5;
#else
const int GUESSES = 3, LOOKS = 3;
#endif
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
vec3 ray(vec2 q) {
  return vec3((q * 2. - 1.) / uCam.zw, -1.);
}
float deep(vec2 q) {
  return lin(texture(uDepth, q).r);
}
vec3 seen(vec2 q, float lod, float flare) {
  vec4 s = textureLod(uSheet, q, lod);
  return s.rgb + s.a * (.10 + flare * vec3(.80, .74, .60));
}
/** The car stands on the road only in the last picture, so its mirror image is worked out: a dark body, two red lamps. R: the mirrored line of sight from place at, in the world. */ void self(vec3 at, vec3 R, inout vec3 c) {
  if (uGen.w < .5) return;
  vec3 b = at - uGen.xyz;
  if (dot(b, b) > 200.) return;
  mat2 T = mat2(uGenD.y, uGenD.x, -uGenD.x, uGenD.y); // to the car's own frame: x to its left, y ahead
  vec2 o = T * b.xz + vec2(0., 1.9), d = T * R.xz;
  // the box it would fill
  vec2 inv = 1. / (d + sign(d) * 1e-4 + 1e-5), t0 = (-vec2(.98, 2.25) - o) * inv, t1 = (vec2(.98, 2.25) - o) * inv, lo = min(t0, t1), hi = max(t0, t1);
  float near = max(max(lo.x, lo.y), 0.), far = min(hi.x, hi.y), h = R.y * near;
  float body = smoothstep(0., .25, far - near) * smoothstep(1.25, .95, h) * step(0., far);
  c = mix(c, vec3(.05, .015, .02) + uDye[2] * .05, body * .9);
  float t = max((-2.25 - o.y) * inv.y, 0.), x = abs(o.x + d.x * t), y = R.y * t;
  c += vec3(1., .10, .06) * smoothstep(.36, .12, abs(x - .68)) * exp(-pow((y - .62) * 2.6, 2.)) * step(0., d.y) * .85;
}
/** What a level wet place at P mirrors. There is only this one picture to look it up in, so: guess how far away the mirrored thing is, look how far the thing at that spot really is, and guess again. Walls stand upright, so two or three guesses are enough. */ vec3 mirror(vec3 P, vec3 N, float rough, vec3 W) {
  vec3 R = reflect(normalize(P), N), S = P;
  if (R.z > -.05) return vec3(0.);
  float z = -P.z, far = z * 3. + 40.;
  vec2 q = v;
  for (int i = 0; i < GUESSES; i++) {
    S = P + R * ((far - z) / -R.z);
    q = S.xy / -S.z * uCam.zw * .5 + .5;
    far = max(deep(clamp(q, .001, .999)), z + .4);
  }
  vec3 RW = mat3(uFrom) * R;
  float way = (far - z) / -R.z, flare = 0., blur = log2(1. + rough * way * uCam.w / far * uRes.y * .5);
#ifdef FINE
  flare = beams(W + RW * way).x;
#endif
  vec3 c = vec3(0.);
  // a rough road pulls every light out into a long streak towards you
  float len = (.012 + .10 * rough) * min(1., way / 30.) ;
  for (int i = 0; i < LOOKS; i++) {
    float t = (float(i) + .5) / float(LOOKS) - .5;
    vec2 k = q + vec2(0., t * 2. * len);
    c += seen(k, min(blur, 5.), flare) * smoothstep(1.02, .90, k.y) * step(0., k.y);
  }
  vec2 side = smoothstep(vec2(0.), vec2(.04), q) * smoothstep(vec2(1.), vec2(.96), q);
  c *= side.x / float(LOOKS);
  self(W, RW, c);
  return c;
}
void main() {
  vec2 px = 1. / uRes;
  v = (floor(gl_FragCoord.xy) * 2. + .5) * px; // always the same corner of its square: halfway between two points of the sheet the card would take now one and now the other
  // ---- light runs into the paper
  float L0 = log2(max(uPx, .5));
  vec3 g = textureLod(uSheet, v, 2. + L0).rgb * .22;
  for (int i = 0; i < 4; i++) {
    vec2 k = vec2(float(i & 1) * 2. - 1., float(i >> 1) * 2. - 1.);
    g += textureLod(uSheet, v + k * vec2(1., .6) * 38. * uPx * px, 5.6 + L0).rgb * .16 + textureLod(uSheet, v + k.yx * vec2(1., -.4) * 9. * uPx * px, 3.6 + L0).rgb * .11;
  }
  glow = vec4(sqrt(g / 1.3), 1.);
  // ---- the mirror
  wet = vec4(0.);
  float z = deep(v);
  if (z > 300.) return;
  vec2 e = px * max(1., uPx * 1.15);
  float a = deep(v + vec2(e.x, 0.)), b = deep(v - vec2(e.x, 0.)), c = deep(v + vec2(0., e.y)), d = deep(v - vec2(0., e.y));
  vec3 P = ray(v) * z, W = (uFrom * vec4(P, 1.)).xyz, dx = abs(a - z) < abs(z - b) ? ray(v + vec2(e.x, 0.)) * a - P : P - ray(v - vec2(e.x, 0.)) * b, dy = abs(c - z) < abs(z - d) ? ray(v + vec2(0., e.y)) * c - P : P - ray(v - vec2(0., e.y)) * d;
  vec3 n = normalize(cross(dx, dy));
  float level = smoothstep(.955, .985, dot(n, uUp));
  if (level > .0) {
    vec4 r1 = texture(uNoise, W.xz * .027), r2 = texture(uNoise, W.xz * .52);
    float puddle = smoothstep(.52, .60, r1.r * .84 + r2.a * .16), soak = min(volts(W.xz), 1.);
    vec2 tilt = (r2.ar - .5) * mix(.075, .020, puddle);
    if (z < 30.) { // the last drops, still falling: rings in the puddles
      vec2 g = W.xz / 1.3, q = floor(g), f = (fract(g) - .5) * 1.3;
      float h = dice(dot(q, vec2(7.1, 31.7))), age = fract(uTime * .55 + h * 9.), r = length(f - (vec2(dice(h * 5.), dice(h * 11.)) - .5) * .5), e = r - age * .62;
      tilt += f / max(r, .05) * sin(e * 42.) * exp(-e * e * 260.) * (1. - age) * step(.45, h) * puddle * .16 * smoothstep(30., 12., z);
    }
    vec3 N = normalize(vec3(tilt.x, 1., tilt.y) * mat3(uFrom)), D = normalize(P);
    float face = 1. - max(-dot(D, N), 0.), shine = (.16 + .84 * face * face * face) * mix(.62, 1.05, puddle) * (.75 + .55 * soak);
    vec3 m = mirror(P, N, mix(.075, .012, puddle), W);
    wet = vec4(sqrt(min(m * shine * level * smoothstep(300., 200., z) * .5, 1.)), 1.);
  }
}
`
export const page = /* glsl */ `
uniform sampler2D uGlow, uWet;
vec3 ray(vec2 q) {
  return vec3((q * 2. - 1.) / uCam.zw, -1.);
}
float deep(vec2 q) {
  return lin(texture(uDepth, q).r);
}
/** Rain. It falls everywhere, and can only be seen in front of something bright. p: pixels of the drawing. */ float rain(vec2 p, float lean, float size, float speed, float id) {
  p.x += p.y * lean;
  vec2 g = p / vec2(size * .34, size * 3.2);
  float col = floor(g.x), h = dice(col * 1.31 + id);
  g.y += uTime * speed * (.8 + .5 * h) + h * 17.;
  float row = floor(g.y), h2 = dice(row * 3.7 + col * 9.1 + id), x = abs(fract(g.x) - .2 - .6 * h2) * size * .34, y = fract(g.y);
  return smoothstep(1.1, .3, x) * step(h2, .34) * smoothstep(0., .1, y) * smoothstep(.62, .25, y);
}
void main() {
  vec2 px = 1. / uRes;
  vec4 nA = texture(uNoise, v * uRes / (300. * uPx)), nB = texture(uNoise, v * uRes / (74. * uPx) + uBoil * .37);
  float calm = 1. - uSpeed.w;
  vec4 s0 = textureLod(uSheet, v + (nB.ra - .5) * .9 * uPx * px * calm, 0.);
  float ink = s0.a;
  // ---- light runs into the paper, and lies on the wet road (SOFT)
  vec3 glow = texture(uGlow, v + .5 * px).rgb, wet = texture(uWet, v + .5 * px).rgb, light = s0.rgb + wet * wet * 2.;
  glow *= glow * 1.3;
  // ---- edges of whatever stands in front of something far
  vec2 e = px * max(1., uPx * 1.15);
  float z = deep(v), a = deep(v + vec2(e.x, 0.)), b = deep(v - vec2(e.x, 0.)), c = deep(v + vec2(0., e.y)), d = deep(v - vec2(0., e.y)), front = min(z, min(min(a, b), min(c, d)));
  float ed = max(abs(a + b - 2. * z), abs(c + d - 2. * z)) / z;
  float ol = smoothstep(.02, .085, ed) / (1. + max(0., front - 30.) * .022) * (1. - smoothstep(uFog.x * .6, uFog.y, front)) * smoothstep(.12, .36, nB.r + .12);
  ink = max(ink, ol * .62);
  // ---- the headlights: gel ink shines when light falls on it
  float flare = z < 90. ? beams((uFrom * vec4(ray(v) * z, 1.)).xyz).x : 0.;
  // ---- the margin nobody finished
  vec2 cc = abs(v * 2. - 1.);
  float asp = uRes.x / uRes.y, vg = smoothstep(.66, 1.08, max(cc.x, cc.y * (asp > 1. ? .96 : 1.02)) + (nA.r - .5) * .42 + (nB.r - .5) * .1) * uMix.w;
  light *= 1. - vg * .75;
  glow *= 1. - vg * .5;
  if (uSpeed.z > .001) {
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 23., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 9.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * rr / 23. * uRes.y, sp = smoothstep(1.3 * uPx, .2, f) * step(.62, h) * smoothstep(.22 + h * .3, .75, rr) * uSpeed.z;
    light += mix(vec3(.9), uDye[1 + int(h * 91.) % 2], .5) * sp * .5;
  }
  {
    vec2 p = v * uRes / uPx;
    float lean = (v.x - uSpeed.x) * (.25 + 1.5 * uSpeed.w) + .12, wet = rain(p, lean, 30., 3.4, 0.);
#ifdef FINE
    wet += .7 * rain(p + 71., lean * .8, 19., 3., 5.);
#endif
    light += wet * (glow * 1.15 + vec3(1., .95, .82) * flare * .22 + glow.gbr * .1) * (1. - vg);
  }
  // ---- black paper, and the pens on it
  vec2 g = gl_FragCoord.xy / max(1., uOut.y / 900.);
  vec4 t = texture(uNoise, g / 256.), t2 = texture(uNoise, g / 97. + .3), t3 = texture(uNoise, g / 900.);
  float tooth = t.g * .6 + t2.g * .4;
  vec3 paper = uPaper * (1. + (tooth - .5) * uMix.z * 11. + (t3.r - .5) * uMix.z * 6. );
  vec3 lum = light * (.86 + .28 * tooth) + glow * (.62 + 1.5 * glow);
  // bright colours stay colours: only their strength runs into a wall, not each of the three by itself
  float most = max(lum.r, max(lum.g, lum.b));
  if (most > .62) lum *= (.62 + .38 * (1. - exp((.62 - most) / .38))) / most;
  float bright = dot(light, vec3(.3, .55, .15)), air = dot(glow, vec3(.3, .55, .15));
  // grey on black, pale where there is light about, and a gap in the colour where the colour is thick
  vec3 line = mix(uInk * (.60 + .85 * min(air * 2.2, .6)) + vec3(1., .95, .82) * flare * .85, vec3(.02, .015, .03), smoothstep(.34, .66, bright) * (1. - flare));
  vec3 col = paper * (1. + flare * 1.6) + lum;
  col = mix(col, line + lum * .25, clamp(ink * (.86 + .3 * tooth), 0., 1.));
  if (uFade > 0.) col = mix(paper, col, smoothstep(uFade * 1.3 - .3, uFade * 1.3, nA.r * .6 + nB.r * .4));
  o = vec4(impact(col, v), 1.);
}
`
/** A small picture of our own between the sheet and the page: SOFT. */
export function begin(page) {
  const rt = (page.soft = new THREE.WebGLRenderTarget(4, 4, { count: 2, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })),
    U = page.fu
  U.uGlow = { value: rt.textures[0] }
  U.uWet = { value: rt.textures[1] }
  page.matSoft = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: U,
    defines: { ...page.matPage.defines },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    vertexShader: page.matPage.vertexShader.replace('out vec2 v; ', '').replace('v = position.xy * .5 + .5; ', ''),
    fragmentShader: page.head + SOFT
  })
  page.softScene = new THREE.Scene()
  const all = new THREE.Mesh(page.finalScene.children[0].geometry, page.matSoft)
  all.frustumCulled = false
  page.softScene.add(all)
}
export function wash(page) {
  const { soft: rt, gl } = page,
    w = Math.ceil(page.rt.width / 2),
    h = Math.ceil(page.rt.height / 2)
  if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
  gl.setRenderTarget(rt)
  gl.render(page.softScene, page.ortho)
  gl.setRenderTarget(null)
}
export const dispose = (u, page) => page.soft.dispose()
/** What the lacquer of the car takes this sheet for: light as it is, and a little of the grey. */
export const mirror = 'c = s.rgb * 1.15 + s.a * .13;'
export const shadow = /* glsl */ `
in vec2 q;
out vec4 o;
void main() {
  vec2 p = abs(q);
  float d = length(max(p - vec2(.50, .64), 0.) / vec2(.46, .34)), k = smoothstep(1., .2, d);
  o = vec4(vec3(1. - k * .55), 0.);
}
`
/** Two people's crayons on this paper. */
export { glow as scribble } from './scribble.js'
/** Tyre marks are where the current went: white hot, then yellow, then pink, and a violet that stays. */
export function marks(mat, page) {
  mat.blending = THREE.CustomBlending
  mat.blendSrc = THREE.OneFactor
  mat.blendDst = THREE.OneFactor
  mat.blendSrcAlpha = THREE.ZeroFactor
  mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec4 v;
in float f;
flat in int c;
out vec4 o;
uniform vec3 uTint[8];
void main() {
  float a = texture(uNoise, vec2(v.x * .012, v.y * .21 + float(c) * .13)).b, b = texture(uNoise, vec2(v.x * .09, v.y * .06 + .4)).r, x = abs(v.y) + (b - .5) * .4, age = uTime - v.w;
  float k = (1. - smoothstep(.55, 1., x)) * smoothstep(.92 - v.z * .95, 1.12 - v.z * .75, a * .7 + b * .3 + .22), core = smoothstep(.45, .05, x);
  if (c > 0) {
    o = vec4(vec3(.16, .17, .24) * k * v.z * (1. - f), k * .5);
    return;
  }
  vec3 hot = mix(vec3(1., .97, .88), uTint[0], smoothstep(.0, .35, age));
  hot = mix(hot, uDye[1], smoothstep(.3, 1.6, age));
  hot = mix(hot, uDye[6] * .55, smoothstep(1.4, 6., age));
  o = vec4(hot * k * (.35 + .65 * v.z) * (.45 + .75 * core) * (1. - f * .8), k);
}
`
}
/** Spray from a wet road, lit from inside by whatever is about. */
export function puffs(mat, page) {
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec2 q;
in vec4 k;
in vec4 c;
in float vz;
out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uCam;
uniform vec2 uView;
uniform vec3 uPaper, uInk;
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  float n = texture(uNoise, q * .21 + k.y * 7.).r, m = texture(uNoise, q * .47 + k.y * 3. + uBoil * .13).r, r = length(q) + (n - .5) * .62 + (m - .5) * .2, edge = .80 - .10 * k.x;
  float body = smoothstep(edge, edge - .03, r), hole = smoothstep(k.x * 1.25 - .32, k.x * 1.25 - .22, n * .7 + m * .3), a = body * hole;
  if (a < .02) discard;
  float fw = fwidth(r) + 1e-4, ln = smoothstep(2. * uPx, .5, abs(r - edge + .03) / fw) + smoothstep(1.5 * uPx, .3, abs(fract((n + r * .55) * 2.6 + .2) - .5) / (fwidth((n + r * .55) * 2.6) + 1e-4)) * step(.42, m) * .6 * smoothstep(edge, edge - .2, r);
  vec2 w = vec2(q.x * cos(k.w) - q.y * sin(k.w), q.x * sin(k.w) + q.y * cos(k.w));
  float under = smoothstep(.6, -.8, w.y + (n - .5) * .5);
  vec3 col = c.rgb * (.05 + .34 * under * under) + mix(c.rgb, vec3(1.), .25) * clamp(ln, 0., 1.) * (.25 + .5 * under) * (1. - k.x * .6);
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  a *= smoothstep(-.05, .5, z - vz) * smoothstep(.4, 1.6, vz);
  o = vec4(col, a * k.z * .72 * (1. - smoothstep(.5, 1., k.x)));
}
`
}
/** What flies off when something breaks: sparks, and splinters of tube that go on glowing for a while. */
export function splinters(mat, page) {
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec4 vL, vK;
flat in int vKind;
out vec4 o;
void main() {
  float d = abs(vL.x), w = vL.y, a = smoothstep(w + .7, w - .5, d) * vL.w;
  int k = int(floor(vK.z * 1024. + .5) / 1024. * 5.99);
  vec3 dye = k == 0 ? vec3(1., .95, .8) : k == 4 ? uDye[7] : uDye[k];
  o = vec4(mix(dye, vec3(1.), .35) * a, a * .15);
}
`
}
