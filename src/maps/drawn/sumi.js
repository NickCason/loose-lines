// Brush and ink: a mountain road that grows round any line. Peaks stand outside the loops, mist lies inside them; the village lies round the start, then cherry trees, bamboo and rock. All of it from Sumi Pass, sun included.
import { clamp, lerp, noise2, smooth, TAU } from '../../core/math.js'
import sumi from '../sumi.js'
import { greatBrush } from '../sumi/beasts.js'
import { bamboo, cherry, mark, pine, rock, tuft } from '../sumi/brush.js'
import { banner, beam, lantern, machiya, pagoda, torii } from '../sumi/built.js'
import { kanji, seal } from '../sumi/kanji.js'
import { noPits } from '../sumi/land.js'
import { bellTower, carp, crane, enso, fog, fogBed, heap, kite, lanterns, monk, shower, sun, taiko, tipper } from '../sumi/life.js'
import { barrels, barrier, jizo, parasol, run, wallRun } from '../sumi/scenes.js'

const FOLK = ['hiker', 'lady', 'photographer', 'child', 'boy', 'aunt', 'monk', 'pilgrim'],
  IN = Math.PI / 2 // a pine that leans toward the road

export const lie = {
  hill: (x, z, half) => 9 + 0.045 * (z + half[1]) + 6.5 * noise2(x * 0.0082 + 7, z * 0.0082),
  dig: 2.6,
  floor: -50,
  kind: () => 'asphalt'
}
/** Where the peaks stand: outside the drawing, one after another round it, never too near the road; and one inside the largest loop if it has room. [x, z, radius, height above the road] */
function peaks({ R, half, middle }) {
  const out = [],
    far = (x, z) => {
      let d = 1e9
      for (let i = 0; i < R.n; i += 6) d = Math.min(d, Math.hypot(R.x[i] - x, R.z[i] - z))
      return d
    }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + 0.3 * noise2(i * 1.7, 2),
      r = 13 + 13 * (0.5 + 0.5 * noise2(i * 2.3, 8))
    // from outside inward, until the road is near enough
    for (let m = 1.9; m > 0.7; m -= 0.06) {
      const x = Math.sin(a) * (half[0] + 10) * m,
        z = Math.cos(a) * (half[1] + 10) * m,
        d = far(x, z)
      if (d > r * 1.7 + 17 + (i % 3) * 9) continue
      if (d < r * 1.55 + 12 || Math.abs(x) > half[0] + 92 || Math.abs(z) > half[1] + 92) break
      if (out.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * 1.15)) break
      out.push([x, z, r, 26 + 34 * (0.5 + 0.5 * noise2(i * 3.1, 5)) * (z > 0 ? 1.1 : 0.62), i * 1.9])
      break
    }
  }
  if (middle.r > 46) out.push([middle.x, middle.z, Math.min(24, middle.r * 0.42), Math.min(34, 12 + middle.r * 0.2), 7.7])
  return out
}
export function land(T) {
  const P = (T.peaks = peaks(T)),
    { half, middle } = T,
    H = (x, z) => lie.hill(x, z, half)
  let steep = 0,
    low = false
  return {
    margin: 92,
    verge: [3, 19],
    height(x, z) {
      const n1 = noise2(x * 0.045, z * 0.045),
        n2 = noise2(x * 0.13 + 40, z * 0.13),
        n3 = noise2(x * 0.31, z * 0.31 + 9)
      let y = H(x, z) - 0.6 + 2.2 * n1
      steep = 0
      low = false
      // a loop with room in it is a valley full of mist
      if (middle.r > 34) {
        const d = Math.hypot(x - middle.x, z - middle.z) + 7 * n1 + 3 * n2,
          t = smooth(middle.r * 0.86, middle.r * 0.5, d),
          deep = Math.min(17, middle.r * 0.24)
        y -= deep * t
        steep = 4 * t * (1 - t) * (deep / 15)
        low = t > 0.8
      }
      // outside, the page falls away to nothing
      const e = Math.max(Math.abs(x) - half[0], Math.abs(z) - half[1])
      if (e > 26) {
        const t = smooth(30, 86, e + 8 * n1)
        y = lerp(y, H(x, z) - 26, t)
        low ||= t > 0.7
      }
      for (const [px, pz, r, h, k] of P) {
        const dx = x - px,
          dz = z - pz,
          R = r * 1.7
        if (dx > R || dx < -R || dz > R || dz < -R) continue
        const d = Math.hypot(dx, dz),
          a = Math.atan2(dx, dz),
          rib = noise2(a * 3.1 + k * 9, k) * 0.2 + noise2(a * 8 + k, d * 0.05 + k) * 0.09 + noise2(x * 0.09 + k * 7, z * 0.09) * 0.16,
          t = clamp((1.42 - d / r - rib) / 1.12)
        if (t <= 0) continue
        const f = t * t * (3 - 2 * t),
          top = lerp(y - 4, H(px, pz) + h + n2 * 2.2 + n3 * 1.2, f * (0.72 + 0.28 * t))
        if (top <= y) continue
        const q = clamp((top - y) / 5)
        steep = Math.max(steep, t < 0.9 ? 1 : 0.5)
        y = lerp(y, top, q * q * (3 - 2 * q))
      }
      return y
    },
    surface: (x, z, out) => (steep > 0.45 && out > 6 ? 'gravel' : low ? 'sand' : 'grass')
  }
}
export const sheet = { pal: sumi.pal, theme: sumi.theme, figures: sumi.figures, movers: sumi.movers, music: sumi.music }

