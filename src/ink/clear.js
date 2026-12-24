// Clear line: one thin, even, calm pen line round everything, and flat colour inside it, laid down ink by ink like a silkscreen print. No hatching, no soft shading, no wobble.
//
// How it works. A line comes from one of two places: a pen stroke of the map, or the page, which looks at the depth picture and draws round whatever stands in front of something else.
// Both come out equally thin at any distance; what is far away is only paler. Colour arrives as plates: first the colour of a thing, a moment later its shade, last the small marks. Every plate has a sharp edge.
//
// The land brings four pictures of itself (data.plates, see src/maps/quiet/land.js), one value every two metres. Where a value goes through zero there is an edge, as crisp close by as it is far away.
import * as THREE from 'three'
import { MAT } from '../kit/sketch.js'
import { FILL_VS, PUPPET, RIVAL } from './cast.js'
import { GROUND_VS, SHADE } from './glsl2.js'

/**
 * What hangs in the sky if the theme does not say: towards: azimuth of the warm half; warm and cool: [horizon, middle, top]; the neighbour; moons; tables of rock on the horizon [azimuth, half its width, height, how steep its sides are]. Angles in radians.
 * at: where a thing stands when the race begins. goes: how far it gets in a minute. The neighbour is rising: on the first lap half of it, with its reflection in the lake, is a whole one; on the last it hangs free.
 */
export const HEAVEN = {
  towards: 0.35,
  warm: [0xfbd2b6, 0xf8e7c8, 0x6fc3c1],
  cool: [0xf2b9c2, 0xcdbde4, 0x55a8bb],
  // rings: [inner edge, outer edge, colour], in radii of the planet. tilt: how far its axis leans to the right, open: how far it leans toward us
  planet: {
    at: [-0.17, 0.03],
    goes: [0.004, 0.055],
    r: 0.235,
    tilt: 0.42,
    open: 0.27,
    colors: [0xf6d3a8, 0xeeb08c, 0xf3c3b4, 0xd98a72],
    rings: [
      [1.42, 1.72, 0xf9e6c6],
      [1.78, 2.12, 0xeaa98f],
      [2.2, 2.32, 0xc3aede]
    ]
  },
  moons: [
    { at: [-1.72, 0.2], goes: [0.03, 0.02], r: 0.052, color: 0xfdf3dd },
    { at: [-2.7, 0.4], goes: [0.2, 0.01], r: 0.022, color: 0xf5cfc0 }
  ],
  mesas: [
    [0.62, 0.1, 0.055, 1.6],
    [0.86, 0.05, 0.036, 1.2],
    [-0.72, 0.13, 0.042, 1.5],
    [-1.9, 0.16, 0.05, 1.4],
    [2.6, 0.12, 0.06, 1.6],
    [-2.95, 0.06, 0.035, 1.2]
  ]
}
/** Which way to look for something in the sky, t seconds after the start. */
const toward = ({ at: [az, el], goes: [side, up] = [0, 0] }, t, v) => {
  const a = az + (side * t) / 60,
    e = el + (up * t) / 60
  v.x = Math.sin(a) * Math.cos(e)
  v.y = Math.sin(e)
  v.z = Math.cos(a) * Math.cos(e)
  return v
}
/** The sky moves, as slowly as skies do, and comes to rest after some minutes. The clock of a race begins at 100. */
function turn(page) {
  const H = { ...HEAVEN, ...page.theme.heaven },
    U = page.u,
    t = 260 * Math.tanh(Math.max(0, U.uTime.value - 100) / 260)
  toward(H.planet, t, U.uPlanet.value)
  H.moons.forEach((m, i) => toward(m, t, U.uMoons.value[i]))
}
/** Long flat clouds, far away: in which direction (radians), how high, half their length, and how their backs begin to swing. */
const CLOUDS = [0, 1, 2, 3].map((k) => [k * 1.72 + 0.5, 0.085 + 0.032 * k * ((k * 0.37 + 0.3) % 1), 0.34 + 0.1 * k, k * 2]),
  /** The hills of the other night, the farthest first: how high they lie, how far they go up and down, how often, and where that begins. */
  HILLS = [0, 1, 2].map((k) => [0.075 - 0.055 * k, 0.05 - 0.012 * k, 5 + 2 * k, k * 2.3])
/** What only this style asks of a theme, all of it optional: heaven (see above; night: true turns the whole planet away from the sun), dusk: what the second ink does to a colour (it is multiplied by this), lake: height of the mirror, for maps that have a hole in the land and a world upside down in it. */
export function uniforms(T, V3, _, data) {
  const v4 = (a) => new THREE.Vector4(...a),
    list = (n, a, make, none) => ({ value: Array.from({ length: n }, (_, i) => (a?.[i] ? make(a[i]) : none())) }),
    H = { ...HEAVEN, ...T.heaven },
    P = H.planet,
    plates = new THREE.DataTexture(
      data?.plates ?? new Uint16Array(4),
      data?.plates ? data.hw : 1,
      data?.plates ? data.hh : 1,
      THREE.RGBAFormat,
      THREE.HalfFloatType
    )
  plates.minFilter = plates.magFilter = THREE.LinearFilter
  plates.needsUpdate = true
  // the paper with the night behind it, if the map has such a door
  const dark = data?.names.indexOf('the night') ?? -1,
    door = dark < 0 ? 0 : data.nameId.indexOf(dark)
  // how the ring and the bands lie: the axis of the planet, seen by somebody who looks straight at it (x right, y up, z toward him)
  const axis = new THREE.Vector3(Math.sin(P.tilt) * Math.cos(P.open), Math.cos(P.tilt) * Math.cos(P.open), Math.sin(P.open))
  return {
    uPlates: { value: plates },
    uMirror: { value: T.lake ?? -1e4 },
    uDoor: { value: new THREE.Vector3(door, data?.tex[door * 24] ?? 0, data?.tex[door * 24 + 1] ?? 0) },
    uBase: { value: H.night ? 1 : 0 },
    uHem: { value: false },
    uDome: { value: true }, // (nobody else asks)
    uPull: { value: new THREE.Vector2(0.003, 0.002) },
    uHeld: { value: new THREE.Vector3(0.84, 0.76, 0.96) },
    uClouds: { value: CLOUDS.map(v4) },
    uHills: { value: HILLS.map(v4) },
    uHillsC: { value: [0, 1, 2].map((k) => new THREE.Vector3(0.42 - 0.11 * k, 0.3 - 0.07 * k, 0.58 - 0.1 * k)) },
    uSecond: { value: V3(T.dusk ?? 0xd2b6f5) },
    uWarmTo: { value: new THREE.Vector2(Math.sin(H.towards), Math.cos(H.towards)) },
    uWarm: { value: H.warm.map(V3) },
    uCool: { value: H.cool.map(V3) },
    uPlanet: { value: toward(P, 0, new THREE.Vector3()) },
    uPlanetR: { value: Math.tan(P.r) },
    uAxis: { value: axis },
    uPlanetC: { value: P.colors.map(V3) },
    uRings: list(
      3,
      P.rings,
      (r) => new THREE.Vector2(r[0], r[1]),
      () => new THREE.Vector2(0, 0)
    ),
    uRingsC: list(
      3,
      P.rings,
      (r) => V3(r[2]),
      () => V3(0xffffff)
    ),
    uMoons: list(
      2,
      H.moons,
      (m) => toward(m, 0, v4([0, 0, 0, Math.tan(m.r)])),
      () => v4([0, -1, 0, 0.001])
    ),
    uMoonsC: list(
      2,
      H.moons,
      (m) => V3(m.color),
      () => V3(0xffffff)
    ),
    uMesa: list(6, H.mesas, v4, () => v4([0, -1, 0, 1])),
    uOver: OVERHEAD,
    uWhale: WHALE,
    uSpine: SPINE,
    uPlume: PLUMES,
    uFlight: FLIGHT
  }
}
/** The back of the whale: sixteen points from its nose to the end of its tail, each x y z and how far it has rolled over. (y below -500: it is not there.) */
export const SPINE = { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, -900, 0, 0)) }
/** Sand it has thrown up: x, y, z, and when; two places, where it came out and where it went in. And the way it flew, for the sand that runs off it: from x z to x z; height, seconds, when, strength. */
export const PLUMES = { value: [new THREE.Vector4(0, -900, 0, -99), new THREE.Vector4(0, -900, 0, -99)] },
  FLIGHT = { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 1, -99, 0)] }
