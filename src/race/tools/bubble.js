import * as THREE from 'three'
import { clamp } from '../../core/math.js'
import { layout } from '../../kit/letters.js'

/** A speech bubble over a car, drawn on the sheet with the same pen as everything else. One at a time: src/race/remarks.js decides who says what, and when. */
const UP = 2.3,
  SIZE = 0.6, // height of a letter, metres, for a car near by; farther off it is drawn larger, so that it can be read
  FAT = 0.062
export class Bubble {
  constructor(desk) {
    this.d = desk
    const page = (this.page = desk.page)
    this.shapes = new Map()
    this.mat = page.make(VS, FS, { state: { side: THREE.DoubleSide, blending: THREE.NoBlending } })
    page.ink?.words?.(this.mat, page)
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.mesh.renderOrder = 12.5
    this.mesh.visible = false
    page.scene.add(this.mesh)
    this.blank = this._shape('HM.')
  }
  /** Card, tail and letters of a text, in letter heights round the point of the tail. aK: 0 card, 1 ink, the layers of ../../ink/words.js, so that a style that brings its own letters can letter these as well. */
  _shape(text) {
    let g = this.shapes.get(text)
    if (g) return g
    // two lines if it is long
    const words = text.split(' ')
    let cut = 0
    if (text.length > 15) {
      let best = 1e9
      for (let i = 1; i < words.length; i++) {
        const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
        if (d < best) {
          best = d
          cut = i
        }
      }
    }
    const rows = (cut ? [words.slice(0, cut), words.slice(cut)] : [words]).map((w) => layout(w.join(' '), { track: 0.8, slant: 0.05 })),
      w = Math.max(...rows.map((r) => r.width)) / 2 + 0.75,
      h = (rows.length * 1.5 + 0.75) / 2,
      cy = h + 1.35,
      P = [],
      K = [],
      I = [],
      point = (x, y, z, k) => {
        P.push(x, y, z)
        K.push(k)
        return P.length / 3 - 1
      }
    const oval = (grow, k, z) => {
      const m = 40,
        c = point(0, cy, z, k),
        first = P.length / 3
      for (let i = 0; i < m; i++) {
        // squarer than an ellipse, and never quite the same twice round
        const a = (i / m) * Math.PI * 2,
          q = 1 / (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (1 / 3.2),
          j = 1 + 0.018 * Math.sin(a * 3 + text.length) + 0.012 * Math.sin(a * 7 + 1)
        point(Math.cos(a) * q * (w + grow) * j, cy + Math.sin(a) * q * (h + grow) * j, z, k)
      }
      for (let i = 0; i < m; i++) I.push(c, first + i, first + ((i + 1) % m))
      const g2 = grow * 1.5,
        t = [point(-0.42 - g2, 1.6, z, k), point(0.32 + g2, 1.6, z, k), point(-0.08, 0.1 - g2 * 1.6, z, k)]
      I.push(...t)
    }
    oval(0.13, 1, 0)
    oval(0, 0, 0.01)
    rows.forEach((r, i) => {
      const y0 = cy + h - 0.375 - 1.27 - i * 1.5
      for (const s of r.strokes) {
        const n = s.length
        let l0 = 0,
          r0 = 0
        for (let j = 0; j < n; j++) {
          const a = s[Math.max(0, j - 1)],
            b = s[Math.min(n - 1, j + 1)],
            d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            nx = (-(b[1] - a[1]) / d) * FAT * 1.3,
            ny = ((b[0] - a[0]) / d) * FAT * 1.3,
            ex = j === 0 ? -0.05 : j === n - 1 ? 0.05 : 0,
            x = s[j][0] - r.width / 2 + ((b[0] - a[0]) / d) * ex,
            y = y0 + s[j][1] + ((b[1] - a[1]) / d) * ex,
            p = point(x + nx, y + ny, 0.02, 1),
            q = point(x - nx, y - ny, 0.02, 1)
          if (j) I.push(l0, r0, p, p, r0, q)
          l0 = p
          r0 = q
        }
      }
    })
    g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 1))
    g.setIndex(I)
    this.shapes.set(text, g)
    if (this.shapes.size > 16) {
      const [old, o] = this.shapes.entries().next().value
      this.shapes.delete(old)
      o.dispose()
    }
    return g
  }
  frame(t, warm) {
    const { S, T } = this.d,
      r = T.remarks.at(t),
      m = this.mesh
    m.visible = !!r || warm
    if (!r) {
      if (warm) {
        m.geometry = this._shape('HM.')
        m.matrixWorld.makeTranslation(0, -500, 0)
      }
      return
    }
    const v = S.v[r.by],
      a = t - r.t,
      cam = S.cam,
      x = v.x,
      y = v.y + 1.75,
      z = v.z,
      dist = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z),
      k = clamp(a / 0.16) - 1,
      pop = (1 + 2.7 * k * k * k + 1.7 * k * k) * clamp((UP - a) / 0.14),
      size = SIZE * clamp(dist / 14, 0.7, 3.6) * pop
    m.geometry = this._shape(r.text)
    // it faces the reader, and sways a little with its car
    m.matrixWorld.copy(cam.matrixWorld)
    m.matrixWorld.multiply(_r.makeRotationZ(Math.sin(t * 3.1) * 0.035 - 0.03))
    m.matrixWorld.scale(_s.set(size, size, size))
    m.matrixWorld.setPosition(x, y, z)
    if (size < 0.01 || dist < 3.4) m.visible = false
  }
  dispose() {
    this.page.scene.remove(this.mesh)
    for (const g of this.shapes.values()) g.dispose()
    this.mat.dispose()
  }
}
const _r = new THREE.Matrix4(),
  _s = new THREE.Vector3()
const VS = /* glsl */ `
in vec3 position;
in float aK;
out vec4 vK;
out vec3 vW;
void main() {
  vK = vec4(aK, 0., position.yx);
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const FS = /* glsl */ `
in vec4 vK;
in vec3 vW;
out vec4 o;
void main() {
  float n = texture(uNoise, vK.wz * .23).g, ink = vK.x < .5 ? 0. : .90 + .10 * n;
#if MEDIUM == 2
  o = vec4(uPaper * .62, ink);
#elif MEDIUM == 3
  o = vec4(1., 1., 1., enc(7., ink));
#else
  o = vec4(vec3(1.), ink);
#endif
}
`
