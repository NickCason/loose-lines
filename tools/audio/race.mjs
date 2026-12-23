// A whole race without a screen: the game's own physics, bots, rivals, breakable world and score, written down as a tape of everything the sound hears.
//   node tools/audio/race.mjs <map> <seconds> <out.json> [clumsy 0..1] [frames a second to keep, default 60]
// The tape mirrors what src/race/session.js sends to GameAudio, frame by frame at 60 a second.
import { writeFileSync } from 'node:fs'
import { Car } from '../../src/car/physics.js'
import { Ground } from '../../src/car/ground.js'
import { Bot } from '../../src/race/bot.js'
import { Movers } from '../../src/race/movers.js'
import { Score } from '../../src/race/score.js'
import { Solids } from '../../src/race/solids.js'
import { Road } from '../../src/core/road.js'
import { buildMap } from '../../src/kit/world.js'

const [id = 'porto', secs = '150', file = '/tmp/race.json', clumsy = '0.5', keep = '60'] = process.argv.slice(2),
  H = 1 / 120,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  warn = console.warn
console.warn = () => {}
const map = (await import(`../../src/maps/${id}.js`)).default,
  { data } = buildMap(map),
  road = Road.from(data.road),
  ground = new Ground(data, road),
  solids = new Solids(data, null, ground),
  page = { touch() {} },
  movers = new Movers(data, page, solids, map.movers)
console.warn = warn
const GR = [
    [0.93, 0.12, 0.4],
    [0.86, 0.3, -0.5],
    [0.83, 0.8, 0.2],
    [0.8, 0.5, -0.2],
    [0.76, 1, 0.6]
  ],
  cars = [new Car(ground)],
  bots = [new Bot(cars[0], road, { skill: 0.8, loose: 0.9, seed: 3 })],
  score = new Score(),
  start = map.start ?? 20
for (const [i, [skill, loose, line]] of GR.entries()) {
  const c = new Car(ground, { power: 410 })
  c.assist = 0.12
  cars.push(c)
  bots.push(new Bot(c, road, { skill, loose, line, seed: i + 1 }))
}
cars.forEach((c, i) => {
  const k = i ? i - 1 : 5,
    p = road.at(start - 7 - (k >> 1) * 8 - (k % 2) * 3.5, (k % 2 ? -1 : 1) * 2.7, {})
  c.place(p.x, p.y, p.z, p.yaw)
  c.ink = 0
  c.prog = 0
  c.ls = c.s
})
score.ink = 0.35

// Someone who drives like the game wants: throws it in where the road bends enough, then holds the tail in the middle of the gold with small hands and the right foot.
const R0 = {},
  hero = (b, c) => {
    const q = b.step(H),
      v = c.speed,
      k = road.at(c.s + 5 + v * 0.55, 0, R0).k,
      bend = Math.abs(k),
      side = Math.sign(k)
    const far = Math.abs(c.d) / c.roadW
    if (+clumsy < 0 || v < 11 || far > 0.46 || !/asphalt|concrete|cobble|plaza/.test(c.surf)) return q
    if (!c.slide)
      return bend > 0.018 && bend < 0.06 && v > 14 && v < b.want + 7 && c.grounded && far < 0.3 && c.d * side > -c.roadW * 0.22
        ? { ...q, steer: side, throttle: 1, brake: 0, hand: true }
        : q
    const D = Math.sign(c.beta) || side,
      stay = bend > 0.0075 && side === D,
      out = -(c.d * D) / c.roadW,
      e = (stay ? clamp(0.62 - Math.max(0, out - 0.18) * 1.5, 0.25, 0.64) : 0) - c.beta * D,
      swing = (c.yr - c.ay / Math.max(6, v)) * D
    return {
      ...q,
      steer: clamp((stay ? 0.42 : 0) + e * 1.5 - swing * 0.25 + clamp(out - 0.05, -0.3, 0.4) * 0.5, -1, 1) * D,
      throttle: stay ? clamp(1 - Math.max(0, out - 0.12) * 2.4 - Math.max(0, v - b.want - 3) * 0.08, 0.3, 1) : 0.6,
      brake: v > b.want + 9 ? 0.35 : 0,
      hand: stay && e > 0.32 && c.tSlide < 0.6
    }
  }

