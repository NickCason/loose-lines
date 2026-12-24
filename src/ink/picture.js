/**
 * Real pictures that hang in the drawing: a photograph of one sheet on the wall of another, a page somebody has kept, a label. They are laid on the sheet like any other colour, so they get the tooth of the paper and stand behind whatever is nearer.
 *
 *   const P = new Pictures(page)
 *   const a = P.window({ x, y, z, yaw, w, h }, { id: 'porto', floor: 0 })     a canvas one can look into: it has depth, it lives a little, and a polished floor shows it
 *   P.flat([{ x, y, z, yaw, w, h, uv }], canvas)                              small flat ones that share one texture, in a single draw call
 *   P.dispose()
 *
 * Everything that moves in them is worked out from the game clock.
 */
import * as THREE from 'three'
import { file } from '../core/file.js'

/** Pictures of sheets are this much wider than high, and their edge (a share of the width) is kept back: it comes into view when one looks in from the side. */
export const SHAPE = 760 / 532
const MARGIN = 0.065

/** What passes through a painting now and then: from, to (0..1, up is up), size (share of the width), how deep it goes (0 at the canvas, 1 the sky), and how often. The drawings are in cast() below, in this order. */
const CAST = ['boat', 'train', 'rocket', 'snail', 'whale', 'gull', 'plane', 'moth']
const LIFE = {
  porto: { who: 'boat', way: [-0.08, 0.486, 0.4, 0.486], size: 0.085, deep: 0.88, every: 34 },
  sumi: { who: 'gull', way: [1.08, 0.86, -0.1, 0.7], size: 0.06, deep: 0.7, every: 27, drip: [0.722, 0.6, 0.27] },
  works: { who: 'train', way: [1.15, 0.262, -0.15, 0.262], size: 0.2, deep: 0.8, every: 22 },
  fridge: { who: 'rocket', way: [0.12, 0.3, 0.95, 1.1], size: 0.09, deep: 0.8, every: 19 },
  margins: { who: 'snail', way: [-0.1, 0.12, 1.1, 0.12], size: 0.1, deep: 0, every: 60 },
  quiet: { who: 'whale', way: [-0.2, 0.4, 1.2, 0.4], size: 0.2, deep: 0.9, every: 40 },
  blackout: { who: 'moth', way: [0.2, 0.9, 0.8, 0.5], size: 0.04, deep: 0, every: 18 }
}
const OTHER = { who: 'plane', way: [-0.1, 0.62, 1.1, 0.9], size: 0.07, deep: 0, every: 30 }

