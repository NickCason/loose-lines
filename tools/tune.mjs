// node tools/tune.mjs [seconds] [seed] [start as JSON] [--car path] : search for a car that drives the way we want. The wishes are written down in judge(); the lower the score the better.
// node tools/tune.mjs --judge [--car path] : only score the car as it is, wish by wish.
import { pathToFileURL } from 'node:url'
import { rng } from '../src/core/math.js'
const own = process.argv[1]?.endsWith('tune.mjs'),
  arg = process.argv.slice(2),
  ci = own ? arg.indexOf('--car') : -1,
  { Car, TUNE } = await import(ci >= 0 ? pathToFileURL(arg[ci + 1]).href : '../src/car/physics.js')
if (ci >= 0) arg.splice(ci, 2)
const flat = {
    land: () => 0,
    at: (x, z, y, h, o) => {
      o.y = 0
      o.surf = 'asphalt'
      o.grip = 1
      o.drag = 0
      o.on = true
      o.s = z
      o.d = x
      o.w = 400
      o.i = 0
      o.yaw = 0
      o.k = 0
      o.edge = 99
      o.roadY = 0
      return o
    }
  },
  dt = 1 / 120,
  D = 57.2958
const stones = {
  ...flat,
  at: (x, z, y, h, o) => {
    flat.at(x, z, y, h, o)
    o.surf = 'cobble'
    o.grip = 0.96
    o.drag = 0.1
    return o
  },
  bump: (x, z, o) => {
    o.bump = 0.0008 * (Math.sin(x * 3.1 + Math.sin(z * 1.3) * 1.7) + Math.sin(z * 3.7 - x * 1.9) + Math.sin((x + z) * 2.3 + 1.1) * 0.7)
  }
}
const at = (T, v, help, g = flat) => {
  const q = new Car(g, T)
  q.assist = help
  q.place(0, 0, 0, 0)
  q.vz = v
  for (let i = 0; i < 30; i++) q.step(dt, { steer: 0, throttle: 0.6, brake: 0 })
  return q
}
const run = (T, v, help, sec, f, g) => {
  const q = at(T, v, help, g),
    a = new Float32Array(Math.round(sec * 120)),
    I = { steer: 0, throttle: 0, brake: 0, hand: false, auto: false }
  for (let i = 0; i < a.length; i++) {
    I.steer = I.throttle = I.brake = 0
    I.hand = false
    Object.assign(I, f(i * dt, q, a, i))
    q.step(dt, I)
    a[i] = q.beta * D
  }
  a.q = q
  return a
}
const over = (x, lo, hi, w = 1) => (x < lo ? (lo - x) * w : x > hi ? (x - hi) * w : 0),
  first = (a, f, from = 0) => {
    for (let i = Math.floor(from * 120); i < a.length; i++) if (f(a[i])) return i / 120
    return 9
  },
  most = (a, i = 0, j = a.length) => {
    let m = -99
    for (; i < j; i++) if (a[i] > m) m = a[i]
    return m
  },
  least = (a, i = 0, j = a.length) => {
    let m = 99
    for (; i < j; i++) if (a[i] < m) m = a[i]
    return m
  }
/** A person: sees the angle 0.15 s late, aims for 35 degrees, hands not perfectly quick. */
const hands = (a, i, tgt = 35) => {
  const seen = i > 18 ? a[i - 18] : 0,
    was = i > 30 ? a[i - 30] : 0,
    e = (tgt - seen) / 57.3,
    de = (seen - was) / 57.3 / 0.1
  return Math.max(-1, Math.min(1, 0.45 + e * 1.5 - de * 0.22))
}
const human =
    (tgt = 35, press = 0.5) =>
    (t, q, a, i) => ({ steer: hands(a, i, tgt), throttle: 1, hand: t > 0.1 && t < 0.1 + press }),
  off = (a, i0, tgt = 35, slack = 6) => {
    let e = 0
    for (let i = i0; i < a.length; i++) e += Math.max(0, Math.abs(a[i] - tgt) - slack)
    return e / (a.length - i0)
  }
