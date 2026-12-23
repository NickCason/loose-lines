import { approach, clamp, damp, lerp, smooth, wrapPi } from '../core/math.js'

/**
 * How the car drives: a body on four springs, standing on four tyres. docs/PHYSICS.md tells the whole story in plain words, and where each number comes from.
 *
 * The springs decide how hard each wheel presses on the road, and that decides how much its tyre can hold. The same springs move the body you see. So what you see is what you feel: under braking the nose dives, the front bites and the tail goes light;
 * in a corner the car leans and the outer tyres do the work; over a crest everything goes light, and it lands heavy.
 * A tyre pushes back sideways the more it is dragged off its line, up to a peak, and past the peak it gives a little less. That is what a slide is, and it comes on gradually. What the rear tyres spend on pushing or braking they cannot spend on holding the tail.
 * So a drift is a balance the driver keeps. The steering asks for a push at the front, left or right of where the car is going, so the front wheels point into a slide by themselves, as they do on a real car when you let the wheel run through your hands.
 *
 * Forces are per kilo of car (m/s2). Forward, left and up are +. pitch + is nose down, roll + is left side up, beta + is the nose pointing left of where the car is going.
 */
export const TUNE = {
  g: 21,
  zF: 1.36,
  zR: 1.28,
  xF: 0.86,
  xR: 0.87,
  rear: 0.57,
  h: 0.45, // axles before and behind the middle, wheels left and right of it; weight on the rear wheels; height of the mass
  k2: 1.22,
  kx2: 0.3,
  ky2: 1.2, // how the car resists turning, leaning and nodding
  hzF: 2.2,
  hzR: 2.3,
  barF: 28,
  barR: 21,
  zeta: 0.65,
  bump: 0.04,
  droop: 0.08,
  soft: 0.024,
  stop: 180000,
  sink: 1.2,
  catch: 0.25, // springs (swings per second), anti-roll bars, dampers (share of critical); how far a wheel goes up and hangs down, where its rubber stop begins and how hard that is
  mu: 33,
  sens: 0.17,
  over: 2.5,
  stick: 0.084,
  front: 1.046,
  rearK: 0.924,
  heft: 0.46, // grip at the load of standing still; what it loses when the load doubles; load beyond which it gains nothing; extra before anything slides; front, rear; share of a weight shift that is felt while gripping
  peakF: 0.159,
  peakR: 0.143,
  fallF: 0.95,
  fallR: 0.7,
  fallAt: 8,
  relax: 0.25, // slip angle of best grip (radians); what is left of it in a full slide, and how far past the peak that takes; metres a tyre rolls before it answers
  power: 365,
  push: 14.6,
  brake: 22,
  bias: 0.6,
  ebd: 0.85,
  keepF: 0.8,
  coast: 4.2,
  dragK: 0.0021,
  roll: 0.35,
  revMax: 9,
  scrub: 0.63,
  lsd: 0.71, // engine, brakes (front share; the most the rear may use; what the front keeps for steering), engine braking, air, rolling; how much the locked axle turns the car
  lock: 0.61,
  follow: 0.91,
  followH: 1,
  ask: 1.0,
  steerRate: 13,
  backRate: 18,
  minR: 5.2,
  plant: 0.51,
  shift: 1.19,
  swingOut: 1.2, // steering; how much the front holds back for the rear, and how a weight shift ends that
  keep: 0.49,
  deep: 0.34,
  save: 4,
  hand: 0.73,
  handIn: 2,
  handOut: 5.7,
  handDrag: 0,
  askSlide: 0.816,
  askAt: 1.1,
  calm: 5.6,
  boost: 1.5 // sideways grip the rear always keeps at full throttle; what is left while DRIFT is held, how fast it goes and comes back (per second)
}
const GEARS = [3.9, 2.6, 1.9, 1.48, 1.2, 1.0],
  HOP = 0.07 // off the ground for less than this is not a jump