const VIEW_VS = /* glsl */ `
in vec2 position;
uniform vec4 uAt, uSize, uGrow, uWave;
out vec2 vU;
out vec3 vP;
/** How far a ring on the water lifts the canvas at so many metres from where it was touched. */ float swell(float r, float age) {
  return sin(r * 1.7 - age * 8.) * exp(-r * .16 - age * 1.25) * smoothstep(age * 9. + .6, age * 9. - 1.2, r) * step(0., age);
}
void main() {
  float s = sin(uAt.w), c = cos(uAt.w);
  vec3 right = vec3(c, 0., -s), front = vec3(s, 0., c);
  vU = position;
#ifdef MIRROR
  vU = vU * vec2(1.2, 1.15) - vec2(.1, 0.);
#endif
  vec3 p = uAt.xyz + right * (vU.x - .5) * uSize.x + vec3(0., vU.y * uSize.y, 0.) + front * uSize.z;
  vec2 edge = min(vU, 1. - vU);
  p += front * swell(length((vU - uWave.xy) * uSize.xy), uTime - uWave.z) * uWave.w * .7 * smoothstep(0., .12, min(edge.x, edge.y));
#ifdef MIRROR
  // upside down under the floor, but as deep in the picture as the floor itself, so that whatever stands on the floor hides it
  p.y = 2. * uSize.w - p.y;
  vP = p;
  vec3 f = cameraPosition + (p - cameraPosition) * (cameraPosition.y - uSize.w) / max(cameraPosition.y - p.y, .01);
  vec4 q = projectionMatrix * viewMatrix * vec4(f, 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  gl_Position.z = q.z / q.w * gl_Position.w;
#else
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  if (uGrow.x > 0.) gl_Position = mix(vec4(gl_Position.xyz / max(gl_Position.w, .05), 1.), vec4((position * 2. - 1.) * uGrow.yz, -.9995, 1.), uGrow.x);
#endif
}
`
const VIEW_FS = /* glsl */ `
in vec2 vU;
in vec3 vP;
out vec4 o;
uniform sampler2D uPic, uDeep, uCast;
uniform vec4 uAt, uSize, uGrow, uWave, uWay, uWho, uDrip, uShow; // uShow: how much of it has been painted, 1 with a depth map, how bright
vec2 onImage(vec2 q) {
  float m = MARGIN * (1. - uGrow.x);
  return m + q * (1. - 2. * m);
}
/** How deep the picture is at q: 0 at the canvas, 1 the sky. */ float deepAt(vec2 q) {
  vec2 i = clamp(onImage(q), .004, .996);
  return uShow.y > .5 ? textureLod(uDeep, vec2(i.x * .5, i.y), 0.).r : max(smoothstep(.0, .5, i.y) * .86, step(.62, i.y));
}
vec3 look(vec2 i) {
  return texture(uPic, clamp(i, .002, .998)).rgb;
}
void main() {
  vec4 n = texture(uNoise, vU * vec2(1.43, 1.) * .9);
#ifdef MIRROR
  float k = (cameraPosition.y - uSize.w) / max(cameraPosition.y - vP.y, .01);
  vec3 f = cameraPosition + (vP - cameraPosition) * k, e = normalize(vP - cameraPosition);
  float wax = clamp(paintAt(f.xz) * 1.3 - .08, 0., 1.), up = clamp(vU.y, 0., 1.);
  vec4 g = texture(uNoise, f.xz * vec2(.31, .07)), h = texture(uNoise, f.xz * .9);
  vec2 i = onImage(vU + (vec2(g.b, h.r) - .5) * mix(.07, .012, wax) * (.3 + up));
  vec3 col = textureLod(uPic, clamp(i, .002, .998), mix(4.4, 1.6, wax) * (.45 + .55 * up)).rgb;
  float gold = max(max(-vU.x, vU.x - 1.), vU.y - 1.);
  if (gold > 0.) col = vec3(.80, .56, .20) * (.7 + .5 * g.b);
  float a = (.13 + .46 * wax) * mix(1.25, .55, smoothstep(.02, .5, -e.y)) * smoothstep(1.15, .75, vU.y) * smoothstep(.10, .085, gold) * (.72 + .5 * h.g * (1. - wax * .6));
  o = vec4(col, a * uShow.x);
#else
  vec3 e = vP - cameraPosition;
  float s = sin(uAt.w), c = cos(uAt.w), into = max(-dot(e, vec3(s, 0., c)), .3 * length(e) + .2);
  vec2 slope = vec2(dot(e, vec3(c, 0., -s)), e.y) / into, u = vU;
  slope *= (1. - uGrow.x) / sqrt(1. + dot(slope, slope) * 5.);
  // it gives like water
  vec2 m = (u - uWave.xy) * uSize.xy;
  float r = length(m) + .01, age = uTime - uWave.z, on = age > 0. && age < 5. ? uWave.w : 0., ring = 0.;
  if (on > 0.) {
    ring = cos(r * 1.7 - age * 8.) * exp(-r * .16 - age * 1.25) * smoothstep(age * 9. + .6, age * 9. - 1.2, r) * on;
    u += m / r * ring * .055 / vec2(1.43, 1.);
  }
  // look into it: where does this glance come to rest? The far things stay behind while the near ones pass
  vec2 q = u;
  float d = 0.;
  for (int k = 0; k < 4; k++) {
    d = deepAt(q);
    float t = d * 3.6;
    q = .5 + ((u - .5) * uSize.xy + slope * t) / (uSize.xy * (1. + t / 26.));
    q = mix(q, .5 + (q - vec2(.5, .46)) * mix(.30, .86, d), uGrow.w);
  }
  vec2 i = onImage(q) + (texture(uNoise, q * 1.7 + uBoil * .37).ra - .5) * .0026;
  vec2 j = clamp(i, .004, .996);
  float wet = uShow.y > .5 ? smoothstep(.4, .8, textureLod(uDeep, vec2(.5 + j.x * .5, j.y), 0.).r) : 0.;
  i += wet * vec2(sin(i.y * 210. - uTime * 1.6 + i.x * 9.), sin(i.y * 330. + uTime * 2.3 + sin(i.x * 40. + uTime))) * vec2(.0045, .0016);
  vec3 col = look(i);
  if (d > .97) {
    // the clouds drift: two copies slide, and take turns starting over
    float ph = uTime * .035 + n.a, a = fract(ph), b = fract(ph + .5);
    vec2 A = i - vec2((a - .5) * .05, 0.), B = i - vec2((b - .5) * .05, 0.);
    vec3 sky = mix(deepAt(q - vec2((a - .5) * .057, 0.)) > .97 ? look(A) : col, deepAt(q - vec2((b - .5) * .057, 0.)) > .97 ? look(B) : col, abs(a - .5) * 2.);
    col = sky;
  }
  if (uWho.x >= 0.) {
    // somebody passes
    float k = fract(uTime / uWho.w) / .62;
    vec2 at = mix(uWay.xy, uWay.zw, k), z = (i - at) / vec2(uWho.y, uWho.y * .5 * 1.4286);
    z.y += sin(uTime * 3.) * .02;
    if (uWay.z > uWay.x) z.x = -z.x;
    z += .5;
    if (k < 1. && z.x > 0. && z.x < 1. && z.y > 0. && z.y < 1. && d >= uWho.z) {
      vec4 g = texture(uCast, (z + vec2(mod(uWho.x, 4.), 1. - floor(uWho.x / 4.))) / vec2(4., 2.));
      col = mix(col, g.rgb, g.a);
    }
  }
  if (uDrip.z > 0.) {
    // and the sun is still wet
    float ph = fract(uTime / 15.), run = uDrip.y - uDrip.z * smoothstep(.02, .62, ph) * (.8 + .2 * sin(ph * 30.)), x = i.x - uDrip.x - (texture(uNoise, vec2(.3, i.y * .7)).r - .5) * .008;
    float line = smoothstep(.0052, .0030, abs(x)) * step(run, i.y) * step(i.y, uDrip.y), drop = smoothstep(.0105, .0080, length(vec2(x * 1.43, i.y - run)));
    col = mix(col, vec3(.79, .20, .17) * (.92 + .16 * n.g), max(line, drop) * (1. - smoothstep(.86, .99, ph)));
  }
  col += ring * vec3(.30, .32, .36) * smoothstep(.15, .7, ring + .25);
  // the weave of the canvas, and what the frame shades of it
  vec2 in1 = min(vU, 1. - vU) * uSize.xy;
  float shade = smoothstep(.02, .55, min(in1.x, uSize.y - vU.y * uSize.y)), blank = n.r * .75;
  col = mix(vec3(.86, .83, .76) * (.93 + .1 * n.g), col, smoothstep(blank, blank + .22, uShow.x * 1.02));
  col *= mix(1., mix(.62, 1., shade), 1. - uGrow.x) * uShow.z;
  o = vec4(clamp(col, 0., 1.), 0.);
#endif
}
`

