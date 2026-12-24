import { clamp } from '../../core/math.js'

/**
 * The sound of a film: a second GameAudio, with the first one's sounds, that plays into a buffer instead of a loudspeaker.
 *
 * It is told what happened just as the first one was during the race, step by step. But it is told everything at once, before a single tone is worked out: a clock that is set by hand says what time it is, and whatever a GameAudio sets, it sets for that time. (An offline context can also stop at every step and ask what comes next, but not in Firefox.)
 *
 *   const buffer = await score(live, secs, tell, { piece, from, steady, vol })    an AudioBuffer, or null if there can be no sound
 *     tell(audio, t, dt)    called for every sixtieth of a second of the film: call audio.update, audio.hit and so on
 *     piece                 its name; whatever is playing, if left out
 *     from                  second of the piece to begin with
 *     steady                true: the music keeps its time whatever happens. Otherwise it slows down in slow motion, as in the race
 *     vol                   { master, music, sfx }; the player's own if left out
 *   cue(audio, from, at)                                put the needle down somewhere else in the piece that is playing
 *   const sound = await squeeze(buffer)                 for the mp4 writer: AAC where there is an encoder for it, Opus where not (Firefox, Linux), and uncompressed on iPhones older than iOS 26, which can write neither
 */
const HZ = 48000,
  STEP = (128 * 6) / HZ

export async function score(live, secs, tell, { piece = live?.playing?.id, from = 0, steady = false, vol = live?.vol } = {}) {
  if (!live?.ctx || !(vol.master > 0) || typeof OfflineAudioContext === 'undefined') return null
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * HZ), HZ),
    clock = { now: 0 },
    A = new live.constructor({ base: live.base, context: ctx })
  // it borrows the baked sounds, and is not to be woken or put to sleep by the page
  A.bank = live.bank
  A.underfoot = live.underfoot
  A.bakeAll = A.wake = A.sleep = () => {}
  try {
    await A.unlock()
    if (!A.car) return null
    A.ctx = byHand(ctx, clock)
    drive(A, clock)
    A.setVolumes(vol)
    if (piece) {
      A.pieces = { ...live.pieces }
      await A.music(piece)
      cue(A, from, 0, ctx)
    }
    if (steady) A.spin = () => {}
    for (let k = 0; k * STEP < secs; k++) {
      clock.now = k * STEP
      tell(A, clock.now, STEP)
      A.flush() // what was hit in this step, now and not when the script is done
    }
    A.ctx = ctx
    return level(await ctx.startRendering())
  } finally {
    A.ctx = ctx
    A.dispose()
  }
}
/** The same context with another clock. */
const byHand = (ctx, clock) =>
  new Proxy(ctx, {
    get(o, k) {
      if (k === 'currentTime') return clock.now
      const v = o[k]
      return typeof v === 'function' ? v.bind(o) : v
    }
  })
/** The engine takes its numbers whenever they are set, so they are set for their time. Messages would all arrive at the beginning: the one that matters, the breath between two gears, is made with the throttle. */
function drive(A, clock) {
  const car = A.car
  if (!car.p) return void (car.ctx = A.ctx)
  let shut = -1
  car.set = (i, v) => {
    if (i === 1 && clock.now < shut) v = 0
    if (v !== car.v[i]) car.p[i].setValueAtTime((car.v[i] = v), clock.now)
  }
  car.post = (m) => {
    if (m.shift > 0) shut = clock.now + 0.07
  }
}
/** From second `from` of the piece, at second `at` of the clock. In a film everybody plays: whoever is resting for a round comes back. */
export function cue(A, from, at, ctx = A.ctx) {
  const p = A.playing
  if (!p) return
  const { loopStart, loopLength } = p.info
  while (from >= loopStart + loopLength) from -= loopLength
  for (const s of p.stems) {
    const src = ctx.createBufferSource()
    src.buffer = s.src.buffer
    src.loop = true
    src.loopStart = s.src.loopStart
    src.loopEnd = s.src.loopEnd
    s.src.stop()
    s.src.disconnect()
    src.connect(s.tone)
    src.start(at, from)
    s.src = src
    s.rest.gain.cancelScheduledValues(0)
    s.rest.gain.setValueAtTime(1, at)
  }
  p.r = { at, sum: from, from: 1, to: 1 }
}
/** As loud as films on a phone usually are, and never clipped: what would stick out is rounded off. */
function level(buffer) {
  const C = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)),
    n = buffer.length,
    IN = HZ * 0.03,
    OUT = HZ * 0.45
  let sum = 1e-9
  for (const x of C) for (let k = 0; k < n; k++) sum += x[k] * x[k]
  const up = clamp(0.135 / Math.sqrt(sum / n / C.length), 0.4, 4)
  for (const x of C)
    for (let k = 0; k < n; k++) {
      const v = x[k] * up * Math.min(1, k / IN, (n - k) / OUT),
        a = Math.abs(v)
      x[k] = a < 0.75 ? v : Math.sign(v) * (0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2))
    }
  return buffer
}

async function encoder() {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined')
    return /apple/i.test(navigator.vendor || '') ? { codec: 'pcm' } : null
  for (const codec of ['mp4a.40.2', 'opus']) {
    const c = { codec, sampleRate: HZ, numberOfChannels: 2, bitrate: 160000 }
    try {
      if ((await AudioEncoder.isConfigSupported(c)).supported) return c
    } catch {
      /* not this one */
    }
  }
  return null
}
export async function squeeze(buffer) {
  const config = buffer && (await encoder())
  if (!config) return null
  const L = buffer.getChannelData(0),
    R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L,
    n = L.length
  if (config.codec === 'pcm') {
    const d = new DataView(new ArrayBuffer(n * 4))
    for (let i = 0; i < n; i++) {
      d.setInt16(i * 4, clamp(L[i], -1, 1) * 32767, true)
      d.setInt16(i * 4 + 2, clamp(R[i], -1, 1) * 32767, true)
    }
    return { codec: 'pcm', raw: new Uint8Array(d.buffer), info: {}, rate: HZ }
  }
  const out = []
  let info = null,
    bad = null
  const enc = new AudioEncoder({
    output: (c, m) => {
      if (m?.decoderConfig) info = m.decoderConfig
      const data = new Uint8Array(c.byteLength)
      c.copyTo(data)
      out.push({ data, t: c.timestamp, d: c.duration })
    },
    error: (e) => {
      bad = e
    }
  })
  enc.configure(config)
  const B = 4096
  for (let i = 0; i < n; i += B) {
    const m = Math.min(B, n - i),
      q = new Float32Array(m * 2)
    q.set(L.subarray(i, i + m))
    q.set(R.subarray(i, i + m), m)
    const a = new AudioData({
      format: 'f32-planar',
      sampleRate: HZ,
      numberOfFrames: m,
      numberOfChannels: 2,
      timestamp: Math.round((i * 1e6) / HZ),
      data: q
    })
    enc.encode(a)
    a.close()
  }
  await enc.flush()
  enc.close()
  if (bad) throw bad
  return out.length ? { samples: out, codec: config.codec, info: info || {}, rate: HZ } : null
}
