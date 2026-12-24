// What moves by the clock in The Margins. Each is a pure function of the time t and of since, the seconds since something set it off (-1: nothing has).
import { clamp, lerp, smooth, TAU } from '../../core/math.js'
import { swell } from './land.js'
import { textura } from './script.js'
const { sin, cos, abs, exp, PI, floor, max, min, hypot, atan2 } = Math
const mod = (x, m) => ((x % m) + m) % m,
  GONE = -400
/** A spring that is let go at 0 and settles at 1. */
export const boing = (s, w = 9, d = 4) => (s <= 0 ? 0 : 1 - exp(-s * d) * cos(s * w))
/** One hop of height h between times a and b. */
const hop = (s, a, b, h) => {
  const t = (s - a) / (b - a)
  return t <= 0 || t >= 1 ? 0 : 4 * h * t * (1 - t)
}

// ---- turning about any axis, written as the engine wants it: yaw, pitch, roll
const quat = ([x, y, z], a) => {
    const s = sin(a / 2)
    return [x * s, y * s, z * s, cos(a / 2)]
  },
  mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ],
  set = (o, [x, y, z, w]) => {
    o.pitch = Math.asin(clamp(2 * (w * x - y * z), -1, 1))
    o.yaw = atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
    o.roll = atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
  },
  about = (o, n, a) => set(o, quat(n, a)),
  UP = [0, 1, 0]

// ---- the hand. text: what it writes, k: metres to a nib, u0 v0: where the line begins, dir: where the arm goes, as [u, v]
export const HAND = { text: 'festina lente', k: 0.72, u0: 30, v0: -44, dir: [0.955, -0.297] }
const LINE = textura(HAND.text),
  /** Seconds to a letter, and to the whole round: writing, reading it over, scraping it off. */
  LETTER = 1.05,
  WROTE = LINE.letters.length * LETTER,
  ROUND = WROTE + 7
/** Where the nib is, u seconds into a round: metres to the right of the start, up the page, above it. */
const nibAt = (u) => {
  const n = LINE.letters.length,
    end = LINE.width * HAND.k
  if (u >= WROTE) {
    const q = u - WROTE
    return [end * (1 - smooth(1.5, 6, q)), 1.5 * sin(q * 2) * smooth(0, 1, q), 9 * smooth(0, 1.2, q) * (1 - smooth(5.6, 7, q))]
  }
  const i = min(n - 1, floor(u / LETTER)),
    f = u / LETTER - i,
    l = LINE.letters[i]
  if (!l.strokes.length) return [(l.x + l.w * f) * HAND.k, 0, 1.6 * sin(f * PI)]
  // along the strokes of the letter, lifting in between
  const S = l.strokes,
    q = clamp((f - 0.08) / 0.84) * S.length,
    j = min(S.length - 1, floor(q)),
    P = S[j],
    r = clamp((q - j - 0.12) / 0.8) * (P.length - 1),
    a = min(P.length - 2, floor(r)),
    m = r - a,
    lift = q - j < 0.12 ? 1 - (q - j) / 0.12 : q - j > 0.92 ? (q - j - 0.92) / 0.08 : 0
  return [lerp(P[a][0], P[a + 1][0], m) * HAND.k, lerp(P[a][1], P[a + 1][1], m) * HAND.k, 1.3 * lift]
}

// ---- the War Snail: from its bed beside the start, across the text, round the last corner the wrong way and up the road. Points as the reader sees them.
export const BED = [-38, -62],
  STATION = [-152, -51]
const WALK = [BED, [-56, -51], [-88, -43], [-116, -47], [-137, -63], [-149, -70], [-152, -62], STATION],
  RISE = 1.1, // seconds until it stands
  THERE = 19, // seconds until it has arrived
  HOME = 124, // when it has had enough
  BACK = 142,
  DEEP = 15.5 // how much of it lies under the hill
