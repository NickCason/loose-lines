// What the finished car is made of, and how each of its materials takes the light: a marker rendering come to life. Deep colour, one hard sun, and a reflected world of sky, horizon line and passing street, all in the inks of the map it drives through.
//
// One program draws all of the car, whatever a part is made of, whatever it is splashed with, and on every sheet: a graphics driver takes up to a second to translate it, and nobody should wait for that twice.
// So which material, which splashes, and whether there is a street to be reflected, is asked while it runs. Most materials are nothing but numbers (STUFF); only lacquer and glass have something of their own.
import * as THREE from 'three'
import { HEAD, soft } from '../ink/glsl.js'
import { DRAWING } from './livery.js'
import { STREET as MIRROR } from './mirror.js'
import { STAIN } from './stains.js'
import { STREET as STRIP } from './street.js'

/** What the parts are made of, as the materials are called in the .glb files. */
export const KINDS = {
  paint: 0,
  paint2: 1,
  carbon: 2,
  metal: 3,
  rubber: 4,
  rim: 5,
  fabric: 6,
  lamp_front: 7,
  lamp_rear: 8,
  glass: 9,
  gap: 10,
  helmet: 11,
  belt: 12
}
/** How blurred each of them reflects; -1: not at all. */
const ROUGH = [0, 0, 0.5, 0.16, 1, 0.16, -1, 0, 0, 0, -1, 0.05, -1],
  /** What is so thin that one sees its other side. */
  THIN = new Set([KINDS.carbon, KINDS.fabric, KINDS.gap])
/**
 * How everything takes the light that is not lacquer. Colours are light here, not what a screen is told.
 *   round, sun: how much of the light from all sides, and of the sun's, it gives back. own: how much it has without any. haze: a grey breath of the light from all sides
 *   weave: how much one sees of the weave of the cloth
 *   mirror: how much it reflects, looked at straight, and what comes to that along its surface. open: how much of this is left in a dark corner. tinted: 1 for metals, which give their colour to what they reflect
 *   hides: how much of its own colour goes under a reflection, again straight and along
 *   shine: the spot of the sun in it, how sharp and how bright. edge: how bright a crisp edge is
 *   dirt: how what lies on it gives back the light from all sides, and the sun's, and how much of it sticks
 *   glow: the colour of a lamp. bulb: how bright it is where its bulb sits (the blue of a corner), by day, and what the night adds; and then the same for everywhere. brake: what the pedal adds. ahead: how much of this only those see who stand in front of it
 */
const STUFF = {
  carbon: {
    colour: [0.012, 0.012, 0.014],
    weave: 0.8,
    round: 2.4,
    sun: 1.6,
    mirror: [0.028, 0.42],
    open: 0.4,
    shine: [22, 0.1],
    edge: 0.05,
    dirt: [0.74, 0.9, 0.92]
  },
  metal: { colour: [0.56, 0.57, 0.6], round: 0.22, sun: 0.22, mirror: [1.25, 1], open: 0.25, tinted: 1, shine: [70, 1.8], edge: 0.08 },
  white: { round: 0.85, sun: 0.8, mirror: [0.04, 0.6] }, // a white rim is not steel: it is lacquered
  rubber: { colour: [0.014, 0.0135, 0.015], round: 2.2, sun: 1.7, mirror: [0.012, 0.1] },
  fabric: { colour: [0.022, 0.021, 0.027], round: 1.8, sun: 1 },
  lamp_front: {
    colour: [0.012, 0.013, 0.016],
    own: 1,
    mirror: [0.14, 0.98],
    hides: [0.1, 0.7],
    glow: [1, 0.95, 0.82],
    bulb: [1.3, 2, 0.1, 0.7]
  },
  lamp_rear: {
    colour: [0.2, 0.004, 0.005],
    round: 1,
    own: 0.2,
    mirror: [0.05, 0.6],
    dirt: [1, 1, 0.55],
    glow: [1.5, 0.05, 0.03],
    bulb: [0, 0, 0.1, 0.3],
    brake: 1.25,
    ahead: 0.5
  },
  glass: { colour: [0.004, 0.005, 0.007], own: 1, mirror: [0.105, 1.395] },
  gap: { colour: [0.0022, 0.0022, 0.003], own: 1, haze: 0.004 },
  helmet: { round: 1, sun: 0.6, mirror: [0.065, 0.91], hides: [0.05, 0.7] },
  belt: { round: 0.8, sun: 0.45 }
}
const BLACK = [0, 0, 0],
  /** The same as the shader wants it: eight times four. dye: its colour, if that is not always the same. */
  numbers = (of = {}, dye = BLACK) => {
    const { colour = dye, weave = 0, round = 0, sun = 0, own = 0, haze = 0, mirror = [0, 0], open = 1, tinted = 0, hides = [0, 0] } = of,
      { shine = [1, 0], edge = 0, dirt = BLACK, glow = BLACK, bulb = [0, 0, 0, 0], brake = 0, ahead = 0 } = of
    return [colour, weave, round, sun, own, haze, mirror, open, tinted, hides, shine, dirt, edge, glow, brake, bulb, ahead, BLACK].flat()
  }
