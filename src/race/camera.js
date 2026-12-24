import { clamp, damp, lerp, smooth, wrapPi } from '../core/math.js'
/** Nobody sees farther to the sides than on a wide phone: a picture that is wider still is cut out of that one, not bent. fov: degrees from bottom to top. */
export const WIDEST = 2.2,
  level = (fov, aspect) => (aspect > WIDEST ? (Math.atan((Math.tan((fov * Math.PI) / 360) * WIDEST) / aspect) * 360) / Math.PI : fov)
/** The chase camera. It follows where the car is GOING and lets the car swing across the picture, so a slide shows its flank. */
export class Chase {
  constructor(cam, ground, solids) {
    this.cam = cam
    this.g = ground
    this.sol = solids
    this.yaw = 0
    this.y = 0
    this.d = 5.6
    this.fov = 58
    this.t = 0
    this.shake = 0
    this.rough = 1 // from the settings: 0 for people who would rather not be shaken
    this.k = 0
    this.side = 0
    this.mode = 0
    this.q = {}
  }
  snap(c) {
    this.yaw = c.yaw
    this.y = c.y
    this.side = 0
    this.d = 5.6
    this.first = true
  }
  /** high: 0 to 1, for whoever flies: from farther up and back, so that one sees the wings. */
  step(c, dt, aspect, { boost = 0, jolt = 0, look = 0, high = 0 } = {}) {
    this.t += dt
    const v = c.speed,
      go = v > 4 ? Math.atan2(c.vx, c.vz) : c.yaw,
      rev = v > 4 && c.fwd < -1,
      want = rev ? c.yaw : wrapPi(go + c.beta * (c.slide ? 0.3 : 0.5)) + look
    this.yaw = wrapPi(this.yaw + wrapPi(want - this.yaw) * damp(this.first ? 1e3 : c.slide ? 5.2 : 7.5, dt))
    this.side = lerp(this.side, clamp(-c.beta * 1.15, -1.05, 1.05), damp(3.2, dt))
    const tall = clamp(1.15 - aspect, 0, 0.75),
      f = smooth(4, 60, v)
    const M = [
        { d: 5.7, h: 1.92, l: 0.95 },
        { d: 7.4, h: 2.9, l: 0.7 },
        { d: 3.5, h: 1.22, l: 0.95 }
      ][this.mode],
      dist = M.d + f * 0.55 - boost * 0.35 + tall * 2.6 + high * 1.7,
      h = M.h + tall * 0.7 + f * 0.05 + high * 1.9
    this.d = lerp(this.d, dist, damp(4, dt))
    this.y = this.first ? c.y : lerp(this.y, c.y, damp(c.grounded ? 14 : 7, dt))
    this.first = false
    const s = Math.sin(this.yaw),
      co = Math.cos(this.yaw),
      rx = -co,
      rz = s
    let d = this.d
    const px = (k) => c.x - s * k + rx * this.side * 0.75,
      pz = (k) => c.z - co * k + rz * this.side * 0.75
    if (this.sol)
      for (let k = 1.6; k < this.d + 0.5; k += 0.7)
        if (this.sol.inside(px(k), this.y + h * 0.8, pz(k))) {
          d = Math.max(1.7, k - 0.8)
          break
        }
    this.k = d < (this.k || d) ? d : lerp(this.k || d, d, damp(3, dt))
    d = this.k
    const x = px(d),
      z = pz(d)
    let y = this.y + h + (this.d - d) * 0.22
    const g = this.g.at(x, z, y, -1, this.q)
    y = Math.max(y, g.y + 0.75)
    this.shake = Math.max(this.shake * (1 - 6 * dt), jolt)
    const sh = (this.shake * 0.13 + f * f * 0.01 + boost * 0.012) * this.rough,
      n = (a) => Math.sin(this.t * 31 * a) * Math.sin(this.t * 17.3 * a + a)
    this.cam.position.set(x + n(1.1) * sh, y + n(1.7) * sh, z + n(1.3) * sh)
    this.cam.up.set(rx * clamp(c.ay * -0.0016, -0.035, 0.035), 1, rz * clamp(c.ay * -0.0016, -0.035, 0.035))
    const L = 3.4 + f * 2,
      low = clamp(aspect - WIDEST) * 0.55 // a very wide picture is a low one: look down a little, so that the wheels are in it
    this.cam.lookAt(c.x + s * L, this.y + M.l - low + f * 0.12 + n(0.7) * sh * 0.5, c.z + co * L)
    this.fov = lerp(this.fov, 56 + f * 13 + boost * 7 + tall * 20, damp(4.5, dt))
    this.cam.fov = level(this.fov, aspect)
    this.cam.aspect = aspect
    this.cam.updateProjectionMatrix()
    this.cam.updateMatrixWorld()
  }
}