/** Shadows of things that move: x, z and radius of up to eight round ones overhead. And the long one under the sand: x, z, which way it swims, its length (0: nothing there). The map's movers write into these, from the clock alone. */
export const OVERHEAD = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }
export const WHALE = { value: new THREE.Vector4(0, 0, 0, 0) }

export const defines = { CLEAR: 1 },
  /** The session tells this style where the car's headlights are (uBeam, uBeamD). */
  lamps = true

export const head = /* glsl */ `
uniform sampler2D uPlates;
uniform float uMirror, uSkySoak;
uniform vec2 uWarmTo;
uniform vec3 uWarm[3], uCool[3], uSecond, uDoor;
uniform float uBase; // 0: here it is day, 1: here it is night
/** The four pictures of the land at p: light, height above the shadow, metres to the shore (+ on the lake), metres to the road. A map that brings none lies in the sun. */ vec4 platesAt(vec2 p) {
  if (textureSize(uPlates, 0).x < 2) return vec4(4., 8., -80., 0.);
  return textureLod(uPlates, ((p - uH0.xy) / uH0.z + .5) / vec2(textureSize(uPlates, 0)), 0.);
}
/** Seconds since somebody drove through the door with the night behind it (uDoor: which thing that is, and where). Then the night gets out: it rolls over the land, and some seconds later the day comes after it. (Where it is night anyhow, there is a day behind the door.) */ float nightfall() {
  int id = int(uDoor.x + .5);
  return id > 0 && ob(id, 0).w > .5 ? uTime - ob(id, 2).x : -1.;
}
/** Lines get paler with the distance, but not when the whole page is looked at from above: then there is no air (0). */ float hazy() {
  return step(uFog.x, 1e5);
}
/** The colour of the air over the horizon, looking along d. */ vec3 air(vec2 d) {
  return mix(uCool[0], uWarm[0], .5 + .5 * dot(normalize(d + 1e-5), uWarmTo));
}
/** How far the page has filled from the horizon inward: metres from the road up to which the land is still blank. */ float blankTo() {
  return mix(460., 14., smoothstep(.15, .66, uSkySoak));
}
`

/**
 * What moves inside a thing. A map says so with g.bone(kind, ...): 1 a wing, drawn flat with the body along z, 2 sand that falls and falls, 3 and 4 the sand a whale throws up where it comes out and where it goes in,
 * 5 the sand that runs off it, 6 to 9 the legs of a beast (front left, front right, back left, back right), 10 its neck, 11 sand that the wind takes along, 16 the whale itself, drawn straight, 500 metres up, nose toward +z,
 * 32 to 63 things that turn where they are, each at its own pace: 32 + (which thing) x 8 + (which slice of it).
 */
export const LENGTH = 84,
  ALOFT = 500
export const vertex = /* glsl */ `
uniform vec4 uSpine[16], uPlume[2], uFlight[2];
/** p and its normal n (or the other end of a stroke), laid along the spine. */ void swim(inout vec3 p, inout vec3 n, bool rod) {
  if (uSpine[0].y < -500.) { // nobody is there
    p = vec3(0., -950., 0.);
    n = rod ? p : n;
    return;
  }
  float under = p.y < 0. ? -1. : 1.;
  vec3 a = p, m = n;
  a.y *= under;
  m.y *= under;
  a.y -= ${ALOFT}.;
  if (rod) m.y -= ${ALOFT}.;
  for (int k = 0; k < 2; k++) {
    if (k == 1 && !rod) break;
    vec3 q = k == 0 ? a : m;
    float u = clamp((.5 - q.z / ${LENGTH}.) * 15., 0., 14.999), f = fract(u);
    int i = int(u);
    vec4 b = uSpine[i], c = uSpine[i + 1], P0 = uSpine[max(i - 1, 0)], P3 = uSpine[min(i + 2, 15)];
    vec3 at = .5 * (2. * b.xyz + f * (c.xyz - P0.xyz + f * (2. * P0.xyz - 5. * b.xyz + 4. * c.xyz - P3.xyz + f * (3. * b.xyz - P0.xyz - 3. * c.xyz + P3.xyz))));
    vec3 go = -.5 * (c.xyz - P0.xyz + f * (4. * P0.xyz - 10. * b.xyz + 8. * c.xyz - 2. * P3.xyz + f * 3. * (3. * b.xyz - P0.xyz - 3. * c.xyz + P3.xyz)));
    vec3 z = normalize(go + vec3(0., 0., 1e-4)), x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x);
    float roll = mix(b.w, c.w, f), cr = cos(roll), sr = sin(roll);
    vec3 X = x * cr + y * sr, Y = y * cr - x * sr;
    // what sticks out beyond nose and tail goes straight on
    float rest = q.z - (.5 - (float(i) + f) / 15.) * ${LENGTH}.;
    vec3 w = at + X * q.x + Y * q.y + z * rest;
    if (k == 0) {
      if (!rod) m = X * m.x + Y * m.y + z * m.z;
      a = w;
    } else m = w;
  }
  if (under < 0.) { // what is still under the sand has no reflection
    a.y = max(a.y, 0.);
    if (rod) m.y = max(m.y, 0.);
  }
  a.y *= under;
  m.y *= under;
  p = a;
  n = m;
}
/** One grain of a plume: a short stroke on its way up and down again. r: four random numbers. */ void thrown(inout vec3 A, inout vec3 B, vec4 r, int k) {
  float under = A.y < 0. ? -1. : 1.;
  if (k < 2) {
    vec4 P = uPlume[k];
    float t = uTime - P.w - r.w * 1.1, an = r.x * 6.2831853;
    vec3 v = vec3(cos(an) * (3. + 13. * r.y), 12. + 19. * r.z * (1.2 - r.y), sin(an) * (3. + 13. * r.y));
    if (t < 0. || t > 6.) t = 1e3;
    A = P.xyz + vec3(cos(an), 0., sin(an)) * 5. * r.w + v * t - vec3(0., 5.2 * t * t, 0.);
    B = A + (v - vec3(0., 10.4 * t, 0.)) * .06;
  } else {
    float u = r.x * 1.1 - .05, T = uFlight[1].y, t = uTime - uFlight[1].z - u * T - r.y * .8;
    vec2 a = uFlight[0].xy, b = uFlight[0].zw, d = normalize(b - a);
    if (t < 0. || t > 5. || uFlight[1].w < .5) t = 1e3;
    A = vec3(mix(a, b, u) + d.yx * vec2(-1., 1.) * (r.z - .5) * 15. + d * 5. * min(t, 3.), uFlight[1].x * 4. * u * (1. - u) - 7. * r.w - 2.6 * t * t).xzy;
    B = A - vec3(0., .5 + .35 * min(t, 4.), 0.);
  }
  if (min(A.y, B.y) < landY(A.xz) - .5) A.y = B.y = -950.;
  A.y *= under;
  B.y *= under;
}
/** A streak of sand that the wind takes along. */ void blown(inout vec3 a, inout vec3 b, float seed) {
  vec4 r = rnd4(seed);
  float f = fract(uTime * (.14 + .1 * r.x) + r.y);
  a += vec3(-.985, 0., -.17) * 34. * f * (.6 + .4 * r.z) + vec3(0., 1.2 * f - 2.4 * f * f, 0.);
  b = a + vec3(-.985, .04 - .14 * f, -.17) * (1.5 + 3.5 * r.w) * sin(3.1415 * f);
}
/** kind: see above. id o0: the thing it belongs to. a, b: two ends of a stroke, or (rod false) a point and its normal. */ void alive(inout vec3 a, inout vec3 b, int kind, int id, vec4 o0, float seed, bool rod) {
  float ph = fract(float(id) * .6180339) * 6.2831853;
  if (kind == 16) swim(a, b, rod);
  else if (kind > 31) {
    float f = float(kind - 32), which = floor(f / 8.), i = f - which * 8., up = sign(a.y + 1e-5);
    float an = uTime * (.026 + .016 * mod(i * 2. + which, 5.)) * (mod(i, 2.) < .5 ? 1. : -1.), c = cos(an), s = sin(an), y = up * (.9 * sin(uTime * .23 + which * 2.1) + .16 * i * sin(uTime * .31 + which * 2.1 + i));
    vec2 q = a.xz - o0.xy;
    a = vec3(o0.x + q.x * c + q.y * s, a.y + y, o0.y + q.y * c - q.x * s);
    q = rod ? b.xz - o0.xy : b.xz;
    b = vec3((rod ? o0.x : 0.) + q.x * c + q.y * s, b.y + (rod ? y : 0.), (rod ? o0.y : 0.) + q.y * c - q.x * s);
  } else if (kind == 1) {
    for (int k = 0; k < 2; k++) {
      if (k == 1 && !rod) break;
      vec3 p = k == 0 ? a : b;
      float x = (p.x - o0.x) / 5.5, r = abs(x), up = sign(p.y + 1e-5);
      p.y += up * (sin(uTime * 1.15 + ph - r * 1.1) * 1.5 * r * r + .35 * r);
      if (k == 0) a = p;
      else b = p;
    }
  } else if (kind == 2) {
    float f = mod(uTime * 7. + seed * .173, 34.);
    a.y -= f;
    b.y -= f;
  } else if (kind < 6) thrown(a, b, rnd4(seed), kind - 3);
  else if (kind < 11) {
    float w = uTime * 2.3 + ph, up = sign(a.y + 1e-5);
    vec2 leg = kind == 6 ? vec2(1., 0.) : kind == 7 ? vec2(1., 3.1416) : kind == 8 ? vec2(-1., 4.2) : vec2(-1., 1.06); // which end, and when
    vec3 pv = kind == 10 ? vec3(o0.x, 0., o0.y + 1.7) : vec3(o0.x, 0., o0.y + leg.x * 1.15);
    float an = kind == 10 ? .07 * sin(w * .5) : .34 * sin(w + leg.y), top = kind == 10 ? 3.1 : 3.4;
    for (int k = 0; k < 2; k++) {
      if (k == 1 && !rod) break;
      vec3 p = k == 0 ? a : b;
      float y = p.y - o0.z - top, z = p.z - pv.z, c = cos(an), s = sin(an);
      p.z = pv.z + z * c + y * s;
      p.y = o0.z + top + y * c - z * s;
      if (kind < 10) p.y = max(p.y, o0.z + max(0., cos(w + leg.y)) * .28 * clamp(-y, 0., 1.));
      if (k == 0) a = p;
      else b = p;
    }
  }
}
`
export const fillVertex = /* glsl */ `
  int kind = int(aCtr.w + .5);
  if (kind > 0 && id > 0 && (o0.w < .5 || abs(o0.w - 2.) < .5)) alive(p, n, kind, id, o0, seed, false);
`
export const lineVertex = /* glsl */ `
  int kind = int(aX.w + .5);
  if (kind == 11 && kc > 7) blown(A, B, seed); // the only thing that lives and is drawn in colour
  else if (kind > 0 && id > 0 && (!br || abs(o0.w - 2.) < .5)) alive(A, B, kind, id, o0, seed, true);
`

