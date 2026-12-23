// node tools/nibs.mjs [maps...]: can a real car reach every gold nib? Drives at each one from 24 sides at two speeds, and past the ones over the road at four.
import { buildMap } from '../src/kit/world.js'
import { Road } from '../src/core/road.js'
import { Ground } from '../src/car/ground.js'
import { Car } from '../src/car/physics.js'
import { Solids } from '../src/race/solids.js'
import { Bot } from '../src/race/bot.js'

const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['porto', 'sumi', 'works']
let bad = 0
for (const id of ids) {
  const map = (await import(`../src/maps/${id}.js`)).default,
    { data } = buildMap(map),
    road = Road.from(data.road),
    ground = new Ground(data, road)
  // the same box as Session uses to pick one up
  const got = (n, c) => Math.abs(n.x - c.x) <= 3 && Math.abs(n.z - c.z) <= 3 && Math.abs(n.y - c.y - 0.6) <= 2.6
  const drive = (n, start, v0, bot, secs) => {
    const solids = new Solids({ ...data, tex: data.tex.slice(), solids: data.solids.slice() }, null, ground),
      c = new Car(ground),
      b = bot && new Bot(c, road, { skill: 1, loose: 0 })
    c.place(...start)
    c.vx = Math.sin(start[3]) * v0
    c.vz = Math.cos(start[3]) * v0
    for (let i = 0, t = 10; i < 120 * secs; i++, t += 1 / 120) {
      c.step(1 / 120, b ? { ...b.step(1 / 120), throttle: 1, brake: 0 } : { steer: 0, throttle: 1, brake: 0 })
      solids.car(c, t)
      if (got(n, c)) return true
    }
    return false
  }
  for (const [k, n] of data.nibs.entries()) {
    const q = { ...road.nearest(n.x, n.z) },
      sides = [],
      fast = []
    for (let a = 0; a < 24; a++)
      for (const v0 of [14, 26]) {
        const yaw = (a / 24) * Math.PI * 2,
          x = n.x - Math.sin(yaw) * 26,
          z = n.z - Math.cos(yaw) * 26
        if (drive(n, [x, ground.at(x, z, 99, 0.5, {}).y, z, yaw], v0, false, 3)) sides.push(a * 15 + '°')
      }
    if (Math.abs(q.d) < q.w / 2)
      for (const v0 of [20, 30, 38, 45]) {
        const p = road.at((q.s - 75 + road.length) % road.length, 0, {})
        if (drive(n, [p.x, p.y, p.z, p.yaw], v0, true, 8)) fast.push(v0 * 3.6)
      }
    const ok = sides.length + fast.length > 0
    if (!ok) bad++
    console.log(
      `${ok ? 'ok  ' : 'FAIL'} ${id} ${k + 1}  ${Math.round(q.s)} m along, ${q.d.toFixed(0)} m to the side: straight at it from ${sides.length} of 48${fast.length ? `; along the road at ${fast.map(Math.round).join(', ')} km/h` : ''}`
    )
  }
}
process.exit(bad ? 1 : 0)
