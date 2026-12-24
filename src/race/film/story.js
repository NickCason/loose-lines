import { clamp, lerp, smooth } from '../../core/math.js'
import { chapters, cutsBetween } from './bars.js'
import { Cameras } from './cameras.js'

/**
 * The story of a run in half a minute, laid out on its music.
 *
 *   open     the empty page; the town folds up, and the reader dives into it
 *   go       off we go, on the first hard beat
 *   away     and there it goes, if the music leaves time for a second look
 *   ...      what was good, in the order in which it happened, in shorter and shorter shots
 *   breath   the longest hold in the gold, with time nearly standing still
 *   run      the car makes for whatever comes next: one picture for every hit of the music
 *   peak     the biggest thing of all, on the hardest beat
 *   again    how it went on: out through the last wall, or down on the road again; or the same once more from somewhere else. If a great chain was cashed in, a crash is seen only once, and then a street turns from paper to paint within a second
 *   last     the finish
 *   rise     up, until the whole page can be seen
 *   card     the finished drawing
 *
 * telling(F, info, aspect) works it out bit by bit (a generator, for there are hundreds of places to look from); tell() all at once. The story is { secs, from, bar, beat, chapters, shots }. A shot is
 *   { a, b            from and to, in seconds of the film
 *     kind, m         what it is there for, and the moment (see ../moments.js)
 *     T, H            second T of the run is shown at second H of the film: the blow, on a beat
 *     pace            [[seconds after H, speed], ...], straight lines in between: how fast time goes by
 *     when(f)         second of the run at second f of the film
 *     speed(f)
 *     name, put       the camera, see ./cameras.js
 *     ink             0 to 1: impact frames at H }
 * Everything follows from the run and the music, so the same run always makes the same film, and any second of it can be drawn by itself.
 */
