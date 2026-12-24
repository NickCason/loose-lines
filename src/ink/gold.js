// An illuminated page. Brown gall ink from a broad quill on vellum, ruled guide lines, tempera laid flat inside firm outlines, and gold leaf that catches the light as the reader moves.
// It starts from pen and watercolour (medium 0) and brings its own ground, road, sky, paper and last step. How a style plugs in: docs/INK.md.
//
// Unpainted, a page is as the scribe left it: ink, ruling, and a faint drawing of what is to come. Where the tyres slide it is illuminated: red ground and gold leaf first, square by square, then the colours, then white lines on top.
import { swept, textura } from '../maps/margins/script.js'

/** Materials of this sheet (g.material(number)): what a piece of the drawing is made of. */
export const GOLD = 11,
  INK = 12,
  SKIN = 13,
  DIAPER = 14,
  PLAIN = 15, // a pigment that was there before the painter came: rubrics
  LAID = 16, // gold that was: nibs, the trail of a snail
  SAMITE = 17 // and chequered cloth that was: a real cuff on a real arm
/** How a thing keeps itself busy (g.bone(kind * 16 + direction), see `live` below). GROW: it is not there until the page is painted. */
export const LIFE = {
  grow: 1,
  sprout: 2,
  nod: 3,
  wave: 4,
  swing: 5,
  walk: 6,
  flutter: 7,
  turn: 8,
  hop: 9,
  bob: 10,
  wag: 11
}

// ---- drawings that are baked once into small textures: how far is it to the nearest line? Such a picture stays sharp however close you come, and a leaf can grow out of nothing by moving its edge.
const near = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax,
      dy = by - ay,
      l = dx * dx + dy * dy || 1e-9,
      t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l))
    return Math.hypot(x - ax - dx * t, y - ay - dy * t)
  },
  hash = (i) => {
    const s = Math.sin(i * 91.7 + 3.1) * 4375.5
    return s - Math.floor(s)
  }
/** A picture w x h pixels, k pixels to the metre, wrapping round. reach: how many metres the distances cover on either side of an edge. */
class Plate {
  constructor(w, h, k, channels, reach) {
    Object.assign(this, { w, h, k, n: channels, reach, d: new Float32Array(w * h * channels).fill(reach) })
  }
  /** Let f(x, y) be a distance in metres: keep the smaller one within the box. */
  put(ch, x0, y0, x1, y1, f) {
    const { w, h, k, n, d, reach } = this
    for (let j = Math.floor((y0 - reach) * k); j <= (y1 + reach) * k; j++)
      for (let i = Math.floor((x0 - reach) * k); i <= (x1 + reach) * k; i++) {
        const o = ((((j % h) + h) % h) * w + (((i % w) + w) % w)) * n + ch,
          v = f((i + 0.5) / k, (j + 0.5) / k)
        if (v < d[o]) d[o] = v
      }
  }
  line(ch, P, r) {
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        ra = Array.isArray(r) ? r[i - 1] : r
      this.put(
        ch,
        Math.min(a[0], b[0]) - ra,
        Math.min(a[1], b[1]) - ra,
        Math.max(a[0], b[0]) + ra,
        Math.max(a[1], b[1]) + ra,
        (x, y) => near(x, y, a[0], a[1], b[0], b[1]) - ra
      )
    }
  }
  disc(ch, x, y, r) {
    this.put(ch, x - r, y - r, x + r, y + r, (a, b) => Math.hypot(a - x, b - y) - r)
  }
  /** A leaf like a drop: round at one end, pointed at the other. */
  drop(ch, x, y, a, len, r) {
    const c = Math.cos(a),
      s = Math.sin(a),
      R = len + r
    this.put(ch, x - R, y - R, x + R, y + R, (px, py) => {
      const u = (px - x) * c + (py - y) * s,
        v = Math.abs((py - y) * c - (px - x) * s),
        t = Math.min(1, Math.max(0, u / len))
      return Math.hypot(u - t * len, v) - r * Math.sqrt(Math.max(0, 1 - t)) * (0.55 + 1.3 * t)
    })
  }
  poly(ch, P) {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9
    for (const [x, y] of P) {
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
    this.put(ch, x0, y0, x1, y1, (x, y) => {
      let d = 1e9,
        out = -1e9
      for (let i = 0; i < P.length; i++) {
        const a = P[i],
          b = P[(i + 1) % P.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1])
        d = Math.min(d, near(x, y, a[0], a[1], b[0], b[1]))
        if (l > 1e-6) out = Math.max(out, ((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / l)
      }
      return out > 0 ? d : -d
    })
  }
  bytes() {
    const o = new Uint8Array(this.d.length)
    for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(255, 127.5 + (this.d[i] / this.reach) * 127.5))
    return o
  }
}
const spiral = (x, y, r0, r1, a0, turns, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = a0 + turns * 6.28319 * t,
      r = r0 + (r1 - r0) * t ** 0.8
    return [x + Math.cos(a) * r, y + Math.sin(a) * r]
  })
/** Hair-thin vines with gold ivy leaves and small flowers, for the bare margins: 40 m a tile. Red: hairlines. Green: gold. Blue and alpha: two sorts of coloured leaf. */
const VINES = 40
function vines() {
  // drawn in units of 24 to the tile, shown 40 m wide
  const p = new Plate(512, 512, 512 / 24, 4, 0.75)
  let id = 0
  for (const [cx, cy, dir] of [
    [6, 6, 1],
    [18, 6, -1],
    [6, 18, -1],
    [18, 18, 1]
  ]) {
    const a0 = dir > 0 ? 0.4 : 2.7,
      S = spiral(cx, cy, 0.9, 5.7, a0, dir * 2.05, 64)
    p.line(0, S, 0.045)
    // on to the neighbours, so that one stem runs through all of them
    const e = S[S.length - 1]
    p.line(0, [e, [e[0] + dir * 1.5, e[1] + 1.3], [e[0] + dir * 2.4, e[1] + 3.4]], 0.045)
    for (let i = 7; i < 64; i += i < 26 ? 5 : 3) {
      id++
      const [x, y] = S[i],
        a = Math.atan2(y - cy, x - cx) + (hash(id) - 0.5) * 0.9 + (id % 2 ? 0 : Math.PI),
        l = 0.55 + 0.45 * hash(id + 50),
        q = [x + Math.cos(a) * l, y + Math.sin(a) * l],
        kind = hash(id + 9)
      p.line(0, [[x, y], q], 0.035)
      if (kind < 0.5) {
        // ivy: three round lobes and a point
        for (const t of [-1.75, 0, 1.75])
          p.drop(1, q[0] + Math.cos(a + t) * 0.12, q[1] + Math.sin(a + t) * 0.12, a + t * 0.8, t ? 0.3 : 0.46, t ? 0.15 : 0.18)
      } else if (kind < 0.68) {
        p.disc(1, q[0], q[1], 0.2)
        for (const t of [-0.5, 0, 0.5]) p.line(0, [q, [q[0] + Math.cos(a + t) * 0.55, q[1] + Math.sin(a + t) * 0.55]], 0.03)
      } else if (kind < 0.86) {
        const c = kind < 0.77 ? 2 : 3
        for (let k = 0; k < 5; k++) p.disc(c, q[0] + Math.cos(k * 1.2566) * 0.22, q[1] + Math.sin(k * 1.2566) * 0.22, 0.15)
      } else for (const t of [-0.7, 0.7]) p.drop(2, x, y, a + t, 0.7, 0.16)
    }
    for (let k = 0; k < 6; k++) p.disc(k % 2 ? 2 : 3, cx + Math.cos(k * 1.0472) * 0.44, cy + Math.sin(k * 1.0472) * 0.44, 0.27)
    p.disc(1, cx, cy, 0.24)
  }
  return p.bytes()
}
/** The tendril that runs down the middle of the bar: 48 m long, 16 m wide. Red: white lead lines. Green: the leaves between them. */
const BAR = 48
function bar() {
  const p = new Plate(768, 256, 16, 2, 0.8),
    wave = (x) => 8 + 3.1 * Math.sin((x / 24) * 6.28319)
  const S = Array.from({ length: 97 }, (_, i) => [i / 2, wave(i / 2)])
  p.line(0, S, 0.13)
  for (let k = 0; k < 4; k++) {
    const up = k % 2 ? 1 : -1,
      cx = 6 + 12 * k,
      cy = 8 + up * 0.6,
      T = spiral(cx, cy, 0.35, 3.0, up * 1.57 + 3.14, up * 1.35, 30)
    p.line(0, T, 0.1)
    for (let i = 6; i < 30; i += 4) {
      const [x, y] = T[i],
        a = Math.atan2(y - cy, x - cx)
      p.drop(1, x, y, a + up * 0.7, 0.85, 0.24)
      if (i % 8 === 6) p.disc(0, x + Math.cos(a + up * 0.9) * 1.25, y + Math.sin(a + up * 0.9) * 1.25, 0.1)
    }
    for (let q = 0; q < 5; q++) p.drop(1, cx, cy, q * 1.2566 + 0.3, 0.7, 0.26)
    p.disc(0, cx, cy, 0.18)
    // and out to the edge, on the other side of the wave
    const ox = cx,
      oy = 8 - up * 5.2
    for (const q of [-1, 1]) {
      const L = Array.from({ length: 9 }, (_, i) => [ox + q * (i / 8) * 3.6, wave(cx) + (oy - wave(cx)) * Math.sin((i / 8) * 1.57)])
      p.line(0, L, 0.08)
      p.drop(1, L[8][0], L[8][1], q > 0 ? 0 : 3.14, 1.2, 0.34)
      p.drop(1, L[5][0], L[5][1], q > 0 ? -up * 0.9 : 3.14 + up * 0.9, 0.9, 0.26)
    }
    p.drop(1, ox, wave(cx), -up * 1.57, 1.3, 0.36)
  }
  return p.bytes()
}
/** Four lines of real text for the parts of the page nobody drives near: an account of snails, and what to do about them. */
const UNIT = 0.62,
  LINES = [
    'cochlea parva est sed castra sua secum portat. noli eam ridere quia cum ridebis iam ad portam erit. tarde venit sed venit.',
    'miles qui cochleam videt hastam ponit et bene facit. cornua eius longa sunt oculi in cornibus animus in testa.',
    'lepores arcum tendunt canes legunt vulpes docet anseres audiunt. felis organa pulsat nemo dormit nisi cochlea.',
    'festina lente inquit scriba et atramentum effundit. sic pagina atra fit et liber finem non habet. vale lector et cave.'
  ]
