// From a line to a road, seen from above. Any scribble comes in; out comes a closed track that can be driven and still looks like what was drawn.
// The sums here use nothing but + - * / and square roots, which every browser rounds the same way. So one link is one road, to the last millimetre, on every phone.
const { sqrt, abs, min, max, floor, round } = Math

/** What a track must be, in metres: how long, how tight its corners may get, how far apart two stretches keep (middle to middle), and how sharply they may cross. */
export const LONG = 1480,
  SHORT = 960,
  TIGHT = 18,
  ROOM = 31
/** The pencil of a recipe knows this many directions. */
export const WAYS = 64
// sine of 0 .. 16 of them, in millionths: written out, because no two browsers agree on the last digit of a sine
const SINE = [
    0, 98017, 195090, 290285, 382683, 471397, 555570, 634393, 707107, 773010, 831470, 881921, 923880, 956940, 980785, 995185, 1000000
  ],
  sine = (k) => {
    k = ((k % WAYS) + WAYS) % WAYS
    return (k < 16 ? SINE[k] : k < 32 ? SINE[32 - k] : k < 48 ? -SINE[k - 32] : -SINE[64 - k]) / 1e6
  },
  WAY = Array.from({ length: WAYS }, (_, k) => [sine(k + 16), sine(k)])

const len = (x, y) => sqrt(x * x + y * y),
  far = (a, b) => len(a[0] - b[0], a[1] - b[1]),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  turn = (i, n) => ((i % n) + n) % n
/** Length of a line. ring: from the last point back to the first as well. */
export function measure(P, ring = false) {
  let s = 0
  for (let i = 1; i < P.length; i++) s += far(P[i], P[i - 1])
  return ring && P.length ? s + far(P[P.length - 1], P[0]) : s
}
/** The same line as n points at even distances. */
export function even(P, n, ring = false) {
  const Q = ring ? [...P, P[0]] : P,
    L = measure(Q),
    out = [],
    step = L / (ring ? n : n - 1)
  let i = 0,
    done = 0,
    e = far(Q[1], Q[0])
  for (let k = 0; k < n; k++) {
    const s = k * step
    while (i < Q.length - 2 && done + e < s) {
      done += e
      i++
      e = far(Q[i + 1], Q[i])
    }
    const t = e > 0 ? clamp((s - done) / e, 0, 1) : 0,
      a = Q[i],
      b = Q[i + 1]
    out.push(a.map((v, j) => v + (b[j] - v) * t))
  }
  return out
}
/** Take the tremble out of a hand. */
export function soften(P, times, ring = false) {
  const n = P.length
  for (let k = 0; k < times; k++)
    P = P.map((p, i) => {
      if (!ring && (i === 0 || i === n - 1)) return p
      const a = P[turn(i - 1, n)],
        b = P[turn(i + 1, n)]
      return p.map((v, j) => (j < 2 ? (a[j] + 2 * v + b[j]) / 4 : v))
    })
  return P
}
const box = (P) => {
  const b = [1e9, 1e9, -1e9, -1e9]
  for (const [x, y] of P) {
    if (x < b[0]) b[0] = x
    if (y < b[1]) b[1] = y
    if (x > b[2]) b[2] = x
    if (y > b[3]) b[3] = y
  }
  return b
}
const size = (P) => {
  const b = box(P)
  return max(b[2] - b[0], b[3] - b[1])
}

// ---- 1. the pencil line as a recipe: n equal steps, and which way each of them goes
/**
 * Join what was drawn into one line (each new stroke goes on from the last), and set a pair of dividers walking along it. strokes: [[[x, y], ...], ...], y down as on a screen.
 * Returns { steps: which way each step goes, from: where the first begins, h: how long they are }.
 */
