// Everything on the page that moves. Each function is a pure sum over the clock t and s, the seconds since a car set it off (-1 if nothing has).
const S = Math.sin,
  C = Math.cos,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  frac = (x) => x - Math.floor(x),
  /** The way from here to p.to (x and z), begun at p.t0 and done in p.T seconds, with a bow of p.arc in the middle. And how much of it is done */
  bow = (p, s) => {
    const k = ease(0, p.T, s - p.t0),
      b = S(k * Math.PI)
    return [p.to[0] * k + p.arc[0] * b, p.to[1] * k + p.arc[1] * b, k]
  },
  GONE = -400
// ---- turning about any axis (quaternions, then the yaw pitch roll the engine wants)
const ax = (v, a) => {
    const s = S(a / 2)
    return [v[0] * s, v[1] * s, v[2] * s, C(a / 2)]
  },
  mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ],
  set = (o, [x, y, z, w]) => {
    o.pitch = Math.asin(clamp(2 * (w * x - y * z), -1, 1))
    o.yaw = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
    o.roll = Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
  },
  about = (o, v, a) => set(o, ax(v, a))

export const MOVERS = {
  /** a flap of paper, thrown open by whoever comes through, and shut again */
  flap: (t, s, p, o) => {
    if (s < 0) return
    const open = s < 0.12 ? (s / 0.12) ** 0.6 : 1 + 0.1 * S((s - 0.12) * 21) * Math.exp(-(s - 0.12) * 3),
      shut = 1 - ease(1.5 + p.k * 0.3, 2.3 + p.k * 0.25, s)
    about(o, p.n, -p.a * open * shut)
  },
  /** hangs, and swings more when somebody passes under it */
  swing: (t, s, p, o) => about(o, p.n, p.a * S(t * p.w) + (s >= 0 ? p.k * S(s * 1.9) * Math.exp(-s * 0.35) : 0)),
  /** round and round, and once in a while it goes under */
  shark: (t, s, p, o) => {
    const a = t * p.v + p.a,
      b = p.a
    o.x = (S(a) - S(b)) * p.r
    o.z = (C(a) - C(b)) * p.r * 0.45
    o.y = 0.15 * S(t * 2.1 + p.a) - 2.4 * ease(0.82, 0.9, frac(t * 0.05 + p.a)) * (1 - ease(0.94, 1, frac(t * 0.05 + p.a)))
    o.yaw = a + Math.PI / 2
  },
  /** a hand as long as a bus: it feels about, and snaps shut just behind you. k: 0 the hand itself, else a finger and how far it bends */
  grab: (t, s, p, o) => {
    const reach = s < 0 ? 0 : ease(0, 0.35, s) * (1 - ease(1.6, 3.4, s)),
      snap = s < 0 ? 0 : ease(0.25, 0.42, s) * (1 - ease(1.9, 2.8, s)),
      feel = 0.16 * S(t * 1.3 + p.k * 5) + 0.1 * S(t * 2.9 + p.k * 9)
    o.x = p.d[0] * (3.2 * reach + 0.5 * S(t * 0.6))
    o.z = p.d[2] * (3.2 * reach + 0.5 * S(t * 0.6))
    o.y = p.d[1] * 3.2 * reach - 3.4 * reach + 0.4 * S(t * 0.9)
    if (p.k) about(o, p.n, p.k * (0.25 + feel + 1.0 * snap))
  },
  jaw: (t, s, p, o) => about(o, p.n, 0.05 + 0.05 * S(t * 1.1) + (s >= 0 ? 0.42 * Math.abs(S(s * 5)) * Math.exp(-s * 0.6) : 0)),
  /** falls over at t0, takes T seconds over it, and rattles; long after everybody has gone it is stood up again */
  topple: (t, s, p, o) => {
    const u = s - p.t0
    if (s < 0 || u <= 0) return
    const down = u < p.T ? p.k * (u / p.T) ** 2 : p.k - 0.14 * Math.abs(S((u - p.T) * 10)) * Math.exp(-(u - p.T) * 5)
    about(o, p.n, down * (1 - ease(20, 21.5, s)))
  },
  /** out of its case, down, and off across the floor in a bow, turning as it goes */
  egg: (t, s, p, o) => {
    const u = s - p.t0
    if (s < 0) o.roll = 0.02 * S(t * 2)
    if (s < 0 || u <= 0) return
    const [x, z, k] = bow(p, s),
      back = ease(20, 22, s),
      drop = Math.min(1.2, 6 * u * u)
    if (back > 0) {
      o.y = -8 * (1 - back)
      return
    }
    o.x = x
    o.z = z
    o.y = -drop + 0.35 * Math.abs(S(u * 7)) * Math.exp(-u * 1.4) + 0.5 * S(k * Math.PI)
    const L = Math.hypot(...p.to)
    about(o, [p.to[1] / L, 0, -p.to[0] / L], (L / p.r) * k + 0.12 * S(u * 9) * Math.exp(-Math.max(0, u - p.T)))
  },
  /** what the egg has to say. It goes along with it */
  mum: (t, s, p, o) => {
    const u = s - p.says
    if (s < 0 || u < 0 || u > 4) {
      o.y = GONE
      return
    }
    ;[o.x, o.z] = bow(p, s)
    o.y = -0.6 + 0.5 * S(clamp(u * 5) * Math.PI) + 0.12 * S(t * 3)
    o.roll = 0.07 * S(t * 2.3)
  },
  /** not there, then there for T seconds, d away from where it was drawn */
  shout: (t, s, p, o) => {
    const u = s - (p.t0 || 0)
    if (s < 0 || u < 0 || u > p.T) {
      o.y = GONE
      return
    }
    if (p.d) {
      o.x = p.d[0]
      o.y = p.d[1]
      o.z = p.d[2]
    }
    o.y += 0.5 * S(clamp(u * 5) * Math.PI) + 0.12 * S(t * 3)
    o.roll = 0.07 * S(t * 2.3)
  },
  press: (t, s, p, o) => {
    const k = s < 0 ? 0 : ease(0, 0.06, s) * (1 - ease(0.3, 0.45, s))
    o.x = -p.n[0] * p.k * k
    o.z = -p.n[2] * p.k * k
  },
  // ---- where nothing falls
  turn: (t, s, p, o) => {
    o.yaw = t * p.v
  },
  tilt: (t, s, p, o) => {
    o.pitch = p.a * S(t * p.v)
    o.roll = p.a * C(t * p.v * 0.7)
  },
  float: (t, s, p, o) => {
    o.y = p.k * S(t * p.v + p.a)
    o.x = 0.6 * p.k * S(t * p.v * 0.7 + p.a * 2)
    if (p.r) {
      o.roll = p.r * S(t * p.v * 0.8 + p.a)
      o.pitch = p.r * 0.6 * C(t * p.v * 0.6)
    }
  },
  /** the cow goes up, thinks better of it, and comes down */
  beam: (t, s, p, o) => {
    o.y = p.k * S(t * p.v + p.a) + 2.6 * S(t * 0.8)
    o.x = 0.6 * p.k * S(t * p.v * 0.7 + p.a * 2)
    o.yaw = t * 0.9
    o.roll = 0.3 * S(t * 1.1)
  },
  twirl: (t, s, p, o) => {
    o.yaw = t * p.v + p.a
    o.y = 0.5 * S(t * 1.1 + p.a)
  },
  flutter: (t, s, p, o) =>
    about(
      o,
      p.n,
      0.12 * S(t * 2.3 + p.a) +
        0.07 * S(t * 5.1 + p.a * 2) +
        (s >= 0 ? 1.1 * ease(0, 0.18, s) * Math.exp(-s * 0.8) + 0.3 * S(s * 14) * Math.exp(-s) : 0)
    ),
  // ---- the small business of the bank
  coin: (t, s, p, o) => {
    const u = frac(t * 0.28)
    o.y =
      u < 0.5
        ? -3.4 * ease(0.1, 0.45, u) + 0.12 * S(t * 30) * ease(0.3, 0.4, u)
        : -3.4 * (1 - ease(0.5, 0.58, u)) + 0.9 * S(clamp((u - 0.58) * 6) * Math.PI)
  },
  /** money: up, over, and lying about */
  spill: (t, s, p, o) => {
    const u = s - p.t0
    if (s < 0 || u < 0) {
      o.y = -3
      return
    }
    const G = 15,
      T = (p.v[1] + Math.sqrt(p.v[1] ** 2 + 2 * G * p.h)) / G,
      f = Math.min(u, T),
      k = Math.max(0, u - T)
    o.x = p.v[0] * (f + 0.25 * (1 - Math.exp(-k * 4)))
    o.z = p.v[2] * (f + 0.25 * (1 - Math.exp(-k * 4)))
    o.y = p.v[1] * f - (G * f * f) / 2 + 1.4 * Math.abs(S(k * 6)) * Math.exp(-k * 2.4)
    o.pitch = f * 7
    o.yaw = f * 5
  },
  /** along its points and back again, pedalling */
  getaway: (t, s, p, o) => {
    const P = p.P,
      n = P.length - 1,
      step = Math.hypot(P[1][0] - P[0][0], P[1][2] - P[0][2]),
      u = frac((t * p.v) / (2 * n * step)) * 2,
      back = u > 1,
      f = clamp((back ? 2 - u : u) * n, 0, n - 0.001),
      i = Math.floor(f),
      k = f - i,
      a = P[i],
      b = P[i + 1]
    o.x = a[0] + (b[0] - a[0]) * k - P[0][0]
    o.y = a[1] + (b[1] - a[1]) * k - P[0][1] + 0.05 * Math.abs(S(t * 13))
    o.z = a[2] + (b[2] - a[2]) * k - P[0][2]
    o.yaw = Math.atan2(b[0] - a[0], b[2] - a[2]) + (back ? Math.PI : 0)
    o.roll = 0.09 * S(t * 13)
  },
  zed: (t, s, p, o) => {
    const u = frac(t * 0.26 + p.a)
    o.y = u * 6.5 - (u > 0.97 ? 400 : 0)
    o.x = 0.8 * S(t * 1.3 + p.a * 7)
    o.roll = 0.3 * S(t * 1.7 + p.a * 5)
  },
  // ---- the mountain
  /** out of the crater, up and round, and down behind the scenery */
  spit: (t, s, p, o) => {
    const u = s - p.t0
    if (s < 0 || u < 0 || u > 5.4) return
    o.x = p.x * u
    o.z = p.z * u
    o.y = p.v * u - 6.4 * u * u
    o.yaw = p.w * u
    o.roll = 0.35 * S(u * 2.4 + p.w)
    o.pitch = 0.3 * S(u * 1.7)
  },
  smoke: (t, s, p, o) => {
    const u = frac(t * 0.055 + p.a)
    o.y = -5 + u * 34
    o.x = 7 * u * u + 1.2 * S(t * 0.5 + p.a * 9)
    o.yaw = t * 0.2
  },
  // ---- the last lap
  /** Up out of the ground: a shudder, then a heave, a little too far and back. down and up: where it is before and after, t0: when it starts, soft: slowly, as things go where nothing weighs anything; wag: a moustache; jaw: laughs */
  getup: (t, s, p, o) => {
    const u = s - p.t0
    if (s < 0 || u < 0) {
      o.y = p.down + (s >= 0 && p.down === 0 ? 0.25 * Math.abs(S(s * 31)) : 0)
      return
    }
    const k = p.soft ? ease(0, 2.6, u) * (1 - ease(11, 14, u)) : 1 - Math.exp(-u * 2.3) * (C(u * 3.4) + 0.25 * S(u * 3.4)),
      breath = 0.35 * S(t * 1.5 + p.a) * ease(0.5, 2, u)
    o.y = p.down + (p.up - p.down) * k + breath
    if (!p.down) o.yaw = 0.07 * S(t * 0.7) * ease(0.5, 2, u)
    if (p.wag) about(o, p.wag.n, p.wag.k * S(t * 7) * (0.4 + 0.6 * Math.abs(S(t * 1.1))))
    if (p.jaw) o.y -= 1.3 * Math.abs(S(t * 9)) * (S(t * 1.1) > -0.2 ? 1 : 0.15)
  },
  crease: (t, s, p, o) => {
    const u = s - p.t0
    o.y = s < 0 || u < 0 ? -p.h - 1 : -p.h * (1 - ease(0, 0.24, u)) + 0.16 * S(u * 19) * Math.exp(-u * 4)
  },
  /** Strip i of a page: it comes up out of the gutter like a curtain, and then bends over the road, further and further, round a circle that gets tighter. */
  curl: (t, s, p, o) => {
    if (s < 0) {
      o.y = GONE
      return
    }
    const gone = ease(8, 10.4, s), // and back: whoever is still under it has stopped for a picnic
      up = ease(0, 1, s) * (1 - gone),
      over = ease(0.3, 3.3, s) * (1 - gone),
      bend = (Math.PI / p.n) * (0.985 * over + 0.03 * S(t * 1.6 + p.i) * over) // how much each strip turns against the last
    let x = 0,
      y = 0,
      a = Math.PI / 2
    for (let k = 0; k < p.i; k++) {
      x -= C(a) * p.wide
      y += S(a) * p.wide
      a -= bend
    }
    o.x = x - (C(a) * p.wide) / 2
    o.y = y + (S(a) * p.wide) / 2 - (1 - up) * p.n * p.wide
    o.roll = -a
  }
}