const FLAT_VS = /* glsl */ `
in vec3 position, aN;
in vec4 aU;
out vec4 vU;
out vec3 vP, vN;
void main() {
  vU = aU;
  vP = position;
  vN = aN;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
`
/** Flat pictures have no light of their own: they wait for a lamp, or for the headlights. vU.z: how much one sees of them in the dark, vU.w: which one it is. */
const FLAT_FS = /* glsl */ `
in vec4 vU;
in vec3 vP, vN;
out vec4 o;
uniform sampler2D uPic;
uniform vec4 uPick;
void main() {
  vec4 c = texture(uPic, vU.xy);
  if (c.a < .5 || drawnAt(vP.xz) < .5) discard;
  vec3 d = vP - uBeam.xyz, lamp = LAMP(vP.xz + vN.xz * 1.4).rgb * 1.5;
  float f = dot(d.xz, uBeamD.xy), l = abs(dot(d.xz, vec2(uBeamD.y, -uBeamD.x)));
  lamp += vec3(1., .94, .8) * uBeam.w * smoothstep(0., 2.5, f) * smoothstep(uBeamD.z, uBeamD.z * .2, f) * smoothstep(uBeamD.w * (1.2 + f * .30), uBeamD.w * (.3 + f * .10), l) * .75;
  float near = 1. - smoothstep(uFog.x, uFog.y, length(vP - cameraPosition));
  vec3 col = c.rgb / max(c.a, .01) * min(vec3(1.), vU.z + lamp * (1. - vU.z));
  // of four lanes side by side, the one the car is on lights up, and arrows run along it
  float lane = vU.x * 4., on = step(abs(vU.w - uPick.x), .5) * step(abs(floor(lane) - uPick.y), .5) * uPick.z;
  vec3 full = c.rgb / max(c.a, .01);
  col = mix(col, full + .16 * (1. - full), on);
  float bow = abs(fract(lane) - .5), run = abs(fract(vU.y * 4. - bow * .8 - uTime * 1.5) - .5);
  col = mix(col, vec3(1., .97, .86), on * smoothstep(.10, .07, run) * smoothstep(.40, .37, bow) * .5);
  o = vec4(mix(uDry, col, near), 0.);
}
`