/** What the fragment shaders share. */
export const hatch = /* glsl */ `
const float INK1 = .26, INK2 = .60, INK3 = .92; // how much colour has to have arrived before each plate prints
const float LASTS = 9.; // seconds, that a night out of the door lasts
/** A clean edge where f goes through zero, w: how much f changes over one pixel. */ float cutBy(float f, float w) {
  return clamp(f / max(w, 1e-7) + .5, 0., 1.);
}
float cut(float f) {
  return cutBy(f, fwidth(f));
}
/** A pen line there. r: half its width, in pixels of the page. */ float hairBy(float f, float w, float r) {
  float q = clamp((r * uPx + .6 - abs(f) / max(w, 1e-7)) * .9523810, 0., 1.); // (smoothstep, from .6 of a pixel outside of its edge to .45 inside)
  return q * q * (3. - 2. * q);
}
float hair(float f, float r) {
  return hairBy(f, fwidth(f), r);
}
/** The second ink. */ vec3 dusk(vec3 c) {
  return c * uSecond;
}
/** Is it night at p? It gets faster the farther it has come. */ float nightAt(vec2 p) {
  float age = nightfall(), d = length(p - uDoor.yz), w = fwidth(d);
  if (age < 0. || age > LASTS + 9.) return uBase;
  float dawn = max(age - LASTS, 0.);
  return abs(uBase - cutBy(age * (35. + 45. * age) - d, w) * (1. - cutBy(dawn * (35. + 45. * dawn) - d, w)));
}
/** Colours by the light of two moons. */ vec3 moonlit(vec3 c, float k) {
  return c + (c * vec3(-.58, -.61, -.26) + vec3(.015, .01, .05)) * k;
}
/** The same for clean paper. */ vec3 pale(float k) {
  return 1. - vec3(.565, .60, .21) * k;
}
/** How much of a colour lies on the paper: a pale first pull runs a little ahead of the full one. */ float pulled(float soak) {
  float w = fwidth(soak);
  return .38 * cutBy(soak - INK1 + .07, w) + .62 * cutBy(soak - INK1, w);
}
/** A picture of the land seen from above, at p, smoothed so that whatever edge is cut out of it is one long curve. */ float curved(sampler2D t, vec2 p) {
  vec2 n = vec2(textureSize(t, 0)), q = (p - uP0.xy) * uP0.zw * n - .5, i = floor(q), f = q - i, g = 1. - f;
  vec2 w0 = g * g * g / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., a = w0 + w1, b = 1. - a;
  vec2 x0 = (i - .5 + w1 / a) / n, x1 = (i + 1.5 + w3 / b) / n;
  return a.y * (a.x * textureLod(t, x0, 0.).r + b.x * textureLod(t, vec2(x1.x, x0.y), 0.).r) + b.y * (a.x * textureLod(t, vec2(x0.x, x1.y), 0.).r + b.x * textureLod(t, x1, 0.).r);
}
/** How much colour lies at p. */ float inked(vec2 p) {
  return curved(uPaint, p);
}
/** The same for the land, which also fills by itself: from the horizon toward the road, as the page does. edge: metres to the road. */ float printed(vec2 p, float edge) {
  return max(inked(p) * 1.35, (edge - blankTo()) * .055);
}
uniform vec4 uOver[8], uWhale;
/** The shadows of things that fly or swim: 1 in the shade. They lie along the light, so a round thing throws an oval one. */ float blots(vec2 p) {
  vec2 s = normalize(uSun.xz);
  float long_ = length(uSun) / max(uSun.y, .2), a = 0., w = length(fwidth(p)) * .8;
  for (int i = 0; i < 8; i++) {
    float r = uOver[i].z;
    if (r <= 0.) continue;
    vec2 q = p - uOver[i].xy;
    q = vec2(dot(q, s) / long_, dot(q, vec2(-s.y, s.x)));
    if (dot(q, q) > r * r * 1.6) continue;
    a = max(a, cutBy(r - length(q), w));
  }
  return a;
}
/** How large a pixel is in direction d, in radians. */ float grain(vec3 d) {
  return 2. / (uRes.y * projectionMatrix[1][1]) * clamp(-dot(d, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), .3, 1.);
}
`