/** [x, z, heading, metres], a metre apart. */
export const TRAIL = (() => {
  const P = [],
    n = WALK.length,
    p = (i) => WALK[clamp(i, 0, n - 1)]
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < 24; k++) {
      const t = k / 24,
        [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)],
        f = (j) =>
          0.5 *
          (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      P.push([-f(0), f(1)])
    }
  P.push([-STATION[0], STATION[1]])
  const o = []
  let left = 0
  for (let i = 1; i < P.length; i++) {
    const l = hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])
    for (let q = left; q < l; q += 1) o.push([lerp(P[i - 1][0], P[i][0], q / l), lerp(P[i - 1][1], P[i][1], q / l)])
    left = mod(left - l, 1)
  }
  // an animal forty metres long looks where it is going: the heading is that of the next twenty metres
  return o.map((q, i) => {
    const a = o[max(0, i - 9)],
      b = o[min(o.length - 1, i + 9)],
      h = i > o.length - 14 ? 0 : i < 3 ? atan2(o[12][0] - o[0][0], o[12][1] - o[0][1]) : atan2(b[0] - a[0], b[1] - a[1])
    return [q[0], q[1], h]
  })
})()
export const HEADING = TRAIL[0][2]
{
  // no jumps in the heading: smooth it, and let it end straight up the road
  const H = TRAIL.map((q) => q[2])
  for (let k = 0; k < 3; k++)
    for (let i = 1; i < H.length - 1; i++) {
      let s = 0,
        n = 0
      for (let j = max(0, i - 8); j <= min(H.length - 1, i + 8); j++) {
        s += H[j]
        n++
      }
      TRAIL[i][2] = s / n
    }
  TRAIL[0][2] = HEADING
}
const LONG = TRAIL.length - 1
/** Metres it has come at `since`. It goes in long pulls, as snails do. */
const crept = (s) => {
  const go = (a, b, q) => {
    const t = clamp((q - a) / (b - a))
    return t - (0.6 * sin(t * TAU * 9)) / (TAU * 9)
  }
  return LONG * (s < HOME ? go(RISE, THERE, s) : 1 - go(HOME, BACK, s))
}
/** When does its middle pass metre m of the trail? */
export const passes = (m) => RISE + ((THERE - RISE) * m) / LONG
/** Where it is and how far it has risen: [x, z, heading, height, awake 0..1]. It is drawn asleep, most of it under the ground. */
const warAt = (s) => {
  if (s < 0) return [TRAIL[0][0], TRAIL[0][1], HEADING, 0, 0]
  const bed = swell(-BED[0])
  const q = crept(s),
    i = min(LONG - 1, floor(q)),
    f = q - i,
    a = TRAIL[i],
    b = TRAIL[i + 1] || a,
    up = s < HOME ? boing(s - 0.12, 5.2, 3.6) : 1 - smooth(BACK, BACK + 2, s)
  const x = lerp(a[0], b[0], f)
  return [x, lerp(a[1], b[1], f), lerp(a[2], b[2], f), DEEP * up + swell(abs(x)) - bed, up]
}
/** What throws a shadow, as it stands: body, shell, neck, head, castle. [x, y, z, radius], its nose toward +z. The last number: how far it is drawn in while it sleeps. */
const DARK = [
  [0, 5, 10, 11.5],
  [0, 6, -3, 13.5],
  [0, 4, -14, 11.5],
  [0, 17, -2, 12.5],
  [0, 25, -2, 9.5],
  [0, 19, 15, 6.5, 20],
  [0, 23.5, 23, 7, 20],
  [0, 36, -3, 5]
]
/** Its shadow on the page: a circle for every big piece, pushed away from the sun by how high that piece is. What lies under the ground throws none. */
const shade = (s, M) => {
  const G = M?.page?.u?.uGiant?.value,
    sun = M?.page?.u?.uSun?.value
  if (!G || !sun) return
  const [x, z, h, , up] = warAt(s)
  DARK.forEach(([a, y, b, r, shy = 0], i) => {
    const high = (y - (DEEP + shy) * (1 - up)) / sun.y
    G[i].set(x + a * cos(h) + b * sin(h) - sun.x * high, z + b * cos(h) - a * sin(h) - sun.z * high, high > 0 ? r : -1e3)
  })
}
/**
 * Put a part of the snail in its place. j: where its joint is, as an offset from the middle of the snail when it lies in bed; n, a: a turn of its own about an axis; y: a lift of its own; look: how far it turns its face, in radians.
 * hub, by: the joint sits on another part, which has turned by so much about a joint of its own (horns on a head).
 */