export function trace(strokes) {
  const S = strokes
      .map((s) => s.map((p) => [p[0], p[1]]).filter((p, i, a) => p[0] - p[0] === 0 && p[1] - p[1] === 0 && (!i || far(p, a[i - 1]) > 0)))
      .filter((s) => s.length > 1),
    long = max(0, ...S.map((s) => measure(s))),
    line = S.filter((s) => measure(s) > long * 0.05).flat() // the dot on an i is not a road
  if (line.length < 2) return { steps: circle(), from: strokes[0]?.[0] ?? [0, 0], h: 0.05 }
  const fine = soften(even(line, 480), 5),
    T = measure(fine),
    big = size(fine),
    from = fine[0]
  for (const n of [40, 52, 66, 82, 100, 120]) {
    const steps = stride(fine, T / n)
    if (n === 120 || off(fine, walk(steps, T / n, from)) < big * 0.013) return { steps, from, h: T / n }
  }
}
export const take = (strokes) => trace(strokes).steps
const circle = () => Array.from({ length: 48 }, (_, i) => floor((i * WAYS) / 48))
function stride(P, h) {
  const out = []
  let [x, y] = P[0]
  for (let i = 1; ; ) {
    while (i < P.length && len(P[i][0] - x, P[i][1] - y) < h) i++
    if (i === P.length) return out
    const dx = P[i][0] - x,
      dy = P[i][1] - y
    let k = 0,
      most = -1e9
    WAY.forEach(([a, b], j) => {
      const d = a * dx + b * dy
      if (d > most) {
        most = d
        k = j
      }
    })
    out.push(k)
    x += WAY[k][0] * h
    y += WAY[k][1] * h
  }
}
/** The line a recipe draws: steps of length h from a point. */
export function walk(steps, h = 1, from = [0, 0]) {
  let [x, y] = from
  const P = [[x, y]]
  for (const k of steps) P.push([(x += WAY[k][0] * h), (y += WAY[k][1] * h)])
  return P
}
/** How far the second line strays from the first, at worst. */
const off = (P, Q) => {
  let worst = 0
  for (let i = 0; i < P.length; i += 3) {
    let d = 1e9
    for (let j = 1; j < Q.length; j++) d = min(d, beside(P[i], Q[j - 1], Q[j]))
    worst = max(worst, d)
  }
  return worst
}
const beside = (p, a, b) => {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    l = ux * ux + uy * uy,
    t = l > 0 ? clamp(((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / l, 0, 1) : 0
  return len(p[0] - a[0] - ux * t, p[1] - a[1] - uy * t)
}

// ---- 2. every line becomes a ring: the way back from its end to its beginning
/** The cheapest way home. It goes round the drawing rather than across it, keeps its distance, and crosses the line only if going round would take much longer. Units are steps of the pencil. */
function home(P) {
  const n = P.length,
    a = P[n - 1],
    b = P[0],
    gap = far(a, b),
    KEEP = 3.3,
    WET = 13
  if (gap < 2.5) return []
  if (gap < n * 0.24 && !P.some((p, i) => i > 1 && i < n - 1 && cross(a, b, P[i - 1], p))) return even([a, b], round(gap) + 1).slice(1, -1)
  const B = box(P),
    g = max(0.5, size(P) / 46),
    m = 7,
    x0 = B[0] - m,
    y0 = B[1] - m,
    W = floor((B[2] - B[0] + 2 * m) / g) + 1,
    H = floor((B[3] - B[1] + 2 * m) / g) + 1,
    N = W * H,
    ink = new Uint8Array(N),
    near = new Float64Array(N).fill(1e9),
    cell = (p) => floor((p[1] - y0) / g) * W + floor((p[0] - x0) / g)
  for (let i = 1; i < n; i++)
    for (let t = 0; t < 1; t += 0.2) ink[cell([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t])] = 1
  for (let k = 0; k < N; k++) {
    const p = [x0 + ((k % W) + 0.5) * g, y0 + (floor(k / W) + 0.5) * g]
    for (let i = 3; i < n - 3; i++) near[k] = min(near[k], far(p, P[i]))
  }
  const cost = new Float64Array(N).fill(1e9),
    from = new Int32Array(N).fill(-1),
    end = cell(b),
    Q = heap()
  cost[cell(a)] = 0
  Q.push(0, cell(a))
  for (let k; (k = Q.pop()) !== undefined && k !== end; ) {
    const x = k % W,
      y = floor(k / W)
    for (let e = 0; e < 8; e++) {
      const dx = [1, 0, -1, 0, 1, -1, -1, 1][e],
        dy = [0, 1, 0, -1, 1, 1, -1, -1][e],
        X = x + dx,
        Y = y + dy,
        q = Y * W + X
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue
      const slip = dx && dy && ink[k + dx] && ink[k + dy * W],
        c = cost[k] + g * (dx && dy ? sqrt(2) : 1) * (1 + 1.7 * max(0, 1 - near[q] / KEEP)) + (ink[q] || slip ? WET : 0)
      if (c < cost[q] - 1e-9) {
        cost[q] = c
        from[q] = k
        Q.push(c, q)
      }
    }
  }
  let way = []
  for (let k = end; k >= 0; k = from[k]) way.push([x0 + ((k % W) + 0.5) * g, y0 + (floor(k / W) + 0.5) * g])
  way = [a, ...way.reverse().slice(1, -1), b]
  way = soften(even(way, max(3, round(measure(way)))), 14)
  const l = way.length
  if (l > 34) {
    // a long way home may enjoy itself: a few bends, away from the drawing
    const waves = floor(l / 11) | 1,
      mid = [(B[0] + B[2]) / 2, (B[1] + B[3]) / 2]
    way = way.map((p, i) => {
      if (i < 1 || i > l - 2) return p
      const t = (i / (l - 1)) * waves,
        f = t - floor(t),
        q = way[i - 1],
        r = way[i + 1],
        d = far(q, r) || 1,
        nx = (r[1] - q[1]) / d,
        ny = (q[0] - r[0]) / d,
        out = nx * (p[0] - mid[0]) + ny * (p[1] - mid[1]) > 0 ? 1 : -1,
        k = 4 * f * (1 - f) * (floor(t) % 2 ? 1.5 : 0) * out
      return [p[0] + nx * k, p[1] + ny * k]
    })
  }
  return way.slice(1, -1)
}
/** A pile that always gives back the smallest. */
function heap() {
  const A = []
  return {
    push(v, k) {
      let i = A.push([v, k]) - 1
      while (i > 0) {
        const p = (i - 1) >> 1
        if (A[p][0] <= A[i][0]) break
        const t = A[p]
        A[p] = A[i]
        A[i] = t
        i = p
      }
    },
    pop() {
      const top = A[0],
        last = A.pop()
      if (A.length) {
        A[0] = last
        for (let i = 0; ; ) {
          let m = i
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < A.length && A[c][0] < A[m][0]) m = c
          if (m === i) break
          const t = A[m]
          A[m] = A[i]
          A[i] = t
          i = m
        }
      }
      return top?.[1]
    }
  }
}

// ---- 3. where it crosses itself
/** Where a-b and c-d cross: [share of ab, share of cd, sine of the angle], or null. */
function cross(a, b, c, d) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    vx = d[0] - c[0],
    vy = d[1] - c[1],
    k = ux * vy - uy * vx
  if (abs(k) < 1e-12) return null
  const wx = c[0] - a[0],
    wy = c[1] - a[1],
    t = (wx * vy - wy * vx) / k,
    u = (wx * uy - wy * ux) / k
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, u, abs(k) / (len(ux, uy) * len(vx, vy))] : null
}
/** All places where a ring crosses itself: { i, j } in points along the ring (with fractions), i < j, and the sine of the angle. */
export function crossings(P) {
  const n = P.length,
    out = []
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      x0 = min(a[0], b[0]),
      x1 = max(a[0], b[0]),
      y0 = min(a[1], b[1]),
      y1 = max(a[1], b[1])
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      const c = P[j],
        d = P[(j + 1) % n]
      if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1) || (c[1] < y0 && d[1] < y0) || (c[1] > y1 && d[1] > y1)) continue
      const q = cross(a, b, c, d)
      if (q) out.push({ i: i + q[0], j: j + q[1], sine: q[2] })
    }
  }
  return out
}
/** Area inside a rubber band round the points. */
export function spread(P) {
  const H = rim(P)
  let a = 0
  H.forEach((p, i) => {
    const q = H[(i + 1) % H.length]
    a += p[0] * q[1] - q[0] * p[1]
  })
  return abs(a) / 2
}