export function grow(k) {
  const { w } = k
  noPits(w)
  w.sun = [-0.1, 5, 1] // (short shadows: a painter leaves them out)
  k.lone = []
  page(k)
  gateway(k)
  hashi(k)
  heart(k)
  circle(k)
  bends(k)
  village(k)
  country(k)
  small(k)
  views(k)
  for (const o of w.objs) if (o && (o.y1 - o.y0 > 3.2 || o.kind === 7)) o.moving = true // big things cast no shadow: in ink there are none
}
const trig = (k, s, more) => {
  const p = k.point(s)
  return { x: p.x, z: p.z, r: 14, speed: 8, again: 12, ...more }
}
const watch = (k, s, side, gap, n, kinds = FOLK, o = {}) => {
  const p = k.point(s, side, gap + 2),
    q = k.point(s - 4)
  k.w.crowd({ x: p.x, z: p.z, r: 2.6 + n * 0.2, n, kinds, look: [q.x, q.z], gap: Math.max(0.8, gap - 1), ...o })
}
const tree = (k, s, side, gap, o, fn, rad = 1.5) =>
  k.put(
    s,
    side,
    gap,
    rad,
    (g, p) =>
      g.object({ kind: 'foliage', hp: 10, drag: 0.2, solid: { w: 0.9, d: 0.9, h: 4 }, name: 'pine', detail: 0, ...o }, () => fn(g, p)),
    { sink: 0.4 }
  )
const crag = (k, s, side, gap, size) =>
  k.put(
    s,
    side,
    gap,
    size,
    (g) =>
      g.object({ kind: 'stone', hp: 14, name: 'rock', solid: 'round' }, () =>
        rock(g, size, { tone: k.r2.range(0.05, 0.45), tall: k.r2.range(0.6, 1.3) })
      ),
    { sink: 0.3 }
  )

// ---- the page: the red sun, a brush laid across two summits, axe-cut strokes down the cliffs, mist
function page(k) {
  const { w, g, T } = k,
    r = (k.r2 = k.dice('page')),
    { half } = T
  sun(w)
  const high = T.peaks.filter((p) => p[1] > half[1] * 0.4).sort((a, b) => b[3] - a[3])
  if (high.length > 1) {
    const [a, b] = high,
      top = (p) => w.ground(p[0], p[1]) + 9,
      [A, B] = a[0] > b[0] ? [a, b] : [b, a]
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) > 90) g.far(() => greatBrush(g, [A[0], top(A) - 4, A[1]], [B[0], top(B) + 14, B[1]], 7.6))
  }
  for (const [i, p] of T.peaks.entries()) {
    const n = i % 3 ? 2 : 3
    for (let q = 0; q < n; q++) {
      const a = r() * TAU,
        d = p[2] * r.range(0.15, 0.5),
        x = p[0] + Math.sin(a) * d,
        z = p[1] + Math.cos(a) * d
      w.stand(
        x,
        z,
        0,
        () =>
          g.object({ kind: 'foliage', solid: false, name: 'pine', detail: 0 }, () =>
            pine(g, r.range(8, 14), { dir: IN - a, lean: r.range(0.3, 0.75), pads: 4, light: true, dark: 0.6, thick: 1.4 })
          ),
        { sink: 0.8 }
      )
    }
  }
  // strokes run where water would, three to five together
  for (let i = 0, n = 0; i < 1500 && n < 110; i++) {
    const p = i % 3 ? r.pick(T.peaks) : null,
      a = r() * TAU,
      d = p ? p[2] * r.range(0.45, 1.05) : 0,
      X = p ? p[0] + Math.sin(a) * d : T.middle.x + Math.sin(a) * T.middle.r * r.range(0.45, 0.9),
      Z = p ? p[1] + Math.cos(a) * d : T.middle.z + Math.cos(a) * T.middle.r * r.range(0.45, 0.9)
    if (X < w.x0 + 20 || X > w.x1 - 12 || Z < w.z0 + 20 || Z > w.z1 - 20 || w.offRoad(X, Z) < 9 || w.slope(X, Z) < (p ? 1.5 : 0.75))
      continue
    n++
    const c = r.int(3, 5),
      a0 = r() * 6,
      W = r.range(2.6, 5)
    for (let j = 0; j < c; j++) {
      let x = X + Math.cos(a0) * j * 0.9,
        z = Z + Math.sin(a0) * j * 0.9
      const P = []
      for (let q = r.int(4, 8); q > 0; q--) {
        const gx = w.ground(x + 1.2, z) - w.ground(x - 1.2, z),
          gz = w.ground(x, z + 1.2) - w.ground(x, z - 1.2),
          l = Math.hypot(gx, gz) || 1,
          st = 0.5 + r() * 0.5
        if (l < 1.5) break
        P.push([x - (gx / l) * 0.3, w.ground(x, z) + 0.15, z - (gz / l) * 0.3])
        x -= (gx / l) * st + (r() - 0.5) * 0.25
        z -= (gz / l) * st + (r() - 0.5) * 0.25
      }
      if (P.length > 2) g.path(P, { w: W * (1 - 0.16 * j), rank: j ? 1 : 0, over: 0.2, wob: 1.6 })
    }
  }
  // mist: at the feet of the peaks, in the valley, and round the edge of the page
  for (const p of T.peaks.slice(0, 12)) {
    const a = k.face(p[0], p[1], 0, 0),
      x = p[0] + Math.sin(a) * p[2] * 0.95,
      z = p[1] + Math.cos(a) * p[2] * 0.95,
      drift = r.chance(0.3) ? { T: r.range(50, 90), dx: r.range(-30, 30), dz: r.range(-20, 20), up: 1.6, f: r() * 6 } : null
    if (w.offRoad(x, z) > 8) fog(w, x, w.ground(x, z) + r.range(3, 11), z, p[2] * 4.4, p[2] * 0.95, a, r.range(0.35, 0.65), drift)
  }
  if (T.middle.r > 34) {
    const m = T.middle,
      y = w.ground(m.x + m.r * 0.5, m.z)
    fogBed(w, m.x, y + 5, m.z, m.r * 1.15, m.r * 1.0, 0.4, 0.35)
    fogBed(w, m.x + 8, y + 9, m.z - 6, m.r * 0.9, m.r * 0.8, 1.5, 0.25)
    fog(w, m.x, y + 8, m.z + m.r * 0.3, m.r * 1.2, 13, Math.PI, 0.3, { T: 80, dx: 20, dz: 6, up: 1.4, f: 2 })
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU,
      x = Math.sin(a) * (half[0] + 70),
      z = Math.cos(a) * (half[1] + 70)
    fog(w, x, w.ground(x, z) + 14, z, 130, 30, k.face(x, z, 0, 0), 0.5)
  }
}