const ride = (o, s, j, n, a, y = 0, look = 0, hub = null, by = 0) => {
  const [x, z, h, up] = warAt(s),
    d = h - HEADING,
    c = cos(d),
    q = sin(d),
    jx = j ? j[0] : 0,
    jz = j ? j[2] : 0
  let ax = jx,
    az = jz
  if (hub) {
    const rx = jx - hub[0],
      rz = jz - hub[2],
      cb = cos(by),
      sb = sin(by)
    ax = hub[0] + rx * cb + rz * sb
    az = hub[2] + rz * cb - rx * sb
  }
  o.x = x - TRAIL[0][0] + ax * c + az * q - jx
  o.z = z - TRAIL[0][1] + az * c - ax * q - jz
  o.y = up + y
  if (n) set(o, mul(quat(UP, d + look), quat(n, a)))
  else o.yaw = d + look
}
/** Where is the car, as the snail sees it at `since`: [how far to the left, how far down], in radians. */
const spied = (s, me) => {
  if (!me || s < 0.5) return [0, 0]
  const [x, z, h] = warAt(s),
    dx = me.x - x - sin(h) * 20,
    dz = me.z - z - cos(h) * 20,
    k = smooth(0.5, 1.3, s) * (1 - smooth(HOME, HOME + 2, s))
  return [mod(atan2(dx, dz) - h + PI, TAU) - PI, atan2(36, hypot(dx, dz))].map((v) => v * k)
}
const step1 = (s) => (s > RISE && s < THERE ? sin((s - RISE) * TAU * (9 / (THERE - RISE))) : 0)

/** The angle of the beam after it has been let go. */
const thrown = (s) =>
  s < 0
    ? 0
    : s < 0.62
      ? 2.35 * (s / 0.62) ** 2.2
      : (2.35 - 0.5 * (1 - cos((s - 0.62) * 4)) * exp(-(s - 0.62) * 0.7)) * (1 - smooth(4, 8, s))
