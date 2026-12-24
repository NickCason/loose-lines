// Medium 3: wax crayon on cheap paper. All its rules live here; glsl.js, glsl2.js, marks.js and actors.js only call them from their MEDIUM == 3 branches.
//
// The sheet carries more than usual. rgb is the wax lying on the paper, white where there is none. a is one byte: which crayon drew the outline here (0..7, the theme's accents) times 32, plus how hard it pressed (0..31).
// So a line keeps its colour until the last step, where it is laid over the filling: that is why colour can stray across an outline without dragging the outline along. Pressure 1 means: this is no drawing, it is the fridge.
import * as THREE from 'three'

/** Lines and marks must replace that byte or leave it alone, never mix it. */
export const PEN = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.ZeroFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.ZeroFactor
}
export const SMEAR = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor
}
/** What only this medium asks of a theme. leaf: [x0, z0, x1, z1] the sheet of paper on the fridge door; enamel: colour of the door; tape: [x, z, x, z, width]; ring: [x, z, radius] a mug stood here; print: [x, z, length, angle] a thumb; hole: [x, z, radius, dz] punched twice, dz apart */
export function uniforms(T, V3) {
  const v4 = (a = [], b = [0, 0, 0, 0]) => new THREE.Vector4(...b.map((q, i) => a[i] ?? q)),
    t = T.tape || [0, 1e5, 1, 1e5, 1]
  return {
    uLeaf: { value: v4(T.leaf, [-1e5, -1e5, 1e5, 1e5]) },
    uEnamel: { value: V3(T.enamel ?? 0xbfe3da) },
    uTape: { value: v4(t) },
    uStuck: { value: [v4([...(T.ring || [0, 1e5, 1]), t[4] || 6]), v4(T.print || [0, 1e5, 1, 0]), v4(T.hole || [0, 1e5, 1, 0])] }
  }
}

// ---- vertex: everything in a child's drawing is alive
/** kind (the bone number / 16): 1 hops on the spot, 2 dances: squash, stretch and lean, 3 bends from the root, 4 swims round its own middle, 5 floats, 6 flickers, 7 shivers with cold or joy, 8 is a leg out walking (along z), 9 is an eye: it blinks. Everything keeps time with the tune (108 to the minute; beat is half that), and the beat runs through the world as a wave. */
export const JIG = /* glsl */ `
#if MEDIUM == 3
uniform float uSkySoak;
vec3 jig(vec3 p, int kind, int id, vec4 o0) {
  float ph = dot(o0.xy, vec2(.043, .031)), own = fract(float(id) * .6180339), beat = uTime * 5.6549, H = max(ob(id, 1).y, .5);
  vec3 c = vec3(o0.x, o0.z, o0.y), q = p - c;
  float h = clamp(q.y / H, 0., 1.);
  if (kind == 1) {
    float a = abs(sin(beat * .5 - ph)), land = smoothstep(.34, .0, a), A = clamp(H * .13, .12, 1.1);
    q.y = q.y * (1. - .13 * land + .04 * a) + a * A;
    q.xz *= 1. + .09 * land;
} else if (kind == 2) {
    float a = sin(beat - ph * 2.), s = sin(beat * .5 - ph);
    q.y *= 1. + .045 * a;
    q.xz *= 1. - .022 * a;
    q.x += s * max(q.y, 0.) * .045;
    q.z += s * max(q.y, 0.) * .016;
} else if (kind == 3) {
    float s = sin(beat * .25 - ph + own * 1.6), s2 = sin(beat * .5 - ph * 2. + own * 3.);
    q.x += (s * .16 + s2 * .03) * h * h * H;
    q.z += cos(beat * .25 - ph) * .07 * h * h * H;
    q.y *= 1. + .03 * sin(beat - ph * 2.);
} else if (kind == 4) {
    float a = uTime * (.10 + .09 * own) + sin(uTime * 4.4 + dot(q.xz, vec2(.35))) * .012, k = cos(a), s = sin(a);
    q.xz = vec2(q.x * k + q.z * s, q.z * k - q.x * s);
    q.y += sin(uTime * 1.7 + own * 9.) * 1.1;
} else if (kind == 5) {
    q.x += sin(uTime * .37 + own * 6.) * H * .30;
    q.y += sin(uTime * .9 + own * 9.) * H * .07;
} else if (kind == 6) {
    float a = sin(uTime * 17. + own * 30.) * .5 + sin(uTime * 29. + own * 11.) * .5;
    q.y *= 1. + .20 * a;
    q.x += h * h * H * .24 * sin(uTime * 13. + own * 20.);
    q.z += h * h * H * .16 * cos(uTime * 11. + own * 7.);
} else if (kind == 7) {
    q.x += .05 * H * sin(uTime * 41. + own * 6.);
    q.y += .03 * H * abs(sin(uTime * 23. + own * 3.));
} else if (kind == 8) {
    float a = beat * .5 + o0.y * 1.1, k = 1. - h;
    q.z += sin(a) * k * H * .30;
    q.y += max(cos(a), 0.) * k * H * .16;
} else if (kind == 9) {
    float u = fract(uTime * .29 + own);
    q.y = mix(q.y, H * .5 + (q.y - H * .5) * .07, max(step(abs(u - .5), .018), step(abs(u - .57), .018)));
  }
  return q + c;
}
#endif
`

