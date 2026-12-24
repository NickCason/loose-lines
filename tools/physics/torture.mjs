// node tools/physics/torture.mjs [--car physics.js] : try to break the car. Slammed steering, every pedal at once, reversing, spinning, steps, slopes, grass, and hundreds of blind drives into the walls of real maps.
// Then the same for the rest of the fleet, and hundreds of drives with ramps popping up under the wheels, paper wings, rain, snow and small children.
// It complains about anything that is not a number, not possible (flung away, thrown up, a body that jumps in the picture) or not fair (a car that never comes to rest, or cannot get away).
import { pathToFileURL } from 'node:url'
import { Road } from '../../src/core/road.js'
import { rng } from '../../src/core/math.js'
import { buildMap } from '../../src/kit/world.js'
import { Ground } from '../../src/car/ground.js'
import { Solids } from '../../src/race/solids.js'
import { Ramps } from '../../src/race/ramps.js'
import { TUNES } from '../../src/car/tunes.js'
const ci = process.argv.indexOf('--car'),
  { Car } = await import(ci > 0 ? pathToFileURL(process.argv[ci + 1]).href : '../../src/car/physics.js'),
  dt = 1 / 120,
  D = 57.2958,
  r = rng(9)
let bad = 0
const land = (h, o2 = {}) => ({
    land: h,
    at: (x, z, y, hint, o) => {
      o.y = h(x, z)
      o.surf = 'asphalt'
      o.kind = 0
      o.grip = 1
      o.drag = 0
      o.on = true
      o.s = z
      o.d = x
      o.w = 400
      o.i = 0
      o.yaw = 0
      o.k = 0
      o.edge = -99
      o.roadY = 0
      for (const k in o2) o[k] = typeof o2[k] === 'function' ? o2[k](x, z) : o2[k]
      return o
    }
  }),
  flat = land(() => 0)