const TINTED = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -8
}

let troupe = null
/** The little actors that cross the paintings, eight to a strip, each in the manner of the sheet it belongs to. They look to the left. */
function cast() {
  if (troupe) return troupe
  const c = (troupe = document.createElement('canvas'))
  c.width = 1024
  c.height = 256
  const x = c.getContext('2d'),
    go = (k, w, col, pts, fill) => {
      x.save()
      x.translate((k % 4) * 256, Math.floor(k / 4) * 128)
      x.lineWidth = w
      x.lineCap = x.lineJoin = 'round'
      x.strokeStyle = col
      x.beginPath()
      pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)))
      if (fill) {
        x.fillStyle = fill
        x.fill()
      }
      if (w) x.stroke()
      x.restore()
    },
    arc = (cx, cy, r, a = 0, b = 6.6, ry = r) =>
      Array.from({ length: 19 }, (_, i) => [cx + Math.cos(a + ((b - a) * i) / 18) * r, cy + Math.sin(a + ((b - a) * i) / 18) * ry])
  // a steamer
  go(
    0,
    3,
    '#2b2730',
    [
      [36, 84],
      [222, 80],
      [204, 110],
      [58, 112],
      [36, 84]
    ],
    '#c8402f'
  )
  go(
    0,
    3,
    '#2b2730',
    [
      [82, 82],
      [84, 56],
      [176, 54],
      [178, 80]
    ],
    '#f7f0df'
  )
  go(
    0,
    3,
    '#2b2730',
    [
      [112, 54],
      [110, 24],
      [138, 22],
      [140, 54]
    ],
    '#e2b266'
  )
  go(0, 2, '#2b2730', [
    [96, 66],
    [108, 66]
  ])
  go(0, 2, '#2b2730', [
    [124, 66],
    [136, 66]
  ])
  for (let i = 0; i < 3; i++) go(0, 2.4, '#77707c', arc(140 + i * 28, 16 - i * 3, 9 + i * 3))
  // a train in white pencil, lit windows
  go(
    1,
    3,
    '#edf4ff',
    [
      [14, 104],
      [14, 74],
      [48, 74],
      [50, 56],
      [80, 56],
      [80, 104],
      [14, 104]
    ],
    '#1c4687'
  )
  go(1, 3, '#edf4ff', [
    [24, 74],
    [24, 52],
    [34, 52],
    [34, 74]
  ])
  for (let i = 0; i < 2; i++) {
    go(
      1,
      3,
      '#edf4ff',
      [
        [90 + i * 80, 104],
        [90 + i * 80, 62],
        [162 + i * 80, 62],
        [162 + i * 80, 104],
        [90 + i * 80, 104]
      ],
      '#1c4687'
    )
    for (let k = 0; k < 4; k++)
      go(
        1,
        1.5,
        '#edf4ff',
        [
          [98 + i * 80 + k * 16, 72],
          [108 + i * 80 + k * 16, 72],
          [108 + i * 80 + k * 16, 84],
          [98 + i * 80 + k * 16, 84],
          [98 + i * 80 + k * 16, 72]
        ],
        '#ffb347'
      )
  }
  for (const u of [28, 62, 104, 148, 184, 228]) go(1, 2.6, '#edf4ff', arc(u, 106, 7), '#1c4687')
  // a crayon rocket
  go(
    2,
    9,
    '#2f6fd0',
    [
      [34, 64],
      [70, 40],
      [170, 40],
      [170, 88],
      [70, 88],
      [34, 64]
    ],
    '#fff6e0'
  )
  go(2, 9, '#d8322f', [
    [170, 40],
    [206, 22],
    [196, 64],
    [206, 108],
    [170, 88]
  ])
  go(2, 7, '#2f6fd0', arc(108, 64, 13))
  go(2, 9, '#f0a020', [
    [206, 50],
    [238, 56],
    [212, 64],
    [244, 74],
    [206, 80]
  ])
  // a snail with a tower for a house
  go(
    3,
    4,
    '#5a3420',
    [
      [14, 104],
      [30, 76],
      [44, 88],
      [60, 104],
      [226, 104],
      [196, 94],
      [70, 96]
    ],
    '#d8b06a'
  )
  go(3, 5, '#5a3420', arc(126, 66, 38, 0.3, 6.5), '#a8322c')
  go(3, 4, '#e6b648', arc(126, 66, 22, 0, 7.5))
  go(3, 4, '#e6b648', arc(126, 66, 9))
  go(3, 3, '#5a3420', [
    [26, 78],
    [16, 54]
  ])
  go(3, 3, '#5a3420', [
    [36, 80],
    [36, 54]
  ])
  // the back of a whale
  go(
    4,
    5,
    '#2b2a38',
    [
      [10, 104],
      [40, 66],
      [96, 44],
      [160, 52],
      [214, 84],
      [250, 104],
      [10, 104]
    ],
    '#4f6f8f'
  )
  go(4, 4, '#2b2a38', [
    [96, 44],
    [98, 22]
  ])
  go(4, 4, '#2b2a38', [
    [98, 24],
    [78, 8]
  ])
  go(4, 4, '#2b2a38', [
    [98, 24],
    [120, 8]
  ])
  go(4, 4, '#2b2a38', arc(58, 78, 4))
  // a bird, two strokes of the brush
  go(5, 10, '#1b1b22', [
    [22, 44],
    [70, 40],
    [122, 74]
  ])
  go(5, 10, '#1b1b22', [
    [122, 74],
    [176, 34],
    [236, 46]
  ])
  go(5, 6, '#1b1b22', [
    [96, 74],
    [150, 78]
  ])
  // a paper plane
  go(
    6,
    4,
    '#2b2730',
    [
      [16, 74],
      [236, 24],
      [150, 100],
      [118, 72],
      [16, 74]
    ],
    '#ffffff'
  )
  go(6, 3, '#2b2730', [
    [118, 72],
    [236, 24]
  ])
  go(6, 3, '#2b2730', [
    [118, 72],
    [124, 112],
    [150, 100]
  ])
  // a moth
  go(
    7,
    4,
    '#ffe9b0',
    [
      [128, 70],
      [60, 20],
      [40, 70],
      [128, 74]
    ],
    '#ffd48a'
  )
  go(
    7,
    4,
    '#ffe9b0',
    [
      [128, 70],
      [196, 20],
      [216, 70],
      [128, 74]
    ],
    '#ffd48a'
  )
  go(7, 5, '#ffe9b0', [
    [128, 50],
    [128, 104]
  ])
  return c
}

