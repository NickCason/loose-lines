// Sound and music for Loose Lines. Every noise is synthesised by this folder; the music is in public/audio. See docs/SOUND.md.
//
//   const a = new GameAudio(); await a.unlock()      from the first tap or key
//   a.update(dt, state)                              every frame
//
// state, beyond the brief: rpm 0 is idle, 1 the limiter. timeScale 0 silences the car (pause). Optional, and worth sending:
//   edge   how near the rear tyres are to their best grip: 1 is there, above it they slide. This is what makes the groan come before the slide
//   chain  the multiplier, 1 to 99. From 5 up the music's third layer comes in; without it the calls to word() are used
//
// Two players on one screen have two cars:
//   a.second(dt, state, pan)       every frame, after update(); null when there is only one again. The first car moves over to the other side
//   shift, skid, land, horn, backfire and gold take, as their last argument, who it was: 0 or 1
//
// And for everything else in the world:
//   a.hit(kind, strength, pan)     something happened
//   a.loop('rain', how much)       something goes on: call it every frame while it does. rain hiss wind drip crickets glitter glide snow
//   a.horn()                       the car's horn; pressed again and again it plays the tune
//   a.beat()                       what the music is doing: { beat, bar, phase, bpm, live }
//   a.music(id)                    the piece of a sheet or of a style; any name will do
//
// It should be good company for an hour. Over a whole race at the default volumes the music leads (about -23 LUFS), the car sits some
// 5 dB under it (closer in a slide, further back on a straight), and only a big smash steps in front, for a moment.
import { bake, NAMES, pack, rateOf, variants } from './foley.js'
import { SimpleCar } from './fallback.js'
import { file } from '../core/file.js'

const SURFACES = { asphalt: 0, cobble: 1, grass: 2, wood: 3, gravel: 4, water: 5, concrete: 6, sand: 7 }
// Gains, worked out so that each sound's loudest tenth of a second lands where it should against music at -23 and the car near -28 LUFS:
// clicks -26, small things -27, big ones -20
const UI = {
  tick: 0.26,
  select: 0.34,
  back: 0.3,
  page: 0.13,
  stamp: 0.35,
  cap: 0.3,
  undo: 0.17,
  count: 0.32,
  go: 0.3,
  lap: 0.18,
  star: 0.13,
  deny: 0.22,
  whoosh: 0.12,
  draw: 0.16,
  nib: 0.16,
  sharpen: 0.16,
  flip: 0.14,
  cheer: 0.17,
  bank: 0.12
}
// How loud a full-strength hit is, then how much paper tears, how many lines fall, how much weight is under it.
// The second list has voices of its own: nothing tears and nothing falls.
const KINDS = {
  wood: [0.55, 0.45, 1, 0.8],
  stone: [0.62, 0.4, 0.8, 1],
  glass: [0.3, 0.2, 0.3, 0.2],
  metal: [0.3, 0.25, 0.5, 0.6],
  paper: [0.39, 1, 0.3, 0],
  cloth: [0.32, 0.5, 0.2, 0],
  foliage: [0.26, 0.3, 0.6, 0.1],
  person: [0.28, 0.25, 0.5, 0],
  cone: [0.37, 0.1, 0, 0],
  car: [0.57, 0.3, 0.6, 1],
  water: [0.25, 0, 0, 0.3],
  bell: [0.26, 0.15, 0.2, 0.4],
  fruit: [0.37, 0.2, 0.1, 0],
  flutter: [0.15],
  meow: [0.2],
  purr: [0.21],
  blot: [0.28],
  motor: [0.11],
  relay: [0.25],
  barrier: [0.19],
  steam: [0.11],
  splash: [0.26],
  nib: [0.16],
  creak: [0.17],
  thud: [0.29],
  cheer: [0.17],
  taiko: [0.29],
  chime: [0.09],
  toll: [0.15],
  stamp: [0.35],
  sharpen: [0.16],
  woof: [0.18],
  monster: [0.2],
  roar: [0.18],
  rocket: [0.12],
  lala: [0.09],
  waking: [0.16],
  stomp: [0.4],
  roarbig: [0.47],
  wingbeat: [0.2],
  whale: [0.13],
  snail: [0.21],
  machine: [0.27],
  rub: [0.14],
  scratch: [0.15],
  slap: [0.38],
  splat: [0.34],
  tape: [0.2],
  fold: [0.15],
  thunder: [0.15],
  fireworks: [0.17],
  neon: [0.1],
  power: [0.19],
  horn: [0.23],
  trumpet: [0.11],
  lute: [0.12],
  monk: [0.14],
  quill: [0.14],
  pow: [0.29],
  cape: [0.13],
  whoosh: [0.17],
  toot: [0.15],
  // the pencil case
  rattle: [0.19],
  unfold: [0.29],
  snap: [0.27],
  tap: [0.13],
  // the book
  organ: [0.12],
  geese: [0.16],
  trebuchet: [0.31],
  leaf: [0.075],
  // the quiet planet
  tread: [0.21],
  topple: [0.41],
  // fireworks, on their way up
  whistle: [0.06],
  // the dragon
  inkrush: [0.26],
  gasp: [0.15],
  gasp2: [0.15],
  sneeze: [0.38],
  croak: [0.21],
  inkup: [0.23],
  seal: [0.52],
  timber: [0.44],
  snore: [0.13],
  squeeze: [0.17],
  // the city
  fuse: [0.32],
  plug: [0.24],
  slurp: [0.18],
  tram: [0.11],
  zap: [0.17],
  // the compasses
  siren: [0.084],
  cork: [0.26],
  pierce: [0.32],
  lead: [0.2],
  cutout: [0.38],
  sproing: [0.25],
  squeak: [0.05],
  clank: [0.23],
  // the cat
  miao: [0.34],
  swish: [0.18],
  chatter: [0.2],
  crack: [0.46],
  campanile: [0.5],
  spit: [0.15],
  tiles: [0.27],
  boing: [0.24],
  // issue no. 1
  burst: [0.36],
  press: [0.32],
  type: [0.14],
  hat: [0.34],
  turnpage: [0.34],
  clatter: [0.24],
  coins: [0.18],
  shush: [0.12],
  peep: [0.074],
  // the gallery
  doze: [0.12],
  dive: [0.29],
  emerge: [0.29],
  dominoes: [0.46],
  pendulum: [0.096],
  lamps: [0.41]
}
// What goes on and on: how loud it is at its fullest, and how fast it is read when there is next to nothing of it and when it is at its fullest.
// So the wind howls higher when it blows harder, and a wet road hisses brighter under a faster car
const LOOPS = {
  rain: [0.067, 1, 1],
  glide: [0.08, 1, 1],
  hiss: [0.033, 0.75, 1.1],
  wind: [0.059, 0.75, 1.15],
  drip: [0.065, 1, 1],
  crickets: [0.047, 1, 1],
  glitter: [0.022, 1, 1],
  polisher: [0.018, 1, 1]
}
// These have a pitch, and keep it
const TUNED = new Set(
  (
    'bell person nib cheer taiko chime toll meow purr monster roar rocket lala waking whale neon power horn toot trumpet lute monk pow fireworks ' +
    'organ tram siren topple whistle miao peep'
  ).split(' ')
)
// One plain note, and which (MIDI): it goes to the nearest one in the chord of the moment, so that it always fits the music
const NOTE = { toot: 65 }
// A second one of the same kind within this many seconds is an echo of the first and is left out. These may follow each other faster
const AGAIN = 0.4,
  QUICK = { whistle: 0.12, zap: 0.12, swish: 0.12 }
