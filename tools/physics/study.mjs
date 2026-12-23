// node tools/physics/study.mjs [balance] [drift] [flick] [pedals] [hump] : what a real car like ours does, asked of the reference in ref.mjs. Without a word it runs everything (about a minute). docs/PHYSICS.md quotes these tables.
import { G, RefCar } from './ref.mjs'
import { refRun } from './compare.mjs'
const D = 57.2958,
  cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  f = (x, n = 1) => x.toFixed(n),
  row = (a) => a.map((x) => x.toFixed(0).padStart(4)).join(''),
  ask = process.argv.slice(2),
  want = (k) => !ask.length || ask.includes(k)

if (want('balance')) {
  console.log(
    '--- 1. Steady cornering at 72 km/h, steering wound on slowly. Which end gives up first is decided by which end carries more of the lean.'
  )
  for (const [n, o] of [
    ['as built: 48 % of the roll stiffness in front', {}],
    ['soft in front: 35 %', { rollF: 0.35 }],
    ['stiff in front: 65 %', { rollF: 0.65 }]
  ]) {
    const c = new RefCar(o)
    c.reset(20)
    let best = 0,
      at = ''
    for (let t = 0; t < 14 && Math.abs(c.beta) < 0.5; t += 0.01) {
      c.step(0.01, { steer: t * 0.012, throttle: cl(0.1 + (20 - c.u) * 0.5, 0, 1) })
      const ay = c.ay / G
      if (ay > best) {
        best = ay
        at = `${f(ay, 2)} g, angle ${f(c.beta * D)}, lean ${f(c.ro * D)}, loads FL FR RL RR ${c.fz.map((x) => Math.round(x)).join(' ')} N`
      }
    }
    console.log(`${n.padEnd(48)} best ${at}, then it ${Math.abs(c.beta) > 0.5 ? 'SPINS' : 'pushes wide'}`)
  }
}

/** A tireless driver: angle through turning, turning through the front tyres, speed with the right foot. Good enough to park the car in a steady drift. */
export function expert(c, bt, vt, S) {
  const e = bt - c.beta,
    bd = c.r - c.ay / Math.max(4, c.u),
    rd = 9 * (cl(3 * e, -0.9, 0.9) - bd)
  S.i = cl((S.i || 0) + (vt - c.speed) * 0.005 * 0.25, -0.4, 0.4)
  const s = cl((c.Iz * rd + c.b * (c.fy[2] + c.fy[3])) / c.a / (1.05 * (c.fz[0] + c.fz[1])), -1, 1)
  return { steer: c.free + Math.sign(s) * 0.17 * (1 - Math.sqrt(1 - Math.abs(s))), throttle: cl(0.6 + S.i + (vt - c.speed) * 0.15, 0, 1) }
}
const pack = (c) => JSON.stringify({ ...c, T: undefined, ground: undefined, ty: undefined }),
  unpack = (c, s) => Object.assign(c, JSON.parse(s))
