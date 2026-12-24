import * as THREE from 'three'
import { HEAD } from '../ink/glsl.js'
import { clamp } from '../core/math.js'

/**
 * What you have drawn on your car.
 *
 * It is kept as strokes, never as a picture: which pen, which ink, and the way the pen went over the bodywork, point by point, in the car's own frame. A stroke takes about a hundred letters in localStorage, and it can be drawn again as fine as anybody wants.
 *
 * The lacquer needs a picture, though. The body is looked at from five sides (left, right, above, front, rear), and the five views lie next to each other on one square texture. Every spot of the bodywork belongs to the view it faces most.
 * A stroke is painted into every view that can see it, each time as wide as it is on the bodywork, not as it would look from there. So it runs on across the edge from one view to the next, and nobody can tell where that was.
 */

/** r: half its width in metres. alive: how much of that depends on the hand (fast is thin). dry: how much the tooth of the surface shows. off: it takes away. */
export const PENS = [
  { id: 'marker', name: 'Marker', r: 0.017, alive: 0.12 },
  { id: 'liner', name: 'Fine liner', r: 0.0048, alive: 0.1 },
  { id: 'brush', name: 'Brush', r: 0.026, alive: 0.85 },
  { id: 'crayon', name: 'Crayon', r: 0.015, alive: 0.15, dry: 1 },
  { id: 'rubber', name: 'Rubber', r: 0.03, off: true }
]
export const INKS = [0x17171c, 0xfaf6ec, 0xd8321f, 0xf2b21b, 0x2f8f4e, 0x2a62c8, 0x7a3ca8, 0xef6aa0]
/** What happens on the other side: nothing; the same as in a mirror; or turned round, so that numbers can be read there too. */
export const SIDES = ['one', 'mirrored', 'turned']
export const MOST = 400 // strokes

const WIDTH = 7, // a point: x y z, the way the surface faces there, half the width of the line
  FINE = 0.0008, // metres a line may stray when its points are thinned out
  KEY = 'loose-lines-livery-'

// ---- strokes
/** { pen, ink, both, q: [x, y, z, nx, ny, nz, r, …] } */
export const stroke = (pen, ink, both, q = []) => ({ pen, ink, both, q })
const count = (s) => s.q.length / WIDTH