// ---- 4. less is more: what will never fit into a kilometre and a half goes
/** The same, but a ring as thin as a pin still has its two sides ROOM apart. Q: unit steps. */
const roomy = (Q) => max(spread(Q), (Q.length * Q.length * ROOM * 0.6) / LONG)
/** Take the points from i up to j out of a ring. */
const cut = (Q, i, j) => Q.filter((_, k) => k <= i || k > j)
/** Go round the loop from i to j the other way: where the ring crossed itself its two arms now only touch, and will be pulled apart. It looks the same and needs no bridge. */
const untwist = (Q, i, j) => [...Q.slice(0, i + 1), ...Q.slice(i + 1, j + 1).reverse(), ...Q.slice(j + 1)]
/** Two stretches that cross twice in a short while (a line gone over a second time) change places between the two crossings, and then no longer cross. */
function unpick(Q, X, metres) {
  const n = Q.length,
    pass = X.flatMap((c, k) => [
      [c.i, k],
      [c.j, k]
    ]).sort((a, b) => a[0] - b[0]),
    next = (k) => pass[(k + 1) % pass.length]
  for (let p = 0; p < pass.length; p++) {
    const [s, a] = pass[p],
      [t, b] = next(p)
    if (a === b || t < s || (t - s) * metres > 75) continue
    for (let q = 0; q < pass.length; q++) {
      const [u, c] = pass[q],
        [v, d] = next(q)
      if (q === p || v < u || (v - u) * metres > 75 || !((c === a && d === b) || (c === b && d === a))) continue
      if (u <= t && v >= s) continue
      const A = Q.slice(floor(s) + 1, floor(t) + 1),
        B = Q.slice(floor(u) + 1, floor(v) + 1),
        flip = c === b,
        put = (L) => (flip ? L.slice().reverse() : L)
      if (A.length + B.length === 0 || floor(t) >= n || floor(v) >= n) continue
      const [f, l, F, G] = s < u ? [s, t, B, A] : [u, v, A, B],
        [f2, l2] = s < u ? [u, v] : [s, t]
      return [...Q.slice(0, floor(f) + 1), ...put(F), ...Q.slice(floor(l) + 1, floor(f2) + 1), ...put(G), ...Q.slice(floor(l2) + 1)]
    }
  }
  return null
}
/** The shortest piece of the ring that leaves a place and comes back to it (nearer than `near`), as [i, j]. */
function lobe(Q, near, least) {
  const n = Q.length
  let best = null,
    most = n / 2
  for (let i = 0; i < n; i++)
    for (let k = least; k < most; k++) {
      const j = (i + k) % n
      if (far(Q[i], Q[j]) >= near) continue
      if (j < i) break // the ring is turned below, so that this one is found as well
      best = [i, j]
      most = k
    }
  return best
}
/** How strict to be, round by round: [the smallest loop that may stay, in metres; how crowded the page may be; how many bridges]. */
const STRICT = [
  [74, 82, 9],
  [84, 60, 7],
  [98, 46, 5],
  [120, 34, 3]
]
/** Q: a ring of unit steps. Loops too small to drive go, tangles are picked apart, and what is left can be laid out in LONG metres. */
function prune(Q, hard = 0) {
  const [loop, crowd, many] = STRICT[hard]
  for (let k = 0; k < 90; k++) {
    Q = even(Q, max(24, round(measure(Q, true))), true)
    const n = Q.length,
      metres = LONG / n,
      X = crossings(Q)
    if (k % 2 && k < 60) Q = [...Q.slice(n >> 1), ...Q.slice(0, n >> 1)] // so that no loop hides across the seam
    const Y = k % 2 && k < 60 ? crossings(Q) : X,
      small = Y.map((c) => [min(c.j - c.i, n - c.j + c.i), c]).sort((a, b) => a[0] - b[0])
    const redone = unpick(Q, Y, metres)
    if (redone) {
      Q = redone
      continue
    }
    if (small.length && small[0][0] * metres < loop) {
      const c = small[0][1],
        i = floor(c.i),
        j = floor(c.j)
      Q = c.j - c.i <= n / 2 ? cut(Q, i, j) : Q.slice(i + 1, j + 1)
      continue
    }
    if ((n * n) / roomy(Q) > crowd) {
      const l = small.length ? [floor(small[0][1].i), floor(small[0][1].j), small[0][0]] : null,
        o = lobe(Q, 46 / metres, max(6, round(60 / metres)))
      if (l && (!o || l[2] < (o[1] - o[0]) * 1.8)) Q = l[1] - l[0] <= n / 2 ? cut(Q, l[0], l[1]) : Q.slice(l[0] + 1, l[1] + 1)
      else if (o) Q = cut(Q, o[0], o[1])
      else Q = soften(Q, 6, true)
      continue
    }
    if (small.length > many) {
      // too many bridges: the arms of the smallest loop only touch
      const c = small[0][1]
      Q = untwist(Q, floor(c.i), floor(c.j))
      Q = soften(Q, 1, true)
      continue
    }
    if (k % 2 === 0) continue
    return Q
  }
  return Q
}