/** Everything the car needs to carry on from a moment. nFL to nRR: how hard each wheel presses, 1 = standing still. wFL to wRR: metres each wheel is up in its arch beyond what the lean of the body explains (stones, kerbs, a twist in the road). */
const F = [
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'yaw',
  'yr',
  'steer',
  'beta',
  'slide',
  'dir',
  'rpm',
  'gear',
  'pitch',
  'roll',
  'pv',
  'rv',
  'heave',
  'hv',
  'gp',
  'gr',
  'air',
  'spin',
  'tSlide',
  'tGrip',
  'ink',
  'hold',
  'boosting',
  'jolt',
  'wheelA',
  'throttle',
  'loose',
  'tc',
  'ax',
  'ay',
  'sF',
  'sR',
  'swing',
  'nFL',
  'nFR',
  'nRL',
  'nRR',
  'wFL',
  'wFR',
  'wRL',
  'wRR'
]
/** Tyre: how much of its grip it gives at s times the peak slip. Rises to 1 at the peak, then eases off. */
const bite = (s, fall, at) => (s < 1 ? s * (1.5 - 0.5 * s * s) : lerp(1, fall, smooth(1, at, s)))
const four = (a, b, c, d) => Float64Array.of(a, b, c, d) // always front left, front right, rear left, rear right

export class Car {
  constructor(ground, tune = {}) {
    this.g = ground
    for (const k of F) this[k] = 0.5
    for (const k of F) this[k] = 0
    this.gear = 1
    this.rpm = 0.12
    this.hint = -1
    this.c = {}
    this.w = [{}, {}, {}, {}]
    this.o = {}
    this.speed = 0.5
    this.fwd = 0.5
    this.lat = 0.5
    this.surf = 'asphalt'
    this.on = true
    this.grounded = true
    this.landed = 0
    this.shifted = 0
    this.kicked = 0
    this.wet = false
    this.assist = 0.25
    this.s = 0
    this.d = 0
    this.roadW = 13
    this.brakeLight = 0
    this.gy = 0.5
    this.T = { ...TUNE, ...tune }
    this.setup()
  }
  static get FIELDS() {
    return F
  }
  /** Work out springs and levers from the numbers in T. */
  setup() {
    const T = this.T,
      L = T.zF + T.zR,
      a = L * T.rear,
      b = L - a,
      f = (1 - T.rear) / 2,
      r = T.rear / 2,
      wF = 2 * Math.PI * T.hzF,
      wR = 2 * Math.PI * T.hzR
    this.a = a
    this.b = b
    this.e = a - T.zF // the mass sits e behind the middle of the car
    this.Z = four(T.zF, T.zF, -T.zR, -T.zR)
    this.A = four(a, a, -b, -b)
    this.X = four(T.xF, -T.xF, T.xR, -T.xR)
    this.f0 = four(f * T.g, f * T.g, r * T.g, r * T.g)
    this.K = four(f * wF * wF, f * wF * wF, r * wR * wR, r * wR * wR)
    this.C = four(2 * T.zeta * f * wF, 2 * T.zeta * f * wF, 2 * T.zeta * r * wR, 2 * T.zeta * r * wR)
    this.S = four(f * T.stop, f * T.stop, r * T.stop, r * T.stop)
    this.t = new Float64Array(4)
    this.q = new Float64Array(4)
    this.h = new Float64Array(4)
    this.n = four(1, 1, 1, 1)
    this.cap = new Float64Array(4)
    this.hit = new Float64Array(4)
    this.B = new Float64Array(3)
    this.fell = new Uint8Array(4)
    this.dt = 0
  }
  place(x, y, z, yaw) {
    for (const k of F) this[k] = 0
    this.gear = 1
    this.rpm = 0.12
    this.tc = 1
    this.x = x
    this.z = z
    this.yaw = yaw
    this.hint = -1
    this.g.at(x, z, y + 1, -1, this.c)
    this.hint = this.c.i
    this._feel(this.c.y)
    this.y = this.gy
    this.pitch = this.gp
    this.roll = this.gr
    this._feel(this.y)
    for (let i = 0; i < 4; i++) {
      this.n[i] = 1
      this.t[i] = clamp(this.q[i], -this.T.droop, this.T.bump)
    }
    this._note()
    this._where()
    this.speed = this.fwd = this.lat = 0
    this.grounded = true
    this.landed = this.shifted = this.kicked = 0
  }
  save(a, o = 0) {
    for (let i = 0; i < F.length; i++) a[o + i] = this[F[i]]
    return F.length
  }
  load(a, o = 0) {
    for (let i = 0; i < F.length; i++) this[F[i]] = a[o + i]
    const yo = this.y + this.heave,
      gp = this.gp,
      gr = this.gr
    this.g.at(this.x, this.z, yo + 0.4, -1, this.c)
    this.hint = this.c.i
    this._feel(yo)
    this.gp = gp
    this.gr = gr
    this.n.set([this.nFL, this.nFR, this.nRL, this.nRR])
    this._where()
    this.speed = Math.hypot(this.vx, this.vz)
    this.grounded = this.air <= HOP
  }
  _where() {
    const G = this.c
    this.s = G.s
    this.d = G.d
    this.roadW = G.w
    this.surf = G.surf
    this.on = G.on
    this.wet = G.surf === 'water'
  }

