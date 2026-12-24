// The car without AudioWorklet (plain http pages): oscillators and loops of noise. Fewer secrets, the same manners.
import { bake } from './foley.js'

const clamp = (x, a = 0, b = 1) => (x > a ? (x < b ? x : b) : a),
  ramp = (x, a, b) => {
    x = clamp((x - a) / (b - a))
    return x * x * (3 - 2 * x)
  }

export class SimpleCar {
  constructor(ctx, input, out) {
    this.ctx = ctx
    this.kick = 0
    this.news = 0
    this.was = 0
    const wire = (...n) => {
      for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i])
      return n[0]
    }
    const gain = (v = 0) => {
      const g = ctx.createGain()
      g.gain.value = v
      return g
    }
    const filter = (type, f, q) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      return b
    }
    const loop = (x) => {
      const b = ctx.createBuffer(1, x.length, ctx.sampleRate),
        s = ctx.createBufferSource()
      b.copyToChannel(x, 0)
      s.buffer = b
      s.loop = true
      s.start()
      return s
    }
    const osc = (levels) => {
      const im = new Float32Array(levels.length + 1)
      im.set(levels, 1)
      const o = ctx.createOscillator()
      o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(im.length), im))
      o.start()
      return o
    }

    this.live = gain(1)
    this.side = ctx.createStereoPanner?.() ?? gain(1)
    this.live.connect(this.side).connect(out)
    this.gate = gain(1)
    // the second car of two players has no hits: they belong to the race
    input?.connect(this.gate).connect(out)
    // The fundamental is half an engine order, so the harmonics are orders 0.5, 1, 1.5 ...: warm at 1 and 2, the flat-plane note at 4
    this.eng = osc(
      Array.from({ length: 24 }, (_, i) => {
        const k = (i + 1) / 2
        return { 0.5: 0.1, 1: 0.45, 1.5: 0.14, 2: 0.8, 2.5: 0.12, 3: 0.16, 4: 0.9, 6: 0.2, 8: 0.3, 12: 0.1 }[k] ?? 0.03
      })
    )
    this.engLp = filter('lowpass', 700, 0.5)
    this.engG = gain()
    wire(this.eng, this.engLp, filter('lowpass', 1500, 0.5), this.engG, this.live)
    const noise = new Float32Array(ctx.sampleRate * 2).map(() => Math.random() * 2 - 1)
    this.air = loop(noise)
    this.airF = filter('lowpass', 260, 0.4)
    this.airG = gain()
    wire(this.air, this.airF, this.airG, this.live)
    this.groan = osc([1, 0.5, 0.5, 0.3, 0.12])
    this.groanG = gain()
    wire(this.groan, filter('bandpass', 480, 0.8), this.groanG, this.live)
    const a = bake('draw', 0, ctx.sampleRate),
      b = bake('draw', 1, ctx.sampleRate),
      n = (ctx.sampleRate * 0.48) | 0,
      pen = new Float32Array(2 * n)
    pen.set(a.subarray(0, n))
    pen.set(b.subarray(0, n), n)
    this.pen = loop(pen)
    this.penG = gain()
    wire(this.pen, filter('lowpass', 3200, 0.4), this.penG, this.live)
    this.wall = filter('bandpass', 700, 2)
    this.wallG = gain()
    wire(this.air, this.wall, this.wallG, this.live)
  }

  // s is the game's state, x what index.js worked out from it
  update(s, x) {
    const t = this.ctx.currentTime,
      to = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k),
      ts = s.timeScale ?? 1,
      slow = ts > 0 && ts < 1 ? 0.5 + 0.5 * clamp((ts - 0.3) / 0.7) : 1
    const rpm = clamp(s.rpm),
      thr = clamp(s.throttle),
      on = clamp(0.66 * thr + 0.44 * x.load * thr),
      v = Math.abs(s.speed || 0),
      slip = s.ground === false ? 0 : clamp(s.slip)
    const news = clamp(ramp(slip, 0.04, 0.5) + Math.abs(thr - this.was) * 1.4 + clamp(s.boost))
    this.was += (thr - this.was) * 0.03
    this.news += (news - this.news) * (news > this.news ? 0.12 : 0.01)
    const near = (0.4 + 0.6 * this.news) * (1 - 0.45 * x.duck) * (1 - 0.3 * ramp(slip, 0.08, 0.5)),
      hard = x.surface === 2 || x.surface === 4 || x.surface === 5 || x.surface === 7 ? 0.6 : 1
    to(this.live.gain, ts < 0 || ts === 0 ? 0 : 1 - 0.5 * Math.abs(x.side), 0.02)
    if (this.side.pan) to(this.side.pan, x.side)
    to(this.gate.gain, ts < 0 ? 0 : 1, 0.02)
    to(this.eng.frequency, ((900 + 6400 * rpm) / 120) * (1 + 0.05 * clamp(s.boost)) * slow)
    to(this.engLp.frequency, (420 + 260 * rpm + 800 * on) * slow)
    to(this.engG.gain, near * (0.055 + 0.03 * on) * (t < this.kick ? 0.4 : 1), 0.02)
    to(this.airF.frequency, 160 + 6 * v)
    to(this.airG.gain, 0.1 * Math.min(1, v / 55) ** 2 + 0.05 * clamp(s.boost))
    const warn = ramp(x.edge, 0.55, 1.1) * ramp(v, 5, 14) * (1 - 0.75 * ramp(slip, 0.2, 0.5))
    to(this.groan.frequency, (104 + 62 * warn) * slow)
    to(this.groanG.gain, 0.05 * warn * warn)
    to(this.pen.playbackRate, (1.7 + 1.6 * (1 - Math.exp(-v / 18))) * (1 - 0.6 * x.gold) * slow, 0.1)
    to(this.penG.gain, 0.13 * hard * ramp(slip, 0.03, 0.55) * (0.55 + 0.45 * clamp(s.drift)) * clamp(v / 7) * (1 - 0.35 * x.gold))
    to(this.wallG.gain, 0.16 * clamp(s.scrape) * clamp(0.3 + v / 26))
  }
  rival() {}
  post(m) {
    if (m.shift > 0) this.kick = this.ctx.currentTime + 0.07
  }
  stop() {
    for (const o of [this.eng, this.air, this.groan, this.pen]) o.stop()
  }
}
