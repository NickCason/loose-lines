// Rain. Long strokes ruled across the page at one slant, and a page that is wet: the pen lines run, colour creeps out of its lines and trickles down the walls, and puddles hold the drawing above them upside down.
//
// Everything that falls is placed by the graphics card from the number of the stroke and the clock. Nothing is counted up anywhere, so the rain stands still when the clock does, and falls upwards while UNDO runs.
import { drop, loose, many } from './loose.js'

/** What only rain asks of a mood: mood.drops. */
export const DROPS = {
  slant: 0.14, // how far the strokes lean, in still air
  line: 0x5d6f96, // a stroke in front of pale paper
  pale: 0xfdfbf4, // and in front of something dark: scratched out with a knife
  wash: 0x7fa6cf, // the water the wheels throw up
  run: 0xa7a9e2 // what runs out of a pen line
}
export const uniforms = (d, V3) => ({
  uRun: { value: V3(d.run) },
  uDrop: { value: [d.line, d.pale, d.wash].map(V3) },
  uSlant: { value: d.slant },
  uAir: { value: [V3(0xffffff), V3(0xffffff)] }
})
const head = /* glsl */ `
uniform vec3 uRun, uDrop[3], uAir[2]; // uAir: haze and shade of the theme
uniform float uSlant;
`
/** Wet paint does not stay where it was put. (In scope: see `drawn` in docs/INK.md.) Down a wall it runs in stripes, each at its own pace. On the flat it creeps outwards, and where a drop fell into it the colour was pushed aside: a pale flower with a dark rim. Once dry, all of that stays, with hard edges. */
const drawn = /* glsl */ `
if (uWet.y > .01 && soak > .02) { // where nobody has painted yet nothing can run
  float S = uWet.y, dry = S * (1. - uWet.x), wall = 1. - smoothstep(.35, .60, abs(normalize(cross(dFdx(gAt), dFdy(gAt)) + 1e-9).y));
  vec4 wash = texture(uNoise, wall > .5 ? vec2(uv.y * .021 + seed * 3., uv.x * .23) : uv * .057 + seed); // on a wall long stripes, on the flat round blots
  float run = wash.b;
  float from = mix(blot, mix(n1.r * .8 + n2.a * .2, run, wall), .75 * S) * .78;
  k = smoothstep(from, from + mix(mix(.2, .38, S), .07, dry), soak + .05 * S);
  float flower = wash.a * .72 + n2.r * .28, open = smoothstep(.62, .62 + mix(.09, .02, dry), flower) * (1. - wall), petal = smoothstep(.55, .62, flower) * (1. - open) * (1. - wall);
  rim = clamp(k * (1. - k) * 4. * (1. + S) + petal * S * k * .9, 0., 2.6);
  pig = mix(pig, vec3(1.), S * k * (open * .34 + wall * smoothstep(.52, .30, run) * .30 + dry * .12));
  pig *= 1. - S * wall * smoothstep(.62, .80, run) * vec3(.24, .22, .12);
}
`
/** Water on the ground: no stones and no hatching where it stands, a line round it, and when it goes, a line for every time it stood still. */
const ground = /* glsl */ `
  if (uWet.y > .01) {
    float low = hollow(uv), deep = low - .42 * (1. - uWet.x), was = low - .42 * (1. - uWet.y), wide = fwidth(deep) + 1e-5, in1 = smoothstep(0., .05, deep) * step(.001, uWet.x), close = smoothstep(.06, .012, wide);
    float shore = smoothstep(1.35 * uPx, .3, abs(deep - .012) / wide) * step(.001, uWet.x) * .62;
    if (uWet.y - uWet.x > .02) // it is drying
      for (int i = 0; i < 3; i++) shore = max(shore, smoothstep(1.1 * uPx, .2, abs(mix(was, deep, .12 + .27 * float(i))) / wide) * (.34 - .07 * float(i)) * smoothstep(.02, .3, uWet.y - uWet.x));
    o.a = mix(o.a, o.a * .16, in1 * close);
    o.a = max(o.a, shore * close);
    o.rgb = mix(o.rgb, o.rgb * mix(vec3(1.), uShade, .42), (in1 * .8 + .2) * uWet.x);
  }
`
/** Over the whole page (wash.js). */
const wash = /* glsl */ `
if (uWet.y > .01) {
  // pen lines are only ink, and ink runs: downwards, a little to all sides, in violet
  vec2 px = uPx / uRes;
  float below = texture(uSheet, v + vec2(-1.6, 3.) * px).a * .30 + texture(uSheet, v + vec2(1.5, 8.) * px).a * .26 + texture(uSheet, v + vec2(-2.5, 15.) * px).a * .20 + texture(uSheet, v + vec2(2.5, 25.) * px).a * .14 + texture(uSheet, v + vec2(-1., 38.) * px).a * .10;
#if MEDIUM == 2
  laid.rgb += uInk * clamp(below * (1.5 + nA.r), 0., 1.) * .20 * uWet.y; // here it is chalk
#else
  left.rgb *= mix(vec3(1.), uRun, clamp(below * (1.5 + nA.r), 0., 1.) * .85 * uWet.y);
#endif
  // the paper is soaked: grey stands in it, in stains with an edge
  float stain = nA.r * .7 + nB.r * .3;
  left.rgb *= mix(vec3(1.), MEDIUM == 2 ? vec3(.62, .68, .78) : uAir[1] * 1.12, (.16 + .12 * smoothstep(.40, .46, stain) + .10 * smoothstep(.66, .70, stain)) * uWet.y);
  if (!wSky && uWet.x > .01) {
    float flat_ = smoothstep(.90, .97, wN.y) * smoothstep(150., 90., z), deep = puddle(wW.xz), wet = flat_ * mix(.40 * uWet.x, 1., deep);
    if (wet > .01) { // what stands above it, upside down. There is only this one picture to look it up in: guess how far away the mirrored thing is, look how far away the thing at that spot really is, and guess again
      vec2 rip = (vec2(texture(uNoise, wW.xz * .16 + uTime * .021).a, texture(uNoise, wW.zx * .17 + .3 - uTime * .019).a) - .5) * mix(.17, .050 + .035 * uWet.z, deep);
      vec3 D = normalize(wP), N = normalize(vec3(rip.x, 1., rip.y) * mat3(uBack)), R = reflect(D, N);
      float far = z * 2.2 + 16.;
      vec2 at = v;
      for (int i = 0; i < 3; i++) {
        vec3 S = wP + R * ((far - z) / max(-R.z, .02));
        at = S.xy / -S.z * uCam.zw * .5 + .5;
        far = max(lin(texture(uDepth, clamp(at, .002, .998)).r), z + .5);
      }
      // in a puddle nearly sharp, on wet stone only a soft smear of it
      vec2 soft = px * mix(vec2(1.4, 7.), vec2(.9, 1.2), deep);
      vec4 seen = vec4(0.);
      for (int i = 0; i < 4; i++) seen += texture(uSheet, clamp(at + soft * vec2(float(i & 1) * 2. - 1., float(i) * .67 - 1.), .002, .998)) * .25;
      // in a few strokes laid across, with gaps
      float lay = smoothstep(.26, .40, texture(uNoise, wW.xz * .21 + .5).a * .7 + texture(uNoise, wW.xz * .09).r * .3), k = wet * lay * (.45 + .55 * pow(1. - max(-dot(D, N), 0.), 2.));
      left *= 1. - k;
      laid.rgb += mix(ON_PAPER(seen.rgb * vec3(.80, .86, .94)), uInk, seen.a * .85) * k;
    }
  }
  // it hangs in the air as well, in slanted veils, and takes the far things away
  float veil = texture(uNoise, vec2(v.y * .21 + uTime * .43, (v.x * uRes.x / uRes.y + v.y * (uSlant + uWet.w * .3)) * 1.1)).b, back = (wSky ? .55 : smoothstep(14., 170., z)) * uWet.z * .46;
  left *= 1. - back;
  laid.rgb = laid.rgb * (1. - back) + ON_PAPER(mix(uAir[0], uAir[0] * mix(vec3(1.), uAir[1], .6), veil)) * back;
}
`
export const rain = { head, drawn, groundEnd: ground, roadEnd: ground, wash }