function text() {
  const p = new Plate(2048, 256, 6.4, 1, 0.8)
  LINES.forEach((l, r) => {
    const t = textura(l),
      k = Math.min(1, 319 / t.width)
    for (const s of t.strokes)
      for (let i = 1; i < s.length; i++)
        p.poly(
          0,
          swept(s[i - 1], s[i]).map(([x, y]) => [x * k + 0.5, y + 3 + r * 10])
        )
  })
  return p.bytes()
}
const SIZES = [512 * 512 * 4, 768 * 256 * 2, 2048 * 256]
/** All three in one piece. Baking takes a moment, so the map does it where maps are built, off the page: w.plates = plates(). */
export function plates() {
  const all = new Uint8Array(SIZES.reduce((a, n) => a + n))
  let at = 0
  for (const p of [vines(), bar(), text()]) {
    all.set(p, at)
    at += p.length
  }
  return all
}
/** theme.book: { blocks: up to six columns of text [left, bottom, right, top], rows: metres from line to line, page: [left, bottom, right, top] of the two pages, done: above this height the text of the last block is written, gutter: where the pages meet, sea: how high the water stands }, all as you would read the book: x to the right, y up. */
export function uniforms(T, V3, THREE, sheet) {
  const P = sheet?.plates ?? plates(),
    cut = SIZES.map((n, i) => P.subarray(SIZES.slice(0, i).reduce((a, m) => a + m, 0)).subarray(0, n)),
    tex = (data, w, h, format) => {
      const t = new THREE.DataTexture(data, w, h, format)
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.magFilter = THREE.LinearFilter
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.anisotropy = 4
      t.unpackAlignment = 1
      t.needsUpdate = true
      return t
    },
    B = T.book || {},
    v4 = (a) => new THREE.Vector4(...(a || [1e6, 0, 1e6, 0]))
  return {
    uVines: { value: tex(cut[0], 512, 512, THREE.RGBAFormat) },
    uBar: { value: tex(cut[1], 768, 256, THREE.RGFormat) },
    uScript: { value: tex(cut[2], 2048, 256, THREE.RedFormat) },
    uBlock: { value: [0, 1, 2, 3, 4, 5].map((i) => v4(B.blocks?.[i])) },
    uLeaf: { value: v4(B.page || [-200, -140, 200, 140]) },
    uRows: { value: new THREE.Vector4(B.rows ?? 7, B.done ?? -1e6, B.gutter ?? 0, B.sea ?? -1e6) },
    uPig: { value: (T.pigments || [0x3c67b4, 0xc9483a, 0x5f9c78, 0xd9a0a4]).map(V3) }
  }
}
/** What uniforms() put on the graphics card. */
export const dispose = (u) => [u.uVines, u.uBar, u.uScript].forEach((t) => t.value.dispose())

// ---- everything alive in the margins moves by the clock alone, on the graphics card
export const vertex = /* glsl */ `
/** kind: see LIFE. dir: which way the thing faces, in sixteenths of a turn; it moves in its own plane. */ vec3 live(vec3 p, int bone, int id, vec4 o0) {
  int kind = bone >> 4;
  float yaw = float(bone & 15) * .392699, H = max(ob(id, 1).y, .3), ph = dot(o0.xy, vec2(.13, .17)), own = fract(float(id) * .6180339);
  vec3 c = vec3(o0.x, o0.z, o0.y), n = vec3(sin(yaw), 0., cos(yaw)), q = p - c;
  if (kind < 3) {
    float g = clamp((paintAt(o0.xy) - .30 - .30 * own) / .40, 0., 1.), e = g - 1.;
    q *= g <= 0. ? 0. : 1. + 2.7 * e * e * e + 1.7 * e * e;
    if (kind == 2) q = turn(q, n, sin(uTime * 1.3 + ph + own * 3.) * .07);
    return q + c;
  }
  float a = 0.;
  if (kind == 3) a = .10 * sin(uTime * 1.7 + ph) + .04 * sin(uTime * 3.9 + ph * 2.);
  else if (kind == 4) a = .42 * sin(uTime * 6.5 + ph) + .12;
  else if (kind == 5) {
    c.y += H;
    q.y -= H;
    a = .16 * sin(uTime * 2.1 + ph);
  } else if (kind == 6) {
    c.y += H;
    q.y -= H;
    a = .46 * sin(uTime * 7. + ph * .3 + own * 3.14159);
  } else if (kind == 7) {
    float along = dot(q, vec3(n.z, 0., -n.x)), k = clamp(abs(along) * .35, 0., 1.);
    q += n * sin(uTime * 5.5 - abs(along) * 1.5 + ph) * .26 * k + vec3(0., sin(uTime * 4.1 - abs(along) * 1.1 + ph) * .12 * k, 0.);
  } else if (kind == 8) {
    c.y += H * .5;
    q.y -= H * .5;
    a = uTime * .7;
  } else if (kind == 9) {
    float h = abs(sin(uTime * 3.1 + ph));
    q.y = q.y * (.92 + .12 * h) + h * min(H * .5, .8);
  } else if (kind == 10) q.y += sin(uTime * 1.5 + ph) * .28;
  else a = .30 * sin(uTime * 9. + ph);
  return turn(q, n, a) + c;
}
`
export const fillVertex = /* glsl */ `
  int bone = int(aCtr.w + .5);
  if (bone > 15 && (o0.w < .5 || abs(o0.w - 2.) < .5)) p = live(p, bone, id, o0);
`
/** Whatever has come a long way from where it was drawn arrives in full colour. */
export const fillVertexEnd = /* glsl */ `
  if (abs(o0.w - 2.) < .5) vM.x = max(vM.x, 1.35 * smoothstep(5., 15., length(ob(id, 5).xyz)));
`
export const lineVertex = /* glsl */ `
  int bone = int(aX.w + .5);
  if (bone > 15 && (!br || abs(o0.w - 2.) < .5)) {
    A = live(A, bone, id, o0);
    B = live(B, bone, id, o0);
    if (dot(B - A, B - A) < 1e-6) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
  }
`
/** A quill is cut broad and held at forty degrees: strokes one way are thick, strokes the other way are hair. */
export const lineWidth = /* glsl */ `
  px *= .50 + .86 * abs(d.x * .643 - d.y * .766);
`

