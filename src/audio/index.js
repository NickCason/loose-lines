// Sound and music for Loose Lines. Everything heard is synthesised by this folder; see docs/SOUND.md.
//
//   const a = new GameAudio(); await a.unlock()      from the first tap or key
//   a.update(dt, state)                              every frame
//
// state, beyond the brief: rpm 0 is idle, 1 the limiter. timeScale 0 silences the car (pause). Optional, and worth sending:
//   edge   how near the rear tyres are to their best grip: 1 is there, above it they slide. This is what makes the groan come before the slide
//   chain  the multiplier, 1 to 10. From 5 up the music's third layer comes in; without it the calls to word() are used
//
// It should be good company for an hour. Over a whole race at the default volumes the music leads (about -23 LUFS), the car sits some
// 5 dB under it (closer in a slide, further back on a straight), and only a big smash steps in front, for a moment.
import { bake, variants, NAMES } from './foley.js'
import { SimpleCar } from './fallback.js'
import { file } from '../core/file.js'

const SURFACES = { asphalt: 0, cobble: 1, grass: 2, wood: 3, gravel: 4, water: 5, concrete: 6 }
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
  cheer: 0.17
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
  taiko: [0.26],
  chime: [0.09],
  toll: [0.15],
  stamp: [0.35],
  sharpen: [0.16],
  woof: [0.18],
  monster: [0.2],
  roar: [0.18],
  rocket: [0.12],
  lala: [0.09]
}
const TUNED = new Set(['bell', 'person', 'nib', 'cheer', 'taiko', 'chime', 'toll', 'meow', 'purr', 'monster', 'roar', 'rocket', 'lala'])
const SKID = { gravel: 'spray', grass: 'foliage', water: 'splash' }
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
  'duck'
]
const DM9 = 0b1000110101 | (2 << 12) // C D E F A, on D: what the glass sings when no music is playing

const clamp = (x, a = 0, b = 1) => (x > a ? (x < b ? x : b) : a) // NaN and undefined become a
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const taper = (v) => (clamp(v) / 0.8) ** 2 // sliders: 0.8 is unity
const pitch = (midi, base) => 2 ** ((midi - base) / 12)

