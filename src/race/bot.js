import { clamp, damp, lerp, wrapPi } from '../core/math.js'

/** Drives a Car round the road. The rivals use it, the menus use it, and so do the tests. skill 0..1 speed, loose 0..1 how readily it slides, line: which side of the road it likes (-1..1). It never looks at where the player is. */
export class Bot {
  constructor(car, road, { skill = 0.8, loose = 0.5, line = 0, seed = 1 } = {}) {
    this.car = car
    this.road = road
    this.skill = skill
    this.loose = loose
    this.line = line
    this.in = { steer: 0, throttle: 1, brake: 0, hand: false, boost: false }
    this.t = seed * 7.3
    this.stuck = 0
    this.back = 0
    this.tries = 0 // how often it has had to back out of something without getting away from there: more than once, and somebody lifts it back onto the road
    this.a = {}
    this.want = 20
    this.rest = 0
    this.flick = 0
    this.way = 0
  }
  /** Fastest sensible speed looking ahead from s. */
  limit(s, v) {
    const R = this.road,
      hold = this.car.g.hold ?? 1, // slower in the rain, and slower still on snow
      A = lerp(13, 19, this.skill) * hold,
      B = lerp(11, 17, this.skill) * hold,
      n = Math.ceil((v * v) / (2 * B) / R.ds) + 12,
      i0 = Math.floor(s / R.ds)
    let lim = 90
    for (let j = 1; j < n; j += 2) {
      const i = R._i(i0 + j),
        k = Math.abs(R.k[i]),
        vc2 = A / Math.max(k, 0.0012)
      lim = Math.min(lim, Math.sqrt(vc2 + 2 * B * Math.max(0, j * R.ds - 5)))
    }
    return lim
  }
  step(dt) {
    const c = this.car,
      R = this.road,
      o = this.in,
      v = c.speed
    this.t += dt
    const look = clamp(4 + v * 0.36, 6, 24),
      k = R.at(c.s + look * 1.4, 0, this.a).k,
      inside = clamp(k * 24, -1, 1) * 0.27,
      d = (this.line * 0.22 + inside + Math.sin(this.t * 0.23) * 0.05) * c.roadW,
      p = R.at(c.s + look, clamp(d, -c.roadW * 0.33, c.roadW * 0.33), this.a)
    const dirV = v > 3 ? Math.atan2(c.vx, c.vz) : c.yaw,
      err = wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - dirV),
      need = (v * v * 2 * Math.sin(clamp(err, -1.5, 1.5))) / look,
      lim = (this.want = this.limit(c.s, v)),
      over = v - lim
    if (c.wings) {
      // up in the air there is little to do: point where the road goes
      o.steer += (clamp(err * 1.8, -1, 1) - o.steer) * damp(10, dt)
      o.throttle = 1
      o.brake = 0
      o.hand = false
      return o
    }
    let steer
    this.rest -= dt
    o.throttle = over < -0.4 ? 1 : over < 0.8 ? 0.5 : over < 1.5 ? 0.22 : 0
    o.brake = over > 1.5 ? clamp(over / 6, 0, 1) : 0
    const near = R.at(c.s + v * 0.3, 0, this.a).k,
      corner = Math.abs(near),
      side = Math.sign(near)
    if (c.slide) {
      // in a slide: choose an angle that suits the bend, and balance it with small hands and the right foot. (Beside the road there is nothing to show off: straighten up, a car that grips turns back sooner)
      const D = Math.sign(c.beta) || side,
        bend = need * D,
        aim =
          bend < 4 || c.c.edge > 1.5
            ? 0
            : clamp(0.14 + bend * lerp(0.024, 0.04, this.loose), 0.14, lerp(Math.min(0.35, c.T.aim), c.T.aim, this.loose)),
        e = aim - c.beta * D,
        turn = (c.yr - need / Math.max(6, v)) * D
      steer = clamp((aim > 0 ? lerp(0.42, 0.56, this.loose) : 0) + e * 1.9 - turn * 0.32, -1, 1) * D
      o.throttle = Math.max(over < 4 ? this.loose * 0.6 : 0, Math.min(o.throttle, clamp(0.85 + e * 1.4, 0.25, 1)))
      o.brake *= 0.6
      this.rest = lerp(1.6, 0.2, this.loose)
    } else {
      steer = clamp(need / (21 * (c.g.hold ?? 1)) + c.T.minR * clamp(1 - v / 12) * Math.sin(err) * 0.35, -0.95, 0.95)
      if (this.loose < 0.3 && Math.abs(c.beta) > 0.1) o.throttle *= 0.6
    }
    // the loose ones throw the car the wrong way just before a tight bend, so that it swings in by its own weight
    const next = R.at(c.s + v * 0.62, 0, this.a).k
    if (this.flick > 0) {
      this.flick -= dt
      steer = -this.way * 0.9
      o.brake = 0
      if (this.flick <= 0) this.kick = 0.32
    } else if (
      this.loose > 0.7 &&
      !c.slide &&
      c.grounded &&
      this.rest < 0 &&
      v > 17 &&
      Math.abs(next) > 0.034 &&
      corner < 0.012 &&
      Math.abs(c.d) < c.roadW * 0.3
    ) {
      this.flick = 0.3
      this.way = Math.sign(next)
      this.rest = 1.2
    }
    o.steer += (steer - o.steer) * damp(18, dt)
    this.kick =
      c.slide && Math.abs(c.beta) > 0.3
        ? 0
        : !c.slide &&
            c.air >= 0 && // not while it is still finding its feet after a jump
            this.rest < 0 &&
            this.loose > 0.15 &&
            v > 11 &&
            v < 34 && // a slide from more than 120 km/h needs more room than there is
            corner > lerp(0.05, 0.014, this.loose) &&
            v * v * corner > 8 &&
            Math.sign(o.steer) === side &&
            Math.abs(o.steer) > 0.3
          ? 0.55
          : Math.max(0, (this.kick || 0) - dt)
    o.hand = this.kick > 0 || (this.loose > 0.7 && c.slide && c.tSlide < 0.3 && Math.abs(c.beta) < 0.5) // the loose ones hold DRIFT until the tail is well out, and keep a foot on the throttle
    if (this.back > 0) {
      this.back -= dt
      o.throttle = 0
      o.brake = 1
      o.steer = -Math.sign(err) * 0.9
      o.hand = false
    } else {
      this.stuck = v < 2.2 ? this.stuck + dt : 0
      if (v > 12) this.tries = 0
      if (this.stuck > 1.4) {
        this.back = 1.1
        this.stuck = 0
        if (c.throttle > 0.3) this.tries++ // (not while it waits for the start)
      }
    }
    return o
  }
}
