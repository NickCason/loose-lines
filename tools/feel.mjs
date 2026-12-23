// node tools/feel.mjs [map ...] [--car physics.js] [--bot bot.js] [--ground ground.js] [--laps 2] [--short] : speed and brakes on a flat field, then bots of every temper lapping real maps, walls and all. Give it older files to compare before and after.
import { pathToFileURL } from 'node:url'
import { Road } from '../src/core/road.js'
import { buildMap } from '../src/kit/world.js'
import { Solids } from '../src/race/solids.js'
const A = process.argv.slice(2),
  opt = (k, d) => {
    const i = A.indexOf('--' + k)
    return i < 0 ? d : A.splice(i, 2)[1]
  },
  flag = (k) => {
    const i = A.indexOf('--' + k)
    if (i >= 0) A.splice(i, 1)
    return i >= 0
  },
  from = async (p, own) => import(p ? pathToFileURL(p).href : own)
const { Car } = await from(opt('car'), '../src/car/physics.js'),
  { Bot } = await from(opt('bot'), '../src/race/bot.js'),
  { Ground } = await from(opt('ground'), '../src/car/ground.js'),
  LAPS = +opt('laps', 2),
  short = flag('short'),
  dt = 1 / 120,
  D = 180 / Math.PI
const flat = {
  land: () => 0,
  at(x, z, y, h, o) {
    return Object.assign(o, {
      y: 0,
      surf: 'asphalt',
      grip: 1,
      drag: 0,
      on: true,
      s: z,
      d: x,
      w: 400,
      i: 0,
      yaw: 0,
      k: 0,
      edge: 99,
      roadY: 0
    })
  }
}
{
  const c = new Car(flat)
  c.place(0, 0, 0, 0)
  let t = 0
  const a = {}
  while (t < 25) {
    c.step(dt, { steer: 0, throttle: 1, brake: 0 })
    t += dt
    for (const k of [60, 100, 160, 200]) if (c.speed * 3.6 > k && !a[k]) a[k] = t.toFixed(2)
  }
  console.log('0 to', JSON.stringify(a), 'top', (c.speed * 3.6).toFixed(0))
  const v0 = c.speed
  let x = 0
  while (c.speed > 0.5) {
    c.step(dt, { steer: 0, throttle: 0, brake: 1 })
    x += c.speed * dt
  }
  console.log('stops from', (v0 * 3.6).toFixed(0), 'in', x.toFixed(0), 'm')
}
const TEMPERS = short
  ? [
      [0.8, 0.5],
      [0.93, 0.12],
      [0.78, 0.75]
    ]
  : [
      [0.76, 1],
      [0.8, 0.5],
      [0.83, 0.8],
      [0.86, 0.3],
      [0.93, 0.12],
      [1, 0],
      [1, 1]
    ]
for (const id of A) {
  const map = (await import(`../src/maps/${id}.js`)).default
  let all = 0,
    n = 0
  for (const [skill, loose] of TEMPERS) {
    const { data } = buildMap(map),
      R = Road.from(data.road),
      G = new Ground(data, R),
      S = new Solids(data, null, G),
      q = new Car(G, { power: 410 }),
      b = new Bot(q, R, { skill, loose }),
      p = R.at(map.start || 10, 0)
    q.assist = 0.12
    q.place(p.x, p.y, p.z, p.yaw)
    let t = 0,
      off = 0,
      sl = 0,
      air = 0,
      vmax = 0,
      laps = 0,
      last = q.s,
      tl = 0,
      spins = 0,
      spun = false,
      hits = 0,
      stuck = 0,
      deep = 0,
      gold = 0
    const times = []
    while (t < 60 * LAPS + 60 && laps < LAPS) {
      q.step(dt, b.step(dt))
      S.car(q, t, 1)
      for (const e of S.events) if (e.type === 'bump') hits++
      S.events.length = 0
      t += dt
      tl += dt
      const g = Math.abs(q.beta) * D
      if (Math.abs(q.d) > q.roadW / 2 + 0.5) off += dt
      if (q.slide) {
        sl += dt
        deep = Math.max(deep, g < 85 ? g : 0)
      }
      if (g > 26 && g < 46) gold += dt
      if (!q.grounded) air += dt
      if (q.speed < 2 && t > 3) stuck += dt
      if (g > 100 && !spun) {
        spins++
        spun = true
      }
      if (g < 30) spun = false
      vmax = Math.max(vmax, q.speed)
      if (q.s < last - R.length / 2) {
        laps++
        times.push(tl.toFixed(1))
        tl = 0
      }
      if (q.s > last + R.length / 2) laps--
      last = q.s
    }
    const sum = times.reduce((a, b) => a + +b, 0)
    all += sum
    n += times.length
    console.log(
      id.padEnd(5),
      `skill ${String(skill).padEnd(4)} loose ${String(loose).padEnd(4)}: laps ${times.join(' ') || 'NONE'} s, off road ${((off / t) * 100).toFixed(0)} %, sliding ${((sl / t) * 100).toFixed(0)} % (in the gold ${((gold / t) * 100).toFixed(0)} %, deepest ${deep.toFixed(0)}), air ${air.toFixed(1)} s, spins ${spins}, walls ${hits}, standing ${stuck.toFixed(1)} s, top ${(vmax * 3.6).toFixed(0)}, average ${(((R.length * times.length) / Math.max(1, sum)) * 3.6).toFixed(0)} km/h`
    )
  }
  console.log(id, 'mean lap', (all / Math.max(1, n)).toFixed(1), 's')
}