const SKID = { gravel: 'spray', sand: 'spray', grass: 'foliage', water: 'splash' }
const ENTER = [0, 0, 5]
const VOICES = 24,
  TOUCHES = ['pointerdown', 'touchend', 'keydown']
const PARAMS = [
  'rpm',
  'thr',
  'load',
  'gear',
  'speed',
  'slip',
  'drift',
  'ground',
  'surf',
  'boost',
  'scrape',
  'time',
  'cam',
  'edge',
  'gold',
  'duck',
  'side'
]
// The tune of the game, for the horn: MIDI notes, in minor and in major
const TUNE = {
  minor: [62, 69, 77, 76, 64, 70, 79, 77, 76, 74],
  major: [62, 69, 78, 76, 64, 71, 79, 78, 76, 74]
}
// The game itself is in D. A song that somebody brought along (tools/audio/song_in.py) keeps the key it was made in, info.key, 0 for C, and the game goes to it.
// How many semitones, the short way, from a key to that of the song:
const steps = (key, info) => (((info?.key ?? key) - key + 17) % 12) - 5
// The horn goes all the way. Bells and the like stay as near as they can to what they are: their notes (D F G A C) are as much at home in G and in A
export const lean = (info) => [2, 7, 9].map((key) => steps(key, info)).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))
export const tuneOf = (info) => TUNE[info?.major ? 'major' : 'minor'].map((n) => n + steps(2, info))
const FLOOD = 0.15, // how loud the colour of the longest chain runs out over the town
  GHOST = 0.32, // how loud a layer of a song is that waits for a chain, behind its wall
  HALL = 0.4 // how loud the echo of the great hall is at its fullest
const DM9 = 0b1000110101 | (2 << 12) // C D E F A, on D: what the glass sings when no music is playing

const clamp = (x, a = 0, b = 1) => (x > a ? (x < b ? x : b) : a) // NaN and undefined become a
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const taper = (v) => (clamp(v) / 0.8) ** 2 // sliders: 0.8 is unity
const pitch = (midi, base) => 2 ** ((midi - base) / 12)

// The car as the worklet plays it: numbers in, nothing allocated, and only what has changed is written.
class WorkletCar {
  constructor(ctx, input, out) {
    this.node = new AudioWorkletNode(ctx, 'car', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      processorOptions: { second: !input }
    })
    this.p = PARAMS.concat(...[0, 1, 2, 3, 4].map((i) => ['g' + i, 'r' + i, 'p' + i])).map((name) => this.node.parameters.get(name))
    this.v = new Float64Array(this.p.length).fill(NaN)
    input?.connect(this.node)
    this.node.connect(out)
  }
  set(i, v) {
    if (v !== this.v[i]) this.p[i].value = this.v[i] = v
  }
  update(s, x) {
    this.set(0, clamp(s.rpm, 0, 1.05))
    this.set(1, clamp(s.throttle))
    this.set(2, x.load)
    this.set(3, s.gear | 0)
    this.set(4, clamp(Math.abs(s.speed), 0, 200))
    this.set(5, clamp(s.slip))
    this.set(6, clamp(s.drift))
    this.set(7, s.ground === false ? 0 : 1)
    this.set(8, x.surface)
    this.set(9, clamp(s.boost))
    this.set(10, clamp(s.scrape))
    this.set(11, clamp(s.timeScale ?? 1, -4, 4))
    this.set(12, clamp(s.cam))
    this.set(13, x.edge)
    this.set(14, x.gold)
    this.set(15, x.duck)
    this.set(16, x.side)
  }
  rival(i, gain, hz, pan) {
    i = PARAMS.length + i * 3
    this.set(i, gain)
    this.set(i + 1, hz)
    this.set(i + 2, pan)
  }
  post(m) {
    this.node.port.postMessage(m)
  }
  stop() {
    this.post({ stop: 1 })
    this.node.disconnect()
  }
}

// A piece for every name: a sheet's own, or that of the style it is drawn in. A name nobody has heard of always gets the same one out of the hat.
const ALSO = {
  menu: 'gallery',
  studio: 'gallery',
  pen: 'porto',
  brush: 'sumi',
  blueprint: 'works',
  crayon: 'fridge',
  neon: 'blackout',
  gel: 'blackout',
  manuscript: 'margins',
  book: 'margins',
  line: 'quiet',
  comic: 'issue',
  museum: 'gallery'
}
const BY_MEDIUM = ['porto', 'sumi', 'works', 'fridge']
export function pieceFor(id, index) {
  if (typeof id === 'number') id = BY_MEDIUM[id]
  if (index[id]) return id
  if (index[ALSO[id]]) return ALSO[id]
  const hat = Object.keys(index).filter((k) => k !== 'gallery' && k !== 'fridge')
  let n = 7
  for (const c of String(id)) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0
  return hat[n % hat.length]
}

// The end of a loop and its beginning are the same music, but their coding noise is not the same, and a held note would tick where they meet.
// So the last thirty milliseconds of the loop lead over into those before its beginning. Browsers disagree about where a file starts; this suits them all.
export function mend(buffer, info) {
  const n = Math.round(buffer.sampleRate * 0.03),
    a = Math.round(buffer.sampleRate * info.loopStart),
    b = Math.round(buffer.sampleRate * (info.loopStart + info.loopLength))
  if (a >= n && b <= buffer.length)
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const d = buffer.getChannelData(c)
      for (let i = 0; i < n; i++) d[b - n + i] += ((d[a - n + i] - d[b - n + i]) * (i + 1)) / n
    }
  return buffer
}

