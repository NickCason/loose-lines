// A sheet of tape and the things that make marks on it: struck, plucked, scraped, blown and spoken sounds, from arithmetic alone.
// foley.js and voices.js draw with these. Times are in seconds, pitches in hertz, decays are time constants.

export const TAU = Math.PI * 2
const { sin, cos, exp, tan, max, min, abs, pow, tanh, PI } = Math

// Smoothing amounts are written for 48 kHz; this is what they are at another rate
const at48 = (k, sr) => (sr === 48000 ? k : 1 - pow(1 - k, 48000 / sr))

export const dice = (seed) => () => {
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// One sheet of tape. Times in seconds, pitches in hertz, decays are time constants.
export class Sheet {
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
    soft = at48(soft, sr)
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
  soften(hz) {
    // take the haze off everything so far: nothing much is left an octave above hz
    const { o, sr } = this,
      g = tan((PI * hz) / sr),
      d = 1 / (1 + g * (g + 1.4))
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0, a = 0, b = 0; i < o.length; i++) {
        const v = (a + g * (o[i] - b)) * d,
          l = b + g * v
        a = 2 * v - a
        b = 2 * l - b
        o[i] = l
      }
  }
  fade(seconds) {
    const n = min(this.o.length, seconds * this.sr)
    for (let i = 1; i <= n; i++) this.o[this.o.length - i] *= 0.5 - 0.5 * cos((PI * i) / n)
  }
  space(wet, t60, size = 1, dark = 0.3) {
    // somewhere large: six long echoes that feed each other's silence, softened by two short ones. dark: how much each pass takes off the top
    const { o, sr } = this,
      sum = new Float32Array(o.length)
    for (const ms of [53.1, 61.7, 71.3, 83.9, 97.3, 109.1]) {
      const n = ((ms * size * sr) / 1000) | 0,
        line = new Float32Array(n),
        g = pow(0.001, (ms * size) / 1000 / t60)
      for (let i = 0, k = 0, low = 0; i < o.length; i++) {
        const y = line[k]
        low += (y - low) * (1 - dark)
        line[k] = o[i] + low * g
        sum[i] += y / 6
        if (++k === n) k = 0
      }
    }
    for (const ms of [5.3, 12.7]) {
      const n = ((ms * sr) / 1000) | 0,
        line = new Float32Array(n)
      for (let i = 0, k = 0; i < o.length; i++) {
        const y = line[k],
          x = sum[i] + 0.6 * y
        line[k] = x
        sum[i] = y - 0.6 * x
        if (++k === n) k = 0
      }
    }
    for (let i = 0; i < o.length; i++) o[i] += wet * 2.2 * sum[i]
  }
  tone(at, len, amp, pitch, shape, parts = [1]) {
    // a plain gliding tone. pitch(t) in hertz, shape(0..1), parts: how loud each harmonic is
    const { o, sr } = this,
      n = (len * sr) | 0
    for (let i = (at * sr) | 0, j = 0, p = 0; j < n && i < o.length; i++, j++) {
      p += pitch(j / sr) / sr
      let y = 0
      for (let k = 0; k < parts.length; k++) y += parts[k] * sin(TAU * p * (k + 1))
      o[i] += amp * y * shape(j / n) * min(1, j / 90) * min(1, (n - j) / 90)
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

export const hit = (p) => (u) => pow(1 - u, p),
  swell = (u) => sin(PI * u),
  late = (p) => (u) => pow(u, p) * min(1, (1 - u) * 12)
export const BAR = [
  [1, 1],
  [2.76, 0.55],
  [5.4, 0.3],
  [8.93, 0.14]
] // a stick, free at both ends

// A few bouncing knocks that get closer together
export const bounce = (s, at, gap, n, each) => {
  for (let i = 0, g = 1; i < n; i++) {
    each(at, g, i)
    at += gap
    gap *= 0.68
    g *= 0.62
  }
}

// Muted trumpet, or kazoo when buzz is up. pitch and mouth are functions of time in seconds; mouth 0 is shut, 1 wide open.
export function horn(s, at, len, pitch, mouth, buzz = 0, flutter = 0) {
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

// A big soft animal: a voice, three resonances that move, and a purr that can roll through it. shape(u) gives the resonances in hertz.
export function throat(s, at, len, pitch, shape, { air = 0.06, purr = () => 0, soft = 0.12 } = {}) {
  soft = at48(soft, s.sr)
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
export const path =
  (...p) =>
  (u) => {
    for (let i = 0; i < p.length - 2; i += 2)
      if (u < p[i + 2]) {
        const k = (u - p[i]) / (p[i + 2] - p[i])
        return p[i + 1] + (p[i + 3] - p[i + 1]) * k * k * (3 - 2 * k)
      }
    return p[p.length - 1]
  }

// A voice. The harmonics are added one by one and weighed by a mouth that moves, so nothing rings and nothing buzzes that should not.
// say() is what the mouth does: [seconds, vowel, loudness], ... pitch(t) is in hertz. rough is a growl in the throat, air is breath.
// VOWEL holds the resonances of a small child, MAN those of a grown one, who uses chant() instead.
export const VOWEL = {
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
export const MAN = {
  a: [700, 1120, 2550],
  e: [480, 1750, 2500],
  i: [300, 2200, 2900],
  o: [480, 820, 2450],
  u: [320, 760, 2300],
  m: [250, 900, 2200],
  n: [270, 1400, 2300]
}
const mouthOf =
  (vowels) =>
  (...k) =>
  (t) => {
    let i = 0
    while (i < k.length - 2 && t >= k[i + 1][0]) i++
    const [t0, a, g] = k[i],
      [t1, b, h] = k[i + 1],
      u = min(1, max(0, (t - t0) / (t1 - t0))),
      x = u * u * (3 - 2 * u),
      A = vowels[a],
      B = vowels[b]
    return [A[0] + (B[0] - A[0]) * x, A[1] + (B[1] - A[1]) * x, A[2] + (B[2] - A[2]) * x, g + (h - g) * x]
  }
export const say = mouthOf(VOWEL)
export const chant = mouthOf(MAN)
export function voice(s, at, len, amp, pitch, mouth, { air = 0.05, rough = 0 } = {}) {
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
export const huff = (s, at, len, amp, f, f2) => s.noise(at, len, amp, f, 1.3, swell, f2) // breath, in or out
export const giggle = (s, at, n, f, amp) => {
  for (let k = 0; k < n; k++) {
    const t = at + 0.125 * k + 0.012 * s.rnd(),
      h = f * (1 - 0.045 * k) * (1 + 0.03 * s.rnd())
    huff(s, t, 0.05, 0.1 * amp, 1500, 2100)
    voice(s, t + 0.035, 0.085, amp * pow(0.86, k), (q) => h * (1.1 - 1.4 * q), say([0, 'e', 0.4], [0.03, 'i', 1], [0.085, 'e', 0.2]), {
      air: 0.3
    })
  }
}

// Dry wood or rope under load: it sticks, slips, sticks. rate(u) is slips a second, knots are the resonances it speaks through.
export function creak(s, at, len, amp, rate, knots) {
  for (let t = 0; t < len; ) {
    const u = t / len,
      g = amp * swell(min(1, u * 1.1)) * s.rnd(0.5, 1)
    for (const [f, d] of knots) s.ring(at + t, g * s.rnd(0.6, 1), f * (1 + 0.1 * u), d)
    t += s.rnd(0.8, 1.2) / rate(u)
  }
}
export const GLASS = [
  [1, 1, 1.1],
  [2.005, 0.22, 0.6],
  [2.76, 0.1, 0.25],
  [4.1, 0.05, 0.12]
]
export const glass = (s, at, amp, f, d = 1) => {
  for (const [m, g, k] of GLASS) {
    s.ring(at, amp * g, f * m, d * k)
    s.ring(at, amp * g * 0.6, f * m * 1.0018 + 0.35, d * k * 0.9)
  }
  s.ring(at, amp * 0.08, 3100, 0.006)
}
export const splinters = (s, n, over, amp, f) => {
  for (let i = 0; i < n; i++) s.ring(pow(s.r(), 1.6) * over, amp * s.rnd(0.3, 1), f * s.rnd(0.7, 1.9), s.rnd(0.004, 0.018))
}

// Lips on metal. The harder it is blown the brighter it gets, so the start of a note has an edge and the end has none.
// fall: how many semitones it slides down as the breath goes. crack: it lands on the wrong partial for a moment
export function brass(s, at, len, amp, f, { bright = 0.6, fall = 0, crack = 0, vib = 0 } = {}) {
  const { o, sr } = s,
    n = (len * sr) | 0,
    K = min(22, ((sr * 0.42) / f) | 0),
    now = new Float32Array(K + 1),
    step = new Float32Array(K + 1)
  let p = 0,
    hz = f
  for (let i = (at * sr) | 0, j = 0; j < n && i < o.length; i++, j++) {
    if (!(j & 63)) {
      const t = j / sr,
        u = j / n,
        blow = min(1, t * 55) * (0.72 + 0.28 * exp(-t * 14)) * (1 - 0.35 * u),
        slope = 2.5 - 1.7 * bright * blow
      hz =
        f *
        pow(2, (-0.7 * exp(-t * 60) - fall * pow(max(0, (u - 0.45) / 0.55), 1.6)) / 12) *
        (1 + 0.006 * vib * sin(TAU * 5.4 * t) * min(1, t * 4))
      if (t < crack) hz *= 1.335
      for (let k = 1; k <= K; k++) {
        const q = k * hz,
          lift = 1 + 1.1 * exp(-(((q - 1250) / 700) ** 2))
        step[k] = (blow * lift * pow(k, -slope) - now[k]) / 64
      }
    }
    p += hz / sr
    p -= p | 0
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
    o[i] += amp * (y + 0.03 * s.rnd() * exp(-j / sr / 0.02)) * min(1, (n - j) / sr / 0.03)
  }
}
