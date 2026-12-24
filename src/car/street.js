import * as THREE from 'three'
import { clamp, lerp } from '../core/math.js'
import { soft } from '../ink/glsl.js'
import { OBJ_TEX } from '../kit/world.js'

/**
 * The street for phones: no second picture of the world, only a paper strip as long as the road.
 *
 * For every few metres it knows, on the left and on the right, how high the houses stand against the sky and what colour they are, and which colour the road has. The lacquer finds the place on the strip that a reflection looks at.
 * So the houses that pass over the doors are the real ones, at the right moment, and they turn from paper to colour when the watercolour has reached them. This costs one look at a texture more than an invented street would.
 */
const CELL = 3, // metres of road to a piece of the strip
  STEEP = 2.5, // height over distance of the tallest thing it can hold
  AWAY = 34 // metres from the edge of the road: what is farther off belongs to the horizon

/** The strip itself: n pieces, three rows of rgba. Rows 0 and 1: left and right, colour and how steep the skyline is; row 2: colour of the road, and how far away the houses are (metres / 64). Pure sums over the sheet's data. surf: the colours of the ground (theme.surf). */
export function facades(data, road, surf) {
  const n = clamp(Math.round(road.length / CELL), 8, 1024),
    out = new Uint8Array(n * 3 * 4),
    T = data.tex,
    m = data.objects ?? T.length / (OBJ_TEX * 4),
    sum = new Float32Array(m * 4)
  // what colour is each big thing? The colours of its paper, each counted by its size. One triangle of every pair will do: most of the paper is cut in rectangles
  for (const { far, idx, pos, col, id, fc } of data.chunks)
    for (let i = 0; !far && i < fc[0]; i += 6) {
      const a = idx[i],
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3,
        ux = pos[b] - pos[a * 3],
        uy = pos[b + 1] - pos[a * 3 + 1],
        uz = pos[b + 2] - pos[a * 3 + 2],
        vx = pos[c] - pos[a * 3],
        vy = pos[c + 1] - pos[a * 3 + 1],
        vz = pos[c + 2] - pos[a * 3 + 2],
        nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx,
        area = Math.sqrt(nx * nx + ny * ny + nz * nz),
        k = id[a * 2] * 4
      sum[k] += col[a * 4] * area
      sum[k + 1] += col[a * 4 + 1] * area
      sum[k + 2] += col[a * 4 + 2] * area
      sum[k + 3] += area
    }
  const side = [0, 1].map(() => ({
      top: new Float32Array(n),
      w: new Float32Array(n),
      rgb: new Float32Array(n * 3),
      d: new Float32Array(n)
    })),
    q = {}
  for (let o = 1; o < m; o++) {
    const t = o * OBJ_TEX * 4,
      size = T[t + 7]
    if (!sum[o * 4 + 3]) continue
    road.nearest(T[t], T[t + 1], -1, q)
    const e = Math.max(Math.abs(q.d), q.dist) - q.w / 2
    if (e < 0.5 || e > AWAY) continue
    const S = side[q.d > 0 ? 0 : 1],
      far = Math.max(3, Math.abs(q.d) - size * 0.5),
      steep = (data.solids[o * 16 + 6] - q.y - 0.8) / far,
      weight = Math.max(0, steep) * size,
      a = Math.floor(((q.s - size) / road.length) * n),
      b = Math.floor(((q.s + size) / road.length) * n)
    if (weight <= 0) continue
    for (let i = a; i <= b; i++) {
      const k = ((i % n) + n) % n
      S.top[k] = Math.max(S.top[k], steep)
      S.w[k] += weight
      S.d[k] += far * weight
      for (let j = 0; j < 3; j++) S.rgb[k * 3 + j] += (sum[o * 4 + j] / sum[o * 4 + 3]) * weight
    }
  }
  for (let i = 0; i < n; i++) {
    let far = 0,
      w = 0
    // how far away: a mean over fifty metres, or the houses would lurch when a square opens
    for (const S of side)
      for (let j = i - 8; j <= i + 8; j++) {
        far += S.d[(j + n) % n]
        w += S.w[(j + n) % n]
      }
    side.forEach((S, r) => {
      const k = (r * n + i) * 4,
        s = Math.max(1e-6, S.w[i])
      for (let j = 0; j < 3; j++) out[k + j] = S.w[i] ? S.rgb[i * 3 + j] / s : 255
      out[k + 3] = clamp(S.top[i] / STEEP) * 255
    })
    const c = surf[road.kinds[road.kind[Math.floor((i / n) * road.n)]]] ?? 0x999999
    out.set([c >> 16, (c >> 8) & 255, c & 255, clamp((w ? far / w : 14) / 64) * 255], (2 * n + i) * 4)
  }
  return { n, out }
}
/** The colours of the street at x z, as wet and strong as they lie in the box: those of the houses left and right, and two of the theme's pencils. */
export function pigments({ n, out }, road, theme) {
  const q = {},
    strong = (r, g, b) => {
      const m = Math.max(r, g, b, 1)
      return [r, g, b].map((v) => (m / 255) ** 1.5 * (v / m) ** 2.4)
    }
  return (x, z) => {
    road.nearest(x, z, -1, q)
    const i = ((Math.floor((q.s / road.length) * n) % n) + n) % n,
      pencil = (k) => strong(theme.accents[k] >> 16, (theme.accents[k] >> 8) & 255, theme.accents[k] & 255),
      all = [pencil(1 + ((i >> 3) % 4)), pencil(1 + (((i >> 3) + 2) % 4))]
    for (const k of [i, n + i]) if (out[k * 4 + 3]) all.push(strong(out[k * 4], out[k * 4 + 1], out[k * 4 + 2]))
    return all
  }
}