export class GameAudio {
  constructor({ base, context } = {}) {
    // context: an OfflineAudioContext, for tools/audio/play_race.mjs
    this.given = context
    this.base = base ?? (import.meta.env?.BASE_URL ?? '/') + 'audio/'
    this.vol = { master: 0.85, music: 0.6, sfx: 0.8 }
    this.level = 0.6
    this.ts = 1
    this.pitch = 1
    // One of each for every car, and there may be two. x is what update() works out for it, held the seconds in the gold
    this.drivers = [0, 1].map(() => ({
      x: { load: 0, surface: 0, edge: 0, gold: 0, duck: 0, side: 0 },
      speed: 0,
      gear: 1,
      held: 0,
      chain: 1,
      hornAt: -9,
      hornN: 0
    }))
    this.twin = null
    this.twinPan = 0
    this.bang = 0
    this.chain = 1
    this.chainAt = -99
    this.told = false
    this.bank = {}
    this.voices = []
    this.pieces = {}
    this.files = {}
    this.playing = null
    this.want = null
    this.queue = {}
    for (const k in KINDS) this.queue[k] = { n: 0, e: 0, pan: 0, at: -1, was: 0 }
    this.waiting = false
    this.shared = { rip: -1, sticks: -1, boom: -1 }
    this.floods = 0
    this.underfoot = null
    this.glass = null
    this.leftAt = 0
    this.loops = {}
    this.echo = null
    this.tick = { t: 0, p: 0 }
    this.pulse = { beat: 0, bar: 0, phase: 0, bpm: 100, live: false }
    this.flush = this.flush.bind(this)
    this.wake = this.wake.bind(this)
    this.sleep = this.sleep.bind(this)
  }

  // ---- life

  async unlock() {
    try {
      if (this.dead) return
      if (!this.ctx) this.build()
      const go = this.given || this.ctx.state === 'running' ? null : this.ctx.resume() // inside the gesture, before any await
      await Promise.race([go, wait(600)])
      await Promise.race([this.ready, wait(4000)])
    } catch {
      /* a game without sound is still a game */
    }
  }

