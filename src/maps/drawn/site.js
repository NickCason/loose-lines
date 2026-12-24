// Reading the place before drawing in it: where the corners and the straights are, what lies inside the loops, where there is room, where the town could be, and what a driver looks at. Every style works with this.
import { clamp, rng } from '../../core/math.js'

/** A name for a sign: a long one in two lines of about the same length. */
const lines = (name, most = 15) => {
  const gaps = [...name].flatMap((c, i) => (c === ' ' ? [i] : [])),
    off = (i) => Math.abs(i - name.length / 2)
  if (name.length <= most || !gaps.length) return [name]
  const i = gaps.reduce((a, b) => (off(b) < off(a) ? b : a))
  return [name.slice(0, i), name.slice(i + 1)]
}
/**
 * w: the World of a map, T: its track (track.js), recipe: what was asked for. Returns
 * R, L, start, jumps, crossings, bridges — the road
 * corners: [{ s, s0, s1, side: +1 a left-hander, r, turn: radians, tight }], straights: [{ s0, s1, long }]
 * isles: [{ x, z, r, inside }] the largest open circles: inside the loops first, the biggest first; vistas: [{ x, z, r, s, yaw }] places beyond the end of a straight, where something tall ends the view
 * town(x, z): 0 in the country .. 1 in the middle of town; parts: [{ s0, s1, town }] the road in stretches of either sort
 * name: the name of the track for a sign, in one line or two
 * and small helpers: dice(tag), point(s, side, gap), room(s, side), clear(s0, s1, side), put(...), stand(...), busy(s, more), each(s0, s1, step, fn); for bridges sides(...), soffit(...), legs(...)
 */