// ---- the start: a stroke across the road, the great gate with the name on a cloth, drums, stone lanterns
function gateway(k) {
  const { w, start } = k,
    r = k.dice('start'),
    GATE = start + 28
  w.onRoad(start, 0, (g, p) =>
    mark(
      g,
      [-0.95, -0.25, 0.38, 0.97].map((u, i) => [(u * p.w) / 2, 0.05, [0.3, -0.12, 0.1, -0.25][i]]),
      (t) => 1.9 - 0.7 * t + 0.25 * Math.sin(t * 8),
      { n: [0, 1, 0], dry: 1, m: 14, strips: 6 }
    )
  )
  w.onRoad(GATE, 0, (g, p) => {
    const W = p.w + 9.5
    torii(g, W, W * 0.79, { plaque: 'toge', strokes: 7 })
    const n = k.name.length,
      long = Math.max(...k.name.map((t) => t.length)),
      wide = Math.min(W - 4, long * 1.3 + 3),
      size = Math.min(n > 1 ? 1.2 : 1.5, (wide - 1.6) / (long * 0.8)),
      tall = n > 1 ? 3.7 : 2.5,
      y = W * 0.79 * 0.66 - 0.2 - tall
    g.object({ kind: 'cloth', hp: Infinity, solid: false, name: 'cloth', detail: 0 }, () => {
      g.material('cloth', () =>
        g.sheet(
          (u, v) => [(u - 0.5) * wide, y + tall * (1 - v) - 0.45 * Math.sin(u * Math.PI), 0.12 * Math.sin(u * 9 + v * 2)],
          9,
          2,
          'paper',
          {
            tone: -0.6,
            lu: [0, 1],
            lv: [0, 1],
            pen: { w: 3, rank: 0 }
          }
        )
      )
      for (const q of [-1, 1]) g.line([(q * wide) / 2, y + tall, 0], [q * (W / 2 - 0.9), y + tall + 0.6, 0], { w: 3, rank: 0 })
      g.at(0, 0, 0, Math.PI, () => {
        k.name.forEach((t, i) =>
          g.text(t, 0, y + (n > 1 ? 0.35 : 0.55) + (n - 1 - i) * (size + 0.35), 0.26, size, { w: 3.4 * size, rank: 0, dbl: 0.3 })
        )
        if (n < 2) g.line([-wide * 0.36, y + 0.22, 0.26], [wide * 0.36, y + 0.16, 0.26], { color: 1, w: 6, rank: 0, over: 0.3 })
      })
    })
    for (const q of [-1, 1]) k.w.take(k.point(GATE, q, 4.7).x, k.point(GATE, q, 4.7).z, 2)
  })
  for (const side of [1, -1]) {
    for (const m of [-40, -28, -16, 9, 41, 53])
      k.put(
        start + m,
        side,
        2.4,
        0.9,
        (g) => g.object({ kind: 'stone', hp: 7, drag: 0.05, name: 'stone lantern' }, () => lantern(g, r.range(2.2, 2.9))),
        { sink: 0.1 }
      )
    const p = k.point(start + 8, side, 5.6)
    if (w.free(p.x, p.z, 2.6, 2)) {
      w.take(p.x, p.z, 3)
      taiko(
        w,
        p.x,
        w.ground(p.x, p.z) - 0.1,
        p.z,
        k.R.at(start + 8, 0, {}).yaw,
        1.4,
        trig(k, start + 14, { r: 22, speed: 14, again: 6.2 }),
        side > 0 ? 0 : 0.6
      )
    }
    watch(k, start + 22, side, 3, 5, ['lady', 'photographer', 'child', 'hiker', 'boy'], { pose: side > 0 ? 'cheer' : 'wave' })
    for (const [i, m] of [-34, -22].entries())
      k.put(start + m, side, 3.2, 0.8, (g) =>
        banner(g, r.range(6.5, 8.6), {
          sign: r.pick(['toge', 'haya', 'sumi']),
          red: !!i,
          color: i ? 'red' : 'paper',
          ink: i ? { color: 5 } : {}
        })
      )
  }
}