  build() {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext
    const c = (this.ctx = this.given || new Ctx({ latencyHint: 'interactive' }))
    const gain = (v, to) => {
      const g = c.createGain()
      g.gain.value = v
      if (to) g.connect(to)
      return g
    }
    const filter = (type, hz, to, q = 0.5) => {
      const f = c.createBiquadFilter()
      f.type = type
      f.frequency.value = hz
      f.Q.value = q
      f.connect(to)
      return f
    }

    // One way out: limiter, then a curve that cannot pass 0.97. The compressor adds 1.1 dB of make-up of its own; take it off again.
    const clip = (this.out = c.createWaveShaper())
    clip.curve = new Float32Array(2049).map((_, i) => {
      const x = i / 1024 - 1,
        a = Math.abs(x)
      return Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17))
    })
    clip.connect(c.destination)
    const limit = c.createDynamicsCompressor()
    limit.connect(gain(0.877, clip))
    for (const [k, v] of [
      ['threshold', -2],
      ['knee', 0],
      ['ratio', 20],
      ['attack', 0.001],
      ['release', 0.09]
    ])
      limit[k].value = v
    this.master = gain(1, limit)
    // snow lies on these two, and takes the edges off what goes through
    this.white = [filter('highshelf', 1400, this.master), filter('highshelf', 1400, this.master)]
    this.sfx = gain(1, this.white[0])
    this.wool = filter('lowpass', 20000, this.sfx) // slow motion closes `wool`
    this.hits = gain(1)
    const shade = filter('highshelf', 3600, this.hits)
    shade.gain.value = -6 // smashes keep their body and lose their edge
    this.desk = gain(1, this.sfx) // interface sounds and glass skip slow motion
    this.music_ = gain(1, this.white[1])
    this.duck = gain(1, this.music_)
    this.haze = filter('lowpass', 20000, this.duck)
    this.setVolumes(this.vol)

    this.pans = [-0.8, -0.4, 0, 0.4, 0.8].map((x) => {
      if (!c.createStereoPanner) return shade
      const p = c.createStereoPanner()
      p.pan.value = x
      p.connect(shade)
      return p
    })
    this.ready = this.makeCar()
    this.bakeAll()
    for (const e of TOUCHES) addEventListener(e, this.wake, true)
    document.addEventListener('visibilitychange', this.sleep)
    if (this.want) this.music(this.want)
  }

  async makeCar() {
    let car
    try {
      await this.ctx.audioWorklet.addModule(new URL('./engine.worklet.js', import.meta.url))
      car = new WorkletCar(this.ctx, this.hits, this.wool)
    } catch {
      car = new SimpleCar(this.ctx, this.hits, this.wool)
    }
    if (this.dead) car.stop()
    else this.car = car
  }

  get live() {
    return this.ctx && (this.ctx.state === 'running' || this.given)
  }
  // A phone call or another tab stops the context; the next touch, or coming back, starts it again.
  wake() {
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {})
  }
  sleep() {
    if (document.hidden) this.ctx.suspend().catch(() => {})
    else this.wake()
  }

  dispose() {
    this.dead = true
    if (this.ctx) {
      for (const e of TOUCHES) removeEventListener(e, this.wake, true)
      document.removeEventListener('visibilitychange', this.sleep)
    }
    this.worker?.terminate()
    this.twin?.stop()
    this.car?.stop()
    this.ctx?.close?.().catch(() => {})
    this.car = this.twin = this.ctx = this.playing = this.glass = this.echo = null
    this.bank = {}
    this.pieces = {}
  }

  setVolumes(v) {
    for (const k in this.vol) if (v[k] >= 0) this.vol[k] = clamp(v[k])
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(taper(this.vol.master), t, 0.03)
    this.music_.gain.setTargetAtTime(taper(this.vol.music), t, 0.03)
    this.sfx.gain.setTargetAtTime(taper(this.vol.sfx), t, 0.03)
  }

  // ---- the car

  update(dt, s) {
    if (!this.car) return
    const ts = s.timeScale ?? 1,
      t = this.ctx.currentTime
    if (ts !== this.ts) this.bend(ts)
    if (s.chain !== undefined) {
      this.chain = s.chain
      this.chainAt = t
      this.told = true
    }
    this.bang *= Math.exp(-dt / 0.4)
    this.car.update(s, this.read(this.drivers[0], s, -this.twinPan))
    if (this.glass) this.shimmer(t)
    if (this.playing) this.bloom(t)
    this.rest(t)
  }

  // The other player's car. It is made when it is first asked for, and taken away with null.
  second(dt, s, pan = 0.35) {
    if (!this.car) return
    if (s) {
      const Car = this.car.constructor
      this.twin ??= new Car(this.ctx, null, this.wool)
      this.twinPan = clamp(pan, -1, 1)
      this.twin.update(s, this.read(this.drivers[1], s, this.twinPan))
      this.drivers[1].chain = s.chain || 1
    } else if (this.twin) {
      const gone = this.twin
      this.twin = null
      this.twinPan = 0
      this.drivers[1].chain = 1
      this.gold(false, 0, 1)
      gone.update({ timeScale: 0 }, this.drivers[1].x) // it fades first, so that nothing clicks
      setTimeout(() => gone.stop(), 250)
    }
  }

  // On some sheets the road is only called a road: a map may say what it sounds like, { asphalt: 'sand' }. The game sets underfoot when it opens one
  under(surface) {
    return this.underfoot?.[surface] ?? surface
  }
  // What the game says about a car, made ready for the ears
  read(driver, s, side) {
    const x = driver.x
    driver.speed = s.speed || 0
    x.load = s.load === undefined ? clamp(s.throttle) * 1.4 - 0.4 : clamp(s.load, -1, 1)
    x.surface = SURFACES[this.under(s.surface)] | 0
    x.edge = s.edge === undefined ? clamp(0.45 + 3 * clamp(s.slip), 0, 1.3) * (s.slip > 0.01 ? 1 : 0) : clamp(s.edge, 0, 1.5)
    x.gold = driver.held > 0 ? 1 : 0
    // The engine leans back a little under the tune, and more under a crash
    x.duck = clamp(this.bang + 0.38 * this.tune() * Math.min(1, this.vol.music * 1.5))
    x.side = side
    return x
  }
  // Whose car it was, and which side it is on
  who(n) {
    const twin = n === 1 && this.twin
    return { driver: this.drivers[twin ? 1 : 0], car: twin || this.car, pan: twin ? this.twinPan : -this.twinPan }
  }

  // Slow motion: an octave down and into cotton wool. Rewinding: the music runs down like a record under a thumb.
  bend(ts) {
    this.ts = ts
    const slow = ts < 0 ? 1 : ts === 0 ? 0 : clamp((1 - ts) / 0.7),
      t = this.ctx.currentTime
    this.pitch = ts < 0 ? 1 : 1 - 0.5 * slow
    this.wool.frequency.setTargetAtTime(ts < 0 ? 20000 : 20000 * 0.045 ** slow, t, 0.06)
    this.haze.frequency.setTargetAtTime(20000 * 0.03 ** slow, t, 0.08)
    for (const v of this.voices) if (v.bend) v.src.playbackRate.setTargetAtTime(v.rate * this.pitch, t, 0.08)
    if (this.playing) this.spin(this.playing, ts < 0 ? 0.35 : this.pitch)
  }

  shift(gear, n = 0) {
    if (!this.car) return
    const { driver, car, pan } = this.who(n),
      up = gear >= driver.gear
    driver.gear = gear
    car.post({ shift: up ? 1 : -1 })
    this.play('clunk', up ? 0.075 : 0.055, pan, up ? 1 : 0.9)
  }
  backfire(n = 0) {
    if (!this.car) return
    const { car, pan } = this.who(n)
    car.post({ pop: 1 })
    if (!car.node) this.play('boom', 0.15, pan, 2.2)
  }

  rivals(list) {
    if (!this.car) return
    for (let i = 0; i < 5; i++) {
      const r = list[i]
      if (!r) {
        this.car.rival(i, 0, 8, 0)
        continue
      }
      const near = 1 / (1 + (Math.max(r.dist, 0) / 8) ** 1.7)
      this.car.rival(
        i,
        near < 0.01 ? 0 : 0.09 * near,
        (7 + 6 * clamp(r.rpm)) * (1 - 0.05 * i) * clamp(1 + (r.rel || 0) / 140, 0.7, 1.4),
        clamp(r.pan, -1, 1)
      )
    }
  }

  // ---- one-shots

  bakeAll() {
    const sr = this.ctx.sampleRate,
      names = [...NAMES].sort((a, b) => (b in UI) - (a in UI))
    const here = async () => {
      for (const n of names)
        for (let v = 0; v < variants(n); v++) {
          if (this.dead) return
          if (!this.bank[n]?.[v]) {
            this.keep(n, v, pack(bake(n, v, rateOf(n, sr))), rateOf(n, sr))
            await wait(20)
          }
        }
    }
    try {
      const w = (this.worker = new Worker(new URL('./foley.js', import.meta.url), { type: 'module' }))
      w.onmessage = ({ data }) => this.keep(data.name, data.v, data.x, data.rate)
      w.onerror = () => {
        w.terminate()
        here()
      }
      w.postMessage({ sr, names })
    } catch {
      here()
    }
  }
  // There are nearly two hundred of them, and a race hears about thirty: they are kept packed, and only what is played is unpacked
  keep(name, v, x, rate) {
    ;(this.bank[name] ??= [])[v] = { x, rate, buffer: null }
  }
  buffer(kept) {
    if (!kept.buffer) {
      const { x, rate } = kept,
        b = this.ctx.createBuffer(1, x.length, rate),
        d = b.getChannelData(0)
      for (let i = 0; i < x.length; i++) d[i] = x[i] / 32767
      kept.buffer = b
    }
    return kept.buffer
  }

  // Play a baked sound. Hits go through the car's node, so slow motion and UNDO's tape have them too.
  play(name, gain, pan = 0, rate = 1, delay = 0, desk = false) {
    const c = this.ctx
    if (!this.live || gain < 0.004) return
    if (this.playing?.info.major && this.bank[name + 'M']) name += 'M' // the fridge door is in D major
    let set = this.bank[name]
    if (!set) {
      if (!desk) return
      const rate = rateOf(name, c.sampleRate)
      this.keep(name, 0, pack(bake(name, 0, rate)), rate)
      set = this.bank[name]
    }
    const ready = set.filter(Boolean)
    let k = (Math.random() * ready.length) | 0
    if (ready.length > 1 && ready[k] === this.last) k = (k + 1) % ready.length
    const buffer = this.buffer((this.last = ready[k])),
      t = c.currentTime,
      vs = this.voices
    for (let i = vs.length - 1; i >= 0; i--) if (vs[i].end < t) vs.splice(i, 1)
    if (vs.length >= VOICES) {
      let q = 0
      const worth = (v) => v.gain * Math.max(0.05, (v.end - t) / v.len)
      for (let i = 1; i < vs.length; i++) if (worth(vs[i]) < worth(vs[q])) q = i
      if (worth(vs[q]) > gain) return
      vs[q].g.gain.setTargetAtTime(0, t, 0.004)
      vs[q].src.stop(t + 0.03)
      vs.splice(q, 1)
    }
    const src = c.createBufferSource(),
      g = c.createGain(),
      bend = !desk
    src.buffer = buffer
    src.playbackRate.value = rate * (bend ? this.pitch : 1)
    g.gain.value = gain
    src.connect(g).connect(desk ? this.desk : this.pans[Math.round(clamp(pan, -1, 1) * 2) + 2])
    src.start(t + delay)
    src.onended = () => g.disconnect()
    const len = buffer.duration / rate / (bend ? this.pitch : 1) + delay
    vs.push({ src, g, gain, rate, bend, len, end: t + len })
  }

  // A house coming down calls this dozens of times in a frame. Hits are added up by kind and played once the frame's code is done.
  hit(kind, strength = 0.5, pan = 0) {
    if (kind === 'flood') return this.flood(clamp(strength), pan)
    const q = this.queue[kind] || this.queue.wood,
      e = clamp(strength) ** 2
    q.n++
    q.e += e
    q.pan += e * clamp(pan, -1, 1)
    if (!this.waiting) {
      this.waiting = true
      queueMicrotask(this.flush)
    }
  }
  flush() {
    this.waiting = false
    const t = this.ctx ? this.ctx.currentTime : 0
    let rip = 0,
      sticks = 0,
      boom = 0,
      big = 0,
      pan = 0
    for (const kind in this.queue) {
      const q = this.queue[kind]
      if (!q.n) continue
      const s = Math.min(1, Math.sqrt(q.e)),
        where = q.e > 0 ? q.pan / q.e : 0,
        n = q.n,
        [loud, paper = 0, lines = 0, weight = 0] = KINDS[kind],
        own = KINDS[kind].length < 2
      q.n = q.e = q.pan = 0
      if (t - q.at < (own ? (QUICK[kind] ?? AGAIN) : 0.06) && s < q.was * 1.3) continue // the same crash, a frame later
      q.at = t
      q.was = s
      const tuned = TUNED.has(kind),
        rate = (tuned ? this.inTune(kind) : own ? 1.05 - 0.1 * s : 1.14 - 0.26 * s) * (1 + (tuned ? 0.02 : 0.1) * (Math.random() - 0.5)),
        g = loud * (own ? 0.25 + 0.75 * s : 0.08 + 0.92 * s ** 1.4)
      this.play(kind, g, where, rate)
      if (own) continue
      if (n > 3) {
        this.play(kind, g * 0.55, where - 0.4, rate * 1.13, 0.03 + 0.03 * Math.random())
        if (n > 9) this.play(kind, g * 0.45, where + 0.4, rate * 0.9, 0.075 + 0.05 * Math.random())
      }
      rip = Math.max(rip, paper * s)
      sticks = Math.max(sticks, lines * s)
      boom = Math.max(boom, weight * s)
      if (s > big) {
        big = s
        pan = where
      }
    }
    const once = (name, amount, least, gain, gap, delay) => {
      if (amount > least && t - this.shared[name] > gap) {
        this.shared[name] = t
        this.play(name, gain * amount, pan * 0.7, 0.9 + 0.2 * Math.random(), delay)
      }
    }
    once('rip', rip, 0.12, 0.2, 0.14, 0.004)
    once('boom', boom, 0.35, 0.3, 0.15, 0)
    once('sticks', sticks, 0.4, 0.18, 0.5, 0.09)
    if (big > 0.5 && this.ctx) {
      this.bang = Math.max(this.bang, 0.75 * big)
      const d = this.duck.gain
      d.cancelScheduledValues(t)
      d.setTargetAtTime(1 - 0.3 * big, t, 0.015)
      d.setTargetAtTime(1, t + 0.12, 0.25)
    }
  }

  // The reward of the whole game: the colour of a chain runs out over the town. One gesture: a wet brush is laid down, a low note opens, water runs into
  // the paper, wide if there is much of it, and as it dries a few notes shimmer. k: how far it runs, 0 to 1.
  // It is heard a hundred times, so no two are alike; and it is always at home, because every note is chosen from the chord that will be playing when it sounds.
  flood(k, pan = 0) {
    if (!this.live) return
    const turn = (this.floods = (this.floods + 1) % 60),
      wide = 0.8 * k * (turn % 2 ? 1 : -1),
      pace = 1.24 - 0.28 * k // a small one is sooner dry
    this.play('flood', FLOOD * (0.12 + 0.88 * k), pan - wide, pace)
    if (k > 0.35) this.play('flood', FLOOD * (0.1 + 0.7 * k), pan + wide, pace * 0.93, 0.05)
    // a note that stays right for the next second and a half: the root if it can be, or whatever the chords on the way have in common
    let all = this.chord()
    const root = all >> 12
    for (const s of [0.5, 1, 1.5]) all &= this.chord(s) | (15 << 12)
    const fits = (n) => (all >> n % 12) & 1,
      low = ([root, 2, 9, root + 7, root + 3, root + 4].find(fits) ?? root) % 12
    this.play('bloom', FLOOD * (0.12 + 0.68 * k), pan, pitch(low + (low > 7 ? 36 : 48), 50))
    const n = 1 + Math.round(4 * k),
      up = [0, 2, 1, 3, 2][turn % 5]
    for (let i = 0; i < n; i++) {
      const late = (0.72 + 0.13 * i + 0.05 * Math.random()) / pace
      this.play(
        'dew',
        0.036 * (0.5 + 0.5 * k) * 0.9 ** i,
        (i % 2 ? 1 : -1) * wide,
        pitch(this.tone(up + i, 72, this.chord(late)), 81),
        late,
        true
      )
    }
  }

  // How fast to read a sound with a note in it, so that it is at home in the music; and one that is nothing but a note, so that it is one of the chord
  inTune(kind) {
    const note = NOTE[kind]
    if (!note) return pitch(lean(this.playing?.info), 0)
    const c = this.chord()
    for (let d = 0; d < 7; d++) for (const m of [note + d, note - d]) if ((c >> m % 12) & 1) return pitch(m, note)
    return 1
  }

  land(strength = 0.5, n = 0) {
    const s = clamp(strength),
      { driver, pan } = this.who(n)
    this.play('land', 0.08 + 0.3 * s, pan, 1.1 - 0.2 * s)
    if (s > 0.45 && driver.speed > 6) this.play('touch', 0.16 * s, pan, 0.9, 0.02)
  }
  // The tail lets go: the pencil comes down on the page
  skid(kind = 'asphalt', n = 0) {
    kind = this.under(kind)
    const rate = (kind === 'wood' ? 1.15 : 1) * (0.92 + 0.16 * Math.random())
    this.play(SKID[kind] || 'touch', SKID[kind] ? 0.1 : 0.15, this.who(n).pan, rate)
  }
  ui(name) {
    if (name in UI)
      this.play(name, UI[name], 0, name === 'tick' || name === 'draw' ? 0.95 + 0.1 * Math.random() : this.inTune(name), 0, true)
  }

  // The horn. Once is a horn. Again and again, quickly, is the tune of the game, one note for every press.
  horn(n = 0) {
    if (!this.live) return
    const t = this.ctx.currentTime,
      tune = tuneOf(this.playing?.info),
      { driver, pan } = this.who(n)
    driver.hornN = t - driver.hornAt < 1.3 ? driver.hornN + 1 : 0
    driver.hornAt = t
    if (driver.hornN === 0) this.play('horn', 0.23, pan, this.inTune('horn'))
    else this.play('toot', 0.24, pan, pitch(tune[(driver.hornN - 1) % tune.length], 65))
  }

  // Something that goes on: one of LOOPS; or 'snow', which makes no sound and swallows some of everybody else's; or 'hall', which answers everybody.
  // Call it every frame for as long as it lasts, with how much of it there is, 0 to 1. When nobody asks any more it fades by itself, so nothing is left ringing.
  loop(kind, level = 1) {
    if (!this.live) return
    const t = this.ctx.currentTime,
      x = clamp(level),
      l = (this.loops[kind] ??= { next: 0, level: 0, gain: null })
    if (t < l.next && Math.abs(x - l.level) < 0.03) return
    l.next = t + 0.25
    l.level = x
    const keep = (param, v) => {
      param.cancelScheduledValues(t)
      param.setTargetAtTime(v, t, 0.2)
      param.setTargetAtTime(0, t + 0.7, 0.35)
    }
    if (kind === 'snow') {
      keep(this.white[0].gain, -11 * x)
      keep(this.white[1].gain, -5 * x)
    } else if (kind === 'hall') {
      this.echo ??= this.hall(t)
      this.echo.asked = t
      keep(this.echo.gain.gain, HALL * x)
    } else if (LOOPS[kind]) {
      const [loud, slow, fast] = LOOPS[kind]
      l.gain ??= this.goRound(kind, l)
      if (!l.gain) return
      keep(l.gain.gain, loud * x)
      if (slow !== fast)
        l.readings.forEach((src, i) => src.playbackRate.setTargetAtTime((slow + (fast - slow) * x) * (1 - 0.03 * i), t, 0.25))
    }
  }
  // What nobody has asked for in a while would work on in silence: it goes, and is made again when it is wanted
  rest(t) {
    if (this.echo && t - this.echo.asked > 4) this.echo = this.echo.leave()
    for (const kind in this.loops) {
      const l = this.loops[kind]
      if (!l.gain || t - l.next < 5) continue
      for (const src of l.readings) src.stop()
      l.gain.disconnect()
      l.gain = null
    }
  }
  // Two readings of the same loop, half a turn apart, one at each side: wide, and nobody hears it repeat
  goRound(kind, l) {
    const c = this.ctx,
      kept = this.bank[kind]?.[0]
    if (!kept) return null
    const buffer = this.buffer(kept),
      all = c.createGain()
    all.gain.value = 0
    all.connect(this.hits)
    l.readings = [0, 1].map((side) => {
      const src = c.createBufferSource(),
        p = c.createStereoPanner?.()
      src.buffer = buffer
      src.loop = true
      src.playbackRate.value = 1 - 0.03 * side
      if (p) {
        p.pan.value = side ? 0.6 : -0.6
        src.connect(p).connect(all)
      } else src.connect(all)
      src.start(0, (side * buffer.duration) / 2)
      return src
    })
    return all
  }

  // A pencil on a string: two to four notes of the chord that is playing, higher for every step of the multiplier (2 to 10).
  word(mult = 2) {
    if (!this.live) return
    const t = this.ctx.currentTime,
      up = Math.max(0, Math.round(mult) - 2),
      k = up <= 10 ? up : 5 + ((up - 11) % 8) // it climbs, and goes on climbing: after the top of the keyboard it begins again a little lower
    if (!this.told) {
      this.chain = mult
      this.chainAt = t + 6
    } // nobody sends `chain`: it is taken to last six seconds past its last step
    for (let i = 0; i < 2 + Math.min(2, (k / 3) | 0); i++)
      this.play('pluck', 0.13 + 0.02 * i, 0, pitch(this.tone(k + i, 62), 74), 0.055 * i, true)
  }

  // ---- held in the gold

  // Rubbed glass that belongs to the music: it takes its notes from the chord of the moment, opens one step for every second held,
  // moves when the harmony moves, and closes on the chord when the driver lets go.
  // With two drivers it sounds while either of them holds it, and counts for the one who has held it longer.
  gold(on, seconds = 0, who = 0) {
    if (!this.live) return
    const [a, b] = this.drivers
    this.drivers[who ? 1 : 0].held = on ? seconds + 0.01 : 0
    const n = Math.floor(Math.max(a.held, b.held))
    on = a.held > 0 || b.held > 0
    const c = this.ctx,
      t = c.currentTime
    if (!this.glass) {
      if (!this.bank.rim?.[0]) return
      const all = c.createGain()
      all.gain.value = 0
      all.connect(this.desk)
      this.glass = {
        on: false,
        all,
        step: 0,
        voices: [0, 1, 2].map((i) => {
          const src = c.createBufferSource(),
            g = c.createGain(),
            p = c.createStereoPanner?.()
          src.buffer = this.buffer(this.bank.rim[0])
          src.loop = true
          g.gain.value = [0.5, 0.36, 0.42][i]
          src.connect(g)
          if (p) {
            p.pan.value = [0, -0.45, 0.45][i]
            g.connect(p).connect(all)
          } else g.connect(all)
          src.start(t, i * 1.3)
          return { src, note: 0 }
        })
      }
    }
    const G = this.glass
    if (on) {
      if (!G.on && t - this.leftAt > 0.45) {
        G.step = 0
        G.voices.forEach((v, i) => this.sing(v, this.tone([0, 2, 3][i], 62), 0.001))
      }
      if (!G.on) {
        G.all.gain.cancelScheduledValues(t)
        G.all.gain.setTargetAtTime(0.045, t, 0.16)
      }
      G.on = true
      this.leftAt = 0
      if (n > G.step) {
        G.step = n
        const m = this.tone(3 + n, 62)
        this.sing(G.voices[2], m, 0.07)
        if (n % 2 === 0) this.sing(G.voices[1], this.tone(1 + n, 62), 0.2)
        this.play('ting', 0.07 + 0.004 * Math.min(n, 6), 0, pitch(m, 81), 0, true)
      }
    } else if (G.on) {
      G.on = false
      this.leftAt = t
      G.all.gain.setTargetAtTime(0.028, t, 0.1)
    } // touching the edge for a moment is not letting go: see shimmer()
  }
  sing(v, note, k) {
    v.note = note
    v.src.playbackRate.setTargetAtTime(pitch(note, 69), this.ctx.currentTime, k)
  }
  shimmer(t) {
    const G = this.glass,
      now = this.chord()
    if (now !== this.was && (G.on || this.leftAt)) {
      // the harmony moved: every voice goes to the nearest note of the new chord
      for (const v of G.voices)
        if (!((now >> v.note % 12) & 1)) {
          let d = 1
          while (!((now >> (v.note + d + 24) % 12) & 1)) d = d > 0 ? -d : 1 - d
          this.sing(v, v.note + d, 0.09)
        }
    }
    this.was = now
    if (this.leftAt && t - this.leftAt > 0.34) {
      // let go
      this.leftAt = 0
      const g = G.all.gain
      g.cancelScheduledValues(t)
      if (G.step > 0) {
        // home: root, fifth and the root above, and two notes of glass to say so
        const root = now >> 12,
          top = G.voices[2].note,
          home = top + ((root - (top % 12) + 18) % 12) - 6
        this.sing(G.voices[2], home, 0.08)
        this.sing(G.voices[1], home - 5, 0.12)
        this.sing(G.voices[0], home - 12, 0.12)
        this.play('ting', 0.055, 0, pitch(home - 5, 81), 0.02, true)
        this.play('ting', 0.085, 0, pitch(home, 81), 0.15, true)
        g.setTargetAtTime(0.042, t, 0.05)
        g.setTargetAtTime(0, t + 0.35, 0.5)
      } else g.setTargetAtTime(0, t, 0.2)
    }
  }

  // ---- what the music is doing right now

  // Seconds of music heard so far, exact through slow motion and rewinds (playback speed changes exponentially, so its integral is known)
  played(t) {
    const p = this.playing,
      d = Math.max(0, t - p.r.at)
    return p.r.sum + p.r.to * d + (p.r.from - p.r.to) * 0.1 * (1 - Math.exp(-d / 0.1))
  }
  // Beats since the piece began; bars start on multiples of 4
  get beats() {
    return this.playing && this.ctx ? (this.played(this.ctx.currentTime) * this.playing.info.bpm) / 60 : 0
  }
  // What the music is doing, for lights and for the cutting of films. The same object every time: read it, do not keep it.
  //   beat, bar   whole numbers from the first bar of the piece on; beat % 4 is 0 on the first beat of a bar
  //   phase       0 to 1 within the beat
  //   bpm         as it sounds now, slow motion included
  //   live        false while there is no music: then it counts on at 100 a minute, so that nothing that listens to it stands still
  // It is what is heard, not what is being worked out: the time that sound takes to leave the machine is taken off.
  beat() {
    const o = this.pulse,
      p = this.playing
    let x
    o.live = !!(p && this.live)
    if (o.live) {
      const t = this.steady(),
        since = Math.max(0, t - p.r.at)
      x = Math.max(0, (this.played(t) * p.info.bpm) / 60)
      o.bpm = p.info.bpm * (p.r.to + (p.r.from - p.r.to) * Math.exp(-since / 0.1))
    } else {
      x = performance.now() / 600
      o.bpm = 100
    }
    o.beat = Math.floor(x)
    o.bar = Math.floor(x / 4)
    o.phase = x - o.beat
    return o
  }
  // currentTime moves in steps, and in some browsers in uneven ones: carry on with the page's own clock, and lean gently towards it
  steady() {
    const c = this.ctx.currentTime
    if (this.given) return c
    const heard = c - (this.ctx.outputLatency || this.ctx.baseLatency || 0),
      p = performance.now() / 1000,
      k = this.tick,
      t = k.t + p - k.p
    k.t = Math.abs(t - heard) > 0.08 ? heard : t + (heard - t) * 0.04
    k.p = p
    return k.t
  }
  // The same, folded into the written piece: -intro..bars*4
  get place() {
    const b = this.beats,
      i = this.playing.info,
      intro = i.introBars * 4
    return b < intro ? b - intro : (b - intro) % (i.bars * 4)
  }
  // The chord of this half bar, or of the one that will be playing so many seconds later: twelve bits, one for each note from C up, and the root above them
  chord(later = 0) {
    const i = this.playing?.info,
      c = i?.chords
    if (!c) return DM9
    const k = Math.floor((this.place + (later * (this.playing.r?.to ?? 1) * i.bpm) / 60) / 2) // slow motion slows the music as well
    return (k < 0 ? i.opening?.at(k) : c[k % c.length]) ?? c[0] ?? DM9 // opening: the chords before the loop, for a song that takes its time to begin
  }
  // The k-th note up from `floor` (MIDI) that belongs to it
  tone(k, floor, c = this.chord()) {
    let m = floor
    for (;;) {
      if ((c >> m % 12) & 1 && k-- <= 0) return m
      m++
    }
  }
  // How loud the tune is, 0 to 1, read from a line written when the music was rendered
  tune() {
    const p = this.playing,
      l = p?.info.lead
    if (!l) return 0
    const k = (this.place * 2) | 0
    return k < 0 ? 0.3 : (l.charCodeAt(k) - 48) / 9 || 0
  }
  // Layers that wait for a chain. As a rule that is the third, the colour: it floods in with a long chain or a slide in the gold, and drains slowly.
  // A piece can say otherwise: enter: [0, 2, 5] switches the second layer on at x2 and the third at x5
  // The opening of a song is played as it was made; and what waits in a song is not gone, one hears it as through a wall
  bloom(t) {
    const p = this.playing,
      enter = p.info.enter || ENTER,
      chain = Math.max(t - this.chainAt < 0.5 ? this.chain : 1, this.drivers[1].chain)
    for (const s of p.stems) {
      const from = enter[s.i]
      if (!from) continue
      if (chain >= from || (this.glass?.on && s.i === p.stems.length - 1)) s.wanted = t
      const want = t - s.wanted < (from < 5 ? 5 : 1.6) || (p.info.song && this.place < 0) ? 1 : 0
      if (want !== s.on) {
        s.on = want
        this.turn(s, want ? 0.4 : 1.5)
      }
    }
  }

  // ---- music

  // What is known about every piece
  get table() {
    return (this.index ??= fetch(file(this.base + 'music.json')).then((r) => r.json()))
  }
  // A file on its way, or here already
  send(f) {
    return (this.files[f] ??= fetch(file(this.base + f)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))))
  }
  // Nothing may sound before somebody touches the page, but what will be wanted then can be on its way: a song is three megabytes
  async ahead() {
    if (this.ctx || this.want === null || !(this.vol.music * this.vol.master)) return
    try {
      const index = await this.table
      await Promise.all(index[pieceFor(this.want, index)].stems.map((f) => this.send(f)))
    } catch {
      this.index = null
      this.files = {} // it is tried again when it is needed
    }
  }

  async load(id) {
    const info = (await this.table)[id]
    const get = async (f) => {
      const d = await this.send(f).finally(() => delete this.files[f])
      return new Promise((ok, no) => {
        const p = this.ctx.decodeAudioData(d, ok, no)
        p?.catch?.(no)
      })
    }
    return { info, buffers: (await Promise.all(info.stems.map(get))).map((b) => mend(b, info)) }
  }

  // The echo of a great hall is not a file: it is drawn when it is needed (see hall in scenes.js). Without a worker nothing answers, and nothing else is missing
  draw(place, sr) {
    const c = this.ctx,
      nobody = () => c.createBuffer(1, 1, c.sampleRate)
    return new Promise((ok) => {
      const ears = []
      try {
        const w = new Worker(new URL('./foley.js', import.meta.url), { type: 'module' })
        w.onerror = () => ok(nobody())
        w.onmessage = ({ data }) => {
          ears[data.ear] = data.x
          if (!ears[0] || !ears[1]) return
          const b = c.createBuffer(2, ears[0].length, sr)
          ears.forEach((x, k) => b.copyToChannel(x, k))
          ok(b)
        }
        w.postMessage({ sr, place })
      } catch {
        ok(nobody())
      }
    })
  }
  // The echo hangs on the car and on everything that is hit, and only while somebody asks for it: it would work on in silence otherwise
  hall(t) {
    const c = this.ctx,
      gain = c.createGain(),
      walls = c.createConvolver()
    gain.gain.value = 0
    walls.connect(gain).connect(this.sfx)
    this.draw('hall', c.sampleRate).then((b) => {
      if (b.length < 2 || this.echo?.gain !== gain) return // too late: everybody has left
      walls.buffer = b
      this.wool.connect(walls)
    })
    return {
      gain,
      asked: t,
      leave: () => {
        if (walls.buffer) this.wool.disconnect(walls)
        gain.disconnect()
      }
    }
  }

  // Play the piece of this sheet, or of this style; null for silence. Any name will do, see pieceFor.
  async music(name) {
    this.want = name ?? null
    if (!this.ctx) return
    let piece = null,
      id = null
    if (this.want !== null) {
      try {
        id = pieceFor(name, await this.table)
        if (this.playing?.id === id) return
        piece = await (this.pieces[id] ??= this.load(id))
      } catch {
        delete this.pieces[id]
        this.index = null // one lost request must not mean silence until a reload
        return
      }
      if (this.want !== name || !this.ctx || this.playing?.id === id) return // someone turned the page while it was loading
    }
    const t = this.ctx.currentTime + 0.03,
      old = this.playing
    if (old)
      for (const s of old.stems) {
        s.fade.gain.cancelScheduledValues(t)
        s.fade.gain.setTargetAtTime(0, t, 0.35)
        s.src.stop(t + 2.2)
      }
    for (const k in this.pieces) if (k !== id) delete this.pieces[k] // decoded, a piece is 60 to 110 MB: keep one
    this.playing = null
    if (!piece) return
    const { info, buffers } = piece,
      c = this.ctx
    this.playing = {
      id,
      info,
      r: { at: t, sum: 0, from: 1, to: 1 },
      stems: buffers.map((buffer, i) => {
        const src = c.createBufferSource(),
          tone = c.createBiquadFilter(),
          fade = c.createGain()
        src.buffer = buffer
        src.loop = true
        src.loopStart = info.loopStart
        src.loopEnd = info.loopStart + info.loopLength
        tone.type = 'lowpass'
        tone.Q.value = 0.4
        tone.frequency.value = 20000
        fade.gain.value = 0
        src.connect(tone).connect(fade).connect(this.haze)
        src.start(t)
        return { src, tone, fade, i, on: 0, wanted: -99 }
      })
    }
    if (this.ts !== 1) this.spin(this.playing, this.ts < 0 ? 0.35 : this.pitch)
    this.colour(old ? 0.4 : 0.02)
  }

  spin(piece, rate) {
    const t = this.ctx.currentTime,
      d = Math.max(0, t - piece.r.at)
    piece.r = { sum: this.played(t), from: piece.r.to + (piece.r.from - piece.r.to) * Math.exp(-d / 0.1), to: rate, at: t }
    for (const { src } of piece.stems) {
      const p = src.playbackRate
      p.cancelScheduledValues(t)
      p.setTargetAtTime(rate, t, 0.1)
      if (rate === 1) p.setValueAtTime(1, t + 0.9)
    }
  }

  setIntensity(x) {
    x = clamp(x)
    if (Math.abs(x - this.level) < 0.01) return
    this.level = x
    this.colour(0.25)
  }
  // Stem 0 is drums and bass, stem 1 the tune, stem 2 the colour (see bloom). Quiet: the band next door. Full: in the room.
  colour(k) {
    if (this.playing) for (const s of this.playing.stems) this.turn(s, k)
  }
  // One layer as loud and as open as it should be now
  turn(s, k) {
    const { song, enter = ENTER } = this.playing.info,
      t = this.ctx.currentTime,
      open = this.openness ** 0.7,
      waits = enter[s.i] && !s.on
    s.fade.gain.setTargetAtTime(waits ? (song ? GHOST : 0) : this.loudness(s), t, k)
    // (a song has been mixed by somebody already: the door to its room stands further open)
    s.tone.frequency.setTargetAtTime(song ? (waits ? 600 : 3000 * 6.7 ** open) : s.i === 1 ? 1700 * 11 ** open : 1100 * 17 ** open, t, k)
  }
  get openness() {
    return this.playing.info.still ? 1 : this.level
  }
  loudness(s) {
    const x = this.openness
    if (this.playing.info.song) return s.i === 0 ? 0.75 + 0.25 * x : 0.55 + 0.45 * x
    return s.i === 0 ? 0.6 + 0.4 * x : s.i === 1 ? 0.45 + 0.55 * x : 1
  }
}
