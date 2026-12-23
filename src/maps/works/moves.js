// How everything in The Works moves. Each is a pure function of the clock t and of `since`, the seconds since something set it off (-1: nothing has).
// Most of it is one equation, the step response of a second-order system: notes, needles, barriers and the loop that was tuned by ear.
const PI = Math.PI,
  TAU = PI * 2,
  G = 9.81
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x),
  ease = (a, b, x) => {
    const t = c01((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  mod = (x, m) => ((x % m) + m) % m,
  mix = (a, b, t) => a + (b - a) * t
/** Unit step response: natural frequency w (rad/s), damping z (below 1). */
export const step2 = (s, w, z) => {
  if (s <= 0) return 0
  const k = Math.sqrt(1 - z * z),
    d = w * k
  return 1 - Math.exp(-z * w * s) * (Math.cos(d * s) + (z / k) * Math.sin(d * s))
}
/** The loop on the chart recorder, u from 0 to 1 across the paper. The pen and the paper use the same line. */
export const trace = (u) => step2(u * 9, 2.4, 0.15)
/** Turn by angle a about the horizontal axis (ux, uz), written as yaw, pitch and roll. */
function about(o, ux, uz, a) {
  const s = Math.sin(a / 2),
    S = Math.sin(a),
    p = S * ux
  o.pitch = Math.asin(p < -1 ? -1 : p > 1 ? 1 : p)
  o.yaw = Math.atan2(2 * ux * uz * s * s, 1 - 2 * ux * ux * s * s)
  o.roll = Math.atan2(S * uz, 1 - 2 * s * s)
}

/** A load on a rope under a trolley that runs from a to b and back every T seconds (m to cross, r to get up to speed): the exact answer of the pendulum to each push, so it lags, overshoots and rings. Returns [where the trolley is, angle of the rope]. */
export function hoist(t, p) {
  const u = mod(t, p.T),
    h = p.T / 2,
    D = p.b - p.a,
    v = D / (p.m - p.r),
    acc = v / p.r,
    w = Math.sqrt(G / p.L)
  const pos = (s) =>
      s <= 0 ? 0 : s < p.r ? 0.5 * acc * s * s : s < p.m - p.r ? v * (s - p.r / 2) : s < p.m ? D - 0.5 * acc * (p.m - s) ** 2 : D,
    ring = (s) => (s <= 0 ? 0 : 1 - Math.exp(-0.075 * w * s) * Math.cos(w * s)),
    kick = (s) => ring(s) - ring(s - p.r) - ring(s - p.m + p.r) + ring(s - p.m)
  let a = 0
  for (let n = 0; n < 2; n++) a += kick(u + n * p.T) - kick(u + n * p.T - h)
  return [p.a + pos(u) - pos(u - h), -(acc / G) * a]
}
// ---- the station trips: everything on the shaft coasts down, and is run up again before the button can be pressed twice
const DOWN = 2.8,
  UP0 = 15,
  UP1 = 22
const speed = (s) => (s < 0 ? 1 : Math.max(Math.exp(-s / DOWN), ease(UP0, UP1, s)))
const turned = (t, s, w) => {
  if (s < 0) return w * t
  const u = c01((s - UP0) / (UP1 - UP0))
  return w * (t - s + DOWN * (1 - Math.exp(-s / DOWN)) + (UP1 - UP0) * (u * u * u - u ** 4 / 2) + Math.max(0, s - UP1))
}
/** Compasses: seconds into the round, and how far the leg has walked (radians). */
const WALK = 1.93,
  ROUND = 34,
  walk = (t) => {
    const u = mod(t - 103.5, ROUND)
    return [u, WALK * (ease(0, 14, u) - ease(19, 30, u)), ease(17, 19, u) * (1 - ease(30, 32, u))]
  }

export const MOVES = {
  // ---- paper engineering: notes lie flat on the ground and stand up as you come
  note: (t, since, p, o) => {
    const h = p.hold || 3.4,
      k = since < 0 ? 0 : step2(since - (p.wait || 0), 8, 0.36) * (1 - ease(h, h + 0.4, since))
    about(o, p.u[0], p.u[1], (k * PI) / 2)
  },
  // ---- the pump: parts run together along the shaft, it turns, it comes apart again
  pump: (t, since, p, o) => {
    if (since < 0) return
    const i = p.i * 0.045,
      off = 2.7 + i
    o.z = p.d * (since < off ? ease(i, 0.8 + i, since) : 1 - step2(since - off, 5.2, 0.42))
    if (p.spin) o.roll = TAU * 6 * ease(0.95, 4.6, since)
  },
  bolt: (t, since, p, o) => {
    if (since < 0) return
    const k = ease(0.1, 2.2, since) * (1 - ease(6, 8, since))
    o.y = p.d * k
    if (p.pitch) o.yaw = (TAU * p.d * k) / p.pitch
  }, // the nut turns exactly as far as its thread says
  // ---- lifting
  trolley: (t, since, p, o) => {
    o.x = hoist(t, p)[0] - p.at
  },
  load: (t, since, p, o) => {
    const [x, a] = hoist(t, p)
    o.x = x - p.at
    o.roll = a
  },
  hook: (t, since, p, o) => {
    o.pitch = p.a * Math.sin(p.w * t)
  },
  // ---- the compasses walk; the lead lifts on the way back; the first time round the line grows out of it
  compass: (t, since, p, o) => {
    const [, a, lift] = walk(t)
    o.yaw = a
    o.roll = -0.022 * lift
  },
  arc: (t, since, p, o) => {
    o.yaw = t > 103.5 + 14 ? WALK : walk(Math.max(t, 103.5))[1]
  },
  // ---- goods in, goods out
  belt: (t, since, p, o) => {
    const k = mod(t, p.T) / p.T
    o.x = p.dx * k
    o.y = p.dy * k
  },
  drop: (t, since, p, o) => {
    const u = mod(t, p.T),
      v = p.dx / p.T,
      f = Math.min(u, p.fall)
    o.x = v * f
    o.y = (p.dy / p.T) * f - 0.5 * G * f * f
    o.roll = -2.6 * f - (u > p.fall ? 0.3 : 0)
    if (u > p.fall + 0.45) o.y -= 30
  },
  // ---- things that simply turn (axis: yaw, pitch or roll; w radians a second), and things that turn until the station trips
  turn: (t, since, p, o) => {
    o[p.axis || 'yaw'] = p.w * t + (p.at || 0)
  },
  hand: (t, since, p, o) => {
    o.yaw = p.w * (t + 0.9 * Math.sin(t * 1.3))
  }, // a valve being turned by somebody: push, new grip, push
  rotor: (t, since, p, o) => {
    o[p.axis] = turned(t, since, p.w)
  },
  ball: (t, since, p, o) => {
    const k = speed(since)
    o.yaw = turned(t, since, p.w)
    o.roll = p.s * (0.16 + 0.86 * k * k * (1 + 0.05 * Math.sin(t * 2.1)))
  }, // flyball governor: the faster, the wider
  sleeve: (t, since, p, o) => {
    const k = speed(since)
    o.y = p.h * k * k * (1 + 0.05 * Math.sin(t * 2.1))
    o.yaw = turned(t, since, p.w)
  },
  bay: (t, since, p, o) => {
    const s = since - p.i * 0.34,
      on =
        s < 0 ? !(s > -0.16 && since >= 0 && Math.sin(s * 95) > 0) : s > 11.5 + p.i * 0.2 && !(s < 12 + p.i * 0.2 && Math.sin(s * 60) > 0)
    if (since >= 0 && !on) o.y = -40
  }, // lamps: out one bay after another, a flicker first
  // ---- dials. v runs 0..1 over 4.6 radians
  needle: (t, since, p, o) => {
    const b = since < 0 ? 0 : since
    let v = 0.5
    switch (p.k) {
      case 'pin':
        v = 1.09 + 0.012 * Math.sin(t * 63) + 0.009 * Math.sin(t * 97 + 1)
        break
      case 'hunt':
        v = 0.5 + 0.34 * Math.sin(t * 2.3) * (0.7 + 0.3 * Math.sin(t * 0.31))
        break
      case 'drain':
        v = 0.96 - 0.94 * mod(t / 17, 1)
        break
      case 'back':
        v = 1 - mod(t / 23, 1)
        break
      case 'round':
        v = mod(t / 5, 1) * (TAU / 4.6)
        break
      case 'low':
        v = 0.03 + 0.1 * Math.max(0, Math.sin(t * 3.1) * Math.sin(t * 7.7)) ** 2
        break
      case 'you':
        v = 0.22 + 0.02 * Math.sin(t * 11) + (since < 0 ? 0 : 0.72 * step2(b, 11, 0.3) * Math.exp(-b / 5))
        break
      case 'mood':
        v = 0.34 + 0.07 * Math.sin(t * 0.7) - (since < 0 ? 0 : 0.2 * step2(b, 3, 0.4) * Math.exp(-b / 7))
        break
      case 'rpm':
        v = 0.75 * speed(since) + 0.006 * Math.sin(t * 19)
        break
      case 'amps':
        v = since < 0 || since > 10 ? 0 : 0.17 + (1.02 - 0.17) * (1 - ease(1.0, 1.9, b)) * step2(b, 30, 0.5) + 0.012 * Math.sin(t * 41)
        break // six times full load, then what it says on the plate
    }
    o[p.axis] = p.s * 4.6 * (v - p.v)
  },
  level: (t, since, p, o) => {
    const u = mod(t, 26) / 26
    let y = u < 0.8 ? u / 0.8 : 1 - ease(0.8, 1, u)
    if (since >= 0) y = mix(y * (1 - ease(0.2, 3.6, since)), y, ease(12, 20, since))
    o.y = p.h * y
  }, // fills slowly, dumps fast: a float switch with its deadband
  pen: (t, since, p, o) => {
    const u = since < 0 ? 0 : c01(since / 4.5) * (1 - ease(8, 9, since))
    o.x = p.w * u * p.ux
    o.z = p.w * u * p.uz
    o.y = p.h * trace(u)
  },
  // ---- one thing leads to another
  rung: (t, since, p, o) => {
    if (since >= p.d && since < p.off) o.y = p.y
  }, // power flow: waits under the floor, comes up on the board
  fly: (t, since, p, o) => {
    if (since < 0) return
    const u = c01(since / 12),
      S = u < 0.13 ? (u * u) / 0.26 : u < 0.7 ? u - 0.065 : 0.635 + (u - 0.7 - (u * u - 0.49) / 2) / 0.3
    o[p.axis] = (S / 0.785) * TAU * p.n
  },
  shake: (t, since, p, o) => {
    if (since < 0 || since > 13) return
    const k = Math.exp(-since * 1.7) + 0.05 * (1 - ease(9, 12, since))
    o.y = 0.09 * k * Math.abs(Math.sin(t * 57))
    o.roll = 0.018 * k * Math.sin(t * 43)
    o.x = 0.03 * k * Math.sin(t * 71)
  },
  arm: (t, since, p, o) => {
    const s = since - p.wait
    if (since < 0 || s < 0) return
    about(o, p.u[0], p.u[1], p.a * (s < p.hold ? step2(s, 3.4, 0.5) : 1 - ease(p.hold, p.hold + 1.6, s)))
  },
  domino: (t, since, p, o) => {
    const s = since - p.i * 0.23,
      back = since - 26 - (p.n - 1 - p.i) * 0.5
    if (since < 0 || s < 0) return
    const k = ease(0, 0.95, s) ** 1.7,
      end = p.i === p.n - 1 ? PI / 2 : 0.84
    let a = end * k
    if (s > 0.95) a -= 0.055 * Math.abs(Math.sin((s - 0.95) * 11)) * Math.exp(-(s - 0.95) * 4.5)
    o.pitch = -a * (1 - ease(0, 1.5, back))
  },
  jet: (t, since, p, o) => {
    if (since < 0 || since > 6) return
    o.y = 10 - 7 * ease(2.2, 6, since) + 0.4 * Math.sin(t * 31)
    o.yaw = 0.2 * Math.sin(t * 23)
  },
  wave: (t, since, p, o) => {
    const s = since - 0.35 - p.i * 0.55
    if (since < 0 || s < 0) return
    const e = c01(s / 5.2)
    o.x = -p.run * (1 - (1 - e) ** 1.7)
    o.y = 4.1 * ease(0, 0.35, s) - 4.1 * ease(4.6, 5.6, s) + 0.13 * Math.sin(s * 5 + p.i)
    o.z = 0.8 * Math.sin(s * 1.7 + p.i * 2)
  },
  slip: (t, since, p, o) => {
    const k = since < 0 ? 0 : step2(since, 7, 0.3) * (1 - ease(2.4, 4.2, since))
    about(o, p.u[0], p.u[1], -(p.a * k + (k > 0.1 ? 0.035 * Math.sin(t * 27) * k : 0)))
  }, // turns about the line towards the reader
  lever: (t, since, p, o) => {
    if (since >= 0)
      o[p.axis] = p.a * (since < 0.25 ? ease(0, 0.08, since) : Math.exp(-(since - 0.25) * 2.6) * Math.cos((since - 0.25) * 13))
  },
  follow: (t, since, p, o) => {
    const T = p.T
    o.yaw =
      p.a * (since < 0 ? 0 : since < T ? mix(since / T, ease(0, T, since), 0.35) : 1 - ease(T + 1.6, T + 5, since)) +
      0.02 * Math.sin(t * 0.9)
  }, // the desk lamp looks where you are going
  // ---- light: a welder's arc (on for a while, then he lifts his mask), and the beam of a photo eye, which goes out while something stands in it
  arc2: (t, since, p, o) => {
    const u = mod(t + p.at, 7),
      k = Math.floor(t * 22),
      h = Math.abs(Math.sin(k * 12.9898 + p.at) * 43758.5453) % 1
    if (u > 3.6 || h < 0.22) o.y = -30
    o[p.axis] = h * 3
  },
  eye: (t, since, p, o) => {
    if (since >= 0 && since < 0.32) o.y = -30
  },
  // ---- drawn on threes: a row of puffs moves up by one place and starts again
  puffs: (t, since, p, o) => {
    const k = mod(t + (p.at || 0), p.T) / p.T
    o.x = p.dx * k
    o.y = p.dy * k
    o.z = p.dz * k
  }
}