/** The sky, for the sky itself and for everything that mirrors it. */
const HEAVENS = /* glsl */ `
uniform vec3 uPlanet, uAxis, uPlanetC[4], uRingsC[3], uMoonsC[2];
uniform vec2 uRings[3];
uniform vec4 uMoons[2], uMesa[6];
uniform float uPlanetR;
uniform vec2 uPull; // how sharp the edge of a colour is while it prints: of small things, and of the planet
uniform vec4 uClouds[4]; // CLOUDS
float gHung = 0.; // how much of what one looks at hangs in the sky: a moon, the neighbour, its ring
float bump(float x) {
  return textureLod(uNoise, vec2(x, .37), 0.).r;
}
/** Direction d as a place on a card held up at right angles to P: x right, y up. */ vec2 card(vec3 d, vec3 P) {
  vec3 u = normalize(vec3(P.z, 0., -P.x));
  return vec2(-dot(d, u), dot(d, cross(P, u))) / max(dot(d, P), .02);
}
/** Which way v points, for somebody who looks along P: x right, y up, z toward him. */ vec3 seen(vec3 v, vec3 P) {
  vec3 u = normalize(vec3(P.z, 0., -P.x));
  return vec3(-dot(v, u), dot(v, cross(P, u)), -dot(v, P));
}
/** Where a ring lies at radius r: its colour, and how much of it is there. */ vec4 rings(float r, float w) {
  vec4 c = vec4(0.);
  for (int i = 0; i < 3; i++) {
    float on = cutBy(r - uRings[i].x, w) * cutBy(uRings[i].y - r, w);
    c = mix(c, vec4(uRingsC[i], 1.), on);
  }
  return c;
}
/** Along the horizon from b to a, the shorter way round, in radians. */ float round_(float a, float b) {
  return fract((a - b) * .15915494 + .5) * 6.2831853 - 3.1415927;
}
float gPrinted = 0.; // how much of the sky has been printed in the direction one looks
/** Everything above the horizon in direction d. soak: how far the sky has been printed. Returns colour, ink. */ vec4 heavens(vec3 d, float soak) {
  float w = grain(d), el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, d.z), warm = .5 + .5 * dot(normalize(d.xz + 1e-5), uWarmTo), ink = 0.;
  vec3 low = mix(uCool[0], uWarm[0], warm), mid = mix(uCool[1], uWarm[1], warm), top = mix(uCool[2], uWarm[2], warm);
  // three inks in one pull of the squeegee
  vec3 sky = mix(mix(low, mid, smoothstep(.0, .24, el)), top, smoothstep(.14, .72, el)), c = sky;
  sky = c += (texture(uNoise, gl_FragCoord.xy / 97.).g - .5) * .010;
  // holes in the ink are stars
  {
    vec2 g = d.xz / (1. + d.y) * 30.; // (seen from the south pole, circles stay circles)
    float h = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 4375.5), h2 = fract(h * 71.3), h3 = fract(h * 337.1), r = length(fract(g) - vec2(h2, h3) * .7 - .15) * (d.y * .0333333 + .0333333), R = w * (.8 + .9 * h2 * h2) * uPx;
    if (h > .78) c = mix(c, vec3(1.), smoothstep(.26, .5, el) * smoothstep(0., 1., cutBy(R - r, w)) * .9);
  }
  // two moons
  for (int i = 0; i < 2; i++) {
    vec4 M = uMoons[i];
    if (dot(d, M.xyz) < 1. - 1.2 * M.w * M.w) continue; // (most of the sky is empty, and that should cost nothing)
    vec2 q = card(d, M.xyz) / M.w;
    float r = length(q), pw = w / M.w, on = cutBy(1. - r, pw), lit = dot(vec3(q, sqrt(max(0., 1. - r * r))), seen(uSun, M.xyz)) - .22;
    float here = on * cutBy(soak - q.x * .03 - float(i) * .05 - .36, uPull.x);
    c = mix(c, mix(mix(dusk(uMoonsC[i]), sky, .45), uMoonsC[i], cutBy(lit, pw * 1.4)), here - here * smoothstep(.10, -.02, el) * .9);
    gHung = max(gHung, on);
    ink = max(ink, hairBy(1. - r, pw, .75));
    if (lit > 0.) ink = max(ink, max(hairBy(length(q - vec2(.28, .32)) - .19, pw, .5), hairBy(length(q + vec2(.12, .34)) - .13, pw, .5)) * on * .6); // two craters
  }
  // the neighbour, with its rings
  float facing = dot(d, uPlanet);
  if (facing > 0. && facing * facing * (1. + 6.2 * uPlanetR * uPlanetR) > 1.) {
    vec2 q = card(d, uPlanet) / uPlanetR;
    vec3 S = seen(uSun, uPlanet);
    float r = length(q), pw = w / uPlanetR;
    vec3 N = vec3(q, sqrt(max(0., 1. - r * r)));
    float on = cutBy(1. - r, pw), z = -dot(uAxis.xy, q) / uAxis.z, R = length(vec3(q, z)), rw = pw * length(q - uAxis.xy * z / uAxis.z) / max(R, .01);
    vec4 g = rings(R, rw);
    vec3 X = vec3(q, z);
    float away = dot(X, S);
    if (away < 0.) g.rgb = mix(g.rgb, mix(dusk(g.rgb), sky, .3), cutBy(1. - length(X - S * away), pw)); // where the planet throws its shadow on the ring
    float lat = (dot(N, uAxis) + .035 * sin(q.x * 5. + q.y * 3.)) * 4.5 + 4.5, k = fract(sin(floor(lat) * 12.9 + 1.7) * 437.5);
    vec3 body = k < .36 ? uPlanetC[0] : k < .7 ? uPlanetC[1] : uPlanetC[2];
    if (fract(k * 7.7) > .55) body = mix(body, uPlanetC[3], cutBy(.13 - abs(fract(lat) - .5), pw * 4.));
    float t = -dot(N, uAxis) / dot(S, uAxis), lit = cutBy(dot(N, S) + .04, pw * 1.5);
    if (t > 0.) lit -= lit * rings(length(N + S * t), rw).a; // and the ring on the planet
    body = mix(mix(dusk(body), sky, .34), body, lit);
    float thin = .16 + .84 * smoothstep(.12, -.03, el), here = cutBy(soak - q.x * .035 - .255, uPull.y), ringed = cutBy(soak - q.x * .016 - .312, uPull.y), hidden = z < 0. ? on : 0.;
    c = mix(c, mix(body, sky, thin), on * here);
    c = mix(c, mix(g.rgb, sky, thin * .9), (g.a - g.a * hidden) * ringed);
    gHung = max(gHung, max(on, g.a));
    float line = 0., front = z < 0. ? 0. : g.a;
    for (int i = 0; i < 3; i++) line = max(line, max(hairBy(R - uRings[i].x, rw, .5), hairBy(R - uRings[i].y, rw, .5)));
    ink = max(ink, max(hairBy(1. - r, pw, .85) * (1. - front), (line - line * hidden) * .62) * (1. - .75 * smoothstep(.08, -.01, el)));
  }
  for (int i = 0; i < 4 && el < .16; i++) {
    vec4 K = uClouds[i];
    float x = round_(az, K.x), t = x / K.z, back = (1. - t * t) * (.16 * sin(x * 17. + K.w) + 1.), h = el - K.y, f = min(back * .0117 - h, back * .00442 + h);
    if (abs(t) > 1.3) continue;
    c = mix(c, mix(vec3(1.), low, .25), cutBy(f, w) * cutBy(soak - .5, uPull.x) * .8);
    ink = max(ink, hairBy(f, w, .55) * .4);
  }
  gPrinted = cutBy(mix(-.02, 1.6, smoothstep(.13, .64, soak)) - el, w);
  c = mix(vec3(1.), c, gPrinted);
  if (el < .09) { // tables and dunes on the rim of the world
    float wave = .010 + .012 * bump(az * .32) + .006 * bump(az * 1.9 + .3), m = -1., there = cutBy(soak - .17, uPull.x);
    for (int i = 0; i < 6; i++) m = max(m, min(uMesa[i].z, (uMesa[i].y - abs(round_(az, uMesa[i].x))) * uMesa[i].w));
    if (m > 0.) m += .0025 * (bump(az * 6.) - .5);
    for (int i = 0; i < 2; i++) {
      float e = el - (i == 0 ? m : wave), in1 = cutBy(-e, w);
      vec3 far = i == 0 ? mix(low, dusk(mid), .42) : mix(low, dusk(low), .5);
      c = mix(c, mix(vec3(1.), far, there), in1);
      ink = max(ink - ink * in1, hairBy(e, w, .65) * (i == 0 ? .45 : .5));
    }
  }
  return vec4(c, ink);
}
`