// ---- what things are painted with
const GILT = /* glsl */ `
uniform vec3 uPig[4];
/** Which way the reader is looking at this pixel. */ vec3 gaze() {
  vec2 q = gl_FragCoord.xy / uRes * 2. - 1.;
  return normalize(vec3(q.x / projectionMatrix[0][0], q.y / projectionMatrix[1][1], -1.) * mat3(viewMatrix));
}
/** What burnished gold sees of the scriptorium: dark rafters, tall windows all round, and the sun through one of them. */ float room(vec3 r) {
  float az = atan(r.x, r.z), bars = smoothstep(.1, .8, sin(az * 7. + .4) + .4 * sin(az * 13. + 2.));
  float win = bars * smoothstep(.0, .16, r.y) * smoothstep(1., .5, r.y);
  return .46 + .20 * smoothstep(-.3, .8, r.y) + .40 * win + 1.1 * pow(max(dot(r, uSun), 0.), 12.);
}
vec3 shine(float L) {
  vec3 c = mix(vec3(.40, .21, .06), vec3(.82, .57, .16), smoothstep(.10, .50, L));
  c = mix(c, vec3(.99, .83, .38), smoothstep(.48, .84, L));
  return mix(c, vec3(1., .97, .70), smoothstep(.84, 1.2, L));
}
/** Gold leaf over red ground: squares no two of which lie quite level, seams, small cracks. uv: metres on the surface, n: which way it faces, laid: 0 bare vellum .. 1 finished; the squares go down one at a time. */ vec3 leaf(vec2 uv, vec3 n, float laid, float seed) {
  vec4 a = texture(uNoise, uv * .037 + seed), b = texture(uNoise, uv * .19 + .3);
  vec2 g = uv / 1.1 + seed * 7.3 + (a.ra - .5) * .4, c = floor(g), f = fract(g), h = fract(sin(vec2(dot(c, vec2(12.9, 78.2)), dot(c, vec2(39.3, 11.1))) + seed * 5.) * 437.5);
  float fw = max(fwidth(g.x), fwidth(g.y)), fine = smoothstep(.6, .15, fw);
  vec3 m = normalize(n + (vec3(h.x, h.y, fract(h.x * 9.7 + h.y * 3.1)) - .5) * .24 * fine + (vec3(a.r, b.r, a.a) - .5) * .20), col = shine(room(reflect(gaze(), m)) + (b.g - .5) * .08);
  float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), seam = smoothstep(.045, .01, e) * step(.35, h.y) * fine, w = max(fwidth(a.a) * 1.4, 1e-4), cr = smoothstep(w, .0, abs(a.a - .5)) + smoothstep(w, .0, abs(a.r - .38)) * step(.5, b.r);
  vec3 bole = vec3(.72, .33, .23) * (.9 + .2 * b.r);
  col = mix(col, bole, clamp(seam * .45 + cr * .55 * fine + smoothstep(.93, .99, b.g * .6 + a.r * .4) * .8, 0., 1.));
  float on = smoothstep(h.x * .5 + .28, h.x * .5 + .33, laid), red = smoothstep(b.r * .3, b.r * .3 + .08, laid);
  return mix(mix(vec3(1.), bole * 1.15, red * .8), col, on);
}
`
const PAINT = /* glsl */ `
/** Tempera: flat and opaque. Shadow is a second, darker coat with a hard edge, light is white lead in fine lines. Unpainted there is only the pen. rgb: colour, a: ink. */ vec4 tempera(vec3 pig, vec2 uv, float tone, float soak, float seed) {
  vec4 n1 = texture(uNoise, uv * .041), n2 = texture(uNoise, uv * .29 + .37);
  float blot = n1.r * .78 + n2.r * .22, k = smoothstep(blot * .8, blot * .8 + .07, soak), a0 = 1.18 + (fract(seed * 5.3) - .5) * .5, ink = 0.;
  if (tone > .42) ink = ruled(uv, a0, 9.5, .75 + tone * .3, tone * .8 + .1, .10) * smoothstep(.42, .72, tone) * mix(.72, .22, k);
  if (k <= 0.) return vec4(vec3(1.), ink);
  vec3 low = pig * mix(vec3(.62, .52, .62), pig, .35), c = pig * (.94 + .12 * texture(uNoise, uv * vec2(.09, .021) + seed).b) * (.96 + .08 * n2.g);
  float sh = smoothstep(.56, .60, tone + (n1.r - .5) * .10);
  c = mix(c, low, sh * .62);
  if (tone > .36 && sh < 1.) c = mix(c, low, ruled(uv, a0, 8., 1.1, .5, .08) * smoothstep(.36, .56, tone) * (1. - sh) * .55);
  if (tone < .27) c = mix(c, vec3(1.), ruled(uv, a0 + .32, 17., 1., .56, .16) * smoothstep(.27, .08, tone) * .78);
  return vec4(mix(vec3(1.), c, k), ink);
}
`
export const hatch = GILT + PAINT
export const fill = /* glsl */ `
in vec3 vW, vN;
in vec4 vC, vM;
in float vS;
out vec4 o;
void main() {
  vec3 n = normalize(vN), gn = normalize(cross(dFdx(vW), dFdy(vW)) + 1e-9);
  vec2 uv;
  if (abs(gn.y) > .72) uv = vW.xz;
  else {
    vec2 h = normalize(vec2(gn.z, -gn.x) + 1e-5);
    uv = vec2(dot(vW.xz, h), vW.y);
  }
  float mat = vM.y, soak = vM.x, tone = .30 - .43 * dot(n, uSun) + (vC.a - .5) * 2. + (1. - vS) * .06;
  if (!gl_FrontFacing) {
    n = -n;
    tone += .2;
  }
  tone = clamp(tone, 0., 1.);
  if (mat > 14.5) {
    soak = 1.3;
    mat = mat < 15.5 ? 0. : mat < 16.5 ? 11. : 14.;
  }
  if (mat > 10.5 && mat < 11.5) {
    o = vec4(leaf(uv, n, soak, vM.z), 0.);
    o.rgb = mix(o.rgb, o.rgb * vec3(.62, .52, .50), smoothstep(.55, .9, tone) * .6 * smoothstep(.2, .5, soak));
  } else if (mat > 11.5 && mat < 12.5) {
    vec4 q = texture(uNoise, uv * vec2(.12, .035) + vM.z);
    o = vec4(vec3(1.), mix(.70, .97, smoothstep(.16, .40, tone)) - .16 * smoothstep(.55, .95, q.b)); // the quill ran a little dry here and there
  } else if (mat > 12.5 && mat < 13.5) {
    vec4 q = texture(uNoise, uv * .02), r = texture(uNoise, uv * .3);
    o = vec4(mix(vec3(1., .985, .955), vec3(.80, .70, .55), smoothstep(.25, .95, tone + (q.r - .5) * .15)) * (.97 + .05 * r.g), ruled(uv, .1, 10., .7, tone, .06) * smoothstep(.45, .8, tone) * .4);
  } else if (mat > 13.5 && mat < 14.5) {
    vec2 g = vec2(uv.x + uv.y, uv.x - uv.y) / 1.7, c = floor(g), f = abs(fract(g) - .5);
    float odd = mod(c.x + c.y, 2.), w = max(fwidth(g.x), fwidth(g.y)), l = smoothstep(.035 + w, .035, .5 - max(f.x, f.y)), dt = smoothstep(.13 + w, .13, length(f)), nearby = smoothstep(.5, .15, w);
    o = tempera(mix(vC.rgb, vC.rgb * vC.rgb * .85, odd * nearby), uv, tone, soak, vM.z);
    float k = smoothstep(.45, .7, soak);
    o.rgb = mix(o.rgb, vec3(1., .96, .86), max(l, dt) * k * nearby * .9);
    o.a = max(o.a, max(l, dt * .8) * nearby * (1. - k) * .42);
  } else o = tempera(vC.rgb, uv, tone, soak, vM.z);
  o.rgb = mix(o.rgb, uHaze, vM.w * .85);
  o.a *= 1. - vM.w * .75;
}
`