// ---- fragment: wax
export const WAX = /* glsl */ `
#if MEDIUM == 3
uniform vec4 uLeaf, uTape, uStuck[3];
uniform vec3 uEnamel;
/** crayon number and pressure in one byte; REAL marks what is not drawn at all */ float enc(float who, float press) {
  return (floor(who + .5) * 32. + floor(clamp(press, 0., 1.) * 31. + .5)) / 255.;
}
const float REAL = 1. / 255.;
/** The tooth of the paper: 0 the bottom of a pit, 1 the top of a bump, every height equally common. It belongs to the sheet, not to the world. */ float tooth(vec2 px) {
  return texture(uNoise, px / (uPx * 236.)).g;
}
/** What a crayon leaves behind when it presses this hard: a light hand colours the bumps only, a heavy one fills the pits as well. */ float wax(float press, float t) {
  return smoothstep(1. - press, 1.2 - press, t);
}
/**
 * One go of scribbling. uv: metres on the surface, J: what one pixel right and one pixel up do to uv, ang: which way the hand goes, gap: width of a stroke on the page, go: how far the job has got, 0..1.
 * Strokes run to and fro across a bundle of eight, in one zigzag, and are laid down in that order: half-coloured is half-scribbled. Coming closer they grow, lose heart, and start again at half the size while the other layer covers for them.
 */ float scrib(vec2 uv, mat2 J, float ang, float gap, float phase, float go) {
  const float N = 8.;
  vec2 d = vec2(cos(ang), sin(ang)), c = vec2(-d.y, d.x);
  float Lx = log2(max(length(c * J), 1e-7) * gap * uPx) + phase, Ly = log2(max(length(d * J), 1e-7) * gap * 13. * uPx) + phase, kx = floor(Lx), ky = floor(Ly), f = Lx - kx;
  vec2 q = vec2(dot(uv, c) * exp2(phase - kx), dot(uv, d) * exp2(phase - ky));
  vec4 w = textureLod(uNoise, q * vec2(.021, .085) + phase, 0.);
  q += vec2((w.a - .5) * 1.3, (w.r - .5) * .30);
  float row = floor(q.y);
  q.x += fract(sin(row * 91.7 + kx * 17.3) * 4375.5) * N;
  float bun = floor(q.x / N), x = q.x - bun * N, y = q.y - row;
  vec3 h = fract(sin(vec3(1., 2.3, 3.7) * (bun * 12.9898 + row * 78.233 + kx * 3.71 + phase)) * 43758.5453);
  if (h.x > .5) x = N - x;
  float a = 2. * floor((x - y) * .5 + .5) + y, b = 2. * floor((x + y) * .5 - .5) + 2. - y, at = clamp((go - h.y * .34) / .62, 0., 1.05) * N, e = (w.g - .5) * .20;
  float A = smoothstep(.62, .30, abs(x - a) + e) * step(a, at), B = smoothstep(.62, .30, abs(x - b) + e) * step(b, at), ka = fract(sin((floor(a - y) + bun * 7.) * 41.3) * 917.3), kb = fract(sin((floor(b + y) + bun * 7.) * 57.7) * 731.9);
  float p = max(A * (.84 + .26 * ka), B * (.84 + .26 * kb)) + min(A, B) * .25;
  return p * (.9 + .2 * h.z) * smoothstep(0., .2, f) * smoothstep(1., .8, f);
}
/** A patch of colour: two goes with the crayon, the second across the first and in the next colour along the box. tone: 0 a light hand .. 1 a heavy one. hand: which way it mostly goes, swing: how much that changes from patch to patch. shade: 1 in the shadow of something, where the second go is done in dark blue. */ vec3 crayon(vec3 pig, vec2 uv, mat2 J, float tone, float soak, float seed, float hand, float swing, float shade) {
  vec4 big = textureGrad(uNoise, uv * .037 + seed * 3.7, J[0] * .037, J[1] * .037);
  float t = tooth(gl_FragCoord.xy), t2 = tooth(gl_FragCoord.yx + 77.);
  if (soak < .01) return vec3(1.);
  float ang = hand + (floor(big.a * 3.99) - 1.5) * .5 * swing, go = clamp(soak * 1.1, 0., 1.), P = .80 + .22 * tone + (big.r - .5) * .16;
  float p1 = scrib(uv, J, ang, 15., 0., go * 1.12), p2 = scrib(uv + 3.7, J, ang + .45 + .75 * swing * fract(seed * 7.7 + floor(big.a * 3.99) * .37), 17., .5, go * 1.3 - .3), d1 = wax(p1 * P, t), d2 = wax(p2 * (P - .04), t2), hot = d1 * d2 * smoothstep(.55, 1., tone);
  pig *= mix(vec3(1.), vec3(.70, .68, .90), shade * .7);
  vec3 deep = pig * mix(vec3(1.), pig, .30), next = mix(mix(pig, pig.brg, .10) * mix(1., .93, seed), vec3(.34, .33, .60), shade * .62), col = mix(vec3(1.), mix(pig, deep, tone * .7), d1 * .97);
  col = mix(col, next * mix(vec3(1.), col, .42), d2 * .92);
  col *= 1. - .14 * smoothstep(.45, .95, tone) * max(d1, d2);
  return mix(col, vec3(1.), hot * .16 * smoothstep(.6, .9, big.g * .4 + t * .6)); // pressed hard, wax goes dark and shines
}
/** The kitchen, as seen in anything shiny: warm wall, a window with four panes. */ vec3 kitchen(vec3 r) {
  vec3 c = mix(vec3(.93, .90, .84), vec3(1., .98, .93), smoothstep(-.1, .7, r.y));
  vec2 w = vec2(dot(r, normalize(vec3(.8, 0., -.6))), r.y - .52) / vec2(.30, .24) - vec2(.6, 0.);
  vec2 a = abs(w);
  float in1 = smoothstep(1.06, .94, max(a.x, a.y)) * smoothstep(.03, .09, min(a.x, a.y));
  return c + vec3(.95, 1., 1.05) * in1 * 1.1;
}
/** Real things: a plastic magnet, moulded, a little scratched. */ vec3 plastic(vec3 pig, vec3 n, vec3 at, float dark) {
  vec3 v = normalize(cameraPosition - at), r = reflect(-v, n);
  float f = .05 + .6 * pow(1. - max(dot(n, v), 0.), 4.), l = max(dot(n, uSun), 0.);
  vec3 c = pig * (.50 + .16 * n.y + .46 * l) * (1. - dark * .3);
  return mix(c, kitchen(r), f) + pow(max(dot(r, uSun), 0.), 60.) * .55;
}
/** The door: enamel, a little brighter toward the window, and whoever looks along it sees the kitchen in it. */ vec3 enamel(vec3 at, vec3 n) {
  vec3 v = normalize(cameraPosition - at), r = reflect(-v, n);
  float f = .05 + .58 * pow(1. - max(v.y, 0.), 3.);
  return mix(uEnamel * (1.03 - .11 * smoothstep(-420., 420., at.x * .7 - at.z * .7)), kitchen(r), f);
}
#endif
`
/** Inside drawn(): what is left to pencil. The rivals are pencils, also here. */
export const DRAWN = /* glsl */ `
  { mat2 J = mat2(dFdx(uv), dFdy(uv)); float g = 0.; if (tone > .3) g = ruled(uv, a0, uHatch.x, uHatch.y * (.4 + tone * .6), tone, uHatch.w) * smoothstep(.3, .5, tone); if (tone > .66) g = max(g, ruled(uv, a0 - .95, uHatch.x * 1.1, uHatch.y * (.1 + tone * .55), tone - .3, uHatch.w) * smoothstep(.66, .86, tone)); return vec4(crayon(pig, uv, J, tone, soak, seed, .9, .5, 0.), enc(0., g * uHatch.z)); }`