  // ---- the springs
  /** How far each wheel is up in its arch, from the saved numbers alone. */
  _arch() {
    const { t, Z, X } = this,
      p = Math.tan(this.pitch) - Math.tan(this.gp),
      q = Math.tan(this.roll) - Math.tan(this.gr),
      h = this.heave
    t[0] = this.wFL + p * Z[0] - q * X[0] - h
    t[1] = this.wFR + p * Z[1] - q * X[1] - h
    t[2] = this.wRL + p * Z[2] - q * X[2] - h
    t[3] = this.wRR + p * Z[3] - q * X[3] - h
    this.B[0] = q
  }
  _note() {
    const { t, n, Z, X } = this,
      p = Math.tan(this.pitch) - Math.tan(this.gp),
      q = Math.tan(this.roll) - Math.tan(this.gr),
      h = this.heave
    this.wFL = t[0] - (p * Z[0] - q * X[0] - h)
    this.wFR = t[1] - (p * Z[1] - q * X[1] - h)
    this.wRL = t[2] - (p * Z[2] - q * X[2] - h)
    this.wRR = t[3] - (p * Z[3] - q * X[3] - h)
    this.nFL = n[0]
    this.nFR = n[1]
    this.nRL = n[2]
    this.nRR = n[3]
  }
  /** What is under each wheel, with the body yo metres up. Sets the plane through the four spots (gy gp gr) and in q how far each wheel would be up in its arch if it touched. */
  _feel(yo) {
    const { Z, X, w, q, h, g, T } = this,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      rough = !!g.bump
    for (let i = 0; i < 4; i++) {
      const px = this.x + s * Z[i] + c * X[i],
        pz = this.z + c * Z[i] - s * X[i],
        o = g.at(px, pz, yo + 0.4, this.hint, w[i], true)
      q[i] = o.y
      if (rough) {
        g.bump(px, pz, o)
        h[i] = o.bump
      } else h[i] = 0
    }
    const f = (q[0] + q[1]) / 2,
      r = (q[2] + q[3]) / 2,
      sl = clamp((r - f) / (T.zF + T.zR), -0.7, 0.7),
      bk = clamp(((q[0] - q[1]) / T.xF + (q[2] - q[3]) / T.xR) / 4, -0.7, 0.7),
      P = Math.tan(this.pitch),
      Q = Math.tan(this.roll)
    this.gy = (f * T.zR + r * T.zF) / (T.zF + T.zR)
    this.gp = Math.atan(sl)
    this.gr = Math.atan(bk)
    for (let i = 0; i < 4; i++) q[i] += h[i] - (yo - P * Z[i] + Q * X[i])
  }
  /** The body is pushed up by e metres and l metres a second at a point a ahead of its mass and x to the left. The push comes through wheels i and j. */
  _lift(e, l, a, x, i, j, kx, ky) {
    const { A, X, q, h, hit, B } = this
    B[0] += e
    B[1] -= a * e * ky
    B[2] += x * e * kx
    this.vy += l
    this.pv -= a * l * ky
    this.rv += x * l * kx
    h[i] += l / 2
    h[j] += l / 2
    for (let k = 0; k < 4; k++) {
      const g = 1 + a * A[k] * ky + x * X[k] * kx
      q[k] -= e * g
      if (hit[k] > 0) hit[k] = Math.max(0, hit[k] - l * g)
    }
  }
  /** From where the body and the road are now: how hard each wheel presses (n), and what that does to the body. */
  _springs(dt, yo) {
    const { T, X, A, K, C, S, f0, q, h, n, t } = this,
      kx = 1 / T.kx2,
      ky = 1 / T.ky2,
      top = 2 + 0.3 * this.speed
    let P = Math.tan(this.pitch),
      Q = Math.tan(this.roll),
      yc = yo + P * this.e,
      m = 0,
      up = 0,
      vm = 0
    // down from a jump: tyres and dampers take most of the fall out of the whole body at once, and the springs show the rest. (One axle after the other would be truer, and would throw the car back into the air like a see-saw.)
    if (this.air > 0.12 && (q[0] > t[0] || q[1] > t[1] || q[2] > t[2] || q[3] > t[3])) {
      const g = clamp(this.lat * Math.tan(this.gr) - this.fwd * Math.tan(this.gp), -top, top),
        v = this.vy - g
      this.air = -0.4
      this.landed = clamp(-v / 14, 0.01, 1)
      if (v < 0) this.vy = g + v * T.catch
      this.pv *= 0.3
      this.rv *= 0.3
      const down = v * (1 - T.catch) * dt
      if (v < 0) {
        yc -= down
        for (let i = 0; i < 4; i++) q[i] += down
      }
    }
    // a wheel can only go so far up into its arch. What is left of a fall ends here, without a bounce: first the whole body, then the nose or the tail, then a single corner. h: how fast the stop pushes back
    for (let i = 0; i < 4; i++) {
      h[i] = 0
      if (q[i] > T.bump) {
        m++
        up += q[i] - T.bump
        vm += clamp((q[i] - t[i]) / dt, 0, top)
      }
    }
    if (m) {
      const v = this.hit,
        B = this.B
      B[0] = yc
      B[1] = P
      B[2] = Q
      for (let i = 0; i < 4; i++) v[i] = q[i] > T.bump ? clamp((q[i] - t[i]) / dt, 0, top) : 0
      if (up > 0.3 * m) {
        up = 0.3 * m
        this.vx *= 0.6
        this.vz *= 0.6
        this.jolt = Math.max(this.jolt, 0.5)
      } // a cliff, not a road
      this._lift(up / 4, vm / 4, 0, 0, q[0] > q[2] ? 0 : 2, q[0] > q[2] ? 1 : 3, kx, ky)
      for (let i = 0; i < 4; i += 2) {
        const M = 1 + A[i] * A[i] * ky,
          e = (clamp(q[i] - T.bump, 0, 0.15) + clamp(q[i + 1] - T.bump, 0, 0.15)) / 2,
          l = (v[i] + v[i + 1]) / 2
        if (e > 0 || l > 0) this._lift(e / M, l / M, A[i], 0, i, i + 1, kx, ky)
      }
      for (let i = 0; i < 4; i++) {
        const M = 1 + A[i] * A[i] * ky + X[i] * X[i] * kx,
          e = clamp(q[i] - T.bump, 0, 0.15),
          l = v[i]
        if (e > 1e-6 || l > 1e-6) this._lift(e / M, l / M, A[i], X[i], i, i, kx, ky)
      }
      yc = B[0]
      P = B[1]
      Q = B[2]
      this.vy = Math.min(this.vy, top)
      this.pv = clamp(this.pv, -4, 4)
      this.rv = clamp(this.rv, -5, 5) // no road throws a car up faster than this: what is steeper is a wall, or the edge of a bridge
      this.pitch = Math.atan(P)
      this.roll = Math.atan(Q)
      for (let i = 0; i < 4; i++) if (h[i] > 0) t[i] = q[i] // it has been stopped: the damper has nothing left to do
    }
    // where each wheel ends up: on the road, if its spring gets it there in time
    const fell = this.fell
    for (let i = 0; i < 4; i++) {
      const hang = Math.max(-T.droop, t[i] - (dt * Math.max(0, f0[i] + K[i] * t[i])) / (1.5 * C[i])),
        was = t[i]
      fell[i] = q[i] >= hang ? 0 : 1
      t[i] = fell[i] ? hang : Math.min(q[i], T.bump)
      q[i] = clamp((t[i] - was) / dt, -4, 4)
    }
    const back = this.air < 0 ? -4 : -1.5
    let sum = 0,
      nod = 0,
      lean = 0
    for (let i = 0; i < 4; i++) {
      // back: after a landing the body comes up slowly
      const x = t[i],
        v = q[i],
        a = v < 0 ? -v : v
      let f = 0
      if (!fell[i]) {
        f =
          Math.max(0, f0[i] + K[i] * x) +
          (i < 2 ? T.barF : T.barR) * (x - t[i ^ 1]) +
          (v < 0 ? back : 0.667) * C[i] * (a < 0.18 ? a : 0.18 + 0.5 * (a - 0.18))
        if (x > T.soft) f += S[i] * (x - T.soft) * (x - T.soft) * (0.55 + 0.45 * clamp(v * 7, -1, 1))
        if (f < 0) f = 0
      }
      sum += f
      nod -= A[i] * f
      lean += X[i] * f
      n[i] = Math.min(9, (f + h[i] / dt) / f0[i])
    }
    this.vy += (sum - T.g) * dt
    this.pv += nod * ky * dt
    this.rv += lean * kx * dt
    yo = yc - P * this.e
    this.heave = clamp(yo - this.gy, -0.06, T.droop)
    this.y = yo - this.heave
    this._note()
  }