/** What is behind a door that is open to another sky (material 'lamp'): it is night there, and always has been. The pen that draws its lines is a pale one. */
const NIGHT = /* glsl */ `
uniform vec4 uHills[3]; // HILLS
uniform vec3 uHillsC[3];
vec3 night(vec3 d) {
  float w = grain(d), el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, d.z);
  vec3 c = mix(vec3(.55, .38, .66), vec3(.17, .15, .40), smoothstep(-.02, .46, el));
  vec2 g = d.xz / (1. + abs(d.y)) * 24.;
  float h = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 4375.5), h2 = fract(h * 71.3), h3 = fract(h * 337.1), R = w * (.9 + 1.5 * h2 * h2) * uPx;
  if (h > .45) c = mix(c, vec3(1., .96, .86), smoothstep(0., 1., cutBy(R - length(fract(g) - vec2(h2, h3) * .7 - .15) / 24., w)));
  vec2 q = card(d, normalize(vec3(-.36, .24, -.90))) / .085;
  float pw = w / .085;
  if (dot(d, vec3(-.36, .24, -.90)) > 0.) c = mix(c, vec3(1., .90, .66), cutBy(1. - length(q), pw) * cutBy(length(q - vec2(.42, .2)) - .92, pw));
  for (int k = 0; k < 3; k++) {
    vec4 H = uHills[k];
    float e = el - H.x - H.y * sin(az * H.z + H.w) - .02 * sin(az * 13. + float(k));
    c = mix(c, uHillsC[k], cutBy(-e, w));
    c = mix(c, vec3(.80, .66, .86), hairBy(e, w, .6) * .8);
  }
  return c;
}
`
/** The sky, day or night: the night comes up from the horizon, and so does the day after it. door: not the sky over this place, but the one that is behind the door. (All of it in one function, for each of the two skies takes a graphics driver a while to translate.) */
const SKIES = /* glsl */ `
uniform vec3 uHeld; // the light of what hangs in the sky, at night
vec4 skies(vec3 d, float soak, bool door) {
  vec4 c = heavens(d, soak);
  float age = nightfall(), el = asin(clamp(d.y, -1., 1.)), w = grain(d), k = uBase;
  if (age > 0. && age < LASTS + 9.) k = abs(uBase - cutBy((age - 1.8) * .6 - el, w) * (1. - cutBy((age - LASTS - 1.8) * .6 - el, w)));
  if (door) k = 1. - uBase;
  if (k > 0.) {
    vec3 n = night(d);
    if (door) c.a = 0.;
    else {
      if (uBase > .5) n = mix(pale(1.), n, gPrinted); // a sheet of night is printed like any other, on paper that lies in the moonlight
      n = mix(n, c.rgb * uHeld, gHung * .92 * smoothstep(-.02, .10, el)); // what hangs in the sky stays there, and is the brightest thing in it
    }
    c.rgb = mix(c.rgb, n, k);
  }
  return c;
}
`
/** Before the car lies a wedge of light, as flat and sharp as everything here, and in it it is day. Returns what is left of the night k at a place. */
const LAMPS = /* glsl */ `
float outside(vec3 at, float k) {
  vec2 q = at.xz - uBeam.xz;
  float f = dot(q, uBeamD.xy), s = abs(dot(q, vec2(uBeamD.y, -uBeamD.x))), r = length(q), h = at.y - uBeam.y, w = length(fwidth(q));
  if (k <= 0. || uBeam.w <= 0.) return k;
  return k * (1. - .42 * cutBy(min(min(.9 + .40 * f - s, f), min(64. - r, 2.4 + .32 * f - h)), w)) * (1. - .88 * cutBy(min(min(.7 + .17 * f - s, f), min(45. - r, 1.7 + .16 * f - h)), w));
}
`
/** The film on the lake: what lies on the mirror itself. Colour goes toward pale salt a little, and the crust is cracked into plates. */
const FILM = /* glsl */ `
/** Distance to the nearest edge of six-sided plates, and which plate this is. */ vec3 comb(vec2 p) {
  p.x *= .5773503; // two lattices, one between the other; from here on their cells are squares
  vec4 c = vec4(p, p - .5), h = fract(c) - .5;
  bool here = h.x * h.x * 3. + h.y * h.y < h.z * h.z * 3. + h.w * h.w;
  vec2 q = abs(here ? h.xy : h.zw);
  return vec3(.5 - max(q.x * 1.5 + q.y * .5, q.y), here ? floor(c.xy) + .5 : floor(c.zw) + 1.);
}
vec4 film(vec4 c, vec3 at) {
  vec3 d = at - cameraPosition;
  float t = (uMirror - cameraPosition.y) / min(d.y, -1e-4);
  vec2 p = cameraPosition.xz + d.xz * t;
  float w = length(fwidth(p));
  vec4 n = texture(uNoise, p * .0061);
  vec3 h = comb(p / 5.2 + texture(uNoise, p * .021).ra * .2115 - .1058);
  float line = hairBy(h.x, max(fwidth(h.x), w * .075), .5) * smoothstep(.45, .6, n.r) * smoothstep(1.1, .25, w) * .42;
  c.rgb = mix(pale(nightAt(p)), c.rgb, .84 * pulled(inked(p) * 1.35));
  c.a = max(c.a, line);
  return c;
}
`

const LAND =
  LAMPS +
  /* glsl */ `
/** What the sun reaches at p, by the land, the things that stand on it and the things that fly over it. */ float sunAt(vec2 p, vec4 pl) {
  float s = curved(uShadow, p);
  return min(min(cut(pl.x - .92), cut(pl.y - .02)), min(1. - cutBy(s - .5, max(fwidth(s), .02)), 1. - blots(p)));
}
/** Seen from its back: a whale, in metres from its middle, nose toward +y. Negative inside. */ float whale(vec2 q, float L) {
  q /= L;
  q.x = abs(q.x);
  float y = q.y, body = .105 * sqrt(max(0., 1. - pow(abs((y - .12) / .40), 2.2))) + .02 * smoothstep(-.42, -.2, y) * step(y, .1), d = q.x - body * step(-.46, y) * step(y, .5);
  float fluke = abs(y + .43 - q.x * .34 + q.x * q.x * 1.3) - .030 * (1. - q.x / .17), fin = max(abs(y - .20 + q.x * .8) - .034 * (1. - (q.x - .08) / .16), q.x - .235);
  return min(min(d, max(fluke, q.x - .17)), max(fin, .06 - q.x)) * L;
}
/** What the wind writes in the sand: here and there a handful of long lines side by side, the middle ones longest. They keep their place, and go before they can crowd. */ float ripples(vec2 p) {
  vec2 q = vec2(dot(p, vec2(.985, .17)), dot(p, vec2(-.17, .985))) / vec2(31., 47.), c = floor(q);
  vec3 h = fract(sin(vec3(dot(c, vec2(12.9, 78.2)), dot(c, vec2(39.3, 11.1)), dot(c, vec2(73.1, 52.2)))) * 437.5);
  if (h.z < .5) return 0.;
  q -= c + h.xy * .3 + .35;
  // (metres, divided by the 1.9 there are from line to line)
  float row = q.x * (31. / 1.9) + q.y * q.y * (h.x - .5) * (47. * 47. * .05 / 1.9) + sin(q.y * (47. * .16) + h.y * 6.) * (1.1 / 1.9), i = floor(row + .5), w = fwidth(row), k = fract(sin(i * 57.3 + h.x * 917.) * 437.5);
  if (abs(i) > 3.5) return 0.;
  float reach = (15. - 1.3 * i * i) * (.6 + .4 * k), at = q.y * 47. - (k - .5) * 7.;
  return abs(at) > reach ? 0. : hairBy(row - i, w, .5) * smoothstep(.34, .12, w);
}
/** The land at p: colour, ink. */ vec4 land(vec2 p, vec4 pl, vec2 look, float fade) {
  float soak = printed(p, pl.w), on2 = cut(soak - INK2), sun = sunAt(p, pl), ink = 0., px = length(fwidth(p));
  // two sands, one a little darker than the other, that do not mix
  float field = texture(uNoise, p * .0031 + .21).r * .72 + texture(uNoise, p * .0083).a * .28;
  vec3 sand = mix(uSurf[7], uSurf[4], cut(field - .57));
  if (uWhale.w > 0.) {
    vec2 q = p - uWhale.xy, f = vec2(sin(uWhale.z), cos(uWhale.z));
    if (dot(q, q) < uWhale.w * uWhale.w * .4) sun = min(sun, cutBy(whale(vec2(dot(q, vec2(f.y, -f.x)), dot(q, f)), uWhale.w), px * .8));
  }
  vec3 c = mix(dusk(sand), sand, max(sun, 1. - on2));
  // the crest of a dune, and the rim of a shadow for as long as its colour has not come
  ink = hair(pl.x - .92, .55) * .75 * (1. - .5 * on2) * smoothstep(1.4, .3, px);
  float r2 = sqrt(max(-pl.z, 0.)) * .9, r3 = floor(r2 + .5), w2 = fwidth(r2);
  if (r3 > 3.5) ink = max(ink, ripples(p) * .5);
  else if (r3 > .5) ink = max(ink, hairBy(r2 - r3, w2, .5) * smoothstep(.45, .55, textureLod(uNoise, p * .013 + r3 * .37, 0.).r) * smoothstep(.3, .1, w2) * .5); // old shores: thin lines round the lake
  return vec4(moonlit(mix(vec3(1.), mix(c, air(look), fade), pulled(soak)), outside(vec3(p, uBeam.y).xzy, nightAt(p))), ink * (1. - fade));
}
`
/** Things. vS: 0 to 1 across the thing, the way the squeegee goes. People and other cars are painted with this, too. */
export const fill =
  LAMPS +
  FILM +
  /* glsl */ `
in vec3 vW, vN;
in vec4 vC, vM;
in float vS;
out vec4 o;
void main() {
  vec3 n = normalize(vN), look = normalize(vW - cameraPosition);
  bool under = vW.y < uMirror - .05;
  if (under) n.y = -n.y;
  if (!gl_FrontFacing) n = -n;
  float l = dot(n, uSun) - (vC.a - .5) * 1.7, w = max(fwidth(l), .014), lit = cutBy(l - .13, w);
  float soak = under ? 9. : vM.x, on1 = cut(soak - INK1 - .3 * vS), on2 = cut(soak - INK2 - .3 * vS);
  vec3 c = mix(mix(dusk(vC.rgb), vC.rgb, max(lit, 1. - on2)), air(look.xz), vM.w);
  float gold = step(distance(vC.rgb, vec3(.949, .714, .196)), .02); // the nibs shine, by day and by night
  o = vec4(moonlit(mix(vec3(1.), c, on1), outside(vW, nightAt(vW.xz)) * (1. - gold)), 0.);
  if (under) o = film(o, vW);
}
`
/**
 * The sky, and what has to know it: the box under the lake (material 'water'), the shore upside down ('bark'), and the night behind its door ('lamp').
 * It is the longest program there is here, and a graphics driver takes a while to translate it, so both are drawn with the same one (uDome).
 */
