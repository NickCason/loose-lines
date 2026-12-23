// Every one-shot in the game, baked from arithmetic into short mono buffers. No Web Audio here, so Node can test it.
// bake(name, variant, sampleRate) -> Float32Array, peak 1. How loud it is in the game is decided in index.js.

const TAU = Math.PI * 2,
  { sin, cos, exp, tan, max, min, abs, pow, tanh, PI } = Math

const dice = (seed) => () => {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// One sheet of tape. Times in seconds, pitches in hertz, decays are time constants.
class Sheet {
  constructor(sr, seconds, r) {
    this.sr = sr
    this.o = new Float32Array(Math.ceil(sr * seconds))
    this.r = r
  }
  rnd(a = -1, b = 1) {
    return a + (b - a) * this.r()
  }

  ring(at, amp, f, d) {
    // one struck mode
    const { o, sr } = this
    if (f > sr * 0.45) return
    const q = exp(-1 / (d * sr)),
      w = (TAU * f) / sr,
      c = 2 * q * cos(w),
      qq = q * q
    let a = 0,
      b = amp * q * sin(w),
      i = (at * sr) | 0
    for (const end = min(o.length, i + 7 * d * sr); i < end; i++) {
      o[i] += a
      const t = c * b - qq * a
      a = b
      b = t
    }
  }
  struck(at, amp, f, d, modes, tilt = 0.7) {
    // a body: [ratio, level] pairs, higher modes die sooner
    for (const [m, g] of modes) this.ring(at, amp * g * this.rnd(0.8, 1.2), f * m * this.rnd(0.99, 1.01), d / pow(m, tilt))
  }
  thump(at, amp, f0, f1, d) {
    const { o, sr } = this
    for (let i = (at * sr) | 0, t = 0, p = 0; i < o.length && t < d * 7; i++, t += 1 / sr) {
      p += (f1 + (f0 - f1) * exp(-t / (d * 0.3))) / sr
      o[i] += amp * sin(TAU * p) * exp(-t / d) * min(1, t * 500)
    }
  }
  noise(at, len, amp, f, q, shape, f2 = f) {
    // band of noise, swept from f to f2; shape(0..1) is the envelope
    const { o, sr } = this,
      n = (len * sr) | 0
    let a = 0,
      b = 0,
      g = 0,
      k = 1 / q,
      d = 1
    for (let i = (at * sr) | 0, j = 0; j < n && i < o.length; i++, j++) {
      const u = j / n
      if (!(j & 15)) {
        g = tan((PI * min(f * pow(f2 / f, u), sr * 0.45)) / sr)
        d = 1 / (1 + g * (g + k))
      }
      const x = this.r() * 2 - 1,
        v = (a + g * (x - b)) * d,
        l = b + g * v
      a = 2 * v - a
      b = 2 * l - b
      o[i] += amp * v * k * shape(u) * 2.2
    }
  }
  rasp(at, len, amp, speed, shape, soft = 0.3) {
    // graphite or a torn edge: random heights read at speed(u) steps per sample at 48 kHz
    const { o, sr } = this,
      n = (len * sr) | 0
    let x = 0,
      h = 0,
      s = 0,
      y = 0,
      z = 0
    amp *= 2.4
    for (let i = (at * sr) | 0, j = 0; j < n && i < o.length; i++, j++) {
      const u = j / n,
        v = (speed(u) * 48000) / sr
      if ((x += v) >= 1) {
        x -= x | 0
        const t = this.rnd() * (this.r() > 0.94 ? 3 : 1)
        s = t - h
        h = t
      }
      y += (s * v - y) * soft
      z += (y - z) * soft // paper has no glitter above 5 kHz
      o[i] += amp * z * shape(u)
    }
  }
  pluck(at, amp, f, d, bright = 0.5) {
    // Karplus-Strong string
    const { o, sr } = this,
      P = sr / f - 0.5,
      n = P | 0,
      fr = P - n,
      line = new Float32Array(n + 1),
      damp = pow(0.001, 1 / (f * d))
    let y = 0
    for (let i = 0; i <= n; i++) {
      y += (this.rnd() - y) * bright
      line[i] = y
    }
    for (let i = (at * sr) | 0, j = 0, last = 0; i < o.length && j < d * sr * 1.2; i++, j++) {
      const k = j % (n + 1),
        a = line[k],
        b = line[(k + 1) % (n + 1)],
        s = b + (a - b) * fr
      line[k] = damp * (0.5 * s + 0.5 * last)
      last = s
      o[i] += amp * a
    }
  }
  room(wet, size = 1) {
    // a small wooden room, for the desk sounds
    const { o, sr } = this,
      dry = o.slice()
    for (const [ms, g] of [
      [29.7, 0.72],
      [37.1, 0.7],
      [41.3, 0.68],
      [23.9, 0.74]
    ]) {
      const n = ((ms * size * sr) / 1000) | 0,
        line = new Float32Array(n)
      for (let i = 0, lp = 0; i < o.length; i++) {
        const k = i % n,
          y = line[k]
        lp += (y - lp) * 0.35
        line[k] = dry[i] + lp * g
        o[i] += wet * 0.4 * y
      }
    }
  }
}

const hit = (p) => (u) => pow(1 - u, p),
  swell = (u) => sin(PI * u),
  late = (p) => (u) => pow(u, p) * min(1, (1 - u) * 12)
const BAR = [
  [1, 1],
  [2.76, 0.55],
  [5.4, 0.3],
  [8.93, 0.14]
] // a stick, free at both ends

// A few bouncing knocks that get closer together
const bounce = (s, at, gap, n, each) => {
  for (let i = 0, g = 1; i < n; i++) {
    each(at, g, i)
    at += gap
    gap *= 0.68
    g *= 0.62
  }
}

// Muted trumpet, or kazoo when buzz is up. pitch and mouth are functions of time in seconds; mouth 0 is shut, 1 wide open.
function horn(s, at, len, pitch, mouth, buzz = 0, flutter = 0) {
  const { o, sr } = s,
    f = [0, 0, 0].map(() => ({ a: 0, b: 0 })),
    n = (len * sr) | 0
  const band = (z, x, hz, q) => {
    const g = tan((PI * hz) / sr),
      k = 1 / q,
      v = (z.a + g * (x - z.b)) / (1 + g * (g + k)),
      l = z.b + g * v
    z.a = 2 * v - z.a
    z.b = 2 * l - z.b
    return v * k
  }
  for (let i = (at * sr) | 0, j = 0, p = 0; j < n && i < o.length; i++, j++) {
    const t = j / sr,
      m = mouth(t),
      env = min(1, t * 45) * min(1, (len - t) * 22) * (1 - flutter * 0.5 * (1 + sin(TAU * 27 * t)))
    p += (pitch(t) * (1 + 0.004 * s.rnd())) / sr
    const c = sin(TAU * p),
      x = tanh((2 + 3 * m) * c + 0.7) - 0.45 + buzz * (abs(c) > 0.86 ? 0.8 * c : 0) + 0.05 * s.rnd()
    o[i] +=
      env *
      (0.35 + 0.65 * m) *
      (1.2 * band(f[0], x, 330 + 430 * m, 3.5) + 0.9 * band(f[1], x, 800 + 620 * m, 5) + (0.25 + buzz * 0.4) * band(f[2], x, 2500, 3))
  }
}
const wa = (at, len) => (t) => pow(max(0, sin(PI * min(1, max(0, (t - at) / len)))), 0.6)
const PEOPLE = [
  (s) =>
    horn(
      s,
      0,
      0.42,
      (t) => 294 + 230 * pow(t / 0.42, 1.6),
      (t) => min(1, t * 6)
    ), // wah?
  (s) =>
    horn(
      s,
      0,
      0.46,
      (t) => (t < 0.2 ? 440 : 349),
      (t) => max(wa(0, 0.19)(t), wa(0.21, 0.25)(t))
    ), // wa-wah
  (s) =>
    horn(
      s,
      0,
      0.8,
      (t) => (t < 0.24 ? 392 : 370 - 150 * pow((t - 0.24) / 0.56, 2)) * (1 + 0.02 * sin(TAU * 6 * t)),
      (t) => max(wa(0, 0.22)(t), wa(0.25, 0.6)(t))
    ), // wah waaah
  (s) =>
    horn(
      s,
      0,
      0.2,
      (t) => 440 + 1900 * t,
      (t) => min(1, t * 14),
      0.5
    ), // hup!
  (s) =>
    horn(
      s,
      0,
      0.5,
      (t) => 294 * (1 + 0.18 * t),
      (t) => min(1, t * 9),
      0.8,
      0.9
    ), // brrrap
  (s) =>
    horn(
      s,
      0,
      0.72,
      (t) => (587 - 240 * t) * (1 + 0.09 * sin(TAU * 7 * t)),
      (t) => 0.55 + 0.45 * sin(TAU * 7 * t - 1),
      0.3
    ) // whoa-oa-oa
]

// A big soft animal: a voice, three resonances that move, and a purr that can roll through it. shape(u) gives the resonances in hertz.
function throat(s, at, len, pitch, shape, { air = 0.06, purr = () => 0, soft = 0.12 } = {}) {
  const { o, sr } = s,
    n = (len * sr) | 0,
    f = [0, 1, 2].map(() => ({ a: 0, b: 0, g: 0, d: 0 })),
    Q = [4, 5, 5],
    G = [1, 0.62, 0.25]
  for (let i = (at * sr) | 0, j = 0, p = 0, lp = 0; j < n && i < o.length; i++, j++) {
    const u = j / n
    if (!(j & 31)) {
      const h = shape(u)
      f.forEach((z, k) => {
        z.g = tan((PI * h[k]) / sr)
        z.d = 1 / (1 + z.g * (z.g + 1 / Q[k]))
      })
    }
    p += (pitch(u) * (1 + 0.006 * s.rnd())) / sr
    p -= p | 0
    lp += (1 - 2 * p + air * 6 * s.rnd() - lp) * soft
    const roll = purr(u),
      x = lp * (1 - roll + roll * pow(0.5 + 0.5 * sin((TAU * 24 * j) / sr), 3) * 1.8)
    let y = 0
    f.forEach((z, k) => {
      const v = (z.a + z.g * (x - z.b)) * z.d,
        l = z.b + z.g * v
      z.a = 2 * v - z.a
      z.b = 2 * l - z.b
      y += ((G[k] * v) / Q[k]) * 2
    })
    o[i] += y * min(1, u * 14) * min(1, (1 - u) * 7)
  }
}
const path =
  (...p) =>
  (u) => {
    for (let i = 0; i < p.length - 2; i += 2)
      if (u < p[i + 2]) {
        const k = (u - p[i]) / (p[i + 2] - p[i])
        return p[i + 1] + (p[i + 3] - p[i + 1]) * k * k * (3 - 2 * k)
      }
    return p[p.length - 1]
  }
const CAT = [
  // mrrow, mrrp?, and a yawn. As big as a delivery van, so everything is low and slow
  (s) =>
    throat(
      s,
      0,
      1.3,
      path(0, 118, 0.3, 196, 0.6, 176, 1, 100),
      (u) => [path(0, 170, 0.25, 320, 0.55, 460, 1, 210)(u), path(0, 520, 0.3, 1180, 0.6, 850, 1, 480)(u), 1700],
      { purr: path(0, 0.8, 0.28, 0, 1, 0) }
    ),
  (s) =>
    throat(s, 0, 0.55, path(0, 112, 0.5, 150, 1, 236), (u) => [path(0, 190, 1, 380)(u), path(0, 620, 1, 1240)(u), 1800], {
      purr: path(0, 0.9, 0.7, 0.75, 1, 0.2)
    }),
  (s) =>
    throat(
      s,
      0,
      1.75,
      path(0, 176, 0.25, 238, 0.6, 205, 1, 92),
      (u) => [path(0, 260, 0.3, 540, 0.7, 470, 1, 220)(u), path(0, 1000, 0.3, 900, 1, 560)(u), 1650],
      { air: 0.16 }
    )
]
// A child's voice. The harmonics are added one by one and weighed by a mouth that moves, so nothing rings and nothing buzzes that should not.
// say() is what the mouth does: [seconds, vowel, loudness], ... pitch(t) is in hertz. rough is a growl in the throat, air is breath.
const VOWEL = {
  a: [980, 1500, 3200],
  e: [660, 2350, 3400],
  i: [400, 2900, 3600],
  o: [640, 1080, 3100],
  u: [430, 1080, 3100],
  A: [900, 1950, 3200],
  r: [450, 1230, 1640],
  l: [380, 1300, 2900],
  w: [360, 760, 2900],
  m: [280, 1000, 2600]
}
const say =
  (...k) =>
  (t) => {
    let i = 0
    while (i < k.length - 2 && t >= k[i + 1][0]) i++
    const [t0, a, g] = k[i],
      [t1, b, h] = k[i + 1],
      u = min(1, max(0, (t - t0) / (t1 - t0))),
      x = u * u * (3 - 2 * u),
      A = VOWEL[a],
      B = VOWEL[b]
    return [A[0] + (B[0] - A[0]) * x, A[1] + (B[1] - A[1]) * x, A[2] + (B[2] - A[2]) * x, g + (h - g) * x]
  }
function child(s, at, len, amp, pitch, mouth, { air = 0.05, rough = 0 } = {}) {
  const { o, sr } = s,
    n = (len * sr) | 0,
    K = 24,
    now = new Float32Array(K + 1),
    step = new Float32Array(K + 1),
    WIDE = [120, 170, 260],
    za = [0, 0],
    zb = [0, 0],
    g = [0, 0],
    d = [1, 1]
  let p = 0,
    f0 = pitch(0),
    loud = 0,
    walk = 0,
    to = 0,
    push = 1,
    puff = 1,
    half = 0
  for (let i = (at * sr) | 0, j = 0; j < n && i < o.length; i++, j++) {
    if (!(j & 63)) {
      const t = j / sr,
        m = mouth(t)
      if (!(j & 4095)) to = s.rnd()
      walk += (to - walk) * 0.05
      f0 = pitch(t) * (1 + 0.012 * walk)
      loud = m[3]
      for (let k = 1; k <= K; k++) {
        const f = k * f0
        let h = f > min(6500, sr * 0.45) ? 0 : loud * pow(k, -0.9)
        for (let q = 0; q < 3; q++) {
          const F = m[q] * m[q]
          h *= F / Math.hypot(F - f * f, WIDE[q] * f)
        }
        step[k] = (h - now[k]) / 64
      }
      for (let q = 0; q < 2; q++) {
        g[q] = tan((PI * m[q + 1]) / sr)
        d[q] = 1 / (1 + g[q] * (g[q] + 0.25))
      }
    }
    p += f0 / sr
    if (p >= 1) {
      p -= 1
      half ^= 1
      push = 1 + (0.05 + 0.5 * rough) * s.rnd() - 0.45 * rough * half
      puff = 1 + 0.4 * s.rnd()
    } // no two breaths push alike; a growl limps on every other one
    const x = TAU * p,
      c = 2 * cos(x)
    let a = 0,
      b = sin(x),
      y = 0
    for (let k = 1; k <= K; k++) {
      now[k] += step[k]
      y += now[k] * b
      const z = c * b - a
      a = b
      b = z
    }
    let v = 0
    const w = s.rnd() * loud * air * puff * (0.4 + 0.6 * sin(PI * p))
    for (let q = 0; q < 2; q++) {
      const u = (za[q] + g[q] * (w - zb[q])) * d[q],
        l = zb[q] + g[q] * u
      za[q] = 2 * u - za[q]
      zb[q] = 2 * l - zb[q]
      v += u
    }
    o[i] += amp * (0.16 * y * push + 1.6 * v) * min(1, (j / sr) * 90) * min(1, ((n - j) / sr) * 60)
  }
}
const huff = (s, at, len, amp, f, f2) => s.noise(at, len, amp, f, 1.3, swell, f2) // breath, in or out
const giggle = (s, at, n, f, amp) => {
  for (let k = 0; k < n; k++) {
    const t = at + 0.125 * k + 0.012 * s.rnd(),
      h = f * (1 - 0.045 * k) * (1 + 0.03 * s.rnd())
    huff(s, t, 0.05, 0.1 * amp, 1500, 2100)
    child(s, t + 0.035, 0.085, amp * pow(0.86, k), (q) => h * (1.1 - 1.4 * q), say([0, 'e', 0.4], [0.03, 'i', 1], [0.085, 'e', 0.2]), {
      air: 0.3
    })
  }
}

// A small dog that is pleased to see you
const bark = (s, at, f, amp, len = 0.15) => {
  child(
    s,
    at,
    len,
    amp,
    (t) => f * path(0, 0.72, 0.28, 1.24, 0.6, 1.02, 1, 0.55)(t / len),
    say([0, 'w', 0.5], [len * 0.28, 'a', 1], [len * 0.55, 'a', 0.9], [len, 'u', 0]),
    { air: 0.2, rough: 0.35 }
  )
  s.thump(at, 0.16 * amp, 210, 130, 0.03)
  s.noise(at + len * 0.8, 0.05, 0.05 * amp, 1200, 1.1, hit(1.5))
}
const DOG = [
  (s) => {
    bark(s, 0, 520, 1)
    bark(s, 0.23, 560, 0.9)
    for (let k = 0; k < 4; k++) huff(s, 0.52 + 0.13 * k, 0.09, 0.075, k % 2 ? 900 : 1500, k % 2 ? 1000 : 1350)
  },
  (s) => {
    bark(s, 0, 475, 1, 0.17)
    child(s, 0.26, 0.34, 0.24, (t) => 250 + 190 * pow(t / 0.34, 2), say([0, 'm', 0.6], [0.2, 'u', 1], [0.34, 'm', 0]), { air: 0.2 })
  }, // and a question
  (s) => {
    bark(s, 0, 610, 0.85, 0.12)
    bark(s, 0.16, 640, 0.9, 0.12)
    bark(s, 0.35, 560, 1, 0.16)
  }
]
// The one under the bed. It has practised this in front of a mirror
const MONSTER = [
  (s) => {
    // rooaaar, then the voice gives way, then: hi
    child(
      s,
      0,
      0.98,
      1,
      (t) => path(0, 176, 0.35, 226, 0.75, 196, 0.93, 188, 0.98, 330)(t),
      say([0, 'r', 0.6], [0.16, 'r', 1], [0.28, 'o', 1], [0.62, 'a', 1], [0.86, 'r', 0.7], [0.98, 'r', 0]),
      { rough: 0.75, air: 0.08 }
    )
    huff(s, 1.3, 0.09, 0.09, 1300, 1900)
    child(s, 1.37, 0.34, 0.42, (t) => 318 - 60 * pow(t / 0.34, 2), say([0, 'a', 0.5], [0.09, 'a', 1], [0.2, 'i', 0.9], [0.34, 'i', 0]), {
      air: 0.12
    })
  },
  (s) => {
    // bwa. ha. ha. It was going to be a terrible laugh
    child(s, 0, 0.36, 0.95, (t) => 214 - 90 * t, say([0, 'm', 0.3], [0.05, 'w', 0.6], [0.13, 'a', 1], [0.26, 'a', 0.8], [0.36, 'a', 0]), {
      rough: 0.7,
      air: 0.08
    })
    for (let k = 0; k < 2; k++) {
      const t0 = 0.48 + 0.34 * k
      huff(s, t0 - 0.04, 0.07, 0.1, 1100, 1300)
      child(s, t0, 0.24, 0.9 - 0.12 * k, (t) => 204 + 10 * k - 100 * t, say([0, 'a', 0.6], [0.06, 'a', 1], [0.24, 'a', 0]), {
        rough: 0.7,
        air: 0.08
      })
    }
    giggle(s, 1.3, 4, 450, 0.4)
  },
  (s) => {
    // blurgh. Oh. Hello
    child(
      s,
      0,
      0.8,
      1,
      (t) => path(0, 210, 0.3, 242, 0.8, 172)(t),
      say([0, 'l', 0.4], [0.1, 'l', 0.7], [0.24, 'u', 1], [0.5, 'r', 0.9], [0.8, 'r', 0]),
      { rough: 0.85, air: 0.1 }
    )
    child(s, 1.12, 0.3, 0.36, (t) => 392 - 330 * t, say([0, 'o', 0.4], [0.07, 'o', 1], [0.3, 'u', 0]), { air: 0.14 })
  }
]
// Peekaboo: down behind the television with a breath held (0.4 s), up with a roar, and then it cannot keep a straight face
const rolled = (until, m) => (t) => {
  const q = m(t)
  if (t < until) q[3] *= 0.5 + 0.5 * sin(TAU * 23 * t)
  return q
}
const DINO = [
  (s) => {
    huff(s, 0, 0.3, 0.16, 800, 1900)
    child(
      s,
      0.42,
      1.0,
      1,
      (t) => path(0, 214, 0.2, 262, 0.36, 352, 0.65, 312, 1, 206)(t),
      rolled(0.2, say([0, 'r', 0.7], [0.2, 'r', 1], [0.3, 'a', 1], [0.72, 'a', 1], [0.88, 'r', 0.6], [1, 'r', 0])),
      { rough: 0.7, air: 0.09 }
    )
    giggle(s, 1.62, 3, 490, 0.36)
  },
  (s) => {
    huff(s, 0, 0.28, 0.16, 900, 2000)
    for (const [t0, f, g] of [
      [0.42, 286, 1],
      [0.9, 310, 0.95]
    ])
      child(
        s,
        t0,
        0.42,
        g,
        (t) => f * path(0, 0.78, 0.15, 1.14, 0.42, 0.66)(t),
        say([0, 'r', 0.8], [0.09, 'r', 1], [0.17, 'a', 1], [0.29, 'o', 0.9], [0.37, 'r', 0.6], [0.42, 'r', 0]),
        { rough: 0.65, air: 0.09 }
      )
    giggle(s, 1.56, 4, 460, 0.34)
  },
  (s) => {
    huff(s, 0, 0.32, 0.16, 700, 1800)
    child(
      s,
      0.42,
      1.15,
      1,
      (t) => path(0, 208, 0.45, 268, 0.62, 372, 0.84, 330, 1.15, 214)(t) * (1 + (t < 0.45 ? 0.06 * sin(TAU * 23 * t) : 0)),
      rolled(0.45, say([0, 'r', 0.7], [0.45, 'r', 1], [0.55, 'a', 1], [0.95, 'a', 0.9], [1.15, 'a', 0])),
      { rough: 0.6, air: 0.09 }
    )
  } // with a long rolled r, which is new
]
// Three notes of the tune, nearly, by someone who is thinking about the sky and whether it goes all the way down
function lala(s, notes, off) {
  const T = [0.05, 0.47, 0.89],
    L = [0.4, 0.4, 0.72]
  notes.forEach((f, i) => {
    const hz = f * pow(2, off[i] / 1200),
      len = L[i]
    child(
      s,
      T[i],
      len,
      i === 2 ? 0.95 : 1,
      (t) =>
        hz *
        (1 - 0.055 * exp(-t * 22)) *
        (1 + 0.007 * sin(TAU * 5.2 * t) * min(1, t * 3)) *
        (i === 2 ? 1 - 0.05 * pow(max(0, t - 0.35) / 0.37, 2) : 1),
      say([0, 'l', 0.45], [0.055, 'l', 0.5], [0.12, 'a', 1], [len * 0.7, 'a', 0.78], [len, i === 2 ? 'a' : 'l', i === 2 ? 0 : 0.3]),
      { air: 0.06 }
    )
  })
  for (let k = 0, t = 0; t < 1.75; k++) {
    if (k % 6 < 4) s.rasp(t, 0.15, 0.26 * s.rnd(0.7, 1), (u) => 0.05 + 0.07 * sin(PI * u), swell, 0.13)
    t += s.rnd(0.15, 0.19)
  } // wax on cheap paper, all the while
}
// 3, 2, 1. The engine is a pair of lips, and there is only so much breath
function liftoff(s, v) {
  for (const [t, g] of v
    ? [
        [0, 0.7],
        [0.16, 0.9]
      ]
    : [
        [0, 0.6],
        [0.11, 0.7],
        [0.2, 0.9]
      ]) {
    s.noise(t, 0.05, 0.5 * g, 620, 1, hit(1.6), 420)
    s.thump(t, 0.2 * g, 180, 120, 0.014)
  }
  const cheeks = (r, k) => (u) => 1 - 0.3 * (0.5 + 0.5 * sin(TAU * r * u + k))
  s.noise(0.25, 0.78, 0.42, 760, 1.2, (u) => pow(u, 1.2) * cheeks(7, 1)(u) * min(1, (1 - u) * 9), 1150) // fffff
  s.noise(0.88, 2.15, 0.95, 1150, 1.7, (u) => min(1, u * 12) * pow(1 - u, 1.25) * cheeks(15, 0)(pow(u, 0.9)), 1650)
  s.noise(0.95, 1.5, 0.3, 700, 0.8, (u) => min(1, u * 8) * pow(1 - u, 1.6), 1100) // SHHHHhhhh
  child(
    s,
    0.9,
    1.75,
    0.34,
    (t) => path(0, 208, 1.1, 430 + 40 * v, 1.75, 520 + 40 * v)(t),
    say([0, 'u', 0.5], [0.3, 'u', 1], [1.0, 'o', 0.7], [1.75, 'u', 0]),
    { air: 0.2 }
  ) // some of it is voice: it always is
  huff(s, 3.12, 0.2, 0.2, 900, 1900) // and in again
}

// Dry wood or rope under load: it sticks, slips, sticks. rate(u) is slips a second, knots are the resonances it speaks through.
function creak(s, at, len, amp, rate, knots) {
  for (let t = 0; t < len; ) {
    const u = t / len,
      g = amp * swell(min(1, u * 1.1)) * s.rnd(0.5, 1)
    for (const [f, d] of knots) s.ring(at + t, g * s.rnd(0.6, 1), f * (1 + 0.1 * u), d)
    t += s.rnd(0.8, 1.2) / rate(u)
  }
}
const GLASS = [
  [1, 1, 1.1],
  [2.005, 0.22, 0.6],
  [2.76, 0.1, 0.25],
  [4.1, 0.05, 0.12]
]
const glass = (s, at, amp, f, d = 1) => {
  for (const [m, g, k] of GLASS) {
    s.ring(at, amp * g, f * m, d * k)
    s.ring(at, amp * g * 0.6, f * m * 1.0018 + 0.35, d * k * 0.9)
  }
  s.ring(at, amp * 0.08, 3100, 0.006)
}

const splinters = (s, n, over, amp, f) => {
  for (let i = 0; i < n; i++) s.ring(pow(s.r(), 1.6) * over, amp * s.rnd(0.3, 1), f * s.rnd(0.7, 1.9), s.rnd(0.004, 0.018))
}

// Three that carry a third, so they exist in minor and (with an M) in major
const nib = (s, third) => {
  // a gold pen nib: a quick flourish, and then the first four notes of the tune in glass
  s.rasp(0, 0.13, 1.1, (u) => 0.03 + 0.11 * abs(sin(TAU * 1.5 * u)), swell, 0.24)
  ;[
    [0.1, 587.33],
    [0.185, 880],
    [0.27, third],
    [0.4, 1318.5]
  ].forEach(([t, f], i) => glass(s, t, 0.5 + 0.12 * i, f, i === 3 ? 0.55 : 0.3))
  s.ring(0.4, 0.25, 659.26, 0.5)
  s.room(0.12)
}
const go = (s, third) => {
  ;[146.8, 220, 293.7, third, 440, 587.3, 659.3].forEach((f, i) => s.pluck(0.011 * i, 0.55, f, 1.4, 0.75))
  s.struck(0, 0.7, 1174.7, 0.05, BAR, 0.8)
  s.noise(0, 0.25, 0.3, 5000, 0.6, hit(3))
  s.thump(0, 0.8, 130, 73, 0.09)
  s.room(0.3)
}
const star = (s, third) => {
  ;[587.3, third, 880, 1174.7, third * 2].forEach((f, i) => {
    const at = i * 0.062
    s.ring(at, 0.6, f * 2, 0.24)
    s.ring(at, 0.3, f * 4.01, 0.1)
    s.ring(at, 0.22, f * 7.9, 0.03)
    s.noise(at, 0.003, 0.3, 7000, 0.8, hit(1))
  })
  s.room(0.3)
}

// name: [variants, seconds, how]
const SOUNDS = {
  // what the world is made of
  wood: [
    3,
    0.55,
    (s, v) => {
      s.struck(
        0,
        0.9,
        [210, 158, 285][v],
        0.075,
        [
          [1, 1],
          [2.05, 0.7],
          [3.17, 0.6],
          [4.33, 0.4],
          [6.1, 0.3],
          [8.7, 0.2]
        ],
        0.5
      )
      s.thump(0, 0.8, 130, 72, 0.06)
      s.noise(0, 0.02, 0.9, 2600, 0.7, hit(2))
      splinters(s, 9, 0.16, 0.45, 1700)
      s.rasp(0.01, 0.13, 1.6, () => 0.18, hit(1.6))
    }
  ],
  stone: [
    3,
    0.75,
    (s, v) => {
      s.struck(
        0,
        0.9,
        [330, 260, 415][v],
        0.028,
        [
          [1, 1],
          [2.31, 0.8],
          [3.9, 0.7],
          [5.7, 0.45],
          [8.8, 0.3]
        ],
        0.35
      )
      s.thump(0, 1.1, 96, 48, 0.085)
      s.noise(0, 0.05, 1, 1500, 0.6, hit(2.5), 700)
      for (let i = 0; i < 16; i++) {
        const at = 0.05 + 0.6 * pow(s.r(), 1.4),
          g = 0.4 * (1 - at)
        s.ring(at, g, s.rnd(700, 2600), s.rnd(0.004, 0.012))
        s.noise(at, 0.02, g * 0.5, s.rnd(900, 3000), 1.2, hit(2))
      }
    }
  ],
  glass: [
    3,
    1.1,
    (s) => {
      s.noise(0, 0.03, 0.6, 3400, 0.6, hit(2))
      s.struck(
        0,
        0.6,
        s.rnd(1200, 1600),
        0.05,
        [
          [1, 1],
          [1.62, 0.8],
          [2.41, 0.6]
        ],
        0.3
      )
      const shard = (at, g) => {
        const f = 1900 * pow(3.1, s.r())
        s.ring(at, g, f, s.rnd(0.012, 0.07))
        s.ring(at, g * 0.6, f * s.rnd(1.3, 1.8), s.rnd(0.01, 0.04))
      }
      for (let i = 0; i < 34; i++) shard(0.16 * pow(s.r(), 2), s.rnd(0.12, 0.4))
      for (let i = 0; i < 40; i++) {
        const t = pow(s.r(), 1.5)
        shard(0.17 + 0.6 * t, s.rnd(0.05, 0.3) * (1 - 0.7 * t))
      }
    }
  ],
  metal: [
    3,
    1.2,
    (s, v) => {
      const f = [236, 181, 322][v],
        m = [
          [1, 0.9],
          [2.38, 0.8],
          [3.94, 0.7],
          [4.13, 0.5],
          [6.1, 0.4],
          [8.9, 0.22],
          [12.3, 0.1]
        ]
      s.struck(0, 0.6, f, 0.34, m, 0.45)
      s.struck(0.001, 0.45, f * 1.008, 0.3, m, 0.45)
      s.noise(0, 0.012, 0.6, 2800, 0.6, hit(1.5))
      s.thump(0, 0.7, 120, 80, 0.05)
      bounce(s, 0.13, 0.11, 4, (at, g) => s.struck(at, 0.22 * g, f * 1.9, 0.09, m, 0.5))
    }
  ],
  paper: [
    3,
    0.45,
    (s, v) => {
      s.rasp(
        0,
        0.3,
        2.2,
        (u) => 0.3 + 0.4 * sin(PI * u),
        (u) => hit(1.2)(u) * (0.4 + 0.6 * abs(sin(TAU * (5 + v * 2) * u)))
      )
      s.noise(0, 0.1, 0.7, 900, 0.6, hit(2))
      splinters(s, 26, 0.3, 0.4, 3800)
    }
  ],
  cloth: [
    3,
    0.5,
    (s, v) => {
      for (let i = 0; i < 3; i++) s.noise(0.03 + i * (0.075 + v * 0.012), 0.12, 1 - i * 0.28, 520, 0.6, swell, 240)
      s.thump(0, 0.5, 90, 60, 0.05)
      s.rasp(0.02, 0.35, 0.25, () => 0.2, swell, 0.12)
    }
  ],
  foliage: [
    3,
    0.7,
    (s) => {
      s.noise(0, 0.5, 0.35, 3400, 0.7, hit(1.6), 5200)
      for (let i = 0; i < 90; i++) s.ring(0.55 * pow(s.r(), 1.4), s.rnd(0.05, 0.4), s.rnd(2200, 7500), 0.003)
      splinters(s, 6, 0.12, 0.7, 1200)
      s.thump(0, 0.3, 100, 70, 0.04)
    }
  ],
  person: [
    6,
    0.85,
    (s, v) => {
      PEOPLE[v](s)
      s.rasp(0, 0.16, 0.7, () => 0.3, hit(1))
    }
  ],
  cone: [
    3,
    0.6,
    (s, v) =>
      bounce(s, 0, 0.15 + 0.02 * v, 4, (at, g, i) => {
        s.thump(at, g, 330 + 40 * i, 178 + 26 * v, 0.045)
        s.ring(at, 0.5 * g, 415 + 60 * v, 0.035)
        s.ring(at, 0.22 * g, 1130, 0.014)
        s.noise(at, 0.012, 0.4 * g, 1900, 0.8, hit(2))
      })
  ],
  car: [
    3,
    0.9,
    (s, v) => {
      // the rivals are pencils: a fat hexagon of cedar, with tin round one end
      s.thump(0, 1.2, 110, 52, 0.09)
      s.struck(
        0,
        0.9,
        [235, 290, 200][v],
        0.06,
        BAR.concat([
          [1.5, 0.6],
          [3.6, 0.5]
        ]),
        0.4
      )
      s.struck(
        0.004,
        0.32,
        430,
        0.16,
        [
          [1, 0.8],
          [2.4, 0.9],
          [4.1, 0.8],
          [6.3, 0.6]
        ],
        0.4
      )
      s.noise(0, 0.09, 0.9, 1700, 0.5, hit(2), 800)
      splinters(s, 12, 0.3, 0.35, 1500)
      bounce(s, 0.12, 0.12, 4, (at, g) => s.struck(at, 0.3 * g, 520, 0.03, BAR, 0.5))
    }
  ],
  water: [
    3,
    0.95,
    (s) => {
      s.noise(0, 0.5, 0.9, 2600, 0.5, hit(1.8), 700)
      s.noise(0.05, 0.7, 0.3, 5200, 0.6, (u) => swell(u) * hit(1)(u))
      s.thump(0, 0.6, 120, 60, 0.06)
      for (let i = 0; i < 22; i++) {
        const at = 0.08 + 0.75 * s.r(),
          f = s.rnd(380, 1500),
          { o, sr } = s
        for (let j = 0, k = (at * sr) | 0, p = 0; j < sr * 0.03 && k < o.length; j++, k++) {
          p += (f * (1 + (j / sr) * 22)) / sr
          o[k] += 0.2 * sin(TAU * p) * exp((-j / sr) * 130)
        }
      }
    }
  ],
  bell: [
    2,
    3.6,
    (s, v) => {
      // hum, prime, tierce, quint, nominal: the minor third is what makes it a church
      const f = [293.7, 220][v]
      for (const [m, g, d] of [
        [0.5, 0.35, 1.5],
        [1, 0.6, 1.1],
        [1.2, 0.5, 0.9],
        [1.5, 0.25, 0.7],
        [2, 0.8, 0.75],
        [2.51, 0.25, 0.4],
        [2.67, 0.25, 0.35],
        [3.01, 0.35, 0.3],
        [4.17, 0.3, 0.2],
        [5.43, 0.2, 0.12],
        [6.8, 0.15, 0.08]
      ]) {
        s.ring(0, g, f * m, d)
        s.ring(0, g * 0.5, f * m * 1.0024 + 0.4, d)
      }
      s.noise(0, 0.01, 0.8, 3000, 0.7, hit(2))
      s.thump(0, 0.3, 140, 90, 0.03)
    }
  ],
  fruit: [
    3,
    0.6,
    (s, v) => {
      bounce(s, 0, 0.11, 4, (at, g) => {
        s.thump(at, g, 420 + 90 * v, 105, 0.03)
        s.noise(at, 0.07, 0.6 * g, 950, 1.2, hit(1.5), 380)
      })
      s.noise(0.01, 0.14, 0.5, 700, 2.5, (u) => hit(1)(u) * (0.5 + 0.5 * sin(TAU * 9 * u)), 1700)
    }
  ],

  // drawing layers, added on top of a hit
  rip: [
    4,
    0.5,
    (s, v) => {
      const len = 0.2 + 0.07 * v
      s.rasp(
        0,
        len,
        2.4,
        (u) => 0.22 + 0.55 * u,
        (u) => min(1, u * 14) * min(1, (1 - u) * 9) * (0.45 + 0.55 * abs(sin(TAU * (7 + 9 * u) * u)))
      )
      s.noise(0, len, 0.35, 1100, 0.7, late(0.8), 2600)
      s.noise(len - 0.02, 0.05, 0.4, 2000, 0.7, hit(2))
    }
  ],
  sticks: [
    3,
    1.5,
    (s) => {
      // the pen lines land: a handful of dry sticks, each bouncing to rest
      for (let i = 0; i < 15; i++) {
        const f = s.rnd(430, 1500),
          g = s.rnd(0.35, 1)
        bounce(s, 0.03 + 0.62 * pow(s.r(), 1.3), s.rnd(0.06, 0.15), 5, (at, e) => {
          s.struck(at, 0.4 * g * e, f, 0.02, BAR, 0.6)
          s.noise(at, 0.004, 0.12 * g * e, 2600, 0.8, hit(1))
        })
      }
    }
  ],
  boom: [
    2,
    0.6,
    (s, v) => {
      s.thump(0, 1, 92 + 14 * v, 38, 0.13)
      s.noise(0, 0.12, 0.35, 260, 0.7, hit(2))
    }
  ],

  // things that live in the drawings
  flutter: [
    3,
    1.7,
    (s, v) => {
      for (let b = 0; b < 4 + v; b++) {
        const f = s.rnd(8.5, 13),
          at = s.rnd(0, 0.28),
          g = s.rnd(0.5, 1)
        for (let k = 0; k < 14; k++) {
          const t = at + k / (f * (1 - 0.02 * k))
          if (t < 1.6) {
            s.noise(t, 0.055, g * pow(0.86, k), s.rnd(620, 1000), 0.7, swell, 420)
            s.thump(t, 0.1 * g * pow(0.82, k), 120, 90, 0.018)
          }
        }
      }
    }
  ], // birds going up
  meow: [3, 1.8, (s, v) => CAT[v](s)],
  purr: [
    1,
    2.6,
    (s) => {
      for (let t = 0, k = 0; t < 2.45; k++) {
        const out = t < 1.3,
          u = out ? t / 1.3 : (t - 1.3) / 1.15,
          g = sin(PI * min(1, u)) * (out ? 1 : 0.65)
        s.thump(t, g, out ? 104 : 122, out ? 80 : 96, 0.013)
        s.noise(t, 0.028, 0.5 * g, out ? 300 : 430, 1, hit(1.5))
        t += s.rnd(0.94, 1.06) / (out ? 24 : 26)
      }
    }
  ],
  blot: [
    2,
    1.9,
    (s) => {
      // a drop of ink the size of a car
      s.thump(0, 1.2, 190, 44, 0.15)
      s.noise(0, 0.32, 0.75, 720, 0.7, hit(1.6), 190)
      s.noise(0.02, 0.5, 0.3, 1300, 0.6, hit(2.2), 480)
      for (let i = 0; i < 6; i++) s.thump(0.16 + 0.1 * i + s.rnd(0, 0.03), 0.3 * pow(0.8, i), 130 + 40 * s.r(), 260 + 90 * s.r(), 0.028) // it settles, glugging
      for (let i = 0; i < 26; i++) {
        const t = 0.28 + 1.3 * pow(s.r(), 1.3)
        s.thump(t, 0.16 * (1.7 - t) * s.r(), s.rnd(520, 900), s.rnd(260, 420), 0.008)
        s.rasp(t, 0.012, 0.12, () => 0.1, hit(1))
      }
    }
  ],
  motor: [
    2,
    2.2,
    (s, v) => {
      // a big machine woken up
      s.ring(0, 0.5, 900, 0.006)
      s.thump(0.004, 0.5, 160, 90, 0.02)
      const { o, sr } = s,
        top = [98, 73.4][v]
      for (let i = (0.03 * sr) | 0, p = 0, y = 0, z = 0; i < o.length; i++) {
        const t = i / sr - 0.03,
          k = 1 - exp(-t / 0.55),
          g = min(1, t * 6) * min(1, (2.12 - t) * 1.6) * (0.55 + 0.45 * k)
        p += (top * (0.12 + 0.88 * k)) / sr
        const x = 2 * (p % 1) - 1 + 0.6 * sin(TAU * 11 * p) * (1 - 0.5 * k) + 0.12 * s.rnd()
        y += (x - y) * 0.06
        z += (y - z) * 0.09
        o[i] += 0.85 * g * z
      }
    }
  ],
  relay: [
    3,
    0.6,
    (s, v) => {
      for (const t of [
        [0, 0.11],
        [0, 0.07, 0.29],
        [0, 0.17, 0.21, 0.34]
      ][v])
        for (const [d, g] of [
          [0, 1],
          [0.004, 0.5],
          [0.0075, 0.25]
        ]) {
          s.ring(t + d, 0.8 * g, s.rnd(1050, 1250), 0.005)
          s.ring(t + d, 0.5 * g, 430, 0.01)
          s.noise(t + d, 0.003, 0.4 * g, 2600, 0.9, hit(1))
        }
    }
  ],
  barrier: [
    2,
    2.0,
    (s, v) => {
      // the arm goes up: a small motor, a dry hinge, a stop
      const { o, sr } = s
      for (let i = 0, p = 0, y = 0; i < 1.45 * sr; i++) {
        const t = i / sr
        p += ((128 + 14 * sin(TAU * 3.1 * t)) * min(1, 0.4 + t * 5)) / sr
        y += (2 * (p % 1) - 1 - y) * 0.05
        o[i] += 0.5 * y * min(1, t * 20) * min(1, (1.45 - t) * 12)
      }
      creak(s, 0.25, 0.9, 0.16, (u) => 38 + 30 * u, [
        [430 + 60 * v, 0.02],
        [980, 0.012]
      ])
      s.thump(1.46, 0.9, 150, 72, 0.05)
      s.struck(
        1.46,
        0.3,
        310,
        0.06,
        [
          [1, 1],
          [2.4, 0.6],
          [4.1, 0.3]
        ],
        0.5
      )
      bounce(s, 1.58, 0.09, 3, (at, g) =>
        s.struck(
          at,
          0.2 * g,
          340,
          0.03,
          [
            [1, 1],
            [2.4, 0.5]
          ],
          0.5
        )
      )
    }
  ],
  steam: [
    3,
    1.5,
    (s, v) => {
      s.noise(0, 0.9 + 0.2 * v, 0.8, 900, 0.9, (u) => min(1, u * 16) * pow(1 - u, 1.7), 1500)
      s.noise(0, 1.4, 0.35, 620, 0.7, (u) => min(1, u * 9) * pow(1 - u, 2.2), 380)
      s.ring(0, 0.3, 520, 0.012)
      s.thump(0, 0.25, 140, 90, 0.03)
    }
  ],
  splash: [
    3,
    1.5,
    (s) => {
      s.thump(0, 0.9, 130, 52, 0.1)
      s.noise(0, 0.7, 0.9, 1100, 0.7, hit(1.7), 360)
      s.noise(0.1, 1.0, 0.3, 1900, 0.8, (u) => swell(pow(u, 0.6)) * (1 - u), 1500)
      for (let i = 0; i < 34; i++) {
        const t = 0.15 + 1.2 * pow(s.r(), 1.2)
        s.thump(t, 0.2 * (1.5 - t) * s.r(), s.rnd(300, 620), s.rnd(620, 1300), 0.012)
      }
    }
  ],
  nib: [1, 2.2, (s) => nib(s, 1396.9)],
  nibM: [1, 2.2, (s) => nib(s, 1480)],
  creak: [
    3,
    1.2,
    (s, v) =>
      creak(s, 0, [0.9, 0.65, 1.1][v], 0.6, [(u) => 26 + 34 * u, (u) => 62 - 26 * u, (u) => 20 + 26 * sin(PI * u)][v], [
        [230 + 40 * v, 0.022],
        [540 + 70 * v, 0.014],
        [1080, 0.007]
      ])
  ],
  thud: [
    3,
    0.6,
    (s, v) => {
      s.thump(0, 1.2, 105 - 12 * v, 47, 0.085)
      s.noise(0, 0.12, 0.5, 340, 0.7, hit(2), 200)
      s.noise(0.02, 0.35, 0.1, 900, 0.6, hit(1.5), 500)
    }
  ],
  cheer: [
    2,
    2.0,
    (s, v) => {
      // nine small people with kazoos and one with a trumpet, delighted
      const C = [293.7, 349.2, 440, 523.3, 587.3]
      for (let k = 0; k < 7; k++) {
        const f = C[(k * 2 + v) % 5] * (k % 3 ? 1 : 0.5),
          at = s.rnd(0, 0.22),
          len = s.rnd(0.65, 1.15),
          up = s.rnd(0.03, 0.1)
        horn(
          s,
          at,
          len,
          (t) => f * (1 - 0.18 * exp(-t * 14) + up * sin((PI * t) / len)) * (1 + 0.012 * sin(TAU * 5.5 * t + k)),
          (t) => 0.35 + 0.6 * min(1, t * 6),
          k % 3 ? 0.35 : 0
        )
      }
      for (const k of s.o.keys()) s.o[k] *= 0.4
      for (let i = 0; i < 46; i++) {
        const t = 0.15 + 1.7 * s.r()
        s.noise(t, 0.03, 0.5 * (1.95 - t) * s.rnd(0.3, 1), s.rnd(900, 1500), 1.1, hit(2.4))
      }
      s.room(0.12)
    }
  ],
  taiko: [
    3,
    2.0,
    (s, v) => {
      const at = [[0, 1]],
        f = [73.4, 73.4, 98][v]
      if (v === 1) at.push([0.17, 0.7])
      for (const [t, g] of at) {
        s.thump(t, 1.2 * g, f * 1.5, f, 0.3)
        s.struck(
          t,
          0.4 * g,
          f,
          0.16,
          [
            [1.59, 1],
            [2.14, 0.7],
            [2.65, 0.5],
            [3.5, 0.3]
          ],
          0.5
        )
        s.noise(t, 0.03, 0.45 * g, 620, 0.8, hit(2))
        s.ring(t, 0.15 * g, 1150, 0.006)
      }
      s.room(0.14, 1.7)
    }
  ],
  chime: [
    3,
    2.8,
    (s, v) => {
      const N = [587.3, 659.3, 698.5, 880, 932.3, 1174.7, 1318.5]
      for (let i = 0, t = 0; i < 7; i++) {
        glass(s, t, 0.5 * s.rnd(0.4, 1) * pow(0.9, i), N[(i * [3, 2, 5][v] + v) % 7], 0.42)
        t += s.rnd(0.06, 0.34)
      }
    }
  ],
  woof: [3, 1.1, (s, v) => DOG[v](s)],
  monster: [3, 2.0, (s, v) => MONSTER[v](s)],
  roar: [3, 2.1, (s, v) => DINO[v](s)],
  rocket: [2, 3.4, (s, v) => liftoff(s, v)],
  lala: [
    3,
    1.85,
    (s, v) =>
      lala(
        s,
        [
          [293.66, 440, 369.99],
          [369.99, 329.63, 293.66],
          [440, 369.99, 329.63]
        ][v],
        [
          [-32, 41, -58],
          [28, -46, 35],
          [-38, 52, -30]
        ][v]
      )
  ],
  toll: [
    1,
    7.5,
    (s) => {
      // a church bell swinging, a stroke at each end of the swing: Math.sin(since * 3) in a mover keeps time with it
      for (let k = 0; k < 6; k++) {
        const t = 0.524 + 1.047 * k,
          g = exp(-0.3 * (t - 0.5)),
          f = 220 * (1 + 0.0016 * (k % 2 ? 1 : -1))
        for (const [m, a, d] of [
          [0.5, 0.35, 1.4],
          [1, 0.6, 1.0],
          [1.2, 0.5, 0.8],
          [1.5, 0.22, 0.6],
          [2, 0.7, 0.65],
          [2.51, 0.2, 0.35],
          [3.01, 0.25, 0.25],
          [4.17, 0.16, 0.14]
        ])
          s.ring(t, a * g * (k % 2 ? 0.85 : 1), f * m, d)
        s.noise(t, 0.008, 0.3 * g, 1900, 0.8, hit(2))
      }
    }
  ],

  // the car
  land: [
    2,
    0.7,
    (s, v) => {
      s.thump(0, 1.1, 84, 41, 0.1)
      s.thump(0.085, 0.6, 70, 44, 0.08)
      s.noise(0, 0.09, 0.5, 420, 0.7, hit(2))
      s.struck(
        0.012,
        0.16,
        310 + 50 * v,
        0.08,
        [
          [1, 1],
          [2.7, 0.8],
          [4.4, 0.7],
          [7.1, 0.4]
        ],
        0.5
      )
      s.noise(0.03, 0.12, 0.25, 1050, 9, hit(1), 820)
    }
  ],
  clunk: [
    3,
    0.25,
    (s, v) => {
      s.thump(0, 0.9, 150, 78, 0.028)
      for (const [at, g, f] of [
        [0, 0.45, 1180],
        [0.034 + 0.004 * v, 0.6, 860 + 60 * v]
      ]) {
        s.ring(at, g, f, 0.006)
        s.ring(at, g * 0.5, f * 2.3, 0.003)
        s.noise(at, 0.004, g * 0.5, 2300, 0.9, hit(1))
      }
    }
  ], // gears: a good ballpoint, clicked, with some weight behind it
  touch: [
    3,
    0.3,
    (s, v) => {
      s.ring(0, 0.5, 240 + 20 * v, 0.012)
      s.rasp(0, 0.24, 2.4, (u) => 0.15 * pow(1 - u, 0.8) + 0.02, hit(1.3), 0.2)
      s.noise(0, 0.2, 0.25, 700, 1.2, hit(1.6), 520)
    }
  ], // the pencil comes down on the page: a slide begins
  chirp: [
    3,
    0.4,
    (s, v) => {
      const { o, sr } = s,
        f = [980, 860, 1090][v]
      for (let i = 0, p = 0; i < 0.3 * sr; i++) {
        const t = i / sr
        p += (f * (1 - 0.9 * t + 0.35 * s.rnd())) / sr
        o[i] += tanh(2.2 * sin(TAU * p)) * 0.7 * min(1, t * 90) * pow(1 - t / 0.3, 1.4)
      }
      s.noise(0, 0.25, 0.5, 1500, 0.8, hit(1.5), 900)
    }
  ],
  spray: [
    3,
    0.6,
    (s) => {
      for (let i = 0; i < 130; i++) s.ring(0.5 * pow(s.r(), 1.5), s.rnd(0.1, 0.6), s.rnd(1400, 5200), s.rnd(0.002, 0.006))
      s.noise(0, 0.4, 0.4, 2300, 0.6, hit(1.8), 1300)
    }
  ],
  swell: [
    1,
    1.6,
    (s) => {
      s.noise(0, 1.5, 0.8, 300, 0.9, late(2.2), 3800)
      for (const f of [146.8, 220, 293.7, 440])
        for (let i = 0, { o, sr } = s; i < 1.5 * sr; i++) o[i] += 0.16 * sin((TAU * f * i) / sr) * late(2)(i / sr / 1.5)
    }
  ],

  // glass, for a slide held in the gold: one struck note (A5), and a rim that sings for ever (A4, loops without a seam)
  ting: [1, 2.6, (s) => glass(s, 0, 1, 880, 0.8)],
  rim: [
    1,
    4,
    (s) => {
      const { o, sr } = s
      for (const [f, g, b, h] of [
        [440, 1, 0.25, 0.5],
        [440.5, 0.7, 0.5, 0.4],
        [880, 0.2, 0.5, 0.6],
        [880.75, 0.16, 0.25, 0.5],
        [1320.25, 0.05, 0.75, 0.6]
      ])
        for (let i = 0; i < o.length; i++) {
          const t = i / sr
          o[i] += g * sin(TAU * f * t) * (1 - h * 0.5 + h * 0.5 * sin(TAU * b * t + f))
        }
    }
  ],

  // the desk
  sharpen: [
    2,
    1.7,
    (s, v) => {
      // three turns of the sharpener, and the shavings blown off
      for (let k = 0; k < 3; k++) {
        const at = k * (0.36 + 0.02 * v),
          n = 9 + v
        for (let i = 0; i < n; i++) {
          const t = at + (0.24 * i) / n
          s.rasp(t, 0.03, 0.9 * swell((i + 0.5) / n), () => 0.13, hit(0.8), 0.22)
          s.ring(t, 0.1, 520 + 14 * i, 0.007)
        }
        s.ring(at + 0.27, 0.18, 380, 0.01)
      }
      s.noise(1.16, 0.42, 0.42, 900, 0.7, (u) => swell(pow(u, 0.6)), 520)
    }
  ],
  flip: [
    2,
    1.0,
    (s, v) => {
      for (let k = 0, t = 0; k < 7; k++) {
        const g = 0.5 + 0.07 * k
        s.noise(t, 0.1, g, 700 + 70 * k, 1.0, swell, 1500)
        s.rasp(t + 0.01, 0.08, 0.5 * g, () => 0.16, swell, 0.22)
        s.thump(t + 0.09, 0.12, 170, 110, 0.012)
        t += 0.165 * pow(0.84, k) + 0.01 * v
      }
    }
  ], // the pages go by, for the replay
  tick: [
    3,
    0.09,
    (s, v) => {
      s.struck(0, 0.8, 1850 + 160 * v, 0.008, BAR, 0.4)
      s.noise(0, 0.004, 0.6, 5000, 0.8, hit(1))
      s.ring(0, 0.3, 420, 0.012)
    }
  ],
  select: [
    1,
    0.3,
    (s) => {
      s.ring(0, 0.6, 1500, 0.006)
      s.noise(0, 0.006, 0.8, 3600, 0.9, hit(1))
      s.struck(
        0.055,
        1,
        930,
        0.014,
        [
          [1, 1],
          [2.2, 0.8],
          [3.7, 0.5]
        ],
        0.3
      )
      s.noise(0.055, 0.008, 0.9, 4200, 0.8, hit(1))
      s.room(0.18)
    }
  ],
  back: [
    1,
    0.3,
    (s) => {
      s.struck(
        0,
        0.9,
        760,
        0.014,
        [
          [1, 1],
          [2.2, 0.7],
          [3.7, 0.4]
        ],
        0.3
      )
      s.noise(0, 0.008, 0.7, 2800, 0.8, hit(1))
      s.ring(0.06, 0.5, 1080, 0.006)
      s.room(0.18)
    }
  ],
  page: [
    2,
    0.5,
    (s, v) => {
      s.noise(0, 0.34, 0.8, 1300, 0.7, (u) => sin(PI * pow(u, 0.7)) * (0.7 + 0.3 * sin(TAU * (6 + v) * u)), 4200)
      s.rasp(0.03, 0.3, 0.9, (u) => 0.25 + 0.3 * u, swell)
      s.noise(0.3, 0.1, 0.8, 700, 0.7, hit(2), 420)
      s.thump(0.31, 0.3, 150, 95, 0.025)
    }
  ],
  stamp: [
    2,
    0.8,
    (s, v) => {
      s.noise(0, 0.03, 0.25, 1800, 1, late(1))
      s.thump(0.035, 1.3, 150 - 12 * v, 66, 0.055)
      s.struck(
        0.035,
        0.5,
        240,
        0.03,
        [
          [1, 1],
          [2.4, 0.6],
          [4.3, 0.4]
        ],
        0.4
      )
      s.noise(0.035, 0.03, 0.9, 900, 0.6, hit(2))
      s.noise(0.12, 0.05, 0.2, 2200, 1.4, swell)
      s.room(0.3, 1.15)
    }
  ],
  cap: [
    1,
    0.35,
    (s) => {
      s.thump(0, 0.8, 620, 330, 0.018)
      s.noise(0, 0.01, 0.8, 3000, 0.8, hit(1.5))
      s.ring(0.001, 0.5, 1320, 0.018)
      s.room(0.2)
    }
  ],
  undo: [
    2,
    0.6,
    (s, v) => {
      for (let i = 0; i < 4; i++) {
        const at = i * (0.12 + 0.01 * v)
        s.noise(at, 0.115, 0.9 - 0.12 * i, i & 1 ? 760 : 580, 1, swell)
        s.rasp(at, 0.11, 0.35, () => 0.12, swell)
        s.noise(at + 0.07, 0.03, 0.25, 1500, 9, swell, 1900)
      }
    }
  ],
  count: [
    1,
    0.5,
    (s) => {
      s.struck(0, 0.9, 587.3, 0.05, BAR, 0.8)
      s.ring(0, 0.4, 1174.7, 0.05)
      s.noise(0, 0.005, 0.8, 4000, 0.8, hit(1))
      s.thump(0, 0.4, 170, 110, 0.03)
      s.room(0.3)
    }
  ],
  go: [1, 1.5, (s) => go(s, 349.2)],
  goM: [1, 1.5, (s) => go(s, 370)],
  lap: [
    1,
    1.4,
    (s) => {
      for (const [at, g] of [
        [0, 1],
        [0.13, 0.8]
      ])
        for (const [m, a, d] of [
          [1, 0.8, 0.3],
          [2.01, 0.4, 0.2],
          [2.76, 0.5, 0.12],
          [5.4, 0.25, 0.05]
        ]) {
          s.ring(at, a * g, 1174.7 * m, d)
          s.ring(at, a * g * 0.5, 1174.7 * m * 1.004, d)
        }
      s.noise(0, 0.004, 0.6, 6000, 0.8, hit(1))
      s.room(0.15)
    }
  ],
  star: [1, 1.5, (s) => star(s, 698.5)],
  starM: [1, 1.5, (s) => star(s, 740)],
  deny: [
    1,
    0.45,
    (s) => {
      for (const [at, f] of [
        [0, 155.6],
        [0.13, 146.8]
      ]) {
        s.thump(at, 1, f * 1.4, f, 0.045)
        s.struck(
          at,
          0.3,
          f * 2,
          0.03,
          [
            [1, 1],
            [2.1, 0.5]
          ],
          0.5
        )
        s.noise(at, 0.015, 0.4, 1000, 0.7, hit(2))
      }
      s.room(0.15)
    }
  ],
  whoosh: [
    3,
    0.55,
    (s, v) => {
      s.noise(0, 0.5, 1, 480 + 80 * v, 0.9, (u) => sin(PI * pow(u, 1.4)), 2600)
      s.rasp(0.05, 0.4, 0.35, (u) => 0.15 + 0.5 * swell(u), swell)
    }
  ],
  draw: [
    3,
    0.55,
    (s, v) => {
      const sp = (u) => 0.05 + 0.24 * pow(sin(PI * pow(u, 0.8)), 1.3)
      s.rasp(0, 0.48, 3, sp, (u) => min(1, u * 30) * min(1, (1 - u) * 12))
      s.rasp(0, 0.48, 1.4, (u) => 2.3 * sp(u), swell)
      s.ring(0, 0.25, 330 + 40 * v, 0.02)
      s.ring(0.47, 0.12, 390, 0.015)
    }
  ],
  pluck: [
    1,
    1.0,
    (s) => {
      s.pluck(0, 0.8, 587.33, 0.8, 0.6)
      s.ring(0, 0.35, 1174.7, 0.11)
      s.ring(0, 0.16, 587.33 * 5.4, 0.02)
      s.noise(0, 0.004, 0.4, 4500, 0.8, hit(1))
    }
  ] // for word(): D5, moved by playback rate
}

export const NAMES = Object.keys(SOUNDS)
export const variants = (name) => SOUNDS[name][0]

export function bake(name, variant, sr) {
  const [, seconds, how] = SOUNDS[name]
  let seed = 7 + variant * 101
  for (const c of name) seed = Math.imul(seed, 31) + c.charCodeAt(0)
  const s = new Sheet(sr, seconds, dice(seed)),
    { o } = s
  how(s, variant)
  const n = o.length,
    tail = min(n, (sr * 0.02) | 0)
  let peak = 1e-9,
    dc = 0
  for (let i = 0; i < n; i++) {
    dc += (o[i] - dc) * 0.002
    o[i] -= dc
    if (i >= n - tail) o[i] *= (n - 1 - i) / tail
    peak = max(peak, abs(o[i]))
  }
  for (let i = 0; i < n; i++) o[i] /= peak
  return o
}

// The same file is its own worker, so baking never costs the game a frame.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: { sr, names } }) => {
    for (const name of names)
      for (let v = 0; v < variants(name); v++) {
        const x = bake(name, v, sr)
        self.postMessage({ name, v, x }, [x.buffer])
      }
    self.close()
  }
}