// ---- the page itself
const BOOK = /* glsl */ `
uniform sampler2D uVines, uBar, uScript;
uniform vec4 uBlock[6], uLeaf, uRows;
/** Coverage of a baked line drawing: v is what the plate says, reach what it was baked with, grow moves the edge out (+) or in (-), all in metres. m: metres to a pixel */ float drawnIn(float v, float reach, float grow, float m) {
  return smoothstep(m * .75, -m * .75, (v * 2. - 1.) * reach - grow);
}
float edgeOf(float v, float reach, float grow, float w, float m) {
  return smoothstep(w + m * .8, w - m * .4, abs((v * 2. - 1.) * reach - grow));
}
`
/** Bare vellum outside the road: ruling, text, and, where it has been painted, hair-thin vines with leaves of gold. */
export const ground =
  BOOK +
  /* glsl */ `
in vec3 vW, vN, vC;
in vec4 vG;
in float vWat;
out vec4 o;
void main() {
  vec2 uv = vW.xz, b = vec2(-uv.x, uv.y);
  vec3 n = normalize(vN);
  float sh = shadeAt(uv), soak = paintAt(uv) * 1.3, out1 = vG.x, far = vG.w, m = length(fwidth(uv)) * .7, gd = distance(vW, cameraPosition);
  vec4 q = texture(uNoise, uv * .0083), r = texture(uNoise, uv * .047), f = texture(uNoise, uv * .61);
  // the skin: yellow on the hair side, blue-white where it was scraped thin, and the pores
  vec3 col = mix(vec3(1.), vec3(.965, .935, .875), smoothstep(.45, .95, q.r) * .9) * mix(vec3(1.), vec3(.975, .985, 1.), smoothstep(.6, .95, q.a) * .7);
  col *= 1. - .10 * smoothstep(.955, .99, f.g) * smoothstep(.55, .8, r.r) * smoothstep(60., 20., gd);
  float tone = clamp(.40 - .52 * dot(n, uSun), 0., 1.), dip = smoothstep(.10, .62, tone), ink = 0.;
  col *= mix(vec3(1.), vec3(.80, .69, .54), dip * .75);
  float fold = abs(b.x - uRows.z), deep1 = smoothstep(30., 0., fold), thread = 0.;
  col *= mix(vec3(1.), vec3(.50, .37, .25), deep1 * deep1 * .85);
  if (fold < 30.) { // the fold, the thread it is sewn with, and lines that follow the bend of the page
    float mu = max(fwidth(b.x), 1e-4), st = step(fract(b.y / 13.), .62);
    thread = smoothstep(.62 + mu, .62 - mu, fold) * st;
    ink = max(ink, smoothstep(.30 + mu, .30 - mu, fold) * (1. - st) * .95);
    ink = max(ink, ruled(b.yx, .0, 11., .9, .75, .04) * deep1 * .42);
    ink = max(ink * (1. - thread), smoothstep(.12 + mu, .10, abs(fold - .62)) * step(fract(b.y / 13. + .012), .644) * .9);
    col = mix(col, vec3(.98, .93, .80) * (.82 + .18 * step(.5, fract(b.y * .9 + fold * .8))), thread);
  }
  // ---- ruling, and what is written on it: only in one block at a time, so there is one look at the writing and not one for every block
  float rows = uRows.x, hair = .035, page = step(uLeaf.x, b.x) * step(b.x, uLeaf.z) * step(uLeaf.y, b.y) * step(b.y, uLeaf.w), rule = 0., inside = 0., written = 0., red = 0., lit = 0., thin1 = max(hair, m * .8);
  int block = -1;
  for (int i = 0; i < 6; i++) {
    vec4 B = uBlock[i];
    if (b.x < B.x - 14. || b.x > B.z + 14. || b.y < B.y - 40. || b.y > B.w + 40.) continue;
    float v = (B.w - b.y) / rows;
    rule = max(rule, smoothstep(thin1 + m, thin1, abs(fract(v + .5) - .5) * rows) * step(B.x - 9., b.x) * step(b.x, B.z + 9.) * step(B.y - 1., b.y) * step(b.y, B.w + 1.));
    rule = max(rule, max(smoothstep(thin1 + m, thin1, abs(b.x - B.x + 1.2)), smoothstep(thin1 + m, thin1, abs(b.x - B.z - 1.2))) * step(B.y - 26., b.y) * step(b.y, B.w + 26.));
    if (b.x >= B.x && b.x <= B.z && b.y >= B.y && b.y <= B.w) block = i;
  }
  vec4 B = uBlock[max(block, 0)];
  float v = (B.w - b.y) / rows, row = floor(v), h = fract(sin(row * 12.9 + float(block) * 7.7) * 437.5), y = (1. - fract(v)) * rows / ${UNIT}, x = (b.x - B.x) / ${UNIT} + floor(h * 7.) * 37.;
  float letters = texture(uScript, vec2(x / 320., (y - .2 + floor(fract(h * 31.) * 4.) * 10. + 1.4) / 40.)).r;
  if (block >= 0) {
    float done = block == 5 ? step(uRows.y, b.y) : 1., last = step(.86, h) * .45, mu = m / ${UNIT};
    inside = 1.;
    written = done * smoothstep(12., 14., out1) * step((b.x - B.x) / (B.z - B.x), 1. - last);
    red = step(.90, fract(h * 17.3));
    lit = drawnIn(letters, .8, .03, mu) * step(y, 10.) * written;
    lit = mix(lit, .30 * smoothstep(1., 2.4, y) * smoothstep(8.8, 7.2, y) * written, smoothstep(.45, 1.3, mu));
  }
  ink = max(ink, rule * page * (.22 + .2 * r.r) * smoothstep(.2, .35, r.a));
  // ---- where the page ends: the edges of the leaves under it, and then red leather, tooled in gold
  float past = max(abs(b.x) - uLeaf.z, abs(b.y) - uLeaf.w), me = m + .02;
  // (tooled into the leather or grown on the vines: gold is laid further down, in one place for both)
  vec2 gildAt = uv;
  vec3 gildN = vec3(0., 1., 0.);
  float gild = 0., gildOwn = .4;
  if (past > -2.) {
    for (int i = 0; i < 3; i++) {
      float at = float(i) * 10.5, e1 = past - at;
      ink = max(ink, smoothstep(.14 + me, .10, abs(e1)) * .9);
      ink = max(ink, smoothstep(.05 + me, .03, abs(e1 - 1.2 - .5 * r.r)) * .4);
      col *= 1. - .16 * smoothstep(5.5, 0., e1) * step(0., e1);
    }
    float hide = smoothstep(27. - me, 27. + me, past);
    if (hide > 0.) {
      vec2 g = vec2(b.x + b.y, b.x - b.y) / 6.4, fg = abs(fract(g) - .5);
      float fw = max(fwidth(g.x), fwidth(g.y)), tool = max(smoothstep(.03 + fw, .02, .5 - max(fg.x, fg.y)), smoothstep(.13 + fw, .12, abs(length(fg) - .07))) * smoothstep(.6, .15, fw), band = smoothstep(.5 + me, .4, abs(past - 30.)) + smoothstep(.25 + me, .2, abs(past - 32.)), k = smoothstep(.25, .45, soak + (r.r - .5) * .2);
      vec3 hideC = mix(vec3(.62, .20, .15), vec3(.74, .27, .19), r.r) * (.9 + .16 * f.g);
      float worked = min(1., band + tool * step(33.5, past)) * .9;
      col = mix(col, mix(vec3(1.), hideC * (1. - worked), k), hide);
      gildAt = uv * .6;
      gild = worked * k * hide;
      ink = mix(ink, max(band * .6, tool * .45) * (1. - k), hide);
    }
  }
  // ---- vines: a ghost of them is there from the start, in plummet
  float open = smoothstep(.4, 2.2, out1) * (1. - inside * smoothstep(9., 13., out1)) * page;
  if (open > .01 && m < .9) {
    const float Z = 24. / ${VINES}.;
    float mv = m * Z;
    vec4 V = textureGrad(uVines, uv / ${VINES}. + .13, dFdx(uv) / ${VINES}., dFdy(uv) / ${VINES}.);
    float k1 = smoothstep(.10, .45, soak + (r.r - .5) * .3), k2 = clamp((soak - .35 - .25 * r.a) * 1.9, 0., 1.), thin = smoothstep(.16, .04, mv), g2 = (k2 - 1.) * .42;
    float stem = drawnIn(V.r, .75, mv * .3, mv), au = drawnIn(V.g, .75, g2, mv), p1 = drawnIn(V.b, .75, g2, mv), p2 = drawnIn(V.a, .75, g2, mv);
    ink = max(ink, stem * open * mix(.13, .80, k1) * mix(.30, 1., thin));
    if (k2 > .0) {
      vec2 cell = floor(uv / 20. + .26);
      float h = fract(sin(dot(cell, vec2(12.9, 78.2))) * 437.5), show = open * step(.001, k2);
      vec3 A = uPig[int(h * 3.99)], C = uPig[int(fract(h * 7.7) * 3.99)];
      col = mix(col, A * (.93 + .14 * f.g), p1 * show);
      col = mix(col, C * (.93 + .14 * f.g), p2 * show);
      if (au > .01) {
        gildAt = uv * 1.3;
        gildN = normalize(vec3((V.g - .5) * .8, .62, (V.r - .5) * .6));
        gildOwn = h;
        gild = au * show;
        col *= 1. - gild;
      }
      float edge = max(edgeOf(V.g, .75, g2, .035, mv), max(edgeOf(V.b, .75, g2, .035, mv), edgeOf(V.a, .75, g2, .035, mv)));
      ink = max(ink * (1. - max(au, max(p1, p2)) * show), edge * show * .90 * thin);
    }
  }
  if (gild > 0.) col += leaf(gildAt, gildN, 1.3, gildOwn) * gild;
  if (red > .5) col = mix(col, uPig[1], lit * .92);
  else ink = max(ink, lit * (.80 + .2 * f.r));
  // ---- shadows are drawn, with a pen: a few parallel strokes
  if (sh > .01) ink = max(ink, ruled(uv, .62, 10., .8, .75, .08) * sh * .42);
  col *= mix(vec3(1.), vec3(.86, .80, .74), sh * .55);
  if (tone > .42) ink = max(ink, ruled(b, .02, 11., .8, tone, .05) * smoothstep(.42, .75, tone) * .45);
  if (vWat > .02 && vW.y < uRows.w + .16) { // water, as everybody knew it looked: combed. It ends where the land comes up out of it
    float w1 = uv.y / 2.2 + .32 * sin(uv.x * .55 + uTime * .9) + .12 * sin(uv.x * 1.7 - uTime * 1.3), fw = fwidth(w1) + 1e-4, ln = smoothstep(1.5 * uPx * fw + fw, .4 * fw, abs(fract(w1) - .5)), k = smoothstep(.2, .5, soak + (r.r - .5) * .3), band = step(.5, fract(w1 * .5));
    vec3 sea = mix(uPig[0], vec3(.62, .78, .84), .35 + .25 * band);
    col = mix(vec3(1.), sea, k);
    col = mix(col, vec3(1.), ln * k * .9 * smoothstep(.5, .2, fw));
    ink = max(ln * (1. - k) * .6 * smoothstep(.5, .2, fw), smoothstep(.05, .02, abs(vW.y - uRows.w - .12)) * .85);
  }
  col = mix(col, uHaze, far * .85);
  ink *= 1. - far * .75;
  float rl = drawnAt(uv);
  o = vec4(mix(BLANK, col, rl), clamp(ink, 0., 1.) * rl);
}
`
/** The road is the bar of the border: a strip of gold down either side, colour between, and a white tendril in the colour. */
export const road =
  BOOK +
  /* glsl */ `
in vec3 vW, vK;
in vec4 vR;
in float vF;
out vec4 o;
void main() {
  vec2 uv = vW.xz;
  float s = vR.x, d = vR.y, w = vR.z, e = w * .5, a = abs(d), sh = shadeAt(uv), soak = paintAt(uv) * 1.35, m = max(fwidth(d), 1e-4), ms = max(fwidth(s), 1e-4), mm = max(m, ms);
  int k = int((vK.z < 0. ? vK.x : vK.y) + .5);
  vec4 q = texture(uNoise, vec2(s, d) * .031), r = texture(uNoise, vec2(s, d) * .23);
  // which way is across, in the world
  vec3 px = dFdx(vW), py = dFdy(vW), up = normalize(cross(py, px) * sign(cross(py, px).y) + 1e-9), side = normalize((cross(py, up) * dFdx(d) + cross(up, px) * dFdy(d)) * sign(dot(up, cross(px, py))) + 1e-9);
  float wob = (texture(uNoise, vec2(s * .011, .3)).r - .5) * .22, A = a + wob, G0 = e - 1.15, G1 = e - .12, ink = 0., line = max(.055, m * .75);
  // ---- colour, and the tendril on it
  int c = k == 0 ? 0 : k == 6 ? 3 : k == 8 ? 2 : 1;
  vec4 body = tempera(uPig[c], vec2(s, d), .32 + sh * .42, soak, .37);
  vec3 col = body.rgb;
  float kk = smoothstep(.35, .75, soak + (q.r - .5) * .3), field = smoothstep(G0 - .25, G0 - .5, A);
  if (k == 3) { // boards, laid over the gutter by the besiegers
    float bd = s / 1.35 + (texture(uNoise, vec2(floor(s / 1.35) * .137, .4)).r - .5) * .12, i = floor(bd), h = fract(sin(i * 12.9) * 437.5), f = abs(fract(bd) - .5), fw = fwidth(bd);
    vec4 grain = texture(uNoise, vec2(d * .035 + h, bd * .35));
    vec3 wood = mix(vec3(.80, .62, .42), vec3(.90, .76, .56), h) * (.88 + .22 * grain.b);
    col = mix(vec3(1.), wood * mix(1., .72, sh), smoothstep(.25, .32, soak + (h - .5) * .3));
    ink = max(ink, smoothstep(.035 + fw, .02, .5 - f) * smoothstep(.6, .2, fw) * .85);
    ink = max(ink, smoothstep(.10 + mm, .07, length(vec2((fract(bd) - .5) * 1.35, abs(a - G0 + 1.) - .0))) * smoothstep(.4, .1, mm));
  } else if (k == 1) {
    vec2 g = vec2(s + d, s - d) / 3.4, f = abs(fract(g) - .5);
    vec2 cc = floor(g);
    float fw = max(fwidth(g.x), fwidth(g.y)), l = smoothstep(.02 + fw, .02, .5 - max(f.x, f.y)), dt = smoothstep(.12 + fw, .12, length(f)), nb = smoothstep(.5, .12, fw);
    col = mix(col, tempera(uPig[int(mod(cc.x + cc.y, 2.)) == 0 ? 0 : 1], vec2(s, d), .32 + sh * .42, soak, .7).rgb, field * nb);
    col = mix(col, vec3(1., .97, .88), max(l, dt) * kk * field * nb * .85);
    ink = max(ink, max(l, dt) * field * nb * (1. - kk) * .4);
  } else {
    vec2 T = vec2(s / ${BAR}., d / w + .5);
    vec2 V = textureGrad(uBar, T, vec2(dFdx(s) / ${BAR}., dFdx(d) / w), vec2(dFdy(s) / ${BAR}., dFdy(d) / w)).rg;
    float white = drawnIn(V.r, .8, max(0., mm * .25 - .05), mm), lf = drawnIn(V.g, .8, 0., mm), fade1 = smoothstep(1.4, .4, mm);
    col = mix(col, mix(uPig[c], vec3(1.), .30) * (.95 + .1 * r.g), lf * kk * field * .85 * fade1);
    col = mix(col, vec3(1., .975, .92), max(white, edgeOf(V.g, .8, 0., .035, mm) * .8) * kk * field * fade1 * .92);
    ink = max(ink, max(edgeOf(V.r, .8, 0., .03, mm), edgeOf(V.g, .8, 0., .03, mm)) * (1. - kk) * field * fade1 * .55);
  }
  // pearls along the inside of the gold, to tell you how fast you are going
  float pe = length(vec2(abs(fract(s / 3.) - .5) * 3., A - G0 + .62)), pd = smoothstep(.17 + mm, .17, pe) * smoothstep(1., .3, mm);
  col = mix(col, vec3(1., .98, .93), pd * kk);
  ink = max(ink, smoothstep(.05 + mm, .04, abs(pe - .17)) * (1. - kk) * .5 * smoothstep(.6, .2, mm));
  // ---- gold down both sides, standing a little proud of the page; and where one colour ends and the next begins, a knot of it. Laid in one place, for it is never both
  float gin = smoothstep(G0 - m, G0 + m, A) * smoothstep(G1 + m, G1 - m, A), t = (A - G0) / (G1 - G0), sd = sign(d), j = abs(vK.z), lobes = 1.15 + .55 * abs(cos(d * 1.15)), knot = j < 3. ? smoothstep(lobes + mm, lobes - mm, j) * smoothstep(G0 + m, G0 - m, A) : 0.;
  if (gin > .0 || knot > 0.) {
    bool tied = knot > gin;
    float bev = smoothstep(.22, .0, t) - smoothstep(.78, 1., t), dot1 = length(vec2(abs(fract(s / 1.5) - .5) * 1.5, (t - .5) * (G1 - G0)));
    vec3 N = tied ? up + cross(up, side) * sign(vK.z) * smoothstep(.6, 1., j / lobes) * .7 : up - side * sd * bev * .75;
    vec3 au = leaf(tied ? vec2(s, d) + 17. : vec2(s, d + 40. * sd), normalize(N), soak, tied ? .53 : .21 + .3 * step(0., d));
    float bead = 1. - .35 * smoothstep(.13 + mm, .10, abs(dot1 - .02)) * smoothstep(.5, .15, mm) * smoothstep(.4, .8, soak);
    col = mix(col, au * bead * mix(vec3(1.), vec3(.74, .64, .60), sh * .8), gin);
    ink = mix(ink, ink * .1, gin);
    col = mix(col, au, knot);
    ink = mix(ink, 0., knot);
  }
  if (j < 3.) ink = max(ink, smoothstep(line + mm, line - mm * .3, abs(j - lobes)) * smoothstep(G0 + m, G0 - m, A) * .9);
  // ---- firm outlines
  float L = max(smoothstep(line * 1.5 + m, line * 1.5 - m * .4, abs(A - G1)), max(smoothstep(line + m, line - m * .4, abs(A - G0)), smoothstep(line * .6 + m, line * .6 - m * .4, abs(A - G0 + .28)) * .7));
  ink = max(ink, L * (.80 + .25 * r.r));
  if (sh > .01) ink = max(ink, ruled(uv, .62, 10., .8, .75, .08) * sh * .40);
  col = mix(col, vec3(1.), smoothstep(G1, G1 + .05, A));
  col = mix(col, uHaze, vF * .8);
  ink *= 1. - vF * .7;
  float rl = drawnAt(uv);
  o = vec4(mix(BLANK, col, rl), clamp(ink, 0., 1.) * rl);
}
`