export const FILL = /* glsl */ `
void main() {
  vec3 n = normalize(vN), dx = dFdx(vW), dy = dFdy(vW), m = abs(n);
  float who = floor(vM.y / 16. + .01), mat = vM.y - who * 16.;
  if (mat > 10.5) {
    if (!gl_FrontFacing) n = -n;
    o = vec4(mat < 11.5 ? plastic(vC.rgb, n, vW, (vC.a - .5) * 2.) : vC.rgb * (.80 + .20 * abs(dot(n, uSun))) * (.97 + .03 * texture(uNoise, vW.xz * .05).g), REAL);
    return;
  }
  bool flat_ = m.y > .72, side = m.x > m.z;
  vec2 uv = flat_ ? vW.xz : side ? vW.zy : vW.xy;
  mat2 J = flat_ ? mat2(dx.xz, dy.xz) : side ? mat2(dx.zy, dy.zy) : mat2(dx.xy, dy.xy);
  float tone = .36 - .36 * dot(n, uSun) + (vC.a - .5) * 2. + (1. - vS) * .10;
  if (!gl_FrontFacing) tone += .25;
  o = vec4(crayon(vC.rgb, uv, J, clamp(tone, 0., 1.), vM.x, vM.z, 1.05 + (vM.z - .5) * 1.6, .6, smoothstep(.62, 1., tone) * .45), enc(who, 0.));
}
`
/** A line of wax: rough at the edges, streaked along its length, heaviest where the hand begins. */
export const LINE = /* glsl */ `
  float st = texture(uNoise, vec2(vL.z * .035, vL.x / max(w, 1.) * .11 + vK.z * 5.)).b; a = smoothstep(w + 1.1, w - 1.5, d + (n.g - .5) * 1.8) * (.86 + .22 * n.r) * (.86 + .24 * st) * (1.06 - .18 * vK.w);`