export const sky =
  HEAVENS +
  NIGHT +
  SKIES +
  FILM +
  LAND +
  /* glsl */ `
uniform bool uDome; // is this the sky itself, or something that has to know it?
in vec3 vW, vN; // of the sky: which way one looks there, and where on the page that is
in vec4 vC, vM;
in float vS;
out vec4 o;
/** The desert behind the last dune of the drawing. It goes on to the horizon. */ vec4 desert(vec3 d) {
  float t = cameraPosition.y / max(-d.y, 1e-4), w = t * grain(d) / max(-d.y, 2e-3) / 74.;
  vec2 p = cameraPosition.xz + d.xz * t;
  float bend = (texture(uNoise, p * .00075).r - .5) * 46., u = (-p.x * .985 - p.y * .17 + bend) / 74., f = fract(u), s = mix(cutBy(min(f - .66, .99 - f), w), .3, smoothstep(.12, .5, w)), haze = smoothstep(uFog.x, uFog.y, t);
  vec3 sand = uSurf[7], c = mix(mix(sand, dusk(sand), s), air(d.xz), haze);
  c = moonlit(mix(vec3(1.), c, cutBy(uSkySoak - .155, uPull.x)), nightAt(p));
  return vec4(c, hairBy(f - .66, w, .5) * .4 * (1. - smoothstep(.05, .3, w)) * (1. - haze));
}
void main() {
  bool lake = vM.y < 3.5, door = !lake && vM.y < 5.5;
  vec3 look = normalize(uDome ? vW : vW - cameraPosition);
  o = vec4(0.);
  if (!uDome && !lake && !door) o = land(vW.xz, platesAt(vW.xz), look.xz, smoothstep(uFog.x, uFog.y, distance(vW, cameraPosition)));
  if (uDome ? look.y >= 0. : lake || door) o = skies(vec3(look.x, !uDome && lake ? abs(look.y) : look.y, look.z), uDome ? uSkySoak * 1.02 : 1., !uDome && door); // (the walls of the box: there the mirror shows nothing but sky)
  if (!uDome) {
    if (!door) o = film(o, vW);
  } else {
    if (look.y < 0.) o = desert(look);
    if (length(vN.xy * vec2(1., .6)) * 60. > uReveal.z) o = vec4(1., 1., 1., 0.);
  }
}
`
/** The corners for that: of the pieces of paper (of which nothing is alive), or of the whole page. */
export const skyVertex =
  '#define ONLY TOWN\nuniform bool uDome;\n' +
  FILL_VS.replace(
    '//:fillVertex\n',
    /* glsl */ `
if (uDome) {
  gl_Position = vec4(position.xy, .99999, 1.);
  vW = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.) * mat3(viewMatrix);
  vN = vec3(position.xy, 0.);
  return;
}
`
  )
/** A thing takes its colour as a whole, and stands in one depth of air as a whole. What is far away for ever (g.far) is printed together with the sky. */
export const fillVertexEnd = /* glsl */ `
{
  vec4 o1 = ob(id, 1);
  vec2 c = id > 0 ? o0.xy : position.xz;
  float tall = max(o1.y, .5), wide = max(o1.w, .5), whole = 1. - smoothstep(6., 14., wide);
  if (id > 0) {
    bool moved = o0.w > 1.5;
    vec2 mid = mix(moved ? p.xz : position.xz, moved ? p.xz - position.xz + o0.xy : o0.xy, whole);
    vS = clamp(.62 * (position.y - base) / tall + .38 * (.5 + .5 * dot(position.xz - o0.xy, vec2(.8, .6)) / wide), 0., 1.);
    vM.x = max(mix(own, max(own, an), whole) * 1.75, (platesAt(position.xz).w - blankTo()) * .055);
    vM.w = smoothstep(uFog.x, uFog.y, distance(mid, cameraPosition.xz)) * (1. - .55 * fr);
  } else { // rock belongs to nothing: it takes its colour from the ground up
    vM.x = max(own * 1.75, (platesAt(position.xz).w - blankTo()) * .055) - .014 * max(position.y - 3., 0.);
    vS = 0.;
  }
  if (fr > .5) vM.x = uSkySoak * 2.6 - .3;
  if (id > 0 && o0.w > 1.5) vW = p; // where it is, not where it was drawn
}
`

/** The land, except where the lake is: there is nothing there but a hole, and in it the world stands on its head. */
export const ground =
  LAND +
  /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
uniform bool uHem; // is this the hem that every piece of land has?
void main() {
  vec2 p = vW.xz;
  vec4 pl = platesAt(p);
  if (textureSize(uPlates, 0).x < 2) pl = vec4(dot(normalize(vN), uSun) * 4., 8., -80., vG.x);
  if (pl.z > 0.) discard;
  if (uHem && pl.z > -60. && landY(p) - vW.y > .3) discard; // no hem may hang into it
  o = land(p, pl, p - cameraPosition.xz, smoothstep(uFog.x, uFog.y, distance(vW, cameraPosition)));
  o.a = max(o.a, hair(pl.z + .02, .7) * .8);
  if (length(p - uReveal.xy) > uReveal.z) o = vec4(1., 1., 1., 0.);
}
`
export const road =
  LAND +
  /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
uniform vec4 uRoad;
void main() {
  vec2 p = vW.xz, look = p - cameraPosition.xz;
  vec4 pl = platesAt(p);
  if (pl.z > 0. && vW.y < uMirror + .3) discard;
  float s = vR.x, d = vR.y, w = vR.z, soak = printed(p, pl.w), on2 = cut(soak - INK2), sun = sunAt(p, pl), dist = distance(vW, cameraPosition), fade = smoothstep(uFog.x, uFog.y, dist);
  int k = int((vK.z < 0. ? vK.x : vK.y) + .5);
  vec3 pig = uSurf[k], c = mix(dusk(pig), pig, max(sun, 1. - on2));
  float ink = hair(abs(d) - w * .5 + .25, .65) * .9;
  // long thin lines the wind has drawn along the road: they show where it goes, and how fast you are
  float lane = d / w * 11. + .8 * (texture(uNoise, vec2(s * .0021, .21)).r - .5), i = floor(lane + .5), h = fract(sin(i * 37.1) * 4375.5), q = s / (26. + 34. * h) + h * 7., j = floor(q), n = fract(sin(j * 91.7 + i * 13.1) * 4375.5), f = q - j, lw = fwidth(lane);
  ink = max(ink, hairBy(lane - i, lw, .5) * step(.60, n) * step(.1 * n, f) * step(f, .5 + .5 * n) * step(abs(i), 4.5) * smoothstep(.4, .15, lw) * .46);
  o = vec4(moonlit(mix(vec3(1.), mix(c, air(look), fade), pulled(soak)), outside(vW, nightAt(p))), ink * (1. - fade));
  if (length(p - uReveal.xy) > uReveal.z) o = vec4(1., 1., 1., 0.);
}
`

/** A stroke keeps its width from end to end, and from here to the horizon. */
export const lineWidth = /* glsl */ `
  px = mix(1.05, 1.75, clamp(w * .5, 0., 1.)) * uPx * mix(.7, 1., hazy());
  if ((kc & 7) == 3) px *= smoothstep(9., 30., dist); // kind 3: something so thin that far away it is nothing but this line
`
export const linePress = /* glsl */ `
  pr = 1.;
  bend = sin(T * 2.2 + seed) * wob * .35 * uPx * clamp(lp / (90. * uPx), 0., 1.);
  fade = max(fade * .8, .62 * smoothstep(30., 260., dist) * hazy());
`
export const line = /* glsl */ `
  a = smoothstep(w + .55, w - .5, d);
`

