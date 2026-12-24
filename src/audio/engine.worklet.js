// The car, one sample at a time. audioWorklet.addModule loads this file as it is, so it imports nothing.
// It has to be good company for an hour, so the rule is: warm, low and far back while nothing happens; closer when something does.
//   engine   two banks of a flat-plane V8, their pipes, the shake of the crank, breath, two shy turbos
//   tyres    a groan as the grip runs out, then a hand that shades with a soft pencil, the squeal as a colour under it
//   around   road, wind, the wall, five rivals that are pencils
//   tape     a few seconds of everything heard, which UNDO plays backwards
// With two players there are two of these. The second has no rivals and no tape, those belong to the race and not to a car.

const FS = sampleRate
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const mix = (a, b, t) => a + (b - a) * t
const ramp = (x, a, b) => {
  x = clamp((x - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const fall = (s) => Math.exp(-1 / (FS * s)) // per-sample factor for a decay time in seconds
const pole = (hz) => 1 - Math.exp((-6.2832 * hz) / FS) // one-pole low-pass amount for a corner in hertz
const sat = (x) => {
  x = clamp(x, -3, 3)
  return (x * (27 + x * x)) / (27 + 9 * x * x)
}
const sine = (p) => {
  p -= Math.floor(p)
  p = p * 2 - 1
  const y = 4 * p * (1 - Math.abs(p))
  return -y * (0.775 + 0.225 * Math.abs(y))
} // p in turns

let seed = 20261222
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) * 4.6566e-10

// Band-pass that stays stable while it is swept. Peak gain is 1.
class Band {
  constructor(hz, q) {
    this.a = this.b = 0
    this.set(hz, q)
  }
  set(hz, q) {
    const g = Math.tan((3.14159 * Math.min(hz, FS * 0.45)) / FS)
    this.k = 1 / q
    this.g = g
    this.d = 1 / (1 + g * (g + this.k))
  }
  run(x) {
    const v = (this.a + this.g * (x - this.b)) * this.d,
      l = this.b + this.g * v
    this.a = 2 * v - this.a
    this.b = 2 * l - this.b
    return v * this.k
  }
}

// A pencil point dragged over rough paper: random heights in space, read at the speed of the hand.
// The sound is the slope times the speed, so faster is both louder and brighter, as it is on real paper.
class Grain {
  constructor() {
    this.x = this.h = this.s = 0
  }
  run(step) {
    this.x += step
    if (this.x >= 1) {
      this.x -= this.x | 0
      const h = rnd()
      this.s = h - this.h
      this.h = h
    }
    return this.s * step
  }
}

// name:      squeal pencil roll rollHz every(m) thump thumpHz grains/m grain grainHz wet
const SURFACE = [
  /* asphalt  */ [1.0, 1.0, 0.5, 340, 9.0, 0.1, 62, 0.3, 0.06, 2400, 0],
  /* cobble   */ [0.3, 0.9, 0.6, 280, 0.19, 0.85, 98, 0, 0, 2000, 0],
  /* grass    */ [0.0, 0.7, 0.45, 230, 1.7, 0.3, 58, 9, 0.22, 3000, 0],
  /* wood     */ [0.5, 0.95, 0.5, 210, 0.95, 1.5, 88, 0, 0, 2000, 0],
  /* gravel   */ [0.0, 0.75, 0.7, 420, 0.7, 0.35, 70, 34, 0.8, 1900, 0],
  /* water    */ [0.0, 0.4, 0.3, 260, 3.0, 0.15, 60, 6, 0.35, 1100, 1],
  /* concrete */ [0.8, 1.0, 0.55, 420, 5.0, 0.7, 56, 0.2, 0.06, 2200, 0],
  /* sand     */ [0.0, 0.6, 0.5, 380, 6.0, 0.12, 60, 120, 0.3, 2300, 0]
]

const NAMES = [
  'rpm',
  'thr',
  'load',
  'gear',
  'speed',
  'slip',
  'drift',
  'ground',
  'surf',
  'boost',
  'scrape',
  'time',
  'cam',
  'edge',
  'gold',
  'duck',
  'side'
]
const RIVALS = [0, 1, 2, 3, 4].map((i) => ['g' + i, 'r' + i, 'p' + i])

// Cylinders in firing order. A flat crank fires left, right, left, right, so each bank is an even four; no two pots are quite alike.
const TRIM = [0.05, -0.04, -0.07, 0.06, 0.03, -0.08, -0.02, 0.07]
const LATE = [0.006, -0.009, -0.004, 0.011, -0.008, 0.003, 0.009, -0.006]
const PRIMARY = [0.5, 0.54].map((m) => Math.round(((2 * m) / 600) * FS)),
  TAIL = [1.24, 1.36].map((m) => Math.round(((2 * m) / 525) * FS))
const GROUND = [0.0031, 0.0037].map((s) => Math.round(s * FS)) // the road throws a little of it back, a moment later at each ear
const TAPE = 1 << 18
const OUT = 0.72

class Car extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const one = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' })
    return NAMES.map((n) => one(n, n === 'time' || n === 'ground' ? 1 : 0)).concat(
      ...RIVALS.map(([g, r, p]) => [one(g), one(r, 1), one(p)])
    )
  }

  constructor(options) {
    super()
    this.second = !!options?.processorOptions?.second
    this.side = 0
    this.l = new Float32Array(400)
    this.r = new Float32Array(400)
    this.rate = 1
    this.pos = 0
    this.live = 0
    this.gate = 1
    // engine
    this.hz = 15
    this.dhz = 0
    this.acc = 0
    this.gap = 1
    this.cyl = 0
    this.crank = 0
    this.half = 0
    this.cycle = 0
    this.drift1 = this.driftTo = 0
    this.lope = 0
    this.walk = 0
    this.slow = [0, 0]
    this.fast = [0, 0]
    this.lp = [0, 0]
    this.pl = [0, 0]
    this.po = [0, 0]
    this.t1 = [0, 0]
    this.t2 = [0, 0]
    this.f1 = [0, 0]
    this.f2 = [0, 0]
    this.pop = [0, 0]
    this.prim = [new Float32Array(256), new Float32Array(256)]
    this.tail = [new Float32Array(1024), new Float32Array(1024)]
    this.road = new Float32Array(512)
    this.rl = 0
    this.w = 0
    this.thr =
      this.on =
      this.boost =
      this.cam =
      this.idle =
      this.gulp =
      this.drama =
      this.away =
      this.duck =
      this.burble =
      this.blip =
      this.cutFor =
      this.stut =
        0
    this.dry = false
    this.sighAt = -9
    this.t = 0
    this.hoom = [new Band(190, 2.5), new Band(410, 3)]
    this.inPulse = 0
    this.nA = this.nB = 0
    this.chest = new Band(92, 1.3)
    this.belly = new Band(205, 1.4)
    this.throat = new Band(520, 1.8)
    this.spool = this.whA = this.whB = this.sigh = this.fl = 0
    this.flHz = 10
    this.air = new Band(800, 0.8)
    this.sighAir = new Band(700, 1.2)
    this.pour = new Band(620, 0.9)
    this.bub = new Band(420, 9)
    this.bubAt = 0
    // tyres
    this.surf = SURFACE[0].slice()
    this.slip = this.drift = this.speed = this.scrape = this.edge = this.gold = 0
    this.hand = [0, 1].map((i) => ({
      ph: i * 0.45,
      dir: 1,
      len: 1,
      amp: 1,
      left: 5,
      rest: 0,
      a: new Grain(),
      b: new Grain(),
      top: new Band(1900, 0.7),
      wood: new Band(i ? 260 : 215, 3),
      y1: 0,
      y2: 0
    }))
    this.sA = 0
    this.sB = 0.4
    this.wA = this.wB = this.wAt = this.wBt = 0
    this.wN = 0
    this.gr = 0
    this.grLp = 0
    this.hush = new Band(1100, 0.7)
    this.moan = new Band(300, 1.2)
    this.breath = new Band(560, 2)
    this.sing = new Band(880, 14)
    // around
    this.roll = this.windL = this.windR = this.wl = this.wr = 0
    this.axF = this.axR = this.bk = 0
    this.bump = new Band(80, 4)
    this.knock = new Band(420, 2)
    this.pebA = new Band(2000, 3)
    this.pebB = new Band(2600, 3)
    this.wet = new Band(700, 0.6)
    this.slosh = 0
    this.wall = [new Band(330, 5), new Band(760, 7), new Band(1460, 6)]
    this.wg = new Grain()
    this.wc = 0
    this.riv = RIVALS.map((_, i) => ({
      g: 0,
      r: 1,
      p: 0,
      ph: i * 0.19,
      dir: 1,
      hum: i * 0.3,
      n: new Grain(),
      band: new Band([2700, 2300, 1900, 1400, 1000][i], 0.9),
      y: 0
    }))
    this.dcL = this.dcR = 0
    // tape
    this.tape = new Float32Array(this.second ? 0 : TAPE)
    this.tw = 0
    this.kept = 0
    this.back = 0
    this.tp = 0
    this.rub = 0
    this.rubTone = new Band(480, 1)
    this.rubSq = new Band(980, 7)
    this.port.onmessage = (e) => {
      const m = e.data
      if (m.shift > 0) {
        this.cutFor = FS * 0.07
        this.pop[0] += 0.35 * this.on
        this.pop[1] += 0.3 * this.on
      } else if (m.shift < 0) this.blip = 0.7
      if (m.pop) {
        this.pop[0] += 1.2 * m.pop
        this.pop[1] += m.pop
        this.burble = 1
      }
      if (m.solo) this.solo = m.solo // tools only: hear one part
      if (m.stop) this.dead = true
    }
  }

  process(inputs, outputs, p) {
    if (this.dead) return false
    const L = outputs[0][0],
      R = outputs[0][1] || L,
      n = L.length,
      hit = inputs[0]
    const ts = p.time[0],
      rewind = ts < 0

    // Slow motion: the whole car is synthesised at a lower rate and stretched, so pipes and noise drop with the pitch.
    const want = ts <= 0 || ts >= 1 ? 1 : 0.5 + 0.5 * clamp((ts - 0.3) / 0.7)
    this.rate += (want - this.rate) * 0.025
    if (Math.abs(want - this.rate) < 1e-4) this.rate = want
    const liveTo = rewind || ts === 0 ? 0 : 1,
      live0 = this.live
    this.live += (liveTo - this.live) * 0.12
    const m = Math.floor(this.pos + this.rate * n),
      l = this.l,
      r = this.r
    if (m > 0) {
      for (let i = 2; i < m + 2; i++) l[i] = r[i] = 0
      this.control(p, m)
      const s = this.solo
      if (!s || s === 'engine') this.engine(m)
      if (!s || s === 'tyres') this.tyres(m)
      if (!s || s === 'around') this.around(m)
      for (let i = 2; i < m + 2; i++) {
        this.dcL += (l[i] - this.dcL) * 0.003
        this.dcR += (r[i] - this.dcR) * 0.003
        l[i] = OUT * (l[i] - this.dcL)
        r[i] = OUT * (r[i] - this.dcR)
      }
    }
    // Two cars share the room that one had: each stands to its side and a little further back. What is hit keeps its own place, so this comes before the hits.
    const side0 = this.side
    this.side += (clamp(p.side[0], -1, 1) - side0) * 0.05
    for (let i = 0, x = this.pos; i < n; i++) {
      const at = mix(side0, this.side, i / n),
        g = mix(live0, this.live, i / n) * (1 - 0.5 * Math.abs(at))
      x += this.rate
      const k = x | 0,
        f = x - k
      L[i] = (l[k] + (l[k + 1] - l[k]) * f) * g * (at > 0 ? 1 - at : 1)
      R[i] = (r[k] + (r[k + 1] - r[k]) * f) * g * (at < 0 ? 1 + at : 1)
    }
    this.pos += this.rate * n - m
    l[0] = l[m]
    l[1] = l[m + 1]
    r[0] = r[m]
    r[1] = r[m + 1]
    this.gate += ((rewind ? 0 : 1) - this.gate) * 0.12 // hits go on through a pause, but not backwards
    if (hit && hit.length) {
      const a = hit[0],
        b = hit[1] || a
      for (let i = 0; i < n; i++) {
        L[i] += a[i] * this.gate
        R[i] += b[i] * this.gate
      }
    }
    if (!this.second) this.reel(L, R, n, rewind, -ts)
    return true
  }

  control(p, m) {
    const e = (x) => 1 - Math.exp(-m / (FS * x)),
      near = e(0.03),
      mid = e(0.06),
      slow = e(0.16)
    const thr = clamp(p.thr[0]),
      load = clamp(p.load[0], -1, 1),
      rpm = clamp(p.rpm[0], 0, 1.05),
      down = clamp(p.ground[0])
    this.t += m / FS
    const cutting = this.cutFor > 0
    if (cutting) this.cutFor -= m
    this.blip *= Math.exp(-m / (FS * 0.12))
    const gas = cutting ? thr * 0.25 : Math.max(thr, this.blip * 0.6)
    const tip = clamp((gas - this.thr) * 1.3)
    this.gulp = Math.max(this.gulp * Math.exp(-m / (FS * 0.22)), tip)
    this.thr += (gas - this.thr) * near
    this.on += (clamp(0.66 * gas + 0.44 * load * (gas > 0.02 ? 1 : 0)) - this.on) * near
    this.boost += (clamp(p.boost[0]) - this.boost) * mid
    this.cam += (clamp(p.cam[0]) - this.cam) * slow
    this.duck += (clamp(p.duck[0]) - this.duck) * mid
    this.idle += ((1 - ramp(rpm, 0.04, 0.24)) * (1 - ramp(thr, 0.05, 0.4)) - this.idle) * mid

    this.speed += (Math.abs(p.speed[0]) - this.speed) * mid
    this.slip += (clamp(p.slip[0]) * down - this.slip) * e(0.045)
    this.drift += (clamp(p.drift[0]) * down - this.drift) * slow
    this.edge += (clamp(p.edge[0], 0, 1.5) * down - this.edge) * mid
    this.gold += (clamp(p.gold[0]) - this.gold) * e(0.2)
    this.scrape += (clamp(p.scrape[0]) - this.scrape) * near
    this.down = down

    // How much is going on. A foot held flat on a straight is soon not news, and the engine steps back; a slide, a lift or a new push brings it near.
    this.away = ramp(this.slip, 0.04, 0.5) * ramp(this.speed, 2, 8)
    const news = clamp(0.9 * this.away + 0.7 * this.gulp + 0.8 * this.boost + 0.45 * ramp(Math.abs(gas - this.was || 0), 0.15, 0.6))
    this.was = (this.was || 0) + (gas - (this.was || 0)) * e(0.6)
    this.drama += (news - this.drama) * (news > this.drama ? e(0.12) : e(1.6))

    // Limiter: it leans on the soft stop twelve times a second.
    const lim = rpm > 0.985 && thr > 0.3
    this.stut = lim ? (this.stut + (m * 12) / FS) % 1 : 0
    this.dry = lim && this.stut > 0.55
    const revs = ((900 + 6400 * rpm) * (1 + 0.05 * this.boost + 0.05 * this.blip * (1 - rpm))) / 60
    this.dhz = ((revs - this.hz) * near) / m

    // turbos: slow to wake; when the foot comes off a full one it sighs, but not at every gear change
    const spin = clamp(gas * (0.2 + 0.9 * rpm) + 0.1 * rpm + 0.15 * this.boost)
    this.spool += (spin - this.spool) * e(spin > this.spool ? mix(0.9, 0.35, rpm) : 0.5)
    if (thr < 0.12 && this.spool > 0.5 && this.t - this.sighAt > 2.4) {
      this.sighAt = this.t
      this.sigh = this.spool
      this.fl = 0
      this.flHz = 21
      this.burble = this.spool
    }
    this.sigh *= Math.exp(-m / (FS * (thr > 0.35 ? 0.05 : 0.26)))
    if (this.sigh < 0.002) this.sigh = 0
    this.burble *= Math.exp(-m / (FS * (thr > 0.2 ? 0.05 : 0.7)))
    this.flHz = Math.max(8, this.flHz * Math.exp(-m / (FS * 0.7)))
    this.air.set(420 + 700 * this.spool, 0.8)
    this.sighAir.set(330 + 800 * this.sigh, 1.1)

    const row = SURFACE[clamp(Math.round(p.surf[0]), 0, 7)],
      s = this.surf
    for (let i = 0; i < 11; i++) s[i] += (row[i] - s[i]) * mid
    for (let i = 0; i < 5; i++) {
      const o = this.riv[i],
        [g, q, pan] = RIVALS[i]
      o.g += (p[g][0] - o.g) * mid
      o.r += (p[q][0] - o.r) * mid
      o.p += (clamp(p[pan][0], -1, 1) - o.p) * mid
    }
  }

  fire(frac) {
    const c = (this.cyl = (this.cyl + 1) & 7),
      b = c & 1,
      on = this.on,
      idle = this.idle
    if (c === 0) this.walk += (rnd() - this.walk) * 0.35
    // Idle: strong and weak cycles alternate and the crank hunts after them.
    this.cycle = (this.cycle + 0.0625 * (1 + 0.16 * this.walk)) % 1
    this.lope = Math.sin(6.2832 * this.cycle) + 0.35 * Math.sin(12.566 * this.cycle + 1 + this.walk)
    if ((c & 3) === 0) this.driftTo = rnd() // no two turns push equally hard
    let s = 0.5 + 0.5 * Math.pow(on, 1.2) + 0.1 * idle
    s *= 1 + TRIM[c] * (1 + on) + rnd() * (0.05 + 0.07 * idle)
    s *= 1 + idle * 0.34 * this.lope
    if (this.dry) s *= 0.4
    if (this.burble > 0.03 && rnd() * 0.5 + 0.5 < 0.055 * this.burble) this.pop[b] += (0.35 + 0.8 * Math.abs(rnd())) * this.burble
    this.slow[b] += s * (1 - frac * (1 - this.kS))
    this.fast[b] += s * (1 - frac * (1 - this.kF))
    this.inPulse -= 1 + TRIM[7 - c]
    this.gap = 1 + LATE[(c + 1) & 7] * (0.6 + idle) + rnd() * (0.002 + 0.02 * idle)
  }

  engine(m) {
    const { l, r, slow, fast, lp, pl, po, t1, t2, f1, f2, pop, prim, tail, road } = this,
      { on, thr, idle, boost, spool, gulp, drama, cam } = this
    const rev = clamp(this.hz / 122),
      deg = 1 / (360 * this.hz)
    this.kS = fall(0.0003 + 25 * deg)
    this.kF = fall(0.0001 + 5 * deg * mix(1.7, 1, on))
    const turbine = pole(420 + 500 * rev + 500 * idle + 1500 * on),
      open = pole(430 + 420 * rev + 700 * idle + on * (560 + 620 * drama)),
      kPop = fall(0.0035)
    const drive = (0.8 + 0.5 * on) * Math.pow(100 / this.hz, 0.8),
      growl = (0.14 + 0.44 * on) * (1 - 0.8 * ramp(rev, 0.45, 0.9)) * (1 - idle),
      level = (0.34 + 0.66 * drama) * (1 - 0.45 * this.duck) * (1 - 0.3 * this.away)
    // loudness: up a little with the revs, a gentle step between coasting and pulling
    const ex = level * mix(1, 0.8, cam) * (0.55 + 0.45 * rev) * (1.5 - 0.5 * on + 1.1 * idle) * 0.42,
      shake = level * (0.45 + 0.3 * on + 0.25 * rev) * 0.06 * (1 + 0.5 * idle)
    const breath = level * 0.13 * (0.4 + 0.6 * on),
      pull = level * (0.05 * thr + 0.42 * gulp) * mix(0.16, 0.3, cam),
      kIn = fall(0.0012 + 0.03 / this.hz)
    const wh = (700 + 1900 * Math.pow(spool, 1.4)) / FS,
      whAmt = 0.0035 * spool * spool * level,
      airAmt = 0.03 * spool * on * level,
      sighAmt = 0.16 * Math.min(1, this.sigh * 1.5),
      pourAmt = boost * 0.085
    let w = this.w
    for (let i = 2; i < m + 2; i++) {
      this.hz += this.dhz
      const df = (4 * this.hz * (1 + idle * 0.03 * this.lope)) / FS
      this.acc += df
      if (this.acc >= this.gap) {
        this.acc -= this.gap
        this.fire(this.acc / df)
      }
      if ((this.crank += this.hz / FS) >= 1) this.crank -= 1
      if ((this.half += this.hz / FS / 2) >= 1) this.half -= 1
      this.drift1 += (this.driftTo - this.drift1) * 0.0006
      const n = rnd(),
        hush = 1e-9 * n // keeps quiet filters off denormal numbers, which cost 50 times as much
      this.nA += (n - this.nA) * 0.07
      this.nB += (rnd() - this.nB) * 0.05

      let sum = 0,
        side = 0,
        puff = 0
      for (let b = 0; b < 2; b++) {
        const a = slow[b],
          q = fast[b]
        slow[b] = a * this.kS
        fast[b] = q * this.kF
        const x = a - q
        puff += x
        // primary, turbine, then the tail pipe with its open end
        const P = prim[b]
        lp[b] += (P[(w - PRIMARY[b]) & 255] - lp[b]) * 0.4
        const y = x - 0.5 * lp[b]
        P[w & 255] = y
        t1[b] += (y - t1[b]) * turbine
        t2[b] += (t1[b] - t2[b]) * turbine
        const Q = tail[b]
        pl[b] += (Q[(w - TAIL[b]) & 1023] - pl[b]) * 0.3
        pop[b] = pop[b] * kPop + hush
        const z = t2[b] + pop[b] - 0.5 * pl[b]
        Q[w & 1023] = z
        const o = sat((z - 0.925 * po[b]) * drive * 2.2)
        po[b] = z
        f1[b] += (o - f1[b]) * open
        f2[b] += (f1[b] - f2[b]) * open
        if (b) {
          sum += 0.26 * f2[b]
          side -= 0.62 * f2[b]
        } else {
          sum += f2[b]
          side += 0.6 * f2[b]
        }
      }
      // the crank shakes the shell twice a turn (flat cranks do), and once a turn a little: this is the warmth
      const c2 = sine(this.crank * 2 + 0.1),
        c1 = sine(this.crank)
      let e =
        ex * (sum + 1.1 * this.chest.run(sum) + 0.9 * this.belly.run(sum) + 0.7 * this.throat.run(sum)) +
        shake * (c2 + 0.5 * c1 + 0.25 * c2 * c2)
      e *= 1 + growl * (0.62 * sine(this.half) + 0.5 * sine(this.crank + 0.3) + 0.8 * this.drift1)
      e += breath * puff * this.nA
      // a push on the throttle: the intakes say hoom
      this.inPulse *= kIn
      const ip = this.inPulse * pull + hush
      e += 1.6 * this.hoom[0].run(ip) + 1.1 * this.hoom[1].run(ip)
      // turbos: air more than whistle, then the sigh
      let a = airAmt * this.air.run(n)
      if (this.sigh > 0) {
        if ((this.fl += this.flHz / FS) >= 1) this.fl -= 1
        const k = this.fl < 0.66 ? Math.sin(4.76 * this.fl) : 0
        a += sighAmt * (0.35 + 0.9 * k * k) * this.sighAir.run(n)
      }
      // boost: ink poured from the bottle, round bubbles in a soft stream
      if (pourAmt > 1e-4) {
        if (--this.bubAt <= 0) {
          this.bubAt = (FS * (0.05 + 0.05 * Math.abs(rnd()))) | 0
          this.bub.set(260 + 260 * Math.abs(rnd()), 10)
          this.bub.a += 0.5
        }
        a += pourAmt * (0.8 * this.pour.run(n) + 1.4 * this.bub.run(hush))
      }
      if ((this.whA += wh) >= 1) this.whA -= 1
      if ((this.whB += wh * 1.013) >= 1) this.whB -= 1

      const L = e + ex * 0.45 * side + a + whAmt * sine(this.whA),
        R = e - ex * 0.45 * side + 0.9 * a + whAmt * sine(this.whB)
      road[w & 511] = e
      this.rl += (road[(w - GROUND[0]) & 511] - this.rl) * 0.35
      l[i] += L + 0.34 * this.rl
      r[i] += R + 0.34 * (0.5 * this.rl + 0.5 * road[(w - GROUND[1]) & 511])
      w++
    }
    this.w = w & 0xffffff
  }

  tyres(m) {
    const { l, r, slip, drift, edge, gold, surf } = this,
      v = this.speed
    // The groan of rubber near its limit comes first. It is there before anything moves, and hands over to the pencil when the tail goes.
    const warn = ramp(edge, 0.55, 1.1) * ramp(v, 5, 14) * (1 - 0.75 * ramp(slip, 0.2, 0.5)),
      lead = surf[1] * ramp(slip, 0.03, 0.42) * (0.72 + 0.28 * drift) * ramp(v, 1, 7)
    if (warn < 1e-3 && lead < 1e-3) return
    const groan = 0.42 * warn * warn * (0.35 + 0.65 * surf[0]),
      hush = 0.1 * warn,
      gHz = 104 + 62 * warn + 0.5 * v
    this.hush.set(520 + 520 * warn, 0.7)
    this.moan.set(430 + 260 * warn, 1.4)
    const sq = 0.007 * surf[0] * ramp(slip, 0.4, 0.95) * ramp(v, 6, 14) * (1 - 0.6 * gold),
      sHz = 430 + 90 * ramp(slip, 0.3, 0.8) + 2.2 * Math.min(v, 45),
      kW = pole(6)
    this.breath.set(sHz, 3)
    // The hand: four to seven strokes a second, never more; in the gold the shading becomes one long confident line.
    const pace = mix(3.6, 6.9, 1 - Math.exp(-v / 18)) * (1 + 0.12 * slip) * mix(1, 0.36, gold),
      press = 0.76 + 0.2 * slip,
      body = 0.215 * lead * (1 - 0.35 * gold)
    for (let i = 2; i < m + 2; i++) {
      const n1 = rnd(),
        n2 = rnd()
      let L = 0,
        R = 0
      if (--this.wN <= 0) {
        this.wN = (FS * (0.06 + 0.06 * (rnd() + 1))) | 0
        this.wAt = rnd()
        this.wBt = rnd()
      }
      this.wA += (this.wAt - this.wA) * kW
      this.wB += (this.wBt - this.wB) * kW
      if (hush > 1e-4) {
        if ((this.gr += (gHz * (1 + 0.05 * this.wA + 0.25 * n1)) / FS) >= 1) this.gr -= 1
        this.grLp += ((this.gr < 0.55 ? 1 - this.gr * 1.8 : 0) - 0.27 - this.grLp) * 0.06
        const y = hush * this.hush.run(n2) + groan * (0.7 + 0.5 * this.wB) * (0.25 * this.grLp + 1.5 * this.moan.run(this.grLp))
        L += y
        R += y
      }
      if (sq > 1e-5) {
        this.sA += (sHz * (1 + 0.035 * this.wA + 0.3 * n1)) / FS
        this.sB += (sHz * 1.017 * (1 + 0.035 * this.wB + 0.3 * n2)) / FS
        this.sA -= this.sA | 0
        this.sB -= this.sB | 0
        const h = 1.6 * this.breath.run(n1),
          a = sine(this.sA),
          b = sine(this.sB)
        L += sq * (0.75 + 0.5 * this.wB) * (a + 0.25 * a * a + h)
        R += sq * (0.75 + 0.5 * this.wA) * (b + 0.25 * b * b + h)
      }
      for (let k = 0; k < 2; k++) {
        const g = k ? 0.4 * body * drift * (1 - gold) : body
        if (g < 1e-4) continue
        const q = this.hand[k]
        if (q.rest > 0) {
          q.rest--
          q.y1 *= 0.995
          q.y2 += (q.y1 - q.y2) * 0.3
          const y = g * q.wood.run(1e-9 * n1)
          L += y
          R += y
          continue
        }
        q.ph += (pace * q.len * (k ? 0.78 : 1)) / FS
        let tap = 0
        if (q.ph >= 1) {
          // turn round. Every so often the hand lifts, moves along, and starts a new patch
          q.ph -= 1
          q.dir = -q.dir
          q.len = 1 + 0.13 * rnd()
          q.amp = (q.dir > 0 ? 1.1 : 0.82) * (1 + 0.16 * rnd())
          tap = 0.5
          if (--q.left <= 0) {
            q.left = (6 + (rnd() + 1) * 3) | 0
            q.rest = (FS * (0.05 + 0.04 * Math.abs(rnd())) * (1 - gold)) | 0
            q.amp *= 1.12
            tap = 0.9
          }
          q.top.set((q.dir > 0 ? 1750 : 1400) * (1 + 0.1 * rnd()), 0.7)
        }
        const u = q.ph,
          x = 1 - u,
          flick = 6.75 * u * x * x,
          line = Math.min(1, 7 * u, 7 * x),
          move = mix(flick, 0.62 * line, gold),
          step = move * (0.055 + 0.045 * press) * (48000 / FS)
        const raw = (1.5 * q.a.run(step) + 0.6 * q.b.run(step * 2.3)) * q.amp
        q.y1 += (raw - q.y1) * 0.3
        q.y2 += (q.y1 - q.y2) * 0.36
        const y =
          g *
          press *
          (3.6 * q.top.run(q.y2) + 1.0 * q.y2 + 0.1 * q.wood.run(9 * q.y2 + tap) + gold * 0.45 * this.sing.run(q.y2 * (k ? 0 : 1)))
        // the sound follows the hand across the page
        const at = (q.dir > 0 ? u : x) - 0.5,
          z = (k ? -0.5 : 0.62) * at
        L += y * (1 - z)
        R += y * (1 + z)
      }
      l[i] += L
      r[i] += R
    }
  }

  around(m) {
    const { l, r, surf } = this,
      v = this.speed * this.down,
      fast = Math.min(v / 50, 1.2)
    const roll = 0.1 * surf[2] * fast,
      kRoll = pole(surf[3] * (0.4 + 0.8 * fast)),
      stepF = v / surf[4] / FS,
      thump = 0.5 * surf[5] * Math.min(v / 18, 1.1),
      pebble = ((surf[7] * v) / FS) * 0.5,
      wetAmt = 0.1 * surf[10] * Math.min(v / 14, 1.3)
    const wind = 0.085 * Math.pow(Math.min(this.speed / 55, 1.15), 2),
      kWind = pole(150 + 330 * fast),
      scr = 0.5 * this.scrape * Math.min(0.35 + this.speed / 26, 1.3)
    this.bump.set(surf[6], 3)
    this.knock.set(surf[6] * 4.3, 1.6)
    for (let i = 2; i < m + 2; i++) {
      const n1 = rnd(),
        n2 = rnd(),
        hush = 1e-9 * n1
      this.roll += (n1 - this.roll) * kRoll
      this.windL += (n1 - this.windL) * kWind
      this.windR += (n2 - this.windR) * kWind
      this.wl += (this.windL - this.wl) * kWind
      this.wr += (this.windR - this.wr) * kWind
      let L = roll * 2 * this.roll + wind * 2.6 * this.wl,
        R = roll * 2 * this.roll + wind * 2.6 * this.wr
      // joints and stones, under the front axle and then the rear
      let th = 0
      if ((this.axF += stepF) >= 1) {
        this.axF -= 1
        this.axR = (2.64 / surf[4]) % 1 || 0.5
        th = 1
        this.bk = 1
      }
      if (this.bk && this.axF >= this.axR) {
        this.bk = 0
        th += 0.8
      }
      th *= thump * (0.7 + 0.45 * n2)
      const road = 4.2 * this.bump.run(th + hush) + 1.1 * this.knock.run(th + hush)
      L += road
      R += road
      if (pebble > 1e-6) {
        let a = hush,
          b = hush
        if (n1 * 0.5 + 0.5 < pebble) {
          a = rnd() * surf[8]
          this.pebA.set(surf[9] * (1 + 0.45 * rnd()), 3)
        }
        if (n2 * 0.5 + 0.5 < pebble) {
          b = rnd() * surf[8]
          this.pebB.set(surf[9] * (1.2 + 0.5 * rnd()), 3)
        }
        const s = 0.9 + 1.6 * this.slip
        L += s * this.pebA.run(a)
        R += s * this.pebB.run(b)
      }
      if (wetAmt > 1e-3) {
        this.slosh += (n2 - this.slosh) * 0.0004
        const s = wetAmt * (0.8 + 22 * this.slosh) * this.wet.run(n1)
        L += s
        R += 0.85 * s
      }
      if (scr > 1e-3) {
        // the wall is board: a dull drag with a wobble in it
        this.wc += (n2 - this.wc) * 0.003
        const x = this.wg.run(0.07 + 0.05 * scr) * scr * (0.7 + 9 * Math.abs(this.wc)),
          s = 0.25 * x + 1.2 * this.wall[0].run(x) + 1.5 * this.wall[1].run(x) + 0.7 * this.wall[2].run(x)
        L += s
        R += 0.8 * s
      }
      // the rivals draw their own lines: quick light strokes, hard pencils high and thin, soft ones low and broad, with a small hum inside
      for (let k = 0; k < 5 && !this.second; k++) {
        const o = this.riv[k]
        if (o.g < 1e-4) continue
        if ((o.ph += o.r / FS) >= 1) {
          o.ph -= 1
          o.dir = 0.8 + 0.3 * rnd()
        }
        if ((o.hum += (o.r * 9.5) / FS) >= 1) o.hum -= 1
        const u = o.ph,
          h = 6.75 * u * (1 - u) * (1 - u)
        o.y += (o.n.run(0.085 * h) * o.dir - o.y) * 0.4
        const y = o.g * (5 * o.band.run(o.y) + 0.05 * sine(o.hum))
        L += y * (1 - o.p)
        R += y * (1 + o.p)
      }
      l[i] += L
      r[i] += R
    }
  }

  // Tape. Recording while time runs forwards; when it runs backwards, play from the head back, and leave the head there.
  reel(L, R, n, rewind, speed) {
    const tape = this.tape
    if (!rewind) {
      if (this.back > 0) {
        this.tw = Math.floor(this.tp) & (TAPE - 1)
        this.back = 0
      }
      for (let i = 0; i < n; i++) {
        tape[this.tw] = 0.5 * (L[i] + R[i])
        this.tw = (this.tw + 1) & (TAPE - 1)
      }
      this.kept = Math.min(this.kept + n, TAPE - 512)
      return
    }
    if (!this.back) {
      this.tp = this.tw + TAPE
      this.rub = 0
    }
    const v = clamp(speed, 0.6, 2.2)
    for (let i = 0; i < n; i++) {
      this.back = Math.min(this.back + 1 / FS, 9)
      let y = 0
      if (this.kept > 4) {
        this.tp -= v
        this.kept -= v
        const k = Math.floor(this.tp),
          f = this.tp - k
        y = mix(tape[k & (TAPE - 1)], tape[(k + 1) & (TAPE - 1)], f)
        if (this.tp < TAPE) this.tp += TAPE
      }
      // the rubber: a slow hand, a soft edge, the smallest squeak at the end of each stroke
      if ((this.rub += 4.6 / FS) >= 2) this.rub -= 2
      const u = this.rub % 1,
        hand = 4 * u * (1 - u),
        nn = rnd() * hand
      const e = 0.34 * this.rubTone.run(nn) + 0.1 * this.rubSq.run(nn * hand * (this.rub > 1 ? 1 : 0.5))
      const swell = Math.min(1, 0.4 + 0.4 * this.back),
        g = Math.min(1, this.back * 30)
      L[i] += g * (y * swell + e)
      R[i] += g * (y * swell * 0.95 + e * 0.8)
    }
  }
}

registerProcessor('car', Car)