// ---- where the line crosses itself: black timber, red posts, and the river of mist below
function hashi(k) {
  const { g } = k
  for (const b of k.bridges) {
    const span = [b[0] - 2, b[1] + 2]
    k.sides(span, 3.2, 0.35, (_, { long, Y, first, last }) => {
      const a = -long / 2,
        c = long / 2
      g.object({ kind: 'wood', hp: 9, drag: 0.1, name: 'bridge rail', solid: { w: long, d: 0.4, h: 1.3 } }, () => {
        g.box(a, Y(a, -0.7), 0, 0.3, 2.15, 0.3, 'red', { shard: 9, tone: -0.45, lines: false })
        g.line([a, Y(a, -0.6), 0.18], [a, Y(a, 1.4), 0.18], { color: 1, w: 6, rank: 0 })
        g.lathe(
          [
            [0.16, 1.45],
            [0.24, 1.56],
            [0.2, 1.72],
            [0, 1.95]
          ].map(([q, y]) => [q, Y(a, y)]),
          'ink',
          { x: a, seg: 6, tone: 1, lines: false }
        )
        for (const [y, wd] of [
          [1.22, 6],
          [0.75, 4]
        ])
          g.line([a, Y(a, y), 0], [c, Y(c, y), 0], { w: wd, rank: 0, over: 0.05 })
        g.quad([a, Y(a, -0.8), 0.05], [c, Y(c, -0.8), 0.05], [c, Y(c, 0.12), 0.05], [a, Y(a, 0.12), 0.05], 'wood', {
          both: true,
          shard: 9,
          tone: 0.65
        })
        for (let q = 1; q < 4; q++)
          g.line([a + (q * long) / 4, Y(a + (q * long) / 4, 0.1), 0], [a + (q * long) / 4, Y(a + (q * long) / 4, 1.2), 0], {
            w: 2.4,
            rank: 1
          })
      })
      if (first || last)
        g.at(first ? a : c, 0, 0, 0, () =>
          g.object({ kind: 'wood', hp: 11, drag: 0.12, name: 'bridge post', solid: { w: 0.9, d: 0.9 } }, () => {
            g.lathe(
              [
                [0.42, -0.8],
                [0.42, 2.3],
                [0.5, 2.36],
                [0.5, 2.5]
              ],
              'red',
              { seg: 8, tone: -0.4, rings: [2], pen: { color: 1, w: 5 } }
            )
            g.lathe(
              [
                [0.3, 2.5],
                [0.48, 2.75],
                [0.36, 3.05],
                [0, 3.5]
              ],
              'ink',
              { seg: 8, tone: 1, lines: false }
            )
          })
        )
    })
    k.soffit(span, 4, 0.72, (_, ...q) =>
      g.object({ kind: 'wood', hp: Infinity, solid: false, detail: 0 }, () => g.quad(...q, 'ink', { shard: 9, tone: 0.8 }))
    )
    for (const s of k.legs(span, 8))
      k.w.onRoad(s, 0, (_, p) => {
        const X = p.w / 2,
          y = Math.min(-1.5, k.w.ground(p.x, p.z) - p.y - 1)
        g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'bridge', detail: 0 }, () => {
          for (const u of [-1, -0.33, 0.33, 1])
            g.tube(
              [
                [u * X, -0.2, 0],
                [u * X * 1.12, y, 0]
              ],
              [0.32, 0.42],
              'bark',
              { seg: 5, lines: 0, tone: 0.9, cap: false }
            )
          g.line([-X, -0.6, 0.2], [X * 1.1, y, 0.2], { w: 5, rank: 0 })
          g.line([X, -0.6, 0.2], [-X * 1.1, y, 0.2], { w: 5, rank: 0 })
          beam(g, X, () => -1.05, 0.4, 0.5, 'bark', 0.9, 1)
        })
      })
  }
}

