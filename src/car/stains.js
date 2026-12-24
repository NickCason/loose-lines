import * as THREE from 'three'
import { clamp, hash2, smooth } from '../core/math.js'
import { soft } from '../ink/glsl.js'

/**
 * The world leaves its mark: whoever slides through wet watercolour gets splashed with it. The sills behind the wheels first, then arches, doors and tail; more, the longer the slide; and it fades slowly.
 *
 * Everything follows from the clock and one list. Eight times a second, while the tyres throw something up, a row is added: when, and how the car looks from then on. How it looks at any moment is the last row before it, a little faded.
 * So slow motion and the flip-book need nothing, and UNDO only forgets the end of the list.
 *
 * A row is made of a few splashes. Each has a colour of its own, and knows how much of it there is on the left and on the right.
 *
 * theme.stain says what a sheet throws up, and in which colours: 'wash' | 'wax' | 'dust' | 'leaf' | 'dots' | 'glow', or { kind, colours: [0xrrggbb, …] }. Without it, it is what the medium is made of.
 */
const RATE = 8, // rows a second
  SPLASHES = 6,
  WIDTH = 5, // red green blue left right
  ROW = SPLASHES * WIDTH,
  MOST = 4096,
  FADE = 55, // seconds until a third is left
  WET = 5 // seconds until it has dried
const KINDS = ['', 'wash', 'wax', 'dust', 'leaf', 'dots', 'glow'],
  MADE_OF = ['wash', 'wash', 'dust', 'wax']

/** What there is to throw up on a sheet. */
function supplies(T) {
  const own = typeof T.stain === 'string' ? { kind: T.stain } : T.stain || {},
    kind = own.kind || MADE_OF[T.medium] || 'wash',
    A = T.accents
  const colours =
    own.colours ||
    (kind === 'wax'
      ? (T.marks || [A[1], A[2], A[3], A[4]]).slice(0, 4)
      : kind === 'dust'
        ? T.medium === 2
          ? [0xe8f0fa, 0xe8f0fa, A[4], A[2]]
          : [T.surf.sand, T.surf.asphalt, T.surf.gravel]
        : kind === 'leaf'
          ? [0xe9b53a, 0xf2cc60, 0xd99a22]
          : kind === 'dots' || kind === 'glow'
            ? [A[1], A[2], A[3], A[4]]
            : T.medium === 1
              ? [T.ink, T.ink, T.surf.asphalt, T.ink, A[1], 0x5a6478]
              : null) // null: whatever colour the street has just there
  return { kind, colours }
}
const rgb = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]

