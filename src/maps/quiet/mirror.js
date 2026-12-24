// The lake is a hole in the land, and in the hole the world stands on its head. Whatever is drawn inside mirrored() is drawn a second time, upside down, below the salt.
// So the mirror costs nothing while you drive, and it is as sharp as the world above it, pen lines and all.
import { TAU } from '../../core/math.js'
import { KIND } from '../../kit/sketch.js'
import { LAKE, reach, shore } from './land.js'

/** How deep the box under the lake is, and how far beyond the shore it goes: everything that can be seen in the mirror has to fit in. */
const DEEP = 96,
  AROUND = 80,
  NAMES = Object.keys(KIND),
  Y2 = 2 * LAKE.y
const under = ([x, y, z]) => [x, Y2 - y, z],
  turned = ([x, y, z]) => [x, -y, z]

/** Draw fn, and then its reflection. Returns a function that says which object is the reflection of object id. */
export function mirrored(w, fn) {
  const g = w.s,
    sink = g.sink,
    drawn = new Map(),
    twin = new Map(),
    note = (o, a) => (drawn.get(o) || drawn.set(o, []).get(o)).push(a)
  g.sink = Object.assign(Object.create(sink), {
    piece(ch, o, pts, tri, nrm, color, tone, mid, seed, mat, bone) {
      sink.piece(ch, o, pts, tri, nrm, color, tone, mid, seed, mat, bone)
      note(o, () => {
        g.mat = mat & 31
        g.boneId = bone
        const n = typeof nrm[0] === 'number' ? turned(nrm) : nrm.map(turned)
        g.piece(pts.map(under), [...tri].reverse(), n, color, tone * 2 - 1 - g.toneAdd)
      })
    },
    stroke(ch, o, A, B, pen, t0, t1, seed, bone) {
      sink.stroke(ch, o, A, B, pen, t0, t1, seed, bone)
      note(o, () => {
        g.boneId = bone
        g._stroke(under(A), under(B), pen, t0, t1, seed)
      })
    }
  })
  fn(g)
  g.sink = sink
  const { mat, boneId } = g
  for (const [o, again] of drawn) {
    const all = () => again.forEach((f) => f())
    if (!o) all()
    else {
      const draw = () =>
        g.at(o.x, Y2 - o.y, o.z, o.yaw, () =>
          g.object({ kind: NAMES[o.kind], moving: o.moving, solid: false, detail: o.detail, hp: Infinity }, all)
        )
      twin.set(o.id, o.chunk === w.farChunk ? w.s.far(() => draw()) || w.objs.length - 1 : draw())
    }
  }
  g.mat = mat
  g.boneId = boneId
  return (id) => twin.get(id)
}

/** The box under the lake, painted with the sky, and the shore as the mirror shows it: the land near the water once more, upside down. */
export function mirror(w) {
  const g = w.s
  let x0 = 1e9,
    z0 = 1e9,
    x1 = -1e9,
    z1 = -1e9
  for (let x = w.x0; x < w.x1; x += 8)
    for (let z = w.z0; z < w.z1; z += 8)
      if (shore(x, z) > -AROUND) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        z0 = Math.min(z0, z)
        z1 = Math.max(z1, z)
      }
  const y = LAKE.y - 0.03,
    d = LAKE.y - DEEP,
    o = { shard: 999 }
  g.far(() =>
    g.material('water', () => {
      g.quad([x0, d, z1], [x1, d, z1], [x1, d, z0], [x0, d, z0], 0xffffff, o)
      g.quad([x0, d, z0], [x1, d, z0], [x1, y, z0], [x0, y, z0], 0xffffff, o)
      g.quad([x1, d, z1], [x0, d, z1], [x0, y, z1], [x1, y, z1], 0xffffff, o)
      g.quad([x0, d, z1], [x0, d, z0], [x0, y, z0], [x0, y, z1], 0xffffff, o)
      g.quad([x1, d, z0], [x1, d, z1], [x1, y, z1], [x1, y, z0], 0xffffff, o)
    })
  )
  // the shore: rings round the lake, the first exactly where the salt ends
  const RINGS = [0, 1.6, 4, 7.5, 12.5, 19, 27, 37, 49, 62, AROUND - 4],
    n = 132,
    P = RINGS.map((d) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * TAU,
          r = reach(a) + d,
          x = LAKE.x + Math.sin(a) * r,
          z = LAKE.z + Math.cos(a) * r
        return [x, d ? Y2 - w.ground(x, z) - 0.03 : LAKE.y - 0.03, z]
      })
    )
  g.material('bark', () => {
    for (let k = 0; k < RINGS.length - 1; k++)
      for (let i = 0; i < n; i++) g.piece([P[k][i], P[k][i + 1], P[k + 1][i + 1], P[k + 1][i]], [0, 1, 2, 0, 2, 3], [0, -1, 0], 0xffffff)
  })
}