/** Leave out every point that the line passes anyway (Douglas and Peucker). */
export function thin(s, fine = FINE) {
  const q = s.q,
    n = count(s),
    keep = new Uint8Array(n),
    todo = [[0, n - 1]],
    A = [0, 0, 0, 0],
    D = [0, 0, 0, 0],
    at = (i, k) => q[i * WIDTH + (k < 3 ? k : 6)]
  if (n < 3) return s
  keep[0] = keep[n - 1] = 1
  while (todo.length) {
    const [a, b] = todo.pop()
    let far = 0,
      far2 = fine * fine,
      l2 = 0
    for (let k = 0; k < 4; k++) {
      A[k] = at(a, k)
      D[k] = at(b, k) - A[k]
      l2 += D[k] * D[k]
    }
    for (let i = a + 1; i < b; i++) {
      let t = 0,
        d2 = 0
      for (let k = 0; k < 4; k++) t += (at(i, k) - A[k]) * D[k]
      t = clamp(l2 > 0 ? t / l2 : 0)
      for (let k = 0; k < 4; k++) d2 += (at(i, k) - A[k] - D[k] * t) ** 2
      if (d2 > far2) {
        far2 = d2
        far = i
      }
    }
    if (far) {
      keep[far] = 1
      todo.push([a, far], [far, b])
    }
  }
  return stroke(
    s.pen,
    s.ink,
    s.both,
    q.filter((_, i) => keep[Math.floor(i / WIDTH)])
  )
}
/** A direction in two bytes: the ball folded flat into a square. */
function fold(x, y, z) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1
  let u = x / l,
    v = y / l
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]
  return [Math.round((u * 0.5 + 0.5) * 255), Math.round((v * 0.5 + 0.5) * 255)]
}
function unfold(a, b) {
  let x = (a / 255) * 2 - 1,
    y = (b / 255) * 2 - 1
  const z = 1 - Math.abs(x) - Math.abs(y)
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
/** All strokes as one word. Millimetres, each point as the way from the last one, which takes a byte per direction. */
export function pack(strokes) {
  const B = [],
    whole = (v) => {
      for (v = v < 0 ? -2 * v - 1 : 2 * v; v > 127; v >>= 7) B.push((v & 127) | 128)
      B.push(v)
    }
  for (const s of strokes) {
    B.push(s.pen | (s.both << 4), s.ink)
    whole(count(s))
    const was = [0, 0, 0]
    for (let i = 0; i < s.q.length; i += WIDTH) {
      for (let k = 0; k < 3; k++) {
        const mm = Math.round(s.q[i + k] * 1000)
        whole(mm - was[k])
        was[k] = mm
      }
      B.push(...fold(s.q[i + 3], s.q[i + 4], s.q[i + 5]), clamp(Math.round(s.q[i + 6] * 5000), 1, 255))
    }
  }
  let t = ''
  for (let i = 0; i < B.length; i += 4096) t += String.fromCharCode(...B.slice(i, i + 4096))
  return '1' + btoa(t)
}
export function unpack(word) {
  const out = []
  try {
    if (word?.[0] !== '1') return out
    const t = atob(word.slice(1))
    let i = 0
    const byte = () => {
        if (i >= t.length) throw new Error('cut off')
        return t.charCodeAt(i++)
      },
      whole = () => {
        let v = 0,
          b = 128
        for (let k = 0; b > 127; k += 7) v |= ((b = byte()) & 127) << k
        return v & 1 ? -(v + 1) / 2 : v / 2
      }
    while (i < t.length && out.length < MOST) {
      const a = byte(),
        s = stroke(Math.min(a & 15, PENS.length - 1), byte() % INKS.length, Math.min(a >> 4, 2)),
        n = whole(),
        p = [0, 0, 0]
      for (let j = 0; j < n; j++) {
        for (let k = 0; k < 3; k++) p[k] += whole()
        s.q.push(p[0] / 1000, p[1] / 1000, p[2] / 1000, ...unfold(byte(), byte()), byte() / 5000)
      }
      out.push(s)
    }
  } catch {
    /* half a word: what could be read of it */
  }
  return out
}

// ---- five views on one sheet
/** For each view: which axes run right and up in it, which one it looks along, and from which side. */
const VIEWS = [
    { a: 2, b: 1, c: 0, from: 1 },
    { a: 2, b: 1, c: 0, from: -1 },
    { a: 2, b: 0, c: 1, from: 1 },
    { a: 0, b: 1, c: 2, from: 1 },
    { a: 0, b: 1, c: 2, from: -1 }
  ],
  NEARLY = 0.62, // a line is painted into the view its spot belongs to, and into those that see it nearly as well: there the edge between two views may run through the line
  EDGE = 0.04
/** How squarely a spot is seen from its own side, from above, and from its own end of the car. What faces inward is only seen from above. (The same sum is in the shader below.) */
const squarely = (x, z, nx, ny, nz) => [Math.max(nx * Math.sign(x), 0), Math.max(ny, 0), Math.max(nz * Math.sign(z), 0) * 0.8]
/** Which view a spot belongs to, or -1: nobody draws on the underside. */
export function viewOf(x, z, nx, ny, nz) {
  const [a, b, c] = squarely(x, z, nx, ny, nz)
  if (Math.max(a, b, c) < 0.3) return -1
  return b >= Math.max(a, c) ? 2 : a >= c ? (x > 0 ? 0 : 1) : z > 0 ? 3 : 4
}
/** Which views a line has to be painted into at this spot. */
function views(p, n) {
  const w = squarely(p[0], p[2], n[0], n[1], n[2]),
    least = Math.max(0.28, NEARLY * Math.max(...w))
  return [w[0] > least && p[0] > 0, w[0] > least && p[0] <= 0, w[1] > least, w[2] > least && p[2] > 0, w[2] > least && p[2] <= 0]
}
/** Lay the five views out. boxes: for each [a0, b0, a1, b1] in metres. Gives [u, v, scale] per view: a spot at (a, b) is at u + a * scale, v + b * scale. */
export function layOut(boxes) {
  const w = (i) => boxes[i][2] - boxes[i][0] + 2 * EDGE,
    h = (i) => boxes[i][3] - boxes[i][1] + 2 * EDGE,
    k = 1 / Math.max(w(0), w(1), w(2), w(3) + w(4), h(0) + h(1) + h(2) + Math.max(h(3), h(4))),
    up = [0, h(0), h(0) + h(1), h(0) + h(1) + h(2), h(0) + h(1) + h(2)]
  return boxes.map(([a, b], i) => [((i === 4 ? w(3) : 0) + EDGE - a) * k, (up[i] + EDGE - b) * k, k])
}
/** How large the five views are. parts: [{ geometry, matrix }], the painted ones, in the car's own frame. */
export function measure(parts) {
  const boxes = VIEWS.map(() => [1e9, 1e9, -1e9, -1e9]),
    p = new THREE.Vector3(),
    n = new THREE.Vector3(),
    m3 = new THREE.Matrix3()
  for (const { geometry, matrix } of parts) {
    const { position, normal } = geometry.attributes
    m3.getNormalMatrix(matrix)
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix)
      n.fromBufferAttribute(normal, i).applyMatrix3(m3).normalize()
      const v = viewOf(p.x, p.z, n.x, n.y, n.z)
      if (v < 0) continue
      const B = boxes[v],
        a = p.getComponent(VIEWS[v].a),
        b = p.getComponent(VIEWS[v].b)
      B[0] = Math.min(B[0], a)
      B[1] = Math.min(B[1], b)
      B[2] = Math.max(B[2], a)
      B[3] = Math.max(B[3], b)
    }
  }
  for (const B of boxes) if (B[0] > B[2]) B.splice(0, 4, 0, 0, 0.1, 0.1)
  return boxes
}