/** The things that lie on the paper: a strip of tape over the place where it was torn, the ring of a mug, a thumb print in jam, a hole. */
const STUCK = /* glsl */ `
#if MEDIUM == 3
float seg(vec2 p, vec2 a, vec2 b, out float t, out float side) {
  vec2 d = b - a, q = p - a;
  float L = length(d);
  d /= L;
  t = dot(q, d);
  side = q.x * d.y - q.y * d.x;
  return max(-t, t - L);
}
/** 1 on the paper, 0 on the fridge door. e: metres in from the edge, which was cut with blunt scissors */ float leaf(vec2 p, out float e) {
  vec2 c = min(p - uLeaf.xy, uLeaf.zw - p);
  e = min(c.x, c.y) + (texture(uNoise, p * .011).r - .5) * 1.5;
  float w = fwidth(e) + 1e-4, k = smoothstep(-w, w, e);
  vec4 H = uStuck[2];
  float h = min(length(p - H.xy), length(p - H.xy - vec2(0., H.w))) - H.z + (texture(uNoise, p * .05).r - .5) * .35, hw = fwidth(h) + 1e-4;
  e = min(e, h);
  return k * smoothstep(-hw, hw, h);
}
void stuck(vec2 p, inout vec3 c, inout float a) {
  vec4 R = uStuck[0];
  float r = distance(p, R.xy);
  if (r < R.z * 1.3) {
    vec4 n = texture(uNoise, p * .021), m = texture(uNoise, p * .11);
    float d = abs(r - R.z * (1. + (n.a - .5) * .03)) / R.z, k = smoothstep(.050, .046, d + (m.r - .5) * .006) * smoothstep(.18, .25, n.r + (m.a - .5) * .08) * (.26 + .74 * smoothstep(.030, .044, d)) * (.8 + .4 * m.g);
    c *= mix(vec3(1.), vec3(.66, .47, .29), clamp(k * (.95 + .4 * m.r), 0., 1.));
  }
  vec4 F = uStuck[1];
  vec2 f = p - F.xy;
  if (dot(f, f) < F.z * F.z) {
    float cs = cos(F.w), sn = sin(F.w);
    f = vec2(f.x * cs - f.y * sn, f.x * sn + f.y * cs) / F.z * 2.;
    vec4 n = texture(uNoise, p * .035);
    float oval = length(f * vec2(1.45, 1.)), v = length(f * vec2(1.5, 1.) - vec2(0., -.18)) * 11. + 3.2 * sin(f.x * 2.1 + .6) * f.y + (n.r - .5) * 2.;
    float ln = smoothstep(.30, .16, abs(fract(v) - .5)) * smoothstep(1., .72, oval + (n.a - .5) * .3) * smoothstep(.2, .5, n.r + .2);
    c *= mix(vec3(1.), vec3(.90, .42, .44), ln * .5);
  }
  float t, s, L = uStuck[0].w, en = seg(p, uTape.xy, uTape.zw, t, s);
  if (en < 3. && abs(s) < L * 2.) { // torn once, and mended
    vec4 n = texture(uNoise, p * vec2(.045));
    float z = s + (texture(uNoise, vec2(t * .021, .3)).r - .5) * L * 1.1 + (abs(fract(t * .19) - .5) - .25) * .9, w = fwidth(z) + 1e-4, rip = smoothstep(1.15 + w, .5, abs(z)) * step(en, 3.), tear = smoothstep(.34 + w, .16, abs(z)) * step(en, 3.);
    c = mix(mix(c, vec3(1.), rip * .85), vec3(.40, .36, .36), tear * .8);
    float cut = en - .35 * abs(fract(s * 1.6) - .5) + .2, tw = fwidth(cut) + 1e-4, on = smoothstep(tw, -tw, cut) * smoothstep(L * .5 + tw, L * .5 - tw, abs(s));
    c = mix(c, mix(c * vec3(.97, .91, .70), vec3(.98, .91, .66), .30) + .05 * smoothstep(.55, .8, n.a) , on);
    c *= 1. - .16 * on * smoothstep(L * .5 - .35, L * .5, abs(s));
    a = mix(a, a, on);
  }
}
#endif
`
export const GROUND_VS3 = /* glsl */ `
#if MEDIUM == 3
 vId = id;
#endif`
export const GROUND_ID = /* glsl */ `
#if MEDIUM == 3
flat out float vId;
#endif
`
export const GROUND =
  STUCK +
  /* glsl */ `
#if MEDIUM == 3
flat in float vId;
/** Grass, the way it is drawn at the bottom of every page: W W W */ float tufts(vec2 p, float y, vec2 px) {
  vec2 cv = p - cameraPosition.xz;
  float dist = length(cv), kd = clamp(dist / max(cameraPosition.y - y, .8), 1., 5.);
  vec2 d = cv / max(dist, 1e-3), n = vec2(-d.y, d.x), g = p / 5.2, c = floor(g);
  vec3 h = fract(sin(vec3(dot(c, vec2(12.9, 78.2)), dot(c, vec2(39.3, 11.1)), dot(c, vec2(73.1, 52.2)))) * 437.5);
  vec2 q = (fract(g) - .5 - (h.xy - .5) * .5) * 5.2;
  float a = dot(q, d) / kd, x = dot(q, n), mpp = dist * .00125 / uPx * 1.2, w = mpp * 3.1 * uPx, H = .40 + .35 * h.z, W = .20 + .08 * h.x, u = x / W + 2.5;
  if (h.z < .35 || u < 0. || u > 5. || a < -.1 || a > H + .1) return 0.;
  float tri = abs(fract(u * .5) - .5) * 2., yy = tri * H * (.7 + .5 * fract(floor(u * .5) * .37 + h.x));
  return smoothstep(w, w * .3, abs(a - yy) * W / sqrt(W * W + H * H));
}
void main() {
  vec2 uv = vW.xz;
  vec3 n = normalize(vN);
  float in_, on = leaf(uv, in_), sh = texture(uShadow, (uv - uP0.xy) * uP0.zw).r;
  if (on < .5) {
    float s4 = 0.;
    for (int i = 0; i < 4; i++) s4 += texture(uShadow, (uv + vec2(i & 1, i >> 1) * 4. - 2. - uP0.xy) * uP0.zw).r;
    vec3 c = enamel(vW, n) * (1. - .30 * smoothstep(-2.6, 0., in_) * smoothstep(.0, -.05, in_)) * mix(vec3(1.), vec3(.70, .74, .80), (s4 + sh) * .2 * .8);
    o = vec4(c, REAL);
    return;
  } // off the paper: the door, and the shadow the sheet throws on it
  float id = vId, soak = paintAt(uv) * 1.32, dark = smoothstep(.3, .7, sh), tone = clamp(.42 - .34 * dot(n, uSun) + .3 * dark, 0., 1.), a = 0., who = 4.;
  mat2 J = mat2(dFdx(uv), dFdy(uv));
  vec4 b = texture(uNoise, uv * .017);
  float gd = distance(vW, cameraPosition);
  vec3 col = crayon(vC * (.94 + .12 * b.r), uv, J, tone, soak, .37, .9, 1.6, dark);
  if (vG.w > .0) col = mix(col, vec3(1.), vG.w * .5);
  if (id > 1.5 && id < 2.5) {
    if (gd < 90.) a = tufts(uv, vW.y, uRes) * smoothstep(90., 60., gd) * .92;
} else if (id > 4.5 && id < 5.5) {
    who = 2.;
    float v = uv.y / 1.7 + .17 * sin(uv.x * 1.9 + floor(uv.y / 1.7) * 2. + uTime * 2.4), w = fwidth(v) + 1e-5;
    a = smoothstep(3.6 * uPx, 1., abs(fract(v) - .5) / w) * smoothstep(.5, .2, w) * smoothstep(.25, .5, texture(uNoise, uv * .06 + uTime * .02).r) * .9;
} else if (id > 7.5) {
    vec2 g = uv / 1.35, c = floor(g), h = fract(sin(vec2(dot(c, vec2(12.9, 78.2)), dot(c, vec2(39.3, 11.1)))) * 437.5), q = fract(g) - .5 - (h - .5) * .4;
    float an = h.x * 6.28, x = dot(q, vec2(cos(an), sin(an))), y = dot(q, vec2(-sin(an), cos(an))), w = length(fwidth(g));
    if (w < .5 && h.y > .42) {
      a = smoothstep(.10 + w, .07, length(vec2(max(abs(x) - .2, 0.), y)));
      who = floor(h.x * 6.) + 1.;
    }
  }
  stuck(uv, col, a);
  float rl = drawnAt(uv);
  o = vec4(mix(vec3(1.), col, rl), enc(who, a * rl));
}
#else
`
export const ROAD =
  STUCK +
  /* glsl */ `
#if MEDIUM == 3
/** the seven colours, in the order everybody learns them */ vec3 bow(float i) {
  return i < .5 ? vec3(.93, .23, .20) : i < 1.5 ? vec3(.98, .56, .16) : i < 2.5 ? vec3(1., .88, .22) : i < 3.5 ? vec3(.42, .76, .32) : i < 4.5 ? vec3(.28, .64, .90) : i < 5.5 ? vec3(.30, .36, .78) : vec3(.62, .36, .74);
}
void main() {
  vec2 uv = vW.xz, sd = vR.xy;
  float s = sd.x, d = sd.y, w = vR.z, jn = vK.z + (texture(uNoise, vec2(d * .031, .13)).r - .5) * 2.4 + (texture(uNoise, vec2(d * .13, .71)).r - .5) * .7;
  int k = int((jn < 0. ? vK.x : vK.y) + .5);
  vec4 c = texture(uNoise, vec2(s, d) * .031);
  float sh = smoothstep(.3, .7, texture(uShadow, (uv - uP0.xy) * uP0.zw).r), soak = paintAt(uv) * 1.35, tone = .30 + .30 * sh, a = 0., who = 7.;
  mat2 J = mat2(dFdx(sd), dFdy(sd));
  float wob = (texture(uNoise, vec2(s * .011, .3)).r - .5) * .9, wob2 = (texture(uNoise, vec2(s * .017, .7)).r - .5) * .8, e = w * .5 - .5, fd = fwidth(d) + 1e-5;
  vec3 pig = uSurf[k];
  if (k == 3) {
    float u = (d / w + .5) * 7. + (c.r - .5) * .5, i = clamp(floor(u), 0., 6.), l = abs(u - floor(u + .5)) * w / 7.;
    pig = bow(6. - i);
    soak = max(soak, 0.);
    a = smoothstep(3.2 * uPx, .8, l / fd) * step(.4, u) * step(u, 6.6) * .8;
    who = 6.;
  }
  vec3 col = crayon(pig, sd, J, tone, soak, k == 3 ? .13 : .61, k == 3 ? .02 : .10, k == 3 ? .06 : .34, sh);
  float E = max(smoothstep(5.2 * uPx, 2.2 * uPx, abs(abs(d) + wob * sign(d) * .6 - e) / fd) * smoothstep(.0, .12, texture(uNoise, vec2(s * .019, sign(d) * .21)).r), smoothstep(3.4 * uPx, 1.2 * uPx, abs(abs(d) + wob2 - e + .35) / fd) * .8 * smoothstep(.45, .6, texture(uNoise, vec2(s * .017, .5 + sign(d) * .2)).r));
  if (abs(vK.z) < 30.) E = max(E, smoothstep(3.6 * uPx, 1.2 * uPx, abs(jn) / (fwidth(vK.z) + 1e-5)) * .9);
  if (E > a) {
    a = E;
    who = k == 8 ? 1. : 7.;
  } // the edges, and where one colour stops and the next begins
  if (uRoad.y > .5 && k == 0) {
    float i = floor(s / 9.), h = fract(sin(i * 91.7) * 4375.5), x = abs(fract(s / 9.) - .5) * 9. - 1.9 - h * .5, y = abs(d + wob * .7 + (h - .5) * .5) - .30, q = max(x, y), fs = max(fwidth(s), fd);
    float D = smoothstep(.12, -.05, q) * (.62 + .38 * c.r);
    if (D > a) {
      a = D;
      who = 3.;
    }
  }
  stuck(uv, col, a);
  float rl = drawnAt(uv);
  o = vec4(mix(vec3(1.), col, rl), enc(who, a * .95 * rl));
}
#else
`
/** Sky is the blue strip at the top of the page. Everything between it and the ground is air, and air has no colour. */
export const SKY = /* glsl */ `
{
  float el3 = asin(clamp(d.y, -1., 1.));
  if (el3 < -.004) {
    vec3 at = cameraPosition + d * (max(cameraPosition.y, 1.) / max(-d.y, 1e-3));
    o = vec4(enamel(at, vec3(0., 1., 0.)), REAL);
    return;
  }
  vec2 uv = vec2(az * 6.2831853 * 60., el3 * 60.);
  float l3 = 60. / length(vD);
  mat2 J = mat2(vec2(length(dFdx(vD)) * l3, 0.), vec2(0., length(dFdy(vD)) * l3));
  float rag = texture(uNoise, vec2(az * 9., .37)).r * .10 + texture(uNoise, vec2(az * 41., .11)).r * .05, strip = smoothstep(.0, .012, el3 - .25 - rag);
  vec3 c3 = vec3(1.);
  if (strip > .0) c3 = mix(c3, crayon(mix(uSkyLow, uSkyTop, smoothstep(.3, .7, el3)), uv, J, .35, uSkySoak * 1.25, .24, .18, .3, 0.), strip);
  float rl3 = smoothstep(.0, 1., uReveal.z / 130. - b.r * .8);
  o = vec4(mix(vec3(1.), c3, rl3), enc(2., 0.));
  return;
}
`

