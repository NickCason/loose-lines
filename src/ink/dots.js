// A comic on newsprint: a loaded brush, solid blacks, and four printing plates that never quite line up. Starts from medium 0; see docs/INK.md.
//
// The sheet carries plates, not colours: r, g and b say how much of the paper cyan, magenta and yellow have left white, a is the black plate. The last step inks each plate and lays them over each other, each a little out of place.
// Dots are round and of one size on the page, whatever they lie on, but their middles belong to the surface: they stick to it, and as it comes closer new dots grow in between the old ones.
// Nothing here knows a particular sheet. A map may cut its world into panels: theme.panels = [{ box: [x0, z0, x1, z1], sky: [low, high], ground, mood, kind }], and theme.press = [[x, z], ...] places on the road whose colour prints the sky of the panel they lie in.

/** Materials for g.material(n, ...) beyond the kit's own. */
export const STUFF = { sky: 12, black: 13, card: 14, chrome: 15, flat: 16, scene: 17 } // the sheet a panel is printed on; solid ink; paper and letters; polished metal; pigment without light or shade; what is painted on the sheet
/** What a panel's floor looks like (panel.kind) */
export const FLOOR = { street: 0, quay: 1, marble: 2, lava: 3, space: 4, roof: 5, print: 6 }
const PANELS = 11,
  PRESS = 6, // panels, and places in each of them that count for its sky
  MAP = 256

export function uniforms(T, V3, THREE) {
  const P = T.panels || [{ box: [-1e5, -1e5, 1e5, 1e5] }],
    all = (fn) => Array.from({ length: PANELS }, (_, i) => fn(P[i] || { box: [9e5, 9e5, 9e5, 9e5] }, i)),
    v4 = (...a) => new THREE.Vector4(...a),
    lo = [0, 1].map((k) => Math.min(...P.map((p) => p.box[k])) - 20),
    size = [0, 1].map((k) => Math.max(...P.map((p) => p.box[k + 2])) + 20 - lo[k]),
    near = new Uint8Array(MAP * MAP).map((_, i) => {
      const x = lo[0] + (((i % MAP) + 0.5) / MAP) * size[0],
        z = lo[1] + ((Math.floor(i / MAP) + 0.5) / MAP) * size[1],
        e = P.map(({ box: b }) => Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z))
      return e.indexOf(Math.max(...e))
    }),
    where = new THREE.DataTexture(near, MAP, MAP, THREE.RedFormat)
  where.needsUpdate = true
  return {
    uWhere: { value: where }, // which panel is the nearest: looked up, because a loop over all of them in every shader is what a weak card chokes on
    uWhereAt: { value: v4(...lo, 1 / size[0], 1 / size[1]) },
    uPan: { value: all((p) => v4(...p.box)) },
    uPanA: { value: all((p) => V3(p.sky?.[0] ?? T.skyLow)) },
    uPanB: { value: all((p) => V3(p.sky?.[1] ?? T.skyTop)) },
    uPanC: { value: all((p) => V3(p.ground?.[0] ?? 0xffffff)) },
    uPanD: { value: all((p) => V3(p.ground?.[1] ?? 0xffffff)) },
    uPanE: { value: all((p) => V3(p.road ?? 0xffffff)) },
    uMood: { value: all((p) => v4(p.night ?? 0, p.kind ?? 0, p.stars ?? 0, 0)) }, // how much black there is, what the floor is, stars
    uPress: {
      value: all((p) => {
        const own = (T.press || []).filter(([x, z]) => x > p.box[0] && x < p.box[2] && z > p.box[1] && z < p.box[3])
        return Array.from({ length: PRESS }, (_, k) => own[Math.floor(((k + 0.5) * own.length) / PRESS)] || [9e5, 9e5])
      }).flatMap((l) => l.map(([x, z]) => new THREE.Vector2(x, z)))
    },
    uNowhere: { value: 0 }, // 1: the reader is in outer space
    uHere: { value: 0, suns: P.map((p) => new THREE.Vector3(...(p.sun || T.sun)).normalize()) }, // the panel the reader is in, -1 between two; and where the light comes from in each
    uGo: { value: v4(0, 0, 0, 0) } // how far the reader moves in a sixtieth of a second
  }
}

/** Once a frame: where is the reader, and how far has he come since the last one? A cut from one camera to another is not speed. */
export function frame({ u }, { position: c }) {
  const go = u.uGo.value,
    was = (go.was ||= c.clone()),
    d = [c.x - was.x, c.y - was.y, c.z - was.z],
    cut = Math.hypot(...d) > 2.5
  go.set(...[go.x, go.y, go.z].map((v, i) => (cut ? 0 : v + (d[i] - v) * 0.3)), 0)
  was.copy(c)
  const inside = (p, out = 0) => c.x > p.x - out && c.x < p.z + out && c.z > p.y - out && c.z < p.w + out
  let here = c.y > 90 ? -1 : u.uPan.value.findIndex((p) => inside(p))
  if (here < 0 && c.y < 90) here = u.uPan.value.findIndex((p, i) => u.uMood.value[i].y === FLOOR.space && inside(p, 18)) // space begins as soon as you have left wherever you were
  u.uHere.value = here
  u.uNowhere.value = here >= 0 && u.uMood.value[here].y === FLOOR.space ? 1 : 0
  if (here >= 0 && u.uHere.suns[here]) u.uSun.value.copy(u.uHere.suns[here])
}

export const dispose = (u) => u.uWhere.value.dispose()