// ---- 5. the line eases itself into a road
/** How far apart two places near a crossing should be: a and b metres from it along either road, if the roads crossed at sixty degrees. */
const splay = (a, b) => sqrt(a * a + b * b - a * b) * 0.94
/**
 * Lay the ring Q out L metres long and let it settle: it wants to look as it was drawn, but it will not bend tighter than TIGHT, stretches push each other ROOM apart, and where it crosses itself the two roads turn to face each other squarely.
 * Points may carry a third number, how firmly they hold to the drawing, and a fourth, how far along the pencil line they are. show: collects pictures of it on the way.
 */
export function settle(Q, L, { rounds = 240, show = null } = {}) {
  const N = 2 * round(L / 12),
    metres = L / measure(Q, true),
    T = even(Q, N, true).map((p) => [p[0] * metres, p[1] * metres, p[2] ?? 1, p[3] ?? 0]),
    X = Float64Array.from(T, (p) => p[0]),
    Y = Float64Array.from(T, (p) => p[1]),
    gx = new Float64Array(N),
    gy = new Float64Array(N),
    P = () => Array.from(X, (x, i) => [x, Y[i]]),
    ring = (a, b) => min(abs(a - b), N - abs(a - b))
  let d = L / N,
    C = [],
    pairs = []
  const bends = [1, 2, 3].map((m) => {
      const a = (m * d) / TIGHT // half the angle an arc of this radius turns through; then how far its middle stands off the chord
      return [m, TIGHT * (((a * a) / 2) * (1 - (a * a) / 12 + (a * a * a * a) / 360))]
    }),
    apart = round((TIGHT * 3.1) / d),
    see = ROOM + 12
  for (let r = 0; r < rounds; r++) {
    if (r % 8 === 0) {
      // who is near whom does not change much from one round to the next
      C = crossings(P())
      pairs = []
      for (let i = 0; i < N; i++)
        for (let j = i + apart; j < N && N - j + i >= apart; j++) {
          const dx = X[i] - X[j],
            dy = Y[i] - Y[j]
          if (dx > see || dx < -see || dy > see || dy < -see || dx * dx + dy * dy > see * see) continue
          let want = ROOM
          for (const c of C) want = min(want, splay(ring(i, c.i) * d, ring(j, c.j) * d), splay(ring(i, c.j) * d, ring(j, c.i) * d))
          pairs.push(i, j, want)
        }
    }
    const left = max(0, 1 - (r / rounds) * 1.25),
      pull = 0.09 * left * left
    for (let i = 0; i < N; i++) {
      const w = pull * T[i][2]
      X[i] += (T[i][0] - X[i]) * w
      Y[i] += (T[i][1] - Y[i]) * w
    }
    // two stretches too close push each other away
    gx.fill(0)
    gy.fill(0)
    for (let p = 0; p < pairs.length; p += 3) {
      const i = pairs[p],
        j = pairs[p + 1],
        want = pairs[p + 2],
        dx = X[i] - X[j],
        dy = Y[i] - Y[j],
        l = len(dx, dy)
      if (l >= want) continue
      let ux = dx / (l || 1),
        uy = dy / (l || 1)
      if (l < 0.05) {
        // one on top of the other: each keeps to its own left
        const a = turn(i - 1, N),
          b = turn(i + 1, N),
          t = len(X[b] - X[a], Y[b] - Y[a]) || 1
        ux = (Y[b] - Y[a]) / t
        uy = (X[a] - X[b]) / t
      }
      const f = (want - l) * 0.22
      gx[i] += ux * f
      gy[i] += uy * f
      gx[j] -= ux * f
      gy[j] -= uy * f
    }
    for (let i = 0; i < N; i++) {
      const l = len(gx[i], gy[i]),
        k = l > 3 ? 3 / l : 1
      X[i] += gx[i] * k
      Y[i] += gy[i] * k
    }
    // no corner tighter than it may be
    for (const [m, most] of bends)
      for (let i = 0; i < N; i++) {
        const a = turn(i - m, N),
          b = turn(i + m, N),
          bx = X[i] - (X[a] + X[b]) / 2,
          by = Y[i] - (Y[a] + Y[b]) / 2,
          l = len(bx, by)
        if (l <= most) continue
        const k = (1 - most / l) * 0.31
        X[i] -= bx * k
        Y[i] -= by * k
        X[a] += bx * k
        Y[a] += by * k
        X[b] += bx * k
        Y[b] += by * k
      }
    // a road does not tremble: ripples shorter than a car or two go
    for (let i = 0; i < N; i++) {
      const a = turn(i - 2, N),
        b = turn(i - 1, N),
        c = (i + 1) % N,
        e = (i + 2) % N
      gx[i] = (X[a] - 4 * X[b] + 6 * X[i] - 4 * X[c] + X[e]) / 22
      gy[i] = (Y[a] - 4 * Y[b] + 6 * Y[i] - 4 * Y[c] + Y[e]) / 22
    }
    for (let i = 0; i < N; i++) {
      X[i] -= gx[i]
      Y[i] -= gy[i]
    }
    // and the points stay evenly spread. The road may grow a little if it needs the room
    let sum = 0
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N
      sum += len(X[j] - X[i], Y[j] - Y[i])
    }
    d = clamp(d + (sum / N - d) * 0.1, (L * 0.93) / N, min(LONG, L * 1.12) / N)
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N,
          ex = X[j] - X[i],
          ey = Y[j] - Y[i],
          l = len(ex, ey) || 1,
          k = ((l - d) / l) * 0.5
        X[i] += ex * k
        Y[i] += ey * k
        X[j] -= ex * k
        Y[j] -= ey * k
      }
    if (show && r % 8 === 0) show.push(P())
  }
  const out = soften(P(), 2, true)
  show?.push(out)
  return { P: out, T, d: measure(out, true) / N, metres }
}