export class Stains {
  /** near(x, z): the colours of the street at that place, as [[r, g, b], …] */
  constructor(page, near) {
    const { kind, colours } = supplies(page.theme)
    this.kind = KINDS.indexOf(kind)
    this.colours = colours?.map(rgb)
    this.near = near
    this.surf = page.theme.surf
    this.n = 0
    this.t = null
    this.rows = null
    this.u = {
      uSplash: { value: this.kind },
      uLayers: { value: LAYERS[kind].length },
      ...Object.fromEntries(['uGrid', 'uShake', 'uShift', 'uPiece'].map((name, k) => [name, { value: rows(kind, k) }])),
      uStainC: { value: Array.from({ length: SPLASHES }, () => new THREE.Vector4()) },
      uStainA: { value: Array.from({ length: SPLASHES }, () => new THREE.Vector2()) },
      uStained: { value: 0 }
    }
  }
  reset() {
    this.n = 0
    this.shown = null
  }
  rewind(t) {
    while (this.n > this.first && this.t[(this.n - 1) % MOST] > t) this.n--
    this.shown = null
  }
  get first() {
    return Math.max(0, this.n - MOST)
  }
  /** Between physics steps. c: the car. */
  step(t, c) {
    const beat = Math.floor(t * RATE)
    if (beat === this.beat) return
    this.beat = beat
    if (!c.grounded || c.speed < 4) return
    const slide = c.slide ? clamp(Math.abs(c.beta) * 1.5) * smooth(4, 14, c.speed) : c.spin > 0.5 ? 0.3 : 0,
      off = !c.on && /grass|gravel|sand|water/.test(c.surf) ? 0.35 * smooth(6, 20, c.speed) : 0,
      k = Math.max(slide, off)
    if (k < 0.1) return
    if (!this.rows) {
      this.rows = new Float32Array(MOST * ROW)
      this.t = new Float64Array(MOST)
    }
    const i = this.n++,
      at = (i % MOST) * ROW,
      was = i > this.first ? ((i - 1) % MOST) * ROW : -1,
      left = was < 0 ? 0 : Math.exp(-(t - this.t[(i - 1) % MOST]) / FADE),
      R = this.rows
    this.t[i % MOST] = t
    for (let j = 0; j < ROW; j++) R[at + j] = was < 0 ? 0 : R[was + j] * (j % WIDTH > 2 ? left : 1)
    const side = clamp(c.beta * 2.2, -1, 1), // the side that goes first gets most
      more = k * 0.13,
      a = more * (1 - side * 0.65),
      z = more * (1 + side * 0.65),
      turn = Math.floor(t * 2) // for half a second everything goes to one splash
    let s = at
    if (this.colours) {
      // a sheet with inks of its own: every splash keeps its ink, and they stay pure
      const j = Math.floor(hash2(turn, 11) * SPLASHES) % SPLASHES
      s += j * WIDTH
      R.set(this.colours[j % this.colours.length], s)
    } else {
      // whatever colour the street has here goes to a splash that has it already and is not full, or else to the faintest, which takes it on. All in one, they would end as mud
      const [r, g, b] = off > slide ? rgb(this.surf[c.surf] ?? 0x9a8f7a) : this._colour(c, turn)
      let least = 1e9
      for (let j = at; j < at + ROW; j += WIDTH) {
        const much = Math.max(R[j + 3], R[j + 4]),
          near = much > 0 && much < 0.9 && Math.hypot(R[j] - r, R[j + 1] - g, R[j + 2] - b) < 0.12
        if (near || much < least) {
          s = j
          least = near ? -1 : much
        }
      }
      const share = Math.max(a, z) / (Math.max(a, z) + Math.max(R[s + 3], R[s + 4]) * 0.5)
      R[s] += (r - R[s]) * share
      R[s + 1] += (g - R[s + 1]) * share
      R[s + 2] += (b - R[s + 2]) * share
    }
    R[s + 3] = Math.min(1.25, R[s + 3] + a)
    R[s + 4] = Math.min(1.25, R[s + 4] + z)
  }
  _colour(c, turn) {
    const L = this.near(c.x, c.z)
    return L[Math.floor(hash2(turn, 11) * L.length) % L.length]
  }
  /** What there is on the car at time t, into the numbers for the lacquer. */
  at(t) {
    if (t === this.shown) return
    this.shown = t
    let a = this.first,
      b = this.n
    while (a < b) {
      const m = (a + b) >> 1
      if (this.t[m % MOST] <= t) a = m + 1
      else b = m
    }
    const U = this.u,
      i = a - 1
    if (i < this.first) {
      U.uStained.value = 0
      for (const v of U.uStainA.value) v.set(0, 0)
      return
    }
    const age = t - this.t[i % MOST],
      left = Math.exp(-age / FADE),
      wet = Math.exp(-age / WET),
      at = (i % MOST) * ROW,
      R = this.rows
    let most = 0
    for (let j = 0; j < SPLASHES; j++) {
      const s = at + j * WIDTH
      U.uStainC.value[j].set(R[s], R[s + 1], R[s + 2], wet)
      U.uStainA.value[j].set(R[s + 3] * left, R[s + 4] * left)
      most = Math.max(most, R[s + 3] * left, R[s + 4] * left)
    }
    U.uStained.value = most
  }
}

/**
 * How each kind is laid on: layer upon layer, and every layer is a grid of cells with one piece of something in each. For the shader these are four times four numbers a layer:
 *   uGrid: how many cells a metre to the right is, across and up, and then the same for a metre upward
 *   uShake: the same for the two parts of the noise that make a line tremble
 *   uShift: from where the cells are counted, across and up; a number that shuffles the rows of strokes; and where in the noise the layer looks for its grain
 *   uPiece: what the pieces are; how well their paint covers; how willingly they are there; and how fine that grain is
 */
