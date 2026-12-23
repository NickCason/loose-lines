// node tools/drift.mjs [path of a physics.js] [--short] : how the car behaves, in numbers, on flat ground. Give it an older physics.js to compare before and after.
import { pathToFileURL } from 'node:url'
const other = process.argv.slice(2).find((a) => /\.m?js$/.test(a)),
  short = process.argv.includes('--short'),
  { Car } = await import(other ? pathToFileURL(other).href : '../src/car/physics.js')
const flat = {
    land: () => 0,
    at: (x, z, y, h, o) =>
      Object.assign(o, { y: 0, surf: 'asphalt', grip: 1, drag: 0, on: true, s: z, d: x, w: 400, i: 0, yaw: 0, k: 0, edge: 99, roadY: 0 })
  },
  dt = 1 / 120,
  D = 180 / Math.PI
const at = (v, help) => {
  const q = new Car(flat)
  q.assist = help
  q.place(0, 0, 0, 0)
  q.vz = v
  for (let i = 0; i < 40; i++) q.step(dt, { steer: 0, throttle: 0.5, brake: 0 })
  return q
}
const run = (name, v, help, sec, f, every = 0.25) => {
  const q = at(v, help),
    a = []
  for (let i = 0; i < sec * 120; i++) {
    q.step(dt, { steer: 0, throttle: 0, brake: 0, hand: false, ...f(i * dt, q) })
    if (i % Math.round(every * 120) === 0) a.push(`${(q.beta * D).toFixed(0)}`.padStart(4))
  }
  console.log(
    name.padEnd(46),
    'angle',
    a.join(''),
    `  end ${(q.speed * 3.6).toFixed(0)} km/h`,
    q.slide ? 'sliding' : 'gripping',
    'yaw',
    (q.yr * D).toFixed(0)
  )
  return q
}
const keep = (deg) => (q) => {
  const e = deg / D - q.beta
  return Math.max(-1, Math.min(1, 0.42 + e * 1.5 - (q.yr - q.ay / Math.max(6, q.speed)) * 0.25))
} // a driver's hands
console.log('--- grip')
for (const v of [12, 20, 30, 42]) {
  const q = at(v, 0.25)
  let t70 = 0,
    top = 0
  const Y = []
  for (let i = 0; i < 150; i++) {
    q.step(dt, { steer: 1, throttle: 0.4, brake: 0 })
    Y.push(Math.abs(q.yr))
    top = Math.max(top, Math.abs(q.yr))
  }
  const last = Math.abs(q.yr)
  for (let i = 0; i < 150 && !t70; i++) if (Y[i] > 0.7 * last) t70 = (i + 1) / 120
  console.log(
    `full steering, light throttle at ${(v * 3.6).toFixed(0)} km/h: radius ${(q.speed / last).toFixed(1)} m, angle ${(q.beta * D).toFixed(0)}, ${q.slide ? 'slides' : 'grips'}, bites after ${t70.toFixed(2)} s, turns at most ${(top / last).toFixed(1)} times as fast on the way in`
  )
}
for (const v of [12, 20, 28]) {
  const q = at(v, 0.2)
  let t60 = 0
  for (let i = 0; i < 180; i++) {
    q.step(dt, { steer: 1, throttle: 1, brake: 0, auto: v > 25 })
    if (!t60 && Math.abs(q.yr) > 0.7 * Math.min(2.6, 30 / v)) t60 = i / 120
  }
  console.log(
    `full steering, FULL throttle from ${(v * 3.6).toFixed(0)} km/h: after 1.5 s ${(q.speed * 3.6).toFixed(0)} km/h, turning ${(q.yr * D).toFixed(0)} deg/s, radius ${(q.speed / Math.abs(q.yr)).toFixed(0)} m, ${q.slide ? 'slides' : 'grips'}; bites after ${t60.toFixed(2)} s`
  )
}
for (const h of short ? [0.25] : [0, 0.25, 0.5]) {
  console.log(`--- help ${h}: DRIFT`)
  run('DRIFT 0.4 s, steer 0.7, then hands off', 25, h, 3, (t) => ({ steer: t < 0.5 ? 0.7 : 0, throttle: 1, hand: t > 0.1 && t < 0.5 }))
  run('DRIFT 0.4 s, keep steering 0.4', 25, h, 3, (t) => ({ steer: t < 0.5 ? 0.7 : 0.4, throttle: 1, hand: t > 0.1 && t < 0.5 }))
  run('no DRIFT, steering 1.0 (keyboard)', 25, h, 3, () => ({ steer: 1, throttle: 1 }))
  run('DRIFT held for ever, steer 0.7', 25, h, 3, (t) => ({ steer: 0.7, throttle: 1, hand: t > 0.1 }))
  run('a tap of DRIFT (0.15 s), steer 0.6', 25, h, 2, (t) => ({ steer: 0.6, throttle: 1, hand: t > 0.1 && t < 0.25 }))
  run('power only: hairpin speed, full steering', 12, h, 3, () => ({ steer: 1, throttle: 1 }))
  for (const [n, v] of [
    ['slow', 17],
    ['middling', 25],
    ['fast', 33]
  ])
    run('a driver holding 35 degrees, ' + n, v, h, 5, (t, q) => ({ steer: keep(35)(q), throttle: 1, hand: t > 0.1 && t < 0.6 }), 0.4)
  for (const k of [0.3, 0.45, 0.6])
    run(
      'DRIFT 0.6 s, then steady steering ' + k,
      25,
      h,
      3.5,
      (t) => ({ steer: t < 0.7 ? 0.7 : k, throttle: 1, hand: t > 0.1 && t < 0.7 }),
      0.35
    )
  run('35 degrees, then lift off', 25, h, 2.5, (t) => ({
    steer: t < 0.7 ? 0.8 : 0.45,
    throttle: t < 1.1 ? 1 : 0,
    hand: t > 0.1 && t < 0.7
  }))
  run(
    'link: left then right',
    24,
    h,
    3.6,
    (t) => ({
      steer: t < 0.9 ? 0.8 : t < 1.5 ? -1 : t < 2.6 ? -0.5 : 0,
      throttle: 1,
      hand: (t > 0.1 && t < 0.45) || (t > 1.15 && t < 1.5)
    }),
    0.3
  )
  console.log(`--- help ${h}: weight on the move, no DRIFT`)
  run('FLICK: right 0.35 s, then left 1', 27, h, 2.6, (t) => ({ steer: t < 0.35 ? -1 : 1, throttle: 1 }))
  run(
    'FLICK with a lift, then a driver holds 35',
    27,
    h,
    4,
    (t, q) => ({ steer: t < 0.35 ? -1 : t < 1 ? 1 : keep(35)(q), throttle: t > 0.2 && t < 0.6 ? 0 : 1 }),
    0.33
  )
  run('no flick: left 1 at once, the same lift', 27, h, 2.6, (t) => ({ steer: 1, throttle: t > 0.2 && t < 0.6 ? 0 : 1 }))
  run('BRAKE 0.3 s in a hard corner, then throttle', 29, h, 2.6, (t) => ({
    steer: 1,
    throttle: t < 0.6 ? 0.5 : t < 0.9 ? 0 : 1,
    brake: t > 0.6 && t < 0.9 ? 1 : 0
  }))
  run(
    'BRAKE entry, then a driver holds 35',
    29,
    h,
    4,
    (t, q) => ({ steer: t < 1.1 ? 1 : keep(35)(q), throttle: t < 0.6 ? 0.5 : t < 0.9 ? 0 : 1, brake: t > 0.6 && t < 0.9 ? 1 : 0 }),
    0.33
  )
  run('BRAKE entry, then hands off', 29, h, 2.6, (t) => ({
    steer: t < 1.1 ? 1 : 0,
    throttle: t < 0.6 ? 0.5 : t < 0.9 ? 0 : 1,
    brake: t > 0.6 && t < 0.9 ? 1 : 0
  }))
  run('LIFT off in a hard corner', 31, h, 2.6, (t) => ({ steer: 1, throttle: t < 0.7 ? 0.7 : 0 }))
  run('LIFT off in a gentle corner (0.5)', 31, h, 2, (t) => ({ steer: 0.5, throttle: t < 0.7 ? 0.7 : 0 }))
  run('brake 1 in a gentle corner (0.5)', 31, h, 1.6, (t) => ({ steer: 0.5, throttle: t < 0.6 ? 0.7 : 0, brake: t > 0.6 ? 1 : 0 }))
  run('brake 1 with a little steering (0.2)', 40, h, 1.6, (t) => ({ steer: 0.2, throttle: t < 0.3 ? 1 : 0, brake: t > 0.3 ? 1 : 0 }))
}