/** The heavens as everybody drew them: spheres within spheres, each paler where it begins, turning slowly round a sun with a face. Below them hills like sugar loaves, with a castle on every third. */
export const sky = /* glsl */ `
in vec3 vD;
in vec2 vP;
out vec4 o;
uniform vec3 uSkyTop, uSkyLow, uCloud;
uniform float uSkySoak, uDisc;
float rod(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.));
}
void main() {
  vec3 d = normalize(vD), look = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float az = atan(d.x, d.z), el = asin(clamp(d.y, -1., 1.)), m = length(vec2(dFdx(el), dFdy(el))) + 1e-5, turned = atan(look.x, look.z);
  vec4 a = texture(uNoise, vec2(az * .477, el * 1.7 + .1)), b = texture(uNoise, vec2(az * 1.91, el * 6. + .4));
  float so = clamp(uSkySoak * 1.5 - (a.r * .55 + .06), 0., 1.), k = smoothstep(0., .10, so), ink = 0., pw = m * uPx;
  // ---- spheres
  vec3 S = normalize(vec3(uSun.x, .30 * length(uSun.xz), uSun.z)), X = normalize(cross(S, vec3(0., 1., 0.))), Y = cross(X, S);
  float rho = acos(clamp(dot(d, S), -1., 1.)), th = atan(dot(d, Y), dot(d, X)), u = (rho - .20) / .185, i0 = floor(u);
  float N = max(6., floor(6.2831853 * (.20 + i0 * .185) / .085)), scal = abs(fract(th / 6.2831853 * N + uTime * .012 * (mod(i0, 2.) * 2. - 1.)) - .5) * 2., u2 = u - .11 * sqrt(max(0., 1. - scal * scal)), i = floor(u2), f = u2 - i;
  vec3 deep = mix(uSkyTop, uSkyTop * vec3(.80, .84, .94), mod(i, 2.));
  float step1 = clamp(floor(f * 13.) / 5., 0., 1.);
  vec3 blue = mix(mix(vec3(1.), uCloud, min(1., step1 * 3.)), deep, step1 * step1 * (3. - 2. * step1)) * (.96 + .07 * b.b);
  float ring = min(f, 1. - f) * .185, edge = f < .5 ? ring : 9.;
  vec3 col = blue;
  col = mix(col, vec3(1.), smoothstep(pw * 2.6 + m, pw * 2.2, edge) * .95);
  ink = max(ink, smoothstep(pw * 1.0 + m, pw * .5, abs(edge - pw * 3.)) * mix(.34, .55, k) * step(-.5, i));
  // ---- stars of gold: they flash as you turn
  if (i > -.5 && el > .02) {
    float n = floor(6.2831853 * (.20 + (i + .55) * .185) / .17), v = th / 6.2831853 * n + uTime * .006 * (mod(i, 2.) * 2. - 1.) * (3. / (2. + i)), c = floor(v), h = fract(sin(c * 12.9 + i * 78.2) * 437.5), h2 = fract(h * 57.3), h3 = fract(h * 317.7);
    vec2 p = vec2((fract(v) - .5 - (h2 - .5) * .45) * 6.2831853 / n * (.20 + (i + .55) * .185), (u - i - .56 - (h3 - .5) * .26) * .185);
    float r = length(p), t = atan(p.y, p.x) + h * 6., R = mix(.0085, .019, h * h), arms = h3 > .5 ? 8. : 6., star = R * mix(.42, 1., pow(abs(cos(t * arms * .5)), 3.)), in1 = smoothstep(m, -m, r - star) * step(.22, h);
    float L = .50 + .75 * pow(.5 + .5 * sin(h * 50. + turned * 26. + uTime * .4), 4.);
    col = mix(col, shine(L), in1);
    ink = mix(ink, 0., in1 * k);
    ink = max(ink, smoothstep(pw * 1.1 + m, pw * .4, abs(r - star)) * step(.22, h) * mix(.55, .75, k));
  }
  // ---- the sun
  if (rho < .26 && uDisc > .5) {
    vec2 p = vec2(dot(d, X), dot(d, Y)) / .092;
    float r = length(p), t = th / 6.2831853 * 20. + uTime * .05, c = floor(t), g = abs(fract(t + (mod(c, 2.) > .5 ? .16 * sin(r * 9. - uTime * 2.) * step(1., r) : 0.)) - .5) * 2., R = mod(c, 2.) > .5 ? 2.25 : 2.0, ray = (1. - (r - 1.) / (R - 1.)) * .92 - g, mr = m / .092, in1 = max(smoothstep(mr, -mr, r - 1.), smoothstep(0., .12, ray) * step(1., r) * step(r, R));
    vec3 gold = shine(.55 + .35 * sin(turned * 5. + r * 2.) + .25 * (1. - r) + (b.r - .5) * .3);
    col = mix(col, gold, in1);
    float ln = smoothstep(pw * 11. + mr, pw * 7., abs(r - 1.)) + smoothstep(.16, .02, abs(ray - .06)) * step(1.02, r) * step(r, R) * .8;
    vec2 q = vec2(abs(p.x), p.y);
    float wd = pw * 9.;
    ln = max(ln, smoothstep(wd + mr, wd, abs(length((q - vec2(.36, .16)) * vec2(1., 1.7)) - .17)));
    float shut = step(fract(uTime * .19), .035);
    vec2 eye = vec2(p.x - .07 * sin(turned * 2. + uTime * .3), p.y);
    ln = max(ln, smoothstep(.085, .06, length(vec2(abs(eye.x) - .36, eye.y - .16))) * (1. - shut));
    ln = max(ln, smoothstep(wd + mr, wd, abs(q.y - .16)) * step(abs(q.x - .36), .16) * shut);
    ln = max(ln, smoothstep(wd + mr, wd, abs(length(q - vec2(.36, .02)) - .42)) * step(.33, q.y));
    ln = max(ln, smoothstep(wd + mr, wd, rod(p, vec2(.07, .30), vec2(.13, -.16))));
    ln = max(ln, smoothstep(wd + mr, wd, rod(p, vec2(.13, -.16), vec2(-.05, -.18))));
    ln = max(ln, smoothstep(wd + mr, wd, abs(length(p - vec2(0., -.10)) - .46)) * step(p.y, -.40));
    col = mix(col, uPig[1] * 1.15, smoothstep(.17, .10, length(q - vec2(.55, -.20))) * .75);
    ink = mix(ink, min(1., ln) * mix(.75, .95, k), max(in1, min(1., ln)));
  }
  // ---- and the moon opposite, half asleep
  {
    vec3 M = normalize(vec3(-S.x, .26, -S.z)), MX = normalize(cross(M, vec3(0., 1., 0.))), MY = cross(MX, M);
    vec2 p = vec2(dot(d, MX), dot(d, MY)) / .075;
    if (dot(d, M) > .9 && uDisc > .5) {
      float r = length(p), cut = length(p - vec2(.52, .16)) - .86, mr = m / .075, body = max(r - 1., -cut), in1 = smoothstep(mr, -mr, body), wd = pw * 9.;
      col = mix(col, mix(vec3(.90, .92, .95), vec3(1.), .5 + .5 * sin(turned * 6. + p.y * 2.)) * vec3(.98, .98, 1.), in1);
      float ln = smoothstep(wd + mr, wd * .6, abs(body));
      ln = max(ln, smoothstep(wd + mr, wd, rod(p, vec2(-.62, .22), vec2(-.42, .18))));
      ln = max(ln, smoothstep(wd + mr, wd, abs(length(p - vec2(-.44, -.30)) - .16)) * step(p.y, -.33) * step(p.x, -.40));
      ink = mix(ink, ln * .85, max(in1, ln));
    }
  }
  // ---- toward the ground the blue runs out
  float hz = smoothstep(.17, .015, el);
  col = mix(col, uSkyLow, hz * .92);
  ink *= 1. - hz * .8;
  col = mix(vec3(1.), col, k);
  // ---- hills
  for (int j = 0; j < 3 && el < .15; j++) {
    float cw = j == 0 ? .2094395 : j == 1 ? .1570796 : .1256637, y = -1., hh = 0., apex = 0.;
    for (int e = 0; e < 2; e++) {
      float v = az / cw + float(j) * .37 + .5 * float(e), c = floor(v), n = floor(6.2831853 / cw + .5), h = fract(sin(mod(c, n) * 12.9 + float(j) * 7.7 + float(e) * 31.) * 437.5), x = (fract(v) - .5 - (h - .5) * .25) * 2., H = (j == 0 ? .070 : j == 1 ? .050 : .030) * (.55 + .85 * fract(h * 17.3)), yy = H * (1. - pow(abs(x), 1.7) * 1.25);
      if (yy > y) {
        y = yy;
        hh = h;
        apex = x * cw * .5;
      }
    }
    y += (b.r - .5) * .0025;
    float e1 = el - y, in1 = smoothstep(m, -m, e1);
    // a castle on top
    float ln = 0.;
    if (fract(hh * 7.7) > .52 && j < 2 && e1 < .045) {
      float H = (j == 0 ? .070 : .050) * (.55 + .85 * fract(hh * 17.3)), wall = 0., roof = 0.;
      vec2 p = vec2(apex, el - H + .004) / .012;
      for (int t = 0; t < 3; t++) {
        float x = p.x - (float(t) - 1.) * 1.05, top = t == 1 ? 1.9 : 1.15 + .35 * fract(hh * float(t + 3) * 9.1), box = max(abs(x) - .42, max(p.y - top, -p.y)), cone = max(top - p.y, abs(x) - .62 * (1. - (p.y - top) / 1.25)), mr = m / .012;
        wall = max(wall, smoothstep(mr, -mr, box));
        roof = max(roof, smoothstep(mr, -mr, cone));
        ln = max(ln, max(smoothstep(mr * 1.6, 0., abs(box)), smoothstep(mr * 1.6, 0., abs(cone))));
      }
      col = mix(col, mix(vec3(1.), vec3(.96, .84, .82), k), wall);
      col = mix(col, mix(vec3(1.), fract(hh * 3.3) > .5 ? uPig[1] : uPig[0], k), roof);
      ink = mix(ink, 0., max(wall, roof));
      ink = max(ink, ln * .5 * step(.0, p.y + .3));
    }
    vec3 hill = j == 0 ? vec3(.68, .78, .88) : j == 1 ? vec3(.62, .77, .72) : vec3(.66, .78, .56);
    hill = mix(hill, uSkyLow, smoothstep(0., .055, -e1) * .75);
    float con = fract(-e1 * 95. + hh * 3.);
    hill = mix(hill, vec3(1.), smoothstep(.25, .1, abs(con - .5)) * .45 * smoothstep(.004, .001, m));
    col = mix(col, mix(vec3(1.), hill, k), in1);
    ink = mix(ink, 0., in1);
    ink = max(ink, smoothstep(pw * 1.5 + m, pw * .6, abs(e1)) * (.34 + .1 * float(j)) * smoothstep(.15, .4, b.a + .1));
  }
  float rl = smoothstep(.0, 1., uReveal.z / 130. - b.r * .8);
  o = vec4(mix(BLANK, col, rl), clamp(ink, 0., 1.) * rl);
}
`