// The car as the worklet plays it: numbers in, nothing allocated, and only what has changed is written.
class WorkletCar {
  constructor(ctx, input, out) {
    this.node = new AudioWorkletNode(ctx, 'car', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2 })
    this.p = PARAMS.concat(...[0, 1, 2, 3, 4].map((i) => ['g' + i, 'r' + i, 'p' + i])).map((name) => this.node.parameters.get(name))
    this.v = new Float64Array(this.p.length).fill(NaN)
    input.connect(this.node).connect(out)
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
  }
  rival(i, gain, hz, pan) {
    i = 16 + i * 3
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

export class GameAudio {
  constructor({ base, context } = {}) {
    // context: an OfflineAudioContext, for tools/audio/play_race.mjs
    this.given = context
    this.base = base ?? (import.meta.env?.BASE_URL ?? '/') + 'audio/'
    this.vol = { master: 0.85, music: 0.6, sfx: 0.8 }
    this.level = 0.6
    this.ts = 1
    this.pitch = 1
    this.speed = 0
    this.gear = 1
    this.x = { load: 0, surface: 0, edge: 0, gold: 0, duck: 0 } // what update() works out for the car
    this.bang = 0
    this.chain = 1
    this.chainAt = -99
    this.told = false
    this.rich = 0
    this.richAt = -99
    this.bank = {}
    this.voices = []
    this.pieces = {}
    this.playing = null
    this.want = null
    this.queue = {}
    for (const k in KINDS) this.queue[k] = { n: 0, e: 0, pan: 0, at: -1, was: 0 }
    this.waiting = false
    this.shared = { rip: -1, sticks: -1, boom: -1 }
    this.glass = null
    this.leftAt = 0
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
    this.sfx = gain(1, this.master)
    this.wool = filter('lowpass', 20000, this.sfx) // slow motion closes `wool`
    this.hits = gain(1)
    const shade = filter('highshelf', 3600, this.hits)
    shade.gain.value = -6 // smashes keep their body and lose their edge
    this.desk = gain(1, this.sfx) // interface sounds and glass skip slow motion
    this.music_ = gain(1, this.master)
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
    this.car?.stop()
    this.ctx?.close?.().catch(() => {})
    this.car = this.ctx = this.playing = this.glass = null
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
      thr = clamp(s.throttle),
      x = this.x,
      t = this.ctx.currentTime
    this.speed = s.speed || 0
    if (ts !== this.ts) this.bend(ts)
    if (s.chain !== undefined) {
      this.chain = s.chain
      this.chainAt = t
      this.told = true
    }
    x.load = s.load === undefined ? thr * 1.4 - 0.4 : clamp(s.load, -1, 1)
    x.surface = SURFACES[s.surface] | 0
    x.edge = s.edge === undefined ? clamp(0.45 + 3 * clamp(s.slip), 0, 1.3) * (s.slip > 0.01 ? 1 : 0) : clamp(s.edge, 0, 1.5)
    x.gold = this.glass?.on ? 1 : 0
    // The engine leans back a little under the tune, and more under a crash
    this.bang *= Math.exp(-dt / 0.4)
    x.duck = clamp(this.bang + 0.38 * this.tune() * Math.min(1, this.vol.music * 1.5))
    this.car.update(s, x)
    if (this.glass) this.shimmer(t)
    if (this.playing?.stems.length > 2) this.bloom(t)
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

  shift(gear) {
    if (!this.car) return
    const up = gear >= this.gear
    this.gear = gear
    this.car.post({ shift: up ? 1 : -1 })
    this.play('clunk', up ? 0.075 : 0.055, 0, up ? 1 : 0.9)
  }
  backfire() {
    if (!this.car) return
    this.car.post({ pop: 1 })
    if (!this.car.node) this.play('boom', 0.15, 0, 2.2)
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
    const keep = (name, v, x) => {
      if (!this.ctx) return
      const b = this.ctx.createBuffer(1, x.length, sr)
      b.copyToChannel(x, 0)
      ;(this.bank[name] ??= [])[v] = b
    }
    const here = async () => {
      for (const n of names)
        for (let v = 0; v < variants(n); v++) {
          if (this.dead) return
          if (!this.bank[n]?.[v]) {
            keep(n, v, bake(n, v, sr))
            await wait(20)
          }
        }
    }
    try {
      const w = (this.worker = new Worker(new URL('./foley.js', import.meta.url), { type: 'module' }))
      w.onmessage = ({ data }) => keep(data.name, data.v, data.x)
      w.onerror = () => {
        w.terminate()
        here()
      }
      w.postMessage({ sr, names })
    } catch {
      here()
    }
    this.keep = keep
  }

  // Play a baked sound. Hits go through the car's node, so slow motion and UNDO's tape have them too.
  play(name, gain, pan = 0, rate = 1, delay = 0, desk = false) {
    const c = this.ctx
    if (!this.live || gain < 0.004) return
    if (this.playing?.info.major && this.bank[name + 'M']) name += 'M' // the fridge door is in D major
    let set = this.bank[name]
    if (!set) {
      if (!desk) return
      this.keep(name, 0, bake(name, 0, c.sampleRate))
      set = this.bank[name]
    }
    const ready = set.filter(Boolean)
    let k = (Math.random() * ready.length) | 0
    if (ready.length > 1 && ready[k] === this.last) k = (k + 1) % ready.length
    const buffer = (this.last = ready[k]),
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
      if (t - q.at < (own ? 0.4 : 0.06) && s < q.was * 1.3) continue // the same crash, a frame later
      q.at = t
      q.was = s
      const tuned = TUNED.has(kind),
        rate = (tuned ? 1 : own ? 1.05 - 0.1 * s : 1.14 - 0.26 * s) * (1 + (tuned ? 0.02 : 0.1) * (Math.random() - 0.5)),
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

  land(strength = 0.5) {
    const s = clamp(strength)
    this.play('land', 0.08 + 0.3 * s, 0, 1.1 - 0.2 * s)
    if (s > 0.45 && this.speed > 6) this.play('touch', 0.16 * s, 0, 0.9, 0.02)
  }
  // The tail lets go: the pencil comes down on the page
  skid(kind = 'asphalt') {
    this.play(SKID[kind] || 'touch', SKID[kind] ? 0.1 : 0.15, 0, (kind === 'wood' ? 1.15 : 1) * (0.92 + 0.16 * Math.random()))
  }
  ui(name) {
    if (name in UI) this.play(name, UI[name], 0, name === 'tick' || name === 'draw' ? 0.95 + 0.1 * Math.random() : 1, 0, true)
  }

  // A pencil on a string: two to four notes of the chord that is playing, higher for every step of the multiplier (2 to 10).
  word(mult = 2) {
    if (!this.live) return
    const t = this.ctx.currentTime,
      k = clamp(Math.round(mult) - 2, 0, 12)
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
  gold(on, n = 0) {
    if (!this.live) return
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
          src.buffer = this.bank.rim[0]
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
  // Beats since the piece began (bars start on multiples of 4), for anything that wants to move in time
  get beat() {
    return this.playing && this.ctx ? (this.played(this.ctx.currentTime) * this.playing.info.bpm) / 60 : 0
  }
  // The same, folded into the written piece: -intro..bars*4
  get place() {
    const b = this.beat,
      i = this.playing.info,
      intro = i.introBars * 4
    return b < intro ? b - intro : (b - intro) % (i.bars * 4)
  }
  // The chord of this half bar: twelve bits, one for each note from C up, and the root above them
  chord() {
    const c = this.playing?.info.chords
    if (!c) return DM9
    const k = (this.place / 2) | 0
    return c[k < 0 ? 0 : k] ?? DM9
  }
  // The k-th note up from `floor` (MIDI) that belongs to it
  tone(k, floor) {
    const c = this.chord()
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
  // The third layer is the colour: it floods in with a long chain or a slide in the gold, and drains slowly
  bloom(t) {
    if ((this.chain >= 5 && t - this.chainAt < 0.5) || this.glass?.on) this.richAt = t
    const want = t - this.richAt < 1.6 ? 1 : 0
    if (want !== this.rich) {
      this.rich = want
      const s = this.playing.stems[2]
      s.fade.gain.setTargetAtTime(want, t, want ? 0.4 : 1.5)
    }
  }

  // ---- music

  async load(id) {
    this.index ??= fetch(file(this.base + 'music.json')).then((r) => r.json())
    const info = (await this.index)[id]
    const get = async (f) => {
      const d = await (await fetch(file(this.base + f))).arrayBuffer()
      return new Promise((ok, no) => {
        const p = this.ctx.decodeAudioData(d, ok, no)
        p?.catch?.(no)
      })
    }
    return { info, buffers: await Promise.all(info.stems.map(get)) }
  }

  async music(id) {
    this.want = id || null
    if (!this.ctx || (this.playing && this.playing.id === id)) return
    let piece = null
    if (id) {
      try {
        piece = await (this.pieces[id] ??= this.load(id))
      } catch {
        delete this.pieces[id]
        this.index = null // one lost request must not mean silence until a reload
        return
      }
      if (this.want !== id || !this.ctx || this.playing?.id === id) return // someone turned the page while it was loading
    }
    const t = this.ctx.currentTime + 0.03,
      old = this.playing
    if (old)
      for (const s of old.stems) {
        s.fade.gain.cancelScheduledValues(t)
        s.fade.gain.setTargetAtTime(0, t, 0.35)
        s.src.stop(t + 2.2)
      }
    for (const k in this.pieces) if (k !== id) delete this.pieces[k] // decoded, a map's music is 60 MB: keep one
    this.playing = null
    this.rich = 0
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
          fade = c.createGain(),
          rest = c.createGain()
        src.buffer = buffer
        src.loop = true
        src.loopStart = info.loopStart
        src.loopEnd = info.loopStart + info.loopLength
        tone.type = 'lowpass'
        tone.Q.value = 0.4
        tone.frequency.value = 20000
        fade.gain.value = 0
        src.connect(tone).connect(fade).connect(rest).connect(this.haze)
        src.start(t)
        return { src, tone, fade, rest, i }
      })
    }
    // Pieces that are left on for a long time let the soloist sit out: rests are [every n-th time round, bar it leaves, bar it comes back]
    if (info.rests) {
      const bar = 240 / info.bpm,
        tune = this.playing.stems[1].rest.gain
      for (let k = 1; k < 40; k++)
        for (const [n, a, b] of info.rests)
          if (k % n === n - 1) {
            const at = t + (info.introBars + k * info.bars) * bar
            tune.setTargetAtTime(0, at + a * bar - 0.05, 0.12)
            tune.setTargetAtTime(1, at + b * bar - 0.1, 0.03)
          }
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
    const p = this.playing
    if (!p) return
    const t = this.ctx.currentTime,
      x = p.id === 'menu' ? 1 : this.level,
      open = x ** 0.7
    for (const s of p.stems) {
      if (s.i < 2) s.fade.gain.setTargetAtTime(s.i ? 0.45 + 0.55 * x : 0.6 + 0.4 * x, t, k)
      s.tone.frequency.setTargetAtTime(s.i === 1 ? 1700 * 11 ** open : 1100 * 17 ** open, t, k)
    }
  }
}
