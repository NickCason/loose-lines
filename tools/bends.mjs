// node tools/bends.mjs: how every car goes round the same bend with the same hands, as small drawings for the garage: writes src/ui/bends.js. Run again when src/car/tunes.js or physics.js changes; test/fleet.test.mjs notices if somebody forgets.
import fs from 'node:fs'
import { Car } from '../src/car/physics.js'
import { FLEET, numbersOf, tuneOf } from '../src/car/fleet.js'

const flat = {
    land: () => 0,
    at: (x, z, y, h, o) =>
      Object.assign(o, { y: 0, surf: 'asphalt', grip: 1, drag: 0, on: true, s: z, d: x, w: 400, i: 0, yaw: 0, k: 0, edge: 99, roadY: 0 })
  },
  dt = 1 / 120,
  SPEED = 17, // metres a second at the beginning of the bend
  BEND = 84, // degrees
  TAP = 0.2, // seconds on the handbrake
  AFTER = 0.6, // seconds straight on, once it goes the other way
  EVERY = 0.55, // seconds from one outline of the car to the next
  BIG = 2.6, // a car is drawn that many times as large as it is, or nobody would see which way it points
  SLIDES = 0.21 // radians: from here on it leaves marks
/** Straight on; one tap of the handbrake; full lock and full throttle until it goes the other way; let go. No talent at all, so whatever happens is the car. */
export function round(f) {
  const c = new Car(flat, tuneOf(f)),
    P = []
  c.assist = 0.25
  c.place(0, 0, 0, 0)
  c.vz = SPEED
  for (let i = 0; i < 60; i++) c.step(dt, { steer: 0, throttle: 0.4, brake: 0 })
  c.x = c.z = 0
  for (let t = 0, done = 0; t < 9 && (!done || t < done + AFTER); t += dt) {
    if (!done && Math.abs(Math.atan2(c.vx, c.vz)) * 57.2958 > BEND) done = t
    c.step(dt, { steer: done || t < 0.3 ? 0 : -1, hand: t > 0.3 && t < 0.3 + TAP, throttle: 1, brake: 0, boost: false })
    P.push([c.x, c.z, c.yaw, c.beta])
  }
  return P
}
/** All of them on one scale, side by side they can be compared: 100 wide. */
export function drawings() {
  const all = FLEET.map((f) => ({ f, T: numbersOf(f), P: round(f) })),
    up = ((BEND / 2) * Math.PI) / 180, // it goes in uphill and comes out downhill: that fills a wide picture
    // on the page x runs to the right and y down; the car starts along z, and right is -x
    at = (x, z) => [z * Math.cos(up) - x * Math.sin(up), -(z * Math.sin(up) + x * Math.cos(up))],
    pts = all.flatMap(({ P }) => P.map((p) => at(p[0], p[1]))),
    x0 = Math.min(...pts.map((p) => p[0])),
    x1 = Math.max(...pts.map((p) => p[0])),
    y0 = Math.min(...pts.map((p) => p[1])),
    y1 = Math.max(...pts.map((p) => p[1])),
    m = 6,
    k = (100 - 2 * m) / (x1 - x0),
    high = Math.ceil((y1 - y0) * k + 2 * m),
    n = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.'),
    out = {}
  for (const { f, T, P } of all) {
    const put = (p, ahead, left) => {
        const a = ahead * BIG,
          l = left * BIG,
          q = at(p[0] + Math.sin(p[2]) * a + Math.cos(p[2]) * l, p[1] + Math.cos(p[2]) * a - Math.sin(p[2]) * l)
        return `${n(m + (q[0] - x0) * k)} ${n(m + (q[1] - y0) * k)}`
      },
      marks = ['', ''], // what the rear wheels leave where they roll, and where they slide
      cars = []
    for (const s of [-1, 1])
      for (let j = 0, was = -1; j < P.length; j += 12) {
        const kind = Math.abs(P[j][3]) > SLIDES ? 1 : 0,
          q = put(P[j], -T.zR, s * T.xR * 0.8)
        if (kind !== was) {
          if (was >= 0) marks[was] += 'L' + q
          marks[kind] += 'M' + q
        } else marks[kind] += 'L' + q
        was = kind
      }
    for (let j = 14; j < P.length; j += Math.round(EVERY / dt)) {
      const w = T.xF + 0.16,
        front = T.zF + 0.8,
        back = -T.zR - 0.75
      cars.push(
        'M' +
          [
            [back, -w],
            [T.zF * 0.4, -w],
            [front, -w * 0.62],
            [front, w * 0.62],
            [T.zF * 0.4, w],
            [back, w]
          ]
            .map(([a, l]) => put(P[j], a, l))
            .join('L') +
          'Z'
      )
    }
    out[f.id] = [...marks, cars.join('')]
  }
  return { high, out }
}
export const text = () => {
  const { high, out } = drawings()
  return `// Written by tools/bends.mjs. How every car goes round the same bend with the same hands, 100 by ${high}: what its rear wheels leave where they roll, what they leave where they slide, and the car itself every half second.
export const HIGH = ${high}
export const BENDS = {
${Object.entries(out)
  .map(([id, L]) => `  ${id}: [\n${L.map((d) => `    '${d}'`).join(',\n')}\n  ]`)
  .join(',\n')}
}
`
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const f = new URL('../src/ui/bends.js', import.meta.url)
  fs.writeFileSync(f, text())
  console.log('src/ui/bends.js', (fs.statSync(f).size / 1000).toFixed(1) + ' kB')
}