/** The last step: filling, a little out of place; outlines over it, in their own crayons; both of them on real, bumpy, flecked, cheap paper. */
export const PAGE = /* glsl */ `
#if MEDIUM == 3
int at(vec2 q) {
  return int(texelFetch(uSheet, clamp(ivec2(q * uRes), ivec2(0), ivec2(uRes) - 1), 0).a * 255. + .5);
}
float near(vec2 q) {
  return 1. - texture(uDepth, q).r;
} // goes with 1 / distance, so any flat thing is a flat slope here and never makes an edge
void main() {
  vec2 px = 1. / uRes, g = v * uRes / uPx;
  float k = uOut.y / uRes.y;
  vec4 nA = texture(uNoise, g / 300.), nB = texture(uNoise, g / 118. + uBoil * .37);
  int here = at(v);
  // ---- colour runs over the lines, one stroke at a time: only where something ends, or every scribble on the page would fall to pieces
  float turn_ = floor(nA.a * 3.) * 1.05 + .5;
  vec2 hand = vec2(cos(turn_), sin(turn_));
  float lane = dot(g, vec2(-hand.y, hand.x)) / 12. + (nB.r - .5) * 1.4, r1 = fract(sin(floor(lane) * 91.7 + turn_ * 7.) * 4375.5);
  vec2 q0 = v + (nA.ra - .5) * 1.6 * uMix.x * uPx * px, q = q0 + hand * (r1 - .5) * (1. + 9. * pow(abs(r1 - .5) * 2., 5.)) * uMix.x * 1.9 * uPx * px;
  float z0 = near(q0), zq = near(q);
  if (abs(z0 - zq) < .07 * max(z0, zq) || at(q) % 32 == 1) q = q0;
  if (here % 32 == 1 || at(q) % 32 == 1) q = v;
  vec3 w = texture(uSheet, q).rgb;
  // ---- outlines of whatever stands in front of something else, drawn with an unsteady hand
  vec2 l = v + (nB.ra - .5) * 4.6 * uPx * px;
  float z = near(l), far = smoothstep(.006, .0012, z), R = mix(3.0, 1.7, far) * uPx;
  vec2 e = px * max(R, 1.);
  float a = near(l + vec2(e.x, 0.)), b = near(l - vec2(e.x, 0.)), c = near(l + vec2(0., e.y)), d = near(l - vec2(0., e.y)), top = max(max(a, b), max(max(c, d), z));
  vec2 t = l;
  if (a >= top) t = l + vec2(e.x, 0.);
  else if (b >= top) t = l - vec2(e.x, 0.);
  else if (c >= top) t = l + vec2(0., e.y);
  else if (d >= top) t = l - vec2(0., e.y);
  float ed = max(abs(a + b - 2. * z), abs(c + d - 2. * z)) / max(top, 1e-6), P = smoothstep(.05, .20, ed) * smoothstep(.06, .24, nB.r + .14) * (.84 + .22 * nA.r) * mix(1., .80, far);
  int who = at(t);
  if (who % 32 == 1) P = 0.;
  int A = at(v + (nB.ga - .5) * 1.2 * uPx * px);
  float S = A % 32 == 1 ? 0. : float(A % 32) / 31.;
  int cr = S >= P * .8 ? A >> 5 : who >> 5;
  P = max(P, S);
  // ---- the margin nobody bothered with
  vec2 cc = abs(v * 2. - 1.);
  float asp = uRes.x / uRes.y, vg = smoothstep(.80, 1.04, max(cc.x, cc.y * (asp > 1. ? .97 : 1.02)) + (r1 - .5) * .16 + (nA.r - .5) * .22) * uMix.w;
  bool real = here % 32 == 1;
  if (!real) {
    w = mix(w, vec3(1.), step(.5, vg));
    P *= 1. - .6 * vg;
  }
  if (uSpeed.z > .001) {
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 15., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 9.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * rr / 15. * uRes.y, ray = smoothstep(3.4 * uPx, 1., f) * step(.58, h) * smoothstep(.26 + h * .3, .8, rr) * uSpeed.z;
    if (ray * .8 > P) {
      P = ray * .8;
      cr = 1 + int(h * 37.) % 3 * 2 % 5;
    }
  }
  // ---- the heel of a small hand has been here: some lines are dragged a little to the right
  {
    float zone = smoothstep(.58, .80, nA.a);
    if (zone > .01) {
      vec2 o1 = vec2(-(5. + 17. * texture(uNoise, vec2(g.x / 700., g.y / 61.)).r), 2.5) * uPx * px;
      int M = at(v + o1);
      if (M % 32 > 3 && !real) w *= mix(vec3(1.), uAcc[M >> 5] * .55 + .38, float(M % 32) / 31. * zone * .42);
    }
  }
  // ---- wax meets paper
  vec2 G = gl_FragCoord.xy / k;
  float T = tooth3(G), ink = cr == 0 ? smoothstep(.25, .8, P) * (.80 + .2 * T) : wax3(P, T);
  vec4 f1 = texture(uNoise, G / (uPx * 610.)), f2 = texture(uNoise, G.yx / (uPx * 190.) + .3);
  float fleck = smoothstep(.955, .985, texture(uNoise, G / (uPx * 420.) + .13).g) * step(.55, f1.a);
  vec3 paper = uPaper * (1. + (T - .5) * uMix.z * .55 + (f2.r - .5) * uMix.z * .3) * mix(vec3(1.), vec3(.86, .80, .76), fleck * .5);
  if (real) {
    vec3 s = w;
    o = vec4(mix(s, uAcc[cr] * .9, ink), 1.);
} else {
    vec3 lc = uAcc[cr];
    w *= 1. - .05 * (1. - T) * (1. - w);
    o = vec4(paper * mix(w, lc * mix(vec3(1.), w, .30), ink), 1.);
  }
  if (uFade > 0.) {
    float kf = smoothstep(uFade * 1.3 - .3, uFade * 1.3, nA.r * .6 + nB.r * .4);
    o.rgb = mix(paper, o.rgb, kf);
  }
  o.rgb = impact(o.rgb, v);
}
#else
`
export const PAGE_HEAD = /* glsl */ `
#if MEDIUM == 3
float tooth3(vec2 px) {
  return texture(uNoise, px / (uPx * 236.)).g;
}
float wax3(float press, float t) {
  return smoothstep(1. - press, 1.2 - press, t);
}
#endif
`