// ---- the middle of the drawing: a pagoda on its rock; a small loop gets a garden, or the bell
function heart(k) {
  const { w, g, T } = k,
    r = k.dice('heart')
  k.mark = null
  const tower = (x, z, h, yaw) => {
    w.stand(x, z, yaw, () => g.object({ kind: 'wood', hp: Infinity, solid: false, name: 'pagoda' }, () => pagoda(g, h)), { sink: 0.6 })
    w.wall({ x, z, w: 15, d: 15, yaw, y0: -60, y1: 80 })
    w.take(x, z, 11)
    for (const a of [2.1, 4.1, 5.3])
      w.stand(
        x + Math.sin(a) * 13,
        z + Math.cos(a) * 13,
        0,
        () =>
          g.object({ kind: 'foliage', solid: false, name: 'pine', detail: 0 }, () =>
            pine(g, r.range(7, 11), { dir: IN - a, lean: 0.5, pads: 4 })
          ),
        { sink: 0.6 }
      )
    k.mark = { x, z, h }
  }
  if (T.middle.r > 46) tower(T.middle.x, T.middle.z, 33, 0.35)
  for (const [i, v] of k.vistas.entries()) {
    if (k.mark && i > 1) break
    if (!w.free(v.x, v.z, 9, 6)) continue
    if (!k.mark && v.r > 15) tower(v.x, v.z, 30, v.yaw)
    else
      w.stand(v.x, v.z, v.yaw, () => {
        kanji(g, i % 2 ? 'haya' : 'kiri', 15, { fat: 1.1 })
        g.at(-9.4, 0.4, 0.4, 0, () => seal(g, 2.7, 'yama'))
      })
  }
  for (const q of k.isles) {
    if (q.r < 10 || Math.hypot(q.x - T.middle.x, q.z - T.middle.z) < 30 || !w.free(q.x, q.z, 5, 3)) continue
    const n = k.R.nearest(q.x, q.z, -1, {}),
      a = k.toRoad(q.x, q.z)
    if (!k.bell && q.r > 13) {
      bellTower(w, n.s, Math.sign(n.d) || 1, Math.max(6, n.dist - n.w / 2 - 4))
      k.bell = true
      w.take(q.x, q.z, 7)
      for (const [j, m] of [-9, -6, -3].entries()) {
        const p = k.point(n.s + m, Math.sign(n.d) || 1, 4.4)
        if (w.offRoad(p.x, p.z) > 3)
          monk(
            w,
            p.x,
            w.ground(p.x, p.z),
            p.z,
            k.face(p.x, p.z, k.R.at(n.s, 0, {}).x, k.R.at(n.s, 0, {}).z),
            0.15 + j * 0.28,
            trig(k, n.s, { r: 18, again: 15 }),
            j === 1 ? 'ink' : 'indigo'
          )
      }
      if (!k.mark) k.mark = { x: q.x, z: q.z, h: 9 }
    } else {
      // three stones, a pine and what the rake left
      for (const [u, v, s] of [
        [0, 0, 1.9],
        [3.4, 1.6, 1.1],
        [-2.6, 2.6, 0.9]
      ])
        k.stand(q.x + u, q.z + v, r() * 6, s, () =>
          g.object({ kind: 'stone', hp: 14, name: 'garden stone', solid: 'round' }, () => rock(g, s, { tone: 0.22, tall: 1.2 }))
        )
      for (let c = 0; c < 6 && 3.6 + c * 0.8 < q.r - 3; c++)
        g.circle([q.x + 0.4, w.ground(q.x, q.z) + 0.14, q.z + 1], 5 + c * 0.75, { w: 1.1, rank: 1 + (c % 2), seg: 22, over: 0.1, wob: 0.8 })
      k.stand(
        q.x - 4,
        q.z - 3.4,
        r() * 6,
        1.4,
        () =>
          g.object({ kind: 'foliage', hp: 10, solid: { w: 0.9, d: 0.9, h: 4 }, name: 'pine', detail: 0 }, () =>
            pine(g, r.range(8, 11), { dir: IN - a, lean: 0.5, pads: 6 })
          ),
        { sink: 0.4 }
      )
      if (!k.mark) k.mark = { x: q.x, z: q.z, h: 8 }
    }
  }
  k.mark ||= { x: T.heart.x, z: T.heart.z, h: 10 }
}