export const head = /* glsl */ `
uniform vec4 uPan[${PANELS}], uMood[${PANELS}], uGo, uWhereAt;
uniform vec3 uPanA[${PANELS}], uPanB[${PANELS}], uPanC[${PANELS}], uPanD[${PANELS}], uPanE[${PANELS}];
uniform vec2 uPress[${PANELS * PRESS}];
uniform sampler2D uWhere;
uniform int uHere;
uniform float uNowhere;
/** The panel nearest to p. e: metres in from its frame, negative outside */ int panelBy(vec2 p, out float e) {
  int k = int(textureLod(uWhere, (p - uWhereAt.xy) * uWhereAt.zw, 0.).r * 255. + .5);
  vec2 a = min(p - uPan[k].xy, uPan[k].zw - p);
  e = min(a.x, a.y);
  return k;
}
/** How much of panel k's sky has been printed: as much as you have drifted under it. */ float skySoak(int k) {
  float s = 0.;
  for (int i = 0; i < ${PRESS}; i++) s += paintAt(uPress[k * ${PRESS} + i]);
  return clamp(s * ${(2.5 / PRESS).toFixed(4)}, 0., 1.35);
}
`

/** Vertex shaders of the paper and the pen: whatever belongs to a panel the reader cannot see into is not drawn at all. */
export const vertex = /* glsl */ `
/** Is what stands at p in a panel that is shut? The one the reader is in, and those whose frame is close by, are open. In outer space there is nothing but outer space. k: the nearest panel, e: metres in from its frame */ bool shut(vec2 p, out int k, out float e) {
  k = panelBy(p, e);
  if (cameraPosition.y > 90.) return false; // the whole page, from above
  if (uNowhere > .5) return k != uHere || e < -2.;
  vec2 c = cameraPosition.xz;
  return e > 0. && k != uHere && length(max(max(uPan[k].xy - c, c - uPan[k].zw), 0.)) > 60.;
}
`
export const fillVertexEnd = /* glsl */ `
{
  int k;
  float e;
  if (shut(id == 0 ? position.xz + aN.xz * 3. : o0.w > 1.5 ? gAt0.xz : o0.xy, k, e)) gl_Position = vec4(2., 2., 2., 1.); // a sheet belongs to the side it is printed on
  if (mat > 11.5 && mat < 12.5 || mat > 16.5 && mat < 17.5) { // printed inside, blank behind
    vM.x = e < -1. ? 0. : skySoak(k);
    vM.z = e < -1. ? 0. : uMood[k].x;
    if (id == 0 && (uNowhere > .5 || cameraPosition.y > 90. && abs(uMood[k].y - ${FLOOR.space}.) < .5)) gl_Position = vec4(2., 2., 2., 1.); // outer space has walls only for the neighbours
  }
}
`