/** The numbers of all materials for one car, in the order of KINDS. */
export const stuff = () => Object.keys(KINDS).map((name) => new Float32Array(numbers(STUFF[name])))

/** From what a screen is told to light. */
const lit = (v) => v * v * (v * 0.305306 + 0.682171) + v * 0.012523,
  rgb = (h) => [16, 8, 0].map((s) => ((h >> s) & 255) / 255)
/** What the lacquer is told besides its own numbers. Where there is no street and no dirt (street.js, mirror.js and stains.js bring theirs along) it is told so: whatever an earlier sheet has said is still in the driver's ear. */
export const words = () => ({
  uBase1: { value: new THREE.Vector3() }, // the two paints
  uBase2: { value: new THREE.Vector3() },
  uStripe: { value: new THREE.Vector4() }, // the colour of the stripes, and 1 if there are any
  uSunC: { value: new THREE.Vector3(1.95, 1.86, 1.7) },
  uReal: { value: false },
  uStrip: { value: null },
  uStreetA: { value: null },
  uStreetB: { value: null },
  uSplash: { value: 0 },
  uStained: { value: 0 }
})
/** Another colour. u: the words of a car, its: the numbers of its materials; { c, c2, rim, stripes }: see fleet.js */
export function dye(u, its, { c, c2, rim, stripes }) {
  const one = rgb(c).map(lit),
    two = rgb(c2).map(lit),
    steel = rgb(rim).map(lit),
    /** Lacquer is deeper than the colour in the box. */
    deep = (a) => {
      const m = Math.max(...a, 1e-3)
      return a.map((v) => 1.06 * m * (v / m) ** 1.25)
    }
  u.uBase1.value.fromArray(deep(one))
  u.uBase2.value.fromArray(deep(two))
  u.uStripe.value.set(...two, stripes ? 1 : 0)
  its[KINDS.rim].set(numbers({ ...(Math.min(...steel) > 0.76 ? STUFF.white : STUFF.metal), colour: steel }))
  its[KINDS.helmet].set(
    numbers(
      STUFF.helmet,
      rgb(c2).map((v) => lit(v * 0.85 + 0.141))
    )
  )
  its[KINDS.belt].set(
    numbers(
      STUFF.belt,
      one.map((v) => v * 0.8)
    )
  )
}

const VS =
  HEAD +
  /* glsl */ `
in vec3 position, normal;
in vec4 color; // red: how open to the sky, green: a crisp edge, blue: which dye the cloth has, or where a lamp shines
uniform mat4 uCarInv;
out vec3 vP, vN, vL, vNl;
out vec4 vCol;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vNl = mat3(uCarInv) * vN;
  vL = (uCarInv * w).xyz;
  vCol = color;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const FS =
  HEAD +
  Object.entries(KINDS)
    .map(([name, k]) => `const int ${name.toUpperCase()} = ${k};\n`)
    .join('') +
  /* glsl */ `
