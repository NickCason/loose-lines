// The reference: our car as an engineer would model it. Real metres, real seconds, real gravity, no help, no tricks. Slow and offline: the game never loads this file.
// Body with heave, pitch and roll on four springs, dampers, two anti-roll bars, bump and droop stops; four unsprung wheels on tyres that are springs too; measured tyres that care about load, share their grip between turning and pushing, and need some
// rolling before they answer; a limited-slip differential; brakes; a handbrake. Axes as in the game: x forward, y left, z up; yaw, steering and slip angles are positive to the left; roll is positive when the left side rises, pitch when the nose drops.
//
// Where the numbers come from (links in docs/PHYSICS.md)
//   sizes        the car itself (blender/car.py): wheelbase 2.64, tracks 1.72 and 1.74, tyres 285 and 360 wide
//   mass 1400    a stripped mid-engined track car of the same size weighs 1415 kg empty (its maker's data sheet); ours is stripped further, driver included
//   weight 43/57 NHTSA weighed two small mid-engined two-seaters: 41.5/58.5 and 44.6/55.4
//   h 0.45       those two carry their mass at 0.39 to 0.43 of their height; ours is 1.16 m tall
//   inertia      NHTSA, the same two: yaw 0.94 to 0.98 x a x b x m, roll 0.30 m, pitch 1.17 to 1.22 m
//   springs      a maker of racing dampers: 1.5 to 2.5 Hz for sports and road-race cars without wings; OptimumG: 1.5 to 2 Hz. 8 cm of droop is exactly the sag of a 1.76 Hz spring, so 1.8 and 1.9
//   roll         OptimumG: 1.0 to 1.8 degrees per g without downforce; front share of roll stiffness = front weight share + 5 %
//   damping      OptimumG: 0.65 to 0.70 of critical, two thirds of that in bump, one and a half times in rebound, half the slope at high speed
//   unsprung     45 and 50 kg a corner: my estimate for wide wheels, about 13 % of the car (Gillespie's saloon example is close to this share)
//   roll centres 40 and 70 mm: my estimate, a usual height for double wishbones
import { Tyre } from './tyre.mjs'
export const G = 9.81
export const REF = {
  m: 1400,
  L: 2.64,
  rear: 0.57,
  h: 0.45,
  tF: 1.72,
  tR: 1.74,
  kz: 0.95,
  kx: 0.3,
  ky: 1.2,
  uF: 45,
  uR: 50,
  hzF: 1.8,
  hzR: 1.9,
  rollDeg: 1.6,
  rollF: 0.48,
  rcF: 0.04,
  rcR: 0.07,
  zeta: 0.65,
  knee: 0.12,
  bump: 0.04,
  droop: 0.08,
  soft: 0.022,
  grip: 1,
  gripF: 1,
  gripR: 1,
  power: 165e3,
  fmax: 9500,
  engBrake: 0.07,
  iw: 1.3,
  ieng: 6,
  lock: 0.5,
  pre: 120,
  brake: 1.15,
  bias: 0.62,
  hand: 2600,
  drag: 0.42,
  lockAng: 35 / 57.2958,
  steerRate: 1.9,
  antiDive: 0.2,
  antiSquat: 0.2
}
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export class RefCar {
  constructor(o = {}, ground = null) {
    const T = (this.T = { ...REF, ...o }),
      a = (this.a = T.rear * T.L),
      b = (this.b = T.L - a),
      ms = (this.ms = T.m - 2 * T.uF - 2 * T.uR),
      g = G
    this.ground = ground || (() => 0)
    this.X = [a, a, -b, -b]
    this.Y = [T.tF / 2, -T.tF / 2, T.tR / 2, -T.tR / 2]
    this.mu = [T.uF, T.uF, T.uR, T.uR]
    this.Iz = T.kz * a * b * T.m
    this.Ix = T.kx * T.m
    this.Iy = T.ky * T.m
    this.F0 = [(T.m * g * b) / T.L / 2, (T.m * g * b) / T.L / 2, (T.m * g * a) / T.L / 2, (T.m * g * a) / T.L / 2]
    this.S0 = this.F0.map((f, i) => f - this.mu[i] * g) // load on the road, and on the spring, at rest
    this.k = this.S0.map((s, i) => (s / g) * (2 * Math.PI * (i < 2 ? T.hzF : T.hzR)) ** 2)
    this.c = this.k.map((k, i) => 2 * T.zeta * Math.sqrt((k * this.S0[i]) / g))
    const hr = (b * T.rcF + a * T.rcR) / T.L,
      want = (ms * g * (T.h - hr)) / (T.rollDeg / 57.2958) + ms * g * (T.h - hr),
      sF = (this.k[0] * T.tF ** 2) / 2,
      sR = (this.k[2] * T.tR ** 2) / 2
    this.barF = Math.max(0, want * T.rollF - sF)
    this.barR = Math.max(0, want * (1 - T.rollF) - sR)
    this.kF = sF + this.barF
    this.kR = sR + this.barR
    this.ty = [0, 0, 0, 0].map((_, i) =>
      i < 2
        ? new Tyre({ width: 0.285, radius: 0.34, grip: T.grip * T.gripF })
        : new Tyre({ width: 0.36, radius: 0.365, grip: T.grip * T.gripR })
    )
    this.R = this.ty.map((t) => t.r)
    this.reset(0)
  }
  reset(v = 0) {
    this.t = 0
    this.x = 0
    this.z = 0
    this.yaw = 0
    this.u = v
    this.v = 0
    this.r = 0
    this.zb = this.ground(0, 0)
    this.zd = 0
    this.ro = 0
    this.rd = 0
    this.pi = 0
    this.pd = 0
    this.zu = this.F0.map((f, i) => -f / this.ty[i].kz + this.ground(...this._at(i)))
    this.zu0 = this.F0.map((f, i) => -f / this.ty[i].kz)
    this.zv = [0, 0, 0, 0]
    this.om = this.R.map((r) => v / r)
    this.ta = [0, 0, 0, 0]
    this.ka = [0, 0, 0, 0]
    this.de = 0
    this.fz = this.F0.slice()
    this.fx = [0, 0, 0, 0]
    this.fy = [0, 0, 0, 0]
    this.tr = [0, 0, 0, 0]
    this.ax = 0
    this.ay = 0
    this.thr = 0
  }
  _at(i) {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    return [this.x + s * this.X[i] + c * this.Y[i], this.z + c * this.X[i] - s * this.Y[i]]
  }
  /** Slip angle of the body in radians, positive = the nose points inside the turn to the left (as in the game). */
  get beta() {
    return this.speed > 1 ? -Math.atan2(this.v, this.u) : 0
  }
  get speed() {
    return Math.hypot(this.u, this.v)
  }
  /** Angle at which the front wheels would roll freely. */
  get free() {
    return Math.atan2(this.v + this.a * this.r, Math.max(1, Math.abs(this.u)))
  }
  /** inp: { steer: road-wheel angle asked for (radians), throttle 0..1, brake 0..1, hand 0..1 }. Runs `sec` seconds in half-millisecond steps. */
  step(sec, inp) {
    const n = Math.max(1, Math.round(sec / 5e-4)),
      h = sec / n
    for (let q = 0; q < n; q++) this._sub(h, inp)
  }
  _sub(h, I) {
    const T = this.T,
      { X, Y } = this,
      m = T.m,
      u = this.u,
      v = this.v,
      r = this.r
    this.de += clamp(clamp(I.steer || 0, -T.lockAng, T.lockAng) - this.de, -T.steerRate * h, T.steerRate * h)
    this.thr += (clamp(I.throttle || 0, 0, 1) - this.thr) * Math.min(1, h * 12)
    // ---- suspension
    let up = 0,
      mr = 0,
      mp = 0
    const S = [0, 0, 0, 0],
      comp = [0, 0, 0, 0],
      jF = ((this.fy[0] + this.fy[1]) * T.rcF) / T.tF,
      jR = ((this.fy[2] + this.fy[3]) * T.rcR) / T.tR,
      fxF = this.fxb0 || 0,
      fxR = this.fxb1 || 0
    for (let i = 0; i < 4; i++) comp[i] = this.zu[i] - this.zu0[i] - (this.zb + this.ro * Y[i] - this.pi * X[i])
    for (let i = 0; i < 4; i++) {
      const c = comp[i],
        cd = this.zv[i] - (this.zd + this.rd * Y[i] - this.pd * X[i]),
        other = comp[i ^ 1],
        bar = ((i < 2 ? this.barF : this.barR) / (i < 2 ? T.tF : T.tR) ** 2) * (c - other)
      let f = Math.max(0, this.S0[i] + this.k[i] * c) + bar
      const cc = this.c[i] * (cd > 0 ? 0.667 : 1.5),
        av = Math.abs(cd)
      f += Math.sign(cd) * cc * (av < T.knee ? av : T.knee + 0.5 * (av - T.knee))
      if (c > T.soft) f += 6.5e7 * Math.min(c - T.soft, 0.022) ** 2 + (c > T.bump ? 9e5 * (c - T.bump) : 0)
      if (c < -T.droop) f += 4e5 * (c + T.droop)
      const geo = (i < 2 ? jF : jR) * (i & 1 ? 1 : -1),
        lift = i < 2 ? (-fxF * T.antiDive * (T.h / T.L)) / 2 : (fxR * T.antiSquat * (T.h / T.L)) / 2 // what the links carry straight to the road without asking the springs
      S[i] = f + geo + lift
      up += S[i]
      mr += Y[i] * S[i]
      mp -= X[i] * S[i]
      this.tr[i] = c
    }
    // ---- tyres
    let FX = 0,
      FY = 0,
      MZ = 0,
      f0 = 0,
      f1 = 0
    const sd = Math.sin(this.de),
      cd = Math.cos(this.de)
    for (let i = 0; i < 4; i++) {
      const [gx, gz] = this._at(i),
        gy = this.ground(gx, gz),
        pen = gy - this.zu[i],
        fz = pen > 0 ? Math.max(0, pen * this.ty[i].kz - 300 * this.zv[i]) : 0
      this.fz[i] = fz
      let vx = u - r * Y[i],
        vy = v + r * X[i]
      if (i < 2) {
        const a = vx * cd + vy * sd
        vy = vy * cd - vx * sd
        vx = a
      }
      const w = this.om[i] * this.R[i],
        run = Math.max(Math.abs(vx), 1.5),
        run2 = Math.max(Math.abs(vx), 1.5),
        tan = vy / run,
        kap = clamp((w - vx) / run2, -1.5, 3)
      const ty = this.ty[i]
      this.ta[i] += (tan - this.ta[i]) * Math.min(1, (Math.max(Math.abs(vx), Math.abs(vy), 1) * h) / ty.relax(fz))
      this.ka[i] += (kap - this.ka[i]) * Math.min(1, (Math.max(Math.abs(vx), Math.abs(w), 1) * h) / (0.25 * ty.relaxK(fz)))
      const F = ty.force(this.ka[i], this.ta[i], fz)
      this.fx[i] = F.fx
      this.fy[i] = F.fy
      const bx = i < 2 ? F.fx * cd - F.fy * sd : F.fx,
        by = i < 2 ? F.fy * cd + F.fx * sd : F.fy
      FX += bx
      FY += by
      MZ += X[i] * by - Y[i] * bx
      if (i < 2) f0 += bx
      else f1 += bx
    }
    this.fxb0 = f0
    this.fxb1 = f1
    // ---- engine, differential, brakes
    const wR = (this.om[2] + this.om[3]) / 2,
      vR = Math.max(4, Math.abs(wR) * this.R[2]),
      limit = vR > 95 ? 0 : 1,
      eng =
        (this.thr * Math.min(T.fmax, T.power / vR) * limit - (1 - this.thr) * T.engBrake * m * G * clamp(wR * this.R[2], -1, 1)) *
        this.R[2],
      lk = (T.pre + T.lock * Math.abs(eng)) * Math.tanh((this.om[2] - this.om[3]) / 0.6),
      B = (I.brake || 0) * T.brake * m * G
    for (let i = 0; i < 4; i++) {
      const br = i < 2 ? (B * T.bias * this.R[i]) / 2 : (B * (1 - T.bias) * this.R[i]) / 2 + (I.hand || 0) * T.hand,
        dr = i < 2 ? 0 : eng / 2 + (i === 2 ? -lk : lk) / 2,
        I_ = T.iw + (i < 2 ? 0 : T.ieng / 2),
        free = this.om[i] + ((dr - this.fx[i] * this.R[i]) * h) / I_,
        stop = (br * h) / I_
      this.om[i] = Math.abs(free) < stop ? 0 : free - Math.sign(free) * stop
    }
    // ---- the body
    const slope =
        this.ground(this.x + 0.5 * Math.sin(this.yaw), this.z + 0.5 * Math.cos(this.yaw)) -
        this.ground(this.x - 0.5 * Math.sin(this.yaw), this.z - 0.5 * Math.cos(this.yaw)),
      ax = (FX - T.drag * u * Math.abs(u)) / m - G * slope,
      ay = FY / m
    this.ax = ax
    this.ay = ay
    this.zd += (up / this.ms - G) * h
    this.zb += this.zd * h
    this.rd += ((mr + FY * T.h * (this.ms / m)) / this.Ix) * h
    this.ro += this.rd * h
    this.pd += ((mp - FX * T.h * (this.ms / m)) / this.Iy) * h
    this.pi += this.pd * h
    for (let i = 0; i < 4; i++) {
      this.zv[i] += ((this.fz[i] - S[i]) / this.mu[i] - G) * h
      this.zu[i] += this.zv[i] * h
    }
    this.u += (ax + v * r) * h
    this.v += (ay - u * r) * h
    this.r += (MZ / this.Iz) * h
    this.yaw += this.r * h
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    this.x += (s * this.u + c * this.v) * h
    this.z += (c * this.u - s * this.v) * h
    this.t += h
  }
}
if (process.argv[1]?.endsWith('ref.mjs')) {
  const c = new RefCar(),
    D = 57.2958
  console.log(
    `weights at rest: front ${(2 * c.F0[0]).toFixed(0)} N, rear ${(2 * c.F0[2]).toFixed(0)} N; wheel rates ${(c.k[0] / 1000).toFixed(1)} and ${(c.k[2] / 1000).toFixed(1)} N/mm; bars ${(c.barF / 1000).toFixed(0)} and ${(c.barR / 1000).toFixed(0)} kNm/rad; roll stiffness front share ${(c.kF / (c.kF + c.kR)).toFixed(2)}; yaw inertia ${c.Iz.toFixed(0)}, roll ${c.Ix}, pitch ${c.Iy}`
  )
  c.reset(20)
  c.step(2, { throttle: 0.05 })
  console.log(
    `settles: heave ${(c.zb * 1000).toFixed(1)} mm, travel ${c.tr.map((x) => (x * 1000).toFixed(1))}, loads ${c.fz.map((x) => x.toFixed(0))}, speed ${c.u.toFixed(2)}`
  )
  c.reset(1)
  let t = 0
  while (c.u < 27.8 && t < 20) {
    c.step(0.01, { throttle: 1 })
    t += 0.01
  }
  console.log(`0 to 100 km/h in ${t.toFixed(1)} s, rear spring travel ${(c.tr[2] * 1000).toFixed(0)} mm, pitch ${(c.pi * D).toFixed(2)}`)
  const x0 = c.z
  while (c.u > 0.5 && t < 40) {
    c.step(0.01, { brake: 0.92 })
    t += 0.01
    c.min = Math.min(c.min || 0, c.ax)
  }
  console.log(`stops in ${(c.z - x0).toFixed(0)} m, best ${(-c.min / G).toFixed(2)} g`)
}