export function tell(F, info, aspect) {
  const G = telling(F, info, aspect)
  for (;;) {
    const { done, value } = G.next()
    if (done) return value
  }
}
export function* telling(F, info, aspect) {
  const C = chapters(info),
    K = new Cameras(F, aspect),
    M = F.marks
      .filter((m) => WORTH[m.what])
      .map((m) => ({ ...m, v: WORTH[m.what](m) * (m.what === 'flood' ? 1 : 0.8 + 0.35 * painted(F, m.t)) }))
      .filter((m) => m.v > 0),
    end = F.marks.find((m) => m.what === 'finish'),
    shots = [],
    used = []
  const free = (a, b) => used.every(([c, d]) => b <= c || a >= d),
    take = (a, b) => used.push([a, b])
  const make = (o) => {
      const s = { ink: 0, pace: [[0, 1]], H: o.a, name: '', ...o }
      timing(s)
      return s
    },
    add = (o) => shots.push(make(o)),
    /** The best of a list of moments: what it is worth, times how well it can be seen. A crash behind a wall is no good to anybody. shot(m): the shot it would be. Only the `most` first ones are looked at. */
    pickOf = function* (list, value, shot, most) {
      const L = list
        .map((m) => ({ m, v: value(m) }))
        .sort((p, q) => q.v - p.v)
        .slice(0, most)
      let top = null
      for (const { m, v } of L) {
        if (top && v < top.v) break
        const s = shot(m),
          seen = ((m.seen ||= {})[s.kind] ??= choices(K, make(s), NEVER)[0].q),
          w = v * (0.15 + 0.85 * clamp(seen))
        if (!top || w > top.v) top = { m, v: w }
        yield
      }
      return top?.m || null
    }
  // ---- the two that hold it all together are chosen first
  const late = (m) => m.v * (0.9 + (0.2 * m.t) / Math.max(1, F.to)),
    clearOfEnds = (m) => m.t > F.from + 1.5 && m.t < (end ? end.t - 0.8 : F.to - 4),
    blow = (m) => peaks(K, C, m)[0],
    peak =
      (yield* pickOf(
        M.filter((m) => BIG.has(m.what) && clearOfEnds(m)),
        late,
        blow,
        8
      )) ||
      (yield* pickOf(M.filter(clearOfEnds), late, blow, 6)) ||
      quiet(F, free)
  take(peak.t - (C.peak - C.run[0]) - 0.2, peak.t + 2.5)
  const parts = peaks(K, C, peak),
    // what flies has to come down again. Of anything else the best has been seen, and a chain is often cashed in just after it
    least = /jump|plane|giant|flood/.test(peak.what) ? 1e9 : parts[1].T === peak.t ? 2.6 : 3.8,
    best = yield* pickOf(
      M.filter((m) => m.what === 'flood' && m.v > least && clearOfEnds(m)),
      (m) => m.v,
      (m) => ran(C, m),
      4
    ),
    river = best?.seen.flood > 0.5 ? best : null // with a house in front of it, it is no use
  if (river) {
    parts[1] = ran(C, river)
    take(river.t - 0.3, river.t + 1.4)
  }
  const still = (m) => ({
      a: C.breath,
      b: C.run[0],
      kind: 'breath',
      m,
      T: m.t + (m.len || 1) * 0.5,
      H: (C.breath + C.run[0]) / 2,
      pace: [[0, 0.27]]
    }),
    breath =
      (yield* pickOf(
        M.filter((m) => (m.what === 'gold' || m.what === 'slide') && free(m.t, m.t + m.len)),
        // nothing flies about: time stands still, and so would whatever is in front of the car
        (m) => (m.what === 'gold' ? 3 + m.len : m.len) * (K.clouds.some((q) => Math.abs(q.t - still(m).T) < 0.9) ? 0.4 : 1),
        still,
        5
      )) || quiet(F, free)
  {
    const mid = still(breath).T
    take(mid - 0.6, mid + 0.6)
  }
  take(end ? end.t - 1.6 : F.to - 3, F.to + 1)
  take(F.from, F.from + 2.2)

  add({ a: 0, b: C.drop, kind: 'open', T: F.from, pace: [[0, 0]], name: 'open' })
  // ---- the rising action
  const cuts = cutsBetween(C, C.drop, C.breath, { most: 14 }),
    n = cuts.length - 2,
    list = []
  {
    const left = M.filter((m) => m !== peak && m !== breath && m !== river),
      count = { flood: river ? 1 : 0, [peak.what]: 1 }
    while (list.length < n) {
      const long = (C.breath - cuts[1]) / n,
        m =
          (yield* pickOf(
            left.filter((m) => !list.includes(m) && free(m.t - 0.5, m.t + 0.7)),
            (m) => m.v * (m.what === 'smash' ? 0.62 : 0.4) ** (count[m.what] || 0), // one of each is worth more than two of the same
            (m) => ({ a: 0, b: long, kind: m.what, m, ...beats(m, 0, long, C.beat) }),
            9
          )) || quiet(F, free)
      list.push(m)
      count[m.what] = (count[m.what] || 0) + 1
      take(m.t - 0.6, m.t + Math.min(1.4, m.len || 0.8))
    }
    list.sort((a, b) => a.t - b.t)
    // a street needs its time to turn from white to paint: if its place is too short, it gets the longest one
    const long = list.map((_, i) => cuts[i + 2] - cuts[i + 1]),
      at = list.findIndex((m) => m.what === 'flood'),
      best = long.indexOf(Math.max(...long))
    if (at >= 0 && long[at] < 1.1 && long[best] > 1.1) [list[at], list[best]] = [list[best], list[at]]
  }
  {
    const [a, b] = cuts,
      half = b - a > 1.7 ? a + Math.round((b - a) / 2 / C.beat) * C.beat : b
    add({ a, b: half, kind: 'go', T: F.from, pace: [[0, 1]] })
    if (half < b) add({ a: half, b, kind: 'away', T: F.from + half - a, pace: [[0, 1]] })
  }
  list.forEach((m, i) => {
    const a = cuts[i + 1],
      b = cuts[i + 2],
      long = b - a
    add({ a, b, kind: m.what, m, ...beats(m, a, long, C.beat) })
  })

  // ---- the breath, the run-up, the peak
  add(still(breath))
  C.run.forEach((a, i) => add({ a, b: C.run[i + 1] ?? C.peak, kind: 'run', m: peak, T: peak.t, H: C.peak, pace: [[0, 1]] }))
  for (const s of parts) add(s)

  // ---- the end
  const over = end ? end.t : F.to - 1.2,
    line = C.last + (C.rise - C.last > 1.5 ? C.beat * 2 : C.beat)
  add({
    a: C.last,
    b: C.rise,
    kind: 'last',
    m: end,
    T: over,
    H: line,
    pace: [
      [0, 1.1],
      [0.05, 0.42]
    ]
  })
  add({ a: C.rise, b: C.card, kind: 'rise', T: Math.min(F.to, over + 0.9), pace: [[0, 0.7]], name: 'rise' })
  add({ a: C.card, b: C.end, kind: 'card', T: Math.min(F.to, over + 0.9 + (C.card - C.rise) * 0.7), pace: [[0, 0]], name: 'card' })

  const seen = new Map()
  let last = null
  for (const s of shots) {
    if (s.name) continue
    const [c] = choices(K, s, seen, last)
    s.name = c.name
    s.put = c.put
    s.camera = K
    seen.set(c.name, (seen.get(c.name) || 0) + 1)
    last = s
    yield
  }
  return { secs: C.end, from: C.from, bar: C.bar, beat: C.beat, chapters: C, shots, cameras: K }
}
const NEVER = new Map(),
  /** How far behind the car a crane stands, and how high. In a wide picture there is little room between top and bottom. */
  CRANE = {
    tall: [
      [12, 14],
      [16, 20],
      [22, 11],
      [26, 30]
    ],
    wide: [
      [18, 7],
      [24, 11],
      [30, 17],
      [40, 26]
    ]
  }