export const MOVES = {
  // ---- the War Snail
  war: (t, s, p, o) => {
    const quake = s >= 0 && s < 1 ? 0.35 * sin(s * 60) * (1 - s) : 0
    ride(o, s, p.j, p.n, p.a ? p.a * step1(s) + p.a * 0.5 * sin(t * 1.3) * (s > 0 ? 1 : 0) : 0, quake + (p.lift || 0) * max(0, step1(s)))
  },
  /** The shell is a hill while it sleeps. It brings the shadow of the whole animal. */
  hill: (t, s, p, o, M) => {
    MOVES.war(t, s, p, o)
    shade(s, M)
  },
  /** Whoever lives on the hill is thrown up when it rises, and comes down where he was: it takes more than that to move a sheep. */
  aboard: (t, s, p, o) => {
    const k = s > p.w && s < p.w + 1.5 ? TAU * smooth(p.w, p.w + 1.5, s) : 0
    ride(o, s, p.j, p.n, k, hop(s, p.w, p.w + 1.5, p.h) + (s > RISE + 1 ? 0.5 * abs(sin(t * 5 + p.w * 9)) * abs(step1(s)) : 0))
  },
  /** What a snail draws in when it sleeps comes out late, with a jerk. The head turns after you, slowly. */
  warhead: (t, s, p, o, M) => {
    const out = s < 0 ? 0 : boing(s - p.wait, 8, 3.8) * (1 - smooth(BACK - 1, BACK + 0.5, s)),
      [left, down] = spied(s, M?.me)
    ride(o, s, p.j, p.n, 0.05 * sin(t * 0.9) + 0.16 * down, -p.deep * (1 - out), 0.3 * clamp(left, -1, 1))
  },
  /** The horns turn a good deal faster, and never let you out of their sight. When you go under it they look round behind, one to each side. */
  horn: (t, s, p, o, M) => {
    const out = s < 0 ? 0 : boing(s - p.wait, 8, 3.8) * (1 - smooth(BACK - 1, BACK + 0.5, s)),
      [left, down] = spied(s, M?.me),
      far = abs(left),
      to = lerp(left, p.q * far, smooth(1.3, 1.9, far))
    ride(
      o,
      s,
      p.j,
      p.n,
      0.06 * sin(t * 1.7 + p.q) + 0.62 * clamp(down, 0, 1.25),
      -p.deep * (1 - out),
      0.9 * to + 0.07 * sin(t * 2.3 + p.q * 2),
      p.hub,
      0.3 * clamp(left, -1, 1)
    )
  },
  /** The tongue comes out when it has arrived: a red carpet. */
  tongue: (t, s, p, o) => {
    const k = smooth(THERE - 0.6, THERE + 0.3, s) * (1 - smooth(HOME - 1, HOME, s))
    ride(o, s, p.j, null, 0, s < THERE - 0.6 ? GONE : 0)
    const [, , h] = warAt(s)
    o.x -= sin(h) * p.long * (1 - k)
    o.z -= cos(h) * p.long * (1 - k)
  },
  /** What it leaves behind: gold. Each length of it is there once the tail has passed. */
  slime: (t, s, p, o) => {
    o.y = s > p.at && s < BACK + 40 ? 0 : GONE
  },
  /** Hares are brave until something moves. */
  flee: (t, s, p, o) => {
    if (s < p.w) {
      o.y = s < 0 ? 0 : 0.6 * abs(sin(s * 22))
      return
    }
    const u = s - p.w,
      k = min(1, u / 0.5),
      q = p.v * (u - 0.25) * k,
      far = min(1, q / p.L)
    if (q > p.L) {
      o.y = GONE
      return
    }
    o.x = p.d[0] * q
    o.z = p.d[1] * q
    o.y = 1.5 * abs(sin(u * 7 + p.w)) + (p.rise || 0) * far
    about(o, [p.d[1], 0, -p.d[0]], 0.28 * cos(u * 14 + p.w * 2))
  },
  // ---- the scribe
  /** The hand follows the nib, the arm only half of it; the quill trembles. */
  writing: (t, s, p, o) => {
    const u = mod(t, ROUND),
      [x, y, h] = nibAt(u),
      late = nibAt(max(0, u - 0.06))
    // the page is not quite flat here: the hand goes up and down with it
    const g0 = swell(HAND.u0),
      g1 = swell(HAND.u0 + x)
    o.x = -(x + late[0]) / 2
    o.z = (y + late[1]) / 2
    o.y = h * 0.7 + g1 - g0
    if (p.quill) o.roll = 0.012 * sin(t * 9) + 0.02 * (x - late[0])
  },
  /** A letter lies flat and wet, then gets up. When the round is over it is scraped off. */
  written: (t, s, p, o) => {
    const u = mod(t, ROUND),
      done = (p.i + 1) * LETTER,
      off = WROTE + 1.6 + (12 - p.i) * 0.33
    if (u < done) {
      o.y = GONE
      return
    }
    const up = boing(u - done - 0.25, 7, 3.4)
    about(o, p.n, -(PI / 2) * (1 - up))
    o.y = 0.35 * (1 - up)
    if (u > off) {
      const q = u - off
      o.y = q < 0.5 ? 5 * q : GONE
      if (q < 0.5) about(o, UP, q * 14)
    }
  },
  // ---- the siege
  /** The beam of the engine: up and over, a swing or two, and slowly down again. */
  beam: (t, s, p, o) => about(o, p.n, thrown(s)),
  weight: (t, s, p, o) => {
    // hangs from the short end and stays upright
    const a = thrown(s),
      [x, y, z] = p.r,
      f = hypot(x, z),
      c = cos(a),
      q = sin(a),
      y1 = y * c - f * q,
      f1 = y * q + f * c
    o.x = x * (f1 / f - 1)
    o.z = z * (f1 / f - 1)
    o.y = y1 - y
    o.roll = 0
    about(o, p.n, s > 0 ? 0.35 * sin(s * 5) * exp(-s * 0.8) : 0)
  },
  /** What lies in the spoon goes up with it, flies beside you, lands, and walks on as if nothing had happened. */
  flung: (t, s, p, o) => {
    if (s < 0) return
    const LET = 0.42,
      FLY = 1.75,
      [x, y, z] = p.r,
      f = -hypot(x, z),
      spoon = (a) => {
        const c = cos(a),
          q = sin(a),
          f1 = y * q + f * c
        return [x * (f1 / f - 1), y * c - f * q - y, z * (f1 / f - 1)]
      }
    if (s < LET) {
      ;[o.x, o.y, o.z] = spoon(thrown(s))
      about(o, p.n, thrown(s) * 0.4)
      return
    }
    const a = spoon(thrown(LET)),
      u = min(1, (s - LET) / FLY)
    o.x = lerp(a[0], p.to[0], u)
    o.z = lerp(a[2], p.to[2], u)
    o.y = lerp(a[1], p.to[1], u) + 4 * 5.5 * u * (1 - u)
    about(o, p.n, (thrown(LET) * 0.4 + TAU) * (1 - u) + (u < 1 ? 0 : 0))
    if (u >= 1) {
      const w = s - LET - FLY
      o.x += p.crawl[0] * w * 1.1
      o.z += p.crawl[1] * w * 1.1
      if (s > 8.3) o.y -= (s - 8.3) * 9
    }
  },
  /** The spoon in the right-hand lane kicks up behind whoever has just been on it. */
  spoon: (t, s, p, o) => {
    if (s >= 0) about(o, p.n, 1.05 * smooth(0, 0.16, s) * (1 - smooth(0.5, 1.6, s)) + 0.06 * sin(s * 30) * exp(-s * 6))
  },
  /** Shot from the camp at the hill: a flat curve over the road, every T seconds. */
  bolt: (t, s, p, o) => {
    const u = mod(t + p.ph, p.T) / 1.5
    if (u > 1) {
      o.y = GONE
      return
    }
    o.x = p.d[0] * p.L * u
    o.z = p.d[1] * p.L * u
    o.y = 4 * p.up * u * (1 - u) + 5 * u
    about(o, p.n, -atan2(4 * p.up * (1 - 2 * u) + 5, p.L))
  },
  // ---- the joust. All of it on one clock: he charges, it nods, he flies, he walks back
  charger: (t, s, p, o) => {
    const u = mod(t + p.ph, p.T),
      go = p.L + 0.2 - 1.9 * p.k,
      x = go * smooth(-0.6, 1.9, u) ** 1.6 * (1 - smooth(3.6, 6.8, u)),
      gallop = (u < 1.6 || (u > 3.7 && u < 6.7) ? 1 : 0) * abs(sin(u * 11)) * 0.35
    o.x = p.d[0] * x
    o.z = p.d[1] * x
    o.y = gallop + hop(u, 1.55, 2.3, 0.9)
    about(o, p.n, u > 1.5 && u < 2.6 ? 0.42 * sin(((u - 1.5) / 1.1) * PI) : 0.05 * sin(u * 11) * (gallop > 0 ? 1 : 0))
  },
  unhorsed: (t, s, p, o) => {
    const u = mod(t + p.ph, p.T),
      go = p.L + 0.2 - 1.9 * p.k,
      HIT = 1.62,
      DOWN = 3.1,
      x0 = go * smooth(-0.6, 1.9, min(u, HIT)) ** 1.6
    let x = x0,
      y = (u < HIT ? 1 : 0) * abs(sin(u * 11)) * 0.35,
      a = 0
    if (u >= HIT) {
      const f = min(1, (u - HIT) / (DOWN - HIT)),
        low = -1.55 * p.k
      x = x0 - 5.5 * f
      y = 4 * 8.5 * f * (1 - f) + low * f
      a = f * (TAU + PI / 2)
      if (u > DOWN) {
        // sits, thinks, gets up, climbs back on
        const r = smooth(5.6, 6.6, u),
          m = smooth(6.8, 8.4, u)
        a = (PI / 2) * (1 - r)
        y =
          low + hop(u, DOWN, DOWN + 0.4, 0.8) + (0.35 * r + abs(sin(u * 9)) * 0.25 * m * (1 - m) * 4) + (-low - 0.35) * smooth(8.3, 8.9, u)
        x = (x0 - 5.5) * (1 - m)
      }
    }
    o.x = p.d[0] * x
    o.z = p.d[1] * x
    o.y = y
    about(o, p.n, a)
  },
  victor: (t, s, p, o) => {
    const u = mod(t + p.ph, p.T),
      x = -1.3 * smooth(0.6, 1.55, u) - 0.7 * smooth(1.55, 1.75, u) + 2 * smooth(4, 8.6, u)
    o.x = p.d[0] * x
    o.z = p.d[1] * x
    about(o, p.n, -0.16 * hop(u, 1.4, 2.0, 1) + 0.03 * sin(u * 2))
  },
  ponder: (t, s, p, o) => {
    const x = 0.5 * sin(t * 0.7)
    o.x = p.d[0] * x
    o.z = p.d[1] * x
  },
  /** One after the other, up over the road and down on the far side; then they are gone, and stand ready again where they were. */
  leap: (t, s, p, o) => {
    const u = s - p.i * 0.2
    if (u < 0) {
      if (s < 0) o.y = -14
      else o.y = -14 * (1 - smooth(-0.2, 0, u))
      return
    }
    const f = min(1, u / 1.9)
    o.x = p.d[0] * p.W * f
    o.z = p.d[1] * p.W * f
    o.y = 4 * p.up * f * (1 - f) - (f >= 1 ? 14 : 0)
    about(o, p.n, atan2(4 * p.up * (1 - 2 * f), p.W) * 0.9)
  },
  /** It never stops. A slide in front of it and it goes twice round at once. */
  wheel: (t, s, p, o) => {
    const k = s < 0 ? 0 : 2 * TAU * (1 - exp(-s * 0.75)) * smooth(0, 0.5, s)
    about(o, p.n, p.v * t - k * (s > 7.4 ? 1 : 1))
  },
  // ---- the middle of the book
  /** A pipe jumps when its turn comes. */
  toot: (t, s, p, o) => {
    o.y =
      0.05 * sin(t * 6.5 + p.i * 1.3) +
      (s < 0 ? 0 : 0.9 * abs(sin((s - p.i * 0.155) * 9)) * exp(-(s - p.i * 0.155) * 2.2) * (s > p.i * 0.155 ? 1 : 0))
  },
  mouse: (t, s, p, o) => {
    const u = s - p.i * 0.155 - 0.05,
      up = s < 0 || u < 0 ? 0 : boing(u, 13, 5) * (1 - smooth(4.2 - p.i * 0.1, 4.5 - p.i * 0.1, u))
    o.y = -1.2 + 1.55 * up + hop(u, 0, 0.8, 2.6)
    o.yaw = up * 0.5 * sin(t * 3 + p.i)
  },
  /** Nods to itself, a by nature and b when something comes. */
  nod: (t, s, p, o) => {
    const k = s < 0 ? 0 : smooth(0, 0.25, s) * (1 - smooth(1.7, 2.3, s))
    about(o, p.n, p.a * sin(t * 1.1) + p.b * k * (1 + 0.12 * sin(s * 31)))
  },
  breath: (t, s, p, o) => {
    const u = s - 0.22 - p.i * 0.09
    if (s < 0 || u < 0 || u > 1.3) {
      o.y = GONE
      return
    }
    const q = 22 * u * (1 - 0.32 * u)
    o.x = p.d[0] * q
    o.y = p.d[1] * q + 3 * u * u
    o.z = p.d[2] * q
    about(o, p.n, 0.5 * sin(u * 9 + p.i))
  },
  // ---- the sea
  sail: (t, s, p, o) => {
    const a = t * 0.16
    o.x = p.d[0] * p.far * sin(a) + 5 * cos(a * 2)
    o.z = p.d[1] * p.far * sin(a)
    o.y = 0.4 * sin(t * 1.3)
    set(o, mul(quat(UP, 0.25 * sin(a + 1)), quat(p.n, 0.09 * sin(t * 1.1) + 0.03 * sin(t * 2.7))))
  },
  /** An island that is not: it wakes, looks, and goes under with everybody on it; some time later it is an island again. */
  dive: (t, s, p, o) => {
    const down = s < 0 ? 0 : smooth(1.5, 3.0, s) * (1 - smooth(9, 11.5, s))
    o.y = -p.deep * down + 0.12 * sin(t * 1.2) + (s >= 0 && s < 1.5 ? 0.25 * sin(s * 40) * (s > 0.7 ? 1 : 0) : 0)
    if (p.lid) o.y += (s < 0 ? 0 : 1.7 * smooth(0, 0.35, s) * (1 - smooth(8, 9, s))) + (mod(t, 4.1) < 0.14 ? 0 : 0)
  },
  spring: (t, s, p, o) => {
    const u = mod(t + p.ph, p.T) / 1.9
    if (u > 1) {
      o.y = -9
      return
    }
    o.x = p.d[0] * p.L * u
    o.z = p.d[1] * p.L * u
    o.y = 4 * (p.up + 3) * u * (1 - u)
    about(o, p.n, atan2(4 * (p.up + 3) * (1 - 2 * u), p.L))
  },
  // ---- books on end, and the bell at the end of them
  domino: (t, s, p, o) => {
    const u = s - 0.25 - p.i * 0.105,
      up = s < 0 ? 0 : smooth(12 - p.i * 0.15, 13 - p.i * 0.15, s)
    if (s < 0 || u < 0) return
    const stop = p.last ? 1.5 : 1.13 + 0.06 * (p.i % 2)
    about(o, p.n, min(stop, 5.5 * u * u) * (1 - up))
  },
  bell: (t, s, p, o) => about(o, p.n, s < p.w ? 0.02 * sin(t) : 0.62 * sin((s - p.w) * 3) * exp(-(s - p.w) * 0.32)),
  /** Something that comes up out of the page: under it by h until a seconds have gone. */
  popup: (t, s, p, o) => {
    o.y = s < p.a ? GONE : -p.h * (1 - boing(s - p.a, 10, 5))
  },
  /** Up, a long look to the left, a long look to the right, and down again. */
  peep: (t, s, p, o) => {
    const up = s < 0 ? 0 : boing(s, 6, 4) * (1 - smooth(4.6, 5.4, s))
    o.y = -p.h * (1 - up)
    o.yaw = s < 0 ? 0 : 0.6 * sin(s * 1.6) * smooth(0.6, 1.2, s)
  },
  topple: (t, s, p, o) => {
    if (s < p.a) return
    const u = s - p.a,
      a = min(1.52, 2.6 * u * u)
    about(o, p.n, a - (a >= 1.52 ? 0.12 * abs(sin((u - 0.76) * 11)) * exp(-(u - 0.76) * 4) : 0))
  }
}
export { DEEP, THERE }