const DROP = 0, // thrown on, with a tail to where it came from
  STROKE = 1, // of wax, to and fro
  SCRAP = 2, // of gold leaf, torn, each lying a little differently
  DOT = 3, // as they come off a press: three plates, none of them where it should be
  BREATH = 4, // of dust: here it is only counted how much of each
  layer = (what, per, { turn = 0, tear = 0, shift = 0, strong = 1, press = 1, grain = 1, off = 0 } = {}) => {
    const c = Math.cos(turn) * per,
      s = Math.sin(turn) * per
    return [
      c,
      s,
      -s,
      c,
      tear * per,
      0,
      0,
      tear * per,
      shift - tear * per * 0.5,
      shift - tear * per * 0.5,
      0,
      off,
      what,
      strong,
      press,
      grain
    ]
  },
  /** Row number i from the bottom up, with strokes as long as a hand. Somebody has scribbled along a slope of a little less than half a right angle. */
  scribble = (i) => [
    -0.48 / 0.017,
    0.88 / 0.19,
    0.88 / 0.017,
    0.48 / 0.19,
    0,
    0.01 / 0.19,
    0.01 / 0.017,
    0,
    -0.005 / 0.017,
    71 * i - 0.005 / 0.19,
    37 * i,
    0.37 * i,
    STROKE,
    0.97,
    3.3,
    7.3
  ],
  wet = [
    layer(DROP, 1 / 0.034, { shift: 3.7 / 0.034, strong: 0.9, press: 1.5 }),
    layer(DROP, 1 / 0.085, { tear: 0.014, strong: 0.95, press: 1.5 })
  ],
  LAYERS = {
    wash: wet,
    wax: [scribble(0), scribble(1), layer(DROP, 1 / 0.031, { strong: 0.95, press: 1.05 })],
    dust: Array.from({ length: SPLASHES }, () => layer(BREATH, 1)),
    leaf: [layer(SCRAP, 1 / 0.085, { press: 1.6 }), layer(SCRAP, 1 / 0.037, { shift: 5.3, press: 1.6 })],
    dots: [0, 1, 2].map((i) => layer(DOT, 1 / 0.021, { turn: 0.26 + 0.52 * i, shift: 0.37 * i, press: 1.5, grain: 0.7, off: 0.31 * i })),
    glow: wet
  },
  /** Numbers k of all layers, one after the other. */
  rows = (kind, k) => {
    const a = new Float32Array(SPLASHES * 4)
    LAYERS[kind].forEach((l, i) => a.set(l.slice(k * 4, k * 4 + 4), i * 4))
    return a
  }

/**
 * For the shader of the lacquer: stain() gives the colour that lies on the spot l (which faces n, both in the car's own frame) and how much of the lacquer it hides. px: how many metres of car there are to a pixel.
 * uSplash: which kind, in the order of KINDS; 0 where there is nothing to be splashed with.
 */