uniform int uKind; // what this part is made of
uniform float uRough;
uniform vec4 uStuff[8]; // STUFF
in vec3 vP, vN, vL, vNl;
in vec4 vCol;
out vec4 o;
uniform sampler2D uDepth, uShadow;
uniform vec2 uView;
uniform vec3 uBase1, uBase2, uEnvTop, uEnvLow, uEnvGround, uInkC, uPaperC, uDusk, uLampAt;
uniform vec4 uStripe, uCam, uLamp; // uLamp: colour and strength of the nearest lantern at night, uLampAt: where it hangs
uniform float uNight, uBrake, uFlow, uGrain, uFlake, uSee, uGhost;
uniform vec3 uCut; // how much of it is there: see rubbed()
uniform mat4 uShut; // from where a spot of this part is to where it would be with the doors shut
uniform bool uReal; // is there a street, or nothing but clean paper all round?
uniform vec3 uSunC; // the light of the sun
const vec3 GREY = vec3(.3, .55, .15);
/** Metres from the eye. The car hides behind things at least a hand's breadth in front of it, so tyres never look sunk into a slope. */ float away(float d) {
  return uCam.x * uCam.y / (uCam.y - d * (uCam.y - uCam.x));
}
/** fwidth() */ float slope(float x) {
  return mag(dFdx(x)) + mag(dFdy(x));
}
//:street
${STAIN}${DRAWING} const vec3 DYES[5] = vec3[5](vec3(.784, .196, .122), vec3(.945, .902, .812), vec3(.788, .616, .322), vec3(.902, .776, .580), vec3(.184, .365, .549)); // red, cream, straw, pale wood, blue
vec4 gSeen = vec4(0.); // what of the real street the last look into the lacquer found
/** What the lacquer sees when it looks that way: sky, whatever stands along the road, and the road. az: which way that is, in turns; dy, sweep, du: how much its height, the whole of it, and the place in the invented street change from one pixel to the next. */ vec3 envAt(vec3 d, float rough, float az, float dy, float sweep, float du) {
  // Level 0 of the noise by hand: a reflection jumps from pixel to pixel, and the card would pick blurry copies in ragged patches.
  float y = d.y, blur = min(dy * .6, .15), n = textureLod(uNoise, vec2(az * 3. + uFlow * .015, y * .6 + .2), 0.).r, w = rough * .22 + blur + .012, up = rise(-w, w, y);
  vec3 sky = mix(uEnvLow * 1.08, uEnvTop, ${soft(0.04, 0.62, 'y + n * .16 - .08')}), low = uEnvGround * (${soft(0, -0.7, 'y', -0.38)} + .80);
  sky = mix(sky, vec3(1. - uNight * .55), rise(.60 - rough * .2, rough * .2 + .66, n) * (.62 - uNight * .62));
  sky = mix(sky, uEnvTop * .72, ${soft(0.6, 1, 'y', 0.5)});
  if (uReal) {
    float down = ${soft(0.02, -0.3, 'y')};
    vec4 real = street(d, max(rough, down * .35), sweep, dy);
    gSeen = vec4(real.rgb, real.a - real.a * down);
    return mix(mix(low, sky, up), real.rgb * (.84 - down * .42), real.a);
  }
  // clean paper all round: an invented street goes by, houses of any height, and a line where the ground begins
  float u = az * 22. + uFlow * .22, i = floor(u), next = rise(1. - min(du, 1.), 1., u - i); // one house melts into the next over a pixel
  float b = mix(textureLod(uNoise, vec2(i * .137, .37), 0.).r, textureLod(uNoise, vec2(i * .137 + .137, .37), 0.).r, next), h = b * b * .30 + .03, e = rough * .12 + blur + .010;
  sky = mix(sky, mix(uEnvGround, uEnvLow, fract(b * 7.3) * .35 + .25) * .62, (.85 - rise(h - e, h + e, y) * .85) * ${soft(-0.03, 0, 'y')});
  return mix(mix(low, sky, up), uInkC * .5, (.8 - rise(0., rough * .1 + .055, mag(y + .022)) * .8) * (1. - rough));
}
/** Rubbed out from the nose back to uCut.x (metres along the car, to and fro as one rubs), and not drawn in again from the tail up to uCut.y. Under uCut.z a sheet of paper has risen past. (src/race/tools) */ bool rubbed(vec3 l) {
  float f = fract(l.x * 1.3 + l.y), z = min(f, 1. - f) * -1.1 + l.z + .275;
  return z > uCut.x && z > uCut.y;
}
vec3 L(vec3 c) {
  return c * c * (c * .305306 + .682171) + c * .012523;
} // screen colour -> light
void main() {
  vec3 lx = dFdx(vL), ly = dFdy(vL); // (before some of the neighbours are thrown away)
  bool pale = rubbed(vL);
  float tooth = texture(uNoise, gl_FragCoord.xy / 256.).g;
  if (away(gl_FragCoord.z) > away(texture(uDepth, gl_FragCoord.xy / uView).r) + .24 || vL.y < uCut.z || pale && tooth < .70) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (!gl_FrontFacing) n = -n;
  // Whatever compares a pixel with its neighbours comes first. Further down they may have gone different ways, or the driver sends all of them all ways to be on the safe side
  vec3 r = reflect(-v, n);
  float az = turns(r.x, r.z), sweep = max(length(dFdx(r)), length(dFdy(r))), dy = slope(r.y), du = slope(az) * 22., px = max(length(lx), length(ly)), high = mag(lx.y) + mag(ly.y);
  float fine = texture(uNoise, uKind == CARBON ? vL.zy * 9. : vL.zy * 23. + vL.x * 19.).g; // the weave of the carbon, or the flakes in the lacquer
  float ao = vCol.r, open = ao * .7 + .3, nv = max(dot(n, v), 0.), nl = dot(n, uSun), sun = (${soft(0.3, 0.7, 'texture(uShadow, (vP.xz - uP0.xy) * uP0.zw).r', -0.86)} + 1.) * (uNight * -.9 + 1.), dl = max(nl, 0.) * sun * ao;
  float g = 1. - nv, g2 = g * g, F = g2 * g2 * g, lr = log2(max(dot(r, uSun), 1e-5)); // F: the more one looks along a surface, the more it reflects. lr: for powers of how near the sun it looks
  float up = ${soft(-0.7, 0.9, 'n.y')};
  vec3 above = L((uEnvTop - uEnvLow) * .45 + uEnvLow), amb = (above * up + L(uEnvGround) * (up * -.55 + .55)) * ((ao * .65 + .35) * (uNight * -.27 + .82)), edge = above * vCol.g; // the light that falls from the sky, that from all sides, and that on a crisp edge
  vec3 c, e = vec3(0.), own = vec3(.33333333); // e: what it reflects, own: a third of the colour it gives to light that gets under the skin
  if (uRough >= 0.) e = L(envAt(r, uRough, az, dy, sweep, du));
  float al = 1., wet = 0., spot = 0., glare = sun; // spot: how bright the sun itself stands in it, times glare
  vec4 dirt = vec4(0.); // what the world has left on it. Not on the wheels: they turn under it
  if (uStained > .012 && (uKind <= CARBON || uKind == LAMP_REAR)) {
    dirt = stain(vL, normalize(vNl), px);
    dirt.rgb = L(dirt.rgb);
    wet = uStainC[0].a;
  }
  if (uKind <= PAINT2) {
    vec3 base = uKind == PAINT ? uBase1 : uBase2;
    if (uKind == PAINT && uStripe.a > .5 && mag(vL.x) > .42) base = mix(base, uStripe.rgb, ${soft(0, 0.012, 'sin(vL.z * 4.2 - vL.y * 5.6 + 1.3) - .72')});
    if (uDrawnOn > 0.) {
      mat3 shut = mat3(uShut);
      vec4 ink = drawing((uShut * vec4(vL, 1.)).xyz, normalize(shut * vNl), shut * lx, shut * ly, px);
      base = mix(base, L(ink.rgb) * (textureGrad(uNoise, vL.zy * 1.7 + vL.x, lx.zy * 1.7 + lx.x, ly.zy * 1.7 + ly.x).g * .12 + .94), ink.a);
    }
    base = mix(base, dirt.rgb, dirt.a);
    float deep = exp2(lr * 7.) * .34 + (fine < .80 ? 0. : exp2(lr * 28.) * uFlake * .9); // the glow and the sparkle under the lacquer
    c = base * (amb * .74 + uSunC * (dl * .92 + (${soft(-0.35, 1, 'nl', 0.12)} + deep - deep * dirt.a) * sun));
    float k = min(F * .92 + g * .035 + (uNight * .05 + .045) * gSeen.a + .030, 1.) * open * (1. - dirt.a * (.75 - wet * .55)); // dry paint does not shine
    c *= 1. - gSeen.a * open * ${soft(0.75, 0.12, 'dot(gSeen.rgb, GREY)')} * (.55 - uNight * .33); // a designer draws a reflection with the dark marker as well as with the white one
    c = c * (1. - k) + e * (k * (${soft(0.45, 1, 'dot(e, GREY)', 1.5)} + 1.05)) + edge * (max(nl, 0.) * sun * .26 + .07);
    spot = ${soft(0.9945, 0.9978, 'dot(r, uSun)', 2.6)} + exp2(lr * 160.) * .7;
    own = base; // a yellow lantern makes red paint warmer, not brown
  } else {
    vec4 body = uStuff[0], back = uStuff[1], mirror = uStuff[2], skin = uStuff[3], soil = uStuff[4], glow = uStuff[5], bulb = uStuff[6];
    int cloth = uKind == FABRIC ? int(vCol.b * 15. + .5) : 0;
    if (cloth > 0) { // cloth is dark, unless somebody has dyed it
      body.rgb = L(DYES[min(cloth, 5) - 1]);
      back.xy = vec2(.8);
    }
    vec3 tint = mix(vec3(1.), body.rgb, mirror.w);
    c = body.rgb * (amb * back.x + uSunC * (dl * back.y) + back.z) * (((fine - .5) * body.a + 1.) * (1. - skin.x - F * skin.y)) + amb * back.w;
    c += e * tint * ((F * mirror.y + mirror.x) * (ao - ao * mirror.z + mirror.z)) + uSunC * tint * (exp2(lr * skin.z) * skin.w * sun) + edge * soil.a;
    c += glow.rgb * ((vCol.b * (uNight * bulb.y + bulb.x) + uNight * bulb.w + bulb.z + uBrake * glow.a) * (nv * uStuff[7].x + 1. - uStuff[7].x));
    c = mix(c, dirt.rgb * (amb * soil.x + uSunC * (dl * soil.y)), dirt.a * soil.z);
    if (uKind == GLASS) {
      spot = ${soft(0.994, 0.998, 'dot(r, uSun)')};
      al = max(min(F * 1.2 + g * .15 + .55, 1.) * uSee, spot * sun);
      glare += sun;
    }
  }
  c += uSunC * (spot * glare);
  if (uSplash == LEAF && uKind <= CARBON) c = mix(c, dirt.rgb * (e * 1.5 + amb * .35 + uSunC * (dl * .45 + exp2(lr * 24.) * sun)), dirt.a); // gold leaf is metal
  else if (uSplash == GLOW) c += dirt.rgb * dirt.a * 1.2; // and this ink is a light
  if (uLamp.a > 0. && (uKind <= METAL || uKind == RIM || uKind == GLASS)) { // the lantern the car is passing under
    vec3 to = normalize(uLampAt - vP);
    float h = log2(max(dot(r, to), 1e-5)), k = uKind == CARBON ? .2 : 1.;
    c += L(uLamp.rgb) * (own * (exp2(h * 16.) * k * .60 + max(dot(n, to), 0.) * .30) + exp2(h * 120.) * k * 2.2) * (uLamp.a * open);
  }
  c = 1. - exp2(c * -1.8466496);
  c = mix(exp2(log2(max(c, 1e-6)) * .41667) * 1.055 - .055, c * 12.92, lessThanEqual(c, vec3(.0031308))) * ((tooth * .7 - .35) * uGrain + 1.);
  o = vec4(c * (uPaperC * .2266 + .78), al * uGhost);
  if (pale) o.rgb = o.rgb * .34 + uPaperC * .66; // what is left of a colour sits in the tooth of the paper
  if (uCut.z > -50.) o.rgb = mix(o.rgb, uInkC * .5, ${soft(3, 1.4, '(vL.y - uCut.z) / max(high, 1e-4)')}); // and where a sheet cuts through it there is a pen line
}
`
/** The material of one part. u: the words of its car. fine: the street comes from the mirror, and not from the strip of paper for phones. its: its numbers. shut: the matrix that shuts the door it is on */
export function lacquer(u, fine, kind, its, shut) {
  const glass = kind === KINDS.glass
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...u, uKind: { value: kind }, uRough: { value: ROUGH[kind] }, uStuff: { value: its }, uShut: shut },
    vertexShader: VS,
    fragmentShader: FS.replace('//:street', () => (fine ? MIRROR : STRIP)),
    transparent: glass,
    depthWrite: !glass,
    side: THIN.has(kind) ? THREE.DoubleSide : THREE.FrontSide
  })
}