// ---- the jump goes through a circle painted in one breath while you come
function circle(k) {
  const { w } = k,
    r = k.dice('jump')
  k.jumps.forEach(({ s, size }, i) => {
    if (!i) enso(w, s + 6, s - 104)
    for (const q of [-1, 1]) {
      run(w, s - 26, s - 3, q, 1.4, 4.6, rope, { land: true, sink: 0 })
      run(w, s + 9, s + 36, q, 1.5, 3.1, rope, { land: true, sink: 0 })
      k.put(s - 30, q, 2.4, 0.8, (g) =>
        banner(g, 8.4, { sign: 'haya', red: q > 0, color: q > 0 ? 'red' : 'paper', ink: q > 0 ? { color: 5 } : {} })
      )
      watch(k, s + 14, q, 3.4, size < 1 ? 3 : 5, FOLK, { pose: 'cheer' })
      watch(k, s - 12, q, 3.2, 3, ['photographer', 'painter', 'child'], { pose: 'wave' })
      if (r.chance(0.7)) k.put(s + 40, q, 2.2, 1.8, () => barrels(w, s + 40, q, 2.4, 3))
    }
  })
}
const rope = (g, len) =>
  g.object({ kind: 'wood', hp: 2.5, drag: 0.01, name: 'rope rail', solid: { w: len, d: 0.35, h: 1.1 } }, () => {
    g.tube(
      [
        [-len / 2, -0.4, 0],
        [-len / 2 + 0.04, 1.2, 0]
      ],
      [0.15, 0.12],
      'ink',
      { seg: 5, lines: 0, tone: 1 }
    )
    g.path(
      [-0.5, -0.25, 0, 0.25, 0.5].map((u) => [u * len, 1.02 - 0.4 * (1 - 4 * u * u), 0]),
      { w: 5, rank: 0, over: 0, wob: 1.5 }
    )
  })

// ---- every bend: a wall or a bamboo rail on the outside, little stone figures, somebody watching; barrels and paper umbrellas on the inside
function bends(k) {
  const { w } = k,
    r = k.dice('bends')
  let signs = 0
  k.corners.forEach((c, i) => {
    if (c.turn < 0.6) return
    const out = -c.side,
      a = c.s0 - 4,
      b = a + k.wrap(c.s1 - c.s0) + 4,
      ok = !k.busy(a, 6) && !k.busy(b, 6) && !k.busy(c.s, 6),
      far = k.room(c.s, out, 24)
    if (ok && c.tight && far > 12 && i % 2 === 0) {
      wallRun(w, a + 2, b, out, 4.8, 4.2)
      for (let q = 0; q < 5; q++) k.put(c.s - 4 + q * 1.9, out, 2.6, 0.5, () => {}) && jizo(w, c.s - 4 + q * 1.9, out, 3.1, 1.15)
    } else if (ok && c.tight && c.turn > 2.1 && signs < 1 && far > 20) {
      signs++
      w.beside(c.s, out, 13, (g) => {
        kanji(g, 'toge', 14, { fat: 1.05 })
        g.at(-8.2, 0.6, 0.5, 0, () => seal(g, 2.5, 'yama'))
      })
    }
    if (ok) for (const [u, v] of k.clear(a, b, out)) barrier(w, u, v, out, 2.1)
    if (i % 2) watch(k, c.s, out, 4, 4, FOLK, { pose: 'wave' })
    const m = k.wrap(c.s1 - c.s0) * 0.25
    if (!k.busy(c.s, 5)) {
      if (i % 3 === 0) k.put(c.s, c.side, 2.2, 2, () => {}) && barrels(w, c.s, c.side, 2.4, 3 + (i % 2))
      else if (i % 3 === 1)
        for (const [q, col] of [
          [-1, 'red'],
          [0.4, 'paper'],
          [1.5, 'indigo']
        ])
          k.put(c.s + q * m, c.side, 1.8, 0.9, () => {}) && parasol(w, c.s + q * m, c.side, 2.7, col, 1.4)
      else
        k.put(c.s, c.side, 2.4, 1.2, (g) => g.object({ kind: 'stone', hp: 7, drag: 0.05, name: 'stone lantern' }, () => lantern(g, 2.6)), {
          sink: 0.1
        })
    }
  })
  if (r.chance(0.5)) k.kiteAt = r() * k.L
}