// ---- everything a fragment can be printed with
// A weak card needs seconds to translate long shaders, and every call of a function is a copy of it. So whoever prints works out first what it is that he wants, and calls print() once.
export const hatch = /* glsl */ `
/** Three plates at once. t: how much of the paper each of them is to cover. uv: metres on the surface. J: what one pixel right and one pixel up do to uv. go: how far uv slides past in a sixtieth of a second.
 * Dots stand in lines. The lines are GAP apart on the page, and so are the dots in a line, whatever the surface does: each distance is halved as often as that takes. Coming closer, new lines grow between the old ones and new dots between the old ones, and nothing that is there ever moves. A pixel asks the line that reaches it for the dot that reaches it, and that is all.
 * What slides past too fast to be seen as dots is drawn out into dashes along the way. */ vec3 dots(vec2 uv, mat2 J, vec2 go, float gap, vec3 t) {
  vec2 gx = vec2(J[0].x, J[1].x), gy = vec2(J[0].y, J[1].y);
  float P = gap * uPx;
  vec2 m = clamp(abs(go) * inversesqrt(vec2(dot(gx, gx), dot(gy, gy)) + 1e-14) * 3. / P, 1., 40.);
  float long_ = max(m.x, m.y), blur = clamp(min(m.x, m.y) * .4 - .5, 0., .6); // blur: what slides both ways at once has no one way to draw a dash along, so it pales
  bool turned = long_ > 1. ? m.x > m.y : dot(gx, gx) < dot(gy, gy); // the lines run along the way, or where uv changes least
  vec2 gp = turned ? gy : gx, gr = (turned ? gx : gy) * long_, c = turned ? uv.yx : uv; // dashes are dots on a surface that has been squeezed
  float a = max(dot(gp, gp), 1e-14), det = gp.x * gr.y - gp.y * gr.x;
  // x: from line to line, y: along the line. Every size s is a power of two, and a pair of lines, an old one and a new one, is 2 s wide
  vec2 L = .5 * log2(vec2(a, max(det * det / a, 1e-14)) * P * P), k = floor(L), f = L - k, keep = clamp(1.16 - 1.32 * f, 0., 1.), per = exp2(-1. - k), g = exp2(-f) * 2. * P, third = (.33333 - fract(k * .5) * 1.33333) * (turned ? -1. : 1.);
  vec3 want = (t * step(.02, t) + clamp(t - .6, 0., 1.) * 3. + step(.94, t) * 99.) * (g.x * g.y / (3.14159 * (1. + keep.x) * (1. + keep.y))); // the square of the radius a dot needs
  g *= g;
  vec2 bias = (1. - keep) / g;
  // the plates lie a third of a pair apart, and a third stays a third however often it is halved
  vec3 l = c.x * per.x + vec3(-third.x, 0., third.x), d = l - round(l);
  bvec3 young = greaterThan(abs(d), .25 + want * bias.x);
  d = mix(d, fract(l) - .5, young);
  want *= mix(vec3(1.), vec3(keep.x), young);
  l = c.y * per.y + vec3(third.y, 0., -third.y) - d * (dot(gr, gp) / a * per.y / per.x);
  if (long_ > 1.5) l += fract(sin(round((c.x - d / per.x) * 1024.) * .0137) * 437.5) * 64. * per.y; // every line has a start of its own, or the dashes would stand in bars across the road
  vec3 e = l - round(l);
  young = greaterThan(abs(e), .25 + want * bias.y);
  e = mix(e, fract(l) - .5, young);
  want *= mix(vec3(1.), vec3(keep.y), young);
  vec3 i = inversesqrt(want * 4. + .01);
  return mix(clamp((want - d * d * g.x - e * e * g.y) * i + min(want * i * 1.4, .5), 0., 1.), t, blur);
}
/** Strokes of a loaded brush, side by side: the darker, the fatter, until they run together into black. That is how a comic gets from light to shadow. */ float feather(vec2 uv, mat2 J, vec2 go, float ang, float gap, float t) {
  if (t < .01) return 0.;
  if (t > .99) return 1.;
  vec2 d = vec2(cos(ang), sin(ang)), n = vec2(-d.y, d.x);
  float x = dot(uv, n), P = gap * uPx, L = log2(max(length(n * J), 1e-7) * P), k = floor(L), f = L - k, per = exp2(-1. - k), keep = clamp(1.16 - 1.32 * f, 0., 1.);
  t = mix(t, step(.45, t), clamp(abs(dot(go, n)) * per * 4. - .8, 0., 1.)); // strokes that go by faster than the eye can follow would only flicker: at speed there is black, and there is white
  vec4 z = textureLod(uNoise, vec2(dot(uv, d) / 17., x / 30.) * per, 0.);
  float l = x * per + (z.r - .5) * .45, i = round(l), thick = t * 1.3 + (z.b - .5) * .34, own = 1.;
  if (abs(l - i) > .25 + thick * (1. - keep) * .25) { // the new stroke between two old ones
    i = floor(l) + .5;
    own = keep;
  }
  thick = min(thick - .3 * fract(sin(i / per * 6.4949) * 43758.5453), 1.2) * own / (1. + keep);
  return clamp((thick - abs(l - i) * 2.) * P * exp2(-f) + .5, 0., 1.) * step(.04, thick);
}
/**
 * The whole of the printing: the inker's black, and three plates.
 * pig: the colour it should come out as. tone: 0 light to 1 dark, black: the tone at which it goes solid. brush: angle and distance of the strokes, and how black it has to be in any case.
 * Returns what the sheet wants: how white each plate leaves the paper, and the ink.
 */ vec4 print(vec3 pig, vec2 uv, mat2 J, vec2 go, float tone, float black, vec3 brush, float soak, float seed, float fade) {
  vec4 b = texture(uNoise, uv * .043 + seed * 3.7);
  float ink = feather(uv, J, go, brush.x, brush.y, max(brush.z, clamp((tone + (b.r - .5) * .12 - black) * 4.2 + 1., 0., 1.))) * (1. - fade * .55);
  if (soak < .01 || ink > .985) return vec4(1., 1., 1., ink); // under solid black nobody sees the colour
  vec3 cov = (1. - pig) * (1. - fade * .45);
  cov += (1. - cov) * clamp(tone * 2.6 - .65, 0., 1.) * vec3(.34, .20, .02);
  cov *= .7 + .3 * clamp(tone * 5. - .1, 0., 1.);
  cov *= smoothstep(vec3(.46, .24, .04), vec3(.80, .54, .30), vec3(soak + (b.a - .5) * .12)); // yellow comes first, then magenta, then cyan: one plate after the other
  return vec4(1. - dots(uv, J, go, 9.5, cov), ink);
}
`
/** Rivals and whatever else comes through the shared entrance. A rival is a pencil drawing, here too: grey strokes, no black. */
export const drawn = /* glsl */ `
#ifdef RIVAL_CAR
{
  vec4 p = print(pig, uv, mat2(dFdx(uv), dFdy(uv)), vec2(0.), tone * .8, 9., vec3(0.), soak, seed, fade);
  float g = tone > .28 ? ruled(uv, a0, 7.5, .45 + tone * 1.1, tone, .1) * smoothstep(.28, .5, tone) : 0.;
  return vec4(p.rgb, g * .85);
}
#endif
return print(pig, uv, mat2(dFdx(uv), dFdy(uv)), vec2(0.), tone, .72, vec3(.22 + (seed - .5) * .7, 8., 0.), soak, seed, fade);
`
export const fill = /* glsl */ `
in vec3 vW, vN;
in vec4 vC, vM;
in float vS;
out vec4 o;
void main() {
  vec3 n = normalize(vN), dx = dFdx(vW), dy = dFdy(vW), m = abs(n);
  bool front = gl_FrontFacing, level = m.y > .72, side = m.x > m.z;
  if (!front) n = -n;
  vec2 uv = level ? vW.xz : side ? vW.zy : vW.xy, go = level ? uGo.xz : side ? uGo.zy : uGo.xy;
  mat2 J = level ? mat2(dx.xz, dy.xz) : side ? mat2(dx.zy, dy.zy) : mat2(dx.xy, dy.xy);
  int mat = int(vM.y + .5);
  float soak = vM.x, seed = vM.z, fade = vM.w, tone = .24, black = 9.; // paper, letters, pictures: no light, no shade
  vec3 pig = vC.rgb, brush = vec3(.22 + (seed - .5) * .7, 8., 0.);
  if ((mat == 12 || mat == 17) && torn(vW)) discard;
  if (mat == 13 || mat == 12 && !front) { // solid ink; and the back of a sheet, which is blank
    o = vec4(1., 1., 1., mat == 13 ? 1. - fade * .5 : 0.);
    return;
  }
  if (mat == 12) { // the sheet a panel is printed on: its sky, with more and more colour toward the top
    float h = clamp(vW.y / 56., 0., 1.), night = seed * mix(1., .45, smoothstep(.3, 1., soak)); // night is a bottle of ink, and colour pushes it back
    vec4 b = textureLod(uNoise, uv * .012, 0.);
    pig = mix(vec3(1.), pig, clamp(.06 + 1.1 * h + b.a * .12, 0., 1.));
    brush = vec3(.04, 13., night > .01 ? smoothstep(1.05 - night, 1.45 - night * .6, h + (b.r - .5) * .34) : 0.);
  } else if (mat == 5) fade *= .4; // a light that is on
  else if (mat < 14) {
    tone = .30 - .46 * dot(n, uSun) + (vC.a - .5) * 2. + (1. - vS) * .06;
    black = mat == 2 ? .5 : .6;
    if (mat == 1) { // glass: black, with two slashes of light in it
      float q = fract((uv.x + uv.y * .8) * .55 + seed);
      bool glint = q > .30 && q < .40 || q > .46 && q < .49;
      pig = glint ? vec3(1.) : pig;
      tone = glint ? .1 : tone + .42;
    }
  } else if (mat == 15) { // chrome: black, white and a little blue, in bands
    vec3 r = reflect(normalize(vW - cameraPosition), n);
    float y = r.y + .10 * sin(r.x * 5. + r.z * 3.);
    pig = mix(pig, vec3(1.), clamp(abs(y) * 3.3 - 1., 0., 1.));
    tone += .30 * clamp(-y * 1.7 - .2, 0., 1.);
    black = .72;
    brush.z = clamp(y * 25. + .5, 0., 1.) * clamp(4. - y * 25., 0., 1.);
  }
  o = print(pig, uv, J, go, tone, black, brush, soak, mat > 11 ? .5 : seed, fade);
}
`