const texture = (img, mips = true) => {
    const t = new THREE.Texture(img)
    t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
    t.generateMipmaps = mips
    t.anisotropy = 4
    t.needsUpdate = true
    return t
  },
  fetched = async (url) => {
    const i = new Image()
    i.src = url
    await i.decode()
    return i
  },
  /** Pictures that somebody has sent for, and nobody has hung yet. */
  ordered = new Map(),
  load = (url) => {
    const pic = ordered.get(url) || fetched(url)
    ordered.delete(url)
    return pic
  },
  /** The files of a sheet: its picture, in one of its skies or as it always is, and how deep that is. */
  painted = (id, mood) => file(`./sheets/${id}${mood ? '-' + mood : ''}.webp`),
  depth = (id) => file(`./sheets/${id}-deep.webp`)
/** Send for the picture of a sheet before there is a wall to hang it on. */
export function order(id, mood) {
  for (const url of [painted(id, mood), depth(id)]) {
    const pic = fetched(url)
    pic.catch(() => {})
    ordered.set(url, pic)
  }
}

/** The colour of the light that a picture throws into the room: its average, a little stronger than life. */
function shine(pic) {
  const c = document.createElement('canvas'),
    x = ((c.width = c.height = 8), c.getContext('2d', { willReadFrequently: true })),
    sum = [0, 0, 0]
  x.drawImage(pic, 0, 0, 8, 8)
  const d = x.getImageData(0, 0, 8, 8).data
  for (let i = 0; i < 256; i++) if (i % 4 < 3) sum[i % 4] += d[i] / 64 / 255
  const l = (sum[0] + sum[1] + sum[2]) / 3 || 1
  return sum.map((v) => Math.max(0.12, l + (v - l) * 1.7) * (0.72 / Math.max(l, 0.42)))
}