/** The pieces of a stroke, one row of 16 numbers each, for every view that sees them: both ends, how the surface leans there, half the width at both ends, the ink. from: only from this point on. middle: z about which a number is turned for the other side. */
export function pieces(s, charts, from = 0, middle = 0, out = []) {
  const { off, dry = 0 } = PENS[s.pen],
    c = INKS[s.ink],
    rgb = [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255],
    n = count(s),
    q = s.q,
    P = [0, 0, 0],
    Q = [0, 0, 0],
    N = [0, 0, 0],
    M = [0, 0, 0]
  for (let other = 0; other < (s.both ? 2 : 1); other++)
    for (let i = Math.max(0, from - 1); i < Math.max(1, n - 1); i++) {
      const a = i * WIDTH,
        b = Math.min(n - 1, i + 1) * WIDTH
      for (let k = 0; k < 3; k++) {
        const turn = other && (k === 0 || (k === 2 && s.both === 2)) ? -1 : 1,
          shift = turn < 0 && k === 2 ? 2 * middle : 0
        P[k] = q[a + k] * turn + shift
        Q[k] = q[b + k] * turn + shift
        N[k] = q[a + 3 + k] * turn
        M[k] = q[b + 3 + k] * turn
      }
      const here = views(P, N),
        there = views(Q, M)
      VIEWS.forEach(({ a: u, b: v, c: w, from: side }, j) => {
        if (!here[j] && !there[j]) return
        const nw = Math.max((N[w] + M[w]) * 0.5 * side, 0.4) * side
        out.push(P[u], P[v], Q[u], Q[v], (N[u] + M[u]) / 2 / nw, (N[v] + M[v]) / 2 / nw, q[a + 6], q[b + 6])
        out.push(charts[j][0], charts[j][1], charts[j][2], off ? -1 : dry, ...rgb, 0)
      })
    }
  return out
}