// ---- what flies about: each takes the material the other media use and makes it wax
const BOW = /* glsl */ `
vec3 bow(float i) {
  return i < .5 ? vec3(.93, .23, .20) : i < 1.5 ? vec3(.98, .56, .16) : i < 2.5 ? vec3(1., .85, .20) : i < 3.5 ? vec3(.38, .74, .30) : i < 4.5 ? vec3(.26, .60, .92) : i < 5.5 ? vec3(.66, .38, .80) : vec3(1., .50, .72);
}
`
/** Tyre marks: four tyres, four crayons. */
export function marks(mat, page) {
  mat.defines = { MEDIUM: 3 }
  mat.fragmentShader =
    page.head +
    WAX +
    /* glsl */ `
in vec4 v;
in float f;
flat in int c;
out vec4 o;
uniform vec3 uTint[8];
void main() {
  vec4 n = texture(uNoise, vec2(v.x * .05, v.y * .07 + float(c) * .13)), m = texture(uNoise, vec2(v.x * .31, v.y * .16 + float(c) * .31));
  float P = (.52 + .62 * v.z) * smoothstep(1.08, .66, abs(v.y) + (m.r - .5) * .55) * (.80 + .34 * n.b);
  o = vec4(uTint[c] * (1. - .12 * v.z), wax(P, tooth(gl_FragCoord.xy)) * .96);
}
`
}
/** Smoke is a spiral, drawn from the inside out. */
export function puffs(mat, page) {
  mat.fragmentShader =
    page.head +
    BOW +
    /* glsl */ `
in vec2 q;
in vec4 k;
in vec4 c;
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
  vec4 n = texture(uNoise, q * .11 + k.y * 7. + uBoil * .13);
  float r = length(q) + (n.r - .5) * .22, th = atan(q.y, q.x) * (k.y > .5 ? 1. : -1.) / 6.2831853 + .5, u = r * 2.7 - th + (n.a - .5) * .3, i = floor(u), fw = max(fwidth(r) * 2.7, 1e-4), dr = abs(fract(u) - .5) / fw, sc = min(1., .16 / fw / 3.), px = uPx * uView.y / uRes.y, w = clamp(.17 / fw, 1.5, 6.5 * px);
  float len = (i + .5 + th) / 2.7, P = smoothstep(w + 1.2, w - 1.4, dr) * step(-.5, i) * smoothstep(.98, .86, r) * step(len, k.x * 2.6 + .28) * (1.1 - .15 * n.g), body = smoothstep(.95, .75, r) * .34 * step(r, k.x * 3. + .3);
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  P = max(P, body) * (1. - smoothstep(.45, 1., k.x)) * smoothstep(-.05, .3, z - vz) * smoothstep(.4, 1.6, vz);
  float t = texture(uNoise, gl_FragCoord.xy / (px * 236.)).g, a = smoothstep(1. - P, 1.2 - P, t);
  if (a < .02) discard;
  o = vec4(uPaper * mix(c.rgb, c.rgb * c.rgb, .25), a * k.z);
}
`
}
/** Whatever you hit is glad about it: stars, hearts, loops and exclamation marks. */
export function splinters(mat, page) {
  mat.blending = THREE.NoBlending
  mat.transparent = true
  mat.vertexShader =
    page.head +
    /* glsl */ `
in vec2 aQ;
in vec4 iP, iV, iD;
out vec2 q;
flat out vec4 h;
out float gone;
void main() {
  float age = uTime - iP.w;
  if (age <= 0. || age > 3.4) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 r = rnd4(iD.w);
  float G = 13., gy = landY(iP.xz + iV.xz * .7) + .35, vy = iV.y + 2.5, t1 = (vy + sqrt(max(vy * vy + 2. * G * (iP.y - gy), .01))) / G, t = min(age, t1), u = max(age - t1, 0.), fly = t + (1. - exp(-u * 3.)) * .25;
  float hop = abs(sin(u * 7.)) * exp(-u * 2.6) * 1.1;
  vec3 c = vec3(iP.x + iV.x * fly, age < t1 ? iP.y + vy * t - .5 * G * t * t : gy + hop, iP.z + iV.z * fly);
  float s = (.26 + iV.w * 1.15) * smoothstep(0., .10, age) * smoothstep(3.4, 2.7, age), an = (r.x - .5) * 9. * (t + (1. - exp(-u * 4.)) * .15);
  q = vec2(aQ.x * 2. - 1., aQ.y);
  vec2 e = vec2(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an)) * s;
  vec4 v = viewMatrix * vec4(c, 1.);
  v.xy += e;
  gl_Position = projectionMatrix * v;
  h = vec4(floor(r.y * 6.999), floor(r.z * 5.), r.w, s);
  gone = 0.;
}
`
  mat.fragmentShader =
    page.head +
    WAX +
    BOW +
    /* glsl */ `
in vec2 q;
flat in vec4 h;
in float gone;
out vec4 o;
void main() {
  vec2 p = q * 1.12 + (texture(uNoise, q * .09 + h.z * 5. + uBoil * .11).ra - .5) * .16;
  float d, open = 0.;
  if (h.y < 2.5) {
    float a = atan(p.x, p.y), k = 6.2831853 / 5., f = abs(mod(a + k * .5, k) - k * .5);
    vec2 s = length(p) * vec2(sin(f), cos(f));
    vec2 A = vec2(0., .95), B = .40 * vec2(sin(k * .5), cos(k * .5)), e = B - A;
    d = dot(s - A, normalize(vec2(-e.y, e.x)));
} else if (h.y < 3.5) {
    vec2 s = vec2(abs(p.x), p.y) * .62 + vec2(0., .52);
    d = (s.y + s.x > 1.) ? length(s - vec2(.25, .75)) - .354 : min(length(s - vec2(0., 1.)), length(s - .5 * max(s.x + s.y, 0.))) * sign(s.x - s.y);
} else {
    open = 1.;
    float a = atan(p.y, p.x) / 6.2831853 + .5, u = length(p) * 2.6 - a;
    d = length(p) > .9 ? 1. : (abs(fract(u) - .5) - .16) * .38;
  }
  float w = fwidth(d) + 1e-4, line = smoothstep(5.2 * uPx + 1., 2.6 * uPx, abs(d) / w);
  if (d > w * 4. * uPx) discard;
  vec3 c = bow(h.x);
  float t = tooth(gl_FragCoord.xy), in1 = wax(.86 * smoothstep(w, -w, d), t);
  if (open > .5) {
    if (in1 < .2) discard;
    o = vec4(c, enc(0., 0.));
    return;
  }
  float who = h.x < .5 ? 1. : h.x < 2.5 ? 3. : h.x < 3.5 ? 4. : h.x < 4.5 ? 2. : h.x < 5.5 ? 6. : 1.;
  o = vec4(mix(vec3(1.), c, in1), enc(who, line * .95));
}
`
}
/** The shadow under the car, in the dark blue crayon. */
export const SHADOW = /* glsl */ `
#if MEDIUM == 3
void main() {
  vec2 p = abs(q), m = q * vec2(1.45, 2.85);
  mat2 J = mat2(dFdx(m), dFdy(m));
  float n = texture(uNoise, q * .21).r, d = length(max(p - vec2(.46, .62), 0.) / vec2(.50, .36)) + (n - .5) * .30, k = smoothstep(1., .82, d), s = max(scrib(m, J, .62, 11., 0., 1.4), scrib(m + 3., J, 1.35, 12., .5, 1.4));
  o = vec4(mix(vec3(1.), vec3(.40, .38, .56), wax(max(s, .55 * smoothstep(.5, .0, d)) * .86 * k, tooth(gl_FragCoord.xy))), 0.);
}
#else
`
