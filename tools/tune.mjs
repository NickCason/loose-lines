// node tools/tune.mjs [seconds] [seed] [start as JSON] [--car path] : search for a car that drives the way we want. The wishes are written down in judge(); the lower the score the better.
// node tools/tune.mjs --judge [--car path] : only score the car as it is, wish by wish.
// Add --road to a search and every car also has to lap five sheets, about as fast as the ray and without leaving the road. Slow, so it is for the last round.
// Add --as brick (or needle, h4, h2, hb, b2, b6) for another car of the fleet: it starts from its numbers in src/car/tunes.js and is measured by its own wishes, WANT.
import { pathToFileURL } from 'node:url'
import { rng } from '../src/core/math.js'
const own = process.argv[1]?.endsWith('tune.mjs'),
  arg = process.argv.slice(2),
  ci = own ? arg.indexOf('--car') : -1,
  { Car, TUNE } = await import(ci >= 0 ? pathToFileURL(arg[ci + 1]).href : '../src/car/physics.js')
if (ci >= 0) arg.splice(ci, 2)
const as = own ? arg.indexOf('--as') : -1,
  id = as >= 0 ? arg.splice(as, 2)[1] : 'ray',
  road = own && arg.includes('--road') && !!arg.splice(arg.indexOf('--road'), 1)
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
/**
 * What a car is like, in numbers. The wishes of the fleet (WANT) are about these.
 * aim: the angle its driver likes to hold. Angles in degrees, times in seconds, speeds in m/s unless the name says otherwise.
 */