/** How much colour there is round the car at second t of the run, 0 to 1: it looks at a few places where there may have been a slide before. */
function painted(F, t) {
  const p = F.T.point(t, {})
  return AROUND.reduce((n, [dx, dz]) => n + F.T.coloured(p.x + dx, p.z + dz, F.T.t0 + t - 0.5), 0) / AROUND.length
}
const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.sin(i * 0.785) * (i % 2 ? 14 : 7), Math.cos(i * 0.785) * (i % 2 ? 14 : 7)])
/** How much each kind of moment is worth in a film, and which of them can be its peak. */
const WORTH = {
    smash: (m) => 2 + Math.min(4.6, m.size * 0.13 + m.hard * 2.2),
    giant: (m) => (m.x === undefined ? 0 : 1 + m.w), // that it wakes is worth nothing yet: there has to be something to see
    plane: (m) => 4 + Math.min(1.4, m.len * 0.25),
    jump: (m) => 1 + m.len * 1.7 + Math.min(1.8, m.high * 0.35),
    figure: () => 4.4,
    tool: (m) => 0.6 + m.w,
    pass: (m) => 0.6 + m.w * 0.8,
    gold: (m) => 1 + Math.min(4, m.len * 0.7),
    person: () => 2.1,
    slide: (m) => 0.7 + Math.min(2, m.len * 0.3) + m.peak * 0.6,
    flood: (m) => 1.2 + 4.5 * clamp(m.far / 190),
    nib: () => 2.2
  },
  BIG = new Set(['smash', 'giant', 'plane', 'jump', 'figure', 'flood'])

