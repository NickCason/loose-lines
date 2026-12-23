// Everything in Porto Storto that moves. Each function is a pure sum over the clock t and `since` (seconds since a car set it off, -1 if nothing has): no memory, so UNDO and slow motion are free.
const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  frac = (x) => x - Math.floor(x),
  GONE = -400
// ---- turning about any axis (quaternions, then the yaw pitch roll the engine wants)
const ax = (x, y, z, a) => {
    const s = S(a / 2)
    return [x * s, y * s, z * s, C(a / 2)]
  },
  mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ]
const set = (o, q) => {
  const [x, y, z, w] = q
  o.pitch = Math.asin(clamp(2 * (w * x - y * z), -1, 1))
  o.yaw = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
  o.roll = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
}
const about = (o, v, a) => set(o, ax(v[0], v[1], v[2], a)),
  spun = (q, v) => {
    const [x, y, z, w] = q,
      tx = 2 * (y * v[2] - z * v[1]),
      ty = 2 * (z * v[0] - x * v[2]),
      tz = 2 * (x * v[1] - y * v[0])
    return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
  }
/** Along a line of points [[x, y, z, yaw], ...] `step` metres apart, starting from where the thing was drawn. */
const along = (P, step, u, o) => {
  const f = clamp(u / step, 0, P.length - 1.001),
    i = Math.floor(f),
    k = f - i,
    a = P[i],
    b = P[i + 1]
  let dy = b[3] - a[3]
  if (dy > Math.PI) dy -= TAU
  if (dy < -Math.PI) dy += TAU
  o.x = a[0] + (b[0] - a[0]) * k - P[0][0]
  o.y = a[1] + (b[1] - a[1]) * k - P[0][1]
  o.z = a[2] + (b[2] - a[2]) * k - P[0][2]
  return a[3] + dy * k
}
/** How far something has rolled after s seconds: pushes off with a, never faster than v. */
const roll = (s, a, v) => {
  const t = v / a
  return s <= 0 ? 0 : s < t ? (a * s * s) / 2 : (a * t * t) / 2 + v * (s - t)
}
const bounce = (s, v, g = 13, k = 0.45) => {
  let y = 0
  for (let n = 0, t = s, u = v; n < 5 && t >= 0; n++) {
    const T = (2 * u) / g
    if (t < T) {
      y = u * t - (g * t * t) / 2
      break
    }
    t -= T
    u *= k
  }
  return y
}
const topple = (s, a, T = 0.55) => (s <= 0 ? 0 : s < T ? a * (s / T) ** 2 : a - 0.16 * Math.abs(S((s - T) * 9)) * Math.exp(-(s - T) * 5))