// ---- strokes: a brush, not a pen. Fat in the middle, pointed at the ends, black all the way
export const lineVertex = /* glsl */ `
  if (aX.w > .5) { // lettering faces somewhere, and is not there for whoever stands behind it, wherever it has been carried
    float way = (floor(aX.w + .5) - 1.) / 126. * 6.2831853;
    if (dot(vec2(sin(way), cos(way)), cameraPosition.xz - A.xz - (o0.w > 1.5 ? ob(id, 5).xz : vec2(0.))) < 0.) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
  }
  int panel;
  float inside;
  if (shut(id > 0 ? o0.xy : (aA.xz + aB.xz) * .5, panel, inside)) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
`
export const lineWidth = /* glsl */ `
  px *= (1.15 + 1.25 * near) * ((kc & 7) == 3 ? .85 : .62 + .75 * sin(3.14159 * clamp(T, 0., 1.))); // number 3 is the letterer's pen: the same width all the way
`
export const line = /* glsl */ `
  a = clamp(w - d + .5 + (n.g - .5) * .7, 0., 1.) * smoothstep(.0, .2, w + .1);
`

// ---- the ground: white paper with frames ruled on it, and in each panel a floor of its own
const COMMON = /* glsl */ `
/** The shadow of whatever stands here, with a torn edge. */ float shadowed(vec2 p, vec2 n) {
  return smoothstep(.36, .62, texture(uShadow, (p + (n - .5) * .7 - uP0.xy) * uP0.zw).r);
}
float hash1(float x) {
  return fract(sin(x * 91.7) * 4375.5);
}
/** A ruled line wpx wide on the page where v is a whole number. */ float rule(float v, float wpx) {
  float w = fwidth(v) + 1e-6;
  return clamp(wpx * uPx - abs(fract(v + .5) - .5) / w + .5, 0., 1.) * smoothstep(.45, .15, w);
}
/** The frame of a panel, seen from above: a black bar with an unsteady edge. e: metres in from it */ float bar(vec2 uv, float e) {
  float w = max(fwidth(e), 1e-4), r = (texture(uNoise, uv * .06).r - .5) * .36;
  return clamp((.55 - abs(e + .55 + r)) / w + .5, 0., 1.);
}
/** Light and dark tiles, going grey where they get too small to see. */ float tiles(vec2 p) {
  vec2 w = fwidth(p) + 1e-5, q = abs(fract(p * .5) - .5) * 2. - .5, s = clamp(q * 2. / w, -1., 1.) ;
  return mix(.5 - .5 * s.x * s.y, .5, smoothstep(.35, .7, max(w.x, w.y)));
}
`
export const ground =
  COMMON +
  /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