/** The last step: colours that keep inside their lines, outlines round whatever stands in front of something else, sparks where the gold is brightest, and all of it on skin. */
export const page = /* glsl */ `
void main() {
  vec2 px = 1. / uRes;
  vec4 nA = texture(uNoise, v * uRes / (300. * uPx)), nB = texture(uNoise, v * uRes / (74. * uPx) + uBoil * .37);
  float calm = 1. - uSpeed.w * .7;
  vec4 s0 = texture(uSheet, v + (nB.ra - .5) * .7 * uPx * px * calm);
  vec3 w = texture(uSheet, v + ((nA.ra - .5) * uMix.x + (nB.ra - .5) * .5) * uPx * px * calm).rgb;
  float ink = s0.a;
  // ---- burnished gold: only gold is bright and yellow at once, and where it is it throws a small cross of light
  vec3 spark = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec2 q = (i < 2 ? vec2(1., 0.) : vec2(0., 1.)) * (i % 2 == 0 ? 1. : -1.) * px * uPx * (5. + 5. * nA.g);
    vec3 c = texture(uSheet, v + q).rgb;
    spark += c * smoothstep(.12, .30, min(c.r, c.g) - c.b) * smoothstep(.93, 1., c.r) * smoothstep(.84, .95, c.g);
  }
  // ---- outlines
  vec2 e = px * max(1., uPx * 1.35);
  float z = lin(texture(uDepth, v).r), a = lin(texture(uDepth, v + vec2(e.x, 0.)).r), b = lin(texture(uDepth, v - vec2(e.x, 0.)).r), c = lin(texture(uDepth, v + vec2(0., e.y)).r), d = lin(texture(uDepth, v - vec2(0., e.y)).r), front = min(z, min(min(a, b), min(c, d)));
  float ed = max(abs(a + b - 2. * z), abs(c + d - 2. * z)) / z;
  float ol = smoothstep(.02, .08, ed) / (1. + max(0., front - 40.) * .014) * (1. - smoothstep(uFog.x * .7, uFog.y, front)) * smoothstep(.06, .26, nB.r + .14);
  ink = max(ink, ol * .84);
  // ---- the edges of the picture stay bare, and are a little browner from five hundred years of thumbs
  vec2 cc = abs(v * 2. - 1.);
  float asp = uRes.x / uRes.y, rim = max(cc.x, cc.y * (asp > 1. ? .96 : 1.02)), vg = smoothstep(.99, 1.02, rim + (nA.r - .5) * .035 + (texture(uNoise, cc.x > cc.y ? vec2(v.x * 1.5, v.y * 13.) : vec2(v.y * 1.5, v.x * 19.)).b - .5) * .022) * step(.001, uMix.w);
  w = mix(w, vec3(1.), vg);
  ink *= 1. - vg * .25;
  if (uSpeed.z > .001) { // speed: flourishes of the pen, running out from where you are going
    vec2 p = (v - uSpeed.xy) * vec2(asp, 1.);
    float an = atan(p.y, p.x) * 21., rr = length(p), i = floor(an), h = fract(sin(i * 127.1 + floor(uTime * 9.) * 7.7) * 43758.5), f = abs(fract(an + .09 * sin(rr * 21. + h * 9.)) - .5) * rr / 21. * uRes.y;
    ink = max(ink, smoothstep(1.5 * uPx, .2, f) * step(.62, h) * smoothstep(.24 + h * .3, .78, rr) * uSpeed.z * .55);
  }
  // ---- vellum
  vec2 g = gl_FragCoord.xy / max(1., uOut.y / 900.);
  vec4 t = texture(uNoise, g / 256.), t2 = texture(uNoise, g / 97. + .3), t3 = texture(uNoise, g / 1100.);
  float tooth = t.g * .55 + t2.g * .45;
  vec3 skin = uPaper * (1. + (tooth - .5) * uMix.z + (t3.r - .5) * uMix.z * .8) * mix(vec3(1.), vec3(.95, .885, .77), smoothstep(.55, 1.25, rim + (t3.a - .5) * .5) * uMix.w * .9);
  ink = clamp(ink * (.90 + .22 * tooth), 0., 1.);
  // gall ink is brown where it is thin and nearly black where it stood in a pool
  vec3 gall = mix(vec3(.52, .33, .19), uInk, smoothstep(.20, .82, ink));
  vec3 col = mix(skin * w, gall, ink) + spark * vec3(.20, .17, .09) * (1. - ink * .5) * uMix.w * 1.6;
  if (uFade > 0.) col = mix(skin, col, smoothstep(uFade * 1.3 - .3, uFade * 1.3, nA.r * .6 + nB.r * .4));
  o = vec4(impact(col, v), 1.);
}
`