const S = { fps: 60, map: id, music: map.music || id, state: [], rivals: [], events: [], beta: [] },
  me = cars[0],
  ev = (t, ...a) => S.events.push([+t.toFixed(3), ...a]),
  pan = (x, z) => {
    const dx = x - me.x,
      dz = z - me.z,
      d = Math.hypot(dx, dz) || 1
    return +clamp(-(dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d, -1, 1).toFixed(2)
  }
let still = 0,
  goldIn = false,
  goldWas = 0,
  scrape = 0,
  lap = 1,
  air = 0,
  mult = 1,
  scale = 1,
  slow = 0,
  wait = 0
const people = data.people.map((p) => ({ x: p.x ?? p.path[0][0], z: p.z ?? p.path[0][1], gone: false }))
for (let tick = 0; tick < +secs * 120; tick++) {
  const t = tick * H,
    wild = Math.sin(t * 0.31 + 1) > 1 - 1.3 * +clumsy
  bots[0].line = wild ? 1.5 * Math.sign(Math.sin(t * 0.13)) : 0.1
  for (let i = 0; i < 6; i++) {
    const c = cars[i],
      q = i ? bots[i].step(H) : hero(bots[0], c)
    if (!i) c.ink = score.ink
    c.step(
      H,
      i
        ? q
        : {
            ...q,
            steer: clamp(q.steer + (wild ? 0.55 * Math.sin(t * 1.9) * +clumsy : 0), -1, 1),
            boost: score.ink > 0.6 || (c.boosting > 0.3 && score.ink > 0.15)
          }
    )
    if (i === 0 || (tick + i) % 2 === 0) solids.car(c, t, i)
    let ds = c.s - c.ls
    if (ds > road.length / 2) ds -= road.length
    if (ds < -road.length / 2) ds += road.length
    if (Math.abs(ds) < 30) c.prog += ds
    c.ls = c.s
    if (Math.abs(c.d) > c.roadW * 1.6 + 14 || (c.wet && c.grounded)) {
      const p = road.at(c.s, 0, {})
      c.place(p.x, p.y, p.z, p.yaw)
    }
  }
  still = me.speed < 3 && t > 5 ? still + H : 0
  if (still > 1.2 || Math.abs(me.d) > me.roadW * 0.5 + 9) {
    const p = road.at(me.s + 6, 0, {})
    me.place(p.x, p.y, p.z, p.yaw)
    me.vx = Math.sin(p.yaw) * 14
    me.vz = Math.cos(p.yaw) * 14
    still = 0
  } // the player presses R
  for (let j = 1; j < 6; j++) {
    const h = Solids.pair(me, cars[j])
    if (h > 1.5) ev(t, 'hit', 'car', +clamp(h / 12).toFixed(2), 0)
  }
  if (tick % 2 === 0) {
    solids.bodiesStep(H * 2)
    movers.step(t, cars)
  }
  if (me.boosting > 0.3) score.ink = Math.max(0, score.ink - H * 0.36)
  score.tick(H, me, me.grounded)
  if (score.mult !== mult) {
    if (score.mult > mult) ev(t, 'word', score.mult)
    mult = score.mult
  }
  const g = score.gold
  if (score.inGold && !goldIn) ev(t, 'gold', true)
  else if (!score.inGold && goldIn) ev(t, 'gold', false)
  goldIn = score.inGold
  if (g > 0 && Math.floor(g) > Math.floor(goldWas)) ev(t, 'gold', true, Math.floor(g))
  goldWas = g
  if (!me.grounded) air += H
  else {
    if (air > 0.42) score.add(air * 160, 1)
    air = 0
  }
  if (me.landed) ev(t, 'land', +me.landed.toFixed(2))
  if (me.shifted) ev(t, 'shift', me.gear)
  if (me.kicked) ev(t, 'skid', me.surf)
  if (Math.floor(me.prog / road.length) + 1 > lap) {
    lap++
    ev(t, 'ui', 'lap')
  }
  for (const e of solids.events) {
    const vol = clamp(1.15 - Math.hypot(e.x - me.x, e.z - me.z) / 60)
    if (e.type === 'break') {
      if (vol > 0) ev(t + (e.fall || 0), 'hit', e.kind, +(clamp(0.25 + e.size * 0.16) * vol).toFixed(3), pan(e.x, e.z))
      if (e.by === 0) {
        score.add(e.score * 0.5, 0.05, 0.008)
        if (e.kind === 'stone' && me.speed > 12 && wait <= 0) {
          slow = 0.42
          wait = 5
        }
      }
    } else if (e.type === 'toss') ev(t, 'hit', e.kind, +(0.5 * vol).toFixed(3), pan(e.x, e.z))
    else if (e.type === 'knock') {
      if (vol > 0.2) ev(t, 'hit', e.kind, +(e.strength * 0.5 * vol).toFixed(3), pan(e.x, e.z))
    } else if (e.type === 'bump' && e.by === 0) {
      ev(t, 'hit', e.kind, +clamp(0.3 + e.strength).toFixed(3), pan(e.x, e.z))
      if (e.strength > 0.55) score.smudge()
    } else if (e.type === 'scrape' && e.by === 0) scrape = 1
  }
  solids.events.length = 0
  for (const e of movers.events)
    if (e.type === 'trigger') {
      if (e.sound) ev(t, 'hit', e.sound, 0.75, pan(e.x, e.z))
    } else if (e.by === 0) ev(t, 'hit', e.kind, +clamp(0.3 + e.strength).toFixed(3), pan(e.x, e.z))
  movers.events.length = 0
  for (const p of people)
    if (!p.gone && Math.hypot(p.x - me.x, p.z - me.z) < 1.7) {
      p.gone = true
      ev(t, 'hit', 'person', +clamp(0.5 + me.speed / 60).toFixed(2), pan(p.x, p.z))
      score.add(25, 0.15)
    }
  if (tick % 2) continue
  slow -= H * 2
  wait -= H * 2
  const want = slow > 0 ? 0.32 : 1
  scale += (want - scale) * (1 - Math.exp(-(want < scale ? 30 : 7) * H * 2))
  scrape = Math.max(0, scrape - H * 16)
  const c = me,
    n3 = (x) => +x.toFixed(3)
  S.state.push([
    n3(c.rpm),
    n3(c.throttle),
    n3(c.throttle ? 1 - 0.3 * c.rpm : -c.rpm),
    c.gear,
    +c.speed.toFixed(1),
    n3(c.grounded ? clamp(Math.abs(c.beta) * 1.3 * (c.slide || 0) + c.spin * 0.4) : 0),
    n3(c.slide && c.grounded ? score.angle : 0),
    c.grounded ? 1 : 0,
    c.surf,
    n3(c.boosting),
    n3(scrape),
    n3(scale),
    n3(clamp(0.25 + score.mult * 0.09 + c.speed / 160 + (lap >= 3 ? 0.2 : 0))),
    score.mult,
    n3(c.grounded ? clamp(Math.abs(Math.atan2(c.lat - 1.28 * c.yr, Math.max(Math.abs(c.fwd), 4.5))) / 0.185, 0, 1.5) : 0)
  ])
  S.beta.push(n3(Math.abs(c.beta)))
  if (tick % 4 === 0)
    S.rivals.push(
      cars.slice(1).map((k) => {
        const dx = k.x - c.x,
          dz = k.z - c.z,
          d = Math.hypot(dx, dz) || 1
        return [+d.toFixed(1), +(-((k.vx - c.vx) * dx + (k.vz - c.vz) * dz) / d).toFixed(1), n3(k.rpm), pan(k.x, k.z)]
      })
    )
}
S.events.sort((a, b) => a[0] - b[0])
S.secs = S.state.length / 60
{
  const n = 60 / +keep,
    O =
      n === 1
        ? S
        : {
            ...S,
            fps: +keep,
            beta: [],
            state: S.state.filter((_, i) => i % n === 0).map((r) => r.map((x) => (typeof x === 'number' ? +x.toFixed(2) : x))),
            rivals: S.rivals.filter((_, i) => i % n === 0)
          }
  writeFileSync(file, JSON.stringify(O))
}
const n = (k) => S.events.filter((e) => e[1] === k).length,
  frac = (f) => ((S.state.filter(f).length / S.state.length) * 100).toFixed(0) + '%',
  kinds = {}
for (const e of S.events) if (e[1] === 'hit') kinds[e[2]] = (kinds[e[2]] || 0) + 1
const holds = S.events.filter((e) => e[1] === 'gold' && e[2] && e[3]).map((e) => e[3]),
  topHold = Math.max(0, ...holds)
console.log(
  `${id}: longest gold ${topHold} s, ${S.secs.toFixed(0)} s, ${lap - 1} laps, sliding ${frac((s) => s[6] > 0)}, slip>0.05 ${frac((s) => s[5] > 0.05)}, full throttle ${frac((s) => s[1] > 0.9)}, off ${frac((s) => s[1] < 0.05)}, boost ${frac((s) => s[9] > 0.3)}, rpm median ${S.state.map((s) => s[0]).sort((a, b) => a - b)[S.state.length >> 1]}, shifts ${n('shift')}, gold ${n('gold')}, words ${n('word')}, x5+ ${frac((s) => s[13] >= 5)}, hits`,
  JSON.stringify(kinds)
)