void main() {
  if (uNowhere > .5) discard;
  vec2 uv = vW.xz;
  float e;
  int k = panelBy(uv, e), kind = e > 0. ? int(uMood[k].y + .5) : -1;
  if (kind == ${FLOOR.space}) { // nothing there, seen from outside
    o = vec4(1.);
    return;
  }
  vec4 a = texture(uNoise, uv * .023), b = texture(uNoise, uv * .17);
  vec3 pig = uPanC[k];
  float sh = shadowed(uv, b.ra), soak = paintAt(uv) * 1.32, tone = clamp(.63 - .40 * dot(normalize(vN), uSun), 0., 1.), black = .8, ink = 0., rl = drawnAt(uv);
  vec3 brush = vec3(-.5, 9., max(sh * 1.02, clamp(.95 - vG.x * .37, 0., 1.))); // shadows are black, and so is the edge of the road: it has to be seen at two hundred
  if (kind < 0) { // the paper beside the road is shaded, so that the way across can be seen
    soak = 0.;
    black = 9.;
    brush.z = max(sh * .5, clamp(.88 - vG.x * .125, 0., 1.));
  } else if (vWat > .5) {
    black = 9.;
    if (kind > 4) { // between the roofs: a long way down
      vec2 g = uv / 3., f = abs(fract(g) - .5);
      ink = 1. - step(.80, hash1(dot(floor(g), vec2(12.9, 78.2)))) * smoothstep(.42, .38, max(f.x, f.y * 1.5)) * smoothstep(.6, .2, fwidth(g.x));
      brush.z = ink;
    } else { // water: flat colour, black ripples, light left out. Before it is blue it is black
      vec2 q = uv * vec2(.55, 1.) + vec2(sin(uTime * .5 + uv.y * .2) * .8, uTime * .5);
      float w = texture(uNoise, q * .020).r * .6 + texture(uNoise, q * .055 + .3).r * .4, f = fwidth(w) + 1e-4;
      pig = mix(uPanD[k], vec3(1.), clamp((w - .66) / f + .5, 0., 1.));
      tone = .42 - .2 * w;
      ink = clamp((.5 - abs(w - .40) / f / (2.2 * uPx)) * 2., 0., 1.) * smoothstep(.02, .005, f) * .95;
      brush = vec3(.05, 10., smoothstep(.66, .40, w) * mix(1.02, .62, smoothstep(.2, .8, soak)));
    }
  } else if (kind == ${FLOOR.street}) ink = max(rule(uv.x / 3.2, .8), rule(uv.y / 3.2, .8)) * smoothstep(.35, .6, a.r) * .9;
  else if (kind == ${FLOOR.quay}) {
    float v = uv.y / .62, wet = a.a * .55 + b.r * .45;
    ink = max(rule(v, .75) * smoothstep(.25, .5, a.r), rule(uv.x / 5.5 + hash1(floor(v)), .8) * step(fwidth(v), .3));
    ink = max(ink, clamp((wet - .635) / (fwidth(wet) + 1e-4) + .5, 0., 1.) * (1. - step(.40, abs(fract(uv.y / 1.7 + a.r * 3.) - .5)) * step(.5, b.g) * .9)); // it has rained: puddles
  } else if (kind == ${FLOOR.marble}) ink = tiles(uv / 5.);
  else if (kind == ${FLOOR.lava}) {
    float c = a.r * .7 + b.r * .3, f = fwidth(c) + 1e-4;
    ink = clamp(1.6 * uPx - abs(c - .5) / f, 0., 1.) * smoothstep(.03, .01, f);
    pig = mix(pig, uPanD[k], smoothstep(.55, .62, c));
  } else if (kind == ${FLOOR.roof}) {
    ink = max(rule(uv.x / 7., 1.1), smoothstep(.93, .97, texture(uNoise, uv * .6).g) * step(fwidth(uv.x), .08));
    pig = mix(pig, uPanD[k], smoothstep(.62, .66, a.a));
  }
  o = print(pig, uv, mat2(dFdx(uv), dFdy(uv)), uGo.xz, tone, black, brush, soak, .37, vG.w);
  o.a = max(max(o.a, ink * (1. - vG.w)), bar(uv, e));
  o = vec4(mix(vec3(1.), o.rgb, rl), o.a * rl);
}
`
/** The road. In the gutter there is none: only paper. */
export const road =
  COMMON +
  /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
void main() {
  vec2 uv = vW.xz, sd = vR.xy;
  float s = sd.x, d = sd.y, w = vR.z, e, fd = fwidth(d) + 1e-5, fs = fwidth(s) + 1e-5, side = abs(d), rl = drawnAt(uv);
  int k = panelBy(uv, e), kind = e > 0. ? int(uMood[k].y + .5) : -1;
  if (kind < 0) { // across the white: two edges, and dashes for whoever lost his way
    float q = min(abs(side - w * .5 + .5) - .22, max(side - .16, abs(fract(s / 4.) - .5) * 4. - 1.1));
    o = vec4(1., 1., 1., max(bar(uv, e), clamp(.5 - q / max(fd, fs * step(side, 1.)), 0., 1.)) * rl);
    return;
  }
  mat2 J = mat2(dFdx(sd), dFdy(sd)), W = mat2(dFdx(uv), dFdy(uv));
  vec4 a = texture(uNoise, sd * .031), b = texture(uNoise, uv * .09);
  float wob = (texture(uNoise, vec2(s * .013, .3)).r - .5) * .4, E = w * .5 - .55, ed = side + wob * sign(d) - E, ink = 0., white = 0.;
  vec3 pig = uPanE[k];
  if (kind == ${FLOOR.street}) { // a street: dashes down the middle
    white = clamp((.17 - abs(d + wob * .5)) / fd + .5, 0., 1.) * clamp((1.9 - abs(fract(s / 7.) - .5) * 7.) / fs + .5, 0., 1.);
    ink = smoothstep(.90, .96, texture(uNoise, sd * vec2(.05, .6)).b) * .8;
  } else if (kind == ${FLOOR.quay}) { // planks
    float v = s / .9;
    ink = max(rule(v, .9), rule(d / 4.2 + hash1(floor(v)), .9) * step(fs, .31));
  } else if (kind == ${FLOOR.marble}) { // a carpet, for burglars of a better class
    float t = abs(ed + .9) - .42;
    pig = mix(pig, uPanD[k], clamp(.5 - t / fd, 0., 1.));
    ink = clamp(1.1 * uPx - abs(t) / fd, 0., 1.);
  } else if (kind == ${FLOOR.lava}) {
    ink = smoothstep(.93, .97, texture(uNoise, sd * .33).g) * step(fd, .06);
    pig *= mix(vec3(1.), vec3(1., .8, .6), smoothstep(.6, .64, a.r));
  } else if (kind == ${FLOOR.space}) ink = clamp((.15 - abs(side - E * .36)) / fd + .5, 0., 1.) * clamp((1.5 - abs(fract(s / 6.) - .5) * 6.) / fs + .5, 0., 1.); // out here somebody has only had time for a strip of paper
  else if (kind == ${FLOOR.roof}) {
    ink = rule(s / 6., 1.2);
    white = clamp((.22 - abs(side - E + 1.1)) / fd + .5, 0., 1.);
  }
  o = print(pig, sd, J, J * (inverse(W + mat2(1e-7, 0., 0., 1e-7)) * uGo.xz), .24, 9., vec3(.9, 9., shadowed(uv, b.ra) * .96), paintAt(uv) * 1.35, .61, vF);
  o.rgb = mix(o.rgb, vec3(1.), white);
  float line = clamp((max(3.2 * uPx, .26 / fd) - abs(ed) / fd) + .5, 0., 1.);
  o.a = max(abs(o.a - max(line, ink * (1. - vF))) * (1. - white), bar(uv, e)); // a shadow is black, and what is drawn on the road shows white in it
  o = vec4(mix(vec3(1.), o.rgb, rl), o.a * rl);
}
`
/** The sky above the sheets, for whoever looks up; and all there is, where there are no sheets. */
export const sky = /* glsl */ `
in vec3 vD;
in vec2 vP;
out vec4 o;
void main() {
  if (uHere < 0) {
    o = vec4(1., 1., 1., 0.);
    return;
  }
  vec3 d = normalize(vD);
  float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, d.z), l = 60. / length(vD), star = 0., rl = 1.;
  vec2 uv = vec2(az, el) * 60.;
  vec3 pig = uPanB[uHere], brush = vec3(.4, 11., 0.);
  if (uMood[uHere].z > .5) { // stars, and clouds of light in a black sky
    vec4 n = textureLod(uNoise, vec2(az * .16, el * .3), 0.);
    for (int i = 0; i < 2; i++) {
      vec2 g = uv / (i == 0 ? 3.1 : 7.3) + float(i) * 17.3;
      float h = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 437.5), r = (.05 + .16 * h * h) * step(.45, h);
      vec2 f = abs(fract(g) - .5 - (vec2(fract(h * 17.), fract(h * 91.)) - .5) * .6);
      float q = i == 0 ? length(f) - r * .55 : min(max(f.x * 5., f.y), max(f.y * 5., f.x)) * .8 + (f.x + f.y) * .28 - r;
      star = max(star, clamp(.5 - q / fwidth(uv.y) * (i == 0 ? 3.1 : 7.3), 0., 1.));
    }
    pig = mix(uPanA[uHere], pig, smoothstep(.45, .7, n.r));
    brush.z = 1. - smoothstep(.50, .80, n.r * .7 + n.a * .3) * .8;
    rl = smoothstep(0., 1., uReveal.z / 130. - n.r * .8);
  }
  o = print(pig, uv, mat2(length(dFdx(vD)) * l, 0., 0., length(dFdy(vD)) * l), vec2(0.), .24, 9., brush, skySoak(uHere), .5, 0.);
  o = vec4(mix(vec3(1.), o.rgb, rl), min(o.a, 1. - star) * rl);
}
`