/** Drive for sec seconds; returns the extremes. yo: the height at which the body is drawn. */
function watch(c, sec, f, each, lost) {
  const m = { v: 0, yr: 0, vy: 0, pop: 0, load: 0, ang: 0, up: -99, nan: '' }
  let was = c.y + c.heave,
    wv = c.vy
  for (let i = 0; i < sec * 120; i++) {
    const q = { steer: 0, throttle: 0, brake: 0, hand: false, boost: false, ...f(i * dt, c, i) }
    c.step(dt, q)
    each?.(c, i)
    if (lost?.(c)) break
    if (!m.nan)
      for (const k of Car.FIELDS)
        if (!Number.isFinite(c[k])) {
          m.nan = k
          break
        }
    const yo = c.y + c.heave
    m.v = Math.max(m.v, c.speed)
    m.yr = Math.max(m.yr, Math.abs(c.yr))
    m.vy = Math.max(m.vy, c.vy)
    m.pop = Math.max(m.pop, Math.abs(yo - was - ((wv + c.vy) / 2) * dt))
    m.ang = Math.max(m.ang, Math.abs(c.beta * D))
    m.up = Math.max(m.up, yo)
    was = yo
    wv = c.vy
    if (c.nFL !== undefined) m.load = Math.max(m.load, c.nFL, c.nFR, c.nRL, c.nRR)
  }
  return m
}
let quiet = false // only complaints
const say = (name, m, lim = {}) => {
  const L = { v: 75, yr: 7, vy: 15, pop: 0.09, ...lim },
    w = []
  if (m.nan) w.push('NOT A NUMBER: ' + m.nan)
  for (const k in L) if (m[k] > L[k]) w.push(`${k} ${m[k].toFixed(2)} > ${L[k]}`)
  if (w.length) bad++
  else if (quiet) return
  console.log(
    `${w.length ? 'BAD ' : 'ok  '} ${name.padEnd(58)} fastest ${(m.v * 3.6).toFixed(0)} km/h, turns ${(m.yr * D).toFixed(0)}/s, angle ${m.ang.toFixed(0)}, load ${m.load.toFixed(1)}, pop ${(m.pop * 100).toFixed(1)} cm ${w.join('; ')}`
  )
}
let tune = {}
const on = (g, v, yaw = 0, help = 0.25, x = 0, z = 0) => {
  const c = new Car(g, tune)
  c.assist = help
  c.ink = 1
  c.place(x, g.land(x, z), z, yaw)
  c.vx = Math.sin(yaw) * v
  c.vz = Math.cos(yaw) * v
  return c
}
/** On the flat, on slopes, over steps and potholes. */
function basics() {
  for (const v of [8, 20, 35, 50])
    for (const T of [0.08, 0.25, 0.7])
      say(
        `slammed left and right every ${T} s at ${(v * 3.6).toFixed(0)} km/h`,
        watch(on(flat, v), 8, (t) => ({ steer: Math.floor(t / T) % 2 ? 1 : -1, throttle: 1, hand: Math.floor(t / 0.9) % 3 === 0 }))
      )
  for (const v of [0, 15, 40])
    say(
      `everything at once from ${(v * 3.6).toFixed(0)} km/h`,
      watch(on(flat, v), 10, () => ({ steer: 1, throttle: 1, brake: 1, hand: true, boost: true }))
    )
  {
    const c = on(flat, 0),
      m = watch(c, 6, (t) => ({ brake: 1, steer: t > 2 ? Math.sin(t * 3) : 0 }))
    say('reverse and steer', m, { v: 12 })
    if (c.fwd > -4) {
      bad++
      console.log('BAD  it does not reverse', c.fwd)
    }
    say(
      'and forward again',
      watch(c, 5, () => ({ throttle: 1, steer: 0.2 }))
    )
    if (c.fwd < 25) {
      bad++
      console.log('BAD  it does not get away again')
    }
  }
  for (const w of [6, -12, 25]) {
    const c = on(flat, 25)
    c.yr = w
    say(
      `spun by a knock of ${w} rad/s`,
      watch(c, 6, (t) => ({ throttle: t > 2 ? 1 : 0, brake: t < 1 ? 1 : 0 })),
      { yr: 26 }
    )
    if (Math.abs(c.yr) > 0.3 || c.speed < 8) {
      bad++
      console.log('BAD  it does not settle', c.yr, c.speed)
    }
  }
  {
    const c = on(flat, 40)
    watch(c, 12, () => ({ brake: 0 }))
    const c2 = on(flat, 30)
    watch(c2, 3, () => ({ brake: 1 }))
    const m = watch(on(flat, 0), 20, () => ({}))
    say('left alone, standing', m, { v: 0.05 })
  }
  for (const [n, g] of [
    ['asphalt', land((x, z) => Math.max(0, z) * 0.3)],
    ['grass', land((x, z) => Math.max(0, z) * 0.3, { surf: 'grass', grip: 0.66, drag: 2 })]
  ]) {
    const c = on(g, 0, 0, 0.25, 0, 20)
    say(
      `up a 30 % slope from standstill, ${n}`,
      watch(c, 6, () => ({ throttle: 1 }))
    )
    if (c.z < 35) {
      bad++
      console.log('BAD  it does not climb: ' + (c.z - 20).toFixed(1) + ' m in 6 s')
    }
    say(
      `   across it, turning, ${n}`,
      watch(on(g, 18, 1.57, 0.25, 0, 60), 5, (t) => ({ throttle: 1, steer: Math.sin(t * 2) }))
    )
    const d = on(g, 25, Math.PI, 0.25, 0, 200)
    let stop = 99
    say(
      `   down it on the brakes, ${n}`,
      watch(
        d,
        4,
        () => ({ brake: stop < 99 ? 0 : 1, throttle: 0, hand: stop < 99 }),
        (q, i) => {
          if (q.fwd < 0.5) stop = Math.min(stop, i / 120)
        }
      )
    )
    if (stop > 3.5) {
      bad++
      console.log('BAD  it does not stop')
    }
  }
  for (const [n, h] of [
    ['a step up of 15 cm', 0.15],
    ['a step up of 40 cm', 0.4],
    ['a drop of 1 m', -1],
    ['a drop of 5 m', -5]
  ])
    for (const v of [6, 30])
      say(
        `${n} at ${(v * 3.6).toFixed(0)} km/h, half sideways`,
        watch(
          on(
            land((x, z) => (z > 20 ? h : 0)),
            v,
            0.5
          ),
          5,
          () => ({ throttle: 0.5, steer: 0.2 })
        ),
        { pop: 0.2 }
      )
  say(
    'washboard, 8 cm every 2 m',
    watch(
      on(
        land((x, z) => 0.04 * Math.sin(z * 3.14)),
        30
      ),
      6,
      (t) => ({ throttle: 1, steer: Math.sin(t) })
    )
  )
  say(
    'potholes everywhere',
    watch(
      on(
        land((x, z) => (Math.sin(x * 2.1) * Math.sin(z * 1.7) > 0.6 ? -0.12 : 0)),
        25
      ),
      6,
      (t) => ({ throttle: 1, steer: Math.sin(t * 2), hand: t % 2 < 0.4 })
    ),
    { pop: 0.16 }
  )
  {
    const g = land(() => 0, { grip: (x) => (x > 0 ? 0.66 : 1), drag: (x) => (x > 0 ? 2 : 0) }),
      c = on(g, 35, 0, 0)
    say(
      'left wheels in the grass, hands off',
      watch(c, 2.5, () => ({ throttle: 1 }))
    )
    if (Math.abs(c.beta * D) > 12) {
      bad++
      console.log('BAD  the grass spins it', c.beta * D)
    }
    console.log(`       pulled ${c.x.toFixed(1)} m toward the grass in 2.5 s`)
  }
}
basics()
for (const id of ['porto', 'sumi', 'works']) {
  const map = (await import(`../../src/maps/${id}.js`)).default
  const { data } = buildMap(map),
    R = Road.from(data.road),
    G = new Ground(data, R),
    S = new Solids(data, null, G),
    lost = (q) =>
      q.wet || Math.abs(q.d) > q.roadW * 1.6 + 14 || q.y < G.land(q.x, q.z) - 6 /* there the session puts a car back on the road */,
    top = { v: 0, yr: 0, vy: 0, pop: 0, load: 0, ang: 0, up: 0, nan: '' }
  let hits = 0,
    below = 0,
    t = 0
  for (let k = 0; k < 160; k++) {
    const s = r() * R.length,
      p = R.at(s, r.norm() * 5, {}),
      c = new Car(G),
      yaw = p.yaw + r.norm() * 1.6,
      v = r.range(5, 45)
    c.assist = 0.25
    c.ink = 1
    c.place(p.x, p.y, p.z, yaw)
    c.vx = Math.sin(yaw) * v
    c.vz = Math.cos(yaw) * v
    const st = r.norm() * 0.7,
      m = watch(
        c,
        5,
        (q) => ({
          steer: Math.max(-1, Math.min(1, st + Math.sin(q * 4 + k) * 0.5)),
          throttle: q % 1.7 < 1.4 ? 1 : 0,
          brake: q % 1.7 < 1.4 ? 0 : 1,
          hand: q % 2.3 < 0.4,
          boost: k % 3 === 0
        }),
        (q) => {
          S.car(q, (t += dt), 0)
          for (const e of S.events) if (e.type === 'bump') hits++
          S.events.length = 0
          if (q.y < G.land(q.x, q.z) - 0.5 && !q.c.on && !G.bridge[q.hint]) below++
        },
        lost
      )
    for (const z in top)
      if (z === 'nan') top.nan ||= m.nan
      else top[z] = Math.max(top[z], z === 'up' ? 0 : m[z])
    if (k % 20 === 19) S.reset()
  }
  say(`${id}: 160 blind drives, ${hits} walls hit`, top, { v: 90, yr: 12, vy: 22, pop: 0.45 })
  if (below > 400) {
    bad++
    console.log('BAD  its middle is in the ground (beached on a ridge is fine, for a while)', below, 'steps')
  }
}
quiet = true
for (const id of Object.keys(TUNES).slice(1)) {
  const was = bad
  tune = TUNES[id]
  basics()
  console.log(`${bad > was ? 'BAD ' : 'ok  '} ${id}: the same on the flat, on slopes, over steps and potholes`)
}
quiet = false
for (const id of ['porto', 'sumi', 'works', 'fridge']) {
  const map = (await import(`../../src/maps/${id}.js`)).default,
    { data } = buildMap(map),
    R = Road.from(data.road),
    G = new Ground(data, R),
    S = new Solids(data, null, G),
    ramps = new Ramps(G),
    top = { v: 0, yr: 0, vy: 0, pop: 0, load: 0, ang: 0, up: 0, nan: '' },
    cars = Object.keys(TUNES)
  let t = 0,
    ups = 0,
    flights = 0,
    hung = 0
  for (let k = 0; k < 160; k++) {
    const p = R.at(r() * R.length, r.norm() * 4, {}),
      c = new Car(G, TUNES[cars[k % cars.length]]),
      yaw = p.yaw + r.norm() * (k % 3 ? 0.4 : 1.6),
      v = r.range(0, 45)
    G.wet = k % 4 === 1 ? r() : 0
    G.snow = k % 4 === 2 ? r() : 0
    c.assist = [0, 0.25, 0.7][k % 3]
    c.nanny = k % 5 === 0 ? 1 : 0
    c.ink = 1
    ramps.reset(t)
    c.place(p.x, p.y, p.z, yaw)
    c.vx = Math.sin(yaw) * v
    c.vz = Math.cos(yaw) * v
    const m = watch(
      c,
      6,
      (q) => ({ steer: Math.sin(q * 3 + k), throttle: q % 1.7 < 1.4 ? 1 : 0, brake: q % 1.7 < 1.4 ? 0 : 1, hand: q % 2.3 < 0.6 }),
      (q, i) => {
        t += dt
        S.car(q, t, 0)
        S.events.length = 0
        ramps.step(t, [q])
        if (i % 80 === 20) {
          // ahead, under, beside, any way round, any size
          const far = r.range(-2, 22),
            a = r() < 0.6 ? q.yaw + r.norm() * 0.3 : r() * 6.3
          ramps.add({
            x: q.x + Math.sin(q.yaw) * far + r.norm() * 3,
            z: q.z + Math.cos(q.yaw) * far + r.norm() * 3,
            yaw: a,
            len: r.range(3, 10),
            w: r.range(2.5, 8),
            rise: r.range(0.4, 2.6),
            life: r.range(0.3, 4),
            look: r() < 0.5 ? 'pencil' : 'none'
          })
          ups++
        }
        if (!q.wings && r() < 0.0015) {
          q.glide(r.range(0.5, 5))
          flights++
        }
        if (q.wings < -9) hung++
      },
      (q) => !q.wings && (q.wet || Math.abs(q.d) > q.roadW * 1.6 + 14 || q.y < G.land(q.x, q.z) - 6)
    )
    for (const z in top)
      if (z === 'nan') top.nan ||= m.nan
      else top[z] = Math.max(top[z], z === 'up' ? 0 : m[z])
    if (k % 20 === 19) S.reset()
  }
  say(`${id}: 160 drives, ${ups} ramps, ${flights} flights, all weathers`, top, { v: 95, yr: 14, vy: 24, pop: 0.6 })
  if (hung) {
    bad++
    console.log('BAD  a plane that does not come down', hung, 'steps')
  }
}
console.log(bad ? `${bad} complaints` : 'nothing broke')
process.exitCode = bad ? 1 : 0