/** The shadow under the car: a flat wash and a few strokes of the pen. */
export const shadow = /* glsl */ `
in vec2 q;
out vec4 o;
void main() {
  vec2 p = abs(q);
  float n = texture(uNoise, q * .21).r, d = length(max(p - vec2(.50, .64), 0.) / vec2(.44, .32)) + (n - .5) * .16, k = smoothstep(.86, .74, d), core = smoothstep(.6, .0, d);
  o = vec4(mix(vec3(1.), vec3(.74, .65, .62), k * .8) * (1. - core * .30), k * ruled(q * vec2(1.4, 2.8), .62, 8., .9, .8, .05) * .62 + core * .30);
}
`

// ---- what flies about
/** Your tyres lay gold: shell gold from a brush. Everybody else's leave ink. */
export function marks(mat, page) {
  mat.fragmentShader =
    page.head +
    GILT +
    /* glsl */ `
in vec4 v;
in float f;
flat in int c;
out vec4 o;
uniform vec3 uTint[8];
void main() {
  float a = texture(uNoise, vec2(v.x * .012, v.y * .21 + float(c) * .13)).b, b = texture(uNoise, vec2(v.x * .09, v.y * .06 + .4)).r, e = 1. - smoothstep(.70, .98, abs(v.y) + (b - .5) * .4), k = e * smoothstep(.80 - v.z * .95, .98 - v.z * .80, a * .7 + b * .3 + .18);
  vec3 col = uTint[c];
  if (c == 0) {
    vec3 n = normalize(vec3((a - .5) * .5, 1., (b - .5) * .4 + v.y * .25));
    col = shine(room(reflect(gaze(), n)) + (texture(uNoise, vec2(v.x * .5, v.y * .3)).g - .5) * .16);
  }
  o = vec4(col, clamp(k * (.62 + .38 * v.z), 0., .97) * (1. - f * .8));
}
`
}
/** Smoke is a cloud as painters of small pictures did them: scallops all round, a curl inside, white going over into blue. */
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
  float n = texture(uNoise, q * .16 + k.y * 7.).r, th = atan(q.y, q.x), N = 7. + floor(k.y * 3.99), lob = sqrt(1. - pow(abs(fract(th / 6.2831853 * N + k.y) - .5) * 2., 2.)), r = length(q) + (n - .5) * .20, edge = .66 + .15 * lob - .10 * k.x;
  float hole = smoothstep(k.x * 1.2 - .30, k.x * 1.2 - .24, n), a = smoothstep(edge, edge - .02, r) * hole;
  if (a < .02) discard;
  float fw = fwidth(r) + 1e-4, u = r * 3.1 - (th / 6.2831853 + .5), cu = abs(fract(u) - .5) / (fwidth(r) * 3.1 + 1e-4);
  float ln = max(smoothstep(2.6 * uPx, 1., abs(r - edge + 2. * fw) / fw), smoothstep(2. * uPx, .6, cu) * smoothstep(edge - .10, edge - .22, r) * .65), in2 = smoothstep(edge - .02, edge - .30, r);
  vec3 wash = uPaper * mix(vec3(1.), c.rgb, in2 * c.a), col = mix(wash, mix(uInk, vec3(.45, .30, .18), .4), min(1., ln) * .80 * (1. - k.x * .4));
  float z = lin(texture(uDepth, gl_FragCoord.xy / uView).r);
  o = vec4(col, a * k.z * smoothstep(-.05, .5, z - vz) * smoothstep(.4, 1.6, vz) * (1. - smoothstep(.60, 1., k.x)));
}
`
}
/** What a crash throws up: flakes of gold leaf, petals of colour, splinters of dry ink. */
export function splinters(mat, page) {
  mat.blending = 0 // none: a flake covers what is under it
  mat.vertexShader =
    page.head +
    /* glsl */ `