const ROW = 16,
  ROOM = 2048 // pieces to a go
export class Livery {
  /** id: whose livery. Reads what was drawn on that car, if anything was. */
  constructor(id, page) {
    this.id = id
    this.page = page
    this.strokes = Livery.read(id)
    this.todo = []
    this.wipe = false
    this.u = {
      uDrawn: { value: blank() },
      uChart: { value: VIEWS.map(() => new THREE.Vector3(0, 0, 0)) },
      uDrawnOn: { value: 0 }
    }
  }
  static read(id) {
    try {
      return unpack(localStorage.getItem(KEY + id))
    } catch {
      return [] // private mode, or no browser at all
    }
  }
  /** Remember it. False when there is no room. */
  save() {
    try {
      if (this.strokes.length) localStorage.setItem(KEY + this.id, pack(this.strokes))
      else localStorage.removeItem(KEY + this.id)
      return true
    } catch {
      return false
    }
  }
  /** Once the model is there. parts: see measure(). middle: halfway between the axles. */
  fit(parts, middle) {
    this.charts = layOut(measure(parts))
    this.charts.forEach((c, i) => this.u.uChart.value[i].set(...c))
    this.middle = middle
    this.all()
  }
  // ---- while drawing
  /** Draw points `from` and later of a stroke that is still growing. */
  more(s, from) {
    pieces(s, this.charts, from, this.middle, this.todo)
  }
  /** Draw everything afresh: after UNDO, and in the beginning. */
  all() {
    this.todo.length = 0
    this.wipe = true
    if (this.charts) for (const s of this.strokes) this.more(s, 0)
  }
  /** px: how fine. Phones make do with half while they race. */
  _paper(px) {
    this.rt?.dispose()
    this.rt = new THREE.WebGLRenderTarget(px, px, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 4
    })
    this.u.uDrawn.value = this.rt.texture
    this.wipe = true
    if (this.scene) return
    const g = (this.geo = new THREE.InstancedBufferGeometry())
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    this.rows = new THREE.InstancedInterleavedBuffer(new Float32Array(ROOM * ROW), ROW, 1).setUsage(THREE.DynamicDrawUsage)
    ;['iP', 'iG', 'iV', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.rows, 4, i * 4)))
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uNoise: this.page.u.uNoise, uPixel: { value: 1 } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: PEN_VS,
      fragmentShader: PEN_FS
    })
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.scene = new THREE.Scene()
    this.scene.add(this.mesh)
    this.cam = new THREE.Camera()
  }
  /** As fine as it gets, for whoever is about to draw. */
  sharpen() {
    if (this.rt?.width === 2048) return
    this._paper(2048)
    this.all()
  }
  /** Once a frame, before the car is drawn: puts down whatever is new. */
  step(gl) {
    if (!this.todo.length && !this.wipe) return
    if (!this.rt) {
      if (!this.todo.length) return (this.wipe = false)
      this._paper(this.page.q > 1 ? 2048 : 1024)
    }
    const was = gl.getRenderTarget()
    gl.setRenderTarget(this.rt)
    if (this.wipe) {
      gl.setClearColor(0x000000, 0)
      gl.clear(true, false, false)
      this.wipe = false
    }
    this.mat.uniforms.uPixel.value = 1 / (this.rt.width * this.charts[0][2])
    const T = this.todo
    this.rt.texture.mipmapsAutoUpdate = false
    for (let i = 0; i < T.length || i === 0; i += ROOM * ROW) {
      const k = Math.min(ROOM * ROW, T.length - i)
      for (let j = 0; j < k; j++) this.rows.array[j] = T[i + j]
      this.rows.clearUpdateRanges()
      this.rows.addUpdateRange(0, k)
      this.rows.needsUpdate = true
      this.geo.instanceCount = k / ROW
      this.rt.texture.mipmapsAutoUpdate = i + ROOM * ROW >= T.length
      gl.render(this.scene, this.cam)
    }
    T.length = 0
    gl.setRenderTarget(was)
    this.u.uDrawnOn.value = this.strokes.length || this.busy ? 1 : 0
  }
  dispose() {
    this.rt?.dispose()
    this.geo?.dispose()
    this.mat?.dispose()
    this.u.uDrawn.value = blank()
  }
}
let nothing = null
const blank = () => {
  if (!nothing) {
    nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1)
    nothing.needsUpdate = true
  }
  return nothing
}

