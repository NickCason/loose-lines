// A whole race without a screen: the real session, with rivals, giant, tools, weather and a crowd, and an ear that writes down everything the sound is told.
//   node tools/audio/race.mjs <sheet> <out.json> [--laps 3] [--secs 600] [--mood night] [--wheel bot|hooligan] [--keep 60: frames a second to keep] [--only last: the tape begins with the last lap]
// The tape is for play_race.mjs, which plays it through the real GameAudio, and for the listening page.
// The laps of the listening page: --only last --keep 10, into tools/audio/lap-<sheet>.json.
// It is one race as somebody quite good drives it. --wheel hooligan aims for whatever breaks, every eleven seconds.
import { writeFileSync } from 'node:fs'
import { blind, drive, hooligan } from '../../test/headless.mjs'
import { buildMap } from '../../src/kit/world.js'
import { loadMap } from '../../src/maps/index.js'
import { Session } from '../../src/race/session.js'

const [id = 'porto', file = '/tmp/race.json', ...rest] = process.argv.slice(2),
  opt = (k, d) => {
    const i = rest.indexOf('--' + k)
    return i < 0 ? d : rest[i + 1]
  },
  keep = +opt('keep', 60),
  mood = opt('mood', null)
const r3 = (x) => +(+x || 0).toFixed(3),
  T = { fps: keep, map: id, mood, state: [], rivals: [], events: [], kinds: {} }
let frame = -1, // since GO, sixty a second: what the sound hears is real time, slow motion or not
  level = 0,
  near = []
const now = () => frame / 60,
  note = (...a) => frame >= 0 && T.events.push([+now().toFixed(3), ...a])
// Things that fall make their noise a moment later, by a timer. Here a second is not a second: so the timers run on the clock of the race
const later = []
globalThis.setTimeout = (f, ms = 0) => later.push([now() + ms / 1000, f])
const goes = {},
  ear = {
    update(dt, q) {
      if (frame < 0 || frame % (60 / keep)) return
      T.state.push([
        r3(q.rpm),
        r3(q.throttle),
        r3(q.load),
        q.gear,
        +(q.speed || 0).toFixed(1),
        r3(q.slip),
        r3(q.drift),
        q.ground ? 1 : 0,
        q.surface,
        r3(q.boost),
        r3(q.scrape),
        r3(q.timeScale),
        r3(level),
        q.chain ?? 1,
        r3(q.edge)
      ])
      if (frame % (120 / keep) === 0) T.rivals.push(near)
    },
    rivals(list) {
      near = list.filter((r) => r.dist < 40).map((r) => [r3(r.dist), r3(r.rel), r3(r.rpm), r3(r.pan)])
    },
    setIntensity(x) {
      level = x
    },
    // loops are asked for in every frame; five times a second is enough for the tape
    loop(kind, x) {
      if (frame >= 0 && (goes[kind] ?? -1) <= now() - 0.2) {
        goes[kind] = now()
        note('loop', kind, r3(x))
      }
    },
    hit: (kind, strength = 0.5, pan = 0) => note('hit', kind, r3(strength), r3(pan)),
    beat: () => ({ beat: Math.floor(now() * 2), bar: Math.floor(now() / 2), phase: (now() * 2) % 1, bpm: 120, live: true })
  }
for (const k of ['shift', 'skid', 'land', 'horn', 'gold', 'word', 'ui', 'backfire'])
  ear[k] = (...a) => note(k, ...a.map((x) => (typeof x === 'number' ? r3(x) : x)))

const warn = console.warn
console.warn = () => {}
const map = await loadMap(id, mood),
  { data } = buildMap(map)
data.waterY = map.water?.y
const S = new Session(blind(), map, data, {
  quality: 1,
  mode: 'race',
  laps: +opt('laps', 3),
  rivals: 5,
  weather: map.mood && (await import('../../src/weather/index.js')).Weather,
  audio: ear,
  // the interface makes noises of its own: these are the ones it makes during a race
  emit: (e, d) => {
    if (e === 'count') note('ui', d ? 'count' : 'go')
    if (e === 'bank' && d.v >= 120) note('ui', d.v >= 800 ? 'bank' : 'tick')
    if (e === 'lap') note('ui', 'lap')
    if (e === 'smudge') note('ui', 'deny')
    if (e === 'nib') note('hit', 'nib', 0.8, 0)
  }
})
console.warn = warn
S.hero._stand()
S.skip = true
S.page.setSize(1280, 720, 1280, 720)
T.music = map.music || id
T.underfoot = map.underfoot
const wheel =
  opt('wheel', 'bot') === 'hooligan'
    ? hooligan(S)
    : (dt) => ({ ...S.bots[0].step(dt), boost: S.score.ink > 0.6, tool: S.tools?.held && frame % 90 === 0 })
drive(S, +opt('secs', 600), wheel, {
  stop: () => S.phase === 'finish' && S.phaseT > 6,
  each: () => {
    if (S.phase !== 'intro' && S.phase !== 'grid' && (opt('only') !== 'last' || S.lap >= S.laps)) frame++
    for (let i = later.length - 1; i >= 0; i--) if (now() >= later[i][0]) later.splice(i, 1)[0][1]()
  }
})
T.secs = +now().toFixed(2)
for (const [, f, k] of T.events) if (f === 'hit') T.kinds[k] = (T.kinds[k] || 0) + 1
writeFileSync(file, JSON.stringify(T))
console.log(`${id}${mood ? ' by ' + mood : ''}: ${T.secs} s, lap ${S.lap} of ${S.laps}, ${T.events.length} events, ${S.score.total} points`)
process.exit(0)