/** The three rates at which a small error in sideways speed, turning and forward speed grows (+) or dies (-), per second: the car is nudged each way and followed for T seconds. */
export function rates(c, s0, go, T = 0.12) {
  unpack(c, s0)
  go(T)
  const b = [c.v, c.r, c.u],
    J = [[], [], []],
    h = [0.05, 0.01, 0.05]
  for (let j = 0; j < 3; j++) {
    unpack(c, s0)
    if (j === 0) c.v += h[0]
    else if (j === 1) c.r += h[1]
    else c.u += h[2]
    go(T)
    const y = [c.v, c.r, c.u]
    for (let i = 0; i < 3; i++) J[i][j] = (y[i] - b[i]) / h[j]
  }
  const tr = J[0][0] + J[1][1] + J[2][2],
    m2 = J[0][0] * J[1][1] - J[0][1] * J[1][0] + J[0][0] * J[2][2] - J[0][2] * J[2][0] + J[1][1] * J[2][2] - J[1][2] * J[2][1],
    det =
      J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
      J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
      J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0])
  let r = 3
  for (let k = 0; k < 200; k++) r -= (((r - tr) * r + m2) * r - det) / ((3 * r - 2 * tr) * r + m2)
  const B = r - tr,
    C = B * r + m2,
    dd = (B * B) / 4 - C,
    q = dd >= 0 ? [r, -B / 2 + Math.sqrt(dd), -B / 2 - Math.sqrt(dd)] : [r, Math.sqrt(C), Math.sqrt(C)]
  return q.map((x) => (x > 0 ? Math.log(x) / T : -99)).sort((a, b) => b - a)
}
if (want('drift')) {
  console.log('\n--- 2. A steady drift, and how long it lasts when the hands freeze')
  for (const [v, tg, P] of [
    [15, 20, 165e3],
    [15, 30, 165e3],
    [17, 35, 165e3],
    [20, 30, 300e3]
  ]) {
    const c = new RefCar({ power: P }),
      S = {}
    c.reset(v)
    let t = 0
    for (; t < 0.5; t += 0.005) c.step(0.005, { steer: c.free + 0.17, throttle: 0, hand: t > 0.1 && t < 0.38 ? 1 : 0 })
    for (; t < 16; t += 0.005) c.step(0.005, expert(c, tg / D, v, S))
    const s0 = pack(c),
      de = c.de,
      th = c.thr
    console.log(
      `${f(c.speed * 3.6, 0)} km/h, radius ${f(c.speed / c.r, 0)} m: angle ${f(c.beta * D, 0)}, front wheels ${f(-de * D, 0)} the other way, throttle ${f(th * 100, 0)} %, rear wheels turn ${f((c.om[2] * c.R[2]) / c.u, 2)} times road speed, turning ${f(c.r * D, 0)} deg/s, ${f(c.ay / G, 2)} g`
    )
    for (const self of [0, 0.5, 0.8, 0.96, 1]) {
      const push = (unpack(c, s0), de - self * c.free),
        go = (T) => {
          for (let k = 0; k < T / 0.005; k++) c.step(0.005, { steer: self * c.free + push, throttle: th })
        },
        q = rates(c, s0, go),
        out = []
      for (const db of [-3, 3]) {
        unpack(c, s0)
        const V = c.speed,
          b = c.beta + db / D
        c.u = V * Math.cos(b)
        c.v = -V * Math.sin(b)
        const a = []
        for (let k = 0; k < 7; k++) {
          go(0.25)
          a.push(c.beta * D)
        }
        out.push(row(a))
      }
      console.log(
        `   wheel ${self === 0 ? 'held still          ' : `follows the road ${self.toFixed(2)}`}: errors ${q[0] > 0.05 ? `double every ${f(Math.log(2) / q[0], 2)} s` : 'do not grow        '} (rates ${q.map((x) => f(x, 1)).join(' ')}); 3 degrees too few:${out[0]} | too many:${out[1]}`
      )
    }
  }
}
const flick = (t) => ({ stick: t < 0.5 ? -1 : 0.7, throttle: t < 0.3 ? 0.4 : t < 1 ? 0 : 0.5 }),
  plain = (t) => ({ stick: 0.7, throttle: t < 0.3 ? 0.4 : t < 0.8 ? 0 : 0.5 })
if (want('flick')) {
  console.log(
    '\n--- 3. A flick (half a second the wrong way, then in) against the same corner without it, 61 km/h. Angle every quarter second'
  )
  for (const [n, o] of [
    ['as built', {}],
    ['no weight moves at all (mass at road height)', { h: 1e-4, rcF: 0, rcR: 0 }],
    ['softer: leans 2.6 degrees per g', { rollDeg: 2.6 }],
    ['62 % of the roll stiffness in front', { rollF: 0.62 }],
    ['36 % in front', { rollF: 0.36 }]
  ])
    console.log(
      `${n.padEnd(46)} flick${row(refRun(17, 3.5, flick, { opt: o }))}\n${' '.repeat(46)} plain${row(refRun(17, 3.5, plain, { opt: o }))}`
    )
}
if (want('pedals')) {
  console.log('\n--- 4. The pedals in the middle of a corner, 65 km/h, from 1.5 s on. Angle every quarter second')
  for (const [n, o] of [
    ['brakes 62 % in front', {}],
    ['brakes 50 % in front, 42 % of the roll stiffness', { bias: 0.5, rollF: 0.42 }]
  ]) {
    console.log(n)
    for (const [m, g] of [
      ['nothing', { throttle: 0.35 }],
      ['lift', { throttle: 0 }],
      ['brake a quarter', { throttle: 0, brake: 0.25 }],
      ['throttle 70 %', { throttle: 0.7 }],
      ['throttle 100 %', { throttle: 1 }]
    ])
      console.log(
        `   ${m.padEnd(18)}${row(refRun(18, 4, (t) => (t < 1.5 ? { stick: 0.8, throttle: 0.35 } : { stick: 0.8, ...g }), { opt: o }))}`
      )
  }
}
if (want('hump')) {
  console.log('\n--- 5. Over a hump 40 m long and 1 m high')
  for (const v of [12, 16, 20]) {
    const c = new RefCar({}, (x, z) => (Math.abs(z - 60) < 20 ? Math.cos(((z - 60) / 40) * Math.PI) ** 2 : 0)),
      W = c.T.m * G
    c.reset(v)
    let lo = 9,
      hi = 0,
      dn = 0,
      up = 0
    while (c.z < 100) {
      c.step(0.005, { throttle: 0.3 })
      const w = c.fz.reduce((a, b) => a + b) / W
      if (c.z > 30) {
        lo = Math.min(lo, w)
        hi = Math.max(hi, w)
        dn = Math.min(dn, ...c.tr)
        up = Math.max(up, ...c.tr)
      }
    }
    console.log(
      `${f(v * 3.6, 0)} km/h: the tyres carry ${f(lo * 100, 0)} % of the car on top and ${f(hi * 100, 0)} % at the foot; wheels hang ${f(-dn * 1000, 0)} mm and fold ${f(up * 1000, 0)} mm`
    )
  }
}