export class Strip {
  constructor(page, { n, out }) {
    this.road = page.road
    this.tex = new THREE.DataTexture(out, n, 3, THREE.RGBAFormat)
    this.tex.wrapS = THREE.RepeatWrapping
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter
    this.tex.needsUpdate = true
    this.n = n
    this.q = { i: -1 }
    /** for the lacquer: the strip; where on it the car is, how high the road, and which way it goes there (sine, cosine); the colour of the road, and how far the houses are from its middle */
    this.u = {
      uReal: { value: true },
      uStrip: { value: this.tex },
      uWay: { value: new THREE.Vector4(0, 0, 0, 1) },
      uRoadC: { value: new THREE.Vector4(1, 1, 1, 14) },
      uAside: { value: 0 }
    }
  }
  /** Once a frame: where is the car? */
  step(gl, x, y, z) {
    const q = this.road.nearest(x, z, this.q.i, this.q),
      at = (q.s / this.road.length) * this.n,
      i = Math.floor(at),
      a = this.tex.image.data,
      k = (2 * this.n + ((i + this.n) % this.n)) * 4,
      next = (2 * this.n + ((i + 1 + this.n) % this.n)) * 4,
      far = (lerp(a[k + 3], a[next + 3], at - i) / 255) * 64,
      U = this.u
    U.uWay.value.set(at, y, Math.sin(q.yaw), Math.cos(q.yaw))
    U.uAside.value = clamp(q.d, -far * 0.7, far * 0.7)
    U.uRoadC.value.set(a[k] / 255, a[k + 1] / 255, a[k + 2] / 255, far)
  }
  dispose() {
    this.tex.dispose()
  }
}

/** For the shader of the lacquer: what stands in the direction d from the spot vP on the car. Colour, and in a how solid it is. (sweep and dy, how much the direction and its height change from one pixel to the next, are for the other street: mirror.js.) */
export const STREET = /* glsl */ `
uniform sampler2D uStrip;
uniform vec4 uWay, uRoadC;
uniform float uAside;
uniform vec3 uPaper;
vec4 street(vec3 d, float rough, float sweep, float dy) {
  float across = d.x * uWay.w - d.z * uWay.z, side = across < 0. ? -1. : 1., far = max(across * side, .14), low = d.y > 0. ? 0. : 1., up = vP.y - uWay.y;
  float wall = max(uRoadC.w - side * uAside, 3.) / far, t = d.y > 0. ? wall : min(wall, max(up, .1) / max(-d.y, 1e-3)); // metres to the houses, or to the road in front of them
  float u = dot(d.xz, uWay.zw) * wall * ${(1 / CELL).toFixed(8)} + uWay.x, i = floor(u), n = float(textureSize(uStrip, 0).x);
  int row = across < 0. ? 1 : 0;
  vec4 h = mix(texelFetch(uStrip, ivec2(int(mod(i, n)), row), 0), texelFetch(uStrip, ivec2(int(mod(i + 1., n)), row), 0), rise(1. - min(slope(u), 1.), 1., u - i));
  float steep = (d.y * wall + up) / (wall * far), over = steep - h.a * ${STEEP.toFixed(1)}, soft = min(slope(steep), .3) + rough * .3 + .015;
  float on = h.a < .02 ? 0. : 1. - rise(-soft, soft, over), soak = ${soft(0.25, 0.6, 'paintAt(d.xz * t + vP.xz)')};
  vec3 c = mix(uPaper, mix(h.rgb, uRoadC.rgb, low), soak);
  c = mix(c, uInkC, (1. - rise(0., soft * 1.6, mag(over))) * on * .6 * (1. - rough)); // the line along the roofs
  return vec4(c * mix(vec3(1.), uDusk, uNight), max(on, low));
}
`