export function survey(w, T, recipe) {
  const { R, start, jumps, crossings, bridges } = T,
    L = R.length,
    g = w.s,
    wrap = (s) => ((s % L) + L) % L,
    /** Metres from a to b the way the traffic goes; negative if b is behind. */
    to = (a, b) => {
      const m = wrap(b - a)
      return m > L / 2 ? m - L : m
    },
    dice = (tag) => rng(`${recipe.seed} ${tag}`),
    floats = (s, more = 0) => {
      s = wrap(s)
      return bridges.some(([a, b]) => to(a, s) > -more && to(s, b) > -more && wrap(s - a) <= wrap(b - a) + more * 2)
    }
  // ---- corners and straights
  const corners = [],
    straights = []
  {
    const K = [...Array(Math.floor(L / 2)).keys()].map((i) => R.at(i * 2, 0, {}).k),
      n = K.length,
      bent = K.map((k) => (Math.abs(k) > 1 / 75 ? Math.sign(k) : 0)),
      first = Math.max(
        0,
        bent.findIndex((b, i) => b !== bent[(i + n - 1) % n])
      )
    for (let i = 0; i < n; ) {
      const a = (first + i) % n
      let m = 1
      while (i + m < n && bent[(a + m) % n] === bent[a]) m++
      const s0 = a * 2,
        s1 = (a + m) * 2
      if (bent[a]) {
        let top = 0,
          turn = 0,
          at = a
        for (let q = 0; q < m; q++) {
          const k = Math.abs(K[(a + q) % n])
          turn += k * 2
          if (k > top) {
            top = k
            at = a + q
          }
        }
        if (turn > 0.35)
          corners.push({ s: wrap(at * 2), s0: wrap(s0), s1: wrap(s1), side: bent[a], r: 1 / top, turn, tight: 1 / top < 26 && turn > 1.7 })
      } else if (m * 2 > 34) straights.push({ s0: wrap(s0), s1: wrap(s1), long: m * 2 })
      i += m
    }
    corners.sort((p, q) => wrap(p.s - start) - wrap(q.s - start))
    straights.sort((p, q) => q.long - p.long)
  }
  // ---- what the loops enclose: the land the sea of white outside cannot reach
  const STEP = 3,
    W = Math.floor((w.hw - 1) / STEP) + 1,
    H = Math.floor((w.hh - 1) / STEP) + 1,
    cell = 2 * STEP,
    edge = new Float32Array(W * H),
    out = new Uint8Array(W * H)
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) edge[b * W + a] = w.edge[b * STEP * w.hw + a * STEP]
  {
    const Q = []
    for (let a = 0; a < W; a++) Q.push(a, (H - 1) * W + a)
    for (let b = 0; b < H; b++) Q.push(b * W, b * W + W - 1)
    for (const k of Q) out[k] = 1
    while (Q.length) {
      const k = Q.pop(),
        a = k % W,
        b = (k - a) / W
      for (const [x, z] of [
        [a + 1, b],
        [a - 1, b],
        [a, b + 1],
        [a, b - 1]
      ]) {
        const q = z * W + x
        if (x < 0 || z < 0 || x >= W || z >= H || out[q] || edge[q] < 0) continue
        out[q] = 1
        Q.push(q)
      }
    }
  }
  const isles = []
  {
    const F = Float32Array.from(edge, (e, k) => (out[k] ? 0 : e))
    for (let q = 0; q < 10; q++) {
      let k = 0
      for (let i = 1; i < F.length; i++) if (F[i] > F[k]) k = i
      const r = F[k],
        a = k % W,
        b = (k - a) / W
      if (r < 8) break
      isles.push({ x: w.x0 + a * cell, z: w.z0 + b * cell, r, inside: true })
      const reach = Math.ceil((r * 1.25) / cell)
      for (let z = Math.max(0, b - reach); z <= Math.min(H - 1, b + reach); z++)
        for (let x = Math.max(0, a - reach); x <= Math.min(W - 1, a + reach); x++)
          if (Math.hypot(x - a, z - b) * cell < r * 1.25) F[z * W + x] = 0
    }
  }
  const at = (x, z) => {
      const a = clamp(Math.round((x - w.x0) / cell), 0, W - 1),
        b = clamp(Math.round((z - w.z0) / cell), 0, H - 1)
      return b * W + a
    },
    /** Metres of open land round a place, and whether a loop encloses it. */
    open = (x, z) => edge[at(x, z)],
    inside = (x, z) => !out[at(x, z)]
  // ---- what stands at the end of a straight
  const vistas = []
  for (const q of straights) {
    if (q.long < 70) continue
    const p = R.at(q.s1, 0, {}),
      a = R.at(q.s1 - Math.min(60, q.long * 0.6), 0, {}).yaw
    for (const m of [58, 74, 92, 112]) {
      const x = p.x + Math.sin(a) * m,
        z = p.z + Math.cos(a) * m,
        r = open(x, z)
      if (r < 13 || x < w.x0 + 24 || z < w.z0 + 24 || x > w.x1 - 24 || z > w.z1 - 24) continue
      vistas.push({ x, z, r, s: q.s1, yaw: a + Math.PI, long: q.long })
      break
    }
  }
  // ---- the road in stretches of town and country
  const { town, heart } = T,
    parts = []
  for (let s = 0; s < L; s += 4) {
    const p = R.at(start + s, 0, {}),
      t = town(p.x, p.z) > 0.5,
      l = parts[parts.length - 1]
    if (l && l.town === t) l.s1 = start + s + 4
    else parts.push({ s0: start + s, s1: start + s + 4, town: t })
  }
  // ---- helpers
  const point = (s, side = 1, gap = 0) => {
      const p = R.at(s, 0, {}),
        d = side * (p.w / 2 + gap)
      return { x: p.x + Math.cos(p.yaw) * d, z: p.z - Math.sin(p.yaw) * d, yaw: p.yaw, y: p.y, w: p.w, k: p.k }
    },
    /** How far one can go from the edge of the road before another road begins, at most `most` metres. */
    room = (s, side, most = 60) => {
      for (let m = 4; m <= most; m += 2) {
        const p = point(s, side, m)
        if (open(p.x, p.z) < Math.min(m - 5, 26) - 2.4) return m
      }
      return most
    },
    busy = (s, more = 0) => floats(s, 4 + more) || crossings.some((c) => Math.abs(to(c.under, s)) < 16 + more),
    /** Something beside the road, if there is room: rad = its size, gap = clear metres to the road's edge. It faces the road. fn(g, { x, z, y, s, side }) */
    put = (s, side, gap, rad, fn, o = {}) => {
      if (floats(s, rad)) return false
      const p = point(s, side, gap + rad)
      if (!w.claim(p.x, p.z, rad, gap - 0.35)) return false
      w.beside(s, side, gap + rad, fn, o)
      return true
    },
    /** Something in the open, r metres round. */
    stand = (x, z, yaw, r, fn, o = {}) => {
      if (r && !w.claim(x, z, r, o.gap ?? 0.8)) return false
      w.stand(x, z, yaw, fn, o)
      return true
    },
    each = (s0, s1, step, fn) => {
      const n = to(s0, s1) < 0 ? wrap(s1 - s0) : s1 - s0
      for (let m = 0, i = 0; m < n; i++) {
        fn(wrap(s0 + m), i, m / n)
        m += typeof step === 'function' ? step() : step
      }
    },
    /** The pieces of a stretch, s0 to s1, that are clear of bridges and have `need` metres of room beside them before another road comes: [[from, to], ...] */
    clear = (s0, s1, side, need = 9) => {
      const out = []
      each(s0, s1, 3, (s, i) => {
        if (busy(s) || room(s, side, need) < need) return
        const l = out[out.length - 1]
        if (l && l.last === i - 1) Object.assign(l, { last: i, to: s0 + i * 3 })
        else out.push({ last: i, from: s0 + i * 3, to: s0 + i * 3 })
      })
      return out.filter((l) => l.to - l.from > 4).map((l) => [l.from, l.to])
    },
    /** Yaw from one place to another. */
    face = (x, z, X, Z) => Math.atan2(X - x, Z - z),
    /** Yaw from a place to the nearest road. */
    toRoad = (x, z) => {
      const n = R.nearest(x, z, -1, {}).i
      return face(x, z, R.x[n], R.z[n])
    },
    /** 0 in the middle of a road that passes below, 1 at the edge of the room it needs (its width and `more` metres on either side), 2 where nothing passes. */
    below = (x, z, more = 3.4) => {
      let q = 2
      for (const c of crossings)
        for (let i = Math.round(c.under / R.ds) - 34; i <= c.under / R.ds + 34; i++) {
          const j = R._i(i),
            dx = x - R.x[j],
            dz = z - R.z[j],
            a = Math.abs(dx * Math.sin(R.yaw[j]) + dz * Math.cos(R.yaw[j]))
          if (a < 1) q = Math.min(q, Math.abs(dx * Math.cos(R.yaw[j]) - dz * Math.sin(R.yaw[j])) / (R.w[j] / 2 + more))
        }
      return q > 1 ? 2 : q
    },
    /**
     * Both sides of a bridge, in pieces about `step` metres long. fn is called in a frame that stands on the edge of the deck, `gap` metres out, and looks away from the road:
     * fn(g, { long, side, Y(u, h): height h above the deck at u metres to the right, land(u): how far down the land is there, below(u): see below(), s, first, last })
     */
    sides = ([s0, s1], step, gap, fn) => {
      const long = wrap(s1 - s0),
        n = Math.max(2, Math.round(long / step))
      for (const side of [1, -1])
        for (let i = 0; i < n; i++) {
          const [A, B] = [i, i + 1].map((e) => {
              const p = point(s0 + (long * e) / n, side, gap),
                q = R.at(s0 + (long * e) / n, 0, {})
              return [p.x, p.y + Math.tan(q.bank) * side * (q.w / 2 + gap), p.z]
            }),
            l = Math.hypot(B[0] - A[0], B[2] - A[2]),
            tx = (B[0] - A[0]) / l,
            tz = (B[2] - A[2]) / l,
            yaw = Math.atan2(side * tz, -side * tx),
            x = (A[0] + B[0]) / 2,
            z = (A[2] + B[2]) / 2,
            y = (A[1] + B[1]) / 2,
            c = Math.cos(yaw),
            q = Math.sin(yaw),
            tilt = ((B[1] - A[1]) / l) * (tx * c - tz * q > 0 ? 1 : -1)
          g.at(x, y, z, yaw, () =>
            fn(g, {
              long: l,
              side,
              Y: (u, h) => h + u * tilt,
              land: (u) => w.ground(x + c * u, z - q * u) - y,
              below: (u, more) => below(x + c * u, z - q * u, more),
              s: wrap(s0 + (long * (i + 0.5)) / n),
              first: i === 0,
              last: i === n - 1
            })
          )
        }
    },
    /** The underside of a bridge, `deep` metres below the road. fn(g, a, b, c, d) gets the corners of each piece in the world, seen from below. */
    soffit = ([s0, s1], step, deep, fn) => {
      const long = wrap(s1 - s0),
        n = Math.max(2, Math.round(long / step)),
        e = (s, side) => {
          const p = R.at(s, 0, {}),
            d = side * (p.w / 2 + 0.4)
          return [p.x + Math.cos(p.yaw) * d, p.y - deep + Math.tan(p.bank) * d, p.z - Math.sin(p.yaw) * d]
        }
      for (let i = 0; i < n; i++) {
        const a = s0 + (long * i) / n,
          b = s0 + (long * (i + 1)) / n
        fn(g, e(b, 1), e(b, -1), e(a, -1), e(a, 1))
      }
    },
    /** Where legs can stand under a bridge without standing in the way: metres along the road. */
    legs = ([s0, s1], step) => {
      const long = wrap(s1 - s0),
        out = []
      for (let m = step * 0.4; m < long - step * 0.3; m += step) {
        const p = R.at(s0 + m, 0, {}),
          h = p.w / 2
        if ([-h, 0, h].every((d) => below(p.x + Math.cos(p.yaw) * d, p.z - Math.sin(p.yaw) * d, 1.6) > 1) && p.y - w.ground(p.x, p.z) > 1.5)
          out.push(wrap(s0 + m))
      }
      return out
    }
  return {
    w,
    g,
    R,
    L,
    T,
    start,
    jumps,
    crossings,
    bridges,
    corners,
    straights,
    isles,
    vistas,
    heart,
    town,
    parts,
    dice,
    wrap,
    to,
    floats,
    busy,
    point,
    room,
    open,
    inside,
    put,
    stand,
    each,
    clear,
    face,
    toRoad,
    below,
    sides,
    soffit,
    legs,
    recipe,
    name: lines(recipe.sign ?? '')
  }
}