// ---- the village round the start
function village(k) {
  const { w } = k,
    r = k.dice('village'),
    signs = ['sumi', 'yama', 'haya', null]
  let n = 0,
    i = 0
  const strings = []
  for (const p of k.parts) {
    if (!p.town) continue
    for (const side of [1, -1])
      for (let s = p.s0 + 5; s < p.s1 - 5; ) {
        const W = r.range(7.2, 8.6),
          m = s + W / 2,
          off = Math.abs(k.to(k.start + 6, m))
        s += W + 0.9
        if (
          off < 46 ||
          k.busy(m, 8) ||
          k.room(m, side, 22) < 13 ||
          k.jumps.some((j) => Math.abs(k.to(j.s, m)) < 44) ||
          k.corners.some((c) => c.tight && Math.abs(k.to(c.s, m)) < 20) ||
          n > 26 ||
          i++ % 6 === 5
        )
          continue
        const f = k.point(m, side, 7)
        if (!w.claim(f.x, f.z, 3.9, 2.6)) continue
        n++
        w.beside(
          m,
          side,
          3.2,
          (g) =>
            machiya(g, W, Math.min(7, k.room(m, side, 22) - 5), {
              two: r() < 0.75,
              mark: signs[n % 4],
              cloth: n % 5 === 2 ? 'red' : n % 3 ? 'indigo' : 'paper',
              lit: n % 2
            }),
          { sink: 0.2 }
        )
        if (n % 3 === 1) k.put(m + 3, side, 1.2, 0.8, () => {}) && barrels(w, m + 3, side, 1.8, 2)
        if (n % 3 === 2) k.put(m - 2, side, 1.1, 0.8, () => {}) && parasol(w, m - 2, side, 1.8, r.pick(['red', 'indigo', 'paper']), 1.3)
        if (n % 2) watch(k, m, side, 1, 2, ['aunt', 'child', 'keeper', 'lady', 'monk'], { gap: 0.8, r: 1.4 })
        if (!strings.some((q) => Math.abs(k.to(q, m)) < 22)) strings.push(m)
      }
  }
  strings.slice(0, 7).forEach((s, q) => {
    if (k.busy(s, 8)) return
    if (q % 2) lanterns(w, s, r.range(6.1, 6.6), 7)
    else {
      const [len, R, o] = [
        [14, 1.9, { color: 'ink', tone: 0.75 }],
        [11, 1.5, { color: 'red', tone: 0.02, red: true }],
        [8, 1.1, { color: 'indigo', tone: 0.3 }]
      ][(q / 2) % 3 | 0]
      carp(w, s, q % 4 ? 1.6 : -1.6, 9.2, len, R, o)
      w.onRoad(s, 0, (g, p) => {
        const U = p.w / 2 + 2.6
        g.path(
          [-1, -0.5, 0, 0.5, 1].map((u) => [u * U, 9.7 + 1.3 * u * u, 0]),
          { w: 3.6, rank: 0, over: 0 }
        )
        for (const u of [-1, 1])
          g.object({ kind: 'wood', hp: 9, name: 'pole', solid: { w: 0.4, d: 0.4, x: u * U } }, () =>
            g.tube(
              [
                [u * U, -0.4, 0],
                [u * U, 11.6, 0]
              ],
              [0.15, 0.09],
              'bark',
              { seg: 5, lines: 1, tone: 0.8 }
            )
          )
      })
    }
  })
}

// ---- out of the village: cherry trees, then bamboo, then rock and pines, and again
function country(k) {
  const { w } = k,
    r = k.dice('country')
  let mood = r.int(0, 2),
    snow = 0
  const clump = (g, near, n) => {
    for (let q = 0; q < n; q++) {
      const a = r() * TAU
      bamboo(
        g,
        Math.cos(a) * 0.8 * r(),
        Math.sin(a) * 0.7 * r(),
        r.range(9, 14),
        r.range(-1.5, 1.5),
        near ? r.range(1, 6) : r.range(-1, 3),
        { leaves: near ? 5 : 4, rad: r.range(0.07, 0.12), tone: r.range(0, 0.4) }
      )
    }
  }
  for (const p of k.parts) {
    if (p.town) continue
    for (let s = p.s0 + 4; s < p.s1 - 4; mood++) {
      const e = Math.min(p.s1 - 4, s + r.range(80, 125))
      if (mood % 3 === 0)
        for (const side of [1, -1])
          k.each(
            s,
            e,
            () => r.range(10, 15),
            (q, i) => {
              const h = r.range(8.5, 12),
                gap = i % 3 === 2 ? r.range(9, 13) : r.range(3.6, 5)
              if (k.busy(q, 7)) return
              if (
                tree(k, q, side, gap, { name: 'cherry tree', hp: 9, solid: { w: 1, d: 1, h: 4 } }, (g) =>
                  cherry(g, h, { dir: IN + r.range(-0.7, 0.7), lean: gap < 8 ? 0.42 : 0.2, near: gap < 8 })
                ) &&
                snow < 4 &&
                gap < 5 &&
                i % 2
              ) {
                snow++
                shower(w, q, side, gap + 1.5, h)
              }
            }
          )
      else if (mood % 3 === 1)
        for (const side of [1, -1])
          k.each(
            s,
            e,
            () => r.range(2.9, 4.2),
            (q) => {
              if (k.busy(q, 6)) return
              for (const gap of [r.range(2.8, 4.2), r.range(6, 9)])
                k.put(
                  q,
                  side,
                  gap,
                  0.9,
                  (g) =>
                    g.object({ kind: 'foliage', hp: 4, drag: 0.035, name: 'bamboo', solid: { w: 1.5, d: 1.2, h: 5 }, detail: 0 }, () =>
                      clump(g, gap < 5, 3)
                    ),
                  { sink: 0.2 }
                )
            }
          )
      else
        for (const side of [1, -1])
          k.each(
            s,
            e,
            () => r.range(9, 17),
            (q, i) => {
              if (k.busy(q, 6)) return
              if (i % 2) crag(k, q, side, r.range(3, 7), r.range(0.8, 1.7))
              else
                tree(k, q, side, r.range(4, 7), {}, (g) => {
                  rock(g, 1.6, { tone: 0.35, x: 0.6 })
                  pine(g, r.range(8, 13), { dir: IN + r.range(-0.5, 0.5), lean: r.range(0.35, 0.8), pads: 5, low: 0.52 })
                })
            }
          )
      s = e
    }
  }
}

