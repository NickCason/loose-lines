// Night. The page has been washed over with ink, and the lights have been lifted out of it again with a wet brush: windows, lanterns, headlights and the moon are bare warm paper.
//
// Nothing about the drawing itself changes. The last step finds out where in the world each point of the page is, lays the wash over it (paler where the moon looks, deeper where it does not), and takes it off again where light falls.
// What light falls where is kept in a picture of the ground from above, drawn anew for every frame (lights.js).

import { rng, smooth } from '../core/math.js'
import { HEAD } from '../ink/glsl.js'

/** What only a night asks of a mood: mood.dark. Colours are what the wash does to white paper. */
export const DARK = {
  lit: 0x566bb4, // what the moon looks at
  shade: 0x232a5c, // what it does not
  far: 0x434c8c, // where everything ends in the distance
  top: 0x1b2145, // the sky overhead
  low: 0x5b4877, // and at the horizon
  sea: 0x1a2550,
  moon: 0xfff1c9,
  at: [1.67, 0.19, 0.075], // the moon: which way (0 is +Z, half pi is +X), how high (sine), how big (radians)
  pane: 0xffc268, // a lit window
  home: 0.42, // how many of the windows are lit before anybody has been there; the rest come on with the colour
  stars: 1,
  spots: 1, // how much dirt there is in the water: the grey seas on the moon, the stains, the dark edge. A sun has none, and a morning little
  car: 1, // how dark it is for the finished car
  pale: 1 // whether the pen that writes on the page has to be a light one
}
export function uniforms(d, V3, V4) {
  const [az, up, r] = d.at,
    f = Math.sqrt(1 - up * up)
  return {
    uFloor: { value: null },
    uFloorP: { value: new V4(0, 0, 0.01, 0) },
    uDark: { value: new V4(0, d.home, d.stars, -1e5) },
    uMoon: { value: new V4(Math.sin(az) * f, up, Math.cos(az) * f, r) },
    uMoonC: { value: V3(d.moon) },
    uSpots: { value: d.spots },
    uLit: { value: 0 },
    uPane: { value: V3(d.pane) },
    uNight: { value: [d.lit, d.shade, d.far, d.top, d.low, d.sea].map(V3) }
  }
}

export const head = /* glsl */ `
uniform sampler2D uFloor;
uniform vec4 uFloorP, uDark, uMoon; // the picture of the light on the ground: its corner x z, 1 / its size in metres, the lowest ground. How much night, how many windows are lit, stars, the level of the water. Which way the moon is, and how big
uniform vec3 uMoonC, uPane, uNight[6];
uniform float uLit, uSpots; // how brightly lamps burn: long before it is quite dark somebody has switched them on
/** The light that lies on the ground at p, and in a how high the ground is there (five to the metre). */ vec4 floorAt(vec2 p) {
  vec2 q = (p - uFloorP.xy) * uFloorP.z, e = min(q, 1. - q);
  float in1 = smoothstep(0., .05, min(e.x, e.y));
  return in1 > 0. ? textureLod(uFloor, q, 0.) * vec4(vec3(in1), 1.) : vec4(0.);
}
/** What the night makes of a colour that is laid on the finished page at W, like smoke: washed over, or lifted by the light that falls there. */ vec3 dusk(vec3 c, vec3 W) {
  vec4 F = floorAt(W.xz);
  float up = W.y - uFloorP.w - F.a * 51.;
  vec3 lamp = F.rgb * smoothstep(-2.6, -.8, up) * exp(-max(up, 0.) * .23);
  return c * (1. - (1. - mix(vec3(1.), mix(uNight[1], uNight[0], .7), uDark.x)) * (1. - lamp));
}
/** Is somebody at home? One number for every floor and bay. More of them, where somebody has been drifting. */ float home(int id, vec2 p) {
  return smoothstep(0., .1, uDark.y + .8 * smoothstep(.1, .8, paintAt(p)) - fract(float(id) * .7548777 + .13));
}
`