/** The print itself: the plates, the pen, and good smooth paper. */
export const page = /* glsl */ `
/** How near something is (1 / metres). Flat things are flat slopes in this picture, so they never look like edges. */ float near(vec2 q) {
  return (uCam.y + uCam.x - (textureLod(uDepth, q, 0.).r * 2. - 1.) * (uCam.y - uCam.x)) / (2. * uCam.x * uCam.y);
}
/** By how much the step from b to c is larger than the slopes on either side of it explain. Where two slopes only meet, that is nothing. */ float ledge(float a, float b, float c, float d) {
  float s = c - b;
  return abs(s) - max(0., max((b - a) * sign(s), (d - c) * sign(s)));
}
/**
 * The line round whatever stands in front of something else. First a quick look at four corners: is there an edge at all? Then the share of the neighbourhood that belongs to the nearer thing says
 * how far away the edge is, to a fraction of a pixel. So the line is smooth although the picture of depths is made of steps.
 * Last a walk straight across it: is it a ledge, or do only two slopes meet there? Those get no line.
 */ float contour(vec2 v) {
  vec2 px = max(1., uPx / 1.15) / uRes, R = px * 1.5;
  float c = near(v), a = near(v + R), b = near(v - R), e = near(v + vec2(R.x, -R.y)), f = near(v + vec2(-R.x, R.y));
  float hi = max(max(max(a, b), max(e, f)), c), lo = min(min(min(a, b), min(e, f)), c);
  if (max(abs(a + b - 2. * c), abs(e + f - 2. * c)) < .03 * hi) return 0.;
  float mid = (hi + lo) * .5, all = 0., in1 = 0., z[7];
  vec2 at = v / px - .5, base = floor(at + .5), up = vec2(0.);
  for (int y = -2; y <= 2; y++)     for (int x = -2; x <= 2; x++) {
    vec2 q = base + vec2(x, y);
    float r = dot(q - at, q - at), k = max(0., 1. - r / 6.6);
    float on = step(mid, near((q + .5) * px));
    in1 += k * on;
    up += (on - .5) * vec2(x, y);
    all += k;
  }
  up = abs(up.x) > abs(up.y) ? vec2(1., 0.) : vec2(0., 1.);
  for (int i = 0; i < 7; i++) z[i] = near((base + up * float(i - 3) + .5) * px);
  float drop = 0., away = abs(in1 / all - .5) * 3.;
  for (int i = 0; i < 4; i++) drop = max(drop, ledge(z[i], z[i + 1], z[i + 2], z[i + 3]));
  return smoothstep(1.28, .34, away) * smoothstep(.015, .06, drop / hi) * mix(1., .22, smoothstep(30., 330., 1. / max(hi, 1e-6)) * hazy());
}
void main() {
  vec4 s = texture(uSheet, v);
  float ink = max(s.a, contour(v));
  vec2 g = gl_FragCoord.xy / max(1., uOut.y / 900.);
  float tooth = texture(uNoise, g / 256.).g * .6 + texture(uNoise, g / 97. + .3).g * .4;
  if (uSpeed.z > .001) {
    float asp = uRes.x / uRes.y;
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 17., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 7.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * rr / 17. * uRes.y;
    ink = max(ink, smoothstep(.6 * uPx + .6, .6 * uPx - .5, f) * step(.70, h) * step(.40 + h * .3, rr) * step(rr, .62 + h * .5) * uSpeed.z * .55);
  }
  vec3 paper = uPaper * (1. + (tooth - .5) * uMix.z);
  vec3 col = mix(paper * s.rgb, uInk, clamp(ink, 0., 1.));
  if (uFade > 0.) col = mix(paper, col, step(uFade, texture(uNoise, v * uRes / (300. * uPx)).r));
  o = vec4(impact(col, v), 1.);
}
`

/** Where the car stands there is no light. One flat colour, sharp at the edge. */
export const shadow = /* glsl */ `
in vec2 q;
out vec4 o;
void main() {
  vec2 p = abs(q);
  float d = length(max(p - vec2(.44, .50), 0.) / vec2(.30, .22)) - 1., salt = smoothstep(-1., 1., platesAt(modelMatrix[3].xz).z);
  o = vec4(mix(vec3(1.), uSecond * .93, cut(-d) * (1. - salt)), 0.); // a mirror takes no shadow
}
`

/** Two people's crayons on this paper. */
export { flat as scribble } from './scribble.js'
/** Tyres press the colour of the shade into the sand: clean ribbons that run out into points. */
export function marks(mat, page) {
  mat.defines = page.defines // (some weather asks for the medium)
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec4 v;
in float f;
flat in int c;
out vec4 o;
uniform vec3 uTint[8];
void main() {
  float e = .30 + .62 * smoothstep(.0, .55, v.z) - abs(v.y), k = clamp(e / max(fwidth(v.y), 1e-4) + .5, 0., 1.);
  o = vec4(uTint[c], k * (1. - f * .8) * (c == 0 ? .92 : .6));
}
`
}

/**
 * Sand does not billow here, it flies: every puff is a handful of long dotted lines thrown from the tyre, which hang in the air for a while and go out one dot after the other, the oldest first.
 * The card they are drawn on lies along the throw and faces the reader.
 */
export function puffs(mat, page) {
  mat.vertexShader =
    page.head +
    /* glsl */ `
in vec3 position;
in vec4 iP, iV, iT, iC;
out vec4 k;
out vec4 c;
out vec3 q;
out float vz;
void main() {
  float t = uTime - iT.x, life = iT.y * 1.9 + .5, a = t / life;
  if (t <= 0. || a >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  // a sliding car throws it out to one side and along the way it goes; whatever breaks throws it anywhere
  vec2 way = normalize(iV.xz + 1e-3), out_ = vec2(-way.y, way.x) * (iT.z < .5 ? -1. : 1.), any = vec2(cos(iT.z * 44.), sin(iT.z * 44.)), go = mix(any, out_ * (.35 + .9 * fract(iT.z * 9.1)) + way * .6, smoothstep(1.6, 2.8, length(iV.xz)));
  float reach = (2.4 + 5. * fract(iT.z * 3.7)) * (.5 + .7 * iP.w), W = .4 + .8 * iP.w;
  vec3 from = iP.xyz + vec3(iV.x, 0., iV.z) * .25 * (1. - exp(-t * 2.)) + vec3(0., -.22 * t * t, 0.), to = from + vec3(normalize(go + 1e-4) * reach, .5 + 1.6 * fract(iT.z * 5.3)).xzy;
  vec4 A = viewMatrix * vec4(from, 1.), B = viewMatrix * vec4(to, 1.);
  vec2 d = B.xy - A.xy;
  float l = max(length(d), 1e-3), L = max(l, .7);
  d = l > .02 ? d / l : vec2(1., 0.);
  vec2 n = vec2(-d.y, d.x) * (d.x < 0. ? -1. : 1.);
  float u = position.x * .54 + .5;
  vec4 v = mix(A, B, clamp(u, 0., 1.));
  v.xy = A.xy + d * u * L + n * position.y * W;
  q = vec3(u * L, position.y * W, L);
  k = vec4(a, iT.z, iT.w, t);
  c = vec4(iC.rgb, W);
  vz = -v.z;
  gl_Position = projectionMatrix * v;
}
`
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec4 k;
in vec4 c;
in vec3 q;
in float vz;
out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uCam;
uniform vec2 uView;
uniform vec3 uInk;
float lin(float d) {
  float z = d * 2. - 1.;
  return 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
}
void main() {
  float px = length(vec2(dFdx(q.x), dFdy(q.x))), page = uView.y / 720., a = 0., tint = 0.;
  for (int j = 0; j < 5; j++) {
    float h = fract(k.y * 17.3 + float(j) * .37), h2 = fract(h * 91.7), gap = .05 * exp2(floor(log2(max(px * page * (6. + 3. * h2) / .05, .5)) + .5)), len = q.z * (.55 + .45 * h2);
    float i = floor(q.x / gap + .5), u = i * gap / len, x = i * gap;
    if (u < 0. || u > 1.) continue;
    float y = c.w * mix(-.62 + .3 * h, -.9 + 1.7 * h, u) + c.w * (.9 + .5 * h2) * u * (1. - u);
    float on = step(u, .2 + k.w * 9.) * step((k.x - .35) * 1.6 - .1 * h, u); // from the tyre outward, and gone in the same order
    float r = px * page * mix(2.3, .95, u) * mix(1., .7, k.x), d = length(q.xy - vec2(x, y));
    a = max(a, smoothstep(r + px * .5, r - px * .5, d) * on);
  }
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  a *= step(vz, z + .3) * smoothstep(.5, 1.4, vz);
  if (a < .02) discard;
  o = vec4(mix(uInk, c.rgb * uSecond * .8, .3), a * .9);
}
`
}

/** Words that stand about: cut from white card, printed in two flat colours, without a hard black edge. */
export function words(mat) {
  const own = mat.fragmentShader.lastIndexOf('in vec4 vK;')
  mat.fragmentShader =
    mat.fragmentShader.slice(0, own) +
    /* glsl */ `
in vec4 vK;
in vec3 vW;
out vec4 o;
uniform vec3 uAcc[8];
void main() {
  vec3 c = uAcc[int(vK.y + .5) & 7];
  o = vec4(moonlit(vK.x > 1.5 ? c : vK.x > .5 ? dusk(c) : vec3(1.), nightAt(vW.xz)), 0.);
}
`
}

/**
 * Whatever is made of water, bark or lamp gets meshes and a shader of its own. That shader knows the whole sky and takes a graphics driver a while to translate;
 * in the common one it would be translated again for the people, for the other cars and for the reflections of both. Returns [mesh, the one it was taken from].
 */
function beyond(page) {
  const list = []
  for (const { fill } of page.chunks) {
    if (!fill) continue
    const g = fill.geometry,
      kind = g.attributes.aN.array,
      rest = g.index.array.slice(),
      own = []
    for (let i = 0; i < rest.length; i += 3) {
      if (!SKYWARD.includes(kind[rest[i] * 4 + 3] & 31)) continue
      own.push(rest[i], rest[i + 1], rest[i + 2])
      // (the common one keeps its place in the list, as a triangle without size)
      rest.fill(rest[i], i, i + 3)
    }
    if (!own.length) continue
    g.setIndex(new THREE.BufferAttribute(rest, 1))
    const h = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) h.setAttribute(name, a)
    h.setIndex(own)
    page.matBeyond ||= page.make(skyVertex, SHADE + sky, { uniforms: { uDome: { value: false } }, state: { blending: THREE.NoBlending } })
    const m = new THREE.Mesh(h, page.matBeyond)
    m.frustumCulled = false
    m.matrixAutoUpdate = false
    m.renderOrder = 1
    page.scene.add(m)
    list.push([m, fill])
  }
  return list
}
const SKYWARD = [MAT.water, MAT.lamp, MAT.bark]