const PEN_VS =
  HEAD +
  /* glsl */ `
in vec3 position;
in vec4 iP, iG, iV, iC;
uniform float uPixel;
out vec2 q;
flat out vec4 p, g, c;
flat out float dry;
void main() {
  float r = max(iG.z, iG.w) + 2. * uPixel;
  q = mix(min(iP.xy, iP.zw) - r, max(iP.xy, iP.zw) + r, position.xy * .5 + .5);
  p = iP;
  g = iG;
  c = iC;
  dry = iV.w;
  gl_Position = vec4((iV.xy + q * iV.z) * 2. - 1., 0., 1.);
}
`
// One piece of line: how far is this spot from it, measured along the bodywork? g.xy: how much the surface falls away to the right and upward in this view.
const PEN_FS =
  HEAD +
  /* glsl */ `
in vec2 q;
flat in vec4 p, g, c;
flat in float dry;
uniform float uPixel;
out vec4 o;
float along(vec2 a, vec2 b) {
  return dot(a, b) + dot(a, g.xy) * dot(b, g.xy);
}
void main() {
  vec2 a = q - p.xy, b = p.zw - p.xy;
  float t = clamp(along(a, b) / max(along(b, b), 1e-9), 0., 1.), r = mix(g.z, g.w, t);
  vec2 e = a - b * t;
  float k = smoothstep(r + uPixel, r - uPixel, sqrt(max(along(e, e), 0.)));
  if (dry > 0.) k *= smoothstep(.16, .34, texture(uNoise, q * 5.3).g * .7 + texture(uNoise, q * vec2(1.7, 9.)).b * .3);
  if (k < .004) discard;
  o = vec4(dry < 0. ? vec3(0.) : c.rgb * k, k);
}
`
/** For the shader of the lacquer: what is drawn on the spot l (which faces n, both in the car's own frame), and how much of it. dx dy: how far it is to the spot in the next pixel to the right, and above, and px: how far at most. */
export const DRAWING = /* glsl */ `
uniform sampler2D uDrawn;
uniform vec3 uChart[5];
uniform float uDrawnOn;
vec4 drawing(vec3 l, vec3 n, vec3 dx, vec3 dy, float px) {
  vec3 a = max(vec3(l.x < 0. ? -n.x : n.x, n.y, l.z < 0. ? n.z * -.8 : n.z * .8), 0.);
  int v = a.y >= max(a.x, a.z) ? 2 : a.x >= a.z ? (l.x > 0. ? 0 : 1) : l.z > 0. ? 3 : 4;
  vec3 chart = uChart[v];
  vec2 q = v < 2 ? l.zy : v == 2 ? l.zx : l.xy, qx = v < 2 ? dx.zy : v == 2 ? dx.zx : dx.xy, qy = v < 2 ? dy.zy : v == 2 ? dy.zx : dy.xy;
  vec4 c = textureGrad(uDrawn, q * chart.z + chart.xy, qx * chart.z, qy * chart.z);
  float near = clamp(px * chart.z * float(textureSize(uDrawn, 0).x), .16, 1.) * .5; // from close by, the edge of a line stays an edge
  return vec4(c.rgb / max(c.a, .004), max(a.x, max(a.y, a.z)) < .3 ? 0. : rise(.5 - near, .5 + near, c.a));
}
`
