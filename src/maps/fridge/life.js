// What moves by the clock. Each is a pure function of the time t and of since (seconds since a car set it off, -1 if nothing has). A child's idea of motion: everything a bit too bouncy.
const S = Math.sin,
  C = Math.cos,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  frac = (x) => x - Math.floor(x),
  GONE = -400
const quat = (v, a) => {
    const s = S(a / 2)
    return [v[0] * s, v[1] * s, v[2] * s, C(a / 2)]
  },
  mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ]
/** Hand a quaternion to the engine, which wants yaw, pitch and roll. */
const set = (o, [x, y, z, w]) => {
  o.pitch = Math.asin(clamp(2 * (w * x - y * z), -1, 1))
  o.yaw = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
  o.roll = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
}
const about = (o, v, a) => set(o, quat(v, a))
/** half the tempo of the tune, in radians a second: one hop every other beat */
const BEAT = Math.PI * 0.9
/** Is it blinking now? seed: so that not everybody does it at once */
const blink = (t, seed = 0, every = 3.1) => {
  const u = frac(t / every + seed)
  return u < 0.045 || (u > 0.09 && u < 0.13)
}
const boing = (s, k = 5, d = 3) => (s < 0 ? 0 : S(s * k) * Math.exp(-s * d))

export const MOVERS = {
  /** the dinosaur looks about over the top of the television. When you come it ducks behind it, and comes up again, higher */
  dino: (t, s, p, o) => {
    const duck = s < 0 ? 0 : ease(0, 0.22, s) * (1 - ease(0.42, 0.62, s)),
      up = s < 0 ? 0 : ease(0.42, 0.62, s) * (1 - ease(2.8, 3.8, s)),
      a = 0.06 * S(t * 1.5) + 0.62 * duck - 0.1 * up + 0.1 * up * S(s * 13) * Math.exp(-(s - 0.6) * 1.1),
      b = 0.16 * S(t * 0.63) * (1 - up) + 0.13 * S(s * 7) * up
    set(o, mul(quat([0, 1, 0], b), quat(p.v, a)))
    o.y = 3.4 * up + 1.4 * up * boing(s - 0.6, 15, 3.4)
    if (p.lid && !blink(t, 0.2)) o.y = GONE
  },
  wag: (t, s, p, o) => {
    const k = s >= 0 ? 1 + 1.4 * Math.exp(-s * 0.5) : 1
    about(o, p.n, p.a * k * S(t * p.w * (s >= 0 && s < 4 ? 1.5 : 1)))
  },
  nod: (t, s, p, o) => {
    about(o, p.v, p.a * S(t * p.w * 0.5) + (s >= 0 ? -0.45 * Math.abs(S(s * 9)) * Math.exp(-s * 1.2) : 0))
  },
  /** a bar of the test card */
  bar: (t, s, p, o) => {
    o.x = p.x[0] * 0.1 * S(t * 9 + p.a)
    o.z = p.x[2] * 0.1 * S(t * 9 + p.a)
    o.y = 0.12 * S(t * 7 + p.a * 2)
  },
  /** falls the way it was hit, lies there, gets up with a bounce; the flame goes out and flares up again */
  candle: (t, s, p, o) => {
    if (s < 0) return
    const down = Math.min(1, (s / 0.34) ** 2),
      up = s > 4.2 ? clamp((s - 4.2) / 0.5) : 0,
      a =
        s < 4.2
          ? 1.5 * down - 0.22 * Math.abs(S((s - 0.34) * 11)) * Math.exp(-(s - 0.34) * 5) * (s > 0.34 ? 1 : 0)
          : 1.5 * (1 - up) - 0.24 * boing(s - 4.7, 13, 3.2)
    about(o, p.v, a)
    if (p.f && s < 5.1) o.y = GONE
    else if (p.f && s < 5.6) o.y = 0.5 * boing(s - 5.1, 16, 5)
  },
  /** somebody big is asleep under it */
  snore: (t, s, p, o) => {
    o.y = 0.55 * S(t * 1.6) + 0.12 * S(t * 3.2)
  },
  /** the monster leans out from under the bed, waves, and is overcome by shyness */
  peek: (t, s, p, o) => {
    const k = s < 0 ? 0 : ease(0, 0.35, s) * (1 - ease(3.4, 4.4, s))
    o.x = p.d[0] * 2.6 * k
    o.z = p.d[2] * 2.6 * k
    o.y = 0.35 * Math.abs(S(t * BEAT)) * (0.3 + k) + 0.5 * boing(s, 12, 3)
    if (p.wave) about(o, p.n, 0.25 + (0.75 * S(t * 9) - 0.2) * (0.15 + 0.85 * k))
  },
  /** out of the volcano and back into it, squashing nobody */
  spit: (t, s, p, o) => {
    const G = 13,
      T = (2 * p.v) / G + 0.9,
      u = frac(t / T + p.k) * T
    o.y = u * p.v - (G * u * u) / 2 - 1
    o.x = S(p.a) * p.s * u * 0.55
    o.z = C(p.a) * p.s * u * 0.55
    o.pitch = u * 3
    o.yaw = u * 2
  },
  ship: (t, s, p, o) => {
    set(o, mul(quat(p.a, 0.1 * S(t * 1.6)), quat(p.b, 0.07 * S(t * 1.13 + 1))))
    o.y = 0.45 * S(t * 2.1)
  },
  /** an orange, from a cannon, over your head */
  shot: (t, s, p, o) => {
    if (s < 0 || s > 3.4) {
      o.y = -0.2
      o.x = -p.d[0] * 1.6
      o.z = -p.d[2] * 1.6
      return
    }
    const k = 21 * s
    o.x = p.d[0] * k
    o.z = p.d[2] * k
    o.y = 9 * s - 6.4 * s * s
    if (o.y < -7.4) {
      const u = s - 2.06
      o.y = -7.4 + Math.abs(S(u * 7)) * 1.8 * Math.exp(-u * 1.8)
    }
    o.pitch = s * 6
  },
  /** 3 2 1, up it goes, and down again, a little too fast */
  rocket: (t, s, p, o) => {
    const top = 150
    let y = 0
    if (s >= 0.9 && s < 9) y = Math.min(top, 5 * (s - 0.9) ** 2 * (1 + 0.25 * (s - 0.9)))
    else if (s >= 9) y = s < 13 ? top * (1 - ease(9, 13, s)) : 1.6 * Math.abs(boing(s - 13, 7, 1.7))
    o.y = y
    const q = s >= 0 && s < 0.9 ? 0.05 * S(s * 60) : y > 1 ? 0.1 * S(t * 3) : 0
    about(o, p.n, q)
    if (p.f && !(s > 0.25 && s < 13)) o.y = GONE
    else if (p.f && s > 9) o.y += 0
  },
  rays: (t, s, p, o) => about(o, p.n, 0.13 * S(t * BEAT)),
  /** good day to you too */
  hat: (t, s, p, o) => {
    const u = t % 11,
      k = ease(0, 0.4, u) * (1 - ease(1.5, 1.9, u))
    o.y = 26 * k + 1.6 * Math.abs(S(t * BEAT))
    about(o, p.n, 0.45 * k + 0.03 * S(t * BEAT))
  },
  shake: (t, s, p, o) => {
    about(o, p.n, 0.05 * S(t * 5 + p.a) + 0.25 * boing(s, 14, 2.4))
  }
}