export function judge(T, say = false) {
  let p = 0
  const n = {},
    add = (k, v) => {
      if (!(v < 1e4)) v = 1e4
      n[k] = +v.toFixed(2)
      p += v
    }
  // ---- DRIFT: builds over half a second, lets go cleanly, can be held, can be overdone, links
  for (const v of [17, 25, 33]) {
    const h = 0.25
    const a = run(T, v, h, 3, (t) => ({ steer: t < 0.6 ? 0.7 : 0, throttle: 1, hand: t > 0.1 && t < 0.6 })),
      pk = most(a)
    add('build' + v, over(a[42], 3, 12, 0.25) + over(a[72], 13, 27, 0.25) + over(pk, 26, 46, 0.2))
    add(
      'letgo' + v,
      over(
        first(a, (x) => x < 7, 0.8),
        1.25,
        2.1,
        6
      ) + over(least(a), -13, 99, 0.3)
    )
    const b = run(T, v, h, 5, human())
    let m = 0
    for (let i = 150; i < b.length; i++) m = Math.max(m, Math.abs(b[i] - 35))
    add('hold' + v, off(b, 150) * 0.55 + over(m, 0, 18, 0.12))
    // the drift has to carry the car round the corner, early in a hairpin and late in a sweeper, and cost some speed
    {
      const q = at(T, v, h),
        I = { brake: 0 },
        H = human(),
        a = new Float32Array(540)
      let turn = 0,
        early = 0,
        was = 0
      for (let i = 0; i < a.length; i++) {
        q.step(dt, Object.assign(I, H(i * dt, q, a, i)))
        a[i] = q.beta * D
        const go = Math.atan2(q.vx, q.vz),
          d = ((go - was + 9.4248) % 6.2832) - 3.1416
        if (i >= 300) turn += d * q.speed
        else if (i >= 60 && i < 180) early += d * q.speed
        was = go
      }
      add('carries round' + v, over(turn / 2, 20, 30, 0.6))
      add('hairpin' + v, over(early, 20.5, 40, 0.5))
      add('costs speed' + v, over(q.speed, 0, 41, 0.3))
    }
    const c = run(T, v, h, 3.4, (t) => ({ steer: 0.7, throttle: 1, hand: t > 0.1 }))
    add(
      'toofar' + v,
      over(
        first(c, (x) => x > 78),
        1.5,
        2.9,
        1.5
      )
    )
    const d = run(T, v, h, 3, (t) => ({ steer: t < 0.7 ? 0.7 : 0.45, throttle: 1, hand: t > 0.1 && t < 0.7 }))
    add('steady' + v, over(d[250], 16, 55, 0.12) + over(d[359], 8, 60, 0.1))
    const f = run(T, v, h, 2, (t) => ({ steer: 0.6, throttle: 1, hand: t > 0.1 && t < 0.25 }))
    add('tap' + v, over(most(f), 6, 26, 0.12))
    const l = run(T, v, h, 2.5, (t) => ({
      steer: t < 1.0 ? 0.75 : -1,
      throttle: t < 1 ? 1 : 0.8,
      hand: (t > 0.1 && t < 0.6) || (t > 1.0 && t < 1.35)
    }))
    add(
      'link' + v,
      over(
        first(l, (x) => x < -28, 1),
        1.55,
        2.15,
        4
      )
    )
    const lift = run(T, v, h, 2.4, (t) => ({ steer: t < 0.7 ? 0.7 : 0.45, throttle: t < 1 ? 1 : 0, hand: t > 0.1 && t < 0.7 }))
    add('lift' + v, over(lift[287], -9, 14, 0.12))
  }
  {
    const a = run(T, 25, 0, 5, human())
    add('hold, no help', off(a, 150) * 0.3 + over(most(a), 0, 60, 0.1))
    const b = run(T, 25, 0.6, 3, (t) => ({ steer: t < 0.6 ? 0.7 : 0, throttle: 1, hand: t > 0.1 && t < 0.6 }))
    add('build, much help', over(most(b), 17, 46, 0.2))
    const c = run(T, 25, 0, 3.5, (t) => ({ steer: t < 0.6 ? 0.7 : 0, throttle: 1, hand: t > 0.1 && t < 0.6 }))
    add(
      'letgo, no help',
      over(
        first(c, (x) => x < 7, 0.8),
        1.25,
        2.6,
        3
      )
    )
  }
  // ---- a drift is a balance, not a groove. Held at 35 degrees by a person, then: a little more stick and the tail keeps coming round, a little less and it keeps closing, and a frozen stick wanders off, but slowly enough to be caught
  for (const [h, v] of [
    [0, 25],
    [0.2, 20],
    [0.2, 27],
    [0.35, 24]
  ]) {
    const q = at(T, v, h),
      a = new Float32Array(480),
      keep = new Float64Array(Car.FIELDS.length),
      I = { steer: 0, throttle: 1, brake: 0, hand: false }
    let s0 = 0
    for (let i = 0; i < 300; i++) {
      I.steer = hands(a, i)
      I.hand = i > 12 && i < 72
      q.step(dt, I)
      a[i] = q.beta * D
      if (i >= 240) s0 += I.steer / 60
    }
    q.save(keep)
    const b0 = a[299],
      end = (ds) => {
        q.load(keep)
        I.hand = false
        I.steer = Math.max(-1, Math.min(1, s0 + ds))
        const o = []
        for (let i = 0; i < 216; i++) {
          q.step(dt, I)
          o.push(q.beta * D)
        }
        return o
      },
      up = end(0.3),
      dn = end(-0.3),
      st = end(0)
    const w = h > 0.3 ? 0.12 : 0.2
    add(`more stick ${h} ${v}`, over(up[107] - b0, h > 0.3 ? 6 : 8, 24, w) + over(most(up), b0 + (h > 0.3 ? 11 : 16), 999, w))
    add(`less stick ${h} ${v}`, over(b0 - dn[107], h > 0.3 ? 6 : 8, 26, w) + over(least(dn), -20, b0 - (h > 0.3 ? 12 : 18), w))
    add(`frozen ${h} ${v}`, over(Math.abs(st[143] - b0), 0, h ? 13 : 20, 0.25))
    if (h === 0) add('frozen wanders', over(Math.max(...st.map((x) => Math.abs(x - b0))), 5, 99, 0.2))
  }
  {
    const a = run(T, 24, 0.2, 5, (t, q, a, i) => {
      const seen = i > 20 ? a[i - 20] + (a[i - 20] - a[Math.max(0, i - 32)]) * 1.4 : 0
      return { steer: t < 0.7 ? 1 : seen < 35 ? 1 : 0, throttle: 1, hand: t > 0.1 && t < 0.5 }
    })
    add('hold with keys', off(a, 180, 35, 9) * 0.5 + over(most(a), 0, 60, 0.15))
  }
  {
    const q = at(T, 14, 0.25),
      a = new Float32Array(300),
      I = { throttle: 1, brake: 0 }
    let turn = 0,
      was = 0
    for (let i = 0; i < a.length; i++) {
      I.steer = i < 66 ? 1 : hands(a, i, 38)
      I.hand = i > 12 && i < 60
      q.step(dt, I)
      a[i] = q.beta * D
      const go = Math.atan2(q.vx, q.vz),
        d = ((go - was + 9.4248) % 6.2832) - 3.1416
      if (i >= 60 && i < 210) turn += d * D
      was = go
    }
    add('slow hairpin', over(turn, 80, 150, 0.1) + over(most(a), 26, 58, 0.15) + off(a, 120, 37, 8) * 0.3)
  }
  const g = run(T, 12, 0.25, 2.6, () => ({ steer: 1, throttle: 1 }))
  add(
    'power',
    over(
      first(g, (x) => x > 15),
      0.8,
      1.9,
      3
    ) + over(most(g), 0, 42, 0.1)
  )
  // ---- grip: at least as strong and as quick as the car before it (10.0, 17.5, 32.3, 70.5 m), not so strong that it gets nervous, and never a slide nobody asked for
  for (const [v, R, t7, tw, R0] of [
    [12, 10.1, 0.135, 1.2, 8.3],
    [20, 17.8, 0.095, 1.45, 15.2],
    [30, 32.3, 0.075, 1.9, 27],
    [42, 71, 0.065, 3, 48]
  ]) {
    const q = at(T, v, 0.25),
      Y = []
    let slid = 0,
      top = 0
    for (let i = 0; i < 150; i++) {
      q.step(dt, { steer: 1, throttle: 0.4, brake: 0 })
      Y.push(Math.abs(q.yr))
      top = Math.max(top, Math.abs(q.yr))
      slid = Math.max(slid, q.slide)
    }
    const w = Math.abs(q.yr),
      t70 = (Y.findIndex((x) => x > 0.7 * w) + 1) / 120
    add(
      'grip' + v,
      over(q.speed / w, R0, R, 0.6) +
        over(Math.abs(q.beta * D), 0, v > 40 ? 12 : 7, 0.4) +
        over(t70, 0, t7, 60) +
        over(top / w, 0, tw, 3) +
        (slid && v < 40 ? 2 : 0)
    )
  }
  for (const v of [20, 28]) {
    const q = at(T, v, 0.2)
    let slid = 0
    for (let i = 0; i < 180; i++) {
      q.step(dt, { steer: 1, throttle: 1, brake: 0, auto: v > 25 })
      slid = Math.max(slid, q.slide)
    }
    add('gas' + v, over(q.speed / Math.abs(q.yr), 0, 28.5, 0.4) + slid * 2)
  }
  // ---- weight on the move starts a slide: flick, brake, lift. The same steering without it does not
  for (const v of [19, 23, 28, 34]) {
    const gas = (t) => (t > 0.2 && t < 0.6 ? 0 : 1),
      a = run(T, v, 0.25, 4, (t, q, a, i) => ({ steer: t < 0.35 ? -1 : t < 0.95 ? 1 : hands(a, i), throttle: gas(t) }))
    add('flick' + v, over(a[114], 18, 42, 0.2) + over(most(a), 24, 52, 0.15) + off(a, 210, 35, 7) * 0.35)
    const b = run(T, v, 0.25, 2.4, (t) => ({ steer: t < 0.35 ? -1 : 1, throttle: 1 }))
    add('flick on the gas' + v, over(b[126], 13, 42, 0.15) + over(most(b), 0, 55, 0.1))
    const c = run(T, v, 0.25, 2.2, () => ({ steer: 1, throttle: 1 }))
    add('no flick' + v, over(most(c), 0, v > 30 ? 13 : 8, 0.4))
    const e = run(T, v, 0.25, 2.6, (t) => ({ steer: t < 0.35 ? -1 : t < 0.95 ? 1 : 0, throttle: gas(t) }))
    add(
      'flick, hands off' + v,
      over(
        first(e, (x) => x < 7, 1),
        1.1,
        2.1,
        4
      ) + over(least(e, 120), -13, 99, 0.3)
    )
  }
  for (const v of [24, 30]) {
    const pedal = (t) => ({ throttle: t < 0.6 ? 0.5 : t < 0.9 ? 0 : 1, brake: t > 0.6 && t < 0.9 ? 1 : 0 }),
      a = run(T, v, 0.25, 4, (t, q, a, i) => ({ steer: t < 1.1 ? 1 : hands(a, i), ...pedal(t) }))
    add('brake in' + v, over(a[138], 13, 38, 0.2) + over(most(a), 22, 52, 0.15) + off(a, 240, 35, 7) * 0.35)
    const b = run(T, v, 0.25, 2.6, (t) => ({ steer: t < 1.1 ? 1 : 0, ...pedal(t) }))
    add(
      'brake in, hands off' + v,
      over(
        first(b, (x) => x < 7, 1.15),
        1.2,
        2.2,
        4
      ) + over(least(b, 130), -13, 99, 0.3)
    )
    const c = run(T, v + 3, 0.25, 2.5, (t) => ({ steer: 1, throttle: t < 0.7 ? 0.7 : 0 }))
    add('lift in' + v, over(most(c, 84), 9.5, 24, 0.35) + over(c[299], -10, 12, 0.15) + over(most(c, 0, 84), 0, 8, 0.3))
  }
  // ---- and nobody spins who did not ask for it
  {
    const a = run(T, 31, 0.25, 2, (t) => ({ steer: 0.5, throttle: t < 0.7 ? 0.7 : 0 }))
    add('gentle lift', over(most(a), 0, 6.5, 0.5))
    const b = run(T, 31, 0.25, 1.5, (t) => ({ steer: 0.5, throttle: t < 0.6 ? 0.7 : 0, brake: t > 0.6 ? 1 : 0 }))
    add('gentle brake', over(most(b), 0, 14, 0.25))
    const c = run(T, 40, 0.25, 1.6, (t) => ({ steer: 0.2, throttle: t < 0.3 ? 1 : 0, brake: t > 0.3 ? 1 : 0 }))
    add('brake straight', over(most(c), 0, 5, 0.5))
    const d = run(T, 38, 0.25, 2, (t) => ({ steer: 0.35 * Math.sin(t * 6), throttle: 1 }))
    add('weave', over(Math.max(most(d), -least(d)), 0, 5, 0.5))
  }
  // ---- thumbs: the car works the throttle, with more help
  {
    const I = { throttle: 1, auto: true },
      a = run(T, 24, 0.35, 4.5, (t, q, a, i) => ({ ...I, steer: hands(a, i), hand: t > 0.1 && t < 0.6 })),
      b = run(T, 24, 0.35, 3, (t) => ({ ...I, steer: t < 0.6 ? 0.7 : 0, hand: t > 0.1 && t < 0.6 })),
      c = run(T, 26, 0.35, 2.2, () => ({ ...I, steer: 1 }))
    add('thumbs hold', off(a, 150) * 0.5 + over(most(a), 0, 55, 0.1))
    add(
      'thumbs let go',
      over(
        first(b, (x) => x < 7, 0.8),
        1.1,
        2.1,
        4
      ) + over(least(b), -13, 99, 0.3)
    )
    add('thumbs grip', over(most(c), 0, 8, 0.4))
  }
  // ---- stones and landings
  {
    const a = run(T, 25, 0.25, 4.5, human(), stones)
    add('hold on stones', off(a, 150) * 0.4 + over(most(a), 0, 60, 0.1))
    const b = run(T, 27, 0.25, 2, () => ({ steer: 1, throttle: 0.8 }), stones)
    add('grip on stones', over(most(b), 0, 9, 0.4) + over(b.q.speed / Math.abs(b.q.yr), 0, 31, 0.4))
    for (const [name, st, hi] of [
      ['land straight', 0.25, 8],
      ['land steering', 0.8, 24]
    ]) {
      const q = at(T, 32, 0.25)
      q.y += 1.2
      let m = 0
      for (let i = 0; i < 200; i++) {
        q.step(dt, { steer: st, throttle: 1, brake: 0 })
        m = Math.max(m, Math.abs(q.beta * D))
      }
      add(name, over(m, 0, hi, 0.2))
    }
    {
      const a = new Float32Array(420),
        q = at(T, 26, 0.25),
        I = human()
      for (let i = 0; i < a.length; i++) {
        if (i === 170) q.y += 0.7
        q.step(dt, { brake: 0, ...I(i * dt, q, a, i) })
        a[i] = q.beta * D
      }
      add('land in a drift', over(most(a, 170), 0, 62, 0.2) + over(least(a, 170), 8, 99, 0.2))
    }
  }
  if (say) {
    console.log(
      Object.entries(n)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k} ${v}`)
        .join(' | ') || 'every wish granted'
    )
    console.log('score', p.toFixed(2))
  }
  return p
}
/** What may be changed, and how far. The rest of TUNE is measured or reasoned (docs/PHYSICS.md). */
export const RANGE = {
  mu: [22, 35],
  stick: [0, 0.45],
  front: [0.92, 1.05],
  rearK: [0.92, 1.16],
  heft: [0.35, 1],
  peakF: [0.09, 0.16],
  peakR: [0.11, 0.22],
  fallR: [0.55, 0.96],
  fallAt: [2.5, 8],
  keep: [0.35, 0.85],
  hand: [0.45, 0.95],
  handIn: [2, 6],
  handOut: [1.5, 6],
  handDrag: [0, 5],
  askSlide: [0.3, 1.1],
  askAt: [0.35, 1.2],
  calm: [0.8, 9],
  k2: [1.15, 1.7],
  scrub: [0.6, 5],
  lsd: [0.05, 1],
  deep: [0.25, 0.7],
  coast: [2, 4.2],
  ebd: [0.35, 0.85],
  plant: [0.2, 0.8],
  shift: [0.2, 1.2],
  swingOut: [1.2, 5],
  follow: [0.78, 1.02],
  followH: [0.92, 1.04]
}
if (own) {
  if (arg[0] === '--judge') {
    judge({ ...TUNE, ...(arg[1] ? JSON.parse(arg[1]) : {}) }, true)
    process.exit(0)
  }
  // a covariance matrix adaptation search: a cloud of cars that learns which way downhill is, and which numbers belong together
  const secs = +(arg[0] || 60),
    r = rng(+(arg[1] || 1)),
    K = Object.keys(RANGE),
    N = K.length,
    base = { ...TUNE, ...(arg[2] ? JSON.parse(arg[2]) : {}) },
    norm = () => {
      const a = Math.sqrt(-2 * Math.log(1 - r() * 0.999999))
      return a * Math.cos(6.283185 * r())
    },
    fold = (x) => {
      x = Math.abs(x % 2)
      return x > 1 ? 2 - x : x
    },
    car = (x) => {
      const T = { ...base }
      K.forEach((k, i) => {
        const [lo, hi] = RANGE[k]
        T[k] = lo + (hi - lo) * fold(x[i])
      })
      return T
    }
  let m = K.map((k) => Math.max(0.01, Math.min(0.99, (base[k] - RANGE[k][0]) / (RANGE[k][1] - RANGE[k][0])))),
    sig = +(process.env.SIG || 0.12),
    best = m.slice(),
    bs = judge(car(m)),
    tries = 1
  console.log('start', bs.toFixed(2))
  const lam = 16,
    mu = 8,
    W = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1)),
    sw = W.reduce((a, b) => a + b),
    w = W.map((x) => x / sw),
    me = 1 / w.reduce((a, b) => a + b * b, 0),
    cc = 4 / (N + 4),
    cs = (me + 2) / (N + me + 3),
    c1 = 2 / ((N + 1.3) ** 2 + me),
    cm = Math.min(1 - c1, (2 * (me - 2 + 1 / me)) / ((N + 2) ** 2 + me)),
    ds = 1 + cs,
    chi = Math.sqrt(N) * (1 - 1 / (4 * N) + 1 / (21 * N * N))
  let C = K.map((_, i) => K.map((_, j) => +(i === j))),
    pc = K.map(() => 0),
    ps = K.map(() => 0),
    gen = 0,
    L = C.map((x) => x.slice())
  const chol = () => {
    L = K.map(() => K.map(() => 0))
    for (let i = 0; i < N; i++)
      for (let j = 0; j <= i; j++) {
        let s = C[i][j]
        for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]
        L[i][j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / L[j][j]
      }
  }
  const t0 = Date.now()
  let said = t0
  while (Date.now() - t0 < secs * 1000) {
    if (gen % 3 === 0) chol()
    const P = []
    for (let q = 0; q < lam; q++) {
      const z = K.map(norm),
        y = K.map((_, i) => {
          let s = 0
          for (let j = 0; j <= i; j++) s += L[i][j] * z[j]
          return s
        }),
        x = m.map((a, i) => a + sig * y[i]),
        s = judge(car(x))
      tries++
      P.push({ z, y, x, s })
      if (s < bs) {
        bs = s
        best = x.slice()
      }
    }
    P.sort((a, b) => a.s - b.s)
    const zw = K.map((_, i) => {
        let s = 0
        for (let k = 0; k < mu; k++) s += w[k] * P[k].z[i]
        return s
      }),
      yw = K.map((_, i) => {
        let s = 0
        for (let k = 0; k < mu; k++) s += w[k] * P[k].y[i]
        return s
      })
    m = m.map((a, i) => a + sig * yw[i])
    ps = ps.map((a, i) => (1 - cs) * a + Math.sqrt(cs * (2 - cs) * me) * zw[i])
    const len = Math.sqrt(ps.reduce((a, b) => a + b * b, 0)),
      hs = len / Math.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < (1.4 + 2 / (N + 1)) * chi ? 1 : 0
    pc = pc.map((a, i) => (1 - cc) * a + hs * Math.sqrt(cc * (2 - cc) * me) * yw[i])
    for (let i = 0; i < N; i++)
      for (let j = 0; j <= i; j++) {
        let s = 0
        for (let k = 0; k < mu; k++) s += w[k] * P[k].y[i] * P[k].y[j]
        C[i][j] = C[j][i] = (1 - c1 - cm) * C[i][j] + c1 * pc[i] * pc[j] + cm * s
      }
    sig *= Math.exp(Math.min(0.6, (cs / ds) * (len / chi - 1)))
    gen++
    if (Date.now() - said > 20000) {
      said = Date.now()
      console.log(
        ((said - t0) / 1000).toFixed(0) + ' s, best',
        bs.toFixed(2),
        'spread',
        sig.toFixed(3),
        JSON.stringify(Object.fromEntries(K.map((k) => [k, +car(best)[k].toFixed(4)])))
      )
    }
    if (sig < 0.0008 || sig > 2) {
      m = best.slice()
      sig = 0.06
      C = K.map((_, i) => K.map((_, j) => +(i === j)))
      ps.fill(0)
      pc.fill(0)
    }
  }
  console.log(tries, 'cars tried')
  const T = car(best)
  judge(T, true)
  console.log(JSON.stringify(Object.fromEntries(K.map((k) => [k, +T[k].toFixed(4)]))))
}