in vec2 aQ;
in vec4 iP, iV, iD;
out vec2 q;
flat out vec4 h;
out vec3 vN;
void main() {
  float age = uTime - iP.w;
  if (age <= 0. || age > 9.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec4 r = rnd4(iD.w);
  float light = step(.45, r.x), G = mix(16., 5., light), gy = landY(iP.xz + iV.xz * .7) + .04, vy = iV.y * mix(1., .75, light), t1 = (vy + sqrt(max(vy * vy + 2. * G * (iP.y - gy), .01))) / G, t = min(age, t1), u = max(age - t1, 0.), fly = (1. - exp(-t * mix(.4, 1.6, light))) / mix(.4, 1.6, light) + (1. - exp(-u * 4.)) * .1;
  vec3 c = vec3(iP.x + iV.x * fly, age < t1 ? iP.y + vy * t - .5 * G * t * t : gy, iP.z + iV.z * fly);
  c.xz += light * vec2(sin(t * 5. + r.y * 9.), cos(t * 4.3 + r.z * 9.)) * .22 * min(t, 1.);
  float an = (r.y - .5) * mix(30., 14., light) * t + r.w * 6., dn = smoothstep(0., .12, u), s = (.10 + iV.w * .85) * smoothstep(9., 7., age);
  vec3 X = turn(vec3(1., 0., 0.), normalize(r.yzw - .5), an), Y = turn(vec3(0., 0., 1.), normalize(r.yzw - .5), an);
  X = normalize(mix(X, vec3(cos(an), 0., sin(an)), dn));
  Y = normalize(mix(Y, vec3(-sin(an), 0., cos(an)), dn));
  q = vec2(aQ.x * 2. - 1., aQ.y);
  vN = normalize(cross(X, Y) + 1e-4);
  h = vec4(r.x, r.z, r.w, s);
  gl_Position = projectionMatrix * viewMatrix * vec4(c + (X * q.x + Y * q.y * (light > .5 ? .8 : .16)) * s * (light > .5 ? .55 : 1.3), 1.);
}
`
  mat.fragmentShader =
    page.head +
    GILT +
    /* glsl */ `
in vec2 q;
flat in vec4 h;
in vec3 vN;
out vec4 o;
void main() {
  vec3 c;
  if (h.x < .45) c = vec3(.36, .22, .13);
  else if (h.x < .80) {
    if (max(abs(q.x), abs(q.y)) > .72 + .28 * texture(uNoise, q * .13 + h.y).r) discard;
    c = shine(room(reflect(gaze(), normalize(vN) * (gl_FrontFacing ? 1. : -1.))) + .1);
  } else {
    if (length(vec2(q.x * .9, q.y * (1.25 + .5 * q.x))) > .85) discard;
    c = uPig[int(h.y * 3.99)];
  }
  o = vec4(c, 0.);
}
`
}
