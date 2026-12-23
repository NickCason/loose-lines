// A real tyre in numbers, for the reference car only (the game has its own small tyre in src/car/physics.js).
// The numbers are a measured 245/40 R18 road tyre in "Magic Formula" form (PAC2002), published with Project Chrono (BSD licence):
// https://raw.githubusercontent.com/projectchrono/chrono/main/data/vehicle/sedan/tire/Sedan_Pac02Tire.tir
// Two things in it matter most here. Grip per newton falls as the load goes up (PDY2: 17 % less for twice the load). And past its best angle the tyre does not let go: at 30 degrees it still gives 94 % of its best.
const P = {
  FZ0: 4850 * 0.81,
  PCY1: 1.3507,
  PDY1: 1.0489,
  PDY2: -0.18033,
  PEY1: -0.0074722,
  PKY1: 21.92,
  PKY2: 2.0012,
  PCX1: 1.6411,
  PDX1: 1.1739,
  PDX2: -0.16395,
  PEX1: 0.46403,
  PEX2: 0.25022,
  PKX1: 22.303,
  PKX2: 0.48896,
  PTY1: 2.1439,
  PTY2: 1.9829,
  PTX1: 2.3657,
  PTX2: 1.4112,
  KZ: 280835,
  W: 0.245,
  R: 0.344
}

/** width in metres scales how much load the tyre is made for; grip scales friction (1 = the road tyre as measured). */
export class Tyre {
  constructor({ width = 0.245, radius = 0.344, grip = 1 } = {}) {
    this.fz0 = (P.FZ0 * width) / P.W
    this.r = radius
    this.g = grip
    this.kz = (P.KZ * width) / P.W
    this.o = { fx: 0, fy: 0 }
  }
  muY(fz) {
    return Math.max(0.3, this.g * (P.PDY1 + (P.PDY2 * (fz - this.fz0)) / this.fz0))
  }
  muX(fz) {
    return Math.max(0.3, this.g * (P.PDX1 + (P.PDX2 * (fz - this.fz0)) / this.fz0))
  }
  /** Sideways force at slip angle a (radians), pure cornering. */
  fy0(a, fz) {
    if (fz <= 0) return 0
    const D = this.muY(fz) * fz,
      K = P.PKY1 * this.fz0 * Math.sin(2 * Math.atan(fz / (P.PKY2 * this.fz0))),
      B = K / (P.PCY1 * D),
      x = B * a
    return D * Math.sin(P.PCY1 * Math.atan(x - P.PEY1 * (x - Math.atan(x))))
  }
  /** Lengthways force at slip ratio k, pure driving or braking. */
  fx0(k, fz) {
    if (fz <= 0) return 0
    const d = (fz - this.fz0) / this.fz0,
      D = this.muX(fz) * fz,
      K = fz * (P.PKX1 + P.PKX2 * d),
      E = P.PEX1 + P.PEX2 * d,
      B = K / (P.PCX1 * D),
      x = B * k
    return D * Math.sin(P.PCX1 * Math.atan(x - E * (x - Math.atan(x))))
  }
  /** Slip that gives the most: angle (radians) and ratio. */
  peakA(fz) {
    fz = Math.max(fz, 50)
    const D = this.muY(fz) * fz,
      K = P.PKY1 * this.fz0 * Math.sin(2 * Math.atan(fz / (P.PKY2 * this.fz0)))
    return Math.tan(Math.PI / 2 / P.PCY1) / (K / (P.PCY1 * D))
  }
  peakK(fz) {
    fz = Math.max(fz, 50)
    const d = (fz - this.fz0) / this.fz0,
      D = this.muX(fz) * fz,
      K = fz * (P.PKX1 + P.PKX2 * d)
    return (1.35 * Math.tan(Math.PI / 2 / P.PCX1)) / (K / (P.PCX1 * D))
  }
  /** Metres of rolling before a new slip angle is felt in full (63 %). */
  relax(fz) {
    return Math.max(0.12, P.PTY1 * Math.sin(2 * Math.atan(fz / (P.PTY2 * this.fz0))) * this.r)
  }
  relaxK(fz) {
    return Math.max(0.1, (fz / this.fz0) * (P.PTX1 + (P.PTX2 * (fz - this.fz0)) / this.fz0) * this.r)
  }
  /** Both at once: the two slips are measured against their own best values, share one curve, and past the peak the force turns to point straight against the sliding. t = tangent of the slip angle. Force on the car, + left and + forward. */
  force(k, t, fz) {
    const o = this.o
    if (fz <= 0) {
      o.fx = o.fy = 0
      return o
    }
    const ka = this.peakK(fz),
      aa = this.peakA(fz),
      nk = k / ka,
      na = t / aa,
      s = Math.hypot(nk, na)
    if (s < 1e-9) {
      o.fx = o.fy = 0
      return o
    }
    const fx = this.fx0(s * ka, fz),
      fy = this.fy0(s * aa, fz),
      full = Math.min(1, Math.max(0, (s - 1) / 4)),
      l = Math.hypot(k, t),
      cx = (nk / s) * (1 - full) + (k / l) * full,
      cy = (na / s) * (1 - full) + (t / l) * full,
      n = Math.hypot(cx, cy) || 1
    o.fx = (fx * cx) / n
    o.fy = (-fy * cy) / n
    return o
  }
}
if (process.argv[1]?.endsWith('tyre.mjs')) {
  const D = 180 / Math.PI
  for (const [n, t, l] of [
    ['front 285', new Tyre({ width: 0.285, radius: 0.34 }), 2950],
    ['rear 360', new Tyre({ width: 0.36, radius: 0.365 }), 3900]
  ]) {
    console.log(`--- ${n}: made for ${t.fz0.toFixed(0)} N`)
    for (const k of [0.4, 0.7, 1, 1.4, 1.8]) {
      const f = l * k
      console.log(
        `load ${f.toFixed(0).padStart(5)} N  grip ${t.muY(f).toFixed(3)}  best angle ${(t.peakA(f) * D).toFixed(1)}  at 30 deg ${((t.fy0(30 / D, f) / t.fy0(t.peakA(f), f)) * 100).toFixed(0)} %  relaxation ${t.relax(f).toFixed(2)} m  best slip ratio ${t.peakK(f).toFixed(3)}  full wheelspin leaves ${((t.fx0(1.5, f) / t.fx0(t.peakK(f), f)) * 100).toFixed(0)} %`
      )
    }
  }
}