/** The peak: the blow, and how it went on. */
function peaks(K, C, m) {
  const first = Math.round((C.last - C.peak) / C.bar / 2) * C.bar || (C.last - C.peak) / 2,
    slow = m.what === 'jump' || m.what === 'plane' ? 0.45 : 0.3,
    lead = C.beat < 0.4 ? C.beat * 2 : C.beat,
    then = second(K, m)
  if (m.what === 'flood')
    return [
      { ...ran(C, m, C.peak, C.peak + first), kind: 'peak' },
      { ...ran(C, m, C.peak + first), kind: 'again', m: { ...m, of: m } }
    ]
  return [
    {
      a: C.peak,
      b: C.peak + first,
      kind: 'peak',
      m,
      T: m.t,
      ink: 1,
      pace: [
        [0, slow],
        [first * 0.7, slow],
        [first, slow * 1.6]
      ]
    },
    {
      a: C.peak + first,
      b: C.last,
      kind: 'again',
      m: { ...m, ...then, of: m },
      T: then.t,
      H: C.peak + first + lead,
      pace: [
        [0, 0.8],
        [0.02, 0.4],
        [lead, 0.5],
        [lead * 2, 1.05]
      ]
    }
  ]
}
/** A street that turns from paper to paint: a moment of white, and on the next beat it comes. */
function ran(C, m, a = C.peak + (Math.round((C.last - C.peak) / C.bar / 2) * C.bar || (C.last - C.peak) / 2), b = C.last) {
  return { a, b, kind: 'flood', m, ...beats(m, a, b - a, C.beat) }
}
/** Whatever takes a while has a second blow: { t, x, y, z } where it is a thing. */
function second(K, m) {
  if (m.what === 'jump') return { t: m.t + m.len }
  if (m.what === 'plane') return { t: m.down }
  if (m.what === 'smash') {
    const z = K.broken(m.t, m.t + m.len + 0.1, 99).reduce((a, b) => (!a || b.t > a.t ? b : a), null)
    if (z && z.t > m.t + 0.7) return z
  }
  return { t: m.t }
}
/** Nothing happened there, but it looks good: a stretch where the car goes fast or sideways, and that nobody has used yet. */
function quiet(F, free) {
  const T = F.T
  let m = null
  for (let n = T.first + 30; n < T.n - 45; n += 12) {
    const t = n / T.rate
    if (!free(t - 0.6, t + 1.2)) continue
    const q = T.read(n + 8),
      v = (q.cut ? 0 : 1) * (q.speed / 40 + Math.abs(q.beta) * 1.6 + (q.boost > 0.4 ? 0.5 : 0))
    if (!m || v > m.v) m = { t, what: 'drive', text: '', w: 0.5, v, len: 1.4 }
  }
  return m || { t: (F.from + F.to) / 2, what: 'drive', text: '', w: 0, v: 0, len: 1 }
}

/** Where in its shot the blow of a moment falls, and how fast time goes by round it. */
function beats(m, a, long, beat) {
  const on = (share) => a + Math.max(1, Math.round((long * share) / beat)) * beat
  if (/smash|person|tool|giant|nib/.test(m.what)) {
    if (long < beat * 2.5) return { T: m.t, H: a + beat * 0.5, pace: [[0, 0.8]] }
    return {
      T: m.t,
      H: on(0.4),
      ink: m.what === 'smash' && m.size > 9 ? 0.6 : 0,
      pace: [
        [0, 1.15],
        [0.01, m.what === 'nib' ? 0.8 : 0.4],
        [0.35, 0.45],
        [0.7, 1]
      ]
    }
  }
  if (m.what === 'jump')
    return long < beat * 2.5
      ? { T: m.t + m.len * 0.4, H: a + long / 2, pace: [[0, 0.7]] }
      : {
          T: m.t,
          H: on(0.25),
          pace: [
            [0, 1.2],
            [0.08, 0.5],
            [m.len * 1.4, 0.6],
            [m.len * 1.4 + 0.25, 1]
          ]
        }
  // the folding takes half a second, and that is what one wants to see
  if (m.what === 'plane') return { T: m.t + 0.25, H: a + Math.min(beat, long * 0.4), pace: [[0, 0.75]] }
  if (m.what === 'pass') return { T: m.t, H: on(0.55), pace: [[0, 1.1]] }
  // it is as quick as it is, but the whole of it has to fit
  if (m.what === 'flood') {
    const lead = long < 1.1 ? 0 : long < 1.5 ? beat / 2 : beat < 0.4 ? beat * 2 : beat
    return { T: m.t, H: a + lead, pace: [[0, clamp(m.len / (long - lead), 0.65, 1.4)]] }
  }
  // something that lasts: the middle of it
  const from = m.t + Math.max(0.1, ((m.len || 1) - long) / 2)
  return { T: from, H: a, pace: [[0, 1.1]] }
}