/** One canvas on the wall that can be looked into, and entered. */
class Window {
  constructor(owner, at, { floor = 0, lift = 0.12 }) {
    this.at = at
    this.owner = owner
    const V = (...a) => ({ value: new THREE.Vector4(...a) })
    this.own = {
      uPic: { value: owner.blank },
      uDeep: { value: owner.blank },
      uCast: { value: owner.cast },
      uAt: V(at.x, at.y + 0.1, at.z, at.yaw),
      uSize: V(at.w, at.h, lift, floor),
      uGrow: V(0, 1, 1, 0),
      uWave: V(0.5, 0.3, -99, 0),
      uWay: V(0, 0, 0, 0),
      uWho: V(-1, 0, 0, 1),
      uDrip: V(0, 0, 0, 0),
      uShow: V(0, 0, 0.94, 0)
    }
    this.mesh = owner._mesh(owner.plane, owner._make(VIEW_VS, VIEW_FS, this.own), 3.6, at)
    this.glint = floor === null ? null : owner._mesh(owner.plane, owner._make(VIEW_VS, VIEW_FS, this.own, { MIRROR: 1 }, TINTED), 4.4, at)
    this.painted = 0
  }
  /** Hang the picture of sheet `id`, in one of its other skies if you like. It appears as if it were being painted. Can be called again at any time; the last word counts. */
  async show(id, mood = null) {
    const word = (this.word = {})
    this.id = id
    const [pic, deep] = await Promise.all([
      load(painted(id, mood)).catch((e) => (mood ? load(painted(id)) : Promise.reject(e))),
      load(depth(id)).catch(() => null)
    ])
    if (this.owner.gone || this.word !== word) return null
    this._put(pic, deep)
    this.glow = shine(pic)
    const L = LIFE[id] || OTHER,
      o = this.own
    o.uWay.value.set(...L.way)
    o.uWho.value.set(CAST.indexOf(L.who), L.size, L.deep, L.every)
    o.uDrip.value.set(...(L.drip || [0, 0, 0]), 0)
    return pic
  }
  /** Hang any drawing: a canvas, flat, and nobody lives in it. */
  put(canvas) {
    this.id = null
    this._put(canvas, null)
    this.own.uWho.value.x = -1
    this.own.uDrip.value.z = 0
  }
  _put(pic, deep) {
    const o = this.own,
      keep = (k, t) => {
        this.owner._drop(o[k].value)
        o[k].value = t
        this.owner.textures.add(t)
      }
    keep('uPic', texture(pic))
    if (deep) keep('uDeep', texture(deep, false))
    o.uShow.value.y = deep ? 1 : 0
    this.painted = 0.001
  }
  /** Something has touched it at u v (0..1) at time t. */
  touch(u, v, t, k = 1) {
    this.own.uWave.value.set(u, v, t, k)
  }
  /** How far it has come off the wall: e 0 hangs, 1 fills the sheet. dive: how far one has gone into it. */
  grow(e, dive, aspect) {
    this.own.uGrow.value.set(e, aspect > SHAPE ? 1 : SHAPE / aspect, aspect > SHAPE ? aspect / SHAPE : 1, dive)
    this.mesh.renderOrder = e > 0 ? 12.5 : 3.6
  }
  frame(dt) {
    if (this.painted > 0 && this.painted < 1) this.painted = Math.min(1, this.painted + dt * 0.9)
    this.own.uShow.value.x = this.painted
  }
  /** off: it has been taken down for the moment. */
  set visible(v) {
    this.mesh.visible = v && !this.off
    if (this.glint) this.glint.visible = v && !this.off && this.painted > 0
  }
}