/** Over the whole page (wash.js): paler where the moon looks, deeper where it does not, and off again where light falls. */
const wash = /* glsl */ `
if (uDark.x > 0.) {
  vec3 D = wD, W = wW, n = wN, wash, lamp = vec3(0.);
  // it ran to the edges of the sheet, stood there, and dried darkest; every time it stood it left a line
  float rim = pow(cc.x, 6.) * .8 + pow(cc.y, 7.) * .7 + (nA.r - .5) * .34 + ((COARSE > 2 ? nA.g : nB.r) - .5) * .06;
  if (wSky) { // the sky: two washes, one over the other
    float az = atan(D.x, D.z), hand = texture(uNoise, vec2(az * .31, D.y * 2.1 + .3)).b, big = texture(uNoise, vec2(az * .16, D.y * .5)).r;
    wash = mix(uNight[4], uNight[3], smoothstep(-.02, .50, D.y + (big - .5) * .22)) * (.84 + .32 * hand);
    float off = acos(clamp(dot(D, uMoon.xyz), -1., 1.)) / uMoon.w;
    lamp = mix(uMoonC * (.62 * exp(-max(off - 1., 0.) * 1.5) + .34 * exp(-max(off - 1., 0.) * .34)) * (.8 + .4 * big), vec3(1.), smoothstep(1.03, .97, off));
  } else {
    float face = clamp(dot(n, normalize(vec3(uMoon.x, .85, uMoon.z))) * .8 + .2, 0., 1.), some = paintAt(W.xz), gone = smoothstep(uFog.x * .4, uFog.y, z);
    vec2 at = W.xz + W.y * vec2(.9, .5);
    wash = mix(uNight[1], uNight[0], face * (.78 + .4 * (COARSE > 2 ? nA.b : texture(uNoise, at * .031).r)));
    wash = mix(wash, wash * 1.22 + .03, some);
    wash = mix(wash, uNight[2], gone);
    // light lies in pools: lifted out in two or three goes, each with an edge
    vec4 F = floorAt(W.xz + n.xz * .6);
    float up = W.y - uFloorP.w - F.a * 51., most = max(F.r, max(F.g, F.b));
    if (most > .004) {
      F.rgb *= smoothstep(-2.6, -.8, up) * exp(-max(up, 0.) * .23);
      most = max(F.r, max(F.g, F.b));
      float cut = most + (texture(uNoise, at * .13).r - .5) * .30 * smoothstep(0., .12, most), step1 = smoothstep(.07, .12, cut) * .22 + smoothstep(.27, .34, cut) * .36 + smoothstep(.58, .66, cut) * .42;
      lamp = F.rgb / max(most, 1e-3) * mix(most, step1, .55);
    }
    if (n.y > .9 && abs(W.y - uDark.w) < .5) { // the sea, and the moon's path on it
      vec2 q = W.xz + vec2(uTime * .3, sin(uTime * .3) * .5);
      vec2 tilt = (vec2(texture(uNoise, q * vec2(.043, .071)).r, texture(uNoise, q * vec2(.061, .037) + .4).r) - .5) * .42 + (vec2(texture(uNoise, q * .21).r, texture(uNoise, q * .23 + .3).r) - .5) * .22;
      wash = mix(wash, uNight[5], .85);
      lamp += uMoonC * smoothstep(.9915, .9965, dot(normalize(uMoon.xyz - D), normalize(vec3(tilt.x, 1., tilt.y)))) * .95;
    }
  }
  lamp = clamp(lamp, 0., 1.);
  float lift = max(lamp.r, max(lamp.g, lamp.b));
  // where the ink lay thick it has settled
  wash *= 1. + ((texture(uNoise, v * uOut / max(900., uOut.y)).r - .5) * .30 + (nA.r - .5) * .16) * (1. - lift) * (.3 + .7 * uSpots); // (warm water leaves less behind)
  wash *= 1. - (.34 * smoothstep(.15, 1.25, rim) + .10 * smoothstep(.50, .53, rim) * smoothstep(.66, .53, rim) + .12 * smoothstep(.86, .89, rim) * smoothstep(1.04, .89, rim)) * (.4 + .6 * uSpots);
  vec3 stays = 1. - (1. - mix(vec3(1.), wash, uDark.x)) * (1. - lamp);
  left.rgb *= stays;
  laid.rgb *= stays;
#if MEDIUM == 2
  laid.rgb += lamp * .34; // no paper is bare on a blueprint: light has to be rubbed on, with the side of a yellow pencil
#endif
}
`
/** On the page only what needs its full size: ink settles in the tooth of the paper, a wet brush takes some colour along with it, and of the day's clouds a little is left. */
const pageWash = /* glsl */ `
if (uDark.x > 0.) {
  float lift = clamp(wLeft.r * 1.5 - .5, 0., 1.);
  if (z > uCam.y * .8) {
    w = mix(vec3(1.), w, 1. - .38 * uDark.x);
    vec3 D = normalize(mat3(uBack) * vec3((v * 2. - 1.) / uCam.zw, -1.));
    float near = dot(D, uMoon.xyz);
    if (near > 1. - uMoon.w * uMoon.w * .6) { // the moon: nobody painted there at all
      float off = acos(min(near, 1.)) / uMoon.w, disc = smoothstep(1.03, .97, off + (texture(uNoise, vec2(atan(D.y - uMoon.y, atan(D.x, D.z)), off * .2) * .4).r - .5) * .05);
      vec4 sea = texture(uNoise, D.xy / uMoon.w * .231 + .4);
      w = mix(w, uMoonC * (1. - .13 * uSpots * smoothstep(.45, .62, sea.r * .7 + sea.a * .3)), disc);
      ink *= 1. - disc;
      lift = 1.;
    }
  }
  w = mix(w, vec3(1.), lift * .22 * uDark.x * step(lift, .999));
  wLeft.rgb *= 1. + (tooth - .5) * .34 * (1. - lift) * uDark.x;
#if MEDIUM == 2
  ink *= mix(1., .58 + .42 * lift, uDark.x); // white pencil shows only as much as there is light
#endif
}
`
/** The street as the paint of the car sees it (src/car/mirror.js) is washed over too. */
export const mirror = /* glsl */ `
  c *= mix(vec3(1.), texture(uDepth, v).r > .99999 ? uNight[4] : mix(uNight[1], uNight[0], .8), uDark.x);
`
/** Smoke is drawn over the page, at the distance vz. */
const puffs = (mat, page) => {
  mat.fragmentShader = mat.fragmentShader
    .replace(HEAD, page.head)
    .replace(
      /}\s*$/,
      'o.rgb = dusk(o.rgb, (uBack * vec4(vec3((fract(gl_FragCoord.xy / uView) * 2. - 1.) / uCam.zw, -1.) * vz, 1.)).xyz); }'
    )
}
/** White gouache spattered from a brush: small dots, a few big ones. x y z which way, how big; how bright, how warm. */
export function stars() {
  const at = [],
    look = [],
    r = rng(17)
  for (const [step, share, big, small] of [
    [1 / 13, 0.3, 1.1, 1.6],
    [1 / 29, 0.24, 0.75, 0.4]
  ])
    for (let up = 0.13; up < 1.35; up += step)
      for (let az = 0; az < Math.PI * 2; az += step) {
        if (r() > share) continue
        const a = az + (r() - 0.5) * 0.8 * step,
          e = up + (r() - 0.5) * 0.8 * step,
          k = r()
        at.push(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), big + small * (big > 1 ? k * k : k))
        const t = r()
        look.push((0.45 + 0.55 * t) * smooth(0.13, 0.34, Math.sin(e)), t)
      }
  return { iS: [new Float32Array(at), 4], iL: [new Float32Array(look), 2] }
}
export const night = { head, wash, pageWash, mirror, puffs }