/** Work out second of the run and speed for the whole shot, 240 times a second. */
function timing(s) {
  const N = Math.ceil((s.b - s.a) * 240) + 2,
    v = new Float32Array(N),
    t = new Float64Array(N),
    P = s.pace,
    speed = (f) => {
      const x = f - s.H
      if (x <= P[0][0]) return P[0][1]
      for (let i = 1; i < P.length; i++) if (x < P[i][0]) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]))
      return P[P.length - 1][1]
    },
    at = clamp(Math.round((s.H - s.a) * 240), 0, N - 1)
  for (let i = 0; i < N; i++) v[i] = speed(s.a + i / 240)
  t[at] = s.T
  for (let i = at + 1; i < N; i++) t[i] = t[i - 1] + (v[i] + v[i - 1]) / 480
  for (let i = at - 1; i >= 0; i--) t[i] = t[i + 1] - (v[i] + v[i + 1]) / 480
  // the run-up belongs to a blow that comes after the shot
  if (s.H > s.b) for (let i = 0; i < N; i++) t[i] = s.T - (s.H - s.a - i / 240) * v[i]
  const read = (a, f) => {
    const x = clamp((f - s.a) * 240, 0, N - 1.001),
      i = Math.floor(x)
    return a[i] + (a[i + 1] - a[i]) * (x - i)
  }
  s.when = (f) => read(t, f)
  s.speed = (f) => read(v, f)
}

/** Every camera that would do for a shot, best first: [{ name, put, q, s }]. q: how well it sees; s: that, and how well it suits. used: how often each was there already; last: the shot before. */
export function choices(K, s, used, last = null) {
  const c = new Crew(K, s, used, last),
    way = WAYS[`${s.kind} ${s.m?.what}`] || WAYS[s.kind] || WAYS.drive
  way(c)
  const L = c.list.sort((a, b) => b.s - a.s)
  let best = null
  // the first ones have to prove it, until nobody who comes later can be better
  for (const o of L.slice(0, 14)) {
    if (best && best.s >= o.s) break
    const p = K.proof(o.put, c.when, o.also)
    o.q *= p
    // seeing the car half of the time is not half as good, but no good
    o.s += (p - 1) * 0.9 - Math.max(0, 0.65 - o.q) * 0.9
    if (!best || o.s > best.s) best = o
  }
  // whoever drives along behind it sees it wherever it goes
  if (!best || best.q < 0.2) return [{ name: 'chase', put: K.chase(), q: 0.2, s: 0 }]
  return [best, ...L.filter((o) => o !== best)]
}