// ---- the press
/** The three inks on paper. cov: how much of it each plate covers. */
const inks = (cov) =>
  `mix(vec3(1.), vec3(.10, .64, .84), ${cov}.x) * mix(vec3(1.), vec3(.91, .20, .40), ${cov}.y) * mix(vec3(1.), vec3(1., .85, .14), ${cov}.z)`
/** The lacquer of the car sees the finished print, not the plates. */
export const mirror = `{
  vec3 cov = 1. - s.rgb;
  c = mix(uPaper * ${inks('cov')}, uInk, s.a);
}`
export const page = /* glsl */ `
/** Goes with 1 / distance: any flat thing is a flat slope here, and never makes an edge. */ float near(vec2 q) {
  return 1. - texture(uDepth, q).r;
}
void main() {
  vec2 px = 1. / uRes, g = v * uRes / uPx;
  float asp = uRes.x / uRes.y, k = uOut.y / uRes.y;
  vec4 nA = texture(uNoise, g / 310.), nB = texture(uNoise, g / 87. + uBoil * .37);
  // ---- three plates, each a little off by the same amount all over the page, as it came from the press. UNDO pulls them apart.
  float off = uPx * (1. + uErase * (5. + 4. * sin(g.y * .021 + uBoil * 2.)));
  vec3 s = vec3(texture(uSheet, v + vec2(2.1, -1.1) * off * px).r, texture(uSheet, v + vec2(-1.8, -.8) * off * px).g, texture(uSheet, v + vec2(.4, 2.1) * off * px).b);
  // ---- the black plate: what was drawn. A sheet that is coarser than the screen has stairs for edges, but ink spreads in newsprint, and that rounds them off
  vec2 at = v + (nB.ra - .5) * .7 * uPx * px * (1. - uSpeed.w), e = px * min(k - 1., 1.) * .5;
  float ink;
  if (k < 1.1) ink = texture(uSheet, at).a;
  else ink = (texture(uSheet, at + e).a + texture(uSheet, at - e).a + texture(uSheet, at + vec2(e.x, -e.y)).a + texture(uSheet, at - vec2(e.x, -e.y)).a) * .25;
  ink = smoothstep(.30, .66, ink);
  // ---- and round everything that stands in front of something the outline, heavier below and on the right, where the light does not come from
  vec2 l = v + (nB.ga - .5) * 1.2 * uPx * px;
  float z = near(l), far = smoothstep(.010, .0016, z), R = mix(2.7, 1.25, far) * uPx * (.62 + .76 * nA.r), r1 = max(R * 1.35, 1.), r2 = max(R * .75, 1.);
  float a = near(l + vec2(r1, 0.) * px), b = near(l - vec2(r2, 0.) * px), c = near(l + vec2(0., r2) * px), d = near(l - vec2(0., r1) * px), top = max(max(a, b), max(max(c, d), z));
  float ed = max(abs(a * r2 + b * r1 - (r1 + r2) * z), abs(c * r1 + d * r2 - (r1 + r2) * z)) * 2. / (r1 + r2) / max(top, 1e-6);
  ink = max(ink, smoothstep(.07, .16, ed));
  // ---- faster: lines that all point where you are going
  if (uSpeed.z > .001) {
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 21., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 10.) * 7.7) * 43758.5), f = abs(fract(an) - .5) * 2., from = mix(1.15, .42 + .3 * h, clamp(uSpeed.z * 1.3, 0., 1.));
    float wedge = smoothstep(0., 1., (rr - from) * 1.7) * .75 * step(.55, h);
    ink = max(ink, clamp((wedge - f) * rr / 21. * uRes.y * .5, 0., 1.));
  }
  // ---- the whole view is a panel too: a frame ruled by hand, and white outside it
  vec2 m = (v - .5) * uRes / uPx, half_ = .5 * uRes / uPx - 11.;
  vec2 q = abs(m + vec2(m.y * .0035, -m.x * .0025)) - half_ + (nA.ra - .5) * 2.6;
  float edge = max(q.x, q.y), rim = clamp((2.1 + 1.2 * nA.g - abs(edge)) * uPx + .5, 0., 1.), out_ = clamp(edge * uPx + .5, 0., 1.);
  s = mix(s, vec3(1.), out_);
  ink = max(ink * (1. - out_), rim);
  // ---- cheap paper, and ink that does not cover it all
  vec2 G = gl_FragCoord.xy / max(1., uOut.y / 900.);
  vec4 t = texture(uNoise, G / 256.), t2 = texture(uNoise, G / 97. + .3);
  float pulp = texture(uNoise, G.yx * vec2(.0021, .017)).b, tooth = t.g * .6 + t2.g * .4, fleck = smoothstep(.965, .99, nA.g) * step(.55, nA.a);
  vec3 paper = uPaper * (1. + (tooth - .5 + (nA.a - .5) * .7 + (pulp - .5) * .5) * uMix.z) * (1. - vec3(.12, .16, .20) * fleck);
  vec3 cov = clamp((1. - s) * (.90 + .16 * tooth), 0., 1.), col = paper * ${inks('cov')};
  ink *= .93 + .10 * tooth;
  col = mix(col, uInk, clamp(ink, 0., 1.) * (.97 - .10 * smoothstep(.9, .99, t2.g)));
  if (uFade > 0.) col = mix(paper, col, smoothstep(uFade * 1.3 - .3, uFade * 1.3, nA.r * .6 + nB.r * .4));
  o = vec4(impact(col, v), 1.);
}
`