/** What falls, and where it lands. */
export class Rain {
  constructor(S) {
    this.S = S
    this.most = many(S.page, [150, 240, 460])
    this.lines = loose(S, { count: this.most, vs: LINE_VS, fs: LINE_FS, kind: 'rain', order: 62 })
    this.splashes = loose(S, { count: many(S.page, [60, 100, 220]), vs: SPLASH_VS, fs: SPLASH_FS, kind: 'rain', order: 61 })
  }
  frame() {
    const rain = this.S.page.u.uWet.value.z
    this.lines.visible = this.splashes.visible = rain > 0.01
    this.lines.geometry.instanceCount = Math.ceil(this.most * Math.min(1, rain))
  }
  dispose() {
    drop(this.S, this.lines)
    drop(this.S, this.splashes)
  }
}

/** One stroke of the ruler: it slides along itself and nowhere else, so nothing flickers however fast one drives. When it has left the page below it comes back at another place above. Some are near and long, most are far and short, and those pass behind whatever is nearer. */
const LINE_VS = /* glsl */ `
in vec3 position;
uniform vec2 uOut;
flat out vec4 c;
out vec3 q;
void main() {
  float i = float(gl_InstanceID), far = one(i), size = mix(1.15, .30, sqrt(far)) * (.7 + .6 * one(i + .31)), speed = mix(4.6, 2.1, far) * (.9 + .2 * one(i + .57));
  float turn = uTime * speed / (2. + size) + one(i + .73) * 9., n = floor(turn), f = turn - n, asp = uOut.x / uOut.y, lean = uSlant + uWet.w * .34 + (one(i + .91) - .5) * .035;
  vec2 way = normalize(vec2(-lean, -1.)), side = vec2(-way.y, way.x), head = vec2((one(i * 1.7 + n * 3.1) * 2. - 1.) * (asp + abs(lean)) + lean, 1.) + way * (f * (2. + size));
  float px = 2. / uOut.y, wide = mix(1.9, .95, far) * max(1., uOut.y / 760.);
  vec2 p = head - way * size * (position.y * .5 + .5) + side * position.x * (wide * .5 + 1.) * px;
  q = vec3(position.x * (wide * .5 + 1.), position.y * .5 + .5, wide * .5);
  float z = exp2(1.2 + far * 4.6);
  c = vec4(z, one(i + .17), mix(.62, .34, far), 0.);
  vec4 d = projectionMatrix * vec4(0., 0., -z, 1.);
  gl_Position = vec4(p.x / asp, p.y, d.z / d.w, 1.);
}
`
const LINE_FS = /* glsl */ `
flat in vec4 c;
in vec3 q;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  if (away(texture(uDepth, s).r) < c.x) discard;
  float a = smoothstep(q.z + .7, q.z - .5, abs(q.x)) * smoothstep(0., .10, q.y) * smoothstep(1., .55, q.y) * (.75 + .5 * texture(uNoise, vec2(q.y * 1.7 + c.y, c.y * 7.)).g);
  float dark = gloom(s);
  o = vec4(mix(uDrop[0], uDrop[1], dark), a * c.z * mix(.85, 1., dark));
}
`
/** Where a drop lands: a ring that opens, in a puddle a wide one, and three short ticks where it bounced. */
const SPLASH_VS = /* glsl */ `
in vec3 position;
flat out vec3 c;
out vec2 q;
void main() {
  float i = float(gl_InstanceID), T = .42 + .2 * one(i + .4), turn = uTime / T + one(i + .7) * 5., n = floor(turn), f = turn - n;
  const float R = 46.;
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 mid = cameraPosition.xz + normalize(ahead.xz + 1e-4) * R * .38, h = vec2(one(i * 1.3 + n * 7.7), one(i * 2.1 + n * 5.3)), p = mid + (fract(h - mid / R) - .5) * R;
  float y = landY(p) + .05, wet = puddle(p), ring = step(.5, one(i + n * .37));
  vec3 at = vec3(p.x, y, p.y);
  vec4 e;
  if (ring > .5) {
    float r = (.05 + f * mix(.13, .42, wet));
    e = viewMatrix * vec4(at + vec3(position.x, 0., position.y) * r, 1.);
  } else {
    e = viewMatrix * vec4(at, 1.);
    e.xy += vec2(position.x * .11, position.y * .09 + .09);
  }
  q = position.xy;
  c = vec3(f, ring, smoothstep(30., 12., -e.z));
  gl_Position = projectionMatrix * e;
  if (-e.z < 1. || c.z <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}
`
const SPLASH_FS = /* glsl */ `
flat in vec3 c;
in vec2 q;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  if (away(texture(uDepth, s).r) < away(gl_FragCoord.z) - .25) discard;
  float a;
  if (c.y > .5) {
    float r = length(q), w = fwidth(r) + 1e-4;
    a = smoothstep(1.5, .4, abs(r - .86) / w) * (1. - c.x);
  } else { // three ticks that fly apart
    float w = fwidth(q.x) + 1e-4, y = q.y * .5 + .5, x = abs(q.x);
    float t = min(abs(x - .55 * (y * .6 + .4) * (.4 + c.x)), abs(q.x) + .0) / w, up = smoothstep(c.x * 1.1 - .35, c.x * 1.1 - .25, y) * smoothstep(c.x * 1.1 + .35, c.x * 1.1 + .25, y);
    a = smoothstep(1.5, .5, t) * up * (1. - c.x * c.x);
  }
  if (a < .02) discard;
  float dark = gloom(s);
  o = vec4(mix(uDrop[0], uDrop[1], dark), a * c.z * .85);
}
`
