// node tools/physics/compare.mjs [path of another physics.js] : the same hands and feet in the reference car and in the game's car, side by side.
// The game has 2.14 times real gravity (21 m/s2) and tyres to match, which is the same as filming a real car and playing it 1.46 times as fast: lengths and angles stay, times shrink by 1.46, speeds grow by 1.46.
// So everything here is written in REAL seconds and REAL m/s, and the game's car is driven at the matching speed and clock.
import { G, RefCar } from './ref.mjs'
export const GG = 21,
  LAM = GG / G,
  TS = Math.sqrt(LAM),
  D = 57.2958,
  PEAK = 0.17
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
}
/** Hands: the wheel follows the road by `self` and is pushed by the stick, up to the front tyres' best angle. */
export function refRun(v, sec, f, { every = 0.25, self = 0.9, opt = {}, look = null } = {}) {
  const c = new RefCar(opt),
    a = []
  c.reset(v)
  c.step(0.5, { throttle: 0.15 })
  for (let i = 0, n = Math.round(sec / 0.005); i < n; i++) {
    const t = i * 0.005,
      q = { stick: 0, throttle: 0, brake: 0, hand: 0, ...f(t, c) }
    if (i % Math.round(every / 0.005) === 0) a.push(look ? look(c) : c.beta * D)
    c.step(0.005, { steer: self * c.free + q.stick * PEAK, throttle: q.throttle, brake: q.brake, hand: q.hand ? 1 : 0 })
  }
  a.c = c
  return a
}
export function gameRun(Car, v, sec, f, { every = 0.25, help = 0.25, opt = {}, look = null } = {}) {
  const c = new Car(flat, opt),
    a = [],
    dt = 1 / 120
  c.assist = help
  c.place(0, 0, 0, 0)
  c.vz = v * TS
  for (let i = 0; i < 40; i++) c.step(dt, { steer: 0, throttle: 0.5, brake: 0 })
  let k = 0
  const n = Math.round((sec / TS) * 120)
  for (let i = 0; i < n; i++) {
    const t = (i / 120) * TS,
      q = { stick: 0, throttle: 0, brake: 0, hand: false, ...f(t, c) }
    if (t >= k * every - 1e-9) {
      a.push(look ? look(c) : c.beta * D)
      k++
    }
    c.step(dt, { steer: q.stick, throttle: q.throttle, brake: q.brake, hand: !!q.hand })
  }
  a.c = c
  return a
}
export const MOVES = [
  ['just turn in, light throttle', 17, 3, () => ({ stick: 1, throttle: 0.25 })],
  ['turn in, LIFT at 1.2 s', 17, 3, (t) => ({ stick: 0.9, throttle: t < 1.2 ? 0.35 : 0 })],
  ['turn in, BRAKE 35 % at 1.2 s', 19, 3, (t) => ({ stick: 0.9, throttle: t < 1.2 ? 0.35 : 0, brake: t > 1.2 ? 0.35 : 0 })],
  ['turn in, FULL throttle at 1.2 s', 13, 3, (t) => ({ stick: 0.9, throttle: t < 1.2 ? 0.3 : 1 })],
  [
    'handbrake / DRIFT 0.5 s, then steer 0.5',
    17,
    4,
    (t) => ({ stick: t < 0.8 ? 0.7 : 0.5, throttle: t < 0.65 ? 0 : 0.8, hand: t > 0.15 && t < 0.65 })
  ],
  ['the same, hands off after', 17, 4, (t) => ({ stick: t < 0.8 ? 0.7 : 0, throttle: t < 0.65 ? 0 : 0.8, hand: t > 0.15 && t < 0.65 })],
  ['FLICK: right 0.5 s, then left, lifting', 19, 4, (t) => ({ stick: t < 0.5 ? -1 : 0.9, throttle: t < 0.3 ? 0.4 : t < 1.1 ? 0 : 0.7 })],
  ['no flick: left at once, lifting', 19, 4, (t) => ({ stick: 0.9, throttle: t < 0.3 ? 0.4 : t < 1.1 ? 0 : 0.7 })]
]
if (process.argv[1]?.endsWith('compare.mjs')) {
  const { Car } = await import(process.argv[2] ? process.argv[2] : '../../src/car/physics.js'),
    row = (a) => a.map((x) => x.toFixed(0).padStart(4)).join('')
  console.log('angle of the car in degrees, every quarter of a real second')
  for (const [n, v, s, f] of MOVES) {
    const a = refRun(v, s, f),
      b = gameRun(Car, v, s, f)
    console.log(
      `${n} (${(v * 3.6).toFixed(0)} km/h real, ${(v * 3.6 * TS).toFixed(0)} in the game)\n   reference${row(a)}\n   game     ${row(b)}`
    )
  }
}