/** Which cameras are worth a try, for each kind of shot. The number is what each is worth beyond how well it sees. */
const WAYS = {
  go(c) {
    c.tyre(0.4)
    c.front()
    c.heels(-0.1)
    c.ride()
  },
  away(c) {
    c.front(0.3)
    c.spots('spot', 0.2, { front: 1 })
    c.heels(0.15)
    c.ride()
  },
  breath(c) {
    c.round(0.3)
    c.flank()
    c.ride(-0.3)
  },
  // nearer and nearer; and at last, over its shoulder, what it makes for
  run(c) {
    if (c.s.b > c.s.H - 0.05) {
      c.ride(0.4)
      c.heels(0.35)
      return
    }
    c.tyre(0.2)
    c.above(0.12)
    c.front(0.12, { ahead: 5.2 * c.big, wide: 0.8 })
    c.heels(0.05)
    c.flank()
  },
  smash(c) {
    const show = c.walls()
    if (show) {
      c.spots('spot', 0.3, { front: 0.3, after: true, show, far: c.row }, c.K.tall ? 0.4 : 0.24)
      c.track(0.3, show)
    } else {
      c.poor = 0.7 // a crash of which there is nothing to see
      c.spots('spot', 0.35, { front: 1, after: true })
    }
    c.front()
    c.ride(-0.1)
  },
  again(c) {
    const show = c.walls()
    c.spots('far', 0.3, { front: 1, after: true, show, far: c.row }, c.K.tall ? 0.46 : 0.28)
    if (show) c.track(0.1, show)
    c.air(0.1)
    c.ride()
  },
  giant(c) {
    c.both(0.4, 8 * c.big, 1.5)
    c.ride(0, c.giant())
  },
  'again giant'(c) {
    c.both(0.4, 14 * c.big, 4)
    c.air(0.1, c.giant())
    c.ride(0, c.giant())
  },
  jump(c) {
    c.spots('spot', 0.32, { low: true, front: 0.7 })
    c.front(0.02, { up: 0.35 })
    c.flank(0.1)
  },
  'again jump'(c) {
    c.spots('far', 0.32, { low: true, front: 1 })
    c.front(0.1, { up: 0.35 })
    c.ride()
  },
  plane(c) {
    c.ride(0.25)
    c.front(0.15, { ahead: 8 * c.big, up: 1.2 })
    c.flank()
    c.air()
  },
  figure(c) {
    c.above(0.4)
    c.air(0.2)
    c.spots('spot', 0.1)
  },
  pass(c) {
    c.above(0.2)
    c.air(0.12)
    c.front()
    c.ride()
    c.spots('spot', 0.1)
  },
  tool(c) {
    c.ride(0.3)
    c.air(0.12)
    c.spots('spot', 0.1)
  },
  flood(c) {
    c.crane(0.3)
    c.map(0.25)
    c.meet(0.1)
  },
  person(c) {
    c.spots('spot', 0.2, { front: 1 })
    c.front()
    c.ride()
  },
  last(c) {
    c.spots('spot', 0.35, { front: 1 })
    c.front()
    c.ride()
  },
  drive(c) {
    c.above(0.16)
    c.tyre(0.14)
    c.flank(0.05)
    c.front(0.08)
    c.heels(0.05)
    c.spots('spot', 0.12)
    c.air()
    c.ride(-0.1)
  }
}
WAYS.nib = WAYS.person
WAYS['peak smash'] = WAYS.smash
WAYS['peak giant'] = WAYS.giant
WAYS['peak jump'] = WAYS.jump
WAYS['peak plane'] = WAYS.plane
WAYS['peak figure'] = WAYS['again figure'] = WAYS.figure
WAYS['peak flood'] = WAYS['again flood'] = WAYS.flood