export const STAIN = /* glsl */ `
#define SPLASHES ${SPLASHES}
const int DUST = ${KINDS.indexOf('dust')}, LEAF = ${KINDS.indexOf('leaf')}, GLOW = ${KINDS.indexOf('glow')}, DROP = ${DROP}, STROKE = ${STROKE}, SCRAP = ${SCRAP}, DOT = ${DOT}, BREATH = ${BREATH};
uniform int uSplash, uLayers;
uniform vec4 uGrid[SPLASHES], uShake[SPLASHES], uShift[SPLASHES], uPiece[SPLASHES]; // LAYERS
uniform vec4 uStainC[SPLASHES]; // colour, and how wet it still is
uniform vec2 uStainA[SPLASHES]; // how much on the left and on the right
uniform float uStained;
uniform vec2 uAxles;
/** 1 where everything lands, behind the wheels and low down; 0 where nothing ever does. (And nothing on the wheels: they turn under it.) */ float exposed(vec3 l, vec3 n) {
  float f = l.z - uAxles.x, r = l.z - uAxles.y, h = l.y - .35;
  if (min(f * f, r * r) + h * h < .1156) return 0.;
  float low = max(${soft(1.02, 0.14, 'l.y')}, ${soft(-1.95, -2.15, 'l.z')} * ${soft(1.25, 0.3, 'l.y')}), front = ${soft(0.3, -0.3, 'f')} * ${soft(-2.7, -0.5, 'f')}, rear = ${soft(0.34, -0.3, 'r')};
  return low * sqrt(low) * (max(front, rear) * .78 + .22) * (${soft(0.5, 0.95, 'n.y', -0.45)} + 1.);
}
/** Which splash a random number belongs to. */ int whose(float h) {
  return int(h * (float(SPLASHES) - .01));
}
vec4 four(vec2 i) {
  return fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)), dot(i, vec2(71.7, 157.3)))) * 43758.5453);
}
float gLevel; // which size of the noise is as fine as a pixel of the car
/** The noise at p, where it runs k times as fast as the car's own metres. Its size is worked out once and by hand: most spots leave before they need any of it, and after that no driver could work it out by itself. */ vec4 grain(vec2 p, float k) {
  return textureLod(uNoise, p, gLevel + log2(k));
}
/** 0 more than w outside of an edge, 1 more than w inside. */ float edge(float x, float w) {
  float q = min(max(x + w, 0.) / (w + w), 1.);
  return q * q * (q * -2. + 3.);
}
vec4 stain(vec3 l, vec3 n, float px) {
  vec3 a = vec3(mag(n.x), mag(n.y), mag(n.z)), c = vec3(0.);
  vec2 uv = a.y > max(a.x, a.z) ? l.zx : a.x > a.z ? l.zy : l.xy;
  float reach = exposed(l, n), left = ${soft(-0.35, 0.35, 'l.x')}, cover = 0., rim = 0., all = 0.;
  if (reach * uStained < .02) return vec4(0.);
  gLevel = log2(px * float(textureSize(uNoise, 0).x));
  vec4 big = grain(uv * vec2(.55, .9), .9), fine = grain(uv * vec2(1.9, 3.1) + .3, 3.1);
  bool film = uSplash == 1 || uSplash == GLOW;
  if (film) { // a film of it low down, with a dark rim where it dried, and drops higher up
    int j = whose(grain(uv * vec2(.23, .41) + .17, .41).a);
    float e = mix(uStainA[j].y, uStainA[j].x, left) * reach * 1.25 - big.r * .72 - fine.r * .28, lies = ${soft(0, 0.05, 'e')};
    c = uStainC[j].rgb;
    rim = lies * ${soft(0.16, 0.03, 'e')};
    cover = lies * (fine.g * .30 + .66);
  }
  for (int i = 0; i < uLayers; i++) {
    vec4 grid = uGrid[i], shake = uShake[i], shift = uShift[i], piece = uPiece[i];
    int what = int(piece.x);
    vec2 g = uv.x * grid.xy + uv.y * grid.zw + fine.r * shake.xy + fine.a * shake.zw + shift.xy;
    if (what == STROKE) g.y += fract(sin(floor(g.x) * 91.7 + shift.z) * 4375.5) * 9.;
    vec2 k = floor(g), at = g - k - .5;
    vec4 h = four(k);
    int s = what > SCRAP ? i : whose(what == STROKE ? h.x : h.y);
    vec2 much = what == DOT ? uStainA[i] + uStainA[i + 3] : uStainA[s];
    vec3 ink = uStainC[s].rgb;
    float want = mix(much.y, much.x, left) * reach * piece.z, w = px * length(grid.xy), on;
    if (what == BREATH) {
      float m = mix(much.y, much.x, left);
      all = max(all, m);
      c += ink * m;
      cover += m;
    } else if (what == DOT) {
      float r = min(sqrt(max(want - grain(uv * piece.w + shift.w, piece.w).r * .75, 0.)), 1.) * .62;
      on = r < .03 ? 0. : edge(r - length(at), w);
      c = cover > .01 ? mix(ink, mix(c, c * ink, on * cover), on * cover + 1. - on) : ink;
      cover = max(cover, on);
    } else {
      if (what == STROKE) {
        float press = clamp(want - h.y * 1.87, 0., .9999999) * (h.z * .3 + .80) * ${soft(0.56, 0.36, 'mag(at.x)')};
        on = ${soft(1, 1.25, 'grain(uv * piece.w + shift.w, piece.w).g + press')};
        c = mix(c, ink * (h.w * .22 + .86), on);
      } else if (what == SCRAP) {
        float t = h.w * 6.3, ct = cos(t), st = sin(t), r = (h.x * .24 + .18) * ${soft(0, 0.12, 'want - h.z')};
        vec2 q = h.xz * -.3 + at + .15;
        float in1 = min(max(fine.r * -.16 + r - max(mag(q.x * ct - q.y * st), mag(q.x * st + q.y * ct) * (h.w + 1.)) + w + .08, 0.) / w, 1.);
        on = r < .02 ? 0. : in1 * in1 * (in1 * -2. + 3.);
        c = mix(c, ink * (h.w * .5 + .72), on);
      } else {
        float r = max((h.w * h.w * .30 + .10) * ${soft(0, 0.25, 'want - h.z')}, .02);
        vec2 q = h.xz * -.34 + at + .17;
        float tail = min(max(q.x, 0.) / r * .3875, 1.), d = length(vec2(q.x * .62, (h.x * -.5 + .1) * q.x + q.y)) / (tail * tail * (tail * 1.1 - 1.65) + 1.);
        on = r > .02 ? edge(r - d, max(w, .01)) : 0.;
        rim = mix(rim, ${soft(0.55, 1, 'd / r')} * on, on);
        c = mix(c, ink, on);
      }
      cover = max(cover, on * piece.y);
    }
  }
  if (uSplash == DUST) { // thicker the lower, blown back in streaks
    float streak = grain(vec2(uv.x * .30, uv.y * 2.7), 2.7).b * .5 + big.r * .3 + fine.g * .2, lies = min(all * reach * 1.15, 1.);
    c /= max(cover, 1e-3);
    cover = max(${soft(0.95, 1.55, 'grain(uv * 11., 11.).g * .25 + streak + lies', 0.88)}, lies * reach * .25);
  }
  if (film) c *= rim * -.38 + 1.;
  return vec4(c, cover);
}
`