// ---- the car's own shadow, tyre marks, smoke, and what flies about
export const shadow = /* glsl */ `
in vec2 q;
out vec4 o;
void main() {
  vec2 p = abs(q), m = q * vec2(1.45, 2.85);
  mat2 J = mat2(dFdx(m), dFdy(m));
  float n = texture(uNoise, q * .33).r, d = length(max(p - vec2(.50, .66), 0.) / vec2(.46, .32)) + (n - .5) * .22;
  o = vec4(1., 1., 1., feather(m, J, vec2(0.), .35, 7., smoothstep(1.02, .30, d)));
  if (o.a < .02) discard;
}
`
/** Two people's crayons on this paper. */
export { print as scribble } from './scribble.js'
/** Rubber is laid down with the biggest brush there is, and it runs dry. */
export function marks(mat, page) {
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec4 v;
in float f;
flat in int c;
out vec4 o;
void main() {
  float a = texture(uNoise, vec2(v.x * .010, v.y * .24 + float(c) * .13)).b, b = texture(uNoise, vec2(v.x * .07, v.y * .05 + .4)).r, w = fwidth(v.y) + 1e-4;
  float k = clamp((.94 - abs(v.y) - (b - .5) * .5) / w + .5, 0., 1.) * smoothstep(.80 - v.z * .95, .90 - v.z * .85, a * .75 + b * .25 + .12);
  o = vec4(1., 1., 1., k * (1. - f * .6));
}
`
  Object.assign(mat, page.pen)
}
/** Smoke, the way it comes out of every engine in the newspaper: round, white, outlined, with a few dots on the side away from the light. */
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
/** A heap of balls. */ float heap(vec2 p) {
  float d = length(p) - .46;
  for (int i = 0; i < 7; i++) {
    float a = float(i) * .8976 + k.y * 6.28, r = .24 + .13 * fract(sin((float(i) + k.y * 31.) * 12.9898) * 43758.5);
    d = min(d, length(p - vec2(cos(a), sin(a)) * .52) - r);
  }
  return d;
}
void main() {
  float d = heap(q), w = fwidth(d) + 1e-4, px = uPx * uView.y / uRes.y, hole = heap(q * 1.25 + vec2(.25 * sin(k.y * 40.), .3)) + 1.1 - max(k.x, 1.1 * smoothstep(5., 1.8, vz)) * 1.9; // it opens from the middle when it gets old, and when it comes between the reader and the car
  d = max(d, -hole);
  if (d > w) discard;
  vec2 u = vec2(q.x * cos(k.w) - q.y * sin(k.w), q.x * sin(k.w) + q.y * cos(k.w)), g = gl_FragCoord.xy / (px * 8.);
  g = vec2(g.x + g.y, g.x - g.y) * .7071;
  float shade = clamp(.62 - .85 * (u.y + .35 * u.x), 0., 1.), dot_ = length(fract(g) - .5), wd = 1. / (px * 8.), blue = clamp((sqrt(shade * .13) - dot_) / wd + .5, 0., 1.) * step(.16, shade);
  vec3 col = mix(uPaper, mix(uPaper, c.rgb, c.a * .9), .55);
  col = mix(col, uPaper * vec3(.16, .66, .86), blue);
  float ln = clamp((3.1 * px - abs(d + w * 2. * px) / w) + .5, 0., 1.);
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  col = mix(col, uInk, ln);
  float a = clamp(-d / w + .5, 0., 1.) * smoothstep(-.05, .3, z - vz) * smoothstep(.4, 1.6, vz);
  if (a < .02) discard;
  o = vec4(col, a);
}
`
}
/** What a collision throws up: stars with points, flakes of paper, and strokes that have come loose. */
export function splinters(mat, page) {
  mat.blending = 0
  mat.vertexShader =
    page.head +
    /* glsl */ `
in vec2 aQ;
in vec4 iP, iV, iD;
out vec2 q;
flat out vec4 h;
void main() {
  float age = uTime - iP.w;
  if (age <= 0. || age > 5.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 r = rnd4(iD.w);
  float star = step(.62, r.y), G = mix(16., 9., star), gy = landY(iP.xz + iV.xz * .7) + .05, vy = iV.y + 2., t1 = (vy + sqrt(max(vy * vy + 2. * G * (iP.y - gy), .01))) / G, t = min(age, t1), u = max(age - t1, 0.), fly = t + (1. - exp(-u * 4.)) * .12;
  vec3 c = vec3(iP.x + iV.x * fly, age < t1 ? iP.y + vy * t - .5 * G * t * t : gy, iP.z + iV.z * fly);
  float s = (star > .5 ? .30 + iV.w * 1.3 : .12 + iV.w * .9) * smoothstep(0., .07, age) * (star > .5 ? smoothstep(t1 + .12, t1 - .1, age) : smoothstep(5., 4.2, age)), an = (r.x - .5) * 14. * (t + (1. - exp(-u * 4.)) * .1);
  q = vec2(aQ.x * 2. - 1., aQ.y);
  vec2 e = q * (star > .5 ? vec2(1.) : vec2(1., .16 + .3 * r.z));
  e = vec2(e.x * cos(an) - e.y * sin(an), e.x * sin(an) + e.y * cos(an)) * s;
  vec4 v = viewMatrix * vec4(c, 1.);
  v.xy += e;
  gl_Position = projectionMatrix * v;
  h = vec4(star, floor(r.z * 3.), r.w, s);
}
`
  mat.fragmentShader =
    page.head +
    /* glsl */ `
in vec2 q;
flat in vec4 h;
out vec4 o;
void main() {
  if (h.x < .5) { // a stroke, or a flake
    float d = max(abs(q.x) * .9 + abs(q.y) * .4, abs(q.y)) - .72;
    if (d > 0.) discard;
    o = vec4(1., 1., 1., h.y < 1.5 ? 1. : step(-.22, d));
    return;
  }
  float a = atan(q.y, q.x) + h.z * 6.28, n = 8., f = abs(fract(a * n / 6.2831853) - .5) * 2., r = length(q), R = mix(.44, .92 + .08 * sin(a * 3.), f), d = r - R, w = fwidth(d) + 1e-4;
  if (d > 0.) discard;
  float line = clamp(3.2 * uPx + d / w + 1., 0., 1.), in1 = r - R * .52;
  vec3 col = in1 < 0. ? vec3(1.) : h.y < .5 ? vec3(1., .55, .1) : vec3(1., 1., .08);
  o = vec4(col, line);
}
`
}