/** Sets up one camera after the other for shot s, and keeps those that see enough, in list. */
class Crew {
  constructor(K, s, used, last) {
    const F = K.F,
      long = s.b - s.a,
      fit = (t) => clamp(t, F.from, F.to)
    this.K = K
    this.s = s
    this.used = used
    this.last = last?.name
    this.list = []
    this.poor = 1
    this.when = (k) => s.when(s.a + long * k)
    const mid = fit((this.when(0) + this.when(1)) / 2)
    this.T = clamp(s.T, this.when(0), this.when(1))
    this.way = K.soft(s.kind === 'breath' ? mid : fit(this.T)).a // the way the car goes
    this.out = (K.view(mid).beta || 0) >= 0 ? -1 : 1 // the side it slides towards
    this.big = K.tall ? 1.2 : 1 // a tall picture is a narrow one: a step back
    this.row = K.tall ? [9, 13, 18] : [8, 12, 17]
    // the same thing once more has to be seen from another side
    this.twice = last?.put && last.m && (last.m === s.m || last.m === s.m?.of) ? clamp(this.T, last.when(last.a), last.when(last.b)) : null
    this.side = this.twice === null ? null : this._side(K._set(last.put, this.twice, 0.5), K.C.fov)
  }
  /** From which side somebody at p sees the car at that second, and how large: a direction, and a number that is twice as large if the car is. */
  _side(p, fov) {
    const v = this.K.at(this.twice, {}),
      far = Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) || 1
    return [(p.x - v.x) / far, (p.y - v.y) / far, (p.z - v.z) / far, fov ? 1 / far / Math.tan(fov / 114.59) : 0]
  }
  /** Two shots of the same thing in a row look like a hiccup if they are from nearly the same side, unless one is far larger. 1: the very same, 0: well apart. */
  _alike(p, fov) {
    const a = this._side(p, fov),
      b = this.side,
      larger = a[3] ? Math.abs(Math.log(a[3] / b[3])) : 0
    return smooth(1, 0.5, Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1))) * smooth(1, 0.5, larger)
  }
  see(name, put, bias = 0, o = {}) {
    const q = this.K.rate(put, this.when, o) * this.poor,
      tired = /spot|far/.test(name) ? 0.3 : 1 // for a tripod is somewhere else every time
    if (q > 0)
      this.list.push({
        name,
        put,
        q,
        also: o.also,
        s:
          q +
          bias -
          tired * (Math.min(0.4, 0.13 * (this.used.get(name) || 0)) + (this.last === name ? 0.4 : 0)) -
          (this.side ? 0.8 * this._alike(this.K._set(put, this.twice, 0.5), this.K.C.fov) : 0)
      })
  }
  /** What breaks in this shot, if it is worth seeing. */
  walls() {
    const B = this.K.broken(this.T - 0.05, this.when(1))
    return B.reduce((a, b) => a + b.w, 0) > 14 ? B : null
  }
  /** Beside the road. share: how much of the width the car fills. */
  spots(name, bias, o = {}, share = this.K.tall ? 0.56 : 0.34) {
    const L = this.K.spots(this.when, this.T, o)
    if (this.side) {
      for (const q of L) q.s -= 2 * this._alike(q)
      L.sort((a, b) => b.s - a.s)
    }
    for (const q of L.slice(0, 5))
      this.see(name, this.K.tripod(q, share, this.T), bias + (q.s - 1) * 0.3, {
        must: o.show ? 0.42 : o.after ? 0.55 : 0.7,
        size: share,
        show: o.show
      })
  }
  /** In front of it, looking back. */
  front(bias = 0.02, o = {}) {
    for (const side of [this.out * 2.3, -this.out * 1.7, 0.5])
      this.see('front', this.K.along({ ahead: 6.4 * this.big, side, up: 0.62, wide: 0.72, push: 0.9, ...o }), bias)
  }
  flank(bias = 0) {
    for (const side of [this.out, -this.out])
      this.see('side', this.K.along({ ahead: 1.6, side: side * 5.6 * this.big, up: 0.7, wide: 0.78, push: 0.5 }), bias)
  }
  /** Along the other side of the street. */
  track(bias, show) {
    for (const side of [9, -9, 13, -13])
      for (const ahead of [2, 7])
        this.see('track', this.K.along({ ahead, side, up: 1.7, wide: 0.8, push: 1 }), bias, {
          must: 0.35,
          size: this.K.tall ? 0.42 : 0.26,
          show
        })
  }
  above(bias = 0) {
    const { K, way } = this
    this.see('top', K.top({ up: K.tall ? 13.5 : K.aspect < 1.3 ? 15 : 20, way, wide: 0.85, sink: 0.12 }), bias, {
      size: K.tall ? 0.36 : 0.24
    })
  }
  ride(bias = 0, also) {
    this.see('chase', this.K.chase(), bias, { size: this.K.tall ? 0.5 : 0.3, must: 0.5, also })
  }
  /** On its heels, as low as the bumper. */
  heels(bias = 0) {
    for (const side of [1.5, -1.5])
      this.see('heels', this.K.along({ ahead: -5.8 * this.big, side, up: 0.5, wide: 0.86, push: 0.7 }), bias, {
        size: this.K.tall ? 0.42 : 0.28,
        must: 0.6
      })
  }
  /** Right beside a wheel. */
  tyre(bias = 0) {
    const size = this.K.tall ? 1.3 : 0.8
    for (const side of [this.out, -this.out]) {
      const less = side === this.out ? 0 : 0.06
      this.see('wheel', this.K.wheel(true, side), bias - less, { size, must: 0.6, close: true })
      this.see('nose', this.K.wheel(false, side), bias - less - 0.03, { size, must: 0.6, close: true })
    }
  }
  air(bias = 0, also) {
    this.see('heli', this.K.heli(), bias, { size: this.K.tall ? 0.24 : 0.16, also })
  }
  /** Round it, while time nearly stands still. */
  round(bias) {
    const { K, way } = this
    for (const from of [0.5, -0.5, 1.2, -1.2, 2.2, -2.2])
      for (const turn of [1.15, -1.15])
        for (const up of [0.55, 1.5])
          this.see(
            'round',
            K.round({ from: way + from, turn, far: K.tall ? 6.8 : 6.2, up, wide: K.tall ? 0.72 : 1 }),
            bias + 0.12 * smooth(1.6, 0.4, Math.abs(from + turn / 2)) - up * 0.03,
            { must: 0.8, size: K.tall ? 0.7 : 0.42 }
          )
  }
  /** What a camera has to see of a street that turns from paper to paint, and the way it runs. */
  _river() {
    const { path } = this.s.m,
      c = this.K.at(this.s.T, {}),
      [, x, , z] = path[Math.min(path.length - 1, 3)]
    return {
      way: Math.atan2(x - c.x, z - c.z),
      see: {
        size: this.K.tall ? 0.13 : 0.08,
        must: 0.4,
        flood: this.s.m,
        also: path
          .filter((p) => p[4] > 0.4)
          .slice(0, 4)
          .map(([, x, y, z]) => [x, y + 1.5, z])
      }
    }
  }
  crane(bias) {
    const { way, see } = this._river()
    for (const [back, up] of this.K.tall ? CRANE.tall : CRANE.wide)
      for (const side of [0, 5, -5]) this.see('crane', this.K.crane(this.s.T, way, { back, up, side }), bias, see)
  }
  /** From the other end of the street. */
  meet(bias) {
    const { see } = this._river(),
      { path } = this.s.m,
      c = this.K.at(this.s.T, {})
    path.forEach(([, x, y, z], i) => {
      const [, a, , b] = path[Math.max(0, i - 1)],
        far = Math.hypot(x - c.x, z - c.z),
        l = Math.hypot(x - a, z - b) || 1
      if (far < 50 || far > 130) return
      for (const side of [3.5, -3.5])
        for (const up of [1.6, 5])
          this.see('meet', this.K.meet({ x: x + ((z - b) / l) * side, y, z: z - ((x - a) / l) * side }, { up }), bias, see)
    })
  }
  map(bias) {
    const { way, see } = this._river()
    for (const up of [75, 105]) this.see('map', this.K.map(this.s.T, way, { up }), bias, { ...see, size: 0.06 })
  }
  /** The giant, and the car in front of it. */
  both(bias, far, up) {
    const { x, y, z } = this.s.m
    if (x === undefined) return
    for (const side of [0.35, -0.35, 0.7, -0.7, 0])
      this.see('both', this.K.both({ x, y, z, h: 16 }, { far, up, side }), bias, {
        must: 0.6,
        size: this.K.tall ? 0.4 : 0.2,
        also: this.giant()
      })
  }
  /** Three places on it that should be seen as well. */
  giant() {
    const { x, y, z } = this.s.m
    return x === undefined ? [] : [3, 7, 11].map((h) => [x, y + h, z])
  }
}