// ---- small things, and creatures
function small(k) {
  const { w, g, T } = k,
    r = k.dice('small'),
    free = (test, tries = 80) => {
      for (let i = 0; i < tries; i++) {
        const s = r() * k.L,
          side = r.sign()
        if (!k.busy(s, 9) && Math.abs(k.to(k.start, s)) > 60 && !k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 60) && test(s, side))
          return [s, side]
      }
      return null
    }
  let q = free(
    (s, side) =>
      Math.abs(k.R.at(s, 0, {}).k) < 0.012 && k.room(s, side, 20) > 10 && w.free(k.point(s, side, 4).x, k.point(s, side, 4).z, 3, 1)
  )
  if (q) {
    heap(w, q[0], q[1], 3.1)
    w.take(k.point(q[0], q[1], 4).x, k.point(q[0], q[1], 4).z, 4)
  }
  if (!k.bell) {
    q = free((s, side) => k.room(s, side, 26) > 19 && w.free(k.point(s, side, 11).x, k.point(s, side, 11).z, 6, 4))
    if (q) {
      bellTower(w, q[0], q[1], 7)
      w.take(k.point(q[0], q[1], 11).x, k.point(q[0], q[1], 11).z, 7)
    }
  }
  q = free((s, side) => {
    const p = k.point(s, side, 14)
    return k.open(p.x, p.z) > 11 && w.free(p.x, p.z, 5, 6) && w.slope(p.x, p.z) < 0.4
  })
  if (q) {
    const p = k.point(q[0], q[1], 14)
    crane(w, p.x, p.z)
    w.take(p.x, p.z, 6)
    w.flock({ kind: 'crane', x: p.x + 6, z: p.z + 4, r: 5, n: 5, scare: 27, up: 10, wide: 24 })
  }
  q = free((s, side) => w.free(k.point(s, side, 9).x, k.point(s, side, 9).z, 3, 5))
  if (q) {
    const p = k.point(q[0], q[1], 9)
    tipper(w, p.x, p.z, k.toRoad(p.x, p.z) + 0.6)
    w.take(p.x, p.z, 4)
  }
  q = free((s, side) => k.open(k.point(s, side, 12).x, k.point(s, side, 12).z) > 9)
  if (q) {
    const p = k.point(q[0], q[1], 12)
    kite(w, p.x, p.z, k.face(p.x, p.z, 0, 0) + 0.4, 33)
  }
  q = free((s, side) => k.room(s, side, 20) > 10)
  if (q)
    w.person({
      kind: 'painter',
      x: k.point(q[0], q[1], 5).x,
      z: k.point(q[0], q[1], 5).z,
      yaw: k.face(k.point(q[0], q[1], 5).x, k.point(q[0], q[1], 5).z, k.mark.x, k.mark.z),
      pose: 'work'
    })
  w.flock({ kind: 'crow', x: T.heart.x, z: T.heart.z, y: w.ground(T.heart.x, T.heart.z) + 22, n: 7, flying: true, wide: 26 })
  w.flock({ kind: 'swallow', x: T.middle.x, z: T.middle.z, y: w.ground(T.middle.x, T.middle.z) + 14, n: 6, flying: true, wide: 17 })
  for (let i = 0; i < 260; i++) {
    const s = r() * k.L,
      p = k.point(s, r.sign(), r.range(0.7, 6))
    if (k.floats(s, 2) || w.offRoad(p.x, p.z) < 0.6) continue
    tuft(g, p.x, w.ground(p.x, p.z), p.z, r.range(0.4, 1))
  }
}

function views(k) {
  const { w } = k,
    on = (s, d, h) => {
      const p = k.R.at(s, d, {})
      return [p.x, p.y + h, p.z]
    },
    m = k.mark,
    c = k.corners.find((q) => q.tight) || k.corners[0] || { s: k.start + 200, side: 1 },
    o = k.point(c.s, -c.side, 4),
    j = k.jumps[0]?.s ?? k.start + k.L / 2,
    b = k.crossings[0],
    n = k.R.nearest(m.x, m.z, -1, {})
  w.spot('menu', on(k.start - 18, 3, 2.8), on(k.start + 44, -1, 9), 54)
  w.spot('hero', on(k.start - 30, -3, 4.2), on(k.start + 50, 1, 11), 48)
  w.spot('corner', [o.x, k.R.at(c.s, 0, {}).y + 5, o.z], on(c.s - 28, 0, 1), 58)
  w.spot('jump', on(j - 34, 3, 1.8), on(j + 6, 0, 6.6), 54)
  w.spot('mark', on(n.s - 34, 3, 3), [m.x, w.ground(m.x, m.z) + m.h * 0.45, m.z], 56)
  if (b) w.spot('bridge', on(b.under - 38, 2, 2.4), on(b.under + 4, 0, 5.5), 56)
  w.spot('valley', [0, 60, -k.T.half[1] - 60], [0, 8, 20], 56)
}