export class Pictures {
  constructor(page) {
    this.page = page
    this.windows = []
    this.meshes = []
    this.materials = new Set()
    this.textures = new Set()
    this.gone = false
    const n = 18,
      m = 12,
      p = [],
      ix = []
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(i / n, j / m)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i
        ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1)
      }
    this.plane = new THREE.BufferGeometry()
    this.plane.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 2))
    this.plane.setIndex(ix)
    this.plane.boundingSphere = new THREE.Sphere() // the corners are flat, and three.js would look for a third number
    this.blank = new THREE.DataTexture(new Uint8Array([219, 211, 194, 255]), 1, 1, THREE.RGBAFormat)
    this.blank.needsUpdate = true
    this.cast = texture(cast())
    this.textures.add(this.cast)
    this.frustum = new THREE.Frustum()
    this.m4 = new THREE.Matrix4()
    this.ball = new THREE.Sphere()
  }
  _make(vs, fs, own, defines = {}, state = { blending: THREE.NoBlending }) {
    const P = this.page,
      m = P.make(vs, fs, {
        state: { ...state, side: THREE.DoubleSide },
        defines: { MARGIN, LAMP: P.u.uLight ? 'lightAt' : 'vec4', ...defines }
      })
    m.uniforms = { ...P.u, ...own }
    this.materials.add(m)
    return m
  }
  _mesh(geometry, material, order, at) {
    const m = new THREE.Mesh(geometry, material)
    m.frustumCulled = false
    m.renderOrder = order
    m.userData = { c: new THREE.Vector3(at.x, at.y + at.h / 2, at.z), r: Math.hypot(at.w, at.h) * 0.62 + 1 }
    this.page.scene.add(m)
    this.meshes.push(m)
    return m
  }
  _drop(t) {
    if (this.textures.delete(t)) t.dispose()
  }
  window(at, o = {}) {
    const w = new Window(this, at, o)
    this.windows.push(w)
    return w
  }
  /** Small flat pictures that share one drawing (a canvas or an image). list: { x, y, z, yaw, w, h, uv: [left, bottom, right, top], dim: how well it is seen in the dark, flat: true for one that lies on the floor }. */
  flat(list, drawing, order = 3.7) {
    const p = [],
      n = [],
      u = [],
      ix = [],
      t = texture(drawing)
    this.textures.add(t)
    for (const [which, { x, y, z, yaw, w, h, uv = [0, 0, 1, 1], dim = 0.2, flat = false }] of list.entries()) {
      const s = Math.sin(yaw),
        c = Math.cos(yaw),
        k = p.length / 3
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ]) {
        const q = (a - 0.5) * w
        if (flat) p.push(x + c * q - s * b * h, y, z - s * q - c * b * h)
        else p.push(x + c * q, y + b * h, z - s * q)
        n.push(s, 0, c)
        u.push(uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * b, dim, which)
      }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3))
    g.setAttribute('aN', new THREE.BufferAttribute(new Float32Array(n), 3))
    g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(u), 4))
    g.setIndex(ix)
    return this._mesh(g, this._make(FLAT_VS, FLAT_FS, { uPic: { value: t }, uPick: { value: new THREE.Vector4(-1, 0, 0, 0) } }), order, {
      x: 0,
      y: 0,
      z: 0,
      w: 1e4,
      h: 1e4
    })
  }
  /** Once a frame, before the page is drawn. dt: seconds. */
  frame(dt, camera) {
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const R = this.page.u.uReveal.value
    for (const w of this.windows) {
      // while the house is still being drawn, a picture waits until the drawing has reached its wall
      if (Math.hypot(w.at.x - R.x, w.at.z - R.y) > R.z - 9) {
        w.visible = false
        continue
      }
      w.frame(dt)
      this.ball.center.copy(w.mesh.userData.c)
      this.ball.radius = w.mesh.userData.r
      w.visible = w.own.uGrow.value.x > 0 || this.frustum.intersectsSphere(this.ball)
      // its reflection reaches far into the room, and shows even when the picture itself is above the edge of the sheet
      if (w.glint && w.painted > 0) {
        this.ball.center.y = -w.at.h / 2
        w.glint.visible = !w.off && this.frustum.intersectsSphere(this.ball)
      }
    }
  }
  dispose() {
    this.gone = true
    for (const m of this.meshes) {
      this.page.scene.remove(m)
      m.geometry.dispose()
    }
    for (const m of this.materials) m.dispose()
    for (const t of [...this.textures, this.blank]) t.dispose()
    this.textures.clear()
  }
}