export function traits(T, aim = 35) {
  const h = 0.25,
    o = {}
  // ---- gripping: how tight, how quickly, how much it leans, and whether the tail stays put
  for (const v of [20, 30, 42]) {
    const q = at(T, v, h),
      Y = []
    let tail = 0
    for (let i = 0; i < 150; i++) {
      q.step(dt, { steer: 1, throttle: 0.4, brake: 0 })
      Y.push(Math.abs(q.yr))
      tail = Math.max(tail, Math.abs(q.beta * D))
    }
    const w = Math.abs(q.yr)
    o['radius' + v] = q.speed / w
    o['tail' + v] = tail
    if (v !== 30) continue
    o.bite = (Y.findIndex((x) => x > 0.7 * w) + 1) / 120
    o.lean = Math.abs(q.roll * D)
  }
  // ---- in a straight line
  {
    const q = at(T, 0, h)
    let i = 0
    for (; i < 2400; i++) {
      q.step(dt, { steer: 0, throttle: 1, brake: 0 })
      if (!o.to100 && q.speed > 27.8) o.to100 = i / 120
    }
    o.top = q.speed * 3.6
    let x = 0
    for (i = 0; i < 1200 && q.speed > 0.5; i++) {
      q.step(dt, { steer: 0, throttle: 0, brake: 1 })
      if (q.speed < 27.8) x += q.speed * dt
    }
    o.stop = x // from 100 km/h
  }
  // ---- DRIFT: how fast the tail comes, how far, and how fast it goes when you let go
  for (const v of [22, 32]) {
    const a = run(T, v, h, 3, (t) => ({ steer: t < 0.6 ? 0.7 : 0, throttle: 1, hand: t > 0.1 && t < 0.6 }))
    o['build' + v] = a[72]
    o['peak' + v] = most(a)
    o['home' + v] = first(a, (x) => x < 7, 0.7) - 0.6
    o['back' + v] = least(a)
  }
  // ---- holding it, moving it, overdoing it
  {
    const b = run(T, 26, h, 5, human(aim))
    o.miss = off(b, 150, aim, 3)
    o.wild = 0
    for (let i = 150; i < b.length; i++) o.wild = Math.max(o.wild, Math.abs(b[i] - aim))
    o.carry = b.q.speed * Math.abs(b.q.yr)
    o.pace = b.q.speed
    for (const [name, help, ds] of [
      ['more', h, 0.25],
      ['less', h, -0.25],
      ['spin', 0, 9],
      ['mercy', 0.2, 9]
    ]) {
      const q = at(T, 26, help),
        a = new Float32Array(640),
        I = { steer: 0, throttle: 1, brake: 0, hand: false },
        H = human(aim)
      let s0 = 0,
        when = 9
      for (let i = 0; i < 640 && when > 8; i++) {
        if (i < 360) Object.assign(I, H(i * dt, q, a, i))
        else {
          I.hand = false
          I.steer = Math.min(1, s0 + ds)
        }
        if (i >= 300 && i < 360) s0 += I.steer / 60
        q.step(dt, I)
        a[i] = q.beta * D
        if (i > 360 && a[i] > 88) when = (i - 360) / 120
      }
      o[name] = ds > 1 ? when : a[467] - a[359] // after 0.9 s
    }
  }
  // ---- catching it with full opposite lock, as people do, a little too long: how fast the tail comes through the middle (degrees a second), and how far it goes on the other side
  {
    const q = at(T, 26, h),
      a = new Float32Array(500),
      H = human(aim),
      I = { steer: 0, throttle: 1, brake: 0, hand: false }
    o.snap = 0
    for (let i = 0; i < 500; i++) {
      if (i < 280) Object.assign(I, H(i * dt, q, a, i))
      else {
        I.hand = false
        I.steer = i < 350 ? -1 : 0
      }
      q.step(dt, I)
      a[i] = q.beta * D
      if (i > 280) o.snap = Math.max(o.snap, Math.abs(q.yr * D))
    }
    o.whip = -least(a, 280)
  }
  // ---- slides you did not press a button for
  {
    const gas = (t) => (t > 0.2 && t < 0.6 ? 0 : 1)
    o.flick = most(run(T, 26, h, 1.2, (t) => ({ steer: t < 0.35 ? -1 : 1, throttle: gas(t) })))
    o.lift = most(run(T, 30, h, 2, (t) => ({ steer: 1, throttle: t < 0.7 ? 0.7 : 0 })))
    o.brake = most(run(T, 27, h, 1.5, (t) => ({ steer: 1, throttle: t < 0.6 ? 0.5 : 0, brake: t > 0.6 && t < 0.9 ? 1 : 0 })))
    o.gas = most(run(T, 16, h, 1.8, () => ({ steer: 1, throttle: 1 })))
    o.plain = most(run(T, 28, h, 2, () => ({ steer: 1, throttle: 1 })))
    const w = run(T, 38, h, 2, (t) => ({ steer: 0.35 * Math.sin(t * 6), throttle: 1 }))
    o.weave = Math.max(most(w), -least(w))
    o.gentle = most(run(T, 31, h, 1.6, (t) => ({ steer: 0.5, throttle: t < 0.6 ? 0.7 : 0, brake: t > 0.6 ? 1 : 0 })))
  }
  // ---- a thumb on a phone, and coming down with the wheel turned
  o.thumb = off(
    run(T, 24, 0.35, 4.5, (t, q, a, i) => ({ throttle: 1, auto: true, steer: hands(a, i, aim), hand: t > 0.1 && t < 0.6 })),
    150,
    aim,
    5
  )
  {
    const q = at(T, 32, h)
    q.y += 1.2
    o.land = 0
    for (let i = 0; i < 200; i++) {
      q.step(dt, { steer: 0.8, throttle: 1, brake: 0 })
      o.land = Math.max(o.land, Math.abs(q.beta * D))
    }
  }
  return o
}
/**
 * What each car of the fleet should be like: [from, to, what a unit outside costs]. aim: the angle it likes to be held at. span: where its search may go beyond WIDE.
 * The ray on the cover is judged by judge() alone. Its numbers, to compare: radius20 16.7, radius30 27.1, radius42 53, bite 0.07, lean 2.4, to100 2.03, top 197, build22 26, peak22 29, home22 0.62, back22 -9, more 8, less -12, spin 1.34, mercy 2.3, snap 232, whip 43, flick 38, lift 11, brake 17, gas 25, plain 8.
 */