/** Before the first picture: what this style needs and the page does not have. */
function prepare(page) {
  // the pieces of land are drawn finer close by than far away, and where two kinds meet there are cracks, which the pen would go round. So every piece gets a hem.
  const pos = [],
    ag = [],
    ix = []
  for (const { geometry: g } of page.tiles) {
    const P = g.attributes.position,
      G = g.attributes.aG,
      n = Math.round(Math.sqrt(P.count)),
      rim = [(i) => i, (i) => (n - 1 - i) * n, (i) => i * n + n - 1, (i) => (n - 1) * n + n - 1 - i]
    for (const side of rim)
      for (let i = 0; i < n; i++) {
        const k = side(i),
          b = pos.length / 3
        for (const down of [0, 1.6]) {
          pos.push(P.getX(k), P.getY(k) - down, P.getZ(k))
          ag.push(G.getX(k), G.getY(k), G.getZ(k), G.getW(k))
        }
        if (i < n - 1) ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3)
      }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(ag), 4))
  g.setIndex(ix)
  page.matHem = page.make(GROUND_VS, SHADE + page.ink.ground, {
    uniforms: { uHem: { value: true } },
    state: { blending: THREE.NoBlending, side: THREE.DoubleSide }
  })
  const hem = new THREE.Mesh(g, page.matHem)
  hem.frustumCulled = false
  hem.matrixAutoUpdate = false
  hem.renderOrder = 2
  page.scene.add(hem)
  // shadows with clean edges: four looks at every point
  page.shadowRT.dispose()
  page.shadowRT.samples = 4
  page.shadowDirty = true
}

const FLAT_VS = /* glsl */ `
in vec3 position, normal;
out vec3 vW, vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const FLAT_FS =
  FILM +
  /* glsl */ `
in vec3 vW, vN;
out vec4 o;
uniform vec3 uFlat;
void main() {
  vec3 n = normalize(vN);
  float l = dot(vec3(n.x, -n.y, n.z), uSun) - .1;
  o = film(vec4(mix(uFlat * uSecond * .8, uFlat, cutBy(l, max(fwidth(l), .02))), 0.), vW);
}
`
const flat = (page) => page.make(FLAT_VS, FLAT_FS, { uniforms: {}, state: { blending: THREE.NoBlending } })
/** One of these with every page: then its shader is translated together with the others, and not when the first car looks into the lake. */
export function begin(page) {
  page.matDark = flat(page)
}
/**
 * The mirror shows the car too: its shell once more, upside down, in two flat colours. And on a fast machine the others and whoever stands about, drawn as they are.
 * All of it lies under the salt, so nobody sees it except through the hole that is the lake.
 */
function reflect(page) {
  const up = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * page.u.uMirror.value, 0),
    list = []
  // one car, or two if two people play; whoever takes another car gets another shell
  let cars = [],
    seen = -1
  const shell = () => {
    for (const { m } of list) page.scene.remove(m)
    list.length = 0
    cars = page.scene.children.filter((o) => o.children[0]?.userData.src).map((root) => ({ root, first: root.children[0].userData.src }))
    cars.forEach(({ root }, i) => {
      for (const h of root.children) {
        const src = h.userData.src,
          u = src.material.uniforms ?? {},
          k = src.userData.kind,
          key = k === 0 ? 'matPaint' + i : k === 1 ? 'matTrim' + i : 'matDark'
        page[key] ??= flat(page)
        page[key].uniforms.uFlat = (k === 0 ? u.uPaint1 : k === 1 ? u.uPaint2 : null) ?? { value: new THREE.Vector3(0.26, 0.2, 0.36) }
        const m = new THREE.Mesh(h.geometry, page[key])
        m.frustumCulled = false
        m.matrixAutoUpdate = false
        m.renderOrder = 1
        page.scene.add(m)
        list.push({ m, src, root })
      }
    })
    seen = page.scene.children.length
  }
  const others = []
  if (page.q > 1) {
    const flipped = new Map(),
      flip = (mat) => {
        const c = new THREE.RawShaderMaterial()
        THREE.Material.prototype.copy.call(c, mat)
        for (const k of ['glslVersion', 'defines', 'fragmentShader', 'vertexShader']) c[k] = mat[k]
        c.uniforms = { ...mat.uniforms, uStands: { value: new THREE.Vector2(-1, 2 * page.u.uMirror.value) } }
        if (c.side === THREE.FrontSide) c.side = THREE.BackSide
        return (page['matUnder' + flipped.size] = c)
      }
    for (const o of [...page.scene.children])
      if ([PUPPET, RIVAL].includes(o.material?.uniforms?.uRole?.value)) {
        if (!flipped.has(o.material)) flipped.set(o.material, flip(o.material))
        const mat = flipped.get(o.material)
        const m = new THREE.Mesh(o.geometry, mat)
        m.frustumCulled = false
        m.renderOrder = o.renderOrder
        m.userData.rival = o.userData.rival // (the lacquer of a car beside it shows this one as well)
        page.scene.add(m)
        others.push({ m, o })
      }
  }
  return (camera) => {
    if (seen !== page.scene.children.length || cars.some(({ root, first }) => !root.parent || root.children[0]?.userData.src !== first))
      shell()
    // only while there is a lake to look into
    const { x, y, z } = camera.position,
      near = lakeAt(page, x, z) > -90 && y < 60
    for (const { m, src, root } of list) {
      m.visible = near && root.visible && src.matrixWorld.elements[13] < page.u.uMirror.value + 6
      if (!m.visible) continue
      m.matrix.multiplyMatrices(up, src.matrixWorld)
      m.matrixWorld.copy(m.matrix)
    }
    for (const { m, o } of others) m.visible = near && o.visible
  }
}
/** Metres to the shore of the lake at x z, + on the lake. */
function lakeAt({ data: d }, x, z) {
  const i = Math.round((x - d.x0) / 2),
    j = Math.round((z - d.z0) / 2)
  return d.plates && i >= 0 && j >= 0 && i < d.hw && j < d.hh ? THREE.DataUtils.fromHalfFloat(d.plates[(j * d.hw + i) * 4 + 2]) : -999
}
export function frame(page, camera) {
  if (!page.clear) {
    prepare(page)
    page.clear = { beyond: beyond(page), reflect: reflect(page) }
  }
  for (const [m, of] of page.clear.beyond) m.visible = of.visible
  page.clear.reflect(camera)
  turn(page)
}
export function dispose(u) {
  u.uPlates.value.dispose()
}