  /** In the air: the wing at the back turns the car to meet the ground it is going to land on, and the way up is short (a real lip like ours would throw the car over the houses). */
  _fly(dt) {
    const T = this.T,
      o = this.o,
      sp = Math.sqrt(this.vx * this.vx + this.vz * this.vz),
      gap = Math.max(0, this.y + this.heave - this.gy),
      t = Math.min(1.2, (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * T.g * gap))) / T.g),
      dx = sp > 1 ? this.vx / sp : 0,
      dz = sp > 1 ? this.vz / sp : 0,
      x = this.x + this.vx * t,
      z = this.z + this.vz * t,
      y = this.gy + 1
    let to = this.gp
    if (gap > 0.1) {
      const a = this.g.at(x + dx * 1.4, z + dz * 1.4, y, this.hint, o, true).y,
        b = this.g.at(x - dx * 1.4, z - dz * 1.4, y, this.hint, o, true).y
      to = clamp(Math.atan((b - a) / 2.8), -0.35, 0.35) * Math.cos(this.beta)
    }
    this.pv += ((to - 0.02 - this.pitch) * 44 - this.pv * 10) * dt
    this.rv += ((this.gr * 0.5 - this.roll) * 44 - this.rv * 10) * dt
    if (this.vy > 0) this.vy -= T.sink * T.g * dt
  }

  /** Shares of the way to go in one step; they only change when the step does. */
  _clock(dt) {
    this.dt = dt
    this.d3 = damp(3, dt)
    this.d5 = damp(5, dt)
    this.d9 = damp(9, dt)
    this.d12 = damp(12, dt)
    this.d16 = damp(16, dt)
    this.d20 = damp(20, dt)
  }
  /** One fixed step (1/120 s). in: { steer -1 right .. 1 left, throttle 0..1, brake 0..1, hand: bool, boost: bool, auto: the throttle is not the driver's own } */
  step(dt, inp) {
    const { T, n, f0, w, cap, X, a, b } = this,
      st = clamp(inp.steer, -1, 1),
      brk = clamp(inp.brake, 0, 1),
      help = this.assist
    if (this.dt !== dt) this._clock(dt)
    let thr = clamp(inp.throttle, 0, 1)
    this.landed = this.shifted = this.kicked = 0
    if (this.hv) {
      this.vy += this.hv
      this.hv = 0
    } // hv: a knock from below, given by whatever was hit
    this.steer = approach(
      this.steer,
      st,
      (Math.sign(st) !== Math.sign(this.steer) || Math.abs(st) < Math.abs(this.steer) ? T.backRate : T.steerRate) * dt
    )
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      u = this.vx * s + this.vz * c,
      v = this.vx * c - this.vz * s,
      sp = Math.sqrt(this.vx * this.vx + this.vz * this.vz),
      au = Math.abs(u),
      G = this.c,
      ang = Math.abs(this.beta),
      all = (n[0] * f0[0] + n[1] * f0[1] + n[2] * f0[2] + n[3] * f0[3]) / T.g,
      load = Math.min(1, all)
    this.speed = sp
    this.fwd = u
    this.lat = v
    this._arch()
    const lean = this.B[0]
    if (inp.auto && !brk)
      thr *= this.slide
        ? 1 - 0.55 * smooth(0.62, 1.05, ang)
        : 1 - 0.55 * smooth(0.55, 1, Math.abs(this.steer)) * smooth(15, 30, sp) * (1 - this.loose) // no pedal under the thumb: the car lifts a little by itself in a hard corner, and when the tail is far out
    this.throttle = thr
    // ---- gears and revs
    const wheel = au + this.spin * 9,
      ratio = GEARS[this.gear - 1],
      want = clamp((wheel * ratio) / 68, 0.11, 1.04)
    this.rpm += (Math.max(want, this.hold > 0 ? 0 : 0.11 + thr * 0.1) - this.rpm) * (this.grounded ? this.d12 : this.d5)
    if (!this.grounded) this.rpm = Math.min(1.03, this.rpm + thr * dt * 1.6)
    if (this.hold > 0) this.hold -= dt
    else if (this.rpm > 0.965 && this.gear < 6) {
      this.gear++
      this.hold = 0.11
      this.shifted = 1
    } else if (this.gear > 1 && (wheel * GEARS[this.gear - 2]) / 68 < 0.78) {
      this.gear--
      this.hold = 0.06
      this.shifted = -1
    }
    let ax = 0,
      ay = 0,
      px = 0,
      py = 0
    this.loose = approach(this.loose, inp.hand && this.grounded ? 1 : 0, (inp.hand ? T.handIn : T.handOut) * dt)
    if (load > 0.02) {
      // ---- what each tyre can hold: more load, more grip, but never quite in proportion
      const hold = (1 - smooth(0.05, 0.22, ang)) * (1 - this.loose),
        heft = lerp(1, T.heft, hold),
        k0 = T.mu / T.g
      for (let i = 0; i < 4; i++) {
        const k = clamp(all + (n[i] - all) * heft, 0, T.over)
        cap[i] = k0 * f0[i] * k * (1 - T.sens * (k - 1)) * w[i].grip
      }
      const more = 1 + T.stick * hold,
        CF = Math.max(1e-3, T.front * (cap[0] + cap[1]) * more),
        CR = Math.max(1e-3, T.rearK * (cap[2] + cap[3]) * more),
        gripR = (w[2].grip + w[3].grip) / 2
      // ---- weight on the move: off the rear wheels (braking, lifting), or still leaning the wrong way when you steer (a flick). For a moment nothing holds the tail for you
      const wrong = clamp((-lean * Math.sign(this.steer)) / 0.03) * smooth(0.3, 0.8, Math.abs(this.steer)) * smooth(7, 13, sp)
      this.swing = Math.max(wrong, this.swing - T.swingOut * dt, 0)
      const free = clamp(T.shift * Math.max(this.swing, smooth(0.03, 0.2, all - (n[2] + n[3]) / 2)))
      // ---- the pedals. fx: what the rear tyres push (or drag) with, fb: the front brakes
      const bst = inp.boost && this.ink > 0
      this.boosting = approach(this.boosting, bst ? 1 : 0, dt * 5)
      const cut = this.hold > 0 && this.gear > 1 ? 0.5 : 1,
        pull = Math.min(T.push * (0.6 + 0.4 * gripR), T.power / Math.max(8, au)) * (1 + (T.boost - 1) * this.boosting) * load
      let fx = 0,
        fb = 0
      if (thr > 0) fx = u < -0.5 ? T.brake * 0.6 * thr : pull * thr * cut
      if (brk > 0) {
        if (u > 0.6) {
          const B = T.brake * brk * G.grip
          fb = Math.min(B * T.bias, 0.92 * CF)
          fx -= Math.min(B * (1 - T.bias), T.ebd * CR)
        } else if (u > -T.revMax) fx -= 7 * brk * load
      } else if (thr === 0) fx -= (clamp(u, -1, 1) * 1.5 + T.coast * smooth(4, 12, u)) * load
      if (this.loose > 0.02) fx = fx * (1 - 0.35 * this.loose) - Math.sign(u) * T.handDrag * this.loose * smooth(0.5, 3, au) * load
      // ---- how far each axle is being dragged off its line. (planted: while nothing slides, the front asks for no more than the rear can follow)
      const run = Math.max(au, 4.5),
        lag = Math.min(1, (run * dt) / T.relax),
        aFree = Math.atan2(v + a * this.yr, run),
        self = lerp(T.follow, T.followH, help)
      this.sR += (Math.atan2(v - b * this.yr, run) / T.peakR - this.sR) * lag
      const sR = this.sR,
        planted = 1 - T.plant * this.tc * (1 - this.loose) * (1 - free) * smooth(0.62, 1.05, Math.abs(sR))
      const inward =
          planted *
          (this.steer * this.beta > 0 ? 1 - help * (1 - this.loose) * smooth(0.55, 1.05, ang) : 1) *
          lerp(1, T.askSlide, smooth(0.1, T.askAt, ang)),
        dl = clamp((u < -0.5 ? 0 : self * aFree) + this.steer * T.ask * T.peakF * inward * (1 + 2.2 * smooth(11, 3, au)), -T.lock, T.lock)
      this.sF += ((aFree - dl) / T.peakF - this.sF) * lag
      const sF = this.sF
      // ---- a steady foot: while everything grips, the throttle only takes what the tyres have to spare. It lets go when you slide, hold DRIFT, or keep asking for more corner than there is
      const pushing = thr > 0.85 && Math.abs(this.steer) > 0.86 && sp > 6 && sp < (inp.auto ? 11 : 20) // only at hairpin speed: faster than that, full steering means turn, and DRIFT means slide
      this.tGrip = pushing ? Math.min(1, this.tGrip + dt * 2) : Math.max(0, this.tGrip - dt * 3)
      this.tc = approach(this.tc, this.slide || inp.hand || this.tGrip > 0.55 ? 0 : 1, dt * (this.slide || inp.hand ? 4 : 1.5))
      const spare = Math.sqrt(Math.max(0.05, 1 - Math.min(1, sR * sR))),
        most = CR * lerp(0.97, 0.8 * spare, this.tc)
      if (fx > most) fx = most
      const push = clamp(this.steer * Math.sign(this.beta) * 2 - 1) * smooth(0.6, 0.95, ang) * (1 - clamp(help * 1.7)) * thr // past 35 degrees and still steering in on full throttle: the rear wheels break loose for good. Less help, less mercy
      const used = clamp(Math.abs(fx) / CR),
        side =
          Math.min(Math.max(T.keep, Math.sqrt(1 - used * used)), lerp(1, T.keep, thr * (1 - this.tc))) *
          lerp(1, T.hand, this.loose) *
          (1 - (1 - T.deep) * push),
        eb = fb / CF,
        fyF = -Math.sign(sF) * bite(Math.abs(sF), T.fallF, T.fallAt) * CF * Math.max(T.keepF, Math.sqrt(1 - eb * eb)),
        fyR = -Math.sign(sR) * bite(Math.abs(sR), T.fallR, T.fallAt) * CR * side
      const cd = Math.cos(dl),
        sd = Math.sin(dl),
        slow = smooth(1.2, 6, sp),
        air = u * au * T.dragK * (1 - 0.3 * this.boosting)
      let mud = 0,
        pull2 = 0
      for (let i = 0; i < 4; i++) {
        const D = (w[i].drag * f0[i] * Math.min(n[i], 1.5)) / T.g
        mud += D
        pull2 += D * X[i]
      }
      const soft = smooth(3, 14, au) * clamp(u, -1, 1)
      px = fx - fyF * sd - fb * Math.sign(u)
      py = (fyF * cd + fyR) * slow
      ax = px - air - Math.sin(Math.min(ang, 1.57)) * T.scrub * smooth(0.1, 0.4, ang) * Math.sign(u) - clamp(u, -1, 1) * T.roll - mud * soft
      ay = py
      this.spin = lerp(this.spin, clamp((used - 0.72) * 3.2 * (1 - this.tc) * thr + (thr > 0.9 && sp < 7 ? 1 - sp / 7 : 0)), this.d9)
      // ---- turning. The locked rear axle pushes harder on the wheel with more load, the outer one, and that turns the car in; two wheels in the grass drag it that way. (The help is a hand in the back just before the car goes round; it lets go while you are still holding DRIFT. In the gold part of a slide it also steadies the angle a touch. And steering against a deep slide counts for more than the front wheels can do at 35 degrees of lock.)
      let ya = (a * fyF * cd - b * fyR + (T.lsd * fx * T.xR * (cap[3] - cap[2])) / Math.max(1e-3, cap[2] + cap[3]) + pull2 * soft) / T.k2
      ya -= this.yr * (0.25 + T.calm * smooth(0.08, 0.3, ang) + help * 1.1) * load
      ya += clamp(-this.steer * Math.sign(this.beta)) * -Math.sign(this.beta) * smooth(0.5, 0.85, ang) * T.save * (0.6 + help) * load
      if (help > 0 && ang > 0.95) ya -= Math.sign(this.beta) * (ang - 0.95) * 14 * help * (1 - this.loose) * load
      if (this.slide && help > 0 && ang > 0.42 && ang < 0.86)
        ya -= Math.sign(this.beta) * (ang - 0.63) * 18 * help * (1 - this.loose) * load
      this.yr = lerp((this.steer * u) / (Math.max(T.minR, (u * u) / ((CF + CR) * 0.9)) + 0.6), this.yr + ya * dt, load < 0.3 ? 1 : slow)
      if (slow < 1) ay -= v * 9 * (1 - slow) * load
      // ---- a light hand on the wheel that likes the road (more of it on phones; 0 turns it off)
      if (help > 0 && G.edge < 3 && sp > 8) {
        const go = Math.atan2(this.vx, this.vz),
          back = Math.abs(wrapPi(G.yaw - go)) < 1.6 ? 0 : Math.PI,
          sg = back ? -1 : 1,
          off = wrapPi(G.yaw + back - go),
          pullIn = clamp(off * 1.5 - ((G.d * sg) / G.w) * 0.5, -0.6, 0.6),
          tw = (pullIn * 0.8 + G.k * sg * sp * 0.25) * help * load * dt * (this.slide ? 0.9 : 1 - 0.85 * Math.abs(this.steer)),
          ct = Math.cos(tw),
          sn = Math.sin(tw),
          vx = this.vx
        this.vx = vx * ct + this.vz * sn
        this.vz = this.vz * ct - vx * sn
        if (!this.slide) this.yaw += tw
      }
      ax += Math.tan(this.gp) * 10 * load
      ay -= Math.tan(this.gr) * 11 * load
      this.wheelA = lerp(this.wheelA, dl, this.d20) // hills pull half as hard as they fall: kinder on the way up, less wild on the way down
      // ---- is it a drift? (for points, smoke and sound; it changes nothing about the tyres)
      if (!this.slide) {
        if (ang > 0.17 && sp > 7.5 && Math.abs(sR) > 0.9) {
          this.slide = 1
          this.dir = Math.sign(this.beta)
          this.tSlide = 0
          this.kicked = 1
        }
      } else {
        this.tSlide += dt
        this.dir = Math.sign(this.beta) || this.dir
        if ((ang < 0.1 && !inp.hand && Math.abs(this.yr - ay / Math.max(6, sp)) < 0.5) || sp < 3.5) {
          this.slide = 0
          this.dir = 0
        }
      }
    } else {
      this.spin = lerp(this.spin, thr, this.d3)
      this.boosting = approach(this.boosting, 0, dt * 3)
      this.yr *= 1 - 0.15 * dt
      this.swing = 0
    }
    this.ax = lerp(this.ax, ax, this.d16)
    this.ay = lerp(this.ay, ay, this.d16)
    // ---- everything moves
    const yc = this.y + this.heave + Math.tan(this.pitch) * this.e
    this.vx += (s * ax + c * ay) * dt
    this.vz += (c * ax - s * ay) * dt
    this.yaw = wrapPi(this.yaw + this.yr * dt)
    this.x += (this.vx + c * this.yr * this.e) * dt
    this.z += (this.vz - s * this.yr * this.e) * dt
    const sp2 = this.vx * this.vx + this.vz * this.vz
    this.beta = sp2 > 4 && u > -1 ? wrapPi(this.yaw - Math.atan2(this.vx, this.vz)) : this.beta * (1 - 6 * dt)
    this.pv -= ((T.h * px) / T.ky2) * dt
    this.rv += ((T.h * py) / T.kx2) * dt
    if (all < 0.02) this._fly(dt)
    this.pitch = clamp(this.pitch + this.pv * dt, -0.8, 0.8)
    this.roll = clamp(this.roll + this.rv * dt, -0.7, 0.7)
    const yo = yc + this.vy * dt - Math.tan(this.pitch) * this.e
    this.g.at(this.x, this.z, yo + 0.4, this.hint, G)
    this.hint = G.i
    this._where()
    this._feel(yo)
    this._springs(dt, yo)
    // ---- on the ground, or in the air?
    if (n[0] + n[1] + n[2] + n[3] > 0.2) this.air = Math.min(0, this.air + dt)
    else this.air += dt
    this.grounded = this.air <= HOP
    this.jolt *= 1 - 5 * dt
    this.brakeLight = brk > 0.05 && u > 0.5 ? 1 : 0
  }
}