export const WANT = {
  // long and low: runs dead straight, lets go late and slowly, and then swings like a pendulum, past the middle and back
  needle: {
    aim: 30,
    span: { k2: [1.7, 2.5], calm: [0.8, 6], mu: [26, 42] },
    snap: [0, 175, 0.08],
    whip: [30, 58, 0.3],
    radius20: [15.8, 18.6, 1],
    radius30: [23, 28, 0.6],
    radius42: [35, 48, 0.3],
    tail20: [0, 4, 0.5],
    tail42: [0, 9, 0.5],
    bite: [0.055, 0.1, 60],
    lean: [0.6, 1.8, 3],
    to100: [1.75, 2.02, 12],
    top: [208, 226, 0.3],
    stop: [12, 17, 0.8],
    build22: [6, 17, 0.4],
    peak22: [24, 42, 0.3],
    home22: [0.85, 1.6, 6],
    back22: [-28, -7, 0.5],
    build32: [6, 17, 0.4],
    peak32: [23, 42, 0.3],
    home32: [0.9, 1.7, 6],
    back32: [-28, -6.5, 0.5],
    carry: [19, 28, 0.4],
    more: [5, 18, 0.3],
    less: [-22, -6, 0.3],
    spin: [1.3, 2.7, 4],
    mercy: [2.3, 5.5, 2],
    flick: [15, 45, 0.3],
    lift: [2, 9, 0.5],
    brake: [3, 14, 0.4],
    gas: [2, 16, 0.4],
    plain: [0, 5, 0.7],
    gentle: [0, 4, 0.7],
    weave: [0, 3.2, 1]
  },
  // tall and short: leans, turns in eagerly, slides at the slightest excuse, and four driven wheels pull it straight again
  brick: {
    aim: 40,
    span: { four: [0.3, 0.5], push: [13, 20], k2: [1.1, 1.8] },
    snap: [0, 185, 0.08],
    whip: [0, 34, 0.3],
    radius20: [15.4, 18.4, 1],
    radius30: [26, 31.5, 0.6],
    radius42: [48, 70, 0.2],
    tail20: [0, 9, 0.4],
    bite: [0.045, 0.078, 60],
    lean: [3.9, 5.7, 2],
    to100: [1.6, 1.92, 10],
    top: [184, 200, 0.2],
    stop: [15, 20, 0.6],
    build22: [25, 40, 0.3],
    peak22: [36, 56, 0.2],
    home22: [0.5, 1.15, 5],
    build32: [23, 38, 0.3],
    peak32: [34, 56, 0.2],
    home32: [0.55, 1.3, 5],
    carry: [20, 30, 0.4],
    more: [4, 15, 0.4],
    less: [-18, -5, 0.4],
    spin: [2.6, 9, 4],
    mercy: [5, 9, 3],
    flick: [34, 56, 0.3],
    lift: [17, 36, 0.4],
    brake: [23, 44, 0.3],
    gas: [6, 28, 0.3],
    plain: [0, 12, 0.4],
    gentle: [2, 11, 0.4]
  },
  // The pencils: differences you can feel, and none better than another.
  // 4H never gets loose: even DRIFT only makes it lean on its tail
  h4: {
    aim: 17,
    snap: [0, 200, 0.08],
    whip: [0, 22, 0.3],
    radius20: [14.8, 17, 1],
    radius30: [23.5, 27, 0.6],
    radius42: [42, 55, 0.3],
    tail20: [0, 4, 0.5],
    tail30: [0, 7, 0.5],
    tail42: [0, 10, 0.5],
    bite: [0.04, 0.066, 60],
    lean: [0.8, 1.8, 3],
    to100: [1.9, 2.15, 10],
    top: [194, 208, 0.2],
    stop: [13, 17, 0.6],
    build22: [7, 15, 0.5],
    peak22: [9, 18, 0.7],
    home22: [0.15, 0.48, 10],
    build32: [7, 15, 0.5],
    peak32: [9, 18, 0.7],
    home32: [0.15, 0.5, 10],
    more: [0, 9, 0.4],
    spin: [2.6, 9, 3],
    mercy: [5, 9, 3],
    flick: [5, 17, 0.5],
    lift: [2, 9, 0.5],
    brake: [3, 12, 0.5],
    gas: [3, 14, 0.5],
    plain: [0, 6, 0.6],
    gentle: [0, 4.5, 0.6]
  },
  // 2H: long even arcs at a modest angle, slow to come and slow to go
  h2: {
    aim: 25,
    snap: [0, 165, 0.08],
    whip: [0, 26, 0.3],
    radius20: [15.8, 17.8, 1],
    radius30: [25.5, 29, 0.6],
    radius42: [46, 60, 0.2],
    tail20: [0, 5, 0.5],
    bite: [0.055, 0.09, 40],
    lean: [1.7, 2.7, 2],
    to100: [1.95, 2.18, 10],
    top: [197, 211, 0.2],
    stop: [14.5, 18.5, 0.6],
    build22: [13, 22, 0.3],
    peak22: [20, 30, 0.4],
    home22: [0.75, 1.35, 4],
    build32: [13, 22, 0.3],
    peak32: [20, 31, 0.4],
    home32: [0.85, 1.5, 4],
    carry: [19.5, 27, 0.4],
    more: [2.5, 9, 0.5],
    less: [-10, -2.5, 0.5],
    spin: [1.9, 9, 3],
    mercy: [3.5, 9, 2],
    flick: [18, 33, 0.3],
    lift: [4, 13, 0.4],
    brake: [7, 20, 0.4],
    gas: [8, 24, 0.4],
    plain: [0, 8, 0.6],
    gentle: [0, 5.5, 0.6]
  },
  // HB does everything properly, and gets off the line like a dragster
  hb: {
    aim: 35,
    snap: [0, 225, 0.08],
    whip: [0, 46, 0.3],
    radius20: [16, 18, 1],
    radius30: [26, 29.5, 0.6],
    radius42: [48, 63, 0.2],
    tail20: [0, 6, 0.5],
    bite: [0.055, 0.085, 60],
    lean: [2.4, 3.4, 2],
    to100: [1.7, 1.9, 14],
    top: [186, 199, 0.2],
    stop: [15, 18.5, 0.6],
    build22: [19, 30, 0.3],
    peak22: [27, 41, 0.3],
    home22: [0.5, 1.05, 5],
    build32: [18, 30, 0.3],
    peak32: [27, 41, 0.3],
    home32: [0.55, 1.15, 5],
    carry: [19.5, 26, 0.4],
    more: [6, 17, 0.3],
    less: [-18, -6, 0.3],
    spin: [1.2, 2.1, 4],
    mercy: [2, 4, 2],
    flick: [27, 45, 0.3],
    lift: [7, 16, 0.4],
    brake: [12, 25, 0.3],
    gas: [28, 45, 0.3],
    plain: [0, 12, 0.4],
    gentle: [0, 6, 0.6]
  },
  // 2B: soft and large. It leans, swings wide and forgives
  b2: {
    aim: 39,
    snap: [0, 185, 0.08],
    whip: [0, 34, 0.3],
    radius20: [16.2, 18.6, 1],
    radius30: [26.5, 30.5, 0.6],
    radius42: [50, 66, 0.2],
    tail20: [0, 7, 0.4],
    bite: [0.06, 0.1, 40],
    lean: [3, 4.4, 2],
    to100: [1.95, 2.2, 10],
    top: [187, 200, 0.2],
    stop: [15, 19.5, 0.6],
    build22: [22, 33, 0.3],
    peak22: [32, 48, 0.2],
    home22: [0.8, 1.45, 4],
    build32: [20, 32, 0.3],
    peak32: [31, 48, 0.2],
    home32: [0.9, 1.6, 4],
    carry: [19.5, 27, 0.4],
    more: [5, 14, 0.4],
    less: [-15, -5, 0.4],
    spin: [1.9, 9, 4],
    mercy: [3.2, 9, 3],
    flick: [30, 48, 0.3],
    lift: [11, 25, 0.4],
    brake: [17, 34, 0.3],
    gas: [20, 40, 0.3],
    plain: [2, 14, 0.4],
    gentle: [1, 8, 0.5]
  },
  // 6B, a locomotive: slow to turn, slow to stop, fast once it rolls, and no arguing with its slides
  b6: {
    aim: 36,
    span: { k2: [1.5, 2.6] },
    snap: [0, 160, 0.08],
    whip: [0, 32, 0.3],
    radius20: [16.8, 19.4, 0.8],
    radius30: [27, 31.5, 0.5],
    radius42: [50, 68, 0.2],
    tail20: [0, 7, 0.4],
    bite: [0.08, 0.13, 40],
    lean: [2.3, 3.6, 2],
    to100: [2.05, 2.3, 10],
    top: [206, 221, 0.3],
    stop: [17.5, 22, 0.5],
    build22: [15, 26, 0.3],
    peak22: [30, 46, 0.2],
    home22: [0.95, 1.7, 3],
    build32: [14, 26, 0.3],
    peak32: [28, 46, 0.2],
    home32: [1.05, 1.9, 3],
    carry: [18.5, 26, 0.4],
    more: [4, 12, 0.4],
    less: [-13, -4, 0.4],
    spin: [1.9, 9, 3],
    mercy: [3.2, 9, 2],
    flick: [20, 40, 0.3],
    lift: [7, 19, 0.4],
    brake: [11, 27, 0.3],
    gas: [15, 36, 0.3],
    plain: [0, 13, 0.4],
    gentle: [0, 8, 0.5]
  }
}
/** Whatever its character, everybody must be able to drive it: hold the slide it likes, with a thumb too, and come down with the wheel turned. */
const ALL = { miss: [0, 1.5, 1.2], wild: [0, 9, 0.25], thumb: [0, 2.5, 1.2], land: [0, 24, 0.2], pace: [30, 60, 0.4] }
/** A bot of the loosest kind and an ordinary one, one flying lap each on five sheets: seconds, seconds beside the road, and how far round it came. */
async function sheets() {
  const [{ Ground }, { Road }, { Bot }, { buildMap }] = await Promise.all(
      ['car/ground', 'core/road', 'race/bot', 'kit/world'].map((f) => import(`../src/${f}.js`))
    ),
    S = []
  for (const name of ['porto', 'sumi', 'works', 'fridge', 'quiet']) {
    const map = (await import(`../src/maps/${name}.js`)).default,
      { data } = buildMap(map),
      R = Road.from(data.road)
    S.push({ name, R, G: new Ground(data, R), p: R.at(map.start || 10, 0, {}) })
  }
  const laps = (T) =>
      S.flatMap(({ name, R, G, p }) =>
        [
          [0.76, 1],
          [0.8, 0.6]
        ].map(([skill, loose]) => {
          const c = new Car(G, T),
            b = new Bot(c, R, { skill, loose }),
            o = { name, lap: 0, off: 0, deep: 0 }
          c.assist = 0.12
          c.place(p.x, p.y, p.z, p.yaw)
          let last = c.s
          for (let i = 0; i < 8000; i++) {
            c.step(dt, b.step(dt))
            if (c.c.edge > 0.3) o.off += dt
            o.deep = Math.max(o.deep, Math.abs(c.beta * D))
            if (c.s < last - R.length / 2) {
              o.lap = i * dt
              break
            }
            last = c.s
          }
          return o
        })
      ),
    ray = laps(TUNE)
  /** What a car pays for being slow, too fast, beside the road or nearly round. */
  return (T, miss) => {
    let p = 0
    laps(T).forEach((o, i) => {
      const k = o.lap ? o.lap / ray[i].lap - 1 : 1,
        c = over(k, -0.022, 0.02, 250) + o.off * 6 + over(o.deep, 0, 68, 0.15)
      p += c
      if (c > 0.01) miss.push(`${o.name} ${(k * 100).toFixed(1)} % off ${o.off.toFixed(1)} s deepest ${o.deep.toFixed(0)}: ${c.toFixed(2)}`)
    })
    return p
  }
}
const drive = road ? await sheets() : () => 0
/** How far a car is from what it should be. */
export function fit(T, id, say = false) {
  const W = WANT[id],
    o = traits(T, W.aim),
    miss = []
  let p = 0
  for (const [k, w] of Object.entries({ ...ALL, ...W })) {
    if (!Array.isArray(w)) continue
    const c = Number.isFinite(o[k]) ? over(o[k], ...w) : 1e4
    p += c
    if (c > 0.01) miss.push(`${k} ${o[k].toFixed(2)} (${w[0]} to ${w[1]}) ${c.toFixed(2)}`)
  }
  p += drive(T, miss)
  if (say) {
    console.log(id, miss.join(' | ') || 'every wish granted')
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
/** The others may go further from the middle, each in its own direction, and get engines and brakes of their own. */
export const WIDE = {
  ...RANGE,
  mu: [26, 40],
  front: [0.88, 1.12],
  rearK: [0.84, 1.25],
  heft: [0.2, 1],
  peakF: [0.07, 0.2],
  peakR: [0.07, 0.24],
  fallR: [0.5, 0.98],
  fallAt: [2.5, 9],
  keep: [0.3, 0.9],
  hand: [0.4, 1],
  handIn: [1.5, 6],
  handOut: [1.5, 8],
  askSlide: [0.3, 1.2],
  askAt: [0.35, 1.3],
  calm: [0.8, 11],
  k2: [1, 2.4],
  scrub: [0.1, 5],
  deep: [0.2, 0.9],
  coast: [1.5, 6],
  ebd: [0.35, 0.9],
  plant: [0.1, 0.9],
  shift: [0.1, 1.5],
  swingOut: [1, 6],
  follow: [0.75, 1.03],
  followH: [0.9, 1.05],
  save: [2, 8],
  power: [340, 480],
  push: [12.5, 17.5],
  brake: [17, 26],
  dragK: [0.0014, 0.0027]
}
if (own) {
  const { TUNES } = await import('../src/car/tunes.js'),
    mine = { ...TUNE, ...TUNES[id] },
    score = id === 'ray' ? judge : (T, say) => fit(T, id, say)
  if (arg[0] === '--judge') {
    score({ ...mine, ...(arg[1] ? JSON.parse(arg[1]) : {}) }, true)
    process.exit(0)
  }
  // a covariance matrix adaptation search: a cloud of cars that learns which way downhill is, and which numbers belong together
  const secs = +(arg[0] || 60),
    r = rng(+(arg[1] || 1)),
    SPAN = id === 'ray' ? RANGE : { ...WIDE, ...WANT[id].span },
    K = Object.keys(SPAN),
    N = K.length,
    base = { ...mine, ...(arg[2] ? JSON.parse(arg[2]) : {}) },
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
        const [lo, hi] = SPAN[k]
        T[k] = lo + (hi - lo) * fold(x[i])
      })
      return T
    }
  let m = K.map((k) => Math.max(0.01, Math.min(0.99, (base[k] - SPAN[k][0]) / (SPAN[k][1] - SPAN[k][0])))),
    sig = +(process.env.SIG || 0.12),
    best = m.slice(),
    bs = score(car(m)),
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
        s = score(car(x))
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
  score(T, true)
  console.log(JSON.stringify(Object.fromEntries(K.map((k) => [k, +T[k].toFixed(4)]))))
}