export const MOVERS = {
  // ---- always
  bob: (t, s, p, o) => {
    const a = t * p.w + p.a
    o.y = S(a) * 0.11 * p.k
    set(o, mul(ax(p.u[0], 0, p.u[2], S(a * 0.83 + 1) * 0.055 * p.k), ax(p.u[2], 0, -p.u[0], S(a * 0.61) * 0.03 * p.k)))
  },
  beam: (t, s, p, o) => {
    o.yaw = t * 0.42
  },
  vane: (t, s, p, o) => {
    o.yaw = 0.9 * S(t * 0.31) + 0.5 * S(t * 0.83 + 1) + 0.12 * S(t * 3.7) + (s >= 0 ? 22 * (1 - Math.exp(-s * 0.6)) : 0)
  },
  hand: (t, s, p, o) => about(o, p.n, -(t * p.v + (s >= 0 ? p.v * 26 * (1 - Math.exp(-s * 0.7)) : 0) + 0.1 * S(t * 7) * p.v)),
  sun: (t, s, p, o) => about(o, p.n, t * 0.35 + 0.06 * S(t * 2.2)),
  rock: (t, s, p, o) => about(o, p.n, p.k * S(t * p.w + (p.a || 0))),
  cup: (t, s, p, o) => {
    const u = frac(t * p.v + p.a),
      e = 4 * u * (1 - u)
    o.x = p.d[0] * u
    o.y = p.d[1] * u - p.sag * e
    o.z = p.d[2] * u
    set(o, mul(ax(p.n[0], 0, p.n[2], 0.1 * S(t * 1.7 + p.a * 40)), ax(p.n[2], 0, -p.n[0], 0.07 * S(t * 1.1 + p.a * 9))))
    if (u < 0.015 || u > 0.985) o.y = GONE
  },
  nun: (t, s, p, o) => {
    const a = (-t * p.v) / p.R + p.a,
      w = 0.5 * S(t * 0.9)
    o.x = S(a) * p.R - S(p.a) * p.R
    o.z = C(a) * p.R - C(p.a) * p.R
    o.y = 0.02
    set(o, mul(ax(0, 1, 0, a - p.a + 0.28 * w), ax(S(p.a - Math.PI / 2), 0, C(p.a - Math.PI / 2), 0.3 + 0.06 * S(t * 5))))
  },
  ball: (t, s, p, o) => {
    if (s >= 0 && s < 7) {
      const k = clamp(s / 3.2)
      o.x = p.far[0] * k
      o.z = p.far[1] * k
      o.y = bounce(s, 11, 14, 0.62)
      o.pitch = -s * 7
      return
    }
    const q = (t + 1) % 2.6,
      k = clamp(q / 0.62),
      b = clamp((q - 1.15) / 1.2),
      h = b > 0 ? 1 - ease(0, 1, b) : k,
      side = S(Math.floor((t + 1) / 2.6) * 2.4) * 1.3
    o.x = p.to[0] * h + p.side[0] * side * h
    o.z = p.to[1] * h + p.side[1] * side * h
    o.y = b > 0 ? Math.abs(S(b * 9)) * 0.4 * (1 - b) : 1.7 * S(k * 2.7) * (k < 1 ? 1 : 0)
    o.pitch = -q * 9
  },
  keeper: (t, s, p, o) => {
    const n = Math.floor((t + 1) / 2.6),
      q = (t + 1) % 2.6,
      side = S(n * 2.4 + (n % 3 === 0 ? 2 : 0)),
      k = ease(0.15, 0.6, q) * (1 - ease(1.5, 2.3, q))
    o.x = p.side[0] * side * 1.4 * k
    o.z = p.side[1] * side * 1.4 * k
    o.y = 0.5 * S(clamp((q - 0.15) / 0.6) * Math.PI)
    about(o, p.n, -side * 1.15 * k)
  },
  sail: (t, s, p, o) => {
    const a = t * 0.026 + p.a
    o.x = p.w * S(a)
    o.y = 0.16 * S(t * 0.9)
    o.yaw = Math.PI * ease(0.12, -0.12, C(a))
    o.roll = 0.05 * S(t * 0.7)
  },
  whale: (t, s, p, o) => {
    const q = (t + p.a) % 17
    if (p.part === 0) {
      o.y = -7 + 7.1 * ease(0, 1.6, q) * (1 - ease(5, 6.6, q)) + 0.1 * S(t * 1.6)
      o.x = q * 0.7
      about(o, [0, 0, 1], 0.12 * (0.5 - ease(3.6, 6.4, q)))
    } else if (p.part === 1) {
      o.x = 2.6
      o.y = q > 2 && q < 4.4 ? 0.2 * S(t * 16) : GONE
    } else {
      o.y = -12 + 12.4 * ease(6, 7.4, q) * (1 - ease(10.2, 11.6, q))
      o.x = q * 0.7
      about(o, [0, 0, 1], 0.5 * S((q - 7.4) * 2.6) * ease(7.4, 7.9, q) * (1 - ease(9.4, 10, q)))
    }
  },
  drip: (t, s, p, o) => {
    o.y = -frac(t * p.v + p.a) * p.h
  },
  puff: (t, s, p, o) => {
    const u = frac(t * 0.34 + p.a)
    o.y = u * 3.2
    o.x = 0.4 * S(t * 1.3 + p.a * 9) * u
    o.yaw = t * 0.8
    if (s >= 0 && s < 2.4) o.y += 2.5 * S(s * 1.3)
  },
  // ---- the cat
  breathe: (t, s, p, o) => {
    const b = S(t * 1.05 + p.a)
    o.y = p.k * (b + 0.22 * b * b)
    if (s >= 0 && s < 6) o.y += 0.3 * p.k * S(clamp(s * 1.6) * Math.PI)
  },
  head: (t, s, p, o) => {
    const up = s < 0 ? 0 : ease(0.1, 0.7, s) * (1 - ease(4.6, 6.6, s)),
      look = s < 0 ? 0 : ease(0.4, 2.4, s) * (1 - ease(4.4, 6.4, s)),
      q = mul(ax(0, 1, 0, look * p.turn), ax(p.n[0], p.n[1], p.n[2], up * 0.3 + 0.018 * S(t * 1.05 + 0.6)))
    set(o, q)
    o.y = up * 1.1 + 0.06 * S(t * 1.05 + 0.5) * (1 - up)
    if (p.f) {
      const open = s > 0.3 && s < 5.6 && !(s > 2.2 && s < 2.32) ? 0 : -1.5,
        f = spun(q, p.f)
      o.x += f[0] * open
      o.y += f[1] * open
      o.z += f[2] * open
    }
  },
  flick: (t, s, p, o) => {
    const q = t % 7.3,
      idle = 0.1 * S(t * 0.8) + (q < 1.3 ? 0.55 * S(q * 9.7) * Math.exp(-q * 1.6) : 0),
      a = s >= 0 && s < 6 ? 0.7 * S(s * 5.2) * Math.exp(-s * 0.35) : 0
    about(o, p.n, idle + a)
  },
  zed: (t, s, p, o) => {
    const u = frac(t * 0.24 + p.a)
    o.y = -2.6 + u * 6.4
    o.x = 0.5 * S(t * 1.4 + p.a * 7)
    o.z = 0.3 * S(t + p.a)
    if (s > 0.1 && s < 7.5) o.y = GONE
  },
  shout: (t, s, p, o) => {
    o.y = s >= (p.t0 || 0) && s < (p.t0 || 0) + p.T ? 0.15 * S(t * 14) : GONE
  },
  // ---- set off by a car
  card: (t, s, p, o) => {
    const u = s - p.t0,
      up = s < 0 || u < 0 ? 0 : u < 0.14 ? u / 0.14 : 1 + 0.14 * S((u - 0.14) * 16) * Math.exp(-(u - 0.14) * 5)
    o.y = -p.h * (1 - up * (1 - ease(5, 5.6, s)))
  },
  bell: (t, s, p, o) =>
    about(o, p.n, 0.05 * S(t * 1.2 + p.a) + (s >= 0 ? p.k * S(s * p.w) * Math.min(1, s * 2.5) * Math.exp(-s * 0.22) : 0)),
  shut: (t, s, p, o) => {
    const k = s < 0 ? 0 : s < 0.16 ? s / 0.16 : s < 6.5 ? 1 + 0.22 * S((s - 0.16) * 17) * Math.exp(-(s - 0.16) * 4) : 1 - ease(6.5, 9, s)
    o.yaw = p.q * k * 2.5
  },
  lean: (t, s, p, o) => {
    const k = s < 0 ? 0 : ease(0.12, 0.5, s) * (1 - ease(5.4, 6.4, s))
    o.x = p.n[0] * k * p.k
    o.z = p.n[2] * k * p.k
    o.y = (p.y || 0) * k
  },
  rug: (t, s, p, o) => {
    const k = s < 0 ? 0 : ease(0.2, 0.6, s) * (1 - ease(5.2, 6.2, s))
    o.x = p.n[0] * k * p.k
    o.z = p.n[2] * k * p.k
    about(o, p.a, (0.35 + 0.75 * S(s * 13)) * k * (s < 4.8 ? 1 : 0.3))
  },
  bucket: (t, s, p, o) => {
    const u = s - 0.55
    if (s < 0 || u < 0 || u > 1.5) {
      o.y = GONE
      return
    }
    o.x = p.n[0] * 5.2 * u
    o.z = p.n[2] * 5.2 * u
    o.y = 1.6 * u - 5.6 * u * u
    about(o, p.a, u * 2)
  },
  spin: (t, s, p, o) => {
    o.yaw = p.v * (s >= 0 ? 1 - Math.exp(-s * 0.75) : 0) + 0.15 * S(t * 0.6)
  },
  tray: (t, s, p, o) => {
    const e = s < 0 ? 0 : Math.exp(-s * 0.55),
      a = 0.05 * S(t * 2) + 0.42 * e * S(s * 5.4),
      b = 0.3 * e * S(s * 3.9 + 0.6)
    if (p.top) {
      o.x = p.a[2] * -(a * 1.5)
      o.z = p.a[0] * (a * 1.5)
      o.y = -0.25 * Math.abs(a) + (s >= 0 && s < 1.2 ? bounce(s, 3, 11, 0.3) : 0)
      set(o, mul(ax(p.a[0], 0, p.a[2], a * 1.9), ax(0, 1, 0, b * 3)))
    } else about(o, p.a, a)
  },
  ladder: (t, s, p, o) => {
    const k = s < 0 ? 0 : s < 3.4 ? S(clamp(s / 3.4) * Math.PI) ** 0.8 : 0
    about(o, p.a, p.k * k + (s >= 0 ? 0.05 * S(s * 11) * Math.exp(-s * 0.5) : 0))
    if (s > 3.4) about(o, p.a, 0.05 * S((s - 3.4) * 20) * Math.exp(-(s - 3.4) * 4))
  },
  fly: (t, s, p, o) => {
    const u = s - (p.t0 || 0)
    if (u <= 0) return
    const T = p.T || 4.5,
      k = clamp(u / T),
      h = p.h * S(clamp(k * 1.02) * Math.PI) ** 0.8
    o.x = p.to[0] * ease(0, 1, k) + 0.8 * S(u * 3) * (1 - k)
    o.z = p.to[1] * ease(0, 1, k)
    o.y = h + p.to[2] * k + (k >= 1 ? 0.1 * S(t * 1.3) : 0)
    set(o, mul(ax(0, 1, 0, u < T ? u * 2.4 : T * 2.4), ax(0.8, 0, 0.6, (p.flip ?? 2.7) * ease(0, 1, k) + 0.3 * S(u * 4) * (1 - k))))
  },
  rise: (t, s, p, o) => {
    if (s < 0) {
      o.x = 0.12 * S(t * 0.9 + p.a)
      o.z = 0.1 * S(t * 0.7 + p.a * 2)
      return
    }
    o.y = s * (1.6 + p.a * 0.25) + 0.12 * s * s
    o.x = 1.4 * S(s * 0.6 + p.a) + s * 0.5
    o.z = 1.1 * S(s * 0.47 + p.a * 2) - 1.1 * S(p.a * 2) + s * 0.35
    if (s > 26) o.y = GONE
  },
  hats: (t, s, p, o) => {
    if (s < 0) return
    const u = s - p.t0
    o.y = u > 0 && u < 5 ? bounce(u % 1.7, 6.4 - Math.floor(u / 1.7), 9.5, 0) : 0
    o.yaw = u > 0 && u < 5 ? u * 5 * p.q : 0
    o.x = u > 0 && u < 5 ? 0.2 * S(u * 3) : 0
  },
  lid: (t, s, p, o) => {
    const boil = Math.max(0, S(t * 0.9)) ** 3
    o.y = 0.16 * boil * Math.abs(S(t * 11))
    o.roll = 0.05 * boil * S(t * 13)
    if (s >= 0 && s < 4) {
      const u = s - (p.t0 || 0)
      if (u > 0) {
        o.y += bounce(u, 15, 15, 0.3)
        about(o, [0.6, 0, 0.8], u < 2 ? TAU * ease(0, 2, u) : 0)
      }
    }
  },
  flap: (t, s, p, o) => {
    o.yaw = 0.16 * S(t * 1.6) + (s >= 0 && s < 4 ? 0.75 * S(s * 15) * Math.exp(-s * 0.8) : 0)
  },
  wheel: (t, s, p, o) => about(o, p.n, 0.7 * S(t * 0.6) + (s >= 0 ? 9 * S(s * 1.7) * Math.exp(-s * 0.5) : 0)),
  run: (t, s, p, o) => {
    if (s < 0) return
    const L = (p.P.length - 1) * p.step,
      u = Math.min(L, roll(s - (p.t0 || 0), p.acc, p.v)),
      y = along(p.P, p.step, u, o),
      go = u > 0 && u < L ? 1 : 0
    set(o, mul(ax(0, 1, 0, y - p.P[0][3]), ax(C(p.P[0][3]), 0, -S(p.P[0][3]), go * 0.16 * S(s * 15))))
    o.y += go * 0.28 * Math.abs(S(s * 7.5))
  },
  cart: (t, s, p, o) => {
    if (s < 0) return
    const L = (p.P.length - 1) * p.step,
      u = Math.min(L, roll(s, p.acc, p.v)),
      y = along(p.P, p.step, u, o),
      go = u < L ? 1 : 0
    o.yaw = y - p.P[0][3] + go * 0.12 * S(s * 2.1)
    o.y += go * 0.07 * Math.abs(S(s * 16))
    o.roll = go * 0.05 * S(s * 9)
    const h = p.jump
    if (h) {
      const e = (u - h) / 16
      if (e > 0 && e < 1) o.y += 3.4 * e * (1 - e) * 1.6
    }
  },
  barrel: (t, s, p, o) => {
    const u0 = s - p.t0
    if (s < 0 || u0 <= 0) return
    const L = (p.P.length - 1) * p.step,
      u = Math.min(L, roll(u0, p.acc || 9, p.v)),
      y = along(p.P, p.step, u, o),
      h = p.P[0][3]
    set(o, mul(mul(ax(0, 1, 0, y + 0.25 * S(u * 0.16 + p.a)), ax(1, 0, 0, u / p.r)), ax(0, 1, 0, -h)))
    if (u < L) o.y += bounce(u0, 5.5, 14, 0.55) + 0.22 * Math.abs(S(u * 0.5 + p.a))
  },
  topple: (t, s, p, o) => {
    if (s >= 0) about(o, p.n, topple(s - p.t0, p.k, p.T))
  },
  drop: (t, s, p, o) => {
    const f =
      s < 0
        ? 0
        : s < 0.75
          ? -p.h * (s / 0.75) ** 2
          : s < 5
            ? -p.h + 1.5 * Math.abs(S((s - 0.75) * 4.2)) * Math.exp(-(s - 0.75) * 1.7)
            : -p.h * (1 - ease(5, 11, s))
    o.y = f
    about(o, p.n, 0.05 * S(t * 1.1) + (s >= 0.75 && s < 8 ? 0.22 * S((s - 0.75) * 4) * Math.exp(-(s - 0.75) * 0.6) : 0))
    if (s >= 0) o.yaw += 0.3 * ease(0, 1, s)
  },
  dive: (t, s, p, o) => {
    if (s < 0) {
      o.y = 0.1 * Math.abs(S(t * 3))
      return
    }
    const u = s - 0.35
    if (u < 0) {
      o.y = -0.35 * S((s / 0.35) * Math.PI)
      return
    }
    o.x = p.n[0] * 3.6 * u
    o.z = p.n[2] * 3.6 * u
    o.y = 7.4 * u - 7.5 * u * u
    about(o, p.a, Math.min(u, 1.35) * 4.4)
    if (o.y < -5.5) o.y = GONE
  },
  board: (t, s, p, o) => {
    const a = s < 0 ? 0.03 * Math.abs(S(t * 3)) : -0.16 * S(s * 13) * Math.exp(-s * 1.5)
    about(o, p.a, a)
  },
  splash: (t, s, p, o) => {
    const u = s - p.t0
    o.y = s < 0 || u < 0 || u > 1.3 ? GONE : 2.4 * S((u / 1.3) * Math.PI) - 1.6
  },
  pants: (t, s, p, o) => {
    if (s < 0) {
      o.z = 0
      about(o, p.n, 0.12 * S(t * 2.1))
      return
    }
    const u = Math.min(s, 6),
      k = u / 6
    along(p.P, p.step, k * (p.P.length - 1) * p.step, o)
    o.y += 4.5 * S(k * Math.PI) + 1.1 * S(u * 2.6) * (1 - k)
    o.yaw = u * 1.1 * (1 - k)
    o.pitch = 0.6 * S(u * 3.3) * (1 - k)
    o.roll = 0.5 * S(u * 2.2) * (1 - k)
  },
  trunk: (t, s, p, o) => {
    const up = s < 0 ? 0 : ease(0.1, 0.4, s) * (1 - ease(4, 6, s))
    set(
      o,
      mul(ax(0, 1, 0, 0.35 * S(t * 0.7) * (1 - up) + 0.5 * S(s * 9) * Math.exp(-Math.max(0, s)) * up), ax(p.n[0], 0, p.n[2], -up * 0.5))
    )
    o.y = 0.05 * S(t * 1.3) + up * 0.15
  }
}