// ---- 6. is it any good?
/** Radius of the circle through three points (1e9 when they are in line). */
const radius = (a, b, c) => {
  const k = abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  return k < 1e-9 ? 1e9 : (far(a, b) * far(b, c) * far(c, a)) / (2 * k)
}
/**
 * Which of the two roads goes over at each crossing? Between two crossings a road has to climb or come down in the metres there are, so every combination is tried and the gentlest wins.
 * X: crossings, d: metres from point to point, n: points. Returns { over: [true if the first of the two is on top], cost }.
 */
export function levels(X, d, n) {
  const pass = X.flatMap((c, k) => [
    [c.i, k, 0],
    [c.j, k, 1]
  ]).sort((a, b) => a[0] - b[0])
  let best = { over: [], cost: 0 }
  if (!X.length) return best
  best.cost = 1e18
  for (let bits = 0; bits < 1 << X.length; bits++) {
    let cost = 0
    const up = (p) => ((bits >> p[1]) & 1) === p[2] // is this passage the upper one?
    for (let p = 0; p < pass.length; p++) {
      const a = pass[p],
        b = pass[(p + 1) % pass.length],
        gap = turn(b[0] - a[0], n) * d || n * d
      if (up(a) !== up(b)) cost += gap < 56 ? 1e6 * (57 - gap) : (90 / gap) * (90 / gap)
      else if (up(a)) cost += 0.12 + gap / 900 // a long bridge is a long bridge
    }
    if (cost < best.cost) best = { over: X.map((_, k) => ((bits >> k) & 1) === 0), cost }
  }
  return best
}
/** What is wrong with a track: 0 is perfect, above 1 it cannot be used. */
function faults(P, d) {
  const n = P.length,
    X = crossings(P),
    apart = round((TIGHT * 3.1) / d),
    ring = (a, b) => min(abs(a - b), n - abs(a - b))
  let tight = 1e9,
    close = 1
  for (let i = 0; i < n; i++) tight = min(tight, radius(P[turn(i - 2, n)], P[i], P[(i + 2) % n]))
  for (let i = 0; i < n; i++)
    for (let j = i + apart; j < n && n - j + i >= apart; j++) {
      const l = far(P[i], P[j])
      if (l >= ROOM) continue
      let want = ROOM
      for (const c of X) want = min(want, splay(ring(i, c.i) * d, ring(j, c.j) * d), splay(ring(i, c.j) * d, ring(j, c.i) * d))
      if (want > 9) close = min(close, l / want)
    }
  const lv = X.length > 9 ? { cost: 1e9, over: [] } : levels(X, d, n),
    steep = lv.cost >= 1e6 ? 2 : 0,
    flat = X.some((c) => c.sine < 0.6) ? 1.5 : 0
  return { X, over: lv.over, bad: max(tight < 15.4 ? 1 + (15.4 - tight) / 4 : 0, close < 0.86 ? 1 + (0.86 - close) * 5 : 0, steep, flat) }
}
/** How much a track looks like the line that was drawn, 0 to 1: how much of the line has become road, and how much of the road was in the line. */
function likeness({ P, T, metres }, line) {
  const c = [0, 0],
    m = [0, 0]
  P.forEach((p, i) => {
    c[0] += p[0] / P.length
    c[1] += p[1] / P.length
    m[0] += T[i][0] / P.length
    m[1] += T[i][1] / P.length
  })
  const D = line.map((p) => [p[0] * metres - m[0] + c[0], p[1] * metres - m[1] + c[1]]),
    held = (A, B) => {
      let s = 0,
        k = 0
      for (let i = 0; i < A.length; i += 2) {
        let l = 1e9
        for (let j = 0; j < B.length; j++) l = min(l, far(A[i], B[j]))
        s += clamp((52 - l) / 34, 0, 1)
        k++
      }
      return s / k
    }
  return 0.45 * held(D, P) + 0.55 * held(P, D)
}

// ---- 7. three ways to make a road out of a line
/** Up one side of the line and down the other: an S stays an S. */
function both(line) {
  const n = line.length,
    w = clamp((17.5 * (2 * n + 6)) / LONG, 1.3, 3), // half the width of the letter, in steps
    F = soften(even(line, n), 3),
    side = (q) =>
      F.map((p, i) => {
        const a = F[max(0, i - 1)],
          b = F[min(n - 1, i + 1)],
          l = far(a, b) || 1
        return [p[0] + (q * w * (b[1] - a[1])) / l, p[1] - (q * w * (b[0] - a[0])) / l, 1, i]
      })
  return [...side(1), ...side(-1).reverse()]
}
/** The outline of the whole drawing, for scribbles that are more ink than paper. */
function skin(line) {
  const G = 96,
    B = box(line),
    pad = 0.12 * size(line),
    g = (size(line) + 2 * pad) / G,
    x0 = (B[0] + B[2]) / 2 - (G * g) / 2,
    y0 = (B[1] + B[3]) / 2 - (G * g) / 2,
    reach = max(g * 1.6, 0.05 * size(line)),
    full = new Uint8Array(G * G)
  for (let i = 1; i < line.length; i++)
    for (let t = 0; t < 1; t += 0.25) {
      const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
        y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t
      for (let b = max(0, floor((y - reach - y0) / g)); b < G && y0 + b * g < y + reach; b++)
        for (let a = max(0, floor((x - reach - x0) / g)); a < G && x0 + a * g < x + reach; a++)
          if (len(x0 + (a + 0.5) * g - x, y0 + (b + 0.5) * g - y) < reach) full[b * G + a] = 1
    }
  // walk round the edge with the ink on the right hand
  let at = full.indexOf(1),
    x = at % G,
    y = floor(at / G),
    dir = 0
  const start = [x, y],
    out = [],
    inked = (a, b) => a >= 0 && b >= 0 && a < G && b < G && full[b * G + a]
  for (let k = 0; k < G * G; k++) {
    out.push([x0 + x * g, y0 + y * g])
    // the corner (x, y) has a cell on each side of the way ahead
    const R = [
        [x, y],
        [x - 1, y],
        [x - 1, y - 1],
        [x, y - 1]
      ][dir],
      L = [
        [x, y - 1],
        [x, y],
        [x - 1, y],
        [x - 1, y - 1]
      ][dir]
    if (inked(...L)) dir = (dir + 3) % 4
    else if (!inked(...R)) {
      dir = (dir + 1) % 4
      out.pop()
      continue
    }
    x += [1, 0, -1, 0][dir]
    y += [0, 1, 0, -1][dir]
    if (x === start[0] && y === start[1]) break
  }
  return soften(even(out, max(60, round(measure(out, true) / 1)), true), 6, true)
}
/** How often a ring turns right round, all bends counted: 1 for a circle, about 3 for a star. */
function turns(Q) {
  const P = soften(even(Q, 160, true), 4, true)
  let s = 0
  P.forEach((b, i) => {
    const a = P[turn(i - 1, 160)],
      c = P[(i + 1) % 160]
    s += abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (far(a, b) * far(b, c) || 1)
  })
  return s / 6.283185
}
/** Settle a ring as well as it can be done: a short road if that is enough, a longer one if it needs the room, and if nothing helps, less of it. */
function best(ring, line) {
  const bridges = crossings(line).length // (of the line alone; more than these nobody asked for)
  let top = null
  for (let hard = 0; hard < STRICT.length; hard++) {
    const Q = prune(ring, hard),
      X = crossings(Q).length,
      least = clamp(SHORT + 40 + (turns(Q) - 1) * 125 + X * 60, SHORT + 40, LONG)
    for (const L of least < LONG - 160 ? [least, (least + LONG) / 2, LONG] : [LONG]) {
      const s = settle(Q, L),
        f = faults(s.P, s.d),
        like = likeness(s, line),
        score = like - f.bad * 0.6 - L / 40000 - hard * 0.03 + 0.015 * min(3, f.X.length) - 0.05 * max(0, f.X.length - bridges)
      if (!top || score > top.score) top = { ...s, ...f, like, score, Q, L }
      if (f.bad <= 1 && like > 0.9) return top
    }
    if (top.bad <= 1 && top.like > 0.72) break
  }
  return top
}
/**
 * The whole way from the steps of a recipe to a track. Returns { P: points in metres, evenly spread about six metres apart (x to the right, y down, as drawn), d: metres between them, X: crossings, over: which of the two is on top at each,
 * metres: length of a pencil step, first: the point where the pencil began, Q: the ring it was made from, in pencil steps, L: for settle(Q, L, { show }), to watch it happen }.
 */
export function plan(steps) {
  const line = walk(steps.length > 7 ? steps : circle()),
    back = home(line).map((p) => [p[0], p[1], 0.3, line.length]),
    whole = (far(line[0], line[line.length - 1]) < 1 ? line.slice(0, -1) : line).map((p, i) => [p[0], p[1], 1, i])
  let top = best([...whole, ...back], line)
  const more = (ring) => {
    const b = best(ring, line)
    if (b.score > top.score) top = b
  }
  if (back.length > line.length * 0.13 && line.length < 130) more(both(line))
  if (top.like < 0.82 || top.bad > 1) more(skin(line))
  if (top.bad > 1) more(even(rim(line), 60, true))
  top.first = 0 // the point where the pencil first touched the paper
  top.T.forEach((p, i) => {
    if (p[3] < top.T[top.first][3]) top.first = i
  })
  return top
}
/** The points a rubber band would touch. */
function rim(P) {
  const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turned = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    half = (L) => {
      const h = []
      for (const p of L) {
        while (h.length > 1 && turned(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
        h.push(p)
      }
      return h.slice(0, -1)
    }
  return [...half(S), ...half(S.reverse())]
}
